<?php
// query.php (stage): the report editor's run block (above the primary import path) and the ref loop's live-tag filter.
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}query.php + {$STAGE}db_connection.php\n";
ini_set('error_log', __DIR__ . '/t_qed.log');
@unlink(__DIR__ . '/t_qed.log');
function penumbraReportTagsOf($sid) { return array(); }

$ROWS = array(   // what penumbraReportImportRefs' one SELECT answers for report 10 (owner alice): linked first, then hers by name
    array('ID' => 104, 'IMPORT_NAME' => 'LINKED', 'REPORT_ID' => 10),
    array('ID' => 100, 'IMPORT_NAME' => 'LIST', 'REPORT_ID' => null),
    array('ID' => 102, 'IMPORT_NAME' => 'UNREAD', 'REPORT_ID' => null),
);
$QTHROW = false; $QN = 0;
function queryViaOci8($sql, $binds = array()) { global $ROWS, $QTHROW, $QN; $QN++; if ($QTHROW) throw new Exception('ORA-12170 timeout'); return $ROWS; }
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraImportTagSpans', 'penumbraImportTagNames', 'penumbraReportImportRefs',
    'penumbraReportGrantMatches', 'penumbraWildcardMatch'));
$src = file_get_contents($STAGE . 'query.php');
$blk = pnb_cut($src, "    // (2026-12-04, impfix7) A report EDITOR's own run of the report", "    // Primary path: server-side persisted imports");
eval('function pnb_qed($isAdmin, $pnbSavedSql, $permRow, $is_owner, $penumbraAuthShortId, $userGrants, $query_template) {' . "\n" . $blk . "\n}");

$SQL = "SELECT * FROM [IMPORT; name=LIST] l JOIN [IMPORT; name=linked;] k ON 1=1 JOIN [IMPORT; name=NEWNAME] n ON 1=1\n-- [IMPORT; name=UNREAD]";
function qed($isAdmin, $saved, $permRow, $isOwner, $sid, $grants, $refs, $inline, $sql = null) {
    global $SQL, $QN;
    $QN = 0;
    $GLOBALS['pnbReportImportIds'] = array();
    $_POST = array();
    if ($refs !== null) $_POST['importRefs'] = json_encode($refs);
    if ($inline !== null) $_POST['importData'] = json_encode($inline);
    pnb_qed($isAdmin, $saved, $permRow, $isOwner, $sid, $grants, $sql === null ? $SQL : $sql);
    return array(isset($_POST['importRefs']) ? json_decode($_POST['importRefs'], true) : null,
                 isset($_POST['importData']) ? json_decode($_POST['importData'], true) : null);
}
$P = array('ID' => 10);
$REFS = array('list' => 555, 'NEWNAME' => 7);                       // the editor's page: their own LIST (555), a new name
$INL = array('LIST' => array(array('A' => 1)), 'OTHER' => array(array('B' => 2)));
$BOBG = array('reports' => array(array('pattern' => 'ALICE_RPT')));

// The owner's own (edited) run
list($r, $d) = qed(false, array(), $P, true, 'ALICE_RPT', array(), $REFS, $INL);
ok($r === array('NEWNAME' => 7, 'LINKED' => 104, 'LIST' => 100), 'owner: LIST -> her import by name, LINKED -> the linked one, NEWNAME stays the page\'s', $r);
ok($d === array('OTHER' => array(array('B' => 2))), 'owner: the inline LIST copy is dropped (the server\'s pick wins), other inline data stays', $d);
ok(array_keys($GLOBALS['pnbReportImportIds']) === array(104, 100), 'owner: those IDs pass the import guard', $GLOBALS['pnbReportImportIds']);
// A report-grant editor
list($r, $d) = qed(false, array(), $P, false, 'ALICE_RPT', $BOBG, $REFS, null);
ok($r === array('NEWNAME' => 7, 'LINKED' => 104, 'LIST' => 100) && $d === null, 'grant editor: the report\'s imports, not bob\'s LIST', array($r, $d));
// Only inline data was sent: it goes, the refs come in
list($r, $d) = qed(false, array(), $P, true, 'ALICE_RPT', array(), null, array('LIST' => array(array('A' => 1))));
ok($r === array('LINKED' => 104, 'LIST' => 100) && $d === null && !isset($_POST['importData']), 'inline only: refs added, importData unset', array($r, $d));
// Not applied: a viewer, a saved run, an administrator, an unsaved report
list($r, $d) = qed(false, array(), $P, false, 'ALICE_RPT', array(), $REFS, $INL);
ok($r === $REFS && $d === $INL && $QN === 0, 'viewer: unchanged, no query', array($r, $d));
list($r, $d) = qed(false, array('run' => true), $P, true, 'ALICE_RPT', array(), $REFS, $INL);
ok($r === $REFS && $d === $INL && $QN === 0, 'saved run (resolved earlier, after the OPEN audit row): unchanged', array($r, $d));
list($r, $d) = qed(true, array(), $P, false, 'ALICE_RPT', array(), $REFS, $INL);
ok($r === $REFS && $d === $INL && $QN === 0, 'administrator: unchanged (the page\'s pick)', array($r, $d));
list($r, $d) = qed(false, array(), array(), true, '', array(), $REFS, $INL);
ok($r === $REFS && $d === $INL && $QN === 0, 'no saved report: unchanged', array($r, $d));
// The report has no import for any name the SQL uses
list($r, $d) = qed(false, array(), $P, true, 'ALICE_RPT', array(), $REFS, $INL, "SELECT * FROM [IMPORT; name=NEWNAME] n");
ok($r === $REFS && $d === $INL && $QN === 1, 'no report import for its names: the page\'s refs stand', array($r, $d));
// The lookup fails: the run goes on with the page's refs, and the log says why
$QTHROW = true;
list($r, $d) = qed(false, array(), $P, true, 'ALICE_RPT', array(), $REFS, $INL);
$QTHROW = false;
$log = (string)@file_get_contents(__DIR__ . '/t_qed.log');
ok($r === $REFS && $d === $INL && strpos($log, 'could not be read for an editor\'s run: ORA-12170 timeout') !== false, 'lookup error: unchanged, logged', $log);
// Malformed refs from the page
list($r, $d) = qed(false, array(), $P, true, 'ALICE_RPT', array(), null, null);
ok($r === array('LINKED' => 104, 'LIST' => 100) && $d === null, 'no refs or data sent: the report\'s refs', array($r, $d));

// The ref loop's filter: only refs a LIVE tag names (the line sits first in the loop)
$loopHead = pnb_cut($src, "            \$_impLive = array();", "                \$dbId = (int)\$dbId;");
ok(strpos($loopHead, "foreach (\$importRefs as \$importName => \$dbId) {\n                if (!isset(\$_impLive[strtoupper(trim((string)\$importName))])) continue;") !== false,
   'the filter is the loop\'s first statement');
$_impLive = array(); foreach (penumbraImportTagNames($SQL) as $nm) $_impLive[$nm] = true;
$kept = array();
foreach (array('list' => 1, ' LINKED ' => 2, 'UNREAD' => 3, 'NEWNAME' => 4, 'GONE' => 5) as $importName => $dbId) {
    if (!isset($_impLive[strtoupper(trim((string)$importName))])) continue;
    $kept[] = $importName;
}
ok($kept === array('list', ' LINKED ', 'NEWNAME'), 'refs kept: the live names (any case/space); not UNREAD (commented out) or GONE', $kept);
done();
