<?php
/* db_connection.php for the lab: the made-up campus behind the app's own rules, an audit that goes to a file, no Oracle. */
define('PENUMBRA_DB_CONNECTION_INCLUDED', true);
if (!function_exists('openssl_random_pseudo_bytes')) { function openssl_random_pseudo_bytes($n) { return random_bytes($n); } }
require_once __DIR__ . '/pnblift_path.php';
$LAB_APP = getenv('LAB_APP'); $LAB_OUT = getenv('LAB_OUT');
$currentUserKey = is_file("$LAB_OUT/USER") ? trim(file_get_contents("$LAB_OUT/USER")) : 'adm';
$isAdmin = $currentUserKey !== '' && !is_file("$LAB_OUT/NOADMIN");
$allowedUsers = array('adm', 'owner2');
$config = array('maintenance_state_dir' => $LAB_OUT, 'notice_state_file' => "$LAB_OUT/penumbra_notice.json", 'allowed_tables' => array('ieprd' => 1, 'fin' => 1),
    'user_grants' => array('JDoe' => array(array('reports' => 'ORI_*')), 'bob' => array(array('tag' => 'FINANCE')), 'cat' => array(array('sql' => 'fin'), array('sql' => 'ieprd', 'tables' => array('PEOPLE')))));
$oracleTableNames = array('PEOPLE', 'AWARDS', 'PROPOSALS'); $finTableNames = array('LEDGER'); $hrTableNames = array('JOBS'); $pinsTableNames = array(); $infoEdTableNames = array('PROTOCOLS');
$_SERVER += $currentUserKey === 'adm' ? array('HTTP_SHIB_GIVENNAME' => 'Ada', 'HTTP_SHIB_SN' => 'Min', 'HTTP_SHIB_MAIL' => 'adm@ncsu.edu') : array();
$LAB_L = "$LAB_OUT/lifted_" . md5($LAB_APP . filemtime("$LAB_APP/db_connection.php")) . '.json';   // lifting starts Python: once is enough
if (!is_file($LAB_L)) file_put_contents($LAB_L, json_encode(pnb_lift("$LAB_APP/db_connection.php", array('penumbraWildcardMatch', 'penumbraReportPatternTooBroad', 'penumbraNormalizeGrants', 'penumbraAuthListIsPublic', 'penumbraParseSchedulerRecipients',
    'penumbraUnityEmail', 'penumbraAsPersonEmail', 'penumbraSystemShortIds', 'penumbraToolShortIds', 'penumbraToolPages', 'penumbraSessionStart', 'penumbraDenyUnauthenticated'))));
foreach (json_decode(file_get_contents($LAB_L), true) as $c) eval($c);
if (!defined('PENUMBRA_HOME_SHORT_ID')) define('PENUMBRA_HOME_SHORT_ID', '__HOME__');
function penumbraExtractReportTables($j) { $s = json_decode($j, true); preg_match_all('/\b(?:FROM|JOIN)\s+([A-Z0-9_]+)/i', $s['query'], $m); return $m[1]; }
function penumbraExtractSqlTables($q) { return array(); }
require_once __DIR__ . '/lab_campus.php';
if (is_file("$LAB_OUT/MOVED")) $W->exec("UPDATE PENUMBRA_PEOPLE SET EMAIL = 'jane.doe@ncsu.edu' WHERE UNITY_ID = 'jdoe'");
function queryViaOci8($sql, $binds = array()) { if (is_file(getenv('LAB_OUT') . '/DBDOWN')) throw new Exception('ORA-12541: no listener'); return w_query($sql, $binds); }
class LabConn { public function query($sql) { global $W; return $W->query(str_replace('SYSDATE', sprintf('%.6f', w_day(W_NOW)), $sql)); } public function prepare($sql) { global $W; return $W->prepare($sql); } }
function getConnectionForTable($t) { return is_file(getenv('LAB_OUT') . '/DBDOWN') ? null : new LabConn(); }
function logPenumbraAudit($rid, $action, $before, $after, $message = null, $extra = null) { if (is_file(getenv('LAB_OUT') . '/NOLOG')) return null; return file_put_contents(getenv('LAB_OUT') . '/audit.txt', json_encode(array($rid, $action, $before, $after, $message), JSON_UNESCAPED_SLASHES) . "\n", FILE_APPEND); }
