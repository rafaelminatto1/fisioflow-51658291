import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';

import { wikiService } from '@/lib/services/wikiService';
import type { WikiPage } from '@/types/wiki';

/** Busca por tag e resolvida no cliente: e exata e instantanea. */
export function isTagQuery(query: string): boolean {
  return query.trim().startsWith('#');
}

/**
 * Busca da Biblioteca contra o servidor.
 *
 * O `/org/list` nao devolve `content`, entao filtrar no cliente nunca alcancou
 * o corpo das paginas — procurar "criterio de progressao" nao achava nada. Esta
 * consulta fica separada da listagem principal de proposito: trilhas, recentes
 * e triagem continuam usando a lista completa, sem serem afetadas pela busca.
 */
export function useWikiSearch(organizationId: string | undefined, query: string) {
  const termo = query.trim();
  const buscavel = termo.length >= 2 && !isTagQuery(termo);
  const [termoAdiado, setTermoAdiado] = useState(buscavel ? termo : '');

  // Sem debounce, cada tecla dispara uma consulta ao banco.
  useEffect(() => {
    if (!buscavel) {
      setTermoAdiado('');
      return;
    }
    const timeout = setTimeout(() => setTermoAdiado(termo), 300);
    return () => clearTimeout(timeout);
  }, [termo, buscavel]);

  const habilitado = Boolean(organizationId) && termoAdiado.length >= 2;

  const { data, isFetching } = useQuery({
    queryKey: ['wiki-search', organizationId, termoAdiado],
    queryFn: () => wikiService.searchPages(organizationId!, termoAdiado),
    enabled: habilitado,
    staleTime: 60 * 1000,
    gcTime: 5 * 60 * 1000,
    placeholderData: (anterior) => anterior,
  });

  return {
    /** `null` quando a busca do servidor nao se aplica — o chamador faz o fallback. */
    resultados: (habilitado ? (data ?? null) : null) as WikiPage[] | null,
    /** Verdadeiro entre a digitacao e a resposta, incluindo o debounce. */
    buscando: buscavel && (isFetching || termoAdiado !== termo),
  };
}
