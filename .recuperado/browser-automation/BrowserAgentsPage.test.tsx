import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BrowserAgentsPage } from '../BrowserAgentsPage';

const { list, create } = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
}));

vi.mock('../../services/browserJobsApi', () => ({
  browserJobsApi: { list, create, getById: vi.fn(), cancel: vi.fn() },
}));

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <BrowserAgentsPage />
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('BrowserAgentsPage', () => {
  beforeEach(() => {
    list.mockReset().mockResolvedValue({ data: [] });
    create.mockReset().mockResolvedValue({
      data: { id: 'job-1', type: 'article_import', status: 'queued', progress: 0 },
    });
  });

  it('starts an article job and does not block the page', async () => {
    renderPage();

    fireEvent.change(screen.getByLabelText('Link do artigo'), {
      target: { value: 'https://pubmed.ncbi.nlm.nih.gov/123/' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Iniciar importação' }));

    await waitFor(() => {
      expect(create).toHaveBeenCalledWith({
        type: 'article_import',
        targetUrl: 'https://pubmed.ncbi.nlm.nih.gov/123/',
      });
    });
    expect(
      await screen.findByText('Job enviado para processamento em segundo plano.')
    ).toBeInTheDocument();
  });

  it('shows an empty state when there are no jobs', async () => {
    renderPage();
    expect(await screen.findByText('Nenhuma automação iniciada')).toBeInTheDocument();
  });
});
