import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { GraduationCap } from "lucide-react";
import { useInternProductivity } from "@/hooks/analytics/useInternProductivity";

/**
 * Carga horária e produtividade dos estagiários.
 *
 * Interno de gestão: mede quem executou. Não confundir com relatório de paciente
 * ou de médico, onde o estagiário nunca aparece — lá consta o fisioterapeuta
 * responsável, que é quem assina.
 *
 * A contagem vem de `sessions.intern_id` (evolução registrada), não da agenda:
 * designar não é atender.
 */
export function InternProductivitySection({ from, to }: { from?: string; to?: string }) {
  const { data, isLoading, isError } = useInternProductivity({ from, to });
  const interns = data?.data ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl flex items-center gap-2">
          <GraduationCap className="h-6 w-6 text-blue-500" />
          Estagiários
        </CardTitle>
        <CardDescription>
          Carga horária e atendimentos executados no período. Uso interno — o estagiário não
          aparece em relatório de paciente nem de médico.
        </CardDescription>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
        ) : isError ? (
          <div className="text-center py-8 text-muted-foreground">
            Não foi possível carregar a produtividade dos estagiários.
          </div>
        ) : interns.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            Nenhum atendimento executado por estagiário no período.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th className="py-2 px-2 font-medium">Estagiário</th>
                  <th className="py-2 px-2 font-medium text-center">Atendimentos</th>
                  <th className="py-2 px-2 font-medium text-center">Pacientes</th>
                  <th className="py-2 px-2 font-medium text-center">Horas</th>
                </tr>
              </thead>
              <tbody>
                {interns.map((i) => (
                  <tr key={i.internId} className="border-b last:border-0">
                    <td className="py-3 px-2 font-medium">
                      {i.internName}
                      {!i.isActive && (
                        <Badge variant="outline" className="ml-2 text-[10px]">
                          inativo
                        </Badge>
                      )}
                    </td>
                    <td className="py-3 px-2 text-center tabular-nums">{i.sessions}</td>
                    <td className="py-3 px-2 text-center tabular-nums">{i.patients}</td>
                    <td className="py-3 px-2 text-center tabular-nums font-semibold">
                      {i.hours.toLocaleString("pt-BR", { minimumFractionDigits: 1 })} h
                    </td>
                  </tr>
                ))}
              </tbody>
              {data?.totals && interns.length > 1 && (
                <tfoot>
                  <tr className="border-t font-semibold">
                    <td className="py-3 px-2">Total</td>
                    <td className="py-3 px-2 text-center tabular-nums">{data.totals.sessions}</td>
                    <td className="py-3 px-2 text-center text-muted-foreground">—</td>
                    <td className="py-3 px-2 text-center tabular-nums">
                      {data.totals.hours.toLocaleString("pt-BR", { minimumFractionDigits: 1 })} h
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
