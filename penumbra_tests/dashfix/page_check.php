<?php
// dashfix 9 and 18: dashboard.php's own loading block, cut out by its markers and run with stand-ins. php -n page_check.php <dashboard.php>
$src = file_get_contents($argv[1]);
$a = strpos($src, '$dash = null;        // meta row'); $b = strpos($src, '// (2026-11-27, tagfix 2) The tag vocabulary', $a);
if ($a === false || $b === false) { echo "FAIL markers\n"; exit(1); }
$block = substr($src, $a, $b - $a);
class St { public $r; function bindValue() {} function execute() {} function fetch() { return $this->r; } function fetchAll() { return array(); } }
class Cn { function prepare() { global $MODE; if ($MODE === 'notable') throw new Exception('SQLSTATE: ORA-00942: table or view does not exist'); if ($MODE === 'timeout') throw new Exception('ORA-12170: connect timeout');
    $s = new St; $s->r = $MODE === 'nosuch' ? false : array('ID' => 1, 'SHORT_ID' => 'demo', 'TITLE' => 'T', 'OWNER_ID' => 'x', 'AUTHORIZED' => 'x'); return $s; } }
function getConnectionForTable() { global $MODE; return $MODE === 'nodb' ? null : new Cn; }
function penumbraIsReportOwner() { return true; } function checkAuthorization() { return true; } function penumbraDashboardTagsSqlOf() { return ''; } function penumbraReportTagsClean($x) { return $x; }
function readClobViaOci8() { global $MODE; if ($MODE === 'clobthrows') throw new Error('oci'); return array('good' => '{"tiles":[]}', 'clobnull' => null, 'cut' => '{"tiles":[{"id"')[$MODE]; }
function logPenumbraAudit() {}
ini_set('error_log', 'NUL'); $bad = 0;
foreach (array('good' => array(true, false, 1, 200), 'nosuch' => array(false, false, 0, 200), 'notable' => array(false, false, 0, 200), 'timeout' => array(false, true, 0, 503), 'nodb' => array(false, true, 0, 503),
               'clobnull' => array(true, false, 0, 200), 'clobthrows' => array(true, false, 0, 200), 'cut' => array(true, false, 0, 200)) as $MODE => $want) {
    http_response_code(200); $short_id = 'demo'; $isAdmin = true; $noadm = false; $currentUserKey = 'x'; $user_ouc = ''; $heldTags = array(); $userGrants = array(); $dashLoadFailed = null;
    try { eval($block); $got = array((bool)$dash, (bool)$dashLoadFailed, $dashState === 'null' ? 0 : 1, http_response_code()); } catch (Throwable $e) { $got = array('threw ' . $e->getMessage()); }
    $ok = $got === $want; if (!$ok) $bad++;
    fwrite(STDERR, ($ok ? 'PASS ' : 'FAIL ') . 'page: ' . $MODE . ($ok ? '' : ' ' . json_encode($got)) . "\n");
}
exit($bad ? 1 : 0);
