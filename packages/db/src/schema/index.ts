/**
 * FisioFlow Database Schema
 *
 * Export all tables and relations for Drizzle ORM
 * Database: Neon PostgreSQL (AWS São Paulo / sa-east-1)
 */

// Patients & Medical Records (RF01.2)
export * from "./patients";

// Consentimentos LGPD (append-only, com valor probatório)
export * from "./consents";

// Core / Legacy
export * from "./organizations";

// Appointments & Calendar (RF02)
export * from "./appointments";

// Sessions & SOAP (RF01.3, RF01.4)
export * from "./sessions";

// Exercises, Categories & Favorites
export * from "./exercises";

// Treatment Protocols
export * from "./protocols";

// Wiki / Knowledge Base
export * from "./wiki";
export * from "./knowledge-curation";
export * from "./articles";

// Gamification & Engagement
export * from "./gamification";

// Evaluation Templates
export * from "./evaluation_templates";

// Premium Task Management & Accountability
export * from "./tasks";

// Connected Notes Workspace
export * from "./notes";

// Financial & Billing
export * from "./financial";

// Clinical Resources & Patient Details
export * from "./clinical";
export * from "./clinical_intelligence";

// Exercise Templates & Item Packages
export * from "./templates";

// Document Digital Signatures (R8.2) — hash forense, soft-revoke, LGPD
export * from "./documentSignatures";

// Corporate Announcements & Policies
export * from "./announcements";

// Jules AI - PR Reviews & Learnings
export * from "./jules";

// Biomechanics & Gait Analysis (RF01.6)
export * from "./biomechanics";

// WhatsApp Shared Inbox
export * from "./whatsapp-inbox";

// Pre-cadastro (Digital Admission)
export * from "./precadastro";

// Patient Portal (Authentication & Adherence)
export * from "./portal";

// AI Studio Features
export * from "./ai_studio";

// Media & Gallery
export * from "./media";
export * from "./patient-media";
export * from "./trusted-device-leases";
export * from "./note-sync-operations";

// Agenda Appearance — per-user/org appearance profile (cloud sync)
export * from "./userAgendaAppearance";

// Audit & Compliance (LGPD)
export * from "./audit";
export * from "./approvalRequests";
export * from "./copilotConversations";
export * from "./agentChat";
export * from "./browserRun";

// Supervisor Portal (R5 Fase 2) — audit log + MFA secrets
export * from "./supervisor";

// Business Intelligence & Predictive Analytics
export * from "./analytics";


// CRM Hub Unificado (contacts + activities + scores)
export * from "./contacts";

// Push Notifications
export * from "./notifications";

// Messaging & Chat
export * from "./messaging";
export * from "./ml";

// Partnerships & Convênios
export * from "./partnerships";

// Patient Portal (R5) — sessões de magic-link do portal público
export * from "./patientPortal";

// Patient Search (R8.1) — embeddings semânticos por paciente (pgvector)
export * from "./patientSearch";

// Recurrence (R7) — RRULE-based recurring appointment series
export * from "./recurrence";
