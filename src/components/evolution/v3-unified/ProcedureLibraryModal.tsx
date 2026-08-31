import React, { useState, useMemo, useEffect } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import {
  BookOpen,
  Search,
  Plus,
  Pencil,
  Trash2,
  Check,
  X,
  Stethoscope,
  CheckCheck,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { accentIncludes } from "@/lib/utils/bilingualSearch";
import {
  useProcedureLibrary,
  type ProcedureTemplateItem,
} from "@/hooks/useProcedureLibrary";
import {
  PROCEDURE_CATEGORY_LABELS,
  type ProcedureCategory,
} from "@/components/evolution/v2-improved/types";

interface ProcedureLibraryModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  selectedProcedureNames: string[];
  onConfirm: (selectedNames: string[]) => void;
}

export const ProcedureLibraryModal: React.FC<ProcedureLibraryModalProps> = ({
  open,
  onOpenChange,
  selectedProcedureNames,
  onConfirm,
}) => {
  const {
    procedures,
    categoryList,
    addProcedure,
    updateProcedure,
    deleteProcedure,
  } = useProcedureLibrary();

  const [tempSelected, setTempSelected] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");

  // Add / Edit Dialog state
  const [isFormModalOpen, setIsFormModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ProcedureTemplateItem | null>(null);
  const [formName, setFormName] = useState("");
  const [formCategory, setFormCategory] = useState<ProcedureCategory>("liberacao_miofascial");

  // Delete Alert state
  const [deletingItem, setDeletingItem] = useState<ProcedureTemplateItem | null>(null);

  // Sync selected procedures on open
  useEffect(() => {
    if (open) {
      setTempSelected([...selectedProcedureNames]);
      setSearchQuery("");
      setActiveCategory("all");
    }
  }, [open, selectedProcedureNames]);

  // Category counts
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = { all: procedures.length };
    procedures.forEach((p) => {
      counts[p.category] = (counts[p.category] || 0) + 1;
    });
    return counts;
  }, [procedures]);

  // Filtered procedures
  const filteredProcedures = useMemo(() => {
    return procedures.filter((p) => {
      const matchesSearch = !searchQuery.trim() || accentIncludes(p.name, searchQuery);
      const matchesCategory = activeCategory === "all" || p.category === activeCategory;
      return matchesSearch && matchesCategory;
    });
  }, [procedures, searchQuery, activeCategory]);

  // Toggle selection
  const handleToggleProcedure = (name: string) => {
    setTempSelected((prev) =>
      prev.includes(name) ? prev.filter((item) => item !== name) : [...prev, name]
    );
  };

  // Select all visible
  const handleSelectAllVisible = () => {
    const visibleNames = filteredProcedures.map((p) => p.name);
    setTempSelected((prev) => {
      const combined = new Set([...prev, ...visibleNames]);
      return Array.from(combined);
    });
  };

  // Clear all selections
  const handleClearSelection = () => {
    setTempSelected([]);
  };

  // Open Add Modal
  const handleOpenAdd = () => {
    setEditingItem(null);
    setFormName(searchQuery.trim());
    setFormCategory(
      activeCategory !== "all" && activeCategory in PROCEDURE_CATEGORY_LABELS
        ? (activeCategory as ProcedureCategory)
        : "liberacao_miofascial"
    );
    setIsFormModalOpen(true);
  };

  // Open Edit Modal
  const handleOpenEdit = (e: React.MouseEvent, item: ProcedureTemplateItem) => {
    e.stopPropagation();
    setEditingItem(item);
    setFormName(item.name);
    setFormCategory(item.category);
    setIsFormModalOpen(true);
  };

  // Open Delete Dialog
  const handleOpenDelete = (e: React.MouseEvent, item: ProcedureTemplateItem) => {
    e.stopPropagation();
    setDeletingItem(item);
  };

  // Save Add / Edit
  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = formName.trim();
    if (!trimmed) {
      toast.error("Informe o nome do procedimento");
      return;
    }

    if (editingItem) {
      const oldName = editingItem.name;
      updateProcedure(editingItem.id, {
        name: trimmed,
        category: formCategory,
      });

      // If old name was selected, update selection to new name
      if (tempSelected.includes(oldName)) {
        setTempSelected((prev) => prev.map((n) => (n === oldName ? trimmed : n)));
      }

      toast.success("Procedimento atualizado com sucesso!");
    } else {
      const created = addProcedure(trimmed, formCategory);
      if (created) {
        setTempSelected((prev) => [...prev, created.name]);
        toast.success(`Procedimento "${trimmed}" cadastrado e selecionado!`);
      }
    }

    setIsFormModalOpen(false);
  };

  // Confirm Delete
  const handleConfirmDelete = () => {
    if (!deletingItem) return;
    deleteProcedure(deletingItem.id);
    setTempSelected((prev) => prev.filter((name) => name !== deletingItem.name));
    toast.success(`Procedimento "${deletingItem.name}" excluído da biblioteca.`);
    setDeletingItem(null);
  };

  // Final confirmation to add to session
  const handleConfirmToEvolution = () => {
    onConfirm(tempSelected);
    onOpenChange(false);
  };

  return (
    <>
      <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 pointer-events-none">
            <DialogPrimitive.Content
              className="pointer-events-auto relative z-50 w-full max-w-5xl max-h-[90vh] flex flex-col rounded-2xl bg-background border border-border shadow-2xl overflow-hidden focus:outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 duration-200"
              aria-describedby="procedure-library-description"
            >
              {/* Header */}
              <div className="px-5 sm:px-6 pt-5 pb-3.5 border-b border-border/80 flex items-center justify-between gap-3 bg-background shrink-0">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 rounded-xl bg-orange-500/10 text-orange-600 dark:text-orange-400 border border-orange-500/20 flex items-center justify-center shrink-0">
                    <BookOpen className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <DialogPrimitive.Title className="text-base sm:text-lg font-bold tracking-tight text-foreground">
                        Biblioteca de Procedimentos
                      </DialogPrimitive.Title>
                      <Badge
                        variant="outline"
                        className="bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-500/20 text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full shrink-0"
                      >
                        {procedures.length} procedimentos
                      </Badge>
                    </div>
                    <DialogPrimitive.Description
                      id="procedure-library-description"
                      className="text-xs text-muted-foreground mt-0.5"
                    >
                      Selecione os procedimentos aplicados para adicionar à conduta.
                    </DialogPrimitive.Description>
                  </div>
                </div>

                {/* Header Actions */}
                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    type="button"
                    onClick={handleOpenAdd}
                    className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl h-9 px-3.5 text-xs font-bold shadow-xs flex items-center gap-1.5 transition-transform active:scale-95"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Novo Procedimento</span>
                  </Button>
                  <DialogPrimitive.Close className="h-9 w-9 rounded-xl border border-border/70 flex items-center justify-center text-muted-foreground hover:text-foreground hover:bg-muted/50 transition-colors">
                    <X className="h-4 w-4" />
                    <span className="sr-only">Fechar</span>
                  </DialogPrimitive.Close>
                </div>
              </div>

              {/* Search & Category Filter Toolbar */}
              <div className="px-5 sm:px-6 py-3 border-b border-border/60 bg-muted/20 flex flex-col gap-2.5 shrink-0">
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full">
                  <div className="relative flex-1 min-w-0">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
                    <Input
                      placeholder="Filtrar procedimentos por nome..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9 pr-8 h-9 text-xs rounded-xl bg-background border-border/80 focus-visible:ring-orange-500/20 w-full shadow-2xs"
                    />
                    {searchQuery && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery("")}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground p-0.5"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>

                  {/* Quick Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleSelectAllVisible}
                      className="h-9 px-3 text-[11px] font-semibold rounded-xl text-muted-foreground hover:text-foreground bg-background"
                      title="Selecionar todos os visíveis"
                    >
                      <CheckCheck className="h-3.5 w-3.5 mr-1 text-orange-500" />
                      Marcar todos
                    </Button>
                    {tempSelected.length > 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={handleClearSelection}
                        className="h-9 px-2.5 text-[11px] font-semibold rounded-xl text-muted-foreground hover:text-red-500"
                        title="Desmarcar todos"
                      >
                        Limpar ({tempSelected.length})
                      </Button>
                    )}
                  </div>
                </div>

                {/* Category Filter Pills (Horizontal scrollable bar) */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5 pt-0.5 scrollbar-none text-[11px] w-full">
                  <button
                    type="button"
                    onClick={() => setActiveCategory("all")}
                    className={cn(
                      "px-3 py-1.5 rounded-lg font-bold transition-all whitespace-nowrap border text-[11px] shrink-0",
                      activeCategory === "all"
                        ? "bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 border-slate-900 dark:border-slate-100 shadow-xs"
                        : "bg-background text-muted-foreground hover:text-foreground hover:bg-muted/50 border-border/60"
                    )}
                  >
                    Todos ({categoryCounts.all || 0})
                  </button>
                  {categoryList.map((cat) => {
                    const count = categoryCounts[cat.value] || 0;
                    const isActive = activeCategory === cat.value;
                    return (
                      <button
                        key={cat.value}
                        type="button"
                        onClick={() => setActiveCategory(cat.value)}
                        className={cn(
                          "px-3 py-1.5 rounded-lg font-semibold transition-all whitespace-nowrap border text-[11px] flex items-center gap-1.5 shrink-0",
                          isActive
                            ? "bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-400 font-bold shadow-xs"
                            : "bg-background text-muted-foreground hover:text-foreground hover:bg-muted/40 border-border/60"
                        )}
                      >
                        <span>{cat.label}</span>
                        <span className="text-[10px] opacity-70 font-mono font-normal">({count})</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Procedure Items Grid */}
              <div className="px-5 sm:px-6 py-4 flex-1 overflow-y-auto custom-scrollbar min-h-[220px] max-h-[50vh]">
                {filteredProcedures.length === 0 ? (
                  <div className="flex flex-col items-center justify-center py-12 text-center">
                    <div className="h-12 w-12 rounded-2xl bg-orange-500/10 text-orange-600 flex items-center justify-center mb-3">
                      <Stethoscope className="h-6 w-6" />
                    </div>
                    <h4 className="text-sm font-bold text-foreground">
                      Nenhum procedimento encontrado
                    </h4>
                    <p className="text-xs text-muted-foreground max-w-xs mt-1">
                      {searchQuery
                        ? `Não encontramos resultados para "${searchQuery}". Deseja cadastrar agora?`
                        : "Nenhum procedimento nesta categoria."}
                    </p>
                    <Button
                      type="button"
                      onClick={handleOpenAdd}
                      className="mt-3.5 bg-orange-600 hover:bg-orange-700 text-white rounded-xl h-8.5 px-3.5 text-xs font-bold"
                    >
                      <Plus className="h-3.5 w-3.5 mr-1" />
                      Cadastrar "{searchQuery || "Novo"}"
                    </Button>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-2.5 w-full">
                    {filteredProcedures.map((proc) => {
                      const isSelected = tempSelected.includes(proc.name);
                      const catLabel = PROCEDURE_CATEGORY_LABELS[proc.category] || proc.category;

                      return (
                        <div
                          key={proc.id}
                          onClick={() => handleToggleProcedure(proc.name)}
                          className={cn(
                            "group relative flex items-center justify-between p-2.5 rounded-xl border cursor-pointer select-none transition-all duration-150 min-w-0 overflow-hidden",
                            isSelected
                              ? "bg-orange-500/10 border-orange-400 dark:border-orange-500/50 shadow-xs ring-1 ring-orange-500/30"
                              : "bg-card border-border/70 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-muted/30"
                          )}
                        >
                          <div className="flex items-center gap-2.5 min-w-0 flex-1 pr-1">
                            {/* Custom compact Check Indicator */}
                            <div
                              className={cn(
                                "h-4 w-4 rounded-[5px] border flex items-center justify-center transition-colors shrink-0",
                                isSelected
                                  ? "bg-orange-600 border-orange-600 text-white"
                                  : "border-slate-300 dark:border-slate-600 bg-background group-hover:border-orange-400"
                              )}
                            >
                              {isSelected && <Check className="h-3 w-3 stroke-[3]" />}
                            </div>

                            {/* Name & Category Info */}
                            <div className="min-w-0 flex-1">
                              <span
                                className={cn(
                                  "text-xs leading-snug truncate block font-medium",
                                  isSelected
                                    ? "font-bold text-orange-950 dark:text-orange-100"
                                    : "text-foreground"
                                )}
                                title={proc.name}
                              >
                                {proc.name}
                              </span>
                              {activeCategory === "all" && (
                                <span className="text-[10px] text-muted-foreground truncate block">
                                  {catLabel}
                                </span>
                              )}
                            </div>
                          </div>

                          {/* Action buttons (Edit & Delete) on Hover */}
                          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0 bg-background/95 dark:bg-slate-900/95 rounded-lg p-0.5 border border-border/60 shadow-xs">
                            <button
                              type="button"
                              onClick={(e) => handleOpenEdit(e, proc)}
                              className="p-1 rounded-md text-muted-foreground hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors"
                              title="Editar procedimento"
                            >
                              <Pencil className="h-3 w-3" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => handleOpenDelete(e, proc)}
                              className="p-1 rounded-md text-muted-foreground hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors"
                              title="Excluir procedimento"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="px-5 sm:px-6 py-3.5 border-t border-border/80 bg-muted/20 flex flex-row items-center justify-between shrink-0">
                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-foreground">
                    {tempSelected.length} {tempSelected.length === 1 ? "selecionado" : "selecionados"}
                  </span>
                  {tempSelected.length > 0 && (
                    <button
                      type="button"
                      onClick={handleClearSelection}
                      className="text-[11px] text-muted-foreground hover:text-foreground underline underline-offset-2"
                    >
                      Desmarcar todos
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => onOpenChange(false)}
                    className="rounded-xl h-9 px-4 text-xs font-semibold"
                  >
                    Cancelar
                  </Button>
                  <Button
                    type="button"
                    onClick={handleConfirmToEvolution}
                    className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl h-9 px-4.5 text-xs font-bold shadow-xs"
                  >
                    Adicionar à Conduta ({tempSelected.length})
                  </Button>
                </div>
              </div>
            </DialogPrimitive.Content>
          </div>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>

      {/* Modal Add / Edit Procedure */}
      <Dialog open={isFormModalOpen} onOpenChange={setIsFormModalOpen}>
        <DialogContent className="sm:max-w-[420px] rounded-2xl bg-background border-border p-5">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-foreground">
              <Stethoscope className="h-5 w-5 text-orange-600" />
              {editingItem ? "Editar Procedimento" : "Novo Procedimento"}
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground">
              {editingItem
                ? "Atualize o nome ou a categoria deste procedimento."
                : "Cadastre um novo procedimento para ficar disponível na biblioteca."}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSaveForm} className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="procedure-name" className="text-xs font-bold text-foreground">
                Nome do Procedimento <span className="text-red-500">*</span>
              </Label>
              <Input
                id="procedure-name"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Ex: Liberação miofascial torácica"
                className="h-10 text-sm rounded-xl"
                autoFocus
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="procedure-category" className="text-xs font-bold text-foreground">
                Categoria
              </Label>
              <Select
                value={formCategory}
                onValueChange={(val) => setFormCategory(val as ProcedureCategory)}
              >
                <SelectTrigger id="procedure-category" className="h-10 text-sm rounded-xl">
                  <SelectValue placeholder="Selecione uma categoria" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  {categoryList.map((cat) => (
                    <SelectItem key={cat.value} value={cat.value} className="text-xs py-2">
                      {cat.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <DialogFooter className="pt-2 flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setIsFormModalOpen(false)}
                className="rounded-xl h-9 text-xs"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={!formName.trim()}
                className="bg-orange-600 hover:bg-orange-700 text-white rounded-xl h-9 text-xs font-bold"
              >
                {editingItem ? "Salvar Alterações" : "Cadastrar Procedimento"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete Confirmation Alert */}
      <AlertDialog
        open={Boolean(deletingItem)}
        onOpenChange={(open) => !open && setDeletingItem(null)}
      >
        <AlertDialogContent className="rounded-2xl bg-background border-border sm:max-w-[420px]">
          <AlertDialogHeader>
            <AlertDialogTitle className="flex items-center gap-2 text-red-600">
              <Trash2 className="h-5 w-5" />
              Excluir Procedimento
            </AlertDialogTitle>
            <AlertDialogDescription className="text-xs text-muted-foreground">
              Tem certeza que deseja excluir o procedimento{" "}
              <strong className="text-foreground">"{deletingItem?.name}"</strong> da sua
              biblioteca?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="rounded-xl text-xs h-9">Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleConfirmDelete}
              className="bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold h-9"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
