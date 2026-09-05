import React, { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  FileText,
  Loader2,
  MessageCircle,
  Printer,
  RefreshCw,
  Search,
  Users,
  Wallet,
  X,
  Package,
  Receipt,
  DollarSign,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { formatCurrency } from "@/lib/utils";
import { parseLocalDate, toLocalYMD, todayYMD } from "@/lib/date-utils";
import { useTodayPaidSessions } from "@/hooks/useTodayPaidSessions";
import { exportPaidSessionsPdf, type PaidSessionItem } from "@/lib/export/paidSessionsPdfExport";
import { PaidSessionsPrintView } from "./PaidSessionsPrintView";
import { NFSeEmissionDialog } from "@/pages/financeiro/components/nfse/NFSeEmissionDialog";
import { useNFSeActions } from "@/pages/financeiro/components/nfse/useNFSeActions";
import { useAuth } from "@/hooks/useAuth";

interface PaidSessionsModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate?: string;
}

export const PaidSessionsModal: React.FC<PaidSessionsModalProps> = ({
  open,
  onOpenChange,
  defaultDate,
}) => {
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const { profile } = useAuth();
  const { createNFSe } = useNFSeActions(profile?.organization_id);
  const [selectedSessionForNfse, setSelectedSessionForNfse] = useState<PaidSessionItem | null>(null);
  const [isNfseDialogOpen, setIsNfseDialogOpen] = useState(false);

  const handleOpenNfseDialog = (session: PaidSessionItem) => {
    setSelectedSessionForNfse(session);
    setIsNfseDialogOpen(true);
  };

  const {
    selectedDate,
    setSelectedDate,
    searchQuery,
    setSearchQuery,
    selectedMethod,
    setSelectedMethod,
    selectedTherapist,
    setSelectedTherapist,
    availableTherapists,
    filteredSessions,
    allPaidSessions,
    summary,
    formattedDate,
    reportData,
    isLoading,
    isRefetching,
    refetch,
  } = useTodayPaidSessions({ initialDate: defaultDate });

  // Navegação de dias
  const handleDayStep = (delta: number) => {
    try {
      const d = parseLocalDate(selectedDate);
      d.setDate(d.getDate() + delta);
      setSelectedDate(toLocalYMD(d));
    } catch {
      setSelectedDate(todayYMD());
    }
  };

  const handleSetToday = () => {
    setSelectedDate(todayYMD());
  };

  const isToday = selectedDate === todayYMD();

  // Ação de Impressão
  const handlePrint = () => {
    window.print();
  };

  // Ação de Exportar PDF
  const handleExportPdf = async () => {
    try {
      setIsExportingPdf(true);
      const fileName = `relatorio-sessoes-pagas-${selectedDate}.pdf`;
      await exportPaidSessionsPdf(fileName, reportData);
      toast.success("Relatório em PDF gerado com sucesso!");
    } catch (err) {
      console.error("Erro ao gerar PDF:", err);
      toast.error("Não foi possível gerar o PDF. Tente imprimir diretamente.");
    } finally {
      setIsExportingPdf(false);
    }
  };

  const getMethodBadgeVariant = (method: string) => {
    switch (method) {
      case "pix":
        return "bg-teal-50 text-teal-700 border-teal-200 dark:bg-teal-950 dark:text-teal-300 dark:border-teal-800";
      case "dinheiro":
        return "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:border-emerald-800";
      case "credito":
        return "bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:border-blue-800";
      case "debito":
        return "bg-sky-50 text-sky-700 border-sky-200 dark:bg-sky-950 dark:text-sky-300 dark:border-sky-800";
      case "package":
        return "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:border-amber-800";
      default:
        return "bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700";
    }
  };

  return (
    <>
      {/* Visualização de Impressão (invisível em tela, acionada no print) */}
      <PaidSessionsPrintView reportData={reportData} />

      <Dialog open={open} onOpenChange={onOpenChange}>
        <DialogContent className="max-w-4xl w-[95vw] max-h-[90vh] flex flex-col p-0 gap-0 overflow-hidden rounded-2xl bg-card border border-border shadow-2xl">
          {/* Header */}
          <DialogHeader className="p-4 sm:p-5 border-b border-border bg-muted/20 shrink-0">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <div className="p-2 rounded-xl bg-primary/10 text-primary">
                    <Wallet className="w-5 h-5" />
                  </div>
                  <div>
                    <DialogTitle className="text-base sm:text-lg font-black tracking-tight text-foreground">
                      Pacientes com Sessões Pagas
                    </DialogTitle>
                    <DialogDescription className="text-xs text-muted-foreground font-medium">
                      Atendimentos e valores registrados para o dia selecionado
                    </DialogDescription>
                  </div>
                </div>
              </div>

              {/* Seletor de Data */}
              <div className="flex items-center gap-1.5 bg-background border border-border rounded-xl p-1 shadow-xs self-start sm:self-auto">
                <Button
                  variant={isToday ? "default" : "ghost"}
                  size="sm"
                  onClick={handleSetToday}
                  className="h-7 px-2.5 text-[11px] font-bold rounded-lg uppercase tracking-wider"
                >
                  Hoje
                </Button>
                <div className="flex items-center">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDayStep(-1)}
                    className="h-7 w-7 rounded-lg"
                    aria-label="Dia anterior"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </Button>
                  <span className="text-xs font-bold px-2 capitalize select-none min-w-[120px] text-center text-foreground">
                    {formattedDate}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDayStep(1)}
                    className="h-7 w-7 rounded-lg"
                    aria-label="Próximo dia"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </Button>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => refetch()}
                  disabled={isRefetching}
                  className="h-7 w-7 rounded-lg text-muted-foreground hover:text-foreground"
                  title="Recarregar dados"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefetching ? "animate-spin" : ""}`} />
                </Button>
              </div>
            </div>
          </DialogHeader>

          {/* Body com Scroll */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
            {/* KPI Cards de Resumo */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {/* Total Arrecadado */}
              <div className="p-3.5 rounded-xl border border-emerald-200/80 bg-emerald-500/5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                    Total Arrecadado
                  </span>
                  <DollarSign className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                </div>
                <p className="text-xl sm:text-2xl font-black text-emerald-700 dark:text-emerald-300 mt-1">
                  {formatCurrency(summary.totalAmount)}
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-medium">
                  {allPaidSessions.length} sessão(ões) com pagamento
                </p>
              </div>

              {/* Total de Atendimentos */}
              <div className="p-3.5 rounded-xl border border-border bg-muted/20">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    Atendimentos Pagos
                  </span>
                  <Users className="w-4 h-4 text-primary" />
                </div>
                <p className="text-xl sm:text-2xl font-black text-foreground mt-1">
                  {summary.totalSessions}{" "}
                  <span className="text-xs font-bold text-muted-foreground">paciente(s)</span>
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-medium">
                  Lista confirmada do dia
                </p>
              </div>

              {/* Pacotes de Sessões */}
              <div className="p-3.5 rounded-xl border border-blue-200/80 bg-blue-500/5 dark:border-blue-900/60 dark:bg-blue-950/20">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-blue-800 dark:text-blue-400">
                    Debitado de Pacotes
                  </span>
                  <Package className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                </div>
                <p className="text-xl sm:text-2xl font-black text-blue-700 dark:text-blue-300 mt-1">
                  {summary.totalPackages}{" "}
                  <span className="text-xs font-bold text-muted-foreground">sessão(ões)</span>
                </p>
                <p className="text-[11px] text-muted-foreground mt-0.5 font-medium">
                  Sessões pré-pagas em pacote
                </p>
              </div>
            </div>

            {/* Resumo por Forma de Pagamento */}
            {summary.byPaymentMethod.length > 0 && (
              <div className="p-3 rounded-xl border border-border/80 bg-muted/10">
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground block mb-2">
                  Distribuição por Forma de Pagamento
                </span>
                <div className="flex flex-wrap gap-2">
                  {summary.byPaymentMethod.map((item) => (
                    <div
                      key={item.method}
                      className="px-2.5 py-1 rounded-lg border border-border bg-card flex items-center gap-2 text-xs shadow-2xs"
                    >
                      <span className="font-semibold text-foreground">{item.label}:</span>
                      <span className="font-black text-primary">{formatCurrency(item.totalAmount)}</span>
                      <span className="text-[10px] text-muted-foreground">({item.count}x)</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Barra de Filtros e Busca */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
              <div className="relative flex-1">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por paciente, telefone ou terapeuta..."
                  className="pl-8.5 pr-8 h-9 text-xs rounded-xl bg-background"
                />
                {searchQuery && (
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6 text-muted-foreground hover:text-foreground"
                  >
                    <X className="w-3.5 h-3.5" />
                  </Button>
                )}
              </div>

              {/* Filtro de Forma de Pgto */}
              <Select value={selectedMethod} onValueChange={setSelectedMethod}>
                <SelectTrigger className="h-9 w-full sm:w-[170px] text-xs rounded-xl bg-background">
                  <SelectValue placeholder="Forma de Pgto" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas as formas</SelectItem>
                  <SelectItem value="pix">PIX</SelectItem>
                  <SelectItem value="dinheiro">Dinheiro</SelectItem>
                  <SelectItem value="debito">Débito</SelectItem>
                  <SelectItem value="credito">Crédito</SelectItem>
                  <SelectItem value="package">Pacote de Sessões</SelectItem>
                </SelectContent>
              </Select>

              {/* Filtro de Profissional */}
              {availableTherapists.length > 1 && (
                <Select value={selectedTherapist} onValueChange={setSelectedTherapist}>
                  <SelectTrigger className="h-9 w-full sm:w-[170px] text-xs rounded-xl bg-background">
                    <SelectValue placeholder="Profissional" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os profissionais</SelectItem>
                    {availableTherapists.map((name) => (
                      <SelectItem key={name} value={name}>
                        {name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            </div>

            {/* Listagem / Tabela de Pacientes */}
            <div className="border border-border rounded-xl overflow-hidden bg-card shadow-2xs">
              {isLoading ? (
                <div className="p-12 flex flex-col items-center justify-center text-muted-foreground gap-3">
                  <Loader2 className="w-6 h-6 animate-spin text-primary" />
                  <p className="text-xs font-medium">Carregando sessões pagas do dia...</p>
                </div>
              ) : filteredSessions.length === 0 ? (
                <div className="p-10 text-center text-muted-foreground space-y-2">
                  <FileText className="w-8 h-8 mx-auto text-muted-foreground/50" />
                  <p className="text-sm font-bold text-foreground">Nenhuma sessão paga encontrada</p>
                  <p className="text-xs max-w-sm mx-auto">
                    {searchQuery || selectedMethod !== "all" || selectedTherapist !== "all"
                      ? "Nenhum atendimento corresponde aos filtros aplicados."
                      : "Não constam sessões com status pago registradas para esta data."}
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead>
                      <tr className="border-b border-border bg-muted/40 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">
                        <th className="py-2.5 px-3">Horário</th>
                        <th className="py-2.5 px-3">Paciente</th>
                        <th className="py-2.5 px-3">Telefone</th>
                        <th className="py-2.5 px-3">Profissional</th>
                        <th className="py-2.5 px-3">Procedimento</th>
                        <th className="py-2.5 px-3">Forma de Pagamento</th>
                        <th className="py-2.5 px-3 text-right">Valor</th>
                        <th className="py-2.5 px-3 text-center">NFS-e</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {filteredSessions.map((session) => {
                        const cleanPhone = session.patientPhone?.replace(/\D/g, "");
                        const waLink = cleanPhone
                          ? `https://wa.me/55${cleanPhone}?text=${encodeURIComponent(
                              `Olá, ${session.patientName}! Confirmamos o recebimento da sua sessão no FisioFlow.`,
                            )}`
                          : null;

                        return (
                          <tr
                            key={session.id}
                            className="hover:bg-muted/30 transition-colors group"
                          >
                            <td className="py-2.5 px-3 font-bold text-foreground whitespace-nowrap">
                              {session.time}
                            </td>
                            <td className="py-2.5 px-3 font-bold text-foreground">
                              {session.patientName}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground whitespace-nowrap">
                              {session.patientPhone ? (
                                <div className="flex items-center gap-1.5">
                                  <span>{session.patientPhone}</span>
                                  {waLink && (
                                    <a
                                      href={waLink}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="text-emerald-600 hover:text-emerald-700 p-0.5 rounded transition-colors"
                                      title="Enviar WhatsApp"
                                    >
                                      <MessageCircle className="w-3.5 h-3.5" />
                                    </a>
                                  )}
                                </div>
                              ) : (
                                "-"
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground">
                              {session.therapistName}
                            </td>
                            <td className="py-2.5 px-3 text-muted-foreground">
                              {session.type}
                            </td>
                            <td className="py-2.5 px-3 whitespace-nowrap">
                              <Badge
                                variant="outline"
                                className={`text-[10px] font-bold px-2 py-0.5 rounded-md ${getMethodBadgeVariant(
                                  session.paymentMethod,
                                )}`}
                              >
                                {session.paymentMethodLabel}
                                {session.installments && session.installments > 1 && (
                                  <span className="ml-1 opacity-80">({session.installments}x)</span>
                                )}
                              </Badge>
                            </td>
                            <td className="py-2.5 px-3 text-right font-black text-foreground whitespace-nowrap">
                              {formatCurrency(session.amount)}
                            </td>
                            <td className="py-2.5 px-3 text-center whitespace-nowrap">
                              {session.amount > 0 ? (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => handleOpenNfseDialog(session)}
                                  title={`Emitir NFS-e para ${session.patientName} (${formatCurrency(session.amount)})`}
                                  className="h-6 px-2 text-[11px] font-semibold gap-1 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 border-emerald-500/30 cursor-pointer shadow-2xs"
                                >
                                  <Receipt className="w-3 h-3 text-emerald-600" />
                                  <span>Emitir NF</span>
                                </Button>
                              ) : (
                                <span className="text-[10px] text-muted-foreground italic">Pacote</span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                    <tfoot>
                      <tr className="bg-muted/30 border-t border-border font-bold text-xs">
                        <td colSpan={7} className="py-2.5 px-3 text-right uppercase text-muted-foreground">
                          Total ({filteredSessions.length} sessões):
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(
                            filteredSessions.reduce((acc, curr) => acc + curr.amount, 0),
                          )}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Footer com Ações */}
          <DialogFooter className="p-3 sm:p-4 border-t border-border bg-muted/20 flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-between gap-2 shrink-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenChange(false)}
              className="rounded-xl font-bold text-xs"
            >
              Fechar
            </Button>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleExportPdf}
                disabled={isExportingPdf || filteredSessions.length === 0}
                className="rounded-xl font-bold text-xs gap-1.5 shadow-2xs cursor-pointer"
              >
                {isExportingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                Exportar PDF
              </Button>

              <Button
                size="sm"
                onClick={handlePrint}
                disabled={filteredSessions.length === 0}
                className="rounded-xl font-bold text-xs gap-1.5 bg-primary hover:bg-primary/90 text-primary-foreground shadow-xs cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir Relatório
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <NFSeEmissionDialog
        isOpen={isNfseDialogOpen}
        onClose={() => {
          setIsNfseDialogOpen(false);
          setSelectedSessionForNfse(null);
        }}
        onSubmit={(data) => {
          createNFSe.mutate(data, {
            onSuccess: () => {
              setIsNfseDialogOpen(false);
              setSelectedSessionForNfse(null);
            },
          });
        }}
        isSubmitting={createNFSe.isPending}
        initialPatientId={selectedSessionForNfse?.patientId}
        initialPatientName={selectedSessionForNfse?.patientName}
        initialPatientCpf={selectedSessionForNfse?.patientCpf}
        initialAmount={selectedSessionForNfse?.amount}
        initialSessionId={selectedSessionForNfse?.id}
      />
    </>
  );
};
