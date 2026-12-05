<?php
// resolveImportDataTags: time and output, stage vs live, on big imports (the auto-quote pass now checks comments and
// q-literals at each '-', '/', q and n of a bare SQL segment).
require __DIR__ . '/lift.php';
echo "APP under test: {$STAGE}shared_logic.php + {$STAGE}db_connection.php (contrast: {$LIVE}shared_logic.php)\n";
class PenumbraClobBind { public $data; public function __construct($d) { $this->data = (string)$d; } }
define('PENUMBRA_IMPORT_MAX_ROWS', 50000); define('PENUMBRA_IMPORT_REQUEST_MAX_ROWS', 100000); define('PENUMBRA_IMPORT_JSON_MIN_BYTES', 524288);
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraImportTagSpans', 'penumbraImportTagNames'));
pnb_lift_load($STAGE . 'shared_logic.php', array('resolveImportDataTags', 'extractSubqueryTags', 'penumbraTagCloseAt', 'penumbraSubqueryTagFields',
    'penumbraOracleLiteralBody', 'penumbraCutNestedJson', 'penumbraUtf8SafeCut', 'penumbraNormalizeUtf8', 'penumbraBuildOracleJsonRowset',
    'penumbraSubqueryTransportPref', 'penumbraByteSafeChunks', 'penumbraImportAutoQuoteIsColumn'));
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraImportColumnIsNumeric', 'penumbraNumToSql'));
// (2026-12-04, impfix8) the auto-quote pass asks penumbraImportQualifiers; a file from before it has none
if (strpos(file_get_contents($STAGE . 'shared_logic.php'), 'function penumbraImportQualifiers(') !== false) pnb_lift_load($STAGE . 'shared_logic.php', array('penumbraImportQualifiers'));
pnb_lift_load($LIVE . 'shared_logic.php', array('resolveImportDataTags'), array('resolveImportDataTags' => 'resolveImportDataTags_LIVE'));

function timed($fn, $sql, $data, $withBinds) {
    $b = array();
    $t0 = microtime(true);
    try { if ($withBinds) $fn($sql, $data, 'oracle', null, $b); else $fn($sql, $data, 'oracle'); }
    catch (Exception $e) { return array('EXCEPTION: ' . $e->getMessage(), 0, $b); }
    return array($sql, (microtime(true) - $t0) * 1000, $b);
}
$rows = array();
for ($k = 0; $k < 20000; $k++) {
    $rows[] = array('UNITY_ID' => 'user' . $k, 'NAME' => "Name n-$k / q'x", 'DEPT' => 'Dept ' . ($k % 40), 'NOTE' => 'none -- not a comment', 'AMOUNT' => (string)($k * 3), 'CODE' => sprintf('%05d', $k));
}
$sql = "SELECT i.UNITY_ID, i.NAME, NOTE, CODE FROM [IMPORT; name=BIG] i -- the PI's list\nWHERE i.DEPT <> 'Name Change' AND AMOUNT > 10 /* n/q */";
foreach (array(false => 'literal lane (no bind pool)', true => 'JSON lane (bind pool)') as $withBinds => $label) {
    list($rl, $tl, $bl) = timed('resolveImportDataTags_LIVE', $sql, array('BIG' => $rows), (bool)$withBinds);
    list($rs, $ts, $bs) = timed('resolveImportDataTags', $sql, array('BIG' => $rows), (bool)$withBinds);
    printf("  %s: %d bytes; live %.0f ms, stage %.0f ms\n", $label, strlen($rs), $tl, $ts);
    // The only difference is the comment / literal handling at the end of the statement: the data part is identical
    // bind names carry a per-request counter (:sq1doc, then :sq2doc for the second resolver called): numbered alike here
    $rl = preg_replace('/:sq[0-9]+/', ':sqN', $rl); $rs = preg_replace('/:sq[0-9]+/', ':sqN', $rs);
    $nb = function ($b) { $o = array(); foreach ($b as $k => $v) $o[preg_replace('/^:sq[0-9]+/', ':sqN', $k)] = $v; return $o; };
    $bl = $nb($bl); $bs = $nb($bs);
    $cut = strpos($rs, ' i -- the PI');
    ok($cut !== false && substr($rs, 0, $cut) === substr($rl, 0, $cut), "$label: everything before the comment is byte-identical to live");
    ok(strpos($rs, "WHERE i.\"DEPT\" <> 'Name Change'") !== false || strpos($rs, "WHERE i.DEPT <> 'Name Change'") !== false,
       "$label: the literal after the comment is intact", substr($rs, -160));
    ok(strpos($rl, "'\"NAME\" Change'") !== false, "$label: live quoted NAME inside the literal (the bug)", substr($rl, -160));
    ok($ts < max(3 * $tl, $tl + 400), sprintf('%s: stage time within bounds (%.0f vs %.0f ms)', $label, $ts, $tl));
    ok($bs == $bl, "$label: same binds");
}
done();
