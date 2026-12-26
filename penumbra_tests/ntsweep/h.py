# helpers: lift by name from the repo copy (cached per process), lines by number, run in chakra
import sys, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), '_lib')); sys.path.insert(0, HERE)
import pnblift
from jsrt import RT
REPO = ''   # core.make() sets it
_c = {}
def text(f='js/main.js'):
    if f not in _c: _c[f] = open(REPO + f, 'rb').read().decode('utf-8', 'replace')
    return _c[f]
def lift(names, f='js/main.js', kind='fn', **kw):
    out = []
    for n in names:
        r = pnblift.find(text(f), n, lang=pnblift.lang_of(f), kind=kind, **kw)
        out.append(r['text'] if isinstance(r, dict) else r)
    return '\n'.join(out)
def lines(a, b, f='js/main.js'):
    return '\n'.join(text(f).split('\n')[a - 1:b]).replace('\r', '')
def raw(f):
    return open(REPO + f, 'rb').read().decode('utf-8', 'replace')
