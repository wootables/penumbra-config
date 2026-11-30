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
