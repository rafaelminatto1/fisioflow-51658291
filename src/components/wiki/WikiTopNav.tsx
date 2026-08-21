/**
 * WikiTopNav - Navegação da Biblioteca Clínica.
 *
 * IA enxuta: 4 destinos primários + menu "Mais" para uso esporádico/admin.
 * Categorias, tags e acesso rápido migraram para a view "Acervo".
 */

import {
  BookOpen,
  Brain,
  Home,
  Languages,
  Library,
  MoreHorizontal,
  ShieldCheck,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';

export type WikiNavView =
  | 'dashboard'
  | 'acervo'
  | 'knowledge-hub'
  | 'ai-hub'
  | 'papers'
  | 'journal-club'
  | 'dictionary'
  | 'curation'
  | 'page';

const EVIDENCE_VIEWS: WikiNavView[] = ['knowledge-hub', 'papers', 'journal-club'];

const PRIMARY_TABS: {
  id: Exclude<WikiNavView, 'page'>;
  label: string;
  icon: typeof Home;
  matches?: WikiNavView[];
}[] = [
  { id: 'dashboard', label: 'Início', icon: Home },
  { id: 'acervo', label: 'Acervo', icon: Library },
  {
    id: 'knowledge-hub',
    label: 'Evidência',
    icon: BookOpen,
    matches: EVIDENCE_VIEWS,
  },
  { id: 'ai-hub', label: 'FisioBrain', icon: Brain },
];

interface WikiTopNavProps {
  activeView: WikiNavView;
  onSelect: (view: Exclude<WikiNavView, 'page'>) => void;
  showCuration?: boolean;
  triageCount?: number;
}

export function WikiTopNav({
  activeView,
  onSelect,
  showCuration = false,
  triageCount = 0,
}: WikiTopNavProps) {
  const secondaryActive = activeView === 'dictionary' || activeView === 'curation';

  return (
    <nav
      aria-label="Seções da Biblioteca Clínica"
      className="sticky top-0 z-30 -mx-2 mb-4 border-b border-border bg-background px-2 sm:-mx-4 sm:px-4 md:-mx-6 md:px-6"
    >
      {/* Em telas estreitas as abas quebram em duas linhas. Antes usavamos scroll
          horizontal com a barra escondida: em 375px isso deixava FisioBrain e
          "Mais" fora da tela, sem nenhuma pista de que existiam. */}
      <div className="flex flex-wrap items-center gap-1 sm:flex-nowrap sm:overflow-x-auto sm:[scrollbar-width:none] sm:[&::-webkit-scrollbar]:hidden">
        {PRIMARY_TABS.map(({ id, label, icon: Icon, matches }) => {
          const isActive = (matches ?? [id]).includes(activeView);
          return (
            <button
              key={id}
              type="button"
              onClick={() => onSelect(id)}
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'flex shrink-0 items-center gap-2 rounded-t-md border-b-2 px-3 py-2.5 text-sm font-semibold transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
                isActive
                  ? 'border-sky-500 text-foreground'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              <Icon
                className={cn(
                  'h-4 w-4',
                  isActive ? 'text-sky-600 dark:text-sky-400' : 'text-muted-foreground'
                )}
              />
              {label}
            </button>
          );
        })}

        <div className="shrink-0 py-1 sm:ml-auto sm:pl-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label="Mais seções"
                className={cn(
                  'h-8 gap-1.5 rounded-lg text-sm font-semibold',
                  secondaryActive
                    ? 'bg-sky-50 dark:bg-sky-950/30 text-sky-700 dark:text-sky-300'
                    : 'text-muted-foreground hover:text-foreground'
                )}
              >
                <MoreHorizontal className="h-4 w-4" />
                <span className="hidden sm:inline">Mais</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem onClick={() => onSelect('dictionary')}>
                <Languages className="mr-2 h-4 w-4 text-muted-foreground" />
                Dicionário de termos
              </DropdownMenuItem>
              {showCuration ? (
                <DropdownMenuItem onClick={() => onSelect('curation')}>
                  <ShieldCheck className="mr-2 h-4 w-4 text-muted-foreground" />
                  Gestão da Biblioteca
                  {triageCount > 0 ? (
                    <span className="ml-auto rounded-md bg-amber-100 px-1.5 text-xs font-bold text-amber-700 dark:text-amber-300">
                      {triageCount}
                    </span>
                  ) : null}
                </DropdownMenuItem>
              ) : null}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </nav>
  );
}
