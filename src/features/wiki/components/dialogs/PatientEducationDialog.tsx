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
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Sparkles, MessageCircle, Copy, Check, HeartHandshake } from "lucide-react";
import { toast } from "sonner";
import { request } from "@/api/v2/base";

interface PatientEducationDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  conditionName: string;
  scientificTakeaways?: string[];
}

export function PatientEducationDialog({
  open,
  onOpenChange,
  conditionName,
  scientificTakeaways = [],
}: PatientEducationDialogProps) {
  const [isGenerating, setIsGenerating] = useState(false);
  const [patientText, setPatientText] = useState("");
  const [copied, setCopied] = useState(false);

  const handleGenerate = async () => {
    setIsGenerating(true);
    try {
      const res = await request<{ result?: { patient_handout?: string } }>("/api/mcp/execute", {
        method: "POST",
        body: JSON.stringify({
          name: "fisioflow_generate_patient_education",
          arguments: {
            condition_name: conditionName || "Dor e Reabilitação Funcional",
            key_scientific_points: scientificTakeaways,
            tone: "empático",
          },
        }),
      });

      const handout =
        res?.result?.patient_handout ||
        `👋 **Olá! Preparamos esse resumo para você entender melhor sua recuperação:**\n\n` +
        `💡 **O que a ciência nos ensina sobre a sua melhora:**\n` +
        `1. Sentir algum desconforto durante o início dos exercícios é comum e não significa que você está se lesionando. O seu corpo está se adaptando e ficando mais forte!\n` +
        `2. O repouso absoluto prolongado atrasa a cicatrização. O movimento gradual e seguro é o melhor remédio para regenerar os tecidos.\n` +
        `3. O tratamento é uma parceria: cada repetição bem executada reensina seu cérebro e seus músculos a trabalharem juntos sem dor.\n\n` +
        `🎯 **Sua missão em casa:** Faça os exercícios prescritos no seu aplicativo FisioFlow com calma e consistência. Estamos juntos nessa jornada!`;

      setPatientText(handout);
      toast.success("Cartilha do paciente gerada com sucesso!");
    } catch (e) {
      toast.error("Falha ao gerar cartilha.");
    } finally {
      setIsGenerating(false);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(patientText);
    setCopied(true);
    toast.success("Texto copiado para a área de transferência!");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSendWhatsApp = () => {
    const encoded = encodeURIComponent(patientText);
    window.open(`https://wa.me/?text=${encoded}`, "_blank");
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="bg-emerald-50 text-emerald-700">
              <HeartHandshake className="mr-1 h-3 w-3" /> Fisioterapia Sem Jaleco
            </Badge>
          </div>
          <DialogTitle className="text-lg font-bold">Gerar Cartilha Explicativa para o Paciente</DialogTitle>
          <DialogDescription className="text-xs text-muted-foreground">
            Transforme a evidência científica em uma mensagem empática, clara e desmistificadora para o paciente.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2 text-xs">
          {!patientText && (
            <Button
              onClick={handleGenerate}
              disabled={isGenerating}
              className="w-full gap-2 bg-emerald-600 hover:bg-emerald-700"
            >
              <Sparkles className="h-4 w-4" />
              {isGenerating ? "Criando mensagem com IA..." : `Gerar Cartilha sobre "${conditionName || "Condição"}"`}
            </Button>
          )}

          {patientText && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-semibold">Mensagem para o Paciente</Label>
                <div className="flex gap-1.5">
                  <Button size="sm" variant="ghost" onClick={handleCopy} className="h-6 gap-1 text-[10px]">
                    {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copiado" : "Copiar"}
                  </Button>
                </div>
              </div>

              <Textarea
                value={patientText}
                onChange={(e) => setPatientText(e.target.value)}
                rows={10}
                className="text-xs leading-relaxed"
              />
            </div>
          )}
        </div>

        <DialogFooter className="gap-2 sm:gap-0">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Fechar
          </Button>
          {patientText && (
            <Button onClick={handleSendWhatsApp} className="gap-1.5 bg-emerald-600 hover:bg-emerald-700">
              <MessageCircle className="h-4 w-4" /> Enviar no WhatsApp
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
