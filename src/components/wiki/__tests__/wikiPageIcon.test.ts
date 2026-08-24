import { describe, expect, it } from 'vitest';
import { pageHasContent } from '../WikiPageIcon';

/**
 * Regressao: o corpo da pagina mora em `html_content` (blocos serializados) e,
 * em paginas legadas, em `content` (markdown). Checar so um dos dois exibiria
 * uma pagina com conteudo real como se estivesse vazia.
 */
describe('pageHasContent', () => {
  it('reconhece conteudo em markdown legado', () => {
    expect(pageHasContent({ content: '## Fase 1\n- criterio' })).toBe(true);
  });

  it('reconhece conteudo em html_content', () => {
    expect(pageHasContent({ html_content: '<p>Texto do protocolo</p>' })).toBe(true);
  });

  it('trata pagina sem nenhum dos campos como vazia', () => {
    expect(pageHasContent({})).toBe(false);
  });

  it('trata string em branco como vazia', () => {
    expect(pageHasContent({ content: '   \n  ' })).toBe(false);
  });

  it('nao confunde marcacao vazia com conteudo', () => {
    expect(pageHasContent({ html_content: '<p></p>' })).toBe(false);
    expect(pageHasContent({ html_content: '<div><p>  </p></div>' })).toBe(false);
  });

  it('detecta conteudo mesmo quando so o html tem texto', () => {
    expect(pageHasContent({ content: '', html_content: '<h2>Fase 1</h2>' })).toBe(true);
  });
});
