import { readdir, readFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const MIGRATIONS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'migrations')

export interface Migration {
  readonly id: string
  readonly up: string
  readonly down: string | null
}

/**
 * Ledger único e sequencial. Migration aplicada nunca é reescrita: uma correção
 * é sempre um novo número.
 */
export async function loadMigrations(): Promise<readonly Migration[]> {
  const files = await readdir(MIGRATIONS_DIR)
  const ids = [
    ...new Set(
      files
        .filter((file) => file.endsWith('.up.sql'))
        .map((file) => file.replace(/\.up\.sql$/, '')),
    ),
  ].sort()

  return Promise.all(
    ids.map(async (id) => ({
      id,
      up: await readFile(join(MIGRATIONS_DIR, `${id}.up.sql`), 'utf8'),
      down: await readFile(join(MIGRATIONS_DIR, `${id}.down.sql`), 'utf8').catch(() => null),
    })),
  )
}
