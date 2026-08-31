import { lazy } from "react";
import { Route, createRoutesFromElements } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";

const WikiDashboard = lazy(() =>
  import("@/features/wiki/pages/WikiDashboard").then((m) => ({ default: m.WikiDashboard })),
);
const ArticlesListPage = lazy(() =>
  import("@/features/wiki/pages/ArticlesListPage").then((m) => ({ default: m.ArticlesListPage })),
);
const ArticleDetailPage = lazy(() =>
  import("@/features/wiki/pages/ArticleDetailPage").then((m) => ({ default: m.ArticleDetailPage })),
);
const ArticleEditorPage = lazy(() =>
  import("@/features/wiki/components/ArticleEditor").then((m) => ({ default: m.ArticleEditor })),
);
const WikiAskAI = lazy(() =>
  import("@/features/wiki/components/WikiAskAI").then((m) => ({ default: m.WikiAskAI })),
);
const RAGSearchPage = lazy(() =>
  import("@/features/wiki/components/RAGSearchBar").then((m) => ({ default: m.RAGSearchPage })),
);

export const wikiRoutes = createRoutesFromElements(
  <Route
    path="/wiki"
    element={
      <ProtectedRoute>
        <WikiDashboard />
      </ProtectedRoute>
    }
  >
    <Route
      index
      element={
        <ProtectedRoute>
          <WikiDashboard />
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
          <WikiAskAI />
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
  </Route>,
);