import { describe, expect, it } from "vitest";

import {
  DISCHARGE_REASONS,
  DISCHARGE_REASON_LABELS,
  isDischargeReason,
} from "../dischargeService";

describe("motivos de alta", () => {
  it("tem rótulo em PT-BR para cada motivo", () => {
    for (const reason of DISCHARGE_REASONS) {
      expect(DISCHARGE_REASON_LABELS[reason]).toBeTruthy();
    }
  });

  it("reconhece motivos válidos e recusa o resto", () => {
    expect(isDischargeReason("alta_objetivo_atingido")).toBe(true);
    expect(isDischargeReason("inventado")).toBe(false);
    expect(isDischargeReason(null)).toBe(false);
  });
});
