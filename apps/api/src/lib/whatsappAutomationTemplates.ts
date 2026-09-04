/**
 * Templates de automação do WhatsApp (Meta Cloud API).
 *
 * Definições centrais dos 4 templates usados pelos fluxos automáticos. Cada um
 * tem {{1}} = primeiro nome do paciente. O registro na Meta é feito via
 * `POST /api/whatsapp/inbox/templates/automation/register`; a APROVAÇÃO é
 * assíncrona (lado da Meta). Enquanto não aprovados + com o gate
 * `settings.crm_whatsapp.automations_enabled` ligado, os fluxos NÃO enviam.
 */
export type AutomationTemplate = {
  name: string;
  language: string;
  category: "UTILITY" | "MARKETING";
  body: string;
};

export type AutomationTemplateKey =
  | "boas_vindas_paciente"
  | "feedback_atendimento"
  | "lembrete_exercicios_v1"
  | "avaliacao_google"
  | "tarefa_urgente_equipe"
  | "retencao_pos_alivio_dor"
  | "alerta_churn_pacote_10"
  | "ficha_cadastral_inicial";

export const AUTOMATION_TEMPLATES: Record<AutomationTemplateKey, AutomationTemplate> = {
  // Já existe APROVADO na Meta como MARKETING e SEM variáveis. Espelhamos aqui
  // (0 vars) para que o envio não mande parâmetros que a Meta rejeitaria.
  boas_vindas_paciente: {
    name: "boas_vindas_paciente",
    language: "pt_BR",
    category: "MARKETING",
    body:
      "Olá! Seja bem-vindo(a) à nossa clínica. É um prazer ter você conosco. " +
      "Nossa equipe está pronta para cuidar de você. Em caso de dúvidas, basta responder a esta mensagem!",
  },
  feedback_atendimento: {
    name: "feedback_atendimento",
    language: "pt_BR",
    category: "UTILITY",
    body:
      "Olá {{1}}! Como foi o seu atendimento hoje na Activity Fisioterapia? " +
      "Sua opinião nos ajuda a melhorar — responda esta mensagem com o que achou. 🙏",
  },
  lembrete_exercicios_v1: {
    name: "lembrete_exercicios_v1",
    language: "pt_BR",
    category: "UTILITY",
    body:
      "Oi {{1}}! 💪 Passando para lembrar dos seus exercícios em casa. " +
      "Manter a constância acelera sua recuperação. Conte com a gente se precisar!",
  },
  // Interno (equipe): tarefa URGENTE atribuída/vencendo. Variáveis nunca no
  // início/fim do body (regra da Meta).
  tarefa_urgente_equipe: {
    name: "tarefa_urgente_equipe",
    language: "pt_BR",
    category: "UTILITY",
    body:
      "Olá {{1}}! Você tem uma tarefa URGENTE no FisioFlow: {{2}} (prazo: {{3}}). " +
      "Acesse o painel de tarefas para ver os detalhes.",
  },
  avaliacao_google: {
    name: "avaliacao_google",
    language: "pt_BR",
    category: "MARKETING",
    body:
      "Olá {{1}}! Que bom ter você na Activity Fisioterapia. 🌟 " +
      "Se estiver gostando do acompanhamento, uma avaliação no Google nos ajudaria muito. Obrigado!",
  },
  // Baseado no estudo clínico de Åxman et al. (2026): previne o abandono precoce no ponto cego do alívio da dor
  retencao_pos_alivio_dor: {
    name: "retencao_pos_alivio_dor",
    language: "pt_BR",
    category: "UTILITY",
    body:
      "Olá {{1}}! Parabéns pela melhora da dor na sua última sessão! Cientificamente, a fase sem dor é o momento mais crucial do tratamento: é agora que fortalecemos e estabilizamos a musculatura para evitar recidivas. Vamos marcar sua próxima sessão?",
  },
  // Baseado em Fatoye et al. (2024) e Marshall et al. (2025): alerta de inatividade > 7 dias em pacotes
  alerta_churn_pacote_10: {
    name: "alerta_churn_pacote_10",
    language: "pt_BR",
    category: "UTILITY",
    body:
      "Olá {{1}}! Notamos que faz mais de 7 dias desde sua última sessão e você ainda tem sessões do seu pacote em aberto. Manter a frequência semanal é fundamental para sua recuperação funcional completa. Qual o melhor horário para esta semana?",
  },
  // Template oficial de admissão digital e mapa de dor pré-consulta (World Physiotherapy & JMIR)
  ficha_cadastral_inicial: {
    name: "ficha_cadastral_inicial",
    language: "pt_BR",
    category: "UTILITY",
    body:
      "Olá {{1}}! Para personalizarmos seu atendimento na Activity Fisioterapia, por favor preencha sua ficha rápida de cadastro e mapa de dor (leva apenas 2 minutos): {{2}} . Se tiver exames recentes, traga-os na sua consulta!",
  },
};

/** Número de variáveis {{n}} no corpo do template. */
export function templateVarCount(body: string): number {
  const matches = body.match(/\{\{\s*\d+\s*\}\}/g);
  return matches ? new Set(matches).size : 0;
}

export type TemplateComponent = {
  type: string;
  text?: string;
  example?: { body_text?: string[][] };
};

export type TemplateRegistrationPayload = {
  name: string;
  category: string;
  language: string;
  components: TemplateComponent[];
};

/**
 * Monta o payload para `POST /{WABA}/message_templates`. A Meta exige
 * `example.body_text` quando o corpo tem variáveis.
 */
export function automationTemplatePayload(t: AutomationTemplate): TemplateRegistrationPayload {
  const varCount = templateVarCount(t.body);
  const body: TemplateComponent = { type: "BODY", text: t.body };
  if (varCount > 0) {
    const examples =
      t.name === "ficha_cadastral_inicial"
        ? ["Maria", "https://moocafisio.com.br/triagem/tri_exemplo"]
        : t.name === "tarefa_urgente_equipe"
          ? ["Rafael", "Enviar relatório", "Hoje 18:00"]
          : Array.from({ length: varCount }, () => "Maria");

    body.example = { body_text: [examples] };
  }
  return {
    name: t.name,
    category: t.category,
    language: t.language,
    components: [body],
  };
}
