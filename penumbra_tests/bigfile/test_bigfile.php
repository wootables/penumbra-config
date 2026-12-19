<?php
/**
 * bigfile - pins the nightly backup's file store (2026-12-18, bigfile):
 *   db_backup_lib.php   the reference a part holds, which stored files a sweep may remove (section 1)
 *   db_backup_job.php   over dbrestore's Oracle stand-in (real tables in SQLite), with the real backup job: a BLOB of
 *                       16 KB or more kept ONCE in <dir>\files under its SHA-256 and named by every set; read back and
 *                       written again when damaged on disk; db_backup_verify_set finds one missing or damaged; a sweep
 *                       removes only files no set names, two days old, and none when a set has no manifest (section 2)
 *   db_restore_job.php  rows put back with their stored files byte for byte; a set whose stored file is gone refused (section 3)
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
ok(strpos($err, "stored file $hA that set $S3 names for PENUMBRA_JOURNAL is missing or damaged: use another set") !== false, 'a restore from it is refused before anything is read');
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
mkdir("$ROOT/2026-01-01_0101");   // a set without a manifest
list($n, $bytes, $kept) = db_backup_blob_sweep($ROOT, time());
ok($n === 0 && is_file($pA), 'with a set whose manifest cannot be read, nothing is removed');
rmdir("$ROOT/2026-01-01_0101");
$fresh = "$ROOT/" . db_backup_blob_rel(hash('sha256', 'fresh')); @mkdir(dirname($fresh), 0700, true); file_put_contents($fresh, 'fresh');
$tmpOld = $pB . '.99.tmp'; file_put_contents($tmpOld, 'x'); touch($tmpOld, time() - 3 * 86400);
list($n, $bytes, $kept) = db_backup_blob_sweep($ROOT, time());
eq(array($n, $bytes, is_file($pA), is_file($pB), is_file("$ROOT/" . db_backup_blob_rel($hD)), is_file($fresh), is_file($tmpOld)), array(1, strlen($A), false, true, true, true, false),
   'the old file no set names is removed; named ones and one written today stay; a dead run\'s .tmp goes');
eq(db_backup_verify_set("$ROOT/$S4"), array(), 'the set that is left still verifies');

echo "\nPASS: $PASS   FAIL: $FAIL\n" . ($FAIL ? "RESULT: RED\n" : "RESULT: GREEN\n");
