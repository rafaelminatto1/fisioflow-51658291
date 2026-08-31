#!/usr/bin/env node
/**
 * Script para enviar template "eventos_realizados_reativacao" via WhatsApp Business API
 * para todos os contatos do arquivo formulario.csv
 *
 * Requer variáveis de ambiente:
 * - WHATSAPP_ACCESS_TOKEN
 * - WHATSAPP_PHONE_NUMBER_ID
 *
 * IMPORTANTE:
 * - O flow original (1695982131474751) está DEPRECATED
 * - Flow publicado: 1604535018123187 (Message templates_eventos_realizados_r_MARKETING_69774)
 * - Precisa criar novo template com o flow publicado e atualizar o nome abaixo
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID;
const BASE_URL = "https://graph.facebook.com/v25.0";

// TODO: Atualizar após criar novo template com flow 1604535018123187
const TEMPLATE_NAME = "eventos_realizados_reativacao_v2";

if (!ACCESS_TOKEN || !PHONE_NUMBER_ID) {
  console.error("❌ Variáveis de ambiente obrigatórias não definidas:");
  console.error("   WHATSAPP_ACCESS_TOKEN");
  console.error("   WHATSAPP_PHONE_NUMBER_ID");
  console.error("\nExporte elas antes de rodar:");
  console.error("   export WHATSAPP_ACCESS_TOKEN=seu_token");
  console.error("   export WHATSAPP_PHONE_NUMBER_ID=seu_phone_id");
  process.exit(1);
}

function cleanPhone(phone: string): string {
  return phone.replace(/\D/g, "");
}

function getFirstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0];
}

function parseCSV(csvPath: string): Array<{ name: string; phone: string }> {
  const content = fs.readFileSync(csvPath, "utf-8");
  const lines = content.trim().split("\n");
  const contacts = [];

  for (let i = 1; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    const [name, phone] = line.split(",");
    if (name && phone) {
      contacts.push({
        name: name.trim(),
        phone: cleanPhone(phone.trim()),
      });
    }
  }

  return contacts;
}

async function sendTemplateMessage(to: string, firstName: string) {
  const endpoint = `${BASE_URL}/${PHONE_NUMBER_ID}/messages`;

  const videoUrl =
    "https://scontent.whatsapp.net/v/t61.29466-34/10000000_1425572846173466_4422029598713013476_n.mp4?ccb=1-7&_nc_sid=8b1bef&_nc_ohc=v8vlTdnb_TQQ7kNvwHf1Yrw&_nc_oc=AdpwywZZhP0MZP5L6VmJ1uaiFpOsGPmPfQeUpc8j2SA3MX11vITa1OHhBXtTQi1Ix4c&_nc_zt=28&_nc_ht=scontent.whatsapp.net&edm=AH51TzQEAAAA&_nc_gid=m25rasq_i7uQGNYUUojfjw&_nc_tpa=Q5bMBQLBJIpfjJSDGpdbXRnGKlQ_dp5ThBB97rZeZKFOhp0nHxkKsqx6nMkmPx5F0i90mEcZr4oJ7w0s2w&oh=01_Q5Aa5QG6M_wGtf1KvUZB1z9_Hvp6YXK26hhT2AHnfQnrK9IBdQ&oe=6ABD3DB6";

  const body = {
    messaging_product: "whatsapp",
    recipient_type: "individual",
    to,
    type: "template",
    template: {
      name: TEMPLATE_NAME,
      language: { code: "pt_BR" },
      components: [
        {
          type: "header",
          parameters: [
            {
              type: "video",
              video: { link: videoUrl },
            },
          ],
        },
        {
          type: "body",
          parameters: [],
        },
        {
          type: "button",
          sub_type: "flow",
          index: "0",
        },
      ],
    },
  };

  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${ACCESS_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  const result = await response.json();

  if (!response.ok) {
    console.error(`❌ Erro ao enviar para ${to} (${firstName}):`, result);
    return { success: false, error: result };
  }

  return { success: true, result };
}

async function main() {
  const csvPath = path.join(__dirname, "..", "formulario.csv");

  if (!fs.existsSync(csvPath)) {
    console.error(`❌ Arquivo não encontrado: ${csvPath}`);
    process.exit(1);
  }

  console.log("📋 Lendo contatos do CSV...");
  const contacts = parseCSV(csvPath);
  console.log(`✅ ${contacts.length} contatos encontrados\n`);

  let sent = 0;
  let failed = 0;

  for (const contact of contacts) {
    const firstName = getFirstName(contact.name);
    const phone = contact.phone;

    if (!phone || phone.length < 10) {
      console.log(`⚠️  Pulando ${contact.name} - telefone inválido: ${contact.phone}`);
      failed++;
      continue;
    }

    process.stdout.write(`📤 Enviando para ${firstName} (${phone})... `);
    const result = await sendTemplateMessage(phone, firstName);

    if (result.success) {
      console.log("✅");
      sent++;
    } else {
      console.log("❌");
      failed++;
    }

    await new Promise((r) => setTimeout(r, 200));
  }

  console.log("\n📊 Resumo:");
  console.log(`   ✅ Enviados: ${sent}`);
  console.log(`   ❌ Falharam: ${failed}`);
  console.log(`   📱 Total: ${contacts.length}`);
}

main().catch(console.error);