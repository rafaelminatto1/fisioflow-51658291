import { describe, expect, it } from "vitest";

async function loadSubject() {
  return import("./clinical-linking.mjs").catch(() => ({
    selectZenFisioSessionCandidate: () => undefined,
  }));
}

describe("selectZenFisioSessionCandidate", () => {
  it("prefere a sessão vinculada ao agendamento exato", async () => {
    const { selectZenFisioSessionCandidate } = await loadSubject();
    const exact = { id: "session-exact", appointment_id: "appointment-1", distance_seconds: 120 };
    const unlinked = { id: "session-unlinked", appointment_id: null, distance_seconds: 0 };

    expect(selectZenFisioSessionCandidate([unlinked, exact], "appointment-1")).toBe(exact);
  });

  it("usa sessão sem vínculo como fallback", async () => {
    const { selectZenFisioSessionCandidate } = await loadSubject();
    const unlinked = { id: "session-unlinked", appointment_id: null, distance_seconds: 30 };

    expect(selectZenFisioSessionCandidate([unlinked], "appointment-1")).toBe(unlinked);
  });

  it("não reutiliza sessão vinculada a outro agendamento", async () => {
    const { selectZenFisioSessionCandidate } = await loadSubject();
    const wrong = { id: "session-wrong", appointment_id: "appointment-2", distance_seconds: 0 };

    expect(selectZenFisioSessionCandidate([wrong], "appointment-1")).toBeNull();
  });
});

describe("planZenFisioSessionMerge", () => {
  it("preserva observação existente diferente", async () => {
    const subject = await loadSubject();
    const planZenFisioSessionMerge =
      "planZenFisioSessionMerge" in subject ? subject.planZenFisioSessionMerge : () => undefined;

    expect(planZenFisioSessionMerge({
      existingObservation: "Texto editado no MoocaFisio",
      sourceObservation: "Texto original do ZenFisio",
      existingAppointmentId: null,
      appointmentId: "appointment-1",
    })).toEqual({ writeObservation: false, linkAppointment: true, conflict: true });
  });

  it("preenche observação existente vazia", async () => {
    const subject = await loadSubject();
    const planZenFisioSessionMerge =
      "planZenFisioSessionMerge" in subject ? subject.planZenFisioSessionMerge : () => undefined;

    expect(planZenFisioSessionMerge({
      existingObservation: "",
      sourceObservation: "Texto original do ZenFisio",
      existingAppointmentId: null,
      appointmentId: "appointment-1",
    })).toEqual({ writeObservation: true, linkAppointment: true, conflict: false });
  });

  it("não altera observação idêntica já vinculada", async () => {
    const subject = await loadSubject();
    const planZenFisioSessionMerge =
      "planZenFisioSessionMerge" in subject ? subject.planZenFisioSessionMerge : () => undefined;

    expect(planZenFisioSessionMerge({
      existingObservation: "Mesmo texto",
      sourceObservation: "Mesmo texto",
      existingAppointmentId: "appointment-1",
      appointmentId: "appointment-1",
    })).toEqual({ writeObservation: false, linkAppointment: false, conflict: false });
  });
});

describe("stripZenFisioNextSessionLabel", () => {
  it("remove o rótulo isolado sem remover o conteúdo clínico", async () => {
    const subject = await loadSubject();
    const stripZenFisioNextSessionLabel =
      "stripZenFisioNextSessionLabel" in subject ? subject.stripZenFisioNextSessionLabel : () => undefined;

    expect(stripZenFisioNextSessionLabel("Conduta atual\nPróxima Sessão\nExercício planejado")).toBe(
      "Conduta atual\nExercício planejado",
    );
  });

  it("remove o rótulo usado como prefixo e preserva o restante", async () => {
    const subject = await loadSubject();
    const stripZenFisioNextSessionLabel =
      "stripZenFisioNextSessionLabel" in subject ? subject.stripZenFisioNextSessionLabel : () => undefined;

    expect(stripZenFisioNextSessionLabel("Próxima Sessão P.O. joelho D")).toBe("P.O. joelho D");
  });

  it("remove todas as ocorrências e mantém parágrafos", async () => {
    const subject = await loadSubject();
    const stripZenFisioNextSessionLabel =
      "stripZenFisioNextSessionLabel" in subject ? subject.stripZenFisioNextSessionLabel : () => undefined;

    expect(stripZenFisioNextSessionLabel("A\n\nPróxima   Sessão\n\nB Próxima Sessão C")).toBe("A\n\nB C");
  });
});
