/**
 * Harness visual do modal de agendamento.
 *
 * Existe porque o modal só é alcançável atrás de login e de dados reais, o que
 * torna impossível conferir o layout (duas colunas no desktop, empilhado no
 * celular) sem uma clínica de verdade. Aqui ele monta com paciente, terapeuta e
 * estagiário fixos, sem rede — é o que o teste de screenshot do Playwright
 * abre. Segue o mesmo formato do `clinical-media-harness`.
 *
 * `?view=modal|pagamento|recorrencia|serie` escolhe o que renderizar.
 */
import "temporal-polyfill/global";
import "../../../src/index.css";

import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";

import { TooltipProvider } from "../../../src/components/ui/tooltip";
import { ThemeProvider } from "../../../src/components/ui/theme";
import { AuthContext, type AuthContextType } from "../../../src/contexts/AuthContext";
import { AppointmentModalHarness } from "../../../src/pages/dev/AppointmentModalHarness";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Elemento root não encontrado para o harness do modal de agendamento.");
}

/** Sem retry: o harness roda offline e retentar só atrasa a screenshot. */
const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
});

const authValue: AuthContextType = {
  user: { uid: "11111111-1111-1111-1111-111111111111", email: "harness@fisioflow.dev" } as any,
  profile: null,
  loading: false,
  initialized: true,
  sessionCheckFailed: false,
  signIn: async () => ({ error: null }),
  signUp: async () => ({ error: null, user: null }),
  signOut: async () => {},
  resetPassword: async () => ({ error: null }),
  updatePassword: async () => ({ error: null }),
  updateProfile: async () => ({ error: null }),
  refreshProfile: async () => {},
};

createRoot(container).render(
  <QueryClientProvider client={queryClient}>
    <AuthContext.Provider value={authValue}>
      <MemoryRouter>
        <ThemeProvider>
          <TooltipProvider>
            <AppointmentModalHarness />
          </TooltipProvider>
        </ThemeProvider>
      </MemoryRouter>
    </AuthContext.Provider>
  </QueryClientProvider>,
);
