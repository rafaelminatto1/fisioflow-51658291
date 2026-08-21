import React, { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  History,
  ChevronDown,
  ChevronRight,
  Copy,
  Calendar,
  FileText,
  Loader2,
} from "lucide-react";
import { format, formatDistanceToNow } from "date-fns";
import { ptBR } from "date-fns/locale";
import { useSoapRecords } from "@/hooks/useSoapRecords";
import { cn } from "@/lib/utils";
import { stripHtml } from "@/lib/utils/stripHtml";
import type {
  ProcedureItem,
  ExerciseItem,
  MeasurementItem,
  HomeExerciseItem,
} from "@/types/evolution";

interface SessionHistoryPanelProps {
  patientId: string;
  onReplicateConduct?: (conduct: {
    observacao?: string;
    pain_scale?: number | null;
    procedures?: ProcedureItem[];
    exercises?: ExerciseItem[];
    measurements?: MeasurementItem[];
    home_exercises?: HomeExerciseItem[];
  }) => void;
  onSelectSession?: (sessionId: string) => void;
  maxItems?: number;
}

export const SessionHistoryPanel: React.FC<SessionHistoryPanelProps> = ({
  patientId,
  onReplicateConduct,
  onSelectSession: _onSelectSession,
  maxItems = 10,
}) => {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const { data: records = [], isLoading } = useSoapRecords(patientId, maxItems);

  const toggleExpanded = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const truncateText = (text: string, maxLength: number = 100) => {
    if (!text) return "";
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + "...";
  };

  if (isLoading) {
    return (
      <Card className="h-full">
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-5 w-5 text-primary" />
            Histórico de Sessões
          </CardTitle>
        </CardHeader>
        <CardContent className="flex items-center justify-center py-8">
          <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full flex flex-col">
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <History className="h-5 w-5 text-primary" />
            Histórico de Sessões
          </CardTitle>
          <Badge variant="secondary" className="text-xs">
            {records.length} registros
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="flex-1 overflow-hidden p-0">
        <ScrollArea className="h-full px-4 pb-4">
          {records.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center">
              <FileText className="h-12 w-12 text-muted-foreground/50 mb-2" />
              <p className="text-sm text-muted-foreground">Nenhuma sessão anterior</p>
              <p className="text-xs text-muted-foreground">As evoluções aparecerão aqui</p>
            </div>
          ) : (
            <div className="space-y-2" role="list" aria-label="Histórico de sessões">
              {records.map((record, index) => {
                const isExpanded = expandedIds.has(record.id);
                const recordDate = new Date(record.record_date);
                const obsText = stripHtml(record.observacao || "");
                const hasContent =
                  obsText.length > 0 ||
                  (record.procedures?.length ?? 0) > 0 ||
                  (record.exercises?.length ?? 0) > 0;

                return (
                  <Collapsible
                    key={record.id}
                    open={isExpanded}
                    onOpenChange={() => toggleExpanded(record.id)}
                    role="listitem"
                  >
                    <div
                      className={cn(
                        "rounded-lg border transition-all",
                        isExpanded && "bg-muted/30",
                      )}
                    >
                      <CollapsibleTrigger asChild>
                        <button className="w-full p-3 flex items-start gap-3 text-left hover:bg-muted/50 rounded-lg transition-colors">
                          <div className="flex-shrink-0 mt-0.5">
                            {isExpanded ? (
                              <ChevronDown className="h-4 w-4 text-muted-foreground" />
                            ) : (
                              <ChevronRight className="h-4 w-4 text-muted-foreground" />
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="font-medium text-sm">
                                Sessão #{records.length - index}
                              </span>
                              {record.signed_at && (
                                <Badge variant="outline" className="text-[10px] px-1 py-0">
                                  Assinado
                                </Badge>
                              )}
                            </div>

                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <Calendar className="h-3 w-3" />
                              <span>
                                {format(recordDate, "dd/MM/yyyy 'às' HH:mm", {
                                  locale: ptBR,
                                })}
                              </span>
                              <span className="text-muted-foreground/50">•</span>
                              <span>
                                {formatDistanceToNow(recordDate, {
                                  addSuffix: true,
                                  locale: ptBR,
                                })}
                              </span>
                            </div>

                            {!isExpanded && hasContent && (
                              <div className="flex items-center gap-2 mt-1">
                                {record.pain_scale != null && (
                                  <Badge variant="outline" className="text-[10px] px-1 py-0">
                                    EVA {record.pain_scale}/10
                                  </Badge>
                                )}
                                <p className="text-xs text-muted-foreground line-clamp-1 flex-1">
                                  {truncateText(obsText, 100)}
                                </p>
                              </div>
                            )}
                          </div>
                        </button>
                      </CollapsibleTrigger>

                      <CollapsibleContent>
                        <div className="px-3 pb-3 pt-1 space-y-3">
                          {record.pain_scale != null && (
                            <div className="flex items-center gap-2">
                              <Badge variant="secondary" className="text-xs">
                                EVA {record.pain_scale}/10
                              </Badge>
                            </div>
                          )}

                          {obsText && (
                            <div className="space-y-1">
                              <p className="text-xs font-medium text-amber-600">
                                Observação clínica
                              </p>
                              <div
                                className="text-xs text-muted-foreground bg-muted/50 p-2 rounded prose dark:prose-invert prose-sm max-w-none"
                                // O backend já sanitiza HTML; o TipTap só emite tags seguras.
                                dangerouslySetInnerHTML={{ __html: record.observacao || "" }}
                              />
                            </div>
                          )}

                          {record.procedures && record.procedures.length > 0 && (
                            <div className="space-y-1">
                              <p className="text-xs font-medium text-emerald-600">
                                Procedimentos ({record.procedures.length})
                              </p>
                              <ul className="text-xs text-muted-foreground bg-muted/50 p-2 rounded list-disc pl-4">
                                {record.procedures.map((p) => (
                                  <li key={p.id}>
                                    {p.name}
                                    {p.notes ? ` — ${p.notes}` : ""}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {record.exercises && record.exercises.length > 0 && (
                            <div className="space-y-1">
                              <p className="text-xs font-medium text-emerald-600">
                                Exercícios ({record.exercises.length})
                              </p>
                              <ul className="text-xs text-muted-foreground bg-muted/50 p-2 rounded list-disc pl-4">
                                {record.exercises.map((e) => (
                                  <li key={e.id}>
                                    {e.name}
                                    {e.prescription ? ` — ${e.prescription}` : ""}
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {onReplicateConduct && (
                            <Button
                              size="sm"
                              variant="outline"
                              className="w-full h-8 text-xs"
                              onClick={(e) => {
                                e.stopPropagation();
                                onReplicateConduct({
                                  observacao: record.observacao,
                                  pain_scale: record.pain_scale,
                                  procedures: record.procedures,
                                  exercises: record.exercises,
                                  measurements: record.measurements,
                                  home_exercises: record.home_exercises,
                                });
                              }}
                            >
                              <Copy className="h-3 w-3 mr-2" />
                              Replicar Esta Evolução
                            </Button>
                          )}
                        </div>
                      </CollapsibleContent>
                    </div>
                  </Collapsible>
                );
              })}
            </div>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
};
