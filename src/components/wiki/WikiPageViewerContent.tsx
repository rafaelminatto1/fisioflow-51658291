import {
  Clock as ClockIcon,
  Eye,
  History as HistoryIcon,
  Share2 as ShareIcon,
  Edit as EditIcon,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { WikiPageViewerBlock } from '@/components/wiki/WikiPageViewerBlock';
import { PageAskAI } from '@/features/wiki/components/PageAskAI';
import { WikiPageIcon, pageHasContent } from '@/components/wiki/WikiPageIcon';
import { WikiArticleCitedExercises } from '@/components/wiki/WikiArticleCitedExercises';
import type { WikiComment, WikiPage, WikiPageVersion } from '@/types/wiki';

type BlockTextSelection = {
  text: string;
  start: number;
  end: number;
};

type ViewerBlock = {
  id: string;
  type: string;
};

export function WikiPageViewerContent({
  page,
  blocks,
  versions,
  commentsByBlock,
  activeCommentBlockId,
  commentDraftsByBlock,
  selectedTextByBlock,
  blockContentRefs,
  onEdit,
  onToggleComment,
  onCaptureSelection,
  onCommentDraftChange,
  onClearSelection,
  onCancelComment,
  onSubmitComment,
  formatTimestamp,
  getBlockLabel,
  getBlockExcerpt,
  isEvidencePage,
  renderBlock,
  renderHistoryDiff,
}: {
  page: WikiPage;
  blocks: ViewerBlock[];
  versions: WikiPageVersion[];
  commentsByBlock: Record<string, WikiComment[]>;
  activeCommentBlockId: string | null;
  commentDraftsByBlock: Record<string, string>;
  selectedTextByBlock: Record<string, BlockTextSelection>;
  blockContentRefs: React.MutableRefObject<Record<string, HTMLDivElement | null>>;
  onEdit: () => void;
  onToggleComment: (blockId: string) => void;
  onCaptureSelection: (blockId: string) => void;
  onCommentDraftChange: (blockId: string, value: string) => void;
  onClearSelection: (blockId: string) => void;
  onCancelComment: () => void;
  onSubmitComment: (blockId: string) => void;
  formatTimestamp: (value: unknown) => string;
  getBlockLabel: (type: string) => string;
  getBlockExcerpt: (blockId: string) => string;
  isEvidencePage: (page: Pick<WikiPage, 'slug'>) => boolean;
  renderBlock: (blockId: string) => React.ReactNode;
  renderHistoryDiff: (page: WikiPage, versions: WikiPageVersion[]) => React.ReactNode;
}) {
  const updatedAt = formatTimestamp(page.updated_at);
  const metaItems = [
    updatedAt && updatedAt !== '-'
      ? { label: `Atualizado em ${updatedAt}`, Icon: ClockIcon }
      : null,
    page.view_count > 0 ? { label: `${page.view_count} visualizações`, Icon: Eye } : null,
    page.version > 1 ? { label: `v${page.version}`, Icon: HistoryIcon } : null,
  ].filter(Boolean) as { label: string; Icon: typeof ClockIcon }[];

  const hasContent = pageHasContent(page);

  return (
    <div className="mx-auto max-w-6xl xl:max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Cabecalho: identidade + acoes. Metadados so aparecem quando existem */}
      <header className="mb-6 border-b border-border pb-5">
        <div className="flex flex-wrap items-center gap-1.5">
          {page.category && (
            <span className="rounded-md bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
              {page.category}
            </span>
          )}
          {isEvidencePage(page) && (
            <span className="rounded-md bg-sky-50 dark:bg-sky-950/30 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
              Trilha clínica
            </span>
          )}
          {page.tags.map((tag) => (
            <span
              key={tag}
              className="rounded-md border border-border px-2 py-0.5 text-[10px] font-semibold text-muted-foreground"
            >
              #{tag}
            </span>
          ))}
        </div>

        <div className="mt-2.5 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3">
            {page.icon && (
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 dark:bg-sky-950/30 text-2xl">
                <WikiPageIcon icon={page.icon} className="h-5 w-5 text-sky-600" />
              </div>
            )}
            <h1 className="min-w-0 text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {page.title}
            </h1>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={onEdit}
              className="h-9 shrink-0 gap-1.5 whitespace-nowrap rounded-lg font-semibold"
            >
              <EditIcon className="h-4 w-4" />
              Editar
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Compartilhar página"
              className="h-9 w-9 shrink-0 rounded-lg"
            >
              <ShareIcon className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {metaItems.length > 0 && (
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-medium text-muted-foreground">
            {metaItems.map((item) => (
              <span key={item.label} className="flex items-center gap-1.5">
                <item.Icon className="h-3.5 w-3.5" />
                {item.label}
              </span>
            ))}
          </div>
        )}
      </header>

      <PageAskAI pageTitle={page.title} className="mb-8" />

      {/* Grid Principal do Player de Mídias (Coluna de Leitura + Sidebar de Exercícios Citados) */}
      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_320px] xl:grid-cols-[minmax(0,1fr)_360px] lg:gap-10 items-start">
        {/* Coluna Central / Leitura */}
        <div className="min-w-0 space-y-8">
          {!hasContent ? (
            <div className="space-y-3 rounded-2xl border border-dashed border-border p-12 text-center">
              <p className="font-semibold text-foreground">Esta página ainda não tem conteúdo</p>
              <p className="text-sm text-muted-foreground">
                O protocolo foi criado, mas ninguém escreveu as fases e critérios ainda.
              </p>
              <Button
                onClick={onEdit}
                size="sm"
                className="h-9 gap-1.5 rounded-lg bg-sky-500 font-bold hover:bg-sky-600"
              >
                <EditIcon className="h-4 w-4" />
                Escrever protocolo
              </Button>
            </div>
          ) : null}

          {/* Coluna de leitura com largura confortável limitada a ~58ch:
              preserva legibilidade editorial máxima. */}
          <div
            className={hasContent ? 'max-w-[58ch] [&_.prose]:text-base [&_.prose]:leading-7' : 'hidden'}
          >
            {blocks.map((block) => {
              const blockComments = commentsByBlock[block.id] || [];
              const isCommenting = activeCommentBlockId === block.id;
              const selectedRange = selectedTextByBlock[block.id];

              return (
                <WikiPageViewerBlock
                  key={block.id}
                  blockId={block.id}
                  blockLabel={getBlockLabel(block.type)}
                  blockType={block.type}
                  commentCount={blockComments.length}
                  isCommenting={isCommenting}
                  selectedRange={selectedRange ?? null}
                  commentDraft={commentDraftsByBlock[block.id] || ''}
                  blockExcerpt={getBlockExcerpt(block.id)}
                  comments={blockComments}
                  onToggleComment={() => onToggleComment(block.id)}
                  onCaptureSelection={() => onCaptureSelection(block.id)}
                  onCommentDraftChange={(value) => onCommentDraftChange(block.id, value)}
                  onClearSelection={() => onClearSelection(block.id)}
                  onCancelComment={onCancelComment}
                  onSubmitComment={() => onSubmitComment(block.id)}
                  formatTimestamp={formatTimestamp}
                >
                  <div
                    ref={(element) => {
                      blockContentRefs.current[block.id] = element;
                    }}
                  >
                    {renderBlock(block.id)}
                  </div>
                </WikiPageViewerBlock>
              );
            })}
          </div>

          {/* Histórico/diff e ferramenta de curadoria, nao de leitura clinica */}
          <details className="group rounded-xl border border-border">
            <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm font-semibold text-muted-foreground hover:text-foreground">
              <HistoryIcon className="h-4 w-4 text-muted-foreground" />
              Histórico de versões
              <span className="ml-auto text-xs font-medium text-muted-foreground group-open:hidden">
                Mostrar
              </span>
              <span className="ml-auto hidden text-xs font-medium text-muted-foreground group-open:inline">
                Ocultar
              </span>
            </summary>
            <div className="border-t border-border p-4">{renderHistoryDiff(page, versions)}</div>
          </details>
        </div>

        {/* Sidebar Lateral Direita ("Exercícios citados")
            Em telas largas (lg+): fixa à direita com sticky top-6
            Em telas estreitas (<lg): posiciona-se naturalmente após o conteúdo */}
        <div className="mt-8 lg:mt-0 lg:sticky lg:top-6">
          <WikiArticleCitedExercises page={page} />
        </div>
      </div>
    </div>
  );
}
