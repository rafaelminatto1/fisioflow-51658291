import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2, Play, Radar, Mail, Loader2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/contexts/AuthContext";

const FREQUENCIES = [
  { value: "daily", label: "Diário" },
  { value: "weekly", label: "Semanal" },
  { value: "monthly", label: "Mensal" },
] as const;

type RadarFrequency = (typeof FREQUENCIES)[number]["value"];

type RadarTopic = {
  id: string;
  organizationId: string;
  name: string;
  keywords: string[];
  frequency: RadarFrequency;
  notifyEmail: string | null;
  lastRunAt: string | null;
  createdAt: string;
};

type ListTopicsResponse = { topics: RadarTopic[] };
type SingleTopicResponse = { ok: true; topic: RadarTopic };

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(text || `HTTP ${res.status}`);
  }
  return (await res.json()) as T;
}

export default function RadarPage() {
  const { organizationId } = useAuth();
  const queryClient = useQueryClient();

  const [name, setName] = useState("");
  const [keywordsInput, setKeywordsInput] = useState("");
  const [frequency, setFrequency] = useState<RadarFrequency>("daily");
  const [notifyEmail, setNotifyEmail] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: ["scientific-radar-topics", organizationId],
    queryFn: () => fetchJson<ListTopicsResponse>("/api/scientific-radar/topics"),
    enabled: !!organizationId,
  });

  const invalidate = () =>
    queryClient.invalidateQueries({ queryKey: ["scientific-radar-topics"] });

  const createMutation = useMutation({
    mutationFn: () => {
      const keywords = keywordsInput
        .split(",")
        .map((kw) => kw.trim())
        .filter(Boolean);
      return fetchJson<SingleTopicResponse>("/api/scientific-radar/topics", {
        method: "POST",
        body: JSON.stringify({
          name: name.trim(),
          keywords,
          frequency,
          notifyEmail: notifyEmail.trim() || null,
        }),
      });
    },
    onSuccess: () => {
      setName("");
      setKeywordsInput("");
      setNotifyEmail("");
      setFrequency("daily");
      invalidate();
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) =>
      fetchJson<{ ok: true }>(`/api/scientific-radar/topics/${id}`, {
        method: "DELETE",
      }),
    onSuccess: invalidate,
  });

  const runNowMutation = useMutation({
    mutationFn: (id: string) =>
      fetchJson<SingleTopicResponse>(`/api/scientific-radar/topics/${id}/run-now`, {
        method: "POST",
      }),
    onSuccess: invalidate,
  });

  const topics = data?.topics ?? [];
  const submitting = createMutation.isPending;
  const formInvalid =
    name.trim().length < 2 ||
    keywordsInput.split(",").map((kw) => kw.trim()).filter(Boolean).length === 0;

  return (
    <div className="flex flex-col gap-6 p-6 max-w-5xl mx-auto">
      <header className="flex items-center gap-3">
        <Radar className="h-7 w-7 text-primary" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Radar Científico
          </h1>
          <p className="text-sm text-muted-foreground">
            Monitore tópicos de literatura e receba alertas quando artigos novos
            forem encontrados.
          </p>
        </div>
      </header>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Plus className="h-4 w-4" /> Novo tópico
          </CardTitle>
          <CardDescription>
            Cadastre um tema (e: 'Dry Needling', 'Dor Lombar Crônica') e as
            palavras-chave que o radar deve vasculhar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="grid grid-cols-1 md:grid-cols-2 gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              if (formInvalid) return;
              createMutation.mutate();
            }}
          >
            <div className="flex flex-col gap-1">
              <Label htmlFor="radar-name">Nome</Label>
              <Input
                id="radar-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="Ex: Dry Needling"
                required
                minLength={2}
                maxLength={200}
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="radar-freq">Frequência</Label>
              <Select
                value={frequency}
                onValueChange={(value) => setFrequency(value as RadarFrequency)}
              >
                <SelectTrigger id="radar-freq">
                  <SelectValue placeholder="Selecione a frequência" />
                </SelectTrigger>
                <SelectContent>
                  {FREQUENCIES.map((option) => (
                    <SelectItem key={option.value} value={option.value}>
                      {option.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1 md:col-span-2">
              <Label htmlFor="radar-keywords">
                Palavras-chave (separadas por vírgula)
              </Label>
              <Input
                id="radar-keywords"
                value={keywordsInput}
                onChange={(event) => setKeywordsInput(event.target.value)}
                placeholder="Ex: dry needling, lombalgia, myofascial"
                required
              />
            </div>
            <div className="flex flex-col gap-1 md:col-span-2">
              <Label htmlFor="radar-email">
                <Mail className="inline h-3.5 w-3.5 mr-1" />
                E-mail para notificações (opcional)
              </Label>
              <Input
                id="radar-email"
                type="email"
                value={notifyEmail}
                onChange={(event) => setNotifyEmail(event.target.value)}
                placeholder="clinica@example.com"
              />
            </div>
            <div className="md:col-span-2 flex justify-end">
              <Button type="submit" disabled={submitting || formInvalid}>
                {submitting ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="mr-2 h-4 w-4" />
                )}
                Cadastrar
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Tópicos monitorados</CardTitle>
          <CardDescription>
            {topics.length === 0
              ? "Nenhum tópico cadastrado ainda."
              : `${topics.length} tópico(s) ativo(s).`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm">
              <Loader2 className="h-4 w-4 animate-spin" /> Carregando…
            </div>
          ) : topics.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Cadastre um tópico acima para começar.
            </p>
          ) : (
            <ul className="flex flex-col divide-y">
              {topics.map((topic) => (
                <li
                  key={topic.id}
                  className="flex items-start justify-between gap-4 py-3"
                  data-testid="radar-topic-row"
                >
                  <div className="flex flex-col gap-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{topic.name}</span>
                      <Badge variant="secondary">{topic.frequency}</Badge>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {topic.keywords.join(", ")}
                    </div>
                    {topic.notifyEmail ? (
                      <div className="text-xs text-muted-foreground">
                        <Mail className="inline h-3 w-3 mr-1" />
                        {topic.notifyEmail}
                      </div>
                    ) : null}
                    {topic.lastRunAt ? (
                      <div className="text-xs text-muted-foreground">
                        Última varredura:{" "}
                        {new Date(topic.lastRunAt).toLocaleString("pt-BR")}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => runNowMutation.mutate(topic.id)}
                      disabled={runNowMutation.isPending}
                      aria-label={`Disparar varredura para ${topic.name}`}
                    >
                      <Play className="h-3.5 w-3.5 mr-1" /> Disparar
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => deleteMutation.mutate(topic.id)}
                      disabled={deleteMutation.isPending}
                      aria-label={`Remover ${topic.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}