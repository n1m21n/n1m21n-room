// Registries that hold parts of a street (use roots, furnishings, night panes, shutters, hours parts) let them go here.
// [S: a shape] a root not in the scene this long after it was made never will be: a street built and dropped before
// he looked (a stepped build takes well under this)
export const UNSEEN_MS = 60000;
// a registry's entry (a building's furnishings, night panes, shutter, hours part) out of the scene: drop it once it was shown
// and its street went, or when it was never shown in UNSEEN_MS (its street was dropped while still building). Kept, it held
// that whole street through its parents
export function stale(o, seen) { if (seen) return true; const u = o.userData, now = performance.now(); return now - (u.outAt ??= now) > UNSEEN_MS; }
// is o g or inside it
export const within = (o, g) => { for (let p = o; p; p = p.parent) if (p === g) return true; return false; };
