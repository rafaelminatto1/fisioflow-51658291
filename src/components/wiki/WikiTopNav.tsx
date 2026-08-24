/**
 * WikiTopNav - Navegação Superior Consolidada para a Wiki Clínica
 * Abas claras e sem redundância: Guias & Protocolos, Artigos & Evidências, Trilhas, FisioBrain e Recursos.
 */

import React, { useMemo } from "react";
import {
  Folder,
  File,
  Star,
  Clock,
  Library,
  Pin,
  FileText,
  Languages,
  Activity,
  BookOpen,
  ShieldCheck,
  Users,
  ChevronDown,
  Sparkles,
  GitBranch,
} from "lucide-react";
import { cn } from "@/lib/utils";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuSubContent,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { WikiPage, WikiCategory } from "@/types/wiki";
import { getEvidenceTree, isEvidencePage } from "@/features/wiki/utils/evidenceTrails";

export type WikiNavView =
  | "dashboard" // Guias & Protocolos
  | "articles" // Artigos & Evidências
  | "trails" // Trilhas de Tratamento
  | "ai-hub" // FisioBrain AI
  | "dictionary" // Dicionário
  | "journal-club" // Journal Club
  | "curation" // Curadoria & Triagem
  | "page"; // Página específica aberta

interface WikiTopNavProps {
  activeView: WikiNavView;
  pages: WikiPage[];
  categories: WikiCategory[];
  selectedPageId?: string;
  onPageSelect: (page: WikiPage) => void;
  onCreatePage: () => void;
  onViewChange: (view: WikiNavView) => void;
  showCuration?: boolean;
  onTagSelect?: (tag: string) => void;
}

export function WikiTopNav({
  activeView,
  pages,
  categories,
  onPageSelect,
  onViewChange,
  showCuration = false,
  onTagSelect,
}: WikiTopNavProps) {
  const evidenceTree = useMemo(() => getEvidenceTree(pages), [pages]);
  const generalPages = useMemo(
    () => pages.filter((page) => !isEvidencePage(page)),
    [pages],
  );

  // Pinned Pages
  const pinned = useMemo(
    () => generalPages.filter((p) => p.is_pinned).slice(0, 5),
    [generalPages],
  );

  // Favorites
  const favorites = useMemo(
    () =>
      generalPages.filter((p) => p.view_count > 10 && !p.is_pinned).slice(0, 5),
    [generalPages],
  );

  // Recents
  const recents = useMemo(
    () =>
      [...generalPages]
        .sort((a, b) => {
          const dateA =
            (a.updated_at as any)?.toDate?.() || new Date(a.updated_at as any);
          const dateB =
            (b.updated_at as any)?.toDate?.() || new Date(b.updated_at as any);
          return dateB.getTime() - dateA.getTime();
        })
        .slice(0, 5),
    [generalPages],
  );

  // Tags
  const allTags = useMemo(() => {
    const counts: Record<string, number> = {};
    generalPages.forEach((p) =>
      p.tags?.forEach((t) => (counts[t] = (counts[t] || 0) + 1)),
    );
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10);
  }, [generalPages]);

  // Build tree structure
  const pageTree = useMemo(() => {
    const byCategory: Record<string, WikiPage[]> = {};
    generalPages.forEach((page) => {
      const cat = page.category || "uncategorized";
      if (!byCategory[cat]) byCategory[cat] = [];
      byCategory[cat].push(page);
    });
    return byCategory;
  }, [generalPages]);

  return (
    <nav
      aria-label="Navegação da Biblioteca Clínica"
      className="sticky top-0 z-30 w-full border-b border-slate-200 bg-white shadow-xs"
    >
      <div className="flex min-h-14 items-center justify-between gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {/* Main 5 Pillars Nav */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* 1. Guias & Protocolos */}
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "gap-2 font-bold font-display rounded-xl transition-all duration-200 text-xs sm:text-sm",
              activeView === "dashboard"
                ? "bg-blue-50 text-blue-700 font-extrabold"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
            onClick={() => onViewChange("dashboard")}
            aria-label="Guias e Protocolos da Clínica"
            aria-current={activeView === "dashboard" ? "page" : undefined}
          >
            <FileText
              className={cn(
                "h-4 w-4",
                activeView === "dashboard" ? "text-blue-700" : "text-slate-500",
              )}
            />
            <span>Guias & Protocolos</span>
          </Button>

          {/* 2. Artigos & Evidências (Central Científica) */}
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "gap-2 font-bold font-display rounded-xl transition-all duration-200 text-xs sm:text-sm",
              activeView === "articles"
                ? "bg-blue-50 text-blue-700 font-extrabold"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
            onClick={() => onViewChange("articles")}
            aria-label="Artigos e Evidências Clínicas"
            aria-current={activeView === "articles" ? "page" : undefined}
          >
            <BookOpen
              className={cn(
                "h-4 w-4",
                activeView === "articles" ? "text-blue-700" : "text-slate-500",
              )}
            />
            <span>Artigos & Evidências</span>
          </Button>

          {/* 3. Trilhas de Tratamento */}
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "gap-2 font-bold font-display rounded-xl transition-all duration-200 text-xs sm:text-sm",
              activeView === "trails"
                ? "bg-blue-50 text-blue-700 font-extrabold"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
            onClick={() => onViewChange("trails")}
            aria-label="Trilhas Clínicas"
            aria-current={activeView === "trails" ? "page" : undefined}
          >
            <GitBranch
              className={cn(
                "h-4 w-4",
                activeView === "trails" ? "text-blue-700" : "text-slate-500",
              )}
            />
            <span>Trilhas Clínicas</span>
          </Button>

          {/* 4. FisioBrain AI */}
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "gap-2 font-bold font-display rounded-xl transition-all duration-200 text-xs sm:text-sm",
              activeView === "ai-hub"
                ? "bg-blue-50 text-blue-700 font-extrabold"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
            )}
            onClick={() => onViewChange("ai-hub")}
            aria-label="FisioBrain Assistente Clínico"
            aria-current={activeView === "ai-hub" ? "page" : undefined}
          >
            <Activity
              className={cn(
                "h-4 w-4",
                activeView === "ai-hub" ? "text-blue-700" : "text-slate-500",
              )}
            />
            <span>FisioBrain AI</span>
          </Button>

          {/* 5. Recursos de Apoio (Dicionário & Journal Club) */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className={cn(
                  "gap-1.5 font-bold font-display rounded-xl transition-all duration-200 text-xs sm:text-sm",
                  ["dictionary", "journal-club"].includes(activeView)
                    ? "bg-blue-50 text-blue-700 font-extrabold"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                )}
              >
                <Languages className="h-4 w-4 text-slate-500" />
                <span>Recursos</span>
                <ChevronDown className="h-3 w-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-56 rounded-xl p-1.5">
              <DropdownMenuItem
                onClick={() => onViewChange("dictionary")}
                className="cursor-pointer gap-2.5 rounded-lg py-2 font-medium"
              >
                <Languages className="h-4 w-4 text-blue-600" />
                <div>
                  <p className="text-xs font-bold text-slate-800">Dicionário de Termos</p>
                  <p className="text-[10px] text-slate-500">Terminologia e testes clínicos</p>
                </div>
              </DropdownMenuItem>
              <DropdownMenuItem
                onClick={() => onViewChange("journal-club")}
                className="cursor-pointer gap-2.5 rounded-lg py-2 font-medium"
              >
                <Users className="h-4 w-4 text-blue-600" />
                <div>
                  <p className="text-xs font-bold text-slate-800">Journal Club</p>
                  <p className="text-[10px] text-slate-500">Debates e clubes de revista</p>
                </div>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* 6. Curadoria & Qualidade (Admin/Curador) */}
          {showCuration && (
            <Button
              variant="ghost"
              size="sm"
              className={cn(
                "gap-2 rounded-xl font-display font-bold transition-colors text-xs sm:text-sm",
                activeView === "curation"
                  ? "bg-blue-50 text-blue-700 font-extrabold"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
              )}
              onClick={() => onViewChange("curation")}
              aria-label="Curadoria e Qualidade"
              aria-current={activeView === "curation" ? "page" : undefined}
            >
              <ShieldCheck className="h-4 w-4 text-amber-600" />
              <span>Curadoria & Qualidade</span>
            </Button>
          )}
        </div>

        {/* Right Side: Explorar & Acesso Rápido */}
        <div className="flex shrink-0 items-center gap-1.5">
          {/* Explorar Categorias */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0 gap-1.5 rounded-xl font-bold text-xs text-slate-600 hover:bg-slate-100"
              >
                <Folder className="h-3.5 w-3.5 text-blue-600" />
                <span className="hidden md:inline">Categorias</span>
                <ChevronDown className="h-3 w-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 rounded-xl p-1.5">
              <DropdownMenuLabel className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Especialidades
              </DropdownMenuLabel>
              {categories.map((category) => {
                const categoryPages = pageTree[category.id] || [];
                if (categoryPages.length === 0) return null;
                return (
                  <DropdownMenuSub key={category.id}>
                    <DropdownMenuSubTrigger className="text-xs font-semibold">
                      <Folder className="mr-2 h-3.5 w-3.5 text-blue-600" />
                      {category.name}
                    </DropdownMenuSubTrigger>
                    <DropdownMenuSubContent className="w-64 rounded-xl p-1">
                      {categoryPages.map((page) => (
                        <DropdownMenuItem
                          key={page.id}
                          onClick={() => onPageSelect(page)}
                          className="text-xs"
                        >
                          <File className="mr-2 h-3.5 w-3.5 opacity-70" />
                          <span className="truncate">{page.title}</span>
                        </DropdownMenuItem>
                      ))}
                    </DropdownMenuSubContent>
                  </DropdownMenuSub>
                );
              })}

              {pageTree.uncategorized && pageTree.uncategorized.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Geral
                  </DropdownMenuLabel>
                  {pageTree.uncategorized.slice(0, 5).map((page) => (
                    <DropdownMenuItem
                      key={page.id}
                      onClick={() => onPageSelect(page)}
                      className="text-xs"
                    >
                      <File className="mr-2 h-3.5 w-3.5 opacity-70" />
                      <span className="truncate">{page.title}</span>
                    </DropdownMenuItem>
                  ))}
                </>
              )}

              {allTags.length > 0 && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuLabel className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                    Tags Clínicas
                  </DropdownMenuLabel>
                  <div className="p-2 flex flex-wrap gap-1">
                    {allTags.map(([tag]) => (
                      <Badge
                        key={tag}
                        variant="outline"
                        className="text-[10px] px-1.5 py-0 cursor-pointer bg-slate-50 hover:bg-blue-50 hover:text-blue-700 transition-colors"
                        onClick={() => onTagSelect?.(tag)}
                      >
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Acesso Rápido */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="shrink-0 gap-1.5 rounded-xl font-bold text-xs text-slate-600 hover:bg-slate-100"
              >
                <Clock className="h-3.5 w-3.5 text-slate-500" />
                <span className="hidden lg:inline">Acesso Rápido</span>
                <ChevronDown className="h-3 w-3 opacity-60" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64 rounded-xl p-1.5">
              {pinned.length > 0 && (
                <>
                  <DropdownMenuLabel className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <Pin className="h-3.5 w-3.5 text-amber-500" /> Fixados
                  </DropdownMenuLabel>
                  {pinned.map((page) => (
                    <DropdownMenuItem
                      key={page.id}
                      onClick={() => onPageSelect(page)}
                      className="text-xs"
                    >
                      <span className="truncate">{page.title}</span>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                </>
              )}
              {favorites.length > 0 && (
                <>
                  <DropdownMenuLabel className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                    <Star className="h-3.5 w-3.5 text-amber-500" /> Mais Acessados
                  </DropdownMenuLabel>
                  {favorites.map((page) => (
                    <DropdownMenuItem
                      key={page.id}
                      onClick={() => onPageSelect(page)}
                      className="text-xs"
                    >
                      <span className="truncate">{page.title}</span>
                    </DropdownMenuItem>
                  ))}
                  <DropdownMenuSeparator />
                </>
              )}
              <DropdownMenuLabel className="flex items-center gap-1.5 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <Clock className="h-3.5 w-3.5 text-slate-400" /> Recentes
              </DropdownMenuLabel>
              {recents.map((page) => (
                <DropdownMenuItem
                  key={page.id}
                  onClick={() => onPageSelect(page)}
                  className="text-xs"
                >
                  <span className="truncate">{page.title}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </nav>
  );
}
