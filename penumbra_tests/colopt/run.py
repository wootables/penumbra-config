# =============================================================================
# COLOPT SUITE (2026-10-12) - column options: formats, filter links, deep links
# per column (Settings panel chip + js/penumbra_colfmt.js popover), the pivot cog's
# Format, calculated-column date formats, formula-text escaping.
# colopt b (2026-10-12): the summary in the popover, the cog in the summary lane, the
# badges at the row's end (fsum + fpanel/gfmt/fsave/fclear/fnomod checks, NEW_B).
# colopt d (2026-10-12): the popover as a two-column form + no title tooltips while it
# is open (fform).
# colopt e (2026-10-12): the popover a size up (fform popRoomy), and the Settings
# panel's Theme / Density / Columns each on one row (fprows) - the harness now lifts
# the WHOLE panel from the index.php under test (mk_harness._panel).
# colopt f (2026-10-13): the Save dialog's report-wide Deep Link Vendor Codes default
# is gone (frepdeep: a report saved with it off opens linked, a save no longer writes
# it; furldeep: &deeplink=0 still turns a view's links off; S-* read the files' text).
# NEW = NEW_F.
# colopt c (2026-10-12): Freeze in the popover (ffreeze), the ? icons alike + hover
# tips (ftips) - the harness lifts its Settings / status bar bits from the index.php
# under test. NEW = the checks the change under test brought (now NEW_C).
# (2026-10-20, hl) Highlight rules in the popover: fhlunit (the module's rule text), fhl
# (authored through the popover), fhlseed (rules saved before the report opens, with
# shading), ghl (the grouped view), S-helpHl. NEW = NEW_HL.
# (2026-10-20 b, hl phase 2) formats and highlight rules SAVED WITH THE REPORT: hrep (the
# report's drawn, Off for me, Automatic / Reset, a report rule changed into a copy, a view
# link, a save without the dialog's list), hrview (a viewer), hrsave (the Save dialog's Last
# Stop Changes list, the save, after it), P-hl-* (test_colopt.php hl: the scheduled email's
# twins and its table against the page's answers), S-helpHl2. NEW = NEW_HL2.
# (2026-11-16, hlx 4abdabe) a report rule's x in place of Off for me's box (removed for the viewer, its arrow
# back): hrep / hrview click those now; the Save dialog's off line TICKED takes the rule out of the report (the
# reverse until then): hrsave's save leaves it ticked, and its new untickKeeps saves with nothing ticked (the rule
# stays in the report, removed for the saver alone); S-helpHl2 reads the new wording. The suite was brought to
# hlx after it went live, so live is these checks' only run: m-stripold (the code before it) is their control.
# --control runs LIVE: every NEW check red there, every other one green.
#   page half   harness.html (mk_harness.py, from calccol's) + driver.js: the REAL
#               main.js + module + calc module                 L-<scn>-<check>, E-<scn>
#   php half    test_colopt.php: the date formatter + calc engine twins
#               (penumbra_calc.php) on the browser's own answers; the pivot's
#               aggFormat through generate_pivot_html (a side-effect-free mirror of
#               schedule_runner.php, pivotparity/extract_mirror.php) - its values
#               against the page's, text for text; and fixed cases       P-*
#
#   py -3 run.py [--stage DIR] [--control] [--mutants | --mutant NAME] [--scn S]
# Headless Edge over CDP; stages into %TEMP%\pnb_co_*; writes nothing to the webroot.
# =============================================================================
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.parse, urllib.request
import websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # the test page's web server (_lib\README.md)

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js']
LIBS.append('penumbra_tiles.js')   # (2026-11-02, cfsplit) the filter strip: fsplit / gsplit's list-item condition
SCN = ['fbuild', 'fsort', 'fpanel', 'fsum', 'ffilter', 'fdeep', 'frepdeep', 'furldeep', 'fcalc', 'fxss', 'fsave', 'fclear', 'flock', 'gfmt', 'fheat', 'pvfmt', 'pvfmt2', 'pvtie', 'pvcog', 'fnomod', 'ffreeze', 'ftips', 'fform', 'fprows', 'fparity']
def q(s): return urllib.parse.quote(s, safe='')
SCN_Q = {
    'fcalc': '&calc=' + q('DUE|{V_DATE} + 30|date:MMM D, YYYY') + '&calc=' + q('TWICE|{H_NUM} * 2'),
    'fxss': '&calc=' + q('X|"<img src=x onerror=window.__pwned=1>"|text') + '&calc=' + q('Q|IF({H_ENT} = "O\'Brien", "yes", "no")|text'),
    'fnomod': '&nomod=1',
    'furldeep': '&deeplink=0',
    'hrnomod': '&nomod=1',
    'pvhlnomod': '&nomod=1',
}
CHK = {
    'fbuild': ['amtShown', 'noOrigHtml', 'dateShown', 'filterClass', 'plainUntouched', 'linksKept', 'lazyFormatted', 'footerFmt', 'readersRaw'],
    'fsort': ['shownAsPattern', 'sortedByDate'],
    'fpanel': ['cogsAll', 'noShadeChip', 'noOldChips', 'restCog', 'cogWidth', 'popDateKind', 'chipOpen', 'pickDate', 'badgeReads', 'customPattern', 'badPatternKept',
               'resetClears', 'escapeCloses', 'popNumKind', 'shadeViaPopover', 'barBadge', 'outsideCloses', 'popLinkKind', 'vcDefault', 'vcOff'],
    'fsum': ['defaultOutlined', 'footerLabel', 'popHasSummary', 'popLeftAligned', 'avgFooter', 'avgSaved', 'avgBadgeOwn', 'notPending', 'sameAsDefaultNotOwn',
             'noneStored', 'fxWaits', 'fxInvalidKept', 'fxApplied', 'fxEnterInvalid', 'resetSum', 'textColList', 'uniqFooter', 'dropsLook', 'applyKeeps',
             'shadeOutside', 'laneSort', 'badgesOpen', 'nonDataOnlySummary'],
    'ffilter': ['classOn', 'looksLikeLink', 'copyPlainColor', 'clickFilters', 'rowsFiltered', 'otherColInert', 'enterFilters', 'valueNotDisplay', 'nestedSubFilter'],
    'fdeep': ['linkDefaultOn', 'offStripped', 'offSaved', 'otherColKeeps', 'nestedLinked', 'kinds', 'nestedOff', 'backOn'],
    'frepdeep': ['linkedDespite', 'popDefaultOn', 'savedNoKey'],
    'furldeep': ['urlOff', 'popOff'],
    'fcalc': ['shown', 'notSummable', 'kept', 'dialogFmt', 'dialogPreview', 'dialogCustom'],
    'fxss': ['noElement', 'shownAsText', 'quoteEquals'],
    'fsave': ['keepsBoth', 'keepsSummary'],
    'fclear': ['listed', 'listsSummary', 'cleared'],
    'flock': ['seeded', 'locked', 'readsIgnored', 'fmtIgnored', 'badgesOff', 'sumPageRefused', 'writesRefused', 'panelNoCog', 'back'],   # (2026-12-04, optsplit)
    'gfmt': ['cellsFmt', 'footFmt', 'changeInPlace', 'footChanged', 'groupSumAvg', 'groupSumNone', 'filterInGroups', 'groupClick'],
    'fheat': ['barsFromValues', 'shownNoDollar'],
    'pvfmt': ['amtCurrency0', 'countStaysCount', 'meanPercent'],
    'pvfmt2': ['amtNumber2', 'countAsIs', 'meanAuto0'],
    'pvtie': ['ran'],
    'pvcog': ['cogDialog', 'popPivot', 'kbdFocus', 'fmtSet', 'shadeSet', 'autoDp', 'resetBoth'],
    'fnomod': ['oldChip', 'oldSumChip', 'rawCells', 'setNoop', 'oldFreeze'],
    'ffreeze': ['selectHidden', 'sectionFirstFive', 'checkFreezes', 'badges', 'inherited', 'moveDown', 'untickOff', 'reportDefault', 'offOwn',
                'resetBack', 'followsList', 'chipCount', 'chipOpens'],
    'ftips': ['iconsAlike', 'tipsPanel', 'tipPopover', 'noTitles'],
    'fform': ['formRows', 'titleWraps', 'sumLabel', 'oneLineEach', 'popRoomy', 'noTipsOpen', 'textCol', 'filterOwnRow', 'badgeWords', 'pivotForm'],
    'fprows': ['oneRowEach', 'labelsCol', 'rightEdge', 'labelsOneLine', 'hintUnder', 'emptyHintNoRoom', 'notesPlaced', 'pivotAbove',
               'disabledUnder', 'freezeUnder', 'listFills', 'collapsedRow', 'noSpill', 'warnPlaced'],   # (colswarn) warnPlaced
    'fparity': ['units', 'specs', 'kinds', 'decText', 'ran'],
    # (2026-10-15, WCAG) the sort lanes' names + state; the Theme / Density hint links by keyboard
    'fspa11y': ['sortNameVisible', 'sortStates', 'otherLanesNot', 'themeHintBtn', 'themeEnter', 'themeFocusMoves', 'themeSpaceClears',
                'densityHintBtn', 'densityEnter', 'densityFocusMoves', 'densitySpaceClears'],
    # (2026-10-20, hl) highlight rules in the column options
    'fhlunit': ['whenForms', 'whenRound', 'whenNull', 'cssGate', 'cssPicks', 'describe', 'cleanList'],
    'fhl': ['popHasHl', 'addOpens', 'opsNum', 'typeValue', 'cellsPainted', 'swatchFont', 'swatchKeys', 'tabStops', 'advShows', 'advCss', 'cssRefused', 'cssClears',
            'advCond', 'badCond', 'backToBasic', 'rowApply', 'doneBack', 'badge', 'topWins', 'reopen', 'deleteRule', 'escCloses', 'resetClears', 'textIs', 'dateBefore'],
    'fhlseed': ['drawnAtBoot', 'overShade', 'rowRule', 'otherCol', 'badges', 'sortSearch', 'darkTint', 'stopsMatching'],
    'ghl': ['groupedPainted', 'groupedLive'],
    # (2026-10-20 b) formats and highlight rules saved with the report
    'hrep': ['repFmt', 'repDrawn', 'repBadges', 'popRepRow', 'offForMe', 'offBadge', 'offBack', 'viewLink', 'autoOverRep', 'resetBack', 'openNoCopy',
             'editCopy', 'changeBack', 'copyDelete', 'openCanon', 'noListKeeps'],
    'hrview': ['viewDrawn', 'viewNoEdit', 'viewOff', 'viewOwnOnTop', 'viewFmtOwn', 'rerunKeeps', 'adhocDrops'],
    'hrsave': ['seedDrawn', 'listItems', 'listHint', 'untickKeeps', 'savedState', 'afterOwn', 'afterDrawn', 'afterBadges', 'relist', 'copyKeepsOwn'],
    'hrnomod': ['saveKeeps', 'linkKeeps'],
    # (2026-10-20 c) a pivot value's Highlight rules, through the real pivot builder
    'pvhl': ['popHasHl', 'editorPivot', 'ruleStored', 'editorCount', 'generated', 'reedit', 'fieldRule', 'stateCarries'],
    'pvhlseed': ['seedBody', 'seedTopWins', 'seedSummary', 'seedGrand', 'seedField', 'seedOther', 'seedState', 'seedDark'],
    'pvhlnomod': ['offNotDrawn', 'offKept', 'offRoundTrip'],
    # (2026-10-24, hlhead) header rules: authored (hlhd), the grouped view's headings (ghlhd), beside format(header) (hlhdsnip)
    'hlhd': ['threeTargets', 'hdStored', 'headerLit', 'headerReads', 'countLit', 'previewName', 'aggLit', 'aggOff', 'always', 'headCss',
             'headImportant', 'cellAgain', 'describe', 'filterOff', 'filterBack', 'deleteClears'],
    'ghlhd': ['groupedHeads'],
    'hlhdsnip': ['overSnippet', 'snipBack'],
    # (the review) a filter keeping no row beside format(header); a header rule in a view link and saved with the report
    'hlhdsnip0': ['snip0Lit', 'snip0Out', 'snip0Again'],
    'hrhd': ['bootLit', 'linkHd', 'listedHd', 'savedHd', 'afterLit', 'copyKept'],
    # (the second review) fills the browser refuses; the snippet emptied
    'hlhdbad': ['impFill', 'badSnipFill', 'badRuleFill', 'snipGone', 'goneKeepsRule'],
}
SCN.append('fspa11y')
SCN.extend(['fhlunit', 'fhl', 'fhlseed', 'ghl'])
SCN.extend(['hrep', 'hrview', 'hrsave', 'hrnomod'])
SCN.extend(['pvhl', 'pvhlseed', 'pvhlnomod'])
SCN.extend(['hlhd', 'ghlhd', 'hlhdsnip', 'hlhdsnip0', 'hrhd', 'hlhdbad'])   # (2026-10-24, hlhead) header rules
# (2026-11-02, cfsplit) a list column's Split by ; under Filter: offered (greyed until Click to filter) and never on a
# plain column, stored, its cells, a click on one value, a separator, a cell of one value (and one repeating a value),
# Enter, the mark as the pointer moves, off again (a guard), the SPLIT badge, waiting for a Click to filter, Reset, the
# report's Click-to-Filter; the grouped view
CHK['fsplit'] = ['offered', 'notOnPlain', 'enables', 'stored', 'classOn', 'clickItem', 'rowsListing', 'reMark', 'sepInert', 'oneAnywhere', 'dupOne',
                 'enterOne', 'enterManyInert', 'hoverMarks', 'offWhole', 'badge', 'waitsForFilter', 'resetClears', 'resetOnForced', 'forcedSplit']
# (2026-12-29, cfall) every column at once, the save, the viewer's off; a report saved with single columns
CHK['cfall'] = ['offered', 'applies', 'plainLook', 'clickFilters', 'oneOff', 'offInert', 'offBadge', 'linkBack', 'saveLists', 'untickedKeeps', 'saved', 'ownGone', 'ownOverReport',
                'offForAll', 'stateOff', 'resetAll', 'undo', 'savedOff']
CHK['cfcol'] = ['fromReport', 'repBadge', 'viewerOff', 'backIsNone', 'allPlain', 'oneRow', 'fewReads', 'closed']
SCN.extend(['cfall', 'cfcol'])
# (2026-12-30, calcren / firstsave) a renamed calculated column keeps the report's settings; a new report's first save
CHK['rnrep'] = ['words', 'ownRule', 'seed', 'renamed', 'again', 'leftOut', 'both', 'twice', 'oldOut']
CHK['rnuse'] = ['ownSort', 'reused', 'reusedOn']
CHK['rnuseoff'] = ['ownSort', 'reused', 'reusedOff', 'backOn']
CHK['rnoth'] = ['seed', 'swap', 'renamed', 'leftOut', 'saved', 'chain']
CHK['rnothsw'] = CHK['rnothkp'] = ['seed', 'swapped', 'part', 'all']
for _s in ('rnothrm', 'rnothold', 'rnothzed', 'rnothkeep', 'rnothheld', 'rnothback', 'rnothgone', 'rnothmine', 'rnothdep', 'rnothuse', 'rnothtwo', 'rnothundo', 'rnothgave', 'rnothstay', 'rnothpair', 'rnothboth'): CHK[_s] = ['first', 'then']
CHK['rnfx'] = ['seed', 'report', 'saved', 'own']
CHK['rndrop'] = ['gone', 'held', 'later']
CHK['rncopy'] = ['first', 'second']
CHK['rnusehalf'] = ['ownSort', 'reused', 'halfSaved', 'halfKept', 'halfLater']
CHK['rnusecopy'] = ['ownSort', 'reused', 'copyOrders']
CHK['fnew'] = ['listed', 'reportsNow', 'editedRun', 'relist', 'leaves']
SCN.extend(['rnrep', 'rnuse', 'rnuseoff', 'rnusehalf', 'rnusecopy', 'rndrop', 'rncopy', 'rnoth', 'rnothsw', 'rnothkp', 'rnothrm', 'rnothold', 'rnothzed', 'rnothkeep', 'rnothheld', 'rnothback', 'rnothgone', 'rnothmine', 'rnothdep', 'rnothuse', 'rnothtwo', 'rnothundo', 'rnothgave', 'rnothstay', 'rnothpair', 'rnothboth', 'rnfx', 'fnew'])
CHK['gsplit'] = ['groupedClass', 'groupedClick']
SCN.extend(['fsplit', 'gsplit'])
# the PHP half's hl mode (the email): its checks, by name
PHP_HLHD = ['stateHd', 'stateAnyFlag', 'emailAlways', 'emailAggOn', 'emailAggOff', 'emailAnyOn', 'emailAnyOff', 'emailHeadCss', 'emailCellsStill', 'groupedHeads', 'emailFillShows', 'emailInk', 'emailBadFill', 'emailImpFill', 'pdfUntouched']   # (2026-10-24, hlhead)
PHP_HL = ['fmtParity', 'numParity', 'cssParity', 'whenParity', 'stateRules', 'emailPaints', 'emailFmt', 'emailFooter', 'pdfPlain', 'darkFill', 'groupedEmail', 'noLeak']
N = '\r\n'   # main.js and schedule_runner.php are CRLF; the module, both calc files and (since e65935d, 2026-11-11) main.css LF
MUTANTS = {
    # --- (2026-12-04, optsplit) the Column Options gate: each read, writer and surface on its own
    'm-lkstored': ([('main', "    function _pnbColOptStored() {" + N + "        if (!currentLoadedStateName) return {};" + N + "        if (_pnbColOptsLocked()) return {};",
                    "    function _pnbColOptStored() {" + N + "        if (!currentLoadedStateName) return {};" + N + "        if (false) return {};")],
                   ['L-flock-readsIgnored', 'L-flock-fmtIgnored'], ['flock']),
    'm-lkshade': ([('main', "    function _pnbShadeSaved() {" + N + "        if (!currentLoadedStateName) return _pnbShadeSession;" + N + "        if (_pnbColOptsLocked()) return {};",
                   "    function _pnbShadeSaved() {" + N + "        if (!currentLoadedStateName) return _pnbShadeSession;" + N + "        if (false) return {};")],
                  ['L-flock-readsIgnored'], ['flock']),
    'm-lkpage': ([('main', "        var page = _pnbColOptsLocked() ? null : _pnbColOptPage[_spPrefKey()];", "        var page = _pnbColOptPage[_spPrefKey()];")],
                 ['L-flock-fmtIgnored'], ['flock']),
    'm-lkwrite': ([('main', "        if (_pnbColOptsLocked()) return false;   // (2026-12-04, optsplit) closed to this viewer: their stored options stay as they are", "")],
                  ['L-flock-writesRefused', 'L-flock-back'], ['flock']),
    'm-lkshadew': ([('main', "        if (!col || _pnbColOptsLocked()) return;   // (optsplit) closed to this viewer: nothing set, nothing erased", "        if (!col) return;")],
                   ['L-flock-writesRefused', 'L-flock-back'], ['flock']),
    'm-lksums': ([('main', "        // passes the (empty) maps in effect, which would otherwise be written over them" + N + "        if (_pnbColOptsLocked()) return;",
                  "        // passes the (empty) maps in effect, which would otherwise be written over them" + N + "        if (false) return;")],
                 ['L-flock-writesRefused', 'L-flock-back'], ['flock']),
    'm-lkbadges': ([('main', "        if (_pnbColOptsLocked()) return false;" + N + "        if (typeof userSummaryBadges === 'boolean') return userSummaryBadges;",
                    "        if (false) return false;" + N + "        if (typeof userSummaryBadges === 'boolean') return userSummaryBadges;")],
                   ['L-flock-badgesOff'], ['flock']),
    'm-lksetsum': ([('main', "        if (_pnbColOptsLocked()) return;   // (2026-12-04, optsplit) closed to this viewer: neither the page nor storage takes it" + N, "")],
                   ['L-flock-sumPageRefused'], ['flock']),
    'm-lkrow': ([('main', "        var optsShut = !isFixed && _pnbColOptsLocked();", "        var optsShut = false;")], ['L-flock-panelNoCog'], ['flock']),
    # --- (2026-10-24, hlhead) header rules: no Header choice; a header rule also drawn as a cell rule; the last styles never taken
    # off; every row read, not the filter's; an aggregate read as a row condition; drawn without !important; the gradient kept;
    # no text color for a fill; the text color over format(header)'s; no second draw; format(header)'s fill hidden again; any
    # property on a header; no note; hd:false written into every rule; the count line plain; the email's header rules gone /
    # never resolved; the help
    'hd-noradio': ([('mod', "                '<label><input type=\"radio\" name=\"' + id + 'hr\" data-co=\"hl-to\" value=\"header\"' + (r.hd && !r.row ? ' checked' : '') + '> Header</label></div></div>') +", "                '</div></div>') +")],
                   ['L-hlhd-threeTargets'], ['hlhd']),
    'hd-skip': ([('main', "                    if (l[i] && l[i].hd && !l[i].row) continue;   // (2026-10-24, hlhead) a header rule: _pnbHlHeaders" + N, "")],
                ['L-hlhd-headerLit', 'L-ghlhd-groupedHeads'], ['hlhd', 'ghlhd']),
    'hd-noreset': ([('main', "                String(th.getAttribute('data-pnb-hl-hd') || '').split(',').forEach(function (p) { if (p) th.style.removeProperty(p); });" + N, "")],
                   ['L-hlhd-aggOff', 'L-hlhd-filterOff', 'L-hlhd-deleteClears'], ['hlhd']),
    'hd-allrows': ([('main', "        var sel = grouped ? '#groupedResultsContainer table tbody tr:not(.search-hidden)' : '#resultsTable tbody tr:not(.search-hidden)';",
                     "        var sel = grouped ? '#groupedResultsContainer table tbody tr' : '#resultsTable tbody tr';")], ['L-hlhd-filterOff'], ['hlhd']),
    'hd-noagg': ([('main', "                        if (penumbraCfAggDetectRegex().test(r.w)) x.agg = r.w;", "                        if (false) x.agg = r.w;")], ['L-hlhd-aggLit'], ['hlhd']),
    'hd-noimp': ([('main', "                function put(p, v) { th.style.setProperty(p, v, 'important');", "                function put(p, v) { th.style.setProperty(p, v);")], ['L-hlhd-headerLit'], ['hlhd']),
    'hd-nogradient': ([('main', "                    put('background-image', 'none');", "                    ")], ['L-hlhd-headerLit'], ['hlhd']),
    'hd-noink': ([('main', "                        if (!ink || mine) put('color', 'var(--text-main, #333)');", "                        if (false) put('color', 'var(--text-main, #333)');")],
                 ['L-hlhd-headerReads'], ['hlhd']),
    'hd-inkover': ([('main', "                        if (!ink || mine) put('color',", "                        if (true) put('color',")], ['L-hlhdsnip-overSnippet'], ['hlhdsnip']),
    'hd-nodraw2': ([('main', "            try { _pnbHlHeaders(true); } catch (e) { console.warn('header rules:', e); }   // (2026-10-24, hlhead) again, over the snippet's format(header) rules" + N, "")], ['L-hlhdsnip-overSnippet'], ['hlhdsnip']),
    'hd-snipfill': ([('main', "                        var fv = rule._parsedCss['background-color'];" + N + "                        if (fv) {", "                        var fv = rule._parsedCss['background-color'];" + N + "                        if (false) {")], ['L-hlhdsnip-snipBack'], ['hlhdsnip']),
    'hd-csscap': ([('main', "            if (v && _PNB_HL_HEAD_PROPS.indexOf(p) !== -1) out.push([p, v]);", "            if (v) out.push([p, v]);")], ['L-hlhd-headCss'], ['hlhd']),
    'hd-nonote': ([('mod', "            return drop.length ? 'A header takes no ' + drop.join(', ') + '.' : '';", "            return '';")], ['L-hlhd-headCss'], ['hlhd']),
    # hd written into every rule the module cleans (false too): a cell rule's JSON changes; hd dropped by the copy the popover
    # hands over: a header rule is stored as a cell rule
    'hd-json': ([('mod', "            if (r.hd === true && r.row !== true) c.hd = true;   // (2026-10-24) the column's header\n", "            c.hd = r.hd === true && r.row !== true;\n")],
                ['L-hlhd-cellAgain'], ['hlhd']),
    'hd-copydrop': ([('mod', "        function hlCopy(r) { var c = { id: r.id, w: r.w, css: r.css, row: !!r.row }; if (r.hd && !r.row) c.hd = true; return c; }",
                      "        function hlCopy(r) { return { id: r.id, w: r.w, css: r.css, row: !!r.row }; }")], ['L-hlhd-hdStored'], ['hlhd']),
    'hd-countline': ([('mod', "                    if (c && ed.r.hd && !ed.r.row && hl.lit) {", "                    if (false) {")], ['L-hlhd-countLit', 'L-hlhd-aggLit', 'L-hlhd-always'], ['hlhd']),
    'hd-email': ([('sr', "            $hd = !$row && isset($r['hd']) && $r['hd'] === true;", "            $hd = false;")], ['P-hlhd-stateHd', 'P-hlhd-emailAlways'], []),
    'hd-emailany': ([('sr', "                $formatRules = penumbra_hl_any_row_headers($formatRules, $cfColumns, $cfAggRows, $themeName);   // (2026-10-24, hlhead)" + N, "")],
                    ['P-hlhd-emailAnyOn'], []),
    'hd-help': ([('topic', "or the column's <em>Header</em>", "or the column's header")], ['S-helpHlHd'], []),
    # --- (2026-10-24, hlhead, the review) a typed !important kept in the value (setProperty refuses the whole value); hd
    # dropped from the plain copy a link and a save carry; a viewer's header copy of the report's cell rule read as that
    # rule once saved (and dropped); the email: a fill under the gradient; a fill with no text color
    'hd-imp': ([('main', r"v = d.slice(i + 1).trim().replace(/\s*!\s*important\s*$/i, '');", "v = d.slice(i + 1).trim();")], ['L-hlhd-headImportant'], ['hlhd']),
    'hd-plain': ([('main', "if (r.hd && !r.row) c.hd = true; return c; }   // (2026-10-24, hlhead) hd too", "return c; }   // (2026-10-24, hlhead) hd too")],
                 ['L-hrhd-linkHd', 'L-hrhd-savedHd'], ['hrhd']),
    'hd-savedcmp': ([('main', "!!x.row === !!r.row && !!x.hd === !!r.hd; });", "!!x.row === !!r.row; });")], ['L-hrhd-copyKept'], ['hrhd']),
    # (after the trace) every render and search takes format(header)'s styles off (resetCellStates): its fill's
    # background-image: none left on, a header with no row under it is left with no gradient
    'hd-rcsimg': ([('main', "            ['background-color', 'background-image', 'color', 'font-weight', 'font-style', 'border', 'text-decoration'].forEach(function (p) {",
                                "            ['background-color', 'color', 'font-weight', 'font-style', 'border', 'text-decoration'].forEach(function (p) {")], ['L-hlhdsnip0-snip0Out'], ['hlhdsnip0']),
    # --- (the second review) a typed !important kept (the fill refused); the gradient off for a fill the browser refused;
    # a header rule's refused fill counted; format(header)'s headers kept with no rule left; the cleanup taking a header
    # rule's own color; the email: the gradient off for a fill a client throws away; a typed !important read as no color
    'hd-snipimp': ([('main', r"String(fv).replace(/\s*!\s*important\s*$/i, '')", "String(fv)")], ['L-hlhdbad-impFill'], ['hlhdbad']),
    'hd-snipbad': ([('main', "                            if (this.style.getPropertyPriority('background-color') === 'important') this.style.setProperty('background-image', 'none', 'important');",
                             "                            this.style.setProperty('background-image', 'none', 'important');")], ['L-hlhdbad-badSnipFill'], ['hlhdbad']),
    'hd-badfill': ([('main', "if (ok && pv[0] === 'background-color') fill = true;", "if (pv[0] === 'background-color') fill = true;")], ['L-hlhdbad-badRuleFill'], ['hlhdbad']),
    'hd-cfoff': ([('main', "        _pnbCfHeadersOff();   // (2026-10-24, hlhead) format(header)'s headers, rules or none" + N, "")], ['L-hlhdbad-snipGone'], ['hlhdbad']),
    'hd-cfmine': ([('main', "                if (!hl.some(function (m) { return m === p || m.indexOf(p + '-') === 0 || p.indexOf(m + '-') === 0; })) th.style.removeProperty(p);",
                            "                th.style.removeProperty(p);")], ['L-hlhdbad-goneKeepsRule'], ['hlhdbad']),
    'hd-emailbad': ([('sr', " || !penumbra_hl_css_color_ok($hr['_css']['background-color'])) return '';", ") return '';")], ['P-hlhd-emailBadFill'], []),
    'hd-emailimp': ([('sr', r"    $v = strtolower(trim(preg_replace('/\s*!\s*important\s*$/i', '', (string)$v)));", "    $v = strtolower(trim((string)$v));")], ['P-hlhd-emailImpFill'], []),
    # the header extras in the PDF's table too (generate_report_html with $isEmail false)
    'hd-pdfextra': ([('sr', N + "                            if ($isEmail) $hStyle .= penumbra_hl_head_extra(", N + "                            $hStyle .= penumbra_hl_head_extra("),
                     ('sr', N + "                        if ($isEmail) $hStyle .= penumbra_hl_head_extra(", N + "                        $hStyle .= penumbra_hl_head_extra(")], ['P-hlhd-pdfUntouched'], []),
    'hd-emailfill': ([('sr', "    $x = ' background-image: none;';", "    $x = '';")], ['P-hlhd-emailFillShows'], []),
    'hd-emailink': ([('sr', "    if (!empty($hr['hlHeader']) && !isset($hr['_css']['color'])", "    if (false && !isset($hr['_css']['color'])")], ['P-hlhd-emailInk'], []),
    # --- the cell writer and the readers of a cell's VALUE (main.js)
    'm-rawattr': ([('main', "        if (val !== null) td.setAttribute('data-pnb-raw', val);", "        if (false) td.setAttribute('data-pnb-raw', val);")],
                  ['L-fbuild-amtShown', 'L-fsort-sortedByDate', 'L-ffilter-valueNotDisplay'], ['fbuild', 'fsort', 'ffilter']),
    'm-sortraw': ([('main', "                        text = cell ? _pnbCellValText(cell).trim() : '';", "                        text = cell ? cell.textContent.trim() : '';")],
                  ['L-fsort-sortedByDate'], ['fsort']),
    # (re-anchored 2026-11-16: the click reads _pnbCellFltText since 2c82893, 2026-11-14 - the value first, as before)
    'm-filterraw': ([('main', "        const value = _pnbCellFltText(td).trim();", "        const value = (td.textContent || '').trim();")], ['L-ffilter-valueNotDisplay'], ['ffilter']),
    'm-filterclass': ([('main', "        if (!_pnbCfltCell(this))" + N + "            return;",
                        "        if (!document.body.classList.contains('pnb-click-filter'))" + N + "            return;")],
                      ['L-ffilter-clickFilters', 'L-gfmt-groupClick'], ['ffilter', 'gfmt']),
    'm-enter': ([('main', "        e.preventDefault();" + N + "        _pnbCellFilter(colName, value);", "        e.preventDefault();")], ['L-ffilter-enterFilters'], ['ffilter']),
    'm-cfltclass': ([('main', "        if (ro && ro.filter) td.classList.add('pnb-cflt');" + N, "")], ['L-fbuild-filterClass', 'L-ffilter-classOn'], ['fbuild', 'ffilter']),
    'm-rulesraw': ([('main', "        if (cellNode.hasAttribute && cellNode.hasAttribute('data-pnb-raw')) return cellNode.getAttribute('data-pnb-raw').trim();" + N, "")],
                   ['L-fbuild-readersRaw'], ['fbuild']),
    'm-lazyro': ([('main', "                _pnbFillLazyCell(td, map ? map.get(nameById[cid]) : undefined," + N + "                    roById[cid] || (roById[cid] = _pnbColRenderOpts(nameById[cid])));",
                   "                _pnbFillLazyCell(td, map ? map.get(nameById[cid]) : undefined);")], ['L-fbuild-lazyFormatted'], ['fbuild']),
    # --- deep links per column
    'm-deepcol': ([('main', "        let contentStr = String(value);" + N + "        if (deep === undefined) deep = resolverLinksEnabled;",
                    "        let contentStr = String(value);" + N + "        deep = resolverLinksEnabled;")], ['L-fdeep-offStripped', 'L-fdeep-nestedOff'], ['fdeep']),
    'm-deepnest': ([('main', "                        } else if (deep && resolverRegex.test(cellStr)) {", "                        } else if (resolverLinksEnabled && resolverRegex.test(cellStr)) {")],
                   ['L-fdeep-nestedOff'], ['fdeep']),
    # --- totals, saving, clearing
    'm-footcol': ([('main', "                    col: th.getAttribute('data-colname')   // the viewer's format (colopt)" + N, "")], ['L-fbuild-footerFmt'], ['fbuild']),
    'm-groupfeet': ([('main', "        else try { updateTotalRow(); _pnbRefreshGroupedFooters(col); }", "        else try { updateTotalRow(); }")], ['L-gfmt-footChanged'], ['gfmt']),
    'm-savecarry': ([('main', "                if (!Object.prototype.hasOwnProperty.call(savedData, k)) savedData[k] = existing[k];", "")], ['L-fsave-keepsBoth'], ['fsave']),
    'm-clearlist': ([('main', "                    items.push('Column options: formats, highlights, links and sort orders (' + plural(Object.keys(cp.colopt).length, 'column') + ')');\r\n", '')],
                    ['L-fclear-listed'], ['fclear']),   # (2026-12-26, faultfix2) the line names sort orders too
    # --- the panel, the popover, the rollback
    'm-cog': ([('main', "        var cogSt = (!isFixed && _pnbColOptOn()) ? _pnbColState(colName || displayName) : null;", "        var cogSt = null;")],
              ['L-fpanel-cogsAll', 'L-fpanel-noOldChips'], ['fpanel']),
    'm-escopen': ([('main', "        _all('.sp-col-opts.is-open').removeClass('is-open').attr('aria-expanded', 'false');" + N, "")], ['L-fpanel-escapeCloses'], ['fpanel']),
    'm-shadevia': ([('main', "        if (key === 'shade') { penumbraSetShade(col, value || ''); _pnbColOptChipRefresh(col); return; }", "")], ['L-fpanel-shadeViaPopover'], ['fpanel']),
    'm-modoff': ([('main', "    function _pnbColOptOn() { return !!(window.PenumbraColFmt && typeof window.PenumbraColFmt.openPopover === 'function'); }",
                   "    function _pnbColOptOn() { return true; }")], ['L-fnomod-oldChip'], ['fnomod']),
    'c-link': ([('css', "    text-decoration: underline dotted;" + N + "    text-underline-offset: 2px;" + N, "")], ['L-ffilter-looksLikeLink'], ['ffilter']),
    'm-copycolor': ([('main', "            if (srcEl.closest && srcEl.closest('td.pnb-cflt') && !srcEl.style.color && srcEl.parentNode && srcEl.parentNode.nodeType === 1)",
                      "            if (false)")], ['L-ffilter-copyPlainColor'], ['ffilter']),
    # --- the format engine (module)
    'j-kinds': ([('mod', "            else if (parseDate(s)) dates++;\n", "")], ['L-fpanel-popDateKind', 'L-fparity-kinds'], ['fpanel', 'fparity']),
    'j-ampm': ([('mod', "            if (ap === 'A' && H === 12) H = 0;", "            if (false) H = 0;")], ['L-fparity-units', 'P-C-dates'], ['fparity']),
    'j-tie': ([('mod', "        var up = f.charAt(dp) >= '5';\n", "        var up = f.charAt(dp) > '5';\n")], ['L-fparity-units'], ['fparity']),
    # --- calculated columns (both engines)
    'm-calcdate': ([('main', "return o.fmt || reportColumnFormats[col] || _pnbCalcDateFmt(col);", "return o.fmt || reportColumnFormats[col];")], ['L-fcalc-shown'], ['fcalc']),   # (anchor: _pnbColFmtIn since 2026-10-20 b)
    'j-calcesc': ([('calc', "            case 'str': return escLit(node.v);", "            case 'str': return node.v;")],
                  ['L-fxss-noElement', 'L-fxss-shownAsText', 'L-fxss-quoteEquals', 'P-C-calc'], ['fxss', 'fparity']),
    'j-calcsum': ([('calc', "            if (x.def.format !== 'text' && !isDateFormat(x.def.format)) summableNames[x.def.name] = true;",
                    "            if (x.def.format !== 'text') summableNames[x.def.name] = true;")], ['L-fcalc-notSummable'], ['fcalc']),
    'p-calcesc': ([('cphp', "        case 'str': return _pnb_calc_esc_lit($node['v']);", "        case 'str': return $node['v'];")],
                  ['P-C-escape', 'P-C-quoteEquals', 'P-C-calc'], ['fparity']),
    'p-weekday': ([('cphp', "    $wd = ((_pnb_calc_days_from_civil($dt['y'], $dt['m'], $dt['d']) % 7) + 11) % 7;", "    $wd = ((_pnb_calc_days_from_civil($dt['y'], $dt['m'], $dt['d']) % 7) + 10) % 7;")],
                  ['P-C-dates', 'P-C-dateResult'], ['fparity']),
    # --- the pivot's Format (both engines) and the cog
    'j-pvcur': ([('main', "                if (_fo.t === 'currency') _isCur = true;", "                if (false) _isCur = true;")], ['L-pvfmt-amtCurrency0', 'P-V-pvfmt-sameValues'], ['pvfmt']),
    'j-pvtie': ([('main', "            if (_fo && !_countLike && _fo.t === 'percent') return `${_pnbDecText(numVal, _fdp !== null ? _fdp : 1, true)}%`;",
                  "            if (_fo && !_countLike && _fo.t === 'percent') return `${_pivotFormatNumber(numVal * 100, _fdp !== null ? _fdp : 1, _fdp !== null ? _fdp : 1)}%`;")],
                ['P-V-pvtie-sameValues'], ['pvtie']),
    # (no j-pvdec: Intl on the plain value reads its shortest decimal text and rounds half
    # away, exactly as _pnbDecText does - an EQUIVALENT mutant. The parts that differ are the
    # float x 100 (j-pvtie) and PHP's number_format pre-rounding (p-pvtie).)
    # (2026-12-27, faultfix3) PHP pre-rounds no more (the tests run on 8.6 since 20 November): p-pvtie shows the float x 100 as well now, on the amounts of j-pvtie
    'p-pvcur': ([('sr', "        if ($_fo['t'] === 'currency') $_isCur = true;", "        if (false) $_isCur = true;")], ['P-V-pvfmt-sameValues', 'P-F-currency-count-percent'], ['pvfmt']),
    'p-pvtie': ([('sr', "return pivot_dec_text($numVal, $_fdp !== null ? $_fdp : 1, true) . '%';", "return number_format($numVal * 100, $_fdp !== null ? $_fdp : 1) . '%';")],
                ['P-V-pvtie-sameValues'], ['pvtie']),
    'p-pvset': ([('sr', "    $GLOBALS['__pnb_pivot_agg_fmt'] = $out;", "    $GLOBALS['__pnb_pivot_agg_fmt'] = array();")],
                ['P-V-pvfmt-sameValues', 'P-V-pvfmt2-sameValues', 'P-F-number2-auto0'], ['pvfmt', 'pvfmt2']),
    'j-pvgetter': ([('main', "        return any ? out : null;" + N + "    }" + N + "    // A pivot format string, clean, or ''", "        return null;" + N + "    }" + N + "    // A pivot format string, clean, or ''")],
                   ['L-pvcog-fmtSet'], ['pvcog']),
    'j-pvcog': ([('main', "        if (_pnbColOptOn()) {" + N + "            td.setAttribute('aria-expanded', 'true');", "        if (false) {" + N + "            td.setAttribute('aria-expanded', 'true');")],
                ['L-pvcog-popPivot'], ['pvcog']),
    # --- (colopt b) the summary in the popover, the cog, the badges
    'm-sumlook': ([('main', "        delete transientColumnSummaries[name];" + N, "")], ['L-fsum-dropsLook'], ['fsum']),
    'm-sumdiff': ([('main', "        if (chosen !== inherited) sums[name] = chosen; else delete sums[name];", "        sums[name] = chosen;")],
                  ['L-fsum-sameAsDefaultNotOwn'], ['fsum']),
    'm-sumpersist': ([('main', "        persistColumnSummaries(sums, fxs);" + N, "")], ['L-fsum-avgSaved', 'L-fsave-keepsSummary'], ['fsum', 'fsave']),
    'm-sumrefresh': ([('main', "        _pnbSumWrite(name, type || '', formula);" + N + "        _pnbSumRefresh();" + N, "        _pnbSumWrite(name, type || '', formula);" + N)],
                     ['L-fsum-avgFooter', 'L-gfmt-groupSumAvg'], ['fsum', 'gfmt']),
    'm-groupsum': ([('main', "            } else penumbraRefreshSummaryFooters();" + N + "            penumbraRefreshDrillFooters();", "            } else updateTotalRow();" + N + "            penumbraRefreshDrillFooters();")],
                   ['L-gfmt-groupSumAvg', 'L-gfmt-groupSumNone'], ['gfmt']),
    'm-applykeep': ([('main', "        if (co) { summaryOverrides = userColumnSummaries; formulaOverrides = userColumnSummaryFormulas; }" + N, "")],
                    ['L-fsum-applyKeeps'], ['fsum']),
    'm-accent': ([('main', "        return { bits: bits, own: sOwn || bits.some(function (b) { return b.own; }),", "        return { bits: bits, own: bits.length > 0,")],
                 ['L-fsum-defaultOutlined', 'L-fpanel-vcDefault'], ['fsum', 'fpanel']),
    'm-nosum': ([('main', "            if (idef) bits.push({ t: 'NO ' + idef.badge,", "            if (false) bits.push({ t: 'NO ' + idef.badge,")], ['L-fsum-noneStored'], ['fsum']),
    # the default VC badge's own (bounded) scan - the panel builds its rows before any popover
    # has asked _pnbColKinds about the column
    'm-vcscan': ([('main', "            else if (raw.indexOf('resolver-link') !== -1) hit = true;   // a vendor code the server linked",
                   "            else if (false) hit = true;")], ['L-fpanel-vcDefault'], ['fpanel']),
    'm-badgeown': ([('main', "'<span class=\"sp-col-badge' + (b.own ? ' is-own' : '') + (b.ico ? ' is-ico' : '')", "'<span class=\"sp-col-badge' + (b.ico ? ' is-ico' : '')")],
                   ['L-fsum-avgBadgeOwn', 'L-fpanel-badgeReads', 'L-fpanel-barBadge'], ['fsum', 'fpanel']),
    'm-badgerefresh': ([('main', "                b.innerHTML = _pnbColBadgesInner(s);" + N, "")], ['L-fsum-avgBadgeOwn', 'L-fpanel-badgeReads'], ['fsum', 'fpanel']),
    'm-rank': ([('main', "        return cog.classList.contains('is-custom') ? 2 : (itemEl.querySelector('.sp-col-badge') ? 1 : 0);",
                 "        return cog.classList.contains('is-custom') ? 1 : (itemEl.querySelector('.sp-col-badge') ? 1 : 0);")], ['L-fsum-laneSort'], ['fsum']),
    'm-resetsum': ([('main', "        if (sumOwn) _pnbSumWrite(col, null);" + N, "")], ['L-fsum-resetSum'], ['fsum']),
    'm-indicator': ([('main', "        var any = $('#spColumnList .sp-col-item').find('.sp-col-sumtype, .sp-col-cog').filter(function () {",
                      "        var any = $('#spColumnList .sp-col-item').find('.sp-col-sumtype').filter(function () {")], ['L-fsum-footerLabel'], ['fsum']),
    'm-footlabel': ([('main', "               (on ? 'Hide footer badges' : 'Show footer badges') + '</button>' +", "               (on ? 'Hide badges' : 'Show badges') + '</button>' +")],
                    ['L-fsum-footerLabel'], ['fsum']),
    'm-sumpop': ([('main', "            summary: _pnbSumPopCfg(col),", "            summary: null,")], ['L-fsum-popHasSummary'], ['fsum']),
    'm-nondata': ([('main', "        var isData = !!(masterRowData && masterRowData.length && masterRowData[0].has(col));" + N, "        var isData = true;" + N)],
                  ['L-fsum-nonDataOnlySummary'], ['fsum']),
    'm-badgeclick': ([('main', "        if (cog) $(cog).trigger('click');" + N, "")], ['L-fsum-badgesOpen'], ['fsum']),
    'm-shaderefresh': ([('main', "        // ...and the column's cog and badges (colopt), whoever set it" + N + "        _pnbColOptChipRefresh(col);" + N, "")],
                       ['L-fsum-shadeOutside'], ['fsum']),
    'c-lane': ([('css', "    --sp-sum-lane: 24px;" + N, "")], ['L-fpanel-cogWidth'], ['fpanel']),
    'j-fxcheck': ([('mod', "            if (!err) { applySum('formula', expr); syncSumUi(''); return true; }", "            if (true) { applySum('formula', expr); syncSumUi(''); return true; }")],
                  ['L-fsum-fxInvalidKept'], ['fsum']),
    'j-align': ([('mod', "Math.min(cfg.align === 'start' ? r.left : r.right - mw, win.innerWidth - mw - 8)", "Math.min(r.right - mw, win.innerWidth - mw - 8)")],
                ['L-fsum-popLeftAligned'], ['fsum']),
    # --- (colopt c) Freeze in the popover
    'm-frzbit': ([('main', "        if (!f) return null;" + N + "        if (f.pos <= f.n) {", "        if (!f) return null;" + N + "        if (false) {")],
                 ['L-ffreeze-badges'], ['ffreeze']),
    'm-frzown': ([('main', "        return !!f && f.user && ((f.n > 0 && f.pos === f.n) || (f.n === 0 && f.report > 0 && f.pos === f.report));", "        return false;")],
                 ['L-ffreeze-badges', 'L-ffreeze-offOwn'], ['ffreeze']),
    'm-frzinh': ([('main', "        if (f.pos < f.n) return { checked: true, disabled: true, own: false,", "        if (f.pos < f.n) return { checked: true, disabled: false, own: false,")],
                 ['L-ffreeze-inherited'], ['ffreeze']),
    'm-frzpos': ([('main', "        if (on) penumbraSetFrozenCols(f.pos);", "        if (on) penumbraSetFrozenCols(f.pos - 1);")], ['L-ffreeze-checkFreezes'], ['ffreeze']),
    'm-frzoff': ([('main', "        else if (f.pos <= f.n) penumbraSetFrozenCols(0);" + N, "")], ['L-ffreeze-untickOff'], ['ffreeze']),
    'm-frzsync': ([('main', "        // ...and the rows' snowflake badges and cogs (colopt, 2026-10-12 c), which" + N +
                    "        // follow the same rows" + N + "        _pnbFreezeSync();" + N, "")], ['L-ffreeze-followsList', 'L-ffreeze-badges'], ['ffreeze']),
    'm-frzsel': ([('main', "        $wrap.toggle($('#tableHeader th').length > 0 && !_pnbColOptOn());", "        $wrap.toggle($('#tableHeader th').length > 0);")],
                 ['L-ffreeze-selectHidden'], ['ffreeze']),
    'm-frzreset': ([('main', "        if (_pnbFreezeOwn(_pnbFreezeState(col))) penumbraSetFrozenCols(reportFrozenCols);" + N, "")], ['L-ffreeze-resetBack'], ['ffreeze']),
    'm-frzfive': ([('main', "        if (!p || p > PENUMBRA_FROZEN_COLS_MAX) return null;", "        if (!p) return null;")], ['L-ffreeze-sectionFirstFive'], ['ffreeze']),
    'm-frzchip': ([('main', "            if (typeof penumbraOpenFreezeOptions === 'function' &&", "            if (false &&")], ['L-ffreeze-chipOpens'], ['ffreeze']),
    'j-frzui': ([('mod', "            cb.disabled = !!s.disabled;", "            cb.disabled = false;")], ['L-ffreeze-inherited'], ['ffreeze']),
    'j-frzreset': ([('mod', "            syncFreezeUi();" + "\n" + "            syncReset();" + "\n" + "            var first = q('select, input:not([disabled])');",
                     "            syncReset();" + "\n" + "            var first = q('select, input:not([disabled])');")], ['L-ffreeze-resetBack'], ['ffreeze']),
    # --- (colopt c) the ? icons: alike, and hover tips
    'c-helpalike': ([('css', "#settingsPanel .sp-help-icon," + N + ".sp-sumtype-menu.pnb-colopt .sp-help-icon {" + N + "    color: var(--text-muted, #777);",
                      ".pnb-none-x {" + N + "    color: var(--text-muted, #777);")], ['L-ftips-iconsAlike'], ['ftips']),
    'c-ring': ([('css', "    border-color: var(--text-muted, #8b949e);   /* --border-color is all but invisible on a dark surface */" + N, "")],
               ['L-ftips-iconsAlike'], ['ftips']),
    'c-tipz': ([('css', "    z-index: 300002;" + N, "    z-index: 30000;" + N)], ['L-ftips-tipPopover'], ['ftips']),
    'm-tiphover': ([('main', "        const _iconHoverSel = '.bld-help-icon, .tab-help-icon[data-tip], .sp-help-icon[data-tip], #pivot-agg-table thead th[data-tip]';",
                     "        const _iconHoverSel = '.bld-help-icon, .tab-help-icon[data-tip], #pivot-agg-table thead th[data-tip]';")], ['L-ftips-tipsPanel'], ['ftips']),
    'm-tiplazy': ([('main', "        var first = !_helpPopoverInited;" + N + "        initHelpPopover();", "        var first = false;")], ['L-ftips-tipsPanel'], ['ftips']),
    'i-tipkey': ([('index', 'data-tip="us-tip-settings" aria-label="Help: your settings"', 'title="Help" aria-label="Help: your settings"')],
                 ['L-ftips-tipsPanel', 'L-ftips-noTitles'], ['ftips']),
    'h-tipstore': ([('help', '<div data-tip="us-tip-colopts">', '<div data-tip="us-tip-colopts-x">')], ['L-ftips-tipPopover'], ['ftips']),
    'j-tipattr': ([('mod', "(cfg.help.tip ? ' data-tip=\"' + esc(cfg.help.tip) + '\"' : ' title=\"What these options do\"')", "' title=\"What these options do\"'")],
                  ['L-ftips-tipPopover', 'L-ftips-noTitles'], ['ftips']),
    # --- (colopt d) the two-column form, no title tooltips while open
    'c-formgrid': ([('css', "    grid-template-columns: 76px minmax(0, 1fr);   /* 62px until 2026-10-12 e (10px labels) */" + N, "")], ['L-fform-formRows'], ['fform']),
    'c-formlbl': ([('css', ".pnb-colopt-sec > .pnb-colopt-lbl { grid-column: 1; grid-row: 1; line-height: 1.2; }" + N, "")], ['L-fform-formRows'], ['fform']),
    'c-formwidth': ([('css', "    width: 396px;", "    width: 284px;")], ['L-fform-oneLineEach', 'L-fform-popRoomy'], ['fform']),
    'c-tipshide': ([('css', "body.pnb-colopt-open .ui-tooltip { display: none !important; }", "")], ['L-fform-noTipsOpen'], ['fform']),
    'j-tipsclass': ([('mod', "        doc.body.classList.add('pnb-colopt-open');", "")], ['L-fform-noTipsOpen'], ['fform']),
    'm-tipsclear': ([('main', "        _all('body').removeClass('pnb-colopt-open');" + N, "")], ['L-fform-noTipsOpen'], ['fform']),
    'j-shadefs': ([('mod', "            html += '<div class=\"pnb-colopt-sec\" data-sec=\"shade\" role=\"radiogroup\" aria-labelledby=\"' + id + 'sl\">' +\n"
                           "                '<div class=\"pnb-colopt-lbl\" id=\"' + id + 'sl\">Shading</div><div class=\"pnb-colopt-radios\">' +",
                    "            html += '<fieldset class=\"pnb-colopt-sec\" data-sec=\"shade\"><legend class=\"pnb-colopt-lbl\">Shading</legend><div class=\"pnb-colopt-radios\">' +")],
                  ['L-fform-formRows'], ['fform']),
    'j-sumsub': ([('mod', "Summary<span class=\"pnb-colopt-sub\">footer row</span></div>", "Summary</div>")], ['L-fform-sumLabel'], ['fform']),
    'c-titlewrap': ([('css', ".pnb-colopt-title { white-space: normal; overflow-wrap: anywhere; }" + N, "")], ['L-fform-titleWraps'], ['fform']),
    # --- (colopt e) the popover a size up; the Settings panel's Theme / Density / Columns rows
    'c-poppad': ([('css', "    padding: 14px 16px;" + N + "    color: var(--text-main, #222);" + N + "    font-size: 13px;",
                   "    padding: 8px 10px;" + N + "    color: var(--text-main, #222);" + N + "    font-size: 13px;")], ['L-fform-popRoomy'], ['fform']),
    'c-popfont': ([('css', "    font-size: 13px;" + N + "    line-height: 1.45;", "    font-size: 12px;" + N + "    line-height: 1.45;")], ['L-fform-popRoomy'], ['fform']),
    'c-poplbl': ([('css', "    font-size: 11px;   /* 10px until 2026-10-12 e: the Settings panel's own labels' size */", "    font-size: 10px;")], ['L-fform-popRoomy'], ['fform']),
    'c-prowgrid': ([('css', "#settingsPanel .sp-density-section {" + N + "    display: grid;" + N, "#settingsPanel .sp-density-section {" + N)],
                   ['L-fprows-oneRowEach', 'L-fprows-labelsCol'], ['fprows']),
    'c-pright': ([('css', "    align-items: center;" + N + "    padding: 0 32px 0 0;" + N, "    align-items: center;" + N)], ['L-fprows-rightEdge'], ['fprows']),
    'c-ptoggles': ([('css', "#settingsPanel .sp-toggles { padding-right: 32px; }" + N, "")], ['L-fprows-rightEdge'], ['fprows']),
    'c-phint': ([('css', "#settingsPanel .sp-density-section > .sp-default-hint { grid-column: 2; grid-row: 2; margin: 0; }",
                  "#settingsPanel .sp-density-section > .sp-default-hint { margin: 0; }")], ['L-fprows-hintUnder'], ['fprows']),
    'c-phintempty': ([('css', "#settingsPanel .sp-default-hint:empty { display: none; }" + N, "")], ['L-fprows-emptyHintNoRoom'], ['fprows']),
    'c-pcolsgrid': ([('css', "#settingsPanel .sp-columns-section {" + N + "    display: grid;" + N, "#settingsPanel .sp-columns-section {" + N)],
                    ['L-fprows-oneRowEach'], ['fprows']),
    'c-pcontents': ([('css', "#settingsPanel .sp-columns-section > .sp-columns-head { display: contents; }" + N, "")], ['L-fprows-oneRowEach'], ['fprows']),
    'c-plblcol': ([('css', "#settingsPanel .sp-columns-head > .sp-section-label { grid-column: 1; grid-row: 2; align-self: center; margin: 0 0 6px; }" + N, "")],
                  ['L-fprows-oneRowEach'], ['fprows']),
    'c-psearch': ([('css', "#settingsPanel .sp-columns-section > .sp-column-search-row { grid-column: 2; grid-row: 2; align-self: center; }" + N, "")],
                  ['L-fprows-oneRowEach'], ['fprows']),
    'c-prowbtn': ([('css', "#settingsPanel .sp-column-search-row .sp-rowbtn { margin: 0; }" + N, "")], ['L-fprows-oneRowEach'], ['fprows']),
    'c-pnotes': ([('css', "#settingsPanel .sp-columns-section > .sp-freeze-hint { grid-row: 4; }" + N, "")], ['L-fprows-notesPlaced'], ['fprows']),
    'c-pcolw': ([('css', "#settingsPanel .sp-columns-section > .sp-colw-note { grid-row: 5; }" + N, "")], ['L-fprows-notesPlaced'], ['fprows']),
    'c-pdisabled': ([('css', "#settingsPanel .sp-columns-section > .sp-columns-disabled-msg { grid-row: 8; }" + N, "")], ['L-fprows-disabledUnder'], ['fprows']),   # (colsweep) row 8
    'c-pfreeze': ([('css', "#settingsPanel .sp-columns-head > .sp-freeze { grid-column: 2; grid-row: 3; justify-self: end; margin: 0 32px 6px 0; }" + N, "")],
                  ['L-fprows-freezeUnder'], ['fprows']),
    'c-pcalc': ([('css', "#settingsPanel .sp-columns-section > .pnb-calc-sec { grid-row: 10; }" + N, "")], ['L-fprows-listFills'], ['fprows']),   # (colsweep) row 10
    # (2026-12-05, colswarn) the editors' legends (c-padmin, c-poptsnote until then) became one warning sign on the quick-find
    # row: off its row, shown while hidden, or 3px low (without the row's bottom margin)
    'c-pwarn': ([('css', "    grid-column: 2; grid-row: 2; justify-self: end; align-self: center;" + N, "")], ['L-fprows-warnPlaced'], ['fprows']),
    'c-pwarnhid': ([('css', "#settingsPanel .sp-columns-section > .sp-viewer-warn[hidden] { display: none; }" + N, "")], ['L-fprows-warnPlaced'], ['fprows']),
    'c-pwarnmb': ([('css', "width: 26px; height: 26px; margin: 0 0 6px; padding: 0;", "width: 26px; height: 26px; margin: 0; padding: 0;")],
                  ['L-fprows-warnPlaced'], ['fprows']),
    'c-plistrow': ([('css', "    grid-template-rows: repeat(8, auto) minmax(0, 1fr) auto;" + N, "    grid-template-rows: repeat(10, auto);" + N)],   # (colsweep) 8 auto rows
                   ['L-fprows-listFills'], ['fprows']),
    # (2026-12-05, colsweep) the section's floor that counts its notes, and the list's containment under it
    'c-pfloor': ([('css', "#settingsPanel .sp-columns-section { min-height: auto; }" + N, "")], ['L-fprows-noSpill'], ['fprows']),
    'c-pcontain': ([('css', "#settingsPanel .sp-columns-section > .sp-column-container { contain: size; min-height: 140px; }" + N, "")],
                   ['L-fprows-noSpill'], ['fprows']),
    # --- (colopt f) the Save dialog's report-wide Deep Link default is gone
    'm-bsokey': ([('main', "            rowExpandDefault: isRowExpandActive," + N,
                   "            rowExpandDefault: isRowExpandActive," + N + "            resolverLinksDefault: resolverLinksEnabled," + N)],
                 ['L-frepdeep-savedNoKey'], ['frepdeep']),
    'm-savekey': ([('main', '        stateObject.rowExpandDefault = isRowExpandActive;\r\n', '        stateObject.rowExpandDefault = isRowExpandActive;\r\n        stateObject.resolverLinksDefault = true;\r\n')],
                  ['L-frepdeep-savedNoKey'], ['frepdeep']),   # (2026-12-26, faultfix2) the Save dialog's own boxes went with savechg (i-cellback and h-lastdeep too)
    'm-readdflt': ([('main', "                            // read since 2026-10-13: deep links are set per column.)" + N + "                            resolverLinksEnabled = loadResolverPref();" + N,
                     "                            // read since 2026-10-13: deep links are set per column.)" + N
                     + "                            resolverLinksEnabled = decodedState.resolverLinksDefault === false ? false : loadResolverPref();" + N)],
                   ['L-frepdeep-linkedDespite'], ['frepdeep']),
    'm-deepdflt': ([('main', "    function _pnbDeepDefault() { return true; }", "    function _pnbDeepDefault() { return false; }")], ['L-frepdeep-popDefaultOn'], ['frepdeep']),
    'm-urlpref': ([('main', "        if (_penumbraUrlOverrides.deeplink !== null) return _penumbraUrlOverrides.deeplink;" + N, "")], ['L-furldeep-urlOff'], ['furldeep']),
    'i-cellback': ([('index',
                     '                <div class="pnb-sc-lists" id="pnbSaveChgLists"></div>',
                     '                <div class="pnb-sc-lists" id="pnbSaveChgLists"></div>\n                <input type="checkbox" id="serverSaveResolver">')],
                   ['S-noSaveDeepCell'], []),
    # (2026-11-03) the heading lives in the Save dialog's topic (Help v2, 10-15), never in the tip store 'help' reads
    'h-lastdeep': ([('stopic', 'margin: 18px 0 10px;">The List</h4>', 'margin: 18px 0 10px;">The List</h4>\n        <h4>Defaults: Row Height, Deep Links, Page Size &amp; Sort</h4>')], ['S-helpNoDeepDefault'], []),
    # --- (colopt g) Filter its own row, "Click a table cell to filter by that value"
    'j-filterrow': ([('mod', "data-sec=\"filter\"><div class=\"pnb-colopt-lbl\">Filter</div>", "data-sec=\"links\"><div class=\"pnb-colopt-lbl\">Links</div>")],
                    ['L-fform-filterOwnRow', 'L-fform-formRows'], ['fform']),
    'j-filtertext': ([('mod', "> Click a table cell to filter by that value</label>", "> Click a value to filter the table</label>")], ['L-fform-filterOwnRow'], ['fform']),
    'm-badgewords': ([('main', "w: 'Click a table cell to filter by that value' + (cfo", "w: 'Click a value to filter' + (cfo")], ['L-fform-badgeWords'], ['fform']),
    'h-tipfilter': ([('help', "<li><strong>Filter</strong> - click a table cell to filter by that value.</li>", "<li><strong>Filter</strong> - click a value to filter.</li>")],
                    ['S-helpFilterRow'], []),
    # --- (2026-10-15, WCAG) the sort lanes' names + state; the hint links by keyboard
    'm-lanename': ([('main', "        var a11yName = label ? (label + ', ' + tip.charAt(0).toLowerCase() + tip.slice(1)) : tip;",
                     "        var a11yName = tip;")], ['L-fspa11y-sortNameVisible'], ['fspa11y']),
    'm-lanestate': ([('main', "                $h.attr('aria-label', a11yName + (owns ? (spSortDir === 1 ? ', sorted ascending' : ', sorted descending') : ', not sorted'));",
                      "                /* mutant: the name never follows the sort */")], ['L-fspa11y-sortStates', 'L-fspa11y-otherLanesNot'], ['fspa11y']),
    'm-hintkey': ([('main', "    $(document).on('keydown', '.sp-hint-link[role=\"button\"]', function (e) {",
                    "    $(document).on('keydown', '.sp-hint-link-mutant', function (e) {")],
                  ['L-fspa11y-themeEnter', 'L-fspa11y-themeFocusMoves', 'L-fspa11y-densityEnter', 'L-fspa11y-densityFocusMoves'], ['fspa11y']),
    'm-hintfocus': ([('main', "        refocus();" + N + "        setTimeout(refocus, 60);" + N + "        setTimeout(refocus, 400);",
                      "        /* mutant: focus left on the removed node */")],
                    ['L-fspa11y-themeFocusMoves', 'L-fspa11y-densityFocusMoves'], ['fspa11y']),
    'm-hintrole': ([('main', 'id="spDensityMakeGlobal" role="button" tabindex="0"', 'id="spDensityMakeGlobal"')],
                   ['L-fspa11y-densityHintBtn', 'L-fspa11y-densityEnter'], ['fspa11y']),
    # --- (2026-10-20, hl) highlight rules: the page (main.js)
    'm-hlpass': ([('main', "            if (hlRules.length > 0) runFormatPass(hlRules, true);" + N, "")],
                 ['L-fhl-cellsPainted', 'L-fhlseed-drawnAtBoot', 'L-ghl-groupedPainted'], ['fhl', 'fhlseed', 'ghl']),
    'm-hlorder': ([('main', "                for (var i = l.length - 1; i >= 0; i--) {   // bottom first: the top rule is drawn last and wins",
                    "                for (var i = 0; i < l.length; i++) {")], ['L-fhl-topWins', 'L-fhlseed-drawnAtBoot'], ['fhl', 'fhlseed']),
    'm-hlheat': ([('main', "            if (heatRules.length > 0) runHeatPass();" + N + "            if (hlRules.length > 0) runFormatPass(hlRules, true);",
                   "            if (hlRules.length > 0) runFormatPass(hlRules, true);" + N + "            if (heatRules.length > 0) runHeatPass();")],
                 ['L-fhlseed-overShade'], ['fhlseed']),
    'm-hlfirst': ([('main', "            if (cfRules.length > 0 || (hlRules.length > 0 && !heatOnly)) runFormatPass(cfRules, false);",
                    "            if (cfRules.length > 0) runFormatPass(cfRules, false);")], ['L-fhlseed-stopsMatching'], ['fhlseed']),
    'm-hlclear': ([('main', "        ['#resultsTable > tbody > tr', '#groupedResultsContainer tbody > tr'].forEach(function (sel) {" + N +
                    "            Array.prototype.forEach.call(document.querySelectorAll(sel), _pnbCfResetRow);" + N + "        });" + N, "")],
                  ['L-fhl-resetClears'], ['fhl']),
    'm-hlresetrow': ([('main', "        'background-image': '', 'background-repeat': '', 'font-family': '', 'font-size': '', 'text-transform': '', 'transform': '',", "        'background-image': '', 'background-repeat': '',")], ['L-fhl-cssClears'], ['fhl']),
    'm-hlreapply': ([('main', "            _pnbColOptWrite(col, { hl: hl.length ? hl : null });" + N + "            _pnbHlApplyNow();" + N + "            _pnbColOptChipRefresh(col);",
                      "            _pnbColOptWrite(col, { hl: hl.length ? hl : null });" + N + "            _pnbColOptChipRefresh(col);")], ['L-fhl-cellsPainted'], ['fhl']),
    'm-hlbadge': ([('main', "            if (hv.own.length || hv.report.length) bits.push({ t: 'RULE',", "            if (false) bits.push({ t: 'RULE',")],
                  ['L-fhl-badge', 'L-fhlseed-badges'], ['fhl', 'fhlseed']),
    'm-hlstore': ([('main', "            _pnbColOptWrite(col, { hl: hl.length ? hl : null });", "            void hl;")], ['L-fhl-typeValue'], ['fhl']),
    'm-hlget': ([('main', "            if (hl.length) out.hl = hl;", "            if (false) out.hl = hl;")], ['L-fhlseed-drawnAtBoot', 'L-fhlseed-rowRule'], ['fhlseed']),
    # through jQuery a highlight's var() came out as its light fallback (jQuery UI's color hooks)
    'm-hlnative': ([('main', "                                    if (applyOnly) _pnbCfSetCss(rowEl.cells[cellPos], safeCss);",
                     "                                    if (applyOnly) $(rowEl.cells[cellPos]).css(safeCss);")], ['L-fhlseed-darkTint'], ['fhlseed']),
    # (2026-11-03) re-anchored: hl phase 4 (9de1738, 10-20) gave a journal column the card too
    'm-hlpopcfg': ([('main', "            highlight: (isData || _pnbHlIsJournal(col)) && window.PenumbraColFmt.hlColOk && window.PenumbraColFmt.hlColOk(col) ? _pnbHlPopCfg(col) : null,",
                     "            highlight: null,")], ['L-fhl-popHasHl', 'L-fform-formRows'], ['fhl', 'fform']),
    # --- (2026-10-20, hl) the rules' engine and editor (the module)
    'j-hlis': ([('mod', "            return c + (op === 'is' ? ' = ' : ' != ') + (plain ? '//' + v + '//' : '/^' + hlLit(v) + '$/');",
                 "            return c + (op === 'is' ? ' = ' : ' != ') + (plain ? v : '/^' + hlLit(v) + '$/');")], ['L-fhlunit-whenForms', 'L-fhl-textIs'], ['fhlunit', 'fhl']),
    'j-hlbetween': ([('mod', "            if (bn && kf(bn.col) !== 'date') return bn;", "            if (bn && kf(bn.col) === 'date') return bn;")],
                    ['L-fhlunit-whenRound', 'L-fhl-reopen'], ['fhlunit', 'fhl']),
    'j-hlprops': ([('mod', "            if (HL_PROPS.indexOf(p) === -1) { dropped.push(p); return; }", "            if (false) { dropped.push(p); return; }")],
                  ['L-fhlunit-cssGate', 'L-fhl-advCss'], ['fhlunit', 'fhl']),
    'j-hlbad': ([('mod', "            if (!v || v.length > 120 || HL_BAD_VALUE.test(v) || !parensOk(v)) { bad.push(p); return; }", "            if (!v) { bad.push(p); return; }")],
                ['L-fhlunit-cssGate', 'L-fhl-cssRefused'], ['fhlunit', 'fhl']),
    'j-hlcommit': ([('mod', "            if (ok) hlCommit();", "            if (false) hlCommit();")], ['L-fhl-typeValue'], ['fhl']),
    'j-hltop': ([('mod', "                hs.rules.unshift(rule);   // a new rule goes on top: it wins where it overlaps the others", "                hs.rules.push(rule);")],
                ['L-fhl-topWins'], ['fhl']),
    'j-hlroving': ([('mod', "                    b.tabIndex = on ? 0 : -1;", "                    b.tabIndex = 0;")], ['L-fhl-swatchKeys'], ['fhl']),
    'j-hltab': ([('mod', "                return !n.disabled && n.offsetParent !== null && n.tabIndex >= 0 && !(n.type === 'radio'",
                  "                return !n.disabled && n.offsetParent !== null && !(n.type === 'radio'")], ['L-fhl-tabStops'], ['fhl']),
    'j-hlcustom': ([('mod', "            if (p === 'color') { r.tx = hlColorOf(v, 'text') || '*'; if (r.tx === '*') r.other++; }",
                     "            if (p === 'color') { r.tx = hlColorOf(v, 'text'); if (!r.tx) r.other++; }")], ['L-fhlunit-cssPicks', 'L-fhl-advCss'], ['fhlunit', 'fhl']),
    'j-hlprompt': ([('mod', "                wBad = !!(String(eq('[data-co=\"hl-v\"]').value).trim() || String(eq('[data-co=\"hl-v2\"]').value).trim());",
                     "                wBad = true;")], ['L-fhl-addOpens'], ['fhl']),
    'c-hldark': ([('css', "body.is-dark { --pnb-hl-red: #5c2523; --pnb-hl-amber: #4d3f12; --pnb-hl-green: #1f4429; --pnb-hl-blue: #1e3a61; --pnb-hl-grey: #3c3c3c; }" + N, "")],
                 ['L-fhlseed-darkTint'], ['fhlseed']),
    'h-hltip': ([('help', "<li><strong>Highlight</strong> - color the cells, whole rows or the column's header on a condition.</li>", "")], ['S-helpHl'], []),
    't-hltopic': ([('topic', '<h4 id="us-highlight"', '<h4 id="us-highlights"')], ['S-helpHl'], []),
    # ---- (2026-10-20 b, phase 2) the report's formats and rules
    # main.js: the report's layer read at boot; a column's format in effect; Automatic over the
    # report's; the rules a viewer sees (Off for me, a copy standing for its rule, the order:
    # the report's, then the viewer's own over them); who may change one
    # (the state loader's own call stands in for it at boot: what this one alone does is the ad-hoc run's reset)
    'm-repload': ([('main', '_pnbReportColOptsFrom(_pnbSettingsState);', '')], ['L-hrview-adhocDrops'], ['hrview']),
    'm-fmtin': ([('main', 'return o.fmt || reportColumnFormats[col] || _pnbCalcDateFmt(col);', 'return o.fmt || _pnbCalcDateFmt(col);')], ['L-hrep-repFmt'], ['hrep']),
    'm-fmtnone': ([('main', "if (o.fmt === 'none') return '';", "if (o.fmt === 'none') return reportColumnFormats[col] || '';")], ['L-hrep-autoOverRep'], ['hrep']),
    'm-setfmt': ([('main', "_pnbColOptWrite(col, { fmt: _fv === _rf ? null : (_fv || (_rf ? 'none' : null)) });", '_pnbColOptWrite(col, { fmt: _fv || null });')],
                 ['L-hrep-autoOverRep'], ['hrep']),
    'm-hloff': ([('main', '(off.indexOf(r.id) !== -1 ? offList : on).push(r);', 'on.push(r);')], ['L-hrep-offForMe', 'L-hrep-offBadge', 'L-hrview-viewOff'], ['hrep', 'hrview']),
    'm-hlcopy': ([('main', 'if (mine.indexOf(r.id) !== -1) return;   // the viewer\'s copy stands for it', '')], ['L-hrep-editCopy'], ['hrep']),
    'm-hlorder2': ([('main', '[1, 2].forEach(function (part) {', '[2, 1].forEach(function (part) {')], ['L-hrview-viewOwnOnTop'], ['hrview']),
    'm-canedit': ([('main', 'try { return !!(currentLoadedStateName && penumbra_vars && penumbra_vars.canEditReport); } catch (e) { return false; }',
                    'try { return true; } catch (e) { return false; }')], ['L-hrview-viewNoEdit'], ['hrview']),
    'm-repbadge': ([('main', "else if (rf) bits.push({ t: F.badge(rf), own: false,", "else if (rf) bits.push({ t: F.badge(rf), own: true,")],
                   ['L-hrep-repBadges', 'L-hrsave-afterBadges'], ['hrep', 'hrsave']),
    'm-norule': ([('main', "else if (hv.off.length) bits.push({ t: 'NO RULE', own: true, w: _pnbHlWords(name, hv) });", '')], ['L-hrep-offBadge'], ['hrep']),
    'm-resetoff': ([('main',
                     '_pnbColOptWrite(col, { fmt: null, filter: null, split: null, deep: null, hl: null, hlOff: null, so: null });',
                     '_pnbColOptWrite(col, { fmt: null, filter: null, split: null, deep: null, hl: null, so: null });')],   # (re-aimed 2026-11-02, cfsplit)
                   ['L-hrep-resetBack', 'L-hrep-changeBack', 'L-hrep-copyDelete'], ['hrep']),
    'm-viewlink': ([('main', 'if (Object.keys(_colOpts.highlights).length) state.columnHighlights = _colOpts.highlights;', '')], ['L-hrep-viewLink'], ['hrep']),
    # main.js: the Save dialog's list, what a save takes into the report, after it
    'm-savelist': ([('main', "try { penumbraHlRenderSaveList(); } catch (e) { console.warn('highlight save list:', e); }", '')], ['L-hrsave-listItems'], ['hrsave']),
    'm-strip': ([('main', '        _pnbHlStripFromState(stateObject);' + N, '')], ['L-hrsave-savedState', 'L-hrep-noListKeeps'], ['hrep', 'hrsave']),
    # (hlx, 2026-11-16) a TICKED off line takes the report's rule out (re-anchored from the !ticked line before it): no line takes it out
    'm-stripoff': ([('main', "if (listed && !copy && off.indexOf(r.id) !== -1 && ticked['off|' + c + '|' + r.id]) return;", '')], ['L-hrsave-savedState'], ['hrsave']),
    # (hlx) the tick not read: an unticked off line takes the rule out too
    'm-stripuntick': ([('main', "if (listed && !copy && off.indexOf(r.id) !== -1 && ticked['off|' + c + '|' + r.id]) return;",
                        "if (listed && !copy && off.indexOf(r.id) !== -1) return;")], ['L-hrsave-untickKeeps'], ['hrsave']),
    # (hlx) the code before it: an unticked line took the rule out, a ticked one kept it. Only untickKeeps sees it: its
    # save (nothing ticked) takes r2 out there and _pnbHlSavedToReport drops the saver's off, so the main save has no off line
    'm-stripold': ([('main', "if (listed && !copy && off.indexOf(r.id) !== -1 && ticked['off|' + c + '|' + r.id]) return;",
                     "if (listed && !copy && off.indexOf(r.id) !== -1 && !ticked['off|' + c + '|' + r.id]) return;")], ['L-hrsave-untickKeeps'], ['hrsave']),
    # (hlx) the off line's label as it read before
    'm-offlabel': ([('main', "' (the report\\'s rule, removed by you)' });", "' (the report\\'s rule, off for you)' });")], ['L-hrsave-listItems'], ['hrsave']),
    'm-stripnew': ([('main', "if (ticked['hl|' + c + '|' + r.id] && !rep.some(function (x) { return x.id === r.id; })) out.push(r);",
                     'if (!rep.some(function (x) { return x.id === r.id; })) out.push(r);')], ['L-hrsave-savedState'], ['hrsave']),
    'm-saved': ([('main', "try { _pnbHlSavedToReport(stateObject, response.new_id || shortId); } catch (e) { console.warn('highlight save:', e); }", '')],
                ['L-hrsave-afterOwn', 'L-hrsave-afterBadges'], ['hrsave']),
    'm-rawkeep': ([('main', '            if (Object.keys(raw.highlights).length) state.columnHighlights = raw.highlights;' + N, '')], ['L-hrnomod-saveKeeps'], ['hrnomod']),
    'm-rawlink': ([('main', 'if (!_pnbColOptOn()) return _pnbColOptsRawCopy();', 'if (!_pnbColOptOn()) return { formats: fm, highlights: hm };')], ['L-hrnomod-linkKeeps'], ['hrnomod']),
    'm-savedsame': ([('main', "        if (same) {" + N + "            _pnbColOptsCols()", "        if (true) {" + N + "            _pnbColOptsCols()")], ['L-hrsave-copyKeepsOwn'], ['hrsave']),
    # the module: Off for me, opening a report rule, unchanged = the report's (and changed back),
    # the report's format named, Reset's controls, the report's rows, a copy's tag and place
    # (hlx, 2026-11-16) re-anchored to the x's click: the old box's change listener is still in the module, but nothing fires it
    'j-repoff': ([('mod', "if (k === 'hl-roff') hs.off.push(rr.id);", '')], ['L-hrep-offForMe', 'L-hrview-viewOff'], ['hrep', 'hrview']),
    # (hlx) a removed rule drawn with its x still (no way back); tagged "report" still; the focus left behind on the button removed
    'j-rback': ([('mod', "(off ? '<button type=\"button\" class=\"pnb-hl-del pnb-hl-back\" data-co=\"hl-rback\"",
                  "(false ? '<button type=\"button\" class=\"pnb-hl-del pnb-hl-back\" data-co=\"hl-rback\"")],
                ['L-hrep-offForMe', 'L-hrep-offBack', 'L-hrview-viewOff'], ['hrep', 'hrview']),
    'j-rtag': ([('mod', "'<span class=\"pnb-hl-tag\">' + (off ? 'removed' : 'report') + '</span>' +", "'<span class=\"pnb-hl-tag\">report</span>' +")], ['L-hrep-offForMe'], ['hrep']),
    'j-rfocus': ([('mod', "if (rb) { try { rb.focus({ preventScroll: true }); } catch (x) { } }", '')], ['L-hrep-offForMe', 'L-hrep-offBack'], ['hrep']),
    'j-redit': ([('mod', "if (k === 'hl-redit') { e.preventDefault(); if (hl.canEdit) hlOpen(-1, +t.getAttribute('data-r')); return; }",
                  "if (k === 'hl-redit') { e.preventDefault(); if (hl.canEdit) hlOpen(-1); return; }")], ['L-hrep-openNoCopy', 'L-hrep-editCopy'], ['hrep']),
    'j-canon': ([('mod', 'base: repR ? hlCanon(repR) : null };', 'base: repR ? JSON.stringify(hlCopy(repR)) : null };')], ['L-hrep-openCanon'], ['hrep']),
    'j-changeback': ([('mod', 'if (cur) {\n                    hs.rules.splice(ed.i, 1);', 'if (false) {\n                    hs.rules.splice(ed.i, 1);')], ['L-hrep-changeBack'], ['hrep']),
    'j-fmthint': ([('mod', 'if (fh) fh.textContent = (fd && st.fmt !== fd) ?', 'if (fh) fh.textContent = (false && st.fmt !== fd) ?')],
                  ['L-hrep-autoOverRep', 'L-hrview-viewFmtOwn'], ['hrep', 'hrview']),
    'j-resetui': ([('mod', '                fmtToUi(fd);\n                syncFormatUi();', '                syncFormatUi();')], ['L-hrep-resetBack'], ['hrep']),
    'j-replist': ([('mod', 'hs.report.forEach(function (r, ri) {', '[].forEach(function (r, ri) {')], ['L-hrep-popRepRow', 'L-hrview-viewNoEdit'], ['hrep', 'hrview']),
    'j-copytag': ([('mod', "(copy ? '<span class=\"pnb-hl-tag\">changed</span>' : '') +", "'' +")], ['L-hrep-editCopy'], ['hrep']),
    'j-copyhide': ([('mod', 'if (hs.rules.some(function (x) { return x.id === r.id; })) return;', '')], ['L-hrep-editCopy'], ['hrep']),
    'c-offdim': ([('css', '.pnb-hl-item.is-off .pnb-hl-text { opacity: .55; text-decoration: line-through; }', '.pnb-hl-item.is-off .pnb-hl-text { }')], ['L-hrep-offForMe'], ['hrep']),
    # the scheduled email (schedule_runner.php, penumbra_calc.php): drawn in the body only, its
    # cells and totals formatted, the rules' order, a dark table's tints, the CSS gate, the
    # footer's number text, nothing left over between reports
    's-hlmerge': ([('sr', "if ($hlEmail && !empty($GLOBALS['penumbra_highlight_rules'])) {", 'if (false) {')],
                  ['P-hl-emailPaints', 'P-hl-darkFill', 'P-hl-groupedEmail'], ['hrep']),
    's-hlpdf': ([('sr', "$hlEmail = $isEmail && $viewMode !== 'pivot';", "$hlEmail = $viewMode !== 'pivot';")], ['P-hl-pdfPlain'], ['hrep']),
    's-cellfmt': ([('sr', '\n                    $cellValue = isset($rwMap[$colUpper]) ? $rwMap[$colUpper] : ($hlEmail ? penumbra_email_cell_format($colUpper, $cell) : $cell);',
                    '\n                    $cellValue = isset($rwMap[$colUpper]) ? $rwMap[$colUpper] : $cell;')], ['P-hl-emailFmt'], ['hrep']),
    's-gcellfmt': ([('sr', '\n                        $cellValue = isset($rwMap[$colUpper]) ? $rwMap[$colUpper] : ($hlEmail ? penumbra_email_cell_format($colUpper, $cell) : $cell);',
                     '\n                        $cellValue = isset($rwMap[$colUpper]) ? $rwMap[$colUpper] : $cell;')], ['P-hl-groupedEmail'], ['hrep']),
    's-order': ([('sr', 'foreach (array_reverse($rules) as $rr) $out[] = $rr;', 'foreach ($rules as $rr) $out[] = $rr;')], ['P-hl-stateRules'], ['hrep']),
    's-dark': ([('sr', "if (!is_string($themeName) || empty($themes[$themeName]['isDark'])) return $rules;", 'return $rules;')], ['P-hl-darkFill'], ['hrep']),
    's-parens': ([('sr', '        if ($depth !== 0) continue;' + N + "        $keep[$p] = $p . ': ' . str_replace(\"'\", '\"', $v);",
                   "        $keep[$p] = $p . ': ' . str_replace(\"'\", '\"', $v);")], ['P-hl-cssParity'], ['hrep']),
    's-quote': ([('sr', "$keep[$p] = $p . ': ' . str_replace(\"'\", '\"', $v);", "$keep[$p] = $p . ': ' . $v;")], ['P-hl-stateRules', 'P-hl-cssParity'], ['hrep']),
    's-foot': ([('sr', 'renderTotalRow($data, $headers, $totalRowStyle, null, penumbra_email_footer_formats($hlEmail));', 'renderTotalRow($data, $headers, $totalRowStyle);')],
               ['P-hl-emailFooter'], ['hrep']),
    # (no s-numtext: number_format($v, 12) prints what sprintf('%.12F') does on PHP 8.2, near-ties included - an equivalent mutant)
    's-leak': ([('sr', "    $GLOBALS['penumbra_highlight_rules'] = penumbra_state_highlight_rules($state);",
                 "    if (!empty($state['columnHighlights'])) $GLOBALS['penumbra_highlight_rules'] = penumbra_state_highlight_rules($state);")], ['P-hl-noLeak'], ['hrep']),
    'c-round': ([('cphp', "$up = ord($f[$dp]) >= ord('5');", "$up = ord($f[$dp]) > ord('5');")], ['P-hl-fmtParity'], ['hrep']),
    # ---- (2026-10-20 c, phase 3) a pivot value's Highlight rules
    # main.js: the builder's settings and its rows, the cog, the renderer (body, summary rows and
    # their fill class, the order, the context), the count
    'm-pvhlbuild': ([('main', '                    aggHighlight: getAggregationHighlights(),' + N + '                    rowLayout: rowLayout,', '                    rowLayout: rowLayout,')],
                    ['L-pvhl-generated', 'L-pvhl-stateCarries'], ['pvhl']),
    'm-pvhlrepop': ([('main', "var hlr = (settings.aggHighlight && settings.aggHighlight[i]) ? settings.aggHighlight[i] : null;", 'var hlr = null;')],
                    ['L-pvhl-reedit'], ['pvhl']),
    'm-pvhlattr': ([('main', "        if (_hlInit.length) $tr.attr('data-agg-hl', JSON.stringify(_hlInit));" + N, '')], ['L-pvhl-reedit', 'L-pvhlnomod-offRoundTrip'], ['pvhl', 'pvhlnomod']),
    'm-pvhlpop': ([('main', 'highlight: window.PenumbraColFmt.hlColOk ? _pnbPvHlPopCfg($tr) : null,', 'highlight: null,')], ['L-pvhl-popHasHl'], ['pvhl']),
    'm-pvhlbody': ([('main', "if (_pvHl && _pvHl[idx] && displayValue !== '' && displayValue !== null && displayValue !== undefined && val !== 'N/A') cellStyle += _pnbPvHlStyle(_pvHl[idx], cellContext, allFieldNames);", '')], ['L-pvhlseed-seedBody', 'L-pvhl-generated', 'L-pvhl-reedit', 'L-pvhl-fieldRule', 'L-pvhlseed-seedTopWins', 'L-pvhlseed-seedGrand',
                                                                                                                                                                                                                                   'L-pvhlseed-seedField', 'L-pvhlseed-seedOther', 'L-pvhlseed-seedDark'], ['pvhl', 'pvhlseed']),   # (2026-12-26, faultfix2) a cell with nothing in it takes no style (m-pvhlsum too)
    'm-pvhlsum': ([('main',
                    "if (_pvHl && _pvHl[idx] && v !== 'N/A' && v !== null && v !== undefined && v !== '' && v !== Infinity && v !== -Infinity) { _sHl = _pnbPvHlStyle(_pvHl[idx], _sCtx, _summaryFieldNames); _sCellStyle += _sHl; }",
                    '')], ['L-pvhlseed-seedSummary'], ['pvhlseed']),
    'm-pvhlsumcls': ([('main', "((_sHeat + _sHl).indexOf('background-color') !== -1 ? ' class=\"pnb-heat-fill\"' : '')", "(_sHeat.indexOf('background-color') !== -1 ? ' class=\"pnb-heat-fill\"' : '')")],
                     ['L-pvhlseed-seedSummary'], ['pvhlseed']),
    'm-pvhlorder': ([('main', '            for (var k = rs.length - 1; k >= 0; k--) {' + N + '                var r = rs[k], pc = null;', '            for (var k = 0; k < rs.length; k++) {' + N + '                var r = rs[k], pc = null;')],
                    ['L-pvhlseed-seedTopWins'], ['pvhlseed']),
    'm-pvhlhas': ([('main', 'const hasRules = conditionalFormattingRules.length > 0 || !!_pvHl;', 'const hasRules = conditionalFormattingRules.length > 0;')], ['L-pvhlseed-seedBody'], ['pvhlseed']),
    'm-pvhlcount': ([('main', 'count: same ? function (w) { return _pnbPvHlCount(G, idx, w); } : null', 'count: null')], ['L-pvhl-editorCount'], ['pvhl']),
    'm-pvhlctx': ([('main', "(G.labelSrc[idx] || []).forEach(function (q) { var v = vals[q[1]]; ctx.set(q[0], String(typeof v === 'number' ? v : 0)); });", '')], ['L-pvhl-editorCount'], ['pvhl']),
    # the module: no Apply to, a count in cells
    'j-pvhlto': ([('mod', "(hl.pivot ? '' : '<div class=\"pnb-colopt-sec\" data-sec=\"hl-to\"", "(false ? '' : '<div class=\"pnb-colopt-sec\" data-sec=\"hl-to\"")], ['L-pvhl-editorPivot'], ['pvhl']),
    'j-pvhlunit': ([('mod', "var cu = (c && c.unit === 'cells') ? ['cell', 'cells'] : ['row', 'rows'];", "var cu = ['row', 'rows'];")], ['L-pvhl-editorCount'], ['pvhl']),
    # the scheduled email's pivot (schedule_runner.php)
    's-pvhlemail': ([('sr', '$pvHl = $isEmail ? penumbra_pv_hl_rules(', '$pvHl = true ? penumbra_pv_hl_rules(')], ['P-H-pvhlPdf'], ['pvhlseed']),
    's-pvhlcell': ([('sr', '                    $cellStyle .= penumbra_pv_hl_style($pvHl[$idx], $_hctx);' + N, '')], ['P-H-pvhlEmail'], ['pvhlseed']),
    's-pvhlorder': ([('sr', 'foreach (penumbra_hl_theme_fills(array_reverse($rules), $themeName) as $r) {', 'foreach (penumbra_hl_theme_fills($rules, $themeName) as $r) {')], ['P-H-pvhlEmail'], ['pvhlseed']),
    's-pvhlsrc': ([('sr', "foreach ($pvHlSrc[$idx] as $_hlu => $_hsi) $_hctx[$_hlu] = (isset($values[$_hsi]) && is_numeric($values[$_hsi])) ? $values[$_hsi] : 0;", '')],
                  ['P-H-pvhlEmail'], ['pvhlseed']),
    # the help
    't-pvhltip': ([('ptip', 'its <strong>Highlight</strong> rules', 'its highlight rules')], ['S-helpPvHl'], []),
    't-pvhltopic': ([('ptopic', 'never the Grand Total row or column', 'not the Grand Total row or column')], ['S-helpPvHl'], []),
    # the help
    't-lsc': ([('stopic', '<h4 id="lsc-colopts"', '<h4 id="lsc-colopt"')], ['S-helpHl2'], []),
    't-hidden': ([('topic', 'reads only the columns it shows', 'reads the columns it shows')], ['S-helpHl2'], []),
    # (hlx, 2026-11-16) Your Settings' line and the Save topic's row as they read before it
    't-xline': ([('topic', 'Its &times; removes one for you (marked <em>removed</em>; &#8634; brings it back); saving the report then takes it out for everyone.',
                  'Tick <em>Off for me</em> to hide one for yourself;')], ['S-helpHl2'], []),
    't-xrow': ([('stopic', 'Stays in the report, still removed for you. Ticked, it is taken out of the report.',
                 'Taken out of the report. Ticked, it stays in the report and off for you.')], ['S-helpHl2'], []),
}
# (2026-11-02, cfsplit) a list column's Split by ;: the value read, its cells, the click, the cut, Enter, the mark, the badge,
# Reset, the report's Click-to-Filter; the popover's box, its greying, its pick; the help, the stylesheet
MUTANTS.update({
    'sp-get': ([('main', "        if (typeof o.split === 'string' && (o.split === 'none' || groupDelimDef(o.split))) out.split = o.split;   // (cfsplit) the list's separator id" + N, "")],
               ['L-fsplit-classOn', 'L-fsplit-clickItem'], ['fsplit']),
    'sp-store': ([('main', "            _pnbColOptWrite(col, { split: _sp === _rs ? null : (_sp || 'none') });", "            return;")],
                 ['L-fsplit-stored', 'L-fsplit-classOn'], ['fsplit']),
    'sp-render': ([('main', "off: cf.off, split: cf.split };", "off: cf.off, split: '' };")], ['L-fsplit-classOn', 'L-gsplit-groupedClass'], ['fsplit', 'gsplit']),
    'sp-class': ([('main', "        if (ro && ro.split) td.classList.add('pnb-cflt-split');", "        if (false) td.classList.add('pnb-cflt-split');")], ['L-fsplit-classOn', 'L-gsplit-groupedClass'], ['fsplit', 'gsplit']),
    'sp-click': ([('main', "        const split = _pnbCfltSplitOf(td);", "        const split = null;")], ['L-fsplit-clickItem', 'L-fsplit-sepInert', 'L-gsplit-groupedClick'], ['fsplit', 'gsplit']),
    'sp-hit': ([('main', "                if (x >= bs[b].left - 1 && x <= bs[b].right + 1 && y >= bs[b].top - 1 && y <= bs[b].bottom + 1) return its[i].v;", "                if (true) return its[i].v;")],
               ['L-fsplit-clickItem', 'L-fsplit-sepInert', 'L-fsplit-hoverMarks'], ['fsplit']),
    'sp-one': ([('main', "        if (its.n === 1) return its[0].v;" + N, "")], ['L-fsplit-oneAnywhere', 'L-fsplit-dupOne'], ['fsplit']),
    'sp-distinct': ([('main', "                if (!seen[v]) { seen[v] = true; out.n++; }", "                out.n++;")], ['L-fsplit-dupOne'], ['fsplit']),
    'sp-trim': ([('main', "            while (a < b && _PNB_CFLT_WS.test(t.charAt(a))) a++;" + N, "")], ['L-fsplit-hoverMarks'], ['fsplit']),
    'sp-enter': ([('main', "        const split = _pnbCfltSplitOf(this);", "        const split = null;")], ['L-fsplit-enterOne', 'L-fsplit-enterManyInert'], ['fsplit']),
    'sp-entermany': ([('main', "            if (its.n === 1) {", "            if (its.n >= 1) {")], ['L-fsplit-enterManyInert'], ['fsplit']),
    'sp-mark': ([('main', "        if (v !== h.v) { h.v = v; _pnbCfltMark(this, v, h.its); }", "        if (v !== h.v) { h.v = v; }")], ['L-fsplit-hoverMarks'], ['fsplit']),
    'sp-remark': ([('main', "            _pnbCfltHov.td = null;   // (the rows move under the filter: the pointer's next move marks afresh)" + N, "")], ['L-fsplit-reMark'], ['fsplit']),
    'sp-leave': ([('main', "        h.td = null; h.sp = null; h.its = null; h.v = null;" + N + "        _pnbCfltMark(null);", "        h.td = null; h.sp = null; h.its = null; h.v = null;")],
                 ['L-fsplit-hoverMarks'], ['fsplit']),
    'sp-cond': ([('main', "        _applyLinkSearch(q);" + N + "        return true;", "        _applyLinkSearch(col + ' = //' + value + '//');" + N + "        return true;")],
                ['L-fsplit-clickItem', 'L-fsplit-rowsListing'], ['fsplit']),
    'sp-forced': ([('main', "        if (!_pnbCfltCell(td)) return null;", "        if (!td.classList.contains('pnb-cflt')) return null;")],
                  ['L-fsplit-forcedSplit'], ['fsplit']),
    'sp-gate': ([('main', "        if (!_pnbCfltCell(td)) return null;" + N, "")], ['L-fsplit-waitsForFilter'], ['fsplit']),
    'cf-look': ([('main', "return { filter: on && !all, off: !on && all,", "return { filter: on, off: !on && all,")], ['L-cfall-plainLook', 'L-cfcol-allPlain'], ['cfall', 'cfcol']),
    'cf-off': ([('main', "return { filter: on && !all, off: !on && all,", "return { filter: on && !all, off: false,")], ['L-cfall-oneOff', 'L-cfall-offInert'], ['cfall']),
    'cf-save': ([('main', "        _pnbCfSaveInto(state, ticked);   // (cfall)" + N, "")], ['L-cfall-untickedKeeps'], ['cfall']),
    'cf-own': ([('main', "            if (same) _pnbCfSavedOwn();" + N, "")], ['L-cfall-ownGone'], ['cfall']),
    # (2026-12-30) calcren: the run / the click map / the sort order / the save / the settled name; firstsave: each half
    'rn-run': ([('main', "_pnbSettingsState = _pnbCalcRenState(decodedState || _pnbRerunReportState() || _pnbEditedReportState());", "_pnbSettingsState = (decodedState || _pnbRerunReportState() || _pnbEditedReportState());")], ['L-rnrep-renamed'], ['rnrep']),
    'rn-rule': ([('main', "_pnbRenRules(from[ok], _pnbRenFor(x, '', _pnbRenNames())) :", 'from[ok] :')], ['L-rnrep-renamed'], ['rnrep']),
    'rn-old': ([('main', "        _pnbCalcRenOld.forEach(old);" + N, "")], ['L-rnrep-twice'], ['rnrep']),
    'rn-taken': ([('main', "if (nk !== undefined && !taken) return;", "if (nk !== undefined) return;")], ['L-rnuse-reused', 'L-rnuse-reusedOn'], ['rnuse']),
    'rn-kept': ([('main', "            if (kept) _PNB_REN_KEYS", "            if (false) _PNB_REN_KEYS")], ['L-rnuseoff-reusedOff'], ['rnuseoff']),
    'fs-again': ([('main', "if (!currentLoadedStateName && _pnbSaveBase && new URLSearchParams(", "if (false && new URLSearchParams(")], ['L-fnew-leaves'], ['fnew']),
    'fs-opened': ([('main', "if (!currentLoadedStateName || !(_pnbScBaseNow && _pnbScBaseNow.id && _pnbScBaseNow.id !== String(response.new_id || shortId))) { try { _csSavedToReport(", "if (!(_pnbScBaseNow && _pnbScBaseNow.id && _pnbScBaseNow.id !== String(response.new_id || shortId))) { try { _csSavedToReport(")], ['L-fnew-reportsNow'], ['fnew']),
    'rn-half': ([('main', "{ x.was = x.hold || x.was; x.mine = 'PNBRENOWN'; return true; }", 'return true;')], ['L-rnusehalf-halfKept', 'L-rnusehalf-halfLater'], ['rnusehalf']),
    'ro-take': ([('main', '_pnbCalcRenTake(gone[0]);', '')], ['L-rnothback-first', 'L-rnothgone-first'], ['rnothback', 'rnothgone']),
    'ro-put': ([('main', '_pnbCalcRenPut(v.gone[0]);', '')], ['L-rnothback-then'], ['rnothback']),
    'ro-deps': ([('main', '_pnbCalcRenTake(gone[0]);', 'gone.forEach(_pnbCalcRenTake);')], ['L-rnothdep-first', 'L-rnothdep-then'], ['rnothdep']),
    'ro-went': ([('main', '} else if (was) w = ', '} else w = !was ? _pnbRenText(w, p.o, p.n) : ')], ['L-rnothuse-first'], ['rnothuse']),
    'ro-gave': ([('main', '_pnbCalcRen.concat(_pnbCalcRenOff).some(function (y) { return y.o === x.n; })', '_pnbCalcRen.some(function (y) { return y.o === x.n; })')], ['L-rnothgave-first', 'L-rnothgave-then'], ['rnothgave']),
    'ro-stay': ([('main', 'if (p.n === C || (p.x.kept && !own)) return w;', 'if (p.n === C) return w;')], ['L-rnothstay-first'], ['rnothstay']),
    # (fxkeep) the rewriting as it was: the report's formula, the viewer's own
    'rf-report': ([('main', "_pnbRenRules(from[ok], _pnbRenFor(x, '', _pnbRenNames())) : from[ok];", "_pnbRenRules(from[ok], _pnbRenFor(x, '', _pnbRenNames())) : k === 'columnSummaryFormulas' ? String(from[ok]).replace(new RegExp('\\\\b' + x.o + '\\\\b', 'gi'), x.n) : from[ok];")], ['L-rnfx-report', 'L-rnfx-saved'], ['rnfx']),
    'rf-own': ([('main', "mv(userColumnWidths); mv(userColumnSummaries); mv(userColumnSummaryFormulas);", "mv(userColumnWidths); mv(userColumnSummaries); mv(userColumnSummaryFormulas); if (userColumnSummaryFormulas[NU]) userColumnSummaryFormulas[NU] = userColumnSummaryFormulas[NU].replace(new RegExp(O, 'gi'), NU);")], ['L-rnfx-own'], ['rnfx']),
    'ro-both': ([('main', "return own && own.b === w && p.n === p.x.o ? own.a : _pnbRenText(w, p.n, 'PNBREN0X') !== w ? w : ", 'return ')], ['L-rnothboth-first'], ['rnothboth']),
    'ro-pair': ([('main', "w = w === (on ? was.a : was.b) ? (on ? was.b : was.a) : _pnbRenText(w, p.n, 'PNBREN0X') !== w ? w : _pnbRenText(w, p.o, p.n);", 'w = _pnbRenText(w, p.o, p.n);')], ['L-rnothpair-then'], ['rnothpair']),
    'ro-last': ([('main', '        _pnbCalcRenOff = _pnbCalcRenOff.filter(function (x) { return x.n !== C; });   // an', '        // an')], ['L-rnothtwo-then'], ['rnothtwo']),
    'ro-off': ([('main', 'return y.n === x.o && !y.kept && _pnbRenHas(state || {}, y.n); }); });', 'return y.n === x.o; }); });')], ['L-rnothundo-then'], ['rnothundo']),
    'ro-mine': ([('main', 'if (x.kept && _pnbRenHas(state || {}, x.n)) _pnbRenOwnRules(', 'if (false) _pnbRenOwnRules(')], ['L-rnothmine-then'], ['rnothmine']),
    'rn-copy': ([('main', "            _csReportRaw = orders;" + N, ""), ('main', "        if (orders) _csReportFrom({ customSortOrders: orders });" + N, "")], ['L-rnusecopy-copyOrders', 'L-rncopy-second'], ['rnusecopy', 'rncopy']),
    'rn-none': ([('main', "(m && typeof m === 'object' && !Array.isArray(m)) ? m : {} }).customSortOrders);", "(m && typeof m === 'object' && !Array.isArray(m)) ? m : null }).customSortOrders);"), ('main', "if (!m && _pnbCalcRen.some(", "if (false && _pnbCalcRen.some(")], ['L-rndrop-held', 'L-rndrop-later'], ['rndrop']),
    'rn-own': ([('main', '            _pnbRenOwnRules([{ o: O, n: NU, x: ', '            if (false) _pnbRenOwnRules([{ o: O, n: NU, x: ')], ['L-rnrep-ownRule'], ['rnrep']),
    'ro-other': ([('main', 'l.some(function (p) { return p.o === c.toUpperCase(); })) return;', '!/^DUO$/.test(c)) return;')], ['L-rnoth-renamed'], ['rnoth']),
    'ro-state': ([('main', "if (k === 'columnHighlights' && names.length) {", "if (false) {")], ['L-rnoth-renamed', 'L-rnothsw-swapped'], ['rnoth', 'rnothsw']),
    'ro-back': ([('main', '        if (names.length && state.columnHighlights) Object', '        if (false) Object')], ['L-rnoth-leftOut', 'L-rnothkp-part'], ['rnoth', 'rnothkp']),
    'ro-letters': ([('main', 'return Object.assign({}, r, { w: says[i].w });', 'break;')], ['L-rnoth-leftOut', 'L-rnothrm-first'], ['rnoth', 'rnothrm']),
    'ro-apart': ([('main', '&& !x.apart) { x.apart = true; x.as = x.n; }', '&& !x.apart) { }')], ['L-rnothsw-part'], ['rnothsw']),
    'ro-wrong': ([('main', 'return left.indexOf(p.x) === -1 || _pnbCalcRen.some(function (y) { return y.n === p.o && left.indexOf(y) === -1; }); };', 'return left.indexOf(p.x) === -1; };')], ['L-rnothsw-part'], ['rnothsw']),
    'ro-kept': ([('main', 'if (x && x.kept) { state.col', 'if (false) { state.col'), ('main', 'if (p.n === C || (p.x.kept && !own)) return w;', 'if (p.n === C) return w;')], ['L-rnothrm-first'], ['rnothrm']),   # two guards for one case: both off
    'ro-taken': ([('main', 'y.n === x.o && !y.kept && _pnbRenHas(state || {}, y.n); }) && !x.apart', 'y.n === x.o && _pnbRenHas(state || {}, y.n); }) && !x.apart')], ['L-rnothkeep-then'], ['rnothkeep']),
    'ro-as': ([('main', 'o: x.apart ? x.as : x.o, n: x.n, x: x', 'o: x.apart ? x.n : x.o, n: x.n, x: x')], ['L-rnothzed-then'], ['rnothzed']),
    'ro-hold': ([('main', '            if (x.hold.columnHighlights) x.hold', '            if (false) x.hold')], ['L-rnothheld-then'], ['rnothheld']),
    'ro-oldown': ([('main', '        if (!x) return names.filter(function (p) { return p.o !== C; });', '        if (!x) return names;')], ['L-rnothold-first'], ['rnothold']),
    'ro-once': ([('main', "        if (l.length < 2) return l.length ? _pnbRenText(s, l[0].o, l[0].n) : s;", "        if (l.length) { l.forEach(function (x) { s = _pnbRenText(s, x.o, x.n); }); return s; }")], ['L-rnoth-swap'], ['rnoth']),
    'rn-chain': ([('main', 'from = x; return false; });   // A to B to C', 'return false; });   // A to B to C')], ['L-rnrep-again'], ['rnrep']),
    'rn-sort': ([('main', "            _csReportFrom({ customSortOrders: _csReportRaw });", "")], ['L-rnrep-renamed'], ['rnrep']),
    'rn-save': ([('main', "        _pnbCalcRenForSave(stateObject);   // (calcren)" + N, "")], ['L-rnrep-leftOut'], ['rnrep']),
    'rn-move': ([('main', "                c = c || Object.assign({}, m);" + N, "                c = c || Object.assign({}, m); delete c[ok];" + N)], ['L-rnrep-both'], ['rnrep']),
    'fs-own': ([('main', "var same = !currentLoadedStateName || String(", "var same = String(")], ['L-fnew-reportsNow', 'L-fnew-relist'], ['fnew']),
    'fs-edit': ([('main', "if (!currentLoadedStateName && !_pnbSaveBase) return null;", "if (!currentLoadedStateName) return null;")], ['L-fnew-editedRun'], ['fnew']),
    'fs-sort': ([('main', "if (!_pnbColOptOn() || (currentLoadedStateName && String(savedId || '') !== String(currentLoadedStateName))) {", "if (!_pnbColOptOn() || String(savedId || '') !== String(_spPrefKey())) {")], ['L-fnew-reportsNow'], ['fnew']),
    'cf-link': ([('main', "out.cfall = v.ca; }", "}")], ['L-cfall-linkBack'], ['cfall']),
    'cf-report': ([('main', "        _pnbCfReportFrom(st);   // (cfall)" + N, "")], ['L-cfcol-fromReport', 'L-cfall-ownGone'], ['cfcol', 'cfall']),
    'sp-badge': ([('main', "            else if (cfl.split) bits.push({ t: 'SPLIT', own: !!o.split, w: 'Split by ' + groupDelimDef(cfl.split).sym + ': a click filters by the one value clicked' + (o.split ? '' : ' (the report\\'s)') });" + N, "")],
                 ['L-fsplit-badge'], ['fsplit']),
    'sp-reset': ([('main',
                   '_pnbColOptWrite(col, { fmt: null, filter: null, split: null, deep: null, hl: null, hlOff: null, so: null });',
                   '_pnbColOptWrite(col, { fmt: null, filter: null, deep: null, hl: null, hlOff: null, so: null });')],
                 ['L-fsplit-resetClears', 'L-fsplit-forcedSplit'], ['fsplit']),
    'sp-pop': ([('main', "forced: _pnbDashHosted(), split: _pnbColSplitPop(col, o) } : null,", "forced: _pnbDashHosted(), split: null } : null,")], ['L-fsplit-offered'], ['fsplit']),
    # the module: no box, never greyed, its greying not following Click to filter, no pick, Reset leaving it ticked, not
    # counted as the viewer's own (Reset greyed)
    'sp-box': ([('mod', "(cfg.filter.split ? '<label class=\"pnb-colopt-check pnb-colopt-indent\">", "(false ? '<label class=\"pnb-colopt-check pnb-colopt-indent\">")], ['L-fsplit-offered'], ['fsplit']),
    'sp-grey': ([('mod', " + (cfg.filter.value || cfg.filter.forced ? '' : ' disabled') + ", " + ")], ['L-fsplit-offered'], ['fsplit']),
    'sp-sync': ([('mod', "            else if (k === 'filter') { changed('filter', !!t.checked); syncSplitUi(); }", "            else if (k === 'filter') { changed('filter', !!t.checked); }")], ['L-fsplit-enables'], ['fsplit']),
    'sp-change': ([('mod', "            else if (k === 'split') changed('split', !!t.checked);\n", "")], ['L-fsplit-stored'], ['fsplit']),
    'sp-resetui': ([('mod', "            var sp = q('[data-co=\"split\"]'); if (sp) sp.checked = !!cfg.filter.split.dflt;\n", "")], ['L-fsplit-resetClears'], ['fsplit']),
    'sp-own': ([('mod', "            if (sp && sp.checked !== !!cfg.filter.split.dflt) any = true;\n", "")], ['L-fsplit-resetOnForced'], ['fsplit']),
    # the help, the stylesheet
    'sp-help': ([('topic', '(list columns)</td>', '(lists)</td>')], ['S-helpSplit'], []),
    'sp-css': ([('css', '::highlight(pnb-cflt-item) {', '::highlight(pnb-cflt-none) {')], ['S-cssSplit'], []),
})
# (colopt f) checks on the files' text, beside the browser's
def static_checks(texts):
    idx, hlp, top, stp = texts['index'], texts['help'], texts['topic'], texts['stopic']
    ptp, pti = texts['ptopic'], texts['ptip']
    return [
        # (2026-10-20 c) the pivot builder's topic has its Highlight rules (and says where they draw),
        # its value tip names them, Your Settings sends a pivot there; no em-dash
        ('S-helpPvHl', '<strong>Highlight rules</strong></p>' in ptp and 'never the Grand Total row or column' in ptp
         and 'Format, shading and highlight rules' in ptp and 'its <strong>Highlight</strong> rules' in pti
         and 'data-jump-to="pvh-value-options"' in top and chr(0x2014) not in ptp and '&mdash;' not in ptp and chr(0x2014) not in pti, ''),
        # (2026-10-20 b) the Save dialog's topic has its section (and its link); Your Settings tells
        # a report rule's x (Off for me until hlx, 2026-11-16), NO RULE, the report's rules and the email - and what the
        # email cannot read - and links there; the Save topic's row for a rule removed: unticked keeps it, ticked takes it out;
        # no em-dash in either
        ('S-helpHl2', '<h4 id="lsc-colopts"' in stp and stp.count('data-jump-to="lsc-colopts"') == 1 and 'data-jump-to="lsc-colopts"' in top
         and '<code>NO RULE</code>' in top and '<code>NO $</code>' in top and 'reads only the columns it shows' in top
         and 'Its &times; removes one for you (marked <em>removed</em>; &#8634; brings it back)' in top and '<em>Off for me</em>' not in top
         and 'A report rule you removed (its &times;)' in stp and 'Stays in the report, still removed for you. Ticked, it is taken out of the report.' in stp
         and 'a PDF attachment does not yet' in stp and chr(0x2014) not in stp and '&mdash;' not in stp and chr(0x2014) not in top and '&mdash;' not in top, ''),
        # (2026-10-20, hl) the tip and the topic name the Highlight rules - the topic's own
        # section, its link, the RULE badge, the options' list - and carry no em-dash
        # (2026-10-25, hltip) the tip's line names the column's header too
        ('S-helpHl', "<li><strong>Highlight</strong> - color the cells, whole rows or the column's header on a condition.</li>" in hlp
         and '<h4 id="us-highlight"' in top and 'data-jump-to="us-highlight"' in top and '<code>RULE</code>' in top
         and 'shading, highlight rules, sort order, filter and links' in top and chr(0x2014) not in top and '&mdash;' not in top and chr(0x2014) not in hlp, ''),
        # (2026-10-24, hlhead) the topic: Apply to's Header, what a header takes, the menu's Highlight... (its table and the section)
        ('S-helpHlHd', "or the column's <em>Header</em>" in top and 'A header takes color, background-color' in top
         and '<strong>Highlight...</strong></td>' not in top and '(<em>Column options...</em> in its right-click menu), click <em>+ Add a rule</em>' in top, ''),   # (2026-10-27, fltmenu) Highlight... left the menu
        ('S-noSaveDeepCell', 'serverSaveResolver' not in idx, 'index.php: serverSaveResolver x%d' % idx.count('serverSaveResolver')),
        # (2026-11-03) the Defaults heading is the Save dialog topic's (stp), as h-lastdeep plants it there
        ('S-helpNoDeepDefault', 'Defaults: Row Height, Deep Links' not in hlp and 'Defaults: Row Height, Deep Links' not in stp
         and "can set the report's default under <em>Last Stop Changes</em>" not in hlp
         and 'Deep Link Vendor Codes</strong> - when on, recognized vendor codes' not in hlp, ''),
        # (colopt g) the help names the option as the popover does, in a Filter row of its own
        ('S-helpFilterRow', '<li><strong>Filter</strong> - click a table cell to filter by that value.</li>' in hlp   # (2026-10-19) the tip store; the topic's <em> wording no longer read here
         and 'Click a value to filter the table' not in hlp
         and 'click a value to filter; vendor code links' not in hlp, ''),
    ]
# (2026-11-02, cfsplit) the topic's Split by ; row and SPLIT badge; the stylesheet's mark and its hover rule
_static_checks0 = static_checks
def static_checks(texts):
    top, css = texts['topic'], texts['css']
    return _static_checks0(texts) + [
        ('S-helpSplit', '<strong>Filter</strong>: <em>Split by ;</em> (list columns)</td>' in top and '<code>SPLIT</code></td>' in top
         and 'a separator filters nothing.</td></tr>' in top and chr(0x2014) not in top, ''),
        ('S-cssSplit', '::highlight(pnb-cflt-item) {' in css and 'td.pnb-cflt.pnb-cflt-split:not(.cell-contains-nested-table):not(:empty):hover' in css
         and '.pnb-colopt-indent { padding-left: 19px; }' in css, ''),
    ]
# the checks colopt b brought (live since 16:22) - kept for the record
NEW_B = {'L-fpanel-' + c for c in ('cogsAll', 'noOldChips', 'restCog', 'cogWidth', 'badgeReads', 'barBadge', 'vcDefault', 'vcOff')} | \
        {'L-fsum-' + c for c in CHK['fsum']} | {'E-fsum', 'L-gfmt-groupSumAvg', 'L-gfmt-groupSumNone', 'L-fsave-keepsSummary', 'L-fclear-listsSummary'}
# the checks colopt c brings: RED on live, the control's proof that they see it
# (their E- checks are not: both scenarios run on live without a page error - fsum died there)
NEW_C = {'L-ffreeze-' + c for c in CHK['ffreeze']} | {'L-ftips-' + c for c in CHK['ftips']}
# the checks colopt d brings (the two-column form, no title tooltips while open)
# (oneLineEach is not: the stacked form never wrapped either - it guards the narrower grid, c-formwidth)
NEW_D = {'L-fform-' + c for c in CHK['fform'] if c not in ('oneLineEach', 'popRoomy')}
# the checks colopt e brings: the popover a size up, and the Settings panel's one-row
# settings. Not new (true of the stacked panel as well - guards for the grid, each with
# its mutant): labelsOneLine, hintUnder, pivotAbove, disabledUnder, listFills.
NEW_E = {'L-fform-popRoomy'} | {'L-fprows-' + c for c in CHK['fprows']
                                if c not in ('labelsOneLine', 'hintUnder', 'pivotAbove', 'disabledUnder', 'listFills')}
# the checks colopt f brings: no report-wide Deep Link default (furldeep is a guard: &deeplink=
# worked before as well)
NEW_F = {'L-frepdeep-' + c for c in CHK['frepdeep']} | {'S-noSaveDeepCell', 'S-helpNoDeepDefault'}
# the checks colopt g brings: Filter a row of its own, the new words (formRows / textCol
# now name the filter row, so they are red on live too)
NEW_G = {'L-fform-filterOwnRow', 'L-fform-badgeWords', 'L-fform-formRows', 'L-fform-textCol', 'S-helpFilterRow'}
# the checks the 2026-10-15 WCAG fixes bring (the sort lanes' names, the hint links' keys):
# every one red on live
NEW_H = {'L-fspa11y-' + c for c in CHK['fspa11y']}
# (2026-10-20, hl) the checks the highlight rules bring: every check of the four new
# scenarios (and the E- of those that die on live), the popover's form listing Highlight,
# Clear All's words, the help
NEW_HL = {'L-%s-%s' % (s, c) for s in ('fhlunit', 'fhl', 'fhlseed', 'ghl') for c in CHK[s]} | \
         {'E-fhlunit', 'E-fhl', 'E-ghl', 'L-fform-formRows', 'L-fform-textCol', 'L-fclear-listed', 'S-helpHl'}
# (2026-10-20 b) the checks phase 2 brings (the report's formats and rules, the Save dialog's
# list, the email): every check of the three new scenarios (and their E- where they die on
# live), the email's (P-hl-*), the help's
NEW_HL2 = {'L-%s-%s' % (s, c) for s in ('hrep', 'hrview', 'hrsave', 'hrnomod') for c in CHK[s]} | {'E-hrep', 'E-hrview', 'E-hrsave'} | \
          {'P-hl-' + c for c in PHP_HL} | {'S-helpHl2'}
# (2026-10-20 c, phase 3) a pivot value's Highlight rules: every check of pvhl / pvhlseed (and
# pvhl's E-: it dies on live), pvhlnomod's offKept (nothing is drawn on live either), the email's
# (P-H-pvhl*), the help's
# (seedState and offKept are guards: live passes a pivot's settings through as they came - what it
# loses is the builder's round trip, offRoundTrip)
NEW_HL3 = {'L-%s-%s' % (s, c) for s in ('pvhl', 'pvhlseed') for c in CHK[s] if c != 'seedState'} | \
          {'L-pvhlnomod-offRoundTrip', 'P-H-pvhlEmail', 'P-H-pvhlPdf', 'S-helpPvHl', 'L-fform-pivotForm'}
NEW = NEW_HL3
# (2026-10-24, hlhead) header rules: the three scenarios, the email's (test_colopt.php hlhd), the help - every one red on live
# (no Header choice there, a seeded hd rule draws as a cell rule, format(header)'s fill hidden by the !important gradient)
NEW_HLHD = {'L-%s-%s' % (s, c) for s in ('hlhd', 'ghlhd', 'hlhdsnip', 'hlhdsnip0', 'hrhd', 'hlhdbad') for c in CHK[s] if (s, c) not in (('hlhdsnip0', 'snip0Out'), ('hlhdbad', 'badSnipFill'), ('hlhdbad', 'snipGone'))} | {'P-hlhd-' + c for c in PHP_HLHD} | {'S-helpHlHd', 'E-hlhd'}   # (E-hlhd: live has no Header choice to click)
NEW = NEW_HLHD
# (2026-10-25, hltip) the tip's Highlight line names the column's header: S-helpHl reads the new line (red on live
# until it deploys); hlhead's set retires (live since 75458b7)
NEW_HLTIP = {'S-helpHl'}
NEW = NEW_HLTIP
NEW = set()   # (fltmenu is LIVE since 5eae534, 2026-10-27: S-helpHlHd an old check now)
# (2026-11-02, cfsplit) a list column's Split by ;: red on live but the two guards (a plain column offers none; off again is
# the whole cell, as live clicks); the scenarios do not die there (their API calls are no-ops on live)
NEW_SPLIT = {'L-fsplit-' + c for c in CHK['fsplit'] if c not in ('notOnPlain', 'offWhole')} | {'L-gsplit-' + c for c in CHK['gsplit']} | {'S-helpSplit', 'S-cssSplit'}
NEW = NEW_SPLIT
NEW = set()   # (cfsplit is LIVE since 37ecd5d, 2026-11-02: old checks now)
# NEW = {'S-helpHlHd'}   # (2026-10-27, fltmenu) the topic's Highlight... row and its mention went with the menu item (hltip is live)
# (2026-11-02, pnt) a total's number text (main.js _pnbNumText, schedule_runner.php penumbra_num_text): 15 significant
# digits, not toFixed(12)'s binary noise - a sum of cents at 206623.04999999993 shows $206,623.1 at currency:1, not .0.
# numTie: the page's (hrep) and the email's (P-hl) against the expected text, both red on live; the num list's new
# cases keep numParity on the pair. Mutants: the old line back in each twin, the email's tie rounded to even
CHK['hrep'].append('numTie')
MUTANTS['m-numtext'] = ([('main', 'var s = (mag >= 1e-6 && mag < 1e14) ? v.toPrecision(15) : mag >= 1e21 ? String(v) : v.toFixed(12);',
                          'var s = mag >= 1e21 ? String(v) : v.toFixed(12);')], ['L-hrep-numTie', 'P-hl-numParity'], ['hrep'])
MUTANTS['s-numtext'] = ([('sr', '    if ($mag >= 1e-6 && $mag < 1e14) {', '    if (false) {')], ['P-hl-numTie', 'P-hl-numParity'], ['hrep'])
MUTANTS['s-numtie'] = ([('sr', "        if ($dg[$k] >= '5') {", "        if ($dg[$k] > '5') {")], ['P-hl-numTie', 'P-hl-numParity'], ['hrep'])
NEW = {'L-hrep-numTie', 'P-hl-numTie'}
NEW = set()   # (pnt is LIVE since c5451f9, 2026-11-02: old checks now)
# (2026-12-04, optsplit) flock: everything but the seeding is new (live has no Column Options gate)
NEW = {'L-flock-' + c for c in ('locked', 'readsIgnored', 'fmtIgnored', 'badgesOff', 'sumPageRefused', 'writesRefused', 'panelNoCog', 'back')}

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
check_anchors = flag('--check-anchors')
scn_only = opt('--scn', None)
if scn_only: SCN = scn_only.split(',')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
RELS = {'main': os.path.join('js', 'main.js'), 'mod': os.path.join('js', 'penumbra_colfmt.js'), 'calc': os.path.join('js', 'penumbra_calc.js'),
        'sr': 'schedule_runner.php', 'cphp': 'penumbra_calc.php', 'css': os.path.join('css', 'main.css'),
        # (colopt c) the harness lifts its Settings / status bar bits from this index.php,
        # and serves this help_content.php - raw, as a static file - for the hover tips
        'index': 'index.php', 'help': os.path.join('help', 'tips', 'settings-tips-storage.php'),
        # (2026-10-20, hl) the Your Settings topic, for S-helpHl
        'topic': os.path.join('help', 'topics', 'userSettingsHelpLightbox.php'),
        # (2026-10-20 b) the Save dialog's Last Stop Changes topic, for S-helpHl2
        'stopic': os.path.join('help', 'topics', 'savePrefsHelpLightbox.php'),
        # (2026-10-20 c) the pivot builder's topic and tip store, for S-helpPvHl
        'ptopic': os.path.join('help', 'topics', 'pivotBuilderHelpLightbox.php'), 'ptip': os.path.join('help', 'tips', 'pivot-tips-storage.php')}
sys.path.insert(0, HERE)
import mk_harness
cand = {k: pick(v) for k, v in RELS.items()}
if control: cand = {k: os.path.join(APP, v) for k, v in RELS.items()}
def read_b(p):
    if not os.path.exists(p): return ''   # the control has no module: an EMPTY file
    return open(p, 'rb').read().decode('utf-8', 'surrogateescape')

def hook(src):
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    names = {'fillByName': 'penumbraFillLazyColumnsByName', 'kinds': '_pnbColKinds', 'saveCols': 'saveColumnPrefs', 'clearItems': '_spClearItems',
             'addAgg': 'addAggregationRow', 'fmts': 'getAggregationFormats', 'runSearch': 'runTableSearch', 'decText': '_pnbDecText',
             'cmpText': '_readComparisonCellText', 'sumText': 'penumbraReadCellForSummary', 'exportData': 'getExportData',
             'bso': 'buildStateObject', 'acf': 'applyConditionalFormatting',
             # (2026-10-20 b) the condition engine and a footer's number text, for the email's parity
             'paq': 'parseAdvancedQuery', 'epq': 'evaluateParsedQuery', 'numText': '_pnbNumText',
             # (2026-10-20 c) the pivot builder filled from the pivot's settings
             'repop': 'repopulatePivotLightboxFromCurrentState',
             # (2026-10-24, hlhead) the snippet rendered again (an emptied editor: format(header)'s headers back)
             'rsn': 'renderReportSnippet',
             # (2026-12-04, optsplit) View Options > Column Options: the gate, its reads and its writers (flock)
             'optsLk': '_pnbColOptsLocked', 'coStored': '_pnbColOptStored', 'shSaved': '_pnbShadeSaved', 'coWrite': '_pnbColOptWrite', 'coGet': '_pnbColOptGet',
             'coApply': '_pnbColOptApply', 'persistSums': 'persistColumnSummaries', 'persistBadges': 'persistSummaryBadgePref',
             'badgesOn': 'penumbraSummaryBadgesOn', 'vlCo': '_pnbViewLinkColOpts', 'scRows': '_pnbScRows', 'dirtyState': '_pnbDirtyState', 'saveBase': '_pnbSaveBaseNow',
             # (2026-12-30, calcren / firstsave)
             'sumOf': 'penumbraResolveSummaryPersisted', 'csRep': '_csReportEntry', 'renText': '_pnbRenText', 'renAll': '_pnbRenAll', 'sumWrite': '_pnbSumWrite', 'sumRef': '_pnbSumRefresh', 'csMine': '_csMine', 'csSet': '_csSetMine', 'explore': 'performClearAllAction'}
    h = '\r\n;try { window.__HC = {' + ', '.join("%s: (typeof %s === 'function' ? %s : null)" % (k, v, v) for k, v in names.items()) + \
        ', sql: function (s) { editor.setValue(s); }}; } catch (e) { window.__HC_ERR = String(e); }\r\n'
    out = src[:i] + ';(function () {' + h + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {\r\n'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;\r\n')
# (2026-11-16) A mutant's anchor follows its file's line endings: the CSS mutants were written with \r\n while
# css/main.css was CRLF; it is LF since e65935d (2026-11-11), and 27 of them matched nothing (--mutants died at the
# first). An anchor with CRLF that the file holds only in LF form is read as LF (its replacement too); CRLF files
# (main.js, schedule_runner.php) are untouched.
def eol_pair(text, old, new):
    if '\r\n' in old and old not in text:
        lf = old.replace('\r\n', '\n')
        if lf in text: return lf, new.replace('\r\n', '\n')
    return old, new
def mutate(texts, name):
    t = dict(texts)
    for f, old, new in MUTANTS[name][0]:
        old, new = eol_pair(t[f], old, new)
        if t[f].count(old) != 1: raise SystemExit("mutant '%s': %s anchor found %d times: %r" % (name, f, t[f].count(old), old[:90]))
        t[f] = t[f].replace(old, new)
    return t

stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_co_'))
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in ('density.css', 'penumbra_colwidths.css'): shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
shutil.copyfile(os.path.join(APP, 'js', 'penumbra_colwidths.js'), os.path.join(stage, 'penumbra_colwidths.js'))
open(os.path.join(stage, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "";\n')
shutil.copyfile(os.path.join(HERE, 'driver.js'), os.path.join(stage, 'driver.js'))   # (harness.html: write_stage)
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

def run_page(path):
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
        pnbserve.open_page(call, 'http://127.0.0.1:%d/%s' % (hp, path))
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

def help_stub(help_src):
    # The harness answers help_content.php from window.__HELP_STUB (its jQuery.ajax
    # mock): the candidate's Settings tips behind the marker ensureHelpLoaded() checks.
    m = re.search(r'<div id="settings-tips-storage" hidden>.*?\n</div>', help_src, re.S)
    return 'window.__HELP_STUB = ' + json.dumps('<div id="searchHelpLightbox"></div>' + (m.group(0) if m else '')) + ';\n'

def write_stage(texts):
    open(os.path.join(stage, 'harness.html'), 'wb').write(mk_harness.build(texts['index']).encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'help_stub.js'), 'wb').write(help_stub(texts['help']).encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'main_hc.js'), 'wb').write(hook(texts['main']).encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'penumbra_colfmt.js'), 'wb').write(texts['mod'].encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'penumbra_calc.js'), 'wb').write(texts['calc'].encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'main.css'), 'wb').write(texts['css'].encode('utf-8', 'surrogateescape'))

INFO = {}
def run_browser(scns):
    out = []
    for s in scns:
        r = run_page('harness.html?scn=%s%s' % (s, SCN_Q.get(s, '')))
        if r.get('fatal'):
            out.append(('F-' + s, False, (r.get('fatal') or '')[:400])); continue
        INFO[s] = r.get('info') or {}
        out.append(('E-' + s, not r.get('errors') and not r.get('hookErr'), 'errors %s %s' % (r.get('errors'), r.get('hookErr'))))
        chk = r.get('chk') or {}
        # PNB_INFO=1: every check carries the scenario's info, passing ones too (and uncut)
        full = bool(os.environ.get('PNB_INFO'))
        for c in CHK[s]:
            v = chk.get(c)
            out.append(('L-%s-%s' % (s, c), v is True, '%s%s' % (v, ('   info %s' % json.dumps(r.get('info'))[:None if full else 500]) if (v is not True or full) else '')))
    return out

def php_lines(res, prefix):
    out = []
    for line in res.stdout.splitlines():
        m = re.match(r'\s+(PASS|FAIL)\s+(\S+)\s*(.*)', line)
        if m: out.append((prefix + m.group(2), m.group(1) == 'PASS', m.group(3)))
    if 'TOTAL' not in res.stdout: out.append((prefix + 'ran', False, (res.stdout + res.stderr)[-500:]))
    return out

def run_php(texts):
    d = tempfile.mkdtemp(prefix='pnb_cop_')
    try:
        out = []
        srp = os.path.join(d, 'sr.php'); cp = os.path.join(d, 'penumbra_calc.php'); mir = os.path.join(d, 'mirror.php'); fx = os.path.join(d, 'fx.json')
        open(srp, 'wb').write(texts['sr'].encode('utf-8', 'surrogateescape'))
        open(cp, 'wb').write(texts['cphp'].encode('utf-8', 'surrogateescape'))
        for tag, p in (('sr', srp), ('calc', cp)):
            l = subprocess.run([PHP, '-n', '-l', p], capture_output=True, text=True).stdout
            out.append(('P-lint-' + tag, 'No syntax errors' in l, l.strip()[:200]))
        open(fx, 'w', encoding='utf-8').write(json.dumps({'parity': INFO.get('fparity'), 'pvfmt': INFO.get('pvfmt'), 'pvfmt2': INFO.get('pvfmt2'), 'pvtie': INFO.get('pvtie'),
                                                          'hrep': INFO.get('hrep'), 'pvhlseed': INFO.get('pvhlseed')}))
        if os.environ.get('PNB_FX'): shutil.copyfile(fx, os.environ['PNB_FX'])   # PNB_FX=path: keep the page's answers
        res = subprocess.run([PHP, '-n', '-d', 'extension_dir=//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext', '-d', 'extension=mbstring',
                              '-d', 'date.timezone=America/New_York', os.path.join(HERE, 'test_colopt.php'), 'calc', cp, fx], capture_output=True, text=True)
        out += php_lines(res, 'P-')
        subprocess.run([PHP, '-n', os.path.join(HERE, '..', 'pivotparity', 'extract_mirror.php'), srp, mir], capture_output=True, text=True)
        res = subprocess.run([PHP, '-n', '-d', 'memory_limit=512M', os.path.join(HERE, 'test_colopt.php'), 'pivot', mir, os.path.join(APP, 'themes_config.php'), fx,
                              os.path.join(APP, 'penumbra_search.php')],
                             capture_output=True, text=True)
        out += php_lines(res, 'P-')
        # (2026-10-20 b) the email: the report's formats and highlight rules (hrep's answers)
        res = subprocess.run([PHP, '-n', '-d', 'memory_limit=1024M', '-d', 'extension_dir=//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext', '-d', 'extension=mbstring',
                              '-d', 'date.timezone=America/New_York', os.path.join(HERE, 'test_colopt.php'), 'hl', mir, cp, os.path.join(APP, 'themes_config.php'), fx,
                              os.path.join(APP, 'penumbra_search.php')],
                             capture_output=True, text=True)
        out += php_lines(res, 'P-hl-')
        # (2026-10-24, hlhead) the email's header rules
        res = subprocess.run([PHP, '-n', '-d', 'memory_limit=1024M', '-d', 'extension_dir=//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext', '-d', 'extension=mbstring',
                              '-d', 'date.timezone=America/New_York', os.path.join(HERE, 'test_colopt.php'), 'hlhd', mir, cp, os.path.join(APP, 'themes_config.php'),
                              os.path.join(APP, 'penumbra_search.php')],
                             capture_output=True, text=True)
        out += php_lines(res, 'P-hlhd-')
        return out
    finally:
        shutil.rmtree(d, ignore_errors=True)

try:
    texts = {k: read_b(v) for k, v in cand.items()}
    print('under test: %s' % json.dumps(cand))
    if check_anchors:
        badA = 0
        for m, (edits, must, scns) in MUTANTS.items():
            for f, old, new in edits:
                n = texts[f].count(eol_pair(texts[f], old, new)[0])
                if n != 1: badA += 1; print('  ANCHOR x%d  %-14s %s: %r' % (n, m, f, old[:100]))
        print('ANCHORS: %d mutants, %d bad' % (len(MUTANTS), badA))
        print('RESULT: GREEN' if badA == 0 else 'RESULT: RED')
    elif all_mutants or one_mutant:
        okc = bad = 0
        for m in ([one_mutant] if one_mutant else list(MUTANTS)):
            edits, must, scns = MUTANTS[m]
            t = mutate(texts, m)
            write_stage(t)
            INFO.clear()
            res = (run_browser(scns) if scns else [])
            res += run_php(t) if [x for x in must if x.startswith('P-')] else []
            res += static_checks(t) if [x for x in must if x.startswith('S-')] else []
            red = [a for a, p, _ in res if not p]
            # a scenario that died (F-<scn>) made none of its checks: each of them counts as red
            dead = [a[2:] for a in red if a.startswith('F-')]
            good = not [x for x in must if x not in red and not [d for d in dead if x.startswith('L-' + d + '-')]]
            okc += good; bad += (not good)
            print('  %s  mutant %-16s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must), ' '.join(red)))
        print('SUMMARY mutants ok=%d bad=%d' % (okc, bad))
        print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')
    else:
        write_stage(texts)
        res = run_browser(SCN)
        if scn_only is None or [x for x in SCN if x in ('fparity', 'pvfmt', 'pvfmt2', 'pvtie', 'hrep', 'pvhlseed')]: res += run_php(texts)
        if scn_only is None: res += static_checks(texts)
        p = f = 0; failed = []
        for a, passed, dd in res:
            print('  %s  %-34s %s' % ('PASS' if passed else 'FAIL', a, dd if os.environ.get('PNB_INFO') else dd[:500]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        if control:
            # the control is LIVE, before the change under test (colopt c; b is live since 16:22):
            # every check this change brought (NEW) must be red there - a scenario that
            # dies there (F-<scn>) made none of its checks - and every other check green,
            # as it describes what live already does
            dead = {a[2:] for a, passed, _ in res if a.startswith('F-') and not passed}
            red = {a for a, passed, _ in res if not passed} | {'L-%s-%s' % (s, c) for s in dead for c in CHK[s]} | {'E-' + s for s in dead}
            seen = {a for a, _, _ in res} | {'L-%s-%s' % (s, c) for s in dead for c in CHK[s]} | {'E-' + s for s in dead}
            new_green = sorted(a for a in NEW if a in seen and a not in red)
            new_unseen = sorted(a for a in NEW if a not in seen)
            # a scenario made of new checks only (fsum) may die on live; any other may not
            new_scn = {s for s in CHK if all(('L-%s-%s' % (s, c)) in NEW for c in CHK[s])}
            old_red = sorted(a for a in red if a not in NEW and not (a.startswith('F-') and a[2:] in new_scn))
            print('CONTROL: new checks green on live (unexpected): %s' % (' '.join(new_green) or 'none'))
            print('CONTROL: new checks never run: %s' % (' '.join(new_unseen) or 'none'))
            print('CONTROL: old checks red on live (unexpected): %s' % (' '.join(old_red) or 'none'))
            print('RESULT: GREEN' if not new_green and not new_unseen and not old_red else 'RESULT: RED')
        else:
            print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    pnbserve.end(stage, srv)
