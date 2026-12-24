# fsweep (2026-12-23): each mutant undoes one fix in the nightly backup and the restore of the journal's files, and
# test_bigfile.php (its section 5 above all) must go RED on every one.
#   py -3 mutants_fsweep_backup.py [--app <app dir>] [--lanes N] [--anchors] [name ...]      Each mutant's copy goes in a temp
#   folder, removed after. A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
import os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args: i = args.index('--app'); SRC = os.path.abspath(args[i + 1]); del args[i:i + 2]
LANES = 2
if '--lanes' in args: i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
only = args
SUITE = 'test_bigfile.php'

L = 'db_backup_lib.php'; J = 'db_backup_job.php'; RL = 'db_restore_lib.php'; R = 'db_restore_job.php'; C = 'db_backup.php'
M = [
 # threads made private since the backup, the bytes alone, files without a note
 ('shut-not-asked', R, "$shut = ($table === 'PENUMBRA_JOURNAL' && !$copy) ? db_restore_shut(", "$shut = false ? db_restore_shut("),
 ('shut-only-by-the-table', R, "isset($shut['now'][$t]) ? $shut['now'][$t] : !empty($shut['was'][$t]); };", "!empty($shut['now'][$t]); };"),
 ('shut-the-past-over-the-present', R, "isset($shut['now'][$t]) ? $shut['now'][$t] : !empty($shut['was'][$t]); };", "!empty($shut['now'][$t]) || !empty($shut['was'][$t]); };"),
 ('shut-history-not-read', R, "if ($has('PENUMBRA_AUDIT', array(", "if (false && $has('PENUMBRA_AUDIT', array("),
 ('shut-history-by-number', R, 'ORDER BY "TIMESTAMP", "ID"', 'ORDER BY "ID"'),
 ('shut-any-history', R, '"PENUMBRA_AUDIT" WHERE "ACTION" = :k0 ORDER BY', '"PENUMBRA_AUDIT" WHERE :k0 IS NOT NULL ORDER BY'),
 ('shut-marks-not-read', R, "            if ($of) db_restore_each($set, 'PENUMBRA_JOURNAL'", "            if (false) db_restore_each($set, 'PENUMBRA_JOURNAL'"),
 ('shut-marks-over-history', R, "if (!isset($x['was'][$t])) $x['was'][$t] = true;", "$x['was'][$t] = true;"),
 ('shut-note-not-thread', R, "return (string)(isset($at['PARENT_ID']) && $v[$at['PARENT_ID']] !== null ? $v[$at['PARENT_ID']] : $v[$at['ID']]); };", "return (string)$v[$at['ID']]; };"),
 ('shut-mark-by-note', R, "$t = $par !== null && $row[$par] !== null ? $row[$par] : $row[$hat['ID']]; if", "$t = $row[$hat['ID']]; if"),
 ('shut-table-by-note', R, "$t = $r[1] !== null ? $r[1] : $r[0]; $x['now']", "$t = $r[0]; $x['now']"),
 ('shut-goes-in-open', R, "{ $w[$at['IS_PRIVATE']] = '1'; $p['shut']++; }", "$p['shut']++;"),
 ('shut-unsaid', RL, "    if ($p['shut']) $L[] = ", "    if (false) $L[] = "),
 ('shut-closes-an-open-thread', R, "if (!$open && isset($shut['now'][$t]) && !$shut['now'][$t]) {", "if (false) {"),
 ('shut-overwrite-opens', R, "if (isset($N[$k], $at['IS_PRIVATE']) && (int)$v[$at['IS_PRIVATE']] !== 0) $stay", "if (false) $stay"),
 ('shut-overwrite-shuts-not', R, "if (isset($N[$k], $at['IS_PRIVATE']) && (int)$v[$at['IS_PRIVATE']] !== 0) $stay", "if (isset($N[$k], $at['IS_PRIVATE'])) $stay"),
 ('shut-column-named-ignored', R, "            if ($kind === 'differs' && !$o['columns']) {\n                $stay", "            if ($kind === 'differs') {\n                $stay"),
 ('shut-overwrite-unsaid', RL, "'PENUMBRA_JOURNAL' ? 'made private since' : ''", "'PENUMBRA_JOURNAL' ? '' : ''"),
 # what must not open a private thread (the last reading: jrest)
 ('veil-not-asked', R, "$known = ($table === 'PENUMBRA_FILES' && !$copy && isset($hat['NOTE_COPY'])) ? db_restore_shut(", "$known = false ? db_restore_shut("),
 ('veil-not-the-past', R, "$known['now'][$t] : !empty($known['was'][$t])))", "$known['now'][$t] : false))"),
 ('veil-the-past-over-the-present', R, "(isset($known['now'][$t]) ? $known['now'][$t] : !empty($known['was'][$t]))", "(!empty($known['now'][$t]) || !empty($known['was'][$t]))"),
 ('veil-by-its-note-alone', R, "foreach (array('ID', 'PARENT_ID', 'thread_root') as $n) {", "foreach (array('ID') as $n) {"),
 ('veil-not-by-its-thread', R, "foreach (array('ID', 'PARENT_ID', 'thread_root') as $n) {", "foreach (array('ID', 'PARENT_ID') as $n) {"),
 ('veil-not-by-its-note', R, "foreach (array('ID', 'PARENT_ID', 'thread_root') as $n) {", "foreach (array('PARENT_ID', 'thread_root') as $n) {"),
 ('veil-hides-everything', R, "                if ($t !== '' && (isset($known['now'][$t])", "                if (true || (isset($known['now'][$t])"),
 ('veil-forgets-how', R, "'deleted_as' => isset($j['deleted_as']) ? (string)$j['deleted_as'] : null));", "'deleted_as' => null));"),
 ('veil-goes-in-open', R, "$w[$at['NOTE_COPY']] = $V[$k]; $p['veiled']++;", "$p['veiled']++;"),
 ('veil-overwrite-opens', R, "if (array_key_exists($k, $V) && strpos(", "if (false && strpos("),
 ('veil-overwrite-by-the-history', R, "if (array_key_exists($k, $V) && strpos(", "if (isset($V[$k]) && strpos("),
 ('veil-on-a-living-file', R, "if (array_key_exists($k, $V) && strpos(", "if ($V !== null && isset($at['NOTE_COPY']) && strpos("),
 ('veil-overwrite-the-words', R, "if (!$new) $p['fix'][$k][$at['NOTE_COPY']] = $V[$k]; }", "}"),
 ('veil-column-named-ignored', R, "in_array($at['NOTE_COPY'], $places, true) && ($new || !$o['columns']))", "in_array($at['NOTE_COPY'], $places, true))"),
 ('veil-unsaid', RL, "    if ($p['veiled']) $L[] = ", "    if (false) $L[] = "),
 ('veil-left-unsaid', RL, "    if ($n = $s('mark')) $L[] = ", "    if (false) $L[] = "),
 ('veil-unsaid-when-all-is-there', R, "{ $p['notes'] = array_merge($p['notes'], db_restore_shut_notes($p)); return $p; }", "return $p;"),
 ('veil-gone-unsaid', R, "                if ($known !== null && $veil($row[$hat['NOTE_COPY']]) !== null) $p['veiled']++;\n", ""),
 ('veil-gone-said-twice', R, "array_merge($bad, array_diff($p['notes'], $said), $p['stop'])", "array_merge($bad, $p['notes'], $p['stop'])"),
 ('let-in-anybody', R, "if ($in && $open && empty($o['let_in'])) { $p['left']", "if (false) { $p['left']"),
 ('let-in-though-asked', R, "if ($in && $open && empty($o['let_in'])) { $p['left']", "if ($in && $open) { $p['left']"),
 ('let-in-not-the-lost-private', R, "if ($in && $open && empty($o['let_in'])) { $p['left']", "if ($in && empty($o['let_in'])) { $p['left']"),
 ('let-in-unsaid', RL, "    if ($n = $s('let')) $L[] = ", "    if (false) $L[] = "),
 ('let-in-not-the-named', RL, "array_merge(array((string)$by), explode(',', (string)$mentions))", "array((string)$by)"),
 ('let-in-not-the-writer', RL, "array_merge(array((string)$by), explode(',', (string)$mentions))", "explode(',', (string)$mentions)"),
 ('let-in-by-the-letter', RL, "if (($u = strtolower(trim($u))) !== '') $o[$u] = true;", "if (($u = trim($u)) !== '') $o[$u] = true;"),
 ('let-in-stays-out-for-good', R, "array_intersect_key($in, array_filter($x['now']), $first);", "array_intersect_key($in, array_filter($x['now']));"),
 ('let-in-open-threads-too', R, "array_intersect_key($in, array_filter($x['now']), $first);", "array_intersect_key($in, $first);"),
 ('let-in-names-set-back', R, "if (isset($N[$k], $at['MENTIONS'], $shut['who'][$t]) && empty($o['let_in'])", "if (false && empty($o['let_in'])"),
 ('let-in-names-though-asked', R, "if (isset($N[$k], $at['MENTIONS'], $shut['who'][$t]) && empty($o['let_in'])", "if (isset($N[$k], $at['MENTIONS'], $shut['who'][$t])"),
 ('let-in-names-unsaid', RL, "    if ($n = $s('names')) $L[] = ", "    if (false) $L[] = "),
 ('let-in-option', RL, "            case '--let-in':    $o['let_in'] = true; break;\n", "            case '--let-in':    break;\n"),
 ('own-under-its-old-thread', R, "            if ($new) $v = $solo($v, $at);\n", ""),
 ('own-gone-uncounted', R, "                $row = $solo($row, $hat);\n", ""),
 ('own-written-as-it-was', R, "if ($x !== $raw[$i]) $fix[$i] = $x;", "if ($x !== $v[$i]) $fix[$i] = $x;"),
 ('own-any-reply', R, "isset($at['PARENT_ID'], $v[$at['PARENT_ID']]) && !empty($shut['was'][(string)$v[$at['ID']]])", "isset($at['PARENT_ID'], $v[$at['PARENT_ID']])"),
 ('own-overwrite-moves', R, "if (isset($N[$k], $at['PARENT_ID']) && $N[$k][0] !== $t", "if (false && $N[$k][0] !== $t"),
 ('own-overwrite-out-of-a-private', R, "($closed($N[$k][0]) || $closed($t))", "$closed($N[$k][0])"),
 ('own-overwrite-into-a-private', R, "($closed($N[$k][0]) || $closed($t))", "$closed($t)"),
 ('own-overwrite-moves-none', R, "$N[$k][0] !== $t && ($closed($N[$k][0]) || $closed($t))", "$N[$k][0] !== $t"),
 ('own-overwrite-unsaid', RL, "    if ($n = $s('under')) $L[] = ", "    if (false) $L[] = "),
 ('own-old-set-open', R, "                if (!$has && $closed($t)) {", "                if (false) {"),
 ('own-old-set-not-asked', R, "if ($hat !== null && !isset($hat['ID'])) return null;", "if ($hat !== null && !isset($hat['ID'], $hat['IS_PRIVATE'])) return null;"),
 ('own-shut-later', R, "        foreach ($turn as $t => $is) $shut['now'][$t] = true;\n", ""),
 ('own-way-back-unsaid', R, "        if ($u['m'] && $two) db_restore_say(", "        if (false) db_restore_say("),
 ('own-way-back-always', R, "        if ($u['m'] && $two) db_restore_say(", "        if ($u['m']) db_restore_say("),
 ('private-file-opens', R, "if ($f[6] === '{\"private\":1,' && empty($x[3])) { $shy++; continue; }", ""),
 ('private-file-never', R, "&& empty($x[3])) { $shy++; continue; }", ") { $shy++; continue; }"),
 ('private-file-unsaid', R, "                if ($shy) db_restore_say(", "                if (false) db_restore_say("),
 ('other-files-bytes', R, "            if ($other) { $p['lost'][$k]", "            if (false) { $p['lost'][$k]"),
 ('other-file-named-as-well', R, " && !in_array($at['SHA256'], $places, true)\n                && in_array(", "\n                && in_array("),
 ('other-file-not-whole', RL, "(preg_grep('/^in this set the number belongs/', $p['lost']) ? '' : 'not whole in the backup, ')", "'not whole in the backup, '"),
 ('no-note-unsaid', R, "        if ($alone) $L[] = ", "        if (false) $L[] = "),
 ('no-note-needs-another', R, "        if ($far === null && !isset(db_restore_live_columns($db, $schema, 'PENUMBRA_JOURNAL')['ATTACH_FILE_ID'])) return $L;", "        if ($far === null) return $L;"),
 ('no-note-deleted-too', R, "if ($r[1] === 'note' && $r[2] === null) $alone", "if ($r[1] === 'note') $alone"),
 ('no-note-any-kind', R, "if ($r[1] === 'note' && $r[2] === null) $alone", "if ($r[2] === null) $alone"),
 ('no-note-though-there', R, "{ unset($alone[$r[1]]); if (!isset(", "{ if (!isset("),
 # what the database cannot give back
 ('false-goes-in-empty', J, "foreach (array_keys($vals, false, true) as $vi) {", "foreach (array_keys($vals, false, true) as $vi) $vals[$vi] = ''; foreach (array() as $vi) {"),
 ('no-second-read', J, "$vals[$vi] = ($id !== null) ? $db->value(", "$vals[$vi] = false ? $db->value("),
 ('gap-not-marked', J, "if ($gap) { $line = db_backup_gap_line($gap, $line); $unread[]", "if ($gap) { $unread[]"),
 ('gap-not-told', L, "    if ($un) $w[] = $name . ': the database could not give back '", "    if (false) $w[] = $name . ': the database could not give back '"),
 ('verify-passes-over-gaps', J, "                    }, null, null, $gone);", "                    });"),
 ('gap-in-restore-not-named', R, "foreach ($G as $k => $why) if (!isset($p['unsaid'][$k])) $p['lost'][$k] = $why;", ""),
 ('gap-overwrite-silent', R, "if ($o['overwrite'] && $p['unsaid']) {", "if (false) {"),
 ('words-gap-stays-out', RL, "    if (!db_backup_gap_words($table, $gap)) return null;", "    return null;"),
 ('words-gap-is-a-problem', J, "                        if (db_backup_gap_words($tn, $why['gap'])) return $row;\n", ""),
 ('words-gap-file-not-looked-at', J, "if (db_backup_gap_words($tn, $why['gap'])) return $row;", "if (db_backup_gap_words($tn, $why['gap'])) return null;"),
 ('words-gap-not-printed', C, "            if ($words) return $row;\n", ""),
 ('words-gap-kept-as-read', RL, "    foreach (db_restore_upkeep($table) as $n) if (isset($at[$n])) $row[$at[$n]] = null;\n", ""),
 ('extract-silent', C, "    exit($lost ? 1 : 0);", "    exit(0);"),
 ('undo-without-gap', R, "call_user_func($undo, $old, $cols, $gap);", "call_user_func($undo, $old, $cols);"),
 # bytes that are not the file's
 ('differs-not-counted', J, "if ($off) $differ[] = $id;", ""),
 ('good-copy-not-kept', J, "if (($no || $off) && preg_match(", "if (false && preg_match("),
 ('sweep-ignores-keep', J, " + db_backup_manifest_keeps($st['manifest']) as $sha", " as $sha"),
 ('set-with-good-one-goes', L, "        foreach ((isset($p['differ']) ? $p['differ'] : array()) as $k) $bad[(string)$k] = true;\n", ""),
 ('second-one-goes', L, "} elseif ($got = array_diff_key($need[$tn], $bad)) {", "} elseif (!$bad && ($got = $need[$tn])) {"),
 ('command-sets-whole-row', L, "' --overwrite --columns FILE_DATA --apply'", "' --overwrite --apply'"),
 ('verify-not-against-row', J, "if (db_backup_file_differs($sha, $len, $row[$at['sha']], $row[$at['size']])) $bad[]", "if (false) $bad[]"),
 ('damaged-set-over-good', R, "if ($why === null && $bad && !$new) $why = $was;", ""),
 ('damaged-in-silently', R, "if ($bad) $p['odd'][$k] = $was;", ""),
 # a lost stored file
 ('open-checks-every-file', R, "            if (!is_file($f) || hash_file('sha256', $f) !== $p['sha256']) throw new Exception(\"{$p['file']} is missing or damaged in set {$set['name']}: use another set\");\n",
  "            if (!is_file($f) || hash_file('sha256', $f) !== $p['sha256']) throw new Exception(\"{$p['file']} is missing or damaged in set {$set['name']}: use another set\");\n            foreach ((isset($p['blobs']) ? $p['blobs'] : array()) as $sha => $n) if (!is_file(dirname($set['dir']) . DIRECTORY_SEPARATOR . db_backup_blob_rel($sha))) throw new Exception(\"stored file $sha is missing\");\n"),
 ('look-reads-every-file', R, "        }, true, $mend);\n        $p['notes'] =", "        }, false, $mend);\n        $p['notes'] ="),
 ('lost-one-not-seen', R, "if ($why !== null) { if (!$new && !$link) $p['differs']--; $p['lost'][$k] = $why; return true; }", ""),
 ('name-only-needs-file', R, "if (($places !== null && !in_array($i, $places, true)) || !db_backup_blob_ref_parse($row[$i])) continue;", "if (!db_backup_blob_ref_parse($row[$i])) continue;"),
 ('lost-meanwhile-undoes', R, "try { $one($v); } catch (DbRestoreNoFile $e) { unset($expect[$k]); $done['lost'][$k] = $e->getMessage(); }", "$one($v);"),
 ('rehearsal-passes-over-it', R, "foreach (db_restore_named($p) as $l) $bad[] = substr($n, 9) . ': ' . $l;", ""),
 ('damaged-one-taken', J, "return (strlen($b) === $ref['size'] && hash('sha256', $b) === $ref['sha256']) ? array($b, null) : array(null, 'damaged');", "return array($b, null);"),
 # the backup disk
 ('refusal-fails-table', J, "                if ($i) return null;\n", "                if ($i) throw $e;\n"),
 ('full-disk-goes-on', J, "if ($f !== false && $f < 2 * strlen($bytes)) throw $e;", ""),
 ('inline-not-told', L, "    if ($in) $w[] =", "    if (false) $w[] ="),
 ('held-taken-for-damaged', J, "            if ($is === false) throw new Exception('stored file ' . $sha . ' is there but could not be read');\n", ""),
 ('held-called-damaged', J, "if ($b === false || ($b === '' && $ref['size'] > 0 && (int)@filesize($p) > 0)) return", "if ($b === false) return"),
 ('repaired-not-told', J, "if ($again + $bs['repaired']) $look[] =", "if (false) $look[] ="),
 ('gone-not-seen', J, "                if ($gone) $m['stored_gone'] = $gone;\n", ""),
 ('last-copies-not-told', J, "if ($gcLost) $look[] =", "if (false) $look[] ="),
 ('last-copies-not-read', J, "return !isset($mine[$sha]) && call_user_func($clock) < $deadline;", "return false;"),
 # the clock, the clean-up
 ('clock-every-200', J, "$look = ($rows % 200 === 0 || ($big !== null && $key !== null)); $big = null;", "$look = ($rows % 200 === 0); $big = null;"),
 ('stray-folder-blocks', J, "if ($st['status'] !== 'empty') $blind[] = $st['name']; continue;", "$blind[] = $st['name']; continue;"),
 ('empty-is-no-manifest', J, "($none ? 'empty' : 'no manifest')", "'no manifest'"),
 ('blind-set-removed', L, "        if ($st === 'no manifest') continue;\n", ""),
 ('blind-not-told', J, "if ($gcBlind) $look[] =", "if (false) $look[] ="),
 # a note back, its file with it
 ('file-stays-deleted', R, "$f = db_restore_marked($db, $schema, $x['dict'], $did['PENUMBRA_JOURNAL']['files'], $shy);", "$f = array(); $shy = 0;"),
 ('versions-stay-deleted', R, "$out[$id] = array('kind' => 'note_version', 'of' => $f[0]);", ""),
 ('revive-by-number-only', R, "|| ($x[2] !== '' && $x[2] !== strtolower(trim((string)$f[3])))) continue;", ") continue;"),
 ('revive-not-kept', R, "if (!isset($kept[$id])) db_restore_keep_old(", "if (false) db_restore_keep_old("),
 ('revive-kept-twice', R, "if (!isset($kept[$id])) db_restore_keep_old(", "db_restore_keep_old("),
 ('undo-one-part', R, "$no = count($had['parts']) + 1;", "$had = array('rows' => 0, 'bytes' => 0, 'parts' => array()); $no = 1;"),
 ('revive-without-note', R, "if ($how['of'] === null ? $db->value($on, array(':k0' => (string)$id)) === null : !isset($did[$how['of']])) continue;", "if ($how['of'] !== null && !isset($did[$how['of']])) continue;"),
 ('version-back-alone', R, "$db->value($on, array(':k0' => (string)$id)) === null : !isset($did[$how['of']])) continue;", "$db->value($on, array(':k0' => (string)$id)) === null : false) continue;"),
 ('note-not-held', R, "array($num('ID')), array($num('ATTACH_FILE_ID')), true);", "array($num('ID')), array($num('ATTACH_FILE_ID')));"),
 ('says-the-plan', R, "$f = db_restore_revive(", "db_restore_revive("),
 ('look-silent-when-notes-gone', R, "                $note($row, $k, $hat);\n", ""),
 # holds, words, mails
 ('hold-comes-back', R, "if ($kind === 'report_hold' && isset($holds[$r]) && $holds[$r]['over'])", "if (false)"),
 ('hold-doubted-with-report', R, "if (!isset($back[$r]) && isset($dict['tables']['PENUMBRA_REPORTS'])) $there", "if (isset($dict['tables']['PENUMBRA_REPORTS'])) $there"),
 ('released-mark-comes-back', R, "$to = $file ? db_restore_hold_mark($m, $x['was'], $x['now'], $x['over']) : $m;", "$to = $m;"),
 ('holds-of-asked-rows-only', R, "            $held($row);\n            if ($where && !db_restore_where($row, $hat, $where)) return true;\n", "            if ($where && !db_restore_where($row, $hat, $where)) return true;\n            $held($row);\n"),
 ('overwrite-brings-it-back', R, "if ($kind === 'differs' && !$o['columns'] && $holds", "if (false && $holds"),
 ('hold-not-by-name', R, "if ($kind === 'differs' && !$o['columns'] && $holds", "if ($kind === 'differs' && $holds"),
 ('hold-of-now-not-taken', RL, "return $now !== null ? $now : ($over ? null : $mark);", "return $over ? null : $mark;"),
 ('own-hold-taken-off', RL, "    if ($mark !== null && ($was === null || $mark[0] !== $was[0] || $mark[1] !== $was[1])) return $mark;", "    if ($mark !== null && $was === null) return $mark;"),
 ('not-known-is-released', R, "$x['over'] = $on ? false : ($off ? true : null);", "$x['over'] = !$on;"),
 ('not-known-not-said', RL, "    if ($h['unknown']) $L[] =", "    if (false) $L[] ="),
 ('new-file-off-hold-not-said', RL, "    if ($h['free'])    $L[] =", "    if (false)    $L[] ="),
 ('number-given-again-tells', R, "elseif ($f !== null && $f[0] === strtolower(trim((string)$v[6])) && ", "elseif ($f !== null && "),
 ('own-hold-tells', R, " && $f[1][0] === $m[0] && $f[1][1] === $m[1]) $off = true;", ") $off = true;"),
 ('mark-that-is-there-not-seen', R, "if ($v[1] === $m[0] && $v[2] === $m[1]) $on = true;", "if ($v[1] === $m[0] && $v[2] === $m[1]) $on = false;"),
 ('second-settings-row', R, "if (isset($mine[$kind][$r]) || $db->value($sql, array(':k0' => $r, ':k1' => $kind)) !== null) return", "if (false) return"),
 ('words-are-content', RL, "        'PENUMBRA_FILES'           => array('TEXT_STATE', 'TEXT_BODY', 'TEXT_FOLD', 'TEXT_AT'),", "        'PENUMBRA_FILES'           => array(),"),
 ('mails-sent-twice', RL, "return $kind === 'file_notices' ? array_merge($upkeep, array('KEYWORDS')) : $upkeep;", "return $upkeep;"),
 ('old-words-new-bytes', R, "if ($bytes) foreach ($upkeep as $n)", "if (false) foreach ($upkeep as $n)"),
 # numbers, room
 ('numbers-below-notes', R, "$on = ($far !== null && ($max === null || (float)$far > (float)$max));", "$on = false;"),
 ('notes-without-file', R, "        if ($none) $L[] =", "        if (false) $L[] ="),
 ('room-without-files', R, "return array(3 * $n + $f,", "return array(3 * $n,"),
 ('blob-bytes-missing', J, "array('blobs' => $partBlobs, 'blob_bytes' => $blobBytes)", "array('blobs' => $partBlobs)"),
]

FILES = ['db_backup_lib.php', 'db_backup_job.php', 'db_backup.php', 'db_restore_lib.php', 'db_restore_job.php', 'db_restore.php', 'penumbra_maintenance.php',
         'penumbra_home.php', 'db_connection.php', 'README.md']

def read(fn): return open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')

def run_suite(d):
    tmp = os.path.join(d, 'tmp'); os.mkdir(tmp)
    env = dict(os.environ, TEMP=tmp, TMP=tmp)
    p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'date.timezone=America/New_York',
                        os.path.join(HERE, SUITE), d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900, env=env)
    out = p.stdout.strip().splitlines()
    return out, [l.split('FAIL', 1)[1].split(':')[0].strip()[:24] for l in out if re.match(r'\s*FAIL\b', l) and not l.startswith('FAIL:')]

def one(m):
    name, fn, old, new = m
    if fn:
        s = read(fn); c = s.count(old)
        if c != 1: return (name, 'ANCHOR %d' % c, 0, '')
    d = tempfile.mkdtemp(prefix='pnbbkmut-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        if fn: open(os.path.join(d, fn), 'wb').write(s.replace(old, new).encode('utf-8', 'surrogateescape'))
        t0 = time.time(); out, fails = run_suite(d); last = out[-1] if out else ''
        verdict = 'KILLED' if last == 'RESULT: RED' else ('SURVIVED' if last == 'RESULT: GREEN' else 'CRASHED')   # a crash: a check must fail, not stop the suite
        return (name, verdict, time.time() - t0, ', '.join(fails[:6]) + ('' if verdict != 'CRASHED' else ' | ' + ' '.join(out[-6:])[:300]))
    finally:
        shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    print('app: ' + SRC, flush=True)
    bad = [(m[0], read(m[1]).count(m[2])) for m in M if read(m[1]).count(m[2]) != 1]
    for b in bad: print('%-30s ANCHOR %d' % b, flush=True)
    if '--anchors' in only: print('anchors: %d of %d bad' % (len(bad), len(M))); sys.exit(1 if bad else 0)
    todo = [m for m in M if not only or m[0] in only]
    c = one(('control', '', '', ''))
    print('%-30s %-9s %4.0f s  %s' % c, flush=True)
    if c[1] != 'SURVIVED': print('the suite is not green without a break: nothing is judged'); sys.exit(2)
    n = 0
    with ThreadPoolExecutor(LANES) as ex:
        for r in ex.map(one, todo):
            n += r[1] == 'KILLED'; print('%-30s %-9s %4.0f s  %s' % r, flush=True)
    print('killed %d of %d' % (n, len(todo)))
    sys.exit(0 if n == len(todo) else 1)
