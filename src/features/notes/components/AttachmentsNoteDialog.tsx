import React from 'react';
import { Download, Paperclip, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import type { NoteAttachmentRecord } from '@/types/notes';

interface AttachmentsNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  noteId?: string;
  attachments?: NoteAttachmentRecord[];
  isUploading?: boolean;
  isDeleting?: boolean;
  onUploadFile: (file: File) => void;
  onDownloadFile: (attachment: NoteAttachmentRecord) => void;
  onDeleteFile: (attachmentId: string) => void;
}

export function AttachmentsNoteDialog({
  open,
  onOpenChange,
  attachments = [],
  isDeleting = false,
  onUploadFile,
  onDownloadFile,
  onDeleteFile,
}: AttachmentsNoteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Anexos da nota</DialogTitle>
          <DialogDescription>
            Arquivos protegidos, disponíveis apenas para pessoas com acesso à nota.
          </DialogDescription>
        </DialogHeader>
        <Label className="block cursor-pointer rounded-md border border-dashed border-primary/40 p-3 text-center text-sm font-medium text-primary hover:bg-primary/5">
          Adicionar arquivo
          <input
            className="sr-only"
            type="file"
            accept="application/pdf,image/jpeg,image/png,image/webp,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) onUploadFile(file);
              event.currentTarget.value = '';
            }}
          />
          <span className="mt-1 block text-xs font-normal text-muted-foreground">
            PDF, imagem, TXT ou DOCX · até 25 MB
          </span>
        </Label>
        <div className="max-h-80 space-y-2 overflow-y-auto">
          {attachments.length ? (
            attachments.map((attachment) => (
              <article
                key={attachment.id}
                className="flex items-center gap-3 rounded-md border border-border p-3"
              >
                <Paperclip className="size-4 shrink-0 text-primary" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{attachment.originalName}</p>
                  <p className="text-xs text-muted-foreground">
                    {(attachment.sizeBytes / 1024).toLocaleString('pt-BR', {
                      maximumFractionDigits: 1,
                    })}{' '}
                    KB ·{' '}
                    {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(
                      new Date(attachment.createdAt)
                    )}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Baixar ${attachment.originalName}`}
                  onClick={() => onDownloadFile(attachment)}
                >
                  <Download className="size-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  aria-label={`Remover ${attachment.originalName}`}
                  disabled={isDeleting}
                  onClick={() => onDeleteFile(attachment.id)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </article>
            ))
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum anexo nesta nota.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
