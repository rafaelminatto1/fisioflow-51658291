import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'

import { App } from './App.js'
import { SessionProvider } from './features/auth/SessionContext.js'

const container = document.getElementById('root')
if (container === null) {
  throw new Error('elemento #root ausente')
}

createRoot(container).render(
  <StrictMode>
    <BrowserRouter>
      <SessionProvider>
        <App />
      </SessionProvider>
    </BrowserRouter>
  </StrictMode>,
)
