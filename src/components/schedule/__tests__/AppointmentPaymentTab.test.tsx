import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { FormProvider, useForm } from "react-hook-form";
import { AppointmentPaymentTab } from "@/components/schedule/AppointmentPaymentTab";
import type { AppointmentFormData } from "@/types/appointment";

vi.mock("@/hooks/usePackages", () => ({
  usePatientPackages: () => ({ data: [], isLoading: false }),
}));

vi.mock("@/components/schedule/NewPackagePopover", () => ({
  NewPackagePopover: () => <button type="button">Registrar 10 sessões</button>,
}));

function Harness({ onState }: { onState: (values: Partial<AppointmentFormData>) => void }) {
  const methods = useForm<AppointmentFormData>({
    defaultValues: {
      payment_status: "pending",
      payment_method: "",
      payment_amount: 0,
      installments: 1,
    } as any,
  });

  const values = methods.watch();
  onState(values);

  return (
    <FormProvider {...methods}>
      <AppointmentPaymentTab
        disabled={false}
        watchPaymentStatus={values.payment_status || "pending"}
        watchPaymentMethod={values.payment_method || ""}
        watchPaymentAmount={values.payment_amount || 0}
        patientId="pat-1"
      />
    </FormProvider>
  );
}

describe("AppointmentPaymentTab", () => {
  const setup = () => {
    let latest: Partial<AppointmentFormData> = {};
    render(<Harness onState={(v) => (latest = v)} />);
    return { get: () => latest };
  };

  it("esconde as opções de pagamento enquanto a sessão não está paga", () => {
    setup();
    expect(screen.queryByText("Forma de pagamento")).not.toBeInTheDocument();
  });

  it("pede a forma de pagamento ao marcar a sessão como paga", async () => {
    const user = userEvent.setup();
    const { get } = setup();

    await user.click(screen.getByRole("switch"));

    expect(get().payment_status).toBe("paid_single");
    expect(screen.getByText("Forma de pagamento")).toBeInTheDocument();
    for (const label of ["PIX", "Dinheiro", "Débito", "Crédito"]) {
      expect(screen.getByRole("button", { name: label })).toBeInTheDocument();
    }
  });

  it("oferece parcelamento apenas no crédito, limitado a 6x", async () => {
    const user = userEvent.setup();
    const { get } = setup();

    await user.click(screen.getByRole("switch"));
    await user.click(screen.getByRole("button", { name: "Débito" }));
    expect(screen.queryByText("Parcelas")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Crédito" }));
    expect(screen.getByText("Parcelas")).toBeInTheDocument();

    const options = [1, 2, 3, 4, 5, 6].map((n) =>
      screen.getByRole("button", { name: `${n}x` }),
    );
    expect(options).toHaveLength(6);
    expect(screen.queryByRole("button", { name: "7x" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "3x" }));
    expect(get().installments).toBe(3);
  });

  it("volta para 1x ao trocar o crédito por outra forma", async () => {
    const user = userEvent.setup();
    const { get } = setup();

    await user.click(screen.getByRole("switch"));
    await user.click(screen.getByRole("button", { name: "Crédito" }));
    await user.click(screen.getByRole("button", { name: "4x" }));
    expect(get().installments).toBe(4);

    await user.click(screen.getByRole("button", { name: "PIX" }));
    expect(get().payment_method).toBe("pix");
    expect(get().installments).toBe(1);
  });
});
