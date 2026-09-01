import React, { useState, useMemo } from "react";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Send,
  Plus,
  Trash2,
  Edit2,
  Check,
  X,
  Search,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Play,
} from "lucide-react";
import { toast } from "sonner";
import { whatsappCampaignsApi } from "@/services/whatsappCampaignsApi";
import type { WhatsAppTemplate } from "@/types/whatsappCampaigns";

export interface RecipientItem {
  phone_e164: string;
  variables: Record<string, unknown>;
  patient_id?: string;
  status?: "pending" | "sending" | "sent" | "failed";
  errorMessage?: string;
}

interface RecipientPreviewTableProps {
  recipients: RecipientItem[];
  template?: WhatsAppTemplate;
  onUpdateRecipients?: (recipients: RecipientItem[]) => void;
  onSendSingleSuccess?: (phone: string) => void;
}

export function RecipientPreviewTable({
  recipients,
  template,
  onUpdateRecipients,
  onSendSingleSuccess,
}: RecipientPreviewTableProps) {
  const [search, setSearch] = useState("");
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editPhone, setEditPhone] = useState("");
  const [editName, setEditName] = useState("");
  const [editVars, setEditVars] = useState<Record<string, string>>({});

  // Form para adicionar novo destinatário manualmente
  const [showAddForm, setShowAddForm] = useState(false);
  const [newPhone, setNewPhone] = useState("");
  const [newName, setNewName] = useState("");
  const [newVars, setNewVars] = useState<Record<string, string>>({});

  // Estado de envio unitário
  const [sendingPhones, setSendingPhones] = useState<Record<string, boolean>>({});

  // Estado de envio em massa
  const [isBulkSending, setIsBulkSending] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ sent: 0, failed: 0, total: 0 });

  const normalizePhone = (raw: string): string => {
    const digits = raw.replace(/\D/g, "");
    if (digits.length >= 12 && digits.startsWith("55")) return "+" + digits;
    if (digits.length >= 10) return "+55" + digits;
    if (digits.length === 9) return "+5511" + digits;
    return "+" + digits;
  };

  const templateVarKeys = useMemo(() => {
    if (!template?.content) return ["1"];
    const matches = Array.from(template.content.matchAll(/\{\{([^}]+)\}\}/g));
    const unique = new Set<string>();
    for (const m of matches) {
      if (m[1]?.trim()) unique.add(m[1].trim());
    }
    return Array.from(unique);
  }, [template]);

  const filteredRecipients = useMemo(() => {
    if (!search.trim()) return recipients;
    const q = search.toLowerCase();
    return recipients.filter((r) => {
      const phoneMatch = r.phone_e164.toLowerCase().includes(q);
      const name = String(r.variables.name || r.variables["1"] || "").toLowerCase();
      return phoneMatch || name.includes(q);
    });
  }, [recipients, search]);

  const handleAddManual = () => {
    if (!newPhone.trim()) {
      toast.error("Informe o telefone do contato.");
      return;
    }

    const normalized = normalizePhone(newPhone);
    const vars: Record<string, unknown> = {
      name: newName.trim() || undefined,
      ...newVars,
    };
    if (newName.trim()) {
      vars["1"] = newName.trim();
    }

    const newItem: RecipientItem = {
      phone_e164: normalized,
      variables: vars,
      status: "pending",
    };

    onUpdateRecipients?.([newItem, ...recipients]);
    setNewPhone("");
    setNewName("");
    setNewVars({});
    setShowAddForm(false);
    toast.success("Destinatário adicionado!");
  };

  const handleRemove = (phone: string) => {
    onUpdateRecipients?.(recipients.filter((r) => r.phone_e164 !== phone));
    toast.info("Destinatário removido.");
  };

  const startEdit = (r: RecipientItem, idx: number) => {
    setEditingIndex(idx);
    setEditPhone(r.phone_e164);
    setEditName(String(r.variables.name || r.variables["1"] || ""));
    const v: Record<string, string> = {};
    for (const k of templateVarKeys) {
      v[k] = String(r.variables[k] ?? "");
    }
    setEditVars(v);
  };

  const saveEdit = (idx: number) => {
    const updated = [...recipients];
    const target = updated[idx];
    if (!target) return;

    target.phone_e164 = normalizePhone(editPhone);
    target.variables = {
      ...target.variables,
      name: editName.trim() || undefined,
      ...editVars,
    };
    if (editName.trim()) {
      target.variables["1"] = editName.trim();
    }

    onUpdateRecipients?.(updated);
    setEditingIndex(null);
    toast.success("Contato atualizado.");
  };

  const handleSendSingle = async (r: RecipientItem) => {
    if (!template?.template_key) {
      toast.error("Selecione um template antes de enviar.");
      return;
    }

    setSendingPhones((prev) => ({ ...prev, [r.phone_e164]: true }));

    // Atualiza status local para 'sending'
    const updatedList = recipients.map((item) =>
      item.phone_e164 === r.phone_e164 ? { ...item, status: "sending" as const } : item,
    );
    onUpdateRecipients?.(updatedList);

    try {
      // Monta as variáveis na ordem
      const varValues = templateVarKeys.map((k) => {
        const val = r.variables[k] ?? (k === "1" ? r.variables.name : "");
        return String(val ?? "");
      });

      const recipientName = String(r.variables.name || r.variables["1"] || "");
      const res = await whatsappCampaignsApi.sendSingle({
        phone: r.phone_e164,
        template_name: template.template_key,
        language: template.language || "pt_BR",
        variables: varValues,
        name: recipientName || undefined,
        template_text: template.content,
        buttons: (template as any).buttons || (template.template_key === "juventus_reativacao_recovery" ? [{ type: "quick_reply", title: "Quero agendar!" }] : undefined),
        header_media_id: (template as any).header_media_id || (template.template_key === "juventus_reativacao_recovery" ? "1090086773872406" : undefined),
        header_type: (template as any).header_type || (template.template_key === "juventus_reativacao_recovery" ? "video" : undefined),
        header_media_url: (template as any).header_media_url || (template.template_key === "juventus_reativacao_recovery" ? "https://media.moocafisio.com.br/recovery.mp4" : undefined),
      });

      const successList = recipients.map((item) =>
        item.phone_e164 === r.phone_e164
          ? { ...item, status: "sent" as const, errorMessage: undefined }
          : item,
      );
      onUpdateRecipients?.(successList);
      onSendSingleSuccess?.(r.phone_e164);
      toast.success(`Mensagem enviada com sucesso para ${r.phone_e164}!`);
    } catch (err: unknown) {
      const errMsg = err instanceof Error ? err.message : "Erro ao enviar";
      const failedList = recipients.map((item) =>
        item.phone_e164 === r.phone_e164
          ? { ...item, status: "failed" as const, errorMessage: errMsg }
          : item,
      );
      onUpdateRecipients?.(failedList);
      toast.error(`Falha no envio para ${r.phone_e164}: ${errMsg}`);
    } finally {
      setSendingPhones((prev) => ({ ...prev, [r.phone_e164]: false }));
    }
  };

  const handleSendAll = async () => {
    if (!template?.template_key) {
      toast.error("Selecione um template antes de enviar para todos.");
      return;
    }

    const pending = recipients.filter((r) => r.status !== "sent");
    if (pending.length === 0) {
      toast.info("Todos os destinatários já receberam a mensagem.");
      return;
    }

    if (!confirm(`Deseja enviar o modelo "${template.name}" para ${pending.length} contatos agora?`)) {
      return;
    }

    setIsBulkSending(true);
    let sentCount = 0;
    let failedCount = 0;

    setBulkProgress({ sent: 0, failed: 0, total: pending.length });

    for (let i = 0; i < pending.length; i++) {
      const r = pending[i];
      try {
        const varValues = templateVarKeys.map((k) => {
          const val = r.variables[k] ?? (k === "1" ? r.variables.name : "");
          return String(val ?? "");
        });

        const recipientName = String(r.variables.name || r.variables["1"] || "");
        await whatsappCampaignsApi.sendSingle({
          phone: r.phone_e164,
          template_name: template.template_key,
          language: template.language || "pt_BR",
          variables: varValues,
          name: recipientName || undefined,
          template_text: template.content,
          buttons: (template as any).buttons || (template.template_key === "juventus_reativacao_recovery" ? [{ type: "quick_reply", title: "Quero agendar!" }] : undefined),
          header_media_id: (template as any).header_media_id || (template.template_key === "juventus_reativacao_recovery" ? "1090086773872406" : undefined),
          header_type: (template as any).header_type || (template.template_key === "juventus_reativacao_recovery" ? "video" : undefined),
          header_media_url: (template as any).header_media_url || (template.template_key === "juventus_reativacao_recovery" ? "https://media.moocafisio.com.br/recovery.mp4" : undefined),
        });

        sentCount++;
        r.status = "sent";
      } catch (err: unknown) {
        failedCount++;
        r.status = "failed";
        r.errorMessage = err instanceof Error ? err.message : "Erro no disparo";
      }

      setBulkProgress({ sent: sentCount, failed: failedCount, total: pending.length });
      onUpdateRecipients?.([...recipients]);

      // Delay de 250ms entre mensagens
      await new Promise((res) => setTimeout(res, 250));
    }

    setIsBulkSending(false);
    toast.success(`Envio concluído: ${sentCount} enviados, ${failedCount} falhas.`);
  };

  return (
    <div className="space-y-4">
      {/* Top Action Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-muted/20 p-3 rounded-lg border">
        <div className="flex items-center gap-2 flex-1 w-full sm:w-auto">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 absolute left-2.5 top-2.5 text-muted-foreground" />
            <Input
              placeholder="Buscar por telefone ou nome..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 h-9 text-xs"
            />
          </div>
          <Badge variant="secondary" className="text-xs">
            {recipients.length} destinatários
          </Badge>
        </div>

        <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowAddForm((v) => !v)}
            className="text-xs gap-1"
          >
            <Plus className="w-3.5 h-3.5" /> Adicionar Manualmente
          </Button>

          <Button
            size="sm"
            onClick={handleSendAll}
            disabled={isBulkSending || recipients.length === 0}
            className="text-xs gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white"
          >
            {isBulkSending ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Disparando ({bulkProgress.sent + bulkProgress.failed}/{bulkProgress.total})
              </>
            ) : (
              <>
                <Send className="w-3.5 h-3.5" /> Enviar para Todos ({recipients.length})
              </>
            )}
          </Button>
        </div>
      </div>

      {/* Form de Adicionar Destinatário Rápido */}
      {showAddForm && (
        <div className="p-4 rounded-lg border bg-card shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-primary" /> Adicionar Novo Contato à Lista
            </span>
            <Button
              variant="ghost"
              size="sm"
              className="h-6 w-6 p-0"
              onClick={() => setShowAddForm(false)}
            >
              <X className="w-3.5 h-3.5" />
            </Button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="space-y-1">
              <Label className="text-[11px]">Telefone (WhatsApp) *</Label>
              <Input
                placeholder="11993524642"
                value={newPhone}
                onChange={(e) => setNewPhone(e.target.value)}
                className="h-8 text-xs font-mono"
              />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Nome do Paciente</Label>
              <Input
                placeholder="ex: Rafael"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                className="h-8 text-xs"
              />
            </div>
            {templateVarKeys.map((k) => {
              if (k === "1") return null;
              return (
                <div key={k} className="space-y-1">
                  <Label className="text-[11px]">Variável &#123;&#123;{k}&#125;&#125;</Label>
                  <Input
                    placeholder={`Valor para {{${k}}}`}
                    value={newVars[k] || ""}
                    onChange={(e) =>
                      setNewVars((prev) => ({ ...prev, [k]: e.target.value }))
                    }
                    className="h-8 text-xs"
                  />
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAddForm(false)}
              className="h-7 text-xs"
            >
              Cancelar
            </Button>
            <Button
              size="sm"
              onClick={handleAddManual}
              disabled={!newPhone.trim()}
              className="h-7 text-xs"
            >
              Confirmar e Adicionar
            </Button>
          </div>
        </div>
      )}

      {/* Interactive Table */}
      <div className="border rounded-lg overflow-hidden bg-card">
        <Table>
          <TableHeader className="bg-muted/40">
            <TableRow>
              <TableHead className="w-12 text-center text-xs">#</TableHead>
              <TableHead className="text-xs font-semibold">Telefone</TableHead>
              <TableHead className="text-xs font-semibold">Nome / Variáveis</TableHead>
              <TableHead className="text-xs font-semibold">Status de Envio</TableHead>
              <TableHead className="text-right text-xs font-semibold">Ação</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filteredRecipients.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="text-center py-8 text-xs text-muted-foreground">
                  Nenhum destinatário encontrado. Carregue um CSV ou adicione manualmente acima.
                </TableCell>
              </TableRow>
            ) : (
              filteredRecipients.map((r, idx) => {
                const isEditing = editingIndex === idx;
                const isSending = sendingPhones[r.phone_e164] || r.status === "sending";
                const name = String(r.variables.name || r.variables["1"] || "—");

                return (
                  <TableRow key={r.phone_e164 + idx} className="hover:bg-muted/30">
                    <TableCell className="text-center text-xs text-muted-foreground font-mono">
                      {idx + 1}
                    </TableCell>

                    {/* Telefone */}
                    <TableCell className="font-mono text-xs font-medium">
                      {isEditing ? (
                        <Input
                          value={editPhone}
                          onChange={(e) => setEditPhone(e.target.value)}
                          className="h-7 text-xs font-mono"
                        />
                      ) : (
                        r.phone_e164
                      )}
                    </TableCell>

                    {/* Nome & Variáveis */}
                    <TableCell className="text-xs">
                      {isEditing ? (
                        <div className="flex gap-2">
                          <Input
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            placeholder="Nome"
                            className="h-7 text-xs"
                          />
                        </div>
                      ) : (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-medium">{name}</span>
                          {Object.entries(r.variables).map(([k, v]) => {
                            if (k === "name" || k === "1") return null;
                            return (
                              <Badge
                                key={k}
                                variant="outline"
                                className="text-[10px] py-0 px-1 font-mono text-muted-foreground"
                              >
                                &#123;&#123;{k}&#125;&#125;: {String(v)}
                              </Badge>
                            );
                          })}
                        </div>
                      )}
                    </TableCell>

                    {/* Status de Envio */}
                    <TableCell className="text-xs">
                      {r.status === "sent" ? (
                        <Badge className="bg-green-100 text-green-700 hover:bg-green-100 border-green-200 gap-1 text-[11px]">
                          <CheckCircle2 className="w-3 h-3" /> Enviado
                        </Badge>
                      ) : r.status === "failed" ? (
                        <Badge variant="destructive" className="gap-1 text-[11px]" title={r.errorMessage}>
                          <AlertCircle className="w-3 h-3" /> Falha
                        </Badge>
                      ) : isSending ? (
                        <Badge className="bg-blue-100 text-blue-700 hover:bg-blue-100 border-blue-200 gap-1 text-[11px] animate-pulse">
                          <Loader2 className="w-3 h-3 animate-spin" /> Enviando...
                        </Badge>
                      ) : (
                        <Badge variant="secondary" className="gap-1 text-[11px] text-muted-foreground">
                          <Clock className="w-3 h-3" /> Pendente
                        </Badge>
                      )}
                    </TableCell>

                    {/* Ações */}
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-1">
                        {isEditing ? (
                          <>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-emerald-600"
                              onClick={() => saveEdit(idx)}
                            >
                              <Check className="w-3.5 h-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 px-2 text-muted-foreground"
                              onClick={() => setEditingIndex(null)}
                            >
                              <X className="w-3.5 h-3.5" />
                            </Button>
                          </>
                        ) : (
                          <>
                            {/* Botão Enviar Individual */}
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleSendSingle(r)}
                              disabled={isSending || isBulkSending}
                              className="h-7 text-xs px-2.5 gap-1 text-blue-600 hover:bg-blue-50 border-blue-200"
                              title="Disparar mensagem para este número agora"
                            >
                              {isSending ? (
                                <Loader2 className="w-3 h-3 animate-spin" />
                              ) : (
                                <Send className="w-3 h-3" />
                              )}
                              Enviar
                            </Button>

                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0 text-muted-foreground hover:text-foreground"
                              onClick={() => startEdit(r, idx)}
                            >
                              <Edit2 className="w-3 h-3" />
                            </Button>

                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                              onClick={() => handleRemove(r.phone_e164)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })
            )}
          </TableBody>
        </Table>
      </div>
    </div>
  );
}
