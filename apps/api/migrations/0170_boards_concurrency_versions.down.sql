-- Rollback 0170: remove optimistic concurrency columns for legacy Boards.

ALTER TABLE tarefas
  DROP CONSTRAINT IF EXISTS tarefas_task_version_positive;

ALTER TABLE boards
  DROP CONSTRAINT IF EXISTS boards_order_version_positive;

ALTER TABLE tarefas
  DROP COLUMN IF EXISTS task_version;

ALTER TABLE boards
  DROP COLUMN IF EXISTS order_version;
