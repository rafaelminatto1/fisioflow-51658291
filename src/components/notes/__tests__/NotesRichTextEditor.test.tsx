import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NotesRichTextEditor } from '../NotesRichTextEditor';

vi.mock('@/components/ui/RichTextEditor', () => ({
  RichTextEditor: () => <div data-testid="rich-text-editor" />,
}));

const baseProps = {
  contentHtml: '',
  onContentHtmlChange: vi.fn(),
  collaborationId: 'note-1',
};

describe('NotesRichTextEditor collaboration feedback', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('não exibe estados transitórios de conexão', () => {
    render(<NotesRichTextEditor {...baseProps} collaborationStatus="connected" />);

    expect(screen.queryByText('Colaboração ativa')).not.toBeInTheDocument();
    expect(screen.queryByText('Conectando colaboração')).not.toBeInTheDocument();
  });

  it.each([
    ['saved', 'Tudo salvo'],
    ['unsaved', 'Salvo neste dispositivo'],
  ] as const)('mantém o estado %s silencioso', (saveStatus, copy) => {
    const { container } = render(
      <NotesRichTextEditor
        {...baseProps}
        collaborationStatus="connected"
        saveStatus={saveStatus}
      />
    );

    expect(screen.queryByText(copy)).not.toBeInTheDocument();
    expect(container.querySelector('[aria-live]')).not.toBeInTheDocument();
  });

  it('só informa indisponibilidade após dez segundos contínuos', () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <NotesRichTextEditor {...baseProps} collaborationStatus="disconnected" />
    );

    act(() => vi.advanceTimersByTime(9_999));
    expect(screen.queryByText('Colaboração indisponível')).not.toBeInTheDocument();

    act(() => vi.advanceTimersByTime(1));
    expect(screen.getByText('Colaboração indisponível')).toBeInTheDocument();

    rerender(<NotesRichTextEditor {...baseProps} collaborationStatus="connected" />);
    expect(screen.queryByText('Colaboração indisponível')).not.toBeInTheDocument();
  });

  it('cancela o aviso quando a conexão volta antes dos dez segundos', () => {
    vi.useFakeTimers();
    const { rerender } = render(
      <NotesRichTextEditor {...baseProps} collaborationStatus="connecting" />
    );

    act(() => vi.advanceTimersByTime(5_000));
    rerender(<NotesRichTextEditor {...baseProps} collaborationStatus="connected" />);
    act(() => vi.advanceTimersByTime(10_000));

    expect(screen.queryByText('Colaboração indisponível')).not.toBeInTheDocument();
  });
});
