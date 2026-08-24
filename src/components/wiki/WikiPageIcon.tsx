/**
 * O campo `icon` das paginas guarda ora um emoji, ora o *nome* de um icone
 * lucide (ex.: "ClipboardCheck"). Renderizar o valor cru fazia o nome aparecer
 * como texto por cima do titulo da pagina.
 */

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
  const value = icon.trim();
  if (!value) return null;

  if (ICON_NAME_PATTERN.test(value)) {
    const Icon = (LucideIcons as unknown as Record<string, LucideIcon | undefined>)[value];
    // Icones lucide sao objetos forwardRef, nao funcoes — checar por "function"
    // reprovava todos e deixava um quadrado vazio no lugar do icone.
    if (Icon && (typeof Icon === 'function' || typeof Icon === 'object')) {
      return <Icon className={className ?? 'h-8 w-8 text-primary'} aria-hidden="true" />;
    }
    // Nome desconhecido: melhor nao mostrar nada do que vazar a string na UI.
    return null;
  }

  return <span aria-hidden="true">{value}</span>;
}
