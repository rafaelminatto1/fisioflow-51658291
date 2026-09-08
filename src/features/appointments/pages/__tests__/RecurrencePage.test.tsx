/**
 * Regressão: a página tratava o retorno de `request()` como um `Response`
 * (`res.json()`, `res.ok`, `res.status`). O helper devolve o corpo já parseado
 * e lança em resposta não-ok, então:
 *   - o preview estourava `res.json is not a function` e nunca aparecia;
 *   - `!res.ok` era sempre verdadeiro, e todo salvamento bem-sucedido virava
 *     "Falha ao criar recorrência" com a série já persistida no servidor.
 */
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { RecurrencePage } from "../RecurrencePage";
import { request } from "@/api/v2/base";

vi.mock("@/api/v2/base", () => ({ request: vi.fn() }));

const navigateMock = vi.fn();
vi.mock("react-router-dom", async () => {
  const actual = await vi.importActual<typeof import("react-router-dom")>("react-router-dom");
  return {
    ...actual,
    useParams: () => ({ appointmentId: "appt-1" }),
    useNavigate: () => navigateMock,
  };
});

const toastMock = vi.fn();
vi.mock("@/hooks/use-toast", () => ({ useToast: () => ({ toast: toastMock }) }));

const requestMock = vi.mocked(request);

const PREVIEW = {
  data: {
    occurrences: [
      { date: "2026-09-08", time: "09:00" },
      { date: "2026-09-10", time: "09:00" },
    ],
    count: 24,
    seriesEndAt: "2026-12-17T09:00:00.000Z",
  },
};

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={client}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  requestMock.mockReset();
  toastMock.mockReset();
  navigateMock.mockReset();
  requestMock.mockImplementation(async (path: string) => {
    if (path.includes("/preview")) return PREVIEW as never;
    return { data: { id: "series-1" } } as never;
  });
});

describe("RecurrencePage", () => {
  it("renderiza o preview devolvido pelo worker", async () => {
    render(<RecurrencePage />, { wrapper });

    await vi.advanceTimersByTimeAsync(400);

    await waitFor(() => {
      expect(screen.getByText("24")).toBeInTheDocument();
    });
    expect(screen.getByText("2026-09-08")).toBeInTheDocument();
    expect(screen.queryByText("Não foi possível calcular")).not.toBeInTheDocument();
  });

  it("salva a série e reporta sucesso, sem falso negativo", async () => {
    render(<RecurrencePage />, { wrapper });
    await vi.advanceTimersByTimeAsync(400);
    await waitFor(() => expect(screen.getByText("24")).toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: /Criar recorrência/ }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({ title: "Recorrência criada" }),
      );
    });
    expect(toastMock).not.toHaveBeenCalledWith(
      expect.objectContaining({ title: "Falha ao criar recorrência" }),
    );
    expect(navigateMock).toHaveBeenCalledWith("/agenda");
  });

  it("reporta falha quando o worker rejeita a criação", async () => {
    render(<RecurrencePage />, { wrapper });
    await vi.advanceTimersByTimeAsync(400);
    await waitFor(() => expect(screen.getByText("24")).toBeInTheDocument());

    requestMock.mockRejectedValueOnce(new Error("Conflito de horário"));
    fireEvent.click(screen.getByRole("button", { name: /Criar recorrência/ }));

    await waitFor(() => {
      expect(toastMock).toHaveBeenCalledWith(
        expect.objectContaining({
          title: "Falha ao criar recorrência",
          description: "Conflito de horário",
        }),
      );
    });
    expect(navigateMock).not.toHaveBeenCalled();
  });
});
