import { useState, useRef, useEffect } from "react";
import {
  BrainCircuit,
  X,
  Send,
  Sparkles,
  BookOpen,
  Calendar,
  Stethoscope,
  Minimize2,
  Maximize2,
  RefreshCw,
  Filter,
  Cpu,
  Plus,
  Trash2,
  History,
  MessageSquare,
  Edit2,
  Check,
  ArrowLeft,
  Eraser,
  ExternalLink,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { copilotApi } from "@/api/v2/communications";
import { patientsApi } from "@/api/v2/patients";
import type { PatientRow } from "@/types/workers";

type FilterCategory = "all" | "clinical" | "pubmed" | "agenda";
type AIModelOption = "llama_3_3_70b" | "deepseek_r1" | "qwen_2_5_72b" | "llama_3_1_8b";

const MODEL_OPTIONS: Record<AIModelOption, { label: string; badge: string; desc: string }> = {
  llama_3_3_70b: { label: "Llama 3.3 (70B)", badge: "OURO 70B", desc: "Padrão Ouro • Cloudflare Edge" },
  deepseek_r1: { label: "DeepSeek R1 (32B)", badge: "REASONING", desc: "Raciocínio Clínico • Cloudflare Edge" },
  qwen_2_5_72b: { label: "Qwen 2.5 (72B)", badge: "MULTI 72B", desc: "Análise Ampla • Cloudflare Edge" },
  llama_3_1_8b: { label: "Llama 3.1 (8B)", badge: "SPEED 8B", desc: "Respostas Ultrarrápidas" },
};

export interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp: string;
  category?: FilterCategory;
  modelUsed?: AIModelOption;
}

export interface ChatThread {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  model: AIModelOption;
  category: FilterCategory;
  messages: ChatMessage[];
}

const STORAGE_KEY = "fisioflow_ai_chat_threads_v2";

const DEFAULT_WELCOME_MSG: ChatMessage = {
  id: "welcome",
  sender: "ai",
  text: "Olá! Sou o Copiloto de Inteligência Clínica do FisioFlow. Posso consultar sua agenda do dia, buscar prontuários de pacientes, pesquisar artigos no PubMed e analisar protocolos clínicos. Como posso ajudar agora?",
  timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  modelUsed: "llama_3_3_70b",
};

function createNewThreadObject(model: AIModelOption = "llama_3_3_70b"): ChatThread {
  const now = new Date();
  return {
    id: `thread-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
    title: `Conversa ${now.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })} - ${now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    model,
    category: "all",
    messages: [{ ...DEFAULT_WELCOME_MSG, id: `welcome-${Date.now()}` }],
  };
}

const CATEGORY_PROMPTS: Record<FilterCategory, string[]> = {
  all: [
    "📅 Consultar consultas agendadas de hoje",
    "🦴 Protocolo LCA (Semanas 1-4)",
    "🎯 Manguito Rotador CPG",
    "⚡ Critérios Retorno Esporte",
  ],
  clinical: [
    "🦴 Protocolo Pós-Op LCA (Semanas 1-4)",
    "🎯 Tendinopatia de Ombro CPG 2026",
    "🧘 Manejo Conservador Hérnia L4-L5",
    "⚡ Testes Específicos Joelho / Menisco",
  ],
  pubmed: [
    "🔬 Últimas evidências Osteoartrite Joelho",
    "📖 Meta-análise Exercício Terapêutico Lombalgia",
    "📑 Diretrizes RCT Reabilitação Tendão de Aquiles",
    "🧪 Nível de Evidência Terapia Manual",
  ],
  agenda: [
    "📅 Consultar consultas agendadas de hoje",
    "👤 Buscar paciente pelo nome",
    "🕒 Próximas sessões da agenda",
    "📊 Resumo das consultas de hoje",
  ],
};

export function GlobalAIChatWidget() {
  const [open, setOpen] = useState(false);
  const [minimized, setMinimized] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState<FilterCategory>("all");
  const [selectedModel, _setSelectedModel] = useState<AIModelOption>("llama_3_3_70b");

  // Multi-Thread CRUD State
  const [threads, setThreads] = useState<ChatThread[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch (e) {
      console.warn("Falha ao carregar histórico de conversas:", e);
    }
    return [createNewThreadObject()];
  });

  const [activeThreadId, setActiveThreadId] = useState<string>(() => {
    return threads[0]?.id || "";
  });

  // Thread Title Editing
  const [editingThreadId, setEditingThreadId] = useState<string | null>(null);
  const [editTitleInput, setEditTitleInput] = useState("");

  // Autocomplete @paciente
  const [patientMatches, setPatientMatches] = useState<PatientRow[]>([]);
  const [showPatientMenu, setShowPatientMenu] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Synchronize active thread with state
  const activeThread = threads.find((t) => t.id === activeThreadId) || threads[0];
  const messages = activeThread?.messages || [];

  // Persist threads to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(threads));
    } catch (e) {
      console.warn("Falha ao salvar conversas no localStorage:", e);
    }
  }, [threads]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (open && !showHistory) scrollToBottom();
  }, [messages, open, showHistory]);

  // CRUD Operations
  const handleCreateNewThread = () => {
    const newThread = createNewThreadObject(selectedModel);
    setThreads((prev) => [newThread, ...prev]);
    setActiveThreadId(newThread.id);
    setShowHistory(false);
  };

  const handleDeleteThread = (threadId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (threads.length <= 1) {
      // If deleting the only thread, replace with a clean new one
      const fresh = createNewThreadObject(selectedModel);
      setThreads([fresh]);
      setActiveThreadId(fresh.id);
      return;
    }

    const updated = threads.filter((t) => t.id !== threadId);
    setThreads(updated);
    if (activeThreadId === threadId) {
      setActiveThreadId(updated[0].id);
    }
  };

  const handleClearCurrentThread = () => {
    if (!activeThread) return;
    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              updatedAt: new Date().toISOString(),
              messages: [{ ...DEFAULT_WELCOME_MSG, id: `welcome-${Date.now()}` }],
            }
          : t,
      ),
    );
  };

  const handleStartRename = (thread: ChatThread, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingThreadId(thread.id);
    setEditTitleInput(thread.title);
  };

  const handleSaveRename = (threadId: string) => {
    if (!editTitleInput.trim()) {
      setEditingThreadId(null);
      return;
    }
    setThreads((prev) =>
      prev.map((t) => (t.id === threadId ? { ...t, title: editTitleInput.trim() } : t)),
    );
    setEditingThreadId(null);
  };

  // Input & @paciente handler
  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInput(val);

    const match = val.match(/@([\w\s]*)$/);
    if (match) {
      const term = match[1].trim();
      if (term.length >= 1) {
        patientsApi
          .list({ search: term, limit: 5 })
          .then((res) => {
            setPatientMatches(res.data || []);
            setShowPatientMenu(true);
          })
          .catch(() => {
            setPatientMatches([]);
            setShowPatientMenu(false);
          });
      } else {
        setPatientMatches([]);
        setShowPatientMenu(true);
      }
    } else {
      setShowPatientMenu(false);
    }
  };

  const selectPatient = (patient: PatientRow) => {
    const newInput = input.replace(/@[\w\s]*$/, `@${patient.full_name} `);
    setInput(newInput);
    setShowPatientMenu(false);
  };

  const sendMessage = async (textToSend?: string) => {
    const rawQuery = (textToSend ?? input).trim();
    if (!rawQuery || loading || !activeThread) return;

    let formattedQuery = rawQuery;
    if (activeCategory === "clinical") {
      formattedQuery = `[Filtro: Protocolos Clínicos] ${rawQuery}`;
    } else if (activeCategory === "pubmed") {
      formattedQuery = `[Filtro: PubMed Evidências] ${rawQuery}`;
    } else if (activeCategory === "agenda") {
      formattedQuery = `[Filtro: Agenda e Pacientes] ${rawQuery}`;
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: rawQuery,
      timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      category: activeCategory,
    };

    // Auto-update thread title if it's new
    const isFirstUserMessage = !activeThread.messages.some((m) => m.sender === "user");
    const updatedTitle = isFirstUserMessage
      ? rawQuery.length > 28
        ? `${rawQuery.substring(0, 28)}...`
        : rawQuery
      : activeThread.title;

    const newMessages = [...activeThread.messages, userMsg];

    setThreads((prev) =>
      prev.map((t) =>
        t.id === activeThread.id
          ? {
              ...t,
              title: updatedTitle,
              updatedAt: new Date().toISOString(),
              model: selectedModel,
              category: activeCategory,
              messages: newMessages,
            }
          : t,
      ),
    );

    setInput("");
    setShowPatientMenu(false);
    setLoading(true);

    try {
      // Send conversation context to backend
      const historyToSend = newMessages
        .filter((m) => m.id !== "welcome" && !m.id.startsWith("welcome-"))
        .slice(-6)
        .map((m) => ({
          role: m.sender === "user" ? ("user" as const) : ("assistant" as const),
          content: m.text,
        }));

      // Ensure formatted query is in the payload
      if (historyToSend.length > 0) {
        historyToSend[historyToSend.length - 1].content = formattedQuery;
      } else {
        historyToSend.push({ role: "user", content: formattedQuery });
      }

      const res = await copilotApi.chat(historyToSend, selectedModel);

      const aiMsg: ChatMessage = {
        id: `ai-${Date.now()}`,
        sender: "ai",
        text: res.answer || "Consulta concluída com sucesso.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        category: activeCategory,
        modelUsed: selectedModel,
      };

      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id
            ? {
                ...t,
                updatedAt: new Date().toISOString(),
                messages: [...t.messages, aiMsg],
              }
            : t,
        ),
      );
    } catch {
      const errorMsg: ChatMessage = {
        id: `err-${Date.now()}`,
        sender: "ai",
        text: "Desculpe, ocorreu uma falha no motor de IA selecionado. Tente mudar o modelo no topo ou reenviar a mensagem.",
        timestamp: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      };
      setThreads((prev) =>
        prev.map((t) =>
          t.id === activeThread.id
            ? {
                ...t,
                messages: [...t.messages, errorMsg],
              }
            : t,
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed bottom-3 right-3 z-40 font-[Nunito,sans-serif] print:hidden">
      {/* Floating Toggle Button when closed */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="group relative flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-full bg-primary hover:bg-primary/90 text-primary-foreground shadow-md hover:shadow-lg transition-all duration-300 hover:scale-105 focus:outline-none focus:ring-3 focus:ring-primary/30 active:scale-95 opacity-80 hover:opacity-100 cursor-pointer"
          title="Abrir Copiloto Clínico IA"
        >
          <BrainCircuit className="h-5 w-5 text-primary-foreground transition-transform group-hover:rotate-12" />
        </button>
      )}

      {/* Main Expanded Container */}
      {open && (
        <div
          className={cn(
            "flex flex-col overflow-hidden rounded-3xl border border-white/20 bg-white/90 dark:bg-slate-950/90 backdrop-blur-xl shadow-2xl transition-all duration-300",
            minimized
              ? "h-16 w-80"
              : "h-[620px] w-[420px] max-w-[calc(100vw-2rem)] max-h-[calc(100vh-3rem)]",
          )}
        >
          {/* Header */}
          <div className="flex items-center justify-between border-b border-white/10 bg-blue-600/95 backdrop-blur-md px-4 py-3 text-white">
            <div className="flex items-center gap-2.5 min-w-0">
              {showHistory ? (
                <button
                  type="button"
                  onClick={() => setShowHistory(false)}
                  className="rounded-lg p-1 hover:bg-blue-700 text-white transition shrink-0"
                  title="Voltar para a conversa"
                >
                  <ArrowLeft className="h-4 w-4" />
                </button>
              ) : (
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-blue-500 text-white shadow-sm ring-2 ring-blue-400/40 shrink-0">
                  <BrainCircuit className="h-4 w-4" />
                </span>
              )}

              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-sm font-black text-white truncate">
                    {showHistory ? "Histórico de Conversas" : activeThread?.title || "FisioFlow AI"}
                  </h3>
                  <Badge className="border-0 bg-blue-500/40 text-[9px] font-black uppercase text-sky-100 px-1.5 py-0 shrink-0">
                    ⚡ AUTO-ROUTER
                  </Badge>
                </div>

                {!showHistory && (
                  <div className="flex items-center gap-1 mt-0.5">
                    <Cpu className="h-3 w-3 text-sky-200 shrink-0" />
                    <span className="text-[11px] font-bold text-sky-100">Roteamento Automático Inteligente</span>
                  </div>
                )}
              </div>
            </div>

            {/* Header Action Buttons */}
            <div className="flex items-center gap-1 text-slate-200 shrink-0">
              {!showHistory && (
                <>
                  <button
                    type="button"
                    onClick={handleCreateNewThread}
                    className="rounded-lg p-1.5 hover:bg-blue-700 hover:text-white transition"
                    title="Nova Conversa"
                  >
                    <Plus className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowHistory(true)}
                    className="rounded-lg p-1.5 hover:bg-blue-700 hover:text-white transition relative"
                    title="Histórico de Conversas"
                  >
                    <History className="h-4 w-4" />
                    {threads.length > 1 && (
                      <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-sky-300 text-[9px] font-black text-blue-950">
                        {threads.length}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleClearCurrentThread}
                    className="rounded-lg p-1.5 hover:bg-blue-700 hover:text-white transition"
                    title="Limpar mensagens desta conversa"
                  >
                    <Eraser className="h-4 w-4" />
                  </button>
                </>
              )}

              <button
                type="button"
                onClick={() => setMinimized((prev) => !prev)}
                className="rounded-lg p-1.5 hover:bg-blue-700 hover:text-white transition"
                title={minimized ? "Expandir" : "Minimizar"}
              >
                {minimized ? <Maximize2 className="h-4 w-4" /> : <Minimize2 className="h-4 w-4" />}
              </button>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 hover:bg-blue-700 hover:text-white transition"
                title="Fechar"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Expanded Content */}
          {!minimized && (
            <>
              {/* HISTORY VIEW (CRUD) */}
              {showHistory ? (
                <div className="flex-1 flex flex-col overflow-hidden bg-slate-50/50 dark:bg-slate-900/50 p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                      Suas Conversas Salvas ({threads.length})
                    </span>
                    <Button
                      onClick={handleCreateNewThread}
                      size="sm"
                      className="bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold gap-1 rounded-xl h-8 px-3"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Nova Conversa
                    </Button>
                  </div>

                  <div className="flex-1 overflow-y-auto space-y-2 pr-1">
                    {threads.map((t) => {
                      const isActive = t.id === activeThreadId;
                      const isEditing = editingThreadId === t.id;
                      const lastMsg = t.messages[t.messages.length - 1];

                      return (
                        <div
                          key={t.id}
                          onClick={() => {
                            setActiveThreadId(t.id);
                            setShowHistory(false);
                          }}
                          className={cn(
                            "group flex flex-col p-3 rounded-2xl border transition-all cursor-pointer",
                            isActive
                              ? "bg-blue-50/90 dark:bg-blue-950/40 border-blue-300 dark:border-blue-700 shadow-sm"
                              : "bg-white dark:bg-slate-800/80 border-slate-200 dark:border-slate-700/70 hover:border-blue-400 hover:bg-blue-50/40 dark:hover:bg-slate-800",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <MessageSquare className="h-4 w-4 text-blue-600 dark:text-blue-400 shrink-0" />
                              {isEditing ? (
                                <input
                                  type="text"
                                  value={editTitleInput}
                                  onChange={(e) => setEditTitleInput(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === "Enter") handleSaveRename(t.id);
                                  }}
                                  onClick={(e) => e.stopPropagation()}
                                  className="text-xs font-bold bg-white dark:bg-slate-900 border border-blue-500 rounded px-2 py-0.5 text-slate-800 dark:text-slate-100 flex-1 outline-none"
                                  autoFocus
                                />
                              ) : (
                                <span className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                                  {t.title}
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100 shrink-0">
                              {isEditing ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleSaveRename(t.id);
                                  }}
                                  className="p-1 hover:text-green-600 transition"
                                  title="Salvar Nome"
                                >
                                  <Check className="h-3.5 w-3.5" />
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={(e) => handleStartRename(t, e)}
                                  className="p-1 text-slate-400 hover:text-blue-600 transition"
                                  title="Renomear Conversa"
                                >
                                  <Edit2 className="h-3.5 w-3.5" />
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={(e) => handleDeleteThread(t.id, e)}
                                className="p-1 text-slate-400 hover:text-red-600 transition"
                                title="Excluir Conversa"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-100 dark:border-slate-700/50 text-[11px] text-slate-400 font-medium">
                            <span className="truncate max-w-[240px]">
                              {lastMsg?.text || "Sem mensagens"}
                            </span>
                            <span className="shrink-0 font-semibold">
                              {t.messages.length} msg • {new Date(t.updatedAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ) : (
                /* CHAT MESSAGES VIEW */
                <>
                  {/* Category Filter Bar */}
                  <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800 bg-slate-50/90 dark:bg-slate-900/80 p-2 overflow-x-auto">
                    <Filter className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400 ml-1 shrink-0" />
                    <button
                      type="button"
                      onClick={() => setActiveCategory("all")}
                      className={cn(
                        "shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition-all flex items-center gap-1",
                        activeCategory === "all"
                          ? "bg-blue-600 text-white shadow-xs"
                          : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700",
                      )}
                    >
                      <Sparkles className="h-3 w-3" />
                      Todos
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveCategory("clinical")}
                      className={cn(
                        "shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition-all flex items-center gap-1",
                        activeCategory === "clinical"
                          ? "bg-blue-600 text-white shadow-xs"
                          : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700",
                      )}
                    >
                      <Stethoscope className="h-3 w-3" />
                      Clínico & CPG
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveCategory("pubmed")}
                      className={cn(
                        "shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition-all flex items-center gap-1",
                        activeCategory === "pubmed"
                          ? "bg-blue-600 text-white shadow-xs"
                          : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700",
                      )}
                    >
                      <BookOpen className="h-3 w-3" />
                      PubMed
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveCategory("agenda")}
                      className={cn(
                        "shrink-0 rounded-lg px-2.5 py-1 text-xs font-bold transition-all flex items-center gap-1",
                        activeCategory === "agenda"
                          ? "bg-blue-600 text-white shadow-xs"
                          : "bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700",
                      )}
                    >
                      <Calendar className="h-3 w-3" />
                      Agenda & @
                    </button>
                  </div>

                  {/* Messages Scroll Area */}
                  <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-transparent">
                    {messages.map((m) => (
                      <div
                        key={m.id}
                        className={cn(
                          "flex flex-col max-w-[88%] transition-all",
                          m.sender === "user" ? "ml-auto items-end" : "mr-auto items-start",
                        )}
                      >
                        <div
                          className={cn(
                            "rounded-2xl p-3.5 shadow-sm text-sm leading-relaxed",
                            m.sender === "user"
                              ? "bg-blue-600 text-white rounded-br-none font-medium"
                              : "bg-white dark:bg-slate-800 border border-slate-200/90 dark:border-slate-700 text-slate-900 dark:text-slate-100 rounded-bl-none font-normal",
                          )}
                        >
                          <div className="whitespace-pre-wrap text-sm leading-relaxed">
                            {(() => {
                              const text = m.text;
                              const linkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
                              const parts: React.ReactNode[] = [];
                              let lastIdx = 0;
                              let match: RegExpExecArray | null;

                              while ((match = linkRegex.exec(text)) !== null) {
                                if (match.index > lastIdx) {
                                  parts.push(text.substring(lastIdx, match.index));
                                }

                                const linkText = match[1];
                                const linkUrl = match[2];
                                const isUsp = linkUrl.includes("ezp.usp.br") || linkText.includes("USP");

                                parts.push(
                                  <a
                                    key={`link-${match.index}`}
                                    href={linkUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={cn(
                                      "inline-flex items-center gap-1.5 my-1 px-2.5 py-1 rounded-xl text-xs font-extrabold transition-all shadow-xs hover:scale-102",
                                      isUsp
                                        ? "bg-amber-500/20 text-amber-900 dark:text-amber-300 border border-amber-400/50 hover:bg-amber-500 hover:text-white"
                                        : "bg-blue-500/20 text-blue-900 dark:text-blue-200 border border-blue-400/50 hover:bg-blue-600 hover:text-white",
                                    )}
                                  >
                                    <span>{linkText}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0" />
                                  </a>,
                                );

                                lastIdx = linkRegex.lastIndex;
                              }

                              if (lastIdx < text.length) {
                                parts.push(text.substring(lastIdx));
                              }

                              return parts.length > 0 ? parts : text;
                            })()}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 mt-1 px-1">
                          <span className="text-[11px] text-slate-400 font-semibold">{m.timestamp}</span>
                          {m.sender === "ai" && m.modelUsed && (
                            <Badge className="border-0 bg-blue-100 dark:bg-blue-900/40 text-[9px] font-black text-blue-700 dark:text-blue-300 uppercase px-1 py-0">
                              {MODEL_OPTIONS[m.modelUsed]?.label || m.modelUsed}
                            </Badge>
                          )}
                        </div>
                      </div>
                    ))}

                    {loading && (
                      <div className="flex items-center gap-2.5 rounded-2xl bg-white dark:bg-slate-800 border border-blue-200 dark:border-blue-900/60 p-3.5 text-xs text-blue-700 dark:text-blue-300 font-bold w-fit shadow-xs">
                        <RefreshCw className="h-4 w-4 animate-spin text-blue-600" />
                        Processando via {MODEL_OPTIONS[selectedModel].label}...
                      </div>
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Quick Prompts Chips */}
                  <div className="border-t border-slate-200/80 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/60 backdrop-blur-md p-2 overflow-x-auto flex gap-1.5">
                    {CATEGORY_PROMPTS[activeCategory].map((qp) => (
                      <button
                        key={qp}
                        type="button"
                        onClick={() => sendMessage(qp)}
                        className="shrink-0 rounded-xl border border-blue-200 dark:border-slate-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-bold text-blue-900 dark:text-blue-300 hover:border-blue-500 hover:bg-blue-600 hover:text-white transition shadow-2xs"
                      >
                        {qp}
                      </button>
                    ))}
                  </div>

                  {/* Patient Autocomplete Menu (@paciente) */}
                  {showPatientMenu && (
                    <div className="border-t border-blue-200 bg-blue-50/95 dark:bg-slate-900 p-2 max-h-36 overflow-y-auto">
                      <p className="text-xs font-extrabold uppercase text-blue-800 dark:text-blue-400 mb-1 px-1">
                        Selecione o Paciente (Neon DB):
                      </p>
                      {patientMatches.length === 0 ? (
                        <p className="text-xs text-slate-500 px-1">Nenhum paciente encontrado...</p>
                      ) : (
                        patientMatches.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => selectPatient(p)}
                            className="w-full text-left px-2.5 py-1.5 text-xs font-bold text-slate-800 dark:text-slate-100 hover:bg-blue-200/70 dark:hover:bg-blue-900/70 rounded-lg flex items-center justify-between"
                          >
                            <span>{p.full_name}</span>
                            <span className="text-[11px] font-semibold text-slate-500">
                              {p.main_condition || "Ortopedia"}
                            </span>
                          </button>
                        ))
                      )}
                    </div>
                  )}

                  {/* Input Form */}
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      sendMessage();
                    }}
                    className="flex items-center gap-2 border-t border-slate-200 dark:border-slate-800 p-3 bg-white dark:bg-slate-950 backdrop-blur-md"
                  >
                    <input
                      type="text"
                      value={input}
                      onChange={handleInputChange}
                      placeholder={`Perguntar ao ${MODEL_OPTIONS[selectedModel].label}... (ou @paciente)`}
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 px-3.5 py-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100 dark:focus:ring-blue-900/50"
                    />
                    <Button
                      type="submit"
                      size="sm"
                      disabled={loading || !input.trim()}
                      className="h-10 w-10 rounded-xl bg-blue-600 p-0 text-white hover:bg-blue-700 disabled:opacity-40 shadow-sm shrink-0"
                    >
                      <Send className="h-4 w-4" />
                    </Button>
                  </form>
                </>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
