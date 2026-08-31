-- Migration 0184: Add intern_id to sessions for internal clinical tracking
ALTER TABLE sessions ADD COLUMN IF NOT EXISTS intern_id UUID REFERENCES profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_sessions_intern_id ON sessions(intern_id) WHERE intern_id IS NOT NULL;
