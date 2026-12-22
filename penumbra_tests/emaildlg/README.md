# emaildlg: the Email dialog and share.php (emailfix, emailplus, emailnine, emailtwo, 2026-12-06)

```
py -3 run.py                                  the live site (read only)
py -3 run.py --app C:\path\to\a\build         an app folder
py -3 run.py --part send,php                  some parts: send, recip, est, safe, php, look
py -3 run.py --mutants [PATTERN]              also break one line at a time; the named checks must go red (~8 min)
py -3 run.py -v                               every check, not only the failures
```

Ends with `TOTAL pass=N fail=N` and `RESULT: GREEN` or `RED`; exit code 0 = green. About 30 s without the mutants. Nothing is
served, no database is asked, and no email is sent: the page parts run in headless Edge against stubs, and share.php runs under
the PHP command line with `mail()` taken out of a temporary copy.

| Part | What it runs | What it covers |
|------|--------------|----------------|
| send | the dialog's open and Send handlers, share.php's answers (`send_stubs.js`, `send_tests.js`) | send once and the send id, the checks before anything is built, the notices and when they go, the draft that is kept, "Send me a copy first", "Fix and resend", a lapsed sign-in, the all-or-nothing attachments |
| recip | the To box with the suggestions, pills and marks of `js/penumbra_people.js`, the hover card, "Make this recurring" (`recip_tests.js`, the dialog's markup from index.php) | the dialog's own side of a mark: its notice line, the hidden list, what is said aloud, a lookup that fails; pasted lists (`split_cases.json`), what the Scheduler form is filled with and what is named as not carried over, the body's size after the pass, a held Backspace, the second build of a table the size limit cut (`__build`: Send's own steps on a stub table), what a row weighs. The look of people, mistyped domains and who gets a mark are in the suite `people` |
| est | the notices with the app's own CSV writer (`est_tests.js`) | "roughly N of M rows should fit": what the ticked files will weigh, held against the file the same code writes; the sample of 40 rows it is weighed on; files share.php would refuse are said before anything is built |
| safe | `penumbraEmailSafeHtml`, the pass over the finished body (`safe_tests.js`, `runjs.py`) | colours mail clients cannot read, contrast, fills and stripes, what is left out as a default, gradients and data bars, a body with its own `<style>`, elements alike worked out once (200 random bodies against the same pass keeping nothing; 40,000 elements in nested tables) |
| php | share.php, whole, one process a request (`share_req.php`) | the claim file (four identical requests at once: one sends), repeats, refused addresses, From / Reply-To / the line on top, the limits the dialog asks for, the same pasted lists as the page, the size the page weighs a body at against what share.php weighs and refuses; 6,000 table rows outside a table cleaned and sent under a 64 MB memory_limit, and that share_guard.php's pre-pass changes nothing a body comes to (`guard_prep.php`: hand-written, random and full-size bodies, with it and without it) |
| look | every theme's email colours (`themes_config.php`) and the highlighted suggestion (the app's CSS in headless Edge) | 4.5:1 or more; Neon Pulse's white on neon pink is left at 3:1 by the owner's choice |

Things to know:

- Functions are taken from main.js by name (`_lib\pnblift`) or between two comment lines; a moved comment line fails with
  "substring not found", not with a wrong result.
- `split_cases.json` is read by both splitters (`splitRecipientTokens` and share.php's). Change the rule in both places and add
  the case there.
- A claim is found by everyone who gets past share.php's first look at it. The race check holds its four requests in the hourly
  count, which comes between that look and the claim, and lets them go at one moment (`hold_until`); without that the check passes
  on code that has the race.
- The pass keeps what it worked out for an element and writes it on the next one alike (`_pnbEshElement`, `ctx.memo`). `part_safe.py`
  loads the block twice: once as it is, counting its work, and once with the look-up taken out (`window.__eshPlain`). Whatever
  `_pnbEshWork` comes to read must be in the key, which is why it is not given the element.
- The live dialog itself (real table, real theme, real charts) is not driven here; that was done in Chrome on www3 for the deploy.
- (2026-12-21, sgmem) Mutants break `js/main.js`, `share.php` or `share_guard.php`. `guard_prep.php` loads share_guard.php three times
  (without its pre-pass, as it is, and with the pre-pass on every body) and finds the pre-pass by its call line and its 32 KB threshold;
  a change to either fails with "no pre-pass as this check knows it", not with a wrong result.
