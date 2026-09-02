import { lazy } from "react";
import { Route } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";

const WikiWorkspacePage = lazy(() => import("@/pages/Wiki"));
const ArticlesListPage = lazy(() => import("@/features/wiki/pages/ArticlesListPage"));
const ArticleDetailPage = lazy(() => import("@/features/wiki/pages/ArticleDetailPage"));
const ArticleEditorPage = lazy(() => import("@/features/wiki/components/ArticleEditor"));
const AIHubView = lazy(() =>
  import("@/features/wiki/components/AIHubView").then((m) => ({ default: m.AIHubView })),
);
const RAGSearchPage = lazy(() =>
  import("@/features/wiki/components/RAGSearchBar").then((m) => ({ default: m.RAGSearchPage })),
);

/**
 * Exporta ELEMENTOS JSX, como os outros 14 arquivos de rota.
 *
 * `router.tsx` ja envolve tudo no proprio `createRoutesFromElements` e
 * interpola este valor como filho (`{wikiRoutes}`). Converter aqui tambem
 * colocava objetos de rota crus no meio do JSX, e o React tentava
 * renderiza-los:
 *
 *   Objects are not valid as a React child
 *   (found: object with keys {id, caseSensitive, element, Component, ...})
 *
 * Resultado: tela branca na aplicacao inteira, nao so nas rotas da wiki.
 */
export const wikiRoutes = (
  <Route
    path="/wiki"
    element={
      <ProtectedRoute>
        <WikiWorkspacePage />
      </ProtectedRoute>
    }
  >
    <Route
      index
      element={
        <ProtectedRoute>
          <WikiWorkspacePage />
        </ProtectedRoute>
      }
    />
    <Route
      path="articles"
      element={
        <ProtectedRoute>
          <ArticlesListPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="articles/new"
      element={
        <ProtectedRoute>
          <ArticleEditorPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="articles/:id"
      element={
        <ProtectedRoute>
          <ArticleDetailPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="articles/:id/edit"
      element={
        <ProtectedRoute>
          <ArticleEditorPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="ask"
      element={
        <ProtectedRoute>
          <AIHubView />
        </ProtectedRoute>
      }
    />
    <Route
      path="search"
      element={
        <ProtectedRoute>
          <RAGSearchPage />
        </ProtectedRoute>
      }
    />
  </Route>
);