# =============================================================================
# CELLSEL SUITE (2026-10-09) - cell selection on the FLAT table
#
# Drag across cells for Sum / Average / Count / Min / Max in the status bar;
# Shift+click, Ctrl+click, Esc; Ctrl+C copies the block (TSV + HTML).
# js/penumbra_cellsel.js + css/penumbra_cellsel.css; main.js is NOT touched.
# Each scenario loads the REAL main.js and the REAL module (harness.html, the
# hiddencols fixture, ungrouped) and publishes named checks:
#   L-<scn>-<check>  must hold on the candidate (checks named sane* are harness
#                    sanity and must hold in --control too)
#   E-<scn>          no page errors
#   I-*              (full runs only) the include block lifted from the index.php under test
#                    and run by PHP with / without the files and the .off switch; the help entry; php -l
#
#   py -3 run.py                        candidate = LIVE js\main.js + module + stylesheet
#   py -3 run.py --stage DIR            a stage in the app layout (DIR\js\penumbra_cellsel.js,
#                                       DIR\css\penumbra_cellsel.css; main.js from DIR if there, else live)
#   py -3 run.py --control              live main.js and NO module: every non-sane L check goes RED
#   py -3 run.py --mutant NAME / --mutants   (NAME: also a list, and he-* for all that begin so)
#   --scn a,b                           a subset of scenarios
#   --keep                              leaves the stage in %TEMP%, for real_input.py
# Headless Edge over CDP; stages into %TEMP%; writes nothing to the webroot.
# =============================================================================
import json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # the test page's web server (_lib\README.md)

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js']
SCN = [('boot', ''), ('drag', ''), ('inside', ''), ('filter', ''), ('shift', ''), ('hidcol', ''), ('search', ''),
       ('copy', ''), ('float', ''), ('crowd', ''), ('big', ''), ('off', '&cellsel=off'),
       ('gdrag', ''), ('gmerge', ''), ('gndrag', ''), ('pdrag', ''), ('pspan', ''), ('ptotal', ''), ('pclick', ''),
       ('keys', ''), ('kstale', ''), ('gkeys', ''), ('pkeys', ''),
       ('gsnap', ''), ('pdrill', ''), ('hint', ''), ('lines', ''), ('sweep', ''), ('delhide', ''), ('gdelhide', ''),
       ('hdrag', ''), ('hctrl', ''), ('hcopy', ''), ('hwalk', ''), ('hkeys', ''), ('hhid', ''), ('hfrz', ''), ('hbig', ''), ('ghcols', ''), ('phcols', ''), ('p2hcols', ''), ('pdhcols', ''),   # (2026-12-16, headsel)
       ('hfix', ''), ('ghfix', ''), ('phfix', ''), ('pdhfix', ''), ('hgone', ''), ('ghgone', ''), ('hnotes', ''),   # (2026-12-16, hssweep)
       ('hmove', ''), ('hdates', ''), ('hgrow', ''), ('hfoot', ''), ('hleave', ''), ('hbreak', ''), ('hslip', ''), ('hedge', ''), ('hsight', ''), ('hpress', ''), ('hup', ''), ('hlow', ''), ('hstrip', ''), ('hfigs', ''), ('phfoot', ''), ('ghedge', ''), ('ghlow', ''), ('p2hash', ''), ('pdhash', ''), ('pdlow', ''), ('p2side', ''),
       ('gprobe', ''), ('gnprobe', ''), ('pprobe', ''), ('pfprobe', '')]
PROBES = {'gprobe', 'gnprobe', 'pprobe', 'pfprobe'}   # DOM dumps (--dump), never in a default run
CHK = {
    'boot': ['api', 'noReadout', 'parse_money', 'parse_parens', 'parse_negDollar', 'parse_pct', 'parse_lead0', 'parse_text',
             'parse_year', 'parse_nbsp', 'statsMoney', 'statsAvgDec', 'statsMixedNoDollar', 'statsTextOnly', 'statsFloat',
             'statsNoNegZero'],
    'drag': ['count3', 'painted3', 'readout', 'inBar', 'sum', 'countVal', 'min', 'max', 'avg', 'outline', 'dragClassOff', 'noNativeSel',
             'block4', 'textCounted', 'oldGone'],
    'inside': ['noBlock', 'textSelKept', 'hashIgnored', 'linkIgnored'],
    'filter': ['sanePlainFilters', 'dragNoFilter', 'shiftNoFilter', 'shiftRect', 'ctrlNoFilter', 'ctrlAdds', 'ctrlLinkIgnored',
               'plainAfterFilters'],
    'shift': ['rect9', 'plainClears', 'fromNewAnchor', 'ctrlAnchors', 'shiftCtrlAdds', 'escClears'],
    'hidcol': ['skipHiddenCol', 'noHiddenTint'],
    'search': ['saneSearched', 'skipHiddenRows', 'keepOnBenign', 'clearOnSearch', 'clearOnRowMove', 'clearOnColHide'],
    'copy': ['prevented', 'twoLines', 'fiveCols', 'formulaGuard', 'leadZero', 'amountText', 'htmlTable', 'htmlTextFmt',
             'nativeWins', 'inputWins', 'noSelNoCopy', 'bbox', 'readoutKeeps', 'valueCopy'],
    'float': ['floats', 'floatSum'],
    'crowd': ['inBar', 'wideNone', 'prefixOrder', 'monotonic', 'allSteps', 'noOverflowWithRoom', 'minimal', 'sumCountStay',
              'userAtStep4', 'narrowSumCount', 'growRestores', 'refitOnContent', 'refitBack', 'clearRestores', 'idleNoFit',
              'nestFirst', 'nestCountStays', 'mainLifted', 'handBack'],
    'big': ['saneAll', 'bigCount', 'bigFast', 'bigCopy'],
    'off': ['saneOffNoApi'],
    'gdrag': ['saneTables', 'gCount3', 'gSum', 'gStaysInTable', 'gCtrlOther', 'gCopyTwoTables', 'gFootClears', 'gDragNoFilter', 'gClearOnRebuild'],
    # glsweep (2026-10-14): two groups drawn as ONE table (the List layout's selected outer group) are one grid
    'gmerge': ['saneTables', 'mDrag', 'mShift', 'mAll', 'mCopyOne'],
    'gndrag': ['saneNested', 'gnBlock'],
    'pdrag': ['saneKeys', 'pCount9', 'pSum', 'pCopy3x3', 'pOutline'],
    'pspan': ['saneRowspan', 'pSpanCount', 'pSpanOnce', 'pNoChevron', 'pStickyTint', 'pSkipsHiddenSummary'],
    'ptotal': ['pFootCount', 'pFootSum', 'pFootLabel', 'pBodyToFoot'],
    'pclick': ['pDragNoToggle', 'pClearOnCollapse', 'sanePlainToggles'],
    'keys': ['activeOnPress', 'noRingAfterClick', 'downMoves', 'oldTiGone', 'kbRing', 'rightMoves', 'shiftExtends', 'shiftRight',
             'plainClears', 'ctrlDownEdge', 'ctrlNotPage', 'revealed', 'ctrlHome', 'ctrlEnd', 'homeEnd', 'edgeStays', 'ctrlA',
             'escTwice', 'arrowsFreeWhenUnfocused', 'copyActive', 'tabStop', 'tabInto', 'shiftTabRests', 'mouseFocusStays',
             'noRingAfterMouse'],
    'kstale': ['freshAfterSearch'],
    'gkeys': ['gCross', 'gCrossBack', 'gShiftNoCross', 'gTabStop', 'gTabInto'],
    'pkeys': ['pLeftToLabels', 'pDownFromSpan', 'pUpIntoGroup', 'pCtrlEndFoot', 'pShiftUpFromFoot', 'pTabStop'],
    'gsnap': ['snapNowSum', 'saneBothShown', 'snapBothSum', 'snapCopyNow', 'snapBlock', 'snapCols'],
    'pdrill': ['saneDrillOpen', 'saneDrillCols', 'drillTabStop', 'drillSum', 'drillReadoutOnTop', 'drillHashOut', 'drillNoHashInBlock',
               'escKeepsDialog', 'drillArrow', 'drillCtrlHomeSkipsHash', 'drillTabInto'],
    'gprobe': [], 'gnprobe': [], 'pprobe': [], 'pfprobe': [],
    # (2026-11-24, cselhint) the idle hint in the status bar
    'hint': ['hintShown', 'hintHidesOnReadout', 'hintCounts', 'hintOnce', 'hintBack', 'hintRetires', 'hintXOff', 'hintNoBar',
             'hintFitSteps', 'hintFitBack', 'hintTextOnly', 'hintMac', 'hintWin'],   # (2026-12-06, mackeys) its keys on a Mac, and on Windows
    # (2026-11-24, cselmenu) Median / Distinct / Numbers, Ctrl+Space / Shift+Space, the page note, the status bar's pick
    'lines': ['statMedianEven', 'statDistinct', 'ctrlSpaceColumn', 'shiftSpaceRow', 'noPageNoteRow', 'pageNote', 'noPageNotePart',
              'pickMedian', 'figuresAll', 'pickLastStays'],
    # (2026-11-24, cselsweep) the bug sweep's fixes
    'sweep': ['pctTimes100', 'keptMoney', 'keptPercent', 'pivotLabelNotNumber', 'avgCents', 'naClears', 'naArrowSkips', 'naCopySkips', 'escInputKeeps',
              'escBodyClears', 'recentKept', 'lineFocuses', 'dragSameNoRewrite', 'copySciText', 'copyBrSameCell', 'ctrlAByCode',
              'hintSegOnlyShown', 'noIdleDivider'],
    # (2026-12-05, delhide) Delete / Backspace on a whole column selected asks the column menu to offer the hide (a stand-in
    # menu records the calls; the colmenu suite's mdelhide runs the real one)
    'delhide': ['delCalls', 'delBackspace', 'delFalseGoesOn', 'delModsIgnored', 'delComposingIgnored', 'delRowIgnored',
                'delPartIgnored', 'delBlockIgnored', 'delAllIgnored', 'delInBoxIgnored', 'delFromHeading', 'delNoMenuGoesOn'],
    'gdelhide': ['gDelCalls'],
    # (2026-12-16, headsel) whole columns from their headings: the drag, Ctrl+click, the copy of every row, the keys, a hidden
    # column between, 3,000 rows on a page, the grouped view, the pivot (one total a value, two), a breakdown
    'hdrag': ['hdSelects', 'hdNoSort', 'hdHeads', 'hdTintSeen', 'hdBrandTint', 'hdSortedBar', 'hdPrintOff', 'hdFigures', 'hdFocus', 'hdPlainSorts', 'hdWobbleSorts', 'hdBackOwn', 'hdBackward', 'hdShrinks', 'hdOnCell',
              'hdNotHash', 'hdNotRight', 'hdNotControl', 'hdCellsStay', 'hdClears'],
    'hctrl': ['hcAdds', 'hcActive', 'hcMeta', 'hcRemoves', 'hcActiveMoves', 'hcLastClears', 'hcDragOn', 'hcMixed', 'hcShiftDragNot', 'hcShiftSorts'],
    'hcopy': ['saneOffPage', 'hyAll', 'hySaid', 'hyInfo', 'hyHtml', 'hyAlike', 'hyQuotes', 'hyOnlyThose', 'hyOrder', 'hyCtrlSpace', 'hyCells', 'hyOneHead', 'hyOneCell', 'hyOldMain', 'hyWaits', 'hyRefused', 'hyFilter', 'hyHeadSorted'],
    'hwalk': ['hwAlike'],
    'hkeys': ['hkGrows', 'hkShrinks', 'hkEdge', 'hkDelete', 'hkDown', 'hkEsc', 'hkOn'],
    'hhid': ['hhSkips'],
    'hfrz': ['saneFrozen', 'hfCells', 'hfHead', 'hfOthers', 'hfBack'],
    'hbig': ['saneRows', 'hbLight', 'hbCount', 'hbNear', 'hbFollows', 'hbRim', 'hbCopy', 'hbClears', 'hbStops', 'hbSmall'],
    'ghcols': ['saneTables', 'ghOwn', 'ghCopy', 'ghStays', 'ghTwo', 'ghDelete', 'ghMerged', 'ghMergedMenu', 'ghSorts'],
    'phcols': ['saneHeads', 'phValues', 'phCopy', 'phLabels', 'phEdge'],
    'p2hcols': ['saneTwo', 'p2Over', 'p2Names', 'p2Part', 'p2Drag'],
    'pdhcols': ['saneOpen', 'pdColumns', 'pdCopy', 'pdHashOut', 'pdFrozen'],
    # (2026-12-16, hssweep) the bug sweep of whole columns: a copy from under the cards, Esc on a heading, Shift+arrow after it, a
    # link's blocks; a column of every group; a folded row field; a breakdown closed under its selection, a dialog's sample
    'hfix': ['hxInvisible', 'hxHiddenPart', 'hxEscHead', 'hxEscOther', 'hxFresh', 'hxBlocks', 'hxBlockCells'],
    'ghfix': ['saneTables', 'gxAll', 'gxOwn', 'gxFilter', 'gxOnce'],
    'phfix': ['saneFolded', 'pxFolded', 'pxArrow'],
    'pdhfix': ['saneOpen', 'pxAll', 'pxClosed', 'pxSample', 'pxSampleGone'],
    'hgone': ['hgNone', 'hgCards', 'hgBox', 'hgStays'],
    'ghgone': ['ggOther', 'ggAll', 'ggDel'],
    'hnotes': ['hnTwo', 'hnHtml', 'hnTip', 'hnAlone', 'hnCells', 'hnKept'],
    # ...the engine: a column moved, dates for Excel, Shift+arrow beside other picks, the totals row redrawn, grouped with columns
    # selected, Esc / a search / a lost release in a drag, the pointer off the headings, the box's edges, the arrows under headings
    # that stay on top, a press on a heading, a value labelled '#', a breakdown sorted by '#' and another column
    'hmove': ['saneMoved', 'mvCopy', 'mvKey', 'mvPress'],
    'hdates': ['dtDates', 'dtCodes'],
    'hgrow': ['gwOthers', 'gwEdges', 'gwRows', 'gwCells', 'gwSearch'],
    'hfoot': ['ftStays', 'ftRows', 'ftBody'],
    'hleave': ['lvClean'],
    'hbreak': ['bkHeads', 'bkCursor', 'bkElse', 'bkCells', 'bkSearch', 'bkLost'],
    'hslip': ['slFollows', 'slHash', 'slScrolled'],
    'hedge': ['saneBars', 'edRight', 'edRightCells', 'edBottom', 'edTop'],
    'hsight': ['siUp', 'siDown'],
    'hpress': ['prHead', 'prEnds', 'prControl'],
    # ...the second reading: cells dragged up on to the headings, figures that follow the cells, a pivot's column picked from its totals
    'hup': ['upRows', 'upAlong', 'upStill'],
    'hstrip': ['saneOver', 'stCells', 'stHeads'],
    'p2side': ['saneSide', 'sdSeen'],
    'pdlow': ['saneLong', 'pwAll', 'pwOn', 'pwSeen', 'pwDown'],
    'hlow': ['saneLow', 'lwHeld', 'lwGo', 'lwHash', 'lwBeside'], 'ghlow': ['saneBox', 'glAll', 'glPage'],
    'hfigs': ['saneSum', 'fgText', 'fgElse', 'fgBox', 'fgDrag', 'fgMoved'],
    'phfoot': ['pfGrows'],
    'ghedge': ['saneScrolled', 'geStill', 'geUp', 'geDown'],
    'p2hash': ['saneHash', 'p2Hash', 'p2Grow', 'p2Slip'],
    'pdhash': ['saneRank', 'pdRank'],
}
# In --control (no module) these may hold: they hold with or without the module
# because they assert an ABSENCE (noBlock etc.). Listed so the control report reads cleanly.
CONTROL_OK = {'L-inside-noBlock', 'L-inside-textSelKept', 'L-inside-hashIgnored', 'L-inside-linkIgnored',
              'L-filter-ctrlLinkIgnored', 'L-filter-plainAfterFilters', 'L-boot-noReadout', 'L-copy-nativeWins',
              'L-copy-inputWins', 'L-copy-noSelNoCopy', 'L-drag-dragClassOff', 'L-search-saneSearched',
              'L-drag-noNativeSel', 'L-drag-oldGone', 'L-hidcol-noHiddenTint', 'L-gdrag-gFootClears',
              'L-keys-noRingAfterClick', 'L-keys-arrowsFreeWhenUnfocused', 'L-keys-noRingAfterMouse', 'L-pdrill-drillHashOut',
              # 2026-10-12 csfit: absences / prefix facts that also hold with no readout at all
              'L-crowd-prefixOrder', 'L-crowd-monotonic', 'L-crowd-minimal', 'L-crowd-idleNoFit',
              'L-crowd-userAtStep4', 'L-crowd-narrowSumCount', 'L-crowd-refitBack',
              'L-hdrag-hdPlainSorts', 'L-hdrag-hdWobbleSorts', 'L-hctrl-hcShiftSorts', 'L-ghcols-ghSorts',   # (2026-12-16, headsel) the sort, as ever
              'L-crowd-handBack'}   # csfit2: with no module main.js's own collapse holds it
# (L-drag-outline is red in control: no module, no classes)
MUTANTS = {
    # (2026-12-16, headsel) whole columns from their headings
    'hs-wobble': ([('mod', "            if (x === drag.th) { return; }\n", "")], ['L-hdrag-hdWobbleSorts'], ['hdrag']),
    'hs-own': ([('mod', "        return (own && th.contains(own)) ? null : th;\n", "        return th;\n")], ['L-hdrag-hdNotControl'], ['hdrag']),
    'hs-hash': ([('mod', "!eligible(T) || isNumHead(th)) { return null; }\n        var own", "!eligible(T)) { return null; }\n        var own")], ['L-pdhcols-pdHashOut'], ['pdhcols']),
    'hs-active': ([('mod', "setActive(cellUnder(g, drag.th, drag.c0, drag.c1, drag.x0) || q.first); }", "setActive(q.first); }")], ['L-hdrag-hdBackward'], ['hdrag']),
    'hs-heads': ([('mod', "        selVer++;\n        paintHeads();\n", "        selVer++;\n")], ['L-hdrag-hdHeads', 'L-hdrag-hdTintSeen'], ['hdrag']),
    'hs-headsoff': ([('mod', "        for (var h = 0; h < heads.length; h++) { heads[h].classList.remove('pnb-csel-th', 'pnb-csel-th-b'); }   // (headsel)\n", "")], ['L-hdrag-hdClears'], ['hdrag']),
    'hs-focus': ([('mod', "        if (document.activeElement !== a) { try { a.focus({ preventScroll: true }); } catch (e) { } }\n    }\n\n", "    }\n\n")], ['L-hdrag-hdFocus'], ['hdrag']),
    'hs-shift': ([('mod', "var hd = e.shiftKey ? null : headOf(t);", "var hd = headOf(t);")], ['L-hctrl-hcShiftDragNot'], ['hctrl']),
    'hs-ctrlsort': ([('mod', "        swallow = true;   // its click is not the sort\n", "")], ['L-hctrl-hcRemoves', 'L-hctrl-hcLastClears'], ['hctrl']),
    'hs-ctrlout': ([('mod', "                left.push(q.c0 < cr[0] ? colBlock(T, g, q.c0, cr[0] - 1) : null, q.c1 > cr[1] ? colBlock(T, g, cr[1] + 1, q.c1) : null);\n", "")], ['L-hctrl-hcRemoves'], ['hctrl']),
    'hs-ctrlactive': ([('mod', "            if (!ag || !inSel(ag, a)) { setActive(firstIn(left[left.length - 1])); }\n", "")], ['L-hctrl-hcActiveMoves'], ['hctrl']),
    'hs-ctrldrag': ([('mod', "            drag = { cols: true, th: th, T: T, c0: cr[0], c1: cr[1], additive: true, block: true, x: e.clientX, y: e.clientY };\n", "")], ['L-hctrl-hcDragOn'], ['hctrl']),
    'hs-mixed': ([('mod', "function allCols() { return rects.length > 0 && rects.every(", "function allCols() { return rects.length > 0 && rects.some(")], ['L-hctrl-hcMixed'], ['hctrl']),
    'hs-page': ([('mod', "            if (!asShown) { k = keptRows(g.rows); } else {", "            if (false) { k = keptRows(g.rows); } else {")], ['L-hcopy-hyAll'], ['hcopy']),
    'hs-fill': ([('mod', "            if (t.kind === 'pivot' || t.kind === 'drill') { return; }\n", "            return;\n")], ['L-hcopy-hyAll', 'L-hcopy-hyOnlyThose'], ['hcopy']),
    'hs-fillall': ([('main', "            if (!ctx.vis[id]) return;\r\n            want[id] = any = true;\r\n", "            if (!ctx.vis[id]) return;\r\n            want = ctx.vis; any = true;\r\n")], ['L-hcopy-hyOnlyThose'], ['hcopy']),
    'hs-alike': ([('mod', "var t = (alike ? walkText(td) :", "var t = (false ? walkText(td) :")], ['L-hcopy-hyAlike'], ['hcopy']),
    'hs-order': ([('mod', "        out.sort(function (a, b) { return a.c - b.c; });\n", "")], ['L-hcopy-hyOrder'], ['hcopy']),
    'hs-onehash': ([('mod', "id === null || id === '#' || !A || typeof A.fillCells", "id === null || !A || typeof A.fillCells")], ['L-hcopy-hyOneCell'], ['hcopy']),
    'hs-oldmain': ([('mod', "            if (!asShown && !(A && typeof A.fillCells === 'function')) { return null; }\n", "")], ['L-hcopy-hyOldMain'], ['hcopy']),
    'hs-wait': ([('mod', "        if (!waits.length) {\n            var p = columnsPayload(w);", "        if (true) {\n            var p = columnsPayload(w);")], ['L-hcopy-hyWaits'], ['hcopy']),
    'hs-refused': ([('mod', "            return made.then(function (p) { return putNow(p) ? p :", "            return Promise.reject(new Error('x')).then(function (p) { return putNow(p) ? p :")], ['L-hcopy-hyRefused'], ['hcopy']),
    'hs-filter': ([('mod', "            if (list[r].classList.contains('search-hidden')) { cut++; } else if (", "            if (")], ['L-hcopy-hyFilter'], ['hcopy']),
    'hs-filtersaid': ([('mod', "            if (one.cut) { rows +=", "            if (false) { rows +=")], ['L-hcopy-hyFilter'], ['hcopy']),
    'hs-walkbr': ([('mod', "                if (n.nodeName === 'BR') { out += '\\n'; continue; }\n", "                if (n.nodeName === 'BR') { continue; }\n")], ['L-hwalk-hwAlike'], ['hwalk']),
    'hs-walkhid': ([('mod', "                if (cs.display === 'none' || (cs.visibility === 'hidden' && (n.style.visibility === 'hidden' || getComputedStyle(el).visibility !== 'hidden'))) { continue; }\n", "")], ['L-hwalk-hwAlike', 'L-hfix-hxHiddenPart'], ['hwalk', 'hfix']),
    # (2026-12-16, hssweep) the bug sweep of whole columns, each fix taken out
    'hf-cards': ([('mod', "(cs.visibility === 'hidden' && (n.style.visibility === 'hidden' || getComputedStyle(el).visibility !== 'hidden'))", "cs.visibility === 'hidden'")], ['L-hfix-hxInvisible'], ['hfix']),
    'hf-part': ([('mod', "(n.style.visibility === 'hidden' || getComputedStyle(el).visibility !== 'hidden')", "(getComputedStyle(el).visibility !== 'hidden')")], ['L-hfix-hxHiddenPart'], ['hfix']),
    'hf-eschead': ([('mod', "            if (rects.length && ae && ae.tagName === 'TH' && eligible(ae.closest('table'))) { ours = true; }\n", "")], ['L-hfix-hxEscHead'], ['hfix']),
    'hf-escany': ([('mod', "ae.tagName === 'TH' && eligible(ae.closest('table'))) { ours = true; }", "ae.tagName === 'TH') { ours = true; }")], ['L-hfix-hxEscOther'], ['hfix']),
    'hf-ext': ([('mod', "        ext = null;   // (hssweep) after an Esc", "        // (hssweep) after an Esc")], ['L-hfix-hxFresh'], ['hfix']),
    'hf-blocks': ([('mod', ", cols: q.lineKind === 'col' }); }", " }); }")], ['L-hfix-hxBlocks', 'L-hfix-hxBlockCells'], ['hfix']),
    'hf-select': ([('mod', "                if (x.cols) { q = colBlock(T, g, q.c0, q.c1) || q; }\n", "")], ['L-hfix-hxBlocks'], ['hfix']),
    'hf-all': ([('mod', "            all = !!all && T.id !== 'resultsTable';\n", "            all = false;\n")], ['L-ghfix-gxAll', 'L-ghfix-gxFilter'], ['ghfix']),
    'hf-always': ([('mod', "            all = !!all && T.id !== 'resultsTable';\n", "            all = T.id !== 'resultsTable';\n")], ['L-ghfix-gxOwn'], ['ghfix']),
    'hf-kind': ([('mod', "kind: (all || T.id === 'resultsTable') ? 'flat' : 'group'", "kind: T.id === 'resultsTable' ? 'flat' : 'group'")], ['L-ghfix-gxAll'], ['ghfix']),
    'hf-once': ([('mod', "                    if (ix !== null) { seen[ix] = true; }\n", "")], ['L-ghfix-gxOnce'], ['ghfix']),
    'hf-kept': ([('mod', "if (tr.classList.contains('search-hidden') !== out || (ix !== null && seen[ix])) { return; }", "if (out || (ix !== null && seen[ix])) { return; }")], ['L-ghfix-gxOnce'], ['ghfix']),
    'hf-fold': ([('mod', "        if (td.classList.contains('pivot-row-field-minimized')) { return true; }\n", "")], ['L-phfix-pxFolded', 'L-phfix-pxArrow'], ['phfix']),
    # (2026-12-16, hssweep, round two)
    'hg-size': ([('mod', "            if (sizes) { sizes.observe(T); }\n", "")], ['L-hgone-hgBox', 'L-pdhfix-pxSampleGone'], ['hgone', 'ghgone', 'pdhfix']),
    'hg-class': ([('mod', "new MutationObserver(function () { clearUnseen(); if (rects.length) { unseenSoon(); } }).observe(document.body, { attributes: true, attributeFilter: ['class'] });", "")], ['L-hgone-hgCards'], ['hgone']),
    'hg-inert': ([('mod', "        if (q.T.inert) { return true; }\n", "")], ['L-hgone-hgNone'], ['hgone']),
    'hg-vis': ([('mod', "return getComputedStyle(q.T).visibility === 'hidden'; } }\n        return true;", "return false; } }\n        return true;")], ['L-hgone-hgCards'], ['hgone']),
    'hg-any': ([('mod', "if (rects.length && rects.some(unseen)) { clear(); }", "if (rects.length) { clear(); }")], ['L-hgone-hgStays'], ['hgone']),
    'hg-del': ([('mod', "rects.forEach(function (q) { if (hTs.indexOf(q.T) < 0) { hTs.push(q.T); } });", "hTs.push(tableOf(cell));")], ['L-ghgone-ggDel'], ['ghgone']),
    'hn-skip': ([('mod', "if (no) { out.left.push(k.id); } return !no; });", "if (no) { out.left.push(k.id); } return true; });")], ['L-hnotes-hnTwo', 'L-hnotes-hnAlone'], ['hnotes']),
    'hn-said': ([('mod', " + pastedNote(p) + (w.notes ? '. ' + noNotes(w.left) : '');", " + pastedNote(p);")], ['L-hnotes-hnTwo'], ['hnotes']),
    'hn-alone': ([('mod', "        if (!w.n) { note(noNotes(w.left), 5000); return true; }", "        if (!w.n) { return true; }")], ['L-hnotes-hnAlone'], ['hnotes']),
    'hf-sample': ([('mod', "one.kind === 'pivot' || (one.kind === 'drill' && !one.T.classList.contains('pnb-breakdown'));", "one.kind === 'pivot';")], ['L-pdhfix-pxSample'], ['pdhfix']),
    'hs-keys': ([('mod', "        if (extend && allCols() && (ARROWS[k] ? !!ARROWS[k][1] : ((k === 'Home' || k === 'End') && !mod))) { take(e); growCols(cell, T, k, mod); return; }\n", "")], ['L-hkeys-hkGrows', 'L-hgrow-gwOthers'], ['hkeys', 'hgrow']),
    'hs-far': ([('mod', "        if (d.far !== undefined) {", "        if (false) {")], ['L-hkeys-hkDown'], ['hkeys']),
    'hs-delcols': ([('mod', "return { T: T, cols: colsOf(T) }; }), at: cell })", "return { T: T, cols: colsOf(T).slice(0, 1) }; }), at: cell })")], ['L-hkeys-hkDelete'], ['hkeys']),
    'hs-hidden': ([('mod', "return !!td && !colHidden(td) && td.getAttribute('data-column') !== '#'; }", "return !!td && td.getAttribute('data-column') !== '#'; }")], ['L-hhid-hhSkips'], ['hhid']),
    'hs-tintall': ([('mod', "        if (cells.length > TINT_MAX) { tintView(true); return; }   // (headsel)\n", "")], ['L-hbig-hbNear'], ['hbig']),
    'hs-tintstill': ([('mod', "        if (!tintWin) { window.addEventListener('scroll', tintSoon, true);", "        if (!tintWin) {")], ['L-hbig-hbFollows'], ['hbig']),
    'hs-rim': ([('mod', "cl = x.td.classList, sel = all ? all(g) : next;", "cl = x.td.classList, sel = next;")], ['L-hbig-hbRim'], ['hbig']),
    'hs-figures': ([('mod', "        drag.light = n > FIG_MAX;\n", "        drag.light = false;\n")], ['L-hbig-hbLight'], ['hbig']),
    'hs-figuresend': ([('mod', "        if (d.light) { render(); }\n", "")], ['L-hbig-hbLight'], ['hbig']),
    'hs-merged': ([('mod', "    function gridTable(T) { var ms = mergedOf(T); return ms ? ms[0] : T; }", "    function gridTable(T) { return T; }")], ['L-ghcols-ghMergedMenu'], ['ghcols']),
    'hs-stays': ([('mod', "        if (!x || gridTable(x.closest('table')) !== drag.T) { x = headAlong(); }", "        if (!x) { x = headAlong(); }")], ['L-ghcols-ghStays'], ['ghcols']),
    # (2026-12-16, hssweep) the engine's review
    'he-order': ([('mod', "        if (!g || g.order === headOrder(T)) { return; }\n", "        if (!g) { return; }\n")], ['L-hmove-mvCopy'], ['hmove']),
    'he-key': ([('mod', "        dropMoved(T);   // (movekeys) a column moved since: the places read before it are gone\n", "")], ['L-hmove-mvKey'], ['hmove']),
    'he-moved': ([('mod', "        if (!rects.length) { unwatch(); grids = new Map(); } else { dropMoved(T); }\n        var g = gridOf(T), cr = headRange(g, th);", "        if (!rects.length) { unwatch(); grids = new Map(); }\n        var g = gridOf(T), cr = headRange(g, th);")], ['L-hmove-mvPress'], ['hmove']),
    'he-dates': ([('mod', "((/^0\\d/.test(v) || DATELIKE.test(v)) && !DATED.test(v))", "(/^0\\d/.test(v) || DATELIKE.test(v))")], ['L-hdates-dtDates'], ['hdates']),
    'he-codes': ([('mod', "|\\d{1,2}:\\d\\d(?::\\d\\d)?(?: ?[AP]M)?)$/i;", "|\\d{1,2}:\\d\\d(?::\\d\\d)?(?: ?[AP]M)?)/i;")], ['L-hdates-dtCodes'], ['hdates']),
    'he-others': ([('mod', "        rects[i] = nq;\n", "        rects = [nq];\n")], ['L-hgrow-gwOthers'], ['hgrow']),
    'he-edge': ([('mod', "            c0 = b0; c1 = b1;\n            for (c = next(", "            for (c = next(")], ['L-hgrow-gwEdges'], ['hgrow']),
    'he-rows': ([('mod', "        if (s && cellShown(g, s)) { reveal(s); }\n", "        reveal(cell);\n")], ['L-hgrow-gwRows'], ['hgrow']),
    'he-cells': ([('mod', "            if (at >= 0) { rects[at] = q; } else { rects = [q]; }\n", "            rects = [q];\n")], ['L-hgrow-gwCells'], ['hgrow']),
    'he-watch': ([('mod', "        grids.forEach(function (g) { g._watched = false; });\n", "")], ['L-hgrow-gwSearch'], ['hgrow']),
    'he-foot': ([('mod', "watched.has(t) && !footOnly(m)) { clear(); return; }", "watched.has(t)) { clear(); return; }")], ['L-hfoot-ftStays'], ['hfoot']),
    'he-footany': ([('mod', "        return Array.prototype.every.call(m.addedNodes, foot) && Array.prototype.every.call(m.removedNodes, foot);\n", "        return true;\n")], ['L-hfoot-ftBody'], ['hfoot']),
    'he-leave': ([('main', "window.Penumbra.cellSel.leave) { window.Penumbra.cellSel.leave(); }", "window.Penumbra.cellSel.leave) { }")], ['L-hleave-lvClean'], ['hleave']),
    'he-leaveact': ([('mod', "leave: function () { if (rects.length) { clear(); } setActive(null); ext = null; }", "leave: function () { if (rects.length) { clear(); } }")], ['L-hleave-lvClean'], ['hleave']),
    'he-esc': ([('mod', "            if (drag && drag.block) { clear(); e.preventDefault(); e.stopPropagation(); return; }\n", "")], ['L-hbreak-bkElse'], ['hbreak']),
    'he-clear': ([('mod', "        if (drag && drag.block) { endDrag(true); }\n", "")], ['L-hbreak-bkHeads', 'L-hbreak-bkCells', 'L-hbreak-bkSearch'], ['hbreak']),
    'he-lost': ([('mod', "        if (drag) { endDrag(); swallow = false; }   // (hssweep) one whose release never came\n", "")], ['L-hbreak-bkLost'], ['hbreak']),
    'he-hdclass': ([('mod', "        if (drag.hd) { drag.hd.classList.remove('pnb-csel-dragcols'); }\n", "")], ['L-hbreak-bkHeads'], ['hbreak']),
    'he-cursor': ([('css', "body table.pnb-csel-dragin thead th,\nbody table thead.pnb-csel-dragcols th {", "body table.pnb-csel-dragin thead th {")], ['L-hbreak-bkCursor'], ['hbreak']),
    'he-along': ([('mod', "!== drag.T) { x = headAlong(); }", "!== drag.T) { return; }")], ['L-hslip-slFollows', 'L-hslip-slHash', 'L-hslip-slScrolled'], ['hslip']),
    'he-numbers': ([('mod', "        if (th && isNumHead(th)) { th = headSeen(drag.T, th.getBoundingClientRect().right + 3, drag.y); }\n", "")], ['L-hslip-slHash', 'L-pdhash-pdRank'], ['hslip', 'pdhash']),
    'he-end': ([('mod', "{ return top ? b.top : b.bottom; }", "{ return top ? b.top : T.tHead.getBoundingClientRect().bottom; }")], ['L-hsight-siUp', 'L-hedge-edTop'], ['hsight', 'hedge']),
    'he-right': ([('mod', "xr = Math.min(xr, il + sx.clientWidth - 1); }", "xr = Math.min(xr, sx.getBoundingClientRect().right - 1); }"),
                   ('mod', "el = cells ? dragCell(T, px, py) : document.elementFromPoint(px, py);", "el = document.elementFromPoint(px, py);")], ['L-hedge-edRightCells'], ['hedge']),
    'he-sideways': ([('mod', "        if (dx) { sx.scrollLeft += dx; xs = across(T, sx, cells); }\n", "")], ['L-hedge-edRight', 'L-hedge-edRightCells'], ['hedge']),
    'he-bottom': ([('mod', "        var h = sv ? top + sv.clientTop + sv.clientHeight : window.innerHeight;\n", "        var h = sv ? sv.getBoundingClientRect().bottom : window.innerHeight;\n"),
                    ('mod', "el = cells ? dragCell(T, px, py) : document.elementFromPoint(px, py);", "el = document.elementFromPoint(px, py);")], ['L-hedge-edBottom'], ['hedge']),
    'he-up': ([('mod', "        if (dy < 0 && hb && !stuck && headSeen(T, drag.x)) { dy = 0; }\n", "")], ['L-ghedge-geStill'], ['ghedge']),
    'he-down': ([('mod', "        if (dy > 0 && (end === null || end <= h + 1)) { dy = 0; }\n", "")], ['L-ghedge-geDown', 'L-ghlow-glPage'], ['ghedge', 'ghlow']),
    'he-reveal': ([('mod', "        if (he !== null) { top = Math.max(top, he); }\n", "")], ['L-hsight-siUp'], ['hsight']),
    'he-page': ([('mod', "if (sc && (dy < 0 ? sc.scrollTop > 0 : sc.scrollTop + sc.clientHeight < sc.scrollHeight - 1)) { sc.scrollTop += dy; }", "if (sc) { sc.scrollTop += dy; }")], ['L-ghedge-geUp'], ['ghedge']),
    'he-press': ([('mod', "        hd.classList.add('pnb-csel-press');\n", "")], ['L-hpress-prHead', 'L-hpress-prEnds'], ['hpress']),
    'hr-release': ([('mod', "        if (drag.press) { drag.press.classList.remove('pnb-csel-press'); }\n", "")], ['L-hpress-prHead', 'L-hpress-prEnds'], ['hpress']),
    'hr-presscss': ([('css', "body table thead.pnb-csel-press th {", "body table thead.pnb-csel-zz th {")], ['L-hpress-prHead'], ['hpress']),
    # (2026-12-17, hssweep) the second reading
    'hr-still': ([('mod', "        if (!dy && !dx && !drag.out) { return; }\n", "        if (!dy && !dx) { return; }\n")],
                 ['L-hup-upRows', 'L-hup-upAlong', 'L-ghedge-geStill', 'L-hlow-lwGo', 'L-hlow-lwBeside'], ['hup', 'ghedge', 'hlow']),
    'hr-out': ([('mod', "drag.out = !on || tableOf(on) !== drag.T;", "drag.out = true;")], ['L-big-bigCount', 'L-gmerge-mDrag', 'L-ptotal-pFootCount'], ['big', 'gmerge', 'ptotal']),
    'hr-foot': ([('mod', "        if (ft !== null) { h = Math.min(h, ft); }\n", "")], ['L-pdlow-pwSeen'], ['pdlow']),
    'hr-float': ([('mod', "el = cells ? dragCell(T, px, py) : document.elementFromPoint(px, py);", "el = document.elementFromPoint(px, py);")], ['L-hstrip-stCells'], ['hstrip']),
    'hr-floath': ([('mod', "(i < 1 || y !== undefined)", "i < 1")], ['L-hstrip-stHeads'], ['hstrip']),
    'hr-side': ([('mod', "        if (sx && se + 40 < sx.getBoundingClientRect().right) { sx.scrollLeft -= se - r.left + 2; }\n", "")], ['L-p2side-sdSeen'], ['p2side']),
    'hr-footkey': ([('mod', "        if (ft !== null && r.bottom > ft + 1) { bottom = Math.min(bottom, ft); }\n", "")], ['L-pdlow-pwDown'], ['pdlow']),
    'hr-low': ([('mod', "if (end !== null) { hi = Math.min(hi, end - 2); } }", "}")], ['L-hlow-lwGo', 'L-ghlow-glAll'], ['hlow', 'ghlow']),
    'hr-hash': ([('mod', "        if (nh && isNumHead(nh)) { xl = Math.max(xl, nh.getBoundingClientRect().right + 1); }\n", "")], ['L-hlow-lwHash'], ['hlow']),
    'hr-letgo': ([('mod', "        if (drag && drag.block && !drag.cols && scrollRaf) { reach(false); }   // (hssweep) the frame that did not come: off the rows, and let go\n", "")], ['L-hlow-lwGo'], ['hlow']),
    'hr-level': ([('mod', "at = (he === null || y === undefined) ? he - 3", "at = true ? he - 3")], ['L-p2hash-p2Slip'], ['p2hash']),
    'hr-figs': ([('mod', "                if (figs && rects.length) { figsSoon(); }\n", "")], ['L-hfigs-fgText', 'L-hfigs-fgBox', 'L-hfigs-fgDrag', 'L-hfigs-fgMoved'], ['hfigs']),
    'hr-box': ([('mod', "{ if (!t.classList.contains('journal-toggle-box')) { return false; } }", "{ return false; }")], ['L-hfigs-fgBox'], ['hfigs']),
    'hr-else': ([('mod', "        return !!td && grids.has(tableOf(td)) && inSel(grids.get(tableOf(td)), td);\n", "        return true;\n")], ['L-hfigs-fgElse'], ['hfigs']),
    'hr-drag': ([('mod', "            if (drag) { figsSoon(); return; }\n", "            if (drag) { return; }\n")], ['L-hfigs-fgDrag'], ['hfigs']),
    'hr-mid': ([('mod', "            if (drag) { figsSoon(); return; }\n", "")], ['L-hfigs-fgDrag'], ['hfigs']),
    'hr-moved': ([('mod', "            rects.map(function (q) { return q.T; }).forEach(dropMoved);\n", "")], ['L-hfigs-fgMoved'], ['hfigs']),
    'hr-total': ([('mod', "i = p ? blockOf(T, p, true) : -1;", "i = p ? blockOf(T, p) : -1;")], ['L-phfoot-pfGrows'], ['phfoot']),
    'hr-years': ([('mod', "|\\d{1,2}-\\d{1,2}-(?:19|20)\\d\\d|", "|\\d{1,2}-\\d{1,2}-\\d{4}|")], ['L-hdates-dtCodes'], ['hdates']),
    'hr-datelike': ([('mod', "(/^0\\d/.test(v) || DATELIKE.test(v))", "/^0\\d/.test(v)")], ['L-hdates-dtCodes'], ['hdates']),
    'hr-tip': ([('mod', "(allCols() && !notesOnly() ? ", "(allCols() ? ")], ['L-hnotes-hnTip'], ['hnotes']),
    'he-control': ([('mod', "        return (own && th.contains(own)) ? null : th;\n", "        return th;\n")], ['L-hpress-prControl'], ['hpress']),
    'he-label': ([('mod', "        if (T && isPivot(T)) { return false; }\n        for (var n = th.firstChild;", "        for (var n = th.firstChild;")], ['L-p2hash-p2Hash'], ['p2hash']),
    'he-rank': ([('mod', "if (!(n.nodeType === 1 && n.classList.contains('sort-icon'))) { s += n.textContent; }", "s += n.textContent;")], ['L-pdhash-pdRank'], ['pdhash']),
    'he-base': ([('mod', "            q1.b0 = cr[0]; q1.b1 = cr[1];   // (hssweep) the heading's own columns: growCols\n", "")], ['L-p2hash-p2Grow'], ['p2hash']),
    'hs-foot': ([('mod', "            if (!g.shown[x] || (foot && g.rows[x].parentNode === foot)) { return null; }", "            if (!g.shown[x]) { return null; }")], ['L-phcols-phValues'], ['phcols']),
    'hs-footcopy': ([('mod', "if (g.shown[r] && g.rows[r].parentNode !== T.tFoot) { k.rows.push(r); }", "if (g.shown[r]) { k.rows.push(r); }")], ['L-phcols-phCopy'], ['phcols']),
    'hs-span': ([('mod', "            if (!p || firstShownRow(g, p) !== r) { return null; }\n", "            if (!p) { return null; }\n")], ['L-phcols-phLabels'], ['phcols']),
    'hs-part': ([('mod', "{ any = true; } else if (colDrawn(g, c)) { return false; }", "{ any = true; }")], ['L-p2hcols-p2Part'], ['p2hcols']),
    'hs-names': ([('mod', "            k.name = words.join('-');\n", "            k.name = words[0];\n")], ['L-p2hcols-p2Names'], ['p2hcols']),
    'hs-drillhash': ([('mod', "var td = g.hash[c] ? null : colCell(g, c);", "var td = colCell(g, c);")], ['L-pdhcols-pdHashOut'], ['pdhcols']),
    'hs-thcss': ([('css', "table thead th.pnb-csel-th.pnb-csel-th {", "table thead th.pnb-csel-zz.pnb-csel-th {")], ['L-hdrag-hdTintSeen'], ['hdrag']),
    'hs-quotes': ([('mod', "var s = tsvCell(v); return s.indexOf('\"') >= 0 ?", "var s = tsvCell(v); return false ?")], ['L-hcopy-hyQuotes'], ['hcopy']),
    'hs-brandtint': ([('css', ".theme-dark-blue, .theme-midnight, .theme-wolfpack,", ".theme-dark-blue, .theme-wolfpack,")], ['L-hdrag-hdBrandTint'], ['hdrag']),
    'hs-gruvtint': ([('css', "body.theme-gruvbox table thead th.pnb-csel-th {", "body.theme-zz table thead th.pnb-csel-th {")], ['L-hdrag-hdBrandTint'], ['hdrag']),
    'hs-sortrank': ([('css', "table thead th.pnb-csel-th.pnb-csel-th {", "table thead th.pnb-csel-th {")], ['L-hdrag-hdSortedBar'], ['hdrag']),
    'hs-sorttint': ([('css', "body table thead th.sorted.pnb-csel-th {", "body table thead th.zz.pnb-csel-th {")], ['L-hdrag-hdSortedBar'], ['hdrag']),
    'hs-sortveil': ([('css', ".theme-graphite-brass, .theme-wolfpack-dark) table thead th.sorted.pnb-csel-th {", ".theme-graphite-brass, .theme-wolfpack-dark) table thead th.zz.pnb-csel-th {")], ['L-hdrag-hdSortedBar'], ['hdrag']),
    'hs-print': ([('css', "@media screen {\n    table thead th.pnb-csel-th", "@media all {\n    table thead th.pnb-csel-th")], ['L-hdrag-hdPrintOff'], ['hdrag']),
    'hs-frzflat': ([('main', "out.push(body[L] + ':not(.pnb-csel),' + foot[L] + '{box-shadow", "out.push(body[L] + ',' + foot[L] + '{box-shadow")], ['L-hfrz-hfCells'], ['hfrz']),
    'hs-frzbd': ([('main', "out.push(ends + ':not(.pnb-csel){box-shadow", "out.push(ends + '{box-shadow")], ['L-pdhcols-pdFrozen'], ['pdhcols']),
    'hs-frzedge': ([('css', "var(--pnb-csel-tint), var(--pnb-frz-edge, 0 0 transparent);", "var(--pnb-csel-tint);")], ['L-hfrz-hfCells', 'L-pdhcols-pdFrozen'], ['hfrz', 'pdhcols']),
    'hs-frzhead': ([('css', "var(--pnb-csel-thtint), var(--pnb-frz-edge, 0 0 transparent),", "var(--pnb-csel-thtint),")], ['L-hfrz-hfHead'], ['hfrz']),
    'hs-pvedge': ([('css', "th.pivot-last-sticky.pnb-csel-th { --pnb-frz-edge: 2px 0 4px rgba(0, 0, 0, 0.15); }", "th.pivot-last-sticky.pnb-csel-th { }")], ['L-phcols-phEdge'], ['phcols']),
    # (2026-12-05, delhide)
    'dh-off': ([('mod', "        if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey", "        if (false && (e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey")],
               ['L-delhide-delCalls', 'L-delhide-delBackspace', 'L-delhide-delFalseGoesOn', 'L-delhide-delFromHeading', 'L-gdelhide-gDelCalls'], ['delhide', 'gdelhide']),
    'dh-bs': ([('mod', "if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey", "if (e.key === 'Delete' && !e.ctrlKey")], ['L-delhide-delBackspace'], ['delhide']),
    'dh-mods': ([('mod', "e.key === 'Backspace') && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.isComposing) {", "e.key === 'Backspace') && !e.isComposing) {")], ['L-delhide-delModsIgnored'], ['delhide']),
    'dh-ime': ([('mod', "e.key === 'Backspace') && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.isComposing) {", "e.key === 'Backspace') && !e.ctrlKey && !e.metaKey && !e.shiftKey) {")], ['L-delhide-delComposingIgnored'], ['delhide']),
    'dh-kind': ([('mod', "if (allCols() && hTs.indexOf(tableOf(cell)) >= 0 && CMh", "if (hTs.indexOf(tableOf(cell)) >= 0 && CMh"), ('mod', "            if (q.T !== T || q.lineKind !== 'col') { return; }\n", "            if (q.T !== T) { return; }\n")], ['L-delhide-delPartIgnored'], ['delhide']),
    'dh-take': ([('mod', "if (CMh.offerHide({ lists: hTs.map(function (T) { return { T: T, cols: colsOf(T) }; }), at: cell })) { take(e); }", "if (CMh.offerHide({ lists: hTs.map(function (T) { return { T: T, cols: colsOf(T) }; }), at: cell }) || true) { take(e); }")], ['L-delhide-delFalseGoesOn'], ['delhide']),
    'dh-colkind': ([('mod', "q.lineKind = kind === 'row' ? 'row' : 'col';", "q.lineKind = 'row';")], ['L-delhide-delCalls', 'L-delhide-delFromHeading'], ['delhide']),
    # (2026-11-24, cselmenu)
    'cm-median': ([('mod', "var med = (n % 2) ? vals[(n - 1) / 2] : (vals[n / 2 - 1] + vals[n / 2]) / 2;", "var med = vals[Math.floor(n / 2)];")], ['L-lines-statMedianEven'], ['lines']),
    'cm-distinct': ([('mod', "            if (!seen[tx]) { seen[tx] = true; distinct++; }\n", "            distinct++;\n")], ['L-lines-statDistinct'], ['lines']),
    'cm-keys': ([('mod', "        } else if ((k === ' ' || k === 'Spacebar') && mod !== extend) {", "        } else if (false) {")], ['L-lines-ctrlSpaceColumn', 'L-lines-shiftSpaceRow'], ['lines']),
    'cm-page': ([('mod', "        if (!n) { return null; }\n        var nb = document.getElementById('nextPageBtn')", "        return null;\n        var nb = document.getElementById('nextPageBtn')")], ['L-lines-pageNote'], ['lines']),
    'cm-pageall': ([('mod', "if (g._off && g._fs >= 0 && q.r0 <= g._fs && q.r1 >= g._ls)", "if (g._off)")], ['L-lines-noPageNotePart'], ['lines']),
    'cm-last': ([('mod', "            if (i >= 0) { if (show.length > 1) { show.splice(i, 1); } }", "            if (i >= 0) { show.splice(i, 1); }")], ['L-lines-pickLastStays'], ['lines']),
    # (2026-11-24, cselsweep)
    'hr-kept': ([('mod', "(isFinite(Number(rw)) ? { v: Number(rw) } : parseNum(rw))", "(isFinite(Number(rw)) ? { v: Number(rw) } : null)")], ['L-sweep-keptMoney', 'L-sweep-keptPercent'], ['sweep']),
    'hr-keptpct': ([('mod', "if (p.pct && !rk.pct && ", "if (p.pct && ")], ['L-sweep-keptPercent'], ['sweep']),
    'sw-pct': ([('mod', "if (p.pct && !rk.pct && Math.abs(rn * 100 - p.v) <= tol)", "if (false && Math.abs(rn * 100 - p.v) <= tol)")], ['L-sweep-pctTimes100'], ['sweep']),
    'sw-label': ([('mod', "if (tds && tds[i] && tds[i].hasAttribute && tds[i].hasAttribute('data-row-field')) { continue; }", "")], ['L-sweep-pivotLabelNotNumber'], ['sweep']),
    'sw-cents': ([('mod', "return (cur && dec < 2 && Math.round(x * 100)", "return (false && dec < 2 && Math.round(x * 100)")], ['L-sweep-avgCents'], ['sweep']),
    'sw-na': ([('mod', "return !!na && (' ' + na + ' ')", "return false && (' ' + na + ' ')")], ['L-sweep-naArrowSkips', 'L-sweep-naCopySkips'], ['sweep']),
    'sw-naobs': ([('mod', "if (m.type === 'attributes' && m.attributeName === 'data-pnb-na') { clear(); return; }", "")], ['L-sweep-naClears'], ['sweep']),
    'sw-esc': ([('mod', "            if (!ours) { return; }\n", "\n")], ['L-sweep-escInputKeeps'], ['sweep']),
    'sw-recent': ([('mod', "if (td || old) { recentTd = td || old; }", "")], ['L-sweep-recentKept', 'L-sweep-lineFocuses'], ['sweep']),
    'sw-focus': ([('mod', "if (!ae || ae === document.body || ae === document.documentElement) { try { td.focus", "if (false) { try { td.focus")], ['L-sweep-lineFocuses'], ['sweep']),
    'sw-drag': ([('mod', "if (was && was.T === q.T", "if (false && was.T === q.T")], ['L-sweep-dragSameNoRewrite'], ['sweep']),
    'sw-br': ([('mod', "'<br style=\"mso-data-placement:same-cell\">'", "'<br>'")], ['L-sweep-copyBrSameCell'], ['sweep']),
    'sw-sci': ([('mod', r"|| /^[+-]?\d+(?:\.\d+)?[eE][+-]?\d+$/.test(v) ||", "||")], ['L-sweep-copySciText'], ['sweep']),
    'sw-keya': ([('mod', " || e.code === 'KeyA')) {", ")) {")], ['L-sweep-ctrlAByCode'], ['sweep']),
    'sw-seg': ([('mod', "el.classList.toggle('sb-seg', on); }", "el.classList.add('sb-seg'); }")], ['L-sweep-hintSegOnlyShown'], ['sweep']),
    # (2026-11-24, cselhint) the idle hint
    'hn-nohide': ([('mod', "        hintUsed();   // (cselhint) the readout is up", "        void 0;   // (cselhint) the readout is up")],
                  ['L-hint-hintHidesOnReadout', 'L-hint-hintCounts'], ['hint']),
    'hn-once': ([('mod', "        hintSel = true;   // once per selection (clear() resets it)\n", "\n")], ['L-hint-hintOnce'], ['hint']),
    'hn-fit': ([('mod', "            if (hint.scrollWidth <= room + 0.5) { pick = i; break; }", "            pick = i; break;")], ['L-hint-hintFitSteps'], ['hint']),
    'hn-gate': ([('mod', "&& !(seg && !seg.hidden) && hintNumbers();", "&& !(seg && !seg.hidden) && true;")], ['L-hint-hintTextOnly'], ['hint']),
    'hn-nobar': ([('mod', "var show = barDrawn() && ", "var show = ")], ['L-hint-hintNoBar'], ['hint']),
    'hn-nox': ([('mod', "var o = hintState(); o.off = 1; hintSave(o);", "var o = hintState(); hintSave(o);")], ['L-hint-hintXOff'], ['hint']),
    # (2026-12-06, mackeys) the tip's keys left as Windows has them; the x's toast too
    'hn-nomac': ([('mod', "        if (window.PenumbraKeys) { window.PenumbraKeys.dom(hint); }", "        if (false) { window.PenumbraKeys.dom(hint); }")], ['L-hint-hintMac'], ['hint']),
    'hn-nofn': ([('mod', "(window.PenumbraKeys ? window.PenumbraKeys.text('F1', true) : 'F1')", "'F1'")], ['L-hint-hintMac'], ['hint']),
    # glsweep: a table drawn as one with others keeps its own grid - a drag stops at its edge
    'csmerge': ([('mod', "    function tableOf(td) { var T = td.closest('table'), ms = mergedOf(T); return ms ? ms[0] : T; }", "    function tableOf(td) { return td.closest('table'); }")],
                ['L-gmerge-mDrag', 'L-gmerge-mAll'], ['gmerge']),
    # the click that ends a drag / a Shift or Ctrl click is no longer swallowed: it filters
    'noswallow': ([('mod', "        if (!swallow) { return; }\n", "        if (true) { return; }\n")],
                  ['L-filter-dragNoFilter', 'L-filter-shiftNoFilter', 'L-filter-ctrlNoFilter'], ['filter']),
    # rows a search hides take part
    'hiddenrows': ([('mod', "        return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && tr.getClientRects().length > 0;\n", "        return true;\n")],
                   ['L-search-skipHiddenRows'], ['search']),
    # hidden columns take part
    'hiddencols': ([('mod', "        if (!p || colHidden(td) || td.getAttribute('data-column') === '#') { return false; }\n",
                     "        if (!p || td.getAttribute('data-column') === '#') { return false; }\n")],
                   ['L-hidcol-skipHiddenCol'], ['hidcol']),
    # nothing clears a stale selection
    'noobserver': ([('mod', "        if (typeof MutationObserver !== 'function') { return; }\n        if (!observer) {", "        return;\n        if (!observer) {")],
                   ['L-search-clearOnSearch', 'L-search-clearOnRowMove', 'L-search-clearOnColHide'], ['search']),
    # every row / heading attribute change clears it (a journal badge would)
    'benignclear': ([('mod', "    function hiddenBy(el, attr, old) {\n", "    function hiddenBy(el, attr, old) {\n        return true;\n")],
                    ['L-search-keepOnBenign'], ['search']),
    # the TSV copy skips the export's formula guard
    'noguard': ([('mod', "        if (P && typeof P.escapeCsvCell === 'function') { return P.escapeCsvCell(text, '\\t'); }\n        var s = String(text);\n",
                  "        return String(text);\n        var s = String(text);\n")],
                ['L-copy-formulaGuard'], ['copy']),
    # 00123 sums as a number
    'lead0': ([('mod', "        if (/^0\\d/.test(t)) { return null; }   // 00123 is an identifier, not a number\n", "")],
              ['L-boot-parse_lead0'], ['boot']),
    # a drag inside one cell starts a block (kills the text selection)
    'noinside': ([('mod', "            if (td === drag.td) { return; }   // still inside the first cell: text selection\n", "")],
                 ['L-inside-textSelKept'], ['inside']),
    # no outline (the edge classes never set)
    'nooutline': ([('mod', "            cl.toggle(EDGES[0], !neighbour(g, sel, p.r - 1, p.c, p.c1, -1));\n", "")],
                  ['L-drag-outline'], ['drag']),
    # round 2: row spans ignored (every cell one row tall): the rows under a pivot label misalign
    # (2026-12-06: both span mutants moved to placeDrawn, which places a section that spans since selsweep A2, 2026-12-05. The old line is still
    # there, for sections without a span, so the mutants went on finding it and changed nothing)
    'norowspan': ([('mod', "                var rs = Math.max(1, Math.min(td.rowSpan || 1, drawn.length - d)), cs = Math.max(1, td.colSpan || 1);\n",
                    "                var rs = 1, cs = Math.max(1, td.colSpan || 1);\n")],
                  ['L-pspan-pSpanCount', 'L-pspan-pSpanOnce'], ['pspan']),
    # round 2: column spans ignored: the Grand Total row's cells sit one column left of the body's
    'nocolspan': ([('mod', "                var rs = Math.max(1, Math.min(td.rowSpan || 1, drawn.length - d)), cs = Math.max(1, td.colSpan || 1);\n",
                    "                var rs = Math.max(1, Math.min(td.rowSpan || 1, drawn.length - d)), cs = 1;\n")],
                  ['L-ptotal-pBodyToFoot'], ['ptotal']),
    # round 2: the pivot's Grand Total row left out
    'nopivotfoot': ([('mod', "        if (isPivot(T) && T.tFoot) { out.push(T.tFoot); }\n", "")],
                    ['L-ptotal-pFootCount', 'L-ptotal-pBodyToFoot'], ['ptotal']),
    # round 2: the grouped view's tables not taken
    'nogroups': ([('mod', "        return !!(p && p.classList && p.classList.contains('group-content') && T.closest('#groupedResultsContainer'));\n", "        return false;\n")],
                 ['L-gdrag-gCount3', 'L-gndrag-gnBlock'], ['gdrag', 'gndrag']),
    # round 2: a pivot label's chevron copied with its text
    'chevron': ([('mod', "    var NOT_TEXT = '.pivot-collapse-toggle, .pnb-sum-badge, .sort-icon, .journal-pvnote-btn';\n", "    var NOT_TEXT = '.pnb-sum-badge';\n")],
                ['L-pspan-pNoChevron'], ['pspan']),
    # round 2: the pivot's last frozen column keeps only its separator (no tint)
    'nostickytint': ([('css', "#pivotResultTable td.pnb-csel.pivot-last-sticky {", "#pivotResultTable td.pnb-csel.pivot-last-sticky.zz-never {")],
                     ['L-pspan-pStickyTint'], ['pspan']),
    # round 3: no arrow keys
    'nokeys': ([('mod', "    var ARROWS = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };\n", "    var ARROWS = {};\n")],
               ['L-keys-downMoves', 'L-keys-shiftExtends', 'L-pkeys-pDownFromSpan'], ['keys', 'pkeys']),
    # round 3: a key we act on also reaches main.js's page-wide hotkeys (Ctrl+Down = page bottom)
    'nostop': ([('mod', "    function take(e) { e.preventDefault(); e.stopPropagation(); markKb(); }\n", "    function take(e) { e.preventDefault(); markKb(); }\n")],
               ['L-keys-ctrlNotPage'], ['keys']),
    # round 3: a mouse press on a heading pulls the focus into a cell
    'pointerjump': ([('mod', "        if (pointerFocus || escFocus) { return; }\n", "        if (escFocus) { return; }\n")],   # escback (2026-11-13) joined the line
                    ['L-keys-mouseFocusStays'], ['keys']),
    # round 3: the grouped view's arrows stop at a group's edge
    'nocross': ([('mod', "        var box = td.closest('#groupedResultsContainer');\n", "        var box = null;\n")],
                ['L-gkeys-gCross'], ['gkeys']),
    # round 3: a grid cached with nothing watching is trusted after a search
    'stalegrid': ([('mod', "        if (!observer) { grids = new Map(); }\n        var mod = e.ctrlKey", "        var mod = e.ctrlKey")],
                  ['L-kstale-freshAfterSearch'], ['kstale']),
    # round 3: Ctrl+C with no block copies nothing
    'nosinglecopy': ([('mod', "        var only = rects.length ? null : activeOnly();\n", "        var only = null;\n")],
                     ['L-keys-copyActive'], ['keys']),
    # round 3: Shift+Tab out of a cell is pulled straight back in (a focus trap)
    'shifttabtrap': ([('mod', "        if (e.relatedTarget && el.contains(e.relatedTarget)) { return; }\n", "")],
                     ['L-keys-shiftTabRests'], ['keys']),
    # round 4: a comparison's changed cell read as its whole text ("[was:] 5 [now:] 10" under Show both)
    'snapwas': ([('mod', "        if (now) { td = now; }\n", "")],
                ['L-gsnap-snapBothSum', 'L-gsnap-snapCopyNow'], ['gsnap']),
    # round 4: breakdown tables not taken
    'nodrill': ([('mod', "        if (T.classList.contains('infobox-drill-table')) { return true; }\n", "")],
                ['L-pdrill-drillSum', 'L-pdrill-drillArrow'], ['pdrill']),
    # round 4: a breakdown's '#' column (no data-column) taken as data
    'drillhash': ([('mod', "        if (g.hash[p.c] && p.c1 === p.c) { return false; }   // a '#' column without the attribute (a breakdown's)\n", "")],
                  ['L-pdrill-drillHashOut', 'L-pdrill-drillCtrlHomeSkipsHash'], ['pdrill']),
    # round 4: the readout stays in the status bar, behind the dialog's backdrop
    'drillbar': ([('mod', "        var inBar = barDrawn() && !overlayOf(T);\n", "        var inBar = barDrawn();\n")],
                 ['L-pdrill-drillReadoutOnTop'], ['pdrill']),
    # round 4: the Esc that clears a block also closes the dialog
    'escleaks': ([('mod', "            if (rects.length) { clear(); e.preventDefault(); e.stopPropagation(); return; }\n", "            if (rects.length) { clear(); return; }\n")],
                 ['L-pdrill-escKeepsDialog'], ['pdrill']),
    # round 4: no Tab stop on a breakdown table
    'nodrillstop': ([('mod', "        }).observe(document.body, { childList: true });\n", "        });\n")],
                    ['L-pdrill-drillTabStop', 'L-pdrill-drillTabInto'], ['pdrill']),
    # round 2: a re-render of the grouped view leaves a stale selection
    'nobox': ([('mod', "            [T, box].forEach(", "            [T].forEach(")],
              ['L-gdrag-gClearOnRebuild'], ['gdrag']),
    # the readout lands outside the status bar
    'nobar': ([('mod', "        var inBar = barDrawn() && !overlayOf(T);\n", "        var inBar = false;\n")],
              ['L-drag-inBar'], ['drag']),
    # a press on the readout clears the selection
    'readoutclears': ([('mod', "        if (seg && seg.contains(t)) { return; }\n", "")],
                      ['L-copy-readoutKeeps'], ['copy']),
    # 2026-10-12 csfit: the bar never makes room - the readout runs off the edge (this one and the two below: cselmenu's 'extra' step, 2026-11-24, is in the
    # loop and in the list)
    'nofit': ([('mod', "        for (var j = 0; j < FIT.length && barShort(sb); j++) { if (FIT[j] === 'pnb-csel-fit-extra' && !extras) { continue; } sb.classList.add(FIT[j]); }\n", "")],
              ['L-crowd-noOverflowWithRoom', 'L-crowd-allSteps'], ['crowd']),
    # every step at once (not one at a time, only as far as needed)
    'allatonce': ([('mod', "        for (var j = 0; j < FIT.length && barShort(sb); j++) { if (FIT[j] === 'pnb-csel-fit-extra' && !extras) { continue; } sb.classList.add(FIT[j]); }\n",
                   "        if (barShort(sb)) { for (var j = 0; j < FIT.length; j++) { if (FIT[j] === 'pnb-csel-fit-extra' && !extras) { continue; } sb.classList.add(FIT[j]); } }\n")],
                  ['L-crowd-minimal', 'L-crowd-allSteps'], ['crowd']),
    # the steps in another order (Min + Max before the profile cell)
    'order': ([('mod', "'pnb-csel-fit-user', 'pnb-csel-fit-extra', 'pnb-csel-fit-minmax',", "'pnb-csel-fit-minmax', 'pnb-csel-fit-extra', 'pnb-csel-fit-user',")],
              ['L-crowd-prefixOrder', 'L-crowd-minimal'], ['crowd']),
    # no re-fit on a resize / a segment changing size
    'noresize': ([('mod', "        if (!fitRO && typeof ResizeObserver === 'function') {", "        if (false) {")],
                 ['L-crowd-noOverflowWithRoom', 'L-crowd-allSteps'], ['crowd']),
    # no re-fit when a collapsed segment's text changes (its box stays the same size)
    'notext': ([('mod', "        if (!fitMO && typeof MutationObserver === 'function') {", "        if (false) {")],
               ['L-crowd-refitBack'], ['crowd']),
    # a cleared selection leaves the steps on
    'clearkeeps': ([('mod', "        if (seg) { seg.hidden = true; fitBar(); }\n", "        if (seg) { seg.hidden = true; }\n")],
                   ['L-crowd-clearRestores'], ['crowd']),
    # the profile cell is never hidden (the CSS step missing)
    'nousercss': ([('css', "#pnbStatusBar.pnb-csel-fit-user #sbUserSeg { display: none !important; }", "#pnbStatusBar.pnb-csel-fit-user #sbUserSeg { }")],
                  ['L-crowd-userAtStep4'], ['crowd']),
    # csfit2: the "no nesting" chip is not the first step (its CSS missing)
    'nonest': ([('css', "#pnbStatusBar.pnb-csel-fit-nest #sbNested.sb-off { display: none !important; }", "")],
               ['L-crowd-nestFirst'], ['crowd']),
    # main.js's Data / Load collapse left on during a selection (it goes before the chip)
    'keepmain': ([('mod', "        sb.classList.remove(MAIN[0], MAIN[1]);\n", "")],
                 ['L-crowd-mainLifted', 'L-crowd-nestFirst'], ['crowd']),
    # nothing handed back on clear: a crowded bar pushes the profile cell off again
    'nohandback': ([('mod', "            if (fitOwns) { fitOwns = false; handBack(sb); }\n", "")],
                   ['L-crowd-handBack'], ['crowd']),
    # a real "3 nested" count hidden too
    'nestcount': ([('css', "#pnbStatusBar.pnb-csel-fit-nest #sbNested.sb-off {", "#pnbStatusBar.pnb-csel-fit-nest #sbNested {")],
                  ['L-crowd-nestCountStays'], ['crowd']),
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
scn_arg = opt('--scn', None)
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
verbose = flag('--verbose')
dump = flag('--dump')
keep = flag('--keep')
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
cand = {'main': pick(os.path.join('js', 'main.js')),
        'mod': os.path.join(src_root, 'js', 'penumbra_cellsel.js'),
        'css': os.path.join(src_root, 'css', 'penumbra_cellsel.css'),
        'keys': pick(os.path.join('js', 'penumbra_keys.js'))}   # (2026-12-06, mackeys) the names of keys on a Mac, and the test for one

def read_b(p): return open(p, 'rb').read().decode('utf-8', 'surrogateescape')
def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    names = ['runTableSearch']
    h = ('\r\n;try { window.__HC = {}; } catch (e) { window.__HC_ERR = String(e); }\r\n'
         'try { [' + ','.join('"%s"' % n for n in names) + '].forEach(function (k) { try { window.__HC[k] = eval(k); } catch (e) { (window.__HC_MISSING = window.__HC_MISSING || []).push(k); } }); } catch (e) { window.__HC_ERR2 = String(e); }\r\n')
    out = src[:i] + ';(function () {' + h + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {\r\n'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;\r\n')
def mutate(texts, name):
    t = dict(texts)
    for f, old, new in MUTANTS[name][0]:
        if t[f].count(old) != 1: raise SystemExit("mutant '%s': %s anchor found %d times: %r" % (name, f, t[f].count(old), old[:90]))
        t[f] = t[f].replace(old, new)
    return t

stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_cs_'))
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
shutil.copyfile(os.path.join(APP, 'css', 'main.css'), os.path.join(stage, 'main.css'))
shutil.copyfile(os.path.join(APP, 'css', 'density.css'), os.path.join(stage, 'density.css'))
shutil.copyfile(os.path.join(APP, 'css', 'penumbra_colwidths.css'), os.path.join(stage, 'penumbra_colwidths.css'))
shutil.copyfile(os.path.join(APP, 'js', 'penumbra_colwidths.js'), os.path.join(stage, 'penumbra_colwidths.js'))
open(os.path.join(stage, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "";\n')
for f in ('harness.html', 'driver.js'): shutil.copyfile(os.path.join(HERE, f), os.path.join(stage, f))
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

def run_page(scn, extra):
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
        call('Network.enable')
        call('Network.setCacheDisabled', {'cacheDisabled': True})
        # round 3: a background headless page moves document.activeElement on focus()
        # but fires no focus / focusin events - the Tab-stop handler needs them
        call('Emulation.setFocusEmulationEnabled', {'enabled': True})
        pnbserve.open_page(call, 'http://127.0.0.1:%d/harness.html?scn=%s%s' % (hp, scn, extra))
        t0 = time.time()
        while time.time() - t0 < 300:
            time.sleep(0.25)
            v = call('Runtime.evaluate', {'expression': 'window.__HCDONE ? JSON.stringify(window.__HCRESULT) : null', 'returnByValue': True}).get('result', {}).get('value')
            if v: return json.loads(v)
        return {'fatal': 'timeout (300 s)'}
    finally:
        try: ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, t['id']), timeout=10).read()
        except Exception: pass

def run_build(texts, scns):
    open(os.path.join(stage, 'main_hc.js'), 'wb').write(hook(texts['main']).encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'penumbra_cellsel.js'), 'wb').write(texts['mod'].encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'penumbra_cellsel.css'), 'wb').write(texts['css'].encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'penumbra_keys.js'), 'wb').write(texts['keys'].encode('utf-8', 'surrogateescape'))
    out = {}
    for s, x in SCN:
        if s not in scns: continue
        r = run_page(s, x)
        if r.get('fatal') and 'never finished loading' in r['fatal']:
            r = run_page(s, x); r['retried'] = True
        out[s] = r
    return out

def evaluate(res, scns):
    out = []
    add = lambda aid, ok, d: out.append((aid, bool(ok), d))
    for s in scns:
        r = res.get(s, {})
        if r.get('fatal'):
            add('F-' + s, False, (r.get('fatal') or '')[:400]); continue
        add('E-' + s, not r.get('errors') and not r.get('hookErr') and not r.get('missing'),
            'errors %s %s %s' % (r.get('errors'), r.get('hookErr'), r.get('missing')))
        chk = r.get('chk') or {}
        for c in CHK[s]:
            v = chk.get(c)
            add('L-%s-%s' % (s, c), v is True, '%s%s' % (v, ('   info %s' % json.dumps(r.get('info'))[:330]) if v is not True else ''))
    return out

# --- the index.php + help half (no browser) --------------------------------------
# The include block LIFTED from the index.php under test, run by PHP in a temp folder:
# both files present -> the link + the deferred script (cache-busted); an empty
# js/penumbra_cellsel.off -> nothing (the rollback switch); a missing file -> nothing.
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
def index_half():
    import re
    out = []
    add = lambda aid, ok, d='': out.append((aid, bool(ok), d))
    idx_p, help_p = pick('index.php'), pick(os.path.join('help', 'topics', 'userSettingsHelpLightbox.php'))   # (2026-10-19) the v1 help is gone
    idx = read_b(idx_p)
    m = re.search(r'(?s)<\?php /\* AFTER main\.js: cell selection on the flat table.*?<\?php endif; \?>', idx)
    add('I-block', m is not None, idx_p)
    if m:
        tmp = tempfile.mkdtemp(prefix='pnb_csi_')
        os.makedirs(os.path.join(tmp, 'js')); os.makedirs(os.path.join(tmp, 'css'))
        open(os.path.join(tmp, 't.php'), 'w', encoding='utf-8', newline='').write(m.group(0))
        jsf, cssf, offf = os.path.join(tmp, 'js', 'penumbra_cellsel.js'), os.path.join(tmp, 'css', 'penumbra_cellsel.css'), os.path.join(tmp, 'js', 'penumbra_cellsel.off')
        open(jsf, 'w').write('/* x */'); open(cssf, 'w').write('/* x */')
        runphp = lambda: subprocess.run([PHP, '-n', os.path.join(tmp, 't.php')], cwd=tmp, capture_output=True, text=True).stdout
        on = runphp()
        open(offf, 'w').write(''); off = runphp(); os.remove(offf)
        os.remove(cssf); half = runphp()
        shutil.rmtree(tmp, ignore_errors=True)
        add('I-on', '<link rel="stylesheet" href="css/penumbra_cellsel.css?v=' in on and re.search(r'<script defer src="js/penumbra_cellsel\.js\?v=\d{9,}"></script>', on), on.strip().replace('\n', ' | '))
        add('I-off', off.strip() == '', 'output=[%s]' % off.strip())
        add('I-missing', half.strip() == '' and 'Warning' not in half, 'output=[%s]' % half.strip())
        # after main.js and after the column-width tool, as the module expects
        add('I-order', idx.find('js/penumbra_cellsel.js') > idx.find('js/main.js?v=') > 0 and idx.find('js/penumbra_cellsel.js') > idx.find('js/penumbra_colwidths.js'), '')
    hp = read_b(help_p)
    add('I-help', 'id="us-cellsel"' in hp and '<kbd>Ctrl</kbd>+<kbd>C</kbd>' in hp and hp.find('id="us-cellsel"') > hp.find('id="us-colwidths"'), help_p)
    for f in (idx_p, help_p):
        r = subprocess.run([PHP, '-n', '-l', f], capture_output=True, text=True).stdout
        add('I-lint-' + os.path.basename(f), 'No syntax errors' in r, r.strip())
    return out

try:
    names = [s for s, _ in SCN if s not in PROBES]
    if scn_arg: names = [s for s, _ in SCN if s in scn_arg.split(',')]
    texts = {k: read_b(v) for k, v in cand.items()}
    if control:
        texts['mod'] = '/* --control: no module */\n'; texts['css'] = '/* --control: no module */\n'
        print('CONTROL: %s and NO module' % cand['main'])
    else:
        print('candidate: %s (main.js %s)' % (src_root, cand['main']))
    if dump:
        res = run_build(texts, names)
        for k in names: print('=== %s' % k); print(json.dumps(res[k], indent=1)[:20000])
    elif all_mutants or one_mutant:
        ok = bad = 0
        pickm = [m for m in MUTANTS if any(m == x or (x.endswith('*') and m.startswith(x[:-1])) for x in one_mutant.split(','))] if one_mutant else list(MUTANTS)
        if not pickm: raise SystemExit('no such mutant: %s' % one_mutant)
        for m in pickm:
            edits, must, scns = MUTANTS[m]
            res = evaluate(run_build(mutate(texts, m), scns), scns)
            red = [a for a, p, _ in res if not p]
            good = (not red) if m.startswith('eq-') else (not [x for x in must if x not in red])   # (hssweep) eq-: as good a build, must stay GREEN
            ok += good; bad += (not good)
            print('  %s  mutant %-14s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must), ' '.join(red)))
            if verbose:
                for a, p, d in res:
                    if not p: print('        %-30s %s' % (a, d[:300]))
        print('SUMMARY mutants ok=%d bad=%d' % (ok, bad))
        print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')
    elif control:
        res = evaluate(run_build(texts, names), names)
        # every non-sane, non-absence L check must be red; sane ones and E- must be green
        wrong = []
        for a, passed, d in res:
            sane = '-sane' in a or a.startswith('E-') or a in CONTROL_OK
            expect = True if sane else False
            if a == 'L-off-saneOffNoApi': expect = True
            flag_ = 'ok ' if passed == expect else 'BAD'
            if passed != expect: wrong.append(a)
            print('  %s  %-32s %s  %s' % (flag_, a, 'pass' if passed else 'fail', d[:200] if passed != expect else ''))
        print('CONTROL wrong=%d   %s' % (len(wrong), ' '.join(wrong)))
        print('RESULT: GREEN' if not wrong else 'RESULT: RED')
    else:
        res = evaluate(run_build(texts, names), names)
        if not scn_arg: res = index_half() + res
        p = f = 0; failed = []
        for a, passed, d in res:
            print('  %s  %-32s %s' % ('PASS' if passed else 'FAIL', a, d[:420]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    pnbserve.end(stage, srv, keep=keep)
