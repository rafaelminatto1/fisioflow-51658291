/**
 * IA no ponto de uso.
 *
 * Em vez de obrigar o fisioterapeuta a trocar de aba para o FisioBrain,
 * a pergunta nasce na própria busca da Biblioteca: quando a query parece
 * uma pergunta clínica, oferecemos a resposta com as fontes que a sustentam.
 */

import { useCallback, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Brain,
  CornerDownLeft,
  Dumbbell,
  FlaskConical,
  Loader2,
  ScrollText,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { request } from '@/api/v2/base';
import { WikiInlineMarkdown } from '@/components/wiki/WikiInlineMarkdown';
import { cn } from '@/lib/utils';

export interface FisioBrainSource {
  id: string;
  title: string;
  source: 'paper' | 'wiki' | 'protocol' | 'exercise';
  excerpt: string;
  score?: number;
}

export interface FisioBrainAnswer {
  answer: string;
  sources: FisioBrainSource[];
  configured?: boolean;
}

const SOURCE_META: Record<FisioBrainSource['source'], { label: string; Icon: typeof BookOpen }> = {
  paper: { label: 'Artigo', Icon: BookOpen },
  wiki: { label: 'Wiki', Icon: ScrollText },
  protocol: { label: 'Protocolo', Icon: FlaskConical },
  exercise: { label: 'Exercício', Icon: Dumbbell },
};

const QUESTION_PREFIXES = [
  'como',
  'quando',
  'qual',
  'quais',
  'quanto',
  'quantas',
  'quantos',
  'devo',
  'posso',
  'existe',
  'por que',
  'porque',
  'o que',
  'vale a pena',
  'tem evidencia',
  'tem evidência',
];

/**
 * Heurística leve: só sugerimos a IA quando a busca tem cara de pergunta,
 * para não poluir quem está apenas procurando um título.
 */
export function looksLikeQuestion(query: string): boolean {
  const value = query.trim().toLowerCase();
  if (value.length < 8 || value.startsWith('#')) return false;
  if (value.includes('?')) return true;
  if (QUESTION_PREFIXES.some((prefix) => value.startsWith(prefix))) return true;
  return value.split(/\s+/).length >= 5;
}

function normalize(value: unknown): FisioBrainAnswer {
  const raw = value && typeof value === 'object' ? (value as any) : {};
  return {
    answer: typeof raw.answer === 'string' ? raw.answer : '',
    sources: Array.isArray(raw.sources) ? raw.sources : [],
    configured: raw.configured,
  };
}

export function useFisioBrainAsk() {
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<FisioBrainAnswer | null>(null);
  const [askedQuestion, setAskedQuestion] = useState('');
  const [error, setError] = useState<string | null>(null);

  const ask = useCallback(async (question: string) => {
    const value = question.trim();
    if (value.length < 3) return;

    setLoading(true);
    setError(null);
    setAskedQuestion(value);
    try {
      const params = new URLSearchParams({ q: value });
      setAnswer(normalize(await request<unknown>(`/api/fisiobrain/search?${params}`)));
    } catch {
      setAnswer(null);
      setError('Não foi possível consultar o FisioBrain agora.');
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setAnswer(null);
    setAskedQuestion('');
    setError(null);
  }, []);

  return { ask, reset, loading, answer, askedQuestion, error };
}

/** Convite discreto abaixo da busca — aparece só quando faz sentido. */
export function AskAIPrompt({
  question,
  onAsk,
  loading,
}: {
  question: string;
  onAsk: () => void;
  loading: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onAsk}
      disabled={loading}
      className="group flex w-full items-center gap-2.5 rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/60 dark:bg-sky-950/30 px-3.5 py-2.5 text-left transition-colors hover:bg-sky-50 dark:hover:bg-sky-950/30 disabled:opacity-70"
    >
      {loading ? (
        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-600" />
      ) : (
        <Brain className="h-4 w-4 shrink-0 text-sky-600" />
      )}
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">
        Perguntar ao FisioBrain:{' '}
        <span className="font-medium text-muted-foreground">“{question}”</span>
      </span>
      <span className="hidden shrink-0 items-center gap-1 text-xs font-bold text-sky-700 dark:text-sky-300 sm:flex">
        Responder
        <CornerDownLeft className="h-3 w-3" />
      </span>
    </button>
  );
}

/** Resposta inline, sempre acompanhada das fontes que a sustentam. */
export function AiAnswerCard({
  question,
  answer,
  error,
  loading,
  onDismiss,
  onOpenSource,
  className,
}: {
  question: string;
  answer: FisioBrainAnswer | null;
  error?: string | null;
  loading?: boolean;
  onDismiss: () => void;
  onOpenSource?: (source: FisioBrainSource) => void;
  className?: string;
}) {
  // Sem este estado a UI fica vazia entre o clique e a resposta: o convite
  // some (a pergunta ja foi feita) e nada ocupa o lugar dele.
  if (loading) {
    return (
      <div className="flex items-center gap-2.5 rounded-xl border border-sky-200 dark:border-sky-900 bg-sky-50/60 dark:bg-sky-950/30 px-4 py-3">
        <Loader2 className="h-4 w-4 shrink-0 animate-spin text-sky-600" />
        <p className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground/80">
          Consultando a base sobre “{question}”...
        </p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 px-4 py-3">
        <p className="text-sm font-medium text-amber-800 dark:text-amber-200">{error}</p>
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          Fechar
        </Button>
      </div>
    );
  }

  if (!answer) return null;

  if (!answer.answer) {
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-muted/50 px-4 py-3">
        <p className="text-sm font-medium text-muted-foreground">
          O FisioBrain não encontrou evidência na base para essa pergunta.
        </p>
        <Button variant="ghost" size="sm" onClick={onDismiss}>
          Fechar
        </Button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-2xl border border-sky-200 dark:border-sky-900 bg-sky-50/50 dark:bg-sky-950/25 p-4',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
            <Brain className="h-3.5 w-3.5" />
            FisioBrain
          </p>
          <p className="mt-0.5 truncate text-sm font-semibold text-foreground">{question}</p>
        </div>
        <Button
          variant="ghost"
          size="icon"
          aria-label="Fechar resposta"
          className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground/80"
          onClick={onDismiss}
        >
          <X className="h-4 w-4" />
        </Button>
      </div>

      <div className="mt-3 text-sm leading-6 text-foreground/80">
        <WikiInlineMarkdown text={answer.answer} />
      </div>

      {answer.sources.length > 0 ? (
        <div className="mt-3.5 border-t border-sky-200/70 dark:border-sky-900/60 pt-3">
          <p className="mb-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Fontes ({answer.sources.length})
          </p>
          <div className="flex flex-wrap gap-1.5">
            {answer.sources.map((source) => {
              const meta = SOURCE_META[source.source] ?? SOURCE_META.wiki;
              return (
                <button
                  key={`${source.source}-${source.id}`}
                  type="button"
                  onClick={() => onOpenSource?.(source)}
                  title={source.excerpt}
                  className="inline-flex max-w-full items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-semibold text-foreground/80 transition-colors hover:border-sky-300 hover:text-sky-700 dark:hover:text-sky-300"
                >
                  <meta.Icon className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="truncate">{source.title}</span>
                  <span className="shrink-0 text-muted-foreground">{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {answer.sources.length > 0 ? (
        <p className="mt-3 text-xs font-medium text-muted-foreground">
          Resposta apoiada nas fontes acima. Confira antes de aplicar na conduta.
        </p>
      ) : (
        <p className="mt-3 flex items-start gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          Sem fonte na base da clínica — resposta de conhecimento geral, não validada pela equipe.
          Não use como protocolo.
        </p>
      )}
    </div>
  );
}
