import { useState } from "react";
import {
  useChecklist,
  useCreateChecklistItem,
  useDeleteChecklistItem,
  useToggleChecklistItem,
} from "@/hooks/useChecklist";
import { usePermissions } from "@/hooks/usePermissions";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Plus, Trash2, Sparkles, Printer } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { ChecklistTemplateModal } from "./ChecklistTemplateModal";
import { printChecklist } from "@/lib/export/checklistPrint";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { checklistItemCreateSchema, ChecklistItemCreate } from "@/lib/validations/checklist";

interface ChecklistTabProps {
  eventoId: string;
  evento?: {
    nome?: string;
    local?: string;
    data_inicio?: string;
    data_fim?: string | null;
    hora_inicio?: string | null;
    hora_fim?: string | null;
  };
}

export function ChecklistTab({ eventoId, evento }: ChecklistTabProps) {
  const [open, setOpen] = useState(false);
  const [templateModalOpen, setTemplateModalOpen] = useState(false);
  const [filtroTipo, setFiltroTipo] = useState<string>("todos");
  const { data: items, isLoading } = useChecklist(eventoId);
  const createItem = useCreateChecklistItem();
  const deleteItem = useDeleteChecklistItem();
  const toggleItem = useToggleChecklistItem();
  const { canWrite, canDelete } = usePermissions();
  const safeItems = Array.isArray(items) ? items : [];

  const {
    register,
    handleSubmit,
    setValue,
    reset,
    formState: { errors },
  } = useForm<ChecklistItemCreate>({
    resolver: zodResolver(checklistItemCreateSchema),
    defaultValues: {
      evento_id: eventoId,
      quantidade: 1,
      custo_unitario: 0,
    },
  });

  const onSubmit = async (data: ChecklistItemCreate) => {
    await createItem.mutateAsync(data);
    reset({ evento_id: eventoId, quantidade: 1, custo_unitario: 0 });
    setOpen(false);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Deseja remover este item?")) {
      await deleteItem.mutateAsync({ id, eventoId });
    }
  };

  const handleToggle = async (id: string, status: "ABERTO" | "OK") => {
    await toggleItem.mutateAsync({ id, eventoId, status });
  };

  const handlePrint = () => {
    if (safeItems.length === 0) return;
    printChecklist({
      eventoNome: evento?.nome || "Evento",
      eventoData: evento?.data_inicio,
      eventoLocal: evento?.local,
      eventoHorario:
        evento?.hora_inicio || evento?.hora_fim
          ? `${evento.hora_inicio || "--:--"} às ${evento.hora_fim || "--:--"}`
          : undefined,
      items: safeItems,
    });
  };

  const itemsFiltrados =
    filtroTipo === "todos" ? safeItems : safeItems.filter((item) => item.tipo === filtroTipo);

  const custoTotal = safeItems.reduce(
    (sum, item) => sum + Number(item.custo_unitario) * item.quantidade,
    0,
  );
  const totalPorTipo = safeItems.reduce(
    (acc, item) => {
      const custo = Number(item.custo_unitario) * item.quantidade;
      acc[item.tipo] = (acc[item.tipo] || 0) + custo;
      return acc;
    },
    {} as Record<string, number>,
  );

  return (
    <Card>
      <CardHeader className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle>Checklist</CardTitle>
            <div className="flex gap-4 mt-2 text-sm">
              <span>Total: R$ {custoTotal.toFixed(2)}</span>
              {totalPorTipo &&
                Object.entries(totalPorTipo).map(([tipo, valor]) => (
                  <span key={tipo} className="text-muted-foreground capitalize">
                    {tipo}: R$ {valor.toFixed(2)}
                  </span>
                ))}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="outline"
              onClick={handlePrint}
              disabled={safeItems.length === 0}
              className="font-bold border-border/80 hover:bg-slate-100 dark:hover:bg-slate-800"
              title="Imprimir checklist com checkboxes para preenchimento físico com caneta"
            >
              <Printer className="h-4 w-4 mr-2 text-slate-600 dark:text-slate-300" />
              Imprimir Checklist
            </Button>
            {canWrite("eventos") && (
              <>
                <Button
                  variant="outline"
                  onClick={() => setTemplateModalOpen(true)}
                  className="font-bold border-primary/30 text-primary hover:bg-primary/5"
                >
                  <Sparkles className="h-4 w-4 mr-2" />
                  Itens do Template (Corrida)
                </Button>
                <Dialog open={open} onOpenChange={setOpen}>
                  <DialogTrigger asChild>
                    <Button>
                      <Plus className="h-4 w-4 mr-2" />
                      Adicionar Item
                    </Button>
                  </DialogTrigger>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Novo Item</DialogTitle>
                    </DialogHeader>
                <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
                  <div>
                    <Label htmlFor="titulo">Título *</Label>
                    <Input id="titulo" {...register("titulo")} />
                    {errors.titulo && (
                      <p className="text-sm text-red-500 mt-1">{errors.titulo.message}</p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="tipo">Tipo *</Label>
                    <Select
                      onValueChange={(value) =>
                        setValue("tipo", value as "levar" | "alugar" | "comprar")
                      }
                      defaultValue="levar"
                    >
                      <SelectTrigger>
                        <SelectValue placeholder="Selecione o tipo" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="levar">Levar</SelectItem>
                        <SelectItem value="alugar">Alugar</SelectItem>
                        <SelectItem value="comprar">Comprar</SelectItem>
                      </SelectContent>
                    </Select>
                    {errors.tipo && (
                      <p className="text-sm text-red-500 mt-1">{errors.tipo.message}</p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="quantidade">Quantidade *</Label>
                    <Input
                      id="quantidade"
                      type="number"
                      {...register("quantidade", { valueAsNumber: true })}
                    />
                    {errors.quantidade && (
                      <p className="text-sm text-red-500 mt-1">{errors.quantidade.message}</p>
                    )}
                  </div>

                  <div>
                    <Label htmlFor="custo_unitario">Custo Unitário *</Label>
                    <Input
                      id="custo_unitario"
                      type="number"
                      step="0.01"
                      {...register("custo_unitario", { valueAsNumber: true })}
                    />
                    {errors.custo_unitario && (
                      <p className="text-sm text-red-500 mt-1">{errors.custo_unitario.message}</p>
                    )}
                  </div>

                  <div className="flex justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                      Cancelar
                    </Button>
                    <Button type="submit" disabled={createItem.isPending}>
                      {createItem.isPending ? "Salvando..." : "Salvar"}
                    </Button>
                  </div>
                </form>
              </DialogContent>
            </Dialog>
          </>
        )}
      </div>
    </div>

        {/* Filtros */}
        <div className="flex gap-2">
          <Button
            variant={filtroTipo === "todos" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltroTipo("todos")}
          >
            Todos ({safeItems.length})
          </Button>
          <Button
            variant={filtroTipo === "levar" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltroTipo("levar")}
          >
            Levar ({safeItems.filter((i) => i.tipo === "levar").length})
          </Button>
          <Button
            variant={filtroTipo === "alugar" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltroTipo("alugar")}
          >
            Alugar ({safeItems.filter((i) => i.tipo === "alugar").length})
          </Button>
          <Button
            variant={filtroTipo === "comprar" ? "default" : "outline"}
            size="sm"
            onClick={() => setFiltroTipo("comprar")}
          >
            Comprar ({safeItems.filter((i) => i.tipo === "comprar").length})
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : itemsFiltrados.length === 0 ? (
          <div className="text-center py-10 px-4 space-y-4">
            <div className="mx-auto w-12 h-12 rounded-2xl bg-primary/10 flex items-center justify-center text-primary">
              <Sparkles className="h-6 w-6" />
            </div>
            <div className="space-y-1">
              <p className="text-base font-bold">
                {filtroTipo === "todos"
                  ? "Nenhum item no checklist ainda"
                  : `Nenhum item para ${filtroTipo}`}
              </p>
              <p className="text-sm text-muted-foreground max-w-sm mx-auto">
                {filtroTipo === "todos"
                  ? "Você pode aplicar o template com os itens padrão de corridas (água, macas, cadeiras, álcool, cremes, etc.) ou adicionar itens avulsos."
                  : "Não há itens cadastrados nesta categoria."}
              </p>
            </div>
            {canWrite("eventos") && filtroTipo === "todos" && (
              <div className="flex flex-wrap justify-center gap-2 pt-2">
                <Button onClick={() => setTemplateModalOpen(true)} className="font-bold">
                  <Sparkles className="h-4 w-4 mr-2" />
                  Preencher com Itens Padrão de Corrida
                </Button>
                <Button variant="outline" onClick={() => setOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  Item Avulso
                </Button>
              </div>
            )}
          </div>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-12">OK</TableHead>
                <TableHead>Título</TableHead>
                <TableHead>Tipo</TableHead>
                <TableHead>Qtd</TableHead>
                <TableHead>Custo Unit.</TableHead>
                <TableHead>Total</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {itemsFiltrados.map((item) => (
                <TableRow key={item.id}>
                  <TableCell>
                    <Checkbox
                      checked={item.status === "OK"}
                      onCheckedChange={() =>
                        canWrite("eventos") && handleToggle(item.id, item.status)
                      }
                      disabled={!canWrite("eventos")}
                    />
                  </TableCell>
                  <TableCell
                    className={item.status === "OK" ? "line-through text-muted-foreground" : ""}
                  >
                    {item.titulo}
                  </TableCell>
                  <TableCell>
                    <Badge variant="outline" className="capitalize">
                      {item.tipo}
                    </Badge>
                  </TableCell>
                  <TableCell>{item.quantidade}</TableCell>
                  <TableCell>R$ {Number(item.custo_unitario).toFixed(2)}</TableCell>
                  <TableCell>
                    R$ {(Number(item.custo_unitario) * item.quantidade).toFixed(2)}
                  </TableCell>
                  <TableCell className="text-right">
                    {canDelete("eventos") && (
                      <Button variant="ghost" size="icon" onClick={() => handleDelete(item.id)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>

      <ChecklistTemplateModal
        open={templateModalOpen}
        onOpenChange={setTemplateModalOpen}
        eventoId={eventoId}
      />
    </Card>
  );
}
