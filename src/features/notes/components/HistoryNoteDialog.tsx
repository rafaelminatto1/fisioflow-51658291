import React from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { NoteRevisionRecord } from '@/types/notes';

interface HistoryNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  revisions?: NoteRevisionRecord[];
  onRestoreRevision: (revision: NoteRevisionRecord) => void;
}

export function HistoryNoteDialog({
  open,
  onOpenChange,
  revisions = [],
  onRestoreRevision,
}: HistoryNoteDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Histórico de versões</DialogTitle>
          <DialogDescription>
            Snapshots imutáveis desta nota. Restaurar cria uma nova versão e sincroniza a colaboração.
          </DialogDescription>
        </DialogHeader>
        <div className="max-h-80 space-y-3 overflow-y-auto">
          {revisions.length ? (
            revisions.map((revision) => (
              <article
                key={revision.id}
                className="flex items-center gap-3 rounded-md border border-border p-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">Versão {revision.versionNumber}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {revision.reason || 'Snapshot automático'} ·{' '}
                    {new Intl.DateTimeFormat('pt-BR', {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    }).format(new Date(revision.createdAt))}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onRestoreRevision(revision)}
                >
                  Restaurar
                </Button>
              </article>
            ))
          ) : (
            <p className="py-8 text-center text-muted-foreground">
              Nenhuma versão salva ainda.
            </p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
