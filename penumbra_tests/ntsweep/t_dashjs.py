# t_dashjs.py <app dir> [group,...]: the browser code of this worker's findings, lifted by name out of <app dir> and run in cscript (no
# browser). Groups: split route bar vals calc repo mail pal. Prints ok / BUG lines, last line TOTAL pass=N fail=M.
import json, os, re, sys
sys.stdout.reconfigure(encoding='utf-8')
H = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, H)
import es5
sys.path.insert(0, os.path.join(os.path.dirname(H), '_lib')); import notecols_lift
APP = sys.argv[1].replace('\\', '/').rstrip('/')
ONLY = sys.argv[2].split(',') if len(sys.argv) > 2 else None
es5.R = APP
TMP = os.path.join(os.environ.get('NT_OUT') or __import__('tempfile').gettempdir(), 'js_' + str(os.getpid())); os.makedirs(TMP, exist_ok=True)

def text(rel): return open(APP + '/' + rel, 'rb').read().decode('utf-8', 'replace').replace('\r\n', '\n').replace('\0', '')
SRC = {}
def src(rel):
    if rel not in SRC: SRC[rel] = text(rel)
    return SRC[rel]
def between(rel, a, b):
    ls = src(rel).split('\n')
    s = next(i for i, l in enumerate(ls) if l.startswith(a)); e = next(i for i, l in enumerate(ls) if i > s and l.startswith(b))
    return '\n'.join(ls[s:e])
def fn(rel, *names, **kw):
    """The named functions as ES5; one the build does not have yet is left out (kw opt)."""
    out = []
    for n in names:
        if ('function ' + n + '(') not in src(rel):
            if n in kw.get('opt', ()): continue
            raise SystemExit('no function ' + n + ' in ' + rel)
        out.append(es5.es5(lift1(rel, n)))
    return '\n'.join(out)
def lift1(rel, n):
    es5.W, w = TMP, es5.W
    try: return es5.lift(rel, [n])[n]
    finally: es5.W = w

HEAD = """
var __p = 0, __f = 0;
function rec(id, ok, detail) { if (ok) { __p++; WScript.Echo('ok   ' + id); } else { __f++; WScript.Echo('BUG  ' + id + '   ' + (detail === undefined ? '' : detail)); } }
function S(v) { return JSON.stringify(v); }
function eq(id, got, want) { rec(id, S(got) === S(want), 'got ' + S(got) + ' want ' + S(want)); }
var window = {};
"""
tot = [0, 0]
def run(group, js):
    if ONLY and group not in ONLY: return
    es5.W, w = H, es5.W
    p = os.path.join(TMP, group + '.js')
    body = open(os.path.join(H, 'polyfill.js'), encoding='utf-8').read() + '\n' + HEAD + '\ntry {\n' + js + "\n} catch (e) { __f++; WScript.Echo('BUG  " + group + "-RAN   ' + (e.message || e)); }\nWScript.Echo('END ' + __p + ' ' + __f);\n"
    open(p, 'w', encoding='utf-16').write(body)
    import subprocess
    r = subprocess.run(['cscript', '//nologo', '//E:{16d51579-a30b-4c8b-a276-0ff4dc41e755}', p], capture_output=True, timeout=120)
    o = (r.stdout.decode('cp437', 'replace') + r.stderr.decode('cp437', 'replace')).replace('\r\n', '\n')
    m = re.search(r'^END (\d+) (\d+)$', o, re.M)
    if m: tot[0] += int(m.group(1)); tot[1] += int(m.group(2)); print(o[:m.start()].rstrip('\n'))
    else: tot[1] += 1; print('BUG  ' + group + '-RAN   ' + o.strip()[:600])
    es5.W = w

TILES = 'js/penumbra_tiles.js'; DASHB = 'js/penumbra_dashboard.js'; MAIN = 'js/main.js'; CALC = 'js/penumbra_calc.js'; REPO = 'js/penumbra_repository.js'; PAL = 'js/penumbra_palette.js'
SPLIT = 'var T = {};\n' + between(TILES, '    var SPLIT_PROTECT = ', '    var FS_MODS = {') + '\n' + fn(TILES, 'fsEncode', 'fsDecode', 'fsSplitAlt', 'fsColRef') + """
T.splitSearch = splitSearch; if (typeof bucketBase === 'function') { T.bucketBase = bucketBase; }
if (typeof searchNames === 'function') { T.searchNames = searchNames; T.nameLike = nameLike; }
T.strip = { encode: fsEncode, decode: fsDecode, splitAlt: fsSplitAlt, colRef: fsColRef };
"""

# ---- split: which column a piece of the filter is routed by
run('split', SPLIT + r"""
function fr(q) { var r = splitSearch(q); return r.fragments.map(function (f) { return [f.col, f.lead, f.bucket || '', f.text]; }); }
eq('X1-splitBare', fr('AWARD_DATE:fy = FY26'), [['', '', 'AWARD_DATE:FY', 'AWARD_DATE:fy = FY26']]);
eq('X1-splitBareWord', fr('award_date:fy eq FY26 and DEPT = 5'), [['', '', 'AWARD_DATE:FY', 'award_date:fy eq FY26'], ['DEPT', '', '', 'DEPT = 5']]);
eq('X1-splitShort', fr('AWARD_DATE:fy FY26'), [['', 'AWARD_DATE:FY', '', 'AWARD_DATE:fy FY26']]);
eq('X1-splitBraced', fr("{Due date:ym} = 'Dec 2026'"), [['DUE DATE:YM', '', '', "{Due date:ym} = 'Dec 2026'"]]);
eq('X1-splitQuoted', fr("'Due date:ym' = 'Dec 2026'"), [['DUE DATE:YM', '', '', "'Due date:ym' = 'Dec 2026'"]]);
eq('I1-splitPlain', fr('STATUS != Done and grant'), [['STATUS', '', '', 'STATUS != Done'], ['', '', '', 'grant']]);
eq('I1-splitShortPlain', fr('COLLEGE Eng'), [['', 'COLLEGE', '', 'COLLEGE Eng']]);
eq('X1-splitNoSuffix', fr('RATIO:new = 4'), [['', '', '', 'RATIO:new = 4']]);   // no period: nothing changes for it
// a name with a sign in it, bare or in braces, as the filter builder writes one (search_builder.js formatColumnRef): it had no column,
// so a report without it compared plain text and showed no rows, unmarked
eq('X1-splitSign', ['Follow-up = Done', "R&D/F&A != 'x y'", 'Approved? contains yes', 'Due-date:ym = Dec', '\u00c9tat=1'].map(function (t) { return fr(t)[0].slice(0, 3); }), [['', '', 'FOLLOW-UP'], ['', '', 'R&D/F&A'], ['', '', 'APPROVED?'], ['', '', 'DUE-DATE:YM'], ['', '', '\u00c9TAT']]);
eq('X1-splitSignBraces', ["{PI's status} = Done", "{PI's date:ym} != Dec", "{'Next step'} = x"].map(function (t) { return fr(t)[0].slice(0, 3); }), [["PI'S STATUS", '', ''], ["PI'S DATE:YM", '', ''], ['NEXT STEP', '', '']]);
eq('X1-splitSignNone', ['N/A = {STATUS}', 'x@y.edu={ EMAIL }', 'follow-up needed', 'http://a.b/x?id=5', '10-14 = 5', '(a-b) = 5', '/a-b/ = 5'].map(function (t) { var f = fr(t)[0]; return f[0] + f[1] + f[2]; }), ['', '', '', '', '', '', '']);
eq('X1-splitTime', fr('08:30 = 5 or x'), [['', '', '', '08:30 = 5'], ['', '', '', 'x']]);
eq('X1-splitGroup', fr('(AWARD_DATE:fy = FY26 or DEPT = 5)'), [['', '', '', '(AWARD_DATE:fy = FY26 or DEPT = 5)']]);
""")

# ---- route: the dashboard's half (fragCol, searchSpecFor, the builder's count line, rerouteLeads) and the framed report's router
run('route', SPLIT + es5.es5(between(DASHB, '    function fragCol(f) {', '    // A short form goes out as a global term until')) + '\n' + fn(DASHB, 'searchSpecFor', 'builderReach', 'rerouteLeads') + '\n'
    + re.search(r'var PENUMBRA_SEARCH_DATE_BUCKETS = .*?;', src(MAIN)).group(0) + '\n' + fn(MAIN, 'penumbraRouteDashSearch', 'penumbraSearchBucketSuffix', 'pivotNormalizeBinEdges') + r"""
var PENUMBRA_PIVOT_MAX_BIN_EDGES = 40;
function groupDelimDef(k) { return { dsemi: 1, dpipe: 1, dcomma: 1, dtab: 1, dnl: 1, dspace: 1 }[k] ? {} : null; }
var TILE = { a: { AWARD_DATE: 'AWARD_DATE', 'DUE DATE': 'Due date', DEPT: 'DEPT' }, b: { DEPT: 'DEPT' } };
var DASH = { tiles: [{ id: 'a', type: 'table' }, { id: 'b', type: 'table' }] }, _tileSearchSkipped = {};
var DASHCASES = """ + json.dumps(json.load(open(os.path.join(H, 'late2_cases.json'), encoding='utf-8')).get('dash', [])) + r""";
function colsUnion() { var u = {}; for (var t in TILE) { for (var k in TILE[t]) { u[k] = true; } } return u; }
function tileBuilderCols(t) { return TILE[t.id] ? { upper: TILE[t.id] } : null; }
function tileStaticReach() { return ''; }
function tileLabel(t) { return t.id; }
function spec(own, q) { var s = searchSpecFor({ search: own }, splitSearch(q), q); return s.dsearch ? JSON.parse(s.dsearch).f : s; }
// what a tile is sent
eq('I1-specOwnOr', spec('Next step = waiting', 'DEPT = 5 or DEPT = 6'), [['', '(Next step = waiting)', 1], ['', '(DEPT = 5 or DEPT = 6)']]);
eq('I1-specOwnEmptyText', spec("STATUS != ''", 'DEPT = 5 or STATUS = ""'), [['', "(STATUS != '' )", 1], ['', '(DEPT = 5 or STATUS = "" )']]);   // '') is one word to the search
eq('I1-specOwnGroup', spec('(Next step = waiting or Next step = x)', 'DEPT = 5'), [['', '(Next step = waiting or Next step = x)', 1], ['DEPT', 'DEPT = 5']]);
eq('I1-specOwnPlain', spec('STATUS = Done', 'DEPT = 5'), [['', 'STATUS = Done'], ['DEPT', 'DEPT = 5']]);   // as before: nothing on the server can drop it
eq('I1-specTypedGroup', spec('', '(DEPT = 5 or DEPT = 6)'), [['', '(DEPT = 5 or DEPT = 6)']]);   // the reader's own group is not marked
eq('X1-specBare', spec('', 'AWARD_DATE:fy = FY26'), [['AWARD_DATE:FY', 'AWARD_DATE:fy = FY26']]);
eq('X1-specShort', spec('', 'AWARD_DATE:fy FY26 and NOPE:fy FY26'), [['AWARD_DATE:FY', 'AWARD_DATE:fy FY26'], ['', 'NOPE:fy FY26']]);
eq('X1-specBraced', spec('', '{Due date:ym} Dec'), [['DUE DATE:YM', '{Due date:ym} Dec']]);
// (2026-12-25, setaside) what a dashboard sends for names of several words, in double quotes, before contains, and for a value = {COLUMN}
// (late2_cases.json: t_late2.py and t_late2.php give the same pieces to the two routers)
var WAS = TILE; TILE = { a: { DEPT: 1, STATUS: 1, 'NEXT STEP': 1, COLLEGE: 1, 'DUE DATE': 1, 'PROJECT STATUS': 1, TITLE: 1, '#': 1 }, b: { DEPT: 1, TITLE: 1, '#': 1 } };
DASHCASES.forEach(function (c) { eq('D18-sent ' + c[0], spec('', c[0]), c[1]); });
// ...the builder's count line for a group, and the second sending once a tile has shown the column
eq('D18-reachGroup', builderReach('("NEXT STEP" = waiting or DEPT = 7)'), 'reaches 1 of 2 tiles; not filtered: b (its report has no NEXT STEP column)');
eq('D18-reachValue', builderReach('Open = {STATUS}'), 'reaches 1 of 2 tiles; not filtered: b (its report has no STATUS column)');
TILE = {}; eq('D18-sentEarly', [spec('', '(COLLEGE Eng or DEPT = 7)'), spec('', 'Next step = waiting'), spec('', 'Open = {STATUS}')], [[['', '(COLLEGE Eng or DEPT = 7)']], [['', 'Next step = waiting', 0, []]], [['STATUS', 'Open = {STATUS}']]]);
TILE = WAS;
// the builder's count line names the tiles a filter would not reach, by the column's own name
eq('X1-reachBare', builderReach('AWARD_DATE:fy = FY26'), 'reaches 1 of 2 tiles; not filtered: b (its report has no AWARD_DATE column)');
eq('X1-reachBraced', builderReach("{Due date:ym} = 'Dec 2026'"), 'reaches 1 of 2 tiles; not filtered: b (its report has no DUE DATE column)');
eq('X1-specSign', spec('', "{PI's status} = Done and Follow-up = Done"), [["PI'S STATUS", "{PI's status} = Done"], ['FOLLOW-UP', 'Follow-up = Done']]);
eq('X1-reachSign', [builderReach("{PI's status} = Done"), builderReach('Follow-up = Done')], ["reaches 0 of 2 tiles; not filtered: a (its report has no PI'S STATUS column) \u00b7 b (its report has no PI'S STATUS column)", 'reaches 0 of 2 tiles; not filtered: a (its report has no FOLLOW-UP column) \u00b7 b (its report has no FOLLOW-UP column)']);
eq('X1-reachPlain', builderReach('DEPT = 5'), 'reaches all 2 tiles');
// a short form typed before the tiles answered: the tile that has the column keeps what it shows, the other is sent again
var _leadTimer = null, URL_SEARCH = 'AWARD_DATE:fy FY26', _tileSearchSent = { a: 'old', b: 'old' }, sent = [];
function dashSearchParts() { return splitSearch(URL_SEARCH); }
function tileSearchKey() { return 'new'; } function tileFetchKey() { return 'k'; } function tileDataIdent() { return 'i'; }
function $(sel) { return { length: 1, data: function () { return this; } }; }
function renderTileInto($t, tl) { sent.push(tl.id); } function applySearchToEmbed($t, tl) { sent.push(tl.id); } function renderDashSearchNote() { }
rerouteLeads();
eq('X1-reroute', sent, ['b']);
// (setaside) a group with a short form is sent again to the tile without the column; a name the tile's side saw missing by itself is not
function again(q, skipped) { sent = []; URL_SEARCH = q; _tileSearchSent = { a: 'old', b: 'old' }; _tileSearchSkipped = skipped || {}; rerouteLeads(); return sent.join(','); }
TILE = { a: { DEPT: 1, STATUS: 1, 'NEXT STEP': 1, COLLEGE: 1 }, b: { DEPT: 1 } };
eq('D18-again', [again('(COLLEGE Eng or DEPT = 7)'), again('("NEXT STEP" = x or DEPT = 7)'), again('Next step = waiting'), again('Next step = waiting', { b: ['NEXT STEP'] }), again('Open = {STATUS}', { b: ['STATUS'] }), again('DEPT = 7')], ['b', 'b', 'b', '', '', '']);
TILE = WAS;
// the framed report's router (main.js)
function page(f, cols) { var r = penumbraRouteDashSearch(JSON.stringify({ p: '', f: f }), cols || ['#', 'DEPT', 'AWARD_DATE', 'Due date']); return [r.text, r.applied.join('|'), r.skipped.join('|')]; }
eq('X1-pageBraced', page([['DUE DATE:YM', "{Due date:ym} = 'Dec 2026'"]]), ["{Due date:ym} = 'Dec 2026'", 'DUE DATE', '']);
eq('X1-pageBare', page([['AWARD_DATE:FY', 'AWARD_DATE:fy = FY26']]), ['AWARD_DATE:fy = FY26', 'AWARD_DATE', '']);
eq('X1-pageMissing', page([['AWARD_DATE:FY', 'AWARD_DATE:fy = FY26'], ['DEPT', 'DEPT = 5']], ['DEPT']), ['DEPT = 5', 'DEPT', 'AWARD_DATE']);
eq('X1-pageColon', page([['TIME:HOUR', '{TIME:HOUR} = 9']], ['TIME:HOUR']), ['{TIME:HOUR} = 9', 'TIME:HOUR', '']);
eq('X1-pageNoSuffix', page([['STATUS:NEW', '{STATUS:NEW} = 9']], ['STATUS']), ['', '', 'STATUS:NEW']);
eq('I1-pageOwn', page([['', '(Next step = waiting)', 1], ['', '(DEPT = 5 or DEPT = 6)']]), ['(Next step = waiting) and (DEPT = 5 or DEPT = 6)', '', '']);
// the marks a name may end with: the tiles' list is the page's
var yes = 'year fy yq fyq ym quarter fquarter month monthnum dow hour bin binlog bin500 bins10 bins10_20 copies dsemi dpipe dcomma dtab dnl dspace'.split(' '), no = ['new', 'bin0', 'bins', 'bins10_', 'years', '', 'split'], off = [];
yes.concat(no).forEach(function (x, i) { if (!!penumbraSearchBucketSuffix(x) !== (i < yes.length) || (typeof bucketBase === 'function' ? bucketBase('X:' + x.toUpperCase()) === 'X' : false) !== (i < yes.length)) { off.push(x); } });
rec('X1-sameMarks', !off.length, off.join(' '));
""")

# ---- bar: "Filtered by"
run('bar', SPLIT + fn(DASHB, 'filterBarLabel', 'crossFilterCond') + r"""
function bar(q) { var l = filterBarLabel(q); return [l.col, l.text]; }
eq('I8-click', bar(crossFilterCond('NEXT STEP', 'Call the PI')), ['NEXT STEP', 'Call the PI']);
eq('I8-clickWho', bar(crossFilterCond('Reviewer set by', 'jsmith')), ['REVIEWER SET BY', 'jsmith']);
eq('I8-clickApostrophe', bar(crossFilterCond("PI'S DEPT", 'Math/Stat')), ["PI'S DEPT", 'Math/Stat']);
eq('I8-braces', bar('{Next step} = /^(?:Call the PI|Send forms)$/'), ['Next step', 'Call the PI or Send forms']);
eq('I8-period', bar('{AWARD DATE:fy} = /^(?:FY26)$/'), ['AWARD DATE:fy', 'FY26']);
eq('I8-bracesApostrophe', bar("{PI's dept} = /^(?:Math|Physics)$/"), ["PI's dept", 'Math or Physics']);   // several values picked in the filter builder
eq('I8-bare', bar(crossFilterCond('DEPT', '06')), ['DEPT', '06']);
eq('I8-bracket', bar('[COLLEGE] = /^(?:Eng|)$/'), ['COLLEGE', 'Eng or (blank)']);
eq('I8-typed', bar("'NEXT STEP' = waiting"), ['', "'NEXT STEP' = waiting"]);
eq('I8-not', bar("'NEXT STEP' != /^(?:waiting)$/"), ['', "'NEXT STEP' != /^(?:waiting)$/"]);
eq('I8-twoWords', bar('NEXT STEP = /^(?:waiting)$/'), ['', 'NEXT STEP = /^(?:waiting)$/']);
""")

# ---- vals: a column's values for the chips and the box's suggestions
run('vals', "var T = { decodeEntities: function (v) { return String(v); }, getCell: function (r, n) { return r[n]; } };\n"
    + fn(DASHB, 'builderCellValue', 'rowValues', 'nestedTable', 'rowCells', 'rowNestedValues', 'dashColumnValues', 'onlyLongValues', 'controlsEmptyWhy', opt=('onlyLongValues',)) + r"""
function lng(n) { var o = ''; while (o.length < n) { o += 'x'; } return o; }
String.prototype.localeCompare = function (b) { return this < b ? -1 : this > b ? 1 : 0; };
var NOW = null, NEST = false;
function eachTileWith(col, f) { f('NEXT STEP', null, NOW, NEST); }
function chips(rows, nest) { NOW = rows; NEST = !!nest; return dashColumnValues('NEXT STEP'); }
var two = [{ 'NEXT STEP': 'Send forms' }, { 'NEXT STEP': 'Call the PI' }, { 'NEXT STEP': '' }];
eq('I7-short', chips(two), ['Call the PI', 'Send forms']);
eq('I7-oneLong', chips(two.concat([{ 'NEXT STEP': lng(151) }])), ['Call the PI', 'Send forms']);
eq('I7-150stays', chips(two.concat([{ 'NEXT STEP': lng(150) }])).length, 3);
eq('I7-allLong', chips([{ 'NEXT STEP': lng(151) }]), null);
eq('I7-nestedCell', chips(two.concat([{ 'NEXT STEP': '@@JSON[]' }])), null);   // a nested table's column still lists nothing
function sub(v) { return { K: '@@JSON' + JSON.stringify(v.map(function (x) { return { 'Next step': x }; })) }; }
eq('I7-subtableLong', chips([sub(['b', lng(200)]), sub(['a', 'b'])], true), ['a', 'b']);
eq('I7-subtableAllLong', chips([sub([lng(200)])], true), null);
// ...and why there are none: every text is too long; never while a shorter one is there, and not for a column that is only empty
var DASH = { tiles: [{ type: 'data' }] }, _rowsSeen = {}, _colsSeen = { k: ['ID', 'NEXT STEP'] };
function tileStaticReach() { return false; } function tileSrcKey() { return 'r'; } function rowsSeenKey() { return 'k'; } function tileBuilderCols() { return null; }
function why(rows) { _rowsSeen.k = { rows: rows }; return controlsEmptyWhy('NEXT STEP'); }
eq('I7-allLongWhy', why([{ 'NEXT STEP': '' }, { 'NEXT STEP': lng(151) }, { 'NEXT STEP': lng(400) }]), 'its texts are over 150 characters, too long to list (a typed filter on it still works)');
eq('I7-someLongWhy', why(two.concat([{ 'NEXT STEP': lng(151) }])), '');
eq('I7-emptyWhy', why([{ 'NEXT STEP': '' }, { 'NEXT STEP': null }]), '');
eq('I7-nestedWhy', why([{ 'NEXT STEP': '@@JSON[]' }]), '');
eq('I7-hiddenWhy', why([{ ID: '1' }]), 'hidden in the report, so there are no values to list (a typed filter on it still works)');
""")

# ---- calc: the dialog's name check
DLG = r"""
var F = {}, editing = null, lk = false, dlgKind = 'formula', ACTIVE = [], JN = ['Reviewed', 'Done by', 'Done on', 'Reviewer', 'Next step', 'Next step set by', 'Checked', 'Next', 'Notes'];
window.Penumbra = { journalSearchColumnNames: function () { return JN; }, journalCurrentNameOf: function (n) { return { Checked: 'Reviewed', 'Next': 'Next step' }[n] || null; } };
var document = { getElementById: function (id) { return id in F ? { value: F[id], checked: false } : null; } };
var last = { cols: ['DEPT', 'AMOUNT'], applied: [] }, grpWork = null;
function activeDefs() { return ACTIVE; } function grpCols() { return ['DEPT', 'AMOUNT']; } function dialogFormat() { return 'number'; } function readAdj() { return {}; }
function compile() { return { ok: true, refs: ['AMOUNT'], inputs: [] }; } function loopThrough() { return ''; }
function locked() { return false; } function lockedHide() { return false; } function cleanDef(d) { return d; }
function grpStr(s) { return String(s || ''); } function grpKey(s) { return String(s).toLowerCase(); } function grpRuleStr(s) { return s; } function grpReadScreen() { } function grpSync() { }
function asked(name, was) {
    editing = was || null; F.pnbCalcName = name; F.pnbCalcFormula = '{AMOUNT} * 2';
    var r = readDialog(); return r.error || (r.def ? 'takes ' + r.def.name : S(r));
}
function groups(name, was) {
    editing = was || null; F.pnbCalcName = name; grpWork = { col: 'DEPT', split: '', rest: 'keep', other: 'Other', show: true, sets: [{ name: 'A', values: ['5'], rule: null }] };
    var r = readGroupsDialog(); return r.error || (r.def ? 'takes ' + r.def.name : S(r));
}
"""
calcsrc = src(CALC)
consts = '\n'.join(re.search(r'var ' + n + r' = [^;]*;', calcsrc).group(0) for n in ('NAME_RX', 'GRP_NAME_MAX', 'GRP_MAX_VALUES', 'GRP_TEXT_MAX') if re.search(r'var ' + n + r' = [^;]*;', calcsrc))
run('calc', consts + "\nif (typeof GRP_NAME_MAX === 'undefined') { var GRP_NAME_MAX = 80; } if (typeof GRP_MAX_VALUES === 'undefined') { var GRP_MAX_VALUES = 5000; } if (typeof GRP_TEXT_MAX === 'undefined') { var GRP_TEXT_MAX = 200; }\n"
    + DLG + fn(CALC, 'cleanName', 'labelOf', 'journalNames', 'journalNameOf', 'journalClash', 'readDialog', 'readGroupsDialog', 'grpDefaultName', opt=('journalNames', 'journalNameOf', 'journalClash')) + r"""
function no(n) { return 'The report already has a column named ' + n + '. Pick another name.'; }
eq('D5-lookup', asked('Reviewer'), no('Reviewer'));
eq('D5-lookupCase', asked('reviewer'), no('Reviewer'));
eq('D5-toggle', asked('Reviewed'), no('Reviewed'));
function was(o, n) { return o + ' was the name of the column ' + n + ', and filters that say ' + o + ' still find it. Pick another name.'; }
eq('D5-oldName', asked('CHECKED'), was('Checked', 'Reviewed'));   // on no heading: the column it belongs to is named
eq('D5-groupsOldName', groups('next'), was('Next', 'Next step'));
eq('D5-who', asked('Done by'), no('Done by'));
eq('D5-words', asked('next step set by'), no('Next step set by'));
eq('D5-notes', asked('Notes'), no('Notes'));
eq('D5-groups', groups('Next step'), no('Next step'));
eq('D5-free', asked('Reviewer2'), 'takes REVIEWER2');
eq('D5-groupsFree', groups('Dept kind'), 'takes DEPT_KIND');
eq('D5-dataColumn', asked('dept'), no('dept'));   // as before
ACTIVE = [{ name: 'REVIEWER' }];
eq('D5-keepsItsName', asked('Reviewer', 'REVIEWER'), 'takes REVIEWER');   // a report saved with it: still edited under its name
eq('D5-groupsKeepName', groups('Reviewer', 'REVIEWER'), 'takes REVIEWER');
ACTIVE = []; editing = null;
eq('D5-default', grpDefaultName('DEPT'), 'DEPT_GROUPS');
JN = ['Dept groups', 'Done'];
eq('D5-defaultFree', grpDefaultName('DEPT'), 'DEPT_GROUPS_2');   // never a name the dialog would then refuse
JN = []; eq('D5-journalOff', asked('Reviewer'), 'takes REVIEWER');
JN = ['Checked']; window.Penumbra.journalCurrentNameOf = undefined; eq('D5-oldPage', asked('Checked'), no('Checked'));   // a main.js without it
window.Penumbra = undefined; eq('D5-noJournal', asked('Reviewer'), 'takes REVIEWER');
""")

# ---- repo: the report details name the saved report's own columns
# (2026-12-28, ncols) its Notes columns as main.js reads them: colShown asks it for them
NOTESCOLS = es5.es5(notecols_lift.js(src(MAIN))).replace('m.export', "m['export']")   # (a word cscript's engine keeps for itself)
if NOTESCOLS: NOTESCOLS = "if (!Object.values) Object.values = function (o) { return Object.keys(o).map(function (k) { return o[k]; }); };\nif (!Array.from) Array.from = function (s) { return [].slice.call(typeof s === 'string' ? s.split('') : s); };\n" + NOTESCOLS + "window.Penumbra = { journalNotesColsOf: penumbraNotesColsOf, journalNotesWhoNames: penumbraNotesWhoNames };\n"
run('repo', "function escapeHtml(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;'); }\n" + NOTESCOLS + fn(REPO, 'notesColsOf', 'colShown', 'colsShown', 'dViewModeFull', 'dSortOrder', '_repoMoreConfig', opt=('notesColsOf', 'colShown', 'colsShown')) + r"""
var VO = { journalEnabled: true, journalKeyColumns: ['ID'], journalToggleWho: true,
           journalToggles: [{ key: 'toggle1', label: 'Reviewed' }, { key: 'done', label: 'Sent' }],
           journalFields: [{ key: 'status', type: 'pick', label: 'Stage' }, { key: 'due', type: 'date', label: 'Due <1>' }, { key: 'reviewer', type: 'lookup', label: 'Reviewer' }] };
function st(o) { o.viewOptions = o.viewOptions || VO; return o; }
function sorted(c, vo) { return dSortOrder(st({ sortCriteria: [{ colIdentifier: c, direction: 'asc' }], viewOptions: vo })); }
eq('D10-sortPick', sorted('__JOURNAL_FIELD__status'), 'Stage (asc)');
eq('D10-sortToggle', sorted('__JOURNAL_TOGGLE__toggle1'), 'Reviewed (asc)');
eq('D10-sortUpper', sorted('__JOURNAL_FIELD__STATUS'), 'Stage (asc)');
eq('D10-sortNotes', sorted('__JOURNAL_NOTES'), 'Notes (asc)');
eq('D10-sortWho', [sorted('__JOURNAL_BY__toggle1'), sorted('__JOURNAL_ON__status'), sorted('__JOURNAL_BY__reviewer'), sorted('__JOURNAL_ON__due')], ['Reviewed by (asc)', 'Stage on (asc)', 'Reviewer set by (asc)', 'Due <1> set on (asc)']);
eq('D10-sortGone', sorted('__JOURNAL_FIELD__nextstep'), 'a removed column (asc)');
eq('D10-sortNoLabels', sorted('__JOURNAL_FIELD__status', {}), 'a removed column (asc)');
eq('D10-sortLegacy', sorted('__JOURNAL_TOGGLE__done', { journalEnabled: true, journalToggle: { label: 'Paid' } }), 'Paid (asc)');
eq('D10-sortData', sorted('AWARD_DATE'), 'AWARD_DATE (asc)');
eq('D10-viewGrouped', dViewModeFull(st({ groupBy: '__JOURNAL_FIELD__due:ym,DEPT,AWARD_DATE:fy' })), 'Grouped (Due <1>:ym,DEPT,AWARD_DATE:fy)');
eq('D10-viewData', dViewModeFull(st({ groupBy: 'DEPT' })), 'Grouped (DEPT)');
var rows = _repoMoreConfig(st({ groupBy: '__JOURNAL_FIELD__status,DEPT', groupAgg: { type: 'count_distinct', column: '__JOURNAL_FIELD__reviewer' },
    columnFormats: { __JOURNAL_FIELD__DUE: 'x', AMOUNT: 'y' }, columnHighlights: { '__JOURNAL_FIELD__status': [1, 2] }, columnSummaryFormulas: { '__JOURNAL_TOGGLE__toggle1': 1 }, customSortOrders: { '__JOURNAL_FIELD__status': [1], DEPT: [2] } }));
var all = S(rows); rec('D10-paneNoInternal', all.indexOf('__JOURNAL') === -1, all);
eq('D10-pane', rows.slice(0, 5), [['Grouping', 'by Stage, DEPT; totals count distinct of Reviewer'], ['Column Formats', 'Due &lt;1>, AMOUNT'], ['Highlight Rules', '2 rules on Stage'], ['Summary Formulas', '1 column: Reviewed'], ['Custom Sort Orders', 'Stage, DEPT']]);
var cards = _repoMoreConfig({ viewOptions: { journalFields: VO.journalFields, cards: { title: '__JOURNAL_FIELD__reviewer', fields: [1] } } });
eq('D10-cards', cards[0], ['Cards', 'title Reviewer; 1 field']);
""" + r"""
// the pane's own two lines (renderServerReportDetails), run as they stand
function pane(stateData) { var viewMode = 'Standard Table', sortInfo = 'Default';
""" + es5.es5(re.search(r'        else if \(stateData\.groupBy\)\n[^\n]*\n', src(REPO)).group(0).replace('else if', 'if')) + es5.es5(re.search(r'        if \(stateData\.sortCriteria && stateData\.sortCriteria\.length > 0\) \{\n[^\n]*\n        \}', src(REPO)).group(0)) + r"""
return [viewMode, sortInfo]; }
eq('D10-paneLines', pane(st({ groupBy: '__JOURNAL_FIELD__due:ym', sortCriteria: [{ colIdentifier: '__JOURNAL_FIELD__status', direction: 'desc' }] })), ['Grouped (Due <1>:ym)', 'Stage (desc)']);
""")

# ---- mail: the Email dialog's words for the link
run('mail', fn(MAIN, '_pnbGroupAggColLabel', '_pnbViewLinkDescribe') + r"""
var NM = { '__JOURNAL_FIELD__STATUS': 'Stage', '__JOURNAL_TOGGLE__TOGGLE1': 'Reviewed', '__JOURNAL_BY__REVIEWER': 'Reviewer set by', '__JOURNAL_NOTES': 'Notes' };
window.Penumbra = { journalLabelOf: function (n) { return NM[String(n).toUpperCase()] || null; } };
function sort(c) { return _pnbViewLinkDescribe({ m: 'flat', sc: [{ colIdentifier: c, direction: 'desc' }] })[0]; }
eq('D10-mailPick', sort('__JOURNAL_FIELD__status'), 'sorted by Stage (descending)');
eq('D10-mailToggle', sort('__JOURNAL_TOGGLE__toggle1'), 'sorted by Reviewed (descending)');
eq('D10-mailWho', sort('__JOURNAL_BY__reviewer'), 'sorted by Reviewer set by (descending)');
eq('D10-mailNotes', sort('__JOURNAL_NOTES'), 'sorted by Notes (descending)');
eq('D10-mailGone', sort('__JOURNAL_FIELD__old'), 'sorted by a removed column (descending)');
eq('D10-mailData', sort('AMOUNT'), 'sorted by AMOUNT (descending)');
eq('D10-mailGroup', _pnbViewLinkDescribe({ m: 'group', g: { by: '__JOURNAL_FIELD__status,AWARD_DATE:fy', layout: 'list' } })[0], 'grouped by Stage > AWARD_DATE (List)');
""")

# ---- pal: Quick actions' rows for the lookup columns' boxes
run('pal', fn(PAL, 'cleanText', 'voEntries') + r"""
function box(id, aria, words, on) {
    var lab = { textContent: words, hidden: false, style: {}, parentElement: null };
    return { id: id, checked: on, getAttribute: function (a) { return a === 'aria-label' ? aria : null; }, closest: function (s) { return s === 'label' ? lab : null; } };
}
var L60 = 'Reviewer of the budget, the scope and every subaward we send', BOXES = [box('jrcWhodone-by', 'Who: a column Done by', ' Who', true),
    box('journalStrict_reviewer', 'Only values from the list: Reviewer', ' Only values from the list', true), box('journalStrict_pi', 'Only values from the list: PI', ' Only values from the list', false),
    box('journalStrict_l1', 'Only values from the list: ' + L60 + ' (1)', ' Only values from the list', false), box('journalStrict_l2', 'Only values from the list: ' + L60 + ' (2)', ' Only values from the list', false)];
var tab = { querySelectorAll: function (s) { return s.indexOf('#journalRowConfig') === 0 ? BOXES : []; }, querySelector: function () { return null; } };
function el(id) { return id === 'view-options-tab' ? tab : null; } function openTab() { } function spotlight() { }
var out = voEntries(), names = out.map(function (x) { return x.label; });
eq('D10-palTwoRows', names.slice(1, 3), ['View Options: Only values from the list: Reviewer', 'View Options: Only values from the list: PI']);
eq('D10-palIds', out.slice(1, 3).map(function (x) { return x.id; }), ['vo:journalStrict_reviewer', 'vo:journalStrict_pi']);
rec('D10-palLongNames', names[3] !== names[4], names[3]);
eq('D10-palOther', names[0], 'View Options: Who: a column Done by');
eq('D10-palState', out[1].sub(), 'on; report journal');   // (2026-12-24, jopts) the box's name now
""")
import shutil; shutil.rmtree(TMP, ignore_errors=True)
print('TOTAL pass=%d fail=%d' % tuple(tot)); sys.exit(1 if tot[1] else 0)
