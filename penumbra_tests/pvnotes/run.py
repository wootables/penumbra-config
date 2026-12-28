# =============================================================================
# PIVOT ROW NOTES SUITE "pvnotes" (2026-10-06)
#
# Journal notes on PIVOT rows. A note icon at the start of each pivot row's OWN
# label cell (the leaf cell in the nested layouts, a group's own spanning cell
# for a note on the whole group, the row's first cell side-by-side) opens a
# floating card with that row's thread - the table row's list + composer. The
# key is the row's labels: [row field, value] pairs sorted by field, as JSON, so
# it needs no key column, and the Row notes switch no longer waits for one (the
# user's "Option 1"). Stored as SCOPE='pivot'; row_notes answers them apart.
#
# Each browser scenario boots the REAL main.js + penumbra_journal.js through the
# real run path (stubbed query.php + manage_journal.php) on a 27-row DEPT x FY x
# PI fixture saved as a PIVOT, with the View Options journal panel and the
# journal dialog LIFTED from the index.php under test. driver.js records:
#   V-*  the icons (where, how many, keys, counts, no text, faint, sticky offsets)
#   C-*  the card (open, no fold, placed, focus, post, close by icon / band, one
#        at a time, Escape keeps it, follows a scroll, re-anchors on a collapse,
#        closes when the pivot is put away)
#   K-*  the switch with no key (panel, on, counts, status, no table column,
#        saved, off)      X-* copies / exports carry no icon
#   R-*  the jump from the journal panel     J-* the panel's pivot-row tag
#   P-*  preconditions    E-* no page errors
#   T-*  round 2 (2026-10-07): the card's band on Wolfpack Red under a REAL hover; round 3
#        (2026-10-07): a re-render keeps / closes the card, the icon's tooltip, the e-mails' row line
#   round 6 (2026-10-07): a TABLE row's notes open in the same card (rowcard: the flat table,
#        rowgrp: the grouped view; key column ID) - C-rc-* / C-rg-* / R-rc-jump / D-rc-ask - and the
#        thread delete removes exactly the ids it read (server6: S-del-*, the delete block RUN)
#   round 7 (2026-10-07): the panel row's dead filters swept out of main.js (static7: S-sweep-clean)
# plus the server half (server_check.php on the manage_journal.php under test):
#   S-*  the pivot key validator, add / reply scope, row_notes' pivot maps
#
#   py -3 run.py                        candidate = the app's live files
#   py -3 run.py --stage DIR            candidate = a staged copy (DIR\js\main.js, DIR\index.php,
#                                       DIR\css\main.css, DIR\js\penumbra_journal.js,
#                                       DIR\css\penumbra_journal.css, DIR\manage_journal.php)
#   py -3 run.py --control [--stage DIR] the PRE-FEATURE build: the newest *.bak-*-pvnotes of each
#                                       file in the app (the deploy leaves them), or a staged copy
#                                       with --stage: EXACTLY CONTROL_RED must fail
#   py -3 run.py --mutant NAME / --mutants   single-point reverts of the candidate (mutants.json,
#                                       anchor-checked by mk_mutants.py); each must turn exactly
#                                       its own asserts red ("eq-" ones stay green by design)
#   py -3 run.py --control-wolf         the build round 2 replaced (main.css = the newest
#                                       css\main.css.bak-*-pvwolf, or --css F) on EVERY scenario:
#                                       EXACTLY CONTROL_RED_WOLF must fail
#   py -3 run.py --control-r3           the build round 3 replaced (main.js + manage_journal.php = the
#                                       newest *.bak-*-pvr3, or --main F --manage F) on EVERY scenario:
#                                       EXACTLY CONTROL_RED_R3 must fail
#   py -3 run.py --control-r4           the build round 4 replaced (main.js, penumbra_journal.js,
#                                       manage_journal.php = the newest *.bak-*-pvr4, or --main /
#                                       --journal / --manage F) on EVERY scenario: EXACTLY CONTROL_RED_R4
#   py -3 run.py --control-r6           the build round 6 replaced (main.js, main.css, penumbra_journal.js,
#                                       manage_journal.php = the newest *.bak-*-pvr6, or the --main /
#                                       --css / --journal / --manage overrides): EXACTLY CONTROL_RED_R6
#   py -3 run.py --control-r7           the build round 7 replaced (main.js = the newest *.bak-*-pvr7, or
#                                       --main): EXACTLY CONTROL_RED_R7
#   --css F / --main F / --manage F / --journal F   that file under test (any mode)
#   --scn a,b   a subset;   --keep keeps the staging dir;   --app DIR libs source
#
# Headless Edge over CDP; stages into %TEMP%; writes nothing to the webroot.
# Needs Python 3 + websocket-client (py -3 -m pip install websocket-client).
# =============================================================================
import glob, json, os, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # the test page's web server (_lib\README.md)
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
sys.path.insert(0, r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_oldver'); from oldver import bak_glob, bak_path   # .bak copies come from git since 2026-10-14
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_userseg.js', 'penumbra_people.js']
# The files under test: name -> path relative to the app (or the stage).
FILES = {'main': 'js\\main.js', 'index': 'index.php', 'css': 'css\\main.css', 'journal': 'js\\penumbra_journal.js',
         'jcss': 'css\\penumbra_journal.css', 'manage': 'manage_journal.php'}
BROWSER_SCN = ['nested', 'static', 'flat', 'single', 'reorder', 'rank', 'collapsed', 'reveal', 'off', 'exports', 'jpanel']
# Round 8 (2026-10-09): chart point notes - main.js lazy-loads Chart.js and the chart module from js\.
CHART_LIBS = ['chart-4.5.1.min.js', 'chartjs-plugin-datalabels-2.0.0.min.js', 'chartjs-chart-treemap-3.1.0.min.js',
              'penumbra_charts.js', 'penumbra_geo_us.js']
ROUND1_SCN = BROWSER_SCN + ['server']
# Round 2 (2026-10-07, user): on Wolfpack Red the card's band went solid red on hover
# with its dark / muted text on top.
ROUND2_SCN = ['wolfpack']
# Round 3 (2026-10-07, the user's suggestions 1, 2 and 4): the card closes when a re-render drops
# its row, the icon's tooltip stays off an open card, the mention / reply e-mails name the row.
ROUND3_SCN = ['rerender', 'tooltip', 'server3']
# Round 4 (2026-10-07, user): deleting a thread's first note deletes the whole thread, after a
# question that says how many replies go with it.
ROUND4_SCN = ['delthread', 'server4']
# Round 5 (2026-10-07, user): the grouped view's band headers carry the same threads.
ROUND5_SCN = ['bands']
# Round 6 (2026-10-07, user): a table row's notes open in the same card; the thread delete removes
# exactly the ids it read.
ROUND6_SCN = ['rowcard', 'rowgrp', 'server6']
# Round 7 (2026-10-07, user: "sweep out the inert journal-note-child filters too"): round 6 removed the
# only producer of tr.journal-note-child, so main.js may not mention it at all (a static read, no browser).
ROUND7_SCN = ['static7']
# Round 8 (2026-10-09, user: "yes, build v1 with Notes in the drill view"): a chart's point is the pivot row
# with its labels - the keys, the markers over the canvas, the tooltip's count, Notes in the click menu and in
# the row breakdown, a drilled chart's path, a pie, the Top-N Other bar, blank / "Unknown", the switch off.
ROUND8_SCN = ['chbar', 'chdrill', 'chpie', 'chother', 'chblank', 'choff']
# Round 9 (2026-10-09, user: "yes, build round 2 and deploy after the sweep is green"): from the live E2E - a card stays
# with its chart's point through a snippet re-render, the markers come without an animation frame.
ROUND9_SCN = ['ch2keep', 'chhidden']
# Round 10 (2026-10-09, user: "The note icon covers up the label though it seems, it could also be slightly muted or
# transparent"): a marker keeps off the value labels and the other markers, quiet until its chart is pointed at.
ROUND10_SCN = ['chvals']
# Round 11 (2026-10-09, user: "are notes for entire charts possible", then "yes to both"): whole-chart notes (SCOPE='chart').
ROUND11_SCN = ['chwhole', 'server11']
# Round 12 (2026-10-09, user: "full bugsweep and we'll call this one complete"): stacked segments' markers, the themes.
ROUND12_SCN = ['chstack', 'chtheme', 'chfilter', 'server12', 'chsweep', 'pvhost', 'bdhost']
# Round 13 (2026-10-10, the user: "fix the date split drill bug"): charts and pivots of a bucketed date (AWARD_DATE:fy) -
# the click, the drill in place, its breadcrumb, the filter panel, the right-click menu and "View in table".
ROUND13_SCN = ['chdate', 'pvdate', 'pvcycle']
# Round 14 (2026-10-10, the user: "fix the drill exit quirk too"): a drill's rows outlived the drill - its exit, a preset
# loaded onto a drilled chart, a preset's restored drill.
ROUND14_SCN = ['chexit']
# Round 15 (2026-10-10, the user: "fix the filter panel during a drill"): a panel change on a drilled chart re-cuts the
# drill (it drew the drilled config from every row), and the exit hands the chart back to the panel.
ROUND15_SCN = ['chpanel']
UPTO5_SCN = ROUND1_SCN + ROUND2_SCN + ROUND3_SCN + ROUND4_SCN + ROUND5_SCN
UPTO6_SCN = UPTO5_SCN + ROUND6_SCN
UPTO7_SCN = UPTO6_SCN + ROUND7_SCN
UPTO8_SCN = UPTO7_SCN + ROUND8_SCN
UPTO9_SCN = UPTO8_SCN + ROUND9_SCN
UPTO10_SCN = UPTO9_SCN + ROUND10_SCN
UPTO11_SCN = UPTO10_SCN + ROUND11_SCN
UPTO12_SCN = UPTO11_SCN + ROUND12_SCN
# The note card's head, Escape, drag and drafts (2026-10-10, nhd 12:22 + nhs 12:52; its tests were written in that
# session's private copy of this suite and ported here after round 15): its checks extend 'nested' and 'wolfpack'; the
# drag scenarios drive a REAL drag (the runner's Input.dispatchMouseEvent when the page sets window.__wantDrag).
NOTECARD_SCN = ['dragrow', 'dragchart']
UPTO13_SCN = UPTO12_SCN + ROUND13_SCN
UPTO14_SCN = UPTO13_SCN + ROUND14_SCN
ALL_SCN = UPTO14_SCN + ROUND15_SCN + NOTECARD_SCN
EXPECT = {
    'nested': ['P-nested-render', 'V-nested-leaf', 'V-nested-group', 'V-nested-count', 'V-nested-notext', 'V-nested-faint',
               'V-nested-sticky', 'C-nested-open', 'C-nested-nofold', 'C-nested-place', 'C-nested-focus', 'C-nested-post',
               'C-nested-again', 'C-nested-one', 'C-nested-band', 'C-nested-head', 'C-nested-esc', 'C-nested-draft', 'C-nested-drag', 'C-nested-unmove', 'C-nested-dragedge', 'C-nested-escunder', 'C-nested-replydraft', 'C-nested-draftpost', 'C-nested-follow',
               'C-nested-collapse', 'C-nested-away'],
    'static': ['V-static'],
    'flat': ['V-flat'],
    'single': ['V-single'],
    'reorder': ['V-reorder'],
    'rank': ['P-rank-other', 'V-rank'],
    'collapsed': ['P-collapsed-lazy', 'V-collapsed-sum', 'V-collapsed-built'],
    'reveal': ['P-reveal-closed', 'R-reveal', 'R-reveal-other'],
    'off': ['V-off-none', 'K-off-panel', 'K-off-on', 'K-off-counts', 'K-off-status', 'K-off-noflat', 'K-off-saved', 'K-off-off'],
    'exports': ['V-exports-icons', 'X-exports-html', 'X-exports-array', 'X-exports-csv'],
    'jpanel': ['J-chip-pivot', 'J-chip-row', 'J-chip-tip', 'J-chip-jump', 'J-filter-say', 'J-chip-esc'],   # +2 WCAG Moderate (2026-10-15): red on every build before it, so the older --control-* runs show these two red as well
    'wolfpack': ['P-wolf-hover', 'T-wolf-band'],
    'rerender': ['T-rr-race', 'T-rr-keep', 'T-rr-gone', 'T-rr-group'],
    'tooltip': ['P-tip-shown', 'T-tip-gone', 'T-tip-again', 'T-tip-back'],
    'server3': ['S-row-ref', 'S-row-line', 'S-mail-wiring'],
    'delthread': ['D-thread-ask', 'D-thread-post', 'D-reply-ask', 'D-panel-ask', 'D-panel-status'],
    'server4': ['S-del-cascade'],
    'bands': ['P-bands-built', 'V-bands-icons', 'V-bands-shared', 'V-bands-blank', 'C-bands-nofold', 'C-bands-post',
              'V-bands-rebuilt', 'R-bands-reveal', 'R-bands-listsel', 'C-bands-away', 'X-bands-copy'],
    'server': ['S-key-valid', 'S-key-shape', 'S-add-scope', 'S-reply-scope', 'S-rownotes-pivot'],
    'dragrow': ['D-row-fast', 'D-row-slow'],
    'dragchart': ['D-chart'],
    'rowcard': ['P-rc-col', 'C-rc-open', 'C-rc-place', 'C-rc-wide', 'C-rc-post', 'C-rc-sort', 'C-rc-clip', 'C-rc-search',
                'C-rc-page', 'C-rc-band', 'C-rc-nocol', 'R-rc-jump', 'D-rc-ask', 'C-rc-gone', 'C-rc-nochild'],
    'rowgrp': ['P-rg-built', 'C-rg-open', 'C-rg-fold', 'C-rg-flat', 'C-rg-back', 'C-rg-nochild'],
    'server6': ['S-del-exact', 'S-del-order', 'S-del-reply', 'S-del-chunks', 'S-del-audit'],
    'static7': ['S-sweep-clean'],
    'chbar': ['P-ch-chart', 'V-ch-keys', 'V-ch-pin', 'V-ch-sr', 'V-ch-pin-offset', 'V-ch-tip', 'C-ch-menu', 'C-ch-open', 'C-ch-post', 'C-ch-zero',
              'C-ch-breakdown'],
    'chdrill': ['P-chd-chart', 'V-chd-group', 'V-chd-drilled', 'C-chd-menu', 'C-chd-open'],
    'chpie': ['P-chp-chart', 'V-chp-pin', 'V-chp-tip'],
    'chother': ['P-cho-chart', 'V-cho-nokey', 'C-cho-menu'],
    'chblank': ['P-chb-charts', 'V-chb-blank', 'V-chb-ambiguous'],
    'choff': ['P-chf-chart', 'V-chf-none', 'V-cw-off'],
    'ch2keep': ['P-ch2-charts', 'V-ch2-onecanvas', 'C-ch2-survive', 'C-ch2-gone'],
    'chhidden': ['P-chh-chart', 'V-ch2-retry'],
    'chvals': ['P-cv-charts', 'V-cv-nolabel', 'V-cv-nopin', 'V-cv-area', 'V-cv-inside', 'V-cv-past', 'V-cv-arc', 'V-cv-quiet',
               'V-cv-hover', 'V-cv-open'],
    'chwhole': ['P-cw-charts', 'V-cw-btn', 'V-cw-quiet', 'C-cw-open', 'C-cw-post', 'C-cw-survive', 'C-cw-again', 'V-cw-drill', 'R-cw-jump',
                'V-cw-gone'],
    'server11': ['S-cw-key', 'S-cw-add', 'S-cw-reply', 'S-cw-rownotes', 'S-cw-ref'],
    'chstack': ['P-cs-charts', 'V-cs-own'],
    'chtheme': ['P-ct-theme', 'V-ct-hover', 'V-ct-dark', 'V-ct-surface'],
    'chfilter': ['P-cf-charts', 'V-cw-filter', 'V-cw-warn', 'C-cf-move', 'C-cf-snap', 'R-cf-hidden', 'V-cf-offnow', 'V-cw-switch'],
    'chsweep': ['P-sw-charts', 'V-sw-split1', 'V-sw-other', 'V-sw-memo', 'V-sw-still', 'V-sw-scale', 'V-sw-tip', 'V-sw-shown', 'V-sw-level',
                'V-sw-cogfocus', 'V-sw-mentionz', 'V-sw-mail', 'V-sw-slide', 'C-sw-treemap', 'C-sw-overlay', 'V-sw-linkname', 'C-sw-focus',
                'C-sw-dialog', 'C-sw-regrace', 'C-sw-grace', 'C-sw-rekey', 'C-sw-destroyed', 'V-sw-drillsplit', 'V-sw-drillseen',
                'V-sw-zoom'],
    'pvhost': ['C-ph-pivot'],
    'bdhost': ['C-ph-band'],
    'server12': ['S-cw-key5', 'S-cw-snap'],
    'chdate': ['P-dt-charts', 'C-dt-rows', 'V-dt-search', 'C-dt-drill', 'V-dt-crumb', 'C-dt-crumbswitch', 'C-dt-split', 'V-dt-cycle', 'C-dt-panel',
               'C-dt-menurows', 'C-dt-menudrill', 'C-dt-clickexcl', 'C-dt-clickdrill', 'C-dt-menuexcl'],
    'pvdate': ['V-pd-search'],
    'pvcycle': ['V-pd-cycle'],
    'chexit': ['P-dx-charts', 'C-dx-rows', 'C-dx-menu', 'V-dx-own', 'C-dx-preset', 'C-dx-presetcrumb', 'C-dx-presetfy', 'V-dx-presetown'],
    'chpanel': ['P-dp-charts', 'C-dp-drill', 'V-dp-panel', 'V-dp-base', 'V-dp-self', 'C-dp-exit', 'C-dp-after', 'C-dp-fy'],
}
# What the pre-feature build gets wrong. Frozen from its first control run:
# every other assert must PASS on the old build too, which is what proves the
# fixture and the read-out are not the bug. None = not frozen yet.
# (frozen 2026-10-06 from that day's live build, main.js 0606a8f7)
CONTROL_RED = ['V-nested-leaf', 'V-nested-group', 'V-nested-count', 'V-nested-notext', 'V-nested-faint',
               'C-nested-open', 'C-nested-nofold', 'C-nested-place', 'C-nested-focus', 'C-nested-post',
               'C-nested-again', 'C-nested-one', 'C-nested-band', 'C-nested-esc', 'C-nested-follow',
               'C-nested-collapse', 'C-nested-away', 'V-static', 'V-flat', 'V-single', 'V-reorder', 'V-rank',
               'V-collapsed-sum', 'V-collapsed-built', 'R-reveal', 'R-reveal-other', 'K-off-panel',
               'K-off-on', 'K-off-counts', 'K-off-status', 'K-off-saved', 'V-exports-icons', 'J-chip-pivot',
               'J-chip-tip', 'J-chip-jump', 'S-key-valid', 'S-key-shape', 'S-add-scope', 'S-reply-scope',
               'S-rownotes-pivot']

# --control-wolf: the build round 2 replaced (live 2026-10-06 19:14, main.css 2de301ed) on
# EVERY scenario - round 1 all green, only the band fails.
CONTROL_RED_WOLF = ['T-wolf-band']
# --control-r3: the build round 3 replaced (live 2026-10-07 00:17: main.js f42feed6, manage_journal.php
# e54b3f2e) on EVERY scenario. T-rr-race / -keep / -group and T-tip-back hold there too (they guard the
# new close rule and the title's return); the rest of rounds 1 + 2 all green.
CONTROL_RED_R3 = ['T-rr-gone', 'T-tip-gone', 'T-tip-again', 'S-row-ref', 'S-row-line', 'S-mail-wiring']
# --control-r4: the build round 4 replaced (live 2026-10-07 11:08). Frozen from its first run.
# (S-row-line: round 5 re-worded a 'pivot' e-mail line "On <fields>" - bands share the thread - so the
# round-3 wording "On the pivot row" of these older builds reads red now too.)
CONTROL_RED_R4 = ['D-thread-ask', 'D-panel-ask', 'D-panel-status', 'S-del-cascade', 'S-row-line']
# --control-r5: the build round 5 replaced (live 2026-10-07 11:41). Frozen from its first run.
CONTROL_RED_R5 = ['S-row-line', 'V-bands-icons', 'V-bands-shared', 'V-bands-blank', 'C-bands-nofold', 'C-bands-post',
                  'V-bands-rebuilt', 'R-bands-reveal', 'R-bands-listsel', 'C-bands-away']
# --control-r7: the build round 7 replaced (live 2026-10-07 18:02, the subtip3 deploy): its main.js still
# carries the dead filters.
CONTROL_RED_R7 = ['S-sweep-clean']
# --control-r8: the build round 8 replaced (main.js + main.css = the newest *.bak-*-pvr8; before the deploy, the
# live ones). C-cho-menu and V-chf-none are guards (no Notes on an Other bar / with the switch off): green on both.
# --control-r9: the build round 9 replaced (main.js = the newest js\\main.js.bak-*-pvr9; before the deploy, the live one).
CONTROL_RED_R9 = ['V-ch2-onecanvas', 'C-ch2-survive', 'C-ch2-gone', 'V-ch2-retry',   # frozen 2026-10-09 (the live round-8 build)
                  'V-ch-pin', 'V-ch-pin-offset', 'V-chp-pin']   # + round 10 moved the markers (re-run 2026-10-09: exactly these 7)
# --control-r10: the build round 10 replaced (main.js + main.css = the newest *.bak-*-pvr10; before the deploy, the live ones).
CONTROL_RED_R10 = ['V-ch-pin', 'V-ch-pin-offset', 'V-chp-pin', 'V-cv-nolabel', 'V-cv-nopin', 'V-cv-area', 'V-cv-inside', 'V-cv-past',
                   'V-cv-quiet', 'V-cv-hover', 'V-cv-open']   # frozen 2026-10-09 (the live round-9 build); V-cv-arc is a guard
# --control-r11: the build round 11 replaced (main.js, main.css, penumbra_journal.js, manage_journal.php = the newest *.bak-*-pvr11;
# before the deploy, the live ones - run it once round 10 is live).
CONTROL_RED_R11 = ['V-cw-btn', 'V-cw-quiet', 'C-cw-open', 'C-cw-post', 'C-cw-survive', 'C-cw-again', 'V-cw-drill', 'R-cw-jump', 'V-cw-gone',
                   'S-cw-key', 'S-cw-add', 'S-cw-reply', 'S-cw-rownotes', 'S-cw-ref']   # frozen 2026-10-09 (live round 10, cbfc493); V-cw-off, P-cw-charts = guards
# --control-r12: the build round 12 replaced (main.js, main.css, penumbra_journal.js, manage_journal.php = the newest *.bak-*-pvr12;
# before the deploy, the live ones).
CONTROL_RED_R12 = ['C-ch-open', 'V-cw-btn', 'V-cs-own', 'V-ct-hover', 'V-ct-dark', 'V-ct-surface', 'V-cw-filter', 'V-cw-warn', 'C-cf-move', 'C-cf-snap',
                   'R-cf-hidden', 'V-cf-offnow', 'V-cw-switch', 'S-cw-key5', 'S-cw-snap', 'V-sw-split1', 'V-sw-other', 'V-sw-memo', 'V-sw-still', 'V-sw-scale',
                   'V-sw-tip', 'V-sw-shown', 'V-sw-cogfocus', 'V-sw-mentionz', 'V-sw-mail', 'V-sw-slide', 'C-sw-treemap', 'C-sw-overlay', 'V-sw-linkname', 'C-sw-focus',
                   'C-sw-dialog', 'C-sw-regrace', 'C-sw-grace', 'C-sw-rekey', 'C-sw-destroyed', 'V-sw-drillsplit', 'C-ph-pivot', 'C-ph-band', 'V-sw-zoom']
# --control-r13: the build round 13 replaced (main.js = the newest js\main.js.bak-*-dd1; before the deploy, the live one).
CONTROL_RED_R13 = ['C-dt-rows', 'V-dt-search', 'C-dt-drill', 'V-dt-crumb', 'C-dt-crumbswitch', 'C-dt-split', 'V-dt-cycle', 'C-dt-panel',
                   'C-dt-menurows', 'C-dt-menudrill', 'C-dt-clickexcl', 'C-dt-clickdrill', 'C-dt-menuexcl', 'V-pd-search', 'V-pd-cycle']   # frozen 2026-10-10 (live = the build before round 13; P-dt-charts a guard)
# --control-r14: the build round 14 replaced (main.js = the newest js\main.js.bak-*-dx1; before the deploy, the live one).
CONTROL_RED_R14 = ['C-dx-rows', 'C-dx-menu', 'C-dx-preset', 'C-dx-presetcrumb', 'C-dx-presetfy', 'V-dx-presetown']   # frozen 2026-10-10 (live = the build before round 14; P-dx-charts, V-dx-own guards)
# --control-r15: the build round 15 replaced (main.js = the newest js\main.js.bak-*-dp1; before the deploy, the live one).
CONTROL_RED_R15 = ['C-dp-drill', 'V-dp-panel', 'V-dp-self', 'C-dp-exit', 'C-dp-after', 'C-dp-fy']   # frozen 2026-10-10 (live = the build before round 15; P-dp-charts, V-dp-base guards)
# --control-nh: the build before the note card's head / Escape / drag / drafts (main.js + main.css = the newest
# *.bak-*-nhd, 2026-10-10 12:21), on rounds 1-12 + the drag scenarios.
CONTROL_RED_NH = ['C-nested-head', 'C-nested-esc', 'C-nested-draft', 'C-nested-drag', 'C-nested-unmove', 'C-nested-dragedge',
                  'C-nested-escunder', 'C-nested-replydraft', 'P-wolf-hover', 'T-wolf-band', 'D-row-fast', 'D-row-slow', 'D-chart']
# ^ frozen 2026-10-10 17:25 from the first --control-nh run (the port); C-nested-follow and C-nested-draftpost are green there
# (no head to measure from / no drafts at all) - they were red in that session's own controls, run against later builds.
# ^ CONTROL_RED_R12 frozen 2026-10-09 from the first control run (live round 11, f3a460c); V-sw-level and V-sw-drillseen are guards (green on
# both). Round 12 changed C-ch-open (a report chart's card at 10050) and V-cw-btn (the title in the name): a re-run of an
# OLDER control (--control-r8 .. -r11) now also shows those two red - expected, those controls predate the change.
CONTROL_RED_R8 = ['V-ch-keys', 'V-ch-pin', 'V-ch-pin-offset', 'V-ch-tip', 'C-ch-menu', 'C-ch-open', 'C-ch-post', 'C-ch-zero', 'C-ch-breakdown',
                  'V-chd-group', 'V-chd-drilled', 'C-chd-menu', 'C-chd-open', 'V-chp-pin', 'V-chp-tip', 'V-cho-nokey', 'V-chb-blank',
                  'V-chb-ambiguous']   # frozen 2026-10-09 from the first control run (live main.js / main.css, before the deploy)
# --control-r6: the build round 6 replaced (live 2026-10-07 12:15). Frozen from its first run.
CONTROL_RED_R6 = ['C-rc-open', 'C-rc-place', 'C-rc-wide', 'C-rc-post', 'C-rc-sort', 'C-rc-clip', 'C-rc-search', 'C-rc-page', 'C-rc-band', 'C-rc-nocol', 'R-rc-jump', 'D-rc-ask', 'C-rc-gone', 'C-rc-nochild', 'C-rg-open', 'C-rg-fold', 'C-rg-flat', 'C-rg-back', 'C-rg-nochild', 'S-del-exact', 'S-del-order', 'S-del-chunks']

# --- mutants: name -> {file, edits, must, scn} (mutants.json, built by mk_mutants.py) --------
MUTANTS = json.load(open(os.path.join(HERE, 'mutants.json'), encoding='utf-8')) if os.path.exists(os.path.join(HERE, 'mutants.json')) else {}

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage_dir = opt('--stage', None)
app_dir = opt('--app', APP)
scn_arg = opt('--scn', None)
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
control_wolf = flag('--control-wolf')
control_r3 = flag('--control-r3')
control_r4 = flag('--control-r4')
control_r5 = flag('--control-r5')
control_r6 = flag('--control-r6')
control_r7 = flag('--control-r7')
control_r8 = flag('--control-r8')
control_r9 = flag('--control-r9')
control_r10 = flag('--control-r10')
control_r11 = flag('--control-r11')
control_r12 = flag('--control-r12')
control_r13 = flag('--control-r13')
control_r14 = flag('--control-r14')
control_r15 = flag('--control-r15')
control_nh = flag('--control-nh')
journal_over = opt('--journal', None)
css_over = opt('--css', None)
main_over = opt('--main', None)
manage_over = opt('--manage', None)
keep = flag('--keep')
dragprobe = flag('--dragprobe')
verbose = flag('--verbose')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))

paths = {}
for k, rel in FILES.items():
    if control and not stage_dir:
        baks = bak_glob(os.path.join(APP, rel + '.bak-*-pvnotes'))
        # a file the deploy did not touch has no .bak: the live one IS the old one
        paths[k] = baks[-1] if baks else os.path.join(APP, rel)
    else:
        paths[k] = os.path.join(stage_dir or APP, rel)
if control_wolf and not css_over:
    baks = bak_glob(os.path.join(APP, FILES['css'] + '.bak-*-pvwolf'))
    if not baks: raise SystemExit('no css\\main.css.bak-*-pvwolf: pass --css <the main.css before round 2>')
    paths['css'] = baks[-1]
if control_r3:
    for k in ('main', 'manage'):
        if (k == 'main' and main_over) or (k == 'manage' and manage_over): continue
        baks = bak_glob(os.path.join(APP, FILES[k] + '.bak-*-pvr3'))
        if not baks: raise SystemExit('no %s.bak-*-pvr3: pass --main / --manage <the file before round 3>' % FILES[k])
        paths[k] = baks[-1]
if control_r4:
    for k, ov in (('main', main_over), ('journal', journal_over), ('manage', manage_over)):
        if ov: continue
        baks = bak_glob(os.path.join(APP, FILES[k] + '.bak-*-pvr4'))
        if not baks: raise SystemExit('no %s.bak-*-pvr4: pass --main / --journal / --manage <the file before round 4>' % FILES[k])
        paths[k] = baks[-1]
if control_r5:
    for k, ov in (('main', main_over), ('css', css_over), ('journal', journal_over), ('manage', manage_over)):
        if ov: continue
        baks = bak_glob(os.path.join(APP, FILES[k] + '.bak-*-pvr5'))
        if not baks: raise SystemExit('no %s.bak-*-pvr5: pass --main / --css / --journal / --manage <the file before round 5>' % FILES[k])
        paths[k] = baks[-1]
if control_r6:
    for k, ov in (('main', main_over), ('css', css_over), ('journal', journal_over), ('manage', manage_over)):
        if ov: continue
        baks = bak_glob(os.path.join(APP, FILES[k] + '.bak-*-pvr6'))
        # round 6 did not deploy penumbra_journal.js: no .bak, the live one IS the old one
        if not baks and k == 'journal': continue
        if not baks: raise SystemExit('no %s.bak-*-pvr6: pass --main / --css / --journal / --manage <the file before round 6>' % FILES[k])
        paths[k] = baks[-1]
if control_r7 and not main_over:
    baks = bak_glob(os.path.join(APP, FILES['main'] + '.bak-*-pvr7'))
    if not baks: raise SystemExit('no js\\main.js.bak-*-pvr7: pass --main <the main.js before round 7>')
    paths['main'] = baks[-1]
if control_r8:
    for k, ov in (('main', main_over), ('css', css_over)):
        if ov: continue
        baks = bak_glob(os.path.join(APP, FILES[k] + '.bak-*-pvr8'))
        paths[k] = baks[-1] if baks else os.path.join(APP, FILES[k])   # not deployed yet: live IS the old build
if control_nh:
    for k, ov in (('main', main_over), ('css', css_over)):
        if ov: continue
        baks = bak_glob(os.path.join(APP, FILES[k] + '.bak-*-nhd'))
        if not baks: raise SystemExit('no %s.bak-*-nhd' % FILES[k])
        paths[k] = baks[-1]
if control_r15:
    if not main_over:
        baks = bak_glob(os.path.join(APP, FILES['main'] + '.bak-*-dp1'))
        paths['main'] = baks[-1] if baks else os.path.join(APP, FILES['main'])   # not deployed yet: live IS the old build
if control_r14:
    if not main_over:
        baks = bak_glob(os.path.join(APP, FILES['main'] + '.bak-*-dx1'))
        paths['main'] = baks[-1] if baks else os.path.join(APP, FILES['main'])   # not deployed yet: live IS the old build
if control_r13:
    if not main_over:
        baks = bak_glob(os.path.join(APP, FILES['main'] + '.bak-*-dd1'))
        paths['main'] = baks[-1] if baks else os.path.join(APP, FILES['main'])   # not deployed yet: live IS the old build
if control_r12:   # (part 2 changed penumbra_journal.js and manage_journal.php too)
    for k, ov in (('main', main_over), ('css', css_over), ('journal', journal_over), ('manage', manage_over)):
        if ov: continue
        baks = bak_glob(os.path.join(APP, FILES[k] + '.bak-*-pvr12'))
        paths[k] = baks[-1] if baks else os.path.join(APP, FILES[k])   # not deployed yet: live IS the old build
if control_r11:
    for k, ov in (('main', main_over), ('css', css_over), ('journal', journal_over), ('manage', manage_over)):
        if ov: continue
        baks = bak_glob(os.path.join(APP, FILES[k] + '.bak-*-pvr11'))
        paths[k] = baks[-1] if baks else os.path.join(APP, FILES[k])   # not deployed yet: live IS the old build
if control_r10:
    for k, ov in (('main', main_over), ('css', css_over)):
        if ov: continue
        baks = bak_glob(os.path.join(APP, FILES[k] + '.bak-*-pvr10'))
        paths[k] = baks[-1] if baks else os.path.join(APP, FILES[k])   # not deployed yet: live IS the old build
if control_r9 and not main_over:
    baks = bak_glob(os.path.join(APP, FILES['main'] + '.bak-*-pvr9'))
    paths['main'] = baks[-1] if baks else os.path.join(APP, FILES['main'])   # not deployed yet: live IS the old build
if css_over: paths['css'] = css_over
if main_over: paths['main'] = main_over
if journal_over: paths['journal'] = journal_over
if manage_over: paths['manage'] = manage_over

def read_b(p): return open(p, 'rb').read().decode('utf-8', 'surrogateescape')

def lift(index_text, marker):
    """A <div id="..."> block from index.php, verbatim, to its close."""
    a = index_text.find('<div id="%s"' % marker)
    if a < 0: raise SystemExit('index.php: no #' + marker)
    depth, i = 0, a
    while True:
        o = index_text.find('<div', i); c = index_text.find('</div>', i)
        if c < 0: raise SystemExit('index.php: #%s never closes' % marker)
        if o != -1 and o < c: depth += 1; i = o + 4
        else:
            depth -= 1; i = c + 6
            if depth == 0: break
    block = index_text[a:i]
    if '<?' in block: raise SystemExit('index.php: PHP inside #%s - the lift needs updating' % marker)
    return block

def hook(src):
    """The ready closure becomes an IIFE with a name-by-name export hook; hideLoading
    counts its calls; the end of init applies the harness's on-demand row threshold."""
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    names = ['buildStateObject', 'getPivotDataAsArray', 'getPivotCsvForCopy', 'generateWysiwygHtml', 'togglePivotGroup',
             'rebuildGroupedView', 'removeGrouping', 'runTableSearch', 'renderReportSnippet',
             'penumbraCloneForExport']   # (2026-12-06) V-sw-mail runs it
    # setPivot(s): draws a pivot the way a report load does (pivotsortkeep's hook), on the loaded rows.
    set_pivot = ('(function (s) { currentPivotSettings = s; var rows = currentPivotSourceData;'
                 ' var cur = penumbraPivotCurrencyFlags(s.vals, s.aggColOverrides, s.agg);'
                 ' var pd = processPivotData(rows, s.rows, s.cols, s.vals, s.agg, getExtraValFields(s.aggColOverrides, s.vals), s.aggFilters);'
                 ' var res = generatePivotTable(pd, s.rows, s.cols, s.vals, s.rowLayout, s.colLayout, s.agg, s.sortOrder, null, cur, s.totalColAggs,'
                 ' s.totalRowAggs, s.colSortOrder, s.stickyColCount, buildRankConfig(s), s.totalRowAggLabels, s.aggColOverrides, s.totalRowAggBaseIdx, false);'
                 ' $("#pivot-output-container").html(res.html).show(); penumbraPivotLazyBind(); return true; })')
    h = ('\r\n;try { window.__PV = { setPivot: eval(' + json.dumps(set_pivot) + ') }; } catch (e) { window.__PV_ERR = String(e); }\r\n'
         'try { [' + ','.join('"%s"' % n for n in names) + '].forEach(function (k) { try { window.__PV[k] = eval(k); } catch (e) { (window.__PV_MISSING = window.__PV_MISSING || []).push(k); } }); } catch (e) { window.__PV_ERR2 = String(e); }\r\n')
    out = src[:i] + ';(function () {' + h + src[i + len(anchor):]
    j = out.rfind('});')
    tail = '\r\n;try { if (window.__PV_LAZY_MIN) _pivotLazyMinRows = window.__PV_LAZY_MIN; } catch (e) { window.__PV_LAZY_ERR = String(e); }\r\n'
    out = out[:j] + tail + '})();' + out[j + 3:]
    # Round 9 (2026-10-09): window.__PV_NORAF skips the redraw a snippet chart's creation asks of the next animation
    # frame (a background tab runs none). Absent on a build without the line: nothing to skip.
    raf = "        requestAnimationFrame(function () { if (chart.canvas) chart.update('none'); });\r\n"
    if out.count(raf) == 1:
        out = out.replace(raf, "        if (!window.__PV_NORAF) requestAnimationFrame(function () { if (chart.canvas) chart.update('none'); });\r\n")
    hl = '    function hideLoading() {\r\n'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '        window.__PV_HIDES = (window.__PV_HIDES || 0) + 1;\r\n')

def mutate(texts, name):
    m = MUTANTS[name]
    f = m.get('file', 'main')
    src = texts[f]
    ends = lambda x: x.replace('\r\n', '\n').replace('\n', '\r\n' if '\r\n' in src else '\n')   # (2026-12-25, faultfix) the file's own, whatever the list has
    for old, new in m['edits']:
        old, new = ends(old), ends(new)
        if src.count(old) != 1: raise SystemExit("mutant '%s': anchor found %d times in %s (needs the FEATURE build): %r" % (name, src.count(old), f, old[:90]))
        src = src.replace(old, new)
    out = dict(texts); out[f] = src
    return out

stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_pv_'))
for f in LIBS: shutil.copyfile(os.path.join(app_dir, 'js', f), os.path.join(stage, f))
os.makedirs(os.path.join(stage, 'js'), exist_ok=True)
# 2026-10-13: main.js's chart chain gained chartjs-chart-sankey-0.19.1.min.js (c3aaf0f, 10-12); a lib missing from the
# stage 404s, the chain rejects, and every chart check reads 'no chart'. Stage every Chart.js lib the app ships.
for f in sorted(set(CHART_LIBS) | {os.path.basename(p) for p in glob.glob(os.path.join(app_dir, 'js', 'chart*.min.js'))}):
    shutil.copyfile(os.path.join(app_dir, 'js', f), os.path.join(stage, 'js', f))
shutil.copyfile(os.path.join(HERE, 'driver.js'), os.path.join(stage, 'driver.js'))
harness = open(os.path.join(HERE, 'harness.html'), encoding='utf-8').read()
for mk in ('<!--PV_VIEW_OPTIONS-->', '<!--PV_JOURNAL_LIGHTBOX-->'):
    if harness.count(mk) != 1: raise SystemExit('harness: splice marker missing: ' + mk)

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = free_port(), free_port()
srv = pnbserve.start(hp, stage)
edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync',
                         '--disable-extensions', '--user-data-dir=' + os.path.join(stage, 'profile'), '--window-size=1500,900',
                         '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*',
                         # a MOUSE, whatever this machine's own input is: on 2026-10-07 headless Edge here began
                         # reporting (hover: none) / (pointer: coarse), and main.css's touch rule then draws every
                         # pivot icon at full strength (V-nested-faint red on every build)
                         '--blink-settings=primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4',
                         'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (dp, p), method=m), timeout=15).read().decode())
for _ in range(900):
    try: jget('/json/version'); break
    except Exception: time.sleep(0.2)

# A TRUSTED key press, asked for by the page (window.__wantKeys = ['Escape']).
KEYS = {' ': ('Space', 32, ' '), 'Tab': ('Tab', 9, None), 'Enter': ('Enter', 13, '\r'), 'Escape': ('Escape', 27, None)}
def press(call, key):
    code, vk, text = KEYS[key]
    down = {'type': 'keyDown', 'key': key, 'code': code, 'windowsVirtualKeyCode': vk, 'nativeVirtualKeyCode': vk}
    if text: down['text'] = text
    call('Input.dispatchKeyEvent', down)
    call('Input.dispatchKeyEvent', {'type': 'keyUp', 'key': key, 'code': code, 'windowsVirtualKeyCode': vk, 'nativeVirtualKeyCode': vk})

def run_page(scn):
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
        call('Network.setCacheDisabled', {'cacheDisabled': True})   # every build is written to the same file names
        call('Emulation.setFocusEmulationEnabled', {'enabled': True})
        pnbserve.open_page(call, 'http://127.0.0.1:%d/harness.html?id=pvfix&scn=%s%s' % (hp, scn, '&dp=1' if dragprobe else ''))
        t0 = time.time()
        while time.time() - t0 < 180:
            time.sleep(0.25)
            k = call('Runtime.evaluate', {'expression': '(window.__wantKeys && !window.__keysSent) ? JSON.stringify(window.__wantKeys) : null', 'returnByValue': True}).get('result', {}).get('value')
            if k:
                for key in json.loads(k): press(call, key)
                call('Runtime.evaluate', {'expression': 'window.__keysSent = true'})
            hv = call('Runtime.evaluate', {'expression': '(window.__wantHover && !window.__hoverSent) ? JSON.stringify(window.__wantHover) : null', 'returnByValue': True}).get('result', {}).get('value')
            if hv:   # a REAL pointer move: CSS :hover follows it (a dispatched mouseover does not)
                pt = json.loads(hv)
                call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': pt['x'], 'y': pt['y'], 'button': 'none'})
                call('Runtime.evaluate', {'expression': 'window.__hoverSent = true'})
            dg = call('Runtime.evaluate', {'expression': '(window.__wantDrag && !window.__dragSent) ? JSON.stringify(window.__wantDrag) : null', 'returnByValue': True}).get('result', {}).get('value')
            if dg:   # a REAL drag: press, eight moves with the button held, release
                g = json.loads(dg)
                call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': g['x0'], 'y': g['y0'], 'button': 'none'})
                call('Input.dispatchMouseEvent', {'type': 'mousePressed', 'x': g['x0'], 'y': g['y0'], 'button': 'left', 'buttons': 1, 'clickCount': 1})
                ns = int(g.get('steps') or 8)
                for i in range(1, ns + 1):
                    call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': g['x0'] + (g['x1'] - g['x0']) * i / float(ns), 'y': g['y0'] + (g['y1'] - g['y0']) * i / float(ns), 'button': 'left', 'buttons': 1})
                    time.sleep(0.03)
                call('Input.dispatchMouseEvent', {'type': 'mouseReleased', 'x': g['x1'], 'y': g['y1'], 'button': 'left', 'buttons': 0, 'clickCount': 1})
                call('Runtime.evaluate', {'expression': 'window.__dragSent = true'})
            v = call('Runtime.evaluate', {'expression': 'window.__PVDONE ? JSON.stringify(window.__PVRESULT) : null', 'returnByValue': True}).get('result', {}).get('value')
            if v: return json.loads(v)
        return {'fatal': 'timeout (180 s)'}
    finally:
        try: ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, t['id']), timeout=10).read()
        except Exception: pass

def run_server(manage_text, mode=''):
    p = os.path.join(stage, 'manage_journal_under_test.php')
    open(p, 'wb').write(manage_text.encode('utf-8', 'surrogateescape'))
    # -n (no php.ini) + mbstring by hand: the live server loads it (manage_journal.php uses mb_*).
    # (forward slashes: PHP will not load an extension from a backslash UNC path given with -d)
    ext = ['-d', 'extension_dir=' + os.path.join(os.path.dirname(PHP), 'ext').replace(chr(92), '/'), '-d', 'extension=mbstring']
    r = subprocess.run([PHP, '-n'] + ext + [os.path.join(HERE, 'server_check.php'), p] + ([mode] if mode else []), capture_output=True, timeout=60)
    try: return json.loads(r.stdout.decode('utf-8', 'replace'))
    except Exception: return {'fatal': 'server_check: ' + (r.stdout + r.stderr).decode('utf-8', 'replace')[:400]}

def run_build(texts, scns):
    open(os.path.join(stage, 'main_pv.js'), 'wb').write(hook(texts['main']).encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'penumbra_journal_pv.js'), 'wb').write(texts['journal'].encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'main.css'), 'wb').write(texts['css'].encode('utf-8', 'surrogateescape'))
    open(os.path.join(stage, 'penumbra_journal.css'), 'wb').write(texts['jcss'].encode('utf-8', 'surrogateescape'))
    page = harness.replace('<!--PV_VIEW_OPTIONS-->', lift(texts['index'], 'journalRowConfig')) \
                  .replace('<!--PV_JOURNAL_LIGHTBOX-->', lift(texts['index'], 'journalLightbox'))
    open(os.path.join(stage, 'harness.html'), 'w', encoding='utf-8').write(page)
    out = {}
    for s in scns:
        if s == 'static7':   # a read of main.js itself: no panel-row handling left
            import re as _re
            hits = [l.strip()[:90] for l in texts['main'].splitlines() if _re.search(r'journal-note-child|isNoteChild', l)]
            out[s] = {'asserts': [{'id': 'S-sweep-clean', 'ok': not hits, 'detail': ('%d line(s) still handle the panel row: %s' % (len(hits), ' | '.join(hits[:3]))) if hits else 'main.js has no tr.journal-note-child handling left'}]}
            continue
        out[s] = (run_server(texts['manage']) if s == 'server' else (run_server(texts['manage'], 'r3') if s == 'server3'
                  else (run_server(texts['manage'], 'r4') if s == 'server4'
                  else (run_server(texts['manage'], 'r6') if s == 'server6'
                  else (run_server(texts['manage'], 'r11') if s == 'server11'
                  else (run_server(texts['manage'], 'r12') if s == 'server12' else run_page(s)))))))
    return out

def evaluate(res, scns):
    out = []
    for s in scns:
        r = res.get(s, {})
        got = {a['id']: a for a in (r.get('asserts') or [])}
        for aid in EXPECT[s]:
            if aid in got: out.append((aid, got[aid]['ok'], got[aid]['detail']))
            else: out.append((aid, False, 'NOT RECORDED' + (' | fatal: ' + (r.get('fatal') or '')[:300] if r.get('fatal') else '')))
        for aid, a in got.items():
            if aid not in EXPECT[s]: out.append((aid, a['ok'], 'UNEXPECTED ID ' + a['detail']))
        if s not in ('server', 'server3', 'server4', 'server6', 'server11', 'server12', 'static7'):
            out.append(('E-' + s, not r.get('errors') and not r.get('hookErr') and not r.get('missing') and not r.get('fatal'),
                        'errors %s hook %s missing %s fatal %s' % (r.get('errors'), r.get('hookErr'), r.get('missing'), (r.get('fatal') or '')[:200])))
    return out

try:
    texts = {k: read_b(p) for k, p in paths.items()}
    for k in FILES: print('%-8s %s' % (k, paths[k]))
    if control: print('(CONTROL: the pre-feature build)')
    if control_wolf: print('(CONTROL-WOLF: the build before round 2)')
    if control_r3: print('(CONTROL-R3: the build before round 3)')
    if control_r4: print('(CONTROL-R4: the build before round 4)')
    if control_r5: print('(CONTROL-R5: the build before round 5)')
    if control_r6: print('(CONTROL-R6: the build before round 6)')
    if control_r7: print('(CONTROL-R7: the build before round 7)')
    if control_r8: print('(CONTROL-R8: the build before round 8)')
    if control_r9: print('(CONTROL-R9: the build before round 9)')
    if control_r10: print('(CONTROL-R10: the build before round 10)')
    if control_r11: print('(CONTROL-R11: the build before round 11)')
    if control_r12: print('(CONTROL-R12: the build before round 12)')
    if control_r13: print('(CONTROL-R13: the build before round 13)')
    if control_r14: print('(CONTROL-R14: the build before round 14)')
    if control_r15: print('(CONTROL-R15: the build before round 15)')
    if control_nh: print('(CONTROL-NH: the build before the note card head / Escape / drag / drafts)')
    pool = ROUND1_SCN if control else (ROUND1_SCN + ROUND2_SCN if control_wolf
                                       else (ROUND1_SCN + ROUND2_SCN + ROUND3_SCN if control_r3
                                             else (ROUND1_SCN + ROUND2_SCN + ROUND3_SCN + ROUND4_SCN if control_r4
                                                   else (UPTO5_SCN if control_r5 else (UPTO6_SCN if control_r6 else (UPTO7_SCN if control_r7 else (UPTO8_SCN if control_r8 else (UPTO9_SCN if control_r9 else (UPTO10_SCN if control_r10 else (UPTO11_SCN if control_r11 else (UPTO12_SCN if control_r12 else (UPTO13_SCN if control_r13 else (UPTO14_SCN if control_r14 else (UPTO12_SCN + NOTECARD_SCN if control_nh else ALL_SCN))))))))))))))
    names = [s for s in pool if not scn_arg or s in scn_arg.split(',')]
    if all_mutants or one_mutant:
        ok = bad = 0
        for m in (one_mutant.split(',') if one_mutant else list(MUTANTS)):
            mm = MUTANTS[m]
            sc = [s for s in (mm.get('scn') or names) if s in names]
            res = evaluate(run_build(mutate(texts, m), sc), sc)
            red = [a for a, p, _ in res if not p]
            must = mm.get('must')
            if must is None:
                print('  EXPLORE mutant %-16s red: %s' % (m, ' '.join(red) or '(nothing)'))
                for a, p, d in res:
                    if not p: print('        %-20s %s' % (a, d[:300]))
                bad += 1
                continue
            good = sorted(red) == sorted(must)
            ok += good; bad += (not good)
            print('  %s  mutant %-16s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', m, ' '.join(must) or '(nothing)', ' '.join(red)))
            if verbose or not good:
                for a, p, d in res:
                    if not p: print('        %-20s %s' % (a, d[:300]))
        print('SUMMARY mutants ok=%d bad=%d' % (ok, bad))
        print('RESULT: GREEN' if bad == 0 and ok > 0 else 'RESULT: RED')
    else:
        res = evaluate(run_build(texts, names), names)
        p = f = 0; failed = []
        for a, passed, d in res:
            print('  %s  %-20s %s' % ('PASS' if passed else 'FAIL', a, d[:420]))
            if passed: p += 1
            else: f += 1; failed.append(a)
        print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
        if control or control_wolf or control_r3 or control_r4 or control_r5 or control_r6 or control_r7 or control_r8 or control_r9 or control_r10 or control_r11 or control_r12 or control_r13 or control_r14 or control_r15 or control_nh:
            reds = CONTROL_RED if control else (CONTROL_RED_WOLF if control_wolf else (CONTROL_RED_R3 if control_r3
                   else (CONTROL_RED_R4 if control_r4 else (CONTROL_RED_R5 if control_r5
                   else (CONTROL_RED_R6 if control_r6 else (CONTROL_RED_R7 if control_r7 else (CONTROL_RED_R8 if control_r8 else (CONTROL_RED_R9 if control_r9 else (CONTROL_RED_R10 if control_r10 else (CONTROL_RED_R11 if control_r11 else (CONTROL_RED_R12 if control_r12 else (CONTROL_RED_R13 if control_r13 else (CONTROL_RED_R14 if control_r14 else (CONTROL_RED_R15 if control_r15 else CONTROL_RED_NH))))))))))))))
            if reds is None:
                print('CONTROL: not frozen yet - red set: %s' % ' '.join(failed))
                print('RESULT: RED')
            else:
                want = [a for a in reds if any(a in EXPECT[s] or a == 'E-' + s for s in names)]
                same = sorted(failed) == sorted(want)
                print('CONTROL: %s (expected red: %s)' % ('as expected' if same else 'NOT as expected', ' '.join(want)))
                print('RESULT: GREEN' if same else 'RESULT: RED')
        else:
            print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
finally:
    pnbserve.end(stage, srv, keep=keep)
