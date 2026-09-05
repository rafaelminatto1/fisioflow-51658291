import { Hono } from "hono";
import { logger } from "hono/logger";
import { secureHeaders } from "hono/secure-headers";
import type { Env } from "./types/env";
import type { CustomVariables } from "./middleware/requestId";
import { errorHandler } from "./middleware/errorHandler";
import { requestIdMiddleware } from "./middleware/requestId";
import { exercisesRoutes } from "./routes/exercises";
import { proceduresRoutes } from "./routes/procedures";
import { exerciseCatalogRoutes } from "./routes/exerciseCatalog";
import { protocolsRoutes } from "./routes/protocols";
import { wikiRoutes } from "./routes/wiki";
import { wikiCurationRoutes } from "./routes/wikiCuration";
import { articlesRoutes } from "./routes/articles";
import { notesRoutes } from "./routes/notes";
import { knowledgeRoutes } from "./routes/knowledge";
  import { papersRoutes } from "./routes/papers";
  import { templatesRoutes } from "./routes/templates";
import { sessionsRoutes } from "./routes/sessions";
import { mediaRoutes } from "./routes/media";
import { patientsRoutes } from "./routes/patients";
import { appointmentsRoutes } from "./routes/appointments";
import { authRoutes } from "./routes/auth";
import { documentsRoutes } from "./routes/documents";
import { examsRoutes } from "./routes/exams";
import { medicalRequestsRoutes } from "./routes/medicalRequests";
import { patientMediaRoutes } from "./routes/patientMedia";
import { goalsRoutes } from "./routes/goals";
import { profileRoutes } from "./routes/profile";
import { doctorsRoutes } from "./routes/doctors";
import { goalProfilesRoutes } from "./routes/goalProfiles";
import { financialRoutes } from "./routes/financial";
import { financialAnalyticsRoutes } from "./routes/financial-analytics";
import { schedulingRoutes } from "./routes/scheduling";
import { crmRoutes } from "./routes/crm";
import { contactsRoutes } from "./routes/contacts";
import { crmAutomationsRoutes } from "./routes/crmAutomations";
import { npsRoutes, npsPublicRoutes } from "./routes/nps";
import { referralsRoutes } from "./routes/referrals";
import { clinicalRoutes } from "./routes/clinical";
import clinicalPlateauRoutes from "./routes/clinical/plateau";
import clinicalDischargeRoutes from "./routes/clinical/discharge";
import clinicalGoalsRoutes from "./routes/clinical/goals";
import clinicalSearchRoutes from "./routes/clinical/search";
import clinicalIntakeRoutes from "./routes/clinical/intake";
import clinicalPendenciesRoutes from "./routes/clinical/pendencies";
import backfillEmbeddingsRoutes from "./routes/admin/backfill-embeddings";
import backfillEvaluationsRoutes from "./routes/admin/backfill-evaluations";
import { notificationsRoutes } from "./routes/notifications";
import { eventosRoutes } from "./routes/eventos";
import { auditRoutes } from "./routes/auditRoutes";
import { analyticsRoutes } from "./routes/analytics";
import analyticsOperationalRoutes from "./routes/analytics/operational";
import analyticsRecordQualityRoutes from "./routes/analytics/recordQuality";
import analyticsInternsRoutes from "./routes/analytics/interns";
import analyticsClinicalPatternsRoutes from "./routes/analytics/clinicalPatterns";
import eventsLakeRoutes from "./routes/eventsLake";
import { evolutionRoutes } from "./routes/evolution";
import { evaluationFormsRoutes } from "./routes/evaluationForms";
import { organizationsRoutes } from "./routes/organizations";
import { organizationMembersRoutes } from "./routes/organizationMembers";
import { notificationPreferencesRoutes } from "./routes/notificationPreferences";
import { prestadoresRoutes } from "./routes/prestadores";
import { recibosRoutes } from "./routes/recibos";
import { feriadosRoutes } from "./routes/feriados";
import { pushSubscriptionsRoutes } from "./routes/pushSubscriptions";
import { automationRoutes } from "./routes/automation";
import { gamificationNotificationsRoutes } from "./routes/gamificationNotifications";
import { gamificationRoutes } from "./routes/gamification";
import { exerciseVideosRoutes } from "./routes/exerciseVideos";
import { exerciseSessionsRoutes } from "./routes/exerciseSessions";
import { timeEntriesRoutes } from "./routes/timeEntries";
import { whatsappRoutes } from "./routes/whatsapp";
import { whatsappWebhookRoutes } from "./routes/whatsapp-webhook";
import { instagramWebhookRoutes } from "./routes/instagram-webhook";
import { whatsappFlowsRoutes } from "./routes/whatsapp-flows";
import { webchatRoutes } from "./routes/webchat";
import { whatsappInboxRoutes } from "./routes/whatsapp-inbox";
import { precadastroRoutes } from "./routes/precadastro";
import { telemedicineRoutes } from "./routes/telemedicine";
import { imageProcessorRoutes } from "./routes/imageProcessor";
import { calendarRoutes } from "./routes/calendar";
import { projectsRoutes } from "./routes/projects";
import { reportsRoutes } from "./routes/reports";
import { publicBookingRoutes } from "./routes/publicBooking";
import { integrationsRoutes } from "./routes/integrations";
import { securityRoutes } from "./routes/security";
import { communicationsRoutes } from "./routes/communications";
import { innovationsRoutes } from "./routes/innovations";
import { tarefasRoutes } from "./routes/tarefas";
import { invitationsRoutes } from "./routes/invitations";
import { satisfactionSurveysRoutes } from "./routes/satisfactionSurveys";
import { wearablesRoutes } from "./routes/wearables";
import { documentSignaturesRoutes } from "./routes/documentSignatures";
import { treatmentCyclesRoutes } from "./routes/treatmentCycles";
import { evolutionVersionsRoutes } from "./routes/evolutionVersions";
import { exercisePlansRoutes } from "./routes/exercisePlans";
import { activityLabRoutes } from "./routes/activityLab";
import { marketingRoutes } from "./routes/marketing";
import { biomechanicsRoutes } from "./routes/biomechanics";
import { syncRoutes } from "./routes/sync";
import { aiRoutes } from "./routes/ai";
import { aiAgentsRoutes } from "./routes/ai-agents";
import { aiStudioRoutes } from "./routes/ai-studio";
import { agentChatRoutes } from "./routes/agentChat";
import { fcmTokensRoutes } from "./routes/fcmTokens";
import { webhooksRoutes } from "./routes/webhooks";
import { patientPortalRoutes } from "./routes/patientPortal";
import { patientAssistantRoutes } from "./routes/patientAssistant";
import { trustedDevicesRoutes } from "./routes/trustedDevices";
import { clinicalDocsRoutes } from "./routes/clinicalDocs";
import { messagingRoutes } from "./routes/messaging";
import { boardsRoutes } from "./routes/boards";
import { standardizedTestsRoutes } from "./routes/standardizedTests";
import { commissionsRoutes } from "./routes/commissions";
import { nfseRoutes } from "./routes/nfse";
import { packagesRoutes } from "./routes/packages";
import { groupsRoutes } from "./routes/groups";
import { inventoryRoutes } from "./routes/inventory";
import { staffSchedulesRoutes } from "./routes/staffSchedules";
import { announcementsRoutes } from "./routes/announcements";
import { adminSeedTemplatesRoutes } from "./routes/admin/seed-templates";
import { triggerDigitalTwinRoutes } from "./routes/admin/trigger-digital-twin";
import backfillExtractionsRoutes from "./routes/admin/backfill-extractions";
import { triggerSessionArchiveRoutes } from "./routes/admin/trigger-session-archive";
import { sloMetricsRoutes } from "./routes/admin/slo-metrics";
import { dlqReplayRoutes } from "./routes/admin/dlq-replay";
import { cloudflareControlRoutes } from "./routes/admin/cloudflare-control";
import { searchRoutes } from "./routes/search";
import { reportsPdfRoutes } from "./routes/reportsPdf";
import { eventsRoutes as businessEventsRoutes } from "./routes/events";
import { wgerRoutes } from "./routes/wger";
import { autocompleteRoutes } from "./routes/autocomplete";
import evidenceRoutes from "./routes/evidence";
import evidenceWorkspaceRoutes from "./routes/evidenceWorkspace";
import copilotRoutes from "./routes/copilot";
import copilotApprovalsRoutes from "./routes/copilotApprovals";
import copilotConversationsRoutes from "./routes/copilotConversations";
import { qaRoutes } from "./routes/qa";
import { visualQARoutes } from "./routes/visualQA";
import briefingRoutes from "./routes/briefing";
import exerciseImportRoutes from "./routes/exercise-import";
import aiSearchApp from "./routes/aiSearch";
import { aiConfigRoutes } from "./routes/ai-config";
import { aiClinicalSearchRoutes } from "./routes/ai-clinical-search";
import { agendaAppearanceRoutes } from "./routes/agendaAppearance";
import { fisioBrainRoutes } from "./routes/fisiobrain";
import { agentMemoryRoutes } from "./routes/agentMemory";
import { cloudflareAnalyticsRoutes } from "./routes/cloudflareAnalytics";
import { clinicMetricsRoutes } from "./routes/clinicMetrics";
import { marketBenchmarkRoutes } from "./routes/marketBenchmark";
import { churnPredictionRoutes } from "./routes/churnPrediction";
import partnershipsRoutes from "./routes/partnerships";
import { enterpriseRoutes } from "./routes/enterprise-bi";
import { aiInsightsRoutes } from "./routes/ai-insights";
import { lgpdRoutes } from "./routes/lgpd";
import { importRoutes } from "./routes/import";
import { postDischargeReactivationRoutes } from "./routes/postDischargeReactivation";
import { journalClubRoutes } from "./routes/journalClub";
import { scientificRadarRoutes } from "./routes/scientificRadar";
import externalPortalsRoutes from "./routes/externalPortals";
import supervisorRoutes from "./routes/supervisor";
import { patientPortalWebRoutes } from "./routes/patientPortalWeb";
import { publicPatientCalendar } from "./routes/publicPatientCalendar";
import { patientCalendarOAuthRoutes } from "./routes/patientCalendarOAuth";
import { patientCalendarSyncRoutes } from "./routes/patientCalendarSync";
import { patientCalendarPreferencesRoutes } from "./routes/patientCalendarPreferences";
import { recurrenceRoutes } from "./routes/recurrence";
import { evidenceToProtocolRoutes } from "./routes/evidenceToProtocol";
import { dataApiRoutes } from "./routes/dataApi";
import { patientSearchRoutes } from "./routes/patientSearch";
import { clinicalMcpRoutes } from "./mcp/clinicalMcpAgent";
import { verifyToken } from "./lib/auth";
import { getRawSql } from "./lib/db";
import { routeAgentRequest } from "agents";
import { getServerByName } from "partyserver";
import { analyticsMiddleware } from "./lib/analytics";
import { observabilityMiddleware } from "./lib/observability/tracing";
import { healthRoutes } from "./routes/health";
import { adminMetricsRoutes } from "./routes/adminMetrics";
import { logEvent } from "./lib/logger";

import { cors } from "hono/cors";
import { handleWhatsAppInboundQueue } from "./queues/whatsapp-inbound";
import { handleWhatsAppDLQ } from "./queues/whatsapp-dlq";

const app = new Hono<{ Bindings: Env; Variables: CustomVariables }>();

function isSensitiveScannerPath(pathname: string): boolean {
  return pathname === "/.git" || pathname.startsWith("/.git/");
}

function isSuspiciousRootProbe(pathname: string, method: string): boolean {
  return pathname === "/" && method === "GET";
}

function parseAllowedOrigins(value?: string): string[] {
  return (value ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function resolveCorsOrigin(origin: string | undefined, env: Env): string | undefined {
  const allowedOrigins = parseAllowedOrigins(env.ALLOWED_ORIGINS);
  if (allowedOrigins.length === 0) return undefined;

  if (allowedOrigins.includes("*")) {
    return origin;
  }

  if (!origin) return undefined;
  return allowedOrigins.includes(origin) ? origin : undefined;
}

// CORS: usa allowlist de ambiente; wildcard só é aceito fora de produção.
app.use(
  "*",
  cors({
    origin: (origin, c) => resolveCorsOrigin(origin, c.env),
    allowMethods: ["GET", "POST", "PUT", "DELETE", "OPTIONS", "PATCH"],
    allowHeaders: [
      "Content-Type",
      "Authorization",
      "X-Requested-With",
      "Accept",
      "Cookie",
      "X-Neon-Auth-Token",
      "X-Request-ID",
      "Idempotency-Key",
      "idempotency-key",
    ],
    credentials: true,
    maxAge: 86400,
  }),
);

app.use("*", logger());
app.use(
  "*",
  secureHeaders({
    strictTransportSecurity: "max-age=63072000; includeSubDomains; preload",
    xFrameOptions: "DENY",
    xContentTypeOptions: "nosniff",
    referrerPolicy: "strict-origin-when-cross-origin",
    contentSecurityPolicy: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'", "'unsafe-inline'"],
      imgSrc: ["'self'", "data:", "https:"],
      connectSrc: ["'self'"],
      fontSrc: ["'self'", "data:"],
      objectSrc: ["'none'"],
      mediaSrc: ["'self'"],
      frameSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
    },
    permissionsPolicy: {
      camera: ["self"],
      microphone: ["self"],
      geolocation: ["self"],
      payment: [],
      usb: [],
      accelerometer: [],
      gyroscope: ["self"],
      magnetometer: [],
    },
    crossOriginOpenerPolicy: "same-origin",
    crossOriginResourcePolicy: "cross-origin",
  }),
);
app.use("*", requestIdMiddleware);

// ===== CLOUDFLARE EDGE CACHE CONTROL MIDDLEWARE =====
app.use("*", async (c, next) => {
  await next();
  const path = c.req.path;
  if (path === "/api/health" || path.startsWith("/api/public/")) {
    c.header("Cache-Control", "public, max-age=300, stale-while-revalidate=60");
  } else if (path.startsWith("/api/")) {
    c.header("Cache-Control", "private, no-cache, no-store, must-revalidate");
    c.header("Vary", "Authorization, Cookie");
  }
});
// Analytics Engine — instrumentação automática de todas as rotas (fire-and-forget)
app.use("*", (c, next) => analyticsMiddleware(c.env)(c, next));

// R5 Fase 4 — tracing + métricas automáticas (api.request.count / duration_ms)
app.use("*", observabilityMiddleware());

// ===== HEALTH & DB DIAGNOSTIC =====
// /api/health, /api/health/ready e /api/health/metrics vêm de ./routes/health (R5).
// /api/health/db continua inline (diagnóstico de conexão SQL, fora do RLS).

app.get("/api/health/db", async (c) => {
  try {
    const sql = getRawSql(c.env);
    const result = await sql("SELECT 1 as connection_test");
    return c.json({ status: "connected", rows: result.rows });
  } catch (error: any) {
    console.error("[Health/DB] Connection Error:", error);
    return c.json({ status: "error", message: error.message }, 500);
  }
});

// Schema inspection removida — expunha metadados sensíveis da tabela patients sem autenticação

// ===== ROTAS =====
const apiRoutes = [
  ["/api/ai-trigger-dt", triggerDigitalTwinRoutes],
  ["/api/admin/backfill-extractions", backfillExtractionsRoutes],
  ["/api/admin/trigger-session-archive", triggerSessionArchiveRoutes],
  ["/api/admin/slo-metrics", sloMetricsRoutes],
  ["/api/admin/cloudflare-control", cloudflareControlRoutes],
  ["/api/admin/metrics", adminMetricsRoutes],
  ["/api/health", healthRoutes],
  ["/api/ai-clinical-search", aiClinicalSearchRoutes],
  ["/api/exercises", exercisesRoutes],
  ["/api/procedures", proceduresRoutes],
  ["/api/exercise-catalog", exerciseCatalogRoutes],
  ["/api/protocols", protocolsRoutes],
  ["/api/wiki-curation", wikiCurationRoutes],
  ["/api/wiki", wikiRoutes],
  ["/api/articles", articlesRoutes],
  ["/api/notes", notesRoutes],
  ["/api/trusted-devices", trustedDevicesRoutes],
  ["/api/knowledge", knowledgeRoutes],
  ["/api/papers", papersRoutes],
  ["/api/templates", templatesRoutes],
  ["/api/sessions", sessionsRoutes],
  ["/api/auth", authRoutes],
  ["/api/media", mediaRoutes],
  ["/api/patients", patientsRoutes],
  ["/api/appointments", appointmentsRoutes],
  ["/api/post-discharge", postDischargeReactivationRoutes],
  ["/api/import", importRoutes],
  ["/api/documents", documentsRoutes],
  ["/api/exams", examsRoutes],
  ["/api/medical-requests", medicalRequestsRoutes],
  ["/api/patient-media", patientMediaRoutes],
  ["/api/goals", goalsRoutes],
  ["/api/profile", profileRoutes],
  ["/api/doctors", doctorsRoutes],
  ["/api/goal-profiles", goalProfilesRoutes],
  ["/api/financial-analytics", financialAnalyticsRoutes],
  ["/api/financial", financialRoutes],
  ["/api/partnerships", partnershipsRoutes],
  ["/api/scheduling", schedulingRoutes],
  ["/api/crm", crmRoutes],
  ["/api/contacts", contactsRoutes],
  ["/api/crm-automations", crmAutomationsRoutes],
  ["/api/nps", npsRoutes],
  ["/api/public-nps", npsPublicRoutes],
  ["/api/referrals", referralsRoutes],
  ["/api/clinical", clinicalRoutes],
  ["/api/clinical", clinicalPlateauRoutes],
  ["/api/clinical", clinicalDischargeRoutes],
  ["/api/clinical", clinicalGoalsRoutes],
  ["/api/clinical", clinicalSearchRoutes],
  ["/api/clinical", clinicalIntakeRoutes],
  ["/api/clinical", clinicalPendenciesRoutes],
  ["/api/admin/backfill-embeddings", backfillEmbeddingsRoutes],
  ["/api/admin/backfill-evaluations", backfillEvaluationsRoutes],
  ["/api/notifications", notificationsRoutes],
  ["/api/communications", communicationsRoutes],
  ["/api/organizations", organizationsRoutes],
  ["/api/organization-members", organizationMembersRoutes],
  ["/api/evolution", evolutionRoutes],
  ["/api/evaluation-forms", evaluationFormsRoutes],
  ["/api/notification-preferences", notificationPreferencesRoutes],
  ["/api/prestadores", prestadoresRoutes],
  ["/api/recibos", recibosRoutes],
  ["/api/feriados", feriadosRoutes],
  ["/api/push-subscriptions", pushSubscriptionsRoutes],
  ["/api/automation", automationRoutes],
  ["/api/gamification-notifications", gamificationNotificationsRoutes],
  ["/api/gamification", gamificationRoutes],
  ["/api/exercise-videos", exerciseVideosRoutes],
  ["/api/exercise-sessions", exerciseSessionsRoutes],
  ["/api/time-entries", timeEntriesRoutes],
  ["/api/whatsapp", whatsappRoutes],
  ["/api/whatsapp/webhook", whatsappWebhookRoutes],
  ["/api/instagram/webhook", instagramWebhookRoutes],
  ["/api/webchat", webchatRoutes],
  ["/api/whatsapp/inbox", whatsappInboxRoutes],
  ["/api/whatsapp/flows", whatsappFlowsRoutes],
  ["/api/precadastro", precadastroRoutes],
  ["/api/autocomplete", autocompleteRoutes],
  ["/api/telemedicine", telemedicineRoutes],
  ["/api/image-processor", imageProcessorRoutes],
  ["/api/calendar", calendarRoutes],
  ["/api/projects", projectsRoutes],
  ["/api/reports", reportsRoutes],
  ["/api/public-booking", publicBookingRoutes],
  ["/api/integrations", integrationsRoutes],
  ["/api/security", securityRoutes],
  ["/api/treatment-cycles", treatmentCyclesRoutes],
  ["/api/evolution-versions", evolutionVersionsRoutes],
  ["/api/exercise-plans", exercisePlansRoutes],
  ["/api/activity-lab", activityLabRoutes],
  ["/api/patient-portal", patientPortalRoutes],
  ["/api/public/calendar", publicPatientCalendar],
  ["/api/patient/calendar", patientCalendarOAuthRoutes],
  ["/api/patient/calendar/sync", patientCalendarSyncRoutes],
  ["/api/recurrence", recurrenceRoutes],
  ["/api/patient/assistant", patientAssistantRoutes],
  ["/api/clinical-docs", clinicalDocsRoutes],
  ["/api/audit-logs", auditRoutes],
  ["/api/analytics", analyticsRoutes],
  ["/api/analytics", analyticsOperationalRoutes],
  ["/api/analytics", analyticsRecordQualityRoutes],
  ["/api/analytics", analyticsInternsRoutes],
  ["/api/analytics", analyticsClinicalPatternsRoutes],
  ["/api/events-lake", eventsLakeRoutes],
  ["/api/insights", analyticsRoutes],
  ["/api", eventosRoutes],
  ["/api/innovations", innovationsRoutes],
  ["/api/tarefas", tarefasRoutes],
  ["/api/invitations", invitationsRoutes],
  ["/api/satisfaction-surveys", satisfactionSurveysRoutes],
  ["/api/wearables", wearablesRoutes],
  ["/api/document-signatures", documentSignaturesRoutes],
  ["/api/marketing", marketingRoutes],
  ["/api/biomechanics", biomechanicsRoutes],
  ["/api/sync", syncRoutes],
  ["/api/ai", aiRoutes],
  ["/api/ia-studio", aiStudioRoutes],
  ["/api/agents", aiAgentsRoutes],
  ["/api/fcm-tokens", fcmTokensRoutes],
  ["/api/webhooks", webhooksRoutes],
  ["/api/messaging", messagingRoutes],
  ["/api/boards", boardsRoutes],
  ["/api/standardized-tests", standardizedTestsRoutes],
  ["/api/clinic-metrics", clinicMetricsRoutes],
  ["/api/commissions", commissionsRoutes],
  ["/api/nfse", nfseRoutes],
  ["/api/packages", packagesRoutes],
  ["/api/groups", groupsRoutes],
  ["/api/inventory", inventoryRoutes],
  ["/api/staff-schedules", staffSchedulesRoutes],
  ["/api/announcements", announcementsRoutes],
  ["/api/admin/seed-templates", adminSeedTemplatesRoutes],
  ["/api/admin/dlq", dlqReplayRoutes],
  ["/api/search", searchRoutes],
  ["/api/reports/pdf", reportsPdfRoutes],
  ["/api/events", businessEventsRoutes],
  ["/api/activities", businessEventsRoutes],
  ["/api/ai-search", aiSearchApp],
  ["/api/ai-config", aiConfigRoutes],
  ["/api/v1/user", agendaAppearanceRoutes],
  ["/api/fisiobrain", fisioBrainRoutes],
  ["/api/agent-memory", agentMemoryRoutes],
  ["/api/cloudflare-analytics", cloudflareAnalyticsRoutes],
  ["/api/ai-insights", aiInsightsRoutes],
  ["/api/lgpd", lgpdRoutes],
  ["/api/enterprise", enterpriseRoutes],
  ["/api/wger", wgerRoutes],
  ["/api/evidence", evidenceRoutes],
  ["/api/evidence-workspace", evidenceWorkspaceRoutes],
  ["/api/exercise-import", exerciseImportRoutes],
  ["/api/copilot", copilotRoutes],
  ["/api/copilot/approvals", copilotApprovalsRoutes],
  ["/api/copilot/conversations", copilotConversationsRoutes],
  ["/api/agent", agentChatRoutes],
  ["/api/qa", qaRoutes],
  ["/api/visual-qa", visualQARoutes],
  ["/api/briefing", briefingRoutes],
  ["/api/benchmark", marketBenchmarkRoutes],
  ["/api/churn-prediction", churnPredictionRoutes],
  ["/api/journal-club", journalClubRoutes],
  ["/api/mcp", clinicalMcpRoutes],
  ["/api/scientific-radar", scientificRadarRoutes],
  ["/api/supervisor", supervisorRoutes],
  ["/api/external-portals", externalPortalsRoutes],
    ["/api/evidence-to-protocol", evidenceToProtocolRoutes],
    ["/api/data-api", dataApiRoutes],
    ["/api/patient-search", patientSearchRoutes],
  ] as const;

apiRoutes.forEach(([path, router]) => {
  app.route(path, router as any);
});

// Portal público do paciente (R5): /portal/:slug, /portal/:slug/magic-link e
// /portal/mutate. NÃO passa por /api/* porque é rota pública sem auth —
// fica na raiz pra que o prefixo /api não apareça em URLs compartilháveis.
app.route("/portal", patientPortalWebRoutes as any);

// REALTIME
app.get("/api/realtime", async (c) => {
  if (c.req.header("Upgrade") !== "websocket") return c.json({ error: "Upgrade required" }, 400);
  const token = c.req.query("token");
  if (!token) return c.json({ error: "Token required" }, 401);
  const authUser = await verifyToken(c, c.env);
  if (!authUser) return c.json({ error: "Invalid token" }, 401);
  const id = c.env.ORGANIZATION_STATE.idFromName(authUser.organizationId);
  const obj = c.env.ORGANIZATION_STATE.get(id);
  // Durable Object espera path /ws com userId e orgId
  const wsUrl = new URL(c.req.url);
  wsUrl.pathname = "/ws";
  wsUrl.searchParams.set("userId", authUser.uid);
  wsUrl.searchParams.set("orgId", authUser.organizationId);
  return obj.fetch(new Request(wsUrl.toString(), c.req.raw));
});

// ERROR HANDLER (BLINDADO COM CORS)
app.onError(errorHandler);

import { handleScheduled } from "./cron";
import { handleQueue } from "./queue";
export { OrganizationState } from "./lib/realtime";
// PatientAgentSql/ClinicAgentSql: DOs SQLite (Agents SDK exige SQLite). As classes KV antigas
// (PatientAgent/ClinicAgent) ficaram órfãs no #207 e são deletadas agora (migration v12), em
// deploy separado da troca de binding (CF code 10061 proíbe deletar+repontar no mesmo deploy).
export { PatientAgent as PatientAgentSql } from "./agents/PatientAgent";
export { AssessmentLiveSession } from "./agents/AssessmentLiveSession";
export { ClinicAgent as ClinicAgentSql } from "./agents/ClinicAgent";
export { VoiceScribeAgent } from "./agents/VoiceScribeAgent";
export {
  EvolutionCollaborationSql,
} from "./agents/EvolutionCollaboration";
export { NotesCollaboration } from "./agents/NotesCollaboration";
export { BiomechanicsPoseContainer } from "./containers/BiomechanicsPoseContainer";

export { SessionSummaryWorkflow } from "./workflows/sessionSummary";
export {
  AppointmentReminderWorkflow,
  PatientOnboardingWorkflow,
  NFSeWorkflow,
  HEPComplianceWorkflow,
  PatientDischargeWorkflow,
  PatientReengagementWorkflow,
  PatientDigitalTwinWorkflow,
  WikiSyncWorkflow,
  KnowledgeSyncWorkflow,
  BiomechanicsAnalysisWorkflow,
  AutomationExecutor,
} from "./workflows";

// Hono RPC — exporta o tipo da app para type-safe client no frontend
export type AppType = typeof app;

/**
 * WebSocket upgrades precisam ser tratados ANTES do middleware Hono para que os
 * headers do middleware (CORS, secureHeaders) não corrompam a resposta 101.
 */
async function handleRealtimeWS(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const token = url.searchParams.get("token");
  if (!token)
    return new Response(JSON.stringify({ error: "Token required" }), {
      status: 401,
    });

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const authUser = await verifyToken(
    {
      req: {
        header: () => undefined,
        query: (k: string) => (k === "token" ? token : undefined),
      },
    } as any,
    env,
  );
  if (!authUser)
    return new Response(JSON.stringify({ error: "Invalid token" }), {
      status: 401,
    });

  const id = env.ORGANIZATION_STATE.idFromName(authUser.organizationId);
  const obj = env.ORGANIZATION_STATE.get(id);
  const wsUrl = new URL(request.url);
  wsUrl.pathname = "/ws";
  wsUrl.searchParams.set("userId", authUser.uid);
  wsUrl.searchParams.set("orgId", authUser.organizationId);
  return obj.fetch(new Request(wsUrl.toString(), request));
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    const pathname = new URL(request.url).pathname;
    const method = request.method;
    const cf = request.cf as any;
    const botManagement = cf?.botManagement as
      | { score?: number; verifiedBot?: boolean }
      | undefined;

    const requestContext = {
      requestId: request.headers.get("X-Request-ID") ?? crypto.randomUUID(),
      userAgent: request.headers.get("User-Agent") ?? undefined,
      referer: request.headers.get("Referer") ?? undefined,
      ip: request.headers.get("CF-Connecting-IP") ?? undefined,
      cfRay: request.headers.get("CF-Ray") ?? undefined,
      country: cf?.country ?? undefined,
      colo: cf?.colo ?? undefined,
      asn: cf?.asn ?? undefined,
      asOrganization: cf?.asOrganization ?? undefined,
      botScore: botManagement?.score ?? undefined,
      verifiedBot: botManagement?.verifiedBot ?? undefined,
    };

    if (isSensitiveScannerPath(pathname)) {
      ctx.waitUntil(
        logEvent(env, ctx, {
          level: "warn",
          message: "blocked_sensitive_scanner_path",
          event: "blocked_scanner",
          path: pathname,
          method,
          ...requestContext,
        }),
      );
      return new Response("Forbidden", {
        status: 403,
        headers: {
          "Content-Type": "text/plain; charset=UTF-8",
          "Cache-Control": "no-store",
        },
      });
    }

    if (isSuspiciousRootProbe(pathname, method)) {
      ctx.waitUntil(
        logEvent(env, ctx, {
          level: "info",
          message: "root_probe",
          event: "root_probe",
          path: pathname,
          method,
          ...requestContext,
        }),
      );
    }

    // 1. Roteamento de Agentes (Cloudflare Agents SDK) - Intercepta /agents/*
    const agentResponse = await routeAgentRequest(request, env);
    if (agentResponse) return agentResponse;

    // WebSocket upgrades: bypass Hono middleware (evita corrupção da resposta 101)
    if (request.headers.get("Upgrade") === "websocket") {
      if (pathname === "/api/realtime") {
        return handleRealtimeWS(request, env);
      }
      if (pathname.startsWith("/api/sessions/") && pathname.endsWith("/collaboration")) {
        return handleCollaborationWS(request, env);
      }
      if (pathname.startsWith("/api/notes/") && pathname.endsWith("/collaboration")) {
        return handleNotesCollaborationWS(request, env);
      }
    }
    return app.fetch(request, env, ctx);
  },
  scheduled: handleScheduled,
  queue: async (batch: MessageBatch<any>, env: Env, ctx: ExecutionContext) => {
    if (batch.queue === "fisioflow-whatsapp-inbound") {
      await handleWhatsAppInboundQueue(batch, env);
    } else if (batch.queue === "fisioflow-whatsapp-inbound-dlq") {
      await handleWhatsAppDLQ(batch, env, ctx);
    } else {
      await handleQueue(batch, env);
    }
  },
};

/**
 * Encaminha requests de colaboração real-time para o Durable Object correspondente.
 */
async function handleCollaborationWS(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const parts = url.pathname.split("/");
  const sessionId = parts[parts.length - 2]; // /api/sessions/:id/collaboration

  if (!sessionId) return new Response("Session ID required", { status: 400 });

  const stub = await getServerByName(env.EVOLUTION_COLLABORATION, sessionId);
  return stub.fetch(request);
}

async function handleNotesCollaborationWS(request: Request, env: Env): Promise<Response> {
  const noteId = new URL(request.url).pathname.split("/").at(-2);
  if (!noteId || !env.NOTES_COLLABORATION) return new Response("Notes collaboration unavailable", { status: 503 });
  const id = env.NOTES_COLLABORATION.idFromName(noteId);
  return env.NOTES_COLLABORATION.get(id).fetch(request);
}
