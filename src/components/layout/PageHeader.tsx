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
    <header className={cn('mb-6 flex flex-col gap-4 border-b border-border pb-5', className)}>
      {breadcrumb && breadcrumb.length > 0 && (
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
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-3">
            {Icon && (
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/15 bg-primary/10 text-primary">
                <Icon className="w-6 h-6" />
              </div>
            )}
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-foreground md:text-[1.75rem]">
                {title}
              </h1>
              {supportingText && (
                <p className="mt-1 max-w-3xl text-sm font-medium text-muted-foreground">
                  {supportingText}
                </p>
              )}
            </div>
          </div>
        </div>

        {actions && (
          <div className="flex items-center gap-3 self-end md:self-center">{actions}</div>
        )}
      </div>
      {children}
    </header>
  );
};
