"""Compare every runtime-owned file against GitHub Pages using curl byte reads."""
import hashlib,json,subprocess
from pathlib import Path
base='https://renaldirenaldi.github.io/food-truck-fury-3d/'
files=[Path('index.html'),Path('style.css'),*Path('src').rglob('*.js'),*Path('assets').rglob('*'),*Path('shots').glob('fight-*.png'),Path('PROTOTYPE-3D.md')]
results=[]
for file in files:
    if not file.is_file():continue
    data=subprocess.check_output(['curl','--fail','--silent','--show-error','--location','--retry','3','--max-time','90',base+file.as_posix()])
    assert data==file.read_bytes(),f'Pages differs: {file}'
    results.append({'file':str(file),'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
local=subprocess.check_output(['git','rev-parse','HEAD'],text=True).strip()
remote=subprocess.check_output(['git','ls-remote','origin','refs/heads/main'],text=True).split()[0]
assert local==remote,'Remote HEAD differs'
print(json.dumps({'head':local,'runtimeBytes':sum(r['bytes'] for r in results if not r['file'].startswith('shots/') and r['file']!='PROTOTYPE-3D.md'),'matches':results},indent=2))
