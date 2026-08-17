import { createRuntimePool } from '@moocafisio/db/runtime'

import { createApp } from './app.js'
import type { AppBindings } from './types.js'

interface WorkerEnv {
  readonly AUTH_ISSUER: string
  readonly AUTH_STAFF_AUDIENCE: string
  readonly AUTH_JWKS: string
  readonly HYPERDRIVE_STAFF: { readonly connectionString: string }
  readonly HYPERDRIVE_AUTH: { readonly connectionString: string }
}

const app = createApp()

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    // Pools por invocação; Hyperdrive faz o pooling real do outro lado.
    const bindings: AppBindings = {
      AUTH_ISSUER: env.AUTH_ISSUER,
      AUTH_STAFF_AUDIENCE: env.AUTH_STAFF_AUDIENCE,
      AUTH_JWKS: env.AUTH_JWKS,
      staffPool: createRuntimePool({
        connectionString: env.HYPERDRIVE_STAFF.connectionString,
      }),
      authPool: createRuntimePool({
        connectionString: env.HYPERDRIVE_AUTH.connectionString,
      }),
    }

    return app.fetch(request, bindings, ctx)
  },
}
