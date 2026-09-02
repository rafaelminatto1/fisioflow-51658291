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
  [APP_ROUTES.AGENDA]: () => import("@/pages/Schedule"),
  [APP_ROUTES.PATIENTS]: () => import("@/pages/Patients"),
  [APP_ROUTES.EXERCISES]: () => import("@/pages/Exercises"),
  [APP_ROUTES.EVENTS]: () => import("@/pages/Eventos"),
  [APP_ROUTES.TASKS]: () => import("@/pages/TarefasV2"),
  [APP_ROUTES.NOTES]: () => import("@/pages/Notes"),
  [APP_ROUTES.FINANCIAL]: () => import("@/pages/Financial"),
  [APP_ROUTES.REPORTS]: () => import("@/pages/Reports"),
  [APP_ROUTES.SETTINGS]: () => import("@/pages/Profile").then((m) => ({ default: m.Profile })),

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
    const preloadRoutes = () => {
      if ("requestIdleCallback" in window) {
        // First idle: load the 3 most visited pages
        requestIdleCallback(() => {
          [APP_ROUTES.AGENDA, APP_ROUTES.PATIENTS, APP_ROUTES.EXERCISES].forEach((route) =>
            routeImports[route]?.().catch(() => {}),
          );
        });
        // Second idle: load secondary pages
        requestIdleCallback(
          () => {
            [APP_ROUTES.FINANCIAL, "/inteligencia", "/communications"].forEach((route) =>
              routeImports[route]?.().catch(() => {}),
            );
          },
          { timeout: 5000 },
        );
      }
    };

    // Preload após 3 segundos (usuário já estabilizou na página)
    const timer = setTimeout(preloadRoutes, 3000);

    return () => clearTimeout(timer);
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
