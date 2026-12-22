# fhealth client mutants (2026-12-21): single-point breakages of the File storage card's charts - health.php's one delegated
# script (the nearest point, the tip kept inside its chart and 10 px over the point, the keys and what they say, Escape,
# focus, the pointer leaving, the columns' own bar), the card's CSS (at rest, the dimmed bars, the brand ink, stacked or
# side by side and held at 560 px, two lines a report) and the size the charts are drawn - each must turn client_fh.py red.
#   py -3 mutants_fhealth_client.py [--app <app dir>] [--lanes N] [name ...]   (no --app: live; 2 lanes - more lanes of
#   headless Edge read as false kills). A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
HP, CSS, FHL = 'health.php', 'css/main.css', 'penumbra_files_health.php'
COPY = (HP, CSS, FHL)
M = [
    # the script: the nearest point, the tip
    ('c-nearest-first', HP, "if (dd < d) { d = dd; best = i; } }", "if (dd < d && i < 1) { d = dd; best = i; } }"),
    ('c-nearest-pixels', HP, "var x = (clientX - r.left) / r.width * vb.width;", "var x = (clientX - r.left);"),
    ('c-no-clamp', HP, "            left = Math.max(tw / 2, Math.min(wr.width - tw / 2, left));\n", ""),
    ('c-clamp-right-only', HP, "left = Math.max(tw / 2, Math.min(wr.width - tw / 2, left));", "left = Math.min(wr.width - tw / 2, left);"),
    ('c-tip-top-ignores-y', HP, "top = (r.top - wr.top) + y * (r.height / vb.height);", "top = (r.top - wr.top);"),
    ('c-tip-swapped', HP, "tip.firstChild.textContent = p[i][2];\n            tip.lastChild.textContent = p[i][3];", "tip.firstChild.textContent = p[i][3];\n            tip.lastChild.textContent = p[i][2];"),
    ('c-crosshair-still', HP, "        if (cx) { cx.setAttribute('x1', x); cx.setAttribute('x2', x); }\n", ""),
    ('c-hd-still', HP, "        if (hd) { hd.setAttribute('cx', x); hd.setAttribute('cy', y); }\n", ""),
    ('c-hov-not-added', HP, "        w.classList.add('hov');\n", ""),
    ('c-no-index-clamp', HP, "        i = Math.max(0, Math.min(p.length - 1, i));\n", ""),
    # the columns' own bar
    ('c-bars-not-on', HP, "b.classList.toggle('on', +b.getAttribute('data-i') === i);", "b.classList.toggle('on', false);"),
    ('c-bars-off-by-one', HP, "b.classList.toggle('on', +b.getAttribute('data-i') === i);", "b.classList.toggle('on', +b.getAttribute('data-i') === i + 1);"),
    ('c-hide-keeps-bars', HP, "        Array.prototype.forEach.call(svg.querySelectorAll('.pnb-fh-bar.on'), function (b) { b.classList.remove('on'); });\n", ""),
    # what is said
    ('c-no-say', HP, "if (say) { var s = w.querySelector('.pnb-fh-say');", "if (false) { var s = w.querySelector('.pnb-fh-say');"),
    ('c-hover-says', HP, "if (svg) show(svg, nearest(svg, e.clientX), false); });", "if (svg) show(svg, nearest(svg, e.clientX), true); });"),
    # the pointer leaving, the focus
    ('c-out-inside-hides', HP, "if (svg && !(e.relatedTarget && svg.contains(e.relatedTarget)) && document.activeElement !== svg) hide(svg);", "if (svg && document.activeElement !== svg) hide(svg);"),
    ('c-out-focused-hides', HP, "if (svg && !(e.relatedTarget && svg.contains(e.relatedTarget)) && document.activeElement !== svg) hide(svg);", "if (svg && !(e.relatedTarget && svg.contains(e.relatedTarget))) hide(svg);"),
    ('c-focus-first', HP, "show(svg, svg.__i !== undefined ? svg.__i : pts(svg).length - 1, true);", "show(svg, svg.__i !== undefined ? svg.__i : 0, true);"),
    ('c-focus-always-newest', HP, "show(svg, svg.__i !== undefined ? svg.__i : pts(svg).length - 1, true);", "show(svg, pts(svg).length - 1, true);"),
    ('c-focusout-keeps', HP, "    document.addEventListener('focusout', function (e) { var svg = e.target; if (svg && svg.matches && svg.matches('svg.pnb-fh-svg')) hide(svg); });\n", ""),
    # the keys
    ('c-left-right-swapped', HP, "if (k === 'ArrowLeft' || k === 'ArrowDown') i--;", "if (k === 'ArrowLeft' || k === 'ArrowDown') i++;"),
    ('c-down-ignored', HP, "if (k === 'ArrowLeft' || k === 'ArrowDown') i--;", "if (k === 'ArrowLeft') i--;"),
    ('c-home-end-swapped', HP, "else if (k === 'Home') i = 0;", "else if (k === 'Home') i = n - 1;"),
    ('c-escape-ignored', HP, "else if (k === 'Escape') { hide(svg); return; }", "else if (k === 'Escape') { return; }"),
    ('c-no-prevent', HP, "        e.preventDefault();\n        show(svg, i, true);", "        show(svg, i, true);"),
    ('c-other-keys-taken', HP, "        else return;\n        e.preventDefault();", "        e.preventDefault();"),
    ('c-keys-on-any', HP, "if (!svg || !svg.matches || !svg.matches('svg.pnb-fh-svg')) return;\n        var n = pts(svg).length", "if (!svg) return;\n        var n = pts(svg).length"),
    # the CSS
    ('css-tip-always', CSS, ".pnb-fh-tip {\n    display: none; position: absolute;", ".pnb-fh-tip {\n    display: block; position: absolute;"),
    ('css-crosshair-always', CSS, ".pnb-fh-x, .pnb-fh-hd { visibility: hidden; }\n", ""),
    ('css-bars-no-dim', CSS, ".pnb-fh-chart.hov .pnb-fh-bar { fill-opacity: .45; }\n", ""),
    ('css-line-ink', CSS, ".pnb-fh-ln { fill: none; stroke: var(--brand-text, var(--brand-primary));", ".pnb-fh-ln { fill: none; stroke: var(--text-muted);"),
    ('css-no-wrap', CSS, ".pnb-fh-charts { display: flex; flex-wrap: wrap;", ".pnb-fh-charts { display: flex; flex-wrap: nowrap;"),
    ('css-no-cap', CSS, "flex: 1 1 420px; min-width: 0; max-width: 560px; }", "flex: 1 1 420px; min-width: 0; }"),
    ('css-rows-second-line-narrow', CSS, ".pnb-rows-fh .pnb-row .p { grid-column: 1 / -1; font-size: 11.5px; }\n", ""),
    # the size the charts are drawn
    ('lib-line-640', FHL, "$W = 480; $H = 150; $L = 54; $R = 64;", "$W = 640; $H = 150; $L = 54; $R = 64;"),
]
def judge(d):
    r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'client_fh.py'), '--app', d, '--css', os.path.join(d, CSS)], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
    t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', r.stdout)
    return t, [l.split()[1] for l in r.stdout.splitlines() if l.startswith('FAIL')], r.stdout
def copy_app():
    d = tempfile.mkdtemp(prefix='pnbfhm_')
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
