import { Progress } from "@/components/ui/progress";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, Loader2, Pause, Send } from "lucide-react";
import type { CampaignStatus } from "@/types/whatsappCampaigns";

interface CampaignProgressBarProps {
  status: CampaignStatus;
  total: number;
  sent: number;
  failed: number;
  pending: number;
}

export function CampaignProgressBar({ status, total, sent, failed, pending }: CampaignProgressBarProps) {
  const processed = sent + failed;
  const progress = total > 0 ? (processed / total) * 100 : 0;

  const getStatusConfig = (s: CampaignStatus) => {
    switch (s) {
      case "completed":
        return { icon: CheckCircle, color: "text-green-600", label: "Concluída" };
      case "processing":
        return { icon: Loader2, color: "text-blue-600", label: "Processando", animate: true };
      case "paused":
        return { icon: Pause, color: "text-yellow-600", label: "Pausada" };
      case "queued":
        return { icon: Clock, color: "text-gray-600", label: "Na fila" };
      case "failed":
        return { icon: AlertCircle, color: "text-red-600", label: "Falhou" };
      case "cancelled":
        return { icon: Pause, color: "text-gray-400", label: "Cancelada" };
      default:
        return { icon: Send, color: "text-gray-600", label: "Rascunho" };
    }
  };

  const config = getStatusConfig(status);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <config.icon className={`h-4 w-4 ${config.color} ${config.animate ? "animate-spin" : ""}`} />
          <Badge variant="outline">{config.label}</Badge>
        </div>
        <div className="flex gap-4 text-sm">
          <span className="text-muted-foreground">Total: {total}</span>
          <span className="text-green-600">Enviados: {sent}</span>
          <span className="text-red-600">Falhas: {failed}</span>
          <span className="text-yellow-600">Pendentes: {pending}</span>
        </div>
      </div>

      <Progress value={progress} className="h-3" />

      <div className="text-xs text-muted-foreground text-right">
        {Math.round(progress)}% concluído
      </div>
    </div>
  );
}
