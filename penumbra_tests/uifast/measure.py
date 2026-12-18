# uifast, the times: what everyday actions cost the main thread on a report as big as dirsearch (24,363 rows of 17 columns), builds in turn
#   py -3 measure.py --apps live=DIR,new=DIR [--only hover,click] [--rounds 3] [--reps 4] [--n 24363] [--rows 200] [--theme T] [--frozen N] [--used] [--chrome] [--top N]
# No check and no red or green: run.py counts, this measures. What makes a number here worth reading, on a machine that does other work too:
#   the thread's own clock      (tdur): waiting for a processor does not count
#   a fixed piece of work       done before every action, to which its time is scaled: other programs make everything up to three times slower
#   the builds take turns       and the order turns round every round; the median of all of them counts
# Even so a difference under a tenth means nothing. --top shows what the time went into, by the names DevTools uses.
# --used: every menu and dialog was open once before the first action. A page can become dearer with use: what a rule was once asked of counts for good.
# Not the same as a person's own Chrome: no extensions there (each key and focus cost 300 ms more with one that reads the page), no efficiency mode.
import collections, json, os, statistics, sys, time
sys.dont_write_bytecode = True
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import rig as R
args = sys.argv[1:]
def opt(n, d=None):
    if n in args: i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
used = '--used' in args and not args.remove('--used')
if '--chrome' in args: args.remove('--chrome'); R.bt.EDGE = R.CHROME
apps = [a.split('=', 1) for a in opt('--apps', 'live=' + R.APP).split(',')]; only = opt('--only'); rounds, reps, top = int(opt('--rounds', '3')), int(opt('--reps', '4')), int(opt('--top', '0'))
n, shown, theme, frozen = int(opt('--n', '24363')), opt('--rows', '200'), opt('--theme', 'theme-terminal'), int(opt('--frozen', '0'))
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
WORK = '''(() => { const t = []; for (let k = 0; k < 5; k++) { const a = performance.now(); let x = 0; const o = {}; for (let i = 0; i < 400000; i++) { x = (x * 31 + i) | 0; if (!(i & 63)) o['k' + (x & 1023)] = i; } t.push(performance.now() - a); } return t.sort((a, b) => a - b)[2]; })()'''
raw = {}
def session(name, app):
    with R.Rig(app) as rig:
        p = rig.page(n=n, cols=17, theme=theme, rows_sel=shown, state={'frozenCols': frozen} if frozen else None, settle=4); p.js('(document.getElementById("floating-button-container").style.pointerEvents = "none", 1)')
        g = p.js('UF.geo()'); rows, ths = g['rows'], g['ths']; cx = ths[3][0] + 60; st = {'i': 0, 'w': 1}; yr = lambda i: rows[i % len(rows)][1] + rows[0][3] // 2
        at = lambda i: p.js('(() => { const b = document.getElementById("%s").getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2]; })()' % i); blur = lambda: p.js('(document.activeElement && document.activeElement.blur(), 1)')
        def hover(): [(p.move(cx + i % 3 * 120, yr(i + 1)), time.sleep(0.06)) for i in range(8)]
        def click(): st['i'] += 1; p.click(cx, yr(2 + st['i'] % 6))
        def right(): st['i'] += 1; p.click(cx, yr(2 + st['i'] % 5), 'right')
        def wheel(): st['w'] = -st['w']; [(p.wheel(cx, yr(5), -120 * st['w']), time.sleep(0.05)) for _ in range(10)]
        def box(): p.click(g['box'][0] + 60, g['box'][1] + 10)
        def clear(): p.js('(document.getElementById("tableSearch").focus(), document.getElementById("tableSearch").select(), 1)'); p.key('Backspace', 'Backspace', 8); p.enter()
        def opened(i): return lambda: p.click(*at(i))
        nothing = lambda: None
        # name: (before it, not timed; the action; how long it needs; after it)
        A = {'hover, 8 rows': (nothing, hover, 0.5, nothing), 'click a cell': (nothing, click, 0.9, nothing), 'arrow keys, 6': (click, lambda: [(p.key('ArrowDown', 'ArrowDown', 40), time.sleep(0.05)) for _ in range(6)], 0.6, nothing),
             'scroll, 10 steps': (nothing, wheel, 0.8, nothing), 'PageDown': (nothing, lambda: p.key('PageDown', 'PageDown', 34), 0.7, nothing), 'right-click': (nothing, right, 0.9, p.esc), 'Esc on a menu': (right, p.esc, 0.7, nothing), 'Esc, nothing open': (nothing, p.esc, 0.9, p.esc),
             'three letters': (lambda: (blur(), box(), clear(), time.sleep(1.2)), lambda: p.type('nor', 0.12), 0.8, clear), 'filter': (lambda: (blur(), box()), lambda: (p.type('th', 0.05), p.enter()), 1.8, lambda: (clear(), time.sleep(1.2), blur())),
             'next page': (blur, opened('nextPageBtn'), 1.2, nothing), 'sort': (blur, lambda: p.click(ths[2][0] + 40, ths[2][1] + ths[2][3] // 2), 2.2, nothing), 'Quick actions': (blur, lambda: p.ctrl('k'), 1.2, p.esc),
             'Copy dialog': (blur, opened('copyActionsBtn'), 1.2, p.esc), 'Download dialog': (blur, opened('downloadBtn'), 1.2, p.esc), 'Snapshots dialog': (blur, opened('snapshotBtn'), 1.5, p.esc),
             'Email dialog': (blur, opened('emailTableBtn'), 1.4, p.esc), 'Email, last page': (lambda: (blur(), p.click(*at('lastPageBtn')), time.sleep(1.5)), opened('emailTableBtn'), 1.6, lambda: (p.esc(), time.sleep(0.6), p.click(*at('firstPageBtn')), time.sleep(1))),
             'a notice, 6 s': (blur, lambda: (st.__setitem__('i', st['i'] + 1), p.js('(show_text("<p id=undo_text>The view was saved, %d.</p>", 6000), 1)' % st['i'])), 7.5, nothing)}
        if used:
            for b in ('searchBuilderIcon', 'groupTableBtn', 'visualizeBtn', 'snapshotBtn', 'copyActionsBtn', 'downloadBtn', 'emailTableBtn'): blur(); p.click(*at(b)); time.sleep(1.2); p.esc(); time.sleep(0.6)
            for _ in range(2): right(); time.sleep(0.7); p.esc(); time.sleep(0.4)
            p.click(ths[4][0] + 50, ths[4][1] + 12, 'right'); time.sleep(0.7); p.esc(); p.ctrl('k'); time.sleep(0.8); p.esc(); time.sleep(0.4); p.ctrl('f'); time.sleep(0.8); p.esc(); time.sleep(1)
        for nm, (pre, fn, settle, post) in A.items():
            if only and not any(o in nm.lower() for o in only.lower().split(',')): continue
            for k in range(1 + (reps if nm not in ('sort', 'filter') else max(2, reps // 2))):
                pre(); time.sleep(0.6)
                if k: work = p.js(WORK); t, names = R.selftimes(p.trace(fn, settle)); raw.setdefault(nm, {}).setdefault(name, []).append((work, t, names))      # the first one warms up
                else: fn(); time.sleep(settle)
                post(); time.sleep(0.5)
        e = p.errors(); p.close()
        if e: print('%s: errors on the page: %s' % (name, json.dumps(e)[:300]))
for r in range(rounds):
    for name, app in (apps if r % 2 == 0 else apps[::-1]): session(name, app)
works = [v[0] for by in raw.values() for l in by.values() for v in l]; ref = statistics.median(works)
print('the fixed work took %.1f to %.1f ms; every number is scaled to %.1f\n\n%-20s' % (min(works), max(works), ref, 'main thread, ms') + ''.join('%10s' % a for a, _ in apps))
for nm, by in raw.items():
    med = {a: statistics.median([t * ref / w for w, t, _ in by[a]]) for a, _ in apps}; print('%-20s' % nm + ''.join('%10.1f' % med[a] for a, _ in apps) + ('   %+.0f%%' % (100 * (med[apps[1][0]] / med[apps[0][0]] - 1)) if len(apps) == 2 else ''))
    if top:
        part = {a: collections.Counter({k: statistics.median([c.get(k, 0) * ref / w for w, _, c in by[a]]) for k in set().union(*[set(c) for _, _, c in by[a]])}) for a, _ in apps}
        for k in sorted(set().union(*[set(v) for v in part.values()]), key=lambda k: -max(v[k] for v in part.values()))[:top]: print('    %-34s' % k[:34] + ''.join('%10.2f' % part[a][k] for a, _ in apps))
