<?php
/**
 * dbbackup mutants: each reverts ONE decision; the suite must go RED, with the
 * exact fail count named (a mutant that stays GREEN = the suite stopped pinning it).
 *   php -n mutants.php <app folder> <test_dbbackup.php> <php.exe>
 */
$app = rtrim($argv[1], '/\\'); $test = $argv[2]; $php = $argv[3];
$mutants = array(
    array('deadline never checked (a run would hold the runner past its cycle)', 'db_backup_job.php',
          'if ($rows % 200 === 0 && call_user_func($clock) >= $deadline) {', 'if (false) {', 21),
    array('resume ignores the last key (rows duplicated across parts)', 'db_backup_lib.php',
          "if (\$after !== null && \$after !== '') \$sql .=", "if (false) \$sql .=", 12),
    array('keyed read not ordered (resume would skip / repeat rows)', 'db_backup_lib.php',
          "\$sql .= ' ORDER BY ' . \$kq;", '', 8),
    array('retention may delete the newest complete set', 'db_backup_lib.php',
          'if ($i >= max(1, (int)$keep))', 'if ($i >= (int)$keep)', 1),
    array('retention may delete any file', 'db_backup_lib.php',
          "return (bool)preg_match('/^(PENUMBRA_[A-Z0-9_\$#]{1,118}\\.\\d{4}\\.jsonl\\.gz(\\.tmp)?|(manifest\\.json|definitions\\.sql)(\\.tmp)?)\$/', (string)\$file);", "return true;", 4),
    array('no self-request (a big set would wait a whole day per cycle)', 'db_backup_job.php',
          "penumbra_maintenance_flag_set('db_backup', 'request', true, \$stateDir);", 'null;', 1),
    array('a resumed table ignores a column change', 'db_backup_job.php',
          "&& isset(\$t['sig']) && \$t['sig'] === \$sig", '', 1),
    array('sliced CLOB: every slice asked for outright (one that starts inside an emoji fails the statement, ORA-22831)', 'db_backup_lib.php',
          "(\$prev === null) ? \$cut : 'CASE WHEN LENGTH2('", "true ? \$cut : 'CASE WHEN LENGTH2('", 7),
    array('sliced CLOB: the guard takes a slice that is not full (the next one starts inside the emoji)', 'db_backup_lib.php',
          "') = ' . \$w . ' THEN '", "') >= 1 THEN '", 7),
    array('sliced CLOB: every guard looks at the first slice only', 'db_backup_lib.php',
          "'CASE WHEN LENGTH2(' . \$prev . ')", "'CASE WHEN LENGTH2(' . \$sel[\$idx[0]]['expr'] . ')", 4),
    array('sliced CLOB: unit-count check removed (a short join is written as the value)', 'db_backup_lib.php',
          "if (\$split || db_backup_utf16_units(\$s) !== \$len)", 'if ($split)', 5),
    array('sliced CLOB: two halves written as U+FFFD pass for the text', 'db_backup_lib.php',
          "if (\$split || db_backup_utf16_units(\$s) !== \$len)", "if (db_backup_utf16_units(\$s) !== \$len)", 5),
    array('sliced CLOB: no fallback when the database refuses the statement', 'db_backup_job.php',
          "if (\$unwritable || !\$fp['sliced']) throw \$e;", 'throw $e;', 9),
    array('sliced CLOB: no fallback once a row is out (as it was until 2026-12-16)', 'db_backup_job.php',
          "if (\$unwritable || !\$fp['sliced']) throw \$e;", "if (\$rows > 0 || !\$fp['sliced']) throw \$e;", 7),
    array('sliced CLOB: the fallback starts the part over (rows twice)', 'db_backup_job.php',
          "\$from = \$last;", "\$from = \$after;", 4),
    array('sliced CLOB: a value needing a whole fetch is never fetched', 'db_backup_job.php',
          "\$db->value(sprintf(\$whole, '\"' . \$col . '\"'), array(':w' => (string)\$vals[\$keyIdx]))", 'null', 4),
    array('a finished file is not read back', 'db_backup_job.php',
          'db_backup_check_part($tmp, $rows);', '', 8),
    array('read back, but the number of rows is not compared', 'db_backup_job.php',
          "if (\$r['rows'] !== (int)\$rows) throw", 'if (false) throw', 1),
    array('every set says its files were read back', 'db_backup_lib.php',
          "return !empty(\$totals['files']) && isset(\$totals['read_back']) && (int)\$totals['read_back'] === (int)\$totals['files'];", 'return true;', 2),
    array('how the tables are built: a failure costs the set', 'db_backup_job.php',
          "\$m['definitions'] = array('error' => substr(", "throw \$e; \$m['definitions'] = array('error' => substr(", 2),
    array('how the tables are built: one that cannot be read costs the others', 'db_backup_job.php',
          "catch (Throwable \$e) { \$lost[] = strtolower(\$kind)", "catch (Throwable \$e) { throw \$e; \$lost[] = strtolower(\$kind)", 2),
    array('how the tables are built: nobody is told it was not saved', 'db_backup_lib.php',
          "if (!empty(\$manifest['definitions']['error']))", "if (false)", 2),
    array('how the tables are built: read again in every cycle', 'db_backup_job.php',
          "            // The cycle.\n", "            if (isset(\$opts['writer'])) db_backup_save_definitions(\$setDir, \$m, \$opts['writer']);\n", 1),
    array('how the tables are built: the key\'s own index as well', 'db_backup_job.php',
          "if (isset(\$in[\$r['TABLE_NAME']]) && !isset(\$keyIx[\$r['INDEX_NAME']]))", "if (isset(\$in[\$r['TABLE_NAME']]))", 3),
    array('how the tables are built: a key keeps standing on an index that is gone', 'db_backup_job.php',
          "'USING INDEX', \$ddl('TABLE', \$t, \$schema)", "'\$0', \$ddl('TABLE', \$t, \$schema)", 1),
    array('verify does not look at definitions.sql', 'db_backup_job.php',
          "if (!empty(\$m['definitions']['file'])) {", 'if (false) {', 1),
    array('stale never reported', 'db_backup_lib.php',
          'if ($scheduled && $age > 36 * 3600)', 'if (false)', 1),
);
$red = 0; $bad = 0;
foreach ($mutants as $mu) {
    list($name, $file, $from, $to, $expect) = $mu;
    $tmp = sys_get_temp_dir() . '/pnb_dbbak_mut_' . getmypid();
    @mkdir($tmp);
    foreach (array('db_backup_lib.php', 'db_backup_job.php', 'penumbra_maintenance.php', 'penumbra_home.php') as $f) copy("$app/$f", "$tmp/$f");
    $src = file_get_contents("$tmp/$file");
    $n = substr_count($src, $from);
    if ($n !== 1) { echo "  ?? $name: anchor found $n times\n"; $bad++; continue; }
    file_put_contents("$tmp/$file", str_replace($from, $to, $src));
    $out = shell_exec('"' . $php . '" -n "' . $test . '" "' . $tmp . '" 2>&1');
    preg_match('/FAIL: (\d+)/', (string)$out, $m);
    $fails = isset($m[1]) ? (int)$m[1] : -1;
    $verdict = ($fails === $expect) ? 'ok  ' : 'BAD ';
    if ($fails !== $expect) $bad++; else $red++;
    echo "  $verdict $name: FAIL $fails (expect $expect)\n";
    foreach (glob("$tmp/*") as $f) @unlink($f);
    @rmdir($tmp);
}
echo "\nMUTANTS: $red as expected, $bad not\n";
