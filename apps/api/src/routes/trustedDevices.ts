import { Hono } from "hono";
import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { trustedDeviceLeases } from "@fisioflow/db";
import { requireAuth, type AuthVariables } from "../lib/auth";
import { createDb } from "../lib/db";
import { withTenant } from "../lib/db-utils";
import type { Env } from "../types/env";

const app = new Hono<{ Bindings: Env; Variables: AuthVariables }>();
const MAX_LEASE_DAYS = 30;
const ALLOWED_CAPABILITIES = new Set(["notes.read", "notes.write"]);

function iso(value: Date | null) {
  return value?.toISOString() ?? null;
}

function normalizeLease(row: typeof trustedDeviceLeases.$inferSelect) {
  return {
    id: row.id,
    deviceId: row.deviceId,
    capabilities: row.capabilities,
    issuedAt: row.issuedAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
    revokedAt: iso(row.revokedAt),
    lastAuthenticatedAt: row.lastAuthenticatedAt.toISOString(),
  };
}

app.get("/", requireAuth, async (c) => {
  const user = c.get("user");
  const db = createDb(c.env, "read");
  const rows = await db
    .select()
    .from(trustedDeviceLeases)
    .where(
      withTenant(
        trustedDeviceLeases,
        user.organizationId,
        and(eq(trustedDeviceLeases.userId, user.uid), isNull(trustedDeviceLeases.revokedAt)),
      ),
    )
    .orderBy(desc(trustedDeviceLeases.lastAuthenticatedAt));

  return c.json({ data: rows.map(normalizeLease) });
});

app.post("/", requireAuth, async (c) => {
  const user = c.get("user");
  const body = (await c.req.json().catch(() => null)) as {
    deviceId?: unknown;
    capabilities?: unknown;
    leaseDays?: unknown;
  } | null;

  if (typeof body?.deviceId !== "string" || body.deviceId.trim().length < 8 || body.deviceId.length > 128) {
    return c.json({ error: "deviceId inválido" }, 400);
  }

  const requested = Array.isArray(body.capabilities) ? body.capabilities : ["notes.read", "notes.write"];
  const capabilities = requested.filter(
    (value): value is string => typeof value === "string" && ALLOWED_CAPABILITIES.has(value),
  );
  if (capabilities.length === 0) return c.json({ error: "Nenhuma capacidade permitida" }, 400);

  const requestedDays = typeof body.leaseDays === "number" && Number.isFinite(body.leaseDays) ? body.leaseDays : 30;
  const leaseDays = Math.max(1, Math.min(MAX_LEASE_DAYS, Math.floor(requestedDays)));
  const now = new Date();
  const expiresAt = new Date(now.getTime() + leaseDays * 24 * 60 * 60 * 1000);
  const db = createDb(c.env);

  const [lease] = await db
    .insert(trustedDeviceLeases)
    .values({
      organizationId: user.organizationId,
      userId: user.uid,
      deviceId: body.deviceId.trim(),
      capabilities,
      issuedAt: now,
      expiresAt,
      lastAuthenticatedAt: now,
    })
    .onConflictDoUpdate({
      target: [trustedDeviceLeases.organizationId, trustedDeviceLeases.userId, trustedDeviceLeases.deviceId],
      set: {
        capabilities,
        issuedAt: now,
        expiresAt,
        revokedAt: null,
        lastAuthenticatedAt: now,
        updatedAt: now,
      },
    })
    .returning();

  return c.json(
    {
      data: normalizeLease(lease),
      clinicalOfflineEligible: false,
      message: "Dispositivo registrado. O offline clínico será liberado após a validação do cofre criptografado.",
    },
    201,
  );
});

app.post("/:deviceId/revoke", requireAuth, async (c) => {
  const user = c.get("user");
  const deviceId = c.req.param("deviceId");
  if (deviceId.length < 8 || deviceId.length > 128) return c.json({ error: "deviceId inválido" }, 400);

  const db = createDb(c.env);
  const [lease] = await db
    .update(trustedDeviceLeases)
    .set({ revokedAt: new Date(), updatedAt: new Date() })
    .where(
      withTenant(
        trustedDeviceLeases,
        user.organizationId,
        and(
          eq(trustedDeviceLeases.userId, user.uid),
          eq(trustedDeviceLeases.deviceId, deviceId),
          isNull(trustedDeviceLeases.revokedAt),
        ),
      ),
    )
    .returning();

  if (!lease) return c.json({ error: "Dispositivo não encontrado" }, 404);
  return c.json({ data: normalizeLease(lease) });
});

app.post("/:deviceId/touch", requireAuth, async (c) => {
  const user = c.get("user");
  const deviceId = c.req.param("deviceId");
  const now = new Date();
  const db = createDb(c.env);
  const [lease] = await db
    .update(trustedDeviceLeases)
    .set({ lastAuthenticatedAt: now, updatedAt: now })
    .where(
      withTenant(
        trustedDeviceLeases,
        user.organizationId,
        and(
          eq(trustedDeviceLeases.userId, user.uid),
          eq(trustedDeviceLeases.deviceId, deviceId),
          isNull(trustedDeviceLeases.revokedAt),
          gt(trustedDeviceLeases.expiresAt, now),
        ),
      ),
    )
    .returning();

  if (!lease) return c.json({ error: "Lease expirado ou não encontrado" }, 404);
  return c.json({ data: normalizeLease(lease) });
});

export { app as trustedDevicesRoutes };
