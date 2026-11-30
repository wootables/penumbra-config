# groupcap v2 (caprows): a group's cap follows the table's Rows setting (at least 100; All = every row),
# with a "Rows per group" list in the grouped toolbar. Builds candidates from the LIVE files.
# Usage: py -3 -I build.py   (writes out/..., prints sha256 of every source and result)
import hashlib, os, sys

LIVE = r'R:\inetpub\wwwroot\sponsor_migration\penumbra'
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')

def sha(b):
    return hashlib.sha256(b).hexdigest()[:16]

def rd(rel):
    with open(os.path.join(LIVE, rel), 'rb') as f:
        return f.read()

def wr(rel, b):
    p = os.path.join(OUT, rel)
    os.makedirs(os.path.dirname(p), exist_ok=True)
    with open(p, 'wb') as f:
        f.write(b)

def once(b, old, new, what, count=1):
    n = b.count(old)
    if n != count:
        sys.exit('ANCHOR %s: found %d, wanted %d' % (what, n, count))
    return b.replace(old, new)

report = []

# ---- js/penumbra_groupcap.js (LF) --------------------------------------------
src = rd('js/penumbra_groupcap.js'); b = src
assert b.count(b'\r') == 0
for name in (b'FIXED', b'fresh()', b'pnbGcapRows', b'stepWanted'):
    assert b.count(name) == 0, name

b = once(b,
b""" * So a big group SHOWS its first 500 rows, and a bar at the foot of its box
 * says so and offers the rest: "Showing the first 500 of 6,223 rows.
 * Show 500 more / Show all 6,223".
""",
b""" * So a big group SHOWS its first rows, and a bar at the foot of its box says so
 * and offers the rest: "Showing the first 200 of 6,223 rows.
 * Show 200 more / Show all 6,223".
 *
 * HOW MANY (2026-11-29, caprows): the table's own Rows setting
 * (#rowsPerPageSelector - the reader's kept pick, else the report's, else 200),
 * so one setting says how much of a long list is drawn, flat or grouped. Never
 * fewer than 100 in a group (Rows = 10 would put a bar under every group of a
 * dozen rows); All shows every row, as it does on the table; None (the table
 * hidden) counts as 200. The pager is hidden while the view is grouped, so the
 * grouped toolbar gets a "Rows per group" list (#pnbGcapRows, beside Expand All /
 * Collapse All) that shows the cap in effect and writes the SAME setting; it
 * stays hidden where the report's View Options hide the pager.
""", 'doc how many')
b = once(b,
b""" * kept scroll row (main.js _pnbGroupCapReveal). The cap rises to the 500 that
 * holds the row.
""",
b""" * kept scroll row (main.js _pnbViewLinkCapReveal). The cap rises to the step
 * that holds the row.
""", 'doc reveal')
b = once(b,
b""" * What a group was raised to is kept by its path for the page's life, until
 * the search text changes.
""",
b""" * What a group was raised to is kept by its path for the page's life, until
 * the search text or the Rows setting changes.
""", 'doc kept')
b = once(b,
b""" * (index.php). &groupcap=off does the same for one page; &groupcap=200 sets
 * the cap for one page (50 to 5000).
""",
b""" * (index.php). &groupcap=off does the same for one page; &groupcap=300 sets
 * the cap for one page whatever Rows says (50 to 5000; no "Rows per group" list).
""", 'doc switch')

b = once(b,
b"""    var STEP = 500;          // rows a big group shows, and how many "Show more" adds
    var SLACK = 1.2;         // a group up to STEP * SLACK rows is drawn whole
""",
b"""    var DEFAULT = 200;       // Rows = None, or no Rows setting on the page
    var FLOOR = 100;         // a group never shows fewer, however small Rows is
    var FIXED = 0;           // &groupcap=N: the cap for this page, whatever Rows says
    var STEP = DEFAULT;      // rows a big group shows, and how many "Show more" adds (Infinity: Rows = All)
    var SLACK = 1.2;         // a group up to STEP * SLACK rows is drawn whole
""", 'vars')
b = once(b,
b"""    if (/^\\d+$/.test(arg) && +arg >= 50 && +arg <= 5000) { STEP = +arg; }
""",
b"""    if (/^\\d+$/.test(arg) && +arg >= 50 && +arg <= 5000) { FIXED = +arg; STEP = FIXED; }
""", 'fixed')
b = once(b,
b"""    var caps = new Map();    // group path -> rows shown (Infinity: all)
    var capsFor = null;      // the search text they were raised under
""",
b"""    var caps = new Map();    // group path -> rows shown (Infinity: all)
    var capsFor = null;      // the search text they were raised under
    var capsStep = null;     // ...and the step
""", 'capsStep')
b = once(b,
b"""    function skipView() {
        var c = document.body.classList;
        return c.contains('pnb-cards-on') || c.contains('snapshot-comparison-active');
    }
""",
b"""    function skipView() {
        var c = document.body.classList;
        return c.contains('pnb-cards-on') || c.contains('snapshot-comparison-active');
    }
    // The cap the Rows setting asks for: its number (never under FLOOR), Infinity for All, DEFAULT for None.
    function stepWanted() {
        if (FIXED) { return FIXED; }
        var s = document.getElementById('rowsPerPageSelector'), v = s ? String(s.value || '').toLowerCase() : '';
        if (v === 'all') { return Infinity; }
        var n = parseInt(v, 10);
        return (n > 0) ? Math.max(FLOOR, n) : DEFAULT;
    }
    // Before anything reads STEP or the raised caps: the setting as it is NOW (main.js also sets the list
    // without a change event), and the caps dropped when it or the search text is no longer what they were raised under.
    function fresh() {
        STEP = stepWanted();
        var q = searchText();
        if (capsFor !== q || capsStep !== STEP) { caps.clear(); capsFor = q; capsStep = STEP; }
    }
""", 'stepWanted')
b = once(b,
b"""        if (kept > 2000) { ba.title = 'A group this size can take several seconds to draw'; }
""",
b"""        if (kept > 2000) { ba.title = 'A group this size can take several seconds to draw'; }
        bm.title = 'Rows per group, in the toolbar, sets how many a group shows';
""", 'more title')
b = once(b,
b"""        if (!on || !box || !(n > STEP * SLACK) || skipView()) { return false; }
        var q = searchText();
        if (capsFor !== q) { caps.clear(); capsFor = q; }
        var want = caps.get(String(path == null ? '' : path)) || STEP;
""",
b"""        if (!on || !box) { return false; }
        fresh();
        if (!(n > STEP * SLACK) || skipView()) { return false; }
        var want = caps.get(String(path == null ? '' : path)) || STEP;
""", 'prep fresh')
b = once(b,
b"""        var q = searchText();
        if (capsFor !== q) { caps.clear(); capsFor = q; }
        var boxes = r.querySelectorAll('.group-wrapper.group-leaf > .group-content');
""",
b"""        fresh();
        mirror();
        var boxes = r.querySelectorAll('.group-wrapper.group-leaf > .group-content');
""", 'sync fresh')
b = once(b,
b"""    function sync() {
        var r = root(), out = [];
        if (!r) { return out; }
""",
b"""    // "Rows per group" in the grouped toolbar: the cap in effect, and the way to change it while the pager
    // (where Rows lives) is hidden. A pick is written to the table's own Rows list and announced as its change
    // (main.js keeps it for the report, as a pick made there).
    function mirror() {
        var host = document.getElementById('groupActionsContainer'), real = document.getElementById('rowsPerPageSelector');
        var el = document.getElementById('pnbGcapRows');
        if (!on || FIXED || !host || !real) { if (el) { el.hidden = true; } return; }
        if (!el) {
            el = document.createElement('span');
            el.id = 'pnbGcapRows';
            el.className = 'pnb-gcap-rows';
            el.innerHTML = '<label for="pnbGcapRowsSel">Rows per group:</label> '
                + '<select id="pnbGcapRowsSel" title="How many rows a big group shows. The same setting as Rows on the table (a group shows at least 100).">'
                + '<option value="100">100</option><option value="200">200</option><option value="500">500</option><option value="all">All</option></select>';
            host.appendChild(el);
        }
        var vo = document.getElementById('viewOptionPagination');
        var hide = skipView() || !!(vo && !vo.checked);
        if (el.hidden !== hide) { el.hidden = hide; }
        var sel = el.querySelector('select'), v = isFinite(STEP) ? String(STEP) : 'all', has = false;
        for (var i = 0; i < sel.options.length; i++) { if (sel.options[i].value === v) { has = true; } }
        if (!has) { var o = document.createElement('option'); o.value = v; o.textContent = fmt(STEP); sel.insertBefore(o, sel.lastElementChild); }
        if (sel.value !== v) { sel.value = v; }
    }
    function onMirror(e) {
        var t = e.target;
        if (!t || t.id !== 'pnbGcapRowsSel') { return; }
        var real = document.getElementById('rowsPerPageSelector');
        if (!real) { return; }
        var v = String(t.value), has = false;
        for (var i = 0; i < real.options.length; i++) { if (real.options[i].value === v) { has = true; } }
        if (!has) { return; }
        real.value = v;
        if (window.jQuery) { window.jQuery(real).trigger('change'); } else { real.dispatchEvent(new Event('change', { bubbles: true })); }
        sync();
    }

    function sync() {
        var r = root(), out = [];
        if (!r) { mirror(); return out; }
""", 'mirror')
b = once(b,
b"""        var w = box.parentNode;
        if (capsFor !== searchText()) { caps.clear(); capsFor = searchText(); }
        caps.set(pathOf(w), want);
""",
b"""        var w = box.parentNode;
        caps.set(pathOf(w), want);
""", 'raise')
b = once(b,
b"""        if (!on || !box || !box.hasAttribute(ATTR)) { return false; }
        var at = placeOf(tr), now = parseInt(box.getAttribute(ATTR), 10) || 0;
        if (at < now) { return false; }
        raise(box, Math.ceil((at + 1) / STEP) * STEP);
        return true;
""",
b"""        if (!on || !box || !box.hasAttribute(ATTR)) { return false; }
        var at = placeOf(tr), now = parseInt(box.getAttribute(ATTR), 10) || 0;
        if (at < now) { return false; }
        fresh();
        if (!isFinite(STEP)) { syncBox(box); return true; }   // Rows became All since the cap was drawn
        raise(box, Math.ceil((at + 1) / STEP) * STEP);
        return true;
""", 'reveal fresh')
b = once(b,
b"""        var now = parseInt(box.getAttribute(ATTR), 10) || STEP;
        var all = btn.classList.contains('pnb-gcap-all');
""",
b"""        fresh();
        var now = parseInt(box.getAttribute(ATTR), 10) || STEP;
        var all = btn.classList.contains('pnb-gcap-all') || !isFinite(STEP);
""", 'click fresh')
b = once(b,
b"""        state: function () { return { on: on, supported: supported, step: STEP, groups: on ? sync() : [] }; }
""",
b"""        state: function () { var g = on ? sync() : []; return { on: on, supported: supported, step: isFinite(STEP) ? STEP : 'all', fixed: !!FIXED, groups: g }; }
""", 'state')
b = once(b,
b"""    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
""",
b"""    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    document.addEventListener('change', onMirror, true);
""", 'listen mirror')
b = once(b,
b"""        $(document).on('penumbra:groupedRendered.pnbgcap penumbra:groupedSearched.pnbgcap penumbra:groupLayoutChanged.pnbgcap', function () { sync(); });
""",
b"""        $(document).on('penumbra:groupedRendered.pnbgcap penumbra:groupedSearched.pnbgcap penumbra:groupLayoutChanged.pnbgcap', function () { sync(); });
        // the Rows setting (bubbles here after main.js's own handler has paged the table), and the View Option that hides the pager
        $(document).on('change.pnbgcap', '#rowsPerPageSelector, #viewOptionPagination', function () { sync(); });
""", 'listen rows')
wr('js/penumbra_groupcap.js', b); report.append(('js/penumbra_groupcap.js', sha(src), sha(b), len(b) - len(src)))

# ---- css/penumbra_groupcap.css (LF) ------------------------------------------
src = rd('css/penumbra_groupcap.css'); b = src
assert b.count(b'\r') == 0 and b.count(b'pnb-gcap-rows') == 0
b = once(b,
b"""@media print {
    #groupedResultsContainer .pnb-gcap-bar { display: none !important; }
}
""",
b"""/* "Rows per group" in the grouped toolbar (caprows): the table's Rows setting, shown while its pager is hidden.
   The list takes the toolbar's own look (main.css styles #resultsHeader select per theme). */
#groupActionsContainer > .pnb-gcap-rows {
    display: inline-block;
    margin-left: 1em;
    white-space: nowrap;
    vertical-align: middle;
}
#groupActionsContainer > .pnb-gcap-rows[hidden] { display: none !important; }
#groupActionsContainer > .pnb-gcap-rows > label { vertical-align: middle; }
#groupActionsContainer > .pnb-gcap-rows > select { vertical-align: middle; }
@media print {
    #groupedResultsContainer .pnb-gcap-bar { display: none !important; }
    #groupActionsContainer > .pnb-gcap-rows { display: none !important; }
}
""", 'css rows')
wr('css/penumbra_groupcap.css', b); report.append(('css/penumbra_groupcap.css', sha(src), sha(b), len(b) - len(src)))

# ---- help/topics/groupingHelpLightbox.php (LF) --------------------------------
src = rd('help/topics/groupingHelpLightbox.php'); b = src
OLD = (b'A group with more than 600 rows shows its first 500. The bar at the foot of the group has <em>Show 500 more</em> and <em>Show all</em>. '
       b'Every row still counts: totals, summaries, downloads, copies, emails and printing use all of the group&rsquo;s rows. Sorting or filtering shows the first 500 of the new order. Find (<kbd>Ctrl</kbd>+<kbd>F</kbd>) reads every row and shows the one it steps to. Selecting cells takes the rows shown.')
NEW = (b'A big group shows as many rows as the table&rsquo;s <em>Rows</em> setting: 200 unless changed, never fewer than 100. <em>Rows per group</em> in the toolbar changes it, and <em>All</em> shows every row. '
       b'The bar at the foot of a group has <em>Show more</em> and <em>Show all</em>. Every row still counts: totals, summaries, downloads, copies, emails and printing use all rows. Find (<kbd>Ctrl</kbd>+<kbd>F</kbd>) reads every row and shows the one it steps to.')
b = once(b, OLD, NEW, 'help')
wr('help/topics/groupingHelpLightbox.php', b); report.append(('help/topics/groupingHelpLightbox.php', sha(src), sha(b), len(b) - len(src)))

# ---- README.md (LF) -----------------------------------------------------------
src = rd('README.md'); b = src
b = once(b,
b"""Rows shown per group (2026-11-29, groupcap): a group with more than 600 rows draws its first 500, with
"Show 500 more / Show all" in a bar at the foot of its box (`js/penumbra_groupcap.js` +
`css/penumbra_groupcap.css`). Why:""",
b"""Rows shown per group (2026-11-29, groupcap; the same day "caprows": the number is the table's Rows setting,
not a fixed 500): a big group draws as many rows as `#rowsPerPageSelector` says - never fewer than 100, All =
every row, None = 200 - and is drawn whole when it is within 20% of that; "Show N more / Show all" sit in a bar
at the foot of its box (`js/penumbra_groupcap.js` + `css/penumbra_groupcap.css`). The pager is hidden while
grouped, so the module adds "Rows per group" (`#pnbGcapRows`) to `#groupActionsContainer`: it shows the cap in
effect and writes the same Rows setting (hidden where View Options hide the pager). Why:""", 'readme lead')
b = once(b,
b"""back on. `&groupcap=off` does the same for one page; `&groupcap=200` sets the cap for one page (50 to
5000).""",
b"""back on. `&groupcap=off` does the same for one page; `&groupcap=300` sets the cap for one page whatever Rows
says (50 to 5000).""", 'readme switch')
wr('README.md', b); report.append(('README.md', sha(src), sha(b), len(b) - len(src)))

for r in report:
    print('%-40s live %s -> cand %s  (%+d bytes)' % r)
