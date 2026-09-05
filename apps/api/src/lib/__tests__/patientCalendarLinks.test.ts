import { describe, expect, it, vi } from "vitest";
import {
  issuePatientCalendarLink,
  revokePatientCalendarLinks,
} from "../patientCalendarLinks";

interface FakeLinkRow {
  organization_id: string;
  patient_id: string;
  appointment_id: string;
  purpose: string;
  token_hash: string;
  expires_at: Date | null;
  revoked_at: Date | null;
}

function createFakePool() {
  const rows: FakeLinkRow[] = [];
  const queries: Array<{ text: string; params: unknown[] }> = [];

  const query = vi.fn(async (text: string, params: unknown[] = []) => {
    queries.push({ text, params });
    if (text.includes("to_regclass")) {
      return { rows: [{ name: "public.patient_calendar_links" }] };
    }
    if (text.startsWith("SELECT token_hash")) {
      const [org, patient, appointment, purpose, now] = params as [
        string,
        string,
        string,
        string,
        Date,
      ];
      const match = rows.find(
        (row) =>
          row.organization_id === org &&
          row.patient_id === patient &&
          row.appointment_id === appointment &&
          row.purpose === purpose &&
          row.revoked_at === null &&
          (row.expires_at === null || row.expires_at.getTime() > now.getTime())
      );
      return { rows: match ? [{ token_hash: match.token_hash }] : [] };
    }
    if (text.startsWith("INSERT INTO patient_calendar_links")) {
      const [org, patient, appointment, purpose, hash, expires] = params as [
        string,
        string,
        string,
        string,
        string,
        Date,
      ];
      rows.push({
        organization_id: org,
        patient_id: patient,
        appointment_id: appointment,
        purpose,
        token_hash: hash,
        expires_at: expires,
        revoked_at: null,
      });
      return { rows: [], rowCount: 1 };
    }
    if (text.startsWith("UPDATE patient_calendar_links")) {
      const [org, patient, appointment, now] = params as [string, string, string, Date];
      let count = 0;
      for (const row of rows) {
        if (
          row.organization_id === org &&
          row.patient_id === patient &&
          row.appointment_id === appointment &&
          row.revoked_at === null
        ) {
          row.revoked_at = now;
          count += 1;
        }
      }
      return { rows: [], rowCount: count };
    }
    return { rows: [], rowCount: 0 };
  });

  return { query, rows, queries };
}

const baseInput = {
  organizationId: "11111111-1111-4111-8111-111111111111",
  patientId: "22222222-2222-4222-8222-222222222222",
  appointmentId: "33333333-3333-4333-8333-333333333333",
  baseUrl: "https://app.moocafisio.com.br/",
};

describe("issuePatientCalendarLink", () => {
  it("persists a hashed token and returns a plaintext URL", async () => {
    const pool = createFakePool();
    const fixedNow = new Date("2026-09-04T12:00:00.000Z");

    const link = await issuePatientCalendarLink(pool as never, {
      ...baseInput,
      now: () => fixedNow,
    });

    expect(link).not.toBeNull();
    expect(link!.token).toMatch(/^[a-f0-9]{64}$/);
    expect(link!.url).toBe(`https://app.moocafisio.com.br/c/${link!.token}`);
    expect(link!.expiresAt).toBe(new Date(fixedNow.getTime() + 7 * 86_400_000).toISOString());

    expect(pool.rows[0].token_hash).not.toContain(link!.token);
    expect(pool.rows[0].purpose).toBe("appointment_action");
  });

  it("is idempotent and reuses the same hash when an active link exists", async () => {
    const pool = createFakePool();
    const now = new Date("2026-09-04T12:00:00.000Z");

    const first = await issuePatientCalendarLink(pool as never, { ...baseInput, now: () => now });
    const second = await issuePatientCalendarLink(pool as never, { ...baseInput, now: () => now });

    expect(first).not.toBeNull();
    expect(second).toBeNull();
    expect(pool.rows).toHaveLength(1);
  });

  it("refuses to issue when required fields are missing", async () => {
    const pool = createFakePool();

    await expect(
      issuePatientCalendarLink(pool as never, { ...baseInput, patientId: "" })
    ).rejects.toBeInstanceOf(TypeError);
  });
});

describe("revokePatientCalendarLinks", () => {
  it("marks every active link for the appointment as revoked", async () => {
    const pool = createFakePool();
    const now = new Date("2026-09-04T12:00:00.000Z");

    await issuePatientCalendarLink(pool as never, { ...baseInput, now: () => now });
    const revoked = await revokePatientCalendarLinks(pool as never, { ...baseInput, now: () => now });

    expect(revoked).toBe(1);
    expect(pool.rows[0].revoked_at).toEqual(now);
  });

  it("allows a new link to be issued after revocation", async () => {
    const pool = createFakePool();
    const now = new Date("2026-09-04T12:00:00.000Z");

    await issuePatientCalendarLink(pool as never, { ...baseInput, now: () => now });
    await revokePatientCalendarLinks(pool as never, { ...baseInput, now: () => now });

    const reissued = await issuePatientCalendarLink(pool as never, { ...baseInput, now: () => now });
    expect(reissued).not.toBeNull();
    expect(pool.rows).toHaveLength(2);
  });
});
