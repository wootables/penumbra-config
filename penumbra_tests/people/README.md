# people: the one helper for everyone picked from the campus directory (2026-12-06)

`js/penumbra_people.js` and `css/penumbra_people.css` draw and check everyone who is picked from the directory, in eight places: the
Email dialog's To, the Scheduler's Recipients, the Save dialog's Access List, the notes' @ list (main.js), a dashboard's access list,
a report's new owner, Grants and Tags.

```
py -3 run.py                                  the live site (read only)
py -3 run.py --app C:\path\to\a\build         an app folder
py -3 run.py --part helper,php                some parts: helper, places, php, look
py -3 run.py --mutants [PATTERN]              also break one line at a time; the named checks must go red (~14 min)
py -3 run.py -v                               every check, not only the failures
```

Ends with `TOTAL pass=N fail=N` and `RESULT: GREEN` or `RED`; exit code 0 = green. About a minute without the mutants. Nothing is
served, no database is asked and nothing is saved. Needs `runjs.py` from the suite `emaildlg` beside it, and `_lib\pnblift`.

| Part | What it runs | What it covers |
|------|--------------|----------------|
| helper | the script alone, on a page with jQuery and on one without (`helper_tests.js`) | the markup of a suggestion and a pill, what an access list entry is, typed and pasted lists, mistyped domains, who gets a mark and when, an access list that goes by Unity ID whatever address HR has for someone, `first_last@ncsu.edu` by name, one request for a long list, a directory that does not answer, "Did you mean", what a screen reader hears |
| places | each box with its page's own code and markup (`places_*.js`) | the rows are the helper's, letter for letter, in all eight; picking by keyboard and mouse, the x, Backspace, paste; a late answer, or a box left at once, opens no list; a list goes with the text it is for; Enter on part of a name leaves it to pick from; Escape over an open list closes the list and not its dialog (a dashboard's settings, the new owner's box); what is saved comes back as it was. From the files alone: each page loads the two files before they are needed, nobody asks the directory past the helper, and no other stylesheet has a say in a person's look |
| php | `get_email_recipients.php` (a search, and `who=` for many people at once), the notes' people list and the scheduler's check of a recipient (`_sr_recipient_auth_failure`, `_sr_alias_unity`), one process a request (`who_req.php`) | the same row in both answers, the HR fields for administrators only, 200 at most, "not read" is never "nobody"; a recipient under HR's other address is let in by whatever names their Unity ID, and by nothing else |
| look | the four pages' own stylesheets in their own order, in all 22 themes (`look_page.js`) | every text 4.5:1 or more (an x 3:1); one panel, one row and one highlight for the four kinds of list (jQuery UI's, the notes', a dashboard's, Grants'), one look for a pill and for a marked one in all five boxes, theme by theme; a recipient who opted out; a report's tags as they were; Windows high contrast (`--force-high-contrast`) |

Things to know:

- `directory.js` is the stub directory: a dozen people, `$.ajax` and `fetch`, with switches for an outage (`__down`, `__notRead`), no answer
  at all (`__mute`) and a slow one (`__lag`). Every request is in `__ask`.
- A changed look is meant to pass: the suite compares the places with each other and measures contrast; it has no colours or sizes
  of its own, except one line's height (20 to 23 px) and the size of the rows' text.
- Headless Edge has no mouse: `look_page.js` copies every rule with `:hover` to one with the class `.hv` and measures that.
- Neon Pulse's white on its neon fill is left at 3:1 in the highlighted row of a list, as in `emaildlg` (the owner's choice).
- Functions are taken from the scripts by name (`_lib\pnblift`) or between two comment lines; a moved comment line fails with
  "substring not found", not with a wrong result.
- Every suite that loads the whole main.js and opens the Save dialog, a recipient box or the @ list needs `js/penumbra_people.js` on
  its page, before main.js as on index.php. Without it: "PenumbraPeople is not defined". `add_people.py` put it on the pages and in the
  runners of every suite there was on 2026-12-07 (as they were: `before_add_people_20261207.zip`). For a suite made from an older copy run
  it again: `py -3 add_people.py <folder of suites>` says what it would change, `--go` changes it.
- Whether a change of `css/penumbra_people.css` moves anything else (the tags of reports and dashboards share the pill's shape) is
  seen best in the app: they are on the Save dialog, the dashboard's settings and the repository.
