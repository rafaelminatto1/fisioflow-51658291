import { useState } from "react";
import { PageLayout, PageContainer, PageHeader } from "@/components/layout/PageLayout";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogDescription,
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
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Plus, Pencil, Trash2, Building2, Search, Phone, Mail } from "lucide-react";
import {
  useConvenios,
  useCreateConvenio,
  useUpdateConvenio,
  useDeleteConvenio,
  Convenio,
  ConvenioFormData,
} from "@/hooks/useConvenios";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";

const defaultFormData: ConvenioFormData = {
  nome: "",
  cnpj: "",
  telefone: "",
  email: "",
  contato_responsavel: "",
  valor_repasse: 0,
  prazo_pagamento_dias: 30,
  observacoes: "",
  ativo: true,
};

export default function ConveniosPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<Convenio | null>(null);
  const [formData, setFormData] = useState<ConvenioFormData>(defaultFormData);
  const [searchTerm, setSearchTerm] = useState("");
  const [showInactive, setShowInactive] = useState(false);

  const { data: convenios, isLoading } = useConvenios();
  const createMutation = useCreateConvenio();
  const updateMutation = useUpdateConvenio();
  const deleteMutation = useDeleteConvenio();
  const safeConvenios = Array.isArray(convenios) ? convenios : [];

  const filteredData = safeConvenios.filter((item) => {
    const matchesSearch = String(item.nome ?? "")
      .toLowerCase()
      .includes(searchTerm.toLowerCase());
    const matchesStatus = showInactive ? true : item.ativo;
    return matchesSearch && matchesStatus;
  });

  const handleOpenDialog = (item?: Convenio) => {
    if (item) {
      setEditingItem(item);
      setFormData({
        nome: item.nome,
        cnpj: item.cnpj || "",
        telefone: item.telefone || "",
        email: item.email || "",
        contato_responsavel: item.contato_responsavel || "",
        valor_repasse: item.valor_repasse,
        prazo_pagamento_dias: item.prazo_pagamento_dias,
        observacoes: item.observacoes || "",
        ativo: item.ativo,
      });
    } else {
      setEditingItem(null);
      setFormData(defaultFormData);
    }
    setIsDialogOpen(true);
  };

  const handleSubmit = async () => {
    if (editingItem) {
      await updateMutation.mutateAsync({ id: editingItem.id, ...formData });
    } else {
      await createMutation.mutateAsync(formData);
    }
    setIsDialogOpen(false);
    setFormData(defaultFormData);
    setEditingItem(null);
  };

  const handleDelete = async (id: string) => {
    await deleteMutation.mutateAsync(id);
  };

  const formatCurrency = (value: number) => {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: "BRL",
    }).format(value);
  };

  const handleToggleAtivo = (item: Convenio) => {
    updateMutation.mutate({
      id: item.id,
      data: {
        ...item,
        ativo: !item.ativo,
      },
    });
  };

  return (
    <PageLayout>
      <PageContainer>
        <PageHeader
          title={
            <>
              <Building2 className="h-6 w-6 text-primary" />
              Convênios
            </>
          }
          subtitle="Gerencie planos de saúde e convênios"
          actions={
            <>
              <Button onClick={() => handleOpenDialog()} className="w-full sm:w-auto">
                <Plus className="h-4 w-4 mr-2" />
                Novo Convênio
              </Button>
            </>
          }
        />
        <div className="space-y-4 p-4 md:p-6">
          <Card>
            <CardHeader className="pb-3">
              <div className="flex flex-col sm:flex-row gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    placeholder="Buscar convênio..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="pl-9"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={showInactive}
                    onCheckedChange={setShowInactive}
                    id="show-inactive"
                  />
                  <Label htmlFor="show-inactive" className="text-sm">
                    Mostrar inativos
                  </Label>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="space-y-2">
                  {[1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-12 w-full" />
                  ))}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Nome</TableHead>
                        <TableHead className="hidden md:table-cell">Contato</TableHead>
                        <TableHead className="hidden lg:table-cell">Valor Repasse</TableHead>
                        <TableHead className="hidden lg:table-cell">Prazo</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead className="text-right">Ações</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredData?.length === 0 ? (
                        <TableRow>
                          <TableCell colSpan={6} className="text-center py-12">
                            <div className="flex flex-col items-center justify-center gap-3">
                              <p className="text-sm font-medium text-muted-foreground">
                                Nenhum convênio cadastrado ainda.
                              </p>
                              <div className="flex flex-wrap items-center justify-center gap-2 mt-2">
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-xs rounded-xl"
                                  onClick={() => {
                                    setEditingItem(null);
                                    setFormData({
                                      nome: "Unimed",
                                      cnpj: "00.000.000/0001-00",
                                      telefone: "(11) 3000-0000",
                                      email: "autorizacoes@unimed.com.br",
                                      contato_responsavel: "Central de Credenciamento",
                                      valor_repasse: 90,
                                      prazo_pagamento_dias: 30,
                                      observacoes: "Guia TISS eletrônica obrigatória",
                                      ativo: true,
                                    });
                                    setIsDialogOpen(true);
                                  }}
                                >
                                  + Modelo Unimed
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-xs rounded-xl"
                                  onClick={() => {
                                    setEditingItem(null);
                                    setFormData({
                                      nome: "Bradesco Saúde",
                                      cnpj: "00.000.000/0001-00",
                                      telefone: "(11) 4004-0000",
                                      email: "faturamento@bradescosaude.com.br",
                                      contato_responsavel: "Central de Guias",
                                      valor_repasse: 110,
                                      prazo_pagamento_dias: 30,
                                      observacoes: "Token de autorização por sessão",
                                      ativo: true,
                                    });
                                    setIsDialogOpen(true);
                                  }}
                                >
                                  + Modelo Bradesco Saúde
                                </Button>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  className="text-xs rounded-xl"
                                  onClick={() => {
                                    setEditingItem(null);
                                    setFormData({
                                      nome: "Amil",
                                      cnpj: "00.000.000/0001-00",
                                      telefone: "(11) 3003-0000",
                                      email: "prestadores@amil.com.br",
                                      contato_responsavel: "Central de Atendimento",
                                      valor_repasse: 100,
                                      prazo_pagamento_dias: 30,
                                      observacoes: "Fechamento quinzenal de faturamento",
                                      ativo: true,
                                    });
                                    setIsDialogOpen(true);
                                  }}
                                >
                                  + Modelo Amil
                                </Button>
                              </div>
                            </div>
                          </TableCell>
                        </TableRow>
                      ) : (
                        filteredData?.map((item) => (
                          <TableRow key={item.id} className="hover:bg-muted/40 transition-colors">
                            <TableCell>
                              <div>
                                <span className="font-medium">{item.nome}</span>
                                {item.cnpj && (
                                  <p className="text-xs text-muted-foreground">{item.cnpj}</p>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="hidden md:table-cell">
                              <div className="space-y-1">
                                {item.telefone && (
                                  <div className="flex items-center gap-1 text-xs">
                                    <Phone className="h-3 w-3" /> {item.telefone}
                                  </div>
                                )}
                                {item.email && (
                                  <div className="flex items-center gap-1 text-xs">
                                    <Mail className="h-3 w-3" /> {item.email}
                                  </div>
                                )}
                              </div>
                            </TableCell>
                            <TableCell className="hidden lg:table-cell">
                              {formatCurrency(item.valor_repasse)}
                            </TableCell>
                            <TableCell className="hidden lg:table-cell">
                              {item.prazo_pagamento_dias} dias
                            </TableCell>
                            <TableCell>
                              <button
                                type="button"
                                onClick={() => handleToggleAtivo(item)}
                                title="Clique para alternar o status do convênio"
                                className="transition-transform active:scale-95"
                              >
                                <Badge
                                  variant={item.ativo ? "default" : "secondary"}
                                  className="cursor-pointer hover:opacity-85 transition-opacity"
                                >
                                  {item.ativo ? "Ativo" : "Inativo"}
                                </Badge>
                              </button>
                            </TableCell>
                            <TableCell className="text-right">
                              <div className="flex justify-end gap-1">
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  onClick={() => handleOpenDialog(item)}
                                >
                                  <Pencil className="h-4 w-4" />
                                </Button>

                                <AlertDialog>
                                  <AlertDialogTrigger asChild>
                                    <Button variant="ghost" size="icon">
                                      <Trash2 className="h-4 w-4 text-destructive" />
                                    </Button>
                                  </AlertDialogTrigger>
                                  <AlertDialogContent>
                                    <AlertDialogHeader>
                                      <AlertDialogTitle>Confirmar exclusão</AlertDialogTitle>
                                      <AlertDialogDescription>
                                        Deseja remover o convênio "{item.nome}"?
                                      </AlertDialogDescription>
                                    </AlertDialogHeader>
                                    <AlertDialogFooter>
                                      <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                      <AlertDialogAction onClick={() => handleDelete(item.id)}>
                                        Excluir
                                      </AlertDialogAction>
                                    </AlertDialogFooter>
                                  </AlertDialogContent>
                                </AlertDialog>
                              </div>
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-lg max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>{editingItem ? "Editar Convênio" : "Novo Convênio"}</DialogTitle>
              <DialogDescription>Preencha os dados do convênio/plano de saúde</DialogDescription>
            </DialogHeader>
            <div className="space-y-4 py-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-2 sm:col-span-2">
                  <Label htmlFor="nome">Nome *</Label>
                  <Input
                    id="nome"
                    value={formData.nome}
                    onChange={(e) => setFormData({ ...formData, nome: e.target.value })}
                    placeholder="Ex: Unimed"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="cnpj">CNPJ</Label>
                  <Input
                    id="cnpj"
                    value={formData.cnpj || ""}
                    onChange={(e) => setFormData({ ...formData, cnpj: e.target.value })}
                    placeholder="00.000.000/0000-00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="telefone">Telefone</Label>
                  <Input
                    id="telefone"
                    value={formData.telefone || ""}
                    onChange={(e) => setFormData({ ...formData, telefone: e.target.value })}
                    placeholder="(00) 00000-0000"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email || ""}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    placeholder="contato@convenio.com"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="contato">Contato Responsável</Label>
                  <Input
                    id="contato"
                    value={formData.contato_responsavel || ""}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        contato_responsavel: e.target.value,
                      })
                    }
                    placeholder="Nome do responsável"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="valor_repasse">Valor Repasse (R$)</Label>
                  <Input
                    id="valor_repasse"
                    type="number"
                    step="0.01"
                    min="0"
                    value={formData.valor_repasse}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        valor_repasse: parseFloat(e.target.value) || 0,
                      })
                    }
                    placeholder="0,00"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="prazo">Prazo Pagamento (dias)</Label>
                  <Input
                    id="prazo"
                    type="number"
                    min="0"
                    value={formData.prazo_pagamento_dias}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        prazo_pagamento_dias: parseInt(e.target.value) || 0,
                      })
                    }
                    placeholder="30"
                  />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="observacoes">Observações</Label>
                <Textarea
                  id="observacoes"
                  value={formData.observacoes || ""}
                  onChange={(e) => setFormData({ ...formData, observacoes: e.target.value })}
                  placeholder="Informações adicionais"
                  rows={3}
                />
              </div>
              <div className="flex items-center gap-2">
                <Switch
                  checked={formData.ativo}
                  onCheckedChange={(checked) => setFormData({ ...formData, ativo: checked })}
                  id="ativo"
                />
                <Label htmlFor="ativo">Ativo</Label>
              </div>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancelar
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={!formData.nome || createMutation.isPending || updateMutation.isPending}
              >
                {editingItem ? "Salvar" : "Criar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </PageContainer>
    </PageLayout>
  );
}
