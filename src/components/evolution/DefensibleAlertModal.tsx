import React from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ShieldAlert, CheckCircle2, AlertTriangle, Info } from "lucide-react";
import type { DefensibleValidationResult } from "@/lib/evolution/defensibleValidator";

interface DefensibleAlertModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  validation: DefensibleValidationResult;
  onConfirmSave: () => void;
}

export function DefensibleAlertModal({
  open,
  onOpenChange,
  validation,
  onConfirmSave,
}: DefensibleAlertModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-2 text-amber-600 dark:text-amber-500 mb-1">
            <ShieldAlert className="w-6 h-6" />
            <DialogTitle>Auditoria Clínica (Defensible Documentation)</DialogTitle>
          </div>
          <DialogDescription>
            Notamos que alguns pontos recomendados para respaldo clínico e proteção jurídica não foram preenchidos:
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 my-2">
          {validation.warnings.map((warning) => (
            <div
              key={warning.id}
              className="flex items-start gap-3 p-3 rounded-lg border bg-muted/40 text-sm"
            >
              {warning.severity === "recommended" ? (
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
              )}
              <div>
                <p className="font-semibold text-foreground">{warning.title}</p>
                <p className="text-muted-foreground text-xs mt-0.5">{warning.message}</p>
              </div>
            </div>
          ))}
        </div>

        <DialogFooter className="flex flex-col sm:flex-row gap-2 mt-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => onOpenChange(false)}
            className="w-full sm:w-auto"
          >
            Voltar e Completar
          </Button>
          <Button
            type="button"
            variant="default"
            onClick={() => {
              onOpenChange(false);
              onConfirmSave();
            }}
            className="w-full sm:w-auto"
          >
            Salvar Mesmo Assim
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
