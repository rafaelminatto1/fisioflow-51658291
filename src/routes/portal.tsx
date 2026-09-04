/**
 * FisioFlow - Rotas do Portal do Paciente
 * @module routes/portal
 */

import React, { lazy, Suspense } from "react";
import { Route } from "react-router-dom";
import { PatientAuthProvider } from "@/contexts/PatientAuthContext";
import { PatientAuthGuard } from "@/components/portal/PatientAuthGuard";
import { PatientWebLayout } from "@/components/portal/PatientWebLayout";
import { Activity } from "lucide-react";

// Lazy-loaded pages do portal
const PortalLogin = lazy(
  () => import(/* webpackChunkName: "portal-login" */ "@/pages/portal/PortalLogin"),
);
const PatientPortal = lazy(
  () => import(/* webpackChunkName: "portal-patient" */ "@/pages/PatientPortal"),
);

const LoadingFallback = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="text-center space-y-3">
      <Activity className="h-10 w-10 text-[#005F73] animate-pulse mx-auto" />
      <p className="text-sm font-medium text-slate-600">Carregando...</p>
    </div>
  </div>
);

const PortalRouteWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <PatientAuthProvider>
    <PatientAuthGuard>
      <PatientWebLayout>
        <Suspense fallback={<LoadingFallback />}>{children}</Suspense>
      </PatientWebLayout>
    </PatientAuthGuard>
  </PatientAuthProvider>
);

const PortalLoginWrapper: React.FC = () => (
  <PatientAuthProvider>
    <Suspense fallback={<LoadingFallback />}>
      <PortalLogin />
    </Suspense>
  </PatientAuthProvider>
);

export const portalRoutes = (
  <>
    {/* Rota pública de Login do Paciente */}
    <Route path="/portal/login" element={<PortalLoginWrapper />} />

    {/* Rotas autenticadas do Portal do Paciente */}
    <Route
      path="/portal"
      element={
        <PortalRouteWrapper>
          <PatientPortal />
        </PortalRouteWrapper>
      }
    />
    <Route
      path="/portal/appointments"
      element={
        <PortalRouteWrapper>
          <PatientPortal defaultTab="appointments" />
        </PortalRouteWrapper>
      }
    />
    <Route
      path="/portal/exercises"
      element={
        <PortalRouteWrapper>
          <PatientPortal defaultTab="exercises" />
        </PortalRouteWrapper>
      }
    />
    <Route
      path="/portal/progress"
      element={
        <PortalRouteWrapper>
          <PatientPortal defaultTab="progress" />
        </PortalRouteWrapper>
      }
    />
    <Route
      path="/portal/financial"
      element={
        <PortalRouteWrapper>
          <PatientPortal defaultTab="financial" />
        </PortalRouteWrapper>
      }
    />
    <Route
      path="/portal/documents"
      element={
        <PortalRouteWrapper>
          <PatientPortal defaultTab="documents" />
        </PortalRouteWrapper>
      }
    />
  </>
);
