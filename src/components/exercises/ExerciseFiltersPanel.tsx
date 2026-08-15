import React from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import {
  Filter,
  X,
  ChevronDown,
  Home,
  Dumbbell,
  Target,
  Activity,
  Check,
  RotateCcw,
} from "lucide-react";
import {
  EQUIPMENT,
  getHomeEquipment,
  HOME_EQUIPMENT_GROUP,
  NO_EQUIPMENT_GROUP_ID,
  BODY_PARTS,
  CATEGORIES,
  DIFFICULTY_LEVELS,
} from "@/lib/constants/exerciseConstants";

export interface ExerciseFiltersState {
  bodyParts: string[];
  difficulty: string[];
  categories: string[];
  equipment: string[];
  homeOnly: boolean;
}

interface ExerciseFiltersPanelProps {
  filters: ExerciseFiltersState;
  onFiltersChange: (filters: ExerciseFiltersState) => void;
  totalCount: number;
  filteredCount: number;
}

// Multi-select popover component
function MultiSelectPopover({
  label,
  icon: Icon,
  options,
  selected,
  onChange,
  placeholder = "Selecionar...",
}: {
  label: string;
  icon: React.ElementType;
  options: { value: string; label: string }[];
  selected: string[];
  onChange: (values: string[]) => void;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);

  const toggleValue = (value: string) => {
    if (selected.includes(value)) {
      onChange(selected.filter((v) => v !== value));
    } else {
      onChange([...selected, value]);
    }
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "h-8 px-2.5 text-xs gap-1.5 justify-between rounded-lg font-medium border-border/80 bg-card transition-all",
            selected.length > 0 && "border-brand-blue/60 bg-brand-blue/5 text-brand-blue font-bold shadow-xs",
          )}
        >
          <div className="flex items-center gap-1.5 truncate">
            <Icon className={cn("h-3.5 w-3.5", selected.length > 0 ? "text-brand-blue" : "text-muted-foreground")} />
            <span>{label}</span>
          </div>
          {selected.length > 0 ? (
            <Badge
              variant="secondary"
              className="ml-1 h-4 px-1 text-[10px] bg-brand-blue text-white font-bold rounded-full"
            >
              {selected.length}
            </Badge>
          ) : (
            <ChevronDown className="h-3 w-3 text-muted-foreground opacity-60" />
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[260px] p-0 shadow-lg rounded-xl border border-border" align="start">
        <Command>
          <CommandInput placeholder={placeholder} className="text-xs h-9" />
          <CommandList>
            <CommandEmpty className="py-3 text-center text-xs text-muted-foreground">Nenhum resultado.</CommandEmpty>
            <CommandGroup className="max-h-[240px] overflow-y-auto p-1">
              {options.map((option) => (
                <CommandItem
                  key={option.value}
                  onSelect={() => toggleValue(option.value)}
                  className="cursor-pointer text-xs rounded-lg px-2 py-1.5"
                >
                  <div className="flex items-center gap-2 flex-1">
                    <Checkbox
                      checked={selected.includes(option.value)}
                      className="pointer-events-none h-3.5 w-3.5 rounded"
                    />
                    <span className={cn(selected.includes(option.value) && "font-semibold text-brand-blue")}>
                      {option.label}
                    </span>
                  </div>
                  {selected.includes(option.value) && <Check className="h-3.5 w-3.5 text-brand-blue" />}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
        {selected.length > 0 && (
          <div className="border-t p-1.5 bg-muted/20">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => onChange([])}
              className="w-full h-7 text-xs text-muted-foreground hover:text-foreground"
            >
              <X className="h-3 w-3 mr-1" />
              Limpar seleção
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}

export function ExerciseFiltersPanel({
  filters,
  onFiltersChange,
  totalCount,
  filteredCount,
}: ExerciseFiltersPanelProps) {
  const bodyPartsOptions = BODY_PARTS.map((b) => ({
    value: b.label,
    label: b.label,
  }));
  const categoryOptions = CATEGORIES.map((c) => ({
    value: c.value,
    label: c.label,
  }));

  const equipmentOptions = React.useMemo(() => {
    const baseOptions = filters.homeOnly
      ? getHomeEquipment().map((e) => ({ value: e.label, label: e.label }))
      : EQUIPMENT.filter((e) => !HOME_EQUIPMENT_GROUP.includes(e.value)).map((e) => ({
          value: e.label,
          label: e.label,
        }));

    return [{ label: "Sem Equipamento / Adaptado", value: NO_EQUIPMENT_GROUP_ID }, ...baseOptions];
  }, [filters.homeOnly]);

  const hasActiveFilters =
    filters.bodyParts.length > 0 ||
    filters.difficulty.length > 0 ||
    filters.categories.length > 0 ||
    filters.equipment.length > 0 ||
    filters.homeOnly;

  const clearAllFilters = () => {
    onFiltersChange({
      bodyParts: [],
      difficulty: [],
      categories: [],
      equipment: [],
      homeOnly: false,
    });
  };

  const removeBodyPart = (part: string) => {
    onFiltersChange({ ...filters, bodyParts: filters.bodyParts.filter((p) => p !== part) });
  };

  const removeDifficulty = (diff: string) => {
    onFiltersChange({ ...filters, difficulty: filters.difficulty.filter((d) => d !== diff) });
  };

  const removeCategory = (cat: string) => {
    onFiltersChange({ ...filters, categories: filters.categories.filter((c) => c !== cat) });
  };

  const removeEquipment = (eq: string) => {
    onFiltersChange({ ...filters, equipment: filters.equipment.filter((e) => e !== eq) });
  };

  return (
    <div className="flex flex-col gap-2.5 w-full">
      {/* Filters Row */}
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          {/* Body Parts */}
          <MultiSelectPopover
            label="Partes do Corpo"
            icon={Target}
            options={bodyPartsOptions}
            selected={filters.bodyParts}
            onChange={(values) => onFiltersChange({ ...filters, bodyParts: values })}
            placeholder="Buscar parte do corpo..."
          />

          {/* Difficulty */}
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="outline"
                size="sm"
                className={cn(
                  "h-8 px-2.5 text-xs gap-1.5 justify-between rounded-lg font-medium border-border/80 bg-card transition-all",
                  filters.difficulty.length > 0 && "border-brand-blue/60 bg-brand-blue/5 text-brand-blue font-bold shadow-xs",
                )}
              >
                <div className="flex items-center gap-1.5">
                  <Activity className={cn("h-3.5 w-3.5", filters.difficulty.length > 0 ? "text-brand-blue" : "text-muted-foreground")} />
                  <span>Dificuldade</span>
                </div>
                {filters.difficulty.length > 0 ? (
                  <Badge
                    variant="secondary"
                    className="ml-1 h-4 px-1 text-[10px] bg-brand-blue text-white font-bold rounded-full"
                  >
                    {filters.difficulty.length}
                  </Badge>
                ) : (
                  <ChevronDown className="h-3 w-3 text-muted-foreground opacity-60" />
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-[200px] p-1.5 shadow-lg rounded-xl border border-border" align="start">
              <div className="space-y-1">
                {DIFFICULTY_LEVELS.map((level) => (
                  <label
                    key={level.value}
                    className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/60 cursor-pointer text-xs transition-colors"
                  >
                    <div className="flex items-center gap-2">
                      <Checkbox
                        checked={filters.difficulty.includes(level.value)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            onFiltersChange({
                              ...filters,
                              difficulty: [...filters.difficulty, level.value],
                            });
                          } else {
                            onFiltersChange({
                              ...filters,
                              difficulty: filters.difficulty.filter((d) => d !== level.value),
                            });
                          }
                        }}
                        className="h-3.5 w-3.5 rounded"
                      />
                      <span className={cn(filters.difficulty.includes(level.value) && "font-semibold")}>
                        {level.label}
                      </span>
                    </div>
                    <Badge
                      variant="outline"
                      className={cn(
                        "text-[10px] px-1.5 h-4",
                        level.color === "emerald" && "border-emerald-500/30 text-emerald-600 bg-emerald-500/10",
                        level.color === "amber" && "border-amber-500/30 text-amber-600 bg-amber-500/10",
                        level.color === "rose" && "border-rose-500/30 text-rose-600 bg-rose-500/10",
                      )}
                    >
                      {level.value}
                    </Badge>
                  </label>
                ))}
              </div>
            </PopoverContent>
          </Popover>

          {/* Category */}
          <MultiSelectPopover
            label="Categoria"
            icon={Dumbbell}
            options={categoryOptions}
            selected={filters.categories}
            onChange={(values) => onFiltersChange({ ...filters, categories: values })}
            placeholder="Buscar categoria..."
          />

          {/* Equipment */}
          <MultiSelectPopover
            label="Equipamentos"
            icon={Dumbbell}
            options={equipmentOptions}
            selected={filters.equipment}
            onChange={(values) => onFiltersChange({ ...filters, equipment: values })}
            placeholder="Buscar equipamento..."
          />

          {/* Home Only Toggle */}
          <Button
            variant="outline"
            size="sm"
            onClick={() => onFiltersChange({ ...filters, homeOnly: !filters.homeOnly })}
            className={cn(
              "h-8 px-2.5 text-xs gap-1.5 rounded-lg font-medium border-border/80 bg-card transition-all",
              filters.homeOnly && "border-brand-blue bg-brand-blue/10 text-brand-blue font-bold shadow-xs",
            )}
          >
            <Home className={cn("h-3.5 w-3.5", filters.homeOnly ? "text-brand-blue" : "text-muted-foreground")} />
            <span>Para Casa</span>
          </Button>
        </div>

        {/* Results Counter & Clear */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground whitespace-nowrap">
            <strong className="text-foreground font-semibold">{filteredCount}</strong> de {totalCount} exercício{totalCount > 1 ? "s" : ""}
          </span>

          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={clearAllFilters}
              className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive hover:bg-destructive/10 gap-1 rounded-lg"
              title="Limpar todos os filtros"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Limpar</span>
            </Button>
          )}
        </div>
      </div>

      {/* Active Filter Tags Row (1-click removal) */}
      {hasActiveFilters && (
        <div className="flex items-center gap-1.5 flex-wrap pt-1 border-t border-border/40 animate-in fade-in duration-200">
          <span className="text-[11px] font-medium text-muted-foreground mr-1 flex items-center gap-1">
            <Filter className="h-3 w-3" />
            Filtros ativos:
          </span>

          {filters.homeOnly && (
            <Badge
              variant="secondary"
              className="h-5 text-[10px] font-medium gap-1 bg-brand-blue/10 text-brand-blue border border-brand-blue/20 hover:bg-brand-blue/20 cursor-pointer"
              onClick={() => onFiltersChange({ ...filters, homeOnly: false })}
            >
              <span>🏠 Para Casa</span>
              <X className="h-3 w-3" />
            </Badge>
          )}

          {filters.bodyParts.map((part) => (
            <Badge
              key={part}
              variant="secondary"
              className="h-5 text-[10px] font-medium gap-1 bg-slate-100 dark:bg-slate-800 text-foreground border border-border hover:bg-destructive/10 hover:text-destructive cursor-pointer"
              onClick={() => removeBodyPart(part)}
            >
              <span>{part}</span>
              <X className="h-3 w-3" />
            </Badge>
          ))}

          {filters.difficulty.map((diff) => (
            <Badge
              key={diff}
              variant="secondary"
              className="h-5 text-[10px] font-medium gap-1 bg-slate-100 dark:bg-slate-800 text-foreground border border-border hover:bg-destructive/10 hover:text-destructive cursor-pointer"
              onClick={() => removeDifficulty(diff)}
            >
              <span>Nível: {diff}</span>
              <X className="h-3 w-3" />
            </Badge>
          ))}

          {filters.categories.map((cat) => (
            <Badge
              key={cat}
              variant="secondary"
              className="h-5 text-[10px] font-medium gap-1 bg-slate-100 dark:bg-slate-800 text-foreground border border-border hover:bg-destructive/10 hover:text-destructive cursor-pointer"
              onClick={() => removeCategory(cat)}
            >
              <span>{cat}</span>
              <X className="h-3 w-3" />
            </Badge>
          ))}

          {filters.equipment.map((eq) => (
            <Badge
              key={eq}
              variant="secondary"
              className="h-5 text-[10px] font-medium gap-1 bg-slate-100 dark:bg-slate-800 text-foreground border border-border hover:bg-destructive/10 hover:text-destructive cursor-pointer"
              onClick={() => removeEquipment(eq)}
            >
              <span>{eq}</span>
              <X className="h-3 w-3" />
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}

export default ExerciseFiltersPanel;
