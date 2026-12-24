<?php
/**
 * bigfile - pins the nightly backup's file store (2026-12-18, bigfile):
 *   db_backup_lib.php   the reference a part holds, which stored files a sweep may remove (section 1)
 *   db_backup_job.php   over dbrestore's Oracle stand-in (real tables in SQLite), with the real backup job: a BLOB of
 *                       16 KB or more kept ONCE in <dir>\files under its SHA-256 and named by every set; read back and
 *                       written again when damaged on disk; db_backup_verify_set finds one missing or damaged; a sweep
 *                       removes only files no set names, two days old, and none when a set has no manifest (section 2)
 *   db_restore_job.php  rows put back with their stored files byte for byte (section 3)
 *   both                over the journal's own tables, PENUMBRA_FILES above all: values the database cannot give back, bytes that
 *                       are not the file's, a backup disk that loses, damages or refuses a file, few and large files against the
 *                       clock, the clean-up; a lost stored file costs its own row; files marked deleted come back with their note;
 *                       holds, numbers, the words of a file, the room of a rehearsal (section 5; 2026-12-23, fsweep)
 *
 *   php -n -c ..\dbrestore\sqlite.ini -d extension=mbstring test_bigfile.php <app folder>
 *
 * Tail must read "PASS: N   FAIL: 0" then "RESULT: GREEN".
 */
date_default_timezone_set('America/New_York');
ini_set('memory_limit', '1024M');
$app = isset($argv[1]) ? rtrim($argv[1], '/\\') : '';
if (!is_file($app . '/db_restore_job.php')) { echo "db_restore_job.php not found in '$app'\nRESULT: RED\n"; return; }
if (!class_exists('Pdo\\Sqlite')) { echo "SQLite is not loaded: start it with -n -c ..\\dbrestore\\sqlite.ini\nRESULT: RED\n"; return; }

$DB = null; $SAID = '';
function db_backup_connect($writer = false, $class = 'DbBackupOci') { global $DB; $DB->reader = !$writer; return $DB; }
function logPenumbraAudit($id, $action, $before, $after, $msg, $x = array()) {}
require $app . '/penumbra_maintenance.php';
require $app . '/db_restore_job.php';
require __DIR__ . '/../dbrestore/ora_standin.php';

$PASS = 0; $FAIL = 0;
function ok($cond, $label) { global $PASS, $FAIL; if ($cond) { $PASS++; echo "  ok   $label\n"; } else { $FAIL++; echo "  FAIL $label\n"; } }
function eq($got, $want, $label) {
    global $PASS, $FAIL;
    if ($got === $want) { $PASS++; echo "  ok   $label\n"; }
    else { $FAIL++; echo "  FAIL $label\n       want: " . substr(var_export($want, true), 0, 900) . "\n       got:  " . substr(var_export($got, true), 0, 900) . "\n"; }
}
$TMP = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_bigfile_' . getmypid(); mkdir($TMP); mkdir("$TMP/log"); mkdir("$TMP/state");
$GLOBALS['db_backup_log_dir'] = "$TMP/log"; $GLOBALS['config'] = array('maintenance_state_dir' => "$TMP/state");
function wipe($d) { foreach ((array)@scandir($d) as $f) if ($f !== '.' && $f !== '..') { $p = "$d/$f"; is_dir($p) ? wipe($p) : @unlink($p); } @rmdir($d); }
register_shutdown_function(function () use ($TMP) { wipe($TMP); });

// ------------------------------------------------------------------------------------------------ 1. pure
echo "1. the reference and the sweep\n";
$h = hash('sha256', 'x');
eq(db_backup_blob_ref_parse(db_backup_blob_ref(strtoupper($h), 1048576)), array('sha256' => $h, 'size' => 1048576), 'a reference reads back: its SHA-256 (lower case) and its size');
eq(array_map('db_backup_blob_ref_parse', array(base64_encode(str_repeat("\xff", 40)), '@sha256:' . substr($h, 1) . ':5', '@sha256:' . strtoupper($h) . ':5', '@sha256:' . $h . ':', '@sha256:' . $h . ':5 ', null, 7)),
   array(null, null, null, null, null, null, null), 'base64, a short or upper-case hash, no size, a space after, NULL, a number: no reference');
ok(db_backup_blob_name_ok($h . '.bin') && !db_backup_blob_name_ok($h . '.bin.12.tmp') && !db_backup_blob_name_ok('manifest.json') && !db_backup_blob_name_ok('../' . $h . '.bin'), 'the sweep deletes only <sha256>.bin');
eq(db_backup_blob_rel($h), 'files' . DIRECTORY_SEPARATOR . substr($h, 0, 2) . DIRECTORY_SEPARATOR . $h . '.bin', 'stored under files\\<first two hex>\\');
$now = 1800000000; $old = $now - 3 * 86400; $new = $now - 3600;
eq(db_backup_blob_orphans(array('a' => true), array('a' => $old, 'b' => $old, 'c' => $new), $now, 172800, true), array('b'), 'a file no set names goes once it is two days old; a named one, or a new one (a set still being written), stays');
eq(db_backup_blob_orphans(array(), array('b' => $old), $now, 172800, false), array(), 'none goes while a set\'s manifest cannot be read');
$mb = array('tables' => array('A' => array('parts' => array(array('blobs' => array('a' => 3)), array())), 'B' => array('parts' => array(array('blobs' => array('b' => 4, 'a' => 3))))));
eq(db_backup_manifest_blobs($mb), array('a' => 3, 'b' => 4), 'what a manifest names, over its tables and parts');
$plan = db_backup_column_plan(array(array('COLUMN_NAME' => 'ID', 'DATA_TYPE' => 'NUMBER'), array('COLUMN_NAME' => 'PIC', 'DATA_TYPE' => 'BLOB'), array('COLUMN_NAME' => 'PIC2', 'DATA_TYPE' => 'BLOB')))['columns'];
$kept = array(); $store = function ($b) use (&$kept) { $kept[] = strlen($b); return db_backup_blob_ref(hash('sha256', $b), strlen($b)); };
$big = str_repeat("\x00\x89", db_backup_blob_min() / 2);
list($line) = db_backup_encode_row(array('1', $big, str_repeat('y', db_backup_blob_min() - 1)), $plan, $store);
eq(array(json_decode($line, true), $kept), array(array('1', db_backup_blob_ref(hash('sha256', $big), strlen($big)), base64_encode(str_repeat('y', db_backup_blob_min() - 1))), array(db_backup_blob_min())),
   'from 16 KB a BLOB is a stored file; one byte under, inline as base64');
list($line) = db_backup_encode_row(array('1', $big, null), $plan);
eq(json_decode($line, true), array('1', base64_encode($big), null), 'without a store, every BLOB inline (as before)');
$hd = json_decode(db_backup_header('s', 'NC', 'T', 1, $plan, null, null, 'now', array(), 16384), true); $h0 = json_decode(db_backup_header('s', 'NC', 'T', 1, $plan, null, null, 'now', array()), true);
ok($hd['blob_min'] === 16384 && !isset($h0['blob_min']), 'the header says from which size files are stored; a part without it holds them inline');

// ------------------------------------------------------------------------------------------------ 2. the job
echo "2. the backup job\n";
function world() {
    $db = new OraStandIn(); $s = '"NC_REPORTING".';
    $db->plain("CREATE TABLE {$s}\"PENUMBRA_JOURNAL\" \n   (\t\"ID\" NUMBER NOT NULL ENABLE, \n\t\"NOTE_TEXT\" CLOB, \n\t\"PHOTO\" BLOB, \n\t CONSTRAINT \"PK_PENUMBRA_JOURNAL\" PRIMARY KEY (\"ID\")\n  USING INDEX  ENABLE\n   ) ");
    $db->plain("CREATE TABLE {$s}\"PENUMBRA_NOKEY\" \n   (\t\"NAME\" VARCHAR2(40 CHAR), \n\t\"PIC\" BLOB\n   ) ");
    foreach (array('PENUMBRA_JOURNAL', 'PENUMBRA_NOKEY') as $n) $db->plain("GRANT SELECT ON {$s}\"$n\" TO \"ORIED_RO\"");
    return $db;
}
function bytes($n, $seed) { $s = ''; for ($i = 0; strlen($s) < $n; $i++) $s .= hash('sha256', $seed . $i, true); return substr($s, 0, $n); }
$A = bytes(20000, 'a'); $B = bytes(1048576 + 7, 'b'); $C = bytes(300, 'c');
$db = world();
foreach (array(array(1, 'small', $C), array(2, 'a file', $A), array(3, 'a big file', $B), array(4, 'the same big file again', $B), array(5, 'none', null), array(6, 'empty', '')) as $r)
    $db->row('PENUMBRA_JOURNAL', array('ID' => (string)$r[0], 'NOTE_TEXT' => $r[1], 'PHOTO' => $r[2]));
$db->row('PENUMBRA_NOKEY', array('NAME' => 'no key', 'PIC' => $A));
$db->commit();
$WAS = $db->content('PENUMBRA_JOURNAL');

function backup($db, $root, $hours) {
    global $TMP, $DB; $DB = $db; $T = time() - (int)(3600 * $hours);
    ob_start();
    $code = db_backup_run(array('db' => $db, 'writer' => $db, 'settings' => array('dir' => $root) + db_backup_settings(null), 'state_dir' => "$TMP/state", 'cycle_start' => null, 'clock' => function () use ($T) { return (float)$T; }));
    $GLOBALS['SAID'] .= ob_get_clean();
    return $code === 0 ? db_backup_set_name($T) : "backup failed ($code)";
}
function store($root) { $o = array(); foreach (glob("$root/files/*/*.bin") as $f) $o[basename($f, '.bin')] = filesize($f); ksort($o); return $o; }
function lastlog() { $l = glob($GLOBALS['TMP'] . '/log/*'); $t = ''; foreach ($l as $f) $t .= file_get_contents($f); return $t; }
$ROOT = "$TMP/sets"; mkdir($ROOT);
$S1 = backup($db, $ROOT, 30);
$hA = hash('sha256', $A); $hB = hash('sha256', $B);
$want = array($hA => strlen($A), $hB => strlen($B)); ksort($want);
eq(array(db_backup_set_name_ok($S1), store($ROOT)), array(true, $want), 'a set is made; the two files of 16 KB or more are in the store once each (the same big file twice: one file), the 300 bytes are not');
$m1 = db_backup_manifest_read("$ROOT/$S1");
$parts = $m1['tables']['PENUMBRA_JOURNAL']['parts'];
$named = $parts[0]['blobs']; ksort($named);
eq(array(count($parts), $named, db_backup_manifest_blobs($m1)[$hA]), array(1, $want, strlen($A)), 'the part names the stored files it holds, in the manifest');
$rows = array(); db_backup_read_part("$ROOT/$S1/" . $parts[0]['file'], function ($r) use (&$rows) { $rows[$r[0]] = $r[2]; return true; });
eq($rows, array('1' => base64_encode($C), '2' => db_backup_blob_ref($hA, strlen($A)), '3' => db_backup_blob_ref($hB, strlen($B)), '4' => db_backup_blob_ref($hB, strlen($B)), '5' => null, '6' => ''),
   'the part holds the small one as base64, a reference for each big one, NULL and empty as they are');
ok($parts[0]['bytes'] < 4000, 'so the set\'s journal part is small: ' . $parts[0]['bytes'] . ' bytes for 2 MB of files');
$rows = array(); db_backup_read_part("$ROOT/$S1/" . $parts[0]['file'], function ($r) use (&$rows) { $rows[$r[0]] = $r[2]; return true; }, $ROOT);
eq(array($rows['2'] === base64_encode($A), $rows['3'] === base64_encode($B), $rows['1'] === base64_encode($C)), array(true, true, true), 'read with the backup folder, a reference comes back as the file\'s base64, as an older set holds it');
$nk = $m1['tables']['PENUMBRA_NOKEY'];
ok($nk['status'] === 'done' && isset($nk['parts'][0]['blobs'][$hA]), 'a table without a key stores its files too (the same file as the journal\'s: still one)');
eq(db_backup_verify_set("$ROOT/$S1"), array(), 'the set verifies: parts, and every stored file against its SHA-256');
ok(strpos(lastlog(), 'Stored files: this set names 2 (') !== false && strpos(lastlog(), '2 new (') !== false, 'the run says what it stored');

$S2 = backup($db, $ROOT, 20);
eq(array(store($ROOT), db_backup_verify_set("$ROOT/$S2")), array($want, array()), 'the next night: no file written again, the set names the same ones');
ok(preg_match('/this set names 2 \([^)]*\); 0 new \(0 B\), 4 read back unchanged/', lastlog()) === 1, 'it says 0 new, 4 read back unchanged');

echo "3. damaged, missing, restored\n";
$pB = "$ROOT/" . db_backup_blob_rel($hB); $keep = file_get_contents($pB);
$x = $keep; $x[500000] = chr(ord($x[500000]) ^ 1); file_put_contents($pB, $x);
$v = db_backup_verify_set("$ROOT/$S1");
ok(count($v) === 1 && strpos($v[0], "stored file $hB is damaged") !== false, 'a stored file changed on disk: verify names it damaged');
$DB = $db; $set = array('name' => $S2, 'dir' => "$ROOT/$S2", 'manifest' => db_backup_manifest_read("$ROOT/$S2"), 'status' => 'complete');
$err = ''; try { db_restore_each($set, 'PENUMBRA_JOURNAL', function () { return true; }); } catch (Throwable $e) { $err = $e->getMessage(); }
ok(strpos($err, "stored file $hB is damaged") !== false, 'and a restore will not read it: ' . substr($err, 0, 120));
$S3 = backup($db, $ROOT, 10);
eq(array(file_get_contents($pB) === $keep, db_backup_verify_set("$ROOT/$S1"), db_backup_verify_set("$ROOT/$S3")), array(true, array(), array()), 'the next night reads it back, finds it damaged and writes it again: the older sets verify again');
ok(strpos(lastlog(), '1 DAMAGED on disk and written again') !== false, 'and says so');

$pA = "$ROOT/" . db_backup_blob_rel($hA); $keepA = file_get_contents($pA); unlink($pA);
$v = db_backup_verify_set("$ROOT/$S3");
ok(count($v) >= 1 && strpos($v[0], "stored file $hA is missing") !== false, 'a stored file gone: verify names it missing');
$set = array('name' => $S3, 'dir' => "$ROOT/$S3", 'manifest' => db_backup_manifest_read("$ROOT/$S3"), 'status' => 'complete');
$err = ''; try { db_restore_open($set, 'PENUMBRA_JOURNAL'); } catch (Throwable $e) { $err = $e->getMessage(); }
eq($err, '', 'a restore from it is not refused for that (fsweep: every set names the same stored files; the row that needs it is named, section 5)');
file_put_contents($pA, $keepA);

// The rows of a deleted note and a changed one, put back.
$db->run('DELETE FROM "NC_REPORTING"."PENUMBRA_JOURNAL" WHERE "ID" IN (3, 2)');
$db->run('UPDATE "NC_REPORTING"."PENUMBRA_JOURNAL" SET "PHOTO" = X\'00\' WHERE "ID" = 4');
global $SAID;
function go($line, $db, $root) {
    global $DB, $SAID; $DB = $db; $db->sql = array();
    $o = db_restore_args(explode(' ', $line));
    if (isset($o['error'])) return array(64, $o['error']);
    ob_start(); $code = db_restore_run($o, array('settings' => array('dir' => $root) + db_backup_settings(null))); $out = ob_get_clean();
    $SAID .= $out; $db->reader = false;
    return array($code, $out);
}
list($code, $out) = go("JOURNAL $S3", $db, $ROOT);
ok($code === 0 && preg_match("/missing from the table +2 /", $out) && preg_match("/there, but different +1 .*\\(PHOTO 1\\)/", $out) && preg_match("/the same +3\\b/", $out), 'the look: 2 rows missing, 1 different (the big file compared through its stored copy)' . ($code === 0 ? '' : "\n" . substr($out, 0, 800)));
list($code, $out) = go("JOURNAL $S3 --apply --overwrite", $db, $ROOT);
eq(array($code, $db->content('PENUMBRA_JOURNAL') === $WAS), array(0, true), 'put back: every row, each stored file byte for byte' . ($code === 0 ? '' : "\n" . substr($out, 0, 800)));

echo "4. the sweep\n";
$D = bytes(40000, 'd'); $hD = hash('sha256', $D);
$db->run('UPDATE "NC_REPORTING"."PENUMBRA_JOURNAL" SET "PHOTO" = NULL WHERE "ID" = 2');
$db->run('DELETE FROM "NC_REPORTING"."PENUMBRA_NOKEY"');
$db->row('PENUMBRA_JOURNAL', array('ID' => '7', 'NOTE_TEXT' => 'new', 'PHOTO' => $D)); $db->commit();
$S4 = backup($db, $ROOT, 2);
ok(isset(store($ROOT)[$hA], store($ROOT)[$hD]), 'a file no longer in the table stays while an older set names it');
foreach (array($S1, $S2, $S3) as $n) db_backup_remove_set($ROOT, $n);
touch($pA, time() - 3 * 86400);
mkdir("$ROOT/2026-01-01_0101"); touch("$ROOT/2026-01-01_0101/PENUMBRA_X.0001.jsonl.gz");   // a set without a manifest
list($n, $bytes, $kept) = db_backup_blob_sweep($ROOT, time());
ok($n === 0 && is_file($pA), 'with a set whose manifest cannot be read, nothing is removed');
unlink("$ROOT/2026-01-01_0101/PENUMBRA_X.0001.jsonl.gz"); rmdir("$ROOT/2026-01-01_0101");
$fresh = "$ROOT/" . db_backup_blob_rel(hash('sha256', 'fresh')); @mkdir(dirname($fresh), 0700, true); file_put_contents($fresh, 'fresh');
$tmpOld = $pB . '.99.tmp'; file_put_contents($tmpOld, 'x'); touch($tmpOld, time() - 3 * 86400);
list($n, $bytes, $kept) = db_backup_blob_sweep($ROOT, time());
eq(array($n, $bytes, is_file($pA), is_file($pB), is_file("$ROOT/" . db_backup_blob_rel($hD)), is_file($fresh), is_file($tmpOld)), array(1, strlen($A), false, true, true, true, false),
   'the old file no set names is removed; named ones and one written today stay; a dead run\'s .tmp goes');
eq(db_backup_verify_set("$ROOT/$S4"), array(), 'the set that is left still verifies');

// ------------------------------------------------------------------------------------------------ 5. the journal's files
echo "5. the journal's files (fsweep)\n";
/** The stand-in with values the database cannot give back: oci8 puts false in the row (a line in the PHP log) and goes on. */
class Hurt extends OraStandIn {
    public $bad = array();                                                       // SHA-256 of a value => how many times more
    function hurt($v) { $k = is_string($v) ? hash('sha256', $v) : ''; if (empty($this->bad[$k])) return $v; $this->bad[$k]--; return false; }
    function rows($sql, array $b = array(), $p = 500) { foreach (parent::rows($sql, $b, $p) as $r) yield array_map(array($this, 'hurt'), $r); }
}
/** Two reports, their notes, the files of the notes, and a table with a long text. */
function journal() {
    $db = new Hurt(); $s = '"NC_REPORTING".';
    $id = '"ID" NUMBER GENERATED BY DEFAULT ON NULL AS IDENTITY MINVALUE 1 MAXVALUE 9999999999999999999999999999 INCREMENT BY 1 START WITH 1 CACHE 20 NOORDER  NOCYCLE  NOKEEP  NOSCALE  NOT NULL ENABLE';
    foreach (array(
        'REPORTS' => array('"ID" NUMBER NOT NULL ENABLE', '"SHORT_ID" VARCHAR2(40)'),
        'JOURNAL' => array($id, '"REPORT_ID" NUMBER', '"NOTE_TEXT" CLOB', '"ATTACH_FILE_ID" NUMBER', '"ATTACH_SHA256" VARCHAR2(64)'),
        'FILES'   => array($id, '"OWNER_KIND" VARCHAR2(30)', '"REPORT_ID" NUMBER', '"FILE_NAME" VARCHAR2(255)', '"FILE_SIZE" NUMBER', '"SHA256" VARCHAR2(64)', '"FILE_DATA" BLOB', '"VERSION_OF" NUMBER', '"VERSION_NO" NUMBER', '"KEYWORDS" VARCHAR2(4000)',
                           '"DELETED_AT" TIMESTAMP (6)', '"DELETED_BY" VARCHAR2(100)', '"NOTE_COPY" CLOB', '"HOLD_AT" TIMESTAMP (6)', '"HOLD_BY" VARCHAR2(100)', '"HOLD_REASON" VARCHAR2(4000)', '"TEXT_STATE" VARCHAR2(40)', '"TEXT_BODY" CLOB', '"TEXT_FOLD" CLOB', '"TEXT_AT" TIMESTAMP (6)'),
        'DEFS'    => array('"ID" NUMBER NOT NULL ENABLE', '"BODY" CLOB')) as $n => $l)
        $db->plain("CREATE TABLE {$s}\"PENUMBRA_$n\" \n   (\t" . implode(", \n\t", $l) . ", \n\t CONSTRAINT \"PK_PENUMBRA_$n\" PRIMARY KEY (\"ID\")\n  USING INDEX  ENABLE\n   ) ");
    foreach (array('REPORTS', 'JOURNAL', 'FILES', 'DEFS') as $n) $db->plain("GRANT SELECT ON {$s}\"PENUMBRA_$n\" TO \"ORIED_RO\"");
    foreach (array('100' => 'jj', '200' => 'zz') as $i => $x) $db->row('PENUMBRA_REPORTS', array('ID' => (string)$i, 'SHORT_ID' => $x));
    $db->row('PENUMBRA_DEFS', array('ID' => '1', 'BODY' => str_repeat('{"sql":"SELECT 1"} ', 900))); $db->commit();
    return $db;
}
/** A file, and the note it is on ($note false: no note). Returns its number. */
function put($db, $bytes, array $more = array(), $note = true) {
    $row = $more + array('OWNER_KIND' => 'note', 'REPORT_ID' => '100', 'FILE_NAME' => 'File.pdf', 'FILE_SIZE' => (string)strlen($bytes), 'SHA256' => hash('sha256', $bytes), 'FILE_DATA' => $bytes, 'VERSION_NO' => '1');
    $id = $db->add('PENUMBRA_FILES', $row);
    if ($note) $db->add('PENUMBRA_JOURNAL', array('REPORT_ID' => $row['REPORT_ID'], 'NOTE_TEXT' => 'see the file', 'ATTACH_FILE_ID' => $id, 'ATTACH_SHA256' => $row['SHA256']));
    $db->commit(); return $id;
}
/** One night, $hours ago, with settings and seams of its own. [exit code, the set, what it said, the Health page's findings, the manifest] */
function night($db, $root, $hours, array $set = array(), array $opts = array()) {
    global $TMP, $DB; $DB = $db; $T = time() - (int)(3600 * $hours);
    ob_start();
    $code = db_backup_run($opts + array('db' => $db, 'writer' => $db, 'settings' => $set + array('dir' => $root) + db_backup_settings(null), 'state_dir' => "$TMP/state", 'cycle_start' => null, 'clock' => function () use ($T) { return (float)$T; }));
    $out = ob_get_clean(); $db->end(); $c = penumbra_maintenance_checks_read('db_backup', "$TMP/state"); $sets = db_backup_list_sets($root); $l = end($sets);
    return array($code, $l['name'], $out, $c ? $c['warnings'] : array(), $l['manifest']);
}
function f5($db, $what, $where = '1 = 1') { return $db->get("SELECT $what FROM \"NC_REPORTING\".\"PENUMBRA_FILES\" WHERE $where"); }
function x5($db, $sql) { return $db->run(preg_replace('/\b(PENUMBRA_\w+)\b/', '"NC_REPORTING"."$1"', $sql)); }
function said($list, $part) { foreach ((array)$list as $l) if (strpos($l, $part) !== false) return true; return false; }
function at5($root, $bytes) { return $root . DIRECTORY_SEPARATOR . db_backup_blob_rel(hash('sha256', $bytes)); }
/** Rows of a table in a set as they stand in its files, by ID: the values, or ['gap' => ..., 'row' => ...]. */
function raw5($root, $n, $table) {
    $o = array();
    foreach ($n[4]['tables'][$table]['parts'] as $p) foreach (explode("\n", trim(implode('', gzfile("$root/{$n[1]}/{$p['file']}")))) as $l) { $v = json_decode($l, true); if (isset($v['format'])) $names = array_column($v['columns'], 'name'); elseif (!isset($v['end'])) { $r = isset($v['gap']) ? $v['row'] : $v; $o[$r[0]] = (isset($v['gap']) ? array('gap' => $v['gap']) : array()) + array_combine($names, $r); } }
    return $o;
}
$no = 0; $new = function () use ($TMP, &$no) { $d = "$TMP/j" . (++$no); mkdir($d); return str_replace('/', DIRECTORY_SEPARATOR, $d); };
$F = array(1 => bytes(40001, 'f1'), bytes(40002, 'f2'), bytes(40003, 'f3'));

// 5a. what the database cannot give back
$R = $new(); $db = journal(); foreach ($F as $b) put($db, $b); $all = $db->content('PENUMBRA_FILES');
$db->bad = array(hash('sha256', $F[2]) => 1); $n = night($db, $R, 40);
eq(array($n[0], $n[3], db_backup_verify_set("$R/{$n[1]}"), isset(raw5($R, $n, 'PENUMBRA_FILES')['2']['gap'])), array(0, array(), array(), false), 'FS-unread-once: a file that could not be read at the first try is asked for again by its key, and is whole in the set');
$db->bad = array(hash('sha256', $F[2]) => 99, hash('sha256', str_repeat('{"sql":"SELECT 1"} ', 900)) => 99); $n = night($db, $R, 30); $db->bad = array();
$w = raw5($R, $n, 'PENUMBRA_FILES'); $d = raw5($R, $n, 'PENUMBRA_DEFS');
eq(array($w['2']['gap'], $w['2']['FILE_DATA'], $w['2']['SHA256'] === hash('sha256', $F[2]), isset($w['1']['gap']), isset($w['3']['gap']), $d['1']['gap'], $d['1']['BODY']), array(array('FILE_DATA'), null, true, false, false, array('BODY'), null),
   'FS-unread: one that cannot be read at all is marked in the set, never written as an empty file; a long text of another table the same');
eq(array($n[0], $n[4]['status'], $n[4]['tables']['PENUMBRA_FILES']['status'], $n[4]['tables']['PENUMBRA_FILES']['rows'], said($n[3], 'PENUMBRA_FILES: the database could not give back FILE_DATA of file 2.'), said($n[3], 'PENUMBRA_DEFS: the database could not give back BODY of row 1.')), array(0, 'complete', 'done', 3, true, true),
   'FS-unread-health: the table goes on, and the Health page names the file and the row');
$v = db_backup_verify_set("$R/{$n[1]}");
ok(count($v) === 2 && said($v, 'PENUMBRA_FILES: file 2: the database could not give back FILE_DATA'), 'FS-unread-verify: --verify names them too: ' . implode(' | ', $v));
$G = $n[1]; x5($db, 'DELETE FROM PENUMBRA_FILES'); list($code, $out) = go("FILES $G --apply", $db, $R);
eq(array($code, f5($db, 'COUNT(*)'), f5($db, 'COUNT(*)', 'ID = 2'), strpos($out, 'CANNOT go back: file 2 - the database could not give back FILE_DATA when the set was made') !== false), array(1, '2', '0', true), 'FS-unread-restore: the row with the gap stays out and is named, the others go in, exit 1' . ($code === 1 ? '' : "\n$out"));
list($code, $out) = go('FILES ' . db_backup_list_sets($R)[0]['name'] . ' --apply', $db, $R); eq(array($code, $db->content('PENUMBRA_FILES') === $all), array(0, true), 'FS-unread-older: the set before it has the file whole');
list($code, $out) = go("FILES $G --overwrite", $db, $R); ok($code === 1 && strpos($out, 'cannot go back') !== false && strpos($out, 'nothing to put back') === false, 'FS-unread-over: asked to set such a row back, the look says it cannot');
list($code, $out) = go("FILES $G", $db, $R); ok($code === 0 && strpos($out, 'not compared: file 2 -') !== false, 'FS-unread-there: a row that is in the table is only named');
x5($db, "UPDATE PENUMBRA_FILES SET TEXT_STATE = 'ok', TEXT_BODY = '" . str_repeat('many words ', 2000) . "', TEXT_FOLD = 'w' WHERE ID = 3");
$db->bad = array(hash('sha256', str_repeat('many words ', 2000)) => 99); $n = night($db, $R, 20); $db->bad = array();
ok(said($n[3], 'the words read for the search from file 3') && !said($n[3], 'leaves them out'), 'FS-words: words that could not be read are said as what they are');
$v1 = db_backup_verify_set("$R/{$n[1]}"); $p = at5($R, $F[3]); rename($p, "$p.x"); $v2 = db_backup_verify_set("$R/{$n[1]}"); rename("$p.x", $p);
eq(array($v1, $v2), array(array(), array('PENUMBRA_FILES: stored file ' . hash('sha256', $F[3]) . ' is missing')), 'FS-words-verify: --verify has nothing against such a row, and looks at its stored file like at any other');
$o = array(); $err = "$TMP/err.txt"; exec('"' . PHP_BINARY . '" -n "' . $app . '/db_backup.php" --extract PENUMBRA_FILES ' . $n[1] . ' --dir "' . $R . '" 2>"' . $err . '"', $o, $code);
ok($code === 0 && count($o) === 3 && strpos(file_get_contents($err), 'not whole, ID 3: the database could not give back TEXT_BODY') !== false, "FS-words-extract: --extract prints it, and says what is missing (exit $code, " . count($o) . ' rows)');
x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID = 3'); list($code, $out) = go("FILES {$n[1]} --apply", $db, $R);
eq(array($code, f5($db, 'COUNT(*)', "ID = 3 AND TEXT_STATE IS NULL AND TEXT_BODY IS NULL"), hash('sha256', (string)f5($db, 'FILE_DATA', 'ID = 3'))), array(0, '1', hash('sha256', $F[3])), 'FS-words-restore: the file goes back all the same, unread, so its words are read again');
$o = array(); $err = "$TMP/err.txt"; exec('"' . PHP_BINARY . '" -n "' . $app . '/db_backup.php" --extract PENUMBRA_FILES ' . $G . ' --dir "' . $R . '" 2>"' . $err . '"', $o, $code);
ok($code === 1 && count($o) === 2 && strpos(file_get_contents($err), 'left out, ID 2: the database could not give back FILE_DATA') !== false, "FS-extract: --extract leaves it out and says so (exit $code, " . count($o) . ' rows)');
$db = journal(); foreach ($F as $b) put($db, $b); night($db, $R = $new(), 9); x5($db, "UPDATE PENUMBRA_FILES SET FILE_NAME = 'x' WHERE ID = 2"); $db->bad = array(hash('sha256', $F[2]) => 99);
list($code, $out) = go('FILES --overwrite --columns FILE_NAME --apply', $db, $R); $u = glob("$R/undo_*"); $db->bad = array(); $uw = $u ? raw5($R, array(1 => basename($u[0]), 4 => db_backup_manifest_read($u[0])), 'PENUMBRA_FILES') : array();
eq(array($code, f5($db, 'FILE_NAME', 'ID = 2'), isset($uw['2']['gap']) ? $uw['2']['gap'] : null), array(0, 'File.pdf', array('FILE_DATA')), 'FS-unread-undo: a row set back whose file cannot be read now: marked in the undo set as well' . ($code === 0 ? '' : "\n$out"));

// 5b. bytes that are not the file's
$R = $new(); $db = journal(); foreach ($F as $b) put($db, $b); $all = $db->content('PENUMBRA_FILES'); $good = night($db, $R, 24 * 20); $p = at5($R, $F[2]);
$x = $F[2]; $x[100] = chr(ord($x[100]) ^ 1); x5($db, "UPDATE PENUMBRA_FILES SET FILE_DATA = X'" . bin2hex($x) . "' WHERE ID = 2");
foreach (array(19, 18, 17, 16, 3, 2) as $h) { touch($p, time() - 30 * 86400); $n = night($db, $R, 24 * $h, array('keep_days' => 2)); }
ok(is_file($p) && said($n[3], 'PENUMBRA_FILES: file 2 in the database is damaged'), 'FS-differ: a file changed in the database: named every night, and the good copy on the backup disk is never cleaned away');
$names = array_column(db_backup_list_sets($R), 'name');
ok(in_array($good[1], $names, true) && count($names) === 3 && strpos($n[2], "Set {$good[1]} is kept past its time: the newest one without a fault in file 2 of PENUMBRA_FILES") !== false, 'FS-differ-kept: neither is the last set that has it right');
ok(said(db_backup_verify_set("$R/{$n[1]}"), 'file 2: the bytes are not the ones it was stored with'), 'FS-differ-verify: --verify says which');
$last = $n[1]; db_backup_remove_set($R, $good[1]); touch($p, time() - 30 * 86400); $n = night($db, $R, 1, array('keep_days' => 2));
ok(is_file($p), 'FS-differ-keep: not even when that set is gone');
list($code, $out) = go("FILES $last --where ID=2 --overwrite", $db, $R); ok($code === 0 && preg_match('/the same +1\b/', $out), 'FS-differ-same: the damaged file against the set that holds it as it is');
x5($db, "UPDATE PENUMBRA_FILES SET FILE_DATA = X'" . bin2hex($F[2]) . "' WHERE ID = 2"); $now = $db->content('PENUMBRA_FILES');
list($code, $out) = go("FILES $last --where ID=2 --overwrite --apply", $db, $R); eq(array($code, $db->content('PENUMBRA_FILES') === $now, strpos($out, 'CANNOT go back: file 2') !== false), array(1, true, true), 'FS-odd-over: damaged bytes from a set are never set over the file that is there');
x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID = 2'); list($code, $out) = go("FILES $last --where ID=2 --apply", $db, $R);
eq(array($code, hash('sha256', (string)f5($db, 'FILE_DATA', 'ID = 2')), strpos($out, 'DAMAGED in the backup as well: file 2') !== false), array(1, hash('sha256', $x), true), 'FS-odd-in: a missing one goes in as the set has it, and is named: exit 1');
// the first file stays damaged; another one, added since and small (so inside the set), is damaged later. Then what the Health page says to type
$cmd = function ($n) { foreach ($n[3] as $w) if (preg_match('/php db_restore\.php (FILES SET .*)$/', $w, $m)) return $m[1]; return 'none'; };
$hurt = function ($db, $id, $b) { $b[100] = chr(ord($b[100]) ^ 1); x5($db, "UPDATE PENUMBRA_FILES SET FILE_DATA = X'" . bin2hex($b) . "' WHERE ID = $id"); }; $K2 = array('keep_days' => 2);
$R = $new(); $db = journal(); $sm = bytes(900, 'sm'); put($db, $F[1]); $A = night($db, $R, 24 * 20, $K2); $hurt($db, 1, $F[1]); put($db, $sm); night($db, $R, 24 * 19, $K2); $B = night($db, $R, 24 * 18, $K2); $hurt($db, 2, $sm);
foreach (array(17, 16, 15, 3) as $h) $n = night($db, $R, 24 * $h, $K2);
$o1 = go(str_replace(array('SET', 'ID=1'), array($B[1], 'ID=2'), $cmd($n)), $db, $R);
eq(array(array_slice(array_column(db_backup_list_sets($R), 'name'), 0, 2), $o1[0], hash('sha256', (string)f5($db, 'FILE_DATA', 'ID = 2'))), array(array($A[1], $B[1]), 0, hash('sha256', $sm)), 'FS-differ-second: a second file damaged later: the last set that has that one right is kept too, and gives it back' . ($o1[0] ? "\n" . $o1[1] : ''));
$c = str_replace('SET', $A[1], $cmd($n)); $H5 = "HOLD_AT = '2026-12-20 10:00:00.000000', HOLD_BY = 'adm', HOLD_REASON = 'case 12'"; $say5 = "COALESCE(HOLD_REASON, '-') || COALESCE(DELETED_BY, '-') || COALESCE(NOTE_COPY, '-') || COALESCE(TEXT_STATE, '-')";
x5($db, "UPDATE PENUMBRA_FILES SET $H5, TEXT_STATE = 'ok' WHERE ID = 1"); $o1 = go($c, $db, $R); $r1 = array($o1[0], hash('sha256', (string)f5($db, 'FILE_DATA', 'ID = 1')), f5($db, $say5, 'ID = 1'));
$hurt($db, 1, $F[1]); x5($db, "UPDATE PENUMBRA_FILES SET DELETED_AT = '2026-12-20 11:00:00.000000', DELETED_BY = 'kim', NOTE_COPY = '{}' WHERE ID = 1"); $o2 = go($c, $db, $R); $r2 = array($o2[0], hash('sha256', (string)f5($db, 'FILE_DATA', 'ID = 1')), f5($db, $say5, 'ID = 1'));
eq(array($r1, $r2), array(array(0, hash('sha256', $F[1]), 'case 12---'), array(0, hash('sha256', $F[1]), 'case 12kim{}-')), 'FS-health-command: what the Health page says to type puts back the bytes and nothing else: a hold put on since stays, and so does the mark of a delete since' . ($o1[0] + $o2[0] ? "\n" . $o1[1] . $o2[1] : ''));

// 5c. a stored file is lost
$R = $new(); $db = journal(); foreach ($F as $b) put($db, $b); put($db, bytes(900, 's'), array('REPORT_ID' => '200')); $all = $db->content('PENUMBRA_FILES');
$S1 = night($db, $R, 30)[1]; $S2 = night($db, $R, 6)[1]; $p = at5($R, $F[3]); unlink($p);
x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID = 1'); list($code, $out) = go("FILES $S2 --apply", $db, $R);
eq(array($code, $db->content('PENUMBRA_FILES') === $all), array(0, true), 'FS-lost: the stored copy of file 3 is gone, file 3 is in the table: every other row goes back, exit 0' . ($code === 0 ? '' : "\n$out"));
x5($db, 'DELETE FROM PENUMBRA_FILES'); $o1 = go("FILES $S1", $db, $R); $o2 = go("FILES $S1 --apply", $db, $R);
eq(array($o1[0], preg_match('/missing from the table +3 /', $o1[1]), strpos($o1[1], '; 1 row cannot go back.') !== false, $o2[0], f5($db, "GROUP_CONCAT(ID)"), strpos($o2[1], 'CANNOT go back: file 3 - its stored file ' . hash('sha256', $F[3]) . ' on the backup disk is missing') !== false), array(1, 1, true, 1, '1,2,4', true),
   'FS-lost-needed: a row that needs it stays out and is named with its file, the others go in: exit 1' . ($o2[0] === 1 ? '' : "\n" . $o2[1]));
file_put_contents($p, str_repeat('x', strlen($F[3]))); $o1 = go("FILES $S2 --apply", $db, $R); ok($o1[0] === 1 && strpos($o1[1], 'on the backup disk is damaged') !== false && f5($db, 'COUNT(*)') === '3', 'FS-lost-damaged: the same for one that no longer reads back as its SHA-256');
x5($db, 'DELETE FROM PENUMBRA_REPORTS WHERE ID = 200'); x5($db, 'DELETE FROM PENUMBRA_JOURNAL WHERE REPORT_ID = 200'); x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID = 4'); $o1 = go('--report zz --apply', $db, $R);
eq(array($o1[0], f5($db, 'COUNT(*)', 'ID = 4'), $db->get('SELECT COUNT(*) FROM "NC_REPORTING"."PENUMBRA_JOURNAL" WHERE REPORT_ID = 200')), array(0, '1', '1'), 'FS-lost-report: another report goes back whole' . ($o1[0] ? "\n" . $o1[1] : ''));
$o1 = go('--history FILES --where ID=3', $db, $R); eq(array($o1[0], substr_count($o1[1], '         1')), array(0, 2), 'FS-lost-history: --history still shows it, set by set');
$o1 = go("--rehearse $S2", $db, $R); ok($o1[0] === 1 && strpos($o1[1], 'FAILED FILES: CANNOT go back: file 3 - its stored file') !== false && !preg_grep('/^PNBRST_/', array_keys($db->t)), 'FS-lost-rehearse: a rehearsal fails on it, and leaves no copy behind' . ($o1[0] === 1 ? '' : "\n" . $o1[1]));
$db = journal(); foreach ($F as $b) put($db, $b); x5($db, "UPDATE PENUMBRA_FILES SET FILE_NAME = 'other' WHERE ID = 3"); $o1 = go("FILES $S2 --overwrite --apply", $db, $R);
eq(array(f5($db, 'FILE_NAME', 'ID = 3'), hash('sha256', (string)f5($db, 'FILE_DATA', 'ID = 3'))), array('File.pdf', hash('sha256', $F[3])), 'FS-lost-name: a row that is there and wants only its name back needs no stored file');
file_put_contents($p, $F[3]); x5($db, 'DELETE FROM PENUMBRA_FILES'); $db->on = function ($sql) use ($p) { if (strpos($sql, 'INSERT') === 0 && is_file($p)) unlink($p); };
$o1 = go("FILES $S2 --apply", $db, $R); $db->on = null; eq(array($o1[0], f5($db, 'GROUP_CONCAT(ID)'), strpos($o1[1], 'CANNOT go back: file 3') !== false), array(1, '1,2,4', true), 'FS-lost-meanwhile: gone between the look and its turn: it stays out, the rows before it are not undone' . ($o1[0] === 1 ? '' : "\n" . $o1[1]));

// 5d. the backup disk refuses, loses, damages
$R = $new(); $db = journal(); foreach ($F as $b) put($db, $b); $all = $db->content('PENUMBRA_FILES'); mkdir(at5($R, $F[2]), 0700, true); touch(at5($R, $F[2]) . '/x');
$n = night($db, $R, 30); $w = raw5($R, $n, 'PENUMBRA_FILES');
eq(array($n[0], $n[4]['tables']['PENUMBRA_FILES']['status'], $w['2']['FILE_DATA'] === base64_encode($F[2]), $w['1']['FILE_DATA'], $n[4]['tables']['PENUMBRA_FILES']['parts'][0]['inline']), array(0, 'done', true, db_backup_blob_ref(hash('sha256', $F[1]), 40001), array('2')),
   'FS-refused: a file the disk will not take goes into the set itself; the table and the others are not held up');
ok(said($n[3], 'would not take or give back the stored copy of file 2'), 'FS-refused-health: and the Health page names it');
x5($db, 'DELETE FROM PENUMBRA_FILES'); list($code, $out) = go('FILES --apply', $db, $R); eq(array($code, $db->content('PENUMBRA_FILES') === $all), array(0, true), 'FS-refused-restore: and it comes back from there');
$st = array(); $why = null; try { $x = db_backup_blob_keep($R, $F[2], $st, $why); } catch (Throwable $e) { $x = $e->getMessage(); } try { db_backup_blob_keep($R, $F[2], $st, $why, 1000.0); $e1 = 'taken'; } catch (Throwable $e) { $e1 = 'thrown'; }
eq(array($x, strpos((string)$why, 'could not') !== false, $e1), array(null, true, 'thrown'), 'FS-refused-full: a full disk is no refusal: it stops the job as before');
$R = $new(); $db = journal(); foreach ($F as $b) put($db, $b); $n = night($db, $R, 30); $p = at5($R, $F[1]); $h = fopen($p, 'r+'); flock($h, LOCK_EX); $n = night($db, $R, 20); $rd = db_backup_blob_read($R, array('sha256' => hash('sha256', $F[1]), 'size' => 40001)); flock($h, LOCK_UN); fclose($h);
eq(array(is_file($p) && hash_file('sha256', $p) === hash('sha256', $F[1]), isset($n[4]['tables']['PENUMBRA_FILES']['blob_stats']['repaired']), $n[4]['tables']['PENUMBRA_FILES']['parts'][0]['inline'], count(glob(dirname($p) . '/*')), $rd[1]), array(true, false, array('1'), 1, 'not readable'),
   'FS-held: a stored file another program holds is not taken for a damaged one: it stays, and the bytes are in the set as well');
$R = $new(); $db = journal(); foreach (array(1, 2, 3, 4, 5) as $i) put($db, bytes(30000 + $i, "q$i")); night($db, $R, 40); $q = function ($i) use ($R) { return at5($R, bytes(30000 + $i, "q$i")); };
unlink($q(2)); foreach (array(1, 3) as $i) { $x = file_get_contents($q($i)); $x[7] = chr(ord($x[7]) ^ 1); file_put_contents($q($i), $x); } unlink($q(4)); x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID IN (3, 4)');
$n = night($db, $R, 30);
ok(said($n[3], '2 stored journal file(s) were damaged or missing on the backup disk and have been written again') && strpos($n[2], '1 DAMAGED on disk and written again, 1 MISSING from the disk and written again') !== false, 'FS-told: copies the disk lost or damaged are written again, and the Health page counts them');
ok(said($n[3], '2 stored journal file(s) that backup sets name are damaged or missing on the backup disk, and tonight they were not written again'), 'FS-told-last: the last copies of files that are no longer in the database: said as well');
eq(array(said(night($db, $R, 20)[3], '2 stored journal file(s) that backup sets name'), said(night($db, $R, 19)[3], 'have been written again')), array(true, false), 'FS-told-again: every night until those sets are gone; what was mended only once');

// 5e. few and large files against the clock
class Slow extends Hurt { public $c, $per = 3.0; function rows($sql, array $b = array(), $p = 500) { $f = strpos($sql, '"PENUMBRA_FILES"') !== false; foreach (parent::rows($sql, $b, $p) as $r) { if ($f) $this->c += $this->per; yield $r; } } }
$R = $new(); $j = journal(); $db = new Slow(); foreach (array('t') as $k) $db->$k = array(); $db->c = (float)(time() - 86400); $ddl = $j->t; unset($j);
$db->plain("CREATE TABLE \"NC_REPORTING\".\"PENUMBRA_FILES\" \n   (\t\"ID\" NUMBER NOT NULL ENABLE, \n\t\"FILE_SIZE\" NUMBER, \n\t\"SHA256\" VARCHAR2(64), \n\t\"FILE_DATA\" BLOB, \n\t CONSTRAINT \"PK_PENUMBRA_FILES\" PRIMARY KEY (\"ID\")\n  USING INDEX  ENABLE\n   ) ");
$db->plain('GRANT SELECT ON "NC_REPORTING"."PENUMBRA_FILES" TO "ORIED_RO"');
for ($i = 1; $i <= 120; $i++) { $b = bytes(17000, "s$i"); $db->row('PENUMBRA_FILES', array('ID' => (string)$i, 'FILE_SIZE' => '17000', 'SHA256' => hash('sha256', $b), 'FILE_DATA' => $b)); } $db->commit();
$ran = array(); for ($c = 0; $c < 6; $c++) { $t = $db->c; $n = night($db, $R, 0, array(), array('clock' => function () use ($db) { return $db->c; }, 'cycle_start' => $db->c)); $ran[] = (int)($db->c - $t); $db->c += 100; if ($n[4]['status'] === 'complete') break; }
eq(array(max($ran) <= 156, count($ran), $n[4]['status'], $n[4]['tables']['PENUMBRA_FILES']['rows'], count($n[4]['tables']['PENUMBRA_FILES']['parts'])), array(true, 3, 'complete', 120, 3), 'FS-clock: the time is looked at after each stored file, not after 200 rows: ' . implode(', ', $ran) . ' s a cycle');

// 5f. the clean-up
$R = $new(); $db = journal(); foreach ($F as $b) put($db, $b); $S1 = night($db, $R, 24 * 9)[1]; x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID = 1'); touch(at5($R, $F[1]), time() - 20 * 86400);
file_put_contents("$R/$S1/notes.txt", 'x'); foreach (array(8, 7, 3) as $h) $n = night($db, $R, 24 * $h, array('keep_days' => 2));
eq(array(is_file(at5($R, $F[1])), scandir("$R/$S1"), db_backup_list_sets($R)[0]['status'], $n[3]), array(false, array('.', '..', 'notes.txt'), 'empty', array()), 'FS-stray: somebody\'s file in the folder of a set that is gone does not stop the clean-up of stored files');
x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID = 2'); $n = night($db, $R, 24 * 2, array('keep_days' => 2)); touch(at5($R, $F[2]), time() - 20 * 86400); $sets = db_backup_list_sets($R); $S2 = $sets[1]['name']; file_put_contents("$R/$S2/manifest.json", '{"for'); touch("$R/$S2", time() - 30 * 86400); clearstatcache();
foreach (array(1.5, 1, 0.5) as $h) $n = night($db, $R, 24 * $h, array('keep_days' => 1));
eq(array(is_file(at5($R, $F[2])), count(glob("$R/$S2/*.gz")) > 0, said($n[3], "set $S2 has rows but no manifest.json that can be read. It is kept, and no stored journal file is removed until that is put right")), array(true, true, true), 'FS-blind: a set whose manifest cannot be read is never removed, no stored file goes meanwhile, and the Health page says so');
ok($n[3] && max(array_map('strlen', $n[3])) < 400, 'FS-blind-short: said in under the 400 characters the Health page keeps');

// 5g. a deleted note, its file marked deleted
$R = $new(); $db = journal(); $T0 = '2026-12-20 10:00:00.000000'; $dead = array('DELETED_AT' => $T0, 'DELETED_BY' => 'kim', 'NOTE_COPY' => '{"t":"x"}');
put($db, bytes(20000, 'v1'), array('OWNER_KIND' => 'note_version'), false); put($db, bytes(20001, 'v2'), array('VERSION_OF' => '1', 'VERSION_NO' => '2', 'HOLD_AT' => $T0)); put($db, bytes(500, 'o'));
$S = night($db, $R, 9)[1]; $all = $db->content('PENUMBRA_FILES'); $notes = $db->content('PENUMBRA_JOURNAL');
x5($db, "UPDATE PENUMBRA_FILES SET DELETED_AT = '$T0', DELETED_BY = 'kim', NOTE_COPY = '{}' WHERE ID IN (1, 2)"); x5($db, 'DELETE FROM PENUMBRA_JOURNAL WHERE ATTACH_FILE_ID = 2'); $marked = $db->content('PENUMBRA_FILES');
$o1 = go('--report jj', $db, $R); eq(array($o1[0], $db->content('PENUMBRA_FILES') === $marked, strpos($o1[1], '1 file of these notes is marked deleted in the table, with 1 earlier version: it comes back to life with its note') !== false), array(0, true, true), 'FS-revive-look: a note is gone, its file marked deleted: the look says it comes back with it, and writes nothing' . ($o1[0] ? "\n" . $o1[1] : ''));
$o1 = go('--report jj --apply', $db, $R);
eq(array($o1[0], $db->content('PENUMBRA_FILES') === $all, $db->content('PENUMBRA_JOURNAL') === $notes, strpos($o1[1], '1 file no longer marked deleted') !== false), array(0, true, true, true), 'FS-revive: the note is back, and so are its file and the version before it; the hold on it stays' . ($o1[0] ? "\n" . $o1[1] : ''));
$u = preg_match('/php db_restore\.php TABLE (undo_\S+)/', $o1[1], $m) ? $m[1] : 'none'; $o1 = go("FILES $u --overwrite --apply", $db, $R); eq(array($o1[0], $db->content('PENUMBRA_FILES') === $marked), array(0, true), 'FS-revive-undo: what was there is kept, and can be set back');
x5($db, 'UPDATE PENUMBRA_FILES SET DELETED_AT = NULL WHERE ID = 3'); $o1 = go('JOURNAL --where ATTACH_FILE_ID=2 --apply', $db, $R); eq(array($o1[0], f5($db, 'COUNT(*)', 'DELETED_AT IS NOT NULL')), array(0, '0'), 'FS-revive-there: the note there already, its file marked deleted (as the restore left it until now): mended as well');
x5($db, "UPDATE PENUMBRA_FILES SET DELETED_AT = '$T0', SHA256 = '" . hash('sha256', 'z') . "' WHERE ID = 3"); $o1 = go('JOURNAL --apply', $db, $R); eq(array($o1[0], f5($db, 'DELETED_AT', 'ID = 3')), array(0, $T0), 'FS-revive-other: a file under that number that is not the note\'s stays deleted');
x5($db, "UPDATE PENUMBRA_FILES SET DELETED_AT = NULL, SHA256 = '" . hash('sha256', bytes(500, 'o')) . "' WHERE ID = 3"); x5($db, "UPDATE PENUMBRA_FILES SET DELETED_AT = '$T0', DELETED_BY = 'kim', NOTE_COPY = '{}', FILE_NAME = 'n' WHERE ID IN (1, 2)"); $o1 = go('--report jj --overwrite --apply', $db, $R); $u = preg_match('/php db_restore\.php TABLE (undo_\S+)/', $o1[1], $m) ? $m[1] : 'none';
eq(array($o1[0], $db->content('PENUMBRA_FILES') === $all, db_backup_verify_set("$R/$u"), db_backup_manifest_read("$R/$u")['tables']['PENUMBRA_FILES']['rows']), array(0, true, array(), 2), 'FS-revive-over: with --overwrite too, each row kept once' . ($o1[0] ? "\n" . $o1[1] : ''));
$R = $new(); $db = journal(); put($db, $F[1]); put($db, $F[2]); $db->bad = array(hash('sha256', $F[1]) => 99); night($db, $R, 9); $db->bad = array(); $all = $db->content('PENUMBRA_FILES');
x5($db, "UPDATE PENUMBRA_FILES SET FILE_NAME = 'n' WHERE ID = 2"); x5($db, "UPDATE PENUMBRA_FILES SET DELETED_AT = '$T0', DELETED_BY = 'kim' WHERE ID = 1"); $was5 = $db->content('PENUMBRA_FILES'); x5($db, 'DELETE FROM PENUMBRA_JOURNAL WHERE ID = 1');
$o1 = go('--report jj --overwrite --apply', $db, $R); $u = preg_match('/php db_restore\.php TABLE (undo_\S+)/', $o1[1], $m) ? $m[1] : 'none'; $um = db_backup_manifest_read("$R/$u")['tables']['PENUMBRA_FILES'];
eq(array($o1[0], $db->content('PENUMBRA_FILES') === $all, count($um['parts']), $um['rows'], db_backup_verify_set("$R/$u"), go("FILES $u --overwrite --apply", $db, $R)[0], $db->content('PENUMBRA_FILES') === $was5), array(1, true, 2, 2, array(), 0, true),
   'FS-revive-two: one row set back, another brought back to life: both in one undo set that is whole and goes back');
// the page is in use while a restore runs: the note deleted again, or its file purged, before its turn; and the notes' table itself gone
$R = $new(); $db = journal(); put($db, bytes(20000, 'v1'), array('OWNER_KIND' => 'note_version'), false); put($db, bytes(20001, 'v2'), array('VERSION_OF' => '1', 'VERSION_NO' => '2')); night($db, $R, 9); $all = $db->content('PENUMBRA_FILES');
x5($db, "UPDATE PENUMBRA_FILES SET DELETED_AT = '$T0', DELETED_BY = 'kim', NOTE_COPY = '{}'"); x5($db, 'DELETE FROM PENUMBRA_JOURNAL'); $marked = $db->content('PENUMBRA_FILES'); $still = function ($o) { return strpos($o[1], 'back to life') === false && strpos($o[1], 'no longer marked') === false; };
$when = function ($db, $of, $sql) { $db->on = function ($s) use ($db, $of, $sql) { if (strpos($s, 'FOR UPDATE') !== false && strpos($s, '"' . $of . '"') !== false) { $db->on = null; x5($db, $sql); } }; };
$when($db, 'PENUMBRA_JOURNAL', 'DELETE FROM PENUMBRA_JOURNAL'); $o1 = go('--report jj --apply', $db, $R); $db->on = null;
eq(array($o1[0], $db->content('PENUMBRA_FILES') === $marked, $still($o1)), array(0, true, true), 'FS-revive-late: the note is deleted again while the run is on: its file stays with the deleted ones, and nothing else is said' . ($o1[0] ? "\n" . $o1[1] : ''));
$when($db, 'PENUMBRA_FILES', 'DELETE FROM PENUMBRA_FILES WHERE ID = 2'); $o1 = go('--report jj --apply', $db, $R); $db->on = null;
eq(array($o1[0], f5($db, "GROUP_CONCAT(ID || COALESCE(DELETED_BY, '-'))"), $still($o1), strpos($o1[1], '1 note in the whole journal points at a file that is not in the table') !== false), array(0, '1kim', true, true), 'FS-revive-purged: its file is removed meanwhile: not counted as back, and an earlier version does not come to life without it' . ($o1[0] ? "\n" . $o1[1] : ''));
$db = journal(); put($db, bytes(20000, 'v1'), array('OWNER_KIND' => 'note_version'), false); put($db, bytes(20001, 'v2'), array('VERSION_OF' => '1', 'VERSION_NO' => '2')); x5($db, "UPDATE PENUMBRA_FILES SET DELETED_AT = '$T0', DELETED_BY = 'kim', NOTE_COPY = '{}'"); $db->plain('DROP TABLE "NC_REPORTING"."PENUMBRA_JOURNAL" CASCADE CONSTRAINTS PURGE');
$o1 = go('JOURNAL', $db, $R); $o2 = go('JOURNAL --apply', $db, $R);
eq(array($o1[0], strpos($o1[1], '1 file of these notes is marked deleted in the table, with 1 earlier version: it comes back to life with its note') !== false, $o2[0], $db->content('PENUMBRA_FILES') === $all), array(0, true, 0, true), 'FS-revive-gone: the notes\' table is gone: the look says as well that a file comes back to life, and it does' . ($o2[0] ? "\n" . $o2[1] : ''));
// a set taken over two cycles: the note read before it was deleted, its file after
$R = $new(); $db = journal(); put($db, $F[1], $dead); night($db, $R, 9); x5($db, "UPDATE PENUMBRA_FILES SET FILE_NAME = 'n'"); $was5 = $db->content('PENUMBRA_FILES'); x5($db, 'DELETE FROM PENUMBRA_JOURNAL');
$o1 = go('--report jj --overwrite --apply', $db, $R); $u = preg_match('/php db_restore\.php TABLE (undo_\S+)/', $o1[1], $m) ? $m[1] : 'none'; $um = db_backup_manifest_read("$R/$u")['tables']['PENUMBRA_FILES'];
eq(array($o1[0], f5($db, "FILE_NAME || COALESCE(DELETED_AT, '-')"), $um['rows'], go("FILES $u --overwrite --apply", $db, $R)[0], $db->content('PENUMBRA_FILES') === $was5), array(0, 'File.pdf-', 1, 0, true), 'FS-revive-once: a row set back and then brought to life in one run is kept as it was before both');

// 5g2. threads that are private now, or were when they were deleted, and open to everyone in the backup
$R = $new(); $s = '"NC_REPORTING".';
$pvWorld = function () use ($s) {
    $db = journal(); $db->plain("DROP TABLE {$s}\"PENUMBRA_JOURNAL\" CASCADE CONSTRAINTS PURGE");
    $id = '"ID" NUMBER GENERATED BY DEFAULT ON NULL AS IDENTITY MINVALUE 1 MAXVALUE 9999999999999999999999999999 INCREMENT BY 1 START WITH 1 CACHE 20 NOORDER  NOCYCLE  NOKEEP  NOSCALE  NOT NULL ENABLE';
    foreach (array('JOURNAL' => array($id, '"REPORT_ID" NUMBER', '"NOTE_TEXT" CLOB', '"PARENT_ID" NUMBER', '"IS_PRIVATE" NUMBER(1) DEFAULT 0', '"ATTACH_FILE_ID" NUMBER', '"ATTACH_SHA256" VARCHAR2(64)'),
                   'AUDIT' => array($id, '"REPORT_ID" NUMBER', '"ACTION" VARCHAR2(40)', '"TIMESTAMP" TIMESTAMP (6)', '"AFTER" CLOB')) as $n => $l) {
        $db->plain("CREATE TABLE {$s}\"PENUMBRA_$n\" \n   (\t" . implode(", \n\t", $l) . ", \n\t CONSTRAINT \"PK_PENUMBRA_$n\" PRIMARY KEY (\"ID\")\n  USING INDEX  ENABLE\n   ) "); $db->plain("GRANT SELECT ON {$s}\"PENUMBRA_$n\" TO \"ORIED_RO\"");
    }
    // note => [the note it answers, private in the backup, its file]
    foreach (array(1 => array(null, 0, null), array(1, 0, 'a'), array(null, 0, null), array(null, 0, 'b'), array(null, 0, null), array(5, 0, null), array(null, 1, null), array(7, 1, null), array(null, 0, null), array(null, 1, 'c'), array(null, 0, null), array(11, 0, 'd'), array(9, 0, 'e')) as $i => $x) {
        $sha = null; $f = null;
        if ($x[2] !== null) { $b = bytes(300, $x[2]); $sha = hash('sha256', $b); $f = $db->add('PENUMBRA_FILES', array('OWNER_KIND' => 'note', 'REPORT_ID' => '100', 'FILE_NAME' => $x[2] . '.pdf', 'FILE_SIZE' => '300', 'SHA256' => $sha, 'FILE_DATA' => $b, 'VERSION_NO' => '1')); }
        $db->row('PENUMBRA_JOURNAL', array('ID' => (string)$i, 'REPORT_ID' => '100', 'NOTE_TEXT' => "note $i", 'PARENT_ID' => $x[0], 'IS_PRIVATE' => (string)$x[1], 'ATTACH_FILE_ID' => $f, 'ATTACH_SHA256' => $sha));
    }
    $db->commit(); return $db;
};
$db = $pvWorld(); $S = night($db, $R, 9)[1]; $pvFiles = $db->content('PENUMBRA_FILES');
// since then: 1 made private and deleted (its reply's file is held: marked), 3 as well (words only: the history tells), 4 deleted as it was; 5 is private now, its reply 6 deleted;
// 7 is open now, its private reply 8 deleted; 9 was private for a while (13 deleted then) and is deleted; 10 was private all along; 11 was too for a while (12 deleted then), is open again, and the history does not tell
$pvSince = function ($db) use ($T0) {
    x5($db, 'DELETE FROM PENUMBRA_JOURNAL WHERE ID IN (1, 2, 3, 4, 6, 8, 9, 10, 12, 13)'); x5($db, 'UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 1 WHERE ID = 5'); x5($db, "UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 0, NOTE_TEXT = 'other' WHERE ID = 7");
    foreach (array(1 => 2, 2 => 4, 3 => 10, 4 => 12, 5 => 13) as $f => $n) x5($db, "UPDATE PENUMBRA_FILES SET DELETED_AT = '$T0', DELETED_BY = 'kim', NOTE_COPY = '" . ($n === 4 ? '{"ID":4,"REPORT_ID":100}' : '{"private":1,"ID":' . $n . ',"deleted_as":"note"}') . "' WHERE ID = $f");
    foreach (array(array(20, 3, 1, 1), array(21, 9, 0, 5), array(22, 9, 1, 2), array(23, 5, 1, 1), array(24, 7, 0, 1), array(25, 4, 0, 1)) as $x)      // the number of the row is not the order in time
        $db->row('PENUMBRA_AUDIT', array('ID' => (string)$x[0], 'REPORT_ID' => '100', 'ACTION' => 'JOURNAL_PRIVACY', 'TIMESTAMP' => "2026-12-20 0{$x[3]}:00:00.000000", 'AFTER' => json_encode(array('id' => $x[1], 'private' => $x[2], 'thread_notes' => 2))));
    $db->row('PENUMBRA_AUDIT', array('ID' => '26', 'REPORT_ID' => '100', 'ACTION' => 'JOURNAL_ADD', 'TIMESTAMP' => '2026-12-20 09:00:00.000000', 'AFTER' => '{"id":4,"private":1}')); $db->commit();
};
$pvWho = function ($db) { $r = array(); foreach ($db->rows('SELECT "ID", "IS_PRIVATE" FROM "NC_REPORTING"."PENUMBRA_JOURNAL" ORDER BY "ID"') as $x) $r[] = $x[0] . ($x[1] === '1' ? 'p' : ''); return implode(' ', $r); };
$pvDead = function ($db) { return f5($db, "COALESCE(GROUP_CONCAT(ID), '-')", 'DELETED_AT IS NOT NULL'); };
$pvSay = array('Note: 4 notes go back private: open to everyone in the backup, in a thread made private since', 'left out: row 8 - a private note, and its thread is open to everyone now', '2 files of these notes stay marked deleted: private when deleted, and the notes are open to everyone now');
$pvAll = function ($o) use ($pvSay) { return array_map(function ($w) use ($o) { return substr_count($o[1], $w); }, $pvSay); };
$pvSince($db); $o1 = go("JOURNAL $S", $db, $R);
eq(array($o1[0], $pvWho($db), $pvDead($db), $pvAll($o1), strpos($o1[1], '3 files of these notes are marked deleted in the table: they come back to life with their notes') !== false), array(0, '5p 7 11', '1,2,3,4,5', array(1, 1, 1), true),
   'FS-shut-look: the look says which notes go back private, which stays out, which files stay deleted, and writes nothing' . "\n" . $o1[1]);
$o1 = go("JOURNAL $S --apply", $db, $R);
eq(array($o1[0], $pvWho($db), $pvDead($db), $pvAll($o1)), array(0, '1p 2p 3p 4 5p 6p 7 9 10p 11 12 13', '4,5', array(1, 1, 1)),
   'FS-shut: a thread goes back as private as it was when it was deleted, or is now; one opened again since goes back open; a private reply does not shut an open thread; a private thread\'s file comes back only with a private note' . "\n" . $o1[1]);
$o1 = go("JOURNAL $S --overwrite --apply", $db, $R);
eq(array($o1[0], $pvWho($db), $db->get('SELECT "NOTE_TEXT" FROM "NC_REPORTING"."PENUMBRA_JOURNAL" WHERE "ID" = 7')), array(0, '1p 2p 3p 4 5p 6p 7p 8p 9 10p 11 12 13', 'note 7'), 'FS-shut-overwrite: --overwrite sets the words back, and private again what was, its private reply with it; it opens nothing' . "\n" . $o1[1]);
ok(strpos($o1[1], 'left as they are (made private since)') !== false, 'FS-shut-overwrite-said: ... and says what it left');
$o1 = go("JOURNAL $S --where ID=5 --overwrite --columns IS_PRIVATE --apply", $db, $R); eq(array($o1[0], $pvWho($db)), array(0, '1p 2p 3p 4 5 6p 7p 8p 9 10p 11 12 13'), 'FS-shut-columns: ... unless the column is named');
$db = $pvWorld(); $pvSince($db); $db->plain('DROP TABLE "NC_REPORTING"."PENUMBRA_JOURNAL" CASCADE CONSTRAINTS PURGE'); $o2 = go("JOURNAL $S", $db, $R); $o1 = go("JOURNAL $S --apply", $db, $R);
eq(array($o1[0], $pvWho($db), $pvDead($db), strpos($o2[1], '4 files of these notes are marked deleted') !== false && strpos($o2[1], '1 file of these notes stays marked deleted') !== false), array(0, '1p 2p 3p 4 5p 6p 7p 8p 9 10p 11p 12p 13', '5', true),
   'FS-shut-gone: the notes\' table itself is gone: the history and the marks on the files tell' . "\n" . $o2[1] . $o1[1]);
$db = $pvWorld(); $pvSince($db); foreach (array('AUDIT', 'FILES') as $n) $db->plain("DROP TABLE {$s}\"PENUMBRA_$n\" CASCADE CONSTRAINTS PURGE"); $o1 = go("JOURNAL $S --apply", $db, $R);
eq(array($o1[0], $pvWho($db)), array(0, '1 2 3 4 5p 6p 7 9 10p 11 12 13'), 'FS-shut-untold: with neither the history nor the files, the notes in the table tell' . "\n" . $o1[1]);
$db = $pvWorld(); x5($db, 'DELETE FROM PENUMBRA_JOURNAL WHERE ID = 5'); x5($db, 'UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 1 WHERE ID = 6'); $o1 = go("JOURNAL $S --apply", $db, $R);
eq(array($o1[0], $pvWho($db)), array(0, '1 2 3 4 5p 6p 7p 8p 9 10p 11 12 13'), 'FS-shut-reply: one reply left in the table that is private tells for its thread' . "\n" . $o1[1]);

// 5g3. the bytes alone, and files without a note
$R = $new(); $db = journal(); put($db, $F[1]); put($db, $F[2]); $S = night($db, $R, 9)[1]; $y = bytes(700, 'since');
x5($db, "UPDATE PENUMBRA_FILES SET FILE_NAME = 'Newer.pdf', SHA256 = '" . hash('sha256', $y) . "', FILE_DATA = x'" . bin2hex($y) . "', FILE_SIZE = 700 WHERE ID = 2"); $now = $db->content('PENUMBRA_FILES');
$o1 = go("FILES $S --where ID=2 --overwrite --columns FILE_DATA --apply", $db, $R); $o2 = go("FILES $S --where ID=2 --overwrite --columns FILE_NAME", $db, $R);
eq(array($o1[0], $db->content('PENUMBRA_FILES') === $now, strpos($o1[1], 'CANNOT go back: file 2 - in this set the number belongs to another file (another SHA-256)') !== false, strpos($o1[1], 'not whole in the backup'), $o2[0], strpos($o2[1], 'differ in the columns named') !== false),
   array(1, true, true, false, 0, true), 'FS-other-file: the bytes alone go only into the file they are of: a number can have been given again' . "\n" . $o1[1] . $o2[1]);
$o1 = go("FILES $S --where ID=2 --overwrite --columns FILE_DATA,SHA256,FILE_SIZE --apply", $db, $R); eq(array($o1[0], hash('sha256', (string)f5($db, 'FILE_DATA', 'ID = 2'))), array(0, hash('sha256', $F[2])), 'FS-other-file-named: ... or with its SHA-256 named as well');
$R = $new(); $db = journal(); $pvNone = array('FILE_DATA' => '', 'FILE_SIZE' => '0'); put($db, bytes(20, 'v1'), array('OWNER_KIND' => 'note_version'), false); put($db, bytes(21, 'v2'), array('VERSION_OF' => '1', 'VERSION_NO' => '2')); put($db, bytes(22, 'p')); put($db, bytes(23, 'del'), $dead, false); put($db, '', $pvNone + array('OWNER_KIND' => 'file_settings'), false);
$S = night($db, $R, 9)[1]; $all = $db->content('PENUMBRA_FILES'); x5($db, 'DELETE FROM PENUMBRA_JOURNAL'); x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID IN (1, 2, 3)');
$pvNo = 'in the table belong to no note (files 2, 3): their notes were deleted since the backup, or are not back yet. Put the notes back as well (JOURNAL, from the same set), or take them out of the table';
$o1 = go("FILES $S --apply", $db, $R); $o2 = go("JOURNAL $S --where ATTACH_FILE_ID=2 --apply", $db, $R); $o3 = go("JOURNAL $S --apply", $db, $R);
eq(array($o1[0], $db->content('PENUMBRA_FILES') === $all, strpos($o1[1], "2 files $pvNo") !== false, strpos($o2[1], '1 file in the table belongs to no note (file 3): its note was deleted since the backup, or is not back yet.') !== false, strpos($o3[1], 'no note (')), array(0, true, true, true, false),
   'FS-no-note: files put back without their notes are named, also when no note has a file at all; not an earlier version, a deleted file, the settings, nor one whose note is there' . "\n" . $o1[1] . $o2[1] . $o3[1]);

// 5g4. what must not open a private thread: the words kept with a deleted file, a note that lets somebody in, an old set
$s = '"NC_REPORTING".'; $lwSaid = function ($o, array $w) { return array_map(function ($x) use ($o) { return substr_count($o[1], $x); }, $w); };
$lwWorld = function ($old = false) use ($s, $T0) {   // $old: a table from before private notes
    $db = journal(); $db->plain("DROP TABLE {$s}\"PENUMBRA_JOURNAL\" CASCADE CONSTRAINTS PURGE");
    $id = '"ID" NUMBER GENERATED BY DEFAULT ON NULL AS IDENTITY MINVALUE 1 MAXVALUE 9999999999999999999999999999 INCREMENT BY 1 START WITH 1 CACHE 20 NOORDER  NOCYCLE  NOKEEP  NOSCALE  NOT NULL ENABLE';
    foreach (array('JOURNAL' => array_merge(array($id, '"REPORT_ID" NUMBER', '"NOTE_TEXT" CLOB', '"PARENT_ID" NUMBER', '"CREATED_BY" VARCHAR2(100)', '"MENTIONS" VARCHAR2(4000)', '"ATTACH_FILE_ID" NUMBER', '"ATTACH_SHA256" VARCHAR2(64)'), $old ? array() : array('"IS_PRIVATE" NUMBER(1) DEFAULT 0')),
                   'AUDIT' => array($id, '"REPORT_ID" NUMBER', '"ACTION" VARCHAR2(40)', '"TIMESTAMP" TIMESTAMP (6)', '"AFTER" CLOB')) as $n => $l) {
        $db->plain("CREATE TABLE {$s}\"PENUMBRA_$n\" \n   (\t" . implode(", \n\t", $l) . ", \n\t CONSTRAINT \"PK_PENUMBRA_$n\" PRIMARY KEY (\"ID\")\n  USING INDEX  ENABLE\n   ) "); $db->plain("GRANT SELECT ON {$s}\"PENUMBRA_$n\" TO \"ORIED_RO\"");
    }
    // note => [the note it answers, who wrote it, whom it names, private]
    foreach (array(1 => array(null, 'kim', null, 0), array('1', 'lee', null, 0), array('1', 'kim', 'ann, Lee ', 0), array('1', 'kim', null, 0), array(null, 'zed', null, 0), array('5', 'lee', null, 0), array(null, 'pat', null, 0), array('7', 'lee', null, 0), array(null, 'kim', null, 1), array('9', 'kim', null, 1)) as $i => $x)
        $db->row('PENUMBRA_JOURNAL', array('ID' => (string)$i, 'REPORT_ID' => '100', 'NOTE_TEXT' => "note $i", 'PARENT_ID' => $x[0], 'CREATED_BY' => $x[1], 'MENTIONS' => $x[2]) + ($old ? array() : array('IS_PRIVATE' => (string)$x[3])));
    // files that were deleted before the backup, each with the copy of its note: of thread 1 (its reply, and one known by the thread alone), of 30 and 70, which are not there, of 5; one that does not read, one with a mark already
    foreach (array(1 => '{"ID":"20","PARENT_ID":"1","NOTE_TEXT":"about the review","deleted_as":"note"}', '{"ID":30,"PARENT_ID":null,"NOTE_TEXT":"a thread that is gone","deleted_as":"thread"}', '{"ID":40,"PARENT_ID":5,"NOTE_TEXT":"for all"}', '{"ID":4', '{"private":1,"ID":50,"deleted_as":"note"}',
                   '{"ID":60,"PARENT_ID":61,"NOTE_TEXT":"by its thread","thread_root":1,"deleted_as":"reply"}', '{"ID":70,"NOTE_TEXT":"opened again"}') as $i => $c) put($db, bytes(100 + $i, "lw$i"), array('DELETED_AT' => $T0, 'DELETED_BY' => 'kim', 'NOTE_COPY' => $c), false);
    return $db;
};
$lwPast = function ($db, array $rows) { foreach ($rows as $i => $x) $db->row('PENUMBRA_AUDIT', array('ID' => (string)(20 + $i), 'REPORT_ID' => '100', 'ACTION' => 'JOURNAL_PRIVACY', 'TIMESTAMP' => sprintf('2026-12-20 %02d:00:00.000000', 1 + $i), 'AFTER' => json_encode(array('id' => $x[0], 'private' => $x[1], 'thread_notes' => 2)))); $db->commit(); };
$lwNotes = function ($db) { $r = array(); foreach ($db->rows('SELECT "ID", "IS_PRIVATE" FROM "NC_REPORTING"."PENUMBRA_JOURNAL" ORDER BY "ID"') as $x) $r[] = $x[0] . ($x[1] === '1' ? 'p' : ''); return implode(' ', $r); };
$lwCopies = function ($db) { $r = array(); foreach ($db->rows('SELECT "ID", "NOTE_COPY" FROM "NC_REPORTING"."PENUMBRA_FILES" ORDER BY "ID"') as $x) $r[$x[0]] = $x[1]; return $r; };
$R = $new(); $db = $lwWorld(); $S = night($db, $R, 9)[1]; $was = $lwCopies($db);
$lwShut = 'UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 1 WHERE 1 IN (ID, PARENT_ID)'; $lwMark = function ($id, $as) { return '{"private":1,"ID":' . $id . ',"deleted_as":"' . $as . '"}'; };
$want = array(1 => $lwMark(20, 'note'), 2 => $lwMark(30, 'thread'), 6 => $lwMark(60, 'reply')) + $was; ksort($want); $goes = 'Note: 3 deleted files go back without the words of their notes: of a thread made private since';
// thread 1 is private now, 30 was last, 70 was for a while, 5 was last and is there, open; the files' rows are lost
$since = function ($db) use ($lwShut, $lwPast) { x5($db, $lwShut); $lwPast($db, array(array(1, 1), array(30, 0), array(70, 1), array(30, 1), array(70, 0), array(5, 1))); };
$since($db); x5($db, 'DELETE FROM PENUMBRA_FILES'); $o1 = go("FILES $S", $db, $R); $o2 = go("FILES $S --apply", $db, $R);
eq(array($o1[0], $lwSaid($o1, array($goes, 'Nothing was written')), $o2[0], $lwSaid($o2, array($goes, '7 rows put back')), $lwCopies($db)), array(0, array(1, 1), 0, array(1, 1), $want),
   'FS-veil: a deleted file of a thread that is private now, or was last, goes back with the mark in place of its note\'s words; of an open one, and one opened again, with them' . "\n" . $o2[1]);
$db = $lwWorld(); $since($db); $db->plain('DROP TABLE "NC_REPORTING"."PENUMBRA_FILES" CASCADE CONSTRAINTS PURGE'); $o1 = go("FILES $S", $db, $R); $o2 = go("FILES $S --apply", $db, $R);
eq(array($lwSaid($o1, array($goes)), $o2[0], $lwSaid($o2, array($goes, 'deleted files go back without the words')), $lwCopies($db)), array(array(1), 0, array(1, 1), $want), 'FS-veil-gone: the files\' table itself is gone: the same, and it is said once' . "\n" . $o1[1] . $o2[1]);
// they are in the table with the mark, 7 too, though its thread was opened again; 1 has another name, 3 another copy; 6 is alive again
$set = function ($db) use ($lwMark) {
    foreach (array(1 => array(20, 'note'), 2 => array(30, 'thread'), 7 => array(70, 'note')) as $i => $x) x5($db, "UPDATE PENUMBRA_FILES SET NOTE_COPY = '" . $lwMark($x[0], $x[1]) . "' WHERE ID = $i");
    x5($db, "UPDATE PENUMBRA_FILES SET FILE_NAME = 'n' WHERE ID = 1"); x5($db, "UPDATE PENUMBRA_FILES SET NOTE_COPY = '{}' WHERE ID = 3"); x5($db, 'UPDATE PENUMBRA_FILES SET DELETED_AT = NULL, DELETED_BY = NULL, NOTE_COPY = NULL WHERE ID = 6');
};
$db = $lwWorld(); $since($db); $set($db); $o1 = go("FILES $S --overwrite --apply", $db, $R); $stay = 'Note: 3 deleted files stay without the words of their notes: of a thread made private since'; $kept = array(7 => $lwMark(70, 'note')) + $want; ksort($kept);
eq(array($o1[0], $lwCopies($db), f5($db, "GROUP_CONCAT(FILE_NAME || COALESCE(DELETED_AT, '-'))", 'ID IN (1, 6)'), $lwSaid($o1, array($stay, 'Note: 1 deleted file goes back without the words of its note', 'FILE_NAME 1'))), array(0, $kept, "File.pdf$T0,File.pdf$T0", array(1, 1, 1)),
   'FS-veil-overwrite: --overwrite sets the rest of the row back, and puts no words where the mark is, nor any of a private thread; of an open one it does' . "\n" . $o1[1]);
$o2 = go("FILES $S --overwrite --apply", $db, $R); ok($o2[0] === 0 && strpos($o2[1], '0 rows put back, 0 rows set') !== false && strpos($o2[1], 'Note: 4 deleted files stay without the words of their notes') !== false, 'FS-veil-again: a second run does nothing, and says what it left' . "\n" . $o2[1]);
$o1 = go("FILES $S --where ID=1 --overwrite --columns NOTE_COPY --apply", $db, $R); eq(array($o1[0], $lwCopies($db)[1]), array(0, $was[1]), 'FS-veil-columns: ... unless the column is named');
// 8 was on a note in the set, and is marked deleted, private, since: with its life the mark goes
$db = $lwWorld(); put($db, bytes(108, 'lw8'), array(), false); $R3 = $new(); $S3 = night($db, $R3, 9)[1]; x5($db, "UPDATE PENUMBRA_FILES SET DELETED_AT = '$T0', NOTE_COPY = '" . $lwMark(80, 'note') . "' WHERE ID = 8"); $o1 = go("FILES $S3 --overwrite --apply", $db, $R3);
eq(array($o1[0], f5($db, "COALESCE(DELETED_AT, '-') || COALESCE(NOTE_COPY, '-')", 'ID = 8')), array(0, '--'), 'FS-veil-alive: a file that was on a note in the backup is so again, without a mark' . "\n" . $o1[1]);

// notes: 1, 2 and 4 are in no danger; 2 (lee wrote it) and 3 (names ann and lee) would let somebody into thread 1, where only kim is now; lee is named in 7 by now, so 8 may go back; 5 is open
$gone = function ($db, $ids) { x5($db, "DELETE FROM PENUMBRA_JOURNAL WHERE ID IN ($ids)"); };
$out = array('left out: row 2 - its thread was made private since, and it would let somebody in who is not in it (--let-in puts it back all the same)', 'left out: row 3 - its thread was made private since', 'Note: 2 notes go back private');
$db = $lwWorld(); $gone($db, '2, 3, 4, 6, 8'); x5($db, $lwShut); x5($db, "UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 1, MENTIONS = 'x, LEE' WHERE ID = 7");
$o1 = go("JOURNAL $S", $db, $R); $o2 = go("JOURNAL $S --apply", $db, $R);
eq(array($lwSaid($o1, $out), $o2[0], $lwNotes($db), $lwSaid($o2, $out)), array(array(1, 1, 1), 0, '1p 4p 5 6 7p 8p 9p 10p', array(1, 1, 1)), 'FS-let-in: a note that would let its writer, or somebody it names, into a private thread is left out and named; the others go back' . "\n" . $o2[1]);
$o1 = go("--report jj $S --let-in --apply", $db, $R); eq(array($o1[0], $lwNotes($db), $lwSaid($o1, array('Note: 2 notes go back into a private thread and let somebody in who is not in it now', 'left out'))), array(0, '1p 2p 3p 4p 5 6 7p 8p 9p 10p', array(1, 0)), 'FS-let-in-asked: --let-in puts them back, and says it' . "\n" . $o1[1]);
$db = $lwWorld(); $gone($db, '1, 2, 3, 4'); $lwPast($db, array(array(1, 1))); $o1 = go("JOURNAL $S --apply", $db, $R); eq(array($o1[0], $lwNotes($db), $lwSaid($o1, array('left out'))), array(0, '1p 2p 3p 4p 5 6 7 8 9p 10p', array(0)), 'FS-let-in-whole: a private thread that was deleted whole comes back whole' . "\n" . $o1[1]);
$db = $lwWorld(); $gone($db, '1, 2, 3'); x5($db, $lwShut); $o1 = go("JOURNAL $S --where ID=2 --apply", $db, $R); $o2 = go("JOURNAL $S --where ID=3 --apply", $db, $R); $o3 = go("JOURNAL $S --where ID=1 --apply", $db, $R);
eq(array($o1[0], $o2[0], $o3[0], $lwNotes($db)), array(0, 0, 0, '1p 2p 3p 4p 5 6 7 8 9p 10p'), 'FS-let-in-by-note: ... also note by note, its replies first' . "\n" . $o1[1] . $o2[1] . $o3[1]);
$other = function ($db) use ($lwShut) { x5($db, $lwShut); x5($db, "UPDATE PENUMBRA_JOURNAL SET MENTIONS = NULL, NOTE_TEXT = 'other' WHERE ID = 3"); }; $n3 = 'SELECT "NOTE_TEXT" || \'|\' || COALESCE("MENTIONS", \'-\') FROM "NC_REPORTING"."PENUMBRA_JOURNAL" WHERE "ID" = 3';
$db = $lwWorld(); $other($db); $o1 = go("JOURNAL $S --overwrite --apply", $db, $R); $n1 = $db->get($n3); $o2 = go("JOURNAL $S --overwrite --let-in --apply", $db, $R); $n2 = $db->get($n3); $other($db); $o3 = go("JOURNAL $S --where ID=3 --overwrite --columns MENTIONS --apply", $db, $R);
eq(array($o1[0], $n1, $lwSaid($o1, array('Note: 1 note keeps the names it has: those in the backup would let somebody into a private thread', 'Note: 1 note stays private: open to everyone in the backup, made private since')), $n2, $db->get($n3)), array(0, 'note 3|-', array(1, 0), 'note 3|ann, Lee ', 'other|ann, Lee '),
   'FS-names: --overwrite sets the words back and not the names that would let somebody in; --let-in does, and the column named' . "\n" . $o1[1]);
// private in the backup already: 11, by lee, in 9, where only kim is now, and 9 named pat; lost, or set back
$db = $lwWorld(); $db->row('PENUMBRA_JOURNAL', array('ID' => '11', 'REPORT_ID' => '100', 'NOTE_TEXT' => 'note 11', 'PARENT_ID' => '9', 'CREATED_BY' => 'lee', 'IS_PRIVATE' => '1')); x5($db, "UPDATE PENUMBRA_JOURNAL SET MENTIONS = 'pat' WHERE ID = 9"); $R3 = $new(); $S3 = night($db, $R3, 9)[1];
$gone($db, '10, 11'); x5($db, "UPDATE PENUMBRA_JOURNAL SET MENTIONS = NULL, NOTE_TEXT = 'other' WHERE ID = 9"); $o1 = go("JOURNAL $S3 --apply", $db, $R3); $n1 = $lwNotes($db); $o2 = go("JOURNAL $S3 --overwrite --apply", $db, $R3);
eq(array($o1[0], $n1, $lwSaid($o1, array('left out', 'Note: 1 note goes back into a private thread and lets somebody in who is not in it now')), $o2[0], $db->get(str_replace('= 3', '= 9', $n3))), array(0, '1 2 3 4 5 6 7 8 9p 10p 11p', array(0, 1), 0, 'note 9|-'),
   'FS-let-in-private: one that was private in the backup goes back, and it is said that it lets somebody in; --overwrite sets no name back' . "\n" . $o1[1] . $o2[1]);
// 2 became a note of its own when its thread was deleted, was made private, and deleted: alone, with its thread, and still there
$lwUnder = function ($db) { return $db->get('SELECT GROUP_CONCAT("ID" || \'<\' || "PARENT_ID") FROM "NC_REPORTING"."PENUMBRA_JOURNAL" WHERE "PARENT_ID" = 1'); }; $lwLast = array(array(2, 1));
$db = $lwWorld(); $gone($db, '1, 2, 3, 4'); $lwPast($db, $lwLast); $o1 = go("JOURNAL $S --apply", $db, $R); $n1 = $lwNotes($db) . ' ' . $lwUnder($db); $db = $lwWorld(); $gone($db, '2'); $lwPast($db, $lwLast); $o2 = go("JOURNAL $S --apply", $db, $R); $n2 = $lwNotes($db) . ' ' . $lwUnder($db);
$db = $lwWorld(); $gone($db, '1, 2, 3, 4'); $lwPast($db, $lwLast); $o3 = go("JOURNAL $S --where ID=2 --apply", $db, $R);
eq(array($o1[0], $n1, $o2[0], $n2, $o3[0], $lwNotes($db), $lwSaid($o1, array('left out', 'Note: 1 note goes back private'))), array(0, '1 2p 3 4 5 6 7 8 9p 10p 3<1,4<1', 0, '1 2p 3 4 5 6 7 8 9p 10p 3<1,4<1', 0, '2p 5 6 7 8 9p 10p', array(0, 1)),
   'FS-own: a reply that was a private note of its own last goes back as that, not under its old thread' . "\n" . $o1[1] . $o2[1] . $o3[1]);
$db = $lwWorld(); $db->plain('DROP TABLE "NC_REPORTING"."PENUMBRA_JOURNAL" CASCADE CONSTRAINTS PURGE'); $lwPast($db, $lwLast); $o2 = go("JOURNAL $S", $db, $R); $o1 = go("JOURNAL $S --apply", $db, $R); eq(array($o1[0], $lwNotes($db) . ' ' . $lwUnder($db), $lwSaid($o1, array('1 note goes back private')), $lwSaid($o2, array('1 note goes back private'))), array(0, '1 2p 3 4 5 6 7 8 9p 10p 3<1,4<1', array(1), array(1)), 'FS-own-gone: the same when the table itself is gone' . "\n" . $o2[1] . $o1[1]);
$db = $lwWorld(); x5($db, "UPDATE PENUMBRA_JOURNAL SET PARENT_ID = NULL, IS_PRIVATE = 1, NOTE_TEXT = 'other' WHERE ID = 2"); x5($db, "UPDATE PENUMBRA_JOURNAL SET PARENT_ID = NULL, IS_PRIVATE = 0, NOTE_TEXT = 'other' WHERE ID IN (3, 10)"); $o1 = go("JOURNAL $S --overwrite --apply", $db, $R); $n1 = $lwNotes($db) . ' ' . $lwUnder($db);
$o2 = go("JOURNAL $S --where ID=2 --overwrite --columns PARENT_ID --apply", $db, $R);
eq(array($o1[0], $n1, (int)$db->get('SELECT COUNT(*) FROM "NC_REPORTING"."PENUMBRA_JOURNAL" WHERE "PARENT_ID" = 9 OR "NOTE_TEXT" = \'other\''), $lwSaid($o1, array('Note: 2 notes stay where they are: the backup has them under another note, and one of the two threads is private')), $lwUnder($db)), array(0, '1 2p 3 4 5 6 7 8 9p 10p 3<1,4<1', 0, array(1), '2<1,3<1,4<1'),
   'FS-own-overwrite: --overwrite puts a note under its old thread only when both are open to everyone; ... unless the column is named' . "\n" . $o1[1]);
// a set from before private notes; 6 was a private note of its own last
$R2 = $new(); $S2 = night($lwWorld(true), $R2, 9)[1]; $db = $lwWorld(); $gone($db, '4, 5, 6, 7, 8'); x5($db, $lwShut); $lwPast($db, array(array(7, 1), array(6, 1))); $o1 = go("JOURNAL $S2 --apply", $db, $R2);
eq(array($o1[0], $lwNotes($db), $lwSaid($o1, array(' - its thread was made private since, and this set is from before there were private notes'))), array(0, '1p 2p 3p 5 9p 10p', array(4)), 'FS-old-set: it cannot say private, so what is private now, or was last, stays out' . "\n" . $o1[1]);
// a thread that is private in the set, opened since, one of its notes deleted: shut and whole in one run; and the way back
$db = $lwWorld(); $gone($db, '10'); x5($db, "UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 0 WHERE ID = 9"); $o1 = go("JOURNAL $S --overwrite --apply", $db, $R); $n1 = $lwNotes($db); $o2 = go("JOURNAL $S --overwrite --apply", $db, $R); $u = preg_match('/php db_restore\.php JOURNAL (undo_\S+) --overwrite --columns IS_PRIVATE --apply/', $o1[1], $m) ? $m[1] : 'none';
eq(array($o1[0], $n1, $lwSaid($o1, array('left out', '1 row put back, 1 row set')), $lwSaid($o2, array('0 rows put back, 0 rows set', 'What was set is kept'))), array(0, '1 2 3 4 5 6 7 8 9p 10p', array(0, 1), array(1, 0)), 'FS-shut-again: --overwrite shuts it and puts the missing note back with it, so a second run has nothing to do' . "\n" . $o1[1] . $o2[1]);
$o1 = go("JOURNAL $u --overwrite --apply", $db, $R); $n1 = $lwNotes($db); $o2 = go("JOURNAL $u --overwrite --columns IS_PRIVATE --apply", $db, $R);
eq(array($o1[0], $n1, $o2[0], $lwNotes($db)), array(0, '1 2 3 4 5 6 7 8 9p 10p', 0, '1 2 3 4 5 6 7 8 9 10p'), 'FS-way-back: the way back leaves a private thread private, and the second command it names opens it' . "\n" . $o1[1] . $o2[1]);
$db = $lwWorld(); x5($db, "UPDATE PENUMBRA_JOURNAL SET NOTE_TEXT = 'other' WHERE ID = 5"); $o1 = go("JOURNAL $S --overwrite --apply", $db, $R); eq($lwSaid($o1, array('What was set is kept as it was before', 'stays as private as it is')), array(1, 0), 'FS-way-back-plain: ... said only when a run set that');

// 5h. rows that are no file, the words, the expiry mails
$R = $new(); $db = journal(); $none = array('FILE_DATA' => null, 'FILE_SIZE' => '0', 'SHA256' => hash('sha256', ''), 'VERSION_NO' => null);
$held = array('HOLD_AT' => $T0, 'HOLD_BY' => 'adm', 'HOLD_REASON' => 'case 12'); $off = 'SET HOLD_AT = NULL, HOLD_BY = NULL, HOLD_REASON = NULL';
put($db, $F[1], $held); put($db, '', $none + $held + array('OWNER_KIND' => 'report_hold'), false); put($db, '', $none + array('OWNER_KIND' => 'file_notices', 'KEYWORDS' => '{"a":1}'), false); put($db, '', $none + array('OWNER_KIND' => 'file_settings', 'KEYWORDS' => '{"s":1}'), false);
$n = night($db, $R, 9); eq($n[3], array(), 'FS-nofile: a hold, the settings and the expiry record have no bytes and are not damaged files');
x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID IN (2, 3, 4)'); x5($db, "UPDATE PENUMBRA_FILES $off"); put($db, '', $none + array('OWNER_KIND' => 'file_settings', 'KEYWORDS' => '{"s":2}'), false);
$o1 = go('--report jj --apply', $db, $R); eq(array($o1[0], f5($db, 'GROUP_CONCAT(ID)'), strpos($o1[1], 'left out: file 2 - the hold on the files of report number 100') !== false, strpos($o1[1], 'left out: file 4 - the file settings of report number 100: it has one in the table') !== false), array(0, '1,3,5', true, true), 'FS-hold: a hold that was released since stays released, a second row of settings stays out: both named' . ($o1[0] ? "\n" . $o1[1] : ''));
foreach (array('REPORTS', 'JOURNAL', 'FILES') as $t) x5($db, "DELETE FROM PENUMBRA_$t WHERE " . ($t === 'REPORTS' ? 'ID' : 'REPORT_ID') . ' = 100'); put($db, bytes(100, 'zz'), array('REPORT_ID' => '200'));
$o1 = go('--report jj --apply', $db, $R); eq(array($o1[0], f5($db, 'GROUP_CONCAT(ID)', "REPORT_ID = 100 AND HOLD_REASON = 'case 12'"), strpos($o1[1], 'not known')), array(0, '1,2', false), 'FS-hold-back: with the whole report the hold comes back, on its file too' . ($o1[0] ? "\n" . $o1[1] : ''));
x5($db, "UPDATE PENUMBRA_FILES SET TEXT_STATE = 'ok', TEXT_BODY = 'w', TEXT_AT = '$T0', KEYWORDS = CASE WHEN OWNER_KIND = 'file_notices' THEN '{\"a\":2}' ELSE KEYWORDS END WHERE REPORT_ID = 100"); $now = $db->content('PENUMBRA_FILES');
$o1 = go('FILES --where REPORT_ID=100 --overwrite --apply', $db, $R); eq(array($o1[0], $db->content('PENUMBRA_FILES') === $now), array(0, true), 'FS-upkeep: the words of a file and which expiry mails went out are the app\'s own: --overwrite leaves them, so no mail goes twice' . ($o1[0] ? "\n" . $o1[1] : ''));
x5($db, "UPDATE PENUMBRA_FILES SET FILE_DATA = X'00', KEYWORDS = 'mine' WHERE ID = 1"); $o1 = go('FILES --where ID=1 --overwrite --apply', $db, $R);
eq(array($o1[0], hash('sha256', (string)f5($db, 'FILE_DATA', 'ID = 1')), f5($db, "COALESCE(TEXT_STATE, '-') || COALESCE(TEXT_BODY, '-') || COALESCE(KEYWORDS, '-')", 'ID = 1')), array(0, hash('sha256', $F[1]), '---'), 'FS-upkeep-bytes: other bytes set back: their words are read again; the keywords of a file are its own and go back' . ($o1[0] ? "\n" . $o1[1] : ''));
// the hold on a whole report stands on each of its files as well: 1 a file, 2 an earlier version, 3 one held before, for itself, 4 the hold; 5 of another report
$hw = function () use ($F, $held, $none, $T0) {
    $db = journal(); put($db, $F[1], $held); put($db, bytes(300, 'old'), $held + array('OWNER_KIND' => 'note_version', 'VERSION_OF' => '1'), false); put($db, $F[3], array('HOLD_AT' => '2026-12-19 09:00:00.000000', 'HOLD_BY' => 'adm', 'HOLD_REASON' => 'own'));
    put($db, '', $none + $held + array('OWNER_KIND' => 'report_hold'), false); put($db, bytes(300, 'z'), array('REPORT_ID' => '200')); return $db;
};
$free = "$off WHERE HOLD_REASON = 'case 12'"; $marks = function ($db) { $o = array(); foreach ($db->rows('SELECT "ID", "HOLD_REASON" FROM "NC_REPORTING"."PENUMBRA_FILES" ORDER BY "ID"') as $r) $o[] = $r[0] . ($r[1] === null ? '-' : $r[1]); return implode(',', $o); };
$R = $new(); $db = $hw(); $S = night($db, $R, 9)[1]; x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID = 4'); x5($db, "UPDATE PENUMBRA_FILES $free"); $now = $db->content('PENUMBRA_FILES');
x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID IN (2, 3)'); $o1 = go('--report jj --apply', $db, $R);
eq(array($o1[0], $marks($db), $db->content('PENUMBRA_FILES') === $now, strpos($o1[1], 'Note: 1 file goes back without the hold of the whole report (report number 100): it was released since the backup') !== false), array(0, '1-,2-,3own,5-', true, true), 'FS-hold-mark: released since: a file that goes back does not bring it along, one held for itself keeps its hold, and the run says so' . ($o1[0] ? "\n" . $o1[1] : ''));
x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID = 2'); $o1 = go('FILES --where ID=2 --apply', $db, $R); eq(array($o1[0], $db->content('PENUMBRA_FILES') === $now), array(0, true), 'FS-hold-one: the same for one file asked for alone' . ($o1[0] ? "\n" . $o1[1] : ''));
x5($db, "UPDATE PENUMBRA_FILES SET FILE_NAME = 'x' WHERE ID = 1"); $o1 = go('--report jj --overwrite --apply', $db, $R); eq(array($o1[0], $db->content('PENUMBRA_FILES') === $now), array(0, true), 'FS-hold-over: --overwrite sets the name back, and not the hold' . ($o1[0] ? "\n" . $o1[1] : ''));
$o1 = go('FILES --where ID=1 --overwrite --columns HOLD_AT,HOLD_BY,HOLD_REASON', $db, $R); ok(preg_match('/differ in the columns named +1 +SET BACK \(HOLD_AT 1, HOLD_BY 1, HOLD_REASON 1\)/', $o1[1]), 'FS-hold-named: asked for by name it can be');
// on hold again, for another reason; and the other report put on hold since
foreach (array(6 => 100, 7 => 200) as $i => $r) { put($db, '', array('ID' => (string)$i, 'REPORT_ID' => (string)$r, 'HOLD_AT' => '2026-12-21 08:00:00.000000', 'HOLD_BY' => 'adm', 'HOLD_REASON' => 'new') + $none + array('OWNER_KIND' => 'report_hold'), false); }
x5($db, "UPDATE PENUMBRA_FILES SET HOLD_AT = '2026-12-21 08:00:00.000000', HOLD_BY = 'adm', HOLD_REASON = 'new' WHERE HOLD_AT IS NULL"); $now = $db->content('PENUMBRA_FILES'); x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID IN (2, 5)');
$o1 = go('FILES --overwrite --apply', $db, $R); eq(array($o1[0], $marks($db), $db->content('PENUMBRA_FILES') === $now, strpos($o1[1], '2 files go back with the hold the whole report is on now (report numbers 100, 200)') !== false), array(0, '1new,2new,3own,5new,6new,7new', true, true), 'FS-hold-now: a file that goes back into a report on hold is held by that hold, and --overwrite takes no file off it' . ($o1[0] ? "\n" . $o1[1] : ''));
// the rows are lost, and with them the hold; one file held for itself is there still, and number 1 belongs to a new file
$db = $hw(); x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID <> 3'); put($db, bytes(70, 'late'), array('ID' => '1')); $o1 = go('FILES --apply', $db, $R);
eq(array($o1[0], $marks($db), strpos($o1[1], 'the hold on the files of report number 100 goes back as the backup has it. Was it released since? None of the files it held is in the table, so that is not known.') !== false, strpos($o1[1], '1 file of report number 100, added since the backup, is not on the hold that goes back') !== false, strpos($o1[1], 'left out')), array(0, '1-,2case 12,3own,4case 12,5-', true, true, false),
   'FS-hold-lost: a hold whose rows were lost goes back, though a file came in meanwhile; that it may have been released is said, and so is the new file that is not on it' . ($o1[0] ? "\n" . $o1[1] : ''));
$db = $hw(); $now = $db->content('PENUMBRA_FILES'); x5($db, 'DELETE FROM PENUMBRA_FILES WHERE ID IN (1, 4)'); $o1 = go('FILES --apply', $db, $R); eq(array($o1[0], $db->content('PENUMBRA_FILES') === $now, strpos($o1[1], 'not known')), array(0, true, false), 'FS-hold-half: a file has it still: it was not released, and goes back' . ($o1[0] ? "\n" . $o1[1] : ''));

// 5i. the numbers of new files; the room of a rehearsal; a copy of a set
$R = $new(); $db = journal(); foreach ($F as $b) put($db, $b); $n = night($db, $R, 9); put($db, bytes(60, 'late'), array('ID' => '9')); $db->plain('DROP TABLE "NC_REPORTING"."PENUMBRA_FILES" CASCADE CONSTRAINTS PURGE');
$o1 = go('FILES --apply', $db, $R); $id = $db->add('PENUMBRA_FILES', array('REPORT_ID' => '100')); $db->commit();
eq(array($o1[0], $id, strpos($o1[1], 'new rows are numbered from after 9, the highest a note points at') !== false, strpos($o1[1], '1 note in the whole journal points at a file that is not in the table (note 4)') !== false), array(0, '10', true, true), 'FS-numbers: a new file never gets the number an old note still points at, and such notes are named' . ($o1[0] ? "\n" . $o1[1] : ''));
$db->t['PENUMBRA_FILES']['id']['last'] = 3; x5($db, 'DELETE FROM PENUMBRA_JOURNAL WHERE ID = 4'); $o1 = go('--report jj --apply', $db, $R); eq(array($o1[0], strpos($o1[1], 'new rows are numbered from after 10') !== false, $db->t['PENUMBRA_FILES']['id']['last']), array(0, true, 11), 'FS-numbers-own: above the table\'s own as well, whichever is higher');
$set = array('name' => $n[1], 'dir' => "$R/{$n[1]}", 'manifest' => $n[4]); $r1 = db_restore_room($db, $set, array('PENUMBRA_FILES')); unset($set['manifest']['tables']['PENUMBRA_FILES']['parts'][0]['blob_bytes']); $r2 = db_restore_room($db, $set, array('PENUMBRA_FILES'));
eq(array($n[4]['tables']['PENUMBRA_FILES']['parts'][0]['blob_bytes'], $r1[0] > 120006, $r1[0] < 200000, $r2), array(120006, true, true, $r1), 'FS-room: the rehearsal counts the stored files at their size, and in a set from before that too');
$cp = $new(); mkdir("$cp/{$n[1]}"); foreach (glob("$R/{$n[1]}/*") as $x) copy($x, "$cp/{$n[1]}/" . basename($x)); $v1 = db_backup_verify_set("$cp/{$n[1]}");
foreach ($F as $b) { mkdir(dirname(at5($cp, $b)), 0700, true); copy(at5($R, $b), at5($cp, $b)); } eq(array(count($v1), db_backup_verify_set("$cp/{$n[1]}")), array(3, array()), 'FS-copy: a copy of a set is whole with the folder files beside it, and says what is missing without');

echo "\nPASS: $PASS   FAIL: $FAIL\n" . ($FAIL ? "RESULT: RED\n" : "RESULT: GREEN\n");
