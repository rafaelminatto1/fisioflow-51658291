import type React from "react";
import { Copy, GripVertical, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type WorkspaceBlock = {
  id: string;
  type: string;
};

export function WikiEditorWorkspace({
  showPreview,
  commandBar,
  blocks,
  draggingBlockId,
  uploadInputs,
  getBlockLabel,
  onDropBlock,
  onDragStart,
  onDragEnd,
  onInsertBelow,
  onDuplicate,
  onRemove,
  renderBlockEditor,
  renderPreviewBlock,
}: {
  showPreview: boolean;
  commandBar: React.ReactNode;
  blocks: WorkspaceBlock[];
  draggingBlockId: string | null;
  uploadInputs: React.ReactNode;
  getBlockLabel: (type: string) => string;
  onDropBlock: (targetBlockId: string) => void;
  onDragStart: (blockId: string) => void;
  onDragEnd: () => void;
  onInsertBelow: (blockId: string) => void;
  onDuplicate: (blockId: string) => void;
  onRemove: (blockId: string) => void;
  renderBlockEditor: (blockId: string) => React.ReactNode;
  renderPreviewBlock: (blockId: string) => React.ReactNode;
}) {
  // Empilhado (ate xl) o workspace precisa ter altura propria: com
  // `flex-1 min-h-0` numa coluna limitada ele encolhia a zero e o painel de
  // metadados transbordava por cima do texto.
  return (
    <div className={cn("xl:min-h-0 xl:flex-1", showPreview && "grid grid-cols-1 2xl:grid-cols-2")}>
      <div className={cn("flex min-h-0 min-w-0 flex-1 flex-col", showPreview && "2xl:border-r")}>
        <div className="relative border-b bg-muted/20 px-4 py-3">{commandBar}</div>

        <div className="flex-1 overflow-auto p-4">
          <div className="space-y-4">
            {blocks.map((block) => (
              <div
                key={block.id}
                draggable
                onDragStart={() => onDragStart(block.id)}
                onDragOver={(event) => event.preventDefault()}
                onDrop={() => onDropBlock(block.id)}
                onDragEnd={onDragEnd}
                className={cn(
                  "group relative rounded-lg px-2 py-1 transition-colors hover:bg-muted/40",
                  draggingBlockId === block.id && "opacity-50",
                )}
              >
                {/* Escrever primeiro: sem caixa por bloco e sem rotulo de tipo
                    ("PARAGRAFO"), que e vocabulario de editor. Os controles
                    aparecem no hover/foco, como num editor de documento. */}
                <div className="absolute right-2 top-1 z-10 flex items-center gap-1 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100">
                  <span className="sr-only">{getBlockLabel(block.type)}</span>
                  <GripVertical className="h-4 w-4 cursor-grab text-muted-foreground active:cursor-grabbing" />
                  <div className="flex items-center gap-0.5">
                    <Button variant="ghost" size="icon" onClick={() => onInsertBelow(block.id)} className="h-7 w-7 rounded-md text-muted-foreground hover:text-sky-700 dark:hover:text-sky-300" title="Inserir bloco abaixo">
                      <Plus className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-md text-muted-foreground hover:text-foreground"
                      onClick={() => onDuplicate(block.id)}
                      title="Duplicar bloco"
                    >
                      <Copy className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 rounded-md text-muted-foreground hover:text-destructive hover:bg-destructive/5"
                      onClick={() => onRemove(block.id)}
                      title="Excluir bloco"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>

                <div className="py-0.5">{renderBlockEditor(block.id)}</div>
              </div>
            ))}
          </div>
        </div>

        {uploadInputs}
      </div>

      {showPreview && (
        <div className="min-h-0 overflow-auto bg-muted/10 p-6">
          <h3 className="mb-3 text-sm font-medium text-muted-foreground">
            Pré-visualização por blocos
          </h3>
          <div className="space-y-4">
            {blocks.map((block) => (
              <div key={`preview-${block.id}`} className="rounded-xl border bg-background p-4">
                {renderPreviewBlock(block.id)}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
