// The town as main.js has it when it is about to work out the first five years (the same order: the spiral world, then the
// households, then the plan they stand on), built in node with no browser. Used by tools/settle.mjs and tests/settled.mjs;
// the settled file is for exactly this shape, and the game checks the shape before it uses the file.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const SITE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = p => path.join(SITE, p);

export async function baselineTown(seed = 'n1m21n') {
  const ctx = new Proxy({}, { get: (t, k) => typeof k === 'string' && /^[a-z]/.test(k) ? (t[k] ??= function () { return { addColorStop() {}, width: 10, data: new Uint8ClampedArray(4) }; }) : undefined });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, getContext: () => ctx, style: {} }) };
  globalThis.location ??= { search: '' };
  const C = await import(at('src/open/citygen.js')), { makeTownWorld } = await import(at('src/open/towngen.js'));
  const { toSeed } = await import(at('src/world/seed.js')), { makeTown } = await import(at('src/social/town.js'));
  const { gameOnPlan } = await import(at('src/open/agents/game.js')), { fleetOf } = await import(at('src/social/travel.js'));
  const { detSort } = await import(at('src/pow.js'));
  const world = toSeed(seed); let TN = null;
  const SPIRAL = detSort(() => makeTownWorld(world, { PX: C.PX, PZ: C.PZ, beachZ0: C.BEACH_Z0, farMat: C.farMat, lotState: () => ({ open: true, busy: 0.5 }), standingNow: () => fleetOf(TN) }));
  TN = detSort(() => makeTown({ seed }));
  C.setTownWorld(SPIRAL);
  if (!detSort(() => gameOnPlan(TN, SPIRAL.plan, world))) throw new Error('no households file for this seed');
  TN._dz = SPIRAL.dz;
  return TN;
}
