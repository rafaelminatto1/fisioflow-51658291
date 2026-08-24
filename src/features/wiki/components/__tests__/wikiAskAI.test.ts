import { describe, expect, it } from 'vitest';
import { looksLikeQuestion } from '../WikiAskAI';

/**
 * A heuristica decide quando oferecer o FisioBrain abaixo da busca. Errar para
 * mais polui quem so procura um titulo; errar para menos esconde a IA de quem
 * precisa dela.
 */
describe('looksLikeQuestion', () => {
  it.each([
    'Quando liberar corrida apos LCA?',
    'qual a dosagem para tendinopatia patelar',
    'Quais criterios de progressao usar',
    'existe evidencia para crioterapia pos-operatoria',
    'devo liberar agachamento profundo nesse caso',
    'protocolo de reabilitacao para manguito rotador',
  ])('reconhece "%s" como pergunta', (q) => {
    expect(looksLikeQuestion(q)).toBe(true);
  });

  it.each(['LCA', 'ombro', 'artroplastia', 'trilha lca', '', '   '])(
    'nao oferece IA para o termo curto "%s"',
    (q) => {
      expect(looksLikeQuestion(q)).toBe(false);
    }
  );

  it('nunca oferece IA para busca por tag', () => {
    expect(looksLikeQuestion('#hernia-de-disco')).toBe(false);
    expect(looksLikeQuestion('#dor com varias palavras aqui')).toBe(false);
  });

  it('aceita pergunta com acento e caixa alta', () => {
    expect(looksLikeQuestion('QUANDO liberar a corrida?')).toBe(true);
    expect(looksLikeQuestion('Tem evidência para isso?')).toBe(true);
  });

  it('ignora espaco em volta ao medir o tamanho', () => {
    expect(looksLikeQuestion('   LCA   ')).toBe(false);
  });
});
