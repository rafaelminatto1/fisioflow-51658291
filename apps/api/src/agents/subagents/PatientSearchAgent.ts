/**
 * PatientSearchAgent (R8.1)
 *
 * Camada de domínio para busca semântica de pacientes via pgvector.
 *
 * Diferente do `RecurrenceAgent` (puro / sem I/O), este agente conversa
 * com Workers AI (env.AI.run) e com o Neon (getRawSql). Mantemos a
 * superfície orientada a objetos para a rota, mas os métodos recebem o
 * `env` explicitamente — segue o padrão do `processClinicalEmbedding`
 * (apps/api/src/lib/ai/embeddings.ts).
 *
 * Quatro métodos públicos:
 *   - embedPatientContext: monta o texto "composite" do paciente
 *     (anamnese + últimas evoluções + notas) e devolve o vetor.
 *   - indexPatient: gera e grava o vetor composite (upsert idempotente).
 *   - searchByQuery: dado um texto livre, retorna os pacientes mais
 *     próximos por cosine distance no índice IVFFlat.
 *   - bulkReindex: reindexa em lote todos os pacientes da org (job admin).
 *
 * Toda query SQL usa `getRawSql(env)` (RLS pela session var `app.org_id`)
 * — a policy `org_isolation_patient_embeddings` aplica o isolamento.
 */

import { getRawSql } from "../../lib/db";
import {
  CLINICAL_EMBEDDING_DIM,
  CLINICAL_EMBEDDING_MODEL,
} from "../../lib/workersAi";
import type { Env } from "../../types/env";

export type PatientSearchSourceKind =
  | "composite"
  | "evolution"
  | "anamnesis"
  | "note";

export type PatientSearchHit = {
  patientId: string;
  patientName: string | null;
  /** Score de similaridade no intervalo [0, 1]. 1 = idêntico. */
  similarity: number;
  /** Trecho bruto indexado (até ~500 chars), útil para UI. */
  snippet: string | null;
  sourceKind: PatientSearchSourceKind;
};

export type PatientSearchResult = {
  query: string;
  hits: PatientSearchHit[];
  model: string;
  dimensions: number;
};

const MIN_TEXT_LENGTH = 10;
const DEFAULT_SEARCH_LIMIT = 10;
const MAX_SEARCH_LIMIT = 50;
const DEFAULT_REINDEX_BATCH = 50;
const MAX_REINDEX_BATCH = 200;

export class PatientSearchAgent {
  private readonly model = CLINICAL_EMBEDDING_MODEL;
  private readonly dim = CLINICAL_EMBEDDING_DIM;

  /**
   * Gera embedding de um texto livre (query do usuário ou composite
   * do paciente). Lança erro se Workers AI não devolver vetor na
   * dimensão esperada.
   */
  async embedText(env: Env, text: string): Promise<number[]> {
    if (!text || text.length < MIN_TEXT_LENGTH) {
      throw new Error(
        `Texto muito curto para embedding (mínimo ${MIN_TEXT_LENGTH} chars).`,
      );
    }

    const response = await env.AI.run(this.model, { text: [text] });
    const vec = response.data?.[0];
    if (!Array.isArray(vec) || vec.length !== this.dim) {
      throw new Error(
        `Dimensão incompatível: esperado ${this.dim}, recebido ${
          Array.isArray(vec) ? vec.length : "n/a"
        }.`,
      );
    }
    return vec as number[];
  }

  /**
   * Monta um composite textual do paciente — anamnese + últimas N
   * evoluções + notas relevantes. Esta é a função que decide o que vai
   * virar o vetor "mestre" do paciente.
   *
   * Mantida pública (não-async, sem I/O) para facilitar teste puro.
   */
  buildCompositeText(args: {
    anamnese?: string | null;
    evolucoes?: Array<string | null | undefined>;
    notes?: Array<string | null | undefined>;
  }): string {
    const parts: string[] = [];

    if (args.anamnese && args.anamnese.trim()) {
      parts.push(`ANAMNESE:\n${args.anamnese.trim()}`);
    }
    if (args.evolucoes && args.evolucoes.length) {
      const filtered = args.evolucoes
        .map((e) => (e ?? "").trim())
        .filter(Boolean);
      if (filtered.length) {
        parts.push(`EVOLUÇÕES:\n${filtered.join("\n---\n")}`);
      }
    }
    if (args.notes && args.notes.length) {
      const filtered = args.notes
        .map((n) => (n ?? "").trim())
        .filter(Boolean);
      if (filtered.length) {
        parts.push(`NOTAS:\n${filtered.join("\n---\n")}`);
      }
    }
    return parts.join("\n\n");
  }

  /**
   * Atalho de conveniência: dado o env + um texto já montado, chama
   * `embedText`. Útil para testes e para o backfill.
   */
  async embedPatientContext(env: Env, compositeText: string): Promise<number[]> {
    return this.embedText(env, compositeText);
  }

  /**
   * Indexa (upsert) o composite embedding de um paciente.
   *
   * Estratégia de idempotência:
   *   - Para `source_kind = "composite"` (`source_id` NULL) caímos no
   *     ON CONFLICT (organization_id, patient_id, source_kind) DO UPDATE —
   *     sempre disponível e cobre o caso "re-rodar o mesmo composite".
   *   - Para outros source_kinds, se source_id vier NULL tratamos
   *     como "sem source_id" e seguimos o mesmo caminho (caso degenerado).
   *   - Quando source_id vier definido, o UNIQUE completo
   *     (organization_id, patient_id, source_kind, source_id) é usado.
   *
   * `vector` deve ser enviado como string "[x1,x2,...,x1024]" — o
   * formato que o driver pgvector aceita via cast ::vector.
   */
  async indexPatient(args: {
    env: Env;
    organizationId: string;
    patientId: string;
    vector: number[];
    sourceText: string;
    sourceKind?: PatientSearchSourceKind;
    sourceId?: string | null;
  }): Promise<{ upserted: true; id: string | null }> {
    const {
      env,
      organizationId,
      patientId,
      vector,
      sourceText,
      sourceKind = "composite",
      sourceId = null,
    } = args;

    if (vector.length !== this.dim) {
      throw new Error(
        `vector com dimensão ${vector.length}; esperado ${this.dim}.`,
      );
    }

    const vectorLiteral = `[${vector.join(",")}]`;
    const sql = getRawSql(env, "write");

    // Estratégia única: o UNIQUE completo cobre TUDO (composite com
    // source_id NULL também passa porque NULL é distinto em UNIQUE —
    // mas como só permitimos um composite por paciente, na prática
    // sempre haverá 0 ou 1 linha). O partial UNIQUE adicionado pela
    // migration funciona como cinto + suspensório para esse caso.
    const result = await sql<{ id: string }>`
      INSERT INTO patient_embeddings (
        organization_id, patient_id, embedding,
        source_text, source_kind, source_id
      )
      VALUES (
        ${organizationId}::uuid,
        ${patientId}::uuid,
        ${vectorLiteral}::vector,
        ${sourceText},
        ${sourceKind},
        ${sourceId}::uuid
      )
      ON CONFLICT (organization_id, patient_id, source_kind, source_id)
      WHERE source_id IS NOT NULL
      DO UPDATE SET
        embedding = EXCLUDED.embedding,
        source_text = EXCLUDED.source_text,
        updated_at = NOW()
      RETURNING id
    `;

    // Fallback para source_id NULL (composite): o WHERE no ON CONFLICT
    // acima só dispara quando source_id IS NOT NULL. Para source_id NULL
    // re-rodamos o INSERT e capturamos o conflict via try/catch.
    if (!result.rows || result.rows.length === 0) {
      const fallback = await sql<{ id: string }>`
        INSERT INTO patient_embeddings (
          organization_id, patient_id, embedding,
          source_text, source_kind, source_id
        )
        VALUES (
          ${organizationId}::uuid,
          ${patientId}::uuid,
          ${vectorLiteral}::vector,
          ${sourceText},
          ${sourceKind},
          NULL
        )
        ON CONFLICT (organization_id, patient_id, source_kind)
        DO UPDATE SET
          embedding = EXCLUDED.embedding,
          source_text = EXCLUDED.source_text,
          updated_at = NOW()
        RETURNING id
      `;
      return { upserted: true, id: fallback.rows?.[0]?.id ?? null };
    }

    return { upserted: true, id: result.rows?.[0]?.id ?? null };
  }

  /**
   * Busca semântica por texto livre.
   *
   * Gera o embedding da query com Workers AI e roda cosine distance
   * no índice IVFFlat. Limit default = 10, hard cap = 50.
   */
  async searchByQuery(args: {
    env: Env;
    organizationId: string;
    query: string;
    limit?: number;
  }): Promise<PatientSearchResult> {
    const { env, organizationId, query } = args;
    const limit = Math.min(
      Math.max(args.limit ?? DEFAULT_SEARCH_LIMIT, 1),
      MAX_SEARCH_LIMIT,
    );

    const queryVector = await this.embedText(env, query);
    const vectorLiteral = `[${queryVector.join(",")}]`;
    const sql = getRawSql(env, "read");

    const result = await sql<{
      patient_id: string;
      patient_name: string | null;
      similarity: number;
      source_text: string | null;
      source_kind: PatientSearchSourceKind;
    }>`
      SELECT
        pe.patient_id,
        p.full_name AS patient_name,
        1 - (pe.embedding <=> ${vectorLiteral}::vector) AS similarity,
        left(pe.source_text, 500) AS source_text,
        pe.source_kind
      FROM patient_embeddings pe
      LEFT JOIN patients p ON p.id = pe.patient_id
      WHERE pe.organization_id = ${organizationId}::uuid
      ORDER BY pe.embedding <=> ${vectorLiteral}::vector ASC
      LIMIT ${limit}
    `;

    const hits: PatientSearchHit[] = (result.rows ?? []).map((row) => ({
      patientId: row.patient_id,
      patientName: row.patient_name,
      similarity: Number(row.similarity),
      snippet: row.source_text,
      sourceKind: row.source_kind,
    }));

    return {
      query,
      hits,
      model: this.model,
      dimensions: this.dim,
    };
  }

  /**
   * Reindexa todos os pacientes da org em lotes (cursor-based).
   *
   * Para cada paciente sem composite embedding (ou com force=true),
   * monta o composite textual a partir do banco, gera o vetor e
   * chama `indexPatient`.
   *
   * O cursor é o `id` do último paciente processado com sucesso —
   * torna o job retomável.
   */
  async bulkReindex(args: {
    env: Env;
    organizationId: string;
    batchSize?: number;
    cursor?: string | null;
    /** Se true, reprocessa também os que já têm composite. */
    force?: boolean;
  }): Promise<{
    processed: number;
    succeeded: number;
    failed: number;
    errors: string[];
    nextCursor: string | null;
  }> {
    const { env, organizationId } = args;
    const batchSize = Math.min(
      Math.max(args.batchSize ?? DEFAULT_REINDEX_BATCH, 1),
      MAX_REINDEX_BATCH,
    );
    const cursor = args.cursor ?? null;
    const sql = getRawSql(env, "read");

    type Row = {
      id: string;
      observations: string | null;
      notes: string | null;
      full_name: string | null;
    };

    const batch = await sql<Row>`
      SELECT p.id, p.observations, p.notes, p.full_name
      FROM patients p
      WHERE p.organization_id = ${organizationId}::uuid
        AND (${cursor}::uuid IS NULL OR p.id > ${cursor}::uuid)
        AND (
          ${args.force === true}
          OR NOT EXISTS (
            SELECT 1 FROM patient_embeddings pe
            WHERE pe.patient_id = p.id
              AND pe.source_kind = 'composite'
              AND pe.organization_id = ${organizationId}::uuid
          )
        )
      ORDER BY p.id
      LIMIT ${batchSize}
    `;

    const rows = batch.rows ?? [];
    let succeeded = 0;
    const errors: string[] = [];

    for (const row of rows) {
      try {
        // Composite simples a partir de observations + notes + nome.
        // Evoluções/extrações podem ser agregadas em waves futuras
        // sem mudar a forma deste método.
        const composite = this.buildCompositeText({
          anamnese: row.observations,
          notes: [row.notes],
        });
        if (composite.length < MIN_TEXT_LENGTH) {
          // Paciente sem material clínico útil — pula sem erro.
          succeeded++;
          continue;
        }
        const vec = await this.embedText(env, composite);
        await this.indexPatient({
          env,
          organizationId,
          patientId: row.id,
          vector: vec,
          sourceText: composite,
          sourceKind: "composite",
          sourceId: null,
        });
        succeeded++;
      } catch (err) {
        if (errors.length < 5) {
          errors.push(
            `${row.id}: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }
    }

    return {
      processed: rows.length,
      succeeded,
      failed: rows.length - succeeded,
      errors,
      nextCursor:
        rows.length === batchSize ? rows[rows.length - 1]?.id ?? null : null,
    };
  }
}