#!/usr/bin/env node
/**
 * Gate greenfield (DEC-015/DEC-032).
 *
 * Falha o CI se algum artefato de dado ou credencial do sistema legado cruzar a
 * fronteira para dentro de moocafisio/: dump, backup, export, CDC, manifesto de
 * blobs, connection string ou secret. O banco novo nasce vazio e só recebe
 * fixtures sintéticas.
 */
import { readdir, readFile, stat } from 'node:fs/promises'
import { extname, join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = fileURLToPath(new URL('../..', import.meta.url))
const SKIP_DIRS = new Set(['node_modules', '.git', 'dist', '.turbo', '.wrangler', 'coverage'])
const TEXT_EXTENSIONS = new Set(['.ts', '.tsx', '.js', '.mjs', '.sql', '.json', '.jsonc', '.yaml', '.yml', '.env', '.csv', '.md'])

const FORBIDDEN_FILES = [/\.dump$/i, /\.bak$/i, /\.backup$/i, /\.sql\.gz$/i, /dump.*\.sql$/i, /legacy.*export/i]

const FORBIDDEN_CONTENT = [
  // Senha literal na URL. Referência a variável de ambiente (`$VAR`, `${VAR}`)
  // ou placeholder (`<preencher>`) é permitida: não é credencial, é instrução.
  { label: 'connection string com credencial', pattern: /postgres(ql)?:\/\/[^\s'"]*:(?![$<])[^\s'"@]+@/i },
  { label: 'chave privada', pattern: /-----BEGIN (RSA |EC )?PRIVATE KEY-----/ },
  { label: 'token Cloudflare/Neon aparente', pattern: /\b(CLOUDFLARE_API_TOKEN|NEON_API_KEY)\s*[:=]\s*['"]?[A-Za-z0-9_-]{20,}/ },
  { label: 'referência a importação de dados legados', pattern: /\b(legacy_import|legacyImport|import_from_legacy|cdc_from_legacy|restore_legacy)\b/i },
]

const ALLOWLIST = [/tooling[\\/]scripts[\\/]greenfield-scan\.mjs$/]

async function* walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name)) {
        yield* walk(join(dir, entry.name))
      }
      continue
    }
    yield join(dir, entry.name)
  }
}

const violations = []

for await (const file of walk(ROOT)) {
  const relativePath = relative(ROOT, file)
  if (ALLOWLIST.some((pattern) => pattern.test(relativePath))) {
    continue
  }

  if (FORBIDDEN_FILES.some((pattern) => pattern.test(relativePath))) {
    violations.push(`${relativePath} — artefato de dump/backup não pode existir no repositório novo`)
    continue
  }

  // Arquivo grande em repositório greenfield é sinal de dado colado, não de código.
  const info = await stat(file)
  if (info.size > 2_000_000) {
    violations.push(`${relativePath} — arquivo de ${Math.round(info.size / 1024)} KB; verifique se não é dado copiado`)
  }

  if (!TEXT_EXTENSIONS.has(extname(file))) {
    continue
  }

  const content = await readFile(file, 'utf8')
  for (const { label, pattern } of FORBIDDEN_CONTENT) {
    if (pattern.test(content)) {
      violations.push(`${relativePath} — ${label}`)
    }
  }
}

if (violations.length > 0) {
  console.error('Gate greenfield FALHOU:')
  for (const violation of violations) {
    console.error(`  ${violation}`)
  }
  process.exit(1)
}

console.log('Gate greenfield OK: nenhum dump, credencial ou importação de dado legado.')
