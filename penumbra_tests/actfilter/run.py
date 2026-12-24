# The Activity tab's own script (analytics_all.php), run in Edge on a small page (2026-12-16, actfilter).
# The Activity filter's SQL and wording are checked by ..\anactivity (section B2); here: the chip that survives
# "Fetch older" and a filter change, the KPI card whose rows the filter keeps out, and "Show them".
#   py -3 run.py [--app <app dir>] [--mutants]      (no --app: live)
import html, json, os, re, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
sys.stdout.reconfigure(errors='replace')
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
APP = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else LIVE
s = open(os.path.join(APP, 'analytics_all.php'), encoding='utf-8', newline='').read().replace('\r\n', '\n')
MUTANTS = {   # (text, replacement, a word of the check that must go red)
    'nokeep': ("keepFeedFam(feedFam);", '', 'Fetch older'),
    'sticky': ("sessionStorage.removeItem('pnbFeedFam');", '', 'once'),
    'allchips': ("document.querySelectorAll('.feed-chip[data-fam]').forEach(chip =>", "document.querySelectorAll('.feed-chip').forEach(chip =>", 'Show them'),
    'kpiold': ("if (narrowed !== '' && narrowed !==", "if (false && narrowed !==", 'KPI'),
    'partial': ("if (narrowed !== '' && narrowed !==", "if (!own && narrowed !== '' && narrowed !==", 'only some'),
    'anypage': ("fam.slice(cut + 1) === FEED_PAGE ?", "true ?", 'another page'),
    'oneonly': ("['excl_admins', 'excl_automation', 'excl_me'].forEach(resetField);", "['excl_admins'].forEach(resetField);", 'Show them')}
if '--mutants' in sys.argv:
    bad = 0
    for name, m in MUTANTS.items():
        o = subprocess.run([sys.executable] + [a for a in sys.argv if a != '--mutants'], env=dict(os.environ, ACTF_MUTANT=name), capture_output=True, timeout=200).stdout.decode('utf-8', 'replace')
        reds = [x for x in o.splitlines() if x.startswith('FAIL')]; hit = any(m[2] in x for x in reds); bad += not hit
        print('ok  ' if hit else 'FAIL', 'mutant', name, '->', len(reds), 'red')
    print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)
m = MUTANTS.get(os.environ.get('ACTF_MUTANT', ''))
if m: assert s.count(m[0]) == 1, m; s = s.replace(m[0], m[1])
def cut(a, b):
    i = s.index(a); return s[i:s.index(b, i)]
feed = cut("    let FEED_FETCHED = <?php", "    if (document.getElementById('feedTable')) applyFeedView();")
kpi = cut("    function kpiGo(card) {", "    document.querySelectorAll('.kpi[data-go]')")
rst = cut("    function resetField(name) {", "    // The second seam analytics_shared.php's chip handler calls.")
def php(t, preset):
    t = t.replace("<?php echo json_encode($anFeedPreset !== '' ? $actionPreset : ''); ?>", json.dumps(preset or '')).replace("<?php echo $anFeedMore ? 'true' : 'false'; ?>", 'true')
    t = re.sub(r"<\?php echo json_encode\(\$anReportScope \? trim.*?\?>", '"rpt"', t)
    t = t.replace("<?php echo $anFeedAtCap ? 'true' : 'false'; ?>", 'false'); t = re.sub(r"<\?php echo \(int\).*?\?>", '3', t)
    assert '<?php' not in t, t[t.index('<?php'):][:200]; return t
def page(chips, preset, empty, steps):
    b = ''.join('<button class="feed-chip" data-fam="%s">%s</button>' % (c, c) for c in chips)
    rows = '' if empty else '<table id="feedTable"><tbody>' + ''.join('<tr data-fam="%s"><td>x</td></tr>' % c for c in chips if c != 'all') + '</tbody></table>'
    js = php(feed + kpi + rst, preset) + "\nif (document.getElementById('feedTable')) applyFeedView();\n"
    # the two places that leave the page are caught: a file page cannot go to them
    js = js.replace('window.location.href = u.toString();', "LEFT.push(u.toString());")
    return ('<!doctype html><meta charset="utf-8"><form class="console-shell"><select name="actions_preset"><option>all</option><option selected>change</option></select>'
      + ''.join('<input type="checkbox" name="%s" value="1" checked>' % n for n in ('excl_admins', 'excl_automation', 'excl_me')) + '</form>' + b
      + '<div class="kpi" data-go="feed:error">Errors</div><button id="feedOlderBtn"></button><span id="feedNote"></span>' + rows
      + ('<button class="feed-chip" id="feedShowHidden">Show them</button>' if empty else '') + '<pre id="OUT"></pre><script>'
      + "var LEFT = [], SENT = [], TABS = [], FILTER_DEFAULTS = {actions_preset: 'all', excl_admins: false, excl_automation: false, excl_me: false};"
      + "function setTab(t) { TABS.push(t); } function submitFilters() { SENT.push(new URLSearchParams(new FormData(document.querySelector('form'))).toString()); }"
      + js + "var q = function (x) { return document.querySelector(x); }, R = {}, pressed = function () { var e = q('.feed-chip[aria-pressed=\"true\"]'); return e ? e.dataset.fam : null; };\n" + steps
      + "\nq('#OUT').textContent = JSON.stringify(R);</script>")
PAGES = [
  ('a', ['all', 'view', 'change', 'error'], False, False, "sessionStorage.clear(); q('[data-fam=change]').click(); q('#feedOlderBtn').click(); R.note = q('#feedNote').textContent; R.left = LEFT[0]; R.kept = sessionStorage.getItem('pnbFeedFam');"),
  ('b', ['all', 'view', 'change', 'error'], False, False, "R.arrive = pressed(); R.left = sessionStorage.getItem('pnbFeedFam'); kpiGo(q('.kpi')); R.kpi = pressed(); R.sent = SENT.length;"),
  ('c', ['all', 'change'], 'change', False, "kpiGo(q('.kpi')); R.kept = sessionStorage.getItem('pnbFeedFam'); R.sent = SENT; R.tabs = TABS; sessionStorage.setItem('pnbFeedFam', 'nosuch|rpt');"),
  ('e', ['all', 'sched', 'share'], 'deliver', False, "R.arrive = pressed(); kpiGo({ dataset: { go: 'feed:sched' } }); R.kept = sessionStorage.getItem('pnbFeedFam'); R.sent = SENT.length; sessionStorage.setItem('pnbFeedFam', 'sched|another');"),
  ('f', ['all', 'sched', 'change'], 'change', False, "R.arrive = pressed(); R.left = sessionStorage.getItem('pnbFeedFam'); kpiGo({ dataset: { go: 'feed:change' } }); R.chip = pressed(); R.sent = SENT.length;"),
  ('d', ['all'], 'change', True, "R.arrive = pressed(); q('#feedShowHidden').click(); R.sent = SENT; R.fam = String(feedFam);")]
edge = next(p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.exists(p))
st = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_actf_'))
# one window walks the pages, so sessionStorage is carried as it is for a reader
shell = '<!doctype html><meta charset="utf-8"><pre id="ALL"></pre><iframe id="f"></iframe><script>var N = %s, OUT = {}, f = document.getElementById("f"); (function go(i) { if (i === N.length) { document.getElementById("ALL").textContent = JSON.stringify(OUT); return; } f.onload = function () { OUT[N[i]] = f.contentDocument.getElementById("OUT").textContent; go(i + 1); }; f.src = N[i] + ".html"; })(0);</script>' % json.dumps([p[0] for p in PAGES])
open(os.path.join(st, 'shell.html'), 'w', encoding='utf-8').write(shell)
for n, chips, preset, empty, steps in PAGES: open(os.path.join(st, n + '.html'), 'w', encoding='utf-8').write(page(chips, preset, empty, steps))
o = subprocess.run([edge, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--allow-file-access-from-files', '--user-data-dir=' + os.path.join(st, 'prof'), '--virtual-time-budget=8000', '--dump-dom', 'file:///' + os.path.join(st, 'shell.html').replace('\\', '/')], capture_output=True, timeout=120).stdout.decode('utf-8', 'replace')
pnbserve.end(st)
m = re.search(r'<pre id="ALL">(.*?)</pre>', o, re.S); raw = json.loads(html.unescape(m.group(1))) if m and m.group(1) else {}
D = {k: (json.loads(v) if v else {}) for k, v in raw.items()}
a, b, c, d, e, f = (D.get(k, {}) for k in 'abcdef'); bad = 0
def ok(l, t, g=None):
    global bad
    bad += not t; print(('ok   ' if t else 'FAIL ') + l + ('' if t else '  got ' + json.dumps(g)))
ok('a chip narrows the rows', '1 of 1 change rows' in a.get('note', ''), a)
ok('Fetch older keeps the chip for the next load', a.get('kept') == 'change|rpt' and 'feed=3' in a.get('left', '') and b.get('arrive') == 'change', [a, b])
ok('it is used once', b.get('left', 1) is None, b)
ok('a KPI card whose rows are in the list picks their chip', b.get('kpi') == 'error' and b.get('sent') == 0, b)
ok('a KPI card whose rows the filter keeps out: the filter goes, its chip comes next', c.get('kept') == 'error|rpt' and c.get('tabs') == ['activity'] and len(c.get('sent', [])) == 1 and 'actions_preset=all' in c['sent'][0], c)
ok('a KPI card whose rows the filter lets only some of through: the filter goes too', e.get('kept') == 'sched|rpt' and e.get('sent') == 1, e)
ok('a chip meant for another page is dropped', f.get('arrive', 1) is None and f.get('left', 1) is None, f)
ok('the Updates card under Changes: all there, so only the chip', f.get('chip') == 'change' and f.get('sent') == 0, f)
ok('an unknown chip is ignored', d.get('arrive', 1) is None, d)
ok('Show them unticks the three Visibility boxes and reloads, and is no chip itself', d.get('sent') == ['actions_preset=change'] and d.get('fam') == 'all', d)
print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)
