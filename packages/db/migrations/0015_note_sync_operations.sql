CREATE TABLE IF NOT EXISTS "note_sync_operations" (
  "id" text PRIMARY KEY NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "note_id" uuid NOT NULL REFERENCES "notes"("id") ON DELETE CASCADE,
  "actor_id" text NOT NULL,
  "device_id" text NOT NULL,
  "client_sequence" integer NOT NULL,
  "base_revision" integer NOT NULL,
  "kind" text NOT NULL,
  "payload" jsonb NOT NULL,
  "status" text DEFAULT 'applied' NOT NULL,
  "applied_at" timestamptz,
  "created_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_note_sync_operations_org_id" ON "note_sync_operations" ("organization_id", "id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_note_sync_operations_note_sequence" ON "note_sync_operations" ("organization_id", "note_id", "client_sequence");
--> statement-breakpoint
ALTER TABLE "note_sync_operations" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "note_sync_operations" FORCE ROW LEVEL SECURITY;
