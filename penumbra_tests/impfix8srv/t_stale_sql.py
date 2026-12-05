# The statements t_stale.php recorded (query.php's lookup by name for a stale import ID, per caller, stage and live),
# run in SQLite over a small PENUMBRA_IMPORTS: which import each caller gets. Oracle's '' is NULL: a '' bind goes as
# None. TO_CHAR is a pass-through. Run by run.py after t_stale (PNB_TMP holds stale_cases.json).
import json, os, sqlite3, sys

P = F = 0
def ok(c, label, got=None):
    global P, F
    if c:
        P += 1; print('  ok   ' + label)
    else:
        F += 1; print('  FAIL ' + label + ('' if got is None else '  got: ' + str(got)))

path = os.path.join(os.environ.get('PNB_TMP', '.'), 'stale_cases.json')
if not os.path.exists(path):
    print('  FAIL no stale_cases.json (run t_stale first, through run.py)'); print('PASS 0   FAIL 1'); sys.exit(1)
cases = json.load(open(path, encoding='utf-8'))
db = sqlite3.connect(':memory:')
db.create_function('TO_CHAR', 2, lambda v, f: v)
db.execute('CREATE TABLE PENUMBRA_IMPORTS (ID INTEGER, USER_ID TEXT, REPORT_ID INTEGER, IMPORT_NAME TEXT, FILENAME TEXT, ROW_COUNT INTEGER, LAST_USED TEXT)')
db.executemany('INSERT INTO PENUMBRA_IMPORTS VALUES (?,?,?,?,?,?,?)', [
    (1, 'ZED',  None, 'BUDGET', 'z.csv', 1, '2026-12-04 10:00:00'),   # someone else's, used last
    (2, 'OWNR', None, 'BUDGET', 'o.csv', 1, '2026-11-01 00:00:00'),   # the report owner's
    (3, 'ME',   None, 'BUDGET', 'm.csv', 1, '2026-10-01 00:00:00'),   # the caller's own
    (4, 'ZED2', 77,   'BUDGET', 'l.csv', 1, '2026-09-01 00:00:00'),   # linked to report 77
    (5, 'GRNT', None, 'BUDGET', 'g.csv', 1, '2026-12-03 00:00:00'),   # covered by an ID grant [5]
    (6, 'me2 ', None, 'BUDGET', 'p.csv', 1, '2026-08-01 00:00:00'),   # a padded, lower-case Unity ID
    (8, 'ME',   None, 'OTHER',  'x.csv', 1, '2026-12-05 00:00:00'),   # another name
])
# case: (stage pick, live pick, what it means)
WANT = {
    'S1':  (4, 1, 'admin on report 77: its linked import (live: a stranger\'s, used last)'),
    'S2':  (2, 1, 'admin on report 88: the owner\'s import, what its readers get'),
    'S3':  (None, 1, 'admin, no report, no import of their own: none'),
    'S4':  (2, 1, 'admin with an import of their own, on report 88: the owner\'s first'),
    'S5':  (2, 1, "'*' grant on report 88: the owner's (live: a stranger's)"),
    'S6':  (5, 5, 'an ID grant: own or granted, last used first (unchanged)'),
    'S7':  (3, 3, 'plain user on report 77: own or linked, last used first (unchanged)'),
    'S8':  (3, 3, 'plain user on report 88: their own; never the owner\'s (unchanged)'),
    'S9':  (None, None, 'a user with none: none (unchanged)'),
    'S10': (6, None, "a padded, lower-case USER_ID ('me2 ') is the caller's (TRIM)"),
    'S11': (2, 1, "an owner ID stored as ' Ownr ': still the owner's"),
    'S12': (4, 1, 'admin, the report row and the run disagree: no owner, the linked one'),
}
got = {}
for c in cases:
    binds = {k.lstrip(':'): (None if v == '' else v) for k, v in c['binds'].items()}
    try:
        rows = db.execute(c['sql'], binds).fetchall()
        got[(c['case'], c['which'])] = rows[0][0] if rows else None
    except Exception as e:
        got[(c['case'], c['which'])] = 'ERROR ' + str(e)
for k, (st, lv, label) in WANT.items():
    gs, gl = got.get((k, 'stage'), 'missing'), got.get((k, 'live'), 'missing')
    ok(gs == st and gl == lv, '%s %s: stage %s, live %s' % (k, label, st, lv), 'stage %s, live %s' % (gs, gl))
print('PASS %d   FAIL %d' % (P, F))
sys.exit(1 if F else 0)
