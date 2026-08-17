#!/usr/bin/env node
/** Confere se a migration 0184 (payment_method/installments) está aplicada. */
import pg from "pg";

const client = new pg.Client({ connectionString: process.env.PGURL });
await client.connect();
const cols = await client.query(
  `SELECT column_name, data_type, column_default, is_nullable
     FROM information_schema.columns
    WHERE table_name = 'appointments'
      AND column_name IN ('payment_method','installments')
    ORDER BY column_name`,
);
const check = await client.query(
  `SELECT conname FROM pg_constraint WHERE conname = 'appointments_installments_range'`,
);
console.table(cols.rows);
console.log("constraint:", check.rows[0]?.conname ?? "AUSENTE");
await client.end();
