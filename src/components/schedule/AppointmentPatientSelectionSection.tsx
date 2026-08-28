import { useState } from "react";
import { Handshake } from "lucide-react";
import { useFormContext } from "react-hook-form";
import { PatientCombobox } from "@/components/ui/patient-combobox";
import type { Patient } from "@/types";
import type { AppointmentFormData } from "@/types/appointment";

interface AppointmentPatientSelectionSectionProps {
  patients: Patient[];
  isLoading: boolean;
  disabled: boolean;
  onCreateNew: (name: string) => void;
  fallbackPatientName?: string;
  fallbackDescription?: string;
  inline?: boolean;
}

/** Iniciais para o avatar — "Diego Costa" vira "DC". */
function iniciais(nome: string): string {
  const partes = nome.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const primeira = partes[0][0] ?? "";
  const ultima = partes.length > 1 ? (partes[partes.length - 1][0] ?? "") : "";
  return (primeira + ultima).toUpperCase();
}

function idadeEmAnos(nascimento?: string | null): number | null {
  if (!nascimento) return null;
  const data = new Date(nascimento);
  if (Number.isNaN(data.getTime())) return null;
  const hoje = new Date();
  let anos = hoje.getFullYear() - data.getFullYear();
  const mes = hoje.getMonth() - data.getMonth();
  if (mes < 0 || (mes === 0 && hoje.getDate() < data.getDate())) anos--;
  return anos >= 0 && anos < 130 ? anos : null;
}

export function AppointmentPatientSelectionSection({
  patients,
  isLoading,
  disabled,
  onCreateNew,
  fallbackPatientName,
  fallbackDescription,
  inline = false,
}: AppointmentPatientSelectionSectionProps) {
  const {
    watch,
    setValue,
    formState: { errors },
  } = useFormContext<AppointmentFormData>();

  /** Ligado pelo "TROCAR": mostra o combobox por cima do card. */
  const [trocando, setTrocando] = useState(false);

  const selectedPatientId = watch("patient_id");
  const selectedPatient = patients?.find((p) => p.id === selectedPatientId);

  const nome =
    selectedPatient?.name ||
    (selectedPatient as any)?.full_name ||
    fallbackPatientName ||
    "";

  const idade = idadeEmAnos(
    selectedPatient?.birthDate || (selectedPatient as any)?.birth_date,
  );
  const convenio =
    selectedPatient?.insurancePlan || (selectedPatient as any)?.health_insurance || null;
  const condicao = (selectedPatient as any)?.mainCondition || null;

  const partnershipName =
    selectedPatient?.partner_company_name || selectedPatient?.partnerCompanyName;
  const isProfessor =
    (selectedPatient?.partnership_role || selectedPatient?.partnershipRole) === "professor";

  // "34a · Unimed · Pós-cirúrgico LCA — Fase 3": só entra o que o cadastro tem.
  const meta = [
    idade != null ? `${idade}a` : null,
    convenio,
    condicao,
    fallbackDescription,
  ]
    .filter(Boolean)
    .join(" · ");

  const combobox = (
    <PatientCombobox
      patients={patients}
      value={selectedPatientId}
      onValueChange={(value) => {
        setValue("patient_id", value, {
          shouldDirty: true,
          shouldTouch: true,
          shouldValidate: true,
        });
        setTrocando(false);
      }}
      onCreateNew={onCreateNew}
      fallbackDisplayName={fallbackPatientName}
      fallbackDescription={fallbackDescription}
      disabled={disabled || isLoading}
      inline={inline}
      aria-invalid={!!errors.patient_id}
      aria-describedby={errors.patient_id ? "patient-id-error" : undefined}
    />
  );

  return (
    <div className="space-y-2">
      {/* Sem paciente escolhido (ou trocando) o combobox aparece; escolhido,
          vira o card do design, que mostra quem é sem precisar abrir a lista. */}
      {nome && !trocando ? (
        <div className="flex items-center gap-3 rounded-xl border border-blue-300 bg-blue-50/60 px-3 py-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[12.5px] font-extrabold text-white">
            {iniciais(nome)}
          </span>
          <span className="min-w-0">
            <span className="block truncate text-[13.5px] font-extrabold tracking-tight text-slate-800">
              {nome}
            </span>
            {meta && (
              <span className="block truncate text-[11px] font-bold tabular-nums text-slate-500">
                {meta}
              </span>
            )}
          </span>
          {!disabled && (
            <button
              type="button"
              onClick={() => setTrocando(true)}
              className="ml-auto shrink-0 text-[11px] font-extrabold tracking-[0.04em] text-blue-600 transition-colors hover:text-blue-700"
            >
              TROCAR
            </button>
          )}
        </div>
      ) : (
        combobox
      )}

      {errors.patient_id && (
        <p id="patient-id-error" className="text-xs text-destructive">
          {(errors.patient_id as { message?: string })?.message}
        </p>
      )}

      {/* Parceria muda quem paga, então continua visível — o card de pagamento
          mostra o valor, mas não diz que a conta é de um convênio/empresa. */}
      {selectedPatient && partnershipName && !trocando && (
        <p className="flex items-center gap-1.5 truncate text-[11px] font-bold text-slate-500">
          <Handshake className="h-3 w-3 shrink-0 text-blue-600" />
          Parceria: <strong className="text-slate-700">{partnershipName}</strong>
          {isProfessor ? " (Professor — isento)" : " (Aluno)"}
        </p>
      )}
    </div>
  );
}
