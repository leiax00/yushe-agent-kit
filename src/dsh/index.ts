/**
 * yushe-agent-kit package-root entry: the kit's configuration center.
 *
 * The bundle's package-root row (id `yushe-agent-kit`) loads this "." export.
 * It owns the whole-kit Config (one volatile section per component: skills,
 * presets) and provides the `kitConfig` service the component rows consume; the
 * package-root name is also what lets the client-modules scanner carry the
 * browser half (`./client`), whose settings section and row pages all edit
 * this row's Config. See `config/entry.ts` for the row itself
 * and the sibling `skills/` `rules/` `presets/` directories for the
 * component rows (`./skills`, `./rules`, `./presets` exports).
 */
export { apply, Config, inject, name } from './config/entry.js'
