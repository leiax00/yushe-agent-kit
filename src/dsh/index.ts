/**
 * yushe-agent-kit whole-package DSH row (carrier row).
 *
 * The kit's functional components are separate bundle rows (`/skills`,
 * `/rules`, `/presets` subpath exports); this bare-package-name row mounts
 * nothing itself. It exists because the Web client-module discovery only
 * resolves rows whose module name is an exact package specifier: subpath
 * rows (`@scope/pkg/skills`) are skipped, so without a bare-name row the
 * browser half (`./client`, declared in `dsh.client`) would never load and
 * the kit would have no configuration card on the Plugins page. Keep this
 * row exported from the package root (`main`) and mounted by the bundle
 * patch whenever the client half ships.
 */
import type { KitContext } from './types.js'

/** Cordis plugin identity. */
export const name = 'yushe-agent-kit'

export function apply(_ctx: KitContext): void {
  // Carrier row: the host half is intentionally empty. Configuration lives
  // on the presets row (`./presets`); the browser half registers the
  // Plugins-page card keyed by this package name.
}
