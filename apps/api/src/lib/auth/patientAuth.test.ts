import { describe, it, expect } from "vitest";
import { requirePatientAuth } from "./patientAuth";
import { SignJWT } from "jose";

describe("requirePatientAuth Middleware", () => {
  const secretKey = "test_patient_secret_for_tests";
  const secret = new TextEncoder().encode(secretKey);

  const createMockContext = (headers: Record<string, string> = {}, envOverrides: any = {}) => {
    const variables: Record<string, any> = {};
    const headerMap = new Map(Object.entries(headers).map(([k, v]) => [k.toLowerCase(), v]));
    return {
      req: {
        header: (name: string) => headerMap.get(name.toLowerCase()),
        raw: {
          headers: {
            get: (name: string) => headerMap.get(name.toLowerCase()) ?? null,
          },
        },
      },
      env: {
        PATIENT_PORTAL_SECRET: secretKey,
        ...envOverrides,
      },
      set: (key: string, value: any) => {
        variables[key] = value;
      },
      get: (key: string) => variables[key],
      json: (data: any, status = 200) => ({ data, status }),
      _variables: variables,
    } as any;
  };

  it("rejects request when no Authorization header or cookie is present", async () => {
    const c = createMockContext();
    let nextCalled = false;
    const next = async () => {
      nextCalled = true;
    };

    const res = (await requirePatientAuth(c, next)) as any;
    expect(nextCalled).toBe(false);
    expect(res.status).toBe(401);
    expect(res.data.error).toContain("Portal: Acesso não autorizado");
  });

  it("successfully authenticates a valid HS256 patient token", async () => {
    const token = await new SignJWT({
      sub: "user-123",
      patientId: "patient-456",
      orgId: "org-789",
      phone: "+5511999998888",
      role: "patient",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(secret);

    const c = createMockContext({ Authorization: `Bearer ${token}` });
    let nextCalled = false;
    const next = async () => {
      nextCalled = true;
    };

    await requirePatientAuth(c, next);
    expect(nextCalled).toBe(true);

    const patient = c.get("patient");
    expect(patient).toBeDefined();
    expect(patient.id).toBe("user-123");
    expect(patient.patientId).toBe("patient-456");
    expect(patient.organizationId).toBe("org-789");
    expect(patient.phone).toBe("+5511999998888");
    expect(patient.role).toBe("patient");

    const user = c.get("user");
    expect(user).toBeDefined();
    expect(user.uid).toBe("user-123");
    expect(user.profileId).toBe("patient-456");
    expect(user.role).toBe("patient");
  });

  it("rejects token with role other than patient", async () => {
    const token = await new SignJWT({
      sub: "staff-123",
      patientId: "patient-456",
      orgId: "org-789",
      role: "admin",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt()
      .setExpirationTime("1h")
      .sign(secret);

    const c = createMockContext({ Authorization: `Bearer ${token}` });
    let nextCalled = false;
    const next = async () => {
      nextCalled = true;
    };

    const res = (await requirePatientAuth(c, next)) as any;
    expect(nextCalled).toBe(false);
    expect(res.status).toBe(403);
    expect(res.data.error).toContain("Acesso restrito");
  });

  it("rejects expired token", async () => {
    const token = await new SignJWT({
      sub: "user-123",
      patientId: "patient-456",
      orgId: "org-789",
      role: "patient",
    })
      .setProtectedHeader({ alg: "HS256" })
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(secret);

    const c = createMockContext({ Authorization: `Bearer ${token}` });
    let nextCalled = false;
    const next = async () => {
      nextCalled = true;
    };

    const res = (await requirePatientAuth(c, next)) as any;
    expect(nextCalled).toBe(false);
    expect(res.status).toBe(401);
  });
});
