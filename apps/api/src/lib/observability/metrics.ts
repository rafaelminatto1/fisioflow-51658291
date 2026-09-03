/**
 * Observabilidade — métrica numérica de produto (request, copilot, AI cost, etc).
 *
 * Wrapper de `env.ANALYTICS.writeDataPoint` para emitir datapoints estruturados
 * no Cloudflare Analytics Engine. Reaproveita o binding `ANALYTICS` já existente
 * em `wrangler.toml` (mapeado para o dataset `fisioflow_events`); o nome
 * `fisioflow-metrics` é usado como `indexes[0]` para permitir filtrar apenas
 * datapoints desta camada sem misturar com eventos de auditoria LGPD do
 * `auditLog.ts`.
 *
 * Schema padronizado (todos os datapoints):
 *   blob1   → metric_name
 *   blob2   → org_id (vazio quando global)
 *   blob3   → tags.join("|") serializado (chave=valor; chave=valor; ...)
 *   double1 → value (numérico)
 *   double2 → event_timestamp_ms (epoch ms — facilita agregações temporais)
 *   indexes → ["fisioflow-metrics", org_id|global]
 *
 * Fire-and-forget — nunca lança exceção para não bloquear a requisição.
 *
 * Métricas pré-definidas (whitelist opcional para tipagem forte):
 *   api.request.count, api.request.duration_ms
 *   copilot.tool.calls, copilot.approvals.granted, copilot.approvals.rejected
 *   ai.cost.usd
 *   patient_portal.magic_link.issued
 *   supervisor.mfa.attempts
 */

import type { Env } from "../../types/env";

export const METRICS_INDEX = "fisioflow-metrics";

export type MetricName =
  | "api.request.count"
  | "api.request.duration_ms"
  | "copilot.tool.calls"
  | "copilot.approvals.granted"
  | "copilot.approvals.rejected"
  | "ai.cost.usd"
  | "patient_portal.magic_link.issued"
  | "supervisor.mfa.attempts"
  | (string & {}); // extensível: callers podem usar nomes customizados

export interface RecordMetricInput {
  name: MetricName;
  value: number;
  tags?: Record<string, string | number | boolean>;
  orgId?: string;
}

/** Serializa tags como string única delimitada por `;` para o blob3. */
function serializeTags(tags?: Record<string, string | number | boolean>): string {
  if (!tags) return "";
  return Object.entries(tags)
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(";");
}

/**
 * Emite um datapoint de métrica para o Analytics Engine.
 *
 * Não lança exceção — falhas do Analytics Engine não podem estourar a
 * requisição que está sendo observada.
 */
export function recordMetric(env: Env, input: RecordMetricInput): void {
  if (!env.ANALYTICS) return;
  try {
    const orgId = input.orgId ?? "";
    env.ANALYTICS.writeDataPoint({
      blobs: [input.name, orgId, serializeTags(input.tags)],
      doubles: [input.value, Date.now()],
      indexes: [METRICS_INDEX, orgId || "global"],
    });
  } catch {
    // fire-and-forget
  }
}

/**
 * Versão curried de `recordMetric` para uso em middleware/handlers onde
 * `env` já está disponível no escopo (evita ter que passar `env` toda vez).
 */
export function metricsRecorder(env: Env) {
  return (input: RecordMetricInput): void => recordMetric(env, input);
}