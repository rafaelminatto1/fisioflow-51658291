/**
 * wikiIconResolver.ts
 * Utilitário centralizado para resolver ícones de páginas Wiki.
 * Converte strings salvas no banco (como "Target") em componentes Lucide.
 * Unico lugar para adicionar/remover mapeamentos.
 */

import React from "react";
import {
  Target,
  Activity,
  BookOpen,
  Folder,
  Zap,
  FileText,
  Stethoscope,
  Heart,
  Dumbbell,
  Brain,
  Scissors,
  Shield,
  GitBranch,
  FlaskConical,
  Microscope,
  Users,
  Star,
  Clipboard,
  ChartLine,
  Bone,
  Footprints,
  Hand,
  Eye,
  Ear,
  Pill,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

/**
 * Mapeamento completo de strings salvas no banco para componentes Lucide.
 * Adicione novos ícones aqui conforme necessário.
 */
export const WIKI_ICON_MAP: Record<string, LucideIcon> = {
  // Usados nas Trilhas Clínicas
  Target,
  Activity,
  BookOpen,
  Folder,
  Zap,
  FileText,
  // Clínicos
  Stethoscope,
  Heart,
  Dumbbell,
  Brain,
  Scissors,
  Shield,
  GitBranch,
  FlaskConical,
  Microscope,
  Users,
  Star,
  Clipboard,
  ChartLine,
  Bone,
  Footprints,
  Hand,
  Eye,
  Ear,
  Pill,
};

const EMOJI_REGEX = /\p{Extended_Pictographic}/u;

export type IconSize = "xs" | "sm" | "md" | "lg";

const SIZE_CLASS: Record<IconSize, string> = {
  xs: "h-3.5 w-3.5",
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-8 w-8",
};

/**
 * Resolve um ícone de página da Wiki para um ReactNode.
 * - Se for emoji → texto
 * - Se for nome de ícone registrado → componente Lucide
 * - Fallback → FileText
 */
export function resolveWikiIcon(
  icon: string | null | undefined,
  size: IconSize = "md",
  className?: string,
): React.ReactNode {
  if (!icon) return React.createElement(FileText, { className: `${SIZE_CLASS[size]} ${className ?? ""}`.trim() });

  if (EMOJI_REGEX.test(icon)) return icon;

  const IconComponent = WIKI_ICON_MAP[icon];
  if (IconComponent) {
    return React.createElement(IconComponent, {
      className: `${SIZE_CLASS[size]} ${className ?? ""}`.trim(),
    });
  }

  // Fallback para strings desconhecidas
  return React.createElement(FileText, { className: `${SIZE_CLASS[size]} ${className ?? ""}`.trim() });
}

/**
 * Verifica se uma string é um ícone Lucide registrado.
 */
export function isKnownWikiIcon(icon: string): boolean {
  return icon in WIKI_ICON_MAP;
}
