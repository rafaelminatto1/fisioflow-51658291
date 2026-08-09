import { UniqueIdentifier } from "@dnd-kit/core";

export type BoardColumn = {
  id: UniqueIdentifier;
  title: string;
  color: string;
};

export type CardTag = {
  text: string;
  variant: "default" | "secondary" | "destructive" | "outline" | "ok" | "info" | "warn" | "bad" | "muted";
};

export type Assignee = {
  initials: string;
  color: string;
};

export type ChecklistItem = {
  id: string;
  text: string;
  isCompleted: boolean;
};

export type CardComment = {
  id: string;
  text: string;
  author: Assignee;
  timestamp: string;
};

export type CardAttachment = {
  id: string;
  name: string;
  size: string;
  type: "pdf" | "image" | "video";
};

export type BoardCard = {
  id: UniqueIdentifier;
  columnId: UniqueIdentifier;
  patientName: string;
  description: string;
  tags: CardTag[];
  dueDateText: string;
  dueDateIcon: any; // Lucide icon name
  isLate?: boolean;
  isCheck?: boolean;
  isCross?: boolean;
  assignee: Assignee;
  checklist?: ChecklistItem[];
  comments?: CardComment[];
  attachments?: CardAttachment[];
  lastActivityAt?: string;
};

export const MOCK_COLUMNS: BoardColumn[] = [
  { id: "col-1", title: "AVALIAÇÃO AGENDADA", color: "hsl(211 100% 50%)" },
  { id: "col-2", title: "EM TRATAMENTO", color: "hsl(158 60% 42%)" },
  { id: "col-3", title: "REAVALIAÇÃO", color: "hsl(38 92% 50%)" },
  { id: "col-4", title: "ALTA / ENCERRADO", color: "hsl(220 9% 60%)" },
];

export const MOCK_CARDS: BoardCard[] = [
  {
    id: "card-1",
    columnId: "col-1",
    patientName: "Renato Carvalho",
    description: "Lombalgia aguda · indicação Dr. Sousa",
    tags: [{ text: "1ª CONSULTA", variant: "info" }],
    dueDateText: "Qui 12/06 · 09:00",
    dueDateIcon: "calendar",
    assignee: { initials: "CR", color: "hsl(211 70% 50%)" },
    lastActivityAt: new Date(Date.now() - 1000 * 60 * 60 * 2).toISOString(), // 2 horas atrás
    checklist: [
      { id: "chk-1", text: "Confirmar agendamento via WhatsApp", isCompleted: true },
      { id: "chk-2", text: "Assinar contrato de prestação de serviços", isCompleted: false },
      { id: "chk-3", text: "Anexar pedido médico", isCompleted: false }
    ],
    comments: [
      { id: "cmt-1", text: "Paciente avisou que pode chegar 10 min atrasado.", author: { initials: "AN", color: "hsl(220 9% 60%)" }, timestamp: "Ontem às 15:30" }
    ],
    attachments: [
      { id: "att-1", name: "Pedido_Medico_Dr_Sousa.pdf", size: "1.2 MB", type: "pdf" }
    ]
  },
  {
    id: "card-2",
    columnId: "col-1",
    patientName: "Beatriz Nunes",
    description: "Pós-op manguito rotador · 3 sem pós-cirurgia",
    tags: [
      { text: "1ª CONSULTA", variant: "info" },
      { text: "CONVÊNIO", variant: "muted" },
    ],
    dueDateText: "Sex 13/06 · 11:00",
    dueDateIcon: "calendar",
    assignee: { initials: "RM", color: "hsl(28 80% 52%)" },
    lastActivityAt: new Date(Date.now() - 1000 * 60 * 60 * 24 * 9).toISOString(), // 9 dias atrás (envelhecimento)
  },
  {
    id: "card-3",
    columnId: "col-1",
    patientName: "Felipe Arruda",
    description: "Aguardando pedido médico para liberar convênio",
    tags: [{ text: "DOC PENDENTE", variant: "warn" }],
    dueDateText: "Venceu ter 10/06",
    dueDateIcon: "alert-triangle",
    isLate: true,
    assignee: { initials: "JU", color: "hsl(264 55% 55%)" },
  },
  {
    id: "card-4",
    columnId: "col-2",
    patientName: "Marina Alves",
    description: "SDPF joelho D · sessão 9/16 · adesão 86%",
    tags: [{ text: "FASE 2", variant: "ok" }],
    dueDateText: "Qui 12/06 · 14:00",
    dueDateIcon: "calendar",
    assignee: { initials: "CR", color: "hsl(211 70% 50%)" },
  },
  {
    id: "card-5",
    columnId: "col-2",
    patientName: "João Sampaio",
    description: "LCA pós-op · 18ª semana · iniciar pliometria",
    tags: [
      { text: "FASE 3", variant: "ok" },
      { text: "ESPORTIVO", variant: "muted" },
    ],
    dueDateText: "Seg 16/06 · 07:30",
    dueDateIcon: "calendar",
    assignee: { initials: "RM", color: "hsl(28 80% 52%)" },
  },
  {
    id: "card-6",
    columnId: "col-2",
    patientName: "Lúcia Mendes",
    description: "Lombalgia crônica · 41% no app em 14 dias — contatar",
    tags: [{ text: "ADESÃO BAIXA", variant: "warn" }],
    dueDateText: "Enviar follow-up",
    dueDateIcon: "message-circle",
    assignee: { initials: "JU", color: "hsl(264 55% 55%)" },
  },
  {
    id: "card-7",
    columnId: "col-2",
    patientName: "Pedro Lacerda",
    description: "Entorse tornozelo G2 · sessão 3/12",
    tags: [{ text: "FASE 1", variant: "ok" }],
    dueDateText: "Sáb 14/06 · 10:00",
    dueDateIcon: "calendar",
    assignee: { initials: "TA", color: "hsl(158 55% 42%)" },
  },
  {
    id: "card-8",
    columnId: "col-3",
    patientName: "Diego Santana",
    description: "Manguito rotador · completou 12 sessões — marcar reaval.",
    tags: [{ text: "AGENDAR", variant: "warn" }],
    dueDateText: "Pendente há 4 dias",
    dueDateIcon: "alert-triangle",
    isLate: true,
    assignee: { initials: "RM", color: "hsl(28 80% 52%)" },
  },
  {
    id: "card-9",
    columnId: "col-3",
    patientName: "Fernanda Moraes",
    description: "LCA 24 sem · captura de hop test + laudo comparativo",
    tags: [{ text: "BIOMECÂNICA", variant: "info" }],
    dueDateText: "Ter 17/06 · 15:30",
    dueDateIcon: "calendar",
    assignee: { initials: "RM", color: "hsl(28 80% 52%)" },
  },
  {
    id: "card-10",
    columnId: "col-3",
    patientName: "Marina Alves",
    description: "Reavaliação programada · goniometria + EVA",
    tags: [{ text: "8 SEMANAS", variant: "muted" }],
    dueDateText: "Seg 23/06 · 14:00",
    dueDateIcon: "calendar",
    assignee: { initials: "CR", color: "hsl(211 70% 50%)" },
  },
  {
    id: "card-11",
    columnId: "col-4",
    patientName: "Gabriel Barros",
    description: "Tendinopatia patelar · hop test 94% · laudo de alta emitido",
    tags: [{ text: "ALTA CLÍNICA", variant: "ok" }],
    dueDateText: "Sex 06/06",
    dueDateIcon: "check-circle-2",
    isCheck: true,
    assignee: { initials: "TA", color: "hsl(158 55% 42%)" },
  },
  {
    id: "card-12",
    columnId: "col-4",
    patientName: "Antônia Teles",
    description: "Cervicalgia · 10 sessões · enviar pesquisa de satisfação",
    tags: [
      { text: "ALTA CLÍNICA", variant: "ok" },
      { text: "PESQUISA NPS", variant: "muted" },
    ],
    dueDateText: "Qua 04/06",
    dueDateIcon: "check-circle-2",
    isCheck: true,
    assignee: { initials: "JU", color: "hsl(264 55% 55%)" },
  },
  {
    id: "card-13",
    columnId: "col-4",
    patientName: "Carlos Eduardo",
    description: "3 faltas consecutivas · sem resposta — mover p/ reengajamento",
    tags: [{ text: "ABANDONO", variant: "bad" }],
    dueDateText: "Seg 02/06",
    dueDateIcon: "x-circle",
    isCross: true,
    assignee: { initials: "JU", color: "hsl(264 55% 55%)" },
  },
];

export const TEAM_COLUMNS: BoardColumn[] = [
  { id: "team-col-1", title: "A FAZER", color: "hsl(211 100% 50%)" },
  { id: "team-col-2", title: "EM ANDAMENTO", color: "hsl(38 92% 50%)" },
  { id: "team-col-3", title: "REVISÃO", color: "hsl(264 55% 55%)" },
  { id: "team-col-4", title: "CONCLUÍDO", color: "hsl(158 55% 42%)" },
];

export const TEAM_CARDS: BoardCard[] = [
  {
    id: "team-card-1",
    columnId: "team-col-1",
    patientName: "Atualizar Laudos Pendentes",
    description: "Laudos da semana passada que ainda precisam de revisão final.",
    tags: [{ text: "ADMINISTRATIVO", variant: "info" }],
    dueDateText: "Hoje",
    dueDateIcon: "calendar",
    isLate: true,
    assignee: { initials: "RM", color: "hsl(28 80% 52%)" },
  },
  {
    id: "team-card-2",
    columnId: "team-col-1",
    patientName: "Revisar Protocolo Joelho",
    description: "Nova literatura sugere alterações na fase 3 de LCA.",
    tags: [{ text: "ESTUDO", variant: "muted" }],
    dueDateText: "Sex 13/06",
    dueDateIcon: "calendar",
    assignee: { initials: "CR", color: "hsl(211 70% 50%)" },
  },
  {
    id: "team-card-3",
    columnId: "team-col-2",
    patientName: "Ligar para pacientes inativos",
    description: "Fazer follow-up com 5 pacientes que faltaram esta semana.",
    tags: [{ text: "URGENTE", variant: "warn" }],
    dueDateText: "Amanhã",
    dueDateIcon: "message-circle",
    assignee: { initials: "JU", color: "hsl(264 55% 55%)" },
  },
  {
    id: "team-card-4",
    columnId: "team-col-3",
    patientName: "Manutenção Equipamento Biomecânica",
    description: "Câmera 2 precisa de calibração.",
    tags: [{ text: "MANUTENÇÃO", variant: "bad" }],
    dueDateText: "Ontem",
    dueDateIcon: "alert-triangle",
    isLate: true,
    assignee: { initials: "TA", color: "hsl(158 55% 42%)" },
  },
  {
    id: "team-card-5",
    columnId: "team-col-4",
    patientName: "Reunião Semanal Equipe",
    description: "Alinhamento geral e revisão de metas do mês.",
    tags: [{ text: "REUNIÃO", variant: "ok" }],
    dueDateText: "Seg 02/06",
    dueDateIcon: "check-circle-2",
    isCheck: true,
    assignee: { initials: "TODOS", color: "hsl(220 9% 60%)" },
  },
];

