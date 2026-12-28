"""penumbra_tests/groupcap - a big group shows its first rows, as many as the Rows setting says.

Guards js/penumbra_groupcap.js + css/penumbra_groupcap.css (groupcap, 2026-11-29)
and the four hooks that call it (main.js renderLeafGroup / view link / row
reference, js/penumbra_find.js showHit, index.php's load block, the two lists of
the app's own URL parameters).

    py -3 -I test_groupcap.py [--app=<dir>] [--no-mutants] [--control]

--app: a stage dir holding the candidate files (default: the live app; a file the
stage lacks is read from live). JS side: headless Edge --dump-dom on a file://
harness under %TEMP%\\pnb_groupcap_* (no spaces in any path) that builds a
grouped view the way main.js does (wrappers, boxes, tables), loads the module and
its stylesheet, drives it and prints a RESULT object. The page has the table's Rows list
(#rowsPerPageSelector, 500 picked unless ?rows= says otherwise), the grouped toolbar
(#groupActionsContainer) and the pager's View Option, as index.php does. A control page proves the
dump capture works before anything is judged.

TARGETED MUTANTS of the module are each run and must each be caught (every anchor
must hit exactly once). There is no OLD-build arm: before groupcap the files did
not exist. --control adds one false assertion (must FAIL).

EXPECTED TAIL: "PASS 157   FAIL 0" (fewer passes is a failure too; about 3 minutes,
nearly all of it Edge start-ups).
"""
import json, os, re, shutil, subprocess, sys, tempfile, time
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # (2026-12-25, faultfix) helps the browser on a busy PC, ends it and deletes its folder (_lib\README.md)

LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
APP = LIVE
for a in sys.argv[1:]:
    if a.startswith('--app='):
        APP = a[6:]
NO_MUT = '--no-mutants' in sys.argv
CONTROL = '--control' in sys.argv
OWN = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_groupcap_'))
WORK = os.path.join(OWN, 'w')   # new for each run; the browser's profile is in it

PASS = 0
FAIL = 0
FAILED = []


def ok(cond, label, quiet=False):
    global PASS, FAIL
    if cond:
        PASS += 1
    else:
        FAIL += 1
        FAILED.append(label)
        if not quiet:
            print('    FAIL  ' + label)


def pick(rel):
    for base in (APP, LIVE):
        p = os.path.join(base, rel)
        if os.path.isfile(p):
            return p
    sys.stderr.write('FATAL: cannot find %s under %s or %s\n' % (rel, APP, LIVE))
    sys.exit(2)


def read(p):
    with open(p, encoding='utf-8', newline='') as f:
        return f.read()


def edge_dump(html_path, query=''):
    """Dump the DOM of a file:// page (as penumbra_tests/railfade: Edge's launcher exits at
    once, so PowerShell Start-Process redirects the browser's output to a FILE)."""
    url = 'file:///' + html_path.replace('\\', '/') + query
    out = os.path.join(os.path.dirname(html_path), 'dom.txt')
    err = os.path.join(os.path.dirname(html_path), 'edge.err')
    prof = os.path.join(os.path.dirname(html_path), 'prof')
    try:
        os.remove(out)
    except OSError:
        pass
    args = ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check',
            '--disable-sync', '--disable-extensions', '--allow-file-access-from-files', '--hide-scrollbars',
            '--window-size=1200,800', '--virtual-time-budget=8000',
            '--user-data-dir=' + prof, '--dump-dom', url]
    cmd = ("Start-Process -FilePath '" + EDGE + "' -Wait -NoNewWindow -RedirectStandardOutput " + out +
           " -RedirectStandardError " + err + " -ArgumentList '" + "','".join(args) + "'")
    subprocess.run(['powershell', '-NoProfile', '-NonInteractive', '-Command', cmd], cwd=r'C:\Temp')
    last, stable = -1, 0
    for _ in range(150):
        size = os.path.getsize(out) if os.path.isfile(out) else 0
        if size > 0 and size == last:
            stable += 1
            if stable >= 2:
                break
        else:
            stable = 0
        last = size
        time.sleep(0.2)
    return read(out) if os.path.isfile(out) else ''


HARNESS = r"""<!doctype html>
<html><head><meta charset="utf-8">
<link rel="stylesheet" href="penumbra_groupcap.css">
<style>
  html, body { margin: 0; padding: 0; font: 12px/16px Arial, sans-serif; }
  .group-content { height: 200px; overflow: auto; }
  table { border-collapse: collapse; table-layout: fixed; width: 100%; }
  td, th { height: 16px; padding: 0 4px; white-space: nowrap; overflow: hidden; text-align: left; }
  tr.search-hidden { display: none; }
  #wide > .group-content > table { min-width: 3000px; }
</style>
<script src="jquery.js"></script>
</head>
<body>
<input id="tableSearch" value="">
<select id="rowsPerPageSelector"><option value="10">10</option><option value="25">25</option><option value="50">50</option><option value="100">100</option><option value="200">200</option><option value="500" selected>500</option><option value="all">All</option><option value="none">None</option></select>
<input type="checkbox" id="viewOptionPagination" checked>
<div id="groupActionsContainer"><a href="#" id="expandAllGroups">Expand All</a></div>
<div id="groupedResultsContainer"></div>
<pre id="out">PENDING</pre>
<script>
var errs = [];
window.onerror = function (m) { errs.push(String(m)); };
var changed = [];
document.addEventListener('penumbra:groupCapChanged', function (e) { changed.push(e.detail.path + ':' + e.detail.shown); });
var root = document.getElementById('groupedResultsContainer');
var realRows = document.getElementById('rowsPerPageSelector'), rowsChanges = 0;
(function () {
    var q = /[?&]rows=([^&#]*)/.exec(location.search), ns = /[?&]nosel=1/.test(location.search);
    if (q) { realRows.value = q[1]; }
    if (ns) { realRows.parentNode.removeChild(realRows); }
    window.jQuery(realRows).on('change', function () { rowsChanges++; });   // main.js's own handler stands here
})();
function setRows(v, announce) { realRows.value = v; if (announce) { window.jQuery(realRows).trigger('change'); } }
function mir() { return document.getElementById('pnbGcapRows'); }
function mirSel() { return document.getElementById('pnbGcapRowsSel'); }
// A leaf group as main.js renderLeafGroup builds it. prep: call the build-time hook before it goes into the page.
function mk(path, n, opts) {
    opts = opts || {};
    var w = document.createElement('div');
    w.className = 'group-wrapper group-leaf open';
    w.setAttribute('data-group-key', path);
    w.setAttribute('data-group-path', path);
    if (opts.id) { w.id = opts.id; }
    var h = document.createElement('div'); h.className = 'group-header'; h.textContent = path;
    var c = document.createElement('div'); c.className = 'group-content';
    var html = ['<table><thead><tr><th>#</th><th>V</th></tr></thead><tbody>'];
    for (var i = 0; i < n; i++) { html.push('<tr data-row-index="' + i + '"><td>' + (i + 1) + '</td><td>v' + i + '</td></tr>'); }
    html.push('</tbody></table>');
    c.innerHTML = html.join('');
    if (opts.prep && window.Penumbra && window.Penumbra.groupCap && window.Penumbra.groupCap.prep) { opts.prepRet = window.Penumbra.groupCap.prep(c, path, n); }
    w.appendChild(h); w.appendChild(c);
    (opts.into || root).appendChild(w);
    return w;
}
function box(w) { return w.querySelector(':scope > .group-content'); }
function rowsOf(w) { return box(w).querySelector('table > tbody').rows; }
function drawn(w) { var r = rowsOf(w), n = 0; for (var i = 0; i < r.length; i++) { if (r[i].getClientRects().length) { n++; } } return n; }
function firstDrawn(w) { var r = rowsOf(w); for (var i = 0; i < r.length; i++) { if (r[i].getClientRects().length) { return r[i].getAttribute('data-row-index'); } } return null; }
function attr(w) { return box(w).getAttribute('data-pnb-gcap'); }
function bar(w) { return box(w).querySelector(':scope > .pnb-gcap-bar'); }
function txt(w) { var b = bar(w); return b ? b.querySelector('.pnb-gcap-txt').textContent : null; }
function btn(w, k) { var b = bar(w); return b ? b.querySelector('.pnb-gcap-' + k) : null; }
function btnTxt(w, k) { var b = btn(w, k); return (b && !b.hidden) ? b.textContent : null; }
function snap(w) { return { attr: attr(w), drawn: drawn(w), all: rowsOf(w).length, txt: txt(w), more: btnTxt(w, 'more'), allb: btnTxt(w, 'all'), barAfterTable: !!(bar(w) && bar(w).previousElementSibling && bar(w).previousElementSibling.tagName === 'TABLE') }; }
function fire(name) { window.jQuery(document).trigger('penumbra:' + name); }
function setSearch(v) { document.getElementById('tableSearch').value = v; }
</script>
<script src="penumbra_groupcap.js"></script>
<script>
(function () {
    var R = { errs: errs }, G = window.Penumbra && window.Penumbra.groupCap;
    function done() { R.errs = errs; document.getElementById('out').textContent = 'RESULT ' + JSON.stringify(R) + 'END'; }
    try {
        R.api = !!G;
        var st0 = G ? G.state() : {};
        R.on = st0.on; R.supported = st0.supported; R.step = st0.step; R.fixed = st0.fixed;
        var STEP = (typeof st0.step === 'number') ? st0.step : 500;
        // the groups: built before the module hears of them, then the render event
        var gBig = mk('Big', 1500), gSmall = mk('Small', 100), gSlack = mk('Slack', Math.floor(STEP * 1.2)), gOver = mk('Over', Math.floor(STEP * 1.2) + 1), gHuge = mk('Huge', 2600), gWide = mk('Wide', 1500, { id: 'wide' }), gAll = mk('AllG', 1700);
        fire('groupedRendered');
        R.big = snap(gBig); R.small = snap(gSmall); R.slack = snap(gSlack); R.over = snap(gOver);
        var se = document.getElementById('pnbGroupCapCss');
        R.rule = se ? se.textContent : '';
        R.state = G ? G.state().groups.map(function (g) { return g.path + ':' + g.shown + '/' + g.of; }).join(',') : '';
        R.mir0 = mir() ? { inToolbar: mir().parentNode.id === 'groupActionsContainer', hidden: mir().hidden, value: mirSel().value, label: mir().querySelector('label').textContent } : null;
        if (!R.on) { R.offBars = document.querySelectorAll('.pnb-gcap-bar').length; R.offAttrs = document.querySelectorAll('[data-pnb-gcap]').length; done(); return; }

        // Show more keeps the reader's place; the last step offers only "Show all"
        box(gBig).scrollTop = 3000;
        btn(gBig, 'more').click();
        R.more1 = snap(gBig); R.more1Top = box(gBig).scrollTop;
        btn(gBig, 'all').click();
        R.all = snap(gBig);
        R.changed = changed.slice();
        btn(gAll, 'all').click();   // from the first step: more than one step short of all
        R.all2 = snap(gAll);

        // a search marks rows in place: the cap counts the rows it keeps
        setSearch('x');
        var hr = rowsOf(gHuge), i;
        for (i = 0; i < hr.length; i++) { if (i % 2) { hr[i].classList.add('search-hidden'); } }   // 1300 kept
        fire('groupedSearched');
        R.srch = snap(gHuge);
        var hid = 0; for (i = 0; i < hr.length; i++) { if (hr[i].getClientRects().length && hr[i].classList.contains('search-hidden')) { hid++; } }
        R.srchHiddenDrawn = hid;
        R.srchLastDrawn = (function () { var last = null; for (var k = 0; k < hr.length; k++) { if (hr[k].getClientRects().length) { last = k; } } return last; })();
        for (i = 0; i < hr.length; i++) { if (i >= 2 * (STEP + 50)) { hr[i].classList.add('search-hidden'); } }   // STEP + 50 kept: inside the slack
        fire('groupedSearched');
        R.srchSlack = snap(gHuge);
        for (i = 0; i < hr.length; i++) { hr[i].classList.remove('search-hidden'); }
        setSearch('');
        fire('groupedSearched');
        R.srchCleared = snap(gHuge);

        // what a group was raised to is kept by its path across a rebuild, until the search text changes
        btn(gOver, 'all') && btn(gHuge, 'more').click();
        R.raised = attr(gHuge);
        gHuge.parentNode.removeChild(gHuge);
        gHuge = mk('Huge', 2600, { prep: true });
        R.rebuiltPrepAttr = attr(gHuge);
        R.rebuiltPrepBar = !!bar(gHuge);          // the bar comes with the render event, not the build
        fire('groupedRendered');
        R.rebuilt = snap(gHuge);
        setSearch('y');
        fire('groupedSearched');
        R.afterNewSearch = attr(gHuge);
        setSearch('');
        fire('groupedSearched');

        // reveal: the cap rises to the step that holds the row
        hr = rowsOf(gHuge);
        R.cappedFar = G.capped(hr[1234]); R.cappedNear = G.capped(hr[10]);
        R.revealNear = G.reveal(hr[10]); R.attrAfterNear = attr(gHuge);
        R.revealFar = G.reveal(hr[1234]); R.attrAfterFar = attr(gHuge);
        R.farDrawn = hr[1234].getClientRects().length > 0; R.cappedFarAfter = G.capped(hr[1234]); R.cappedBeyond = G.capped(hr[2000]);
        R.revealSmall = G.reveal(rowsOf(gSmall)[5]);
        R.revealLast = G.reveal(hr[2599]); R.attrAfterLast = attr(gHuge); R.barAfterLast = !!bar(gHuge);

        // a sort reorders the rows in place: the first rows of the NEW order are the ones drawn
        var tb = box(gOver).querySelector('tbody'), arr = Array.prototype.slice.call(tb.rows).reverse();
        for (i = 0; i < arr.length; i++) { tb.appendChild(arr[i]); }
        R.sortFirst = firstDrawn(gOver); R.sortDrawn = drawn(gOver); R.overRows = tb.rows.length;

        // the build-time hook
        var d1 = document.createElement('div'); R.prepBig = G.prep(d1, 'P1', Math.floor(STEP * 1.2) + 1); R.prepBigAttr = d1.getAttribute('data-pnb-gcap');
        var d2 = document.createElement('div'); R.prepSlack = G.prep(d2, 'P2', Math.floor(STEP * 1.2)); R.prepSlackAttr = d2.getAttribute('data-pnb-gcap');

        // a box that is not a leaf's: a stale cap is taken off
        var gStale = mk('Stale', 5); gStale.classList.remove('group-leaf'); box(gStale).setAttribute('data-pnb-gcap', '500');
        G.sync();
        R.staleAttr = attr(gStale);

        // a wide table scrolled sideways: the bar's text follows
        var wb = box(gWide);
        wb.scrollLeft = 120;
        wb.dispatchEvent(new Event('scroll'));
        var inn = bar(gWide).querySelector('.pnb-gcap-in');
        R.slide = inn.style.transform; R.slideLeft = wb.scrollLeft;
        wb.scrollLeft = 0; wb.dispatchEvent(new Event('scroll'));
        R.slideBack = inn.style.transform;

        // the stylesheet
        var bcs = getComputedStyle(bar(gWide));
        R.cssSticky = bcs.position; R.cssBottom = bcs.bottom;
        document.body.classList.add('pnb-gl-on'); gWide.classList.add('pnb-gl-merge');
        R.cssMerge = getComputedStyle(bar(gWide)).position;
        document.body.classList.remove('pnb-gl-on'); gWide.classList.remove('pnb-gl-merge');

        // the cap follows the Rows setting
        btn(gWide, 'more').click();                       // raised to 1,000 under Rows = 500
        R.rowsRaised = attr(gWide);
        setRows('200', true);                             // announced, as a pick on the pager is
        R.rows200 = snap(gWide); R.rows200Mir = mirSel().value; R.rows200Step = G.state().step;
        R.rows200Small = attr(gSmall); R.rows200Slack = attr(gStale);
        setRows('25', true);
        R.rows25 = snap(gWide); R.rows25Mir = mirSel().value; R.rows25Small = attr(gSmall);
        var g120 = mk('G120', 120), g121 = mk('G121', 121); G.sync();
        R.rows25Slack = attr(g120); R.rows25Over = attr(g121);
        setRows('all', true);
        R.rowsAllAttrs = document.querySelectorAll('[data-pnb-gcap]').length; R.rowsAllBars = document.querySelectorAll('.pnb-gcap-bar').length;
        R.rowsAllMir = mirSel().value; R.rowsAllStep = G.state().step; R.rowsAllDrawn = drawn(gWide);
        R.rowsAllPrep = G.prep(document.createElement('div'), 'PA', 9000);
        setRows('none', true);
        R.rowsNone = attr(gWide); R.rowsNoneMir = mirSel().value;
        setRows('500', false);                            // set without an event (main.js does): the next read sees it
        G.sync();
        R.rowsQuiet = attr(gWide);
        // the toolbar list writes the same setting and announces it
        var before = rowsChanges;
        mirSel().value = '200'; mirSel().dispatchEvent(new Event('change', { bubbles: true }));
        R.mirPickReal = realRows.value; R.mirPickAnnounced = rowsChanges - before; R.mirPickAttr = attr(gWide); R.mirPickTxt = txt(gWide);
        // hidden where the report's View Options hide the pager
        var vo = document.getElementById('viewOptionPagination');
        vo.checked = false; window.jQuery(vo).trigger('change');
        R.mirVoHidden = mir().hidden; R.mirVoStillCapped = attr(gWide);
        vo.checked = true; window.jQuery(vo).trigger('change');
        R.mirVoShown = mir().hidden;
        setRows('500', true);
        R.rowsBack = attr(gWide);

        // (2026-12-08, linkfix3) a snapshot comparison is capped like any other view. What a reader raised there is forgotten when it closes: the
        // groups of the next comparison have the same names
        function compare() {
            var cls = document.body.classList, g1, wait = function (f) { setTimeout(function () { try { f(); } catch (e3) { errs.push('compare: ' + e3.message); done(); } }, 60); };
            cls.add('snapshot-comparison-active');
            g1 = mk('Unchanged Rows', 1500, { prep: true });
            wait(function () {
                fire('groupedRendered');
                R.cmp = snap(g1); R.cmpMir = mir().hidden;
                btn(g1, 'all').click();
                R.cmpAll = snap(g1);
                g1.parentNode.removeChild(g1);
                g1 = mk('Unchanged Rows', 1500, { prep: true });   // the same comparison drawn again
                R.cmpAgain = attr(g1);
                g1.parentNode.removeChild(g1);
                cls.remove('snapshot-comparison-active');
                wait(function () {
                    cls.add('snapshot-comparison-active');
                    g1 = mk('Unchanged Rows', 1500, { prep: true });
                    R.cmpNext = attr(g1);
                    done();
                });
            });
        }
        // the card view pages its own bands: no caps while it is on (a body class, seen by an observer)
        document.body.classList.add('pnb-cards-on');
        setTimeout(function () {
            try {
                R.cardsAttrs = document.querySelectorAll('[data-pnb-gcap]').length; R.cardsBars = document.querySelectorAll('.pnb-gcap-bar').length; R.cardsMir = mir().hidden;
                document.body.classList.remove('pnb-cards-on');
                setTimeout(function () {
                    try { R.cardsBack = attr(gWide); R.cardsBackBar = !!bar(gWide); R.cardsBackMir = mir().hidden; } catch (e2) { errs.push('late2: ' + e2.message); }
                    compare();
                }, 60);
            } catch (e1) { errs.push('late1: ' + e1.message); done(); }
        }, 60);
    } catch (e) { errs.push('harness: ' + e.message); done(); }
})();
</script>
</body></html>
"""


def run(js_src, css_src, query=''):
    if os.path.isdir(WORK):
        shutil.rmtree(WORK, ignore_errors=True)
    os.makedirs(WORK)
    with open(os.path.join(WORK, 'penumbra_groupcap.js'), 'w', encoding='utf-8', newline='') as f:
        f.write(js_src)
    with open(os.path.join(WORK, 'penumbra_groupcap.css'), 'w', encoding='utf-8', newline='') as f:
        f.write(css_src)
    shutil.copyfile(pick(r'js\jquery-3.7.1.min.js'), os.path.join(WORK, 'jquery.js'))
    h = os.path.join(WORK, 'harness.html')
    with open(h, 'w', encoding='utf-8', newline='') as f:
        f.write(HARNESS)
    dom = edge_dump(h, query)
    m = re.search(r'RESULT (\{.*\})END</pre>', dom, re.S)
    if not m:
        return None
    return json.loads(m.group(1).replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&amp;', '&'))


def checks(R):
    """Every check of the default page as (label, bool)."""
    if R is None:
        return [('harness produced a RESULT', False)]
    g = lambda k: R.get(k) or {}
    return [
        ('module exposes Penumbra.groupCap', R.get('api') is True),
        ('no page errors', R.get('errs') == []),
        ('on, supported, step 500', R.get('on') is True and R.get('supported') is True and R.get('step') == 500),
        ('big group: cap 500 on its box', g('big').get('attr') == '500'),
        ('big group: 500 rows drawn', g('big').get('drawn') == 500),
        ('big group: every row still in the page', g('big').get('all') == 1500),
        ('big group: bar text', g('big').get('txt') == 'Showing the first 500 of 1,500 rows'),
        ('big group: Show 500 more', g('big').get('more') == 'Show 500 more'),
        ('big group: Show all 1,500', g('big').get('allb') == 'Show all 1,500'),
        ('big group: bar right after its table', g('big').get('barAfterTable') is True),
        ('small group: no cap, no bar', g('small').get('attr') is None and g('small').get('txt') is None and g('small').get('drawn') == 100),
        ('600 rows (inside the slack): drawn whole', g('slack').get('attr') is None and g('slack').get('drawn') == 600 and g('slack').get('txt') is None),
        ('601 rows: capped', g('over').get('attr') == '500' and g('over').get('drawn') == 500),
        ('601 rows: the next step is all of them (no "more")', g('over').get('more') is None and g('over').get('allb') == 'Show all 601'),
        ('rule: one per cap, screen only', R.get('rule', '').startswith('@media screen {') and R.get('rule', '').count('display: none') == 1),
        ('rule: past the 500th row the search keeps', 'tr:nth-child(n+501 of :not(.search-hidden))' in R.get('rule', '')),
        ('state lists the capped groups', R.get('state') == 'Big:500/1500,Over:500/601,Huge:500/2600,Wide:500/1500,AllG:500/1700'),
        ('Show more: 1,000 drawn', g('more1').get('attr') == '1000' and g('more1').get('drawn') == 1000),
        ('Show more: text', g('more1').get('txt') == 'Showing the first 1,000 of 1,500 rows'),
        ('Show more: last step hides "more"', g('more1').get('more') is None and g('more1').get('allb') == 'Show all 1,500'),
        ("Show more: the reader's place kept", R.get('more1Top') == 3000),
        ('Show all: every row, no cap, no bar', g('all').get('attr') is None and g('all').get('drawn') == 1500 and g('all').get('txt') is None),
        ('Show all from the first step: every row', g('all2').get('attr') is None and g('all2').get('drawn') == 1700 and g('all2').get('txt') is None),
        ('each change announced (penumbra:groupCapChanged)', R.get('changed') == ['Big:1000', 'Big:null'] or R.get('changed') == ['Big:1000', 'Big:Infinity']),
        ('search: counts the rows it keeps', g('srch').get('txt') == 'Showing the first 500 of 1,300 rows'),
        ('search: 500 kept rows drawn', g('srch').get('drawn') == 500 and R.get('srchHiddenDrawn') == 0),
        ('search: the 500th kept row is the last drawn', R.get('srchLastDrawn') == 998),
        ('search: a result inside the slack is drawn whole', g('srchSlack').get('attr') is None and g('srchSlack').get('drawn') == 550),
        ('search cleared: capped again', g('srchCleared').get('attr') == '500' and g('srchCleared').get('txt') == 'Showing the first 500 of 2,600 rows'),
        ('raised to 1,000', R.get('raised') == '1000'),
        ('rebuild: the build hook puts the raised cap back', R.get('rebuiltPrepAttr') == '1000'),
        ('rebuild: no bar until the render event', R.get('rebuiltPrepBar') is False),
        ('rebuild: bar after the render event', g('rebuilt').get('attr') == '1000' and g('rebuilt').get('txt') == 'Showing the first 1,000 of 2,600 rows'),
        ('a new search text: back to 500', R.get('afterNewSearch') == '500'),
        ('capped(): a row past the cap / a row shown', R.get('cappedFar') is True and R.get('cappedNear') is False),
        ('reveal: a row already shown changes nothing', R.get('revealNear') is False and R.get('attrAfterNear') == '500'),
        ('reveal: the cap rises to the step that holds the row', R.get('revealFar') is True and R.get('attrAfterFar') == '1500'),
        ('reveal: the row is drawn', R.get('farDrawn') is True and R.get('cappedFarAfter') is False),
        ('reveal: rows past the new cap stay hidden', R.get('cappedBeyond') is True),
        ('reveal: a small group answers false', R.get('revealSmall') is False),
        ('reveal: the last row shows them all', R.get('revealLast') is True and R.get('attrAfterLast') is None and R.get('barAfterLast') is False),
        ('sort: the first rows of the new order are drawn', R.get('sortFirst') == '600' and R.get('sortDrawn') == 500 and R.get('overRows') == 601),
        ('prep: 601 rows capped at the build', R.get('prepBig') is True and R.get('prepBigAttr') == '500'),
        ('prep: 600 rows left alone', R.get('prepSlack') is False and R.get('prepSlackAttr') is None),
        ('a stale cap on a box that is no leaf is removed', R.get('staleAttr') is None),
        ('sideways scroll: the bar text follows', R.get('slideLeft') == 120 and R.get('slide') == 'translateX(120px)'),
        ('sideways scroll: back at the left edge', R.get('slideBack') == ''),
        ('CSS: bar pinned at the foot of the box', R.get('cssSticky') == 'sticky' and R.get('cssBottom') == '0px'),
        ('CSS: static inside a List merged branch', R.get('cssMerge') == 'static'),
        ('toolbar list: in the grouped toolbar, shown, at the cap in effect', R.get('mir0') == {'inToolbar': True, 'hidden': False, 'value': '500', 'label': 'Rows per group:'}),
        ('Rows 200: a raised group was at 1,000 first', R.get('rowsRaised') == '1000'),
        ('Rows 200: capped at 200', g('rows200').get('attr') == '200' and g('rows200').get('drawn') == 200 and R.get('rows200Step') == 200),
        ('Rows 200: the bar counts in 200s', g('rows200').get('txt') == 'Showing the first 200 of 1,500 rows' and g('rows200').get('more') == 'Show 200 more'),
        ('Rows 200: the toolbar list follows', R.get('rows200Mir') == '200'),
        ('Rows 200: a 100-row group stays whole', R.get('rows200Small') is None),
        ('Rows 25: never fewer than 100 in a group', g('rows25').get('attr') == '100' and g('rows25').get('drawn') == 100 and R.get('rows25Mir') == '100'),
        ('Rows 25: 120 rows whole, 121 capped', R.get('rows25Small') is None and R.get('rows25Slack') is None and R.get('rows25Over') == '100'),
        ('Rows All: no caps, no bars, every row drawn', R.get('rowsAllAttrs') == 0 and R.get('rowsAllBars') == 0 and R.get('rowsAllDrawn') == 1500),
        ('Rows All: the toolbar list and state say All; the build hook caps nothing', R.get('rowsAllMir') == 'all' and R.get('rowsAllStep') == 'all' and R.get('rowsAllPrep') is False),
        ('Rows None: counts as 200', R.get('rowsNone') == '200' and R.get('rowsNoneMir') == '200'),
        ('Rows set without an event: seen at the next read', R.get('rowsQuiet') == '500'),
        ('toolbar list pick: written to the Rows setting', R.get('mirPickReal') == '200'),
        ('toolbar list pick: announced once as a Rows change', R.get('mirPickAnnounced') == 1),
        ('toolbar list pick: the groups follow', R.get('mirPickAttr') == '200' and R.get('mirPickTxt') == 'Showing the first 200 of 1,500 rows'),
        ('pager hidden by View Options: no toolbar list, cap stands', R.get('mirVoHidden') is True and R.get('mirVoStillCapped') == '200'),
        ('pager shown again: the list is back', R.get('mirVoShown') is False),
        ('Rows 500 again: capped at 500', R.get('rowsBack') == '500'),
        ('card view on: no caps, no bars', R.get('cardsAttrs') == 0 and R.get('cardsBars') == 0),
        ('card view on: no toolbar list; back with the table', R.get('cardsMir') is True and R.get('cardsBackMir') is False),
        ('card view off: capped again', R.get('cardsBack') == '500' and R.get('cardsBackBar') is True),
        ('a snapshot comparison: capped at 500, with the bar and the toolbar list', g('cmp').get('attr') == '500' and g('cmp').get('drawn') == 500 and g('cmp').get('more') == 'Show 500 more' and R.get('cmpMir') is False),
        ('a snapshot comparison: Show all shows every row, also drawn again', g('cmpAll').get('drawn') == 1500 and R.get('cmpAgain') is None),
        ('the next comparison starts anew', R.get('cmpNext') == '500'),
    ]


# (label, file 'js'|'css', anchor, replacement, a check that must fail)
MUTANTS = [
    ('no-slack', 'js', "    var SLACK = 1.2;", "    var SLACK = 1.0;", '600 rows (inside the slack): drawn whole'),
    ('off-by-one', 'js', "tr:nth-child(n+' + (rules[i] + 1) + ' of", "tr:nth-child(n+' + rules[i] + ' of", 'big group: 500 rows drawn'),
    ('ignores-search', 'js', " of :not(.search-hidden)) { display: none; }'", ") { display: none; }'", 'search: the 500th kept row is the last drawn'),
    ('counts-hidden', 'js', "        for (var i = 0; i < rows.length; i++) { if (!rows[i].classList.contains('search-hidden')) { n++; } }\n        return n;",
     "        return rows.length;", 'search: counts the rows it keeps'),
    ('print-too', 'js', "'@media screen {\\n'", "'@media all {\\n'", 'rule: one per cap, screen only'),
    ('reveal-floor', 'js', "        raise(box, Math.ceil((at + 1) / STEP) * STEP);", "        raise(box, Math.max(STEP, Math.floor(at / STEP) * STEP));", 'reveal: the row is drawn'),
    ('reveal-always', 'js', "        if (at < now) { return false; }\n", "", 'reveal: a row already shown changes nothing'),
    ('caps-never-reset', 'js', "        if (capsFor !== q || capsStep !== STEP) { caps.clear(); capsFor = q; capsStep = STEP; }",
     "        if (capsStep !== STEP) { caps.clear(); capsFor = q; capsStep = STEP; }", 'a new search text: back to 500'),
    ('caps-outlive-rows', 'js', "        if (capsFor !== q || capsStep !== STEP) { caps.clear(); capsFor = q; capsStep = STEP; }",
     "        if (capsFor !== q) { caps.clear(); capsFor = q; capsStep = STEP; }", 'Rows 200: capped at 200'),
    ('no-floor', 'js', "        return (n > 0) ? Math.max(FLOOR, n) : DEFAULT;", "        return (n > 0) ? n : DEFAULT;", 'Rows 25: never fewer than 100 in a group'),
    ('all-is-default', 'js', "        if (v === 'all') { return Infinity; }\n", "", 'Rows All: no caps, no bars, every row drawn'),
    ('none-is-floor', 'js', "        return (n > 0) ? Math.max(FLOOR, n) : DEFAULT;", "        return (n > 0) ? Math.max(FLOOR, n) : FLOOR;", 'Rows None: counts as 200'),
    ('rows-unheard', 'js', "        $(document).on('change.pnbgcap', '#rowsPerPageSelector, #viewOptionPagination', function () { if (this.id === 'rowsPerPageSelector') { cmpStep = 0; } sync(); });   // (Quick actions sets Rows in a comparison too)\n", "", 'Rows 200: capped at 200'),
    ('stale-step', 'js', "    function fresh() {\n        STEP = stepWanted();", "    function fresh() {\n        if (capsStep === null) { STEP = stepWanted(); }", 'Rows set without an event: seen at the next read'),
    ('pick-not-written', 'js', "        real.value = v;\n", "", 'toolbar list pick: written to the Rows setting'),
    ('pick-not-announced', 'js', "        if (window.jQuery) { window.jQuery(real).trigger('change'); } else { real.dispatchEvent(new Event('change', { bubbles: true })); }\n", "",
     'toolbar list pick: announced once as a Rows change'),
    ('list-ignores-viewoption', 'js', "        var hide = skipView() || !!(vo && !vo.checked) || !!(hm && typeof hm.pagerClosed === 'function' && hm.pagerClosed());", "        var hide = skipView();", 'pager hidden by View Options: no toolbar list, cap stands'),
    ('list-on-cards', 'js', "        var hide = skipView() || !!(vo && !vo.checked) || !!(hm && typeof hm.pagerClosed === 'function' && hm.pagerClosed());", "        var hide = !!(vo && !vo.checked) || !!(hm && typeof hm.pagerClosed === 'function' && hm.pagerClosed());", 'card view on: no toolbar list; back with the table'),
    ('caps-forgotten', 'js', "        caps.set(pathOf(w), want);\n", "", 'rebuild: the build hook puts the raised cap back'),
    ('all-is-more', 'js', "        raise(box, all ? Infinity : now + STEP);", "        raise(box, now + STEP);", 'Show all from the first step: every row'),
    ('scroll-lost', 'js', "        if (box.scrollTop !== top) { box.scrollTop = top; }", "        box.scrollTop = 0;", "Show more: the reader's place kept"),
    ('cards-capped', 'js', "    function skipView() { return document.body.classList.contains('pnb-cards-on'); }", "    function skipView() { return false; }", 'card view on: no caps, no bars'),
    ('comparison-whole', 'js', "    function skipView() { return document.body.classList.contains('pnb-cards-on'); }", "    function skipView() { return document.body.classList.contains('pnb-cards-on') || comparing(); }",
     'a snapshot comparison: capped at 500, with the bar and the toolbar list'),
    ('comparison-remembered', 'js', "            if (c !== cmp) { cmpStep = 0; ['New Rows', 'Removed Rows', 'Modified Rows', 'Unchanged Rows'].forEach(function (k) { caps['delete'](k); }); }\n", "", 'the next comparison starts anew'),
    ('prep-no-slack', 'js', "        if (!(n > STEP * SLACK) || skipView()) { return false; }", "        if (!(n > STEP) || skipView()) { return false; }", 'prep: 600 rows left alone'),
    ('stale-kept', 'js', "            if (!sw || !sw.classList.contains('group-leaf')) { clearBox(stale[j]); }", "", 'a stale cap on a box that is no leaf is removed'),
    ('no-slide', 'js', "        if (inn.style.transform !== t) { inn.style.transform = t; }", "", 'sideways scroll: the bar text follows'),
    ('more-on-last-step', 'js', "        if (kept - shown <= STEP) { bm.hidden = true; }", "", 'Show more: last step hides "more"'),
    ('not-announced', 'js', "        try { document.dispatchEvent(new CustomEvent('penumbra:groupCapChanged', { detail: { path: pathOf(w), shown: want } })); } catch (e) { }\n", "",
     'each change announced (penumbra:groupCapChanged)'),
    ('not-sticky', 'css', "    position: sticky;\n    bottom: 0;\n", "", 'CSS: bar pinned at the foot of the box'),
    ('merge-sticky', 'css', "body.pnb-gl-on #groupedResultsContainer .pnb-gl-merge .group-content > .pnb-gcap-bar { position: static; }", "", 'CSS: static inside a List merged branch'),
]


def source_checks():
    """The hooks in the files around the module (text checks on the staged or live files)."""
    main = open(pick(r'js\main.js'), 'rb').read()
    find = read(pick(r'js\penumbra_find.js'))
    tiles = read(pick(r'js\penumbra_tiles.js'))
    index = read(pick('index.php'))
    css = read(pick(r'css\penumbra_groupcap.css'))
    out = []
    out.append(('main.js: renderLeafGroup calls prep before the group is in the page',
                main.count(b"_pnbGcapB.prep($groupContent[0], pathKey, rows.length)") == 1
                and main.find(b"_pnbGcapB.prep($groupContent[0], pathKey, rows.length)") < main.find(b"            $parentEl.append($groupWrapper);\r\n\r\n        }")))
    out.append(('main.js: a view link reveals its kept row (both layouts)', main.count(b"_pnbViewLinkCapReveal(tr);") == 2 and main.count(b"function _pnbViewLinkCapReveal(tr) {") == 1))
    out.append(('main.js: a row reference reveals its row', main.count(b"_gcR.reveal($target[0])") == 1))
    out.append(('main.js: groupcap is one of the app\'s own URL parameters', main.count(b"kiosk: 1, groupcap: 1,") == 1))
    out.append(('penumbra_tiles.js: the same list', tiles.count("kiosk: 1, groupcap: 1,") == 1))
    out.append(('penumbra_find.js: a step to a match reveals its row', find.count("gcap.reveal(hit.tr)") == 1))
    out.append(('penumbra_find.js: a match past the rows shown says so', find.count("the rows shown: Enter shows it") == 2 and find.count("function pastCap(hit) {") == 1))
    out.append(('index.php: loads both files behind the .off switch',
                index.count("js/penumbra_groupcap.off") >= 2 and index.count('<script defer src="js/penumbra_groupcap.js?v=') == 1
                and index.count('href="css/penumbra_groupcap.css?v=') == 1))
    out.append(('index.php: after the List layout (its measure reads the capped table)',
                0 < index.find('js/penumbra_grouplist.js?v=') < index.find('js/penumbra_groupcap.js?v=')))
    out.append(('CSS: the toolbar list hides with [hidden] and in print', css.count('#groupActionsContainer > .pnb-gcap-rows[hidden] { display: none !important; }') == 1
                and css.count('#groupActionsContainer > .pnb-gcap-rows { display: none !important; }') == 1))
    out.append(('CSS: the bar is not printed', re.search(r'@media print \{\s*#groupedResultsContainer \.pnb-gcap-bar \{ display: none !important; \}', css) is not None))
    return out


def main():
    js_src = read(pick(r'js\penumbra_groupcap.js'))
    css_src = read(pick(r'css\penumbra_groupcap.css'))
    print('groupcap suite (' + APP + ')')
    os.makedirs(WORK, exist_ok=True)
    ctl = os.path.join(WORK, 'control.html')
    with open(ctl, 'w', encoding='utf-8') as f:
        f.write('<!doctype html><html><body><pre id="out">CTRL_OK</pre></body></html>')
    if 'CTRL_OK' not in edge_dump(ctl):
        sys.stderr.write('FATAL: headless Edge --dump-dom returned nothing for the control page (capture broken, not the code under test)\n')
        sys.exit(2)

    R = run(js_src, css_src)
    for label, good in checks(R):
        ok(good, label)
    if R is not None and R.get('errs'):
        print('    page errors: ' + '; '.join(R.get('errs')))

    # &groupcap=off: every group whole
    Roff = run(js_src, css_src, '?groupcap=off')
    ok(Roff is not None and Roff.get('api') is True and Roff.get('on') is False, '&groupcap=off: off')
    ok(Roff is not None and Roff.get('offBars') == 0 and Roff.get('offAttrs') == 0 and (Roff.get('big') or {}).get('drawn') == 1500, '&groupcap=off: every row drawn, no bar')
    # &groupcap=200: the cap for one page
    R200 = run(js_src, css_src, '?id=x&groupcap=200')
    ok(R200 is not None and R200.get('step') == 200 and (R200.get('big') or {}).get('attr') == '200' and (R200.get('big') or {}).get('drawn') == 200, '&groupcap=200: 200 rows')
    ok(R200 is not None and (R200.get('big') or {}).get('more') == 'Show 200 more' and (R200.get('small') or {}).get('attr') is None, '&groupcap=200: its own step; 100 rows whole')
    ok(R200 is not None and (R200.get('slack') or {}).get('attr') is None and (R200.get('over') or {}).get('attr') == '200', '&groupcap=200: 240 rows whole, 241 capped')
    ok(R200 is not None and R200.get('fixed') is True and R200.get('mir0') is None, '&groupcap=200: no toolbar list')
    # the Rows setting at load
    Rr = run(js_src, css_src, '?rows=200')
    ok(Rr is not None and Rr.get('step') == 200 and (Rr.get('big') or {}).get('attr') == '200' and (Rr.get('mir0') or {}).get('value') == '200', 'Rows 200 at load: 200 from the first render')
    Ra = run(js_src, css_src, '?rows=all')
    ok(Ra is not None and Ra.get('step') == 'all' and (Ra.get('big') or {}).get('attr') is None and (Ra.get('big') or {}).get('drawn') == 1500 and (Ra.get('mir0') or {}).get('value') == 'all', 'Rows All at load: every row')
    Rn = run(js_src, css_src, '?nosel=1')
    ok(Rn is not None and Rn.get('step') == 200 and (Rn.get('big') or {}).get('attr') == '200' and Rn.get('mir0') is None, 'no Rows setting on the page: 200, no toolbar list')
    Rf = run(js_src, css_src, '?rows=200&groupcap=300')
    ok(Rf is not None and Rf.get('step') == 300 and (Rf.get('big') or {}).get('attr') == '300', '&groupcap=300 beats Rows')
    # out of range: ignored
    Rbad = run(js_src, css_src, '?groupcap=7')
    ok(Rbad is not None and Rbad.get('step') == 500 and Rbad.get('on') is True, '&groupcap=7: out of range, 500 stands')

    for label, good in source_checks():
        ok(good, label)

    if not NO_MUT:
        print('mutants')
        for label, which, anchor, repl, must in MUTANTS:
            src = js_src if which == 'js' else css_src
            hits = src.count(anchor)
            ok(hits == 1, 'mutant %s: anchor hits exactly once (hits=%d)' % (label, hits))
            if hits != 1:
                continue
            mut = src.replace(anchor, repl)
            Rm = run(mut if which == 'js' else js_src, mut if which == 'css' else css_src)
            failed = [l for l, good in checks(Rm) if not good]
            ok(must in failed, 'mutant %s: caught by "%s" (failed: %s)' % (label, must, ', '.join(failed) or 'NOTHING'))

    if CONTROL:
        ok(False, 'CONTROL: deliberately false (must FAIL)')
    pnbserve.end(OWN)
    print('PASS %d   FAIL %d' % (PASS, FAIL))
    if FAILED:
        print('failed: ' + ', '.join(FAILED))
    sys.exit(1 if FAIL else 0)


if __name__ == '__main__':
    main()
