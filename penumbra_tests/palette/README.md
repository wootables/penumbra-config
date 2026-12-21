# palette - the command palette (Ctrl+K), 2026-10-20

What it tests: `js/penumbra_palette_boot.js` (the always-loaded stub), `js/penumbra_palette.js` +
`css/penumbra_palette.css` (the module), index.php's stub tag behind `js/penumbra_palette.off`,
main.js's "?" sheet Ctrl+K row and its Clear all custom preferences hook, `penumbra_colmenu.js`
`colMenu.items(th, cell)`, the help topic `commandPaletteHelpLightbox` + tip `us-tip-palette`.

    $env:PYTHONIOENCODING='utf-8'
    py -3 \\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\palette\run.py [--stage DIR] [--control] [--mutants | --mutant NAME] [--scn S]

Headless Edge over CDP (one headless-Edge suite at a time), on the colmenu harness (the REAL
main.js, the saveconf fixture: shown V_ID V_NAME V_AMOUNT V_DATE V_LINK V_STATUS, hidden H_*)
plus the stub tag, `#saveQuery` / `#toggleAiPanel` and a five-topic Help Center TOC; the driver
stubs `window.openHelpCenter` (the Ask page's form appears as its lazy load would make it) and
puts the page in the flat view (the harness boots with the fixture's pivot container shown and
the flat table hidden under `body.penumbra-fs-autoload-pending`; the colmenu suite never minds).

Scenarios: `pcold` the first Ctrl+K on a page that never prefetched (requestIdleCallback is a
no-op there): the box at once, keys typed meanwhile kept, the hand-over; `pfail` the module file
missing: a plain line, Esc closes, nothing hangs; `pmain` the "?" sheet row, the empty state,
fuzzy ranking + marks, greyed-with-a-reason vs hidden, the sections (columns, reports from
localStorage pnb_recent_reports, help), a question -> Ask first + submitted, the focus trap (Tab,
Shift+Tab, a focus elsewhere), the arrows skipping greyed rows, Esc restoring the focus, recents
stored / shown / cleared by #spClearStorage, the header-menu coverage (every act has an entry or a
recorded exemption) and the registry (every entry's control or function exists, or the harness
lacks the control); `ppick` "Which column?" (table order, the freeze on the first five only, a
frozen column marked, Unfreeze under Or), freeze / unfreeze / sort / hide run for real, a column's
own list (Show all columns runs), Backspace back, a theme through the Settings panel's select;
`pview` the authoring gate (a viewer: no Save / Version history / admin controls; "save" in full =
greyed with the reason; an editor sees them); `prow` row-level items only while a cell is
selected, Filter to "value" runs.

Static: `S-indexLoads`, `S-sheetRow`, `S-clearHook`, `S-menuItems`, `S-help` (topic, manifest x2,
tip defined and consumed), `S-registry` (every id / function the registry names exists in
index.php / main.js / the modules), `S-stubSmall`, `S-noEmdash`.

`--control` = live without the palette (EMPTY stub / module / css): every NEW check red, the
guards (what live gets right because the palette is absent) green. Mutants in run.py: b-noavail
(availability never read), b-tabout (Tab leaves the box), b-hang (a failed load hangs), b-nogate
(the authoring gate removed), b-nofreeze (the picker offers what the menu refuses), b-norecent,
b-nobuffer (keys typed before the module arrive are dropped), b-escfocus, b-noquestion, b-askdrop,
b-norow, j-noitems (the menu exports nothing), m-nosheet, m-noclear.

Kit: `stage_20261020\` (patch_palette.py re-applies the shared-file hunks to fresh live copies and
copies the new files from new\; deploy_palette.ps1 -DryRun; orig2.sha256 = the live files the
deploy was cut from; commit_msg.txt). Rollback: an empty `js\penumbra_palette.off`, or
`git show <rev>:<path>` per changed file by the same swap.

Round 4 (2026-10-20): 4a the icons RENDER as the toolbar's (L-pmain-iconsRendered in three themes + pshot: a screenshot crop's ink via PIL; mutant i-nostyle); 4b the combinations (scenario pcombo; the harness loads penumbra_presets.js and gives the Group dialog its preset chip slot; mutants c-applies, c-nopre, c-pivotcol, c-rows, c-preset, c-nocap). deploy_set.ps1 -From <dir> deploys a tested module/stylesheet set; deploy_r4b.ps1 cuts README at run time.

2026-10-21 (the searchrank follow-up): `psrank` - the Reports section keeps the server's relevance order. The driver
points the box's quicksearch call at `quicksearch_epa.json` (run.py QS_EPA_FIXTURE = live's answer for "EPA"):
serverOrder, idOverMidword (fi-epa / fi-epa-c over the mid-word "Department" titles), mergeOrder (a recent row the
server listed takes its place and is ranked from the server's copy; one it did not list, by tier), viewerTiers (no
server list), accentWord (no word start right after an accented letter, as Oracle's [:alnum:]), tagLocalFirst
(tag:NAME as before; a guard). Mutants q-scoreonly (live's sort), q-noplace, q-notier, q-wordstart, q-tagtier,
q-localtier, q-asciiword.

2026-10-22 (jarvispal, "Ask Jarvis from the palette"): the two ask rows together. When Ask Jarvis takes the Top match slot
(a question or code-like text from the console's audience on a report they may edit, the panel on the page), the free
Ask help row sits right under it instead of at the bottom; the Jarvis sub-line names the paid assistant (help, SQL,
custom code and data), the Ask help sub-line says it answers from the help text only; a viewer or a page without the
panel keeps Ask help first. pjar + askSecond, askSecondCode, subPaid, subHelpOnly, viewerAskFirst (a guard: live already
puts a viewer's Ask help first), noPanelAskFirst (a guard; the toggle's id renamed and penumbraAi cleared for one open);
static S-askRows (the module's lines, the header comment, the topic's writers' rule and no-panel rule). Mutants j-asklast
(Ask help left at the bottom), j-subpaid, j-subhelp (the old sub-lines back), t-askpara (the topic's no-panel sentence dropped:
S-askRows alone, static only); j-viewer's must list gained viewerAskFirst.
The help topic's Ask Jarvis cell is 68 words (L16's cell budget is 70; the first cut was 73 and red). Kit:
patch_jarvis.py (the app edits, re-appliable to a fresh copy of live), patch_suite.py (these suite edits),
deploy_jarvispal.ps1 (hash-guarded, MoveFileEx, then prebuild_caches.php) in the session's scratchpad `jarvis\`, copied with
the stage, orig, logs and DEPLOY.md to `stage_20261020\jarvispal\`. Stage: 520/520, control on live ddc0476 exactly the five new
checks red, 11 targeted mutants kill as declared; helpv2 on a full stage tree with -Mutants GREEN (28/28).

2026-10-22 (colmenu round 33, the palette half: the header menu's Column widths list and Fit to page went live in ebaabab while the
palette still knew the old menu): `pwidth`. This harness lifts `#results-wrapper` apart from the flat table and hides the table, and
the width module fits a flat table only inside it, so pmain's coverage never sees a width act; the scenario puts the table back in
its wrapper first. noDeadColRows (every column row's act is offered on some column: live's "Reset this column..." still pointed at
the dropped `reset`), widthCoverage (every act, fit / fitAll / fitPage / resetWidth included, an entry or an exemption), fitPageRow +
fitPageRuns (Fit columns to the page: a share for every shown column, no sideways scroll, the module's toast), resetWidthPick +
resetWidthRuns (Reset this column's width...: `#` greyed with the menu's reason, then one column's share gone). ppick colItems wants
"Clear all personal customizations..." where it wanted the Reset list's "This column"; psweep colReset runs the width reset or shows
the menu's reason (this scenario's widths are not fit-able). Static S-widthRows. Mutants w-nofitpage, w-fitall, w-deadreset,
w-noexempt. NEW = jarvispal's set | NEW_W33 while both rounds are undeployed (drop NEW_W33 once the palette half is live). Kit: the
session scratchpad's pal33/ (patch_pal33.py, orig/ + orig.sha256, deploy_pal33.ps1), copied to stage_20261020/pal33/.

2026-10-23 (jarbusy, the user: "when the command palette is asking Jarvis/AI there should be a visible loading animation that grabs the
users attention"): while the box asks Jarvis, the plain muted "Thinking..." line (a live region of its own) is a busy card where the
answer will land: a bar sliding along its top edge, three dots bouncing beside "Jarvis is thinking", lines shimmering in the answer's
place, "Esc cancels"; all CSS (the card goes with its render: the answer or the error replaces it, Esc / the backdrop / any close removes
the box); said once through the footer's status span (the box's one live region), the answer's place aria-busy; under reduced motion a
full hatched bar, solid dots, plain lines. The error line's colour was `var(--danger, #b00020)` (a token no theme defines: about 2:1 on
the dark themes): now `--accent-danger`. Scenarios `pjbusy` (run on a 1280x600 window: a long pasted question pushes the card under
the fold) busyShown, busyInView, busyMoves, busySaidOnce (two keys typed while it waits write nothing to the status span), busyMarked,
busyEndsOnAnswer, busyEndsOnError, errorReadable, busyEndsOnCancel, busyEndsOnClose (the Esc chip: the request lives on), busyThemes
(every theme of the registry: words 4.5:1 on the card, the moving marks 3:1), busyNoFade; `pjbusyrm` (prefers-reduced-motion emulated)
rmStill, rmObvious, rmThemes; `pjbusyhc` (forced colours emulated, as Windows High Contrast: author fills drop, so the dots and the
bar take Highlight, main.css's forced-colors rule) hcMarks; `pshotjb` the photograph (PNB_JBTHEME=theme-x, PNB_JBRM=1, PNB_JBHC=1;
PNB_SHOTJB names the file). Edge reads Windows' "Animation effects" (off = prefers-reduced-motion: reduce; it is off on this
workstation): run_page sets the preference for these scenarios either way, so the motion checks never depend on the machine. The contrast
checks read the registry through `theme_reg.php` (theme_reg.json beside the harness: the ids, isDark and the variable blocks
index.php emits for the twelve registry themes). Static S-jarBusy. Mutants jb-plainline, jb-still, jb-norm, jb-rmnobar, jb-twolive,
jb-nosay, jb-resay, jb-nobusyattr, jb-stays, jb-errstays, jb-noview, jb-faded, jb-faintdots, jb-hintfade, jb-oldred, jb-nohc. NEW = the union
with the other undeployed rounds' sets (NEW_JB). Kit: `stage_20261020\jarbusy\` (patch_jarbusy.py re-applies the app edits to a fresh
copy of live and commutes with jarvispal's patch_jarvis.py; patch_suite_jarbusy.py these suite edits; deploy_jarbusy.ps1; DEPLOY.md).
LIVE since d6da5bc (2026-10-23 15:08, on the user's OK: the still reduced-motion form as specified); NEW_JB retired from NEW the same day.

2026-10-23 (jaredge, three edges of the Ask Jarvis waiting state found during jarbusy): the Esc chip (the button labelled Esc) only
closed the box, so the question ran on and its answer landed in the panel later although the card says "Esc cancels": it cancels as
the Esc key and the backdrop do. Backspace on the emptied input went back to the list with the question still running, and a new Ask
Jarvis then ran a second request beside it (overwriting the one Esc would cancel; the first one's answer could later replace the
second's in the box): Backspace back from the Jarvis view drops a waiting question (from another mode it leaves one left running by
Ctrl+K alone), and one question at a time: asked again while one is on its way, the box shows that one waiting, the status says
"Jarvis is still answering your last question. Esc cancels it.", nothing is sent beside it. The Jarvis view left the input's
aria-activedescendant naming an option the list swap removed: cleared. pjip checks noStaleActive, escChipCancels, backCancels,
backKeepsOther (guard), oneAtATime, stillSaid, stillLands, syncFailAsksAgain (guard: a failure the stand-in hands back inside the
call, `window.__jipSyncFail`, settles the ask); pjbusy's busyEndsOnClose closes with Ctrl+K now. Static S-jarEdge. Mutants
je-chipkeeps, je-backkeeps, je-backany, je-twoasks, je-nostill, je-settled, je-qkept, je-staleactive; n-escspan matches the start of
the chip's line. NEW = the union with the undeployed rounds' sets (NEW_JE). Kit: `stage_20261020\jaredge\` (patch_jaredge.py,
patch_suite_jaredge.py, deploy_jaredge.ps1, DEPLOY.md).
LIVE since 9120044 (2026-10-23 20:22, on the user's OK: the Esc chip cancels like the key); NEW_JE retired from NEW the same day.

**fbucket 2 (2026-11-06; the user: "supporting it in the dropdown menu of the search bar similar to the dropdown menus of
charting").** A column with buckets (the Visual Filter Builder's second dropdown: date periods, number ranges, the values of
a list) has the combination *Filter COLUMN by...* (`combo:filterby:COL`, pick `fbucket`): it lists the column's buckets in
place (mode `fbucket`, *Which bucket?*, the chip *Filter COLUMN by*), and a pick runs
`_penumbraSearchBuilder.openBucketRow(col, sx)` (the builder on the box's conditions plus a row for the bucket, its values
listed: the fbucket suite's O1..O4). "filter X by ..." selects the row (topMatch) and carries the words after "by" into the
list. A typed bucket condition (`V_DATE:fy = FY26`) is read through `splitColumnToken` as a condition on the shown column.
Scenario `pfbucket`: fbRow fbTop fbList fbRuns fbNarrow fbNum fbText fbHand fbHandRuns fbSlow fbWarm (fbText, no row on a column
with no buckets - V_STATUS; this fixture's V_NAME, two words a cell, is a list split by a space for the Group dialog too,
so it has its row - is green on live). fbSlow / fbWarm: with a reading of 150 ms a column (getBucketVariants stubbed), the keystroke right after the box opens
takes under 0.5 s (a render waits for buckets at most 120 ms); after a wait with nothing typed (an empty box renders no
combinations, and the report search re-renders only once text is typed) one keystroke is instant and has the row: the
reading went on in idle moments from the open. Mutants fb-norow
fb-nomode fb-noby fb-notop fb-nohand fb-noopen fb-budget fb-warm. NEW_PFB = its checks less fbText.
Sweep (2026-11-06): fbKw - "v_date fy" and "v_date dow" find the row (two words: each must be in the label or the keywords, so
the bucket ids fy fyq yq ym dow monthnum binlog dsemi dpipe dcomma are the row's keywords; "filter v_date by fy" is a question,
found by its long words alone). A chip's lookup reads buckets only for Filter COLUMN by... (c-unknown re-anchored). Mutant fb-kw.

**wcag 2.1.1 + 4.1.3 (2026-11-06, the November WCAG rescan's Serious [2.1.1]).** Once Jarvis had answered in the box, the keyboard
could not reach the answer: every Tab inside the box stepped list sections (the Jarvis view has none), Enter ran no row, and the
focus trap sent stray focus back to the input. In the Jarvis view Tab / Shift+Tab now walk the box's tab stops in DOM order (the
input, the answer, its links and chips, Continue, Copy; the Esc chip and the help mark stay out at tabindex -1) and wrap inside
the box; on the answer or a button its own keys work (Enter, Space, arrows), page hotkeys still stand down; a re-render keeps the
keyboard's place. The arrival is said once through the status span: "Jarvis answered. Press Tab to read it." (was "answered").
Every other mode is as before (Tab steps sections). Scenario `pjtab`: tabAnswer tabChip tabContinue tabCopy tabWraps shiftTabWraps
focusStaysIn (guard) enterOnButton refocusKept saidAnswered otherModesStep (guard). pjbusy's busyEndsOnAnswer reads /answered/;
jb-nosay re-aimed at the JARVIS_DONE line. Mutants wt-tab wt-keys wt-refocus wt-say. NEW_WT = the pjtab checks less the guards.

**wcag sweep (2026-11-06).** In the Jarvis view the answer and its buttons sat in the listbox "Matches" with the combobox
expanded and the footer saying "Tab next section". listRole(on): the body a region "Jarvis answer", aria-expanded false, the hint
"Tab next control" (renderJarvis, every state); draw() (every list mode: root, pick, col, theme, fbucket) puts the listbox back.
pjtab checks roleRegion, roleBack (guard: live never left the listbox). Mutants ws-region ws-back.

**wcag mod (2026-11-07, the November rescan's Moderate M6 M7 M8).** status(t, sr): sr = words for a screen reader only, a
`.pnb-pal-sr` span (1px, clipped) inside the same live region after the shown words; the footer shows exactly what it did.
The main list says "No matches" when its note is drawn; the Which column?, column-actions, Filter COLUMN by... and theme lists
say countSay(rows, q): "N options" untyped, "N matches" typed, "No matches". A Jarvis answer adds "It begins: <first sentence>"
(150 characters at most, "..." when cut) after "Jarvis answered. Press Tab to read it.", said once (the said-once compare
names the lead; S-jarBusy and jb-resay re-aimed; pjtab's saidAnswered reads the shown words). At 480px and less the Esc chip
stays, drawn as an X (28px square, same chip style, same name "Close quick actions"). Scenarios `pwcagm` (noMatchSaid srHidden
matchCountKept(guard) pickCount pickNone colCount bucketCount themeCount escDesktopSame(guard) leadSaid leadCapped) and
`pnarrow` (the runner sets a 400px window: sheetFull(guard) escNarrowShown escNarrowCloses). Mutants wm-none wm-pick wm-col
wm-bucket wm-theme wm-lead wm-uncap wm-drawn wm-noesc wm-noglyph wm-wide (the guard escDesktopSame). NEW_WM = those less the guards.

(2026-11-26) `S-entryPoints` was red on live from 2026-11-23: the API token panel's five buttons (apiTokenCreate, apiTokenCopy,
apiTokenDismiss, apiAddrApply, saveApiTokenManage; apifix / apitok / apiremote) had no row and no reason. They are steps inside
the Copy dialog's API option and the Save dialog's Security & Access card (one panel, two homes), so ENTRY_SKIP_RULES names them one
by one: a NEW button of the panel still needs a row or a reason. Proven without a browser (the rules lifted from run.py): red with
the old rules, green now, red again for an added apiTokenRevokeAll, apiTokenCreateX or zzEntryProbe button.

**mackeys (2026-12-06).** The key's name is js/penumbra_keys.js's now (the stub's keyLabel / relabel went): the three pages load it
(stage: `penumbra_keys.js` and `js/penumbra_keys.js`), setPlatform turns the Quick actions controls' titles as the page's own load
does, and labelMac reads Cmd+K in a title and the symbol in the "?" sheet. The whole page on a Mac is the `mackeys` suite's.

(2026-12-19, snipskip) `S-entryPoints` was red on live from 2026-12-18 on the editor strip over the SQL Editor and Custom Code
boxes (snipUndoBtn, snipRedoBtn, snipCommentBtn, snipFoldBtn, snipFindBtn; snipbar b082139 .. snipbar4 4f62a1b) and its find row
(snipFindPrev, snipFindNext, snipFindCase, snipReplOne, snipReplAll, snipFindClose), and from 2026-12-19 on the journal Files tab's
Download (.zip) (jfZipBtn; jfpanel 8b8248b): no row and no reason. The user's pick: a reason for all 12, no Quick actions row (Find
and replace stays the strip's Find button and Ctrl+F in a box). ENTRY_SKIP_RULES names them one by one in three rules, so a NEW
button of the strip, its find row or the Files tab still needs a row or a reason. Proven without a browser (the rules lifted from
run.py): red on the 12 with the old rules, none of them now, red again for an added snipFindAllBtn, snipUndoBtnX, jfZipAllBtn or
zzEntryProbe button. (emailBuildList, the 13th red id, has its row since buildrow f43c280, the same evening.)
