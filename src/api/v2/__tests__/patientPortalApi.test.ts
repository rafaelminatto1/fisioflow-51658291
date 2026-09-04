import { describe, it, expect, vi, beforeEach } from "vitest";
import { patientPortalApi } from "../patientPortal";

describe("patientPortalApi Client", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("sends request to request OTP with phone number", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ "content-type": "application/json" }),
      json: () => Promise.resolve({ message: "Código enviado com sucesso", dev_otp: "123456" }),
    });
    global.fetch = mockFetch;

    const result = await patientPortalApi.requestOtp("11999998888");

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toContain("/api/patient-portal/auth/request-otp");
    expect(options.method).toBe("POST");
    expect(JSON.parse(options.body)).toEqual({ phone: "11999998888" });
    expect(result.message).toBe("Código enviado com sucesso");
    expect(result.dev_otp).toBe("123456");
  });

  it("verifies OTP and returns auth token", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ "content-type": "application/json" }),
      json: () =>
        Promise.resolve({
          token: "jwt_token_mock",
          patientId: "pat-123",
          phone: "11999998888",
          role: "patient",
        }),
    });
    global.fetch = mockFetch;

    const result = await patientPortalApi.verifyOtp("11999998888", "123456");

    expect(result.token).toBe("jwt_token_mock");
    expect(result.patientId).toBe("pat-123");
    expect(result.role).toBe("patient");
  });

  it("fetches financial information including packages and clinic pix", async () => {
    const mockFinancialData = {
      packages: [
        {
          id: "pkg-1",
          name: "Plano 10 Sessões",
          totalSessions: 10,
          usedSessions: 7,
          remainingSessions: 3,
          price: "1500.00",
          status: "active",
        },
      ],
      payments: [],
      pendingCharges: [
        {
          id: "chg-1",
          description: "Consulta Avulsa",
          amount: "180.00",
          status: "pending",
        },
      ],
      clinicPix: {
        key: "11999998888",
        keyType: "telefone",
        receiverName: "MoocaFisio Fisioterapia",
      },
    };

    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ "content-type": "application/json" }),
      json: () => Promise.resolve({ data: mockFinancialData }),
    });
    global.fetch = mockFetch;

    const result = await patientPortalApi.getFinancial();

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url] = mockFetch.mock.calls[0];
    expect(url).toContain("/api/patient-portal/financial");
    expect(result.packages[0].remainingSessions).toBe(3);
    expect(result.pendingCharges[0].amount).toBe("180.00");
    expect(result.clinicPix.receiverName).toBe("MoocaFisio Fisioterapia");
  });

  it("completes exercise with EVA pain level and effort feedback", async () => {
    const mockFetch = vi.fn().mockResolvedValue({
      ok: true,
      headers: new Headers({ "content-type": "application/json" }),
      json: () => Promise.resolve({ success: true }),
    });
    global.fetch = mockFetch;

    await patientPortalApi.completeExercise("assign-789", {
      sets_done: 3,
      reps_done: 12,
      pain_level: 2,
      notes: "Leve desconforto apenas no final",
    });

    expect(mockFetch).toHaveBeenCalledTimes(1);
    const [url, options] = mockFetch.mock.calls[0];
    expect(url).toContain("/api/patient-portal/exercises/assign-789/complete");
    expect(options.method).toBe("POST");
    const body = JSON.parse(options.body);
    expect(body.pain_level).toBe(2);
    expect(body.sets_done).toBe(3);
    expect(body.reps_done).toBe(12);
  });
});
