import type React from 'react';
import { ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface PageHeaderProps {
  title: React.ReactNode;
  subtitle?: string;
  description?: string;
  icon?: React.ElementType;
  actions?: React.ReactNode;
  breadcrumb?: Array<{ label: string; href?: string }>;
  children?: React.ReactNode;
  className?: string;
}

export const PageHeader: React.FC<PageHeaderProps> = ({
  title,
  subtitle,
  description,
  icon: Icon,
  actions,
  breadcrumb,
  children,
  className,
}) => {
  const supportingText = description ?? subtitle;

  return (
    <header className={cn('mb-3 flex flex-col gap-2.5 border-b border-border/40 pb-2.5', className)}>
      {breadcrumb && breadcrumb.length > 1 && (
        <nav
          aria-label="Navegação estrutural"
          className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-muted-foreground"
        >
          {breadcrumb.map((item, index) => (
            <div key={`${item.label}-${index}`} className="flex items-center gap-1.5">
              {index > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}
              {item.href ? (
                <Link
                  to={item.href}
                  className="rounded-sm hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {item.label}
                </Link>
              ) : (
                <span aria-current={index === breadcrumb.length - 1 ? 'page' : undefined}>
                  {item.label}
                </span>
              )}
            </div>
          ))}
        </nav>
      )}
      {/* `lg` e nao `md`: a partir de 768px o cabecalho ja virava linha, mas
          titulo + tres botoes de acao nao cabem nessa largura -- a coluna do
          titulo era espremida ate zero e o subtitulo quebrava uma palavra por
          linha. Ate 1024px as acoes ficam embaixo. */}
      <div className="flex flex-col justify-between gap-3 lg:flex-row lg:items-start">
        {/* `flex-1` junto do `min-w-0`: sozinho, o `min-w-0` deixa esta coluna
            encolher ate a largura zero quando as acoes a direita sao largas, e o
            titulo passa a quebrar uma palavra por linha. O `flex-1` faz a coluna
            reivindicar o espaco que sobra. */}
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex items-start gap-3">
            {Icon && (
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/15 bg-primary/10 text-primary mt-0.5">
                <Icon className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-foreground md:text-[1.75rem] leading-tight">
                {title}
              </h1>
              {supportingText && (
                <p className="mt-0.5 max-w-3xl text-xs sm:text-sm font-medium text-muted-foreground">
                  {supportingText}
                </p>
              )}
              {children && (
                <div className="mt-2.5 flex items-center">
                  {children}
                </div>
              )}
            </div>
          </div>
        </div>

        {actions && (
          <div className="mt-0.5 flex shrink-0 flex-wrap items-center gap-2.5 self-end lg:self-start">{actions}</div>
        )}
      </div>
    </header>
  );
};
