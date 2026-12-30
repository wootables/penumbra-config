<?php
/**
 * ncols - the journal's own endpoint for a page in a browser: one JSON line in, one JSON line out (page.py starts one for each scenario, so
 * each has tables of its own). What runs is the build's manage_journal.php, lifted by head.php, against SQLite.
 *   in:  {"do":"run","action":"add","user":"kim","get":{},"body":{},"post":{},"files":{"attachment":{"name":"a.pdf","data":"<base64>"}}}
 *        {"do":"state","vo":{...}}     the report's settings as they are saved
 *        {"do":"rows","where":"1 = 1"} the notes in the table
 *        {"do":"col","on":false}       a new, empty table without NOTE_COL (true: with it)
 *   bench.py starts one for each scenario
 */
$GLOBALS['NC_REAL'] = true;   // head.php: the conflict's own answer too
ob_start(); require __DIR__ . '/head.php'; ob_end_clean();
$GLOBALS['JF_ACCESS'] = array('kim' => true, 'lee' => true, 'pat' => true, 'owner' => true);
function st(array $vo) { return json_encode(array('sql' => 'select 1', 'viewOptions' => $vo)); }
function say($a) { fwrite(STDOUT, json_encode($a, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_PARTIAL_OUTPUT_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE) . "\n"); fflush(STDOUT); }
function nc_tables() {
    jf_reset(true);
    $GLOBALS['DB']->db->createFunction('ORA_HASH', function ($v) { return crc32((string)$v); });   // the version of the notes (notes_version)
    $GLOBALS['JF_KEYCOLS'] = array('PROTOCOL NO.', 'PROTOCOL TYPE');
}
nc_tables();
$GLOBALS['JF_STATE'] = st(array('journalEnabled' => true));
say(array('ready' => true));
while (($line = fgets(STDIN)) !== false) {
    $q = json_decode($line, true);
    if (!is_array($q)) { say(array('error' => 'not JSON')); continue; }
    $do = isset($q['do']) ? $q['do'] : '';
    if ($do === 'state') { $GLOBALS['JF_STATE'] = st($q['vo']); say(array('ok' => true)); continue; }
    if ($do === 'rows') { say(array('rows' => $DB->q('SELECT ID, SCOPE, ROW_KEY, NOTE_TEXT, ' . ($GLOBALS['NC_HASCOL'] ? 'NOTE_COL' : 'NULL AS NOTE_COL') . ', PARENT_ID, CREATED_BY, IS_PRIVATE, ATTACH_NAME FROM PENUMBRA_JOURNAL WHERE ' . ($q['where'] ?? '1 = 1') . ' ORDER BY ID'))); continue; }
    if ($do === 'x') { say(array('n' => $DB->x($q['sql'], isset($q['b']) ? $q['b'] : array()))); continue; }
    if ($do === 'col') { $GLOBALS['NC_HASCOL'] = !empty($q['on']); $keep = $GLOBALS['JF_STATE']; nc_tables(); $GLOBALS['JF_STATE'] = $keep; say(array('ok' => true)); continue; }
    if ($do !== 'run') { say(array('error' => 'what: ' . $do)); continue; }
    $files = array();
    foreach ((isset($q['files']) ? $q['files'] : array()) as $k => $f) {
        $p = $GLOBALS['TMP'] . DIRECTORY_SEPARATOR . 'up' . mt_rand() . '.bin'; $b = base64_decode($f['data']); file_put_contents($p, $b);
        $files[$k] = array('name' => $f['name'], 'type' => isset($f['type']) ? $f['type'] : 'application/pdf', 'tmp_name' => $p, 'error' => UPLOAD_ERR_OK, 'size' => strlen($b));
    }
    if (!isset($BODIES[$q['action']]) && !in_array($q['action'], array('files_deleted', 'file_restore', 'files_status', 'file_details', 'files_zip', 'file_history'), true)) { say(array('code' => 200, 'none' => true)); continue; }
    $r = jf_run($q['action'], $q['user'], array('method' => isset($q['method']) ? $q['method'] : 'POST', 'get' => isset($q['get']) ? $q['get'] : array(),
        'body' => isset($q['body']) ? $q['body'] : null, 'post' => isset($q['post']) ? $q['post'] : array(), 'files' => $files, 'admin' => !empty($q['admin'])));
    say(array('code' => $r['code'], 'out' => $r['j'] === null ? base64_encode($r['out']) : null, 'j' => $r['j'], 'hdr' => $r['hdr'], 'thrown' => $r['thrown'], 'warn' => $r['warn'], 'logs' => $r['logs'], 'mail' => $GLOBALS['MAIL']));
}
