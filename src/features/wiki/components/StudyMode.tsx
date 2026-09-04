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
  PanelRightClose,
  PanelRightOpen,
  Columns,
  X,
  FolderDown,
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
import { PaperEditDialog } from "@/features/wiki/components/PaperEditDialog";
import { cn } from "@/lib/utils";

interface StudyModeProps {
  artifact?: KnowledgeArtifact | null;
  onClose?: () => void;
  mode?: "detail" | "gallery";
  paper?: StudyModePaper | null;
}

function StudyModeGallery({ onSelectPaper }: { onSelectPaper: (paper: PaperRow) => void }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedFilter, setSelectedFilter] = useState<string>("all");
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

  const filterCounts = useMemo(() => {
    return {
      all: papers.length,
      randomized_controlled: papers.filter((p) => p.study_type === "randomized_controlled").length,
      meta_analysis: papers.filter((p) => p.study_type === "meta_analysis").length,
      systematic_review: papers.filter((p) => p.study_type === "systematic_review").length,
      has_pdf: papers.filter((p) => !!p.pdf_r2_key).length,
    };
  }, [papers]);

  const filteredPapers = useMemo(() => {
    let list = papers;

    if (selectedFilter !== "all") {
      if (selectedFilter === "has_pdf") {
        list = list.filter((p) => !!p.pdf_r2_key);
      } else {
        list = list.filter((p) => p.study_type === selectedFilter);
      }
    }

    if (!searchTerm.trim()) return list;
    const term = searchTerm.toLowerCase();
    return list.filter(
      (p) =>
        p.title.toLowerCase().includes(term) ||
        (p.journal && p.journal.toLowerCase().includes(term)) ||
        (p.abstract && p.abstract.toLowerCase().includes(term)) ||
        (Array.isArray(p.authors) && p.authors.some((a) => a.toLowerCase().includes(term)))
    );
  }, [papers, searchTerm, selectedFilter]);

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
    <div className="p-4 md:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Header & Ações */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-200">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <h2 className="text-xl font-extrabold tracking-tight text-slate-900">Artigos Científicos</h2>
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
              {papers.length} {papers.length === 1 ? "artigo" : "artigos"}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-slate-500 max-w-2xl leading-relaxed">
            Biblioteca de evidências científicas indexadas com leitor de PDF original, tradução clínica em português e assistente de IA.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          <Button
            variant="default"
            className="gap-2 bg-blue-600 hover:bg-blue-700 text-white shadow-2xs font-bold text-xs h-9 px-4 rounded-xl"
            onClick={() => setImportOpen(true)}
          >
            <Plus className="h-4 w-4" />
            Importar DOI / PMID
          </Button>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        {/* Barra de Busca */}
        <div className="relative w-full md:max-w-md">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <Input
            placeholder="Buscar por título, periódico ou autor..."
            className="pl-10 pr-9 h-10 bg-white border-slate-200 rounded-xl text-xs sm:text-sm shadow-2xs focus-visible:ring-2 focus-visible:ring-blue-600"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button
              type="button"
              onClick={() => setSearchTerm("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 rounded-full hover:bg-slate-100"
              title="Limpar busca"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Chips de Filtro Rápido */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-hide">
          <button
            type="button"
            onClick={() => setSelectedFilter("all")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold tracking-tight transition-all shrink-0 border",
              selectedFilter === "all"
                ? "bg-slate-900 text-white border-slate-900 shadow-2xs"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            )}
          >
            Todos ({filterCounts.all})
          </button>

          <button
            type="button"
            onClick={() => setSelectedFilter("randomized_controlled")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold tracking-tight transition-all shrink-0 border",
              selectedFilter === "randomized_controlled"
                ? "bg-blue-600 text-white border-blue-600 shadow-2xs"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            )}
          >
            RCT ({filterCounts.randomized_controlled})
          </button>

          <button
            type="button"
            onClick={() => setSelectedFilter("meta_analysis")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold tracking-tight transition-all shrink-0 border",
              selectedFilter === "meta_analysis"
                ? "bg-emerald-600 text-white border-emerald-600 shadow-2xs"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
            )}
          >
            Meta-análise ({filterCounts.meta_analysis})
          </button>

          <button
            type="button"
            onClick={() => setSelectedFilter("has_pdf")}
            className={cn(
              "flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-bold tracking-tight transition-all shrink-0 border",
              selectedFilter === "has_pdf"
                ? "bg-emerald-700 text-white border-emerald-700 shadow-2xs"
                : "bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50"
            )}
          >
            <FolderDown className="h-3 w-3" />
            Com PDF ({filterCounts.has_pdf})
          </button>
        </div>
      </div>

      {/* Modal de Importação */}
      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="sm:max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-900">Importar Artigo Científico</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="flex gap-2">
              <Button
                type="button"
                size="sm"
                variant={importType === "doi" ? "default" : "outline"}
                onClick={() => setImportType("doi")}
                className={cn("h-8 rounded-lg text-xs font-bold", importType === "doi" ? "bg-blue-600 text-white" : "border-slate-300")}
              >
                DOI
              </Button>
              <Button
                type="button"
                size="sm"
                variant={importType === "pmid" ? "default" : "outline"}
                onClick={() => setImportType("pmid")}
                className={cn("h-8 rounded-lg text-xs font-bold", importType === "pmid" ? "bg-blue-600 text-white" : "border-slate-300")}
              >
                PMID
              </Button>
            </div>
            <Input
              placeholder={importType === "doi" ? "ex: 10.1136/bjsports-2023-107000" : "ex: 38472910"}
              value={importValue}
              onChange={(e) => setImportValue(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleImport()}
              className="bg-white border-slate-300 rounded-xl text-sm h-10 shadow-2xs focus-visible:ring-2 focus-visible:ring-blue-600"
            />
            <p className="text-[11px] text-slate-500 leading-normal">
              Os metadados serão importados automaticamente via PubMed / Crossref e indexados com embeddings para busca clínica com IA.
            </p>
          </div>
          <DialogFooter className="gap-2 pt-2 border-t border-slate-100">
            <DialogClose asChild>
              <Button variant="outline" size="sm" className="rounded-lg h-9 px-4 text-xs font-semibold">Cancelar</Button>
            </DialogClose>
            <Button
              size="sm"
              onClick={handleImport}
              disabled={importing || !importValue.trim()}
              className="bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-lg h-9 px-4 text-xs shadow-2xs"
            >
              {importing && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              {importing ? "Importando..." : "Importar Artigo"}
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
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-64 bg-slate-100/80 border border-slate-200/60 rounded-2xl animate-pulse" />
          ))}
        </div>
      ) : filteredPapers.length === 0 ? (
        <div className="flex h-64 items-center justify-center text-center p-8 border border-dashed border-slate-200 rounded-2xl bg-slate-50/60">
          <div className="max-w-md space-y-2">
            <div className="h-12 w-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
              <Grid3X3 className="h-6 w-6" />
            </div>
            <p className="font-bold text-slate-800 text-sm">
              {searchTerm || selectedFilter !== "all"
                ? "Nenhum artigo encontrado com os filtros selecionados"
                : "Nenhum artigo na biblioteca"}
            </p>
            <p className="text-xs text-slate-500 leading-relaxed">
              {searchTerm || selectedFilter !== "all"
                ? "Tente alterar os termos da busca ou redefinir os filtros rápidos para ver todas as evidências."
                : "Cadastre novos artigos científicos inserindo o DOI ou PMID no botão de importação acima."}
            </p>
            {(searchTerm || selectedFilter !== "all") && (
              <div className="pt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setSearchTerm("");
                    setSelectedFilter("all");
                  }}
                  className="rounded-lg h-8 text-xs font-semibold"
                >
                  Limpar Filtros
                </Button>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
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
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [translationLayout, setTranslationLayout] = useState<"split" | "fluent">("split");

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
        "Olá! Sou seu assistente clínico. Posso extrair dosagens terapêuticas, analisar a metodologia ou resumir as conclusões clínicas deste artigo. O que você deseja analisar?",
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
  const [copiedOriginal, setCopiedOriginal] = useState(false);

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
      toast.success("Nota clínica salva com sucesso!");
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

  const handleCopyOriginal = () => {
    const text = translation?.abstract_original || paper.abstract;
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedOriginal(true);
    toast.success("Abstract original em inglês copiado!");
    setTimeout(() => setCopiedOriginal(false), 2000);
  };

  const handleDirectPdfUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingPdf(true);
    const toastId = toast.loading("Enviando arquivo PDF para o Cloudflare R2...");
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
      toast.success("PDF do artigo anexado com sucesso!", { id: toastId });
      queryClient.invalidateQueries({ queryKey: ["papers-gallery"] });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao fazer upload do PDF.";
      toast.error(message, { id: toastId });
    } finally {
      setIsUploadingPdf(false);
      if (pdfInputRef.current) pdfInputRef.current.value = "";
    }
  };

  // URL resolvida para o PDF: prioriza endpoint autenticado do Cloudflare R2
  const resolvedPdfUrl = useMemo(() => {
    if (paper.pdf_r2_key) return `/api/papers/${paper.id}/pdf`;
    if (paper.pdfUrl) {
      if (paper.pdfUrl.startsWith("http") && !paper.pdfUrl.includes("/api/papers/")) {
        return paper.pdfUrl;
      }
      return paper.pdfUrl;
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
        const response = "O assistente clínico de IA está temporariamente indisponível. Tente novamente em instantes.";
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
    setIsSidebarOpen(true);
    setActiveTab("chat");
    setTimeout(() => chatInputRef.current?.focus(), 100);
  };

  const handleFocusNotes = () => {
    setIsSidebarOpen(true);
    setActiveTab("notes");
    setTimeout(() => notesRef.current?.focus(), 100);
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/60 flex flex-col h-screen w-screen overflow-hidden animate-in fade-in duration-200">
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
      <header className="h-14 border-b border-slate-200 flex items-center justify-between px-4 bg-white text-slate-900 shrink-0 shadow-xs relative z-20">
        <div className="flex items-center gap-3 min-w-0">
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="gap-1.5 -ml-1.5 text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg h-8 px-2.5"
          >
            <ArrowLeft className="h-4 w-4" />
            <span className="hidden sm:inline font-bold text-xs uppercase tracking-tight">
              Voltar
            </span>
          </Button>

          <div className="h-6 w-px bg-slate-200 hidden sm:block shrink-0" />

          <div className="flex flex-col min-w-0">
            <h1 className="text-sm font-bold text-slate-900 truncate max-w-[200px] sm:max-w-[340px] md:max-w-[480px] lg:max-w-[620px]" title={paper.title}>
              {paper.title}
            </h1>
            <span className="text-[10px] text-slate-500 font-medium flex items-center gap-2 truncate">
              <span className="font-bold text-blue-700">{paper.studyType || "Artigo"}</span>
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
              className="hidden lg:flex gap-1.5 text-xs font-semibold text-slate-700 border-slate-300 hover:bg-slate-50 rounded-lg h-8 px-2.5"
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
            className="gap-1.5 text-xs font-semibold text-slate-700 border-slate-300 hover:bg-slate-50 rounded-lg h-8 px-2.5"
            onClick={() => setIsEditDialogOpen(true)}
            title="Editar metadados ou substituir PDF"
          >
            <Pencil className="h-3.5 w-3.5 text-slate-500" />
            <span className="hidden sm:inline">Editar</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            className={cn(
              "gap-1.5 text-xs font-semibold border-slate-300 rounded-lg h-8 px-2.5 transition-colors",
              isSidebarOpen ? "bg-slate-100 text-slate-800" : "bg-white text-slate-600 hover:text-slate-900"
            )}
            onClick={() => setIsSidebarOpen((prev) => !prev)}
            title={isSidebarOpen ? "Modo Foco: Ocultar painel lateral" : "Exibir assistente e notas"}
          >
            {isSidebarOpen ? (
              <PanelRightClose className="h-3.5 w-3.5 text-slate-700" />
            ) : (
              <PanelRightOpen className="h-3.5 w-3.5 text-blue-600" />
            )}
            <span className="hidden sm:inline">{isSidebarOpen ? "Modo Foco" : "Assistente"}</span>
          </Button>

          <Button
            variant="outline"
            size="sm"
            className="hidden md:flex gap-1.5 text-xs font-semibold text-slate-700 border-slate-300 hover:bg-slate-50 rounded-lg h-8 px-2.5"
            onClick={handleFocusNotes}
          >
            <Highlighter className="h-3.5 w-3.5 text-amber-600" />
            <span className="hidden sm:inline">Anotar</span>
          </Button>

          <Button
            variant="default"
            size="sm"
            className="bg-blue-600 hover:bg-blue-700 text-white gap-1.5 text-xs font-bold shadow-2xs rounded-lg h-8 px-3"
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
            <div className="flex items-center gap-1 bg-slate-200/60 p-1 rounded-xl">
              <button
                type="button"
                onClick={() => setViewerMode("pdf")}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all",
                  viewerMode === "pdf"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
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
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all",
                  viewerMode === "translation"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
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
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all",
                  viewerMode === "source"
                    ? "bg-white text-blue-700 shadow-2xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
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
                      className="h-6 w-6 rounded-md"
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
                      className="h-6 w-6 rounded-md"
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
                      className="h-6 w-6 rounded-md"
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
                      className="h-6 w-6 rounded-md"
                      onClick={() => setScale((prev) => Math.min(prev + 0.1, 2.5))}
                      title="Aumentar zoom"
                    >
                      <ZoomIn className="h-3.5 w-3.5" />
                    </Button>
                  </div>

                  <Button variant="ghost" size="sm" asChild className="h-7 px-2 text-[11px] font-semibold text-slate-600 hover:text-slate-900 rounded-lg">
                    <a href={resolvedPdfUrl} target="_blank" rel="noopener noreferrer">
                      <ExternalLink className="mr-1 h-3 w-3" />
                      Nova Aba
                    </a>
                  </Button>

                  <Button variant="ghost" size="sm" asChild className="h-7 px-2 text-[11px] font-semibold text-slate-600 hover:text-slate-900 rounded-lg">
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
                    className="h-7 px-2 text-[11px] font-semibold text-slate-700 border-slate-300 rounded-lg gap-1"
                    onClick={() => setTranslationLayout((prev) => (prev === "split" ? "fluent" : "split"))}
                    title="Alternar modo de leitura"
                  >
                    <Columns className="h-3 w-3 text-slate-500" />
                    <span className="hidden sm:inline">
                      {translationLayout === "split" ? "Leitura Fluida" : "Lado a Lado"}
                    </span>
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-[11px] font-semibold text-slate-700 border-slate-300 rounded-lg"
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
                        Copiar PT-BR
                      </>
                    )}
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    className="h-7 px-2 text-[11px] font-semibold text-slate-700 border-slate-300 rounded-lg"
                    onClick={handleTranslate}
                    disabled={translating}
                  >
                    {translating ? (
                      <Loader2 className="h-3 w-3 animate-spin mr-1" />
                    ) : (
                      <Sparkles className="h-3 w-3 mr-1 text-amber-500" />
                    )}
                    Atualizar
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
                <div className="w-full max-w-5xl h-full min-h-[70vh] bg-white rounded-2xl shadow-xs overflow-hidden border border-slate-200 relative">
                  <iframe
                    key={`${resolvedPdfUrl}-${pageNumber}-${scale}`}
                    src={`${resolvedPdfUrl}#page=${pageNumber}&zoom=${Math.round(scale * 100)}`}
                    title={paper.title}
                    className="h-full w-full border-0 bg-white"
                  />
                </div>
              ) : (
                <div className="w-full max-w-2xl my-auto p-8 rounded-2xl bg-white border border-slate-200 shadow-xs text-center space-y-5">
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
                      className="gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold w-full sm:w-auto rounded-xl shadow-2xs"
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
                        className="gap-2 text-slate-700 border-slate-300 w-full sm:w-auto rounded-xl hover:bg-slate-50"
                        onClick={() => window.open(siteUrl, "_blank", "noopener,noreferrer")}
                      >
                        <ExternalLink className="h-4 w-4 text-blue-600" />
                        Acessar no Site da Publicação
                      </Button>
                    )}

                    {paper.abstract && (
                      <Button
                        variant="ghost"
                        className="gap-1.5 text-blue-600 hover:text-blue-700 hover:bg-blue-50 w-full sm:w-auto rounded-xl"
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

            {/* MODO 2: TRADUÇÃO PT-BR (EDITORIAL CLÍNICO) */}
            {viewerMode === "translation" && (
              <div className="w-full max-w-5xl space-y-6">
                {translating ? (
                  <div className="p-12 rounded-2xl bg-white border border-slate-200 text-center space-y-4 shadow-xs">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600 mx-auto" />
                    <div className="space-y-1">
                      <h4 className="font-bold text-slate-900">Traduzindo com Inteligência Artificial</h4>
                      <p className="text-xs text-slate-500">
                        Convertendo terminologia científica para português clínico (PT-BR) via Llama 3.3 70B...
                      </p>
                    </div>
                  </div>
                ) : translationLayout === "split" ? (
                  /* Layout Lado a Lado */
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
                    {/* Coluna 1: Original em Inglês */}
                    <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <span className="text-[10px] font-black uppercase tracking-wider text-slate-500">
                          Abstract Original (Inglês)
                        </span>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[11px] font-semibold text-slate-600 rounded-lg gap-1"
                          onClick={handleCopyOriginal}
                        >
                          {copiedOriginal ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                          {copiedOriginal ? "Copiado" : "Copiar"}
                        </Button>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-sm font-bold text-slate-900 leading-snug">
                          {paper.title}
                        </h3>
                        <p className="text-xs font-medium text-slate-500">
                          {paper.journal} {paper.year ? `(${paper.year})` : ""}
                        </p>
                      </div>

                      <div className="text-slate-700 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap font-sans bg-slate-50/80 p-4 rounded-xl border border-slate-200/80">
                        {translation?.abstract_original || paper.abstract || "Texto original não disponível."}
                      </div>
                    </div>

                    {/* Coluna 2: Tradução Clínica PT-BR */}
                    <div className="rounded-2xl bg-white border border-slate-200 p-5 sm:p-6 shadow-xs space-y-4">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-black uppercase tracking-wider text-blue-700">
                            Tradução Clínica PT-BR
                          </span>
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold bg-blue-50 text-blue-800 border border-blue-200">
                            Llama 3.3 70B
                          </span>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-7 px-2 text-[11px] font-semibold text-slate-600 rounded-lg gap-1"
                          onClick={handleCopyTranslation}
                        >
                          {copiedTranslation ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                          {copiedTranslation ? "Copiado" : "Copiar"}
                        </Button>
                      </div>

                      <div className="space-y-2">
                        <h3 className="text-sm font-bold text-slate-900 leading-snug">
                          {paper.title}
                        </h3>
                        <p className="text-xs font-medium text-emerald-700 flex items-center gap-1">
                          <CheckCircle2 className="h-3 w-3" /> Terminologia médica e fisioterapêutica revisada
                        </p>
                      </div>

                      <div className="text-slate-800 text-xs sm:text-sm leading-relaxed whitespace-pre-wrap font-sans bg-blue-50/40 p-4 rounded-xl border border-blue-100">
                        {translation?.translation || (
                          <span className="text-slate-400 italic">
                            Tradução não disponível. Clique em "Atualizar Tradução" acima para gerar.
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Layout Fluido Único */
                  <div className="max-w-3xl mx-auto rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
                    <div className="flex items-center justify-between pb-4 border-b border-slate-100">
                      <div>
                        <span className="text-[10px] font-black uppercase tracking-widest text-blue-700">
                          Tradução Clínica PT-BR
                        </span>
                        <h2 className="text-lg font-bold text-slate-900 mt-1 leading-snug">
                          {paper.title}
                        </h2>
                      </div>
                      <div className="flex items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="h-8 text-xs font-semibold gap-1.5 text-slate-700 rounded-lg"
                          onClick={() => setShowOriginalInTranslation((prev) => !prev)}
                        >
                          <Eye className="h-3.5 w-3.5 text-slate-500" />
                          {showOriginalInTranslation ? "Ocultar Original" : "Ver Original"}
                        </Button>
                      </div>
                    </div>

                    {/* Destaque Clínico */}
                    <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200/80 space-y-1">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-800">
                        Aplicação Clínica Baseada em Evidências
                      </span>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        Este artigo foi sintetizado para apoiar a tomada de decisão clínica rápida no FisioFlow.
                      </p>
                    </div>

                    {/* Texto Traduzido */}
                    <div className="space-y-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                        Resumo / Abstract Traduzido
                      </h4>
                      <div className="text-slate-800 text-sm md:text-base leading-relaxed whitespace-pre-wrap font-sans bg-slate-50/80 p-5 rounded-xl border border-slate-200/80">
                        {translation?.translation || (
                          <span className="text-slate-400 italic">
                            Tradução não disponível. Clique em "Atualizar Tradução" acima para gerar.
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Original em Inglês colapsável */}
                    {showOriginalInTranslation && (
                      <div className="space-y-2 pt-4 border-t border-slate-100">
                        <div className="flex items-center justify-between">
                          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                            Original em Inglês ({paper.journal || "Publicação"})
                          </h4>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-6 px-2 text-[10px] font-semibold text-slate-500"
                            onClick={handleCopyOriginal}
                          >
                            <Copy className="h-3 w-3 mr-1" />
                            Copiar Original
                          </Button>
                        </div>
                        <div className="text-slate-600 text-xs md:text-sm leading-relaxed whitespace-pre-wrap font-sans bg-white p-4 rounded-xl border border-slate-200">
                          {translation?.abstract_original || paper.abstract || "Texto original não disponível."}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* MODO 3: LINK & FONTE OFICIAL */}
            {viewerMode === "source" && (
              <div className="w-full max-w-3xl space-y-6">
                <div className="rounded-2xl bg-white border border-slate-200 p-6 md:p-8 shadow-xs space-y-6">
                  <div className="pb-4 border-b border-slate-100 space-y-1.5">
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
                        className="gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm shadow-2xs rounded-xl h-11"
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
                        className="gap-2 text-slate-700 border-slate-300 font-semibold text-sm hover:bg-slate-50 rounded-xl h-11"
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
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap bg-slate-50 p-4 rounded-xl border border-slate-100">
                        {paper.abstract}
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Painel Direito: Chat IA e Notas Clínicas (Retrátil com Modo Foco) */}
        {isSidebarOpen && (
          <div className="w-full md:w-[380px] lg:w-[420px] flex flex-col bg-white border-l border-slate-200 z-10 shrink-0 transition-all duration-200">
            {/* Alternador Chat / Notas */}
            <div className="flex border-b border-slate-200 bg-slate-50/80 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("chat")}
                className={cn(
                  "flex-1 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all",
                  activeTab === "chat"
                    ? "border-blue-600 text-blue-700 bg-white"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                )}
              >
                <div className="flex items-center justify-center gap-2">
                  <MessageSquare className="h-4 w-4 text-blue-600" />
                  Assistente IA
                </div>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("notes")}
                className={cn(
                  "flex-1 py-3 text-xs font-bold uppercase tracking-wider border-b-2 transition-all",
                  activeTab === "notes"
                    ? "border-blue-600 text-blue-700 bg-white"
                    : "border-transparent text-slate-500 hover:text-slate-800"
                )}
              >
                <div className="flex items-center justify-center gap-2">
                  <FileText className="h-4 w-4 text-amber-600" />
                  Caderno de Notas
                </div>
              </button>
            </div>

            <div className="flex-1 flex flex-col overflow-hidden relative">
              {activeTab === "chat" ? (
                <>
                  {/* Ações Rápidas de IA */}
                  <div className="p-2.5 border-b border-slate-200 bg-slate-50/90 flex gap-2 overflow-x-auto scrollbar-hide shrink-0">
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
                            className={`max-w-[90%] rounded-2xl p-4 shadow-2xs ${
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
                                    className="h-6 w-6 text-slate-400 hover:text-blue-600 rounded-md"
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
                          <div className="bg-white rounded-2xl p-3 border border-slate-200 rounded-tl-none flex items-center gap-2 shadow-2xs">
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
                      FisioBrain Grounded IA • Informações clínicas verificadas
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
        )}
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
