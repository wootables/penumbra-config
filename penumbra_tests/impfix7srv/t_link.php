<?php
// manage_imports.php action=link (stage): the decision table, run as a function over a stubbed database.
// The live block (behind its gate) runs beside it for contrast on the cases that changed.
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}manage_imports.php (contrast: {$LIVE}manage_imports.php)\n";

$HTTP = 200;
function pnb_http($c = null) { global $HTTP; if ($c !== null) $HTTP = $c; return $HTTP; }
function penumbraReportTagsOf($sid) { return array(); }

$DB = null; $Q = array(); $UPD = array(); $FORCE0 = false;
function fresh() {
    global $DB, $Q, $UPD, $FORCE0;
    $Q = array(); $UPD = array(); $FORCE0 = false;
    $DB = array(
        // ID => array(OWNER_ID, SHORT_ID)
        'reports' => array(
            10 => array('alice', 'ALICE_RPT'),
            11 => array('alice', 'ALICE_TWO'),
            20 => array('bob', 'BOB_RPT'),
            30 => array('carol', 'CAROL_RPT'),
            40 => array('bob', 'BOB_COPY'),        // bob's Save As copy of alice's report
        ),
        // ID => array(USER_ID, REPORT_ID, IMPORT_NAME)
        'imports' => array(
            100 => array('alice', null, 'LIST'),       // the report owner's LIST
            101 => array('bob', null, 'LIST'),         // an editor's own LIST (same name)
            102 => array('bob', null, 'BOBONLY'),      // an editor's own, no owner match
            104 => array('alice', 10, 'LINKED'),       // already linked to report 10
            105 => array('carol', 20, 'CLIST'),        // carol's, serving bob's report 20 (load-bearing)
            106 => array('carol', null, 'LIST'),       // carol's LIST
            107 => array('carol', null, 'CONLY'),      // carol's, no owner match
            108 => array('alice', 20, 'ALINK'),        // alice's, serving bob's report 20 (load-bearing)
            109 => array('alice', 999, 'GONE'),        // alice's, linked to a deleted report
            110 => array('alice', 11, 'MINE2'),        // alice's, linked to alice's other report
            111 => array('root', null, 'LIST'),        // an administrator's own LIST
        ),
    );
}
function queryViaOci8($sql, $binds = array()) {
    global $DB, $Q;
    $Q[] = $sql;
    if (strpos($sql, 'LEFT JOIN PENUMBRA_REPORTS r ON r.ID = i.REPORT_ID') !== false) {
        $id = (int)$binds[':id'];
        if (!isset($DB['imports'][$id])) return array();
        $im = $DB['imports'][$id];
        if (isset($binds[':p_userid']) && strtoupper(trim($im[0])) !== strtoupper(trim($binds[':p_userid']))) return array();
        $r = ($im[1] !== null && isset($DB['reports'][$im[1]])) ? $DB['reports'][$im[1]] : null;
        return array(array('ID' => $id, 'USER_ID' => $im[0], 'REPORT_ID' => $im[1], 'IMPORT_NAME' => $im[2],
            'R_OWNER' => $r ? $r[0] : null, 'R_SHORT' => $r ? $r[1] : null));
    }
    if (strpos($sql, 'FROM PENUMBRA_REPORTS WHERE ID = :rid') !== false) {
        $id = (int)$binds[':rid'];
        return isset($DB['reports'][$id]) ? array(array('OWNER_ID' => $DB['reports'][$id][0], 'SHORT_ID' => $DB['reports'][$id][1])) : array();
    }
    if (strpos($sql, 'SELECT ID FROM PENUMBRA_IMPORTS WHERE UPPER(TRIM(USER_ID)) = UPPER(:own)') !== false) {
        $out = array();
        foreach ($DB['imports'] as $id => $im) {
            if (strtoupper(trim($im[0])) === strtoupper(trim($binds[':own'])) && strtoupper(trim($im[2])) === strtoupper(trim($binds[':nm']))) $out[] = array('ID' => $id);
        }
        return $out;
    }
    throw new Exception('unexpected query: ' . $sql);
}
class PnbStmt { public $sql; public $b = array(); public $n = 0; }
function getOci8Connection() { return 'conn'; }
function oci_parse($c, $sql) { $s = new PnbStmt(); $s->sql = $sql; return $s; }
function oci_bind_by_name($s, $name, &$var) { $s->b[$name] = &$var; return true; }
function oci_execute($s, $mode = null) {
    global $DB, $UPD, $FORCE0;
    $rid = $s->b[':rid']; $id = (int)$s->b[':id']; $s->n = 0;
    if (!$FORCE0 && isset($DB['imports'][$id])
            && (!isset($s->b[':p_userid']) || strtoupper(trim($DB['imports'][$id][0])) === strtoupper(trim($s->b[':p_userid'])))) {
        $DB['imports'][$id][1] = $rid; $s->n = 1;
    }
    $UPD[] = array('rid' => $rid, 'id' => $id, 'n' => $s->n, 'userfilter' => isset($s->b[':p_userid']));
    return true;
}
function oci_num_rows($s) { return $s->n; }
function oci_free_statement($s) { return true; }

pnb_lift_load($STAGE . 'db_connection.php', array('penumbraIsReportOwner', 'penumbraReportGrantMatches', 'penumbraWildcardMatch',
    'penumbraImportGrantScope', 'penumbraImportGrantCovers'));
pnb_lift_load($STAGE . 'manage_imports.php', array('pnbImportMay'));

// The stage block: ahead of the gate, as a function
$src = file_get_contents($STAGE . 'manage_imports.php');
$blk = pnb_cut($src, "if (\$action === 'link') {", "// --- Gate:");
$blk = str_replace(array('exit;', 'http_response_code('), array('return;', 'pnb_http('), $blk);
eval('function pnb_link_stage($action, $_JSON_BODY, $isAdmin, $currentUserKey, $userGrants) {' . "\n" . $blk . "\n}");
// The live block: behind the gate (the gate emulated: admin, or an imports grant)
$lsrc = file_get_contents($LIVE . 'manage_imports.php');
$lblk = pnb_cut($lsrc, "    if (\$action === 'link') {", "    // Unknown action");
$lblk = str_replace(array('exit;', 'http_response_code('), array('return;', 'pnb_http('), $lblk);
eval('function pnb_link_live($action, $_JSON_BODY, $isAdmin, $currentUserKey, $userGrants) {' . "\n"
    . 'if (!$isAdmin && penumbraImportGrantScope($userGrants) === null) { pnb_http(403); echo json_encode(array("status" => "error", "message" => "Access Denied. Admin access required.")); return; }' . "\n"
    . $lblk . "\n}");

function link_run($who, $isAdmin, $grants, $body, $live = false) {
    global $HTTP;
    $HTTP = 200;
    ob_start();
    if ($live) pnb_link_live('link', $body, $isAdmin, $who, $grants); else pnb_link_stage('link', $body, $isAdmin, $who, $grants);
    $out = ob_get_clean();
    $j = json_decode($out, true);
    return array($HTTP, is_array($j) ? $j : $out);
}
$NOG = array();
$BOBG = array('reports' => array(array('pattern' => 'ALICE_RPT')));                      // bob edits alice's report (a report grant)
$DAVEG = array('reports' => array(array('pattern' => 'ALICE_RPT')), 'sql' => array('imports' => array('107')));   // + an imports grant on 107
$BOBIMPG = array('reports' => array(array('pattern' => 'ALICE_RPT')), 'sql' => array('imports' => '*'));            // + every import

// 1. bad input
fresh(); list($c, $j) = link_run('alice', false, $NOG, array('id' => 0, 'report_id' => 10));
ok($c === 400 && $j['status'] === 'error', '400: no import ID', array($c, $j));
// 2. a report the caller may not edit
fresh(); list($c, $j) = link_run('dave', false, $NOG, array('id' => 100, 'report_id' => 10));
ok($c === 403 && count($UPD) === 0, '403: dave may not edit alice\'s report', array($c, $j));
fresh(); list($c, $j) = link_run('root', true, $NOG, array('id' => 111, 'report_id' => 555));
ok($c === 403 && count($UPD) === 0, '403: an administrator, a report that is not there (the link was stored before)', array($c, $j));
// 3. no such import
fresh(); list($c, $j) = link_run('alice', false, $NOG, array('id' => 999, 'report_id' => 10));
ok($c === 404 && $j['message'] === 'Import not found.' && count($UPD) === 0, '404: no such import', array($c, $j));
// 4. already linked to this report: success, nothing written
fresh(); list($c, $j) = link_run('alice', false, $NOG, array('id' => 104, 'report_id' => 10));
ok($c === 200 && $j['linked'] === true && count($UPD) === 0, 'already linked: linked, no UPDATE', array($c, $j));
fresh(); list($c, $j) = link_run('bob', false, $BOBG, array('id' => 104, 'report_id' => 10));
ok($c === 200 && $j['linked'] === true && count($UPD) === 0, 'already linked, asked by an editor who may not write it: linked, no UPDATE', array($c, $j));
// 5. the owner links their own import to their own report
fresh(); list($c, $j) = link_run('alice', false, $NOG, array('id' => 100, 'report_id' => 10));
ok($c === 200 && $j['linked'] === true && count($UPD) === 1 && $UPD[0]['rid'] === 10 && $UPD[0]['id'] === 100 && $UPD[0]['n'] === 1,
   'own import, own report: linked (one UPDATE)', array($c, $j, $UPD));
// 6. owner_has: an editor's own LIST, the report's owner has a LIST
fresh(); list($c, $j) = link_run('bob', false, $BOBG, array('id' => 101, 'report_id' => 10));
ok($c === 200 && $j['linked'] === false && $j['served'] === true && $j['reason'] === 'owner_has' && $j['import_name'] === 'LIST'
   && $j['report_owner'] === 'alice' && count($UPD) === 0, 'owner_has: bob\'s LIST is not linked to alice\'s report (she has a LIST)', array($c, $j));
fresh(); list($c, $j) = link_run('bob', false, $BOBIMPG, array('id' => 101, 'report_id' => 10), true);
ok($c === 200 && count($UPD) === 1 && $UPD[0]['n'] === 1, 'live contrast: bob (imports grant) linked his LIST, and alice\'s readers got bob\'s rows', array($c, $j, $UPD));
fresh(); list($c, $j) = link_run('bob', false, $BOBG, array('id' => 101, 'report_id' => 10), true);
ok($c === 403, 'live contrast: bob with no imports grant was refused at the gate (403)', array($c, $j));
fresh(); list($c, $j) = link_run('root', true, $NOG, array('id' => 111, 'report_id' => 10));
ok($c === 200 && $j['reason'] === 'owner_has' && count($UPD) === 0, 'owner_has: an administrator\'s own LIST, alice\'s report', array($c, $j));
// 7. an editor's own import of a name the owner does not have: linked
fresh(); list($c, $j) = link_run('bob', false, $BOBG, array('id' => 102, 'report_id' => 10));
ok($c === 200 && $j['linked'] === true && count($UPD) === 1 && $UPD[0]['id'] === 102, 'own import, no owner match: linked (bob, no imports grant)', array($c, $j));
// 8. an administrator and another user's import
fresh(); list($c, $j) = link_run('root', true, $NOG, array('id' => 105, 'report_id' => 10));
ok($c === 200 && !empty($j['kept']) && $j['served'] === false && $j['linked_to'] === 'BOB_RPT' && count($UPD) === 0,
   'admin + carol\'s import serving bob\'s report: kept (the impfix #1 rule now reads it for an admin too)', array($c, $j));
fresh(); list($c, $j) = link_run('root', true, $NOG, array('id' => 105, 'report_id' => 10), true);
ok($c === 404 && count($UPD) === 1 && $UPD[0]['n'] === 0, 'live contrast: the admin\'s link of carol\'s import answered 404 (UPDATE filtered by the caller)', array($c, $j));
fresh(); list($c, $j) = link_run('root', true, $NOG, array('id' => 107, 'report_id' => 30));
ok($c === 200 && $j['linked'] === true && count($UPD) === 1 && $UPD[0]['id'] === 107 && $UPD[0]['userfilter'] === false, 'admin + carol\'s unlinked import, carol\'s report: linked', array($c, $j));
// 9. the report owner's import, asked by an editor who may not write it
fresh(); list($c, $j) = link_run('bob', false, $BOBG, array('id' => 100, 'report_id' => 10));
ok($c === 200 && $j['linked'] === false && $j['served'] === true && $j['reason'] === 'owner_name' && !isset($j['import_name']) && !isset($j['owner']) && count($UPD) === 0,
   'owner_name: alice\'s LIST asked by bob', array($c, $j));
// 10. someone else's import
fresh(); list($c, $j) = link_run('bob', false, $BOBG, array('id' => 106, 'report_id' => 10));
ok($c === 200 && $j['linked'] === false && $j['served'] === false && $j['reason'] === 'not_yours' && !isset($j['owner']) && !isset($j['import_name'])
   && $j['owner_has_same'] === true && count($UPD) === 0, 'not_yours: carol\'s LIST, alice has a LIST (owner_has_same)', array($c, $j));
fresh(); list($c, $j) = link_run('bob', false, $BOBG, array('id' => 107, 'report_id' => 10));
ok($c === 200 && $j['reason'] === 'not_yours' && $j['owner_has_same'] === false && count($UPD) === 0, 'not_yours: carol\'s CONLY, alice has none', array($c, $j));
// 11. an imports grant that covers it
fresh(); list($c, $j) = link_run('dave', false, $DAVEG, array('id' => 107, 'report_id' => 10));
ok($c === 200 && $j['linked'] === true && count($UPD) === 1 && $UPD[0]['id'] === 107, 'grant-covered (dave, imports grant on 107): linked', array($c, $j));
fresh(); list($c, $j) = link_run('dave', false, $DAVEG, array('id' => 106, 'report_id' => 10));
ok($c === 200 && $j['reason'] === 'not_yours' && count($UPD) === 0, 'not covered by the grant: not_yours', array($c, $j));
// 12. unlink
fresh(); list($c, $j) = link_run('bob', false, $BOBG, array('id' => 100));
ok($c === 403 && count($UPD) === 0, 'unlink of an import the caller may not write: 403', array($c, $j));
fresh(); list($c, $j) = link_run('alice', false, $NOG, array('id' => 104));
ok($c === 200 && $j['linked'] === false && $j['message'] === 'Import unlinked.' && count($UPD) === 1 && $UPD[0]['rid'] === null, 'unlink by its owner', array($c, $j));
fresh(); list($c, $j) = link_run('alice', false, $NOG, array('id' => 104, 'report_id' => 'ALICE_RPT'));
ok($c === 200 && $UPD[0]['rid'] === null, 'a short id sent as report_id is no report: an unlink (impfix6, unchanged)', array($c, $j));
// 13. the impfix #1 kept rule for the caller's own imports
fresh(); list($c, $j) = link_run('alice', false, $NOG, array('id' => 108, 'report_id' => 10));
ok($c === 200 && !empty($j['kept']) && $j['served'] === true && $j['linked_to'] === 'BOB_RPT' && count($UPD) === 0, 'own import serving bob\'s report: kept, served by name', array($c, $j));
fresh(); list($c, $j) = link_run('alice', false, $NOG, array('id' => 109, 'report_id' => 10));
ok($c === 200 && $j['linked'] === true && count($UPD) === 1, 'own import linked to a deleted report: linked', array($c, $j));
fresh(); list($c, $j) = link_run('alice', false, $NOG, array('id' => 110, 'report_id' => 10));
ok($c === 200 && $j['linked'] === true && count($UPD) === 1, 'own import linked to the owner\'s other report: linked', array($c, $j));
// 14. case and spaces in the user keys
fresh(); list($c, $j) = link_run(' ALICE ', false, $NOG, array('id' => 100, 'report_id' => 10));
ok($c === 200 && $j['linked'] === true && count($UPD) === 1, 'user key case and spaces', array($c, $j));
// 15. the UPDATE found no row (a delete in between)
fresh(); $FORCE0 = true; list($c, $j) = link_run('alice', false, $NOG, array('id' => 100, 'report_id' => 10));
ok($c === 404 && $j['message'] === 'Import not found.', 'UPDATE changed no row: 404', array($c, $j));
// 15b. Save As by a non-owner: bob's copy (report 40, bob's) of alice's report
fresh(); list($c, $j) = link_run('bob', false, $NOG, array('id' => 100, 'report_id' => 40));
ok($c === 200 && $j['reason'] === 'not_yours' && !isset($j['owner']) && !isset($j['import_name']) && $j['owner_has_same'] === true && count($UPD) === 0,
   'Save As by bob: alice\'s LIST is not linked to his copy; it reads his own LIST (owner_has_same)', array($c, $j));
fresh(); list($c, $j) = link_run('bob', false, $NOG, array('id' => 101, 'report_id' => 40));
ok($c === 200 && $j['linked'] === true && count($UPD) === 1 && $UPD[0]['rid'] === 40, 'Save As by bob: his own LIST links to his copy', array($c, $j));
fresh(); list($c, $j) = link_run('bob', false, $NOG, array('id' => 100, 'report_id' => 40), true);
ok($c === 403, 'live contrast: the same link from bob (no imports grant) was refused at the gate', array($c, $j));
// 16. the owner-has query runs only when it decides something
fresh(); link_run('alice', false, $NOG, array('id' => 100, 'report_id' => 10));
$n = 0; foreach ($Q as $q) if (strpos($q, 'SELECT ID FROM PENUMBRA_IMPORTS WHERE UPPER(TRIM(USER_ID))') !== false) $n++;
ok($n === 0 && count($Q) === 2, 'own report: two reads (report, import), no owner-has lookup', $Q);
done();
