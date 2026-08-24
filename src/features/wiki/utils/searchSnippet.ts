import { normalizeForSearch } from '@/lib/utils/bilingualSearch';

export interface TrechoDeBusca {
  antes: string;
  destaque: string;
  depois: string;
}

const RAIO = 90;

/** Markdown vira texto corrido: o trecho e para ler, nao para renderizar. */
function limparMarkdown(texto: string): string {
  return texto
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`|-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function recortarNaPalavra(texto: string, doInicio: boolean): string {
  const espaco = doInicio ? texto.indexOf(' ') : texto.lastIndexOf(' ');
  if (espaco === -1) return texto;
  return doInicio ? texto.slice(espaco + 1) : texto.slice(0, espaco);
}

/**
 * Encontra no texto o primeiro termo que casou e devolve o entorno.
 *
 * Existe porque a busca passou a alcancar o corpo das paginas: sem o trecho, o
 * usuario procura uma palavra do meio do texto e recebe um titulo que nao a
 * contem, sem saber por que aquele resultado apareceu.
 *
 * A comparacao e feita sobre o texto normalizado (sem acento, minusculo), mas o
 * recorte devolvido vem do texto ORIGINAL — senao o trecho apareceria sem
 * acentos, o que num acervo em portugues fica visivelmente errado.
 */
export function extrairTrecho(conteudo: string, termos: string[]): TrechoDeBusca | null {
  const limpo = limparMarkdown(conteudo || '');
  if (!limpo) return null;

  const normalizado = normalizeForSearch(limpo);
  const candidatos = termos
    .map((termo) => normalizeForSearch(termo))
    .filter((termo) => termo.length >= 2);

  let melhorIndice = -1;
  let melhorTermo = '';

  for (const termo of candidatos) {
    const indice = normalizado.indexOf(termo);
    if (indice !== -1 && (melhorIndice === -1 || indice < melhorIndice)) {
      melhorIndice = indice;
      melhorTermo = termo;
    }
  }

  if (melhorIndice === -1) return null;

  // normalizeForSearch preserva o comprimento, entao os indices coincidem.
  const fim = melhorIndice + melhorTermo.length;
  const antesBruto = limpo.slice(Math.max(0, melhorIndice - RAIO), melhorIndice);
  const depoisBruto = limpo.slice(fim, fim + RAIO);

  const cortouInicio = melhorIndice - RAIO > 0;
  const cortouFim = fim + RAIO < limpo.length;

  return {
    antes: (cortouInicio ? '…' : '') + (cortouInicio ? recortarNaPalavra(antesBruto, true) : antesBruto),
    destaque: limpo.slice(melhorIndice, fim),
    depois: (cortouFim ? recortarNaPalavra(depoisBruto, false) : depoisBruto) + (cortouFim ? '…' : ''),
  };
}
