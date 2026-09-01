import { lazy } from 'react';
import { Route } from 'react-router-dom';
import { ProfessionalRoute } from '@/components/ProtectedRoute';

const BrowserAgentsPage = lazy(() =>
  import('@/features/browser-automation/pages/BrowserAgentsPage').then((module) => ({
    default: module.BrowserAgentsPage,
  }))
);

/**
 * Exporta ELEMENTOS JSX, nao o retorno de `createRoutesFromElements`.
 *
 * `router.tsx` interpola isto dentro do proprio
 * `createRoutesFromElements(<Route>...{browserAutomationRoutes}...</Route>)`.
 * Converter aqui tambem produzia objetos de rota crus no meio do JSX, e o React
 * tentava renderiza-los como filhos:
 *
 *   Objects are not valid as a React child
 *   (found: object with keys {id, caseSensitive, element, Component, ...})
 *
 * Isso derrubava a aplicacao inteira em tela branca, nao so estas duas rotas.
 */
export const browserAutomationRoutes = (
  <>
    <Route
      path="/automacoes/agentes"
      element={
        <ProfessionalRoute>
          <BrowserAgentsPage />
        </ProfessionalRoute>
      }
    />
    <Route
      path="/wiki/importar-artigo"
      element={
        <ProfessionalRoute>
          <BrowserAgentsPage />
        </ProfessionalRoute>
      }
    />
  </>
);
