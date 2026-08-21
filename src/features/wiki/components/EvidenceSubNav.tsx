/**
 * Sub-navegação da aba Evidência.
 * Agrupa Base Clínica, Artigos e Journal Club — que antes disputavam
 * espaço como abas de primeiro nível.
 */

import { cn } from '@/lib/utils';

export type EvidenceView = 'knowledge-hub' | 'papers' | 'journal-club';

const ITEMS: { id: EvidenceView; label: string; hint: string }[] = [
  {
    id: 'knowledge-hub',
    label: 'Base Clínica',
    hint: 'Diretrizes curadas pela equipe',
  },
  { id: 'papers', label: 'Artigos', hint: 'Literatura importada' },
  { id: 'journal-club', label: 'Journal Club', hint: 'Discussões da equipe' },
];

export function EvidenceSubNav({
  value,
  onChange,
}: {
  value: EvidenceView;
  onChange: (view: EvidenceView) => void;
}) {
  const active = ITEMS.find((item) => item.id === value);

  return (
    <div className="mb-4 space-y-1.5">
      <div
        role="tablist"
        aria-label="Tipo de evidência"
        className="inline-flex rounded-xl bg-muted p-1"
      >
        {ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={item.id === value}
            onClick={() => onChange(item.id)}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-sm font-semibold transition-colors',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
              item.id === value
                ? 'bg-background text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {active ? <p className="text-xs font-medium text-muted-foreground">{active.hint}</p> : null}
    </div>
  );
}
