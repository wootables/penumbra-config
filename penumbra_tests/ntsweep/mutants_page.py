# Page mutants (2026-12-23, ntsweep): each a small change that takes ONE fix away from a build; the scenarios that should see it
# are run, and exactly its checks must go red. One Edge and one web server for the whole list; every mutant has a folder of its
# own (the other files are hard links), so two pages can run side by side.
#
#   py -3 mutants_page.py [--dir BUILD] [--probes p_fields.js] [--list mutants_fields.py] [--only a,b] [--tabs 2] [--base]     (--base: only the scenarios, unchanged)
#
# MUT.py: M = {id: (file, old, new, 'scn,scn', [the checks that go red])}; file: main | fields | css | cards. old must be there
# exactly once. old and new may be lists of the same length (one revert in several places).
import json, os, re, shutil, sys, time, threading, queue
HERE_ = os.path.dirname(os.path.abspath(__file__))
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
a = sys.argv[1:]
def opt(n, d=None):
    if n in a:
        i = a.index(n); v = a[i + 1]; del a[i:i + 2]; return v
    return d
def flag(n):
    if n in a: a.remove(n); return True
    return False
build, probes_, lst, only, tabs, base_only = opt('--dir', LIVE), opt('--probes', os.path.join(HERE_, 'p_fields.js')), opt('--list', os.path.join(HERE_, 'mutants_fields.py')), opt('--only'), int(opt('--tabs', '2')), flag('--base')
if a or not build or not probes_ or not lst: raise SystemExit('usage: mutants_page.py [--dir BUILD] [--probes P.js] [--list MUT.py] [--only a,b] [--tabs 2] [--base]')
g = {'__name__': 'mut'}
exec(compile(open(lst, encoding='utf-8').read(), lst, 'exec'), g)
M = g['M']
tabs = min(tabs, g.get('TABS', tabs))   # (2026-12-26, histkeys) TABS = 1 in a list whose scenarios use real keys or a real pointer: the page behind another gets none
if only:
    bad = [x for x in only.split(',') if x not in M]
    if bad: raise SystemExit('no such mutant: ' + ' '.join(bad))
    M = {k: M[k] for k in only.split(',')}

rp = os.path.join(HERE_, 'pagerun.py')
src = open(rp, encoding='utf-8').read()
cut = '\ntry:\n    main_path, index_path = '
assert src.count(cut) == 1
head = src.split(cut)[0]
for old, new in (("def run_page(scn):", "def run_page(scn, folder=''):"),
                 ("'http://127.0.0.1:%d/harness.html?id=jrfix&scn=%s' % (hp, scn)", "'http://127.0.0.1:%d/%sharness.html?id=jrfix&scn=%s' % (hp, folder, scn)")):
    assert head.count(old) == 1, (head.count(old), old)
    head = head.replace(old, new)
sys.argv = ['run_probe.py', '--dir', os.path.abspath(build), '--probes', os.path.abspath(probes_)]
R = {'__name__': 'rp', '__file__': rp}

FILES = {'main': ('js/main.js', 'main_jr.js'), 'fields': ('js/penumbra_fields.js', 'penumbra_fields.js'), 'css': ('css/penumbra_fields.css', 'penumbra_fields.css'),
         'cards': ('js/penumbra_cards.js', 'penumbra_cards.js'), 'maincss': ('css/main.css', 'main.css'),
         'builder': ('js/search_builder.js', 'search_builder.js'), 'palette': ('js/penumbra_palette.js', 'penumbra_palette.js')}
def as_list(x): return x if isinstance(x, list) else [x]
def changed(text, old, new, who):
    olds, news = as_list(old), as_list(new)
    assert len(olds) == len(news), who
    for o, n in zip(olds, news):
        c = text.count(o)
        if c == 0 and '\n' in o: o, n = o.replace('\n', '\r\n'), n.replace('\n', '\r\n'); c = text.count(o)
        if c != 1: return None, '%s: the text is there %d times: %r' % (who, c, o[:140])
        text = text.replace(o, n)
    return text, ''

# every anchor first: a wrong list costs no browser time
texts, probs = {}, []
for k in FILES:
    p = os.path.join(build, FILES[k][0])
    if not os.path.isfile(p): p = os.path.join(LIVE, FILES[k][0])
    texts[k] = open(p, 'rb').read().decode('utf-8', 'surrogateescape')
muts = {}
if not base_only:
    for k, (f, o, n, scn, must) in M.items():
        t, why = changed(texts[f], o, n, k)
        if why: probs.append(why)
        else: muts[k] = f   # (2026-12-28, faultfix4) its text is made again when its folder is written: 150 copies of main.js at once are more than a 32-bit Python holds (MemoryError)
if probs:
    print('\n'.join(probs)); raise SystemExit('RESULT: RED (%d anchors)' % len(probs))
print('%d mutants, every anchor found once' % len(muts), flush=True)

exec(compile(head, rp, 'exec'), R)
stage = R['stage']
lock = threading.Lock()
rc = 1
try:
    ip = R['pick_file']('index.php')
    ptxt = open(probes_, encoding='utf-8').read()
    mm = re.findall(r'//FIXTURE-BEGIN(.*?)//FIXTURE-END', ptxt, re.S)
    if mm:
        e = R['FIELDS_JS'].rindex('  })();')
        R['FIELDS_JS'] = R['FIELDS_JS'][:e] + '\n'.join(mm) + R['FIELDS_JS'][e:]
    open(os.path.join(stage, 'harness.html'), 'w', encoding='utf-8').write(R['build_harness'](R['lift_panel'](R['read_b'](ip)), R['read_b'](ip)))
    open(os.path.join(stage, 'main_jr.js'), 'wb').write(R['hook'](texts['main']).encode('utf-8', 'surrogateescape'))
    plain = [x for x in os.listdir(stage) if os.path.isfile(os.path.join(stage, x))]

    def one(scn, folder):
        r = R['run_page'](scn, folder)
        red = [x['id'] for x in (r.get('asserts') or []) if not x['ok']]
        if r.get('fatal'): red.append('FATAL-' + scn)
        return red, [x['id'] for x in (r.get('asserts') or []) if x['ok']], r

    def pool(jobs):
        q, out = queue.Queue(), {}
        for j in jobs: q.put(j)
        def work():
            while True:
                try: key, scn, folder = q.get_nowait()
                except queue.Empty: return
                try: res = one(scn, folder)
                except Exception as ex: res = (['ERROR-' + scn], [], {'fatal': repr(ex)[:300]})
                with lock: out[(key, scn)] = res
                done(key, out)
        ts = [threading.Thread(target=work) for _ in range(max(1, tabs))]
        [t.start() for t in ts]; [t.join() for t in ts]
        return out

    # the scenarios as they are: all green, or the mutants' reds say nothing
    scns = []
    for k in M:
        for s in M[k][3].split(','):
            if s not in scns: scns.append(s)
    def done(key, out): pass
    t0 = time.time()
    b = pool([('base', s, '') for s in scns])
    bred = sorted(x for s in scns for x in b[('base', s)][0])
    ids = {s: b[('base', s)][1] for s in scns}
    print('unchanged: %d scenarios, %d checks green, red: %s   (%d s)' % (len(scns), sum(len(v) for v in ids.values()), ' '.join(bred) or 'none', time.time() - t0), flush=True)
    for s in scns:
        for x in (b[('base', s)][2].get('asserts') or []):
            if not x['ok']: print('   %s: %s' % (x['id'], x['detail'][:900]))
        if b[('base', s)][2].get('fatal'): print('   FATAL %s: %s' % (s, str(b[('base', s)][2]['fatal'])[:600]))
    ok = not bred
    if not base_only:
        left = {k: len(M[k][3].split(',')) for k in M}
        good = []
        def done(key, out):
            with lock:
                left[key] -= 1
                if left[key]: return
            red = sorted(set(x for s in M[key][3].split(',') for x in out[(key, s)][0]) - set(bred))
            may = set(x[1:] for x in M[key][4] if x[:1] == '?'); want = sorted(set(x for x in M[key][4] if x[:1] != '?'))   # ?NAME: may be red, or not
            lost = sorted(set(x for s in M[key][3].split(',') for x in ids[s]) - set(x for s in M[key][3].split(',') for x in out[(key, s)][0] + out[(key, s)][1]))
            fine = [x for x in red if x not in may] == want
            with lock:
                if fine: good.append(key)
                print('%s %s: red %s%s%s' % ('PASS' if fine else 'FAIL', key, ' '.join(red) or 'none', '' if fine else '   wanted ' + ' '.join(want),
                                              ('   not run: ' + ' '.join(lost)) if lost else ''), flush=True)
                if not fine:
                    for s in M[key][3].split(','):
                        r = out[(key, s)][2]
                        if r.get('fatal'): print('     FATAL %s: %s' % (s, str(r['fatal'])[:300]), flush=True)
                        for x in (r.get('asserts') or []):
                            if not x['ok'] and x['id'] not in want: print('     %s: %s' % (x['id'], x['detail'][:300]), flush=True)
            shutil.rmtree(os.path.join(stage, 'm_' + key), ignore_errors=True)
        jobs = []
        for k in M:
            d = os.path.join(stage, 'm_' + k); os.mkdir(d)
            f = muts[k]; t, name = changed(texts[f], M[k][1], M[k][2], k)[0], FILES[f][1]
            for x in plain:
                if x != name: os.link(os.path.join(stage, x), os.path.join(d, x))
            if f == 'main': t = R['hook'](t)
            open(os.path.join(d, name), 'wb').write(t.encode('utf-8', 'surrogateescape'))
            for s in M[k][3].split(','): jobs.append((k, s, 'm_' + k + '/'))
        pool(jobs)
        ok = ok and len(good) == len(M)
        print('%d of %d mutants as expected   (%d s in all)' % (len(good), len(M), time.time() - t0))
    print('RESULT: GREEN' if ok else 'RESULT: RED')
    rc = 0 if ok else 1
finally:
    R['pnbserve'].end(stage, R.get('srv'))
sys.exit(rc)
