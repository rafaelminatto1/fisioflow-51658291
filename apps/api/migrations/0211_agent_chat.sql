-- Migration: 0211_agent_chat.sql
-- Schema para chat unificado de agentes com persistência Neon, RLS e auditoria de tool calls

CREATE TABLE agent_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT 'Nova conversa',
  sub_agent_id TEXT, -- 'wiki', 'clinical', 'patient', 'external', 'help', 'supervisor'
  model TEXT,
  metadata JSONB DEFAULT '{}',
  archived_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_agent_sessions_org_user_active
  ON agent_sessions (organization_id, user_id, updated_at DESC)
  WHERE archived_at IS NULL;

CREATE INDEX idx_agent_sessions_org_subagent
  ON agent_sessions (organization_id, sub_agent_id, created_at DESC);

CREATE TABLE agent_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES agent_sessions(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant', 'tool', 'system')),
  content TEXT NOT NULL,
  tool_call_id TEXT,
  tool_name TEXT,
  tool_arguments JSONB,
  tool_result JSONB,
  tool_approved_by TEXT,
  tool_approved_at TIMESTAMPTZ,
  metadata JSONB DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_agent_messages_session
  ON agent_messages (organization_id, session_id, created_at ASC);

CREATE INDEX idx_agent_messages_tool_pending
  ON agent_messages (organization_id, created_at DESC)
  WHERE role = 'tool' AND tool_approved_at IS NULL AND tool_call_id IS NOT NULL;

CREATE TABLE agent_tool_calls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES agent_sessions(id) ON DELETE CASCADE,
  message_id UUID NOT NULL REFERENCES agent_messages(id) ON DELETE CASCADE,
  organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL,
  tool_name TEXT NOT NULL,
  arguments JSONB NOT NULL,
  arguments_hash TEXT NOT NULL,
  idempotency_key TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'approved', 'rejected', 'executing', 'executed', 'execution_failed', 'expired')
  ),
  result JSONB,
  error TEXT,
  approved_by TEXT,
  approved_at TIMESTAMPTZ,
  rejection_reason TEXT,
  expires_at TIMESTAMPTZ NOT NULL,
  executed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT agent_tool_calls_idempotency_unique UNIQUE (organization_id, idempotency_key)
);

CREATE INDEX idx_agent_tool_calls_session
  ON agent_tool_calls (session_id, created_at DESC);

CREATE INDEX idx_agent_tool_calls_org_pending
  ON agent_tool_calls (organization_id, created_at DESC)
  WHERE status IN ('pending', 'approved');

CREATE INDEX idx_agent_tool_calls_org_expiry
  ON agent_tool_calls (organization_id, expires_at)
  WHERE status IN ('pending', 'approved');

ALTER TABLE agent_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_tool_calls ENABLE ROW LEVEL SECURITY;

CREATE POLICY org_isolation_agent_sessions ON agent_sessions
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

CREATE POLICY org_isolation_agent_messages ON agent_messages
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));

CREATE POLICY org_isolation_agent_tool_calls ON agent_tool_calls
  FOR ALL
  USING (organization_id::text = current_setting('app.org_id', true))
  WITH CHECK (organization_id::text = current_setting('app.org_id', true));