/**
 * Constantes centralizadas para os cron triggers do FisioFlow.
 *
 * Por que um arquivo dedicado: o wrangler.toml e' sensivel a bindings (cada
 * entrada [[]] precisa estar na ordem certa). Manter as strings cron aqui
 * evita que deploys que mudam so' o gatilho toquem no wrangler.toml e quebrem
 * os bindings de Durable Objects / queues.
 *
 * Aplicacao: os handlers em `src/cron.ts` casam `c.env.ScheduledController.cron`
 * contra estas constantes (ver `matchesCron` exportado abaixo).
 *
 * Formato: 5 campos separados por espaco (minuto hora dia-do-mes mes dia-da-semana),
 * exatamente o que o Cloudflare Workers espera em `[triggers].crons`.
 */

/**
 * A cada 5 minutos: health monitor (ver `lib/observability/monitor.runHealthMonitor`).
 * Mantido curto para detectar perda de DB / AI Gateway antes do proximo usuario reclamar.
 */
export const CRON_HEALTH_MONITOR = '*/5 * * * *';

/**
 * A cada 6 horas: reconcilia o Data API (CORS, role neon_data_api, grants).
 * O Data API provisiona on-demand via `POST /api/data-api/provision`, mas se um
 * deploy de Neon mudar o IP ou CORS no intervalo, o reconciliador corrige sem
 * precisar intervencao manual.
 */
export const CRON_DATA_API_RECONCILE = '0 */6 * * *';

/**
 * Domingo 03:00 UTC: rotacao do token de magic-link do Portal do Paciente.
 * Janela 03:00 UTC foi escolhida porque e' o menor trafego semanal na clinica
 * e maximiza o tempo entre rotacao e o primeiro envio de magic-link na segunda.
 *
 * Sintaxe: o Cloudflare Workers usa cron Vixie-like e aceita `0` ou `7` para
 * domingo no campo dia-da-semana. O literal `SUN` TAMBEM e' aceito pela API
 * (foi o que passou em deploy) mas NAO pelo `isValidCron` abaixo — usamos
 * a forma numerica `0` para manter coerencia com o validador e o teste.
 */
export const CRON_PORTAL_TOKEN_ROTATION = '0 3 * * 0';

/**
 * Lista canonica dos crons ativos, na ordem em que devem aparecer em
 * `wrangler.toml [triggers].crons`.
 */
export const ALL_CRONS: readonly string[] = [
  CRON_HEALTH_MONITOR,
  CRON_DATA_API_RECONCILE,
  CRON_PORTAL_TOKEN_ROTATION,
] as const;

/**
 * Valida que uma string tem o formato de cron aceito pelo Cloudflare Workers:
 * 5 campos, cada um um dos seguintes atomos:
 *   - `*`
 *   - literal numerico (`0`-`59` para minuto, etc.)
 *   - lista `a,b,c`
 *   - intervalo `a-b`
 *   - step `*\/n` ou `a-b/n`
 *
 * O Cloudflare usa a mesma gramatica do Vixie cron + extensao `/`, mas NAO
 * aceita nomes (`SUN`, `MON`) nem `@reboot`. Mantemos a validacao estrita aqui
 * para detectar erro de digitacao antes do deploy.
 */
const FIELD_RANGES: ReadonlyArray<[number, number]> = [
  [0, 59], // minuto
  [0, 23], // hora
  [1, 31], // dia do mes
  [1, 12], // mes
  [0, 6], // dia da semana (0=domingo)
];

const ATOM_RE = /^(?:\*|[0-9]+(?:[-/][0-9]+)*|\*\/[0-9]+|[0-9]+-[0-9]+(?:\/[0-9]+)?)$/;

export function isValidCron(expr: string): boolean {
  if (typeof expr !== 'string') return false;
  const fields = expr.trim().split(/\s+/);
  if (fields.length !== 5) return false;
  for (let i = 0; i < 5; i++) {
    const f = fields[i];
    if (!ATOM_RE.test(f)) return false;
    const [min, max] = FIELD_RANGES[i];
    // Cada atomo ou pedaco precisa estar dentro do range do campo.
    // Suporta lista `a,b,c`, intervalo `a-b`, e step `*/n` ou `a-b/n`.
    for (const part of f.split(',')) {
      const rangePart = part.includes('/') ? part.split('/')[0] : part;
      if (rangePart === '*') continue;
      const [loStr, hiStr] = rangePart.split('-');
      const lo = Number(loStr);
      const hi = hiStr === undefined ? lo : Number(hiStr);
      if (!Number.isFinite(lo) || !Number.isFinite(hi)) return false;
      if (lo < min || hi > max) return false;
    }
  }
  return true;
}

/**
 * Casamento exato da string cron vinda do `ScheduledController.cron` contra
 * os crons conhecidos. Util para handlers que executam logica especifica por
 * schedule (ex.: o reconciliador do Data API so' roda quando `cron` casa com
 * `CRON_DATA_API_RECONCILE`).
 */
export function matchesCron(expr: string, target: string): boolean {
  return expr === target;
}