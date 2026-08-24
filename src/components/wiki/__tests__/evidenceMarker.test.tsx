import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import React from 'react';

import { comMarcadoresDeEvidencia } from '../EvidenceMarker';

function Trecho({ children }: { children: React.ReactNode }) {
  return <p>{comMarcadoresDeEvidencia(children)}</p>;
}

describe('comMarcadoresDeEvidencia', () => {
  it('troca [E] por um selo de evidência', () => {
    render(<Trecho>Liberar corrida aos 4 meses [E]</Trecho>);
    expect(screen.getByText('Evidência')).toBeInTheDocument();
  });

  it('troca [C] por um selo de consenso', () => {
    render(<Trecho>Critério definido pela equipe [C]</Trecho>);
    expect(screen.getByText('Consenso')).toBeInTheDocument();
  });

  it('preserva o texto ao redor do marcador', () => {
    const { container } = render(<Trecho>Antes [E] depois</Trecho>);
    expect(container.textContent).toBe('Antes Evidência depois');
  });

  it('trata múltiplos marcadores na mesma linha', () => {
    render(<Trecho>Força [E] e progressão [C] no mesmo item</Trecho>);
    expect(screen.getByText('Evidência')).toBeInTheDocument();
    expect(screen.getByText('Consenso')).toBeInTheDocument();
  });

  it('deixa texto sem marcador intacto', () => {
    const { container } = render(<Trecho>Sem marcador nenhum aqui</Trecho>);
    expect(container.textContent).toBe('Sem marcador nenhum aqui');
    expect(container.querySelector('span')).toBeNull();
  });

  /** Um colchete de outra natureza não deve virar selo. */
  it('ignora colchetes que não são marcadores', () => {
    const { container } = render(<Trecho>Ver [1] e [ECG] na referência</Trecho>);
    expect(container.textContent).toBe('Ver [1] e [ECG] na referência');
  });

  it('não altera elementos já renderizados', () => {
    const { container } = render(
      <Trecho>
        <strong>Critério</strong>
        {' importante [C]'}
      </Trecho>
    );
    expect(container.querySelector('strong')?.textContent).toBe('Critério');
    expect(screen.getByText('Consenso')).toBeInTheDocument();
  });

  it('explica a origem no title, para quem passa o mouse', () => {
    render(<Trecho>Consenso da casa [C]</Trecho>);
    expect(screen.getByText('Consenso')).toHaveAttribute(
      'title',
      expect.stringContaining('não validado') as unknown as string
    );
  });
});

/**
 * Integracao com o ReactMarkdown nao e testada aqui: neste ambiente de teste o
 * ReactMarkdown nao parseia markdown algum — nem `**negrito**` vira <strong>.
 * E limitacao pre-existente da configuracao do Vitest, nao do componente; no
 * navegador o pipeline funciona. Os testes acima cobrem a transformacao, que e
 * a logica propria deste modulo.
 */
