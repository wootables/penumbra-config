"""people: the one helper for everyone picked from the campus directory (js/penumbra_people.js, css/penumbra_people.css) and the
places that use it. See README.md.

    py -3 run.py [--app FOLDER] [--part helper,places,php,look] [--mutants [PATTERN]] [-v]

FOLDER is an app folder (default: the live site, read only). Nothing is served, no database is asked, nothing is saved. --mutants
also breaks one line at a time and expects the named checks to go red (about 14 minutes). Exit code 0 = green."""
import concurrent.futures
import importlib
import os
import re
import sys
import time

HERE = os.path.dirname(os.path.abspath(__file__))
for d in (HERE, os.path.join(os.path.dirname(HERE), '_lib'), os.path.join(os.path.dirname(HERE), 'emaildlg')):   # emaildlg: runjs.py
    sys.path.insert(0, d)
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PARTS = ['helper', 'places', 'php', 'look']


class App:
    """An app folder whose files can be given another text (a mutant's)."""

    def __init__(self, root, other=None):
        self.root, self.other = root, other or {}

    def read(self, rel):
        if rel in self.other:
            return self.other[rel]
        with open(os.path.join(self.root, *rel.split('/')), encoding='utf-8', newline='') as f:
            return f.read()


def run_part(part, app):
    mod = importlib.import_module('people_' + part)
    try:
        return mod.run(app)
    except Exception as e:
        return [(part + ' ran', False, '%s: %s' % (type(e).__name__, e))]


def main(argv):
    root, parts, verbose, mutants, only = LIVE, PARTS, False, False, '.'
    i = 0
    while i < len(argv):
        a = argv[i]
        if a == '--app':
            i += 1
            root = argv[i]
        elif a == '--part':
            i += 1
            parts = [p for p in argv[i].split(',') if p]
        elif a == '--mutants':
            mutants = True
            if i + 1 < len(argv) and not argv[i + 1].startswith('-'):
                i += 1
                only = argv[i]
        elif a == '-v':
            verbose = True
        else:
            sys.exit(__doc__)
        i += 1
    bad = [p for p in parts if p not in PARTS]
    if bad:
        sys.exit('no such part: ' + ', '.join(bad))
    t0 = time.time()
    print('people on', root)
    app = App(root)
    npass = nfail = 0
    with concurrent.futures.ThreadPoolExecutor(4) as ex:
        for part, fu in [(p, ex.submit(run_part, p, app)) for p in parts]:
            rows = fu.result()
            good = sum(1 for r in rows if r[1])
            npass += good
            nfail += len(rows) - good
            for name, ok, info in rows:
                if not ok:
                    print('FAIL %s: %s :: %s' % (part, name, str(info)[:900]))
                elif verbose:
                    print('ok   %s: %s' % (part, name))
            print('%-6s pass=%d fail=%d' % (part, good, len(rows) - good))
    if mutants:
        from mutants import MUTANTS

        def one(mu):
            part, f, what, old, new, want = mu
            text = app.read(f)
            if chr(13) + chr(10) in text:
                old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
            if text.count(old) != 1:
                return 'the line is there %d times' % text.count(old)
            red = [r[0] for r in run_part(part, App(root, {f: text.replace(old, new)})) if not r[1]]
            if any(re.search(want, n) for n in red):
                return None
            return 'no check went red' if not red else 'other checks went red: ' + ' | '.join(red)[:300]
        todo = [mu for mu in MUTANTS if mu[0] in parts and re.search(only, mu[2])]
        with concurrent.futures.ThreadPoolExecutor(3) as ex:
            for mu, why in zip(todo, ex.map(one, todo)):
                if why:
                    nfail += 1
                    print('FAIL mutant (%s) %s :: %s' % (mu[0], mu[2], why))
                else:
                    npass += 1
                    if verbose:
                        print('ok   mutant (%s) %s' % (mu[0], mu[2]))
        print('mutants: %d tried' % len(todo))
    print('TOTAL pass=%d fail=%d (%.0f s)' % (npass, nfail, time.time() - t0))
    print('RESULT: ' + ('GREEN' if nfail == 0 else 'RED'))
    return 0 if nfail == 0 else 1


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
