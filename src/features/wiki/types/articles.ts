/**
 * Article types for frontend
 * Mirrors backend schema from @fisioflow/db/schema/articles
 */

export type ArticleKind = 'pdf' | 'link' | 'protocol' | 'presentation' | 'note';
export type ArticleVisibility = 'public' | 'org' | 'patient';
export type EditorialStatus = 'draft' | 'triage' | 'clinical_review' | 'approved' | 'published' | 'review_due' | 'archived';
export type TechnicalStatus = 'not_started' | 'queued' | 'processing' | 'indexed' | 'failed';

export interface PdfMetadata {
  file_key: string;
  page_count: number;
  file_size: number;
  authors: string[];
  journal?: string;
  year?: number;
  doi?: string;
  pmid?: string;
  evidence_level?: string;
}

export interface LinkMetadata {
  url: string;
  domain: string;
  favicon_url?: string;
  og_image?: string;
  og_description?: string;
}

export interface ProtocolPhase {
  week_start: number;
  week_end: number;
  objectives: string[];
  exercises: string[];
}

export interface ProtocolMetadata {
  condition: string;
  phases: ProtocolPhase[];
  weeks_total: number;
  objectives: string;
  contraindications: string;
  evidence_level: string;
  protocol_type: string;
}

export interface PresentationMetadata {
  slides_count: number;
  format: 'pptx' | 'pdf' | 'mdx' | 'reveal';
  speaker_notes?: string;
  event?: string;
  date?: string;
  video_url?: string;
}

export interface NoteMetadata {
  tags: string[];
  related_articles: string[];
  is_clinical_pearl: boolean;
}

export interface UploadMetadata {
  area_clinica: string;
}

/**
 * Campos de metadata que valem para qualquer `kind`. `tags` estava declarado so
 * em `NoteMetadata`, mas o backend consulta e devolve `metadata->'tags'` para
 * todo tipo de artigo (ver `routes/articles.ts`), e o editor grava tags em
 * qualquer um deles. Como `keyof` de uma uniao e a intersecao das chaves,
 * `tags` virava `never` e todo acesso quebrava.
 */
export interface CommonArticleMetadata {
  tags?: string[];
  /** Marcado pelo usuario; o dashboard da wiki filtra os favoritos por aqui. */
  is_favorite?: boolean;
}

export type ArticleMetadata = CommonArticleMetadata &
  (
    | PdfMetadata
    | LinkMetadata
    | ProtocolMetadata
    | PresentationMetadata
    | NoteMetadata
    | UploadMetadata
  );

export interface Article {
  id: string;
  organization_id: string;
  slug: string;
  kind: ArticleKind;
  title: string;
  description: string | null;
  content_md: string | null;
  content_html: string | null;
  metadata: ArticleMetadata;
  file_key: string | null;
  file_name: string | null;
  file_size: number | null;
  mime_type: string | null;
  visibility: ArticleVisibility;
  editorial_status: EditorialStatus;
  technical_status: TechnicalStatus;
  approved_version_id: string | null;
  published_version_id: string | null;
  version: number;
  row_version: number;
  legacy_source_id: string | null;
  legacy_source_type: string | null;
  created_by: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  embedding: number[] | null;
}

export interface ArticleVersion {
  id: string;
  article_id: string;
  organization_id: string;
  version_number: number;
  title: string;
  content_md: string | null;
  metadata: ArticleMetadata;
  editorial_status: EditorialStatus;
  change_summary: string | null;
  created_by: string;
  created_at: string;
}

export interface ArticleListResponse {
  data: Article[];
  meta: {
    nextCursor: string | null;
    hasMore: boolean;
  };
}

export interface ArticleSearchParams {
  q?: string;
  kind?: ArticleKind[];
  visibility?: ArticleVisibility[];
  editorial_status?: EditorialStatus[];
  scope?: 'mine' | 'reviewing' | 'published';
  tags?: string[];
  limit?: number;
  cursor?: string;
}

export interface ArticleSearchResult {
  id: string;
  title: string;
  kind: ArticleKind;
  snippet: string;
  score: number;
  /** Nulos quando o item do indice nao casa com nenhum artigo da organizacao. */
  visibility: ArticleVisibility | null;
  editorial_status: EditorialStatus | null;
  metadata: Record<string, unknown>;
  highlights: string[];
}

export interface ArticleSearchResponse {
  data: ArticleSearchResult[];
  meta: {
    searchTimeMs: number;
    total: number;
  };
}

export interface ArticleAskRequest {
  question: string;
  scope: 'article' | 'organization';
}

export interface ArticleAskResponse {
  answer: string;
  sources: Array<{
    heading?: string;
    snippet: string;
    score: number;
  }>;
  article: {
    id: string;
    title: string;
    kind: ArticleKind;
  };
}

export interface ArticleStats {
  total: number;
  byKind: Record<ArticleKind, number>;
  byStatus: Record<EditorialStatus, number>;
  byVisibility: Record<ArticleVisibility, number>;
  myArticles: number;
}

export interface CreateArticleRequest {
  kind: ArticleKind;
  title: string;
  description?: string;
  content_md?: string;
  content_html?: string;
  metadata: ArticleMetadata;
  file_key?: string;
  file_name?: string;
  file_size?: number;
  mime_type?: string;
  visibility: ArticleVisibility;
  editorial_status: EditorialStatus;
  slug?: string;
}

export interface UpdateArticleRequest extends Partial<CreateArticleRequest> {
  metadata?: ArticleMetadata;
}

export const KIND_LABELS: Record<ArticleKind, string> = {
  pdf: 'PDF',
  link: 'Link',
  protocol: 'Protocolo',
  presentation: 'Apresentação',
  note: 'Nota',
};

export const KIND_ICONS: Record<ArticleKind, string> = {
  pdf: 'FileText',
  link: 'Link',
  protocol: 'ShieldCheck',
  presentation: 'Presentation',
  note: 'StickyNote',
};

export const VISIBILITY_LABELS: Record<ArticleVisibility, string> = {
  public: 'Público',
  org: 'Organização',
  patient: 'Paciente',
};

export const EDITORIAL_STATUS_LABELS: Record<EditorialStatus, string> = {
  draft: 'Rascunho',
  triage: 'Triagem',
  clinical_review: 'Revisão Clínica',
  approved: 'Aprovado',
  published: 'Publicado',
  review_due: 'Revisão Vencida',
  archived: 'Arquivado',
};

export const EDITORIAL_STATUS_COLORS: Record<EditorialStatus, string> = {
  draft: 'bg-gray-100 text-gray-700',
  triage: 'bg-yellow-100 text-yellow-700',
  clinical_review: 'bg-blue-100 text-blue-700',
  approved: 'bg-green-100 text-green-700',
  published: 'bg-emerald-100 text-emerald-700',
  review_due: 'bg-orange-100 text-orange-700',
  archived: 'bg-slate-100 text-slate-700',
};

export const TECHNICAL_STATUS_LABELS: Record<TechnicalStatus, string> = {
  not_started: 'Não Iniciado',
  queued: 'Na Fila',
  processing: 'Processando',
  indexed: 'Indexado',
  failed: 'Falhou',
};