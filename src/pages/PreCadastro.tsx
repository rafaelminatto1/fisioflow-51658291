import React, { useEffect, useState } from "react";
import { useParams, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  ClipboardList,
  User,
  Info,
} from "lucide-react";
import { fisioLogger as logger } from "@/lib/errors/logger";
import { precadastroApi, type PrecadastroToken } from "@/api/v2";
import type { ConsentCaptureContext, ConsentTerm } from "@/types/workers";

const PreCadastro = () => {
  const { token } = useParams<{ token: string }>();
  const [searchParams] = useSearchParams();

  // Modo quiosque: o tablet da recepção fica nesta tela o dia todo. Some a
  // navegação e o formulário se limpa sozinho depois do envio, para o próximo
  // paciente não ver os dados de quem acabou de sair.
  const isQuiosque = searchParams.get("modo") === "quiosque";
  const captureContext: ConsentCaptureContext = isQuiosque
    ? "quiosque_clinica"
    : searchParams.get("modo") === "assistido"
      ? "assistido_equipe"
      : "link_paciente";
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [tokenData, setTokenData] = useState<PrecadastroToken | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState({
    nome: "",
    email: "",
    telefone: "",
    data_nascimento: "",
    endereco: "",
    cpf: "",
    convenio: "",
    queixa_principal: "",
    historico_doencas: "",
    medicamentos: "",
    cirurgias: "",
    observacoes: "",
  });

  // Um mapa por tipo em vez de um booleano único: o aceite precisa ser
  // destacável — quem recusa marketing continua podendo ser atendido.
  const [consents, setConsents] = useState<Record<string, boolean>>({});

  const consentTerms: ConsentTerm[] = tokenData?.consent_terms ?? [];
  const requiredTerms = consentTerms.filter((term) => term.required);
  const canSubmitConsents =
    consentTerms.length > 0 && requiredTerms.every((term) => consents[term.type] === true);

  useEffect(() => {
    const validateToken = async () => {
      if (!token) {
        setError("Link inválido");
        setLoading(false);
        return;
      }

      try {
        const res = await precadastroApi.public.getToken(token);
        setTokenData((res?.data ?? null) as PrecadastroToken | null);
      } catch (err) {
        logger.error("Error validating token", err, "PreCadastro");
        setError(err instanceof Error ? err.message : "Erro ao validar link");
      } finally {
        setLoading(false);
      }
    };

    void validateToken();
  }, [token]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !tokenData) return;

    if (!canSubmitConsents) {
      toast.error("Você precisa aceitar o tratamento dos seus dados para continuar.");
      return;
    }

    const requiredFields = tokenData.campos_obrigatorios || ["nome", "email"];
    for (const field of requiredFields) {
      const value = formData[field as keyof typeof formData];
      if (!value && typeof value !== "boolean") {
        toast.error(`O campo ${field} é obrigatório`);
        return;
      }
    }

    setSubmitting(true);
    setError(null);
    try {
      await precadastroApi.public.submit(token, {
        ...formData,
        // Envia TODOS os termos exibidos, inclusive os recusados: saber que a
        // pessoa disse não é o que impede de incluí-la numa campanha depois.
        consents: consentTerms.map((term) => ({
          type: term.type,
          granted: consents[term.type] === true,
        })),
        capture_context: captureContext,
      });
      setSubmitted(true);
      toast.success("Admissão digital concluída!");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Erro ao enviar dados";
      logger.error("Error submitting pre-registration", err, "PreCadastro");
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  // No tablet da recepção a tela volta sozinha ao formulário limpo, para o
  // próximo paciente não encontrar os dados de quem acabou de sair.
  useEffect(() => {
    if (!submitted || !isQuiosque) return;
    const timer = setTimeout(() => {
      setFormData({
        nome: "",
        email: "",
        telefone: "",
        data_nascimento: "",
        endereco: "",
        cpf: "",
        convenio: "",
        queixa_principal: "",
        historico_doencas: "",
        medicamentos: "",
        cirurgias: "",
        observacoes: "",
      });
      setConsents({});
      setStep(1);
      setSubmitted(false);
    }, 8000);
    return () => clearTimeout(timer);
  }, [submitted, isQuiosque]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <p className="text-sm font-bold uppercase tracking-widest text-slate-400">
            Iniciando Admissão Digital...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <Card className="max-w-md w-full p-8 text-center rounded-3xl border-none shadow-xl">
          <AlertCircle className="h-16 w-16 text-destructive mx-auto mb-4" />
          <h2 className="text-2xl font-black tracking-tighter">Link Expirado ou Inválido</h2>
          <p className="text-muted-foreground mt-2">
            Por favor, solicite um novo link de cadastro à clínica.
          </p>
        </Card>
      </div>
    );
  }

  if (submitted) {
    const successMsg =
      tokenData?.ui_style?.successMessage ||
      "Seus dados foram recebidos com sucesso. Agora é só aguardar o seu horário agendado.";
    const isPremium = tokenData?.ui_style?.successStyle === "premium";

    return (
      <div
        className={cn(
          "min-h-screen flex items-center justify-center p-4 transition-colors duration-1000",
          isPremium ? "bg-slate-950" : "bg-blue-50/50",
        )}
      >
        <div
          className={cn(
            "max-w-md w-full p-10 text-center relative overflow-hidden transition-all duration-700",
            isPremium
              ? "bg-slate-900 rounded-[3rem] shadow-[0_32px_64px_-12px_rgba(0,0,0,0.8)] border border-white/5"
              : "bg-white rounded-[2.5rem] shadow-premium-xl border border-blue-100",
          )}
        >
          {/* Decorative Elements for Premium */}
          {isPremium && (
            <>
              <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-primary via-blue-500 to-primary" />
              <div className="absolute -top-24 -right-24 w-48 h-48 bg-primary/10 rounded-full blur-3xl" />
              <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-blue-500/10 rounded-full blur-3xl" />
            </>
          )}

          <div
            className={cn(
              "w-24 h-24 rounded-full flex items-center justify-center mx-auto mb-8 animate-in zoom-in duration-700",
              isPremium ? "bg-primary/20" : "bg-blue-100",
            )}
          >
            <div
              className={cn(
                "w-16 h-16 rounded-full flex items-center justify-center animate-pulse",
                isPremium ? "bg-primary text-white" : "bg-blue-600 text-white",
              )}
            >
              <CheckCircle2 className="h-8 w-8" />
            </div>
          </div>

          <h2
            className={cn(
              "text-4xl font-black tracking-tightest leading-none mb-4 animate-in fade-in slide-in-from-bottom-4 duration-700 delay-200",
              isPremium ? "text-white" : "text-slate-900",
            )}
          >
            {tokenData?.ui_style?.successTitle || "Tudo pronto!"}
          </h2>

          <p
            className={cn(
              "mt-4 font-medium leading-relaxed animate-in fade-in slide-in-from-bottom-4 duration-700 delay-300",
              isPremium ? "text-slate-400" : "text-slate-500",
            )}
          >
            {successMsg}
          </p>

          <div
            className={cn(
              "mt-10 pt-8 border-t animate-in fade-in duration-1000 delay-500",
              isPremium ? "border-white/5" : "border-slate-50",
            )}
          >
            <p
              className={cn(
                "text-[10px] font-black uppercase tracking-widest",
                isPremium ? "text-slate-600" : "text-slate-300",
              )}
            >
              {tokenData?.organization_id
                ? `FisioFlow Digital Admission`
                : "FisioFlow Admissão Digital"}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const theme = {
    primary: tokenData?.ui_style?.primaryColor || "var(--primary)",
    radius: tokenData?.ui_style?.borderRadius || "2.5rem",
    inputRadius: tokenData?.ui_style?.inputRadius || "1rem",
    bg: tokenData?.ui_style?.backgroundColor || "rgb(248 250 252)", // slate-50
  };

  return (
    <div
      className="min-h-screen py-12 px-4 transition-colors duration-500"
      style={{ backgroundColor: theme.bg }}
    >
      <div className="max-w-xl mx-auto space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <div
            className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-widest mb-2"
            style={{
              backgroundColor: `${theme.primary}20`,
              color: theme.primary,
            }}
          >
            <ShieldCheck className="w-3 h-3" />
            Ambiente Seguro
          </div>
          <h1 className="text-4xl font-black tracking-tightest leading-none">
            {tokenData?.nome || "Admissão Digital"}
          </h1>
          <p className="text-slate-500 font-medium">
            {tokenData?.descricao || "Preencha sua ficha clínica para agilizar seu atendimento."}
          </p>
        </div>

        {/* Stepper */}
        <div className="flex items-center justify-between px-2">
          <div
            className={cn(
              "flex flex-col items-center gap-2 transition-colors duration-300",
              step >= 1 ? "opacity-100" : "opacity-30",
            )}
            style={{ color: step >= 1 ? theme.primary : undefined }}
          >
            <div
              className={cn(
                "w-10 h-10 rounded-2xl flex items-center justify-center font-black transition-all duration-500",
                step >= 1
                  ? "shadow-lg scale-110"
                  : "bg-white text-slate-300 border border-slate-100",
              )}
              style={{
                backgroundColor: step >= 1 ? theme.primary : undefined,
                color: step >= 1 ? "#fff" : undefined,
                borderRadius: theme.inputRadius,
              }}
            >
              1
            </div>
            <span className="text-[9px] font-black uppercase tracking-widest">Identidade</span>
          </div>
          <div className="h-px flex-1 bg-slate-200 mx-4 -mt-6" />
          <div
            className={cn(
              "flex flex-col items-center gap-2 transition-colors duration-300",
              step >= 2 ? "opacity-100" : "opacity-30",
            )}
            style={{ color: step >= 2 ? theme.primary : undefined }}
          >
            <div
              className={cn(
                "w-10 h-10 rounded-2xl flex items-center justify-center font-black transition-all duration-500",
                step >= 2
                  ? "shadow-lg scale-110"
                  : "bg-white text-slate-300 border border-slate-100",
              )}
              style={{
                backgroundColor: step >= 2 ? theme.primary : undefined,
                color: step >= 2 ? "#fff" : undefined,
                borderRadius: theme.inputRadius,
              }}
            >
              2
            </div>
            <span className="text-[9px] font-black uppercase tracking-widest">Saúde</span>
          </div>
          <div className="h-px flex-1 bg-slate-200 mx-4 -mt-6" />
          <div
            className={cn(
              "flex flex-col items-center gap-2 transition-colors duration-300",
              step >= 3 ? "opacity-100" : "opacity-30",
            )}
            style={{ color: step >= 3 ? theme.primary : undefined }}
          >
            <div
              className={cn(
                "w-10 h-10 rounded-2xl flex items-center justify-center font-black transition-all duration-500",
                step >= 3
                  ? "shadow-lg scale-110"
                  : "bg-white text-slate-300 border border-slate-100",
              )}
              style={{
                backgroundColor: step >= 3 ? theme.primary : undefined,
                color: step >= 3 ? "#fff" : undefined,
                borderRadius: theme.inputRadius,
              }}
            >
              3
            </div>
            <span className="text-[9px] font-black uppercase tracking-widest">Termos</span>
          </div>
        </div>

        <div
          className="bg-white dark:bg-slate-900 shadow-premium-lg border border-white/50 p-8 md:p-12 transition-all duration-500"
          style={{ borderRadius: theme.radius }}
        >
          <form onSubmit={handleSubmit} className="space-y-8">
            {/* Step 1: Identidade */}
            {step === 1 && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="flex items-center gap-3 mb-4">
                  <User className="w-5 h-5" style={{ color: theme.primary }} />
                  <h3 className="font-black text-xl tracking-tight">Dados Pessoais</h3>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                      Nome Completo
                    </Label>
                    <Input
                      value={formData.nome}
                      onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                      placeholder="Seu nome completo"
                      className="h-12 bg-slate-50 border-none font-bold"
                      style={{ borderRadius: theme.inputRadius }}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                        WhatsApp
                      </Label>
                      <Input
                        value={formData.telefone}
                        onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                        placeholder="(00) 00000-0000"
                        className="rounded-2xl h-12 bg-slate-50 border-none font-bold"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                        Nascimento
                      </Label>
                      <Input
                        type="date"
                        value={formData.data_nascimento}
                        onChange={(e) =>
                          setFormData({
                            ...formData,
                            data_nascimento: e.target.value,
                          })
                        }
                        className="rounded-2xl h-12 bg-slate-50 border-none font-bold"
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                      CPF
                    </Label>
                    <Input
                      value={formData.cpf}
                      onChange={(e) => setFormData({ ...formData, cpf: e.target.value })}
                      placeholder="000.000.000-00"
                      className="rounded-2xl h-12 bg-slate-50 border-none font-bold"
                    />
                  </div>
                </div>

                <Button
                  type="button"
                  onClick={() => setStep(2)}
                  className="w-full h-14 text-white font-black uppercase tracking-widest shadow-lg hover:brightness-110 transition-all"
                  style={{
                    backgroundColor: theme.primary,
                    borderRadius: theme.inputRadius,
                  }}
                >
                  Próximo Passo
                </Button>
              </div>
            )}

            {/* Step 2: Saúde / Anamnese */}
            {step === 2 && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="flex items-center gap-3 mb-4">
                  <ClipboardList className="w-5 h-5" style={{ color: theme.primary }} />
                  <h3 className="font-black text-xl tracking-tight">Histórico de Saúde</h3>
                </div>

                <div className="space-y-4">
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                      Queixa Principal
                    </Label>
                    <Textarea
                      value={formData.queixa_principal}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          queixa_principal: e.target.value,
                        })
                      }
                      placeholder="O que te trouxe à fisioterapia hoje?"
                      className="rounded-2xl bg-slate-50 border-none font-bold min-h-[80px]"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                      Faz uso de algum medicamento?
                    </Label>
                    <Input
                      value={formData.medicamentos}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          medicamentos: e.target.value,
                        })
                      }
                      placeholder="Cite os nomes ou 'Não'"
                      className="rounded-2xl h-12 bg-slate-50 border-none font-bold"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-[10px] font-black uppercase text-slate-400 tracking-widest">
                      Histórico de Doenças ou Cirurgias
                    </Label>
                    <Textarea
                      value={formData.historico_doencas}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          historico_doencas: e.target.value,
                        })
                      }
                      placeholder="Diabetes, hipertensão, cirurgias prévias..."
                      className="rounded-2xl bg-slate-50 border-none font-bold min-h-[80px]"
                    />
                  </div>
                </div>

                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setStep(1)}
                    className="rounded-2xl h-14 font-black uppercase tracking-widest"
                  >
                    Voltar
                  </Button>
                  <Button
                    type="button"
                    onClick={() => setStep(3)}
                    className="flex-1 h-14 text-white font-black uppercase tracking-widest shadow-lg hover:brightness-110 transition-all"
                    style={{
                      backgroundColor: theme.primary,
                      borderRadius: theme.inputRadius,
                    }}
                  >
                    Quase lá...
                  </Button>
                </div>
              </div>
            )}

            {/* Step 3: LGPD & Submit */}
            {step === 3 && (
              <div className="space-y-6 animate-in fade-in slide-in-from-right-4 duration-500">
                <div className="flex items-center gap-3 mb-4">
                  <ShieldCheck className="w-5 h-5" style={{ color: theme.primary }} />
                  <h3 className="font-black text-xl tracking-tight">Privacidade e Termos</h3>
                </div>

                <div className="p-6 rounded-[2rem] bg-slate-50 border border-slate-100 space-y-4">
                  <div className="flex items-start gap-3">
                    <Info className="w-4 h-4 text-primary mt-1 shrink-0" />
                    <p className="text-[11px] leading-relaxed text-slate-600 font-medium text-justify">
                      Seus dados serão utilizados exclusivamente para fins de atendimento clínico e
                      administrativo, em conformidade com a{" "}
                      <strong>Lei Geral de Proteção de Dados (LGPD)</strong>. Garantimos o sigilo
                      médico e a segurança das suas informações em nossos servidores criptografados.
                    </p>
                  </div>
                  {consentTerms.map((term) => (
                    <div
                      key={term.type}
                      className="flex items-start gap-3 p-4 bg-white rounded-2xl shadow-sm"
                    >
                      <Checkbox
                        id={`consent-${term.type}`}
                        checked={consents[term.type] === true}
                        onCheckedChange={(checked) =>
                          setConsents((prev) => ({ ...prev, [term.type]: !!checked }))
                        }
                        className="w-5 h-5 rounded-lg border-2 mt-0.5 shrink-0"
                      />
                      <label htmlFor={`consent-${term.type}`} className="cursor-pointer space-y-1.5">
                        <span className="block text-xs font-black uppercase tracking-tight leading-none">
                          {term.label}
                          {term.required ? (
                            <span className="ml-1.5 text-red-500">*</span>
                          ) : (
                            <span className="ml-1.5 font-bold normal-case tracking-normal text-slate-400">
                              (opcional)
                            </span>
                          )}
                        </span>
                        {/* O texto exibido é o mesmo que fica congelado no registro. */}
                        <span className="block text-[11px] leading-relaxed text-slate-600 font-medium text-justify">
                          {term.text}
                        </span>
                      </label>
                    </div>
                  ))}

                  {consentTerms.length === 0 && (
                    <p className="text-[11px] font-bold text-red-600">
                      Não foi possível carregar os termos de consentimento. Recarregue a página
                      antes de enviar.
                    </p>
                  )}
                </div>

                <div className="flex gap-3">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setStep(2)}
                    className="rounded-2xl h-14 font-black uppercase tracking-widest"
                  >
                    Voltar
                  </Button>
                  <Button
                    type="submit"
                    disabled={submitting || !canSubmitConsents}
                    className="flex-1 h-14 text-white shadow-premium-lg font-black uppercase tracking-widest gap-2 hover:brightness-110 transition-all"
                    style={{
                      backgroundColor: theme.primary,
                      borderRadius: theme.inputRadius,
                      boxShadow: `0 10px 25px -5px ${theme.primary}40`,
                    }}
                  >
                    {submitting ? (
                      <Loader2 className="animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-5 h-5" />
                    )}
                    Finalizar Admissão
                  </Button>
                </div>
              </div>
            )}
          </form>
        </div>

        <p className="text-center text-[10px] font-black text-slate-300 uppercase tracking-[0.3em]">
          Powered by FisioFlow Intelligence
        </p>
      </div>
    </div>
  );
};

export default PreCadastro;
