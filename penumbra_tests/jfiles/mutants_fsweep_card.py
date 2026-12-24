# fsweep, package card (2026-12-23): planted breaks of the x on a Shared note's file (.pnb-sharednote-filedel), the delete question of a
# private thread and what a card compares (rowNotesSig), in main.js; each must turn client_delq.py red. The rest of the package's are in
# sharednote/mutants_fsweep_card.py.
#   py -3 mutants_fsweep_card.py [--app <app dir>] [--lanes N] [--anchors] [name ...]   (2 lanes)
# A control run (no break) goes first: it must be GREEN, or nothing is judged.
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
MJ = 'js/main.js'
COPY = (MJ, 'js/jquery-3.7.1.min.js')
M = [
    ('card-del-replies-plain', MJ, "            if (!window.confirm(reps.length\n", "            if (!window.confirm(false\n"),
    ('card-del-no-ids', MJ, "action: 'delete', note_id: id, reply_ids: reps.map(function (n) { return n.ID; }) })", "action: 'delete', note_id: id })"),
    ('card-del-ids-of-all', MJ, "            var reps = all.filter(function (n) { return n && String(n.ID) !== String(id) && noteRootId(n) === String(id); });", "            var reps = all.filter(function (n) { return n && String(n.ID) !== String(id); });"),
    ('card-del-refused-asked', MJ, "            if (bar) { sharedSay(box, 'warn', bar); return; }\n", ""),
    ('card-del-fail-unsaid', MJ, "                .fail(function (xhr) { btn.disabled = false; window.alert(journalFailText(xhr, 'Could not remove the file.')); })\n", "                .fail(function (xhr) { btn.disabled = false; })\n"),
    ('card-del-x-dead', MJ, "                .fail(function (xhr) { btn.disabled = false; window.alert(", "                .fail(function (xhr) { window.alert("),
    ('card-del-also-kept', MJ, "                    sharedAlsoGone(box, key, resp.also_deleted);\n", ""),
    ('card-del-also-draft', MJ, "                else if (x && x !== box && gone.indexOf(String(x.id)) >= 0) { x.id = null; x.base = null; }\n", ""),
    ('card-priv-thread-plain', MJ, " || (!!self && threadIsPrivate(notes, noteRootId(self)));   // (2026-12-23, fsweep)", ";   // (2026-12-23, fsweep)"),
    ('card-sig-no-size', MJ, "                    n.ATTACH_SIZE || '', n.ATTACH_SHA256 || '',", "                    n.ATTACH_SHA256 || '',"),
    ('card-sig-no-sum', MJ, "                    n.ATTACH_SIZE || '', n.ATTACH_SHA256 || '',", "                    n.ATTACH_SIZE || '',"),
    ('card-sig-no-number', MJ, " n.ATTACH_SHA256 || '', n.ATTACH_FILE_ID || ''].join(", " n.ATTACH_SHA256 || ''].join("),
]

def judge(d):
    r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'client_delq.py'), '--app', d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
    t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', r.stdout)
    return t, [l.split()[1] for l in r.stdout.splitlines() if l.startswith('FAIL')], r.stdout
def copy_app():
    d = tempfile.mkdtemp(prefix='pnbdqm_')
    os.makedirs(os.path.join(d, 'js'))
    for f in COPY: shutil.copyfile(os.path.join(APP, f), os.path.join(d, f))
    return d
def run(m):
    name, rel, old, new = m
    d = copy_app()
    try:
        p = os.path.join(d, rel)
        b = open(p, 'rb').read()
        crlf = b.count(b'\r\n') > b.count(b'\n') // 2
        o, n = (old.replace('\n', '\r\n'), new.replace('\n', '\r\n')) if crlf else (old, new)
        ob, nb = o.encode('utf-8'), n.encode('utf-8')
        c = b.count(ob)
        if c != 1: return name, 'ANCHOR %d' % c, ''
        open(p, 'wb').write(b.replace(ob, nb))
        t, fails, out = judge(d)
        if not t: t, fails, out = judge(d)   # once more: two headless Edges at once now and then give no page
        if not t: return name, 'NO TOTAL', out[-300:]
        return name, ('KILLED' if int(t.group(2)) > 0 else 'SURVIVED'), ' '.join(fails[:6])
    finally:
        shutil.rmtree(d, ignore_errors=True)
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    if args and '--anchors' not in args: M = [m for m in M if m[0] in args]
    if '--anchors' in args:
        bad = 0
        for name, rel, old, new in M:
            c = open(os.path.join(APP, rel), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n').count(old)
            if c != 1: bad += 1; print('%-28s ANCHOR %d' % (name, c), flush=True)
        print('anchors: %d of %d bad' % (bad, len(M)))
        sys.exit(1 if bad else 0)
    d = copy_app()
    try: t, fails, out = judge(d)
    finally: shutil.rmtree(d, ignore_errors=True)
    if not t or t.group(2) != '0': print('CONTROL not green: ' + ' '.join(fails) + out[-300:]); sys.exit(1)
    print('control: ' + t.group(0), flush=True)
    k = 0
    with cf.ThreadPoolExecutor(LANES) as ex:
        for name, res, why in ex.map(run, M):
            k += res == 'KILLED'
            print('%-28s %-9s %s' % (name, res, why), flush=True)
    print('caught %d of %d' % (k, len(M)))
    print('RESULT: ' + ('GREEN' if k == len(M) else 'RED'))
    sys.exit(0 if k == len(M) else 1)
