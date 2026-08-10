import * as Crypto from "expo-crypto";
import * as SecureStore from "expo-secure-store";
import * as SQLite from "expo-sqlite";
import { ClinicalOfflinePolicy } from "@fisioflow/core";
import { ClinicalVaultUnavailableError } from "./clinical-vault";

const DATABASE_NAME = "fisioflow-clinical.db";
const DATABASE_KEY = "@fisioflow/clinical-vault/sqlcipher-key-v1";
const KEYCHAIN_SERVICE = "com.fisioflow.professional.clinical-vault";

let database: SQLite.SQLiteDatabase | null = null;

function quoteSqlCipherKey(key: string): string {
  return key.replaceAll("'", "''");
}

async function getOrCreateKey(): Promise<string> {
  const existing = await SecureStore.getItemAsync(DATABASE_KEY, {
    keychainService: KEYCHAIN_SERVICE,
    requireAuthentication: true,
    authenticationPrompt: "Autentique para abrir o cofre clínico",
  });
  if (existing) return existing;

  const key = `${Crypto.randomUUID()}-${Crypto.randomUUID()}`;
  await SecureStore.setItemAsync(DATABASE_KEY, key, {
    keychainService: KEYCHAIN_SERVICE,
    keychainAccessible: SecureStore.WHEN_PASSCODE_SET_THIS_DEVICE_ONLY,
    requireAuthentication: true,
    authenticationPrompt: "Autorize a criação do cofre clínico",
  });
  return key;
}

/** Abre o banco SQLCipher somente quando a flag clínica for liberada após auditoria. */
export async function openClinicalVaultDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!ClinicalOfflinePolicy.enabledByDefault || process.env.EXPO_PUBLIC_CLINICAL_OFFLINE_ENABLED !== "true") {
    throw new ClinicalVaultUnavailableError("O armazenamento clínico offline ainda não foi liberado");
  }
  if (database) return database;

  const key = await getOrCreateKey();
  const opened = await SQLite.openDatabaseAsync(DATABASE_NAME);
  await opened.execAsync(`PRAGMA key = '${quoteSqlCipherKey(key)}'; PRAGMA cipher_memory_security = ON;`);
  await opened.execAsync(`
    CREATE TABLE IF NOT EXISTS clinical_note_blocks (
      note_id TEXT PRIMARY KEY NOT NULL,
      payload_json TEXT NOT NULL,
      server_revision INTEGER NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_clinical_note_blocks_updated ON clinical_note_blocks(updated_at);
  `);
  database = opened;
  return opened;
}

export async function closeClinicalVaultDatabase(): Promise<void> {
  if (!database) return;
  await database.closeAsync();
  database = null;
}

export async function putClinicalNoteBlock(
  noteId: string,
  payload: Record<string, unknown>,
  serverRevision: number,
): Promise<void> {
  const db = await openClinicalVaultDatabase();
  const serialized = JSON.stringify(payload);
  if (serialized.length > 1_000_000) throw new ClinicalVaultUnavailableError("Bloco clínico excede o limite do cofre");
  await db.runAsync(
    `INSERT INTO clinical_note_blocks (note_id, payload_json, server_revision, updated_at)
     VALUES (?, ?, ?, ?)
     ON CONFLICT(note_id) DO UPDATE SET payload_json = excluded.payload_json,
       server_revision = excluded.server_revision, updated_at = excluded.updated_at`,
    noteId,
    serialized,
    serverRevision,
    new Date().toISOString(),
  );
}

export async function getClinicalNoteBlock(noteId: string): Promise<{
  payload: Record<string, unknown>;
  serverRevision: number;
} | null> {
  const db = await openClinicalVaultDatabase();
  const row = await db.getFirstAsync<{ payload_json: string; server_revision: number }>(
    "SELECT payload_json, server_revision FROM clinical_note_blocks WHERE note_id = ? LIMIT 1",
    noteId,
  );
  if (!row) return null;
  return { payload: JSON.parse(row.payload_json) as Record<string, unknown>, serverRevision: row.server_revision };
}

export async function clearClinicalVaultDatabase(): Promise<void> {
  await closeClinicalVaultDatabase();
  await SQLite.deleteDatabaseAsync(DATABASE_NAME);
  await SecureStore.deleteItemAsync(DATABASE_KEY, { keychainService: KEYCHAIN_SERVICE });
}
