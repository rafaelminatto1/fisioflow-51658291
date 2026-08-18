import { describe, it, expect } from "vitest";
import { normalizePaymentStatusParaFormulario } from "@/components/schedule/AppointmentModal/hooks/useAppointmentForm";

/**
 * O banco guarda o enum `payment_status` (pending | paid | partial | refunded).
 * O formulario do modal precisa saber, alem de "pago", se foi avulso ou pacote.
 *
 * Sem essa traducao, reabrir um atendimento pago mostrava o toggle ligado sem
 * tipo nem forma de pagamento — e salvar de novo devolvia o registro para
 * "pendente", apagando o pagamento.
 */
describe("normalizePaymentStatusParaFormulario", () => {
  it("traduz 'paid' sem pacote para avulso", () => {
    expect(normalizePaymentStatusParaFormulario("paid", null)).toBe("paid_single");
    expect(normalizePaymentStatusParaFormulario("paid", "")).toBe("paid_single");
  });

  it("traduz 'paid' com pacote vinculado para pacote", () => {
    expect(normalizePaymentStatusParaFormulario("paid", "pkg-1")).toBe("paid_package");
  });

  it("mantem pendente como pendente", () => {
    expect(normalizePaymentStatusParaFormulario("pending", null)).toBe("pending");
  });

  it("assume pendente quando nao ha status", () => {
    expect(normalizePaymentStatusParaFormulario(undefined, null)).toBe("pending");
    expect(normalizePaymentStatusParaFormulario(null, null)).toBe("pending");
  });

  it("preserva os demais valores do enum sem inventar traducao", () => {
    expect(normalizePaymentStatusParaFormulario("partial", null)).toBe("partial");
    expect(normalizePaymentStatusParaFormulario("refunded", null)).toBe("refunded");
  });
});
