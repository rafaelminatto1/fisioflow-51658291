import React, { useCallback, useMemo } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { MagicTextarea } from "@/components/ai/MagicTextarea";
import { Checkbox } from "@/components/ui/checkbox";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import type { TemplateField } from "./EvaluationTemplateSelector";
import { Info, Sparkles, History } from "lucide-react";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";

import { FieldTrendChart } from "./FieldTrendChart";

interface DynamicFieldRendererProps {
  fields: TemplateField[];
  values: Record<string, unknown>;
  onChange: (fieldId: string, value: unknown) => void;
  readOnly?: boolean;
  previousValues?: Record<string, unknown>;
  historicalData?: Record<string, Array<{ date: string; value: number }>>;
}

function getOptions(field: TemplateField): string[] {
  return Array.isArray(field.opcoes) ? field.opcoes.map(String) : [];
}

// Group fields by section
function groupFieldsBySection(fields: TemplateField[]): Record<string, TemplateField[]> {
  const groups: Record<string, TemplateField[]> = {};

  fields.forEach((field) => {
    const section = field.section || "Informações Gerais";
    if (!groups[section]) groups[section] = [];
    groups[section].push(field);
  });

  return groups;
}

// Render individual field based on type
function renderField(
  field: TemplateField,
  value: unknown,
  onChange: (value: unknown) => void,
  readOnly: boolean,
): React.ReactNode {
  const commonProps = {
    id: field.id,
    disabled: readOnly,
  };

  switch (field.tipo_campo) {
    case "texto_curto":
    case "text":
      return (
        <Input
          {...commonProps}
          type="text"
          value={(value as string) || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || ""}
          className="bg-muted/30 border-transparent focus:bg-background focus:border-input transition-all"
        />
      );

    case "texto_longo":
    case "textarea":
      if (readOnly) {
        return (
          <div className="min-h-[160px] rounded-2xl border border-slate-100 bg-slate-50/80 p-5 text-sm leading-relaxed text-slate-800 whitespace-pre-wrap shadow-inner">
            {String(value || "Sem resposta registrada.")}
          </div>
        );
      }
      return (
        <MagicTextarea
          id={field.id}
          disabled={readOnly}
          value={(value as string) || ""}
          onValueChange={(val) => onChange(val)}
          placeholder={field.placeholder || ""}
          rows={4}
          className="resize-none bg-muted/30 border-transparent focus:bg-background focus:border-input transition-all"
        />
      );

    case "numero":
    case "number":
      return (
        <div className="flex items-center gap-2">
          <Input
            {...commonProps}
            type="number"
            value={(value as number) ?? ""}
            onChange={(e) => onChange(e.target.value ? parseFloat(e.target.value) : null)}
            placeholder={field.placeholder || ""}
            min={field.min}
            max={field.max}
            className="w-32 bg-muted/30 border-transparent focus:bg-background focus:border-input transition-all"
          />
          {field.unit && (
            <span className="text-sm text-muted-foreground font-medium">{field.unit}</span>
          )}
        </div>
      );

    case "escala":
    case "scale": {
      const scaleValue = (value as number) ?? null;
      const min = field.min ?? 0;
      const max = field.max ?? 10;
      const range = Array.from({ length: max - min + 1 }, (_, i) => min + i);

      return (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {range.map((num) => (
              <button
                key={num}
                type="button"
                disabled={readOnly}
                onClick={() => onChange(num)}
                className={cn(
                  "h-10 w-10 rounded-lg flex items-center justify-center text-sm font-bold transition-all border shadow-sm",
                  scaleValue === num
                    ? "bg-primary text-primary-foreground border-primary scale-110 shadow-md ring-2 ring-primary/20"
                    : "bg-background border-input hover:border-primary/50 hover:bg-primary/5",
                  readOnly && "opacity-50 cursor-not-allowed",
                )}
              >
                {num}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <Slider
              value={[scaleValue ?? min]}
              onValueChange={([v]) => onChange(v)}
              min={min}
              max={max}
              step={1}
              disabled={readOnly}
              className={cn(
                "flex-1",
                (scaleValue ?? 0) <= 3 && "slider-green",
                (scaleValue ?? 0) > 3 && (scaleValue ?? 0) <= 6 && "slider-yellow",
                (scaleValue ?? 0) > 6 && "slider-red",
              )}
            />
            <Badge
              variant="outline"
              className="h-8 min-w-12 justify-center font-black text-lg bg-primary/5 border-primary/20 text-primary"
            >
              {scaleValue ?? "-"}
            </Badge>
          </div>
          <div className="flex justify-between text-[10px] uppercase font-bold text-muted-foreground tracking-tighter">
            <span>Sem dor</span>
            <span>Dor moderada</span>
            <span>Dor extrema</span>
          </div>
        </div>
      );
    }

    case "opcao_unica":
    case "radio":
      return (
        <RadioGroup
          value={(value as string) || ""}
          onValueChange={onChange}
          disabled={readOnly}
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          {getOptions(field).map((option, idx) => (
            <div
              key={idx}
              className={cn(
                "flex items-center space-x-3 p-3 rounded-lg border transition-all cursor-pointer hover:bg-muted/50",
                (value as string) === option
                  ? "bg-primary/5 border-primary/30 ring-1 ring-primary/10 font-bold"
                  : "bg-background border-transparent shadow-sm",
              )}
            >
              <RadioGroupItem value={option} id={`${field.id}-${idx}`} />
              <Label htmlFor={`${field.id}-${idx}`} className="text-sm cursor-pointer flex-1">
                {option}
              </Label>
            </div>
          ))}
        </RadioGroup>
      );

    case "selecao":
    case "select":
      return (
        <Select value={(value as string) || ""} onValueChange={onChange} disabled={readOnly}>
          <SelectTrigger className="bg-muted/30 border-transparent focus:bg-background focus:border-input transition-all">
            <SelectValue placeholder={field.placeholder || "Selecione..."} />
          </SelectTrigger>
          <SelectContent>
            {getOptions(field).map((option, idx) => (
              <SelectItem key={idx} value={option}>
                {option}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      );

    case "checkbox":
    case "boolean":
      return (
        <div
          className={cn(
            "flex items-center space-x-3 p-4 rounded-xl border transition-all",
            (value as boolean)
              ? "bg-primary/5 border-primary/30 shadow-sm"
              : "bg-muted/20 border-transparent",
          )}
        >
          <Checkbox
            {...commonProps}
            checked={(value as boolean) || false}
            onCheckedChange={onChange}
            className="h-5 w-5"
          />
          <Label htmlFor={field.id} className="text-sm font-semibold cursor-pointer">
            {field.placeholder || "Sim / Presente"}
          </Label>
        </div>
      );

    case "lista":
    case "multiselect": {
      const selectedValues = Array.isArray(value) ? value.map(String) : [];
      return (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {getOptions(field).map((option, idx) => (
            <div
              key={idx}
              className={cn(
                "flex items-center space-x-3 p-2.5 rounded-lg border transition-all cursor-pointer",
                selectedValues.includes(option)
                  ? "bg-primary/5 border-primary/30 font-bold"
                  : "bg-background border-transparent shadow-sm hover:bg-muted/50",
              )}
            >
              <Checkbox
                id={`${field.id}-${idx}`}
                checked={selectedValues.includes(option)}
                onCheckedChange={(checked) => {
                  if (checked) {
                    onChange([...selectedValues, option]);
                  } else {
                    onChange(selectedValues.filter((v) => v !== option));
                  }
                }}
                disabled={readOnly}
              />
              <Label htmlFor={`${field.id}-${idx}`} className="text-sm cursor-pointer flex-1">
                {option}
              </Label>
            </div>
          ))}
        </div>
      );
    }

    case "data":
    case "date":
      return (
        <Input
          {...commonProps}
          type="date"
          value={(value as string) || ""}
          onChange={(e) => onChange(e.target.value)}
          className="bg-muted/30 border-transparent focus:bg-background focus:border-input transition-all w-fit"
        />
      );

    case "info":
      return (
        <div className="p-4 bg-blue-50/50 border border-blue-100 rounded-xl text-sm text-blue-700 flex gap-3">
          <Info className="h-5 w-5 shrink-0" />
          <p>{field.placeholder || field.label}</p>
        </div>
      );

    default:
      return (
        <Input
          {...commonProps}
          type="text"
          value={(value as string) || ""}
          onChange={(e) => onChange(e.target.value)}
          placeholder={field.placeholder || ""}
          className="bg-muted/30 border-transparent"
        />
      );
  }
}

export function DynamicFieldRenderer({
  fields,
  values,
  onChange,
  readOnly = false,
  previousValues = {},
  historicalData = {},
}: DynamicFieldRendererProps) {
  const safeFields = useMemo(() => (Array.isArray(fields) ? fields : []), [fields]);
  const safeValues = useMemo(
    () =>
      values && typeof values === "object" && !Array.isArray(values)
        ? values
        : ({} as Record<string, unknown>),
    [values],
  );

  const checkFieldVisibility = useCallback(
    (field: TemplateField) => {
      if (!field.dependsOnFieldId) return true;
      const depValue = safeValues[field.dependsOnFieldId];
      if (Array.isArray(field.dependsOnValue)) {
        return field.dependsOnValue.includes(depValue);
      }
      return depValue === field.dependsOnValue;
    },
    [safeValues],
  );

  const visibleFields = useMemo(
    () => safeFields.filter(checkFieldVisibility),
    [safeFields, checkFieldVisibility],
  );

  const requiredFields = useMemo(() => visibleFields.filter((f) => f.obrigatorio), [visibleFields]);
  const filledRequiredFields = useMemo(
    () =>
      requiredFields.filter((f) => {
        const val = safeValues[f.id];
        return (
          val !== undefined &&
          val !== null &&
          val !== "" &&
          (Array.isArray(val) ? val.length > 0 : true)
        );
      }),
    [requiredFields, safeValues],
  );
  const progressPercent =
    requiredFields.length > 0
      ? Math.round((filledRequiredFields.length / requiredFields.length) * 100)
      : 100;

  const groupedFields = groupFieldsBySection(visibleFields);
  const sections = Object.keys(groupedFields);
  const [activeSections, setActiveSections] = React.useState<string[]>(sections);

  const toggleAll = () => {
    if (activeSections.length === sections.length) {
      setActiveSections([]);
    } else {
      setActiveSections(sections);
    }
  };

  if (safeFields.length === 0) {
    return (
      <Card className="border-2 border-dashed bg-blue-50/30 border-blue-200/50 rounded-[32px]">
        <CardContent className="py-16 text-center">
          <div className="bg-blue-100 h-16 w-16 rounded-full flex items-center justify-center mx-auto mb-6 shadow-sm">
            <Sparkles className="h-8 w-8 text-blue-600" />
          </div>
          <p className="text-lg font-black text-slate-800 tracking-tight">Anamnese Estruturada</p>
          <p className="text-sm text-slate-500 mt-2 max-w-md mx-auto">
            Para iniciar o preenchimento, selecione um template clínico acima ou utilize o quadro
            branco para evolução livre.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 p-4 rounded-3xl border border-blue-100/50 shadow-premium-sm">
        <div className="flex-1 max-w-xs space-y-1.5">
          <div className="flex items-center justify-between text-xs font-black uppercase tracking-widest text-slate-500">
            <span>Progresso da Avaliação</span>
            <span className={cn(progressPercent === 100 ? "text-emerald-600" : "text-blue-600")}>
              {progressPercent}%
            </span>
          </div>
          <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden">
            <div
              className={cn(
                "h-full transition-all duration-500 ease-out",
                progressPercent === 100 ? "bg-emerald-500" : "bg-blue-600",
              )}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <p className="text-[10px] text-slate-400 font-bold">
            {filledRequiredFields.length} de {requiredFields.length} campos obrigatórios preenchidos
          </p>
        </div>
        <button
          onClick={toggleAll}
          className="text-xs font-bold text-blue-600 hover:text-blue-700 bg-blue-50 hover:bg-blue-100 px-4 py-2 rounded-xl transition-all whitespace-nowrap"
        >
          {activeSections.length === sections.length ? "Recolher Todos" : "Expandir Todos"}
        </button>
      </div>

      <Accordion
        type="multiple"
        value={activeSections}
        onValueChange={setActiveSections}
        className="space-y-6"
      >
        {Object.entries(groupedFields).map(([section, sectionFields]) => (
          <AccordionItem
            key={section}
            value={section}
            className="border-none bg-white dark:bg-slate-900 rounded-[32px] overflow-hidden shadow-premium-sm"
          >
            <AccordionTrigger className="px-8 py-5 hover:no-underline hover:bg-slate-50/50 dark:hover:bg-slate-800/30 transition-all border-b border-slate-100/50 dark:border-slate-800/50">
              <div className="flex items-center gap-4">
                <div className="h-10 w-10 rounded-2xl bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center border border-blue-100/50">
                  <Sparkles className="h-5 w-5 text-blue-600" />
                </div>
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-800 dark:text-slate-200">
                  {section}
                </h3>
              </div>
            </AccordionTrigger>
            <AccordionContent className="px-8 pb-8 pt-6">
              <div className="grid grid-cols-1 gap-10">
                {sectionFields.map((field) => {
                  const prevValue = previousValues[field.id];
                  const hasHistory =
                    prevValue !== undefined && prevValue !== null && prevValue !== "";
                  const isNumericField = ["numero", "escala", "range"].includes(field.tipo_campo);
                  const fieldHistory = historicalData[field.id];
                  const hasTrendData = isNumericField && fieldHistory && fieldHistory.length > 1;
                  // Reverse logic for pain maps (e.g. lower is better)
                  const isInverseLogic =
                    field.label.toLowerCase().includes("dor") || field.tipo_campo === "escala";

                  return (
                    <div key={field.id} className="group space-y-4">
                      <div className="flex items-center justify-between gap-4">
                        <Label
                          htmlFor={field.id}
                          className="text-sm font-black text-slate-700 dark:text-slate-300 tracking-tight"
                        >
                          {field.label}
                          {field.obrigatorio && (
                            <span className="text-xs text-rose-500 ml-1.5">*</span>
                          )}
                        </Label>

                        <div className="flex items-center gap-2">
                          {hasHistory && !hasTrendData && !readOnly && (
                            <Badge
                              variant="outline"
                              className="text-[9px] uppercase font-black bg-slate-50 text-slate-500 border-slate-200 py-0.5 px-2 rounded-lg gap-1.5 flex items-center"
                            >
                              <History className="h-2.5 w-2.5" />
                              Último: {String(prevValue)}
                            </Badge>
                          )}
                          {hasTrendData && !readOnly && (
                            <FieldTrendChart data={fieldHistory} inverseLogic={isInverseLogic} />
                          )}
                        </div>
                      </div>

                      {field.description && (
                        <p className="text-xs text-muted-foreground leading-relaxed italic border-l-2 border-blue-200 pl-4 py-0.5">
                          {field.description}
                        </p>
                      )}

                      <div className="animate-in fade-in slide-in-from-top-1 duration-300">
                        {renderField(
                          field,
                          safeValues[field.id],
                          (value) => onChange(field.id, value),
                          readOnly,
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

export default DynamicFieldRenderer;
