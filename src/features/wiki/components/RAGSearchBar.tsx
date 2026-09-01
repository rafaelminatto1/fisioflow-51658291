// oxlint-disable no-unused-vars
// oxlint-disable no-unterminated-regex
// oxlint-disable-next-line no-unterminated-regex
import React, { useState, useEffect, useRef } from "react";
import { Search, X, Loader2, Sparkles, Filter, ChevronDown } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { articlesApi, articleHelpers } from "@/features/wiki/services/articlesApi";
import type {
  ArticleKind,
  ArticleSearchParams,
  ArticleSearchResult,
  ArticleSearchResponse,
  ArticleVisibility,
  EditorialStatus,
} from "@/features/wiki/types/articles";

/**
 * O multi-select devolve os valores escolhidos unidos por virgula. As opcoes
 * saem da propria uniao de tipos, entao restringir aqui e seguro — e deixa a
 * conversao num lugar so, em vez de um cast solto em cada filtro.
 */
function listaDeFiltro<T extends string>(v: string): T[] | undefined {
  return v ? (v.split(",") as T[]) : undefined;
}

interface RAGSearchBarProps {
  onSearch?: (params: ArticleSearchParams) => void;
  onResultClick?: (result: ArticleSearchResult) => void;
  className?: string;
  placeholder?: string;
}

function renderResults(results: ArticleSearchResult[], query: string, onResultClick?: (result: ArticleSearchResult) => void) {
  if (results.length > 0) {
    return (
      <ScrollArea className="max-h-96">
        <div className="divide-y divide-slate-100">
          {results.map((result) => (
            <button
              type="button"
              key={result.id}
              onClick={() => onResultClick?.(result)}
              onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onResultClick?.(result); } }}
              tabIndex={0}
              className="group relative p-5 rounded-xl border border-slate-200 hover:border-blue-300 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 cursor-pointer bg-white"
            >
              <div className="flex items-start gap-3">
                <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center">
                  {articleHelpers.getKindIcon(result.kind)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="secondary">{articleHelpers.getKindLabel(result.kind)}</Badge>
                    {/* Nulos quando o item do indice nao casa com artigo desta
                        organizacao — sem badge e melhor que badge vazio. */}
                    {result.editorial_status && (
                      <Badge
                        variant="outline"
                        className={articleHelpers.getEditorialStatusColor(result.editorial_status)}
                      >
                        {articleHelpers.getEditorialStatusLabel(result.editorial_status)}
                      </Badge>
                    )}
                    {result.visibility && (
                      <Badge
                        variant="outline"
                        className={articleHelpers.getVisibilityColor(result.visibility)}
                      >
                        {articleHelpers.getVisibilityLabel(result.visibility)}
                      </Badge>
                    )}
                  </div>
                  <h3 className="font-semibold text-slate-900 mb-1 line-clamp-2 group-hover:text-blue-700 transition-colors">
                    {result.title}
                  </h3>
                  <p className="text-sm text-slate-500 line-clamp-2 mb-3">{result.snippet}</p>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    {result.highlights.length > 0 && (
                      <span className="flex items-center gap-1">
                        <Sparkles className="h-3 w-3" />
                        {result.highlights.length} trecho{result.highlights.length > 1 ? "s" : ""}
                      </span>
                    )}
                    <span>Score: {(result.score * 100).toFixed(0)}%</span>
                  </div>
                </div>
              </div>
            </button>
          ))}
        </div>
      </ScrollArea>
    );
  }
  return (
    <div className="p-8 text-center">
      <Search className="h-12 w-12 mx-auto text-slate-300 mb-3" />
      <p className="text-slate-500">Nenhum resultado encontrado para "{query}"</p>
      <p className="text-sm text-slate-400 mt-1">Tente termos diferentes ou ajuste os filtros</p>
    </div>
  );
}

const FilterSelect = ({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) => (
  <div>
    <Label className="block text-sm font-medium text-slate-700 mb-1">{label}</Label>
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger className="h-9">
        <SelectValue placeholder="Selecione" />
      </SelectTrigger>
      <SelectContent>
        {options.map((opt) => (
          <SelectItem key={opt.value} value={opt.value}>
            {opt.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  </div>
);

export function RAGSearchBar({
  onSearch,
  onResultClick,
  className = "",
  placeholder = "Busque por 'LCA', 'Ombro', 'Protocolo'...",
}: RAGSearchBarProps) {
  const [query, setQuery] = useState("");
  const [showResults, setShowResults] = useState(false);
  const [filters, setFilters] = useState<Omit<ArticleSearchParams, "q">>({});
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query);
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  // `onSuccess`/`onError` sairam do useQuery no react-query v5 (aqui roda a
  // 5.101): os callbacks nunca disparavam, entao `results` ficava vazio e a
  // busca nao mostrava nada. Na v5 o estado vem do proprio resultado.
  const searchMutation = useQuery({
    queryKey: ["rag-search", debouncedQuery, filters],
    queryFn: async () => {
      if (!debouncedQuery.trim() || debouncedQuery.length < 2) {
        return { data: [], meta: { searchTimeMs: 0, total: 0 } };
      }
      return articlesApi.search({ q: debouncedQuery, ...filters, limit: 10 });
    },
    enabled: debouncedQuery.length >= 2,
  });

  const results: ArticleSearchResult[] = searchMutation.data?.data ?? [];
  const isSearching = searchMutation.isFetching;

  useEffect(() => {
    if (debouncedQuery.length < 2) {
      setShowResults(false);
      return;
    }
    if (results.length > 0) setShowResults(true);
  }, [debouncedQuery, results.length]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSearch && query.trim()) {
      onSearch({ q: query, ...filters });
    }
  };

  const handleResultClick = (result: ArticleSearchResult) => {
    if (onResultClick) {
      onResultClick(result);
    }
    setShowResults(false);
    setQuery("");
  };

  const handleFilterChange = (key: keyof typeof filters, value: any) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleClearFilters = () => {
    setFilters({});
  };

  const kindOptions = [
    { value: "pdf", label: "PDF" },
    { value: "protocol", label: "Protocolo" },
    { value: "presentation", label: "Apresentação" },
    { value: "link", label: "Link" },
    { value: "note", label: "Nota" },
  ];

  const visibilityOptions = [
    { value: "public", label: "Público" },
    { value: "org", label: "Organização" },
    { value: "patient", label: "Paciente" },
  ];

  const statusOptions = [
    { value: "draft", label: "Rascunho" },
    { value: "triage", label: "Triagem" },
    { value: "clinical_review", label: "Revisão Clínica" },
    { value: "approved", label: "Aprovado" },
    { value: "published", label: "Publicado" },
    { value: "review_due", label: "Revisão Vencida" },
    { value: "archived", label: "Arquivado" },
  ];

  const scopeOptions = [
    { value: "mine", label: "Meus" },
    { value: "reviewing", label: "Em Revisão" },
    { value: "published", label: "Publicados" },
  ];

  return (
    <div className={`relative ${className}`}>
      <form onSubmit={handleSearch} className="relative">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
          <Input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={placeholder}
            className="pl-12 h-12 rounded-2xl bg-white border-slate-200 shadow-sm focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all text-lg"
            onFocus={() => {
              if (results.length > 0) setShowResults(true);
            }}
            onBlur={() => {
              setTimeout(() => setShowResults(false), 200);
            }}
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setShowResults(false);
              }}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
              aria-label="Limpar busca"
            >
              <X className="h-5 w-5" />
            </button>
          )}
          {isSearching && (
            <Loader2 className="absolute right-12 top-1/2 -translate-y-1/2 h-5 w-5 text-blue-500 animate-spin" />
          )}
        </div>

        <Popover>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              size="sm"
              className="ml-2 h-12 px-4 rounded-xl border-slate-200 bg-white shadow-sm hover:bg-slate-50"
            >
              <Filter className="h-4 w-4 mr-2" />
              <span className="hidden sm:inline">Filtros</span>
              {Object.keys(filters).length > 0 && (
                <Badge variant="secondary" className="ml-1">
                  {Object.keys(filters).length}
                </Badge>
              )}
              <ChevronDown className="h-4 w-4 ml-1" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-80 p-4" side="bottom" align="start">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold">Filtros de Busca</h3>
              <Button variant="ghost" size="sm" onClick={handleClearFilters}>
                Limpar todos
              </Button>
            </div>
            <div className="space-y-4">
              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-1">Tipo de Conteúdo</Label>
                <Select
                  value={filters.kind?.join(",") || ""}
                  onValueChange={(v) => setFilters({ ...filters, kind: listaDeFiltro<ArticleKind>(v) })}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Todos</SelectItem>
                    {kindOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-1">Visibilidade</Label>
                <Select
                  value={filters.visibility?.join(",") || ""}
                  onValueChange={(v) => setFilters({ ...filters, visibility: listaDeFiltro<ArticleVisibility>(v) })}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Todas" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Todas</SelectItem>
                    {visibilityOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label className="block text-sm font-medium text-slate-700 mb-1">Status Editorial</Label>
                <Select
                  value={filters.editorial_status?.join(",") || ""}
                  onValueChange={(v) => setFilters({ ...filters, editorial_status: listaDeFiltro<EditorialStatus>(v) })}
                >
                  <SelectTrigger className="h-9">
                    <SelectValue placeholder="Todos" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Todos</SelectItem>
                    {statusOptions.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </PopoverContent>
        </Popover>
      </form>

      {showResults && (
        <div
          ref={resultsRef}
          className="absolute z-50 mt-2 w-full max-h-96 bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden animate-in fade-in slide-in-from-top-2 duration-200"
        >
          {renderResults(results, handleResultClick, query)}
        </div>
      )}

      <p className="mt-2 text-xs text-slate-400 text-center">
        <kbd className="px-2 py-1 bg-slate-100 rounded text-slate-600">/</kbd> para focar a busca • <kbd className="px-2 py-1 bg-slate-100 rounded text-slate-600">Esc</kbd> para fechar
      </p>
    </div>
  );
}

export function RAGSearchPage({
  onResultClick,
}: {
  onResultClick?: (result: ArticleSearchResult) => void;
}) {
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Omit<ArticleSearchParams, "q">>({});
  const [isLoading, setIsLoading] = useState(false);
  // `setResults` ja era chamado no submit sem que o estado existisse.
  const [results, setResults] = useState<ArticleSearchResult[]>([]);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;

    setIsLoading(true);
    try {
      const response = await articlesApi.search({ q: query, ...filters, limit: 20 });
      setResults(response.data);
    } catch (error) {
      console.error("Search error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const kindOptions = [
    { value: "pdf", label: "PDF" },
    { value: "protocol", label: "Protocolo" },
    { value: "presentation", label: "Apresentação" },
    { value: "link", label: "Link" },
    { value: "note", label: "Nota" },
  ];

  const visibilityOptions = [
    { value: "public", label: "Público" },
    { value: "org", label: "Organização" },
    { value: "patient", label: "Paciente" },
  ];

  const statusOptions = [
    { value: "published", label: "Publicado" },
    { value: "approved", label: "Aprovado" },
    { value: "clinical_review", label: "Revisão" },
    { value: "triage", label: "Triagem" },
    { value: "draft", label: "Rascunho" },
  ];

  return (
    <div className="container mx-auto p-6 max-w-4xl space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Busca Semântica (RAG)</h1>
          <p className="text-slate-500 mt-1">Busque por significado, não apenas palavras-chave</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-sm text-slate-500">{results.length} resultado{results.length !== 1 ? "s" : ""}</span>
        </div>
      </div>

      <form onSubmit={handleSearch} className="relative mb-8">
        <div className="relative">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-slate-400" />
          <Input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Busque por 'LCA', 'Ombro', 'Protocolo'..."
            className="pl-12 h-12 rounded-2xl bg-white border-slate-200 shadow-sm focus:ring-4 focus:ring-blue-500/5 focus:border-blue-500 transition-all text-lg"
          />
        </div>
      </form>

      <div className="flex flex-wrap gap-2 mb-6">
        <span className="text-sm font-medium text-slate-700">Filtros:</span>
        <Select
          value={filters.kind?.join(",") || ""}
          onValueChange={(v) => setFilters({ ...filters, kind: listaDeFiltro<ArticleKind>(v) })}
        >
          <SelectTrigger className="h-9 w-auto">
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Todos</SelectItem>
            {kindOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.visibility?.join(",") || ""}
          onValueChange={(v) => setFilters({ ...filters, visibility: listaDeFiltro<ArticleVisibility>(v) })}
        >
          <SelectTrigger className="h-9 w-auto">
            <SelectValue placeholder="Visibilidade" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Todas</SelectItem>
            {visibilityOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={filters.editorial_status?.join(",") || ""}
          onValueChange={(v) => setFilters({ ...filters, editorial_status: listaDeFiltro<EditorialStatus>(v) })}
        >
          <SelectTrigger className="h-9 w-auto">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Todos</SelectItem>
            {statusOptions.map((opt) => (
              <SelectItem key={opt.value} value={opt.value}>
                {opt.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <div className="animate-pulse space-y-4">
          {[1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="h-24 bg-slate-100 rounded-xl" />
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {query && results.length === 0 && !isLoading && (
            <div className="text-center py-12">
              <Search className="h-16 w-16 mx-auto text-slate-300 mb-3" />
              <h3 className="text-xl font-semibold text-slate-900 mb-2">Nenhum resultado encontrado</h3>
              <p className="text-slate-500">Tente ajustar sua busca ou filtros</p>
            </div>
          )}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {results.map((result) => (
              <button
                type="button"
                key={result.id}
                onClick={() => onResultClick?.(result)}
                onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); onResultClick?.(result); } }}
                tabIndex={0}
                className="group relative p-5 rounded-xl border border-slate-200 hover:border-blue-300 hover:shadow-lg hover:-translate-y-1 transition-all duration-300 cursor-pointer bg-white"
              >
                <div className="flex items-start gap-3">
                  <div className="flex-shrink-0 w-12 h-12 rounded-lg bg-slate-100 flex items-center justify-center">
                    {articleHelpers.getKindIcon(result.kind)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant="secondary">{articleHelpers.getKindLabel(result.kind)}</Badge>
                      {result.editorial_status && (
                        <Badge
                          variant="outline"
                          className={articleHelpers.getEditorialStatusColor(result.editorial_status)}
                        >
                          {articleHelpers.getEditorialStatusLabel(result.editorial_status)}
                        </Badge>
                      )}
                      {result.visibility && (
                        <Badge
                          variant="outline"
                          className={articleHelpers.getVisibilityColor(result.visibility)}
                        >
                          {articleHelpers.getVisibilityLabel(result.visibility)}
                        </Badge>
                      )}
                    </div>
                    <h3 className="font-semibold text-slate-900 mb-1 line-clamp-2 group-hover:text-blue-700 transition-colors">
                      {result.title}
                    </h3>
                    <p className="text-sm text-slate-500 line-clamp-2 mb-3">{result.snippet}</p>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      {result.highlights.length > 0 && (() => {
                        const plural = result.highlights.length > 1 ? "s" : "";
                        const highlightsText = `${result.highlights.length} trecho${plural}`;
                        return (
                          <span className="flex items-center gap-1">
                            <Sparkles className="h-3 w-3" />
                            {highlightsText}
                          </span>
                        );
                      })()}
                      <span>Score: {(result.score * 100).toFixed(0)}%</span>
                    </div>
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
