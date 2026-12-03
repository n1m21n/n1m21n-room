// Cloudflare Pages Function: /api/thought
// Small-LLM Inner Voice on Cloudflare Workers AI with model fallback and anti-repeat conditioning.
// Budget (Workers AI free tier = 10,000 neurons/day, reset 00:00 UTC; one call ~3-4 neurons):
//  - one shared live thought per minute per (act, zone) for every viewer, kept in D1 (edge caches are per data centre)
//  - a daily call counter in D1; past DAILY_CALLS the endpoint answers {ok:false, reason:'budget', retry_at} and the
//    client stays on its local thought generator until the reset, instead of failing into the quota all day

const MODELS = [
  '@cf/meta/llama-3.1-8b-instruct-fast',
  '@cf/meta/llama-3.2-3b-instruct',
];

const SYSTEM_PROMPT = `You filter a subconscious cognitive stream into ONE crisp, natural conscious thought (4 to 11 words, lowercase, no trailing period) for n1m21n — an electronic musician, visual artist, and builder of Infinite.
Voice cadence (match this natural rhythm): raw mid-thought phrasing, casual contractions (dont, cant, im, thats, idk, gonna), occasional direct self-questions ("...right?", "wait why..."), understated and observant ("alright", "okay", "honestly", "like"). Never poetic, stiff, or melodramatic.
Inputs include his live sensory "detail", "subconscious" bids, "memory", "future_goal", "emo_blend", "flow", "chaos_mode", "self_beliefs", "season", "open_thread", "world_event", "solitude_hrs", and "prev_thought".
Rules:
- Speak FROM his evolving identity: let "self_beliefs", "season", and "open_thread" subtly color or answer his own past thoughts when relevant.
- Vary syntax naturally: mix short fragments, quiet questions, sensory observations, and casual plans.
- Ground it in his real world ("detail", "memory", "world_event", or "future_goal"). Never invent generic office things ("report", "email") or random people's names.
- Avoid crutch openers like "i guess", "i think", "i really", "this is actually".
- Never repeat anything in "recent". No quotes, hashtags, emojis, exclamation marks, or trailing periods.
- Output ONLY the thought line.`;

const FEW_SHOT = [
  { role: 'user', content: '{"act":"work","detail":"unfinished infinite node graph still open on the desk","emo_blend":"restless 70%","future_goal":"keys"}' },
  { role: 'assistant', content: 'alright ten more mins on the graph then keys' },
  { role: 'user', content: '{"act":"art_refine","detail":"the proud canvas from 2d ago still leaning by the easel","emo_blend":"absorbed 80%","memory":"nature_escape in nature"}' },
  { role: 'assistant', content: 'that canvas from earlier actually holds up ngl' },
  { role: 'user', content: '{"act":"keys","detail":"returning to that dorian piano motif (3x this week)","emo_blend":"curious 65% + calm 35%"}' },
  { role: 'assistant', content: 'wait why does dorian always hit harder at night' },
  { role: 'user', content: '{"act":"nature_escape","detail":"endless open horizon, no walls","emo_blend":"relieved 75%","era_anxiety":0.25}' },
  { role: 'assistant', content: 'honestly needed this air, dont even care about deadlines rn' },
];

const DAILY_CALLS = 2200;          // ~7,500-8,800 neurons: headroom under the 10k free tier
const BUCKET_MS = 60000;
const SCHEMA = [
  'CREATE TABLE IF NOT EXISTS thought_live (bucket INTEGER NOT NULL, k TEXT NOT NULL, text TEXT NOT NULL, model TEXT, PRIMARY KEY (bucket, k))',
  'CREATE TABLE IF NOT EXISTS ai_budget (day TEXT PRIMARY KEY, calls INTEGER NOT NULL DEFAULT 0)',
];
const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...extra } });
const nextUtcMidnight = now => { const d = new Date(now); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() + 1); };

async function withSchema(db, fn) {
  try { return await fn(); } catch (e) {
    if (!/no such table/i.test(String(e?.message || e))) throw e;
    await db.batch(SCHEMA.map(q => db.prepare(q)));
    return fn();
  }
}

function cleanThought(raw) {
  if (typeof raw !== 'string') return null;
  let t = raw.trim().replace(/^["'“”`]+|["'“”`]+$/g, '').replace(/\s+/g, ' ').split(/\n/)[0].trim();
  t = t.replace(/[!#*_~`]/g, '').toLowerCase();
  if (!t || t.length < 12 || t.length > 120) return null;
  if (/\b(as an ai|language model|simulation|json|prompt|here is|inner thought|this report|check email)\b/i.test(t)) return null;
  return t;
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.AI) return new Response(JSON.stringify({ ok: false, reason: 'ai_binding_missing' }), { status: 503, headers: { 'content-type': 'application/json' } });

    const body = await request.json();
    const state = {
      act: String(body?.act || 'idle').slice(0, 24),
      zone: String(body?.zone || 'room').slice(0, 16),
      detail: body?.detail ? String(body.detail).slice(0, 64) : null,
      hour: Math.round(Number(body?.hour ?? 12)),
      emo: String(body?.emo || 'neutral').slice(0, 20),
      emo_blend: body?.emo_blend ? String(body.emo_blend).slice(0, 48) : null,
      valence: +(Number(body?.valence ?? 0.6)).toFixed(2),
      stress: +(Number(body?.stress ?? 0.2)).toFixed(2),
      flow: Number(body?.flow ?? 0) > 0.35 ? +(Number(body.flow)).toFixed(2) : null,
      workspace: String(body?.workspace || 'curiosity').slice(0, 16),
      chaos_mode: String(body?.chaos_mode || 'balanced').slice(0, 12),
      subconscious: Array.isArray(body?.subconscious) ? body.subconscious.slice(-3).map(s => String(s).slice(0, 32)) : [],
      memory: body?.memory ? String(body.memory).slice(0, 64) : null,
      future_goal: body?.future_goal ? String(body.future_goal).slice(0, 28) : null,
      self_beliefs: Array.isArray(body?.self_beliefs) ? body.self_beliefs.slice(0, 2).map(s => String(s).slice(0, 80)) : [],
      season: body?.season ? String(body.season).slice(0, 36) : null,
      open_thread: body?.open_thread ? String(body.open_thread).slice(0, 110) : null,
      world_event: body?.world_event ? String(body.world_event).slice(0, 72) : null,
      solitude_hrs: body?.solitude_hrs ? Math.round(Number(body.solitude_hrs)) : null,
      era: String(body?.era || 'modern').slice(0, 16),
      era_anxiety: +(Number(body?.era_anxiety ?? 0)).toFixed(2),
      prev_thought: body?.prev_thought ? String(body.prev_thought).slice(0, 110) : null,
      recent: Array.isArray(body?.recent) ? body.recent.slice(-5).map(s => String(s).slice(0, 80)) : [],
    };

    const now = Date.now(), bucket = Math.floor(now / BUCKET_MS), key = `${state.act}|${state.zone}`;
    const db = env.DB || null, day = new Date(now).toISOString().slice(0, 10);
    if (db) {
      const hit = await withSchema(db, () => db.prepare('SELECT text, model FROM thought_live WHERE bucket = ? AND k = ?').bind(bucket, key).first());
      if (hit && !state.recent.includes(hit.text)) return json({ ok: true, text: hit.text, source: state.workspace, model: hit.model, shared: true });
      const used = await db.prepare('SELECT calls FROM ai_budget WHERE day = ?').bind(day).first();
      if ((used?.calls || 0) >= DAILY_CALLS) return json({ ok: false, reason: 'budget', retry_at: nextUtcMidnight(now) });
      await db.prepare('INSERT INTO ai_budget (day, calls) VALUES (?, 1) ON CONFLICT(day) DO UPDATE SET calls = calls + 1').bind(day).run();
    }

    let text = null, usedModel = null, lastErr = '';
    for (const model of MODELS) {
      try {
        const res = await env.AI.run(model, {
          messages: [
            { role: 'system', content: SYSTEM_PROMPT },
            ...FEW_SHOT,
            { role: 'user', content: JSON.stringify(state) },
          ],
          max_tokens: 28,
          temperature: 0.70,
        });
        text = cleanThought(res?.response || res?.result?.response || '');
        if (text) { usedModel = model; break; }
      } catch (err) {
        lastErr = String(err?.message || err);
      }
    }

    if (!text) {
      // quota errors from Workers AI: tell the client to wait for the reset instead of retrying every minute
      if (/quota|limit|neuron|429|capacity/i.test(lastErr)) return json({ ok: false, reason: 'budget', retry_at: nextUtcMidnight(now), error: lastErr.slice(0, 160) });
      return json({ ok: false, error: lastErr || 'empty' }, 502);
    }
    if (db) {
      await db.prepare('INSERT OR REPLACE INTO thought_live (bucket, k, text, model) VALUES (?, ?, ?, ?)').bind(bucket, key, text, usedModel).run();
      if (Math.random() < 0.05) await db.prepare('DELETE FROM thought_live WHERE bucket < ?').bind(bucket - 60).run();
    }
    return json({ ok: true, text, source: state.workspace, model: usedModel });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e?.message || e) }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
