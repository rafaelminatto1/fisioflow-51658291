import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const migrationPath = resolve(
  process.cwd(),
  "migrations/0225_patient_calendar_sync.sql",
);
const rollbackPath = resolve(
  process.cwd(),
  "migrations/0225_patient_calendar_sync.down.sql",
);

describe("patient calendar migration", () => {
  it("creates the three tenant-isolated calendar tables", () => {
    const sql = readFileSync(migrationPath, "utf8");

    for (const table of [
      "patient_calendar_preferences",
      "patient_calendar_links",
      "patient_calendar_events",
    ]) {
      expect(sql).toContain(`CREATE TABLE ${table}`);
      expect(sql).toContain(`ALTER TABLE ${table} ENABLE ROW LEVEL SECURITY`);
      expect(sql).toContain(`org_isolation_${table}`);
    }

    expect(sql.match(/CREATE INDEX idx_patient_calendar_/g)).toHaveLength(3);
    expect(sql).toContain("UNIQUE (organization_id, patient_id)");
    expect(sql).toContain("UNIQUE (organization_id, appointment_id, provider)");
    expect(sql).toContain("token_hash TEXT NOT NULL UNIQUE");
    expect(sql.match(/current_setting\('app\.org_id', true\)/g)).toHaveLength(6);
  });

  it("rolls back only the three new tables child-first", () => {
    const sql = readFileSync(rollbackPath, "utf8");
    const drops = [...sql.matchAll(/DROP TABLE (\w+)/g)].map((match) => match[1]);

    expect(drops).toEqual([
      "patient_calendar_events",
      "patient_calendar_links",
      "patient_calendar_preferences",
    ]);
  });
});
