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
  | "eventos_realizados_reativacao"
  | "juventus_reativacao_recovery";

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
  eventos_realizados_reativacao: {
    name: "eventos_realizados_reativacao",
    language: "pt_BR",
    category: "MARKETING",
    body:
      "Oi, {{1}}! Tudo bem? 😊\n" +
      "Aqui é a Amanda, da Activity Fisioterapia! Foi um prazer te conhecer na corrida Juventus no dia 30/08, na ação que realizamos liberação miofascial. 🥊✨\n\n" +
      "Como fomos parceiros do evento, você ganhou uma Avaliação Fisioterapêutica Gratuita aqui na Activity! 💙Seu bônus pode ser utilizado até 15/09/2026.\n\n" +
      "Nós fazemos desde a Avaliação Clínica para cuidar de dores, até a Liberação Miofascial para melhorar sua performance e prevenir lesões. E se quiser conhecer um pouquinho mais do nosso trabalho, dá uma olhadinha nesse vídeo: 👆\n\n" +
      "Se quiser aproveitar o bônus, posso te ajudar a encontrar um horário que fique confortável para você. 😊",
  },
  juventus_reativacao_recovery: {
    name: "juventus_reativacao_recovery",
    language: "pt_BR",
    category: "MARKETING",
    body:
      "Oi, {{1}}! Tudo bem? 😊\n" +
      "Aqui é a Amanda, da Activity Fisioterapia! Foi um prazer te conhecer no dia 30/08, na ação que realizamos na Corrida do Juventus✨\n\n" +
      "Como fomos parceiros do evento, você ganhou uma Avaliação Fisioterapêutica Gratuita aqui na Activity! 💙Seu bônus pode ser utilizado até 15/09/2026.\n\n" +
      "Nós fazemos desde a Avaliação Clínica para cuidar de dores, até a Liberação Miofascial para melhorar sua performance e prevenir lesões. E se quiser conhecer um pouquinho mais do nosso trabalho, dá uma olhadinha nesse vídeo: 👇\n\n" +
      "Se quiser aproveitar o bônus, posso te ajudar a encontrar um horário que fique confortável para você. 😊",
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
    body.example = { body_text: [Array.from({ length: varCount }, () => "Maria")] };
  }
  return {
    name: t.name,
    category: t.category,
    language: t.language,
    components: [body],
  };
}
