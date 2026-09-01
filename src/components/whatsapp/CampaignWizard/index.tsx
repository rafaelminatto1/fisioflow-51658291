import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, Check, ArrowLeft, Send, Pause, Square } from "lucide-react";
import {
  PageLayout,
  PageContainer,
  PageHeader,
} from "@/components/layout/PageLayout";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/use-toast";
import {
  whatsappCampaignsApi,
  type WhatsAppCampaign,
  type WhatsAppTemplate,
  type CreateCampaignRequest,
} from "@/services/whatsappCampaignsApi";
import { Step1TemplateSelector } from "./Step1TemplateSelector";
import { Step2AudienceSource } from "./Step2AudienceSource";
import { Step3CsvUpload } from "./Step3CsvUpload";
import { Step3FilterBuilder } from "./Step3FilterBuilder";
import { Step3ManualList } from "./Step3ManualList";
import { Step4Preview } from "./Step4Preview";
import { Step5Confirm } from "./Step5Confirm";

const STEPS = [
  { id: 1, title: "Template", desc: "Selecione o template" },
  { id: 2, title: "Destinatários", desc: "Como enviar?" },
  { id: 3, title: "Visualizar", desc: "Confirme os dados" },
  { id: 4, title: "Enviar", desc: "Pronto para envio" },
] as const;

export interface WizardData {
  name: string;
  description: string;
  template_key: string;
  template_variables: Record<string, unknown>;
  source_type: "csv" | "filtered" | "manual";
  source_config: Record<string, unknown>;
  rate_limit_per_second: number;
  batch_size: number;
  scheduled_at?: string;
  recipients?: Array<{ phone_e164: string; variables: Record<string, unknown>; patient_id?: string }>;
  csvParsed?: {
    total_rows: number;
    valid_rows: number;
    skipped_rows: number;
    columns: string[];
    preview: Array<Record<string, string>>;
    errors: Array<{ row: number; message: string }>;
  };
}

interface CampaignWizardProps {
  editCampaign?: WhatsAppCampaign;
}

export function CampaignWizard({ editCampaign }: CampaignWizardProps) {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [step, setStep] = useState(editCampaign ? 3 : 1);
  const [loading, setLoading] = useState(false);
  const [templates, setTemplates] = useState<WhatsAppTemplate[]>([]);
  const [data, setData] = useState<WizardData>(() => ({
    name: editCampaign?.name ?? "",
    description: editCampaign?.description ?? "",
    template_key: editCampaign?.template_key ?? "",
    template_variables: editCampaign?.template_variables ?? {},
    source_type: editCampaign?.source_type ?? "csv",
    source_config: editCampaign?.source_config ?? {},
    rate_limit_per_second: editCampaign?.rate_limit_per_second ?? 80,
    batch_size: editCampaign?.batch_size ?? 50,
    scheduled_at: editCampaign?.scheduled_at ?? undefined,
  }));

  const progress = ((step - 1) / (STEPS.length - 1)) * 100;

  const loadTemplates = useCallback(async () => {
    try {
      const [local, live] = await Promise.allSettled([
        whatsappCampaignsApi.getTemplates(),
        whatsappCampaignsApi.getLiveTemplates(),
      ]);

      let all: WhatsAppTemplate[] = [];
      if (local.status === "fulfilled") all = [...local.value];
      if (live.status === "fulfilled") all = [...all, ...live.value];

      const approved = all.filter(
        (t) => t.status.toUpperCase() === "ACTIVE" || t.status.toUpperCase() === "APPROVED",
      );
      setTemplates(approved.length > 0 ? approved : all);
    } catch (err) {
      console.error("Failed to load templates:", err);
      toast({ title: "Erro ao carregar templates", variant: "destructive" });
    }
  }, [toast]);

  useEffect(() => {
    loadTemplates();
  }, [loadTemplates]);

  const handleCreate = async () => {
    if (!data.name || !data.template_key || !data.source_type) {
      toast({
        title: "Dados incompletos",
        description: "Preencha todos os campos obrigatórios",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const request: CreateCampaignRequest = {
        name: data.name,
        description: data.description,
        template_key: data.template_key,
        template_variables: data.template_variables,
        source_type: data.source_type,
        source_config: data.source_config,
        rate_limit_per_second: data.rate_limit_per_second,
        batch_size: data.batch_size,
        scheduled_at: data.scheduled_at,
      };

      const campaign = await whatsappCampaignsApi.create(request);
      toast({ title: "Campanha criada com sucesso!" });
      navigate(`/whatsapp/campaigns/${campaign.id}`);
    } catch (err) {
      console.error("Failed to create campaign:", err);
      toast({
        title: "Erro ao criar campanha",
        variant: "destructive",
      });
    } finally {
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep(step - 1);
    } else {
      navigate("/whatsapp/campaigns");
    }
  };

  const handleNext = () => {
    if (step < STEPS.length) {
      setStep(step + 1);
    }
  };

  const renderStep = () => {
    switch (step) {
      case 1:
        return (
          <Step1TemplateSelector
            templates={templates}
            selectedKey={data.template_key}
            selectedVars={data.template_variables}
            onSelect={(template_key, template_variables) =>
              setData((d) => ({ ...d, template_key, template_variables }))
            }
          />
        );
      case 2:
        return (
          <Step2AudienceSource
            sourceType={data.source_type}
            sourceConfig={data.source_config}
            onSelect={(source_type, source_config) =>
              setData((d) => ({ ...d, source_type, source_config }))
            }
          />
        );
      case 3:
        if (data.source_type === "csv") {
          return (
            <Step3CsvUpload
              csvParsed={data.csvParsed}
              recipients={data.recipients}
              onParsed={(csvParsed, recipients) =>
                setData((d) => ({ ...d, csvParsed, recipients }))
              }
              onError={(msg) => toast({ title: msg, variant: "destructive" })}
            />
          );
        }
        if (data.source_type === "filtered") {
          return (
            <Step3FilterBuilder
              config={data.source_config}
              onFiltersChange={(source_config) =>
                setData((d) => ({ ...d, source_config }))
              }
            />
          );
        }
        return (
          <Step3ManualList
            recipients={data.recipients ?? []}
            onChange={(recipients) =>
              setData((d) => ({ ...d, recipients }))
            }
          />
        );
      case 4:
        return (
          <Step4Preview
            campaignName={data.name}
            onNameChange={(name) => setData((d) => ({ ...d, name }))}
            template={templates.find((t) => t.template_key === data.template_key)}
            sourceType={data.source_type}
            recipients={data.recipients}
            onRecipientsChange={(recipients) => setData((d) => ({ ...d, recipients }))}
            csvParsed={data.csvParsed}
            sourceConfig={data.source_config}
            rateLimit={data.rate_limit_per_second}
            batchSize={data.batch_size}
            onRateLimitChange={(rate_limit_per_second) =>
              setData((d) => ({ ...d, rate_limit_per_second }))
            }
            onBatchSizeChange={(batch_size) =>
              setData((d) => ({ ...d, batch_size }))
            }
            campaignId={editCampaign?.id}
          />
        );
      default:
        return null;
    }
  };

  return (
    <PageLayout>
      <PageContainer>
        <PageHeader
          title={editCampaign ? "Editar Campanha" : "Nova Campanha WhatsApp"}
          subtitle="Envie mensagens template para grupos de pacientes"
          actions={
            <Button variant="outline" onClick={handleBack}>
              <ArrowLeft className="h-4 w-4 mr-2" />
              {step > 1 ? "Voltar" : "Cancelar"}
            </Button>
          }
        />

        <Card className="p-6">
          <div className="mb-6">
            <div className="flex items-center justify-between mb-2">
              <div>
                <h3 className="font-semibold">Passo {step} de {STEPS.length}</h3>
                <p className="text-sm text-muted-foreground">{STEPS[step - 1]?.desc}</p>
              </div>
              <Button
                variant={step === STEPS.length ? "default" : "outline"}
                onClick={handleNext}
                disabled={step >= STEPS.length}
                size="sm"
              >
                Próximo
              </Button>
            </div>
            <Progress value={progress} className="h-2" />
          </div>

          {renderStep()}

          {step === STEPS.length && (
            <div className="flex justify-end gap-3 mt-6 pt-6 border-t">
              <Button variant="outline" onClick={handleBack}>
                <ArrowLeft className="h-4 w-4 mr-2" />
                Voltar
              </Button>
              <Button onClick={handleCreate} disabled={loading}>
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Criando...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4 mr-2" />
                    Criar e Enviar
                  </>
                )}
              </Button>
            </div>
          )}
        </Card>
      </PageContainer>
    </PageLayout>
  );
}
