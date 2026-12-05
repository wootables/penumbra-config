<?php
// set_report_owner.php (stage): the imports step, run as a function over a stubbed database.
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}set_report_owner.php\n";
ini_set('error_log', __DIR__ . '/t_owner.log');
@unlink(__DIR__ . '/t_owner.log');

$DB = null; $Q = array(); $UPD = array(); $STATE = null; $CLOB_THROW = false; $EXEC_FAIL_ID = 0;
function fresh() {
    global $DB, $Q, $UPD, $CLOB_THROW, $EXEC_FAIL_ID;
    $Q = array(); $UPD = array(); $CLOB_THROW = false; $EXEC_FAIL_ID = 0;
    $DB = array(
        'reports' => array(10 => array('bob', 'MOVED_RPT'), 11 => array('alice', 'ALICE_TWO'), 20 => array('carol', 'CAROL_RPT')),
        'imports' => array(   // ID => USER_ID, REPORT_ID, IMPORT_NAME (newest first, as ORDER BY CREATED_AT DESC reads them)
            100 => array('alice', null, 'LIST'),
            99  => array('alice', null, 'LIST'),      // an older LIST: not picked
            104 => array('alice', 10, 'LINKED'),
            105 => array('alice', 20, 'SERVES'),      // serves carol's report: load-bearing
            201 => array('bob', null, 'SERVES'),
            106 => array('alice', 11, 'OTHERS'),      // linked to alice's other report: not load-bearing
            107 => array('alice', 999, 'GONE'),       // linked to a deleted report
            108 => array('alice', null, 'COMMENTED'),
            109 => array('alice', null, 'LIT'),
        ),
    );
}
function readClobViaOci8($t, $c, $k, $v) { global $STATE, $CLOB_THROW; if ($CLOB_THROW) throw new Exception('ORA-03113 end-of-file'); return $STATE; }
function queryViaOci8($sql, $binds = array()) {
    global $DB, $Q;
    $Q[] = $sql;
    if (strpos($sql, 'SELECT IMPORT_NAME FROM PENUMBRA_IMPORTS WHERE REPORT_ID = :rid') !== false) {
        $out = array(); foreach ($DB['imports'] as $id => $im) if ($im[1] === (int)$binds[':rid']) $out[] = array('IMPORT_NAME' => $im[2]);
        return $out;
    }
    if (strpos($sql, 'LEFT JOIN PENUMBRA_REPORTS r ON r.ID = i.REPORT_ID') !== false) {
        $out = array();
        foreach ($DB['imports'] as $id => $im) {
            if (strtoupper(trim($im[0])) !== strtoupper(trim($binds[':own'])) || strtoupper(trim($im[2])) !== $binds[':nm']) continue;
            $r = ($im[1] !== null && isset($DB['reports'][$im[1]])) ? $DB['reports'][$im[1]] : null;
            $out[] = array('ID' => $id, 'REPORT_ID' => $im[1], 'R_OWNER' => $r ? $r[0] : null, 'R_SHORT' => $r ? $r[1] : null);
        }
        return $out;
    }
    if (strpos($sql, 'SELECT ID FROM PENUMBRA_IMPORTS WHERE UPPER(TRIM(USER_ID)) = UPPER(TRIM(:own)) AND UPPER(TRIM(IMPORT_NAME)) = :nm') !== false) {
        $out = array(); foreach ($DB['imports'] as $id => $im) if (strtoupper($im[0]) === strtoupper($binds[':own']) && strtoupper($im[2]) === $binds[':nm']) $out[] = array('ID' => $id);
        return $out;
    }
    throw new Exception('unexpected query: ' . $sql);
}
class PnbStmt { public $sql; public $b = array(); public $n = 0; }
function getOci8Connection() { return 'conn'; }
function oci_parse($c, $sql) { $s = new PnbStmt(); $s->sql = $sql; return $s; }
function oci_bind_by_name($s, $name, &$var) { $s->b[$name] = &$var; return true; }
function oci_execute($s, $mode = null) {
    global $DB, $UPD, $EXEC_FAIL_ID;
    $id = (int)$s->b[':id'];
    if ($id === $EXEC_FAIL_ID) return false;
    $s->n = 0;
    if (isset($DB['imports'][$id])) { $DB['imports'][$id][1] = $s->b[':rid']; $s->n = 1; }
    $UPD[] = array('rid' => $s->b[':rid'], 'id' => $id);
    return true;
}
function oci_error($s = null) { return array('message' => 'ORA-00054 resource busy'); }
function oci_num_rows($s) { return $s->n; }
function oci_free_statement($s) { return true; }

pnb_lift_load($STAGE . 'db_connection.php', array('penumbraImportTagSpans', 'penumbraImportTagNames', 'penumbraIsReportOwner', 'penumbraStateIsEncrypted'));
$src = file_get_contents($STAGE . 'set_report_owner.php');
$blk = pnb_cut($src, "    // (2026-12-04, impfix7) The report's imports stay what its readers got", "    // Scheduled tasks are keyed by SHORT_ID");
eval('function pnb_owner_step($report_id, $old_owner, $new_owner) {' . "\n" . $blk
    . "\nreturn array('linked' => \$impLinked, 'unserved' => \$impUnserved, 'error' => \$impError, 'msg' => \$impMsg, 'out' => \$impOut);\n}");

$SQL = "SELECT * FROM [IMPORT; name=LIST] a JOIN [IMPORT; name=LINKED;] b ON 1=1 JOIN [IMPORT; name=SERVES] c ON 1=1\n"
     . "JOIN [IMPORT; name=OTHERS] d ON 1=1 JOIN [IMPORT; name=GONE] e ON 1=1 JOIN [IMPORT; name=NOBODY] f ON 1=1\n"
     . "-- JOIN [IMPORT; name=COMMENTED] g ON 1=1\nWHERE a.x <> '[IMPORT; name=LIT]'";

fresh(); $STATE = json_encode(array('query' => $SQL, 'title' => 't'));
$r = pnb_owner_step(10, 'alice', 'bob');
ok($r['linked'] === array('LIST', 'OTHERS', 'GONE'), 'linked: LIST (unlinked), OTHERS (her other report), GONE (deleted report)', $r['linked']);
$ids = array(); foreach ($UPD as $u) $ids[] = $u['id'];
ok($ids === array(100, 106, 107) && $UPD[0]['rid'] === 10, 'the newest LIST (100, not 99); each UPDATE names the report', $UPD);
ok($r['unserved'] === array(array('import_name' => 'SERVES', 'linked_to' => 'CAROL_RPT', 'new_owner_has' => true)), 'SERVES stays with carol\'s report: unserved, bob has one', $r['unserved']);
ok($r['error'] === false && !isset($r['out']['imports_error']) && $r['out']['imports_linked'] === $r['linked'] && $r['out']['imports_unserved'] === $r['unserved'], 'the JSON fields');
ok(strpos($r['msg'], "alice's imports LIST, OTHERS, GONE are now linked to the report, so its readers keep the same data.") !== false
   && strpos($r['msg'], "alice's import SERVES stays linked to report CAROL_RPT, so this report no longer reads it (it reads bob's import of that name now).") !== false,
   'the message', $r['msg']);
$n = 0; foreach ($Q as $q) if (strpos($q, "'LIT'") !== false) $n++;
ok($DB['imports'][108][1] === null && $DB['imports'][109][1] === null, 'a commented-out tag and a tag in a literal: not linked');
ok($DB['imports'][104][1] === 10 && $DB['imports'][105][1] === 20, 'LINKED untouched (already linked); SERVES still serves carol\'s report');

// Run again: everything now linked or still load-bearing - nothing more to do
$Q = array(); $UPD = array();
$r = pnb_owner_step(10, 'alice', 'bob');
ok($r['linked'] === array() && count($UPD) === 0 && count($r['unserved']) === 1, 'a second run links nothing more', $r);

// One linked: the singular message
fresh(); $STATE = json_encode(array('query' => 'SELECT * FROM [IMPORT; name=list]'));
$r = pnb_owner_step(10, 'alice', 'bob');
ok($r['linked'] === array('LIST') && strpos($r['msg'], "alice's import LIST is now linked to the report") !== false, 'one import: singular message', $r['msg']);
// No import of that name for the new owner
fresh(); unset($DB['imports'][201]); $STATE = json_encode(array('query' => 'SELECT * FROM [IMPORT; name=SERVES]'));
$r = pnb_owner_step(10, 'alice', 'bob');
ok($r['unserved'][0]['new_owner_has'] === false && strpos($r['msg'], '(it has no import of that name now).') !== false, 'unserved, the new owner has none', $r['msg']);
// An encrypted report: its SQL cannot be read, nothing is touched
fresh(); $STATE = json_encode(array('encrypted' => true, 'content' => 'U2FsdGVkX1...'));
$r = pnb_owner_step(10, 'alice', 'bob');
ok($r['linked'] === array() && $r['unserved'] === array() && $r['error'] === false && count($Q) === 0 && $r['msg'] === '', 'encrypted: skipped, no query, no message', $r);
// Unreadable state / no query / no old owner
fresh(); $STATE = 'not json';
$r = pnb_owner_step(10, 'alice', 'bob');
ok($r['linked'] === array() && $r['error'] === false && count($Q) === 0, 'unreadable state: skipped');
fresh(); $STATE = null;
$r = pnb_owner_step(10, 'alice', 'bob');
ok($r['linked'] === array() && $r['error'] === false && count($Q) === 0, 'no state: skipped');
fresh(); $STATE = json_encode(array('query' => $SQL));
$r = pnb_owner_step(10, '  ', 'bob');
ok($r['linked'] === array() && count($Q) === 0, 'no old owner: skipped');
fresh(); $STATE = json_encode(array('query' => 'SELECT 1 FROM dual -- [IMPORT; name=LIST]'));
$r = pnb_owner_step(10, 'alice', 'bob');
ok($r['linked'] === array() && count($Q) === 0, 'no live tag: no query');
// The state could not be read: said, never fatal
fresh(); $CLOB_THROW = true;
$r = pnb_owner_step(10, 'alice', 'bob');
ok($r['error'] === true && $r['out']['imports_error'] === true && strpos($r['msg'], 'Its imports could not be checked (see the server log).') !== false, 'a read error: imports_error + message', $r);
// An UPDATE fails half way: what was linked is said, and the error too
fresh(); $EXEC_FAIL_ID = 106; $STATE = json_encode(array('query' => $SQL));
$r = pnb_owner_step(10, 'alice', 'bob');
ok($r['linked'] === array('LIST') && $r['error'] === true && strpos($r['msg'], "alice's import LIST is now linked") !== false
   && strpos($r['msg'], 'could not be checked') !== false, 'an UPDATE fails: the ones before it are said, and the error', $r);
$log = @file_get_contents(__DIR__ . '/t_owner.log');
ok(is_string($log) && strpos($log, 'linking import OTHERS failed: ORA-00054 resource busy') !== false, 'the failure is in the server log', $log);
done();
