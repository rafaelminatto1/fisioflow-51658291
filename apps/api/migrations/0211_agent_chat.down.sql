-- Rollback: 0211_agent_chat.down.sql
-- Reverte a criação das tabelas de chat unificado de agentes

DROP POLICY IF EXISTS org_isolation_agent_tool_calls ON agent_tool_calls;
DROP POLICY IF EXISTS org_isolation_agent_messages ON agent_messages;
DROP POLICY IF EXISTS org_isolation_agent_sessions ON agent_sessions;

ALTER TABLE IF EXISTS agent_tool_calls DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS agent_messages DISABLE ROW LEVEL SECURITY;
ALTER TABLE IF EXISTS agent_sessions DISABLE ROW LEVEL SECURITY;

DROP TABLE IF EXISTS agent_tool_calls;
DROP TABLE IF EXISTS agent_messages;
DROP TABLE IF EXISTS agent_sessions;