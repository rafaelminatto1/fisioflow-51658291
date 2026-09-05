import { describe, it, expect } from "vitest";
import {
  AUTOMATION_TEMPLATES,
  automationTemplatePayload,
  templateVarCount,
  type AutomationTemplate,
} from "../whatsappAutomationTemplates";

describe("whatsappAutomationTemplates", () => {
  it("define os 5 templates de automação com os nomes esperados pelos fluxos", () => {
    expect(AUTOMATION_TEMPLATES.boas_vindas_paciente.name).toBe("boas_vindas_paciente");
    expect(AUTOMATION_TEMPLATES.feedback_atendimento.name).toBe("feedback_atendimento");
    expect(AUTOMATION_TEMPLATES.lembrete_exercicios_v1.name).toBe("lembrete_exercicios_v1");
    expect(AUTOMATION_TEMPLATES.avaliacao_google.name).toBe("avaliacao_google");
    expect(AUTOMATION_TEMPLATES.sessao_agendada_calendario_v1.name).toBe("sessao_agendada_calendario_v1");
  });

  it("todos usam pt_BR", () => {
    for (const t of Object.values(AUTOMATION_TEMPLATES) as AutomationTemplate[]) {
      expect(t.language).toBe("pt_BR");
    }
  });

  it("boas_vindas_paciente tem 0 variáveis; os demais têm 1 (exceto sessao_agendada_calendario_v1 com 3)", () => {
    expect(templateVarCount(AUTOMATION_TEMPLATES.boas_vindas_paciente.body)).toBe(0);
    expect(templateVarCount(AUTOMATION_TEMPLATES.feedback_atendimento.body)).toBe(1);
    expect(templateVarCount(AUTOMATION_TEMPLATES.lembrete_exercicios_v1.body)).toBe(1);
    expect(templateVarCount(AUTOMATION_TEMPLATES.avaliacao_google.body)).toBe(1);
    expect(templateVarCount(AUTOMATION_TEMPLATES.sessao_agendada_calendario_v1.body)).toBe(3);
  });

  it("o payload de registro inclui example.body_text quando o corpo tem variável (exigência da Meta)", () => {
    const payload = automationTemplatePayload(AUTOMATION_TEMPLATES.feedback_atendimento);
    expect(payload.name).toBe("feedback_atendimento");
    expect(payload.language).toBe("pt_BR");
    const body = payload.components.find((c) => c.type === "BODY");
    expect(body?.text).toContain("{{1}}");
    expect(body?.example?.body_text?.[0]?.length).toBe(1);
  });

  it("sessao_agendada_calendario_v1 tem 3 variáveis e componente BUTTONS (URL) para calendário", () => {
    const payload = automationTemplatePayload(AUTOMATION_TEMPLATES.sessao_agendada_calendario_v1);
    expect(payload.name).toBe("sessao_agendada_calendario_v1");
    expect(payload.category).toBe("UTILITY");
    const body = payload.components.find((c) => c.type === "BODY");
    expect(body?.text).toContain("{{1}}");
    expect(body?.text).toContain("{{2}}");
    expect(body?.text).toContain("{{3}}");
    expect(body?.example?.body_text?.[0]?.length).toBe(3);

    const buttons = payload.components.find((c) => c.type === "BUTTONS");
    expect(buttons).toBeDefined();
    expect(buttons?.text).toBe("Adicionar ao calendário");
    const btn = (buttons as any)?.buttons?.[0];
    expect(btn?.type).toBe("URL");
    expect(btn?.url).toMatch(/^https:\/\/app\.moocafisio\.com\.br\/c\/\{\{4\}\}$/);
    expect(btn?.example?.[0]).toMatch(/^https:\/\/app\.moocafisio\.com\.br\/c\/[a-f0-9]{64,}$/);
  });
});