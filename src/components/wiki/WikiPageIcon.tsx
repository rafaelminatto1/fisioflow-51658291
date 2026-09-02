/**
 * O campo `icon` das paginas guarda ora um emoji, ora o *nome* de um icone
 * lucide (ex.: "ClipboardCheck"). Renderizar o valor cru fazia o nome aparecer
 * como texto por cima do titulo da pagina.
 */

import { FileText } from 'lucide-react';
import * as LucideIcons from 'lucide-react';
import type { LucideIcon } from 'lucide-react';

const ICON_NAME_PATTERN = /^[A-Z][A-Za-z0-9]*$/;

/**
 * O conteudo da pagina mora em `html_content` (blocos serializados) e, em
 * paginas legadas, em `content` (markdown). Checar so um dos dois faria uma
 * pagina com conteudo real ser exibida como vazia.
 */
export function pageHasContent(page: { content?: string; html_content?: string }): boolean {
  if (page.content?.trim()) return true;
  return Boolean(page.html_content?.replace(/<[^>]*>/g, '').trim());
}

export function WikiPageIcon({ icon, className }: { icon: string; className?: string }) {
  const value = icon?.trim();
  if (!value) return null;

  if (ICON_NAME_PATTERN.test(value)) {
    const Icon = (LucideIcons as unknown as Record<string, LucideIcon | undefined>)[value];
    if (Icon && (typeof Icon === 'function' || (typeof Icon === 'object' && ('$$typeof' in Icon || 'render' in Icon)))) {
      return <Icon className={className ?? 'h-8 w-8 text-primary'} aria-hidden="true" />;
    }
    return <FileText className={className ?? 'h-8 w-8 text-primary'} aria-hidden="true" />;
  }

  return <span aria-hidden="true">{value}</span>;
}
