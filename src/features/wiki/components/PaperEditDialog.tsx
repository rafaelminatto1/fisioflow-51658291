import React, { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Trash2,
  Loader2,
  FileText,
  ExternalLink,
  Save,
  AlertTriangle,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { papersService, type PaperRow } from "@/services/papers";

interface PaperEditDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  paper: PaperRow | null;
  onSuccess?: (updated: PaperRow) => void;
  onDeleted?: () => void;
}

const STUDY_TYPES = [
  { value: "randomized_controlled", label: "Ensaio Clínico Randomizado (RCT)" },
  { value: "systematic_review", label: "Revisão Sistemática" },
  { value: "meta_analysis", label: "Meta-análise" },
  { value: "observational", label: "Estudo Observacional" },
  { value: "case_series", label: "Série de Casos" },
  { value: "review", label: "Revisão de Literatura" },
  { value: "other", label: "Outro" },
];

export function PaperEditDialog({
  open,
  onOpenChange,
  paper,
  onSuccess,
  onDeleted,
}: PaperEditDialogProps) {
  const [title, setTitle] = useState("");
  const [abstract, setAbstract] = useState("");
  const [authorsText, setAuthorsText] = useState("");
  const [journal, setJournal] = useState("");
  const [pubDate, setPubDate] = useState("");
  const [studyType, setStudyType] = useState<string>("other");
  const [url, setUrl] = useState("");
  const [doi, setDoi] = useState("");
  const [pmid, setPmid] = useState("");

  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPdf, setUploadingPdf] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (paper) {
      setTitle(paper.title || "");
      setAbstract(paper.abstract || "");
      setAuthorsText(
        Array.isArray(paper.authors)
          ? paper.authors.join(", ")
          : typeof paper.authors === "string"
            ? paper.authors
            : ""
      );
      setJournal(paper.journal || "");
      setPubDate(paper.pub_date || "");
      setStudyType(paper.study_type || "other");
      setUrl(paper.url || "");
      setDoi(paper.doi || "");
      setPmid(paper.pmid || "");
      setPdfFile(null);
      setShowDeleteConfirm(false);
    }
  }, [paper, open]);

  if (!paper) return null;

  const handleSave = async () => {
    if (!title.trim()) {
      toast.error("O título do artigo é obrigatório.");
      return;
    }

    const authors = authorsText
      .split(",")
      .map((a) => a.trim())
      .filter(Boolean);

    setSaving(true);
    try {
      const res = await papersService.update(paper.id, {
        title: title.trim(),
        abstract: abstract.trim() || null,
        authors: authors.length > 0 ? authors : null,
        journal: journal.trim() || null,
        pub_date: pubDate.trim() || null,
        study_type: studyType as any,
        url: url.trim() || null,
        doi: doi.trim() || null,
        pmid: pmid.trim() || null,
      });

      let updatedRow = res.data;

      // Se houver arquivo PDF selecionado, faz o upload
      if (pdfFile) {
        setUploadingPdf(true);
        const formData = new FormData();
        formData.append("file", pdfFile);
        await papersService.uploadPdf(paper.id, formData);
        toast.success("PDF do artigo anexado com sucesso!");
        // Atualiza status local
        updatedRow = {
          ...updatedRow,
          pdf_r2_key: `papers/${paper.organization_id}/${paper.id}/${pdfFile.name}`,
        };
      }

      toast.success("Artigo atualizado com sucesso!");
      onSuccess?.(updatedRow);
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao atualizar artigo.";
      toast.error(message);
    } finally {
      setSaving(false);
      setUploadingPdf(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await papersService.delete(paper.id);
      toast.success("Artigo excluído com sucesso.");
      onDeleted?.();
      onOpenChange(false);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao excluir artigo.";
      toast.error(message);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[92vh] flex flex-col p-0 overflow-hidden bg-white text-slate-900 rounded-2xl shadow-xl border border-slate-200">
        <DialogHeader className="px-6 py-4 border-b border-slate-200 bg-slate-50/80 shrink-0">
          <div className="flex items-center justify-between pr-6">
            <div className="flex items-center gap-3">
              <div className="h-9 w-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
                <FileText className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-base sm:text-lg font-bold text-slate-900">
                  Editar Artigo Científico
                </DialogTitle>
                <p className="text-xs text-slate-500 mt-0.5">
                  Atualize metadados bibliográficos, anexe o PDF original ou ajuste identificadores clínicos.
                </p>
              </div>
            </div>
            {paper.pdf_r2_key && (
              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                PDF Anexado
              </span>
            )}
          </div>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {/* Título */}
          <div className="space-y-1.5">
            <Label htmlFor="paper-title" className="text-xs font-bold text-slate-700">
              Título do Artigo <span className="text-red-500">*</span>
            </Label>
            <Input
              id="paper-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex: Effectiveness of Eccentric Training in Patellar Tendinopathy..."
              className="bg-white border-slate-300 rounded-xl text-sm font-medium focus-visible:ring-2 focus-visible:ring-blue-600 h-10 shadow-2xs"
            />
          </div>

          {/* Autores & Periódico */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="paper-authors" className="text-xs font-bold text-slate-700">
                Autores (separados por vírgula)
              </Label>
              <Input
                id="paper-authors"
                value={authorsText}
                onChange={(e) => setAuthorsText(e.target.value)}
                placeholder="Ex: Silva J, Santos M, Oliveira R"
                className="bg-white border-slate-300 rounded-xl text-sm focus-visible:ring-2 focus-visible:ring-blue-600 h-10 shadow-2xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="paper-journal" className="text-xs font-bold text-slate-700">
                Periódico / Revista Científica
              </Label>
              <Input
                id="paper-journal"
                value={journal}
                onChange={(e) => setJournal(e.target.value)}
                placeholder="Ex: British Journal of Sports Medicine"
                className="bg-white border-slate-300 rounded-xl text-sm focus-visible:ring-2 focus-visible:ring-blue-600 h-10 shadow-2xs"
              />
            </div>
          </div>

          {/* Ano, Tipo de Estudo & Identificadores */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="paper-pubdate" className="text-xs font-bold text-slate-700">
                Ano de Publicação
              </Label>
              <Input
                id="paper-pubdate"
                value={pubDate}
                onChange={(e) => setPubDate(e.target.value)}
                placeholder="Ex: 2024"
                className="bg-white border-slate-300 rounded-xl text-sm focus-visible:ring-2 focus-visible:ring-blue-600 h-10 shadow-2xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="paper-study-type" className="text-xs font-bold text-slate-700">
                Tipo de Estudo
              </Label>
              <Select value={studyType} onValueChange={setStudyType}>
                <SelectTrigger id="paper-study-type" className="bg-white border-slate-300 rounded-xl text-sm h-10 shadow-2xs">
                  <SelectValue placeholder="Selecione o tipo" />
                </SelectTrigger>
                <SelectContent className="rounded-xl border-slate-200">
                  {STUDY_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value} className="text-xs">
                      {t.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="paper-pmid" className="text-xs font-bold text-slate-700">
                PMID (PubMed ID)
              </Label>
              <Input
                id="paper-pmid"
                value={pmid}
                onChange={(e) => setPmid(e.target.value)}
                placeholder="Ex: 38472910"
                className="bg-white border-slate-300 rounded-xl text-sm focus-visible:ring-2 focus-visible:ring-blue-600 h-10 shadow-2xs"
              />
            </div>
          </div>

          {/* DOI & URL do Site */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="paper-doi" className="text-xs font-bold text-slate-700">
                DOI (Digital Object Identifier)
              </Label>
              <Input
                id="paper-doi"
                value={doi}
                onChange={(e) => setDoi(e.target.value)}
                placeholder="Ex: 10.1136/bjsports-2023-107000"
                className="bg-white border-slate-300 rounded-xl text-sm focus-visible:ring-2 focus-visible:ring-blue-600 h-10 shadow-2xs"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="paper-url" className="text-xs font-bold text-slate-700">
                Link para o Periódico / Publicação Oficial
              </Label>
              <div className="flex gap-2">
                <Input
                  id="paper-url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://..."
                  className="bg-white border-slate-300 rounded-xl text-sm focus-visible:ring-2 focus-visible:ring-blue-600 h-10 shadow-2xs"
                />
                {url && (
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    className="shrink-0 h-10 w-10 rounded-xl border-slate-300 hover:bg-slate-50"
                    onClick={() => window.open(url, "_blank")}
                    title="Testar link em nova aba"
                  >
                    <ExternalLink className="h-4 w-4 text-slate-600" />
                  </Button>
                )}
              </div>
            </div>
          </div>

          {/* Upload / Substituição de PDF */}
          <div className="p-4 rounded-xl border border-slate-200 bg-slate-50/80 space-y-2.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                <FileText className="h-4 w-4 text-blue-600" />
                {paper.pdf_r2_key ? "Substituir Arquivo PDF Original" : "Anexar PDF Original (Cloudflare R2)"}
              </Label>
              {paper.pdf_r2_key && (
                <span className="text-[11px] text-slate-500 font-medium">
                  Atualmente salvo no R2
                </span>
              )}
            </div>
            <div className="flex items-center gap-3">
              <Input
                type="file"
                accept=".pdf,application/pdf"
                onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                className="bg-white border-slate-300 rounded-xl text-xs cursor-pointer h-10 shadow-2xs file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />
              {pdfFile && (
                <span className="text-xs font-bold text-emerald-700 shrink-0 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200">
                  {(pdfFile.size / 1024 / 1024).toFixed(2)} MB
                </span>
              )}
            </div>
            <p className="text-[11px] text-slate-500 leading-normal">
              O PDF é armazenado com criptografia no Cloudflare R2 e disponibilizado instantaneamente no leitor da clínica.
            </p>
          </div>

          {/* Abstract / Resumo */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label htmlFor="paper-abstract" className="text-xs font-bold text-slate-700">
                Abstract / Resumo Original (Inglês ou idioma nativo)
              </Label>
              <span className="text-[10px] text-slate-400 font-medium">
                {abstract.length} caracteres
              </span>
            </div>
            <Textarea
              id="paper-abstract"
              rows={6}
              value={abstract}
              onChange={(e) => setAbstract(e.target.value)}
              placeholder="Cole ou edite o texto do abstract do artigo..."
              className="bg-white border-slate-300 rounded-xl text-sm leading-relaxed focus-visible:ring-2 focus-visible:ring-blue-600 shadow-2xs"
            />
          </div>

          {/* Zona de Perigo / Excluir */}
          <div className="pt-3 border-t border-slate-200">
            {!showDeleteConfirm ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-red-600 hover:text-red-700 hover:bg-red-50 text-xs font-semibold gap-1.5 rounded-lg h-8"
                onClick={() => setShowDeleteConfirm(true)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Excluir Artigo da Biblioteca
              </Button>
            ) : (
              <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-red-800">
                  <AlertTriangle className="h-4 w-4 text-red-600 shrink-0" />
                  <span>Tem certeza? Esta ação removerá o artigo e suas notas permanentemente.</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs font-semibold rounded-lg"
                    onClick={() => setShowDeleteConfirm(false)}
                    disabled={deleting}
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    variant="destructive"
                    size="sm"
                    className="h-8 text-xs font-bold bg-red-600 hover:bg-red-700 rounded-lg shadow-2xs"
                    onClick={handleDelete}
                    disabled={deleting}
                  >
                    {deleting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : "Confirmar Exclusão"}
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>

        <DialogFooter className="px-6 py-3.5 border-t border-slate-200 bg-slate-50/90 gap-2 shrink-0">
          <DialogClose asChild>
            <Button variant="outline" size="sm" disabled={saving || uploadingPdf} className="rounded-lg h-9 px-4 text-xs font-semibold">
              Cancelar
            </Button>
          </DialogClose>
          <Button
            size="sm"
            onClick={handleSave}
            disabled={saving || uploadingPdf}
            className="bg-blue-600 hover:bg-blue-700 text-white font-bold gap-1.5 shadow-2xs rounded-lg h-9 px-4 text-xs"
          >
            {saving || uploadingPdf ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                {uploadingPdf ? "Subindo PDF..." : "Salvando..."}
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                Salvar Alterações
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
