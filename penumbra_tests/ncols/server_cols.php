<?php
/**
 * ncols - several Notes columns in the journal's own endpoint: each note in its column, each column with its own type, what is
 * refused, a reply's column, an edit's, a delete's, a file's way out and back, bulk notes, an import, a page from before.
 *   server.py starts it: php -c ..\dbrestore\sqlite.ini server_cols.php <the app>
 * Tail must read "GREEN".
 */
ob_start(); require __DIR__ . '/head.php'; ob_end_clean();
$PASS = 0; $FAIL = 0;
function C($id, $ok, $d = '') { global $PASS, $FAIL; if ($ok) { $PASS++; echo "ok   $id\n"; } else { $FAIL++; echo "BUG  $id   " . (is_string($d) ? $d : json_encode($d, JSON_UNESCAPED_UNICODE)) . "\n"; } }
define('S', "\xE2\x90\x85");
function st(array $vo) { return json_encode(array('sql' => 'select 1', 'viewOptions' => $vo + array('journalEnabled' => true, 'journalRowNotes' => true, 'journalKeyColumns' => array('PROPOSAL_ID')))); }
// the report: Notes (discussion), PI feedback (shared, n1a), Internal (discussion, n2b), Old one (taken off, n3c)
$THREE = array('journalNotesMore' => array(
    array('key' => 'n1a', 'label' => 'PI feedback', 'mode' => 'shared', 'export' => true),
    array('key' => 'n2b', 'label' => 'Internal'),
    array('key' => 'n3c', 'label' => 'Old one', 'mode' => 'shared', 'off' => true)));
$GLOBALS['JF_ACCESS'] = array('lee' => true, 'pat' => true, 'kim' => true);
function fresh(array $vo) { jf_reset(true); $GLOBALS['JF_STATE'] = st($vo); }
function add($u, $key, $text, array $more = array(), $files = array(), $adm = false) {
    $b = $more + array('report_id' => 'jj', 'scope' => 'row', 'row_key' => $key, 'note_text' => $text);
    return jf_run('add', $u, array('body' => $files ? null : $b, 'post' => $files ? $b : array(), 'files' => $files, 'admin' => $adm));
}
function bad($r) { return array('code' => $r['code'], 'j' => $r['j'], 'thrown' => $r['thrown'], 'conflict' => $GLOBALS['CONFLICT'], 'warn' => array_slice($r['warn'], 0, 2), 'logs' => array_slice($r['logs'], 0, 2)); }
function okr($r) { return isset($r['j']['status']) && $r['j']['status'] === 'success' && $r['thrown'] === '' && !$r['warn'] && !$r['left_open']; }
function no($r, $part = '') { return isset($r['j']['status']) && $r['j']['status'] === 'error' && $r['thrown'] === '' && !$r['warn'] && ($part === '' || strpos($r['j']['message'], $part) !== false); }
function rows($w = '1 = 1') { return $GLOBALS['DB']->q("SELECT ID, ROW_KEY, NOTE_TEXT, NOTE_COL, PARENT_ID, CREATED_BY, IS_PRIVATE FROM PENUMBRA_JOURNAL WHERE $w ORDER BY ID"); }
function lastrow() { $r = rows(); return $r ? end($r) : null; }
function reads($what, $u, array $g = array()) { return jf_run($what, $u, array('method' => 'GET', 'get' => $g + array('report_id' => 'jj'))); }

// ---------------------------------------------------------------------------------------------- A: where a note goes
fresh($THREE);
$r = add('kim', '100', 'in the first'); $x = lastrow();
C('A1 the first column: no column on its row', okr($r) && $x['ROW_KEY'] === '100' && $x['NOTE_COL'] === null, array(bad($r), $x));
$r = add('kim', '100' . S . 'n2b', 'internal one'); $x = lastrow();
C('A2 another column: the row pure, the column beside it', okr($r) && $x['ROW_KEY'] === '100' && $x['NOTE_COL'] === 'n2b', array(bad($r), $x));
$r = add('kim', '100' . S . 'n1a', 'the PI says yes'); $x = lastrow();
C('A3 a Shared one takes its first note', okr($r) && $x['NOTE_COL'] === 'n1a', array(bad($r), $x));
$r = add('lee', '100' . S . 'n1a', 'the PI says no');
C('A4 ...and no second one: a conflict, nothing written', $GLOBALS['CONFLICT'] !== null && count(rows()) === 3, bad($r));
$r = add('lee', '100', 'second in the first'); $r2 = add('lee', '100' . S . 'n2b', 'second internal');
C('A5 the discussions take as many as come', okr($r) && okr($r2) && count(rows()) === 5, array(bad($r), bad($r2)));
$a = jf_aud($r2, 'JOURNAL_ADD'); $a1 = jf_aud($r, 'JOURNAL_ADD');
C('A6 the audit says the column, only for another than the first', $a && $a['after']['note_col'] === 'n2b' && $a1 && !array_key_exists('note_col', $a1['after']), array($a, $a1));
$r = add('kim', '101' . S . 'zz', 'a badly formed tail'); $x = lastrow();
C('A7 a tail that is no column is the row\'s own text', okr($r) && $x['ROW_KEY'] === '101' . S . 'zz' && $x['NOTE_COL'] === null, array(bad($r), $x));
$r = add('kim', '102' . S . 'n9z', 'not on the report');
C('A8 a column the report has not: refused for a viewer', no($r, 'not part of this report') && ($r['j']['code'] ?? '') === 'note_col' && count(rows()) === 6, bad($r));
$r = add('owner', '102' . S . 'n9z', 'added on screen, not saved yet'); $x = lastrow();
C('A9 ...taken from who can edit the report', okr($r) && $x['NOTE_COL'] === 'n9z', array(bad($r), $x));
$r = add('kim', '103' . S . 'n3c', 'taken off meanwhile');
C('A10 a column taken off: refused by name', no($r, '"Old one" was taken off'), bad($r));
$r = add('owner', '103' . S . 'n3c', 'an editor'); $r2 = add('owner', '103' . S . 'n3c', 'an editor again');
C('A11 ...an editor writes, as in a discussion', okr($r) && okr($r2), array(bad($r), bad($r2)));
$long = str_repeat('k', 1000);
$r = add('kim', $long . S . 'n2b', 'the longest key'); $x = lastrow();
C('A12 the 1,000 bytes are the row\'s part', okr($r) && $x['ROW_KEY'] === $long && $x['NOTE_COL'] === 'n2b', bad($r));
$r = add('kim', $long . 'k' . S . 'n2b', 'one too many');
C('A13 ...and no more', no($r, 'too long'), bad($r));
$r = add('kim', "\xE2\x90\x82OLD\xE2\x90\x83" . 'x' . S . 'n2b', 'a filed form');
C('A14 a filed form is refused under a column too', no($r, 'not valid'), bad($r));
$r = add('kim', S . 'n2b', 'no row at all');
C('A15 a column without a row is refused', no($r, 'row_key is required'), bad($r));
$r = add('kim', '104' . S . 'n1a', 'private in a shared one', array('private' => true));
C('A16 no private note in a Shared column', no($r, 'shared, so it cannot be private'), bad($r));
$r = add('kim', '104' . S . 'n2b', 'private in a discussion', array('private' => true)); $x = lastrow();
C('A17 ...but in a discussion beside it', okr($r) && (int)$x['IS_PRIVATE'] === 1 && $x['NOTE_COL'] === 'n2b', bad($r));

// ---------------------------------------------------------------------------------------------- B: replies
fresh($THREE);
add('kim', '100' . S . 'n2b', 'root in Internal');                     // 1
$r = add('lee', '100', 'a reply that names no column', array('parent_id' => 1)); $x = lastrow();   // 2
C('B1 a reply is in its thread\'s column, whatever the page sent', okr($r) && $x['NOTE_COL'] === 'n2b' && (int)$x['PARENT_ID'] === 1, array(bad($r), $x));
$r = add('lee', '100' . S . 'n1a', 'a reply that names another', array('parent_id' => 2)); $x = lastrow();   // 3
C('B2 ...a reply to a reply too', okr($r) && $x['NOTE_COL'] === 'n2b' && (int)$x['PARENT_ID'] === 1, array(bad($r), $x));
$DB->x('UPDATE PENUMBRA_JOURNAL SET NOTE_COL = NULL WHERE ID = 2');
$r = add('kim', '100', 'a reply to one that lost its column', array('parent_id' => 2)); $x = lastrow();   // 4
C('B3 the thread\'s first note decides, not the reply answered', okr($r) && $x['NOTE_COL'] === 'n2b', array(bad($r), $x));
$one = reads('row_notes_one', 'kim', array('kind' => 'row', 'row_key' => '100' . S . 'n2b'));
C('B4 ...in every read', okr($one) && count($one['j']['notes']) === 4, bad($one));
$one = reads('row_notes_one', 'kim', array('kind' => 'row', 'row_key' => '100'));
C('B5 ...so nothing shows in the first column', okr($one) && count($one['j']['notes']) === 0, bad($one));
add('kim', '100' . S . 'n3c', 'x', array(), array(), true); $id = (int)lastrow()['ID'];
$r = add('lee', '100' . S . 'n3c', 'a reply in a column taken off', array('parent_id' => $id));
C('B6 a reply is taken where its thread is, off the report or not', okr($r) && lastrow()['NOTE_COL'] === 'n3c', bad($r));

// ---------------------------------------------------------------------------------------------- C: reading
fresh($THREE);
add('kim', '100', 'first'); add('kim', '100' . S . 'n2b', 'internal'); add('kim', '100' . S . 'n1a', 'feedback'); add('owner', '100' . S . 'n3c', 'old'); add('kim', '200' . S . 'n2b', 'only here');
$r = reads('row_notes', 'kim');
C('C1 a page from before gets the first column\'s alone', okr($r) && $r['j']['counts'] === array('100' => 1) && count($r['j']['notes']['100']) === 1, bad($r));
$r = reads('row_notes', 'kim', array('note_cols' => '1'));
C('C2 one that knows them gets all, each under its note key', okr($r) && $r['j']['counts'] == array('100' => 1, '100' . S . 'n2b' => 1, '100' . S . 'n1a' => 1, '100' . S . 'n3c' => 1, '200' . S . 'n2b' => 1), $r['j']['counts'] ?? bad($r));
C('C3 ...the notes with their column, the first\'s without', !isset($r['j']['notes']['100'][0]['NOTE_COL']) && $r['j']['notes']['100' . S . 'n2b'][0]['NOTE_COL'] === 'n2b' && $r['j']['notes']['100' . S . 'n2b'][0]['ROW_KEY'] === '100', $r['j']['notes'] ?? '');
C('C4 the answer says that several are possible', $r['j']['cols_ready'] === true, '');
$r = reads('list', 'kim');
$cols = array(); foreach ($r['j']['data'] as $n) $cols[$n['NOTE_TEXT']] = array_key_exists('NOTE_COL', $n) ? $n['NOTE_COL'] : 'none';
C('C5 the journal\'s list says each note\'s column', okr($r) && $cols == array('first' => 'none', 'internal' => 'n2b', 'feedback' => 'n1a', 'old' => 'n3c', 'only here' => 'n2b') && $r['j']['cols_ready'] === true, $cols);
$r = reads('row_notes_one', 'kim', array('kind' => 'row', 'row_key' => '100' . S . 'n1a'));
C('C6 one cell\'s notes: that column\'s', okr($r) && count($r['j']['notes']) === 1 && $r['j']['notes'][0]['NOTE_TEXT'] === 'feedback' && $r['j']['notes'][0]['NOTE_COL'] === 'n1a', bad($r));
$r = reads('row_notes_one', 'kim', array('kind' => 'row', 'row_key' => '100'));
C('C7 ...the first\'s for the plain key', okr($r) && count($r['j']['notes']) === 1 && $r['j']['notes'][0]['NOTE_TEXT'] === 'first', bad($r));
$r = reads('row_notes_one', 'kim', array('kind' => 'pivot', 'row_key' => 'A' . S . 'n1a'));
C('C8 a pivot row\'s key is not taken apart', okr($r) && $r['j']['notes'] === array(), bad($r));

// ---------------------------------------------------------------------------------------------- D: editing
fresh($THREE);
add('kim', '100', 'mine in the first'); add('kim', '100' . S . 'n1a', 'the shared one');
$r = jf_run('edit', 'lee', array('body' => array('note_id' => 2, 'note_text' => 'lee changed the shared one', 'base_text' => 'the shared one')));
C('D1 anyone changes a Shared column\'s note', okr($r) && rows('ID = 2')[0]['NOTE_TEXT'] === 'lee changed the shared one', bad($r));
$a = jf_aud($r, 'JOURNAL_EDIT');
C('D2 ...the audit with its column', $a && $a['after']['note_col'] === 'n1a' && $a['after']['shared'] === true, $a);
$r = jf_run('edit', 'lee', array('body' => array('note_id' => 1, 'note_text' => 'lee in the first')));
C('D3 not a note of the discussion beside it', no($r, 'author can edit'), bad($r));
$r = jf_run('edit', 'kim', array('body' => array('note_id' => 1, 'note_text' => 'kim in the first')));
C('D4 its writer does', okr($r) && rows('ID = 1')[0]['NOTE_TEXT'] === 'kim in the first', bad($r));
$r = jf_run('edit', 'kim', array('body' => array('note_id' => 2, 'note_text' => 'stale', 'base_text' => 'the shared one')));
C('D5 a stale save of the Shared one is told', $GLOBALS['CONFLICT'] !== null && rows('ID = 2')[0]['NOTE_TEXT'] === 'lee changed the shared one', bad($r));
$r = jf_run('set_private', 'kim', array('body' => array('note_id' => 1, 'private' => true)));
C('D6 a discussion\'s thread goes private', okr($r) && (int)rows('ID = 1')[0]['IS_PRIVATE'] === 1, bad($r));
$DB->x("UPDATE PENUMBRA_JOURNAL SET CREATED_BY = 'kim' WHERE ID = 2");
$r = jf_run('set_private', 'kim', array('body' => array('note_id' => 2, 'private' => true)));
C('D7 a Shared column\'s note never, by the column\'s name', no($r, 'one shared note a row in PI feedback'), bad($r));
// the other way round: the first Shared, another a discussion
fresh(array('journalNotesMode' => 'shared', 'journalNotesLabel' => 'Summary', 'journalNotesMore' => array(array('key' => 'n2b', 'label' => 'Notes'))));
add('kim', '100', 'the summary'); add('kim', '100' . S . 'n2b', 'kim talks');
$r = add('lee', '100', 'a second summary'); $c1 = $GLOBALS['CONFLICT'];
$r2 = add('lee', '100' . S . 'n2b', 'lee talks');
C('D8 the first Shared, the second a discussion', $c1 !== null && okr($r2) && count(rows()) === 3, array(bad($r), bad($r2)));
$r = jf_run('edit', 'lee', array('body' => array('note_id' => 1, 'note_text' => 'lee sums up', 'base_text' => 'the summary')));
$r2 = jf_run('edit', 'lee', array('body' => array('note_id' => 2, 'note_text' => 'not mine')));
C('D9 ...each with its own rules', okr($r) && no($r2, 'author can edit'), array(bad($r), bad($r2)));
// the first taken off, a Shared setting left on it: a discussion as far as the server goes, still readable
fresh(array('journalNotesFirstOff' => true, 'journalNotesMode' => 'shared') + $THREE);
$r = add('adm', '100', 'from before', array(), array(), true); $n10 = count(rows());
$r2 = add('kim', '100', 'a page from before');
C('D10 the first taken off while others stay: as any other column taken off - who edits the report writes there, a page of before is told', okr($r) && no($r2, 'The Notes column "Notes" was taken off') && count(rows()) === $n10, array(bad($r), bad($r2)));
$r = add('kim', '100', 'a reply there', array('parent_id' => 1));
C('D11 ...a reply goes where its thread is', okr($r) && count(rows()) === $n10 + 1 && lastrow()['NOTE_COL'] === null, bad($r));
fresh(array('journalRowNotes' => false) + $THREE);
$r = add('kim', '100', 'row notes off');
C('D12 row notes off: the first still takes one, as the one column of old did', okr($r) && lastrow()['NOTE_COL'] === null, bad($r));

// ---------------------------------------------------------------------------------------------- E: deleting, files, restore
fresh($THREE);
add('kim', '100', 'keep me');
$up = jf_upload($SMALL, 'letter.pdf');
$r = add('kim', '100' . S . 'n1a', 'the letter', array(), $up['files']); $nid = (int)lastrow()['ID'];
C('E1 a file goes into a column', okr($r) && lastrow()['NOTE_COL'] === 'n1a', bad($r));
$r = reads('list', 'kim');
$fl = null; foreach ($r['j']['data'] as $n) if ((int)$n['ID'] === $nid) $fl = $n;
C('E2 ...listed with it', $fl && $fl['NOTE_COL'] === 'n1a' && $fl['ATTACH_NAME'] === 'letter.pdf', $fl);
$r = jf_run('files_zip', 'kim', array('body' => array('report_id' => 'jj', 'note_ids' => array($nid))));
C('E3 the zip\'s index names the column', strpos($r['out'], 'Row: 100 (PI feedback)') !== false, substr($r['out'], 0, 400));
$r = jf_run('delete', 'lee', array('body' => array('note_id' => $nid)));
C('E4 a viewer deletes no Shared note with another\'s file', no($r), bad($r));
$r = jf_run('delete', 'kim', array('body' => array('note_id' => $nid)));
$cp = $DB->q('SELECT NOTE_COPY FROM PENUMBRA_FILES WHERE DELETED_AT IS NOT NULL'); $cp = $cp ? json_decode($cp[0]['NOTE_COPY'], true) : null;
C('E5 deleted, its copy keeps the column', okr($r) && $cp && $cp['NOTE_COL'] === 'n1a' && $cp['ROW_KEY'] === '100', array(bad($r), $cp));
$r = reads('files_deleted', 'kim');
C('E6 Deleted files say it', okr($r) && ($r['j']['data'][0]['note']['note_col'] ?? '') === 'n1a', $r['j']['data'] ?? bad($r));
$fid = (int)$DB->one('SELECT ID FROM PENUMBRA_FILES')['ID'];
$r = jf_run('file_restore', 'kim', array('body' => array('report_id' => 'jj', 'file_id' => $fid))); $x = lastrow();
C('E7 restored, it is back in its column', okr($r) && $x['NOTE_COL'] === 'n1a' && $x['ROW_KEY'] === '100' && $x['PARENT_ID'] === null, array(bad($r), $x));
// a file on a row's Shared note, the note written anew meanwhile: back as a reply of the note that column has now - not of the first column's
$up = jf_upload($OTHER, 'note.pdf');
fresh($THREE);
add('kim', '100', 'first column\'s');                                               // 1
add('kim', '100' . S . 'n1a', 'the shared one');                                    // 2
$r = add('lee', '100' . S . 'n1a', 'lee adds a file', array('parent_id' => 2), $up['files']);   // 3
C('E8 a file on a Shared note is its uploader\'s reply', okr($r) && (int)lastrow()['PARENT_ID'] === 2 && lastrow()['NOTE_COL'] === 'n1a', bad($r));
jf_run('delete', 'owner', array('body' => array('note_id' => 2)));
add('kim', '100' . S . 'n1a', 'a new shared one'); $new = (int)lastrow()['ID'];
$fid = (int)$DB->one('SELECT ID FROM PENUMBRA_FILES')['ID'];
$r = jf_run('file_restore', 'owner', array('body' => array('report_id' => 'jj', 'file_id' => $fid))); $x = rows('ID = 3')[0];
C('E9 restored, it goes under the note that column has now', okr($r) && (int)$x['PARENT_ID'] === $new && $x['NOTE_COL'] === 'n1a', array(bad($r), $x, rows()));
// the first column's file: no column in its copy, back in the first
fresh($THREE);
$up = jf_upload($SMALL, 'a.pdf'); add('kim', '100', 'first with a file', array(), $up['files']);
jf_run('delete', 'kim', array('body' => array('note_id' => 1)));
$cp = json_decode((string)$DB->one('SELECT NOTE_COPY FROM PENUMBRA_FILES')['NOTE_COPY'], true);
$r = jf_run('file_restore', 'kim', array('body' => array('report_id' => 'jj', 'file_id' => 1))); $x = lastrow();
C('E10 the first column\'s: as before', okr($r) && !array_key_exists('NOTE_COL', $cp) && $x['NOTE_COL'] === null, array(bad($r), $cp, $x));
// deleting a Shared note's replies' questions: one note per column
fresh($THREE);
add('kim', '100' . S . 'n1a', 'the shared one'); add('lee', '100' . S . 'n2b', 'lee talks');
$r = jf_run('edit', 'lee', array('body' => array('note_id' => 1, 'note_text' => '', 'base_text' => 'the shared one')));
C('E11 anyone clears a Shared column\'s note without files', okr($r) && count(rows()) === 1, bad($r));
$r = jf_run('delete', 'kim', array('body' => array('note_id' => 2)));
C('E12 nobody another\'s note in a discussion', no($r), bad($r));

// ---------------------------------------------------------------------------------------------- F: many rows at once, an import
fresh($THREE);
$bulk = function ($u, array $more, $adm = false) { return jf_run('add_notes_bulk', $u, array('admin' => $adm, 'body' => $more + array('report_id' => 'jj', 'note_text' => 'on many', 'row_keys' => array('1', '2', '3')))); };
$r = $bulk('kim', array());
C('F1 bulk without a column: the first', okr($r) && count(rows('NOTE_COL IS NULL')) === 3, bad($r));
$r = $bulk('kim', array('note_col' => 'n2b'));
C('F2 bulk into a column', okr($r) && count(rows("NOTE_COL = 'n2b'")) === 3 && jf_aud($r, 'JOURNAL_ADD')['after']['note_col'] === 'n2b', bad($r));
$r = $bulk('kim', array('note_col' => 'n1a'));
C('F3 never into a Shared one, by its name', no($r, 'The Notes column "PI feedback" is a Shared note') && count(rows()) === 6, bad($r));
$r = $bulk('kim', array('note_col' => 'n3c')); $r2 = $bulk('kim', array('note_col' => 'nope!')); $r3 = $bulk('kim', array('note_col' => array('x')));
C('F4 nor into one taken off, nor a badly formed one', no($r, 'was taken off') && no($r2, 'not part of this report') && no($r3, 'not part of this report') && count(rows()) === 6, array(bad($r), bad($r2), bad($r3)));
$odd = array(); foreach (array('nope!', 'N2B', "n2b\n", 'n', 'n' . str_repeat('a', 40), ' n2b') as $x) { $r = $bulk('owner', array('note_col' => $x)); $odd[] = no($r, 'not part of this report') ? 1 : array($x, bad($r)); }
C('F4b ...a badly formed one not even from who edits the report', $odd === array(1, 1, 1, 1, 1, 1) && count(rows()) === 6, $odd);
fresh(array('journalNotesFirstOff' => true) + array('journalNotesMore' => array(array('key' => 'n2b', 'label' => 'Internal'))));
$r = $bulk('kim', array()); $r2 = $bulk('kim', array('note_col' => ''));
C('F5 the first off: a page of before, which means that one, is told', no($r, 'The Notes column "Notes" was taken off') && no($r2, 'was taken off') && count(rows()) === 0, array(bad($r), bad($r2)));
$r = $bulk('kim', array('note_col' => 'n2b'));
C('F5b ...and the one that is on takes them', okr($r) && count(rows("NOTE_COL = 'n2b'")) === 3, bad($r));
$r = $bulk('kim', array('note_col' => 'n2b', 'row_keys' => array('1', '2' . S . 'n2b')));
C('F5c a key with a column in it is no row key', no($r, 'row references are not valid') && count(rows()) === 3, bad($r));
$r = jf_run('import_notes', 'adm', array('admin' => true, 'body' => array('report_id' => 'jj', 'author_name' => 'Old system', 'note_col' => 'n2b', 'notes' => array(array('row_key' => '9' . S . 'n2b', 'text' => 'one')))));
C('F5d ...in an import neither', no($r, 'a row reference that is not valid') && count(rows()) === 3, bad($r));
fresh($THREE);
add('kim', '1', 'there is one'); add('kim', '2' . S . 'n2b', 'and one in Internal');
$imp = function (array $more) { return jf_run('import_notes', 'adm', array('admin' => true, 'body' => $more + array('report_id' => 'jj', 'author_name' => 'Old system', 'notes' => array(array('row_key' => '1', 'text' => 'one'), array('row_key' => '2', 'text' => 'two'))))); };
$r = $imp(array());
C('F6 an import skips the rows with a note in that column', okr($r) && $r['j']['count'] === 1 && $r['j']['skipped'] === 1 && lastrow()['ROW_KEY'] === '2' && lastrow()['NOTE_COL'] === null, bad($r));
$r = $imp(array('note_col' => 'n2b'));
C('F7 ...of any column', okr($r) && $r['j']['count'] === 1 && $r['j']['skipped'] === 1 && lastrow()['ROW_KEY'] === '1' && lastrow()['NOTE_COL'] === 'n2b', bad($r));

// ---------------------------------------------------------------------------------------------- G: mails
fresh($THREE);
$m = array('mentions' => array(array('user' => 'lee', 'name' => 'Lee Park')), 'row_snapshot' => json_encode(array('PROPOSAL_ID' => '100')));
$r = add('kim', '100' . S . 'n2b', 'look at this, @lee', $m); $b1 = json_encode($GLOBALS['MAIL']);
C('G1 the mail names the column', okr($r) && strpos($b1, 'in Internal<') !== false, substr($b1, 0, 900));
$r = add('lee', '100' . S . 'n2b', 'I did', array('parent_id' => 1)); $b2 = json_encode($GLOBALS['MAIL']);
C('G2 ...a reply\'s too', okr($r) && strpos($b2, 'in Internal<') !== false, substr($b2, 0, 900));
$r = add('kim', '100', 'and here, @lee', $m); $b3 = json_encode($GLOBALS['MAIL']);
C('G3 with several, the first by its name', okr($r) && strpos($b3, 'in Notes<') !== false, substr($b3, 0, 900));
fresh(array('journalNotesMore' => array(array('key' => 'n3c', 'label' => 'Old one', 'off' => true))));
$r = add('kim', '100', 'one is off, @lee', $m); $b5 = json_encode($GLOBALS['MAIL']);
C('G3b one on the report, called Notes, another taken off: no name', okr($r) && strpos($b5, 'On the row <strong>PROPOSAL_ID: 100<') !== false && strpos($b5, ', in ') === false, substr($b5, 0, 900));
fresh(array());
$r = add('kim', '100', 'one column, @lee', $m); $b4 = json_encode($GLOBALS['MAIL']);
C('G4 the one column of old: not a word more', okr($r) && strpos($b4, 'On the row <strong>PROPOSAL_ID: 100<') !== false && strpos($b4, ', in ') === false, substr($b4, 0, 900));

// ---------------------------------------------------------------------------------------------- H: the table without NOTE_COL
$GLOBALS['NC_HASCOL'] = false;
fresh($THREE);
$r = add('kim', '100', 'the first works'); $r2 = add('owner', '100' . S . 'n2b', 'the second cannot yet');
C('H1 without NOTE_COL one column, the others refused in words', okr($r) && no($r2, 'the journal table needs an update first') && $DB->one('SELECT COUNT(*) AS N FROM PENUMBRA_JOURNAL')['N'] === '1', array(bad($r), bad($r2)));
$r = reads('row_notes', 'kim', array('note_cols' => '1')); $r2 = reads('list', 'kim'); $r3 = reads('row_notes_one', 'kim', array('kind' => 'row', 'row_key' => '100' . S . 'n2b'));
C('H2 every read works and says so', okr($r) && $r['j']['cols_ready'] === false && okr($r2) && $r2['j']['cols_ready'] === false && okr($r3) && $r3['j']['notes'] === array(), array(bad($r), bad($r2), bad($r3)));
$GLOBALS['NC_HASCOL'] = true;

// ---------------------------------------------------------------------------------------------- I: a password report
jf_reset(true); $GLOBALS['JF_STATE'] = '{"encrypted":true,"content":"xx","journal":true}';
$r = add('kim', '100' . S . 'n2b', 'one'); $r2 = add('lee', '100' . S . 'n2b', 'two'); $r3 = add('lee', '100' . S . 'N2B', 'three');
C('I1 its columns cannot be read here: any well-formed one is taken, as a discussion', okr($r) && okr($r2) && count(rows("NOTE_COL = 'n2b'")) === 2 && okr($r3) && lastrow()['ROW_KEY'] === '100' . S . 'N2B', array(bad($r), bad($r2), bad($r3)));
$r = $bulk('kim', array('note_col' => 'N2B')); $r2 = $bulk('kim', array('note_col' => 'n7'));
C('I2 ...a badly formed one is not', no($r, 'not part of this report') && okr($r2) && count(rows("NOTE_COL = 'n7'")) === 3, array(bad($r), bad($r2)));

echo "PASS: $PASS   FAIL: $FAIL\n" . ($FAIL ? 'RED' : 'GREEN') . "\n";
