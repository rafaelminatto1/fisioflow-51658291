import { useQuery } from "@tanstack/react-query";
import { sessionsApi } from "@/api/v2/clinical";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { BrainCircuit, AlertTriangle, Lightbulb, CheckCircle } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface WikiGuardianAlertsProps {
  sessionId?: string | null;
}

export function WikiGuardianAlerts({ sessionId }: WikiGuardianAlertsProps) {
  const { data, isLoading } = useQuery({
    queryKey: ["session-insights", sessionId],
    queryFn: () => sessionsApi.getInsights(sessionId!).then((res) => res.data),
    enabled: !!sessionId,
    refetchInterval: (data: any) => (data && data.length > 0 ? false : 5000),
  });

  if (!sessionId || isLoading || !data || data.length === 0) {
    return null;
  }

  const getIcon = (type: string) => {
    switch (type) {
      case "warning":
        return <AlertTriangle className="h-4 w-4 text-orange-500" />;
      case "suggestion":
        return <Lightbulb className="h-4 w-4 text-amber-500" />;
      case "praise":
        return <CheckCircle className="h-4 w-4 text-emerald-500" />;
      default:
        return <BrainCircuit className="h-4 w-4 text-cyan-500" />;
    }
  };

  return (
    <div className="space-y-3 mt-4 w-full">
      <div className="flex items-center gap-2 mb-2">
        <BrainCircuit className="h-5 w-5 text-indigo-500" />
        <h3 className="font-semibold text-sm text-slate-700">Auditoria Wiki-Guardião</h3>
        <Badge variant="outline" className="text-xs text-indigo-600 bg-indigo-50">IA Clínica</Badge>
      </div>

      {data.map((insight: any) => (
        <Alert key={insight.id} variant={insight.type === "warning" ? "destructive" : "default"} className={insight.type === "praise" ? "border-emerald-200 bg-emerald-50" : insight.type === "suggestion" ? "border-amber-200 bg-amber-50" : ""}>
          <div className="flex items-start gap-3">
            {getIcon(insight.type)}
            <div>
              <AlertTitle className="text-sm font-semibold flex items-center gap-2">
                {insight.type === "warning" ? "Atenção" : insight.type === "suggestion" ? "Sugestão" : "Muito Bem!"}
              </AlertTitle>
              <AlertDescription className="text-xs text-slate-600 mt-1">
                {insight.message}
                {insight.referenceTitle && (
                  <span className="block mt-2 text-indigo-600 font-medium">
                    Referência: {insight.referenceTitle}
                  </span>
                )}
              </AlertDescription>
            </div>
          </div>
        </Alert>
      ))}
    </div>
  );
}
