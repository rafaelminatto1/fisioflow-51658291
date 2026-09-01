import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { FileUp, List, Filter } from "lucide-react";
import type { CampaignSourceType } from "@/types/whatsappCampaigns";

interface Step2AudienceSourceProps {
  sourceType: CampaignSourceType;
  sourceConfig: Record<string, unknown>;
  onSelect: (type: CampaignSourceType, config: Record<string, unknown>) => void;
}

export function Step2AudienceSource({ sourceType, onSelect }: Step2AudienceSourceProps) {
  const sources = [
    {
      value: "csv",
      title: "Lista CSV",
      description: "Faça upload de uma planilha com telefones",
      icon: FileUp,
    },
    {
      value: "filtered",
      title: "Filtros de Pacientes",
      description: "Segmente usando filtros de pacientes",
      icon: Filter,
    },
    {
      value: "manual",
      title: "Lista Manual",
      description: "Digite telefones manualmente",
      icon: List,
    },
  ] as const;

  return (
    <div className="space-y-4">
      <Tabs value={sourceType} onValueChange={(v) => onSelect(v as CampaignSourceType, {})}>
        <TabsList className="grid w-full grid-cols-3">
          {sources.map((s) => (
            <TabsTrigger key={s.value} value={s.value} className="flex flex-col gap-2 py-4">
              <s.icon className="h-6 w-6" />
              <span className="font-medium">{s.title}</span>
            </TabsTrigger>
          ))}
        </TabsList>

        {sources.map((s) => (
          <TabsContent key={s.value} value={s.value}>
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <s.icon className="h-5 w-5" />
                  {s.title}
                </CardTitle>
                <CardDescription>{s.description}</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">
                  {s.value === "csv" &&
                    "Carregue um arquivo CSV com colunas de telefone e variáveis do template. Você poderá revisar os dados antes de enviar."}
                  {s.value === "filtered" &&
                    "Filtre pacientes por data de nascimento, últimas consultas, status, e mais. Use filtros combinados."}
                  {s.value === "manual" &&
                    "Digite números de WhatsApp manualmente, separados por vírgula ou nova linha."}
                </p>
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
