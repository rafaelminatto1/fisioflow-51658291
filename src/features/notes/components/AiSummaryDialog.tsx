import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface AiSummaryDialogProps {
  summary: string | null;
  onClose: () => void;
}

export function AiSummaryDialog({ summary, onClose }: AiSummaryDialogProps) {
  return (
    <Dialog
      open={summary !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Resumo da nota</DialogTitle>
          <DialogDescription>
            Gerado por IA a partir desta nota interna. Revise antes de reutilizar.
          </DialogDescription>
        </DialogHeader>
        <p className="whitespace-pre-wrap text-sm leading-7">{summary}</p>
      </DialogContent>
    </Dialog>
  );
}
