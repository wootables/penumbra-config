# The page's own parser, matcher, journal columns, filter builder and strip splitter in Windows' chakra.dll: no browser.
#   core.make(build) -> RT with everything of <build>/js loaded.   Based on the second reader's work/check-table/page.py.
# The text lifted out of main.js is kept in h/_page_<n>.js until one of the build's files changes (lifting takes 40 s).
import sys, os, re, hashlib
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE); OUT = os.environ.get('NT_OUT') or __import__('tempfile').gettempdir()
import h, page
page.FNS = page.FNS + ['pivotParseFieldToken']
page.VARS = page.VARS + ['PENUMBRA_PIVOT_SPLITS']
MARK = [(86753, '// --- evaluateParsedQuery helpers, hoisted to module scope (2026-08-01) ---', 0, '* __ROW wrapper - evaluates the parsed query once per sub-table row,', 3),
        (149796, 'var _jSearchColsCache = null, _jSearchColsSig = null;', 0, '// ---- Export helpers: fill toggle cells + drop the notes column ----', 2)]
def _lines(a, b, f='js/main.js'):
    t = h.text(f).replace('\r', '').split('\n')
    for m in MARK:
        if m[0] == a:
            s = [i for i, x in enumerate(t) if m[1] in x]; e = [i for i, x in enumerate(t) if m[3] in x]
            assert len(s) == 1 and len(e) == 1, (m, s, e)
            return '\n'.join(t[s[0] + m[2]: e[0] - m[4] + 1])
    raise Exception('no mark for %s' % a)
def page_src(build):
    st = [str(os.stat(build + '/js/' + f).st_mtime_ns) + ':' + str(os.path.getsize(build + '/js/' + f)) for f in ('main.js', 'penumbra_fields.js', 'moment.min.js')]
    p = os.path.join(OUT, '_page_' + hashlib.md5((build + '|3|' + '|'.join(st)).encode()).hexdigest()[:10] + '.js')
    if not os.path.exists(p):
        s = page.src(); q = p + '.%d' % os.getpid()
        with open(q, 'wb') as f: f.write(s.encode('utf-8', 'surrogatepass'))
        try: os.replace(q, p)   # whole or not there: three parts of the suite may want it at once
        except OSError:
            os.remove(q)   # another part has it open, so it is there
            if not os.path.exists(p): return s
    return open(p, 'rb').read().decode('utf-8', 'surrogatepass')
def make(build):
    build = build.replace('\\', '/').rstrip('/')
    h.REPO = build + '/'; h._c.clear(); h.lines = _lines
    rt = h.RT(); rt.run(page_src(build), 'page')
    # helpers other fixes of this round call from the lifted parts (no shared keys, no pasted rows here)
    rt.run('''if (typeof computeValidity === 'undefined') { computeValidity = function () { return { ok: true, dup: 0 }; }; }
if (typeof jReportId === 'undefined') { jReportId = function () { return 'rpt'; }; }
if (typeof rowIsPasted === 'undefined') { rowIsPasted = function () { return false; }; }
if (typeof rowKeyBlank === 'undefined') { rowKeyBlank = function (k) { return !k; }; }''', 'more')
    rt.run(r'''
var ACX = {};   // column -> values its list offers beside those the rows hold
window._penumbraSearchAPI = {
    getColumns: function () { var P = window.Penumbra; return cols().filter(function (c) { return c !== '#' && !P.journalCurrentNameOf(String(c).toUpperCase()); }).map(function (c) { return { name: c, visible: true }; }); },
    getColumnAutocompleteValues: function (c) {
        var u = String(c).toUpperCase(), seen = {}, out = [], P = window.Penumbra, k = P.journalColKind(c);
        if (k === 'notes') return null;
        masterRowData.forEach(function (m) { var j = P.journalSearchColumnValue(m, u), v = j ? (j.kind === 'toggle' ? (j.on ? '\u2611' : '\u2610') : j.value) : m.get(u); v = String(v == null ? '' : v).trim(); if (v && !seen['k' + v]) { seen['k' + v] = 1; out.push(v); } });
        return out;
    },
    isToggleColumn: function (c) { return window.Penumbra.journalColKind(c) === 'toggle'; },
    takeSrcModifier: function (q) { return { src: false, query: q }; }
};
''', 'api')
    sb = h.raw('js/search_builder.js').replace('\ufeff', '')
    n = sb.count('window._penumbraSearchBuilder = {'); assert n == 1, n   # two inner helpers handed out for the round trip
    sb = sb.replace('window._penumbraSearchBuilder = {', 'window._sbSplit = splitPreservingJoiners;\n    window._penumbraSearchBuilder = {')
    rt.run(sb, 'search_builder.js')
    rt.run(h.raw('js/penumbra_tiles.js').replace('\ufeff', ''), 'penumbra_tiles.js')
    rt.run(r'''
var SB = window._penumbraSearchBuilder;
function pad(s, n) { s = String(s).replace(/\t/g, '<TAB>'); while (s.length < n) s += ' '; return s; }
var PASS = 0, FAIL = 0;
function ok(id, cond, detail) { if (cond) PASS++; else FAIL++; print((cond ? 'ok   ' : 'BUG  ') + id + (detail !== undefined && detail !== '' ? '  ' + detail : '')); }
''', 'helpers')
    return rt
