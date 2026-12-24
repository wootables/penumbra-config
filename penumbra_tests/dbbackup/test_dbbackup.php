<?php
/**
 * dbbackup - pins the nightly table backup (2026-10-12):
 *   db_backup_lib.php   every decision, as pure functions (section 1)
 *   db_backup_job.php   the whole job, run offline over a FAKE database and a
 *                       fake clock in a scratch folder (section 2): one-go sets,
 *                       sets spread over cycles, pause, retention, the disk guard,
 *                       the lock, abandoned sets, failing tables, a table whose
 *                       columns change between cycles, the runner's cycle cap,
 *                       emoji on and around every slice edge, a sliced read refused
 *                       part way, files cut short on disk (bkwhole, 2026-12-16), how the tables
 *                       are built saved with the rows (dbrestore, 2026-12-16)
 *   penumbra_maintenance.php  the registry entry (section 3)
 *
 *   php -n test_dbbackup.php <app folder>
 *
 * Tail must read "PASS: N   FAIL: 0" then "RESULT: GREEN".
 */
date_default_timezone_set('America/New_York');
$app = isset($argv[1]) ? rtrim($argv[1], '/\\') : '';
if (!is_file($app . '/db_backup_job.php')) { echo "db_backup_job.php not found in '$app'\nRESULT: RED\n"; return; }
require $app . '/penumbra_maintenance.php';
require $app . '/db_backup_job.php';

$PASS = 0; $FAIL = 0;
function ok($cond, $label) {
    global $PASS, $FAIL;
    if ($cond) { $PASS++; echo "  ok   $label\n"; }
    else       { $FAIL++; echo "  FAIL $label\n"; }
}
function eq($got, $want, $label) {
    global $PASS, $FAIL;
    if ($got === $want) { $PASS++; echo "  ok   $label\n"; }
    else { $FAIL++; echo "  FAIL $label\n       want: " . var_export($want, true) . "\n       got:  " . var_export($got, true) . "\n"; }
}

// ---------------------------------------------------------------- 1. pure
echo "1. settings\n";
$s = db_backup_settings(null);
eq($s['dir'], penumbra_home() . '\\penumbra_backups', 'default folder is penumbra_backups\ in penumbra_home(), outside the webroot');
eq(array($s['keep_days'], $s['budget_secs'], $s['exclude']), array(14, 150, array('PENUMBRA_PEOPLE_STG')), 'defaults: 14 sets, 150 s a cycle, staging excluded');
$s = db_backup_settings(array('keep_days' => 500, 'budget_secs' => 9999, 'exclude' => array(' penumbra_x ', ''), 'dir' => 'E:\\bk\\'));
eq(array($s['keep_days'], $s['budget_secs'], $s['exclude'], $s['dir']), array(90, 240, array('PENUMBRA_X'), 'E:\\bk'), 'clamped to 90 / 240, exclude upper-cased, trailing slash dropped');
eq(db_backup_settings(array('budget_secs' => 1))['budget_secs'], 30, 'budget floor 30 s');

echo "1b. table selection\n";
$sel = db_backup_select_tables(array(
    array('TABLE_NAME' => 'PENUMBRA_AUDIT', 'NUM_ROWS' => 90000, 'AVG_ROW_LEN' => 900, 'TEMPORARY' => 'N', 'COMMENTS' => null),
    array('TABLE_NAME' => 'PENUMBRA_REPORTS', 'NUM_ROWS' => 1800, 'AVG_ROW_LEN' => 3000, 'TEMPORARY' => 'N', 'COMMENTS' => null),
    array('TABLE_NAME' => 'PENUMBRA_THEMES', 'NUM_ROWS' => null, 'AVG_ROW_LEN' => null, 'TEMPORARY' => 'N', 'COMMENTS' => null),
    array('TABLE_NAME' => 'PENUMBRA_PEOPLE_STG', 'NUM_ROWS' => 1, 'AVG_ROW_LEN' => 1, 'TEMPORARY' => 'N', 'COMMENTS' => null),
    array('TABLE_NAME' => 'PENUMBRA_SALES_DUMP', 'NUM_ROWS' => 1, 'AVG_ROW_LEN' => 1, 'TEMPORARY' => 'N', 'COMMENTS' => 'PENUMBRA_DBDUMP task_id=4 owner=x'),
    array('TABLE_NAME' => 'PENUMBRA_GTT', 'NUM_ROWS' => 1, 'AVG_ROW_LEN' => 1, 'TEMPORARY' => 'Y', 'COMMENTS' => null),
    array('TABLE_NAME' => 'PENUMBRA_"X', 'NUM_ROWS' => 1, 'AVG_ROW_LEN' => 1, 'TEMPORARY' => 'N', 'COMMENTS' => null),
), array('PENUMBRA_PEOPLE_STG'));
eq($sel['take'], array('PENUMBRA_THEMES', 'PENUMBRA_REPORTS', 'PENUMBRA_AUDIT'), 'smallest first (never-analysed = 0); the big audit table last');
eq(array_keys($sel['skip']), array('PENUMBRA_PEOPLE_STG', 'PENUMBRA_SALES_DUMP', 'PENUMBRA_GTT', 'PENUMBRA_"X'), 'skipped: excluded, a DB_DUMP output, a temp table, an unsafe name');

echo "1c. columns\n";
$cp = db_backup_column_plan(array(
    array('COLUMN_NAME' => 'ID', 'DATA_TYPE' => 'NUMBER', 'DATA_LENGTH' => 22, 'DATA_PRECISION' => null, 'DATA_SCALE' => null, 'NULLABLE' => 'N'),
    array('COLUMN_NAME' => 'TS', 'DATA_TYPE' => 'TIMESTAMP(6)', 'DATA_LENGTH' => 11, 'NULLABLE' => 'Y'),
    array('COLUMN_NAME' => 'BODY', 'DATA_TYPE' => 'CLOB', 'DATA_LENGTH' => 4000, 'NULLABLE' => 'Y'),
    array('COLUMN_NAME' => 'PIC', 'DATA_TYPE' => 'BLOB', 'NULLABLE' => 'Y'),
    array('COLUMN_NAME' => 'H', 'DATA_TYPE' => 'RAW', 'DATA_LENGTH' => 16, 'NULLABLE' => 'Y'),
    array('COLUMN_NAME' => 'X', 'DATA_TYPE' => 'XMLTYPE', 'NULLABLE' => 'Y'),
    array('COLUMN_NAME' => 'V', 'DATA_TYPE' => 'NUMBER', 'NULLABLE' => 'Y', 'VIRTUAL_COLUMN' => 'YES'),
));
eq(array_map(function ($c) { return $c['name'] . ':' . $c['enc']; }, $cp['columns']), array('ID:s', 'TS:s', 'BODY:s', 'PIC:b64', 'H:hex', 'V:s'), 'text/number/timestamp/CLOB as strings, BLOB base64, RAW hex');
eq($cp['columns'][4]['expr'], 'RAWTOHEX("H")', 'RAW is selected through RAWTOHEX');
eq($cp['skipped'], array('X' => 'XMLTYPE'), 'an unsupported type is left out and named');
ok($cp['columns'][5]['virtual'] && !$cp['columns'][0]['virtual'], 'a virtual column is marked (a restore must not insert it)');
eq($cp['columns'][0]['nullable'], false, 'NOT NULL carried');
eq(db_backup_key_column(array('ID'), $cp['columns']), array('name' => 'ID', 'kind' => 'n'), 'single NUMBER primary key = the resume key');
eq(db_backup_key_column(array('ID', 'TS'), $cp['columns']), null, 'composite key -> read in one go');
eq(db_backup_key_column(array('TS'), $cp['columns']), null, 'a TIMESTAMP key is not used');
eq(db_backup_key_column(array(), $cp['columns']), null, 'no key -> null');
$sp = db_backup_column_plan(array(array('COLUMN_NAME' => 'CODE', 'DATA_TYPE' => 'VARCHAR2')));
eq(db_backup_key_column(array('CODE'), $sp['columns']), array('name' => 'CODE', 'kind' => 's'), 'a VARCHAR2 key is used (binary sort)');
eq(db_backup_column_plan(array(array('COLUMN_NAME' => 'A"B', 'DATA_TYPE' => 'NUMBER')))['columns'], array(), 'a column name with a quote is never put in SQL');
ok(db_backup_columns_sig($cp['columns']) !== db_backup_columns_sig(array_slice($cp['columns'], 1)), 'the column fingerprint changes when a column goes');

echo "1d. SQL\n";
$k = array('name' => 'ID', 'kind' => 'n');
eq(db_backup_select_sql('NC_REPORTING', 'PENUMBRA_T', $cp['columns'], null, null), 'SELECT "ID", "TS", "BODY", "PIC", RAWTOHEX("H"), "V" FROM "NC_REPORTING"."PENUMBRA_T"', 'no key: whole table, no ORDER BY');
eq(db_backup_select_sql('NC_REPORTING', 'PENUMBRA_T', array($cp['columns'][0]), $k, null), 'SELECT "ID" FROM "NC_REPORTING"."PENUMBRA_T" ORDER BY "ID"', 'keyed first part: key order');
eq(db_backup_select_sql('NC_REPORTING', 'PENUMBRA_T', array($cp['columns'][0]), $k, '41'), 'SELECT "ID" FROM "NC_REPORTING"."PENUMBRA_T" WHERE "ID" > TO_NUMBER(:k) ORDER BY "ID"', 'resume: after the last key, numerically');
eq(db_backup_select_sql('S', 'PENUMBRA_T', $sp['columns'], array('name' => 'CODE', 'kind' => 's'), 'ab'), 'SELECT "CODE" FROM "S"."PENUMBRA_T" WHERE "CODE" > :k ORDER BY "CODE"', 'text key resume binds as text');

echo "1e. row encoding\n";
class FakeLob { private $v; function __construct($v) { $this->v = $v; } function load() { return $this->v; } }
list($line, $lossy) = db_backup_encode_row(array('0012.50', null, new FakeLob("a\nb \"q\" /x/"), "\x00\xff\x01", 'ABCD', '7'), $cp['columns']);
eq(json_decode($line, true), array('0012.50', null, "a\nb \"q\" /x/", base64_encode("\x00\xff\x01"), 'ABCD', '7'), 'NUMBER text kept exactly, NULL null, CLOB loaded, BLOB base64');
eq($lossy, false, 'valid UTF-8 is not lossy');
eq(strpos($line, "\n"), false, 'one row = one line (newlines escaped)');
list($line, $lossy) = db_backup_encode_row(array('1', "caf\xe9", null, null, null, null), $cp['columns']);
ok($lossy && json_decode($line, true)[1] === "caf\u{FFFD}", 'invalid UTF-8: the row is kept with U+FFFD and reported lossy');
list($line) = db_backup_encode_row(array('1', "Ünïcödé ✓", null, null, null, null), $cp['columns']);
eq(json_decode($line, true)[1], "Ünïcödé ✓", 'unicode round-trips');

echo "1e2. CLOBs as text slices\n";
$fp = db_backup_fetch_plan($cp['columns'], array('name' => 'ID', 'kind' => 'n'), 2);
eq(array_map(function ($s) { return $s['expr']; }, $fp['select']),
   array('"ID"', '"TS"', 'DBMS_LOB.SUBSTR("BODY", 1330, 1)', 'CASE WHEN LENGTH2(DBMS_LOB.SUBSTR("BODY", 1330, 1)) = 1330 THEN DBMS_LOB.SUBSTR("BODY", 1330, 1331) END', 'DBMS_LOB.GETLENGTH("BODY")', '"PIC"', 'RAWTOHEX("H")', '"V"'),
   'keyed: the CLOB becomes slices + GETLENGTH, the second slice only asked for when the first came back full; the BLOB and the rest stay as they were');
$fp8 = db_backup_fetch_plan($cp['columns'], array('name' => 'ID', 'kind' => 'n'));
$sl = array_map(function ($i) use ($fp8) { return $fp8['select'][$i]['expr']; }, $fp8['map'][2]['i']);
$chain = count($sl) === 8 && $sl[0] === 'DBMS_LOB.SUBSTR("BODY", 1330, 1)';
for ($s = 1; $s < count($sl); $s++) $chain = $chain && $sl[$s] === 'CASE WHEN LENGTH2(' . $sl[$s - 1] . ') = 1330 THEN DBMS_LOB.SUBSTR("BODY", 1330, ' . ($s * 1330 + 1) . ') END';
ok($chain, '8 slices by default, each behind the very slice before it: none but the first is asked for outright (a slice that starts inside an emoji fails the statement, ORA-22831)');
$allx = implode(' ', array_map(function ($s) { return $s['expr']; }, $fp8['select']));
ok(strpos($allx, 'LENGTHC') === false && !preg_match('/(?<!GET)LENGTH[0-9A-Z]?\("/', $allx), 'lengths are asked of a slice, never of the CLOB: Oracle refuses LENGTHC on a CLOB (ORA-00932, live 2026-10-12)');
eq(array($fp['sliced'], $fp['max_chars'], $fp8['max_chars']), array(true, 2660, 10640), 'sliced, 2 x 1330 units inline (8 x 1330 by default)');
$fp0 = db_backup_fetch_plan($cp['columns'], null);
eq(array($fp0['sliced'], count($fp0['select'])), array(false, 6), 'no key: never sliced (a long value could not be fetched back)');
$dec = function ($len, $s1 = null, $s2 = null) use ($fp) { return db_backup_decode_row(array('1', 'ts', $s1, $s2, $len, 'P', 'H', 'V'), $fp); };
eq($dec('5', 'ab', 'cde'), array(array('1', 'ts', 'abcde', 'P', 'H', 'V'), array()), 'slices joined, other columns in plan order');
eq($dec(null), array(array('1', 'ts', null, 'P', 'H', 'V'), array()), 'GETLENGTH NULL = a NULL CLOB');
eq($dec('0'), array(array('1', 'ts', '', 'P', 'H', 'V'), array()), 'GETLENGTH 0 = an empty CLOB');
eq($dec('2661', 'x', 'y')[1], array('BODY'), 'longer than the slices: fetched whole');
eq($dec('4', "\u{e9}\u{e9}", "\u{e9}\u{e9}")[0][2], "\u{e9}\u{e9}\u{e9}\u{e9}", 'multibyte text: counted in units, not bytes');
eq($dec('4', "ab\u{1F600}")[0][2], "ab\u{1F600}", 'an emoji inside a slice: 2 units, joined as is (no refetch)');
eq($dec('1332', str_repeat('a', 1329)), array(array('1', 'ts', null, 'P', 'H', 'V'), array('BODY')), 'an emoji SPLIT by the edge: the slice is a unit short, the next was never asked for -> fetched whole, never written short');
eq($dec('6', 'ab', 'cd')[1], array('BODY'), 'joined text shorter than GETLENGTH says: fetched whole, never written short');
eq($dec('3', "a\u{1F600}")[1], array(), 'GETLENGTH counts an emoji as 2: "a"+emoji = 3 units, joined');
eq($dec('1332', str_repeat('a', 1329) . "\u{FFFD}", "\u{FFFD}b")[1], array('BODY'), 'two halves written as U+FFFD at an edge: the count fits, still fetched whole');
eq(array($dec('3', "a\u{FFFD}", 'b')[1], $dec('3', 'a', "\u{FFFD}b")[1]), array(array('BODY'), array('BODY')), '... on either side of the edge');
eq($dec('4', "\u{FFFD}a", "b\u{FFFD}"), array(array('1', 'ts', "\u{FFFD}ab\u{FFFD}", 'P', 'H', 'V'), array()), 'a U+FFFD anywhere else is the text\'s own: joined');
eq(db_backup_prefetch_rows(array_fill(0, 3, 1)), 500, 'a narrow statement prefetches 500 rows');
eq(db_backup_prefetch_rows(array_fill(0, 40, 1)), 104, 'a wide sliced one fewer (client buffer ~16 MB)');
eq(db_backup_prefetch_rows(array_fill(0, 4000, 1)), 20, 'never under 20');

echo "1f. names, deadline, next action\n";
eq(db_backup_set_name(mktime(1, 30, 0, 10, 13, 2026)), '2026-10-13_0130', 'set folder name');
ok(db_backup_set_name_ok('2026-10-13_0130') && !db_backup_set_name_ok('..') && !db_backup_set_name_ok('2026-10-13_0130x') && !db_backup_set_name_ok('C:\\Windows'), 'only YYYY-MM-DD_HHMM is a set folder');
eq(db_backup_part_file('PENUMBRA_AUDIT', 3), 'PENUMBRA_AUDIT.0003.jsonl.gz', 'part file name');
ok(db_backup_file_ok('PENUMBRA_AUDIT.0003.jsonl.gz') && db_backup_file_ok('manifest.json') && db_backup_file_ok('PENUMBRA_A.0001.jsonl.gz.tmp'), 'the job\'s own files are recognised');
ok(db_backup_file_ok('definitions.sql') && db_backup_file_ok('definitions.sql.tmp') && !db_backup_file_ok('definitions.sql.bak') && !db_backup_file_ok('x.sql'), '... how the tables are built as well');
ok(!db_backup_file_ok('notes.txt') && !db_backup_file_ok('..\\PENUMBRA_A.0001.jsonl.gz') && !db_backup_file_ok('PENUMBRA_A.0001.jsonl.gz.bak') && !db_backup_file_ok('x/manifest.json'), 'anything else is never deleted');
eq(db_backup_deadline(1000.0, 150, null), 1150.0, 'CLI: the budget alone');
eq(db_backup_deadline(1000.0, 150, 900.0), 1150.0, 'early in the cycle: the budget');
eq(db_backup_deadline(1000.0, 150, 800.0), 1055.0, 'late in the cycle: never past 255 s into it');
eq(db_backup_next_action(null, 100)['action'], 'new', 'no set -> new');
eq(db_backup_next_action(array('status' => 'complete', 'set' => 'a'), 100)['action'], 'new', 'newest complete -> new');
$na = db_backup_next_action(array('status' => 'in_progress', 'set' => 'a', 'started_ts' => 100), 100 + 19 * 3600);
eq(array($na['action'], $na['abandon']), array('resume', false), 'in progress, 19 h old -> resume');
$na = db_backup_next_action(array('status' => 'in_progress', 'set' => 'a', 'started_ts' => 100), 100 + 21 * 3600);
eq(array($na['action'], $na['abandon']), array('new', true), 'in progress, 21 h old -> abandon + new');
eq(db_backup_pending(array('tables' => array('A' => array('status' => 'done'), 'B' => array('status' => 'partial'), 'C' => array('status' => 'error'), 'D' => array('status' => 'failed'), 'E' => array('status' => 'pending')))), array('B', 'C', 'E'), 'pending = pending, partial, error (failed is final)');

echo "1g. retention\n";
$D = 86400; $now = 100 * $D;
$sets = array(
    array('name' => '2026-10-01_0130', 'status' => 'complete', 'started_ts' => $now - 4 * $D),
    array('name' => '2026-10-02_0130', 'status' => 'complete', 'started_ts' => $now - 3 * $D),
    array('name' => '2026-10-03_0130', 'status' => 'abandoned', 'started_ts' => $now - 2.5 * $D),
    array('name' => '2026-10-04_0130', 'status' => 'complete', 'started_ts' => $now - 1 * $D),
    array('name' => '2026-10-05_0130', 'status' => 'failed', 'started_ts' => $now - 0.5 * $D),
    array('name' => '2026-10-05_0135', 'status' => 'in_progress', 'started_ts' => $now - 3600),
    array('name' => 'my-copy', 'status' => 'complete', 'started_ts' => 0),
);
eq(db_backup_retention($sets, $now, 2), array('2026-10-01_0130' => 'beyond the 2 newest complete sets', '2026-10-03_0130' => 'abandoned set older than 2 days'),
   'keep 2: the oldest complete goes, an old abandoned set goes, a young failed / in-progress set stays, a foreign folder is never named');
$r0 = array_keys(db_backup_retention($sets, $now, 0)); sort($r0);
eq($r0, array('2026-10-01_0130', '2026-10-02_0130', '2026-10-03_0130'), 'keep 0 still keeps the newest complete set');
eq(db_backup_retention(array(array('name' => '2026-10-01_0130', 'status' => 'in_progress', 'started_ts' => $now - 3 * $D)), $now, 5), array('2026-10-01_0130' => 'in_progress set older than 2 days'), 'a stuck in-progress set older than 2 days goes');

echo "1h. freshness + checks\n";
$now = 2000000000;
eq(db_backup_freshness(null, $now, true)['status'], 'never', 'scheduled, no set yet -> never');
eq(db_backup_freshness(null, $now, false)['status'], 'off', 'not scheduled -> off (no warning)');
$lt = array('finished_ts' => $now - 3 * 3600, 'set' => 'S', 'tables' => 21, 'rows' => 1234567, 'bytes' => 3 * 1048576);
$f = db_backup_freshness($lt, $now, true);
eq(array($f['status'], $f['detail']), array('ok', 'last complete 3h ago - set S: 21 tables, 1,234,567 rows, 3.0 MB'), 'fresh set -> ok with the numbers');
eq(db_backup_freshness($lt + array('files' => 24, 'read_back' => 24), $now, true)['detail'], 'last complete 3h ago - set S: 21 tables, 1,234,567 rows, 3.0 MB, every file read back', 'a set whose files were all read back says so');
eq(array_map(function ($x) use ($lt, $now) { return strpos(db_backup_freshness($lt + $x, $now, true)['detail'], 'read back') !== false; }, array(array('files' => 24, 'read_back' => 23), array('files' => 0, 'read_back' => 0), array('files' => 24))), array(false, false, false), 'one that was not, or an older set that does not say, makes no such claim');
eq(db_backup_freshness(array('finished_ts' => $now - 37 * 3600) + $lt, $now, true)['status'], 'stale', 'over 36 h -> stale');
eq(db_backup_freshness(array('finished_ts' => $now - 37 * 3600) + $lt, $now, false)['status'], 'ok', 'a manual-only job is never stale');
$w = db_backup_checks(array('tables' => array('PENUMBRA_X' => array('skipped_columns' => array('X' => 'XMLTYPE'), 'lossy' => 2))), 4 * 1048576, 1048576);
eq(count($w), 3, 'checks: unsupported column, lossy rows, low disk');
eq(db_backup_checks(array('tables' => array('PENUMBRA_X' => array('skipped_columns' => array(), 'lossy' => 0))), 100 * 1048576, 1048576), array(), 'nothing to say -> empty list (clears last night\'s)');

echo "1i. what a set does not have whole (fsweep)\n";
$D = 86400; $now = 100 * $D;
$st = function ($day, array $tables, $status = 'complete', $man = true) use ($now, $D) { $t = array(); foreach ($tables as $n => $s) $t["PENUMBRA_$n"] = is_array($s) ? array('status' => 'done', 'parts' => array($s)) : array('status' => $s, 'parts' => array());
    return array('name' => sprintf('2026-10-%02d_0130', $day), 'status' => $status, 'started_ts' => $now - (30 - $day) * $D) + ($man ? array('manifest' => array('tables' => $t)) : array()); };
$sets = array($st(1, array('A' => 'done', 'F' => 'done')), $st(2, array('A' => 'done', 'F' => 'done')), $st(3, array('A' => 'done', 'F' => 'failed')), $st(4, array('A' => 'done', 'F' => 'failed')), $st(5, array('A' => 'done')));
eq(array(array_keys(db_backup_retention($sets, $now, 2, $held)), $held), array(array('2026-10-03_0130', '2026-10-01_0130'), array('2026-10-02_0130' => array('PENUMBRA_F' => true))), 'FS-held: the newest set with a table the newest one has not stays past its time, the older one goes');
$sets[4] = $st(5, array('A' => 'done', 'F' => 'done')); eq(array(count(db_backup_retention($sets, $now, 2, $held)), $held), array(3, array()), 'FS-held-over: until the table is back');
$sets = array($st(1, array('F' => 'done')), $st(2, array('F' => array('differ' => array('7')))), $st(3, array('F' => array('unread' => array(array('7', array('FILE_DATA'))))))); eq(array_keys(db_backup_retention($sets, $now, 1, $held)), array('2026-10-02_0130'), 'FS-held-whole: the same when it has the table, but not whole');
$sets = array($st(1, array('FILES' => 'done')), $st(2, array('FILES' => 'done')), $st(3, array('FILES' => array('unread' => array(array('7', array('TEXT_BODY')))))));
eq(count(db_backup_retention($sets, $now, 1, $held)), 2, 'FS-held-words: words read from a file are read again: nothing is kept for them');
// file 1 is damaged from day 3 on and left; file 2 from day 6 on; and file 3 could not be read on day 9 alone
$sets = array(); for ($i = 1; $i <= 12; $i++) $sets[] = $st($i, array('FILES' => array('differ' => array_merge($i >= 3 ? array('1') : array(), $i >= 6 ? array('2') : array()), 'unread' => $i === 9 ? array(array('3', array('FILE_DATA'))) : array())));
$gone = array_keys(db_backup_retention($sets, $now, 3, $held)); sort($gone);
eq(array($gone, $held), array(array_map(function ($i) { return sprintf('2026-10-%02d_0130', $i); }, array(1, 3, 4, 6, 7, 8, 9)), array('2026-10-05_0130' => array('PENUMBRA_FILES' => array(2)), '2026-10-02_0130' => array('PENUMBRA_FILES' => array(1)))),
   'FS-held-row: two files damaged weeks apart: for each the newest set that has it as it should be stays, no other');
$sets = array_values(array_filter($sets, function ($s) use ($gone) { return !in_array($s['name'], $gone, true); })); $sets[] = $st(13, array('FILES' => array('differ' => array('1', '2')))); $g2 = array_keys(db_backup_retention($sets, $now, 3, $held));
$sets[] = $st(14, array('FILES' => array('differ' => array('2')))); $g3 = array_keys(db_backup_retention($sets, $now, 3, $held));
eq(array($g2, $g3), array(array('2026-10-10_0130'), array('2026-10-11_0130', '2026-10-10_0130', '2026-10-02_0130')), 'FS-held-row-on: night after night; and when the first is mended, its set goes and the other one\'s stays');
$sets = array($st(1, array('N' => 'done')), $st(2, array('N' => array('unread' => array(array(null, array('BODY')))))), $st(3, array('N' => array('unread' => array(array(null, array('BODY'))))))); $g = array_keys(db_backup_retention($sets, $now, 1, $held));
eq(array($g, db_backup_held_words((isset($held['2026-10-01_0130']) ? $held['2026-10-01_0130'] : array()) + array('PENUMBRA_FILES' => array(9, 3), 'PENUMBRA_F' => true))), array(array('2026-10-02_0130'), 'with PENUMBRA_F and without a fault in 1 row of PENUMBRA_N, files 3, 9 of PENUMBRA_FILES'), 'FS-held-nokey: a table without a key: the newest set without such a row; and what a set is kept for, in words');
eq(array_keys(db_backup_retention(array($st(1, array(), 'no manifest', false), $st(2, array(), 'empty', false), $st(9, array('A' => 'done'))), $now, 1)), array('2026-10-02_0130'), 'FS-nomanifest: a set with rows whose manifest cannot be read never goes; a folder without either does');
try { db_backup_encode_row(array('1', false, null, null, null, null), $cp['columns']); $e = 'written'; } catch (Throwable $x) { $e = $x->getMessage(); } eq($e, 'TS could not be read', 'FS-false: a value that could not be read is never written as an empty one');
$w = db_backup_checks(array('tables' => array('PENUMBRA_FILES' => array('parts' => array(array('unread' => array(array('3', array('FILE_DATA')), array('4', array('TEXT_BODY'))), 'differ' => range(1, 15), 'inline' => array('9')))), 'PENUMBRA_PEOPLE' => array('parts' => array(array('unread' => array(array('a name', array('NOTE')))))))), null, 0);
ok(count($w) === 5 && strpos($w[0], 'FILE_DATA of file 3.') !== false && strpos($w[2], 'files 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 and 5 more in the database are damaged') !== false && strpos(implode($w), 'a name') === false && max(array_map('strlen', $w)) < 400, 'FS-health: each said by the number of the row, never by a key that is a name; ten of them, then how many more; short enough for the Health page');

// ------------------------------------------------------- 2. the job, offline
echo "2. the job over a fake database\n";

/** A stand-in for DbBackupOci: dictionary + data from arrays, the fake clock moves per row. */
class FakeDb {
    public $t; public $clock; public $perRow; public $fail = array(); public $began = 0; public $ended = 0; public $queries = array();
    function __construct(array $tables, &$clock, $perRow) { $this->t = $tables; $this->clock =& $clock; $this->perRow = $perRow; }
    function begin() { $this->began++; }
    function end() { $this->ended++; }
    function close() {}
    function all($sql, array $b = array()) {
        if (strpos($sql, 'FROM ALL_TABLES') !== false) {
            $out = array();
            foreach ($this->t as $n => $d) $out[] = array('TABLE_NAME' => $n, 'NUM_ROWS' => count($d['rows']), 'AVG_ROW_LEN' => isset($d['len']) ? $d['len'] : 10,
                                                          'TEMPORARY' => 'N', 'COMMENTS' => isset($d['comment']) ? $d['comment'] : null);
            return $out;
        }
        if (strpos($sql, 'FROM ALL_TAB_COLS') !== false) { return isset($this->t[$b[':t']]) ? $this->t[$b[':t']]['cols'] : array(); }
        if (strpos($sql, 'FROM ALL_CONSTRAINTS') !== false) { return array_map(function ($c) { return array('COLUMN_NAME' => $c); }, $this->t[$b[':t']]['pk']); }
        throw new Exception('fake: unexpected dictionary SQL ' . $sql);
    }
    public $refuseSlices = false; public $refuseAt = 0; public $refuseWhole = false; public $halves = 'live'; public $prefetches = array(); public $values = 0;
    /** The length of a CLOB (or a slice) as Oracle counts it: UTF-16 units, so a character past U+FFFF is two. */
    static function units($s) {
        return preg_match('/[^\x00-\x7F]/', $s) ? preg_match_all('/./su', $s) + preg_match_all('/[\x{10000}-\x{10FFFF}]/u', $s) : strlen($s);
    }
    /**
     * DBMS_LOB.SUBSTR(c, amount, offset) in UTF-16 units, as the live database does it (measured 2026-12-16): a slice
     * that ends inside an emoji leaves the half out, one that STARTS inside an emoji fails the statement. $halves
     * 'fffd' = a database that writes U+FFFD for half an emoji instead, at either end.
     */
    static function lobSubstr($s, $amount, $offset, $halves = 'live') {
        if (!preg_match('/[^\x00-\x7F]/', $s)) { $r = (string)substr($s, $offset - 1, $amount); return $r === '' ? null : $r; }
        $out = ''; $at = 1; $end = $offset + $amount;
        foreach (preg_split('//u', $s, -1, PREG_SPLIT_NO_EMPTY) as $ch) {
            $w = strlen($ch) === 4 ? 2 : 1; $in = max(0, min($at + $w, $end) - max($at, $offset));
            if ($in === $w) $out .= $ch;
            elseif ($in && $halves === 'fffd') $out .= "\u{FFFD}";
            elseif ($in && $at < $offset) throw new Exception('ORA-22831: Offset or offset+amount does not land on character boundary (fake, as live)');
            $at += $w;
            if ($at >= $end) break;
        }
        return $out === '' ? null : $out;   // past the end: NULL, like Oracle
    }
    /** A select list into its items: commas outside brackets and quotes. */
    static function items($list) {
        $out = array(); $cur = ''; $depth = 0; $q = false;
        for ($i = 0, $n = strlen($list); $i < $n; $i++) {
            $c = $list[$i];
            if ($c === '"') $q = !$q; elseif (!$q && $c === '(') $depth++; elseif (!$q && $c === ')') $depth--;
            if ($c === ',' && !$q && $depth === 0) { $out[] = trim($cur); $cur = ''; } else $cur .= $c;
        }
        $out[] = trim($cur);
        return $out;
    }
    /** One select item; anything the job has no business sending is an error. */
    static function expr($e) {
        if (preg_match('/^"([^"]+)"$/', $e, $m)) return array('col', $m[1]);
        if (preg_match('/^RAWTOHEX\("([^"]+)"\)$/', $e, $m)) return array('raw', $m[1]);
        if (preg_match('/^DBMS_LOB\.GETLENGTH\("([^"]+)"\)$/', $e, $m)) return array('getlength', $m[1]);
        if (preg_match('/^DBMS_LOB\.SUBSTR\("([^"]+)", (\d+), (\d+)\)$/', $e, $m)) return array('substr', $m[1], (int)$m[2], (int)$m[3]);
        if (preg_match('/^CASE WHEN LENGTH2\((.+)\) (=|>=) (\d+) THEN (DBMS_LOB\.SUBSTR\("[^"]+", \d+, \d+\)) END$/', $e, $m)) {
            $g = self::expr($m[1]);
            if ($g[0] === 'col') throw new Exception('ORA-00932: inconsistent datatypes: expected NUMBER got CLOB (fake, as live)');
            return array('case', '', $g, $m[2], (int)$m[3], self::expr($m[4]));
        }
        throw new Exception('fake: unexpected expression ' . $e);
    }
    function cell($tn, array $r, $e) {
        list($kind, $c) = $e;
        $v = array_key_exists($c, $r) ? $r[$c] : null;
        if ($kind === 'substr') return $v === null ? null : self::lobSubstr($v, $e[2], $e[3], $this->halves);
        if ($kind === 'getlength') return $v === null ? null : (string)self::units($v);
        if ($kind === 'case') { $g = $this->cell($tn, $r, $e[2]); $n = $g === null ? -1 : self::units($g); return ($n !== -1 && ($e[3] === '=' ? $n === $e[4] : $n >= $e[4])) ? $this->cell($tn, $r, $e[5]) : null; }
        if ($kind === 'raw') return $v === null ? null : strtoupper(bin2hex($v));
        return $v;
    }
    function rows($sql, array $b = array(), $prefetch = 500) {
        $this->queries[] = $sql;
        $this->prefetches[] = $prefetch;
        if (!preg_match('/^SELECT (.*) FROM "NC_REPORTING"\."([A-Z0-9_]+)"( WHERE "(\w+)" > (TO_NUMBER\(:k\)|:k))?( ORDER BY "(\w+)")?$/', $sql, $m)) throw new Exception('fake: unexpected SQL ' . $sql);
        $tn = $m[2];
        if (isset($this->fail[$tn])) throw new Exception('ORA-00942: table or view does not exist (fake)');
        if ($this->refuseSlices && strpos($m[1], 'DBMS_LOB') !== false) throw new Exception('ORA-00904: invalid identifier (fake)');
        $exprs = array_map(array('FakeDb', 'expr'), self::items($m[1]));
        $sliced = strpos($m[1], 'DBMS_LOB') !== false; $no = 0;
        $rows = $this->t[$tn]['rows'];
        $order = isset($m[7]) ? $m[7] : null;
        if ($order) usort($rows, function ($x, $y) use ($order) { return is_numeric($x[$order]) ? $x[$order] <=> $y[$order] : strcmp($x[$order], $y[$order]); });
        foreach ($rows as $r) {
            if (!empty($m[3])) {
                $kv = $r[$m[4]];
                if ($m[5] === ':k' ? strcmp((string)$kv, $b[':k']) <= 0 : (float)$kv <= (float)$b[':k']) continue;
            }
            $this->clock += $this->perRow;
            if ($sliced ? ++$no === $this->refuseAt : $this->refuseWhole) throw new Exception('ORA-22922: nonexistent LOB value (fake)');
            $out = array();
            foreach ($exprs as $e) $out[] = $this->cell($tn, $r, $e);
            yield $out;
        }
    }
    function value($sql, array $b = array()) {
        if (!preg_match('/^SELECT "(\w+)" FROM "NC_REPORTING"\."([A-Z0-9_]+)" WHERE "(\w+)" = (TO_NUMBER\(:w\)|:w)$/', $sql, $m)) throw new Exception('fake: unexpected value SQL ' . $sql);
        $this->values++;
        $this->clock += $this->perRow;
        foreach ($this->t[$m[2]]['rows'] as $r) { if ((string)$r[$m[3]] === (string)$b[':w']) return array_key_exists($m[1], $r) ? $r[$m[1]] : null; }
        return null;
    }
}
function col($n, $t, $null = 'Y') { return array('COLUMN_NAME' => $n, 'DATA_TYPE' => $t, 'DATA_LENGTH' => 10, 'DATA_PRECISION' => null, 'DATA_SCALE' => null, 'NULLABLE' => $null, 'VIRTUAL_COLUMN' => 'NO'); }
function fixture($auditRows = 30) {
    $audit = array();
    for ($i = 1; $i <= $auditRows; $i++) $audit[] = array('ID' => (string)$i, 'ACTION' => $i % 2 ? 'OPEN' : 'UPDATE', 'AFTER' => str_repeat('x', $i % 7) . "\n\u{2713}", 'TS' => '2026-10-12 01:0' . ($i % 10) . ':00');
    return array(
        'PENUMBRA_REPORTS' => array('pk' => array('ID'), 'len' => 100,
            'cols' => array(col('ID', 'NUMBER', 'N'), col('SHORT_ID', 'VARCHAR2'), col('DEF', 'CLOB'), col('ICON', 'BLOB'), col('H', 'RAW'), col('X', 'XMLTYPE')),
            'rows' => array(array('ID' => '7', 'SHORT_ID' => 'awdspon', 'DEF' => '{"q":"SELECT 1"}', 'ICON' => "\x89PNG\x00\x01", 'H' => "\xde\xad", 'X' => '<x/>'),
                            array('ID' => '12', 'SHORT_ID' => 'dodnsa', 'DEF' => null, 'ICON' => null, 'H' => null, 'X' => null),
                            array('ID' => '3', 'SHORT_ID' => 'Ünï', 'DEF' => "multi\nline", 'ICON' => null, 'H' => null, 'X' => null))),
        'PENUMBRA_THEMES' => array('pk' => array(), 'len' => 1,
            'cols' => array(col('NAME', 'VARCHAR2'), col('CSS', 'CLOB')),
            'rows' => array(array('NAME' => 'dark', 'CSS' => ':root{}'), array('NAME' => 'light', 'CSS' => null))),
        'PENUMBRA_TAGS' => array('pk' => array('CODE'), 'len' => 5,
            'cols' => array(col('CODE', 'VARCHAR2', 'N'), col('N', 'NUMBER')),
            'rows' => array(array('CODE' => 'b', 'N' => '2'), array('CODE' => 'a', 'N' => '1'), array('CODE' => 'C', 'N' => '3'))),
        'PENUMBRA_AUDIT' => array('pk' => array('ID'), 'len' => 1000,
            'cols' => array(col('ID', 'NUMBER', 'N'), col('ACTION', 'VARCHAR2'), col('AFTER', 'CLOB'), col('TS', 'TIMESTAMP(6)')),
            'rows' => $audit),
        'PENUMBRA_PEOPLE_STG' => array('pk' => array(), 'cols' => array(col('A', 'VARCHAR2')), 'rows' => array(array('A' => 'x'))),
        'PENUMBRA_X_DUMP' => array('pk' => array(), 'comment' => 'PENUMBRA_DBDUMP task_id=9', 'cols' => array(col('A', 'VARCHAR2')), 'rows' => array(array('A' => 'x'))),
    );
}
function scratch($tag) {
    $d = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_dbbak_' . getmypid() . '_' . $tag;
    @mkdir($d . DIRECTORY_SEPARATOR . 'bk', 0777, true); @mkdir($d . DIRECTORY_SEPARATOR . 'state'); @mkdir($d . DIRECTORY_SEPARATOR . 'log');
    return $d;
}
function rmtree($d) {
    if (!is_dir($d) || strpos(basename($d), 'pnb_dbbak_') !== 0 && strpos($d, 'pnb_dbbak_') === false) return;   // leaf-pattern guard
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($d, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) {
        $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
    }
    @rmdir($d);
}
$AUDITED = array();
function logPenumbraAudit($rid, $action, $before, $after, $message = null, $extra = null) { global $AUDITED; $AUDITED[] = array($action, json_decode($after, true), $message); }

/** One job run; the log is swallowed (kept in $LASTLOG). */
function runjob($dir, $db, &$clock, array $over = array(), array $opts = array()) {
    global $LASTLOG;
    $GLOBALS['db_backup_log_dir'] = $dir . DIRECTORY_SEPARATOR . 'log';
    $settings = array_merge(db_backup_settings(array('dir' => $dir . DIRECTORY_SEPARATOR . 'bk', 'min_free_gb' => 0)), $over);
    ob_start();
    $code = db_backup_run(array_merge(array('db' => $db, 'clock' => function () use (&$clock) { return $clock; },
                                            'settings' => $settings, 'state_dir' => $dir . DIRECTORY_SEPARATOR . 'state', 'cycle_start' => null), $opts));
    $LASTLOG = ob_get_clean();
    return $code;
}
function sets($dir) { return db_backup_list_sets($dir . DIRECTORY_SEPARATOR . 'bk'); }
function read_table($setDir, $m, $tn) {
    $rows = array();
    foreach ($m['tables'][$tn]['parts'] as $p) {
        db_backup_read_part($setDir . DIRECTORY_SEPARATOR . $p['file'], function ($r, $h) use (&$rows) { $rows[] = array_combine(array_map(function ($c) { return $c['name']; }, $h['columns']), $r); });
    }
    return $rows;
}
function flag($dir, $kind) { return penumbra_maintenance_flag_on(penumbra_maintenance_control_path('db_backup', $kind, $dir . DIRECTORY_SEPARATOR . 'state')); }

// 2a. a whole set in one go
echo "2a. one-go set\n";
$d = scratch('a'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(), $clock, 0.01);
$AUDITED = array();
$code = runjob($d, $db, $clock, array(), array('unlimited' => true));
eq($code, 0, 'exit 0');
$ss = sets($d); $m = $ss ? $ss[0]['manifest'] : array();
eq(array(count($ss), $ss ? $ss[0]['name'] : '', isset($m['status']) ? $m['status'] : ''), array(1, '2026-10-13_0130', 'complete'), 'one set, named by its start, complete');
eq(array_keys($m['tables']), array('PENUMBRA_THEMES', 'PENUMBRA_TAGS', 'PENUMBRA_REPORTS', 'PENUMBRA_AUDIT'), 'smallest first; staging and the DB_DUMP output not taken');
eq(db_backup_verify_set($ss[0]['dir']), array(), 'verify: every part whole, hashes and counts match');
$rep = read_table($ss[0]['dir'], $m, 'PENUMBRA_REPORTS');
eq(array_column($rep, 'ID'), array('3', '7', '12'), 'keyed table read in NUMERIC key order (3 < 7 < 12)');
eq(array($rep[1]['DEF'], base64_decode($rep[1]['ICON']), $rep[1]['H'], $rep[0]['SHORT_ID'], $rep[0]['DEF'], $rep[2]['ICON']),
   array('{"q":"SELECT 1"}', "\x89PNG\x00\x01", 'DEAD', 'Ünï', "multi\nline", null), 'CLOB, BLOB (base64), RAW (hex), unicode, newlines and NULL round-trip');
ok(!array_key_exists('X', $rep[0]), 'the XMLTYPE column is left out');
eq(array_column(read_table($ss[0]['dir'], $m, 'PENUMBRA_TAGS'), 'CODE'), array('C', 'a', 'b'), 'text key in BINARY order');
eq(count(read_table($ss[0]['dir'], $m, 'PENUMBRA_AUDIT')), 30, 'all 30 audit rows');
eq($db->began . '/' . $db->ended, '1/1', 'one READ ONLY transaction, ended');
$lt = json_decode((string)@file_get_contents($d . '/state/db_backup_latest.json'), true);
eq(array($lt['set'], $lt['tables'], $lt['rows'], $lt['failed']), array('2026-10-13_0130', 4, 38, 0), 'the Health hub summary is written (4 tables, 38 rows)');
$ck = penumbra_maintenance_checks_read('db_backup', $d . '/state');
ok($ck && count($ck['warnings']) === 1 && strpos($ck['warnings'][0], 'X (XMLTYPE)') !== false, 'checks: the unsupported column is reported');
eq(count($AUDITED) ? $AUDITED[0][0] : '', 'DB_BACKUP', 'one DB_BACKUP audit row');
eq(count($AUDITED) ? array($AUDITED[0][1]['tables'], $AUDITED[0][1]['rows']) : null, array(4, 38), 'its stats lead with tables and rows (the hub shows the first two)');
ok(!is_file($d . '/bk/db_backup.lock'), 'lock removed');
ok(!flag($d, 'request'), 'a finished set requests nothing');
$hdr = null; db_backup_read_part($ss[0]['dir'] . '/PENUMBRA_REPORTS.0001.jsonl.gz', function ($r, $h) use (&$hdr) { $hdr = $h; return false; });
eq(array($hdr['format'], $hdr['table'], $hdr['key'], count($hdr['columns'])), array('penumbra-backup-1', 'PENUMBRA_REPORTS', 'ID', 5), 'the part header describes itself');
rmtree($d);

// 2b. a set spread over cycles
echo "2b. spread over cycles\n";
$d = scratch('b'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(5000), $clock, 0.02);   // audit = 100 s of reading
$AUDITED = array(); $codes = array(); $cycles = 0;
do {
    @file_put_contents(penumbra_maintenance_control_path('db_backup', 'request', $d . '/state'), "off\n");   // the tick consumes the request
    $codes[] = runjob($d, $db, $clock, array('budget_secs' => 30));
    $clock += 300; $cycles++;
    $ss = sets($d); $m = $ss[0]['manifest'];
    if ($cycles === 1) {
        eq($m['status'], 'in_progress', 'after cycle 1: in progress');
        eq(array($m['tables']['PENUMBRA_REPORTS']['status'], $m['tables']['PENUMBRA_AUDIT']['status']), array('done', 'partial'), 'small tables done in cycle 1, the audit table partial');
        ok(flag($d, 'request'), 'the job requested its own next run');
        eq(count($AUDITED), 0, 'no audit row for a cycle in the middle of a set');
    }
} while ($m['status'] === 'in_progress' && $cycles < 10);
eq(array($m['status'], $cycles), array('complete', 4), 'complete after 4 cycles of 30 s');
eq(array_unique($codes), array(0), 'every cycle exit 0');
$ids = array_map('intval', array_column(read_table($ss[0]['dir'], $m, 'PENUMBRA_AUDIT'), 'ID'));
eq(array(count($ids), $ids === range(1, 5000)), array(5000, true), 'all 5000 audit rows across the parts, each once, in order');
ok(count($m['tables']['PENUMBRA_AUDIT']['parts']) >= 4, 'the audit table is in ' . count($m['tables']['PENUMBRA_AUDIT']['parts']) . ' parts');
eq($m['tables']['PENUMBRA_AUDIT']['parts'][1]['after'], $m['tables']['PENUMBRA_AUDIT']['parts'][0]['last_key'], 'part 2 starts after part 1\'s last key');
ok(strpos(implode("\n", $db->queries), 'WHERE "ID" > TO_NUMBER(:k)') !== false, 'resumes with WHERE key > :k');
eq(db_backup_verify_set($ss[0]['dir']), array(), 'verify passes');
ok(!flag($d, 'request'), 'no request after the last cycle');
eq(count($m['cycles']), 4, 'the manifest records each cycle');
rmtree($d);

// 2c. the runner's cycle cap: started 200 s into a cycle -> only 55 s
echo "2c. cycle cap\n";
$d = scratch('c'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(5000), $clock, 0.02);
runjob($d, $db, $clock, array('budget_secs' => 240), array('cycle_start' => $clock - 200));
$m = sets($d)[0]['manifest'];
$secs = $m['cycles'][0]['secs'];
ok($secs <= 60 && $secs >= 54, "stopped at 255 s into the runner's cycle, give or take one 200-row check ({$secs}s of work, not 240)");
rmtree($d);

// 2d. paused mid-set
echo "2d. pause\n";
$d = scratch('d'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(5000), $clock, 0.02);
penumbra_maintenance_flag_set('db_backup', 'paused', true, $d . '/state');
runjob($d, $db, $clock, array('budget_secs' => 30));
ok(!flag($d, 'request'), 'a paused job does not request its next cycle');
ok(strpos($LASTLOG, 'PAUSED') !== false, 'the log says it waits for Resume');
rmtree($d);

// 2e. a big table without a key never fits
echo "2e. keyless overrun\n";
$d = scratch('e'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026);
$fx = fixture(5); for ($i = 0; $i < 5000; $i++) $fx['PENUMBRA_THEMES']['rows'][] = array('NAME' => "t$i", 'CSS' => 'x');
$fx['PENUMBRA_THEMES']['len'] = 999999;   // sorted last so it gets a whole cycle
$db = new FakeDb($fx, $clock, 0.02); $AUDITED = array(); $codes = array();
for ($i = 0; $i < 4; $i++) { $codes[] = runjob($d, $db, $clock, array('budget_secs' => 30)); $clock += 300; }
$m = sets($d)[0]['manifest'];
eq($m['tables']['PENUMBRA_THEMES']['status'], 'failed', 'a keyless table that cannot fit a whole cycle is failed, not retried forever');
ok(strpos($m['tables']['PENUMBRA_THEMES']['error'], 'no single-column primary key') !== false, 'with the reason');
eq($m['status'], 'complete', 'the rest of the set still completes');
ok(in_array(1, $codes, true), 'that run exits 1 (the hub shows FAILED)');
eq(count($AUDITED) ? $AUDITED[count($AUDITED) - 1][0] : '', 'DB_BACKUP_FAIL', 'audited as DB_BACKUP_FAIL');
eq(glob(sets($d)[0]['dir'] . '/PENUMBRA_THEMES*'), array(), 'no partial file left for it');
$ck = penumbra_maintenance_checks_read('db_backup', $d . '/state');
ok($ck && strpos(implode(' ', $ck['warnings']), 'not backed up: PENUMBRA_THEMES') !== false, 'checks name it');
rmtree($d);

// 2f. a table that errors
echo "2f. failing table\n";
$d = scratch('f'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(), $clock, 0.01);
$db->fail['PENUMBRA_TAGS'] = true;
$code = runjob($d, $db, $clock, array(), array('unlimited' => true));
$m = sets($d)[0]['manifest'];
eq(array($m['status'], $m['tables']['PENUMBRA_TAGS']['status'], $m['tables']['PENUMBRA_REPORTS']['status']), array('in_progress', 'error', 'done'), 'one table errors; the others are taken; the set stays open');
for ($i = 0; $i < 2; $i++) { $clock += 300; $code = runjob($d, $db, $clock, array(), array('unlimited' => true)); }
$m = sets($d)[0]['manifest'];
eq(array($m['tables']['PENUMBRA_TAGS']['status'], $m['tables']['PENUMBRA_TAGS']['attempts'], $m['status'], $code), array('failed', 3, 'complete', 1), 'three attempts, then failed; the set completes with exit 1');
ok(strpos($m['tables']['PENUMBRA_TAGS']['error'], 'ORA-00942') !== false, 'the Oracle error is kept');
rmtree($d);

// 2g. columns change between cycles
echo "2g. column change mid-set\n";
$d = scratch('g'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $fx = fixture(5000); $db = new FakeDb($fx, $clock, 0.02);
runjob($d, $db, $clock, array('budget_secs' => 30)); $clock += 300;
$db->t['PENUMBRA_AUDIT']['cols'][] = col('NEWCOL', 'VARCHAR2');
for ($i = 0; $i < 6; $i++) { $ss = sets($d); if ($ss[0]['manifest']['status'] !== 'in_progress') break; runjob($d, $db, $clock, array('budget_secs' => 30)); $clock += 300; }
$m = sets($d)[0]['manifest'];
$rows = read_table(sets($d)[0]['dir'], $m, 'PENUMBRA_AUDIT');
eq(array($m['status'], count($rows), array_key_exists('NEWCOL', $rows[0])), array('complete', 5000, true), 'the table started over with the new column: 5000 rows, no duplicates, every part has NEWCOL');
eq(db_backup_verify_set(sets($d)[0]['dir']), array(), 'verify passes');
rmtree($d);

// 2h. retention through a run
echo "2h. retention\n";
$d = scratch('h'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(), $clock, 0.01);
foreach (array('2026-10-09_0130' => 5, '2026-10-10_0130' => 4, '2026-10-11_0130' => 3, '2026-10-12_0130' => 2) as $n => $daysAgo) {
    @mkdir("$d/bk/$n");
    file_put_contents("$d/bk/$n/manifest.json", json_encode(array('format' => 'penumbra-backup-1', 'set' => $n, 'status' => 'complete', 'started_ts' => (int)$clock - $daysAgo * 86400, 'tables' => array())));
    file_put_contents("$d/bk/$n/PENUMBRA_A.0001.jsonl.gz", 'x');
}
file_put_contents("$d/bk/2026-10-09_0130/notes.txt", 'mine');
@mkdir("$d/bk/keep-me"); file_put_contents("$d/bk/keep-me/PENUMBRA_A.0001.jsonl.gz", 'x');
runjob($d, $db, $clock, array('keep_days' => 2), array('unlimited' => true));
$left = array_values(array_filter(scandir("$d/bk"), function ($n) { return $n[0] !== '.'; }));
eq($left, array('2026-10-09_0130', '2026-10-12_0130', '2026-10-13_0130', 'keep-me'), 'keep 2: the new set + the newest old one; 10-10 and 10-11 removed; a foreign folder untouched');
eq(array_values(array_filter((array)@scandir("$d/bk/2026-10-09_0130"), function ($n) { return $n[0] !== '.'; })), array('notes.txt'), 'a set holding a file the job did not write: its own files removed, the folder and the foreign file kept');
rmtree($d);

// 2i. guards: disk, lock, abandoned set
echo "2i. guards\n";
$d = scratch('i'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(), $clock, 0.01); $AUDITED = array();
$code = runjob($d, $db, $clock, array('min_free' => PHP_INT_MAX));
eq(array($code, count(sets($d)), $db->began), array(2, 0, 0), 'not enough disk: exit 2, no set started, no database touched');
$ck = penumbra_maintenance_checks_read('db_backup', $d . '/state');
ok($ck && strpos($ck['warnings'][0], 'free on the backup disk') !== false, 'the hub is told why');
eq(count($AUDITED) ? $AUDITED[0][0] : '', 'DB_BACKUP_FAIL', 'audited');
file_put_contents($d . '/bk/db_backup.lock', '1');
eq(runjob($d, $db, $clock), 3, 'a fresh lock: exit 3 (already running)');
ok(is_file($d . '/bk/db_backup.lock'), 'and the other run\'s lock is left alone');
touch($d . '/bk/db_backup.lock', time() - 7200);
eq(runjob($d, $db, $clock, array(), array('unlimited' => true)), 0, 'a lock 2 h old is stale: removed, the run goes ahead');
rmtree($d);
$d = scratch('i2'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(), $clock, 0.01);
@mkdir("$d/bk/2026-10-12_0100");
file_put_contents("$d/bk/2026-10-12_0100/manifest.json", json_encode(array('format' => 'penumbra-backup-1', 'set' => '2026-10-12_0100', 'status' => 'in_progress', 'started_ts' => (int)$clock - 21 * 3600, 'tables' => array('PENUMBRA_A' => array('status' => 'pending')), 'cycles' => array())));
runjob($d, $db, $clock, array(), array('unlimited' => true));
$ss = sets($d);
eq(array($ss[0]['status'], $ss[1]['status']), array('abandoned', 'complete'), 'a set unfinished after 21 h is marked abandoned and a new set is taken');
rmtree($d);

// 2k. CLOBs read as slices, byte-exact
echo "2k. sliced CLOBs\n";
$hard = array(
    '1' => null,
    '2' => '',
    '3' => 'short',
    '4' => str_repeat("\u{e9}", 2000),                               // 2 slices, multibyte across the edge
    '5' => str_repeat('a', 1329) . "\u{1F600}" . str_repeat('b', 10),  // an emoji split by the 1330 edge
    '6' => str_repeat('L', 12000),                                   // longer than 8 slices
    '7' => "\u{1F600} smile",                                        // an emoji, no edge
    '8' => str_repeat('z', 10640),                                   // exactly 8 slices
    '9' => "{\"a\":\"line1\\nline2\"}\n\t \u{2713}",
    '10' => str_repeat('c', 10639) . "\u{1F600}",                    // an emoji split by the END of the last slice
    '11' => str_repeat("\u{1F600}", 2000),                           // nothing but emoji, none split ...
    '12' => 'x' . str_repeat("\u{1F600}", 2000),                     // ... and every edge inside one
);
// An emoji just before, on and just after every one of the seven edges. The 'S' in front of the second column moves each by one.
for ($e = 1; $e <= 7; $e++) foreach (array(-2, -1, 0, 1, 2) as $at) $hard[(string)(100 + 10 * $e + $at + 2)] = str_repeat('a', $e * 1330 + $at - 1) . "\u{1F600}" . str_repeat('b', 40);
foreach (array(array(false, 'live'), array(false, 'fffd'), array(true, 'live')) as list($refuse, $halves)) {
    $d = scratch('k' . (int)$refuse . $halves); $clock = (float)mktime(1, 30, 0, 10, 13, 2026);
    $fx = array('PENUMBRA_AUDIT' => array('pk' => array('ID'), 'len' => 1,
        'cols' => array(col('ID', 'NUMBER', 'N'), col('AFTER', 'CLOB'), col('SOURCE_DATA', 'CLOB')), 'rows' => array()));
    foreach ($hard as $id => $v) $fx['PENUMBRA_AUDIT']['rows'][] = array('ID' => (string)$id, 'AFTER' => $v, 'SOURCE_DATA' => $v === null ? 'x' : 'S' . $v);
    $db = new FakeDb($fx, $clock, 0.001); $db->refuseSlices = $refuse; $db->halves = $halves;
    $code = runjob($d, $db, $clock, array(), array('unlimited' => true));
    $ss = sets($d); $m = $ss[0]['manifest'];
    $got = array(); $got2 = array(); foreach (read_table($ss[0]['dir'], $m, 'PENUMBRA_AUDIT') as $r) { $got[$r['ID']] = $r['AFTER']; $got2[$r['ID']] = $r['SOURCE_DATA']; }
    $want = $hard; ksort($want); $want2 = array_map(function ($v) { return $v === null ? 'x' : 'S' . $v; }, $want);
    if (!$refuse) {
        eq(array($code, isset($m['tables']['PENUMBRA_AUDIT']['slice_fallback']), count($db->queries)), array(0, false, 1), ($halves === 'live' ? 'as the live database does it' : 'a database that writes half an emoji as U+FFFD') . ': exit 0, one statement, never refused');
        ok($got === $want && $got2 === $want2, 'every CLOB value byte-exact: NULL, empty, multibyte across an edge, an emoji before, on and after each of the 7 edges, nothing but emoji, longer than the slices, exactly 8 slices');
        ok(strpos($db->queries[0], ' = 1330 THEN DBMS_LOB.SUBSTR("AFTER", 1330, 9311) END') !== false && substr_count($db->queries[0], 'DBMS_LOB.GETLENGTH(') === 2, 'read as 8 slices + GETLENGTH per CLOB');
        ok($db->prefetches[0] < 500 && $db->prefetches[0] >= 200, 'with a smaller prefetch (' . $db->prefetches[0] . ' rows)');
        eq($db->values, 22, 'only the 22 values that need it are fetched whole: in each column 7 + 2 split by an edge (the last one by the end of the 8 slices, so too long) and one of 12,000; SOURCE_DATA one unit past 8 slices; the emoji-only text in the column where an edge splits it');
        eq($m['tables']['PENUMBRA_AUDIT']['refetched'], 22, 'the manifest counts them');
        eq(db_backup_verify_set($ss[0]['dir']), array(), 'verify passes');
    } else {
        ok($got === $want, 'the database refuses the sliced statement: the same rows, byte-exact, read the plain way');
        ok(!empty($m['tables']['PENUMBRA_AUDIT']['slice_fallback']) && strpos($LASTLOG, 'reading its CLOBs whole') !== false, 'the fallback is logged and recorded');
        eq($db->values, 0, 'no per-value fetches on the plain path');
    }
    rmtree($d);
}

// 2l. a sliced read the database refuses part way through
echo "2l. refused part way\n";
$d = scratch('l'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(50), $clock, 0.01); $db->refuseAt = 31; $AUDITED = array();
$code = runjob($d, $db, $clock, array(), array('unlimited' => true));
$ss = sets($d); $m = $ss[0]['manifest']; $a = $m['tables']['PENUMBRA_AUDIT'];
$rows = read_table($ss[0]['dir'], $m, 'PENUMBRA_AUDIT'); $fx = fixture(50);
eq(array($code, $m['status'], $a['status'], $a['attempts']), array(0, 'complete', 'done', 1), 'row 31 refused: the table is still taken, at the first try');
ok($rows === $fx['PENUMBRA_AUDIT']['rows'], 'all 50 rows, each once, in order, as they are in the database');
$qa = array_values(array_filter($db->queries, function ($q) { return strpos($q, 'PENUMBRA_AUDIT') !== false; }));
eq(array(count($qa), isset($qa[1]) ? $qa[1] : ''), array(2, 'SELECT "ID", "ACTION", "AFTER", "TS" FROM "NC_REPORTING"."PENUMBRA_AUDIT" WHERE "ID" > TO_NUMBER(:k) ORDER BY "ID"'), 'the rest read the plain way, from after the last row written');
eq(array(count($a['parts']), $a['parts'][0]['after'], $a['parts'][0]['last_key'], $a['parts'][0]['rows']), array(1, null, '50', 50), 'one part, its own start and end');
ok(strpos($a['slice_fallback'], 'ORA-22922') !== false && strpos($LASTLOG, 'PENUMBRA_AUDIT: sliced read refused after 30 rows (ORA-22922') !== false && strpos($LASTLOG, 'reading its CLOBs whole from there') !== false, 'recorded and logged, with the row it got to');
eq(db_backup_verify_set($ss[0]['dir']), array(), 'verify passes');
rmtree($d);
$d = scratch('l2'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(5000), $clock, 0.02);
runjob($d, $db, $clock, array('budget_secs' => 30)); $clock += 300; $db->refuseAt = 701;      // in the second cycle's part
for ($i = 0; $i < 6; $i++) { $m = sets($d)[0]['manifest']; if ($m['status'] !== 'in_progress') break; runjob($d, $db, $clock, array('budget_secs' => 30)); $clock += 300; $db->refuseAt = 0; }
$m = sets($d)[0]['manifest']; $a = $m['tables']['PENUMBRA_AUDIT'];
$ids = array_map('intval', array_column(read_table(sets($d)[0]['dir'], $m, 'PENUMBRA_AUDIT'), 'ID'));
eq(array($m['status'], $ids === range(1, 5000), !empty($a['slice_fallback'])), array('complete', true, true), 'refused inside a later cycle\'s part: 5000 rows, each once, in order');
eq($a['parts'][1]['after'], $a['parts'][0]['last_key'], 'that part still says where it started');
$last = end($db->queries);
ok(strpos($last, 'DBMS_LOB.SUBSTR("AFTER"') !== false, 'and the next part is read in slices again');
rmtree($d);
$d = scratch('l3'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026);
$db = new FakeDb(array('PENUMBRA_TAGS' => array('pk' => array('CODE'), 'len' => 5, 'cols' => array(col('CODE', 'VARCHAR2', 'N'), col('NOTE', 'CLOB')),
    'rows' => array(array('CODE' => 'b', 'NOTE' => 'two'), array('CODE' => 'a', 'NOTE' => 'one'), array('CODE' => 'C', 'NOTE' => null), array('CODE' => 'd', 'NOTE' => 'four')))), $clock, 0.01);
$db->refuseAt = 3;
runjob($d, $db, $clock, array(), array('unlimited' => true)); $m = sets($d)[0]['manifest'];
eq(array_column(read_table(sets($d)[0]['dir'], $m, 'PENUMBRA_TAGS'), 'NOTE', 'CODE'), array('C' => null, 'a' => 'one', 'b' => 'two', 'd' => 'four'), 'a text key carries on the same way');
rmtree($d);
$d = scratch('l4'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(50), $clock, 0.01); $db->refuseAt = 31; $db->refuseWhole = true;
runjob($d, $db, $clock, array(), array('unlimited' => true)); $m = sets($d)[0]['manifest']; $a = $m['tables']['PENUMBRA_AUDIT'];
eq(array($a['status'], $a['rows'], count($a['parts']), count(glob(sets($d)[0]['dir'] . '/PENUMBRA_AUDIT*'))), array('error', 0, 0, 0), 'refused both ways: an error, as before, and nothing half taken is left');
rmtree($d);

// 2m. every file is read back before it counts
echo "2m. read back\n";
$d = scratch('m'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(), $clock, 0.01);
runjob($d, $db, $clock, array(), array('unlimited' => true)); $m = sets($d)[0]['manifest'];
$lt = json_decode((string)@file_get_contents($d . '/state/db_backup_latest.json'), true);
eq(array($lt['files'], $lt['read_back'], $m['tables']['PENUMBRA_AUDIT']['parts'][0]['read_back']), array(4, 4, true), 'all 4 files read back, in the manifest and in the Health hub\'s summary');
ok(strpos($LASTLOG, 'reading, every file read back') !== false, 'the log says so');
ok(substr(db_backup_freshness($lt, (int)$clock + 60, true)['detail'], -22) === ', every file read back', 'and the hub\'s line');
$whole = sets($d)[0]['dir'] . '/PENUMBRA_AUDIT.0001.jsonl.gz';
$try = function ($p, $n) { try { db_backup_check_part($p, $n); return ''; } catch (Throwable $e) { return $e->getMessage(); } };
eq($try($whole, 30), '', 'a whole file with the rows that were written passes');
eq($try($whole, 31), 'PENUMBRA_AUDIT.0001.jsonl.gz holds 30 rows, 31 were written', 'one with another number of rows does not');
file_put_contents($d . '/cut.gz', substr(file_get_contents($whole), 0, (int)(filesize($whole) / 2)));
ok($try($d . '/cut.gz', 30) !== '', 'nor one cut short');
rmtree($d);
// A disk that fills up on the last flush: the finished file is cut in half before the job looks at it.
$cutter = function ($dir, $table, &$clock, &$times) { return function () use ($dir, $table, &$clock, &$times) {
    foreach (glob($dir . '/bk/*/' . $table . '.0001.jsonl.gz.tmp') as $p) { clearstatcache(); $n = filesize($p); if ($times > 0 && $n > 40) { $times--; $f = fopen($p, 'r+'); ftruncate($f, (int)($n / 2)); fclose($f); } }
    return $clock;
}; };
foreach (array(1, 99) as $times) {
    $bad = $times; $d = scratch('m' . $times); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(), $clock, 0.01);
    $opts = array('unlimited' => true, 'clock' => $cutter($d, 'PENUMBRA_REPORTS', $clock, $bad));
    $code = runjob($d, $db, $clock, array(), $opts); $m = sets($d)[0]['manifest']; $a = $m['tables']['PENUMBRA_REPORTS'];
    eq(array($m['status'], $a['status'], count($a['parts']), glob(sets($d)[0]['dir'] . '/PENUMBRA_REPORTS*')), array('in_progress', 'error', 0, array()), 'a file cut short on disk is not taken: an error, the file dropped, the set stays open');
    ok(strpos($a['error'], 'PENUMBRA_REPORTS.0001.jsonl.gz.tmp') !== false, 'the error names the file (' . $a['error'] . ')');
    for ($i = 0; $i < 2; $i++) { $clock += 300; if (sets($d)[0]['status'] === 'in_progress') $code = runjob($d, $db, $clock, array(), $opts); }
    $m = sets($d)[0]['manifest']; $a = $m['tables']['PENUMBRA_REPORTS'];
    if ($times === 1) {
        eq(array($code, $m['status'], $a['status'], $a['attempts'], $a['rows'], $a['error']), array(0, 'complete', 'done', 2, 3, null), 'the next cycle takes the table again: complete');
        eq(db_backup_verify_set(sets($d)[0]['dir']), array(), 'verify passes');
    } else {
        eq(array($code, $m['status'], $a['status'], $a['attempts']), array(1, 'complete', 'failed', 3), 'cut short every time: failed after three tries, the set completes with exit 1');
        $ck = penumbra_maintenance_checks_read('db_backup', $d . '/state');
        ok($ck && strpos(implode(' ', $ck['warnings']), 'not backed up: PENUMBRA_REPORTS') !== false, 'and the hub names it');
    }
    rmtree($d);
}

// 2n. how the tables are built goes in with the rows (dbrestore, 2026-12-16)
echo "2n. how the tables are built\n";
/** The account that owns the tables: its dictionary, and DBMS_METADATA as it prints. */
class FakeWriter {
    public $gone = false; public $refuse = ''; public $asked = 0;
    function plain($sql) { $this->asked++; if ($this->gone) throw new Exception('ORA-12170: TNS connect timeout (fake)'); }
    function timeout($ms) {}
    function close() {}
    function all($sql, array $b = array()) {
        $con = function ($n, $k, $t, $r = null, $rule = null) { return array('CONSTRAINT_NAME' => $n, 'CONSTRAINT_TYPE' => $k, 'TABLE_NAME' => $t, 'R_CONSTRAINT_NAME' => $r, 'DELETE_RULE' => $rule, 'INDEX_NAME' => $k === 'R' ? null : $n); };
        $ix = function ($n, $t) { return array('OWNER' => 'NC_REPORTING', 'INDEX_NAME' => $n, 'TABLE_NAME' => $t); };
        preg_match('/FROM (ALL_\w+)/', $sql, $m);
        switch ($m[1]) {
            case 'ALL_TABLES': return array_map(function ($t) { return array('TABLE_NAME' => $t); }, array('PENUMBRA_REPORTS', 'PENUMBRA_TAGS', 'PENUMBRA_THEMES', 'PENUMBRA_AUDIT', 'PENUMBRA_PEOPLE_STG'));
            case 'ALL_CONSTRAINTS': return array($con('PK_R', 'P', 'PENUMBRA_REPORTS'), $con('FK_A', 'R', 'PENUMBRA_AUDIT', 'PK_R', 'SET NULL'), $con('FK_T', 'R', 'PENUMBRA_TAGS', 'PK_R', 'NO ACTION'), $con('FK_OUT', 'R', 'PENUMBRA_TAGS', 'PK_ELSEWHERE', 'CASCADE'));
            case 'ALL_CONS_COLUMNS': return array(array('CONSTRAINT_NAME' => 'PK_R', 'COLUMN_NAME' => 'ID'), array('CONSTRAINT_NAME' => 'FK_A', 'COLUMN_NAME' => 'REPORT_ID'), array('CONSTRAINT_NAME' => 'FK_T', 'COLUMN_NAME' => 'RID'), array('CONSTRAINT_NAME' => 'FK_OUT', 'COLUMN_NAME' => 'X'));
            case 'ALL_INDEXES': return strpos($sql, "UNIQUENESS = 'UNIQUE'") ? array($ix('PK_R', 'PENUMBRA_REPORTS'), $ix('UX_T', 'PENUMBRA_TAGS')) : array($ix('PK_R', 'PENUMBRA_REPORTS'), $ix('UX_T', 'PENUMBRA_TAGS'), $ix('IX_A', 'PENUMBRA_AUDIT'), $ix('IX_S', 'PENUMBRA_PEOPLE_STG'));
            case 'ALL_IND_COLUMNS': return array(array('INDEX_NAME' => 'UX_T', 'COLUMN_NAME' => 'CODE'), array('INDEX_NAME' => 'UX_T', 'COLUMN_NAME' => 'RID'));
            case 'ALL_TRIGGERS': return array(array('OWNER' => 'NC_REPORTING', 'TRIGGER_NAME' => 'TR_R', 'TABLE_NAME' => 'PENUMBRA_REPORTS'));
            case 'ALL_TAB_COMMENTS': return array(array('TABLE_NAME' => 'PENUMBRA_REPORTS', 'COMMENTS' => "people's reports"));
            case 'ALL_TAB_PRIVS': return array(array('TABLE_NAME' => 'PENUMBRA_REPORTS', 'GRANTEE' => 'ORIED_RO', 'PRIVILEGE' => 'SELECT', 'GRANTABLE' => 'NO'), array('TABLE_NAME' => 'PENUMBRA_TAGS', 'GRANTEE' => 'X', 'PRIVILEGE' => 'DELETE', 'GRANTABLE' => 'YES'));
        }
        return array();
    }
    function value($sql, array $b = array()) {
        if ($b[':n'] === $this->refuse) throw new Exception("ORA-31603: object \"{$b[':n']}\" not found (fake)");
        if ($b[':k'] === 'TRIGGER') return "\n  CREATE OR REPLACE TRIGGER \"NC_REPORTING\".\"TR_R\" BEFORE INSERT ON \"NC_REPORTING\".\"PENUMBRA_REPORTS\"\nBEGIN\n  x := 1 / 2;\n  -- [table] is no marker here\nEND;\nALTER TRIGGER \"NC_REPORTING\".\"TR_R\" ENABLE";
        return $b[':k'] === 'TABLE' ? "\n  CREATE TABLE \"NC_REPORTING\".\"{$b[':n']}\" \n   (\t\"ID\" NUMBER, \n\t CONSTRAINT \"K_{$b[':n']}\" PRIMARY KEY (\"ID\")\n  USING INDEX \"NC_REPORTING\".\"SOME_IX\"  ENABLE\n   ) " : "\n  CREATE INDEX \"NC_REPORTING\".\"{$b[':n']}\" ON \"NC_REPORTING\".\"T\" (\"A\") ";
    }
}
$it = array(array('kind' => 'grant', 'table' => 'PENUMBRA_B', 'sql' => 'GRANT SELECT'), array('kind' => 'fk', 'table' => 'PENUMBRA_B', 'sql' => 'ALTER TABLE', 'name' => 'FK_1', 'parent' => 'PENUMBRA_A'), array('kind' => 'table', 'table' => 'PENUMBRA_B', 'sql' => "CREATE TABLE\n  a / b\n /"));
$txt = db_backup_definitions_text($it, '2026-12-17_0130', 'NC_REPORTING');
eq(db_backup_definitions_parse($txt), array($it[2], $it[1], $it[0]), 'definitions.sql reads back into its statements, tables first, then links, then grants');
eq(db_backup_definitions_parse(str_replace("\n", "\r\n", $txt)), array($it[2], $it[1], $it[0]), '... after an editor changed its line ends too');
eq(db_backup_fk_sql('S', array('name' => 'F', 'table' => 'A', 'cols' => array('X', 'Y'), 'parent' => 'B', 'pcols' => array('P', 'Q'), 'rule' => 'SET NULL')), 'ALTER TABLE "S"."A" ADD CONSTRAINT "F" FOREIGN KEY ("X", "Y") REFERENCES "S"."B" ("P", "Q") ON DELETE SET NULL', 'a link as SQL');
$d = scratch('n'); $clock = (float)mktime(1, 30, 0, 12, 17, 2026); $db = new FakeDb(fixture(400), $clock, 0.5); $wr = new FakeWriter();
$code = runjob($d, $db, $clock, array('budget_secs' => 150), array('writer' => $wr)); $n = $wr->asked;
for ($i = 0; $i < 9 && sets($d)[0]['status'] !== 'complete'; $i++) { $clock += 300; $code = runjob($d, $db, $clock, array('budget_secs' => 150), array('writer' => $wr)); }
$s = sets($d)[0]; $m = $s['manifest']; $items = db_backup_definitions_parse((string)@file_get_contents($s['dir'] . '/definitions.sql'));
ok($code === 0 && $i > 0 && $n === 1 && $wr->asked === 1, 'a set over several cycles: how the tables are built is read once');
$kinds = array_count_values(array_column($items, 'kind')); ksort($kinds);
eq($kinds, array('comment' => 1, 'fk' => 2, 'grant' => 2, 'index' => 2, 'table' => 4, 'trigger' => 2), 'the four tables of the set, two indexes, two links, the trigger and its switch, a comment, two grants');
eq(array(array_keys(array_filter($items, function ($x) { return strpos($x['sql'], 'PEOPLE_STG') !== false || strpos($x['sql'], 'PK_R"') !== false || strpos($x['sql'], 'SOME_IX') !== false || $x['sql'] === ''; })), $m['definitions']['statements'], isset($m['definitions']['error'])), array(array(), 13, false),
   'not the table that is left out, nor the index a key makes itself');
$by = function ($kind) use ($items) { return array_values(array_filter($items, function ($x) use ($kind) { return $x['kind'] === $kind; })); };
eq(array($by('fk')[0]['parent'], $by('fk')[1]['sql'], $by('comment')[0]['sql'], $by('grant')[1]['sql']), array('PENUMBRA_REPORTS', 'ALTER TABLE "NC_REPORTING"."PENUMBRA_TAGS" ADD CONSTRAINT "FK_T" FOREIGN KEY ("RID") REFERENCES "NC_REPORTING"."PENUMBRA_REPORTS" ("ID")',
   'COMMENT ON TABLE "NC_REPORTING"."PENUMBRA_REPORTS" IS \'people\'\'s reports\'', 'GRANT DELETE ON "NC_REPORTING"."PENUMBRA_TAGS" TO "X" WITH GRANT OPTION'), 'links, comments and grants as SQL; a link to a table that is not Penumbra\'s is left out');
ok(strpos($by('trigger')[0]['sql'], "x := 1 / 2;\n  -- [table] is no marker here\nEND;") !== false && strpos($by('trigger')[1]['sql'], 'ALTER TRIGGER') === 0, 'a trigger whole, and the statement that switches it on by itself');
$k = db_backup_dictionary($wr, 'NC_REPORTING', 'PENUMBRA\\_%'); eq(array($k['pk'], $k['unique']), array(array('PENUMBRA_REPORTS' => array('ID')), array('PENUMBRA_TAGS' => array('UX_T' => array('CODE', 'RID')))), 'keys, and unique indexes that are no constraint');
eq(db_backup_verify_set($s['dir']), array(), 'verify passes'); file_put_contents($s['dir'] . '/definitions.sql', 'x', FILE_APPEND);
eq(db_backup_verify_set($s['dir']), array('definitions.sql is missing or differs from the manifest'), '... and notices when the file is another');
ok(db_backup_remove_set($d . '/bk', $s['name']) === array() && !is_dir($s['dir']), 'an old set goes whole, definitions.sql with it');
rmtree($d);
foreach (array('gone' => 'the account that owns the tables cannot be reached', 'refuse' => 'one table cannot be read') as $how => $what) {
    $d = scratch('n' . $how); $clock = (float)mktime(1, 30, 0, 12, 17, 2026); $db = new FakeDb(fixture(), $clock, 0.01); $wr = new FakeWriter(); $how === 'gone' ? $wr->gone = true : $wr->refuse = 'PENUMBRA_TAGS';
    $code = runjob($d, $db, $clock, array(), array('unlimited' => true, 'writer' => $wr)); $s = sets($d)[0]; $m = $s['manifest'];
    $ck = penumbra_maintenance_checks_read('db_backup', $d . '/state'); $w = implode(' ', $ck ? $ck['warnings'] : array());
    ok($code === 0 && $s['status'] === 'complete' && $m['totals']['done'] === 4 && db_backup_verify_set($s['dir']) === array(), "$what: the rows are backed up all the same");
    ok(strpos($w, 'how the tables are built was not (fully) saved') !== false && strpos($w, $how === 'gone' ? 'ORA-12170' : 'table PENUMBRA_TAGS (ORA-31603') !== false, '... and the hub says it');
    eq(array(is_file($s['dir'] . '/definitions.sql'), isset($m['definitions']['statements']) ? $m['definitions']['statements'] : 0), $how === 'gone' ? array(false, 0) : array(true, 12), $how === 'gone' ? '... no half file' : '... the others are in the file');
    rmtree($d);
}

// 2o. failures and cycles, a row with a gap, a set half removed (2026-12-23, fsweep)
echo "2o. three tries, gaps, removing a set (fsweep)\n";
$d = scratch('o'); $clock = (float)mktime(1, 30, 0, 10, 13, 2026); $db = new FakeDb(fixture(9000), $clock, 0.02); $n = 0;
for ($i = 1; $i <= 12; $i++) {
    if ($i === 4 || $i === 6) $db->fail['PENUMBRA_AUDIT'] = true; else $db->fail = array();
    runjob($d, $db, $clock, array('budget_secs' => 30)); $clock += 300; $a = sets($d)[0]['manifest']['tables']['PENUMBRA_AUDIT']; if ($i === 6) $six = array($a['status'], $a['failures'], $a['attempts'] >= 6);
    if (sets($d)[0]['manifest']['status'] !== 'in_progress') break;
}
eq(array($six, $a['status'], count(read_table(sets($d)[0]['dir'], sets($d)[0]['manifest'], 'PENUMBRA_AUDIT'))), array(array('error', 2, true), 'done', 9000), 'FS-tries: a table of many cycles is given up after three failures, not after the first one past its third cycle');
rmtree($d);
$d = scratch('o2'); $f = "$d/bk/PENUMBRA_A.0001.jsonl.gz"; $plan = db_backup_column_plan(array(col('ID', 'NUMBER'), col('B', 'CLOB')))['columns'];
file_put_contents($f, gzencode(db_backup_header('s', 'NC', 'PENUMBRA_A', 1, $plan, array('name' => 'ID', 'kind' => 'n'), null, 'now', array()) . "\n[\"1\",\"x\"]\n" . db_backup_gap_line(array('B'), '["2",null]') . "\n[\"3\",\"y\"]\n" . db_backup_footer(3, '3', true) . "\n"));
$got = array(); $why = null; try { $r = db_backup_read_part($f, function ($row) use (&$got) { $got[] = $row[0]; return true; }); } catch (Throwable $e) { $r = array('rows' => $e->getMessage(), 'gaps' => 0); }
db_backup_read_part($f, function ($row) use (&$got) { $got[] = $row[0] . $row[1]; return true; }, null, null, function ($row, $h, $w) use (&$why) { $why = $w; $row[1] = '-'; return $row; });
try { $x = db_backup_check_part($f, 3); } catch (Throwable $e) { $x = $e->getMessage(); }
eq(array($r['rows'], $r['gaps'], $got, $why, $x === null), array(3, 1, array('1', '3', '1x', '2-', '3y'), array('gap' => array('B')), true), 'FS-gap: a marked row counts as a row and is given only to who asks for it');
$ask = array(); db_backup_read_part($f, function ($row) use (&$got) { $got = $row; return true; }, null, function ($row, $h) use (&$ask) { $ask[] = $row[0]; return $row[0] === '1'; }, function () { return null; }); eq(array($ask, $got), array(array('1', '2', '3'), array('1', 'x')), 'FS-want: rows that are not wanted are passed over before anything is done for them');
rmtree($d);
$d = scratch('o3'); mkdir("$d/bk/2026-10-01_0130"); foreach (array('manifest.json', 'definitions.sql', 'PENUMBRA_A.0001.jsonl.gz', 'PENUMBRA_B.0001.jsonl.gz') as $x) file_put_contents("$d/bk/2026-10-01_0130/$x", 'x');
$h = proc_open(array('powershell.exe', '-NoProfile', '-Command', "\$f = [IO.File]::Open('" . str_replace('/', '\\', "$d/bk/2026-10-01_0130/PENUMBRA_B.0001.jsonl.gz") . "', 'Open', 'Read', 'Read'); 'held'; [void][Console]::In.ReadLine(); \$f.Close()"), array(array('pipe', 'r'), array('pipe', 'w')), $pp); fgets($pp[1]);
$left = db_backup_remove_set("$d/bk", '2026-10-01_0130'); $in = array_values(array_diff(scandir("$d/bk/2026-10-01_0130"), array('.', '..'))); fwrite($pp[0], "\n"); fclose($pp[0]); fclose($pp[1]); proc_close($h);
eq(array($in, $left, sets($d)[0]['status']), array(array('PENUMBRA_B.0001.jsonl.gz', 'manifest.json'), array('PENUMBRA_B.0001.jsonl.gz', 'manifest.json'), 'no manifest'), 'FS-remove: a set that could not be removed whole keeps its manifest, so the next night can finish');
file_put_contents("$d/bk/2026-10-01_0130/manifest.json", json_encode(array('format' => 'penumbra-backup-1', 'status' => 'complete', 'started_ts' => 1, 'tables' => array()))); eq(array(db_backup_remove_set("$d/bk", '2026-10-01_0130'), sets($d)), array(array(), array()), 'FS-remove-next: and does');
rmtree($d);

// 2j. the job file only declares
echo "2j. job contract\n";
$code = php_strip_whitespace($app . '/db_backup_job.php') . php_strip_whitespace($app . '/db_backup_lib.php');
ok(preg_match('/(?<![\$\w])(exit|die)\s*[;(]/', $code) === 0, 'never exit()/die() (it runs inside the runner)');
ok(preg_match('/\b(define|ini_set|register_shutdown_function|set_time_limit|popen|proc_open|exec|shell_exec|system|passthru)\s*\(/', $code) === 0, 'no define/ini_set/shutdown handler/time limit, no process spawning (disabled on the server)');
ok(preg_match('/\b(oci_connect|oci_pconnect)\s*\(/', $code) === 0 && strpos($code, 'oci_new_connect') !== false, 'its own session (oci_new_connect), never the runner\'s cached one');
eq(preg_match_all('/->(all|rows)\(\s*\'(?!SELECT)/', $code), 0, 'every query the job sends starts with SELECT');
ok(strpos($code, 'SET TRANSACTION READ ONLY') !== false, 'reads inside SET TRANSACTION READ ONLY');

// ---------------------------------------------------------- 3. registry
echo "3. registry\n";
$jobs = penumbra_maintenance_jobs();
ok(isset($jobs['db_backup']), 'db_backup is a registered maintenance job');
eq(array($jobs['db_backup']['file'], $jobs['db_backup']['function'], $jobs['db_backup']['log_prefix'], $jobs['db_backup']['audit_action']),
   array('db_backup_job.php', 'db_backup_run', 'db_backup_', 'DB_BACKUP'), 'file, entry point, log prefix, audit action');
ok(function_exists($jobs['db_backup']['function']), 'its entry point is defined by its file');
$st = penumbra_maintenance_status(array('db_backup' => '01:30'), '2026-10-13 01:35', array('last' => array(), 'requested' => array(), 'paused' => array()));
eq($st['jobs']['db_backup']['will_run'], true, 'scheduled at 01:30 -> due on the 01:35 cycle');

echo "\nPASS: $PASS   FAIL: $FAIL\n";
echo $FAIL === 0 ? "RESULT: GREEN\n" : "RESULT: RED\n";
