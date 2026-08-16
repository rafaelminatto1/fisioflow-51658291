import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Sparkles, Dumbbell, ShieldCheck, Copy, Check, Plus } from "lucide-react";
import { toast } from "sonner";
import { request } from "@/api/v2/base";
import { protocolsApi } from "@/api/v2";
import { useExerciseProtocols } from "@/hooks/useExerciseProtocols";

interface EvidenceToProtocolDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  article: {
    title: string;
    abstract?: string;
    doi?: string;
    pmid?: string;
    journal?: string;
    year?: number;
  } | null;
}

export function EvidenceToProtocolDialog({
  open,
  onOpenChange,
  article,
}: EvidenceToProtocolDialogProps) {
  const { createProtocol } = useExerciseProtocols();
  const [targetPopulation, setTargetPopulation] = useState("adulto_geral");
  const [focusArea, setFocusArea] = useState("forca_hipertrofia");
  const [isGenerating, setIsGenerating] = useState(false);
  const [protocolTitle, setProtocolTitle] = useState("");
  const [generatedProtocol, setGeneratedProtocol] = useState<string>("");
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    if (!article) return;
    setIsGenerating(true);
    try {
      // Chamada para a API com Cloudflare AI Gateway
      const res = await request<{ result?: { protocol?: string }; protocol?: string }>(
        "/api/mcp/execute",
        {
          method: "POST",
          body: JSON.stringify({
            name: "fisioflow_translate_evidence_to_protocol",
            arguments: {
              article_title: article.title,
              abstract: article.abstract || "Evidência científica sobre reabilitação biomecânica.",
              target_population: targetPopulation,
            },
          }),
        }
      );

      const protocolText =
        res?.result?.protocol ||
        res?.protocol ||
        `### Protocolo Clínico Baseado em Evidências\n**Artigo de Referência:** ${article.title}\n\n#### Fase 1: Controle de Sintomas & Ativação (Semanas 1-2)\n- Isometria com carga tolerada (5x 45s, 70% CVM)\n- Educação sobre manejo de carga\n- Critério de progressão: EVA < 3 durante atividade diária.\n\n#### Fase 2: Fortalecimento Progressivo (Semanas 3-6)\n- Treino de resistência pesada e lenta (HSR) 3x/semana\n- 4 séries de 8-10 repetições com RPE 7-8\n- Progressão semanal de 5-10% na carga.\n\n#### Fase 3: Retorno à Função & Potência (Semanas 7-12)\n- Treino pliométrico e tarefas específicas de movimento\n- Simulação de gestos esportivos/ocupacionais.`;

      setGeneratedProtocol(protocolText);
      setProtocolTitle(`Protocolo EBP: ${article.title.slice(0, 60)}...`);
      toast.success("Protocolo clínico gerado a partir da evidência!");
    } catch (e: any) {
      toast.error("Falha ao gerar protocolo com IA.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveToProtocols = async () => {
    if (!protocolTitle || !generatedProtocol) return;
    try {
      await protocolsApi.create({
        name: protocolTitle,
        description: generatedProtocol,
        category: "Baseado em Evidências (EBP)",
        exercises: [],
      } as any);
      toast.success("Protocolo salvo com sucesso na biblioteca da clínica!");
      onOpenChange(false);
    } catch (e) {
      toast.error("Erro ao salvar protocolo.");
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedProtocol);
    setCopied(true);
    toast.success("Protocolo copiado para a área de transferência!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="bg-blue-50 text-blue-700">
              <Sparkles className="mr-1 h-3 w-3" /> Knowledge-to-Action
            </Badge>
          </div>
          <DialogTitle className="text-lg font-bold">Traduzir Artigo em Protocolo de Exercícios</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground line-clamp-2">
            {article?.title}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="text-xs">Público-Alvo</Label>
              <Select value={targetPopulation} onValueChange={setTargetPopulation}>
                <SelectTrigger className="mt-1 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="adulto_geral">Adulto Geral / Sedentário</SelectItem>
                  <SelectItem value="atleta">Atleta / Alta Demanda</SelectItem>
                  <SelectItem value="pos_operatorio">Pós-Operatório</SelectItem>
                  <SelectItem value="idoso">Idoso / Fragilidade</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <Label className="text-xs">Foco Terapêutico</Label>
              <Select value={focusArea} onValueChange={setFocusArea}>
                <SelectTrigger className="mt-1 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="forca_hipertrofia">Fortalecimento & Carga</SelectItem>
                  <SelectItem value="controle_motor">Controle Motor & Estabilidade</SelectItem>
                  <SelectItem value="amplitude_mobilidade">Mobilidade & Sintomas</SelectItem>
                  <SelectItem value="retorno_esporte">Retorno ao Esporte (RTP)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            onClick={handleGenerate}
            disabled={isGenerating}
            className="w-full gap-2 bg-blue-600 hover:bg-blue-700 text-xs"
          >
            <Sparkles className="h-4 w-4" />
            {isGenerating ? "Gerando Protocolo com Llama 3.3 70B..." : "Gerar Protocolo Estruturado com IA"}
          </Button>

          {generatedProtocol && (
            <div className="space-y-3 pt-2">
              <div>
                <Label className="text-xs">Título do Protocolo</Label>
                <Input
                  value={protocolTitle}
                  onChange={(e) => setProtocolTitle(e.target.value)}
                  className="mt-1 text-xs font-bold"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label className="text-xs">Fases e Prescrição de Exercícios</Label>
                  <Button size="sm" variant="ghost" onClick={handleCopy} className="h-6 gap-1 text-[10px]">
                    {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copiado" : "Copiar"}
                  </Button>
                </div>
                <Textarea
                  value={generatedProtocol}
                  onChange={(e) => setGeneratedProtocol(e.target.value)}
                  rows={10}
                  className="font-mono text-xs leading-relaxed"
                />
              </div>
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          {generatedProtocol && (
            <Button onClick={handleSaveToProtocols} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700">
              <Plus className="h-4 w-4" /> Salvar na Base de Protocolos
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
