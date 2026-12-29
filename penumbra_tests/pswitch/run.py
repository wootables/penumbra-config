# =============================================================================
# PSWITCH SUITE (2026-12-12) - panel_switch('Label', CONTENT, 'Label', CONTENT, ...)
#
# The in-place carousel: 2 to 8 panels in one place, one on show (js/main.js "panel_switch()").
#   J*  engine A's parser, scanner, markers and wrap, lifted BY NAME from js/main.js (pnblift) into a page that
#       headless Edge runs, with the page-state helpers stubbed (the kept picks live in a plain object here).
#   B*  engine B's rule: stacked, each panel under its label.
#   X*  engine C (scheduled email): the PHP twin lifted from schedule_runner.php (never its main loop).
#   P*  parity: the same inputs through the JS and the PHP parser give the same panels or the same message.
#   S*  the hooks are where they must be (source checks on main.js, main.css, schedule_runner.php).
#
#   py -3 -I run.py                    the live tree
#   py -3 -I run.py --app <dir>        a stage tree (js/main.js, css/main.css, schedule_runner.php)
#   py -3 -I run.py --control --app <pre-change tree>   every check must be RED
#   py -3 -I run.py --mutants [--app <dir>]             each mutant must turn exactly its checks red
# Prints one line per check and RESULT: GREEN / RED. Stages into a pnb_psw_* folder under %TEMP% and removes it.
# =============================================================================
import json, os, subprocess, sys, tempfile, uuid

HERE = os.path.dirname(os.path.abspath(__file__))
LIB = os.path.join(os.path.dirname(HERE), '_lib')
if not os.path.isdir(LIB):
    LIB = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/penumbra_tests/_lib'
sys.path.insert(0, LIB)
import pnblift, pnbserve

LIVE = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
PHP = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/php.exe'
EXTRACT = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/penumbra_tests/parity/extract_engine_c.php'
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
BS = chr(92)

JS_FNS = ['_pnbPswReset', '_pnbPswOpensQuote', '_pnbPswCallEnd', '_pnbPswArgs', '_pnbPswQuoted', '_pnbPswParse',
          '_pnbPswInArgString', '_pnbPswScan', '_pnbPswMark', '_pnbPswStack', '_pnbPswSk', '_pnbPswMap', '_pnbPswPick',
          '_pnbPswWrite', '_pnbPswPrune', '_pnbPswWrap', '_pnbPswLinkRead', '_pnbPswSeed', 'htmlEncode']
JS_VARS = ['_PNB_PSW_KW', '_pnbPswReg', '_pnbPswCount', '_pnbPswSess']

# Inputs both parsers get (the text between the call's parentheses). No < & " ' in a label: the two engines
# escape those with different entities, and that is checked per engine (J9, X4).
PARITY = [
    "'A', vis('bar', 'X', 'Y'), 'B', vis('pie', 'X', 'it" + BS + "'s (x)')",
    "'small', 'A', <p>Hello, world. The award's total</p>, 'B', 'plain text, here', pill, vertical",
    "'A', count()",
    "'A', 'B', 'C'",
    "count(), 'A', 1",
    "'A', 1, 'a', 2",
    "'A', case(count() > 1, 'x', 'y'), sum(AMT), 'B', <b>z</b>,",
    '"Dollars", vis(' + "'map', 'S', 'A', '{" + '"m":"n"' + "}'), " + '"Count", 2',
    "'A', 1, 'B', 2, 'C', 3, 'D', 4, 'E', 5, 'F', 6, 'G', 7, 'H', 8, 'I', 9",
    "'', 1, 'B', 2",
    "'Wide', 1, 'B', 2",
    "'A', <span style='color: red'>x, y</span>, 'B', (1, 2)",
]

HARNESS = r'''<!doctype html><html><head><meta charset="utf-8"></head><body><pre id="out">PENDING</pre><script>window.onerror = function (m, src, l, c) { document.getElementById("out").textContent = "RESULTS_JSON:" + JSON.stringify({ R: [{ id: "JERR", pass: false, detail: "page error: " + m + " at " + l + ":" + c }] }); };</script><script>
var R = [];
function rec(id, pass, detail) { R.push({ id: id, pass: !!pass, detail: String(detail == null ? '' : detail).slice(0, 400) }); }
var out = document.getElementById('out');
try {
// ---- stubs for the page state the lifted code reads ----
var currentLoadedStateName = 'rpt';
var __place = 'rpt', __prefs = {}, __stored = 0, __myview = 0;
function _pnbChartMinPlace() { return __place; }
function _pnbChartMinSk(key) { return 'rpt|' + key; }
function _spPrefMap(name) { return __prefs; }
function _pnbColPrefsStore(p) { __prefs = p; __stored++; }
function _pnbMyViewSoon() { __myview++; }
var $ = { trim: function (s) { return String(s).trim(); } };
/*LIFTED*/
var CASES = /*CASES*/;
var show = function (x) { return x.error ? x.error : x.panels.map(function (p) { return p.label + '=>' + p.body; }).join(' ## ') + ' [' + x.mods.join(',') + '/' + x.orient + ']'; };
var parity = CASES.map(function (c) { var x = _pnbPswParse(c); return x.error ? { error: x.error } : { panels: x.panels.map(function (p) { return [p.label, p.body]; }) }; });
window.__parity = parity;

// J1 the plain call: two charts, an escaped apostrophe and a parenthesis inside a quoted argument
var a = _pnbPswParse(CASES[0]);
rec('J1', !a.error && a.panels.length === 2 && a.panels[0].body === "vis('bar', 'X', 'Y')" && /it\\'s \(x\)'\)$/.test(a.panels[1].body), show(a));
// J2 keywords anywhere, bare or quoted; loose HTML keeps its commas; an apostrophe in text opens no string; quoted content is unquoted
a = _pnbPswParse(CASES[1]);
rec('J2', !a.error && a.mods.join(',') === 'small,pill' && a.orient === 'vertical' && a.panels[0].body === "<p>Hello, world. The award's total</p>" && a.panels[1].body === 'plain text, here', show(a));
// J3 the messages
rec('J3', /at least 2 panels/.test(_pnbPswParse(CASES[2]).error || '') && /panel C has no content/.test(_pnbPswParse(CASES[3]).error || '')
    && /quoted label, then its content/.test(_pnbPswParse(CASES[4]).error || '') && /two panels are labelled/.test(_pnbPswParse(CASES[5]).error || '')
    && /at most 8 panels, got 9/.test(_pnbPswParse(CASES[8]).error || '') && /needs a label/.test(_pnbPswParse(CASES[9]).error || ''),
    [2, 3, 4, 5, 8, 9].map(function (i) { return _pnbPswParse(CASES[i]).error; }).join(' | '));
// J4 content of several arguments is joined back; a comma after the last argument adds nothing
a = _pnbPswParse(CASES[6]);
rec('J4', !a.error && a.panels[0].body === "case(count() > 1, 'x', 'y'), sum(AMT)" && a.panels[1].body === '<b>z</b>', show(a));
// J5 a keyword word cannot label a panel: 'Wide' is read as the keyword, so the content after it has no label
rec('J5', /quoted label, then its content - got 1\]/.test(_pnbPswParse(CASES[10]).error || ''), show(_pnbPswParse(CASES[10])));

// J6 engine A: markers round each panel's content, in order, numbered across switches; the registry holds the labels
_pnbPswReset();
var t = _pnbPswScan("x panel_switch('A', sum(AMT), 'B', <i>t</i>) y panel_switch('C', 1, 'D', 2, 'E', 3)", _pnbPswMark);
rec('J6', t === 'x __PSWP_START_0__ sum(AMT) __PSWP_END_0__ __PSWP_START_1__ <i>t</i> __PSWP_END_1__ y __PSWP_START_2__ 1 __PSWP_END_2__ __PSWP_START_3__ 2 __PSWP_END_3__ __PSWP_START_4__ 3 __PSWP_END_4__'
    && _pnbPswReg.length === 2 && _pnbPswReg[1].first === 2 && _pnbPswReg[1].labels.join() === 'C,D,E', t);
// J7 the wrap: track + panels, the first on show; nothing of the markers left
__prefs = {}; _pnbPswSess = Object.create(null);
var h = _pnbPswWrap(t.replace('sum(AMT)', '42'));
var box = document.createElement('div'); box.innerHTML = h;
var sws = box.querySelectorAll('.pnb-panel-switch');
var onOf = function (sw) { return Array.prototype.map.call(sw.querySelectorAll(':scope > .pnb-ps-panel'), function (p) { return p.classList.contains('is-on') ? 1 : 0; }).join(''); };
rec('J7', sws.length === 2 && h.indexOf('__PSWP_') === -1 && onOf(sws[0]) === '10' && onOf(sws[1]) === '100'
    && sws[0].getAttribute('data-ps-key') === 'ps|A|B' && sws[0].querySelectorAll('.pnb-ps-opt[role="tab"]').length === 2
    && sws[0].querySelector('.pnb-ps-opt.is-on').getAttribute('aria-selected') === 'true' && sws[0].querySelector('.pnb-ps-panel.is-on').textContent.trim() === '42'
    && /^x /.test(box.textContent) && / y /.test(box.textContent), onOf(sws[0] || box) + ' ' + h.slice(0, 200));
// J8 the kept pick: by label; a pick of the first panel is no pick; kept picks reorder-safe; this visit's pick where nothing can be kept
_pnbPswWrite('ps|A|B', 'B', false);
var k1 = JSON.stringify(__prefs), p1 = _pnbPswPick('ps|A|B', ['A', 'B']), p1r = _pnbPswPick('ps|A|B', ['B', 'A']), p1gone = _pnbPswPick('ps|A|B', ['A', 'Z']);
_pnbPswWrite('ps|A|B', 'A', true);
var k2 = JSON.stringify(__prefs);
__place = null; _pnbPswWrite('ps|A|B', 'B', false);
var k3 = JSON.stringify(__prefs), p3 = _pnbPswPick('ps|A|B', ['A', 'B']);
__place = 'rpt'; _pnbPswSess = Object.create(null);
rec('J8', k1 === '{"rpt":{"psw":{"ps|A|B":"B"}}}' && p1 === 1 && p1r === 0 && p1gone === 0 && k2 === '{}' && k3 === '{}' && p3 === 1, [k1, p1, p1r, p1gone, k2, k3, p3].join(' ; '));
// J9 a label is text: escaped in the track, the title and the panel's name
_pnbPswReset();
h = _pnbPswWrap(_pnbPswScan("panel_switch('A <b>&', 1, 'B', 2)", _pnbPswMark));
rec('J9', h.indexOf('<b>') === -1 && h.indexOf('A &lt;b&gt;&amp;') !== -1, h.slice(0, 300));
// J10 a switch inside a quoted argument of another call (an infobox payload) is left for that payload's own render
_pnbPswReset();
var ib = "action(infobox, 'T', \"raw|panel_switch('A', 1, 'B', 2)\") panel_switch('C', 1, 'D', 2) <p>It's a note: 'n roll</p> panel_switch('E', 1, 'F', 2)";
t = _pnbPswScan(ib, _pnbPswMark);
rec('J10', t.indexOf("\"raw|panel_switch('A', 1, 'B', 2)\"") !== -1 && _pnbPswReg.length === 2 && _pnbPswReg[0].labels.join() === 'C,D' && _pnbPswReg[1].labels.join() === 'E,F', t);
// J11 nested: found outermost first, both wrapped, the inner one inside the outer's first panel
_pnbPswReset();
h = _pnbPswWrap(_pnbPswScan("panel_switch('O1', <p>a</p> panel_switch('I1', x1, 'I2', x2, small), 'O2', <p>b</p>)", _pnbPswMark));
box.innerHTML = h;
var outer = box.querySelector('.pnb-panel-switch'), inner = outer && outer.querySelector('.pnb-ps-panel .pnb-panel-switch');
rec('J11', !!inner && outer.getAttribute('data-ps-key') === 'ps|O1|O2' && inner.getAttribute('data-ps-key') === 'ps|I1|I2' && inner.classList.contains('small') && h.indexOf('__PSWP_') === -1, h.slice(0, 200));
// J12 a branch not taken (its markers gone): that switch is left out, no marker reaches the page, the other is wrapped
_pnbPswReset();
t = _pnbPswScan("panel_switch('A', 1, 'B', 2) panel_switch('C', 3, 'D', 4)", _pnbPswMark);
h = _pnbPswWrap(t.replace(/__PSWP_START_0__ 1 __PSWP_END_0__ /, '').replace('__PSWP_END_1__', ''));
box.innerHTML = h;
rec('J12', box.querySelectorAll('.pnb-panel-switch').length === 1 && h.indexOf('__PSWP_') === -1, h.slice(0, 200));
// J13 twins get ~n keys; a kept pick for a switch the snippet no longer has is dropped as it draws
__prefs = { rpt: { psw: { 'ps|A|B': 'B', 'ps|A|B~1': 'B', 'ps|gone|x': 'x' }, other: 1 } };
_pnbPswReset();
h = _pnbPswWrap(_pnbPswScan("panel_switch('A', 1, 'B', 2) panel_switch('A', 3, 'B', 4)", _pnbPswMark));
box.innerHTML = h;
sws = box.querySelectorAll('.pnb-panel-switch');
rec('J13', sws.length === 2 && sws[1].getAttribute('data-ps-key') === 'ps|A|B~1' && onOf(sws[0]) === '01' && onOf(sws[1]) === '01'
    && JSON.stringify(__prefs) === '{"rpt":{"psw":{"ps|A|B":"B","ps|A|B~1":"B"},"other":1}}', JSON.stringify(__prefs));
// J16 (pswkey) the same switch in each branch of a case(): numbered among the ones drawn, so the branch on show
// has the plain key whichever it is and one pick serves them all; the keys of the branches not on show are kept
__prefs = { rpt: { psw: { 'ps|A|B': 'B', 'ps|A|B~2': 'B' } } };
_pnbPswReset();
t = _pnbPswScan("panel_switch('A', 1, 'B', 2) panel_switch('A', 3, 'B', 4) panel_switch('A', 5, 'B', 6)", _pnbPswMark);
h = _pnbPswWrap(t.replace(/__PSWP_START_0__ 1 __PSWP_END_0__ __PSWP_START_1__ 2 __PSWP_END_1__ /, '').replace(/ __PSWP_START_4__ 5 __PSWP_END_4__ __PSWP_START_5__ 6 __PSWP_END_5__/, ''));
box.innerHTML = h;
sws = box.querySelectorAll('.pnb-panel-switch');
rec('J16', sws.length === 1 && sws[0].getAttribute('data-ps-key') === 'ps|A|B' && onOf(sws[0]) === '01' && sws[0].querySelector('.pnb-ps-panel.is-on').textContent.trim() === '4'
    && JSON.stringify(__prefs) === '{"rpt":{"psw":{"ps|A|B":"B","ps|A|B~2":"B"}}}', (sws[0] ? sws[0].getAttribute('data-ps-key') : 'none') + ' ' + JSON.stringify(__prefs));
// J14 a call that never closes, and a longer name, stay as written
rec('J14', _pnbPswStack("panel_switch('A', (1, 'B', 2") === "panel_switch('A', (1, 'B', 2" && _pnbPswStack("subpanel_switch('A', 1, 'B', 2)") === "subpanel_switch('A', 1, 'B', 2)", '');
// J15 a link's list: only [key, label] pairs of sane length; seeded into the visit's entry
var lr = _pnbPswLinkRead([['ps|A|B', 'B'], ['x'], 'no', ['k', 5], [new Array(400).join('k'), 'B'], ['ps|C|D', 'D']]);
rec('J15', JSON.stringify(lr) === '[["ps|A|B","B"],["ps|C|D","D"]]' && JSON.stringify(_pnbPswSeed({ w: 1 }, lr)) === '{"w":1,"psw":{"ps|A|B":"B","ps|C|D":"D"}}' && _pnbPswSeed(null, []) === null, JSON.stringify(lr));
// B1 engine B: stacked, each panel under its label, the content left for the engine to resolve
var s = _pnbPswStack("x panel_switch('A', sum(AMT), 'B', <i>t</i>) y");
box.innerHTML = s;
rec('B1', box.querySelectorAll('.pnb-ps-stack-label').length === 2 && box.textContent.replace(/\s+/g, ' ') === 'x A sum(AMT) B t y' && s.indexOf('panel_switch') === -1, s);
window.__stack = CASES.map(function (c) { return _pnbPswStack('[' + 'panel_switch(' + c + ')' + ']'); });
} catch (e) { rec('JERR', false, e && (e.stack || e.message)); }
out.textContent = 'RESULTS_JSON:' + JSON.stringify({ R: R, parity: window.__parity || null, stack: window.__stack || null });
</script></body></html>'''

ENGINEC = r'''<?php
error_reporting(E_ALL & ~E_DEPRECATED);
require $argv[1];
// the chart worker's file is not lifted: no charts are asked for here, so its token pass has nothing to do
if (!function_exists('penumbra_vis_apply_tokens')) { function penumbra_vis_apply_tokens($t) { return $t; } }
$cases = json_decode(file_get_contents($argv[2]), true);
$R = array();
function rec($id, $pass, $detail) { global $R; $R[] = array('id' => $id, 'pass' => (bool)$pass, 'detail' => substr((string)$detail, 0, 400)); }
$parity = array();
foreach ($cases as $c) { $x = _snippet_psw_parse($c); $parity[] = isset($x['error']) ? array('error' => $x['error']) : array('panels' => $x['panels']); }
$stack = array();
foreach ($cases as $c) $stack[] = _snippet_unwrap_panel_switch('[panel_switch(' . $c . ')]');
// X1 every panel, each under its label, in the order written; the content left for the engine to resolve
$s = _snippet_unwrap_panel_switch("x panel_switch('A', sum(AMT), 'B', <i>t</i>) y");
rec('X1', preg_replace('/\s+/', ' ', strip_tags($s)) === 'x A sum(AMT) B t y' && substr_count($s, '<div style="font-weight: 600;') === 2 && strpos($s, 'panel_switch') === false, $s);
// X2 through the engine: the calls inside resolve, a chart-free email carries both panels' figures
$rows = array(array('S' => 'NC', 'AMT' => '10'), array('S' => 'VA', 'AMT' => '5'));
// The lifted engine's first count() of a process comes back empty (seen 2026-12-12 with no panel_switch in the text:
// "<b>count()</b>" alone, first call, gave "<b></b>"; every later call gave 2). One throwaway call first.
execute_email_snippet("count()", $rows, array('S', 'AMT'), 'standard', array(), array(), false);
$o = execute_email_snippet("panel_switch('Rows', <b>count()</b>, 'States', <b>distinct(S)</b>)", $rows, array('S', 'AMT'), 'standard', array(), array(), false);
$ot = preg_replace('/\s+/', ' ', trim(strip_tags((string)$o)));
// ...exactly what the same content gives written one panel after the other
$pl = execute_email_snippet("<b>count()</b> States <b>distinct(S)</b>", $rows, array('S', 'AMT'), 'standard', array(), array(), false);
$want = 'Rows ' . preg_replace('/\s+/', ' ', trim(strip_tags((string)$pl)));
rec('X2', $ot === $want && strpos($ot, 'States 2') !== false && strpos((string)$o, 'panel_switch') === false, $ot . ' // want ' . $want);
// X3 inside web() it goes with the web() content; inside noweb() it is stacked
$o1 = execute_email_snippet("web(panel_switch('A', 1, 'B', 2))left", $rows, array('S', 'AMT'), 'standard', array(), array(), false);
$o2 = execute_email_snippet("noweb(panel_switch('A', one, 'B', two))", $rows, array('S', 'AMT'), 'standard', array(), array(), false);
rec('X3', trim(strip_tags((string)$o1)) === 'left' && preg_replace('/\s+/', ' ', trim(strip_tags((string)$o2))) === 'A one B two', strip_tags((string)$o1) . ' // ' . strip_tags((string)$o2));
// X4 a label is text
$s = _snippet_unwrap_panel_switch("panel_switch('A <b>&', 1, 'B', 2)");
rec('X4', strpos($s, '<b>') === false && strpos($s, 'A &lt;b&gt;&amp;') !== false, $s);
// X5 a call that never closes, a longer name, and one inside another call's quoted argument stay as written
$u = "panel_switch('A', (1, 'B', 2";
$q = "action(infobox, 'T', \"raw|panel_switch('A', 1, 'B', 2)\")";
rec('X5', _snippet_unwrap_panel_switch($u) === $u && _snippet_unwrap_panel_switch("subpanel_switch('A', 1, 'B', 2)") === "subpanel_switch('A', 1, 'B', 2)" && _snippet_unwrap_panel_switch($q) === $q, '');
// X6 a mistake prints its message, as on screen
$o = execute_email_snippet("panel_switch('A', 1)", $rows, array('S', 'AMT'), 'standard', array(), array(), false);
rec('X6', strpos((string)$o, '[panel_switch needs at least 2 panels]') !== false, (string)$o);
echo 'RESULTS_JSON:' . json_encode(array('R' => $R, 'parity' => $parity, 'stack' => $stack)) . "\n";
'''


def rd(p):
    with open(p, 'rb') as f:
        return f.read().decode('utf-8')


def source_checks(app, main, css, runner):
    out = []
    def chk(i, ok, d=''):
        out.append({'id': i, 'pass': bool(ok), 'detail': d})
    a = main.find('processedSnippet = _pnbPswScan(processedSnippet, _pnbPswMark);')
    b = main.find('// --- SLIDE() PRE-EXTRACTION ---')
    chk('S1', 0 < a < b, 'the pre-pass runs before slide()\'s')
    a = main.find('finalResult = _pnbPswWrap(finalResult);')
    b = main.find('for (var sli = 0; sli < _penumbraSlideRegistry.length; sli++) {')
    c = main.find('$("#reportSnippetOutput").html(DOMPurify.sanitize(finalResult')
    chk('S2', 0 < a < b < c, 'the wrap runs before the slide frames and the write')
    a = main.find('_penumbraSlideRegistry.length = 0;')
    chk('S3', a > 0 and '_pnbPswReset();' in main[a:a + 200], 'the registry is emptied with slide()\'s at each render')
    a = main.find('function resolveInfoboxSnippet(')
    f = main[a:]; chk('S4', a > 0 and 0 < f.find('let result = _pnbPswStack(text);') == f.find('let result = '), 'engine B stacks before anything else')   # (2026-12-28, quotefix) the first one, wherever it stands
    chk('S5', all(("'" + x + "'") in main[main.find("ADD_ATTR: ['style', 'class', 'target', 'data-action-name'"):][:1500] for x in ['data-ps-key', 'data-ps-index', 'aria-selected', 'tabindex']), 'the sanitizer keeps the control\'s attributes')
    a = main.find('function _pnbMailControls(root) {')
    chk('S6', a > 0 and '_pnbPswMail(root, swap, txt);' in main[a:a + 3000], 'exports: the panel on show')
    chk('S7', 'if (Array.isArray(d.ps)) { var psl = _pnbPswLinkRead(d.ps);' in main and 'if (v.ps) _pnbViewSessEntry = _pnbPswSeed(_pnbViewSessEntry, v.ps);' in main
        and 'var psL = _pnbPswLinkList(); if (psL.length) v.ps = psL;' in main and "['ps', 'panels shown']" in main, 'Copy link: read, seed, write, drop order')
    chk('S8', 'delete _e.chmin; delete _e.chshow; delete _e.psw;' in main and "row('disp', 'Panel shown', psw, 'the first panel')" in main, 'Reset drops the picks; my view lists them')
    chk('S9', "'filter_strip', 'panel_switch'" in main and main.count('/' + BS + 'b(noweb|web|panel_switch|filter_strip|') == 2, 'the name lists')
    chk('S10', '.pnb-panel-switch > .pnb-ps-panel:not(.is-on) {' in css and 'visibility: hidden;' in css[css.find('.pnb-panel-switch > .pnb-ps-panel:not(.is-on) {'):][:120]
        and 'display: none' not in css[css.find('.pnb-panel-switch > .pnb-ps-panel:not(.is-on) {'):][:120], 'a panel not on show keeps its width (no display:none)')
    a = runner.find("$text = _snippet_unwrap_balanced_call($text, 'noweb');")
    b = runner.find('$text = _snippet_unwrap_panel_switch($text);')
    c = runner.find("$skippedFunctions = array('action', 'vis',")
    chk('S11', 0 < a < b < c, 'engine C unwraps after noweb(), before the skip list and the chart pass')
    return out


def run_once(app, main, css, runner, keep=False):
    """All checks against the given sources. Returns {id: (pass, detail)}"""
    res = {}
    for r in source_checks(app, main, css, runner):
        res[r['id']] = (r['pass'], r['detail'])
    tmp = pnbserve.watch(os.path.join(tempfile.gettempdir(), 'pnb_psw_' + uuid.uuid4().hex[:8]))
    os.makedirs(tmp)
    try:
        # ---- browser half ----
        jres = None
        try:
            lifted = []
            for v in JS_VARS:
                lifted.append(pnblift.lift(main, v, lang='js', kind='var'))
            for f in JS_FNS:
                lifted.append(pnblift.lift(main, f, lang='js'))
            page = HARNESS.replace('/*LIFTED*/', '\n'.join(lifted).replace('</script', '<' + BS + '/script')).replace('/*CASES*/', json.dumps(PARITY).replace('</', '<' + BS + '/'))
            hp = os.path.join(tmp, 'harness.html')
            with open(hp, 'w', encoding='utf-8', newline='') as f:
                f.write(page)
            prof = os.path.join(tmp, 'edge')
            cp = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + prof,
                                 '--virtual-time-budget=4000', '--dump-dom', 'file:///' + hp.replace(BS, '/')], capture_output=True, timeout=120)
            dom = cp.stdout.decode('utf-8', 'replace')
            i = dom.find('RESULTS_JSON:', dom.find('<pre id="out">'))
            if i == -1 or i > dom.find('</pre>'):
                raise RuntimeError('no results from the page: ' + dom[:300])
            j = dom.find('</pre>', i)
            import html as _html
            jres = json.loads(_html.unescape(dom[i + 13:j]))
        except Exception as e:
            res['JERR'] = (False, 'browser half: ' + str(e)[:300])
        if jres:
            for r in jres['R']:
                res[r['id']] = (r['pass'], r['detail'])
        # ---- engine C half ----
        xres = None
        try:
            rp = os.path.join(tmp, 'schedule_runner.php')
            with open(rp, 'w', encoding='utf-8', newline='') as f:
                f.write(runner)
            fns = os.path.join(tmp, 'fns.php')
            cp = subprocess.run([PHP, '-n', EXTRACT, rp, fns], capture_output=True, timeout=180)
            if not os.path.exists(fns):
                raise RuntimeError('extract failed: ' + cp.stderr.decode('utf-8', 'replace')[:300])
            ep = os.path.join(tmp, 'enginec.php')
            with open(ep, 'w', encoding='utf-8', newline='') as f:
                f.write(ENGINEC)
            cj = os.path.join(tmp, 'cases.json')
            with open(cj, 'w', encoding='utf-8') as f:
                json.dump(PARITY, f)
            cp = subprocess.run([PHP, '-n', ep, fns, cj], capture_output=True, timeout=180)
            o = cp.stdout.decode('utf-8', 'replace')
            i = o.find('RESULTS_JSON:')
            if i == -1:
                raise RuntimeError('no results from PHP: ' + (o + cp.stderr.decode('utf-8', 'replace'))[-400:])
            xres = json.loads(o[i + 13:])
        except Exception as e:
            res['XERR'] = (False, 'engine C half: ' + str(e)[:400])
        if xres:
            for r in xres['R']:
                res[r['id']] = (r['pass'], r['detail'])
        # ---- parity ----
        if jres and xres and jres.get('parity') and xres.get('parity'):
            bad = [i for i in range(len(PARITY)) if json.dumps(jres['parity'][i], sort_keys=True) != json.dumps(xres['parity'][i], sort_keys=True)]
            res['P1'] = (not bad, 'cases that differ: ' + ', '.join('%d %s | %s' % (i, json.dumps(jres['parity'][i])[:120], json.dumps(xres['parity'][i])[:120]) for i in bad))
            norm = lambda s: s.replace(' class="pnb-ps-stack-label"', '')
            bad = [i for i in range(len(PARITY)) if norm(jres['stack'][i]) != xres['stack'][i]]
            res['P2'] = (not bad, 'stacked text differs: ' + ', '.join('%d %s | %s' % (i, norm(jres['stack'][i])[:140], xres['stack'][i][:140]) for i in bad))
        else:
            res['P1'] = (False, 'one engine gave no results')
            res['P2'] = (False, 'one engine gave no results')
    finally:
        pnbserve.end(tmp, keep=keep)
    return res


ALL = ['S%d' % i for i in range(1, 12)] + ['J%d' % i for i in range(1, 17)] + ['B1'] + ['X%d' % i for i in range(1, 7)] + ['P1', 'P2']

# name: (file, old, new, the checks that MUST go red - and no others)
MUTANTS = {
    'argstring': ('main', "            if (_pnbPswInArgString(text, at)) { from = at + 13; continue; }\r\n", '', ['J10']),
    'anyquote':  ('main', "        return /[\\s(,=\\[{:>]/.test(s[i - 1]);", "        return true;", ['J2', 'P1', 'P2']),
    'firstkept': ('main', "            if (!isFirst) m[key] = label;", "            m[key] = label;", ['J8']),
    'bylabel':   ('main', "        var i = lab === null ? -1 : labels.indexOf(lab);\r\n        return i > 0 ? i : 0;", "        return lab === null ? 0 : 1;", ['J8']),
    'noprune':   ('main', "        try { _pnbPswPrune(keys); } catch (ePr) { /* housekeeping only */ }\r\n", '', ['J13']),
    'rawlabel':  ('main', "+ '<span class=\"pnb-ps-label\">' + htmlEncode(lab) + '</span></button>';", "+ '<span class=\"pnb-ps-label\">' + lab + '</span></button>';", ['J9']),
    'leak':      ('main', "        return html.indexOf('__PSWP_') === -1 ? html : html.replace(/ ?__PSWP_(?:START|END)_\\d+__ ?/g, ' ');", "        return html;", ['J12']),
    'allnum':    ('main', "            if (!drawn) { sw.key = base; return; }\r\n", '', ['J16']),
    'displaynone': ('css', "    height: 0;\n    overflow: hidden;\n    visibility: hidden;\n}\n@media (forced-colors: active) {\n    .pnb-panel-switch", "    display: none;\n}\n@media (forced-colors: active) {\n    .pnb-panel-switch", ['S10']),
    'cnounwrap': ('runner', "    $text = _snippet_unwrap_panel_switch($text);\r\n", '', ['S11', 'X2', 'X3', 'X6']),
    'ckw':       ('runner', "        if ($canLabel && isset($kw[$word])) { $cur = -1; continue; }\r\n", '', ['P1', 'P2']),
    'cargstring': ('runner', "        if (_snippet_psw_in_arg_string($text, $at)) { $from = $at + 13; continue; }\r\n", '', ['X5']),
}


def report(res, expect_red=None):
    ok = True
    for i in ALL + [k for k in res if k not in ALL]:
        if i not in res:
            print('  MISSING %s' % i); ok = False; continue
        p, d = res[i]
        if expect_red is None:
            print('  %s %s%s' % ('PASS' if p else 'FAIL', i, '' if p else '  ' + d))
            ok = ok and p
    return ok


def main():
    args = sys.argv[1:]
    app = LIVE
    if '--app' in args:
        app = args[args.index('--app') + 1]
    main_js = rd(os.path.join(app, 'js', 'main.js'))
    css = rd(os.path.join(app, 'css', 'main.css'))
    runner = rd(os.path.join(app, 'schedule_runner.php'))
    if '--control' in args:
        res = run_once(app, main_js, css, runner)
        green = [i for i in ALL if res.get(i, (False, ''))[0]]
        print('control (pre-change tree): %d checks, %d still green%s' % (len(ALL), len(green), (': ' + ', '.join(green)) if green else ''))
        print('RESULT: ' + ('GREEN' if not green else 'RED'))
        return 0 if not green else 1
    if '--mutants' in args:
        base = run_once(app, main_js, css, runner)
        if not all(base.get(i, (False, ''))[0] for i in ALL):
            print('the plain run is not green; mutants not run'); print('RESULT: RED'); return 1
        allok = True
        for name, (which, old, new, red) in MUTANTS.items():
            src = {'main': main_js, 'css': css, 'runner': runner}
            try:
                src[which] = pnblift.replace_once(src[which], old, new)
            except Exception as e:
                print('  MUTANT %s: anchor: %s' % (name, str(e)[:200])); allok = False; continue
            res = run_once(app, src['main'], src['css'], src['runner'])
            got = sorted(i for i in ALL if not res.get(i, (False, ''))[0])
            extra = sorted(k for k in res if k not in ALL)
            good = got == sorted(red) and not extra
            allok = allok and good
            print('  MUTANT %-12s %s  red: %s%s' % (name, 'BITES' if good else 'WRONG', ', '.join(got) or 'none', '' if good else '  expected: ' + ', '.join(sorted(red)) + (' extra: ' + ', '.join(extra) if extra else '')))
        print('RESULT: ' + ('GREEN' if allok else 'RED'))
        return 0 if allok else 1
    res = run_once(app, main_js, css, runner, keep='--keep' in args)
    ok = report(res)
    print('%d checks' % len(ALL))
    print('RESULT: ' + ('GREEN' if ok else 'RED'))
    return 0 if ok else 1


if __name__ == '__main__':
    sys.exit(main())
