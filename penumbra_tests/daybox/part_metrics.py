# Metrics' custom range and its comparison: the page's own sidebar and scripts (analytics_all.php), drawn by PHP; where it would go is written down instead (window.NAVS).
# Health's window picker: its own popover and script (health.php).
import datetime, json, os, subprocess, tempfile, time
from lab import *
def php(site, src):
    f = tempfile.NamedTemporaryFile('w', suffix='.php', delete=False, encoding='utf-8'); f.write(src); f.close()
    try: r = subprocess.run([PHP, '-n', '-d', 'display_errors=1', '-d', 'error_reporting=-1', '-d', 'date.timezone=America/New_York', f.name], capture_output=True, cwd=site.app)
    finally: os.unlink(f.name)
    o = r.stdout.decode('utf-8', 'replace')
    if r.returncode or 'Warning:' in o or 'Fatal error' in o or 'Parse error' in o: raise SystemExit('RESULT: RED (php: %s)' % o[:900])
    return o
VARS = '''<?php $todayYmd = date('Y-m-d'); $rangeParam = %s; $rangeIsDefault = false; $formFrom = %s; $formTo = %s; $anQr = 'Last month'; $quickRanges = array('Last month' => array('2026-11-01', '2026-11-30'), 'This year' => array('2026-01-01', '2026-12-25')); $TREND_DAILY_MAX = 90;
$dowParam = $hourParam = ''; $cmpOn = %s; $cmpPaused = false; $cmpFormFrom = %s; $cmpFormTo = %s; $cmpPresets = array('Period before' => array('2026-10-02', '2026-10-31')); $anRefreshable = false; $anRenderedAt = ''; $presetDefault = 'all'; $anReportScope = false; ?>'''
def metrics_page(site, rng="'30'", frm="''", to="''", cmp='false', cf="''", ct="''"):
    s = rd(os.path.join(site.app, 'analytics_all.php')); shared = rd(os.path.join(site.app, 'analytics_shared.php'))
    rngs = cut(s, '        <div class="filter-group<?php echo $rangeIsDefault ?', '        <?php /* Day and Hour (2026-10-15'); comp = cut(s, '        <div class="filter-group<?php echo $cmpOn', "        <div class=\"filter-group<?php echo $actionPreset")
    sub = cut(s, '    // ---- Filter submission', '    // ---- Filter chips: remove one').replace("        window.location.href = form.getAttribute('action')", "        window.NAVS[window.NAVS.length] = form.getAttribute('action')")
    enter = cut(s, "    document.querySelectorAll('form.console-shell input[type=\"text\"]", '    // Sortable tables - THE APP'); bar = cut(s, '        <div class="an-apply" id="anApplyBar" hidden>', '        <?php /* The page-local theme picker')
    assert 'NAVS' in sub and 0 < s.find('js/penumbra_daybox.js?') < s.find('</head>'), 'the page loads the date boxes in its head'
    css = re.sub(r'<\?php.*?\?>', '', cut(s, '<style>', '</style>') + cut(shared, '    .custom-range { margin-top', '    .cr-q:hover') + '</style>', flags=re.S)
    return php(site, (VARS % (rng, frm, to, cmp, cf, ct)) + '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>metrics</title>' + ERRS + '<link rel="stylesheet" href="css/main.css"><script src="js/penumbra_daybox.js"></script>' + css + '</head><body class="pnb-adm"><form class="console-shell" method="get" action="analytics_all.php"><aside class="sidebar" style="width:230px"><div class="sidebar-sticky">\n'
        + rngs + comp + '<label for="fUser">User</label><input type="text" id="fUser" name="user" value="">' + bar + '\n</div></aside><main><button type="button" id="elsewhere">elsewhere</button></main></form><script>window.NAVS = [];</script><script>(function () {\n' + sub + enter + '\n})();</script></body></html>')
def metrics(site, which):
    t = Tally('metrics' + ('' if which == 'edge' else ', ' + which)); site.pages.update({'m1': metrics_page(site), 'm2': metrics_page(site, "'custom'", "'2026-11-01'", "'2026-11-30'", 'true', "'2026-10-02'", "'2026-10-31'")})
    p = Page(which, site.url + 'm1', 1100, 900); today = datetime.date.today()
    navs = lambda: [dict(x.split('=', 1) for x in n.split('?', 1)[1].split('&') if '=' in x) for n in p.ev('window.NAVS')]
    few = lambda n: {k: n.get(k) for k in ('range', 'from', 'to', 'cmp', 'cfrom', 'cto') if n.get(k)}
    def choose(sel, v): p.b.click(900, 800); p.js("var s = document.querySelector(%s); s.value = %s; s.dispatchEvent(new Event('change', { bubbles: true }));" % (json.dumps(sel), json.dumps(v)))
    try:
        t.same('metrics: its dates are these boxes before the rest of the page has come', ['text'] * 4, p.early('m2', '</aside>', 'fFrom', 'fTo', 'fCmpFrom', 'fCmpTo'))
        t.same('metrics: the four boxes', ['text'] * 4, p.js("return ['fFrom', 'fTo', 'fCmpFrom', 'fCmpTo'].map(function (i) { return document.getElementById(i).type; });"))
        choose('#fRange', 'custom'); t.same('metrics: Custom range shows its boxes and waits', [True, 'fFrom', []], [p.js("return !document.getElementById('customRange').hidden;"), p.focus(), navs()])
        p.type('1/15/2026'); p.key('Enter'); t.same('metrics: Enter in the first goes to the second', ['fTo', []], [p.focus(), navs()])
        p.type('3/4/2026'); p.key('Tab'); t.same('metrics: a date typed waits, and says so', [[], True, 'Filters changed. Press Enter or Apply to update the page.'], [navs(), p.js("return !document.getElementById('anApplyBar').hidden;"), p.text('#anApplyStatus')])
        p.click('#anApplyBtn'); t.same('metrics: the days that were typed are the days asked for', [{'range': 'custom', 'from': '2026-01-15', 'to': '2026-03-04', 'cfrom': None}], [dict(few(x), cfrom=x.get('cfrom') or None) for x in navs()])
        t.same('metrics: a typed range is no quick range', '', navs()[-1].get('qr', ''))
        p.ev('NAVS.length = 0'); p.fill('#fFrom', '1/5/2026'); p.click('#fTo', 12); time.sleep(0.05); t.same('metrics: leaving one for the other with the mouse runs nothing', [[], 'fTo'], [navs(), p.focus()])
        p.key('Enter'); t.same('metrics: Enter runs it', [{'range': 'custom', 'from': '2026-01-05', 'to': '2026-03-04'}], [few(x) for x in navs()])
        p.ev('NAVS.length = 0'); p.fill('#fTo', '3/4/26'); t.same('metrics: a year of two digits is asked for', ['“To”: type the year in full, with four digits.', []], [p.text('#fRangeSay'), navs()])
        p.click('#anApplyBtn'); t.same('metrics: ...and nothing runs before it is there', [[], 'fTo'], [navs(), p.focus()])
        p.type('3/9/2026'); p.key('Enter'); t.same('metrics: put right', [{'range': 'custom', 'from': '2026-01-05', 'to': '2026-03-09'}], [few(x) for x in navs()])
        p.ev('NAVS.length = 0'); p.pick('#fFrom', '2026-02-02'); t.same('metrics: a day picked with the mouse runs at once', [{'range': 'custom', 'from': '2026-02-02', 'to': '2026-03-09'}], [few(x) for x in navs()])
        p.ev('NAVS.length = 0'); p.click('.cr-q[data-qr="This year"]'); t.same('metrics: a quick range still runs, by its name', [['2026-01-01', '2026-12-25', 'This+year'], ['01/01/2026', '12/25/2026']], [[navs()[0].get(k) for k in ('from', 'to', 'qr')], [p.val('#fFrom'), p.val('#fTo')]])
        # ---- the comparison
        p.ev('NAVS.length = 0'); p.click('#fCmp'); t.same('metrics: the comparison waits for its days', [True, 'fCmpFrom', []], [p.js("return !document.getElementById('cmpRange').hidden;"), p.focus(), navs()])
        p.type('1/1/2025'); p.key('Enter'); p.type('1/31/2025'); p.key('Enter'); t.same('metrics: the comparison\'s days', [{'range': 'custom', 'from': '2026-01-01', 'to': '2026-12-25', 'cmp': '1', 'cfrom': '2025-01-01', 'cto': '2025-01-31'}], [few(x) for x in navs()])
        p.ev('NAVS.length = 0'); p.fill('#fCmpTo', '1/31'); choose('#fRange', '30'); t.same('metrics: another filter does not run past a date nobody can read', [[], 'fCmpTo', True], [navs(), p.focus(), 'is not a date' in (p.text('#fCmpSay') or '')])
        p.click('#fCmp'); t.same('metrics: without the comparison it does', 1, len(navs())); p.ev('NAVS.length = 0')
        p.click('#fUser'); p.type('x'); p.key('Enter'); t.same('metrics: Enter in a text box still runs the page', 1, len(navs()))
        # ---- opened with days in its address
        p.ev('location.href = "m2"'); p.until('location.pathname === "/m2" && window.NAVS && document.readyState === "complete"')
        t.same('metrics: opened with its days, shown as on paper', ['11/01/2026', '11/30/2026', '10/02/2026', '10/31/2026'], [p.val(x) for x in ('#fFrom', '#fTo', '#fCmpFrom', '#fCmpTo')])
        choose('#fRange', '7'); t.same('metrics: what is not in use is sent as its day, as before', ['7', '2026-11-01', '2026-11-30', '2026-10-02'], [navs()[-1].get(k) for k in ('range', 'from', 'to', 'cfrom')])
        choose('#fRange', 'custom'); t.same('metrics: a press that comes straight from the box is not lost', [], p.lost('#fFrom'))
        t.same('metrics: in every theme the whole date is seen', [], p.cut(site, '#fFrom', '#fTo', '#fCmpFrom', '#fCmpTo')); t.same('metrics: the same beside its comparison', [], p.lost('#fCmpFrom')); t.same('metrics: no error in the page', [], p.errs())
    finally: p.close()
    return t
def health_page(site):
    s = rd(os.path.join(site.app, 'health.php')); sh = rd(os.path.join(site.app, 'analytics_shared.php'))
    pop = cut(s, "$pnbToday = date('Y-m-d'); ?>", '<script src="js/penumbra_daybox.js'); js = cut(s, '    var pop = document.getElementById(\'pnbRangePop\');\n    if (!pop) return;', '/* OUTAGE EXPORT MENU').rstrip()
    assert js.endswith('})();')
    stubs = "<?php function pnb_h($s) { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); } function penumbra_health_window_presets() { return array('7d' => array(7, '7 days', 'Last 7 days'), '30d' => array(30, '30 days', 'Last 30 days')); } function penumbra_quick_ranges() { return array('Last month' => array('2026-11-01', '2026-11-30')); } "
    btn = lambda frm, to, rng: '<h2 style="margin:60px">Failures <button type="button" class="pnb-range" id="trig%s" data-card="Failures" data-range-key="fail" data-range="%s" data-default="7d" data-from="%s" data-to="%s">window</button></h2>' % (rng[:2], rng, frm, to)
    return php(site, stubs + pop.replace('<div class="pnb-range-pop"', '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>health</title>' + ERRS.replace('\\', '\\\\') + '<link rel="stylesheet" href="css/main.css"></head><body class="pnb-adm">' + btn('', '', '7d') + btn('2026-11-01', '2026-11-30', '2026-11-01..2026-11-30') + '<div class="pnb-range-pop"', 1)
        + '<script src="js/penumbra_daybox.js"></script><script>window.TOKENS = []; window.pnbHubRefresh = function () { TOKENS.push(new URLSearchParams(location.search).get("fail")); return { then: function () { } }; };\n(function () {\n' + js + '</script><button id="after">after</button></body></html>')
def health(site, which):
    t = Tally('health' + ('' if which == 'edge' else ', ' + which)); site.pages['health.php'] = health_page(site); p = Page(which, site.url + 'health.php', 1000, 800)
    tok = lambda: p.ev('TOKENS')
    try:
        p.click('#trig7d'); p.fill('#pnbRangeFrom', '1/15/2026'); p.fill('#pnbRangeTo', '3/4/2026', leave='Enter'); t.same('health: the days that were typed are the window', [['2026-01-15..2026-03-04'], True], [tok(), p.js("return document.getElementById('pnbRangePop').hidden;")])
        p.click('#trig7d'); p.fill('#pnbRangeFrom', '1/15'); t.same('health: what is no date is said beside Apply', '“From”: “1/15” is not a date from 1900 to 2100. Type month/day/year, such as 1/15/2027, or clear the box.', p.text('#pnbRangeErr'))
        p.fill('#pnbRangeTo', '3/4/2026', leave=None); p.click('#pnbRangeApply'); t.same('health: ...and is not applied', [1, 'pnbRangeFrom', False], [len(tok()), p.focus(), p.js("return document.getElementById('pnbRangePop').hidden;")])
        p.type('3/9/2026'); t.same('health: typing takes the words away', '', p.text('#pnbRangeErr')); p.key('Enter'); t.same('health: the earlier day comes first', '2026-03-04..2026-03-09', tok()[-1])
        p.click('#trig20'); t.same('health: opened on its own days, the first selected', ['pnbRangeFrom', '11/01/2026', '11/30/2026'], [p.focus(), p.val('#pnbRangeFrom'), p.val('#pnbRangeTo')])
        p.type('11/5/2026'); p.key('Enter'); t.same('health: what is typed takes its place', '2026-11-05..2026-11-30', tok()[-1])
        p.click('#trig7d'); t.same('health: another card\'s are empty', ['', ''], [p.val('#pnbRangeFrom'), p.val('#pnbRangeTo')]); p.click('#pnbRangeApply'); t.same('health: both are needed', ['Pick both dates.', 'pnbRangeFrom'], [p.text('#pnbRangeErr'), p.focus()])
        far = datetime.date.today().year + 3; p.type('1/5/%d' % far); p.key('Tab'); p.fill('#pnbRangeTo', '1/9/%d' % far, leave='Enter'); t.same('health: a window to come', 'That range has not begun yet.', p.text('#pnbRangeErr'))
        had = p.pick('#pnbRangeFrom', '2026-02-03'); t.same('health: the calendar goes no further than today', datetime.date.today().isoformat(), had['max'])
        p.pick('#pnbRangeTo', '2026-02-10'); t.same('health: a day picked waits for Apply', 3, len(tok())); p.click('#pnbRangeApply'); t.same('health: then it is applied', '2026-02-03..2026-02-10', tok()[-1])
        p.click('#trig7d'); p.key('Escape'); t.same('health: Escape closes it', True, p.js("return document.getElementById('pnbRangePop').hidden;"))
        p.click('#trig7d'); t.same('health: in every theme the whole date is seen', [], p.cut(site, '#pnbRangeFrom', '#pnbRangeTo')); t.same('health: a press that comes straight from the box is not lost', [], p.lost('#pnbRangeFrom')); t.same('health: no error in the page', [], p.errs())
    finally: p.close()
    return t
PARTS = {'metrics': metrics, 'health': health}
def run(site, which='edge', only=None):
    import concurrent.futures as cf
    with cf.ThreadPoolExecutor(2) as ex: return list(ex.map(lambda k: PARTS[k](site, which), [k for k in PARTS if not only or k in only]))
if __name__ == '__main__': main(run)
