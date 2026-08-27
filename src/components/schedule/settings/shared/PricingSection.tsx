import { useEffect, useState } from "react";
import { Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SectionCard } from "@/components/schedule/settings/shared/SectionCard";
import { FieldRow } from "@/components/schedule/settings/shared/FieldRow";
import { useClinicPricing } from "@/hooks/useClinicPricing";
import type { ClinicPricing } from "@/api/v2";

type CampoPreco = {
  chave: keyof Omit<ClinicPricing, "maxParcelas" | "updatedAt">;
  label: string;
  descricao: string;
};

const CAMPOS: CampoPreco[] = [
  {
    chave: "avulsa",
    label: "Sessão avulsa",
    descricao: "Padrão da casa. O valor próprio do paciente, quando existe, vence este.",
  },
  { chave: "pix", label: "Sessão no Pix", descricao: "Desconto aplicado ao pagar no Pix." },
  { chave: "pacote", label: "Sessão dentro de pacote", descricao: "Valor por sessão em pacote." },
  { chave: "pacote10", label: "Pacote de 10 sessões", descricao: "Valor fechado do pacote." },
  { chave: "pacote10Pix", label: "Pacote de 10 no Pix", descricao: "Pacote de 10 pago no Pix." },
  { chave: "pacote5", label: "Pacote de 5 sessões", descricao: "Valor fechado do pacote." },
];

/**
 * Edita a tabela de preços da clínica.
 *
 * Antes estes números eram literais no código: trocar o valor da sessão pedia
 * um deploy. Quem nunca salvar nada aqui continua com exatamente os mesmos
 * valores de antes — os campos já vêm preenchidos com eles.
 */
export function PricingSection() {
  const { precos, configurado, isLoading, salvar, isSaving } = useClinicPricing();
  const [rascunho, setRascunho] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isLoading) return;
    const inicial: Record<string, string> = {};
    for (const campo of CAMPOS) inicial[campo.chave] = String(precos[campo.chave] ?? 0);
    inicial.maxParcelas = String(precos.maxParcelas ?? 6);
    setRascunho(inicial);
  }, [isLoading, precos]);

  const sujo = CAMPOS.some(
    (c) => Number(rascunho[c.chave]) !== Number(precos[c.chave]),
  ) || Number(rascunho.maxParcelas) !== Number(precos.maxParcelas);

  const aplicar = async () => {
    const payload: Partial<ClinicPricing> = { maxParcelas: Number(rascunho.maxParcelas) || 6 };
    for (const campo of CAMPOS) {
      const valor = Number(rascunho[campo.chave]);
      if (Number.isFinite(valor) && valor >= 0) payload[campo.chave] = valor;
    }
    await salvar(payload);
  };

  return (
    <SectionCard
      title="Tabela de preços"
      description={
        configurado
          ? "Valores usados no modal de agendamento e no registro de pagamento."
          : "Esta clínica ainda usa os valores padrão do sistema. Salvar aqui passa a usar os seus."
      }
      action={
        <Button
          type="button"
          onClick={aplicar}
          disabled={!sujo || isSaving || isLoading}
          className="gap-2 bg-blue-600 text-white hover:bg-blue-700"
        >
          <Wallet className="h-4 w-4" />
          {isSaving ? "Salvando…" : "Salvar preços"}
        </Button>
      }
    >
      {CAMPOS.map((campo) => (
        <FieldRow
          key={campo.chave}
          label={campo.label}
          description={campo.descricao}
          control={
            <div className="relative w-40">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-sm font-medium text-muted-foreground">
                R$
              </span>
              <Input
                type="number"
                min={0}
                step="0.01"
                inputMode="decimal"
                aria-label={campo.label}
                value={rascunho[campo.chave] ?? ""}
                disabled={isLoading}
                onChange={(e) =>
                  setRascunho((r) => ({ ...r, [campo.chave]: e.target.value }))
                }
                className="pl-9 text-right tabular-nums"
              />
            </div>
          }
        />
      ))}

      <FieldRow
        label="Máximo de parcelas no crédito"
        description="Sem juros. Vale para o parcelamento oferecido no registro de pagamento."
        control={
          <Input
            type="number"
            min={1}
            max={12}
            aria-label="Máximo de parcelas no crédito"
            value={rascunho.maxParcelas ?? ""}
            disabled={isLoading}
            onChange={(e) => setRascunho((r) => ({ ...r, maxParcelas: e.target.value }))}
            className="w-40 text-right tabular-nums"
          />
        }
      />
    </SectionCard>
  );
}
