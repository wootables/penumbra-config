<?php
// t_srvnotes.php <build> [section ...]: the server side of notes-8 (part 1) and defs-11 (2026-12-23, ntsweep).
//   N8  a row note's file is stored BEFORE the report's filing is held still, the note written right after: one transaction,
//       and nothing left when the hold is refused; what may have changed while the file was stored is read again (a thread
//       deleted or filed under another key, a Shared note written)
//   ML  a note's mentions that could not be mailed: the hour's limit and a mail that failed are both said
//   DF  a version restore that takes tracking columns away asks first, and so does one that switches off a journal with notes
// Deleted files put back under other key columns, a file's new version and clearing a journal's notes are the jfiles suite's.
// The build's own code against that suite's Oracle stand-in (jf_head.php, made by mk_head.py), here with the real filing
// of row keys (journal_export.php) and the app's own connection class (db_connection.php). Prints ok / BUG lines, then TOTAL.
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
if (sect('N8')) {
    $row = array('scope' => 'row', 'row_key' => '1234', 'row_snapshot' => '{"PROPOSAL_ID":"1234","TITLE":"Alpha"}');
    $order = function ($id, $r) {
        $f = at(RE_FILE); $b = at(RE_BACK); $h = at(RE_HOLD); $n = at(RE_NOTE);
        A($id . '-saved', ($r['j']['status'] ?? '') === 'success' && files_n() === 1 && notes_n() === 1 && !$r['left_open'], jf_brief($r));
        A($id . '-file-before-hold', $f >= 0 && $b > $f && $h > $b, "file $f, read back $b, hold $h, note $n");
        A($id . '-hold-before-note', $h >= 0 && $n > $h && at(RE_FILE, $h) === -1 && at(RE_BACK, $h) === -1, "file $f, read back $b, hold $h, note $n");
        A($id . '-one-transaction', $f >= 0 && $n >= 0 && $GLOBALS['TRACE'][$f][1] === $GLOBALS['TRACE'][$n][1], 'commits before the file ' . ($GLOBALS['TRACE'][$f][1] ?? '?') . ', before the note ' . ($GLOBALS['TRACE'][$n][1] ?? '?'));
        $nt = $GLOBALS['DB']->one('SELECT * FROM PENUMBRA_JOURNAL');
        A($id . '-points', $nt && (int)$nt['ATTACH_FILE_ID'] > 0 && (int)$nt['ATTACH_FILE_ID'] === jf_n('SELECT MAX(ID) FROM PENUMBRA_FILES') && $nt['ROW_KEY'] === '1234', json_encode($nt));
    };
    jf_reset(); rec('PROPOSAL_ID'); traced();
    $order('N8-file', jf_run('add', 'kim', jf_upload($BIG, 'scan.pdf', $row)));
    // a file sent in pieces
    jf_reset(); rec('PROPOSAL_ID');
    list($tok) = bg_send($BIGGER = jf_bytes(5 * 1048576 + 77, 'pieces'));
    traced();
    $order('N8-pieces', bg_add($tok, 'kim', $row));
    A('N8-pieces-whole', jf_n('SELECT FILE_SIZE FROM PENUMBRA_FILES') === strlen($BIGGER) && ($GLOBALS['DB']->one('SELECT SHA256 AS H FROM PENUMBRA_FILES')['H'] ?? '') === hash('sha256', $BIGGER));

    // refused: nothing is left, whichever way the file came
    $moved = function ($db) { $db->x("UPDATE PENUMBRA_JOURNAL_TOGGLE SET ROW_KEY = 'AWARD_ID', UPDATED_AT = ? WHERE TOGGLE_KEY = '__keyfile'", array($db->peek())); };
    jf_reset(); rec('PROPOSAL_ID'); traced($moved);
    $r = jf_run('add', 'kim', jf_upload($SMALL, 'scan.pdf', $row));
    $held = at(RE_HOLD) >= 0 && at(RE_HOLD) < at(RE_FILE);   // held before the file: the change of key waited, and the note is right
    A('N8-key-moved', $held ? notes_n() === 1 : (($r['j']['status'] ?? '') === 'error' && msg($r) === 'The report\'s key columns changed just now. Reload the page, then try again.'), jf_brief($r));
    A('N8-key-moved-nothing-left', $held || (files_n() === 0 && notes_n() === 0 && !$r['left_open'] && !$r['audit'] && at(RE_NOTE) === -1), files_n() . ' files, ' . notes_n() . ' notes, open ' . json_encode($r['left_open']));
    foreach (array('whole' => false, 'pieces' => true) as $k => $pieces) {
        jf_reset(); rec('PROPOSAL_ID');
        if ($pieces) list($tok) = bg_send($BIGGER);
        $DB->fail = function ($sql) { return (bool)preg_match(RE_HOLD, $sql); };
        $r = $pieces ? bg_add($tok, 'kim', $row) : jf_run('add', 'kim', jf_upload($SMALL, 'scan.pdf', $row));
        A("N8-busy-$k", ($r['j']['status'] ?? '') === 'error' && msg($r) === 'The journal is busy just now. Try again in a moment.' && files_n() === 0 && notes_n() === 0 && !$r['left_open'] && !$r['audit'],
            jf_brief($r) . ' ' . files_n() . ' files, open ' . json_encode($r['left_open']));
    }
    // a statement after the hold refused: all of it back, as before
    jf_reset(); rec('PROPOSAL_ID'); $DB->fail = function ($sql) { return (bool)preg_match(RE_NOTE, $sql); };
    $r = jf_run('add', 'kim', jf_upload($SMALL, 'scan.pdf', $row));
    A('N8-note-refused', $r['thrown'] !== '' && files_n() === 0 && notes_n() === 0 && !$r['left_open'], jf_brief($r));

    // the store refuses the file: nothing is left, and nobody waited for it
    jf_reset(); rec('PROPOSAL_ID'); traced(); $DB->fail = function ($sql) { return (bool)preg_match(RE_FILE, $sql); };
    $r = jf_run('add', 'kim', jf_upload($SMALL, 'scan.pdf', $row));
    A('N8-store-refuses', $r['thrown'] !== '' && files_n() === 0 && notes_n() === 0 && !$r['left_open'] && at(RE_HOLD) === -1, jf_brief($r) . ' hold ' . at(RE_HOLD));
    // no file store: the bytes go in with the note, held as before
    jf_reset(false); rec('PROPOSAL_ID'); traced();
    $r = jf_run('add', 'kim', jf_upload($SMALL, 'scan.pdf', $row)); $nt = $DB->one('SELECT * FROM PENUMBRA_JOURNAL');
    A('N8-no-store', ($r['j']['status'] ?? '') === 'success' && at(RE_FILE) === -1 && at(RE_HOLD) >= 0 && at(RE_NOTE) > at(RE_HOLD) && $nt && $nt['ATTACH_DATA'] === $SMALL && $nt['ROW_KEY'] === '1234' && !$r['left_open'], jf_brief($r));

    // what a longer wait could change: a reply's thread moved to its new row (Move marks), a Shared note written meanwhile
    jf_reset(); rec('PROPOSAL_ID');
    $root = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => tag('OLD_ID', '77'), 'NOTE_TEXT' => 'the thread'));
    traced(function ($db) use ($root) { $db->x("UPDATE PENUMBRA_JOURNAL SET ROW_KEY = 'P-9' WHERE ID = ?", array($root)); });
    $r = jf_run('add', 'lee', jf_upload($SMALL, 'scan.pdf', array('parent_id' => (string)$root)));
    $rp = $DB->one('SELECT * FROM PENUMBRA_JOURNAL WHERE PARENT_ID = ?', array($root)); $rt = jf_row('PENUMBRA_JOURNAL', $root);
    A('N8-reply-follows', ($r['j']['status'] ?? '') === 'success' && $rp && $rp['ROW_KEY'] === $rt['ROW_KEY'] && $rp['SCOPE'] === 'row', 'thread ' . show($rt['ROW_KEY']) . ', reply ' . show($rp['ROW_KEY'] ?? null) . ' ' . jf_brief($r));
    jf_reset(); rec('PROPOSAL_ID'); $GLOBALS['JF_SHARED'] = true; $GLOBALS['CONFLICT'] = null;
    traced(function ($db) { jf_note(array('SCOPE' => 'row', 'ROW_KEY' => '1234', 'NOTE_TEXT' => 'lee was first', 'CREATED_BY' => 'lee')); });
    $r = jf_run('add', 'kim', jf_upload($SMALL, 'scan.pdf', $row));
    $held = at(RE_HOLD) >= 0 && at(RE_HOLD) < at(RE_FILE);
    A('N8-shared-meanwhile', $held || ($GLOBALS['CONFLICT'] === 'Someone wrote this row\'s note a moment ago.' && files_n() === 0 && !$r['left_open'] && at(RE_NOTE) === -1), json_encode($GLOBALS['CONFLICT']) . ' ' . files_n() . ' files ' . jf_brief($r));
    // ...and with nobody there meanwhile it is saved
    jf_reset(); rec('PROPOSAL_ID'); $GLOBALS['JF_SHARED'] = true; $GLOBALS['CONFLICT'] = null;
    $r = jf_run('add', 'kim', jf_upload($SMALL, 'scan.pdf', $row));
    A('N8-shared-first', ($r['j']['status'] ?? '') === 'success' && notes_n() === 1 && $GLOBALS['CONFLICT'] === null, jf_brief($r));
    // ...and a report whose notes became a Shared note while the file was stored, by somebody's save: the row's one note is looked for all the same. The other way round: a note like any
    foreach (array('N8-shared-since' => true, 'N8-shared-no-more' => false) as $id => $to) {
        jf_reset(); rec('PROPOSAL_ID'); $GLOBALS['JF_SHARED'] = !$to; $GLOBALS['CONFLICT'] = null;
        traced(function ($db) use ($to) { $GLOBALS['JF_SHARED'] = $to; jf_note(array('SCOPE' => 'row', 'ROW_KEY' => '1234', 'NOTE_TEXT' => 'lee was first', 'CREATED_BY' => 'lee')); });
        $r = jf_run('add', 'kim', jf_upload($SMALL, 'scan.pdf', $row));
        A($id, $to ? ($GLOBALS['CONFLICT'] === 'Someone wrote this row\'s note a moment ago.' && files_n() === 0 && !$r['left_open'] && at(RE_NOTE) === -1)
            : (($r['j']['status'] ?? '') === 'success' && $GLOBALS['CONFLICT'] === null && notes_n() === 2 && files_n() === 1), json_encode($GLOBALS['CONFLICT']) . ' ' . files_n() . ' files, ' . notes_n() . ' notes ' . jf_brief($r));
    }

    // the thread deleted meanwhile: refused, with its file. Made private meanwhile (these two do not wait for the filing):
    // a reply that did not say goes private with it, one written for a public thread is taken back and its file with it
    $thr = function ($change, array $post = array(), $when = RE_FILE) {
        global $DB, $SMALL;
        jf_reset(); rec('PROPOSAL_ID'); $root = jf_note(array('SCOPE' => 'row', 'ROW_KEY' => '77', 'NOTE_TEXT' => 'the thread'));
        $DB->after = function ($sql, $db) use ($change, $root, $when) { static $k = 0; if (preg_match($when, $sql) && !$k++) $db->x(str_replace('?', (string)$root, $change)); };
        $r = jf_run('add', 'lee', jf_upload($SMALL, 'secret plan.pdf', $post + array('parent_id' => (string)$root)));
        return array($r, $DB->one("SELECT * FROM PENUMBRA_JOURNAL WHERE CREATED_BY = 'lee'"));
    };
    // ...the reply to a note deleted meanwhile is refused as one that finds it gone is (404 parent_gone): the page keeps its text and file
    list($r, $rp) = $thr('DELETE FROM PENUMBRA_JOURNAL WHERE ID = ?');
    A('N8-thread-deleted', ($r['j']['code'] ?? '') === 'parent_gone' && $r['code'] === 404 && !$rp && files_n() === 0 && !$r['left_open'] && !$r['audit'], jf_brief($r));
    // ...and one deleted while the add waits for the report's row, its last wait before the note is written
    list($r, $rp) = $thr('DELETE FROM PENUMBRA_JOURNAL WHERE ID = ?', array(), '/FOR UPDATE WAIT 5\s*$/');
    A('N8-thread-deleted-late', ($r['j']['code'] ?? '') === 'parent_gone' && $r['code'] === 404 && !$rp && files_n() === 0 && !$r['left_open'] && !$r['audit'], jf_brief($r));
    // a reply on the whole report's notes: the filing is not held there, the note is looked at again all the same
    jf_reset(); $rootR = jf_note(array('SCOPE' => 'report', 'ROW_KEY' => null, 'NOTE_TEXT' => 'the thread'));
    $goneR = function ($gone) use (&$DB, $rootR, $SMALL) {
        $DB->after = $gone ? function ($sql, $db) use ($rootR) { static $k = 0; if (preg_match(RE_FILE, $sql) && !$k++) $db->x('DELETE FROM PENUMBRA_JOURNAL WHERE ID = ' . (int)$rootR); } : null;
        return jf_run('add', 'lee', jf_upload($SMALL, 'plan.pdf', array('parent_id' => (string)$rootR)));
    };
    $r1 = $goneR(false); $n1 = files_n(); $r2 = $goneR(true);
    A('N8-report-thread', ($r1['j']['status'] ?? '') === 'success' && $n1 === 1 && ($r2['j']['code'] ?? '') === 'parent_gone' && $r2['code'] === 404 && files_n() === 1 && !$r2['left_open'], jf_brief($r1) . ' / ' . jf_brief($r2) . ' files ' . files_n());
    list($r, $rp) = $thr('UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 1 WHERE ID = ?');
    A('N8-thread-private', ($r['j']['status'] ?? '') === 'success' && $rp && (int)$rp['IS_PRIVATE'] === 1 && files_n() === 1 && strpos(json_encode($r['audit']), 'secret plan') === false, jf_brief($r) . json_encode($r['audit']));
    list($r, $rp) = $thr('UPDATE PENUMBRA_JOURNAL SET IS_PRIVATE = 1 WHERE ID = ?', array('expect_private' => '0'));
    A('N8-thread-private-said', ($r['j']['status'] ?? '') !== 'success' && !$rp && files_n() === 0 && notes_n() === 1 && !$r['left_open'], jf_brief($r));

    // the rest as before: text alone is held too; a note on no table row, and an encrypted report's, hold nothing
    jf_reset(); rec('PROPOSAL_ID'); traced();
    $r = jf_run('add', 'kim', array('body' => array('report_id' => 'jj', 'note_text' => 'words alone') + $row));
    A('N8-text-held', ($r['j']['status'] ?? '') === 'success' && at(RE_HOLD) >= 0 && at(RE_NOTE) > at(RE_HOLD) && notes_n() === 1, jf_brief($r));
    jf_reset(); rec('AWARD_ID'); $GLOBALS['JF_KEYCOLS'] = array('PROPOSAL_ID');
    $DB->after = function ($sql, $db) { if (preg_match('/^SELECT COUNT\(\*\) AS CNT FROM PENUMBRA_JOURNAL /', $sql)) $db->x("UPDATE PENUMBRA_JOURNAL_TOGGLE SET ROW_KEY = 'OTHER' WHERE TOGGLE_KEY = '__keyfile'"); };
    $r = jf_run('add', 'kim', array('body' => array('report_id' => 'jj', 'note_text' => 'words alone') + $row));
    A('N8-text-refused', ($r['j']['status'] ?? '') === 'error' && strpos(msg($r), 'key columns changed just now') !== false && notes_n() === 0, jf_brief($r));
    jf_reset(); rec('PROPOSAL_ID'); traced();
    $r = jf_run('add', 'kim', jf_upload($SMALL));
    A('N8-report-note', ($r['j']['status'] ?? '') === 'success' && at(RE_HOLD) === -1 && notes_n() === 1 && files_n() === 1, jf_brief($r));
    jf_reset(); $GLOBALS['JF_FLAGS'] = array('enc' => true, 'encOn' => true); traced();
    $r = jf_run('add', 'kim', jf_upload($SMALL, 'scan.pdf', $row));
    A('N8-encrypted', ($r['j']['status'] ?? '') === 'success' && at(RE_HOLD) === -1 && notes_n() === 1 && files_n() === 1, jf_brief($r));
}

// ==================================================================================================== ML
if (sect('ML')) {
    if (!defined('JOURNAL_MENTION_MAILS_PER_HOUR')) define('JOURNAL_MENTION_MAILS_PER_HOUR', preg_match('/JOURNAL_MENTION_MAILS_PER_HOUR\W+(\d+)/', $MJ, $m) ? (int)$m[1] : 0);   // as the build has it
    $FAILS = 'The note is saved, but its e-mails could not all be sent.'; $LIM = 'Mention e-mails are limited to ' . JOURNAL_MENTION_MAILS_PER_HOUR . ' an hour per person: 1 of the people mentioned here was not e-mailed.';
    $ml = function ($act, $fail, $left, $words = '@lee, @owner: look') {
        jf_reset(); $GLOBALS['JF_ACCESS'] = array('lee' => true, 'owner' => true); $GLOBALS['JF_MAILFAIL'] = $fail; $GLOBALS['JF_MAILLEFT'] = $left;
        $m = array(); foreach (array('lee', 'owner') as $u) if (strpos($words, '@' . $u) !== false) $m[] = array('user' => $u, 'name' => '');
        $b = array('note_text' => $words, 'mentions' => $m);
        if ($act === 'add') $b += array('report_id' => 'jj', 'scope' => 'report');
        elseif ($act === 'reply') $b += array('report_id' => 'jj', 'parent_id' => (string)jf_note(array('SCOPE' => 'report', 'ROW_KEY' => null, 'CREATED_BY' => 'lee', 'NOTE_TEXT' => 'the thread')));
        else $b += array('note_id' => jf_note(array('SCOPE' => 'report', 'ROW_KEY' => null, 'CREATED_BY' => 'kim', 'NOTE_TEXT' => 'before')));
        $r = jf_run($act === 'reply' ? 'add' : $act, 'kim', array('body' => $b));
        unset($GLOBALS['JF_ACCESS'], $GLOBALS['JF_MAILFAIL'], $GLOBALS['JF_MAILLEFT']);
        return array(($r['j']['status'] ?? '') === 'success' ? ($r['j']['mail_notice'] ?? null) : 'NOT SAVED', jf_brief($r));
    };
    foreach (array('add', 'edit') as $act) {
        list($n, $d) = $ml($act, array(), 9); A("ML-$act-sent", $n === null, json_encode($n) . ' ' . $d);
        list($n, $d) = $ml($act, array('lee'), 9); A("ML-$act-fails", $n === $FAILS, json_encode($n) . ' ' . $d);
        list($n, $d) = $ml($act, array(), 1); A("ML-$act-limit", $n === $LIM . ' The note is saved.', json_encode($n) . ' ' . $d);
        list($n, $d) = $ml($act, true, 1); A("ML-$act-both", $n === $LIM . ' ' . $FAILS, json_encode($n) . ' ' . $d);
    }
    list($n, $d) = $ml('reply', array('lee'), 9, 'an answer'); A('ML-reply-fails', $n === $FAILS, json_encode($n) . ' ' . $d);
    list($n, $d) = $ml('reply', array(), 9, 'an answer'); A('ML-reply-sent', $n === null, json_encode($n) . ' ' . $d);
}

// ---------------------------------------------------------------------- the app's own connection class (db_connection.php)
$DBC = str_replace("\r\n", "\n", file_get_contents($app . '/db_connection.php'));
foreach (array('PenumbraOciException', 'PenumbraOciConnection', 'PenumbraOciStatement') as $cl) {
    $code = preg_match("/^class $cl\\b[^\\n{]*\\{/m", $DBC, $m) ? jf_lift($DBC, $m[0], true) : '';
    if ($code !== '' && !class_exists($cl)) eval($code);
}
A('0-connection', class_exists('PenumbraOciException') && class_exists('PenumbraOciConnection') && class_exists('PenumbraOciStatement'), 'the connection class was not lifted');

// ==================================================================================================== DF
if (sect('DF')) {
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

    jf_reset(); rec('PROPOSAL_ID'); $put('nextstep', 2, 200);
    $w = $q($st($next), $st(array()));
    A('DF-one', $w === array('That version does not have the text column "Next step" (200 values): restoring it takes that column off the report for everyone.' . $KEEP1), $w);
    A('DF-confirmed', $q($st($next), $st(array()), array('confirmed' => true)) === array(), 'asked again');
    A('DF-same-columns', $q($st($next), $st($next)) === array(), 'asked with the same columns');
    A('DF-renamed', $q($st($next), $st(array('journalFields' => array($F('text', 'NextStep', 'What next'))))) === array(), 'asked for a column that has another name there');
    A('DF-newer', $q($st(array()), $st($next)) === array(), 'asked where the version brings the column back');
    // every kind, each with its own count: the values shown now, not those cleared or filed under an older key
    jf_reset(); rec('PROPOSAL_ID'); $GLOBALS['DB']->x('DELETE FROM PENUMBRA_JOURNAL_TOGGLE WHERE STATE = 1');
    $all = array('journalToggles' => array($T('Done', 'Reviewed'), $T('sent', 'Sent')), 'journalFields' => array($F('pick', 'status', 'Status'), $F('date', 'due', ''), $F('text', 'nextstep', 'Next step'), $F('lookup', 'pi', 'PI')));
    $put('done', 1, 12); $put('sent', 0, 5); $put('status', 2, 3); $put('due', 2, 1); $put('nextstep', 2, 2); $put('nextstep', 2, 7, 1, tag('OLD_ID', 'x')); $put('pi', 0, 4); $put('pi', 2, 1, 50);
    $w = $q($st($all), $st(array()));
    A('DF-kinds', $w === array('That version does not have the toggle "Reviewed" (12 marks), the pick list "Status" (3 values), the date column "Due" (1 value), the text column "Next step" (2 values) and the lookup column "PI" (1 value): '
        . 'restoring it takes these columns off the report for everyone. What they hold is kept, and restoring the newer version brings it back; adding columns of the same names does not.'), $w);
    $w = $q($st($all), $st(array('journalToggles' => $all['journalToggles'], 'journalFields' => array($all['journalFields'][0], $all['journalFields'][2], $all['journalFields'][3]))));
    A('DF-one-value', $w === array('That version does not have the date column "Due" (1 value): restoring it takes that column off the report for everyone. Its value is kept, and restoring the newer version brings it back; adding a column of the same name does not.'), $w);
    $w = $q($st($all), $st(array('journalFields' => $all['journalFields'])));
    A('DF-toggle', $w === array('That version does not have the toggle "Reviewed" (12 marks): restoring it takes that column off the report for everyone. Its marks are kept, and restoring the newer version brings them back; adding a column of the same name does not.'), $w);
    // the version from before the journal was on: none of its columns show
    $w = $q($st($next), array('query' => 'SELECT * FROM T', 'viewOptions' => array('journalEnabled' => false, 'journalKeyColumns' => array('PROPOSAL_ID')) + $next));
    A('DF-journal-off', $w === array('That version has the Report Journal off: restoring it takes the text column "Next step" (2 values) off the report for everyone. Its values are kept, and restoring the newer version brings them back.'), $w);
    $w = $q($st($next), array('query' => 'SELECT * FROM T'));
    A('DF-from-before-journal', count($w) === 2 && strpos($w[0], 'key columns differ') !== false && strpos($w[1], 'That version has the Report Journal off: restoring it takes the text column "Next step" (2 values) off') === 0, $w);
    A('DF-off-now', $q(array('query' => 'SELECT * FROM T', 'viewOptions' => array('journalEnabled' => false, 'journalKeyColumns' => array('PROPOSAL_ID')) + $next), array('query' => 'SELECT * FROM T', 'viewOptions' => array('journalKeyColumns' => array('PROPOSAL_ID')))) === array(), 'asked while the journal is off already');
    // the single toggle of old is the key "done": a list with that key has it, one without does not
    A('DF-old-toggle-same', $q($st(array('journalToggles' => array($T('done', 'Reviewed')))), $st(array('journalToggle' => array('label' => 'Reviewed')))) === array(), 'asked for the same toggle, saved the old way');
    $w = $q($st(array('journalToggle' => array('label' => 'Reviewed'))), $st(array()));
    A('DF-old-toggle', count($w) === 1 && strpos($w[0], 'the toggle "Reviewed" (12 marks)') !== false, $w);
    // nothing in it: nothing goes out of sight
    A('DF-empty', $q($st(array('journalToggles' => array($T('sent', 'Sent')), 'journalFields' => array($F('text', 'other', 'Other')))), $st(array())) === array(), 'asked for columns that hold nothing');
    // ...and its notes: everyone but the editors loses sight of them. The public ones are counted, whatever columns there are
    $off = array('query' => 'SELECT * FROM T', 'viewOptions' => array('journalEnabled' => false, 'journalKeyColumns' => array('PROPOSAL_ID')));
    $NOTES = function ($n) { $one = ($n === 1); return 'That version has the Report Journal off, and it is on now: restoring it switches the journal off, which hides this report\'s ' . $n . ' journal note' . ($one ? '' : 's')
        . ' from its viewers (while it is off, only administrators and this report\'s editors can reach ' . ($one ? 'it' : 'them') . '). ' . ($one ? 'It is kept, and shows' : 'They are kept, and show') . ' again when the journal is switched back on.'; };
    jf_reset(); rec('PROPOSAL_ID');
    A('DF-notes-none', $q($st(array()), $off) === array(), 'asked for a journal with nothing in it');
    jf_note(array('IS_PRIVATE' => 1, 'NOTE_TEXT' => 'between us'));
    A('DF-notes-private-alone', $q($st(array()), $off) === array(), 'a private note was counted');
    jf_note(array('NOTE_TEXT' => 'for everyone')); jf_note(array('REPORT_ID' => 200));
    $w = $q($st(array()), $off); A('DF-notes-one', $w === array($NOTES(1)), $w);
    jf_note(array('SCOPE' => 'row', 'ROW_KEY' => '1234')); jf_note(array('SCOPE' => 'row', 'ROW_KEY' => tag('OLD_ID', '7')));
    $w = $q($st(array()), $off); A('DF-notes', $w === array($NOTES(3)), $w);
    $w = $q($st(array()), array('query' => 'SELECT * FROM T', 'viewOptions' => array('journalKeyColumns' => array('PROPOSAL_ID')))); A('DF-notes-never-on', $w === array($NOTES(3)), $w);
    $put('nextstep', 2, 2); $w = $q($st($next), $off);
    A('DF-notes-and-columns', count($w) === 2 && strpos($w[0], 'the text column "Next step" (2 values) off the report') !== false && $w[1] === $NOTES(3), $w);
    A('DF-notes-confirmed', $q($st($next), $off, array('confirmed' => true)) === array(), 'asked again');
    A('DF-notes-still-on', $q($st(array()), $st(array('theme' => 'x'))) === array() && $q($off, $off) === array(), 'asked where nothing is switched off');
    $w = $q($off, $st(array())); A('DF-notes-on-again', count($w) === 1 && strpos($w[0], 'That version has the Report Journal ON, and it is off now: restoring it switches the journal on, which publishes this report\'s 3 journal notes') === 0, $w);
    // a password now, its envelope saying the journal is on
    $w = $q(array('encrypted' => true, 'content' => 'x', 'journal' => true), $off); A('DF-notes-sealed-now', count($w) === 2 && strpos($w[0], 'REMOVES the password') !== false && $w[1] === $NOTES(3), $w);
    // a table from before private notes: all of them; a count that fails: nothing said, the restore goes on
    $GLOBALS['DB']->fail = function ($sql) { return strpos($sql, 'IS_PRIVATE') !== false; }; $w = $q($st(array()), $off); A('DF-notes-older-table', $w === array($NOTES(4)), $w);
    $GLOBALS['DB']->fail = function ($sql) { return strpos($sql, 'PENUMBRA_JOURNAL') !== false; }; A('DF-notes-count-fails', $q($st(array()), $off) === array(), 'asked without a count');

    // odd definitions: a key that is a number, one key twice (the toggle's), a name that is a list, one with marks of its own, a long one
    jf_reset(); rec('PROPOSAL_ID'); foreach (array('2024' => 1, 'done' => 1, 'x' => 2, 'q' => 2, 'long' => 2) as $k => $s) $put((string)$k, $s, 1); $put('done', 2, 9, 100);
    $odd = $st(array('journalToggles' => array(array('key' => 2024, 'label' => 'Y'), $T('done', 'Seen'), 'junk', null), 'journalFields' => array($F('text', 'done', 'Twin'), $F('text', 'x', array('a')), $F('pick', 'q', "He said \"no\" & <b>left</b>"), $F('date', 'long', str_repeat("\xC3\xA9", 80)), $F('other', 'z', 'Z'), 'junk')));
    $w = $q($odd, $st(array()));
    A('DF-odd', $w === array('That version does not have the toggle "Y" (1 mark), the toggle "Seen" (1 mark), the text column "Next step" (1 value), the pick list "He said "no" & <b>left</b>" (1 value) and the date column "' . str_repeat("\xC3\xA9", 60) . '" (1 value): '
        . 'restoring it takes these columns off the report for everyone. What they hold is kept, and restoring the newer version brings it back; adding columns of the same names does not.'), $w);
    foreach (array('list' => array('journalEnabled' => true, 'journalKeyColumns' => array('PROPOSAL_ID'), 'journalToggles' => 'x', 'journalFields' => 'y'), 'empty' => array()) as $k => $vo) {
        $w = $q($odd, array('query' => 'SELECT * FROM T', 'viewOptions' => $vo)); A("DF-odd-version-$k", preg_grep('/the toggle "Y" \(1 mark\)/', $w) !== array(), $w);
    }
    A('DF-odd-now', $q(array('query' => 'SELECT * FROM T', 'viewOptions' => 'x'), $st(array())) === array(), 'asked for a report whose view options cannot be read');
    // many of them: seven by name
    jf_reset(); rec('PROPOSAL_ID'); $many = array(); foreach (range(1, 10) as $i) { $many[] = $T("t$i", "T$i"); $put("t$i", 1, $i); }
    $w = $q($st(array('journalToggles' => $many)), $st(array()));
    A('DF-many', count($w) === 1 && strpos($w[0], 'the toggle "T7" (7 marks) and 3 more: restoring it takes these columns off') !== false && strpos($w[0], '"T8"') === false, $w);
    // a password now, or a count that fails: no question of its own (as the others)
    A('DF-sealed', !preg_grep('/does not have/', $q(array('encrypted' => true, 'content' => 'x'), $st(array()))), 'asked where the columns cannot be read');
    $DB->fail = function ($sql) { return strpos($sql, 'PENUMBRA_JOURNAL_TOGGLE') !== false; };
    A('DF-count-fails', $q($st(array('journalToggles' => $many)), $st(array())) === array(), 'asked without a count');
}

// ---- what PHP said along the way: read it
foreach (array_unique(array_keys($ALLWARN)) as $w) if (stripos($w, 'undefined') !== false || stripos($w, 'deprecated') !== false) A('0-php', false, $w);
foreach ((array)glob($TMP . '/penumbra_uploads_*/*') as $p) @unlink($p);
foreach ((array)glob($TMP . '/penumbra_uploads_*', GLOB_ONLYDIR) as $p) @rmdir($p);
foreach ((array)glob($TMP . '/*') as $p) @unlink($p);
@rmdir($TMP);
echo "TOTAL pass=$PASS fail=$FAIL\n";
exit($FAIL ? 1 : 0);
