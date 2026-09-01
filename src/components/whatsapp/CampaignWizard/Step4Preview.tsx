import { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Info, Users, FileText, Loader2 } from "lucide-react";
import type { WhatsAppTemplate } from "@/services/whatsappCampaignsApi";
import type { CampaignSourceType } from "@/types/whatsappCampaigns";
import { RecipientPreviewTable } from "./RecipientPreviewTable";
import { whatsappCampaignsApi } from "@/services/whatsappCampaignsApi";

interface Recipient {
  phone_e164: string;
  variables: Record<string, unknown>;
  patient_id?: string;
}

interface Step4PreviewProps {
  campaignName: string;
  onNameChange: (name: string) => void;
  template?: WhatsAppTemplate;
  sourceType: CampaignSourceType;
  recipients?: Recipient[];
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
  /** ID da campanha para buscar stats de preview */
  campaignId?: string;
}

export function Step4Preview({
  campaignName,
  onNameChange,
  template,
  sourceType,
  recipients,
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

  // Otimização C: Buscar stats de preview via endpoint otimizado
  useEffect(() => {
    if (!campaignId) return;
    let mounted = true;
    setLoadingStats(true);
    whatsappCampaignsApi.getPreviewStats(campaignId)
      .then((data) => {
        if (mounted) setPreviewStats(data);
      })
      .catch(() => {
        // Fallback silencioso para cálculo local
      })
      .finally(() => {
        if (mounted) setLoadingStats(false);
      });
    return () => { mounted = false; };
  }, [campaignId]);

  const getSourceLabel = () => {
    switch (sourceType) {
      case "csv":
        return `CSV (${csvParsed?.valid_rows ?? 0} destino(s))`;
      case "filtered":
        return "Filtros de pacientes";
      case "manual":
        return `Lista manual (${recipients?.length ?? 0} destino(s))`;
      default:
        return sourceType;
    }
  };

  // Usar stats do endpoint otimizado se disponível, senão calcular localmente
  const validCount = previewStats?.valid ?? recipientCount;
  const estimatedCost = previewStats?.estimatedCost ?? (validCount * 0.01);
  const estimatedTimeMinutes = previewStats?.estimatedTimeMinutes ?? Math.ceil(validCount / rateLimit / 60);
  const estimatedTimeSec = (previewStats?.estimatedTimeMinutes ?? Math.ceil(validCount / rateLimit / 60)) * 60;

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
              placeholder="Ex: Lembrete de Consulta"
            />
          </div>

          {template && (
            <div>
              <Label>Template</Label>
              <div className="mt-2 p-3 border rounded bg-muted/50">
                <div className="flex items-center gap-2 mb-2">
                  <FileText className="h-4 w-4 text-muted-foreground" />
                  <span className="font-medium">{template.name}</span>
                  <Badge variant="secondary">{template.template_key}</Badge>
                </div>
                <p className="text-sm text-muted-foreground">{template.content}</p>
                {template.variables?.length ? (
                  <div className="flex flex-wrap gap-1 mt-2">
                    {template.variables.map((v) => (
                      <Badge key={v} variant="outline" className="text-xs">
                        {v}
                      </Badge>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Origem dos Destinatários</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            <Users className="h-4 w-4 text-muted-foreground" />
            <span>{getSourceLabel()}</span>
          </div>

          {sourceType === "csv" && csvParsed && (
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-2xl font-bold">{csvParsed.total_rows}</p>
                <p className="text-xs text-muted-foreground">Total de linhas</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-green-600">{csvParsed.valid_rows}</p>
                <p className="text-xs text-muted-foreground">Válidas</p>
              </div>
              <div className="text-center">
                <p className="text-2xl font-bold text-yellow-600">{csvParsed.skipped_rows}</p>
                <p className="text-xs text-muted-foreground">Puladas</p>
              </div>
            </div>
          )}

          {recipients && recipients.length > 0 && sourceType !== "csv" && (
            <RecipientPreviewTable recipients={recipients} />
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Configurações de Envio</CardTitle>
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
                Máximo: 1000 msg/s. Padrão sugerido: 80 msg/s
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
                Mensagens processadas por batch. Padrão: 50
              </p>
            </div>
          </div>

          <Alert>
            <Info className="h-4 w-4" />
            <AlertDescription>
              <div className="space-y-1">
                <p>
                  <strong>Destino:</strong> {validCount} contatos válidos {previewStats && `(${previewStats.completionPercent}% válidos)`}
                </p>
                <p>
                  <strong>Tempo estimado:</strong> ~{estimatedTimeMinutes} minuto(s)
                </p>
                <p>
                  <strong>Custo estimado:</strong> R$ {estimatedCost.toFixed(2)} (R$ 0,01 por mensagem*)
                </p>
                <p className="text-xs">* Valor baseado no preço padrão. Confirme no painel de cobrança.</p>
                {loadingStats && <p className="text-xs text-blue-600 flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> Atualizando estimativas...</p>}
              </div>
            </AlertDescription>
          </Alert>
        </CardContent>
      </Card>
    </div>
  );
}
