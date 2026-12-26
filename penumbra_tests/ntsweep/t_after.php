<?php
// t_after.php <build>: two late fixes on the server (2026-12-23, ntsweep), found by the notes part's readers.
//   PV  restoring a password-protected version asks about the journal's on / off as any other version does
//   FV  a file's new version is stored BEFORE the file and its note are held still; what changed meanwhile leaves nothing
if (!class_exists('Pdo\\Sqlite')) {   // started without SQLite: once more with it, never twice (2026-12-25: with the share's PHP it did, without end)
    if (getenv('NT_AGAIN')) { echo "BUG  SQLite does not load in this PHP, nothing was checked: " . PHP_BINARY . "\n"; exit(1); }
    putenv('NT_AGAIN=1'); $ext = str_replace('\\', '/', dirname(PHP_BINARY)) . '/ext';   // forward slashes: an ini value loses one of the two backslashes in front of a server's name
    passthru('"' . PHP_BINARY . '" -n -d extension_dir="' . $ext . '" -d extension=php_pdo_sqlite.dll -d extension=php_mbstring.dll -d extension=php_zip.dll "' . __FILE__ . '" '
        . implode(' ', array_map(function ($a) { return '"' . $a . '"'; }, array_slice($argv, 1))), $rc);
    exit($rc);
}
$ONLY = array_slice($argv, 2); $argv = array($argv[0], $argv[1]);
require __DIR__ . '/jf_head.php';
$PASS = 0; $FAIL = 0;   // the stand-in's own two are not counted
function sect($s) { global $ONLY; return !$ONLY || in_array($s, $ONLY, true); }

// ---------------------------------------------------------------------------------------------------- the filing, readable
function tag($sig, $base) { return "\xE2\x90\x82" . $sig . "\xE2\x90\x83" . $base; }
function show($s) { return $s === null ? 'null' : strtr((string)$s, array("\xE2\x90\x82" => '<', "\xE2\x90\x83" => '>', "\xE2\x90\x9F" => '+')); }
function sig() { return implode("\xE2\x90\x9F", func_get_args()); }
function rec($sig) {   // the report's key record, moved now
    global $DB;
    $DB->x("DELETE FROM PENUMBRA_JOURNAL_TOGGLE WHERE REPORT_ID = 100 AND TOGGLE_KEY = '__keyfile'");
    if ($sig !== null) $DB->x("INSERT INTO PENUMBRA_JOURNAL_TOGGLE (REPORT_ID, ROW_KEY, TOGGLE_KEY, STATE, UPDATED_BY, UPDATED_AT) VALUES (100, ?, '__keyfile', 9, 'penumbra', ?)", array($sig, $DB->now()));
}
function rec_key() { $r = $GLOBALS['DB']->one("SELECT ROW_KEY FROM PENUMBRA_JOURNAL_TOGGLE WHERE REPORT_ID = 100 AND TOGGLE_KEY = '__keyfile'"); return $r ? $r['ROW_KEY'] : null; }
function key_saved(array $cols, $read = true) {   // an editor saves other key columns; the page's next read files the notes by them
    $GLOBALS['JF_KEYCOLS'] = $cols;
    $r = $read ? journalEnsureFiledFor(journalGetReport('conn', 'jj')) : '';
    $GLOBALS['DB']->endRequest();
    return $r;
}
// Every statement of the next request with the commits before it. $cb: another session's change, right after the file is
// stored - when the filing is held by then, it waits (the row is locked), so it does not come in between.
function traced($cb = null) {
    global $DB;
    $GLOBALS['TRACE'] = array(); $held = false;
    $DB->after = function ($sql, $db) use (&$cb, &$held) {
        if (preg_match('/FOR UPDATE WAIT 30\s*$/', $sql)) $held = true;
        $GLOBALS['TRACE'][] = array($sql, $db->commits);
        if ($cb && preg_match('/^\s*INSERT INTO PENUMBRA_FILES\b/', $sql)) { $c = $cb; $cb = null; if (!$held) $c($db); }
    };
}
function at($re, $from = 0) { $t = $GLOBALS['TRACE']; for ($i = $from; $i < count($t); $i++) if (preg_match($re, $t[$i][0])) return $i; return -1; }
define('RE_FILE', '/^\s*INSERT INTO PENUMBRA_FILES\b/'); define('RE_BACK', '/^\s*SELECT FILE_DATA FROM PENUMBRA_FILES\b/');
define('RE_HOLD', '/FOR UPDATE WAIT 30\s*$/'); define('RE_NOTE', '/^\s*INSERT INTO PENUMBRA_JOURNAL\b/');
function files_n() { return jf_n('SELECT COUNT(*) FROM PENUMBRA_FILES'); }
function notes_n() { return jf_n('SELECT COUNT(*) FROM PENUMBRA_JOURNAL'); }
function msg($r) { return isset($r['j']['message']) ? (string)$r['j']['message'] : ''; }

// ==================================================================================================== N8

// ---------------------------------------------------------------------- the app's own connection class (db_connection.php)
$DBC = str_replace("\r\n", "\n", file_get_contents($app . '/db_connection.php'));
foreach (array('PenumbraOciException', 'PenumbraOciConnection', 'PenumbraOciStatement') as $cl) {
    $code = preg_match("/^class $cl\\b[^\\n{]*\\{/m", $DBC, $m) ? jf_lift($DBC, $m[0], true) : '';
    if ($code !== '' && !class_exists($cl)) eval($code);
}
A('0-connection', class_exists('PenumbraOciException') && class_exists('PenumbraOciConnection') && class_exists('PenumbraOciStatement'), 'the connection class was not lifted');

if (sect('PV')) {
    $RS = str_replace("\r\n", "\n", file_get_contents($app . '/restore_server_report.php'));
    $ask = jf_lift($RS, "if (empty(\$input['confirmed'])) {", true);
    A('DF-lifted', $ask !== '' && strpos($ask, 'pnbWarn') !== false, 'the restore\'s question was not found');
    $askFn = eval('return function ($input, $state_data, $before_state_decoded, $oracleConn, $report_id_num_for_audit, $short_id) { ' . $ask . ' };');
    // what the restore asks: the version $then over the report as it is $now
    $q = function ($now, $then, $input = array()) use ($askFn) {
        ob_start();
        try { $askFn($input, json_encode($then), $now, new PenumbraOciConnection('oci', 'ieprd'), 100, 'jj'); } catch (JfExit $e) { }
        $j = json_decode((string)ob_get_clean(), true); $GLOBALS['DB']->endRequest(); $GLOBALS['DB']->fail = null;
        return ($j && ($j['status'] ?? '') === 'confirm') ? $j['warnings'] : array();
    };
    $st = function (array $vo) { return array('query' => 'SELECT * FROM T', 'viewOptions' => $vo + array('journalEnabled' => true, 'journalKeyColumns' => array('PROPOSAL_ID'))); };
    $put = function ($key, $state, $n, $from = 1, $rk = null) {
        for ($i = 0; $i < $n; $i++) $GLOBALS['DB']->x('INSERT INTO PENUMBRA_JOURNAL_TOGGLE (REPORT_ID, ROW_KEY, TOGGLE_KEY, STATE, FIELD_VALUE) VALUES (100, ?, ?, ?, ?)', array($rk ? $rk . ($from + $i) : (string)($from + $i), $key, $state, $state === 2 ? 'v' : null));
    };
    $F = function ($type, $key, $label) { return array('type' => $type, 'key' => $key, 'label' => $label); };
    $T = function ($key, $label) { return array('key' => $key, 'label' => $label); };
    $next = array('journalFields' => array($F('text', 'nextstep', 'Next step')));
    $KEEP1 = ' Its values are kept, and restoring the newer version brings them back; adding a column of the same name does not.';



    $off = array('query' => 'SELECT * FROM T', 'viewOptions' => array('journalEnabled' => false, 'journalKeyColumns' => array('PROPOSAL_ID')));
    $enc = function ($j, $c = 'x') { $s = array('encrypted' => true, 'content' => $c); if ($j !== null) $s['journal'] = $j; return $s; };
    $has = function ($w, $re) { foreach ($w as $x) if (preg_match($re, $x)) return true; return false; };
    $PUB = '/which publishes this report\'s 2 journal notes .* to everyone who can view the report\.$/'; $HID = '/which hides this report\'s 2 journal notes from its viewers/';
    jf_reset(); rec('PROPOSAL_ID'); jf_note(array('NOTE_TEXT' => 'one')); jf_note(array('NOTE_TEXT' => 'two'));
    $w = $q($off, $enc(true)); A('PV-on', count($w) === 2 && $has($w, $PUB) && $has($w, '/password-protected/'), $w);
    $w = $q($off, $enc(null)); A('PV-unsaid', count($w) === 2 && $has($w, '/saved before a protected report recorded .* restoring it publishes this report\'s 2 journal notes/'), $w);
    $w = $q($enc(false), $enc(true, 'y')); A('PV-both', count($w) === 2 && $has($w, $PUB), $w);
    $w = $q($st(array()), $enc(false)); A('PV-off', count($w) === 2 && $has($w, $HID), $w);
    $w = $q($st(array()), $enc(true)); A('PV-same', count($w) === 1 && !$has($w, '/journal/i'), $w);
    $w = $q($off, $off); A('PV-none', !$w, $w);
    $w = $q($off, $st(array())); A('PV-plain', count($w) === 1 && $has($w, $PUB), $w);
    // the SQL's own question stays with versions that can be read: a task that watches a column the version lacks
}
if (sect('FV')) {
    $row = array('scope' => 'row', 'row_key' => '1234', 'row_snapshot' => '{"PROPOSAL_ID":"1234","TITLE":"Alpha"}');
    $first = function () use ($row) {
        global $SMALL;
        jf_reset(); rec('PROPOSAL_ID');
        $r = jf_run('add', 'kim', jf_upload($SMALL, 'scan.pdf', $row));
        $n = $GLOBALS['DB']->one('SELECT * FROM PENUMBRA_JOURNAL');
        return array((int)$n['ID'], (int)$n['ATTACH_FILE_ID'], $r);
    };
    $LOCK = '/^\s*SELECT ID FROM PENUMBRA_(FILES|JOURNAL)\b.*FOR UPDATE( WAIT \d+)?\s*$/s';
    list($nid, $fid) = $first(); traced();
    $r = jf_run('file_version', 'kim', jf_upload($BIG, 'scan2.pdf', array('note_id' => (string)$nid)));
    $f = at(RE_FILE); $b = at(RE_BACK); $h1 = at($LOCK); $h2 = $h1 >= 0 ? at($LOCK, $h1 + 1) : -1;
    $n = $GLOBALS['DB']->one('SELECT * FROM PENUMBRA_JOURNAL');
    A('FV-saved', ($r['j']['status'] ?? '') === 'success' && files_n() === 2 && (int)$n['ATTACH_FILE_ID'] === (int)$r['j']['file_id'] && !$r['left_open'], jf_brief($r));
    A('FV-stored-first', $f >= 0 && $b > $f && $h1 > $b && $h2 > $h1, "file $f, read back $b, held $h1 and $h2");
    A('FV-one-transaction', $f >= 0 && $h2 > 0 && $GLOBALS['TRACE'][$f][1] === $GLOBALS['TRACE'][$h2][1] && at(RE_FILE, $h1) === -1, 'commits before the file ' . ($GLOBALS['TRACE'][$f][1] ?? '?') . ', before the second lock ' . ($GLOBALS['TRACE'][$h2][1] ?? '?'));
    // meanwhile another version came first, or the note was deleted: said, and nothing of this one is left
    foreach (array('replaced' => "UPDATE PENUMBRA_FILES SET OWNER_KIND = 'version' WHERE ID = ", 'deleted' => 'DELETE FROM PENUMBRA_JOURNAL WHERE ATTACH_FILE_ID = ') as $k => $sql) {
        list($nid, $fid) = $first(); $n0 = files_n();
        traced(function ($db) use ($sql, $fid) { $db->x($sql . (int)$fid); });
        $r = jf_run('file_version', 'kim', jf_upload($BIG, 'scan2.pdf', array('note_id' => (string)$nid)));
        A("FV-$k", $r['code'] === 409 && ($r['j']['code'] ?? '') === 'changed' && files_n() === $n0 && !$r['left_open'] && !$r['audit'], jf_brief($r) . ' ' . files_n() . ' files, open ' . json_encode($r['left_open']));
    }
    // the store refuses it: nobody was held, nothing is left
    list($nid, $fid) = $first(); traced(); $DB->fail = function ($s) { return (bool)preg_match(RE_FILE, $s); };
    $r = jf_run('file_version', 'kim', jf_upload($BIG, 'scan2.pdf', array('note_id' => (string)$nid)));
    A('FV-store-refuses', $r['code'] === 500 && files_n() === 1 && at($LOCK) === -1 && !$r['left_open'], jf_brief($r) . ' held ' . at($LOCK));
}
foreach ((array)glob($TMP . '/penumbra_uploads_*', GLOB_ONLYDIR) as $p) @rmdir($p);
foreach ((array)glob($TMP . '/*') as $p) if (is_file($p)) @unlink($p);
@rmdir($TMP);
echo "TOTAL pass=$PASS fail=$FAIL\n";
exit($FAIL ? 1 : 0);
