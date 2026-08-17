import { Hono } from 'hono'

import { forbidden, problem } from './http/problem.js'
import { staffContext } from './middleware/context.js'
import { identityRoutes } from './modules/identity/routes.js'
import { patientRoutes } from './modules/patients/routes.js'
import { schedulingRoutes } from './modules/scheduling/routes.js'
import type { AppEnv } from './types.js'

export function createApp(): Hono<AppEnv> {
  const app = new Hono<AppEnv>()

  app.use('*', async (c, next) => {
    c.set('requestId', c.req.header('cf-ray') ?? crypto.randomUUID())
    await next()
  })

  app.get('/api/v1/health/live', (c) =>
    c.json({ status: 'ok' as const, timestamp: new Date().toISOString() }),
  )

  app.get('/api/v1/health/ready', (c) =>
    c.json({ status: 'ready' as const, timestamp: new Date().toISOString() }),
  )

  // Tudo abaixo exige contexto de staff resolvido no servidor.
  app.use('/api/v1/*', staffContext)
  app.route('/api/v1', identityRoutes)
  app.route('/api/v1', schedulingRoutes)
  app.route('/api/v1', patientRoutes)

  // DEC-020: relatórios/painéis financeiros exigem permission própria, que
  // fisioterapeuta e estagiário não têm. A rota existe para que a negativa seja
  // testável hoje; o relatório em si é de outra onda.
  app.get('/api/v1/reports/financial', (c) =>
    c.get('permissions').has('finance.report.read')
      ? c.json({ status: 'not_implemented' as const }, 501)
      : forbidden(c),
  )

  app.notFound((c) => problem(c, 404, 'route_not_found'))

  app.onError((error, c) => {
    // Mensagem de erro nunca vaza para o cliente: só um código e o traceId.
    console.error(JSON.stringify({ requestId: c.get('requestId'), name: error.name }))
    return problem(c, 500, 'internal_error')
  })

  return app
}
