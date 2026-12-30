<?php
/**
 * ncols - several Notes columns: the journal's own endpoint (manage_journal.php), run for real.
 * The bench is the file store suite's (ntsweep\jf_head.php: the build's own actions and functions, lifted, against tables in
 * SQLite that refuse what Oracle refuses). Here the report's settings are read by the real journalReportStateFlags, the table has
 * NOTE_COL or not (NC_HASCOL), and the actions that read, write in bulk and import are lifted too.
 *   server.py starts what stands on it
 */
$NC_HEAD = str_replace("\r\n", "\n", file_get_contents(__DIR__ . '/../ntsweep/jf_head.php'));
$sub = function ($a, $b, $n = 1) use (&$NC_HEAD) {
    $c = substr_count($NC_HEAD, $a);
    if ($c !== $n) { echo "bench: '" . substr($a, 0, 70) . "' found $c times, not $n\nRESULT: RED\n"; exit(1); }
    $NC_HEAD = str_replace($a, $b, $NC_HEAD);
};
$sub("<?php\n/**\n * jfiles", "/**\n * jfiles");
// the settings: the real reader, its memory emptied at each request
$sub('function journalReportStateFlags(', 'function ncStub_journalReportStateFlags(');
$sub('function journalRowRefLine($scope, $t) { return \'\'; }', '');
$sub('function journalRowRefText($scope, $k, $snap) {', 'function ncStub_journalRowRefText($scope, $k, $snap) {');
$sub('$FNS = array_values(array_unique($FNS));', '$FNS = array_values(array_unique(array_merge($FNS, $GLOBALS[\'NC_FNS\'])));');
$sub('    $lifted[$fn] = strlen($code);', '    if ($fn === \'journalReportStateFlags\') $code = str_replace(\'static $cache = array();\', \'$cache = &$GLOBALS["NC_FLAGCACHE"];\', $code, $GLOBALS["NC_CACHESUB"]);' . "\n" . '    $lifted[$fn] = strlen($code);');
$sub("require \$app . '/journal_export.php';", "eval(\$GLOBALS['NC_HASCOLFN']); require \$app . '/journal_export.php';");
$sub('$GLOBALS[\'JF_FLAGS_NOW\'] = array();', '$GLOBALS[\'JF_FLAGS_NOW\'] = array(); $GLOBALS["NC_FLAGCACHE"] = array(); $GLOBALS["journalNotesCols"] = array(); $GLOBALS["CONFLICT"] = null; $GLOBALS["MAIL"] = array();');
$sub("foreach (array('add', 'edit', 'attachment', 'delete', 'wipe_notes') as \$ac)", "foreach (array_merge(array('add', 'edit', 'attachment', 'delete', 'wipe_notes'), \$GLOBALS['NC_ACTIONS']) as \$ac)");
$sub("IS_PRIVATE NUMERIC DEFAULT 0, ATTACH_SHA256 TEXT)\");", "IS_PRIVATE NUMERIC DEFAULT 0, ATTACH_SHA256 TEXT\" . (empty(\$GLOBALS['NC_HASCOL']) ? '' : ', NOTE_COL TEXT CHECK (NOTE_COL IS NULL OR length(NOTE_COL) <= 40)') . \")\");");
$sub('function journalSendMentionEmail($to = \'\') { return jf_mail($to); }', 'function journalSendMentionEmail($to = \'\') { $GLOBALS["MAIL"][] = func_get_args(); return jf_mail($to); }');
$sub('function journalSendReplyEmail($to = \'\') { return jf_mail($to); }', 'function journalSendReplyEmail($to = \'\') { $GLOBALS["MAIL"][] = func_get_args(); return jf_mail($to); }');
$sub("if (\$missing) { echo \"TOTAL pass=\$PASS fail=\$FAIL\\n\"; exit(1); }", '');
$GLOBALS['NC_ACTIONS'] = array('list', 'row_notes', 'row_notes_one', 'set_private', 'add_notes_bulk', 'import_notes', 'mark_seen');
$GLOBALS['NC_FNS'] = array('journalReportStateFlags', 'journalRowRefLine', 'journalRowRefText', 'journalSanitizeToggleKey', 'journalToggleWriteRefusal',
    'journalNotesKeep', 'journalRowNotesWhere', 'journalReadKeyStale', 'journalFilesSeen', 'journalChartRefText', 'journalChartSnapshot', 'journalFitSnapshot',
    'journalParkedNotesVisible', 'journalParkedSummary', 'journalRowNotesVersion', 'journalSharedHasReplies');
if (!empty($GLOBALS['NC_REAL'])) {   // for a page (loop.php): the answer to a stale save as the page gets it, and the question whether anything is new
    $sub("function journalSharedConflict(\$now, \$msg) { \$GLOBALS['CONFLICT'] = \$msg; throw new JfExit(); }", '');
    $GLOBALS['NC_FNS'][] = 'journalSharedConflict';
    $GLOBALS['NC_ACTIONS'][] = 'notes_version';
}
function journalCallerHoldsGrant($r, $u) { return $u === 'granted'; }
$sub("\$MJ = str_replace(\"\\r\\n\", \"\\n\", file_get_contents(\$app . '/manage_journal.php'));", "\$MJ = str_replace(array(\"\\r\\n\", \"json_decode(file_get_contents('php://input'), true)\"), array(\"\\n\", '\$_JSON_BODY'), file_get_contents(\$app . '/manage_journal.php'));");
// is NOTE_COL there: asked each time (the tests switch it), else the build's own words
$NC_JE = str_replace("\r\n", "\n", file_get_contents((isset($argv[1]) ? rtrim($argv[1], '/\\') : '') . '/journal_export.php'));
$p = strpos($NC_JE, '    function journalHasNoteColColumn() {'); $q = $p === false ? false : strpos($NC_JE, "\n    }\n", $p);
$GLOBALS['NC_HASCOLFN'] = ($p === false) ? '' : str_replace(array('static $has = null, $askAgainAt = 0;', '        if (time() < $askAgainAt) return true;' . "\n"), array('$has = null; $askAgainAt = 0;', ''), substr($NC_JE, $p, $q + 6 - $p));
$GLOBALS['NC_HASCOL'] = true;
eval($NC_HEAD);
