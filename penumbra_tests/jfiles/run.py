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
#   py -3 run.py [--app <app dir>] [--mutants]      (no --app: live)
import os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
APP = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--mutants' in sys.argv:
    a = subprocess.call([sys.executable, os.path.join(HERE, 'mutants.py'), '--app', APP])
    b = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_jfdel.py'), '--app', APP])   # (jfdel)
    c = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_jfpanel.py'), '--app', APP])   # (jfpanel)
    d = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_client.py'), '--app', APP])   # (jfpanel) the page code
    e = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_jfdoc.py'), '--app', APP])   # (jfdoc) types, expiry, versions
    f = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_jfdoc_client.py'), '--app', APP])   # (jfdoc) their page code
    g = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_jftext.py'), '--app', APP])   # (jftext) search inside files
    h = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_jftext_client.py'), '--app', APP])   # (jftext) its page code
    i = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_jfkeep.py'), '--app', APP])   # (jfkeep) keep periods
    j = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_jfkeep_client.py'), '--app', APP])   # (jfkeep) their page code
    l = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_delwords_client.py'), '--app', APP])   # (delwords) the delete question
    m = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_jfbig.py'), '--app', APP])   # (jfbig) files over 25 MB
    n = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_jfbig_client.py'), '--app', APP])   # (jfbig) their page code
    o = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_fhealth.py'), '--app', APP])   # (fhealth) the File storage card
    p = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_fhealth_client.py'), '--app', APP])   # (fhealth) its charts' page code
    sys.exit(a or b or c or d or e or f or g or h or i or j or l or m or n or o or p)
s = subprocess.call([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip',   # (jfpanel) ZipArchive reads the zip back
                     os.path.join(HERE, 'test_jfiles.php'), APP])
c = subprocess.call([sys.executable, os.path.join(HERE, 'client.py'), '--app', APP])   # (jfpanel) the page code, in headless Edge
d = subprocess.call([sys.executable, os.path.join(HERE, 'client_doc.py'), '--app', APP])   # (jfdoc) its types, versions and settings
t = subprocess.call([sys.executable, os.path.join(HERE, 'client_doc.py'), '--app', APP, '--tests', 'client_text_tests.js'])   # (jftext) its search box
k = subprocess.call([sys.executable, os.path.join(HERE, 'client_doc.py'), '--app', APP, '--tests', 'client_keep_tests.js'])   # (jfkeep) its keep periods
q = subprocess.call([sys.executable, os.path.join(HERE, 'client_delq.py'), '--app', APP])   # (delwords) the delete question's words
b = subprocess.call([sys.executable, os.path.join(HERE, 'client_big.py'), '--app', APP])   # (jfbig) sent in pieces, downloaded in parts
h = subprocess.call([sys.executable, os.path.join(HERE, 'client_fh.py'), '--app', APP])   # (fhealth) the File storage card's charts
sys.exit(s or c or d or t or k or q or b or h)
