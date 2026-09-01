import React, { useState } from "react";
import { useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import {
  Save,
  X,
  Loader2,
  Plus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { articlesApi, articleHelpers } from "@/features/wiki/services/articlesApi";
import type { Article, ArticleKind, ArticleMetadata, ProtocolMetadata, ProtocolPhase, PresentationMetadata } from "@/features/wiki/types/articles";

interface ArticleEditorProps {
  initialData?: Partial<Article>;
  onSave: (data: Partial<Article>) => void;
  onCancel: () => void;
  isSaving?: boolean;
  kind?: ArticleKind;
}

function getDefaultMetadata(kind: ArticleKind): ArticleMetadata {
  switch (kind) {
    case "protocol":
      return {
        condition: "",
        phases: [],
        weeks_total: 0,
        objectives: "",
        contraindications: "",
        evidence_level: "Consensus",
        protocol_type: "rehabilitation",
      } as ProtocolMetadata;
    case "presentation":
      return {
        slides_count: 0,
        format: "mdx",
        speaker_notes: "",
        event: "",
        date: "",
        video_url: "",
      } as PresentationMetadata;
    case "pdf":
      return {
        file_key: "",
        page_count: 0,
        file_size: 0,
        authors: [],
        journal: "",
        year: new Date().getFullYear(),
        doi: "",
        pmid: "",
        evidence_level: "Consensus",
      };
    case "link":
      return {
        url: "",
        domain: "",
        favicon_url: "",
        og_image: "",
        og_description: "",
      };
    case "note":
    default:
      return {
        tags: [],
        related_articles: [],
        is_clinical_pearl: false,
      };
  }
}

function ArticleEditor({
  initialData = {},
  onSave,
  onCancel,
  kind = "note",
}: ArticleEditorProps) {
  const { id } = useParams<{ id: string }>();
  const isEditing = !!id;

  const [formData, setFormData] = useState<Partial<Article>>({
    kind,
    title: "",
    description: "",
    content_md: "",
    visibility: "org",
    editorial_status: "draft",
    metadata: getDefaultMetadata(kind),
    ...initialData,
  });

  const saveMutation = useMutation({
    mutationFn: (data: Partial<Article>) => {
      if (isEditing && id) {
        return articlesApi.update(id, data, formData.row_version || 1);
      }
      return articlesApi.create(data);
    },
    onSuccess: () => {
      // Invalidate queries will be handled by parent
      onSave(formData);
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    saveMutation.mutate(formData);
  };

  const updateMetadata = <_K extends keyof ArticleMetadata>(field: keyof ArticleMetadata, value: ArticleMetadata[keyof ArticleMetadata]) => {
    setFormData((prev) => ({
      ...prev,
      metadata: { ...prev.metadata, [field]: value },
    }));
  };

  const kindLabels: Record<ArticleKind, string> = {
    pdf: "PDF / Artigo Científico",
    link: "Link Externo",
    protocol: "Protocolo Clínico",
    presentation: "Apresentação / Aula",
    note: "Nota Clínica",
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Kind Selector */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="text-lg font-semibold">{isEditing ? "Editar" : "Novo"} Artigo</span>
            <CardDescription>Selecione o tipo de conteúdo</CardDescription>
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
            {(["pdf", "link", "protocol", "presentation", "note"] as ArticleKind[]).map((k) => (
              <button
                type="button"
                key={k}
                onClick={() => {
                  if (k !== formData.kind) {
                    setFormData((prev) => ({
                      ...prev,
                      kind: k,
                      metadata: getDefaultMetadata(k),
                    }));
                  }
                }}
                className={`relative p-4 rounded-xl border-2 transition-all text-left ${
                  formData.kind === k
                    ? "border-blue-500 bg-blue-50 ring-2 ring-blue-500/20"
                    : "border-slate-200 hover:border-blue-300 hover:bg-slate-50"
                }`}
              >
                <div className="flex items-center gap-2 mb-2">
                  {articleHelpers.getKindIcon(k)}
                </div>
                <span className="font-medium text-sm">{kindLabels[k]}</span>
                {formData.kind === k && (
                  <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-blue-500 text-white text-xs flex items-center justify-center">
                    ✓
                  </span>
                )}
              </button>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Basic Fields */}
      <Card>
        <CardHeader>
          <CardTitle>Informações Básicas</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="title" className="block text-sm font-medium text-slate-700 mb-1">
              Título *
            </Label>
            <Input
              id="title"
              value={formData.title || ""}
              onChange={(e) => setFormData((prev) => ({ ...prev, title: e.target.value }))}
              placeholder="Título do artigo, protocolo ou apresentação"
              required
            />
          </div>
          <div>
            <Label htmlFor="description" className="block text-sm font-medium text-slate-700 mb-1">
              Descrição
            </Label>
            <Textarea
              id="description"
              value={formData.description || ""}
              onChange={(e) => setFormData((prev) => ({ ...prev, description: e.target.value }))}
              rows={3}
              placeholder="Resumo curto do conteúdo..."
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <Label htmlFor="visibility" className="block text-sm font-medium text-slate-700 mb-1">
                Visibilidade
              </Label>
              <Select
                id="visibility"
                value={formData.visibility || "org"}
                onValueChange={(v) => setFormData((prev) => ({ ...prev, visibility: v as any }))}
              >
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="public">Público</SelectItem>
                  <SelectItem value="org">Organização</SelectItem>
                  <SelectItem value="patient">Paciente</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="editorial_status" className="block text-sm font-medium text-slate-700 mb-1">
                Status Editorial
              </Label>
              <Select
                id="editorial_status"
                value={formData.editorial_status || "draft"}
                onValueChange={(v) => setFormData((prev) => ({ ...prev, editorial_status: v as any }))}
              >
                <SelectTrigger className="w-full"><SelectValue placeholder="Selecione" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Rascunho</SelectItem>
                  <SelectItem value="triage">Triagem</SelectItem>
                  <SelectItem value="clinical_review">Revisão Clínica</SelectItem>
                  <SelectItem value="approved">Aprovado</SelectItem>
                  <SelectItem value="published">Publicado</SelectItem>
                  <SelectItem value="review_due">Revisão Vencida</SelectItem>
                  <SelectItem value="archived">Arquivado</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Kind-Specific Fields */}
      {formData.kind === "protocol" && <ProtocolFields formData={formData} onChange={setFormData} />}
      {formData.kind === "presentation" && <PresentationFields formData={formData} onChange={setFormData} />}
      {formData.kind === "pdf" && <PdfFields formData={formData} onChange={setFormData} />}
      {formData.kind === "link" && <LinkFields formData={formData} onChange={setFormData} />}
      {formData.kind === "note" && <NoteFields formData={formData} onChange={setFormData} />}

      {/* Content */}
      <Card>
        <CardHeader>
          <CardTitle>Conteúdo (Markdown)</CardTitle>
        </CardHeader>
        <CardContent>
          <Label htmlFor="content_md" className="block text-sm font-medium text-slate-700 mb-1">
            Conteúdo
          </Label>
          <Textarea
            id="content_md"
            value={formData.content_md || ""}
            onChange={(e) => setFormData((prev) => ({ ...prev, content_md: e.target.value }))}
            rows={10}
            placeholder="# Título\n\n## Seção 1\n\nConteúdo..."
          />
        </CardContent>
      </Card>

      {/* Tags */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center justify-between">
            <span>Tags</span>
            <Button variant="ghost" size="sm" onClick={() => updateMetadata("tags", [...(formData.metadata?.tags || []), ""])} type="button">
              <Plus className="h-4 w-4" />
            </Button>
          </CardTitle>
        </CardHeader>
        <CardContent>
          {(formData.metadata?.tags || []).map((tag, idx) => (
            <div key={tag} className="flex items-center gap-2">
              <Input
                value={tag}
                onChange={(e) => {
                  const newTags = [...(formData.metadata?.tags || [])];
                  newTags[idx] = e.target.value;
                  updateMetadata("tags", newTags);
                }}
                className="flex-1"
              />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => {
                  const newTags = (formData.metadata?.tags || []).filter((_, i) => i !== idx);
                  updateMetadata("tags", newTags);
                }}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          ))}
          {(formData.metadata?.tags || []).length === 0 && (
            <p className="text-sm text-slate-500">Nenhuma tag adicionada. Clique em + para adicionar.</p>
          )}
        </CardContent>
      </Card>

      {/* File Upload for PDF/Presentation */}
      {(formData.kind === "pdf" || formData.kind === "presentation") && (
        <Card>
          <CardHeader>
            <CardTitle>Arquivo</CardTitle>
          </CardHeader>
          <CardContent>
            <div>
              <Label className="block text-sm font-medium text-slate-700 mb-1">Arquivo (PDF/PPTX ≤ 4MB)</Label>
              <input
                type="file"
                accept=".pdf,.pptx"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setFormData((prev) => ({
                      ...prev,
                      file_key: "",
                      file_name: file.name,
                      file_size: file.size,
                      mime_type: file.type,
                    }));
                  }
                  // TODO: Upload to R2
                }}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
              />
              {formData.file_name && (
                <p className="text-sm text-slate-500 mt-1">
                  {formData.file_name} ({(formData.file_size ? (formData.file_size / 1024 / 1024).toFixed(2) + " MB" : "Tamanho desconhecido")})
                </p>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Actions */}
      <div className="flex justify-end gap-3 pt-4 border-t">
        <Button type="button" variant="outline" onClick={onCancel} disabled={saveMutation.isPending}>
          <X className="h-4 w-4 mr-2" />
          Cancelar
        </Button>
        <Button type="submit" disabled={saveMutation.isPending || !formData.title}>
          {saveMutation.isPending ? (
            <>
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
              Salvando...
            </>
          ) : (
            <>
              <Save className="h-4 w-4 mr-2" />
              {id ? "Salvar Alterações" : "Criar Artigo"}
            </>
          )}
        </Button>
      </div>
    </form>
  );
}

function ProtocolFields({ formData, onChange }: { formData: Partial<Article>; onChange: (data: Partial<Article>) => void }) {
  const metadata = formData.metadata as ProtocolMetadata;
  const phases = metadata?.phases || [];

  const updatePhase = (index: number, field: keyof ProtocolPhase, value: any) => {
    const newPhases = [...phases];
    newPhases[index] = { ...newPhases[index], [field]: value };
    onChange({ ...formData, metadata: { ...formData.metadata, phases: newPhases } as ProtocolMetadata });
  };

  const addPhase = () => {
    const newPhase: ProtocolPhase = {
      week_start: phases.length ? phases[phases.length - 1].week_end + 1 : 1,
      week_end: (phases.length ? phases[phases.length - 1].week_end : 0) + 2,
      objectives: [],
      exercises: [],
    };
    onChange({
      ...formData,
      metadata: { ...formData.metadata, phases: [...phases, newPhase] } as ProtocolMetadata,
    });
  };

  const removePhase = (index: number) => {
    const newPhases = phases.filter((_, i) => i !== index);
    onChange({ ...formData, metadata: { ...formData.metadata, phases: newPhases } as ProtocolMetadata });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center justify-between">
          <span>Fases do Protocolo</span>
          <Button variant="outline" size="sm" onClick={addPhase} type="button">
            <Plus className="h-4 w-4 mr-2" />
            Adicionar Fase
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="protocol-condition" className="block text-sm font-medium text-slate-700 mb-1">
              Condição Clínica
            </Label>
            <Input
              id="protocol-condition"
              value={metadata?.condition || ""}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, condition: e.target.value } as ProtocolMetadata })}
              placeholder="Ex: Ruptura do LCA, Tendinopatia do Supraespinhal"
            />
          </div>
          <div>
            <Label htmlFor="protocol-type" className="block text-sm font-medium text-slate-700 mb-1">
              Tipo de Protocolo
            </Label>
            <select
              value={metadata?.protocol_type || "rehabilitation"}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, protocol_type: e.target.value } as ProtocolMetadata })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="rehabilitation">Reabilitação</option>
              <option value="prehabilitation">Pré-habilitação</option>
              <option value="return-to-sport">Retorno ao Esporte</option>
              <option value="conservative">Conservador</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="protocol-weeks" className="block text-sm font-medium text-slate-700 mb-1">
              Semanas Totais
            </Label>
            <Input
              id="protocol-weeks"
              type="number"
              value={metadata?.weeks_total || 0}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, weeks_total: parseInt(e.target.value) || 0 } as ProtocolMetadata })}
            />
          </div>
          <div>
            <Label htmlFor="protocol-evidence" className="block text-sm font-medium text-slate-700 mb-1">
              Nível de Evidência
            </Label>
            <select
              id="protocol-evidence"
              value={metadata?.evidence_level || "Consensus"}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, evidence_level: e.target.value } as ProtocolMetadata })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="1A">1A</option>
              <option value="1B">1B</option>
              <option value="2A">2A</option>
              <option value="2B">2B</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5</option>
              <option value="Consensus">Consenso</option>
            </select>
          </div>
        </div>

        <div>
          <Label htmlFor="protocol-objectives" className="block text-sm font-medium text-slate-700 mb-1">
            Objetivos
          </Label>
          <Textarea
            id="protocol-objectives"
            value={metadata?.objectives || ""}
            onChange={(e) => onChange({ ...formData, metadata: { ...metadata, objectives: e.target.value } as ProtocolMetadata })}
            rows={3}
            placeholder="Objetivos gerais do protocolo..."
          />
        </div>

        <div>
          <Label htmlFor="protocol-contraindications" className="block text-sm font-medium text-slate-700 mb-1">
            Contraindicações
          </Label>
          <Textarea
            id="protocol-contraindications"
            value={metadata?.contraindications || ""}
            onChange={(e) => onChange({ ...formData, metadata: { ...metadata, contraindications: e.target.value } as ProtocolMetadata })}
            rows={3}
            placeholder="Contraindicações do protocolo..."
          />
        </div>

        <div className="space-y-3">
          {phases.map((phase, index) => (
            <div key={`${phase.week_start}-${phase.week_end}`} className="border border-slate-200 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="font-semibold">Fase {index + 1}</h4>
                <Button variant="ghost" size="icon" onClick={() => removePhase(index)} type="button" className="text-red-500 hover:text-red-700">
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label className="block text-sm font-medium text-slate-700 mb-1">Semana Início</Label>
                  <Input
                    type="number"
                    value={phase.week_start}
                    onChange={(e) => updatePhase(index, "week_start", parseInt(e.target.value) || 0)}
                    min={1}
                  />
                </div>
                <div>
                  <Label className="block text-sm font-medium text-slate-700 mb-1">Semana Fim</Label>
                  <Input
                    type="number"
                    value={phase.week_end}
                    onChange={(e) => updatePhase(index, "week_end", parseInt(e.target.value) || 0)}
                    min={1}
                  />
                </div>
              </div>
              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-1">Objetivos da Fase</Label>
                <Textarea
                  value={phase.objectives?.join("\n") || ""}
                  onChange={(e) => updatePhase(index, "objectives", e.target.value.split("\n").filter(Boolean))}
                  rows={2}
                  placeholder="Um objetivo por linha"
                />
              </div>
              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-1">Exercícios da Fase</Label>
                <Textarea
                  value={phase.exercises?.join("\n") || ""}
                  onChange={(e) => updatePhase(index, "exercises", e.target.value.split("\n").filter(Boolean))}
                  rows={2}
                  placeholder="Um exercício por linha"
                />
              </div>
            </div>
          ))}
          {phases.length === 0 && (
            <p className="text-center text-slate-500 py-4">Nenhuma fase adicionada. Clique em "Adicionar Fase" para começar.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function PresentationFields({ formData, onChange }: { formData: Partial<Article>; onChange: (data: Partial<Article>) => void }) {
  const metadata = formData.metadata as PresentationMetadata;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Detalhes da Apresentação</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="presentation-slides" className="block text-sm font-medium text-slate-700 mb-1">
              Número de Slides
            </Label>
            <Input
              id="presentation-slides"
              type="number"
              value={metadata?.slides_count || 0}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, slides_count: parseInt(e.target.value) || 0 } as PresentationMetadata })}
            />
          </div>
          <div>
            <Label htmlFor="presentation-format" className="block text-sm font-medium text-slate-700 mb-1">
              Formato
            </Label>
            <select
              id="presentation-format"
              value={metadata?.format || "mdx"}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, format: e.target.value as any } as PresentationMetadata })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="mdx">MDX (Markdown + React)</option>
              <option value="pptx">PowerPoint (PPTX)</option>
              <option value="pdf">PDF</option>
              <option value="reveal">Reveal.js</option>
            </select>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="presentation-event" className="block text-sm font-medium text-slate-700 mb-1">
              Evento
            </Label>
            <Input
              id="presentation-event"
              value={metadata?.event || ""}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, event: e.target.value } as PresentationMetadata })}
              placeholder="Ex: Congresso Brasileiro de Fisioterapia 2024"
            />
          </div>
          <div>
            <Label htmlFor="presentation-date" className="block text-sm font-medium text-slate-700 mb-1">
              Data
            </Label>
            <Input
              id="presentation-date"
              type="date"
              value={metadata?.date || ""}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, date: e.target.value } as PresentationMetadata })}
            />
          </div>
        </div>
        <div>
          <Label htmlFor="presentation-speaker-notes" className="block text-sm font-medium text-slate-700 mb-1">
            Notas do Palestrante
          </Label>
          <Textarea
            id="presentation-speaker-notes"
            value={metadata?.speaker_notes || ""}
            onChange={(e) => onChange({ ...formData, metadata: { ...metadata, speaker_notes: e.target.value } as PresentationMetadata })}
            rows={3}
            placeholder="Notas para o apresentador..."
          />
        </div>
        <div>
          <Label htmlFor="presentation-video" className="block text-sm font-medium text-slate-700 mb-1">
            URL do Vídeo (opcional)
          </Label>
          <Input
            id="presentation-video"
            type="url"
            value={metadata?.video_url || ""}
            onChange={(e) => onChange({ ...formData, metadata: { ...metadata, video_url: e.target.value } as PresentationMetadata })}
            placeholder="https://youtube.com/... ou https://vimeo.com/..."
          />
        </div>
      </CardContent>
    </Card>
  );
}

function PdfFields({ formData, onChange }: { formData: Partial<Article>; onChange: (data: Partial<Article>) => void }) {
  const metadata = formData.metadata as any;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Detalhes do Artigo Científico (PDF)</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="pdf-authors" className="block text-sm font-medium text-slate-700 mb-1">
              Autores (separados por vírgula)
            </Label>
            <Input
              id="pdf-authors"
              value={metadata?.authors?.join(", ") || ""}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, authors: e.target.value.split(",").map((a) => a.trim()) } })}
              placeholder="Ex: Silva J, Santos A, Oliveira M"
            />
          </div>
          <div>
            <Label htmlFor="pdf-journal" className="block text-sm font-medium text-slate-700 mb-1">
              Periódico
            </Label>
            <Input
              id="pdf-journal"
              value={metadata?.journal || ""}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, journal: e.target.value } })}
              placeholder="Ex: Journal of Orthopaedic Research"
            />
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4">
          <div>
            <Label htmlFor="pdf-year" className="block text-sm font-medium text-slate-700 mb-1">
              Ano
            </Label>
            <Input
              id="pdf-year"
              type="number"
              value={metadata?.year || ""}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, year: parseInt(e.target.value) || 0 } })}
            />
          </div>
          <div>
            <Label htmlFor="pdf-doi" className="block text-sm font-medium text-slate-700 mb-1">
              DOI
            </Label>
            <Input
              id="pdf-doi"
              value={metadata?.doi || ""}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, doi: e.target.value } })}
              placeholder="10.1000/xxx"
            />
          </div>
          <div>
            <Label htmlFor="pdf-pmid" className="block text-sm font-medium text-slate-700 mb-1">
              PMID
            </Label>
            <Input
              id="pdf-pmid"
              value={metadata?.pmid || ""}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, pmid: e.target.value } })}
              placeholder="12345678"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="pdf-evidence" className="block text-sm font-medium text-slate-700 mb-1">
              Nível de Evidência
            </Label>
            <select
              value={metadata?.evidence_level || "Consensus"}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, evidence_level: e.target.value } })}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
            >
              <option value="1A">1A</option>
              <option value="1B">1B</option>
              <option value="2A">2A</option>
              <option value="2B">2B</option>
              <option value="3">3</option>
              <option value="4">4</option>
              <option value="5">5</option>
              <option value="Consensus">Consenso</option>
            </select>
          </div>
          <div>
            <Label htmlFor="pdf-page-count" className="block text-sm font-medium text-slate-700 mb-1">
              Número de Páginas
            </Label>
            <Input
              id="pdf-page-count"
              type="number"
              value={metadata?.page_count || 0}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, page_count: parseInt(e.target.value) || 0 } })}
            />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function LinkFields({ formData, onChange }: { formData: Partial<Article>; onChange: (data: Partial<Article>) => void }) {
  const metadata = formData.metadata as any;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Link Externo</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label htmlFor="link-url" className="block text-sm font-medium text-slate-700 mb-1">
            URL *
          </Label>
          <Input
            id="link-url"
            type="url"
            value={metadata?.url || ""}
            onChange={(e) => onChange({ ...formData, metadata: { ...metadata, url: e.target.value } })}
            placeholder="https://example.com/artigo"
            required
          />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label htmlFor="link-domain" className="block text-sm font-medium text-slate-700 mb-1">
              Domínio
            </Label>
            <Input
              id="link-domain"
              value={metadata?.domain || ""}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, domain: e.target.value } })}
              placeholder="example.com"
            />
          </div>
          <div>
            <Label htmlFor="link-favicon" className="block text-sm font-medium text-slate-700 mb-1">
              Favicon URL
            </Label>
            <Input
              id="link-favicon"
              type="url"
              value={metadata?.favicon_url || ""}
              onChange={(e) => onChange({ ...formData, metadata: { ...metadata, favicon_url: e.target.value } })}
              placeholder="https://example.com/favicon.ico"
            />
          </div>
        </div>
        <div>
          <Label htmlFor="link-og-image" className="block text-sm font-medium text-slate-700 mb-1">
            Open Graph Image URL
          </Label>
          <Input
            id="link-og-image"
            type="url"
            value={metadata?.og_image || ""}
            onChange={(e) => onChange({ ...formData, metadata: { ...metadata, og_image: e.target.value } })}
            placeholder="https://example.com/og-image.jpg"
          />
        </div>
        <div>
          <Label htmlFor="link-og-description" className="block text-sm font-medium text-slate-700 mb-1">
            Open Graph Description
          </Label>
          <Textarea
            id="link-og-description"
            value={metadata?.og_description || ""}
            onChange={(e) => onChange({ ...formData, metadata: { ...metadata, og_description: e.target.value } })}
            rows={2}
            placeholder="Descrição para redes sociais..."
          />
        </div>
      </CardContent>
    </Card>
  );
}

function NoteFields({ formData, onChange }: { formData: Partial<Article>; onChange: (data: Partial<Article>) => void }) {
  const metadata = formData.metadata as any;

  return (
    <Card>
      <CardHeader>
        <CardTitle>Nota Clínica</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div>
          <Label className="block text-sm font-medium text-slate-700 mb-1">
            É uma Pearl Clínica?
          </Label>
          <div className="flex items-center gap-2">
            <Switch
              checked={metadata?.is_clinical_pearl || false}
              onCheckedChange={(checked) => onChange({ ...formData, metadata: { ...metadata, is_clinical_pearl: checked } })}
            />
            <span className="text-sm text-slate-600">Marcar como pearl clínica (destaque especial)</span>
          </div>
        </div>
        <div>
          <Label htmlFor="note-related" className="block text-sm font-medium text-slate-700 mb-1">
            Artigos Relacionados (IDs separados por vírgula)
          </Label>
          <Input
            id="note-related"
            value={metadata?.related_articles?.join(", ") || ""}
onChange={(e) => onChange({ ...formData, metadata: { ...metadata, related_articles: e.target.value.split(",").map((id) => id.trim()) } })}
            placeholder="a1b2c3d4, e5f6g7h8"
          />
        </div>
      </CardContent>
    </Card>
  );
}

export default ArticleEditor;