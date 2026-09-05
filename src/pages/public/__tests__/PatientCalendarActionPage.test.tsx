import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return actual;
});

import PatientCalendarActionPage from '../PatientCalendarActionPage';

const appointment = {
  appointmentId: 'appt-public',
  clinicName: 'Mooca Fisio',
  professionalName: 'Dra. Amanda',
  appointmentKind: 'sessão' as const,
  startsAt: '2026-09-10T14:00:00-03:00',
  endsAt: '2026-09-10T15:00:00-03:00',
  timezone: 'America/Sao_Paulo' as const,
  address: 'Rua da Mooca, 123',
  automatic: null,
};

function renderPage() {
  return render(
    <MemoryRouter initialEntries={['/c/token%20seguro']}>
      <Routes>
        <Route path="/c/:token" element={<PatientCalendarActionPage />} />
      </Routes>
    </MemoryRouter>
  );
}

function jsonResponse(body: unknown, init: ResponseInit = {}) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });
}

describe('PatientCalendarActionPage', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('carrega o link público e apresenta a sessão em PT-BR', async () => {
    let resolveRequest!: (response: Response) => void;
    vi.mocked(fetch).mockReturnValueOnce(
      new Promise<Response>((resolve) => {
        resolveRequest = resolve;
      })
    );

    renderPage();
    expect(screen.getByRole('status')).toHaveTextContent('Carregando sessão');

    await act(async () => resolveRequest(jsonResponse(appointment)));

    const title = await screen.findByRole('heading', { name: 'Sessão agendada' });
    expect(title).toHaveFocus();
    expect(screen.getByText(/10 de setembro de 2026/i)).toBeVisible();
    expect(screen.getByText(/14:00–15:00/)).toBeVisible();
    expect(screen.getByText(/Mooca Fisio · Dra. Amanda/)).toBeVisible();
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/\/api\/public\/calendar\/action\/token%20seguro$/),
      expect.objectContaining({ headers: expect.objectContaining({ Accept: 'application/json' }) })
    );
  });

  it('oferece provedores seguros apenas depois da ação pontual', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(appointment));
    renderPage();

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Adicionar esta sessão' }));

    const google = screen.getByRole('link', { name: 'Google Calendar' });
    const googleUrl = new URL(google.getAttribute('href')!);
    expect(googleUrl.origin + googleUrl.pathname).toBe(
      'https://calendar.google.com/calendar/render'
    );
    expect(googleUrl.searchParams.get('action')).toBe('TEMPLATE');
    expect(googleUrl.searchParams.get('text')).toBe('Sessão — Mooca Fisio');
    expect(googleUrl.searchParams.get('dates')).toBe('20260910T170000Z/20260910T180000Z');
    expect(googleUrl.searchParams.get('details')).toBe('Profissional: Dra. Amanda');
    expect(googleUrl.searchParams.get('location')).toBe('Rua da Mooca, 123');
    expect(google.getAttribute('href')).not.toContain('appt-public');
    expect(google.getAttribute('href')).not.toMatch(/notes|diagn[oó]stico/i);

    expect(screen.getByRole('link', { name: 'Apple/Outlook (.ics)' })).toHaveAttribute(
      'href',
      expect.stringMatching(/\/api\/public\/calendar\/action\/token%20seguro\/event\.ics$/)
    );
    expect(screen.getByRole('button', { name: 'Copiar detalhes' })).toBeVisible();
  });

  it('explica o consentimento único antes de mostrar opções automáticas', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(appointment));
    renderPage();

    const user = userEvent.setup();
    await user.click(
      await screen.findByRole('button', { name: 'Adicionar todas automaticamente' })
    );

    expect(screen.getByRole('dialog', { name: 'Adicionar todas automaticamente' })).toBeVisible();
    expect(
      screen.getByText(/Novos agendamentos, remarcações e cancelamentos serão atualizados/)
    ).toBeVisible();
    expect(screen.getByText(/Não acessaremos outros eventos/)).toBeVisible();
    expect(screen.getByRole('button', { name: /Google Calendar.*em breve/i })).toBeDisabled();
    expect(
      screen.getByRole('button', { name: /Apple, Outlook ou outro.*em breve/i })
    ).toBeDisabled();
  });

  it.each([
    ['calendar_link_expired', 'Este link expirou'],
    ['calendar_link_revoked', 'Este link foi desativado'],
  ])('distingue links %s', async (error, title) => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse({ error }, { status: 410 }));
    renderPage();

    expect(await screen.findByRole('heading', { name: title })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Adicionar esta sessão' })).not.toBeInTheDocument();
  });

  it('mostra um erro genérico sem expor detalhes do servidor', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({ error: 'database_failure', details: 'internal stack' }, { status: 500 })
    );
    renderPage();

    expect(
      await screen.findByRole('heading', { name: 'Não foi possível abrir este link' })
    ).toBeVisible();
    expect(screen.queryByText(/database|internal stack/i)).not.toBeInTheDocument();
  });

  it('abre o painel e disponibiliza a cópia dos detalhes', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(jsonResponse(appointment));
    renderPage();

    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Adicionar esta sessão' }));

    expect(screen.getByRole('button', { name: 'Copiar detalhes' })).toBeVisible();
  });

  it('apresenta a sincronização automática já ativa', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      jsonResponse({
        ...appointment,
        automatic: { mode: 'google', status: 'active' },
      })
    );
    renderPage();

    expect(
      await screen.findByText('Sincronização automática ativa · Google Calendar')
    ).toBeVisible();
    expect(
      screen.queryByRole('button', { name: 'Adicionar todas automaticamente' })
    ).not.toBeInTheDocument();
  });
});
