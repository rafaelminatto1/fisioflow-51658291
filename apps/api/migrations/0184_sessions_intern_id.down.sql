-- Migration 0184 Down: Remove intern_id from sessions
DROP INDEX IF EXISTS idx_sessions_intern_id;
ALTER TABLE sessions DROP COLUMN IF EXISTS intern_id;
