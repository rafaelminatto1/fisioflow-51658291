import type React from 'react';
import { MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

type ViewerComment = {
  id: string;
  content: string;
  created_at: unknown;
  selection_text?: string | null;
  selection_start?: number | null;
  selection_end?: number | null;
};

type ViewerSelection = {
  text: string;
  start: number;
  end: number;
} | null;

export function WikiPageViewerBlock({
  blockId,
  blockLabel,
  blockType,
  commentCount,
  isCommenting,
  selectedRange,
  commentDraft,
  blockExcerpt,
  comments,
  onToggleComment,
  onCaptureSelection,
  onCommentDraftChange,
  onClearSelection,
  onCancelComment,
  onSubmitComment,
  formatTimestamp,
  children,
}: {
  blockId: string;
  blockLabel: string;
  blockType: string;
  commentCount: number;
  isCommenting: boolean;
  selectedRange: ViewerSelection;
  commentDraft: string;
  blockExcerpt: string;
  comments: ViewerComment[];
  onToggleComment: () => void;
  onCaptureSelection: () => void;
  onCommentDraftChange: (value: string) => void;
  onClearSelection: () => void;
  onCancelComment: () => void;
  onSubmitComment: () => void;
  formatTimestamp: (value: unknown) => string;
  children: React.ReactNode;
}) {
  const isHeading = blockType.startsWith('heading');

  return (
    // Leitura primeiro: sem caixa por bloco e sem rotulo de tipo ("PARAGRAFO",
    // "TITULO H2") — isso e vocabulario de editor. O comentar so aparece no
    // hover/foco, ou quando o bloco ja tem comentarios.
    <div
      className={cn(
        'group relative -mx-2 rounded-xl px-2 transition-colors hover:bg-slate-50/70 dark:hover:bg-slate-900/40',
        // Espaco vai ACIMA do titulo, nao abaixo: assim o titulo fica colado no
        // texto que ele introduz, em vez de flutuar entre duas secoes.
        isHeading ? 'mt-7 first:mt-0' : 'mt-2'
      )}
    >
      <div
        className={
          commentCount > 0 || isCommenting
            ? 'absolute right-2 top-0 z-10 flex items-center justify-end gap-2'
            : 'absolute right-2 top-0 z-10 flex items-center justify-end gap-2 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100'
        }
      >
        <span className="sr-only">{blockLabel}</span>
        {commentCount > 0 && (
          <span className="inline-flex h-5 items-center gap-1 rounded-md bg-slate-100 px-1.5 text-[10px] font-semibold text-slate-600">
            <MessageSquare className="h-2.5 w-2.5" />
            {commentCount}
          </span>
        )}

        <Button
          variant="ghost"
          className="h-6 px-1.5 text-[10px] font-semibold text-slate-400 transition-colors hover:text-primary"
          onClick={onToggleComment}
        >
          <MessageSquare className="mr-1 h-3 w-3" />
          Comentar
        </Button>
      </div>

      <div
        onMouseUp={onCaptureSelection}
        onTouchEnd={onCaptureSelection}
        onKeyUp={onCaptureSelection}
        className="py-0"
        data-block-id={blockId}
      >
        {children}
      </div>

      {isCommenting && (
        <div className="border-t bg-muted/20 p-3">
          <Label className="mb-2 block text-xs text-muted-foreground">
            Trecho: {selectedRange?.text || blockExcerpt || 'Bloco sem texto'}
          </Label>
          {selectedRange && (
            <p className="mb-2 text-[11px] text-muted-foreground">
              Offsets no bloco: {selectedRange.start} - {selectedRange.end}
            </p>
          )}
          <Textarea
            value={commentDraft}
            onChange={(event) => onCommentDraftChange(event.target.value)}
            placeholder="Escreva seu comentário inline..."
            className="min-h-[86px]"
          />
          <div className="mt-2 flex items-center justify-end gap-2">
            {selectedRange && (
              <Button variant="ghost" size="sm" onClick={onClearSelection}>
                Limpar seleção
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={onCancelComment}>
              Cancelar
            </Button>
            <Button size="sm" onClick={onSubmitComment}>
              Salvar comentário
            </Button>
          </div>
        </div>
      )}

      {comments.length > 0 && (
        <div className="space-y-2 border-t bg-muted/10 p-3">
          {comments.map((comment) => (
            <div key={comment.id} className="rounded-md border bg-background px-3 py-2 text-xs">
              {comment.selection_text && (
                <p className="mb-1 line-clamp-2 text-muted-foreground">
                  Trecho: {comment.selection_text}
                </p>
              )}
              <p className="whitespace-pre-wrap">{comment.content}</p>
              {typeof comment.selection_start === 'number' &&
                typeof comment.selection_end === 'number' && (
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    Offsets: {comment.selection_start} - {comment.selection_end}
                  </p>
                )}
              <p className="mt-1 text-[11px] text-muted-foreground">
                {formatTimestamp(comment.created_at)}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
