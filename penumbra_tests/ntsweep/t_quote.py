# What is a quote inside a call (2026-12-25, setaside): " always; ' too, but not between two letters or digits, where it is a letter: O'Brien, {Dean's pick}, 'The dean's list'
# is one text. At a word's end it is a quote: 'raw|<b style='color:red'>' (five reports lost their info box when it was not; found by all saved texts, parity\saved_texts.py).
# The page reads a call's text in many places, each with its own scan; every one is asked here, lifted from js/main.js into a page of a headless Edge.
# The scans inside the two snippet engines: the parity corpus (apos_*, brace_*) and p_aside.js textquote.   py -3 t_quote.py <absolute build>
# (2026-12-26, callscan) How the two engines cut a call out of a text (penumbraReplaceCalls, held to the pattern it took the place of), and an odd
# quote mark in plain parentheses, (FY '24) or (6" pipe), which is a character (penumbraSnippetOddQuotes; on the page: p_aside.js textodd, texthang).
import html, json, os, re, subprocess, sys, tempfile
H = os.path.dirname(os.path.abspath(__file__)); sys.path.append(os.path.join(os.path.dirname(H), '_lib')); sys.stdout.reconfigure(encoding='utf-8')
import pnbserve
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
b = os.path.abspath(sys.argv[1]).replace('\\', '/')
T = open(b + '/js/main.js', encoding='utf-8', errors='surrogateescape').read().replace('\r', '')
def fn(name):
    m = re.search(r'(?m)^([ \t]*)(?:function ' + name + r'\s*\(|var ' + name + r' = function \()', T); assert m, name
    return T[m.start():re.compile(r'(?m)^' + m.group(1) + r'\};?').search(T, m.end()).end()]
LIFT = ['stripWrappingQuotePair', 'parseFunctionArgs', 'penumbraSnippetQuoteState', 'penumbraSnippetPassPrep', 'penumbraTakeInfoboxPlacement', '_infoboxCallKeep', '_findExistingFullscreenAction', '_snippetHasAutoloadFullscreen',
        '_pivotScanCallEnd', '_pivotSplitArgSpans', '_pnbChartMinRawArgs', '_pnbChartMinArgSpans', '_pnbChartMinNested', '_parseVisCallFromSnippet', '_condParensBalanced', '_visScanCall',
        'penumbraReplaceCalls', 'penumbraSnippetSyntaxLooksComplete', 'penumbraSnippetOddQuotes', 'penumbraOddQuotesBack', 'penumbraOddMarked', 'enumerateVisCallsInEditor', '_pnbChartMinCallEdit',
        '_pnbStepSpans', '_pivotExamineActionCall', '_pivotExamineSwitchPositions', 'penumbraListPivotActionCalls', 'penumbraLocatePivotActionCall']
NAMES = re.search(r'(?m)^[ \t]*(?:const|var|let) PENUMBRA_SNIPPET_FN_NAMES = (\[.*?\]);', T, re.S).group(1)
JS = r'''
var R = [], J = JSON.stringify, snippetEditor = { getValue: function () { return window.__ED; }, posFromIndex: function (i) { return i; } }, penumbraNormalizeThemeId = function (t) { return t; };
function ok(n, got, want) { var g = J(got), w = J(want); R.push([n, g === w, g === w ? '' : g + ' wanted ' + w]); }
function tr(f) { try { return f(); } catch (e) { return 'error: ' + e.message; } }
// two names with an apostrophe, one in braces and one bare, a comma and a ) after each, then a text in quotes that holds both
var IN = "bar, {Dean's pick}, PI = O'Brien, sum(AMT), 'It\\'s (a) b, c', \"Ann's, too\"", ARGS = ['bar', "{Dean's pick}", "PI = O'Brien", 'sum(AMT)', "'It\\'s (a) b, c'", '"Ann\'s, too"'], C = 'vis(' + IN + ')';
// ...and a call with one name alone: with two, the quote that the first opened was closed by the second
var ONE = "vis(bar, {Dean's pick}, sum(AMT))", tail = " and vis(x, 'y')";
// ...and a text in single quotes as reports have it: an attribute's quotes, a word's apostrophes, a comma and parentheses, none of them its end
var RAW = "'raw|<b style='color:red'>Don't (a), we can't</b> '", H = 'vis(bar, ' + RAW + ', sum(AMT))', HA = ['bar', RAW, 'sum(AMT)'];
var cut = function (s, spans) { return spans.map(function (p) { return s.slice('from' in p ? p.from : p[0], 'to' in p ? p.to : p[1]).trim(); }); };
ok('a call and its arguments', tr(function () { return parseFunctionArgs(IN).length; }), 6);
ok('a call and its arguments: a text with an attribute and apostrophes', tr(function () { return parseFunctionArgs(HA.join(', ')); }), HA);
ok('a call and its arguments: a text of its own loses its quotes', tr(function () { return parseFunctionArgs("'It's the dean's (a), b', \"Ann's\", 'x' = 'y's', 'O\\'Neil', '', 'a'"); }), ["It's the dean's (a), b", "Ann's", "'x' = 'y's'", "O'Neil", '', 'a']);
ok('a call and its arguments: braces', tr(function () { return parseFunctionArgs("{Sponsors' share, net}, {a: 'x, y'}, {PAID, NET}, 'z"); }), ["{Sponsors' share, net}", "{a: 'x, y'}", '{PAID, NET}', "'z"]);
ok('the Chart menu: where a chart ends', tr(function () { return [_visScanCall(ONE + tail, 3, -1).end, _visScanCall(C + tail, 3, -1).end, _visScanCall(H + tail, 3, -1).end]; }), [ONE.length, C.length, H.length]);
ok('a chart in the full-screen carousel', tr(function () { return [ONE, H].map(function (x) { var i = {}; try { _parseVisCallFromSnippet(x + tail, i); } catch (e) { } return i.end; }); }), [ONE.length - 1, H.length - 1]);
ok('a pivot trigger: where the call ends', tr(function () { return [_pivotScanCallEnd(ONE + tail, 3), _pivotScanCallEnd(C + tail, 3), _pivotScanCallEnd(H + tail, 3)]; }), [ONE.length - 1, C.length - 1, H.length - 1]);
ok('a pivot trigger: its arguments', tr(function () { return [cut(C, _pivotSplitArgSpans(C, 3, C.length - 1)), cut(H, _pivotSplitArgSpans(H, 3, H.length - 1))]; }), [ARGS, HA]);
ok('a minimized chart: its arguments', tr(function () { return [_pnbChartMinRawArgs(IN), _pnbChartMinRawArgs(HA.join(', '))]; }), [ARGS, HA]);
ok('a minimized chart: where they stand', tr(function () { return [cut(IN, _pnbChartMinArgSpans(IN)), cut(HA.join(', '), _pnbChartMinArgSpans(HA.join(', ')))]; }), [ARGS, HA]);
ok('a minimized chart: a call inside', tr(function () { return [_pnbChartMinNested("vis(bar, {Dean's pick}, count(), 'x')"), _pnbChartMinNested("vis(bar, {Dean's pick}, 'count()', 'x')"), _pnbChartMinNested("vis(bar, 'It's count() (a)', 'x')"), _pnbChartMinNested("vis(bar, '<b title='a'>count()</b>', 'x')")]; }), [true, false, false, false]);
ok('an info box: condition and place', tr(function () { return _infoboxCallKeep("action(infobox, 'Open', count({Dean's pick} = yes) > 0, \"raw|vis(bar, 'a')\", subtitle)"); }), { condition: "count({Dean's pick} = yes) > 0", placement: 'subtitle' });
ok('an info box: ...with such a text', tr(function () { return _infoboxCallKeep("action(infobox, 'Open', count() > 0, " + RAW + ", subtitle)"); }), { condition: 'count() > 0', placement: 'subtitle' });
window.__ED = "x action(trigger, fullscreen, Dean's view, O'Brien awards, 'Sub, two', true, false, 2, 30) y";
ok('full screen: the dialog', tr(function () { var r = _findExistingFullscreenAction(); return [r.linkTitle, r.fsTitle, r.fsSubtitle]; }), ["Dean's view", "O'Brien awards", 'Sub, two']);
ok('full screen: opens by itself', tr(function () { return [_snippetHasAutoloadFullscreen(window.__ED), _snippetHasAutoloadFullscreen(window.__ED.replace('true', 'false'))]; }), [true, false]);
window.__ED = "x action(trigger, fullscreen, 'It's the dean's, two', 'a <b title='c'>d</b>, e', 'f', true, false, 2, 30) y";
ok('full screen: the dialog, texts with a comma', tr(function () { var r = _findExistingFullscreenAction(); return [r.linkTitle, r.fsTitle, r.fsSubtitle, _snippetHasAutoloadFullscreen(window.__ED)]; }), ["It's the dean's, two", "a <b title='c'>d</b>, e", 'f', true]);
ok('a condition: its parentheses', tr(function () { return ["count(PI = O'Brien) > 0", "count({Dean's pick} = 'a) b') > 0", "(count(PI = O'Brien) > 0", "count(PI = 'It's (a') > 0", "count(PI = 'a')) > 0"].map(_condParensBalanced); }), [true, true, false, true, false]);
ok('is a call finished?', tr(function () { return ["f(" + RAW + ")", "f('It's')", "f('It's", "f(<b title='x'>y</b>)", "f('<b title='x'>y</b>')", "f(O'Brien)"].map(function (x) { var q = penumbraSnippetQuoteState(x); return q.depth === 0 && !q.inQuote; }); }), [true, true, false, true, true, true]);
ok('an outer call waits for the inner one', tr(function () { return [penumbraSnippetPassPrep("case(count(PI = O'Brien) > 0, 1, 2)", 'case|count').masked, penumbraSnippetPassPrep("case(count({Dean's pick} = yes) > 0, 'count()', 2)", 'case|count').masked, penumbraSnippetPassPrep("case(1 = 1, 'count()', 2)", 'case|count').masked, penumbraSnippetPassPrep("case(1 = 1, 'It's count()', 2)", 'case|count').masked, penumbraSnippetPassPrep("case(1 = 1, '<b title='x'>count()</b>', count())", 'case|count').masked, penumbraSnippetPassPrep("case(PI = 'It's count()' or PI = O'Brien, 1, 2)", 'case|count').masked]; }), [1, 1, 0, 0, 1, 0]);

// ---- (2026-12-26, callscan) what a call is: the pattern the two engines had. It took a minute and more over some texts, but none of these is one
var calls = function (t, names, marks) { var l = [], r = penumbraReplaceCalls(t, names, marks, function (m, f, q, at) { l.push([at, m, f, q]); return '<' + l.length + '>'; }); return [r].concat(l); };
var NA = 'case|count', NB = 'noweb|web|case|count';
function pattern(names, marks) {
  var w = '[A-Za-z0-9\\u0080-\\uffff]', q = '"[^"]*"|(?!(?<=' + w + ")'" + w + ")'(?:[^'\\\\]|\\\\[\\s\\S]|(?<=" + w + ")'(?=" + w + "))*'(?<!" + w + "'(?=" + w + '))';
  var v = marks ? '\\x02[^\\x02]*\\x02|' : '', c = marks ? '[^()\\x02]|\\x02(?![^\\x02]*\\x02)' : '[^()]';
  return new RegExp('\\b(' + names + ')\\(((?:' + v + q + '|(?<!\\b' + names.replace(/\|/g, '|\\b') + ')\\((?:' + v + q + '|' + c + ')*\\)|' + c + ')*)\\)', 'gi');
}
var PA = pattern(NA, false), PB = pattern(NB, true), PC = ['"', "'", '\\', '(', ')', '\x02', 'a', ' ', 'case(', ',', 'web(', '7', '\u00e9', "'s", 'xcase(', '<b c="d">', "\\'", 'Count('], n = 0, first = '';
function alike(t) {
  [[PA, NA, false], [PB, NB, true]].forEach(function (o) {
    var l1 = [], l2 = [], one = function (l) { return function (m, f, q, at) { l.push([at, m, f, q]); return at % 3 ? '<' + q + '>' : undefined; }; };
    var x = t.replace(o[0], one(l1)), y = penumbraReplaceCalls(t, o[1], o[2], one(l2)); n++;
    if (!first && (x !== y || J(l1) !== J(l2))) first = t + ' -> ' + y + ' wanted ' + x;
  });
}
ok('calls: one, with its name and its arguments', tr(function () { return calls("a Case(1 = 1, 'x) y', (b)) z", NA, false); }), ['a <1> z', [2, "Case(1 = 1, 'x) y', (b))", 'Case', "1 = 1, 'x) y', (b)"]]);
ok('calls: the inner one before the outer one', tr(function () { return calls('case(count(A) > 0, 1, 2) count(B)', NA, false)[0]; }), 'case(<1> > 0, 1, 2) <2>');
ok('calls: one inside a text is part of it', tr(function () { return calls("case(1 = 1, 'count(A)', 2) count(B)", NA, false); }), ['<1> <2>', [0, "case(1 = 1, 'count(A)', 2)", 'case', "1 = 1, 'count(A)', 2"], [27, 'count(B)', 'count', 'B']]);
ok('calls: an odd quote mark is a character, two levels of parentheses are too many', tr(function () { return [calls('case(1 = 1, 5" pipe, 2) <i style="x">', NA, false)[0], calls('case(1 = 1, (a (b)), 2) count(B', NA, false)[0], calls("case(1 = 1, 'it\\'s (a', 2)", NA, false)[0]]; }), ['<1> <i style="x">', 'case(1 = 1, (a (b)), 2) count(B', '<1>']);
ok('calls: a value is one piece, whatever is in it', tr(function () { return [calls('case(1 = 1, \x02:( "\x02, 2) web(\x02)', NB, true)[0], calls('case(1 = 1, \x02:( "\x02, 2)', NA, false)[0]]; }), ['<1> <2>', 'case(1 = 1, \x02:( "\x02, 2)']);
for (var L = 1; L <= 5; L++) for (var v = 0; v < Math.pow(8, L); v++) { var x = '', z = v; for (var i = 0; i < L; i++) { x += PC[z % 8]; z = Math.floor(z / 8); } alike('case(' + x + ')'); if (L < 5) { alike('case(' + x); alike('case((' + x + ') ' + x + ')'); alike("case('" + x + "' x) b"); } }
var seed = 4711, rnd = function (k) { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return (seed >> 8) % k; };
for (var r = 0; r < 30000; r++) { var y = '', qs = 0; for (var i = 1 + rnd(12); i > 0; i--) { var p = PC[rnd(PC.length)]; if (/["']/.test(p) && ++qs > 8) p = 'b'; y += p; } alike(rnd(3) ? 'case(' + y + ')' : y); }
ok('calls: ' + n + ' short texts read as the pattern reads them', first, '');
ok('calls: a long text at once', tr(function () { var a = Array(4001).join('<i style="x" class="y">z</i> '), t0 = performance.now(), o = ['case(1 = 1, ' + a, 'case(1 = 1, 5" pipe, 2) ' + a, 'case(1 = 1, ((5)), 2) ' + a, 'web(' + a + ')'].map(function (t) { return calls(t, NB, true).length - 1; }), ms = performance.now() - t0; return [o, ms < 2000 || ms]; }), [[0, 1, 0, 1], true]);
// ---- an odd quote mark in plain parentheses. Here the marked ones are shown as curly quotes, and "as typed" is a text given back untouched
var odd = function (t) { var m = penumbraSnippetOddQuotes(t), one = penumbraSnippetOddQuotes(t, true); if (penumbraOddQuotesBack(m) !== t || penumbraOddQuotesBack(one, true) !== t || one.length !== t.length) return 'not given back: ' + t; return m === t ? 'as typed' : m.replace(/\x03\x03/g, '\u2019').replace(/\x04\x04/g, '\u201d'); };
var odds = function (name, a) { ok('odd quotes: ' + name, tr(function () { return a.map(function (x) { return odd(x[0]); }); }), a.map(function (x) { return x[1]; })); };
odds('in the words round the calls', [["(FY '24) count() (6\" pipe)", "(FY \u201924) count() (6\u201d pipe)"], ["(the dean's list) and (FY '24)", "(the dean's list) and (FY \u201924)"], ["(the \"a (b\" c) d\" e) count()", "(the \u201da (b\u201d c) d\u201d e) count()"]]);
odds('in plain parentheses inside a call', [["case(1 = 1, Awards (FY '24), no)", "case(1 = 1, Awards (FY \u201924), no)"], ["case(1 = 1, 'a) b', (6\" pipe))", "case(1 = 1, 'a) b', (6\u201d pipe))"], ["case(1 = 1, 'it\\'s (a', (FY '24))", "case(1 = 1, 'it\\'s (a', (FY \u201924))"]]);
odds('two in the same parentheses are a text', [["case(1 = 1, (TYPE = 'a, b') and (FY '24), no)", "case(1 = 1, (TYPE = 'a, b') and (FY \u201924), no)"], ["case(1 = 1, (the \"6' pipe\" and FY '24), no)", "case(1 = 1, (the \"6' pipe\" and FY \u201924), no)"], ["case(1 = 1, (a 'b (c \"d) e' f) (FY '24), no)", "case(1 = 1, (a 'b (c \"d) e' f) (FY \u201924), no)"]]);
odds('right inside a call it opens a text, as ever', [["case(1 = 1, FY '24, no) count()", 'as typed'], ["count(PI = 'Smith) (FY '24", 'as typed']]);
odds('what is read today is left as it is', [["(FY '24) and (FY '25) count()", 'as typed'], ["case(1 = 1, 'Awards (FY \\'24)', no)", 'as typed'], ["Don't", 'as typed'], ['', 'as typed']]);
odds('nothing is marked where the code stays unfinished', [["count()) (FY '24)", 'as typed'], ["(the '24 (a) count()", 'as typed'], ["(the \":)\" smile) (FY '24)", 'as typed']]);
odds('a prompt and a text in backticks are left alone', [["(FY '24) [PROMPT;label=Year (FY '25;name=x] count()", "(FY \u201924) [PROMPT;label=Year (FY '25;name=x] count()"], ["(FY '24) `(it's \"` count()", "(FY \u201924) `(it's \"` count()"]]);
// ---- the editor's lists of calls read the code the same way: a call they miss is not only missing, the next one is written over
var V1 = "vis(bar, STATUS, none, none, count, 10, Awards (FY '24), true, false, 400, 200)", V2 = "vis(line, PI, none, none, count, 5, 'Second', true, false, 400, 200)";
var charts = function (t) { window.__ED = t; return enumerateVisCallsInEditor().map(function (e) { return [t.slice(e.from, e.to) === V1 ? 1 : t.slice(e.from, e.to) === V2 ? 2 : t.slice(e.from, e.to), e.config.title, e.config.width, e.inSlide]; }); };
ok('odd quotes: the Chart menu finds each chart', tr(function () { return [charts(V1 + ' ' + V2), charts("slide(<p>(FY '24)</p> " + V1 + ', true) ' + V2)]; }), [[[1, "Awards (FY '24)", '400', false], [2, 'Second', '400', false]], [[1, "Awards (FY '24)", '400', true], [2, 'Second', '400', false]]]);
ok("odd quotes: ...a comment's own decide nothing", tr(function () { return charts("/* don't (worry */ // the (6\" one\n" + V1 + ' ' + V2); }), [[1, "Awards (FY '24)", '400', false], [2, 'Second', '400', false]]);
ok('odd quotes: a chart minimized by a save', tr(function () { window.__ED = V1 + ' ' + V2; var e = enumerateVisCallsInEditor()[0], x = _pnbChartMinCallEdit(V1, true, e.read).text || ''; window.__ED = x + ' ' + V2; var c = enumerateVisCallsInEditor()[0].config; return [x.slice(0, V1.length - 1) === V1.slice(0, -1), c.title, c.vizOptions, _pnbChartMinCallEdit(x, false, enumerateVisCallsInEditor()[0].read).text === V1]; }), [true, "Awards (FY '24)", '{"min":true}', true]);
var W1 = "action(trigger, Awards (FY '24), 'pivot|PI|STATUS|count')", W2 = "action(trigger, 'Second', 'pivot|STATUS|PI|count')", W3 = "layout_switch('Table|flat', Tubes (6\" wide)|pivot|PI|STATUS|count)", sw = W1 + ' ' + W3 + ' ' + W2;
ok('odd quotes: the pivot builder finds each link', tr(function () { return penumbraListPivotActionCalls(sw).map(function (c) { return [c.label, c.trigger, sw.slice(c.argFrom, c.argTo)]; }); }), [["Awards (FY '24)", 'pivot|PI|STATUS|count', "'pivot|PI|STATUS|count'"], ['Tubes (6" wide)', 'pivot|PI|STATUS|count', 'pivot|PI|STATUS|count'], ['Second', 'pivot|STATUS|PI|count', "'pivot|STATUS|PI|count'"]]);
ok('odd quotes: ...and the one that is double-clicked', tr(function () { return [3, W1.length + 40, sw.length - 3].map(function (i) { return (penumbraLocatePivotActionCall(sw, i) || {}).label; }); }), ["Awards (FY '24)", 'Tubes (6" wide)', 'Second']);
document.getElementById('out').textContent = J(R);
'''
safe = lambda s: re.sub(r'(?i)</script', r'\\x3C/script', s).replace('<!--', r'\x3C!--')
page = '<!DOCTYPE html><meta charset="utf-8"><pre id="out">NOTRUN</pre><script>window.onerror = function (m) { document.getElementById("out").textContent = "ERROR " + m; };</script>'
page += ''.join('<script>%s</script>' % safe(x) for x in ['var PENUMBRA_SNIPPET_FN_NAMES = ' + NAMES + ';'] + [fn(n) for n in LIFT] + [JS])
work = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_quote_'))
try:
    p = os.path.join(work, 'p.html'); open(p, 'w', encoding='utf-8', errors='surrogateescape', newline='').write(page); out = ''
    for i in (0, 1):      # (an Edge that hangs at its start is started once more)
        try: out = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(work, 'e%d' % i), '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, timeout=90).stdout.decode('utf-8', 'replace'); break
        except subprocess.TimeoutExpired: continue
finally: pnbserve.end(work)
m = re.search(r'<pre id="out">(.*?)</pre>', out, re.S); t = html.unescape(m.group(1)) if m else 'no page'
if not t.startswith('['): print('FAIL the page ran: ' + t[:300]); print('RED pass 0 fail 1'); sys.exit(1)
bad = 0
for n, good, why in json.loads(t): bad += not good; print('ok QT ' + n if good else 'FAIL QT %s: %s' % (n, why[:300]))
print('%s pass %d fail %d' % ('RED' if bad else 'GREEN', len(json.loads(t)) - bad, bad)); sys.exit(1 if bad else 0)
