/**
 * Carregador tipado de secrets de PRODUCAO para o Worker.
 *
 * Motivacao:
 *  - Centralizar a forma como tokens sao lidos de `env` (Cloudflare Workers
 *    entrega bindings como propriedades de `c.env` / `Env`).
 *  - Falhar ALTO (throw) quando um secret obrigatorio nao esta presente, em
 *    vez de retornar `undefined` e propagar um erro opaco 10 arquivos depois.
 *  - Manter compatibilidade com o estilo de `lib/auth.ts`: log estruturado via
 *    `console.error` + `throw new Error(...)`.
 *
 * Contexto importante: o Worker roda em Cloudflare. Secrets definidos via
 * `wrangler secret put NOME_DO_TOKEN` ficam disponiveis em `env.NOME_DO_TOKEN`
 * e NAO aparecem em `[vars]` (vars sao publicos). Este modulo assume esse
 * modelo e nao tenta carregar nada de disco.
 */

const REDACTED = '[REDACTED]';

function isLikelyProduction(env: Record<string, unknown> | undefined): boolean {
  return Boolean(env && (env as Record<string, unknown>).ENVIRONMENT === 'production');
}

/**
 * Le `env[name]` e devolve a string. Se o valor estiver ausente, vazio ou nao
 * for string, lanca `Error` com mensagem acionavel. Em ambiente de producao,
 * loga `console.error` antes do throw para deixar rastro estruturado nos logs
 * do Cloudflare (mesmo padrao de `lib/auth.ts`).
 *
 * NUNCA devolve valor de fallback silencioso: ausencia de secret de producao
 * e' sempre um bug de deploy.
 */
export function getProductionToken(
  name: string,
  env: Record<string, unknown> | undefined,
): string {
  if (!name || typeof name !== 'string') {
    throw new Error('[secrets] getProductionToken: nome do secret invalido');
  }

  const value = env?.[name];
  if (typeof value !== 'string' || value.length === 0) {
    const message = `[secrets] secret obrigatorio ausente: ${name}. Defina via 'wrangler secret put ${name}' no env correto (staging|production).`;
    if (isLikelyProduction(env)) {
      console.error(message, { secret: name, present: false });
    }
    throw new Error(message);
  }

  return value;
}

/**
 * Variante "void": apenas verifica presenca. Util em `src/index.ts` no startup,
 * onde queremos que o Worker ABORTE a inicializacao se um secret critico
 * faltar, sem precisar passar a string adiante.
 *
 * Exemplo de uso:
 *   requireProductionToken('INTERNAL_TRIGGER_TOKEN', env);
 */
export function requireProductionToken(
  name: string,
  env: Record<string, unknown> | undefined,
): void {
  // Reaproveita a logica de getProductionToken (e seu throw) e descarta o
  // retorno. O `void` e explicito para deixar claro a intencao.
  void getProductionToken(name, env);
}

/**
 * Versao "soft" para tokens OPCIONAIS (ex.: `HEALTH_MONITOR_PAGER_WEBHOOK`).
 * Devolve `null` se ausente, sem throw. NAO usar para tokens obrigatorios.
 *
 * A regra e' simples: se existe e e' string nao-vazia, devolve; senao null.
 */
export function getOptionalProductionToken(
  name: string,
  env: Record<string, unknown> | undefined,
): string | null {
  if (!name || typeof name !== 'string') return null;
  const raw = env?.[name];
  if (typeof raw !== 'string') return null;
  const value = raw.trim();
  if (value.length === 0) return null;
  return raw; // devolve valor original (sem trim) para preservar chars internos
}

/**
 * Helper de mascara para logs. NUNCA logar o token inteiro; use o prefixo.
 * `REDACTED` tem tamanho fixo para nao vazar metadados de comprimento.
 */
export function redactToken(token: string | null | undefined): string {
  if (!token) return REDACTED;
  if (token.length <= 8) return REDACTED;
  return `${token.slice(0, 4)}…${token.slice(-4)}`;
}

/**
 * Lista canonica de secrets de producao. Manter sincronizado com
 * `apps/api/docs/operations/tokens.md`.
 *
 * Nao exportar valores - apenas os NOMES. O objetivo e' oferecer um lugar
 * unico para validação no startup e para o painel de observabilidade checar
 * cobertura.
 */
export const REQUIRED_PRODUCTION_SECRETS = [
  'INTERNAL_TRIGGER_TOKEN',
  'NEON_API_KEY',
  'SUPERVISOR_MFA_SECRET',
  'PATIENT_PORTAL_EMAIL_JWT',
] as const;

export const OPTIONAL_PRODUCTION_SECRETS = [
  'HEALTH_MONITOR_PAGER_WEBHOOK',
] as const;

export type RequiredProductionSecret = (typeof REQUIRED_PRODUCTION_SECRETS)[number];
export type OptionalProductionSecret = (typeof OPTIONAL_PRODUCTION_SECRETS)[number];

/**
 * Verifica TODOS os secrets obrigatorios de uma vez. Falha no primeiro ausente,
 * mas loga a lista completa para acelerar o diagnostico.
 */
export function assertAllRequiredSecrets(
  env: Record<string, unknown> | undefined,
): void {
  const missing: string[] = [];
  for (const name of REQUIRED_PRODUCTION_SECRETS) {
    const v = env?.[name];
    if (typeof v !== 'string' || v.length === 0) missing.push(name);
  }
  if (missing.length > 0) {
    const message = `[secrets] ${missing.length} secret(s) obrigatorio(s) ausente(s): ${missing.join(', ')}.`;
    if (isLikelyProduction(env)) {
      console.error(message, { missing, total_required: REQUIRED_PRODUCTION_SECRETS.length });
    }
    throw new Error(message);
  }
}