/**
 * PatientPortalPage
 *
 * Portal público do paciente (R5). Mostra:
 *  - foto + nome
 *  - próximas consultas
 *  - últimas 3 evoluções
 *  - lista de mídia (com upload via magic-link)
 *  - formulários pendentes
 *
 * As mutações (confirmar/cancelar consulta, enviar formulário, subir mídia)
 * passam por /portal/mutate com magic_token. Aqui só exibimos e disparamos.
 *
 * Não há teste de UI: o contrato está coberto por `patientPortalWeb.test.ts`
 * (worker) e a UI é uma camada fina de fetch + render.
 */

import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Calendar as CalendarIcon,
  Clock,
  Loader2,
  ImageIcon,
  Video as VideoIcon,
  FileText,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { ptBR } from "date-fns/locale";
import {
  patientPortalWebApi,
  type PatientPortalPayload,
  type PatientPortalMutateResult,
} from "@/api/v2/operations";
import { useToast } from "@/hooks/use-toast";

function formatAppointment(apt: PatientPortalPayload["upcomingAppointments"][number]) {
  try {
    const date = parseISO(apt.date);
    return `${format(date, "EEEE, d 'de' MMMM", { locale: ptBR })} · ${apt.time}`;
  } catch {
    return `${apt.date} · ${apt.time}`;
  }
}

function formatEvolutionDate(iso: string) {
  try {
    return format(parseISO(iso), "d 'de' MMM", { locale: ptBR });
  } catch {
    return iso;
  }
}

export function PatientPortalPage() {
  const { slug } = useParams<{ slug: string }>();
  const { toast } = useToast();
  const [data, setData] = useState<PatientPortalPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Magic-link: o token fica só em memória enquanto a aba está aberta.
  const [magicToken, setMagicToken] = useState<string | null>(null);
  const [mutating, setMutating] = useState<string | null>(null);

  // Upload de mídia (estado local — R2 pre-signed).
  const [uploadContentType, setUploadContentType] = useState<string>("image/jpeg");
  const [uploadFile, setUploadFile] = useState<File | null>(null);

  useEffect(() => {
    if (!slug) {
      setError("Link inválido.");
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    patientPortalWebApi
      .getPortal(slug)
      .then((payload) => {
        if (cancelled) return;
        setData(payload);
        setError(null);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : "Portal não encontrado.";
        setError(msg);
        setData(null);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  async function handleRequestMagicLink() {
    if (!data || !slug) return;
    try {
      await patientPortalWebApi.requestMagicLink(slug, { patientId: data.patient.id });
      // Não temos o token aqui — ele foi enviado por e-mail/WhatsApp. A UI
      // pede que o paciente cole o token que recebeu para liberar mutações.
      toast({
        title: "Link enviado",
        description: "Verifique seu e-mail ou WhatsApp e cole o token aqui para continuar.",
      });
    } catch (err) {
      toast({
        title: "Erro",
        description: err instanceof Error ? err.message : "Falha ao solicitar link.",
        variant: "destructive",
      });
    }
  }

  async function runMutation(op: string, body: Omit<Parameters<typeof patientPortalWebApi.mutate>[0], "magic_token">) {
    if (!magicToken) {
      toast({
        title: "Token necessário",
        description: "Solicite e cole o token mágico antes de continuar.",
        variant: "destructive",
      });
      return;
    }
    setMutating(op);
    try {
      const result: PatientPortalMutateResult = await patientPortalWebApi.mutate({
        magic_token: magicToken,
        ...body,
      });
      toast({
        title: "Operação realizada",
        description:
          result.operation === "confirmAppointment"
            ? "Agendamento confirmado."
            : result.operation === "cancelAppointment"
            ? "Agendamento cancelado."
            : result.operation === "submitForm"
            ? "Formulário enviado."
            : "Mídia pronta para upload.",
      });
    } catch (err) {
      toast({
        title: "Falhou",
        description: err instanceof Error ? err.message : "Tente novamente.",
        variant: "destructive",
      });
    } finally {
      setMutating(null);
    }
  }

  async function handleUpload() {
    if (!uploadFile) return;
    await runMutation("uploadMedia", {
      operation: "uploadMedia",
      contentType: uploadContentType,
      sizeBytes: uploadFile.size,
    });
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <Loader2 className="h-8 w-8 animate-spin text-slate-500" aria-label="Carregando" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-6">
        <Card className="max-w-md">
          <CardHeader>
            <CardTitle>Portal não encontrado</CardTitle>
            <CardDescription>
              Verifique se o link está correto ou peça um novo à clínica.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <p className="text-sm text-slate-600">{error ?? "Slug inválido."}</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const { patient, upcomingAppointments, recentEvolutions, pendingForms, media } = data;

  return (
    <div className="min-h-screen bg-slate-50 py-10">
      <div className="mx-auto max-w-4xl space-y-6 px-4">
        <header className="flex items-center gap-4">
          <Avatar className="h-16 w-16">
            {patient.photoUrl ? <AvatarImage src={patient.photoUrl} alt={patient.name} /> : null}
            <AvatarFallback>
              {patient.name
                .split(" ")
                .map((n) => n[0])
                .slice(0, 2)
                .join("")
                .toUpperCase()}
            </AvatarFallback>
          </Avatar>
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{patient.name}</h1>
            <p className="text-sm text-slate-500">Portal do paciente</p>
          </div>
        </header>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CalendarIcon className="h-5 w-5" /> Próximas consultas
            </CardTitle>
            <CardDescription>
              Confirme ou cancele pelo portal — você vai receber um link por e-mail ou WhatsApp.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {upcomingAppointments.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhuma consulta agendada.</p>
            ) : (
              upcomingAppointments.map((apt) => (
                <div
                  key={apt.id}
                  className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                      <Clock className="h-4 w-4 text-slate-500" />
                      {formatAppointment(apt)}
                    </div>
                    <div className="mt-1 text-sm text-slate-600">
                      {apt.professional} · {apt.modality}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={apt.status === "confirmed" ? "default" : "secondary"}>
                      {apt.status}
                    </Badge>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={mutating === `confirm-${apt.id}`}
                      onClick={() =>
                        runMutation(`confirm-${apt.id}`, {
                          operation: "confirmAppointment",
                          appointmentId: apt.id,
                        })
                      }
                    >
                      <CheckCircle2 className="mr-1 h-4 w-4" /> Confirmar
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={mutating === `cancel-${apt.id}`}
                      onClick={() =>
                        runMutation(`cancel-${apt.id}`, {
                          operation: "cancelAppointment",
                          appointmentId: apt.id,
                        })
                      }
                    >
                      <XCircle className="mr-1 h-4 w-4" /> Cancelar
                    </Button>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Últimas evoluções</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {recentEvolutions.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhuma evolução registrada.</p>
            ) : (
              recentEvolutions.slice(0, 3).map((evo) => (
                <div
                  key={evo.id}
                  className="rounded-lg border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{formatEvolutionDate(evo.date)}</span>
                    <span>{evo.professional}</span>
                  </div>
                  <p className="mt-2 text-sm text-slate-700">{evo.summary}</p>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Mídia</CardTitle>
            <CardDescription>Fotos e vídeos compartilhados pela clínica.</CardDescription>
          </CardHeader>
          <CardContent>
            {media.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhuma mídia disponível.</p>
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {media.map((m) => (
                  <a
                    key={m.id}
                    href={m.url}
                    target="_blank"
                    rel="noreferrer"
                    className="group block overflow-hidden rounded-lg border border-slate-200 bg-white"
                  >
                    <div className="relative aspect-square bg-slate-100">
                      {m.thumbnailUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={m.thumbnailUrl}
                          alt=""
                          className="h-full w-full object-cover transition-transform group-hover:scale-105"
                        />
                      ) : null}
                      <div className="absolute right-2 top-2 rounded bg-slate-900/70 p-1 text-white">
                        {m.type === "image" ? (
                          <ImageIcon className="h-3.5 w-3.5" />
                        ) : (
                          <VideoIcon className="h-3.5 w-3.5" />
                        )}
                      </div>
                    </div>
                  </a>
                ))}
              </div>
            )}
            <div className="mt-4 space-y-2">
              <Label htmlFor="upload-ct">Enviar mídia</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <select
                  id="upload-ct"
                  className="rounded-md border border-slate-200 px-2 py-1 text-sm"
                  value={uploadContentType}
                  onChange={(e) => setUploadContentType(e.target.value)}
                >
                  <option value="image/jpeg">image/jpeg</option>
                  <option value="image/png">image/png</option>
                  <option value="image/webp">image/webp</option>
                  <option value="video/mp4">video/mp4</option>
                </select>
                <Input
                  type="file"
                  accept="image/*,video/mp4"
                  onChange={(e) => setUploadFile(e.target.files?.[0] ?? null)}
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!uploadFile || mutating === "uploadMedia"}
                  onClick={handleUpload}
                >
                  Solicitar upload
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" /> Formulários pendentes
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            {pendingForms.length === 0 ? (
              <p className="text-sm text-slate-500">Nenhum formulário pendente.</p>
            ) : (
              pendingForms.map((form) => (
                <div
                  key={form.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-white p-3"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-900">{form.title}</div>
                    {form.dueDate ? (
                      <div className="text-xs text-slate-500">Prazo: {form.dueDate}</div>
                    ) : null}
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={mutating === `form-${form.id}`}
                    onClick={() =>
                      runMutation(`form-${form.id}`, {
                        operation: "submitForm",
                        formId: form.id,
                      })
                    }
                  >
                    Responder
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Ações que exigem token mágico</CardTitle>
            <CardDescription>
              As mutações só funcionam com um token de uso único, enviado por e-mail/WhatsApp após você
              clicar em &quot;Solicitar link&quot;.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Button variant="outline" onClick={handleRequestMagicLink}>
              Solicitar link
            </Button>
            <div className="flex gap-2">
              <Input
                type="text"
                placeholder="Cole aqui o token recebido"
                value={magicToken ?? ""}
                onChange={(e) => setMagicToken(e.target.value || null)}
              />
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

export default PatientPortalPage;