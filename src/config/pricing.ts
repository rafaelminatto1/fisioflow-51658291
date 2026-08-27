/**
 * Tabela de preços da clínica — fonte única.
 *
 * Estes valores estavam duplicados em quatro arquivos (o modal de agendamento,
 * a aba de pagamento, o registro rápido do quick view e o popover de pacote),
 * com números que já divergiam entre si. Mudar preço virava caça ao literal.
 *
 * O valor do paciente (`patients.session_value`) continua vencendo quando
 * existe; isto aqui é o padrão da casa. Quando a clínica ganhar configuração
 * de preço por organização, é este módulo que passa a lê-la — os consumidores
 * não mudam.
 */
export const PRECOS = {
  /** Sessão avulsa, sem pacote. */
  avulsa: 180,
  /** Valor por sessão quando vem de um pacote. */
  pacote: 170,
  /** Desconto do Pix, aplicado sobre a avulsa. */
  pix: 160,
  /** Pacote fechado de 10 sessões. */
  pacote10: 1700,
  /** Pacote de 10 sessões pago no Pix. */
  pacote10Pix: 1600,
  /** Pacote fechado de 5 sessões. */
  pacote5: 900,
} as const;

/** Máximo de parcelas no crédito — sem juros. */
export const MAX_PARCELAS = 6;

export const AVULSA_PRICE = PRECOS.avulsa;
export const PACOTE_PRICE = PRECOS.pacote;
export const PIX_PRICE = PRECOS.pix;
export const PACOTE_10_PRICE = PRECOS.pacote10;
export const PACOTE_10_PIX_PRICE = PRECOS.pacote10Pix;
export const PACOTE_5_PRICE = PRECOS.pacote5;

/** Valor avulso que vale para este paciente: o dele, ou o padrão da casa. */
export function valorDaSessao(paciente?: { session_value?: number | null } | null): number {
  const proprio = paciente?.session_value;
  return typeof proprio === "number" && proprio > 0 ? proprio : PRECOS.avulsa;
}
