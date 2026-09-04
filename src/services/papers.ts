import { papersApi } from "@/api/v2/papers";
import type { PaperRow, PaperNoteRow, ListPapersParams, ImportPaperParams, SemanticSearchParams, SemanticSearchResult, UploadPdfResponse, TranslationResponse } from "@/api/v2/papers";

export const papersService = {
  list: (params?: ListPapersParams) => papersApi.list(params),

  getById: (id: string) => papersApi.getById(id),

  importPaper: (data: ImportPaperParams) => papersApi.importPaper(data),

  uploadPdf: (paperId: string, formData: FormData) => papersApi.uploadPdf(paperId, formData),

  generateEmbeddings: (paperId: string) => papersApi.generateEmbeddings(paperId),

  semanticSearch: (params: SemanticSearchParams) => papersApi.semanticSearch(params),

  listNotes: (paperId: string) => papersApi.listNotes(paperId),

  addNote: (paperId: string, data: { content: string; page_ref?: string; highlight_color?: PaperNoteRow["highlight_color"] }) =>
    papersApi.addNote(paperId, data),

  getTranslation: (paperId: string) => papersApi.getTranslation(paperId),

  update: (paperId: string, data: Partial<PaperRow>) => papersApi.update(paperId, data),

  delete: (paperId: string) => papersApi.delete(paperId),
};

export type { PaperRow, PaperNoteRow, ListPapersParams, ImportPaperParams, SemanticSearchParams, SemanticSearchResult, UploadPdfResponse, TranslationResponse };
