CREATE TABLE IF NOT EXISTS "trusted_device_leases" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "organization_id" uuid NOT NULL REFERENCES "organizations"("id") ON DELETE CASCADE,
  "user_id" text NOT NULL,
  "device_id" varchar(128) NOT NULL,
  "capabilities" text[] DEFAULT '{}' NOT NULL,
  "issued_at" timestamptz DEFAULT now() NOT NULL,
  "expires_at" timestamptz NOT NULL,
  "revoked_at" timestamptz,
  "last_authenticated_at" timestamptz DEFAULT now() NOT NULL,
  "created_at" timestamptz DEFAULT now() NOT NULL,
  "updated_at" timestamptz DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_trusted_device_leases_org_user" ON "trusted_device_leases" ("organization_id", "user_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_trusted_device_leases_device" ON "trusted_device_leases" ("organization_id", "device_id");
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "uq_trusted_device_leases_org_user_device" ON "trusted_device_leases" ("organization_id", "user_id", "device_id");
--> statement-breakpoint
ALTER TABLE "trusted_device_leases" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "trusted_device_leases" FORCE ROW LEVEL SECURITY;
