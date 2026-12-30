# The last reader's findings on the page, without a browser (chakra.dll; ntsweep, 2026-12-24): what a filter waits for, a nested column's own name after
# the journal's column of that name is renamed or the journal is off, a link's patterns, a chart's filter handed to the table's search, a group's X on a
# column with "and" in its name, exact values in the filter builder.   py -3 t_rev4.py <absolute build>
import json, os, random, re, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); sys.stdout.reconfigure(encoding='utf-8')
import core
b = os.path.abspath(sys.argv[1]).replace('\\', '/')
T = open(b + '/js/main.js', encoding='utf-8', errors='surrogateescape').read().replace('\r', '')
def fn(name):
    m = re.search(r'(?m)^([ \t]*)(?:async )?function ' + re.escape(name) + r'\s*\(', T); assert m, name
    line = T[m.start():T.index('\n', m.start())]
    if line.rstrip().endswith('}') and line.count('{') == line.count('}'): return line
    return T[m.start():re.compile(r'(?m)^' + re.escape(m.group(1)) + r'\}').search(T, m.end()).end()]
def between(a, z): i = T.index(a); return T[i:T.index(z, i + len(a))]
def has(name): return re.search(r'(?m)^[ \t]*(?:async )?function ' + re.escape(name) + r'\s*\(', T) is not None
def one(rx):   # a line of the page's own code, by a pattern that names one place
    m = re.findall(rx, T); assert len(m) == 1, (len(m), rx); return m[0]
rt = core.make(b)
i = T.index('var PENUMBRA_PIVOT_SPLITS = '); rt.run(T[i:T.index('\n    })();\n', i)] + '\n    })();', 'splits')
for n in ('_stripSnapTypeClauses', 'penumbraTakeSrcModifier', 'penumbraFlatSearchColumns', 'penumbraQueryLeaves', 'penumbraSearchNamesJournal', '_pnbLentParts') + (('_pnbFilterName',) if has('_pnbFilterName') else ()) + ('_pnbLentText', 'safeParseFilter',
          '_pnbWithVirtualCols', '_pnbNestLent', '_pnbCondColSide', 'expandVirtualRowMaps', '_pnbExpandedCols', '_pnbFsCellText', '_pnbVlPadLt'): rt.run(fn(n), n)
# (2026-12-27, condquote) both ask penumbraConditionQuotes, whose patterns chakra cannot read. It gives these filters back as they are (60,000 tried, O'Neil too); one it would change belongs in t_quote.py
if has('penumbraConditionQuotes'): rt.run(r'function penumbraConditionQuotes(s) { var r = s.replace(/(^|[^A-Za-z0-9\u0080-\uffff])(?:"[^"]*"|\x27[^\x27]*\x27(?![A-Za-z0-9\u0080-\uffff]))/g, "$1").replace(/[A-Za-z0-9\u0080-\uffff]\x27(?=[A-Za-z0-9\u0080-\uffff])/g, ""); if (/\\["\x27]|["\x27]/.test(r)) throw new Error("quote marks: " + s); return s; }', 'cq')
rt.run(between('    function _pnbVlRxNested(b) {', '    // (cgroups sweep S2) A custom groups definition a view link may carry'), 'vl')
rt.run(r'''
if (typeof rowFeaturesBlocked === 'undefined') rowFeaturesBlocked = function () { return ''; }; if (typeof mapIsPasted === 'undefined') mapIsPasted = function () { return false; };
if (typeof keyIsShared === 'undefined') keyIsShared = function () { return false; }; if (typeof journalSearchCols === 'undefined') var journalSearchCols = window.JT.cols;
window._penumbraJournalRowNotes = false;
function js(x) { return JSON.stringify(x); }
function waits(q) { var k = $; $ = function () { return { data: function () { return { ID: 0, T: 1, COLLEGE: 2 }; } }; }; $.extend = k.extend; try { return !!penumbraSearchNamesJournal(q); } finally { $ = k; } }
// WJ  which filters are run again when the journal's values arrive after the rows
setRows([{ ID: 'R1', T: 'a', COLLEGE: 'Ag' }, { ID: 'R2', T: 'b', COLLEGE: 'Eng' }]);
var DEFS = [{ key: 'ns', type: 'text', label: 'Next step' }, { key: 'rv', type: 'lookup', label: 'Reviewer' }, { key: 'due', type: 'date', label: 'Due' }];
setJournal(DEFS, {}, false);
[['waiting', 1, 'a word'], ['Next step contains waiting', 1], ['T = {Reviewer}', 1, 'on the right'], ["T != '{Reviewer}'", 1, 'on the right, in quotes'], ["Due:ym = 'Jan 2026'", 1, 'a period'], ["{Due:ym} = 'Jan 2026'", 1, 'a period in braces'],
 ["(waiting or T = 'b')", 1, 'a word in parentheses'], ["T = 'b'", 0], ['T = {COLLEGE}', 0], ["T = 'Reviewer'", 0], ["COLLEGE != 'Ag' and T = 'x'", 0]].forEach(function (c) { ok('WJ ' + (c[2] || c[0]), waits(c[0]) === !!c[1], c[0]); });
setJournal([{ key: 'due', type: 'date', label: 'Due' }], {}, false); ok('WJ a word, dates only', !waits('waiting')); window._penumbraJournalRowNotes = true; ok('WJ a word, row notes', waits('waiting')); window._penumbraJournalRowNotes = false;
// QN  ACTIVE.STATUS by its own name: the journal's Status shown, renamed, the journal switched off, and off since the page opened
var NR = [['R1', 'Closed'], ['R2', 'Active'], ['R3', 'Active']].map(function (r) { return { ID: r[0], ACTIVE: '@@JSON[{"STATUS":"' + r[1] + '"}]' }; }), SH = [{ key: 'st', type: 'text', label: 'Status' }], RN = [{ key: 'st', type: 'text', label: 'State', oldLabels: ['Status'] }];
function qn(id, bare) {
  var g = ['STATUS = Active', '{ACTIVE.STATUS} = Active', 'ACTIVE.STATUS != Active', 'ACTIVE.STATUS contains act'].map(function (q) { return search(q); }), n = buildVirtualColumnNames();
  ok('QN ' + id, js(g) === js([bare, 'R2,R3', 'R1', 'R2,R3']) && n.indexOf('ACTIVE.STATUS') >= 0, js(g) + ' ' + js(n)); }
setRows(NR); setJournal(SH, { st: { R1: 'x' } }, false); qn('shown', '(none)'); setJournal(RN, { st: { R1: 'x' } }, false); qn('renamed', 'R2,R3'); ok('QN the new name', search('State = x') === 'R1', search('State = x'));
setJournal([{ key: 'st', type: 'text', label: 'State' }], { st: { R1: 'x' } }, false); var q0 = search('ACTIVE.STATUS = Active'); setJournal(RN, { st: { R1: 'x' } }, false); ok('QN an old name added', q0 === '(none)' && search('ACTIVE.STATUS = Active') === 'R2,R3', q0 + ' ' + search('ACTIVE.STATUS = Active'));
setJournal(SH, { st: { R1: 'x' } }, false); search('ID = R1'); window._penumbraJournalHidden = true; qn('switched off', 'R2,R3'); window._penumbraJournalHidden = false;
''', 't1')
rt.run(r'''
// LS  sum(PCT) of a nested column, the journal's column of the name in capitals or not
function guard(col, label) {
  setRows([{ ID: 'R1', ACTIVE: '@@JSON[{"PCT":"10"},{"PCT":"20"}]' }, { ID: 'R2', ACTIVE: '@@JSON[{"PCT":"5"}]' }]); setJournal(label ? [{ key: 'p', type: 'text', label: label }] : [], label ? { p: { R1: '7' } } : {}, false);
  var visibleColumns = Array.from(masterRowData[0].keys()), _snipJrnNames = new Set(), dc, functionName = 'sum', colName = col, nan = false;
  buildVirtualColumnNames().forEach(function (v) { if (visibleColumns.indexOf(v) < 0) visibleColumns.push(v); }); dc = new Set(visibleColumns); visibleColumns = window.Penumbra.journalMergeCols(visibleColumns);
  visibleColumns.forEach(function (c) { if (!dc.has(c)) _snipJrnNames.add(c); });
  var maps = expandVirtualRowMaps(masterRowData, colName, null, visibleColumns), _aggExpandedCols = _pnbExpandedCols(maps, masterRowData, visibleColumns), _aggColsKnown = true;
  if (GUARD) nan = true;
  return nan ? 'NaN' : String(maps.reduce(function (t, m) { return t + (parseFloat(m.get(colName)) || 0); }, 0)); }
'''.replace('GUARD', one(r'''if (\((?:[^\n]*?)\|\| \(?_snipJrnNames\.has\(colName\)[^\n]*?!\['count'\]\.includes\(functionName\)\))''')) + r'''
['Pct', 'PCT', ''].forEach(function (l) { var g = guard('PCT', l); ok('LS ' + (l || 'no journal column'), g === '35', g); }); ok('LS the journal\'s own', guard('OTHER', 'Other') === 'NaN', guard('OTHER', 'Other'));
// VL  a link's filter with a pattern that never ends, after a word with an apostrophe
setRows([{ ID: 'R1', T: "O'Brien", U: 'aaaaaaaaaaaaaaaaaaaaaaaa!', V: 'x' }]); setJournal([], {}, false);
[['U = /(a+)+$/', 1], ["T = O'Brien and U=/(a+)+$/ and V = 'x'", 1], ["T = O'Brien and U = /(a+)+$/ and V = 'x'", 1], ['(U=/(a+)+$/ or T = 1)', 1], ["T = Don't and U!=/(a|a)*$/ and V != 'y'", 1], ["('a' or U=/(a+)+$/)", 1], ["T = O'Brien and U=/^aa/ and V = 'x'", 0], ["T = O'Brien and V = 'x'", 0]]
  .forEach(function (c) { ok('VL ' + c[0], !!_pnbVlRxRisky(c[0]) === !!c[1]); });
ok('VL-lt', _pnbVlPadLt("T = O'Brien and U <b and V = '<c'") === "T = O'Brien and U < b and V = '<c'", _pnbVlPadLt("T = O'Brien and U <b and V = '<c'"));
// CX  a group's X on a column whose name reads as more than a name
''', 't2')
rt.run(r'''
var CXN = ['DIVISION AND DEPT', 'A<B', 'PI', 'DEPT AND', 'OR CODE', 'X (A) Y', 'SIZE 6"', "PI'S DEPT", '% IS NULL', 'AWARD TYPE'];
setRows(['x', 'y', 'z'].map(function (v, i) { var o = { ID: 'R' + (i + 1) }; CXN.forEach(function (n) { o[n] = v; }); return o; })); setJournal([], {}, false);
function band(hideCol) { var k = $; $ = function () { return { data: function () { var o = {}; Array.from(masterRowData[0].keys()).forEach(function (c, i) { o[c] = i; }); return o; } }; }; $.extend = k.extend;   // (2026-12-28, ncols) the journal's names are asked for through it
  try { XLINE } finally { $ = k; } return hideCol; }
CXN.forEach(function (c) { var n = band(c), f = PenumbraTiles.strip.add(n + " != 'x'", n + " != 'y'"), g = search(f); ok('CX ' + c, g === 'R3', f + ' ' + g); });
ok('CX plain', band('PI') === 'PI' && band('AWARD TYPE') === 'AWARD TYPE' && band('{X AND Y}') === '{X AND Y}' && band('DIVISION AND DEPT') === '{DIVISION AND DEPT}', [band('PI'), band('DIVISION AND DEPT')].join(' '));
'''.replace('XLINE', one(r'''(hideCol = _pnbFilterName\(hideCol, [^\n]*\) \|\| hideCol;|if \(/\^\[\^\{'"\][^\n]*columnRef\(hideCol\);)''')), 't3')
# LT  a chart's own filter, handed to the table's search ("View in table"), over random filters: the rows the chart keeps
random.seed(11)
ST = ['Active', 'Closed', "O'Neil", 'a and b', 'x (y)', '5', '7-9', 'A=B', 'Pending']
rows = [{'ID': 'R%d' % i, 'AWARD STATUS': random.choice(ST), 'T': random.choice(['a', 'b', 'STATUS', 'call']), 'AMOUNT': str(random.choice([1, 5, 20, 300])), 'A<B': str(random.choice([1, 5])), 'ACTIVE': '@@JSON' + json.dumps([{'STATUS': random.choice(ST), 'NEXT STEP': random.choice(['call', 'wait', 'or else']),
         'DUE': random.choice(['2026-01-15', '2026-03-02'])} for _ in range(random.choice([1, 1, 2]))])} for i in range(1, 25)]
C = ['STATUS', '{STATUS}', "'STATUS'", '"STATUS"', 'NEXT STEP', '{NEXT STEP}', "'NEXT STEP'", 'AWARD STATUS', '{AWARD STATUS}', 'T', 'AMOUNT', 'DUE', '{DUE}', 'DUE:ym', '{DUE:ym}', '{ACTIVE.STATUS}', 'ACTIVE.STATUS', '#', 'Status', '{next step}']
O = [' = ', ' != ', ' contains ', '=', '!=', ' ne ', ' eq ', ' <> ']; N = [' > ', ' < ', ' >= ', ' <= ', '>', '<=', ' = ', ' != ', ' gt ']
V = ["'Active'", 'Active', '"Closed"', "'a and b'", '//Active//', '//a and b//', '/act/', '!/act/', '/^(a|c)/', 'empty', "''", "O'Neil", "'x (y)'", '//x (y)//', "'STATUS'", 'STATUS', "'STATUS = 5'", '{STATUS}', '{AWARD STATUS}', "'A=B'", '//7-9//', 'call', "'or else'", '/[=<>]/']
def cond():
    if random.random() < .08: return random.choice(['Active', "'a and b'", 'call', '/act/', '!/act/', '> 5', "'STATUS'", 'STATUS'])
    c = random.choice(C)
    if random.random() < .05: return "'A<B'" + random.choice([' = ', ' != ', ' > ']) + '1'
    if c in ('AMOUNT', '#'): return c + random.choice(N) + random.choice(['5', '10', '20', '1-20'])
    if 'DUE' in c: return c + random.choice([' = ', ' != ']) + random.choice(["'Jan 2026'", '2026-03']) if ':ym' in c else c + random.choice(N) + random.choice(['2026-01-15', '3/2/2026', '2026', 'empty'])
    return c + random.choice(O) + random.choice(V)
def query(d=0): return ''.join((random.choice([' and ', ' or ', ' AND ']) if i else '') + ('(' + query(d + 1) + ')' if d < 2 and random.random() < .2 else cond()) for i in range(random.choice([1, 1, 2, 2, 3])))
rt.run('setRows(' + json.dumps(rows) + r'''); setJournal([{ key: 'st', type: 'text', label: 'Status' }, { key: 'ns', type: 'text', label: 'Next step' }, { key: 'due', type: 'date', label: 'Due' }], { st: { R1: 'Active', R2: 'Closed' }, ns: { R3: 'wait' }, due: { R1: '2026-03-02' } }, false);
function chart(q) { var p = safeParseFilter(q, cols()); return p.error ? 'ERR' : masterRowData.filter(function (m) { return evaluateParsedQuery(m, p.ast, cols()); }).map(function (m) { return m.get('ID'); }).join(',') || '(none)'; }
var QS = ''' + json.dumps([query() for _ in range(700)]) + r''', LB = [], LC = 0; QS.forEach(function (q) { var a = chart(q), t = _pnbLentText(q), g = search('(' + t + ')'); if (t !== q) LC++; if (a !== g) LB.push(q + ' -> ' + t + ' ' + a + ' / ' + g); });
ok('LT-random', !LB.length && LC > 200, LB.length ? LB.length + ': ' + LB.slice(0, 3).join(' | ') : QS.length + ' filters, ' + LC + ' written again');
ok('LT-untouched', _pnbLentText("T = 'a'  AND  AMOUNT>5") === "T = 'a'  AND  AMOUNT>5"); ok('LT-name', _pnbLentText('STATUS = Active') === '{ACTIVE.STATUS} = Active', _pnbLentText('STATUS = Active')); ok('LT-word', _pnbLentText('(Active) and STATUS = Closed') === '(Active) and {ACTIVE.STATUS} = Closed' && chart('(Active) and STATUS = Closed') === search(_pnbLentText('(Active) and STATUS = Closed')), _pnbLentText('(Active) and STATUS = Closed')); ok('LT-longer name', _pnbLentText('AWARD STATUS = Active') === 'AWARD STATUS = Active', _pnbLentText('AWARD STATUS = Active'));
print((FAIL ? 'RED' : 'GREEN') + ' pass ' + PASS + ' fail ' + FAIL);
''', 't4')
# (2026-12-25, setaside) SL  a combo or butterfly chart's series label: {COLUMN} is any column's name as it is written, brackets, points and signs too
rt = core.make(b)
rt.run(fn('_vizSeriesLabelTokens'), 'sl')
rt.run(r'''if (typeof decodeHtmlEntities === 'undefined') decodeHtmlEntities = function (x) { return String(x).replace(/&#0?39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&'); };
setRows([{ ID: 'R1', 'PROTOCOL NO.': 'P-1', 'R&D': 'Smith &amp; Co', 'RATE (%)': '26', "DEAN'S PICK": 'O&#039;Brien', FY: 'FY25' }, { ID: 'R2', 'PROTOCOL NO.': 'P-2', 'R&D': 'x', 'RATE (%)': '30', "DEAN'S PICK": 'y', FY: 'FY26' }]);
var rowDataMaps = masterRowData, NM = Array.from(masterRowData[0].keys());
[['{FY}', 'FY25'], ['{fy} total', 'FY25 total'], ['{PROTOCOL NO.}', 'P-1'], ['{R&D} / {RATE (%)}', 'Smith & Co / 26'], ["{Dean's pick}", "O'Brien"], ['{NO SUCH}', '{NO SUCH}'], ['plain', 'plain'], ['{}', '{}']]
  .forEach(function (c) { var g = _vizSeriesLabelTokens(c[0], null, NM); ok('SL ' + c[0], g === c[1], g); });
var g2 = _vizSeriesLabelTokens('{PROTOCOL NO.}', parseAdvancedQuery('FY = FY26', NM), NM); ok('SL with the series own filter', g2 === 'P-2', g2);
print((FAIL ? 'RED' : 'GREEN') + ' pass ' + PASS + ' fail ' + FAIL);''', 't6')
# QN off since the page opened: a page of its own
rt = core.make(b)
rt.run(r'''window._penumbraJournalHidden = true; setRows([['R1', 'Closed'], ['R2', 'Active'], ['R3', 'Active']].map(function (r) { return { ID: r[0], ACTIVE: '@@JSON[{"STATUS":"' + r[1] + '"}]' }; }));
setJournal([{ key: 'st', type: 'text', label: 'Status' }], { st: { R1: 'x' } }, false); window._penumbraJournalHidden = true;
var g = ['STATUS = Active', '{ACTIVE.STATUS} = Active', 'ACTIVE.STATUS != Active'].map(function (q) { return search(q); }); ok('QN off since the page opened', JSON.stringify(g) === JSON.stringify(['R2,R3', 'R2,R3', 'R1']) && window._penumbraJournalHidden === true, JSON.stringify(g));
print((FAIL ? 'RED' : 'GREEN') + ' pass ' + PASS + ' fail ' + FAIL);''', 't5')
