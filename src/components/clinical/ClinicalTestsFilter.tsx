import type { RefObject } from "react";
import { ChevronDown, Search, X } from "lucide-react";

interface ClinicalTestsFilterProps {
  searchTerm: string;
  onSearchChange: (value: string) => void;
  activeFilter: string;
  onFilterChange: (filter: string) => void;
  categories: readonly string[];
  joints: readonly string[];
  totalCount: number;
  filteredCount: number;
  inputRef?: RefObject<HTMLInputElement | null>;
}

function FilterChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`h-10 shrink-0 rounded-full border px-3.5 text-xs font-extrabold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500 focus-visible:ring-offset-2 md:h-[30px] ${
        active
          ? "border-sky-500 bg-sky-500 text-white"
          : "border-slate-200 bg-white text-slate-600 hover:border-sky-300 hover:text-sky-700"
      }`}
    >
      {label}
    </button>
  );
}

export function ClinicalTestsFilter({
  searchTerm,
  onSearchChange,
  activeFilter,
  onFilterChange,
  categories,
  joints,
  totalCount,
  filteredCount,
  inputRef,
}: ClinicalTestsFilterProps) {
  const activeRegion = joints.includes(activeFilter) ? activeFilter : "Todos";

  return (
    <section
      aria-label="Busca e filtros da biblioteca"
      className="rounded-xl border border-slate-200 bg-slate-50/70 p-2.5 md:px-3 md:py-2"
    >
      <div className="flex flex-col gap-2 md:flex-row md:items-center">
        <div className="flex min-w-0 items-baseline gap-2.5">
          <h2 className="text-sm font-extrabold tracking-tight text-slate-800">Filtros</h2>
          <span className="shrink-0 text-[11px] font-bold tabular-nums text-slate-500">
            {filteredCount === totalCount
              ? `${totalCount} testes`
              : `${filteredCount} de ${totalCount} testes`}
          </span>
        </div>

        <div className="relative w-full md:ml-auto md:w-[360px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            ref={inputRef}
            id="search-clinical-tests"
            name="search-clinical-tests"
            type="search"
            placeholder="Buscar teste, patologia ou articulação..."
            className="h-10 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-16 text-xs font-semibold text-slate-800 outline-none transition focus:border-sky-400 focus:ring-4 focus:ring-sky-500/10 md:h-8"
            value={searchTerm}
            onChange={(event) => onSearchChange(event.target.value)}
          />
          {searchTerm ? (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              aria-label="Limpar busca"
              className="absolute right-8 top-1/2 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          ) : null}
          <kbd className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded border border-slate-200 bg-slate-50 px-1.5 py-0.5 font-sans text-[10px] font-black text-slate-400">
            /
          </kbd>
        </div>
      </div>

      <div className="mt-2 flex flex-col gap-2 md:flex-row md:items-center md:gap-3">
        <div
          className="flex min-w-0 flex-wrap items-center gap-1"
          role="group"
          aria-label="Categorias"
        >
          <span className="mr-1 hidden text-[9px] font-black uppercase tracking-[0.14em] text-slate-400 lg:inline">
            Categorias
          </span>
          {categories.map((category) => (
            <FilterChip
              key={category}
              label={category === "Todos" ? "Todas" : category}
              active={activeFilter === category}
              onClick={() => onFilterChange(category)}
            />
          ))}
        </div>

        <label className="relative block w-full md:ml-auto md:w-[190px]">
          <span className="sr-only">Região anatômica</span>
          <select
            aria-label="Região anatômica"
            value={activeRegion}
            onChange={(event) => onFilterChange(event.target.value)}
            className="h-10 w-full appearance-none rounded-lg border border-slate-200 bg-white pl-3 pr-8 text-xs font-bold text-slate-700 outline-none transition hover:border-sky-300 focus:border-sky-400 focus:ring-2 focus:ring-sky-500/15 md:h-[30px]"
          >
            <option value="Todos">Todas as regiões</option>
            {joints
              .filter((joint) => joint !== "Todos")
              .map((joint) => (
                <option key={joint} value={joint}>
                  {joint}
                </option>
              ))}
          </select>
          <ChevronDown className="pointer-events-none absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
        </label>
      </div>
    </section>
  );
}
