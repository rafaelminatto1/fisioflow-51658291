export type BoardTaskResource =
  | "comments"
  | "attachments"
  | "references"
  | "audit"
  | "dependencies";

export const boardQueryKeys = {
  root: ["boards"] as const,
  organization: (organizationId: string) => ["boards", organizationId] as const,
  lists: (organizationId: string) => [...boardQueryKeys.organization(organizationId), "list"] as const,
  list: (organizationId: string, archived = false) =>
    [...boardQueryKeys.lists(organizationId), { archived }] as const,
  details: (organizationId: string) =>
    [...boardQueryKeys.organization(organizationId), "detail"] as const,
  detail: (organizationId: string, boardId: string) =>
    [...boardQueryKeys.details(organizationId), boardId] as const,
  columns: (organizationId: string, boardId: string) =>
    [...boardQueryKeys.detail(organizationId, boardId), "columns"] as const,
  tasks: (organizationId: string, boardId: string) =>
    [...boardQueryKeys.detail(organizationId, boardId), "tasks"] as const,
  labels: (organizationId: string, boardId: string) =>
    [...boardQueryKeys.detail(organizationId, boardId), "labels"] as const,
  checklistTemplates: (organizationId: string, boardId: string) =>
    [...boardQueryKeys.detail(organizationId, boardId), "checklist-templates"] as const,
  automations: (organizationId: string, boardId: string) =>
    [...boardQueryKeys.detail(organizationId, boardId), "automations"] as const,
  task: (organizationId: string, boardId: string, taskId: string) =>
    [...boardQueryKeys.tasks(organizationId, boardId), taskId] as const,
  taskResource: (
    organizationId: string,
    boardId: string,
    taskId: string,
    resource: BoardTaskResource,
  ) => [...boardQueryKeys.task(organizationId, boardId, taskId), resource] as const,
};
