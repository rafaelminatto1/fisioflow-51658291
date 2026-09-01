import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCircle, AlertTriangle, Loader2, Pause } from "lucide-react";

interface Recipient {
  phone_e164: string;
  variables: Record<string, unknown>;
  patient_id?: string;
}

interface Step5ConfirmProps {
  campaignName: string;
  template?: { name: string; template_key?: string; content?: string };
  sourceType: string;
  recipients?: Recipient[];
  csvParsed?: { valid_rows: number; skipped_rows: number };
  onConfirm: () => void;
  loading?: boolean;
}

export function Step5Confirm({
  campaignName,
  template,
  sourceType,
  recipients,
  csvParsed,
  onConfirm,
  loading,
}: Step5ConfirmProps) {
  const recipientCount = recipients?.length ?? csvParsed?.valid_rows ?? 0;
  const isValid = campaignName.trim().length > 0 && recipientCount > 0;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Confirmação Final</CardTitle>
          <CardContent>
            <p className="text-sm text-muted-foreground">Revise os dados antes de criar a campanha.</p>
          </CardContent>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-3">
            <div className="flex justify-between">
              <span className="text-muted-foreground">Nome:</span>
              <span className="font-medium">{campaignName || "Sem nome"}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-muted-foreground">Template:</span>
              <span className="font-medium">
                {template ? (template.name ?? template.template_key ?? "Não selecionado") : "Nenhum"}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-muted-foreground">Origem:</span>
              <Badge variant="secondary">
                {sourceType === "csv" && `CSV (${csvParsed?.valid_rows ?? 0} destino(s))`}
                {sourceType === "filtered" && "Filtros de pacientes"}
                {sourceType === "manual" && `Lista manual (${recipients?.length ?? 0} destino(s))`}
                {!sourceType && "Nenhuma"}
              </Badge>
            </div>

            <div className="flex justify-between">
              <span className="text-muted-foreground">Total de destinatários:</span>
              <span className="font-bold text-lg">{recipientCount}</span>
            </div>
          </div>

          <div className="border-t pt-4 space-y-3">
            <div className="flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-green-600 mt-0.5" />
              <div>
                <p className="font-medium">Pronto para envio</p>
                <p className="text-sm text-muted-foreground">
                  A campanha será criada e o envio iniciará automaticamente conforme a taxa configurada.
                  Pacientes com status "negado" no LGPD serão automaticamente excluídos.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <AlertTriangle className="h-5 w-5 text-yellow-600 mt-0.5" />
              <div>
                <p className="font-medium">Atenção LGPD</p>
                <p className="text-sm text-muted-foreground">
                  Todos os destinatários serão verificados quanto ao consentimento antes do envio.
                  Os que não consentiram serão marcados como "opt-out" e não receberão a mensagem.
                </p>
              </div>
            </div>
          </div>

          {!isValid && (
            <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-3">
              <p className="text-sm text-yellow-800">
                Preencha o nome da campanha e adicione pelo menos um destinatário para continuar.
              </p>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="flex justify-end gap-3">
        <Button
          variant="outline"
          onClick={() => window.history.back()}
          disabled={loading}
        >
          Voltar
        </Button>
        <Button
          onClick={onConfirm}
          disabled={!isValid || loading}
          className="min-w-[140px]"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Criando...
            </>
          ) : (
            <>
              <Pause className="h-4 w-4 mr-2" />
              Criar Campanha
            </>
          )}
        </Button>
      </div>
    </div>
  );
}
