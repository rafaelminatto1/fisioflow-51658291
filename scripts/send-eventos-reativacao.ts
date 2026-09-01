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

const DEFAULT_TOKEN =
  "EAAjPUGyZBQPoBSSvc17APCPkXgE4r3ZBrmkzZBaC5CalbujWLGde0tFJmgeloNZBFAhmj8ys3lhyh9u1674s8rZBYZBZBOKbph7mdbzSYiqnzskBCGhdgVi5cmqZAOT65b23htRK1nbCD1r460rcFMKK6VD5ZCtqpIZCWAr5HozZABf5GN0MTRZCXFXpt5KCTiq9sP4RbJWymrb6jTBDoNgfym1YOvob9Tbib8OH4Tlue4prGVTNlx6r7Df03mwyZCz4ftoxdA4wonqiyUaRihLMP8bu3X7O2EeiZBSm7JYAZDZD";

const ACCESS_TOKEN = process.env.WHATSAPP_ACCESS_TOKEN || DEFAULT_TOKEN;
const PHONE_NUMBER_ID = process.env.WHATSAPP_PHONE_NUMBER_ID || "779431901927431";
const BASE_URL = "https://graph.facebook.com/v25.0";

const TEMPLATE_NAME = process.env.TEMPLATE_NAME || "juventus_reativacao_recovery";

function cleanPhone(phone: string): string {
  let digits = phone.replace(/\D/g, "");
  if (!digits) return "";

  // Se já tem DDI 55
  if (digits.startsWith("55") && (digits.length === 12 || digits.length === 13)) {
    return digits;
  }

  // DDD (2 dígitos) + 9 dígitos = 11 dígitos -> 55 + DDD + Número
  if (digits.length === 11) {
    return `55${digits}`;
  }

  // DDD (2 dígitos) + 8 dígitos = 10 dígitos -> 55 + DDD + 9 + Número
  if (digits.length === 10) {
    return `55${digits.slice(0, 2)}9${digits.slice(2)}`;
  }

  // Sem DDD (9 dígitos) -> assume DDD 11
  if (digits.length === 9) {
    return `5511${digits}`;
  }

  // Sem DDD (8 dígitos) -> assume DDD 11 + 9
  if (digits.length === 8) {
    return `55119${digits}`;
  }

  // Caso com 12 dígitos digitado com repetição (ex: 119639520066 -> 11 dígitos)
  if (digits.length === 12 && digits.startsWith("11")) {
    return `55${digits.slice(0, 11)}`;
  }

  return `55${digits}`;
}

function getFirstName(fullName: string): string {
  const clean = fullName.trim().replace(/^Dr\(a\)\.?\s+/i, "");
  const first = clean.split(/[\s.]+/)[0];
  if (!first) return "Cliente";
  return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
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
      const cleaned = cleanPhone(phone.trim());
      if (cleaned) {
        contacts.push({
          name: name.trim(),
          phone: cleaned,
        });
      }
    }
  }

  return contacts;
}

const MEDIA_ID = process.env.WHATSAPP_MEDIA_ID || "1090086773872406";

async function sendTemplateMessage(to: string, firstName: string) {
  const endpoint = `${BASE_URL}/${PHONE_NUMBER_ID}/messages`;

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
              video: { id: MEDIA_ID },
            },
          ],
        },
        {
          type: "body",
          parameters: [
            {
              type: "text",
              text: firstName,
            },
          ],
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
    return { success: false, error: result };
  }

  return { success: true, result };
}

async function main() {
  const csvFileName = process.env.CSV_FILE || "corre.csv";
  const csvPath = path.isAbsolute(csvFileName)
    ? csvFileName
    : path.join(__dirname, "..", csvFileName);

  if (!fs.existsSync(csvPath)) {
    console.error(`❌ Arquivo não encontrado: ${csvPath}`);
    process.exit(1);
  }

  console.log(`📋 Lendo contatos do CSV (${csvFileName})...`);
  const contacts = parseCSV(csvPath);
  console.log(`✅ ${contacts.length} contatos válidos encontrados para disparo\n`);

  let sent = 0;
  let failed = 0;

  for (let i = 0; i < contacts.length; i++) {
    const contact = contacts[i];
    const firstName = getFirstName(contact.name);
    const phone = contact.phone;

    process.stdout.write(`[${i + 1}/${contacts.length}] Enviando para ${firstName} (${contact.name} - ${phone})... `);
    const result = await sendTemplateMessage(phone, firstName);

    if (result.success) {
      console.log("✅ Enviado");
      sent++;
    } else {
      console.log("❌ Falha:", JSON.stringify(result.error));
      failed++;
    }

    // Delay de 300ms entre requisições para evitar rate limit
    await new Promise((r) => setTimeout(r, 300));
  }

  console.log("\n📊 Resumo do Disparo em Lote:");
  console.log(`   ✅ Enviados com sucesso: ${sent}`);
  console.log(`   ❌ Falhas: ${failed}`);
  console.log(`   📱 Total processados: ${contacts.length}`);
}

main().catch(console.error);