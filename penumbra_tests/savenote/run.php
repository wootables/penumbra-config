<?php
/**
 * Suite "savenote" (2026-12-14): the Save dialog's optional Comment.
 *   - save_server_state.php reads it (one line, 500 characters, none on a Bulk settings save) and puts it on the save's
 *     version row (SOURCE_DATA.note) and into the reviewers' email; never into the report.
 *   - penumbra_verified.php's 'review' mail shows it as a Comment row.
 *   - main.js sends it, shows it in the version list and under the open entry's head; index.php has the box.
 *   - a plain viewer's audit rows come without it (get_audit_log.php's keep list).
 * Run: php -n run.php [<app dir>]     (the live app when none is given; add -d extension=mbstring for S11 / S12)
 * Exit 0 = all green, 1 = a red, 2 = could not run.
 */
date_default_timezone_set('America/New_York');
$app = isset($argv[1]) ? rtrim($argv[1], "/\\") : '';
if ($app === '') $app = '\\\\oitras.oit.ncsu.edu\\c$\\inetpub\\wwwroot\\sponsor_migration\\penumbra';
if ($app === '' || !is_file($app . '/save_server_state.php')) { fwrite(STDERR, "usage: php -n run.php [<app dir>]\n"); exit(2); }
require $app . '/penumbra_verified.php';
require $app . '/penumbra_email_shell.php';

$pass = 0; $fail = 0;
function ok($name, $cond, $got = null) {
    global $pass, $fail;
    if ($cond) { $pass++; return; }
    $fail++;
    echo "RED  $name" . ($got !== null ? '   got: ' . json_encode($got) : '') . "\n";
}
function eq($name, $got, $want) { ok($name, $got === $want, $got); }
function has($name, $hay, $needle) { ok($name, strpos($hay, $needle) !== false); }
function hasnt($name, $hay, $needle) { ok($name, strpos($hay, $needle) === false); }

/* ---- S: the endpoint's own lines, lifted and run ---- */
$php = str_replace("\r\n", "\n", file_get_contents($app . '/save_server_state.php'));
$a = strpos($php, "\$save_note = '';");
$z = ($a === false) ? false : strpos($php, "\n}\n", $a);
if ($a === false || $z === false) { echo "RED  S0 the note block was not found in save_server_state.php\n"; exit(1); }
$block = substr($php, $a, $z + 3 - $a);
ok('S0 the block is small', strlen($block) < 1100, strlen($block));
function noteOf($data, $bulk_batch = '') {
    global $block;
    eval($block);
    return $save_note;
}
eq('S1 plain', noteOf(array('note' => 'Fixed the FY filter')), 'Fixed the FY filter');
eq('S2 trimmed', noteOf(array('note' => "  spaced \t ")), 'spaced');
eq('S3 a line break folds to one space', noteOf(array('note' => "one\r\ntwo\n\nthree")), 'one two three');
eq('S4 control characters go', noteOf(array('note' => "a\x00b\x1Fc\x7Fd")), 'a b c d');
eq('S5 none sent', noteOf(array()), '');
eq('S6 not text: a list', noteOf(array('note' => array('x'))), '');
eq('S7 not text: a number', noteOf(array('note' => 5)), '');
eq('S8 only spaces', noteOf(array('note' => "  \n ")), '');
eq('S9 a Bulk settings save carries none', noteOf(array('note' => 'x'), 'batch1'), '');
$long = str_repeat('a', 600);
eq('S10 cut at 500', strlen(noteOf(array('note' => $long))), 500);
if (function_exists('mb_substr')) {
    $u = str_repeat("\xC3\xA9", 600);   // 600 x e-acute, 2 bytes each
    $got = noteOf(array('note' => $u));
    eq('S11 cut by characters, not bytes', mb_strlen($got, 'UTF-8'), 500);
    ok('S12 the cut text is still valid UTF-8', json_encode(array('note' => $got)) !== false);
}
eq('S13 markup is kept as typed (escaped where shown)', noteOf(array('note' => '<b>x</b> & "y"')), '<b>x</b> & "y"');

/* ---- W: where the endpoint puts it ---- */
has('W1 on the UPDATE version row', $php, "if (\$save_note !== '') { \$auditExtra['note'] = \$save_note; }");
has('W2 on the CREATE row', $php, "logPenumbraAudit(\$numeric_report_id, 'CREATE', null, \$after_json, null, \$save_note !== '' ? array('note' => \$save_note) : null);");
has('W3 in the review mail', $php, "'why' => \$save_note)");
ok('W4 the extra is set before the version row is written', strpos($php, "\$auditExtra['note']") < strpos($php, "\$pnbVerRow = logPenumbraAudit("));
// never in the report: the note is not written into the state, the title or the AFTER snapshot
hasnt('W5 not in the AFTER snapshot', $php, "\$after_json_obj['note']");
eq('W6 $save_note is used in exactly these places', substr_count($php, '$save_note'), 14);
$db = file_get_contents($app . '/db_connection.php');
has('W7 logPenumbraAudit merges the extra keys into SOURCE_DATA', $db, 'foreach ($extra_source as $xk => $xv) { $source_data[$xk] = $xv; }');

/* ---- M: the reviewers' mail ---- */
$m = penumbraVerifyMail('review', 'Awards', 'awd', array('who' => 'Al', 'what' => 'Changed: SQL', 'why' => 'Fixed the FY filter'));
has('M1 Comment row', $m['html'], 'Comment');
has('M2 the text', $m['html'], 'Fixed the FY filter');
ok('M3 after the Change row', strpos($m['html'], 'Changed: SQL') < strpos($m['html'], 'Fixed the FY filter'));
$m0 = penumbraVerifyMail('review', 'Awards', 'awd', array('who' => 'Al', 'what' => 'Changed: SQL'));
hasnt('M4 no comment, no row', $m0['html'], 'Comment');
$m1 = penumbraVerifyMail('review', 'Awards', 'awd', array('who' => 'Al', 'what' => 'Changed: SQL', 'why' => '   '));
eq('M5 only spaces = no row', $m1['html'], $m0['html']);
$mx = penumbraVerifyMail('review', 'Awards', 'awd', array('who' => 'Al', 'why' => '<script>alert(1)</script> & "q"'));
hasnt('M6 escaped', $mx['html'], '<script>alert(1)');
has('M7 escaped text present', $mx['html'], '&lt;script&gt;alert(1)');
eq('M8 the subject does not carry it', $mx['subject'], $m0['subject']);
foreach (array('added', 'removed', 'remind', 'soon', 'expired') as $kind) {
    $mk = penumbraVerifyMail($kind, 'Awards', 'awd', array('who' => 'Al', 'why' => 'ZZWHYZZ'));
    hasnt("M9 $kind mail does not carry it", $mk['html'], 'ZZWHYZZ');
}

/* ---- V: a plain viewer never gets it ---- */
$al = file_get_contents($app . '/get_audit_log.php');
if (preg_match('/\$keepKeys = array\((.*?)\);/s', $al, $mm)) {
    hasnt('V1 the viewer keep list has no note', $mm[1], "'note'");
    has('V1b ...and still is the keep list', $mm[1], "'changed' => 1");
} else { ok('V1 keep list found', false); }
has('V2 the keep list is applied by intersection', $al, 'array_intersect_key($lg[\'SOURCE_DATA\'], $keepKeys)');
$sp = file_get_contents($app . '/penumbra_sched_people.php');
ok('V3 the schedule scrub list has no note', !preg_match("/'changed',[^)]*'note'/", $sp) && !preg_match("/'note',[^)]*'changed'/", $sp));

/* ---- P: the page ---- */
$ix = file_get_contents($app . '/index.php');
has('P1 the box', $ix, '<textarea id="serverSaveNoteInput" rows="1" maxlength="500"');
has('P2 labelled', $ix, '<label for="serverSaveNoteInput">Comment:</label>');
has('P3 described by its hint', $ix, 'aria-describedby="serverSaveNoteHint"');
ok('P4 after the title, before the overwrite tick', strpos($ix, 'id="serverSaveTitleInput"') < strpos($ix, 'id="serverSaveNoteInput"')
    && strpos($ix, 'id="serverSaveNoteInput"') < strpos($ix, 'id="serverSaveOverwriteContainer"'));
ok('P5 in the server tab, not the local one', strpos($ix, 'id="serverSaveNoteInput"') > strpos($ix, 'id="serverSaveIdInput"'));
eq('P6 once', substr_count($ix, 'id="serverSaveNoteInput"'), 1);

$js = $jsMain = file_get_contents($app . '/js/main.js');
// (2026-12-16, vhmod) the version list, the diffs and the restores moved to js/penumbra_versions.js: read as one text, with main.js's line ends
$vhF = $app . '/js/penumbra_versions.js';
if (is_file($vhF)) $js .= str_replace("\n", "\r\n", str_replace("\r\n", "\n", file_get_contents($vhF)));
has('J1 sent with the save', $js, "note: window._pnbNoteClip($('#serverSaveNoteInput').val()) || undefined,");
ok('J2 ...inside the save_server_state.php request', ($p = strpos($js, "url: 'save_server_state.php'")) !== false
    && ($q = strpos($js, "note: window._pnbNoteClip($('#serverSaveNoteInput')", $p)) !== false && $q - $p < 1500, isset($q) ? $q - $p : null);
has('J3 emptied on every open', $js, "\$('#serverSaveNoteInput').val('');   // (2026-12-14, savenote) each open");
has('J4 emptied after a save', $js, "\$('#serverSaveNoteInput').val('');   // (savenote) that comment went with this save");
has('J5 focus on an overwrite', $js, 'if (noteBox && overBox && overBox.checked && noteBox.getClientRects().length) { field = noteBox; }');
has('J6 Enter saves', $js, "\$(document).on('keydown', '#serverSaveNoteInput', function (e) {");
has('J7 the list row', $js, "+ _auditVerNoteHtml(e) + _auditVerTagsHtml(e) + '</button>';");
has('J8 the open entry head', $js, "+ savedFrom + acts +\r\n                _auditHeadNoteHtml(row));");
has('J8b ...which escapes the text', $js, "'<span class=\"audit-note-text\"><b>Comment:</b> ' + escapeHtml(n) + '</span>'");
has('J9 escaped in the list', $js, "escapeHtml('Comment: ' + n) + '\">' + escapeHtml(n) + '</span>'");
has('J10 only on a save, a create or a rollback', $js, "if (typeof n !== 'string' || !_auditNoteAction(e)) return '';");
has('J10b', $js, "function _auditNoteAction(e) { return !!e && (e.ACTION === 'UPDATE' || e.ACTION === 'CREATE' || e.ACTION === 'ROLLBACK'); }");
eq('J11 main.js has no bare LF line', substr_count($jsMain, "\n"), substr_count($jsMain, "\r\n"));

$css = file_get_contents($app . '/css/main.css');
has('C1 list line style', $css, '.audit-ver-note {');
has('C2 head line style', $css, '.audit-diff-head .audit-diff-why {');
has('C3 box style', $css, '.save-form-container .save-note-row textarea {');

/* ==== savenote2: the comment added or changed later, from Version History (version_note.php) ==== */
$vn = str_replace("\r\n", "\n", file_get_contents($app . '/version_note.php'));
foreach (array('pnbVnClean', 'pnbVnApply') as $fn) {
    $a = strpos($vn, "function $fn(");
    $z = ($a === false) ? false : strpos($vn, "\n}\n", $a);
    if ($a === false || $z === false) { echo "RED  N0 $fn was not found in version_note.php\n"; exit(1); }
    eval(substr($vn, $a, $z + 3 - $a));
}
eq('N1 clean: plain', pnbVnClean('  Fixed the join '), 'Fixed the join');
eq('N2 clean: one line', pnbVnClean("a\r\nb\tc"), 'a b c');
eq('N3 clean: not text', pnbVnClean(array('x')), '');
eq('N4 clean: 500 at most', strlen(pnbVnClean(str_repeat('a', 900))), 500);
eq('N5 clean: the same rule as the save', pnbVnClean("x\x00y  "), noteOf(array('note' => "x\x00y  ")));

$sd = array('ip_address' => '10.0.0.1', 'referrer' => 'r', 'changed' => array('cats' => array('sql')), 'message' => 'Changed: SQL');
$r = pnbVnApply($sd, 'Why', 'jdoe', '2026-12-14 09:00');
eq('A1 added: changed', $r['changed'], true);
eq('A2 added: the old text was none', $r['old'], '');
eq('A3 added: note, who, when', array($r['sd']['note'], $r['sd']['note_by'], $r['sd']['note_at']), array('Why', 'jdoe', '2026-12-14 09:00'));
$kept = $r['sd']; unset($kept['note'], $kept['note_by'], $kept['note_at']);
eq('A4 added: every other key is as it was', $kept, $sd);
$r2 = pnbVnApply($r['sd'], 'Why', 'other', '2026-12-15 10:00');
eq('A5 the same text: nothing changes', array($r2['changed'], $r2['sd']), array(false, $r['sd']));
$r3 = pnbVnApply($r['sd'], 'Why not', 'other', '2026-12-15 10:00');
eq('A6 changed: the new text, by the one who changed it', array($r3['changed'], $r3['old'], $r3['sd']['note'], $r3['sd']['note_by'], $r3['sd']['note_at']),
    array(true, 'Why', 'Why not', 'other', '2026-12-15 10:00'));
$r4 = pnbVnApply($r['sd'], '', 'other', '2026-12-15 10:00');
eq('A7 cleared: all three keys go, the rest stays', array($r4['changed'], $r4['old'], $r4['sd']), array(true, 'Why', $sd));
$r5 = pnbVnApply($sd, '', 'jdoe', 'x');
eq('A8 clearing none: nothing changes', array($r5['changed'], $r5['sd']), array(false, $sd));
$own = $sd; $own['note'] = 'At save time';   // the saver's own: no note_by
$r6 = pnbVnApply($own, 'Edited', 'adm', '2026-12-16 08:00');
eq('A9 a save-time comment, edited: marked with who and when', array($r6['old'], $r6['sd']['note_by']), array('At save time', 'adm'));
$odd = $sd; $odd['note'] = array('not', 'text');
$r7 = pnbVnApply($odd, 'Now text', 'adm', 'x');
eq('A10 a stored note that is not text counts as none', array($r7['old'], $r7['sd']['note']), array('', 'Now text'));
$r8 = pnbVnApply(array(), 'First', 'adm', 'x');
eq('A11 an empty payload takes one', $r8['sd'], array('note' => 'First', 'note_by' => 'adm', 'note_at' => 'x'));

// the endpoint's own rules, as text
ok('E1 the request guard comes before the body is read', ($g = strpos($vn, 'penumbraCsrfGuard();')) !== false && $g < strpos($vn, "file_get_contents('php://input')"));
hasnt('E1b ...with no read-only action let through', $vn, 'penumbraCsrfGuard(array(');
has('E2 JSON only', $vn, "'application/json') !== 0) {\n    pnbVnOut(415,");
has('E3 the gate of a save', $vn, "\$canEdit = (!empty(\$isAdmin) || penumbraIsReportOwner(\$rep['OWNER_ID'], \$currentUserKey) || penumbraReportGrantMatches(\$userGrants, \$sid));");
ok('E4 the gate comes before the entry is read', strpos($vn, 'if (!$canEdit) {') < strpos($vn, 'FROM PENUMBRA_AUDIT WHERE ID = :aid AND REPORT_ID = :rid'));
has('E5 a refusal is recorded', $vn, "'DENIED_SCOPE', null, json_encode(array('action' => 'version_note'");
has('E6 the entry must be this report\'s', $vn, 'FROM PENUMBRA_AUDIT WHERE ID = :aid AND REPORT_ID = :rid');
has('E7 ...also in the write', $vn, "'ID = :w_id AND REPORT_ID = :w_rid'");
has('E8 only a save takes one', $vn, "array('UPDATE', 'CREATE', 'ROLLBACK'), true)");
has('E9 only SOURCE_DATA is written', $vn, "execClobUpdate(\$conn, 'PENUMBRA_AUDIT', array('SOURCE_DATA' => \$json), array('SOURCE_DATA'),");
eq('E9b ...once', substr_count($vn, 'execClobUpdate($conn,'), 1);
hasnt('E9c the snapshots are never written', $vn, "'\"BEFORE\"' =>");
has('E10 unreadable details are left alone', $vn, "if (!is_array(\$sd)) {");
has('E11 each change leaves a row with the old and new text', $vn, "logPenumbraAudit(\$rid, 'VERSION_NOTE', json_encode(array('note' => \$res['old'])), json_encode(array('note' => \$note)),");
ok('E12 ...written only when something changed', strpos($vn, "if (!\$res['changed']) {") < strpos($vn, 'execClobUpdate($conn,'));
if (preg_match("/'Comment ' \\. \\\$verb \\. ' the ' \\.[^;]*;/s", $vn, $mm)) {
    hasnt('E13 the row\'s message names the entry, not the text', $mm[0], '$note');
    hasnt('E13b', $mm[0], "\$res['old']");
} else { ok('E13 the message line was found', false); }
ok('E14 VERSION_NOTE is not in the version list\'s family', !preg_match("/famDefs\\['change'\\][^;]*VERSION_NOTE/", $al));

has('L1 the list says who may comment', $al, "'can_note' => (bool)\$can_see_people]);");
has('L2 ...by the gate the endpoint uses', $al, "\$can_see_people = \$isAdmin\n        || penumbraIsReportOwner(\$report['OWNER_ID'], \$currentUserKey)\n        || penumbraReportGrantMatches(\$userGrants, \$short_id);");
if (isset($mm)) { unset($mm); }
if (preg_match('/\$keepKeys = array\((.*?)\);/s', $al, $mm)) {
    hasnt('L3 a plain viewer gets no note_by', $mm[1], "'note_by'");
    hasnt('L3b ...and no note_at', $mm[1], "'note_at'");
}

has('K1 the link only when the list allowed it', $js, "var n = _auditVerNote(row), can = _auditChangesCanNote && _auditNoteAction(row);");
has('K2 ...and only on true', $js, "_auditChangesCanNote = (r.can_note === true);");
has('K3 nothing drawn with no comment and no right', $js, "if (!n && !can) return '';");
has('K4 the request', $js, "url: 'version_note.php', type: 'POST', contentType: 'application/json', dataType: 'json',");
has('K5 ...with the entry and the text', $js, "data: JSON.stringify({ short_id: sid, audit_id: id, note: text })");
has('K6 the same text writes nothing', $js, "if (text === _auditVerNote(row)) { _auditNoteRepaint(row, true, \$w[0]); return; }");
has('K7 who and when escaped', $js, "added later by ' + escapeHtml(String(sd.note_by)) + (sd.note_at ? ', ' + escapeHtml(String(sd.note_at)) : '')");
has('K8 the list line follows', $js, "if (html) \$v.find('.audit-ver-m').first().after(html);");
has('K9 a failure keeps the editor open with the server\'s words', $js, "var m = xhr && xhr.responseJSON && xhr.responseJSON.message;");
has('K10 Enter saves', $js, "\$(this).closest('.audit-diff-why').find('.audit-note-save').trigger('click');");
has('C4 editor style', $css, '.audit-diff-why .audit-note-input {');

/* ==== notesweep (2026-12-14): the bug sweep ==== */
$bidi = "\xE2\x80\xAE"; $ls = "\xE2\x80\xA8"; $c1 = "\xC2\x85";
eq('X1 save: non-ASCII text is kept as typed', noteOf(array('note' => "caf\xC3\xA9 \xE2\x80\x93 \xF0\x9F\x98\x80")), "caf\xC3\xA9 \xE2\x80\x93 \xF0\x9F\x98\x80");
eq('X2 save: a C1 control folds to a space', noteOf(array('note' => "a{$c1}b")), 'a b');
eq('X3 save: a line separator folds to a space', noteOf(array('note' => "one{$ls}two")), 'one two');
eq('X4 save: a direction override is dropped', noteOf(array('note' => "pay {$bidi}evil")), 'pay evil');
eq('X5 save: only an override is no comment', noteOf(array('note' => $bidi)), '');
eq('X6 clean: the same four', array(pnbVnClean("caf\xC3\xA9 \xF0\x9F\x98\x80"), pnbVnClean("a{$c1}b"), pnbVnClean("one{$ls}two"), pnbVnClean("pay {$bidi}evil")),
   array("caf\xC3\xA9 \xF0\x9F\x98\x80", 'a b', 'one two', 'pay evil'));
eq('X7 clean: bytes that are not UTF-8 make no comment (and no error)', pnbVnClean("ab\xFFcd"), '');
foreach (array("x{$c1}y {$bidi}z{$ls}", "  \t{$bidi} ", "plain") as $i => $t) eq("X8.$i clean and save agree", pnbVnClean($t), noteOf(array('note' => $t)));
has('X9 an unknown id is a 403 for anyone but an administrator', $vn, "if (!empty(\$isAdmin)) pnbVnOut(404, array('status' => 'error', 'message' => 'No report has that id.'));");
ok('X10 ...and the plain 404 line is gone', substr_count($vn, "pnbVnOut(404, array('status' => 'error', 'message' => 'No report has that id.'))") === 1);
has('X11 Escape in the comment editor cancels only the edit', $js, "if (_noteEd && _noteEd.querySelector('.audit-note-input')) {");
$escAt = strpos($js, "if (_noteEd && _noteEd.querySelector('.audit-note-input')) {"); $jrnAt = strpos($js, "window.Penumbra.journalHandleEscape()");
ok('X12 ...before the sections that close what is under it', $escAt !== false && $jrnAt !== false && $escAt < $jrnAt);
has('X13 the editor sends the clipped text', $js, "var text = _pnbNoteClip(\$w.find('.audit-note-input').val());");
has('X14 the clip is reachable from the Save dialog', $js, "window._pnbNoteClip = _pnbNoteClip;");
has('X15 focus returns to the link after a cancel', $js, "if (row) { _auditNoteRepaint(row, true, \$w[0]); return; }");
has('X16 ...and after a save', $js, "delete row.SOURCE_DATA.note_at; }");
has('X17 the link is found by the entry', $js, "var lk = host ? \$(host).find(lkSel)[0] : null;");
hasnt('X18 no bare slice of the comment is left', $js, "val() || '').trim().slice(0, 500)");

/* notesweep2: the same key while the console is popped out */
has('X19 Escape in the popped-out console cancels the edit too', $js, "var _nc = \$(_ned).find('.audit-note-cancel')[0];");
$popAt = strpos($js, "var _nc = \$(_ned)"); $replayAt = strpos($js, "document.dispatchEvent(new KeyboardEvent('keydown', {");
ok('X20 ...before the key is replayed to the tab (the replay loses the target)', $popAt !== false && $replayAt !== false && $popAt < $replayAt && $replayAt - $popAt < 2500, $replayAt - $popAt);

/* ==== noteclose (2026-12-14): the last sweep, from three independent reviews ==== */
$t499 = str_repeat('a', 499) . ' tail of the text';
eq('Y1 save: a cut that ends on a space is trimmed', noteOf(array('note' => $t499)), str_repeat('a', 499));
eq('Y2 clean: the same', pnbVnClean($t499), str_repeat('a', 499));
$again = pnbVnApply(array('note' => pnbVnClean($t499)), pnbVnClean($t499), 'me', '2026-12-14 10:00');
eq('Y3 ...so the same text sent again is no change', $again['changed'], false);
ok('Y4 the trace is written before the comment', ($ta = strpos($vn, "\$traced = logPenumbraAudit(\$rid, 'VERSION_NOTE'")) !== false && $ta < strpos($vn, "execClobUpdate(\$conn, 'PENUMBRA_AUDIT'"));
has('Y5 no trace, no change', $vn, "if (\$traced === null) {");
has('Y6 every copy is repainted, the popped-out console\'s too', $js, "all('.audit-diff-why[data-audit-note-row=\"' + row.ID + '\"]').each(function () { \$(this).replaceWith(_auditHeadNoteHtml(row)); });");
has('Y7 ...through _pnbAll', $js, "var all = (typeof window._pnbAll === 'function') ? window._pnbAll : \$;");
has('Y8 Cancel works when the list was reloaded', $js, "if (typeof prev === 'string') { \$w.html(prev);");
has('Y9 ...from what the editor replaced', $js, "\$w.data('pnbNotePrev', \$w.html());");
has('Y10 Save says so instead of doing nothing', $js, "if (!row) { \$msg.addClass('audit-note-bad').text('This list has been reloaded. Open the entry again to comment on it.'); return; }");
has('Y11 a lapsed sign-in goes to the sign-in notice', $js, "if (!m && xhr && (xhr.status === 0 || xhr.status === 200) && typeof handleSessionExpiredError === 'function') {");
has('Y12 Escape from the editor\'s buttons too, in the pop-out', $js, "if (_ned && _ned.querySelector('.audit-note-input')) {");
has('Y13 focus falls back to a visible copy', $js, "if (!lk) lk = all(lkSel).filter(':visible')[0];");

echo "savenote: $pass passed, $fail failed\n";
exit($fail ? 1 : 0);
