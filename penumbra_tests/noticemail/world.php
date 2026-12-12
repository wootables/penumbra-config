<?php
/**
 * The made-up campus the noticemail suite asks its questions of: SQLite behind the Oracle SQL the app really sends, so
 * a WHERE clause is run, not matched. A TIMESTAMP is a number of days; the five Oracle words the engine uses (SYSDATE,
 * TRUNC, TO_DATE, TO_CHAR, and TRIM on a padded column) are given to SQLite. A bind the SQL does not use is refused, as
 * Oracle does (ORA-01036). NOW is fixed: 2026-06-15 10:00.
 */
define('W_NOW', mktime(10, 0, 0, 6, 15, 2026));
$W_SQL = array();      // every statement asked
$W_FAIL = '';          // a piece of SQL that answers with an error, as a database that is down would

function w_day($ts) { return gregoriantojd_((int)date('n', $ts), (int)date('j', $ts), (int)date('Y', $ts)) + ((int)date('G', $ts) * 60 + (int)date('i', $ts)) / 1440; }
function gregoriantojd_($m, $d, $y) { $a = intdiv(14 - $m, 12); $y2 = $y + 4800 - $a; $m2 = $m + 12 * $a - 3; return $d + intdiv(153 * $m2 + 2, 5) + 365 * $y2 + intdiv($y2, 4) - intdiv($y2, 100) + intdiv($y2, 400) - 32045; }
function w_date($n) { $j = (int)floor((float)$n) - gregoriantojd_(1, 1, 2000); return date('Y-m-d', strtotime("2000-01-01 12:00 +$j days")); }
/** "12 days before now, at this hour" as the column stores it. */
function w_ago($days, $h = 10, $i = 0) { return w_day(mktime($h, $i, 0, 6, 15 - $days, 2026)); }

$W = new Pdo\Sqlite('sqlite::memory:');
$W->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$W->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
$mk = array($W, 'createFunction');
call_user_func($mk, 'TRUNC', function ($n) { return floor((float)$n); }, 1);
call_user_func($mk, 'TO_DATE', function ($s, $f) { $p = explode('-', $s); return gregoriantojd_((int)$p[1], (int)$p[2], (int)$p[0]); }, 2);
call_user_func($mk, 'TO_CHAR', function ($n, $f) { return $n === null ? null : (is_numeric($n) ? w_date($n) : (string)$n); }, 2);
$W->exec('PRAGMA case_sensitive_like = ON');   // as Oracle
$W->exec('CREATE TABLE PENUMBRA_REPORTS (ID INTEGER, SHORT_ID TEXT, TITLE TEXT, OWNER_ID TEXT, AUTHORIZED TEXT, UPDATED_AT TEXT, STATE_DATA TEXT)');
$W->exec('CREATE TABLE PENUMBRA_REPORT_TAGS (REPORT_ID INTEGER, TAG TEXT)');
$W->exec('CREATE TABLE PENUMBRA_AUDIT (USER_ID TEXT, ACTION TEXT, TIMESTAMP REAL, REPORT_ID INTEGER, SOURCE_DATA TEXT)');
$W->exec('CREATE TABLE PENUMBRA_SCHEDULED_TASKS (ID INTEGER, REPORT_ID TEXT, TASK_TYPE TEXT, IS_ACTIVE INTEGER, RECIPIENTS TEXT, OPTIONS TEXT)');
$W->exec('CREATE TABLE PENUMBRA_PEOPLE_TAGS (EMPLID TEXT, TAG TEXT)');
$W->exec('CREATE TABLE PENUMBRA_PEOPLE (EMPLID TEXT, UNITY_ID TEXT, EMAIL TEXT, FIRST_NAME TEXT, LAST_NAME TEXT, OUC TEXT, DEPT_NAME TEXT, ACTIVE INTEGER,
          JOB_TITLE TEXT, KIND TEXT, PI_ELIGIBLE INTEGER, EMPL_CLASS TEXT, EMPL_CLASS_DESCR TEXT, LAST_SEEN REAL)');
$ins = function ($t, array $rows) use ($W) { foreach ($rows as $r) { $st = $W->prepare("INSERT INTO $t VALUES (" . implode(',', array_fill(0, count($r), '?')) . ')'); $st->execute($r); } };

$ins('PENUMBRA_REPORTS', array(
    array(1, 'budget    ', 'Budget <b>by</b> college', 'Owner1 ', 'public', '2026-06-01 09:00:00', ''),
    array(2, 'BUDGET    ', 'The other budget', 'owner2', 'jdoe, 1401', '2026-06-01 09:00:00', ''),
    array(3, 'ORI_awards', 'Awards', 'owner1', 'Jane Doe <jane_doe@ncsu.edu>, ext@duke.edu,  adminonly', '2026-06-01 09:00:00', ''),
    array(4, 'ORI_props ', 'Proposals', 'SYSTEM', '17', '2026-06-01 09:00:00', ''),
    array(5, 'lonely    ', 'Nobody opens this', 'gone1', '140, 14010, Public Affairs, 1401011', '2026-06-01 09:00:00', ''),   // which lets nobody in
    array(90, '__HOME__  ', 'Home', '__SYSTEM__', 'adminonly', '2026-06-01 09:00:00', ''),
    array(91, 'penumbra_log', 'Log', '__SYSTEM__', 'adminonly', '2026-06-01 09:00:00', ''),
));
$ins('PENUMBRA_REPORT_TAGS', array(array(1, 'FINANCE'), array(3, 'FINANCE'), array(3, 'AWARDS'), array(4, 'AWARDS')));
$P = function ($e, $u, $m, $f, $l, $o, $d, $on, $t = 'Analyst', $k = 'person', $pi = 0, $c = 'SPA', $cd = 'SHRA', $seen = 1.0) { return array($e, $u, $m, $f, $l, $o, $d, $on, $t, $k, $pi, $c, $cd, $seen); };
$ins('PENUMBRA_PEOPLE', array(
    $P('E1', 'jdoe', 'jane_doe@ncsu.edu', 'Jane', 'Doe', '140101', 'Electrical Engineering', 1, 'Associate Professor', 'person', 1, 'EFX', 'Faculty'),
    $P('E2', 'bob', 'bob@ncsu.edu', 'Bob', 'Roe', '140201', 'Civil Engineering', 1, 'Research Professor', 'person', 1, 'EFX', 'Faculty'),
    $P('E2b', 'bob', 'bob@ncsu.edu', 'Robert', 'Roe', '990101', 'An old job', 0),
    $P('E3', 'cat', 'cat@ncsu.edu', 'Cat', 'Abel', '170101', 'Physics', 1, '100% Grant_Analyst'),
    $P('E4', 'gone1', 'gone1@ncsu.edu', 'Gil', 'Gone', '170101', 'Physics', 0),
    $P('E5', 'gone2', 'gone2@ncsu.edu', 'Gia', 'Gone', '170101', 'Physics', 0),
    $P('E6', null, 'nou@ncsu.edu', 'Nell', 'Outis', '060101', 'Research Office', 1),
    $P('E7', 'owner1', 'owner1@ncsu.edu', 'Olive', 'Owner', '060101', 'Research Office', 1),
    $P('E8', 'adm', 'adm@ncsu.edu', 'Ada', 'Min', '510101', 'OIT', 1),
    $P('E9', 'twin1', 'shared@ncsu.edu', 'Tom', 'Twin', '510102', 'OIT Two', 1),
    $P('E10', 'twin2', 'shared@ncsu.edu', 'Tim', 'Twin', '510102', 'OIT Two', 1),
    $P('G1', null, 'ori-list@ncsu.edu', 'ORI list', null, '*', 'Research', 1, null, 'group', 0, null, null),
    $P('X1', null, 'ext@duke.edu', 'Ed', 'Extern', null, null, 1, null, 'mailbox', 0, null, null),
));
$ins('PENUMBRA_PEOPLE_TAGS', array(array('E1', 'PREAWARD'), array('E4', 'PREAWARD'), array('G1', 'PREAWARD'), array('E3', 'POSTAWARD')));
$dash = '{"message":"via dashboard execs","ref":"x"}';
$ins('PENUMBRA_AUDIT', array(
    array('jdoe', 'OPEN', w_ago(3), 1, null), array('JDOE ', 'OPEN', w_ago(40), 1, null),
    array('bob', 'OPEN', w_ago(89, 0, 5), 1, null),      // the first minutes of the 90th day back, today counted
    array('cat', 'OPEN', w_ago(90, 23, 55), 1, null),    // the last minutes of the day before that
    array('stud', 'OPEN', w_ago(10), 3, $dash),          // not in the directory; saw it on a dashboard
    array('gone2', 'OPEN', w_ago(20), 4, null), array('gone1', 'OPEN', w_ago(300), 4, null),
    array('owner1', 'OPEN', w_ago(0, 9, 30), 2, null), array('homer', 'OPEN', w_ago(1), 90, null), array('adm', 'OPEN', w_ago(2), 90, null),   // the home page
    array('SCHEDULER', 'OPEN', w_ago(1), 1, null), array('DEV_API', 'OPEN', w_ago(1), 1, null), array('zzp1adm', 'OPEN', w_ago(1), 1, null),
    array('bob', 'UPDATE', w_ago(1), 3, null), array(null, 'OPEN', w_ago(1), 1, null),
    array('late', 'OPEN', w_ago(1, 9, 0), null, null),   // a report since deleted (the key empties it); 25 hours ago
));
$ins('PENUMBRA_SCHEDULED_TASKS', array(
    array(1, 'budget    ', 'EMAIL', 1, 'bob; Cat Abel <cat@ncsu.edu>, not-an-address', '{"subscriptions_enabled":true,"subscribers":[{"uid":"jdoe","email":"jane_doe@ncsu.edu"},{"uid":"stud","email":"stud@ncsu.edu"}],"suppressed":["cat@ncsu.edu"]}'),
    array(2, '3', 'EMAIL', 1, 'owner1@ncsu.edu', '{"subscriptions_enabled":false,"subscribers":[{"uid":"bob","email":"bob@ncsu.edu"}]}'),   // an old row: the number
    array(3, 'ORI_props', 'EMAIL', 0, 'twin1@ncsu.edu', ''), array(4, 'ORI_props', 'SNAPSHOT', 1, 'twin2@ncsu.edu', ''),
    array(5, 'budget', 'EMAIL', 1, 'adm@ncsu.edu', '{"_test_run_transient":1}'), array(6, 'budget', 'EMAIL', 1, 'adm@ncsu.edu', '{"_test_run_revert_disable":1}'),
    array(7, 'BUDGET', 'EMAIL', 1, 'gone2@ncsu.edu', null), array(8, 'DELETED', 'EMAIL', 1, 'twin1@ncsu.edu', null),   // its report is gone, so it mails nobody
));

/** One read, as queryViaOci8 answers it. */
function w_query($sql, $binds = array())
{
    global $W, $W_SQL, $W_FAIL;
    $W_SQL[] = $sql;
    if ($W_FAIL !== '' && strpos($sql, $W_FAIL) !== false) throw new Exception('ORA-03113: end-of-file on communication channel');
    foreach ($binds as $k => $v) { if (!preg_match('/' . preg_quote($k, '/') . '(?![A-Za-z0-9_])/', $sql)) throw new Exception("ORA-01036: $k is not in the statement"); }
    preg_match_all('/:[A-Za-z]\w*/', preg_replace("/'[^']*'/", "''", $sql), $m);
    foreach ($m[0] as $k) { if (!array_key_exists($k, $binds)) throw new Exception("ORA-01008: $k is not bound"); }
    $st = $W->prepare(str_replace('SYSDATE', sprintf('%.6f', w_day(W_NOW)), $sql));
    foreach ($binds as $k => $v) $st->bindValue($k, $v, PDO::PARAM_STR);
    $st->execute();
    return $st->fetchAll();
}
