import React, { useMemo, useState, useRef, useEffect } from "react";
import {
  ArrowLeft,
  Bot,
  Highlighter,
  FileText,
  ChevronLeft,
  ChevronRight,
  ZoomIn,
  ZoomOut,
  ExternalLink,
  Sparkles,
  MessageSquare,
  HelpCircle,
  Copy,
  Grid3X3,
  Languages,
  Loader2,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import type { KnowledgeArtifact, StudyModePaper } from "@/features/wiki/types/knowledge";
import { aiService } from "@/features/wiki/services/aiService";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { papersService } from "@/services/papers";
import type { PaperRow, TranslationResponse } from "@/api/v2/papers";
import { ScientificPaperCard } from "@/features/wiki/components/ScientificPaperCard";

interface StudyModeProps {
  artifact?: KnowledgeArtifact | null;
  onClose?: () => void;
  mode?: "detail" | "gallery";
  paper?: StudyModePaper | null;
}

function StudyModeGallery({ onSelectPaper }: { onSelectPaper: (paper: PaperRow) => void }) {
  const { data: papersData } = useQuery({
    queryKey: ["papers-gallery", "workspace"],
    queryFn: () => papersService.list({ status: "indexed", limit: 50 }),
  });

  const papers: PaperRow[] = papersData?.data ?? [];
  const queryClient = useQueryClient();
  const [importOpen, setImportOpen] = useState(false);
  const [importValue, setImportValue] = useState("");
  const [importType, setImportType] = useState<"doi" | "pmid">("doi");
  const [importing, setImporting] = useState(false);

  const handleImport = async () => {
    const value = importValue.trim();
    if (!value) return;
    setImporting(true);
    try {
      const res = await papersService.importPaper(
        importType === "doi" ? { doi: value } : { pmid: value },
      );
      const id = res.data.id;
      await papersService.generateEmbeddings(id);
      await queryClient.invalidateQueries({ queryKey: ["papers-gallery", "workspace"] });
      setImportOpen(false);
      setImportValue("");
      toast.success("Artigo importado e indexado com sucesso!");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao importar artigo.";
      toast.error(message);
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="p-4 md:p-6">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold">Artigos Científicos</h2>
          <p className="text-sm text-muted-foreground">
            Biblioteca de artigos publicados e indexados
          </p>
        </div>
        <Button variant="default" className="gap-2" onClick={() => setImportOpen(true)}>
          <Plus className="h-4 w-4" />
          Importar DOI/PMID
        </Button>
      </div>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Importar artigo científico</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={importType === "doi" ? "default" : "outline"}
                onClick={() => setImportType("doi")}
              >
                DOI
              </Button>
              <Button
                type="button"
                size="sm"
                variant={importType === "pmid" ? "default" : "outline"}
                onClick={() => setImportType("pmid")}
              >
                PMID
              </Button>
            </div>
            <Input
              placeholder={importType === "doi" ? "ex: 10.3390/medicina62081534" : "ex: 42654431"}
              value={importValue}
              onChange={(e) => setImportValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleImport()}
            />
            <p className="text-[11px] text-muted-foreground">
              O artigo será buscado, salvo e indexado para busca semântica.
            </p>
          </div>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline" size="sm">Cancelar</Button>
            </DialogClose>
            <Button size="sm" onClick={handleImport} disabled={importing || !importValue.trim()}>
              {importing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {importing ? "Importando..." : "Importar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {papers.length === 0 ? (
        <div className="flex h-60 items-center justify-center text-center text-muted-foreground">
          <div>
            <Grid3X3 className="mx-auto h-8 w-8 opacity-30 mb-2" />
            <p>Nenhum artigo na biblioteca</p>
            <p className="text-xs mt-1">Importe artigos usando o botão acima.</p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {papers.map((paper) => (
            <ScientificPaperCard
              key={paper.id}
              paper={{
                id: paper.id,
                title: paper.title,
                abstract: paper.abstract,
                authors: paper.authors,
                journal: paper.journal,
                pub_date: paper.pub_date,
                study_type: paper.study_type,
                pmid: paper.pmid,
                doi: paper.doi,
                pdf_r2_key: paper.pdf_r2_key,
                embedding_status: paper.embedding_status,
                url: paper.url,
              }}
              onView={() => onSelectPaper(paper)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function StudyModeDetail({ paper, onClose }: { paper: StudyModePaper; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<"chat" | "notes">("chat");
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([
    {
      role: "assistant",
      content:
        "Olá! Sou seu assistente clínico. Posso ajudar a extrair protocolos, resumir evidências ou encontrar dados específicos neste documento. O que você precisa?",
    },
  ]);
  const [query, setQuery] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.2);
  const chatInputRef = useRef<HTMLInputElement>(null);
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const [noteContent, setNoteContent] = useState("");
  const [savingNote, setSavingNote] = useState(false);
  const [translation, setTranslation] = useState<TranslationResponse | null>(null);
  const [showTranslation, setShowTranslation] = useState(false);
  const [translating, setTranslating] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setNoteContent("");
    papersService
      .listNotes(paper.id)
      .then((res) => {
        if (!cancelled && res.data.length > 0) setNoteContent(res.data[0].content);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [paper.id]);

  const handleSaveNote = async () => {
    if (!noteContent.trim()) return;
    setSavingNote(true);
    try {
      await papersService.addNote(paper.id, { content: noteContent });
      toast.success("Nota salva com sucesso!");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao salvar nota.";
      toast.error(message);
    } finally {
      setSavingNote(false);
    }
  };

  const handleTranslate = async () => {
    setTranslating(true);
    try {
      const res = await papersService.getTranslation(paper.id);
      setTranslation(res.data);
      setShowTranslation(true);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao traduzir.";
      toast.error(message);
    } finally {
      setTranslating(false);
    }
  };

  const artifactHostname = useMemo(() => {
    if (!paper.url) return "";
    try {
      return new URL(paper.url).hostname;
    } catch {
      return "";
    }
  }, [paper]);

  const isBlockedDomain = useMemo(() => {
    if (!artifactHostname) return false;
    const blockedDomains = [
      "pubmed.ncbi.nlm.nih.gov",
      "bjsm.bmj.com",
      "bmj.com",
      "apta.org",
      "doi.org",
      "nature.com",
      "sciencedirect.com",
      "nejm.org",
      "thelancet.com",
      "jamanetwork.com",
      "cochranelibrary.com",
    ];
    return blockedDomains.some((domain) => artifactHostname.includes(domain));
  }, [artifactHostname]);

  const isLikelyPdf = useMemo(() => {
    if (!paper.url) return false;
    const url = paper.url.toLowerCase();
    return url.endsWith(".pdf") || url.includes("type=printable") || url.includes("/pdf/");
  }, [paper]);

  const browserPdfUrl = useMemo(() => {
    if (!paper.url) return "";
    if (isBlockedDomain && !isLikelyPdf) return paper.url;

    const hash = `page=${pageNumber}&zoom=${Math.round(scale * 100)}`;
    const baseUrl = typeof paper.url === "string" ? paper.url.split("#")[0] : "";
    if (!baseUrl) return "";
    return `${baseUrl}#${hash}`;
  }, [paper, pageNumber, scale, isBlockedDomain, isLikelyPdf]);

  const handleSendMessage = async (textOverride?: string) => {
    const userMsg = textOverride || query;
    if (!userMsg.trim()) return;

    setMessages((prev) => [...prev, { role: "user", content: userMsg }]);
    setQuery("");
    setIsProcessing(true);
    setActiveTab("chat");

    try {
      const response = await aiService.askArtifact(paper.id, userMsg);
      setMessages((prev) => [...prev, { role: "assistant", content: response.answer }]);
    } catch {
      setTimeout(() => {
        const response = "O backend de IA não está acessível no momento.";
        setMessages((prev) => [...prev, { role: "assistant", content: response }]);
      }, 1000);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMagicAction = (type: "faq" | "flashcards" | "viva") => {
    const prompts = {
      faq: "Gere uma lista de 5 Perguntas Frequentes (FAQ) com respostas baseadas exclusivamente neste documento.",
      flashcards: "Crie 5 flashcards de estudo (frente e verso) cobrindo os conceitos mais importantes deste artigo.",
      viva: "Atue como um examinador clínico sênior. Faça-me 3 perguntas desafiadoras sobre este documento para testar meu conhecimento prático.",
    };
    handleSendMessage(prompts[type]);
    toast.success(`Gerando ${type.toUpperCase()} com IA...`);
  };

  const handleFocusChat = () => {
    setActiveTab("chat");
    setTimeout(() => chatInputRef.current?.focus(), 100);
  };

  const handleFocusNotes = () => {
    setActiveTab("notes");
    setTimeout(() => notesRef.current?.focus(), 100);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-background flex flex-col h-screen w-screen overflow-hidden animate-in fade-in duration-300">
      <header className="h-14 border-b flex items-center justify-between px-4 bg-card shrink-0 shadow-sm relative z-20">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="sm" onClick={onClose} className="gap-2 -ml-2">
            <ArrowLeft className="h-5 w-5" />
            <span className="hidden sm:inline font-bold text-xs uppercase tracking-tight">
              Voltar à Galeria
            </span>
          </Button>
          <div className="h-6 w-px bg-slate-200 hidden sm:block" />
          <div className="flex flex-col">
            <h1 className="text-sm font-bold truncate max-w-[200px] md:max-w-[400px] lg:max-w-[600px]">
              {paper.title}
            </h1>
            <span className="text-[10px] text-muted-foreground font-medium flex items-center gap-2 uppercase tracking-widest">
              {paper.studyType || "Artigo"} • {paper.year} •{" "}
              {paper.journal || "Journal N/A"}
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" className="hidden md:flex gap-2" onClick={handleFocusNotes}>
            <Highlighter className="h-4 w-4 text-orange-500" />
            Anotar
          </Button>
          <Button
            variant="outline"
            size="sm"
            className="hidden md:flex gap-2"
            onClick={handleTranslate}
            disabled={translating}
          >
            {translating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Languages className="h-4 w-4" />
            )}
            Traduzir
          </Button>
          <Button
            variant="default"
            size="sm"
            className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
            onClick={handleFocusChat}
          >
            <Bot className="h-4 w-4" />
            Perguntar à IA
          </Button>
        </div>
      </header>

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 bg-slate-100/50 relative border-r flex flex-col overflow-hidden">
          <div className="h-10 bg-white border-b flex items-center justify-center gap-4 px-4 shrink-0 shadow-sm relative z-10">
            {isLikelyPdf && (
              <>
                <div className="flex items-center gap-1 bg-slate-100 rounded-md p-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setPageNumber((prev) => Math.max(prev - 1, 1))}
                    disabled={pageNumber <= 1}
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-[11px] font-bold min-w-[70px] text-center px-2 text-slate-600">
                    PÁG. {pageNumber}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setPageNumber((prev) => prev + 1)}
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
                <div className="flex items-center gap-1 bg-slate-100 rounded-md p-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setScale((prev) => Math.max(prev - 0.1, 0.5))}
                  >
                    <ZoomOut className="h-4 w-4" />
                  </Button>
                  <span className="text-[11px] font-bold w-12 text-center text-slate-600">
                    {Math.round(scale * 100)}%
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-7 w-7"
                    onClick={() => setScale((prev) => Math.min(prev + 0.1, 2.5))}
                  >
                    <ZoomIn className="h-4 w-4" />
                  </Button>
                </div>
              </>
            )}
            {paper.url && (
              <Button variant="outline" size="sm" asChild className="h-7 px-3 text-[11px] font-bold uppercase tracking-tight">
                <a href={paper.url} target="_blank" rel="noreferrer">
                  <ExternalLink className="mr-1.5 h-3.5 w-3.5" />
                  {isLikelyPdf ? "Abrir PDF" : "Fonte Externa"}
                </a>
              </Button>
            )}
          </div>

          <div className="flex-1 overflow-auto bg-slate-200/50 p-4 md:p-8 flex justify-center">
            {paper.url ? (
              <div className="w-full max-w-5xl h-full min-h-[70vh] bg-white rounded-xl shadow-2xl overflow-hidden border relative">
                <iframe
                  key={browserPdfUrl}
                  src={browserPdfUrl}
                  title={paper.title}
                  className="h-full w-full border-0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  sandbox="allow-same-origin allow-scripts allow-forms allow-popups"
                />
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center h-full text-center text-slate-400">
                <FileText className="h-16 w-16 mb-4 opacity-20" />
                <p className="font-medium">Nenhum arquivo PDF associado a este artigo.</p>
              </div>
            )}
          </div>
        </div>

        <div className="w-full md:w-[400px] lg:w-[450px] flex flex-col bg-background border-l shadow-2xl z-10 shrink-0">
          <div className="flex border-b bg-muted">
            <button
              type="button"
              onClick={() => setActiveTab("chat")}
              className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest border-b-2 transition-all ${
                activeTab === "chat"
                  ? "border-blue-600 text-blue-600 bg-white"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <MessageSquare className="h-4 w-4" />
                Chat IA
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("notes")}
              className={`flex-1 py-4 text-xs font-bold uppercase tracking-widest border-b-2 transition-all ${
                activeTab === "notes"
                  ? "border-blue-600 text-blue-600 bg-white"
                  : "border-transparent text-muted-foreground hover:text-foreground hover:bg-card"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <FileText className="h-4 w-4" />
                Notas
              </div>
            </button>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden relative">
            {activeTab === "chat" ? (
              <>
                <div className="p-2 border-b bg-slate-50 flex gap-2 overflow-x-auto scrollbar-hide">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-[10px] font-bold uppercase shrink-0 gap-1 rounded-full border-primary/20 hover:bg-primary/5"
                    onClick={() => handleMagicAction("faq")}
                  >
                    <HelpCircle className="h-3 w-3 text-primary" /> FAQ
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-[10px] font-bold uppercase shrink-0 gap-1 rounded-full border-orange-200 hover:bg-orange-50"
                    onClick={() => handleMagicAction("flashcards")}
                  >
                    <Sparkles className="h-3 w-3 text-orange-500" /> Flashcards
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-[10px] font-bold uppercase shrink-0 gap-1 rounded-full border-blue-200 hover:bg-blue-50"
                    onClick={() => handleMagicAction("viva")}
                  >
                    <Bot className="h-3 w-3 text-blue-600" /> Viva Exam
                  </Button>
                </div>

                <ScrollArea className="flex-1 p-4 bg-muted">
                  <div className="space-y-6">
                    {messages.map((msg) => (
                      <div
                        key={`${msg.role}-${msg.content.slice(0, 30)}`}
                        className={`flex ${
                          msg.role === "user"
                            ? "justify-end"
                            : "justify-start animate-in slide-in-from-left-2 duration-300"
                        }`}
                      >
                        <div
                          className={`max-w-[90%] rounded-2xl p-4 shadow-sm ${
                            msg.role === "user"
                              ? "bg-blue-600 text-white rounded-tr-none"
                              : "bg-white text-slate-800 border rounded-tl-none"
                          }`}
                        >
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-2 mb-1">
                              {msg.role === "assistant" ? (
                                <Bot className="h-3.5 w-3.5 text-blue-600" />
                              ) : (
                                <div className="h-3.5 w-3.5 rounded-full bg-white/20" />
                              )}
                              <span className="text-[10px] font-black uppercase tracking-widest opacity-70">
                                {msg.role === "assistant" ? "FisioBrain IA" : "Você"}
                              </span>
                            </div>
                            <p className="text-sm leading-relaxed whitespace-pre-wrap">
                              {msg.content}
                            </p>
                            {msg.role === "assistant" && (
                              <div className="flex justify-end mt-2 pt-2 border-t border-slate-100">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 text-slate-400 hover:text-primary"
                                  onClick={() => {
                                    navigator.clipboard.writeText(msg.content);
                                    toast.success("Resposta copiada!");
                                  }}
                                >
                                  <Copy className="h-3 w-3" />
                                </Button>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    ))}
                    {isProcessing && (
                      <div className="flex justify-start">
                        <div className="bg-white rounded-2xl p-4 border rounded-tl-none flex items-center gap-2 shadow-sm">
                          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollArea>
                <div className="p-4 border-t bg-background shadow-[0_-4px_12px_rgba(0,0,0,0.03)]">
                  <div className="relative">
                    <Input
                      ref={chatInputRef}
                      placeholder="Pergunte sobre o documento..."
                      className="pr-12 h-11 rounded-xl bg-slate-50 border-slate-200 focus:bg-white transition-all shadow-inner"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      className="absolute right-1.5 top-1/2 -translate-y-1/2 h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg"
                      onClick={() => handleSendMessage()}
                      disabled={!query.trim() || isProcessing}
                    >
                      <ArrowLeft className="h-4 w-4 rotate-90" />
                    </Button>
                  </div>
                  <p className="text-[9px] text-muted-foreground mt-2 text-center font-bold uppercase tracking-tight">
                    Grounded Clinical IA • Verifique informações importantes
                  </p>
                </div>
              </>
            ) : (
              <div className="flex-1 flex flex-col bg-white">
                <div className="p-4 bg-slate-50 border-b flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                    Caderno de Estudos
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    className="h-7 text-[10px] font-bold uppercase tracking-tight"
                    onClick={handleSaveNote}
                    disabled={savingNote}
                  >
                    {savingNote ? <Loader2 className="h-3 w-3 animate-spin" /> : "Salvar"}
                  </Button>
                </div>
                <textarea
                  ref={notesRef}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="flex-1 w-full resize-none bg-transparent border-none focus:ring-0 text-sm p-6 placeholder:text-slate-300 leading-loose"
                  placeholder="Comece a digitar suas anotações, insights clínicos e reflexões sobre este artigo..."
                />
                <div className="p-4 border-t bg-slate-50 text-center">
                  <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter">
                    As notas são vinculadas permanentemente a este artigo.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
        <Dialog open={showTranslation} onOpenChange={setShowTranslation}>
          <DialogContent className="sm:max-w-2xl max-h-[80vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Tradução do Abstract (PT-BR)</DialogTitle>
            </DialogHeader>
            {translation && (
              <div className="space-y-4 text-sm">
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-500 mb-1">
                    Original (EN)
                  </p>
                  <p className="text-slate-600 leading-relaxed whitespace-pre-wrap">
                    {translation.abstract_original}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-black uppercase tracking-widest text-blue-600 mb-1">
                    Tradução (PT-BR)
                  </p>
                  <p className="text-slate-800 leading-relaxed whitespace-pre-wrap">
                    {translation.translation}
                  </p>
                </div>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

export function StudyMode({ artifact, onClose, mode = "detail", paper }: StudyModeProps) {
  const [selectedPaper, setSelectedPaper] = useState<PaperRow | null>(null);

  const artifactToStudyModePaper = (artifact: KnowledgeArtifact): StudyModePaper => ({
    id: artifact.id,
    title: artifact.title,
    authors: artifact.metadata?.authors?.map((a) => a.name) ?? [],
    journal: artifact.metadata?.journal,
    year: artifact.metadata?.year,
    studyType: artifact.type,
    url: artifact.url,
    doi: artifact.metadata?.doi,
  });

  if (mode === "gallery") {
    if (selectedPaper) {
      const converted: StudyModePaper = {
        id: selectedPaper.id,
        title: selectedPaper.title,
        authors: selectedPaper.authors ?? undefined,
        journal: selectedPaper.journal ?? undefined,
        year: selectedPaper.pub_date ? new Date(selectedPaper.pub_date).getFullYear() : undefined,
        studyType: selectedPaper.study_type ?? undefined,
        url: selectedPaper.url ?? undefined,
        pmid: selectedPaper.pmid ?? undefined,
        doi: selectedPaper.doi ?? undefined,
        embeddingStatus: selectedPaper.embedding_status,
        pdfUrl: selectedPaper.pdf_r2_key ? `/api/papers/${selectedPaper.id}/pdf` : undefined,
      };
      return <StudyModeDetail paper={converted} onClose={() => setSelectedPaper(null)} />;
    }
    return <StudyModeGallery onSelectPaper={setSelectedPaper} />;
  }

  if (paper) {
    return <StudyModeDetail paper={paper} onClose={onClose || (() => {})} />;
  }

  if (artifact) {
    return <StudyModeDetail paper={artifactToStudyModePaper(artifact)} onClose={onClose || (() => {})} />;
  }

  return null;
}
