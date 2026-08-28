import { Client } from 'pg';
import { stripZenFisioNextSessionLabel } from './zenfisio-scraper/lib/clinical-linking.mjs';

const APPLY = process.argv.includes('--apply');
const DATABASE_URL = process.env.DATABASE_URL;
const IMPORT_USER_EMAIL = process.env.IMPORT_USER_EMAIL;
if (!DATABASE_URL) throw new Error('DATABASE_URL não informado');
if (!IMPORT_USER_EMAIL) throw new Error('IMPORT_USER_EMAIL não informado');

const client = new Client({ connectionString: DATABASE_URL });
await client.connect();
try {
  const profileResult = await client.query(`
    SELECT organization_id
    FROM profiles
    WHERE lower(email) = lower($1)
    ORDER BY updated_at DESC NULLS LAST, created_at DESC NULLS LAST
    LIMIT 1
  `, [IMPORT_USER_EMAIL]);
  if (!profileResult.rows.length) throw new Error('Perfil de importação não encontrado');
  const organizationId = profileResult.rows[0].organization_id;

  const sessionsResult = await client.query(`
    SELECT id, observacao
    FROM sessions
    WHERE organization_id = $1
      AND deleted_at IS NULL
      AND observacao ~* 'Próxima[[:space:]]+Sessão'
    ORDER BY id
  `, [organizationId]);

  const changes = sessionsResult.rows
    .map((row) => ({ id: row.id, before: row.observacao, after: stripZenFisioNextSessionLabel(row.observacao) }))
    .filter((row) => row.before !== row.after);
  const emptyAfterCleanup = changes.filter((row) => row.after.length === 0).length;
  const charactersRemoved = changes.reduce((total, row) => total + row.before.length - row.after.length, 0);

  if (APPLY) {
    await client.query('BEGIN');
    try {
      for (const change of changes) {
        await client.query(`
          UPDATE sessions
          SET observacao = $1, updated_at = NOW()
          WHERE id = $2
            AND organization_id = $3
            AND deleted_at IS NULL
            AND observacao = $4
        `, [change.after, change.id, organizationId, change.before]);
      }
      await client.query('COMMIT');
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  }

  const remainingResult = APPLY ? await client.query(`
    SELECT COUNT(*)::int AS count
    FROM sessions
    WHERE organization_id = $1
      AND deleted_at IS NULL
      AND observacao ~* 'Próxima[[:space:]]+Sessão'
  `, [organizationId]) : null;

  console.log(JSON.stringify({
    apply: APPLY,
    sessionsMatched: sessionsResult.rows.length,
    sessionsWouldChange: changes.length,
    emptyAfterCleanup,
    charactersRemoved,
    remainingAfterApply: remainingResult?.rows[0]?.count ?? null,
  }, null, 2));
} finally {
  await client.end();
}
