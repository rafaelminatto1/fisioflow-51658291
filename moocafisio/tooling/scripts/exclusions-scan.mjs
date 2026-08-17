#!/usr/bin/env node
/**
 * Gate de exclusões definitivas (DEC-001 e DEC-017).
 *
 * Falha o CI se aparecer tabela, rota, evento, permission, tela, flag ou
 * placeholder de grupos/turmas ou DICOM/PACS. Salas físicas e salas de
 * telemedicina são permitidas e não contam como exceção.
 */
import { readdir, readFile } from 'node:fs/promises'
import { extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.turbo', '.wrangler', 'coverage'])
const SCAN_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.sql', '.json', '.jsonc', '.yaml', '.yml', '.html'])

const FORBIDDEN = [
  { label: 'grupos/turmas', pattern: /\b(group_class|groupClass|turma|class_enrollment|classEnrollment|aula_coletiva|collective_class|group_session|groupSession)\b/i },
  { label: 'lista de espera coletiva', pattern: /\b(class_waitlist|classWaitlist|waitlist_class)\b/i },
  { label: 'DICOM/PACS', pattern: /\b(dicom|pacs|orthanc|wado|dimse|study_instance_uid|studyInstanceUid|series_instance_uid|sop_instance_uid)\b/i },
]

// O próprio scanner cita os termos que proíbe; ele e a documentação de decisão
// ficam fora da varredura.
const ALLOWLIST = [/tooling[\\/]scripts[\\/]exclusions-scan\.mjs$/, /^docs[\\/]/, /README\.md$/]

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        yield* walk(join(dir, entry.name))
      }
      continue
    }
    if (SCAN_EXTENSIONS.has(extname(entry.name))) {
      yield join(dir, entry.name)
    }
  }
}

const violations = []

for await (const file of walk(ROOT)) {
  const relativePath = relative(ROOT, file)
  if (ALLOWLIST.some((pattern) => pattern.test(relativePath))) {
    continue
  }

  const content = await readFile(file, 'utf8')
  const lines = content.split('\n')

  for (const { label, pattern } of FORBIDDEN) {
    lines.forEach((line, index) => {
      if (pattern.test(line)) {
        violations.push(`${relativePath}:${index + 1} — ${label}: ${line.trim().slice(0, 100)}`)
      }
    })
  }
}

if (violations.length > 0) {
  console.error('Gate de exclusões definitivas FALHOU:')
  for (const violation of violations) {
    console.error(`  ${violation}`)
  }
  process.exit(1)
}

console.log('Gate de exclusões definitivas OK: nenhum artefato de grupos/turmas ou DICOM/PACS.')
