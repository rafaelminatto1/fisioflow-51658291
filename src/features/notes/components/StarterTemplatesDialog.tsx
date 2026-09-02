import React from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

export interface StarterTemplateItem {
  id: string;
  title: string;
  description: string;
  content: string;
  requiresPatient?: boolean;
}

export const STARTER_TEMPLATES: StarterTemplateItem[] = [
  {
    id: 'case-brief',
    title: 'Resumo de caso clínico',
    description: 'Diagnóstico cinesiofuncional, hipóteses e condutas principais.',
    content:
      '<h2>Diagnóstico Cinesiofuncional</h2><p></p><h2>Conduta Proposta</h2><p></p><h2>Metas de Curto Prazo</h2><p></p>',
    requiresPatient: true,
  },
  {
    id: 'team-alignment',
    title: 'Alinhamento de equipe',
    description: 'Pauta de reunião clínica e pendências operacionais.',
    content:
      '<h2>Pauta da Reunião</h2><p></p><h2>Decisões Tomadas</h2><p></p><h2>Ações da Semana</h2><p></p>',
  },
  {
    id: 'knowledge-sop',
    title: 'Procedimento / Protocolo',
    description: 'Passo a passo padronizado de conduta ou rotina.',
    content:
      '<h2>Objetivo</h2><p></p><h2>Indicações</h2><p></p><h2>Passo a Passo</h2><p></p><h2>Contraindicações</h2><p></p>',
  },
  {
    id: 'task-backlog',
    title: 'Lista de tarefas e metas',
    description: 'Plano de ação focado com entregáveis.',
    content:
      '<h2>Metas do Mês</h2><p></p><h2>Ações Prioritárias</h2><p></p><h2>Critérios de Sucesso</h2><p></p>',
  },
];

interface StarterTemplatesDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientId?: string | null;
  isCreating?: boolean;
  onSelectTemplate: (template: StarterTemplateItem) => void;
}

export function StarterTemplatesDialog({
  open,
  onOpenChange,
  patientId,
  isCreating = false,
  onSelectTemplate,
}: StarterTemplatesDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>Começar com um template</DialogTitle>
          <DialogDescription>
            Modelos estruturados para começar rápido, sem substituir a evolução clínica oficial.
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 sm:grid-cols-2">
          {STARTER_TEMPLATES.map((template) => {
            const unavailable = Boolean(template.requiresPatient && !patientId);
            return (
              <button
                type="button"
                key={template.id}
                disabled={unavailable || isCreating}
                onClick={() => {
                  onSelectTemplate(template);
                  onOpenChange(false);
                }}
                className="rounded-lg border border-border p-4 text-left transition hover:border-primary hover:bg-primary/5 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <p className="font-semibold">{template.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">{template.description}</p>
                {unavailable ? (
                  <p className="mt-3 text-xs text-amber-700">
                    Abra as notas pela ficha do paciente para usar este modelo.
                  </p>
                ) : null}
              </button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}
