/**
 * SupervisorMfaSetupPage — R5 Fase 2.
 *
 * Pagina minima que (1) chama POST /api/supervisor/mfa/setup para obter o
 * secret TOTP, (2) exibe o otpauth URL em QR-ready text e (3) aceita o
 * codigo de 6 digitos para chamar POST /api/supervisor/mfa/verify. Quando
 * verificado, marca a sessao via sessionStorage para o header
 * X-MFA-Verified e redireciona para /supervisor/dashboard.
 *
 * Esta pagina propositalmente NAO chama o store/session do Neon Auth:
 * MFA supervisor e um gate paralelo (compliance) e usa apenas
 * sessionStorage local.
 */

import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { useMutation, useQuery } from "@tanstack/react-query";
import { request } from "@/api/v2/base";
import { markMfaVerified } from "@/features/supervisor/lib/mfaHeader";
import { ShieldCheck, ShieldAlert } from "lucide-react";

interface MfaSetupResponse {
  secret: string;
  otpauthUrl: string;
  devBypassAvailable: boolean;
}

interface MfaVerifyResponse {
  verified: boolean;
  reason?: string;
}

export function SupervisorMfaSetupPage() {
  const navigate = useNavigate();
  const [code, setCode] = useState("");
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const setupQuery = useQuery<MfaSetupResponse>({
    queryKey: ["supervisor", "mfa", "setup"],
    queryFn: () =>
      request<MfaSetupResponse>("/api/supervisor/mfa/setup", { method: "POST" }),
  });

  const verifyMutation = useMutation<MfaVerifyResponse, Error, string>({
    mutationFn: (sixDigitCode: string) =>
      request<MfaVerifyResponse>("/api/supervisor/mfa/verify", {
        method: "POST",
        body: JSON.stringify({ code: sixDigitCode }),
      }),
    onSuccess: (data) => {
      if (data.verified) {
        markMfaVerified();
        navigate("/supervisor/dashboard", { replace: true });
      } else {
        setVerifyError(data.reason ?? "Código inválido.");
      }
    },
    onError: () => {
      setVerifyError("Falha ao contatar o servidor. Tente novamente.");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    if (!/^\d{6}$/.test(code)) {
      setVerifyError("Informe os 6 dígitos do código TOTP.");
      return;
    }
    verifyMutation.mutate(code);
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-6 bg-muted/30">
      <Card className="w-full max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5" />
            Configurar MFA — Portal Supervisor
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-5">
          {setupQuery.isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : setupQuery.isError ? (
            <Alert variant="destructive">
              <ShieldAlert className="h-4 w-4" />
              <AlertTitle>Não foi possível gerar o secret</AlertTitle>
              <AlertDescription>
                Tente recarregar a página. Se persistir, acione o suporte.
              </AlertDescription>
            </Alert>
          ) : setupQuery.data ? (
            <div className="space-y-2 text-sm">
              <p className="text-muted-foreground">
                Adicione este segredo ao seu app autenticador (Google
                Authenticator, 1Password, Authy):
              </p>
              <pre className="rounded-md border bg-muted px-3 py-2 font-mono text-xs break-all">
                {setupQuery.data.secret}
              </pre>
              <p className="text-xs text-muted-foreground">
                otpauth URL:{" "}
                <span className="font-mono break-all">
                  {setupQuery.data.otpauthUrl}
                </span>
              </p>
              {setupQuery.data.devBypassAvailable ? (
                <p className="text-xs text-amber-600">
                  Modo de desenvolvimento: código 000000 também é aceito.
                </p>
              ) : null}
            </div>
          ) : null}

          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="space-y-1">
              <Label htmlFor="mfa-code">Código TOTP (6 dígitos)</Label>
              <Input
                id="mfa-code"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                autoComplete="one-time-code"
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                placeholder="000000"
              />
            </div>

            {verifyError ? (
              <Alert variant="destructive">
                <ShieldAlert className="h-4 w-4" />
                <AlertTitle>Verificação falhou</AlertTitle>
                <AlertDescription>{verifyError}</AlertDescription>
              </Alert>
            ) : null}

            <Button
              type="submit"
              className="w-full"
              disabled={verifyMutation.isPending || code.length !== 6}
            >
              {verifyMutation.isPending ? "Verificando…" : "Ativar MFA"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

export default SupervisorMfaSetupPage;