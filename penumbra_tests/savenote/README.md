# savenote

The Save dialog's optional Comment (2026-12-14, commit 6dad000), and adding or changing it later from Version History (version_note.php, commit 163f8ff).

`php -n run.php [<app dir>]` - the live app when no folder is given. Exit 0 green, 1 red, 2 could not run.

S: the endpoint's clean-up lines, lifted from save_server_state.php and run. W: where the endpoint puts the note.
M: the reviewers' mail (penumbraVerifyMail). V: a plain viewer's audit rows never carry it. P / J / C: the page,
main.js and main.css, checked as text. The dialog itself was proven by hand on live (nestedgrouptest).
