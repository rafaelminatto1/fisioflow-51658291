import { Navigate, Route, Routes } from 'react-router-dom'

import { LoginPage } from './features/auth/LoginPage.js'
import { useSession } from './features/auth/SessionContext.js'
import { PatientDetailPage } from './features/patients/PatientDetailPage.js'
import { PatientListPage } from './features/patients/PatientListPage.js'
import { SchedulePage } from './features/schedule/SchedulePage.js'

function RequireSession({ children }: { children: React.ReactElement }) {
  const { token } = useSession()
  return token === null ? <Navigate to="/entrar" replace /> : children
}

export function App() {
  const { token } = useSession()

  return (
    <Routes>
      <Route path="/entrar" element={<LoginPage />} />
      {/* DEC-022: pós-login vai direto para a agenda, sem escolher clínica. */}
      <Route
        path="/"
        element={<Navigate to={token === null ? '/entrar' : '/agenda'} replace />}
      />
      <Route
        path="/agenda"
        element={
          <RequireSession>
            <SchedulePage />
          </RequireSession>
        }
      />
      <Route
        path="/pacientes"
        element={
          <RequireSession>
            <PatientListPage />
          </RequireSession>
        }
      />
      <Route
        path="/pacientes/:patientId"
        element={
          <RequireSession>
            <PatientDetailPage />
          </RequireSession>
        }
      />
    </Routes>
  )
}
