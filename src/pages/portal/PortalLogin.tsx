import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { usePatientAuth } from "@/contexts/PatientAuthContext";
import { Activity, Phone, ArrowRight, CheckCircle2, AlertCircle, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

function formatBrazilianPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7, 11)}`;
}

export const PortalLogin: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated, requestOtp, verifyOtp } = usePatientAuth();

  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [phone, setPhone] = useState("");
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);

  const otpInputsRef = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => {
    if (isAuthenticated) {
      navigate("/portal", { replace: true });
    }
  }, [isAuthenticated, navigate]);

  useEffect(() => {
    let timer: any;
    if (resendCooldown > 0) {
      timer = setInterval(() => setResendCooldown((prev) => prev - 1), 1000);
    }
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMessage(null);
    setPhone(formatBrazilianPhone(e.target.value));
  };

  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanPhone = phone.replace(/\D/g, "");
    if (cleanPhone.length < 10) {
      setErrorMessage("Por favor, informe um número de telefone celular válido com DDD.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setDevOtp(null);

    try {
      const res = await requestOtp(cleanPhone);
      setStep("otp");
      setResendCooldown(45);
      if (res.dev_otp) {
        setDevOtp(res.dev_otp);
      }
      setTimeout(() => {
        otpInputsRef.current[0]?.focus();
      }, 100);
    } catch (err: any) {
      setErrorMessage(
        err?.message || "Não encontramos um cadastro com este telefone. Entre em contato com a clínica.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleOtpChange = (index: number, value: string) => {
    const cleanValue = value.replace(/\D/g, "");
    const newOtp = [...otp];

    if (cleanValue.length > 1) {
      // Caso o usuário cole o código inteiro de 6 dígitos
      const pasted = cleanValue.slice(0, 6).split("");
      for (let i = 0; i < 6; i++) {
        newOtp[i] = pasted[i] || "";
      }
      setOtp(newOtp);
      const nextIndex = Math.min(pasted.length, 5);
      otpInputsRef.current[nextIndex]?.focus();
      return;
    }

    newOtp[index] = cleanValue;
    setOtp(newOtp);

    // Auto-avanço para o próximo input
    if (cleanValue && index < 5) {
      otpInputsRef.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Backspace" && !otp[index] && index > 0) {
      otpInputsRef.current[index - 1]?.focus();
    }
  };

  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const code = otp.join("");
    if (code.length < 6) {
      setErrorMessage("Digite o código completo de 6 dígitos.");
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);

    try {
      await verifyOtp(phone, code);
      navigate("/portal", { replace: true });
    } catch (err: any) {
      setErrorMessage(err?.message || "Código inválido ou expirado. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F9F9F7] flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        {/* Identidade Visual */}
        <div className="text-center space-y-2">
          <div className="h-12 w-12 rounded-xl bg-[#005F73] text-white font-bold text-2xl flex items-center justify-center mx-auto shadow-sm">
            F
          </div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">MoocaFisio</h1>
          <p className="text-sm text-slate-600">Portal de Autoatendimento do Paciente</p>
        </div>

        <Card className="border border-slate-200 shadow-md bg-white">
          <CardHeader className="space-y-1 pb-4">
            <CardTitle className="text-xl text-slate-900">
              {step === "phone" ? "Acesse seu tratamento" : "Digite o código recebido"}
            </CardTitle>
            <CardDescription className="text-slate-600 text-sm">
              {step === "phone"
                ? "Informe o celular cadastrado na clínica para receber seu código de acesso instantâneo."
                : `Enviamos um código de 6 dígitos via WhatsApp/SMS para o número ${phone}.`}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {errorMessage && (
              <Alert variant="destructive" className="bg-red-50 border-red-200 text-red-800">
                <AlertCircle className="h-4 w-4 text-red-600" />
                <AlertDescription className="text-xs">{errorMessage}</AlertDescription>
              </Alert>
            )}

            {devOtp && (
              <Alert className="bg-teal-50 border-teal-200 text-teal-800">
                <CheckCircle2 className="h-4 w-4 text-teal-600" />
                <AlertTitle className="text-xs font-semibold">Código para Teste (Ambiente de Staging/Dev):</AlertTitle>
                <AlertDescription className="text-sm font-mono font-bold tracking-widest">{devOtp}</AlertDescription>
              </Alert>
            )}

            {step === "phone" ? (
              <form onSubmit={handleSendOtp} className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="phone-input" className="text-xs font-semibold text-slate-700">
                    Número do Celular (com DDD)
                  </label>
                  <div className="relative">
                    <Phone className="absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <Input
                      id="phone-input"
                      type="tel"
                      placeholder="(11) 98765-4321"
                      value={phone}
                      onChange={handlePhoneChange}
                      className="pl-9 text-base bg-white border-slate-300 focus-visible:ring-[#005F73]"
                      autoFocus
                    />
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={isLoading || phone.replace(/\D/g, "").length < 10}
                  className="w-full bg-[#005F73] hover:bg-[#004655] text-white font-semibold h-11"
                >
                  {isLoading ? (
                    <Activity className="h-4 w-4 animate-spin mr-2" />
                  ) : (
                    <>
                      Enviar Código de Acesso
                      <ArrowRight className="h-4 w-4 ml-2" />
                    </>
                  )}
                </Button>
              </form>
            ) : (
              <form onSubmit={handleVerifyOtp} className="space-y-5">
                <div className="flex justify-between gap-2">
                  {otp.map((digit, index) => (
                    <input
                      key={index}
                      ref={(el) => {
                        otpInputsRef.current[index] = el;
                      }}
                      type="text"
                      inputMode="numeric"
                      maxLength={1}
                      value={digit}
                      onChange={(e) => handleOtpChange(index, e.target.value)}
                      onKeyDown={(e) => handleOtpKeyDown(index, e)}
                      className="w-11 h-13 text-center text-xl font-bold rounded-lg border border-slate-300 bg-white text-slate-900 focus:border-[#005F73] focus:ring-2 focus:ring-[#005F73]/20 focus:outline-none transition-all"
                    />
                  ))}
                </div>

                <Button
                  type="submit"
                  disabled={isLoading || otp.join("").length < 6}
                  className="w-full bg-[#005F73] hover:bg-[#004655] text-white font-semibold h-11"
                >
                  {isLoading ? <Activity className="h-4 w-4 animate-spin mr-2" /> : "Validar e Entrar"}
                </Button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setStep("phone");
                      setOtp(["", "", "", "", "", ""]);
                      setErrorMessage(null);
                    }}
                    className="text-slate-600 hover:text-slate-900 underline underline-offset-2"
                  >
                    Trocar número
                  </button>

                  <button
                    type="button"
                    disabled={resendCooldown > 0 || isLoading}
                    onClick={() => handleSendOtp()}
                    className="text-[#005F73] font-medium hover:underline disabled:text-slate-400 disabled:no-underline flex items-center gap-1"
                  >
                    <RefreshCw className="h-3 w-3" />
                    {resendCooldown > 0 ? `Reenviar em ${resendCooldown}s` : "Reenviar código"}
                  </button>
                </div>
              </form>
            )}
          </CardContent>

          <CardFooter className="bg-slate-50 border-t border-slate-100 py-3 px-6 rounded-b-xl text-center">
            <p className="text-xs text-slate-500 w-full">
              Dúvidas ou não tem cadastro?{" "}
              <a
                href="https://wa.me/5511999999999?text=Ol%C3%A1%2C%20gostaria%20de%20iniciar%20atendimento%20na%20MoocaFisio"
                target="_blank"
                rel="noreferrer"
                className="text-[#005F73] font-semibold hover:underline"
              >
                Fale conosco no WhatsApp
              </a>
            </p>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
};

export default PortalLogin;
