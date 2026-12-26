# =============================================================================
# COLMENU SUITE (2026-10-16) - the table header's right-click menu
# (js/penumbra_colmenu.js + css/penumbra_colmenu.css + main.js window.Penumbra.headerMenu,
# penumbra_calc.js openDialog(name, {seed, onAdded}), penumbra_colwidths.js fit/resetAll).
#   page half   harness.html (mk_harness.py, from colopt's) + driver.js: the REAL main.js,
#               column options, calculated column and column width modules
#                                                                   L-<scn>-<check>, E-<scn>
#   static      index.php loads the module behind its .off switch; the help names it  S-*
# --control runs LIVE (no module: EMPTY files): every NEW check red there, every other
# one green (they describe what live already does: a cell's menu is the browser's).
#
#   py -3 run.py [--stage DIR] [--control] [--mutants | --mutant NAME | --anchors] [--scn S]   (NAME: also a list, and hm-* for all that begin so)
# Headless Edge over CDP; stages into %TEMP%\pnb_cm_*; writes nothing to the webroot.
# =============================================================================
import json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.parse, urllib.request
import websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # the test page's web server (_lib\README.md)

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js', 'penumbra_tiles.js',
        'penumbra_a11y.js', 'penumbra_grouplist.js', 'penumbra_cellsel.js', 'penumbra_groupcap.js', 'penumbra_presets.js']
SCN = ['mflat', 'mkbd', 'mopts', 'mcalc', 'mgroupby', 'gmenu', 'mrestr', 'mexcl', 'mcopy', 'mjournal', 'mmore', 'mfitnest', 'mfitnote', 'mcell', 'mnest', 'mload', 'msubs', 'mbucket', 'mnum',   # (round 33) mreset retired: Reset all columns left the menu
       'mauto', 'mauto2', 'ggmenu', 'gglist', 'ggfmt', 'mautostale', 'mhl']   # (2026-10-24, hlhead) mhl
SCN = SCN + ['mnestgb', 'ggnest']   # (2026-10-25, nestgb) Group by on a nested-table column
SCN = SCN + ['gnnestbd', 'gchipnest']   # (2026-10-25, nestgb2) a group's band menu and the status bar chip on nested-table columns
SCN = SCN + ['ggstat']   # (2026-10-26, cstat) Column stats in the grouped view, a search typed there
SCN = SCN + ['mcopym', 'ggcopym']   # (2026-10-27, copymenu) the menu's copies as one list, Copy
# (2026-10-27, fltmenu) a cell's Filter list, Copy's [column name] / This nested table / Distinct column groups; mhl retired
# with Highlight... (the user: "Highlight is a redundant card that is already inside 'Column options...'"): fmNoHighlight
SCN = [s for s in SCN if s != 'mhl'] + ['mfltm']
CHK = {
    # (2026-10-27, copymenu) ONE Copy list: a cell's (in its place) and a heading's; This row (the layout, a value of several
    # lines, '#', a nested table, a journal toggle); the report hiding Clipboard; the keyboard; the grouped view's. (copymenu 2)
    # no For SQL in any list (cmDistinct, cmNestNoSql), Link to this view where the page can make a view link
    'mcopym': ['cmCell', 'cmList', 'cmValue', 'cmRow', 'cmRowLayout', 'cmRowLines', 'cmHead', 'cmHeadList', 'cmName', 'cmDistinct',
               'cmClipOff', 'cmViewLinkNone', 'cmViewLink', 'cmNumRow', 'cmNumHead', 'cmKbd', 'cmNestList', 'cmNestRow', 'cmNestNoSql', 'cmJournal'],
    'ggcopym': ['gcList', 'gcRow'],
    # (2026-10-27, fltmenu) the Filter list (text, number, date; the bounds' rule; a heading flat), Click to filter (off / on /
    # off, the report's for every column), no Highlight..., the Copy list's order and names, groups (date, number, none),
    # a nested table's lists and copy, '#', the keyboard
    'mfltm': ['fmCell', 'fmList', 'fmFilterRuns', 'fmNumList', 'fmAtLeast', 'fmKeepOther', 'fmDropOther', 'fmDate', 'fmHead', 'fmNoHighlight', 'fmNoHighlightCell',
              'fmClick', 'fmForced', 'fmCopyOrder', 'fmCopyName', 'fmHeadName', 'fmGroupsList', 'fmGroupsCopy', 'fmGroupsNum', 'fmGroupsNone',
              'fmNestLists', 'fmNestCopy', 'fmNestPad', 'fmNumCell', 'fmKbd'],
    # (2026-10-26, cstat) Column stats in the grouped view with a search typed there (it marks the grouped rows alone): the rows it
    # keeps, each row once (grouped by SUB_NAME a row sits in several groups); csAll / csBefore: no search, a search before grouping
    'ggstat': ['csAll', 'csCount', 'csNum', 'csJournal', 'csBefore', 'csOnce', 'csShownCopy'],
    # (2026-10-25, nestgb2) the group band menu's Group by lists (grouped by H_GROUP, H_GROUP2) and the status bar's grouping
    # chip: no nested-table column, its tables' columns at the top level (the dialog's Nested Table Columns)
    'gnnestbd': ['nbTopList', 'nbDedupe', 'nbNoParent', 'nbInnerNone', 'nbOtherTitle', 'nbPick', 'nbPickTick', 'nbUndo', 'nbKbd', 'nbHiddenNot', 'nbHiddenList'],
    'gchipnest': ['ncNoParent', 'ncPlain', 'ncNestList', 'ncPick', 'ncActive'],
    # (2026-10-25, nestgb; nestcopy) a nested-table column's Nested columns section: Group by and Copy distinct values per column
    # of its tables (flat and grouped, mouse and keyboard)
    'mnestgb': ['nsNoDraw', 'nsSection', 'nsAria', 'nsColList', 'nsOwnOnly', 'nsPlain', 'nsNone', 'nsDigitSafe', 'nsListThrows', 'nsCase', 'nsNoRaw', 'nsClipOff', 'nsCopy',
                'nsCopyOther', 'nsCmpNone', 'nsInnerOwn', 'nsStats', 'nsStatsFilter', 'nsStatsTables', 'nsStaleNoEmpty', 'nsGroups', 'nsGroupedTick', 'nsRegroup', 'nsKbdOpens', 'nsKbdPick', 'nsKbdCopy', 'nsKbdScroll'],   # (v2: the review's six; v3: nsCmpNone, nsInnerOwn)
    'ggnest': ['gnSection', 'gnKbdOpens', 'gnKbdPick', 'gnTick', 'gnTickNoop', 'gnCopyGrouped', 'gnStatsGrouped'],
    'mhl': ['hlItem', 'hlAlone', 'hlHeaderOption', 'hlBack', 'hlKbdFocus', 'hlKbdNotReset', 'hlResetFocus', 'hlNotNum', 'hlNotRestricted'],   # (2026-10-24, hlhead) Highlight... in the menu
    # (2026-10-20, grpsweep 2) a formatted column's group; a List choice left behind by a saved view
    'ggfmt': ['fmtOnlyAll'],
    'mautostale': ['staleChoice'],
    # (2026-10-20, grpauto) the grouped view's layout from the group count, when none is named
    'mauto': ['autoFew', 'sameAgain', 'autoMany', 'tipShown', 'redecides', 'tipOnce', 'chosenSticks', 'ungroupResets', 'boundary8', 'filterNoFlip', 'boundary9', 'staleForm'],
    'mauto2': ['dialogKeepsAuto', 'radioPickSticks', 'triggerBare', 'triggerNamedSticks', 'cancelledPick', 'narrowStacked', 'implicitStacked'],
    # (2026-10-20, grpmenu) a group's own menu: on a band (Stacked), in the List layout
    'ggmenu': ['gmOpens', 'gmTitle', 'gmItems', 'gmMarked', 'gmUnmarked', 'gmToggle', 'gmToggleBack', 'gmCopy', 'gmOnly', 'gmOnlyReplaces', 'gmOnlyBlank', 'gmHide',
               'gmSort', 'gmSortList', 'gmBarLast', 'gmSortSumm', 'gmOtherLast', 'gmByList', 'gmGroupBy', 'gmTick', 'gmUndo', 'gmAdd', 'gmLevelMenu', 'gmAddUsed',
               'gmRemoveLevel', 'gmRemoveUndo', 'gmUniqueNo', 'gmCollapseAll', 'gmKbd', 'gmKbdBack', 'gmNativeSecond', 'gmExpandAll', 'gmRestricted', 'gmHdrRestricted',
               'gmCompareNative', 'gmTotalNative', 'gmConfigure', 'gmUngroup', 'gmUndoStale'],
    'gglist': ['glSwitch', 'glRowOpens', 'glRowItems', 'glRowMarked', 'glBandOpens', 'glKbd', 'glKbdBack', 'glNoteDrawn', 'glKbdStackFocus', 'glToStacked'],
    'mflat': ['opens', 'prevented', 'titleName', 'statsLine', 'statsAllUnique', 'statsDup', 'statsNum', 'statsDate', 'statsTop', 'statsEmpty', 'statsToggle', 'statsNotes', 'statsJournalFiltered', 'statsFiltered', 'itemsAll', 'sortAsc', 'sortChecked', 'sortDesc', 'sortClear', 'moveRight', 'moveMinimal', 'cellsFollow', 'saved',
              'toastUndo', 'noSavedToast', 'undo', 'edgeDisabled', 'moveStart', 'moveEnd', 'tipNotEarly', 'tipThird', 'tipStored', 'tipOnce',
              'tipOpens', 'hide', 'hideSaved', 'skipHidden', 'showList', 'showHere', 'showFilled', 'swapList', 'swapDone', 'multiMove', 'lastNotHidable'],
    'mkbd': ['opensBelow', 'focusFirst', 'arrowMoves', 'enterRuns', 'focusBack', 'escCloses', 'escFocusBack', 'outsideCloses'],
    'mopts': ['optsPopover', 'optsTitle', 'optsNoFreeze', 'optsOpener', 'optsCloses', 'optsBack', 'freezeItem', 'freezes', 'unfreezeItem', 'unfreezes',
              'noFreezePast5', 'fitItem', 'fits', 'fitUndo', 'fitUndone', 'fitAll', 'fitAllUndo', 'fitPage', 'fitPageUndo', 'resetItem', 'resets', 'fitsLong', 'fitsLongCut', 'fitCapped'],
    'mcalc': ['dialog', 'seeded', 'placedRight', 'placeSaved', 'calcRemoveItem', 'calcRemoved', 'calcStart'],
    'mgroupby': ['uniqueAsks', 'groupItem', 'grouped', 'uniqueQuiet', 'stalePickQuiet'],   # uniqueAsks / uniqueQuiet 2026-10-19 (grpunique): an all-different column asks first
    'gmenu': ['opens', 'noFreeze', 'cellGroup', 'groupItems', 'sortsGroups', 'fitGroup', 'moveAll', 'groupsKept', 'hideAll', 'regroup', 'ungroup'],
    'mrestr': ['sortOnly', 'noLayout', 'freezeCalcStay', 'calcOff', 'optsStay', 'optsOff', 'optsOffAlone'],   # (2026-12-04, orgsplit) Freeze + Calculated column out of Column Organization; (optsplit) Column options... too
    'mexcl': ['cellNative', 'numMenu', 'compareNative'],
    'mcell': ['cellOpens', 'cellFilter', 'cellAdd', 'cellExclude', 'cellCopy', 'cellRaw', 'cellBlank', 'cellNatives', 'cellKbd'],
    # (round 23) a nested-table (@@JSON) column
    'mnest': ['nestOpens', 'nestNoFilter', 'nestStats', 'nestSubOpens', 'nestSubFilter', 'nestPadOpens', 'nestLinkOpens', 'nestLinkFoot', 'nestNoFoot', 'nestLinkFilter',
              'nativeShift', 'nativeSecond', 'nativeOther', 'nativeSecondCell', 'nestRowHeight', 'nestRowHeightPlain', 'nestRowHeightFlips'],
    'msubs': ['topOrder', 'noChips', 'arrows', 'showLabel', 'moveList', 'flyPos', 'nested', 'hoverSwitch', 'showList', 'hoverCloses', 'hoverOpens', 'calcList',
              'copyList', 'resetList', 'clearPanel', 'kbdOpens', 'kbdBack', 'escAll', 'outsideAll'],
    'mreset': ['raItem', 'raOffClean', 'raOnCustom', 'raLayout', 'raCells', 'raPref', 'raFmt', 'raShade', 'raSum', 'raWidth', 'raFreeze', 'raToast',
               'raOffAfter', 'unLayout', 'unCells', 'unFmt', 'unShade', 'unSum', 'unWidth', 'unFreeze', 'unFmtOnly'],
    'mbucket': ['bkModes', 'bkList', 'bkValues', 'bkApply', 'bkReopen', 'bkGap', 'bkOpenEnd', 'bkClear', 'bkText', 'dtModes', 'dtList', 'dtUnits', 'dtApply', 'dtClear'],
    'mnum': ['numOpens', 'numItems', 'numResets', 'numSort', 'numHide', 'numShowItem', 'numShown', 'numCell'],
    'mload': ['idSame', 'idFast', 'idFallback', 'idDynamic', 'edExists', 'edHiddenSkip', 'edShownRefresh', 'edShownNow', 'edShownOnce'],
    'mfitnest': ['nestGrow', 'nestCompact', 'fitLines'],
    # (2026-10-20, notefit) Fit on the Notes column: the note's own box (16em growing / 22em one line), the button's row
    'mfitnote': ['noteGrow', 'noteCompact', 'noteShort', 'noteSpill'],
    'mjournal': ['jrnPainted', 'jrnNoGroup', 'jrnNotesCell', 'jrnAddNote', 'jrnAddNoteScrolled', 'jrnInNote', 'jrnMoves', 'jrnStaysUnsaved', 'jrnSwap', 'jrnSaved'],
    'mmore': ['thenItems', 'thenSort', 'filterList', 'filterApply', 'filterReopen', 'filterBack', 'filterEsc', 'filterClear', 'filterBlank',
              'only', 'showAll', 'resetCol', 'copyName'],
    'mcopy': ['copyItem', 'copySubmenu', 'copyComma', 'copyNewline', 'copyTab', 'copyFiltered', 'copyKeeps', 'copyOther'],
    # (not in SCN) the menu left open for a picture: PNB_SHOT=<png> py -3 run.py --stage DIR --scn mshot
    'mshot': ['open'],
    # (not in SCN) a big report's move, timed / profiled: --scn mperf [PNB_PROFILE=<json>] [PNB_ROWS=N]
    'mperf': ['done'],
    'mrerun': ['done'],
}
# what this change brings: everything but the checks of what live already does
GUARDS = {'L-mexcl-cellNative', 'L-mexcl-numMenu', 'L-mexcl-compareNative', 'L-mshot-open', 'L-mperf-done', 'L-mrerun-done'}
NEW_R1 = {'L-%s-%s' % (s, c) for s in CHK for c in CHK[s]} - GUARDS | {'S-indexLoads', 'S-helpNamed'}
# round 2 (2026-10-16): the counts under the name, the measuring Fit
NEW_R2 = {'L-mflat-statsLine', 'L-mflat-statsEmpty', 'L-mflat-statsFiltered', 'L-mopts-fitsLong', 'L-mopts-fitsLongCut', 'L-gmenu-fitGroup', 'S-helpFit'}
# round 3 (2026-10-16): Fit's cap, journal counts, Copy distinct values
NEW = {'L-mopts-fitCapped', 'L-mflat-statsToggle', 'L-mflat-statsNotes', 'S-helpCopy'} | {'L-mcopy-' + c for c in CHK['mcopy']}
# round 4 (same deploy): "all unique" / "none empty" (statsLine and statsFiltered read the new words), Swap...
NEW_R34 = NEW | {'L-mflat-statsAllUnique', 'L-mflat-statsLine', 'L-mflat-statsFiltered', 'L-mflat-swapList', 'L-mflat-swapDone', 'S-helpSwap'}
# round 5 (2026-10-16): journal columns a fixed block; the popover's Back
NEW_R5 = {'L-mopts-optsBack', 'S-helpBack'}
# round 6 (2026-10-16): journal columns movable (mjournal rewritten), the eight new items
NEW_R6 = {'S-helpBack', 'S-helpMore'} | {'L-mjournal-' + c for c in CHK['mjournal']} | {'L-mmore-' + c for c in CHK['mmore']}
# round 7 (2026-10-16): Fit measures nested sub-tables and multi-line cells as they lay out
NEW_R7 = {'L-mfitnest-' + c for c in CHK['mfitnest']}
# round 8 (2026-10-17): the cell menu
NEW_R8 = {'L-mcell-' + c for c in CHK['mcell']} | {'L-gmenu-cellGroup', 'S-helpCells'}
# round 9 (2026-10-17, perf): a move touches only the moved cells (multiMove is a guard: the
# old full pass got it right too, just slowly)
NEW_R9 = {'L-mflat-moveMinimal'}
# round 10 (2026-10-17, load perf): id lists found by id; a hidden editor refreshed when shown
# (idSame, idFallback, idDynamic, edExists, edShownNow are guards: live gets them right too)
NEW_R10 = {'L-mload-idFast', 'L-mload-edHiddenSkip', 'L-mload-edShownRefresh', 'L-mload-edShownOnce'}
# round 11 (2026-10-17): Reset all columns - every mreset check is new (live has no item),
# plus the help rows
NEW_R11 = {'L-mreset-' + c for c in CHK['mreset']} | {'S-helpResetAll', 'S-helpRowHeight'}
# round 12 (2026-10-17): the menu reorganized (mockup B) - the lists under one item; the
# checks of the old top level that changed shape come along (itemsAll, showList, copySubmenu)
NEW_R12 = {'L-msubs-' + c for c in CHK['msubs']} | {'S-helpSubs', 'L-mflat-itemsAll', 'L-mflat-showList', 'L-mflat-showHere', 'L-mflat-showFilled', 'L-mcopy-copySubmenu',
       'S-helpResetAll', 'S-helpMore', 'S-helpSwap', 'S-helpCopy'}
# round 13 (2026-10-17): the lists open BESIDE their item (hover, click, ArrowRight), no Back;
# Column stats and Pivot / Chart left out; Copy distinct values named again. The checks that
# read a list (showList, swapList, copy*) and the top level (itemsAll) change shape with it.
NEW_R13 = {'L-msubs-' + c for c in CHK['msubs']} | {'L-mflat-itemsAll', 'L-mflat-showList', 'L-mflat-swapList', 'L-mcopy-copyItem', 'L-mcopy-copySubmenu', 'L-mmore-copyName',
       'S-helpMore', 'S-helpCopy', 'S-helpStats'}
# round 16 (2026-10-17): Filter by value's Ranges for a number column (bkText is a guard: live has no modes either)
NEW_R16 = {'L-mbucket-' + c for c in CHK['mbucket']} - {'L-mbucket-bkText'} | {'S-helpRanges'}
# round 19 (2026-10-18): Fit's Undo, Fit all column widths, date Ranges
NEW_R19 = {'L-mopts-fitUndo', 'L-mopts-fitUndone', 'L-mopts-fitAll', 'L-mopts-fitAllUndo', 'L-mbucket-dtModes', 'L-mbucket-dtList', 'L-mbucket-dtApply', 'L-mbucket-dtClear', 'S-helpFitAll'}
# round 20 (2026-10-18): the '#' menu, journal cells, Add a note to this row, date units
NEW_R20 = {'L-mnum-' + c for c in CHK['mnum']} | {'L-mjournal-jrnNotesCell', 'L-mjournal-jrnAddNote', 'L-mbucket-dtUnits', 'S-helpNum', 'L-mexcl-numMenu', 'L-mcell-cellNatives'}
# round 21 (2026-10-18): Column stats as a list beside the item (the stats checks change shape), the
# notes button's inside, Remove this calculated column
NEW_R21 = {'L-mflat-statsLine', 'L-mflat-statsAllUnique', 'L-mflat-statsTop', 'L-mflat-statsToggle', 'L-mflat-statsNotes', 'L-mflat-statsFiltered',
           'L-mjournal-jrnInNote', 'L-mcalc-calcRemoveItem', 'L-mcalc-calcRemoved', 'S-helpStats', 'L-msubs-topOrder'}   # live fe02e8c
NEW_GRPU = {'L-mgroupby-uniqueAsks'}   # (2026-10-19, grpunique) live 72b3f9d
# round 23 (2026-10-19): nested-table (@@JSON) columns - no checklist filter, stats count the tables, a sub-cell
# filters in its sub-column, the cell around the table offers no value (live offers Filter to "@@JSON[{...")
NEW_R23 = {'L-mnest-nestNoFilter', 'L-mnest-nestStats', 'L-mnest-nestSubOpens', 'L-mnest-nestSubFilter', 'L-mnest-nestPadOpens', 'S-helpStats'}   # live e44fe71
# round 24 (2026-10-19): a linked sub-cell (fi-epa-c) opens the menu and filters by its text
NEW_R24 = {'L-mnest-nestLinkOpens', 'L-mnest-nestLinkFilter'}   # live a34b30e
# round 25 (2026-10-19): the way to the browser's menu (Shift, a second right-click), the link items gone, a footer
NEW_R25 = {'L-mnest-nestLinkOpens', 'L-mnest-nestLinkFoot', 'L-mnest-nativeShift', 'L-mnest-nativeSecond', 'L-mnest-nativeSecondCell'}   # live a04520b
# round 26 (2026-10-19): the Duplicates line (statsAllUnique reads it too)
NEW_R26 = {'L-mflat-statsDup', 'L-mflat-statsAllUnique'}   # live 04e78f3
NEW_R30 = {'L-mnest-nestRowHeight', 'L-mnest-nestRowHeightFlips'}   # live 7482049
# (round 31) the item reads the state in force, not a stale checkbox (both checks start from a stale one)
NEW_R31 = {'L-mnest-nestRowHeight', 'L-mnest-nestRowHeightFlips'}
# (2026-10-20, grpauto + grpmenu) the layout from the group count; a group's own menu. The guards describe
# what live already does: few groups Stacked (and still Stacked at exactly 8), a snippet's bare group_by
# keeps the layout, a comparison's groups and the All groups bar keep the browser's menu.
GRP_GUARDS = {'L-mauto-autoFew', 'L-mauto-boundary8', 'L-mauto2-triggerBare', 'L-ggmenu-gmCompareNative', 'L-ggmenu-gmTotalNative'}
NEW_GRP = {'L-%s-%s' % (s, c) for s in ('mauto', 'mauto2', 'ggmenu', 'gglist') for c in CHK[s]} - GRP_GUARDS | {'S-helpGroups'}   # live 4662e17
# (2026-10-20, grpsweep) the final sweep: no auto List where List cannot be drawn (a narrow window), a radio
# picked in a cancelled dialog is not a later trigger's choice. (Text selected in a band was dropped: bands are
# user-select: none, so there is never any.)
NEW_SWEEP1 = {'L-mauto2-cancelledPick', 'L-mauto2-narrowStacked', 'S-helpGroupsSweep'}   # live fbf79b7
# (2026-10-20, grpsweep 2, after an independent review) Show only keeps every value of the group, an auto
# grouping clears a choice left behind, a layout set without a pick is a choice only when List, a stale Undo
# does nothing, a List row's notes select the group first, the keyboard's switch to Stacked keeps a focus
NEW_SWEEP2 = {'L-ggfmt-fmtOnlyAll', 'L-mautostale-staleChoice', 'L-mauto2-implicitStacked', 'L-ggmenu-gmUndoStale',
              'L-gglist-glNoteDrawn', 'L-gglist-glKbdStackFocus', 'S-helpOnlyValues'}   # live f4342ec
# (2026-10-20, notefit; user on jjornl) Fit on the Notes column measures the note's own box and the button's row:
# live measures the note as one line of text (grow / compact / spill far too wide or cut) and the button's icon,
# count and note as lines of their own (short notes cut)
NEW_NOTEFIT = {'L-mfitnote-' + c for c in CHK['mfitnote']}   # live 96b8f66
# (2026-10-20, mutfix) nothing is staged: every round above is live, so --control holds live to every check
# (NEW = NEW_NOTEFIT left it red on exactly those 4 since their deploy). The next round names its own NEW.
NEW_SET_R33_BASE = set()
# (round 33) Column widths list (fit, Fit to page, resets) up the menu, row height on every column, the
# Reset list one Clear all customizations item; reshaped checks fail on live too
NEW = {'L-mopts-fitItem', 'L-mopts-resetItem', 'L-mopts-resets', 'L-mopts-fitPage', 'L-mopts-fitPageUndo', 'L-mmore-resetCol',
       'L-msubs-topOrder', 'L-msubs-arrows', 'L-msubs-resetList', 'L-msubs-clearPanel', 'L-mnum-numItems', 'L-mnum-numResets',
       'L-mflat-itemsAll', 'L-mnest-nestRowHeightPlain', 'S-helpSubs', 'S-helpResetAll', 'S-helpRowHeight', 'S-helpMore'}
# (2026-10-24, hlhead; round 33 is live) Highlight... in the header menu - hlNotNum / hlNotRestricted hold on live (guards)
NEW = {'L-mhl-%s' % c for c in CHK['mhl'] if c not in ('hlNotNum', 'hlNotRestricted')}
# (2026-10-25, nestgb; hlhead is LIVE since 75458b7: its mhl checks are old ones now) Group by on a nested-table column is a list
# of its tables' columns (live: the plain item, a grouping by the whole column); ngbPlain and ngbDigitSafe hold on live (guards)
NEW = {'L-mnestgb-%s' % c for c in CHK['mnestgb'] if c not in ('ngbPlain', 'ngbDigitSafe')} | {'L-ggnest-%s' % c for c in CHK['ggnest']} | {'S-helpNestGroup'}
NEW = set()   # (nestgb is LIVE since 3c820e7, 2026-10-25: its checks are old ones now; the next round names its own NEW)
# (2026-10-25, nestgb2) the group band menu's lists and the status bar's grouping chip name no nested-table column and list its
# tables' columns at the top level (live: the column itself, no sub-column); nbInnerNone, nbHiddenNot and ncPlain hold on live (guards)
NEW = {'L-gnnestbd-%s' % c for c in CHK['gnnestbd'] if c not in ('nbInnerNone', 'nbHiddenNot')} | {'L-gchipnest-%s' % c for c in CHK['gchipnest'] if c != 'ncPlain'} | {'S-helpNestBand'}
NEW = set()   # (nestgb2 is LIVE since 3249bc4, 2026-10-25: its checks are old ones now)
# (2026-10-25, nestcopy) a nested-table column's Nested columns section (Group by and Copy distinct values per column of its tables):
# mnestgb / ggnest reshaped (live has nestgb's flyout); nsPlain and nsDigitSafe hold on live (guards). nestgb2's set above stays.
NEW = NEW | {'L-mnestgb-%s' % c for c in CHK['mnestgb'] if c not in ('nsPlain', 'nsDigitSafe')} | {'L-ggnest-%s' % c for c in CHK['ggnest']} | {'S-helpNestGroup'}
NEW = NEW - ({'L-mnestgb-%s' % c for c in CHK['mnestgb']} | {'L-ggnest-%s' % c for c in CHK['ggnest']} | {'S-helpNestGroup'})   # (nestcopy is LIVE since 934d195, 2026-10-25: old checks now; nestgb2's set above stays)
# (2026-10-25, neststats) Column stats per column of a nested-table column's tables: nsStats / nsStatsFilter new, nsColList /
# nsNone / nsClipOff reshaped (the list gains Column stats; the greyed line's reason; the stats stay where Clipboard is hidden)
NEW = NEW | {'L-mnestgb-%s' % c for c in ('nsColList', 'nsNone', 'nsClipOff', 'nsStats', 'nsStatsFilter', 'nsStatsTables')} | {'L-ggnest-gnStatsGrouped', 'S-helpNestStats'}
NEW = NEW - ({'L-mnestgb-%s' % c for c in ('nsColList', 'nsNone', 'nsClipOff', 'nsStats', 'nsStatsFilter', 'nsStatsTables')} | {'L-ggnest-gnStatsGrouped', 'S-helpNestStats'})   # (neststats is LIVE since 9e27a25, 2026-10-26: old checks now)
NEW = NEW - {'L-mnestgb-nsListThrows'}   # (2026-10-25, digitcol) a guard: the picker's list throwing (a stub) - holds on live
# (2026-10-26, cstat) Column stats in the grouped view count the rows a search typed there keeps, each row once (live: every
# row - it reads the flat table, which that search never marks); csAll and csBefore hold on live (guards)
NEW = NEW | {'L-ggstat-%s' % c for c in CHK['ggstat'] if c not in ('csAll', 'csBefore')}
NEW = NEW - {'L-ggstat-%s' % c for c in CHK['ggstat']}   # (cstat is LIVE since 12bbda7, 2026-10-26: old checks now)
# (2026-10-27, copymenu) the menu's copies as ONE list, Copy: the new scenarios (cmValue, cmName, cmNumHead and cmStaleSql hold
# on live: guards) and the checks of the old top level that change shape with it (the Copy list where its items were)
COPYM_GUARDS = {'L-mcopym-cmValue', 'L-mcopym-cmName', 'L-mcopym-cmNumHead'}
NEW_COPYM = ({'L-%s-%s' % (s, c) for s in ('mcopym', 'ggcopym') for c in CHK[s]} - COPYM_GUARDS) | {
    'L-mflat-itemsAll', 'L-mcopy-copyItem', 'L-mcell-cellOpens', 'L-mnest-nestSubOpens', 'L-mnest-nestPadOpens', 'L-msubs-topOrder',
    'L-msubs-arrows', 'L-msubs-showLabel', 'L-mnestgb-nsPlain', 'S-helpCopyMenu'}
NEW = NEW | NEW_COPYM
NEW = NEW - NEW_COPYM   # (copymenu is LIVE since a8aabf9, 2026-10-27: old checks now)
# (2026-10-27, copymenu 2; the user: "remove the SQL copy options in the right click menu and replace with 'Link to this view',
# with the tooltip explaining") no For SQL in any list (cmDistinct, cmNestNoSql: live a8aabf9 has it), Link to this view where
# the page can make a view link (cmViewLink); cmViewLinkNone holds on live (a guard); the help's rows reshaped, and the
# view link topic names the right-click route (S-helpVlMenu)
NEW_COPYM2 = {'L-mcopym-cmDistinct', 'L-mcopym-cmNestNoSql', 'L-mcopym-cmViewLink', 'S-helpCopyMenu', 'S-helpVlMenu'}
NEW = NEW | NEW_COPYM2
MUTANTS = {
    # --- (2026-10-27, copymenu) the Copy list: a cell's never placed (it lands at the heading's spot); always a list, an item
    # alone too; the first copy alone in its place; no This row; a hidden column, '#' copied; lines not indented; a nested table
    # as its text; a toggle as 1 / 0; a heading's list at the foot of the column's tools
    'cm-noslot': ([('menu', "            cellCps.push(rowCopyItem('copyRow', function () { return gridRowLines(th, cell.td); }));\n            items.push(copySlot);\n",
                   "            cellCps.push(rowCopyItem('copyRow', function () { return gridRowLines(th, cell.td); }));\n")], ['L-mcopym-cmCell', 'L-mcopym-cmClipOff'], ['mcopym']),
    'cm-noone': ([('menu', "        if (list.length === 1) { return shortCopy(list[0], list[0].long || list[0].label); }", "        if (false) { return shortCopy(list[0], list[0].long || list[0].label); }")],
                 ['L-mcopym-cmClipOff', 'L-mcopym-cmNumRow', 'L-mnestgb-nsSection'], ['mcopym', 'mnestgb']),
    'cm-first': ([('menu', "        if (list.length === 1) { return shortCopy(list[0], list[0].long || list[0].label); }", "        if (true) { return shortCopy(list[0], list[0].long || list[0].label); }")],
                 ['L-mcopym-cmCell', 'L-mcopym-cmList', 'L-mcopym-cmHead', 'L-ggcopym-gcList'], ['mcopym', 'ggcopym']),
    'cm-norow': ([('menu', "            cellCps.push(rowCopyItem('copyRow', function () { return gridRowLines(th, cell.td); }));\n            items.push(copySlot);\n", "            items.push(copySlot);\n")],
                 ['L-mcopym-cmList', 'L-mcopym-cmRow', 'L-mcopym-cmNumRow', 'L-ggcopym-gcList', 'L-ggcopym-gcRow'], ['mcopym', 'ggcopym']),
    'cm-hidden': ([('menu', "            if (name === null || name === '#' || !shown(h) || !c) { return; }", "            if (name === null || name === '#' || !c) { return; }")], ['L-mcopym-cmRowLayout'], ['mcopym']),
    'cm-rownum': ([('menu', "            if (name === null || name === '#' || !shown(h) || !c) { return; }", "            if (name === null || !shown(h) || !c) { return; }")],
                  ['L-mcopym-cmRow', 'L-mcopym-cmNumRow', 'L-ggcopym-gcRow'], ['mcopym', 'ggcopym']),
    'cm-indent': ([('menu', "        out.push(label + ': ' + String(v).replace(/\\r?\\n/g, '\\n  '));", "        out.push(label + ': ' + String(v));")], ['L-mcopym-cmRowLines'], ['mcopym']),
    'cm-nesttext': ([('menu', "        return box ? nestedRows(box) : cellText(c);", "        return cellText(c);")], ['L-mcopym-cmNestRow'], ['mcopym']),
    'cm-toggle': ([('menu', "            if (jv === '1' || jv === '0') { return jv === '1' ? 'Yes' : 'No'; }", "            if (jv === '1' || jv === '0') { return jv; }")], ['L-mcopym-cmJournal'], ['mcopym']),
    # (2026-11-17) cm-headpos RETIRED: since 766f5e9 (2026-10-27, copymenu 3) every menu carries the copy slot (a heading's goes
    # into `look`: "if (items.indexOf(copySlot) < 0) { look.push(copySlot); }"), so the use.unshift() fallback it edited is never
    # reached and the mutant changes nothing (it stayed green on L-mcopym-cmHead). The heading's place is cm-headlow's now.
    # 'cm-headpos': ([('menu', "        else if (cpList.length) { use.unshift(copyEntry('copyMenu', cpList)); }", "        else if (cpList.length) { use.push(copyEntry('copyMenu', cpList)); }")], ['L-mcopym-cmHead'], ['mcopym']),
    # --- (copymenu 2) Link to this view: none; offered where the page cannot make one; no title; running nothing; no separator
    'cm-novl': ([('menu', "        if (vlOk && cpList.length) {", "        if (false) {")], ['L-mcopym-cmViewLink'], ['mcopym']),
    'cm-vlalways': ([('menu', "VL.available() === true; } catch (eVL) { vlOk = false; }", "true; } catch (eVL) { vlOk = false; }")], ['L-mcopym-cmViewLinkNone'], ['mcopym']),
    # (2026-11-17) cm-vltitle, cm-vlrun re-anchored to the Copy list's own push (the one after a separator): menufix (2026-11-03)
    # added a second, bare push for the '#' heading with the same words
    'cm-vltitle': ([('menu', "cpList.push('-', { act: 'copyViewLink', label: 'Link to this view', long: 'Copy a link to this view', title: VIEWLINK_TITLE, run:", "cpList.push('-', { act: 'copyViewLink', label: 'Link to this view', long: 'Copy a link to this view', run:")], ['L-mcopym-cmViewLink'], ['mcopym']),
    'cm-vlrun': ([('menu', "cpList.push('-', { act: 'copyViewLink', label: 'Link to this view', long: 'Copy a link to this view', title: VIEWLINK_TITLE, run: function () { VL.copy(); } });",
                   "cpList.push('-', { act: 'copyViewLink', label: 'Link to this view', long: 'Copy a link to this view', title: VIEWLINK_TITLE, run: function () { } });")], ['L-mcopym-cmViewLink'], ['mcopym']),
    'cm-vlsep': ([('menu', "            cpList.push('-', { act: 'copyViewLink'", "            cpList.push({ act: 'copyViewLink'")], ['L-mcopym-cmViewLink'], ['mcopym']),
    # --- (copymenu 3) the Copy list without its heading; a heading's Copy back below, with Group by
    'cm-nohead': ([('menu', "items: function () { return [{ heading: 'Copy' }].concat(list); } };", "items: function () { return list; } };")], ['L-mcopym-cmHeadRow'], ['mcopym']),
    'cm-headlow': ([('menu', "        if (items.indexOf(copySlot) < 0) { look.push(copySlot); }\n", "")], ['L-mcopym-cmHeadPlace', 'L-mcopym-cmHeadNoFilter'], ['mcopym']),
    'cm-headalign': ([('menu', "        if (hd && fi && hd.classList.contains('pnb-hm-head') && fi.classList.contains('pnb-hm-item')) {", "        if (false) {")], ['L-mcopym-cmHeadAlign'], ['mcopym']),
    # the keyboard: ArrowRight opens no list (the Copy list's from a cell)
    'cm-kbd': ([('menu', "        else if (k === 'ArrowRight' && opens) { activate(it[i]); }\n", "")], ['L-mcopym-cmKbd'], ['mcopym']),
    # --- (2026-10-26, cstat) the grouped view's rows: the flat table's alone (live's reading); every copy of a row; the first copy
    # though a later one is kept; the last copy though hidden; one reader on the flat rows (a journal column's counts; every other one's)
    'cs-flat': ([('main', "        if (!$('#groupedResultsContainer').is(':visible')) return document.querySelectorAll('#resultsTable > tbody > tr');",
                  "        if (true) return document.querySelectorAll('#resultsTable > tbody > tr');")],
                ['L-ggstat-csCount', 'L-ggstat-csNum', 'L-ggstat-csJournal', 'L-ggstat-csOnce', 'L-ggstat-csShownCopy'], ['ggstat']),
    'cs-copies': ([('main', "        return Array.from(byIdx.values());", "        return Array.prototype.slice.call(all);")], ['L-ggstat-csOnce'], ['ggstat']),
    'cs-firstcopy': ([('main', "            if (!had || (had.classList.contains('search-hidden') && !all[i].classList.contains('search-hidden'))) byIdx.set(idx, all[i]);",
                       "            if (!had) byIdx.set(idx, all[i]);")], ['L-ggstat-csShownCopy'], ['ggstat']),
    'cs-lastcopy': ([('main', "            if (!had || (had.classList.contains('search-hidden') && !all[i].classList.contains('search-hidden'))) byIdx.set(idx, all[i]);",
                      "            byIdx.set(idx, all[i]);")], ['L-ggstat-csShownCopy'], ['ggstat']),
    'cs-jrnflat': ([('main', "        var rows = _pnbColStatsRows(), seen = new Set(), n = 0, empty = 0, on = 0, notes = 0, kind = '';",
                     "        var rows = document.querySelectorAll('#resultsTable > tbody > tr'), seen = new Set(), n = 0, empty = 0, on = 0, notes = 0, kind = '';")],
                   ['L-ggstat-csJournal'], ['ggstat']),
    'cs-profflat': ([('main', "        var rows = _pnbColStatsRows(), freq = new Map(), n = 0, empty = 0, nested = 0, subRows = 0;",
                      "        var rows = document.querySelectorAll('#resultsTable > tbody > tr'), freq = new Map(), n = 0, empty = 0, nested = 0, subRows = 0;")],
                    ['L-ggstat-csCount', 'L-ggstat-csNum', 'L-ggstat-csOnce', 'L-ggstat-csShownCopy'], ['ggstat']),
    # --- (2026-10-25, nestgb2) the band menu's lists: no nested tables' columns; the nested-table column listed too; its tables'
    # columns at every level; a name two tables share twice; Other column... promising nested fields at every level; a hidden
    # column's tables read; a pick that adds a level instead of regrouping this one
    'nb-nonest': ([('menu', "        if (nest.length) {\n            if (items.length) { items.push('-'); }\n", "        if (false) {\n            if (items.length) { items.push('-'); }\n")],
                  ['L-gnnestbd-nbTopList', 'L-gnnestbd-nbDedupe', 'L-gnnestbd-nbPick', 'L-gnnestbd-nbPickTick', 'L-gnnestbd-nbUndo', 'L-gnnestbd-nbKbd'], ['gnnestbd']),
    'nb-parent': ([('menu', "                    nest.push(gmColumnItem(info, mode, subs[j], subs[j]));\n                }\n                continue;\n",
                    "                    nest.push(gmColumnItem(info, mode, subs[j], subs[j]));\n                }\n")], ['L-gnnestbd-nbNoParent'], ['gnnestbd']),
    'nb-deep': ([('menu', "                for (var j = 0; outer && j < subs.length; j++) {", "                for (var j = 0; j < subs.length; j++) {")], ['L-gnnestbd-nbInnerNone'], ['gnnestbd']),
    # (2026-11-26, nestqual) nb-dedupe / nc-dedupe re-anchored: since jsonsweep2 U2 (e42ff7e, 2026-11-19) a name two tables share is
    # PARENT.KEY in each table's list (main.js _pnbNestQualify's byCol), so the lists' own dedupe (nestSeen) never meets a twin and
    # both mutants had gone equivalent. Now the qualification undone: each list gets one pooled bare SUB_NAME again.
    'nb-dedupe': ([('main', "        for (C in byCol) outB[C] = byCol[C].map(function (n) { return (q[C] && q[C][n]) ? C + '.' + n : n; });", '        for (C in byCol) outB[C] = byCol[C].slice();')],
                  ['L-gnnestbd-nbDedupe', 'L-gnnestbd-nbTopList'], ['gnnestbd']),
    'nb-title': ([('menu', "'Configure grouping: hidden columns, date and number ranges' + (outer ? ', nested fields' : '')", "'Configure grouping: hidden columns, date and number ranges, nested fields'")],
                 ['L-gnnestbd-nbOtherTitle'], ['gnnestbd']),
    'nb-hidden': ([('menu', "subs = (nf && shown(t)) ? nf(c) : null;", "subs = nf ? nf(c) : null;")], ['L-gnnestbd-nbHiddenNot', 'L-gnnestbd-nbHiddenList'], ['gnnestbd']),
    'nb-regroup': ([('menu', "            l[d] = c;\n", "            l.splice(d + 1, 0, c);\n")], ['L-gnnestbd-nbPick'], ['gnnestbd']),
    # --- (2026-10-25, nestgb2) the chip: the nested-table column's button back; no nested tables' columns; a shared name twice;
    # no heading over them; their buttons grouping by the nested-table column
    'nc-parent': ([('main', "                    });\n                    return;\n                }\n                var label = $(this).clone()", "                    });\n                }\n                var label = $(this).clone()")],
                  ['L-gchipnest-ncNoParent'], ['gchipnest']),
    'nc-nonest': ([('main', "            if (nest.length) cols = cols.concat([{ head: 'Nested table columns' }], nest);", "            if (false) cols = cols.concat([{ head: 'Nested table columns' }], nest);")],
                  ['L-gchipnest-ncNestList', 'L-gchipnest-ncPick', 'L-gchipnest-ncActive'], ['gchipnest']),
    'nc-dedupe': ([('main', "        for (C in byCol) outB[C] = byCol[C].map(function (n) { return (q[C] && q[C][n]) ? C + '.' + n : n; });", '        for (C in byCol) outB[C] = byCol[C].slice();')], ['L-gchipnest-ncNestList'], ['gchipnest']),   # (nestqual, as nb-dedupe)
    'nc-head': ([('main', "                if (c.head) { $('<div class=\"sb-pop-h\"></div>').toggleClass('sb-mt', cols[0] !== c).text(c.head).appendTo($list); return; }",
                  "                if (c.head) { return; }")], ['L-gchipnest-ncNestList'], ['gchipnest']),
    'nc-token': ([('main', "nest.push({ colname: String(s), label: String(s) });", "nest.push({ colname: String(colname), label: String(s) });")], ['L-gchipnest-ncPick'], ['gchipnest']),
    # --- (2026-10-25, nestcopy) the Nested columns section: none drawn; the whole column's Copy distinct values kept; its plain Group
    # by kept; the column's own list without its name on top; no greyed line where nothing is listed; no tick; no "instead"; a
    # Group by that groups by nothing; one only from the flat table; the ticked one regrouping when picked again; Copy's option
    # without its nested data (the copy reads the plain column); Other... not choosing it. (v2, the review) the names read by
    # drawing every lazy cell (Copy's own plan); no screen reader name; group mode's case on Group by; no section where neither
    # engine names a column; Copy distinct values where the report hides Clipboard (the nested ones; a plain column's; the copy
    # itself); a tall menu not scrolled to the keyboard's item
    'ns-nosection': ([('menu', "        if (nsec) { items.push('-'); items = items.concat(nsec); }   // (2026-10-25, nestcopy) the Nested columns section\n", "")],
                     ['L-mnestgb-nsSection', 'L-mnestgb-nsNone'], ['mnestgb']),
    'ns-keepcopy': ([('menu', "        if (clipOff || canCopyN) { use = use.filter(function (u) { return u.act !== 'copy'; }); }\n", "")],
                    ['L-mnestgb-nsSection', 'L-mnestgb-nsNone', 'L-mnestgb-nsNoRaw', 'L-mnestgb-nsClipOff'], ['mnestgb']),
    'ns-plaingb': ([('menu', "        if (nsub) { canGroup = false; }\n", "")], ['L-mnestgb-nsSection'], ['mnestgb']),
    'ns-heading': ([('menu', "        var A = api(), items = [{ heading: label }];", "        var A = api(), items = [];")], ['L-mnestgb-nsColList', 'L-mnestgb-nsCase'], ['mnestgb']),
    'ns-none': ([('menu', "            out.push({ act: 'nestnone',", "            if (false) out.push({ act: 'nestnone',")], ['L-mnestgb-nsNone', 'L-mnestgb-nsNoRaw'], ['mnestgb']),
    'ns-tick': ([('menu', "checked: mine,\n                title: 'A row joins", "checked: false,\n                title: 'A row joins")], ['L-mnestgb-nsGroupedTick', 'L-ggnest-gnTick'], ['mnestgb', 'ggnest']),
    'ns-instead': ([('menu', "label: 'Group by ' + label + (grouped && !mine ? ' instead' : ''),", "label: 'Group by ' + label,")],
                   ['L-mnestgb-nsGroupedTick', 'L-ggnest-gnSection', 'L-ggnest-gnKbdOpens'], ['mnestgb', 'ggnest']),
    'ns-run': ([('menu', "                run: function () { if (!mine) { window.Penumbra.groupByColumn(e.g); } } }", "                run: function () { } }")],
               ['L-mnestgb-nsGroups'], ['mnestgb']),
    'ns-flatonly': ([('menu', "if (!mine) { window.Penumbra.groupByColumn(e.g); }", "if (!gcol) { window.Penumbra.groupByColumn(e.g); }")],
                    ['L-mnestgb-nsRegroup', 'L-ggnest-gnKbdPick'], ['mnestgb', 'ggnest']),
    'ns-again': ([('menu', "                run: function () { if (!mine) { window.Penumbra.groupByColumn(e.g); } } }", "                run: function () { window.Penumbra.groupByColumn(e.g); } }"),
                  ('main', "            if ($(document.body).hasClass('group-mode-active') && (actualCol === String(currentGroupingColumn)\n                || (_gbJn !== null && _gbJn === window.Penumbra.journalShownName(currentGroupingColumn)))) return;", "")],   # (2026-11-17) $(document.body): 68221c5
                 ['L-ggnest-gnTickNoop'], ['ggnest']),
    'ns-copyplain': ([('main', "        var $opt = $('<option></option>').attr({ value: name, 'data-nested-parent': String(col), 'data-nested-sub': String(sub), 'data-nested-colid': th.getAttribute('data-column'), 'data-nested-mapkey': String(col).toUpperCase() }).text(name);",
                       "        var $opt = $('<option></option>').attr({ value: name }).text(name);")],
                     ['L-mnestgb-nsCopy', 'L-mnestgb-nsKbdCopy', 'L-ggnest-gnCopyGrouped'], ['mnestgb', 'ggnest']),
    'ns-other': ([('main', "            $('#copyColumnSelector').val(name);\n            setTimeout(function () { $('#copyDelimiterInput').focus().select(); }, 60);",
                   "            setTimeout(function () { $('#copyDelimiterInput').focus().select(); }, 60);")], ['L-mnestgb-nsCopyOther'], ['mnestgb']),
    'ns-draw': ([('main', "        var subs = _pnbNestCopyKeys(_pnbNestCopyRows(), String(col || '').toUpperCase());\n        return subs.length ? subs : null;\n",
                  "        var p = getNestedColumnPlan().filter(function (x) { return String(x.parentName) === String(col); })[0];\n        return p ? p.subNames : null;\n")],
                ['L-mnestgb-nsNoDraw'], ['mnestgb']),
    'ns-aria': ([('menu', "label: label, aria: 'Nested column ' + label, sub: true,", "label: label, sub: true,")], ['L-mnestgb-nsAria'], ['mnestgb']),
    'ns-case': ([('menu', "label: 'Group by ' + label + (grouped", "label: 'Group by ' + e.g + (grouped")], ['L-mnestgb-nsCase'], ['mnestgb']),
    'ns-raw': ([('menu', "csub = canCopyN ? (A.nestedCopyFields(col) || []) : null;", "csub = canCopyN ? A.nestedCopyFields(col) : null;")], ['L-mnestgb-nsNoRaw'], ['mnestgb']),
    'ns-clip': ([('menu', "        if (e.c && !clipOff) {", "        if (e.c) {")], ['L-mnestgb-nsClipOff'], ['mnestgb']),   # (re-anchored, neststats)
    # --- (2026-10-25, neststats) no Column stats in a column's list; the stats over every row (the filter's ignored); none where
    # Clipboard is hidden; the heading the column's own (the rows the filter keeps, not its tables')
    'ns-stats': ([('menu', "        if (typeof A.nestedValues === 'function') {\n            var statsMemo = null;", "        if (false) {\n            var statsMemo = null;")],
                 ['L-mnestgb-nsStats', 'L-mnestgb-nsColList'], ['mnestgb']),
    'ns-statsall': ([('main', "        var kept = _pnbHlRowsKept(), vals = [], tables = 0;", "        var kept = masterRowData.slice(), vals = [], tables = 0;")],
                    ['L-mnestgb-nsStatsFilter', 'L-ggnest-gnStatsGrouped'], ['mnestgb', 'ggnest']),   # (re-anchored, the review)
    # (the review) the flat rows alone (a search typed while grouped marks the grouped rows); the stale-main.js guard gone; a
    # value that is a table counted as a value
    'ns-statsflat': ([('main', "        var kept = _pnbHlRowsKept(), vals = [], tables = 0;",
                       "        var kept = Array.prototype.map.call(document.querySelectorAll('#resultsTable > tbody > tr:not(.search-hidden)'), function (tr) { return masterRowData[_pnbLazyRowIndex(tr)]; }).filter(Boolean), vals = [], tables = 0;")],
                     ['L-ggnest-gnStatsGrouped'], ['ggnest']),
    'ns-stale': ([('menu', "nested && (!clipOff || typeof A.nestedValues === 'function') && typeof", "nested && typeof")], ['L-mnestgb-nsStaleNoEmpty'], ['mnestgb']),
    'ns-statstables': ([('menu', "                    if (tabs) { list.splice(1, 0, { info: 'With a table', value: tabs.toLocaleString() }); }\n", "")], ['L-mnestgb-nsStatsTables'], ['mnestgb']),
    'ns-statsclip': ([('menu', "        if (typeof A.nestedValues === 'function') {\n            var statsMemo = null;", "        if (!clipOff && typeof A.nestedValues === 'function') {\n            var statsMemo = null;")],
                     ['L-mnestgb-nsClipOff'], ['mnestgb']),
    'ns-statshead': ([('menu', "                    list[0] = { heading: 'Over the ' + all", "                    if (false) list[0] = { heading: 'Over the ' + all")],
                     ['L-mnestgb-nsStats', 'L-mnestgb-nsStatsFilter'], ['mnestgb']),   # (re-anchored, the review)
    'ns-clipplain': ([('menu', "        if (clipOff || canCopyN) { use =", "        if (canCopyN) { use =")], ['L-mnestgb-nsClipOff'], ['mnestgb']),
    'ns-clipmain': ([('main', "        if (document.body.classList.contains('restrict-clipboard')) return false;\n        var subs = penumbraHeaderNestedCopyFields(col), th = null;\n",
                      "        var subs = penumbraHeaderNestedCopyFields(col), th = null;\n")], ['L-mnestgb-nsClipOff'], ['mnestgb']),
    'ns-scroll': ([('menu', "        else if (typeof it[i].scrollIntoView === 'function') { try { it[i].scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch (eS) { } }\n", "")],
                  ['L-mnestgb-nsKbdScroll'], ['mnestgb']),
    'ns-scrolltop': ([('menu', "        if (i === 0 && sc) { sc.scrollTop = 0; }\n        else if (typeof", "        if (typeof")], ['L-mnestgb-nsKbdScroll'], ['mnestgb']),
    # (v3, the second review) nested names read from a snapshot comparison's rows; the cell's lookup taking a nested table's
    # inner @@JSON copy (the first in document order)
    'ns-cmp': ([('main', " || document.body.classList.contains('snapshot-comparison-active')) return out;", ") return out;")], ['L-mnestgb-nsCmpNone'], ['mnestgb']),
    'ns-inner': ([('main', "        const div = _pnbExportRawJson(cell);   // (jsonsweep N11) a comparison cell: its now value\n", "        const div = cell.querySelector('.raw-json-data');\n")], ['L-mnestgb-nsInnerOwn'], ['mnestgb']),   # (re-anchored 2026-12-06: jsonsweep)
    # --- (2026-10-25, nestgb) main.js: every column taken for a nested table (a plain one loses its items); every nested table's
    # columns on each; sorted by name; the picker's five rows; its list throwing out of the menu; ArrowRight opening nothing
    # (ng-allnested, -own, -order, -five re-anchored 2026-12-06: since jsonsweep, 2026-11-19, the list is read from _pnbNestedScan - its jsonCols say which
    # columns hold a nested table, its byCol their names in the tables' order - and it no longer stops at the tenth row)
    'ng-allnested': ([('main', "        if (!scan.jsonCols.has(C)) return null;\n", "")], ['L-mnestgb-nsPlain'], ['mnestgb']),
    'ng-own': ([('main', "        (scan.byCol[C] || []).forEach(function (k) {\n", "        Object.keys(scan.byCol).reduce(function (a, c) { return a.concat(scan.byCol[c]); }, []).forEach(function (k) {\n")],
               ['L-mnestgb-nsSection'], ['mnestgb']),
    'ng-order': ([('main', "            if (offer[k] !== undefined) { out.push(offer[k]); delete offer[k]; }\n        });\n        return out;\n",
                   "            if (offer[k] !== undefined) { out.push(offer[k]); delete offer[k]; }\n        });\n        return out.sort();\n")], ['L-mnestgb-nsSection'], ['mnestgb']),
    'ng-five': ([('main', "        var cap = Math.min(rows.length, 5000), i = 0;\n", "        var cap = Math.min(rows.length, 5), i = 0;\n")],
                ['L-mnestgb-nsOwnOnly'], ['mnestgb']),
    'ng-nocatch': ([('main', "        } catch (e) { return null; }   // (the picker's own list throws while a column is named in digits: the plain item, as before)\n",
                     "        } catch (e) { throw e; }\n")],
                   ['L-mnestgb-nsListThrows'], ['mnestgb']),   # (2026-10-25, digitcol) a stubbed throw: a column named in digits throws no more
    'ng-kbd': ([('menu', "        else if (k === 'ArrowRight' && opens) { activate(it[i]); }\n", "")],
               ['L-mnestgb-nsKbdOpens', 'L-mnestgb-nsKbdPick', 'L-mnestgb-nsKbdCopy', 'L-ggnest-gnKbdOpens', 'L-gnnestbd-nbKbd'], ['mnestgb', 'ggnest', 'gnnestbd']),
    # --- (2026-10-24, hlhead) Highlight...: no item; the column's whole options instead of its rules alone
    'mh-noitem': ([('menu', "            arrange.push({ act: 'highlight', label: 'Highlight...',", "            if (false) arrange.push({ act: 'highlight', label: 'Highlight...',")], ['L-mhl-hlItem'], ['mhl']),
    'mh-full': ([('main', "            _pnbOpenColOpts(th, !!kbd, { col: col, title: title, back: back, only: 'highlight' });", "            _pnbOpenColOpts(th, !!kbd, { col: col, title: title, back: back });")],
                ['L-mhl-hlAlone'], ['mhl']),
    # (the reviews) from the keyboard, the rules alone: the shared pick - no focus with no rule, Reset with one (Enter there
    # took every rule off); after Reset, the focus nowhere in the popover
    'mh-nofocus': ([('mod', "            if (hlOnly) first = q('[data-sec=\"highlight\"] button:not([disabled])');\n            if (first) { try { first.focus({ preventScroll: true }); } catch (x) { } }\n",
                            "            if (first) { try { first.focus({ preventScroll: true }); } catch (x) { } }\n")],
                   ['L-mhl-hlKbdFocus', 'L-mhl-hlKbdNotReset'], ['mhl']),
    'mh-resetfocus': ([('mod', "            if (hlOnly) first = q('[data-sec=\"highlight\"] button:not([disabled])');   // (2026-10-24) the rules alone: their first button\n", "")],
                      ['L-mhl-hlResetFocus'], ['mhl']),
    # --- (2026-10-20, notefit) the width module: a box's own width / max-width, a flex row's items side by side
    'j-notewidth': ([('colw', "            if (v && v.unit === 'px') { w = bb ? Math.max(v.value, e) : v.value + e; need = held ? w : Math.max(w, need); }\n", "")],
                    ['L-mfitnote-noteGrow'], ['mfitnote']),
    'j-notemax': ([('colw', "        if (held && LEN.test(st.maxWidth)) { w = px(st.maxWidth); need = Math.min(need, bb ? Math.max(w, e) : w + e); }\n", "")],
                  ['L-mfitnote-noteCompact'], ['mfitnote']),
    'j-noterow': ([('colw', "        var row = /flex$/.test(es.display) && !/column/.test(es.flexDirection), items = 0;", "        var row = false, items = 0;")],
                  ['L-mfitnote-noteShort', 'L-mfitnote-noteGrow'], ['mfitnote']),
    'j-noteheld': ([('colw', "        var held = !/^(nowrap|pre)$/.test(st.whiteSpace) || st.overflowX !== 'visible';", "        var held = true;")],
                   ['L-mfitnote-noteSpill'], ['mfitnote']),
    'j-noteown': ([('colw', "        if (/^table/.test(st.display)) { return need; }", "        return need;")],
                  ['L-mfitnote-noteGrow', 'L-mfitnote-noteCompact'], ['mfitnote']),
    # --- (2026-10-20, grpauto) main.js: the layout from the group count
    'm-autocount': ([('main', "        var want = (n > PENUMBRA_GROUP_AUTO_STACKED_MAX && canList) ? 'list' : 'stacked';", "        var want = (n >= PENUMBRA_GROUP_AUTO_STACKED_MAX && canList) ? 'list' : 'stacked';")], ['L-mauto-boundary8'], ['mauto']),
    # (sweep) List where it cannot be drawn: a narrow window keeps the count's List nobody sees
    'm-canlist': ([('main', "        var want = (n > PENUMBRA_GROUP_AUTO_STACKED_MAX && canList) ? 'list' : 'stacked';", "        var want = (n > PENUMBRA_GROUP_AUTO_STACKED_MAX) ? 'list' : 'stacked';")], ['L-mauto2-narrowStacked'], ['mauto2']),
    'm-autooff': ([('main', "        if (!n) return;\n        var canList", "        return;\n        var canList")], ['L-mauto-autoMany', 'L-mauto-boundary9'], ['mauto']),   # (re-anchored, sweep 2)
    # the count decided again by every grouped search: the narrowed filter flips List back to Stacked
    'm-autosearch': ([('main', "                _groupLayoutNotify('groupedSearched');   // the List layout follows the search (2026-10-03, grplist)\n",
                       "                _groupLayoutNotify('groupedSearched');   // the List layout follows the search (2026-10-03, grplist)\n                _groupApplyAutoLayout();\n")],
                     ['L-mauto-filterNoFlip'], ['mauto']),
    # (2026-11-17) m-chosenon, m-chosenoff, m-ungroupkeep, m-samecol, m-gmrestrict (and ns-again) re-anchored: 68221c5 (2026-11-11, the
    # selector sweep) wrote $('body') as $(document.body) in main.js
    'm-chosenon': ([('main', "                !(_groupLayoutChosen && $(document.body).hasClass('group-mode-active')), true);", "                true, true);")], ['L-mauto-chosenSticks'], ['mauto']),
    'm-chosenoff': ([('main', "                !(_groupLayoutChosen && $(document.body).hasClass('group-mode-active')), true);", "                false, true);")], ['L-mauto-autoMany', 'L-mauto-redecides'], ['mauto']),
    'm-ungroupkeep': ([('main', "        _groupLayoutChosen = false;   // (grpauto) the next grouping starts unchosen\n        currentGroupLimit = null;\n        $(document.body).removeClass('group-mode-active');\n        // applyPagination()",
                        "        currentGroupLimit = null;\n        $(document.body).removeClass('group-mode-active');\n        // applyPagination()")], ['L-mauto-ungroupResets'], ['mauto']),
    'm-samecol': ([('main', "            if ($(document.body).hasClass('group-mode-active') && (actualCol === String(currentGroupingColumn)", "            if ((actualCol === String(currentGroupingColumn)")], ['L-mauto-sameAgain'], ['mauto']),
    'm-staleform': ([('main', "                limit: currentGroupLimit || null,\n",
                      "                limit: _groupNormalizeLimit({ n: $('#groupLimitN').val(), dir: $('#groupLimitDir').val(), other: $('#groupLimitOther').is(':checked'), minRows: $('#groupLimitMinRows').val() }),\n")],
                    ['L-mauto-staleForm'], ['mauto']),
    'm-gmchosen': ([('main', "window.Penumbra.cards.canBoard())) return false;\n            _groupLayoutChosen = true;\n", "window.Penumbra.cards.canBoard())) return false;\n")], ['L-mauto-chosenSticks'], ['mauto']),   # (re-anchored, bdlay: the group menu's switch takes Board)
    # (re-anchored, sweep 2) every dialog Apply chooses
    'm-dialogchooses': ([('main', "        else if (_groupLayoutPicked) _groupLayoutChosen = true;\n        else if (currentGroupLayout !== _layoutWas) _groupLayoutChosen = (currentGroupLayout !== 'stacked');\n",   # (re-anchored, bdlay)
                          "        else _groupLayoutChosen = true;\n")], ['L-mauto2-dialogKeepsAuto'], ['mauto2']),
    # --- (2026-10-20, grpsweep 2)
    # (2026-12-06: both places at once. Since f5ee476, 2026-11-26, a grouping dropped because its column is gone forgets the choice itself)
    'm-autoreset': ([('main', "        if (_auto) _groupLayoutChosen = false;\n", "        if (_auto) { }\n"),
                     ('main', "                                _groupLayoutChosen = false;\n                                currentGroupLimit = null;\n                                $(document.body).removeClass('group-mode-active');\n",
                      "                                currentGroupLimit = null;\n                                $(document.body).removeClass('group-mode-active');\n")], ['L-mautostale-staleChoice'], ['mautostale']),
    'm-implicit': ([('main', "            _groupLayoutChosen = _groupLayoutPicked || currentGroupLayout !== 'stacked'; _groupLayoutPicked = false;", "            _groupLayoutChosen = true; _groupLayoutPicked = false;")],   # (re-anchored, bdlay)
                   ['L-mauto2-implicitStacked'], ['mauto2']),
    'm-onlyfirst': ([('main', "            for (var i = 0; i < trs.length; i++) {\n                var idx = _pnbLazyRowIndex(trs[i]), m = (idx >= 0 && masterRowData) ? masterRowData[idx] : null;",
                      "            for (var i = 0; i < trs.length && i < 1; i++) {\n                var idx = _pnbLazyRowIndex(trs[i]), m = (idx >= 0 && masterRowData) ? masterRowData[idx] : null;")],
                    ['L-ggfmt-fmtOnlyAll'], ['ggfmt']),
    'm-undostale': ([('main', "                if (!_gmLive() || _gmLevels().join(',') !== made) return;\n", "")], ['L-ggmenu-gmUndoStale'], ['ggmenu']),
    'j-gmnotesel': ([('menu', "                    if (listOn() && L && typeof L.selectGroup === 'function') { L.selectGroup(w); }\n", "")], ['L-gglist-glNoteDrawn'], ['gglist']),
    'j-gmkbdfocus': ([('menu', "                    if (nm) { try { nm.focus({ preventScroll: true }); } catch (e) { nm.focus(); } }\n", "")], ['L-gglist-glKbdStackFocus'], ['gglist']),
    'm-radiopick': ([('main', "        if (this.checked) _groupLayoutPicked = true;   // (grpauto) a person's pick: the layout becomes theirs at Apply\n", "")], ['L-mauto2-radioPickSticks'], ['mauto2']),
    'm-trigpick': ([('main', "                                _groupLayoutPicked = !!_gbOpts.layout;\n", "                                _groupLayoutPicked = false;\n")], ['L-mauto2-triggerNamedSticks'], ['mauto2']),
    'm-trigauto': ([('main', "                                _groupLayoutPicked = !!_gbOpts.layout;\n",
                     "                                _groupLayoutPicked = !!_gbOpts.layout;\n                                _pnbGroupAutoNext = !_gbOpts.layout;\n")], ['L-mauto2-triggerBare'], ['mauto2']),
    # (sweep) the round-1 line: a bare trigger left a cancelled dialog's radio pick standing
    'm-trigstale': ([('main', "                                _groupLayoutPicked = !!_gbOpts.layout;\n", "                                if (_gbOpts.layout) _groupLayoutPicked = true;\n")], ['L-mauto2-cancelledPick'], ['mauto2']),
    # --- (2026-10-20, grpmenu) main.js: what the group menu runs
    'm-barlast': ([('main', "            sorted.forEach(function (el) { parent.insertBefore(el, after); });", "            sorted.forEach(function (el) { parent.appendChild(el); });")], ['L-ggmenu-gmBarLast'], ['ggmenu']),
    'm-otherlast': ([('main', "                return (oa !== ob) ? (oa ? 1 : -1) : cmp(a, b);", "                return cmp(a, b);")], ['L-ggmenu-gmOtherLast'], ['ggmenu']),
    'm-onlyadds': ([('main', "            p.cols.forEach(function (c, k) { st.sel[c] = p.vals[k]; });", "            p.cols.forEach(function (c, k) { st.sel[c] = (st.sel[c] || []).concat(p.vals[k]); });")], ['L-ggmenu-gmOnlyReplaces'], ['ggmenu']),   # (re-anchored, sweep 2)
    'm-gmask': ([('main', "            if (outer !== String(before.levels[0]) && outer.indexOf(':') === -1 && _pnbGroupAllUnique(outer)", "            if (false && outer !== String(before.levels[0]) && outer.indexOf(':') === -1 && _pnbGroupAllUnique(outer)"),
                 ('main', "            _gmApply($.extend({}, before, { levels: levels }), !_groupLayoutChosen, false);", "            _gmApply($.extend({}, before, { levels: levels }), !_groupLayoutChosen, true);")], ['L-ggmenu-gmUniqueNo'], ['ggmenu']),
    'm-gmrestrict': ([('main', "                restricted: $(document.body).hasClass('restrict-grouping')\n", "                restricted: false\n")], ['L-ggmenu-gmRestricted'], ['ggmenu']),
    # (2026-11-17) re-anchored: the board layout (bdlay) made the reveal the stacked layout's own branch
    'm-gmreveal': ([('main', "                else if (layout === 'stacked') _gmReveal(w);", "                else if (layout === 'stacked') { }")], ['L-gglist-glToStacked'], ['gglist']),
    'm-gmselect': ([('main', "                if (layout === 'list') { if (GL && typeof GL.selectGroup === 'function') GL.selectGroup(w); }", "                if (layout === 'list') { }")], ['L-gglist-glSwitch'], ['gglist']),
    'm-gmtoggle': ([('main', "                $(w).children('.group-header').trigger('click');\n                return true;", "                return true;")], ['L-ggmenu-gmToggle'], ['ggmenu']),
    # the band's LABEL in place of the row's value: [Blank] would filter to a literal "[Blank]" no row holds
    'm-onlylabel': ([('main', "                    var v = _pnbFsCellText(m.get(cols[k]));",
                      "                    var v = path[k].getAttribute('data-group-key');")], ['L-ggmenu-gmOnlyBlank'], ['ggmenu']),   # (re-anchored, sweep 2)
    'm-gmsort': ([('main', "                currentGroupSort = { key: key, dir: dir };\n                _sbSortGroups(key, dir);\n                return true;", "                currentGroupSort = { key: key, dir: dir };\n                return true;")], ['L-ggmenu-gmSort'], ['ggmenu']),
    # --- (2026-10-20, grpmenu) the module
    'j-gmband': ([('menu', "        var gb = bandOf(e.target);\n", "        var gb = null;\n")], ['L-ggmenu-gmOpens'], ['ggmenu']),
    'j-gmrow': ([('menu', "            var row = target.closest('.pnb-gl-item')", "            var row = null")], ['L-gglist-glRowOpens'], ['gglist']),
    # (re-anchored 2026-12-06: cmpListBand has the same words since menufix2, 2026-11-19; this line is bandOf's)
    'j-gmkbdlist': ([('menu', "                || ((target === list || target.closest('.pnb-gl-head')) ? list.querySelector('.pnb-gl-item.is-active') : null);\n", "                || null;\n")], ['L-gglist-glKbd'], ['gglist']),
    'j-gmtoggle': ([('menu', "        if (!lo) { items.push({ act: 'gToggle'", "        if (true) { items.push({ act: 'gToggle'")], ['L-gglist-glRowItems'], ['gglist']),
    'j-gmrestricted': ([('menu', "        if (!info.restricted && A) {", "        if (A) {")], ['L-ggmenu-gmRestricted'], ['ggmenu']),
    'j-hdrrestrict': ([('menu', "        if (grpRestricted()) { gi = []; ungrp = null; }\n", "")], ['L-ggmenu-gmHdrRestricted'], ['ggmenu']),
    'j-gmused': ([('menu', "if (!shown(t) || c === '#' || isJournal(c) || used.indexOf(String(c).toUpperCase()) >= 0) { continue; }", "if (!shown(t) || c === '#' || isJournal(c)) { continue; }")], ['L-ggmenu-gmAddUsed'], ['ggmenu']),
    'j-gmtick': ([('menu', "        return { act: 'gby:' + c, label: nm, checked: mine,", "        return { act: 'gby:' + c, label: nm, checked: false,")], ['L-ggmenu-gmTick', 'L-gnnestbd-nbPickTick'], ['ggmenu', 'gnnestbd']),
    'j-gmlevel': ([('menu', "colLabel(info.col) + (info.levels.length > 1 ? ', level ' + (info.depth + 1) + ' of ' + info.levels.length : '')", "colLabel(info.col)")], ['L-ggmenu-gmLevelMenu'], ['ggmenu']),
    'j-gmtip': ([('menu', "            if (!d || d.layout !== 'list' || gmTipSeen()) { return; }", "            if (!d || d.layout !== 'list') { return; }"),
                 ('menu', "                    if (!listOn() || gmTipSeen()) { return; }", "                    if (!listOn()) { return; }")], ['L-mauto-tipOnce'], ['mauto']),
    'j-gmspot': ([('menu', "    function spotOf(target) { return (target && target.closest) ? (target.closest('th, td, .group-header, .pnb-gl-item') || target) : target; }",
                   "    function spotOf(target) { return (target && target.closest) ? (target.closest('th, td') || target) : target; }")], ['L-ggmenu-gmNativeSecond'], ['ggmenu']),
    'j-gmfocus': ([('menu', "            var t = (c.focusEl && document.contains(c.focusEl)) ? c.focusEl\n", "            var t = (false) ? c.focusEl\n")], ['L-ggmenu-gmKbdBack', 'L-gglist-glKbdBack'], ['ggmenu', 'gglist']),
    'c-gmmark': ([('mcss', "#groupedResultsContainer .group-header.pnb-hm-for,\n", "")], ['L-ggmenu-gmMarked'], ['ggmenu']),
    'j-gmundo': ([('menu', "        if (undo) { toast('<p>' + msg + offerUndo(undo) + '</p>', UNDO_MS); }", "        if (undo) { toast('<p>' + msg + offerUndo(function () { }) + '</p>', UNDO_MS); }")], ['L-ggmenu-gmUndo', 'L-ggmenu-gmRemoveUndo', 'L-gnnestbd-nbUndo'], ['ggmenu', 'gnnestbd']),
    'j-gmkbd': ([('menu', "        if (kbd) { var r = b.el.getBoundingClientRect(); x = r.left; y = r.bottom; }", "        if (kbd) { var r = b.el.getBoundingClientRect(); x = r.left; y = r.top - 400; }")], ['L-ggmenu-gmKbd'], ['ggmenu']),
    'j-gmnotip': ([('menu', "            if (!d || d.layout !== 'list' || gmTipSeen()) { return; }", "            return;")], ['L-mauto-tipShown'], ['mauto']),
    'j-gmclick': ([('menu', "    function clickId(id) { var b = document.getElementById(id); if (b) { b.click(); } }", "    function clickId(id) { }")], ['L-ggmenu-gmCollapseAll', 'L-ggmenu-gmConfigure'], ['ggmenu']),
    # (2026-10-19, calcadj round 8) main.js: the all-different question left behind by a pick the dialog could not
    # select; the menu: Group by on a journal column
    'm-askstale': ([('main', "        var _askNext = _pnbGroupAskNext; _pnbGroupAskNext = false;   // (round 8) taken here, before any early return\r\n", "        var _askNext = _pnbGroupAskNext;\r\n"),
                    ('main', "        var _askUnique = !_pnbPrepared && (!!e.originalEvent || _askNext);\r\n", "        var _askUnique = !_pnbPrepared && (!!e.originalEvent || _askNext);\r\n        _pnbGroupAskNext = false;\r\n")],
                   ['L-mgroupby-stalePickQuiet'], ['mgroupby']),
    'n-journalgroup': ([('menu', "canGroup = !isNum && !isJournal(col) && typeof", "canGroup = !isNum && typeof")], ['L-mjournal-jrnNoGroup'], ['mjournal']),
    # (2026-10-19, grpunique) main.js (CRLF): the all-different column no longer asks
    'm-grpunique': ([('main', "            if (!window.confirm('Every row has a different ' + selectedColumn + ', so grouping by it makes one group per row and summarises nothing.\\n\\nGroup by it anyway?')) return;\r\n", "")],
                    ['L-mgroupby-uniqueAsks'], ['mgroupby']),
    # --- the module
    'j-menu': ([('menu', "        if (!th || !api()) { footNote = false; return; }\n        e.preventDefault();", "        if (!th || !api() || true) { footNote = false; return; }\n        e.preventDefault();")],
               ['L-mflat-opens', 'L-mflat-prevented'], ['mflat']),   # (re-anchored 2026-10-20: round 25's early return clears footNote)
    'j-skiphidden': ([('menu', "            for (j = i - 1; j >= 0; j--) { if (movable(cols[j])) { return j; } }", "            if (i > 0) { return i - 1; }")],
                     ['L-mflat-skipHidden'], ['mflat']),
    'j-tiponce': ([('menu', "        if (isMove && moves > 2 && !tipSeen()) {\n            markTipSeen();", "        if (isMove && moves > 2) {")],
                  ['L-mflat-tipOnce', 'L-mflat-tipStored'], ['mflat']),
    'j-tipearly': ([('menu', "moves > 2 && !tipSeen()", "moves > 1 && !tipSeen()")], ['L-mflat-tipNotEarly'], ['mflat']),
    'j-grouped': ([('menu', "        return (g && th.closest('thead')) ? th : null;", "        return null;")], ['L-gmenu-opens'], ['gmenu']),
    'j-restrict': ([('menu', "        var restricted = A.restricted(), layout", "        var restricted = false, layout")], ['L-mrestr-noLayout'], ['mrestr']),
    # (2026-12-04, orgsplit) Freeze back under Column Organization; the calc item back on Column Organization's gate; the
    # calc item blind to its own View Option
    'j-freezegate': ([('menu', "        if (!grouped) {   // (2026-12-04, orgsplit) every viewer's, Column Organization or not", "        if (!restricted && !grouped) {")], ['L-mrestr-freezeCalcStay'], ['mrestr']),
    'j-calcorg': ([('menu', "        var calcLk = (typeof A.calcLocked === 'function') ? A.calcLocked() : restricted;", "        var calcLk = restricted;")], ['L-mrestr-freezeCalcStay'], ['mrestr']),
    'j-calcopen': ([('menu', "        var calcLk = (typeof A.calcLocked === 'function') ? A.calcLocked() : restricted;", "        var calcLk = false;")], ['L-mrestr-calcOff'], ['mrestr']),
    # (2026-12-04, optsplit) Column options... back under Column Organization; blind to its own View Option; the footer's
    # column options back under Column Organization / blind to Column Options; main.js's gate read wrong or ignored
    'j-optsorg': ([('menu', "        var optsLk = optsLocked(A);", "        var optsLk = restricted;")], ['L-mrestr-optsStay'], ['mrestr']),
    'j-optsopen': ([('menu', "        var optsLk = optsLocked(A);", "        var optsLk = false;")], ['L-mrestr-optsOff', 'L-mrestr-optsOffAlone'], ['mrestr']),
    'j-sumorg': ([('menu', "restricted = optsLocked(A), info = t.info", "restricted = A.restricted(), info = t.info")], ['L-mfix-sumOrgOpen'], ['mfix']),
    'j-sumopen': ([('menu', "restricted = optsLocked(A), info = t.info", "restricted = false, info = t.info")], ['L-mfix-sumRestr'], ['mfix']),
    'm-optsapi': ([('main', "        optsLocked: function () { return _pnbColOptsLocked(); },", "        optsLocked: function () { return false; },")], ['L-mrestr-optsOff', 'L-mrestr-optsOffAlone', 'L-mfix-sumRestr'], ['mrestr', 'mfix']),
    'm-optsgate': ([('main', "    function _pnbColOptsLocked() { return !penumbra_vars.isAdmin && !!window._penumbraHideColOptions; }", "    function _pnbColOptsLocked() { return !penumbra_vars.isAdmin && !!window._penumbraHideColumns; }")], ['L-mrestr-optsStay', 'L-mrestr-optsOffAlone', 'L-mfix-sumOrgOpen'], ['mrestr', 'mfix']),
    'j-kbdplace': ([('menu', "            x = r.left; y = r.bottom;", "            x = r.left; y = r.top - 400;")], ['L-mkbd-opensBelow'], ['mkbd']),
    'j-focusback': ([('menu', "            if (t) { try { t.focus({ preventScroll: true }); } catch (e) { } }", "")], ['L-mkbd-focusBack', 'L-mkbd-escFocusBack'], ['mkbd']),
    'j-showhere': ([('menu', "                l.cols.splice(a < 0 ? l.cols.length : a + 1, 0, it);", "                l.cols.push(it);")], ['L-mflat-showHere'], ['mflat']),
    'j-calcplace': ([('menu', "                A.applyLayout(l);\n            }\n        });", "            }\n        });")], ['L-mcalc-placedRight', 'L-mcalc-calcStart'], ['mcalc']),
    # --- main.js
    'm-fromheader': ([('main', "        if (opts.fromHeader) {\n            window.Penumbra.refreshSettingsColumns();\n            return _asyncRerender;\n        }\n", "")],
                     ['L-mflat-noSavedToast'], ['mflat']),
    'm-sortrun': ([('main', "        else return;\n        _pnbRunHeaderSort($h.closest('table'));", "        else return;")],
                  ['L-mflat-sortAsc', 'L-mflat-sortDesc', 'L-gmenu-sortsGroups'], ['mflat', 'gmenu']),
    'm-hdrfreeze': ([('main', "            freeze: !hdr && _pnbFreezeState(col) ?", "            freeze: _pnbFreezeState(col) ?")], ['L-mopts-optsNoFreeze'], ['mopts']),
    'm-opener': ([('main', "        _all('.pnb-hm-opener.is-open').removeClass('is-open pnb-hm-opener');\n", "")], ['L-mopts-optsCloses'], ['mopts']),
    # --- the calculated column module, the width module
    'j-calcafter': ([('calc', "                    if (after) { try { after(name); } catch (e) { } }\n", "")], ['L-mcalc-placedRight', 'L-mcalc-calcStart'], ['mcalc']),
    'j-calcseed': ([('calc', "esc(d && !d.groups ? d.formula : (opts.seed || ''))", "esc(d && !d.groups ? d.formula : '')")], ['L-mcalc-seeded'], ['mcalc']),   # (re-anchored 2026-12-06: cgroups, 2026-11-25)
    # (re-anchored 2026-10-20 d, jrnhidden: fitOne gained the dn line before offerUndo; the setWidth line alone)
    'j-fit': ([('colw', "        setWidth(c, clampW(Math.min(w, fitCap(c)), c));\n", "")], ['L-mopts-fits', 'L-mopts-fitsLong', 'L-mopts-fitsLongCut'], ['mopts']),
    # --- (round 2) the measuring Fit, the counts
    'j-fitauto': ([('colw', "        setWidth(c, clampW(Math.min(w, fitCap(c)), c));", "        setWidth(c, 'auto');")], ['L-mopts-fitsLong', 'L-mopts-fitsLongCut', 'L-gmenu-fitGroup'], ['mopts', 'gmenu']),
    # --- (round 3) Fit's cap, journal counts, Copy distinct values
    'j-fitcap': ([('colw', "        setWidth(c, clampW(Math.min(w, fitCap(c)), c));", "        setWidth(c, clampW(w, c));")], ['L-mopts-fitCapped'], ['mopts']),
    'm-statsjournal': ([('main', "        var jrn = !!(P.journalFriendlyCol && P.journalSearchColumnValue && P.journalFriendlyCol(String(col)));",
                         "        var jrn = false;")], ['L-mflat-statsToggle', 'L-mflat-statsNotes'], ['mflat']),
    'm-quickdelim': ([('main', "                const delimiter = (_pnbQuick && typeof _pnbQuick.delim === 'string') ? _pnbQuick.delim : _pnbCopyDelim($('#copyDelimiterInput').val() || ';');",
                       "                const delimiter = _pnbCopyDelim($('#copyDelimiterInput').val() || ';');")], ['L-mcopy-copyComma', 'L-mcopy-copyNewline', 'L-mcopy-copyTab'], ['mcopy']),   # (re-anchored 2026-12-06: copyfix, 2026-11-19)
    'm-quickkeep': ([('main', "        if (_pnbQuick) return;\n        lastCopySettings = {", "        lastCopySettings = {")], ['L-mcopy-copyKeeps'], ['mcopy']),
    'j-copyother': ([('menu', "            run: function () { A.copyDistinct(col, null); } });", "            run: function () { A.copyDistinct(col, ';'); } });")],
                    ['L-mcopy-copyOther'], ['mcopy']),
    # --- (round 4) the quick read, Swap...
    # (re-anchored 2026-10-20: since round 21 the quick read's "all unique" is Column stats' Unique "all")
    'j-allunique': ([('menu', "            { info: 'Unique', value: (p.values > 1 && p.unique === p.values) ? 'all' : n(p.unique) });",
                      "            { info: 'Unique', value: n(p.unique) });")], ['L-mflat-statsAllUnique'], ['mflat']),
    # (j-noneempty dropped 2026-10-20: round 21's Column stats list shows Empty as a number, "0", so the
    # "none empty" wording it broke is gone; m-statsempty still bites the empty count)
    'j-swaphalf': ([('menu', "                l.cols[i] = l.cols[j];\n                l.cols[j] = a;", "                l.cols[i] = l.cols[j];")],
                   ['L-mflat-swapDone'], ['mflat']),
    'j-swapself': ([('menu', "            if (!movable(c) || c.colName === col) { return; }", "            if (!movable(c)) { return; }")],
                   ['L-mflat-swapList'], ['mflat']),
    # --- (round 5) the journal block, Back
    'm-back': ([('main', "            back: (hdr && typeof hdr.back === 'function') ? { label: 'Back to the column menu', run: hdr.back } : null", "            back: null")],
               ['L-mopts-optsBack'], ['mopts']),
    # (re-anchored 2026-10-21, backrun: pvfix2's Back hands a paused rule over first, so edFlush() now sits between
    # e.preventDefault() and cfg.back.run(); the run line alone)
    'j-backrun': ([('mod', "            cfg.back.run();\n", "")], ['L-mopts-optsBack'], ['mopts']),
    # --- (round 6) journal columns movable; the new items
    'm-jplace': ([('main', "        function placeHead(headRow, prev, th) {\n            if (th.parentNode === headRow) return th;", "        function placeHead(headRow, prev, th) {")],
                 ['L-mjournal-jrnStaysUnsaved'], ['mjournal']),
    'm-jrow': ([('main', "                placeAfter(anchor, cell);\n            }\n        }", "                placeAfter(hash, cell);\n            }\n        }")],
               ['L-mjournal-jrnMoves'], ['mjournal']),
    'm-jsaved': ([('main', "            if (!order) return null;\n            for (var k = order.indexOf(col) - 1;", "            return null;\n            for (var k = order.indexOf(col) - 1;")],
                 ['L-mjournal-jrnSaved'], ['mjournal']),
    'm-thensort': ([('main', "        if (then && (dir === 'asc' || dir === 'desc')) {", "        if (false) {")], ['L-mmore-thenSort'], ['mmore']),
    'm-filterkeep': ([('main', "        if (values && values.length) st.sel[C] = values.slice();", "        if (false) st.sel[C] = values.slice();")], ['L-mmore-filterApply'], ['mmore']),
    'j-filterinit': ([('menu', "        var on = vals.map(function (v) { return any ? !!v.on : true; });", "        var on = vals.map(function (v) { return true; });")],
                     ['L-mmore-filterReopen'], ['mmore']),
    'j-panelesc': ([('menu', "        if (panel && (e.key === 'Escape' || e.key === 'Esc')) { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); closePanel(true); return; }\n", "")],
                   ['L-mmore-filterEsc'], ['mmore']),   # (re-anchored 2026-10-20: the line stops the other window listeners too)
    # (re-aimed 2026-10-20, mutfix: round 13 took statsNum / statsDate out of mmore; round 21's Column stats list
    # shows the spread and the span again, and mflat's statsNum / statsDate read them)
    'm-statsnum': ([('main', "            out.num = { min: nums[0], max: nums[nums.length - 1],", "            out.num = { min: nums[nums.length - 1], max: nums[0],")], ['L-mflat-statsNum'], ['mflat']),
    'm-statsdate': ([('main', "                    if (!dMin || k < dMin.k) dMin = { k: k, t: t };", "                    if (!dMin) dMin = { k: k, t: t };")], ['L-mflat-statsDate'], ['mflat']),
    'j-only': ([('menu', "                l.cols.forEach(function (c) { c.visible = c.colName === col; });", "                l.cols.forEach(function (c) { c.visible = true; });")],
               ['L-mmore-only'], ['mmore']),
    # (2026-11-17) m-resetpos RETIRED: f41ef22 (2026-10-22, round 33) took the Reset list out of the menu, so nothing calls
    # penumbraHeaderResetColumn any more (the module's resetColumn() has no caller) and L-mmore-resetCol was turned to Column
    # widths' "Reset this column's width". The mutant edited unreachable code and stayed green. In its place, the item
    # the check now reads: j-resetwidthrun (the item resets nothing), j-resetwidthoff (never greyed out).
    # 'm-resetpos': ([('main', "        if (to !== i) penumbraApplyHeaderLayout(lay);\n", "")], ['L-mmore-resetCol'], ['mmore']),
    'j-resetwidthrun': ([('menu', "                run: function () { W.resetOne(th); } });", "                run: function () { } });")], ['L-mmore-resetCol'], ['mmore']),
    'j-resetwidthoff': ([('menu', "disabled: typeof W.resizedOne === 'function' && !W.resizedOne(th),", "disabled: false,")], ['L-mmore-resetCol'], ['mmore']),
    'j-copyname': ([('menu', "            clip().writeText(name).then(", "            clip().writeText(String(name).toLowerCase()).then(")],   # (re-anchored 2026-12-06: menufix B6, 2026-11-19)
                   ['L-mmore-copyName'], ['mmore']),
    # (j-toolon dropped 2026-10-20, mutfix: toolOn() has had no caller since round 13 took Pivot by / Chart out of the menu)
    'm-blankoffer': ([('main', "return e.v !== '' || e.all > 0 || e.on;", "return true;")], ['L-mmore-filterList', 'L-mmore-filterApply'], ['mmore']),
    # --- (round 7) Fit as the cell lays out
    'j-fittable': ([('colw', "            if (st.display === 'table' || st.display === 'inline-table') {", "            if (false) {")],
                   ['L-mfitnest-nestGrow', 'L-mfitnest-nestCompact'], ['mfitnest']),
    'j-fitbr': ([('colw', "            if (n.tagName === 'BR') { if (!row) { flushLine(acc); } continue; }", "            if (n.tagName === 'BR') { continue; }")],
                ['L-mfitnest-fitLines'], ['mfitnest']),
    'j-fitfixed': ([('colw', "        if (st.tableLayout === 'fixed') { w = widest * n; }   // fixed: the columns share the width equally\n", "")],
                   ['L-mfitnest-nestCompact'], ['mfitnest']),
    # --- (round 8) the cell menu
    'j-cellof': ([('menu', "        if (!th) { cell = cellOf(e.target); th = cell ? cell.th : null; }\n", "")], ['L-mcell-cellOpens', 'L-gmenu-cellGroup'], ['mcell', 'gmenu']),
    'j-celllink': ([('menu', "        if (!onNotes && !onNestLink && target.closest('a, button, input, select, textarea, label, [contenteditable=\"true\"]')) { return null; }\n", "")],
                   ['L-mcell-cellNatives'], ['mcell']),   # (re-anchored 2026-10-20: cellOf's line; the bare one is the pivot's and the breakdown's)
    # (2026-11-17) re-anchored: the summary row's finder (mfix) has the same line after its own selOf(td); cellOf's is the one
    'j-cellsel': ([('menu', "        var sel = window.getSelection ? window.getSelection() : null;\n        if (sel && !sel.isCollapsed && sel.containsNode && sel.containsNode(td, true)) { return null; }\n",
                    "        var sel = window.getSelection ? window.getSelection() : null;\n")], ['L-mcell-cellNatives'], ['mcell']),
    'm-cellraw': ([('main', "        return _pnbFsCellText(m.get(String(col || '').toUpperCase()));\n    }\n    // One value into", "        return String(td.textContent || '').trim();\n    }\n    // One value into")],
                  ['L-mcell-cellRaw'], ['mcell']),
    # (2026-11-17) re-anchored: penumbraHeaderFilterAddItem (splitviz, 2026-10-26) repeats the two lines; the end of
    # penumbraHeaderFilterAdd (the comment after it is selflt's) is its own. Same break: the value replaces the ones there
    'm-celladd': ([('main', "        st.sel[C] = cur;\n        _pnbFsApplySearch(_pnbHdrCompose(st, fields, J));\n        return true;\n    }\n    // (2026-10-30, selflt) A selection's values at once",
                    "        st.sel[C] = [v];\n        _pnbFsApplySearch(_pnbFsCompose(st, fields));\n        return true;\n    }\n    // (2026-10-30, selflt) A selection's values at once")],
                  ['L-mcell-cellAdd'], ['mcell']),   # (re-anchored 2026-10-20: penumbraPivotMenuFilter has the same line; penumbraHeaderFilterAdd's is the one)
    'm-cellex': ([('main', "fields = [exclude ? { col: C, blank: true, mode: 'ex' } : { col: C, blank: true }];", "fields = [{ col: C, blank: true }];")],
                 ['L-mcell-cellExclude'], ['mcell']),
    # (2026-10-20, grpmenu) re-anchored: the line now starts with a group band's focus
    'j-cellfocus': ([('menu', "                : (c.cell && document.contains(c.cell.td)) ? c.cell.td : (document.contains(c.th) ? c.th : null);",
                      "                : document.contains(c.th) ? c.th : null;")], ['L-mcell-cellKbd'], ['mcell']),
    # --- (round 9, perf) only the cells that change
    'm-cellplan': ([('main', "            if (!_pnbApplyCellPlan(row, plan)) _pnbFullCellPass(row, desiredOrder, visibilityMap);",
                     "            if (true) _pnbFullCellPass(row, desiredOrder, visibilityMap);")], ['L-mflat-moveMinimal'], ['mflat']),
    'm-planlast': ([('main', "        for (i = ids.length - 1; i >= 0; i--) {\n            if (stay[ids[i]]) continue;",
                     "        for (i = 0; i < ids.length; i++) {\n            if (stay[ids[i]]) continue;")], ['L-mflat-multiMove'], ['mflat']),
    'm-planlis': ([('main', "        for (var t = tails.length ? tailIdx[tails.length - 1] : -1; t >= 0; t = prevIdx[t]) stay[ids[t]] = true;",
                    "        for (var t = -1; t >= 0; t = prevIdx[t]) stay[ids[t]] = true;")], ['L-mflat-moveMinimal'], ['mflat']),
    # --- (round 12) the lists under one item
    'u-noshowall': ([('menu', "        body.push({ act: 'showAll', label: 'Show all columns', disabled: !hidden.length && !showNum, why: 'Every column is shown', run: function () {\n            var l = copyLayout(api().layout());\n            l.cols.forEach(function (c) { c.visible = true; });\n            if (l.num) { l.num.visible = true; }\n            applyWithUndo(l, 'Showing all ' + l.cols.length + ' columns.', false);\n        } });\n", "")],
                    ['L-msubs-showList'], ['msubs']),
    # (2026-11-17) re-anchored: viewstrict (2026-11-05) gave Leave the shared view the same run; the item's own (after its title) is the one
    'u-clear': ([('menu', "then clears it once you confirm',\n                run: function () { var b = document.getElementById('spClearStorage'); if (b) { b.click(); } } };",
                  "then clears it once you confirm',\n                run: function () { } };")], ['L-msubs-clearPanel'], ['msubs']),
    'u-arrow': ([('menu', "((it.sub && it.act !== 'back') ? '<span class=\"pnb-hm-arrow\" aria-hidden=\"true\">&#8250;</span>' : '')", "''")], ['L-msubs-arrows'], ['msubs']),
    'u-copyname': ([('menu', "        if (!isNum) { use.push({ act: 'copyName', label: 'Copy column name', run: function () { copyName(col); } }); }\n", "")], ['L-msubs-topOrder'], ['msubs']),   # (re-anchored 2026-10-20: not on round 20's '#' menu)
    # --- (round 31) the item trusts the panel's checkbox
    'h-stale': ([('menu', "        var on = !document.body.classList.contains('disable-auto-expand');\n        if (tg.checked !== on) { tg.checked = on; }\n", "        var on = tg.checked;\n")], ['L-mnest-nestRowHeight'], ['mnest']),
    # --- (round 30) the row height item never offered; the pick flips nothing
    'h-noitem': ([('menu', "        var rh = rowHeightItem();\n        if (rh) { size.push(rh); }\n", "")], ['L-mnest-nestRowHeight', 'L-mnest-nestRowHeightFlips', 'L-mnest-nestRowHeightPlain'], ['mnest']),
    # (round 33) the row height item back on nested-table columns only
    'h-nestonly': ([('menu', "        var rh = rowHeightItem();\n        if (rh) { size.push(rh); }", "        var rh = nested ? rowHeightItem() : null;\n        if (rh) { size.push(rh); }")], ['L-mnest-nestRowHeightPlain'], ['mnest']),
    'h-noflip': ([('menu', "                tg.checked = !tg.checked;\n", "")], ['L-mnest-nestRowHeightFlips'], ['mnest']),
    # --- (round 26) the Duplicates line: the extra copies miscounted
    'd-extra': ([('main', "        foldN.forEach(function (c) { if (c > 1) { dupRows += c; dupExtra += c - 1; dupValues++; } });", "        foldN.forEach(function (c) { if (c > 1) { dupRows += c; dupExtra += c; dupValues++; } });")], ['L-mflat-statsDup'], ['mflat']),
    'd-noline': ([('menu', "        if (p.dup) {\n            items.push({ info: 'Duplicates',", "        if (false) {\n            items.push({ info: 'Duplicates',")], ['L-mflat-statsDup', 'L-mflat-statsAllUnique'], ['mflat']),
    # --- (round 25) the way to the browser's menu
    # (both re-anchored 2026-12-06: delsweep L3, 2026-12-05, a Mac's Control-click is a right press too)
    's-shift': ([('menu', "        if (e.shiftKey && rp) { if (cur) { close(false); } lastClosed = null; return; }\n", "")], ['L-mnest-nativeShift'], ['mnest']),
    's-second': ([('menu', "            lastClosed = (rightPress(e) && cur.spot && cur.spot === spotOf(e.target)) ? { spot: cur.spot, t: Date.now() } : null;", "            lastClosed = null;")], ['L-mnest-nativeSecond', 'L-mnest-nativeSecondCell'], ['mnest']),
    'f-foot': ([('menu', "        footNote = !!(e.target && e.target.closest && e.target.closest('a[href]'));", "        footNote = false;")], ['L-mnest-nestLinkFoot'], ['mnest']),
    # --- (round 24) a linked sub-cell
    'n-link': ([('menu', "        if (!onNotes && !onNestLink && target.closest('a, button", "        if (!onNotes && target.closest('a, button")], ['L-mnest-nestLinkOpens'], ['mnest']),
    'n-linkval': ([('main', "        nestedCellQuery: function (td, target) { return _nestedCellFilterQuery(td, target, true); },", "        nestedCellQuery: function (td, target) { return _nestedCellFilterQuery(td, target, false); },")], ['L-mnest-nestLinkOpens', 'L-mnest-nestLinkFilter'], ['mnest']),
    # --- (round 23) nested-table columns
    'n-filter': ([('menu', "if (!isJournal(col) && !isNum && !nested && typeof A.filterInfo === 'function'", "if (!isJournal(col) && !isNum && typeof A.filterInfo === 'function'")], ['L-mnest-nestNoFilter'], ['mnest']),
    'n-top': ([('main', "            if (!jv && rawV != null && String(rawV).indexOf('@@JSON') === 0) {", "            if (false) {")], ['L-mnest-nestStats'], ['mnest']),
    'n-sub': ([('menu', "        if (cell && cell.nested && typeof A.nestedCellQuery === 'function') {", "        if (false) {")], ['L-mnest-nestSubOpens', 'L-mnest-nestSubFilter'], ['mnest']),
    # --- (round 21) Column stats, the notes button, Remove calculated column
    's-noflyout': ([('menu', "            look.push({ act: 'stats', label: 'Column stats', sub: true, items: function () { return statsItems(col); } });\n", "")], ['L-mflat-statsLine'], ['mflat']),
    's-topnofilter': ([('menu', "run: function () { A.filterAdd(col, t.v, false); } }); }", "run: function () { } }); }")], ['L-mflat-statsTop'], ['mflat']),
    'c-noremove': ([('menu', "        if (def && typeof C.isCalc === 'function' && C.isCalc(col) && typeof C.remove === 'function') {", "        if (false) {")], ['L-mcalc-calcRemoveItem'], ['mcalc']),
    'j-innote': ([('menu', "        var onNotes = target.closest('button.journal-notes-btn, button.journal-toggle-box, button.journal-field-cell');", "        var onNotes = null;")], ['L-mjournal-jrnInNote'], ['mjournal']),
    # --- (round 20) the '#' menu, Add a note, the fiscal year
    'n-native': ([('menu', "        if (!th) { return null; }   // (round 20) the '#' heading is one too (data-colname '#'): buildItems' isNum items", "        if (!th || th.getAttribute('data-column') === '#') { return null; }")], ['L-mnum-numOpens'], ['mnum']),
    # (2026-10-27, notescroll) Add a note to this row... brings the row's Notes button into the table's box first
    'j-noscroll': ([('menu', "run: function () { intoView(nb); nb.click(); } });", "run: function () { nb.click(); } });")], ['L-mjournal-jrnAddNoteScrolled'], ['mjournal']),
    'j-nonote': ([('menu', "        if (nb && !nb.disabled) {   // (a row whose key is empty cannot take notes: its button is disabled)\n            items.push({ act: 'addNote',", "        if (false) {\n            items.push({ act: 'addNote',")], ['L-mjournal-jrnAddNote'], ['mjournal']),
    'f-fy': ([('main', "var fy = m >= PNB_FY_START_MONTH ? y + 1 : y;", "var fy = y;")], ['L-mbucket-dtUnits'], ['mbucket']),
    # --- (round 19) date Ranges, Fit all
    'k-nodate': ([('main', "        if (days.length >= 2 && days.length === nonEmpty) {", "        if (false) {")], ['L-mbucket-dtModes'], ['mbucket']),
    'w-nofitall': ([('menu', "        if (typeof W.fitAll === 'function') {\n            items.push({ act: act('fitAll')", "        if (false) {\n            items.push({ act: act('fitAll')")], ['L-mopts-fitAll'], ['mopts']),
    # (round 33) no Fit to page in the list; a share dropped by main.js; the clear item back in a list
    'w-nopage': ([('menu', "        if (typeof W.fitPage === 'function') {\n            items.push({ act: act('fitPage')", "        if (false) {\n            items.push({ act: act('fitPage')")], ['L-mopts-fitPage', 'L-msubs-resetList'], ['mopts', 'msubs']),
    'w-share': ([('main', "                if (p > 0 && p <= 100 && name.indexOf('PIVOT:') !== 0) out[name] = p + '%';", "")], ['L-mopts-fitPage'], ['mopts']),
    'c-flyout': ([('menu', "        if (clear.length) { items.push('-'); items = items.concat(clear); }", "        if (clear.length) { items.push('-'); items.push({ act: 'resets', label: 'Reset', sub: true, items: function () { return clear; } }); }")], ['L-msubs-topOrder', 'L-msubs-resetList'], ['msubs']),
    # --- (round 16) Ranges
    'k-contig': ([('menu', "                apply.disabled = sp.n === 0 || sp.gap || !!info.off;", "                apply.disabled = sp.n === 0 || !!info.off;")], ['L-mbucket-bkGap'], ['mbucket']),
    # (the fixture's amounts are all distinct, so a wrong count per value cannot show: the cuts instead)
    'k-step': ([('main', "        for (; c < hi && cuts.length < 12; c += step) cuts.push(+c.toFixed(6));", "        for (; c < hi && cuts.length < 1; c += step) cuts.push(+c.toFixed(6));")], ['L-mbucket-bkList'], ['mbucket']),
    'k-range': ([('main', "max: (max === null || max === undefined) ? '' : String(max) };", "max: '' };")], ['L-mbucket-bkApply'], ['mbucket']),
    'k-openend': ([('menu', "(clearR || sp.first === 0) ? null : bk.buckets[sp.first].min,", "clearR ? null : bk.buckets[sp.first].min,")], ['L-mbucket-bkOpenEnd'], ['mbucket']),
    # --- (round 13) the lists beside their item
    'v-hover': ([('menu', "            hoverTimer = setTimeout(function () { if (cur && document.contains(itemEl)) { openSub(itemEl, it); } }, 150);", "            hoverTimer = null;")], ['L-msubs-hoverOpens'], ['msubs']),
    'v-hoverclose': ([('menu', "            hoverTimer = setTimeout(function () { if (cur) { closeSubs(level); } }, 250);", "            hoverTimer = null;")], ['L-msubs-hoverCloses'], ['msubs']),
    'v-kbdright': ([('menu', "        else if (k === 'ArrowRight' && opens) { activate(it[i]); }\n", "")], ['L-msubs-kbdOpens'], ['msubs']),
    'v-kbdleft': ([('menu', "        else if (k === 'ArrowLeft' && level > 0) { var from = cur.subs[level - 1].from; closeSubs(level - 1); try { from.focus({ preventScroll: true }); } catch (err) { from.focus(); } }\n", "")], ['L-msubs-kbdBack'], ['msubs']),
    'v-side': ([('menu', "        var x = p.right - 2, y = r.top - 5;", "        var x = p.left, y = p.top;")], ['L-msubs-flyPos'], ['msubs']),
    'v-close': ([('menu', "        c.subs.forEach(function (s) { if (s.el.parentNode) { s.el.parentNode.removeChild(s.el); } });\n", "")], ['L-msubs-escAll', 'L-msubs-outsideAll'], ['msubs']),
    'u-resetwidths': ([('menu', "        if (all) {\n            items.push({ act: act('resetWidths')", "        if (false) {\n            items.push({ act: act('resetWidths')")], ['L-msubs-resetList', 'L-mopts-resetItem'], ['msubs', 'mopts']),
    'u-seps': ([('menu', "        items = items.concat(look);\n", "        if (look.length) { items.push('-'); items = items.concat(look); }\n")], ['L-msubs-topOrder'], ['msubs']),
    # --- (round 11) Reset all columns
    'r-layout': ([('main', "        if (s.moved) penumbraApplyHeaderLayout(s.rep);\n        _pnbDropLayoutPref();",
                   "        _pnbDropLayoutPref();")], ['L-mreset-raLayout'], ['mreset']),
    'r-droppref': ([('main', "        if (s.moved) penumbraApplyHeaderLayout(s.rep);\n        _pnbDropLayoutPref();",
                     "        if (s.moved) penumbraApplyHeaderLayout(s.rep);")], ['L-mreset-raPref'], ['mreset']),
    'r-custom': ([('main', "        customized: function () { return !!_pnbColumnCustoms(); },", "        customized: function () { return true; },")],
                 ['L-mreset-raOffClean', 'L-mreset-raOffAfter'], ['mreset']),
    'r-undofmt': ([('main', "_pnbColOptWrite(C, { fmt: o.fmt || null,", "_pnbColOptWrite(C, { fmt: null,")], ['L-mreset-unFmt', 'L-mreset-unFmtOnly'], ['mreset']),
    'r-undosum': ([('main', "                persistColumnSummaries(userColumnSummaries, userColumnSummaryFormulas);\n", "")], ['L-mreset-unSum'], ['mreset']),
    'r-freezeorder': ([('main', "        if (s.frozen !== null) penumbraSetFrozenCols(reportFrozenCols);\n", "")], ['L-mreset-raFreeze'], ['mreset']),
    # --- (round 10, load perf)
    'p-idlist': ([('main', "            var fast = (typeof selector === 'string' && !context",
                   "            var fast = (false && typeof selector === 'string' && !context")], ['L-mload-idFast'], ['mload']),
    'p-idsort': ([('main', "            return jQuery.uniqueSort(out);", "            return out;")], ['L-mload-idSame'], ['mload']),
    'p-idscope': ([('main', "found = el.querySelectorAll(m[2].charAt(0) === '>' ? ':scope ' + m[2] : m[2]);", "found = el.querySelectorAll(m[2]);")],
                  ['L-mload-idFast'], ['mload']),
    'p-edhidden': ([('main', "        if (shown || typeof IntersectionObserver !== 'function') {",
                     "        if (true || typeof IntersectionObserver !== 'function') {")], ['L-mload-edHiddenSkip', 'L-mload-edShownRefresh'], ['mload']),
    'p-edcancel': ([('main', "            if (w.__pnbRefreshIO) { w.__pnbRefreshIO.disconnect(); w.__pnbRefreshIO = null; }\n", "")], ['L-mload-edShownOnce'], ['mload']),
    'p-edio': ([('main', "            w.__pnbRefreshIO = null;\n            cm.refresh();", "            w.__pnbRefreshIO = null;")], ['L-mload-edShownRefresh'], ['mload']),
    'j-fitgroup': ([('colw', "        var tables = c.view === 'group' ? document.querySelectorAll('#groupedResultsContainer table') : [c.th.closest('table')];",
                     "        var tables = [c.th.closest('table')];")], ['L-gmenu-fitGroup'], ['gmenu']),
    # (re-anchored 2026-10-20, mutfix: since round 21 statsFiltered reads the Column stats list, which
    # penumbraHeaderColProfile counts; the penumbraHeaderColStats line it hit feeds only a journal column's counts now)
    'm-statshidden': ([('main', "            if (rows[i].classList.contains('search-hidden')) continue;\n            var idx = _pnbLazyRowIndex(rows[i]), m = (idx >= 0) ? masterRowData[idx] : null;\n            if (!m) continue;\n            n++;\n            var rawV = m.get(name),",
                        "            var idx = _pnbLazyRowIndex(rows[i]), m = (idx >= 0) ? masterRowData[idx] : null;\n            if (!m) continue;\n            n++;\n            var rawV = m.get(name),")], ['L-mflat-statsFiltered'], ['mflat']),
    # (2026-10-20, jrnhidden) its twin in penumbraHeaderColStats, which since round 21 feeds only a journal column's
    # counts (a toggle's Checked / Unchecked, Notes' rows): statsJournalFiltered reads them with rows hidden
    'm-jrnhidden': ([('main', "            if (rows[i].classList.contains('search-hidden')) continue;\n            var idx = _pnbLazyRowIndex(rows[i]), m = (idx >= 0) ? masterRowData[idx] : null;\n            if (!m) continue;\n            var v = m.get(name);",
                      "            var idx = _pnbLazyRowIndex(rows[i]), m = (idx >= 0) ? masterRowData[idx] : null;\n            if (!m) continue;\n            var v = m.get(name);")], ['L-mflat-statsJournalFiltered'], ['mflat']),
    'm-statsempty': ([('main', "            else seen.add(t);", "            seen.add(t);")], ['L-mflat-statsEmpty'], ['mflat']),
    # (j-statsline dropped 2026-10-20: round 21 removed the counts line under the title, statsLine, that it blanked;
    # the Column stats list beside the item has s-noflyout, s-topnofilter and d-noline)
}
# (round 33) mreset retired with Reset all columns: its mutants have nothing to turn red
MUTANTS = {k: v for k, v in MUTANTS.items() if set(v[2]) != {'mreset'}}
# (2026-10-27, fltmenu) a cell's Filter list, Click to filter, At least / At most; Copy's [column name] before This entire row,
# This nested table, Distinct column groups; Highlight... out. NEW = what live fails: mfltm but its guards (they hold on
# live: Filter to still runs, a heading's flat Filter by value..., Copy column name's copy, a '#' cell, no groups where
# none apply) and the checks reshaped with it.
FLT_GUARDS = {'L-mfltm-fmFilterRuns', 'L-mfltm-fmHead', 'L-mfltm-fmCopyName', 'L-mfltm-fmNumCell', 'L-mfltm-fmGroupsNone'}
NEW_FLT = ({'L-mfltm-%s' % c for c in CHK['mfltm']} - FLT_GUARDS) | {'L-gmenu-cellGroup', 'L-mcell-cellOpens', 'L-mcopym-cmCell', 'L-mcopym-cmList',
    'L-mcopym-cmClipOff', 'L-mcopym-cmNestList', 'L-ggcopym-gcList', 'S-helpCopyMenu', 'S-helpFltMenu'}
NEW = NEW | NEW_FLT
NEW = NEW - NEW_FLT   # (fltmenu is LIVE since 5eae534, 2026-10-27: old checks now)
NEW = NEW | NEW_COPYM2   # (copymenu 2, again: fltmenu's retirement took S-helpCopyMenu out with its own)
NEW = NEW - NEW_COPYM2   # (copymenu 2 is LIVE since 0d19cfd, 2026-10-27: old checks now)
# (2026-10-27, copymenu 3; the user: "Add a 'Copy' static header in the flyover menu so everything below makes more instant
# sense", "When right clicking headers, move the copy menu to be above the filter to value item") the Copy list's heading
# row; a heading's Copy right above Filter by value... (with none, after the sorts) - live has neither
CHK['mcopym'] = CHK['mcopym'] + ['cmHeadRow', 'cmHeadPlace', 'cmHeadNoFilter', 'cmHeadAlign']
NEW_COPYM3 = {'L-mcopym-cmHeadRow', 'L-mcopym-cmHeadPlace', 'L-mcopym-cmHeadNoFilter', 'L-mcopym-cmHeadAlign', 'L-mcopym-cmHead', 'L-msubs-topOrder'}
NEW = NEW | NEW_COPYM3
NEW = NEW - NEW_COPYM3   # (copymenu 3 is LIVE since 766f5e9, 2026-10-27: old checks now)
# mhl retired with Highlight...: its mutants have nothing to turn red
MUTANTS = {k: v for k, v in MUTANTS.items() if 'mhl' not in v[2]}
MUTANTS.update({
    # the Filter list: never placed; always its first item alone; Filter by value... on a cell's top level; the bounds before
    # Filter by value...; no separator before Click to filter
    'fm-noslot': ([('menu', "                }\n            }\n            items.push(fltSlot);\n", "                }\n            }\n")], ['L-mfltm-fmCell', 'L-mfltm-fmList', 'L-mcell-cellOpens'], ['mfltm', 'mcell']),
    'fm-alone': ([('menu', "            else if (fl.length === 1) { fillSlot(fltSlot, fl[0]); }", "            else if (true) { fillSlot(fltSlot, fl[0]); }")], ['L-mfltm-fmCell', 'L-mfltm-fmList', 'L-mfltm-fmNumList'], ['mfltm']),
    'fm-bytop': ([('menu', "            if (items.indexOf(fltSlot) >= 0) { fltBy = fbv; } else { look.push(fbv); }", "            look.push(fbv);")], ['L-mfltm-fmList', 'L-mfltm-fmNumList'], ['mfltm']),
    'fm-order': ([('menu', "            var fl = flt.concat(fltBy ? [fltBy] : [], fltCmp)", "            var fl = flt.concat(fltCmp, fltBy ? [fltBy] : [])")], ['L-mfltm-fmNumList'], ['mfltm']),
    'fm-nosep': ([('menu', "            if (cf) { if (fl.length) { fl.push('-'); } fl.push(cf); }", "            if (cf) { fl.push(cf); }")], ['L-mfltm-fmList'], ['mfltm']),
    # the bounds: none for a number; At least writes the high end; the other end always dropped / never dropped; no dates
    'fm-nonum': ([('main', "            if (isFinite(x)) return { kind: 'number', bound: String(x) };", "            if (false) return { kind: 'number', bound: String(x) };")], ['L-mfltm-fmNumList', 'L-mfltm-fmAtLeast'], ['mfltm']),
    'fm-side': ([('menu', "run: function () { A.filterBound(col, 'min', bnd.bound, bnd.kind); } });", "run: function () { A.filterBound(col, 'max', bnd.bound, bnd.kind); } });")], ['L-mfltm-fmAtLeast'], ['mfltm']),
    'fm-nokeep': ([('main', "        var was = st.range[C] || { min: '', max: '' }, r = { min: was.min || '', max: was.max || '' }", "        var was = { min: '', max: '' }, r = { min: was.min || '', max: was.max || '' }")], ['L-mfltm-fmKeepOther'], ['mfltm']),
    'fm-nodrop': ([('main', "            if (lo > hi) r[other] = '';", "            if (false) r[other] = '';")], ['L-mfltm-fmDropOther'], ['mfltm']),
    'fm-nodate': ([('main', "        if (k.date) {\n            var d = lib.isoDate(s);", "        if (false) {\n            var d = lib.isoDate(s);")], ['L-mfltm-fmDate'], ['mfltm']),
    # Click to filter: always on; the report's switch ignored (menu, main.js); none at all
    'fm-cfon': ([('menu', "            A.setClickFilter(col, !st.on);", "            A.setClickFilter(col, true);")], ['L-mfltm-fmClick'], ['mfltm']),
    'fm-cfforced': ([('menu', "        if (st.forced) { return { act: 'clickFilter'", "        if (false) { return { act: 'clickFilter'")], ['L-mfltm-fmForced'], ['mfltm']),
    'fm-cfmain': ([('main', "forced: document.body.classList.contains('pnb-click-filter') };", "forced: false };")], ['L-mfltm-fmForced'], ['mfltm']),
    'fm-nocf': ([('menu', "            var fl = flt.concat(fltBy ? [fltBy] : [], fltCmp), cf = uhMark(clickFilterItem(col, name, isNum, optsLk), 'opts');", "            var fl = flt.concat(fltBy ? [fltBy] : [], fltCmp), cf = null;")],   # (2026-12-04, optsplit) optsLk
                ['L-mfltm-fmList', 'L-mfltm-fmClick', 'L-mfltm-fmForced', 'L-mfltm-fmNestLists'], ['mfltm']),
    # Copy: the name after This entire row; named Column name; no This nested table; its text, not its rows
    'fm-nameafter': ([('menu', "        var cpList = (cpRowAt < 0 ? cellCps.concat(cpNm)", "        var cpList = (true ? cellCps.concat(cpNm)")], ['L-mfltm-fmCopyOrder', 'L-mcopym-cmList', 'L-ggcopym-gcList'], ['mfltm', 'mcopym', 'ggcopym']),
    'fm-namelabel': ([('menu', "var o = shortCopy(u, valueLabel(cpName)); o.title = cpName; return o;", "var o = shortCopy(u, 'Column name'); return o;")], ['L-mfltm-fmCopyOrder', 'L-mfltm-fmHeadName', 'L-mcopym-cmList'], ['mfltm', 'mcopym']),
    'fm-nonest': ([('menu', "            if (cell.td.querySelector('.nested-json-container')) {\n                cellCps.push({ act: 'copyNestedTable'", "            if (false) {\n                cellCps.push({ act: 'copyNestedTable'")],
                  ['L-mfltm-fmNestLists', 'L-mfltm-fmNestCopy', 'L-mfltm-fmNestPad', 'L-mcopym-cmNestList'], ['mfltm', 'mcopym']),
    'fm-nesttext': ([('menu', "l = box ? nestedRows(box) : [];", "l = [cellText(cell.td)];")], ['L-mfltm-fmNestCopy'], ['mfltm']),
    # Distinct column groups: none; offered where the report hides Clipboard; in data order; each row's group (not once)
    'fm-nogroups': ([('menu', "        if (gcv.length) {\n            use.push({ act: 'copyGroups'", "        if (false) {\n            use.push({ act: 'copyGroups'")], ['L-mfltm-fmGroupsList', 'L-mfltm-fmGroupsCopy', 'L-mfltm-fmGroupsNum'], ['mfltm']),
    'fm-grpclip': ([('menu', "typeof A.groupVariants === 'function' && !document.body.classList.contains('restrict-clipboard'))", "typeof A.groupVariants === 'function')")], ['L-mfltm-fmGroupsNone'], ['mfltm']),
    'fm-grpsort': ([('main', "        try { out.sort(pivotSplitComparator(spec.split, spec.base)); } catch (e) { }\n", "")], ['L-mfltm-fmGroupsCopy', 'L-mfltm-fmGroupsNum'], ['mfltm']),
    'fm-grponce': ([('main', "            if (!seen[k]) { seen[k] = true; out.push(k); }", "            out.push(k);")], ['L-mfltm-fmGroupsCopy'], ['mfltm']),
    # Highlight... back in the menu (the 10-24 item)
    'fm-hl': ([('menu', "        // 10-24 Highlight... item went: the column's highlight rules are Column options' own (main.js keeps openColHighlight)\n",
                "        // 10-24 Highlight... item went: the column's highlight rules are Column options' own (main.js keeps openColHighlight)\n"
                "        if (!restricted && !isNum && A.colOptsOn()) { arrange.push({ act: 'highlight', label: 'Highlight...', run: function () { } }); }\n")],
              ['L-mfltm-fmNoHighlight', 'L-mfltm-fmNoHighlightCell'], ['mfltm']),
})

# (2026-10-30, selflt; the user: "Maybe the right click can detect when multiple cells are selected and adjust the copy/filter
# values accordingly", "we can also do alt+click at no risk with anything existing", "if the multiple selected cells are text
# ... the stats bar ... can say filter this selection") a right-click inside a selection, Alt+click, the readout's Filter to
# selection. Guards (they hold on live): the cell's own list outside a selection, no button on a readout with numbers, a
# link and '#' keeping their click, a plain click (click-to-filter) putting its value in place of the box.
SCN = SCN + ['msel', 'ggsel']
CHK['msel'] = ['selCells', 'selMenu', 'selNote', 'selCopyList', 'selCopyRuns', 'selCopyFallback', 'selOutside', 'selOne', 'selCap', 'capStops', 'selMemo',
               'selFilterRuns', 'selKeepsBox', 'selExcludeRuns', 'roButton', 'roNoNumbers', 'roRuns', 'macCtrl', 'altAdds', 'altDouble', 'altLinkNum', 'plainClickReplaces']
CHK['ggsel'] = ['gsMenu', 'gsFilter']
SCN = SCN + ['mselm']   # (2026-11-24, cselmenu)
CHK['mselm'] = ['smOpens', 'smFigures', 'smOrder', 'smStatCopies', 'smCopyAll', 'smShowStays', 'smShowOff', 'smColumn', 'smRow', 'smClear', 'smOther', 'smReadout', 'smEscKeeps', 'smTickRole', 'smClosesWithSel']
SEL_GUARDS = {'L-msel-selOutside', 'L-msel-roNoNumbers', 'L-msel-altLinkNum', 'L-msel-plainClickReplaces'}
NEW_SEL = ({'L-%s-%s' % (s, c) for s in ('msel', 'ggsel') for c in CHK[s]} - SEL_GUARDS) | {'S-helpSelFilter'}
NEW = NEW | NEW_SEL
NEW = NEW - NEW_SEL   # (selflt is LIVE since e3ef480, 2026-10-30: old checks now)
NEW = NEW | {'L-mcell-cellRaw'}   # (cfmt2, 2026-10-30: Filter to names the value as shown - red on live)
MUTANTS.update({
    # the menu: never the selection's; the cell's own Filter to kept; any selection (a cell outside it too); a value twice;
    # no cap; Exclude writing Filter to; the value's copy kept; the copy given no cells
    # (2026-12-06: two of them, as the selection has a menu of its own since cselmenu: sl-nosel is the column's menu, sl-noselm the selection's)
    'sl-nosel': ([('menu', "            var sel = selPicks(cell);\n", "            var sel = null;\n")], ['L-msel-selMenu', 'L-msel-selCopyList'], ['msel']),
    'sl-noselm': ([('menu', "        var sel = A ? selPicks(null) : null;\n", "        var sel = null;\n")], ['L-msel-selMenu', 'L-ggsel-gsMenu'], ['msel', 'ggsel']),
    'sl-keepown': ([('menu', "            if (sel) { cv = null; selFilterItems", "            if (sel) { selFilterItems")], ['L-msel-selMenu'], ['msel']),
    'sl-outside': ([('menu', "        if (base.tds.length < 2 || (cell && base.tds.indexOf(cell.td) < 0)) { return null; }", "        if (base.tds.length < 2) { return null; }")], ['L-msel-selOutside'], ['msel']),
    'sl-dupes': ([('menu', "                if (e.low[v.toLowerCase()]) { continue; }\n", "")], ['L-msel-selOne'], ['msel']),
    # (the review) read again on every build; read to the end past 100 values; a double-click's second click adding; a Mac's
    # Ctrl+click adding a cell
    'sl-nomemo': ([('menu', "        var base = (selMemo && ver !== null && selMemo.ver === ver) ? selMemo.base : null;", "        var base = null;")], ['L-msel-selMemo'], ['msel']),
    'sl-nostop': ([('menu', "                if (pairs.length > SEL_MAX) { over = true; }\n", "")], ['L-msel-selCap', 'L-msel-capStops'], ['msel']),
    'sl-altdbl': ([('menu', "        if (e.detail > 1) { return; }\n", "")], ['L-msel-altDouble'], ['msel']),
    'sl-macctrl': ([('csel', "        if (e.ctrlKey && !e.metaKey && window.PenumbraKeys && window.PenumbraKeys.isMac()) { return; }\n", "")], ['L-msel-macCtrl'], ['msel']),
    'sl-nocap': ([('menu', "        var many = sel.n > SEL_MAX,", "        var many = false,")], ['L-msel-selCap'], ['msel']),
    'sl-exclude': ([('menu', "run: function () { A.filterAddMany(sel.pairs, true); } }", "run: function () { A.filterAddMany(sel.pairs, false); } }")], ['L-msel-selExcludeRuns'], ['msel']),
    'sl-valcopy': ([('menu', "            if ((!sel || wc) && !isNum && !isJournal(col)) { var cvt", "            if (!isNum && !isJournal(col)) { var cvt")], ['L-msel-selCopyList'], ['msel']),
    # (2026-12-06: likewise, the selection's own menu and the Copy list of the column's)
    'sl-copynone': ([('menu', "run: function () { if (!S.copy(hit.tds)) {", "run: function () { if (!S.copy([])) {")], ['L-msel-selCopyRuns'], ['msel']),
    'sl-copylist': ([('menu', "run: function () { if (!S.copy(sel.tds)) {", "run: function () { if (!S.copy([])) {")], ['L-msel-selCopyFallback'], ['msel']),
    # main.js: a column's first value alone; the box's other conditions dropped
    'sl-onevalue': ([('main', "            if (!byCol[K]) { byCol[K] = []; order.push(K); }", "            if (!byCol[K]) { byCol[K] = []; order.push(K); } else return;")], ['L-msel-selFilterRuns'], ['msel']),
    'sl-droprest': ([('main', "        var state = _pnbFsState(String($('#tableSearch').val() || ''), flds);", "        var state = _pnbFsState('', flds);")], ['L-msel-selKeepsBox'], ['msel']),
    # (2026-11-24, cselmenu) the selection's own menu
    'sm-nosel': ([('menu', "        var sh = fromCard ? null : selTarget(e.target);\n", "        var sh = null;\n")], ['L-mselm-smOpens', 'L-mselm-smReadout'], ['mselm']),
    'sm-stay': ([('menu', "        if (it.stay) { it.run(el); return; }", "        if (false) { it.run(el); return; }")], ['L-mselm-smShowStays'], ['mselm']),
    'sm-keep': ([('csel', "        if (rects.length && t && t.closest && t.closest('.pnb-hm.pnb-hm-sel')) { return; }\n", "")], ['L-mselm-smStatCopies'], ['mselm']),
    'sm-copyall': ([('menu', "return f.label + '\\t' + f.value; }).join('\\n')", "return f.label + '\\t' + f.value; }).join(' ')")], ['L-mselm-smCopyAll'], ['mselm']),
    'sm-other': ([('menu', "        if (other) { items.push('-'); items.push(other); }\n", "")], ['L-mselm-smOther', 'L-mselm-smOrder'], ['mselm']),
    # (2026-11-24, cselsweep)
    'sm-esc': ([('menu', "close(true); e.stopImmediatePropagation(); }", "close(true); }"),
                ('csel', "if (CM && typeof CM.isOpen === 'function' && CM.isOpen()) { return; }", ""),
                ('csel', "            if (!ours) { return; }\n", "\n")], ['L-mselm-smEscKeeps'], ['mselm']),
    'sm-role': ([('menu', "(it.stay ? 'menuitemcheckbox' : 'menuitemradio')", "'menuitemradio'")], ['L-mselm-smTickRole'], ['mselm']),
    'sm-closesel': ([('csel', "if (CM && typeof CM.closeSel === 'function') { CM.closeSel(); }", "")], ['L-mselm-smClosesWithSel'], ['mselm']),
    # (2026-12-06: the item runs selectFrom since selline, 2026-12-04; selectRow is left to Quick actions)
    'sm-row': ([('menu', "var n = el.isConnected ? S.selectFrom(el, isRow ? 'row' : 'col') : 0;", "var n = el.isConnected ? S.selectFrom(el, 'col') : 0;")], ['L-mselm-smRow'], ['mselm']),
    # cell selection: cells() empty; the copy event's table left out; no readout button; one for numbers too; a button that runs nothing
    'sl-nocells': ([('csel', "        cells: function () { return rects.length ? selectedCells().map(function (x) { return x.td; }) : []; },", "        cells: function () { return []; },")],
                   ['L-msel-selCells', 'L-msel-selMenu', 'L-msel-roButton'], ['msel']),
    'sl-nohtml': ([('csel', "    function putData(dt, p) { dt.setData('text/plain', p.text); if (p.html) { dt.setData('text/html', p.html); } }", "    function putData(dt, p) { dt.setData('text/plain', p.text); }")], ['L-msel-selCopyRuns'], ['msel']),
    'sl-nobtn': ([('csel', "        var sf = st.numbers ? null : selFilter();", "        var sf = null;")], ['L-msel-roButton', 'L-msel-roRuns'], ['msel']),
    'sl-numbtn': ([('csel', "        var sf = st.numbers ? null : selFilter();", "        var sf = selFilter();")], ['L-msel-roNoNumbers'], ['msel']),
    'sl-btnrun': ([('csel', "        if (fb && seg && seg.contains(fb)) { var sf = selFilter(); if (sf) { sf.run(); } return; }", "        if (fb && seg && seg.contains(fb)) { return; }")], ['L-msel-roRuns'], ['msel']),
    # Alt+click: none; heard after the page's click-to-filter (the box replaced first); '#' taken too
    'sl-noalt': ([('menu', "        if (!e.altKey || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) { return; }", "        return;")], ['L-msel-altAdds'], ['msel']),
    'sl-altlate': ([('menu', "        A.filterAdd(col, v, false);\n    }, true);", "        A.filterAdd(col, v, false);\n    }, false);")], ['L-msel-altAdds'], ['msel']),
    'sl-althash': ([('menu', "        if (!c || c.nested || !col || col === '#' || isJournal(col) || !A ||", "        if (!c || c.nested || !col || isJournal(col) || !A ||")], ['L-msel-altLinkNum'], ['msel']),
})

# (2026-11-02, cfsplit 2; the user: "Yes, add it") a list column's Split by ; in the cell menu's Filter list, under Click to
# filter while that is on: hidden while it is off and on a column that is no list (guards - live has no such item either, and
# the pick is live since cfsplit), right under it with the separator's name, ticking and unticking the column's pick, the
# report's Click-to-Filter; the help's sentence
SCN = SCN + ['msplit']
CHK['msplit'] = ['hiddenOff', 'underFilter', 'notPlain', 'ticks', 'unticks', 'goneWithFilter', 'forced']
NEW_CS = {'L-msplit-' + c for c in CHK['msplit'] if c not in ('hiddenOff', 'notPlain', 'goneWithFilter')} | {'S-helpSplitMenu'}
NEW = NEW | NEW_CS
NEW = NEW - NEW_CS   # (cfsplit 2 is LIVE since f3b1ed9, 2026-11-02: old checks now)
# (2026-11-02, cfsplit 3; the user: "lets do it") Filter by value's Split by ; tab on a list column (mfvsplit: V_NAME a ; list via
# mk_harness), and a space list's tab offered but not opened first, a pick there reopening on it (mfvspace: the pick is the
# only reason it opens there - fv-reopen was GREEN on mfvsplit, whose long list opens the tab anyway). Guards (green on live too, where the dialog's
# Values pick works alone): valuesReplace, itemsClear, plainNoTab - each bitten by its mutant here.
SCN = SCN + ['mfvsplit', 'mfvspace']
CHK['mfvsplit'] = ['tabs', 'itemsList', 'itemsApply', 'itemsReopen', 'valuesReplace', 'itemsReplace', 'countsOther', 'itemsClear', 'plainNoTab']
CHK['mfvspace'] = ['spaceNotFirst', 'spaceReopen']
NEW_FV = {'L-mfvsplit-' + c for c in CHK['mfvsplit'] if c not in ('valuesReplace', 'itemsClear', 'plainNoTab')} | {'L-mfvspace-' + c for c in CHK['mfvspace']} | {'S-helpFvSplit'}
NEW = NEW | NEW_FV
NEW = NEW - NEW_FV   # (cfsplit 3 is LIVE since 6d71bc4, 2026-11-02: old checks now)
# (2026-11-02, cfsplit 4; the user: "In card detailed mode and table mode, right clicking on a split item does not offer
# filter or copy of just that item") mitem (V_NAME the mfvsplit ; lists): a right-click on one value of a cell listing
# several puts Filter to / Exclude it and its Copy first; a second value adds; guards (hold on live, where no value has
# items of its own): none on the separator, on a cell of one value, from the keyboard, on a plain column.
SCN = SCN + ['mitem']
CHK['mitem'] = ['itemMenu', 'itemCopyFirst', 'itemFilterRuns', 'itemAdds', 'itemExcludeRuns', 'itemCopyRuns', 'sepNone', 'oneNone', 'kbdNone', 'plainNone']
NEW_IT = {'L-mitem-' + c for c in CHK['mitem'] if c not in ('sepNone', 'oneNone', 'kbdNone', 'plainNone')} | {'S-helpItemMenu'}
NEW = NEW | NEW_IT
NEW = NEW - NEW_IT   # (cfsplit 4 is LIVE since 81e2699, 2026-11-02: old checks now)
MUTANTS.update({
    # no value read at the right-click; read from the keyboard too; the pair after Filter by value...; Exclude written as Filter
    # to (the menu's call, then main.js's mode); Copy taking the whole cell; a cell of one value offering them; the first value
    # instead of the one under the pointer
    'it-none': ([('menu', "        if (cell && !kbd) { cell.item = listItemOf(cell, e.clientX, e.clientY); }   // (cfsplit 4) none from the keyboard\n", "")],
                ['L-mitem-itemMenu', 'L-mitem-itemCopyFirst'], ['mitem']),
    'it-kbd': ([('menu', "if (cell && !kbd) { cell.item = listItemOf(", "if (cell) { cell.item = listItemOf(")], ['L-mitem-kbdNone'], ['mitem']),
    'it-order': ([('menu', "flt.push({ act: 'itemFilter',", "fltCmp.push({ act: 'itemFilter',")], ['L-mitem-itemMenu'], ['mitem']),
    'it-exinc': ([('menu', "run: function () { A.filterExcludeItem(col, li.value, li.delim); }", "run: function () { A.filterAddItem(col, li.value, li.delim); }")], ['L-mitem-itemExcludeRuns'], ['mitem']),
    'it-xmode': ([('main', "xf = [{ col: K, split: delim, mode: 'ex' }];", "xf = [{ col: K, split: delim }];")], ['L-mitem-itemExcludeRuns'], ['mitem']),
    'it-copywhole': ([('menu', "run: function () { copyValue(li.value); } }); }   // (cfsplit 4)", "run: function () { copyValue(cellText(cell.td)); } }); }   // (cfsplit 4)")], ['L-mitem-itemCopyRuns'], ['mitem']),
    'it-one': ([('main', "        if (its.n < 2) return null;\n", "")], ['L-mitem-oneNone'], ['mitem']),
    'it-at': ([('main', ": _pnbCfltItemAt(td, its, at.x, at.y);", ": its[0].v;")], ['L-mitem-itemMenu', 'L-mitem-sepNone'], ['mitem']),
})
MUTANTS.update({
    # the dialog: no tab; never first for a long list; first for a space too; the box's pick not read back; the lists' Apply
    # writing whole cells; the Values tab's Apply keeping the lists' pick; the ticks shared; Clear re-applying the ticks
    'fv-notab': ([('menu', "(items ? '<button type=\"button\" role=\"tab\" class=\"pnb-hp-mode\" data-hp=\"mode-items\">' + esc(dv.label) + '</button>' : '')", "''")],
                 ['L-mfvsplit-tabs', 'L-mfvspace-spaceNotFirst'], ['mfvsplit', 'mfvspace']),
    'fv-nofirst': ([('menu', "if (items && (anyI || (!any && !ranged && vals.length > 20 && dv.delim !== 'dspace'))) { mode = 'items'; }", "if (items && anyI) { mode = 'items'; }")],
                   ['L-mfvsplit-tabs'], ['mfvsplit']),
    'fv-space': ([('menu', " && dv.delim !== 'dspace'))) { mode = 'items'; }", "))) { mode = 'items'; }")], ['L-mfvspace-spaceNotFirst'], ['mfvspace']),
    'fv-reopen': ([('menu', "if (items && (anyI || (!any", "if (items && (false || (!any")], ['L-mfvspace-spaceReopen'], ['mfvspace']),
    'fv-whole': ([('menu', "                A.filterItemsApply(col, (isClear || pickedI.length === iv.length) ? null : pickedI, dv.delim, null);",
                   "                A.filterApply(col, (isClear || pickedI.length === iv.length) ? null : pickedI);")], ['L-mfvsplit-itemsApply'], ['mfvsplit']),
    'fv-keepsplit': ([('menu', "            if (anyI) { A.filterItemsApply(col, null, dv.delim, clear ? null : picked); return; }   // (cfsplit 3) the lists' pick gives way\n", "")],
                     ['L-mfvsplit-valuesReplace'], ['mfvsplit']),
    'fv-curon': ([('menu', "        function curOn() { return mode === 'items' ? onI : on; }", "        function curOn() { return on; }")], ['L-mfvsplit-itemsApply'], ['mfvsplit']),
    'fv-clear': ([('menu', "(isClear || pickedI.length === iv.length) ? null : pickedI, dv.delim, null);", "(pickedI.length === iv.length) ? null : pickedI, dv.delim, null);")],
                 ['L-mfvsplit-itemsClear'], ['mfvsplit']),
    # main.js: the whole cells' pick kept by the lists' Apply; the counts not under the other conditions
    'fv-keepwhole': ([('main', "        if (cells && cells.length) st.sel[C] = cells.slice(); else delete st.sel[C];", "        if (cells && cells.length) st.sel[C] = cells.slice();")],
                     ['L-mfvsplit-itemsReplace'], ['mfvsplit']),
    'fv-counts': ([('main', "var g = _pnbFsGroups({ fields: [{ col: C, split: split, az: true }] }, String($('#tableSearch').val() || ''));", "var g = _pnbFsGroups({ fields: [{ col: C, split: split, az: true }] }, '');")],
                  ['L-mfvsplit-countsOther', 'L-mfvsplit-itemsReopen'], ['mfvsplit']),
})
MUTANTS.update({
    # the menu: no item; shown while Click to filter is off; above it; its separator unnamed; never ticked; only ever ticking;
    # no toast
    'cs-noitem': ([('menu', "            var cs = cf ? uhMark(clickSplitItem(col, name), 'opts') : null;", "            var cs = null;")],
                  ['L-msplit-underFilter', 'L-msplit-ticks', 'L-msplit-unticks', 'L-msplit-forced'], ['msplit']),
    'cs-always': ([('menu', "        if (!st || !st.filterOn) { return null; }", "        if (!st) { return null; }")], ['L-msplit-hiddenOff', 'L-msplit-goneWithFilter'], ['msplit']),
    'cs-order': ([('menu', "            if (cs) { fl.push(cs); }", "            if (cs) { fl.unshift(cs); }")], ['L-msplit-underFilter'], ['msplit']),
    'cs-label': ([('menu', "label: 'Split by ' + st.sym, checked: !!st.on,", "label: 'Split', checked: !!st.on,")], ['L-msplit-underFilter'], ['msplit']),
    'cs-checked': ([('menu', "label: 'Split by ' + st.sym, checked: !!st.on, title: tip", "label: 'Split by ' + st.sym, checked: false, title: tip")], ['L-msplit-ticks', 'L-msplit-forced'], ['msplit']),
    'cs-run': ([('menu', "            A.setClickSplit(col, !st.on);", "            A.setClickSplit(col, true);")], ['L-msplit-unticks'], ['msplit']),
    'cs-toast': ([('menu', "            toast('<p>' + (st.on ? 'Split by '", "            if (false) toast('<p>' + (st.on ? 'Split by '")], ['L-msplit-ticks', 'L-msplit-unticks'], ['msplit']),
    # main.js: no split read; the report's Click-to-Filter not counted; the pick never written
    'cs-api': ([('main', "            return sp ? { on: sp.value, sym: sp.sym, filterOn: !!(st.on || st.forced) } : null;", "            return null;")],
               ['L-msplit-underFilter', 'L-msplit-ticks', 'L-msplit-forced'], ['msplit']),
    'cs-forced': ([('main', "filterOn: !!(st.on || st.forced) }", "filterOn: !!st.on }")], ['L-msplit-forced'], ['msplit']),
    'cs-set': ([('main', "        setClickSplit: function (col, on) { penumbraSetColOpt(col, 'split', !!on); return true; },", "        setClickSplit: function (col, on) { return true; },")],
               ['L-msplit-ticks'], ['msplit']),
    # (S-helpSplitMenu has no mutant here: this runner's mutants run browser scenarios only)
})


# (2026-11-03, menufix) Freeze greyed past the first five, the '#' heading's view link, the summary row's menu (flat and
# grouped), Clear all on a group's band and its List row. All red on live (no sumPick there: mfix's summary checks fail
# on it, as ggfix's band / List checks do: live has no Clear all there).
SCN = SCN + ['mfix', 'ggfix']
CHK['mfix'] = ['freezeGrey', 'numLink', 'sumMenu', 'sumTail', 'sumPick', 'sumBadges', 'sumNoBadge', 'sumLabel', 'sumKbd', 'sumNone', 'sumNoneTick', 'sumRestr', 'sumOrgOpen']   # (2026-12-04, optsplit) sumOrgOpen
CHK['ggfix'] = ['bandClear', 'gSumMenu', 'listClear']
NEW_MF = {'L-mfix-' + c for c in CHK['mfix']} | {'L-ggfix-' + c for c in CHK['ggfix']}
NEW = NEW | NEW_MF
NEW = NEW - NEW_MF   # (menufix is LIVE since 5b124ce, 2026-11-03: old checks now)
# (2026-11-03, menufix2) the "View Last Page" row's menu: red on menufix's live build
SCN = SCN + ['mfix2']
CHK['mfix2'] = ['linkMenu', 'linkOnLink', 'linkLast', 'linkAll']
NEW_MF2 = {'L-mfix2-' + c for c in CHK['mfix2']}
NEW = NEW | NEW_MF2
NEW = NEW - NEW_MF2   # (menufix2 is LIVE since f4cc45a, 2026-11-03: old checks now)
# (2026-11-03, pgflt) Filter to this page: red on live (no item)
SCN = SCN + ['mpage']
CHK['mpage'] = ['pgCell', 'pgRun', 'pgOne', 'pgSorted', 'pgReplace', 'pgNumHead', 'pgLink', 'pgAll']
NEW_PG = {'L-mpage-' + c for c in CHK['mpage']}
NEW = NEW | NEW_PG
NEW = NEW - NEW_PG   # (pgflt is LIVE since c0bb45e, 2026-11-03: old checks now)
MUTANTS.update({
    'pg-none': ([('menu', "            var pgi = grouped ? null : pageFilterItem(A);   // (pgflt) Filter to this page", "            var pgi = null;")],
                ['L-mpage-pgCell', 'L-mpage-pgRun', 'L-mpage-pgOne', 'L-mpage-pgSorted', 'L-mpage-pgReplace', 'L-mpage-pgAll'], ['mpage']),
    'pg-head': ([('menu', "        var pgh = (isNum && !cell && !grouped) ? pageFilterItem(A) : null;   // (pgflt) the '#' heading: Filter to this page", "        var pgh = null;")], ['L-mpage-pgNumHead'], ['mpage']),
    'pg-link': ([('menu', "            var pgs = pageFilterItem(A);   // (pgflt) ...or this page's own summary", "            var pgs = null;")], ['L-mpage-pgLink'], ['mpage']),
    'pg-range': ([('main', "        var run = nums.every(function (n, i) { return n === nums[0] + i; });", "        var run = false;")], ['L-mpage-pgRun'], ['mpage']),
    'pg-set': ([('main', "        st2.sel['#'] = run ? [] : nums.map(String);", "        st2.sel['#'] = [];")], ['L-mpage-pgSorted'], ['mpage']),
    'pg-keep': ([('main', "        st.range['#'] = run ? { min: String(nums[0]), max: String(nums[nums.length - 1]) } : { min: '', max: '' };",
                  "        st.range['#'] = run ? { min: String(nums[0]), max: String(nums[nums.length - 1]) } : (st.range['#'] || { min: '', max: '' });")], ['L-mpage-pgReplace'], ['mpage']),
    'pg-one': ([('main', "        if (pages <= 1) return { ok: false, why: 'There is only one page' };", "        if (false) return { ok: false, why: 'There is only one page' };")], ['L-mpage-pgOne'], ['mpage']),
    'pg-all': ([('main', "        if (rpp === 'all') return { ok: false, why: 'Rows per page is All' };", "        if (false) return { ok: false, why: 'Rows per page is All' };")], ['L-mpage-pgAll'], ['mpage']),
})
MUTANTS.update({
    'mf2-link': ([('menu', "        if (td.parentNode.classList.contains('total-row-link')) { return api() ? { td: td, link: true } : null; }", "        if (td.parentNode.classList.contains('total-row-link')) { return null; }")],
                 ['L-mfix2-linkMenu', 'L-mfix2-linkOnLink', 'L-mfix2-linkLast', 'L-mfix2-linkAll'], ['mfix2']),
    'mf2-linkctl': ([('menu', "        if (ctl && ctl.id !== 'viewLastPageLink') { return null; }", "        if (ctl) { return null; }")], ['L-mfix2-linkOnLink'], ['mfix2']),
    'mf2-allrows': ([('menu', "                    rpp.value = 'all';", "                    rpp.value = rpp.value;")], ['L-mfix2-linkAll'], ['mfix2']),
})
MUTANTS.update({
    # Freeze past five: nothing (as before); the view link alone never offered
    'mf-freeze': ([('menu', "            else if (pos > A.frozenMax && pos < vis.length) {", "            else if (false) {")], ['L-mfix-freezeGrey'], ['mfix']),
    'mf-numlink': ([('menu', "        else if (vlOk && isNum && !cell) {", "        else if (false) {")], ['L-mfix-numLink'], ['mfix']),
    # the summary row: no menu; None never ticked; the label's own branch gone; the restricted viewer offered the types
    'mf-nosum': ([('menu', "        var smt = sumTarget(e.target);", "        var smt = null;")],
                 ['L-mfix-sumMenu', 'L-mfix-sumTail', 'L-mfix-sumPick', 'L-mfix-sumLabel', 'L-mfix-sumKbd', 'L-ggfix-gSumMenu'], ['mfix', 'ggfix']),
    'mf-noneTick': ([('menu', "checked: !now, title: 'No summary for this column'", "checked: false, title: 'No summary for this column'")], ['L-mfix-sumNoneTick'], ['mfix']),
    'mf-tick': ([('menu', "note: ty.badge, checked: now === ty.key,", "note: ty.badge, checked: false,")], ['L-mfix-sumMenu'], ['mfix']),
    # (2026-11-17) mf-label, mf-clear re-anchored: a breakdown's first cell is a label too (bd), and a menu can say noClear
    # (2026-12-07, marksweep) mf-label once more: a breakdown's label is asked about Column Options first, on a line of its own
    'mf-label': ([('menu', "            return { td: td, label: true, bd: isBd };\n", "            return null;\n")], ['L-mfix-sumLabel'], ['mfix']),
    'mf-restr': ([('menu', "        if (info && !restricted) {\n            var keep", "        if (info) {\n            var keep")], ['L-mfix-sumRestr'], ['mfix']),
    'mf-nocopy': ([('menu', "        if (v) { items.push({ act: 'sumCopy',", "        if (false) { items.push({ act: 'sumCopy',")], ['L-mfix-sumTail'], ['mfix']),
    # main.js: a pick never made; the badges never switched; None not the badge's (no Undo)
    'mf-pick': ([('main', "            else if (PENUMBRA_SUMMARY_TYPES[type] && type !== 'formula') { _spCommitBadgePick(col, type); }", "            else { }")], ['L-mfix-sumPick'], ['mfix']),
    'mf-badges': ([('main', "        setSumBadges: function (on) { _spSetSummaryBadges(!!on); },", "        setSumBadges: function (on) { },")], ['L-mfix-sumBadges'], ['mfix']),
    'mf-none': ([('main', "            if (type === 'none') { _spBadgePickNone(col); }", "            if (type === 'none') { _spCommitBadgePick(col, false); }")], ['L-mfix-sumNone'], ['mfix']),
    # Clear all: only where buildItems put it (as before)
    'mf-clear': ([('menu', "        if (!c && cur && !cur.bd && !cur.cmp && !cur.noClear) { c = clearItem(); }", "        if (false) { c = clearItem(); }")], ['L-ggfix-bandClear', 'L-ggfix-listClear'], ['ggfix']),
})

# (2026-11-05, dtpick) a date column's Chart by list: red on live (no item); chText and chHidden hold on live (guards)
SCN = SCN + ['mchart']
CHK['mchart'] = ['chItem', 'chList', 'chNoHour', 'chSuggest', 'chRuns', 'chText', 'chHidden']
NEW_CH = {'L-mchart-' + c for c in CHK['mchart'] if c not in ('chText', 'chHidden')}
NEW = NEW | NEW_CH
NEW = NEW - NEW_CH   # (dtpick is LIVE since 6fdb836, 2026-11-05: old checks now)
MUTANTS.update({
    'ch-none': ([('menu', "        if (cvar.length) {\n            use.push({ act: 'chartByList'", "        if (false) {\n            use.push({ act: 'chartByList'")],
                ['L-mchart-chItem', 'L-mchart-chList', 'L-mchart-chNoHour', 'L-mchart-chSuggest', 'L-mchart-chRuns'], ['mchart']),
    'ch-noraw': ([('menu', "                    var list = [{ act: 'chartAs-raw',", "                    var list = [], unused = [{ act: 'chartAs-raw',")], ['L-mchart-chList', 'L-mchart-chRuns'], ['mchart']),
    'ch-vis': ([('main', "        if (!$('#visualizeBtn').is(':visible')) return out;", "        if (false) return out;")], ['L-mchart-chHidden'], ['mchart']),
    'ch-kind': ([('main', "                if (!def || (def.kind !== 'period' && def.kind !== 'cycle')) return;", "                if (!def) return;")], ['L-mchart-chText'], ['mchart']),
    'ch-sug': ([('main', "suggested: !light && sf.split === sug });", "suggested: false });")], ['L-mchart-chSuggest'], ['mchart']),
    # (2026-11-17) second edit added: c53b3e2 (2026-11-05, "Hour needs a time") gave the Hour split minGran 3, so the list is
    # guarded twice and lifting dtpick's line alone changed nothing (the mutant stayed green). Both lifted = Hour offered again
    'ch-hour': ([('main', "                if (id === 'hour' && gran < 3) return;", "                if (false) return;"),
                 ('main', "hour: { kind: 'cycle', label: 'Hour', chip: 'Hr', ex: '00–23', minGran: 3,", "hour: { kind: 'cycle', label: 'Hour', chip: 'Hr', ex: '00–23', minGran: 1,")],
                ['L-mchart-chList', 'L-mchart-chNoHour'], ['mchart']),
    'ch-arg': ([('menu', "                            run: function () { A.chartColumn(col, v.id); } });", "                            run: function () { A.chartColumn(col); } });")], ['L-mchart-chRuns'], ['mchart']),
})

# (2026-11-05, dtpick B) the start/end pair's Chart active by list: red on live (no item); acNone holds on live (a guard)
SCN = SCN + ['mactive']
CHK['mactive'] = ['acItem', 'acTitle', 'acList', 'acRuns', 'acNone']
NEW_AC = {'L-mactive-' + c for c in CHK['mactive'] if c != 'acNone'}
NEW = NEW | NEW_AC
NEW = NEW - NEW_AC   # (dtpick B is LIVE since 21b830a, 2026-11-05: old checks now)
MUTANTS.update({
    'ac-none': ([('menu', "        if (avar.length) {\n            use.push({ act: 'chartActiveList'", "        if (false) {\n            use.push({ act: 'chartActiveList'")],
                ['L-mactive-acItem', 'L-mactive-acTitle', 'L-mactive-acList', 'L-mactive-acRuns'], ['mactive']),
    'ac-sug': ([('menu', "label: v.label + (v.suggested ? ' (suggested)' : ''), run: function () { A.chartActive(col, v.id); }", "label: v.label, run: function () { A.chartActive(col, v.id); }")], ['L-mactive-acList'], ['mactive']),
    'ac-arg': ([('menu', "run: function () { A.chartActive(col, v.id); }", "run: function () { A.chartActive(col, 'fy' + v.id); }")], ['L-mactive-acRuns'], ['mactive']),
})

# (2026-11-05, bdbucket older issues; the user: "fix the older issues") the column menu's Distinct column groups where the
# report hides Clipboard too (the user's 10-27 rule: that option hides only its Copy button): fmGroupsNone's clipboard half
# flips; fm-grpclip flips with it (the gate put back)
NEW_CLIP = {'L-mfltm-fmGroupsNone'}
NEW = NEW | NEW_CLIP
NEW = NEW - NEW_CLIP   # (the bdbucket older issues are LIVE since c53b3e2, 2026-11-05: old checks now)
MUTANTS['fm-grpclip'] = ([('menu', "typeof A.groupValues === 'function' && typeof A.groupVariants === 'function')\n",
                           "typeof A.groupValues === 'function' && typeof A.groupVariants === 'function' && !document.body.classList.contains('restrict-clipboard'))\n")],
                         ['L-mfltm-fmGroupsNone'], ['mfltm'])

# (numchart, 2026-11-06; the user: "Why not apply this same logic when its a currency/number?") a number or money column's
# Chart by list: red on live (no list on a number column); ncNotText, ncIdNum and ncItem (the item's place, given a
# stubbed list) hold on live (guards). (dtpick's ch-kind bit through mchart's chText on V_AMOUNT, which takes the number
# branch now: it bites through ncIdNum - a number column named like an id, the one place left where the date list's
# period/cycle filter drops anything. ch-hour is DEAD on live as well: the registry's Hour has minGran 3, so its line
# is redundant - left for its own round.)
SCN = SCN + ['mnchart']
CHK['mnchart'] = ['ncReal', 'ncNotText', 'ncIdNum', 'ncItem', 'ncTitle', 'ncList', 'ncSep', 'ncSuggest', 'ncDateTitle', 'ncDates', 'ncRuns']
NEW_NC = {'L-mnchart-' + c for c in CHK['mnchart'] if c not in ('ncNotText', 'ncIdNum', 'ncItem')}
NEW = NEW | NEW_NC
MUTANTS['ch-kind'] = (MUTANTS['ch-kind'][0], ['L-mnchart-ncIdNum'], ['mnchart'])
MUTANTS.update({
    'nc-none': ([('menu', "        if (cvar.length && cvar[0].measure) {\n", "        if (false) {\n")],
                ['L-mnchart-ncReal', 'L-mnchart-ncTitle', 'L-mnchart-ncList', 'L-mnchart-ncSep', 'L-mnchart-ncSuggest', 'L-mnchart-ncDateTitle', 'L-mnchart-ncDates', 'L-mnchart-ncRuns'], ['mnchart']),
    'nc-main': ([('main', "            if (_vizIsMeasureCol(col, masterRowData)) return _vizMeasureVariants(col, light);", "            if (false) return _vizMeasureVariants(col, light);")], ['L-mnchart-ncReal'], ['mnchart']),
    'nc-sep': ([('menu', "if (list.length && list[list.length - 1] !== '-' && !list.some(function (it) { return it && it.bins; })) { list.push('-'); }", "if (false) { list.push('-'); }")], ['L-mnchart-ncSep'], ['mnchart']),
    'nc-sug': ([('menu', "function sug(v) { return v.suggested ? ' (suggested)' : ''; }", "function sug(v) { return ''; }")], ['L-mnchart-ncSuggest'], ['mnchart']),
    'nc-third': ([('menu', "            if (v.kind === 'date' && v.periods && v.periods.length) {", "            if (false) {")], ['L-mnchart-ncDateTitle', 'L-mnchart-ncDates', 'L-mnchart-ncRuns'], ['mnchart']),
    'nc-period': ([('menu', "run: function () { A.chartColumn(col, p.id); } };", "run: function () { A.chartColumn(col, v.id); } };")], ['L-mnchart-ncRuns'], ['mnchart']),
    'nc-catarg': ([('menu', "title: 'The ' + word + ' of ' + name + ' by ' + nameOf(v.token),\n                run: function () { A.chartColumn(col, v.id); } });", "title: 'The ' + word + ' of ' + name + ' by ' + nameOf(v.token),\n                run: function () { A.chartColumn(col, v.token); } });")], ['L-mnchart-ncRuns'], ['mnchart']),
    'nc-title': ([('menu', "title: 'Open the chart builder with the ' + cmw + ' of this column by the column you pick',", "title: 'Open the chart builder with this column on the X axis',")], ['L-mnchart-ncTitle'], ['mnchart']),
})

# (2026-11-06, wcagser; WCAG 2.1.1 / 1.3.1 / 4.1.2) Filter by value's tabs by keyboard (Left / Right wrapping, Home / End, the
# panel following; aria-controls) and Column stats' lines as read-only menu items the arrow keys reach, each "Label: value"
# (a toggle's and a Notes column's too). Red on live (only a click switches tabs; the lines are role=presentation and the
# keyboard never lands on one); wsLook holds on live (a guard: the lines keep their look)
SCN = SCN + ['mwcag']
CHK['mwcag'] = ['wtAria', 'wtRight', 'wtLeft', 'wtHomeEnd', 'wsNum', 'wsToggle', 'wsNotes', 'wsEnter', 'wsEsc', 'wsLook']
NEW_WCAG = {'L-mwcag-' + c for c in CHK['mwcag'] if c != 'wsLook'}
NEW = NEW | NEW_WCAG
MUTANTS.update({
    'wc-tabkey': ([('menu', "            setMode(go.getAttribute('data-hp').slice(5));\n", "\n")], ['L-mwcag-wtRight', 'L-mwcag-wtLeft', 'L-mwcag-wtHomeEnd'], ['mwcag']),
    'wc-statline': ([('menu', ".querySelectorAll('.pnb-hm-item, .pnb-hm-info[role=\"menuitem\"]')", ".querySelectorAll('.pnb-hm-item')")],
                    ['L-mwcag-wsNum', 'L-mwcag-wsToggle', 'L-mwcag-wsNotes', 'L-mwcag-wsEnter', 'L-mwcag-wsEsc'], ['mwcag']),
})

NEW = NEW - NEW_WCAG   # (wcagser is LIVE since 42e8b5f, 2026-11-06: old checks now)
# (2026-11-06, wcagsweep) the filter tabs leave a modified arrow to the browser; Most common's items named "<value>, <count> rows"
CHK['mwcag'] = CHK['mwcag'] + ['wtModKey', 'wsTopName']
NEW = NEW | {'L-mwcag-wtModKey', 'L-mwcag-wsTopName'}
MUTANTS.update({
    'wc-modkey': ([('menu', "if (!tb || e.altKey || e.ctrlKey || e.metaKey) { return; }", "if (!tb) { return; }")], ['L-mwcag-wtModKey'], ['mwcag']),
    'wc-topname': ([('menu', "aria: shown + ', ' + n(t.n) + (t.n === 1 ? ' row' : ' rows'), title: t.v === ''", "title: t.v === ''")], ['L-mwcag-wsTopName'], ['mwcag']),
})

# (2026-12-05, delhide) Delete (or Backspace) with a whole column selected offers to hide it: cellsel's key on to colmenu's
# offerHide, end to end - the menu "Hide NAME?" (Hide this column, Enter; Cancel, Esc), Esc keeps, Enter hides with Undo and
# the focus on the cell taking its place (a grouped view's too, after the redraw), the last column's notice, no offer for a
# viewer who may not arrange the columns / in a snapshot comparison / outside the table and its groups / for '#', a hidden or
# an unknown column, and the editor's marker while Column Organization is kept from viewers. LIVE as ca8f873: old checks for
# --control (not in NEW).
SCN = SCN + ['mdelhide']
CHK['mdelhide'] = ['dhMenu', 'dhTaken', 'dhEscKeeps', 'dhEnterHides', 'dhFocusNext', 'dhUndo', 'dhLast', 'dhRestricted', 'dhCompare',
                   'dhGuards', 'dhMarker', 'dhGrouped']
MUTANTS.update({
    'dh-csel': ([('csel', "        if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey", "        if (false && (e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey")],
                ['L-mdelhide-dhMenu', 'L-mdelhide-dhTaken'], ['mdelhide']),
    'dh-restr': ([('menu', "typeof A.restricted !== 'function' || A.restricted()) { return null; }\n        if (document.body", "typeof A.restricted !== 'function') { return null; }\n        if (document.body")],
                 ['L-mdelhide-dhRestricted'], ['mdelhide']),
    'dh-cmp': ([('menu', "        if (document.body.classList.contains('snapshot-comparison-active')) { return null; }\n        var l = A.layout();", "        var l = A.layout();")],
               ['L-mdelhide-dhCompare'], ['mdelhide']),
    'dh-table': ([('menu', "if (!T || !T.closest || (T.id !== 'resultsTable' && !(box && box.classList && box.classList.contains('group-content') && T.closest('#groupedResultsContainer')))) { ok = false; return; }", "if (!T || !T.closest) { ok = false; return; }")],
                 ['L-mdelhide-dhGuards'], ['mdelhide']),
    'dh-last': ([('menu', "        if (!ar.left) { toast(many ? '<p>' + KEEP_WHY + '.</p>' : LAST_SHOWN, 5000); return true; }\n", "")],
                ['L-mdelhide-dhLast'], ['mdelhide']),
    # (both re-anchored 2026-12-06: delsweep G1 keeps the row where it was before the focus goes, glkeep finds it again with rowAt)
    'dh-focus': ([('menu', " if (y0 !== null && !far) { keepRow(nx, y0); } S.activate(nx, far); }\n", " if (y0 !== null && !far) { keepRow(nx, y0); } }\n")], ['L-mdelhide-dhFocusNext', 'L-mdelhide-dhGrouped'], ['mdelhide']),
    'dh-refind': ([('menu', "        if (!tr || !tr.isConnected) { tr = rowAt(path, ri); }\n", "")], ['L-mdelhide-dhGrouped'], ['mdelhide']),
    'dh-uh': ([('menu', "run: function () { setCols(ar, false, at); } }, 'columns'),", "run: function () { setCols(ar, false, at); } }, 'nope'),")], ['L-mdelhide-dhMarker'], ['mdelhide']),
    'dh-clear': ([('menu', "{ focusEl: at, kbd: true, noClear: true, stats: 'Undo or Show column(s) brings it back' }", "{ focusEl: at, kbd: true, stats: 'Undo or Show column(s) brings it back' }")],
                 ['L-mdelhide-dhMenu'], ['mdelhide']),
})

# (2026-12-16, headsel) whole columns selected by their headings: the selection's menu (on a heading of theirs too), its copies,
# Hide / Show only these columns, Delete's one question for them all, a column's Copy > This entire column; a grouped view
SCN = SCN + ['mselcols', 'mselgrp']
CHK['mselcols'] = ['mcOpens', 'mcPage', 'mcItems', 'mcLabels', 'mcOnCell', 'mcOutside', 'mcOne', 'mcOther', 'mcCopy', 'mcCells', 'mcCellList', 'mcEntire', 'mcHide', 'mcHideFocus', 'mcHideUndo',
                   'mcOnly', 'mcOnlyUndo', 'mcGrey', 'mcDelLast', 'mcDel', 'mcDelEsc', 'mcRestricted', 'mcMarker', 'mcCompare', 'mcGuards', 'mcNoButton', 'mcKbd']
CHK['mselgrp'] = ['mgOpens', 'mgCopy', 'mgEntire', 'mgHide', 'mgUndo']
NEW_HS = {'L-mselcols-' + c for c in CHK['mselcols'] if c not in ('mcGuards', 'mcOther', 'mcOutside')} | {'L-mselgrp-' + c for c in CHK['mselgrp']}   # (those three hold without it too)
NEW = NEW | NEW_HS   # --control: red on the build before them
NEW = NEW - NEW_HS   # (headsel is LIVE since ec25150, 2026-12-16: old checks now)
MUTANTS.update({
    'hc-target': ([('menu', "        var wc = (hth && typeof S.onHead === 'function' && S.onHead(hth)) ? selCols() : null;", "        var wc = null;")], ['L-mselcols-mcOpens', 'L-mselcols-mcKbd', 'L-mselgrp-mgOpens'], ['mselcols', 'mselgrp']),
    'hc-one': ([('menu', "        if (hth && !(wc && wc.n > 1)) { return null; }", "        if (hth && !wc) { return null; }")], ['L-mselcols-mcOne'], ['mselcols']),
    'hc-filter': ([('menu', "        if (wc && colsIn(wc) > 1) { return null; }   // (headsel)", "        // (headsel)")], ['L-mselcols-mcItems', 'L-mselcols-mcNoButton'], ['mselcols']),
    'hc-page': ([('menu', "(off.text === 'this page only' ? 'this page' : 'the rows on screen')", "'the rows on screen'")], ['L-mselcols-mcPage'], ['mselcols']),
    'hc-other': ([('menu', "open(c.th, x, y, kbd, hit.th ? null : c); }", "open(c.th, x, y, kbd, c); }")], ['F-mselcols'], ['mselcols']),
    'hc-copy': ([('menu', "run: function () { if (!wc.copy()) {", "run: function () { if (!window.Penumbra.cellSel.copy()) {")], ['L-mselcols-mcCopy'], ['mselcols']),
    'hc-entire': ([('menu', "var cpCol = (!isNum && !th.closest('#snapshotComparisonContainer')) ? colCopyItem(th) : null;", "var cpCol = null;")], ['L-mselcols-mcEntire', 'L-mselgrp-mgEntire'], ['mselcols', 'mselgrp']),
    'hc-hashcol': ([('menu', "var cpCol = (!isNum && !th", "var cpCol = (!th"), ('csel', "id === null || id === '#' || !A || typeof A.fillCells", "id === null || !A || typeof A.fillCells")], ['L-mselcols-mcEntire'], ['mselcols']),
    'hc-cell': ([('menu', "            if (wc && wc.n > 1 && wc.has(cell.td)) { cellCps.push(selColsItem(wc, 'The selected columns')); }\n", "")], ['L-mselcols-mcCellList'], ['mselcols']),
    'hc-onefirst': ([('menu', "else if (picked(c.colId)) { c.visible = false; } });", "else if (String(c.colId) === ar.ids[0]) { c.visible = false; } });")], ['L-mselcols-mcHide', 'L-mselcols-mcDel', 'L-mselgrp-mgHide'], ['mselcols', 'mselgrp']),
    'hc-only': ([('menu', "if (only) { c.visible = picked(c.colId); }", "if (only) { c.visible = !picked(c.colId); }")], ['L-mselcols-mcOnly'], ['mselcols']),
    'hc-focus': ([('menu', "        if (k >= 0) { k = was.slice(0, k).filter(function (c) { return picked(c.getAttribute('data-column')) === only; }).length; }   // its place among the cells that stay\n", "")], ['L-mselcols-mcHideFocus', 'L-mselcols-mcOnly'], ['mselcols']),
    'hc-names': ([('menu', "var said = nm.length > 2 ?", "var said = nm.length > 99 ?")], ['L-mselcols-mcOnlyUndo'], ['mselcols']),
    'hc-left': ([('menu', "return c.visible && !no[c.colId] && ids.indexOf(String(c.colId)) < 0; }).length };", "return c.visible && !no[c.colId]; }).length };")], ['L-mselcols-mcGrey', 'L-mselcols-mcDelLast'], ['mselcols']),
    'hc-twice': ([('menu', "                if (ids.indexOf(id) >= 0) { return; }\n", "")], ['L-mselgrp-mgHide'], ['mselgrp']),
    'hc-unknown': ([('menu', "                if (j < 0 || !l.cols[j].visible) { ok = false; return; }\n", "                if (j < 0 || !l.cols[j].visible) { return; }\n")], ['L-mselcols-mcGuards'], ['mselcols']),
    'hc-restr': ([('menu', "typeof A.restricted !== 'function' || A.restricted()) { return null; }\n        if (document.body", "typeof A.restricted !== 'function') { return null; }\n        if (document.body")], ['L-mselcols-mcRestricted'], ['mselcols']),
    'hc-cmp': ([('menu', "        if (document.body.classList.contains('snapshot-comparison-active')) { return null; }\n        var l = A.layout();", "        var l = A.layout();")], ['L-mselcols-mcCompare'], ['mselcols']),
    'hc-uh': ([('menu', "run: function () { setCols(ar, false, td, hit.th); } }, 'columns'),", "run: function () { setCols(ar, false, td, hit.th); } }, 'nope'),")], ['L-mselcols-mcMarker'], ['mselcols']),
    'hc-kbdfocus': ([('menu', "((hit.th && kbd && document.activeElement === hit.th) ? hit.th : hit.td);", "hit.td;")], ['L-mselcols-mcKbd'], ['mselcols']),
})

# (2026-12-16, hssweep) the bug sweep of whole columns: the focus after the selection's menu was opened with the mouse on a heading; a
# snapshot comparison's Copy lists (this column, the columns selected)
SCN = SCN + ['mselfix', 'ggcmpsel', 'mselone', 'mselna', 'mselkeep', 'ggselkeep', 'ggseltwo', 'mseltinfo']
CHK['mselfix'] = ['mxEscCell', 'mxEscClears', 'mxRunAll']
CHK['ggcmpsel'] = ['saneCmp', 'mxCmpHead', 'mxCmpCell', 'mxCmpNum', 'mxCmpSel', 'mxCmpOut', 'mxCmpOne']
CHK['mselone'] = ['moValue', 'moNotesOwn', 'moNotesSel', 'moNotesSay', 'moNoNotes', 'moNested', 'moRound']
CHK['mselna'] = ['saneNa', 'naLeft', 'naAll', 'naDel', 'naGroup', 'naGroupSearch']
CHK['mselkeep'] = ['saneOrder', 'mkHide', 'mkDelete', 'mkOnly', 'mkNear']
CHK['ggselkeep'] = ['saneStacked', 'skMenu', 'skDelete', 'skOther']
CHK['ggseltwo'] = ['gtDelete', 'gtSame', 'gtCount', 'gtFilter', 'gtNoFilter', 'gtTip']
CHK['mseltinfo'] = ['tiCopy', 'tiSaid']
NEW_HM = {'S-helpCols', 'L-mselone-moRound', 'L-mselone-moNotesSay', 'L-ggseltwo-gtCount', 'L-mselone-moValue', 'L-mselone-moNotesOwn', 'L-mselone-moNotesSel', 'L-mselone-moNested', 'L-mselna-naLeft', 'L-mselna-naAll', 'L-mselna-naDel', 'L-mselna-naGroup', 'L-mselna-naGroupSearch',
          'L-mselkeep-mkHide', 'L-mselkeep-mkDelete', 'L-mselkeep-mkOnly', 'L-ggselkeep-skDelete', 'L-ggselkeep-skOther', 'L-ggseltwo-gtDelete', 'L-ggseltwo-gtSame', 'L-ggseltwo-gtFilter', 'L-ggseltwo-gtTip', 'L-mseltinfo-tiCopy', 'L-mseltinfo-tiSaid'}
NEW_HF = {'L-mselfix-mxEscCell', 'L-mselfix-mxRunAll', 'L-ggcmpsel-mxCmpHead', 'L-ggcmpsel-mxCmpCell', 'L-ggcmpsel-mxCmpSel', 'L-ggcmpsel-mxCmpOut', 'L-ggcmpsel-mxCmpOne'}
NEW = NEW | NEW_HF | NEW_HM   # --control: red on the build before them
NEW = NEW - NEW_HF - NEW_HM   # (hssweep is LIVE since 7dd531f, 2026-12-17: old checks now)
MUTANTS.update({
    'hf-mouse': ([('menu', "((hit.th && kbd && document.activeElement === hit.th) ? hit.th : hit.td);", "((hit.th && document.activeElement === hit.th) ? hit.th : hit.td);")], ['L-mselfix-mxEscCell'], ['mselfix']),
    'hf-cmpcol': ([('menu', "                if (cco) { cco.noPal = true; cmc.push(cco); }\n", "")], ['L-ggcmpsel-mxCmpHead', 'L-ggcmpsel-mxCmpCell'], ['ggcmpsel']),
    'hf-cmpsel': ([('menu', "{ cmc.unshift(selColsItem(cmw, 'The selected columns')); }", "{ }")], ['L-ggcmpsel-mxCmpSel'], ['ggcmpsel']),
    'hf-cmpout': ([('menu', "if (cmw && cmw.n > 1 && (t.kind === 'cell' ? cmw.has(t.td) : window.Penumbra.cellSel.onHead(th))) {", "if (cmw && cmw.n > 1) {")], ['L-ggcmpsel-mxCmpOut'], ['ggcmpsel']),
    'hf-cmpnum': ([('menu', "            if (!isNum) {\n                var cmw = selCols(), cco", "            if (true) {\n                var cmw = selCols(), cco")], ['L-ggcmpsel-mxCmpNum'], ['ggcmpsel']),
    # ...round two: the menus' review
    'hm-value': ([('menu', "            if ((!sel || wc) && !isNum && !isJournal(col)) { var cvt", "            if (!sel && !isNum && !isJournal(col)) { var cvt")], ['L-mselone-moValue'], ['mselone']),
    'hm-notesown': ([('menu', " || (typeof P.journalNotesSkip === 'function' && P.journalNotesSkip(el))) { return null; }   // (hssweep) notes: as Distinct", ") { return null; }   // (hssweep) notes: as Distinct")], ['L-mselone-moNotesOwn'], ['mselone']),
    'hm-notesgrey': ([('menu', "disabled: !wc.copies, why: NO_NOTES,", "why: NO_NOTES,")], ['L-mselone-moNotesSel'], ['mselone']),
    'hm-notestip': ([('menu', "'a column' : 'columns') + (wc.notes ? '. ' + NO_NOTES : ''),", "'a column' : 'columns') + '. ' + NO_NOTES,")], ['L-mselone-moNoNotes'], ['mselone']),
    'hm-nested': ([('menu', "            if (nwc && nwc.n > 1 && nwc.has(cell.td)) { cellCps.push(selColsItem(nwc, 'The selected columns')); }\n", "")], ['L-mselone-moNested'], ['mselone']),
    'hm-nestany': ([('menu', "if (nwc && nwc.n > 1 && nwc.has(cell.td)) { cellCps", "if (nwc || true) { nwc = nwc || { rows: 1, n: 1, copies: 1 }; cellCps")], ['L-mselone-moNested'], ['mselone']),
    'hm-na': ([('menu', "return c.visible && !no[c.colId] && ids", "return c.visible && ids")], ['L-mselna-naLeft', 'L-mselna-naAll', 'L-mselna-naDel', 'L-mselna-naGroup'], ['mselna']),
    'hm-nagroup': ([('menu', "        if (document.body.classList.contains('group-mode-active')) { return (typeof window._pnbNaHidEverywhere === 'function' && window._pnbNaHidEverywhere()) || {}; }\n", "")], ['L-mselna-naGroupSearch'], ['mselna']),
    'hm-still': ([('menu', "S.activate(nx, far); }\n", "S.activate(nx); }\n")], ['L-mselkeep-mkHide', 'L-mselkeep-mkDelete'], ['mselkeep']),
    'hm-keep': ([('menu', "        if (keep && keep.isConnected) { keepRow(keep, ky); }\n", "")], ['L-mselkeep-mkHide', 'L-mselkeep-mkDelete'], ['mselkeep']),
    'hm-sight': ([('menu', "        while (k < hs.length && !hs[k].getClientRects().length) { k++; }\n        if (k < hs.length) { var h = hs[k]", "        if (false) { var h = hs[k]")], ['L-mselkeep-mkHide'], ['mselkeep']),
    'hm-group': ([('menu', "                if (!sel && (by || f.bpath)) { boxes = boxes.concat(", "                if (false) { boxes = boxes.concat(")], ['L-ggselkeep-skOther'], ['ggselkeep']),
    'hm-most': ([('menu', ".sort(function (a, b) { return part(b) - part(a); })); }", "); }")], ['L-ggselkeep-skOther'], ['ggselkeep']),
    'hm-lists': ([('menu', "var ar = arrangeOf(o.lists || [{ T: o.T,", "var ar = arrangeOf((o.lists && o.lists.length < 2) ? o.lists : [{ T: o.T,")], ['L-ggseltwo-gtDelete'], ['ggseltwo']),
    'hm-same': ([('menu', "hm = !!ar && ar.ids.length > 1;   // (hssweep)", "hm = wc.n > 1;   // (hssweep)")], ['L-ggseltwo-gtSame'], ['ggseltwo']),
    'hm-filter': ([('menu', "        if (wc && colsIn(wc) > 1) { return null; }   // (headsel)", "        if (wc && wc.n > 1) { return null; }   // (headsel)")], ['L-ggseltwo-gtFilter'], ['ggseltwo']),
    'hm-nofilter': ([('menu', "        return ids.length;\n    }\n    function selPicks(", "        return 1;\n    }\n    function selPicks(")], ['L-ggseltwo-gtNoFilter'], ['ggseltwo']),
    'hm-tip': ([('menu', "(el.closest('.group-content') ? 'of this group the filter keeps' : 'the filter keeps, on every page')", "'the filter keeps, on every page'")], ['L-ggseltwo-gtTip'], ['ggseltwo']),
    # (2026-12-17, hssweep) the second reading: a redraw that names no row, one column in two groups, the Notes column alone
    'hr-names': ([('menu', "                if (!sel && (by || f.bpath)) { boxes = boxes.concat(", "                if (!sel) { boxes = boxes.concat(")], ['L-ggkeep-gkNoName'], ['ggkeep']),
    'hr-count': ([('menu', "var nc = colsIn(wc);", "var nc = wc.n;")], ['L-ggseltwo-gtCount', 'L-mselgrp-mgHide'], ['ggseltwo', 'mselgrp']),
    'hr-many': ([('menu', "many = !!wc && colsIn(wc) > 1;", "many = !!wc && wc.n > 1;")], ['L-ggseltwo-gtCount'], ['ggseltwo']),
    'hr-groups': ([('menu', "(wc.tables > 1 ? ' in ' + wc.tables", "(false ? ' in ' + wc.tables")], ['L-ggseltwo-gtCount', 'L-mselgrp-mgHide'], ['ggseltwo', 'mselgrp']),
    'hr-notessay': ([('menu', "(wc.copies ? '; a copy takes all '", "(true ? '; a copy takes all '")], ['L-mselone-moNotesSay'], ['mselone']),
    'hm-tisaid': ([('csel', "isPivot(q.T) || q.T.classList.contains('infobox-drill-table')) { continue; }", "isPivot(q.T)) { continue; }")], ['L-mseltinfo-tiSaid'], ['mseltinfo']),
    'hm-ticopy': ([('csel', "one.kind === 'pivot' || (one.kind === 'drill' && !one.T.classList.contains('pnb-breakdown'));", "one.kind === 'pivot';")], ['L-mseltinfo-tiCopy'], ['mseltinfo']),
})

# (2026-12-17, selswap) the selection's menu: Swap these columns (two), Column widths (one or more); a double-click on an edge
SCN = SCN + ['mselswap', 'mselwid', 'ggswap', 'gglswap', 'ggselwid']
CHK['mselswap'] = ['swItem', 'swGroup', 'swSwaps', 'swKeeps', 'swActive', 'swCopy', 'swAgain', 'swUndo', 'swKeys', 'swTwoOnly', 'swRestricted', 'swMarker']
CHK['mselwid'] = ['wiList', 'wiFit', 'wiKeeps', 'wiUndo', 'wiReset', 'wiResetOne', 'wiFocus', 'wiEdge', 'wiEdgeOther', 'wiEdgeAll', 'wiAll', 'wiOne', 'wiOff']
CHK['ggswap'] = ['gsSwap', 'gsKeeps', 'gsActive', 'gsUndo', 'gsTwo', 'gsSame']
CHK['gglswap'] = ['saneList', 'glwSwap', 'glwKeeps', 'glwPlace', 'glwUndo']
CHK['ggselwid'] = ['gwFit', 'gwUndo', 'gwSame']
NEW_SW = {'L-%s-%s' % (s, c) for s in ('mselswap', 'mselwid', 'ggswap', 'gglswap', 'ggselwid') for c in CHK[s]} - {'L-gglswap-saneList', 'L-gglswap-glwPlace', 'L-mselwid-wiEdgeOther', 'L-mselwid-wiEdgeAll', 'L-mselwid-wiOff', 'L-mselswap-swTwoOnly', 'L-ggswap-gsSame'}
CHK['ggcmpsel'] = CHK['ggcmpsel'] + ['mxCmpWid']   # (a snapshot comparison's own menu)
NEW = NEW | NEW_SW | {'L-mselcols-mcItems', 'L-mselgrp-mgOpens', 'L-ggcmpsel-mxCmpWid', 'S-helpSelSwap'}   # --control: red on the build before them
NEW = NEW - NEW_SW - {'L-mselcols-mcItems', 'L-mselgrp-mgOpens', 'L-ggcmpsel-mxCmpWid', 'S-helpSelSwap'}   # (selswap is LIVE since 4f23707, 2026-12-17: old checks now)
MUTANTS.update({
    'sw-two': ([('menu', "            if (ar.ids.length === 2) {   // (selswap)", "            if (ar.ids.length > 0) {   // (selswap)")], ['L-mselswap-swTwoOnly', 'L-ggswap-gsSame'], ['mselswap', 'ggswap']),
    'sw-group': ([('menu', "        if (wi) { items.push(wi); }\n", "        if (wi) { items.push(wi, '-'); }\n")], ['L-mselswap-swGroup'], ['mselswap']),
    'sw-move': ([('menu', "        l.cols[i] = l.cols[j];\n        l.cols[j] = a;\n        S.clear();", "        l.cols.splice(i, 1); l.cols.splice(j, 0, a);\n        S.clear();")], ['L-mselswap-swSwaps'], ['mselswap']),
    'sw-drop': ([('menu', "        S.selectColumns(tabs.filter(function (s) { return !!s.T; }), at);\n", "")], ['L-mselswap-swKeeps', 'L-ggswap-gsKeeps'], ['mselswap', 'ggswap']),
    'sw-oldtab': ([('menu', "        tabs.forEach(function (s) { if (s.path !== null) { var w = gb ?", "        tabs.forEach(function (s) { if (false) { var w = gb ?")], ['L-ggswap-gsKeeps'], ['ggswap']),
    'sw-oldat': ([('menu', "        if (!at.isConnected) { at = rowCells(rowAt(path, ri))", "        if (false) { at = rowCells(rowAt(path, ri))")], ['L-ggswap-gsActive'], ['ggswap']),
    'sw-uh': ([('menu', "swapCols(ar, wc.lists, td, hit.th); } }, 'columns'));", "swapCols(ar, wc.lists, td, hit.th); } }, 'nope'));")], ['L-mselswap-swMarker'], ['mselswap']),
    'sw-firstcell': ([('csel', "setActive(ag && inSel(ag, at) ? at : out[0].first);", "setActive(out[0].first);")], ['L-ggswap-gsActive', 'L-mselswap-swActive'], ['ggswap', 'mselswap']),
    'sw-focus': ([('csel', "            focusIfLost(anchor.td);   // (a cell moved along its row lets go of the focus)\n", "")], ['L-mselswap-swAgain', 'L-ggswap-gsActive'], ['mselswap', 'ggswap']),
    'sw-half': ([('csel', "                    if (q) { q.b0 = h.c0; q.b1 = h.c1; out.push(q); }\n", "                    if (q && !out.length) { q.b0 = h.c0; q.b1 = h.c1; out.push(q); }\n")], ['L-mselswap-swKeeps', 'L-ggswap-gsKeeps'], ['mselswap', 'ggswap']),
    'wi-one': ([('menu', "hs = selHeads(), th = hs[0], ths = many ? hs : null;", "hs = selHeads(), th = hs[0], ths = null;")], ['L-mselwid-wiList', 'L-mselwid-wiFit', 'L-ggselwid-gwFit'], ['mselwid', 'ggselwid']),
    'wi-many': ([('menu', "hs = selHeads(), th = hs[0], ths = many ? hs : null;", "hs = selHeads(), th = hs[0], ths = hs;")], ['L-mselwid-wiOne', 'L-ggselwid-gwSame'], ['mselwid', 'ggselwid']),
    'wi-grey': ([('menu', "disabled: !W.resizedThese(ths),", "disabled: false,")], ['L-mselwid-wiList'], ['mselwid']),
    'wi-off': ([('menu', "        if (!W || typeof W.fitThese !== 'function' || !S || typeof S.headings !== 'function') { return []; }\n", "        if (!S || typeof S.headings !== 'function') { return []; }\n")], ['L-mselwid-wiOff'], ['mselwid']),
    'wi-cmp': ([('menu', "widthItems(th, isNum, false, isNum ? null : selHeadsWith(t.kind === 'cell' ? t.td : th)); } });", "widthItems(th, isNum, false, null); } });")], ['L-ggcmpsel-mxCmpWid'], ['ggcmpsel']),
    'wi-cmpany': ([('menu', "hs = (wc && colsIn(wc) > 1 && (x.tagName === 'TH' ? window.Penumbra.cellSel.onHead(x) : wc.has(x))) ? selHeads() : [];", "hs = wc ? selHeads() : [];")], ['L-ggcmpsel-mxCmpWid'], ['ggcmpsel']),
    'wi-focus': ([('menu', "        close(cur.kbd || !!cur.sel);", "        close(cur.kbd);")], ['L-mselwid-wiFocus'], ['mselwid']),
    'wi-edge': ([('colw', "var sel = (c.view === 'pivot' || e.shiftKey) ? null : selectedWith(c);", "var sel = null;")], ['L-mselwid-wiEdge'], ['mselwid']),
    'wi-edgeany': ([('colw', "var cs = ths.indexOf(c.th) >= 0 ? colsFor(ths) : [];", "var cs = colsFor(ths);")], ['L-mselwid-wiEdgeOther'], ['mselwid']),
    'wi-edgeshift': ([('colw', "var sel = (c.view === 'pivot' || e.shiftKey) ? null : selectedWith(c);", "var sel = c.view === 'pivot' ? null : selectedWith(c);")], ['L-mselwid-wiEdgeAll'], ['mselwid']),
    'wi-twice': ([('colw', "            if (!c || c.th !== ths[i] || c.key === '#' || seen[c.key]) { return false; }\n", "            if (!c || c.th !== ths[i] || c.key === '#') { return false; }\n")], ['L-ggselwid-gwFit'], ['ggselwid']),
    'wi-undo': ([('colw', "            Object.keys(before).forEach(function (k) { putMine(drill, k, before[k]); });\n", "            putMine(drill, Object.keys(before)[0], before[Object.keys(before)[0]]);\n")], ['L-mselwid-wiUndo', 'L-mselwid-wiReset'], ['mselwid']),
    'wi-resetall': ([('colw', "var mine = cs.filter(resizedOne), before", "var mine = cs, before")], ['L-mselwid-wiReset'], ['mselwid']),
    'wi-cap': ([('colw', "            putMine(drill, keyOf(c), clampW(Math.min(w, fitCap(c)), c));\n", "            putMine(drill, keyOf(c), clampW(Math.min(w, fitCap(c)), c) + 5);\n")], ['L-mselwid-wiFit', 'L-mselwid-wiEdge'], ['mselwid']),
})

# (2026-12-05, delsweep) a Mac (navigator.platform MacIntel): Ctrl+click's press leaves the selection alone and its
# contextmenu opens the cell menu, whose Select this column keeps the focus on the cell; the delete key (Backspace) and
# fn+delete (Delete) offer to hide the column; Cmd / Option / Control with the delete key are left alone; Cmd+Space selects
# the column, Return hides it with the focus on the row's next column; Undo.
SCN = SCN + ['mdelmac']
CHK['mdelmac'] = ['macMenuSelects', 'macBackspaceOffers', 'macEscKeeps', 'macFnDelete', 'macModsLeft', 'macCmdSpaceHides', 'macUndo']
MUTANTS.update({
    'dm-macctrl': ([('csel', "        if (e.ctrlKey && !e.metaKey && window.PenumbraKeys && window.PenumbraKeys.isMac()) { return; }\n", "")],
                   ['L-mdelmac-macMenuSelects'], ['mdelmac']),
    'dm-bs': ([('csel', "        if ((e.key === 'Delete' || e.key === 'Backspace') && !e.ctrlKey", "        if ((e.key === 'Delete') && !e.ctrlKey")],
              ['L-mdelmac-macBackspaceOffers', 'L-mdelmac-macCmdSpaceHides'], ['mdelmac']),
    'dm-meta': ([('csel', "&& !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.isComposing) {", "&& !e.ctrlKey && !e.shiftKey && !e.isComposing) {")],
                ['L-mdelmac-macModsLeft'], ['mdelmac']),
})

# (2026-12-05, delsweep) Delete-to-hide's close-out sweep: mdelsweep (Cancel clicked, closes with its selection, a scroll / blur
# gives the focus back, no stale footer, a held key says once, a column moved under the selection, the List layout's row stays);
# mdelmac + a Mac's Control-click is a pointer's menu (macPointer) and the selection's menu shows Cmd+C / Cmd+A (macNotes).
# NEW until delsweep is live.
SCN = SCN + ['mdelsweep']
CHK['mdelsweep'] = ['dsCancelClick', 'dsClosesWithSel', 'dsScrollRefocus', 'dsBlurRefocus', 'dsFootReset', 'dsRepeatOnce', 'dsMoveClears', 'dsRowStays']
CHK['mdelmac'] = CHK['mdelmac'] + ['macPointer', 'macNotes']
NEW = NEW | {'L-mdelsweep-' + c for c in CHK['mdelsweep']} | {'L-mdelmac-macPointer', 'L-mdelmac-macNotes'}
MUTANTS['dh-clear'] = ([('menu', "{ focusEl: at, kbd: true, noClear: true, sel: true, stats: 'Undo or Show column(s) brings ' + (many ? 'them' : 'it') + ' back' }", "{ focusEl: at, kbd: true, sel: true, stats: 'Undo or Show column(s) brings ' + (many ? 'them' : 'it') + ' back' }")],
                       ['L-mdelhide-dhMenu'], ['mdelhide'])
MUTANTS.update({
    'ds-sel': ([('menu', "noClear: true, sel: true, stats:", "noClear: true, stats:")], ['L-mdelsweep-dsCancelClick', 'L-mdelsweep-dsClosesWithSel'], ['mdelsweep']),
    'ds-scroll': ([('menu', "if (cur && docOf(cur.el) === doc && !inMenu(e.target)) { close(!!cur.kbd); }", "if (cur && docOf(cur.el) === doc && !inMenu(e.target)) { close(false); }")],
                  ['L-mdelsweep-dsScrollRefocus'], ['mdelsweep']),
    'ds-blur': ([('menu', "win.addEventListener('blur', function () { if (menuIn(doc)) { close(!!(cur && cur.kbd)); } });", "win.addEventListener('blur', function () { if (menuIn(doc)) { close(false); } });")],
                ['L-mdelsweep-dsBlurRefocus'], ['mdelsweep']),
    'ds-foot': ([('menu', "        footNote = false;   // (2026-12-05, delsweep F2)", "        // (2026-12-05, delsweep F2)")], ['L-mdelsweep-dsFootReset'], ['mdelsweep']),
    'ds-repeat': ([('csel', "                if (e.repeat) { return; }\n", "")], ['L-mdelsweep-dsRepeatOnce'], ['mdelsweep']),
    'ds-move': ([('csel', "        grids = new Map();\n        if (rects.length) { clear(); }\n    }\n", "        grids = new Map();\n    }\n")], ['L-mdelsweep-dsMoveClears'], ['mdelsweep']),
    # (2026-12-06, glkeep) re-anchored: applyWithUndo keeps the row for every column change now, hideSel's own call went
    'ds-keeprow': ([('menu', "        keepPlace(p);\n        var undoBtn", "        var undoBtn")], ['L-mdelsweep-dsRowStays'], ['mdelsweep']),
    'dm-ctx': ([('menu', "(e.button === 2 || (e.button === 0 && e.ctrlKey && !e.metaKey && !!window.PenumbraKeys && window.PenumbraKeys.isMac()))", "(e.button === 2)")],
               ['L-mdelmac-macPointer'], ['mdelmac']),
    # (2026-12-06, mackeys) re-aimed: itemHtml turns every note and title (js/penumbra_keys.js); the title's own mutant beside it
    'dm-notes': ([('menu', "return window.PenumbraKeys ? window.PenumbraKeys.note(s) : s;", "return s;")], ['L-mdelmac-macNotes'], ['mdelmac']),
    'dm-tips': ([('menu', "return window.PenumbraKeys ? window.PenumbraKeys.text(s) : s;", "return s;")], ['L-mdelmac-macNotes'], ['mdelmac']),
})

# (2026-12-06, glkeep) a change that draws the grouped view again keeps the reader's place (each: a row within 2 px of where it
# was on screen): ggkeep - a heading's Hide and its Undo, Move, Show here / all / only, a cell's Hide, Column Organization's Apply,
# a box scrolled sideways, a Stacked group's own box and the Undo there; ggkeep2 - a column hidden with a sort on and a search typed
# and its Undo, a sort order set on the grouping column, Reset all columns, rows of another height (the column that makes them tall
# hidden, and shown again), a branch drawn as one table; ggkcap - a group shown past its first rows, a search typed too; ggkjrn - the journal's
# two (the bands ranked by a toggle put in order as the marks land, a toggle column the tables lack); ggkcmp - a snapshot comparison
# in the List layout, both renderers: Column Organization's Apply, a column's format, a sort on, a search typed.
# Chrome and Edge hold a scrolled box on their own when what is above the reader's row changes (scroll anchoring; Safari does not),
# which hides a missing keep: the checks given noAnc switch that off.
SCN = SCN + ['ggkeep', 'ggkeep2', 'ggkcap', 'ggkjrn', 'ggkcmp']
CHK['ggkeep'] = ['gkHide', 'gkUndo', 'gkMove', 'gkShowHere', 'gkShowAll', 'gkSide', 'gkOnly', 'gkCell', 'gkOrg', 'gkStacked', 'gkStkUndo', 'gkStkPart', 'gkNoName']
CHK['ggkeep2'] = ['gkFlt', 'gkFltUndo', 'gkFltNoAnc', 'gkOrder', 'gkReset', 'gkTall', 'gkTallUndo', 'gkMerged']
CHK['ggkcap'] = ['gkCap', 'gkCapFlt']
CHK['ggkjrn'] = ['gkRank', 'gkJrnCol']
CHK['ggkcmp'] = ['gkCmp', 'gkCmpFmt', 'gkCmpSort', 'gkCmpAb', 'gkCmpAbFlt']
QS = {'ggkjrn': '&id=gkjr', 'ggkcap': '&groupcap=50'}   # the journal needs a saved report
NEW = NEW | {'L-%s-%s' % (s, c) for s in ('ggkeep', 'ggkeep2', 'ggkjrn', 'ggkcmp') for c in CHK[s]}
NEW = NEW - {'L-%s-%s' % (s, c) for s in ('ggkeep', 'ggkeep2', 'ggkjrn', 'ggkcmp') for c in CHK[s]}   # (glkeep is LIVE since 2026-12-06: old checks now)
MUTANTS.update({
    # the change's own keep (a heading's and a cell's menus, Stacked); its Undo's and main.js's are their own
    'gk-keep': ([('menu', "        keepPlace(p);\n        var undoBtn", "        var undoBtn")],
                ['L-ggkeep-' + c for c in ('gkHide', 'gkMove', 'gkShowHere', 'gkShowAll', 'gkSide', 'gkOnly', 'gkCell', 'gkStacked')], ['ggkeep']),
    'gk-undo': ([('menu', "var q = rowPlace({ bpath: p ? p.bpath : null }); A.applyLayout(before); keepPlace(q);", "A.applyLayout(before);")], ['L-ggkeep-gkUndo'], ['ggkeep']),
    'gk-org': ([('main', "        _pnbPlacePut(_glkAt);\n        return _glkRet;\n", "        return _glkRet;\n")], ['L-ggkeep-gkOrg'], ['ggkeep']),
    'gk-side': ([('menu', "dx = (typeof x0 === 'number') ? td.getBoundingClientRect().left - x0 : 0;", "dx = 0;")], ['L-ggkeep-gkSide'], ['ggkeep']),
    # what the item runs from (the menu is closed by then): a Stacked group's box is found by it alone
    'gk-from': ([('menu', "setTimeout(function () { runFrom = from; try { it.run(); }", "setTimeout(function () { try { it.run(); }")], ['L-ggkeep-gkStkPart'], ['ggkeep']),
    # the List layout laid out before the row is measured (it sizes its box a frame later)
    'gk-sync': ([('menu', "            if (GL && typeof GL.sync === 'function') { GL.sync(); }\n", "")], ['L-ggkeep-gkHide'], ['ggkeep']),
    # the width rules not brought forward: a column shown again measured at its share of the table
    'gk-widths': ([('menu', "            if (CW && typeof CW.apply === 'function') { CW.apply(); }\n", "")], ['L-ggkeep-gkStkUndo', 'L-ggkeep2-gkTallUndo'], ['ggkeep', 'ggkeep2']),
    # a search typed: kept once more when it has run again
    'gk-flt': ([('menu', "if (p.flt && !searched() && $) {", "if (false) {")], ['L-ggkeep2-gkFltNoAnc'], ['ggkeep2']),
    'gk-order': ([('main', "            _pnbPlacePut(_glkAt);\n            return;\n", "            return;\n")], ['L-ggkeep2-gkOrder'], ['ggkeep2']),
    'gk-reset': ([('main', "        _pnbColumnsChangedNow();\n        _pnbPlacePut(_glkAt);\n", "        _pnbColumnsChangedNow();\n")], ['L-ggkeep2-gkReset'], ['ggkeep2']),
    # the first row in sight is under the heading's cells (they stick; the thead itself goes with the rows)
    'gk-sight': ([('menu', "if (k < hs.length) { t = Math.max(t, hs[k].getBoundingClientRect().bottom); }", "")], ['L-ggkeep2-gkTall'], ['ggkeep2']),
    # a branch drawn as one table: its box's rows are its groups', a row found again in its own group
    'gk-leafrow': ([('menu', "var t = (td && td.isConnected && gb.contains(td))", "if (sel && sel.parentNode.classList.contains('pnb-gl-merge')) { return false; } var t = (td && td.isConnected && gb.contains(td))"),
                    ('menu', "rows = boxes[j].querySelectorAll(PLACE_ROWS);", "rows = boxes[j].querySelectorAll(':scope > table > tbody > tr[data-row-index]');")], ['L-ggkeep2-gkMerged'], ['ggkeep2']),
    'gk-rank': ([('main', "                _pnbPlacePut(_glkAt);\n            };\n", "            };\n")], ['L-ggkjrn-gkRank'], ['ggkjrn']),
    'gk-jrncol': ([('main', "                _pnbPlacePut(_glkAt);\n                return;\n", "                return;\n")], ['L-ggkjrn-gkJrnCol'], ['ggkjrn']),
    # a comparison: each renderer's own end; its groups drawn closed; its rows told by their place as first drawn
    'gk-cmp': ([('main', "                    _pnbPlacePut(_glkAt);\n                } catch (e) {\n                    console.error(\"Comparison failed:\", e);", "                } catch (e) {\n                    console.error(\"Comparison failed:\", e);")],
               ['L-ggkcmp-gkCmp', 'L-ggkcmp-gkCmpFmt', 'L-ggkcmp-gkCmpSort'], ['ggkcmp']),
    'gk-cmpab': ([('main', "                    _pnbPlacePut(_glkAt);\n                } catch (e) {\n                    console.error(\"A-vs-B comparison failed:\", e);", "                } catch (e) {\n                    console.error(\"A-vs-B comparison failed:\", e);")],
                 ['L-ggkcmp-gkCmpAb', 'L-ggkcmp-gkCmpAbFlt'], ['ggkcmp']),
    'gk-cmpopen': ([('menu', "            if (tr && !tr.getClientRects().length && GL && typeof GL.sync === 'function') { GL.sync(); }\n", "")], ['L-ggkcmp-gkCmp', 'L-ggkcmp-gkCmpAb'], ['ggkcmp']),
    'gk-cmprow': ([('menu', "call((o && o.length) ? o : tb.rows,", "call(tb.rows,")], ['L-ggkcmp-gkCmpSort'], ['ggkcmp']),
})

# (2026-12-06, menumark; the user: "ok, now mark the right-click menus too") The editor's "hidden from viewers" markers in
# every menu, against what a viewer is left with: muhid - the flat table's (headings, cells, a summary row, a selection, the
# page's own items), gguhid - a grouped view's (a heading, a cell, the bands of two levels, the page, the List layout). Each
# menu is opened as a viewer with every option on, as a viewer with one off and as an editor with that option's box unticked:
# what the viewer lost must be what the editor sees marked, no more and no less, and the rest of the menu unchanged. A menu
# item a viewer is kept from that has no mark turns these red. uhRest: Snapshots, Export, Search and Email take nothing from
# these menus. Red on the build before it: NEW_MENUMARK (Column Organization's, Calculated Columns' and Column Options' marks were there).
SCN = SCN + ['muhid', 'gguhid']
UH = ['uhPlain', 'uhColumns', 'uhCalc', 'uhOpts', 'uhGrouping', 'uhClipboard', 'uhViz', 'uhPivot', 'uhRest']
CHK['muhid'] = UH
CHK['gguhid'] = UH
NEW_MENUMARK = {'L-muhid-' + c for c in ('uhGrouping', 'uhClipboard', 'uhViz', 'uhPivot')} | {'L-gguhid-' + c for c in ('uhGrouping', 'uhClipboard', 'uhViz')}
NEW = NEW - NEW_MENUMARK   # (menumark is LIVE since 4eb83fd, 2026-12-06: old checks now)
MUTANTS.update({
    # a mark left out, one gate at a time
    'uhm-copy': ([('menu', "return uhDeep(shortCopy(u, 'Distinct column values'), 'clipboard'); }),", "return shortCopy(u, 'Distinct column values'); }),")], ['L-muhid-uhClipboard'], ['muhid']),
    'uhm-group': ([('menu', "uhDeep(gi, 'grouping'); uhDeep(ungrp, 'grouping');", "uhDeep(ungrp, 'grouping');")], ['L-muhid-uhGrouping', 'L-gguhid-uhGrouping'], ['muhid', 'gguhid']),
    'uhm-ungroup': ([('menu', "uhDeep(gi, 'grouping'); uhDeep(ungrp, 'grouping');", "uhDeep(gi, 'grouping');")], ['L-gguhid-uhGrouping'], ['gguhid']),
    'uhm-viz': ([('menu', "        uhDeep(use.slice(chAt), 'viz');", "")], ['L-muhid-uhViz', 'L-gguhid-uhViz'], ['muhid', 'gguhid']),
    'uhm-pivot': ([('menu', "        uhDeep(use.slice(paAt), 'pivot');", "")], ['L-muhid-uhPivot'], ['muhid']),
    'uhm-nestcol': ([('menu', "out.push(e.c ? nc : uhDeep(nc, 'grouping'));", "out.push(nc);")], ['L-muhid-uhGrouping'], ['muhid']),
    'uhm-nestgb': ([('menu', "if (!mine) { window.Penumbra.groupByColumn(e.g); } } }, 'grouping'));", "if (!mine) { window.Penumbra.groupByColumn(e.g); } } }, ''));")], ['L-muhid-uhGrouping'], ['muhid']),
    'uhm-nestcp': ([('menu', "            } }, 'clipboard'));", "            } }, ''));")], ['L-muhid-uhClipboard'], ['muhid']),
    'uhm-band': ([('menu', "            uhDeep(items.slice(gAt), 'grouping');   // (menumark) not", "            // (menumark) not")], ['L-gguhid-uhGrouping'], ['gguhid']),
    'uhm-bandend': ([('menu', "run: function () { A.ungroup(); } });\n            uhDeep(items.slice(gAt), 'grouping');\n", "run: function () { A.ungroup(); } });\n")], ['L-gguhid-uhGrouping'], ['gguhid']),
    'uhm-pagesort': ([('menu', "items: function () { return gmSorts(sInfo); } }, 'grouping'));", "items: function () { return gmSorts(sInfo); } }, ''));")], ['L-gguhid-uhGrouping'], ['gguhid']),
    'uhm-pageconf': ([('menu', "out.push(uhDeep({ act: 'gConfigure', label: 'Configure grouping...', run: function () { clickId('configureGroupingBtn'); } }, 'grouping'));",
                       "out.push({ act: 'gConfigure', label: 'Configure grouping...', run: function () { clickId('configureGroupingBtn'); } });")], ['L-gguhid-uhGrouping'], ['gguhid']),
    'uhm-pageungroup': ([('menu', "out.push(uhDeep({ act: 'ungroup', label: 'Ungroup', run: function () { A.ungroup(); } }, 'grouping'));", "out.push({ act: 'ungroup', label: 'Ungroup', run: function () { A.ungroup(); } });")],
                        ['L-gguhid-uhGrouping'], ['gguhid']),
    'uhm-restore': ([('menu', "run: function () { clickId('sbGroupRestoreDefault'); } }, 'grouping');", "run: function () { clickId('sbGroupRestoreDefault'); } }, '');")], ['L-muhid-uhGrouping', 'L-gguhid-uhGrouping'], ['muhid', 'gguhid']),
    # a mark on what a viewer keeps: the group tools under Visualizations, every nested column, the layout switches
    'uhm-vizwide': ([('menu', "        var chAt = use.length;\n", "        var chAt = 0;\n")], ['L-muhid-uhViz'], ['muhid']),
    'uhm-nestall': ([('menu', "out.push(e.c ? nc : uhDeep(nc, 'grouping'));", "out.push(uhDeep(nc, 'grouping'));")], ['L-muhid-uhGrouping'], ['muhid']),
    'uhm-bandwide': ([('menu', "            sw = [];\n            gAt = items.length;\n", "            sw = [];\n")], ['L-gguhid-uhGrouping'], ['gguhid']),
    # the lists an item opens left plain; a second note where two marks meet; a viewer shown the marks
    'uhm-deep': ([('menu', "        if (typeof it.items === 'function') { var f = it.items; it.items = function () { return uhDeep(f.apply(this, arguments), which); }; }\n", "")],
                 ['L-muhid-' + c for c in ('uhColumns', 'uhGrouping', 'uhClipboard', 'uhViz', 'uhPivot')], ['muhid']),
    'uhm-twice': ([('menu', "!uhOn(which) || uhMarked(it)) { return it; }", "!uhOn(which)) { return it; }")], ['L-muhid-uhGrouping'], ['muhid']),
    'uhm-viewer': ([('main', "        if (!id || !penumbra_vars.isAdmin || isNoAdmView) return false;\n", "        if (!id) return false;\n")], ['L-muhid-uhPlain'], ['muhid']),
    # its parts: the options main.js knows, the note (on a greyed item after its reason), the name, the look
    'uhm-table': ([('main', "grouping: 'viewOptionGrouping', pivot: 'viewOptionPivot', viz: 'viewOptionViz', clipboard: 'viewOptionClipboard',", "")], ['L-muhid-' + c for c in ('uhGrouping', 'uhClipboard', 'uhViz', 'uhPivot')], ['muhid']),
    'uhm-note': ([('menu', "        else if (it.title || !(it.sub && it.items)) { it.title = (it.title ? it.title + ' -- ' : '') + uhNote(); }\n", "")], ['L-muhid-uhGrouping'], ['muhid']),
    'uhm-why': ([('menu', "it.why = (it.why ? it.why + ' -- ' : '') + uhNote(); }", "}")], ['L-muhid-uhColumns'], ['muhid']),
    # ...after ' -- ', as on the toolbar: the app's tooltip draws a line break as a space, and the two read as one sentence
    'uhm-sep': ([('menu', "it.title = (it.title ? it.title + ' -- ' : '') + uhNote();", "it.title = (it.title ? it.title + '\\n\\n' : '') + uhNote();")], ['L-muhid-uhGrouping'], ['muhid']),
    'uhm-whysep': ([('menu', "it.why = (it.why ? it.why + ' -- ' : '') + uhNote(); }", "it.why = (it.why ? it.why + '\\n\\n' : '') + uhNote(); }")], ['L-muhid-uhColumns'], ['muhid']),
    'uhm-aria': ([('menu', "        it.aria = (it.aria || it.label + (it.note ? ', ' + keyTip(it.note) : '')) + ' (hidden from viewers)';\n", "")], ['L-muhid-uhGrouping'], ['muhid']),
    # (2026-12-07, marksweep) the note on an item that only opens a list (it lay over that list); its name without what stands beside its label
    'uhm-listnote': ([('menu', "        else if (it.title || !(it.sub && it.items)) { it.title", "        else { it.title")], ['L-muhid-uhColumns', 'L-muhid-uhGrouping', 'L-gguhid-uhGrouping'], ['muhid', 'gguhid']),
    'uhm-greyed': ([('mcss', '.pnb-hm-item.pnb-user-hidden[aria-disabled="true"] .pnb-hm-label { color: inherit; }\n', '')], ['L-muhid-uhColumns'], ['muhid']),
    'uhm-listname': ([('menu', "it.aria = (it.aria || it.label + (it.note ? ', ' + keyTip(it.note) : ''))", "it.aria = (it.aria || it.label)")], ['L-muhid-uhColumns'], ['muhid']),
    'uhm-css': ([('mcss', "    text-decoration: underline dashed;\n", "")], ['L-muhid-uhGrouping'], ['muhid']),
})

# (2026-12-07, marksweep; the user: "lets do a final bugsweep on the menu markers") mpgmark: the row that stands in for the summary on a
# page before the last, Pagination Controls off. gguhid: the group's band while the report's saved view is a pivot. uhKit itself: an item
# that only opens a list has no note of its own, and a marked item's name keeps what stands beside its label.
SCN = SCN + ['mpgmark']
CHK['mpgmark'] = ['pgOn', 'pgOff', 'pgSays', 'pgViewer']
CHK['gguhid'] = UH + ['bandPivotBack']
MUTANTS.update({
    'pgm-last': ([('menu', "(l2 && l2.isConnected ? l2 : lk).click(); } }, 'pager'));", "(l2 && l2.isConnected ? l2 : lk).click(); } }, ''));")], ['L-mpgmark-pgOff', 'L-mpgmark-pgSays'], ['mpgmark']),
    'pgm-all': ([('menu', "                } }, 'pager'));", "                } }, ''));")], ['L-mpgmark-pgOff', 'L-mpgmark-pgSays'], ['mpgmark']),
    'pgm-table': ([('main', ", pager: 'viewOptionPagination' }[which]", " }[which]")], ['L-mpgmark-pgOff', 'L-mpgmark-pgSays'], ['mpgmark']),
    'pgm-viewer': ([('main', "        if (!id || !penumbra_vars.isAdmin || isNoAdmView) return false;\n", "        if (!id) return false;\n")], ['L-mpgmark-pgViewer'], ['mpgmark']),
    'uhm-bandback': ([('menu', "        if (rdr) { view.push(rdr); }\n", "")], ['L-gguhid-uhGrouping', 'L-gguhid-bandPivotBack'], ['gguhid']),
    'uhm-bandtwice': ([('menu', "var rdr = info.restricted ? dvRestoreItem() : null;", "var rdr = dvRestoreItem();")], ['L-gguhid-bandPivotBack'], ['gguhid']),
})

# (2026-12-06, presetgate; the user, of the presets an author shared with the report: "Hide them all") The Presets list
# follows View Options > Pivot / Crosstab and Grouping: mpre - a flat report's table, ggpre - the report's own grouped view.
# preKit (driver.js) has this person's presets, the shared ones and their server; the page has the preset engine (&pre=1). Red on the
# build before it: NEW_PRESETGATE. The rest hold what stays: a viewer with both options on, Restore the report's default view.
SCN = SCN + ['mpre', 'ggpre']
PRE_CHK = ['bothOn', 'pivotOff', 'groupingOff', 'bothOff', 'noneOfIt', 'editorBoth', 'uhPlain', 'uhPivot', 'uhGrouping', 'uhRest']
CHK['mpre'] = PRE_CHK + ['sharedName']
CHK['ggpre'] = PRE_CHK + ['noneAtAll', 'restore']
QS.update({'mpre': '&id=lrfix&pre=1', 'ggpre': '&id=lrfix&pre=1'})
PRE_TAG = '<script>if (/[?&]pre=1(?:&|$)/.test(location.search)) document.write(\'<script src="penumbra_presets.js"></scr\' + \'ipt>\');</script>\n'
NEW_PRESETGATE = {'L-mpre-pivotOff', 'L-mpre-groupingOff', 'L-mpre-bothOff', 'L-mpre-noneOfIt', 'L-mpre-editorBoth', 'L-mpre-uhPivot', 'L-mpre-uhGrouping', 'L-mpre-uhRest', 'L-mpre-sharedName', 'L-ggpre-pivotOff', 'L-ggpre-groupingOff', 'L-ggpre-bothOff', 'L-ggpre-noneOfIt', 'L-ggpre-editorBoth', 'L-ggpre-uhPivot', 'L-ggpre-uhGrouping', 'L-ggpre-uhRest', 'L-ggpre-restore', 'S-helpPresets'}
NEW = NEW - NEW_PRESETGATE   # (presetgate is LIVE since 630cc56, 2026-12-06: old checks now)
MUTANTS.update({
    'prg-class': ([('main', 'function openHere() { return KINDS.filter(function (k) { return !document.body.classList.contains(k.cls); }); }', 'function openHere() { return KINDS; }')], ['L-mpre-pivotOff', 'L-mpre-groupingOff', 'L-mpre-bothOff', 'L-mpre-noneOfIt', 'L-mpre-uhPivot', 'L-mpre-uhGrouping', 'L-mpre-uhRest', 'L-ggpre-pivotOff', 'L-ggpre-groupingOff', 'L-ggpre-bothOff', 'L-ggpre-restore'], ['mpre', 'ggpre']),
    'prg-flat': ([('main', "if (mayLeave(open)) tail.push({ act: 'presetsFlat'", "if (kindNow() !== 'flat') tail.push({ act: 'presetsFlat'")], ['L-ggpre-groupingOff', 'L-ggpre-bothOff', 'L-ggpre-editorBoth', 'L-ggpre-uhGrouping', 'L-ggpre-uhRest', 'L-ggpre-restore'], ['ggpre']),
    'prg-ask': ([('main', "if (open.length && id !== '__adhoc__' && p.shared) {", "if (id !== '__adhoc__' && p.shared) {")], ['L-ggpre-bothOff', 'L-ggpre-restore'], ['ggpre']),
    'prg-gone': ([('main', "if (open.length && id !== '__adhoc__' && p.shared && !p.shared.state(id).ts) return true;", "if (id !== '__adhoc__' && p.shared && !p.shared.state(id).ts) return true;")], ['L-mpre-bothOff'], ['mpre']),
    'prg-restore': ([('main', '                if (restoreOffered()) {\n                    var d = kindDefault();', '                if (open.length && restoreOffered()) {\n                    var d = kindDefault();')], ['L-ggpre-bothOff', 'L-ggpre-restore'], ['ggpre']),
    'prg-title': ([('main', 'title: about(open), items:', 'title: about(KINDS), items:')], ['L-mpre-pivotOff', 'L-mpre-groupingOff', 'L-ggpre-pivotOff', 'L-ggpre-groupingOff', 'L-ggpre-bothOff'], ['mpre', 'ggpre']),
    'prg-none': ([('main', "(open.length < KINDS.length ? words(open) + ' ' : '') + 'presets'", "'presets'")], ['L-mpre-noneOfIt', 'L-ggpre-noneOfIt'], ['mpre', 'ggpre']),
    'prg-why': ([('main', "why: 'Save one with the Presets chip of the ' + words(open, ' or ') + ' dialog'", "why: 'Save one with the Presets chip of the pivot or grouping dialog'")], ['L-mpre-noneOfIt', 'L-ggpre-noneOfIt'], ['mpre', 'ggpre']),
    'prg-sep': ([('main', "return out.concat((out.length && tail.length) ? ['-'] : [], tail);", "return out.concat(tail.length ? ['-'] : [], tail);")], ['L-ggpre-bothOff', 'L-ggpre-restore'], ['ggpre']),
    'prg-mark': ([('main', 'if (it.act && keep.indexOf(it.act) < 0) mark(it);', '')], ['L-mpre-editorBoth', 'L-mpre-uhPivot', 'L-mpre-uhGrouping', 'L-mpre-uhRest', 'L-ggpre-editorBoth', 'L-ggpre-uhPivot', 'L-ggpre-uhGrouping', 'L-ggpre-uhRest'], ['mpre', 'ggpre']),
    'prg-markentry': ([('main', 'if (theirs.length < KINDS.length && !offered(theirs)) mark(it);', '')], ['L-mpre-editorBoth', 'L-mpre-uhRest'], ['mpre']),
    'prg-markall': ([('main', 'if (it.act && keep.indexOf(it.act) < 0) mark(it);', 'if (it.act) mark(it);')], ['L-ggpre-editorBoth', 'L-ggpre-uhPivot', 'L-ggpre-uhGrouping', 'L-ggpre-uhRest'], ['ggpre']),
    'prg-markitem': ([('main', 'function openToViewers() { return KINDS.filter(function (k) { return !_pnbUserHiddenFor(k.opt); }); }', 'function openToViewers() { return KINDS; }')], ['L-mpre-editorBoth', 'L-mpre-uhPivot', 'L-mpre-uhGrouping', 'L-mpre-uhRest'], ['mpre']),
    'prg-edask': ([('main', "if (open.length && id !== '__adhoc__' && p.shared) {", "if (theirs.length && id !== '__adhoc__' && p.shared) {")], ['L-mpre-editorBoth'], ['mpre']),
    'prg-shname': ([('main', "note: 'Shared', aria: r.name + ', shared', checked:", "note: 'Shared', checked:")], ['L-mpre-sharedName'], ['mpre']),
    'prg-again': ([('menu', "LP.entry(function () { reopenSub('presets'); })", 'LP.entry(null)')], ['L-mpre-bothOn', 'L-mpre-pivotOff', 'L-mpre-groupingOff', 'L-mpre-noneOfIt', 'L-mpre-editorBoth'], ['mpre']),
    'prg-expose': ([('menu', '        markItem: uhMark,', '        markItemX: uhMark,')], ['L-mpre-editorBoth', 'L-mpre-uhPivot', 'L-mpre-uhGrouping', 'L-mpre-uhRest'], ['mpre']),
})

# (2026-12-07, marksweep) what the build before it answers with red (uhKit asks for the marks' new rules)
NEW_MARKSWEEP = {'L-mpgmark-pgOff', 'L-mpgmark-pgSays', 'L-muhid-uhColumns', 'L-muhid-uhCalc', 'L-muhid-uhOpts', 'L-muhid-uhGrouping', 'L-muhid-uhClipboard',
                 'L-gguhid-uhColumns', 'L-gguhid-uhCalc', 'L-gguhid-uhGrouping', 'L-gguhid-uhClipboard', 'L-gguhid-bandPivotBack', 'L-ggpre-uhGrouping', 'L-ggpre-uhRest'}
NEW = NEW | NEW_MARKSWEEP
NEW = NEW - NEW_MARKSWEEP   # (marksweep is LIVE since ac56cc0, 2026-12-07: old checks now)

# (2026-12-12, dupclick) Column stats' Duplicates line filters to the rows sharing a value (mdup), up to 200 values and 4,000
# characters of them (mdupbig)
SCN = SCN + ['mdup', 'mdupbig']
CHK.update({'mdup': ['dupLine', 'dupFilters', 'dupAgain', 'dupBeside', 'dupNone', 'dupOr'], 'mdupbig': ['dupCapCount', 'dupCapLength']})
NEW_DUPCLICK = {'L-mdup-dupLine', 'L-mdup-dupFilters', 'L-mdup-dupAgain', 'L-mdup-dupBeside', 'L-mdup-dupOr', 'S-helpDupClick'}
NEW = NEW | NEW_DUPCLICK
NEW = NEW - NEW_DUPCLICK   # (dupclick is LIVE since ecd5912, 2026-12-12: old checks now)
MUTANTS.update({
    'dc-info': ([('menu', "if (p.dup.list && !given", "if (false && !given")], ['L-mdup-dupAgain', 'L-mdup-dupOr'], ['mdup']),
    'dc-one': ([('menu', "A.filterApply(col, p.dup.list);", "A.filterApply(col, p.dup.list.slice(0, 1));")], ['L-mdup-dupFilters', 'L-mdup-dupBeside'], ['mdup']),
    'dc-all': ([('main', "freq.forEach(function (c, v) { if (c > 1) { dupList.push(v);", "freq.forEach(function (c, v) { if (c > 0) { dupList.push(v);")], ['L-mdup-dupFilters'], ['mdup']),
    'dc-cap': ([('main', "if (dupValues && dupValues <= 200) {", "if (dupValues) {")], ['L-mdupbig-dupCapCount'], ['mdupbig']),
    'dc-len': ([('main', "if (dupLen <= 4000) out.dup.list", "out.dup.list")], ['L-mdupbig-dupCapLength'], ['mdupbig']),
})

# (2026-12-12, copies) COLUMN:copies in the filter: flat, on load, grouped; Column stats' Duplicates past the value list
SCN = SCN + ['mcopies', 'mcopyload', 'gcopies']
CHK.update({'mcopies': ['copiesDup', 'copiesOnce', 'copiesKept', 'copiesNumber', 'copiesOr', 'copiesPreview', 'copiesAct', 'copiesStatsFold', 'copiesStatsRead'],
            'mcopyload': ['copiesLoad'], 'gcopies': ['copiesGrouped', 'copiesSumRead'], 'mdupbig': ['dupCapCount', 'dupCapLength', 'dupCapFilters']})
QS.update({'mcopyload': '&search=V_NAME%3Acopies%20%3E%201'})
NEW_COPIES = {'L-mcopies-' + k for k in CHK['mcopies']} | {'L-mcopyload-copiesLoad', 'L-gcopies-copiesGrouped', 'L-gcopies-copiesSumRead'} | {'L-mdupbig-' + k for k in CHK['mdupbig']}
NEW = NEW | NEW_COPIES
NEW = NEW - NEW_COPIES   # (live since 2026-12-12: old checks now)
MUTANTS.update({
    'dc-cap': ([('menu', "A.filterDuplicates(col); } });", "} });")], ['L-mdupbig-dupCapFilters'], ['mdupbig']),
    'cp-flat': ([('main', "penumbraCopiesPrep(parsedQuery, masterRowData, allColumns, normalRequireRowMatch, { row: _pnbCopiesNumbered });", "")], ['L-mcopies-copiesKept', 'L-mcopies-copiesNumber'], ['mcopies']),
    'cp-preview': ([('main', "penumbraCopiesPrep(parsed, masterRowData, _p3Cols, requireRowMatch, {", "(function () {})({")], ['L-mcopies-copiesPreview'], ['mcopies']),
    'cp-grouped': ([('main', "penumbraCopiesPrep(_rowQuery, masterRowData, allGroupedColumns, groupedRequireRowMatch, { row: _pnbCopiesNumbered });", "")], ['L-gcopies-copiesGrouped'], ['gcopies']),
    'cp-kept': ([('main', "            if (rest.length && !evaluateParsedQuery(r, rest, cols, rowMatch)) continue;", "")], ['L-mcopies-copiesKept', 'L-mcopies-copiesNumber', 'L-mcopies-copiesPreview'], ['mcopies']),
    'cp-load': ([('main', "penumbraCopiesPrep(parsed, masterRowData, cols, rowMatch, { row: _pnbCopiesNumbered });   // (2026-12-12, copies) on load", "parsed.forEach(function (p) { if (p.bucket) p.bucket.counts = new Map(); });")], ['L-mcopyload-copiesLoad'], ['mcopyload']),
})
MUTANTS['dc-all'] = ([('main', "if (foldN.get(penumbraCopiesKey(v)) > 1) { dupList.push(v);", "if (foldN.get(penumbraCopiesKey(v)) > 0) { dupList.push(v);")], ['L-mdup-dupFilters'], ['mdup'])
MUTANTS['cp-fold'] = ([('main', "var fk = penumbraCopiesKey(v); foldN", "var fk = v; foldN")], ['L-mcopies-copiesStatsFold'], ['mcopies'])
MUTANTS['cp-sumread'] = ([('main', "return !!sum && q.toUpperCase()", "return false && q.toUpperCase()")], ['L-gcopies-copiesSumRead'], ['gcopies'])
MUTANTS['cp-read'] = ([('menu', "&& !given && !dupRead && typeof A.filterApply", "&& !given && typeof A.filterApply")], ['L-mcopies-copiesStatsRead'], ['mcopies'])
del MUTANTS['dc-len']   # past the cap the line is clickable either way now: the cap itself is read by dupCapFilters' box

# (2026-12-12, statclick) the other facts a filter can show, flat, grouped and on a calculated column
SCN = SCN + ['mstat', 'gstat', 'mstatcalc']
_ST = ['statEmpty', 'statFilled', 'statOnce', 'statMin', 'statMax', 'statTies', 'statPct', 'statDates', 'statBeside', 'statRead']
CHK.update({'mstat': _ST, 'gstat': _ST, 'mstatcalc': ['statCalc']})
NEW_STATCLICK = {'L-%s-%s' % (s, c) for s in ('mstat', 'gstat') for c in _ST} | {'L-mstatcalc-statCalc'}
NEW = NEW | NEW_STATCLICK
NEW = NEW - NEW_STATCLICK   # (live since 2026-12-12: old checks now)
MUTANTS.update({
    'st-empty': ([('menu', "A.filterApply(col, ['']);", "A.filterDuplicates(col, 'filled');")], ['L-mstat-statEmpty'], ['mstat']),
    'st-round': ([('main', "if (x === lo) a.push(v); if (x === hi) z.push(v);", "if (x !== null && x.toLocaleString('en-US', { maximumFractionDigits: 2 }) === lo.toLocaleString('en-US', { maximumFractionDigits: 2 })) a.push(v); if (x === hi) z.push(v);")], ['L-mstat-statMin'], ['mstat']),
    'st-tie': ([('main', "if (x === lo) a.push(v);", "if (x === lo && !a.length) a.push(v);")], ['L-mstat-statTies', 'L-mstat-statDates'], ['mstat']),
    'st-zero': ([('menu', "if (p.values && p.empty) {", "if (true) {")], ['L-mstat-statRead'], ['mstat']),
    'st-all': ([('menu', "!(list.length === ends.texts && !p.empty)", "true")], ['L-mstat-statRead'], ['mstat']),
    'st-once': ([('main', "foldN.forEach(function (c) { if (c === 1) out.once++; });", "out.once = freq.size;")], ['L-mstat-statOnce'], ['mstat']),
    'st-read': ([('menu', " || (A.filterCopiesOn && A.filterCopiesOn())) { return items; }", ") { return items; }")], ['L-mstat-statRead'], ['mstat']),
})

# (2026-12-17, undoclean; the user: "Fix it") a column change undone, or put back by hand, leaves no layout of the reader's own in the
# browser; the notices close with their Undo
SCN = SCN + ['mundo', 'mundop', 'mundoj', 'mundos', 'mundol', 'mundon', 'gundo']
CHK['mundo'] = ['unMove', 'unEnds', 'unHide', 'unOnly', 'unNum', 'unSwap', 'unHand', 'unKeeps', 'unOthers']
CHK['mundop'] = ['upStores', 'upDrops', 'upSays']
CHK['mundoj'] = ['ujKept', 'ujUndo', 'ujPaint', 'ujLate', 'ujCalc', 'ujCalcEnd']
CHK['mundos'] = ['usUndo', 'usAgain']
CHK['mundol'] = ['ulAuthor', 'ulOwn', 'ulBack']
CHK['mundon'] = ['unCloses', 'unCounts', 'unOlder', 'unOlderStays', 'uwCloses', 'uwTwice', 'uwOlder']
CHK['gundo'] = ['ugUndo']
UND_GUARDS = {'L-mundo-unKeeps', 'L-mundop-upStores', 'L-mundoj-ujKept', 'L-mundoj-ujCalc', 'L-mundoj-ujCalcEnd', 'L-mundos-usUndo', 'L-mundol-ulOwn'}   # what live does already, and must go on doing
NEW_UND = {'L-%s-%s' % (s, c) for s in ('mundo', 'mundop', 'mundoj', 'mundos', 'mundol', 'mundon', 'gundo') for c in CHK[s]} - UND_GUARDS
NEW = NEW | NEW_UND   # --control: red on the build before them
MUTANTS.update({
    # the stored layout: never dropped; dropped whenever the report's own columns match (the journal's and the reader's calculated ones unasked);
    # the table remembered across a save; taken while a layout is stored; dropped with nothing to go by; the reader's column unnamed
    'un-keep': ([('main', "if (_asUnstored) _pnbDropLayoutPref(); else saveColumnPrefs();", "saveColumnPrefs();")], ['L-mundo-unMove', 'L-mundo-unHide', 'L-mundo-unHand', 'L-mundop-upDrops', 'L-mundol-ulAuthor', 'L-gundo-ugUndo'], ['mundo', 'mundop', 'mundol', 'gundo']),
    'un-nobase': ([('main', "        _pnbLayoutBaseTake();   // (undoclean) the table with nothing stored, while that is so", "")], ['L-mundoj-ujUndo', 'L-mundoj-ujPaint'], ['mundoj']),
    'un-norep': ([('main', "            return cur.cols.every(function (c) { return co.indexOf(c.colId) >= 0; }) && _pnbSameColumnLayout(cur, _pnbReportColumnLayout(cur));", "            return false;")], ['L-mundos-usAgain', 'L-mundol-ulBack'], ['mundos', 'mundol']),
    'un-loose': ([('main', "            return cur.cols.every(function (c) { return co.indexOf(c.colId) >= 0; }) && ", "            return ")], ['L-mundoj-ujKept', 'L-mundoj-ujCalc'], ['mundoj']),
    'un-save': ([('main', "b.saved === _pnbStoredLayout && _pnbSameColumnLayout(b.lay, cur)", "_pnbSameColumnLayout(b.lay, cur)")], ['L-mundos-usUndo'], ['mundos']),
    'un-taken': ([('main', "        if (!currentLoadedStateName || isViewingSnapshot || _pnbHasLayoutPref()) return;\n        _pnbLayoutBase =", "        if (!currentLoadedStateName || isViewingSnapshot) return;\n        _pnbLayoutBase =")], ['L-mundoj-ujUndo'], ['mundoj']),
    'un-all': ([('main', "        if (_asUnstored) _pnbDropLayoutPref(); else saveColumnPrefs();", "        _pnbDropLayoutPref(); if (!_asUnstored && !opts.fromHeader) saveColumnPrefs();")], ['L-mundo-unKeeps', 'L-mundol-ulOwn', 'L-mundoj-ujCalc'], ['mundo', 'mundol', 'mundoj']),
    'un-entry': ([('main', "            delete e.order; delete e.visible; delete e.isNumVisible;\n            if (Object.keys(e).length === 0) delete p[currentLoadedStateName];\n            _pnbColPrefsStore(p);\n        } catch (err) { }", "            delete p[currentLoadedStateName];\n            _pnbColPrefsStore(p);\n        } catch (err) { }")], ['L-mundo-unOthers'], ['mundo']),
    'un-late': ([('main', "            if (id === '#' || _colNamed[id]) return;", "            return;")], ['L-mundoj-ujLate'], ['mundoj']),
    'un-says': ([('main', "            : _asUnstored   // (undoclean)", "            : false   // (undoclean)")], ['L-mundop-upSays'], ['mundop']),
    # the notices
    'un-open': ([('menu', "        closeNotice(b);\n        b.disabled = true;", "        b.disabled = true;")], ['L-mundon-unCloses'], ['mundon']),
    'un-dead': ([('css', "#action_overlay .pnb-toast-card:not(.pnbt-leave) .pnb-hm-undo:disabled,\n", "")], ['L-mundon-unOlder'], ['mundon']),
    'un-wopen': ([('colw', "        if (x) { b.blur(); x.click(); }   // (the focus off it first: the notices stop counting down while one has it)\n", "")], ['L-mundon-uwCloses'], ['mundon']),
    'un-wmerge': ([('colw', "UNDO_MS, { action: true });", "UNDO_MS);")], ['L-mundon-uwTwice'], ['mundon']),
    'un-wold': ([('colw', "        Array.prototype.forEach.call(document.querySelectorAll('.pnb-colw-undo'), function (b) { b.disabled = true; });\n", "")], ['L-mundon-uwOlder'], ['mundon']),
    'un-wtakes': ([('colw', "        if (!undoFn || String(undoSeq) !== b.getAttribute('data-seq')) { b.disabled = true; return; }\n        var fn = undoFn,", "        var fn0 = undoFn; undoFn = null; if (!fn0 || String(undoSeq) !== b.getAttribute('data-seq')) { b.disabled = true; return; }\n        var fn = fn0,"),
                   ('colw', "        Array.prototype.forEach.call(document.querySelectorAll('.pnb-colw-undo'), function (b) { b.disabled = true; });\n", "")], ['L-mundon-uwOlder'], ['mundon']),
    'un-blur': ([('menu', "        if (x) { b.blur(); x.click(); }", "        if (x) { x.click(); }")], ['L-mundon-unCounts'], ['mundon']),
})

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
anchors = flag('--anchors')
shard = opt('--shard', None)   # (2026-12-16, hssweep) 1/4: the first of every four variants, to run them side by side
control = flag('--control')
scn_only = opt('--scn', None)
if scn_only: SCN = scn_only.split(',')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
RELS = {'main': os.path.join('js', 'main.js'), 'mod': os.path.join('js', 'penumbra_colfmt.js'), 'calc': os.path.join('js', 'penumbra_calc.js'),
        'colw': os.path.join('js', 'penumbra_colwidths.js'), 'menu': os.path.join('js', 'penumbra_colmenu.js'),
        'mcss': os.path.join('css', 'penumbra_colmenu.css'), 'css': os.path.join('css', 'main.css'),
        'index': 'index.php', 'help': os.path.join('help', 'tips', 'settings-tips-storage.php'), 'topic': os.path.join('help', 'topics', 'userSettingsHelpLightbox.php'),
        'ptips': os.path.join('help', 'tips', 'pivot-tips-storage.php'),   # (2026-10-20) the grouping dialog's Layout tip
        'gtopic': os.path.join('help', 'topics', 'groupingHelpLightbox.php')}   # (2026-10-25, nestgb2) the grouping topic: the chip's list
# (2026-10-30, selflt) cell selection under test too (its cells() / copy(), the readout's Filter to selection): the stage's
# copy, written over the live one LIBS put there
RELS.update({'csel': os.path.join('js', 'penumbra_cellsel.js'), 'cselcss': os.path.join('css', 'penumbra_cellsel.css')})
# (2026-12-06, mackeys) the names of keys on a Mac, and the one test for a Mac (a Control-click is a right-click there)
RELS.update({'keys': os.path.join('js', 'penumbra_keys.js')})
RELS.update({'vtopic': os.path.join('help', 'topics', 'viewoptionsHelpLightbox.php')})   # (2026-12-06, presetgate) the View Options topic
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
    # (2026-12-06, glkeep) ggkcmp opens a snapshot comparison: both renderers, the packer and the live rows
    gkx = ('try { window.__GKX = { run: runComparisonAndDisplayGrouped, ab: runComparisonTwoSnapshots, pack: compressString, '
           'rows: function () { return masterRowData; } }; } catch (e) { window.__GKX_ERR = String(e); }\r\n')
    out = src[:i] + ';(function () {\r\n' + gkx + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    out = out.replace(hl, hl + '\n        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;')
    # (2026-10-27, copymenu) main.js's own notices too (its show_text is the closure's, never the driver's window.show_text stub)
    st = '    function show_text(text, duration = 8000, opts) {'
    if out.count(st) == 1: out = out.replace(st, st + '\n        (window.__HC_MAIN_TOASTS = window.__HC_MAIN_TOASTS || []).push(String(text));')
    return out
def mutate(texts, name):
    t = dict(texts)
    for f, old, new in MUTANTS[name][0]:
        # main.js mixes line endings: an anchor written with LF may sit in a CRLF stretch
        crlf = lambda x: x.replace('\n', '\r\n')
        if t[f].count(old) != 1 and t[f].count(crlf(old)) == 1:
            old, new = crlf(old), crlf(new)
        if t[f].count(old) != 1: raise SystemExit("mutant '%s': %s anchor found %d times: %r" % (name, f, t[f].count(old), old[:90]))
        t[f] = t[f].replace(old, new)
    return t

stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_cm_'))
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in ('density.css', 'penumbra_colwidths.css', 'penumbra_grouplist.css', 'penumbra_cellsel.css', 'penumbra_groupcap.css'): shutil.copyfile(os.path.join(APP, 'css', f), os.path.join(stage, f))
open(os.path.join(stage, 'help_stub.js'), 'wb').write(b'window.__HELP_STUB = "";\n')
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
        # (perf) PNB_PROFILE_BOOT=<json>: the CPU from navigation until the page is ready (mperf: the build)
        booting = bool(os.environ.get('PNB_PROFILE_BOOT'))
        if booting:
            call('Profiler.enable'); call('Profiler.setSamplingInterval', {'interval': 500}); call('Profiler.start')
        tnav = time.time()
        pnbserve.open_page(call, 'http://127.0.0.1:%d/%s' % (hp, path))
        t0 = time.time()
        profiling = False
        while time.time() - t0 < 300:
            time.sleep(0.25)
            if booting:
                if call('Runtime.evaluate', {'expression': '!!window.__PERF_READY', 'returnByValue': True}).get('result', {}).get('value'):
                    prof = call('Profiler.stop').get('profile')
                    open(os.environ['PNB_PROFILE_BOOT'], 'w', encoding='utf-8').write(json.dumps(prof))
                    print('BOOT wall %.1f s' % (time.time() - tnav))
                    booting = False
                    call('Runtime.evaluate', {'expression': 'window.__PERF_GO = true'})
                continue
            # (perf) PNB_PROFILE: once the page says it is ready, profile the move it then makes
            if os.environ.get('PNB_PROFILE') and not profiling:
                ready = call('Runtime.evaluate', {'expression': '!!window.__PERF_READY', 'returnByValue': True}).get('result', {}).get('value')
                if ready:
                    call('Profiler.enable'); call('Profiler.setSamplingInterval', {'interval': 200}); call('Profiler.start')
                    call('Runtime.evaluate', {'expression': 'window.__PERF_GO = true'})
                    profiling = True
                    continue
            v = call('Runtime.evaluate', {'expression': 'window.__HCDONE ? JSON.stringify(window.__HCRESULT) : null', 'returnByValue': True}).get('result', {}).get('value')
            if v:
                if profiling:
                    prof = call('Profiler.stop').get('profile')
                    open(os.environ['PNB_PROFILE'], 'w', encoding='utf-8').write(json.dumps(prof))
                if os.environ.get('PNB_SHOT'):
                    import base64
                    shot = call('Page.captureScreenshot', {'format': 'png'}).get('data')
                    if shot: open(os.environ['PNB_SHOT'], 'wb').write(base64.b64decode(shot))
                return json.loads(v)
        return {'fatal': 'timeout (300 s)'}
    finally:
        try: ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, t['id']), timeout=10).read()
        except Exception: pass

def help_stub(help_src):
    m = re.search(r'<div id="settings-tips-storage" hidden>.*?\n</div>', help_src, re.S)
    return 'window.__HELP_STUB = ' + json.dumps('<div id="searchHelpLightbox"></div>' + (m.group(0) if m else '')) + ';\n'

def write_stage(texts):
    def w(name, s): open(os.path.join(stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape'))
    # (2026-12-06, mackeys) the names of keys first, as index.php loads them; here, not in the builder: other suites build on it
    page = mk_harness.build(texts['index'])
    if page.count('<script src="main_hc.js"></script>\n') != 1: raise SystemExit('mackeys: the main.js tag moved')
    w('harness.html', page.replace('<script src="main_hc.js"></script>\n', '<script src="penumbra_keys.js"></script>\n' + PRE_TAG + '<script src="main_hc.js"></script>\n'))
    w('penumbra_keys.js', texts['keys'])
    w('help_stub.js', help_stub(texts['help']))
    w('main_hc.js', hook(texts['main']))
    w('penumbra_colfmt.js', texts['mod'])
    w('penumbra_calc.js', texts['calc'])
    w('penumbra_colwidths.js', texts['colw'])
    w('penumbra_colmenu.js', texts['menu'])
    w('penumbra_colmenu.css', texts['mcss'])
    w('main.css', texts['css'])
    w('penumbra_cellsel.js', texts['csel'])   # (2026-10-30, selflt)
    w('penumbra_cellsel.css', texts['cselcss'])

def static_checks(texts):
    idx = texts['index']   # (2026-10-19) the v1 help is gone: the settings topic alone carries the wording the S-help* checks pin
    return [
        ('S-indexLoads', "file_exists(__DIR__ . '/js/penumbra_colmenu.off')" in idx and 'src="js/penumbra_colmenu.js?v=' in idx
         and 'href="css/penumbra_colmenu.css?v=' in idx, ''),
        # (round 5) the popover's Back, the journal block
        ('S-helpBack', 'returns to this menu' in texts['topic'] and 'move like any other and stay where you put them' in texts['topic'], ''),
        # (round 8) the cell menu in both help files
        ('S-helpNum', 'Hide the row numbers' in texts['topic'] and 'Add a note to this row' in texts['topic'] and 'by fiscal year' in texts['topic'], ''),
        ('S-helpFitAll', 'Fit all column widths to contents' in texts['topic'] and 'date column by year' in texts['topic'], ''),
        ('S-helpRanges', '<em>Ranges</em> groups the values into about six ranges' in texts['topic'], ''),
        ('S-helpSubs', '<strong>Move column</strong>' in texts['topic'] and 'Clear all customizations' in texts['topic'], ''),
        ('S-helpResetAll', '<strong>Column widths</strong>: Fit all column widths to page' in texts['topic'] and 'shares of the page' in texts['topic'] and '<strong>Reset</strong>: All columns</td>' not in texts['topic'], ''),   # (round 33) reshaped
        ('S-helpRowHeight', 'every row keeps one compact height' in texts['topic'] and 'nested-table cells alone' not in texts['topic'] and 'every nested row shows in full' not in texts['topic'] and '<strong>Freeze row labels</strong>' in texts['topic'], ''),
        ('S-helpCells', 'data-colmenu-cells' in texts['topic'] and 'Filter to "value"' in texts['topic'], ''),
        # (round 6) the new items in both help files
        ('S-helpMore', all(x in texts['topic'] for x in ('Then sort ascending', 'Filter by value...', 'Show only this column',
                                                           "Reset this column's width", '<strong>Copy column name</strong>', 'the lists open beside their item')), ''),   # (round 33) the Reset list's row went
        # (round 21) Column stats is back as a list beside the item; Pivot / Chart this column stay out
        ('S-helpStats', '<strong>Column stats</strong>' in texts['topic'] and 'A nested-table column counts its tables' in texts['topic'] and 'Pivot by this column' not in texts['topic']
         and '<em>all</em> when none repeats' in texts['topic'] and 'all unique' not in texts['topic'], ''),
        # (round 4) Swap..., the quick read
        ('S-helpSwap', '<em>Swap with...</em>' in texts['topic'], ''),   # (round 21: the "all unique" wording moved to S-helpStats)
        # (round 3) Copy distinct values, the cap, the journal counts
        ('S-helpCopy', '<strong>Copy distinct values</strong></td>' in texts['topic']
         and "60% of the table's visible width" in texts['topic'] and 'checked and unchecked boxes' in texts['topic'], ''),
        # (round 2) the help says Fit measures, and names the counts
        ('S-helpFit', 'widest value on screen' in texts['topic'] and 'how many different values' in texts['topic'], ''),
        ('S-helpNamed', 'id="us-colmenu" data-colmenu-help' in texts['topic']
         and 'data-jump-to="us-colmenu"' in texts['topic'], ''),
        # (2026-10-20, grpmenu / grpauto) a group's own menu; the layout no one chose (the topic and the Layout tip)
        ('S-helpGroups', 'data-colmenu-groups' in texts['topic'] and '<strong>Switch to List view</strong>' in texts['topic']
         and 'The layout no one chose' in texts['topic'] and '8 or fewer open <em>Stacked</em>' in texts['topic']
         and 'stays until the grouping is removed' in texts['ptips'] and chr(0x2014) not in texts['topic'] + texts['ptips'], ''),   # no em dash in the served help
        # (2026-10-20, grpsweep) a narrow window stays Stacked
        ('S-helpGroupsSweep', 'which always shows Stacked, they stay Stacked' in texts['topic'], ''),
        # (2026-10-20, grpsweep 2) Show only keeps every value of the group
        ('S-helpOnlyValues', 'keeps every row it shows' in texts['topic'] and 'more than 200 different values' in texts['topic'], ''),
        # (2026-10-25, nestgb; nestcopy) a nested-table column's Nested columns section
        ('S-helpNestGroup', '<strong>Nested columns</strong> (a nested-table column)' in texts['topic'] and 'a row joins the group of each value its table holds' in texts['topic']
         and "as Copy's <em>Nested sub-columns</em>" in texts['topic'] and 'section near the foot of the menu' in texts['topic'] and 'the menu ends with' not in texts['topic']
         and 'Where the report hides Clipboard, the menu offers no <em>Copy distinct values</em>' in texts['topic']
         and 'Group by a sub-column' not in texts['topic'] and chr(0x2014) not in texts['topic'], ''),
        # (2026-10-25, neststats) the Nested columns row names Column stats; the stats row says where a sub-column's are
        ('S-helpNestStats', "as Copy's <em>Nested sub-columns</em>, and <em>Column stats</em>" in texts['topic'] and 'has stats of its own under <em>Nested columns</em>' in texts['topic']
         and chr(0x2014) not in texts['topic'], ''),
        # (2026-10-27, copymenu; copymenu 2) the Copy list's rows: Copy (Link to this view among them), Copy this row, Link to this
        # view, no For SQL; the cell's Copy paragraph names the list with the link in it, a breakdown's says it has none;
        # (fltmenu) the column's name before the row
        ('S-helpCopyMenu', '<strong>Copy</strong></td>' in texts['topic'] and '<strong>Copy this row</strong></td>' in texts['topic'] and '<strong>Copy</strong>: Link to this view</td>' in texts['topic']
         and 'and on a saved report <em>Link to this view</em>' in texts['topic'] and 'It carries no data: whoever opens it sees the rows their own access allows. The same link as Copy' in texts['topic']
         and 'For SQL' not in texts['topic'] and "the <em>Copy</em> list: the value itself, the column's name, <em>This entire row</em>" in texts['topic'] and chr(0x2014) not in texts['topic']
         and "on a comparison's heading." not in texts['topic'] and "as the column menu's but without <em>Link to this view</em>" in texts['topic']
         and "<em>This entire row</em>, its distinct values and the view link." in texts['topic'], ''),
        # (2026-12-16, hssweep) whole columns: a comparison's menus copy them, Quick actions every group's rows
        ('S-helpCols', "(in a grouped view or a snapshot comparison, that group's rows)" in texts['topic'] and 'copies the column or its name, selects the column' in texts['topic']
         and "whose <em>Copy</em> list has <em>The selected columns</em>." in texts['topic'] and "<em>Copy whole column...</em> (in a grouped view, every group's rows)" in texts['topic'], ''),
        # (2026-12-17, selswap) the selection's menu: Swap these columns, Column widths over all of them; the edge of one of them
        ('S-helpSelSwap', '<strong>Swap these columns</strong></td>' in texts['topic'] and "<em>Swap these columns</em> (with two selected: they trade places and stay selected)" in texts['topic'] and "<em>Column widths</em> (fits or resets all of them at once)" in texts['topic']
         and "on one of several columns selected by their headings it fits all of those." in texts['topic'] and '<strong>Column widths</strong>: Fit these column widths to contents</td>' in texts['topic'] and '(AutoFit Column Width in Excel)' in texts['topic']
         and "<em>Reset these columns' widths</em> puts them back" in texts['topic'] and "a comparison's <em>Column widths</em> list is for all of them." in texts['topic'] and "a breakdown's menu has that list for all of them." in texts['topic']
         and 'With several columns selected, their menu has <em>Fit these column widths to contents</em>.' in texts['topic'], ''),
        # (copymenu 2, the review) the view link topic's Copy one names the right-click route
        ('S-helpVlMenu', "the menu's <em>Copy</em> list ends with <em>Link to this view</em>" in read_b(os.path.join(APP, 'help', 'topics', 'viewLinkHelpLightbox.php') if control
         else pick(os.path.join('help', 'topics', 'viewLinkHelpLightbox.php'))), ''),
        # (2026-10-27, fltmenu) the cell's Filter list, Click to filter, At least / At most, This nested table, Distinct column groups;
        # Highlight... no item of the menu's
        ('S-helpFltMenu', '<em>Filter</em> lists <em>Filter to "value"</em>' in texts['topic'] and '<em>Click to filter</em> is the column\'s Filter switch' in texts['topic']
         and '<strong>Filter</strong>: At least / At most</td>' in texts['topic'] and '<em>This nested table</em> (one line per row of it)' in texts['topic']
         and '<em>Distinct column groups</em> (a date period or number range, then a delimiter)' in texts['topic'] and '<strong>Highlight...</strong>' not in texts['topic']
         and '<em>Highlight...</em> in its right-click menu' not in texts['topic'], ''),
        # (2026-10-25, nestgb2) the group band menu's lists and the status bar chip's: no nested-table column, its tables' columns
        ('S-helpNestBand', "A nested-table column is never listed; the top level lists its tables' columns instead" in texts['topic']
         and 'A nested-table column is not in the list; the columns of its tables are, under <em>Nested table columns</em>' in texts['topic']
         and "a nested-table column's sub-columns stand in for it, under <em>Nested table columns</em>" in texts['gtopic']
         and chr(0x2014) not in texts['topic'] + texts['gtopic'], ''),
    ]

# (2026-10-30, selflt) the help names the selection's filters, the readout's button and Alt+click (no em dash)
_static_checks_before_sel = static_checks
def static_checks(texts):
    t = texts['topic']
    return _static_checks_before_sel(texts) + [
        ('S-helpSelFilter', 'and the menu works on the selection: <em>Filter</em> lists <em>Filter to the selected values</em> and <em>Exclude the selected values</em>' in t
         and 'the status bar offers <strong>Filter to selection</strong> after Count' in t and '<kbd>Alt</kbd>+click a cell to add its value to the filter: a value in another column' in t   # (2026-12-06, mackeys) (no "on a Mac" aside: the help is turned)
         and '<kbd>Alt</kbd>+click a cell to add its value to the filter without the menu.' in t and chr(0x2014) not in t, ''),
    ]

# (2026-11-02, cfsplit 2) the topic's cell-menu paragraph names Split by ; after Click to filter (no em dash)
_static_checks_before_cs = static_checks
def static_checks(texts):
    t = texts['topic']
    return _static_checks_before_cs(texts) + [
        ('S-helpSplitMenu', '<em>Click to filter</em> is the column\'s Filter switch' in t
         and 'On a list column, while it is ticked, <em>Split by ;</em> follows it: a click then filters by the one value clicked.' in t and chr(0x2014) not in t, ''),
    ]

# (2026-11-02, cfsplit 3) the topic's Filter by value... row for the Split by ; tab (no em dash)
_static_checks_before_fv = static_checks
def static_checks(texts):
    t = texts['topic']
    return _static_checks_before_fv(texts) + [
        ('S-helpFvSplit', '<strong>Filter by value...</strong>: <em>Split by ;</em></td>' in t and "a pick on either tab replaces the other's." in t
         and 'or for a long list not split at spaces.</td></tr>' in t and chr(0x2014) not in t, ''),
    ]

# (2026-11-02, cfsplit 4) the topic's paragraph for one value of a list cell (no em dash)
_static_checks_before_it = static_checks
def static_checks(texts):
    t = texts['topic']
    return _static_checks_before_it(texts) + [
        ('S-helpItemMenu', 'right-click one value of a cell listing several: <em>Filter</em> starts with <em>Filter to</em> and <em>Exclude</em> that value alone' in t
         and 'On a card, right-click its chip, there or in the details window.</p>' in t and chr(0x2014) not in t, ''),
    ]

# (2026-12-06, presetgate) the View Options topic: Presets follow the two options, Restore stays (no em dash)
_static_checks_before_pg = static_checks
def static_checks(texts):
    t = texts['vtopic']
    return _static_checks_before_pg(texts) + [
        ('S-helpPresets', '<strong>Presets follow Pivot / Crosstab and Grouping.</strong>' in t and 'neither their own nor the ones shared with the report' in t
         and 'in <em>Presets</em>, the grouping presets, and <em>Flat table</em> on a grouped view' in t and 'in <em>Presets</em>, the pivot presets, and <em>Flat table</em> on a pivot' in t
         and 'always stays' in t and chr(0x2014) not in t, ''),
    ]

# (2026-12-12, dupclick) the settings topic names the click
_static_checks_before_dc = static_checks
def static_checks(texts):
    return _static_checks_before_dc(texts) + [('S-helpDupClick', 'Click <em>Duplicates</em> to filter to the rows that share a value' in texts['topic'] and chr(0x2014) not in texts['topic'], '')]

def run_browser(scns):
    out = []
    for s in scns:
        r = run_page('harness.html?scn=%s%s' % (s, ('&rows=' + os.environ['PNB_ROWS']) if (s in ('mperf', 'mrerun') and os.environ.get('PNB_ROWS')) else QS.get(s, '')))
        if r.get('fatal'):
            out.append(('F-' + s, False, (r.get('fatal') or '')[:600])); continue
        out.append(('E-' + s, not r.get('errors'), 'errors %s' % r.get('errors')))
        chk = r.get('chk') or {}
        full = bool(os.environ.get('PNB_INFO'))
        for c in CHK[s]:
            v = chk.get(c)
            out.append(('L-%s-%s' % (s, c), v is True, '%s%s' % (v, ('   info %s' % json.dumps(r.get('info'))[:None if full else 600]) if (v is not True or full) else '')))
    return out

try:
    texts = {k: read_b(v) for k, v in cand.items()}
    print('under test: %s' % json.dumps(cand))
    if anchors:   # (2026-12-16, hssweep) which variants no longer find their line, all at once (--mutants stops at the first)
        lost = [(m, f, texts[f].count(old), old[:140]) for m in MUTANTS for f, old, new in MUTANTS[m][0] if texts[f].count(old) != 1 and texts[f].count(old.replace('\n', '\r\n')) != 1]
        for x in lost: print('  %-16s %-6s found %d times: %r' % x)
        print('RESULT: GREEN' if not lost else 'RESULT: RED')
    elif all_mutants or one_mutant:
        okc = bad = 0
        pickm = [m for m in MUTANTS if any(m == x or (x.endswith('*') and m.startswith(x[:-1])) for x in one_mutant.split(','))] if one_mutant else list(MUTANTS)
        if shard: pickm = pickm[int(shard.split('/')[0]) - 1::int(shard.split('/')[1])]
        if not pickm: raise SystemExit('no such mutant: %s' % one_mutant)
        for m in pickm:
            edits, must, scns = MUTANTS[m]
            t = mutate(texts, m)
            write_stage(t)
            res = run_browser(scns)
            red = [a for a, p, _ in res if not p]
            # (2026-10-20, mutfix) a dead scenario (F-) is no kill: its checks never ran, so its must-checks
            # count as missed; the fatal text is printed (it names the driver line that needs a guard)
            good = not [x for x in must if x not in red]
            okc += good; bad += (not good)
            print('  %s  mutant %-14s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must), ' '.join(red)))
            for a, p, d in res:
                if a.startswith('F-') and not p: print('      %s  %s' % (a, ' '.join(d.split())))
        print('SUMMARY mutants ok=%d bad=%d' % (okc, bad))
        print('RESULT: GREEN' if bad == 0 else 'RESULT: RED')
    else:
        write_stage(texts)
        res = run_browser(SCN)
        if scn_only is None: res += static_checks(texts)
        p = f = 0; failed = []
        for a, passed, dd in res:
            print('  %s  %-30s %s' % ('PASS' if passed else 'FAIL', a, dd if os.environ.get('PNB_INFO') else dd[:600]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        if control:
            dead = {a[2:] for a, passed, _ in res if a.startswith('F-') and not passed}
            red = {a for a, passed, _ in res if not passed} | {'L-%s-%s' % (s, c) for s in dead for c in CHK[s]}
            seen = {a for a, _, _ in res} | {'L-%s-%s' % (s, c) for s in dead for c in CHK[s]}
            new_green = sorted(a for a in NEW if a in seen and a not in red)
            new_unseen = sorted(a for a in NEW if a not in seen)
            old_red = sorted(a for a in red if a not in NEW and not a.startswith('F-'))
            print('CONTROL: new checks green on live (unexpected): %s' % (' '.join(new_green) or 'none'))
            print('CONTROL: new checks never run: %s' % (' '.join(new_unseen) or 'none'))
            print('CONTROL: old checks red on live (unexpected): %s' % (' '.join(old_red) or 'none'))
            print('RESULT: GREEN' if not new_green and not new_unseen and not old_red else 'RESULT: RED')
        else:
            print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    pnbserve.end(stage, srv)
