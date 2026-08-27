import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { UserCog } from "lucide-react";
import {
  useTherapists,
  formatTherapistLabel,
  THERAPIST_SELECT_NONE,
  THERAPIST_PLACEHOLDER,
} from "@/hooks/useTherapists";

export interface ResponsibleTherapist {
  nome: string;
  registro: string;
}

/**
 * Quem assina o documento clínico.
 *
 * Existe porque relatório médico e guia de convênio fixavam o emissor a partir do
 * usuário logado, na criação, sem campo para corrigir depois: um estagiário (ou a
 * recepção) gerando o documento assinava com o próprio nome e o registro em
 * branco, permanentemente. O CREFITO é somente leitura — vem do cadastro do
 * profissional, para não divergir do registro real no conselho.
 *
 * Profissionais desligados aparecem na lista mas não podem ser escolhidos: é o
 * que permite exibir quem assinou um documento antigo sem oferecê-lo para um novo.
 */
export function ResponsibleTherapistSelect({
  value,
  onChange,
  title = "Fisioterapeuta Responsável",
  description = "Quem assina o relatório",
}: {
  value: Partial<ResponsibleTherapist> | undefined;
  onChange: (next: ResponsibleTherapist) => void;
  title?: string;
  description?: string;
}) {
  const { therapists } = useTherapists();

  const selectedId = value?.nome
    ? (therapists.find((t) => t.name === value.nome)?.id ?? "")
    : "";

  const handleChange = (therapistId: string) => {
    const therapist = therapists.find((t) => t.id === therapistId);
    onChange({ nome: therapist?.name ?? "", registro: therapist?.crefito ?? "" });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base flex items-center gap-2">
          <UserCog className="h-4 w-4" />
          {title}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-2">
            <Label>{description}</Label>
            <Select
              value={selectedId || THERAPIST_SELECT_NONE}
              onValueChange={(v) => handleChange(v === THERAPIST_SELECT_NONE ? "" : v)}
            >
              <SelectTrigger aria-label="Fisioterapeuta responsável pelo documento">
                <SelectValue placeholder={THERAPIST_PLACEHOLDER} />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={THERAPIST_SELECT_NONE}>{THERAPIST_PLACEHOLDER}</SelectItem>
                {therapists.map((t) => (
                  <SelectItem key={t.id} value={t.id} disabled={t.selectable === false}>
                    {formatTherapistLabel(t)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>CREFITO</Label>
            <Input
              value={value?.registro || ""}
              readOnly
              placeholder="Preenchido pelo cadastro do fisioterapeuta"
              className="bg-slate-50 text-slate-600"
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
