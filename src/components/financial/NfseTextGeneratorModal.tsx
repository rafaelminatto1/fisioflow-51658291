import React, { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Copy, Check, FileText, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { generateNfseServiceText, type SessionItem } from "@/lib/nfse/nfseTextGenerator";

export interface NfseTextGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialPatient?: {
    fullName: string;
    cpf: string;
  };
  initialSessions?: SessionItem[];
}

export const NfseTextGeneratorModal: React.FC<NfseTextGeneratorModalProps> = ({
  isOpen,
  onClose,
  initialPatient = { fullName: "", cpf: "" },
  initialSessions = [],
}) => {
  const [patientName, setPatientName] = useState(initialPatient.fullName);
  const [patientCpf, setPatientCpf] = useState(initialPatient.cpf);
  const [procedureName, setProcedureName] = useState("Fisioterapia");
  const [includeLei12741, setIncludeLei12741] = useState(false);
  const [detailedMode, setDetailedMode] = useState(false);
  const [justification, setJustification] = useState("");
  const [copied, setCopied] = useState(false);

  // Clinic info defaults
  const [companyName, setCompanyName] = useState("Mooca Fisio Ltda");
  const [companyCnpj, setCompanyCnpj] = useState("00.000.000/0001-00");
  const [councilName, setCouncilName] = useState("CREFITO");
  const [professionalName, setProfessionalName] = useState("Fisioterapeuta Responsável");
  const [councilNumber, setCouncilNumber] = useState("000000");
  const [councilType, setCouncilType] = useState("F");
  const [councilUf, setCouncilUf] = useState("SP");
  const [phone, setPhone] = useState("11 90000-0000");

  const [sessions, setSessions] = useState<SessionItem[]>(
    initialSessions.length > 0
      ? initialSessions
      : [
          {
            date: new Date().toISOString().slice(0, 10),
            tussCode: "20103013",
            priceCents: 18000,
          },
        ],
  );

  const generatedText = generateNfseServiceText({
    patient: { fullName: patientName || "Nome do Paciente", cpf: patientCpf || "000.000.000-00" },
    procedureName: procedureName || "Fisioterapia",
    company: {
      legalName: companyName,
      cnpj: companyCnpj,
      councilName,
      responsibleProfessionalName: professionalName,
      councilNumber,
      councilType,
      councilUf,
      phone,
    },
    sessions,
    includeLei12741,
    detailedSingleSessionMode: detailedMode && sessions.length === 1,
    clinicalJustification: justification,
  });

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(generatedText);
      setCopied(true);
      toast.success("Texto da NFS-e copiado para a área de transferência!");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Não foi possível copiar o texto automaticamente.");
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-emerald-600" />
            <DialogTitle className="text-xl font-bold">Gerador de Texto para NFS-e</DialogTitle>
          </div>
          <DialogDescription>
            Gera o texto padronizado do serviço pronto para colar no sistema da contabilidade (Contabilizei).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2">
          {/* Dados do Paciente e Procedimento */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-semibold text-slate-700">Nome do Paciente</Label>
              <Input
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                placeholder="Ex: João da Silva"
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-700">CPF do Paciente</Label>
              <Input
                value={patientCpf}
                onChange={(e) => setPatientCpf(e.target.value)}
                placeholder="000.000.000-00"
                className="mt-1"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <Label className="text-xs font-semibold text-slate-700">Nome do Procedimento</Label>
              <Input
                value={procedureName}
                onChange={(e) => setProcedureName(e.target.value)}
                placeholder="Ex: RPG, Fisioterapia Musculoesquelética"
                className="mt-1"
              />
            </div>
            <div>
              <Label className="text-xs font-semibold text-slate-700">Total de Sessões</Label>
              <div className="text-sm font-medium mt-2 text-slate-800">
                {sessions.length} sessão(ões) realizada(s)
              </div>
            </div>
          </div>

          {/* Opções extras */}
          <div className="flex flex-col gap-2 pt-2 border-t border-slate-100">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="includeLei"
                checked={includeLei12741}
                onCheckedChange={(checked) => setIncludeLei12741(Boolean(checked))}
              />
              <Label htmlFor="includeLei" className="text-xs text-slate-600 cursor-pointer">
                Incluir linha de tributos da Lei 12.741/2012 (Desligado por padrão — o sistema contábil adiciona)
              </Label>
            </div>
          </div>

          {/* Pré-visualização do texto gerado */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                Texto Formatado para Cópia
              </Label>
              <Button
                size="sm"
                variant={copied ? "default" : "outline"}
                className={copied ? "bg-emerald-600 hover:bg-emerald-700" : ""}
                onClick={handleCopy}
              >
                {copied ? <Check className="w-4 h-4 mr-1" /> : <Copy className="w-4 h-4 mr-1" />}
                {copied ? "Copiado!" : "Copiar Texto"}
              </Button>
            </div>
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-lg text-xs leading-relaxed text-slate-800 font-mono select-all">
              {generatedText}
            </div>
          </div>
        </div>

        <DialogFooter className="flex justify-end gap-2 pt-2">
          <Button variant="outline" onClick={onClose}>
            Fechar
          </Button>
          <Button onClick={handleCopy} className="bg-emerald-600 hover:bg-emerald-700 text-white">
            <Copy className="w-4 h-4 mr-1.5" />
            Copiar e Concluir
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
