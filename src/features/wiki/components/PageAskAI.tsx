/**
 * Conversa de IA no ponto de leitura.
 *
 * Enquanto o fisioterapeuta lê um protocolo, a dúvida que aparece é sobre
 * *aquele* conteúdo ("e se o paciente tiver dor no agachamento?"). Este painel
 * mantém a pergunta ancorada na página aberta, sem tirar ninguém do lugar.
 */

import { useEffect, useRef, useState } from 'react';
import { Brain, CornerDownLeft, Loader2, Send } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { request } from '@/api/v2/base';
import { WikiInlineMarkdown } from '@/components/wiki/WikiInlineMarkdown';

interface Turn {
  question: string;
  answer: string;
  pending?: boolean;
  failed?: boolean;
}

const STARTERS = [
  'Resuma os pontos-chave desta página',
  'Quais os critérios de progressão?',
  'Quais contraindicações eu devo checar?',
];

export function PageAskAI({ pageTitle, className }: { pageTitle: string; className?: string }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [turns, setTurns] = useState<Turn[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setTurns([]);
    setDraft('');
    setOpen(false);
  }, [pageTitle]);

  async function send(question: string) {
    const value = question.trim();
    if (value.length < 3) return;

    setDraft('');
    setTurns((prev) => [...prev, { question: value, answer: '', pending: true }]);

    try {
      // Ancoramos a pergunta no título da página para o retrieval não dispersar.
      const params = new URLSearchParams({ q: `${value} (sobre: ${pageTitle})` });
      const data = (await request<any>(`/api/fisiobrain/search?${params}`)) as { answer?: string };
      const answer =
        typeof data?.answer === 'string' && data.answer.trim()
          ? data.answer
          : 'Não encontrei essa informação na base da clínica.';
      setTurns((prev) =>
        prev.map((turn, index) =>
          index === prev.length - 1 ? { ...turn, answer, pending: false } : turn
        )
      );
    } catch {
      setTurns((prev) =>
        prev.map((turn, index) =>
          index === prev.length - 1
            ? {
                ...turn,
                answer: 'Não foi possível consultar o FisioBrain agora.',
                pending: false,
                failed: true,
              }
            : turn
        )
      );
    }
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          window.requestAnimationFrame(() => inputRef.current?.focus());
        }}
        className={cn(
          'flex w-full items-center gap-2.5 rounded-xl border border-border px-3.5 py-2.5 text-left transition-colors hover:border-sky-300 hover:bg-sky-50/40',
          className
        )}
      >
        <Brain className="h-4 w-4 shrink-0 text-sky-600" />
        <span className="text-sm font-semibold text-foreground/80">
          Perguntar sobre esta página
        </span>
        <CornerDownLeft className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground/60" />
      </button>
    );
  }

  return (
    <section
      aria-label="Perguntar sobre esta página"
      className={cn(
        'rounded-2xl border border-sky-200 dark:border-sky-900 bg-sky-50/40 dark:bg-sky-950/20 p-4',
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
          <Brain className="h-3.5 w-3.5" />
          FisioBrain nesta página
        </p>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 text-xs text-muted-foreground"
          onClick={() => setOpen(false)}
        >
          Fechar
        </Button>
      </div>

      {turns.length > 0 ? (
        <div className="mt-3 space-y-3">
          {turns.map((turn, index) => (
            <div key={`${turn.question}-${index}`} className="space-y-1.5">
              <p className="text-sm font-semibold text-foreground">{turn.question}</p>
              {turn.pending ? (
                <p className="flex items-center gap-2 text-sm text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Consultando a base...
                </p>
              ) : (
                <div
                  className={cn(
                    'text-sm leading-6',
                    turn.failed ? 'text-amber-700 dark:text-amber-300' : 'text-foreground/80'
                  )}
                >
                  <WikiInlineMarkdown text={turn.answer} />
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {STARTERS.map((starter) => (
            <button
              key={starter}
              type="button"
              onClick={() => send(starter)}
              className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold text-muted-foreground transition-colors hover:border-sky-300 hover:text-sky-700 dark:hover:text-sky-300"
            >
              {starter}
            </button>
          ))}
        </div>
      )}

      <form
        className="mt-3 flex items-center gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          send(draft);
        }}
      >
        <Input
          ref={inputRef}
          value={draft}
          onChange={(event) => setDraft(event.target.value)}
          placeholder="Escreva sua dúvida sobre este conteúdo..."
          className="h-10 rounded-xl border-border bg-background text-sm"
        />
        <Button
          type="submit"
          size="icon"
          aria-label="Enviar pergunta"
          disabled={draft.trim().length < 3}
          className="h-10 w-10 shrink-0 rounded-xl bg-sky-500 hover:bg-sky-600"
        >
          <Send className="h-4 w-4" />
        </Button>
      </form>

      <p className="mt-2 text-xs font-medium text-muted-foreground">
        Respostas vêm da base da clínica — confira antes de aplicar na conduta.
      </p>
    </section>
  );
}
