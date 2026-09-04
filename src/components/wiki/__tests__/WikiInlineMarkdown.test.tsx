import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';

import { WikiInlineMarkdown } from '../WikiInlineMarkdown';

describe('WikiInlineMarkdown', () => {
  it('converte links no formato wiki:slug para /wiki/slug', () => {
    const { container } = render(
      <MemoryRouter>
        <WikiInlineMarkdown text="Confira o artigo [Lombalgia](wiki:cochrane-exercicio-lombalgia-cronica)" />
      </MemoryRouter>
    );

    expect(container.textContent).toContain(
      'Confira o artigo [Lombalgia](/wiki/cochrane-exercicio-lombalgia-cronica)'
    );
  });

  it('preserva links relativos já em formato /wiki/slug', () => {
    const { container } = render(
      <MemoryRouter>
        <WikiInlineMarkdown text="Veja [Artrose de Joelho](/wiki/bjsm-exercicio-artrose-joelho-juhl)" />
      </MemoryRouter>
    );

    expect(container.textContent).toContain(
      'Veja [Artrose de Joelho](/wiki/bjsm-exercicio-artrose-joelho-juhl)'
    );
  });

  it('preserva links externos como DOI', () => {
    const { container } = render(
      <MemoryRouter>
        <WikiInlineMarkdown text="Acesse o [DOI](https://doi.org/10.1002/14651858.CD009790.pub3)" />
      </MemoryRouter>
    );

    expect(container.textContent).toContain(
      'Acesse o [DOI](https://doi.org/10.1002/14651858.CD009790.pub3)'
    );
  });
});
