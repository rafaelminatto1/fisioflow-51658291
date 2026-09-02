import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { NotePortalPublicationRecord } from '@/types/notes';

interface PatientPortalDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  publications?: NotePortalPublicationRecord[];
  isPublishing?: boolean;
  onPublish: (text: string) => void;
  onRevoke: (publicationId: string) => void;
}

export function PatientPortalDialog({
  open,
  onOpenChange,
  publications = [],
  isPublishing = false,
  onPublish,
  onRevoke,
}: PatientPortalDialogProps) {
  const [portalText, setPortalText] = useState('');

  const handlePublish = () => {
    if (!portalText.trim()) return;
    onPublish(portalText.trim());
    setPortalText('');
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Publicar no portal do paciente</DialogTitle>
          <DialogDescription>
            Escolha exatamente o texto que o paciente verá. A publicação expira em 7 dias e pode
            ser revogada.
          </DialogDescription>
        </DialogHeader>
        <textarea
          value={portalText}
          onChange={(event) => setPortalText(event.target.value)}
          maxLength={20000}
          rows={9}
          placeholder="Escreva a orientação ou resumo destinado ao paciente…"
          className="w-full rounded-md border border-input bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button
            disabled={!portalText.trim() || isPublishing}
            onClick={handlePublish}
          >
            {isPublishing ? 'Publicando…' : 'Publicar por 7 dias'}
          </Button>
        </DialogFooter>
        <div className="border-t border-border pt-4">
          <p className="mb-2 text-sm font-semibold">Publicações desta nota</p>
          {publications.length ? (
            <div className="space-y-2">
              {publications.map((publication) => (
                <div
                  key={publication.id}
                  className="flex items-center gap-3 rounded-md border border-border p-2 text-xs"
                >
                  <span className="min-w-0 flex-1 truncate">
                    {publication.title} · expira{' '}
                    {new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' }).format(
                      new Date(publication.expiresAt)
                    )}
                  </span>
                  {!publication.revokedAt && new Date(publication.expiresAt) > new Date() ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      onClick={() => onRevoke(publication.id)}
                    >
                      Revogar
                    </Button>
                  ) : (
                    <span className="text-muted-foreground">Inativa</span>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">Nenhuma publicação registrada.</p>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
