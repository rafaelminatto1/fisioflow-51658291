CREATE TYPE "public"."patient_protocol_status" AS ENUM('active', 'paused', 'completed', 'cancelled');--> statement-breakpoint
CREATE TABLE "ai_research_missions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"patient_id" uuid,
	"search_query" text NOT NULL,
	"trigger_context" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"result_wiki_page_id" uuid,
	"error_message" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "ai_research_missions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "session_ai_insights" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"session_id" uuid NOT NULL,
	"type" text NOT NULL,
	"message" text NOT NULL,
	"reference_title" text,
	"dismissed" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "session_ai_insights" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "patient_protocols" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"patient_id" uuid NOT NULL,
	"protocol_id" uuid NOT NULL,
	"professional_id" text NOT NULL,
	"start_date" date DEFAULT CURRENT_DATE NOT NULL,
	"end_date" date,
	"status" "patient_protocol_status" DEFAULT 'active' NOT NULL,
	"progress" integer DEFAULT 0 NOT NULL,
	"current_phase" varchar(250),
	"notes" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"deleted_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "patient_protocols" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "trusted_device_leases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"organization_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"device_id" varchar(128) NOT NULL,
	"capabilities" text[] DEFAULT '{}' NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"revoked_at" timestamp with time zone,
	"last_authenticated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "trusted_device_leases" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "note_sync_operations" (
	"id" text PRIMARY KEY NOT NULL,
	"organization_id" uuid NOT NULL,
	"note_id" uuid NOT NULL,
	"actor_id" text NOT NULL,
	"device_id" text NOT NULL,
	"client_sequence" integer NOT NULL,
	"base_revision" integer NOT NULL,
	"kind" text NOT NULL,
	"payload" jsonb NOT NULL,
	"status" text DEFAULT 'applied' NOT NULL,
	"applied_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "note_sync_operations" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "ai_research_missions" ADD CONSTRAINT "ai_research_missions_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "session_ai_insights" ADD CONSTRAINT "session_ai_insights_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "public"."sessions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_protocols" ADD CONSTRAINT "patient_protocols_patient_id_patients_id_fk" FOREIGN KEY ("patient_id") REFERENCES "public"."patients"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "patient_protocols" ADD CONSTRAINT "patient_protocols_protocol_id_exercise_protocols_id_fk" FOREIGN KEY ("protocol_id") REFERENCES "public"."exercise_protocols"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "trusted_device_leases" ADD CONSTRAINT "trusted_device_leases_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note_sync_operations" ADD CONSTRAINT "note_sync_operations_organization_id_organizations_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organizations"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "note_sync_operations" ADD CONSTRAINT "note_sync_operations_note_id_notes_id_fk" FOREIGN KEY ("note_id") REFERENCES "public"."notes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "idx_ai_research_missions_status" ON "ai_research_missions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "idx_ai_research_missions_org" ON "ai_research_missions" USING btree ("organization_id");--> statement-breakpoint
CREATE INDEX "idx_session_ai_insights_session" ON "session_ai_insights" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "idx_patient_protocols_org_patient" ON "patient_protocols" USING btree ("organization_id","patient_id");--> statement-breakpoint
CREATE INDEX "idx_patient_protocols_org_protocol" ON "patient_protocols" USING btree ("organization_id","protocol_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_patient_protocols_active" ON "patient_protocols" USING btree ("organization_id","patient_id","protocol_id") WHERE "patient_protocols"."status" = 'active' AND "patient_protocols"."deleted_at" IS NULL;--> statement-breakpoint
CREATE INDEX "idx_trusted_device_leases_org_user" ON "trusted_device_leases" USING btree ("organization_id","user_id");--> statement-breakpoint
CREATE INDEX "idx_trusted_device_leases_device" ON "trusted_device_leases" USING btree ("organization_id","device_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_trusted_device_leases_org_user_device" ON "trusted_device_leases" USING btree ("organization_id","user_id","device_id");--> statement-breakpoint
CREATE UNIQUE INDEX "uq_note_sync_operations_org_id" ON "note_sync_operations" USING btree ("organization_id","id");--> statement-breakpoint
CREATE INDEX "idx_note_sync_operations_note_sequence" ON "note_sync_operations" USING btree ("organization_id","note_id","client_sequence");--> statement-breakpoint
CREATE INDEX "idx_appointments_org_patient_date_time" ON "appointments" USING btree ("organization_id","patient_id","date","start_time");--> statement-breakpoint
CREATE INDEX "idx_appointments_org_date_time" ON "appointments" USING btree ("organization_id","date","start_time");--> statement-breakpoint
CREATE INDEX "idx_contacts_org_created" ON "contacts" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_contacts_org_nome" ON "contacts" USING btree ("organization_id","nome");--> statement-breakpoint
CREATE INDEX "idx_patients_org_active_created" ON "patients" USING btree ("organization_id","is_active","created_at");--> statement-breakpoint
CREATE INDEX "idx_patients_org_created" ON "patients" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE INDEX "idx_wa_msgs_conv_dir_created" ON "wa_messages" USING btree ("conversation_id","direction","created_at");--> statement-breakpoint
CREATE INDEX "idx_wa_msgs_org_created" ON "wa_messages" USING btree ("organization_id","created_at");--> statement-breakpoint
CREATE POLICY "policy_ai_research_missions_isolation" ON "ai_research_missions" AS PERMISSIVE FOR ALL TO "authenticated" USING ("ai_research_missions"."organization_id" = (NULLIF(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("ai_research_missions"."organization_id" = (NULLIF(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "policy_session_ai_insights_isolation" ON "session_ai_insights" AS PERMISSIVE FOR ALL TO "authenticated" USING ("session_ai_insights"."organization_id" = (NULLIF(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("session_ai_insights"."organization_id" = (NULLIF(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "policy_patient_protocols_isolation" ON "patient_protocols" AS PERMISSIVE FOR ALL TO "authenticated" USING ("patient_protocols"."organization_id" = (NULLIF(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("patient_protocols"."organization_id" = (NULLIF(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "policy_trusted_device_leases_isolation" ON "trusted_device_leases" AS PERMISSIVE FOR ALL TO "authenticated" USING ("trusted_device_leases"."organization_id" = (NULLIF(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("trusted_device_leases"."organization_id" = (NULLIF(current_setting('app.org_id', true), '')::uuid));--> statement-breakpoint
CREATE POLICY "policy_note_sync_operations_isolation" ON "note_sync_operations" AS PERMISSIVE FOR ALL TO "authenticated" USING ("note_sync_operations"."organization_id" = (NULLIF(current_setting('app.org_id', true), '')::uuid)) WITH CHECK ("note_sync_operations"."organization_id" = (NULLIF(current_setting('app.org_id', true), '')::uuid));