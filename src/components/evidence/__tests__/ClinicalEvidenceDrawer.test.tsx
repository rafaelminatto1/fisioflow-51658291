import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, expect, it, vi, beforeEach } from "vitest";
import { ClinicalEvidenceDrawer } from "../ClinicalEvidenceDrawer";
import { evidenceApi } from "@/api/v2/evidence";

vi.mock("@/api/v2/evidence", () => ({
  evidenceApi: {
    links: vi.fn(),
    search: vi.fn(),
    save: vi.fn(),
    removeLink: vi.fn(),
  },
}));

const mockEvidenceApi = vi.mocked(evidenceApi);

function createTestQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });
}

describe("ClinicalEvidenceDrawer", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockEvidenceApi.links.mockResolvedValue({
      data: [
        {
          id: "link-1",
          org_id: "org-1",
          article_pmid: "31234567",
          target_type: "exercise",
          target_id: "ex-123",
          evidence_level: "Nível I",
          note: "Dose ótima 3x semana",
          title: "Eccentric exercises in patellar tendinopathy: a systematic review",
          journal: "Br J Sports Med",
          pub_date: "2023",
          created_at: new Date().toISOString(),
          created_by: "user-1",
        },
      ],
    });
    mockEvidenceApi.search.mockResolvedValue({
      data: [
        {
          pmid: "34567890",
          title: "Resistance Training in ACL Rehabilitation: A Randomized Controlled Trial",
          abstract: "Methods: Patients were randomized to eccentric vs concentric protocol...",
          journal: "Am J Sports Med",
          pubDate: "2024",
          authors: ["Silva A", "Santos M"],
        },
      ],
      total: 1,
    });
  });

  it("renderiza o modal quando aberto com título do alvo e evidências vinculadas", async () => {
    const queryClient = createTestQueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <ClinicalEvidenceDrawer
          open={true}
          onOpenChange={vi.fn()}
          targetType="exercise"
          targetId="ex-123"
          targetTitle="Agachamento Búlgaro"
          initialQuery="patellar tendinopathy"
        />
      </QueryClientProvider>,
    );

    expect(screen.getByText(/Evidência Clínica para:/i)).toBeInTheDocument();
    expect(screen.getByText(/Agachamento Búlgaro/i)).toBeInTheDocument();
    expect(screen.getByText(/Prática Baseada em Evidências/i)).toBeInTheDocument();

    // Aguarda carregar as evidências vinculadas
    const linkedItem = await screen.findByText(/Eccentric exercises in patellar tendinopathy/i);
    expect(linkedItem).toBeInTheDocument();
    expect(screen.getByText(/Dose ótima 3x semana/i)).toBeInTheDocument();
  });

  it("permite renderizar resultados de busca PubMed", async () => {
    const queryClient = createTestQueryClient();

    render(
      <QueryClientProvider client={queryClient}>
        <ClinicalEvidenceDrawer
          open={true}
          onOpenChange={vi.fn()}
          targetType="exercise"
          targetId="ex-123"
          targetTitle="Agachamento Búlgaro"
          initialQuery="ACL Rehabilitation"
        />
      </QueryClientProvider>,
    );

    const searchResult = await screen.findByText(/Resistance Training in ACL Rehabilitation/i);
    expect(searchResult).toBeInTheDocument();
    expect(screen.getByText(/Nível II • Ensaio Clínico Randomizado/i)).toBeInTheDocument();
  });
});
