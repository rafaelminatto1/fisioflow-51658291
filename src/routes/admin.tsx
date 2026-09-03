/**
 * FisioFlow - Rotas de Administração
 * @module routes/admin
 */

import { lazy } from "react";
import { Route, Navigate } from "react-router-dom";
import { ProtectedRoute } from "@/components/ProtectedRoute";

// Lazy loads - Admin
const UserManagement = lazy(
  () => import(/* webpackChunkName: "admin-users" */ "@/pages/UserManagement"),
);
const AuditLogs = lazy(() => import(/* webpackChunkName: "admin-audit" */ "@/pages/AuditLogs"));
const EventsLakePage = lazy(
  () => import(/* webpackChunkName: "admin-events-lake" */ "@/pages/EventsLakePage"),
);
const SecurityMonitoring = lazy(
  () => import(/* webpackChunkName: "admin-security" */ "@/pages/SecurityMonitoring"),
);
const SecuritySettings = lazy(
  () => import(/* webpackChunkName: "settings-security" */ "@/pages/SecuritySettings"),
);
const AdminCRUD = lazy(() => import(/* webpackChunkName: "admin-crud" */ "@/pages/AdminCRUD"));
const Admin = lazy(() => import(/* webpackChunkName: "admin-analytics" */ "@/pages/Admin"));
const AdvancedAnalytics = lazy(
  () => import(/* webpackChunkName: "analytics-advanced" */ "@/pages/AdvancedAnalytics"),
);
const CohortAnalysis = lazy(
  () => import(/* webpackChunkName: "analytics-cohorts" */ "@/pages/CohortAnalysis"),
);
const PreCadastroAdmin = lazy(
  () => import(/* webpackChunkName: "pre-cadastro-admin" */ "@/pages/PreCadastroAdmin"),
);
const ProfessionalManagement = lazy(
  () =>
    import(/* webpackChunkName: "admin-professionals" */ "@/pages/admin/ProfessionalManagement"),
);

const PendingUsersPage = lazy(
  () => import(/* webpackChunkName: "admin-pending" */ "@/pages/admin/PendingUsersPage"),
);

const ROPAViewer = lazy(
  () => import(/* webpackChunkName: "admin-lgpd-ropa" */ "@/pages/admin/ROPAViewer"),
);

const SystemHealthPage = lazy(
  () => import(/* webpackChunkName: "admin-system-health" */ "@/pages/admin/SystemHealthPage"),
);

const VisualQAHistoryPage = lazy(
  () =>
    import(
      /* webpackChunkName: "admin-visual-qa" */ "@/features/admin/pages/VisualQAHistoryPage"
    ),
);

const ObservabilityPage = lazy(
  () =>
    import(
      /* webpackChunkName: "admin-observability" */ "@/features/admin/pages/ObservabilityPage"
    ),
);

// Supervisor (R5 Fase 2)
const SupervisorDashboardPage = lazy(
  () =>
    import(
      /* webpackChunkName: "supervisor-dashboard" */ "@/features/supervisor/pages/SupervisorDashboardPage"
    ),
);
const SupervisorMfaSetupPage = lazy(
  () =>
    import(
      /* webpackChunkName: "supervisor-mfa" */ "@/features/supervisor/pages/SupervisorMfaSetupPage"
    ),
);
const RequireSupervisorMfa = lazy(
  () =>
    import(
      /* webpackChunkName: "supervisor-mfa-guard" */ "@/features/supervisor/components/RequireSupervisorMfa"
    ),
);

// Goals Admin
const GoalProfileListPage = lazy(
  () => import(/* webpackChunkName: "goals-list" */ "@/pages/admin/goals/GoalProfileListPage"),
);
const GoalProfileEditorPage = lazy(
  () => import(/* webpackChunkName: "goals-editor" */ "@/pages/admin/goals/GoalProfileEditorPage"),
);

// Gamification Admin
const AdminGamificationPage = lazy(
  () =>
    import(
      /* webpackChunkName: "gamification-admin" */ "@/pages/admin/gamification/AdminGamificationPage"
    ),
);

export const adminRoutes = (
  <>
    {/* Admin - Requires admin role */}
    <Route
      path="/admin/users"
      element={
        <ProtectedRoute allowedRoles={["admin"]}>
          <UserManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/audit-logs"
      element={
        <ProtectedRoute allowedRoles={["admin"]}>
          <AuditLogs />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/invitations"
      element={<Navigate to="/admin/users?tab=invitations" replace />}
    />
    <Route
      path="/admin/security"
      element={
        <ProtectedRoute allowedRoles={["admin"]}>
          <SecurityMonitoring />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/crud"
      element={
        <ProtectedRoute allowedRoles={["admin", "fisioterapeuta"]}>
          <AdminCRUD />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/organization"
      element={<Navigate to="/settings?tab=organization" replace />}
    />
    <Route
      path="/admin/analytics"
      element={
        <ProtectedRoute allowedRoles={["admin", "fisioterapeuta"]}>
          <Admin />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/events-lake"
      element={
        <ProtectedRoute allowedRoles={["admin"]}>
          <EventsLakePage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/cohorts"
      element={
        <ProtectedRoute allowedRoles={["admin", "fisioterapeuta"]}>
          <CohortAnalysis />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/goals"
      element={
        <ProtectedRoute allowedRoles={["admin", "fisioterapeuta"]}>
          <GoalProfileListPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/goals/:id"
      element={
        <ProtectedRoute allowedRoles={["admin", "fisioterapeuta"]}>
          <GoalProfileEditorPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/gamification"
      element={
        <ProtectedRoute allowedRoles={["admin", "fisioterapeuta"]}>
          <AdminGamificationPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/professionals"
      element={
        <ProtectedRoute allowedRoles={["admin"]}>
          <ProfessionalManagement />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/usuarios-pendentes"
      element={
        <ProtectedRoute allowedRoles={["admin"]}>
          <PendingUsersPage />
        </ProtectedRoute>
      }
    />

    {/* Security Settings */}
    <Route
      path="/security-settings"
      element={
        <ProtectedRoute allowedRoles={["admin"]}>
          <SecuritySettings />
        </ProtectedRoute>
      }
    />
    <Route
      path="/security-monitoring"
      element={
        <ProtectedRoute allowedRoles={["admin"]}>
          <SecurityMonitoring />
        </ProtectedRoute>
      }
    />

    {/* Pre-cadastro Admin */}
    <Route
      path="/pre-cadastro-admin"
      element={
        <ProtectedRoute allowedRoles={["admin"]}>
          <PreCadastroAdmin />
        </ProtectedRoute>
      }
    />

    {/* Analytics */}
    <Route
      path="/analytics"
      element={
        <ProtectedRoute allowedRoles={["admin", "fisioterapeuta"]}>
          <AdvancedAnalytics />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/lgpd/ropa"
      element={
        <ProtectedRoute allowedRoles={["admin"]}>
          <ROPAViewer />
        </ProtectedRoute>
      }
    />
    <Route
      path="/admin/system-health"
      element={
        <ProtectedRoute allowedRoles={["admin"]}>
          <SystemHealthPage />
        </ProtectedRoute>
      }
    />
    <Route
          path="/admin/visual-qa"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <VisualQAHistoryPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin/observability"
          element={
            <ProtectedRoute allowedRoles={["admin"]}>
              <ObservabilityPage />
            </ProtectedRoute>
          }
        />

    {/* Supervisor Portal (R5 Fase 2) — MFA gate antes do dashboard */}
    <Route
      path="/supervisor/mfa-setup"
      element={
        <ProtectedRoute allowedRoles={["admin", "supervisor"]}>
          <SupervisorMfaSetupPage />
        </ProtectedRoute>
      }
    />
    <Route
      path="/supervisor/dashboard"
      element={
        <ProtectedRoute allowedRoles={["admin", "supervisor"]}>
          <RequireSupervisorMfa>
            <SupervisorDashboardPage />
          </RequireSupervisorMfa>
        </ProtectedRoute>
      }
    />
  </>
);