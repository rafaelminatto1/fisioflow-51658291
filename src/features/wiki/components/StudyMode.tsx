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
  Download,
  Upload,
  Link as LinkIcon,
  Check,
  BookOpen,
  Search,
  Pencil,
  Eye,
  CheckCircle2,
  Share2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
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
import { PaperEditDialog } from "@/features/wiki/components/PaperEditDialog";

interface StudyModeProps {
  artifact?: KnowledgeArtifact | null;
  onClose?: () => void;
  mode?: "detail" | "gallery";
  paper?: StudyModePaper | null;
}

function StudyModeGallery({ onSelectPaper }: { onSelectPaper: (paper: PaperRow) => void }) {
  const [searchTerm, setSearchTerm] = useState("");
  const queryClient = useQueryClient();

  const { data: papersData, isLoading } = useQuery({
    queryKey: ["papers-gallery", "workspace"],
    queryFn: () => papersService.list({ limit: 100 }),
  });

  const papers: PaperRow[] = papersData?.data ?? [];
  const [importOpen, setImportOpen] = useState(false);
  const [importValue, setImportValue] = useState("");
  const [importType, setImportType] = useState<"doi" | "pmid">("doi");
  const [importing, setImporting] = useState(false);

  // Estado para edição rápida via card
  const [editingPaper, setEditingPaper] = useState<PaperRow | null>(null);

  const filteredPapers = useMemo(() => {
    if (!searchTerm.trim()) return papers;
    const term = searchTerm.toLowerCase();
    return papers.filter(
      (p) =>
        p.title.toLowerCase().includes(term) ||
        (p.journal && p.journal.toLowerCase().includes(term)) ||
        (p.abstract && p.abstract.toLowerCase().includes(term)) ||
        (Array.isArray(p.authors) && p.authors.some((a) => a.toLowerCase().includes(term)))
    );
  }, [papers, searchTerm]);

  const handleImport = async () => {
    const value = importValue.trim();
    if (!value) return;
    setImporting(true);
    try {
      const res = await papersService.importPaper(
        importType === "doi" ? { doi: value } : { pmid: value }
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
    <div className="p-4 md:p-6 space-y-6">
      {/* Header & Ações */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Artigos Científicos</h2>
          <p className="text-sm text-slate-500">
            Biblioteca de artigos publicados, indexados e traduzidos para prática clínica
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="default" className="gap-2 bg-blue-600 hover:bg-blue-700 text-white shadow-sm font-semibold" onClick={() => setImportOpen(true)}>
            <Plus className="h-4 w-4" />
            Importar DOI/PMID
          </Button>
        </div>
      </div>

      {/* Barra de Busca */}
      <div className="relative max-w-md">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <Input
          placeholder="Buscar por título, periódico ou autor..."
          className="pl-10 h-10 bg-white border-slate-200 rounded-xl text-sm"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
        />
      </div>

      {/* Modal de Importação */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-md bg-white">
          <DialogHeader>
            <DialogTitle className="text-slate-900 font-bold">Importar artigo científico</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={importType === "doi" ? "default" : "outline"}
                onClick={() => setImportType("doi")}
                className={importType === "doi" ? "bg-blue-600 text-white" : ""}
              >
                DOI
              </Button>
              <Button
                type="button"
                size="sm"
                variant={importType === "pmid" ? "default" : "outline"}
                onClick={() => setImportType("pmid")}
                className={importType === "pmid" ? "bg-blue-600 text-white" : ""}
              >
                PMID
              </Button>
            </div>
            <Input
              placeholder={importType === "doi" ? "ex: 10.3390/medicina62081534" : "ex: 42654431"}
              value={importValue}
              onChange={(e) => setImportValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleImport()}
              className="bg-white"
            />
            <p className="text-[11px] text-slate-500">
              O artigo será buscado no PubMed/Crossref, salvo com metadados e indexado para busca clínica.
            </p>
          </div>
          <DialogFooter className="gap-2">
            <DialogClose asChild>
              <Button variant="outline" size="sm">Cancelar</Button>
            </DialogClose>
            <Button
              size="sm"
              onClick={handleImport}
              disabled={importing || !importValue.trim()}
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {importing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {importing ? "Importando..." : "Importar"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal de Edição de Artigo */}
      <PaperEditDialog
        open={!!editingPaper}
        onOpenChange={(open) => !open && setEditingPaper(null)}
        paper={editingPaper}
        onSuccess={() => {
          queryClient.invalidateQueries({ queryKey: ["papers-gallery"] });
        }}
        onDeleted={() => {
          queryClient.invalidateQueries({ queryKey: ["papers-gallery"] });
        }}
      />

      {/* Grid de Artigos */}
      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-56 bg-slate-100 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : filteredPapers.length === 0 ? (
        <div className="flex h-60 items-center justify-center text-center text-slate-500 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
          <div>
            <Grid3X3 className="mx-auto h-8 w-8 opacity-30 mb-2" />
            <p className="font-semibold text-slate-700">
              {searchTerm ? "Nenhum artigo encontrado para esta busca" : "Nenhum artigo na biblioteca"}
            </p>
            <p className="text-xs text-slate-400 mt-1">
              {searchTerm ? "Tente buscar com outros termos." : "Importe artigos usando o botão acima."}
            </p>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filteredPapers.map((paper) => (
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
              onEdit={() => setEditingPaper(paper)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function StudyModeDetail({
  paper: initialPaper,
  onClose,
}: {
  paper: StudyModePaper;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [paper, setPaper] = useState<StudyModePaper>(initialPaper);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);

  // Modo de visualização do leitor: PDF original | Tradução PT-BR | Link / Fonte Oficial
  const [viewerMode, setViewerMode] = useState<"pdf" | "translation" | "source">(() => {
    if (initialPaper.pdfUrl || initialPaper.pdf_r2_key) return "pdf";
    if (initialPaper.abstract) return "translation";
    return "source";
  });

  // Aba lateral: Chat IA ou Notas
  const [activeTab, setActiveTab] = useState<"chat" | "notes">("chat");
  const [messages, setMessages] = useState<{ role: "user" | "assistant"; content: string }[]>([
    {
      role: "assistant",
      content:
        "Olá! Sou seu assistente clínico. Posso extrair parâmetros dosagens, resumir evidências, analisar metodologia ou responder dúvidas sobre este artigo. O que você gostaria de explorar?",
    },
  ]);
  const [query, setQuery] = useState("");
  const [isProcessing, setIsProcessing] = useState(false);

  // Controles de zoom e página do PDF
  const [pageNumber, setPageNumber] = useState(1);
  const [scale, setScale] = useState(1.1);

  // Notas
  const chatInputRef = useRef<HTMLInputElement>(null);
  const notesRef = useRef<HTMLTextAreaElement>(null);
  const [noteContent, setNoteContent] = useState("");
  const [savingNote, setSavingNote] = useState(false);

  // Tradução
  const [translation, setTranslation] = useState<TranslationResponse | null>(null);
  const [translating, setTranslating] = useState(false);
  const [showOriginalInTranslation, setShowOriginalInTranslation] = useState(true);
  const [copiedTranslation, setCopiedTranslation] = useState(false);

  // Upload rápido de PDF direto do leitor
  const [isUploadingPdf, setIsUploadingPdf] = useState(false);
  const pdfInputRef = useRef<HTMLInputElement>(null);

  // Carregar notas existentes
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

  // Carregar tradução automaticamente se entrar na aba de tradução e ainda não houver
  useEffect(() => {
    if (viewerMode === "translation" && !translation && !translating) {
      handleTranslate();
    }
  }, [viewerMode]);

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
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao traduzir artigo.";
      toast.error(message);
    } finally {
      setTranslating(false);
    }
  };

  const handleCopyTranslation = () => {
    if (!translation?.translation) return;
    navigator.clipboard.writeText(translation.translation);
    setCopiedTranslation(true);
    toast.success("Tradução copiada para a área de transferência!");
    setTimeout(() => setCopiedTranslation(false), 2000);
  };

  const handleDirectPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingPdf(true);
    const toastId = toast.loading("Enviando arquivo PDF...");
    try {
      const formData = new FormData();
      formData.append("file", file);
      await papersService.uploadPdf(paper.id, formData);

      const newPdfUrl = `/api/papers/${paper.id}/pdf`;
      setPaper((prev) => ({
        ...prev,
        pdfUrl: newPdfUrl,
        pdf_r2_key: `papers/${paper.id}/${file.name}`,
      }));
      setViewerMode("pdf");
      queryClient.invalidateQueries({ queryKey: ["papers-gallery"] });
      toast.success("PDF original anexado e disponível para leitura!", { id: toastId });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao enviar arquivo PDF.";
      toast.error(message, { id: toastId });
    } finally {
      setIsUploadingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = "";
    }
  };

  // URL do PDF (prioriza endpoint local de R2, depois link direto de PDF)
  const resolvedPdfUrl = useMemo(() => {
    if (paper.pdfUrl) return paper.pdfUrl;
    if (paper.pdf_r2_key) return `/api/papers/${paper.id}/pdf`;
    if (paper.url) {
      const lower = paper.url.toLowerCase();
      if (lower.endsWith(".pdf") || lower.includes("/pdf/")) {
        return paper.url;
      }
    }
    return null;
  }, [paper]);

  // URL externa para o site oficial (PubMed, DOI ou link direto)
  const siteUrl = useMemo(() => {
    if (paper.url) return paper.url;
    if (paper.doi) return `https://doi.org/${paper.doi}`;
    if (paper.pmid) return `https://pubmed.ncbi.nlm.nih.gov/${paper.pmid}/`;
    return null;
  }, [paper]);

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
        const response = "O assistente de IA está indisponível no momento. Tente novamente em instantes.";
        setMessages((prev) => [...prev, { role: "assistant", content: response }]);
      }, 1000);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleMagicAction = (type: "faq" | "flashcards" | "viva") => {
    const prompts = {
      faq: "Gere uma lista de 5 Perguntas Frequentes (FAQ) com respostas práticas baseadas exclusivamente neste documento.",
      flashcards: "Crie 5 flashcards clínicos de estudo (frente e verso) cobrindo os conceitos mais importantes deste artigo.",
      viva: "Atue como um preceptor sênior de fisioterapia. Faça-me 3 perguntas desafiadoras sobre a aplicação clínica deste artigo.",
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
    <div className="fixed inset-0 z-[100] bg-slate-900/40 flex flex-col h-screen w-screen overflow-hidden animate-in fade-in duration-200">
      {/* Diálogo de Edição Completa */}
      <PaperEditDialog
        open={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        paper={{
          id: paper.id,
          organization_id: paper.organization_id || "",
          title: paper.title,
          abstract: paper.abstract || null,
          authors: paper.authors || null,
          journal: paper.journal || null,
          pub_date: paper.year ? String(paper.year) : null,
          study_type: paper.studyType || null,
          url: paper.url || null,
          doi: paper.doi || null,
          pmid: paper.pmid || null,
          pdf_r2_key: paper.pdf_r2_key || null,
          embedding_status: (paper.embeddingStatus as any) || "indexed",
        }}
        onSuccess={(updated) => {
          setPaper({
            id: updated.id,
            title: updated.title,
            abstract: updated.abstract,
            authors: updated.authors,
            journal: updated.journal,
            year: updated.pub_date ? parseInt(updated.pub_date) || undefined : undefined,
            studyType: updated.study_type,
            url: updated.url,
            doi: updated.doi,
            pmid: updated.pmid,
            embeddingStatus: updated.embedding_status,
            pdfUrl: updated.pdf_r2_key ? `/api/papers/${updated.id}/pdf` : undefined,
            pdf_r2_key: updated.pdf_r2_key,
          });
          queryClient.invalidateQueries({ queryKey: ["papers-gallery"] });
        }}
        onDeleted={() => {
          queryClient.invalidateQueries({ queryKey: ["papers-gallery"] });
          onClose();
        }}
      />

      {/* Input oculto para upload direto de PDF */}
      <input
        ref={pdfInputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="hidden"
        onChange={handleDirectPdfUpload}
      />

      {/* Header Principal */}
      <header className="h-14 border-b border-slate-200 flex items-center justify-between px-4 bg-white text-slate-900 shrink-0 shadow-sm relative z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Button variant="ghost" size="sm" onClick={onClose} className="gap-1.5 -ml-2 text-slate-600 hover:text-slate-900 hover:bg-slate-100">
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline font-bold text-xs uppercase tracking-tight">
              Voltar
            </span>
          </Button>

          <div className="h-6 w-px bg-slate-200 hidden sm:block" />

          <div className="flex flex-col min-w-0">
            <h1 className="text-sm font-bold text-slate-900 truncate max-w-[220px] sm:max-w-[350px] md:max-w-[500px] lg:max-w-[650px]" title={paper.title}>
              {paper.title}
            </h1>
            <span className="text-[10px] text-slate-500 font-medium flex items-center gap-2 truncate">
              <span className="font-semibold text-blue-700">{paper.studyType || "Artigo"}</span>
              {paper.year && <span>• {paper.year}</span>}
              {paper.journal && <span>• {paper.journal}</span>}
            </span>
          </div>
        </div>

        {/* Botões de Ação do Topo */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {siteUrl && (
            <Button
              variant="outline"
              size="sm"
              className="hidden lg:flex gap-1.5 text-xs font-semibold text-slate-700 border-slate-300 hover:bg-slate-50"
              onClick={() => window.open(siteUrl, "_blank", "noopener,noreferrer")}
              title="Abrir no site oficial da revista ou PubMed"
            >
              <ExternalLink className="h-3.5 w-3.5 text-blue-600" />
              Site Oficial ↗
            </Button>
          )}

          <Button
            variant="outline"
            size="sm"
            className="gap-1.5 text-xs font-semibold text-slate-700 border-slate-300 hover:bg-slate-50"
            onClick={() => setIsEditDialogOpen(true)}
          >
            <Pencil className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden sm:inline">Editar</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            className="hidden md:flex gap-1.5 text-xs font-semibold text-slate-700 border-slate-300 hover:bg-slate-50"
            onClick={handleFocusNotes}
          >
            <Highlighter className="h-3.5 w-3.5 text-amber-600" />
            <span className="hidden sm:inline">Anotar</span>
          </Button>

          <Button
            variant="default"
            size="sm"
            className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 text-xs font-bold shadow-sm"
            onClick={handleFocusChat}
          >
            <Bot className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Perguntar IA</span>
          </Button>
        </div>
      </header>

      {/* Corpo com Split Layout (Visualizador à Esquerda, Chat/Notas à Direita) */}
      <div className="flex-1 flex overflow-hidden bg-slate-100">
        {/* Painel Esquerdo: Leitor / Tradução / Fonte */}
        <div className="flex-1 flex flex-col overflow-hidden bg-white border-r border-slate-200 relative">
          {/* Barra de Abas do Leitor: PDF Original, Tradução PT-BR, Link / Fonte */}
          <div className="h-11 bg-slate-50 border-b border-slate-200 flex items-center justify-between px-3 sm:px-4 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => setViewerMode("pdf")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  viewerMode === "pdf"
                    ? "bg-white text-blue-700 shadow-sm border border-slate-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                <span>PDF Original</span>
                {resolvedPdfUrl && (
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setViewerMode("translation")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  viewerMode === "translation"
                    ? "bg-white text-blue-700 shadow-sm border border-slate-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <Languages className="h-3.5 w-3.5" />
                <span>Tradução (PT-BR)</span>
                {translation && (
                  <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setViewerMode("source")}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
                  viewerMode === "source"
                    ? "bg-white text-blue-700 shadow-sm border border-slate-200"
                    : "text-slate-600 hover:text-slate-900 hover:bg-slate-100"
                }`}
              >
                <LinkIcon className="h-3.5 w-3.5" />
                <span>Link & Fonte</span>
              </button>
            </div>

            {/* Ações contextuais de acordo com o modo do leitor */}
            <div className="flex items-center gap-1">
              {viewerMode === "pdf" && resolvedPdfUrl && (
                <>
                  <div className="hidden sm:flex items-center gap-0.5 bg-slate-200/70 rounded-lg p-0.5 mr-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => setPageNumber((prev) => Math.max(prev - 1, 1))}
                      disabled={pageNumber <= 1}
                      title="Página anterior"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                    </Button>
                    <span className="text-[11px] font-bold px-1.5 text-slate-700">
                      Pág. {pageNumber}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => setPageNumber((prev) => prev + 1)}
                      title="Próxima página"
                    >
                      <ChevronRight className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <div className="hidden sm:flex items-center gap-0.5 bg-slate-200/70 rounded-lg p-0.5 mr-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => setScale((prev) => Math.max(prev - 0.1, 0.5))}
                      title="Diminuir zoom"
                    >
                      <ZoomOut className="h-3.5 w-3.5" />
                    </Button>
                    <span className="text-[11px] font-bold px-1 text-slate-700">
                      {Math.round(scale * 100)}%
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => setScale((prev) => Math.min(prev + 0.1, 2.5))}
                      title="Aumentar zoom"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <Button variant="ghost" size="sm" asChild className="h-7 px-2 text-[11px] font-semibold text-slate-600 hover:text-slate-900">
                    <a href={resolvedPdfUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="mr-1 h-3 w-3" />
                      Nova Aba
                    </a>
                  </Button>

                  <Button variant="ghost" size="sm" asChild className="h-7 px-2 text-[11px] font-semibold text-slate-600 hover:text-slate-900">
                    <a href={resolvedPdfUrl} download={`${paper.title.slice(0, 30)}.pdf`}>
                      <Download className="mr-1 h-3 w-3" />
                      Baixar
                    </a>
                  </Button>
                </>
              )}

              {viewerMode === "translation" && (
                <div className="flex items-center gap-1.5">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-[11px] font-semibold text-slate-700 border-slate-300"
                    onClick={handleCopyTranslation}
                    disabled={!translation?.translation}
                  >
                    {copiedTranslation ? (
                      <>
                        <Check className="h-3 w-3 mr-1 text-emerald-600" />
                        Copiado!
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3 mr-1" />
                        Copiar
                      </>
                    )}
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-[11px] font-semibold text-slate-700 border-slate-300"
                    onClick={handleTranslate}
                    disabled={translating}
                  >
                    {translating ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    ) : (
                      <Sparkles className="h-3 w-3 mr-1 text-amber-500" />
                    )}
                    Atualizar Tradução
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Área Central de Conteúdo do Leitor */}
          <div className="flex-1 overflow-auto p-4 md:p-6 bg-slate-100 flex justify-center">
            {/* MODO 1: PDF ORIGINAL */}
            {viewerMode === "pdf" && (
              resolvedPdfUrl ? (
                <div className="w-full max-w-5xl h-full min-h-[70vh] bg-white rounded-xl shadow-md overflow-hidden border border-slate-200 relative">
                  <iframe
                    key={`${resolvedPdfUrl}-${pageNumber}-${scale}`}
                    src={`${resolvedPdfUrl}#page=${pageNumber}&zoom=${Math.round(scale * 100)}`}
                    title={paper.title}
                    className="h-full w-full border-0 bg-white"
                  />
                </div>
              ) : (
                <div className="w-full max-w-2xl my-auto p-8 rounded-2xl bg-white border border-slate-200 shadow-sm text-center space-y-5">
                  <div className="h-16 w-16 mx-auto rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <FileText className="h-8 w-8" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-bold text-slate-900">
                      Nenhum PDF original anexado a este artigo
                    </h3>
                    <p className="text-sm text-slate-500 max-w-md mx-auto">
                      Os metadados e o resumo estão salvos. Você pode anexar o arquivo PDF original para leitura direta ou consultar a fonte externa.
                    </p>
                  </div>

                  <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                    <Button
                      variant="default"
                      className="gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold w-full sm:w-auto"
                      onClick={() => pdfInputRef.current?.click()}
                      disabled={isUploadingPdf}
                    >
                      {isUploadingPdf ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Upload className="h-4 w-4" />
                      )}
                      {isUploadingPdf ? "Enviando..." : "Fazer Upload do PDF Original"}
                    </Button>

                    {siteUrl && (
                      <Button
                        variant="outline"
                        className="gap-2 text-slate-700 border-slate-300 w-full sm:w-auto"
                        onClick={() => window.open(siteUrl, "_blank", "noopener,noreferrer")}
                      >
                        <ExternalLink className="h-4 w-4 text-blue-600" />
                        Acessar no Site da Publicação
                      </Button>
                    )}

                    {paper.abstract && (
                      <Button
                        variant="ghost"
                        className="gap-1.5 text-blue-600 hover:text-blue-700 hover:bg-blue-50 w-full sm:w-auto"
                        onClick={() => setViewerMode("translation")}
                      >
                        <Languages className="h-4 w-4" />
                        Ver Tradução PT-BR
                      </Button>
                    )}
                  </div>
                </div>
              )
            )}

            {/* MODO 2: TRADUÇÃO PT-BR */}
            {viewerMode === "translation" && (
              <div className="w-full max-w-4xl space-y-6">
                {translating ? (
                  <div className="p-12 rounded-2xl bg-white border border-slate-200 text-center space-y-4 shadow-sm">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-slate-900">Traduzindo com Inteligência Artificial</h4>
                      <p className="text-xs text-slate-500">
                        Convertendo terminologia científica para português clínico (PT-BR) via Llama 3.3 70B...
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Card Principal de Tradução */}
                    <div className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8 shadow-sm space-y-6">
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100">
                        <div>
                          <span className="text-[10px] font-black uppercase tracking-widest text-blue-600">
                            Tradução Clínica PT-BR
                          </span>
                          <h2 className="text-lg font-bold text-slate-900 mt-1">
                            {paper.title}
                          </h2>
                        </div>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-8 text-xs font-semibold gap-1.5 text-slate-700"
                            onClick={() => setShowOriginalInTranslation((prev) => !prev)}
                          >
                            <Eye className="h-3.5 w-3.5 text-slate-500" />
                            {showOriginalInTranslation ? "Ocultar Original" : "Comparar Original"}
                          </Button>
                        </div>
                      </div>

                      {/* Texto Traduzido */}
                      <div className="space-y-3">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                          Resumo / Abstract Traduzido
                        </h4>
                        <div className="text-slate-800 text-sm md:text-base leading-relaxed whitespace-pre-wrap font-sans bg-slate-50 p-5 rounded-xl border border-slate-100">
                          {translation?.translation || (
                            <span className="text-slate-400 italic">
                              Tradução não disponível. Clique em "Atualizar Tradução" acima para gerar.
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Original em Inglês para Comparação */}
                      {showOriginalInTranslation && (
                        <div className="space-y-3 pt-2 border-t border-slate-100">
                          <div className="flex items-center justify-between">
                            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                              Original em Inglês (Para conferência)
                            </h4>
                            <span className="text-[10px] font-medium text-slate-400">
                              {paper.journal || "Fonte original"}
                            </span>
                          </div>
                          <div className="text-slate-600 text-xs md:text-sm leading-relaxed whitespace-pre-wrap font-sans bg-white p-4 rounded-xl border border-slate-200">
                            {translation?.abstract_original || paper.abstract || "Texto original não disponível."}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* MODO 3: LINK & FONTE OFICIAL */}
            {viewerMode === "source" && (
              <div className="w-full max-w-3xl space-y-6">
                <div className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8 shadow-sm space-y-6">
                  <div className="pb-4 border-b border-slate-100 space-y-2">
                    <span className="text-[10px] font-black uppercase tracking-widest text-slate-500">
                      Metadados & Acesso à Publicação
                    </span>
                    <h2 className="text-lg font-bold text-slate-900 leading-snug">
                      {paper.title}
                    </h2>
                  </div>

                  {/* Botões de Acesso Direto */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {siteUrl && (
                      <Button
                        size="lg"
                        className="gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-sm"
                        onClick={() => window.open(siteUrl, "_blank", "noopener,noreferrer")}
                      >
                        <ExternalLink className="h-4 w-4" />
                        Abrir no Site Oficial ↗
                      </Button>
                    )}

                    {paper.pmid && (
                      <Button
                        variant="outline"
                        size="lg"
                        className="gap-2 text-slate-700 border-slate-300 font-semibold text-sm hover:bg-slate-50"
                        onClick={() => window.open(`https://pubmed.ncbi.nlm.nih.gov/${paper.pmid}/`, "_blank", "noopener,noreferrer")}
                      >
                        <BookOpen className="h-4 w-4 text-blue-600" />
                        Ver no PubMed (PMID: {paper.pmid}) ↗
                      </Button>
                    )}
                  </div>

                  {/* Detalhes Bibliográficos */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Periódico / Revista</span>
                      <p className="text-sm font-semibold text-slate-800">{paper.journal || "Não informado"}</p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Data / Ano</span>
                      <p className="text-sm font-semibold text-slate-800">{paper.year || "Não informado"}</p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Tipo de Estudo</span>
                      <p className="text-sm font-semibold text-slate-800">{paper.studyType || "Não informado"}</p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
                      <span className="text-[10px] font-bold uppercase text-slate-400">DOI</span>
                      {paper.doi ? (
                        <a
                          href={`https://doi.org/${paper.doi}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm font-semibold text-blue-600 hover:underline flex items-center gap-1"
                        >
                          {paper.doi} <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : (
                        <p className="text-sm text-slate-500">Não informado</p>
                      )}
                    </div>
                  </div>

                  {/* Autores */}
                  {paper.authors && paper.authors.length > 0 && (
                    <div className="space-y-1.5 pt-2">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Autores</span>
                      <p className="text-sm text-slate-700 leading-relaxed font-medium">
                        {Array.isArray(paper.authors) ? paper.authors.join(", ") : paper.authors}
                      </p>
                    </div>
                  )}

                  {/* Abstract Resumido */}
                  {paper.abstract && (
                    <div className="space-y-1.5 pt-2 border-t border-slate-100">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Resumo Original (Inglês)</span>
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap bg-slate-50 p-4 rounded-xl">
                        {paper.abstract}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Painel Direito: Chat IA e Notas Clínicas */}
        <div className="w-full md:w-[380px] lg:w-[420px] flex flex-col bg-white border-l border-slate-200 z-10 shrink-0">
          {/* Alternador Chat / Notas */}
          <div className="flex border-b border-slate-200 bg-slate-50">
            <button
              type="button"
              onClick={() => setActiveTab("chat")}
              className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                activeTab === "chat"
                  ? "border-blue-600 text-blue-600 bg-white"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <MessageSquare className="h-4 w-4" />
                Assistente IA
              </div>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("notes")}
              className={`flex-1 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all ${
                activeTab === "notes"
                  ? "border-blue-600 text-blue-600 bg-white"
                  : "border-transparent text-slate-500 hover:text-slate-800"
              }`}
            >
              <div className="flex items-center justify-center gap-2">
                <FileText className="h-4 w-4" />
                Caderno de Notas
              </div>
            </button>
          </div>

          <div className="flex-1 flex flex-col overflow-hidden relative">
            {activeTab === "chat" ? (
              <>
                {/* Ações Rápidas de IA */}
                <div className="p-2 border-b border-slate-200 bg-slate-50 flex gap-2 overflow-x-auto scrollbar-hide">
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-[10px] font-bold uppercase shrink-0 gap-1 rounded-lg border-slate-300 text-slate-700 hover:bg-white"
                    onClick={() => handleMagicAction("faq")}
                  >
                    <HelpCircle className="h-3 w-3 text-blue-600" /> FAQ Clínico
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-[10px] font-bold uppercase shrink-0 gap-1 rounded-lg border-amber-300 text-amber-800 hover:bg-amber-50"
                    onClick={() => handleMagicAction("flashcards")}
                  >
                    <Sparkles className="h-3 w-3 text-amber-500" /> Flashcards
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 text-[10px] font-bold uppercase shrink-0 gap-1 rounded-lg border-emerald-300 text-emerald-800 hover:bg-emerald-50"
                    onClick={() => handleMagicAction("viva")}
                  >
                    <Bot className="h-3 w-3 text-emerald-600" /> Caso Prático
                  </Button>
                </div>

                {/* Mensagens de Chat */}
                <ScrollArea className="flex-1 p-4 bg-slate-50">
                  <div className="space-y-4">
                    {messages.map((msg, index) => (
                      <div
                        key={index}
                        className={`flex ${
                          msg.role === "user"
                            ? "justify-end"
                            : "justify-start animate-in slide-in-from-left-2 duration-200"
                        }`}
                      >
                        <div
                          className={`max-w-[90%] rounded-2xl p-4 shadow-sm ${
                            msg.role === "user"
                              ? "bg-blue-600 text-white rounded-tr-none"
                              : "bg-white text-slate-800 border border-slate-200 rounded-tl-none"
                          }`}
                        >
                          <div className="flex flex-col gap-1.5">
                            <div className="flex items-center gap-2 mb-0.5">
                              {msg.role === "assistant" ? (
                                <Bot className="h-3.5 w-3.5 text-blue-600" />
                              ) : (
                                <div className="h-3.5 w-3.5 rounded-full bg-white/20" />
                              )}
                              <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                                {msg.role === "assistant" ? "FisioBrain IA" : "Você"}
                              </span>
                            </div>
                            <p className="text-xs md:text-sm leading-relaxed whitespace-pre-wrap">
                              {msg.content}
                            </p>
                            {msg.role === "assistant" && (
                              <div className="flex justify-end mt-1 pt-1.5 border-t border-slate-100">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  className="h-6 w-6 text-slate-400 hover:text-blue-600"
                                  onClick={() => {
                                    navigator.clipboard.writeText(msg.content);
                                    toast.success("Resposta copiada!");
                                  }}
                                  title="Copiar resposta"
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
                        <div className="bg-white rounded-2xl p-3 border border-slate-200 rounded-tl-none flex items-center gap-2 shadow-sm">
                          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                          <div className="w-1.5 h-1.5 bg-blue-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                        </div>
                      </div>
                    )}
                  </div>
                </ScrollArea>

                {/* Input de Chat */}
                <div className="p-3 border-t border-slate-200 bg-white">
                  <div className="relative">
                    <Input
                      ref={chatInputRef}
                      placeholder="Pergunte sobre intervenções, dosagem, achados..."
                      className="pr-10 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs focus:bg-white transition-all"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                      onKeyDown={(e) => e.key === "Enter" && handleSendMessage()}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      className="absolute right-1 top-1/2 -translate-y-1/2 h-8 w-8 text-blue-600 hover:text-blue-700 hover:bg-blue-50 rounded-lg"
                      onClick={() => handleSendMessage()}
                      disabled={!query.trim() || isProcessing}
                    >
                      <ArrowLeft className="h-4 w-4 rotate-90" />
                    </Button>
                  </div>
                  <p className="text-[9px] text-slate-400 mt-1.5 text-center font-semibold uppercase tracking-tight">
                    FisioBrain Grounded AI • Informações clínicas verificadas
                  </p>
                </div>
              </>
            ) : (
              /* Aba de Notas Clínicas */
              <div className="flex-1 flex flex-col bg-white">
                <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600">
                    Anotações Pessoais do Artigo
                  </span>
                  <Button
                    variant="default"
                    size="sm"
                    className="h-7 px-3 text-[10px] font-bold uppercase tracking-tight bg-blue-600 hover:bg-blue-700 text-white"
                    onClick={handleSaveNote}
                    disabled={savingNote}
                  >
                    {savingNote ? <Loader2 className="h-3 w-3 animate-spin mr-1" /> : null}
                    {savingNote ? "Salvando..." : "Salvar Nota"}
                  </Button>
                </div>
                <textarea
                  ref={notesRef}
                  value={noteContent}
                  onChange={(e) => setNoteContent(e.target.value)}
                  className="flex-1 w-full resize-none bg-white border-none focus:ring-0 text-sm p-4 text-slate-800 placeholder:text-slate-300 leading-relaxed outline-none"
                  placeholder="Registre suas impressões, hipóteses de aplicação clínica com seus pacientes, dosagens ou contraindicações..."
                />
                <div className="p-2.5 border-t border-slate-200 bg-slate-50 text-center">
                  <p className="text-[10px] text-slate-500 font-semibold">
                    Suas anotações são salvas na nuvem e associadas a este artigo.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export function StudyMode({ artifact, onClose, mode = "detail", paper }: StudyModeProps) {
  const [selectedPaper, setSelectedPaper] = useState<PaperRow | null>(null);

  const artifactToStudyModePaper = (artifact: KnowledgeArtifact): StudyModePaper => ({
    id: artifact.id,
    title: artifact.title,
    abstract: artifact.summary,
    authors: artifact.metadata?.authors?.map((a) => a.name) ?? [],
    journal: artifact.metadata?.journal,
    year: artifact.metadata?.year,
    studyType: artifact.evidenceLevel || artifact.type,
    url: artifact.url,
    doi: artifact.metadata?.doi,
  });

  if (mode === "gallery") {
    if (selectedPaper) {
      const converted: StudyModePaper = {
        id: selectedPaper.id,
        title: selectedPaper.title,
        abstract: selectedPaper.abstract,
        authors: selectedPaper.authors ?? undefined,
        journal: selectedPaper.journal ?? undefined,
        year: selectedPaper.pub_date ? new Date(selectedPaper.pub_date).getFullYear() : undefined,
        studyType: selectedPaper.study_type ?? undefined,
        url: selectedPaper.url ?? undefined,
        pmid: selectedPaper.pmid ?? undefined,
        doi: selectedPaper.doi ?? undefined,
        embeddingStatus: selectedPaper.embedding_status,
        pdfUrl: selectedPaper.pdf_r2_key ? `/api/papers/${selectedPaper.id}/pdf` : undefined,
        pdf_r2_key: selectedPaper.pdf_r2_key,
        organization_id: selectedPaper.organization_id,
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
