/**
 * RecurrenceAgent (R7)
 *
 * Camada de domínio para séries de agendamento recorrente. Sem I/O —
 * apenas funções puras que parseiam, validam e expandem RRULE (RFC 5545).
 * A persistência e materialização de appointments é responsabilidade da
 * rota (apps/api/src/routes/recurrence.ts).
 *
 * Por que RRULE próprio e não lib externa:
 *   - As libs mais usadas (rrule, ical.js) ou são ESM-only (conflita com
 *     Workers + CJS) ou trazem DOM. ~120 linhas cobrem 95% do uso
 *     clínico: FREQ, INTERVAL, BYDAY, UNTIL, COUNT.
 *   - Mantém zero deps, 100% testável, e o surface clínico é restrito.
 *
 * O que NÃO está coberto (e não precisa no MVP):
 *   - BYMONTH, BYMONTHDAY, BYWEEKNO, BYSETPOS, BYHOUR, BYMINUTE, WKST
 *     avançados. Quando aparecerem, adicionamos — a forma dos métodos
 *     não muda.
 */

export type RRuleFreq = "DAILY" | "WEEKLY" | "MONTHLY" | "YEARLY";

export type ParsedRRule = {
  freq: RRuleFreq;
  interval: number;
  byDay: number[]; // 0=Sun..6=Sat (mesma convenção do JS Date.getDay)
  count: number | null; // null = ilimitado
  until: Date | null; // null = ilimitado
  raw: string;
};

export type RecurrenceValidation =
  | { ok: true; parsed: ParsedRRule }
  | { ok: false; error: string };

export type RecurrenceOccurrence = {
  /** ISO 8601 YYYY-MM-DD */
  date: string;
  /** HH:MM (24h, vem do input — não geramos) */
  time: string;
};

/**
 * Limite duro para preview de ocorrências. Evita OOM se alguém mandar
 * FREQ=DAILY sem UNTIL/COUNT.
 */
export const MAX_OCCURRENCES = 365;

/**
 * Mapeamento RFC 5545 BYDAY → JS getDay(). MO=1..SU=7 (RFC), getDay()=0..6 (JS).
 */
const BYDAY_TO_GETDAY: Record<string, number> = {
  SU: 0,
  MO: 1,
  TU: 2,
  WE: 3,
  TH: 4,
  FR: 5,
  SA: 6,
};

const GETDAY_TO_BYDAY: Record<number, string> = {
  0: "SU",
  1: "MO",
  2: "TU",
  3: "WE",
  4: "TH",
  5: "FR",
  6: "SA",
};

/**
 * Parseia uma string RRULE. Lança `Error` em entrada inválida; a versão
 * que devolve `RecurrenceValidation` é `validateRRULE` (para rotas).
 */
export function parseRRULE(input: string): ParsedRRule {
  if (!input || typeof input !== "string") {
    throw new Error("RRULE vazio");
  }
  // RRULE pode vir com prefixo "RRULE:" — strip.
  const cleaned = input.trim().replace(/^RRULE:/i, "").trim();
  if (!cleaned) throw new Error("RRULE vazio");

  const parts = cleaned.split(";");
  const map: Record<string, string> = {};
  for (const part of parts) {
    const [k, v] = part.split("=");
    if (!k || v === undefined) {
      throw new Error(`Trecho RRULE inválido: "${part}"`);
    }
    map[k.toUpperCase()] = v;
  }

  const freqRaw = (map.FREQ ?? "").toUpperCase();
  if (!["DAILY", "WEEKLY", "MONTHLY", "YEARLY"].includes(freqRaw)) {
    throw new Error(`FREQ ausente ou inválido: "${freqRaw}"`);
  }
  const freq = freqRaw as RRuleFreq;

  const interval = Math.max(1, Number(map.INTERVAL ?? 1) || 1);

  let byDay: number[] = [];
  if (map.BYDAY) {
    byDay = map.BYDAY.split(",").map((token) => {
      // Suporta "2MO" (RFC completo) — só interessa a parte final.
      const code = token.slice(-2).toUpperCase();
      if (!(code in BYDAY_TO_GETDAY)) {
        throw new Error(`BYDAY inválido: "${token}"`);
      }
      return BYDAY_TO_GETDAY[code];
    });
    byDay.sort((a, b) => a - b);
  }

  let count: number | null = null;
  if (map.COUNT !== undefined) {
    const n = Number(map.COUNT);
    if (!Number.isInteger(n) || n <= 0) {
      throw new Error(`COUNT inválido: "${map.COUNT}"`);
    }
    count = n;
  }

  let until: Date | null = null;
  if (map.UNTIL !== undefined) {
    // Formatos aceitos: 20261231T235959Z ou 20261231 (date-only).
    const u = map.UNTIL;
    if (/^\d{8}$/.test(u)) {
      until = new Date(`${u.slice(0, 4)}-${u.slice(4, 6)}-${u.slice(6, 8)}T23:59:59Z`);
    } else if (/^\d{8}T\d{6}Z?$/.test(u)) {
      const iso =
        `${u.slice(0, 4)}-${u.slice(4, 6)}-${u.slice(6, 8)}T` +
        `${u.slice(9, 11)}:${u.slice(11, 13)}:${u.slice(13, 15)}Z`;
      until = new Date(iso);
    } else {
      throw new Error(`UNTIL inválido: "${u}"`);
    }
    if (Number.isNaN(until.getTime())) {
      throw new Error(`UNTIL inválido: "${u}"`);
    }
  }

  if (count !== null && until !== null) {
    throw new Error("COUNT e UNTIL são mutuamente exclusivos");
  }

  return { freq, interval, byDay, count, until, raw: cleaned };
}

/** Wrapper que devolve {ok,error} em vez de lançar. */
export function validateRRULE(input: string): RecurrenceValidation {
  try {
    const parsed = parseRRULE(input);
    return { ok: true, parsed };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

/**
 * Expande um RRULE em ocorrências materializadas. Retorna no máximo
 * `MAX_OCCURRENCES` e respeita `until`/`count` da regra. A função
 * nunca gera ocorrências no passado (assume `dtstart` como base).
 *
 * Implementação:
 *  - DAILY: dtstart + n dias (com INTERVAL).
 *  - WEEKLY: dtstart + n semanas; filtra por BYDAY dentro de cada semana.
 *  - MONTHLY: dtstart + n meses (sem BYMONTHDAY/BYSETPOS por enquanto).
 *  - YEARLY: dtstart + n anos.
 *
 * Para DAILY+WEEKLY usamos o BYDAY como filtro (em WEEKLY obrigatório na
 * prática; em DAILY opcional — só filtra se vier).
 */
export function expandRRULE(args: {
  rrule: string;
  dtstart: Date;
  /** Limite customizado de ocorrências (default MAX_OCCURRENCES). */
  limit?: number;
}): RecurrenceOccurrence[] {
  const parsed = parseRRULE(args.rrule);
  const limit = Math.min(args.limit ?? MAX_OCCURRENCES, MAX_OCCURRENCES);
  const time = `${String(args.dtstart.getUTCHours()).padStart(2, "0")}:${String(
    args.dtstart.getUTCMinutes(),
  ).padStart(2, "0")}`;

  const occurrences: RecurrenceOccurrence[] = [];
  const cap = parsed.count ?? limit;
  const upperDate = parsed.until ?? new Date(args.dtstart.getTime() + 1000 * 60 * 60 * 24 * 365 * 5);

  let cursor = new Date(args.dtstart.getTime());
  let safety = 0;

  // Estratégia: avançar em saltos de "interval unidade da freq" e
  // aplicar filtros. Para WEEKLY com BYDAY, geramos todas as datas da
  // semana corrente que casam com BYDAY.
  while (occurrences.length < cap && safety < limit * 50) {
    safety++;

    if (parsed.freq === "DAILY") {
      if (matchesByDay(cursor, parsed.byDay)) {
        if (cursor.getTime() > upperDate.getTime()) break;
        occurrences.push({ date: isoDate(cursor), time });
        if (occurrences.length >= cap) break;
      }
      cursor = addDays(cursor, parsed.interval);
    } else if (parsed.freq === "WEEKLY") {
      // Pula para o início da semana atual (domingo).
      const weekStart = startOfWeek(cursor);
      const dtstartDay = isoDate(args.dtstart);
      for (let i = 0; i < 7; i++) {
        const day = addDays(weekStart, i);
        // Compara por DATA (YYYY-MM-DD) para não pular dias do mesmo dia
        // do dtstart por causa do horário. Isso evita falsos negativos
        // como dtstart=14:00 do dia X pulando X 00:00 da semana corrente.
        if (isoDate(day) < dtstartDay) continue;
        if (day.getTime() > upperDate.getTime()) break;
        if (!matchesByDay(day, parsed.byDay)) continue;
        occurrences.push({ date: isoDate(day), time });
        if (occurrences.length >= cap) break;
      }
      if (occurrences.length >= cap) break;
      // Avança N semanas inteiras (alinhado ao weekStart para o próximo
      // loop pegar todos os BYDAYs certos).
      cursor = addDays(weekStart, 7 * parsed.interval);
    } else if (parsed.freq === "MONTHLY") {
      if (cursor.getTime() > upperDate.getTime()) break;
      occurrences.push({ date: isoDate(cursor), time });
      if (occurrences.length >= cap) break;
      cursor = addMonths(cursor, parsed.interval);
    } else if (parsed.freq === "YEARLY") {
      if (cursor.getTime() > upperDate.getTime()) break;
      occurrences.push({ date: isoDate(cursor), time });
      if (occurrences.length >= cap) break;
      cursor = addYears(cursor, parsed.interval);
    } else {
      break;
    }
  }

  return occurrences;
}

/** Versão que NÃO quebra o input — devolve {ok,error,occurrences}. */
export function previewOccurrences(args: {
  rrule: string;
  dtstart: Date;
  limit?: number;
}):
  | { ok: true; occurrences: RecurrenceOccurrence[] }
  | { ok: false; error: string } {
  const validation = validateRRULE(args.rrule);
  if (!validation.ok) return { ok: false, error: validation.error };
  try {
    const occurrences = expandRRULE(args);
    return { ok: true, occurrences };
  } catch (err) {
    return { ok: false, error: (err as Error).message };
  }
}

// ---------------- helpers ----------------

function matchesByDay(d: Date, byDay: number[]): boolean {
  if (byDay.length === 0) return true;
  return byDay.includes(d.getUTCDay());
}

function addDays(d: Date, n: number): Date {
  const out = new Date(d.getTime());
  out.setUTCDate(out.getUTCDate() + n);
  return out;
}

function addMonths(d: Date, n: number): Date {
  const out = new Date(d.getTime());
  out.setUTCMonth(out.getUTCMonth() + n);
  return out;
}

function addYears(d: Date, n: number): Date {
  const out = new Date(d.getTime());
  out.setUTCFullYear(out.getUTCFullYear() + n);
  return out;
}

function startOfWeek(d: Date): Date {
  const out = new Date(d.getTime());
  out.setUTCHours(0, 0, 0, 0);
  out.setUTCDate(out.getUTCDate() - out.getUTCDay());
  return out;
}

function isoDate(d: Date): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(
    d.getUTCDate(),
  ).padStart(2, "0")}`;
}

export type RecurrenceAgentState = {
  lastValidatedRule: ParsedRRule | null;
  lastPreviewCount: number;
};

export class RecurrenceAgent {
  private state: RecurrenceAgentState = {
    lastValidatedRule: null,
    lastPreviewCount: 0,
  };

  /** API pública: parseia + valida e atualiza state. */
  validateRRULE(rrule: string): RecurrenceValidation {
    const result = validateRRULE(rrule);
    if (result.ok) this.state.lastValidatedRule = result.parsed;
    return result;
  }

  /** API pública: preview de ocorrências. */
  previewOccurrences(args: {
    rrule: string;
    dtstart: Date;
    limit?: number;
  }):
    | { ok: true; occurrences: RecurrenceOccurrence[] }
    | { ok: false; error: string } {
    const result = previewOccurrences(args);
    if (result.ok) this.state.lastPreviewCount = result.occurrences.length;
    return result;
  }

  getState(): RecurrenceAgentState {
    return { ...this.state };
  }

  /** Helper para a UI: devolve BYDAY no formato RFC (MO,TU) para input. */
  static toByDayString(getDayValues: number[]): string {
    return getDayValues
      .slice()
      .sort((a, b) => a - b)
      .map((d) => GETDAY_TO_BYDAY[d])
      .join(",");
  }
}