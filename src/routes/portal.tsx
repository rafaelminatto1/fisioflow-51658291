/**
 * Routes — Portal do Paciente (R5)
 *
 * Página PÚBLICA em /portal/:slug. Sem auth, sem ProtectedRoute. A página
 * faz fetch em /portal/:slug (mesma origem); mutações passam por magic-link
 * em /portal/mutate.
 */

import { lazy } from "react";
import { Route } from "react-router-dom";

const PatientPortalPage = lazy(
  () =>
    import(
      /* webpackChunkName: "patient-portal-page" */
      "@/features/portal/pages/PatientPortalPage"
    ).then((m) => ({ default: m.PatientPortalPage })),
);

export const portalRoutes = <Route path="/portal/:slug" element={<PatientPortalPage />} />;