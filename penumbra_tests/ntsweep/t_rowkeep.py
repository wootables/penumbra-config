# A filter opened in the builder and applied: a row nobody touched is the text it was typed as (keepRowSource / rowSource, conditions saved with it), one that
# was changed is written from its boxes; what Quick actions and a filter step write of a typed condition. Without a browser (chakra.dll): the builder's own functions on a
# stand-in for a row's boxes. (ntsweep, 2026-12-24)   py -3 t_rowkeep.py <absolute build>
import json, os, random, re, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); sys.stdout.reconfigure(encoding='utf-8')
import core, h
b = os.path.abspath(sys.argv[1]).replace('\\', '/')
_raw = h.raw
def raw(f):   # the builder with its inner functions let out, and its rows handed to us in place of the page
    s = _raw(f)
    if not f.endswith('search_builder.js'): return s
    s = s.replace('\r', '')
    def put(a, z):
        assert s.count(a) == 1, (s.count(a), a[:90]); return s.replace(a, z)
    s = put('            addConditionRow(cond);\n        });\n\n        updatePreview();\n    }', '            (window._cap ? window._cap.push(cond) : addConditionRow(cond));\n        });\n    }')
    s = put('    window._penumbraSearchBuilder = {', """    window.SBX = { parseQueryIntoRows: parseQueryIntoRows, guard: function () { return _sbGuard; }, clear: clearGroupedGuard, dupPreset: dupPreset, splitColumnToken: splitColumnToken, getAvailableColumns: getAvailableColumns,
        builderColCtx: builderColCtx, typedValuesFor: typedValuesFor, multiRowFragment: multiRowFragment, conditionToSyntax: conditionToSyntax, betweenToSyntax: betweenToSyntax, groupItems: groupItems, joinParts: joinParts, OPERATORS: OPERATORS, MULTI: MULTI_SELECT_OPERATORS };
""" + ('    window.SBR = { keep: keepRowSource, src: rowSource };\n' if 'function keepRowSource' in s else '') + '    window._penumbraSearchBuilder = {')
    return put('    function hideAutocompleteDropdown() {', '    function hideAutocompleteDropdown() { return;')
h.raw = raw
T = open(b + '/js/main.js', encoding='utf-8', errors='surrogateescape').read().replace('\r', '')
P = open(b + '/js/penumbra_palette.js', encoding='utf-8').read().replace('\r', ''); A = open(b + '/js/penumbra_actions.js', encoding='utf-8').read().replace('\r', '')
STEP = A[A.index('    function grammar() {'):A.index('    // ------------------------------------------------------------------ sorting', A.index('    function grammar() {'))]   # a filter step's filterText and all it calls
def fn(name, src=T):
    m = re.search(r'(?m)^([ \t]*)(?:async )?function ' + re.escape(name) + r'\s*\(', src); assert m, name
    line = src[m.start():src.index('\n', m.start())]
    if line.rstrip().endswith('}') and line.count('{') == line.count('}'): return line
    return src[m.start():re.compile(r'(?m)^' + re.escape(m.group(1)) + r'\}').search(src, m.end()).end()]
rt = core.make(b)
i = T.index('var PENUMBRA_PIVOT_SPLITS = '); rt.run(T[i:T.index('\n    })();\n', i)] + '\n    })();', 'splits')
for n in ('_stripSnapTypeClauses', 'penumbraTakeSrcModifier', 'safeParseFilter', '_pnbWithVirtualCols'): rt.run(fn(n), n)
rt.run(r"""
if (typeof rowFeaturesBlocked === 'undefined') rowFeaturesBlocked = function () { return ''; }; if (typeof mapIsPasted === 'undefined') mapIsPasted = function () { return false; };
if (typeof keyIsShared === 'undefined') keyIsShared = function () { return false; }; if (typeof journalSearchCols === 'undefined') var journalSearchCols = window.JT.cols;
window._penumbraJournalRowNotes = false;
function js(x) { return JSON.stringify(x); }
// the search API as main.js has it
(function () { var A = window._penumbraSearchAPI;
  A.buildVirtualColumnNames = buildVirtualColumnNames;
  A.parseQuery = function (q, cols) { return parseAdvancedQuery(String(q || ''), cols || []); };
  A.takeSrcModifier = penumbraTakeSrcModifier; A.getBucketVariants = function () { return []; };
  A.getColumns = function () { var P = window.Penumbra, out = masterRowData.length ? Array.from(masterRowData[0].keys()) : [], up = out.map(function (c) { return String(c).toUpperCase(); });
     window.JT.cols().forEach(function (c) { if (!c.alias && up.indexOf(c.name.toUpperCase()) < 0) out.push(c.name); }); if (out.indexOf('#') < 0) out.unshift('#'); return out.map(function (c) { return { name: c, visible: true }; }); };
  // main.js's own limits: 15,000 values, 150 characters, no @@JSON column
  A.getColumnAutocompleteValues = function (c) {
     var u = String(c).toUpperCase(), seen = Object.create(null), out = [], P = window.Penumbra, k = P.journalColKind(c), long = false, json = false;
     var bk = u.indexOf(':') !== -1 ? _pnbSearchBucketForName(c) : null; if (bk) return penumbraSearchBucketValues(bk);
     if (k === 'toggle') return ['\u2610', '\u2611']; if (k && k !== 'field') return null;
     if (k === 'field') { var fm = window.Penumbra.fields, s = window.JT.cols().filter(function (x) { return x.name.toUpperCase() === u; })[0]; return fm.valuesFor(s.sentinel) || null; }
     var top = masterRowData.slice(0, 20).some(function (m) { return m.get(u) !== undefined; });
     masterRowData.forEach(function (m) { var l = top ? [m.get(u)] : (getVirtualColumnsForRow(m).get(u) || []); l.forEach(function (v) { v = String(v == null ? '' : v); if (v.indexOf('@@JSON') === 0) { json = true; return; } v = decodeHtmlEntities(v).replace(/<[^>]*>/g, '').trim(); if (v.length > 150) long = true; if (v && !seen['k' + v]) { seen['k' + v] = 1; out.push(v); } }); });
     return (json || long || !out.length || out.length > 15000) ? null : out; };
})();
// a filter opened in the builder and applied with nothing touched: parseQueryIntoRows -> each row's boxes -> buildQuery
function rowsOf(q) { window._cap = []; SBX.clear(); SBX.parseQueryIntoRows(q); var r = window._cap; window._cap = null; return typeof SBX.guard() === 'string' ? null : r; }
function optionNames() { var c = SBX.getAvailableColumns(SBX.builderColCtx()); return [''].concat(c.visible, c.hidden, c.nested, c.aggregate); }
function boxes(preset) {   // addConditionRow: what the row's boxes hold
  if (preset.column) preset = SBX.dupPreset(preset);
  var tok = preset.column ? SBX.splitColumnToken(preset.column) : null, col = (tok && tok.sx) ? tok.column : (preset.column || ''), names = optionNames();
  if (names.indexOf(col) < 0) col = '';
  var b = { col: col ? col + ((tok && tok.sx) || '') : '', op: preset.operator || 'contains', val: '', val2: preset.value2, multi: null, ref: false };
  if (preset.value !== undefined && preset.value !== null) { var pv = String(preset.value).replace(/[\r\n]/g, ''), m = pv.match(/^\{(.+)\}$/); if (m) { b.ref = true; b.val = names.indexOf(m[1]) > 0 ? '{' + m[1] + '}' : ''; } else b.val = pv; }
  if (Array.isArray(preset.values) && preset.values.length >= 2 && SBX.MULTI[preset.operator]) b.multi = preset.values;
  return b; }
function emitBox(b) {   // buildQuery
  if (b.multi && b.multi.length >= 2 && SBX.MULTI[b.op]) return SBX.multiRowFragment(b.col, b.op, b.multi);
  if (b.op === 'between') return (String(b.val).trim() && String(b.val2 || '').trim()) ? SBX.betweenToSyntax(b.col, b.val, b.val2) : '';
  var d = SBX.OPERATORS.filter(function (o) { return o.value === b.op; })[0]; if (d && d.needsValue && !b.val.trim()) return '';
  var tv = SBX.typedValuesFor(b.op, b.val); if (d && d.needsValue && !tv.length) return '';
  if (tv.length >= 2) return SBX.multiRowFragment(b.col, b.op, tv);
  return SBX.conditionToSyntax(b.col, b.op, tv.length ? tv[0] : b.val); }
// a row as addConditionRow leaves it, for the builder's own keepRowSource / rowSource. b: its boxes (boxes())
function fakeRow(b) {
  var t = SBX.splitColumnToken(b.col), o = { b: b, d: {} };
  var jq = function (o2) { o2.hasClass = o2.hasClass || function () { return false; }; return o2; };
  o.hasClass = function (c) { return c === 'sb-row-bucket' && !!SBX.splitColumnToken(o.b.col).sx; };
  o.data = function (k, v) { if (arguments.length > 1) { o.d[k] = v; return o; } return k === 'sb-multi-values' ? (o.b.multi || undefined) : o.d[k]; };
  o.find = function (s) {
    var t = SBX.splitColumnToken(o.b.col);
    if (s === '.sb-col-select') return jq({ val: function () { return t.sx ? t.column : o.b.col; } });
    if (s === '.sb-bucket-select') return jq({ val: function () { return t.sx; } });
    if (s === '.sb-op-select') return jq({ val: function () { return o.b.op; } });
    if (s === '.sb-colref-wrapper') return jq({ data: function () { return o.b.ref; } });
    if (s === '.sb-colref-select') return jq({ val: function () { return o.b.ref ? o.b.val.replace(/^\{|\}$/g, '') : null; } });
    if (s === '.sb-value-input') return jq({ map: function (f) { return { get: function () { return [f.call({ value: o.b.ref ? '' : String(o.b.val) }), f.call({ value: String(o.b.val2 == null ? '' : o.b.val2) })]; } }; } });
    throw new Error('fakeRow: ' + s); };
  return o; }
function rowText(c, change) { var b = boxes(c), r = fakeRow(b), f; if (window.SBR) SBR.keep(r, c.src, c.column); if (change) change(b); f = window.SBR ? SBR.src(r) : ''; return f || emitBox(b); }
// a filter opened, one row (at) changed by hand, applied
function edited(q, at, change) { var r = rowsOf(q), parts = []; if (r === null) return q;
  r.forEach(function (c, i) { var f = rowText(c, i === at ? change : null); if (f) parts.push({ frag: f, joiner: c.joiner === 'or' ? 'or' : 'and', grouped: !!c.grouped }); });
  return parts.length ? SBX.joinParts(SBX.groupItems(parts, SBX.joinParts)) : ''; }
function again(q) { var r = rowsOf(q); if (r === null) return q; var parts = [];
  r.forEach(function (c) { var f = rowText(c); if (f) parts.push({ frag: f, joiner: c.joiner === 'or' ? 'or' : 'and', grouped: !!c.grouped }); });
  return parts.length ? SBX.joinParts(SBX.groupItems(parts, SBX.joinParts)) : ''; }
function newData(rows, defs, vals, who) { setRows(rows); setJournal(defs || [], vals || {}, !!who); window._penumbraSearchBuilder.clearAutocompleteCache(); }
function S(q) { return q === '' ? '(all)' : search(q); }

function same(id, q, want) { var g = again(q); ok(id + ' ' + q, g === (want || q) && S(g) === S(want || q), '-> ' + g + '   ' + S(q) + ' / ' + S(g)); }
newData([{ ID: 'R1', COL: '5', T: 'a', PI: "O'Neil", D: '2026-01-05', 'A<B': '1', 'DIVISION AND DEPT': 'x', 'AND UNIT': 'x', NAME: 'Smith, J.', ACTIVE: '@@JSON[{"STATUS":"Active"}]' }, { ID: 'R2', COL: '05', T: '', PI: 'ONeil', D: '2025-01-09', 'A<B': '2', 'DIVISION AND DEPT': 'y', NAME: 'Smith & Sons', ACTIVE: '@@JSON[{"STATUS":"Closed"}]' },
         { ID: 'R3', COL: '$5.00', T: 'b', PI: 'x', D: '', 'A<B': '3', 'DIVISION AND DEPT': 'z', NAME: 'Smith J', ACTIVE: '' }, { ID: 'R4', COL: 'Jan 2025', T: '5', PI: 'empty', D: '2025-01-31', 'A<B': '1', 'DIVISION AND DEPT': 'x', NAME: "'x'", ACTIVE: '' }],
        [{ key: 'done', type: 'toggle', label: 'Done' }, { key: 'ns', type: 'text', label: 'Next step' }], { ns: { R1: 'call' } }, false);
// RK  opened and applied with nothing touched: the text as it was typed, in every spelling
['COL = //5//', 'COL != //Jan 2025//', 'COL=5', "COL = '5'", 'COL = ' + "''", 'T != ""', "Done != ''", "{Next step} = ''", '"Smith, J."', "'5'", "'T = 5'", '/smi/', '!/smi/', 'NAME = /^smith/', "PI = O'Neil", "PI = 'empty'", "{DIVISION AND DEPT} = 'x'", "'A<B' = 1", 'COL = {T}', 'COL != {PI}', 'D:fy = FY25',
 "D:ym = 'Jan 2025'", 'D > 2025-01-10', 'STATUS = Active', "STATUS != 'Closed'", 'COL <> 5', 'T eq a', '# > 2', 'COL = 5 or COL = //05//', "(T = 'a' or T = b) and COL != //x//", 'NAME contains "Smith, J."', "'{LNAME}, {FNAME}'", 'NAME = //{LNAME}//'].forEach(function (q) { same('RK', q); });
// ...and with parentheses round one condition, which group nothing: the rows hold the condition (they held "(COL" and "5)")
[['(COL = 5)', 'COL = 5'], ["(COL = 5) and (T = 'a')", "COL = 5 and T = 'a'"], ['COL = 5 and (T = b)', 'COL = 5 and T = b'], ['((T = b)) or (smith)', 'T = b or smith'], ["(NAME = 'Smith & Sons')", "NAME = 'Smith & Sons'"], ['(T = a or T = b) and (COL = //5//)', '(T = a or T = b) and COL = //5//'],
 ['(eq) or T = a', '(eq) or T = a'], ['T = a and (or)', 'T = a and (or)'], ['(ne) or (lt)', '(ne) or (lt)'], ['({NOCOL}) or T = a', '({NOCOL}) or T = a'], ['(D:fy) or T = a', '(D:fy) or T = a'],
 ['COL = (5)', 'COL = (5)'], ["'(5)'", "'(5)'"], ['("COL") or T = b', '("COL") or T = b'], ['({T}) or COL = 5', '({T}) or COL = 5']].forEach(function (c) { same('RP', c[0], c[1]); });
ok('RP the boxes', js(rowsOf("(COL = 5) and (T = 'a')").map(function (c) { return [c.column, c.operator, c.value]; })) === '[["COL","equals","5"],["T","equals","a"]]', js(rowsOf("(COL = 5) and (T = 'a')")));
// BX  ...what the boxes hold, for the row that is changed next: a blank cell is "is empty", a phrase its own words
[["COL = ''", '["COL","is_empty",""]'], ['COL != ""', '["COL","is_not_empty",""]'], ['"Smith, J."', '["","contains","Smith, J."]'], ["'Smith, J.'", '["","contains","Smith, J."]'], ["'COL = 5'", '["","contains","COL = 5"]'], ['COL = //5//', '["COL","equals","5"]'], ['COL = //or//', '["COL","equals","or"]']].forEach(function (c) {
  var g = rowsOf(c[0]).map(function (r) { return js([r.column, r.operator, String(r.value || '')]); }).join(' '); ok('BX ' + c[0], g === c[1], g); });
// GP  a group whose last value is quoted, whole, a pattern or {a column}: rows, as the builder wrote them (they opened as text, "nested")
[["(T = 'a b' or T = 'c d') and COL = 5", '0,1,0'], ["COL = 5 and (T = 'a' or T = b and PI != 'x y')", '0,0,1,1'], ['(T = a or T = //b//) and (COL = //5// or COL = 6)', '0,1,0,1'], ['(T = a or T = /b/) and COL = 5', '0,1,0'], ['(T = a or STATUS = {T}) and COL = 5', '0,1,0'], ["(T='a' or {DIVISION AND DEPT}='x') and COL=5", '0,1,0'],
 // ...and text where a row would say something else than the filter reads: a group in a group, a name with "and" without its braces, a value of two words without quotes
 ["(T = a or (COL = 5 and T = 'b'))", 'text'], ["(T = a or AND UNIT = 'x')", 'text'], ["(NAME = Smith J or COL = '5')", 'text'], ["(T = = 5 or COL = '5')", 'text']].forEach(function (c) { var r = rowsOf(c[0]), g = again(c[0]); ok('GP ' + c[0], (r ? r.map(function (x) { return x.grouped ? 1 : 0; }).join() : 'text') === c[1] && g === c[0] && S(g) === S(c[0]), js(r) + ' -> ' + g); });
// RN  a column this report does not have: the box is empty, the text keeps the name for as long as the row is as it was; changed, it is the box's
["NOCOL = 'R&D'", 'NOCOL != 5', '{NO COL} <> 5', "{NO COL} = ''", 'NOCOL=5', "(T = a or NOCOL = 5) and COL = //5//", 'STATE = //OR// or NOCOL > 5', 'NOCOL contains //Active//', "T = a or NOCOL contains 'x y'", '{NO COL} contains 5 and COL = //5//', 'NOCOL contains /^A/'].forEach(function (q) { same('RN', q); });
// RG  two bounds of one column are one range row, but not across a parenthesis; a range on a column the report does not have keeps its text
["(T = a or COL >= '5') and COL <= 10", "COL >= 5 and (COL <= 10 or T = 'a')", 'COL >= 5 and COL <= 10', "D >= 2025-01-10 and D <= 2025-12-31 and T = //b//", 'NOCOL >= 5 and NOCOL <= 10', "(COL >= 5 and COL <= 10 or T = 'b')"].forEach(function (q) { same('RG', q); });
same('RG', '({OLD COL} >= 5) and {OLD COL} <= 10', '{OLD COL} >= 5 and {OLD COL} <= 10');
[['COL >= 5 and COL <= 10', '["COL","between","5","10"]'], ["(T = a or COL >= 5) and COL <= 10", '["T","equals","a",null] ["COL","gte","5",null] ["COL","lte","10",null]'], ['COL >= 5 and (COL <= 10 or T = a)', '["COL","gte","5",null] ["COL","lte","10",null] ["T","equals","a",null]']].forEach(function (c) {
  var g = rowsOf(c[0]).map(function (x) { return js([x.column, x.operator, x.value, x.value2 == null ? null : x.value2]); }).join(' '); ok('RG rows ' + c[0], g === c[1], g); });
// RC  a row that was changed is written from its boxes, the others stay as typed
function ch(id, q, at, f, want) { var g = edited(q, at, f); ok('RC ' + id, g === want, q + ' -> ' + g); }
ch('value', 'COL = //5//', 0, function (b) { b.val = '6'; }, 'COL = 6');
ch('operator', 'COL = //5//', 0, function (b) { b.op = 'not_equals'; }, 'COL != 5');
ch('column', "T = ''", 0, function (b) { b.col = 'COL'; }, 'COL = empty');
ch('the other row', "COL = //5// and T = 'a'", 1, function (b) { b.val = 'b'; }, 'COL = //5// and T = b');
ch('an unknown column', 'NOCOL = 5 and T = a', 0, function (b) { b.val = '6'; }, '= 6 and T = a');
ch('back again', 'COL = //5//', 0, function (b) { b.val = '6'; b.val = '5'; }, 'COL = //5//');
ch('a phrase', '"Smith, J."', 0, function (b) { b.col = 'NAME'; }, "NAME 'Smith, J.'");
ch('a range', 'COL >= 5 and COL <= 10', 0, function (b) { b.val2 = '20'; }, 'COL >= 5 and COL <= 20');
ch('a text like a column', "'{T}' and COL = 5", 0, function (b) { b.op = 'not_contains'; }, '!= /{T}/ and COL = 5');
ch('a text in parentheses', "'(5)'", 0, function (b) { b.op = 'starts_with'; }, '/^\\(5\\)/');
ch('a text in parentheses, as a pattern', "'(5)'", 0, function (b) { b.op = 'regex'; }, '/(5)/');
ch('a text in braces, not a pattern', '"{X}" and COL = 5', 0, function (b) { b.op = 'not_regex'; }, '!= /{X}/ and COL = 5');
ch("a column's pattern keeps its own quotes", 'COL = /"(5|6)"/ and STATUS = Open', 0, function (b) { b.op = 'not_regex'; }, 'COL != /"(5|6)"/ and STATUS = Open');
// RS  a saved filter's conditions carry the text; one that does not fit its boxes, or is more than one condition, is not used
function saved(id, c, want) { var g = rowText(c); ok('RS ' + id, g === want, js(c) + ' -> ' + g); }
saved('kept', { column: 'COL', operator: 'equals', value: '5', src: 'COL = //5//' }, 'COL = //5//');
saved('of before', { column: 'COL', operator: 'equals', value: '5' }, 'COL = 5');
saved('another column', { column: 'COL', operator: 'equals', value: '5', src: 'T = 5' }, 'COL = 5');
saved('two conditions', { column: 'COL', operator: 'equals', value: '5', src: 'COL = 5 or T = a' }, 'COL = 5');
saved('a phrase for a column', { column: 'COL', operator: 'contains', value: '5', src: '5' }, 'COL 5');
ok('RS opened', rowsOf('COL = //5// or T = a').map(function (c) { return c.src; }).join('|') === 'COL = //5//|T = a', js(rowsOf('COL = //5// or T = a')));
// a row whose value box is empty is no condition, typed or not
ok('RK-empty', edited('COL = 5', 0, function (b) { b.val = ''; }) === '', edited('COL = 5', 0, function (b) { b.val = ''; }));
// QA  Quick actions' Filter: a text typed there becomes the condition it is
var HAND_COMPARE = { gt: 1, lt: 1, gte: 1, lte: 1 }, OR_WHY = 'or', UH_SEARCH = '', APPLIED = null;
function esc(s) { return String(s); } function el() { return null; } function shown() { return true; } function tableLoaded() { return true; } function onDashboard() { return false; } function onAdminPage() { return false; }
var HEADS = [].map(function (n) { return { n: n, getAttribute: function () { return n; } }; }); function headers() { return HEADS; } function colName(th) { return th.n; } function flatThOf() { return null; } function match() { return null; } function toast() {} function colItems() { return []; } function findAct() { return null; } function colKindOf() { return ''; }
var BOX = { value: '' }; function searchBox() { return BOX; } function close() {} function applySearch(t) { APPLIED = t; return true; }
window.PenumbraTiles = PenumbraTiles;
""" + '\n'.join(fn(n, P) for n in ('grammar', 'topLevelParts', 'handoffRows', 'addCond')) + r"""
[['COL = //5//', 'COL = //5//'], ['COL != //5//', 'COL != //5//'], ['COL = 5', 'COL = 5'], ['"Smith, J."', '"Smith, J."'], ["'Smith, J.'", "'Smith, J.'"], ['Smith, J.', "'Smith, J.'"], ['(COL = 5)', 'COL = 5'],
 ['COL <> //5//', 'COL != //5//'], ['COL eq //5//', 'COL = //5//'], ['COL ne //05//', 'COL != //05//'], ['T <> a', 'T != a']].forEach(function (t) {
  APPLIED = null; var o = handoffRows(t[0]).filter(function (x) { return /^Filter/.test(x.html) && x.run; })[0]; if (o) o.run(); ok('QA ' + t[0], APPLIED === t[1] && S(APPLIED) === S(t[1]), String(APPLIED)); });
// DB  a dashboard's builder, which has no reader to ask: the text in its slashes is kept, a phrase in quotes that looks like a column or a number stays one
var _pq = window._penumbraSearchAPI.parseQuery; delete window._penumbraSearchAPI.parseQuery;
["COL = //5//", "COL != //05//", "'(5)'", "'{T}'", "'Smith, J.'", "COL = //5// and T = a", "T = a"].forEach(function (q) { var g = again(q); window._penumbraSearchAPI.parseQuery = _pq; ok('DB ' + q, g === q && S(g) === S(q), '-> ' + g); delete window._penumbraSearchAPI.parseQuery; });
window._penumbraSearchAPI.parseQuery = _pq;
// FS  a filter step (js/penumbra_actions.js): its condition written the box's way finds what it found as typed
var FSTEP = (function () { function str(x) { return x == null ? '' : String(x).trim(); }
""" + STEP + r"""
return filterText; })();
[['COL = //5//', 'COL = //5//'], ['COL <> //5//', 'COL <> //5//'], ['COL ne //05// and T = a', 'COL ne //05// and T = a'], ["'(5)'", "'(5)'"], ["'{T}' and COL = 5", "'{T}' and COL = 5"], ["T = ''", "T = ''"], ['T != ""', 'T != ""'], ["Done != ''", "Done != ''"], ["'Smith, J.'", "'Smith, J.'"],
 ['NAME = Smith J', "NAME = 'Smith J'"], ['Smith, J.', "'Smith, J.'"], ['T = a', 'T = a'], ["(T = a or COL = //05//) and D:fy = FY25", "(T = a or COL = //05//) and D:fy = FY25"]].forEach(function (c) { var g = FSTEP(c[0], ''); ok('FS ' + c[0], g === c[1] && S(g) === S(c[1]), String(g)); });
ok('FS joined', FSTEP("COL = //5//", 'T = a or T = b') === '(T = a or T = b) and COL = //5//', FSTEP("COL = //5//", 'T = a or T = b'));
""", 'rk')
# RZ  random filters: opened and applied untouched, the same rows (a condition on a column nobody has loses its name, as it always did: none here)
random.seed(24)
VAL = ['Active', 'Closed', "O'Neil", 'ONeil', 'a and b', 'x (y)', 'x y', '5', '5.00', '05', '$5.00', '(5)', '-5', '7-9', '79', 'A=B', 'AB', '', 'N/A', 'NA', 'Jan 2026', '2026-01-15', '01/15/2026', 'Smith, J.', 'Smith J', 'R&D', 'RD', 'C++', 'C', '{X}', 'X', '(abc)', 'abc', 'and', 'or', 'empty', '//x//', '/x/', '#', '100%', "'q'", 'a"b']
rows = [{'ID': 'R%d' % i, 'COL': VAL[i % len(VAL)], 'T': random.choice(VAL), 'AMT': random.choice(['1', '5', '5.00', '300', '-2', '', '1,000', '$5.00']), 'AND DEPT': random.choice(VAL), 'D': random.choice(['2026-01-05', '02/05/2026', '5-Mar-26', '', '2025-12-31'])} for i in range(len(VAL))]
def val():
    if random.random() < .06: return random.choice(["'x y'", '"x y"', 'empty', "'empty'", '{T}', "'{T}'", '/^a/', '!/^a/', '/x/i', '////', '// x //'])
    v = random.choice(VAL); q = random.choice(["'%s'", '"%s"', '%s', '//%s//', '//%s//', "'%s'"])
    if q == '%s' and not re.match(r'^[A-Za-z0-9.$-]+$', v) or q == '%s' and v in ('and', 'or'): q = "'%s'"
    return ('//%s//' if q[0] in '\'"' and q[0] in v else q) % v
def cond():
    if random.random() < .25: return val() if random.random() < .7 else random.choice(['= ', '!= ', '> ']) + val()
    c = random.choice(['COL', 'COL', '{COL}', "'COL'", 'T', '{T}', 'AMT', '{AND DEPT}', "'AND DEPT'", 'D', '#', 'col'])
    return c + random.choice([' = ', ' = ', ' != ', '=', '!=', ' contains ', ' <> ', ' eq ', ' > ', ' <= ']) + val()
def query(d=0): return ''.join((random.choice([' and ', ' or ']) if i else '') + ('(' + query(d + 1) + ')' if d < 2 and random.random() < .15 else cond()) for i in range(random.choice([1, 1, 2, 2, 3])))
rt.run('newData(' + json.dumps(rows) + ', [], {}, false); var QS = ' + json.dumps([query() for _ in range(900)]) + r""", BAD = [];
QS.forEach(function (q) { var a = S(q), g = again(q), z = S(g); if (a !== z) BAD.push(q + ' -> ' + g + ': ' + a.slice(0, 40) + ' / ' + z.slice(0, 40)); });
ok('RZ-random', !BAD.length, BAD.length ? BAD.length + ' of ' + QS.length + ': ' + BAD.slice(0, 5).join(' | ') : QS.length + ' filters');
print((FAIL ? 'RED' : 'GREEN') + ' pass ' + PASS + ' fail ' + FAIL);
""", 'rz')
