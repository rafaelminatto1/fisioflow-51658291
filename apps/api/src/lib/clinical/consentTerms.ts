/**
 * Termos de consentimento LGPD, versionados.
 *
 * O texto aceito é COPIADO para `consent_records.terms_text` no momento do
 * aceite. Alterar um texto aqui NÃO reescreve o passado — é exatamente por isso
 * que o texto é congelado na linha em vez de referenciado por id.
 *
 * Ao mudar qualquer texto, crie uma VERSÃO NOVA. Nunca edite uma versão já
 * publicada: consentimentos antigos apontam para ela e a prova depende de o
 * texto continuar sendo o que a pessoa leu.
 */

export const CONSENT_TYPES = [
  "dados_pessoais",
  "dados_sensiveis",
  "comunicacao_marketing",
  "uso_imagem",
] as const;

export type ConsentType = (typeof CONSENT_TYPES)[number];

export const CAPTURE_CONTEXTS = [
  "link_paciente",
  "quiosque_clinica",
  "assistido_equipe",
] as const;

export type CaptureContext = (typeof CAPTURE_CONTEXTS)[number];

export interface ConsentTerm {
  type: ConsentType;
  version: string;
  /** Rótulo curto do checkbox. */
  label: string;
  /** Texto integral exibido e congelado no registro. */
  text: string;
  /**
   * Sem este consentimento não existe base legal para atender — o envio é
   * bloqueado. Os demais são genuinamente opcionais: pré-selecionar ou
   * obrigar descaracteriza o consentimento perante a LGPD.
   */
  required: boolean;
}

const TERMS: Record<ConsentType, ConsentTerm> = {
  dados_pessoais: {
    type: "dados_pessoais",
    version: "2026-08-01",
    label: "Tratamento dos meus dados pessoais e de saúde",
    required: true,
    text:
      "Autorizo a clínica a coletar, armazenar e tratar meus dados pessoais e de saúde " +
      "com a finalidade de prestar atendimento fisioterapêutico, manter meu prontuário e " +
      "cumprir obrigações legais e regulatórias, nos termos da Lei nº 13.709/2018 (LGPD). " +
      "Os dados são mantidos pelo prazo exigido pela legislação e pelas normas do COFFITO, " +
      "e não são compartilhados com terceiros sem autorização específica, salvo quando a " +
      "lei exigir. Posso solicitar acesso, correção ou exclusão dos meus dados a qualquer " +
      "momento pelos canais de atendimento da clínica.",
  },

  dados_sensiveis: {
    type: "dados_sensiveis",
    version: "2026-08-01",
    label: "Registro de informações clínicas detalhadas",
    required: false,
    text:
      "Autorizo o registro de informações de saúde consideradas dados sensíveis pela LGPD " +
      "— histórico clínico, diagnósticos, exames, medicações em uso e evolução do " +
      "tratamento — para acompanhamento da minha reabilitação. Estas informações são " +
      "acessíveis apenas à equipe assistencial envolvida no meu cuidado.",
  },

  comunicacao_marketing: {
    type: "comunicacao_marketing",
    version: "2026-08-01",
    label: "Receber comunicações da clínica",
    required: false,
    text:
      "Autorizo a clínica a me enviar comunicações por WhatsApp, e-mail ou SMS sobre " +
      "lembretes de consulta, orientações de exercícios, conteúdo educativo, novidades e " +
      "ofertas de serviços. Este consentimento é facultativo, independe do meu atendimento " +
      "e posso revogá-lo a qualquer momento, sem qualquer prejuízo ao meu tratamento.",
  },

  uso_imagem: {
    type: "uso_imagem",
    version: "2026-08-01",
    label: "Uso da minha imagem",
    required: false,
    text:
      "Autorizo o uso de fotos e vídeos captados durante a avaliação e o tratamento para " +
      "fins de divulgação da clínica em redes sociais, site e materiais educativos. Este " +
      "consentimento é facultativo, independe do meu atendimento e posso revogá-lo a " +
      "qualquer momento. A revogação interrompe usos futuros, mas não alcança materiais " +
      "já publicados antes do pedido.",
  },
};

export function isConsentType(value: unknown): value is ConsentType {
  return typeof value === "string" && (CONSENT_TYPES as readonly string[]).includes(value);
}

export function isCaptureContext(value: unknown): value is CaptureContext {
  return typeof value === "string" && (CAPTURE_CONTEXTS as readonly string[]).includes(value);
}

/** Termos vigentes, na ordem em que devem aparecer no formulário. */
export function getActiveConsentTerms(): ConsentTerm[] {
  return CONSENT_TYPES.map((type) => TERMS[type]);
}

export function getConsentTerm(type: ConsentType): ConsentTerm {
  return TERMS[type];
}

/** Tipos sem os quais não há base legal para atender. */
export function getRequiredConsentTypes(): ConsentType[] {
  return CONSENT_TYPES.filter((type) => TERMS[type].required);
}

export interface SubmittedConsent {
  type: ConsentType;
  granted: boolean;
}

export interface ConsentValidationResult {
  ok: boolean;
  /** Tipos obrigatórios ausentes ou negados. */
  missing: ConsentType[];
  /** Aceites válidos, já com versão e texto resolvidos para persistência. */
  resolved: Array<SubmittedConsent & { version: string; text: string }>;
}

/**
 * Valida o que o formulário enviou.
 *
 * Entradas desconhecidas são descartadas em silêncio — um cliente antigo ou uma
 * requisição adulterada não deve derrubar o cadastro, mas também não pode
 * inventar um tipo de consentimento que a clínica não oferece.
 */
export function validateSubmittedConsents(input: unknown): ConsentValidationResult {
  const raw = Array.isArray(input) ? input : [];

  const submitted = new Map<ConsentType, boolean>();
  for (const item of raw) {
    if (!item || typeof item !== "object") continue;
    const { type, granted } = item as { type?: unknown; granted?: unknown };
    if (!isConsentType(type)) continue;
    submitted.set(type, granted === true);
  }

  const missing = getRequiredConsentTypes().filter((type) => submitted.get(type) !== true);

  // Persistimos o "não" tanto quanto o "sim": saber que a pessoa recusou
  // marketing é o que impede de incluí-la numa campanha por engano depois.
  const resolved = [...submitted.entries()].map(([type, granted]) => ({
    type,
    granted,
    version: TERMS[type].version,
    text: TERMS[type].text,
  }));

  return { ok: missing.length === 0, missing, resolved };
}
