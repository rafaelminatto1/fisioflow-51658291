import { ChevronLeft, ChevronRight } from 'lucide-react';
import { pageWindow } from '@/lib/pagination/pageWindow';
import { cn } from '@/lib/utils';

export interface PatientsTableFooterProps {
  /** Índice 1-based do primeiro item exibido. */
  rangeStart: number;
  /** Índice 1-based do último item exibido. */
  rangeEnd: number;
  totalCount: number;
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}

export function PatientsTableFooter({
  rangeStart,
  rangeEnd,
  totalCount,
  currentPage,
  totalPages,
  onPageChange,
}: PatientsTableFooterProps) {
  const isFirst = currentPage <= 1;
  const isLast = currentPage >= totalPages;

  return (
    <nav
      className="flex flex-wrap items-center gap-3 px-3.5 py-2.5 text-[11.5px] font-semibold text-muted-foreground"
      aria-label="Paginação de pacientes"
      data-testid="patients-table-footer"
    >
      <p>
        Mostrando{' '}
        <b className="tabular-nums text-foreground">
          {rangeStart}–{rangeEnd}
        </b>{' '}
        de <b className="tabular-nums text-foreground">{totalCount}</b>{' '}
        {totalCount === 1 ? 'paciente' : 'pacientes'}
      </p>

      {totalPages > 1 ? (
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => onPageChange(currentPage - 1)}
            disabled={isFirst}
            aria-label="Página anterior"
            className="flex h-7 min-w-7 items-center justify-center rounded-lg border border-border bg-card px-2 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
          </button>

          {pageWindow(currentPage, totalPages).map((page, index) =>
            page === null ? (
              <span key={`gap-${index}`} className="px-1" aria-hidden>
                …
              </span>
            ) : (
              <button
                key={page}
                type="button"
                onClick={() => onPageChange(page)}
                aria-current={page === currentPage ? 'page' : undefined}
                className={cn(
                  'flex h-7 min-w-7 items-center justify-center rounded-lg border px-2 font-bold tabular-nums',
                  page === currentPage
                    ? 'border-primary bg-primary text-primary-foreground'
                    : 'border-border bg-card hover:border-primary/40 hover:text-primary'
                )}
              >
                {page}
              </button>
            )
          )}

          <button
            type="button"
            onClick={() => onPageChange(currentPage + 1)}
            disabled={isLast}
            aria-label="Próxima página"
            className="flex h-7 min-w-7 items-center justify-center rounded-lg border border-border bg-card px-2 disabled:opacity-40"
          >
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      ) : null}
    </nav>
  );
}
