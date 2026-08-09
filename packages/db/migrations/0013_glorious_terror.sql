DROP POLICY "policy_task_attachments_isolation" ON "task_attachments" CASCADE;--> statement-breakpoint
DROP TABLE "task_attachments" CASCADE;--> statement-breakpoint
DROP POLICY "policy_task_checklists_isolation" ON "task_checklists" CASCADE;--> statement-breakpoint
DROP TABLE "task_checklists" CASCADE;--> statement-breakpoint
DROP POLICY "policy_task_comments_isolation" ON "task_comments" CASCADE;--> statement-breakpoint
DROP TABLE "task_comments" CASCADE;--> statement-breakpoint
ALTER TABLE "clinical_test_templates" ADD COLUMN "name_en" text;--> statement-breakpoint
ALTER TABLE "clinical_test_templates" ADD COLUMN "display_subtitle" text;