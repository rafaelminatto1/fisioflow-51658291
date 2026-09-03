export type AssistantToolClass =
  | "read"
  | "draft"
  | "write"
  | "external"
  | "destructive"
  | "read_approval"
  | "unknown";

const TOOL_CLASSES = {
  search_evidence: "read",
  search_clinical_knowledge: "read",
  search_exercises: "read",
  get_patient_history: "read",
  get_daily_appointments: "read",
  search_patients: "read",
  schedule_session: "write",
  // Ferramenta read-only sobre dados sensíveis (qualquer SELECT via Data API
  // exfiltra schema, contagens e PII em potencial). Permanece read-only do
  // ponto de vista do banco (sem `;`/palavras destrutivas), mas exige
  // aprovação humana antes de executar (tool_approval_required=true,
  // fail-closed).
  execute_read_only_sql: "read_approval",
} as const satisfies Record<string, Exclude<AssistantToolClass, "unknown">>;

export type AssistantToolName = keyof typeof TOOL_CLASSES;

const ROLE_TOOLS: Record<string, readonly AssistantToolName[]> = {
  admin: Object.keys(TOOL_CLASSES) as AssistantToolName[],
  owner: Object.keys(TOOL_CLASSES) as AssistantToolName[],
  // Supervisor precisa de execute_read_only_sql para os dashboards
  // analíticos (R5 release-e). Não recebe schedule_session.
  supervisor: [
    "search_evidence",
    "search_clinical_knowledge",
    "search_exercises",
    "get_patient_history",
    "get_daily_appointments",
    "search_patients",
    "execute_read_only_sql",
  ],
  fisioterapeuta: Object.keys(TOOL_CLASSES) as AssistantToolName[],
  estagiario: [
    "search_evidence",
    "search_clinical_knowledge",
    "search_exercises",
    "get_patient_history",
    "get_daily_appointments",
    "search_patients",
  ],
  recepcionista: ["get_daily_appointments", "search_patients", "schedule_session"],
};

export function classifyTool(toolName: string): AssistantToolClass {
  return TOOL_CLASSES[toolName as AssistantToolName] ?? "unknown";
}

export function requiresApproval(toolName: string): boolean {
  const klass = classifyTool(toolName);
  // read_approval e classes write/external/destructive exigem aprovação
  // humana via approvalService. Apenas `read` e `draft` puros são livres.
  return !["read", "draft"].includes(klass);
}

export function getAvailableTools(roles: readonly string[]): AssistantToolName[] {
  const available = new Set<AssistantToolName>();

  for (const role of roles) {
    for (const tool of ROLE_TOOLS[role] ?? []) available.add(tool);
  }

  return (Object.keys(TOOL_CLASSES) as AssistantToolName[]).filter((tool) => available.has(tool));
}

export const toolPolicy = {
  classifyTool,
  requiresApproval: (toolName: string, ..._context: unknown[]) => requiresApproval(toolName),
  getAvailableTools: (role: string) => getAvailableTools([role]),
};