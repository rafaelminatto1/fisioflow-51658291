import { describe, expect, it } from 'vitest';
import { extrairTrecho } from '../searchSnippet';

const TEXTO =
  'A dor na coluna assusta, mas a maioria das hérnias de disco diminui de tamanho ou é ' +
  'reabsorvida naturalmente pelo próprio corpo com o tempo, sem necessidade de cirurgia ' +
  'na maior parte dos casos acompanhados em consultório.';

describe('extrairTrecho', () => {
  it('encontra o termo no meio do texto', () => {
    const t = extrairTrecho(TEXTO, ['reabsorvida']);
    expect(t?.destaque).toBe('reabsorvida');
  });

  it('devolve o entorno dos dois lados', () => {
    const t = extrairTrecho(TEXTO, ['reabsorvida']);
    expect(t?.antes).toContain('hérnias de disco');
    expect(t?.depois).toContain('naturalmente');
  });

  /** O acervo e em portugues: recortar do texto normalizado tiraria os acentos. */
  it('preserva os acentos do texto original', () => {
    const t = extrairTrecho('O paciente relata dor após esforço físico intenso', ['esforco']);
    expect(t?.destaque).toBe('esforço');
  });

  it('casa ignorando acento e caixa na busca', () => {
    const t = extrairTrecho('Melhora ESPONTÂNEA em 90% dos casos', ['espontanea']);
    expect(t?.destaque).toBe('ESPONTÂNEA');
  });

  it('devolve null quando nenhum termo aparece', () => {
    expect(extrairTrecho(TEXTO, ['xyzabc'])).toBeNull();
  });

  it('devolve null para conteudo vazio', () => {
    expect(extrairTrecho('', ['dor'])).toBeNull();
    expect(extrairTrecho('   ', ['dor'])).toBeNull();
  });

  it('usa o termo que aparece primeiro entre varios', () => {
    const t = extrairTrecho(TEXTO, ['cirurgia', 'coluna']);
    expect(t?.destaque).toBe('coluna');
  });

  it('ignora termos curtos demais para serem uteis', () => {
    expect(extrairTrecho(TEXTO, ['a'])).toBeNull();
  });

  it('limpa marcacao de markdown do trecho', () => {
    const t = extrairTrecho('## Fase 1\n- **Critério:** liberar corrida sem dor', ['corrida']);
    expect(t?.antes).not.toContain('**');
    expect(t?.antes).not.toContain('##');
  });

  it('resolve link markdown para o texto visivel', () => {
    const t = extrairTrecho('Ver [a diretriz Aspetar](https://exemplo.com) sobre corrida', [
      'diretriz',
    ]);
    expect(t?.destaque).toBe('diretriz');
    expect(t?.depois).not.toContain('http');
  });

  it('marca com reticencias quando corta o texto', () => {
    const longo = 'palavra '.repeat(60) + 'alvo ' + 'outra '.repeat(60);
    const t = extrairTrecho(longo, ['alvo']);
    expect(t?.antes.startsWith('…')).toBe(true);
    expect(t?.depois.endsWith('…')).toBe(true);
  });

  it('nao corta quando o termo esta no comeco', () => {
    const t = extrairTrecho('Corrida liberada aos quatro meses', ['corrida']);
    expect(t?.antes).toBe('');
  });
});
