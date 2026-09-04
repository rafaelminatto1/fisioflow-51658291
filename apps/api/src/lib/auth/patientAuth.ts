import { MiddlewareHandler } from "hono";
import { getCookie } from "hono/cookie";
import { jwtVerify, createRemoteJWKSet, decodeProtectedHeader } from "jose";
import type { Env } from "../../types/env";
import { runWithOrg } from "../db";

export interface PatientUser {
  id: string; // patient_portal_users.id
  patientId: string;
  organizationId: string;
  phone: string;
  role: "patient";
}

const patientJwksCache = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

function getJwks(url: string): ReturnType<typeof createRemoteJWKSet> {
  const cached = patientJwksCache.get(url);
  if (cached) return cached;
  const jwks = createRemoteJWKSet(new URL(url));
  patientJwksCache.set(url, jwks);
  return jwks;
}

/**
 * Middleware para validar a autenticação do paciente no portal.
 * Suporta tanto tokens OTP assinados com segredo simétrico (HS256)
 * quanto sessões via Neon Auth / Better Auth (JWKS).
 */
export const requirePatientAuth: MiddlewareHandler<{
  Bindings: Env;
  Variables: { patient: PatientUser; user: any };
}> = async (c, next) => {
  let token = c.req.header("Authorization")?.replace("Bearer ", "");

  if (!token) {
    token = getCookie(c, "patient_session_token");
  }

  if (!token) {
    return c.json({ error: "Portal: Acesso não autorizado" }, 401);
  }

  try {
    let payload: Record<string, unknown> = {};

    // Detectar algoritmo do token
    let alg: string | undefined;
    try {
      const header = decodeProtectedHeader(token);
      alg = header.alg;
    } catch {
      // Ignora erro de decode inicial
    }

    if (alg === "HS256" || !c.env.NEON_AUTH_JWKS_URL) {
      // Validação simétrica com segredo do portal
      const secretKey = (c.env as any).PATIENT_PORTAL_SECRET || (c.env as any).ML_SALT || "fallback_secret";
      const secret = new TextEncoder().encode(secretKey);
      const verified = await jwtVerify(token, secret, {
        clockTolerance: "10m",
      });
      payload = verified.payload as Record<string, unknown>;
    } else {
      // Validação via JWKS do Neon Auth
      const jwksUrl = c.env.NEON_AUTH_JWKS_URL;
      const jwks = getJwks(jwksUrl);
      const verified = await jwtVerify(token, jwks, {
        clockTolerance: "10m",
      });
      payload = verified.payload as Record<string, unknown>;
    }

    // Checar se o papel é de paciente
    if (payload.role && payload.role !== "patient") {
      return c.json({ error: "Acesso restrito ao portal do paciente" }, 403);
    }

    const patientId =
      (payload.patientId as string) ||
      (payload.patient_id as string) ||
      (payload.sub as string);
    const organizationId =
      (payload.orgId as string) ||
      (payload.organizationId as string) ||
      (payload.organization_id as string) ||
      "00000000-0000-0000-0000-000000000001";

    if (!patientId || !organizationId) {
      return c.json({ error: "Token inválido: informações de paciente ausentes" }, 401);
    }

    const patient: PatientUser = {
      id: (payload.sub as string) || patientId,
      patientId,
      organizationId,
      phone: (payload.phone as string) || "",
      role: "patient",
    };

    // Injeta contexto exclusivo de paciente
    c.set("patient", patient);

    // Injeta objeto 'user' compatível para endpoints legados do portal
    c.set("user", {
      uid: patient.id,
      profileId: patient.patientId,
      organizationId: patient.organizationId,
      role: "patient",
      roles: ["patient"],
      email: (payload.email as string) || undefined,
    } as any);

    // Escopo RLS por organização
    return await runWithOrg(organizationId, () => next());
  } catch (error) {
    console.error("[PatientAuth] Verification failed:", error);
    return c.json({ error: "Sessão do portal expirada" }, 401);
  }
};

