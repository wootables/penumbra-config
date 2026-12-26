# patch_opts.py on the page, without a browser (chakra.dll; ntsweep, 2026-12-23): the operators the filter builder reads, Quick actions' parts of a
# filter, an option once called Empty, an apostrophe at a word's end.   py -3 t/t_opts.py <absolute build>
import json, os, sys
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); sys.stdout.reconfigure(encoding='utf-8')
import core
b = os.path.abspath(sys.argv[1]).replace('\\', '/'); rt = core.make(b)
t = open(b + '/js/penumbra_palette.js', encoding='utf-8').read().replace('\r', ''); i = t.index('    function topLevelParts(t) {'); j = t.index('\n    }\n', i) + 6
rt.run(t[i:j] + r'''
setRows([['R1', '100', 'Open', 'x'], ['R2', '3', 'Closed', 'y'], ['R3', '7', 'Open', '']].map(function (r) { return { ID: r[0], AMOUNT: r[1], STATUS: r[2], 'AWARD TYPE': r[3] }; }));
setJournal([{ key: 'nextstep', type: 'text', label: 'Next step' }, { key: 'due', type: 'date', label: 'Due' }], { nextstep: { R1: 'Call', R2: 'Draft->Final' }, due: { R1: '2026-11-05', R2: '2026-12-01' } }, false);
var API = window._penumbraSearchAPI; API.parseQuery = function (q, c) { return parseAdvancedQuery(String(q || ''), c || []); }; API.getBucketVariants = function () { return []; };
// OB  a condition opened in the filter builder and applied untouched finds the rows it found
function again(q) { return window._sbSplit(q).map(function (f) { var r = SB.parseCondition(f.text), c = r.column ? SB.resolveColumn(r.column) || (r.column.indexOf(':') > 0 ? r.column : '') : '';
  return (f.joiner ? ' ' + f.joiner + ' ' : '') + ((r.values && r.values.length) ? f.text : SB.conditionToSyntax(c, r.operator, String(r.value || ''))); }).join(''); }
['=', '==', '!=', '<>', '>', '<', '>=', '<=', ' eq ', ' ne ', ' gt ', ' lt '].forEach(function (o) {
  var bad = [];
  ['AMOUNT', '{AMOUNT}', '"AMOUNT"', 'Due', '{Due}', 'STATUS', '{AWARD TYPE}', 'AWARD TYPE', '{Next step}', 'Next step', 'Due:ym'].forEach(function (c) {
    var v = /AMOUNT/.test(c) ? '7' : /Due/.test(c) ? (/ym/.test(c) ? '2026-11' : '2026-11-20') : /STATUS/.test(c) ? 'Open' : /AWARD/.test(c) ? 'x' : 'Call';
    [0, 1].forEach(function (sp) { if (/ /.test(o) && sp) return; var q = c + (sp ? ' ' + o + ' ' : o) + v, k = search(q), x = again(q), k2 = search(x); if (k !== k2) bad.push(q + ' ' + k + ' saved as ' + x + ' ' + k2); });
  });
  ok('OB' + (/ /.test(o) ? o.replace(/ /g, '-').replace(/-$/, '') : ' ' + o), !bad.length, bad.slice(0, 3).join('; '));
});
[['AMOUNT>=7', 'AMOUNT', '7'], ['STATUS<>Open', 'STATUS', 'Open'], ['Due ne 2026-11-20', 'Due', '2026-11-20'], ['No such>=7', '', 'No such>=7'], ["TITLE = 'a>=b'", 'TITLE', 'a>=b'], ['Open', '', 'Open']].forEach(function (c) {
  var r = SB.parseCondition(c[0]); ok('OB-read ' + c[0], (r.column || '').toUpperCase() === c[1].toUpperCase() && String(r.value).replace(/^'|'$/g, '') === c[2], JSON.stringify(r)); });
// QA  Quick actions' "part of the filter" list
setRows([{ ID: 'R1', PI: "O'Brien", AMOUNT: '10', STATUS: 'Open' }, { ID: 'R2', PI: "O'Brien", AMOUNT: '3', STATUS: 'Closed' }, { ID: 'R3', PI: 'Lee', AMOUNT: '10', STATUS: 'Open' }]); setJournal([], {}, false);
[["PI = O'Brien and AMOUNT > 5", 2], ["AMOUNT > 5 and PI = O'Brien", 2], ["PI = O'Brien or STATUS = Open", 2], ["PI = 'O and B' and STATUS = Open", 2], ["STATUS='x and y' and AMOUNT > 5", 2], ["('a and b' or PI = Lee) and STATUS = Open", 2],
 ['PI = "O\'Brien and Co" and AMOUNT > 5', 2], ["PI = O'Brien and TITLE = 'a and b' and AMOUNT > 5", 3], ["PI = O'Brien", 1]].forEach(function (c) { var p = topLevelParts(c[0]); ok('QA ' + c[0], p.length === c[1], JSON.stringify(p)); });
// EM  an option once called Empty; //an old name//
setRows([{ ID: 'R1', T: 'a' }, { ID: 'R2', T: 'b' }, { ID: 'R3', T: 'c' }]);
setJournal([{ key: 'st', type: 'pick', label: 'Status', options: [{ id: 'o1', label: 'ROI<10%', oldLabels: ['ROI<5%', 'Empty'] }, { id: 'o2', label: 'Done', oldLabels: ['Fin'] }] }], { st: { R1: 'o1', R2: 'o2' } }, true);
[['Status = empty', 'R3'], ['Status != empty', 'R1,R2'], ['{Status} = empty', 'R3'], ["Status = 'Empty'", 'R3'], ['Status = //Empty//', 'R1'], ['Status = //ROI<10%//', 'R1'], ['Status = //ROI<5%//', 'R1'], ['Status != //ROI<5%//', 'R2,R3'], ["Status = 'ROI<5%'", 'R1'], ['Status = Fin', 'R2'],
 ['Status = //Fin//', 'R2']].forEach(function (c) { var g = search(c[0]); ok('EM ' + c[0], g === c[1], g); });
// AP  an apostrophe at a word's end opens no quote
setRows([{ ID: 'R1', PI: "Trustees'", TITLE: '<30' }, { ID: 'R2', PI: "Trustees'", TITLE: 'x' }, { ID: 'R3', PI: "O'Brien", TITLE: 'Costs > 5' }, { ID: 'R4', PI: "5' pipe", TITLE: 'a=b' }]); setJournal([{ key: 'ns', type: 'text', label: 'Next step' }], { ns: { R1: 'a > b' } }, false);
[["PI = Trustees' and TITLE '<30'", 'R1'], ["PI = Trustees' and TITLE = '<30'", 'R1'], ["PI = O'Brien and TITLE 'Costs > 5'", 'R3'], ["PI = Trustees' and {Next step} 'a > b'", 'R1'], ["TITLE '<30' and PI = Trustees'", 'R1'], ["{Next step} = 'a > b' and PI = Trustees'", 'R1'],
 ["PI = \"5' pipe\" and TITLE = 'a=b'", 'R4']].forEach(function (c) { var g = search(c[0]); ok('AP ' + c[0], g === c[1], g); });
print((FAIL ? 'RED' : 'GREEN') + ' pass ' + PASS + ' fail ' + FAIL);
''', 't')
