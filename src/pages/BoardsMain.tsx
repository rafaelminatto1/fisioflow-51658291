import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, Users, Target, RotateCcw, Calendar, AlertTriangle, CheckCircle2, XCircle, MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';
import { useCreateBoard } from '@/hooks/useBoards';

type BoardTab = 'fluxo-pacientes' | 'tarefas-equipe' | 'reengajamento';

interface PatientCard {
  id: string;
  name: string;
  condition: string;
  tags: Array<{ label: string; variant: 'info' | 'warn' | 'ok' | 'bad' | 'muted' }>;
  due: { label: string; icon: string; isLate?: boolean; isAction?: boolean };
  assignee: { initials: string; color: string };
}

const PATIENT_FLOW_COLUMNS = [
  {
    id: 'avaliacao-agendada',
    name: 'AVALIAÇÃO AGENDADA',
    color: 'hsl(211 100% 50%)',
    dotColor: 'hsl(211 100% 50%)',
    count: 5,
    cards: [
      {
        id: '1',
        name: 'Renato Carvalho',
        condition: 'Lombalgia aguda · indicação Dr. Sousa',
        tags: [{ label: '1ª CONSULTA', variant: 'info' }],
        due: { label: 'Qui 12/06 · 09:00', icon: 'calendar', isLate: false },
        assignee: { initials: 'CR', color: 'hsl(211 70% 50%)' },
      },
      {
        id: '2',
        name: 'Beatriz Nunes',
        condition: 'Pós-op manguito rotador · 3 sem pós-cirurgia',
        tags: [
          { label: '1ª CONSULTA', variant: 'info' },
          { label: 'CONVÊNIO', variant: 'muted' },
        ],
        due: { label: 'Sex 13/06 · 11:00', icon: 'calendar', isLate: false },
        assignee: { initials: 'RM', color: 'hsl(28 80% 52%)' },
      },
      {
        id: '3',
        name: 'Felipe Arruda',
        condition: 'Aguardando pedido médico para liberar convênio',
        tags: [{ label: 'DOC PENDENTE', variant: 'warn' }],
        due: { label: 'Venceu ter 10/06', icon: 'alert-triangle', isLate: true },
        assignee: { initials: 'JU', color: 'hsl(264 55% 55%)' },
      },
    ],
  },
  {
    id: 'em-tratamento',
    name: 'EM TRATAMENTO',
    color: 'hsl(158 60% 42%)',
    dotColor: 'hsl(158 60% 42%)',
    count: 12,
    cards: [
      {
        id: '4',
        name: 'Marina Alves',
        condition: 'SDPF joelho D · sessão 9/16 · adesão 86%',
        tags: [{ label: 'FASE 2', variant: 'ok' }],
        due: { label: 'Qui 12/06 · 14:00', icon: 'calendar', isLate: false },
        assignee: { initials: 'CR', color: 'hsl(211 70% 50%)' },
      },
      {
        id: '5',
        name: 'João Sampaio',
        condition: 'LCA pós-op · 18ª semana · iniciar pliometria',
        tags: [
          { label: 'FASE 3', variant: 'ok' },
          { label: 'ESPORTIVO', variant: 'muted' },
        ],
        due: { label: 'Seg 16/06 · 07:30', icon: 'calendar', isLate: false },
        assignee: { initials: 'RM', color: 'hsl(28 80% 52%)' },
      },
      {
        id: '6',
        name: 'Lúcia Mendes',
        condition: 'Lombalgia crônica · 41% no app em 14 dias — contatar',
        tags: [{ label: 'ADESÃO BAIXA', variant: 'warn' }],
        due: { label: 'Enviar follow-up', icon: 'message-circle', isAction: true },
        assignee: { initials: 'JU', color: 'hsl(264 55% 55%)' },
      },
      {
        id: '7',
        name: 'Pedro Lacerda',
        condition: 'Entorse tornozelo G2 · sessão 3/12',
        tags: [{ label: 'FASE 1', variant: 'ok' }],
        due: { label: 'Sáb 14/06 · 10:00', icon: 'calendar', isLate: false },
        assignee: { initials: 'TA', color: 'hsl(158 55% 42%)' },
      },
    ],
  },
  {
    id: 'reavaliacao',
    name: 'REAVALIAÇÃO',
    color: 'hsl(38 92% 50%)',
    dotColor: 'hsl(38 92% 50%)',
    count: 6,
    cards: [
      {
        id: '8',
        name: 'Diego Santana',
        condition: 'Manguito rotador · completou 12 sessões — marcar reaval.',
        tags: [{ label: 'AGENDAR', variant: 'warn' }],
        due: { label: 'Pendente há 4 dias', icon: 'alert-triangle', isLate: true },
        assignee: { initials: 'RM', color: 'hsl(28 80% 52%)' },
      },
      {
        id: '9',
        name: 'Fernanda Moraes',
        condition: 'LCA 24 sem · captura de hop test + laudo comparativo',
        tags: [{ label: 'BIOMECÂNICA', variant: 'info' }],
        due: { label: 'Ter 17/06 · 15:30', icon: 'calendar', isLate: false },
        assignee: { initials: 'RM', color: 'hsl(28 80% 52%)' },
      },
      {
        id: '10',
        name: 'Marina Alves',
        condition: 'Reavaliação programada · goniometria + EVA',
        tags: [{ label: '8 SEMANAS', variant: 'muted' }],
        due: { label: 'Seg 23/06 · 14:00', icon: 'calendar', isLate: false },
        assignee: { initials: 'CR', color: 'hsl(211 70% 50%)' },
      },
    ],
  },
  {
    id: 'alta-encerrado',
    name: 'ALTA / ENCERRADO',
    color: 'hsl(220 9% 60%)',
    dotColor: 'hsl(220 9% 60%)',
    count: 3,
    cards: [
      {
        id: '11',
        name: 'Gabriel Barros',
        condition: 'Tendinopatia patelar · hop test 94% · laudo de alta emitido',
        tags: [{ label: 'ALTA CLÍNICA', variant: 'ok' }],
        due: { label: 'Sex 06/06', icon: 'check-circle-2', isLate: false },
        assignee: { initials: 'TA', color: 'hsl(158 55% 42%)' },
      },
      {
        id: '12',
        name: 'Antônia Teles',
        condition: 'Cervicalgia · 10 sessões · enviar pesquisa de satisfação',
        tags: [
          { label: 'ALTA CLÍNICA', variant: 'ok' },
          { label: 'PESQUISA NPS', variant: 'muted' },
        ],
        due: { label: 'Qua 04/06', icon: 'check-circle-2', isLate: false },
        assignee: { initials: 'JU', color: 'hsl(264 55% 55%)' },
      },
      {
        id: '13',
        name: 'Carlos Eduardo',
        condition: '3 faltas consecutivas · sem resposta — mover p/ reengajamento',
        tags: [{ label: 'ABANDONO', variant: 'bad' }],
        due: { label: 'Seg 02/06', icon: 'x-circle', isLate: false },
        assignee: { initials: 'JU', color: 'hsl(264 55% 55%)' },
      },
    ],
  },
];

const BOARD_TABS: Array<{ id: BoardTab; label: string; icon: React.ComponentType<{ className?: string }>; count: string }> = [
  { id: 'fluxo-pacientes', label: 'Fluxo de pacientes', icon: Users, count: '26 cartões' },
  { id: 'tarefas-equipe', label: 'Tarefas da equipe', icon: Target, count: '12 pendentes' },
  { id: 'reengajamento', label: 'Reengajamento', icon: RotateCcw, count: '8 inativos' },
];

const DUE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  calendar: Calendar,
  'alert-triangle': AlertTriangle,
  'message-circle': MessageCircle,
  'check-circle-2': CheckCircle2,
  'x-circle': XCircle,
};

const TAG_VARIANTS: Record<string, string> = {
  info: 'bg-primary/10 text-primary border-primary/20',
  warn: 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300 border-amber-200',
  ok: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300 border-emerald-200',
  bad: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300 border-red-200',
  muted: 'bg-muted text-muted-foreground border-border',
};

function PatientCardComponent({ card }: { card: PatientCard }) {
  const DueIcon = DUE_ICONS[card.due.icon] || Calendar;
  const isLate = card.due.isLate;

  return (
    <div className="bg-card border border-border rounded-[13px] p-3 cursor-grab hover:shadow-md transition-shadow">
      <div className="flex flex-wrap gap-1.5 mb-2">
        {card.tags.map((tag) => (
          <span
            key={`${card.id}-${tag.label}`}
            className={cn(
              'inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border',
              TAG_VARIANTS[tag.variant]
            )}
          >
            {tag.label}
          </span>
        ))}
      </div>
      <p className="font-black text-sm text-foreground mb-1 leading-tight">{card.name}</p>
      <p className="text-xs text-muted-foreground mb-2 leading-normal line-clamp-2">{card.condition}</p>
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
          <DueIcon className="h-3.5 w-3.5 flex-shrink-0" style={{ color: isLate ? 'hsl(0 70% 45%)' : 'inherit' }} />
          <span className={cn(isLate && 'text-red-600 dark:text-red-400')}>{card.due.label}</span>
        </div>
        <div
          className="w-5.5 h-5.5 rounded-full flex items-center justify-center text-[8.5px] font-black text-white flex-shrink-0"
          style={{ backgroundColor: card.assignee.color }}
        >
          {card.assignee.initials}
        </div>
      </div>
    </div>
  );
}

function ColumnComponent({ column }: { column: typeof PATIENT_FLOW_COLUMNS[0] }) {
  return (
    <div className="flex flex-col min-w-0 bg-muted/40 rounded-[16px] p-2.5">
      <div className="flex items-center gap-2 px-1.5 py-2 mb-1.5">
        <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: column.dotColor }} />
        <span className="text-[10px] font-black tracking-wider text-foreground uppercase">{column.name}</span>
        <span className="ml-auto text-[9px] font-black tabular-nums px-2 py-0.5 rounded-full bg-card border border-border text-muted-foreground">
          {column.count}
        </span>
        <button
          type="button"
          className="p-1 text-muted-foreground hover:text-foreground hover:bg-primary/10 rounded transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
      </div>
      <ScrollArea className="flex-1 min-h-0 pr-1">
        <div className="flex flex-col gap-1.5 pb-2">
          {column.cards.map((card) => (
            <PatientCardComponent key={card.id} card={card} />
          ))}
          <button
            type="button"
            className="border-2 border-dashed border-border rounded-[13px] py-3 text-muted-foreground hover:border-primary/40 hover:bg-primary/5 hover:text-foreground transition-colors"
          >
            <Plus className="h-3.5 w-3.5 mx-auto" />
          </button>
        </div>
      </ScrollArea>
    </div>
  );
}

export default function BoardsMain() {
  const [activeTab, setActiveTab] = useState<BoardTab>('fluxo-pacientes');
  const navigate = useNavigate();
  const createBoard = useCreateBoard();

  const handleCreateBoard = () => {
    createBoard.mutate({
      name: 'Novo Board',
      description: 'Board criado via BoardsMain',
      icon: '📋',
    }, {
      onSuccess: (board) => {
        navigate(`/boards/${board.id}`);
      },
    });
  };

  const handleCreateBoardClick = () => {
    handleCreateBoard();
  };

  const renderTabContent = () => {
    switch (activeTab) {
      case 'fluxo-pacientes':
        return (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 min-h-[calc(100vh-260px)] p-4">
            {PATIENT_FLOW_COLUMNS.map((column) => (
              <ColumnComponent key={column.id} column={column} />
            ))}
          </div>
        );
      case 'tarefas-equipe':
        return (
          <div className="flex flex-col items-center justify-center h-[calc(100vh-260px)] text-center p-8">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <Target className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Tarefas da equipe</h3>
            <p className="text-muted-foreground mb-6 max-w-sm">
              Board separado para tarefas internas da equipe. Kanban padrão: A Fazer → Em Andamento → Concluído.
            </p>
            <Button onClick={() => navigate('/boards/tarefas-equipe')}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Abrir board
            </Button>
          </div>
        );
      case 'reengajamento':
        return (
          <div className="flex flex-col items-center justify-center h-[calc(100vh-260px)] text-center p-8">
            <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mb-4">
              <RotateCcw className="h-8 w-8 text-primary" />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">Reengajamento</h3>
            <p className="text-muted-foreground mb-6 max-w-sm">
              Board para recuperação de pacientes inativos. Colunas: Perdidos → Contato Iniciado → Recuperados.
            </p>
            <Button onClick={() => navigate('/boards/reengajamento')}>
              <RotateCcw className="mr-2 h-4 w-4" />
              Abrir board
            </Button>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="w-full space-y-4 px-4 py-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-black tracking-tight">Boards</h1>
            <span className="text-sm text-muted-foreground font-medium">{BOARD_TABS.find(t => t.id === activeTab)?.count}</span>
          </div>
          <Button onClick={handleCreateBoardClick} className="ml-auto sm:ml-0" disabled={createBoard.isPending}>
            <Plus className="mr-2 h-4 w-4" />
            {createBoard.isPending ? 'Criando...' : 'Novo Board'}
          </Button>
        </div>

        {/* Board Tabs */}
        <div className="flex gap-1 border-b border-border">
          {BOARD_TABS.map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'flex items-center gap-2 px-3 py-2 text-sm font-black border-b-2 -mb-px transition-colors',
                activeTab === tab.id
                  ? 'text-primary border-primary'
                  : 'text-muted-foreground hover:text-foreground border-transparent'
              )}
            >
              <tab.icon className="h-4 w-4" />
              {tab.label}
            </button>
          ))}
          <button
            type="button"
            onClick={handleCreateBoardClick}
            disabled={createBoard.isPending}
            className="flex items-center gap-2 px-3 py-2 text-sm font-black text-primary border-b-2 -mb-px border-primary hover:bg-primary/5 transition-colors disabled:opacity-50"
          >
            <Plus className="h-4 w-4" />
            Novo board
          </button>
        </div>

        {/* Tab Content */}
        <div className="overflow-hidden rounded-[16px] border border-border bg-card min-h-[calc(100vh-160px)]">
          <div className="h-full">{renderTabContent()}</div>
        </div>
      </div>
    </div>
  );
}