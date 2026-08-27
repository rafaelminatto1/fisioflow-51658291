-- 0199 — Tabela de preços por clínica
--
-- Os valores da sessão (avulsa, em pacote, no Pix e os pacotes fechados) eram
-- literais espalhados por quatro arquivos do front, com números que já tinham
-- divergido entre si. Mudar preço virava caça ao literal e exigia deploy.
--
-- Uma linha por organização. O valor do PACIENTE (`patients.session_value`)
-- continua vencendo quando existe; esta tabela é o padrão da casa, usado
-- quando o paciente não tem valor próprio.
--
-- Sem linha = os defaults do código (`src/config/pricing.ts`) continuam
-- valendo, então nenhuma clínica precisa configurar nada para seguir usando.

CREATE TABLE IF NOT EXISTS clinic_pricing (
  organization_id uuid PRIMARY KEY,
  avulsa_cents integer NOT NULL DEFAULT 18000,
  pacote_cents integer NOT NULL DEFAULT 17000,
  pix_cents integer NOT NULL DEFAULT 16000,
  pacote_10_cents integer NOT NULL DEFAULT 170000,
  pacote_10_pix_cents integer NOT NULL DEFAULT 160000,
  pacote_5_cents integer NOT NULL DEFAULT 90000,
  max_parcelas smallint NOT NULL DEFAULT 6,
  updated_at timestamptz NOT NULL DEFAULT NOW(),
  updated_by uuid,
  CONSTRAINT clinic_pricing_valores_nao_negativos CHECK (
    avulsa_cents >= 0 AND pacote_cents >= 0 AND pix_cents >= 0
    AND pacote_10_cents >= 0 AND pacote_10_pix_cents >= 0 AND pacote_5_cents >= 0
  ),
  CONSTRAINT clinic_pricing_parcelas_validas CHECK (max_parcelas BETWEEN 1 AND 12)
);

-- Centavos, não decimal: dinheiro em float arredonda errado, e um `numeric`
-- aqui só adicionaria conversão em todo consumidor sem ganho real.
COMMENT ON TABLE clinic_pricing IS
  'Tabela de precos padrao da clinica. patients.session_value continua tendo prioridade sobre o valor avulso.';
COMMENT ON COLUMN clinic_pricing.avulsa_cents IS 'Valor da sessao avulsa, em centavos.';
COMMENT ON COLUMN clinic_pricing.pix_cents IS 'Valor da sessao avulsa paga no Pix, em centavos.';

ALTER TABLE clinic_pricing ENABLE ROW LEVEL SECURITY;
ALTER TABLE clinic_pricing FORCE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation_clinic_pricing ON clinic_pricing;
CREATE POLICY org_isolation_clinic_pricing ON clinic_pricing FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));
