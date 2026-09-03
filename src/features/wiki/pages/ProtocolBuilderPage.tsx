import React, { useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  ChevronLeft,
  Sparkles,
  FileText,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { articlesApi } from "@/features/wiki/services/articlesApi";

type TransformResponse = {
  draftId: string;
  draft: {
    name: string;
    description: string;
    sections: Array<{ title: string; content: string; order: number }>;
  };
  articleId: string;
  generatedAt: string;
};

async function transformArticle(articleId: string): Promise<TransformResponse> {
  const res = await fetch(
    `/api/evidence-to-protocol/articles/${encodeURIComponent(articleId)}/transform`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Falha ao transformar artigo em protocolo (HTTP ${res.status})${text ? `: ${text}` : ""}`,
    );
  }
  return res.json();
}

export default function ProtocolBuilderPage() {
  const [searchParams] = useSearchParams();
  const articleId = searchParams.get("articleId") ?? "";
  const [transformError, setTransformError] = useState<string | null>(null);

  const {
    data: articleResponse,
    isLoading: isLoadingArticle,
    error: articleFetchError,
  } = useQuery({
    queryKey: ["article", articleId],
    queryFn: () => articlesApi.getById(articleId),
    enabled: Boolean(articleId),
  });

  const article = articleResponse?.data ?? null;

  const transformMutation = useMutation({
    mutationFn: () => transformArticle(articleId),
    onSuccess: () => setTransformError(null),
    onError: (e: unknown) =>
      setTransformError(e instanceof Error ? e.message : "Erro desconhecido"),
  });

  if (!articleId) {
    return (
      <div className="mx-auto max-w-3xl p-6">
        <Card>
          <CardHeader>
            <CardTitle>Construtor de Protocolo</CardTitle>
            <CardDescription>
              Selecione um artigo na Wiki para iniciar a transformação em
              protocolo clínico.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button asChild variant="outline">
              <Link to="/wiki/articles">
                <ChevronLeft className="mr-2 h-4 w-4" />
                Ir para a lista de artigos
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-6">
      <Button asChild variant="ghost" size="sm" className="-ml-2">
        <Link to="/wiki/articles">
          <ChevronLeft className="mr-1 h-4 w-4" />
          Voltar
        </Link>
      </Button>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-amber-500" />
            Construtor de Protocolo (R4b Fase 6)
          </CardTitle>
          <CardDescription>
            Gera um rascunho de protocolo clínico estruturado a partir do
            artigo selecionado.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {isLoadingArticle ? (
            <div className="flex items-center gap-2 text-sm text-muted">
              <Loader2 className="h-4 w-4 animate-spin" />
              Carregando artigo...
            </div>
          ) : articleFetchError ? (
            <div className="flex items-center gap-2 text-sm text-red-700">
              <AlertCircle className="h-4 w-4" />
              Não foi possível carregar o artigo.
            </div>
          ) : article ? (
            <div className="rounded-md border bg-muted/30 p-4">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2 text-sm text-muted">
                    <FileText className="h-4 w-4" />
                    Artigo selecionado
                  </div>
                  <div className="mt-1 text-lg font-medium leading-tight">
                    {article.title}
                  </div>
                  {article.description ? (
                    <p className="mt-1 text-sm text-muted">
                      {article.description}
                    </p>
                  ) : null}
                </div>
                <Badge variant="secondary">{article.kind}</Badge>
              </div>
              <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-muted">
                <div>
                  <dt className="inline">ID:</dt>{" "}
                  <dd className="inline font-mono">{article.id}</dd>
                </div>
                <div>
                  <dt className="inline">Slug:</dt>{" "}
                  <dd className="inline font-mono">{article.slug}</dd>
                </div>
              </dl>
            </div>
          ) : null}

          <div className="flex flex-col gap-2">
            <Button
              onClick={() => transformMutation.mutate()}
              disabled={!article || transformMutation.isPending}
              className="w-full sm:w-auto"
            >
              {transformMutation.isPending ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Transformando...
                </>
              ) : (
                <>
                  <Sparkles className="mr-2 h-4 w-4" />
                  Transformar em Protocolo
                </>
              )}
            </Button>

            {transformError ? (
              <div className="flex items-center gap-2 text-sm text-red-700">
                <AlertCircle className="h-4 w-4" />
                {transformError}
              </div>
            ) : null}
          </div>
        </CardContent>
      </Card>

      {transformMutation.data ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="h-5 w-5" />
              Rascunho gerado
            </CardTitle>
            <CardDescription>
              draftId:{" "}
              <span className="font-mono">
                {transformMutation.data.draftId}
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <div className="text-sm font-medium">
                {transformMutation.data.draft.name}
              </div>
              <p className="text-sm text-muted">
                {transformMutation.data.draft.description}
              </p>
            </div>
            <ul className="space-y-2">
              {transformMutation.data.draft.sections.map((section) => (
                <li key={section.order} className="rounded border p-3">
                  <div className="text-sm font-medium">
                    {section.order}. {section.title}
                  </div>
                  <p className="mt-1 text-sm text-muted">
                    {section.content || (
                      <span className="italic">(vazio)</span>
                    )}
                  </p>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}