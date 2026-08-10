-- Migration 0170: optimistic concurrency for legacy Boards tables.
-- Additive and backwards-compatible: existing clients may omit version fields.

ALTER TABLE boards
  ADD COLUMN IF NOT EXISTS order_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE tarefas
  ADD COLUMN IF NOT EXISTS task_version INTEGER NOT NULL DEFAULT 1;

ALTER TABLE boards
  ADD CONSTRAINT boards_order_version_positive
  CHECK (order_version > 0) NOT VALID;

ALTER TABLE tarefas
  ADD CONSTRAINT tarefas_task_version_positive
  CHECK (task_version > 0) NOT VALID;

ALTER TABLE boards
  VALIDATE CONSTRAINT boards_order_version_positive;

ALTER TABLE tarefas
  VALIDATE CONSTRAINT tarefas_task_version_positive;
