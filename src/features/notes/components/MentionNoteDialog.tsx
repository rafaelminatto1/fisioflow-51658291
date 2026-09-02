import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import type { MentionableEntity, NoteMentionRecord } from '@/types/notes';

const MENTIONABLE_TYPES = [
  { value: 'patient', label: 'Paciente' },
  { value: 'appointment', label: 'Consulta / Agendamento' },
  { value: 'task', label: 'Tarefa / Board' },
  { value: 'session', label: 'Sessão clínica' },
  { value: 'note', label: 'Outra nota' },
] as const;

interface MentionNoteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  matches?: MentionableEntity[];
  isLoading?: boolean;
  onSearchChange: (query: string, type: NoteMentionRecord['mentionType']) => void;
  onSelectEntity: (entity: MentionableEntity) => void;
}

export function MentionNoteDialog({
  open,
  onOpenChange,
  matches = [],
  isLoading = false,
  onSearchChange,
  onSelectEntity,
}: MentionNoteDialogProps) {
  const [mentionType, setMentionType] = useState<NoteMentionRecord['mentionType']>('patient');
  const [searchQuery, setSearchQuery] = useState('');

  const handleQueryChange = (val: string) => {
    setSearchQuery(val);
    onSearchChange(val, mentionType);
  };

  const handleTypeChange = (val: NoteMentionRecord['mentionType']) => {
    setMentionType(val);
    setSearchQuery('');
    onSearchChange('', val);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Inserir menção</DialogTitle>
          <DialogDescription>
            A busca respeita as permissões da organização e cria uma relação auditável com a nota.
          </DialogDescription>
        </DialogHeader>
        <Select value={mentionType} onValueChange={handleTypeChange}>
          <SelectTrigger>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {MENTIONABLE_TYPES.map((type) => (
              <SelectItem key={type.value} value={type.value}>
                {type.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <input
          autoFocus
          value={searchQuery}
          onChange={(event) => handleQueryChange(event.target.value)}
          placeholder="Digite ao menos 2 letras"
          className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
        />
        {searchQuery.trim().length >= 2 ? (
          <div className="max-h-56 space-y-1 overflow-y-auto">
            {matches.map((entity) => (
              <button
                type="button"
                key={`${entity.type}-${entity.id}`}
                onClick={() => {
                  onSelectEntity(entity);
                  onOpenChange(false);
                }}
                className="w-full rounded-md px-3 py-2 text-left text-sm hover:bg-muted"
              >
                <span className="block font-medium">{entity.label}</span>
                {entity.subtitle ? (
                  <span className="block text-xs text-muted-foreground">{entity.subtitle}</span>
                ) : null}
              </button>
            ))}
            {!isLoading && !matches.length ? (
              <p className="px-3 py-4 text-sm text-muted-foreground">
                Nenhum resultado encontrado.
              </p>
            ) : null}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
