# table-5 (= integrations-2) without a browser: the counts beside the filter - a strip's chips, a heading's list, the builder's line -
# against the rows the search keeps, with the page's own code in chakra.      py -3 t_counts.py [--dir <build>]
import sys, os
HERE = os.path.dirname(os.path.abspath(__file__)).replace('\\', '/')
sys.path.insert(0, HERE)
import core
from core import h
build = sys.argv[sys.argv.index('--dir') + 1] if '--dir' in sys.argv else HERE + '/wb'
rt = core.make(build)
src = h.text('js/main.js')
FNS = ['_pnbFsLib', '_pnbFsParseArgs', '_pnbFsState', '_pnbFsCompose', '_pnbFsCellText', '_pnbFsColumns', '_pnbFsNestedSrc', '_pnbFsRangeKinds', '_pnbFsAuthoredCounts', '_pnbFsCountFields', '_pnbFsGroups',
       'penumbraHasCopies', 'penumbraCopiesPrep', 'groupDelimPieces', 'penumbraTakeSrcModifier', '_previewGroupedAggMatch', '_aggregateValues', 'splitGroupSummaryQuery', '_compareGroupSummary', 'matchesGroupSummary',
       'getGroupSummaryLabel', '_pnbGroupAggColLabel', 'penumbraGroupAggHeaderName', 'penumbraSummaryAccumulator', '_groupAggRegistryType', 'penumbraIsToggleColumn']
NEW = ['_pnbFsParseCols', '_pnbFsJournalSig', '_pnbFsJournalChanged', '_pnbFsReadsJournal', '_pnbJournalBandOf', '_pnbJournalAggText']   # this round's; not in the build before it
NEW += ['_pnbGroupSummaryTextTest', '_pnbGroupLevelName']   # the grouping worker's, where that patch is in too
NEW += ['_pnbStepCondition']   # (2026-12-28, lastquote) the strip reads its conditions through it
have = lambda n: ('function %s(' % n) in src
# countMatchingRows is a method of the search API's object
L = src.replace('\r', '').split('\n')
a = [i for i, x in enumerate(L) if x.strip().startswith('countMatchingRows: function')]; assert len(a) == 1, a
b = next(i for i in range(a[0], a[0] + 400) if L[i].rstrip() in ('        },', '        }'))
body = '\n'.join(L[a[0]:b + 1]).rstrip().rstrip(',')
rt.run(r'''
var performance = { now: function () { return 0; } }; $.extend = function () { return Object.assign.apply(Object, arguments); };
var IDX = {}, BOX = '', GROUPED = false, GROUPS = 0, currentGroupingColumn = null, currentGroupAgg = null, currentPivotSettings = null, pivotMasterDataSource = null;
$ = (function (o) {
  var f = function (s) { var q = o(s);
    if (s === '#resultsTable') q.data = function () { return IDX; };
    if (s === '#pivot-output-container') q.is = function () { return false; };
    if (s === '#tableSearch') q.val = function () { return BOX; };
    if (s === '#groupedResultsContainer') { q.is = function () { return GROUPED; }; q.data = function () { return masterRowData.length; }; }
    if (/group-wrapper/.test(String(s))) q.length = GROUPS;
    return q; };
  Object.assign(f, o); return f;
})($);
var _pnbFsMemo = null, _pnbFsJournalVer = 0, _pnbFsRangeMemo = { rows: null, info: Object.create(null) };
function _pnbFsOffReason() { return ''; } function _pnbFsPivot() { return null; } function _pnbFsFragIsAgg() { return false; } function _pnbOwnRowCount() { return masterRowData.length; }
function _pnbCopiesNumbered(r, i) { r.set('#', String(i + 1)); return r; } function _previewPivotAggMatch() { return null; }
''', 'env')
# ...and it asks penumbraConditionQuotes, whose patterns chakra cannot read: a stand-in as in t_rev4.py, which gives these filters back as they are and stops at one that it would change
if have('_pnbStepCondition'): rt.run(r'function penumbraConditionQuotes(s) { var r = s.replace(/(^|[^A-Za-z0-9\u0080-\uffff])(?:"[^"]*"|\x27[^\x27]*\x27(?![A-Za-z0-9\u0080-\uffff]))/g, "$1").replace(/[A-Za-z0-9\u0080-\uffff]\x27(?=[A-Za-z0-9\u0080-\uffff])/g, ""); if (/\\["\x27]|["\x27]/.test(r)) throw new Error("quote marks: " + s); return s; }', 'cq')
rt.run(h.lift([n for n in FNS if have(n)] + [n for n in NEW if have(n)]) + '\n' + h.lift(['_GROUP_AGG_LABELS', 'PENUMBRA_SUMMARY_TYPES', 'PENUMBRA_GROUP_AGG_DATE_FORMATS'], kind='var').replace('const ', 'var ') + '\nvar API = { ' + body + ' };\n', 'counts')
rt.run(r'''
var rows = [], i; for (i = 1; i <= 24; i++) rows.push({ ID: 'R' + i, PI_NAME: ['Adams', 'Baker', 'Clark', 'Dunn'][i % 4], COLLEGE: i <= 14 ? 'Ag' : 'Eng', AMOUNT: String(i * 100) });
setRows(rows); Object.keys(rows[0]).forEach(function (k, j) { IDX[k] = j; });
var ns = {}, ow = {}, due = {}; [1, 2, 3, 18].forEach(function (k) { ns['R' + k] = 'Call the PI'; }); [4, 19].forEach(function (k) { ns['R' + k] = 'Draft it'; });
[1, 2, 18, 19, 20].forEach(function (k) { ow['R' + k] = '00' + k + '\u001FLee, Ann'; }); for (i = 1; i <= 20; i++) due['R' + i] = '2026-' + ('0' + (1 + i % 12)).slice(-2) + '-15';
var DEFS = [{ key: 'nextstep', type: 'text', label: 'Next step' }, { key: 'owner', type: 'lookup', label: 'Owner', source: 'P.N:I' }, { key: 'due', type: 'date', label: 'Due' }];
setJournal(DEFS, { nextstep: ns, owner: ow, due: due }, true);
function kept(q) { var s = q ? search(q) : 'all'; return s === 'all' ? masterRowData.length : (s === '(none)' ? 0 : s.split(',').length); }
function per(q, col) { var o = {}; masterRowData.forEach(function (m) { o[m.get(col)] = 0; }); Object.keys(o).forEach(function (v) { o[v] = kept((q ? '(' + q + ') and ' : '') + col + " = '" + v + "'"); }); return o; }
function chips(args, box) { var g = _pnbFsGroups(_pnbFsParseArgs(args), box).groups[0], o = {}; g.values.forEach(function (v) { o[v.v] = v.n; }); return o; }
function j(x) { return JSON.stringify(x); }
function sameo(a, b) { return Object.keys(b).every(function (k) { return a[k] === b[k]; }); }
var QS = ["Next step = 'Call the PI'", "{Next step} = 'Call the PI'", 'Owner != empty', 'Owner contains lee', "Owner = 'Lee, Ann'", 'Next step contains call', 'Due < 2026-06-30', 'Next step set by = lee', "AMOUNT > 500 and Next step = empty"], bad = [];
QS.forEach(function (q) { var c = chips(['College|COLLEGE'], q), w = per(q, 'COLLEGE'); if (!sameo(c, w)) bad.push(q + ': chips ' + j(c) + ', the rows ' + j(w)); });
ok('C-strip', !bad.length, bad.length ? bad.length + ' of ' + QS.length + ' wrong: ' + bad.slice(0, 4).join(' | ') : QS.length + ' filters');
// a value set in a cell, with the box as it was
var q0 = "{Next step} = 'Call the PI'", c1 = chips(['College|COLLEGE'], q0); ns.R20 = 'Call the PI'; ns.R21 = 'Call the PI'; setJournal(DEFS, { nextstep: ns, owner: ow, due: due }, true);
if (typeof _pnbFsJournalChanged === 'function') _pnbFsJournalChanged();
var c2 = chips(['College|COLLEGE'], q0), w2 = per(q0, 'COLLEGE');
ok('C-after-a-value', sameo(c2, w2) && c2.Eng === 3, 'before ' + j(c1) + ', after ' + j(c2) + ', the rows ' + j(w2));
// buttons with a condition on a journal column
var bt = _pnbFsGroups(_pnbFsParseArgs(['Mine|*', "+To call|Next step = 'Call the PI'", '+Owned|Owner != empty']), '').groups[0], bn = (bt.buttons || []).map(function (x) { return x.n; });
ok('C-buttons', j(bn) === j([kept("Next step = 'Call the PI'"), kept('Owner != empty')]), j(bn) + ' rows ' + kept("Next step = 'Call the PI'") + ', ' + kept('Owner != empty'));
// (review) which filters make a strip count again after a value changed: one that reads a journal column on either side
var rd = [['Owner = x', 1], ['PI_NAME = {Owner}', 1], ["PI_NAME = '{Next step}'", 1], ['COLLEGE = Ag and PI_NAME != {Owner}', 1], ['Lee', 1], ['PI_NAME = {COLLEGE}', 0], ['PI_NAME = Lee', 0], ['AMOUNT > 5', 0], ['', 0]].filter(function (x) { return typeof _pnbFsReadsJournal !== 'function' || _pnbFsReadsJournal([x[0]]) !== !!x[1]; });
ok('C-reads', !rd.length, rd.map(function (x) { return x[0]; }).join(' | '));
// the builder's line: groups by a journal column, by any of its names; a summary of one
function jv(m, n) { var r = window.Penumbra.journalSearchColumnValue(m, n); return (r && r.value) || '[Blank]'; }
function real(q, f, all) { var p = q ? parseAdvancedQuery(q, cols()) : null, s = {}, n = 0; masterRowData.forEach(function (m) { if (!all && p && !evaluateParsedQuery(m, p, cols(), false)) return; n++; s[f(m)] = 1; }); return [n, Object.keys(s).length]; }
GROUPED = true; bad = [];
[['Next step', 'NEXT STEP'], ['__JOURNAL_FIELD__nextstep', 'NEXT STEP'], ['Owner', 'OWNER'], ['PI_NAME', null]].forEach(function (g) {
  currentGroupingColumn = g[0]; currentGroupAgg = null; var f = function (m) { return g[1] ? jv(m, g[1]) : m.get(g[0]); }; GROUPS = real('', f, true)[1];
  ['COLLEGE = Ag', 'AMOUNT > 1200', "Next step = 'Call the PI'", 'Owner = empty'].forEach(function (q) { var r = API.countMatchingRows(q), w = real(q, f); if (r.matching !== w[0] || r.groups !== w[1] || r.totalGroups !== GROUPS) bad.push('by ' + g[0] + ', ' + q + ': says ' + r.matching + ' in ' + r.groups + ' of ' + r.totalGroups + ', right ' + w.join(' in ') + ' of ' + GROUPS); }); });
ok('C-builder-groups', !bad.length, bad.length ? bad.length + ' wrong: ' + bad.slice(0, 3).join(' | ') : '4 groupings, 4 filters');
ns.R22 = 'Draft it'; setJournal(DEFS, { nextstep: ns, owner: ow, due: due }, true);
currentGroupingColumn = 'PI_NAME'; GROUPS = 4; currentGroupAgg = { type: 'count', column: 'Next step' }; bad = [];
var per4 = {}; masterRowData.forEach(function (m) { var k = m.get('PI_NAME'); per4[k] = (per4[k] || 0) + (jv(m, 'NEXT STEP') === '[Blank]' ? 0 : 1); });
[1, 2, 3].forEach(function (n) { var w = Object.keys(per4).filter(function (k) { return per4[k] >= n; }).length, r = API.countMatchingRows(getGroupSummaryLabel() + ' >= ' + n); if (r.groups !== w) bad.push(getGroupSummaryLabel() + ' >= ' + n + ': says ' + r.groups + ', right ' + w); });
ok('C-builder-summary', !bad.length, bad.join(' | ') || j(per4));
// (2026-12-24) a Mode compared as its band shows it: an R&amp;D in the data is R&D there
setRows(rows.map(function (r) { return Object.assign({ AREA: r.PI_NAME === 'Adams' ? 'R&amp;D' : (r.PI_NAME === 'Baker' ? '@@HTML<b>Open</b>' : 'Closed') }, r); })); currentGroupAgg = { type: 'mode', column: 'AREA' }; bad = [];
[["= 'R&D'", 1], ["!= 'R&D'", 3], ['= Open', 1], ['= Closed', 2]].forEach(function (c) { var r = API.countMatchingRows(getGroupSummaryLabel() + ' ' + c[0]); if (r.groups !== c[1] || r.matching !== 6 * c[1]) bad.push(getGroupSummaryLabel() + ' ' + c[0] + ': says ' + r.matching + ' in ' + r.groups); });
ok('C-builder-mode', !bad.length, bad.join(' | ')); setRows(rows);
// the summary of a column whose name holds a sign, as the builder writes it (table-6)
setJournal([{ key: 'nextstep', type: 'text', label: 'Is it <30?' }], { nextstep: ns }, true); currentGroupAgg = { type: 'count', column: 'Is it <30?' };
var lq = SB.conditionToSyntax(getGroupSummaryLabel(), 'gte', '3'), lr = API.countMatchingRows(lq);
ok('C-builder-odd-name', lr.groups === 1 && lr.matching === 6, lq + ' says ' + lr.matching + ' in ' + lr.groups);
print('TOTAL pass=' + PASS + ' fail=' + FAIL);
''', 'checks')
