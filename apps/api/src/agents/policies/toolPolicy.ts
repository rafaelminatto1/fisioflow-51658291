export type AssistantToolClass = "read" | "draft" | "write" | "external" | "destructive" | "unknown";

const TOOL_CLASSES = {
  search_evidence: "read",
  search_clinical_knowledge: "read",
  search_exercises: "read",
  get_patient_history: "read",
  get_daily_appointments: "read",
  search_patients: "read",
  schedule_session: "write",
} as const satisfies Record<string, Exclude<AssistantToolClass, "unknown">>;

export type AssistantToolName = keyof typeof TOOL_CLASSES;

const ROLE_TOOLS: Record<string, readonly AssistantToolName[]> = {
  admin: Object.keys(TOOL_CLASSES) as AssistantToolName[],
  owner: Object.keys(TOOL_CLASSES) as AssistantToolName[],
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
  return !["read", "draft"].includes(classifyTool(toolName));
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