import { useEffect } from "react";
import { RouterProvider } from "react-router-dom";
import { router } from "./routes/router";
import { AppProviders, useAppRuntime } from "@/app/AppRuntime";
import { fisioLogger as logger } from "@/lib/errors/logger";

const App = () => {
  useAppRuntime("App");

  // Global 404/route monitoring via popstate and performance observer
  useEffect(() => {
    const logNavigation = () => {
      const pathname = window.location.pathname;
      console.log(
        `%c[FisioFlow Route] ${pathname}`,
        "color: #0ea5e9; font-weight: bold;",
        { search: location.search },
      );

      // Known route prefixes for 404 detection
      const knownPrefixes = [
        "/", "/welcome", "/auth", "/pre-cadastro",
        "/triagem", "/inscricao",
        "/feedback-pre-cadastro", "/pending-approval", "/privacidade", "/privacy",
        "/pacientes", "/patients", "/patient-evolution", "/patient-evolution-report",
        "/session-evolution", "/financial", "/financeiro", "/agenda", "/schedule",
        "/exercises", "/exercicios", "/protocols", "/templates", "/automacoes",
        "/crm-whatsapp", "/crm", "/whatsapp", "/analytics", "/ai-hub", "/telemedicine",
        "/settings", "/profile", "/organization", "/admin", "/base-conhecimento", "/configuracoes",
        "/notes",
        "/evolucao-clinica", "/avaliacao-inicial", "/eventos",
        "/tarefas", "/cadastros", "/communications", "/reports", "/relatorios", "/goals",
        "/prescricoes", "/agendar", "/satisfacao", "/checkin", "/assinar",
        "/nps", "/install", "/seed-data", "/error", "/inteligencia", "/ia-studio", "/smart-dashboard", "/smart-ai", "/bi",
        "/biomecanica", "/biomechanics", "/clinical", "/clinical-tests", "/computer-vision", "/augmented-reality",
        "/boards", "/gamification", "/enterprise", "/marketing", "/wiki", "/vouchers", "/indicacao", "/tv",
        "/portal",
      ];

      const isKnown = knownPrefixes.some(
        (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
      );

      if (!isKnown) {
        console.warn(
          `%c[FisioFlow 404 Detect] Rota nao reconhecida: ${pathname}`,
          "color: #f59e0b; font-weight: bold; font-size: 13px;",
          { fullPath: pathname + location.search },
        );
        logger.warn("Unrecognized route accessed", {
          pathname,
          search: location.search,
        }, "App");
      }
    };

    logNavigation();
    window.addEventListener("popstate", logNavigation);
    return () => window.removeEventListener("popstate", logNavigation);
  }, []);

  return (
    <AppProviders>
      <RouterProvider router={router} />
    </AppProviders>
  );
};

export default App;
