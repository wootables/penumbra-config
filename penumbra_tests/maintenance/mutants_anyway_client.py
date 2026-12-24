# "Run anyway" on the Health page (2026-12-23, fsweep): planted breaks of the button's own script in health.php and of its line in main.css. Each undoes
# one thing the button promises (asks once more, sends once, takes the question back, keeps the focus off Pause, says a refusal long enough) and must
# turn client_anyway.py red.
#   py -3 mutants_anyway_client.py [--app <app dir>] [--lanes N] [name ...]     A control run without a break goes first: GREEN, or nothing is judged.
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
HP, CSS = 'health.php', 'css/main.css'
COPY = (HP, CSS, 'penumbra_maintenance.php', 'penumbra_home.php')
KEY = "        if (e.key === 'Escape') unsure(document.querySelector('.pnb-job-btn[data-was]'));\n        else if (e.repeat"
TWICE = "            if (jb.hasAttribute('data-was') && (e.detail > 1 || Date.now() - jb.getAttribute('data-asked') < 600)) { jb.setAttribute('data-asked', Date.now()); return; }\n"
FOC = "    document.addEventListener('focusin', unsureElse);\n"
M = [
    ('any-asks-nothing', HP, "if (jb.hasAttribute('data-sure') && !jb.hasAttribute('data-was')) {", "if (false) {"),
    ('any-question-unfocused', HP, "                jb.focus();\n                jb.setAttribute('data-asked'", "                jb.setAttribute('data-asked'"),
    ('any-question-unsaid', HP, "                pnbSay(jb.textContent + ' to run it anyway');\n", ""),
    ('any-sends-twice', HP, "            if (isBusy(jb)) return;\n", ""),
    ('any-stays-a-question', HP, "            unsure(jb);\n            var jrow", "            var jrow"),
    ('any-click-elsewhere', HP, "    document.addEventListener('click', unsureElse);\n", ""),
    ('any-focus-elsewhere', HP, FOC, ""),
    ('any-escape', HP, KEY, "        if (e.repeat"),
    ('any-double-click', HP, TWICE, ""),
    ('any-double-click-by-its-count', HP, TWICE, "            if (jb.hasAttribute('data-was') && e.detail > 1) { jb.setAttribute('data-asked', Date.now()); return; }\n"),
    ('any-double-click-by-the-clock', HP, TWICE, "            if (jb.hasAttribute('data-was') && Date.now() - jb.getAttribute('data-asked') < 600) { jb.setAttribute('data-asked', Date.now()); return; }\n"),
    ('any-hurried', HP, TWICE, "            if (jb.hasAttribute('data-was') && (e.detail > 1 || Date.now() - jb.getAttribute('data-asked') < 600)) return;\n"),
    ('any-key-held', HP, "e.target.closest('.pnb-job-btn[data-sure]')) e.preventDefault();", "false) e.preventDefault();"),
    ('any-key-held-everywhere', HP, "e.target.closest('.pnb-job-btn[data-sure]')) e.preventDefault();", "e.target.closest('.pnb-job-btn')) e.preventDefault();"),
    ('any-which-stop-not-sent', HP, "            if (jb.hasAttribute('data-at')) jfd.set('at', jb.getAttribute('data-at'));   // which stop it answers\n", ""),
    ('any-safari-focusout', HP, FOC, FOC + "    document.addEventListener('focusout', function () { unsure(document.querySelector('.pnb-job-btn[data-was]')); });\n"),
    ('any-own-press-undone', HP, "if (q && !q.contains(e.target)) unsure(q);", "if (q) unsure(q);"),
    ('any-focus-on-pause', HP, "jbtns[0].focus();", "jbtns[1].focus();"),
    ('any-focus-stays', HP, "if (did === 'request_force' && document.activeElement === jb) jbtns[0].focus();", ""),
    ('any-row-not-found', HP, "jb.closest('.pnb-row') || document.querySelector('.pnb-row[data-job=\"' + jb.getAttribute('data-job') + '\"]');", "jb.closest('.pnb-row');"),
    ('any-said-as-withdrawn', HP, "(did === 'request_force' ? 'runs anyway on the next cycle' : ", "(false ? '' : "),
    ('any-not-drawn-again', HP, "if (window.pnbHubRefresh) setTimeout(window.pnbHubRefresh, 900);", ""),
    ('any-refusal-flashes', HP, "flash(jb, 'not saved: ' + err.message, 5000);", "flash(jb, 'not saved: ' + err.message);"),
    ('any-refusal-old-row', HP, "                    if (window.pnbHubRefresh) setTimeout(window.pnbHubRefresh, 5000);\n", ""),
    ('any-button-in-line', CSS, ".pnb-job-any { display: block; margin-top: 6px; }", ".pnb-job-any { }"),
]
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass
def judge(d):
    r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'client_anyway.py'), '--app', d, '--css', os.path.join(d, CSS)], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1800)
    t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', r.stdout)
    return t, [l.split()[1] for l in r.stdout.splitlines() if l.startswith('FAIL')], r.stdout + r.stderr[-600:]
def copy_app():
    d = tempfile.mkdtemp(prefix='pnbanym_')
    os.makedirs(os.path.join(d, 'css'))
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
        if not t: t, fails, out = judge(d)   # the browser gave nothing: once more
        if not t: return name, 'NO TOTAL', out[-300:]
        return name, ('KILLED' if int(t.group(2)) > 0 else 'SURVIVED'), ' '.join(fails[:6])
    finally:
        shutil.rmtree(d, ignore_errors=True)
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    d = copy_app()
    try: t, fails, out = judge(d)
    finally: shutil.rmtree(d, ignore_errors=True)
    if not t or int(t.group(2)) != 0:
        print('CONTROL is not GREEN: ' + (' '.join(fails[:8]) if t else out[-300:]) + ' - nothing judged', flush=True)
        sys.exit(2)
    print('control GREEN (%s checks)' % t.group(1), flush=True)
    todo = [m for m in M if not args or m[0] in args]
    with cf.ThreadPoolExecutor(LANES) as ex:
        res = list(ex.map(run, todo))
    k = 0
    for name, v, why in res:
        print('%-28s %-9s %s' % (name, v, why), flush=True)
        if v == 'KILLED': k += 1
    print('killed %d of %d' % (k, len(res)))
    sys.exit(0 if k == len(res) else 1)
