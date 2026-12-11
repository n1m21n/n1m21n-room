#!/usr/bin/env python3
"""Pick candidate takes from the CMU index by keyword rules and append them to src/clips/cmu.manifest.json.
   python3 tools/cmu_pick.py [--dry]   (already-listed takes and names are skipped; run import_cmu.mjs afterwards)"""
import re, json, sys, collections
IDX = '/home/user/meshula/cmu-mocap/cmu-mocap-index-text.txt'
MAN = 'src/clips/cmu.manifest.json'
rows = []
for l in open(IDX, encoding='utf8', errors='ignore'):
    m = re.match(r'^(\d+_\d+)\t(.*)', l)
    if m: rows.append((m[1], m[2].strip()))
M = json.load(open(MAN)); used = {c['take'] for c in M['clips']} | set(M.get('rejected', {}).values()); names = {c['name'] for c in M['clips']}
BAD = re.compile(r'unknown|calibrat|clean(?:ed)?grs|t-pose|swordplay|motorcycle|terrain|pterosaur|dinosaur|rex|dragon|mummy|elephant|whale|penguin|squirrel|hummingbird|snake|mouse|chicken|monkey|cat\b|bear|robin|fish')
# (regex, category, prefix, mood, props, K per rule)
R = [
 (r'drunk|stumbl', 'locomotion', 'walk_drunk', ['uneasy'], [], 4),
 (r'\bold\b|elderly|limp|hurt|wounded', 'locomotion', 'walk_hurt', ['tired'], [], 8),
 (r'strong|proud|march', 'locomotion', 'walk_proud', ['proud'], [], 8),
 (r'sneak|creep|stealth|careful', 'locomotion', 'walk_sneak', ['uneasy'], [], 8),
 (r'gangly|teen|bouncy|happy|skip|graceful|casual|sexy|stiff|zombie', 'locomotion', 'walk_style', ['delighted'], [], 14),
 (r'sad|depress|dejected|tired', 'locomotion', 'walk_sad', ['sad'], [], 4),
 (r'walk.*turn|turn.*walk|walk.*(?:left|right).*degree|degree', 'locomotion', 'walk_turn', ['neutral'], [], 14),
 (r'sidestep|side step|sideways|side walk', 'locomotion', 'step_side', ['neutral'], [], 10),
 (r'backward|backwards', 'locomotion', 'walk_back', ['neutral'], [], 8),
 (r'stairs|steps up|step up', 'locomotion', 'stairs', ['neutral'], [], 5),
 (r'^run|jog|running', 'locomotion', 'run_style', ['alarm'], [], 10),
 (r'\bwalk\b.*(?:fast|slow|quick)|slowwalk|normalwalk', 'locomotion', 'walk_pace', ['neutral'], [], 8),
 (r'wait|stand(?:ing)?\b|idle|shift', 'locomotion', 'stand_idle', ['calm'], [], 8),
 (r'^jump|jumping|hop', 'reaction', 'jump', ['delighted'], [], 14),
 (r'\bsit|sits|seat|chair|stool', 'act', 'sit', ['calm'], ['chair'], 12),
 (r'get(?:ting)? up|lie|lay|laying', 'act', 'lie', ['tired'], [], 6),
 (r'pick|put|place|placing|lift|carry|box|suitcase|grab', 'act', 'carry', ['neutral'], ['box'], 22),
 (r'drink|coffee|mug|soda|eat', 'act', 'drink', ['calm'], ['cup'], 10),
 (r'wash|wipe|sweep|window|clean|paint|hammer|wrench|tighten|nail|mix|chop', 'act', 'chore', ['neutral'], ['tool'], 16),
 (r'reach|stretch|yawn|bend|squat|lunge|twist|waist|toes', 'act', 'body', ['calm'], [], 18),
 (r'wave|point|signal|explain|conversation|gesture|direct|shake|bow|look|search|stare', 'gesture', 'gesture', ['neutral'], [], 24),
 (r'laugh|cry|angry|anger|quarrel|scared|fear|happy|sad|celebrat|shrug|comfort|resist|yawn', 'emote', 'emote', ['delighted'], [], 16),
 (r'throw|catch|kick|punch|box|strike|shoot|dribble|basketball|baseball|soccer|football|golf|putt', 'act', 'sport', ['alarm'], ['ball'], 22),
 (r'fall|duck|dive|dodge|avoid|flinch|stumble|roll|scramble', 'reaction', 'react', ['alarm'], [], 10),
 (r'dance|salsa|charleston|ballet|jete|pirouette|glissade|arabesque|yoga|jacks', 'emote', 'dance', ['delighted'], [], 20),
 (r'start|stop|transition', 'transition', 'trans', ['neutral'], [], 10),
]
out = []; n = collections.Counter()
for rx, cat, pre, mood, prop, K in R:
    seen_sub = collections.Counter()
    for t, d in rows:
        if n[pre] >= K: break
        if t in used or BAD.search(d.lower()) or not re.search(rx, d.lower()): continue
        sub = t.split('_')[0]
        if seen_sub[sub] >= 2: continue
        name = f'{pre}_{t}'
        if name in names: continue
        seen_sub[sub] += 1; n[pre] += 1; used.add(t); names.add(name)
        e = {'take': t, 'name': name, 'category': cat, 'mood': mood}
        if prop: e['prop'] = prop
        e['desc'] = d[:70]
        out.append(e)
print(len(out), dict(n))
if '--dry' not in sys.argv:
    M['clips'] += out; json.dump(M, open(MAN, 'w'), indent=1); open(MAN, 'a').write('\n')
