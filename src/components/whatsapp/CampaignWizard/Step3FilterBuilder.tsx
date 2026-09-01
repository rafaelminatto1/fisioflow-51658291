import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import type { CampaignFilterConfig } from "@/types/whatsappCampaigns";

interface Step3FilterBuilderProps {
  config: CampaignFilterConfig;
  onFiltersChange: (config: CampaignFilterConfig) => void;
}

const CONDITIONS = [
  { value: "eq", label: "é igual a" },
  { value: "ne", label: "é diferente de" },
  { value: "gt", label: "é maior que" },
  { value: "gte", label: "é maior ou igual a" },
  { value: "lt", label: "é menor que" },
  { value: "lte", label: "é menor ou igual a" },
  { value: "like", label: "contém" },
  { value: "in", label: "está em (lista)" },
];

const FILTER_FIELDS = [
  { value: "age", label: "Idade" },
  { value: "last_appointment_date", label: "Última consulta (dias)" },
  { value: "next_appointment_date", label: "Próxima consulta (dias)" },
  { value: "status", label: "Status do paciente" },
  { value: "created_at", label: "Data de cadastro (dias)" },
  { value: "professional_id", label: "Profissional" },
  { value: "has_active_appointments", label: "Tem consultas ativas" },
];

interface FilterCondition {
  id: string;
  field: string;
  operator: string;
  value: string;
}

export function Step3FilterBuilder({ config, onFiltersChange }: Step3FilterBuilderProps) {
  const [filters, setFilters] = useState<FilterCondition[]>(() => {
    const saved = (config?.filters as FilterCondition[]) ?? [];
    return saved.length > 0 ? saved : [{ id: crypto.randomUUID(), field: "", operator: "eq", value: "" }];
  });

  const addFilter = () => {
    setFilters([...filters, { id: crypto.randomUUID(), field: "", operator: "eq", value: "" }]);
  };

  const removeFilter = (id: string) => {
    if (filters.length > 1) {
      const updated = filters.filter((f) => f.id !== id);
      setFilters(updated);
      onFiltersChange({ ...config, filters: updated });
    }
  };

  const updateFilter = (id: string, field: string, operator: string, value: string) => {
    const updated = filters.map((f) => (f.id === id ? { ...f, field, operator, value } : f));
    setFilters(updated);
    onFiltersChange({ ...config, filters: updated });
  };

  const updateValue = (id: string, field: keyof FilterCondition, value: string) => {
    const updated = filters.map((f) => (f.id === id ? { ...f, [field]: value } : f));
    setFilters(updated);
    onFiltersChange({ ...config, filters: updated });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">Filtros de Pacientes</h3>
        <Button variant="outline" size="sm" onClick={addFilter}>
          <Plus className="h-4 w-4 mr-1" />
          Adicionar Filtro
        </Button>
      </div>

      <p className="text-sm text-muted-foreground">
        Os pacientes serão filtrados conforme as condições abaixo. Use "E" (AND) entre os filtros.
      </p>

      <div className="space-y-3">
        {filters.map((filter, i) => (
          <div key={filter.id} className="flex items-end gap-2 p-3 border rounded-lg">
            <div className="flex-1">
              <Label className="text-xs">Campo</Label>
              <Select
                value={filter.field}
                onValueChange={(v) => updateValue(filter.id, "field", v)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione..." />
                </SelectTrigger>
                <SelectContent>
                  {FILTER_FIELDS.map((f) => (
                    <SelectItem key={f.value} value={f.value}>
                      {f.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1">
              <Label className="text-xs">Operador</Label>
              <Select
                value={filter.operator}
                onValueChange={(v) => updateValue(filter.id, "operator", v)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {CONDITIONS.map((c) => (
                    <SelectItem key={c.value} value={c.value}>
                      {c.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex-1">
              <Label className="text-xs">Valor</Label>
              <Input
                value={filter.value}
                onChange={(e) => updateValue(filter.id, "value", e.target.value)}
                placeholder="Digite o valor..."
              />
            </div>

            {filters.length > 1 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => removeFilter(filter.id)}
                className="mb-1"
              >
                <Trash2 className="h-4 w-4 text-red-500" />
              </Button>
            )}
          </div>
        ))}
      </div>

      <Card className="bg-muted/50">
        <CardHeader>
          <CardTitle className="text-sm">Resumo dos Filtros</CardTitle>
          <CardDescription>
            {filters.filter((f) => f.field && f.value).length} de {filters.length} filtros configurados
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex flex-wrap gap-2">
            {filters
              .filter((f) => f.field && f.value)
              .map((f) => {
                const fieldLabel = FILTER_FIELDS.find((ff) => ff.value === f.field)?.label ?? f.field;
                const opLabel = CONDITIONS.find((c) => c.value === f.operator)?.label ?? f.operator;
                return (
                  <Badge key={f.id} variant="secondary">
                    {fieldLabel} {opLabel} "{f.value}"
                  </Badge>
                );
              })}
            {filters.filter((f) => f.field && f.value).length === 0 && (
              <span className="text-sm text-muted-foreground">Nenhum filtro configurado</span>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

