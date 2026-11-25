/**
 * The `/yushe-agent-kit/config` route: the details-page card's data channel.
 *
 * GET answers the live kitConfig snapshot; POST writes the `presets` section
 * back through the official config editor (`configEditor.edit`), the same
 * write channel the settings form uses. Volatile fields update in place, and
 * the row's `settings/document-updated` listener rebroadcasts through the
 * kitConfig service, so saving never restarts a fiber.
 */
import type { KitConfigSnapshot, PresetsConfigSection } from './kit-config.js'

/** Structural context surface the route touches. */
export interface ConfigRouteContext {
  readonly fiber?: {
    readonly entry?: { readonly options: { readonly id?: string } }
  }
  readonly logger?: { warn(message: string): void }
  effect(execute: () => () => Promise<void> | void, label?: string): void
  get?<T = unknown>(name: string): T | undefined
}

/** Native http wire shapes the route handler touches. */
interface RouteRequest {
  readonly method?: string
  [Symbol.asyncIterator](): AsyncIterableIterator<Buffer>
}

interface RouteResponse {
  writeHead(status: number, headers?: Record<string, string>): unknown
  end(body?: string): unknown
}

/** The write channel the POST handler uses (the official config editor). */
interface ConfigEditor {
  edit(entry: unknown, change: (current: Record<string, unknown>) => Record<string, unknown>): Promise<void>
}

interface WebServerScope {
  readonly webServer: { register(route: unknown): () => void | Promise<void> }
}

/** Inputs the route needs from the owning config row. */
export interface ConfigRouteInputs {
  /** Current live snapshot (volatile proxies unwrapped). */
  snapshot(): KitConfigSnapshot
  /** This row's loader entry id, for diagnostics. */
  entryId: string
}

/**
 * Register the config route on the webServer scope, tied to the config row's
 * lifetime through `ctx.effect`.
 */
export function registerConfigRoute(
  ctx: ConfigRouteContext,
  scope: WebServerScope,
  inputs: ConfigRouteInputs,
): void {
  const route = {
    name: 'yushe-agent-kit-config',
    kind: 'exact',
    path: '/yushe-agent-kit/config',
    handler: async (req: RouteRequest, res: RouteResponse): Promise<void> => {
      const send = (status: number, body: unknown): void => {
        res.writeHead(status, { 'content-type': 'application/json' })
        res.end(JSON.stringify(body))
      }
      if (req.method === 'GET') {
        send(200, inputs.snapshot())
        return
      }
      if (req.method !== 'POST') {
        res.writeHead(405)
        res.end()
        return
      }
      try {
        const chunks: Buffer[] = []
        let total = 0
        for await (const chunk of req) {
          total += chunk.length
          if (total > 64 * 1024) {
            send(413, { error: 'config payload too large' })
            return
          }
          chunks.push(chunk)
        }
        const body = JSON.parse(Buffer.concat(chunks).toString('utf8')) as Partial<{ presets: PresetsConfigSection }>
        const presets = body.presets
        if (typeof presets?.fallback?.provider !== 'string' || typeof presets?.fallback?.model !== 'string'
          || !Array.isArray(presets?.routes)) {
          send(400, { error: 'presets{fallback{provider,model}, routes[]} is required' })
          return
        }
        const entry = ctx.fiber?.entry
        const editor = ctx.get?.('configEditor') as ConfigEditor | undefined
        if (entry === undefined || editor === undefined) {
          send(409, { error: 'configuration cannot be saved in this profile' })
          return
        }
        await editor.edit(entry, current => ({
          ...current,
          presets: { fallback: presets.fallback, routes: presets.routes },
        }))
        // In place for volatile fields; the document-updated listener
        // rebroadcasts through the kitConfig service.
        send(200, inputs.snapshot())
      } catch (error) {
        send(400, { error: String((error as Error)?.message ?? error) })
      }
    },
  }
  ctx.effect(() => scope.webServer.register(route), 'yushe-agent-kit: config route')
}
