import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { BOARD_PRESET_COLORS } from "@/types/boards";

const BOARD_ICONS = ["📋", "🏥", "📢", "🔬", "🎯", "💼", "🚀", "⚡", "🌟", "🎨"];

export type BoardTemplateId = "financial" | "goals";

/** Espelha o que os endpoints /templates/* criam no backend. */
const BOARD_TEMPLATES: Array<{
  id: BoardTemplateId;
  icon: string;
  color: string;
  name: string;
  description: string;
  columns: string[];
}> = [
  {
    id: "financial",
    icon: "💰",
    color: "#22C55E",
    name: "Gestão Financeira",
    description: "Cobranças, inadimplência e fluxo de caixa.",
    columns: ["A Cobrar", "Enviado", "Em Atraso", "Negociando", "Pago", "Cancelado"],
  },
  {
    id: "goals",
    icon: "🎯",
    color: "#8B5CF6",
    name: "Objetivos dos Pacientes",
    description: "Metas funcionais e acompanhamento da reabilitação.",
    columns: ["Definindo Metas", "Em Tratamento", "Progresso Parcial", "Meta Atingida"],
  },
];

interface CreateBoardModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (data: {
    name: string;
    description?: string;
    background_color: string;
    icon: string;
  }) => void;
  onSubmitTemplate?: (template: BoardTemplateId) => void;
  isLoading?: boolean;
}

export function CreateBoardModal({
  open,
  onOpenChange,
  onSubmit,
  onSubmitTemplate,
  isLoading,
}: CreateBoardModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [selectedColor, setSelectedColor] = useState(BOARD_PRESET_COLORS[0].value);
  const [selectedIcon, setSelectedIcon] = useState(BOARD_ICONS[0]);
  const [mode, setMode] = useState<"blank" | "template">("blank");
  const [selectedTemplate, setSelectedTemplate] = useState<BoardTemplateId | null>(null);

  useEffect(() => {
    if (open) return;

    setName("");
    setDescription("");
    setSelectedColor(BOARD_PRESET_COLORS[0].value);
    setSelectedIcon(BOARD_ICONS[0]);
    setMode("blank");
    setSelectedTemplate(null);
  }, [open]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    onSubmit({
      name: name.trim(),
      description: description.trim() || undefined,
      background_color: selectedColor,
      icon: selectedIcon,
    });
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Plus className="h-5 w-5" />
            Criar Board
          </DialogTitle>
        </DialogHeader>

        {onSubmitTemplate && (
          <div className="grid grid-cols-2 gap-2 rounded-xl bg-muted/50 p-1">
            {(["blank", "template"] as const).map((m) => (
              <button
                key={m}
                type="button"
                className={cn(
                  "rounded-lg px-3 py-1.5 text-sm font-medium transition-colors",
                  mode === m ? "bg-background shadow-sm" : "text-muted-foreground hover:text-foreground",
                )}
                onClick={() => setMode(m)}
              >
                {m === "blank" ? "Do zero" : "A partir de um modelo"}
              </button>
            ))}
          </div>
        )}

        {mode === "template" && onSubmitTemplate ? (
          <div className="space-y-4">
            <div className="space-y-2">
              {BOARD_TEMPLATES.map((template) => (
                <button
                  key={template.id}
                  type="button"
                  className={cn(
                    "flex w-full gap-3 rounded-xl border-2 p-3 text-left transition-all",
                    selectedTemplate === template.id
                      ? "border-primary bg-primary/5"
                      : "border-border hover:border-muted-foreground/40",
                  )}
                  onClick={() => setSelectedTemplate(template.id)}
                >
                  <div
                    className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-lg text-xl"
                    style={{ backgroundColor: `${template.color}25` }}
                  >
                    {template.icon}
                  </div>
                  <div className="min-w-0 space-y-1">
                    <p className="text-sm font-semibold">{template.name}</p>
                    <p className="text-xs text-muted-foreground">{template.description}</p>
                    <p className="text-xs text-muted-foreground">
                      {template.columns.length} colunas: {template.columns.join(" · ")}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
                Cancelar
              </Button>
              <Button
                type="button"
                disabled={!selectedTemplate || isLoading}
                onClick={() => selectedTemplate && onSubmitTemplate(selectedTemplate)}
              >
                {isLoading ? "Criando..." : "Usar modelo"}
              </Button>
            </DialogFooter>
          </div>
        ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Preview */}
          <div
            className="h-24 rounded-xl flex items-center justify-center text-white font-semibold text-lg shadow-inner transition-colors"
            style={{ backgroundColor: selectedColor }}
          >
            <span className="mr-2 text-2xl">{selectedIcon}</span>
            <span className="drop-shadow">{name || "Nome do Board"}</span>
          </div>

          {/* Name */}
          <div className="space-y-1">
            <Label htmlFor="board-name">Nome do Board *</Label>
            <Input
              id="board-name"
              placeholder="Ex: Clínica Geral, Marketing, Sprint..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              required
            />
          </div>

          {/* Description */}
          <div className="space-y-1">
            <Label htmlFor="board-desc">Descrição (opcional)</Label>
            <Textarea
              id="board-desc"
              placeholder="Descreva o propósito deste board..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>

          {/* Icon selection */}
          <div className="space-y-1">
            <Label>Ícone</Label>
            <div className="flex flex-wrap gap-2">
              {BOARD_ICONS.map((icon) => (
                <button
                  key={icon}
                  type="button"
                  className={cn(
                    "text-xl p-1.5 rounded-lg border-2 transition-all hover:scale-110",
                    selectedIcon === icon
                      ? "border-primary bg-primary/10"
                      : "border-transparent hover:border-muted-foreground/30",
                  )}
                  onClick={() => setSelectedIcon(icon)}
                >
                  {icon}
                </button>
              ))}
            </div>
          </div>

          {/* Color selection */}
          <div className="space-y-1">
            <Label>Cor de Fundo</Label>
            <div className="flex flex-wrap gap-2">
              {BOARD_PRESET_COLORS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  className={cn(
                    "h-8 w-8 rounded-full border-2 transition-all hover:scale-110",
                    selectedColor === color.value
                      ? "border-foreground scale-110 shadow-md"
                      : "border-transparent",
                  )}
                  style={{ backgroundColor: color.value }}
                  title={color.label}
                  onClick={() => setSelectedColor(color.value)}
                />
              ))}
            </div>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={!name.trim() || isLoading}>
              {isLoading ? "Criando..." : "Criar Board"}
            </Button>
          </DialogFooter>
        </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
