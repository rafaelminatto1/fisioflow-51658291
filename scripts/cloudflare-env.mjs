import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import fs from 'node:fs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const ENV_FILE = path.join(ROOT_DIR, '.env.cloudflare.local');

if (fs.existsSync(ENV_FILE)) {
  config({ path: ENV_FILE });
}

const args = process.argv.slice(2);
if (args.length === 0) {
  console.error('No command provided.');
  process.exit(1);
}

const [command, ...commandArgs] = args;

const result = spawnSync(command, commandArgs, {
  stdio: 'inherit',
  shell: true,
  env: process.env,
});

if (result.error) {
  console.error(result.error);
  process.exit(1);
}

process.exit(result.status ?? 0);
