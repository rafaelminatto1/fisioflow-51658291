/**
 * Vocabulario de status de paciente.
 *
 * A escrita passa por normalizePatientStatus (routes/patients.ts), que traduz
 * apelidos de entrada para um conjunto fechado em PT-BR. "ativo" e um desses
 * apelidos: vira "Em Tratamento" antes de chegar ao banco. Por isso, filtrar por
 * `status = 'ativo'` em SQL casa com zero linhas — sempre casou, em silencio.
 *
 * Os dois conjuntos abaixo existem porque "ativo" quer dizer coisas diferentes
 * conforme a pergunta, e deixar isso implicito foi o que permitiu o bug.
 */

/** Todo status que a normalizacao pode produzir. */
export const STATUS_PACIENTE = [
  "Inicial",
  "Em Tratamento",
  "Recuperação",
  "Concluído",
  "Alta",
  "Arquivado",
] as const;

/**
 * Paciente sob acompanhamento clinico agora — o alvo de vigilancia e alerta.
 * Nao inclui "Inicial": cadastrado ainda nao e o mesmo que em tratamento.
 */
export const EM_ACOMPANHAMENTO: readonly string[] = ["Em Tratamento", "Recuperação"];
