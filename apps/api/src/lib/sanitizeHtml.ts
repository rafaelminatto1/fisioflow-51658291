/**
 * Sanitizacao de HTML de nota clinica.
 *
 * POR QUE ALLOWLIST E NAO REGEX DE REMOCAO
 *
 * A versao anterior removia o que parecia perigoso: `<script>`, `on*=`,
 * `javascript:`. Cada `.replace` roda UMA passada, entao bastava esconder a
 * carga dentro dela mesma para que a remocao a montasse de volta:
 *
 *   <scr<script>ipt>alert(1)</script>   ->   <script>alert(1)</script>
 *   <img/onerror=alert(1) src=x>        ->   inalterado (a barra nao e \s)
 *   href="javasjavascript:cript:..."    ->   href="javascript:..."
 *
 * As cinco cargas do teste passavam inteiras. E o frontend confia nisto: em
 * SessionHistoryPanel.tsx a observacao vai para dangerouslySetInnerHTML com o
 * comentario "o backend ja sanitiza HTML". Qualquer pessoa com permissao de
 * escrever evolucao executava script na sessao de quem abrisse a nota.
 *
 * Aqui a logica e invertida: nada passa a menos que esteja declarado. Tag fora
 * da lista some, atributo fora da lista some, e o que sobra de `<` solto vira
 * texto escapado. Uma carga nova nao precisa ser prevista para ser barrada --
 * ela so precisa nao estar na allowlist, que e o caso por construcao.
 */

/** Tags que o editor (TipTap StarterKit + mention) realmente emite, mais o
 *  necessario para nao destruir notas antigas com tabela e imagem. */
const TAGS_PERMITIDAS = new Set([
  "p", "br", "hr", "div", "span",
  "strong", "b", "em", "i", "u", "s", "del", "mark", "sub", "sup", "small",
  "h1", "h2", "h3", "h4", "h5", "h6",
  "ul", "ol", "li",
  "blockquote", "pre", "code",
  "a", "img",
  "table", "thead", "tbody", "tfoot", "tr", "th", "td", "caption", "colgroup", "col",
]);

/** Tags cujo CONTEUDO tambem morre junto. Para as demais, so a marcacao cai e o
 *  texto interno sobrevive -- remover o texto de um <div> apagaria a nota. */
const TAGS_COM_CONTEUDO_DESCARTADO = new Set([
  "script", "style", "iframe", "object", "embed", "form", "svg", "math", "template", "noscript",
]);

const ATRIBUTOS_POR_TAG: Record<string, Set<string>> = {
  a: new Set(["href", "title", "target", "rel"]),
  img: new Set(["src", "alt", "title", "width", "height"]),
  // A mencao do TipTap guarda quem foi mencionado nos data-*.
  span: new Set(["class", "data-type", "data-id", "data-label", "data-mention-id"]),
  td: new Set(["class", "colspan", "rowspan"]),
  th: new Set(["class", "colspan", "rowspan", "scope"]),
  col: new Set(["class", "span"]),
  colgroup: new Set(["class", "span"]),
};

/** `class` é inofensiva e o editor a usa em quase tudo (alinhamento, destaque). */
const ATRIBUTOS_PADRAO = new Set(["class"]);

const PROTOCOLOS_PERMITIDOS = ["http:", "https:", "mailto:", "tel:"];

const ENTIDADES_ESCAPADAS: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escaparTexto(texto: string): string {
  return texto.replace(/[&<>"']/g, (c) => ENTIDADES_ESCAPADAS[c] ?? c);
}

/**
 * Resolve entidades antes de julgar o protocolo.
 *
 * `&#106;avascript:` e `javascript:` sao a mesma coisa para o browser, entao
 * comparar a string crua deixaria passar a primeira. Decodifica em laco porque
 * a carga pode estar escapada mais de uma vez.
 */
function decodificarEntidades(valor: string): string {
  let anterior: string;
  let atual = valor;
  let voltas = 0;
  do {
    anterior = atual;
    atual = atual
      .replace(/&#x([0-9a-f]+);?/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);?/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
      .replace(/&(amp|lt|gt|quot|apos|colon|Tab|NewLine);/gi, (_, nome) => {
        const mapa: Record<string, string> = {
          amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", colon: ":", tab: "\t", newline: "\n",
        };
        return mapa[String(nome).toLowerCase()] ?? "";
      });
    voltas += 1;
  } while (atual !== anterior && voltas < 5);
  return atual;
}

/** URL segura, ou null. Relativa passa; protocolo desconhecido, nao. */
function urlSegura(valor: string): string | null {
  // Caracteres de controle sao removidos porque o browser os ignora ao
  // interpretar o protocolo: `java\tscript:` executa.
  const limpo = decodificarEntidades(valor).replace(/[\u0000-\u0020]/g, "").toLowerCase();
  if (limpo.startsWith("#") || limpo.startsWith("/") || limpo.startsWith("./") || limpo.startsWith("../")) {
    return valor;
  }
  const posicaoDoisPontos = limpo.indexOf(":");
  // Sem `:` e uma referencia relativa (ex.: "arquivo.pdf").
  if (posicaoDoisPontos === -1) return valor;
  const protocolo = limpo.slice(0, posicaoDoisPontos + 1);
  return PROTOCOLOS_PERMITIDOS.includes(protocolo) ? valor : null;
}

const ATRIBUTO = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>`]+)))?/g;

function reconstruirAtributos(tag: string, cru: string): string {
  const permitidos = ATRIBUTOS_POR_TAG[tag] ?? ATRIBUTOS_PADRAO;
  const partes: string[] = [];
  ATRIBUTO.lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = ATRIBUTO.exec(cru)) !== null) {
    const nome = m[1].toLowerCase();
    if (!permitidos.has(nome)) continue;
    const valor = m[2] ?? m[3] ?? m[4] ?? "";
    if (nome === "href" || nome === "src") {
      const seguro = urlSegura(valor);
      if (seguro === null) continue;
      partes.push(`${nome}="${escaparTexto(seguro)}"`);
      continue;
    }
    partes.push(`${nome}="${escaparTexto(valor)}"`);
  }
  // Link que abre em outra aba sem `noopener` entrega `window.opener` ao destino.
  if (tag === "a" && partes.some((p) => p.startsWith('target='))) {
    if (!partes.some((p) => p.startsWith("rel="))) partes.push('rel="noopener noreferrer"');
  }
  return partes.length > 0 ? " " + partes.join(" ") : "";
}

const TAG = /<(\/?)\s*([a-zA-Z][a-zA-Z0-9-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g;
const COMENTARIO = /<!--[\s\S]*?-->/g;

const LIMITE = 100_000;

/** Allowlist estrutural para HTML que sai da API/portal/exportacao. */
export function sanitizeNoteHtml(value: unknown): string | null {
  if (typeof value !== "string") return null;

  let html = value.replace(COMENTARIO, "");

  // Descarta o conteudo das tags que nunca devem sobreviver. Em laco porque o
  // proprio par pode estar aninhado dentro de outro.
  for (const tag of TAGS_COM_CONTEUDO_DESCARTADO) {
    const parEComConteudo = new RegExp(`<\\s*${tag}\\b[\\s\\S]*?(?:<\\s*/\\s*${tag}\\s*>|$)`, "gi");
    let anterior: string;
    do {
      anterior = html;
      html = html.replace(parEComConteudo, "");
    } while (html !== anterior);
  }

  const saida: string[] = [];
  let posicao = 0;
  TAG.lastIndex = 0;
  let encontrada: RegExpExecArray | null;

  while ((encontrada = TAG.exec(html)) !== null) {
    // Tudo que veio antes da tag e texto: escapa, e com isso os `<` orfaos
    // deixados por uma tag removida param de poder formar uma tag nova.
    saida.push(escaparTexto(html.slice(posicao, encontrada.index)));
    posicao = encontrada.index + encontrada[0].length;

    const fechamento = encontrada[1] === "/";
    const tag = encontrada[2].toLowerCase();
    if (!TAGS_PERMITIDAS.has(tag)) continue;

    if (fechamento) {
      saida.push(`</${tag}>`);
      continue;
    }
    saida.push(`<${tag}${reconstruirAtributos(tag, encontrada[3] ?? "")}>`);
  }
  saida.push(escaparTexto(html.slice(posicao)));

  return saida.join("").slice(0, LIMITE);
}
