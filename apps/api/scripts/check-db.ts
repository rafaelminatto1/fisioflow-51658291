import { neon } from "@neondatabase/serverless";

async function main() {
  const url = "postgresql://neondb_owner:npg_9mjgnbtzsA6E@ep-wandering-bonus-acj4zwvo-pooler.sa-east-1.aws.neon.tech/neondb?sslmode=require";
  const sql = neon(url);
  const profiles = await sql`SELECT id, email, organization_id, user_id FROM profiles LIMIT 5`;
  console.log("PROFILES:", profiles);
  const patients = await sql`SELECT count(*) as count, organization_id FROM patients GROUP BY organization_id`;
  console.log("PATIENTS:", patients);
  const apps = await sql`SELECT count(*) as count, organization_id FROM appointments GROUP BY organization_id`;
  console.log("APPOINTMENTS:", apps);
}

main().catch(console.error);
