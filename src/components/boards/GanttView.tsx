import { useMemo, useState } from "react";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CalendarDays, GanttChart, User } from "lucide-react";
import { addDays, differenceInCalendarDays, format, startOfDay } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import type { Tarefa } from "@/types/tarefas";
import { useUpdateTarefa } from "@/hooks/useTarefas";
import { parseDueDateInput } from "@/lib/boards/parseDueDateInput";

const COR_POR_PRIORIDADE: Record<string, string> = {
  URGENTE: "bg-red-500",
  ALTA: "bg-orange-500",
  MEDIA: "bg-blue-500",
  BAIXA: "bg-emerald-500",
};

/** Mínimo de dias no eixo, para que prazos próximos não virem uma barra só. */
const MIN_DIAS_NO_EIXO = 14;

interface LinhaDoGantt {
  tarefa: Tarefa;
  inicio: Date;
  fim: Date;
  responsavel?: string;
}

interface GanttViewProps {
  tarefas: Tarefa[];
  teamMembers?: Array<{ id: string; full_name: string }>;
  onViewTask?: (tarefa: Tarefa) => void;
}

export function GanttView({ tarefas, teamMembers = [], onViewTask }: GanttViewProps) {
  const updateTarefa = useUpdateTarefa();
  const [editandoId, setEditandoId] = useState<string | null>(null);

  const nomePorId = useMemo(
    () => new Map(teamMembers.map((m) => [m.id, m.full_name])),
    [teamMembers],
  );

  const linhas = useMemo<LinhaDoGantt[]>(
    () =>
      tarefas
        .filter((t) => Boolean(t.data_vencimento))
        .map((t) => {
          const fim = startOfDay(new Date(t.data_vencimento!));
          const criacao = t.created_at ? startOfDay(new Date(t.created_at)) : fim;
          // Tarefa criada depois do prazo (prazo retroativo) ainda precisa de
          // barra visível: o início nunca passa do fim.
          const inicio = criacao < fim ? criacao : fim;
          return {
            tarefa: t,
            inicio,
            fim,
            responsavel: t.responsavel_id ? nomePorId.get(t.responsavel_id) : undefined,
          };
        })
        .sort((a, b) => a.fim.getTime() - b.fim.getTime()),
    [tarefas, nomePorId],
  );

  const eixo = useMemo(() => {
    if (linhas.length === 0) return null;
    const hoje = startOfDay(new Date());
    let min = linhas[0].inicio;
    let max = linhas[0].fim;
    for (const linha of linhas) {
      if (linha.inicio < min) min = linha.inicio;
      if (linha.fim > max) max = linha.fim;
    }
    if (hoje < min) min = hoje;
    if (hoje > max) max = hoje;

    let totalDias = differenceInCalendarDays(max, min) + 1;
    if (totalDias < MIN_DIAS_NO_EIXO) {
      max = addDays(min, MIN_DIAS_NO_EIXO - 1);
      totalDias = MIN_DIAS_NO_EIXO;
    }
    return { min, max, totalDias, hoje };
  }, [linhas]);

  const alterarPrazo = (tarefa: Tarefa, valor: string) => {
    // `parseDueDateInput` recusa data incompleta, inexistente ou de ano
    // absurdo — o onChange do input[type=date] dispara a cada tecla.
    const iso = parseDueDateInput(valor);
    if (!iso) return;
    updateTarefa.mutate(
      { id: tarefa.id, data_vencimento: iso },
      { onSuccess: () => setEditandoId(null) },
    );
  };

  if (!eixo) {
    return (
      <div className="space-y-4 p-4">
        <Cabecalho total={0} />
        <Card className="p-8 text-center text-xs text-muted-foreground">
          Nenhuma tarefa com prazo definido. Defina um prazo em uma tarefa para vê-la no
          cronograma.
        </Card>
      </div>
    );
  }

  const { min, totalDias, hoje } = eixo;
  const posicao = (data: Date) => (differenceInCalendarDays(data, min) / totalDias) * 100;
  const posicaoDeHoje = posicao(hoje);

  const quantasMarcas = Math.min(8, totalDias);
  const marcas = Array.from({ length: quantasMarcas }, (_, i) =>
    addDays(min, Math.round((i * (totalDias - 1)) / Math.max(1, quantasMarcas - 1))),
  );

  return (
    <div className="space-y-4 p-4 animate-in fade-in duration-300">
      <Cabecalho total={linhas.length} />

      <div className="overflow-x-auto">
        <div className="min-w-[720px]">
          <div className="flex border-b border-border pb-2">
            <div className="w-56 flex-shrink-0" />
            <div className="relative flex-1">
              {marcas.map((marca, i) => (
                <span
                  key={i}
                  className="absolute -translate-x-1/2 text-[10px] text-muted-foreground"
                  style={{ left: `${posicao(marca)}%` }}
                >
                  {format(marca, "dd/MM", { locale: ptBR })}
                </span>
              ))}
            </div>
          </div>

          <div className="divide-y divide-border/50">
            {linhas.map(({ tarefa, inicio, fim, responsavel }) => {
              const concluida = tarefa.status === "CONCLUIDO";
              const atrasada = !concluida && fim < hoje;
              const esquerda = posicao(inicio);
              // Largura mínima para a barra continuar clicável em prazos curtos.
              const largura = Math.max(
                ((differenceInCalendarDays(fim, inicio) + 1) / totalDias) * 100,
                2,
              );

              return (
                <div key={tarefa.id} className="flex items-center py-2">
                  <div className="w-56 flex-shrink-0 pr-3">
                    <button
                      type="button"
                      className="block max-w-full truncate text-left text-xs font-medium hover:underline"
                      onClick={() => onViewTask?.(tarefa)}
                    >
                      {tarefa.titulo}
                    </button>
                    {responsavel && (
                      <span className="flex items-center gap-1 text-[10px] text-muted-foreground">
                        <User className="h-2.5 w-2.5" />
                        {responsavel}
                      </span>
                    )}
                  </div>

                  <div className="relative h-7 flex-1 rounded bg-muted/40">
                    <div
                      className="absolute top-0 h-full w-px bg-red-500/60"
                      style={{ left: `${posicaoDeHoje}%` }}
                    />

                    <Popover
                      open={editandoId === tarefa.id}
                      onOpenChange={(aberto) => setEditandoId(aberto ? tarefa.id : null)}
                    >
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              className={cn(
                                "absolute top-1 h-5 rounded-full transition-all hover:brightness-110",
                                concluida
                                  ? "bg-emerald-500"
                                  : (COR_POR_PRIORIDADE[tarefa.prioridade ?? ""] ?? "bg-primary"),
                                atrasada && "ring-2 ring-red-500 ring-offset-1",
                              )}
                              style={{ left: `${esquerda}%`, width: `${largura}%` }}
                              aria-label={`Alterar prazo de ${tarefa.titulo}`}
                            />
                          </PopoverTrigger>
                        </TooltipTrigger>
                        <TooltipContent>
                          {format(fim, "dd/MM/yyyy", { locale: ptBR })}
                          {atrasada ? " — atrasada" : ""} · clique para alterar o prazo
                        </TooltipContent>
                      </Tooltip>

                      <PopoverContent className="w-60 space-y-2" align="start">
                        <p className="text-xs font-medium">Prazo</p>
                        <Input
                          type="date"
                          defaultValue={format(fim, "yyyy-MM-dd")}
                          onChange={(e) => alterarPrazo(tarefa, e.target.value)}
                          disabled={updateTarefa.isPending}
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          className="w-full"
                          onClick={() => setEditandoId(null)}
                        >
                          Fechar
                        </Button>
                      </PopoverContent>
                    </Popover>
                  </div>

                  <div className="w-24 flex-shrink-0 pl-3 text-right text-[10px] text-muted-foreground">
                    {format(fim, "dd/MM/yy", { locale: ptBR })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

function Cabecalho({ total }: { total: number }) {
  return (
    <div className="flex items-center justify-between">
      <div>
        <h3 className="flex items-center gap-2 text-lg font-bold">
          <GanttChart className="h-5 w-5 text-primary" />
          Linha do Tempo
        </h3>
        <p className="mt-0.5 text-xs text-muted-foreground">
          Clique em uma barra para alterar o prazo. A linha vermelha marca hoje.
        </p>
      </div>
      <Badge variant="outline" className="gap-1 text-xs">
        <CalendarDays className="h-3 w-3" />
        {total} tarefa{total !== 1 ? "s" : ""} com prazo
      </Badge>
    </div>
  );
}
