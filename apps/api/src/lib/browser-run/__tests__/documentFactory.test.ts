import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderTemplate, generateValidationChecklist } from '../documentFactory';

describe('documentFactory.renderTemplate', () => {
  it('substitui placeholders por valores do data', () => {
    const html = '<h1>{{name}}</h1><p>{{age}}</p>';
    const rendered = renderTemplate(html, { name: 'Maria', age: 30 });
    expect(rendered).toBe('<h1>Maria</h1><p>30</p>');
  });

  it('escapa HTML em valores string', () => {
    const html = '<div>{{value}}</div>';
    const rendered = renderTemplate(html, { value: '<script>alert(1)</script>' });
    expect(rendered).not.toContain('<script>');
    expect(rendered).toContain('&lt;script&gt;');
  });

  it('lida com valores null/undefined como string vazia', () => {
    const html = '<p>{{value}}</p>';
    expect(renderTemplate(html, { value: null })).toBe('<p></p>');
  });

  it('remove placeholders sem correspondente no data', () => {
    const html = '<p>{{known}} {{unknown}}</p>';
    const rendered = renderTemplate(html, { known: 'X' });
    expect(rendered).toBe('<p>X </p>');
  });
});

describe('documentFactory.generateValidationChecklist', () => {
  it('retorna markup com checks pendentes', () => {
    const html = generateValidationChecklist({ format: 'A4' });
    expect(html).toContain('pages');
    expect(html).toContain('text-overflow');
    expect(html).toContain('tables');
    expect(html).toContain('data-status="pending"');
  });
});