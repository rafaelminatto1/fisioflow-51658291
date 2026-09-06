import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, Trash2, RotateCcw, Sparkles, CheckSquare, Square, Save } from "lucide-react";
import { checklistApi } from "@/api/v2";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

export interface TemplateChecklistItem {
  id: string;
  titulo: string;
  tipo: "levar" | "alugar" | "comprar";
  quantidade: number;
  custo_unitario: number;
  selecionado: boolean;
}

const DEFAULT_CORRIDA_ITEMS: Omit<TemplateChecklistItem, "id" | "selecionado">[] = [
  { titulo: "Água Mineral (fardos com garrafas)", tipo: "comprar", quantidade: 5, custo_unitario: 15 },
  { titulo: "Macas Portáteis / Dobráveis", tipo: "levar", quantidade: 2, custo_unitario: 0 },
  { titulo: "Cadeiras / Banquetas", tipo: "levar", quantidade: 4, custo_unitario: 0 },
  { titulo: "Álcool 70% / Álcool em Gel", tipo: "comprar", quantidade: 2, custo_unitario: 12 },
  { titulo: "Cremes de Massagem / Deslizante", tipo: "levar", quantidade: 2, custo_unitario: 0 },
  { titulo: "Toalhas Descartáveis / Papel Toalha", tipo: "comprar", quantidade: 4, custo_unitario: 8 },
  { titulo: "Caixa Térmica com Gelo", tipo: "levar", quantidade: 1, custo_unitario: 0 },
  { titulo: "Tenda / Gazebo (3x3m)", tipo: "levar", quantidade: 1, custo_unitario: 0 },
  { titulo: "Fitas Kinesio / Bandagens Elásticas", tipo: "levar", quantidade: 3, custo_unitario: 0 },
  { titulo: "Kit de Primeiros Socorros / Curativos", tipo: "levar", quantidade: 1, custo_unitario: 0 },
  { titulo: "Rolos de Liberação Miofascial", tipo: "levar", quantidade: 2, custo_unitario: 0 },
  { titulo: "Extensão Elétrica e Filtro de Linha", tipo: "levar", quantidade: 1, custo_unitario: 0 },
  { titulo: "Sacos de Lixo Reforçados", tipo: "comprar", quantidade: 2, custo_unitario: 10 },
];

const STORAGE_KEY = "fisioflow_template_checklist_corrida";

function loadSavedTemplate(): TemplateChecklistItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item, idx) => ({
          id: item.id || `tpl-${idx}-${Date.now()}`,
          titulo: item.titulo || "",
          tipo: item.tipo || "levar",
          quantidade: Number(item.quantidade) || 1,
          custo_unitario: Number(item.custo_unitario) || 0,
          selecionado: item.selecionado ?? true,
        }));
      }
    }
  } catch {
    // fallback se houver erro
  }

  return DEFAULT_CORRIDA_ITEMS.map((item, idx) => ({
    ...item,
    id: `tpl-${idx}`,
    selecionado: true,
  }));
}

interface ChecklistTemplateModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  eventoId: string;
}

export function ChecklistTemplateModal({
  open,
  onOpenChange,
  eventoId,
}: ChecklistTemplateModalProps) {
  const queryClient = useQueryClient();
  const [items, setItems] = useState<TemplateChecklistItem[]>([]);
  const [isApplying, setIsApplying] = useState(false);
  const [novoTitulo, setNovoTitulo] = useState("");
  const [novoTipo, setNovoTipo] = useState<"levar" | "alugar" | "comprar">("levar");
  const [novaQuantidade, setNovaQuantidade] = useState<number>(1);
  const [showAddForm, setShowAddForm] = useState(false);

  useEffect(() => {
    if (open) {
      setItems(loadSavedTemplate());
      setShowAddForm(false);
    }
  }, [open]);

  const toggleSelectAll = () => {
    const allSelected = items.every((i) => i.selecionado);
    setItems((prev) => prev.map((i) => ({ ...i, selecionado: !allSelected })));
  };

  const updateItem = (id: string, patch: Partial<TemplateChecklistItem>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id: string) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleAddNewItem = () => {
    if (!novoTitulo.trim()) return;
    const newItem: TemplateChecklistItem = {
      id: `custom-${Date.now()}`,
      titulo: novoTitulo.trim(),
      tipo: novoTipo,
      quantidade: novaQuantidade > 0 ? novaQuantidade : 1,
      custo_unitario: 0,
      selecionado: true,
    };
    setItems((prev) => [...prev, newItem]);
    setNovoTitulo("");
    setNovaQuantidade(1);
    setShowAddForm(false);
  };

  const saveAsMyDefaultTemplate = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      toast.success("Template salvo como padrão para futuros eventos!");
    } catch {
      toast.error("Não foi possível salvar o template localmente.");
    }
  };

  const resetToFactoryDefaults = () => {
    const defaults = DEFAULT_CORRIDA_ITEMS.map((item, idx) => ({
      ...item,
      id: `tpl-${idx}`,
      selecionado: true,
    }));
    setItems(defaults);
    try {
      localStorage.removeItem(STORAGE_KEY);
      toast.info("Template restaurado para os itens originais de corrida.");
    } catch {
      // ignore
    }
  };

  const handleApply = async () => {
    const selectedItems = items.filter((i) => i.selecionado);
    if (selectedItems.length === 0) {
      toast.warning("Selecione pelo menos um item para adicionar.");
      return;
    }

    setIsApplying(true);
    try {
      await Promise.all(
        selectedItems.map((item) =>
          checklistApi.create({
            evento_id: eventoId,
            titulo: item.titulo,
            tipo: item.tipo,
            quantidade: Number(item.quantidade) || 1,
            custo_unitario: Number(item.custo_unitario) || 0,
            status: "ABERTO",
          } as any),
        ),
      );

      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
      } catch {
        // ignore
      }

      await queryClient.invalidateQueries({ queryKey: ["checklist", eventoId] });
      toast.success(`${selectedItems.length} itens foram inseridos no checklist do evento!`);
      onOpenChange(false);
    } catch (err: any) {
      toast.error(`Erro ao aplicar template: ${err?.message || "Tente novamente"}`);
    } finally {
      setIsApplying(false);
    }
  };

  const selectedCount = items.filter((i) => i.selecionado).length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[90vh] flex flex-col p-0">
        <DialogHeader className="p-6 pb-2 border-b border-border/40">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-primary/10 text-primary">
                <Sparkles className="h-5 w-5" />
              </div>
              <div>
                <DialogTitle className="text-xl font-black">
                  Template de Itens para Corridas
                </DialogTitle>
                <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                  Selecione os itens padrão e ajuste as quantidades para este evento.
                </DialogDescription>
              </div>
            </div>
            <div className="flex items-center gap-1">
              <Button
                variant="ghost"
                size="sm"
                onClick={resetToFactoryDefaults}
                title="Restaurar padrão original"
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                <RotateCcw className="h-3.5 w-3.5 mr-1" />
                Restaurar
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={saveAsMyDefaultTemplate}
                title="Salvar alterações como padrão"
                className="text-xs font-semibold"
              >
                <Save className="h-3.5 w-3.5 mr-1" />
                Salvar Padrão
              </Button>
            </div>
          </div>

          <div className="flex items-center justify-between pt-3 text-xs">
            <button
              type="button"
              onClick={toggleSelectAll}
              className="flex items-center gap-1.5 font-bold text-primary hover:underline"
            >
              {selectedCount === items.length ? (
                <>
                  <CheckSquare className="h-4 w-4" /> Desmarcar todos
                </>
              ) : (
                <>
                  <Square className="h-4 w-4" /> Selecionar todos ({items.length})
                </>
              )}
            </button>
            <span className="text-muted-foreground font-medium">
              {selectedCount} de {items.length} itens selecionados
            </span>
          </div>
        </DialogHeader>

        {/* Lista de itens */}
        <div className="flex-1 overflow-y-auto p-6 space-y-3">
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.id}
                className={`flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-2xl border transition-all ${
                  item.selecionado
                    ? "bg-card border-primary/30 shadow-sm"
                    : "bg-muted/30 border-transparent opacity-60"
                }`}
              >
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Checkbox
                    id={`check-${item.id}`}
                    checked={item.selecionado}
                    onCheckedChange={(c) => updateItem(item.id, { selecionado: Boolean(c) })}
                    className="h-5 w-5 rounded-md"
                  />
                  <div className="flex-1 min-w-0">
                    <Input
                      value={item.titulo}
                      onChange={(e) => updateItem(item.id, { titulo: e.target.value })}
                      className="h-9 font-medium text-sm border-transparent hover:border-input focus:border-input bg-transparent px-2"
                      placeholder="Nome do item..."
                    />
                  </div>
                </div>

                <div className="flex items-center gap-2 pl-8 sm:pl-0">
                  <div className="w-28">
                    <Select
                      value={item.tipo}
                      onValueChange={(val: "levar" | "alugar" | "comprar") =>
                        updateItem(item.id, { tipo: val })
                      }
                    >
                      <SelectTrigger className="h-9 text-xs font-semibold capitalize">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="levar">Levar</SelectItem>
                        <SelectItem value="alugar">Alugar</SelectItem>
                        <SelectItem value="comprar">Comprar</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center gap-1.5 w-24">
                    <Label htmlFor={`qtd-${item.id}`} className="text-xs text-muted-foreground sr-only">
                      Qtd
                    </Label>
                    <Input
                      id={`qtd-${item.id}`}
                      type="number"
                      min={1}
                      value={item.quantidade}
                      onChange={(e) =>
                        updateItem(item.id, { quantidade: Math.max(1, Number(e.target.value) || 1) })
                      }
                      className="h-9 text-center text-sm font-bold"
                      title="Quantidade"
                    />
                    <span className="text-[11px] text-muted-foreground font-bold">un</span>
                  </div>

                  <div className="w-24">
                    <Input
                      type="number"
                      min={0}
                      step="0.5"
                      value={item.custo_unitario || ""}
                      onChange={(e) =>
                        updateItem(item.id, { custo_unitario: Number(e.target.value) || 0 })
                      }
                      placeholder="R$ 0"
                      className="h-9 text-xs text-right"
                      title="Custo unitário estimado"
                    />
                  </div>

                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => removeItem(item.id)}
                    className="h-9 w-9 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                    title="Remover item do template"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {showAddForm ? (
            <div className="p-4 rounded-2xl border border-dashed border-primary/50 bg-primary/5 space-y-3">
              <p className="text-xs font-bold text-primary">Novo item para o template:</p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <div className="sm:col-span-2">
                  <Input
                    placeholder="Ex: Toldo, Fita de isolamento, Protetor solar..."
                    value={novoTitulo}
                    onChange={(e) => setNovoTitulo(e.target.value)}
                    className="h-9 text-sm"
                    autoFocus
                  />
                </div>
                <div>
                  <Select
                    value={novoTipo}
                    onValueChange={(val: "levar" | "alugar" | "comprar") => setNovoTipo(val)}
                  >
                    <SelectTrigger className="h-9 text-xs font-semibold capitalize">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="levar">Levar</SelectItem>
                      <SelectItem value="alugar">Alugar</SelectItem>
                      <SelectItem value="comprar">Comprar</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Input
                    type="number"
                    min={1}
                    value={novaQuantidade}
                    onChange={(e) => setNovaQuantidade(Number(e.target.value) || 1)}
                    placeholder="Quantidade"
                    className="h-9 text-sm text-center"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setShowAddForm(false)}>
                  Cancelar
                </Button>
                <Button size="sm" onClick={handleAddNewItem} disabled={!novoTitulo.trim()}>
                  Adicionar ao Template
                </Button>
              </div>
            </div>
          ) : (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowAddForm(true)}
              className="w-full border-dashed font-semibold text-xs py-5"
            >
              <Plus className="h-4 w-4 mr-2 text-primary" />
              Adicionar outro item padrão ao template
            </Button>
          )}
        </div>

        <DialogFooter className="p-6 pt-3 border-t border-border/40 flex flex-row items-center justify-between sm:justify-between">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={isApplying}>
            Cancelar
          </Button>

          <Button
            onClick={handleApply}
            disabled={isApplying || selectedCount === 0}
            className="font-bold px-6"
          >
            {isApplying ? (
              "Inserindo no checklist..."
            ) : (
              <>
                <Sparkles className="h-4 w-4 mr-2" />
                Inserir {selectedCount} {selectedCount === 1 ? "item" : "itens"} no Checklist
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
