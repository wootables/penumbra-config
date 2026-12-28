# Real mouse and keys, and the looks (2026-12-26, jmore):   py -3 part_input.py --app <folder> [edge|firefox] [looks]
# keys: Show 200 more and Show all by mouse (the place in the list stays, no focus ring) and by keyboard (the first card shown has the focus, its
# ring is whole), the wheel once Show all is done; looks (Edge): the New mark and the line in every theme, at Compact and Easy Read, on a phone's width.
import json, os, subprocess, sys, tempfile, time
import lab
sys.path.append(os.path.join(lab.TESTS, 'daybox')); import keys
sys.stdout.reconfigure(encoding='utf-8')
a = sys.argv[1:]; app = a[a.index('--app') + 1] if '--app' in a else lab.LIVE
from part_faults import FAULTS
fault = a[a.index('--fault') + 1] if '--fault' in a else ''
P = F = 0
def ok(i, c, d=''):
    global P, F
    if c: P += 1
    else: F += 1
    print(('PASS ' if c else 'FAIL ') + i + ('' if c else '  ' + str(d)[:400]), flush=True)
JS = r'''
S.lat = -1; user('editor'); document.getElementById('out').style.display = 'none';
var _r = route; route = function (q) {
  if (q.action === 'toggle_history_search') { var ev = []; for (var k = 0; k < 900; k++) ev.push({ by: 'akim', at: '2026-12-18 10:00:00', state: k % 2, toggle: 'done', parts: ['R' + k], keyCols: ['ID'], bulk: false, now: null }); return { ok: { status: 'success', events: ev, truncated: false, count: 900, summary: null, partial: false, mode: 'all' } }; }
  var a = _r(q); if (q.action === 'list') a.ok.unseen_ids = [99999]; return a; };
for (var i = 0; i < 1100; i++) S.notes.push(mkNote({ ID: 100000 - i, NOTE_TEXT: 'note number ' + i + ' cleared pending review form received', CREATED_BY: 'akim', AUTHOR_NAME: 'Ana Kim', SCOPE: i % 3 ? 'row' : 'report', ROW_KEY: i % 3 ? 'K' + i : null, CREATED_AT: '2026-12-01 10:00:00' }));
window._penumbraJournalToggles = [{ key: 'done', label: 'Done' }];
window.PenumbraJournal.open();
window.LB = function (t) { return document.getElementById(t || 'journalNotesList'); };
window.R = function (e) { var r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, t: r.top, b: r.bottom, l: r.left, r: r.right, w: r.width, h: r.height }; };
window.B = function (all, t) { var e = LB(t).querySelector('.journal-more .journal-show-' + (all ? 'all' : 'more')); return e ? R(e) : null; };
window.END = function (t) { LB(t).scrollTop = 1e7; return new Promise(function (d) { requestAnimationFrame(function () { requestAnimationFrame(function () { d(1); }); }); }); };
window.FIRST = function (t) { var b = LB(t).getBoundingClientRect().top, c = Array.prototype.filter.call(LB(t).querySelectorAll('.journal-note, .jhist-ev'), function (e) { return e.getBoundingClientRect().bottom > b + 1; })[0]; return [c.getAttribute('data-note-id') || Array.prototype.indexOf.call(c.parentNode.children, c), Math.round(c.getBoundingClientRect().top - b)]; };
window.NOW = function (t) { var a = document.activeElement, L = R(LB(t)), r = R(a), s = getComputedStyle(a), k = LB(t).querySelectorAll('.journal-note, .jhist-ev'); return { n: k.length, at: Array.prototype.indexOf.call(k, a), tag: a.tagName, ring: a.matches(':focus-visible'), out: s.outlineStyle + ' ' + s.outlineWidth + ' ' + s.outlineOffset, top: Math.round(r.t - L.t), left: Math.round(r.l - L.l), right: Math.round(L.r - r.r), below: Math.round(L.b - r.t), first: FIRST(t) }; };
document.title = 'READY';
'''
def ready(b):
    for _ in range(200):
        if b.ev('document.title') == 'READY' and b.ev("!!document.activeElement.closest('#journalComposer')"): time.sleep(0.5); return   # the panel has put the focus in the note box by then
        time.sleep(0.1)
    raise SystemExit('RESULT: RED (the page does not start: %s)' % b.ev('document.getElementById("out").textContent'))
def until(f, secs=8):   # what is waited for, or what there is once the time is up: a busy computer draws and scrolls late (2026-12-28: 0.6 s after the wheel was too soon)
    end = time.time() + secs
    while True:
        v = f()
        if v or time.time() > end: return v
        time.sleep(0.1)
def keys_part(which, url):
    b = keys.open_browser(which, url, 1100, 860)
    try:
        ready(b); T = which + '-'
        for t, name in ((None, 'notes'), ('jHistResults', 'history')):
            q = json.dumps(t) if t else 'null'
            if t: b.ev("document.getElementById('journalTabBtnHistory').click()"); time.sleep(0.3)
            i = T + name + '-'
            b.ev('END(%s)' % q); f0 = b.ev('FIRST(%s)' % q); r = b.ev('B(false, %s)' % q); b.click(r['x'], r['y']); until(lambda: b.ev('NOW(%s)' % q)['n'] >= 400); time.sleep(0.2); n = b.ev('NOW(%s)' % q)
            ok(i + 'mouse', n['n'] == 400 and n['first'] == f0, (f0, n)); ok(i + 'mouse-no-ring', not n['ring'], n)
            # by keyboard: Tab from the last card's (change's) own buttons to the line
            b.ev('END(%s)' % q)
            b.ev("(function () { var k = LB(%s).querySelectorAll('.journal-note, .jhist-ev'), c = k[k.length - 1].querySelectorAll('button'); c[c.length - 1].focus(); })()" % q)
            b.key('Tab'); at = b.ev('document.activeElement.textContent'); f0 = b.ev('FIRST(%s)' % q); b.key('Enter'); until(lambda: b.ev('NOW(%s)' % q)['n'] >= 600); time.sleep(0.2); n = b.ev('NOW(%s)' % q)
            ok(i + 'key', at == 'Show 200 more' and n['n'] == 600 and n['at'] == 400 and n['first'] == f0, (at, n))
            ok(i + 'key-ring', n['ring'] and n['out'].startswith('solid 2px -2px') and n['top'] >= 0 and n['left'] >= 0 and n['right'] >= 0 and n['below'] > 20, n)
            b.key('Tab'); ok(i + 'key-goes-on', b.ev("(function () { var k = LB(%s).querySelectorAll('.journal-note, .jhist-ev'); return k[400].contains(document.activeElement); })()" % q), b.ev('document.activeElement.outerHTML.slice(0, 200)'))
            # Show all: the place stays as the rest is put in below, and the wheel works on the whole list
            b.ev('END(%s)' % q); r = b.ev('B(true, %s)' % q); b.click(r['x'], r['y']); b.ev('LB(%s).scrollTop = 500' % q); f0 = b.ev('FIRST(%s)' % q); time.sleep(1.5)
            want = 900 if t else 1100
            for _ in range(60):
                if b.ev('NOW(%s)' % q)['n'] >= want: break
                time.sleep(0.1)
            n = b.ev('NOW(%s)' % q); ok(i + 'all', n['n'] == want and n['first'] == f0 and b.ev('B(false, %s)' % q) is None, (f0, n))
            p = b.ev('R(LB(%s))' % q); b.wheel(p['x'], p['y'], 300); ok(i + 'wheel', until(lambda: b.ev('LB(%s).scrollTop' % q) > 500), b.ev('LB(%s).scrollTop' % q))
        b.ev("document.getElementById('journalTabBtnNotes').click()"); r = b.ev("R(document.getElementById('journalSearch'))"); b.click(r['x'], r['y']); b.type('number 1099')
        ok(T + 'typed', until(lambda: b.ev("Array.prototype.map.call(document.querySelectorAll('#journalNotesList > .journal-note'), function (c) { return c.getAttribute('data-note-id'); }).join()") == '98901'), b.ev('NOW()'))
        e = b.ev("document.getElementById('out').textContent"); ok(T + 'no-errors', 'ERROR' not in e and 'UNHANDLED' not in e, e)
    finally: b.close()
LOOK = r'''(function (dens) {
  function lum(c) { c = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }
  function rgb(s) { var m = s.match(/[\d.]+/g).map(Number); return /^color\(srgb/.test(s) ? [m[0] * 255, m[1] * 255, m[2] * 255, m.length > 3 ? m[3] : 1] : [m[0], m[1], m[2], m.length > 3 ? m[3] : 1]; }
  function over(a, b) { return [0, 1, 2].map(function (i) { return a[i] * a[3] + b[i] * (1 - a[3]); }).concat(1); }
  function ground(e) { var st = [], c = [255, 255, 255, 1]; for (; e; e = e.parentElement) { var s = getComputedStyle(e); if (s.backgroundImage !== 'none') return null; st.push(rgb(s.backgroundColor)); if (st[st.length - 1][3] === 1) break; } while (st.length) c = over(st.pop(), c); return c; }
  var b = document.body, out = [], L = document.getElementById('journalNotesList');
  PENUMBRA_THEME_IDS.forEach(function (id) {
    var row = PENUMBRA_THEMES[id]; if (!row) return;
    b.classList.remove.apply(b.classList, PENUMBRA_THEME_IDS.concat(['is-dark', 'registry-theme', 'density-compact', 'density-easy-read'])); if (id !== 'theme-default') b.classList.add(id);
    b.classList.toggle('is-dark', !!row.isDark); b.classList.toggle('registry-theme', !!row.modern); if (dens) b.classList.add('density-' + dens); b.setAttribute('data-theme', id);
    L.scrollTop = 0; var m = L.querySelector('.journal-note-new'), t = { id: id, mark: null, line: null };
    var con = function (e) { var g = ground(e), f; if (!g) return null; f = over(rgb(getComputedStyle(e).color), g); f = [lum(f), lum(g)].sort(function (x, y) { return y - x; }); return Math.round((f[0] + 0.05) / (f[1] + 0.05) * 100) / 100; };
    t.mark = con(m); L.scrollTop = 1e7; t.line = con(L.querySelector('.jf-more-of')); t.but = con(L.querySelector('.journal-show-more'));
    var lb = L.getBoundingClientRect(); t.cut = Array.prototype.filter.call(L.querySelectorAll('.journal-more, .journal-more > *'), function (e) { var r = e.getBoundingClientRect(); return r.left < lb.left - 0.5 || r.right > lb.right + 0.5 || r.bottom > lb.bottom + 0.5 || r.top < lb.top - 0.5 || (e.tagName !== 'DIV' && (function () { var g = document.createRange(); g.selectNodeContents(e); return g.getClientRects().length > 1 || e.scrollWidth > e.clientWidth + 1; })()); }).length;   // or on two lines
    t.wide = L.scrollWidth > L.clientWidth + 1; var mr = m.getBoundingClientRect(), hr = m.closest('.journal-note-head').getBoundingClientRect(); t.out = mr.top < hr.top - 1 || mr.bottom > hr.bottom + 1 || mr.right > hr.right + 1; t.h = Math.round(mr.height);
    out.push(t); });
  return out; })(%s)'''
def looks(url):
    for w, h, dens, name in ((1100, 860, '', 'plain'), (1100, 860, 'compact', 'compact'), (1100, 860, 'easy-read', 'easy-read'), (375, 720, '', 'phone')):
        b = keys.open_browser('edge', url, w, h)
        try:
            ready(b); b.ev("$('<style>*{transition:none!important;animation:none!important}</style>').appendTo('head') && 1"); g = b.ev(LOOK % json.dumps(dens))
            if not isinstance(g, list): ok('look-' + name, False, g); continue
            ok('look-%s-themes' % name, len(g) >= 20, len(g))
            low = [(t['id'], t['mark'], t['line'], t['but']) for t in g if any(t[k] is not None and t[k] < 4.5 for k in ('mark', 'line', 'but'))]
            ok('look-%s-contrast' % name, not low and sum(t['mark'] is not None for t in g) >= 20, low); ok('look-%s-whole' % name, not [t for t in g if t['cut'] or t['wide'] or t['out']], [t for t in g if t['cut'] or t['wide'] or t['out']][:3])
        finally: b.close()
o = subprocess.run([lab.PHP, '-n', '-r', 'require $argv[1]; penumbra_emit_theme_css(); echo "<!--js-->"; penumbra_emit_themes_js();', os.path.join(app if os.path.isfile(app + '/themes_config.php') else lab.LIVE, 'themes_config.php')], capture_output=True).stdout.decode('utf-8', 'replace').split('<!--js-->')
if len(o) != 2 or 'PENUMBRA_THEME_IDS' not in o[1]: raise SystemExit('RESULT: RED (no themes)')
EDITS = {}
for f, x, y in (FAULTS[fault][2] if fault else []): EDITS.setdefault(f, []).append((x, y))
d = lab.pnbserve.watch(tempfile.mkdtemp(prefix='pnbjmk_')); p = os.path.join(d, 'p.html')
try:
    open(p, 'w', encoding='utf-8').write(lab.page(app, JS, edits=EDITS, themes=o[0] + ('' if '<script' in o[1] else '<script>') + o[1] + ('' if '<script' in o[1] else '</script>'))); url = 'file:///' + p.replace('\\', '/')
    for x in ([FAULTS[fault][0]] if fault else []) or [x for x in ('edge', 'firefox', 'looks') if x in a] or ['edge', 'firefox', 'looks']:
        if x == 'looks': looks(url)
        else: keys_part(x, url)
finally: lab.pnbserve.end(d)
print('TOTAL pass=%d fail=%d' % (P, F)); print('RESULT: ' + ('GREEN' if P and not F else 'RED')); sys.exit(0 if P and not F else 1)
