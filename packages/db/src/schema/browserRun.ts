import { pgTable, uuid, text, timestamp, jsonb, numeric, index } from 'drizzle-orm/pg-core';
import { organizations } from './organizations';
import { withOrganizationPolicy } from './rls_helper';

export const qaAuditRuns = pgTable(
  'qa_audit_runs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    triggerSource: text('trigger_source').notNull(),
    commitSha: text('commit_sha'),
    deployUrl: text('deploy_url'),
    environment: text('environment').notNull().default('staging'),
    status: text('status').notNull().default('running'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    summaryJson: jsonb('summary_json'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_qa_audit_runs_org_status').on(
      table.organizationId,
      table.status,
      table.createdAt,
    ),
    withOrganizationPolicy('qa_audit_runs', table.organizationId),
  ],
);

export const qaAuditFindings = pgTable(
  'qa_audit_findings',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    runId: uuid('run_id')
      .notNull()
      .references(() => qaAuditRuns.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    route: text('route').notNull(),
    findingType: text('finding_type').notNull(),
    severity: text('severity').notNull(),
    description: text('description').notNull(),
    evidenceR2Key: text('evidence_r2_key'),
    diffPercentage: numeric('diff_percentage', { precision: 5, scale: 2 }),
    metadata: jsonb('metadata').default('{}').notNull(),
    detectedAt: timestamp('detected_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_qa_audit_findings_run').on(table.runId, table.severity),
    index('idx_qa_audit_findings_org_recent').on(
      table.organizationId,
      table.detectedAt,
    ),
    withOrganizationPolicy('qa_audit_findings', table.organizationId),
  ],
);

export const browserRunJobs = pgTable(
  'browser_run_jobs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    userId: text('user_id').notNull(),
    type: text('type').notNull(),
    status: text('status').notNull().default('pending'),
    url: text('url').notNull(),
    config: jsonb('config').default('{}').notNull(),
    resultR2Key: text('result_r2_key'),
    error: text('error'),
    startedAt: timestamp('started_at', { withTimezone: true }),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_browser_run_jobs_org_status').on(
      table.organizationId,
      table.status,
      table.createdAt,
    ),
    withOrganizationPolicy('browser_run_jobs', table.organizationId),
  ],
);

export const browserRunEvidence = pgTable(
  'browser_run_evidence',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    jobId: uuid('job_id')
      .notNull()
      .references(() => browserRunJobs.id, { onDelete: 'cascade' }),
    organizationId: uuid('organization_id')
      .notNull()
      .references(() => organizations.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    r2Key: text('r2_key').notNull(),
    metadata: jsonb('metadata').default('{}').notNull(),
    capturedAt: timestamp('captured_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index('idx_browser_run_evidence_job').on(table.jobId, table.type),
    withOrganizationPolicy('browser_run_evidence', table.organizationId),
  ],
);

export type QaAuditRun = typeof qaAuditRuns.$inferSelect;
export type NewQaAuditRun = typeof qaAuditRuns.$inferInsert;
export type QaAuditFinding = typeof qaAuditFindings.$inferSelect;
export type NewQaAuditFinding = typeof qaAuditFindings.$inferInsert;
export type BrowserRunJob = typeof browserRunJobs.$inferSelect;
export type NewBrowserRunJob = typeof browserRunJobs.$inferInsert;
export type BrowserRunEvidence = typeof browserRunEvidence.$inferSelect;
export type NewBrowserRunEvidence = typeof browserRunEvidence.$inferInsert;