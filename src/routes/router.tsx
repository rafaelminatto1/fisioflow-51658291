import { lazy } from 'react';
import { Route, Navigate, createBrowserRouter, createRoutesFromElements } from 'react-router-dom';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { InfrastructureLayout, AppShellLayout } from '@/components/layout/RouterLayouts';
import {
  adminRoutes,
  aiRoutes,
  authRoutes,
  cadastrosRoutes,
  coreRoutes,
  crmRoutes,
  enterpriseRoutes,
  financialRoutes,
  gamificationRoutes,
  marketingRoutes,
  patientsRoutes,
  portalRoutes,
  reportsRoutes,
  whatsappRoutes,
  wikiRoutes,
} from './index';
import { publicCalendarRoutes } from './publicCalendar';
import { RouterErrorElement } from '@/components/error/RouterErrorElement';

const BookingPage = lazy(() =>
  import('@/pages/public/BookingPage').then((module) => ({
    default: module.BookingPage,
  }))
);
const CheckIn = lazy(() => import('@/pages/public/CheckIn'));
const DocumentSigning = lazy(() => import('@/pages/public/DocumentSigning'));
const NpsPublic = lazy(() => import('@/pages/public/NpsPublic'));
const PublicPrescriptionPage = lazy(() => import('@/pages/prescricoes/PublicPrescriptionPage'));
const Install = lazy(() => import('@/pages/Install'));
const SeedData = lazy(() => import('@/pages/SeedData'));
const ErrorPage = lazy(() => import('@/pages/ErrorPage'));
const NotFound = lazy(() => import('@/pages/NotFound'));
const MasterDataHub = lazy(() => import('@/pages/cadastros/MasterDataHub'));
const Surveys = lazy(() => import('@/pages/Surveys'));
const PrivacyPolicy = lazy(() => import('@/pages/PrivacyPolicy'));
const ClinicalMediaHarness = lazy(() => import('@/pages/dev/ClinicalMediaHarness'));

export const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<InfrastructureLayout />} errorElement={<RouterErrorElement />}>
      <Route element={<AppShellLayout />}>
        {authRoutes}
        {coreRoutes}
        {patientsRoutes}
        {cadastrosRoutes}
        {financialRoutes}
        {reportsRoutes}
        {adminRoutes}
        {marketingRoutes}
        {aiRoutes}
        {gamificationRoutes}
        {enterpriseRoutes}
        {whatsappRoutes}
        {crmRoutes}
        {wikiRoutes}
        {portalRoutes}
        {publicCalendarRoutes}

        <Route path="/prescricoes/publica/:qrCode" element={<PublicPrescriptionPage />} />
        <Route path="/agendar/:slug" element={<BookingPage />} />
        <Route path="/satisfacao" element={<Surveys />} />
        <Route path="/checkin" element={<CheckIn />} />
        <Route path="/assinar/:token" element={<DocumentSigning />} />
        <Route path="/nps/:token" element={<NpsPublic />} />
        <Route path="/install" element={<Install />} />
        <Route path="/privacidade" element={<PrivacyPolicy />} />
        <Route path="/privacy" element={<PrivacyPolicy />} />
        <Route
          path="/auth/dev/clinical-media"
          element={import.meta.env.DEV ? <ClinicalMediaHarness /> : <Navigate to="/auth" replace />}
        />
        <Route path="/admin" element={<Navigate to="/admin/analytics" replace />} />
        <Route path="/goals" element={<Navigate to="/cadastros/objetivos" replace />} />
        <Route
          path="/cadastros"
          element={
            <ProtectedRoute>
              <MasterDataHub />
            </ProtectedRoute>
          }
        />
        <Route
          path="/seed-data"
          element={
            <ProtectedRoute>
              <SeedData />
            </ProtectedRoute>
          }
        />
        <Route path="/error" element={<ErrorPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Route>
  ),
  {
    future: {
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_relativeSplatPath: true,
      v7_skipActionErrorRevalidation: true,
    },
  }
);
