import sys,re
p=sys.argv[1]+'world/kits/public.js'; s=open(p).read()
# 35 buildings r2: the room a visitor walks into is the one the building is for (a library opens into its reading room)
E={'library':'reading_room','college':'waiting','court and sub-jail':'waiting','pool, gym and indoor hall':'gym','stadium':'pavilion','botanical garden':'glasshouse'}
for k,v in E.items():
    pat="  '%s': {"%k
    i=s.index(pat); j=s.index("entry: 'counter_hall'",i); assert j-i<200
    s=s[:j]+"entry: '%s'"%v+s[j+len("entry: 'counter_hall'"):]
open(p,'w').write(s); print('ok')
