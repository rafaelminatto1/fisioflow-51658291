/**
 * RequireSupervisorMfa — gate client-side para o Portal Supervisor.
 *
 * Redireciona para /supervisor/mfa-setup se a sessao nao estiver marcada
 * como verificada via sessionStorage (mfaHeader.markMfaVerified). O gate
 * do backend (header X-MFA-Verified exigido em /kpis, /audit-log e
 * /export) continua sendo a fonte de verdade — este componente apenas
 * melhora a UX evitando flicker 401 antes do usuario configurar o TOTP.
 */

import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";

const MFA_TOKEN_KEY = "supervisor.mfa.verified";

function hasVerifiedSession(): boolean {
  if (typeof window === "undefined") return false;
  try {
    return Boolean(window.sessionStorage.getItem(MFA_TOKEN_KEY));
  } catch {
    return false;
  }
}

interface Props {
  children: ReactNode;
}

export function RequireSupervisorMfa({ children }: Props) {
  const location = useLocation();
  if (!hasVerifiedSession()) {
    return (
      <Navigate
        to="/supervisor/mfa-setup"
        replace
        state={{ from: location.pathname }}
      />
    );
  }
  return <>{children}</>;
}

export default RequireSupervisorMfa;