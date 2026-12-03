// Thought and speech bubbles over his head (core, both sites): what he says on the phone, at the window and the little daily musings
// for what he is doing. `say(text, secs)` lets a caller (the stream's chat notes) put a line in the bubble for a moment, and
// `setPace` changes how often the musings come (the stream wants them quicker).
import * as THREE from 'three';
import { NEED_LINES, NEED_FIX, EMOTION_LINES, NEXT_LINES, DAY_THOUGHTS, ACT_LINES, TIME_LINES, SELF_LINES, hourBucket } from './thought-lines.js';
import { generateThought } from './sim/thought_gen.js';
import { mindToMusicProfile } from './sim/music_mind.js';

function sensoryDetail(k, doing) {
  const act = doing || k?.doing || 'idle';
  const sp = k?.spatial?.sense ? k.spatial.sense() : { zone: 'room' };
  const wx = k?.weather?.at ? k.weather.at(k.time?.tMin || 0) : null;
  const wxNote = wx ? (wx.isRain ? `, ${wx.kind} outside` : wx.isWeekend ? ', weekend' : '') : '';
  const paint = k?.world?.val ? k.world.val('paint', k.time?.tMin || 0) >= 0.5 : false;
  if (sp.zone === 'nature' || act === 'nature_escape') return `endless open horizon, no walls${wxNote}`;
  if (sp.zone === 'city' || act === 'city_visit') return `record shop, chai stand, footsteps on the lane${wxNote}`;
  const arts = k?.artifacts;
  const dayNow = k?.time?.day ?? 0;
  if (sp.zone === 'room' || sp.zone === 'gallery') {
    if (arts?.canvas && (dayNow - arts.canvas.day) >= 1 && (dayNow - arts.canvas.day) <= 6 && /^art_|gallery|roam/.test(act)) {
      const ago = dayNow - arts.canvas.day;
      return `the ${arts.canvas.verdict} canvas from ${ago}d ago still leaning by the easel${wxNote}`;
    }
    if (arts?.motif && arts.motif.count >= 2 && (dayNow - arts.motif.day) <= 5 && (act === 'keys' || act === 'guitar')) {
      return `returning to that ${arts.motif.mode} ${arts.motif.inst} motif (${arts.motif.count}x this week)${wxNote}`;
    }
  }
  if (act === 'work' || act === 'work_through') return (arts?.desk?.unfinished ? 'unfinished infinite node graph still open on the desk' : 'infinite node graph on the desk monitor') + wxNote;
  if (/^art_|easel/.test(act)) return (paint ? 'paint smudges on both hands at the easel' : 'canvas on the easel') + wxNote;
  if (act === 'keys' || act === 'guitar') {
    const mp = mindToMusicProfile(k);
    return `playing ${mp.mode} mode on ${act === 'keys' ? 'piano' : 'guitar'}${wxNote}`;
  }
  if (act === 'snake') return 'the snake curled up on its cushion';
  if (act === 'records') return 'flipping through vinyl sleeves';
  if (act === 'tea') return `kettle boiling in the kitchen${wxNote}`;
  if (act === 'window') return `looking out the room window${wxNote}`;
  if (act === 'bench' || act === 'gallery_view') return 'quiet gallery hall';
  return (sp.zone === 'room' ? 'the studio room' : `the ${sp.zone}`) + wxNote;
}

const PHONE_LINES = [
  "hey, yeah i'm listening.",
  "just in the room, looking over the arrangement on this new track.",
  "did you listen to the paranoia master? the kick drum hits so clean now.",
  "pushed a fresh update to infinite this morning.",
  "wait, let me send you the export link right after this call.",
  "traffic was wild outside today honestly.",
  "just brewed a fresh cup of tea, it's finally quiet.",
  "found a really wild synth patch earlier, let me play it for you later.",
  "thinking of ordering some food, what are you having?",
  "want to hit the studio tomorrow? let's link up in the evening.",
  "testing the mix on different speakers to check the low end.",
  "sun is so bright outside today.",
  "looking at the redhand vinyl sleeve right now, turned out great.",
  "no no i'm not asleep, just spinning a record.",
  "yeah definitely, let's lock that in.",
  "cool, let me call you right back in a bit."
];

export { DAY_THOUGHTS };

// what the sim says about him right now (read-only): emotion, his lowest need and the next act he means to do.
// Seeded by the clock, not Math.random, so everyone watching the shared life sees the same line at the same time.
function simThought(core, doing, seed) {
  if (doing === 'sleep' || doing === 'nap_bench') return null;
  const h = n => { let x = (seed * 2654435761 + n * 40503) >>> 0; x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; return (x >>> 0) / 4294967296; };
  const pick = (arr, n) => arr[Math.floor(h(n) * arr.length)];
  const m = core.motives || {};
  let need = null; for (const k in NEED_LINES) if ((m[k] ?? 1) < 0.35 && (!need || m[k] < m[need])) need = k;
  const emo = core.emotion?.current, plan = core.goal?.plan || [];
  let next = plan.find(a => a !== doing && NEXT_LINES[a]);
  if (!next) next = [...(core.chains?.nextActs?.() || [])].find(a => a !== doing && NEXT_LINES[a]);
  if (need && NEED_FIX[need] && (h(1) < 0.7 || !next)) next = NEED_FIX[need];           // a pressing need is what he heads for next
  const wsThought = core.workspace?.last?.thought || null;
  const memRec = core.memory?.lastRecall || null;
  const kinds = [];
  if (wsThought && (core.workspace?.last?.salience ?? 0) > 0.45) kinds.push('workspace', 'workspace');
  if (memRec && memRec.stickiness > 0.55) kinds.push('memory');
  if (need) kinds.push('need', 'need');
  if (EMOTION_LINES[emo] && emo !== 'neutral') kinds.push('emo', 'emo');
  if (DAY_THOUGHTS[doing] || ACT_LINES[doing]) kinds.push('act');
  const tl = TIME_LINES[hourBucket(core.time?.hour ?? 12)];
  if (tl) kinds.push('time');
  kinds.push('self');
  const kind = kinds.length ? pick(kinds, 2) : null;
  let base =
    kind === 'workspace' ? wsThought :
    kind === 'memory' ? `still thinking about ${memRec.act.replace(/_/g, ' ')} in ${memRec.zone === 'nature' ? 'the nature world' : 'the ' + memRec.zone}.` :
    kind === 'need' ? pick(NEED_LINES[need], 3) :
    kind === 'emo' ? pick(EMOTION_LINES[emo], 3) :
    kind === 'act' ? pick(DAY_THOUGHTS[doing] || ACT_LINES[doing], 3) :
    kind === 'time' ? pick(tl, 3) :
    kind === 'self' ? pick(SELF_LINES, 3) : null;
  if (!base) return null;
  const hint = next && NEXT_LINES[next] && h(4) < 0.6 ? ' ' + NEXT_LINES[next] : '';
  return base + hint;
}

export function makeThoughts({ el, man, camera, player, routine, window: win, core = () => null }) {
  const headW = new THREE.Vector3(), p = el.querySelector('p');
  let phoneLineIdx = 0, phoneLineT = 0, currentPhoneLine = '';
  let casualT = 0, currentCasual = '', currentSource = 'curiosity', casualHold = 0, lastActSeen = null, lastWsT = -1;
  let pace = { every: 18, hold: 7 }, forced = null;
  let llmPending = false, llmBackoffUntil = 0, thoughtSeq = 0;
  const recentTexts = [];
  const rememberText = t => { if (!t) return; recentTexts.push(t); if (recentTexts.length > 16) recentTexts.shift(); };

  // Non-blocking Small-LLM Inner Voice fetch (/api/thought on Cloudflare Workers AI, shared per minute, daily budget) with a 4 s timeout;
  // falls back silently to thought_gen.js if offline or slow.
  function requestLLMThought(k, doing) {
    if (llmPending || Date.now() < llmBackoffUntil || typeof fetch !== 'function') return;
    llmPending = true;
    const sp = k.spatial?.sense ? k.spatial.sense() : { zone: 'room' };
    const rec = k.memory?.lastRecall;
    const era = k.era?.summary ? k.era.summary() : null;
    const blend = k.emotionBlend ? k.emotionBlend().map(b => `${b.name} ${Math.round(b.weight * 100)}%`).join(' + ') : null;
    const rawStream = (k.workspace?.history || []).slice(-3).map(h => `${h.module}:${h.focus}`);
    const nextGoal = k.intents?.held?.[0]?.id || k.goal?.act || null;
    const sm = k.selfModel?.summary ? k.selfModel.summary(k.time?.tMin || 0) : null;
    const wx = k.weather?.at ? k.weather.at(k.time?.tMin || 0) : null;
    const chaosVal = k.workspace?.last?.chaosDrive ?? 0.35;
    const chaosMode = chaosVal > 0.45 ? 'chaos' : (chaosVal < 0.22 ? 'order' : 'balanced');
    const payload = {
      act: doing || k.doing || 'idle',
      zone: sp.zone || 'room',
      detail: sensoryDetail(k, doing),
      hour: k.time?.hour ?? 12,
      emo: k.emotion?.current || 'neutral',
      emo_blend: blend,
      valence: k.affect?.valence ?? 0.6,
      stress: k.affect?.stress ?? 0.2,
      flow: +(k.flow ?? 0).toFixed(2),
      workspace: k.workspace?.last?.module || 'curiosity',
      chaos_mode: chaosMode,
      subconscious: rawStream,
      memory: rec ? `${rec.note?.startsWith('visitor:') ? 'visitor ' : ''}${rec.act} in ${rec.zone}` : null,
      future_goal: nextGoal,
      self_beliefs: sm?.beliefs || [],
      season: sm?.season || null,
      open_thread: sm?.openThread || null,
      world_event: wx?.worldEvent?.note || (wx?.sunBreak ? 'sun finally broke after the rain' : null),
      solitude_hrs: (k.solitudeHours ?? 0) >= 18 ? Math.round(k.solitudeHours) : null,
      era: era?.era || 'modern',
      era_anxiety: era?.anxiety ?? 0,
      prev_thought: recentTexts.length ? recentTexts[recentTexts.length - 1] : null,
      recent: recentTexts.slice(-5),
    };
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);     // the model often needs 1-3 s; an aborted call still spends budget
    fetch('/api/thought', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), signal: ctrl.signal })
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (d?.ok && d.text && !recentTexts.includes(d.text)) {
          currentCasual = d.text;
          rememberText(d.text);
          currentSource = d.source || currentSource;
          try { if (k.reflect) k.reflect(d.text, currentSource); } catch {}
          if (casualHold > 0) casualHold = Math.max(casualHold, 6);
        } else if (d?.reason === 'budget') {
          llmBackoffUntil = Math.min(d.retry_at || 0, Date.now() + 6 * 3600e3) || Date.now() + 3600e3;   // daily AI budget spent: local thoughts until the reset
        } else if (!d?.ok) {
          llmBackoffUntil = Date.now() + 60000;
        }
      })
      .catch(() => { llmBackoffUntil = Date.now() + 60000; })
      .finally(() => { clearTimeout(timer); llmPending = false; });
  }

  function update(dt = 0.016) {
    const isWindow = player.st.seated === win && win.t > 0.8;
    const isPhone = (player.st.seated?.act === 'phone' && (player.st.spec?.phone || player.st.seated?.t > 0.6)) || routine.doing === 'phone' || routine.doing === 'answer';
    const doing = routine.doing;

    let text = '';
    let src = currentSource;
    if (forced && (forced.left -= dt) > 0) {
      text = forced.text; src = 'prefrontal';
    } else if (isWindow) {
      forced = null;
      text = win.text; src = 'curiosity';
    } else if (isPhone) {
      forced = null;
      phoneLineT += dt;
      if (phoneLineT > 4.5 || !currentPhoneLine) {
        phoneLineT = 0;
        currentPhoneLine = PHONE_LINES[phoneLineIdx % PHONE_LINES.length];
        phoneLineIdx = (phoneLineIdx + 1) % PHONE_LINES.length;
      }
      text = `“${currentPhoneLine}”`; src = 'hippocampus';
    } else if (DAY_THOUGHTS[doing] || core()) {
      forced = null;
      const k = core();
      const wsNow = k?.workspace?.last;
      if (doing && doing !== lastActSeen) { lastActSeen = doing; casualT = pace.every + 1; }
      if (wsNow && wsNow.t !== lastWsT && wsNow.salience > 0.62) { lastWsT = wsNow.t; if (casualHold <= 0) casualT = pace.every + 1; }
      casualT += dt;
      if (casualHold > 0) {
        casualHold -= dt;
        text = currentCasual;
      } else if (casualT > pace.every) {
        casualT = 0;
        const seed = Math.floor(Date.now() / (pace.every * 1000)) + (++thoughtSeq);
        let gen = null;
        try { if (k) gen = generateThought(k, doing, seed, recentTexts); } catch {}
        if (gen && gen.text) {
          currentCasual = gen.text;
          rememberText(gen.text);
          currentSource = gen.source || 'curiosity';
          try { if (k?.reflect) k.reflect(gen.text, currentSource); } catch {}
        } else {
          const pool = DAY_THOUGHTS[doing];
          let c = null; try { if (k && doing) c = simThought(k, doing, seed); } catch {}
          currentCasual = c || (pool ? pool[Math.floor(Math.random() * pool.length)] : '');
          rememberText(currentCasual);
          currentSource = 'curiosity';
        }
        if (!currentCasual) return void (el.hidden = true);
        if (k) requestLLMThought(k, doing);
        casualHold = pace.hold;
        text = currentCasual;
        src = currentSource;
      }
    } else {
      forced = null;
      casualHold = 0;
      currentCasual = '';
      phoneLineT = 0;
    }
    if (el.dataset.src !== src) el.dataset.src = src;

    if (!text) {
      if (!el.hidden) el.hidden = true;
      return;
    }

    if (p.textContent !== text) p.textContent = text;
    if (el.hidden) el.hidden = false;

    man.bones.head.getWorldPosition(headW);
    headW.y += 0.45;
    headW.project(camera);
    el.style.left = ((headW.x + 1) / 2 * innerWidth) + 'px';
    el.style.top = ((1 - headW.y) / 2 * innerHeight) + 'px';
  }

  return {
    update,
    say(text, secs = 5) { forced = { text, left: secs }; },        // wins over everything but ends the moment it runs out
    setPace(next) { pace = { ...pace, ...next }; },
    get saying() { return !!forced && forced.left > 0; },
  };
}
