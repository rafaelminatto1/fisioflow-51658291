import { describe, expect, it } from "vitest";
import {
  canUseClinicalOffline,
  ClinicalOfflinePolicy,
  SyncOperationSchema,
  TrustedDeviceLeaseSchema,
} from "./sync";

describe("notes sync contracts", () => {
  it("validates a versioned operation envelope", () => {
    const result = SyncOperationSchema.safeParse({
      id: "op-1",
      noteId: "note-1",
      actorId: "user-1",
      deviceId: "device-1",
      clientSequence: 1,
      baseRevision: 0,
      kind: "note.update",
      payload: { title: "Rascunho" },
      createdAt: "2026-08-10T00:00:00.000Z",
    });

    expect(result.success).toBe(true);
  });

  it("fails closed for clinical offline until the encrypted store is enabled", () => {
    const lease = TrustedDeviceLeaseSchema.parse({
      deviceId: "device-1",
      userId: "user-1",
      tenantId: "tenant-1",
      issuedAt: "2026-08-10T00:00:00.000Z",
      expiresAt: "2026-08-20T00:00:00.000Z",
      revokedAt: null,
      lastAuthenticatedAt: "2026-08-10T00:00:00.000Z",
      capabilities: ["notes.read", "notes.write", "clinical.offline"],
    });

    expect(ClinicalOfflinePolicy.enabledByDefault).toBe(false);
    expect(canUseClinicalOffline(lease, new Date("2026-08-11T00:00:00.000Z"))).toBe(false);
  });

  it("rejects expired and revoked leases", () => {
    const base = {
      deviceId: "device-1",
      userId: "user-1",
      tenantId: "tenant-1",
      issuedAt: "2026-08-10T00:00:00.000Z",
      lastAuthenticatedAt: "2026-08-10T00:00:00.000Z",
      capabilities: ["clinical.offline"] as const,
    };

    const expired = TrustedDeviceLeaseSchema.parse({
      ...base,
      expiresAt: "2026-08-10T00:00:00.000Z",
      revokedAt: null,
    });
    const revoked = TrustedDeviceLeaseSchema.parse({
      ...base,
      expiresAt: "2026-08-20T00:00:00.000Z",
      revokedAt: "2026-08-11T00:00:00.000Z",
    });

    expect(canUseClinicalOffline(expired)).toBe(false);
    expect(canUseClinicalOffline(revoked)).toBe(false);
  });
});
