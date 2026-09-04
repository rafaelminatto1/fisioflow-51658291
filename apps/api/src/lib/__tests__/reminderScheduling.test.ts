import { describe, it, expect } from "vitest";
import {
  DEFAULT_REMINDER_CONFIG,
  computeReminderSendAt,
  resolveReminderConfig,
} from "../reminderScheduling";

const cfg = DEFAULT_REMINDER_CONFIG; // UTC-3

// Helper: instante UTC esperado para um horário local (UTC-3) → soma 3h.
const localUtc = (iso: string) => new Date(`${iso}:00Z`).toISOString();

describe("computeReminderSendAt", () => {
  it("sessão 07h → envia 19h da véspera", () => {
    const at = computeReminderSendAt("2026-06-25", "07:00", cfg);
    // 2026-06-24 19:00 local (UTC-3) = 22:00 UTC
    expect(at.toISOString()).toBe(localUtc("2026-06-24T22:00"));
  });

  it("sessão 08h → envia 19h da véspera", () => {
    const at = computeReminderSendAt("2026-06-25", "08:30", cfg);
    expect(at.toISOString()).toBe(localUtc("2026-06-24T22:00"));
  });

  it("sessão 09h → envia 07h do mesmo dia", () => {
    const at = computeReminderSendAt("2026-06-25", "09:00", cfg);
    // 07:00 local = 10:00 UTC
    expect(at.toISOString()).toBe(localUtc("2026-06-25T10:00"));
  });

  it("sessão 10h → envia 07h do mesmo dia", () => {
    const at = computeReminderSendAt("2026-06-25", "10:00", cfg);
    expect(at.toISOString()).toBe(localUtc("2026-06-25T10:00"));
  });

  it("sessão 11h → envia 08h do mesmo dia", () => {
    const at = computeReminderSendAt("2026-06-25", "11:00", cfg);
    // 08:00 local = 11:00 UTC
    expect(at.toISOString()).toBe(localUtc("2026-06-25T11:00"));
  });

  it("sessão 12h → envia 08h do mesmo dia", () => {
    const at = computeReminderSendAt("2026-06-25", "12:00", cfg);
    expect(at.toISOString()).toBe(localUtc("2026-06-25T11:00"));
  });

  it("sessão 14h → regra padrão 5h antes (09h local)", () => {
    const at = computeReminderSendAt("2026-06-25", "14:00", cfg);
    // 14:00 local - 5h = 09:00 local = 12:00 UTC
    expect(at.toISOString()).toBe(localUtc("2026-06-25T12:00"));
  });

  it("sessão 18h → regra padrão 5h antes (13h local)", () => {
    const at = computeReminderSendAt("2026-06-25", "18:00", cfg);
    expect(at.toISOString()).toBe(localUtc("2026-06-25T16:00"));
  });

  it("sessão 19h30 → regra padrão 5h antes (14h30 local)", () => {
    const at = computeReminderSendAt("2026-06-25", "19:30", cfg);
    expect(at.toISOString()).toBe(localUtc("2026-06-25T17:30"));
  });
});

describe("resolveReminderConfig", () => {
  it("retorna defaults para entrada vazia", () => {
    expect(resolveReminderConfig(null)).toEqual(DEFAULT_REMINDER_CONFIG);
    expect(resolveReminderConfig(undefined).defaultHoursBefore).toBe(5);
    expect(resolveReminderConfig(undefined).sendTimingMode).toBe("hours_before");
    expect(resolveReminderConfig(undefined).preferredSendHour).toBe(9);
  });

  it("mescla parcial sobre defaults", () => {
    const merged = resolveReminderConfig({
      defaultHoursBefore: 3,
      enabled: false,
      sendTimingMode: "fixed_time",
      preferredSendHour: 10,
      preferredSendMinute: 30,
      preferredSendDayOffset: -1,
    });
    expect(merged.defaultHoursBefore).toBe(3);
    expect(merged.enabled).toBe(false);
    expect(merged.bands).toHaveLength(3);
    expect(merged.sendTimingMode).toBe("fixed_time");
    expect(merged.preferredSendHour).toBe(10);
    expect(merged.preferredSendMinute).toBe(30);
    expect(merged.preferredSendDayOffset).toBe(-1);
  });
});

describe("computeReminderSendAt em modo fixed_time", () => {
  it("envia no horário configurado na véspera (ex: 09:00)", () => {
    const fixedCfg = resolveReminderConfig({
      sendTimingMode: "fixed_time",
      preferredSendHour: 9,
      preferredSendMinute: 0,
      preferredSendDayOffset: -1,
      bands: [], // sem faixas de exceção
    });
    const at = computeReminderSendAt("2026-06-25", "14:30", fixedCfg);
    // 2026-06-24 09:00 local (UTC-3) = 12:00 UTC
    expect(at.toISOString()).toBe(localUtc("2026-06-24T12:00"));
  });

  it("envia no horário configurado no mesmo dia (ex: 08:15)", () => {
    const fixedCfg = resolveReminderConfig({
      sendTimingMode: "fixed_time",
      preferredSendHour: 8,
      preferredSendMinute: 15,
      preferredSendDayOffset: 0,
      bands: [],
    });
    const at = computeReminderSendAt("2026-06-25", "16:00", fixedCfg);
    // 2026-06-25 08:15 local (UTC-3) = 11:15 UTC
    expect(at.toISOString()).toBe(localUtc("2026-06-25T11:15"));
  });
});

