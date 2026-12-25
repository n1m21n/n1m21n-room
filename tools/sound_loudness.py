# How loud is every game sound file? Mac only (afconvert). From site/:  TMPDIR=<temp folder> python3 ../tools/sound_loudness.py
# Writes <temp folder>/loud.json; the results of 2026-12-25 are in research/open-world/data/sound-loudness.json.
import sys,os,glob,subprocess,wave,json
import numpy as np
from scipy.signal import lfilter
from concurrent.futures import ThreadPoolExecutor
T=os.environ['TMPDIR']+'/wav';os.makedirs(T,exist_ok=True)
fs=[f for d in('amb','sfx','foley','slices','gen') for f in sorted(glob.glob(f'public/media/{d}/**/*.mp3',recursive=True))]
def one(i_f):
    i,f=i_f;w=f'{T}/{i}.wav'
    if subprocess.run(['afconvert','-f','WAVE','-d','LEI16@48000','-c','1',f,w],capture_output=True).returncode: return (f,None)
    a=wave.open(w);x=np.frombuffer(a.readframes(a.getnframes()),'<i2')/32768.;a.close();os.remove(w)
    if len(x)<480: return (f,None)
    pk=np.abs(x).max()
    y=lfilter([1.53512485958697,-2.69169618940638,1.19839281085285],[1,-1.69065929318241,0.73248077421585],x);y=lfilter([1,-2,1],[1,-1.99004745483398,0.99007225036621],y)
    n=min(len(y),19200);h=max(1,n//4);p=np.array([np.mean(y[k:k+n]**2) for k in range(0,max(1,len(y)-n+1),h)]);l=-0.691+10*np.log10(p+1e-12)
    g=l>-70
    if g.any(): r=-0.691+10*np.log10(p[g].mean())-10;g2=g&(l>r);I=-0.691+10*np.log10(p[g2].mean())
    else: I=-99
    return (f,I,l.max(),20*np.log10(pk+1e-9),len(x)/48000)
with ThreadPoolExecutor(3) as e: R=list(e.map(one,enumerate(fs)))
json.dump(R,open(os.environ['TMPDIR']+'/loud.json','w'))
print('undecodable',[r[0] for r in R if r[1] is None])
from collections import defaultdict
G=defaultdict(list)
for r in R:
    if r[1] is not None:G[r[0].split('/')[2]].append(r)
for k,v in G.items():
    a=np.array([r[1] for r in v]);p=np.array([r[3] for r in v]);print(f'{k:7} n={len(v):3} loudness min {a.min():.1f} median {np.median(a):.1f} max {a.max():.1f} | at full scale: {(p>-0.3).sum()}')
v=sorted([r for r in R if r[1] is not None],key=lambda r:-r[1])
print('loudest',[(os.path.basename(r[0]),round(r[1],1)) for r in v[:14]]);print('quietest',[(os.path.basename(r[0]),round(r[1],1)) for r in v[-8:]])
