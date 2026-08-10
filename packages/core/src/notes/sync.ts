import { z } from "zod";

/**
 * Versioned envelope used by web and native clients when exchanging note
 * operations. The envelope deliberately contains no patient content; the
 * payload is encrypted/authorized by the transport layer in later phases.
 */
export const SyncOperationSchema = z.object({
  id: z.string().min(1),
  noteId: z.string().min(1),
  actorId: z.string().min(1),
  deviceId: z.string().min(1),
  clientSequence: z.number().int().nonnegative(),
  baseRevision: z.number().int().nonnegative(),
  kind: z.enum(["note.create", "note.update", "note.archive", "note.restore"]),
  payload: z.record(z.unknown()),
  createdAt: z.string().datetime(),
});

export type SyncOperation = z.infer<typeof SyncOperationSchema>;

export const SyncCheckpointSchema = z.object({
  noteId: z.string().min(1),
  acknowledgedSequence: z.number().int().nonnegative(),
  serverRevision: z.number().int().nonnegative(),
});

export type SyncCheckpoint = z.infer<typeof SyncCheckpointSchema>;

export const TrustedDeviceLeaseSchema = z.object({
  deviceId: z.string().min(1),
  userId: z.string().min(1),
  tenantId: z.string().min(1),
  issuedAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
  revokedAt: z.string().datetime().nullable(),
  lastAuthenticatedAt: z.string().datetime(),
  capabilities: z.array(z.enum(["notes.read", "notes.write", "clinical.offline"])),
});

export type TrustedDeviceLease = z.infer<typeof TrustedDeviceLeaseSchema>;

export const SyncConflictSchema = z.object({
  operationId: z.string().min(1),
  noteId: z.string().min(1),
  reason: z.enum(["stale_revision", "permission_changed", "revoked_device", "validation"]),
  serverRevision: z.number().int().nonnegative(),
});

export type SyncConflict = z.infer<typeof SyncConflictSchema>;

/** Clinical content must never be persisted to an unencrypted client store. */
export const ClinicalOfflinePolicy = {
  enabledByDefault: false,
  requiresTrustedDevice: true,
  requiresBiometricOrPin: true,
  requiresEncryptedStore: true,
  maxLeaseDays: 30,
} as const;

export function canUseClinicalOffline(
  lease: TrustedDeviceLease | null,
  now = new Date(),
): boolean {
  if (!lease || !ClinicalOfflinePolicy.enabledByDefault) return false;
  if (lease.revokedAt || new Date(lease.expiresAt) <= now) return false;
  return lease.capabilities.includes("clinical.offline");
}

