/**
 * The `/yushe-agent-kit/catalog` route: a read-only inventory of what the
 * package ships, for the kit's own config pages.
 *
 * The skills config page needs the list of shipped skills (name, description,
 * and which ones cannot be served) beside the settings the official settings
 * channel already carries; no Host remote names a third-party provider's
 * candidates, so the config center answers that one request itself. The
 * settings are written only through the official channel (`configForms` /
 * `configEditor`), never through this route.
 *
 * GET answers `{ skills: CatalogSkill[] }`; other methods get 405.
 */
/** One shipped skill as the catalog reports it. */
export interface CatalogSkill {
  /** Skill name (the directory name when SKILL.md did not parse). */
  readonly name: string
  /** Declared description; absent for a skill that cannot be served. */
  readonly description?: string
  /** Why the skill cannot be served; absent when it can. */
  readonly error?: string
}

/** Structural context surface the route touches. */
export interface CatalogRouteContext {
  effect(execute: () => () => Promise<void> | void, label?: string): void
}

/** Native http wire shapes the route handler touches. */
interface RouteRequest {
  readonly method?: string
}

interface RouteResponse {
  writeHead(status: number, headers?: Record<string, string>): unknown
  end(body?: string): unknown
}

interface WebServerScope {
  readonly webServer: { register(route: unknown): () => void | Promise<void> }
}

/** Inputs the route needs from the owning config row. */
export interface CatalogRouteInputs {
  /** The shipped skills, read fresh on every request. */
  skills(): Promise<readonly CatalogSkill[]>
}

/**
 * Register the catalog route on the webServer scope, tied to the config row's
 * lifetime through `ctx.effect`.
 */
export function registerCatalogRoute(
  ctx: CatalogRouteContext,
  scope: WebServerScope,
  inputs: CatalogRouteInputs,
): void {
  const route = {
    name: 'yushe-agent-kit-catalog',
    kind: 'exact',
    path: '/yushe-agent-kit/catalog',
    handler: async (req: RouteRequest, res: RouteResponse): Promise<void> => {
      const send = (status: number, body: unknown): void => {
        res.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' })
        res.end(JSON.stringify(body))
      }
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        res.writeHead(405, { allow: 'GET, HEAD' })
        res.end()
        return
      }
      try {
        const skills = await inputs.skills()
        if (req.method === 'HEAD') {
          res.writeHead(200, { 'content-type': 'application/json', 'cache-control': 'no-store' })
          res.end()
          return
        }
        send(200, { skills })
      } catch (error) {
        send(500, { error: String((error as Error)?.message ?? error) })
      }
    },
  }
  ctx.effect(() => scope.webServer.register(route), 'yushe-agent-kit: catalog route')
}
