/**
 * ProtocolDraftAgent
 *
 * Subagent (R4b Fase 6 — Evidence-to-Protocol).
 * Responsabilidade: ler um artigo da tabela `articles` (a tabela "wiki_articles"
 * do plano; o schema canônico do projeto chama-a `articles`) e transformá-lo
 * em um rascunho de protocolo clínico estruturado.
 *
 * Fase 6 — sem persistência: `saveProtocolDraft` apenas registra o evento,
 * retornando acknowledgement ao chamador. Persistência virá em fase posterior.
 */

import { randomUUID } from "node:crypto";
import { getRawSql } from "../../lib/db";
import type { Env } from "../../types/env";

export type ProtocolDraftAgentState = {
  orgId: string | null;
  lastArticleId: string | null;
  lastDraftId: string | null;
};

export type SetOrgIdArgs = { orgId: string };

export type DraftProtocolArgs = {
  articleId: string;
  userId: string;
};

export type ProtocolSection = {
  title: string;
  content: string;
  order: number;
};

export type ProtocolDraft = {
  name: string;
  description: string;
  sections: ProtocolSection[];
};

export type DraftProtocolResponse = {
  draftId: string;
  articleId: string;
  userId: string;
  draft: ProtocolDraft;
  generatedAt: string;
};

export type SaveProtocolDraftArgs = {
  draftId: string;
  content: ProtocolDraft | Record<string, unknown>;
};

export type SaveProtocolDraftResult = {
  ok: true;
  draftId: string;
  recordedAt: string;
  persisted: false;
  note: string;
};

export class ProtocolDraftAgent {
  private state: ProtocolDraftAgentState = {
    orgId: null,
    lastArticleId: null,
    lastDraftId: null,
  };

  constructor(private readonly env: Env) {}

  getState(): ProtocolDraftAgentState {
    return { ...this.state };
  }

  async setOrgId(args: SetOrgIdArgs): Promise<{ ok: true; orgId: string }> {
    if (!args?.orgId || typeof args.orgId !== "string") {
      throw new Error("orgId é obrigatório");
    }
    this.state = { ...this.state, orgId: args.orgId };
    return { ok: true, orgId: args.orgId };
  }

  async draftProtocol(args: DraftProtocolArgs): Promise<DraftProtocolResponse> {
    if (!args?.articleId) {
      throw new Error("articleId é obrigatório");
    }
    if (!args?.userId) {
      throw new Error("userId é obrigatório");
    }

    const sql = getRawSql(this.env, "read");
    const result = await sql<{
      id: string;
      title: string;
      description: string | null;
      content_md: string | null;
      kind: string;
    }>(
      `SELECT id, title, description, content_md, kind
         FROM articles
        WHERE id = $1
        LIMIT 1`,
      [args.articleId],
    );

    const row = result.rows[0];
    if (!row) {
      throw new Error(`Artigo ${args.articleId} não encontrado`);
    }

    const draft = this.buildDraftFromArticle(row);
    const draftId = randomUUID();

    this.state = {
      ...this.state,
      lastArticleId: args.articleId,
      lastDraftId: draftId,
    };

    return {
      draftId,
      articleId: args.articleId,
      userId: args.userId,
      draft,
      generatedAt: new Date().toISOString(),
    };
  }

  async saveProtocolDraft(
    args: SaveProtocolDraftArgs,
  ): Promise<SaveProtocolDraftResult> {
    if (!args?.draftId) {
      throw new Error("draftId é obrigatório");
    }
    const content = args.content ?? {};
    console.info(
      "[ProtocolDraftAgent] saveProtocolDraft event recorded (no persistence in Fase 6)",
      {
        draftId: args.draftId,
        sectionCount: Array.isArray((content as ProtocolDraft).sections)
          ? (content as ProtocolDraft).sections.length
          : null,
        orgId: this.state.orgId,
        ts: new Date().toISOString(),
      },
    );
    return {
      ok: true,
      draftId: args.draftId,
      recordedAt: new Date().toISOString(),
      persisted: false,
      note: "Event recorded in-memory; persistence will be added in a later phase.",
    };
  }

  private buildDraftFromArticle(row: {
    title: string;
    description: string | null;
    content_md: string | null;
  }): ProtocolDraft {
    const sections = this.extractSections(row.content_md ?? "");
    return {
      name: row.title,
      description: row.description ?? `Protocolo gerado a partir de: ${row.title}`,
      sections,
    };
  }

  private extractSections(content: string): ProtocolSection[] {
    if (!content || content.trim().length === 0) {
      return [
        {
          title: "Conteúdo",
          content: "",
          order: 1,
        },
      ];
    }

    const lines = content.split(/\r?\n/);
    const sections: ProtocolSection[] = [];
    let currentTitle = "Introdução";
    let currentLines: string[] = [];

    const flush = () => {
      const text = currentLines.join("\n").trim();
      sections.push({
        title: currentTitle,
        content: text,
        order: sections.length + 1,
      });
    };

    for (const line of lines) {
      const match = /^\s{0,3}#{1,6}\s+(.+?)\s*$/.exec(line);
      if (match) {
        flush();
        currentTitle = match[1].trim();
        currentLines = [];
      } else {
        currentLines.push(line);
      }
    }
    flush();

    if (sections.length === 0) {
      sections.push({
        title: "Conteúdo",
        content: content.trim(),
        order: 1,
      });
    }

    return sections;
  }
}