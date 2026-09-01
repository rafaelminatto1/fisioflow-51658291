import { Badge } from "@/components/ui/badge";
import { CheckCircle, Clock, XCircle, AlertCircle, Pause } from "lucide-react";
import type { RecipientStatus } from "@/types/whatsappCampaigns";

interface RecipientStatusBadgeProps {
  status: RecipientStatus;
  error?: string;
}

const STATUS_CONFIG: Record<string, { label: string; icon: React.ElementType; variant: "default" | "secondary" | "destructive" | "outline" }> = {
  pending: { label: "Pendente", icon: Clock, variant: "outline" },
  queued: { label: "Na fila", icon: Clock, variant: "secondary" },
  sent: { label: "Enviado", icon: CheckCircle, variant: "default" },
  delivered: { label: "Entregue", icon: CheckCircle, variant: "default" },
  read: { label: "Lido", icon: CheckCircle, variant: "default" },
  failed: { label: "Falhou", icon: XCircle, variant: "destructive" },
  skipped_opt_out: { label: "Opt-out LGPD", icon: Pause, variant: "secondary" },
};

export function RecipientStatusBadge({ status, error }: RecipientStatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  const Icon = config.icon;

  return (
    <Badge variant={config.variant} className="flex items-center gap-1">
      <Icon className="h-3 w-3" />
      {config.label}
      {error && <AlertCircle className="h-3 w-3" />}
    </Badge>
  );
}
