import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import React from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WikiPageViewerContent } from '../WikiPageViewerContent';
import { exercisesApi } from '@/api/v2';
import type { WikiPage } from '@/types/wiki';
import type { Exercise } from '@/hooks/useExercises';

// Mock do exercisesApi
vi.mock('@/api/v2', () => ({
  exercisesApi: {
    searchSemantic: vi.fn(),
  },
}));

// Mock do PageAskAI para simplificar a árvore do teste
vi.mock('@/features/wiki/components/PageAskAI', () => ({
  PageAskAI: () => <div data-testid="page-ask-ai">Ask AI Bar</div>,
}));

// Mock do ExerciseViewModal para validação de fluxo de abertura
vi.mock('@/components/exercises/ExerciseViewModal', () => ({
  ExerciseViewModal: ({ open, exercise }: { open: boolean; exercise: Exercise | null }) =>
    open ? (
      <div data-testid="exercise-view-modal">
        <h2>Modal: {exercise?.name}</h2>
        <p>Vídeo: {exercise?.video_url ?? 'Sem vídeo'}</p>
      </div>
    ) : null,
}));

const mockPageWithClinicalTerms: WikiPage = {
  id: 'page-ankle-1',
  slug: 'protocolo-fratura-tornozelo',
  title: 'Protocolo de Reabilitação: Fratura de Tornozelo',
  category: 'Ortopedia',
  tags: ['tornozelo', 'fratura', 'mobilização'],
  content:
    'Fase 1: Mobilização articular passiva e ativa assistida de tornozelo. Descarga de peso progressiva e fortalecimento muscular da cadeia cinética inferior.',
  html_content: '',
  is_published: true,
  view_count: 42,
  version: 2,
  attachments: [],
  organization_id: 'org-1',
  created_by: 'user-1',
  updated_by: 'user-1',
  created_at: '2026-08-01T10:00:00Z',
  updated_at: '2026-08-15T14:30:00Z',
};

const mockPageWithoutClinicalTerms: WikiPage = {
  id: 'page-admin-1',
  slug: 'normas-internas-da-clinica',
  title: 'Normas Internas e Procedimentos Administrativos',
  category: 'Administrativo',
  tags: ['politicas', 'atendimento'],
  content: 'Diretrizes para agendamento de consultas, faltas e atestados médicos na recepção.',
  html_content: '',
  is_published: true,
  view_count: 10,
  version: 1,
  attachments: [],
  organization_id: 'org-1',
  created_by: 'user-1',
  updated_by: 'user-1',
  created_at: '2026-08-01T10:00:00Z',
  updated_at: '2026-08-01T10:00:00Z',
};

const mockMatchedExercises: Exercise[] = [
  {
    id: 'ex-101',
    name: 'Mobilização Ativa de Dorsiflexão',
    description: 'Movimento ativo assistido com faixa elástica.',
    category: 'Mobilidade',
    difficulty: 'beginner',
    video_url: 'https://example.com/ankle-mob.mp4',
    thumbnail_url: 'https://example.com/thumb-ankle.jpg',
    sets: 3,
    repetitions: 12,
    tags: ['tornozelo', 'dorsiflexão'],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
  {
    id: 'ex-102',
    name: 'Propriocepção em Disco de Equilíbrio',
    description: 'Apoio unipodal no disco proprioceptivo.',
    category: 'Propriocepção',
    difficulty: 'intermediate',
    video_url: null,
    thumbnail_url: null,
    sets: 3,
    duration: 30,
    tags: ['tornozelo', 'equilíbrio'],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  },
];

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
        gcTime: 0,
      },
    },
  });
}

function renderWikiViewer(page: WikiPage) {
  const queryClient = createTestQueryClient();
  const blockRefs = { current: {} };

  return render(
    <QueryClientProvider client={queryClient}>
      <WikiPageViewerContent
        page={page}
        blocks={[
          { id: 'b1', type: 'paragraph' },
          { id: 'b2', type: 'heading2' },
        ]}
        versions={[]}
        commentsByBlock={{}}
        activeCommentBlockId={null}
        commentDraftsByBlock={{}}
        selectedTextByBlock={{}}
        blockContentRefs={blockRefs}
        onEdit={vi.fn()}
        onToggleComment={vi.fn()}
        onCaptureSelection={vi.fn()}
        onCommentDraftChange={vi.fn()}
        onClearSelection={vi.fn()}
        onCancelComment={vi.fn()}
        onSubmitComment={vi.fn()}
        formatTimestamp={() => '15/08/2026'}
        getBlockLabel={(t) => t}
        getBlockExcerpt={() => 'Trecho do bloco'}
        isEvidencePage={() => true}
        renderBlock={(id) => <p data-testid={`block-${id}`}>Conteúdo do bloco {id}</p>}
        renderHistoryDiff={() => <div>Diff de histórico</div>}
      />
    </QueryClientProvider>,
  );
}

describe('WikiPageViewer - Validação Visual e Fluxos de Usuário (Player de Mídias)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // FLUXO 1: Renderização Estrutural do Player de Mídias e Coluna de Leitura
  // ───────────────────────────────────────────────────────────────────────────
  it('FLUXO 1: Renderiza o layout Player de Mídias com coluna central 58ch e sidebar de apoio', () => {
    vi.mocked(exercisesApi.searchSemantic).mockResolvedValue({
      data: mockMatchedExercises as any,
    });

    const { container } = renderWikiViewer(mockPageWithClinicalTerms);

    // 1. O título e metadados estão presentes no topo
    expect(screen.getByText('Protocolo de Reabilitação: Fratura de Tornozelo')).toBeDefined();
    expect(screen.getByText('#tornozelo')).toBeDefined();
    expect(screen.getByText('Trilha clínica')).toBeDefined();

    // 2. Coluna central de leitura possui classe de largura confortável max-w-[58ch]
    const readingColumn = container.querySelector('.max-w-\\[58ch\\]');
    expect(readingColumn).not.toBeNull();

    // 3. Grid responsivo de 2 colunas presente no desktop
    const gridContainer = container.querySelector('.lg\\:grid');
    expect(gridContainer).not.toBeNull();
    expect(gridContainer?.className).toContain('lg:grid-cols-[minmax(0,1fr)_320px]');

    // 4. Sidebar lateral possui fixação sticky no desktop
    const sidebarWrapper = container.querySelector('.lg\\:sticky');
    expect(sidebarWrapper).not.toBeNull();
    expect(sidebarWrapper?.className).toContain('lg:top-6');
  });

  // ───────────────────────────────────────────────────────────────────────────
  // FLUXO 2: Resolução Semântica Concorrente e Cards de Exercícios na Sidebar
  // ───────────────────────────────────────────────────────────────────────────
  it('FLUXO 2: Dispara busca semântica e renderiza cards compactos de exercícios citados com badges honestas', async () => {
    vi.mocked(exercisesApi.searchSemantic).mockResolvedValue({
      data: [
        { ...mockMatchedExercises[0], similarity: 0.85 },
        { ...mockMatchedExercises[1], similarity: 0.72 },
      ] as any,
    });

    renderWikiViewer(mockPageWithClinicalTerms);

    // Aguarda a sidebar resolver e exibir os exercícios
    await waitFor(() => {
      expect(screen.getByText('Mobilização Ativa de Dorsiflexão')).toBeDefined();
    });

    expect(screen.getByText('Propriocepção em Disco de Equilíbrio')).toBeDefined();

    // Validação de badges honestas de vídeo
    // Card 1 tem video_url -> mostra "Vídeo"
    expect(screen.getByText('Vídeo')).toBeDefined();
    // Card 2 não tem video_url -> mostra "Sem vídeo" (sem fabricar vídeo)
    expect(screen.getByText('Sem vídeo')).toBeDefined();

    // Badge de contagem no cabeçalho da sidebar
    expect(screen.getByText('2')).toBeDefined();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // FLUXO 3: Interação do Usuário — Clique no Card Abre o Modal de Visualização
  // ───────────────────────────────────────────────────────────────────────────
  it('FLUXO 3: Usuário clica no card compacto de exercício e abre o modal de visualização', async () => {
    vi.mocked(exercisesApi.searchSemantic).mockResolvedValue({
      data: [{ ...mockMatchedExercises[0], similarity: 0.9 }] as any,
    });

    renderWikiViewer(mockPageWithClinicalTerms);

    await waitFor(() => {
      expect(screen.getByText('Mobilização Ativa de Dorsiflexão')).toBeDefined();
    });

    // O modal não deve estar visível inicialmente
    expect(screen.queryByTestId('exercise-view-modal')).toBeNull();

    // Usuário clica no card do exercício
    const exerciseCard = screen.getByRole('button', {
      name: 'Mobilização Ativa de Dorsiflexão',
    });
    fireEvent.click(exerciseCard);

    // O modal abre com os detalhes e vídeo do exercício
    await waitFor(() => {
      expect(screen.getByTestId('exercise-view-modal')).toBeDefined();
      expect(screen.getByText('Modal: Mobilização Ativa de Dorsiflexão')).toBeDefined();
      expect(screen.getByText('Vídeo: https://example.com/ankle-mob.mp4')).toBeDefined();
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // FLUXO 4: Acessibilidade por Teclado — Acionamento via Enter/Space
  // ───────────────────────────────────────────────────────────────────────────
  it('FLUXO 4: Usuário navega pelo teclado e aciona visualização via Enter', async () => {
    vi.mocked(exercisesApi.searchSemantic).mockResolvedValue({
      data: [{ ...mockMatchedExercises[0], similarity: 0.9 }] as any,
    });

    renderWikiViewer(mockPageWithClinicalTerms);

    await waitFor(() => {
      expect(screen.getByText('Mobilização Ativa de Dorsiflexão')).toBeDefined();
    });

    const exerciseCard = screen.getByRole('button', {
      name: 'Mobilização Ativa de Dorsiflexão',
    });

    // Usuário pressiona tecla Enter no card focado
    fireEvent.keyDown(exerciseCard, { key: 'Enter', code: 'Enter' });

    await waitFor(() => {
      expect(screen.getByTestId('exercise-view-modal')).toBeDefined();
    });
  });

  // ───────────────────────────────────────────────────────────────────────────
  // FLUXO 5: Sinal Honesto — Estado Vazio sem Alucinação de Exercícios
  // ───────────────────────────────────────────────────────────────────────────
  it('FLUXO 5: Em documento sem citações de fisioterapia, exibe estado vazio honesto', async () => {
    renderWikiViewer(mockPageWithoutClinicalTerms);

    // Como o texto não possui termos clínicos, o extrator retorna [] e a sidebar não inventa nada
    await waitFor(() => {
      expect(screen.getByText('Nenhum exercício catalogado')).toBeDefined();
      expect(
        screen.getByText(
          'Não encontramos exercícios correspondentes diretamente na biblioteca para este protocolo.',
        ),
      ).toBeDefined();
    });

    // Nenhuma chamada com termos irrelevantes
    expect(screen.queryByText('Vídeo')).toBeNull();
  });

  // ───────────────────────────────────────────────────────────────────────────
  // FLUXO 6: Auditoria Visual — Superfícies Sólidas e Purple Ban
  // ───────────────────────────────────────────────────────────────────────────
  it('FLUXO 6: Cumpre diretrizes visuais estritas — superfícies sólidas e sem roxo/violeta', () => {
    vi.mocked(exercisesApi.searchSemantic).mockResolvedValue({
      data: mockMatchedExercises as any,
    });

    const { container } = renderWikiViewer(mockPageWithClinicalTerms);

    const fullHtml = container.innerHTML;

    // 1. Proibido glassmorphism (sem backdrop-blur)
    expect(fullHtml.includes('backdrop-blur')).toBe(false);

    // 2. Purple Ban (sem tons roxos ou violetas)
    expect(fullHtml.includes('bg-purple')).toBe(false);
    expect(fullHtml.includes('text-purple')).toBe(false);
    expect(fullHtml.includes('bg-violet')).toBe(false);
    expect(fullHtml.includes('text-violet')).toBe(false);

    // 3. Superfícies sólidas (bg-card / bg-muted)
    expect(fullHtml.includes('bg-card')).toBe(true);
  });
});
