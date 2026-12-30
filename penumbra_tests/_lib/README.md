# penumbra_tests\_lib — shared helpers for suites

## pnblift: lift app code by name (2026-11-29)

Suites copy functions out of the app (main.js, the PHP endpoints) to test them in a harness. About 100 suites
did that with ~150 hand-written lifters that matched exact text: the first line at a fixed indent
(`"\nfunction name("`, `'    function escapeHtml(text) {'`), and often a fixed last line or line ending. Those
break when the app re-indents a function, wraps it in an `if (!function_exists(...))` guard, rewrites its last
line or changes CRLF/LF, though nothing a reader sees changed. Recent cases: `escapeHtml` became a string
function in e42ff7e (subtip, auditortab, recipalerts, dashsub went red); `penumbraAuthListIsPublic` is
defined indented (togglefix srvp, 27 reds); CSS mutant anchors written CRLF after main.css went LF (e65935d).

pnblift finds a definition by **name**, at any indent, with either line ending, and ends it at the **matching
closing brace** (strings, comments, template literals, regex literals and heredocs skipped). It returns the
file's own bytes. If it can't find exactly one definition it fails loudly instead of lifting the wrong thing.

| Language   | Load                                                                                     | Lift                                   | Mutant replace                          |
|------------|------------------------------------------------------------------------------------------|----------------------------------------|-----------------------------------------|
| Python     | `sys.path.insert(0, r'\\oitras\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnblift` | `pnblift.lift_file(path, 'name')`       | `pnblift.replace_once(text, old, new)`  |
| PowerShell | `. ([scriptblock]::Create((Get-Content -Raw '<_lib>\pnblift.ps1')))`                     | `Get-PnbLift -File $f -Name name`      | `Invoke-PnbReplaceOnce -Text -Old -New` |
| PHP        | `require_once '<_lib>/pnblift.php';`                                                     | `pnb_lift($f, 'name')`, `pnb_define()` | `pnb_replace_once($t, $old, $new)`      |
| CLI        | `py -3 -I pnblift.py FILE NAME [NAME ...] [--json]`                                      |                                        |                                         |

Pick one of several definitions with `within` (lift inside another function), `after` (first definition
after a text that occurs once) or `nth`. `kind='var'` lifts `var/let/const NAME = ...;` (JS) or
`$NAME = ...;` / `const NAME = ...;` (PHP). `max` refuses a lift longer than N chars. `eol` converts.

Lift several names in one call from PowerShell/PHP (each call starts Python and reads the file: ~3 s for main.js).

### Migration rule: lazily

Suites are NOT converted in bulk. When a suite goes red because a lift or a mutant anchor broke on formatting,
the repair switches that suite's lift (or mutant apply) to pnblift, then re-proves it: plain run green on live,
control red as before, mutants bite with their exact counts, and the pre-change build still lifts. New suites
use pnblift from the start. Record the migrated suites in the list below.

What pnblift does NOT fix: checks that match exact wording, counts or one-line code shapes inside a function
(those break on purpose-made app changes and are repaired by meaning, as before), and HTML/div lifts.

PHP pages: JS in a page's inline HTML (`<script>`) or a heredoc is lexed as JS; a heredoc that opens with
`<?php` (generate_stub.php's stub) is lexed as PHP. JS built up inside PHP quoted strings
(penumbra_render_charts.php) can't be lifted; the error says so.

**Lift exactly what you use.** A by-name lift ends on the function's own brace. Hand lifts sometimes
overshot into the next function and a suite quietly relied on it: recipalerts' address-rule lift ended on
a line that was really in `penumbraLooksLikeEmail`, which `penumbraSchedulerRecipientOk` calls. When a
migrated suite throws "X is not defined", lift X by name too.

### Verified 2026-11-29 (selftest\ in this folder)

On live (2026-11-29) and on 4be7f14 (2026-11-19, before e42ff7e), every named definition in the app:
- PHP: 2,117 live / 1,816 old functions, byte-for-byte the same as PHP's own tokenizer (`token_get_all`),
  none missing, none extra.
- JS: 7,448 live / 6,902 old lifts from js/*.js and the PHP pages' scripts, all parse in a browser
  (`new Function`; object-literal and class members wrapped). No failures.
- Errors left: only names that appear only in comments/strings, and JS inside PHP strings (by design).
- Live main.js `escapeHtml` = 929 chars (+4 indent = the 933 the hand lifts took); the pre-e42ff7e DOM
  version = 428 (+4 = 432). `penumbraAuthListIsPublic` (indented in a guard) found.
- Wrappers: PowerShell (under `$ErrorActionPreference='Stop'`) and PHP (`php -n`) lift, define, refuse
  missing names and over-long lifts, and replace LF/CRLF anchors.

Re-run: `selftest\bulk.py [APP_DIR] [TAG]` (about 30 min for main.js), then `selftest\mkparse.py TAG` and
open `parse\TAG.html` from a local server (`php -S`); `window.RESULT.bad` must be 0.

### Suites migrated

| Suite | Date | What moved | Proof |
|-------|------|------------|-------|
| recipalerts | 2026-11-29 | escapeHtml, penumbraSchedulerRecipientOk + penumbraLooksLikeEmail by name (alerts block, label still anchored) | live 19/0, control 1, 4be7f14 19/0, mutants 4/4 |
| mobile | 2026-12-25 | the mutants' replace, and --control's question whether live has the pass (the anchors are CRLF, main.css is LF since e65935d) | live green, control 23, mutants 24/24, the same on a build with CRLF files |
| wcagcss | 2026-12-25 | the mutants' replace (m11, m11ink) | live 161/0, mutants 7/7, the same on a build with CRLF files |

## faults: do the planted faults still turn their checks red? (2026-12-29)

Most suites judge their planted faults themselves (`run.py --mutants`). 45 only play one at a time and print PASS and FAIL lines (`run.ps1 -Mutant NAME`):
`faults\run_faults.py SUITE` judges those, on live or with `--app <build>`. `faults\README.md` says how; its own check is `selftest\faults_check.py`.

## pnbserve: the web server of a test page (2026-12-23)

Suites started their page's server with `python -m http.server`. It keeps 5 waiting connections
(`socketserver.TCPServer.request_queue_size`), and Windows refuses the rest. When several browsers started together, a page lost some
of its 40 files and never booted: the suite waited 150 to 300 seconds, or printed nothing at all. Use this instead:

```
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve
srv = pnbserve.start(hp, stage)                                      # a Popen: srv.kill() ends it
pnbserve.open_page(call, 'http://127.0.0.1:%d/harness.html' % hp)    # in place of call('Page.navigate', {'url': ...})
pnbserve.end(stage, srv)                                             # in the suite's `finally`, in place of edge.kill(): see the next section
```

- `start(port, folder)` has room for 256 waiting connections (Windows gives 200). It comes back when the port is open. If there is no
  server, it stops the suite and says why.
- `open_page(call, url)` opens the page. If the page's own scripts or style sheets never came, it says so and opens the page once more; the
  second time it stops with an error. A file that is missing on purpose (404) does not count. `call(method, params)` is the suite's own
  DevTools call and gives back the result.
- A suite with a server class of its own puts `socketserver.TCPServer.request_queue_size = 256` in front of it, and the server must be a
  threaded one (`http.server.ThreadingHTTPServer`): a browser opens connections in advance and leaves them silent, and a plain `TCPServer`
  then answers nobody else.
- The browser's DevTools port comes from the system too (bind to port 0 and read it), never from the process id: two suites started together
  can get the same number, and the second one then drives the first one's page. To count up from a fixed number or to draw one is the same fault
  (run.py of calfilter and searchbox, cdp.py of auditortab, chgfoot, ownerview, searchbar and voptions did, until the evening of 2026-12-23).
- A private copy of a suite whose paths are rewritten needs `_lib` in the copy too (`wholebuild\copy_suites.py` takes it along).
- Its own check: `selftest\serve_check.py` (plain, `--control` = python's server, `--mutants`).

### Where it is used

Every current file that started `-m http.server` was moved to it on 2026-12-23: 118 files, 101 of them with `open_page` too. The old file is
beside each new one as `*.bak-20261223-srvqueue`.

- **`start` only, no `open_page`:** the tools that time a page's load (bigperf\prof\bprof.py, cfperf\kit\hperf2.py, find\prof\prof.py,
  hlperf\hperf.py, hlperf\hperf2.py, hiddencols\bench.py, lazyrows\bench_lr.py), and files that drive the page in another way (run.py of bulkset,
  calfilter, colvals and searchbox; cellsel\firefox.py, cellsel\real_input.py, find\themes\run_themes.py, homefast\page.py, palmiss\run_js.py,
  rowhover\rig.py).
- **A server class of its own, now with room for 256:** links\run.py, dzadmin\run.py, bigtab\rig.py, databars\rig.py, heatprint\rig.py,
  dzdialogs\cdp.py. (The fault was found in readerai\run.py, which uses `start` too now.) dzadmin had a server with a single thread; it is
  threaded now. dzadmin and dzdialogs\cdp.py (used by dzdialogs, repopanel, reposplit) took their DevTools port from the process id, now from
  the system.
- **One page with a fixed wait:** cdash\harness.html gave five framed reports 0.4 s, but the dashboard starts them two at a time, so on a busy
  PC the last three had no address yet: five or six reds and no lost file. It waits for the address itself now. (A server that takes 1.5 s
  for each framed report shows it on a quiet PC: the old page six reds, the new one none.)
- **Still `-m http.server`, left as they are:** the backups (`*.bak*`) and 36 suite copies in kit folders of October 2026 (`stage_2026...`,
  `fit39_20261022`, `cmppiv_`, `cmppiv2_`, `snapback_` and `snapgrp_20261024`, `fsexit\work_fsfit`, `filterword\suites`, `filterword\suites_bak`).
  They are history and nothing starts them.

### Measured 2026-12-23

- 60 requests at once while the server is held up for 3 seconds: python's answered 4 or 5 and the rest were refused, this one answered all 60.
- 40 requests at once on a server that has just started: python's needed 15 seconds (it reads the table of file types from the registry again
  for each of them), this one less than one.
- `dict` from both copies at the same moment: python's server 366 s and red, this one 77 s and 207 of 207.
- Six suites on python's server, looked at while the CPU was full: every one sat on a page without some of its files (1 to 20 of 40).
- Four rounds of ten different suites from this folder (40 in all), each round started within half a second and beside other sessions' work:
  ten full results every time, no lost file, 47 to 117 seconds a round. Only cdash needed more than the server for that, see above.
- cdash's ten on a very busy PC and at low priority: the old suites gave 8 and 3 full results of ten, the changed ones 9 and 9 (dzadmin's
  single thread and cdash's page were still missing).
- How many at once is now a matter of memory: a big suite (cards, colmenu) takes 2 to 3 GB. Ten long suites beside other work used up all 32 GB,
  and waits of 3 seconds inside a driver ran out. Four is a good number, on a quiet PC too (`wholebuild\README.md`). Do not lower their priority: with
  the CPU full, ten suites at low priority got 0.2 of 20 cores together.
- A suite's browser outlived the suite by 1 to 4 minutes, with 0.4 to 1.2 GB, and left its `pnb_*` folder in the Temp folder (8 of 8 looked at).
  That is over, see the next section.

## pnbserve.end: the browser goes when its suite ends (2026-12-23)

`edge.kill()` ended one process of about 15, and on a busy PC not even that one. The rest stayed for 1 to 4 minutes with 0.4 to 1.2 GB. They
also held files, so the suite's `pnb_*` folder stayed in the Temp folder for good (1,226 folders on 2026-12-23, 797 of them a day old at most).
Use this instead:

```
stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_xy_'))           # the browser's profile is in it: '--user-data-dir=' + os.path.join(stage, 'p')
srv = pnbserve.start(hp, stage)                                      # (not needed by a suite that only opens files)
try: ...
finally: pnbserve.end(stage, srv, keep=keep)                         # browser, server and folder are gone when this comes back
```

- `end(folder, *procs, keep=False)` ends every Edge or Chrome process whose profile is this folder or lies in it, and procs (the Popen of the
  server). It waits until all of them are gone and deletes the folder; with `keep` it leaves the folder and says where it is. It prints
  something else only if a process is still there after 60 seconds or the folder cannot be deleted.
- It reaches no other browser. The folder must be below the Temp folder, in one whose name begins with `pnb`; anything else is an error, so the
  prefix of `mkdtemp` matters. A browser is known by its own `--user-data-dir`, compared as a whole path.
- `watch(folder)` puts a guard behind the suite, a small Python process. If the suite is gone without its `end()`, the guard does the same work:
  after an error before the `finally`, a time limit, a closed window. It is nobody's child, because `timeout` in Git Bash and `taskkill /T` end
  all children of a suite too. Everything is gone a few seconds later.
  A guard costs 0.05 seconds of CPU every two seconds, 0.2 while it helps a `--dump-dom` browser, and 7 MB.
- **A suite that is no Python program** says `py -3 -I pnbserve.py for FOLDER PID` once its folder is there, with its own pid. The same guard then
  waits for that process. It ends as soon as the folder is gone, so a run.ps1 may make a new folder for each mutant:

```
if (-not $Keep) { & py -3 -I '\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib\pnbserve.py' for $run $PID }
```

  The folder must be there before this line runs, and the browser's profile must lie in it (`"--user-data-dir=$run\profile"`; a browser without a
  profile of its own cannot be found). The script still deletes the folder at its own end: the guard is for every other end. It takes 0.5 to
  1.4 seconds to start, so a script with many pages puts all their profiles below one folder (charts, dashsearch, presets).
  It waits for the PowerShell process. In an open window that is the window: after Ctrl+C there, browser and folder go when the window closes.

- The guard also helps a browser that nobody drives, one that writes its page with `--dump-dom` and closes by itself. Edge gives its page
  processes the lowest priority class. With the CPU full they never got their turn, and such a call comes back only when the last of them is
  gone. Five at a time took 59 to 135 seconds, with normal priority 12 to 19. Now and then the main process alone stays
  for minutes when all others have gone (2 of 15 calls ran into their limit of 120 seconds). After four looks the guard ends it: what it had
  to say is written by then. A browser with a DevTools port gets no other priority, because there it made no difference.
- `start(port, folder, mine)`: name the suite's own folder (the one with the profile) as `mine` if the served folder is another one. A
  served folder that is older than the suite, or not a `pnb` folder in Temp, is not the suite's own and stays.
- Why the browsers stayed and why those calls hung: not because Edge restarts itself, as this file said before (one that does, after an update,
  is found all the same: by its profile). A process is only gone once each of its threads has run one last time, and some of Edge's threads
  have the lowest priority there is. With the CPU full they never got a turn.
  `end()` gives every thread the highest priority first. (A higher priority class for the process is not enough: an idle thread stays below
  every other program.)
- Its own check: `selftest\end_check.py` (plain, `--control` = `edge.kill()` and no guard, `--mutants`), one minute; the mutants need eight.

### Where it is used

Every current file that starts Edge from Python (186 files), and the run.ps1 of auditortab, chgfoot, colwidths, flatfreeze, ownerview, sbkeys,
searchbar, singlekeytips, switchmotion, tiphost and voptions. The old file is beside each new one as `*.bak-20261223-edgeend`.

Since 2026-12-25 the other PowerShell suites too: all 65 scripts that start Edge, nearly all for a page with `--dump-dom` (in renderworker and
vischarts a copy of the app's worker starts it), and the run.ps1 of dashhelplinks and helpanchor, which start such scripts. The old file is
beside each new one as `*.bak-20261225-psguard`.

- calcsweep\runpage.py, calcfix\cons\runp.py, cellsel\real_input.py and jrowfeat\shot.py serve a folder that is not theirs: they name their own as
  `mine`. buildlist gets the helper through noticemail\page.py, tgltest and caltestrun through calfilter, repopanel and reposplit through
  dzdialogs\cdp.py.
- `cellsel\run.py` has a `--keep` now: real_input.py and firefox.py beside it use the stage that it leaves.
- **No browser has its profile on the share any more.** 16 suites kept it in their own folder there (auditfixes, celltoggle, chartagg, chartdistinct,
  chartinv, charts, combostack, filterstrip, fyreports, gblimit, groupmode, parity, pivot_trigger, pivotparity, pivotzero, promptchip). It is in
  Temp now. The old `profile*` folders beside these suites were deleted on 2026-12-25 (141 folders, 5.5 GB). Two of them held 559
  bookmarks each, it seems those of the person who ran the suites: Edge signs in with the Windows account by itself and can fetch them into a
  profile that is used again and again. So: a new profile for each run.
- **Other folder names in Temp,** because the helper takes only `pnb...`: cfagg, dashhelplinks, helpanchor, helpv2, hubtips, idcard, mapzoom,
  renderworker, sqlfmt, tplparity, vischarts. renderworker and vischarts have a queue of their own in each run, so two runs no longer end each
  other's browser. vischarts keeps only TCPDF in `%LOCALAPPDATA%\Temp\penumbra_vischarts` (the `queue` in there is old); all else of a run is in the run's own folder, and
  what it wrote is copied beside the suite at the end. Until 2026-12-29 two runs at the same time tested each other's copy of the app. Its worker and its
  PHP half end with the script, through a Windows job in run.ps1: left alone, the PHP half made the deleted folder again and gave the worker
  its next page.
- **helpv2's three harness scripts gave Edge no profile at all.** Edge then makes one in Temp (`HeadlessEdge` and a number) and leaves it there, at
  every run, and nobody can tell whose browser it is. They have one of their own now.
- **Harness scripts without `-Out`** (dashhelplinks, helpanchor, helpv2) write to a folder that goes when their PowerShell ends. `-Out <dir>` keeps it.
  With `-Keep` (`-KeepArtifacts` in pivotparity and tplparity) there is no guard and the folder stays, as before.
- **Left as they are:** cellsel\firefox.py (Firefox); groupcap\test_groupcap.py and railfade\test_railfade.py (they start Edge through PowerShell, in
  C:\Temp); renderworker\worker_under_test.ps1 (a copy of the app's worker); the backups and the kit folders of October 2026.
- **What a hard stop still leaves:** a second folder without a browser, where a suite makes one for its PHP half (pasteimp, saveconf and some
  twenty others). And if only the outer program is ended while its helper goes on (chgfoot, csched, noticemail, voptions), the browser goes
  when that helper is done, some minutes later. A PowerShell suite that is stopped in the second before its guard has started leaves the new
  folder, still without a browser.

### Measured 2026-12-23

The 176 suites and tools that use it, on a PC whose 20 cores were busy with other work. "Gone" means no process with the suite's profile
and no `pnb` folder of the suite.

| How the suite ended | Runs | Gone after (median) | Longest |
|---|---|---|---|
| by itself | 176 | 0.1 s | 1.9 s |
| by itself, after `--mutants`, `--control` or a red | 166 | 0.1 s | 20 s |
| by an error in the middle | 136 | 0.1 s | 4.9 s |
| by Ctrl+C | 42 | 0.1 s | 6.3 s |
| by force (`TerminateProcess`) | 176 | 2.4 s | 15.6 s, and 14 leave what is listed above |

- The old suites on the same PC: 11 to 20 processes and the folder were still there after 30 seconds, 7 of 7 looked at. cmpfoot had 12 of its
  16 processes left after 43 seconds.
- The PowerShell suites (2026-12-25, CPU 96 % busy with other work): ended by force while their browser was drawing a page, 93 times, every one of
  the 67 scripts at least once. Browser and folder were gone after 1.2 seconds (median), 5.3 at most. Six of the old versions for
  comparison: the folder stayed every time, the browser for 2 to 29 seconds.
- palette leaves its pictures (`pnb_palette_shot*.png`) in Temp and hiddencols\bench.py its figures (`pnb_hc_bench_x.json`), both on purpose.

## A run.ps1 that reads what a program prints (2026-12-29)

PowerShell 5.1 reads what PHP, Python or Edge print (`$x = & $php ...`, `& $edge ... | Out-String`) in the code page of its console. That is 437 in a new console, and
UTF-8 only while a PHP runs in the same one. With 437 every sign outside ASCII arrives as two or three others, and the suite stays green: both sides of a comparison are
garbled alike, or nothing looks at the sign. The log does not show it, because PowerShell writes the text back in the same code page. So a run.ps1 that takes in what a
program prints has this line right after its `param(...)`:

```
[Console]::OutputEncoding = New-Object System.Text.UTF8Encoding $false
```

- All 46 scripts that need it have it since 2026-12-29 (the old file is beside each as `*.bak-20261229-conscp`). What a program prints does not pass through PowerShell when the
  call stands alone (`& $php test.php`) or has `-RedirectStandardOutput <file>`: such a script needs nothing.
- `wholebuild\run_suites.py` and `faults\run_faults.py` say it for every PowerShell suite and give each suite a console of its own. The line is for a suite that is started by hand.
- `Get-Content` without `-Encoding UTF8` garbles such signs too, whatever the console: it reads a file without a BOM as Windows-1252. Use `[IO.File]::ReadAllText`.
- What it had hidden: nothing in the app, all suites are green with the real text too. But tplparity had compared its cases about accents, curly quotes and no-break spaces with
  garbled text in their place. Two of its planted faults went unnoticed (`php_trim`, `php_trim_op`), and two turned fewer cases red than they should (`byte_regex` 5 of 6, `ucp_word`
  1 of 4). With the line all four are found. If a fault about such text turns nothing red, look at the code page before calling it dead.
