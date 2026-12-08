// Lane: agents (plan 30 step 1). The hardcoding audit as a lab row, so it ratchets: every literal that can decide how
// many, when or how much is reviewed (tools/hardcode.mjs + hardcode-allow.mjs), the behaviour backlog only shrinks,
// and every facility names the need behind it with a signal the sims measure.
//   unreviewed  sites nobody has judged: must be 0
//   backlog     behaviour sites (a table or dice deciding what agents do): never more than BACKLOG; lower it as steps land
//   needless    facilities with no need signal in the sims yet: never more than NEEDLESS; lower it as signals are built
import { scan, tagOf, needs } from '../tools/hardcode.mjs';

const BACKLOG = 57, NEEDLESS = 15;                                     // 2026-12-08, plan 31 T4: lower these, never raise them

export const cases = [{
  id: 'hardcode', lane: 'agents', row: 'P30-1', what: 'every literal judged; the behaviour backlog and needless facilities only shrink',
  async run() {
    const sites = scan().map(s => ({ ...s, tag: tagOf(s) })), N = await needs();
    const un = sites.filter(s => !s.tag), back = sites.filter(s => s.tag?.tag === 'behaviour'), bare = N.filter(n => !n.ok);
    return [
      { name: 'unreviewed', value: un.length, bar: 0, unit: '', ok: un.length === 0, note: un.slice(0, 3).map(s => s.key).join(', ') },
      { name: 'backlog', value: back.length, bar: BACKLOG, unit: '', ok: back.length <= BACKLOG, note: `${sites.length} sites` },
      { name: 'needless', value: bare.length, bar: NEEDLESS, unit: '', ok: bare.length <= NEEDLESS, note: bare.slice(0, 4).map(n => n.name).join(', ') },
    ];
  },
}];
