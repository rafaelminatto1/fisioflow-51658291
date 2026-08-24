import React from 'react';

/**
 * Marcadores de origem da recomendacao, no ponto de leitura.
 *
 * As diretrizes de maior qualidade (Aspetar/BJSM 2023 para LCA, entre outras)
 * afirmam que nao ha evidencia sobre quais criterios de progressao ou alta
 * usar. Ou seja: dentro de um mesmo protocolo, parte e literatura e parte e
 * consenso da equipe. Sem distinguir, consenso vira "evidencia" por omissao
 * para quem le durante o atendimento.
 *
 * O modelo de protocolo pede `[E]` ou `[C]` em cada recomendacao; aqui eles
 * viram um selo legivel em vez de colchetes soltos no meio do texto.
 */
const MARCADORES = {
  E: {
    rotulo: 'Evidência',
    titulo: 'Apoiado em literatura — confira a referência da página',
    classe:
      'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300 ring-sky-200 dark:ring-sky-900',
  },
  C: {
    rotulo: 'Consenso',
    titulo: 'Consenso da equipe — não validado por literatura',
    classe:
      'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 ring-amber-200 dark:ring-amber-900',
  },
} as const;

export function EvidenceMarker({ tipo }: { tipo: keyof typeof MARCADORES }) {
  const m = MARCADORES[tipo];
  return (
    <span
      title={m.titulo}
      className={`mx-0.5 inline-flex items-center rounded-md px-1.5 py-0.5 align-baseline text-[10px] font-bold uppercase tracking-wide ring-1 ring-inset ${m.classe}`}
    >
      {m.rotulo}
    </span>
  );
}

const PADRAO = /\[(E|C)\]/g;

/**
 * Troca `[E]` / `[C]` por selos, preservando o restante dos filhos intactos.
 * Só toca em strings — elementos ja renderizados (negrito, links) passam
 * adiante sem alteracao.
 */
export function comMarcadoresDeEvidencia(children: React.ReactNode): React.ReactNode {
  return React.Children.map(children, (filho, indiceFilho) => {
    if (typeof filho !== 'string') return filho;
    if (!filho.includes('[E]') && !filho.includes('[C]')) return filho;

    const partes: React.ReactNode[] = [];
    let ultimo = 0;
    let achado: RegExpExecArray | null;

    PADRAO.lastIndex = 0;
    while ((achado = PADRAO.exec(filho)) !== null) {
      if (achado.index > ultimo) partes.push(filho.slice(ultimo, achado.index));
      partes.push(
        <EvidenceMarker
          key={`${indiceFilho}-${achado.index}`}
          tipo={achado[1] as keyof typeof MARCADORES}
        />
      );
      ultimo = achado.index + achado[0].length;
    }

    if (ultimo < filho.length) partes.push(filho.slice(ultimo));
    return partes;
  });
}
