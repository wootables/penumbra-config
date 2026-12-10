# t_src: the connection anchors: PINS and InfoEd's ODBC rungs go through penumbraNewMssqlOdbc, InfoEd's pdo_sqlsrv rung does
# not (it speaks UTF-16). generate_ddl_cache.php keeps its own plain connections on purpose: it reads schema names, it
# sends no text literals.
# With run.py --budget LAYER, also that build's diff budget: every hunk it makes, file by file, and nothing else, so the
# build cannot carry a stray edit. mssqlcp is measured against --base (2f112b8), mssqlcp2 against --base2 (0638ec8). A
# build-time check: any later change to these files breaks it, so a plain run skips it.
import difflib, json, os, re, sys

sys.stdout.reconfigure(encoding='utf-8', errors='replace')   # run under -I: PYTHONIOENCODING is ignored
APP =os.environ['PNB_APP'].replace('\\', '/').rstrip('/') + '/'
BASE = os.environ['PNB_BASE'].replace('\\', '/').rstrip('/') + '/'
BASE2 = os.environ.get('PNB_BASE2', '').replace('\\', '/').rstrip('/') + '/'
LAYER = os.environ.get('PNB_BUDGET', '')
P = F = 0


def ok(c, label, got=None):
    global P, F
    if c:
        P += 1
        print('  ok   ' + label)
    else:
        F += 1
        print('  FAIL ' + label + ('' if got is None else '  got: ' + json.dumps(got, ensure_ascii=False)[:900]))


def lines(path):
    return open(path, 'rb').read().decode('utf-8', 'surrogateescape').splitlines()


# file => (hunks, the lines taken out, exactly): the mssqlcp build against 2f112b8
BUDGET = {
    'db_connection.php': (3, ['            $pinsConn = new PDO($pins_dsn, $pins_db_user, $pins_db_pass, $options);',
                              '            $infoEdConn = new PDO($infoed_dsn, $infoed_db_user, $infoed_db_pass, $options);']),
    'shared_logic.php': (4, ['                 // Safety net for non-UTF-8 data. The ODBC_ATTR_ASSUME_UTF8 flag',
                             '                 // on MSSQL connections (set in db_connection.php) should prevent',
                             '                 // this path from triggering on PINS/InfoEd data.',
                             "                 $value = mb_convert_encoding($value, 'UTF-8', 'ISO-8859-1');",
                             '                    $values[] = "NULL";',
                             "                        // (impfix8) Never N'...': the connection hands SQL Server the statement's bytes as the database's",
                             "                        // code page (Windows-1252), so text past ASCII arrives as its UTF-8 bytes in either form (measured",
                             "                        // on PINS 2026-12-04), and an N'...' column compared with a VARCHAR column costs that column its index."]),
    'get_autofill_values.php': (3, ["            $results[] = ['label' => $label, 'value' => $value];",
                                    '            $results[] = $value;']),
    'schedule_runner.php': (2, []),
    'js/main.js': (2, ["        const s = (value === null || value === undefined) ? '' : String(value);"]),
}
BUDGET2 = {   # (mssqlcp2, 2026-12-05) [SUBQUERY]: a column with no value at all takes its source's number type
    'shared_logic.php': (10, ["                            if (preg_match('/^([A-Za-z0-9_]+)\\s+([A-Za-z0-9_]+)/i', $ddlLine, $colMatch)) {",
                              '        // it failed with 8117 and STRING_AGG with 8116 (measured on PINS 2026-12-04). A text column: one typed text',
                              '        // above, or one with no value at all (nothing says its type; the [IMPORT] lane types such a column VARCHAR',
                              '        // too). A column of numbers keeps bare NULL: the numbers type it. Oracle targets: unchanged.',
                              '                if (!isset($forceStringCol[$col])) {',
                              '                    foreach ($results as $pnbSqRow) {',
                              "                        if ($pnbSqRow[$col] !== null && $pnbSqRow[$col] !== '') { $pnbSqHasVal = true; break; }",
                              "                $pnbSqNull[$col] = (isset($forceStringCol[$col]) || !$pnbSqHasVal) ? 'CAST(NULL AS VARCHAR(4000))' : 'NULL';"]),
}
# layer => (its base, its budget, files that must be byte-identical to that base)
LAYERS = {'mssqlcp': (BASE, BUDGET, []),
          'mssqlcp2': (BASE2, BUDGET2, ['db_connection.php', 'get_autofill_values.php', 'schedule_runner.php'])}
if not LAYER:
    print('  (diff budget not checked: a build-time check, run.py --budget mssqlcp|mssqlcp2)')
elif LAYER not in LAYERS or (LAYER == 'mssqlcp2' and BASE2 == '/'):
    ok(False, 'diff budget: unknown layer or no base for it', LAYER)
else:
    lbase, budget, same = LAYERS[LAYER]
    for f, (nh, removed) in budget.items():
        a, b = lines(lbase + f), lines(APP + f)
        hunks = 0
        gone = []
        for tag, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
            if tag == 'equal':
                continue
            hunks += 1
            gone += a[i1:i2]
        ok(hunks == nh and gone == removed, '%s %s: %d hunk(s), the lines taken out are the expected ones' % (LAYER, f, nh),
           {'hunks': hunks, 'gone': gone})
    for f in same:
        ok(open(lbase + f, 'rb').read() == open(APP + f, 'rb').read(), '%s %s: byte-identical to its base' % (LAYER, f))

db = open(APP + 'db_connection.php', encoding='utf-8', errors='replace').read()
ok(db.count('$pinsConn = penumbraNewMssqlOdbc($pins_dsn, ') == 1 and 'new PDO($pins_dsn' not in db, 'connectPins: every PINS ODBC rung builds PenumbraMssqlPdo')
ok(db.count('$infoEdConn = penumbraNewMssqlOdbc($infoed_dsn, ') == 1, 'connectInfoEd: the ODBC fallbacks too')
ok(db.count('$infoEdConn = new PDO($infoed_sqlsrv_dsn, $infoed_db_user, $infoed_db_pass, $sqlsrv_options);') == 1, 'connectInfoEd: the pdo_sqlsrv rung unchanged (UTF-16 already: LEN(\'é\') = 1 there)')
ok('function penumbraNewMssqlOdbc(' in db and db.index('function penumbraNewMssqlOdbc(') < db.index('function connectPins()'),
   'the block sits before connectPins')
# (occsrc, 2026-12-09) penumbraConnectSubquerySource() builds the MySQL subquery source's PDO (pdo_mysql, no SQL Server
# rung): it is taken out before the count below, and checked on its own to be that one MySQL PDO
occ = re.search(r'\nfunction penumbraConnectSubquerySource\(.*?\n\}\n', db, re.S)
db_ms = db.replace(occ.group(0), '\n') if occ else db
ok(occ is None or (occ.group(0).count('new PDO(') == 1 and "'mysql:host='" in occ.group(0)),
   'the one other plain PDO is the MySQL subquery source (occsrc)', occ.group(0).count('new PDO(') if occ else None)
ok(sorted(re.findall(r'new PDO\((\$\w+)', db_ms)) == ['$dsn', '$infoed_sqlsrv_dsn'],
   'db_connection.php builds a plain PDO only for pdo_sqlsrv and behind the off switch', re.findall(r'new PDO\((\$\w+)', db_ms))
sl = open(APP + 'shared_logic.php', encoding='utf-8', errors='replace').read()
ok("$value = function_exists('penumbraCp1252ToUtf8') ? penumbraCp1252ToUtf8($value)" in sl,
   'query.php\'s cell reading is Windows-1252 (ISO-8859-1 stays only as the fallback where db_connection.php is not loaded)')
print('PASS %d   FAIL %d' % (P, F))
sys.exit(1 if F else 0)
