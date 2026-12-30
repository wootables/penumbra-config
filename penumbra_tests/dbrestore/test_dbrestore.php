<?php
/**
 * dbrestore - pins the restore command (2026-12-16):
 *   db_restore_lib.php   every decision, as pure functions (section 1)
 *   db_restore_job.php   the whole command over an Oracle stand-in (ora_standin.php: real tables, keys and links in
 *                        SQLite), on sets the real backup job makes of that same database: a deleted report, changed
 *                        rows and their undo, schedules that came due, a short ID that is taken, rows without their
 *                        parent, a table that is gone, copies, a table without a key, failures part way, a value
 *                        changed on its way in, the rehearsal, damaged and older sets, history, the lock (sections 2-9)
 *   db_restore.php       the command line itself (section 10), penumbra_maintenance.php's entry, health.php, README
 *
 *   php -n -c <this folder>\sqlite.ini test_dbrestore.php <app folder>
 *
 * Tail must read "PASS: N   FAIL: 0" then "RESULT: GREEN".
 */
date_default_timezone_set('America/New_York');
ini_set('memory_limit', '1024M');
$app = isset($argv[1]) ? rtrim($argv[1], '/\\') : '';
if (!is_file($app . '/db_restore_job.php')) { echo "db_restore_job.php not found in '$app'\nRESULT: RED\n"; return; }
if (!class_exists('Pdo\\Sqlite')) { echo "SQLite is not loaded: start it with -n -c sqlite.ini\nRESULT: RED\n"; return; }

// the job's door: which account it asked for is part of what is tested
$DB = null; $ASKED = array(); $AUDIT = array(); $SAID = '';
function db_backup_connect($writer = false, $class = 'DbBackupOci') { global $DB, $ASKED; $ASKED[] = $writer ? 'writer' : 'reader'; $DB->reader = !$writer; return $DB; }
function logPenumbraAudit($id, $action, $before, $after, $msg, $x = array()) { global $AUDIT; $AUDIT[] = array('action' => $action, 'stats' => json_decode((string)$after, true), 'msg' => $msg); }
require $app . '/penumbra_maintenance.php';
require $app . '/db_restore_job.php';
require __DIR__ . '/ora_standin.php';

$PASS = 0; $FAIL = 0;
function ok($cond, $label) {
    global $PASS, $FAIL;
    if ($cond) { $PASS++; echo "  ok   $label\n"; } else { $FAIL++; echo "  FAIL $label\n"; }
}
function eq($got, $want, $label) {
    global $PASS, $FAIL;
    if ($got === $want) { $PASS++; echo "  ok   $label\n"; }
    else { $FAIL++; echo "  FAIL $label\n       want: " . substr(var_export($want, true), 0, 900) . "\n       got:  " . substr(var_export($got, true), 0, 900) . "\n"; }
}
function has($text, $part, $label) { ok(strpos($text, $part) !== false, $label . (strpos($text, $part) !== false ? '' : "\n       '$part' is not in:\n" . preg_replace('/^/m', '         ', substr($text, 0, 1500)))); }

$TMP = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_dbrestore_' . getmypid(); mkdir($TMP); mkdir("$TMP/log"); mkdir("$TMP/state");
$GLOBALS['db_backup_log_dir'] = "$TMP/log"; $GLOBALS['config'] = array('maintenance_state_dir' => "$TMP/state");   // never the server's own, should it run there
function wipe($d) { foreach ((array)@scandir($d) as $f) if ($f !== '.' && $f !== '..') { $p = "$d/$f"; is_dir($p) ? wipe($p) : @unlink($p); } @rmdir($d); }
register_shutdown_function(function () use ($TMP) { wipe($TMP); });

// ------------------------------------------------------------------------------------------------ 1. the decisions
echo "1. the command line\n";
$a = function ($s) { return db_restore_args($s === '' ? array() : explode(' ', $s)); };
$o = $a('reports 2026-12-16 --where id=5');
eq(array($o['mode'], $o['table'], $o['set'], $o['where'], $o['apply'], $o['overwrite']), array('table', 'PENUMBRA_REPORTS', '2026-12-16', array(array('ID', array('5'))), false, false), 'a table, a day, a condition; nothing is written unless it says so');
eq($a('PENUMBRA_AUDIT --where A=1 --where A=2 --where B=x=y')['where'], array(array('A', array('1', '2')), array('B', array('x=y'))), '--where: the same column twice is either value, another column is both, a value may hold =');
eq(array($a('--all')['mode'], $a('--report x-1')['report'], $a('--rehearse REPORTS AUDIT')['tables'], $a('--history REPORTS')['mode'], $a('--drop my_copy')['drop']),
   array('all', 'x-1', array('PENUMBRA_REPORTS', 'PENUMBRA_AUDIT'), 'history', 'MY_COPY'), 'the other modes');
foreach (array('' => 'which table', 'REPORTS AUDIT' => 'one table at a time', '--all REPORTS' => 'takes no table', '--all --where A=1' => 'goes with one table', '--wipe' => 'unknown option', 'REPORTS --where' => 'needs a value',
               'REPORTS --where 5' => 'COLUMN=VALUE', 'REPORTS --columns A' => '--overwrite', '--all --overwrite --columns A' => 'one table', 'REPORTS --into PENUMBRA_X' => 'at most 26', '--all --into X' => 'one table',
               'REPORTS --into X --overwrite' => '--where and --apply only', '--drop PENUMBRA_REPORTS' => 'removes a copy', '--all --rehearse' => 'at a time', 'REPORTS 2026-12-16 2026-12-15' => 'two backup sets',
               'x;drop' => 'neither', 'REPORTS --where --apply' => 'needs a value') as $line => $why) {
    $e = $a($line); ok(isset($e['error']) && strpos($e['error'], $why) !== false, "refused: '$line' ($why)" . (isset($e['error']) ? '' : ' - it was taken'));
}
ok(db_restore_set_arg_ok('undo_2026-12-16_140000') && !db_restore_set_arg_ok('2026-12-16_14') && !db_restore_set_arg_ok('../x'), 'set names: a day, a set, an undo set');
$sets = array(array('name' => '2026-12-15_0130', 'status' => 'complete'), array('name' => '2026-12-16_0130', 'status' => 'complete'), array('name' => '2026-12-16_0900', 'status' => 'in_progress'));
eq(array(db_restore_pick_set($sets, null)['name'], db_restore_pick_set($sets, '2026-12-15')['name'], db_restore_pick_set($sets, '2026-12-16')['name'], db_restore_pick_set($sets, '2026-12-16_0900')['name'], db_restore_pick_set($sets, '2026-12-14')),
   array('2026-12-16_0130', '2026-12-15_0130', '2026-12-16_0130', '2026-12-16_0900', null), 'the newest COMPLETE set, of a day too; by its whole name any set');

echo "1b. rows and keys\n";
$fp = function () { return db_restore_fp(func_get_args()); };
ok($fp(null, 'a') !== $fp('', 'a') && db_restore_fp_diff($fp('1', null, 'x'), $fp('1', '', 'y')) === array(1, 2), 'NULL is not an empty text; the places that differ');
eq(array(db_restore_norm("\xff\x00", 'b64'), db_restore_norm("caf\xe9", 's'), db_restore_norm(null, 'b64'), db_restore_norm("\u{1F600}", 's')), array('/wA=', "caf\u{FFFD}", null, "\u{1F600}"), 'a value read from a table is put as the files hold it');
eq(array(db_restore_key(array('a', '7'), array(1)), db_restore_key_values('7', 1), db_restore_key_values(db_restore_key(array('a"b', 'é/', null), array(0, 1, 2)), 3)), array('7', array('7'), array('a"b', 'é/', null)), 'a key as a string and back');
$seen = array(); $f = $fp('x');
eq(array(db_restore_row_key(array('x'), $f, array(), $seen), db_restore_row_key(array('x'), $f, array(), $seen), db_restore_row_key(array('x'), $f, array(0), $seen)), array($f . '#1', $f . '#2', 'x'), 'without a key a row is its content, the second of the same is the second');
$w = function ($where, $vals) { return db_restore_where($vals, array('A' => 0, 'B' => 1), $where); };
eq(array($w(array(array('A', array('1', '2'))), array('2', 'x')), $w(array(array('A', array('2')), array('B', array('y'))), array('2', 'x')), $w(array(array('A', array(''))), array(null, 'x')), $w(array(array('B', array('x'))), array('1', 'x  ')), $w(array(array('C', array('1'))), array('1', 'x'))),
   array(true, false, true, true, false), '--where: either value, every column, nothing after the = is empty, trailing blanks do not count, an unknown column matches nothing');
$fk = function ($rule, $have) { return array('at' => array(1), 'rule' => $rule, 'parent' => 'P', 'have' => $have); };
eq(array(db_restore_parents(array('1', '9'), array($fk('SET NULL', array('8' => 1)))), db_restore_parents(array('1', '9'), array($fk('CASCADE', array('8' => 1)))), db_restore_parents(array('1', '9'), array($fk('NO ACTION', array('9' => 1)))),
         db_restore_parents(array('1', null), array($fk('CASCADE', array()))), db_restore_parents(array('1', '9'), array($fk('CASCADE', null)))),
   array(array(array('1', null), 'cleared', 'P'), array(array('1', '9'), 'orphan', 'P'), array(array('1', '9'), 'ok', null), array(array('1', null), 'ok', null), array(array('1', '9'), 'ok', null)),
   'a parent that is not there: SET NULL clears the link, anything else keeps the row out; an empty link and an unknown parent pass');
$due = function ($act, $next) { return db_restore_is_due(array($act, $next), array('IS_ACTIVE' => 0, 'NEXT_RUN' => 1), '2026-12-16 14:00:00'); };
eq(array($due('1', '2026-12-16 09:00:00.000000'), $due('1', '2026-12-17 09:00:00.000000'), $due('0', '2026-12-16 09:00:00.000000'), $due('1', null), db_restore_is_due(array('x'), array('A' => 0), '2026')), array(true, false, false, false, false), 'due = active and its next run has passed');
$j = function ($want, $have, $only = array()) { return db_restore_judge(db_restore_fp($want), db_restore_fp($have), array('ID', 'TITLE', 'LAST_RUN', 'REPORT_ID'), array('LAST_RUN'), array('REPORT_ID'), $only); };
eq(array($j(array('1', 'a', 'x', '5'), array('1', 'a', 'x', '5')), $j(array('1', 'a', 'x', '5'), array('1', 'a', 'y', '5')), $j(array('1', 'a', 'x', '5'), array('1', 'a', 'y', null)), $j(array('1', 'a', 'x', '5'), array('1', 'b', 'y', null)),
         $j(array('1', 'a', 'x', '5'), array('1', 'a', 'x', '6')), $j(array('1', 'a', 'x', '5'), array('1', 'b', 'y', null), array('LAST_RUN')), $j(array('1', 'a', 'x', '5'), array('1', 'b', 'x', '5'), array('LAST_RUN'))),
   array(array('same', array()), array('upkeep', array()), array('link', array(3)), array('differs', array(1, 3)), array('differs', array(3)), array('differs', array(2)), array('same', array())),
   'a row that differs: the app\'s own bookkeeping, a link that was cleared (not one that points elsewhere), or a real change; --columns counts only its own');

echo "1c. columns and SQL\n";
$hc = function ($n, $type, $enc = 's', $virt = false) { return array('name' => $n, 'type' => $type, 'enc' => $enc, 'virtual' => $virt); };
$lc = function ($type, $null = true, $def = false, $virt = false) { return array('type' => $type, 'nullable' => $null, 'virtual' => $virt, 'default' => $def, 'on_null' => false); };
$c = db_restore_columns(array($hc('ID', 'NUMBER'), $hc('OLD', 'DATE'), $hc('V', 'NUMBER', 's', true), $hc('H', 'RAW', 'hex'), $hc('T', 'VARCHAR2')),
                        array('ID' => $lc('NUMBER', false), 'V' => $lc('NUMBER', true, false, true), 'H' => $lc('RAW'), 'T' => $lc('CLOB'), 'N1' => $lc('DATE'), 'N2' => $lc('DATE', false), 'N3' => $lc('DATE', false, true)));
eq(array(array_column($c['use'], 'name'), array_column($c['use'], 'at'), $c['use'][1]['expr'], $c['lost'], $c['new'], $c['need'], $c['type']), array(array('ID', 'H', 'T'), array(0, 3, 4), 'RAWTOHEX("H")', array('OLD'), array('N1', 'N2', 'N3'), array('N2'), array('T' => 'VARCHAR2 -> CLOB')),
   'columns: a virtual one is never written, one that is gone is named, a new one without a default stops the restore');
$cols = array($hc('ID', 'NUMBER'), $hc('BODY', 'CLOB'), $hc('D', 'DATE'), $hc('PIC', 'BLOB', 'b64'), $hc('NAME', 'VARCHAR2'));
eq(db_restore_insert_sql('S', 'T', $cols, array('s', 'l', 's', 'n', 's')), 'INSERT INTO "S"."T" ("ID", "D", "PIC", "NAME", "BODY") VALUES (TO_NUMBER(:c0), TO_DATE(:c2, \'YYYY-MM-DD HH24:MI:SS\'), NULL, :c4, :c1)', 'INSERT: what goes in as a LOB last (ORA-24816)');
eq(db_restore_insert_sql('S', 'T', array($cols[0], $cols[4]), array('s', 's'), true), 'BEGIN FORALL i IN 1 .. :n INSERT INTO "S"."T" ("ID", "NAME") VALUES (TO_NUMBER(:c0(i)), :c1(i)); END;', '... many rows at once');
eq(db_restore_update_sql('S', 'T', $cols, array(1 => 'e', 4 => 's'), array($cols[0])), 'UPDATE "S"."T" SET "BODY" = EMPTY_CLOB(), "NAME" = :c4 WHERE "ID" = TO_NUMBER(:k0)', 'UPDATE: only the places named, on the key');
$x = array(); foreach (array('NUMBER', 'FLOAT', 'DATE', 'TIMESTAMP(6)', 'TIMESTAMP(6) WITH TIME ZONE', 'TIMESTAMP(6) WITH LOCAL TIME ZONE', 'RAW', 'BINARY_DOUBLE', 'INTERVAL DAY(2) TO SECOND(6)', 'VARCHAR2') as $t) $x[] = preg_replace('/\(:b.*/', '', db_restore_expr($t, ':b'));
eq($x, array('TO_NUMBER', 'TO_NUMBER', 'TO_DATE', 'TO_TIMESTAMP', 'TO_TIMESTAMP_TZ', 'TO_TIMESTAMP', 'HEXTORAW', 'TO_BINARY_DOUBLE', 'TO_DSINTERVAL', ':b'), 'every type has its way back');
eq(array(db_restore_form('CLOB', ''), db_restore_form('CLOB', null), db_restore_form('CLOB', str_repeat('x', 4000)), db_restore_form('CLOB', str_repeat('x', 4001)), db_restore_form('BLOB', null), db_restore_form('BLOB', ''), db_restore_form('BLOB', 'x'), db_restore_form('VARCHAR2', '')),
   array('e', 's', 's', 'l', 'n', 'e', 'l', 's'), 'an empty CLOB is written as one, not as NULL; over 4,000 bytes a LOB; a BLOB always');
eq(db_restore_order(array('TAGS', 'A', 'REPORTS', 'B'), array(array('table' => 'TAGS', 'parent' => 'REPORTS'), array('table' => 'A', 'parent' => 'A'), array('table' => 'REPORTS', 'parent' => 'B'), array('table' => 'X', 'parent' => 'TAGS'))), array('A', 'B', 'REPORTS', 'TAGS'), 'parents before children');
eq(db_restore_order(array('A', 'B', 'C'), array(array('table' => 'A', 'parent' => 'B'), array('table' => 'B', 'parent' => 'A'))), array('C', 'A', 'B'), '... and a ring does not hang');
eq(array(db_restore_seq_behind('5', '5'), db_restore_seq_behind('6', '5'), db_restore_seq_behind('1', null), db_restore_seq_behind(null, '5')), array(true, false, false, false), 'the number generator is behind when the next number is taken');
$no = 0; $sql = "\n CREATE TABLE \"S\".\"PENUMBRA_A\" (\"ID\" NUMBER, CONSTRAINT \"PK_A\" PRIMARY KEY (\"ID\"))";
eq(db_restore_rename($sql, 'S', array('PENUMBRA_A' => 'PNBRST_A'), 'PNBRST_A_', $no), "\n CREATE TABLE \"S\".\"PNBRST_A\" (\"ID\" NUMBER, CONSTRAINT \"PNBRST_A_1\" PRIMARY KEY (\"ID\"))", 'a definition under another name: the table and its constraints');
eq(db_restore_rename('CREATE UNIQUE INDEX "S"."UX" ON "S"."PENUMBRA_A" ("B")', 'S', array('PENUMBRA_A' => 'PNBRST_A'), 'PNBRST_A_', $no), 'CREATE UNIQUE INDEX "S"."PNBRST_A_2" ON "S"."PNBRST_A" ("B")', '... and its indexes, the numbers go on');
try { db_restore_rename('ALTER TABLE "S"."PENUMBRA_A" ADD CONSTRAINT "F" FOREIGN KEY ("B") REFERENCES "S"."PENUMBRA_B" ("ID")', 'S', array('PENUMBRA_A' => 'PNBRST_A'), 'P', $no); $x = 'it went through'; } catch (Exception $e) { $x = $e->getMessage(); }
has($x, 'still names PENUMBRA_B', 'a copy whose definition still names a live table is refused');
eq(array(db_restore_ago(40), db_restore_ago(7200), db_restore_ago(86400 * 3), db_restore_n(1), db_restore_n(1234, 'table')), array('1 minute', '2 hours', '3 days', '1 row', '1,234 tables'), 'words for ages and counts');

echo "1d. the journal's files (fsweep; over the job: bigfile)\n";
$up = db_restore_upkeep('PENUMBRA_FILES'); eq(array($up, db_restore_upkeep_row($up, 'note') === $up, in_array('KEYWORDS', db_restore_upkeep_row($up, 'file_notices'), true)), array(array('TEXT_STATE', 'TEXT_BODY', 'TEXT_FOLD', 'TEXT_AT'), true, true), 'FS-upkeep: the words read from a file are the app\'s own; its keywords are not, except where they hold which expiry mails went out');
eq(array(substr(db_restore_identity_sql('S', 'T', 'ID', 'ALWAYS', true), -26), substr(db_restore_identity_sql('S', 'T', 'ID', 'ALWAYS', 71), -16), substr(db_restore_identity_sql('S', 'T', 'ID', 'ALWAYS'), -13)), array(' (START WITH LIMIT VALUE))', '(START WITH 71))', ' AS IDENTITY)'), 'FS-start: numbers go on after the highest, or from a number of ours');
$b = str_repeat("\x00\xfe", 9000); $rf = db_backup_blob_ref(hash('sha256', $b), 18000); $sm = str_repeat('x', 16383); $ex = str_repeat('y', 16384);
eq(array(db_restore_brief(base64_encode($b), 'b64'), db_restore_brief($rf, 'b64'), db_restore_live($b, 'b64'), db_restore_brief(base64_encode($sm), 'b64') === db_restore_live($sm, 'b64'), db_restore_brief(base64_encode($ex), 'b64') === db_restore_live($ex, 'b64'), db_restore_brief(null, 'b64'), db_restore_brief('abc', 's'), db_restore_live(false, 's') === db_restore_live('', 's')),
   array($rf, $rf, $rf, true, true, null, 'abc', false), 'FS-brief: a big file is compared by its SHA-256 and length, from the set, the store or the table; one byte under 16 KB as it is; what cannot be read is like nothing');
$at = array('ID' => 0, 'TEXT_STATE' => 1, 'TEXT_BODY' => 2, 'TEXT_FOLD' => 3, 'TEXT_AT' => 4); $row = array('1', 'ok', null, 'f', 't');
eq(array(db_restore_mend_gap('PENUMBRA_FILES', $at, $row, array('TEXT_BODY')), db_restore_mend_gap('PENUMBRA_FILES', $at, $row, array('FILE_DATA', 'TEXT_BODY')), db_restore_mend_gap('PENUMBRA_X', $at, $row, array('TEXT_BODY'))), array(array('1', null, null, null, null), null, null), 'FS-mend: a file whose words alone are missing goes back unread, anything else stays out');
$p = db_restore_blank('PENUMBRA_X', 'PENUMBRA_X'); $p['insert'] = array('1' => 'f', '2' => 'f'); $p['lost'] = array('3' => 'why'); $p2 = $p; $p2['stop'] = array('x'); $p2['set_rows'] = 9;
eq(array(db_restore_has_work($p), db_restore_stuck($p), db_restore_has_work($p2), db_restore_stuck($p2)), array(true, 1, false, 3), 'FS-stuck: a table that takes no row now is no work, its rows cannot go back');
$own = array('t1', 'adm', 'own'); $rep = array('t2', 'adm', 'case'); $nu = array('t3', 'lee', 'new');
eq(array(db_restore_hold_mark($rep, $rep, null, true), db_restore_hold_mark($rep, $rep, null, null), db_restore_hold_mark($rep, $rep, null, false), db_restore_hold_mark($rep, $rep, $nu, false), db_restore_hold_mark(null, null, $nu, false), db_restore_hold_mark($own, $rep, null, true), db_restore_hold_mark($own, $rep, $nu, false), db_restore_hold_mark($rep, null, null, false), db_restore_hold_mark(null, $rep, null, true)),
   array(null, $rep, $rep, $nu, $nu, $own, $own, $rep, null), 'FS-hold-rule: the hold a file goes back with: its report\'s as it is now, its own as it was, and what is not known to be over stays');
eq(array(db_restore_hold_notes(db_restore_blank('A', 'A')['holds']), count(db_restore_hold_notes(array('over' => array(7 => 1), 'now' => array(8 => 2), 'unknown' => array(9 => 1), 'free' => array(9 => 1))))), array(array(), 4), 'FS-hold-notes: nothing to say about no hold');

// ------------------------------------------------------------------------------------------------ 2. a database, and sets of it
/** The tables as they are (names, keys, links, number generators), a few of each; every text holds ZQX, which no output may. */
function world(array $change = array()) {
    $db = new OraStandIn(); $s = '"NC_REPORTING".';
    $id = function ($how) { return '"ID" NUMBER GENERATED ' . $how . ' AS IDENTITY MINVALUE 1 MAXVALUE 9999999999999999999999999999 INCREMENT BY 1 START WITH 1 CACHE 20 NOORDER  NOCYCLE  NOKEEP  NOSCALE  NOT NULL ENABLE'; };
    $pk = function ($n, $c) { return " CONSTRAINT \"$n\" PRIMARY KEY (\"" . implode('", "', (array)$c) . "\")\n  USING INDEX  ENABLE"; };
    $tables = $change + array(
        'REPORTS' => array($id('ALWAYS'), '"SHORT_ID" VARCHAR2(50 CHAR) NOT NULL ENABLE', '"TITLE" VARCHAR2(4000 CHAR)', '"STATE_DATA" CLOB', '"CREATED_AT" TIMESTAMP (6) DEFAULT SYSTIMESTAMP', '"LAST_RUN_AT" DATE', '"LAST_ROW_COUNT" NUMBER', $pk('PK_PENUMBRA_REPORTS', 'ID'), " UNIQUE (\"SHORT_ID\")\n  USING INDEX  ENABLE"),
        'REPORT_TAGS' => array('"REPORT_ID" NUMBER NOT NULL ENABLE', '"TAG" VARCHAR2(40 CHAR) NOT NULL ENABLE', $pk('PK_PENUMBRA_REPORT_TAGS', array('REPORT_ID', 'TAG'))),
        'REPORT_VERIFY' => array('"REPORT_ID" NUMBER NOT NULL ENABLE', '"STATUS" VARCHAR2(20 CHAR)', '"NOTIFIED_AT" DATE', $pk('PK_PENUMBRA_REPORT_VERIFY', 'REPORT_ID')),
        'AUDIT' => array($id('BY DEFAULT'), '"REPORT_ID" NUMBER', '"ACTION" VARCHAR2(30 CHAR)', '"TIMESTAMP" TIMESTAMP (6) DEFAULT SYSTIMESTAMP', '"BEFORE_DATA" CLOB', '"AFTER_DATA" CLOB', '"SOURCE_DATA" CLOB', $pk('PK_PENUMBRA_AUDIT', 'ID')),
        'PEOPLE' => array('"EMPLID" VARCHAR2(11 CHAR) NOT NULL ENABLE', '"NAME" VARCHAR2(100 CHAR)', '"LAST_SEEN" DATE', $pk('PK_PENUMBRA_PEOPLE', 'EMPLID')),
        'PEOPLE_TAGS' => array('"EMPLID" VARCHAR2(11 CHAR) NOT NULL ENABLE', '"TAG" VARCHAR2(40 CHAR) NOT NULL ENABLE', $pk('PK_PENUMBRA_PEOPLE_TAGS', array('EMPLID', 'TAG'))),
        'SCHEDULED_TASKS' => array($id('BY DEFAULT'), '"REPORT_ID" VARCHAR2(50 CHAR) NOT NULL ENABLE', '"IS_ACTIVE" NUMBER DEFAULT 1', '"NEXT_RUN" TIMESTAMP (6)', '"LAST_RUN" TIMESTAMP (6)', '"RECIPIENTS" CLOB', $pk('PK_PENUMBRA_SCHEDULED_TASKS', 'ID')),
        'IMPORTS' => array($id('ALWAYS'), '"REPORT_ID" NUMBER', '"NAME" VARCHAR2(200 CHAR)', '"BYTES" NUMBER', '"KB" NUMBER GENERATED ALWAYS AS ("BYTES"/1024) VIRTUAL ', '"LAST_USED" DATE', $pk('PK_PENUMBRA_IMPORTS', 'ID')),
        'JOURNAL' => array($id('BY DEFAULT ON NULL'), '"REPORT_ID" NUMBER', '"NOTE_TEXT" CLOB NOT NULL ENABLE', '"PHOTO" BLOB', '"CREATED_AT" TIMESTAMP (6)', $pk('PK_PENUMBRA_JOURNAL', 'ID')),
        'PALETTE_MISSES' => array('"TERM" VARCHAR2(200 CHAR)', '"ASKED_AT" DATE'),
        'MIX' => array('"ID" NUMBER NOT NULL ENABLE', '"BODY" CLOB', '"NOTE" VARCHAR2(4000 CHAR)', '"AMOUNT" NUMBER(20,4)', '"HASH" RAW(16)', '"AT_ZONE" TIMESTAMP (6) WITH TIME ZONE', '"CODE" VARCHAR2(10 CHAR)', '"PIC" BLOB', $pk('PK_PENUMBRA_MIX', 'ID')),
    );
    foreach ($tables as $n => $l) $db->plain("CREATE TABLE {$s}\"PENUMBRA_$n\" \n   (\t" . implode(", \n\t", $l) . "\n   ) ");
    $fk = function ($t, $n, $c, $p, $pc, $rule) use ($db, $s) { $db->plain("ALTER TABLE {$s}\"PENUMBRA_$t\" ADD CONSTRAINT \"$n\" FOREIGN KEY (\"$c\") REFERENCES {$s}\"PENUMBRA_$p\" (\"$pc\")" . $rule); };
    $fk('REPORT_TAGS', 'FK_TAG_REPORT', 'REPORT_ID', 'REPORTS', 'ID', ' ON DELETE CASCADE');
    $fk('REPORT_VERIFY', 'FK_VERIFY_REPORT', 'REPORT_ID', 'REPORTS', 'ID', ' ON DELETE CASCADE');
    $fk('AUDIT', 'FK_AUDIT_REPORT', 'REPORT_ID', 'REPORTS', 'ID', ' ON DELETE SET NULL');
    $fk('PEOPLE_TAGS', 'FK_PEOPLE_TAG', 'EMPLID', 'PEOPLE', 'EMPLID', '');
    $db->plain("CREATE INDEX {$s}\"IX_PENUMBRA_AUDIT_RPT\" ON {$s}\"PENUMBRA_AUDIT\" (\"REPORT_ID\")");
    $db->plain("CREATE UNIQUE INDEX {$s}\"UX_PENUMBRA_MIX_CODE\" ON {$s}\"PENUMBRA_MIX\" (\"CODE\")");
    $db->plain("CREATE OR REPLACE EDITIONABLE TRIGGER {$s}\"PENUMBRA_MIX_BI\" BEFORE INSERT ON {$s}\"PENUMBRA_MIX\" FOR EACH ROW\nBEGIN\n  NULL;\nEND;");
    $db->plain("COMMENT ON TABLE {$s}\"PENUMBRA_REPORTS\" IS 'The reports, people''s own'");
    $db->plain("COMMENT ON COLUMN {$s}\"PENUMBRA_REPORTS\".\"STATE_DATA\" IS 'JSON'");
    foreach (array_keys($tables) as $n) $db->plain("GRANT SELECT ON {$s}\"PENUMBRA_$n\" TO \"ORIED_RO\"");

    $long = function ($i, $len) { $x = "ZQX $i \u{e9} "; while (strlen($x) < $len) $x .= "line $i of it, " . ($i % 3 ? 'plain' : "\u{1F600}") . "\n"; return $x; };
    for ($i = 1; $i <= 6; $i++) $db->add('PENUMBRA_REPORTS', array('SHORT_ID' => array(1 => 'rpt-one', 'rpt-two', 'rpt-three', 'rpt-four', 'rpt-five', '5')[$i], 'TITLE' => "ZQX title $i", 'STATE_DATA' => $long($i, array(1 => 50, 3999, 4100, 30000, 1330, 0)[$i]),
        'CREATED_AT' => "2026-01-0$i 08:00:00.123456", 'LAST_RUN_AT' => '2026-12-15 10:00:00', 'LAST_ROW_COUNT' => (string)(100 * $i)));
    foreach (array(array(1, 'a'), array(3, 'b'), array(3, 'c'), array(4, 'a')) as $x) $db->row('PENUMBRA_REPORT_TAGS', array('REPORT_ID' => $x[0], 'TAG' => "ZQX-{$x[1]}"));
    $db->row('PENUMBRA_REPORT_VERIFY', array('REPORT_ID' => 3, 'STATUS' => 'ZQX-V', 'NOTIFIED_AT' => null));
    for ($i = 1; $i <= 1250; $i++) $db->add('PENUMBRA_AUDIT', array('REPORT_ID' => $i % 9 < 6 ? (string)($i % 9 + 1) : null, 'ACTION' => 'SAVE', 'TIMESTAMP' => sprintf('2026-11-%02d 10:%02d:00.000000', $i % 28 + 1, $i % 60),
        'BEFORE_DATA' => $i % 5 ? "ZQX $i" : null, 'AFTER_DATA' => $i % 50 ? ($i % 7 ? null : '') : $long($i, 5000), 'SOURCE_DATA' => $i % 401 ? ($i % 100 ? null : $long($i, 3000)) : $long($i, 14000)));
    foreach (array('000123', '000200', '000300', '1000') as $i => $e) $db->row('PENUMBRA_PEOPLE', array('EMPLID' => $e, 'NAME' => "ZQX person $i", 'LAST_SEEN' => '2026-12-15 00:00:00'));
    $db->row('PENUMBRA_PEOPLE_TAGS', array('EMPLID' => '000200', 'TAG' => 'ZQX-t'));
    foreach (array(array('rpt-three', 1, '2026-12-16 09:00:00.000000'), array('rpt-three', 1, '2026-12-17 09:00:00.000000'), array('rpt-one', 0, '2026-12-16 09:00:00.000000'), array('5', 0, null)) as $x)
        $db->add('PENUMBRA_SCHEDULED_TASKS', array('REPORT_ID' => $x[0], 'IS_ACTIVE' => $x[1], 'NEXT_RUN' => $x[2], 'LAST_RUN' => null, 'RECIPIENTS' => 'ZQX@x'));
    foreach (array(array(3, 2048), array(null, 1536), array(1, 0)) as $x) $db->add('PENUMBRA_IMPORTS', array('REPORT_ID' => $x[0], 'NAME' => 'ZQX file', 'BYTES' => $x[1], 'LAST_USED' => '2026-12-01 00:00:00'));
    foreach (array(array('', null), array("ZQX \u{1F600}", "\x00\xff\x89PNG\r\n"), array($long(7, 9000), ''), array('ZQX', str_repeat("\x01\xfe", 5000))) as $i => $x) $db->add('PENUMBRA_JOURNAL', array('REPORT_ID' => $i % 2 ? '3' : '1', 'NOTE_TEXT' => $x[0], 'PHOTO' => $x[1], 'CREATED_AT' => '2026-12-01 00:00:00.000000'));
    foreach (array('ZQX a', 'ZQX a', 'ZQX a', 'ZQX b', null) as $x) $db->row('PENUMBRA_PALETTE_MISSES', array('TERM' => $x, 'ASKED_AT' => '2026-12-02 00:00:00'));
    if (!isset($change['MIX'])) foreach (array(array('0.5', $long(1, 6000), str_repeat("n\u{e9}", 1300)), array('-1234567890123456.75', 'ZQX', null), array('.25', null, 'x')) as $i => $x)
        $db->row('PENUMBRA_MIX', array('ID' => $i + 1, 'BODY' => $x[1], 'NOTE' => $x[2], 'AMOUNT' => $x[0], 'HASH' => $i ? hex2bin('00ff10ab') : null, 'AT_ZONE' => $i ? '2026-12-01 00:00:00.500000 -05:00' : null, 'CODE' => "C$i", 'PIC' => $i === 1 ? "\x89\x00" : null));
    $db->commit(); $db->t['PENUMBRA_AUDIT']['size'] = 99;
    return $db;
}
/** The night's backup of a database, $hours ago. */
function backup($db, $root, $hours, $definitions = true) {
    global $TMP; $T = time() - (int)(3600 * $hours);
    ob_start();
    $code = db_backup_run(array('db' => $db, 'settings' => array('dir' => $root) + db_backup_settings(null), 'state_dir' => "$TMP/state", 'cycle_start' => null, 'clock' => function () use ($T) { return (float)$T; }) + ($definitions ? array('writer' => $db) : array()));
    $GLOBALS['SAID'] .= ob_get_clean();
    return $code === 0 ? db_backup_set_name($T) : "backup failed ($code): " . $GLOBALS['SAID'];
}
/** One command. [exit code, what it said] */
function go($line, $db, $root) {
    global $DB, $SAID; $DB = $db; $db->sql = array();
    $o = db_restore_args(is_array($line) ? $line : explode(' ', $line));
    if (isset($o['error'])) return array(64, $o['error']);
    ob_start(); $code = db_restore_run($o, array('settings' => array('dir' => $root) + db_backup_settings(null))); $out = ob_get_clean();
    $SAID .= $out; $db->reader = false;
    return array($code, $out);
}
/** Every live table's rows. */
function all($db) { $r = array(); foreach ($db->t as $n => $x) if (strpos($n, 'PENUMBRA_') === 0) $r[$n] = $db->content($n); ksort($r); return $r; }
/** ... and how they are built, without what numbers the generators are at and the names the database made up. */
function built($db) {
    $r = array();
    foreach ($db->t as $n => $x) { unset($x['size'], $x['id']['seq'], $x['id']['last']); foreach ($x['uq'] as $k => $c) if (strpos($k, 'SYS_C') === 0) { unset($x['uq'][$k]); $x['uq']['SYS_C'] = $c; } ksort($x['fk']); ksort($x['ix']); $r[$n] = $x; }
    ksort($r); return $r;
}
function differ($a, $b) { $d = array(); foreach ($a + $b as $n => $x) if (!isset($a[$n], $b[$n]) || $a[$n] !== $b[$n]) $d[] = substr($n, 9); sort($d); return $d; }
function q($db, $sql) { return $db->run(preg_replace('/\b(PENUMBRA_\w+)\b/', '"NC_REPORTING"."$1"', $sql, 1)); }
/** A report as the app deletes it: the row, and by itself the import's link. */
function gone($db, $id) { q($db, "DELETE FROM PENUMBRA_REPORTS WHERE ID = $id"); q($db, "UPDATE PENUMBRA_IMPORTS SET REPORT_ID = NULL WHERE REPORT_ID = $id"); }

echo "2. the sets\n";
$ROOT = "$TMP/sets"; mkdir($ROOT); $db = world(); $WAS = all($db); $BUILT = built($db);
$S = backup($db, $ROOT, 12);
eq(array(db_backup_set_name_ok($S), db_backup_verify_set("$ROOT/$S")), array(true, array()), 'the backup job takes a set of the stand-in, and the set is whole');
$man = db_backup_manifest_read("$ROOT/$S"); $items = db_backup_definitions_parse(file_get_contents("$ROOT/$S/definitions.sql"));
eq(array(array_sum(array_column($man['tables'], 'rows')), $man['definitions']['statements'], count($items)), array(array_sum(array_map('count', $WAS)), 11 + 2 + 4 + 2 + 2 + 11, 32), 'every row, and how the tables are built: 11 tables, 2 indexes, 4 links, a trigger and its switch, 2 comments, 11 grants');
ok(all($db) === $WAS && $db->reader === false, 'the backup wrote nothing');

// ------------------------------------------------------------------------------------------------ 3. a deleted report
echo "3. a report is deleted\n";
$db = world(); gone($db, 3); q($db, "DELETE FROM PENUMBRA_SCHEDULED_TASKS WHERE ID = 2"); $now = all($db);
eq(differ($WAS, $now), array('AUDIT', 'IMPORTS', 'REPORTS', 'REPORT_TAGS', 'REPORT_VERIFY', 'SCHEDULED_TASKS'), 'the database took its tags and its Verified state, and cleared its links');
$ASKED = array(); list($code, $out) = go('--report rpt-three', $db, $ROOT);
eq(array($code, $ASKED, all($db) === $now), array(0, array('reader'), true), 'looked at: exit 0, as the read account, nothing written');
$links = 0; for ($i = 1; $i <= 1250; $i++) if ($i % 9 === 2) $links++;
ok(preg_match('/^  REPORTS +1 +0 +1 +0$/m', $out) && preg_match('/^  REPORT_TAGS +2 +0 +2 +0$/m', $out) && preg_match("/^  AUDIT +$links +$links +0 +0   $links cleared links$/m", $out) && preg_match('/^  IMPORTS +1 +1 +0 +0   1 cleared link$/m', $out) && preg_match('/^  SCHEDULED_TASKS +2 +1 +1 +0$/m', $out),
   'one line a table: what is missing, whose link was cleared' . "\n" . $out);
has($out, 'The same command with --apply does it.', '... and how it is done');
ok(!preg_match('/PEOPLE|MIX|PALETTE/', $out), 'tables that know no report are not in it');
$AUDIT = array(); $ASKED = array(); list($code, $out) = go('--report rpt-three --apply', $db, $ROOT);
eq(array($code, $ASKED, differ($WAS, all($db)), differ($BUILT, built($db))), array(0, array('writer'), array(), array()), '--apply: the report and everything of it is back, every table equal to what it was' . "\n" . $out);
has($out, 'every one read back and equal to the backup', '... and it says so');
eq(array(count($AUDIT), $AUDIT[0]['action'], $AUDIT[0]['stats']['rows'], $AUDIT[0]['stats']['updated'], strpos($AUDIT[0]['msg'], "set $S, report rpt-three: ")), array(1, 'DB_RESTORE', 5, $links + 1, 0), 'one audit row: the set, the report, the counts');
eq(array($db->add('PENUMBRA_REPORTS', array('SHORT_ID' => 'new')), $db->t['PENUMBRA_REPORTS']['id']['type']), array('7', 'ALWAYS'), 'the next report gets a number of its own'); $db->commit();
list($code, $out) = go('--report rpt-three --apply', $db, $ROOT);
eq(array($code, strpos($out, '0 rows put back, 0 rows set, in ') !== false), array(0, true), 'the same again: nothing to do, no harm');
list($code, $out) = go('--report 3', $db, $ROOT); has($out, 'Report rpt-three, number 3', 'a report is found by its number too');
list($code, $out) = go('--report rpt-five', $db, $ROOT); ok(preg_match('/^  SCHEDULED_TASKS +0 +0 +0 +0$/m', $out) && strpos($out, 'number 5') !== false, 'a schedule of the report whose short ID is "5" is not report number 5\'s');
list($code, $out) = go('--report 5', $db, $ROOT); has($out, 'Report 5, number 6', '... and a short ID goes before a number');
list($code, $out) = go('--report nope', $db, $ROOT); ok($code === 1 && strpos($out, 'has no report nope') !== false && strpos($out, 'No other set') !== false, 'one that is in no set');

$db = world(); gone($db, 3); $new = $db->add('PENUMBRA_REPORTS', array('SHORT_ID' => 'rpt-three', 'TITLE' => 'ZQX again')); $db->commit(); $now = all($db);
list($code, $out) = go('--report rpt-three --apply', $db, $ROOT);
ok($code === 1 && all($db) === $now && strpos($out, 'its short ID belongs to another report now') === false && strpos($out, 'Its short ID belongs to another report now') !== false, 'put back in the app already (a new number): nothing is written, and it says why' . "\n" . $out);
list($code, $out) = go('REPORTS --apply', $db, $ROOT);
ok($code === 1 && all($db) === $now && preg_match('/CANNOT go back +1   another row has their SHORT_ID now/', $out), '... the same table by table');

$db = world(); gone($db, 3); gone($db, 4); $now = all($db);
list($code, $out) = go('REPORT_TAGS --apply', $db, $ROOT);
ok($code === 1 && all($db) === $now && preg_match('/CANNOT go back +3   they belong to rows that are not in PENUMBRA_REPORTS: those first/', $out), 'tags without their report cannot go back, and which table comes first is said' . "\n" . $out);
list($code, $out) = go('AUDIT --apply', $db, $ROOT);
ok($code === 0 && all($db) === $now && preg_match('/lost their link +\d+ /', $out), 'a cleared link to a report that is not there stays cleared');
$n = q($db, 'DELETE FROM PENUMBRA_AUDIT WHERE ID BETWEEN 20 AND 40');
list($code, $out) = go('AUDIT --apply', $db, $ROOT);
ok($n === 21 && $code === 0 && preg_match('/\.\.\. of these without a link +\d+   what it points at is not in PENUMBRA_REPORTS/', $out) && $db->get('SELECT COUNT(*) FROM "NC_REPORTING"."PENUMBRA_AUDIT"') === '1250', 'rows whose report is gone go back without the link, as the database would have left them' . "\n" . $n . $out);
list($code, $out) = go('--all', $db, $ROOT);
ok($code === 0 && preg_match('/^  REPORT_TAGS +4 +1 +3 +0$/m', $out), 'every table, looked at: the tags count on the reports that would be back by then' . "\n" . $out);
list($code, $out) = go('--all --apply', $db, $ROOT);
eq(array($code, differ($WAS, all($db))), array(0, array()), '--all --apply: parents first, everything is as it was' . "\n" . $out);

// ------------------------------------------------------------------------------------------------ 4. rows that are there but differ
echo "4. changed rows\n";
$change = function ($db) {
    q($db, "UPDATE PENUMBRA_REPORTS SET TITLE = 'ZQX new', LAST_RUN_AT = '2026-12-16 13:00:00' WHERE ID = 2");
    q($db, "UPDATE PENUMBRA_REPORTS SET STATE_DATA = 'ZQX other' WHERE ID = 4");
    q($db, "UPDATE PENUMBRA_REPORTS SET LAST_RUN_AT = '2026-12-16 13:30:00', LAST_ROW_COUNT = 5 WHERE ID = 5");
    $db->add('PENUMBRA_REPORTS', array('SHORT_ID' => 'newer', 'TITLE' => 'ZQX n')); $db->commit();
};
$db = world(); $change($db); $now = all($db);
list($code, $out) = go('REPORTS', $db, $ROOT);
ok($code === 0 && preg_match('/there, but different +2   left as they are; --overwrite sets them back \((TITLE 1, STATE_DATA 1|STATE_DATA 1, TITLE 1)\)/', $out) && preg_match('/differ only in what the app updates +1 /', $out) && preg_match('/only in the table now +1   newer than the backup/', $out),
   'counted and left alone; what the app updates by itself is no change' . "\n" . $out);
list($code, $out) = go('REPORTS --apply', $db, $ROOT); eq(array($code, all($db) === $now), array(0, true), '--apply alone changes no row that is there');
list($code, $out) = go('REPORTS --overwrite --apply', $db, $ROOT);
$r = function ($db, $id) { return $db->get("SELECT TITLE || '|' || LAST_RUN_AT || '|' || length(STATE_DATA) FROM \"NC_REPORTING\".\"PENUMBRA_REPORTS\" WHERE ID = $id"); };
$w0 = world();
eq(array($code, $r($db, 2), $r($db, 4) === $r($w0, 4), $r($db, 5), $db->get('SELECT COUNT(*) FROM "NC_REPORTING"."PENUMBRA_REPORTS"')), array(0, str_replace('2026-12-15 10:00:00', '2026-12-16 13:00:00', $r($w0, 2)), true, 'ZQX title 5|2026-12-16 13:30:00|' . explode('|', $r($w0, 5))[2], '7'),
   '--overwrite: set back, except what the app updates; the newer report stays');
ok(preg_match('/kept as it was before: php db_restore\.php TABLE (undo_\S+) --overwrite --apply/', $out, $m), '... and what was there is kept' . "\n" . $out);
$u = isset($m[1]) ? $m[1] : 'none';
eq(array(db_backup_verify_set("$ROOT/$u"), db_backup_manifest_read("$ROOT/$u")['tables']['PENUMBRA_REPORTS']['rows']), array(array(), 2), 'a small set of its own, whole, two rows');
list($code, $out) = go("REPORTS $u --overwrite --apply", $db, $ROOT);
eq(array($code, differ($now, all($db))), array(0, array()), 'the undo set puts the changes back');
eq(db_restore_pick_set(db_backup_list_sets($ROOT), null)['name'], $S, 'an undo set is never taken for a night\'s backup');
$db = world(); $change($db);
list($code, $out) = go('REPORTS --overwrite --columns TITLE,LAST_RUN_AT --where ID=2 --apply', $db, $ROOT);
eq(array($code, $r($db, 2), $db->get('SELECT STATE_DATA FROM "NC_REPORTING"."PENUMBRA_REPORTS" WHERE ID = 4')), array(0, $r($w0, 2), 'ZQX other'), '--columns: those and no others, even one the app updates');
list($code, $out) = go('REPORTS --overwrite --columns NOPE', $db, $ROOT); ok($code === 1 && strpos($out, 'has no column NOPE') !== false, 'a column that does not exist is said');
list($code, $out) = go('REPORTS --where NOPE=1', $db, $ROOT); ok($code === 1 && strpos($out, 'has no column NOPE') !== false, '... in --where too');
$db = world(); q($db, "UPDATE PENUMBRA_MIX SET BODY = NULL, NOTE = 'ZQX', AMOUNT = 3, HASH = x'01', AT_ZONE = NULL, PIC = x'01'"); q($db, "UPDATE PENUMBRA_JOURNAL SET NOTE_TEXT = 'ZQX', PHOTO = x'00'");
$a = go('MIX --overwrite --apply', $db, $ROOT); $b = go('JOURNAL --overwrite --apply', $db, $ROOT);
eq(array($a[0], $b[0], differ($WAS, all($db))), array(0, 0, array()), 'every type goes back as it was: long texts, an empty one, pictures, numbers, hex, time zones' . "\n" . $a[1] . $b[1]);
$db = world(); q($db, "UPDATE PENUMBRA_MIX SET CODE = 'C8' WHERE ID = 1"); q($db, "UPDATE PENUMBRA_MIX SET CODE = 'C0' WHERE ID = 2"); $now = all($db);
list($code, $out) = go('MIX --overwrite --apply --where ID=1', $db, $ROOT);
ok($code === 1 && all($db) === $now && preg_match('/another row has their CODE now/', $out), 'a value that must be unique and is another row\'s now: said, not tried' . "\n" . $out);

// ------------------------------------------------------------------------------------------------ 5. schedules, rows by name, no key
echo "5. schedules, a table without a key\n";
$active = function ($db) { $r = array(); foreach (array(1, 2, 3) as $i) $r[] = $db->get("SELECT IS_ACTIVE FROM \"NC_REPORTING\".\"PENUMBRA_SCHEDULED_TASKS\" WHERE ID = $i"); return implode(',', $r); };
$db = world(); q($db, 'DELETE FROM PENUMBRA_SCHEDULED_TASKS');
list($code, $out) = go('SCHEDULED_TASKS --apply', $db, $ROOT);
ok($code === 0 && $active($db) === '0,1,0' && preg_match('/of these due since the backup +1   go back switched off/', $out), 'a schedule that came due since goes back switched off: its e-mails are not sent twice' . "\n" . $out);
list($code, $out) = go('SCHEDULED_TASKS', $db, $ROOT); ok(preg_match('/differ only in what the app updates +1 /', $out) === 1, '... and is then no difference');
$db = world(); q($db, 'DELETE FROM PENUMBRA_SCHEDULED_TASKS'); list($code, $out) = go('SCHEDULED_TASKS --run-due --apply', $db, $ROOT); eq(array($code, $active($db)), array(0, '1,1,0'), '--run-due: as it was');
$db = world(); q($db, 'DELETE FROM PENUMBRA_AUDIT WHERE ID IN (5, 900, 901)');
$db->sql = array(); list($code, $out) = go('AUDIT --where ID=900 --where ID=5 --apply', $db, $ROOT);
eq(array($code, $db->get('SELECT COUNT(*) FROM "NC_REPORTING"."PENUMBRA_AUDIT" WHERE ID IN (5, 900, 901)')), array(0, '2'), 'only the rows named go back');
eq(count(array_filter($db->sql, function ($s) { return strpos($s, 'ORDER BY "ID"') !== false; })), 0, '... and the table is not read through for them');
list($code, $out) = go('AUDIT --where ID=99999', $db, $ROOT); ok(strpos($out, 'No other set has such a row either.') !== false, 'a row that is in no set: said');
$db = world(); q($db, "DELETE FROM PENUMBRA_PALETTE_MISSES WHERE rowid IN (SELECT rowid FROM \"NC_REPORTING\".\"PENUMBRA_PALETTE_MISSES\" WHERE TERM = 'ZQX a' LIMIT 2)"); q($db, 'DELETE FROM PENUMBRA_PALETTE_MISSES WHERE TERM IS NULL'); $db->row('PENUMBRA_PALETTE_MISSES', array('TERM' => 'ZQX z', 'ASKED_AT' => null)); $db->commit();
list($code, $out) = go('PALETTE_MISSES --apply', $db, $ROOT); $c = $db->content('PENUMBRA_PALETTE_MISSES');
ok($code === 0 && count($c) === 6 && !array_diff($WAS['PENUMBRA_PALETTE_MISSES'], $c) && $db->get('SELECT COUNT(*) FROM "NC_REPORTING"."PENUMBRA_PALETTE_MISSES" WHERE TERM = \'ZQX a\'') === '3', 'without a key: exactly the ones that are missing, two of three equal rows too' . "\n" . $out);
list($code, $out) = go('PALETTE_MISSES --apply', $db, $ROOT); eq(array($code, count($db->content('PENUMBRA_PALETTE_MISSES'))), array(0, 6), '... once');
$db = world(); gone($db, 1); list($code, $out) = go('REPORTS --keys', $db, $ROOT); has($out, 'missing: 1', '--keys names them');

// ------------------------------------------------------------------------------------------------ 6. tables that are gone, copies
echo "6. a table is gone\n";
$drop = function ($db, $t) { $db->plain('DROP TABLE "NC_REPORTING"."PENUMBRA_' . $t . '" CASCADE CONSTRAINTS PURGE'); };
$db = world(); $drop($db, 'REPORTS');
list($code, $out) = go('REPORTS', $db, $ROOT); ok($code === 0 && strpos($out, 'THE TABLE IS GONE') !== false && !isset($db->t['PENUMBRA_REPORTS']), 'looked at: it is gone, and stays so');
list($code, $out) = go('REPORTS --apply', $db, $ROOT);
eq(array($code, differ($WAS, all($db)), differ($BUILT, built($db))), array(0, array(), array()), '--apply builds it again with its keys, comments and grants, fills it, and links the other tables to it again' . "\n" . $out);
eq($db->add('PENUMBRA_REPORTS', array('SHORT_ID' => 'n')), '7', '... and numbers go on after the highest'); $db->commit();
$db = world(); foreach (array('REPORTS', 'AUDIT', 'REPORT_TAGS', 'MIX', 'IMPORTS') as $t) $drop($db, $t);
list($code, $out) = go('--all', $db, $ROOT); ok($code === 0 && substr_count($out, 'THE TABLE IS GONE') === 5, 'five gone: said for each');
list($code, $out) = go('--all --apply', $db, $ROOT);
eq(array($code, differ($WAS, all($db)), differ($BUILT, built($db))), array(0, array(), array()), '... and all of them built again, the trigger and the indexes too' . "\n" . $out);
$db = world(); $drop($db, 'REPORTS'); $db->on = function ($sql) { if (strpos($sql, 'FORALL') !== false || strpos($sql, 'INSERT') === 0) throw new Exception('ORA-01653: unable to extend table'); };
list($code, $out) = go('REPORTS --apply', $db, $ROOT); $db->on = null;
ok($code === 1 && isset($db->t['PENUMBRA_REPORTS']) && !$db->content('PENUMBRA_REPORTS') && strpos($out, 'ORA-01653') !== false, 'filling it fails: the empty table stays, the reason is said');
list($code, $out) = go('REPORTS --apply', $db, $ROOT); eq(array($code, $db->content('PENUMBRA_REPORTS')), array(0, $WAS['PENUMBRA_REPORTS']), '... and the next run fills it');

echo "6b. copies\n";
$db = world(); gone($db, 3); $now = all($db);
list($code, $out) = go('REPORTS --into OLD_REPORTS', $db, $ROOT); ok($code === 0 && !isset($db->t['OLD_REPORTS']), 'a copy, looked at: nothing is made');
list($code, $out) = go('REPORTS --into OLD_REPORTS --apply', $db, $ROOT);
ok($code === 0 && $db->content('OLD_REPORTS') === $WAS['PENUMBRA_REPORTS'] && all($db) === $now && strpos($db->t['OLD_REPORTS']['comment'], db_restore_marker()) === 0, 'a copy beside the live table, with every row; the live one is not touched' . "\n" . $out);
list($code, $out) = go('AUDIT --into OLD_AUDIT --where REPORT_ID=3 --apply', $db, $ROOT);
eq(array($code, count($db->content('OLD_AUDIT')), $db->t['OLD_AUDIT']['fk'], array_values($db->t['OLD_AUDIT']['ix'])[0]['cols'], strpos($out, 'not made')), array(0, $links, array(), array('REPORT_ID'), false), 'a copy of some rows, its index with it; it is linked to no live table, and none was tried');
list($code, $out) = go('REPORTS --into OLD_REPORTS --apply', $db, $ROOT); ok($code === 1 && strpos($out, 'OLD_REPORTS exists already') !== false, 'a name that is taken is refused');
$a = go('--drop OLD_REPORTS', $db, $ROOT); $b = go('--drop OLD_AUDIT', $db, $ROOT); eq(array($a[0], $b[0], isset($db->t['OLD_REPORTS']), isset($db->t['OLD_AUDIT'])), array(0, 0, false, false), '--drop removes them');
$db->plain("CREATE TABLE \"NC_REPORTING\".\"SOMEONES\" \n   (\t\"A\" NUMBER\n   ) "); list($code, $out) = go('--drop SOMEONES', $db, $ROOT);
ok($code === 1 && isset($db->t['SOMEONES']) && strpos($out, 'was not made by this command') !== false, 'a table without this command\'s comment is never dropped');
try { db_restore_drop($db, 'NC_REPORTING', 'PENUMBRA_REPORTS'); $x = 'dropped'; } catch (Exception $e) { $x = $e->getMessage(); } ok(isset($db->t['PENUMBRA_REPORTS']) && strpos($x, 'live table') !== false, '... nor a live one, whoever asks');

echo "6c. many rows at once\n";
$db = world(); q($db, 'DELETE FROM PENUMBRA_AUDIT'); list($code, $out) = go('AUDIT --apply', $db, $ROOT);
eq(array($code, $db->content('PENUMBRA_AUDIT') === $WAS['PENUMBRA_AUDIT'], $db->batched, strpos($out, 'one by one')), array(0, true, 1250, false), 'rows with long texts go in together as well' . "\n" . $out);
$db = world(); q($db, 'DELETE FROM PENUMBRA_AUDIT'); $db->longs = false; list($code, $out) = go('AUDIT --apply', $db, $ROOT);
eq(array($code, $db->content('PENUMBRA_AUDIT') === $WAS['PENUMBRA_AUDIT'], $db->batched, substr_count($out, 'rows with a long text go in one by one: ORA-01461')), array(0, true, 1222, 2), '... one by one where Oracle does not take them so, and it says why' . "\n" . $out);
$R5 = "$TMP/sets5"; mkdir($R5); $db = world(); foreach (array(5400, 5300) as $n) $db->add('PENUMBRA_REPORTS', array('SHORT_ID' => "long$n", 'STATE_DATA' => str_repeat("ZQX \u{e9}", $n))); $db->commit();
$now = $db->content('PENUMBRA_REPORTS'); backup($db, $R5, 2); q($db, 'DELETE FROM PENUMBRA_REPORTS'); list($code, $out) = go('REPORTS --apply', $db, $R5);
eq(array($code, $db->content('PENUMBRA_REPORTS') === $now, $db->batched, strpos($out, 'one by one')), array(0, true, 7, false), 'a text past 32,000 bytes goes by itself: PL/SQL would not take it' . "\n" . $out);

// ------------------------------------------------------------------------------------------------ 7. failures
echo "7. failures\n";
$db = world(); q($db, 'DELETE FROM PENUMBRA_AUDIT'); gone($db, 3); $now = all($db); $n = 0;
$db->on = function ($sql) use (&$n) { if (strpos($sql, 'FORALL') !== false && ++$n === 2) throw new Exception('ORA-01555: snapshot too old'); };
$AUDIT = array(); list($code, $out) = go('AUDIT --apply', $db, $ROOT); $db->on = null;
eq(array($code, $n, all($db) === $now, $AUDIT[0]['action']), array(1, 2, true, 'DB_RESTORE_FAIL'), 'the second batch fails: not one row of the first stays, and the audit row says FAIL' . "\n" . $out);
$db->longs = false; $db->on = function ($sql) { if (strpos($sql, 'INSERT') === 0) throw new Exception('ORA-01653: unable to extend table'); };
list($code, $out) = go('AUDIT --apply', $db, $ROOT); $db->on = null; $db->longs = true;
ok($code === 1 && all($db) === $now && strpos($out, 'go in one by one: ORA-01461') !== false && strpos($out, 'FAILED, the table is as it was: ORA-01653') !== false, 'one by one it fails as well: nothing of it stays, and the real reason is said' . "\n" . $out);
$o = db_restore_args(array('AUDIT', '--apply')); $o['deadline'] = microtime(true) + 1; $in = false;
$db->on = function ($sql) use (&$in, $o) { if (strpos($sql, 'FORALL') !== false) $in = true; elseif ($in && strpos($sql, 'SELECT') === 0) { $in = false; usleep((int)(1e6 * max(0, $o['deadline'] - microtime(true))) + 2000); } };
list($sets, $set) = db_restore_sets($ROOT, null); ob_start(); list($code) = db_restore_tables($db, $sets, $set, $o, $ROOT); $out = ob_get_clean(); $SAID .= $out; $db->on = null;
ok($code === 1 && strpos($out, 'out of time') !== false && all($db) === $now, 'the time is up while the rows are read back: none of them stays' . "\n" . $out);
$n = 0; $db->on = function ($sql) use (&$n) { if (preg_match('/^INSERT|FORALL/', $sql) && strpos($sql, 'PENUMBRA_REPORTS') !== false) throw new Exception('ORA-00001'); };
list($code, $out) = go('--all --apply', $db, $ROOT); $db->on = null;
ok($code === 1 && strpos($out, 'REPORTS: FAILED, the table is as it was') !== false && count($db->content('PENUMBRA_AUDIT')) === 1250 && $db->t['PENUMBRA_REPORTS']['id']['type'] === 'ALWAYS', '--all: a table that fails is named, the others go on; its numbers are ALWAYS the table\'s own again' . "\n" . $out);
$db = world(); gone($db, 4); $now = all($db); $db->spoil = function ($t, $b) { foreach ($b as $k => $v) if ((string)$v[1] === 'ZQX title 4') $b[$k][1] = 'ZQX TITLE 4'; return $b; };
list($code, $out) = go('REPORTS --apply', $db, $ROOT); $db->spoil = null;
ok($code === 1 && all($db) === $now && strpos($out, 'is not what the backup holds: TITLE') !== false, 'something changes a value on its way in: seen when read back, and undone' . "\n" . $out);
$db = world(); $change($db); $now = all($db); $before = scandir($ROOT); $db->on = function ($sql) { if (strpos($sql, 'UPDATE') === 0 && strpos($sql, 'STATE_DATA') !== false) throw new Exception('ORA-00060: deadlock'); };
list($code, $out) = go('REPORTS --overwrite --apply', $db, $ROOT); $db->on = null;
eq(array($code, all($db) === $now, array_values(array_diff(scandir($ROOT), $before))), array(1, true, array()), 'an update fails: nothing is set, no undo set is left behind' . "\n" . $out);
$db = world(); gone($db, 3); file_put_contents("$ROOT/db_restore.lock", '1'); list($code, $out) = go('REPORTS --apply', $db, $ROOT); eq(array($code, count($db->content('PENUMBRA_REPORTS')), is_file("$ROOT/db_restore.lock")), array(3, 5, true), 'another restore is running: exit 3');
eq(go('REPORTS', $db, $ROOT)[0], 0, '... looking is allowed'); touch("$ROOT/db_restore.lock", time() - 4000); $x = go('REPORTS --apply', $db, $ROOT)[0]; eq(array($x, is_file("$ROOT/db_restore.lock")), array(0, false), 'a lock from a run that died is passed over, and gone afterwards');
$NEW = array('"ID" NUMBER NOT NULL ENABLE', '"BODY" CLOB', '"EXTRA" VARCHAR2(10 CHAR) DEFAULT \'dflt\'', '"CODE" VARCHAR2(10 CHAR)', ' CONSTRAINT "PK_PENUMBRA_MIX" PRIMARY KEY ("ID")' . "\n  USING INDEX  ENABLE");
$db = world(array('MIX' => $NEW)); list($code, $out) = go('MIX --apply', $db, $ROOT);
ok($code === 0 && $db->get('SELECT COUNT(*) || EXTRA FROM "NC_REPORTING"."PENUMBRA_MIX" GROUP BY EXTRA') === '3dflt' && strpos($out, 'left out: NOTE, AMOUNT, HASH, AT_ZONE, PIC') !== false && strpos($out, 'take the default: EXTRA') !== false, 'the table has other columns now: what it still has goes back, the rest is said' . "\n" . $out);
$NEW[2] = '"EXTRA" VARCHAR2(10 CHAR) NOT NULL ENABLE'; $db = world(array('MIX' => $NEW)); list($code, $out) = go('MIX --apply', $db, $ROOT);
ok($code === 1 && !$db->content('PENUMBRA_MIX') && strpos($out, 'STOP: must have a value, and the backup has none: EXTRA') !== false, '... and a new column that needs a value stops it');

// (2026-12-28, ncols) a report's Notes columns: a note in another than the first says so in NOTE_COL, and a table without it would show it in the first
$J = array('"ID" NUMBER GENERATED BY DEFAULT ON NULL AS IDENTITY MINVALUE 1 MAXVALUE 9999999999999999999999999999 INCREMENT BY 1 START WITH 1 CACHE 20 NOORDER  NOCYCLE  NOKEEP  NOSCALE  NOT NULL ENABLE', '"REPORT_ID" NUMBER', '"NOTE_TEXT" CLOB NOT NULL ENABLE',
    '"PHOTO" BLOB', '"CREATED_AT" TIMESTAMP (6)', '"NOTE_COL" VARCHAR2(40 CHAR)', " CONSTRAINT \"PK_PENUMBRA_JOURNAL\" PRIMARY KEY (\"ID\")\n  USING INDEX  ENABLE");
$RN = "$TMP/setsn"; mkdir($RN); $db = world(array('JOURNAL' => $J)); q($db, "UPDATE PENUMBRA_JOURNAL SET NOTE_COL = 'n1a' WHERE ID = 2"); $was = $db->content('PENUMBRA_JOURNAL'); $x = backup($db, $RN, 30); ok(strpos($x, 'failed') === false, 'ncols: a set with NOTE_COL' . "\n" . $x);
q($db, 'DELETE FROM PENUMBRA_JOURNAL WHERE ID IN (1, 2)'); list($code, $out) = go('JOURNAL --apply', $db, $RN);
ok($code === 0 && $db->content('PENUMBRA_JOURNAL') === $was && strpos($out, 'STOP') === false, 'ncols: into a table that has the column, each note goes back into its own' . "\n" . $out);
$db = world(); q($db, 'DELETE FROM PENUMBRA_JOURNAL WHERE ID IN (1, 2)'); $now = $db->content('PENUMBRA_JOURNAL'); list($code, $out) = go('JOURNAL --apply', $db, $RN);
ok($code === 1 && $db->content('PENUMBRA_JOURNAL') === $now && strpos($out, 'STOP: 1 of the notes to put back is in a Notes column other than the first, and the table has no NOTE_COL') !== false, 'ncols: into a table without it, a note of another column stops it' . "\n" . $out);
list($code, $out) = go('JOURNAL --where ID=1 --apply', $db, $RN);
ok($code === 0 && count($db->content('PENUMBRA_JOURNAL')) === count($now) + 1 && strpos($out, 'left out: NOTE_COL') !== false && strpos($out, 'STOP') === false, '... one of the first column goes back' . "\n" . $out);
$db = world(array('JOURNAL' => $J)); q($db, 'DELETE FROM PENUMBRA_JOURNAL'); list($code, $out) = go('JOURNAL --apply', $db, $ROOT);
ok($code === 0 && $db->get('SELECT COUNT(*) FROM "NC_REPORTING"."PENUMBRA_JOURNAL" WHERE NOTE_COL IS NULL') === '4', 'ncols: a set from before the column: all are the first column\'s, as they were' . "\n" . $out);

echo "7b. sets that are damaged, or older\n";
$R2 = "$TMP/sets2"; mkdir($R2); $db = world(); $S2 = backup($db, $R2, 30, false); gone($db, 3);
ok(!isset(db_backup_manifest_read("$R2/$S2")['definitions']), 'a set from before: it does not say how the tables are built');
eq(go('--report rpt-three --apply', $db, $R2)[0], 0, '... its rows go back all the same');
list($code, $out) = go('REPORTS --into OLD_R --apply', $db, $R2); ok($code === 0 && strpos($out, 'as the live tables are now') !== false && $db->content('OLD_R') === $WAS['PENUMBRA_REPORTS'], '... a copy is built as the live table is now'); go('--drop OLD_R', $db, $R2);
$drop($db, 'REPORTS'); list($code, $out) = go('REPORTS --apply', $db, $R2); ok($code === 1 && strpos($out, 'no set says how PENUMBRA_REPORTS is built') !== false && !isset($db->t['PENUMBRA_REPORTS']), '... a table that is gone cannot be built from it');
$full = world(); $S3 = backup($full, $R2, 3); list($code, $out) = go("REPORTS $S2 --apply", $db, $R2);
ok($code === 0 && strpos($out, "as set $S3 says") !== false && $db->content('PENUMBRA_REPORTS') === $WAS['PENUMBRA_REPORTS'], '... but from another set that knows it' . "\n" . $out);
$R4 = "$TMP/sets4"; mkdir($R4); $db = world(); backup($db, $R4, 30); foreach (array('a', 'b', 'c') as $x) $db->add('PENUMBRA_REPORTS', array('SHORT_ID' => $x)); $db->commit(); $now = $db->content('PENUMBRA_REPORTS'); backup($db, $R4, 3, false);
$drop($db, 'REPORTS'); list($code, $out) = go('REPORTS --apply', $db, $R4);
ok($code === 0 && $db->content('PENUMBRA_REPORTS') === $now && strpos($out, 'new rows are numbered from after 9') !== false && $db->add('PENUMBRA_REPORTS', array('SHORT_ID' => 'd')) === '10', 'built as an older set says, with newer rows: its numbers go on after the highest all the same' . "\n" . $out);
$f = "$R2/$S3/PENUMBRA_REPORTS.0001.jsonl.gz"; $keep = file_get_contents($f); file_put_contents($f, substr($keep, 0, 40) . chr(ord($keep[40]) ^ 1) . substr($keep, 41));
$db = world(); gone($db, 3); $now = all($db); list($code, $out) = go('REPORTS --apply', $db, $R2); ok($code === 1 && all($db) === $now && strpos($out, 'missing or damaged') !== false, 'a damaged file is refused before anything is written');
file_put_contents($f, $keep); list($code, $out) = go('NO_SUCH --apply', $db, $R2); ok($code === 1 && strpos($out, 'PENUMBRA_NO_SUCH is not in set') !== false, 'a table that is not in the set');
eq(go('REPORTS 2020-01-01', $db, $R2)[0], 1, 'a set that does not exist');

// ------------------------------------------------------------------------------------------------ 8. the rehearsal
echo "8. the rehearsal\n";
$copies = function ($db) { return array_values(array_filter(array_keys($db->t), function ($n) { return strpos($n, 'PNBRST_') === 0; })); };
$note = function () { global $TMP; return implode('|', penumbra_maintenance_checks_read('db_restore_drill', "$TMP/state")['warnings']); };
$db = world(); $db->plain('CREATE TABLE "NC_REPORTING"."PNBRST_MIX" ' . "\n   (\t\"A\" NUMBER\n   ) "); $db->plain('COMMENT ON TABLE "NC_REPORTING"."PNBRST_MIX" IS \'' . db_restore_marker() . ' of x\''); $B0 = built($db); unset($B0['PNBRST_MIX']);
$AUDIT = array(); $ASKED = array(); list($code, $out) = go('--rehearse', $db, $ROOT);
eq(array($code, $ASKED, differ($WAS, all($db)), differ($B0, built($db)), $copies($db)), array(0, array('writer'), array(), array(), array()), 'every table rebuilt beside the live ones, compared, broken and mended; no live table changed, no copy left' . "\n" . $out);
ok(strpos($out, 'Removed PNBRST_MIX, left by a rehearsal') !== false, 'a copy left by a rehearsal that was cut short goes first');
ok(substr_count($out, 'equal to the backup, ') === 11 && preg_match('/11 of 11 tables rebuilt beside the live ones, 1,2\d\d rows, every value equal to the backup; broken on purpose and mended: (\d+) deleted rows, (\d+) cleared links, (\d+) emptied texts in 10 tables/', $out, $m) && $m[1] > 15 && $m[2] > 100 && $m[3] > 5, 'it says what was compared and what was broken');
eq(array(count($AUDIT), $AUDIT[0]['action'], $AUDIT[0]['stats']['tables']), array(1, 'DB_RESTORE_DRILL', 11), 'one audit row');
ok(!preg_grep('/^(?:INSERT|UPDATE|DELETE|BEGIN FORALL).*"PENUMBRA_/', $db->sql) && !preg_grep('/^\s*(?:ALTER TABLE|DROP|CREATE|COMMENT|GRANT).*"PENUMBRA_/', $db->sql), 'not one statement that writes names a live table');
$db = world(); list($code, $out) = go('--rehearse REPORTS REPORT_TAGS', $db, $ROOT); ok($code === 0 && strpos($out, '2 of 2 tables') !== false && !$copies($db), 'of two tables only');
$db = world(); $db->spoil = function ($t, $b) { if ($t === 'PNBRST_REPORTS') foreach ($b as $k => $v) if ((string)$v[1] === 'ZQX title 4') $b[$k][1] = null; return $b; };
$AUDIT = array(); list($code, $out) = go('--rehearse', $db, $ROOT);
ok($code === 1 && !$copies($db) && strpos($out, 'REPORTS: read back, a row is not what the backup holds: TITLE') !== false && strpos($out, 'not reached: ') !== false && $AUDIT[0]['action'] === 'DB_RESTORE_DRILL_FAIL', 'a value that is not what it was: said, what hangs on the table is not reached, and the copies are gone' . "\n" . $out);
has($note(), 'the rehearsal of a restore failed: REPORTS: read back', '... and the Health page is told');
$db = world(); $db->on = function ($sql) { if (strpos($sql, 'CREATE TABLE') !== false && strpos($sql, 'PNBRST_JOURNAL') !== false) throw new Exception('ORA-00902: invalid datatype'); };
list($code, $out) = go('--rehearse', $db, $ROOT); ok($code === 1 && strpos($out, 'JOURNAL not built: ORA-00902') !== false && strpos($out, '10 of 11 tables') !== false && !$copies($db), 'one table that cannot be built costs itself, not the others');
$db = world(); $GLOBALS['pnbRunStart'] = microtime(true) - 221; list($code, $out) = go('--rehearse', $db, $ROOT); unset($GLOBALS['pnbRunStart']); $lim = $db->limit;
ok($code === 2 && !$copies($db) && strpos($out, '0 of 11 tables') !== false && strpos($out, 'not reached: ') !== false, 'at the end of the scheduler\'s cycle it stops, says what it did not reach, and cleans up' . "\n" . $out);
ok(strpos($note(), 'the time was up before ') === 0 && preg_match('/--rehearse$/', $note()), '... to the Health page too, with the command that has no limit');
$db = world(); $GLOBALS['pnbRunStart'] = microtime(true) - 216; list($code, $out) = go('--rehearse', $db, $ROOT); unset($GLOBALS['pnbRunStart']);
ok($code === 0 && !$copies($db) && strpos($out, '11 of 11 tables') !== false && strpos($out, 'broken on purpose') === false, 'with little time left nothing is broken any more' . "\n" . $out); eq($note(), '', '... and as every table was reached, the note on the Health page is gone');
$db = world(); $cut = false; $db->on = function ($sql) use (&$cut) { if (strpos($sql, 'UPDATE') === 0 && strpos($sql, 'PNBRST_') !== false && strpos($sql, ' = NULL WHERE') !== false) $cut = true; elseif ($cut && strpos($sql, 'FORALL') !== false && strpos($sql, 'PNBRST_REPORTS') !== false) throw new Exception('out of time'); };
list($code, $out) = go('--rehearse', $db, $ROOT);
ok($code === 0 && !$copies($db) && strpos($out, '(the time was up before REPORTS was done)') !== false && strpos($out, 'FAILED') === false, 'the time is up while they are mended: said, no failure, the copies are gone' . "\n" . $out);
$db = world(); list(, $set) = db_restore_sets($ROOT, null); $raw = 0; foreach ($set['manifest']['tables'] as $e) foreach ($e['parts'] as $x) $raw += strlen(gzdecode(file_get_contents($set['dir'] . '/' . $x['file'])));
eq(db_restore_room($db, $set, array_keys($set['manifest']['tables'])), array(3 * $raw, 9e9), 'the room the copies take, from the files\' own lengths');
foreach (array('free', 'quota') as $x) {
    $db = world(); $db->$x = (string)(6 * $raw - 1); $db->sql = array(); list($code, $out) = go('--rehearse', $db, $ROOT);
    ok($code === 2 && strpos($out, 'not rehearsed') !== false && !preg_grep('/CREATE TABLE|GET_DDL/', $db->sql), "no ample room ($x): nothing is made" . "\n" . $out);
}
$db = world(); $db->free = (string)(6 * $raw); $db->quota = (string)(7 * $raw); eq(array(go('--rehearse', $db, $ROOT)[0], $lim, $db->limit), array(0, 60000, null), '... and with it, it runs; only in the scheduler has a single call its limit');
$db = world(); $DB = $db; $GLOBALS['config']['db_backup'] = array('dir' => $ROOT); ob_start(); $code = db_restore_drill_run(); $SAID .= ob_get_clean(); eq(array($code, $copies($db), differ($WAS, all($db))), array(0, array(), array()), 'the same as a maintenance job');

echo "8b. a set that has a table not whole (fsweep)\n";
/** The night's set again, these tables failed in it. */
$half = function ($tables) use ($ROOT, $S, $TMP) {
    static $n = 0; $r = "$TMP/half" . (++$n); mkdir($r); mkdir("$r/$S"); foreach (glob("$ROOT/$S/*") as $f) copy($f, "$r/$S/" . basename($f));
    $m = db_backup_manifest_read("$r/$S"); foreach ($tables as $t) { foreach ($m['tables']["PENUMBRA_$t"]['parts'] as $p) unlink("$r/$S/{$p['file']}"); $m['tables']["PENUMBRA_$t"] = array('status' => 'failed', 'parts' => array(), 'rows' => 0, 'bytes' => 0, 'error' => 'ORA-01555') + $m['tables']["PENUMBRA_$t"]; }
    db_backup_manifest_write("$r/$S", $m); return $r;
};
$H = $half(array('AUDIT', 'REPORT_VERIFY')); $db = world(); gone($db, 3);
list($code, $out) = go('--report rpt-three', $db, $H); ok($code === 1 && strpos($out, 'REPORT_VERIFY: NOT in this run: PENUMBRA_REPORT_VERIFY is not whole in set') !== false && strpos($out, 'The same command with --apply does it. NOT looked at, FAILED: ') !== false, 'FS-part-look: a report from a set in which two of its tables failed: they are named, the others are looked at' . ($code === 1 ? '' : "\n$out"));
list($code, $out) = go('--report rpt-three --apply', $db, $H); eq(array($code, differ($WAS, all($db))), array(1, array('AUDIT', 'REPORT_VERIFY')), 'FS-part: and put back, exit 1' . ($code === 1 ? '' : "\n$out"));
$H2 = $half(array('REPORTS')); $db = world(); q($db, 'DELETE FROM PENUMBRA_REPORT_TAGS WHERE REPORT_ID = 3'); list($code, $out) = go('--report rpt-three --apply', $db, $H2);
eq(array($code, differ($WAS, all($db)), strpos($out, 'REPORTS: NOT in this run') !== false), array(1, array(), true), 'FS-part-reports: the reports themselves failed in it, the report is in the table: what belongs to it goes back');
gone($db, 3); $now = all($db); list($code, $out) = go('--report rpt-three --apply', $db, $H2); ok($code === 1 && all($db) === $now && strpos($out, 'is not in the table, so nothing can be put back from this set') !== false, 'FS-part-none: not in the table either: nothing is done, and why is said');
$db = world(); list($code, $out) = go('--all', $db, $H); ok($code === 1 && strpos($out, 'Nothing was written. NOT looked at, FAILED: ') !== false && strpos($out, 'nothing to put back') === false, 'FS-last-failed: a look that could not see every table never says there is nothing to put back');
$db = world(); gone($db, 3); list($code, $out) = go('REPORT_TAGS', $db, $ROOT); ok($code === 1 && strpos($out, 'Nothing was written; 2 rows cannot go back.') !== false && strpos($out, 'nothing to put back') === false, 'FS-last-stuck: rows that cannot go back: said in the last line, exit 1');
$db = world(); list($code, $out) = go('--all', $db, $ROOT); ok($code === 0 && strpos($out, 'Nothing was written, and there is nothing to put back.') !== false, 'FS-last-nothing: nothing to put back is said when there is nothing');
$db = world(array('MIX' => $NEW)); $db->row('PENUMBRA_MIX', array('ID' => 1, 'EXTRA' => 'x')); $db->row('PENUMBRA_MIX', array('ID' => 2, 'EXTRA' => 'x')); $db->row('PENUMBRA_MIX', array('ID' => 3, 'EXTRA' => 'x')); $db->commit();
list($code, $out) = go('MIX --overwrite --apply', $db, $ROOT); ok($code === 0 && strpos($out, 'STOP') === false && $db->get('SELECT COUNT(*) FROM "NC_REPORTING"."PENUMBRA_MIX" WHERE CODE IS NOT NULL AND EXTRA = \'x\'') === '3', 'FS-last-need: a new column that must have a value stops only rows that would go in' . ($code ? "\n$out" : ''));
$db = world(); $AUDIT = array(); list($code, $out) = go('--rehearse', $db, $H);
ok($code === 1 && !$copies($db) && strpos($out, 'FAILED AUDIT is not whole in the set (failed)') !== false && strpos($out, '9 of 11 tables') !== false && strpos($note(), 'AUDIT is not whole in the set') !== false && $AUDIT[0]['action'] === 'DB_RESTORE_DRILL_FAIL', 'FS-rehearse-part: a rehearsal of a set that lacks two tables is no pass, and the Health page is told' . "\n" . $out);
list($code, $out) = go('--rehearse REPORTS AUDIT', $db, $H); ok($code === 1 && strpos($out, '1 of 2 tables') !== false, 'FS-rehearse-named: nor when it was asked for by name');
$R6 = "$TMP/sets6"; mkdir($R6); $db = world(); $a6 = backup($db, $R6, 60); $b6 = backup($db, $R6, 40); $c6 = backup($db, $R6, 20); file_put_contents("$R6/$b6/PENUMBRA_REPORTS.0001.jsonl.gz", 'x');
list($code, $out) = go('--history REPORTS --where ID=3', $db, $R6); ok($code === 1 && preg_match("/^  $b6 +FAILED: /m", $out) && preg_match("/^  $a6 +1$/m", $out) && preg_match("/^  $c6 +1$/m", $out), 'FS-history: a set that cannot be read is named, the others are shown' . "\n" . $out);

// ------------------------------------------------------------------------------------------------ 9. history
echo "9. history, and what is never said\n";
$R3 = "$TMP/sets3"; mkdir($R3); $db = world(); $h1 = backup($db, $R3, 72); q($db, "UPDATE PENUMBRA_REPORTS SET TITLE = 'ZQX x', LAST_RUN_AT = NULL WHERE ID = 3"); $h2 = backup($db, $R3, 48); gone($db, 3); $h3 = backup($db, $R3, 24);
$ASKED = array(); list($code, $out) = go('--history REPORTS --where SHORT_ID=rpt-three', $db, $R3);
ok($code === 0 && $ASKED === array() && preg_match("/^  $h1 +1$/m", $out) && preg_match("/^  $h2 +1   changed: TITLE$/m", $out) && preg_match("/^  $h3 +0   1 gone$/m", $out), 'set by set: there, changed (which column, not what), gone; no database needed' . "\n" . $out);
list($code, $out) = go('REPORTS --where SHORT_ID=rpt-three', $db, $R3); has($out, "Set $h2 has 1 such row: name that set in the command.", 'a row the newest set no longer has: the set that has it is named');
list($code, $out) = go('--report rpt-three', $db, $R3); has($out, "Set $h2 has 1 such row", '... for a report too');
list($code, $out) = go("--report rpt-three $h2 --apply", $db, $R3); eq(array($code, $db->get('SELECT TITLE FROM "NC_REPORTING"."PENUMBRA_REPORTS" WHERE ID = 3')), array(0, 'ZQX x'), '... and from there it goes back');
$log = ''; foreach (glob("$TMP/log/*") as $f) $log .= file_get_contents($f);
ok(strlen($SAID) > 20000 && strpos($SAID . $log . json_encode($AUDIT), 'ZQX') === false, 'nothing it printed, logged or audited in all of this holds a value from a row');
ok(strpos($log, 'every one read back') !== false && strpos($log, 'Nothing was written') === false, 'the log holds the runs that wrote, not the looks');

// ------------------------------------------------------------------------------------------------ 10. the files around it
echo "10. the command itself\n";
$php = PHP_BINARY; $cli = function ($args) use ($php, $app) { $o = array(); exec('"' . $php . '" -n "' . $app . DIRECTORY_SEPARATOR . 'db_restore.php" ' . $args . ' 2>&1', $o, $c); return array($c, implode("\n", $o)); };
$x = $cli('--help'); ok($x[0] === 0 && strpos($x[1], '--rehearse') !== false && strpos($x[1], 'Looks, and writes nothing') !== false, '--help');
$x = $cli('REPORTS --wipe'); ok($x[0] === 64 && strpos($x[1], 'unknown option --wipe') !== false, 'a wrong option: exit 64, nothing is opened');
$x = $cli('--history REPORTS --where ID=3 --dir "' . $R3 . '"'); ok($x[0] === 0 && strpos($x[1], "$h3") !== false, '--history runs without a database');
$src = file_get_contents("$app/db_restore.php"); ok(strpos($src, "PHP_SAPI !== 'cli'") !== false && strpos($src, "PHP_SAPI !== 'cli'") < strpos($src, 'require'), 'refused over the web before anything is loaded');
$jobs = penumbra_maintenance_jobs(); $J = isset($jobs['db_restore_drill']) ? $jobs['db_restore_drill'] : array();
eq(array(isset($J['file']) ? $J['file'] : null, isset($J['function']) ? $J['function'] : null, isset($J['audit_action']) ? $J['audit_action'] : null), array('db_restore_job.php', 'db_restore_drill_run', 'DB_RESTORE_DRILL'), 'the rehearsal is a maintenance job the Health page can run');
$conn = (string)@file_get_contents("$app/db_connection.php"); ok(strpos($conn, "'DB_RESTORE_FAIL'") !== false && strpos($conn, "'DB_RESTORE_DRILL_FAIL'") !== false, 'a restore or a rehearsal that failed counts as an error');
$me = (string)@file_get_contents("$app/README.md"); ok(strpos($me, '### "Put rows back from a backup"') !== false && strpos($me, 'db_restore.php --report') !== false, 'the README says how');
ok(strpos($me, 'A copy needs the set\'s folder and the folder `files` side by side') !== false && strpos((string)@file_get_contents("$app/db_backup.php"), 'with the folder files beside it') !== false, 'FS-readme: a copy of a set needs the folder files: the README and the command say so');
$say = substr($me, (int)strpos($me, '### "Put rows back from a backup"'), 6000); preg_match_all('/(?:db_restore\.php |`)(--[a-z-]+|[A-Z_]+ (?:<set> )?--[a-z-]+)[^`]*`/', $say, $m); $bad = array();
foreach (array_unique($m[0]) as $c) { $c = trim(str_replace(array('db_restore.php ', '`', '<set>', "\n"), array('', '', '2026-12-16', ' '), $c)); if ($c === '--help' || preg_match('/^--(verify|list)/', $c)) continue; $o = db_restore_args(preg_split('/\s+/', preg_replace('/^(--(apply|overwrite|run-due|columns|let-in))/', 'REPORTS $1', $c))); if (isset($o['error']) && !preg_match('/needs a value|goes with/', $o['error'])) $bad[] = "$c: {$o['error']}"; }
eq($bad, array(), 'every command in the README is one the command takes');

echo "\nPASS: $PASS   FAIL: $FAIL\n" . ($FAIL ? "RESULT: RED\n" : "RESULT: GREEN\n");
