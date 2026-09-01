import React, { useState, useMemo } from "react";
import {
  Sparkles,
  Image as ImageIcon,
  Video,
  FileText,
  MapPin,
  Plus,
  Trash2,
  Globe,
  Phone,
  Copy,
  MessageSquare,
  Clock,
  HelpCircle,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  X,
  Bold,
  Italic,
  Strikethrough,
  Code,
  Smile,
  ShieldCheck,
  Tag,
  Layers,
  ArrowRight,
  ArrowLeft,
  Eye,
} from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Card, CardContent } from "@/components/ui/card";
import { toast } from "sonner";
import { whatsappCampaignsApi } from "@/services/whatsappCampaignsApi";
import type {
  MetaTemplateCategory,
  MetaTemplateType,
  MetaHeaderType,
  MetaButtonType,
  MetaTemplateButton,
  MetaTemplateCreatePayload,
} from "@/types/whatsappCampaigns";

interface MetaTemplateBuilderModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

const COMMON_EMOJIS = ["😊", "✨", "💙", "👇", "📅", "🏃", "👋", "✅", "🩺", "📍"];

export function MetaTemplateBuilderModal({
  open,
  onOpenChange,
  onSuccess,
}: MetaTemplateBuilderModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [loading, setLoading] = useState(false);

  // Step 1 - Configuração Geral
  const [category, setCategory] = useState<MetaTemplateCategory>("MARKETING");
  const [templateType, setTemplateType] = useState<MetaTemplateType>("STANDARD");

  // Step 2 - Edição e Conteúdo
  const [name, setName] = useState("");
  const [language, setLanguage] = useState("pt_BR");
  const [variableType, setVariableType] = useState<"NUMBER" | "NAME">("NUMBER");

  // Cabeçalho
  const [headerType, setHeaderType] = useState<MetaHeaderType>("NONE");
  const [headerText, setHeaderText] = useState("");
  const [headerMediaUrl, setHeaderMediaUrl] = useState("");
  const [headerExampleText, setHeaderExampleText] = useState("");

  // Corpo
  const [body, setBody] = useState("");
  const [bodyVariables, setBodyVariables] = useState<Record<string, string>>({});

  // Rodapé
  const [footer, setFooter] = useState("");

  // Botões
  const [buttons, setButtons] = useState<MetaTemplateButton[]>([]);

  // Período de Validade (TTL)
  const [customTtlEnabled, setCustomTtlEnabled] = useState(false);
  const [ttlHours, setTtlHours] = useState("12");

  // Extrai variáveis do corpo automaticamente (ex: {{1}}, {{2}} ou {{nome}})
  const detectedVariables = useMemo(() => {
    const matches = Array.from(body.matchAll(/{{([^}]+)}}/g));
    const unique = new Set<string>();
    for (const m of matches) {
      if (m[1]?.trim()) unique.add(m[1].trim());
    }
    return Array.from(unique);
  }, [body]);

  // Atualiza as amostras de variáveis quando novas variáveis forem detectadas
  React.useEffect(() => {
    setBodyVariables((prev) => {
      const next = { ...prev };
      for (const v of detectedVariables) {
        if (!next[v]) {
          next[v] = v === "1" ? "Rafael" : v === "2" ? "15/09/2026" : `Exemplo ${v}`;
        }
      }
      return next;
    });
  }, [detectedVariables]);

  const handleInsertVariable = () => {
    if (variableType === "NUMBER") {
      const nextNum = detectedVariables.length + 1;
      setBody((prev) => `${prev} {{${nextNum}}}`);
    } else {
      const varName = prompt("Digite o nome da variável (ex: nome, data, horario):");
      if (varName?.trim()) {
        const clean = varName.trim().replace(/[^a-zA-Z0-9_]/g, "");
        setBody((prev) => `${prev} {{${clean}}}`);
      }
    }
  };

  const handleFormatText = (symbol: string) => {
    setBody((prev) => `${prev}${symbol}texto${symbol}`);
  };

  const handleAddButton = (type: MetaButtonType) => {
    if (buttons.length >= 10) {
      toast.warning("Máximo de 10 botões permitidos pela Meta.");
      return;
    }

    const newBtn: MetaTemplateButton = {
      type,
      text:
        type === "QUICK_REPLY"
          ? "Quero agendar!"
          : type === "URL"
            ? "Acessar Site"
            : type === "PHONE_NUMBER"
              ? "Ligar para a clínica"
              : "Copiar Cupom",
      ...(type === "URL" ? { url: "https://moocafisio.com.br" } : {}),
      ...(type === "PHONE_NUMBER" ? { phone_number: "+551158749885" } : {}),
      ...(type === "COPY_CODE" ? { coupon_code: "BEMVINDO10" } : {}),
    };

    setButtons((prev) => [...prev, newBtn]);
  };

  const handleRemoveButton = (idx: number) => {
    setButtons((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleUpdateButton = (idx: number, updates: Partial<MetaTemplateButton>) => {
    setButtons((prev) =>
      prev.map((btn, i) => (i === idx ? { ...btn, ...updates } : btn)),
    );
  };

  // Interpolação para o Live Preview
  const previewBodyText = useMemo(() => {
    if (!body) return "Digite o texto do seu modelo no formulário ao lado...";
    let text = body;
    for (const [key, val] of Object.entries(bodyVariables)) {
      text = text.replaceAll(`{{${key}}}`, val || `{{${key}}}`);
    }
    return text;
  }, [body, bodyVariables]);

  const handleSubmitToMeta = async () => {
    if (!name.trim()) {
      toast.error("Por favor, informe o nome do modelo.");
      return;
    }
    if (!body.trim()) {
      toast.error("O corpo da mensagem é obrigatório.");
      return;
    }

    // Validação de exemplos de variáveis para a Meta
    const missingExamples = detectedVariables.filter(
      (v) => !bodyVariables[v] || !bodyVariables[v].trim(),
    );
    if (missingExamples.length > 0) {
      toast.error(
        `Preencha o exemplo para todas as variáveis: ${missingExamples.map((v) => `{{${v}}}`).join(", ")}`,
      );
      return;
    }

    setLoading(true);

    const payload: MetaTemplateCreatePayload = {
      name: name.trim().toLowerCase().replace(/[^a-z0-9_]/g, "_"),
      category,
      template_type: templateType,
      language,
      variable_type: variableType,
      body: body.trim(),
      bodyExample: detectedVariables.map((v) => bodyVariables[v] || "exemplo"),
      footer: footer.trim() || undefined,
      buttons: buttons.length > 0 ? buttons : undefined,
      message_send_ttl_seconds: customTtlEnabled
        ? parseInt(ttlHours, 10) * 3600
        : undefined,
    };

    if (headerType !== "NONE") {
      if (headerType === "TEXT") {
        payload.header = {
          type: "TEXT",
          text: headerText.trim(),
          exampleText: headerExampleText ? [headerExampleText] : undefined,
        };
      } else {
        payload.header = {
          type: headerType,
          exampleHandle: headerMediaUrl ? [headerMediaUrl] : undefined,
        };
      }
    }

    try {
      await whatsappCampaignsApi.createMetaTemplate(
        payload as unknown as Record<string, unknown>,
      );

      toast.success("Modelo enviado com sucesso para análise da Meta!");
      onOpenChange(false);
      onSuccess?.();
    } catch (err: unknown) {
      console.error("Erro ao criar template:", err);
      const errMsg =
        err instanceof Error
          ? err.message
          : "Falha ao enviar modelo para a Meta. Verifique as credenciais ou parâmetros.";
      toast.error(errMsg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-5xl h-[90vh] flex flex-col p-0 gap-0 overflow-hidden bg-background">
        {/* Top Header */}
        <div className="p-6 border-b flex items-center justify-between bg-muted/20">
          <div>
            <DialogTitle className="text-xl font-bold flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-blue-600" />
              Gerenciador do WhatsApp &gt; Criar Modelo
            </DialogTitle>
            <DialogDescription className="text-xs text-muted-foreground mt-1">
              Crie modelos de mensagens aprovados pela Meta com mídia, variáveis e botões interativos
            </DialogDescription>
          </div>

          {/* Stepper indicator */}
          <div className="flex items-center gap-3 text-xs">
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full font-medium ${
                step === 1
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              <span>1</span>
              <span>Configurar modelo</span>
            </div>
            <span className="text-muted-foreground">&gt;</span>
            <div
              className={`flex items-center gap-1.5 px-3 py-1 rounded-full font-medium ${
                step === 2
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-muted-foreground"
              }`}
            >
              <span>2</span>
              <span>Editar conteúdo</span>
            </div>
          </div>
        </div>

        {/* Modal Main Body: 2 Columns */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Column: Form Fields */}
          <div className="w-3/5 p-6 overflow-y-auto space-y-6 border-r">
            {step === 1 ? (
              /* ================= STEP 1: CONFIGURAÇÃO DO MODELO ================= */
              <div className="space-y-6">
                <div>
                  <h3 className="text-base font-semibold text-foreground">
                    Configurar seu modelo
                  </h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Escolha a categoria que melhor descreve seu modelo de mensagem e selecione o tipo.
                  </p>
                </div>

                {/* Categorias Tabs */}
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-muted-foreground">
                    Categoria da Mensagem
                  </Label>
                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={() => setCategory("MARKETING")}
                      className={`p-3 rounded-lg border text-left flex flex-col gap-1 transition-all ${
                        category === "MARKETING"
                          ? "border-blue-600 bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 ring-1 ring-blue-600"
                          : "border-border hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold text-sm">
                        <Tag className="w-4 h-4" /> Marketing
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        Promoções, reativações e novidades
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCategory("UTILITY")}
                      className={`p-3 rounded-lg border text-left flex flex-col gap-1 transition-all ${
                        category === "UTILITY"
                          ? "border-blue-600 bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 ring-1 ring-blue-600"
                          : "border-border hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold text-sm">
                        <Layers className="w-4 h-4" /> Utilidade
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        Confirmações de sessões e lembretes
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCategory("AUTHENTICATION")}
                      className={`p-3 rounded-lg border text-left flex flex-col gap-1 transition-all ${
                        category === "AUTHENTICATION"
                          ? "border-blue-600 bg-blue-50/50 dark:bg-blue-950/30 text-blue-700 dark:text-blue-300 ring-1 ring-blue-600"
                          : "border-border hover:bg-muted/40"
                      }`}
                    >
                      <div className="flex items-center gap-2 font-semibold text-sm">
                        <ShieldCheck className="w-4 h-4" /> Autenticação
                      </div>
                      <span className="text-[11px] text-muted-foreground">
                        Códigos OTP de verificação
                      </span>
                    </button>
                  </div>
                </div>

                {/* Tipo de Modelo Cards */}
                <div className="space-y-2">
                  <Label className="text-xs font-bold uppercase text-muted-foreground">
                    Tipo de Modelo
                  </Label>
                  <div className="space-y-2">
                    {[
                      {
                        id: "STANDARD",
                        title: "Padrão",
                        desc: "Envie mensagens com mídia e botões personalizados para engajar seus clientes.",
                      },
                      {
                        id: "CATALOG",
                        title: "Catálogo",
                        desc: "Envie mensagens para aumentar conversões conectando seu catálogo de serviços/produtos.",
                      },
                      {
                        id: "FLOWS",
                        title: "Flows",
                        desc: "Envie um formulário nativo para coletar interesses e agendamentos diretos.",
                      },
                      {
                        id: "ORDER_DETAILS",
                        title: "Detalhes do pedido",
                        desc: "Envie cobranças e links de pagamento PIX/Cartão.",
                      },
                      {
                        id: "CALL_PERMISSIONS",
                        title: "Solicitação de permissões para ligação",
                        desc: "Pergunte aos clientes se você pode ligar para eles no WhatsApp.",
                      },
                    ].map((item) => (
                      <label
                        key={item.id}
                        onClick={() => setTemplateType(item.id as MetaTemplateType)}
                        className={`flex items-start gap-3 p-3 rounded-lg border cursor-pointer transition-all ${
                          templateType === item.id
                            ? "border-blue-600 bg-blue-50/30 dark:bg-blue-950/20 ring-1 ring-blue-600"
                            : "border-border hover:bg-muted/30"
                        }`}
                      >
                        <input
                          type="radio"
                          name="template_type"
                          checked={templateType === item.id}
                          onChange={() => setTemplateType(item.id as MetaTemplateType)}
                          className="mt-1 text-blue-600"
                        />
                        <div className="space-y-0.5">
                          <div className="font-medium text-sm text-foreground">
                            {item.title}
                          </div>
                          <div className="text-xs text-muted-foreground">{item.desc}</div>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* ================= STEP 2: CONTEÚDO E EDIÇÃO ================= */
              <div className="space-y-6">
                {/* Nome e Idioma */}
                <div className="space-y-3 pb-4 border-b">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">
                        Dê um nome ao seu modelo *
                      </Label>
                      <Input
                        placeholder="ex: juventus_reativacao_recovery"
                        value={name}
                        onChange={(e) =>
                          setName(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, "_"))
                        }
                        maxLength={512}
                        className="font-mono text-xs"
                      />
                      <span className="text-[10px] text-muted-foreground">
                        {name.length}/512 • Letras minúsculas e underscores
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Selecione o idioma *</Label>
                      <Select value={language} onValueChange={setLanguage}>
                        <SelectTrigger className="text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="pt_BR">Português (BR) - pt_BR</SelectItem>
                          <SelectItem value="en_US">English (US) - en_US</SelectItem>
                          <SelectItem value="es">Español - es</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 pt-1">
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1">
                        <Label className="text-xs font-semibold">Tipo de variável</Label>
                        <HelpCircle className="w-3.5 h-3.5 text-muted-foreground" />
                      </div>
                      <Select
                        value={variableType}
                        onValueChange={(v) => setVariableType(v as "NUMBER" | "NAME")}
                      >
                        <SelectTrigger className="text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NUMBER">Número &#123;&#123;1&#125;&#125;</SelectItem>
                          <SelectItem value="NAME">Nome &#123;&#123;nome&#125;&#125;</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs font-semibold">Amostra de mídia (Cabeçalho)</Label>
                      <Select
                        value={headerType}
                        onValueChange={(v) => setHeaderType(v as MetaHeaderType)}
                      >
                        <SelectTrigger className="text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="NONE">Nenhum</SelectItem>
                          <SelectItem value="TEXT">Texto</SelectItem>
                          <SelectItem value="IMAGE">Imagem (JPG, PNG)</SelectItem>
                          <SelectItem value="VIDEO">Vídeo (MP4)</SelectItem>
                          <SelectItem value="DOCUMENT">Documento (PDF)</SelectItem>
                          <SelectItem value="LOCATION">Localização</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </div>

                {/* Cabeçalho Details se configurado */}
                {headerType !== "NONE" && (
                  <div className="p-3.5 rounded-lg border bg-muted/20 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold flex items-center gap-1.5">
                        {headerType === "TEXT" && <FileText className="w-4 h-4 text-blue-600" />}
                        {headerType === "IMAGE" && <ImageIcon className="w-4 h-4 text-green-600" />}
                        {headerType === "VIDEO" && <Video className="w-4 h-4 text-purple-600" />}
                        {headerType === "DOCUMENT" && <FileText className="w-4 h-4 text-orange-600" />}
                        {headerType === "LOCATION" && <MapPin className="w-4 h-4 text-red-600" />}
                        Configuração do Cabeçalho ({headerType})
                      </span>
                    </div>

                    {headerType === "TEXT" ? (
                      <div className="space-y-2">
                        <Input
                          placeholder="Adicione uma pequena linha de texto ao cabeçalho (máx 60 caracteres)"
                          value={headerText}
                          onChange={(e) => setHeaderText(e.target.value)}
                          maxLength={60}
                          className="text-xs"
                        />
                        <div className="flex justify-between items-center text-[10px] text-muted-foreground">
                          <span>{headerText.length}/60 caracteres</span>
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <Label className="text-xs">URL ou ID de Mídia de Exemplo (Opcional)</Label>
                        <Input
                          placeholder={`Link público ou ID para teste (ex: https://.../preview.${headerType === "VIDEO" ? "mp4" : "jpg"})`}
                          value={headerMediaUrl}
                          onChange={(e) => setHeaderMediaUrl(e.target.value)}
                          className="text-xs font-mono"
                        />
                        <span className="text-[10px] text-muted-foreground">
                          A Meta exige uma amostra do arquivo para aprovar o modelo.
                        </span>
                      </div>
                    )}
                  </div>
                )}

                {/* Corpo da Mensagem (Rich Text Editor) */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-bold uppercase text-muted-foreground">
                      Corpo da Mensagem *
                    </Label>
                    <span className="text-[11px] text-muted-foreground">
                      {body.length}/1024 caracteres
                    </span>
                  </div>

                  {/* Formatting Toolbar */}
                  <div className="flex items-center gap-1 p-1.5 bg-muted/40 border rounded-t-md border-b-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() => handleFormatText("*")}
                      title="Negrito (*texto*)"
                    >
                      <Bold className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() => handleFormatText("_")}
                      title="Itálico (_texto_)"
                    >
                      <Italic className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() => handleFormatText("~")}
                      title="Tachado (~texto~)"
                    >
                      <Strikethrough className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="h-7 w-7 p-0"
                      onClick={() => handleFormatText("```")}
                      title="Código (```texto```)"
                    >
                      <Code className="w-3.5 h-3.5" />
                    </Button>

                    <div className="h-4 w-px bg-border mx-1" />

                    {/* Emoji Quick Picker */}
                    <div className="flex items-center gap-0.5">
                      {COMMON_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => setBody((prev) => `${prev}${emoji}`)}
                          className="h-6 w-6 text-xs hover:bg-muted rounded flex items-center justify-center transition-colors"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>

                    <div className="flex-1" />

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-7 text-xs gap-1 text-blue-600 border-blue-200 hover:bg-blue-50"
                      onClick={handleInsertVariable}
                    >
                      <Plus className="w-3 h-3" /> Adicionar variável
                    </Button>
                  </div>

                  <Textarea
                    placeholder="Oi, {{1}}! Tudo bem? Aqui é a Amanda da Activity Fisioterapia..."
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    rows={6}
                    maxLength={1024}
                    className="rounded-t-none text-xs leading-relaxed resize-y font-sans"
                  />

                  {/* Amostras de Variáveis Detectadas */}
                  {detectedVariables.length > 0 && (
                    <div className="p-3 rounded-lg border bg-blue-50/40 dark:bg-blue-950/20 space-y-2 mt-2">
                      <div className="flex items-center gap-1.5 text-xs font-semibold text-blue-900 dark:text-blue-200">
                        <Sparkles className="w-3.5 h-3.5 text-blue-600" />
                        Amostras de conteúdo para aprovação da Meta
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        Preencha valores de exemplo realistas para cada variável abaixo:
                      </p>
                      <div className="grid grid-cols-2 gap-2 pt-1">
                        {detectedVariables.map((v) => (
                          <div key={v} className="flex items-center gap-2">
                            <Badge variant="outline" className="font-mono text-[10px] shrink-0">
                              {`{{${v}}}`}
                            </Badge>
                            <Input
                              value={bodyVariables[v] || ""}
                              onChange={(e) =>
                                setBodyVariables((prev) => ({ ...prev, [v]: e.target.value }))
                              }
                              placeholder={`Exemplo para {{${v}}}`}
                              className="h-7 text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Rodapé (Opcional) */}
                <div className="space-y-1.5">
                  <Label className="text-xs font-bold uppercase text-muted-foreground">
                    Rodapé (Opcional)
                  </Label>
                  <Input
                    placeholder="Adicione uma pequena linha de texto à parte inferior (máx 60 caracteres)"
                    value={footer}
                    onChange={(e) => setFooter(e.target.value)}
                    maxLength={60}
                    className="text-xs"
                  />
                  <span className="text-[10px] text-muted-foreground">
                    {footer.length}/60 caracteres
                  </span>
                </div>

                {/* Botões (Opcional) */}
                <div className="space-y-3 pt-2">
                  <div className="flex items-center justify-between">
                    <div>
                      <Label className="text-xs font-bold uppercase text-muted-foreground">
                        Botões de Ação (Opcional - máx 10)
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Permita que os clientes respondam à sua mensagem ou realizem uma ação.
                      </p>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={() => handleAddButton("QUICK_REPLY")}
                      >
                        <MessageSquare className="w-3 h-3 text-blue-600" /> Resposta Rápida
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={() => handleAddButton("URL")}
                      >
                        <Globe className="w-3 h-3 text-emerald-600" /> Site
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs gap-1"
                        onClick={() => handleAddButton("PHONE_NUMBER")}
                      >
                        <Phone className="w-3 h-3 text-amber-600" /> Telefone
                      </Button>
                    </div>
                  </div>

                  {buttons.map((btn, idx) => (
                    <div
                      key={idx}
                      className="p-3 rounded-lg border bg-muted/20 space-y-2 relative group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge variant="secondary" className="text-[10px]">
                            {btn.type === "QUICK_REPLY"
                              ? "Resposta Rápida"
                              : btn.type === "URL"
                                ? "Link Web"
                                : btn.type === "PHONE_NUMBER"
                                  ? "Ligação"
                                  : "Cupom"}
                          </Badge>
                          <Input
                            value={btn.text}
                            onChange={(e) =>
                              handleUpdateButton(idx, { text: e.target.value })
                            }
                            placeholder="Texto do botão (ex: Quero agendar!)"
                            maxLength={25}
                            className="h-7 text-xs font-medium w-48"
                          />
                        </div>

                        {btn.type === "URL" && (
                          <Input
                            value={btn.url || ""}
                            onChange={(e) =>
                              handleUpdateButton(idx, { url: e.target.value })
                            }
                            placeholder="https://moocafisio.com.br"
                            className="h-7 text-xs flex-1 font-mono"
                          />
                        )}

                        {btn.type === "PHONE_NUMBER" && (
                          <Input
                            value={btn.phone_number || ""}
                            onChange={(e) =>
                              handleUpdateButton(idx, { phone_number: e.target.value })
                            }
                            placeholder="+55 11 5874-9885"
                            className="h-7 text-xs flex-1 font-mono"
                          />
                        )}

                        {btn.type === "COPY_CODE" && (
                          <Input
                            value={btn.coupon_code || ""}
                            onChange={(e) =>
                              handleUpdateButton(idx, { coupon_code: e.target.value })
                            }
                            placeholder="CÓDIGO10"
                            className="h-7 text-xs flex-1 font-mono uppercase"
                          />
                        )}

                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          className="h-7 w-7 p-0 text-destructive hover:bg-destructive/10"
                          onClick={() => handleRemoveButton(idx)}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Período de Validade (TTL) */}
                <div className="pt-3 border-t space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="space-y-0.5">
                      <Label className="text-xs font-semibold">
                        Período de validade da mensagem
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Defina um período limite para entrega da mensagem antes que ela expire.
                      </p>
                    </div>
                    <Switch
                      checked={customTtlEnabled}
                      onCheckedChange={setCustomTtlEnabled}
                    />
                  </div>

                  {customTtlEnabled && (
                    <div className="flex items-center gap-2 pl-2">
                      <span className="text-xs text-muted-foreground">Expirar após:</span>
                      <Select value={ttlHours} onValueChange={setTtlHours}>
                        <SelectTrigger className="w-36 h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="6">6 horas</SelectItem>
                          <SelectItem value="12">12 horas (Padrão)</SelectItem>
                          <SelectItem value="24">24 horas (1 dia)</SelectItem>
                          <SelectItem value="48">48 horas (2 dias)</SelectItem>
                          <SelectItem value="72">72 horas (3 dias)</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: WhatsApp Live Preview */}
          <div className="w-2/5 p-6 bg-muted/10 flex flex-col items-center justify-start overflow-y-auto">
            <div className="w-full max-w-sm space-y-3">
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-primary" /> Prévia do Modelo WhatsApp
                </span>
                <Badge variant="outline" className="text-[10px] uppercase font-mono">
                  {category}
                </Badge>
              </div>

              {/* WhatsApp Mock Window */}
              <div className="rounded-2xl border shadow-sm overflow-hidden bg-[#e5ddd5] dark:bg-[#111b21] flex flex-col min-h-[460px]">
                {/* Chat Top Header */}
                <div className="bg-[#075e54] dark:bg-[#202c33] text-white p-3 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-emerald-700 flex items-center justify-center text-xs font-bold text-white uppercase">
                    AF
                  </div>
                  <div>
                    <div className="text-xs font-bold leading-tight">Activity Fisioterapia</div>
                    <div className="text-[10px] opacity-80 leading-tight">Conta comercial oficial</div>
                  </div>
                </div>

                {/* Message Bubble Container */}
                <div className="p-3.5 flex-1 flex flex-col justify-start">
                  <div className="bg-white dark:bg-[#1f2c34] text-foreground rounded-2xl rounded-tl-none p-3 shadow-sm space-y-2.5 max-w-[92%]">
                    {/* Header preview */}
                    {headerType !== "NONE" && (
                      <div className="overflow-hidden rounded-lg">
                        {headerType === "TEXT" && headerText && (
                          <div className="font-bold text-xs text-foreground pb-1">
                            {headerText}
                          </div>
                        )}
                        {headerType === "IMAGE" && (
                          <div className="bg-muted aspect-video rounded-lg flex items-center justify-center text-muted-foreground text-xs gap-2 border">
                            <ImageIcon className="w-6 h-6 text-emerald-600" />
                            <span>Imagem Anexada</span>
                          </div>
                        )}
                        {headerType === "VIDEO" && (
                          <div className="bg-muted aspect-video rounded-lg flex flex-col items-center justify-center text-muted-foreground text-xs gap-1.5 border relative">
                            <div className="w-10 h-10 rounded-full bg-purple-600/90 text-white flex items-center justify-center">
                              <Video className="w-5 h-5 ml-0.5" />
                            </div>
                            <span className="text-[11px] font-medium">Vídeo Exemplo (1:05)</span>
                          </div>
                        )}
                        {headerType === "DOCUMENT" && (
                          <div className="p-2.5 bg-muted rounded-lg flex items-center gap-2.5 border">
                            <FileText className="w-5 h-5 text-orange-600" />
                            <div className="text-xs">
                              <div className="font-semibold">documento_anexo.pdf</div>
                              <div className="text-[10px] text-muted-foreground">PDF • 1.2 MB</div>
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Body Text */}
                    <div className="text-xs leading-relaxed whitespace-pre-wrap">
                      {previewBodyText}
                    </div>

                    {/* Footer & Timestamp */}
                    <div className="flex items-center justify-between pt-1 text-[10px] text-muted-foreground">
                      {footer ? <span>{footer}</span> : <span />}
                      <span>11:20</span>
                    </div>

                    {/* Buttons inside bubble */}
                    {buttons.length > 0 && (
                      <div className="pt-2 border-t space-y-1.5 -mx-1 -mb-1">
                        {buttons.map((btn, idx) => (
                          <button
                            key={idx}
                            type="button"
                            className="w-full py-2 px-3 rounded-lg bg-muted/40 hover:bg-muted/70 text-blue-600 dark:text-blue-400 font-semibold text-xs flex items-center justify-center gap-1.5 transition-colors border border-border/40"
                          >
                            {btn.type === "QUICK_REPLY" && <MessageSquare className="w-3.5 h-3.5" />}
                            {btn.type === "URL" && <Globe className="w-3.5 h-3.5" />}
                            {btn.type === "PHONE_NUMBER" && <Phone className="w-3.5 h-3.5" />}
                            {btn.type === "COPY_CODE" && <Copy className="w-3.5 h-3.5" />}
                            {btn.text || "Botão"}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="p-4 border-t bg-muted/20 flex items-center justify-between">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Descartar
          </Button>

          <div className="flex items-center gap-2">
            {step === 2 && (
              <Button variant="outline" onClick={() => setStep(1)}>
                <ArrowLeft className="w-4 h-4 mr-1" /> Voltar
              </Button>
            )}

            {step === 1 ? (
              <Button onClick={() => setStep(2)}>
                Avançar <ArrowRight className="w-4 h-4 ml-1" />
              </Button>
            ) : (
              <Button
                onClick={handleSubmitToMeta}
                disabled={loading || !name || !body}
                className="bg-blue-600 hover:bg-blue-700 text-white"
              >
                {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                Enviar para análise na Meta
              </Button>
            )}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
