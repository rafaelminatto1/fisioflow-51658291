-- Migration 0223: Sync Deltas (R8.4 — Offline-First Mobile)
--
-- Tabela de auditoria para a sincronização offline-first do patient-app.
-- Cada linha representa o "last_sync_at" de um par (usuário, dispositivo)
-- dentro de uma organização — o cursor que o cliente usa em
-- `GET /api/sync/diff?since=...` para puxar apenas deltas.
--
-- Por que uma tabela SEPARADA e não tocar em `appointments` / `exercises`:
--   - sync_deltas é AUDITORIA + CURSOR, não entidade de negócio.
--   - manter as tabelas de negócio imutáveis garante que o diff client
--     continua funcionando mesmo se a RLS da tabela de origem mudar.
--   - isso é o padrão de "outbox" simplificado: o servidor sabe quando
--     cada device sincronizou pela última vez sem precisar de uma fila
--     persistente por mensagem (a fila de operações vive no cliente em
--     AsyncStorage; o servidor só precisa do cursor agregado).
--
-- NUNCA commite, NUNCA aplique sem coordenar com o deploy do código
-- R8.4 (apps/api/src/routes/sync.ts +
-- apps/patient-app/lib/sync/queue.ts + useOnlineStatus + SyncStatusBadge).

BEGIN;

-- -----------------------------------------------------------------------
-- 1. Tabela `sync_deltas` — cursor de sync por (org, user, device).
-- -----------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS sync_deltas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),

  -- Multi-tenancy.
  organization_id UUID NOT NULL,

  -- Identidade. user_id é TEXT (uid do Neon Auth, não UUID).
  user_id TEXT,

  -- device_id identifica o aparelho físico (installationId do Expo
  -- ou installation_id de expo-application). Permite múltiplos devices
  -- por usuário sem misturar cursores.
  device_id TEXT NOT NULL,

  -- Cursor — o "since" da próxima consulta do diff.
  -- DEFAULT now() cobre o caso de primeiro sync (sem histórico prévio).
  last_synced_at TIMESTAMPTZ NOT NULL DEFAULT now(),

  -- Metadados.
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- -----------------------------------------------------------------------
-- 2. Índices.
-- -----------------------------------------------------------------------
-- Lookup por (org, user) ordenado pelo cursor mais recente — exatamente
-- o padrão de query do cliente ao reabrir o app e decidir se precisa
-- puxar diff.
CREATE INDEX IF NOT EXISTS idx_sync_deltas_org_user
  ON sync_deltas (organization_id, user_id, last_synced_at DESC);

-- -----------------------------------------------------------------------
-- 3. Row-Level Security: isolamento por organização.
-- -----------------------------------------------------------------------
ALTER TABLE sync_deltas ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS org_isolation_sync_deltas ON sync_deltas;
CREATE POLICY org_isolation_sync_deltas ON sync_deltas
  FOR ALL TO authenticated
  USING      (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

COMMENT ON TABLE sync_deltas IS
  'Cursor de sincronização offline-first do patient-app (R8.4). Uma linha por (org, user, device) com last_synced_at — o servidor NÃO armazena as operações; a fila persistente vive no cliente (AsyncStorage). A rota /api/sync/diff?since=... usa esta tabela para devolver apenas deltas.';

COMMENT ON COLUMN sync_deltas.device_id IS
  'Identificador do device (expo-application installationId). Permite múltiplos devices por usuário sem misturar cursores.';

COMMENT ON COLUMN sync_deltas.last_synced_at IS
  'Cursor — valor que o cliente passa em `since=` no próximo GET /api/sync/diff. DEFAULT now() cobre o caso de primeiro sync.';

COMMIT;
