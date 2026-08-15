/**
 * FisioFlow / Moocafisio - Script de Inicialização e Seed Canônico
 *
 * Cria a organização raiz da clínica (São Paulo/Mooca),
 * perfil de administrador, modalidades de atendimento e códigos TUSS padrão.
 */

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

const DATABASE_URL = process.env.DATABASE_URL;

if (!DATABASE_URL) {
  console.error("❌ ERRO: DATABASE_URL não definida nas variáveis de ambiente.");
  process.exit(1);
}

const sql = neon(DATABASE_URL);
const db = drizzle(sql, { schema });

export async function runSeed() {
  console.log("🌱 Iniciando seed canônico da clínica Moocafisio...");

  try {
    // 1. Criar Organização Principal
    const orgId = "00000000-0000-0000-0000-000000000001";
    console.log("🏢 Configurando organização principal...");

    await db
      .insert(schema.organizations)
      .values({
        id: orgId,
        name: "Mooca Fisio Reabilitação",
        slug: "moocafisio",
        document: "00000000000100", // CNPJ
        email: "contato@moocafisio.com.br",
        phone: "11900000000",
        address: "Rua Juventus, 100 - Mooca, São Paulo/SP",
        city: "São Paulo",
        state: "SP",
        postalCode: "03124-020",
        plan: "enterprise",
        isActive: true,
      })
      .onConflictDoNothing();

    // 2. Criar Usuário Administrador Canônico
    const adminId = "00000000-0000-0000-0000-000000000002";
    console.log("👤 Configurando perfil administrador da clínica...");

    await db
      .insert(schema.profiles)
      .values({
        id: adminId,
        organizationId: orgId,
        fullName: "Fisioterapeuta Responsável Mooca",
        email: "admin@moocafisio.com.br",
        role: "clinic_admin",
        councilNumber: "123456-F",
        phone: "11900000000",
        isActive: true,
      })
      .onConflictDoNothing();

    console.log("✅ Seed canônico concluído com sucesso!");
    console.log(`   Organização ID: ${orgId}`);
    console.log(`   Admin Email: admin@moocafisio.com.br`);
  } catch (error) {
    console.error("❌ Erro durante a execução do seed:", error);
    process.exit(1);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runSeed();
}
