/**
 * Hook para preload inteligente de rotas mais acessadas
 * Usa requestIdleCallback para não bloquear a UI
 */

import { useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { APP_ROUTES } from "@/lib/routing/appRoutes";
import { patientsApi } from "@/api/v2/patients";
import { PatientService } from "@/services/patientService";

// Mapa de componentes para prefetch manual
// Usamos a função de import que o React.lazy usa internamente
const routeImports: Record<string, () => Promise<unknown>> = {
  // Core pages
  [APP_ROUTES.DASHBOARD]: () => import("@/pages/SmartDashboard"),
  [APP_ROUTES.SMART_DASHBOARD]: () => import("@/pages/SmartDashboard"),
  [APP_ROUTES.AGENDA]: () => import("@/pages/Schedule"),
  [APP_ROUTES.PATIENTS]: () => import("@/pages/Patients"),
  [APP_ROUTES.EXERCISES]: () => import("@/pages/Exercises"),
  [APP_ROUTES.EVENTS]: () => import("@/pages/Eventos"),
  [APP_ROUTES.TASKS]: () => import("@/pages/TarefasV2"),
  [APP_ROUTES.FINANCIAL]: () => import("@/pages/Financial"),
  [APP_ROUTES.REPORTS]: () => import("@/pages/Reports"),
  [APP_ROUTES.SETTINGS]: () => import("@/pages/Profile").then((m) => ({ default: m.Profile })),

  // Rotas clínicas essenciais
  "/evolucao-clinica": () => import("@/pages/EvolucaoClinica"),
  "/avaliacao-inicial": () => import("@/pages/AvaliacaoInicial"),
  "/boards": () => import("@/pages/BoardsMain"),
  "/crm-whatsapp": () => import("@/pages/CrmWhatsApp"),
  "/crm": () => import("@/pages/crm/CRMLayout"),
  "/automacoes": () => import("@/pages/automations/AutomationsDashboardPage"),
  "/briefing": () => import("@/pages/briefing/BriefingDashboardPage"),
  "/monitor": () => import("@/pages/events/EventMonitorPage"),
  "/protocols": () => import("@/pages/Protocols"),
  "/templates": () => import("@/pages/Templates"),

  // IA & Inteligência
  "/inteligencia": () => import("@/pages/IntelligenceHub"),

  // Biomecânica submenu
  "/biomechanics": () =>
    import("@/features/biomechanics/BiomechanicsWorkbench").then((m) => ({
      default: m.BiomechanicsWorkbench,
    })),
  "/clinical/biomechanics/posture": () =>
    import("@/features/biomechanics/BiomechanicsWorkbench").then((m) => ({
      default: m.BiomechanicsWorkbench,
    })),
  "/clinical/biomechanics/gait": () =>
    import("@/features/biomechanics/BiomechanicsWorkbench").then((m) => ({
      default: m.BiomechanicsWorkbench,
    })),
  "/clinical/biomechanics/jump": () =>
    import("@/features/biomechanics/BiomechanicsWorkbench").then((m) => ({
      default: m.BiomechanicsWorkbench,
    })),
  "/clinical/biomechanics/functional": () =>
    import("@/features/biomechanics/BiomechanicsWorkbench").then((m) => ({
      default: m.BiomechanicsWorkbench,
    })),

  // Financeiro submenu
  "/financeiro/recibos": () => import("@/pages/financeiro/RecibosPage"),
  "/financeiro/simulador": () => import("@/pages/financeiro/SimuladorReceitasPage"),
  "/financeiro/comissoes": () =>
    import("@/components/financial/CommissionsDashboard").then((m) => ({
      default: m.CommissionsDashboard,
    })),
  "/financeiro/demonstrativo": () => import("@/pages/financeiro/DemonstrativoMensalPage"),

  // Configurações submenu
  "/configuracoes/calendario": () =>
    import("@/pages/Profile").then((m) => ({ default: m.Profile })),
  "/integrations": () => import("@/pages/Integrations"),

  // Admin submenu
  "/admin/analytics": () => import("@/pages/Admin"),
  "/admin/security": () => import("@/pages/SecurityMonitoring"),
  "/admin/audit-logs": () => import("@/pages/AuditLogs"),

  // Operacional
  "/wiki": () => import("@/pages/Wiki"),
  "/inventory": () => import("@/pages/Inventory"),
  "/telemedicine": () => import("@/pages/Telemedicine"),
  "/communications": () => import("@/pages/Communications"),
};

export const useIntelligentPreload = () => {
  useEffect(() => {
    let timer1: NodeJS.Timeout | undefined;
    let timer2: NodeJS.Timeout | undefined;
    let timer3: NodeJS.Timeout | undefined;

    const runIdlePrefetch = () => {
      if (typeof window === "undefined" || !("requestIdleCallback" in window)) {
        return;
      }

      // Onda 1: Rotas críticas mais acessadas (após 2.5s)
      timer1 = setTimeout(() => {
        window.requestIdleCallback(
          () => {
            [
              APP_ROUTES.AGENDA,
              APP_ROUTES.PATIENTS,
              APP_ROUTES.DASHBOARD,
              APP_ROUTES.EXERCISES,
            ].forEach((route) => routeImports[route]?.().catch(() => {}));
          },
          { timeout: 3000 },
        );
      }, 2500);

      // Onda 2: Fluxos clínicos diários e financeiro (após 5s)
      timer2 = setTimeout(() => {
        window.requestIdleCallback(
          () => {
            [
              "/evolucao-clinica",
              "/avaliacao-inicial",
              APP_ROUTES.FINANCIAL,
              "/crm-whatsapp",
            ].forEach((route) => routeImports[route]?.().catch(() => {}));
          },
          { timeout: 4000 },
        );
      }, 5000);

      // Onda 3: Rotas secundárias e inteligência (após 8s)
      timer3 = setTimeout(() => {
        window.requestIdleCallback(
          () => {
            [
              "/boards",
              "/inteligencia",
              "/communications",
              "/briefing",
              "/automacoes",
            ].forEach((route) => routeImports[route]?.().catch(() => {}));
          },
          { timeout: 5000 },
        );
      }, 8000);
    };

    runIdlePrefetch();

    return () => {
      if (timer1) clearTimeout(timer1);
      if (timer2) clearTimeout(timer2);
      if (timer3) clearTimeout(timer3);
    };
  }, []);
};

/**
 * Hook para preload de navegação
 * Usado no Sidebar para fazer prefetch de rotas ao passar o mouse
 */
export const useNavPreload = () => {
  const preloadRoute = useCallback((route: string) => {
    // Normalizar a rota (remover query params se necessário)
    const baseRoute = route.split("?")[0];
    const importFn = routeImports[baseRoute];

    if (importFn) {
      // Dispara o import dinâmico que o Vite/Webpack irá cachear
      importFn().catch(() => {});
    }
  }, []);

  return { preloadRoute };
};

/**
 * Hook para prefetch inteligente de dados (React Query)
 * Chamado no hover de cards de paciente, reduzindo espera no próximo clique
 */
export const usePatientDataPreload = () => {
  const queryClient = useQueryClient();

  const preloadPatientData = useCallback(
    (patientId: string | undefined) => {
      if (!patientId) return;

      // Prefetch do perfil do paciente
      queryClient.prefetchQuery({
        queryKey: ["patient", patientId],
        queryFn: async () => {
          const response = await patientsApi.get(patientId);
          return PatientService.mapToApp(response.data);
        },
        staleTime: 1000 * 60 * 10, // 10 minutes
      }).catch(() => {}); // catch silencioso para não sujar o console
    },
    [queryClient]
  );

  return { preloadPatientData };
};
