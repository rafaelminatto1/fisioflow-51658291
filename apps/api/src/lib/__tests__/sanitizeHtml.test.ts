import { describe, expect, it } from "vitest";
import { sanitizeNoteHtml } from "../sanitizeHtml";

/**
 * O teste anterior (notesSecurity.test.ts) usava so cargas ingenuas
 * (`<script>alert(2)</script>`, `onclick="..."`) e passava com o sanitizador
 * antigo, que era bypassavel por qualquer carga levemente ofuscada. Um teste de
 * seguranca que so tenta o caminho obvio da confianca sem dar seguranca.
 *
 * Estas cargas sao as que passavam inteiras antes.
 */
const CARGAS_QUE_PASSAVAM = [
  ["tag em sanduiche", "<scr<script>ipt>alert(document.cookie)</scr</script>ipt>"],
  ["atributo separado por barra", "<img/onerror=alert(1) src=x>"],
  ["svg com onload", "<svg/onload=alert(document.cookie)>"],
  ["iframe em sanduiche", "<ifr<iframe>ame src=javascript:alert(1)>"],
  ["javascript: remontado", '<a href="javasjavascript:cript:alert(1)">x</a>'],
];

const OUTRAS_CARGAS = [
  ["javascript: por entidade", '<a href="&#106;avascript:alert(1)">x</a>'],
  ["javascript: com tab", '<a href="java\tscript:alert(1)">x</a>'],
  ["data: com html", '<a href="data:text/html,<script>alert(1)</script>">x</a>'],
  ["handler em maiuscula", "<IMG SRC=x OnErRoR=alert(1)>"],
  ["style com url(javascript:)", '<div style="background:url(javascript:alert(1))">t</div>'],
  ["comentario escondendo tag", "<!--<script>-->alert(1)<!--</script>-->"],
  ["object com data", '<object data="javascript:alert(1)"></object>'],
];

const PERIGOSO = /<\s*\/?\s*(script|iframe|svg|object|embed|form)\b|\bon[a-z]+\s*=|javascript\s*:|data:text\/html/i;

describe("sanitizeNoteHtml", () => {
  it.each([...CARGAS_QUE_PASSAVAM, ...OUTRAS_CARGAS])(
    "neutraliza: %s",
    (_nome, carga) => {
      expect(sanitizeNoteHtml(carga) ?? "").not.toMatch(PERIGOSO);
    },
  );

  it("rejeita payload que nao e string", () => {
    expect(sanitizeNoteHtml({ html: "<script>" })).toBeNull();
    expect(sanitizeNoteHtml(null)).toBeNull();
  });

  it("preserva a formatacao que o editor produz", () => {
    expect(sanitizeNoteHtml("<p>Dor <strong>lombar</strong> em melhora.</p>")).toBe(
      "<p>Dor <strong>lombar</strong> em melhora.</p>",
    );
    expect(sanitizeNoteHtml("<ul><li>Alongamento</li><li>Carga</li></ul>")).toBe(
      "<ul><li>Alongamento</li><li>Carga</li></ul>",
    );
  });

  it("mantem link http e descarta o protocolo desconhecido", () => {
    expect(sanitizeNoteHtml('<a href="https://exemplo.com">p</a>')).toContain('href="https://exemplo.com"');
    expect(sanitizeNoteHtml('<a href="javascript:alert(1)">p</a>')).not.toContain("href");
  });

  it("preserva a mencao do TipTap com seus data-*", () => {
    const mencao = '<span data-type="mention" data-id="u1" data-label="Dra. Ana">@Dra. Ana</span>';
    expect(sanitizeNoteHtml(mencao)).toBe(mencao);
  });

  it("mantem tabela com colspan e scope", () => {
    const tabela = '<table><tr><th scope="col">Sessao</th><td colspan="2">3</td></tr></table>';
    expect(sanitizeNoteHtml(tabela)).toBe(tabela);
  });

  it("acrescenta noopener quando o link abre em outra aba", () => {
    const saida = sanitizeNoteHtml('<a href="https://x.com" target="_blank">p</a>') ?? "";
    expect(saida).toContain('rel="noopener noreferrer"');
  });

  it("mantem o texto de tag nao permitida, mas nao a tag", () => {
    // Remover o texto junto apagaria conteudo clinico legitimo.
    const saida = sanitizeNoteHtml("<marquee>evolucao importante</marquee>") ?? "";
    expect(saida).toContain("evolucao importante");
    expect(saida).not.toContain("<marquee>");
  });

  it("descarta o conteudo de script junto com a tag", () => {
    const saida = sanitizeNoteHtml("<p>antes</p><script>roubar()</script><p>depois</p>") ?? "";
    expect(saida).toContain("antes");
    expect(saida).toContain("depois");
    expect(saida).not.toContain("roubar");
  });
});
