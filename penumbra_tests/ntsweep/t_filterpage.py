# worker "filterpage", the checks that need no browser: the build's own parser, matcher, journal columns, filter builder and strip splitter
# in Windows' chakra.dll (h/core.py), then the server's reading of the same texts (t_filterpage.php).
#   py -3 t_filterpage.py [--dir <build>] [--only page|server]        ok / BUG lines, last line TOTAL pass=N fail=M
import sys, os, json, re, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE); OUT = os.environ.get('NT_OUT') or __import__('tempfile').gettempdir()
sys.stdout.reconfigure(encoding='utf-8')
a = sys.argv[1:]
build = os.path.abspath(a[a.index('--dir') + 1]) if '--dir' in a else os.path.join(HERE, 'wb')
import core
rt = core.make(build)
# values people type or pick (a data cell's tags are never read: <none> is checked in the text column alone)
VALS = ['Draft->Final', 'ROI>5%', 'ROI<5%', 'a=b', 'a!=b', 'a==b', 'x>', '->go', '=SUM(A1)', '>5', '<30', 'https://x.edu/f?web=1', 'http://x.edu', 'x//y', '//lead', 'trail//', '/home/x', '/home', '/x/', '/a b/c', 'x/',
        'Ask "Jane" if it\'s OK', 'say "hi"', "Don't wait", '"Hello"', "'Hello'", '"it\'s OK"', '5\'6"', "O'Brien", "O'Brien, Pat", 'Empty', 'empty', '{x}', '{Next step}', '{b}c', '{draft} of x', 'and', 'OR', 'NE', 'ne', 'contains',
        'eq', 'Smith, Jane', 'A | B', 'x (y)', '(waiting)', 'f(x)', '(a', 'a)', '(919)555', '(a)(b)', "(it's)", '5%', 'C# code', 'tab\there', 'a\\b', 'Exempt', 'Call the PI', 'a.b*c+d?', '^top$', '[1]', '#5', 'a, b; c', '!x', '!/x/', '100',
        '2026-05-01', 'Jos\u00e9']
# ...and the texts written today for ordinary ones: saved filters, links and presets are compared as text
SAME = {'Exempt': ['Exempt', 'Exempt', 'Exempt'], 'Call the PI': ["'Call the PI'", "'Call the PI'", "'Call the PI'"], 'Smith, Jane': ["'Smith, Jane'"] * 3, "Don't wait": ['"Don\'t wait"'] * 3, 'say "hi"': ["'say \"hi\"'"] * 3,
        "O'Brien": ["O'Brien"] * 3, '100': ['100'] * 3, '2026-05-01': ['2026-05-01'] * 3, '<30': ["'<30'"] * 3, '>5': ["'>5'"] * 3, 'a=b': ["'a=b'"] * 3, 'https://x.edu/f?web=1': ["'https://x.edu/f?web=1'"] * 3,
        'http://x.edu': ['http://x.edu'] * 3, 'x/': ['x/'] * 3, 'x (y)': ["'x (y)'"] * 3, '5%': ['5%'] * 3, 'C# code': ["'C# code'"] * 3, 'a\\b': ['a\\b'] * 3, 'A | B': ["'A | B'"] * 3, '#5': ['#5'] * 3, 'OR': ['OR', 'OR', "'OR'"]}
rt.run('var VALS = %s, SAME = %s;' % (json.dumps(VALS), json.dumps(SAME)), 'v')
rt.run(r'''
var REC = [], NREC = [], P = window.Penumbra;
function split(l) { return l === '(none)' ? [] : l.split(','); }
function has(l, w) { return split(l).indexOf(w) >= 0; }
function hid(q) { var k = split(search(q)); return masterRowData.map(function (m) { return m.get('ID'); }).filter(function (id) { return k.indexOf(id) < 0; }).join(',') || '(none)'; }
function put(vals) {
  setRows(vals.map(function (v, i) { return { ID: 'R' + (i + 1), PI_NAME: 'Lee', TITLE: 'Some title', QCOL: v }; }).concat([{ ID: 'RBLANK', PI_NAME: 'Lee', TITLE: 'Some title', QCOL: '' }]));
  var ns = {}; vals.forEach(function (v, i) { ns['R' + (i + 1)] = v; });
  setJournal([{ key: 'nextstep', type: 'text', label: 'Next step' }], { nextstep: ns }, false);
}
put(VALS);
// table-4: each value's three texts, the rows they keep, and the builder's reading of them
['Next step', 'QCOL'].forEach(function (col) {
  var b = { equals: [], notequals: [], contains: [], readback: [], again: [], split: [], and: [], same: [] }, tag = col === 'QCOL' ? 'data' : 'text', T2 = "{TITLE} = 'Some title'", T3 = 'TITLE != http://a.edu/x', T4 = "TITLE != O'Brien";
  VALS.forEach(function (v, i) {
    var w = 'R' + (i + 1), ref = /\s/.test(col) ? '{' + col + '}' : col, e = SB.conditionToSyntax(col, 'equals', v), ne = SB.conditionToSyntax(col, 'not_equals', v), c = SB.conditionToSyntax(col, 'contains', v);
    var ke = search(e), hn = hid(ne), kc = search(c);
    REC.push([col, v, w, e, ke, ne, hn, c, kc]);
    if (!has(ke, w)) b.equals.push(e + ' -> ' + ke);
    if (!has(hn, w) || split(hn).length > 2) b.notequals.push(ne + ' hides ' + (split(hn).length > 4 ? split(hn).length + ' rows' : hn));
    if (!has(kc, w)) b.contains.push(c + ' -> ' + kc);
    [[e, 'equals'], [ne, 'not_equals'], [c, 'contains']].forEach(function (x) {
      var r = SB.parseCondition(x[0]);
      if (r.operator !== x[1] || r.value !== v || String(r.column).toUpperCase() !== col.toUpperCase()) b.readback.push(x[0] + ' read as ' + r.operator + ' ' + r.value);
      if (SB.conditionToSyntax(r.column, r.operator, r.value) !== x[0]) b.again.push(x[0] + ' then ' + SB.conditionToSyntax(r.column, r.operator, r.value));
      // beside another condition: two for the filter, for the builder (rows) and for the strip (its chips). A bare "= and" / "= OR" the builder cuts in two, as before
      if (/^(?:and|or)$/i.test(v)) return;
      [T2, T3, T4].forEach(function (t) {
        [[x[0], t], [t, x[0]]].forEach(function (p) {
          var q = p.join(' and '), s = window._sbSplit(q).map(function (f) { return f.text; }), z = window.PenumbraTiles.splitSearch(q).fragments;
          if (s.length !== 2 || s[0] !== p[0] || s[1] !== p[1]) b.split.push('builder: ' + q);
          if (z && z.length !== 2) b.split.push('strip: ' + q);
        });
      });
    });
    if (search(e + ' and ' + T2) !== ke || search(T2 + ' and ' + e) !== ke) b.and.push(e);
    if (SAME[v]) [e, ne, c].forEach(function (x, k) { var want = ref + [' = ', ' != ', ' '][k] + SAME[v][k]; if (x !== want) b.same.push(x + ' was ' + want); });
  });
  for (var k in b) ok('V-' + tag + '-' + k, !b[k].length, b[k].length ? b[k].length + ': ' + b[k].slice(0, 12).join(' | ') : '');
});
put(['<none>', 'one']);
ok('V-text-tag', search(SB.conditionToSyntax('Next step', 'equals', '<none>')) === 'R1' && hid(SB.conditionToSyntax('Next step', 'not_equals', '<none>')) === 'R1', SB.conditionToSyntax('Next step', 'equals', '<none>'));
// typed by hand, a word keeps its meaning (columns whose lists were not read above: the builder keeps each)
put(['Exempt', 'x']); setJournal([{ key: 'ns2', type: 'text', label: 'Next step' }], { ns2: { R1: 'Call' } }, false); if (SB.clearAutocompleteCache) SB.clearAutocompleteCache();
ok('V-typed', SB.conditionToSyntax('Next step', 'equals', 'empty') === '{Next step} = empty' && SB.conditionToSyntax('QCOL', 'equals', '{FNAME}') === 'QCOL = {FNAME}' && SB.conditionToSyntax('QCOL', 'contains', '/^a|b$/') === 'QCOL /^a|b$/'
   && SB.conditionToSyntax('QCOL', 'equals', '"Smith"') === 'QCOL = "Smith"', [SB.conditionToSyntax('Next step', 'equals', 'empty'), SB.conditionToSyntax('QCOL', 'equals', '{FNAME}'), SB.conditionToSyntax('QCOL', 'contains', '/^a|b$/')].join(' | '));
// the splitter over filters typed by hand
var bs = [];
[["STATUS='Open and shut' or STATUS=\"x or y\"", 2], ["{My and Col} = 1 and X = 2", 2], ["TITLE /a and b/ and X = 1", 2], ["TITLE = //a and b// or X = 1", 2], ["NAME=\"it's and that\" and X=1", 2], ["D >= 1/1/2026 and D <= 2/2/2026 or N = 'a and b'", 3],
 ["PI = O'Brien and {TITLE} = 'Some title'", 2], ["PI's answer = 'x and y'", 1], ["LINK = http://a.edu and LINK2 = http://b.edu", 2], ["(A = 'x' or B = 'y and z')", 2], ["X = '5 and 6' and Y = 5'6\" and Z = 'a or b'", 3]].forEach(function (x) { var n = window._sbSplit(x[0]).length; if (n !== x[1]) bs.push(n + ' for ' + x[1] + ': ' + x[0]); });
ok('V-typed-split', !bs.length, bs.join(' | '));

// table-6, integrations-3: a journal column's name as the filter reads it
if (!P.filterColName) ok('N-rule', false, 'no filterColName');
else {
  var bad = [], n = 0, own = [];
  setRows([{ ID: 'R1', PI_NAME: 'Lee', TITLE: 't1', SUBT: '@@JSON[{"NEST":"n1"}]' }, { ID: 'R2', PI_NAME: 'Kim', TITLE: 't2', SUBT: '@@JSON[{"NEST":"n2"}]' }, { ID: 'R3', PI_NAME: 'Kim', TITLE: 't3', SUBT: '@@JSON[]' }]);
  ['Next step', 'Due', "PI's answer", 'Cost "real"', 'A/B', 'A/B/C', 'R&D', '50% done', 'Step #2', 'Due (est)', 'Next, step', 'a - b', 'Is it done?', 'Q<4', 'x=y', 'and', 'Contains', 'Not', 'Due:ym', 'FY 26', '2nd check', 'Step.two', 'na_me', 'Two  spaces',
   'Caf\u00e9', 'TITLE', 'NEST', 'a "b" \'c\'', '//x//', '#', 'x:y', 'Done!', 'eq', 'empty', 'OR', '[x]', 'Lee\'s "x"', '{x}', 'Done {y,n}', 'a {b} c', '>= 5'].forEach(function (l) {
    setJournal([{ key: 'k1', type: 'text', label: l, oldLabels: ['Todo'] }], { k1: { R1: 'v', R2: 'a=b' } }, true);
    var c = P.filterColName('__JOURNAL_FIELD__k1'), by = P.filterColName('__JOURNAL_BY__k1');
    var got = [search(c + ' = //v//'), search(c + " != 'v'"), search(c + ' != "v"'), search(c + ' = empty'), search(c + ' v'), search(c + " = 'a=b'"), search(by + ' = //lee//')].join(';');
    if (got !== 'R1;R2,R3;R2,R3;R3;R1;R2;R1,R2') bad.push(l + ' as ' + c + ': ' + got);
    if (P.filterColName('__JOURNAL_FIELD__K1') !== c || P.filterColName('Todo') !== c) bad.push(l + ': another name gives another text');
    if (c.indexOf('{__JOURNAL') !== 0) NREC.push([l, c + ' = //v//', c + ' != //v//', by + ' = //lee//']); else own.push(l);
    n++;
  });
  // the internal name (this page alone reads it) only where the label is taken or no quotes hold it (NEST: a nested table's column;
  // with the matching worker's patch in, the journal's column has the name and the label will do)
  ok('N-own', own.filter(function (l) { return l !== 'NEST'; }).join(' ') === 'TITLE a "b" \'c\' Lee\'s "x" {x} Done {y,n}', own.join(' '));
  ok('N-labels', !bad.length && n === 41, bad.join(' | ') || n + ' labels');
  setJournal([{ key: 'k1', type: 'date', label: 'Due date', oldLabels: ['Deadline'] }, { key: 'k2', type: 'date', label: 'Due', oldLabels: [] }], { k1: { R1: '2026-11-05', R2: '2026-12-01' }, k2: { R1: '2026-11-05' } }, true);
  var f = ['__JOURNAL_FIELD__k1', 'Deadline', 'Due', 'Deadline:ym', 'Due:ym', 'TITLE', 'PROTOCOL TYPE', '__JOURNAL_BY__k1'].map(function (x) { return P.filterColName(x); }).join(' ');
  ok('N-forms', f === '{Due date} {Due date} Due {Due date:ym} Due:ym TITLE PROTOCOL TYPE {Due date set by}', f);
  ok('N-period', search("{Due date:ym} != 'Nov 2026'") === 'R2,R3' && search("{Deadline:ym} = 'Nov 2026'") === 'R1', search("{Due date:ym} != 'Nov 2026'"));
}

// ...the builder's: a name with a sign, a brace or a quote at an end, of a journal column or of the data
var bn = [];
['Is it <30?', 'Q<4', 'x=y', 'Draft => sent', '"Big" deal', "Say 'yes'", "It's <30", 'Is {x} ok', '% >90'].forEach(function (l) {
  ['journal', 'data'].forEach(function (k) {
    setRows([['R1', 'v'], ['R2', 'other v'], ['R3', '']].map(function (x) { var o = { ID: x[0], TITLE: 't' }; if (k === 'data') o[l.toUpperCase()] = x[1]; return o; }));
    setJournal(k === 'journal' ? [{ key: 'k1', type: 'text', label: l }] : [], k === 'journal' ? { k1: { R1: 'v', R2: 'other v' } } : {}, false);
    var c = k === 'data' ? l.toUpperCase() : l;
    [['equals', 'R1'], ['not_equals', 'R2,R3'], ['contains', 'R1,R2'], ['is_empty', 'R3']].forEach(function (o) {
      var q = SB.conditionToSyntax(c, o[0], o[0] === 'is_empty' ? '' : 'v'), r = SB.parseCondition(q), s = window._sbSplit(q + ' and TITLE = t').length;
      if (search(q) !== o[1] || r.column !== c || r.operator !== o[0] || s !== 2) bn.push(k + ' ' + q + ' -> ' + search(q) + ', read as ' + r.column + ' ' + r.operator + ', ' + s + ' conditions');
    });
  });
});
ok('N-builder', !bn.length, bn.length ? bn.length + ' wrong: ' + bn.slice(0, 4).join(' | ') : '');

// table-7: the who / when columns under a column's old names
setRows([{ ID: 'R1', TITLE: 'a' }, { ID: 'R2', TITLE: 'b' }, { ID: 'R3', TITLE: 'c' }, { ID: 'R4', TITLE: 'd' }]);
var defs = [{ key: 'ns', type: 'text', label: 'Next step', oldLabels: ['Todo', 'Step'] }, { key: 'st', type: 'pick', label: 'Progress', oldLabels: ['Stage'], options: [{ id: 'o1', label: 'Done' }] }, { key: 'due', type: 'date', label: 'Due', oldLabels: ['Deadline'] },
  { key: 'rev', type: 'lookup', label: 'Reviewer', oldLabels: ['Owner'] }, { key: 'x', type: 'text', label: 'Step set by', oldLabels: [] }];
setJournal(defs, { ns: { R1: 'Call' }, st: { R2: 'o1' }, due: { R3: '2026-12-25' }, rev: { R4: '001\u001fSmith, Jane' }, x: { R3: 'lee' } }, true);
var bo = [];
[['Todo set by', 'Next step set by', 'R1'], ['Stage by', 'Progress by', 'R2'], ['Deadline set by', 'Due set by', 'R3'], ['Owner set by', 'Reviewer set by', 'R4']].forEach(function (t) {
  [['= lee', t[0], t[1]], ['!= empty', t[0].replace(/ by$/, ' on'), t[1].replace(/ by$/, ' on')]].forEach(function (q) {
    var o = search('{' + q[1] + '} ' + q[0]), n = search('{' + q[2] + '} ' + q[0]);
    if (o !== t[2] || n !== t[2]) bo.push(q[1] + ' ' + q[0] + ' -> ' + o + ', ' + q[2] + ' -> ' + n + ', want ' + t[2]);
  });
});
ok('O-rows', !bo.length, bo.join(' | '));
ok('O-inuse', search('{Step set by} = lee') === 'R3' && P.journalSentinelFor('Step set by') === '__JOURNAL_FIELD__x', search('{Step set by} = lee') + ' ' + P.journalSentinelFor('Step set by'));
var r7 = SB.parseCondition('{Todo set by} = lee');
ok('O-builder', r7.column === 'Next step set by' && r7.operator === 'equals' && r7.value === 'lee', r7.column + ' ' + r7.operator + ' ' + r7.value);
var gl = P.journalToggleGroupLabel('TODO SET BY');
ok('O-group', !!gl && gl(masterRowData[0]) === 'lee' && gl(masterRowData[1]) === '[Blank]', gl ? gl(masterRowData[0]) + ' ' + gl(masterRowData[1]) : 'no labeller');
setJournal(defs, { ns: { R1: 'Call' } }, false);
ok('O-off', !P.journalSentinelFor('Todo set by') && P.journalSentinelFor('Todo') === '__JOURNAL_FIELD__ns', String(P.journalSentinelFor('Todo set by')));
// (review) a filter typed in the box, opened in the builder and saved as it is: a row whose column the list does not hold opens as Any column
var API = window._penumbraSearchAPI, listOf = API.getColumnAutocompleteValues;
API.parseQuery = function (q, c) { return parseAdvancedQuery(String(q || ''), c || []); }; API.getBucketVariants = function () { return []; };
function noLists() { API.getColumnAutocompleteValues = function () { return null; }; SB.clearAutocompleteCache(); }
function lists() { API.getColumnAutocompleteValues = listOf; SB.clearAutocompleteCache(); }
function again(q) {
  return window._sbSplit(q).map(function (f) {
    var r = SB.parseCondition(f.text), c = r.column ? SB.resolveColumn(r.column) || (r.column.indexOf(':') > 0 ? r.column : '') : '';
    return (f.joiner ? ' ' + f.joiner + ' ' : '') + (r.values && r.values.length ? c + '<' + r.operator + ' ' + r.values.join('+') + '>' : SB.conditionToSyntax(c, r.operator, String(r.value || '')));
  }).join('');
}
setRows([{ ID: 'R1', AMOUNT: '100', STATUS: 'Open' }, { ID: 'R2', AMOUNT: '3', STATUS: 'Closed' }, { ID: 'R3', AMOUNT: '7', STATUS: 'Open' }]);
setJournal([{ key: 'due', type: 'date', label: 'Due', oldLabels: ['Deadline'] }, { key: 'ns', type: 'text', label: 'Next step' }], { due: { R1: '2026-11-05', R2: '2026-12-01' }, ns: { R1: 'Draft->Final', R3: 'a=b' } }, true); lists();
var bt = [];
['AMOUNT>5', 'AMOUNT<5', 'AMOUNT<>7', '"STATUS"=Open', "'STATUS'='Open'", '#>2', 'Due>2026-11-20', '{Due}>2026-11-20', 'Deadline<2026-11-20', 'Due:ym>2026-11', 'AMOUNT>5 and STATUS = Open', 'STATUS = Open or AMOUNT<5'].forEach(function (q) {
  var x = again(q), row = q.charAt(0) === '#';   // (the row number is the table's own: no rows for it here, so how it is read)
  if (row ? JSON.stringify(parseAdvancedQuery(x, cols())) !== JSON.stringify(parseAdvancedQuery(q, cols())) : (search(x) !== search(q) || search(q) === '(none)')) bt.push(q + ' saved as ' + x + ' (' + search(q) + ')');
});
// ...the same text from Quick actions' "Filter this report for" and a Jarvis step; a text that names no column is a phrase
[['AMOUNT>5', 'AMOUNT>5'], ['Draft->Final', "'Draft->Final'"], ['a=b', "'a=b'"], ['<30', "'<30'"], ['Smith, Jane', "'Smith, Jane'"]].forEach(function (x) { var y = SB.conditionToSyntax('', 'contains', x[0]); if (y !== x[1]) bt.push(x[0] + ' in any column: ' + y); });
ok('V-typed-nospace', !bt.length, bt.join(' | '));
// Any column with a sign before a pattern or a whole cell: read back as what it says, a ticked set as its values
var ba = [];
['!= /Open/', '!= //Open//', '= /Open/', '= //Open//', '!= /^Open$/', '= /^Open$/', '!= Open', '= Open', '> 5', '!= empty', '= empty', '!= /O.*n/'].forEach(function (q) { var x = again(q); if (search(x) !== search(q)) ba.push(q + ' (' + search(q) + ') saved as ' + x + ' (' + search(x) + ')'); });
['!= /^(?:Open|Closed)$/', '= /^(?:Open|Closed)$/', '!= /(?:Open|Closed)/'].forEach(function (q) { var r = SB.parseCondition(q), w = q.charAt(0) === '!' ? (q.indexOf('^') > 0 ? 'not_equals' : 'not_contains') : 'equals'; if (r.column || r.operator !== w || (r.values || []).join() !== 'Open,Closed') ba.push(q + ' read as ' + r.column + ' ' + r.operator + ' ' + (r.values || [])); });
ok('V-any-column', !ba.length, ba.join(' | '));
// "contains" of a value the filter reads as something else, saved again where the column's list no longer holds it (the cell changed, over 15,000 values)
var bp = [], odd = ['Empty', '{x}', '{Next step}', '{b}c', '/x/', '!/x/', '//', '"it\'s OK"', 'and', 'Draft->Final', 'x', 'more', 'Hello'];
setRows(odd.map(function (v, i) { return { ID: 'R' + (i + 1), QCOL: v }; }).concat([{ ID: 'RBLANK', QCOL: '' }])); setJournal([{ key: 'ns', type: 'text', label: 'Next step' }], { ns: odd.reduce(function (o, v, i) { o['R' + (i + 1)] = v; return o; }, {}) }, false);
['QCOL', 'Next step'].forEach(function (c) { odd.forEach(function (v) { ['contains', 'equals', 'not_equals', 'not_contains'].forEach(function (op) { lists(); var q = SB.conditionToSyntax(c, op, v), k = search(q); noLists(); var x = again(q); if (search(x) !== k) bp.push(q + ' saved as ' + x); }); }); });
lists();
// ...while a pattern typed after "contains" or without a sign stays the pattern
['QCOL contains /^x|more$/', 'QCOL /^x|more$/', 'QCOL = /^x|more$/', 'QCOL empty'].forEach(function (q) { var x = again(q); if (search(x) !== search(q)) bp.push(q + ' saved as ' + x); });
ok('V-unlisted', !bp.length, bp.length ? bp.length + ': ' + bp.slice(0, 6).join(' | ') : '');
// a recipient's detail in a whole cell: the scheduled run puts the person's own value there ("Physics Department"), so the text stays
var bd = [];
['QCOL = //{DEPT}//', 'QCOL != //{DEPT}//', 'QCOL = //{LNAME}, {FNAME}//', 'QCOL = //x{OUC}//', '{Next step} = //{ dept }//', '= //{EMAIL}//', 'QCOL = {OUC}', 'QCOL /^{OUCS}/'].forEach(function (q) {
  var x = again(q), run = function (s) { return s.replace(/\{ ?(?:dept|lname|fname|ouc|ouc?s|email) ?\}/gi, 'Hello'); };
  if (/\\\{/.test(x) || !/\{ ?[A-Z]+ ?\}/i.test(x) || (/\/\//.test(q) && !/\/\/.*\/\//.test(x)) || search(run(x)) !== search(run(q))) bd.push(q + ' saved as ' + x);
});
ok('V-detail', !bd.length, bd.join(' | '));
print('PAGE pass=' + PASS + ' fail=' + FAIL);
''', 'checks')
page = [int(rt.run('PASS', 'p')), int(rt.run('FAIL', 'f'))]
srv = [0, 0]
if '--only' not in a or a[a.index('--only') + 1] == 'server':
    texts = os.path.join(OUT, 't_texts_%d.json' % os.getpid())
    open(texts, 'w', encoding='utf-8').write(rt.run('JSON.stringify({ values: REC, names: NREC })', 'rec'))
    php = os.environ.get('NT_PHP') or '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
    r = subprocess.run([php + '/php.exe', '-n', '-d', 'extension_dir=' + php + '/ext', '-d', 'extension=mbstring', os.path.join(HERE, 't_filterpage.php'), build, texts], capture_output=True)
    out = r.stdout.decode('utf-8', 'replace'); print(out.strip()); os.remove(texts)
    m = re.search(r'TOTAL pass=(\d+) fail=(\d+)', out)
    srv = [int(m.group(1)), int(m.group(2))] if m else [0, 1]
print('TOTAL pass=%d fail=%d' % (page[0] + srv[0], page[1] + srv[1]))
sys.exit(1 if page[1] + srv[1] else 0)
