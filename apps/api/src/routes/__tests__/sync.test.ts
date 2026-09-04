/**
 * R8.4 — Offline-First Mobile: Sync API tests
 *
 * 6 testes RED→GREEN cobrindo:
 *   1. auth 401 — sem token, GET /diff retorna 401
 *   2. role 403 — admin (sem ser patient/therapist) recebe 403
 *   3. diff vazio — sem mudanças, payload tem shape correto
 *   4. diff com mudanças — appointments/exercises/media retornam dados
 *   5. upload-batch happy — todas as ops succeed
 *   6. upload-batch parcial — 1 op falha (sem appointmentId), resto succeed
 */

import { beforeEach, describe, expect, it, vi } from "vitest";

const mockQuery = vi.fn();

vi.mock("../../lib/db", () => ({
  createPool: vi.fn(() => ({ query: mockQuery })),
  createDb: vi.fn(() => ({})),
}));

const ORG = "00000000-0000-0000-0000-000000000001";

const patientUser = {
  uid: "patient-uid-1",
  id: "patient-uid-1",
  profileId: "profile-1",
  organizationId: ORG,
  email: "patient@example.com",
  role: "patient",
  roles: ["patient"],
};

const therapistUser = {
  uid: "therapist-uid-1",
  id: "therapist-uid-1",
  profileId: "profile-2",
  organizationId: ORG,
  email: "therapist@example.com",
  role: "fisioterapeuta",
  roles: ["fisioterapeuta"],
};

const adminUser = {
  uid: "admin-uid-1",
  id: "admin-uid-1",
  profileId: "profile-3",
  organizationId: ORG,
  email: "admin@example.com",
  role: "admin",
  roles: ["admin"],
};

vi.mock("../../lib/auth", () => ({
  requireAuth: async (c: any, next: any) => {
    const user = c.get("user");
    if (!user) {
      return c.json({ error: "Nao autorizado", code: "UNAUTHORIZED" }, 401);
    }
    await next();
  },
  requireRole:
    (allowedRoles: string | string[]) =>
    async (c: any, next: any) => {
      const allowed = (Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles]).map(
        (r) => r.toLowerCase(),
      );
      const user = c.get("user");
      const roles: string[] = [
        String(user?.role ?? ""),
        ...(Array.isArray(user?.roles) ? user.roles : []),
      ]
        .map((r) => String(r).trim().toLowerCase())
        .filter(Boolean);
      if (!roles.some((r) => allowed.includes(r))) {
        return c.json({ error: "forbidden" }, 403);
      }
      await next();
    },
}));

vi.mock("../../lib/logger", () => ({
  logEvent: vi.fn(),
}));

async function buildApp(user: any | null) {
  const { Hono } = await import("hono");
  const { syncRoutes } = await import("../sync");
  const app = new Hono<any>();
  if (user) {
    app.use("/*", async (c, next) => {
      c.set("user", user);
      await next();
    });
  }
  app.route("/api/sync", syncRoutes);
  return app;
}

const ENV = { ENVIRONMENT: "development" } as any;

beforeEach(() => {
  mockQuery.mockReset();
});

describe("GET /api/sync/diff", () => {
  it("1) retorna 401 quando não há usuário autenticado", async () => {
    const app = await buildApp(null);
    const res = await app.fetch(
      new Request("http://localhost/api/sync/diff?since=2026-01-01T00:00:00Z"),
      ENV,
    );
    expect(res.status).toBe(401);
  });

  it("2) retorna 403 quando o role não é patient/therapist", async () => {
    const app = await buildApp(adminUser);
    const res = await app.fetch(
      new Request("http://localhost/api/sync/diff?since=2026-01-01T00:00:00Z"),
      ENV,
    );
    expect(res.status).toBe(403);
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it("3) retorna payload vazio mas com shape correto quando não há mudanças", async () => {
    // 1 query para appointments, 1 para exercises, 1 para media,
    // 1 DELETE sync_deltas, 1 INSERT sync_deltas (4 + 1 INSERT ON CONFLICT
    // que está no código mas não executa; total = 5 queries).
    mockQuery.mockResolvedValue({ rows: [] });
    const app = await buildApp(patientUser);
    const res = await app.fetch(
      new Request("http://localhost/api/sync/diff?since=2026-01-01T00:00:00Z", {
        headers: { "X-Device-Id": "device-test-1" },
      }),
      ENV,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.appointments).toEqual({ created: [], updated: [], deletedIds: [] });
    expect(body.exercises).toEqual({ created: [], updated: [] });
    expect(body.media.created).toEqual([]);
    expect(body.media.since).toBe("2026-01-01T00:00:00Z");
    expect(body.media.deviceId).toBe("device-test-1");
    expect(typeof body.media.serverNow).toBe("string");
  });

  it("4) retorna deltas quando há mudanças em appointments/exercises/media", async () => {
    // appointments
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: "appt-1",
          patient_id: "patient-uid-1",
          therapist_id: "therapist-uid-1",
          date: "2026-09-04",
          start_time: "10:00",
          end_time: "11:00",
          duration_minutes: 60,
          status: "agendado",
          type: "session",
          notes: null,
          organization_id: ORG,
          updated_at: "2026-09-03T12:00:00Z",
          deleted_at: null,
        },
        {
          id: "appt-2",
          patient_id: "patient-uid-1",
          therapist_id: "therapist-uid-1",
          date: "2026-09-05",
          start_time: "10:00",
          end_time: "11:00",
          duration_minutes: 60,
          status: "cancelado",
          type: "session",
          notes: null,
          organization_id: ORG,
          updated_at: "2026-09-03T13:00:00Z",
          deleted_at: "2026-09-03T13:00:00Z",
        },
      ],
    });
    // exercises
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: "ex-1",
          patient_id: "patient-uid-1",
          exercise_id: "ex-cat-1",
          sets: 3,
          reps: 10,
          frequency: "daily",
          status: "active",
          organization_id: ORG,
          updated_at: "2026-09-03T14:00:00Z",
          deleted_at: null,
        },
      ],
    });
    // media
    mockQuery.mockResolvedValueOnce({
      rows: [
        {
          id: "media-1",
          patient_id: "patient-uid-1",
          kind: "photo",
          mime_type: "image/jpeg",
          size_bytes: 1024,
          r2_key: "org/x/y.jpg",
          created_at: "2026-09-03T15:00:00Z",
        },
      ],
    });
    // DELETE sync_deltas (cursor upsert)
    mockQuery.mockResolvedValueOnce({ rows: [] });
    // INSERT sync_deltas
    mockQuery.mockResolvedValueOnce({ rows: [] });

    const app = await buildApp(patientUser);
    const res = await app.fetch(
      new Request("http://localhost/api/sync/diff?since=2026-01-01T00:00:00Z", {
        headers: { "X-Device-Id": "device-test-2" },
      }),
      ENV,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.appointments.deletedIds).toContain("appt-2");
    expect(body.appointments.created.length + body.appointments.updated.length).toBe(1);
    expect(body.exercises.created.length).toBe(1);
    expect(body.media.created.length).toBe(1);
    expect(body.media.created[0].r2_key).toBe("org/x/y.jpg");
  });
});

describe("POST /api/sync/upload-batch", () => {
  it("5) processa batch happy path e devolve success=true para cada op", async () => {
    // 3 ops, cada uma com seu RETURNING. mockQuery devolve id sequencial.
    mockQuery.mockResolvedValueOnce({ rows: [{ id: "srv-appt-1" }] });
    mockQuery.mockResolvedValueOnce({ rows: [{ id: "srv-appt-2" }] });
    mockQuery.mockResolvedValueOnce({ rows: [{ id: "srv-media-1" }] });

    const app = await buildApp(patientUser);
    const res = await app.fetch(
      new Request("http://localhost/api/sync/upload-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operations: [
            {
              type: "markAppointmentDone",
              payload: { appointmentId: "appt-1" },
              clientId: "client-1",
              timestamp: 1725370000000,
            },
            {
              type: "cancelAppointment",
              payload: { appointmentId: "appt-2", reason: "patient sick" },
              clientId: "client-2",
              timestamp: 1725370001000,
            },
            {
              type: "uploadMedia",
              payload: { kind: "photo", mimeType: "image/jpeg", sizeBytes: 2048, r2Key: "org/a/b.jpg" },
              clientId: "client-3",
              timestamp: 1725370002000,
            },
          ],
        }),
      }),
      ENV,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.results).toHaveLength(3);
    expect(body.results.map((r: any) => r.clientId)).toEqual([
      "client-1",
      "client-2",
      "client-3",
    ]);
    expect(body.results.every((r: any) => r.success)).toBe(true);
    expect(body.results[0].serverId).toBe("srv-appt-1");
    expect(body.results[1].serverId).toBe("srv-appt-2");
    expect(body.results[2].serverId).toBe("srv-media-1");
  });

  it("6) processa batch parcial: 1 op falha (sem appointmentId), resto succeed", async () => {
    // Op 1: markAppointmentDone sem appointmentId -> erro lançado antes do SQL
    // Op 2: cancelAppointment sucesso
    // Op 3: submitForm sucesso
    mockQuery.mockResolvedValueOnce({ rows: [{ id: "srv-appt-99" }] });
    mockQuery.mockResolvedValueOnce({ rows: [{ id: "srv-form-1" }] });

    const app = await buildApp(patientUser);
    const res = await app.fetch(
      new Request("http://localhost/api/sync/upload-batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          operations: [
            {
              type: "markAppointmentDone",
              payload: {},
              clientId: "client-fail",
              timestamp: 1725370000000,
            },
            {
              type: "cancelAppointment",
              payload: { appointmentId: "appt-99" },
              clientId: "client-ok-1",
              timestamp: 1725370001000,
            },
            {
              type: "submitForm",
              payload: { formId: "intake", data: { mood: 4 } },
              clientId: "client-ok-2",
              timestamp: 1725370002000,
            },
          ],
        }),
      }),
      ENV,
    );
    expect(res.status).toBe(200);
    const body = (await res.json()) as any;
    expect(body.results).toHaveLength(3);
    const byClientId = (cid: string) => body.results.find((r: any) => r.clientId === cid);
    expect(byClientId("client-fail").success).toBe(false);
    expect(typeof byClientId("client-fail").error).toBe("string");
    expect(byClientId("client-ok-1").success).toBe(true);
    expect(byClientId("client-ok-1").serverId).toBe("srv-appt-99");
    expect(byClientId("client-ok-2").success).toBe(true);
    expect(byClientId("client-ok-2").serverId).toBe("srv-form-1");
  });
});
