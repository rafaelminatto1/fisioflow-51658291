import React, { useState } from "react";
import {
  DndContext,
  DragOverlay,
  closestCorners,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragStartEvent,
  DragOverEvent,
  DragEndEvent,
  UniqueIdentifier,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
  useSortable,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  Plus,
  Calendar,
  AlertTriangle,
  MessageCircle,
  CheckCircle2,
  XCircle,
  Filter,
  List,
  LayoutDashboard,
  CheckSquare,
  Paperclip,
  UploadCloud,
  Send,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Badge } from "../components/ui/badge";
import { Tabs, TabsList, TabsTrigger } from "../components/ui/tabs";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from "../components/ui/dialog";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Checkbox } from "../components/ui/checkbox";
import { PageBreadcrumbs } from "../components/ui/page-breadcrumbs";
import { toast } from "sonner";

import {
  MOCK_COLUMNS,
  MOCK_CARDS,
  TEAM_COLUMNS,
  TEAM_CARDS,
  BoardColumn,
  BoardCard,
  CardTag,
} from "./BoardsData";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { boardsApi, tarefasApi } from "../api/v2/boards";

// --- Components ---

function KanbanCard({
  card,
  isOverlay = false,
  onClick,
}: {
  card: BoardCard;
  isOverlay?: boolean;
  onClick?: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: card.id,
    data: {
      type: "Card",
      card,
    },
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  const getIcon = (name: string) => {
    switch (name) {
      case "calendar":
        return <Calendar className="w-3 h-3" />;
      case "alert-triangle":
        return <AlertTriangle className="w-3 h-3" />;
      case "message-circle":
        return <MessageCircle className="w-3 h-3" />;
      case "check-circle-2":
        return <CheckCircle2 className="w-3 h-3" />;
      case "x-circle":
        return <XCircle className="w-3 h-3" />;
      default:
        return <Calendar className="w-3 h-3" />;
    }
  };

  // Card Aging Logic
  const msInDay = 24 * 60 * 60 * 1000;
  const isAged = card.lastActivityAt && (Date.now() - new Date(card.lastActivityAt).getTime() > 7 * msInDay);

  // Checklist Preview Logic
  const hasChecklist = card.checklist && card.checklist.length > 0;
  const completedItems = hasChecklist ? card.checklist!.filter(i => i.isCompleted).length : 0;
  const totalItems = hasChecklist ? card.checklist!.length : 0;

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={onClick}
      className={`bg-card border border-border rounded-[13px] p-3 cursor-grab hover:shadow-md transition-shadow ${
        isOverlay ? "shadow-lg rotate-2 scale-105" : ""
      } ${isAged ? "opacity-60 bg-muted/30 hover:opacity-100" : ""}`}
    >
      {/* Tags */}
      <div className="flex flex-wrap gap-1.5 mb-2">
        {card.tags.map((tag: CardTag, i: number) => {
          let badgeVariant = tag.variant;
          let badgeClass = "text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider ";
          switch (tag.variant) {
            case "info": badgeClass += "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-400"; break;
            case "warn": badgeClass += "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-400"; break;
            case "ok": badgeClass += "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-400"; break;
            case "bad": badgeClass += "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-400"; break;
            case "muted": badgeClass += "bg-muted text-muted-foreground"; break;
            default: badgeClass += "bg-secondary text-secondary-foreground"; break;
          }

          return (
            <span key={i} className={badgeClass}>
              {tag.text}
            </span>
          );
        })}
      </div>

      {/* Title & Desc */}
      <div className="text-[13px] font-extrabold leading-tight">{card.patientName}</div>
      <div className="text-[11px] text-muted-foreground font-semibold mt-1 leading-snug">
        {card.description}
      </div>

      {/* Footer */}
      <div className="flex items-center gap-2 mt-2.5">
        <div
          className={`inline-flex items-center gap-1 text-[10.5px] font-bold ${
            card.isLate ? "text-red-600 dark:text-red-400" : "text-muted-foreground"
          }`}
        >
          {getIcon(card.dueDateIcon)}
          <span>{card.dueDateText}</span>
        </div>
        
        {hasChecklist && (
          <div className="inline-flex items-center gap-1 text-[10px] font-bold text-muted-foreground bg-muted px-1.5 py-0.5 rounded ml-1">
            <CheckSquare className="w-3 h-3" />
            <span>{completedItems}/{totalItems}</span>
          </div>
        )}

        <div
          className="w-[22px] h-[22px] rounded-full flex items-center justify-center text-[8.5px] font-bold text-white ml-auto"
          style={{ backgroundColor: card.assignee.color }}
        >
          {card.assignee.initials}
        </div>
      </div>
    </div>
  );
}

function KanbanColumn({
  column,
  cards,
  onCardClick,
  onNewCardClick,
}: {
  column: BoardColumn;
  cards: BoardCard[];
  onCardClick?: (card: BoardCard) => void;
  onNewCardClick?: (columnId: UniqueIdentifier) => void;
}) {
  const { setNodeRef } = useSortable({
    id: column.id,
    data: {
      type: "Column",
      column,
    },
  });

  return (
    <div
      ref={setNodeRef}
      className="flex flex-col bg-muted/40 rounded-[16px] p-2.5 min-h-0 h-full"
    >
      {/* Column Header */}
      <div className="flex items-center gap-2 px-1.5 pb-2.5 pt-1">
        <span
          className="w-2 h-2 rounded-full"
          style={{ backgroundColor: column.color }}
        ></span>
        <span className="text-[11px] font-extrabold tracking-widest uppercase">
          {column.title}
        </span>
        <span className="text-[10px] font-extrabold tabular-nums bg-card border border-border text-muted-foreground rounded-full px-2 py-px">
          {cards.length}
        </span>
        <button 
          onClick={() => onNewCardClick?.(column.id)}
          className="ml-auto text-muted-foreground hover:text-foreground">
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Cards List */}
      <div className="flex flex-col gap-2 overflow-y-auto min-h-0 flex-1 p-0.5 custom-scrollbar">
        <SortableContext
          items={cards.map((c) => c.id)}
          strategy={verticalListSortingStrategy}
        >
          {cards.map((card) => (
            <KanbanCard key={card.id} card={card} onClick={() => onCardClick?.(card)} />
          ))}
        </SortableContext>
        
        {/* Ghost Card */}
        <button 
          onClick={() => onNewCardClick?.(column.id)}
          className="w-full flex items-center justify-center gap-1.5 text-muted-foreground text-xs font-bold border-2 border-dashed border-border/60 bg-transparent rounded-[13px] p-2.5 hover:text-primary hover:border-primary/40 transition-colors mt-1">
          <Plus className="w-3.5 h-3.5" /> Adicionar cartão
        </button>
      </div>
    </div>
  );
}

function CardModal({
  isOpen,
  onClose,
  card,
}: {
  isOpen: boolean;
  onClose: () => void;
  card: BoardCard | null;
}) {
  const queryClient = useQueryClient();
  const [newComment, setNewComment] = useState("");

  const { data: commentsResponse, isLoading: isLoadingComments } = useQuery({
    queryKey: ["tarefa_comments", card?.id],
    queryFn: () => tarefasApi.listComments(card!.id.toString()),
    enabled: !!card && !card.id.toString().startsWith("new"),
  });

  const comments = (commentsResponse?.data || []).map((c: any) => ({
    id: c.id,
    text: c.content,
    author: { initials: c.author_name?.substring(0, 2).toUpperCase() || "US", color: "hsl(211 70% 50%)" },
    timestamp: new Date(c.created_at).toLocaleString(),
  }));

  const addCommentMutation = useMutation({
    mutationFn: (text: string) => tarefasApi.createComment(card!.id.toString(), { content: text }),
    onSuccess: () => {
      setNewComment("");
      queryClient.invalidateQueries({ queryKey: ["tarefa_comments", card?.id] });
    }
  });

  const [newChecklistItem, setNewChecklistItem] = useState("");
  const updateCardMutation = useMutation({
    mutationFn: (data: Partial<BoardCard>) => tarefasApi.update(card!.id.toString(), data as any),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tarefas"] });
    }
  });

  if (!card) return null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-4xl p-0 gap-0 sm:rounded-[24px] overflow-hidden bg-background/95 backdrop-blur-sm border-border/60">
        
        {/* Header Ribbon */}
        <div className="bg-muted/40 px-6 py-4 border-b flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-bold text-white shadow-sm" style={{ backgroundColor: card.assignee.color }}>
              {card.assignee.initials}
            </div>
            <div>
              <DialogTitle className="text-xl font-extrabold">{card.id.toString().startsWith("new") ? "Novo Cartão" : card.patientName}</DialogTitle>
              <div className="text-xs text-muted-foreground font-semibold flex items-center gap-2 mt-0.5">
                <span>Cartão</span>
              </div>
            </div>
          </div>
          <Button onClick={onClose} className="rounded-[12px] font-bold shadow-sm h-9 px-6">
            Salvar e Fechar
          </Button>
        </div>

        {/* 2-Column Layout */}
        <div className="grid md:grid-cols-[1fr_320px] h-[70vh] max-h-[600px] overflow-hidden">
          
          {/* Left Column: Form & Checklist */}
          <div className="p-6 overflow-y-auto custom-scrollbar border-r border-border/50 space-y-8">
            <div className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="title" className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  Título do Cartão
                </Label>
                <Input id="title" defaultValue={card.patientName} placeholder="Ex: Renato Carvalho" className="font-semibold" />
              </div>
              
              <div className="space-y-2">
                <Label htmlFor="desc" className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  Descrição / Anamnese
                </Label>
                <textarea 
                  id="desc"
                  className="flex min-h-[100px] w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50 font-medium"
                  defaultValue={card.description}
                  placeholder="Detalhes..."
                />
              </div>
            </div>

            {/* Tags */}
            <div className="space-y-3">
              <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                Etiquetas (Tags)
              </Label>
              <div className="flex flex-wrap gap-2">
                {card.tags.map((tag, idx) => (
                  <Badge key={idx} variant={tag.variant as any} className="rounded-full px-3 py-1 font-extrabold">
                    {tag.text}
                  </Badge>
                ))}
                <Button variant="outline" size="sm" className="h-7 rounded-full text-xs font-bold border-dashed text-muted-foreground">
                  + Adicionar Tag
                </Button>
              </div>
            </div>

            {/* Checklist */}
            <div className="space-y-4 pt-4 border-t border-border/50">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <CheckSquare className="w-4 h-4" /> Checklist
                </Label>
              </div>
              
              <div className="space-y-3">
                {card.checklist && card.checklist.length > 0 ? (
                  card.checklist.map((item, index) => (
                    <div key={item.id} className="flex items-start gap-3 group">
                      <Checkbox 
                        id={item.id} 
                        checked={item.isCompleted}
                        onCheckedChange={(checked) => {
                          const newChecklist = [...(card.checklist || [])];
                          newChecklist[index] = { ...item, isCompleted: !!checked };
                          updateCardMutation.mutate({ checklists: newChecklist });
                        }}
                        className="mt-0.5 rounded-[4px] data-[state=checked]:bg-emerald-500 data-[state=checked]:border-emerald-500" 
                      />
                      <label 
                        htmlFor={item.id} 
                        className={`text-sm font-semibold leading-tight cursor-pointer flex-1 ${item.isCompleted ? "line-through text-muted-foreground" : ""}`}
                      >
                        {item.text}
                      </label>
                      <Button 
                        variant="ghost" 
                        size="icon" 
                        className="h-6 w-6 opacity-0 group-hover:opacity-100 text-destructive shrink-0 -mt-1"
                        onClick={() => {
                          const newChecklist = (card.checklist || []).filter(c => c.id !== item.id);
                          updateCardMutation.mutate({ checklists: newChecklist });
                        }}
                      >
                        &times;
                      </Button>
                    </div>
                  ))
                ) : (
                  <div className="text-xs font-semibold text-muted-foreground">Nenhum item no checklist.</div>
                )}
                
                <div className="flex gap-2 mt-2">
                  <Input 
                    placeholder="Adicionar item..." 
                    className="h-8 text-sm bg-muted/30"
                    value={newChecklistItem}
                    onChange={(e) => setNewChecklistItem(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newChecklistItem.trim()) {
                        e.preventDefault();
                        const newItem = { id: `chk-${Date.now()}`, text: newChecklistItem.trim(), isCompleted: false };
                        updateCardMutation.mutate({ checklists: [...(card.checklist || []), newItem] });
                        setNewChecklistItem("");
                      }
                    }}
                  />
                  <Button 
                    size="sm" 
                    className="h-8"
                    disabled={!newChecklistItem.trim() || updateCardMutation.isPending}
                    onClick={() => {
                      if (newChecklistItem.trim()) {
                        const newItem = { id: `chk-${Date.now()}`, text: newChecklistItem.trim(), isCompleted: false };
                        updateCardMutation.mutate({ checklists: [...(card.checklist || []), newItem] });
                        setNewChecklistItem("");
                      }
                    }}
                  >
                    Adicionar
                  </Button>
                </div>
              </div>
            </div>

            {/* Attachments */}
            <div className="space-y-4 pt-4 border-t border-border/50">
              <div className="flex items-center justify-between">
                <Label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Paperclip className="w-4 h-4" /> Anexos
                </Label>
              </div>
              
              <div className="grid grid-cols-1 gap-2">
                {card.attachments && card.attachments.length > 0 ? (
                  card.attachments.map((att) => (
                    <div key={att.id} className="flex items-center justify-between p-3 rounded-[12px] border bg-muted/20 group hover:bg-muted/40 transition-colors">
                      <div className="flex items-center gap-3 overflow-hidden">
                        <div className="w-8 h-8 rounded-[8px] bg-blue-100 dark:bg-blue-950/30 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                          <Paperclip className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13px] font-bold truncate">{att.name}</div>
                          <div className="text-[11px] font-semibold text-muted-foreground">{att.size || "1.2 MB"}</div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button variant="ghost" size="sm" className="h-7 text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity">Ver</Button>
                        <Button 
                          variant="ghost" 
                          size="icon" 
                          className="h-7 w-7 text-destructive opacity-0 group-hover:opacity-100 transition-opacity"
                          onClick={() => {
                            const newAtts = (card.attachments || []).filter(a => a.id !== att.id);
                            updateCardMutation.mutate({ attachments: newAtts });
                          }}
                        >
                          &times;
                        </Button>
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-[16px] border-border/60 hover:bg-muted/30 transition-colors hover:border-primary/40 cursor-pointer group">
                     <UploadCloud className="w-6 h-6 text-muted-foreground group-hover:text-primary mb-2" />
                     <div className="text-xs font-bold text-muted-foreground group-hover:text-primary">Clique para anexar arquivo simulado</div>
                  </div>
                )}
                
                <div className="mt-2">
                  <Input 
                    type="file" 
                    className="text-xs"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        const file = e.target.files[0];
                        const newAtt = {
                          id: `att-${Date.now()}`,
                          name: file.name,
                          size: (file.size / 1024 / 1024).toFixed(2) + " MB",
                          type: file.type || "application/octet-stream",
                        };
                        updateCardMutation.mutate({ attachments: [...(card.attachments || []), newAtt] });
                      }
                    }}
                  />
                </div>
              </div>
            </div>

          </div>

          {/* Right Column: Activity Feed */}
          <div className="bg-muted/20 flex flex-col h-full">
            <div className="p-4 border-b border-border/50 font-bold text-[13px] flex items-center gap-2">
              <MessageCircle className="w-4 h-4 text-muted-foreground" /> Atividade e Comentários
            </div>
            
            <div className="flex-1 overflow-y-auto p-4 space-y-4 custom-scrollbar">
              {isLoadingComments ? (
                 <div className="text-center py-8 text-xs font-semibold text-muted-foreground">Carregando comentários...</div>
              ) : comments.length > 0 ? (
                comments.map((comment: any) => (
                  <div key={comment.id} className="flex gap-3">
                     <div className="w-7 h-7 rounded-full flex-shrink-0 flex items-center justify-center text-[10px] font-bold text-white mt-1" style={{ backgroundColor: comment.author.color }}>
                        {comment.author.initials}
                      </div>
                      <div className="flex-1 bg-background border border-border/60 rounded-[14px] rounded-tl-none p-3 shadow-sm">
                        <div className="flex items-baseline justify-between mb-1">
                          <span className="text-[12px] font-bold">{comment.author.initials}</span>
                          <span className="text-[10px] text-muted-foreground">{comment.timestamp}</span>
                        </div>
                        <div className="text-[13px] leading-snug whitespace-pre-wrap">{comment.text}</div>
                      </div>
                  </div>
                ))
              ) : (
                <div className="text-center py-8 text-muted-foreground">
                  <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-20" />
                  <div className="text-xs font-semibold">Sem comentários ainda.</div>
                </div>
              )}
            </div>
            
            {/* Input Box */}
            <div className="p-4 bg-background border-t border-border/50">
              <div className="relative">
                <Input 
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey && newComment.trim()) {
                      e.preventDefault();
                      addCommentMutation.mutate(newComment);
                    }
                  }}
                  className="pr-10 rounded-[12px] bg-muted/40 border-transparent focus-visible:bg-background" 
                  placeholder="Escreva um comentário..." 
                />
                <Button 
                  onClick={() => {
                    if (newComment.trim()) addCommentMutation.mutate(newComment);
                  }}
                  disabled={!newComment.trim() || addCommentMutation.isPending}
                  size="icon" variant="ghost" className="absolute right-1 top-1 h-7 w-7 rounded-[8px] text-muted-foreground hover:text-primary">
                  <Send className="w-3.5 h-3.5" />
                </Button>
              </div>
            </div>
          </div>
          
        </div>
      </DialogContent>
    </Dialog>
  );
}

// --- Main Page ---

export default function BoardsPage() {
  const queryClient = useQueryClient();
  
  // Fetch Boards
  const { data: boardsResponse, isLoading: isLoadingBoards } = useQuery({
    queryKey: ["boards"],
    queryFn: () => boardsApi.list(),
  });
  const boards = boardsResponse?.data || [];
  
  const [activeTab, setActiveTab] = useState<string>("");
  
  // Set default tab when boards load
  React.useEffect(() => {
    if (boards.length > 0 && !activeTab) {
      setActiveTab(boards[0].id);
    }
  }, [boards, activeTab]);

  const activeBoard = boards.find((b) => b.id === activeTab) || boards[0];

  // Fetch Tasks for active board
  const { data: tasksResponse, isLoading: isLoadingTasks } = useQuery({
    queryKey: ["tarefas", activeTab],
    queryFn: () => tarefasApi.list(activeTab === "equipe" ? undefined : { boardId: activeTab }),
    enabled: !!activeTab && activeTab !== "novo",
  });
  
  // Transform DB tasks to BoardCard format
  const cards: BoardCard[] = (tasksResponse?.data || []).map((t: any) => ({
    id: t.id,
    columnId: t.column_id || "col-1", // Fallback if no column
    patientName: t.titulo,
    description: t.descricao || "",
    tags: (t.tags || []).map((tag: string) => ({ text: tag, variant: "info" })),
    dueDateText: t.data_vencimento ? new Date(t.data_vencimento).toLocaleDateString() : "",
    dueDateIcon: t.data_vencimento ? "calendar" : "",
    assignee: { initials: "US", color: "hsl(211 70% 50%)" }, // TODO: resolve responsible user
    lastActivityAt: t.updated_at,
    checklist: Array.isArray(t.checklists) ? t.checklists : [],
    attachments: Array.isArray(t.attachments) ? t.attachments : [],
    comments: [], // Comments are fetched separately or joined in backend
  }));

  const [activeCard, setActiveCard] = useState<BoardCard | null>(null);

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingCard, setEditingCard] = useState<BoardCard | null>(null);
  
  // Filter & View State
  const [activeAssignee, setActiveAssignee] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"kanban" | "list">("kanban");

  // Transform DB columns to BoardColumn format
  const columns: BoardColumn[] = (activeBoard?.columns || []).map((c: any) => ({
    id: c.id,
    title: c.name,
    color: c.color || "hsl(211 100% 50%)",
  }));
  
  // If no columns in DB, use MOCK fallback to prevent crash
  if (columns.length === 0) {
    columns.push(...MOCK_COLUMNS);
  }

  // Filter Logic
  const filteredCards = cards.filter((c) => {
    if (activeAssignee && c.assignee.initials !== activeAssignee) return false;
    return true;
  });

  const handleTabChange = (value: string) => {
    setActiveTab(value);
    setActiveAssignee(null);
  };

  const handleCardClick = (card: BoardCard) => {
    setEditingCard(card);
    setIsModalOpen(true);
  };

  const handleNewCardClick = (columnId?: UniqueIdentifier) => {
    const colId = columnId || columns[0].id;
    setEditingCard({
      id: `new-${Date.now()}`,
      columnId: colId,
      patientName: "",
      description: "",
      tags: [],
      dueDateText: "Hoje",
      dueDateIcon: "calendar",
      assignee: { initials: "RM", color: "hsl(211 100% 50%)" },
    });
    setIsModalOpen(true);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 3,
      },
    }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  );

  const onDragStart = (event: DragStartEvent) => {
    if (event.active.data.current?.type === "Card") {
      setActiveCard(event.active.data.current.card);
    }
  };

  const onDragOver = (event: DragOverEvent) => {
    const { active, over } = event;
    if (!over) return;

    const activeId = active.id;
    const overId = over.id;

    if (activeId === overId) return;

    const isActiveCard = active.data.current?.type === "Card";
    const isOverCard = over.data.current?.type === "Card";
    const isOverColumn = over.data.current?.type === "Column";

    if (!isActiveCard) return;

    // Dropping a card over another card or column (optimistic update in query data)
    if (isOverCard || isOverColumn) {
      const destCol = isOverColumn ? overId.toString() : over.data.current?.card?.columnId;
      if (destCol) {
        queryClient.setQueryData(["tarefas", activeTab], (oldData: any) => {
          if (!oldData?.data) return oldData;
          const oldList: any[] = oldData.data;
          const activeIndex = oldList.findIndex((t) => t.id === activeId);
          if (activeIndex === -1) return oldData;

          const updatedList = [...oldList];
          updatedList[activeIndex] = { ...updatedList[activeIndex], column_id: destCol };

          if (isOverCard) {
            const overIndex = oldList.findIndex((t) => t.id === overId);
            if (overIndex !== -1) {
              return { ...oldData, data: arrayMove(updatedList, activeIndex, overIndex) };
            }
          }

          return { ...oldData, data: updatedList };
        });
      }
    }
  };

  const moveTaskMutation = useMutation({
    mutationFn: (args: { id: string; columnId: string }) => 
      tarefasApi.update(args.id, { column_id: args.columnId, action_type: "move_column" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["tarefas", activeTab] });
    }
  });

  const onDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCard(null);

    if (!over) return;
    const activeId = active.id;
    const overId = over.id;
    if (activeId === overId) return;

    const isActiveCard = active.data.current?.type === "Card";
    if (isActiveCard) {
      let destinationCol = "";
      if (over.data.current?.type === "Column") {
        destinationCol = over.id.toString();
      } else if (over.data.current?.type === "Card") {
        destinationCol = over.data.current.card.columnId;
      }

      if (destinationCol) {
        // Optimistic UI update (optional, but React Query will refetch soon)
        queryClient.setQueryData(["tarefas", activeTab], (oldData: any) => {
          if (!oldData?.data) return oldData;
          return {
            ...oldData,
            data: oldData.data.map((t: any) => 
              t.id === activeId ? { ...t, column_id: destinationCol } : t
            )
          };
        });
        
        moveTaskMutation.mutate({ id: activeId.toString(), columnId: destinationCol });
      }
    }
  };

  // Unique Assignees for filter
  const uniqueAssignees = Array.from(new Set(cards.map((c) => c.assignee.initials))).map(
    (initials) => cards.find((c) => c.assignee.initials === initials)!.assignee
  );

  return (
    <div className="flex flex-col h-full overflow-hidden bg-background">
      {/* Topbar equivalent */}
      <div className="flex items-center justify-between px-6 py-4 border-b">
        <PageBreadcrumbs
          items={[
            { label: "Gestão & Operação" },
            { label: "Boards", isActive: true },
          ]}
        />
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="h-8">
            <Filter className="w-4 h-4 mr-1.5" /> Filtrar
          </Button>
          <Button size="sm" className="h-8 font-semibold" onClick={() => handleNewCardClick()}>
            <Plus className="w-4 h-4 mr-1.5" /> Novo Cartão
          </Button>
        </div>
      </div>

      <div className="flex flex-col flex-1 min-h-0 overflow-hidden">
        {/* Header & Tabs */}
        <div className="px-6 pt-4 pb-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <h1 className="text-[18px] font-extrabold tracking-tight">
                {activeBoard ? activeBoard.name : "Gestão de Tarefas"}
              </h1>
              <span className="text-[12px] text-muted-foreground font-semibold">
                {cards.length} cartões
              </span>
            </div>
            
            <div className="flex items-center gap-4">
              {/* Avatar Filters */}
              <div className="flex items-center -space-x-2">
                {uniqueAssignees.map((assignee) => (
                  <button
                    key={assignee.initials}
                    onClick={() => setActiveAssignee(activeAssignee === assignee.initials ? null : assignee.initials)}
                    className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-bold text-white border-2 transition-all ${
                      activeAssignee === assignee.initials ? "border-primary scale-110 z-10" : "border-background hover:scale-110 z-0"
                    }`}
                    style={{ backgroundColor: assignee.color }}
                    title={`Filtrar por ${assignee.initials}`}
                  >
                    {assignee.initials}
                  </button>
                ))}
              </div>

              {/* View Toggle */}
              <div className="flex items-center bg-muted/50 rounded-lg p-0.5 border border-border/50">
                <button 
                  onClick={() => setViewMode("kanban")}
                  className={`p-1.5 rounded-md transition-colors ${viewMode === "kanban" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  <LayoutDashboard className="w-4 h-4" />
                </button>
                <button 
                  onClick={() => setViewMode("list")}
                  className={`p-1.5 rounded-md transition-colors ${viewMode === "list" ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                  <List className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
          
          <div className="mt-3">
            <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
              <TabsList className="h-9 bg-transparent border-b border-border/40 w-full justify-start rounded-none p-0 space-x-6">
                <TabsTrigger
                  value="equipe"
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-foreground rounded-none px-1 pb-2.5 pt-1 text-[13px] font-bold text-muted-foreground"
                >
                  Tarefas da Equipe
                </TabsTrigger>
                {boards.map((board) => (
                  <TabsTrigger
                    key={board.id}
                    value={board.id}
                    className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-foreground rounded-none px-1 pb-2.5 pt-1 text-[13px] font-semibold text-muted-foreground"
                  >
                    {board.name}
                  </TabsTrigger>
                ))}
                <TabsTrigger
                  value="novo"
                  className="data-[state=active]:bg-transparent data-[state=active]:shadow-none data-[state=active]:border-b-2 data-[state=active]:border-primary data-[state=active]:text-primary rounded-none px-1 pb-2.5 pt-1 text-[13px] font-bold text-primary"
                >
                  + Novo board
                </TabsTrigger>
              </TabsList>
            </Tabs>
          </div>
        </div>

        {/* Board Container */}
        <div className="flex-1 min-h-0 p-6 overflow-hidden">
          {viewMode === "kanban" ? (
            <div className="grid grid-cols-4 gap-4 h-full">
              <DndContext
                sensors={sensors}
                collisionDetection={closestCorners}
                onDragStart={onDragStart}
                onDragOver={onDragOver}
                onDragEnd={onDragEnd}
              >
                {columns.map((col) => (
                  <KanbanColumn
                    key={col.id}
                    column={col}
                    cards={filteredCards.filter((c) => c.columnId === col.id)}
                    onCardClick={handleCardClick}
                    onNewCardClick={handleNewCardClick}
                  />
                ))}

                <DragOverlay>
                  {activeCard ? <KanbanCard card={activeCard} isOverlay /> : null}
                </DragOverlay>
              </DndContext>
            </div>
          ) : (
            <div className="h-full bg-card border border-border rounded-lg overflow-auto">
              <table className="w-full text-sm text-left">
                <thead className="text-xs text-muted-foreground uppercase bg-muted/50 border-b">
                  <tr>
                    <th className="px-4 py-3 font-bold">Paciente</th>
                    <th className="px-4 py-3 font-bold">Fase / Coluna</th>
                    <th className="px-4 py-3 font-bold">Responsável</th>
                    <th className="px-4 py-3 font-bold">Vencimento</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredCards.map(card => {
                    const column = columns.find(c => c.id === card.columnId);
                    return (
                      <tr key={card.id} className="border-b border-border hover:bg-muted/30 cursor-pointer" onClick={() => handleCardClick(card)}>
                        <td className="px-4 py-3 font-bold">{card.patientName}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold" style={{ backgroundColor: column?.color + '20', color: column?.color }}>
                            {column?.title}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full flex items-center justify-center text-[9px] font-bold text-white" style={{ backgroundColor: card.assignee.color }}>
                              {card.assignee.initials}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-muted-foreground">{card.dueDateText}</td>
                      </tr>
                    );
                  })}
                  {filteredCards.length === 0 && (
                    <tr>
                      <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">Nenhum cartão encontrado.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
      
      <CardModal 
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        card={editingCard}
      />
    </div>
  );
}
