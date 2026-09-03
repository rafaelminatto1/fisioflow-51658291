import { describe, it, expect, vi } from "vitest";
import { PAYMENT_METHOD_LABELS } from "@/hooks/useTodayPaidSessions";

describe("useTodayPaidSessions utilities", () => {
  it("should have proper Portuguese labels for payment methods", () => {
    expect(PAYMENT_METHOD_LABELS["pix"]).toBe("PIX");
    expect(PAYMENT_METHOD_LABELS["dinheiro"]).toBe("Dinheiro");
    expect(PAYMENT_METHOD_LABELS["debito"]).toBe("Cartão de Débito");
    expect(PAYMENT_METHOD_LABELS["credito"]).toBe("Cartão de Crédito");
    expect(PAYMENT_METHOD_LABELS["package"]).toBe("Pacote de Sessões");
    expect(PAYMENT_METHOD_LABELS["paid_package"]).toBe("Pacote de Sessões");
  });
});
