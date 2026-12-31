# jfiles (2026-12-19): the journal's file store (PENUMBRA_FILES) - upload, download, delete, wipe, the move, release and
# status actions, the purges and restore's relink, and (jfdel) Deleted files, holds and the files_purge job - over an SQLite stand-in for Oracle that keeps Oracle's commit rules.
# (jfpanel) Then client.py: the Files tab's page code and main.js's upload bar, in headless Edge (client_tests.js).
# (jfdoc) Section V of test_jfiles.php: document types, expiry dates, versions and the files_expiry job; then client_doc.py:
# the Files tab's types, versions and settings box and main.js's note-box type row, in headless Edge (client_doc_tests.js).
# (jftext) Section I of test_jfiles.php: search inside files - the reader over the store, files_text_read, files_search,
# files_text_reset, the files_text job; then client_doc.py --tests client_text_tests.js: the Files tab's search box.
# (jfkeep) Section KP of test_jfiles.php: keep periods - the rule's keep-until dates, Edit details, a new version, the
# settings' moves, every removal keeping a file to its date, the two jobs' word; then client_doc.py --tests
# client_keep_tests.js: the Files tab's keep periods. (delwords) Then client_delq.py: main.js's delete question names how
# long a deleted note's files are kept (each note's ATTACH_KEEP, which section KP11 checks the server gives).
# (jfbig) Section BG of test_jfiles.php: files over 25 MB - sent in pieces, written into the store a megabyte at a time,
# downloaded in parts; then client_big.py: main.js's journalSend and the chip's download in parts, in headless Edge.
# (fhealth) Section FH of test_jfiles.php: the Health page's File storage card - the store's figures, the uploads waiting,
# the backup's file store, Oracle's own count, the nightly totals, the growth that warns; then client_fh.py: its charts.
# (frows, 2026-12-24) client_rows_tests.js (client.py ends with it): the Files tab's rows, menus and views; then client_walk_tests.js: a reader who does
# anything in any order there.
# (daybox, 2026-12-24) client_days_tests.js (the last of client_panel.py): the date boxes of a file, typed in as on paper (js/penumbra_daybox.js);
# mutants_days.py: its planted breaks. days_lift.py gives the pages here the journal's own reader of dates.
# (2026-12-25, faultfix) client_forms.py: files in every form a note is written in, main.js's and the journal page's. Five of its checks were red on a build and nothing
# said so: it was only ever run by hand.
# (fsweep, 2026-12-23) Sections SA to SE of test_jfiles.php: what the bug sweep of the whole file store found on the server.
# (jfkinds, 2026-12-25) Emails, HEIC photos and TIFF scans: the JK- checks - what the server takes and refuses (section SD), the file box by browser,
# dropping, pasting and the kinds' words (client_send_tests.js), the note box (client_forms_tests.js), the Files tab's search words (client_text_tests.js).
# (addfiles, 2026-12-26) client_add.py: "Add files" on the Files tab, files put on the report or on a row of it - its row finder, the form, the sending,
# what must never go wrong (a private file out for everyone, one there twice), a reader who does anything in any order; mutants_add.py: its planted breaks.
# (ftidy, 2026-12-27) client_tidy_tests.js (the last of client_panel.py): the Files tab's tabs and toolbar stay in sight, its list on paper, Cancel beside a
# download (the rest of that: client_send_tests.js, part stops); mutants_tidy.py: its planted breaks, and those of the note box's words of a refused file.
#   py -3 run.py [--app <app dir>] [--mutants]      (no --app: live)
import os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
APP = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--mutants' in sys.argv:   # (2026-12-23, fsweep) every list beside this file: the server's in one go (fast_mutants.py, minutes), then the others - the page code's - one after another
    fast = [sys.executable, os.path.join(HERE, 'fast_mutants.py')]
    done = subprocess.run(fast + ['--lists'], capture_output=True, text=True).stdout.split(); rc = [subprocess.call(fast + ['--app', APP])]
    for f in sorted(os.listdir(HERE)):
        if f.startswith('mutants') and f.endswith('.py') and f not in done: print('---- ' + f, flush=True); rc.append(subprocess.call([sys.executable, os.path.join(HERE, f), '--app', APP]))
    sys.exit(1 if any(rc) or not done else 0)
s = subprocess.call([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip',   # (jfpanel) ZipArchive reads the zip back
                     os.path.join(HERE, 'test_jfiles.php'), APP])
c = subprocess.call([sys.executable, os.path.join(HERE, 'client.py'), '--app', APP])   # (jfpanel) the page code, in headless Edge
d = subprocess.call([sys.executable, os.path.join(HERE, 'client_doc.py'), '--app', APP])   # (jfdoc) its types, versions and settings
t = subprocess.call([sys.executable, os.path.join(HERE, 'client_doc.py'), '--app', APP, '--tests', 'client_text_tests.js'])   # (jftext) its search box
k = subprocess.call([sys.executable, os.path.join(HERE, 'client_doc.py'), '--app', APP, '--tests', 'client_keep_tests.js'])   # (jfkeep) its keep periods
q = subprocess.call([sys.executable, os.path.join(HERE, 'client_delq.py'), '--app', APP])   # (delwords) the delete question's words
b = subprocess.call([sys.executable, os.path.join(HERE, 'client_big.py'), '--app', APP])   # (jfbig) sent in pieces, downloaded in parts
h = subprocess.call([sys.executable, os.path.join(HERE, 'client_fh.py'), '--app', APP])   # (fhealth) the File storage card's charts
w = subprocess.call([sys.executable, os.path.join(HERE, 'client_panel.py'), '--app', APP, '--tests', 'client_walk_tests.js'])   # (frows) the random reader
f = subprocess.call([sys.executable, os.path.join(HERE, 'client_forms.py'), '--app', APP])   # (fsweep) the files in every form a note is written in
a = subprocess.call([sys.executable, os.path.join(HERE, 'client_add.py'), '--app', APP])   # (addfiles) files put on the report or a row, straight from the tab
n = subprocess.call([P + '/php.exe', '-n', os.path.join(HERE, 'test_nofiles_flags.php'), APP])   # (2026-12-30, nofiles) "Allow file attachments" as saved and read; the rest: section NF of test_jfiles.php, client_nofiles_tests.js
o = subprocess.call([sys.executable, os.path.join(HERE, 'client_add.py'), '--app', APP, '--tests', 'client_addoff_tests.js'])   # (nofiles) a report that takes no files, or stopped while the page was open
sys.exit(n or s or c or d or t or k or q or b or h or w or f or a or o)
