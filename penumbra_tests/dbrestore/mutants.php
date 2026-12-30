<?php
/**
 * dbrestore mutants: each reverts ONE decision; the suite must go RED, with the exact fail count named (a mutant that
 * stays GREEN = the suite stopped pinning it). -1 = the suite breaks off.
 *   php -n mutants.php <app folder> <this folder> <php.exe> [only the ones whose name holds this]
 */
$app = rtrim($argv[1], '/\\'); $here = rtrim($argv[2], '/\\'); $php = $argv[3]; $only = isset($argv[4]) ? $argv[4] : '';
$L = 'db_restore_lib.php'; $J = 'db_restore_job.php';
$mutants = array(
    array('writes without --apply', $J, "if (!\$o['apply']) { \$x['coming'][\$table] = \$p['insert']; return \$p; }", '', 10),
    array('a look asks for the account that writes', $J, "db_backup_connect(\$writes, 'DbRestoreOci')", "db_backup_connect(true, 'DbRestoreOci')", 1),
    array('rows that differ are set back without --overwrite', $J, "if (!\$o['overwrite']) \$D = array();", '', 4),
    array('what the app updates by itself is a change', $L, "return isset(\$m[\$table]) ? \$m[\$table] : array();", 'return array();', 7),
    array('--columns sets the other columns too', $L, "if (\$only ? !in_array(\$names[\$i], \$only, true) : in_array(\$names[\$i], \$upkeep, true)) continue;", "if (!\$only && in_array(\$names[\$i], \$upkeep, true)) continue;", 1),
    array('read back, but not compared', $J, "if (\$expect[\$k] !== \$fp) throw", "if (false) throw", 3),
    array('a failure is not rolled back', $J, "catch (Throwable \$e) { \$db->end(); call_user_func(\$x['undo'], false, array()); throw \$e; }", "catch (Throwable \$e) { \$db->commit(); call_user_func(\$x['undo'], false, array()); throw \$e; }", 5),
    array('committed batch by batch', $J, "\$a, count(\$g['rows'])); \$done['inserted'] += count(\$g['rows']); return; }", "\$a, count(\$g['rows'])); \$done['inserted'] += count(\$g['rows']); \$db->commit(); return; }", 4),
    array('rows with a long text go in one by one', $L, "if (\$f === 'l' && (\$cols[\$i]['type'] !== 'CLOB' || strlen(\$vals[\$i]) > 32000)) return false;", "if (\$f === 'l') return false;", 4),
    array('a text of any length goes in with the others', $L, "strlen(\$vals[\$i]) > 32000", "false", 1),
    array('a picture goes in with the others', $L, "(\$cols[\$i]['type'] !== 'CLOB' || strlen(\$vals[\$i]) > 32000)", "strlen(\$vals[\$i]) > 32000", 14),   // (2026-12-29, faultfix5) with the ncols checks
    array('Oracle does not take long texts in a batch: that is the end of it', $J, "if (strpos(\$way, 'l') === false) throw \$e;", "throw \$e;", 2),
    array('whatever fails is tried again one by one', $J, "if (strpos(\$way, 'l') === false) throw \$e;", "", 4),
    array('the last rows are forgotten', $J, "foreach (array_keys(\$batch) as \$way) \$flush(\$way);", "", 51),   // (2026-12-29, faultfix5) with the ncols checks
    array('what is set is not kept first', $J, "call_user_func(\$undo, \$old, \$cols, \$gap);", '', 3),
    array('an undo set stays after a failure', $J, "if (\$row === false) { @unlink(\$f . '.tmp'); if (!\$u['m']) @rmdir(\$dir); return; }", "if (\$row === false) return;", 1),
    array('a schedule that came due goes back active', $J, "if (!\$o['run_due']) \$w[\$at['IS_ACTIVE']] = '0';", '', 2),
    array('a short ID that is taken is not looked for', $J, "foreach (\$uq as \$places) {\n            \$b = array();", "foreach (array() as \$places) {\n            \$b = array();", 3),
    array('a link to a report that is gone keeps the row out', $L, "if (\$f['rule'] !== 'SET NULL') return", "if (true) return", 3),
    array('a row without its parent is tried', $L, "if (\$f['rule'] !== 'SET NULL') return array(\$vals, 'orphan', \$f['parent']);", "if (\$f['rule'] !== 'SET NULL') continue;", 3),
    array('the link the app clears by itself is not known', $L, "return array(array('name' => 'report_id (the app)'", "return array(); return array(array('name' => 'report_id (the app)'", 5),
    array('tables in no order', $L, "if (isset(\$in[\$f['table']]) && isset(\$in[\$f['parent']]) && \$f['table'] !== \$f['parent'])", 'if (false)', 15),
    array('a look at all tables forgets what the parents would bring', $J, "\$have = (isset(\$coming[\$t]) &&", "\$have = (false &&", 5),
    array('NULL and an empty text are the same', $L, "(\$v === null) ? \"\\0\\0\\0\\0\\0\\0\\0\\0\" : hash('xxh3', (string)\$v, true)", "hash('xxh3', (string)\$v, true)", 9),
    array('an empty CLOB goes in as NULL', $L, "return \$v === '' ? 'e' : (strlen(\$v) > 4000 ? 'l' : 's');", "return strlen(\$v) > 4000 ? 'l' : 's';", 23),   // (2026-12-29, faultfix5) with the ncols checks
    array('a picture goes in as its base64 text', $J, "\$cols[\$i]['enc'] === 'b64' ? db_restore_bytes(\$set, \$v[\$i]) : \$v[\$i]", "\$v[\$i]", 15),   // (2026-12-29, faultfix5) with the ncols checks
    array('long texts in the order of the columns (ORA-24816)', $L, "if (\$f === 'l') \$b[] = \$i; else \$a[] = \$i;", "\$a[] = \$i;", 21),
    array('a time zone is lost', $L, "if (strpos(\$type, 'WITH TIME ZONE') !== false) return", 'if (false) return', 14),
    array('a table that numbers its own rows is not asked to take some', $J, "\$always = (\$id && \$id['type'] === 'ALWAYS');", "\$always = false;", 31),
    array('... and is left that way', $J, "finally { if (\$always) \$db->plain(db_restore_identity_sql(\$schema, \$target, \$id['column'], 'ALWAYS')); }", 'finally { }', 5),
    array('the numbers do not go on after the highest', $L, "return \$lastNumber !== null &&", "return false && \$lastNumber !== null &&", 2),
    array('without a key one of three equal rows stands for all', $L, "\$seen[\$fp] = isset(\$seen[\$fp]) ? \$seen[\$fp] + 1 : 1;", "\$seen[\$fp] = 1;", 14),
    array('--where is not looked at', $L, "if (!\$hit) return false;", '', 14),   // (2026-12-29, faultfix5) with the ncols checks
    array('rows asked for by name are found by reading the whole table', $J, "\$few = (\$where && \$keyAt && count(\$S) <= 500);", "\$few = false;", 1),
    array('a schedule is found by the report\'s number as well', $J, "array(\$c['REPORT_ID'] === 'NUMBER' ? \$r['ID'] : \$r['SHORT_ID'])", "array(\$r['ID'], \$r['SHORT_ID'])", 1),
    array('a copy may name a live table', $L, "throw new Exception('refused: the definition of a copy still names ' . \$m[1]);", ';', 1),
    array('a copy\'s keys and indexes keep their names', $L, "\$no++; return \$m[1] . '\"' . \$prefix . \$no . '\"';", "return \$m[0];", -1),
    array('a copy is linked to what is not copied', $J, "if (\$kind === 'fk' && \$copy && !isset(\$x['copies'][\$it['parent']])) continue;", '', 1),
    array('--drop takes any table', $J, "if (strpos((string)\$c[0]['COMMENTS'], db_restore_marker()) !== 0) throw", 'if (false) throw', 1),
    array('--drop takes a live table', $J, "if (strpos(\$name, 'PENUMBRA_') === 0) throw", 'if (false) throw', 1),
    array('a table built again: the others are not linked to it', $J, "if (\$after && !\$copy) foreach (\$x['items'] as \$it) {", "if (false) foreach (\$x['items'] as \$it) {", 2),
    array('a table built again has no indexes, triggers, comments or grants', $J, "db_restore_build(\$db, \$schema, \$table, \$target, true, \$x)); }\n        return \$p;", "array()); }\n        return \$p;", 3),
    array('a damaged file is read all the same', $J, "if (!is_file(\$f) || hash_file('sha256', \$f) !== \$p['sha256']) throw", "if (!is_file(\$f)) throw", 1),
    array('an unfinished set is taken for the newest', $L, "if (\$s['status'] === 'complete' && (\$want", "if ((\$want", 1),
    array('the rehearsal leaves its copies', $J, "try { db_restore_drop(\$db, \$schema, \$c); } catch (Throwable \$e) { if (strpos", "try { } catch (Throwable \$e) { if (strpos", 9),
    array('the rehearsal does not look at the clock', $J, "\$wait = (\$left() < 5);", "\$wait = false;", 2),
    array('the rehearsal does not look for room', $J, "if (\$free < 2 * \$need) {", 'if (false) {', 2),
    array('... nor at the account\'s own limit', $J, "\$quota === null ? \$free : min(\$free, (float)\$quota)", "\$free", 1),
    array('in the scheduler one call may take for ever', $J, "if (\$o['deadline'] < INF) \$db->timeout(60000);", '', 1),
    array('the read-back does not look at the clock', $J, "as \$v) {\n            if (microtime(true) > \$o['deadline']) throw new Exception('out of time');\n            \$fp = db_restore_fp(\$v); \$k = db_restore_row_key(\$v, \$fp, \$keyAt, \$seen);\n            if (!isset(\$expect", "as \$v) {\n            \$fp = db_restore_fp(\$v); \$k = db_restore_row_key(\$v, \$fp, \$keyAt, \$seen);\n            if (!isset(\$expect", 1),
    array('the rehearsal breaks them however little time is left', $J, "&& \$left() > 10 + 2 * (\$secs + \$ok[\$t]))", ")", 1),
    array('the time is up while they are mended: a failure', $J, "if (\$e->getMessage() === 'out of time') { \$short =", "if (false) { \$short =", 1),
    array('what the rehearsal did not reach is not told to the Health page', $J, "\$late && !\$bad ? array('the time was up before '", "false ? array('the time was up before '", 1),
    array('the rehearsal breaks nothing', $J, "if (!\$in) return null;", "return null;", 2),
    array('two restores at once', $J, "if (is_file(\$lock) && time() - (int)@filemtime(\$lock) < 3600) {", "if (false) {", 1),
    array('the lock stays', $J, "if (\$haveLock) @unlink(\$lock);", '', -1),
    array('history names what the app updates', $J, "if (!in_array(\$names[\$i], \$up, true)) \$c[\$names[\$i]] = true;", "\$c[\$names[\$i]] = true;", 1),
    array('the oldest other set is named, not the newest', $J, "function db_restore_elsewhere(array \$sets, array \$set, \$table, array \$where) {\n        foreach (array_reverse(\$sets) as \$s) {", "function db_restore_elsewhere(array \$sets, array \$set, \$table, array \$where) {\n        foreach (\$sets as \$s) {", 2),
    array('a failed restore is audited like a good one', $J, "(isset(\$stats['error']) ? '_FAIL' : '')", "''", 3),
    array('the message of a failure quotes the row', $J, "throw new Exception('read back, a row is not what the backup holds: '", "throw new Exception(json_encode(\$v) . ' read back, a row is not what the backup holds: '", 4),
    array('notes of a second Notes column go into a table that cannot tell them apart', $J, "if (\$colAt !== null && (string)\$row[\$colAt] !== '') \$stray++;", '', 2),   // (2026-12-28, ncols)
);
$good = 0; $bad = 0;
foreach ($mutants as $mu) {
    list($name, $file, $from, $to, $want) = $mu;
    if ($only !== '' && strpos($name, $only) === false) continue;
    $tmp = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_dbrest_mut_' . getmypid(); @mkdir($tmp);
    foreach (array('db_backup_lib.php', 'db_backup_job.php', 'db_backup.php', 'db_restore_lib.php', 'db_restore_job.php', 'db_restore.php', 'penumbra_maintenance.php', 'penumbra_home.php', 'db_connection.php', 'README.md') as $f) copy("$app/$f", "$tmp/$f");
    $src = file_get_contents("$tmp/$file"); $n = substr_count($src, $from);
    if ($n !== 1) { echo "  ??   $name: anchor found $n times\n"; $bad++; }
    else {
        file_put_contents("$tmp/$file", str_replace($from, $to, $src));
        $out = (string)shell_exec('"' . $php . '" -n -c "' . $here . '/sqlite.ini" "' . $here . '/test_dbrestore.php" "' . $tmp . '" 2>&1');
        $fails = preg_match('/PASS: \d+   FAIL: (\d+)/', $out, $m) ? (int)$m[1] : -1;
        if ($fails === $want && $fails !== 0) { $good++; echo "  ok   $name: FAIL $fails\n"; }
        else { $bad++; echo "  " . ($fails === 0 ? 'GREEN' : 'BAD ') . " $name: FAIL $fails (expect $want)\n"; if ($fails > 0) { preg_match_all('/^  FAIL (.*)$/m', $out, $m); foreach (array_slice($m[1], 0, 12) as $l) echo "         - " . substr($l, 0, 150) . "\n"; } if ($fails === -1) echo "         " . substr(trim(strrchr(trim($out), "\n")), 0, 200) . "\n"; }
    }
    foreach (glob("$tmp/*") as $f) @unlink($f);
    @rmdir($tmp);
}
echo "\nMUTANTS: $good as expected, $bad not\n";
