/**
 * RecurrencePage — R7
 *
 * UI para configurar pacotes de agendamento recorrente a partir de um
 * appointment existente. Fluxo:
 *   1. Usuário escolhe uma frequência (semanal / quinzenal / mensal).
 *   2. Marca os dias da semana (BYDAY em RFC 5545).
 *   3. Define data/hora de início + limite (COUNT ou UNTIL).
 *   4. POST /api/recurrence/preview mostra "Você terá N sessões entre X e Y".
 *   5. POST /api/recurrence/from-appointment persiste a série.
 *
 * Sem teste de UI: o contrato está coberto por recurrence.test.ts (worker)
 * e a UI é uma camada fina de fetch + render (mesma decisão do
 * PatientPortalPage).
 */

import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Calendar as CalendarIcon, Clock, Loader2, Repeat, CheckCircle2 } from "lucide-react";
import { request } from "@/api/v2/base";
import { useToast } from "@/hooks/use-toast";

type Freq = "WEEKLY" | "BIWEEKLY" | "MONTHLY";

const FREQ_LABEL: Record<Freq, string> = {
  WEEKLY: "Semanal",
  BIWEEKLY: "Quinzenal (a cada 2 semanas)",
  MONTHLY: "Mensal",
};

const WEEKDAYS: Array<{ code: string; getDay: number; label: string }> = [
  { code: "MO", getDay: 1, label: "Seg" },
  { code: "TU", getDay: 2, label: "Ter" },
  { code: "WE", getDay: 3, label: "Qua" },
  { code: "TH", getDay: 4, label: "Qui" },
  { code: "FR", getDay: 5, label: "Sex" },
  { code: "SA", getDay: 6, label: "Sáb" },
  { code: "SU", getDay: 0, label: "Dom" },
];

type PreviewResponse = {
  data: {
    occurrences: Array<{ date: string; time: string }>;
    count: number;
    seriesEndAt: string | null;
  };
};

function buildRRule(args: {
  freq: Freq;
  byDays: number[];
  count: number | null;
  until: string | null;
}): string {
  const interval = args.freq === "BIWEEKLY" ? 2 : 1;
  const freqStr = args.freq === "MONTHLY" ? "MONTHLY" : "WEEKLY";
  const byDayStr = args.byDays
    .slice()
    .sort((a, b) => a - b)
    .map((d) => WEEKDAYS.find((w) => w.getDay === d)?.code ?? "")
    .filter(Boolean)
    .join(",");
  const parts = [`FREQ=${freqStr}`, `INTERVAL=${interval}`];
  if (byDayStr) parts.push(`BYDAY=${byDayStr}`);
  if (args.count && args.count > 0) parts.push(`COUNT=${args.count}`);
  else if (args.until) {
    const untilCompact = args.until.replace(/[-:]/g, "").slice(0, 15);
    parts.push(`UNTIL=${untilCompact}Z`);
  }
  return parts.join(";");
}

export function RecurrencePage() {
  const { appointmentId } = useParams<{ appointmentId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const [freq, setFreq] = useState<Freq>("WEEKLY");
  const [byDays, setByDays] = useState<number[]>([2, 4]); // Ter+Qui default
  const [mode, setMode] = useState<"count" | "until">("count");
  const [count, setCount] = useState<number>(24);
  const [untilDate, setUntilDate] = useState<string>("");
  const [preview, setPreview] = useState<PreviewResponse["data"] | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [saving, setSaving] = useState(false);

  const rrule = useMemo(() => {
    return buildRRule({
      freq,
      byDays,
      count: mode === "count" ? count : null,
      until: mode === "until" ? untilDate : null,
    });
  }, [freq, byDays, mode, count, untilDate]);

  const dtstart = useMemo(() => new Date().toISOString(), []);

  // Dispara o preview com debounce simples (300ms após último edit).
  useEffect(() => {
    if (!appointmentId) return;
    if (byDays.length === 0) {
      setPreview(null);
      setPreviewError("Selecione ao menos um dia da semana");
      return;
    }
    if (mode === "until" && !untilDate) {
      setPreview(null);
      setPreviewError("Defina uma data final");
      return;
    }

    const ctrl = new AbortController();
    setPreviewing(true);
    setPreviewError(null);
    const timer = setTimeout(async () => {
      try {
        const json = await request<PreviewResponse>("/api/recurrence/preview", {
          method: "POST",
          signal: ctrl.signal,
          body: JSON.stringify({ rrule, dtstart, limit: 50 }),
        });
        setPreview(json.data);
        setPreviewError(null);
      } catch (err: any) {
        if (err?.name === "AbortError") return;
        setPreviewError(err?.message ?? "Falha ao calcular preview");
        setPreview(null);
      } finally {
        setPreviewing(false);
      }
    }, 300);
    return () => {
      ctrl.abort();
      clearTimeout(timer);
    };
  }, [rrule, dtstart, mode, untilDate, byDays, appointmentId]);

  async function onSave() {
    if (!appointmentId) return;
    setSaving(true);
    try {
      // `request` ja lanca RequestError quando a resposta nao e ok — chegar aqui
      // significa serie persistida. Checar `res.ok` fazia o oposto: o helper
      // devolve o corpo parseado, entao `ok` era undefined e todo salvamento
      // bem-sucedido virava "Falha ao criar recorrencia", convidando o usuario
      // a repetir o POST e duplicar a serie.
      await request("/api/recurrence/from-appointment", {
        method: "POST",
        body: JSON.stringify({
          appointment_id: appointmentId,
          rrule,
          notes: null,
          auto_confirm: false,
          is_active: true,
        }),
      });
      toast({
        title: "Recorrência criada",
        description: `Pacote com ${preview?.count ?? "?"} sessões agendadas.`,
      });
      queryClient.invalidateQueries({ queryKey: ["recurring-series"] });
      navigate("/agenda");
    } catch (err: any) {
      toast({
        title: "Falha ao criar recorrência",
        description: err?.message ?? "Erro desconhecido",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
    }
  }

  function toggleDay(getDay: number, checked: boolean) {
    setByDays((prev) =>
      checked ? [...new Set([...prev, getDay])].sort((a, b) => a - b) : prev.filter((d) => d !== getDay),
    );
  }

  return (
    <div className="container mx-auto max-w-3xl space-y-6 p-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold">
          <Repeat className="h-6 w-6" />
          Recorrência
        </h1>
        <p className="text-muted-foreground text-sm">
          Configure um pacote de sessões (ex: 12 semanas, terça e quinta).
        </p>
      </header>

      <Card>
        <CardHeader>
          <CardTitle>Frequência</CardTitle>
          <CardDescription>Periodicidade das sessões.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            {(Object.keys(FREQ_LABEL) as Freq[]).map((f) => (
              <Button
                key={f}
                variant={freq === f ? "default" : "outline"}
                onClick={() => setFreq(f)}
              >
                {FREQ_LABEL[f]}
              </Button>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Dias da semana</CardTitle>
          <CardDescription>Quais dias aplicam a regra.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-7 gap-2">
            {WEEKDAYS.map((d) => (
              <label
                key={d.code}
                className="flex cursor-pointer flex-col items-center gap-1 rounded-md border p-2 text-sm"
              >
                <Checkbox
                  checked={byDays.includes(d.getDay)}
                  onCheckedChange={(checked) => toggleDay(d.getDay, Boolean(checked))}
                  aria-label={d.label}
                />
                <span>{d.label}</span>
              </label>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Duração</CardTitle>
          <CardDescription>Quantas sessões ou até quando.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-3">
            <Button
              variant={mode === "count" ? "default" : "outline"}
              onClick={() => setMode("count")}
            >
              Por contagem
            </Button>
            <Button
              variant={mode === "until" ? "default" : "outline"}
              onClick={() => setMode("until")}
            >
              Até data
            </Button>
          </div>
          {mode === "count" ? (
            <div>
              <Label htmlFor="count">Número de sessões</Label>
              <Input
                id="count"
                type="number"
                min={1}
                max={365}
                value={count}
                onChange={(e) => setCount(Math.max(1, Number(e.target.value) || 1))}
              />
            </div>
          ) : (
            <div>
              <Label htmlFor="until">Data final</Label>
              <Input
                id="until"
                type="date"
                value={untilDate}
                onChange={(e) => setUntilDate(e.target.value)}
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Preview</CardTitle>
          <CardDescription>
            <code className="bg-muted rounded px-1 py-0.5 text-xs">{rrule}</code>
          </CardDescription>
        </CardHeader>
        <CardContent>
          {previewing ? (
            <Skeleton className="h-20 w-full" />
          ) : previewError ? (
            <Alert variant="destructive">
              <AlertTitle>Não foi possível calcular</AlertTitle>
              <AlertDescription>{previewError}</AlertDescription>
            </Alert>
          ) : preview ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2 text-sm">
                <CheckCircle2 className="h-4 w-4 text-green-600" />
                <strong>{preview.count}</strong> sessões serão geradas.
              </div>
              {preview.seriesEndAt && (
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <CalendarIcon className="h-4 w-4" />
                  Término: {new Date(preview.seriesEndAt).toLocaleDateString("pt-BR")}
                </div>
              )}
              <div className="mt-2 flex flex-wrap gap-1">
                {preview.occurrences.slice(0, 12).map((occ) => (
                  <Badge key={occ.date} variant="outline" className="font-mono text-xs">
                    {occ.date}
                  </Badge>
                ))}
                {preview.occurrences.length > 12 && (
                  <Badge variant="secondary">+{preview.occurrences.length - 12}</Badge>
                )}
              </div>
            </div>
          ) : (
            <p className="text-muted-foreground text-sm">Aguardando configuração…</p>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={() => navigate(-1)}>
          Cancelar
        </Button>
        <Button onClick={onSave} disabled={saving || !preview || byDays.length === 0}>
          {saving ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              Salvando…
            </>
          ) : (
            <>
              <Clock className="mr-2 h-4 w-4" />
              Criar recorrência
            </>
          )}
        </Button>
      </div>
    </div>
  );
}