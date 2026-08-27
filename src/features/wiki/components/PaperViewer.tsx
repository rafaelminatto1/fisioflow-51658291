import React, { useEffect, useState } from "react";
import { useDisclosure } from "@chakra-ui/react";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { PaperNotesService } from "@/services/paperNotes";
import { pdfjs } from "@pdfjs/distribution";
import { useTranslation } from "next-i18next";

PaperJS.initialize({
  colorSpace: "rgb",
});

/**
 * Configuração do PDF.js - usamos a versão distribuída da Mozilla.
 * Ajuste o workerSrc conforme a versão usada no seu projeto.
 */
pdfjs.GlobalWorkerOptions.workerSrc = `${process.nextUrl}pdf.worker.min.mjs`;

/** Interface para uma anotação de papel */
interface PaperNote {
  id: string;
  content: string;
  page_ref?: string;
  highlight_color: "yellow" | "blue" | "green" | "red" | "purple";
  created_at: string;
}

/** Interface para o viewer de PDF */
interface PDFViewerProps {
  paperId: string;
  pdfUrl: string;
  notes?: PaperNote[];
  onNoteAdd?: (note: { content: string; page_ref?: string }) => void;
  onNoteDelete?: (noteId: string) => void;
}

/**
 * Componente PaperViewer - visualiza PDF com anotações inline
 * Usa PDF.js para renderização e exibe notas do paper_notes table
 */
export function PaperViewer({ paperId, pdfUrl, notes = [], onNoteAdd, onNoteDelete }: PDFViewerProps) {
  const [disclosed, { toggle }] = useDisclosure();
  const router = useRouter();
  const { t } = useTranslation();

  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.5);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch notes from API
  const { data: notesData, isLoading } = useQuery({
    queryKey: ["paper-notes", paperId],
    queryFn: () => PaperNotesService.getNotes(paperId),
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    if (notesData) {
      // Merge server notes with local props
      // notesData already contains the notes for this paper
    }
  }, [notesData]);

  // Handle page change
  const handlePageChange = (pageNumber: number) => {
    setCurrentPage(pageNumber);
  };

  // Handle scale change
  const handleScaleChange = (newScale: number) => {
    setScale(newScale);
  };

  if (loading) {
    return <div className="h-96 flex items-center justify-center">Carregando visualizador...</div>;
  }

  if (error) {
    return (
      <div className="h-96 p-6 text-red-600">
        <p>Erro ao carregar PDF: {error}</p>
        <button
          type="button"
          onClick={() => router.back()}
          className="mt-4 btn btn-primary"
        >
          {t("voltar")}
        </button>
      </div>
    );
  }

  return (
    <div className="h-[800px] w-full max-w-md mx-auto">
      {/* Toolbar */}
      <div className="p-4 border-b bg-white/80 backdrop-blur-sm sticky top-0 z-10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => router.back()}
            className="p-2 rounded-md hover:bg-primary/10 transition-colors"
            aria-label={t("fechar")}
          >
            {t("fechar")}
          </button>
          <span className="text-sm font-medium text-muted-foreground">
            {t("visualizacao_de")} {pdfUrl.split("/").pop()?.substring(0, 30) || "PDF"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
            disabled={currentPage === 1}
            className="p-2 rounded-md hover:bg-primary/10 transition-colors"
            aria-label={t("anterior")}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <title>Anterior</title>
              <path d="M15 18l-5-5L8 12l-5 5 1.41-2.29L4.29 9l7.59-2.19L3.7 3.7l5 5z" />
            </svg>
          </button>

          <span className="text-sm text-muted-foreground">
            {t("pagina")} {currentPage} {t("de")} {/* Total pages would come from PDF metadata */}
          </span>

          <button
            type="button"
            onClick={() => setCurrentPage((p) => p + 1)}
            disabled={false}
            className="p-2 rounded-md hover:bg-primary/10 transition-colors"
            aria-label={t("proximo")}
          >
            <svg
              className="h-4 w-4"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <title>Próximo</title>
              <path d="M10 5L7.29 8.29 14.71 15l5-5-1.41-2.71L9.73 6l7.59 2.19L20.3 13l-7.59 2.19L16.7 20.3l5 5z" />
            </svg>
          </button>

          <button
            type="button"
            onClick={() => setScale((s) => Math.max(0.5, s - 0.25))}
            disabled={scale <= 0.5}
            className="p-2 rounded-md hover:bg-primary/10 transition-colors"
            aria-label="Reduzir"
          >
            {'-'}
          </button>

          <span className="text-sm text-muted-foreground ml-2">
            {scale.toFixed(1)}x
          </span>

          <button
            type="button"
            onClick={() => setScale((s) => Math.min(3, s + 0.25))}
            disabled={scale >= 3}
            className="p-2 rounded-md hover:bg-primary/10 transition-colors"
            aria-label="Ampliar"
          >
            {'+'}
          </button>
        </div>
      </div>

      {/* PDF Render Area */}
      <div className="h-[600px] overflow-auto pb-4">
        {/* PDF.js rendering would go here */}
        {/* This is a placeholder - full PDF.js integration requires more setup */}
        <div className="h-full w-full p-8 text-center text-muted-foreground">
          <p>{t("integracao_pdf_js_pendente")}</p>
          <p className="mt-2">{t("pdf_viewer_integracao")}</p>
        </div>
      </div>

      {/* Notes Panel */}
      <div className="p-4 bg-white/50 backdrop-blur-sm border-t">
        <h3 className="font-medium mb-3">{t("anotacoes")} {notes.length > 0 ? `(${notes.length})` : ""}</h3>

        {notes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {t("nenhuma_anotacao")}
          </p>
        ) : null}

        {/* Notes list would render here */}
        <div className="mt-3 max-h-40 overflow-y-auto">
          {/* Each note would be displayed with its highlight color and page reference */}
        </div>

        {/* Note form */}
        <form
          className="mt-4 grid grid-cols-2 gap-3 max-w-md"
          onSubmit={(e) => {
            e.preventDefault();
            const content = (e.target as HTMLFormElement).elements.namedItem(
              "content"
            ) as HTMLTextAreaElement;
            const pageRef = (e.target as HTMLFormElement).elements.namedItem(
              "page_ref"
            ) as HTMLInputElement;

            onNoteAdd?.({
              content: content.value,
              page_ref: pageRef.value || undefined,
            });
            content.value = "";
            pageRef.value = "";
          }}
        >
          <textarea
            name="content"
            rows={3}
            placeholder={t("nova_anotacao")}
            className="col-span-2 rounded border p-2 text-sm"
          />
          <input
            type="text"
            name="page_ref"
            placeholder={t("numero_pagina")}
            className="rounded border p-2 text-sm"
          />
          <button
            type="submit"
            className="col-span-2 sm:col-auto btn btn-primary mt-2"
          >
            {t("salvar")}
          </button>
        </form>
      </div>
    </div>
  );
}

/** Componente para exibir uma única anotação */
function PaperNoteItem({ note }: { note: PaperNote }) {
  const colors: Record<string, string> = {
    yellow: "bg-yellow-100 text-yellow-800",
    blue: "bg-blue-100 text-blue-800",
    green: "bg-green-100 text-green-800",
    red: "bg-red-100 text-red-800",
    purple: "bg-purple-100 text-purple-800",
  };

  return (
    <div
      key={note.id}
      className={cn(
        "p-3 rounded-md mb-2 border-l-4",
        colors[note.highlight_color],
        "transition-colors"
      )}
    >
      <p className="text-sm line-clamp-3">{note.content}</p>
      {note.page_ref && (
        <p className="text-xs text-muted-foreground">
          {t("pagina")} {note.page_ref}
        </p>
      )}
    </div>
  );
}