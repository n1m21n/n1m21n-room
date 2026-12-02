// Cloudflare Pages Function: /api/thought
// Small-LLM Inner Voice on Cloudflare Workers AI with model fallback, 20s shared edge cache,
// and anti-repeat recent-thought conditioning.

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

    const bucket = Math.floor(Date.now() / 20000);
    const cacheKey = new Request(`https://cache.naman-room.local/thought/v2/${bucket}/${state.act}/${state.zone}/${state.emo}/${state.workspace}`);
    const cache = typeof caches !== 'undefined' ? caches.default : null;
    if (cache) {
      const hit = await cache.match(cacheKey);
      if (hit) return hit;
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

    if (!text) return new Response(JSON.stringify({ ok: false, error: lastErr || 'empty' }), { status: 502, headers: { 'content-type': 'application/json' } });

    const out = new Response(JSON.stringify({ ok: true, text, source: state.workspace, model: usedModel }), {
      headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=20' },
    });
    if (cache) await cache.put(cacheKey, out.clone());
    return out;
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String(e?.message || e) }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
}
