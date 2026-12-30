# What is a quote inside a call (2026-12-25, setaside): " always; ' too, but not between two letters or digits, where it is a letter: O'Brien, {Dean's pick}, 'The dean's list'
# is one text. At a word's end it is a quote: 'raw|<b style='color:red'>' (five reports lost their info box when it was not; found by all saved texts, parity\saved_texts.py).
# The page reads a call's text in many places, each with its own scan; every one is asked here, lifted from js/main.js into a page of a headless Edge.
# The scans inside the two snippet engines: the parity corpus (apos_*, brace_*) and p_aside.js textquote.   py -3 t_quote.py <absolute build>
# (2026-12-26, callscan) How the two engines cut a call out of a text (penumbraReplaceCalls, held to the pattern it took the place of), and an odd
# quote mark in plain parentheses, (FY '24) or (6" pipe), which is a character (penumbraSnippetOddQuotes; on the page: p_aside.js textodd, texthang).
# (2026-12-26, quotefix) A ) that closes nothing, 1) first, is prose; \' closes no text where web(), slide() and the table's rules look for their end; an odd
# quote mark in the arguments of one call (a subtitle and the mail read a call alone); and which // is a comment (on the page: p_aside.js textlone, textanswer,
# textboth). (2026-12-27, condquote) A condition as its reader gets it, 'O\'Brien' as "O'Brien" (cond; what the calls print then: p_aside.js textcond, textask). BOTH is one list for the page's functions and the mail's: t_mailsum.php reads it here.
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
        'penumbraReplaceCalls', 'penumbraSnippetSyntaxLooksComplete', 'penumbraQuoteMarks', 'penumbraSnippetOddQuotes', 'penumbraOddQuotesBack', 'penumbraOddMarked', 'penumbraOddInArgs', 'penumbraCallArgs', 'penumbraDateOffsetRe', 'penumbraCallEnd', 'penumbraHideKeptCalls', 'escapeRegex', 'penumbraQuoteReading', 'penumbraParenNameMask', 'penumbraSearchBucketOf', 'penumbraSplitParenTokens', 'penumbraQueryLeaves', 'parseAdvancedQuery', 'penumbraComparesColumn', 'penumbraRuleText', 'penumbraConditionQuotes', 'penumbraStripLineComments', 'enumerateVisCallsInEditor', '_pnbChartMinCallEdit',
        'escapeHtml', 'penumbraEscapeSnippetValue', '_pnbStepSpans', '_pivotExamineActionCall', '_pivotExamineSwitchPositions', 'penumbraListPivotActionCalls', 'penumbraLocatePivotActionCall']
LATER = [n for n in ('_pnbStepCondition', 'penumbraInCondition') if 'function ' + n + '(' in T]   # (an app without it: its own checks are red, not all of them)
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
ok('is a call finished? a ) that closes nothing is prose', tr(function () { return ['1) first count()', 'a smile :) count()', "b) it's (a) count()) x", '1) count(', '1) case(1 = 1, (a', "a :) case(1 = 1, 'b)"].map(penumbraSnippetSyntaxLooksComplete); }), [true, true, true, false, false, false]);
ok('an outer call waits for the inner one', tr(function () { return [penumbraSnippetPassPrep("case(count(PI = O'Brien) > 0, 1, 2)", 'case|count').masked, penumbraSnippetPassPrep("case(count({Dean's pick} = yes) > 0, 'count()', 2)", 'case|count').masked, penumbraSnippetPassPrep("case(1 = 1, 'count()', 2)", 'case|count').masked, penumbraSnippetPassPrep("case(1 = 1, 'It's count()', 2)", 'case|count').masked, penumbraSnippetPassPrep("case(1 = 1, '<b title='x'>count()</b>', count())", 'case|count').masked, penumbraSnippetPassPrep("case(PI = 'It's count()' or PI = O'Brien, 1, 2)", 'case|count').masked]; }), [1, 1, 0, 0, 1, 0]);

// ---- (2026-12-26, callscan) what a call is: the pattern the two engines had. It took a minute and more over some texts, but none of these is one
var calls = function (t, names, marks) { var l = [], r = penumbraReplaceCalls(t, names, marks, function (m, f, q, at) { l.push([at, m, f, q]); return '<' + l.length + '>'; }); return [r].concat(l); };
var NA = 'case|count', NB = 'noweb|web|case|count';
function pattern(names, marks) {
  var w = '[A-Za-z0-9\\u0080-\\uffff]', q = '"[^"]*"|(?!(?<=' + w + ")'" + w + ")'(?:[^'\\\\]|\\\\[\\s\\S]|(?<=" + w + ")'(?=" + w + "))*'(?<!" + w + "'(?=" + w + '))';
  var v = marks ? '\\x02[^\\x02]*\\x02|' : '', c = marks ? '[^()\\x02]|\\x02(?![^\\x02]*\\x02)' : '[^()]';
  return new RegExp('\\b(' + names + ')\\(((?:' + v + q + '|(?<!\\b' + names.replace(/\|/g, '|\\b') + ')\\((?:' + v + q + '|' + c + ')*\\)|' + c + ')*)\\)', 'gi');
}
var PA = pattern(NA, false), PB = pattern(NB, true), PC = ['"', "'", '\\', '(', ')', '\x02', 'a', ' ', 'case(', ',', 'web(', '7', '\u00e9', "'s", 'xcase(', '<b c="d">', "\\'", 'Count('], n = 0, first = '', other = 0;
function alike(t) {
  [[PA, NA, false], [PB, NB, true]].forEach(function (o) {
    var l1 = [], l2 = [], one = function (l) { return function (m, f, q, at) { l.push([at, m, f, q]); return at % 3 ? '<' + q + '>' : undefined; }; };
    var x = t.replace(o[0], one(l1)), y = penumbraReplaceCalls(t, o[1], o[2], one(l2)); n++;
    if (x === y && J(l1) === J(l2)) return;
    if (/\\['"]/.test(t)) other++; else if (!first) first = t + ' -> ' + y + ' wanted ' + x;   // (2026-12-26, quotefix) a \' may close a text a \' opened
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
ok("calls: ...but for a few with a \\' in them, which close where another \\' does", other > 0 && other < 600, true);
ok('calls: a long text at once', tr(function () { var a = Array(4001).join('<i style="x" class="y">z</i> '), t0 = performance.now(), o = ['case(1 = 1, ' + a, 'case(1 = 1, 5" pipe, 2) ' + a, 'case(1 = 1, ((5)), 2) ' + a, 'web(' + a + ')'].map(function (t) { return calls(t, NB, true).length - 1; }), ms = performance.now() - t0; return [o, ms < 2000 || ms]; }), [[0, 1, 0, 1], true]);
// ---- an odd quote mark in plain parentheses. Here the marked ones are shown as curly quotes, and "as typed" is a text given back untouched
var odd = function (t) { var m = penumbraSnippetOddQuotes(t), one = penumbraSnippetOddQuotes(t, true); if (penumbraOddQuotesBack(m) !== t || penumbraOddQuotesBack(one, true) !== t || one.length !== t.length) return 'not given back: ' + t; return m === t ? 'as typed' : m.replace(/\x03\x03/g, '\u2019').replace(/\x04\x04/g, '\u201d'); };
var odds = function (name, a) { ok('odd quotes: ' + name, tr(function () { return a.map(function (x) { return odd(x[0]); }); }), a.map(function (x) { return x[1]; })); };
odds('in the words round the calls', [["(FY '24) count() (6\" pipe)", "(FY \u201924) count() (6\u201d pipe)"], ["(the dean's list) and (FY '24)", "(the dean's list) and (FY \u201924)"], ["(the \"a (b\" c) d\" e) count()", "(the \u201da (b\u201d c) d\u201d e) count()"]]);
odds('in plain parentheses inside a call', [["case(1 = 1, Awards (FY '24), no)", "case(1 = 1, Awards (FY \u201924), no)"], ["case(1 = 1, 'a) b', (6\" pipe))", "case(1 = 1, 'a) b', (6\u201d pipe))"], ["case(1 = 1, 'it\\'s (a', (FY '24))", "case(1 = 1, 'it\\'s (a', (FY \u201924))"]]);
odds('two in the same parentheses are a text', [["case(1 = 1, (TYPE = 'a, b') and (FY '24), no)", "case(1 = 1, (TYPE = 'a, b') and (FY \u201924), no)"], ["case(1 = 1, (the \"6' pipe\" and FY '24), no)", "case(1 = 1, (the \"6' pipe\" and FY \u201924), no)"], ["case(1 = 1, (a 'b (c \"d) e' f) (FY '24), no)", "case(1 = 1, (a 'b (c \"d) e' f) (FY \u201924), no)"]]);
odds('right inside a call it opens a text, as ever, but for one behind a word or before a year', [["case(1 = 1, FY '24, no) count()", "case(1 = 1, FY \u201924, no) count()"], ["case(1 = 1, 'x, no) count()", 'as typed'], ["count(PI = 'Smith) (FY '24", 'as typed']]);
odds('what is read today is left as it is', [["(FY '24) and (FY '25) count()", 'as typed'], ["case(1 = 1, 'Awards (FY \\'24)', no)", 'as typed'], ["Don't", 'as typed'], ['', 'as typed']]);
odds('nothing is marked where the code stays unfinished', [["count( (FY '24)", 'as typed'], ["(the '24 (a) count()", 'as typed']]);
// (quotefix) a ) that closes nothing is prose. It can also come of an odd mark: read as it is typed, the last text here is whole from '24 to '25, with a ) too many
odds('beside a ) that closes nothing', [["count()) (FY '24)", "count()) (FY \u201924)"], ["1) the list (FY '24) :) count(PI = 'x')", "1) the list (FY \u201924) :) count(PI = 'x')"], ["(the \":)\" smile) (FY '24)", "(the \u201d:)\" smile) (FY \u201924)"], ["(FY '24) case(1 = 1, Awards (FY '25), no)", "(FY \u201924) case(1 = 1, Awards (FY \u201925), no)"]]);
odds('...and what is read today is left as it is there too', [["1) (FY '24) and (FY '25) :)", 'as typed'], ["1) case(1 = 1, 'a) b', no)", 'as typed']]);
odds('a value is left alone', [["case(1 = 1, \x02:( \"\x02 (FY '24), no)", "case(1 = 1, \x02:( \"\x02 (FY \u201924), no)"]]);
odds('a prompt and a text in backticks are left alone', [["(FY '24) [PROMPT;label=Year (FY '25;name=x] count()", "(FY \u201924) [PROMPT;label=Year (FY '25;name=x] count()"], ["(FY '24) `(it's \"` count()", "(FY \u201924) `(it's \"` count()"]]);
ok("an inner call's answer with an odd quote mark hides no call behind it", tr(function () { return ["case(1, \x02Awards (FY '24)\x02, no) and case(1, 'x) 1', case(1, count(), 0))", "case(1, \x02a 'y\\' b\x02, no) and case(1, 'x) 1', case(1, count(), 0))", "case('x \x02a 'b\x02 y''x \x02a 'b\x02 y'case(count(a), b)", "case(1, \x02a 'x) y' b\x02, no) and case(1, 'x) 1', case(1, count(), 0))", "case(1, \x02Awards (FY '24) of O'Brien\x02, no) and case(1, 'x) 1', case(1, count(), 0))"]
  .map(function (t) { return penumbraSnippetPassPrep(t, 'case|count').masked; }); }), [2, 2, 1, 2, 2]);
// ---- (2026-12-26, quotefix) an odd quote mark in one call's arguments, as a subtitle, an info box and the mail read them: it ran on to the end of the call
var args = function (name, a) { ok('odd quotes in a call: ' + name, tr(function () { return a.map(function (x) { return parseFunctionArgs(x[0]).join(' | '); }); }), a.map(function (x) { return x[1]; })); };
args('in plain parentheses', [["1 = 1, Awards (FY '24), no", "1 = 1 | Awards (FY '24) | no"], ['1 = 1, (6" pipe), no', '1 = 1 | (6" pipe) | no'], ["1 = 1, the dogs' (a), no", "1 = 1 | the dogs' (a) | no"]]);
args('right between its own', [["1 = 1, FY '24, no", "1 = 1 | FY '24 | no"], ['1 = 1, 5" pipe, no', '1 = 1 | 5" pipe | no']]);
args('beside a text in quotes', [["1 = 1, 'a, b', (FY '24)", "1 = 1 | a, b | (FY '24)"], ["1 = 1, (TYPE = 'a, b') and (FY '24), no", "1 = 1 | (TYPE = 'a, b') and (FY '24) | no"], ["1 = 1, 'it\\'s (a, b', 5\" pipe", "1 = 1 | it's (a, b | 5\" pipe"], ["1 = 1, (the '24 list), the dogs' bowl", "1 = 1 | (the '24 list) | the dogs' bowl"], ["1 = 1, it's 'a, b", "1 = 1 | it's 'a | b"], ["a) 'b (c', d", "a) 'b (c', d"]]);
args('beside a value and a name in braces', [["1 = 1, \x02:( \", '\x02 (FY '24), no", "1 = 1 | \x02:( \", '\x02 (FY '24) | no"], ["{Dean's pick, net}, (FY '24), no", "{Dean's pick, net} | (FY '24) | no"], ["{Sponsors' share, net}, (FY '24), 'x, y'", "{Sponsors' share, net} | (FY '24) | x, y"]]);
args('what does not close stays as it was', [["a (b, 'c, d", "a (b, 'c, d"], ["a, b) 'c, d", "a | b) 'c, d"]]);
ok('odd quotes in a call: a long one at once', tr(function () { var t0 = performance.now(), n = ["(a', b) ", '" ', "(('\"", "\\' ("].map(function (x) { return parseFunctionArgs('1 = 1, ' + Array(6001).join(x) + ", 'z").length > 0; }), ms = performance.now() - t0; return [n, ms < 2000 || ms]; }), [[true, true, true, true], true]);
// ---- where web(), noweb(), slide() and a table rule end
var rest = function (s) { var i = penumbraCallEnd(s, s.indexOf('(')); return i === -1 ? 'no end' : s.slice(i + 1); };
ok("the end of web(), slide() and a rule: \\' closes no text", tr(function () { return ["web(case(1 = 1, 'it\\'s many', 'few')) end", "slide(<p>case(1 = 1, 'it\\'s (many', 'few')</p>, true) end", "format(cell, PI, PI = 'O\\'Brien', color:red) end"].map(rest); }), [' end', ' end', ' end']);
ok('the end of web(), slide() and a rule: an apostrophe in a word, an attribute', tr(function () { return ["web(the dean's (a) list) end", "web('the dean's 1) list') end", "slide(<p title='x y'>a</p>, true) end"].map(rest); }), [' end', ' end', ' end']);
ok('the end of web(), slide() and a rule: a backslash that is no escape, and none', tr(function () { return ["web(<a title='C:\\'>a</a> 'b') end", 'web(a (b) end', "web('a) end"].map(rest); }), [' end', 'no end', 'no end']);
ok("a rule's condition: \\' in a name", tr(function () { return ["PI = 'O\\'Brien'", "PI = 'Smith' or PI = 'O\\'Neil'", "{Dean's pick} = 'it\\'s'", "PI = \"a 'x\\' y'\"", "PI = 'it\\'s 5\" wide'"].map(function (x) { return penumbraConditionQuotes(x); }); }), ["PI = 'O\x03\x03Brien'", "PI = 'Smith' or PI = 'O\x03\x03Neil'", "{Dean's pick} = 'it\x03\x03s'", "PI = \"a 'x\\' y'\"", "PI = 'it\x03\x03s 5\" wide'"]);
// ---- web(), noweb() and slide() in a value that is kept for later are no output: hidden (~) from the searches that turn them into elements
var KEPT = function (name, a) { ok('kept values: ' + name, tr(function () { return a.map(function (x) { return penumbraHideKeptCalls(x[0]).replace(/\x05/g, '~(').replace(/\x06/g, ')'); }); }), a.map(function (x) { return x[1]; })); };
KEPT("what a link does, not the link's text", [["action(infobox, Box, raw|web(a (b))) web(c)", "action(infobox, Box, raw|web~(a (b))) web(c)"], ["action(trigger, fullscreen, web(a), 'web(b)')", "action(trigger, fullscreen, web(a), 'web~(b)')"], ["action( \"trigger\" , 'fullscreen' , web(a), web(b (c)))", "action( \"trigger\" , 'fullscreen' , web(a), web~(b (c)))"], ["web(a) action(infobox, web(b), \"raw|web('it\\'s') NOWEB(c)\") web(d)", "web(a) action(infobox, web(b), \"raw|web~('it\\'s') NOWEB~(c)\") web(d)"], ["action(trigger, noweb(Go, there), 'subtitle|web(x)')", "action(trigger, noweb(Go, there), 'subtitle|web~(x)')"], ["chain(web(a), 'sort|PI', 'search|slide(b, true)') slide(c)", "chain(web(a), 'sort|PI', 'search|slide~(b, true)') slide(c)"], ["action(trigger, {PAID, NET} web(a), 'web(b)')", "action(trigger, {PAID, NET} web(a), 'web~(b)')"]]);
KEPT("a toast, a switch, a chart's title", [["action(toast, web(a)) action( 'prompt', x, web(b))", "action(toast, web~(a)) action( 'prompt', x, web~(b))"], ["layout_switch('A|web(x)', 'B') toggle_switch(web(a), 'on|web(b)')", "layout_switch('A|web~(x)', 'B') toggle_switch(web~(a), 'on|web~(b)')"], ["web(vis(bar, PI, none, none, count, 5, 'web(b)') web(c))", "web(vis(bar, PI, none, none, count, 5, 'web~(b)') web(c))"]]);
KEPT("an attribute of a tag, and not what stands beside one", [["<a href=\"https://x.y/?q=web(1)\" title='web(\"b\")'>web(c)</a>", "<a href=\"https://x.y/?q=web~(1)\" title='web~(\"b\")'>web(c)</a>"], ["web(<i title=\"slide(a)\">b</i>) x = \"web(c)\"", "web(<i title=\"slide~(a)\">b</i>) x = \"web(c)\""], ["a < b web(c) d = 'web(e)' > f", "a < b web(c) d = 'web(e)' > f"], ["<a title=\"b > c\" href='/?q=web(1)'>web(c)</a>", "<a title=\"b > c\" href='/?q=web~(1)'>web(c)</a>"]]);
KEPT("a call that has no end, and a longer name", [["action(infobox, a, web(b) chain(c, web(d))", "action(infobox, a, web(b) chain(c, web~(d))"], ["my_action(a, b, web(c)) action(trigger, a, cobweb(b) web(c))", "my_action(a, b, web(c)) action(trigger, a, cobweb(b) web~(c))"], ["action(trigger, web(a))", "action(trigger, web(a))"], ["action(infobox, web(<i title='C:\\'>a</i>), web(b))", "action(infobox, web(<i title='C:\\'>a</i>), web~(b))"]]);
// ---- which // is a comment. Each text three ways: cut out, blanked (every place in the text stays), and as a subtitle has it, whole lines alone
var NOTE = function (name, a) { ok('comments: ' + name, tr(function () { return a.map(function (x) {
  var r = penumbraStripLineComments(x[0]), b = penumbraStripLineComments(x[0], 'blank'), end = function (s) { return s.replace(/ +(?=\n|$)/g, ''); };
  return b.length !== x[0].length || end(b) !== end(r) ? 'blanked, it is ' + b : r === x[0] ? 'as typed' : r; }); }), a.map(function (x) { return x[1]; })); };
NOTE('one behind an odd quote mark, with another in it', [["Don't worry\n// it's a note\ncount()", "Don't worry\n\ncount()"], ["The dogs' bowl\n// don't\ncount()", "The dogs' bowl\n\ncount()"], ['5" pipe // 6" pipe\ncount()', 'as typed'], ['It says "x\n// a note\ny" and', 'as typed'], ["web(the dogs' bowl // a note\nthe cats' bowl)", "web(the dogs' bowl \nthe cats' bowl)"], ["He said 'it's // many' of count()", "He said 'it's "],
  ["case(1 = 1, 'the dogs\\' // bowl', no) end", 'as typed'], ["case(1 = 1, (a 'b (c' d), 'x // y\nz') case(1 = 1, Awards (FY '24), 'x // y\nz')", 'as typed'], ['count() // say "x\ncount() // a "note', 'count() \ncount() ']]);
NOTE('...with one in the parentheses of a call', [["case(1 = 1, Awards (FY '24), no) // it's\ncount()", "case(1 = 1, Awards (FY '24), no) \ncount()"], ["case(1 = 1, (FY '24), // it's\n no)", "case(1 = 1, (FY '24), \n no)"], ["case(1 = 1, Don't, no) // it's", "case(1 = 1, Don't, no) "]]);
NOTE('...between calls whose odd marks the engine takes for characters', [["case(1 = 1, Awards (FY '24), no)\n// a note\nweb(<b>case(1 = 1, 'it\\'s many', 'few')</b>) case(1 = 1, (FY '25), no)", "case(1 = 1, Awards (FY '24), no)\n\nweb(<b>case(1 = 1, 'it\\'s many', 'few')</b>) case(1 = 1, (FY '25), no)"], ["(FY '24) case(1 = 1, (TYPE = 'a // b'), no) // it's", "(FY '24) case(1 = 1, (TYPE = 'a // b'), no) "]]);
NOTE('...but a text in quotes stays whole where the code is not finished, or has a ) too many', [["case(1 = 1, (TYPE = 'a) // b') and (1 = 1), no) :(", 'as typed'], ["1) case(1 = 1, (TYPE = 'a) // b'),\n no)", 'as typed']]);
NOTE('...in web(), noweb() and slide(), which hold prose', [["web(Don't worry\n// it's a note\ncount())", "web(Don't worry\n\ncount())"], ["slide(The dogs' bowl\n// don't\n, true)", "slide(The dogs' bowl\n\n, true)"]]);
NOTE('a text in quotes holds none', [["case(1 = 1, 'a // b', \"c // d\") // e", "case(1 = 1, 'a // b', \"c // d\") "], ["case(1 = 1, 'it\\'s // many', no)", 'as typed'], ["case(1 = 1, (a 'b // c' d), no)", 'as typed'], ["action(infobox, A, 'raw|<p>a\n// b</p>') // it's", "action(infobox, A, 'raw|<p>a\n// b</p>') "], ["<a href='//x.y/z'>Don't</a> // it's", "<a href='//x.y/z'>Don't</a> "], ["<p title='a\n// b'>x</p> // it's", "<p title='a\n// b'>x</p> "], ["He said \"a // b\" // it's", 'He said "a // b" ']]);
NOTE('an address, a search and a text in backticks hold none', [["Don't go to https://x.y/z, it's closed // gone", "Don't go to https://x.y/z, it's closed "], ["count(PI = //Exact//) // it's", 'count(PI = //Exact//) '], ["`a // b` // it's", '`a // b` '], ['a / b // c', 'a / b ']]);
ok('comments: a subtitle loses the lines that are one', tr(function () { return ["Don't\n  // it's\nb", '// a\nb', "Don't\r\n// it's\r\n// (so\r\nb", 'a\n// b', '// a', "case(1 = 1, a,\n // it's\n c)"].map(function (x) { return penumbraStripLineComments(x, 'lines'); }); }), ["Don't\nb", 'b', "Don't\r\nb", 'a', '', 'case(1 = 1, a,\n c)']);
ok('comments: ...and keeps what stands behind something', tr(function () { return ['Fall // Spring', 'count() // a\nb', "case(1 = 1, 'a\n// b', c)", 'https://x.y/z', '<pre>a\n// b\n</pre>', '<pre>a</i>\n// b\n</pre>', '<code>\n// b\n</CODE >', '<pre>a\n<code>\n// b\n</code>'].map(function (x) { return penumbraStripLineComments(x, 'lines') === x; }); }), [true, true, true, true, true, true, true, true]);
ok('comments: ...or in <pre> and <code>, but not behind one that never closes', tr(function () { return ['<pre>a\n// b\nc', '<pre>a</pre>\n// b\nc', '</pre><pre>a\n// b\nc', '<pre>a</code>\n// b\n</pre>\n// d'].map(function (x) { return penumbraStripLineComments(x, 'lines'); }); }), ['<pre>a\nc', '<pre>a</pre>\nc', '</pre><pre>a\nc', '<pre>a</code>\n// b\n</pre>']);
ok('comments: long texts at once', tr(function () { var t0 = performance.now(), n = ["(' ) ", 'case(1, "a\' (', "' // x\n", '\\\' "b', "case(('", '<a b="', 'https://a '].map(function (x) { return penumbraStripLineComments(Array(Math.ceil(20000 / x.length)).join(x) + '// x').length > 0; }), ms = performance.now() - t0; return [n.length, ms < 2000 || ms]; }), [7, true]);
window.__ED = "Don't worry\n// it's vis(bar, STATUS, none, none, count, 10, One, true, false, 400, 200)\nvis(line, PI, none, none, count, 5, 'It\\'s // two', true, false, 400, 200)";
ok('comments: the Chart menu lists no chart of one', tr(function () { return enumerateVisCallsInEditor().map(function (e) { return e.config.title; }); }), ["It's // two"]);
ok("comments: an info box's condition and place behind one", tr(function () { return _infoboxCallKeep("action(infobox, 'Don\\'t', count() > 0, // it's (a\n raw|x, subtitle)"); }), { condition: 'count() > 0', placement: 'subtitle' });
ok('comments: a chart with one in it is not minimized by a save', tr(function () { return ["Awards (FY '24)", "'Don\\'t // go'"].map(function (x) { return _pnbChartMinCallEdit("vis(bar, STATUS, none, none, count, 10, " + x + ", true, " + (/go/.test(x) ? '' : "// it's\n ") + "false, 400, 200)", true).why || 'done'; }); }), ['comment', 'done']);
ok('comments: a mark behind one is read', tr(function () { return penumbraOddMarked("Don't worry\n// it's (a\n(FY '24) count()").replace(/\x03/g, '\u2019'); }), "Don't worry\n// it's (a\n(FY \u201924) count()");
// ---- what the page's functions and the mail's read alike: t_mailsum.php holds the mail's to this list. use: what a comma behind an odd quote mark parts in a call; ends: what
// stands behind a call's end; odd: the marks that are characters, here curly (0: as typed); args: one call's arguments; notes: the text without its // comments (0: as typed)
var BOTH = {"use": [
 ["case", "1 = 1, The dogs' bowl, no", "1 = 1 | The dogs' bowl | no"],
 ["case", "1 = 2, The dogs' bowl, 2 = 2, yes, no", "1 = 2 | The dogs' bowl | 2 = 2 | yes | no"],
 ["case", "1 = 1, The dogs' bowl, big and small, no", "1 = 1 | The dogs' bowl, big and small, no"],
 ["case", "1 = 1, The dogs' bowl, <b class=\"x\">big</b>, no", "1 = 1 | The dogs' bowl, <b class=\"x\">big</b>, no"],
 ["case", "1 = 2, x, PI = Dogs', a, b", "1 = 2 | x | PI = Dogs' | a | b"],
 ["case", "Dogs', a, b", "Dogs' | a | b"],
 ["case", "1 = 2, no, The sponsors' awards, by year", "1 = 2 | no | The sponsors' awards, by year"],
 ["now", "MMMM 'YY, h:mm a", "MMMM 'YY, h:mm a"],
 ["now", "MMMM 'YY, +1 month", "MMMM 'YY | +1 month"],
 ["date_format", "DAY, MMMM 'YY, h:mm a", "DAY | MMMM 'YY, h:mm a"],
 ["date_format", "DAY, MMMM 'YY, +1 month", "DAY | MMMM 'YY | +1 month"],
 ["date_format", "Dogs', YYYY, h:mm", "Dogs' | YYYY | h:mm"],
 ["count", "PI = Dogs', Ann", "PI = Dogs', Ann"],
 ["count", "PI = Dogs', all", "PI = Dogs' | all"],
 ["sum", "Dogs' cost, PI = x", "Dogs' cost | PI = x"],
 ["sum", "AMOUNT, PI = Dogs', Ann", "AMOUNT | PI = Dogs', Ann"],
 ["sum", "AMOUNT, PI = Dogs', all", "AMOUNT | PI = Dogs' | all"],
 ["rank", "1, Dogs' cost, PI = x", "1 | Dogs' cost | PI = x"],
 ["rank", "1, AMOUNT, PI = Dogs', Ann", "1 | AMOUNT | PI = Dogs', Ann"],
 ["string", "uppercase, The dogs' bowl, big", "uppercase | The dogs' bowl, big"],
 ["string", "replace, The dogs' bowl, bowl, dish", "replace | The dogs' bowl | bowl | dish"],
 ["string", "nosuch, The dogs' bowl, big", "nosuch | The dogs' bowl, big"],
 ["info", "The dogs' bowl, big", "The dogs' bowl, big"],
 ["lookup", "Dogs' cost, 1, x", "Dogs' cost | 1 | x"],
 ["data", "1, Dogs' cost, x", "1 | Dogs' cost | x"],
 ["fixed", "Dogs', 2", "Dogs' | 2"],
 ["fixed", "(FY '24), 2", "(FY '24) | 2"]],
"use_page": [
 ["web", "The dogs' bowl, big and small", "The dogs' bowl, big and small"],
 ["chain", "The dogs' bowl, fullscreen", "The dogs' bowl | fullscreen"],
 ["chain", "Go, search|dogs', theme|dark", "Go | search|dogs' | theme|dark"],
 ["chain", "Go, search|dogs', Ann B", "Go | search|dogs', Ann B"],
 ["action", "infobox, The dogs' bowl, raw|a, b", "infobox | The dogs' bowl | raw|a | b"],
 ["action", "infobox, Show, raw|The dogs' bowl, and more", "infobox | Show | raw|The dogs' bowl, and more"],
 ["action", "infobox, Show, raw|The dogs' bowl, subtitle", "infobox | Show | raw|The dogs' bowl | subtitle"],
 ["action", "infobox, Show, PI = Dogs', raw|x", "infobox | Show | PI = Dogs' | raw|x"],
 ["action", "search, Dogs, PI = Dogs', N > 0", "search | Dogs | PI = Dogs' | N > 0"],
 ["action", "search, Dogs, PI = Dogs', Ann", "search | Dogs | PI = Dogs', Ann"]],
"ends": [
 ["web(case(1 = 1, 'x', 'web(<b style=\\'color:red\\'>x</b>) y')) end", " end"],
 ["web(\\'a 'b) c' d\\') end", " end"],
 ["web(<a title='C:\\'>x</a>) and web(<a title='C:\\'>y</a>) end", " and web(<a title='C:\\'>y</a>) end"],
 ["web(5\\\" a) b\\\" c) end", " b\\\" c) end"],
 ["web(\\'a) it's b\\' c) end", " end"],
 ["format(cell, PI, PI = Dogs', color:red) end", " end"],
 ["format(cell, PI, (PI = Dogs'), color:red) end", " end"],
 ["web(\\'a\\' b) and 'c) d' end", " and 'c) d' end"],
 ["web(case(1 = 1, \\'it\\\\'s a) b\\', no)) end", " end"],
 ["web(C:\\') x', y) end", " x', y) end"],
 ["web(the dogs\\' bowl) and \\'c) d\\' end", " and \\'c) d\\' end"]],
"odd": [
 ["case(1 = 1, The PIs' list of FY '24, The sponsors' list) end", "case(1 = 1, The PIs’ list of FY ’24, The sponsors’ list) end"],
 ["case(1 = 1, FY '24 and '25 (the PIs' list), no) end", "case(1 = 1, FY ’24 and ’25 (the PIs’ list), no) end"],
 ["case(1 = 1, The PIs' list, the dogs' bowl) end", 0],
 ["case(1 = 1, NC State (NCSU)'s list, 'no') end", "case(1 = 1, NC State (NCSU)’s list, 'no') end"],
 ["case(1 = 1, Acme Inc.'s list, 'no') end", "case(1 = 1, Acme Inc.’s list, 'no') end"],
 ["case(1 = 1, <b>Smith</b>'s and {PI}'s list, a, 'no') end", 0],
 ["case(1 = 1, <b>Smith</b>'s list, 'no') and case(1 = 1, {PI}'s list, 'no') end", "case(1 = 1, <b>Smith</b>’s list, 'no') and case(1 = 1, {PI}’s list, 'no') end"],
 ["case(1 = 1, 'Awards FY '24', 'no') end", "case(1 = 1, 'Awards FY '24’, 'no') end"],
 ["case(1 = 1, 'no', 'The PIs' list (all)') end", "case(1 = 1, 'no', 'The PIs' list (all)’) end"],
 ["case(1 = 1, the list isn\\'t long, no) end", "case(1 = 1, the list isn\\’t long, no) end"],
 ["case(1 = 1, 'x\\' y', 'b') end", 0],
 ["(FY '24) case(1 = 1, 'see (the 'best) ones' x, no)", "(FY ’24) case(1 = 1, 'see (the 'best) ones' x, no)"],
 ["(FY '24) case(1 = 1, string(uppercase, 'see 'Find' (or 'Search')'), 'x')", "(FY ’24) case(1 = 1, string(uppercase, 'see 'Find' (or 'Search')'), 'x')"],
 ["(FY '24) case(1 = 1, FY '24, no) (FY '25) end", "(FY ’24) case(1 = 1, FY ’24, no) (FY ’25) end"],
 ["(FY '24) case(1 = 1, case(1 = 1, '24) x', 'a'), Awards (FY '25))", "(FY ’24) case(1 = 1, case(1 = 1, '24) x', 'a'), Awards (FY ’25))"],
 ["(FY '24) case(1 = 1, 'see (the 'best' ones) x', no)", "(FY ’24) case(1 = 1, 'see (the 'best' ones) x', no)"],
 ["(FY '24) case(1 = 1, 'Awards (FY '24)', no)", "(FY ’24) case(1 = 1, 'Awards (FY ’24)', no)"],
 ["case(1 = 1, The dogs' bowl, no) end", "case(1 = 1, The dogs’ bowl, no) end"],
 ["case(1 = 1, The dogs' and cats' bowls, no) end", 0],
 ["case(1 = 1, The PIs' list, 'no') end", "case(1 = 1, The PIs’ list, 'no') end"],
 ["case(1 = 1, 5\" pipe, \"no\") end", "case(1 = 1, 5” pipe, \"no\") end"],
 ["case(1 = 1, The PIs' list, no) case(1 = 1, The cats' dish, no)", "case(1 = 1, The PIs’ list, no) case(1 = 1, The cats’ dish, no)"],
 ["web(the PIs' (and sponsors') list)", "web(the PIs’ (and sponsors’) list)"],
 ["case(1 = 1, FY '24, no) (see the PIs' list)", "case(1 = 1, FY ’24, no) (see the PIs’ list)"],
 ["case(1 = 1, FY '24, no) the PIs' list", "case(1 = 1, FY ’24, no) the PIs' list"],
 ["case(1 = 1, '24 awards', no) (the PIs' list)", "case(1 = 1, '24 awards', no) (the PIs’ list)"],
 ["case(1 = 1, see '24 awards) net' x, no)", 0],
 ["case(1 = 1, '24: a) net, b) (gross', no)", 0],
 ["case(1 = 1, 'see 'the dogs' bowl (or 'cats') there', no)", 0],
 ["case(1 = 1, \"a \"b\" 5\" (c\", no)", 0],
 ["case(1 = 1, The dogs' and cats' and 'x, no) end", "case(1 = 1, The dogs’ and cats’ and ’x, no) end"],
 ["case(1 = 1, The PIs' (the \"best), no) end", "case(1 = 1, The PIs’ (the ”best), no) end"],
 ["case(1 = 1, The PIs' '24 awards': new, no) end", "case(1 = 1, The PIs’ '24 awards': new, no) end"],
 ["string(concat, count(), ' ', The PIs' list) end", "string(concat, count(), ' ', The PIs’ list) end"],
 ["case(1 = 1, The dogs', 'it\\'s x', no) end", "case(1 = 1, The dogs’, 'it\\'s x', no) end"],
 ["case(1 = 1, The dogs' bowl, 'it\\'s') end", "case(1 = 1, The dogs’ bowl, 'it\\'s') end"],
 ["case(1 = 1, 5\" (a), \\\"b (c\\\", no) end", 0],
 ["web(<b>case(1 = 1, case(1 = 1, \"(Fall '24\", no), no) Fall '24) case(1 = 2, no, \"(the dogs' bowl\"))</b>) it's end", "web(<b>case(1 = 1, case(1 = 1, \"(Fall '24\", no), no) Fall ’24) case(1 = 2, no, \"(the dogs' bowl\"))</b>) it's end"],
 ["noweb(Fall '24 case(1 = 1, '(many', no) and case(1 = 1, 'all of 5)', no)) end", "noweb(Fall ’24 case(1 = 1, '(many', no) and case(1 = 1, 'all of 5)', no)) end"],
 ["case(1 = 2, no, '(many') rows) and (the dogs') bowl end", "case(1 = 2, no, '(many') rows) and (the dogs’) bowl end"],
 ["case(1 = 1, The dogs' bowl, 'it\\'s case(1 = 1, \\'1) a\\', no)') it's", "case(1 = 1, The dogs’ bowl, 'it\\'s case(1 = 1, \\'1) a\\', no)') it's"],
 ["case(1 = 1, The dogs' \\'new bowl, 'it\\'s') end", "case(1 = 1, The dogs’ \\’new bowl, 'it\\'s') end"],
 ["case(1 = 1, The dogs' \\\\'90s \\'x (\\\\' b, 'no') end", 0],
 ["case(1 = 1, The dogs' bowl, '1) a') end", "case(1 = 1, The dogs’ bowl, '1) a') end"],
 ["case(1 = 1, '24) and 'x' end", "case(1 = 1, ’24) and 'x' end"],
 ["case(1 = 1, The dogs' bowl, 'a \\'b (c\\' d') end", "case(1 = 1, The dogs’ bowl, 'a \\'b (c\\' d') end"],
 ["case(1 = 1, '24 a) (gross', no) end", 0],
 ["case(1 = 1, A (FY '24) and B (FY '25), no) end", "case(1 = 1, A (FY ’24) and B (FY ’25), no) end"],
 ["case(1 = 1, The PIs\\' list, the dogs\\' bowl) end", "case(1 = 1, The PIs\\’ list, the dogs\\’ bowl) end"],
 ["web(<a title='C:\\temp\\'>x</a>) and web(<a title='C:\\temp\\'>y</a>) end", 0],
 ["case(1 = 1, (all)'small, few', The PIs' list) end", "case(1 = 1, (all)'small, few', The PIs’ list) end"],
 ["string(concat, 'Smith', 's awards', in FY '24) end", "string(concat, 'Smith', 's awards', in FY ’24) end"],
 ["string(concat,'Smith','s awards',in FY '24) end", "string(concat,'Smith','s awards',in FY ’24) end"],
 ["chain('s-Gravenhage, all', the PIs' list) end", "chain('s-Gravenhage, all', the PIs’ list) end"],
 ["case(1 = 1, <b title='s list, all'>x</b> of the PIs' list, no) end", "case(1 = 1, <b title='s list, all'>x</b> of the PIs’ list, no) end"],
 ["case(1 = 1, <b>'s'</b>, The PIs' list) end", "case(1 = 1, <b>'s'</b>, The PIs’ list) end"],
 ["case(1 = 1, FY '24 and '25, 's-Gravenhage) end", "case(1 = 1, FY ’24 and ’25, ’s-Gravenhage) end"],
 ["case(1 = 2, 'round the clock, case(1 = 1, no rows, ' and ')) end", 0],
 ["case(1 = 1, work 'til 5, 'a, b') end", "case(1 = 1, work ’til 5, 'a, b') end"],
 ["case(1 = 2, the dogs' list, 1 = 1, The PIs' bowl for FY '23, Totals (FY '24) too) end", "case(1 = 2, the dogs’ list, 1 = 1, The PIs’ bowl for FY ’23, Totals (FY ’24) too) end"],
 ["case(1 = 1, The PIs' list, all ', no) end", 0],
 ["case(1 = 1, '24 awards, no) end", "case(1 = 1, ’24 awards, no) end"],
 ["case(1 = 1, see 'the list, no) end", 0],
 ["case(count() > 5, The PIs' list in FY '24, ') end", 0],
 ["string(concat, the PIs' list, ' (', count(), ')') end", "string(concat, the PIs’ list, ' (', count(), ')') end"],
 ["string(concat, 5\" pipe, \" (\", count(), \" rows)\") end", "string(concat, 5” pipe, \" (\", count(), \" rows)\") end"],
 ["case(1 = 1, \"Smith\"'s list, \"Jones\"'s list) end", 0]],
"ends_rule": [
 ["web('a) end", "no end"],
 ["format(cell, PI, PI = Dogs', x) end", "no end"],
 ["format(cell, PI, PI = O'Brien, x) end", " end"]],
"args": [
 ["(FY '24), 'x\\', y', b", "(FY '24) | x', y | b"],
 ["(FY '24), \\'x, y\\', b", "(FY '24) | \\'x, y\\' | b"],
 ["(FY '24), dogs\\' x, y\\', b", "(FY '24) | dogs\\' x | y\\' | b"],
 ["(FY '24), 5\\\" x, 6\\\", b", "(FY '24) | 5\\\" x | 6\\\" | b"],
 ["(FY '24), it's, 'x'", "(FY '24) | it's | x"],
 ["(FY '24), \\'it\\\\'s x, y\\', b", "(FY '24) | \\'it\\\\'s x, y\\' | b"],
 ["(FY '24), \\\\'a, 'b', c\\\\', d", "(FY '24) | \\\\'a | b | c\\\\' | d"]],
"cond": [
 ["PI = 'O\\'Brien'", "PI = 'O’Brien'"],
 ["PI = 'O'Brien'", "PI = 'O’Brien'"],
 ["PI != 'Dogs\\' bowl' and N > 0", "PI != 'Dogs’ bowl' and N > 0"],
 ["'rock \\'n\\' roll'", "'rock ’n’ roll'"],
 ["\\'x' y", "’x' y"],
 ["('\\'99 list', 'a')", "('’99 list', 'a')"],
 ["A = \"5\\\" pipe\"", "A = \"5” pipe\""],
 ["\"\\\"Best\\\" co\"", "\"”Best” co\""],
 ["A = '5\" of O\\'Brien'", "A = '5\" of O’Brien'"],
 ["A = \"5\\\" of O'Brien\"", "A = \"5” of O'Brien\""],
 ["A='O\\'Brien',b", "A='O’Brien',b"],
 ["(PI = 'O\\'Brien' or PI = 'a') and B = \"c\"", "(PI = 'O’Brien' or PI = 'a') and B = \"c\""],
 ["{PI} = 'O\\'Brien'", "{PI} = 'O’Brien'"],
 ["count(PI = 'O\\'Brien') > 3", "count(PI = 'O’Brien') > 3"],
 ["PATH = 'C:\\' and PI = 'O\\'Brien'", "PATH = 'C:\\' and PI = 'O’Brien'"],
 ["A = 'a\\\\\\'b'", "A = 'a’b'"],
 ["PI = 'Müller\\'s'", "PI = 'Müller’s'"],
 ["PI = 'Zoë's'", "PI = 'Zoë’s'"],
 ["PI = 'O\\'Brien\nand Co'", "PI = 'O’Brien\nand Co'"],
 ["PI = 'Smith\\'", 0],
 ["PI != 'x\\' and PI = 'Smith'", 0],
 ["PI = 'x\\' or PI = 'Smith' or PI = 'y'", 0],
 ["PI = 'Smith'and ST = 'Open'", 0],
 ["PI = 'O''Brien'", 0],
 ["PI = O'Brien", 0],
 ["PI = O\\'Brien", "PI = O’Brien"],
 ["PI = \"O'Brien\"", 0],
 ["PI = \"O\\'Brien\"", 0],
 ["A = '5\\\" pipe'", 0],
 ["PI = 'Dogs' bowl'", 0],
 ["PI = Dogs' and A = 'b'", 0],
 ["PI = 'Smith", 0],
 ["PI = 'O\\'Brien", "PI = ’O’Brien"],
 ["''", 0],
 ["PI = 'a' and B = \"c's\"", 0],
 ["PI = 'x\\' and ST = ' Open'", 0],
 ["ST = ' a ' and PI = 'x\\' or PI = ' b'", 0],
 ["PI = x'a\\'b'", "PI = x’a’b'"],
 ["PI = 'O\\'Brien' and ST = ' Open'", "PI = 'O’Brien' and ST = ' Open'"],
 ["A = //it's \\'x// and PI = 'O\\'Brien'", "A = //it's \\'x// and PI = 'O’Brien'"],
 ["A = /^'\\'/ and PI = 'O\\'Brien'", "A = /^'\\'/ and PI = 'O’Brien'"],
 ["{Dean\\'s 'pick} = 'O\\'Brien'", "{Dean\\'s 'pick} = 'O’Brien'"],
 ["A = !/^'/i and PI = 'O\\'Brien'", "A = !/^'/i and PI = 'O’Brien'"],
 ["A = //a 'b\\'c' d//", 0],
 ["A = /a 'b\\'c' d/", 0],
 ["{a 'b\\'c' d} = 1", 0],
 ["A = //a 'b\\'c' d// or PI = 'O\\'Brien'", "A = //a 'b\\'c' d// or PI = 'O’Brien'"],
 ["'ST' <> /[=<>]/ and PI ne O'Neil", 0],
 ["PI = O'Neil or ST = '' or ST = 'Open'", 0],
 ["PI = 'O\\'Brien'and ST = 'Open'", "PI = 'O’Brien'and ST = 'Open'"],
 ["A = \"5\\\" pipe\"or PI = 'x'", "A = \"5” pipe\"or PI = 'x'"],
 ["'O\\'Brien'and \"Open\"", "'O’Brien'and \"Open\""],
 ["ST='Open'and A=//Dogs' bowl//", 0],
 ["PI='Smith'or A contains Dogs'", 0],
 ["PI='Smith'or A=/s' b/", 0],
 ["A=\"Dogs' bowl\"or PI='Smith'", 0],
 ["PI = 'Smith'or ST 'Open' or ST = 'Closed'", 0],
 ["TOWN = 'Cote d'Or'", "TOWN = 'Cote d’Or'"],
 ["TOWN = 'Cote d\\'Or' and PI = 'x'", "TOWN = 'Cote d’Or' and PI = 'x'"],
 ["A = 'Say \\'Tom\\' and \"Jerry\"'", "A = 'Say ’Tom’ and \"Jerry\"'"],
 ["PATH = 'C:\\' or A contains Dogs'", "PATH = 'C:\\' or A contains Dogs’"],
 ["PATH = \"C:\\\" or A contains 5\"", "PATH = \"C:\\\" or A contains 5”"],
 ["PATH = \"C:\\New \\\" and COST \"5\"", 0],
 ["PATH = 'C:\\' or PI = 'O\\'Brien'", "PATH = 'C:\\' or PI = 'O’Brien'"],
 ["PI = 'O\\'Brien' and PATH != 'C:\\new\\'", "PI = 'O’Brien' and PATH != 'C:\\new\\'"],
 ["PATH = 'C:\\' and YEAR = 'FY \\'25'", "PATH = 'C:\\' and YEAR = 'FY ’25'"],
 ["PATH = 'C:\\New \\' and YEAR = 'FY \\'25'", "PATH = 'C:\\New \\' and YEAR = 'FY ’25'"],
 ["PATH = 'C:\\O'B\\'", "PATH = 'C:\\O’B\\'"],
 ["PATH = 'C:\\O'B\\' or COST <> '5'", "PATH = 'C:\\O’B\\' or COST <> '5'"],
 ["PATH = 'C:\\O'B\\' or \"COST (K)\" <> 'x'", "PATH = 'C:\\O’B\\' or \"COST (K)\" <> 'x'"],
 ["AWARD 'C'3'", "AWARD 'C’3'"],
 ["A = 'FY \\'25'or DEAN'S PICK != \"no\"", "A = 'FY ’25'or DEAN'S PICK != \"no\""],
 ["YEAR != 'FY \\'25'and AWARD \"A-1\"", "YEAR != 'FY ’25'and AWARD \"A-1\""],
 ["A = \"a\\'b 5\\\" x\"", "A = \"a\\'b 5” x\""],
 ["A = 'Dogs\\' bowl'and N >= 33", "A = 'Dogs’ bowl'and N >= 33"],
 ["(PATH = 'C:\\O\\'B\\') and TOWN = 'Coeur d'Alene'", "(PATH = 'C:\\O’B\\') and TOWN = 'Coeur d’Alene'"],
 ["PATH = 'D:\\x\\' or A '!urgent'", 0],
 ["PATH = 'D:\\x\\' and A '//srv/x'", 0],
 ["PATH = \"D:\\x\\\" and TOWN 'Coeur d'Alene'", "PATH = \"D:\\x\\\" and TOWN 'Coeur d’Alene'"],
 ["PATH = \"D:\\x\\\" and TOWN 'Coeur d'Alene' or \"COST\" '6'", "PATH = \"D:\\x\\\" and TOWN 'Coeur d’Alene' or \"COST\" '6'"],
 ["FY = '24 and ST = 'Open'", 0],
 ["FY = \\'24 or PI = \\'Lee\\'", "FY = ’24 or PI = 'Lee'"],
 ["FY = \\'24 or PI = 'O\\'Brien'", "FY = ’24 or PI = 'O’Brien'"],
 ["(FY contains '24) and ST = 'Open'", 0],
 ["A contains Dogs\\' and ST = \\'Open\\'", "A contains Dogs’ and ST = 'Open'"],
 ["A contains Dogs\\' and ST = 'Open'", "A contains Dogs’ and ST = 'Open'"],
 ["A contains 5\\\" and PI = 'O\\'Brien'", "A contains 5” and PI = 'O’Brien'"],
 ["A contains Dogs' or A = '24", 0],
 ["FY = \\'24 or FY = Dogs\\'", "FY = ’24 or FY = Dogs’"],
 ["FY = '25 and A = \"Dogs' bowl\"", 0],
 ["FY = '24 or 'Smith'", 0],
 ["FY = '24 and A 'Smith' ST 'Open'", 0],
 ["A = 'x and B = y'", 0],
 ["A = 'x and B = y' or FY = '24", 0],
 ["A = 5\" or A='Dogs\\''", "A = 5” or A='Dogs’'"],
 ["A = 5\" or B=\"x\"", 0],
 ["A contains 5'' or B='x'", 0],
 ["A = 5\"\" or B=\"x\"", 0],
 ["A = ''24 or B='x'", 0],
 ["A = 6'2\\'\\' or B=\"5\\\" x\"", "A = 6’2’’ or B=\"5” x\""],
 ["A = 5\"x7\" or B = 'O\\'Brien'", "A = 5”x7\" or B = 'O’Brien'"],
 ["A = D.C.'s or B = 'O\\'Brien'", "A = D.C.’s or B = 'O’Brien'"],
 ["A != \"7\"\"\" or B = \"x\"", 0],
 ["A = \"6'2\"\"\"", 0],
 ["A contains 'FY '24'", 0],
 ["A = 'Dogs'' or A = \"5\"\"", 0],
 ["A = ''25'", 0],
 ["FY '24 PI = 'Lee'", 0],
 ["A contains \"5\" pipe\"", 0],
 ["A = 'O''Brien Smith'", 0],
 ["A = 'x' 'y 'z'", 0],
 ["A = 'Dean's list and \"Co\"'", "A = 'Dean’s list and \"Co\"'"],
 ["A = '\"x", 0],
 ["A = '24 or B <> /'/", 0],
 ["A != \"D:\\x\\\"or A != 5\"", "A != \"D:\\x\\\"or A != 5”"],
 ["(A != '24) or B = Trustees'", 0],
 ["PI = \\\"Smith\\\" and A = 'Dogs\\' bowl'", "PI = \"Smith\" and A = 'Dogs’ bowl'"],
 ["PI = \\\"Smith\\\" and ST = \\'Open\\'", "PI = \"Smith\" and ST = 'Open'"],
 ["PI = \\\"O\\'Brien\\\"", "PI = \"O'Brien\""],
 ["PI != \\\"Smith\\\"", "PI != \"Smith\""],
 ["PI = \\'O'Brien\\' and ST = \\'Open\\'", "PI = 'O’Brien' and ST = 'Open'"],
 ["PI = 'O\\\\\\'Brien'", "PI = 'O’Brien'"],
 ["A = /a 'b\\'c' d/ or PI = 'O\\'Brien'", "A = /a 'b\\'c' d/ or PI = 'O’Brien'"],
 ["{a 'b\\'c' d} = 1 or PI = 'O\\'Brien'", "{a 'b\\'c' d} = 1 or PI = 'O’Brien'"],
 ["YEAR = ('24) and PI = O'Brien and SIZE contains 6'", 0],
 ["PI = 'O\\'Brien' and YEAR = ('24)", "PI = 'O’Brien' and YEAR = (’24)"],
 ["PI / CO-PI = 'O\\'Brien'\n or PI / CO-PI = 'O\\'Neil'", "PI / CO-PI = 'O’Brien'\n or PI / CO-PI = 'O’Neil'"],
 ["A = /x\\/ or PI = 'O\\'Brien' or B = 'y/z'", "A = /x\\/ or PI = 'O’Brien' or B = 'y/z'"],
 ["FY = \\'24 and A contains \\'Smith\\'", "FY = ’24 and A contains 'Smith'"],
 ["FY = \\'24 and PI =\\'Lee\\'", "FY = ’24 and PI ='Lee'"],
 ["A = \\\"5\\\"\\\"", "A = \"5”\""],
 ["PI = \\'O\\'Brien\\'or \\'Lee\\'", "PI = 'O’Brien'or 'Lee'"],
 ["FY = \\'24 and A = \\'\\'90s list\\'", "FY = ’24 and A = '’90s list'"],
 ["A = \\'FY \\'24 and \\'25\\'", "A = 'FY ’24 and ’25'"],
 ["A = \\'the \\'24 or \\'25\\'", "A = 'the ’24 or ’25'"],
 ["PATH != 'C:\\' and A contains Dogs\\'", "PATH != 'C:\\' and A contains Dogs’"],
 ["PATH = 'C:\\'and A contains Dogs\\'", "PATH = 'C:\\'and A contains Dogs’"],
 ["PATH = '\\\\srv\\dogs\\' or PI = 'O\\'Brien'", "PATH = '\\\\srv\\dogs\\' or PI = 'O’Brien'"],
 ["A = 'C:\\x\\ and (\\'24) & Health'", "A = 'C:\\x\\ and (’24) & Health'"],
 ["PATH = C:\\O\\'B and PI = 'O\\'Brien'", "PATH = C:\\O’B and PI = 'O’Brien'"],
 ["A = \\'C:\\\\'\\' and PI = \\'Lee\\'", "A = 'C:’' and PI = 'Lee'"],
 ["FY = \\'24 and A = 'x\\'and N > 1", "FY = ’24 and A = 'x\\'and N > 1"],
 ["A = 'Dogs\\' bowl'or DEAN'S PICK != \"no\"", "A = 'Dogs’ bowl'or DEAN'S PICK != \"no\""],
 ["FY = \\'24/\\'25", "FY = ’24/’25"],
 ["PATH contains \"x\\\" or SIZE = 5\"", "PATH contains \"x\\\" or SIZE = 5”"],
 ["(PATH contains \"x\\\") or SIZE = 5\"", "(PATH contains \"x\\\") or SIZE = 5”"],
 ["A = \"5\\\" or N = 5\"", "A = \"5” or N = 5\""],
 ["A = 'Dogs\\' or K = Lee'", "A = 'Dogs’ or K = Lee'"],
 ["A = \"the \\\"Big\\\" and N = 5\"", "A = \"the ”Big” and N = 5\""],
 ["A = 'Dean\\'s files\\' and PI = 'O\\'Brien'", "A = 'Dean’s files\\' and PI = 'O’Brien'"],
 ["A = 'x\\' or N = O'B and PI = 'O\\'Brien'", "A = 'x\\' or N = O'B and PI = 'O’Brien'"],
 ["FY = '24 or PI =  'O\\'Brien'", "FY = ’24 or PI = 'O’Brien'"],
 ["FY = '24 or PI contains\n 'O\\'Brien'", "FY = ’24 or PI contains 'O’Brien'"],
 ["SIZE !=  5\" or PI = 'O\\'Brien'", "SIZE != 5” or PI = 'O’Brien'"],
 ["PI = 'a =  b' and A = 'O\\'Brien'", "PI = 'a =  b' and A = 'O’Brien'"],
 ["FY = '24 or 'A' = 'O\\'Brien'", "FY = ’24 or 'A' = 'O’Brien'"],
 ["FY = '24 or ('A' = 'O\\'Brien')", "FY = ’24 or ('A' = 'O’Brien')"],
 ["'24 or PATH contains '\\x\\'", "’24 or PATH contains '\\x\\'"],
 ["'24 and PI = O'Brien or PATH contains '\\x\\'", 0],
 ["A = 'Tom and \\'Jerry\\'' or FY = '24", "A = 'Tom and ’Jerry’' or FY = ’24"],
 ["PI = O\\\\\\'Brien", "PI = O’Brien"],
 ["A = 'x\\' or PI = 'O\\'Brien' and ST = 'Open'", "A = 'x\\' or PI = 'O’Brien' and ST = 'Open'"],
 ["PI = 'O\\'Brien' and A = 'x\\'", "PI = 'O’Brien' and A = 'x\\'"],
 ["A = 'x\\' and B = 'y\\' and PI = 'O\\'Brien'", "A = 'x\\' and B = 'y\\' and PI = 'O’Brien'"],
 ["A != 'Farmers\\' Market and NE Growers'", "A != 'Farmers’ Market and NE Growers'"],
 ["PI = 'O'Brien' and A != \"Trustees' or N = Lee\"", "PI = 'O’Brien' and A != \"Trustees' or N = Lee\""],
 ["A = \\\"x\\\" and FY = '24 and PI = O'Brien and SIZE = 6'", "A = \"x\" and FY = '24 and PI = O'Brien and SIZE = 6'"],
 ["A = \\\"R and N = 5\\\" or PI = \\'Lee\\'", "A = \"R and N = 5\" or PI = 'Lee'"],
 ["A = \\\"R and N = 5\\\" or PI = O'Brien", "A = \"R and N = 5\" or PI = O'Brien"],
 ["FY = \\'24 or FY = Dogs\\' or PI contains \\\"Lee\\\"", "FY = ’24 or FY = Dogs’ or PI contains \"Lee\""],
 ["A = \"say \\'hi\\' now\"", 0],
 ["A contains Dogs\\' and PI=\\'O\\'Brien\\'", "A contains Dogs’ and PI='O’Brien'"],
 ["FY = '24 and PI = O'Brien and SIZE = 6'", 0],
 ["FY = '24 AND PI = O'Brien AND SIZE = 6'", 0],
 ["A = 'Class of & '80s and FY & D'Angelo'", "A = 'Class of & ’80s and FY & D’Angelo'"],
 ["PI = 'O\\'Brien' and FY = '24 and TOWN = Coeur d'Alene and SIZE = 6'", "PI = 'O’Brien' and FY = '24 and TOWN = Coeur d'Alene and SIZE = 6'"],
 ["FY = '24 or A = '5\" of O\\'Brien'", "FY = ’24 or A = '5\" of O’Brien'"],
 ["A = \\\"Best\\\" or FY = '24", "A = \"Best\" or FY = ’24"],
 ["PI = 'O\\'Brien'and ST 'Open'", "PI = 'O’Brien'and ST 'Open'"],
 ["{A}'Dogs\\' bowl'", "{A}'Dogs’ bowl'"],
 ["PI = '24 or A = 5\" or A = \"5\\\" pipe\"", "PI = ’24 or A = 5” or A = \"5” pipe\""],
 ["PI = '24 and PI = 'O\\'Brien' or ST = 'Open'", "PI = ’24 and PI = 'O’Brien' or ST = 'Open'"],
 ["PI = \"Big and A = \"5\\\" pipe\" or ST = \"Open\"", "PI = ”Big and A = \"5” pipe\" or ST = \"Open\""],
 ["FY = '24 and PI = 'O\\'Neil' or ST = \"Dogs' Bowl\"", "FY = ’24 and PI = 'O’Neil' or ST = \"Dogs' Bowl\""],
 ["FY contains '24 and PI contains 'O\\'Brien'", "FY contains ’24 and PI contains 'O’Brien'"],
 ["FY eq '24 and PI eq 'O\\'Brien'", "FY eq ’24 and PI eq 'O’Brien'"],
 ["(FY contains '24) and PI = 'O\\'Brien'", "(FY contains ’24) and PI = 'O’Brien'"],
 ["A != 5\" and PI = 'O\\'Brien'", "A != 5” and PI = 'O’Brien'"],
 ["A gt 5\" and PI = 'O\\'Brien'", "A gt 5” and PI = 'O’Brien'"],
 ["PI = 'O\\'Brien' and SIZE = 6'", "PI = 'O’Brien' and SIZE = 6’"],
 ["TOWN = O'Neils' and A = \"5\\\" pipe\"", "TOWN = O’Neils’ and A = \"5” pipe\""],
 ["FY = '24 and PI != '' and PI = 'O\\'Brien'", "FY = ’24 and PI != '' and PI = 'O’Brien'"],
 ["FY contains '24 and A contains '\"Best\" co' or PI = 'O\\'Brien'", "FY contains ’24 and A contains '\"Best\" co' or PI = 'O’Brien'"],
 ["FY = \"24 and PI != \"\" and A = \"5\\\" pipe\"", "FY = ”24 and PI != \"\" and A = \"5” pipe\""],
 ["A contains 'Arts and Letters,' or PI = 'O\\'Brien'", "A contains 'Arts and Letters,' or PI = 'O’Brien'"],
 ["A = 'a and b = ' or PI = 'O\\'Brien'", "A = 'a and b = ' or PI = 'O’Brien'"],
 ["PI = 'O\\'Brien' and (A = 'a or b >')", "PI = 'O’Brien' and (A = 'a or b >')"],
 ["PI = 'O\\'Brien' and A != 'a or b >'", "PI = 'O’Brien' and A != 'a or b >'"],
 ["N = 4\" and A = \"x >\" and B = 'O\\'Brien'", "N = 4” and A = \"x >\" and B = 'O’Brien'"],
 ["N = 4\" and (A = \"x >\") and B = 'O\\'Brien'", "N = 4” and (A = \"x >\") and B = 'O’Brien'"],
 ["N = 4\" and B = 'O\\'Brien' and A = \"x >\"", "N = 4” and B = 'O’Brien' and A = \"x >\""],
 ["A = 'x >'and B = 'O\\'Brien'", "A = 'x >'and B = 'O’Brien'"],
 ["A = 'a and b ='or PI = 'O\\'Brien'", "A = 'a and b ='or PI = 'O’Brien'"],
 ["A != 'Arts and Letters, 'or PI = 'O\\'Brien'", "A != 'Arts and Letters, 'or PI = 'O’Brien'"],
 ["A contains Big Dogs' and PI = 'O\\'Brien'", "A contains Big Dogs' and PI = 'O’Brien'"],
 ["FY = '24 or PI = O'Brien or N = 5", 0],
 ["FY = '24 or PI = O'Brien and A = Dogs'", 0],
 ["FY = '24 and PI = O'Brien and SIZE = 6' or A = \"x\\\"y\"", "FY = '24 and PI = O'Brien and SIZE = 6' or A = \"x”y\""],
 ["'Smith' and N > 5 or PI = O\\'Brien'", "'Smith' and N > 5 or PI = O’Brien'"],
 ["A = ''24' or PI = 'O\\'Brien'", "A = '’24' or PI = 'O’Brien'"],
 ["A contains 'Jan '25' or PI = O\\'Brien", "A contains 'Jan ’25' or PI = O’Brien"],
 ["A = ''90s list' and PI = 'O\\'Brien'", "A = '’90s list' and PI = 'O’Brien'"],
 ["A = 'the 'x' and 'y' of it' or PI = 'O\\'Brien'", "A = 'the ’x' and 'y' of it' or PI = 'O’Brien'"],
 ["A = '24 or A = 'x or \\'y\\''", "A = ’24 or A = 'x or ’y’'"],
 ["A = 'Girls\\' health and N > 3' or A != '24", "A = 'Girls’ health and N > 3' or A != ’24"],
 ["A = \\'24 or B = \\'x y\\' or C = Dogs\\'", "A = ’24 or B = 'x y' or C = Dogs’"],
 ["FY = '24 and A = 6\\' and PI = 'O\\'Brien'", "FY = ’24 and A = 6’ and PI = 'O’Brien'"],
 ["PATH = '\\\\srv\\x\\' or A contains Dogs'", "PATH = '\\\\srv\\x\\' or A contains Dogs’"],
 ["A != \"\\\"Co\\\"\"or Open", "A != ””Co”\"or Open"],
 ["A != \"\"Big\" and PI = 'O\\'Brien'", "A != \"”Big\" and PI = 'O’Brien'"],
 ["SIZE = 5\"and PI = 'O\\'Brien'", "SIZE = 5”and PI = 'O’Brien'"],
 ["A = 'Dean\\'s Office' or A = '24 or PI = O'Brien", "A = 'Dean’s Office' or A = ’24 or PI = O'Brien"],
 ["A = Neil's' or PI = 'O\\'Brien'", "A = Neil’s’ or PI = 'O’Brien'"],
 ["Dogs' or PI = 'O\\'Brien'", "Dogs' or PI = 'O’Brien'"],
 ["A != \\'9 and 10\\'", "A != '9 and 10'"],
 ["A != \\'24 hours or N = 5\\' and PI = \\'Smith or N = 5\\'", "A != '24 hours or N = 5' and PI = 'Smith or N = 5'"],
 ["FY != \\'24 AND SIZE = 6\\'", "FY != ’24 AND SIZE = 6’"],
 ["'PI = 'O\\'Brien''", "PI = 'O’Brien'"],
 ["\"A = \"5\\\" pipe\"\"", "A = \"5” pipe\""],
 ["'FY = '24 and PI = 'O\\'Brien''", "FY = ’24 and PI = 'O’Brien'"],
 ["'PI = 'O'Brien''", "PI = 'O’Brien'"],
 ["'PI = 'Smith''", 0],
 ["'Smith' and FY = '24 or PI = 'O\\'Brien'", "'Smith' and FY = ’24 or PI = 'O’Brien'"],
 ["\"24 or PI = 'O\\'Brien' or FY = Dogs'", "”24 or PI = 'O’Brien' or FY = Dogs’"],
 ["{A}'Dogs\\' bowl' or FY = '24", "{A}'Dogs’ bowl' or FY = ’24"],
 ["C:\\O\\'B and PI = 'O\\'Brien'", "C:\\O’B and PI = 'O’Brien'"],
 ["Dogs\\\" bowl and PI != \\\"Smith\\\"", "Dogs” bowl and PI != \"Smith\""],
 ["(A = 'x\\') and PI = 'O\\'Brien'", "(A = 'x\\') and PI = 'O’Brien'"],
 ["PI = \"a or b = c\\\" and D = 5\"", "PI = \"a or b = c” and D = 5\""],
 ["TITLE = \\\"\\\\\\\"Big\\\\\\\" and small\\\"", "TITLE = \"”Big” and small\""],
 ["PATH contains \"x\\\" or \"PI NAME\" = 5\"", "PATH contains \"x\\\" or \"PI NAME\" = 5”"],
 ["PATH contains \"x\\\" or 'PI NAME' = 5\"", "PATH contains \"x\\\" or 'PI NAME' = 5”"],
 ["YEAR = '24 and PI = O'Brien and SIZE = 6' and TITLE = Dean\\'s", "YEAR = '24 and PI = O'Brien and SIZE = 6' and TITLE = Dean’s"],
 ["A contains Dogs'or PI = 'O\\'Brien'", "A contains Dogs’or PI = 'O’Brien'"]],
"ruletext": [
 ["'TITLE = 'Smith''", "TITLE = 'Smith'"],
 ["'TITLE = 'Smith' and STATUS = 'Open''", "TITLE = 'Smith' and STATUS = 'Open'"],
 ["\"TITLE = \"Smith\"\"", "TITLE = \"Smith\""],
 ["'TITLE = O\\'Brien'", "TITLE = O'Brien"],
 ["\"TITLE contains 5\\\"\"", "TITLE contains 5”"],
 ["'TITLE = C:\\'", "TITLE = C:\\"],
 ["'end of year'", "end of year"],
 ["\"'New York'\"", "'New York'"],
 ["\"5\" pipe\"", "5\" pipe"],
 ["'TITLE contains Dogs' or TITLE contains '24'", "TITLE contains Dogs' or TITLE contains '24"],
 ["\"TITLE contains '5\" of O'Brien' or TITLE = '5\" pipe'\"", "TITLE contains '5\" of O'Brien' or TITLE = '5\" pipe'"],
 ["'Smith' and STATUS = 'Open'", 0],
 ["'TITLE' = 'O\\'Brien'", 0],
 ["\"TITLE\" contains 5\"", 0],
 ["'C:\\' or TITLE = 'Smith'", 0],
 ["'O'Brien' or 'Smith'", 0],
 ["\"Dean's Office\"or TITLE contains \"Ann\"", 0],
 ["'Dogs'and TITLE contains 'Ann'", 0],
 ["'Dogs' bowl' or STATUS = 'Open'", 0],
 ["TITLE = 'Smith'", 0],
 ["'TITLE = \\'R and N = 5\\''", "TITLE = 'R and N = 5'"],
 ["'TITLE = \\'24 or STATUS = Dogs\\''", "TITLE = ’24 or STATUS = Dogs’"],
 ["'TITLE = \\'24 or {STATUS} = Dogs\\''", "TITLE = ’24 or {STATUS} = Dogs’"],
 ["'TITLE = \\'24 or status contains Dogs\\''", "TITLE = ’24 or status contains Dogs’"],
 ["\"TITLE = '5\\\" pipe or LT care' and STATUS = \\\"x\\\"\"", "TITLE = '5\" pipe or LT care' and STATUS = \"x\""],
 ["'NE REGION' != 'Yes'", 0],
 ["'NE REGION' contains 'n/a' or TITLE = 'x'", 0],
 ["'TITLE > 65' = 'Yes'", 0],
 ["'TITLE > 65' contains 'Yes'", 0],
 ["'NE REGION = Yes' or 'TITLE > 65' = 'Yes'", "NE REGION = Yes' or 'TITLE > 65' = 'Yes"],
 ["''TITLE' = 'Smith''", "'TITLE' = 'Smith'"],
 ["\"\"TITLE\" != \"Smith\"\"", "\"TITLE\" != \"Smith\""],
 ["\"TITLE != \\\"O\\'Brien\\\"\"", "TITLE != \"O'Brien\""],
 ["'FY '24'", "FY '24"],
 ["\"'FY '24'\"", "'FY '24'"],
 ["''24'", "'24"],
 ["'TITLE' contains 7'", 0],
 ["'TITLE' = 'x' or TITLE contains 7'", 0],
 ["'Smith' and TITLE contains 7'", 0],
 ["'Dogs' bowl'", "Dogs' bowl"],
 ["\"<5%\"", 1, 0],
 ["\"p = 0.05\"", 1, 0],
 ["\"TITLE Smith\"", 1, 0],
 ["\"# 5\"", 1, 0],
 ["\"<5%\"", "<5%"],
 ["\"<5%\" and STATUS = \"Open\"", 1, 0],
 ["\"TITLE = Smith\"", 1, "TITLE = Smith"],
 ["\"{TITLE > 65} = Yes\"", 1, "{TITLE > 65} = Yes"],
 ["\"'New York'\"", 1, "'New York'"],
 ["\"\\\"New York\\\"\"", 1, "\"New York\""],
 ["'\\'New York\\''", 1, "'New York'"],
 ["\"# > 5\"", 1, "# > 5"],
 ["'Dogs\\' bowl'", 1, 0],
 ["\"\"TITLE\" = \"x\"\"", 1, "\"TITLE\" = \"x\""]],
"notes": [
 ["'Tis the season\n// the PIs' list\ncount()", "'Tis the season\n\ncount()"],
 ["slide('<p>1) one // two</p>', true) count()", 0],
 ["noweb('1) Fall // Spring' and more) count()", 0],
 ["web('1) one\n// two', x) count()", 0],
 ["web('24 awards // a note\nfor the PIs' list) end", "web('24 awards \nfor the PIs' list) end"],
 ["an http(s):// address (FY '24)", 0],
 ["case(1 = 1, the '90s and Acme Inc.'s totals, // a')\n12 rows) and so on", "case(1 = 1, the '90s and Acme Inc.'s totals, \n12 rows) and so on"],
 ["case(1 = 1, the PIs' list (all), 'a // b') case(1 = 1, 'x', no)", 0],
 ["case(1 = 1, the list (isn\\'t 'a // b' long), no) end", 0],
 ["case(1 = 1, 'FY '24 awards', \"(many\") it's // (see 'x)", "case(1 = 1, 'FY '24 awards', \"(many\") it's "],
 ["case(1 = 1, the colleges' awards, // see (this\n'a, b') (count())", "case(1 = 1, the colleges' awards, \n'a, b') (count())"],
 ["case(1 = 1, FY '23 and FY '24, the sponsors' list) // it's\nend", "case(1 = 1, FY '23 and FY '24, the sponsors' list) \nend"],
 ["case(1 = 1, Acme Inc.'s list, 'no') // it's\nend", "case(1 = 1, Acme Inc.'s list, 'no') \nend"],
 ["case(1 = 1, 'Awards FY '24', 'no') // it's\nend", "case(1 = 1, 'Awards FY '24', 'no') \nend"],
 ["case(1 = 1, the list isn\\'t long, no) // it's\nend", "case(1 = 1, the list isn\\'t long, no) \nend"],
 ["case(1 = 1, it's // a ')\ncount()", "case(1 = 1, it's \ncount()"],
 ["Pipe 12\"x\n// or 14\"x8\ncount()", "Pipe 12\"x\n\ncount()"],
 ["case(1 = 1, say \"a\n// b, no) c\" of count()", "case(1 = 1, say \"a\n"],
 ["The \"first\n// second \" of count()", "The \"first\n"],
 ["say \"case(1 = 1, a // b\" c, no)", "say \"case(1 = 1, a "],
 ["Fall '24 count() // don't", "Fall '24 count() "],
 ["Don't case(1 = 1, the dogs' bowl\n// the '24 list\n, no) end", "Don't case(1 = 1, the dogs' bowl\n\n, no) end"],
 ["Don't case(1 = 1, (a 'b\n// c\nd' e), no) end", "Don't case(1 = 1, (a 'b\n\nd' e), no) end"],
 ["1) case(1 = 1, (a 'b\n // c) d' e\n), no) end", 0],
 ["see `a // b` of count()", 0],
 ["HTTP://X.Y/z count() // a note", "HTTP://X.Y/z count() "],
 ["todo:// 'later'", "todo:"],
 ["case(1 = 1, 'it\\'s // many', no) end", 0],
 ["Fall '24 \\' // Spring '25", "Fall '24 \\' "],
 ["'a\n// b\nc' count()", 0],
 ["'24\n// '25' count()", "'24\n"],
 ["note://hidden count()", "note:"],
 ["sftp://host.edu/a 'b' count()", 0],
 ["case(1 = 1, The dogs' bowl, no)\n// 'x'\ncount()", "case(1 = 1, The dogs' bowl, no)\n\ncount()"],
 ["case(1 = 1, Awards (FY '24), no)\n// 1) note\ncase(1 = 1, Awards (FY '24), no)", "case(1 = 1, Awards (FY '24), no)\n\ncase(1 = 1, Awards (FY '24), no)"],
 ["case(1 = 1, 'a (b\n// c) d', no) (FY '24)", 0],
 ["case(1 = 1, 'see 'the dogs' bowl\n// x' there', no)", 0],
 ["<i title=\"a\n// b\n\">x</i> count()", 0],
 ["1) case(1 = 1, (a ' b), no) (c // d' e), x) end", 0],
 ["case(1 = 1, (a ' b\\'s\nx // c'\n d' e), no) (FY '24)", 0],
 ["case(1 = 1, 'see 'Find'\n// (or dogs' x, no)", 0],
 ["FY '24 awards\n// see the dogs' count()", "FY '24 awards\n"],
 ["case(1 = 1, The dogs' bowl, no)\n// a note\ncount(TYPE = 'A')", "case(1 = 1, The dogs' bowl, no)\n\ncount(TYPE = 'A')"],
 ["case(1 = 1, see (the \"best), no)\n// ((a \"note) x) (FY '24)", "case(1 = 1, see (the \"best), no)\n"],
 ["case(1 = 1, see (the \"best), no)\n// a \"note) x) (b\nend", "case(1 = 1, see (the \"best), no)\n\nend"],
 ["1) case(1 = 1, see (the \"best), no)\n// a \"note) x)\nend", "1) case(1 = 1, see (the \"best), no)\n\nend"]]};
var HOW = { use: function (x) { return penumbraCallArgs(x[0], x[1]).join(' | '); }, ends: function (x) { var i = penumbraCallEnd(x[0], x[0].indexOf('('), null, true); return i === -1 ? 'no end' : x[0].slice(i + 1); },
  odd: function (x) { var m = penumbraSnippetOddQuotes(x[0]); return m === x[0] ? 0 : m.replace(/\x03\x03/g, '\u2019').replace(/\x04\x04/g, '\u201d'); }, args: function (x) { return parseFunctionArgs(x[0]).join(' | '); },
  notes: function (x) { var r = penumbraStripLineComments(x[0]); return r === x[0] ? 0 : r; } };
HOW.use_page = HOW.use;
var RCOLS = ['TITLE', 'STATUS', 'NE REGION', 'TITLE > 65'], _pnbWithVirtualCols = function (c) { return c; }, _pnbExpandedCols = function (a, b, c) { return c; };
HOW.ruletext = function (x) { var r = penumbraRuleText(x[0], RCOLS, x.length > 2); return r === x[0] ? 0 : r.replace(/\x03\x03/g, '\u2019').replace(/\x04\x04/g, '\u201d'); };
HOW.cond = function (x) { var r = penumbraConditionQuotes(x[0]); return r === x[0] ? 0 : penumbraConditionQuotes(r) !== r ? 'again: ' + penumbraConditionQuotes(r) : r.replace(/\x03\x03/g, '\u2019').replace(/\x04\x04/g, '\u201d'); };
HOW.ends_rule = function (x) { var i = penumbraCallEnd(x[0], x[0].indexOf('(')); return i === -1 ? 'no end' : x[0].slice(i + 1); };
Object.keys(BOTH).forEach(function (k) { BOTH[k].forEach(function (x) { ok('both, ' + k + ': ' + x.slice(0, -1).join(' ').replace(/\n/g, ' / '), tr(function () { return HOW[k](x); }), x[x.length - 1]); }); });
// ...and the page's alone. plain: Custom Code's calls; wait: a subtitle's, one with another in it later; prep: the calls that wait for an inner one, their first letter shown as #
var ALONE = { plain: [["case(1, 'case(1, \\'it\\\\'s a) b\\', no)', no) end", "<1> end"], ["case(1 = 1, 'say (\\'C:\\\\', no) end", "<1> end"], ["case(1 = 1, the PIs\\' list (\\\\' or \\'), no) end", "<1>, no) end"], ["case(1 = 1, \\'90s 'x' (C:\\\\' or \\'), no) end", "<1>, no) end"],
  ["case(1, 'case(1, \\'it\\\\'s\\', no)', no) end", "<1> end"], ["case(1, the dogs\\' bowl (FY \\'24), no) end", "<1> end"], ["case(1, \\\\'a) 'b' c\\\\', no) end", "<1> 'b' c\\\\', no) end"]],
 wait: [["case(1 = 1, 'it\\'s count()', no) end", "<1> end"], ["case(1 = 1, C:\\') and 'x) y'", "<1> and 'x) y'"], ['case(1 = 1, "a) b\\") end"', '<1> end"'], ["case(1 = 1, the dogs\\' bowl) and \\'a) b\\' 'c) d'", "<1> and \\'a) b\\' 'c) d'"], ["case(1 = 1, C:\\\\'(\\' )", "case(1 = 1, C:\\\\'(\\' )"],
  ['case(1 = 1, <b class=\\"x\\">count()</b> 5", no) end', '<1> end'], ['case(1 = 1, "a \\" b" count(), 5" c) end', 'case(1 = 1, "a \\" b" <1>, 5" c) end'], ['case(1 = 1, \x02count() (\x02, no) end', '<1> end'], ["case(1 = 1, 'see 'Search \x021,250\x02 dogs' b) c', no) end", '<1> end'],
  ["case(1, The dogs' bowl, no) case(1, 'x', no)", '<1> <2>'], ["case(1, FY '24, no) case(1, 'x', no)", '<1> <2>'], ['case(1, 5" pipe, no) case(1, "x", no)', '<1> <2>'], ["case(1 = 2, no 'x', count(PI = The dogs')) end", "case(1 = 2, no 'x', <1>) end"]],
 prep: [['case(1 = 1, case(2, a, b) 5\\" x, no) and 6\\"', '1 #ase(1 = 1, case(2, a, b) 5\\" x, no) and 6\\"'], ['case(1 = 1, case(2, a, b) \\"x \x02 y\\" z \'w\x02, no) end', '1 #ase(1 = 1, case(2, a, b) \\"x \x02 y\\" z \'w\x02, no) end'],
  ['case(1 = 1, <b class=\\"c\\">x</b>, case(2, a, b)) end', '1 #ase(1 = 1, <b class=\\"c\\">x</b>, case(2, a, b)) end']] };
HOW.plain = function (x) { return calls(x[0], NA)[0]; }; HOW.wait = function (x) { return calls(x[0], NA, 'wait')[0]; }; HOW.prep = function (x) { var p = penumbraSnippetPassPrep(x[0], [].concat(PENUMBRA_SNIPPET_FN_NAMES).join('|')); return p.masked + ' ' + p.text.replace(/[\uE100-\uE17F]/g, '#'); };
// ...a condition that goes into the search box, which knows no marks: a value with both kinds as an exact one, //5" of O'Brien//, or behind contains as a pattern
[["PI = 'O\\'Brien' and A = 'b'", "PI = \"O'Brien\" and A = 'b'"], ["PI = 'O'Brien'", "PI = \"O'Brien\""], ["PI = 'Smith\\'", "PI = 'Smith\\'"], ["A = '5\" of O\\'Brien' and PI = 'O\\'Brien'", "A = //5\" of O'Brien// and PI = \"O'Brien\""], ["A=='5\" of O\\'Brien'", "A==//5\" of O'Brien//"],
 ["A != '5\" of O\\'Brien'", "A != //5\" of O'Brien//"], ["A <> '5\" of O\\'Brien'", "A <> //5\" of O'Brien//"], ["A ne '5\" of O\\'Brien'", "A ne //5\" of O'Brien//"], ["A contains '5\"/O\\'B (x)'", "A contains /5\".O'B \\(x\\)/"], ["'5\" of O\\'Brien'", "/5\" of O'Brien/"], ["A = Smith or ('5\" of O\\'Brien' and N > 5)", "A = Smith or (/5\" of O'Brien/ and N > 5)"], ["N > '5\" of O\\'Brien'", "N > '5\" of O\\'Brien'"],
 ["FY = \\'24 and A = \\'Open\\'", "FY = \"'24\" and A = 'Open'"], ["A contains Dogs\\' and PI = 'O\\'Brien'", "A contains \"Dogs'\" and PI = \"O'Brien\""], ["FY = '24 and A = 'Open'", "FY = '24 and A = 'Open'"],
 ["A contains Dogs\\' and PI=\\'O\\'Brien\\'", "A contains \"Dogs'\" and PI=\"O'Brien\""], ["FY = \\'24 and PI = O\\'Brien and ST=\\'Open\\'", "FY = \"'24\" and PI = O'Brien and ST='Open'"], ['A = \\"5\\"\\"', "A = '5\"'"], ["FY = \\'24/\\'25", "FY = \"'24/'25\""], ["FY = \\'24 and A = 'O\\'Brien'", "FY = \"'24\" and A = \"O'Brien\""],
 // a year or an inch mark there gets quotes of its own, or its mark would pair with the next one
 ['ST = \\"Open\\" and FY contains \'24', "ST = \"Open\" and FY contains \"'24\""], ["SIZE=5\" or FY=\\'24", "SIZE='5\"' or FY=\"'24\""], ["SIZE Contains 5\" or PI = 'O\\'Brien'", "SIZE Contains '5\"' or PI = \"O'Brien\""], ["(FY = \\'24) or SIZE = 5\\\"", "(FY = \"'24\") or SIZE = '5\"'"], ["(SIZE != 6'2\\\") or FY = \\'24", "(SIZE != //6'2\"//) or FY = \"'24\""], ["SIZE contains 6'2\\\" or FY = \\'24", "SIZE contains /6'2\"/ or FY = \"'24\""],
 ["SIZE = 8\"x10\" or PI = 'O\\'Brien'", "SIZE = '8\"x10\"' or PI = \"O'Brien\""], ["PI = 'O\\'Brien' or SIZE = 8\"x10\"", "PI = \"O'Brien\" or SIZE = '8\"x10\"'"], ["(SIZE = 8\"x10\") and FY = \\'24", "(SIZE = '8\"x10\"') and FY = \"'24\""],
 ["5\\\" of O'Brien", "5\" of O'Brien"], ["\\'24", "\"'24\""], ["FY = '24 and B != '' and PI = Dogs' and N = O\\'Brien", "FY = '24 and B != '' and PI = Dogs' and N = O'Brien"]]
 .forEach(function (x) { ok('a condition for the search box: ' + x[0], tr(function () { return penumbraConditionQuotes(x[0], true); }), x[1]); });
// (2026-12-28, lastquote) ...and one that a command has, "search|PI = 'O\'Brien'" in a chain, a toggle, a layout or a strip's button, or a pivot's filter: its text lost one \ with the quotes round it, or kept it. A prompt that waits for
// its answer stays as it is typed
[["TITLE = 'O\\'Brien'", "TITLE = \"O'Brien\""], ["TITLE = 'O'Brien'", "TITLE = \"O'Brien\""], ["TITLE = '5\" of O\\'Brien'", "TITLE = //5\" of O'Brien//"], ["TITLE = '5\\\" pipe'", "TITLE = '5\" pipe'"], ['TITLE != \\"5\\\\" pipe\\"', "TITLE != '5\" pipe'"], ["TITLE = 'Dogs\\' bowl' and N > 5", "TITLE = \"Dogs' bowl\" and N > 5"],
 ["TITLE = 'Smith'", "TITLE = 'Smith'"], ['TITLE = "O\'Brien"', 'TITLE = "O\'Brien"'], ["TITLE = O'Brien", "TITLE = O'Brien"], ['TITLE = \\"Smith\\"', 'TITLE = "Smith"'], ['TITLE = "Dogs\\\' bowl" or FY = "\\\'24"', 'TITLE = "Dogs\' bowl" or FY = "\'24"'], ['TITLE = \\"Smith\\" or TITLE contains \'24', 'TITLE = "Smith" or TITLE contains "\'24"'], ['TITLE = "C:\\" or A = "b"', 'TITLE = "C:\\" or A = "b"'], ["TITLE '5\" of O\\'Brien'", "TITLE /5\" of O'Brien/"], ["TITLE = '5\" of O\\'Brien'", "TITLE = //5\" of O'Brien//"], ["TITLE > '5\" of O\\'Brien'", "TITLE > '5\" of O\\'Brien'"], ["TITLE = '[PROMPT;type=text;name=\"it\\'s\"]'", "TITLE = '[PROMPT;type=text;name=\"it\\'s\"]'"], ['', ''], [null, '']]
 .forEach(function (x) { ok("a command's condition: " + x[0], tr(function () { return _pnbStepCondition(x[0]); }), x[1]); });
// ...and what a prompt's answer becomes in one: in quotes there, a mark of their kind in it gets a \, or Dogs' bowl ended its text. [what stands before it, behind it, the answer, what goes in]
[["chain(Go, \"search|TITLE = '", "'\")", "Dogs' bowl", "Dogs\\' bowl"], ["chain(Go, 'search|TITLE = \\'", "\\'')", "Dogs' bowl", "Dogs\\\\' bowl"], ["chain(Go, \"search|TITLE = '", "'\")", "5\" of O'Brien", "5\\\" of O\\'Brien"], ["toggle_switch(Mine, \"on|filter|TITLE = '", "'\")", "Dogs' bowl", "Dogs\\' bowl"],
 ["action(search, \"Go, please\", \"TITLE contains '", "'\")", "Dogs' bowl", "Dogs\\' bowl"], ["filter_strip('Who|*', '+Mine|TITLE = \\'", "\\'')", "Dogs' bowl", "Dogs\\\\' bowl"], ["action(trigger, Go, \"pivot|TOWN|none|AMOUNT|count|nested|nested|asc|3|none|none|none|none|none|none|TITLE = '", "'\")", "Dogs' bowl", "Dogs\\' bowl"],
 // (a | in the condition before it; the last of several steps; an apostrophe in the name; one of several picks, whose template has the marks)
 ["chain(Go, \"filter|A = /^(?:x|y)$/ and TITLE = '", "'\")", "Dogs' bowl", "Dogs\\' bowl"], ["filter_strip('Who|*', \"+Mine|A = /^(?:x|y)$/ and TITLE = '", "'\")", "Dogs' bowl", "Dogs\\' bowl"], ["layout_switch(\"All|search|\", \"Mine|cards|off;search|TITLE = '", "'\")", "Dogs' bowl", "Dogs\\' bowl"],
 ["layout_switch(\"Mine|filter|A = Smith;search|A = 1 or TITLE = '", "'\")", "Dogs' bowl", "Dogs\\' bowl"], ["layout_switch(\"Mine|filter|A = Smith;subtitle|'", "'\")", "Dogs' bowl", "Dogs' bowl"],
 ["action(search, Dean's list, \"TITLE = '", "'\")", "Dogs' bowl", "Dogs\\' bowl"], ["chain(Go, \"search|(TITLE = '", undefined, "Dogs' bowl", "Dogs\\' bowl", "'"],
 // (stays: a name behind an earlier command, and what stands behind a condition; a position whose name begins as a strip's button; words of case())
 ["layout_switch(\"All|search|\", \"+ New|subtitle|'", "'\")", "Dogs' bowl", "Dogs' bowl"], ["case(1 = 1, \"search|TITLE = '", "'\", no)", "Dogs' bowl", "Dogs' bowl"],
 ["layout_switch(\"All|search|\", \"Rows of '", "'|flat\")", "Dogs' bowl", "Dogs' bowl"], ["filter_strip('Who|*', \"+Smith|TITLE = Smith\", \"+'", "'|TITLE = Lee\")", "Dogs' bowl", "Dogs' bowl"], ["filter_strip('Who|*', \"+Mine|TITLE = Smith\", \"Of '", "'|TOWN\")", "Dogs' bowl", "Dogs' bowl"],
 ["action(search, Go, \"TITLE = Smith\") chain(\"Rows of '", "'\", \"flat\")", "Dogs' bowl", "Dogs' bowl"], ["layout_switch(\"All|search|TITLE = Smith|'", "'\")", "Dogs' bowl", "Dogs' bowl"], ["action(search, 'Dogs, \"", "\"', TITLE = Smith)", '5" pipe', '5" pipe'],
 // (stays: words of another command, a condition of a call, a value without quotes, one that is no condition)
 ["chain(Go, \"toast|'", "'\")", "Dogs' bowl", "Dogs' bowl"], ["count(\"TITLE = '", "'\")", "Dogs' bowl", "Dogs' bowl"], ["count(TITLE = '", "')", "Dogs' bowl", "Dogs\\' bowl"], ["chain(Go, \"search|TITLE = ", "\")", "O'Brien", "O'Brien"], ["chain(Go, \"search|TITLE = '", "'\")", 'Smith', 'Smith'],
 ["action(search, \"TITLE = '", "'\", Smith)", "Dogs' bowl", "Dogs' bowl"], ["filter_strip('Who|*', \"+Mine '", "'|TITLE = Smith\")", "Dogs' bowl", "Dogs' bowl"]]
 .forEach(function (x) { ok("a command's condition, an answer: " + x[0] + '[' + x[2] + ']' + x[1], tr(function () { return penumbraEscapeSnippetValue(x[2], penumbraSnippetQuoteState(x[0]), x[1], x[4]); }), x[3]); });
// (the page alone: a mail reads no no-break space)
ok('a condition: a no-break space is a space', tr(function () { return ["PI = 'Smith'\u00a0or A contains Dogs'", "PI\u00a0=\u00a0'O\\'Brien'", "PI != 'Smith'\u00a0", "PI = 'O\\'Brien'\u00a0or A contains Dogs\\'"].map(function (x) { return penumbraConditionQuotes(x); }); }), ["PI = 'Smith'\u00a0or A contains Dogs'", "PI\u00a0=\u00a0'O\x03\x03Brien'", "PI != 'Smith'\u00a0", "PI = 'O\x03\x03Brien'\u00a0or A contains Dogs\x03\x03"]);
ok('a condition: long texts at once', tr(function () { var t0 = performance.now(), n = ["'O\\'Brien' and ", "\\'", "'a\\' ", "O'B", '"\\"', "/x' ", '{a ', "//a' ", '//=', "'=", " 'a'or "].map(function (x) { return penumbraConditionQuotes("PI = 'O\\'Brien' " + Array(Math.ceil(100000 / x.length)).join(x)).length > 0; }), odd = [Array(27).join("\\'a"), Array(1200).join(" 'a"), Array(800).join('\\"a b" ')].map(function (x) { return penumbraConditionQuotes("A = '" + x).length > 0; }).length, more = penumbraConditionQuotes("PI = 'O\\'Brien' and A = /x " + Array(41).join('\\\\')).length + penumbraConditionQuotes("PI = 'O\\'Brien' and A = 'C:\\' and" + Array(3501).join(' ')).length > 3500, ms = performance.now() - t0; return [n.length, odd, more, ms < 3000 ? 'quick' : Math.round(ms) + ' ms']; }), [11, 3, true, 'quick']);   // 0.2 s; 9 s without the limits in its pattern; a / alone and doubled backslashes behind it held the tab
Object.keys(ALONE).forEach(function (k) { ALONE[k].forEach(function (x) { ok(k + ': ' + x[0], tr(function () { return HOW[k](x); }), x[1]); }); });
ok('a chart of an info box in full screen: with an odd quote mark in its title', tr(function () { return ["vis(bar, PI, N, count, Awards (FY '24))", "vis(bar, PI, none, The dogs' share, count)"].map(function (x) { var i = {}; try { _parseVisCallFromSnippet(x + ' end', i); } catch (e) { } return i.end === x.length - 1; }); }), [true, true]);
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
page += ''.join('<script>%s</script>' % safe(x) for x in ['var PENUMBRA_SNIPPET_FN_NAMES = ' + NAMES + ';'] + [fn(n) for n in LIFT + LATER] + [JS])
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
