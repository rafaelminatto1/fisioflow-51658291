import { describe, expect, it } from "vitest";
import {
  buildPatientCalendarActionUrl,
  constantTimeEqual,
  generatePatientCalendarToken,
  hashPatientCalendarToken,
  validatePatientCalendarLink,
} from "../patientCalendarTokens";

describe("patient calendar capability tokens", () => {
  it("generates 32 random bytes encoded as 64 lowercase hex characters", () => {
    const first = generatePatientCalendarToken();
    const second = generatePatientCalendarToken();

    expect(first).toMatch(/^[a-f0-9]{64}$/);
    expect(second).toMatch(/^[a-f0-9]{64}$/);
    expect(second).not.toBe(first);
  });

  it("hashes a token with SHA-256 without returning the plaintext", async () => {
    const token = "ab".repeat(32);
    const hash = await hashPatientCalendarToken(token);

    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hash).not.toContain(token);
    expect(await hashPatientCalendarToken(token)).toBe(hash);
  });

  it("compares equal-length values in constant work", () => {
    expect(constantTimeEqual("a".repeat(64), "a".repeat(64))).toBe(true);
    expect(constantTimeEqual("a".repeat(64), `${"a".repeat(63)}b`)).toBe(false);
    expect(constantTimeEqual("short", "longer")).toBe(false);
  });

  it("rejects revoked and expired links", () => {
    const now = new Date("2026-09-04T12:00:00.000Z");

    expect(
      validatePatientCalendarLink(
        { expiresAt: new Date("2026-09-04T11:59:59.000Z"), revokedAt: null },
        now,
      ),
    ).toBe("expired");
    expect(
      validatePatientCalendarLink(
        { expiresAt: null, revokedAt: new Date("2026-09-04T11:00:00.000Z") },
        now,
      ),
    ).toBe("revoked");
    expect(
      validatePatientCalendarLink(
        { expiresAt: new Date("2026-09-04T12:00:01.000Z"), revokedAt: null },
        now,
      ),
    ).toBe("valid");
  });

  it("builds an opaque action URL without patient or appointment UUIDs", () => {
    const token = "cd".repeat(32);
    const url = buildPatientCalendarActionUrl("https://app.moocafisio.com.br/", token);

    expect(url).toBe(`https://app.moocafisio.com.br/c/${token}`);
    expect(url).not.toMatch(/[0-9a-f]{8}-[0-9a-f-]{27,}/i);
  });
});
