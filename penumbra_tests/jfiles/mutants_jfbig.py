# jfbig (2026-12-21): each mutant breaks one rule of files over 25 MB - upload_start's checks and limits (who, which
# report, how large, how many at once, the idle sweep), upload_piece's (each in turn, its checksum, its length, once
# taken never again), upload_cancel's (the caller's own, never one taken), journalBigTake's (once, for its report, whole,
# read back against each piece's checksum, its type, dropped as the request ends), the store written a megabyte at a time
# and exactly the size, no note copy of one sent in pieces (add, file_version, a restore), downloads in parts (Range,
# If-Range, 206 / 416, a later part read alone yet the size its note says, one audit row a download), and a page's
# reading leaving a file over 25 MB to the job - and test_jfiles.php must go RED on every one. The page's mutants are
# in mutants_jfbig_client.py.
#   py -3 mutants_jfbig.py [--app <app dir>] [--lanes N] [name ...]      (no --app: live). Each mutant's copy goes in a
#   temp folder, removed after. A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
import os, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); SRC = args[i + 1]; del args[i:i + 2]
LANES = 4
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
FILES = ('manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'purge_report_cli.php', 'penumbra_maintenance.php', 'journal_export.php',
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php')
MJ, JOB, EXP, CLI, PRD = 'manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'purge_report_cli.php', 'purge_report_data.php'
FT = 'penumbra_filetext.php'
M = [
 # upload_start
 ('start-get-allowed', MJ, "    if ($action === 'upload_start' || $action === 'upload_piece' || $action === 'upload_cancel') {\n        if ($_SERVER['REQUEST_METHOD'] !== 'POST') {", "    if ($action === 'upload_start' || $action === 'upload_piece' || $action === 'upload_cancel') {\n        if (false) {"),
 ('start-no-view', MJ, "        if (!journalCallerCanView($report, $currentUserKey, $user_ouc, $isAdmin)) {\n            http_response_code(403);\n            echo json_encode(array('status' => 'error', 'message' => 'You do not have access to this report.'));\n            exit;\n        }\n        if (!journalCallerCanReadJournal($report, $currentUserKey, $isAdmin)) {\n            http_response_code(403);\n            echo json_encode(array('status' => 'error', 'message' => 'The Report Journal is off for this report.'));\n            exit;\n        }\n        if (!journalHasAttachColumn() || !journalFilesReady()) {\n            http_response_code(400);\n            echo json_encode(array('status' => 'error', 'code' => 'upload', 'message' => 'Files over '",
                   "        if (false) {\n            http_response_code(403);\n            echo json_encode(array('status' => 'error', 'message' => 'You do not have access to this report.'));\n            exit;\n        }\n        if (!journalCallerCanReadJournal($report, $currentUserKey, $isAdmin)) {\n            http_response_code(403);\n            echo json_encode(array('status' => 'error', 'message' => 'The Report Journal is off for this report.'));\n            exit;\n        }\n        if (!journalHasAttachColumn() || !journalFilesReady()) {\n            http_response_code(400);\n            echo json_encode(array('status' => 'error', 'code' => 'upload', 'message' => 'Files over '"),
 ('start-no-journal', MJ, "        if (!journalCallerCanReadJournal($report, $currentUserKey, $isAdmin)) {\n            http_response_code(403);\n            echo json_encode(array('status' => 'error', 'message' => 'The Report Journal is off for this report.'));\n            exit;\n        }\n        if (!journalHasAttachColumn() || !journalFilesReady()) {\n            http_response_code(400);\n            echo json_encode(array('status' => 'error', 'code' => 'upload', 'message' => 'Files over '",
                      "        if (false) {\n            http_response_code(403);\n            echo json_encode(array('status' => 'error', 'message' => 'The Report Journal is off for this report.'));\n            exit;\n        }\n        if (!journalHasAttachColumn() || !journalFilesReady()) {\n            http_response_code(400);\n            echo json_encode(array('status' => 'error', 'code' => 'upload', 'message' => 'Files over '"),
 ('start-no-store', MJ, "        if (!journalHasAttachColumn() || !journalFilesReady()) {\n            http_response_code(400);\n            echo json_encode(array('status' => 'error', 'code' => 'upload', 'message' => 'Files over '",
                    "        if (false) {\n            http_response_code(400);\n            echo json_encode(array('status' => 'error', 'code' => 'upload', 'message' => 'Files over '"),
 ('start-cap-doubled', MJ, "elseif ($size > JOURNAL_ATTACH_BIG_MAX_BYTES) $why =", "elseif ($size > 2 * JOURNAL_ATTACH_BIG_MAX_BYTES) $why ="),
 ('start-no-name', MJ, "        elseif ($name === '') $why = 'The file has no name.';\n", ""),
 ('start-per-user-4', MJ, "if ($mine >= JOURNAL_BIG_PER_USER) {", "if ($mine > JOURNAL_BIG_PER_USER) {"),
 ('start-everyones-counted', MJ, "            if ($bu['user'] !== null && strtolower($bu['user']) === strtolower((string)$currentUserKey)) {\n                $mine++;", "            if (true) {\n                $mine++;"),   # (fsweep) re-anchored
 ('start-no-total-cap', MJ, "if ($all + $size > JOURNAL_BIG_STAGE_MAX_BYTES) {", "if (false) {"),
 # (2026-12-23, fsweep) a report that takes no more notes
 ('start-full-unsaid', MJ, "if ($noteIs === 'open' || $noteIs === 'private') {", "if (false) {"),
 ('start-full-any-upload', MJ, "if ($noteIs === 'open' || $noteIs === 'private') {", "if (true) {"),
 ('start-full-private-too', MJ, "            if ($noteIs === 'open') {\n", "            if (true) {\n"),
 ('start-full-private-counted', MJ, "$cr = queryViaOci8(\"SELECT COUNT(*) AS CNT FROM PENUMBRA_JOURNAL WHERE REPORT_ID = :rid\" . (journalHasPrivateColumn() ? \" AND NVL(IS_PRIVATE, 0) = 0\" : ''),", "$cr = queryViaOci8(\"SELECT COUNT(*) AS CNT FROM PENUMBRA_JOURNAL WHERE REPORT_ID = :rid\","),
 ('start-full-own-share', MJ, "if ($capMsg === null) $capMsg = journalAuthorCapRefusal(", "if (false) $capMsg = journalAuthorCapRefusal("),
 ('start-full-own-private', MJ, "if ($capMsg === null && $noteIs === 'private') $capMsg =", "if (false) $capMsg ="),
 ('start-no-sweep', MJ, "$bl = journalBigList(true);", "$bl = journalBigList(false);"),   # (bigdir) re-anchored
 ('idle-an-hour', MJ, "define('JOURNAL_BIG_IDLE_MIN', 15);", "define('JOURNAL_BIG_IDLE_MIN', 60);"),
 ('sweep-orphans-kept', MJ, "if ($sweep && !is_file($dir . '/' . $mm[1] . '.json') && $t !== false && $t < $idle) @unlink($p);", "if (false) @unlink($p);"),
 ('sweep-orphans-any-age', MJ, "if ($sweep && !is_file($dir . '/' . $mm[1] . '.json') && $t !== false && $t < $idle) @unlink($p);", "if ($sweep && !is_file($dir . '/' . $mm[1] . '.json')) @unlink($p);"),
 ('list-dropped-counted', MJ, "if (!is_array($m) || !empty($m['dropped'])) $gone = true;", "if (!is_array($m)) $gone = true;"),
 ('dir-in-webroot', MJ, "? trim($GLOBALS['config']['journal_upload_dir']) : '';", "? __DIR__ : '';"),   # (bigdir) re-anchored
 ('piece-bytes-8mb', MJ, "define('JOURNAL_BIG_PIECE_BYTES', 4 * 1024 * 1024);", "define('JOURNAL_BIG_PIECE_BYTES', 8 * 1024 * 1024);"),
 # upload_piece
 ('piece-413-gone', MJ, "if ($action === 'upload_piece' && empty($_POST) && empty($_FILES) && isset($_SERVER['CONTENT_LENGTH']) && (int)$_SERVER['CONTENT_LENGTH'] > 0) {", "if (false) {"),
 ('piece-sha-unchecked-form', MJ, "if ($idx < 0 || !preg_match('/^[0-9a-f]{64}$/D', $psha)) {", "if ($idx < 0) {"),
 ('piece-after-taken', MJ, "if (!$bo || !empty($bo['meta']['taken'])) {", "if (!$bo) {"),
 ('piece-past-end', MJ, "if ($idx >= $pieces) $refuse = array(400, 'order', 'There is no such piece of this file.');", "if ($idx > $pieces) $refuse = array(400, 'order', 'There is no such piece of this file.');"),
 ('piece-again-any-bytes', MJ, "if (!isset($bm['shas'][$idx]) || !hash_equals((string)$bm['shas'][$idx], $psha)) {", "if (false) {"),
 ('piece-out-of-order', MJ, "            } elseif ($idx > $next) $refuse = array(409, 'order', 'The pieces of the file came out of order. Nothing was saved: send it again.');\n", "            }\n"),
 ('piece-length-unchecked', MJ, "if ($tmp === '' || (int)@filesize($tmp) !== $len || !hash_equals($psha, (string)@hash_file('sha256', $tmp))) {", "if ($tmp === '' || !hash_equals($psha, (string)@hash_file('sha256', $tmp))) {"),
 ('piece-sha-unchecked', MJ, "if ($tmp === '' || (int)@filesize($tmp) !== $len || !hash_equals($psha, (string)@hash_file('sha256', $tmp))) {", "if ($tmp === '' || (int)@filesize($tmp) !== $len) {"),
 ('piece-cut-taken', MJ, "if ($pf && isset($pf['error'], $pf['tmp_name']) && $pf['error'] === UPLOAD_ERR_OK && is_uploaded_file($pf['tmp_name'])) $tmp = $pf['tmp_name'];", "if ($pf && isset($pf['tmp_name']) && is_uploaded_file($pf['tmp_name'])) $tmp = $pf['tmp_name'];"),
 ('piece-sha-not-kept', MJ, "                    $bm['shas'][$idx] = $psha;", "                    "),   # (fsweep) re-anchored
 ('piece-next-not-moved', MJ, "                    $bm['next'] = $idx + 1;\n", ""),
 ('open-anyones', MJ, "|| !isset($m['user']) || strtolower((string)$m['user']) !== strtolower((string)$user)\n        || !is_file($dir . '/' . $tok . '.part')) {", "|| !isset($m['user'])\n        || !is_file($dir . '/' . $tok . '.part')) {"),
 ('open-dropped-ok', MJ, "if (!is_array($m) || !empty($m['dropped']) || !isset($m['user'])", "if (!is_array($m) || !isset($m['user'])"),
 ('drop-no-mark', MJ, "    if (is_array($m)) { $m['dropped'] = time(); journalBigSave(array('fp' => $fp), $m); }\n", ""),   # (fhealth) BG-drop-held
 # (bigdir) the folder: the maintenance state folder's, not the system's temp folder; one that can't be listed takes no upload
 ('dir-default-temp', MJ, "        ? trim($GLOBALS['config']['journal_upload_dir']) : '';\n    if ($base === '') {\n", "        ? trim($GLOBALS['config']['journal_upload_dir']) : sys_get_temp_dir();\n    if ($base === '') {\n"),
 ('list-unlisted-empty', MJ, "    $names = @scandir($dir);\n    if ($names === false) return null;\n", "    $names = (array)@scandir($dir);\n"),
 ('start-unlisted-taken', MJ, "        if ($bl === null) {\n            error_log(", "        if ($bl === null) $bl = array();\n        if (false) {\n            error_log("),
 # upload_cancel, the drops
 ('cancel-anyones', MJ, "if ($tok !== '') journalBigDrop($tok, $currentUserKey, true, false);", "if ($tok !== '') journalBigDrop($tok, null, true, false);"),
 ('cancel-taken-too', MJ, "if ($tok !== '') journalBigDrop($tok, $currentUserKey, true, false);", "if ($tok !== '') journalBigDrop($tok, $currentUserKey, true, true);"),
 ('drop-taken-anyway', MJ, "        || (!$evenTaken && is_array($m) && !empty($m['taken'])) || ", "        || "),   # (fsweep) re-anchored
 ('dropall-nothing', MJ, "    foreach ($l as $t => $u) journalBigDrop($t, $u);\n", ""),
 ('taken-not-registered', MJ, "    $GLOBALS['journalBigTaken'][$o['tok']] = (string)$user;\n", ""),
 # journalBigTake
 ('take-twice', MJ, "    if (!empty($m['taken'])) {   // named twice (a double click): the first request has it", "    if (false) {   // named twice (a double click): the first request has it"),
 ('take-any-report', MJ, "if (!isset($m['report_id']) || (int)$m['report_id'] !== (int)$rid) $why =", "if (false) $why ="),
 ('take-incomplete', MJ, "elseif ($pieces < 1 || !isset($m['next']) || (int)$m['next'] !== $pieces) $why = 'Not all", "elseif (false) $why = 'Not all"),
 ('take-size-unchecked', MJ, "if ((int)@filesize($o['part']) !== $size) $why = 'The file did not arrive whole.", "if (false) $why = 'The file did not arrive whole."),
 ('take-not-read-back', MJ, "if ($got !== $len || !isset($m['shas'][$i]) || !hash_equals((string)$m['shas'][$i], hash_final($hp))) {", "if ($got !== $len) {"),
 ('take-type-unchecked', MJ, "        if ($mime === '') { $why = journalAttachRefusal(", "        if (false) { $why = journalAttachRefusal("),   # (fsweep) re-anchored
 ('take-type-no-office', MJ, "        $mime = journalAttachTypeOf($o['part'], isset($m['name']) ? (string)$m['name'] : '');", "        $mime = journalSniffMime($o['part']); if (!isset(journalAllowedAttachMime()[$mime])) $mime = '';"),
 ('take-refusal-kept', MJ, "    $m['taken'] = time();\n    journalBigSave($o, $m);\n    journalBigClose($o);\n", "    if ($why !== '') { journalBigClose($o); return array('error' => $why, 'http' => $http); }\n    $m['taken'] = time();\n    journalBigSave($o, $m);\n    journalBigClose($o);\n"),
 ('take-sha-first-piece', MJ, "        if ($why === '') $sha = hash_final($hc);", "        if ($why === '') $sha = (string)$m['shas'][0];"),
 ('type-rule-drifts', MJ, "    $mime = journalAttachTypeOf($f['tmp_name'], $name);\n", "    $mime = journalSniffMime($f['tmp_name']);\n"),   # (fsweep) one rule now (journalAttachTypeOf): a place that goes its own way. What the rule says: mutants_fsweep_srv_files.py
 # add, file_version, the store, a restore
 ('add-big-ignored', MJ, "        if ($bigTok !== '') $hasFile = true;\n", ""),
 ('add-big-store-off', MJ, "            if (!journalFilesReady()) {\n                http_response_code(400);\n                echo json_encode(array('status' => 'error', 'code' => 'upload', 'message' => 'Files over '", "            if (false) {\n                http_response_code(400);\n                echo json_encode(array('status' => 'error', 'code' => 'upload', 'message' => 'Files over '"),
 ('add-big-code-400', MJ, "                http_response_code($bt['http']);\n", "                http_response_code(400);\n"),
 ('add-big-note-copy', MJ, "(JOURNAL_FILES_KEEP_NOTE_COPY && empty($attach['big'])) ? array('ATTACH_DATA' => $attach['bytes']) : null);", "JOURNAL_FILES_KEEP_NOTE_COPY ? array('ATTACH_DATA' => is_array($attach['bytes']) ? file_get_contents($attach['bytes']['path']) : $attach['bytes']) : null);"),
 ('version-big-ignored', MJ, "$bigTok = (!isset($_FILES['attachment']) && isset($_POST['attach_upload']) && is_string($_POST['attach_upload'])) ? trim($_POST['attach_upload']) : '';", "$bigTok = '';"),
 ('version-big-note-copy', MJ, "$noteCopy = JOURNAL_FILES_KEEP_NOTE_COPY && empty($attach['big']);", "$noteCopy = JOURNAL_FILES_KEEP_NOTE_COPY;"),
 ('insert-not-written', MJ, "    if ($staged && !journalLobWriteFile($bd, (string)$bytes['path'], (int)$bytes['size'])) {", "    if (false) {"),
 ('lobwrite-8mb', MJ, "        $pc = fread($fp, (int)min(1048576, $size - $put));\n        if ($pc === false || $pc === '') { $ok = false; break; }\n        $n = $lob->write($pc);", "        $pc = fread($fp, (int)min(8388608, $size - $put));\n        if ($pc === false || $pc === '') { $ok = false; break; }\n        $n = $lob->write($pc);"),
 ('lobwrite-more-ok', MJ, "    if ($ok) { $more = fread($fp, 1); if ($more !== false && $more !== '') $ok = false; }   // more on disk than it was said to be\n", ""),
 ('lobwrite-short-ok', MJ, "    return $ok && $put === $size;\n}", "    return $put > 0;\n}"),
 ('restore-big-copied', MJ, "f.ID = :fid AND f.FILE_SIZE <= :fcap) WHERE ID = :nid", "f.ID = :fid AND f.FILE_SIZE <= :fcap * 1000) WHERE ID = :nid"),
 # downloads in parts
 ('range-off', MJ, "        $rangeAsk = null;\n        if (!$wantInline && isset($_SERVER['HTTP_RANGE'])", "        $rangeAsk = null;\n        if (false && isset($_SERVER['HTTP_RANGE'])"),
 ('range-inline-too', MJ, "if (!$wantInline && isset($_SERVER['HTTP_RANGE'])", "if (isset($_SERVER['HTTP_RANGE'])"),
 ('range-backwards-taken', MJ, "            if ($rangeAsk[1] !== null && $rangeAsk[1] < $rangeAsk[0]) $rangeAsk = null;   // not a range: the whole file\n", ""),
 ('part-if-range-ignored', MJ, "if ($rangeAsk !== null && $rangeAsk[0] > 0 && preg_match('/^[0-9a-f]{64}$/D', $knownSha) && journalIfRangeOk($knownSha)) {", "if ($rangeAsk !== null && $rangeAsk[0] > 0 && preg_match('/^[0-9a-f]{64}$/D', $knownSha)) {"),
 ('if-range-any', MJ, "    return (string)$sha !== '' && hash_equals('\"' . strtolower((string)$sha) . '\"', strtolower($ir));", "    return true;"),
 ('part-size-unchecked', MJ, "if ($res['ok'] && ($res['size'] === 0 || ($wantSize !== null && $res['size'] !== $wantSize))) {", "if (false) {"),
 ('part-seek-unchecked', MJ, "                if (!$lob->seek($from, OCI_SEEK_SET)) $ok = false;", "                $lob->seek($from, OCI_SEEK_SET);"),
 ('part-416-off', MJ, "            if ($rangeAsk[0] >= $total) {", "            if ($rangeAsk[0] > $total) {"),
 ('part-not-clamped', MJ, "$sendTo = ($rangeAsk[1] === null || $rangeAsk[1] >= $total) ? $total - 1 : $rangeAsk[1];", "$sendTo = ($rangeAsk[1] === null) ? $total - 1 : $rangeAsk[1];"),
 ('part-no-206', MJ, "        if ($isPart) { http_response_code(206); header(", "        if ($isPart) { header("),
 ('part-no-etag', MJ, "if (!$inline) { header('Accept-Ranges: bytes'); if ($sha !== '') header('ETag: \"' . $sha . '\"'); }", "if (!$inline) { header('Accept-Ranges: bytes'); }"),
 ('part-whole-not-cut', MJ, "        if ($isPart && !$servedPart && $sendFrom > 0) fseek($buf, $sendFrom); else rewind($buf);", "        rewind($buf);"),
 ('part-sends-to-end', MJ, "        $left = $sendTo - $sendFrom + 1;\n", "        $left = $total;\n"),
 ('audit-every-part', MJ, "            if ($first ? $same : $had) return;\n", ""),
 ('audit-part-alone-not-kept', MJ, "            if (($first && !$same) || !$had) $parts[$pKey] = $now;", "            if ($first) $parts[$pKey] = $now;"),
 ('audit-no-range', MJ, "            $m['RANGE'] = $sendFrom . '-' . $sendTo;   // the audit row says which\n", ""),
 ('audit-range-unsaid', MJ, "        if (!empty($meta['RANGE'])) $a['range'] = (string)$meta['RANGE'];", ""),
 # a page's reading leaves a file over 25 MB to the job
 ('text-page-cap-off', FT, "            $big = $len && $len[0]['N'] !== null && (int)$len[0]['N'] > PNBFT_PAGE_MAX_BYTES;", "            $big = false;"),
 ('text-job-capped-too', FT, "        if (empty($opt['later'])) {\n            $len = queryViaOci8(", "        if (true) {\n            $len = queryViaOci8("),
 ('text-cap-doubled', FT, "if (!defined('PNBFT_PAGE_MAX_BYTES')) define('PNBFT_PAGE_MAX_BYTES', 25 * 1048576);", "if (!defined('PNBFT_PAGE_MAX_BYTES')) define('PNBFT_PAGE_MAX_BYTES', 50 * 1048576);"),
]
only = args

def run_suite(d):
    # the suite's own temp folder, removed after the run even when the suite stops halfway: a plain one beside the copy (a
    # folder tempfile.mkdtemp makes grants OWNER RIGHTS, and in one of those a test's deny could bind its owner too)
    tmp = d + '-tmp'; os.mkdir(tmp)
    p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip',
                        os.path.join(HERE, 'test_jfiles.php'), d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900, env=dict(os.environ, TMP=tmp, TEMP=tmp))
    shutil.rmtree(tmp, ignore_errors=True)
    out = p.stdout.strip().splitlines()
    return out, [l.split()[1] for l in out if l.startswith('FAIL ')]

def one(m):
    name, fn, old, new = m
    s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
    c = s.count(old) if old else 0
    if c != 1: return (name, 'ANCHOR %d' % c, 0, '')
    d = tempfile.mkdtemp(prefix='pnbjfbigmut-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        open(os.path.join(d, fn), 'wb').write(s.replace(old, new).encode('utf-8', 'surrogateescape'))
        t0 = time.time()
        out, fails = run_suite(d)
        last = out[-1] if out else ''
        verdict = 'KILLED' if last == 'RESULT: RED' else ('SURVIVED' if last == 'RESULT: GREEN' else 'CRASHED')   # a crash: the check must fail, not stop the suite
        return (name, verdict, time.time() - t0, ' '.join(fails[:6]) + ('' if verdict != 'CRASHED' else ' | ' + last[:160]))
    finally:
        shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    print('app: ' + SRC, flush=True)
    todo = [m for m in M if not only or m[0] in only]
    if '--anchors' in only:   # only check each mutant's text is there, once
        bad = 0
        for name, fn, old, new in M:
            s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
            c = s.count(old)
            if c != 1: bad += 1; print('%-30s ANCHOR %d' % (name, c), flush=True)
        print('anchors: %d of %d bad' % (bad, len(M)))
        sys.exit(1 if bad else 0)
    d = tempfile.mkdtemp(prefix='pnbjfbigctl-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        out, fails = run_suite(d)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    if not out or out[-1] != 'RESULT: GREEN':
        print('CONTROL is not GREEN (' + (out[-1] if out else 'no output') + '): ' + ' '.join(fails[:10]) + ' - nothing judged', flush=True)
        sys.exit(2)
    print('control GREEN', flush=True)
    res = []
    with ThreadPoolExecutor(max_workers=LANES) as ex:
        for name, verdict, secs, fails in ex.map(one, todo):
            res.append((name, verdict)); print('%-30s %-10s %3ds  %s' % (name, verdict, secs, fails), flush=True)
    print('DONE', sum(1 for r in res if r[1] == 'KILLED'), 'of', len(res), 'killed')
    sys.exit(0 if res and all(r[1] == 'KILLED' for r in res) else 1)
