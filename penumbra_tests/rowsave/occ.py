# =============================================================================
# ROWSAVE, the scripts that write to OCC (2026-12-23): plugins/forms/occ_add_person.php and occ_acf_received.php
#
# The real scripts and the real helper over HTTP, on a MySQL of the suite's own with OCC's tables and made-up people (mydb.py).
# OCC'S DATABASE IS NEVER OPENED. The old form itself (occ_health.php, read from its folder) runs on the same private tables, and
# what it stores is compared with what the new script stores, column by column.
#   py -3 -I occ.py [--src BUILD_DIR] [--app APP_DIR] [--php PHP_DIR] [--mysql DIR] [--mydata DIR] [--old DIR] [--mutants | --mutant A,B]
# =============================================================================
import os, re, shutil, sys, tempfile, threading, time, urllib.parse
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mydb, stage as S

args = sys.argv[1:]
def opt(n, d=None):
    if n in args:
        i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
SRC = opt('--src', LIVE); APP = opt('--app', LIVE); PHP = opt('--php', r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra')
BASE = opt('--mysql', mydb.BASE); DATA = opt('--mydata'); OLD = opt('--old', r'\\oitpins.oit.ncsu.edu\d$\apache24\htdocs\occ'); ONE = opt('--mutant'); ALL = '--mutants' in args

F = os.path.join('plugins', 'forms'); HELP = os.path.join(F, '_save_helper.php'); ADD = os.path.join(F, 'occ_add_person.php'); REC = os.path.join(F, 'occ_acf_received.php')
# name: (file, old, new, the checks that must turn red)
MUTANTS = {
    'noneed': (ADD, "if ($row['LAST_NAME'] === '') penumbraSaveError(", "if (false) penumbraSaveError(", ['add.needsLast']),
    'nolength': (ADD, "    if (mb_strlen($row[$name], 'UTF-8') > $max) ", "    if (false) ", ['add.tooLong']),
    'nohtml': (ADD, "    if (preg_match($comment ? ", "    if (false && preg_match($comment ? ", ['add.markup']),
    'noemoji': (ADD, "    if (is_string($v) && preg_match('/[\\x{10000}-\\x{10FFFF}]/u', $v)) ", "    if (false) ", ['add.emoji']),
    'future': (ADD, "    if ($row[$name] > date('Y-m-d')) ", "    if (false) ", ['add.bornLater', 'add.daysLater']),
    'bornonly': (ADD, "foreach (array('BIRTH_DATE', 'ACF_RECEIVED_ON', 'REPORT_MAILED', 'BILLED_EHS') as $name) {", "foreach (array('BIRTH_DATE') as $name) {", ['add.daysLater']),
    'comma': (ADD, "if (preg_match('/^[0-9]{1,2},[0-9]{3}(?:\\.[0-9]{1,2})?$/D', $amount)) $amount", "$amount", ['add.amountComma']),
    'lf': (ADD, "$comment ? preg_replace('/\\r\\n?|\\n/', \"\\r\\n\", $row[$name])", "$comment ? $row[$name]", ['old.lines', 'add.linesLong']),
    'quoteid': (ADD, "    if ($max < 10 && strpbrk(", "    if (false && strpbrk(", ['add.quoteInId']),
    'unitspaces': (ADD, "WHERE REPLACE(TRIM(unit_name), '  ', ' ') = ?", "WHERE unit_name = ?", ['add.unitSpaces']),
    'unitnumber': (ADD, "if (!$found && ctype_digit($row['UNIT'])) $found = $list('SELECT unit_id FROM unit WHERE unit_id = ?'", "if (ctype_digit($row['UNIT'])) $found = $list('SELECT unit_id FROM unit WHERE unit_id = ?'", ['add.unitDigits']),
    'unitlonger': (ADD, " OR (TRIM(unit_name) <> '' AND LOCATE(TRIM(unit_name), ?) > 0) ORDER BY", " OR ? IS NULL ORDER BY", ['add.unitLonger']),
    'anyamount': (ADD, "if ($amount !== '' && !preg_match(", "if (false && !preg_match(", ['add.amount']),
    'tickonly': (ADD, "$received = $row['ACF_RECEIVED'] || $row['ACF_RECEIVED_ON'] !== '';", "$received = $row['ACF_RECEIVED'];", ['add.dateMeansReceived']),
    'firstunit': (ADD, "        if (count($found) > 1) penumbraSaveError(", "        if (false) penumbraSaveError(", ['add.unitTwice']),
    'nounit': (ADD, "        if (!$found) {", "        if (false) {", ['add.unitUnknown']),
    'idtwice': (ADD, "    if ($isId($row['PERSONNEL_ID']) && $list(", "    if (false && $list(", ['add.sameId']),
    'idzeros': (ADD, "WHERE LPAD(' . $stored('ps_id') . \", 9, '0') = LPAD(?, 9, '0') LIMIT 1\"", "WHERE ' . $stored('ps_id') . \" = ? LIMIT 1\"", ['add.sameId']),
    'anyid': (ADD, "return preg_match('/[1-9]/', (string)$x) === 1;", "return (string)$x !== '';", ['add.noRealId']),
    'nametwice': (ADD, "    foreach ($same as $p) {\n        if ($p['nameless']", "    foreach (array() as $p) {\n        if ($p['nameless']", ['add.sameName', 'add.sameNameNoColumn', 'add.noDayThere']),
    'birthtwice': (ADD, "if ($row['BIRTH_DATE'] !== '' && $p['dob'] === $row['BIRTH_DATE']) ", "if (false) ", ['add.samePerson', 'add.nearlySame']),
    'nodaythere': (ADD, "        if (($born && $row['BIRTH_DATE'] !== '') || ", "        if ($row['BIRTH_DATE'] !== '' || ", ['add.noDayThere']),
    'oldnodate': (ADD, " && !in_array($p['dob'], array('1969-12-31', '1970-01-01'), true)", "", ['add.noDayThere']),
    'born2062': (ADD, " && $p['dob'] <= date('Y-m-d') && ", " && ", ['add.noDayThere']),
    'askid': (ADD, "        if ($id && in_array(", "        if (false && in_array(", ['add.askId']),
    'idsdiffer': (ADD, " || ($id && $isId($row['PERSONNEL_ID']))) continue;", ") continue;", ['add.namesakeById']),
    'spaces': (ADD, "    $drop = array(' ', '-', ", "    $drop = array('-', ", ['add.nearlySame']),
    'curly': (ADD, ", \"\\u{2019}\");", ");", ['add.nearlySame']),
    'firstword': (ADD, "$stored(\"SUBSTRING_INDEX(TRIM(COALESCE(first_name, '')), ' ', 1)\")", "$stored(\"COALESCE(first_name, '')\")", ['add.nearlySame']),
    'nullfirst': (ADD, "$has = $stored(\"COALESCE(first_name, '')\");", "$has = $stored('first_name');", ['add.nearlySame']),
    'firstlonger': (ADD, 'LEFT(?, CHAR_LENGTH($has)) = $has)', '? IS NULL)', ['add.nearlySame']),
    'firstshorter': (ADD, 'LEFT($has, CHAR_LENGTH(?)) = ? OR', '(? IS NULL AND ? IS NULL) OR', ['add.nearlySame', 'add.beginsAlike']),
    'similar': (ADD, "($p['named'] ? 'this name' : 'a similar name')", "'this name'", ['add.similarName']),
    'lastonly': (ADD, "        if ($p['nameless'] && $first !== '') continue;", '', ['add.lastOnlyThere']),
    'addlock': (ADD, "    if ((int)$list(\"SELECT GET_LOCK('penumbra_occ', 10)\", array())[0] !== 1) penumbraSaveError('OCC is busy. Nothing was saved. Try again in a moment.');", "    //", ['add.atOnce', 'occ.busy']),
    'addbusy': (ADD, "    if ((int)$list(\"SELECT GET_LOCK('penumbra_occ', 10)\", array())[0] !== 1) penumbraSaveError('OCC is busy. Nothing was saved. Try again in a moment.');", "    $list(\"SELECT GET_LOCK('penumbra_occ', 10)\", array());", ['occ.busy']),
    'nulltext': (ADD, "$row['MIDDLE_INITIAL'], $row['PERSONNEL_ID'],", "$row['MIDDLE_INITIAL'] ?: null, $row['PERSONNEL_ID'] ?: null,", ['old.minimal']),
    'nullunit': (ADD, "    $unit = 0;", "    $unit = null;", ['old.minimal']),
    'swapdates': (ADD, "$day('REPORT_MAILED'),\n            $row['ACF_COMMENTS'], $day('BILLED_EHS')", "$day('BILLED_EHS'),\n            $row['ACF_COMMENTS'], $day('REPORT_MAILED')", ['old.full']),
    'noundo': (ADD, "$st->execute(array($person)); $undone = $st->rowCount(); }", "$undone = 1; }", ['add.acfRefused']),
    'undosays': (ADD, "        if ($undone) penumbraSaveError(", "        if (true) penumbraSaveError(", ['add.acfRefusedStays']),
    'acfalways': (ADD, "if ($hasAcf) {", "if (true) {", ['add.personOnly']),
    'loose': (HELP, "        if ($mysql) $db->exec(\"SET SESSION sql_mode = 'STRICT_ALL_TABLES,", "        if (false) $db->exec(\"SET SESSION sql_mode = 'STRICT_ALL_TABLES,", ['conn.strict']),
    'lostno': (HELP, "    if (in_array($code, $lost, true) || strncmp((string)$e->getCode(), '08', 2) === 0) {", "    if (false) {", ['add.lost']),
    'recall': (REC, "WHERE animal_contact_id = ? AND COALESCE(rcvd_acf, 0) <> 1');\n        $st->execute(array($on, $acf[0]['animal_contact_id']));", "WHERE person_id = ? AND COALESCE(rcvd_acf, 0) <> 1');\n        $st->execute(array($on, $person));", ['rec.firstOnly']),
    'recdate': (REC, "        if ((string)$acf[0]['rcvd_acf_date'] > '1970-01-01' && ", "        if (false && ", ['rec.keepsDate']),
    'recepoch': (REC, "['rcvd_acf_date'] > '1970-01-01' && ", "['rcvd_acf_date'] > '1960-01-01' && ", ['rec.noRealDate']),
    'reclater': (REC, " && $acf[0]['rcvd_acf_date'] < $on) $on", ") $on", ['rec.dayLater']),
    'reclock': (REC, "    if ((int)$db->query(\"SELECT GET_LOCK('penumbra_occ', 10)\")->fetchColumn() !== 1) penumbraSaveError('OCC is busy. Nothing was saved. Try again in a moment.');", "    //", ['rec.atOnce', 'occ.busy']),
    'recbusy': (REC, "    if ((int)$db->query(\"SELECT GET_LOCK('penumbra_occ', 10)\")->fetchColumn() !== 1) penumbraSaveError('OCC is busy. Nothing was saved. Try again in a moment.');", "    $db->query(\"SELECT GET_LOCK('penumbra_occ', 10)\")->fetchAll();", ['occ.busy']),
    'recagain': (REC, "    foreach ($acf as $a) if ((int)$a['rcvd_acf'] === 1) penumbraSaveError($already);\n", "", ['rec.secondReceived']),
    'recgone': (REC, "    if (!$st->fetchColumn()) penumbraSaveError('This person is no longer in OCC. Reload the page to see who is.');\n", "", ['rec.gone']),
    'recid': (REC, "if (!preg_match('/^[0-9]{1,9}$/D', $person)) ", "if (false) ", ['rec.badId']),
}

INCLUDE = r'''<?php
// the old form's include.php, for the suite's own database (its own copy names OCC's: never read here)
mysqli_report(MYSQLI_REPORT_OFF);
$connection = mysqli_connect('127.0.0.1', 'occ_form', 'form-pw', '%s', %d);
if (!$connection) die('no connection');
function occ_is_zero($value) { return is_string($value) ? ((float)$value == 0) : ($value == 0); }
'''
READ = r'''<?php
// Penumbra's own way into OCC (db_connection.php), with a login that MAY write: what does it let through?
require __DIR__ . '/db_connection.php';
list($penumbraSubquerySources, $x) = penumbraLoadSubquerySources(array('subquery_sources' => array('occ' => array('driver' => 'mysql', 'host' => '127.0.0.1', 'port' => %d, 'database' => '%s', 'user' => 'occ_form', 'pass' => 'form-pw', 'tables' => array('PERSONAL_INFO')))));
$db = penumbraConnectSubquerySource('occ'); $o = array('read' => $db->query('SELECT COUNT(*) FROM personal_info')->fetchColumn());
foreach (array("INSERT INTO personal_info (last_name) VALUES ('Penumbra')", "UPDATE personal_info SET last_name = 'Penumbra'", 'DELETE FROM personal_info') as $sql) { try { $db->exec($sql); $o['did'][] = $sql; } catch (PDOException $e) { $o['no'][] = (int)$e->errorInfo[1]; } }
echo json_encode($o);
'''
PERSON = 'last_name, middle_initial, first_name, ps_id, unit_id, dob, supervisor, unity_id, separation'
ACF = 'rcvd_acf, rcvd_acf_date, waived, report_mailed, acf_comments, billed_ehs_date, amt_billed, billing_comments'

def suite(src, my, name):
    """Every check on one build. {name: (ok, detail)}"""
    d = tempfile.mkdtemp(prefix='pnb_rowsave_occ_'); res = {}; srv = o = None
    def ck(n, ok, detail=''): res[n] = (bool(ok), '' if ok else str(detail)[:330])
    try:
        S.build(d, src, APP); o = my.occ(name); S.logins(d, {'occ': (o.dsn(), 'occ_form', 'form-pw')}); srv = S.Srv(d, PHP)
        c = S.Client(srv.port, 'occ'); today = time.strftime('%Y-%m-%d')
        add = lambda row, entry='s1', **kw: c.post('occ_add_person.php', dict({'entry': entry, 'row': row}, **{k: kw.pop(k) for k in list(kw) if k == 'token'}), **kw)
        rec = lambda row, **kw: c.post('occ_acf_received.php', {'action': 'link', 'row': row}, **kw)
        good = lambda r: (r[2] or {}).get('status') == 'success'
        err = lambda r, part, col=None: r[2] is not None and r[2].get('status') == 'error' and part in r[2].get('message', '') and (col is None or r[2].get('column') == col)
        person = lambda i: (o.q('SELECT ' + PERSON + ' FROM personal_info WHERE person_id = ?', [i]) or [None])[0]
        acf = lambda i: o.q('SELECT ' + ACF + ' FROM animal_contact WHERE person_id = ? ORDER BY animal_contact_id', [i]) or []
        first = lambda i: (acf(i or 0) or [(None,) * 8])[0]   # a person's first record, or nothing in every column
        count = lambda: (int(o.q('SELECT COUNT(*) FROM personal_info')[0][0]), int(o.q('SELECT COUNT(*) FROM animal_contact')[0][0]))
        grant = lambda how, what, t: my.q('', "%s %s ON `%s`.`%s` %s 'occ_form'@'%%'" % (how, what, name, t, 'TO' if how == 'GRANT' else 'FROM'))

        # ---- Penumbra's own connection reads OCC and can never write there, whatever its login may do
        open(os.path.join(d, 'read.php'), 'w').write(READ % (my.port, name)); r = c.raw('GET', '/read.php')
        ck('penumbra.readsOnly', (r[2] or {}).get('read') == '4' and r[2].get('no') == [1792] * 3 and 'did' not in r[2] and count() == (4, 4), r[3])

        # ---- a new person
        full = {'LAST_NAME': "O'Neil", 'FIRST_NAME': ' Zo\u00eb  Ann ', 'MIDDLE_INITIAL': 'K', 'PERSONNEL_ID': '000987654', 'UNITY_ID': 'zoneil', 'BIRTH_DATE': '1991-02-28', 'UNIT': 'chemistry', 'SUPERVISOR': 'Pat Lead', 'SEPARATION_DATE': '2026-12-31'}
        more = {'ACF_RECEIVED': True, 'ACF_RECEIVED_ON': '2026-12-01', 'WAIVED': False, 'REPORT_MAILED': '2026-12-03', 'ACF_COMMENTS': 'Uses a respirator; "N95", <5 exposures', 'BILLED_EHS': '2026-12-04', 'AMOUNT_BILLED': '$1,028.50', 'BILLING_COMMENTS': 'Paid'}
        r = add(full); i = (r[2] or {}).get('id')
        ck('add.person', good(r) and person(i) == ("O'Neil", 'K', 'Zo\u00eb Ann', '000987654', '3', '1991-02-28', 'Pat Lead', 'zoneil', '2026-12-31'), (r[2], person(i or 0))); ck('add.personOnly', acf(i or 0) == [] and count() == (5, 4), (acf(i or 0), count()))
        r = add(dict(more, LAST_NAME='Both', FIRST_NAME='Bo')); i = (r[2] or {}).get('id')
        ck('add.both', good(r) and acf(i) == [('1', '2026-12-01', '0', '2026-12-03', 'Uses a respirator; "N95", <5 exposures', '2026-12-04', '1028.50', 'Paid')] and count() == (6, 5), (r[2], acf(i or 0)))
        r = add({'LAST_NAME': 'Dated', 'ACF_RECEIVED_ON': '2026-12-02'}); ck('add.dateMeansReceived', good(r) and first(r[2]['id'])[:3] == ('1', '2026-12-02', '0'), r[2])
        r = add({'LAST_NAME': 'Undated', 'ACF_RECEIVED': True}); ck('add.noDayMadeUp', good(r) and first(r[2]['id'])[:3] == ('1', None, '0'), r[2])
        r = add({'LAST_NAME': 'Waived', 'WAIVED': True}); ck('add.waived', good(r) and acf(r[2]['id']) == [('0', None, '1', None, '', None, '0.00', '')], r[2])

        # ---- the old form, on the same tables: does it store the same?
        old = os.path.join(OLD, 'occ_health.php')
        if os.path.exists(old):
            os.makedirs(os.path.join(d, 'old')); shutil.copyfile(old, os.path.join(d, 'old', 'occ_health.php')); open(os.path.join(d, 'old', 'include.php'), 'w').write(INCLUDE % (name, my.port))
            us = lambda x: x and time.strftime('%m/%d/%Y', time.strptime(x, '%Y-%m-%d'))
            def by_old(row):
                p = dict(user_action='Add Employee', last_name=row.get('LAST_NAME', ''), first_name=row.get('FIRST_NAME', ''), middle_initial=row.get('MIDDLE_INITIAL', ''), ps_id=row.get('PERSONNEL_ID', ''), unity_id=row.get('UNITY_ID', ''),
                         dob=us(row.get('BIRTH_DATE', '')), unit_id=row.get('_unit', 0), supervisor=row.get('SUPERVISOR', ''), separation=us(row.get('SEPARATION_DATE', '')))
                post = lambda f: c.raw('POST', '/old/occ_health.php', urllib.parse.urlencode(f), {'Content-Type': 'application/x-www-form-urlencoded'})
                post(p); i = int(o.q('SELECT MAX(person_id) FROM personal_info')[0][0])
                if '_acf' in row:
                    post(dict(user_action='Add ACF Info', person_id=i, rcvd_acf=int(row.get('ACF_RECEIVED', False)), rcvd_acf_date=us(row.get('ACF_RECEIVED_ON', '')), waived=int(row.get('WAIVED', False)), report_mailed=us(row.get('REPORT_MAILED', '')),
                              acf_comments=row.get('ACF_COMMENTS', ''), billed_ehs_date=us(row.get('BILLED_EHS', '')), amt_billed=row.get('AMOUNT_BILLED', '0'), billing_comments=row.get('BILLING_COMMENTS', '')))
                return i
            cases = {'minimal': {'LAST_NAME': 'Minimal'}, 'full': dict(dict(full, **more), LAST_NAME="D'Angelo \u00c9", FIRST_NAME='Zo\u00eb', PERSONNEL_ID='123', AMOUNT_BILLED='28', UNIT='Food Science', _unit=4, _acf=1),
                     'waived': {'LAST_NAME': 'Waiver', 'WAIVED': True, '_acf': 1}, 'comment': {'LAST_NAME': 'Remark', 'ACF_COMMENTS': "It's \\ fine & \u201cok\u201d", '_acf': 1}, 'lines': {'LAST_NAME': 'Lines', 'ACF_COMMENTS': 'One\r\nTwo\r\n\r\nThree', '_acf': 1}}
            for k, row in cases.items():
                a = by_old(row); was = (person(a), acf(a)); o.q('DELETE FROM personal_info WHERE person_id = ?', [a]); o.q('DELETE FROM animal_contact WHERE person_id = ?', [a])
                r = add({n: v.replace('\r\n', '\n') if n == 'ACF_COMMENTS' else v for n, v in row.items() if n[0] != '_'}); b = (r[2] or {}).get('id') or 0
                ck('old.' + k, was[0] is not None and was == (person(b), acf(b)), ('old form', was, 'script', person(b), acf(b), r[2]))
        else: print('the old form is not at %s: its records were not compared' % OLD)

        # ---- what is refused, and which column is pointed at
        n = count(); r = add({'FIRST_NAME': 'x'}); ck('add.needsLast', err(r, 'Last name is needed', 'LAST_NAME'), r[2])
        bad = [k for k, m in (('LAST_NAME', 50), ('FIRST_NAME', 50), ('MIDDLE_INITIAL', 1), ('PERSONNEL_ID', 9), ('UNITY_ID', 8), ('SUPERVISOR', 100), ('ACF_COMMENTS', 250), ('BILLING_COMMENTS', 250)) if not err(add(dict({'LAST_NAME': 'Long'}, **{k: '\u00e9' * (m + 1)})), 'takes at most %d ' % m, k)]
        ck('add.tooLong', not bad, bad)
        bad = [(k, v) for k, v in (('LAST_NAME', '<b>x'), ('FIRST_NAME', 'a"b'), ('SUPERVISOR', 'a>b'), ('UNITY_ID', '"x'), ('ACF_COMMENTS', 'x </textarea>'), ('BILLING_COMMENTS', '<script>1'), ('ACF_COMMENTS', '<!-- x')) if not err(add(dict({'LAST_NAME': 'Mark'}, **{k: v})), 'cannot have', k)]
        ck('add.markup', not bad, bad)
        r = add({'LAST_NAME': 'Smile', 'ACF_COMMENTS': 'ok \U0001F600'}); r2 = add({'LAST_NAME': 'Smile', 'UNIT': 'Chem \U0001F600'}); ck('add.emoji', err(r, 'cannot store', 'ACF_COMMENTS') and err(r2, 'cannot store', 'UNIT'), (r[2], r2[2]))
        r = add({'LAST_NAME': 'Later', 'BIRTH_DATE': '2090-01-01'}); ck('add.bornLater', err(r, 'in the future', 'BIRTH_DATE'), r[2])
        bad = [k for k in ('ACF_RECEIVED_ON', 'REPORT_MAILED', 'BILLED_EHS') if not err(add({'LAST_NAME': 'Later', k: '2062-12-23'}), k + ' is in the future', k)]; ck('add.daysLater', not bad, bad)
        bad = [v for v in ('28,50', '28 50', '28,5', '1,02', '1,02,3') if not err(add({'LAST_NAME': 'Amount', 'AMOUNT_BILLED': v}), 'Type an amount', 'AMOUNT_BILLED')]; ck('add.amountComma', not bad, bad)
        r = add({'LAST_NAME': 'Lined', 'ACF_COMMENTS': 'x' * 200 + '\n\n' + 'x' * 47}); ck('add.linesLong', err(r, 'at most 250', 'ACF_COMMENTS'), r[2])   # the old form counts, and stores, two for a line break
        bad = [(k, v) for k, v in (('PERSONNEL_ID', "'00012345"), ('PERSONNEL_ID', '12\\'), ('UNITY_ID', "o'neil"), ('MIDDLE_INITIAL', "'")) if not err(add({'LAST_NAME': 'Quote', k: v}), 'cannot have an apostrophe or a backslash', k)]; ck('add.quoteInId', not bad, bad)
        bad = [v for v in ('abc', '-5', '28.505', '123456', '1e3', '28 USD') if not err(add({'LAST_NAME': 'Amount', 'AMOUNT_BILLED': v}), 'Type an amount', 'AMOUNT_BILLED')]; ck('add.amount', not bad, bad)
        r = add({'LAST_NAME': 'U', 'UNIT': 'Field Labs'}); ck('add.unitTwice', err(r, 'Type its number: 5 or 6', 'UNIT'), r[2])
        r = add({'LAST_NAME': 'U', 'UNIT': 'food'}); r2 = add({'LAST_NAME': 'U', 'UNIT': '99'}); r3 = add({'LAST_NAME': 'U', 'UNIT': '%'}); ck('add.unitUnknown', err(r, 'Did you mean Food Science?', 'UNIT') and err(r2, 'no unit called 99', 'UNIT') and err(r3, 'no unit called %.', 'UNIT') and 'mean' not in r3[2]['message'], (r[2], r2[2], r3[2]))
        ck('add.nothingIn', count() == n, (n, count()))
        r = add({'LAST_NAME': 'Numbered', 'UNIT': '6'}); ck('add.unitNumber', good(r) and person(r[2]['id'])[4] == '6', r[2])
        rs = [add({'LAST_NAME': 'Spaced' + str(k), 'UNIT': v}) for k, v in enumerate(('Plant Pathology', 'plant  pathology', 'Food  Science'))]; ck('add.unitSpaces', [good(r) and person(r[2]['id'])[4] for r in rs] == ['7', '7', '4'], [r[2] for r in rs])
        r = add({'LAST_NAME': 'Digits', 'UNIT': '4021'}); ck('add.unitDigits', good(r) and person(r[2]['id'])[4] == '8', r[2])   # what a unit is called goes before a unit's number
        r = add({'LAST_NAME': 'U', 'UNIT': 'Chemistry Department'}); ck('add.unitLonger', err(r, 'Did you mean Chemistry?', 'UNIT'), r[2])

        # ---- someone who is in OCC already
        n = count(); rs = [add({'LAST_NAME': 'New', 'PERSONNEL_ID': x}) for x in ('000111222', '111222', '000004455', '111-222')]; ck('add.sameId', all(err(r, 'personnel ID is already in OCC', 'PERSONNEL_ID') for r in rs), [r[2] for r in rs])
        rs = [add({'LAST_NAME': a, 'FIRST_NAME': b}) for a, b in (('adams', 'RUTH'), ('Garcia', 'Ana'))]; ck('add.sameName', all(err(r, 'fill in the birth date', 'BIRTH_DATE') for r in rs), [r[2] for r in rs])
        r = add({'LAST_NAME': 'Adams', 'FIRST_NAME': 'Ruth'}, 's3'); ck('add.sameNameNoColumn', err(r, 'add them in the OCC form', 'LAST_NAME'), r[2])
        r = add({'LAST_NAME': 'Adams', 'FIRST_NAME': 'Ruth', 'BIRTH_DATE': '1980-04-05'}); ck('add.samePerson', err(r, 'already in OCC (Ruth Adams), with the same birth date', 'LAST_NAME') and count() == n, (r[2], count(), n))
        r = add({'LAST_NAME': 'Adams', 'FIRST_NAME': 'Ruth', 'BIRTH_DATE': '1999-04-05'}); ck('add.namesake', good(r) and count()[0] == n[0] + 1, r[2])
        # no birth date in OCC to compare with (or one that is none): the personnel ID is asked for, or the OCC form is the way. A birth date
        # typed now tells nobody apart from someone without one.
        old = lambda last, first='June', dob=None, ps='': o.q('INSERT INTO personal_info (last_name, first_name, middle_initial, ps_id, dob) VALUES (?, ?, ?, ?, ?)', [last, first, '', ps, dob])
        bad = []
        for k, day in enumerate((None, '2062-02-03', '1969-12-31', '1970-01-01', '0000-00-00', '0202-02-03')):
            old('Harper%s' % 'abcdef'[k], dob=day)
            for row in ({}, {'BIRTH_DATE': '1962-02-03'}, {'BIRTH_DATE': '1962-02-03', 'PERSONNEL_ID': '77%d' % k}):
                r = add(dict(row, LAST_NAME='Harper%s' % 'abcdef'[k], FIRST_NAME='June'))
                if not err(r, 'without a birth date or a personnel ID to compare. If this is another person, add them in the OCC form', 'LAST_NAME'): bad.append((day, row, r[2]))
        ck('add.noDayThere', not bad, bad[:2])
        rs = [add({'LAST_NAME': 'Baker', 'FIRST_NAME': 'Tom'}), add({'LAST_NAME': 'Baker', 'FIRST_NAME': 'Tom', 'BIRTH_DATE': '1962-02-03'})]; ck('add.askId', all(err(r, '(Tom Baker), without a birth date. If this is another person, fill in the personnel ID', 'PERSONNEL_ID') for r in rs), [r[2] for r in rs])
        rs = [add({'LAST_NAME': 'Baker', 'FIRST_NAME': 'Tom', 'PERSONNEL_ID': '778899'}), add({'LAST_NAME': 'Adams', 'FIRST_NAME': 'Ruth', 'PERSONNEL_ID': '778898'})]
        ck('add.namesakeById', good(rs[0]) and err(rs[1], 'fill in the birth date', 'BIRTH_DATE'), [r[2] for r in rs])   # two of that name now, and the second one (1999) has no ID
        # the same person, written a little differently
        near = (('Smith-Jones', 'Ann', 'Smith Jones', 'Ann'), ('Smithe-Jones', 'Ann', 'Smithe\u2010Jones', 'Ann'), ("O'Hara", 'Ann', 'O\u2019Hara', 'Ann'), ('Van  Dyke', 'Mary  Ann', 'Van Dyke', 'Mary Ann'), ('Kay', 'Mary K.', 'Kay', 'Mary'), ('Kaye', 'Mary', 'Kaye', 'Mary K.'),
                ('Tabb\t', 'Ann', 'Tabb', 'Ann'), ('Junior Jr.', 'Ann', 'Junior, Jr.', 'Ann'), ('Mu\u00f1oz', 'Jos\u00e9', 'Munoz', 'JOSE'), ('Nu\u00f1ez', 'Jos\u00e9', 'Nun\u0303ez', 'Jose\u0301'), ('Gro\u00df', 'Ann', 'Gross', 'Ann'), ('Onlylast', None, 'Onlylast', ''),
                ('Kima', 'Ji-Hoon', 'Kima', 'Ji Hoon'), ('Kimb', 'Ji-Hoon', 'Kimb', 'Jihoon'), ('Kimc', 'JiHoon', 'Kimc', 'Ji Hoon'), ('Rouxa', 'Jean Paul', 'Rouxa', 'Jean-Paul'), ('Rouxb', 'Jean-Paul', 'Rouxb', 'Jean Paul'),
                ('Andrea', "D'Andre", 'Andrea', 'D\u2019Andre'), ('Andreb', "D'Andre", 'Andreb', 'DAndre'), ('Inita', 'J.', 'Inita', 'J'), ('Initb', 'J', 'Initb', 'J.'), ('Initc', 'J.R.', 'Initc', 'JR'), ('Initd', 'J.R.', 'Initd', 'J. R.'),
                ('Commaa', 'Mary,', 'Commaa', 'Mary'), ('Spacea', 'Mary\u00a0', 'Spacea', 'Mary'), ('Tabba', 'Mary\t', 'Tabba', 'Mary'), ('Nofirsta', None, 'Nofirsta', 'Ann'), ('Nofirstb', '', 'Nofirstb', 'Ann'), ('Nofirstc', 'Ann', 'Nofirstc', ''),
                ('Wordy', 'Mary K.', 'Wordy', 'Mary Ann'), ('Inite', 'John', 'Inite', 'J.'), ('Initf', 'J.', 'Initf', 'John'))
        bad = []
        for l1, f1, l2, f2 in near:
            old(l1, f1, '1990-01-01'); r = add({'LAST_NAME': l2, 'FIRST_NAME': f2, 'BIRTH_DATE': '1990-01-01'})
            if not err(r, 'with the same birth date', 'LAST_NAME'): bad.append((l1, l2, f2, r[2]))
        ck('add.nearlySame', not bad, bad)
        rs = [add({'LAST_NAME': 'Kay', 'FIRST_NAME': 'Marianne', 'BIRTH_DATE': '1990-01-01'}), add({'LAST_NAME': 'Kay', 'FIRST_NAME': 'Mary', 'BIRTH_DATE': '1991-01-01'})]; ck('add.othersGoIn', all(good(r) for r in rs), [r[2] for r in rs])
        old('Wang', 'Yuting'); rs = [add({'LAST_NAME': 'Wang', 'FIRST_NAME': 'Yu', 'BIRTH_DATE': '1990-01-01', 'PERSONNEL_ID': '556677'}), add({'LAST_NAME': 'WANG', 'FIRST_NAME': 'yuting'})]
        ck('add.similarName', err(rs[0], 'Someone with a similar name is already in OCC (Yuting Wang), without a birth date or a personnel ID', 'LAST_NAME') and err(rs[1], 'Someone with this name is already in OCC (Yuting Wang), without', 'LAST_NAME'), [r[2] for r in rs])
        old('Lastonly', None); rs = [add({'LAST_NAME': 'Lastonly', 'FIRST_NAME': 'Ann'}), add({'LAST_NAME': 'Lastonly', 'FIRST_NAME': 'Bea', 'BIRTH_DATE': '1990-01-01'})]; ck('add.lastOnlyThere', all(good(r) for r in rs), [r[2] for r in rs])   # nothing in OCC says it is this one
        r = add({'LAST_NAME': 'Kay'}); ck('add.noFirstAsks', err(r, 'fill in the birth date', 'BIRTH_DATE'), r[2])
        old('Longer', 'Annabel', '1990-01-01'); rs = [add({'LAST_NAME': 'Longer', 'FIRST_NAME': 'Anna'}), add({'LAST_NAME': 'Longer', 'FIRST_NAME': 'Bella', 'BIRTH_DATE': '1990-01-01'})]; ck('add.beginsAlike', err(rs[0], 'fill in the birth date', 'BIRTH_DATE') and good(rs[1]), [r[2] for r in rs])
        rs = [add({'LAST_NAME': 'Placeholder' + x, 'PERSONNEL_ID': v}) for v in ('N/A', '000000000', 'TBD') for x in ('a' + v[0], 'b' + v[0])]; ck('add.noRealId', all(good(r) for r in rs), [r[2] for r in rs])
        r = add({'LAST_NAME': 'Harpera', 'FIRST_NAME': 'June'}); ck('add.saysWho', '(June Harpera)' in (r[2] or {}).get('message', '') and 'Harper' not in ' '.join(str(x[0]) for x in S.rows(d, 'SELECT AFTER_JSON FROM AUDIT')), r[2])

        # ---- two people at the same moment, on two connections: each save takes half a second here
        srv2 = S.Srv(d, PHP)
        try:
            def both(a, b):
                box = [None, None]
                def go(k, f): box[k] = f()
                th = [threading.Thread(target=go, args=(0, a)), threading.Thread(target=go, args=(1, b))]
                th[0].start(); time.sleep(0.12); th[1].start(); [x.join() for x in th]; return box
            o.q('CREATE TRIGGER slowp BEFORE INSERT ON personal_info FOR EACH ROW BEGIN DO SLEEP(0.5); END'); row = {'LAST_NAME': 'Twin', 'FIRST_NAME': 'Tess', 'BIRTH_DATE': '1990-01-01'}
            rs = both(lambda: add(row), lambda: add(row, user='admin1', port=srv2.port)); o.q('DROP TRIGGER slowp')
            ck('add.atOnce', good(rs[0]) and err(rs[1], 'already in OCC') and o.q("SELECT COUNT(*) FROM personal_info WHERE last_name = 'Twin'")[0][0] == '1', [r[2] for r in rs])
            i = add({'LAST_NAME': 'Clicked'})[2]['id']; o.q('CREATE TRIGGER slowa BEFORE INSERT ON animal_contact FOR EACH ROW BEGIN DO SLEEP(0.5); END')
            rs = both(lambda: rec({'OCC_ID': i}), lambda: rec({'OCC_ID': i}, user='admin1', port=srv2.port)); o.q('DROP TRIGGER slowa')
            ck('rec.atOnce', good(rs[0]) and err(rs[1], 'already marked') and len(acf(i)) == 1, ([r[2] for r in rs], acf(i)))
        finally: srv2.stop()

        # ---- once per row, and when OCC's database says no
        t = S.token(); r1 = add({'LAST_NAME': 'Once'}, token=t); r2 = add({'LAST_NAME': 'Once'}, token=t); ck('add.once', good(r1) and good(r2) and r2[2].get('repeat') is True and r1[2]['id'] == r2[2]['id'] and len(o.q("SELECT 1 FROM personal_info WHERE last_name = 'Once'")) == 1, (r1[2], r2[2]))
        n = count(); grant('REVOKE', 'INSERT', 'animal_contact'); t = S.token(); r = add({'LAST_NAME': 'Half', 'WAIVED': True}, token=t); ck('add.acfRefused', err(r, 'refused the ACF. Nothing was saved') and count() == n, (r[2], n, count()))
        grant('REVOKE', 'DELETE', 'personal_info'); r = add({'LAST_NAME': 'Stays', 'WAIVED': True}); ck('add.acfRefusedStays', good(r) and 'maybe not their ACF' in r[2]['message'] and r[2].get('look') is True and person(r[2].get('id') or 0) is not None and acf(r[2]['id']) == [], r[2])
        grant('GRANT', 'INSERT', 'animal_contact'); grant('GRANT', 'DELETE', 'personal_info'); r = add({'LAST_NAME': 'Half', 'WAIVED': True}, token=t); ck('add.acfThenFixed', good(r) and 'repeat' not in r[2] and len(acf(r[2]['id'])) == 1, r[2])
        n = count(); grant('REVOKE', 'INSERT', 'personal_info'); r = add({'LAST_NAME': 'Denied'}); ck('add.refused', err(r, 'refused this row. Nothing was saved') and 'denied' not in r[3].lower() and count() == n, r[2]); grant('GRANT', 'INSERT', 'personal_info')
        o.q('CREATE TRIGGER slow BEFORE INSERT ON personal_info FOR EACH ROW BEGIN DO SLEEP(8); END'); box = {}
        th = threading.Thread(target=lambda: box.update(r=add({'LAST_NAME': 'Lost'}))); th.start(); k = 0
        for _ in range(80):
            q = my.q('', "SELECT ID FROM information_schema.PROCESSLIST WHERE DB = ? AND STATE = 'User sleep'", [name])   # the INSERT, inside its trigger (listed under the trigger's owner)
            if q and q != 0: my.q('', 'KILL ' + q[0][0]); k = 1; break
            time.sleep(0.05)
        th.join(); o.q('DROP TRIGGER slow'); r = box.get('r') or (0, {}, {}, ''); ck('add.lost', k and err(r, 'not clear whether this was saved') and r[2].get('unknown') is True and r[2].get('over') is True, (k, r[2]))
        r = c.post('x_strict.php', {'entry': 's4', 'row': {'LAST_NAME': 'x'}}); ck('conn.strict', err(r, 'Nothing was saved') and not int(o.q("SELECT COUNT(*) FROM personal_info WHERE last_name LIKE 'LLLL%'")[0][0]), r[2])
        r = add({'LAST_NAME': 'Stranger'}, user='nobody'); ck('add.stranger', err(r, 'cannot open this report'), r[2])

        # ---- the link: received today
        us = lambda x: time.strftime('%m/%d/%Y', time.strptime(x, '%Y-%m-%d'))
        r = rec({'OCC_ID': 13, 'NAME': 'x'}); a = acf(13); ck('rec.marks', good(r) and r[2]['message'] == 'Received ' + us(today) and len(a) == 2 and a[0][:2] == ('1', today) and a[0][4] == 'Asked twice', (r[2], a)); ck('rec.firstOnly', len(a) == 2 and a[1][:2] == ('0', None), a)
        r = rec({'OCC_ID': '12'}); ck('rec.noRecordYet', good(r) and acf(12) == [('1', today, '0', None, '', None, '0.00', '')], (r[2], acf(12)))
        r = rec({'OCC_ID': '14'}); ck('rec.keepsDate', good(r) and r[2]['message'] == 'Received 10/01/2026' and first(14)[:2] == ('1', '2026-10-01'), (r[2], acf(14)))
        was = acf(11); rs = [rec({'OCC_ID': '11'}), rec({'OCC_ID': '13'}, user='admin1')]; ck('rec.already', all(err(r, 'already marked') for r in rs) and acf(11) == was and len(acf(13)) == 2, ([r[2] for r in rs], acf(13)))
        i = add({'LAST_NAME': 'Epoch', 'WAIVED': True})[2]['id']; o.q("UPDATE animal_contact SET rcvd_acf_date = '1969-12-31' WHERE person_id = ?", [i]); r = rec({'OCC_ID': i}); z = add({'LAST_NAME': 'Zero', 'WAIVED': True})[2]['id']; o.q("UPDATE animal_contact SET rcvd_acf_date = '0000-00-00' WHERE person_id = ?", [z]); r2 = rec({'OCC_ID': z})
        ck('rec.noRealDate', good(r) and good(r2) and first(i)[:2] == ('1', today) and first(z)[:2] == ('1', today), (r[2], r2[2], acf(i), acf(z)))
        i = add({'LAST_NAME': 'Twofold', 'WAIVED': True})[2]['id']; o.q('INSERT INTO animal_contact (person_id, rcvd_acf, rcvd_acf_date) VALUES (?, 1, ?)', [i, '2026-02-02']); was = acf(i); r = rec({'OCC_ID': i}); ck('rec.secondReceived', err(r, 'already marked') and len(was) == 2 and acf(i) == was, (r[2], acf(i)))
        i = add({'LAST_NAME': 'Morrow', 'WAIVED': True})[2]['id']; o.q("UPDATE animal_contact SET rcvd_acf_date = '2062-10-01' WHERE person_id = ?", [i]); r = rec({'OCC_ID': i}); ck('rec.dayLater', good(r) and first(i)[:2] == ('1', today), (r[2], acf(i)))
        n = count(); r = rec({'OCC_ID': '4040'}); ck('rec.gone', err(r, 'no longer in OCC') and count() == n, (r[2], n, count()))
        rs = [rec({'OCC_ID': '14 OR 1=1'}), rec({'ID': '14'}), rec({'OCC_ID': ''})]; ck('rec.badId', all(err(r, 'no OCC_ID column. Tell the report\u2019s owner.') for r in rs) and err(rec({'ID': '14'}, user='admin1'), 'no OCC_ID column. Add it to the query.'), [r[2] for r in rs])

        # ---- somebody else has OCC for longer than a save waits for it (10 s; here 1, on a lock of this run's own)
        for f in ('occ_add_person.php', 'occ_acf_received.php'):
            p = os.path.join(d, 'plugins', 'forms', f); x = open(p, encoding='utf-8', newline='').read(); open(p, 'w', encoding='utf-8', newline='').write(x.replace("'penumbra_occ', 10)", "'%s', 1)" % name))
        i = add({'LAST_NAME': 'Waits', 'WAIVED': True})[2]['id']; n = count(); my.q('', "SELECT GET_LOCK('%s', 1)" % name); rs = [add({'LAST_NAME': 'Queued'}), rec({'OCC_ID': i})]; same = count() == n and first(i)[0] == '0'; my.q('', "SELECT RELEASE_LOCK('%s')" % name)
        ck('occ.busy', same and all(err(r, 'OCC is busy. Nothing was saved') for r in rs) and good(add({'LAST_NAME': 'Queued'})) and good(rec({'OCC_ID': i})), [r[2] for r in rs])

        # ---- on record in Penumbra: who, which script, which record; nothing about the person. And no password anywhere
        j = S.rows(d, "SELECT AFTER_JSON, WHO FROM AUDIT ORDER BY ID"); al = ' '.join(x[0] for x in j); ck('audit.noValues', len(j) > 8 and 'occ_add_person.php' in al and not re.search("Neil|1991|zoneil|respirator|987654", al), al[:300])
        S.logins(d, {'occ': (o.dsn(), 'occ_form', 'wrong-pw')}); r = add({'LAST_NAME': 'NoWay'}); ck('conn.badPassword', err(r, 'could not be reached') and 'pw' not in r[3] and 'occ_form' not in r[3], r[2])
        log = open(os.path.join(d, 'php.log'), encoding='utf-8', errors='replace').read(); ck('log.clean', 'form-pw' not in log and 'wrong-pw' not in log and not re.search(r'PHP (?:Warning|Deprecated|Notice|Fatal)[^\n]*plugins', log), re.findall(r'PHP (?:Warning|Deprecated|Notice|Fatal)[^\n]*', log)[:3])
    finally:
        if srv: srv.stop()
        if o: o.drop()
        for _ in range(10):
            shutil.rmtree(d, ignore_errors=True)
            if not os.path.exists(d): break
            time.sleep(0.2)
    return res

def mutated(my, name):
    f, old, new, want = MUTANTS[name]; d = tempfile.mkdtemp(prefix='pnb_rowsave_om_')
    try:
        shutil.copytree(os.path.join(SRC, F), os.path.join(d, F)); shutil.copyfile(os.path.join(SRC, 'penumbra_save_scripts.php'), os.path.join(d, 'penumbra_save_scripts.php'))
        t = open(os.path.join(d, f), encoding='utf-8', newline='').read()
        if '\r\n' in t: old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
        if t.count(old) != 1: return name, 'ANCHOR x%d' % t.count(old), []
        open(os.path.join(d, f), 'w', encoding='utf-8', newline='').write(t.replace(old, new))
        try: res = suite(d, my, 'occ_' + name)
        except Exception as e: return name, 'STOPPED %s' % str(e)[:120], []
        red = sorted(k for k, v in res.items() if not v[0]); miss = [w for w in want if w not in red]
        return name, ('BITES' if not miss else 'MISSED ' + ','.join(miss)), red
    finally: shutil.rmtree(d, ignore_errors=True)

def main():
    t0 = time.time(); my = mydb.My(BASE, S.php_cmd(PHP), DATA)
    try:
        if ALL or ONE:
            bad = 0; names = ONE.split(',') if ONE else list(MUTANTS)
            with ThreadPoolExecutor(3) as ex:
                for name, verdict, red in ex.map(lambda n: mutated(my, n), names):
                    bad += verdict != 'BITES'; print('%-12s %-10s red: %s' % (name, verdict, ', '.join(red)), flush=True)
            print('mutants %d, not caught %d (%.0f s)' % (len(names), bad, time.time() - t0)); return 1 if bad else 0
        res = suite(SRC, my, 'occ_suite')
        for k, (ok, detail) in res.items():
            if not ok: print('RED  %-22s %s' % (k, detail))
        red = sum(1 for v in res.values() if not v[0]); print('%d checks, %d red (%.0f s)' % (len(res), red, time.time() - t0)); return 1 if red else 0
    finally: my.stop()

if __name__ == '__main__': sys.exit(main())
