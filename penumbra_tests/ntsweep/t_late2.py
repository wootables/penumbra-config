# The filter values of patch_late.py on the page (ntsweep, 2026-12-23): py -3 t_late2.py <build>. The server's twin: t_late2.php.
import json, os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H)
import core
rt = core.make(sys.argv[1])
import h
rt.run(h.lift(['penumbraRouteDashSearch'] + (['penumbraDashGroupMissing'] if 'function penumbraDashGroupMissing(' in h.text() else [])), 'route')
rt.run('var CASES = ' + json.dumps(json.load(open(os.path.join(H, 'late2_cases.json'), encoding='utf-8'))) + ';', 'cases')
rt.run(r'''
setRows([{ ID: 'R1', QCOL: "Don't", TITLE: 'a=b', "DEAN'S NOTE": 'x' }, { ID: 'R2', QCOL: "Don't", TITLE: 'a = b', "DEAN'S NOTE": 'y' }, { ID: 'R3', QCOL: 'other', TITLE: 'a=b', "DEAN'S NOTE": 'x' }, { ID: 'R4', QCOL: "L'\u00e9t\u00e9", TITLE: 'p<q', "DEAN'S NOTE": '' }]);
CASES.apos.forEach(function (c) { var g = search(c[0]); ok('apos ' + c[0], g === c[1], g === c[1] ? '' : 'got ' + g + ' want ' + c[1]); });
setRows([{ ID: 'R1', AGE: '5', T: 'the empty box' }, { ID: 'R2', AGE: '', T: 'x' }, { ID: 'R3', AGE: '7', T: '' }]);
CASES.empty.forEach(function (c) { var g = search(c[0]); ok('empty ' + c[0], g === c[1], g === c[1] ? '' : 'got ' + g + ' want ' + c[1]); });
// the builder: STATE = OR and what follows it
[['STATE = OR and X = 1', '["STATE = OR","and:X = 1"]'], ['STATE = OR', '["STATE = OR"]'], ['STATE != or or X = 2', '["STATE != or","or:X = 2"]'], ['X = 1 and STATE contains AND and X = 1', '["X = 1","and:STATE contains AND","and:X = 1"]'],
 ['A = 1 or B = 2', '["A = 1","or:B = 2"]'], ['A = Oregon and B = 2', '["A = Oregon","and:B = 2"]'], ["A = 'x or y' and B = 2", '["A = \'x or y\'","and:B = 2"]'], ['A = or B = 2', '["A =","or:B = 2"]']].forEach(function (c) {
  var g = JSON.stringify(window._sbSplit(c[0]).map(function (p) { return (p.joiner ? p.joiner + ':' : '') + p.text; })); ok('split ' + c[0], g === c[1], g === c[1] ? '' : 'got ' + g);
});
// a quote, //...// or /.../ right behind an opening parenthesis
setRows([{ ID: 'R1', TITLE: 'Grant award', DEPT: '5', LINK: 'http://x.edu/a and b', NOTE: '' }, { ID: 'R2', TITLE: 'Final report', DEPT: '5', LINK: '', NOTE: '' }, { ID: 'R3', TITLE: 'award of a Grant', DEPT: '7', LINK: 'http://x.edu/a', NOTE: "Don't" }, { ID: 'R4', TITLE: 'He said "hi"', DEPT: '7', LINK: '', NOTE: 'a (b' }]);
CASES.paren.forEach(function (c) { var g = search(c[0]); if (g === '(none)') g = ''; if (c[1] === null) print('as   ' + c[0] + ' -> ' + g); else ok('paren ' + c[0], g === c[1], g === c[1] ? '' : 'got ' + g + ' want ' + c[1]); });
CASES.route.forEach(function (c) { var r = penumbraRouteDashSearch(JSON.stringify({ p: '', f: c[0] }), ['#', 'DEPT', 'AWARD_DATE', 'Due date', 'NEXT STEP', 'TITLE']), g = JSON.stringify([r.text, r.skipped.join('|')]), w = JSON.stringify([c[1], c[2]]);
  ok('route ' + c[0][c[0].length > 1 ? 1 : 0][1], g === w, g === w ? '' : 'got ' + g + ' want ' + w); });
var DCOLS = { all: ['#', 'DEPT', 'STATUS', 'NEXT STEP', 'COLLEGE', 'Due date', 'PROJECT STATUS', 'TITLE'], few: ['#', 'DEPT', 'TITLE'], status: ['#', 'DEPT', 'TITLE', 'STATUS'] };
CASES.dash.forEach(function (c) { ['all', 'few', 'status'].forEach(function (k, i) {   // (2026-12-25, setaside) the pieces t_dashjs.py says a dashboard sends
  var r = penumbraRouteDashSearch(JSON.stringify({ p: '', f: c[1] }), DCOLS[k]), g = JSON.stringify([r.text, r.skipped.join('|')]), w = JSON.stringify(c[2 + i]);
  ok('dash ' + k + ' ' + c[0], g === w, g === w ? '' : 'got ' + g + ' want ' + w); }); });
// the strip's and the dashboard's splitter, the builder's rows
[['("a) b" or c) and DEPT = 5', 2], ['LINK = //http://x.edu/a and b// and DEPT = 5', 2], ["X = Don't and Y='a and b'", 2], ['("Grant award" or "Final report") and DEPT = 5', 2], ['DEPT = 5', 1], ['TITLE = "a and b"', 1], ["(NOTE != '') and DEPT = 5", 2], ["(DEPT = 7 or NOTE != '') and (TITLE = '')", 2]].forEach(function (c) {
  var f = window.PenumbraTiles.splitSearch(c[0]).fragments.map(function (x) { return x.text; }), g = f.length === c[1] && f.join(' and ') === c[0]; ok('strip ' + c[0], g, g ? '' : 'got ' + JSON.stringify(f)); });
[['LINK = //http://x.edu/a and b// and DEPT = 5', 2], ["X = Don't and Y='a and b'", 2], ['LINK = //a and b// and DEPT = 5', 2]].forEach(function (c) {
  var f = window._sbSplit(c[0]).map(function (x) { return x.text; }), g = f.length === c[1] && f.join(' and ') === c[0]; ok('rows ' + c[0], g, g ? '' : 'got ' + JSON.stringify(f)); });
print((FAIL ? 'RED' : 'GREEN') + ' pass ' + PASS + ' fail ' + FAIL);
''', 't')
