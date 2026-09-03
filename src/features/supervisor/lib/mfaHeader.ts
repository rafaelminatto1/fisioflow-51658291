/**
 * mfaHeader — header gate do Portal Supervisor.
 *
 * O endpoint /api/supervisor/* exige X-MFA-Verified: "true" em todos os
 * handlers que tocam dados sensiveis (kpis, audit-log, export). Esta
 * helper le o token MFA da sessao atual — persistido no sessionStorage
 * apos a tela /supervisor/mfa-setup — e devolve o header que o
 * `request()` do @/api/v2/base precisa propagar.
 *
 * Se o token nao estiver presente, o redirecionamento para a tela de
 * setup acontece antes da pagina ser montada (gated pela rota /supervisor/
 * dashboard em src/routes/admin.tsx). Esta funcao nunca falha — apenas
 * devolve um objeto de headers, vazio se o MFA ainda nao foi feito.
 */

const MFA_TOKEN_KEY = "supervisor.mfa.verified";

function readStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.sessionStorage.getItem(MFA_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getMfaVerifiedHeader(): Record<string, string> {
  const token = readStoredToken();
  if (!token) return {};
  return { "X-MFA-Verified": "true" };
}

export function markMfaVerified(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(MFA_TOKEN_KEY, Date.now().toString());
  } catch {
    // sessionStorage indisponivel (modo privado agressivo, etc.) —
    // silencioso: o proximo request cai no gate do backend.
  }
}

export function clearMfaVerified(): void {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.removeItem(MFA_TOKEN_KEY);
  } catch {
    // ignora
  }
}