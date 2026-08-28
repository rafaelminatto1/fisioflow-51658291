-- =============================================================================
-- 0205 — Motivo da interrupção (dimensão de negócio da alta)
-- =============================================================================
-- `discharge_events` (0153) já classifica o DESFECHO CLÍNICO muito bem. Mas os
-- seis motivos existentes respondem "como o tratamento terminou", não "por que
-- o paciente parou de vir" — e `interrompido_paciente` junta num balde só quem
-- saiu por preço, por insatisfação, porque o convênio acabou e quem mudou de
-- cidade.
--
-- Para reconquista essa distinção é tudo, porque a abordagem certa é OPOSTA
-- conforme o caso:
--   preço              → pacote menor, parcelamento
--   insatisfação       → recuperação de serviço ANTES de qualquer campanha;
--                        marketing aqui vira avaliação negativa
--   convênio encerrado → migração para particular com desconto de transição
--   mudou de cidade    → nunca reabordar; só polui a métrica
--
-- Coluna nova e opcional: não altera nada do fluxo clínico existente.
-- =============================================================================

ALTER TABLE discharge_events
  ADD COLUMN IF NOT EXISTS interruption_reason TEXT;

COMMENT ON COLUMN discharge_events.interruption_reason IS
  'Motivo de negócio da saída. Só se aplica quando reason = interrompido_paciente. '
  'NULL significa "não sabemos" — nunca preencher retroativamente por suposição.';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'discharge_events_interruption_reason_chk'
  ) THEN
    ALTER TABLE discharge_events
      ADD CONSTRAINT discharge_events_interruption_reason_chk CHECK (
        interruption_reason IS NULL OR interruption_reason IN (
          'preco',
          'insatisfacao',
          'convenio_encerrado',
          'mudou_cidade',
          'melhorou_sozinho',
          'sem_tempo',
          'problema_saude',
          'outro'
        )
      );
  END IF;

  -- Um motivo de interrupção preenchido numa alta clínica é contradição: o
  -- paciente não "parou por preço" se recebeu alta por objetivo atingido.
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'discharge_events_interruption_coerente_chk'
  ) THEN
    ALTER TABLE discharge_events
      ADD CONSTRAINT discharge_events_interruption_coerente_chk CHECK (
        interruption_reason IS NULL OR reason = 'interrompido_paciente'
      );
  END IF;
END $$;

-- Segmentação de reconquista: "quem parou por preço nos últimos 6 meses".
CREATE INDEX IF NOT EXISTS idx_discharge_events_interruption
  ON discharge_events (organization_id, interruption_reason, discharged_at DESC)
  WHERE interruption_reason IS NOT NULL;
