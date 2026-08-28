import React, { useState, useMemo } from "react";
import { Search, Plus, Stethoscope, PlusCircle } from "lucide-react";
import { useProcedures, type ProcedureCatalogItem as ProcedureItem } from "@/hooks/useProcedures";
import { cn } from "@/lib/utils";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

interface ProcedureAutocompleteProps {
  onSelect: (procedure: ProcedureItem) => void;
  onCreateNew?: (searchTerm: string) => void;
  className?: string;
  placeholder?: string;
}

const CATEGORY_COLORS: Record<string, string> = {
  MANUAL: "bg-blue-100 text-blue-800 dark:bg-blue-900/20 dark:text-blue-400",
  ELETRO: "bg-purple-100 text-purple-800 dark:bg-purple-900/20 dark:text-purple-400",
  TERMO_FOTO: "bg-orange-100 text-orange-800 dark:bg-orange-900/20 dark:text-orange-400",
  EENM: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/20 dark:text-emerald-400",
  OUTROS: "bg-gray-100 text-gray-800 dark:bg-gray-900/20 dark:text-gray-400",
};

export const ProcedureAutocomplete: React.FC<ProcedureAutocompleteProps> = ({
  onSelect,
  onCreateNew,
  className,
  placeholder = "Buscar na biblioteca...",
}) => {
  const [open, setOpen] = useState(false);
  const [searchValue, setSearchValue] = useState("");

  const { procedures } = useProcedures({
    q: searchValue.trim() || undefined,
    limit: 20,
  });

  const canCreateNew = typeof onCreateNew === "function";

  const filteredProcedures = useMemo(() => {
    if (!searchValue) return procedures.slice(0, 10);

    const search = searchValue.toLowerCase();
    return procedures.filter((p) => {
      return (
        p.name.toLowerCase().includes(search) ||
        p.code.toLowerCase().includes(search) ||
        p.category.toLowerCase().includes(search) ||
        p.subcategory.toLowerCase().includes(search) ||
        p.aliases_pt?.some((a) => a.toLowerCase().includes(search)) ||
        p.aliases_en?.some((a) => a.toLowerCase().includes(search))
      );
    });
  }, [procedures, searchValue]);

  const handleSelect = (procedure: ProcedureItem) => {
    onSelect(procedure);
    setOpen(false);
    setSearchValue("");
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn(
            "w-full justify-between pl-3 font-normal",
            className,
          )}
        >
          <div className="flex items-center gap-2 text-muted-foreground">
            <Stethoscope className="h-4 w-4" />
            <span>{placeholder}</span>
          </div>
          <Plus className="ml-2 h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[400px] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput
            placeholder="Pesquisar procedure..."
            value={searchValue}
            onValueChange={setSearchValue}
            onKeyDown={(e) => {
              if (e.key === "Enter" && filteredProcedures.length === 1) {
                handleSelect(filteredProcedures[0]);
                e.preventDefault();
              }
            }}
          />
          <CommandList>
            <CommandEmpty>
              <div className="py-3 px-2 text-center space-y-3">
                <p className="text-sm text-muted-foreground leading-relaxed">
                  Procedure não encontrado. Deseja cadastrar{" "}
                  <span className="font-semibold text-foreground">
                    &quot;{searchValue.trim()}&quot;
                  </span>{" "}
                  ou quer sugestões para substituir?
                </p>
                <div className="flex flex-col gap-2 mt-2">
                  {canCreateNew && searchValue.trim().length >= 2 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="gap-2 border-dashed border-primary/40 text-primary hover:border-primary hover:bg-primary/5 w-full"
                      onClick={() => {
                        onCreateNew!(searchValue.trim());
                        setOpen(false);
                        setSearchValue("");
                      }}
                    >
                      <PlusCircle className="h-4 w-4" />
                      Cadastrar &quot;{searchValue.trim()}&quot;
                    </Button>
                  )}
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    className="gap-2 w-full bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200"
                    onClick={() => {
                      // Placeholder for future AI suggestion feature
                      setSearchValue("");
                    }}
                  >
                    <Search className="h-4 w-4" />
                    Buscar sugestões para substituir
                  </Button>
                </div>
              </div>
            </CommandEmpty>

            {/* Group by category */}
            {["MANUAL", "ELETRO", "TERMO_FOTO", "EENM", "OUTROS"].map(
              (category) => {
                const items = filteredProcedures.filter(
                  (p) => p.category === category,
                );
                if (items.length === 0) return null;

                const colorClass =
                  CATEGORY_COLORS[category] || CATEGORY_COLORS.OUTROS;

                return (
                  <CommandGroup
                    key={category}
                    heading={
                      <div className="flex items-center gap-2">
                        <Badge className={colorClass}>{category}</Badge>
                      </div>
                    }
                  >
                    {items.slice(0, 8).map((procedure) => (
                      <CommandItem
                        key={procedure.code}
                        value={procedure.code}
                        onSelect={() => handleSelect(procedure)}
                        className="flex items-center gap-3 p-2 cursor-pointer"
                      >
                        <div className="flex-1 flex flex-col">
                          <span className="font-medium">{procedure.name}</span>
                          <div className="flex items-center gap-2 mt-0.5">
                            <Badge
                              variant="outline"
                              className={colorClass}
                            >
                              {procedure.category}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {procedure.code}
                            </span>
                          </div>
                          {procedure.description && (
                            <span className="text-xs text-muted-foreground mt-1 line-clamp-1">
                              {procedure.description}
                            </span>
                          )}
                        </div>
                        {procedure.equipment && procedure.equipment.length > 0 && (
                          <div className="flex flex-wrap gap-1">
                            {procedure.equipment.slice(0, 2).map((eq) => (
                              <Badge
                                key={eq}
                                variant="secondary"
                                className="text-xs"
                              >
                                {eq}
                              </Badge>
                            ))}
                          </div>
                        )}
                      </CommandItem>
                    ))}
                  </CommandGroup>
                );
              },
            )}

            {canCreateNew && searchValue.trim().length >= 2 &&
              filteredProcedures.length > 0 && (
                <div className="border-t p-2">
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="w-full gap-2 text-primary hover:text-primary hover:bg-primary/5 justify-start"
                    onClick={() => {
                      onCreateNew!(searchValue.trim());
                      setOpen(false);
                      setSearchValue("");
                    }}
                  >
                    <PlusCircle className="h-4 w-4" />
                    Cadastrar &quot;{searchValue.trim()}&quot; como novo procedure
                  </Button>
                </div>
              )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
};
