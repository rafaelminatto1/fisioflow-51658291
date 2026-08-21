import type React from 'react';
import { CornerDownLeft, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

type SlashMenuCommand = {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
};

/**
 * Barra de insercao de blocos.
 *
 * Antes exibia um selo permanente com o estado padrao ("Inserção: no final") e
 * a frase "Slash menu visual ativo" — estado que nao muda e vocabulario de
 * implementacao, ambos ruido para quem esta escrevendo. Agora o destino da
 * insercao so aparece quando NAO e o padrao, e a dica de uso mora no proprio
 * campo.
 */
export function WikiEditorSlashBar({
  slashInput,
  slashInputRef,
  filteredCommands,
  insertAfterBlockId,
  onSlashInputChange,
  onSlashEnter,
  onInsertParagraph,
  onSelectCommand,
}: {
  slashInput: string;
  slashInputRef: React.RefObject<HTMLInputElement | null>;
  filteredCommands: SlashMenuCommand[];
  insertAfterBlockId: string | null;
  onSlashInputChange: (value: string) => void;
  onSlashEnter: () => void;
  onInsertParagraph: () => void;
  onSelectCommand: (commandId: string) => void;
}) {
  const slashMenuOpen = slashInput.trim().startsWith('/');

  return (
    <div className="relative border-b border-border px-4 py-2.5">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Input
            ref={slashInputRef}
            value={slashInput}
            onChange={(event) => onSlashInputChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && slashMenuOpen) {
                event.preventDefault();
                onSlashEnter();
              }
            }}
            placeholder="Digite / para inserir um bloco"
            className="h-9 max-w-xl rounded-lg border-border pr-16 text-sm"
          />
          {slashMenuOpen && filteredCommands.length > 0 && (
            <span className="pointer-events-none absolute right-3 top-1/2 hidden -translate-y-1/2 items-center gap-1 text-[10px] font-semibold text-muted-foreground sm:flex">
              Enter
              <CornerDownLeft className="h-3 w-3" />
            </span>
          )}
        </div>

        <Button
          variant="ghost"
          size="sm"
          onClick={onInsertParagraph}
          className="h-9 shrink-0 gap-1.5 rounded-lg font-semibold text-muted-foreground hover:text-foreground"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden sm:inline">Parágrafo</span>
        </Button>
      </div>

      {/* Estado padrao (inserir no final) fica implicito: so avisamos quando o
          usuario escolheu um ponto especifico, que e a informacao util. */}
      {insertAfterBlockId && (
        <p className="mt-1.5 text-xs font-medium text-sky-700 dark:text-sky-300">
          O próximo bloco entra logo abaixo do bloco selecionado.
        </p>
      )}

      {slashMenuOpen && (
        <div className="absolute left-4 top-[52px] z-20 w-[520px] max-w-[calc(100%-2rem)] overflow-hidden rounded-xl border border-border bg-popover shadow-lg">
          {filteredCommands.length > 0 ? (
            <div className="max-h-72 overflow-auto p-1.5">
              {filteredCommands.map((command) => {
                const Icon = command.icon;
                return (
                  <button
                    key={command.id}
                    type="button"
                    className="flex w-full items-start gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={() => onSelectCommand(command.id)}
                  >
                    <Icon className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-foreground">{command.label}</div>
                      <div className="text-xs text-muted-foreground">{command.description}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <p className="px-4 py-3 text-sm text-muted-foreground">
              Nenhum bloco encontrado para essa busca.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
