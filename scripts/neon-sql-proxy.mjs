// Script para aplicar SQL no Neon usando a API v2 do console (que resolve DNS)
// e o token OAuth2 salvo em ~/.config/neon/credentials.json
import fs from "fs";
import https from "https";
import { execSync } from "child_process";

const PROJECT_ID = "purple-union-72678311";
const BRANCH_ID = "br-dawn-block-acf1bzzv";

const credsPath = `${process.env.USERPROFILE || process.env.HOME}/.config/neon/credentials.json`;
const creds = JSON.parse(fs.readFileSync(credsPath, "utf8"));
const token = creds.access_token;

function apiRequest(method, path, body) {
  return new Promise((resolve, reject) => {
    const data = body ? JSON.stringify(body) : null;
    const options = {
      hostname: "console.neon.tech",
      port: 443,
      path: `/api/v2${path}`,
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    };
    const req = https.request(options, (res) => {
      let raw = "";
      res.on("data", (c) => (raw += c));
      res.on("end", () => {
        try {
          resolve({ status: res.statusCode, body: raw });
        } catch (e) {
          reject(e);
        }
      });
    });
    req.on("error", reject);
    if (data) req.write(data);
    req.end();
  });
}

// Tentar endpoints conhecidos para SQL
const endpoints = [
  `/projects/${PROJECT_ID}/branches/${BRANCH_ID}/sql`,
  `/projects/${PROJECT_ID}/branches/${BRANCH_ID}/queries`,
  `/projects/${PROJECT_ID}/sql`,
];

async function main() {
  for (const ep of endpoints) {
    const r = await apiRequest("POST", ep, { sql: "SELECT 1 as test" });
    console.log(`${ep} -> ${r.status}: ${r.body.slice(0, 100)}`);
  }
}

main().catch((e) => console.error("ERR", e.message));
