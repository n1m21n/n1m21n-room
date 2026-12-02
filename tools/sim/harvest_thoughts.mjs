// Harvest real SimCore cognitive states across eras, weather, emotions, and worlds into JSONL
// for fine-tuning a small personal Inner Voice LoRA (see inner_voice_llm_plan.md).
// Usage: node tools/sim/harvest_thoughts.mjs [--seeds=12] [--days=4] [--out=tools/sim/data/harvested_states.jsonl]
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { makeSimCore } from '../../site/src/sim/core.js';
import { generateThought } from '../../site/src/sim/thought_gen.js';
import { mindToMusicProfile } from '../../site/src/sim/music_mind.js';

const arg = (k, d) => {
  const a = process.argv.find(x => x.startsWith('--' + k + '='));
  return a ? a.split('=')[1] : d;
};

const SEEDS = +arg('seeds', 12);
const DAYS = +arg('days', 4);
const OUT = arg('out', 'tools/sim/data/harvested_states.jsonl');
const ERAS = ['modern', 'modern', 'forager', 'craft', 'contemplative'];

const rows = [];
for (let s = 1; s <= SEEDS; s++) {
  const era = ERAS[(s - 1) % ERAS.length];
  const c = makeSimCore({ seed: 700 + s, withGrid: true, era });
  c.advance(1440); // warmup day 0
  const end = c.time.tMin + DAYS * 1440;
  let guard = 0;
  while (c.time.tMin < end && guard++ < 600) {
    const act = c.pickAct();
    c.runAct(act);
    if (act === 'sleep' || act === 'nap_bench') continue;
    if (guard % 2 !== 0) continue; // sample every other waking act for rich diversity
    const sp = c.spatial.sense();
    const wx = c.weather.at(c.time.tMin);
    const rec = c.memory.lastRecall;
    const blend = c.emotionBlend().map(b => `${b.name} ${Math.round(b.weight * 100)}%`).join(' + ');
    const mp = (act === 'keys' || act === 'guitar') ? mindToMusicProfile(c) : null;
    const state = {
      act,
      zone: sp.zone,
      hour: Math.round(c.time.hour),
      weather: wx.kind,
      weekend: wx.isWeekend,
      emo: c.emotion.current,
      emo_blend: blend,
      valence: +c.affect.valence.toFixed(2),
      stress: +c.affect.stress.toFixed(2),
      workspace: c.workspace.last?.module || 'curiosity',
      subconscious: (c.workspace.history || []).slice(-3).map(h => `${h.module}:${h.focus}`),
      memory: rec ? `${rec.act} in ${rec.zone}` : null,
      future_goal: c.intents.held?.[0]?.id || c.goal?.act || null,
      era,
      era_anxiety: c.era.anxiety,
      conflict: c.meta.report.innerConflict,
      music_mode: mp?.mode || null,
    };
    const fallback = generateThought(c, act, guard)?.text || '';
    rows.push(JSON.stringify({ state, fallback }));
  }
}

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, rows.join('\n') + '\n');
console.log(`Harvested ${rows.length} diverse cognitive states across ${SEEDS} seeds x ${DAYS}d -> ${OUT}`);
