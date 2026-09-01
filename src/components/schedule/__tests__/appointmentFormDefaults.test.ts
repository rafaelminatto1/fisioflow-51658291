import { describe, expect, it } from "vitest";
import { shouldApplyDelayedTherapistDefault } from "@/components/schedule/AppointmentModal/hooks/useAppointmentForm";

describe("shouldApplyDelayedTherapistDefault", () => {
  it("preseleciona o profissional quando ele chega após um formulário novo vazio", () => {
    expect(
      shouldApplyDelayedTherapistDefault({
        hasAppointment: false,
        currentTherapistId: "",
        effectiveTherapistId: "therapist-1",
        isDirty: false,
      }),
    ).toBe(true);
  });

  it("preserva a escolha manual e formulários de edição", () => {
    expect(
      shouldApplyDelayedTherapistDefault({
        hasAppointment: false,
        currentTherapistId: "therapist-2",
        effectiveTherapistId: "therapist-1",
        isDirty: true,
      }),
    ).toBe(false);
    expect(
      shouldApplyDelayedTherapistDefault({
        hasAppointment: true,
        currentTherapistId: "",
        effectiveTherapistId: "therapist-1",
        isDirty: false,
      }),
    ).toBe(false);
  });
});
