import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info, Users, FileText, Loader2 } from "lucide-react";
import type { WhatsAppTemplate } from "@/services/whatsappCampaignsApi";
import type { CampaignSourceType } from "@/types/whatsappCampaigns";
import { RecipientPreviewTable, type RecipientItem } from "./RecipientPreviewTable";
import { whatsappCampaignsApi } from "@/services/whatsappCampaignsApi";

interface Step4PreviewProps {
  campaignName: string;
  onNameChange: (name: string) => void;
  template?: WhatsAppTemplate;
  sourceType: CampaignSourceType;
  recipients?: RecipientItem[];
  onRecipientsChange?: (recipients: RecipientItem[]) => void;
  csvParsed?: {
    total_rows: number;
    valid_rows: number;
    skipped_rows: number;
    columns: string[];
    preview: Array<Record<string, string>>;
    errors: Array<{ row: number; message: string }>;
  };
  sourceConfig: Record<string, unknown>;
  rateLimit: number;
  batchSize: number;
  onRateLimitChange: (value: number) => void;
  onBatchSizeChange: (value: number) => void;
  campaignId?: string;
}

export function Step4Preview({
  campaignName,
  onNameChange,
  template,
  sourceType,
  recipients,
  onRecipientsChange,
  csvParsed,
  sourceConfig,
  rateLimit,
  batchSize,
  onRateLimitChange,
  onBatchSizeChange,
  campaignId,
}: Step4PreviewProps) {
  const [previewStats, setPreviewStats] = useState<{
    valid: number;
    total: number;
    estimatedCost: number;
    estimatedTimeMinutes: number;
    completionPercent: number;
    statusCounts: Record<string, number>;
  } | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  const recipientCount = recipients?.length ?? csvParsed?.valid_rows ?? 0;

  useEffect(() => {
    if (!campaignId) return;
    let mounted = true;
    setLoadingStats(true);
    whatsappCampaignsApi
      .getPreviewStats(campaignId)
      .then((data) => {
        if (mounted) setPreviewStats(data);
      })
      .catch(() => {
        // Fallback
      })
      .finally(() => {
        if (mounted) setLoadingStats(false);
      });
    return () => {
      mounted = false;
    };
  }, [campaignId]);

  const getSourceLabel = () => {
    switch (sourceType) {
      case "csv":
        return `CSV (${recipientCount} contatos)`;
      case "filtered":
        return "Filtros de pacientes";
      case "manual":
        return `Lista manual (${recipientCount} contatos)`;
      default:
        return sourceType;
    }
  };

  const validCount = previewStats?.valid ?? recipientCount;
  const estimatedCost = previewStats?.estimatedCost ?? validCount * 0.01;
  const estimatedTimeMinutes =
    previewStats?.estimatedTimeMinutes ?? Math.ceil(validCount / rateLimit / 60);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Campanha: {campaignName || "Sem nome"}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label>Nome da campanha</Label>
            <Input
              value={campaignName}
              onChange={(e) => onNameChange(e.target.value)}
              placeholder="Ex: Reativação Recovery Juventus"
            />
          </div>

          {template && (
            <div>
              <Label>Template Selecionado</Label>
              <div className="mt-2 p-3 border rounded-lg bg-muted/30">
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="h-4 w-4 text-blue-600" />
                  <span className="font-semibold">{template.name}</span>
                  <Badge variant="secondary" className="font-mono text-xs">
                    {template.template_key}
                  </Badge>
                  <Badge variant="outline" className="text-xs uppercase">
                    {template.category}
                  </Badge>
                </div>
                <p className="text-xs text-muted-foreground whitespace-pre-wrap">
                  {template.content}
                </p>
                {template.variables?.length ? (
                  <div className="flex flex-wrap gap-1 mt-2 pt-2 border-t">
                    <span className="text-[11px] text-muted-foreground mr-1">Variáveis:</span>
                    {template.variables.map((v) => (
                      <Badge key={v} variant="outline" className="text-[10px] font-mono">
                        &#123;&#123;{v}&#125;&#125;
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Lista e Tabela Interativa de Destinatários */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-base">
              <Users className="h-4 w-4 text-primary" />
              Destinatários &amp; Ações de Envio ({getSourceLabel()})
            </CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <RecipientPreviewTable
            recipients={recipients ?? []}
            template={template}
            onUpdateRecipients={onRecipientsChange}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Configurações de Disparo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label>Taxa de envio (msg/s)</Label>
              <Input
                type="number"
                min={1}
                max={200}
                value={rateLimit}
                onChange={(e) => onRateLimitChange(Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Padrão seguro: 80 msg/s
              </p>
            </div>
            <div>
              <Label>Tamanho do lote</Label>
              <Input
                type="number"
                min={1}
                max={1000}
                value={batchSize}
                onChange={(e) => onBatchSizeChange(Number(e.target.value))}
              />
              <p className="text-xs text-muted-foreground mt-1">
                Processadas por batch. Padrão: 50
              </p>
            </div>
          </div>

          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              <div className="space-y-1 text-xs">
                <p>
                  <strong>Destinatários:</strong> {validCount} contatos
                </p>
                <p>
                  <strong>Tempo estimado de disparo:</strong> ~{estimatedTimeMinutes} minuto(s)
                </p>
                <p>
                  <strong>Custo estimado:</strong> R$ {estimatedCost.toFixed(2)}
                </p>
              </div>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}
