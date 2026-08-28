// Aplica migration no Neon usando psql com a senha real obtida via API
import { execSync } from "child_process";
import https from "https";
import fs from "fs";

const PSQL = "C:\\Program Files\\PostgreSQL\\17\\bin\\psql.exe";
const PROJECT_ID = "purple-union-72678311";
const BRANCH_ID = "br-dawn-block-acf1bzzv";
const migrationFile = process.argv[2];
const dropFirst = process.argv.includes("--drop");

if (!migrationFile) {
  console.error("Uso: node scripts/apply-migration-psql.mjs <arquivo.sql> [--drop]");
  process.exit(1);
}

const credsPath = `${process.env.USERPROFILE || process.env.HOME}/.config/neon/credentials.json`;
const token = JSON.parse(fs.readFileSync(credsPath, "utf8")).access_token;

function getPassword() {
  return new Promise((resolve, reject) => {
    const options = {
      hostname: "console.neon.tech",
      port: 443,
      path: `/api/v2/projects/${PROJECT_ID}/branches/${BRANCH_ID}/roles/neondb_owner/reveal_password`,
      method: "GET",
      headers: { Authorization: `Bearer ${token}` },
    };
    const req = https.request(options, (res) => {
      let raw = "";
      res.on("data", (c) => (raw += c));
      res.on("end", () => {
        try {
          resolve(JSON.parse(raw).password);
        } catch (e) {
          reject(new Error(raw));
        }
      });
    });
    req.on("error", reject);
    req.end();
  });
}

async function main() {
  const password = await getPassword();
  const connStr = `postgresql://neondb_owner:${password}@ep-wandering-bonus-acj4zwvo-cm4.sa-east-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require`;

  if (dropFirst) {
    console.log("Dropping existing tables...");
    execSync(
      `"${PSQL}" "${connStr}" -c "DROP TABLE IF EXISTS procedure_catalog CASCADE; DROP TABLE IF EXISTS exercise_catalog CASCADE;"`,
      { stdio: "inherit" },
    );
  }

  console.log(`Aplicando ${migrationFile}...`);
  execSync(`"${PSQL}" "${connStr}" -v ON_ERROR_STOP=1 -f "${migrationFile}"`, {
    stdio: "inherit",
  });
  console.log("OK");
}

main().catch((e) => {
  console.error("ERRO:", e.message);
  process.exit(1);
});
