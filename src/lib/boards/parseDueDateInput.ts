/** Ano mínimo/máximo aceito para um prazo — evita datas absurdas por digitação. */
const MIN_YEAR = 2000;
const MAX_YEAR = 2100;

/**
 * Converte o valor de um `input[type=date]` em um ISO string persistível.
 *
 * O `onChange` desse input dispara a cada tecla. Enquanto o ano está incompleto
 * o valor pode ser inválido ("2026-13-99" → Invalid Date, e `toISOString()`
 * lança RangeError) ou válido porém absurdo ("0002-01-01", ao digitar só o "2"
 * do ano). Retorna `null` nesses casos, para o chamador simplesmente ignorar.
 *
 * Fixa o horário em 12:00 local para que a conversão para UTC não empurre o
 * prazo para o dia anterior ou seguinte em nenhum fuso do Brasil.
 */
export function parseDueDateInput(value: string): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;

  const [, y, m, d] = match;
  const year = Number(y);
  if (year < MIN_YEAR || year > MAX_YEAR) return null;

  const parsed = new Date(`${value}T12:00:00`);
  if (Number.isNaN(parsed.getTime())) return null;

  // O construtor de Date faz rollover silencioso: "2026-02-31" vira 3 de março.
  // Confere os componentes de volta para rejeitar datas que não existem.
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() + 1 !== Number(m) ||
    parsed.getDate() !== Number(d)
  ) {
    return null;
  }

  return parsed.toISOString();
}
