<?php
// =============================================================================
// PICK LISTS SUITE "picklist" - SERVER HALF (2026-11-11, PICKLIST_SPEC.md sections 4-5)
//
// Tracking fields, slice 1: a row's one value from a list the report's editors define, kept in
// PENUMBRA_JOURNAL_TOGGLE beside the toggle marks as STATE 2 with the option id in FIELD_VALUE.
//   F-*  journalReportStateFlags() / journalDecodeFields(): the saved fields (a toggle's key stays the toggle's)
//   V-*  journalFieldValueOf(): what a request may send as a value
//   W-*  journalFieldWriteRefusal(): journal on, not a toggle's key, a saved field and a live option unless an editor
//   S-*  set_field: the row read LOCKED, conflict / unchanged answered without writing, the MERGE's binds, the audit
//   B-*  set_fields_bulk: per-row previous values (Undo), already-so rows skipped, one audit row, all or nothing
//   T-*  toggles: the fields' values beside the marks, read only for a report with fields; the marks as before
//   H-*  field_history / toggle_history: the field's JOURNAL_FIELD rows; the toggle's history as before
//   I-*  install: FIELD_VALUE in the CREATE, the ALTER for an old table, the early return waits for it
//   K-*  rekey / P-* purge / X-* the isolation rule (no STATE <> 0 read anywhere)
//   D-*  date columns (2026-11-12, DATE_SPEC.md); TX-* text columns (2026-12-19, TEXT_LOOKUP_SPEC.md part A)
//   LK-* lookup columns (2026-12-19, TEXT_LOOKUP_SPEC.md part B)
//   SW-* the sweep fixes (2026-12-20, TEXT_LOOKUP_SPEC.md 16): no line break after an option id or a day; a new value
//        that shows, without text-direction controls; a held value read as stored; a signed Undo puts back an old one
//
//   php -n -d extension_dir=//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext -d extension=mbstring server.php
//        [--app DIR]        the build under test (default: the live webroot)
//        [--control]        DIR is the build BEFORE the change: exactly CONTROL_GREEN pass (the toggle paths)
//        [--mutant NAME | --mutants]   single-point reverts: exactly the named asserts go red
// Each build runs in a CHILD process (the lifted functions are defined once per process). The oci_* functions
// are stubs (php -n loads no OCI8): the SQL and binds are recorded, never run.
// =============================================================================
error_reporting(E_ALL);
$APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra';
$PHP = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/php.exe';
$args = $argv; array_shift($args);
$opt = function ($n, $d = null) use (&$args) { $i = array_search($n, $args, true); if ($i === false) return $d; $v = $args[$i + 1]; array_splice($args, $i, 2); return $v; };
$flag = function ($n) use (&$args) { $i = array_search($n, $args, true); if ($i === false) return false; array_splice($args, $i, 1); return true; };
$child = $opt('--child');
$app = $opt('--app', $APP);
$oneMutant = $opt('--mutant');
$allMutants = $flag('--mutants');
$control = $flag('--control');
if ($args) { fwrite(STDERR, 'unknown arguments: ' . implode(' ', $args) . "\n"); exit(2); }
$FILES = array('manage_journal.php', 'purge_report_data.php');

// --- mutants: name => [file, old, new, must-red] ------------------------------
$MUTANTS = array(
    // (2026-11-12, DATE_SPEC.md) date columns
    'd-decode'     => array('manage_journal.php', "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'text' && \$fd['type'] !== 'lookup')) continue;\n                        if (!isset(\$fd['key'])",
                            "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'text' && \$fd['type'] !== 'lookup')) continue;\n                        if (!isset(\$fd['key'])",
                            array('D-fields', 'D-label-default', 'D-values', 'D-write-reader', 'D-write-shape', 'D-write-editor', 'D-set', 'D-set-bad', 'D-set-wrongtype', 'D-conflict', 'D-bulk', 'TX-write-shape')),
    // (2026-12-19) the calendar check is the date column's write rule now (the value check passes any field's text)
    'd-checkdate'  => array('manage_journal.php', " || !checkdate((int)\$dm[2], (int)\$dm[3], (int)\$dm[1]))) return 'That is not a date '",
                            ")) return 'That is not a date '", array('D-values', 'D-set-bad')),
    'd-shape'      => array('manage_journal.php', "            if (\$isDate && (!preg_match(JOURNAL_FIELD_DATE_RE, (string)\$v, \$dm) || !checkdate((int)\$dm[2], (int)\$dm[3], (int)\$dm[1]))) return",
                            "            if (false) return",
                            array('D-values', 'D-write-shape', 'D-write-editor', 'D-set-bad', 'D-set-wrongtype', 'TX-write-shape')),
    // (2026-12-19, TEXT_LOOKUP_SPEC.md part A) text columns
    't-decode'     => array('manage_journal.php', "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'text' && \$fd['type'] !== 'lookup')) continue;\n                        if (!isset(\$fd['key'])",
                            "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'lookup')) continue;\n                        if (!isset(\$fd['key'])",
                            array('TX-fields', 'TX-label-default', 'TX-write-reader', 'TX-write-long', 'TX-write-unit', 'TX-set', 'TX-set-long', 'TX-conflict', 'TX-unchanged', 'TX-bulk', 'TX-bulk-long', 'LK-write-shape', 'SW-set', 'SW-undo')),
    't-shape'      => array('manage_journal.php', "    return \$v;\n}\n\n// (2026-12-28, dateopts) A date column", "    return false;\n}\n\n// (2026-12-28, dateopts) A date column",   // (sweepfix: after SJ3's block)
                            array('V-values', 'D-values', 'D-set', 'D-set-bad', 'D-conflict', 'D-bulk', 'TX-values', 'TX-set', 'TX-set-long', 'TX-conflict', 'TX-unchanged', 'TX-bulk', 'TX-bulk-long', 'S-bad-option', 'B-bad-option', 'LK-values', 'LK-set', 'LK-twin', 'LK-set-long', 'LK-conflict', 'LK-unchanged', 'LK-bulk', 'LK-bulk-long', 'SW-values', 'SW-held', 'SW-set', 'SW-undo', 'LK-id', 'LK-id-held', 'LK-set-id')),
    't-bytes'      => array('manage_journal.php', "strlen(\$v) > 1000 || !preg_match('//u', \$v)", "!preg_match('//u', \$v)",
                            array('TX-values', 'LK-values')),
    't-utf8'       => array('manage_journal.php', "strlen(\$v) > 1000 || !preg_match('//u', \$v) || ", "strlen(\$v) > 1000 || ",
                            array('TX-values')),
    't-units'      => array('manage_journal.php', ") > 1) return false;\n    if (preg_match('/[", ") > 9) return false;\n    if (preg_match('/[",
                            array('TX-values', 'LK-values')),
    't-ctrl'       => array('manage_journal.php', ", \$v)) return false;   // C0 but U+001F, DEL, C1, U+2028 / U+2029", ", \$v)) return \$v;   // C0 but U+001F, DEL, C1, U+2028 / U+2029",
                            array('TX-values', 'TX-set-bad', 'S-bad', 'SW-values', 'SW-held')),
    't-ends'       => array('manage_journal.php', "    if (preg_match('/^\s|\s\$/u', \$v)) return false;\n", "",
                            array('V-values', 'TX-values', 'B-bad', 'SW-held')),
    't-istext'     => array('manage_journal.php', "\$isText = (\$f['fields'][\$fieldKey]['type'] === 'text');", "\$isText = false;",
                            array('TX-write-reader', 'TX-write-long', 'TX-write-unit', 'TX-set', 'TX-set-long', 'TX-conflict', 'TX-unchanged', 'TX-bulk', 'TX-bulk-long', 'LK-write-shape', 'SW-set')),
    't-unit'       => array('manage_journal.php', "!== false) return 'That is not text '", "=== 'never') return 'That is not text '",
                            array('TX-write-unit', 'LK-write-shape')),
    't-long'       => array('manage_journal.php', "if (mb_strlen((string)\$v, 'UTF-8') > JOURNAL_FIELD_TEXT_MAX) return", "if (false) return",
                            array('TX-write-long', 'TX-set-long', 'TX-bulk-long')),
    't-max'        => array('manage_journal.php', "define('JOURNAL_FIELD_TEXT_MAX', 500);", "define('JOURNAL_FIELD_TEXT_MAX', 5000);",
                            array('TX-write-long', 'TX-set-long', 'TX-bulk-long', 'LK-write-long', 'LK-set-long', 'LK-bulk-long')),
    't-anytext'    => array('manage_journal.php', "    if (\$def['type'] === 'text') return null;", "",
                            array('TX-write-reader', 'TX-set', 'TX-conflict', 'TX-unchanged', 'TX-bulk', 'SW-set')),
    // (2026-12-19, TEXT_LOOKUP_SPEC.md part B) lookup columns
    'l-decode'     => array('manage_journal.php', " && \$fd['type'] !== 'text' && \$fd['type'] !== 'lookup')) continue;\n                        if (!isset(\$fd['key'])",
                            " && \$fd['type'] !== 'text')) continue;\n                        if (!isset(\$fd['key'])",
                            array('LK-fields', 'LK-label-default', 'LK-write-reader', 'LK-write-long', 'LK-set', 'LK-twin', 'LK-set-long', 'LK-conflict', 'LK-unchanged', 'LK-bulk', 'LK-bulk-long', 'LK-set-id')),
    'l-label'      => array('manage_journal.php', "(string)\$fd['label'] : 'Reviewer',", "(string)\$fd['label'] : '',", array('LK-label-default')),
    'l-source'     => array('manage_journal.php', "'source'  => (isset(\$fd['source']) && is_string(\$fd['source'])) ? \$fd['source'] : '',",
                            "'source'  => isset(\$fd['source']) ? \$fd['source'] : '',", array('LK-label-default')),
    // (sweepfix) the part checks alone: SJ3 reads \$idp / \$lbp after them, so skipping the whole branch now breaks every
    // lookup value
    'l-parts'      => array('manage_journal.php', "        if (\$idp === '' || \$lbp === '' || strlen(\$idp) > 200 || preg_match('/\\s\$/u', \$idp) || preg_match('/^\\s/u', \$lbp)) return false;\n",
                            "", array('LK-values', 'SW-held')),   // LK-set-bad's values all have an empty part, which SJ3 refuses too
    // (sweepfix) a NEW value's empty ID or label is refused by SJ3 too (a part that shows nothing): a held value's (a
    // signed Undo's 'to') is this rule's alone, and SW-held pins it
    'l-empty'      => array('manage_journal.php', "if (\$idp === '' || \$lbp === '' || strlen(", "if (strlen(", array('SW-held')),
    'l-idmax'      => array('manage_journal.php', "strlen(\$idp) > 200", "strlen(\$idp) > 900", array('LK-values')),
    'l-space'      => array('manage_journal.php', " || preg_match('/\\s\$/u', \$idp) || preg_match('/^\\s/u', \$lbp)) return false;", ") return false;", array('LK-values')),
    'l-islookup'   => array('manage_journal.php', "\$isLookup = (\$f['fields'][\$fieldKey]['type'] === 'lookup');", "\$isLookup = false;",
                            array('LK-write-reader', 'LK-write-long', 'LK-set', 'LK-twin', 'LK-set-long', 'LK-conflict', 'LK-unchanged', 'LK-bulk', 'LK-bulk-long', 'LK-set-id')),
    'l-long'       => array('manage_journal.php', "\$llb = (\$lus === false) ? (string)\$v : substr((string)\$v, \$lus + 1);", "\$llb = (string)\$v;",
                            array('LK-write-reader')),
    'l-anylabel'   => array('manage_journal.php', "                if (mb_strlen(\$llb, 'UTF-8') > JOURNAL_FIELD_TEXT_MAX) return", "                if (false) return",
                            array('LK-write-long', 'LK-set-long', 'LK-bulk-long')),
    'l-reader'     => array('manage_journal.php', "    if (\$def['type'] === 'lookup') return null;   // (2026-12-19, part B)", "    // (2026-12-19, part B)",
                            array('LK-write-reader', 'LK-set', 'LK-twin', 'LK-conflict', 'LK-unchanged', 'LK-bulk', 'LK-set-id')),
    'd-pickshape'  => array('manage_journal.php', "            if (!\$isDate && !preg_match(JOURNAL_FIELD_VALUE_RE, (string)\$v)) return", "            if (false) return",
                            array('D-write-editor', 'W-pick-shape', 'TX-write-shape', 'LK-write-shape')),
    'd-anyday'     => array('manage_journal.php', "    if (\$def['type'] === 'date') return null;   // any day (its shape is checked above)\n", "",
                            array('D-values', 'D-write-reader', 'D-set', 'D-conflict', 'D-bulk')),
    'noconflict'   => array('manage_journal.php', "if (\$now !== \$prev) return array_merge(array('status' => 'success', 'conflict' => true), \$held);",
                            "if (false) return array_merge(array('status' => 'success', 'conflict' => true), \$held);",
                            array('S-conflict', 'S-dup-conflict', 'D-conflict', 'TX-conflict', 'LK-conflict', 'S-first-race')),
    'nounchanged'  => array('manage_journal.php', "if (\$now === \$value) return array_merge(array('status' => 'success', 'unchanged' => true), \$held);",
                            "if (false) return array_merge(array('status' => 'success', 'unchanged' => true), \$held);",
                            array('S-unchanged', 'TX-unchanged', 'LK-unchanged')),
    'nolock'       => array('manage_journal.php', "(\$lock ? \" FOR UPDATE WAIT 10\" : '')", "''",
                            array('S-lock')),
    'state1'       => array('manage_journal.php', "define('JOURNAL_FIELD_STATE', 2);", "define('JOURNAL_FIELD_STATE', 1);",
                            array('S-ok', 'S-clear', 'S-conflict', 'S-unchanged', 'S-cap', 'S-dup-conflict', 'S-dup-retry', 'B-ok', 'B-undo', 'B-undo-retired', 'T-fields', 'X-state2', 'D-set', 'D-conflict', 'D-bulk', 'TX-set', 'TX-conflict', 'TX-unchanged', 'TX-bulk', 'LK-set', 'LK-twin', 'LK-conflict', 'LK-unchanged', 'LK-bulk', 'LK-set-id', 'SW-set', 'SW-undo', 'B-first-race', 'B-first-same', 'B-first-undo', 'S-cap-held', 'S-first-again', 'S-first-race', 'S-held-upd')),
    'toggleguard'  => array('manage_journal.php', "if (\$cur !== null && \$cur['state'] === 1) return array('status' => 'error'",
                            "if (false) return array('status' => 'error'",
                            array('S-toggle-row')),
    'bulktoggle'   => array('manage_journal.php', "            if ((int)\$c['STATE'] === 1) {\n                oci_rollback(\$oci);",
                            "            if (false) {\n                oci_rollback(\$oci);",
                            array('B-toggle')),
    'bulkskip'     => array('manage_journal.php', "                if (\$now === \$vv) break;   // already so: no write, no event\n", "",
                            array('B-ok', 'D-bulk', 'TX-bulk', 'LK-bulk', 'B-first-race', 'B-first-same', 'B-cap-held')),
    'retired'      => array('manage_journal.php', "        if (\$def['options'][\$v]['retired']) return", "        if (false) return",
                            array('W-reader-retired', 'B-refused', 'B-undo-forged')),
    'decodetoggle' => array('manage_journal.php', " || in_array(\$fkey, \$keys, true)", "",
                            array('F-toggle-wins', 'TX-label-default', 'LK-label-default')),
    'bulkundo'     => array('manage_journal.php', "\$refusal = journalFieldWriteRefusal(\$report, \$field_key, \$undoTo !== null ? array() : \$wanted, \$currentUserKey, \$isAdmin);",
                            "\$refusal = journalFieldWriteRefusal(\$report, \$field_key, \$wanted, \$currentUserKey, \$isAdmin);",
                            array('B-undo-retired')),
    'undokept'     => array('manage_journal.php', "                if (\$undoTo !== null && \$now !== \$undoTo[\$rk]) { \$kept++; break; }", "",
                            array('B-undo-retired')),
    'samemove'     => array('manage_journal.php', "                            if (\$oldK === \$row_key) { \$movedSame = true; continue; }", "                            if (\$oldK === \$row_key) { continue; }",
                            array('H-samemove')),
    'editorbypass' => array('manage_journal.php', "    if (journalCallerCanEditReport(\$report, \$uid, \$isAdmin)) return null;\n    if (!is_array(\$f['fields'])) return null;",
                            "    if (!is_array(\$f['fields'])) return null;",
                            array('W-editor', 'D-write-editor', 'TX-write-shape', 'LK-write-shape')),
    'histaction'   => array('manage_journal.php', "\$histAction = \$histField ? 'JOURNAL_FIELD' : 'JOURNAL_TOGGLE';", "\$histAction = 'JOURNAL_TOGGLE';",
                            array('H-field-sql', 'H-field-single', 'H-field-bulk', 'H-samemove')),
    'histroute'    => array('manage_journal.php', "    if (\$fieldHistory) \$action = 'toggle_history';
", "",
                            array('H-route')),
    'histchanges'  => array('manage_journal.php', "                } elseif (\$histField && isset(\$aft['changes']) && is_array(\$aft['changes'])) {\n                    foreach (\$aft['changes'] as \$c) {\n                        if (is_array(\$c) && isset(\$c['row_key']) && (string)\$c['row_key'] === \$row_key) { \$hit = true; \$chg = \$c; break; }\n                    }\n                }",
                            "                }",
                            array('H-field-bulk', 'H-field-single')),
    'fieldsread'   => array('manage_journal.php', "        if (true) {\n            try {\n                \$fieldsOut = journalRowMapJson(", "        if (false) {\n            try {\n                \$fieldsOut = journalRowMapJson(",
                            array('T-fields', 'T-nofields', 'T-nocolumn', 'D-read', 'TX-read', 'LK-read', 'T-stream', 'T-stream-shape')),
    'nocolready'   => array('manage_journal.php', "                if (journalIsMissingColumnError(\$e->getMessage())) \$fieldReady = false;\n                else error_log",
                            "                error_log",
                            array('T-nocolumn')),
    'cap'          => array('manage_journal.php', "if (!\$there && \$value !== null && journalToggleRowCount(\$report_id) >= JOURNAL_MAX_TOGGLE_ROWS) {",
                            "if (false && journalToggleRowCount(\$report_id) >= JOURNAL_MAX_TOGGLE_ROWS) {",
                            array('S-cap')),
    'dupdecide'    => array('manage_journal.php', "            try { \$early = \$decide(); } catch (Exception \$e2) { \$refuseWith(\$e2->getMessage(), \$stmt); }\n",
                            "            \$early = null;\n",
                            array('S-dup-conflict', 'S-dup-retry', 'S-first-race', 'S-first-again')),
    // (2026-12-23, ntsweep) the second sweep's server fixes
    'nt-cap'       => array('manage_journal.php', "if (!\$there && \$value !== null && journalToggleRowCount(", "if (\$value !== null && journalToggleRowCount(", array('S-cap-held')),
    'nt-bulkcap'   => array('manage_journal.php', "if (\$c[1] !== null && !array_key_exists(\$c[0], \$nowOf)) \$adding", "if (\$c[1] !== null) \$adding", array('B-cap-held')),
    'nt-upd'       => array('manage_journal.php', "WHERE DECODE(t.FIELD_VALUE, :v2, 0, 1) = 1 AND :upd = 1", "WHERE DECODE(t.FIELD_VALUE, :v2, 0, 1) = 1", array('S-merge-sql')),
    'nt-updbind'   => array('manage_journal.php', "        \$upd = \$there ? 1 : 0;\n        \$stmt = oci_parse(", "        \$upd = 1;\n        \$stmt = oci_parse(", array('S-first-race')),
    'nt-camein'    => array('manage_journal.php', "if (\$ok) \$cameIn = !\$changed && !\$there;", "if (\$ok) \$cameIn = false;", array('S-first-race', 'S-first-again')),
    'nt-bulkupd'   => array('manage_journal.php', "                \$upd = \$there ? 1 : 0;\n                \$ok = oci_execute(", "                \$upd = 1;\n                \$ok = oci_execute(", array('B-first-race')),
    'nt-bulkagain' => array('manage_journal.php', "                if (\$ok && \$there) break;   // the row holds it already", "                if (\$ok) break;", array('B-first-race', 'B-first-undo')),
    'nt-bulkfrom'  => array('manage_journal.php', "                \$now = \$there ? \$cur['v'] : null;\n            }", "            }", array('B-first-race', 'B-first-same', 'B-first-undo')),
    'nt-stream'    => array('manage_journal.php', "fopen('php://temp/maxmemory:16777216', 'w+b')", "fopen('php://memory', 'w+b')", array('T-stream')),
    'nt-order'     => array('manage_journal.php', "JOURNAL_PARK_OPEN_SQL . \"\n                      ORDER BY TOGGLE_KEY\",", "JOURNAL_PARK_OPEN_SQL,", array('T-stream')),
    'nt-histkey'   => array('manage_journal.php', "                . \$keyNeedle . (\$byRow", "                . (\$byRow", array('H-key-sql')),
    'nt-histold'   => array('manage_journal.php', "\$keyNeedle = ' AND (INSTR(\"AFTER\", :tkn) > 0' . (\$toggle_key === 'done' ?", "\$keyNeedle = ' AND (INSTR(\"AFTER\", :tkn) > 0' . (false ?", array('H-key-sql')),
    'nt-histfail'  => array('manage_journal.php', "'message' => 'The history could not be read. Try again in a moment.', 'events' => array()));\n                exit;", "'message' => 'x')); ob_clean();", array('H-read-fail')),
    'nocolmsg'     => array('manage_journal.php', "    if (journalIsMissingColumnError(\$msg)) return 'Pick lists need an update", "    if (false) return 'Pick lists need an update",
                            array('S-nocolumn')),
    'installalter' => array('manage_journal.php', "        \$runStmt('toggle_field_alter', \$stmts['toggle_field_alter']);\n", "",
                            array('I-run')),
    'earlyreturn'  => array('manage_journal.php', "in_array('PENUMBRA_JOURNAL_TOGGLE', \$inSchema, true) && \$hasField\n", "in_array('PENUMBRA_JOURNAL_TOGGLE', \$inSchema, true)\n",
                            array('I-early')),
    'purge'        => array('purge_report_data.php', "ACTION IN ('JOURNAL_TOGGLE', 'JOURNAL_FIELD')", "ACTION = 'JOURNAL_TOGGLE'",
                            array('P-purge')),
    'commitset'    => array('manage_journal.php', "        if (!oci_commit(\$oci)) { @oci_rollback(\$oci); throw new Exception('Failed to update the row value.'); }", "        oci_commit(\$oci);", array('S-commit')),   // (ntsweep)
    'commitbulk'   => array('manage_journal.php', "        if (!oci_commit(\$oci)) { @oci_rollback(\$oci); throw new Exception('Failed to update the row values. No rows were changed.'); }", "        oci_commit(\$oci);", array('B-commit')),
    'rekeyleft'    => array('manage_journal.php', "            'left_fields' => \$left['fields']));", "));",
                            array('K-left')),
    // (2026-12-20, sweepfix) the D on the value regexes; a new value's rules; a held value read as stored; a signed Undo's
    'sw-d'         => array('manage_journal.php', "define('JOURNAL_FIELD_VALUE_RE', '/^o[1-9][0-9]{0,3}\$/D');", "define('JOURNAL_FIELD_VALUE_RE', '/^o[1-9][0-9]{0,3}\$/');",
                            array('SW-values', 'SW-held')),
    'sw-dated'     => array('manage_journal.php', "(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])\$/D');", "(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])\$/');",
                            array('SW-values')),
    // (2026-12-30, lkbounds) a new pick's ID: markup, what does not show, the spaces; only the ID, only a new value
    'lk-idrule'    => array('manage_journal.php', "        if (\$us !== false && preg_match('/[<>\"`]|(?! )[' . \$inv . ']/u', \$idp)) return false;", "",
                            array('LK-id', 'LK-set-id')),
    'lk-idmark'    => array('manage_journal.php', "preg_match('/[<>\"`]|(?! )[' . \$inv . ']/u', \$idp)", "preg_match('/(?! )[' . \$inv . ']/u', \$idp)", array('LK-id', 'LK-set-id')),
    'lk-idinvis'   => array('manage_journal.php', "preg_match('/[<>\"`]|(?! )[' . \$inv . ']/u', \$idp)", "preg_match('/[<>\"`]/u', \$idp)", array('LK-id')),
    'lk-idspace'   => array('manage_journal.php', "|(?! )[' . \$inv . ']/u', \$idp)", "|[' . \$inv . ']/u', \$idp)", array('LK-id', 'LK-values')),
    'lk-idlabel'   => array('manage_journal.php', "|(?! )[' . \$inv . ']/u', \$idp)", "|(?! )[' . \$inv . ']/u', \$v)", array('LK-id', 'LK-values')),
    'lk-idheld'    => array('manage_journal.php', "        if (\$us !== false && preg_match('/[<>\"`]|(?! )[' . \$inv . ']/u', \$idp)) return false;\n    }\n",
                            "    }\n    if (\$us !== false && preg_match('/[<>\"`]/', \$idp)) return false;\n", array('LK-id', 'LK-id-held', 'LK-set-id')),
    'sw-new'       => array('manage_journal.php', "    if (!\$old) {   // (sweepfix SJ3)", "    if (false) {   // (sweepfix SJ3)",
                            array('SW-values', 'SW-set', 'SW-undo', 'LK-id', 'LK-set-id')),
    'sw-prev'      => array('manage_journal.php', "\$data['prev'] : null, true);", "\$data['prev'] : null);",
                            array('SW-set', 'LK-set-id')),
    'sw-undoheld'  => array('manage_journal.php', "        if (\$heldOnly && \$undoTo === null) {", "        if (false) {",
                            array('SW-undo')),
    'sw-undoallow' => array('manage_journal.php', "            if (\$vv === false && \$isUndo && (\$vh = journalFieldValueOf(\$v, true)) !== false) { \$vv = \$vh; \$heldOnly = true; }\n", "",
                            array('SW-undo')),
);
// The build before the change has none of it: only the toggle paths it already had pass.
$CONTROL_GREEN = array('T-marks', 'H-toggle', 'X-no-ne0');

if ($child === null) {
    // ===== PARENT =====
    $runBuild = function ($files) use ($PHP) {
        $dir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_pl_' . getmypid() . '_' . mt_rand();
        mkdir($dir);
        foreach ($files as $f => $txt) file_put_contents($dir . '/' . $f, $txt);
        $cmd = escapeshellarg($PHP) . ' -n -d extension_dir=//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext -d extension=mbstring '
             . escapeshellarg(__FILE__) . ' --child ' . escapeshellarg($dir);
        $out = shell_exec($cmd . ' 2>&1');
        foreach (glob($dir . '/*') as $f) unlink($f);
        rmdir($dir);
        $p = strrpos((string)$out, "\n@@RESULT ");
        if ($p === false) return array(array('FATAL', false, 'child said: ' . substr((string)$out, -1500)));
        return json_decode(substr($out, $p + 10), true);
    };
    $base = array();
    foreach ($FILES as $f) {
        if (!is_file($app . '/' . $f)) { fwrite(STDERR, "no $f in $app\n"); exit(2); }
        $base[$f] = file_get_contents($app . '/' . $f);
    }
    echo 'build: ' . $app . ($control ? '   (as the CONTROL: the build before the change)' : '') . "\n";
    if ($oneMutant || $allMutants) {
        $ok = 0; $bad = 0;
        foreach (($oneMutant ? explode(',', $oneMutant) : array_keys($MUTANTS)) as $m) {
            list($mf, $old, $new, $must) = $MUTANTS[$m];
            $files = $base;
            $c = substr_count($files[$mf], $old);
            if ($c !== 1) { echo "  FAIL  mutant $m: anchor found $c times\n"; $bad++; continue; }
            $files[$mf] = str_replace($old, $new, $files[$mf]);
            $res = $runBuild($files);
            $red = array(); foreach ($res as $r) if (!$r[1]) $red[] = $r[0];
            sort($red); $want = $must; sort($want);
            $good = ($red === $want);
            $ok += $good; $bad += !$good;
            printf("  %s  mutant %-13s turns %s red   [red: %s]\n", $good ? 'PASS' : 'FAIL', $m, implode(' ', $must), implode(' ', $red));
            if (!$good) foreach ($res as $r) if (!$r[1]) printf("        %-18s %s\n", $r[0], substr($r[2], 0, 300));
        }
        echo "SUMMARY mutants ok=$ok bad=$bad\n";
        echo ($bad === 0 && $ok > 0) ? "RESULT: GREEN\n" : "RESULT: RED\n";
        exit(0);
    }
    $res = $runBuild($base);
    $p = 0; $f = 0; $passed = array(); $failed = array();
    foreach ($res as $r) {
        printf("  %s  %-18s %s\n", $r[1] ? 'PASS' : 'FAIL', $r[0], substr($r[2], 0, 400));
        if ($r[1]) { $p++; $passed[] = $r[0]; } else { $f++; $failed[] = $r[0]; }
    }
    echo "TOTAL pass=$p fail=$f   failed: " . implode(' ', $failed) . "\n";
    if ($control) {
        $want = $CONTROL_GREEN; sort($want); sort($passed);
        echo 'CONTROL: ' . ($passed === $want ? 'as expected' : 'NOT as expected (want green only: ' . implode(' ', $want) . ')') . "\n";
        echo ($passed === $want) ? "RESULT: GREEN\n" : "RESULT: RED\n";
    } else {
        echo ($f === 0 && $p > 0) ? "RESULT: GREEN\n" : "RESULT: RED\n";
    }
    exit(0);
}

// ===== CHILD: one build =====
ini_set('display_errors', 'stderr');
ini_set('memory_limit', '1024M');   // (2026-12-23, ntsweep) T-stream decodes 150,000 values here; what the code holds is measured there
class PlExit extends Exception {}
$R = array();
function A($id, $ok, $detail = '') { $GLOBALS['R'][] = array($id, (bool)$ok, (string)$detail); }
register_shutdown_function(function () {
    $e = error_get_last();
    if ($e && in_array($e['type'], array(E_ERROR, E_PARSE, E_COMPILE_ERROR), true)) A('FATAL', false, $e['message'] . ' @' . $e['line']);
    echo "\n@@RESULT " . json_encode($GLOBALS['R']);
});
$mj = file_get_contents($child . '/manage_journal.php');
$pr = file_get_contents($child . '/purge_report_data.php');

// Lift a block by brace-matching real tokens: an action's body ($anchor = its if line) or a function (whole).
// exit -> throw new PlExit (a lifted action's exit must not end the child).
function lift_tokens($src, $anchor, $whole) {
    $p = strpos($src, $anchor);
    if ($p === false) return '';
    $toks = token_get_all('<?php ' . substr($src, $p));
    $depth = 0; $out = ''; $started = false;
    foreach ($toks as $t) {
        $s = is_array($t) ? $t[1] : $t;
        if (is_array($t) && $t[0] === T_OPEN_TAG) continue;
        if (!$started) {
            if ($whole) $out .= $s;
            if ($s === '{') { $started = true; $depth = 1; }
            continue;
        }
        if ($s === '{' || (is_array($t) && ($t[0] === T_CURLY_OPEN || $t[0] === T_DOLLAR_OPEN_CURLY_BRACES))) $depth++;
        if ($s === '}') { $depth--; if ($depth === 0) { if ($whole) $out .= '}'; break; } }
        if (is_array($t) && $t[0] === T_EXIT) { $out .= 'throw new PlExit()'; continue; }
        $out .= $s;
    }
    return $out;
}
// The constants the lifted code needs, from the build's own define() lines (a mutant of one is seen).
foreach (array('JOURNAL_FIELD_STATE', 'JOURNAL_FIELD_VALUE_RE', 'JOURNAL_FIELD_DATE_RE', 'JOURNAL_FIELD_TEXT_MAX', 'JOURNAL_MAX_TOGGLE_ROWS', 'JOURNAL_BULK_MAX_ROWS', 'JOURNAL_ROW_KEY_BYTES') as $cn) {
    if (preg_match('/^define\(\'' . $cn . '\',[^\n]*\);$/m', $mj, $m)) eval($m[0]);
}
if (!defined('JOURNAL_FIELD_STATE')) define('JOURNAL_FIELD_STATE', -1);          // the control: none of it
if (!defined('JOURNAL_FIELD_VALUE_RE')) define('JOURNAL_FIELD_VALUE_RE', '/^$/');
if (!defined('JOURNAL_FIELD_DATE_RE')) define('JOURNAL_FIELD_DATE_RE', '/^$/');   // (2026-11-12) a build before date columns
if (!defined('JOURNAL_FIELD_TEXT_MAX')) define('JOURNAL_FIELD_TEXT_MAX', 0);       // (2026-12-19) a build before text columns
if (!defined('JOURNAL_MAX_TOGGLE_ROWS')) define('JOURNAL_MAX_TOGGLE_ROWS', 250000);
if (!defined('JOURNAL_BULK_MAX_ROWS')) define('JOURNAL_BULK_MAX_ROWS', 5000);
define('JOURNAL_PARK_OPEN_SQL', "UNISTR('\\2402')");
define('JOURNAL_PARK_CLOSE_SQL', "UNISTR('\\2403')");
define('JOURNAL_KEYFILE_TK', '__keyfile');
if (!defined('OCI_NO_AUTO_COMMIT')) define('OCI_NO_AUTO_COMMIT', 0);

$bodies = array();
foreach (array('set_field', 'set_fields_bulk', 'field_status', 'toggles', 'install', 'rekey') as $ac) {
    $bodies[$ac] = lift_tokens($mj, "if (\$action === '$ac') {", false);
}
$bodies['history'] = lift_tokens($mj, "if (\$action === 'toggle_history') {", false);   // field_history runs through it
$histIsNew = strpos($mj, "\$fieldHistory = (\$action === 'field_history');") !== false;
$fns = array();
foreach (array('journalReportStateFlags', 'journalFieldValueOf', 'journalFieldWriteRefusal', 'journalFieldAuditContext',
               'journalFieldMergeSql', 'journalFieldCurrent', 'journalIsMissingColumnError', 'journalFieldWriteFailure', 'journalCallerCanEditReport',
               'journalToggleRowCount', 'journalRowMapJson', 'journalSanitizeToggleKey', 'journalIsMissingTableError', 'journalInstallStatements',
               'journalFieldUndoKey', 'journalFieldUndoSig') as $fn) {   // (2026-11-17, bulkundo) the Undo's signature
    $fns[$fn] = lift_tokens($mj, "function $fn(", true);
}
A('P-lifted', $bodies['set_field'] !== '' && $bodies['set_fields_bulk'] !== '' && $bodies['field_status'] !== '' && $histIsNew
    && strpos($fns['journalReportStateFlags'], 'journalFields') !== false && $fns['journalFieldWriteRefusal'] !== '' && $fns['journalFieldMergeSql'] !== '',
    'lifted: ' . json_encode(array_map('strlen', $fns + $bodies)));

// --- stubs ------------------------------------------------------------------------------------------------
$GLOBALS['OCI'] = array();
function oci_parse($c, $sql) { $k = 's' . (count($GLOBALS['OCI']) + 1); $GLOBALS['OCI'][$k] = array('sql' => $sql, 'binds' => array(), 'runs' => array()); return $k; }
function oci_bind_by_name($st, $name, &$var, $len = -1, $type = 0) { $GLOBALS['OCI'][$st]['binds'][$name] = &$var; return true; }
function oci_execute($st, $mode = 0) {
    $ok = !empty($GLOBALS['EXEC']) ? array_shift($GLOBALS['EXEC']) : true;
    $snap = array(); foreach ($GLOBALS['OCI'][$st]['binds'] as $k => $v) $snap[$k] = $v;
    $GLOBALS['OCI'][$st]['runs'][] = array('ok' => $ok, 'binds' => $snap);
    return $ok;
}
function oci_num_rows($st) { return !empty($GLOBALS['OCI_ROWS']) ? array_shift($GLOBALS['OCI_ROWS']) : 1; }
function oci_commit($c) { if (!empty($GLOBALS['COMMIT_FAIL'])) { $GLOBALS['TX'][] = 'commit failed'; return false; } $GLOBALS['TX'][] = 'commit'; return true; }   // (ntsweep)
function oci_rollback($c) { $GLOBALS['TX'][] = 'rollback'; return true; }
function oci_free_statement($st) { return true; }
function oci_error($x = null) { return array('message' => isset($GLOBALS['ERRMSG']) ? $GLOBALS['ERRMSG'] : 'stub'); }
function getOci8Connection() { return 'oci'; }
function readClobViaOci8($t, $c, $k, $id) { return $GLOBALS['STATE_RAW']; }
function utf8ize($x) { return $x; }
function logPenumbraAudit($rid, $action, $before, $after, $msg) { $GLOBALS['AUDIT'][] = array('action' => $action, 'after' => json_decode($after, true), 'msg' => $msg); }
function journalGetReport($conn, $id) { $GLOBALS['RID'] = isset($GLOBALS['RID']) ? $GLOBALS['RID'] + 1 : 100; return array('ID' => $GLOBALS['RID'], 'SHORT_ID' => 'rpt', 'OWNER_ID' => 'owner'); }
function journalCallerCanView($r, $u, $o, $a) { return true; }
function journalCallerCanReadJournal($r, $u, $a) { return true; }
function penumbraIsReportOwner($owner, $uid) { return !empty($GLOBALS['EDITOR']); }
function journalCallerHoldsGrant($r, $u) { return false; }
function journalRowKeyIsFiledForm($k) { return false; }
function journalHasNoteColColumn() { return false; }   // (2026-12-28, ncols) the journal table tells one Notes column only
function journalEnsureFiledFor($r) { return 'ok'; }
function journalWriteKeyRefusal($r, $d) { return null; }
function journalFilingHold($r) { return null; }
function journalKeySig($cols) { return implode('|', (array)$cols); }
function journalParkedSummary($sql, $rid, $field) { $GLOBALS['PARKED_SQL'][] = array($sql, $field); return array(); }
function queryViaOci8($sql, $binds = array()) {
    $GLOBALS['Q'][] = array($sql, $binds);
    if (strpos($sql, 'ALL_TAB_COLUMNS') !== false) {
        if (!empty($GLOBALS['COLERR'])) throw new Exception('ORA-00942: table or view does not exist');
        return array(array('CNT' => $GLOBALS['COLCNT']));
    }
    if (strpos($sql, 'COUNT(*) AS C FROM PENUMBRA_JOURNAL_TOGGLE WHERE REPORT_ID = :rid') !== false && strpos($sql, 'STATE') === false) return array(array('C' => $GLOBALS['ROWCOUNT']));
    if (strpos($sql, 'FROM PENUMBRA_JOURNAL_TOGGLE') !== false && strpos($sql, 'ROW_KEY = :rk') !== false && strpos($sql, 'TOGGLE_KEY = :tk') !== false) {
        if (strpos($sql, 'FOR UPDATE') === false && empty($GLOBALS['CUR_UNLOCKED_OK'])) $GLOBALS['UNLOCKED_READS'][] = $sql;
        $r = !empty($GLOBALS['CUR_Q']) ? array_shift($GLOBALS['CUR_Q']) : (isset($GLOBALS['CUR_AFTER']) ? $GLOBALS['CUR_AFTER'] : null);
        if (is_string($r)) throw new Exception($r);
        return $r === null ? array() : array($r);
    }
    if (strpos($sql, 'TOGGLE_KEY = :tk FOR UPDATE') !== false) {
        if (!empty($GLOBALS['BULK_ERR'])) throw new Exception($GLOBALS['BULK_ERR']);
        return $GLOBALS['CUR_ROWS'];
    }
    if (strpos($sql, 'STATE = ' . JOURNAL_FIELD_STATE . ' ') !== false && strpos($sql, 'FIELD_VALUE') !== false) {
        if (!empty($GLOBALS['NO_COLUMN'])) throw new Exception('ORA-00904: "FIELD_VALUE": invalid identifier');
        return $GLOBALS['FIELD_ROWS'];
    }
    if (strpos($sql, 'SELECT DISTINCT TOGGLE_KEY') !== false) return $GLOBALS['USED'];
    if (strpos($sql, 'STATE = 1') !== false && strpos($sql, 'TOGGLE_KEY, ROW_KEY') !== false) return $GLOBALS['TOGGLE_ROWS'];
    if (strpos($sql, "'JOURNAL_REKEY'") !== false) return isset($GLOBALS['REKEY_ROWS']) ? $GLOBALS['REKEY_ROWS'] : array();   // (2026-11-17, samemove) a scenario's moves
    throw new Exception('unexpected SQL: ' . substr($sql, 0, 200));
}
function queryViaOci8Each($sql, $binds, $cb) {
    // (2026-12-23, ntsweep) the toggles read streams its marks and values: the same rows queryViaOci8 answers, one at a time
    if (strpos($sql, 'FROM PENUMBRA_JOURNAL_TOGGLE') !== false) {
        $GLOBALS['EACH'][] = $sql;
        if (strpos($sql, 'FIELD_VALUE') !== false && !empty($GLOBALS['FIELD_GEN'])) {   // many rows, made as they are read
            $m0 = memory_get_usage();
            for ($i = 0; $i < $GLOBALS['FIELD_GEN']; $i++) {
                $cb(array('TOGGLE_KEY' => 'status', 'ROW_KEY' => 'K' . $i, 'FIELD_VALUE' => str_repeat('x', 100) . $i, 'UPDATED_BY' => 'kim', 'UPDATED_AT' => '2026-12-23 09:00:00'));
            }
            $GLOBALS['GEN_MEM'] = memory_get_usage() - $m0;
            return;
        }
        $n = 0;
        foreach (queryViaOci8($sql, $binds) as $row) {
            if (!empty($GLOBALS['EACH_FAIL']) && strpos($sql, 'FIELD_VALUE') !== false && $n++ === 1) throw new Exception('ORA-03113: end-of-file on communication channel');
            $cb($row);
        }
        return;
    }
    $GLOBALS['Q'][] = array($sql, $binds);
    if (!empty($GLOBALS['AUDIT_FAIL'])) throw new Exception('ORA-03113: end-of-file on communication channel');
    $act = preg_match("/ACTION = '([A-Z_]+)'/", $sql, $m) ? $m[1] : '?';
    foreach ($GLOBALS['AUDIT_ROWS'] as $row) { if ($row['ACTION'] === $act) $cb($row); }
}
$config = array('scheduler_secret_key' => 'picklist-suite-secret');   // (bulkundo) the signing key's base, as db_connection.php's
foreach ($fns as $fn => $code) { if ($code !== '' && !function_exists($fn)) eval($code); }
// The control has none of the new helpers: what the lifted bodies call must exist.
if (!function_exists('journalSanitizeToggleKey')) { function journalSanitizeToggleKey($k) { return strtolower((string)$k); } }
if (!function_exists('journalIsMissingTableError')) { function journalIsMissingTableError($m) { return strpos($m, 'ORA-00942') !== false; } }
if (!function_exists('journalIsMissingColumnError')) { function journalIsMissingColumnError($m) { return false; } }
if (!function_exists('journalFieldValueOf')) { function journalFieldValueOf($v) { return false; } }
if (!function_exists('journalFieldWriteRefusal')) { function journalFieldWriteRefusal() { return false; } }
if (!function_exists('journalInstallStatements')) { function journalInstallStatements() { return array(); } }
if (!function_exists('journalReportStateFlags')) { function journalReportStateFlags($r) { return array('on' => true, 'enc' => false); } }

// --- the saved state the report holds --------------------------------------------------------------------
$PICK = array('key' => 'status', 'type' => 'pick', 'label' => 'Status', 'options' => array(
    array('id' => 'o1', 'label' => 'Not started', 'color' => 'grey'),
    array('id' => 'o2', 'label' => 'Waiting on PI', 'color' => 'amber', 'oldLabels' => array('Waiting')),
    array('id' => 'o3', 'label' => 'Done', 'color' => 'green'),
    array('id' => 'o4', 'label' => 'Withdrawn', 'retired' => true)));
function state_raw($vo, $enc = false) {
    if ($enc) return '{"encrypted":true,"content":"abc"}';
    return json_encode(array('name' => 'rpt', 'viewOptions' => $vo));
}
function vo_with($extra = array()) {
    global $PICK;
    return array_merge(array('journalEnabled' => true, 'journalKeyColumns' => array('ID'),
        'journalToggles' => array(array('key' => 'done', 'label' => 'Done')), 'journalFields' => array($PICK)), $extra);
}
$flagsOf = function ($vo, $enc = false) {
    $GLOBALS['STATE_RAW'] = state_raw($vo, $enc);
    $GLOBALS['RID'] = isset($GLOBALS['RID']) ? $GLOBALS['RID'] + 1 : 100;   // a fresh id: the function caches per report
    return journalReportStateFlags(array('ID' => $GLOBALS['RID']));
};

// --- F: the saved fields -------------------------------------------------------------------------------------
$f = $flagsOf(vo_with());
$st = isset($f['fields']['status']) ? $f['fields']['status'] : null;
A('F-fields', is_array($st) && $st['type'] === 'pick' && $st['label'] === 'Status' && count($st['options']) === 4
    && $st['options']['o2']['label'] === 'Waiting on PI' && $st['options']['o4']['retired'] === true && $st['options']['o1']['retired'] === false,
    json_encode(isset($f['fields']) ? $f['fields'] : null));
$f = $flagsOf(vo_with(array('journalFields' => array(array('key' => 'done', 'type' => 'pick', 'label' => 'Clash', 'options' => array())))));
A('F-toggle-wins', isset($f['fields']) && is_array($f['fields']) && !isset($f['fields']['done']), 'a toggle\'s key stays the toggle\'s: ' . json_encode(isset($f['fields']) ? $f['fields'] : null));
$f = $flagsOf(vo_with(array('journalFields' => array(
    array('key' => 'kind', 'type' => 'multi', 'label' => 'Later type'),   // (2026-11-12) 'date' is a type now: D-*; (2026-12-19) 'lookup' too: LK-*
    array('key' => '__keyfile', 'type' => 'pick', 'label' => 'Reserved'),
    array('type' => 'pick', 'label' => 'No key'),
    array('key' => 'stage', 'type' => 'pick', 'options' => array(array('id' => 'x1', 'label' => 'Bad id'), array('id' => 7), array('id' => 'o5', 'label' => 'Fine')))))));
A('F-skips', isset($f['fields']) && array_keys($f['fields']) === array('stage') && array_keys($f['fields']['stage']['options']) === array('o5')
    && $f['fields']['stage']['label'] === 'Status', json_encode(isset($f['fields']) ? $f['fields'] : null));
$f = $flagsOf(vo_with(), true);
A('F-enc', array_key_exists('fields', $f) && $f['fields'] === null && !empty($f['enc']), json_encode($f));
$f = $flagsOf(array('journalEnabled' => true));
A('F-none', isset($f['fields']) && $f['fields'] === array(), json_encode(isset($f['fields']) ? $f['fields'] : 'missing'));

// --- V: values -----------------------------------------------------------------------------------------------
// (2026-12-19, TEXT_LOOKUP_SPEC.md 8.1) 'o0', 'o01', 'x1' and 'o12345' are a field's text now: a SAVED pick list
// refuses them (W-pick-shape); the shapes no field takes are TX-values'.
$vals = array(array(null, null), array('', null), array('o1', 'o1'), array('o2045', 'o2045'), array('o0', 'o0'), array('o01', 'o01'),
              array('x1', 'x1'), array(5, false), array('o12345', 'o12345'), array(array('o1'), false), array('o1 ', false));
$bad = array();
foreach ($vals as $vv) { $got = journalFieldValueOf($vv[0]); if ($got !== $vv[1]) $bad[] = json_encode($vv[0]) . ' -> ' . json_encode($got); }
A('V-values', !$bad, $bad ? implode('; ', $bad) : 'all 11 as expected');

// --- W: write refusals ---------------------------------------------------------------------------------------
$refuse = function ($vo, $key, $values, $editor = false, $enc = false) use ($flagsOf) {
    $GLOBALS['STATE_RAW'] = state_raw($vo, $enc);
    $GLOBALS['RID'] = isset($GLOBALS['RID']) ? $GLOBALS['RID'] + 1 : 100;
    $GLOBALS['EDITOR'] = $editor;
    return journalFieldWriteRefusal(array('ID' => $GLOBALS['RID'], 'SHORT_ID' => 'rpt', 'OWNER_ID' => 'owner'), $key, $values, 'kim', false);
};
$w = $refuse(vo_with(array('journalEnabled' => false)), 'status', array('o1'));
A('W-off', is_string($w) && strpos($w, 'off') !== false, json_encode($w));
$w = $refuse(vo_with(), 'done', array('o1'), true);
A('W-toggle', is_string($w) && strpos($w, 'toggle') !== false, 'even an editor: ' . json_encode($w));
$w = $refuse(vo_with(), '__keyfile', array(null), true);
A('W-reserved', is_string($w), json_encode($w));
$w1 = $refuse(vo_with(), 'stage', array('o1'));
$w2 = $refuse(vo_with(), 'status', array('o9'));
$w3 = $refuse(vo_with(), 'status', array('o1', null, 'o3'));
A('W-reader', is_string($w1) && is_string($w2) && $w3 === null, json_encode(array($w1, $w2, $w3)));
$w = $refuse(vo_with(), 'status', array('o4'));
A('W-reader-retired', is_string($w) && strpos($w, 'retired') !== false, json_encode($w));
$w1 = $refuse(vo_with(), 'stage', array('o1'), true);
$w2 = $refuse(vo_with(), 'status', array('o9', 'o4'), true);
A('W-editor', $w1 === null && $w2 === null, 'a field or option added on screen: ' . json_encode(array($w1, $w2)));
$w = array(); foreach (array('o0', 'o01', 'x1', 'o12345', 'Done') as $x) $w[] = $refuse(vo_with(), 'status', array($x), true);
A('W-pick-shape', count(array_filter($w, function ($s) { return is_string($s) && strpos($s, 'options') !== false; })) === 5,
    'a saved pick list takes option ids only, from an editor too (2026-12-19: the value check passes any text): ' . json_encode($w));
$w = $refuse(vo_with(array('journalEnabled' => false)), 'anything', array('o9'), false, true);
A('W-enc', $w === null, json_encode($w));

// --- the actions ---------------------------------------------------------------------------------------------
$run = function ($body, $data, $setup) {
    foreach (array('Q', 'AUDIT', 'TX', 'UNLOCKED_READS', 'PARKED_SQL', 'EXEC', 'OCI_ROWS', 'CUR_Q') as $g) $GLOBALS[$g] = array();
    $GLOBALS['OCI'] = array();
    $GLOBALS['ERRMSG'] = isset($setup['err']) ? $setup['err'] : 'stub';
    $GLOBALS['EXEC'] = isset($setup['exec']) ? $setup['exec'] : array();
    $GLOBALS['OCI_ROWS'] = isset($setup['rows']) ? $setup['rows'] : array();
    $GLOBALS['CUR_Q'] = isset($setup['cur']) ? $setup['cur'] : array();
    $GLOBALS['CUR_AFTER'] = isset($setup['after']) ? $setup['after'] : null;
    $GLOBALS['CUR_ROWS'] = isset($setup['curRows']) ? $setup['curRows'] : array();
    $GLOBALS['BULK_ERR'] = isset($setup['bulkErr']) ? $setup['bulkErr'] : null;
    $GLOBALS['ROWCOUNT'] = isset($setup['count']) ? $setup['count'] : 10;
    $GLOBALS['FIELD_ROWS'] = isset($setup['fieldRows']) ? $setup['fieldRows'] : array();
    $GLOBALS['TOGGLE_ROWS'] = isset($setup['toggleRows']) ? $setup['toggleRows'] : array();
    $GLOBALS['USED'] = isset($setup['used']) ? $setup['used'] : array();
    $GLOBALS['NO_COLUMN'] = !empty($setup['noColumn']);
    $GLOBALS['COLCNT'] = isset($setup['colcnt']) ? $setup['colcnt'] : 1;
    $GLOBALS['COLERR'] = !empty($setup['colerr']);
    $GLOBALS['AUDIT_ROWS'] = isset($setup['auditRows']) ? $setup['auditRows'] : array();
    $GLOBALS['REKEY_ROWS'] = isset($setup['rekeyRows']) ? $setup['rekeyRows'] : array();   // (samemove)
    $GLOBALS['COMMIT_FAIL'] = !empty($setup['commitFail']);   // (2026-12-23, ntsweep)
    $GLOBALS['EACH'] = array(); $GLOBALS['EACH_FAIL'] = !empty($setup['eachFail']); $GLOBALS['AUDIT_FAIL'] = !empty($setup['auditFail']);   // (ntsweep)
    $GLOBALS['FIELD_GEN'] = isset($setup['fieldGen']) ? $setup['fieldGen'] : 0; $GLOBALS['GEN_MEM'] = null;
    $GLOBALS['EDITOR'] = !empty($setup['editor']);
    $GLOBALS['STATE_RAW'] = state_raw(isset($setup['vo']) ? $setup['vo'] : vo_with(), !empty($setup['enc']));
    $_GET = isset($setup['get']) ? $setup['get'] : array();
    if ($body === '') return array('j' => array(), 'thrown' => 'not lifted', 'oci' => array(), 'audit' => array(), 'tx' => array(), 'q' => array(), 'code' => 0);
    $fn = eval('return function ($_JSON_BODY, $conn, $currentUserKey, $user_ouc, $isAdmin, $action, $fieldHistory) { ' . $body . ' };');
    ob_start();
    $thrown = '';
    @http_response_code(200);
    try { $fn($data, null, 'kim', '', !empty($setup['admin']), isset($setup['action']) ? $setup['action'] : '', !empty($setup['fieldHistory'])); }
    catch (PlExit $e) { }
    catch (Throwable $e) { $thrown = $e->getMessage(); }
    $out = ob_get_clean();
    $j = json_decode($out, true);
    return array('j' => is_array($j) ? $j : array('raw' => $out), 'thrown' => $thrown, 'code' => @http_response_code(),
                 'oci' => $GLOBALS['OCI'], 'audit' => $GLOBALS['AUDIT'], 'tx' => $GLOBALS['TX'], 'q' => $GLOBALS['Q']);
};
$merges = function ($r) { $o = array(); foreach ($r['oci'] as $s) if (strpos($s['sql'], 'MERGE INTO PENUMBRA_JOURNAL_TOGGLE') !== false) foreach ($s['runs'] as $run) $o[] = $run; return $o; };
$mergeSql = function ($r) { foreach ($r['oci'] as $s) if (strpos($s['sql'], 'MERGE INTO PENUMBRA_JOURNAL_TOGGLE') !== false) return $s['sql']; return ''; };
$brief = function ($r) { return json_encode(array('j' => $r['j'], 'thrown' => $r['thrown'], 'tx' => $r['tx'], 'audit' => $r['audit'])); };
$cur = function ($state, $v, $by = 'lee', $at = '2026-11-11 09:00:00') { return array('STATE' => $state, 'FIELD_VALUE' => $v, 'UPDATED_BY' => $by, 'UPDATED_AT' => $at); };
$SF = $bodies['set_field'];
$one = array('report_id' => 'rpt', 'row_key' => 'P-1', 'toggle_key' => 'status', 'value' => 'o2', 'prev' => null, 'key_cols' => array('ID'));

// S-ok: an empty row set to o2
$r = $run($SF, $one, array('cur' => array(null), 'after' => $cur(2, 'o2', 'kim', '2026-11-11 10:00:00')));
$m = $merges($r);
$b = $m ? $m[0]['binds'] : array();
$au = $r['audit'] ? $r['audit'][0] : null;
A('S-ok', count($m) === 1 && $b[':st'] === 2 && $b[':st2'] === 2 && $b[':v'] === 'o2' && $b[':v4'] === 'o2' && $b[':tk'] === 'status' && $b[':rk'] === 'P-1'
    && $r['tx'] === array('commit') && $r['j']['status'] === 'success' && $r['j']['v'] === 'o2' && $r['j']['unchanged'] === false
    && $au && $au['action'] === 'JOURNAL_FIELD' && $au['after']['from'] === null && $au['after']['to'] === 'o2'
    && $au['after']['label'] === 'Status' && $au['after']['option_labels'] === array('o2' => 'Waiting on PI') && $au['after']['key_cols'] === array('ID'),
    json_encode($b) . ' ' . $brief($r));
$sql = $mergeSql($r);
A('S-merge-sql', strpos($sql, 'WHERE DECODE(t.FIELD_VALUE, :v2, 0, 1) = 1 AND :upd = 1') !== false && strpos($sql, 'WHERE :v4 IS NOT NULL') !== false
    && strpos($sql, 't.FIELD_VALUE = :v') !== false && strpos($sql, 'STATE = :st,') !== false, $sql);
$lockSql = '';
foreach ($r['q'] as $q) if (strpos($q[0], 'ROW_KEY = :rk') !== false && strpos($q[0], 'FIELD_VALUE') !== false) { $lockSql = $q[0]; break; }
A('S-lock', strpos($lockSql, 'FOR UPDATE WAIT 10') !== false, 'the first read of the row: ' . $lockSql);

// S-clear: o2 -> nothing
$r = $run($SF, array_merge($one, array('value' => null, 'prev' => 'o2')), array('cur' => array($cur(2, 'o2')), 'after' => $cur(0, null, 'kim')));
$m = $merges($r);
$b = $m ? $m[0]['binds'] : array();
A('S-clear', count($m) === 1 && $b[':st'] === 0 && $b[':v'] === '' && $b[':v4'] === '' && $r['j']['v'] === null
    && $r['audit'] && $r['audit'][0]['after']['to'] === null && $r['audit'][0]['after']['from'] === 'o2' && strpos($r['audit'][0]['msg'], 'Cleared') === 0,
    json_encode($b) . ' ' . $brief($r));

// S-conflict: the row holds o3, the page showed nothing
$r = $run($SF, $one, array('cur' => array($cur(2, 'o3', 'lee', '2026-11-11 10:42:00'))));
A('S-conflict', !$merges($r) && $r['tx'] === array('rollback') && !empty($r['j']['conflict']) && $r['j']['v'] === 'o3' && $r['j']['by'] === 'lee'
    && $r['j']['at'] === '2026-11-11 10:42:00' && !$r['audit'], $brief($r));

// S-unchanged: it already holds o2 (the page knew)
$r = $run($SF, array_merge($one, array('prev' => 'o2')), array('cur' => array($cur(2, 'o2'))));
A('S-unchanged', !$merges($r) && $r['tx'] === array('rollback') && !empty($r['j']['unchanged']) && empty($r['j']['conflict']) && $r['j']['v'] === 'o2' && !$r['audit'], $brief($r));

// S-toggle-row: the key holds toggle marks
$r = $run($SF, $one, array('cur' => array($cur(1, null))));
A('S-toggle-row', !$merges($r) && $r['j']['status'] === 'error' && strpos($r['j']['message'], 'toggle marks') !== false, $brief($r));

// S-bad: a malformed value (2026-12-19: one no field takes, a control character), no key
$r1 = $run($SF, array_merge($one, array('value' => "zz\x01")), array());
$r2 = $run($SF, array_merge($one, array('toggle_key' => '')), array());
$r3 = $run($SF, array_merge($one, array('prev' => 7)), array());
A('S-bad', $r1['code'] === 400 && $r2['code'] === 400 && $r3['code'] === 400 && !$r1['q'] && !$merges($r1),
    json_encode(array($r1['j'], $r2['j'], $r3['j'], $r1['code'], $r2['code'], $r3['code'])));
// S-bad-option (2026-12-19): a text that is not one of the pick list's options - refused once the report is read, nothing written
$r = $run($SF, array_merge($one, array('value' => 'zz')), array('cur' => array(null)));
A('S-bad-option', !$merges($r) && isset($r['j']['status']) && $r['j']['status'] === 'error' && strpos((string)$r['j']['message'], 'options') !== false && !$r['audit'], $brief($r));

// S-cap: no new value at the ceiling; a clear still goes
$r1 = $run($SF, $one, array('count' => JOURNAL_MAX_TOGGLE_ROWS, 'cur' => array(null)));
$r2 = $run($SF, array_merge($one, array('value' => null, 'prev' => 'o2')), array('count' => JOURNAL_MAX_TOGGLE_ROWS, 'cur' => array($cur(2, 'o2'))));
A('S-cap', !$merges($r1) && $r1['j']['status'] === 'error' && strpos($r1['j']['message'], 'most') !== false && count($merges($r2)) === 1,
    $brief($r1) . ' / ' . $brief($r2));

// S-nocolumn: a table not updated for fields
$r = $run($SF, $one, array('cur' => array('ORA-00904: "FIELD_VALUE": invalid identifier')));
A('S-nocolumn', !$merges($r) && $r['j']['status'] === 'error' && strpos($r['j']['message'], 'update to the journal tables') !== false && $r['tx'] === array('rollback'), $brief($r));

// S-refused: journal off -> nothing read or written
$r = $run($SF, $one, array('vo' => vo_with(array('journalEnabled' => false))));
A('S-refused', $r['j']['status'] === 'error' && !$merges($r) && !$r['tx'], $brief($r));

// S-dup-conflict: the insert loses a race (ORA-00001); the row now holds o3 -> conflict, no second write
$r = $run($SF, $one, array('cur' => array(null, $cur(2, 'o3', 'pat')), 'exec' => array(false), 'err' => 'ORA-00001: unique constraint violated'));
$m = $merges($r);
A('S-dup-conflict', count($m) === 1 && !empty($r['j']['conflict']) && $r['j']['v'] === 'o3' && end($r['tx']) === 'rollback' && !$r['audit'], $brief($r) . ' merges=' . count($m));

// S-dup-retry: the race's row was cleared again before the re-read (it holds what the page showed: nothing) ->
// written as the update
$r = $run($SF, $one, array('cur' => array(null, $cur(0, null, 'pat')), 'exec' => array(false, true), 'err' => 'ORA-00001: unique constraint violated', 'after' => $cur(2, 'o2', 'kim')));
$m = $merges($r);
A('S-dup-retry', count($m) === 2 && $m[1]['ok'] === true && $r['tx'] === array('commit') && $r['j']['v'] === 'o2' && count($r['audit']) === 1, $brief($r) . ' merges=' . count($m));

// (2026-12-23, ntsweep) S-first-*: a first value on a report whose filing cannot be held (a password-protected one). The read found
// no row, so nothing is locked; someone else's first value was saved just before this write: the statement finds the row and must
// leave it (:upd 0, no row changed, no error) - and the save is decided again against what the row holds now.
$r = $run($SF, $one, array('cur' => array(null, $cur(2, 'o3', 'pat')), 'rows' => array(0)));
$m = $merges($r);
A('S-first-race', count($m) === 1 && $m[0]['binds'][':upd'] === 0 && !empty($r['j']['conflict']) && ($r['j']['v'] ?? null) === 'o3' && ($r['j']['by'] ?? null) === 'pat'
    && end($r['tx']) === 'rollback' && !$r['audit'], 'binds ' . json_encode($m ? $m[0]['binds'] : null) . ' ' . $brief($r));
$r = $run($SF, $one, array('cur' => array(null, $cur(0, null, 'pat')), 'rows' => array(0, 1), 'after' => $cur(2, 'o2', 'kim')));   // set and cleared meanwhile: as the page showed it
$m = $merges($r);
A('S-first-again', count($m) === 2 && $m[1]['binds'][':upd'] === 1 && $r['tx'] === array('commit') && ($r['j']['v'] ?? null) === 'o2' && count($r['audit']) === 1, $brief($r) . ' merges=' . count($m));
$r = $run($SF, array_merge($one, array('prev' => 'o1')), array('cur' => array($cur(2, 'o1')), 'after' => $cur(2, 'o2', 'kim')));   // a row that was read is locked: changed as ever
$m = $merges($r);
A('S-held-upd', count($m) === 1 && $m[0]['binds'][':upd'] === 1 && $r['tx'] === array('commit') && count($r['audit']) === 1, $brief($r));
// S-cap-held: at the ceiling a row the report holds already takes another value (the cap is on rows)
$r = $run($SF, array_merge($one, array('prev' => 'o1')), array('count' => JOURNAL_MAX_TOGGLE_ROWS, 'cur' => array($cur(2, 'o1')), 'after' => $cur(2, 'o2', 'kim')));
A('S-cap-held', count($merges($r)) === 1 && $r['j']['status'] === 'success' && $r['tx'] === array('commit'), $brief($r));
// S-commit: the connection drops at the commit - an error, no audit row (it was answered as saved)
$r = $run($SF, $one, array('cur' => array(null), 'after' => $cur(2, 'o2', 'kim'), 'commitFail' => true));
A('S-commit', count($merges($r)) === 1 && $r['tx'] === array('commit failed', 'rollback') && $r['thrown'] === 'Failed to update the row value.' && !$r['audit'] && !isset($r['j']['v']), $brief($r));

// --- B: bulk ---------------------------------------------------------------------------------------------------
$SB = $bodies['set_fields_bulk'];
$bulk = array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => array('A' => 'o3', 'B' => 'o3', 'C' => 'o3', '123' => 'o3'), 'key_cols' => array('ID'));
$r = $run($SB, $bulk, array('curRows' => array(array('ROW_KEY' => 'A', 'STATE' => 2, 'FIELD_VALUE' => 'o3'), array('ROW_KEY' => 'B', 'STATE' => 2, 'FIELD_VALUE' => 'o1'),
    array('ROW_KEY' => '123', 'STATE' => 0, 'FIELD_VALUE' => null))));
$m = $merges($r);
$keys = array(); foreach ($m as $x) $keys[] = $x['binds'][':rk'];
$au = $r['audit'] ? $r['audit'][0]['after'] : array();
A('B-ok', $keys === array('B', 'C', '123') && $m[0]['binds'][':st'] === 2 && $m[0]['binds'][':v'] === 'o3' && $r['tx'] === array('commit')
    && $r['j']['count'] === 3 && $r['j']['skipped'] === 1
    && $r['j']['changed'] === array(array('row_key' => 'B', 'prev' => 'o1'), array('row_key' => 'C', 'prev' => null), array('row_key' => '123', 'prev' => null))
    && count($r['audit']) === 1 && !empty($au['bulk']) && $au['row_count'] === 3 && $au['changes'][0] === array('row_key' => 'B', 'from' => 'o1', 'to' => 'o3')
    && $au['changes'][2]['row_key'] === '123' && $au['option_labels'] === array('o1' => 'Not started', 'o3' => 'Done'),
    'merged ' . json_encode($keys) . ' ' . $brief($r));
// (2026-11-17, bulkundo) a bulk set's answer carries the signature its Undo brings back
A('B-undo-mint', isset($r['j']['undo']['sig']) && is_string($r['j']['undo']['sig']) && strlen($r['j']['undo']['sig']) === 64 && is_int($r['j']['undo']['ts'] ?? null),
    'the answer signs its changes: ' . json_encode($r['j']['undo'] ?? null));
$lockSql = '';
foreach ($r['q'] as $q) if (strpos($q[0], 'TOGGLE_KEY = :tk FOR UPDATE') !== false) $lockSql = $q[0];
A('B-lock', $lockSql !== '' && strpos($lockSql, 'WAIT 10') !== false, $lockSql);

// B-undo: each row its own previous value
$r = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => array('B' => 'o1', 'C' => null)),
    array('curRows' => array(array('ROW_KEY' => 'B', 'STATE' => 2, 'FIELD_VALUE' => 'o3'), array('ROW_KEY' => 'C', 'STATE' => 2, 'FIELD_VALUE' => 'o3'))));
$m = $merges($r);
A('B-undo', count($m) === 2 && $m[0]['binds'][':v'] === 'o1' && $m[0]['binds'][':st'] === 2 && $m[1]['binds'][':v'] === '' && $m[1]['binds'][':st'] === 0
    && $r['j']['changed'] === array(array('row_key' => 'B', 'prev' => 'o3'), array('row_key' => 'C', 'prev' => 'o3')), $brief($r));

// (2026-11-17, bulkundo) a READER's Undo of their own bulk set: B held the retired o4 before it - a reader may not set a
// retired option by hand, and the whole Undo was refused; with the set's signature it comes back. C was changed since
// (o3 -> o1 by someone else): kept, not overwritten.
$uts = time();
$uchg = array(array('row_key' => 'B', 'from' => 'o4', 'to' => 'o3'), array('row_key' => 'C', 'from' => null, 'to' => 'o3'));
$ucur = array(array('ROW_KEY' => 'B', 'STATE' => 2, 'FIELD_VALUE' => 'o3'), array('ROW_KEY' => 'C', 'STATE' => 2, 'FIELD_VALUE' => 'o1'));
$usig = function_exists('journalFieldUndoSig') ? journalFieldUndoSig((isset($GLOBALS['RID']) ? $GLOBALS['RID'] : 99) + 1, 'status', 'kim', $uts, $uchg) : 'none';
$r = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => array('B' => 'o4', 'C' => null),
    'undo' => array('ts' => $uts, 'sig' => $usig, 'to' => array('B' => 'o3', 'C' => 'o3'))), array('curRows' => $ucur));
$m = $merges($r);
A('B-undo-retired', ($r['j']['status'] ?? '') === 'success' && count($m) === 1 && $m[0]['binds'][':v'] === 'o4' && ($r['j']['kept'] ?? null) === 1,
    'a reader puts back the retired option; the row changed since is kept: ' . $brief($r));
$r = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => array('B' => 'o4'),
    'undo' => array('ts' => $uts, 'sig' => str_repeat('0', 64), 'to' => array('B' => 'o3'))), array('curRows' => $ucur));
A('B-undo-forged', ($r['j']['status'] ?? '') === 'error' && strpos($r['j']['message'] ?? '', 'retired') !== false && !$merges($r),
    'a signature that does not match gets the usual rules: ' . $brief($r));

// (2026-12-23, ntsweep) B-first-race: C got its first value (o1) after the bulk set read the column's rows: read, and replaced as what it
// is - the answer, the Undo and the history say o1, not "not set"
$bcur = array(array('ROW_KEY' => 'A', 'STATE' => 2, 'FIELD_VALUE' => 'o3'), array('ROW_KEY' => 'B', 'STATE' => 2, 'FIELD_VALUE' => 'o1'));
$r = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => array('A' => 'o3', 'B' => 'o3', 'C' => 'o3'), 'key_cols' => array('ID')),
    array('curRows' => $bcur, 'rows' => array(1, 0, 1), 'cur' => array($cur(2, 'o1', 'pat'))));
$m = $merges($r);
$au = $r['audit'] ? $r['audit'][0]['after'] : array();
$upds = array(); foreach ($m as $x) $upds[] = $x['binds'][':rk'] . ':' . $x['binds'][':upd'];
A('B-first-race', $upds === array('B:1', 'C:0', 'C:1') && ($r['j']['changed'] ?? null) === array(array('row_key' => 'B', 'prev' => 'o1'), array('row_key' => 'C', 'prev' => 'o1'))
    && ($au['changes'][1] ?? null) === array('row_key' => 'C', 'from' => 'o1', 'to' => 'o3') && $r['tx'] === array('commit'), json_encode($upds) . ' ' . $brief($r));
// ...and the first value was the very one this sets: nothing to change, no event for the row
$r = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => array('B' => 'o3', 'C' => 'o3'), 'key_cols' => array('ID')),
    array('curRows' => $bcur, 'rows' => array(1, 0), 'cur' => array($cur(2, 'o3', 'pat'))));
A('B-first-same', count($merges($r)) === 2 && ($r['j']['changed'] ?? null) === array(array('row_key' => 'B', 'prev' => 'o1')) && ($r['j']['skipped'] ?? null) === 1, $brief($r));
// ...and an Undo that puts a value back on a row it cleared: someone's new value on it stays, and is counted
$r = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => array('C' => 'o2'), 'undo' => array('to' => array('C' => null))),
    array('curRows' => array(), 'rows' => array(0), 'cur' => array($cur(2, 'o1', 'pat'))));
A('B-first-undo', count($merges($r)) === 1 && ($r['j']['kept'] ?? null) === 1 && ($r['j']['changed'] ?? null) === array(), $brief($r));
// B-commit: as S-commit, for the batch
$r = $run($SB, $bulk, array('curRows' => array(), 'commitFail' => true));
A('B-commit', count($merges($r)) === 4 && $r['tx'] === array('commit failed', 'rollback') && $r['thrown'] === 'Failed to update the row values. No rows were changed.' && !$r['audit'] && !isset($r['j']['count']), $brief($r));
// B-cap-held: near the ceiling only the rows the report does not hold yet count (its own values change, and an Undo of a Clear works)
$r1 = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => array('A' => 'o1', 'B' => 'o2', 'C' => null), 'key_cols' => array('ID')),
    array('count' => JOURNAL_MAX_TOGGLE_ROWS, 'curRows' => $bcur));
$r2 = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => array('A' => 'o1', 'C' => 'o1'), 'key_cols' => array('ID')),
    array('count' => JOURNAL_MAX_TOGGLE_ROWS, 'curRows' => $bcur));
A('B-cap-held', ($r1['j']['count'] ?? null) === 2 && $r1['tx'] === array('commit') && ($r2['j']['status'] ?? '') === 'error' && !$merges($r2) && $r2['tx'] === array('rollback'),
    $brief($r1) . ' / ' . $brief($r2));

// B-toggle: the key holds toggle marks -> nothing written
$r = $run($SB, $bulk, array('curRows' => array(array('ROW_KEY' => 'A', 'STATE' => 1, 'FIELD_VALUE' => null))));
A('B-toggle', !$merges($r) && $r['j']['status'] === 'error' && $r['tx'] === array('rollback'), $brief($r));

// B-bad: one malformed value, one too many rows -> 400 before anything is read
$r1 = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => array('A' => 'o3', 'B' => ' bad')), array());   // (2026-12-19) a space at the start: no field takes it
$many = array(); for ($i = 0; $i <= JOURNAL_BULK_MAX_ROWS; $i++) $many['K' . $i] = 'o1';
$r2 = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => $many), array());
A('B-bad', $r1['code'] === 400 && $r2['code'] === 400 && !$r1['q'] && !$r2['q'], json_encode(array($r1['j'], $r2['j'])));
// B-bad-option (2026-12-19): one text that is not an option -> the whole set refused, nothing written
$r = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'status', 'values' => array('A' => 'o3', 'B' => 'bad'), 'key_cols' => array('ID')), array('curRows' => array()));
A('B-bad-option', !$merges($r) && isset($r['j']['status']) && $r['j']['status'] === 'error' && strpos((string)$r['j']['message'], 'options') !== false && !$r['audit'], $brief($r));

// B-cap / B-refused
$r1 = $run($SB, $bulk, array('count' => JOURNAL_MAX_TOGGLE_ROWS - 2));
$r2 = $run($SB, array_merge($bulk, array('values' => array('A' => 'o4'))), array());
A('B-refused', $r1['j']['status'] === 'error' && !$merges($r1) && $r2['j']['status'] === 'error' && strpos($r2['j']['message'], 'retired') !== false && !$merges($r2),
    $brief($r1) . ' / ' . $brief($r2));

// B-fail: a write fails mid-batch -> rolled back, the generic message thrown, no audit
$r = $run($SB, $bulk, array('exec' => array(true, false), 'err' => 'ORA-12345: boom'));
A('B-fail', end($r['tx']) === 'rollback' && !in_array('commit', $r['tx'], true) && $r['thrown'] === 'Failed to update the row values. No rows were changed.' && !$r['audit'], $brief($r));

// --- field_status --------------------------------------------------------------------------------------------
$r1 = $run($bodies['field_status'], null, array('colcnt' => 1, 'admin' => true));
$r2 = $run($bodies['field_status'], null, array('colcnt' => 0));
$r3 = $run($bodies['field_status'], null, array('colerr' => true));
$colSql = ''; foreach ($r1['q'] as $q) if (strpos($q[0], 'ALL_TAB_COLUMNS') !== false) $colSql = $q[0];
A('S-status', $r1['j'] === array('status' => 'success', 'ready' => true, 'known' => true, 'can_install' => true, 'cols_ready' => false)   // (2026-12-28, ncols) cols_ready: for a second Notes column
    && $r2['j']['ready'] === false && $r2['j']['can_install'] === false && $r3['j']['known'] === false && $r3['j']['ready'] === false
    && strpos($colSql, "OWNER = SYS_CONTEXT('USERENV', 'CURRENT_SCHEMA')") !== false && strpos($colSql, "COLUMN_NAME = 'FIELD_VALUE'") !== false,
    json_encode(array($r1['j'], $r2['j'], $r3['j'], $colSql)));

// --- T: the toggles read -------------------------------------------------------------------------------------
$TG = $bodies['toggles'];
$togRows = array(array('TOGGLE_KEY' => 'done', 'ROW_KEY' => 'A', 'UPDATED_BY' => 'pat', 'UPDATED_AT' => '2026-11-10 08:00:00'));
$fRows = array(array('TOGGLE_KEY' => 'status', 'ROW_KEY' => 'A', 'FIELD_VALUE' => 'o2', 'UPDATED_BY' => 'lee', 'UPDATED_AT' => '2026-11-11 09:00:00'),
               array('TOGGLE_KEY' => 'status', 'ROW_KEY' => 'B', 'FIELD_VALUE' => 'o3', 'UPDATED_BY' => 'kim', 'UPDATED_AT' => '2026-11-11 09:30:00'));
$r = $run($TG, null, array('get' => array('report_id' => 'rpt'), 'toggleRows' => $togRows, 'fieldRows' => $fRows, 'used' => array(array('TOGGLE_KEY' => 'done'), array('TOGGLE_KEY' => 'status'))));
A('T-marks', isset($r['j']['toggles']['done']['A']) && $r['j']['toggles']['done']['A'] === array('by' => 'pat', 'at' => '2026-11-10 08:00:00')
    && count($r['j']['toggles']) === 1 && $r['j']['used_keys'] === array('done', 'status'), 'the marks as before: ' . json_encode($r['j']));
$fsql = ''; foreach ($r['q'] as $q) if (strpos($q[0], 'FIELD_VALUE') !== false) $fsql = $q[0];
A('T-fields', isset($r['j']['fields']['status']['B']) && $r['j']['fields']['status']['B'] === array('v' => 'o3', 'by' => 'kim', 'at' => '2026-11-11 09:30:00')
    && count($r['j']['fields']['status']) === 2 && $r['j']['field_ready'] === true && strpos($fsql, 'STATE = 2 ') !== false
    && strpos($fsql, "SUBSTR(ROW_KEY, 1, 1) <> UNISTR('\\2402')") !== false, json_encode(array($r['j'], $fsql)));
$r = $run($TG, null, array('get' => array('report_id' => 'rpt'), 'vo' => vo_with(array('journalFields' => array())), 'toggleRows' => $togRows, 'fieldRows' => $fRows));
$fsql = ''; foreach ($r['q'] as $q) if (strpos($q[0], 'FIELD_VALUE') !== false) $fsql = $q[0];
// (2026-11-17, firstfield) a report with no fields SAVED reads its values too: its first pick list, added on screen and set
// before the save, came back empty at every reload (the cells went blank, a set again "conflicted" with its own author)
A('T-nofields', $fsql !== '' && $r['j']['field_ready'] === true && isset($r['j']['fields']['status']) && count($r['j']['fields']['status']) === 2 && isset($r['j']['toggles']['done']),
    'a report without saved fields still reads the values (its first field, before the save): ' . json_encode($r['j']));
$r = $run($TG, null, array('get' => array('report_id' => 'rpt'), 'toggleRows' => $togRows, 'noColumn' => true));
A('T-nocolumn', $r['j']['status'] === 'success' && $r['j']['field_ready'] === false && $r['j']['fields'] === array() && isset($r['j']['toggles']['done']['A']), json_encode($r['j']));

// (2026-12-23, ntsweep) T-stream: marks and values are written out as they are read - 150,000 values held the request's whole memory
// (HTTP 500, no mark or value for anyone) - by column, and the answer is the same JSON
$r = $run($TG, null, array('get' => array('report_id' => 'rpt'), 'toggleRows' => $togRows, 'fieldGen' => 150000));
$each = isset($GLOBALS['EACH']) ? $GLOBALS['EACH'] : array(); $gm = isset($GLOBALS['GEN_MEM']) ? $GLOBALS['GEN_MEM'] : null;
A('T-stream', count($each) === 2 && strpos($each[0], 'ORDER BY TOGGLE_KEY') !== false && strpos($each[1], 'ORDER BY TOGGLE_KEY') !== false && $gm !== null && $gm < 24000000
    && isset($r['j']['fields']['status']['K149999']) && $r['j']['fields']['status']['K149999']['v'] === str_repeat('x', 100) . '149999' && count($r['j']['fields']['status']) === 150000
    && $r['j']['field_ready'] === true && isset($r['j']['toggles']['done']['A']), 'streamed reads ' . count($each) . ', memory while reading 150,000 values ' . json_encode($gm));
$two = array($fRows[0], $fRows[1], array('TOGGLE_KEY' => 'zcol', 'ROW_KEY' => '123', 'FIELD_VALUE' => "x \"q\" \u{1F600} \u{e9}", 'UPDATED_BY' => 'lee', 'UPDATED_AT' => null));
$r = $run($TG, null, array('get' => array('report_id' => 'rpt'), 'fieldRows' => $two));
A('T-stream-shape', ($r['j']['toggles'] ?? null) === array() && array_keys($r['j']['fields'] ?? array()) === array('status', 'zcol') && count($r['j']['fields']['status']) === 2
    && ($r['j']['fields']['zcol']['123'] ?? null) === array('v' => "x \"q\" \u{1F600} \u{e9}", 'by' => 'lee', 'at' => null) && ($r['j']['fields_failed'] ?? null) === false, json_encode($r['j']));
$r = $run($TG, null, array('get' => array('report_id' => 'rpt'), 'toggleRows' => $togRows, 'fieldRows' => $fRows, 'eachFail' => true));
A('T-stream-fail', ($r['j']['status'] ?? '') === 'success' && ($r['j']['fields'] ?? null) === array() && ($r['j']['fields_failed'] ?? null) === true && isset($r['j']['toggles']['done']['A']),
    'a read that breaks off half way sends no value, and says it failed: ' . json_encode($r['j']));

// --- H: history ----------------------------------------------------------------------------------------------
$HB = $bodies['history'];
$aud = function ($action, $after, $by, $ts) { return array('ACTION' => $action, 'AFT' => json_encode($after), 'USER_ID' => $by, 'TS' => $ts); };
$rows = array(
    $aud('JOURNAL_FIELD', array('bulk' => true, 'toggle_key' => 'status', 'row_count' => 2, 'changes' => array(array('row_key' => 'Z', 'from' => null, 'to' => 'o1'), array('row_key' => 'P-1', 'from' => 'o2', 'to' => 'o3')),
        'option_labels' => array('o1' => 'Not started', 'o2' => 'Waiting', 'o3' => 'Done')), 'pat', '2026-11-11 12:00:00'),
    $aud('JOURNAL_FIELD', array('row_key' => 'P-1', 'toggle_key' => 'status', 'from' => null, 'to' => 'o2', 'option_labels' => array('o2' => 'Waiting')), 'lee', '2026-11-11 09:00:00'),
    $aud('JOURNAL_FIELD', array('row_key' => 'P-1', 'toggle_key' => 'other', 'from' => null, 'to' => 'o1'), 'lee', '2026-11-11 08:00:00'),
    $aud('JOURNAL_FIELD', array('row_key' => 'P-2', 'toggle_key' => 'status', 'from' => null, 'to' => 'o1'), 'lee', '2026-11-11 08:00:00'),
    $aud('JOURNAL_TOGGLE', array('row_key' => 'P-1', 'toggle_key' => 'status', 'state' => 1), 'kim', '2026-11-11 07:00:00'),
    $aud('JOURNAL_TOGGLE', array('row_key' => 'P-1', 'toggle_key' => 'done', 'state' => 1), 'kim', '2026-11-10 07:00:00'),
    $aud('JOURNAL_TOGGLE', array('bulk' => true, 'toggle_key' => 'done', 'state' => 0, 'row_keys' => array('X', 'P-1')), 'pat', '2026-11-10 09:00:00'));
$r = $run($HB, null, array('action' => 'toggle_history', 'fieldHistory' => true, 'get' => array('report_id' => 'rpt', 'row_key' => 'P-1', 'toggle_key' => 'status'), 'auditRows' => $rows));
$hsql = ''; foreach ($r['q'] as $q) if (strpos($q[0], 'PENUMBRA_AUDIT') !== false && strpos($q[0], 'JOURNAL_REKEY') === false) $hsql = $q[0];
$ev = isset($r['j']['events']) ? $r['j']['events'] : array();
A('H-field-sql', strpos($hsql, "ACTION = 'JOURNAL_FIELD'") !== false, $hsql);
// (2026-12-23, ntsweep) H-key-sql: the database picks THIS column's changes (the newest 500 were taken over every column of the row, so
// on a row whose other columns change often this one's history went missing); 'done' keeps the marks recorded before columns had keys
$hb = array(); foreach ($r['q'] as $q) if ($q[0] === $hsql) $hb = $q[1];
$r2 = $run($HB, null, array('action' => 'toggle_history', 'get' => array('report_id' => 'rpt', 'row_key' => 'P-1', 'toggle_key' => 'done'), 'auditRows' => $rows));
$hsql2 = ''; $hb2 = array(); foreach ($r2['q'] as $q) if (strpos($q[0], 'PENUMBRA_AUDIT') !== false && strpos($q[0], 'JOURNAL_REKEY') === false) { $hsql2 = $q[0]; $hb2 = $q[1]; }
A('H-key-sql', strpos($hsql, 'AND (INSTR("AFTER", :tkn) > 0)') !== false && ($hb[':tkn'] ?? null) === '"toggle_key":"status"'
    && strpos($hsql2, 'AND (INSTR("AFTER", :tkn) > 0 OR INSTR("AFTER", \'"toggle_key"\') = 0)') !== false && ($hb2[':tkn'] ?? null) === '"toggle_key":"done"', $hsql . ' / ' . $hsql2);
$r2 = $run($HB, null, array('action' => 'toggle_history', 'fieldHistory' => true, 'get' => array('report_id' => 'rpt', 'row_key' => 'P-1', 'toggle_key' => 'status'), 'auditFail' => true));
A('H-read-fail', ($r2['j']['status'] ?? '') === 'error' && ($r2['j']['message'] ?? '') !== '', 'a history that could not be read is an error, not "no changes": ' . json_encode($r2['j']));
A('H-field-single', count($ev) === 2 && $ev[1] === array('by' => 'lee', 'at' => '2026-11-11 09:00:00', 'from' => null, 'to' => 'o2', 'from_label' => null, 'to_label' => 'Waiting', 'bulk' => false),
    json_encode($ev));
A('H-field-bulk', isset($ev[0]) && $ev[0] === array('by' => 'pat', 'at' => '2026-11-11 12:00:00', 'from' => 'o2', 'to' => 'o3', 'from_label' => 'Waiting', 'to_label' => 'Done', 'bulk' => true),
    json_encode($ev));
// (2026-11-17, samemove) the row's marks were moved "by the same values" when the key columns changed (the move maps P-1 to
// itself): a change recorded under the OLD key columns is this row's - it was dropped, and the popover said "No changes"
$smRows = array($aud('JOURNAL_FIELD', array('row_key' => 'P-1', 'toggle_key' => 'status', 'from' => null, 'to' => 'o2', 'key_cols' => array('PROTOCOL NO.')), 'lee', '2026-11-01 09:00:00'));
$smMove = array(array('AFT' => json_encode(array('from_cols' => array('PROTOCOL NO.'), 'to_cols' => array('ID'), 'marks' => 1, 'notes' => 0, 'moved' => array('P-1' => 'P-1')))));
$r = $run($HB, null, array('action' => 'toggle_history', 'fieldHistory' => true, 'get' => array('report_id' => 'rpt', 'row_key' => 'P-1', 'toggle_key' => 'status'), 'auditRows' => $smRows, 'rekeyRows' => $smMove));
$ev = isset($r['j']['events']) ? $r['j']['events'] : array();
A('H-samemove', count($ev) === 1 && ($ev[0]['to'] ?? null) === 'o2', 'a same-values move keeps the row\'s older history: ' . json_encode($r['j']));
$r = $run($HB, null, array('action' => 'toggle_history', 'fieldHistory' => true, 'get' => array('report_id' => 'rpt', 'row_key' => 'P-1', 'toggle_key' => 'status'), 'auditRows' => $smRows));
A('H-samemove-none', isset($r['j']['events']) && count($r['j']['events']) === 0, 'without the move, another key\'s same value stays another row\'s: ' . json_encode($r['j']));
$r = $run($HB, null, array('action' => 'toggle_history', 'get' => array('report_id' => 'rpt', 'row_key' => 'P-1', 'toggle_key' => 'done'), 'auditRows' => $rows));
$ev = isset($r['j']['events']) ? $r['j']['events'] : array();
A('H-toggle', $ev === array(array('by' => 'kim', 'at' => '2026-11-10 07:00:00', 'state' => 1, 'bulk' => false), array('by' => 'pat', 'at' => '2026-11-10 09:00:00', 'state' => 0, 'bulk' => true)),
    'the toggle\'s history as before: ' . json_encode($ev));

A('H-route', strpos($mj, "    \$fieldHistory = (\$action === 'field_history');
    if (\$fieldHistory) \$action = 'toggle_history';
    if (\$action === 'toggle_history') {
") !== false,
    'field_history runs through toggle_history, whose if line stays as it was');

// --- I: install ------------------------------------------------------------------------------------------------
$stm = journalInstallStatements(true, false);
$stq = journalInstallStatements(true, true);
A('I-create', isset($stm['toggle_table']) && strpos($stm['toggle_table'], "    STATE NUMBER(1) DEFAULT 0 NOT NULL,\n    FIELD_VALUE VARCHAR2(1000 BYTE),\n") !== false,
    isset($stm['toggle_table']) ? $stm['toggle_table'] : 'none');
A('I-alter', isset($stm['toggle_field_alter'], $stq['toggle_field_alter']) && $stm['toggle_field_alter'] === 'ALTER TABLE PENUMBRA_JOURNAL_TOGGLE ADD (FIELD_VALUE VARCHAR2(1000 BYTE))'
    && $stq['toggle_field_alter'] === 'ALTER TABLE NC_REPORTING.PENUMBRA_JOURNAL_TOGGLE ADD (FIELD_VALUE VARCHAR2(1000 BYTE))', json_encode(isset($stm['toggle_field_alter']) ? $stm['toggle_field_alter'] : null));
$ib = $bodies['install'];
A('I-run', strpos($ib, "\$runStmt('toggle_field_alter', \$stmts['toggle_field_alter']);") !== false
    && strpos($ib, "COLUMN_NAME = 'FIELD_VALUE'") !== false, 'the install runs the ALTER and checks the column');
A('I-early', strpos($ib, "&& in_array('PENUMBRA_JOURNAL_TOGGLE', \$inSchema, true) && \$hasField\n                && \$hasAttach && \$hasParent\n") !== false, 'the early return waits for the column');

// --- K / P / X ---------------------------------------------------------------------------------------------------
$kb = $bodies['rekey'];
A('K-left', strpos($kb, "STATE = \" . JOURNAL_FIELD_STATE . \" AND SUBSTR(ROW_KEY, 1, :ln) = :tag\"") !== false && strpos($kb, "'left_fields' => \$left['fields']") !== false,
    'rekey counts the values left under the old key');
A('P-purge', strpos($pr, "DELETE FROM PENUMBRA_AUDIT WHERE REPORT_ID = :id AND ACTION IN ('JOURNAL_TOGGLE', 'JOURNAL_FIELD')") !== false, 'clearing toggles clears the fields\' history');
A('X-no-ne0', !preg_match('/STATE\s*(<>|!=|>)\s*0/', $mj), 'no read takes STATE <> 0 (the filing marker is STATE 9)');
A('X-state2', JOURNAL_FIELD_STATE === 2 && strpos($mj, "define('JOURNAL_FIELD_STATE', 2);") !== false, 'a field row is STATE 2');

// --- D: date columns (2026-11-12, DATE_SPEC.md) -----------------------------------------------------------------
// A date column is a field of type 'date': a label, no options, a value that is one calendar day (ISO). Its saved
// type holds for everyone (an editor too); a pick list keeps its option ids.
$DATE = array('key' => 'due', 'type' => 'date', 'label' => 'Due', 'oldLabels' => array('Deadline'));
$vod = function ($extra = array()) use ($DATE) { $vo = vo_with($extra); $vo['journalFields'][] = $DATE; return $vo; };
$f = $flagsOf($vod());
A('D-fields', isset($f['fields']['due'], $f['fields']['status']) && $f['fields']['due'] === array('type' => 'date', 'label' => 'Due', 'options' => array())
    && $f['fields']['status']['type'] === 'pick', json_encode(isset($f['fields']) ? $f['fields'] : null));
$f = $flagsOf(vo_with(array('journalFields' => array(array('key' => 'due', 'type' => 'date')))));
A('D-label-default', isset($f['fields']['due']['label']) && $f['fields']['due']['label'] === 'Due', json_encode(isset($f['fields']) ? $f['fields'] : null));
// (2026-12-19) The value check passes any field's shape (TX-values); a SAVED date column takes a day the calendar has,
// ISO, 1900 to 2100 (journalFieldWriteRefusal). Each value: through both, as set_field takes it.
$dv = array(array('2026-11-21', true), array('2024-02-29', true), array('1900-01-01', true), array('2100-12-31', true),
            array('2026-02-29', false), array('2026-02-30', false), array('2026-04-31', false), array('2026-13-01', false), array('2026-00-10', false),
            array('1899-12-31', false), array('2101-01-01', false), array('2026-1-5', false), array('26-11-21', false), array('2026-11-21 ', false),
            array('21-NOV-26', false), array('2026-11-21T00:00', false), array('o3', false));
$bad = array();
foreach ($dv as $vv) {
    $shape = journalFieldValueOf($vv[0]);
    $ok = ($shape === $vv[0]) && $refuse($vod(), 'due', array($vv[0])) === null;
    if ($ok !== $vv[1]) $bad[] = json_encode($vv[0]) . ' -> ' . json_encode(array($shape, $ok));
}
A('D-values', !$bad, $bad ? implode('; ', $bad) : 'all ' . count($dv) . ' as expected');
$w1 = $refuse($vod(), 'due', array('2026-11-21'));
$w7 = $refuse($vod(), 'due', array(null, '2026-11-28'));
A('D-write-reader', $w1 === null && $w7 === null, 'a reader sets and clears a saved date column: ' . json_encode(array($w1, $w7)));
$w2 = $refuse($vod(), 'due', array('o1'));
$w3 = $refuse($vod(), 'status', array('2026-11-21'));
A('D-write-shape', is_string($w2) && strpos($w2, 'not a date') !== false && is_string($w3) && strpos($w3, 'options') !== false,
    'an option id on a date column, a day on a pick list: ' . json_encode(array($w2, $w3)));
$w4 = $refuse($vod(), 'status', array('2026-11-21'), true);
$w5 = $refuse($vod(), 'due', array('o1'), true);
$w6 = $refuse($vod(), 'next', array('2026-11-21'), true);
A('D-write-editor', is_string($w4) && is_string($w5) && $w6 === null,
    'an editor too is held to a SAVED field\'s type; a column added on screen is open: ' . json_encode(array($w4, $w5, $w6)));
$w = $refuse($vod(array('journalEnabled' => false)), 'due', array('o1'), false, true);
A('D-write-enc', $w === null, 'an encrypted state: the shape alone, checked before: ' . json_encode($w));

$oneD = array_merge($one, array('toggle_key' => 'due', 'value' => '2026-11-21'));
$r = $run($SF, $oneD, array('vo' => $vod(), 'cur' => array(null), 'after' => $cur(2, '2026-11-21', 'kim', '2026-11-12 10:00:00')));
$m = $merges($r);
$b = $m ? $m[0]['binds'] : array();
$au = $r['audit'] ? $r['audit'][0] : null;
A('D-set', count($m) === 1 && $b[':v'] === '2026-11-21' && $b[':v4'] === '2026-11-21' && $b[':st'] === 2 && $b[':tk'] === 'due'
    && $r['tx'] === array('commit') && $r['j']['status'] === 'success' && $r['j']['v'] === '2026-11-21'
    && $au && $au['action'] === 'JOURNAL_FIELD' && $au['after']['to'] === '2026-11-21' && $au['after']['from'] === null
    && $au['after']['label'] === 'Due' && !isset($au['after']['option_labels']), json_encode($b) . ' ' . $brief($r));
$r = $run($SF, array_merge($oneD, array('value' => '2026-02-30')), array('vo' => $vod(), 'cur' => array(null)));
A('D-set-bad', !$merges($r) && isset($r['j']['status']) && $r['j']['status'] === 'error' && strpos((string)$r['j']['message'], 'not a date') !== false, $brief($r));   // (2026-12-19) the date column's own rule says it
$r = $run($SF, array_merge($oneD, array('value' => 'o2')), array('vo' => $vod(), 'cur' => array(null)));
A('D-set-wrongtype', !$merges($r) && isset($r['j']['status']) && $r['j']['status'] === 'error' && strpos((string)$r['j']['message'], 'not a date') !== false, $brief($r));
$r = $run($SF, array_merge($oneD, array('value' => '2026-11-28', 'prev' => '2026-11-21')), array('vo' => $vod(), 'cur' => array($cur(2, '2026-11-14', 'lee', '2026-11-12 09:00:00'))));
A('D-conflict', !$merges($r) && !empty($r['j']['conflict']) && $r['j']['v'] === '2026-11-14' && $r['j']['by'] === 'lee', $brief($r));
$bulkD = array('report_id' => 'rpt', 'toggle_key' => 'due', 'values' => array('A' => '2026-11-21', 'B' => '2026-11-21', 'C' => null), 'key_cols' => array('ID'));
$r = $run($SB, $bulkD, array('vo' => $vod(), 'curRows' => array(array('ROW_KEY' => 'A', 'STATE' => 2, 'FIELD_VALUE' => '2026-11-21'),
    array('ROW_KEY' => 'B', 'STATE' => 2, 'FIELD_VALUE' => '2026-11-14'), array('ROW_KEY' => 'C', 'STATE' => 2, 'FIELD_VALUE' => '2026-12-01'))));
$m = $merges($r);
$keys = array(); foreach ($m as $x) $keys[] = $x['binds'][':rk'] . '=' . $x['binds'][':v'];
A('D-bulk', $keys === array('B=2026-11-21', 'C=') && $r['tx'] === array('commit') && $r['j']['count'] === 2 && $r['j']['skipped'] === 1
    && $r['j']['changed'] === array(array('row_key' => 'B', 'prev' => '2026-11-14'), array('row_key' => 'C', 'prev' => '2026-12-01')), json_encode($keys) . ' ' . $brief($r));
$TGd = $bodies['toggles'];
$r = $run($TGd, null, array('get' => array('report_id' => 'rpt'), 'vo' => vo_with(array('journalFields' => array($DATE))),
    'fieldRows' => array(array('TOGGLE_KEY' => 'due', 'ROW_KEY' => 'A', 'FIELD_VALUE' => '2026-11-21', 'UPDATED_BY' => 'kim', 'UPDATED_AT' => '2026-11-12 09:30:00'))));
A('D-read', isset($r['j']['fields']['due']['A']) && $r['j']['fields']['due']['A']['v'] === '2026-11-21',
    'a report whose only field is a date column reads its values: ' . json_encode(isset($r['j']['fields']) ? $r['j']['fields'] : $r['j']));

// --- TX: text columns (2026-12-19, TEXT_LOOKUP_SPEC.md part A) -------------------------------------------------------
// A text column is a field of type 'text': a label, no options, a value that is one line of text. Its shape (the value
// check, before the report is read): valid UTF-8, at most 1,000 bytes, no control character but one U+001F, no line or
// paragraph separator, no space at either end. Its own rule (the write check, for a SAVED text column, an editor too):
// no U+001F (a Lookup's, part B: LK-*), at most 500 characters.
$TEXT = array('key' => 'nextstep', 'type' => 'text', 'label' => 'Next step', 'oldLabels' => array('Todo'));
$vot = function ($extra = array()) use ($TEXT) { $vo = vo_with($extra); $vo['journalFields'][] = $TEXT; return $vo; };
$f = $flagsOf($vot());
A('TX-fields', isset($f['fields']['nextstep'], $f['fields']['status']) && $f['fields']['nextstep'] === array('type' => 'text', 'label' => 'Next step', 'options' => array())
    && $f['fields']['status']['type'] === 'pick', json_encode(isset($f['fields']) ? $f['fields'] : null));
$f = $flagsOf(vo_with(array('journalFields' => array(array('key' => 'nextstep', 'type' => 'text'), array('key' => 'done', 'type' => 'text', 'label' => 'Clash')))));
A('TX-label-default', isset($f['fields']['nextstep']['label']) && $f['fields']['nextstep']['label'] === 'Next step' && !isset($f['fields']['done']),
    'no label: "Next step"; a toggle\'s key stays the toggle\'s: ' . json_encode(isset($f['fields']) ? $f['fields'] : null));
$e500 = str_repeat("\xC3\xA9", 500);                 // 500 characters, 1,000 bytes
$emo = "\xF0\x9F\x98\x80";                           // one character, 4 bytes
$tv = array(
    array('Call the PI on Monday', true), array("R\xC3\xA9union \xE2\x80\x94 3 pm", true), array('o1', true), array('2026-02-30', true),
    array("a\x1Fb", true), array('@@HTML <b>x</b>', true), array('a  b', true), array(str_repeat('a', 1000), true), array($e500, true),
    array(str_repeat($emo, 250), true), array("a\xE2\x80\x8Bb", true),
    array(str_repeat('a', 1001), false), array($e500 . 'a', false), array(str_repeat($emo, 251), false),
    array("a\x1Fb\x1Fc", false), array("a\tb", false), array("a\nb", false), array("a\rb", false), array("a\x00b", false), array("a\x7Fb", false),
    array("a\xC2\x85b", false), array("a\xE2\x80\xA8b", false), array("a\xE2\x80\xA9b", false), array("a\xC3\x28b", false), array("\xC3", false),
    array("\xED\xA0\x80", false), array(' a', false), array('a ', false), array("a\xC2\xA0", false), array("\xE3\x80\x80a", false), array(' ', false));
$bad = array();
foreach ($tv as $vv) {
    $got = journalFieldValueOf($vv[0]);
    if (($got === $vv[0]) !== $vv[1] || ($got !== $vv[0] && $got !== false)) $bad[] = substr(bin2hex($vv[0]), 0, 24) . ' -> ' . var_export($got === false ? false : 'kept', true);
}
A('TX-values', !$bad, $bad ? implode('; ', $bad) : 'all ' . count($tv) . ' as expected');
$w1 = $refuse($vot(), 'nextstep', array('Call the PI on Monday'));
$w2 = $refuse($vot(), 'nextstep', array(null, 'o1', '2026-02-30', $e500, str_repeat($emo, 250)));
A('TX-write-reader', $w1 === null && $w2 === null, 'a reader sets and clears a saved text column, any text up to 500 characters: ' . json_encode(array($w1, $w2)));
$w1 = $refuse($vot(), 'nextstep', array($e500 . 'a'));
$w2 = $refuse($vot(), 'nextstep', array(str_repeat('b', 501)), true);
A('TX-write-long', is_string($w1) && strpos($w1, 'longer than Next step can hold (500 characters)') !== false && is_string($w2) && strpos($w2, '500 characters') !== false,
    '501 characters, an editor too: ' . json_encode(array($w1, $w2)));
$w1 = $refuse($vot(), 'nextstep', array("a\x1Fb"));
$w2 = $refuse($vot(), 'nextstep', array("a\x1Fb"), true);
A('TX-write-unit', is_string($w1) && strpos($w1, 'not text') !== false && is_string($w2), 'U+001F is a Lookup\'s, never a text\'s: ' . json_encode(array($w1, $w2)));
$w1 = $refuse($vot(), 'status', array('Call the PI'), true);
$w2 = $refuse($vod(), 'due', array('Call the PI'), true);
$w3 = $refuse($vot(), 'next2', array('Call the PI'), true);
$w4 = $refuse($vot(), 'next2', array('Call the PI'));
A('TX-write-shape', is_string($w1) && strpos($w1, 'options') !== false && is_string($w2) && strpos($w2, 'not a date') !== false && $w3 === null && is_string($w4),
    'text on a saved pick list or date column, an editor too; a column added on screen: an editor\'s, not a reader\'s: ' . json_encode(array($w1, $w2, $w3, $w4)));
$w = $refuse($vot(array('journalEnabled' => false)), 'nextstep', array('x'));
A('TX-write-off', is_string($w) && strpos($w, 'off') !== false, json_encode($w));

$tx = "Call the PI \xE2\x80\x94 R\xC3\xA9union";
$oneT = array_merge($one, array('toggle_key' => 'nextstep', 'value' => $tx));
$r = $run($SF, $oneT, array('vo' => $vot(), 'cur' => array(null), 'after' => $cur(2, $tx, 'kim', '2026-12-19 10:00:00')));
$m = $merges($r);
$b = $m ? $m[0]['binds'] : array();
$au = $r['audit'] ? $r['audit'][0] : null;
A('TX-set', count($m) === 1 && $b[':v'] === $tx && $b[':v4'] === $tx && $b[':st'] === 2 && $b[':tk'] === 'nextstep'
    && $r['tx'] === array('commit') && $r['j']['status'] === 'success' && $r['j']['v'] === $tx
    && $au && $au['action'] === 'JOURNAL_FIELD' && $au['after']['to'] === $tx && $au['after']['from'] === null
    && $au['after']['label'] === 'Next step' && !isset($au['after']['option_labels']), json_encode($b) . ' ' . $brief($r));
$r = $run($SF, array_merge($oneT, array('value' => str_repeat('b', 501))), array('vo' => $vot(), 'cur' => array(null)));
A('TX-set-long', !$merges($r) && isset($r['j']['status']) && $r['j']['status'] === 'error' && strpos((string)$r['j']['message'], '500 characters') !== false && !$r['audit'], $brief($r));
$r = $run($SF, array_merge($oneT, array('value' => "Call\nthe PI")), array('vo' => $vot(), 'cur' => array(null)));
A('TX-set-bad', !$merges($r) && $r['code'] === 400 && !$r['q'] && isset($r['j']['status']) && $r['j']['status'] === 'error', 'a line break: refused before anything is read ' . $brief($r));
$r = $run($SF, array_merge($oneT, array('value' => 'Email the PI', 'prev' => 'Call the PI')), array('vo' => $vot(), 'cur' => array($cur(2, 'Wait for the PI', 'lee', '2026-12-19 09:00:00'))));
A('TX-conflict', !$merges($r) && !empty($r['j']['conflict']) && $r['j']['v'] === 'Wait for the PI' && $r['j']['by'] === 'lee', $brief($r));
$r = $run($SF, array_merge($oneT, array('value' => 'Wait for the PI', 'prev' => 'Wait for the PI')), array('vo' => $vot(), 'cur' => array($cur(2, 'Wait for the PI'))));
A('TX-unchanged', !$merges($r) && !empty($r['j']['unchanged']) && $r['j']['v'] === 'Wait for the PI' && !$r['audit'], $brief($r));
$bulkT = array('report_id' => 'rpt', 'toggle_key' => 'nextstep', 'values' => array('A' => 'Call the PI', 'B' => 'Call the PI', 'C' => null), 'key_cols' => array('ID'));
$r = $run($SB, $bulkT, array('vo' => $vot(), 'curRows' => array(array('ROW_KEY' => 'A', 'STATE' => 2, 'FIELD_VALUE' => 'Call the PI'),
    array('ROW_KEY' => 'B', 'STATE' => 2, 'FIELD_VALUE' => 'Wait'), array('ROW_KEY' => 'C', 'STATE' => 2, 'FIELD_VALUE' => "Filed \xE2\x80\x94 done"))));
$m = $merges($r);
$keys = array(); foreach ($m as $x) $keys[] = $x['binds'][':rk'] . '=' . $x['binds'][':v'];
A('TX-bulk', $keys === array('B=Call the PI', 'C=') && $r['tx'] === array('commit') && $r['j']['count'] === 2 && $r['j']['skipped'] === 1
    && $r['j']['changed'] === array(array('row_key' => 'B', 'prev' => 'Wait'), array('row_key' => 'C', 'prev' => "Filed \xE2\x80\x94 done")), json_encode($keys) . ' ' . $brief($r));
$r = $run($SB, array_merge($bulkT, array('values' => array('A' => 'ok', 'B' => str_repeat('b', 501)))), array('vo' => $vot(), 'curRows' => array()));
A('TX-bulk-long', !$merges($r) && isset($r['j']['status']) && $r['j']['status'] === 'error' && strpos((string)$r['j']['message'], '500 characters') !== false && !$r['audit'], $brief($r));
$r = $run($TGd, null, array('get' => array('report_id' => 'rpt'), 'vo' => vo_with(array('journalFields' => array($TEXT))),
    'fieldRows' => array(array('TOGGLE_KEY' => 'nextstep', 'ROW_KEY' => 'A', 'FIELD_VALUE' => '<b>Call</b> & "PI"', 'UPDATED_BY' => 'kim', 'UPDATED_AT' => '2026-12-19 09:30:00'))));
A('TX-read', isset($r['j']['fields']['nextstep']['A']) && $r['j']['fields']['nextstep']['A']['v'] === '<b>Call</b> & "PI"',
    'a report whose only field is a text column reads its values as stored (the page escapes them): ' . json_encode(isset($r['j']['fields']) ? $r['j']['fields'] : $r['j']));

// --- LK: lookup columns (2026-12-19, TEXT_LOOKUP_SPEC.md part B) -----------------------------------------------------
// A lookup column is a field of type 'lookup': a label (no label: "Reviewer"), the source it looks up from (an autofill=
// text; anything else: none) and strict, no options. Its value is a label typed or picked, or the lookup's ID, U+001F,
// the label picked (8.1). The value check holds the two parts: neither empty, no space next to the U+001F, the ID at most
// 200 bytes, the two within FIELD_VALUE's 1,000 bytes. The write check, for a SAVED lookup column, an editor too, holds
// the label to 500 characters, the ID not counted. Whether a value came from the list (strict, TL4) is the page's to say:
// a reader's typed label is written on a strict column too.
$LOOK = array('key' => 'reviewer', 'type' => 'lookup', 'label' => 'Reviewer', 'source' => "FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID", 'strict' => true,
              'fromPrompt' => 'PI Name', 'oldLabels' => array('Owner'));
$vol = function ($extra = array()) use ($LOOK) { $vo = vo_with($extra); $vo['journalFields'][] = $LOOK; return $vo; };
$f = $flagsOf($vol());
A('LK-fields', isset($f['fields']['reviewer'], $f['fields']['status']) && $f['fields']['reviewer'] === array('type' => 'lookup', 'label' => 'Reviewer',
    'options' => array(), 'source' => "FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID", 'strict' => true) && $f['fields']['status']['type'] === 'pick',
    json_encode(isset($f['fields']) ? $f['fields'] : null));
$f = $flagsOf(vo_with(array('journalFields' => array(
    array('key' => 'owner', 'type' => 'lookup', 'autofill' => 'PEOPLE.NAME', 'source' => array('PEOPLE.NAME'), 'strict' => 0),
    array('key' => 'done', 'type' => 'lookup', 'label' => 'Clash', 'source' => 'PEOPLE.NAME'),
    array('key' => 'later', 'type' => 'multi', 'label' => 'Later type')))));
A('LK-label-default', isset($f['fields']['owner']) && $f['fields']['owner'] === array('type' => 'lookup', 'label' => 'Reviewer', 'options' => array(), 'source' => '', 'strict' => false)
    && !isset($f['fields']['done']) && !isset($f['fields']['later']),
    'no label: "Reviewer"; a source that is not text: none; a toggle\'s key stays the toggle\'s; a type this build does not know is skipped: '
    . json_encode(isset($f['fields']) ? $f['fields'] : null));
$i200 = str_repeat('i', 200);
$lv = array(
    array("001234\x1FSmith, Jane", true), array('Smith, Jane', true), array("00 12\x1FSmith Jane", true), array("\xC3\xA9\x1F\xC3\xA9", true),
    array("ID\x1F@@HTML <b>x</b>", true), array($i200 . "\x1F" . str_repeat('a', 799), true),
    array("\x1FSmith, Jane", false), array("001234\x1F", false), array("\x1F", false), array("001234 \x1FSmith", false), array("001234\x1F Smith", false),
    array("001234\xC2\xA0\x1FSmith", false), array("001234\x1F\xE3\x80\x80Smith", false), array($i200 . "i\x1FSmith", false),
    array($i200 . "\x1F" . str_repeat('a', 800), false), array("001234\x1FSmith\x1FJane", false));
$bad = array();
foreach ($lv as $vv) {
    $got = journalFieldValueOf($vv[0]);
    if (($got === $vv[0]) !== $vv[1] || ($got !== $vv[0] && $got !== false)) $bad[] = substr(bin2hex($vv[0]), 0, 24) . ' -> ' . var_export($got === false ? false : 'kept', true);
}
A('LK-values', !$bad, $bad ? implode('; ', $bad) : 'all ' . count($lv) . ' as expected');
// (2026-12-30, lkbounds: the lookup security review's #6, TEXT_LOOKUP_SPEC.md 8.1) a NEW pick's ID is identifier-safe printable text: no
// markup (< > " `), nothing that does not show, no space but the plain one. The label is text and holds any of these. What a
// row holds already is read as stored.
$idOk = array('001234', 'jsmith', 'JD-00012/B', 'A&B', "O'Brien, Pat", 'j.smith+x@ncsu.edu', 'NCSU\\jsmith', '00 12', "Jos\u{e9} Ruiz", "e\u{301}7", "\u{674e}\u{660e}", '#1 (50%) = {a|b}~^*!?;:$_[2]', '-', '0');
$idBad = array('x<b>', '<', 'a>b', 'a"b', 'a`b', "0012\u{200b}34", "0012\u{feff}34", "\u{200b}001234", "001234\u{ad}", "0012\u{a0}34", "0012\u{3000}34", "0012\u{2009}34", "00\u{2060}12",
    "00\u{200d}12", "00\u{3164}12", "00\u{2800}12", "00\u{fe0f}12", "00\u{e0041}12", "00\u{200f}12");
$bad = array();
foreach ($idOk as $x) if (journalFieldValueOf($x . "\x1FSmith, Jane") !== $x . "\x1FSmith, Jane") $bad[] = 'refused ' . json_encode($x);
foreach ($idBad as $x) if (journalFieldValueOf($x . "\x1FSmith, Jane") !== false) $bad[] = 'taken ' . json_encode($x);
foreach (array('x<b> "y" `z`', "Zo\u{eb}\u{a0}Lee", "a\u{200d}b") as $x) if (journalFieldValueOf("001234\x1F" . $x) !== "001234\x1F" . $x || journalFieldValueOf($x) !== $x) $bad[] = 'the label ' . json_encode($x);
A('LK-id', !$bad, $bad ? implode('; ', $bad) : count($idOk) . ' IDs taken, ' . count($idBad) . ' refused; a label with the same characters stays');
$bad = array();
foreach (array_diff_key($idBad, array()) as $x) if (journalFieldValueOf($x . "\x1FSmith, Jane", true) !== $x . "\x1FSmith, Jane") $bad[] = json_encode($x);
A('LK-id-held', !$bad, $bad ? 'not read as stored: ' . implode('; ', $bad) : 'a held value is read as stored, whatever its ID');
$w1 = $refuse($vol(), 'reviewer', array("001234\x1FSmith, Jane"));
$w2 = $refuse($vol(), 'reviewer', array(null, 'Typed by hand', $e500, $i200 . "\x1F" . str_repeat('a', 500)));
A('LK-write-reader', $w1 === null && $w2 === null,
    'a reader sets and clears a saved lookup column: a pick with its ID, a label typed (a strict column too: the page says), 500 characters, the ID not counted: '
    . json_encode(array($w1, $w2)));
$w1 = $refuse($vol(), 'reviewer', array(str_repeat('a', 501)));
$w2 = $refuse($vol(), 'reviewer', array("001234\x1F" . str_repeat('b', 501)), true);
A('LK-write-long', is_string($w1) && strpos($w1, 'longer than Reviewer can hold (500 characters)') !== false && is_string($w2) && strpos($w2, '500 characters') !== false,
    'a label of 501 characters, an editor too: ' . json_encode(array($w1, $w2)));
$w1 = $refuse($vol(), 'status', array("001234\x1FSmith"), true);
$w2 = $refuse($vot(), 'nextstep', array("001234\x1FSmith"), true);
$w3 = $refuse($vol(), 'reviewer2', array("001234\x1FSmith"), true);
$w4 = $refuse($vol(), 'reviewer2', array("001234\x1FSmith"));
A('LK-write-shape', is_string($w1) && strpos($w1, 'options') !== false && is_string($w2) && strpos($w2, 'not text') !== false && $w3 === null && is_string($w4),
    'a lookup\'s value on a saved pick list or text column, an editor too; a column added on screen: an editor\'s, not a reader\'s: ' . json_encode(array($w1, $w2, $w3, $w4)));

$lk = "009999\x1FSmith, John";
$oneL = array_merge($one, array('toggle_key' => 'reviewer', 'value' => $lk));
$r = $run($SF, $oneL, array('vo' => $vol(), 'cur' => array(null), 'after' => $cur(2, $lk, 'kim', '2026-12-19 10:00:00')));
$m = $merges($r);
$b = $m ? $m[0]['binds'] : array();
$au = $r['audit'] ? $r['audit'][0] : null;
A('LK-set', count($m) === 1 && $b[':v'] === $lk && $b[':v4'] === $lk && $b[':st'] === 2 && $b[':tk'] === 'reviewer'
    && $r['tx'] === array('commit') && $r['j']['status'] === 'success' && $r['j']['v'] === $lk
    && $au && $au['action'] === 'JOURNAL_FIELD' && $au['after']['to'] === $lk && $au['after']['from'] === null
    && $au['after']['label'] === 'Reviewer' && !isset($au['after']['option_labels']), json_encode($b) . ' ' . $brief($r));
$r = $run($SF, array_merge($oneL, array('prev' => "004321\x1FSmith, John")), array('vo' => $vol(), 'cur' => array($cur(2, "004321\x1FSmith, John")),
    'after' => $cur(2, $lk, 'kim', '2026-12-19 10:00:00')));
$m = $merges($r);
A('LK-twin', count($m) === 1 && $m[0]['binds'][':v'] === $lk && empty($r['j']['unchanged']) && empty($r['j']['conflict'])
    && $r['audit'] && $r['audit'][0]['after']['from'] === "004321\x1FSmith, John" && $r['audit'][0]['after']['to'] === $lk,
    'the same name with another ID is someone else: written, its history from the one to the other ' . $brief($r));
$r = $run($SF, array_merge($oneL, array('value' => "001234\x1F" . str_repeat('b', 501))), array('vo' => $vol(), 'cur' => array(null)));
A('LK-set-long', !$merges($r) && isset($r['j']['status']) && $r['j']['status'] === 'error' && strpos((string)$r['j']['message'], '500 characters') !== false && !$r['audit'], $brief($r));
$r = $run($SF, array_merge($oneL, array('value' => "\x1FSmith, John")), array('vo' => $vol(), 'cur' => array(null)));
A('LK-set-bad', !$merges($r) && $r['code'] === 400 && !$r['q'] && isset($r['j']['status']) && $r['j']['status'] === 'error', 'an ID with no value: refused before anything is read ' . $brief($r));
// (2026-12-30, lkbounds) an ID with markup: not saved, one row or many; a row that holds one is changed and cleared as any other
$mk = "x<b>\x1FSmith, Jane";
$r1 = $run($SF, array_merge($oneL, array('value' => $mk)), array('vo' => $vol(), 'cur' => array(null)));
$r2 = $run($SF, array_merge($oneL, array('prev' => $mk)), array('vo' => $vol(), 'cur' => array($cur(2, $mk)), 'after' => $cur(2, $lk, 'kim', '2026-12-30 10:00:00')));
$r3 = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'reviewer', 'values' => array('A' => "001234\x1FSmith, Jane", 'B' => $mk), 'key_cols' => array('ID')), array('vo' => $vol(), 'curRows' => array()));
$m2 = $merges($r2);
A('LK-set-id', !$merges($r1) && $r1['code'] === 400 && !$r1['q'] && ($r1['j']['status'] ?? '') === 'error' && !$r1['audit']
    && count($m2) === 1 && $m2[0]['binds'][':v'] === $lk && ($r2['j']['status'] ?? '') === 'success' && $r2['audit'] && $r2['audit'][0]['after']['from'] === $mk
    && !$merges($r3) && $r3['code'] === 400 && !$r3['audit'], $brief($r1) . ' / ' . $brief($r2) . ' / ' . $brief($r3));
$r = $run($SF, array_merge($oneL, array('prev' => "001234\x1FSmith, Jane")), array('vo' => $vol(), 'cur' => array($cur(2, "004321\x1FSmith, John", 'lee', '2026-12-19 09:00:00'))));
A('LK-conflict', !$merges($r) && !empty($r['j']['conflict']) && $r['j']['v'] === "004321\x1FSmith, John" && $r['j']['by'] === 'lee', $brief($r));
$r = $run($SF, array_merge($oneL, array('prev' => $lk)), array('vo' => $vol(), 'cur' => array($cur(2, $lk))));
A('LK-unchanged', !$merges($r) && !empty($r['j']['unchanged']) && $r['j']['v'] === $lk && !$r['audit'], $brief($r));
$bulkL = array('report_id' => 'rpt', 'toggle_key' => 'reviewer', 'values' => array('A' => "001234\x1FSmith, Jane", 'B' => "001234\x1FSmith, Jane", 'C' => null), 'key_cols' => array('ID'));
$r = $run($SB, $bulkL, array('vo' => $vol(), 'curRows' => array(array('ROW_KEY' => 'A', 'STATE' => 2, 'FIELD_VALUE' => "001234\x1FSmith, Jane"),
    array('ROW_KEY' => 'B', 'STATE' => 2, 'FIELD_VALUE' => 'Smith, Jane'), array('ROW_KEY' => 'C', 'STATE' => 2, 'FIELD_VALUE' => $lk))));
$m = $merges($r);
$keys = array(); foreach ($m as $x) $keys[] = $x['binds'][':rk'] . '=' . str_replace("\x1F", '|', (string)$x['binds'][':v']);
A('LK-bulk', $keys === array('B=001234|Smith, Jane', 'C=') && $r['tx'] === array('commit') && $r['j']['count'] === 2 && $r['j']['skipped'] === 1
    && $r['j']['changed'] === array(array('row_key' => 'B', 'prev' => 'Smith, Jane'), array('row_key' => 'C', 'prev' => $lk)),
    'a typed "Smith, Jane" and the one picked are two values: ' . json_encode($keys) . ' ' . $brief($r));
$r = $run($SB, array_merge($bulkL, array('values' => array('A' => "001234\x1FSmith, Jane", 'B' => str_repeat('b', 501)))), array('vo' => $vol(), 'curRows' => array()));
A('LK-bulk-long', !$merges($r) && isset($r['j']['status']) && $r['j']['status'] === 'error' && strpos((string)$r['j']['message'], '500 characters') !== false && !$r['audit'], $brief($r));
$r = $run($TGd, null, array('get' => array('report_id' => 'rpt'), 'vo' => vo_with(array('journalFields' => array($LOOK))),
    'fieldRows' => array(array('TOGGLE_KEY' => 'reviewer', 'ROW_KEY' => 'A', 'FIELD_VALUE' => "001234\x1FSmith, Jane", 'UPDATED_BY' => 'kim', 'UPDATED_AT' => '2026-12-19 09:30:00'))));
A('LK-read', isset($r['j']['fields']['reviewer']['A']) && $r['j']['fields']['reviewer']['A']['v'] === "001234\x1FSmith, Jane",
    'a report whose only field is a lookup column reads its values whole, the ID too: ' . json_encode(isset($r['j']['fields']) ? $r['j']['fields'] : $r['j']));

// --- SW: the sweep fixes (2026-12-20, TEXT_LOOKUP_SPEC.md 16) ---------------------------------------------------------
// SJ2: "o12\n" was an option id ($ matched before a final line break): it went round the control-character check. SJ3: a
// NEW text or lookup value (either part of a lookup's) with no character that shows read as empty and was not [Blank]; a
// U+202E turned the rest of a toast or a history line around; a U+FEFF at an end the page's trim takes off. What a row
// holds (prev, an Undo's 'to') is read as stored, so a value saved before the rule can still be changed or cleared.
$Z = "\xE2\x80\x8B"; $RLO = "\xE2\x80\xAE"; $BOM = "\xEF\xBB\xBF";
$sv = array(
    array("o12\n", false), array($Z, false), array($Z . "\xE2\x81\xA0" . $Z, false), array("\xE2\xA0\x80", false), array("\xE3\x85\xA4", false),
    array("\xF3\xA0\x80\x81\xF3\xA0\x81\xA1", false), array("\xC2\xAD", false), array('abc' . $RLO . 'def', false), array("x\xE2\x81\xA6y", false),
    array("x\xE2\x80\xAAy", false), array($BOM . 'abc', false), array('abc' . $BOM, false),
    array("001234\x1F" . $Z, false), array($Z . "\x1FSmith", false), array("001234\x1F" . $BOM . 'Smith', false), array("001234" . $BOM . "\x1FSmith", false),
    array("001234\x1FSm" . $RLO . 'ith', false),
    array('a' . $Z . 'b', true), array('ab' . $BOM . 'c', true), array("\xF0\x9F\x91\xA8\xE2\x80\x8D\xF0\x9F\x91\xA9\xE2\x80\x8D\xF0\x9F\x91\xA7", true),
    array("\xD9\x85\xDB\x8C\xE2\x80\x8C\xD8\xAE\xD9\x88\xD8\xA7\xD9\x87\xD9\x85", true), array("\xD7\xA9\xD7\x9C\xD7\x95\xD7\x9D\xE2\x80\x8F", true),
    array("\xF0\x9F\x91\x8D\xF0\x9F\x8F\xBD", true), array('o12', true), array('2026-11-21', true), array("001234\x1FSmith, Jane", true));
$bad = array();
foreach ($sv as $vv) {
    $got = journalFieldValueOf($vv[0]);
    if (($got === $vv[0]) !== $vv[1] || ($got !== $vv[0] && $got !== false)) $bad[] = bin2hex($vv[0]) . ' -> ' . var_export($got === false ? false : 'kept', true);
}
$dre = defined('JOURNAL_FIELD_DATE_RE') ? array(preg_match(JOURNAL_FIELD_DATE_RE, "2026-11-21\n"), preg_match(JOURNAL_FIELD_DATE_RE, '2026-11-21')) : null;
A('SW-values', !$bad && $dre === array(0, 1), ($bad ? implode('; ', $bad) : 'all ' . count($sv) . ' as expected') . '; the day regex on "2026-11-21\n" / plain: ' . json_encode($dre));
$held = array($Z, 'abc' . $RLO . 'def', $BOM . 'abc', "001234\x1F" . $Z, "x\xE2\x81\xA6y");
$bad = array();
foreach ($held as $hv) if (journalFieldValueOf($hv, true) !== $hv) $bad[] = bin2hex($hv);
A('SW-held', !$bad && journalFieldValueOf("o12\n", true) === false && journalFieldValueOf("a\nb", true) === false && journalFieldValueOf(' a', true) === false
    && journalFieldValueOf("\x1FSmith", true) === false && journalFieldValueOf("001234\x1F", true) === false,
    $bad ? 'not read as stored: ' . implode('; ', $bad) : 'a held value is read as stored; a line break, an end space or an empty ID or label is still none');
$oneT = array_merge($one, array('toggle_key' => 'nextstep'));
$r1 = $run($SF, array_merge($oneT, array('value' => $Z)), array('vo' => $vot(), 'cur' => array(null)));
$r2 = $run($SF, array_merge($oneT, array('value' => 'Call' . $RLO . 'me')), array('vo' => $vot(), 'cur' => array(null)));
$r3 = $run($SF, array_merge($oneT, array('value' => null, 'prev' => $Z)), array('vo' => $vot(), 'cur' => array($cur(2, $Z)), 'after' => $cur(0, null, 'kim')));
$r4 = $run($SF, array_merge($oneT, array('value' => 'Call the PI', 'prev' => 'abc' . $RLO . 'def')), array('vo' => $vot(), 'cur' => array($cur(2, 'abc' . $RLO . 'def')),
    'after' => $cur(2, 'Call the PI', 'kim')));
$m3 = $merges($r3); $m4 = $merges($r4);
A('SW-set', $r1['code'] === 400 && !$r1['q'] && !$merges($r1) && $r2['code'] === 400 && !$r2['q']
    && count($m3) === 1 && $m3[0]['binds'][':st'] === 0 && ($r3['j']['status'] ?? '') === 'success' && $r3['j']['v'] === null
    && count($m4) === 1 && $m4[0]['binds'][':v'] === 'Call the PI' && $r4['audit'] && $r4['audit'][0]['after']['from'] === 'abc' . $RLO . 'def',
    'an invisible or right-to-left-override value is refused before anything is read; a row holding one is cleared or changed: '
    . $brief($r1) . ' / ' . $brief($r3) . ' / ' . $brief($r4));
$uts = time();
$uchg = array(array('row_key' => 'B', 'from' => $Z, 'to' => 'Call the PI'));
$ucur = array(array('ROW_KEY' => 'B', 'STATE' => 2, 'FIELD_VALUE' => 'Call the PI'));
$usig = function_exists('journalFieldUndoSig') ? journalFieldUndoSig((isset($GLOBALS['RID']) ? $GLOBALS['RID'] : 99) + 1, 'nextstep', 'kim', $uts, $uchg) : 'none';
$r1 = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'nextstep', 'values' => array('B' => $Z),
    'undo' => array('ts' => $uts, 'sig' => $usig, 'to' => array('B' => 'Call the PI'))), array('vo' => $vot(), 'curRows' => $ucur));
$m1 = $merges($r1);
$r2 = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'nextstep', 'values' => array('B' => $Z),
    'undo' => array('ts' => $uts, 'sig' => str_repeat('0', 64), 'to' => array('B' => 'Call the PI'))), array('vo' => $vot(), 'curRows' => $ucur));
$r3 = $run($SB, array('report_id' => 'rpt', 'toggle_key' => 'nextstep', 'values' => array('B' => $Z)), array('vo' => $vot(), 'curRows' => $ucur));
A('SW-undo', ($r1['j']['status'] ?? '') === 'success' && count($m1) === 1 && $m1[0]['binds'][':v'] === $Z
    && $r2['code'] === 400 && !$merges($r2) && $r3['code'] === 400 && !$merges($r3) && !$r3['q'],
    'a signed Undo puts back a value saved before the rule; unsigned, or typed now, it is refused: ' . $brief($r1) . ' / ' . $brief($r2) . ' / ' . $brief($r3));
