import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { useForm } from "react-hook-form";
import type { AppointmentFormData, RecurringConfig } from "@/types/appointment";
import { AppointmentInfoTab } from "../AppointmentModal/AppointmentInfoTab";

const therapists = [
  { id: "therapist-1", name: "Marina Lopes", crefito: "CREFITO-3/12345", selectable: true },
];

vi.mock("@/hooks/useStatusConfig", () => ({
  useStatusConfig: () => ({
    allStatuses: ["agendado"],
    statusConfig: { agendado: { label: "Agendado", color: "#2563eb" } },
  }),
}));

vi.mock("@/hooks/useInterns", () => ({
  INTERN_SELECT_NONE: "__none__",
  INTERN_PLACEHOLDER: "Escolher estagiário(a)",
  useInterns: () => ({
    interns: [{ id: "intern-1", name: "João Silva", selectable: true }],
    isLoading: false,
  }),
}));

vi.mock("@/hooks/useClinicPricing", () => ({
  useClinicPricing: () => ({ precos: { avulsa: 100, pix: 90 } }),
}));

vi.mock("@/components/ai/MagicTextarea", () => ({
  MagicTextarea: () => null,
}));
vi.mock("../AppointmentPatientSelectionSection", () => ({
  AppointmentPatientSelectionSection: () => null,
}));
vi.mock("../AppointmentDateTimeSection", () => ({
  AppointmentDateTimeSection: () => null,
}));
vi.mock("../AppointmentModal/AppointmentPaymentDialog", () => ({
  AppointmentPaymentDialog: () => null,
  PAYMENT_METHOD_LABELS: {},
}));
vi.mock("../AppointmentModal/AppointmentRecurrenceDialog", () => ({
  AppointmentRecurrenceDialog: () => null,
  describeRecurrence: () => "Sessão única",
}));

const recurringConfig = {
  frequency: "weekly",
  interval: 1,
  endType: "after",
  endAfter: 1,
} as RecurringConfig;

function AppointmentTeamHarness() {
  const methods = useForm<AppointmentFormData>({
    defaultValues: {
      therapist_id: "",
      intern_id: "",
      appointment_date: "2026-09-01",
      appointment_time: "09:00",
      duration: 60,
      status: "agendado",
      payment_status: "pending",
      payment_amount: 0,
      payment_method: "",
      installments: 1,
      session_package_id: null,
      notes: "",
      patient_id: "",
      is_recurring: false,
    } as AppointmentFormData,
  });

  return (
    <AppointmentInfoTab
      methods={methods}
      currentMode="create"
      patients={[]}
      patientsLoading={false}
      onQuickPatientCreate={vi.fn()}
      lastCreatedPatient={null}
      normalizedAppointmentPatientName=""
      selectedPatientName=""
      timeSlots={[]}
      isCalendarOpen={false}
      setIsCalendarOpen={vi.fn()}
      getMinCapacityForInterval={vi.fn(() => 1)}
      conflictCount={0}
      therapists={therapists}
      therapistsLoading={false}
      recurringConfig={recurringConfig}
      setRecurringConfig={vi.fn()}
    />
  );
}

describe("AppointmentInfoTab — campos da equipe", () => {
  beforeAll(() => {
    Element.prototype.hasPointerCapture = vi.fn(() => false);
    Element.prototype.setPointerCapture = vi.fn();
    Element.prototype.releasePointerCapture = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it("mostra o profissional escolhido no Controller", async () => {
    const user = userEvent.setup();
    render(<AppointmentTeamHarness />);

    const [, therapistSelect] = screen.getAllByRole("combobox");
    expect(therapistSelect).toHaveTextContent("Escolher fisioterapeuta");

    await user.click(therapistSelect);
    await user.click(await screen.findByRole("option", { name: /Marina Lopes/ }));

    expect(therapistSelect).toHaveTextContent("Marina Lopes");
    expect(therapistSelect).not.toHaveTextContent("Escolher fisioterapeuta");
  });

  it("mostra o estagiário escolhido no Controller", async () => {
    const user = userEvent.setup();
    render(<AppointmentTeamHarness />);

    const [, , internSelect] = screen.getAllByRole("combobox");
    expect(internSelect).toHaveTextContent("Escolher estagiário(a)");

    await user.click(internSelect);
    await user.click(await screen.findByRole("option", { name: "João Silva" }));

    expect(internSelect).toHaveTextContent("João Silva");
  });
});

describe("useTherapists desabilitado", () => {
  it("não reporta carregamento quando a busca está desligada", async () => {
    const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
    const { renderHook, waitFor } = await import("@testing-library/react");
    const { useTherapists } = await import("@/hooks/useTherapists");

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useTherapists({ enabled: false }), { wrapper });

    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.therapists).toEqual([]);
  });
});
