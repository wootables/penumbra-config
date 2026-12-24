# fsweep (2026-12-23): the server suite's planted breaks, all of them, in minutes. Each mutants*.py beside this file (not the
# ones of the page code) judges a break by the whole of test_jfiles.php; here it is judged by the sections most likely to see it,
# stopped at the first check that fails - the whole suite holds the same checks, so it is RED too - and only when those stay
# GREEN by all the others. A control run of every section on the unbroken app goes first: one that is not GREEN judges nothing.
#   py -3 fast_mutants.py [--app <app dir>] [--lanes N] [--files jfdoc,jfkeep] [--only name,name] [--sections F,K] [--log file]
#                         [--anchors] [--normal] [--done log] [--hints log]      (no --app: live)
#   --files: only these lists (mutants_<name>.py; "mutants" is mutants.py). --sections: only these sections run (a trial).
#   --normal: at normal priority (on a PC other work keeps busy a low one waits ten times as long). --done: breaks this log of an earlier run
#   on the same code names as caught are left out. --hints: an earlier log says which section caught a break: that one goes first.
#   --anchors: runs nothing, only says which breaks no longer fit the code. --lists: names the lists run here (run.py runs the others by
#   themselves). Exit 1 unless every one is caught.
import ast, concurrent.futures as cf, glob, os, re, shutil, subprocess, sys, tempfile, time
sys.stdout.reconfigure(encoding='utf-8')
HERE = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/')
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
a = sys.argv[1:]
def opt(n, d=''):
    if n in a:
        i = a.index(n); v = a[i + 1]; del a[i:i + 2]; return v
    return d
APP = os.path.abspath(opt('--app', SRC)).replace('\\', '/')
LANES = int(opt('--lanes', '6')); PICK = [x for x in opt('--files').split(',') if x]; ONLY = [x for x in opt('--only').split(',') if x]; LOG = opt('--log'); SONLY = [x for x in opt('--sections').split(',') if x]
PRIO = 0x20 if '--normal' in a else 0x4000; DONE = opt('--done'); HINT = opt('--hints')   # below-normal priority: the PC stays usable; on a busy one it hardly gets a turn
if DONE: DONE = set(re.findall(r'^KILLED\s+(\S+)\s+(\S+)\s', open(DONE, encoding='utf-8').read(), re.M))
HINT = {(x, y): z for x, y, z in re.findall(r'^KILLED\s+(\S+)\s+(\S+)\s+\d+ s\s+([A-Z]{1,2}) ', open(HINT, encoding='utf-8').read(), re.M)} if HINT else {}
logf = open(LOG, 'w', encoding='utf-8') if LOG else None
def say(s):
    print(s, flush=True)
    if logf: logf.write(s + '\n'); logf.flush()
def load(path):   # the file's names up to M and FILES; nothing of it runs after them
    tree = ast.parse(open(path, encoding='utf-8').read()); g = {'__file__': os.path.abspath(path), '__name__': 'x'}
    old = sys.argv; sys.argv = [path, '--app', APP]
    try:
        want = {'M', 'FILES'} & {t.id for n in tree.body if isinstance(n, ast.Assign) for t in n.targets if isinstance(t, ast.Name)}
        for n in tree.body:
            if isinstance(n, ast.If): continue
            exec(compile(ast.Module([n], []), path, 'exec'), g)
            if want <= set(g): break
    finally: sys.argv = old
    return g
lines = open(HERE + '/test_jfiles.php', encoding='utf-8', newline='').read().replace('\r\n', '\n').split('\n')
heads = [(i, re.match(r'// =+ ([A-Z]{1,2}): ', l).group(1)) for i, l in enumerate(lines) if re.match(r'// =+ ([A-Z]{1,2}): ', l)]
tail = next(i for i, l in enumerate(lines) if l.startswith('// ---- what PHP said along the way'))
pre = lines[:heads[0][0]]; sec = [(n, lines[i:(heads[k + 1][0] if k + 1 < len(heads) else tail)]) for k, (i, n) in enumerate(heads)]
SECS = [n for n, _ in sec if not SONLY or n in SONLY]
def funcs(ls):
    o = []; i = 0
    while i < len(ls):
        if re.match(r'function \w+\(', ls[i]):
            j = i
            if not re.search(r'\}\s*(//.*)?$', ls[i]) or ls[i].count('{') != ls[i].count('}'):
                j = i + 1
                while j < len(ls) and not ls[j].startswith('}'): j += 1
            o += ls[i:j + 1]; i = j
        i += 1
    return o
def borrowed(s):   # the one-line fixtures (names in capitals) section s uses and an earlier section sets: $ZC = jf_bytes(...), $CL = the text of a page
    mine = '\n'.join(dict(sec)[s] if isinstance(s, str) else [l for x in s for l in dict(sec)[x]]); o = []; near = {}
    for n, ls in sec:
        if (n == s) if isinstance(s, str) else (n == s[0]): break
        for l in ls:
            m = re.match(r'\$([A-Z][A-Z0-9_]*) = .*;\s*(//.*)?$', l)
            if m: near[m.group(1)] = l
    own = set(re.findall(r'^\$([A-Z][A-Z0-9_]*) = ', '\n'.join(pre) + '\n' + mine, re.M))
    for v in re.findall(r'\$([A-Z][A-Z0-9_]*)\b', mine):
        if v in near and v not in own: own.add(v); o.append(near[v])
    return o
top = tempfile.mkdtemp(prefix='pnbfastmut-').replace('\\', '/')
STOP = "    echo ($ok ? 'PASS ' : 'FAIL ') . $id . ($ok || $detail === '' ? '' : '   ' . (is_string($detail) ? $detail : json_encode($detail))) . \"\\n\";\n"
def text(s, stop):
    out = list(pre)
    for n, ls in sec: out += borrowed(s) + ls if n == s else funcs(ls)
    t = '\n'.join(out + lines[tail:])
    if stop:
        assert t.count(STOP) == 1, 'the check function changed'
        t = t.replace(STOP, STOP + "    if (!$ok) { echo \"STOPPED\\n\"; exit(3); }\n")
    return t
for s in SECS:
    for stop in (0, 1):
        d = '%s/s%d/%s/tests/jfiles' % (top, stop, s); os.makedirs(d); open(d + '/test_jfiles.php', 'w', encoding='utf-8', newline='\n').write(text(s, stop))
n_run = [0]
def run(app, s, stop):   # -> 'GREEN' | 'RED' | 'CRASHED', the first check that failed, seconds
    n_run[0] += 1; t = '%s/t%d_%s' % (top, n_run[0], os.urandom(3).hex()); os.makedirs(t); t0 = time.time()
    env = dict(os.environ); env.pop('__COMPAT_LAYER', None); env['TEMP'] = env['TMP'] = t.replace('/', '\\')
    try:
        p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip', '%s/s%d/%s/tests/jfiles/test_jfiles.php' % (top, stop, s), app],
            stdin=subprocess.DEVNULL, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, env=env, cwd=t, creationflags=PRIO, timeout=1500)
        o = p.stdout.decode('utf-8', 'replace')
    except subprocess.TimeoutExpired: o = 'timed out'
    finally: shutil.rmtree(t, ignore_errors=True)
    f = [l for l in o.split('\n') if l.startswith('FAIL ')]
    v = 'RED' if f else ('GREEN' if 'RESULT: GREEN' in o else 'CRASHED')
    return v, (f[0].split()[1] if f else ('' if v == 'GREEN' else o.strip()[-200:].replace('\n', ' '))), time.time() - t0
FIRST = {'mutants': 'U G X T W S H M L Q P R D', 'jfdel': 'F GK K J E P X', 'jfpanel': 'Z Y N', 'jfdoc': 'V X', 'jftext': 'I', 'jfkeep': 'KP', 'jfbig': 'BG', 'fhealth': 'FH',
         'fsweep_srv_notes': 'SA', 'fsweep_srv_holds': 'SB', 'fsweep_srv_keep': 'SC', 'fsweep_srv_files': 'SD', 'fsweep_small': 'SE'}
jobs = []; FILES = set()
def edits(m):   # a break's texts, array of (file, old, new): (name, old, new), (name, file, old, new) or (name, (old, new), ...); None: another form
    if len(m) > 1 and all(isinstance(x, tuple) and len(x) == 2 for x in m[1:]): return [('manage_journal.php',) + x for x in m[1:]]
    if len(m) == 3: return [('manage_journal.php', m[1], m[2])]
    return [tuple(m[1:])] if len(m) == 4 and str(m[1]).endswith('.php') else None
def server(g):   # a list of breaks of the PHP files, judged by test_jfiles.php (another form: its own file runs it)
    return 'FILES' in g and all(edits(m) for m in g['M'])
for p in sorted(glob.glob(HERE + '/mutants*.py')):
    k = os.path.basename(p)[:-3]; k = k[8:] if k.startswith('mutants_') else k
    if 'client' in k or (PICK and k not in PICK): continue
    g = load(p)
    if not server(g):
        if '--lists' not in a: print('left to its own file: ' + os.path.basename(p))
        continue
    if '--lists' in a: print(os.path.basename(p)); continue
    FILES |= set(g['FILES'])
    for m in g['M']:
        if ONLY and m[0] not in ONLY or DONE and (k, m[0]) in DONE: continue
        jobs.append((k, m[0], edits(m)))
if '--lists' in a: shutil.rmtree(top, ignore_errors=True); sys.exit(0)
FILES = sorted(f for f in FILES if os.path.isfile(APP + '/' + f))
src = {}
def read(fn):
    if fn not in src: src[fn] = open(APP + '/' + fn, 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
    return src[fn]
good = {}; tally = {}
def note(k): tally[k] = tally.get(k, 0) + 1
def one(j):
    k, name, eds = j; new = {}
    for fn, old, to in eds:
        c = new.get(fn, read(fn)).count(old) if old else 0
        if c != 1: return j, 'ANCHOR %d' % c, '', 0
        new[fn] = new.get(fn, read(fn)).replace(old, to)
    if ANCH: return j, 'anchor ok', '', 0
    d = tempfile.mkdtemp(prefix='app_', dir=top).replace('\\', '/'); t0 = time.time()
    try:
        for f in FILES: os.makedirs(os.path.dirname(d + '/' + f), exist_ok=True); shutil.copy(APP + '/' + f, d + '/' + f)
        for fn, t in new.items(): open(d + '/' + fn, 'wb').write(t.encode('utf-8', 'surrogateescape'))
        order = [s for s in dict.fromkeys([HINT.get((k, name), '')] + FIRST.get(k, '').split()) if s in SECS]; order += [s for s in SECS if s not in order]; crashed = ''
        for s in order:
            if not good.get(s): continue
            v, w, _ = run(d, s, 1)
            if v == 'RED': return j, 'KILLED', s + ' ' + w, time.time() - t0
            if v == 'CRASHED': crashed = crashed or s + ' ' + w
        return j, 'CRASHED' if crashed else 'SURVIVED', crashed, time.time() - t0
    finally: shutil.rmtree(d, ignore_errors=True)
ANCH = '--anchors' in a; t0 = time.time()
try:
    with cf.ThreadPoolExecutor(LANES) as ex:
        if not ANCH:
            for s, (v, w, secs) in zip(SECS, ex.map(lambda s: run(APP, s, 0), SECS)):
                good[s] = v == 'GREEN'
                if v != 'GREEN': say('CONTROL %s is %s: %s' % (s, v, w))
            say('control: %d of %d sections GREEN, %.0f s' % (sum(good.values()), len(SECS), time.time() - t0))
        for f in cf.as_completed([ex.submit(one, j) for j in jobs]):
            j, v, w, secs = f.result(); note(v)
            if v != 'anchor ok': say('%-9s %-10s %-34s %4.0f s  %s' % (v, j[0], j[1], secs, w))
finally: shutil.rmtree(top, ignore_errors=True)
say('DONE %d planted breaks: %s  %.0f s' % (len(jobs), ', '.join('%s %d' % x for x in sorted(tally.items())), time.time() - t0))
sys.exit(0 if sum(tally.values()) == tally.get('KILLED', 0) + tally.get('anchor ok', 0) else 1)
