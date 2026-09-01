import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { useForm } from 'react-hook-form';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';

const THERAPIST_SELECT_NONE = '__none__';
const THERAPIST_PLACEHOLDER = 'Escolher fisioterapeuta';

const THERAPISTS = [
  { id: 't-1', name: 'Marina Lopes', crefito: 'CREFITO-3/12345', selectable: true },
  { id: 't-2', name: 'Beatriz Souza', selectable: true },
];

function formatTherapistLabel(t: (typeof THERAPISTS)[number]): string {
  const base = t.crefito ? `${t.name} (${t.crefito})` : t.name;
  return t.selectable === false ? `${base} — inativo` : base;
}

/**
 * Reproduz exatamente o campo "Profissional responsável" do modal de
 * agendamento: `watch()` para ler, `setValue()` para escrever, e o rótulo
 * calculado a partir da lista.
 */
function TeamSelect({ therapists }: { therapists: typeof THERAPISTS }) {
  const { watch, setValue } = useForm<{ therapist_id: string }>({
    defaultValues: { therapist_id: '' },
  });

  const watchedTherapistId = watch('therapist_id');
  const selectedTherapist = therapists.find((t) => t.id === watchedTherapistId);

  return (
    <Select
      value={watch('therapist_id') || THERAPIST_SELECT_NONE}
      onValueChange={(value) =>
        setValue('therapist_id', value === THERAPIST_SELECT_NONE ? '' : value)
      }
    >
      <SelectTrigger aria-label="Profissional responsável">
        <SelectValue>
          {selectedTherapist ? formatTherapistLabel(selectedTherapist) : THERAPIST_PLACEHOLDER}
        </SelectValue>
      </SelectTrigger>
      <SelectContent>
        <SelectItem value={THERAPIST_SELECT_NONE}>{THERAPIST_PLACEHOLDER}</SelectItem>
        {therapists.map((t) => (
          <SelectItem key={t.id} value={t.id}>
            {formatTherapistLabel(t)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

describe('Select de equipe do agendamento', () => {
  // O Radix Select usa APIs de ponteiro que o jsdom nao implementa; sem estes
  // stubs o dropdown nunca abre e o teste nao consegue exercitar a selecao.
  beforeAll(() => {
    Element.prototype.hasPointerCapture = vi.fn(() => false);
    Element.prototype.setPointerCapture = vi.fn();
    Element.prototype.releasePointerCapture = vi.fn();
    Element.prototype.scrollIntoView = vi.fn();
  });

  it('mostra o placeholder antes de qualquer escolha', () => {
    render(<TeamSelect therapists={THERAPISTS} />);
    expect(screen.getByLabelText('Profissional responsável')).toHaveTextContent(
      THERAPIST_PLACEHOLDER
    );
  });

  it('exibe o profissional escolhido no campo depois de selecionar', async () => {
    const user = userEvent.setup();
    render(<TeamSelect therapists={THERAPISTS} />);

    const trigger = screen.getByLabelText('Profissional responsável');
    // Radix Select nao abre por clique em jsdom (depende de pointer events
    // reais); o teclado e o caminho suportado e exercita o mesmo onValueChange.
    await user.click(trigger);
    const option = await screen.findByRole('option', { name: /Marina Lopes/ });
    await user.click(option);

    // É isto que o usuário relata falhar: escolhe e o campo continua vazio.
    expect(trigger).toHaveTextContent('Marina Lopes');
    expect(trigger).not.toHaveTextContent(THERAPIST_PLACEHOLDER);
  });

  it('nao fica em branco quando a lista chega vazia — cai no placeholder', () => {
    render(<TeamSelect therapists={[]} />);
    const trigger = screen.getByLabelText('Profissional responsável');
    expect(trigger.textContent?.trim()).not.toBe('');
    expect(trigger).toHaveTextContent(THERAPIST_PLACEHOLDER);
  });
});

describe('useTherapists desabilitado', () => {
  it('nao reporta carregamento quando a busca esta desligada', async () => {
    const { QueryClient, QueryClientProvider } = await import('@tanstack/react-query');
    const { renderHook, waitFor } = await import('@testing-library/react');
    const { useTherapists } = await import('@/hooks/useTherapists');

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    );

    const { result } = renderHook(() => useTherapists({ enabled: false }), { wrapper });

    // O React Query mantem `isLoading` true numa query desabilitada (ela nunca
    // sai de pending). Quem usa isso para `disabled` travaria o campo para
    // sempre -- foi o que motivou normalizar o retorno do hook.
    await waitFor(() => {
      expect(result.current.isLoading).toBe(false);
    });
    expect(result.current.therapists).toEqual([]);
  });
});
