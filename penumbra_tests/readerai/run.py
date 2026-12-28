# =============================================================================
# READERAI SUITE (2026-12-19) - Ask about this report, the page half: js/penumbra_reader_ai.js (the card, the plan's
# request, the steps, the chart builder's Describe box, the figures worked out on the page, the number check and the
# fill), its css, main.js's window.Penumbra.readerHost / window.Penumbra.readerAi (the readings and the lazy loader)
# and the #readerAiBtn click, index.php's pilot gate, asset lines, toolbar button and icon, Quick actions' two rows and
# its reader mode, where the question is typed and refused (js/penumbra_palette.js, askmerge 2026-12-22). The REAL main.js on the pvshade harness as the actlist suite builds it (the grouping dialog,
# the pivot builder and the chart builder lifted from the index.php under test, the action list, the column menu, the
# card view, Quick actions), PLUS the module, its css, the asset line and the toolbar button lifted from index.php.
# ai_reader.php and viz_describe.php are faked in driver.js: nothing here calls a model. guard_cases.json (beside
# test_readerai.php, the server half) is the number check's cases for both twins. Headless Edge over CDP; stages into
# %TEMP%\pnb_ra_*; writes nothing to the webroot.
#   py -3 run.py [--stage DIR] [--control] [--mutants | --mutant NAME[,NAME]] [--scn a,b]
# --control = live: the checks in LIVE_RED red (their change not live yet), every other check green. (Until a0e9029
#   put the module live, every check was red there.)
# =============================================================================
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)

HERE = os.path.dirname(os.path.abspath(__file__))
TESTS = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js', 'penumbra_tiles.js',
        'penumbra_colwidths.js', 'penumbra_presets.js', 'penumbra_grouplist.js', 'search_builder.js',
        'penumbra_keys.js', 'penumbra_colmenu.js', 'penumbra_cards.js',
        'penumbra_groupapply.js', 'penumbra_pivotapply.js']
CSSF = ['density.css', 'penumbra_colwidths.css', 'penumbra_grouplist.css', 'penumbra_colmenu.css', 'penumbra_cards.css']
JSDIR = ['chart-4.5.1.min.js', 'chartjs-plugin-datalabels-2.0.0.min.js', 'chartjs-chart-treemap-3.1.0.min.js', 'chartjs-chart-sankey-0.19.1.min.js', 'penumbra_charts.js', 'penumbra_geo_us.js']
# x*: the flat table; g*: grouped by H_GROUP, every level open; p*: the harness's saved pivot
SCN = ['xopen', 'xview', 'xretry', 'xsum', 'xnames', 'xguard', 'xchart', 'xnone', 'gsum', 'psum', 'xvalue', 'xrail', 'pfilt', 'xyear', 'xpal', 'pshut', 'xbox', 'xcold', 'xwarm', 'xfail', 'plong']
CHK = {
    'xopen': ['lazyBefore', 'lazyAfter', 'opened', 'examples', 'privacy', 'escClose', 'emptyAsk', 'palStatic', 'palStaticRun', 'palTyped', 'arrows'],
    'xview': ['planBody', 'planCols', 'planUnavail', 'viewApplied', 'viewUndo', 'viewCard', 'cardEsc', 'cardBack', 'escNoOpener', 'emptyAgain'],
    'xretry': ['retrySent', 'retryApplied', 'retryTwice'],
    'xsum': ['planFilterHidden', 'noValues', 'factRows', 'factGroups', 'factShares', 'factOthers', 'labelsNoNames', 'factPeriods', 'factChange',
             'factDates', 'factAvg', 'filled', 'escaped', 'figList', 'noUndo'],
    'xnames': ['namesFilter', 'namesLabels', 'namesPrivacy'],
    'xguard': ['twinCases', 'serverDropped', 'clientDigit', 'clientUnknown', 'clientDirection'],
    'xchart': ['chApplied', 'chDescribe', 'chSaid', 'chUndo', 'chRefused'],
    'xnone': ['noneNote', 'problems', 'err429', 'err0', 'oneAtATime', 'staleDropped', 'snapRefused', 'writeErr'],
    'gsum': ['gView', 'gFigures', 'gClosed'],
    'psum': ['pView', 'pFigures'],
    # (2026-12-20, raifix) the pilot's live check: a guessed value, the floating buttons, a filter over a pivot, the focus
    'xvalue': ['guessRefused', 'guessPicks', 'pickApplied', 'pickFocus', 'undoFocus', 'valueSetListed', 'neRefused', 'nePicked', 'zeroJoin', 'clearThen', 'pickReword', 'pickRows', 'clearRows', 'clearFocus'],
    'xrail': ['railClear', 'railMoved', 'railOver', 'railGone'],
    'pfilt': ['pfKept', 'pfFigures', 'pfUndo', 'pfGuess'],
    # (2026-12-22, yearcol) the r3deploy live check: a column of plain years (FY) asked by fiscal year gave no period
    'xyear': ['yearPeriods', 'yearOnce', 'yearCycle', 'yearsSent'],
    # (2026-12-22, viewfix) the user's test as a viewer: a sentence in Quick actions went to the Help Center; the AI not told
    # what the report closes to its viewers; an example it refuses
    'xpal': ['palFirst', 'palHowTo', 'palGuessed', 'palLocal', 'palWord', 'palCompare', 'palEditor', 'palElsewhere', 'flatExamples', 'palLine', 'palLineRow'],
    'pshut': ['shutExamples', 'shutTold', 'shutKept', 'shutFilter', 'shutPalette'],
    # (2026-12-22, askmerge) the user: fewer UIs; the question typed, waited for and refused in Quick actions' box
    'xbox': ['bxLoad', 'bxWait', 'bxEsc', 'bxBack', 'bxRefused', 'bxHeld', 'bxReword', 'bxAgain', 'bxEmpty', 'cardDrop', 'bxHints'],
    'xcold': ['coldEsc', 'coldNext', 'noBox', 'oldBox'],
    'xwarm': ['warmBox', 'warmEsc'],
    'xfail': ['failSaid'],
    # (2026-12-26, asktidy) the footer said "Enter ask" while a question was on its way; the examples (and over 20,000 rows the
    # years told to the AI) knew the first rows only: a report in date order showed its first year alone
    'plong': ['longExamples', 'longCols', 'longSafe'],
}
STATIC = ['S-asset', 'S-gate', 'S-btn', 'S-sym', 'S-loader', 'S-host', 'S-click', 'S-pal', 'S-twin', 'S-emdash']
# the checks live fails until their change is deployed (see --control); empty it once it is (raifix 12-20 is live:
# the guessed values, a filter over a pivot, the panel beside the floating buttons, focus). yearcol (2026-12-22) is
# live too, 25cf7c8: plain years asked by a finer time line come out by year, each figure once
# live too, viewfix 2026-12-22: a viewer's question first in Quick actions; the day, the years and what is closed told to the plan
# live too, askmerge 2026-12-23: the question in Quick actions' box, the answer on its card
# live too, asktidy 2026-12-26 (106bebf): no key hint while a question is on its way; a long report's examples, years and counts
LIVE_RED = []
M_LOAD = "                    loadingR = loadScript(RA.js || 'js/penumbra_reader_ai.js').then(function () {"
M_CLICK = "            $(document).on('click', '#readerAiBtn', function () { window.Penumbra.readerAi.open('', false); });"
P_ROW = "          hide: function () { return !window.PENUMBRA_READERAI_ASSETS || !el('readerAiBtn') || onDashboard(); }, needs: function () { return !!window.PENUMBRA_READERAI_ASSETS && !!el('readerAiBtn') && !onDashboard(); } },"
P_SEC = "        if (raiRow) { sections.splice(sections.indexOf(secQ), 0, { title: '', items: rai }); }   // (2026-12-19, readerai) the typed words asked of the reader AI, before Ask help"
P_ON = "        if (!window.PENUMBRA_READERAI_ASSETS || onDashboard() || !window.Penumbra || !window.Penumbra.readerAi) { return []; }\n"   # (viewfix) only where the report has it
I_GATE = ["    if (is_string($loadedShortId) && $loadedShortId !== '' && !is_file(__DIR__ . '/ai_reader.off') && is_file(__DIR__ . '/ai_reader_lib.php')) {\n",
          "        $readerAiPilot = pnb_rai_pilot(pnb_rai_pilot_read(__DIR__ . '/ai_reader_pilot.php'), (string)$loadedShortId, (string)$currentUserKey);\n",
          "        $readerAiOn = $readerAiPilot['on'];\n", "        $readerAiNames = $readerAiPilot['names'];\n", "    if ($readerAiOn): ?>\n"]
I_ASSET = ("    window.PENUMBRA_READERAI_ASSETS = {\n"
           "      js: 'js/penumbra_reader_ai.js?v=<?php echo filemtime('js/penumbra_reader_ai.js'); ?>',\n"
           "      css: 'css/penumbra_reader_ai.css?v=<?php echo filemtime('css/penumbra_reader_ai.css'); ?>',\n"
           "      names: <?php echo $readerAiNames ? 'true' : 'false'; ?>\n"
           "    };\n<?php endif; ?>\n")
I_BTN = ('              <?php if (!empty($readerAiOn)): ?><svg class="export-icon" id="readerAiBtn" role="button" tabindex="0" title="Ask about this report" '
         'aria-label="Ask about this report" viewBox="0 0 24 24"><use href="#pnbi-ask"/></svg><?php endif; ?>\n')
I_SYM = '        <symbol id="pnbi-ask" viewBox="0 0 24 24"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><path d="M12 17h.01"/></symbol>\n    </defs>\n'
MUTANTS = {
    # main.js: the loader, the readings, the button
    'm-lazy': ([('main', M_LOAD, "                    loadingR = loadScript('js/penumbra_reader_ai.js').then(function () {")], ['L-xopen-lazyAfter', 'S-loader'], ['xopen']),
    'm-css': ([('main', "                        document.head.appendChild(lnk);\n", "")], ['L-xopen-lazyAfter'], ['xopen']),
    'm-rows': ([('main', "                return _pnbHlRowsKept();\n            },\n            columns: function (rows) {", "                return masterRowData.slice();\n            },\n            columns: function (rows) {")],
               ['L-xsum-factRows', 'L-xsum-factGroups'], ['xsum']),
    'm-click': ([('main', M_CLICK, "")], ['S-click', 'L-xopen-lazyAfter'], ['xopen']),
    # index.php: the gate, the asset line, the button
    'm-gate': ([('index', "        $readerAiOn = $readerAiPilot['on'];\n", "        $readerAiOn = true;\n")], ['S-gate'], []),
    'm-asset': ([('index', "    window.PENUMBRA_READERAI_ASSETS = {\n", "    window.PENUMBRA_READERAI_ASSETS_OFF = {\n")], ['S-asset'], []),
    'm-btn': ([('index', I_BTN, "")], ['S-btn'], []),
    # the module: what is sent
    'm-names': ([('mod', "label: (k === 'p' || names || text === '(blank)') ? text : ''", "label: text")], ['L-xsum-noValues', 'L-xsum-labelsNoNames'], ['xsum']),
    'm-filter': ([('mod', "v.filter = f ? (namesOn() ? f : '(a filter is on: its text is not sent)') : '';", "v.filter = f;")], ['L-xsum-planFilterHidden'], ['xsum']),
    'm-json': ([('mod', "            if (json) return;\n", "")], ['L-xview-planCols'], ['xview']),
    'm-groupdesc': ([('mod', "if (g && Array.isArray(g.levels)) v.groupedBy =", "if (false) v.groupedBy =")], ['L-gsum-gView'], ['gsum']),
    'm-pivotdesc': ([('mod', "                if (p && typeof p === 'object' && p.ok !== false) {", "                if (false) {")], ['L-psum-pView'], ['psum']),
    # the figures
    'm-share': ([('mod', "if (share) fact('percent', g.v / total.v * 100, ph", "if (share) fact('percent', g.v / total.v, ph")], ['L-xsum-factShares'], ['xsum']),
    'm-others': ([('mod', "            if (list.length > n) {\n", "            if (false) {\n")], ['L-xsum-factOthers'], ['xsum']),
    'm-sort': ([('mod', "list.sort(function (x, y) { return (val(y) - val(x)) ||", "list.sort(function (x, y) { return (val(x) - val(y)) ||")], ['L-xsum-factGroups'], ['xsum']),
    'm-period': ([('mod', ".sort(function (x, y) { return x.o - y.o; }), cut = 0;", ".sort(function (x, y) { return y.o - x.o; }), cut = 0;")], ['L-xsum-factPeriods'], ['xsum']),
    'm-change': ([('mod', "                var d = z.v - a.v, dir =", "                var d = a.v - z.v, dir =")], ['L-xsum-factChange'], ['xsum']),
    # the number check and the fill
    'm-guard': ([('mod', "        if ((m = /\\p{N}/u.exec(rest))) return", "        if (false) return")], ['L-xguard-twinCases', 'L-xguard-clientDigit'], ['xguard']),
    'm-unknown': ([('mod', "if ((ids || []).indexOf(m[1]) === -1) return", "if (false) return")], ['L-xguard-twinCases', 'L-xguard-clientUnknown'], ['xguard']),
    'm-dir': ([('mod', "            if (f.value > 0 && !up) return 'a rise was written as a fall';\n", "")], ['L-xguard-clientDirection'], ['xguard']),
    'm-esc': ([('mod', "'\">' + esc(F.fills[id]) + '</b>';", "'\">' + F.fills[id] + '</b>';")], ['L-xsum-escaped'], ['xsum']),
    # the flow
    'm-retry': ([('mod', "                if (again || plan.fallback) throw new Fail(", "                if (true) throw new Fail(")], ['L-xretry-retrySent', 'L-xretry-retryApplied'], ['xretry']),
    'm-undo': ([('mod', "            return u.steps ? P().actions.undo() : { ok: true, summary: 'The chart builder was closed.' };",
                 "            return { ok: true, summary: 'The chart builder was closed.' };")], ['L-xview-viewUndo', 'L-xchart-chUndo'], ['xview', 'xchart']),
    'm-chartclose': ([('mod', "            $('#visualizationLightbox').find('.close-lightbox').first().trigger('click');\n", "")], ['L-xchart-chUndo'], ['xchart']),
    'm-chartready': ([('mod', "        if (plan.answer === 'chart' && !chartReady()) throw", "        if (false) throw")], ['L-xchart-chRefused'], ['xchart']),
    'm-seq': ([('mod', "    function cancel() { S.run = null; }\n", "    function cancel() { }\n")], ['L-xnone-staleDropped', 'L-xbox-bxEsc', 'L-xbox-bxBack', 'L-xbox-cardDrop'], ['xnone', 'xbox']),
    'm-busy': ([('mod', "        if (S.run) return no('One question at a time", "        if (false) return no('One question at a time")], ['L-xnone-oneAtATime'], ['xnone']),
    'm-snap': ([('mod', "        if (document.body.classList.contains('snapshot-comparison-active')) return no(", "        if (false) return no(")], ['L-xnone-snapRefused'], ['xnone']),
    'm-escclose': ([('mod', "            e.preventDefault(); e.stopImmediatePropagation(); close();\n", "")], ['L-xview-cardEsc', 'L-xbox-bxAgain'], ['xview', 'xbox']),
    'm-escdoc': ([('mod', "        window.addEventListener('keydown', function (e) {\n            if (e.key !== 'Escape'", "        document.addEventListener('keydown', function (e) {\n            if (e.key !== 'Escape'")],
                 ['L-xview-cardEsc'], ['xview']),
    'm-focus': ([('mod', "            try { x.focus(); } catch (e) { return false; }\n", "")], ['L-xview-cardEsc', 'L-xview-escNoOpener'], ['xview']),
    'm-empty': ([('pal', "&& !ui.input.value.trim() && !cmpOn()) { status('Type a question first.'); return; }   // (askmerge)", "&& !ui.input.value.trim() && !cmpOn()) { return; }   // (askmerge)")], ['L-xopen-emptyAsk'], ['xopen']),
    # Quick actions
    'm-palrow': ([('pal', P_ROW, "          hide: function () { return true; }, needs: function () { return false; } },")], ['L-xopen-palStatic', 'S-pal'], ['xopen']),
    'm-palsec': ([('pal', P_SEC, "        rai = []; asks = false;")], ['L-xopen-palTyped', 'S-pal'], ['xopen']),
    # (2026-12-22, viewfix) a sentence in Quick actions: whose row leads
    'm-palfirst': ([('pal', "        if (!pick && c.asks && !HOW_TO.test(t)) { pick = first(c.rai); }", "        if (false) { pick = first(c.rai); }")], ['L-xpal-palFirst', 'L-xpal-palGuessed', 'L-xpal-palEditor'], ['xpal']),
    'm-palhow': ([('pal', "if (!pick && c.asks && !HOW_TO.test(t))", "if (!pick && c.asks)")], ['L-xpal-palHowTo', 'L-xpal-palEditor'], ['xpal']),
    'm-palguess': ([('pal', "        if (pick && c.asks && guessed(pick)) { pick = null; }", "        if (false) { pick = null; }")], ['L-xpal-palGuessed', 'L-xpal-palEditor'], ['xpal']),
    'm-palnames': ([('pal', "{ return !namesAll(q, r); }", "{ return true; }")], ['L-xpal-palLocal'], ['xpal']),
    'm-palplain': ([('pal', " && PLAIN_ASK.test(c.vr.rest)", "")], ['L-xpal-palLocal'], ['xpal']),
    'm-palsearch': ([('pal', "            if (c.hand.indexOf(r) >= 0) { return !!c.vr && ", "            if (c.hand.indexOf(r) >= 0) { return false && ")], ['L-xpal-palGuessed'], ['xpal']),
    'm-palunder': ([('pal', "(top === raiRow ? [jarRow, helpRow] : [raiRow])", "(top === raiRow ? [] : [])")], ['L-xpal-palFirst', 'L-xpal-palLocal', 'L-xpal-palHowTo'], ['xpal']),
    'm-palnote': ([('pal', "        if (asks) { note = ''; }", "        if (false) { note = ''; }")], ['L-xpal-palGuessed'], ['xpal']),
    'm-palcmp': ([('pal', "off: cmp, why: cmp ?", "off: false, why: false ?")], ['L-xpal-palCompare'], ['xpal']),
    'm-palcode': ([('pal', "&& isQuestion(q) && !looksLikeCode(q);   // (viewfix)", "&& isQuestion(q);   // (viewfix)")], ['L-xpal-palEditor'], ['xpal']),
    'm-palenter': ([('pal', "((r && (r.ask || r.rai)) || mode.kind === 'reader' ? 'ask' : 'run')", "((r && r.ask) || mode.kind === 'reader' ? 'ask' : 'run')")], ['L-xpal-palFirst'], ['xpal']),
    'm-palchart': ([('pal', "(shown(el('visualizeBtn')) ? ', a chart' : '')", "', a chart'")], ['L-pshut-shutPalette'], ['pshut']),
    # (viewfix) the years sent, the examples, what the report closes to its viewers
    'm-years': ([('mod', "            if (yr) o.years = yr;\n", "")], ['L-xview-planCols', 'L-xyear-yearsSent'], ['xview', 'xyear']),
    'm-yearsall': ([('mod', "                if (!y) { all = false; return; }\n", "                if (!y) return;\n")], ['L-xyear-yearsSent'], ['xyear']),
    'm-yearsrange': ([('mod', "            if (y < 1900 || y > 2100) return;\n", "")], ['L-xyear-yearsSent'], ['xyear']),
    'm-exchart': ([('mod', "charts = chartReady(),", "charts = true,")], ['L-pshut-shutExamples', 'L-xpal-flatExamples'], ['pshut', 'xpal']),
    'm-exsort': ([('mod', "        var sorts = !(", "        var sorts = true || !(")], ['L-pshut-shutExamples'], ['pshut']),
    'm-shutgroup': ([('act', "(closed(W().groupApi) ? CLOSED_GROUPS : true)", "true")], ['L-pshut-shutTold'], ['pshut']),
    'm-shutpivot': ([('act', "(closed(W().pivotApi) ? CLOSED_PIVOTS : true)", "true")], ['L-pshut-shutTold'], ['pshut']),
    'm-shutleave': ([('act', "(closed(W().pivotApi) ? KEPT_PIVOT + '.' : true)", "true")], ['L-pshut-shutTold', 'L-pshut-shutKept'], ['pshut']),
    # (2026-12-20, raifix) the values counted first, the picks
    'm-values': ([('mod', "            var v = valuesCheck(steps, ctx.cols);\n", "            var v = null;\n")], ['L-xvalue-guessRefused', 'L-xvalue-zeroJoin', 'L-pfilt-pfGuess'], ['xvalue', 'pfilt']),
    'm-probe': ([('mod', "                    if (probe && matching(Q, probe) === 0) {\n", "                    if (false) {\n")], ['L-xvalue-guessRefused', 'L-xvalue-guessPicks'], ['xvalue']),
    'm-joined': ([('mod', "            if (!moved && matching(Q, t) === 0) return", "            if (false) return")], ['L-xvalue-zeroJoin'], ['xvalue']),
    'm-clearbox': ([('mod', "            if (a === 'clearFilter') { box = ''; continue; }\n", "")], ['L-xvalue-clearThen'], ['xvalue']),
    'm-near': ([('mod', "            else if (m.length >= 4 && n.length >= 4 && (m.indexOf(n) !== -1 || n.indexOf(m) !== -1)) s = 70;\n", "")], ['L-xvalue-neRefused'], ['xvalue']),
    'm-pick': ([('mod', "        plan.steps[p.step].condition = p.cond.slice(0, p.at) + part + p.cond.slice(p.at + p.len);\n", "")], ['L-xvalue-pickApplied'], ['xvalue']),
    'm-single': ([('mod', "            can = v.single && at >= 0", "            can = at >= 0")], ['L-xvalue-valueSetListed'], ['xvalue']),
    'm-ne': ([('mod', "(v.op === 'not_equals' ? ', so leaving it out would keep every row.' : '.')", "'.'")], ['L-xvalue-neRefused'], ['xvalue']),
    # the focus
    'm-focusbtn': ([('mod', "        [o, el('readerAiBtn')].some(function (x) {\n", "        [o].some(function (x) {\n")], ['L-xview-escNoOpener'], ['xview']),
    'm-keepundo': ([('mod', "            takeFocus();\n            return r;\n        }, function (e) { showFail(null, e); takeFocus(); return null; });\n",
                     "            return r;\n        }, function (e) { showFail(null, e); takeFocus(); return null; });\n")], ['L-xvalue-undoFocus'], ['xvalue']),
    'm-keeptab': ([('mod', " && a.id !== 'tableSearch' && document.contains(a) && a.getClientRects().length) return;", " && document.contains(a) && a.getClientRects().length) return;")], ['L-xvalue-undoFocus'], ['xvalue']),
    'm-keeppick': ([('mod', "        if (ctx.left) { buttons(); takeFocus(); }\n", "        if (ctx.left) { buttons(); }\n")], ['L-xvalue-clearFocus'], ['xvalue']),
    # the floating buttons
    'm-place': ([('mod', "        buttons();\n        place();\n", "        buttons();\n")], ['L-xrail-railClear'], ['xrail']),
    'm-placewatch': ([('mod', "        if (r && window.MutationObserver) new MutationObserver(placeSoon)", "        if (false) new MutationObserver(placeSoon)")], ['L-xrail-railMoved'], ['xrail']),
    'm-over': ([('mod', "        else d.classList.add('pnb-rai-over');\n", "")], ['L-xrail-railOver'], ['xrail']),
    'm-overcss': ([('rcss', ".pnb-rai.pnb-rai-over { z-index: 9998; }\n", "")], ['L-xrail-railOver'], ['xrail']),
    'm-reset': ([('mod', "        d.style.right = ''; d.style.maxWidth = ''; d.classList.remove('pnb-rai-over');\n", "")], ['L-xrail-railGone'], ['xrail']),
    # over a pivot: the filter step there, the rows it counts
    'm-pivfilter': ([('act', "          avail: function () { return el('tableSearch') ? true : 'This report has no filter box.'; },\n",
                      "          avail: function (S) { return el('tableSearch') ? (notPivot(S, 'filtering the rows') || true) : 'This report has no filter box.'; },\n")], ['L-pfilt-pfKept'], ['pfilt']),
    'm-pivrows': ([('main', "                if (Array.isArray(currentPivotSourceData) && $('#pivot-output-container').is(':visible')",
                    "                if (false && Array.isArray(currentPivotSourceData) && $('#pivot-output-container').is(':visible')")], ['L-pfilt-pfFigures', 'L-pfilt-pfGuess'], ['pfilt']),
    # (2026-12-22, yearcol) plain years under a finer time line take the years; a cycle keeps what was asked; each figure once
    'm-yearcol': ([('mod', "            if (asked) return (seen && coarse) ? 'year' : asked;\n", "            if (asked) return asked;\n")], ['L-xyear-yearPeriods', 'L-xyear-yearOnce'], ['xyear']),
    'm-yearcycle': ([('mod', "            if (asked === 'year' || CYCLES[asked]) return asked;\n", "            if (asked === 'year') return asked;\n")], ['L-xyear-yearCycle'], ['xyear']),
    # (2026-12-22, askmerge) the module: the answer leaves the box for the card
    'm-left': ([('mod', "        ctx.left = true;\n        card(ctx, from);\n", "        card(ctx, from);\n")], ['L-xnone-writeErr', 'L-xnone-oneAtATime'], ['xnone']),
    'm-did': ([('mod', "        out((ctx && ctx.did) || '');   // the steps made", "        out('');   // the steps made")], ['L-xnone-writeErr'], ['xnone']),
    'm-by': ([('mod', "        u.textContent = (S.undo && S.undo.by !== S.on) ? 'Undo the last change' : 'Undo';\n", "")], ['L-xbox-bxAgain'], ['xbox']),
    'm-tall': ([('mod', "top = Math.min(p.top, p.bottom - (parseFloat(window.getComputedStyle(d).maxHeight) || 0));", "top = p.top;")], ['L-xrail-railClear'], ['xrail']),
    'm-title': ([('mod', "        t.textContent = ctx.q;\n", "        t.textContent = 'Ask about this report';\n")], ['L-xview-viewCard', 'L-xvalue-pickRows', 'L-xbox-bxReword'], ['xview', 'xvalue', 'xbox']),
    'm-opener': ([('mod', "        if (from && from !== document.body && !d.contains(from)) S.opener = from; else if (d.hidden) S.opener = null;\n", "        S.opener = null;\n")], ['L-xview-cardBack'], ['xview']),
    'm-rowsay': ([('mod', "        return say(n) + (all ? ' of ' + say(all) : '')", "        return say(n) + ''")], ['L-xvalue-pickRows', 'L-pfilt-pfGuess'], ['xvalue', 'pfilt']),
    'm-rowclear': ([('mod', "/^(?:filter|clearFilter)$/i", "/^(?:filter)$/i")], ['L-xvalue-clearRows'], ['xvalue']),
    'm-cardrun': ([('mod', "        if (S.run && S.run.left) cancel();   // an answer still being made goes with its card\n", "")], ['L-xbox-cardDrop'], ['xbox']),
    'm-againq': ([('mod', "open(S.on ? S.on.q : '', false); });", "open('', false); });")], ['L-xbox-bxAgain'], ['xbox']),
    'm-bxphone': ([('pcss', "    .pnb-pal-chip-w { display: none; }\n", "")], ['L-xbox-bxWait'], ['xbox']),
    'm-oldbox': ([('mod', "        if (Q.ready) return Promise.reject(new Fail('Quick actions has been updated.", "        if (false) return Promise.reject(new Fail('Quick actions has been updated.")], ['L-xcold-oldBox'], ['xcold']),
    'm-bxkey': ([('pal', "            lead = secs[0].items[0];", "            lead = ask[0];")], ['L-xvalue-guessPicks'], ['xvalue']),
    'm-colddrop': ([('mod', "            if (Q.boot.state() !== 'failed' && !Q.boot.hasShell()) return null;\n", "")], ['L-xcold-coldEsc'], ['xcold']),
    'm-coldopen': ([('mod', "        if (!Q.boot.hasShell()) Q.boot.key();\n", "        Q.boot.load();\n")], ['L-xwarm-warmBox'], ['xwarm']),
    'm-nobox': ([('mod', "        if (!(Q && Q.boot && Q.boot.hasShell()) && typeof", "        if (typeof")], ['L-xfail-failSaid'], ['xfail']),
    'm-gone': ([('mod', "        if (B.gone(q)) return null;", "        if (false) return null;")], ['L-xbox-bxLoad'], ['xbox']),
    # the box: its reader mode
    'm-bxdrop': ([('pal', "        if (window.PenumbraReaderAi) { window.PenumbraReaderAi.cancel(); } else { raiLost.push(mode.q); }\n", "")], ['L-xbox-bxLoad', 'L-xbox-bxEsc', 'L-xbox-bxBack'], ['xbox']),
    'm-bxback': ([('pal', "        raiDrop();   // (askmerge) as from a waiting Jarvis question\n", "")], ['L-xbox-bxBack'], ['xbox']),
    'm-bxleft': ([('pal', "raiLeft = mode.state === 'done' ? '' : ui.input.value.trim(); }", "raiLeft = ''; }")], ['L-xbox-bxEsc', 'L-xnone-staleDropped'], ['xbox', 'xnone']),
    'm-bxdone': ([('pal', "            if (mode.kind === 'reader') { mode.state = 'done'; }\n", "")], ['L-xview-viewApplied', 'L-xview-emptyAgain'], ['xview']),
    'm-bxlost': ([('pal', "            P.reader.gone(q);\n            if (mode && mode.kind === 'reader' && mode.state === 'waiting' && mode.q === q) { raiMode({ state: 'typing' }, q); }\n", "            P.reader.gone(q);\n")], ['L-xbox-bxLoad'], ['xbox']),
    'm-bxhold': ([('pal', "        if (k === 'Enter' && e.repeat && mode.kind === 'reader')", "        if (false)")], ['L-xbox-bxHeld'], ['xbox']),
    'm-bxread': ([('pal', "        ui.input.readOnly = out;\n", "")], ['L-xbox-bxWait'], ['xbox']),
    'm-bxsel': ([('pal', "        if (!q && !userPick) { select(-1, false); }", "        if (false) { select(-1, false); }")], ['L-xopen-opened', 'L-xopen-emptyAsk', 'L-xbox-bxEmpty'], ['xopen', 'xbox']),
    'm-bxup': ([('pal', "        var i = (sel < 0 && dir < 0) ? 0 : sel, n = rows.length, k;", "        var i = sel, n = rows.length, k;")], ['L-xopen-arrows'], ['xopen']),
    'm-bxesc': ([('pal', "'<span class=\"pnb-pal-rai-why\">' + esc(said) + '</span>'", "'<span class=\"pnb-pal-rai-why\">' + said + '</span>'")], ['L-xnone-noneNote'], ['xnone']),
    'm-bxheard': ([('pal', "        if (mode.fresh) { mode.fresh = false; status('', said); }", "        if (mode.fresh) { mode.fresh = false; status(''); }")], ['L-xbox-bxRefused'], ['xbox']),
    'm-bxvals': ([('pal', "            if (same && vals.length) { secs.reverse(); }\n", "")], ['L-xvalue-guessPicks', 'L-xvalue-pickApplied'], ['xvalue']),
    'm-bxsame': ([('pal', "        same = mode.state === 'refused' && q === mode.at;", "        same = mode.state === 'refused';")], ['L-xvalue-pickReword', 'L-xbox-bxReword'], ['xvalue', 'xbox']),
    'm-bxline': ([('pal', "        var on = here || (root && (ui.raiFor", "        var on = here || (false && (ui.raiFor")], ['L-xpal-palLine', 'L-xpal-palLineRow', 'L-xnames-namesPrivacy'], ['xpal', 'xnames']),
    'm-bxstick': ([('pal', "(root && (ui.raiFor !== null || rows.some(", "(root && (false || rows.some(")], ['L-xpal-palLineRow'], ['xpal']),
    'm-bxlineall': ([('pal', "return r.rai && !r.off && (i === sel || r.section === 'Top match'); })));", "return r.rai; })));")], ['L-xpal-palLineRow', 'L-xpal-palCompare'], ['xpal']),
    'm-bxlinesee': ([('pal', "        if (on && was && rows[sel] && rows[sel].rai) {", "        if (false) {")], ['L-xpal-palLineRow'], ['xpal']),
    'm-bxname': ([('pal', "            ? 'Your question, the column names, the years their dates cover and, for a summary,", "            ? 'Your question, the column names and, for a summary,")], ['L-xnames-namesPrivacy'], ['xnames']),
    'm-bxenter': ([('pal', "        if (e.id === 'readerai') { raiEnter(); return; }   // (askmerge)\n", "")], ['L-xopen-palStaticRun'], ['xopen']),
    'm-bxskel': ([('pcss', ".pnb-pal-rai .pnb-pal-ai-skel { display: none; }\n", "")], ['L-xbox-bxWait'], ['xbox']),
    'm-bxcmp': ([('pal', "        } else if (!cmpOn()) {\n            secs = [{ title: 'Try',", "        } else {\n            secs = [{ title: 'Try',")], ['L-xnone-snapRefused'], ['xnone']),
    'm-yearonce': ([('mod', "                if (done[pk]) return;\n", "")], ['L-xyear-yearOnce'], ['xyear']),
    # (2026-12-26, asktidy) no key hint while an answer is on its way; a long report's examples, years and counts
    'm-hints': ([('pal', "        ui.box.classList.toggle('pnb-pal-asked', mode.state === 'waiting');", "")], ['L-xbox-bxHints'], ['xbox']),
    'm-hintstay': ([('pal', "ui.box.classList.toggle('pnb-pal-asked', mode.state === 'waiting');", "if (mode.state === 'waiting') { ui.box.classList.add('pnb-pal-asked'); }")], ['L-xbox-bxHints'], ['xbox']),
    'm-hintcss': ([('pcss', ".pnb-pal-asked .pnb-pal-hint { visibility: hidden; }", "")], ['L-xbox-bxHints'], ['xbox']),
    'm-longfirst': ([('mod', "columnsFor(rs, spread(rs, 2000))", "columnsFor(rs, rs.slice(0, 2000))")], ['L-plong-longExamples'], ['plong']),
    'm-longscan': ([('mod', "scan = some || spread(rows, SCAN);", "scan = some || (rows.length > SCAN ? rows.slice(0, SCAN) : rows);")], ['L-plong-longCols'], ['plong']),
    'm-longyears': ([('mod', "            if (!some && scan !== rows && (yr || o.kind === 'date')) yr = yearsAll(o, rows);\n", "")], ['L-plong-longCols'], ['plong']),
    'm-longspan': ([('mod', "span = day && yearsAll(day, rs),", "span = day && day.years,")], ['L-plong-longExamples'], ['plong']),
    'm-longsafe': ([('mod', "        try { return yearsOf(c.kind, seen); } catch (e) { return null; }", "        return yearsOf(c.kind, seen);")], ['L-plong-longSafe'], ['plong']),
    'm-longtext': ([('mod', "if (!some && scan !== rows && (yr || o.kind === 'date')) yr =", "if (!some && scan !== rows && o.kind === 'date') yr =")], ['L-plong-longCols'], ['plong']),
}

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage_dir = opt('--stage', None)
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
scn_only = opt('--scn', None)
if scn_only: SCN = scn_only.split(',')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
RELS = {'main': os.path.join('js', 'main.js'), 'mod': os.path.join('js', 'penumbra_reader_ai.js'), 'rcss': os.path.join('css', 'penumbra_reader_ai.css'),
        'css': os.path.join('css', 'main.css'), 'index': 'index.php', 'pal': os.path.join('js', 'penumbra_palette.js'),
        'act': os.path.join('js', 'penumbra_actions.js'), 'lib': 'ai_reader_lib.php',
        'pcss': os.path.join('css', 'penumbra_palette.css'), 'boot': os.path.join('js', 'penumbra_palette_boot.js')}   # (askmerge)
cand = {k: pick(v) for k, v in RELS.items()}
if control: cand = {k: os.path.join(APP, v) for k, v in RELS.items()}
def read_b(p):
    if not os.path.exists(p): return ''   # the control run: the module is not live yet
    return open(p, 'rb').read().decode('utf-8', 'surrogateescape')

def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    out = src[:i] + ';(function () {\r\n' + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '\n        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;')
def mutate(texts, name):
    t = dict(texts)
    for f, old, new in MUTANTS[name][0]:
        hit = None
        for o, n in ((old, new), (old.replace('\n', '\r\n'), new.replace('\n', '\r\n'))):
            if t[f].count(o) == 1: hit = (o, n); break
        if not hit: raise SystemExit("mutant '%s': %s anchor not found once: %r" % (name, f, old[:90]))
        t[f] = t[f].replace(hit[0], hit[1])
    return t

def numwords(src, rx):
    m = re.search(rx, src, re.S)
    if not m: return []
    return re.findall(r"'([a-z]+)'", m.group(1))
def static_checks(texts):
    out = []
    idx = texts['index'].replace('\r\n', '\n')
    tel = idx.find('<?php /* --- CLIENT ERROR TELEMETRY')
    act = idx.find('    window.PENUMBRA_ACTIONS_ASSETS = {\n')
    at = idx.find(I_ASSET)
    out.append(('S-asset', idx.count(I_ASSET) == 1 and 0 <= act < at < tel, 'the asset lines x%d' % idx.count(I_ASSET)))
    gate = [idx.count(g) for g in I_GATE]
    out.append(('S-gate', gate == [1] * len(I_GATE) and (0 <= idx.find(I_GATE[-1]) < at), 'the gate lines %s' % gate))
    vb = re.search(r'\n[^\n]* id="visualizeBtn" [^\n]*\n', idx)
    out.append(('S-btn', idx.count(I_BTN) == 1 and bool(vb) and idx.find(I_BTN) == vb.end(), 'the button x%d, after visualizeBtn %s' % (idx.count(I_BTN), bool(vb) and idx.find(I_BTN) == vb.end())))
    out.append(('S-sym', idx.count(I_SYM) == 1 and idx.count('id="pnbi-ask"') == 1, 'the icon x%d' % idx.count(I_SYM)))
    m = texts['main'].replace('\r\n', '\n')
    out.append(('S-loader', m.count(M_LOAD) == 1 and m.count("var RA = window.PENUMBRA_READERAI_ASSETS || {};") == 1, 'the loader x%d' % m.count(M_LOAD)))
    hk = ["        window.Penumbra.readerHost = {\n", "                if (Array.isArray(currentPivotSourceData) && $('#pivot-output-container').is(':visible')",
          "                return _pnbHlRowsKept();\n            },\n            columns: function (rows) {\n",
          "            bucket: function (split, raw) { return pivotSplitBucketLabel(split, raw); },\n",
          "            window.Penumbra.readerAi = {\n"]
    out.append(('S-host', all(m.count(h) == 1 for h in hk) and m.find(hk[0]) > m.find('        // ===== END THE ACTION LIST'), 'the host lines %s' % [m.count(h) for h in hk]))
    out.append(('S-click', m.count(M_CLICK) == 1, 'the click x%d' % m.count(M_CLICK)))
    p = texts['pal'].replace('\r\n', '\n')
    out.append(('S-pal', p.count(P_ROW) == 1 and p.count(P_SEC) == 1 and p.count(P_ON) == 1 and p.count("{ id: 'readerai', label: 'Ask about this report'") == 1, 'row x%d, section x%d, gate x%d' % (p.count(P_ROW), p.count(P_SEC), p.count(P_ON))))
    a = numwords(texts['lib'], r'function pnb_rai_numwords\(\) \{\s*return array\((.*?)\);')
    b = numwords(texts['mod'], r'var NUMWORDS = \[(.*?)\];')
    out.append(('S-twin', len(a) > 60 and a == b, 'words %d / %d' % (len(a), len(b))))
    md = texts['mod'] + texts['rcss'] + texts['pal'] + texts['pcss'].split('(askmerge, 2026-12-22)')[-1]
    out.append(('S-emdash', bool(texts['mod']) and bool(texts['rcss']) and '\u2014' not in md and '\u2013' not in md, 'dashes %d' % (md.count('\u2014') + md.count('\u2013'))))
    return out

sys.path.insert(0, os.path.join(TESTS, 'pivmenu'))
import mk_harness as pm
def strip_php(b):
    b = re.sub(r'<\?php\s*/\*.*?\*/\s*\?>', '', b, flags=re.S)
    return re.sub(r'<\?php.*?\?>', '', b, flags=re.S)
def lift_block(index_src, start, end_rx, what):
    s = index_src.replace('\r\n', '\n')
    i = s.find(start)
    if i < 0: raise SystemExit('lift: %s not found in index.php' % what)
    m = re.compile(end_rx).search(s, i)
    if not m: raise SystemExit('lift: %s has no end' % what)
    return s[i:m.end()]
def lift_grouping(index_src):   # the actlist / groupapply suites' lift
    s = index_src.replace('\r\n', '\n')
    start = '<div id="groupingLightbox" class="help-lightbox">'
    i = s.find(start)
    if i < 0: raise SystemExit('lift: the grouping dialog not found in index.php')
    j = s.find('\n</div>\n', i)
    if j < 0: raise SystemExit('lift: the grouping dialog has no end')
    b = s[i:j + 7]
    b = re.sub(r'<\?php\s*/\*.*?\*/\s*\?>', '', b, flags=re.S)
    b = b.replace('<?php if ($isAdmin): ?>', '').replace('<?php endif; ?>', '')
    if '<?' in b:
        k = b.index('<?')
        raise SystemExit('lift: PHP left in the grouping dialog: %r' % b[k:k + 120])
    return b.replace(start, '<div id="groupingLightbox" class="help-lightbox" style="display:none">', 1)
def build_page(index_src):
    src = open(pm.PVSHADE, encoding='utf-8').read()
    def rep(old, new):
        nonlocal src
        if src.count(old) != 1: raise SystemExit('page anchor x%d: %r' % (src.count(old), old[:80]))
        src = src.replace(old, new)
    # the toolbar's button as index.php has it (a control run's index.php has none: the harness gets none)
    btn = re.search(r'<svg class="export-icon" id="readerAiBtn"[^\n]*?</svg>', index_src)
    rep('<table id="pivot-agg-table"><thead><tr><th class="pat-opt"></th></tr></thead><tbody id="pivot-agg-table-body"></tbody></table>\n',
        '<button id="pivotBtn" type="button">Pivot</button>\n'
        + '<button id="groupTableBtn" type="button">Group</button>\n'
        + '<button id="visualizeBtn" type="button">Chart</button>\n'
        + (btn.group(0) + '\n' if btn else '')
        + '<button id="exitPivotModeBtn" class="themed-link-button" style="display: none;">Restore Transaction List</button>\n'
        + pm.lift_builder(index_src) + '\n')
    a = src.find("<!-- The grouping dialog's fields (hand-built, as in the groupmode harness). -->")
    z = src.find('<div id="settingsPanelOverlay"></div>')
    if a < 0 or z < a: raise SystemExit('page anchor: the hand-built grouping dialog')
    viz = strip_php(lift_block(index_src, '<div id="visualizationLightbox" class="help-lightbox">', r'\n</div>\n', 'the chart builder'))
    for need in ('id="vizXAxis"', 'id="vizDescribeInput"', 'id="vizAutoBuildBtn"', 'id="vizChart"'):
        if need not in viz: raise SystemExit('lift: %s missing from the chart builder' % need)
    viz = viz.replace('<div id="visualizationLightbox" class="help-lightbox">', '<div id="visualizationLightbox" class="help-lightbox" style="display:none">', 1)
    src = src[:a] + lift_grouping(index_src) + '\n' + viz + '\n' + src[z:]
    rep('<script src="help_stub.js"></script>\n', '<script src="penumbra_tiles.js"></script>\n<script src="help_stub.js"></script>\n')
    rep('<script src="main_hc.js"></script>\n',
        '<script>window.PENUMBRA_GROUPAPPLY_ASSETS = { js: "penumbra_groupapply.js?v=1" }; window.PENUMBRA_PIVOTAPPLY_ASSETS = { js: "penumbra_pivotapply.js?v=1" };'
        ' window.PENUMBRA_ACTIONS_ASSETS = { js: "penumbra_actions.js?v=1" };'
        + (' window.PENUMBRA_READERAI_ASSETS = { js: "penumbra_reader_ai.js?v=1", css: "penumbra_reader_ai.css?v=1", names: false };' if btn else '')
        + '</script>\n'
        '<script src="penumbra_keys.js"></script>\n<script src="penumbra_presets.js"></script>\n'
        '<script>if (/^x(?:cold|warm)$/.test(window.__SCN)) { (function () { var r = window.requestIdleCallback; window.requestIdleCallback = function (f, o) { return (f && f.name === "prefetch") ? 0 : r.call(window, f, o); }; })(); }\n'
        'document.write(\'<script src="penumbra_palette_boot.js" data-js="\' + (window.__SCN === "xfail" ? "penumbra_palette_missing.js" : "penumbra_palette.js?v=1") + \'" data-css="penumbra_palette.css?v=1" data-fn=""><\\/script>\');</script>\n'
        '<script src="main_hc.js"></script>\n<script src="search_builder.js"></script>\n'
        '<link rel="stylesheet" href="penumbra_grouplist.css">\n<script src="penumbra_grouplist.js"></script>\n'
        '<link rel="stylesheet" href="penumbra_cards.css">\n<script defer src="penumbra_cards.js"></script>\n'
        '<link rel="stylesheet" href="penumbra_colmenu.css">\n<script defer src="penumbra_colmenu.js"></script>\n')
    clr = re.search(r'<span class="search-clear pnb-sbox-seg" id="clearTableSearch"[^\n]*?</span>', index_src)
    if not clr: raise SystemExit('lift: the clear-filter button')
    rep('<div id="tableSearchContainer"><input id="tableSearch" value=""></div>', '<div id="tableSearchContainer"><input id="tableSearch" value="">' + clr.group(0) + '</div>')
    rps = strip_php(lift_block(index_src, '<select id="rowsPerPageSelector"', r'</select>', 'the pager list'))
    rep('<select id="rowsPerPageSelector"><option value="25">25</option><option value="50">50</option><option value="200">200</option><option value="all">All</option><option value="none">None</option></select>', rps)
    dns = strip_php(lift_block(index_src, '<select id="spDensitySelector"', r'</select>', 'the density list'))
    rep('<select id="spDensitySelector"><option value="report-default">Report Default</option><option value="standard">Standard</option></select>', dns)
    seg = re.search(r'\n([ \t]*)<div class="sb-seg sb-click sb-cards-seg" id="sbCardsSeg".*?\n\1</div>', index_src.replace('\r\n', '\n'), re.S)
    host = re.search(r'<div id="pnbCardsHost"[^\n]*', index_src)
    if not seg or not host: raise SystemExit('lift: the cards segment / host')
    rep('  <div class="sb-seg" id="sbUserSeg"></div>', strip_php(seg.group(0)).strip('\n') + '\n  <div class="sb-seg" id="sbUserSeg"></div>')
    rep('<div id="pivot-output-container" style="display:none"></div></div>', '<div id="pivot-output-container" style="display:none"></div>' + host.group(0) + '</div>')
    rep('    window.__STORED = st;\n', '    st.viewOptions = Object.assign({}, st.viewOptions || {}, { cards: {} });\n    window.__STORED = st;\n')
    # the number check's cases, for the JS twin
    rep('<script src="driver.js"></script>', '<script src="guard_cases.js"></script>\n<script src="driver.js"></script>')
    # (2026-12-22, yearcol) xyear: V_DATE holds plain years, as awdspon's FY does
    rep('    window.__rowsFixture = rows;\n',
        "    if (window.__SCN === 'xyear') rows.forEach(function (r) { r.V_DATE = r.V_DATE.split('/')[2]; });\n    window.__rowsFixture = rows;\n")
    return src

stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_ra_'))
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in CSSF: shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
os.makedirs(os.path.join(stage, 'js'))
for f in JSDIR: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, 'js', f))
open(os.path.join(stage, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "<div id=\\"searchHelpLightbox\\"></div>";\n')
cases = json.load(open(os.path.join(HERE, 'guard_cases.json'), encoding='utf-8'))
open(os.path.join(stage, 'guard_cases.js'), 'wb').write(('window.__GUARD_CASES = ' + json.dumps(cases) + ';\n').encode('utf-8'))
shutil.copyfile(os.path.join(HERE, 'driver.js'), os.path.join(stage, 'driver.js'))
def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = free_port(), free_port()
srv = pnbserve.start(hp, stage)
edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync',
                         '--disable-extensions', '--user-data-dir=' + os.path.join(stage, 'p'), '--window-size=1500,900',
                         '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (dp, p), method=m), timeout=15).read().decode())
for _ in range(150):
    try: jget('/json/version'); break
    except Exception: time.sleep(0.2)

# the page's own files that never came (before its DOM is in: a file a scenario leaves out on purpose comes later)
LOST = ('<script>window.__lost = []; document.addEventListener("DOMContentLoaded", function () { window.__dom = 1; });'
        'window.addEventListener("error", function (e) { var t = e.target; if (!window.__dom && t && (t.src || t.href)) window.__lost.push((t.src || t.href).split("/").pop()); }, true);</script>')
def run_page(path):
    r = open_page(path)
    if r.get('again'):
        print('  (%s: %s; opened once more)' % (path.split('=')[-1], r['fatal'][:200])); r = open_page(path)
    return r

def open_page(path):
    t = jget('/json/new?about:blank', 'PUT')
    ws = websocket.create_connection(t['webSocketDebuggerUrl'], timeout=300, suppress_origin=True)
    n = [0]
    def call(m, p=None):
        n[0] += 1; mid = n[0]
        ws.send(json.dumps({'id': mid, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(ws.recv())
            if r.get('id') == mid: return r.get('result', {})
    try:
        call('Network.enable'); call('Network.setCacheDisabled', {'cacheDisabled': True})
        call('Emulation.setFocusEmulationEnabled', {'enabled': True})
        call('Page.navigate', {'url': 'http://127.0.0.1:%d/%s' % (hp, path)})
        t0 = time.time()
        while time.time() - t0 < 300:
            time.sleep(0.25)
            v = call('Runtime.evaluate', {'expression': 'window.__HCDONE ? JSON.stringify(window.__HCRESULT) : (window.__lost && window.__lost.length ? "LOST " + window.__lost.join(" ") : (window.__queryDone >= 1 ? null : "WAIT"))', 'returnByValue': True}).get('result', {}).get('value')
            if v and v.startswith('LOST'): return {'fatal': 'the test page lost its own files: ' + v[5:], 'again': True}
            if v == 'WAIT':
                if time.time() - t0 > 40: return {'fatal': 'the test page never loaded its report (40 s)', 'again': True}
                continue
            if v: return json.loads(v)
        return {'fatal': 'timeout (300 s)'}
    finally:
        try: ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, t['id']), timeout=10).read()
        except Exception: pass

def write_stage(texts):
    def w(name, s): open(os.path.join(stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape'))
    page = build_page(texts['index']); assert '<head>' in page
    w('harness.html', page.replace('<head>', '<head>' + LOST, 1))
    w('main_hc.js', hook(texts['main']))
    w('main.css', texts['css'])
    w('penumbra_actions.js', texts['act'])
    w('penumbra_palette.js', texts['pal'])
    w('penumbra_reader_ai.js', texts['mod'])
    w('penumbra_reader_ai.css', texts['rcss'])
    w('penumbra_palette.css', texts['pcss'])
    w('penumbra_palette_boot.js', texts['boot'])

FULL = bool(os.environ.get('PNB_INFO'))
def run_browser(scns):
    out = []
    for s in scns:
        r = run_page('harness.html?scn=%s' % s)
        if r.get('fatal'):
            out.append(('F-' + s, False, (r.get('fatal') or '')[:400]))
            if not r.get('chk'):
                for c in CHK[s]: out.append(('L-%s-%s' % (s, c), False, 'not reached'))
                continue
        else:
            out.append(('E-' + s, not r.get('errors'), 'errors %s' % r.get('errors')))
        chk = r.get('chk') or {}
        for c in CHK[s]:
            v = chk.get(c, 'not reached' if r.get('fatal') else None)
            inf = r.get('info', {}).get(c)
            out.append(('L-%s-%s' % (s, c), v is True, '%s%s' % (v, ('   info %s' % json.dumps(inf)[:None if FULL else 900]) if (v is not True or FULL) else '')))
    return out

try:
    texts = {k: read_b(v) for k, v in cand.items()}
    print('under test: %s' % json.dumps(cand))
    if all_mutants or one_mutant:
        okc = bad = 0
        for m in (one_mutant.split(',') if one_mutant else list(MUTANTS)):   # --mutant a,b: those
            edits, must, scns = MUTANTS[m]
            mt = mutate(texts, m)
            write_stage(mt)
            res = static_checks(mt) + run_browser(scns)
            red = [a for a, p, _ in res if not p]
            good = not [x for x in must if x not in red]
            okc += good; bad += (not good)
            print('  %s  mutant %-13s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must), ' '.join(red)), flush=True)
        print('SUMMARY mutants ok=%d bad=%d' % (okc, bad))
        print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')
    else:
        write_stage(texts)
        res = static_checks(texts) + run_browser(SCN)
        p = f = 0; failed = []
        for a, passed, d in res:
            print('  %s  %-28s %s' % ('PASS' if passed else 'FAIL', a, d if FULL else d[:900]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        if control:
            red = [a for a, passed, _ in res if not passed]
            stays = [a for a in LIVE_RED if a not in red]
            other = [a for a in red if a not in LIVE_RED]
            print('CONTROL: red on live as expected: %s' % (' '.join(a for a in LIVE_RED if a in red) or 'none'))
            print('CONTROL: expected red but green on live: %s   other reds on live: %s' % (' '.join(stays) or 'none', ' '.join(other) or 'none'))
            print('RESULT: GREEN' if not stays and not other else 'RESULT: RED')
        else:
            print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    pnbserve.end(stage, srv)
