// Gera PGURL (connection string não-pooler) e salva em scripts/parse-clinical-notes/.env.local
import https from "https";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PROJECT_ID = "purple-union-72678311";
const BRANCH_ID = "br-dawn-block-acf1bzzv";
const credsPath = path.join(process.env.USERPROFILE || process.env.HOME, ".config/neon/credentials.json");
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
  const outPath = path.join(__dirname, "parse-clinical-notes", ".env.local");
  fs.writeFileSync(outPath, `PGURL=${connStr}\n`);
  console.log("PGURL salvo em", outPath);
}

main().catch((e) => {
  console.error("ERRO:", e.message);
  process.exit(1);
});
