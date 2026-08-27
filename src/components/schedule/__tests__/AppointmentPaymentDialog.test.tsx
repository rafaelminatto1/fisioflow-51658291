import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  AppointmentPaymentDialog,
  type PaymentDraft,
} from "@/components/schedule/AppointmentModal/AppointmentPaymentDialog";

const pacotesAtivos: any[] = [];
vi.mock("@/hooks/usePackages", () => ({
  usePatientPackages: () => ({ data: pacotesAtivos, isLoading: false }),
}));

vi.mock("@/components/schedule/NewPackagePopover", () => ({
  NewPackagePopover: () => <button type="button">Registrar 10 sessões</button>,
}));

// Os precos vem da clinica; no teste valem os padroes do codigo.
vi.mock("@/hooks/useClinicPricing", () => ({
  useClinicPricing: () => ({
    precos: {
      avulsa: 180,
      pacote: 170,
      pix: 160,
      pacote10: 1700,
      pacote10Pix: 1600,
      pacote5: 900,
      maxParcelas: 6,
    },
    configurado: false,
    isLoading: false,
    salvar: vi.fn(),
    isSaving: false,
  }),
}));

const pendente: PaymentDraft = {
  status: "pending",
  amount: 0,
  method: "",
  installments: 1,
  packageId: null,
};

function renderDialog(props: Partial<React.ComponentProps<typeof AppointmentPaymentDialog>> = {}) {
  const onConfirm = vi.fn();
  const onClear = vi.fn();
  const utils = render(
    <AppointmentPaymentDialog
      open
      onOpenChange={vi.fn()}
      value={pendente}
      onConfirm={onConfirm}
      onClear={onClear}
      patientId="pat-1"
      patientName="Diego Costa"
      {...props}
    />,
  );
  return { onConfirm, onClear, ...utils };
}

beforeEach(() => {
  pacotesAtivos.length = 0;
});

describe("AppointmentPaymentDialog", () => {
  it("abre já como avulsa, com o valor padrão da clínica", () => {
    renderDialog();
    const valor = screen.getByRole("spinbutton") as HTMLInputElement;
    expect(valor.value).toBe("180");
  });

  it("usa o valor próprio do paciente quando ele tem um", () => {
    renderDialog({ sessionValue: 250 });
    const valor = screen.getByRole("spinbutton") as HTMLInputElement;
    expect(valor.value).toBe("250");
  });

  it("aplica o preço do Pix ao escolher a forma", async () => {
    renderDialog();
    await userEvent.click(screen.getByRole("button", { name: /pix/i }));
    const valor = screen.getByRole("spinbutton") as HTMLInputElement;
    expect(valor.value).toBe("160");
  });

  it("para de sobrescrever o valor depois que o usuário digita", async () => {
    renderDialog();
    const valor = screen.getByRole("spinbutton") as HTMLInputElement;

    await userEvent.clear(valor);
    await userEvent.type(valor, "200");
    await userEvent.click(screen.getByRole("button", { name: /pix/i }));

    expect((screen.getByRole("spinbutton") as HTMLInputElement).value).toBe("200");
  });

  it("confirma o pagamento com forma e valor escolhidos", async () => {
    const { onConfirm } = renderDialog();

    await userEvent.click(screen.getByRole("button", { name: /dinheiro/i }));
    await userEvent.click(screen.getByRole("button", { name: /confirmar pagamento/i }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
    const draft = onConfirm.mock.calls[0][0] as PaymentDraft;
    expect(draft.status).toBe("paid_single");
    expect(draft.method).toBe("dinheiro");
    expect(draft.amount).toBe(180);
  });

  it("não confirma pacote sem um pacote do paciente selecionado", async () => {
    const { onConfirm } = renderDialog();

    await userEvent.click(screen.getByRole("button", { name: /pacote/i }));
    expect(screen.getByRole("button", { name: /confirmar pagamento/i })).toBeDisabled();
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it("mostra 'marcar como não paga' só quando já havia pagamento", () => {
    const { unmount } = renderDialog();
    expect(screen.queryByRole("button", { name: /não paga/i })).toBeNull();
    unmount();

    renderDialog({
      value: { ...pendente, status: "paid_single", amount: 180, method: "pix" },
    });
    expect(screen.getByRole("button", { name: /não paga/i })).toBeTruthy();
  });

  it("limpa o pagamento ao marcar como não paga", async () => {
    const { onClear } = renderDialog({
      value: { ...pendente, status: "paid_single", amount: 180, method: "pix" },
    });

    await userEvent.click(screen.getByRole("button", { name: /não paga/i }));
    expect(onClear).toHaveBeenCalledTimes(1);
  });

  it("registra pagamento parcial com o status do banco", async () => {
    const { onConfirm } = renderDialog();

    await userEvent.click(screen.getByRole("button", { name: /pagamento parcial/i }));
    const valor = screen.getByRole("spinbutton") as HTMLInputElement;
    await userEvent.clear(valor);
    await userEvent.type(valor, "100");
    await userEvent.click(screen.getByRole("button", { name: /dinheiro/i }));
    await userEvent.click(screen.getByRole("button", { name: /confirmar pagamento/i }));

    const draft = onConfirm.mock.calls[0][0] as PaymentDraft;
    expect(draft.status).toBe("partial");
    expect(draft.amount).toBe(100);
  });

  it("mostra quanto ainda falta no parcial", async () => {
    renderDialog();

    await userEvent.click(screen.getByRole("button", { name: /pagamento parcial/i }));
    const valor = screen.getByRole("spinbutton") as HTMLInputElement;
    await userEvent.clear(valor);
    await userEvent.type(valor, "100");

    expect(screen.getByText(/falta/i).textContent).toMatch(/80,00/);
  });

  it("parcial não pode debitar de pacote", async () => {
    const { onConfirm } = renderDialog();

    await userEvent.click(screen.getByRole("button", { name: /pagamento parcial/i }));
    await userEvent.click(screen.getByRole("button", { name: /confirmar pagamento/i }));

    const draft = onConfirm.mock.calls[0][0] as PaymentDraft;
    expect(draft.packageId).toBeNull();
  });

  it("só oferece parcelamento no crédito", async () => {
    renderDialog();
    expect(screen.queryByText(/parcelamento/i)).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: /crédito/i }));
    expect(screen.getByText(/parcelamento/i)).toBeTruthy();
  });
});
