"""Build a compact receipt from retained raw experiment data; never invent missing runs."""
import json, hashlib
from pathlib import Path
root=Path('shots/diagnosis2')
def read(p):
    return json.loads((root/p).read_text()) if (root/p).exists() else None
summary={}
for run in ['alone','alone-profile','fresh-desktop','suite']:
    receipt=read(f'{run}/phone-results.json')
    summary[run]={'exit':(root/f'{run}.exit').read_text().strip() if (root/f'{run}.exit').exists() else None,'receipt':receipt,'bursts':{p.name:json.loads(p.read_text()) for p in (root/run).glob('burst-*.json')}}
telemetry=read('soak/telemetry.json') or []
active=[x for x in telemetry if x.get('sim',{}).get('n',0)>1000 and x.get('interval',{}).get('n',0)>10]
def compact(x):
    metrics={m['name']:m['value'] for m in x.get('metrics',[])}
    return {k:x.get(k) for k in ['elapsedMs','screen','sim','render','interval','resources','dom']}|{'heapUsedBytes':metrics.get('JSHeapUsedSize'),'heapTotalBytes':metrics.get('JSHeapTotalSize')}
summary['soak']={'result':read('soak/results.json'),'activeMinutes':[compact(x) for x in active],'firstActive':compact(active[0]) if active else None,'lastActive':compact(active[-1]) if active else None}
summary['lifecycle']=read('lifecycle/results.json')
summary['ko']=read('ko/results.json')
summary['sources']={str(p):hashlib.sha256(p.read_bytes()).hexdigest() for p in [Path('src/main.js'),Path('src/market.js'),Path('tests/phone-check.cjs'),Path('tests/ko-timer-check.cjs'),Path('tests/performance-observer.cjs')]}
(root/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
print(json.dumps({k:{'exit':v['exit'],'viewports':len((v['receipt'] or {}).get('checks',[]))} for k,v in summary.items() if isinstance(v,dict) and 'exit' in v},indent=2))
print('soak active samples',len(active),'KO viewports',len(summary['ko'] or []))
