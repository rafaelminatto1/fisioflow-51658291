import { describe, expect, it } from "vitest";
import { classifyTool, getAvailableTools, requiresApproval } from "../policies/toolPolicy";

describe("toolPolicy", () => {
  it("falha fechado para ferramenta desconhecida", () => {
    expect(classifyTool("unknown_tool")).toBe("unknown");
    expect(requiresApproval("unknown_tool")).toBe(true);
  });

  it("não expõe ferramentas profissionais para pacientes ou papéis desconhecidos", () => {
    expect(getAvailableTools(["patient"])).toEqual([]);
    expect(getAvailableTools(["viewer"])).toEqual([]);
    expect(getAvailableTools([])).toEqual([]);
  });

  it("limita recepcionistas às ferramentas operacionais", () => {
    expect(getAvailableTools(["recepcionista"])).toEqual([
      "get_daily_appointments",
      "search_patients",
      "schedule_session",
    ]);
  });

  it("permite leituras clínicas ao fisioterapeuta e exige aprovação para escrita", () => {
    const tools = getAvailableTools(["fisioterapeuta"]);

    expect(tools).toContain("get_patient_history");
    expect(tools).toContain("search_clinical_knowledge");
    expect(tools).toContain("schedule_session");
    expect(requiresApproval("get_patient_history")).toBe(false);
    expect(requiresApproval("schedule_session")).toBe(true);
  });

  it("combina múltiplos papéis sem duplicar ferramentas", () => {
    const tools = getAvailableTools(["recepcionista", "fisioterapeuta"]);
    expect(new Set(tools).size).toBe(tools.length);
    expect(tools).toContain("search_evidence");
    expect(tools).toContain("schedule_session");
  });
});
