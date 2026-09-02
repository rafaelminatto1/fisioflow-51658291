import React, { useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { NoteCommentRecord } from '@/types/notes';

interface CommentsNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  comments?: NoteCommentRecord[];
  isSubmitting?: boolean;
  isUpdatingStatus?: boolean;
  onSubmitComment: (body: string) => void;
  onUpdateStatus: (commentId: string, status: 'open' | 'resolved') => void;
}

export function CommentsNoteDialog({
  open,
  onOpenChange,
  comments = [],
  isSubmitting = false,
  isUpdatingStatus = false,
  onSubmitComment,
  onUpdateStatus,
}: CommentsNoteDialogProps) {
  const [commentBody, setCommentBody] = useState('');

  const handleSubmit = () => {
    if (!commentBody.trim()) return;
    onSubmitComment(commentBody.trim());
    setCommentBody('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Comentários</DialogTitle>
          <DialogDescription>Discussões vinculadas a esta nota.</DialogDescription>
        </DialogHeader>
        <div className="flex gap-2">
          <input
            value={commentBody}
            maxLength={5000}
            onChange={(event) => setCommentBody(event.target.value)}
            onKeyDown={(event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') handleSubmit();
            }}
            placeholder="Escreva um comentário…"
            className="h-10 min-w-0 flex-1 rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
          <Button disabled={!commentBody.trim() || isSubmitting} onClick={handleSubmit}>
            {isSubmitting ? 'Enviando...' : 'Enviar'}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground">Use Ctrl/Cmd + Enter para enviar.</p>
        <div className="max-h-80 space-y-3 overflow-y-auto">
          {comments.length ? (
            comments.map((comment) => (
              <article
                key={comment.id}
                className={`rounded-md border p-3 ${comment.status === 'resolved' ? 'border-border/70 bg-muted/30' : 'border-border'}`}
              >
                <div className="flex items-start gap-3">
                  <p
                    className={`min-w-0 flex-1 text-sm ${comment.status === 'resolved' ? 'text-muted-foreground line-through' : ''}`}
                  >
                    {comment.body}
                  </p>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="shrink-0"
                    aria-label={
                      comment.status === 'resolved'
                        ? 'Reabrir comentário'
                        : 'Resolver comentário'
                    }
                    disabled={isUpdatingStatus}
                    onClick={() =>
                      onUpdateStatus(
                        comment.id,
                        comment.status === 'resolved' ? 'open' : 'resolved'
                      )
                    }
                  >
                    {comment.status === 'resolved' ? (
                      <RotateCcw className="size-4" />
                    ) : (
                      <CheckCircle2 className="size-4 text-emerald-600" />
                    )}
                  </Button>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {comment.status === 'resolved' ? 'Resolvido · ' : 'Aberto · '}
                  {new Intl.DateTimeFormat('pt-BR', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  }).format(new Date(comment.createdAt))}
                </p>
              </article>
            ))
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Ainda não há comentários.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
