<?php
// penumbraReportImportRefs (stage) with a stubbed queryViaOci8; the live one (renamed _LIVE) for contrast.
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}db_connection.php (contrast: {$LIVE}db_connection.php)\n";
$CALLS = array();
$ROWS = array();   // what the one SELECT answers, in its ORDER BY order (linked first, then newest)
function queryViaOci8($sql, $binds = array()) { global $CALLS, $ROWS; $CALLS[] = array($sql, $binds); return $ROWS; }
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraImportTagSpans', 'penumbraImportTagNames', 'penumbraReportImportRefs'));
pnb_lift_load($LIVE . 'db_connection.php', array('penumbraReportImportRefs'), array('penumbraReportImportRefs' => 'penumbraReportImportRefs_LIVE'));

$RID = 77;
$ROWS = array(
    array('ID' => 1, 'IMPORT_NAME' => 'BUDGET_FY25', 'REPORT_ID' => 77),    // linked, the SQL no longer reads it
    array('ID' => 2, 'IMPORT_NAME' => 'BUDGET_FY26', 'REPORT_ID' => 77),    // linked, read
    array('ID' => 3, 'IMPORT_NAME' => 'OWNIMP', 'REPORT_ID' => null),       // the owner's, read by name
    array('ID' => 4, 'IMPORT_NAME' => 'OTHER', 'REPORT_ID' => 99),          // the owner's, not read
    array('ID' => 5, 'IMPORT_NAME' => 'COMMENTED', 'REPORT_ID' => null),    // the owner's, named in a comment only
    array('ID' => 6, 'IMPORT_NAME' => 'OWNIMP', 'REPORT_ID' => null),       // an older OWNIMP: the first one wins
);
$sql = "SELECT * FROM [IMPORT; name=BUDGET_FY26;] b JOIN [IMPORT; name=ownimp] o ON 1=1\n-- JOIN [IMPORT; name=COMMENTED] c ON 1=1\n";

$GLOBALS['pnbReportImportIds'] = array();
$r = penumbraReportImportRefs($RID, $sql);
ok($r === array('BUDGET_FY26' => 2, 'OWNIMP' => 3), 'stage: the linked import the SQL reads + the owner\'s by name; not FY25 (linked, unread), not the commented one', $r);
ok(array_keys($GLOBALS['pnbReportImportIds']) === array(2, 3), 'stage: only those IDs pass the import guard', array_keys($GLOBALS['pnbReportImportIds']));
ok(count($CALLS) === 1 && $CALLS[0][1] === array(':rid' => 77, ':rid2' => 77, ':rid3' => 77), 'stage: one query, as before');

$GLOBALS['pnbReportImportIds'] = array();
$rl = penumbraReportImportRefs_LIVE($RID, $sql);
ok(isset($rl['BUDGET_FY25']) && isset($rl['COMMENTED']), 'live: FY25 came with it (linked, unread), and the commented tag counted', $rl);
$sql2 = "SELECT * FROM [IMPORT; name=OWNIMP;] o";
$GLOBALS['pnbReportImportIds'] = array();
$r = penumbraReportImportRefs($RID, $sql2);
$rl = penumbraReportImportRefs_LIVE($RID, $sql2);
ok($r === array('OWNIMP' => 3) && !isset($rl['OWNIMP']) && isset($rl['BUDGET_FY25']),
   'name=X; on an unlinked owner\'s import: stage reads it, live missed it ("X;") and brought both linked ones instead', array($r, $rl));

$CALLS = array();
$GLOBALS['pnbReportImportIds'] = array();
$r = penumbraReportImportRefs($RID, "SELECT 1 FROM dual -- [IMPORT; name=BUDGET_FY25]");
ok($r === array() && count($CALLS) === 0 && $GLOBALS['pnbReportImportIds'] === array(), 'stage: no live tag = nothing, and no query');
ok(penumbraReportImportRefs(0, $sql) === array() && penumbraReportImportRefs(-1, $sql) === array(), 'no report number = nothing');
$ROWS = array(array('ID' => 9, 'IMPORT_NAME' => '2024', 'REPORT_ID' => null));
$r = penumbraReportImportRefs($RID, "SELECT * FROM [IMPORT; name=2024] y");
ok(isset($r['2024']) && $r['2024'] === 9, 'a numeric import name', $r);
done();
