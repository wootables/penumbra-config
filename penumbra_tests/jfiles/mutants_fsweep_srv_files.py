# fsweep (2026-12-23): each mutant breaks one rule of the files taken, sent in pieces, downloaded, zipped and searched - a
# file's type and name (journalAttachTypeOf, journalAttachCanonicalName, file_name), a note's line breaks, an upload begun
# again (upload_start), a piece the server cannot keep, a refusal's words, a download asked for again, its time, a kept
# file's earlier versions, a file number an old note still says (journalFilesOwn), a zip of files that changed, the words
# left out of a search, files_move's hold, keep period and order of locks - and section SD of test_jfiles.php must go RED
# on every one. Only that section runs (with the suite's own harness, and the functions the other sections declare).
#   py -3 mutants_fsweep_srv_files.py [--app <app dir>] [--lanes N] [--only SD] [--anchors] [name ...]      (no --app: live). Each mutant's
#   copy goes in a temp folder, removed after. A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
import os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); SRC = args[i + 1]; del args[i:i + 2]
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
SECTION = 'SD'
if '--only' in args:   # another section (jfparts.py's word for it)
    i = args.index('--only'); SECTION = args[i + 1]; del args[i:i + 2]
FILES = ('manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'purge_report_cli.php', 'penumbra_maintenance.php', 'journal_export.php',
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php')
SEEN = "journalCallerCanView($report, $currentUserKey, $user_ouc, $isAdmin) && journalCallerCanReadJournal($report, $currentUserKey, $isAdmin)"
# name, then (old, new) once or more: every old text must be in manage_journal.php exactly once
M = [
 # (2026-12-25, jfkinds) emails, HEIC photos, TIFF scans
 ('kind-not-asked', ('    $new = journalAttachNewKind($path, $ext, $mime);\n    if ($new !== null) return $new;\n', '')),
 ('kind-tiff-any-name', ("return in_array($ext, array('', 'tif', 'tiff', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'heic', 'heif'), true) ? $mime : '';", 'return $mime;')),
 ('kind-tiff-its-names-only', ("array('', 'tif', 'tiff', 'png', 'jpg', 'jpeg', 'gif', 'webp', 'bmp', 'heic', 'heif'), true) ? $mime", "array('', 'tif', 'tiff'), true) ? $mime")),
 ('kind-ending-of-digits', ("    $ext = preg_match('/^(?![0-9]+$)[a-z0-9]{1,10}$/D', (string)$ext) ? (string)$ext : '';", '    $ext = (string)$ext;')),
 ('kind-heic-by-the-sniffer', (" || (($ext === 'heic' || $ext === 'heif') && substr($head, 4, 4) === 'ftyp')) {", ') {')),
 ('kind-heic-any-box', (" && substr($head, 4, 4) === 'ftyp')) {", ')) {')),
 ('kind-heif-by-its-brand', ("return in_array($brands[0], array('mif1', 'msf1'), true) ? 'image/heif' : 'image/heic';", "return 'image/heic';")),
 ('kind-heif-first-brand-only', ('str_split(substr($head, 8, 4) . substr($head, 16, max(0, min($n, 1024) - 16)), 4)', 'str_split(substr($head, 8, 4), 4)')),
 ('kind-heif-past-its-box', ('substr($head, 16, max(0, min($n, 1024) - 16))', 'substr($head, 16, 1008)')),
 ('kind-avif-taken', ("$heif && !array_intersect(array('avif', 'avis'), $brands) ? 'image/heif' : ''", "$heif ? 'image/heif' : ''")),
 ('kind-older-heif-refused', ("return $heif && !array_intersect(array('avif', 'avis'), $brands) ? 'image/heif' : '';", "return '';")),
 ('kind-heif-by-its-name', ("return $heif && !array_intersect(array('avif', 'avis'), $brands) ?", "return !array_intersect(array('avif', 'avis'), $brands) ?")),
 ('kind-outlook-stream-unasked', ("return $ole && journalOleHasStream($path, '__properties_version1.0') ? ", 'return $ole ? ')),
 ('kind-outlook-by-the-sniffer', ("    if ($outlook || ($ole && $ext === 'msg')) return", '    if ($outlook) return')),
 ('kind-outlook-data-file-taken', (" ? 'application/vnd.ms-outlook' : ($outlook ? '' : null);", " ? 'application/vnd.ms-outlook' : null;")),
 ('kind-word-named-msg-refused', (" ? 'application/vnd.ms-outlook' : ($outlook ? '' : null);", " ? 'application/vnd.ms-outlook' : '';")),
 ('kind-mail-saved-as-text', ('    if ($mail && in_array($ext, journalAttachTextExts(), true)) return null;\n', '')),
 ('kind-eml-by-the-sniffer', ("return $mail || journalMailHead($head) ? 'message/rfc822' : null;", "return $mail ? 'message/rfc822' : null;")),
 ('kind-eml-by-its-head', ("return $mail || journalMailHead($head) ? 'message/rfc822' : null;", "return journalMailHead($head) ? 'message/rfc822' : null;")),
 ('kind-eml-by-its-name', ("return $mail || journalMailHead($head) ? 'message/rfc822' : null;", "return 'message/rfc822';")),
 ('kind-mail-any-name', ("return $mail ? (($ext === '' || $ext === 'msg') && journalMailHead($head) ? $mime : '') : null;", 'return $mail ? $mime : null;')),
 ('kind-mail-head-unasked', ("($ext === '' || $ext === 'msg') && journalMailHead($head) ? $mime", "($ext === '' || $ext === 'msg') ? $mime")),
 ('kind-mail-named-msg-refused', ("(($ext === '' || $ext === 'msg') && journalMailHead(", "($ext === '' && journalMailHead(")),
 ('kind-text-mail-as-a-mail', ("(isset($allowed[$mime]) && $mime !== 'message/rfc822')) return $mime;", 'isset($allowed[$mime])) return $mime;')),
 ('head-mark', ("preg_replace('/^(?:\\xEF\\xBB\\xBF)?(?:>?From ", "preg_replace('/^(?:>?From ")),
 ('head-from-line', ("(?:>?From [^\\r\\n]*(?:\\r\\n|\\n|\\r))?/', '', (string)$head), 400)", "/', '', (string)$head), 400)")),
 ('head-quoted-from-line', ("(?:>?From [^\\r\\n]*(?:\\r\\n|\\n|\\r))?/', '', (string)$head)", "(?:From [^\\r\\n]*(?:\\r\\n|\\n|\\r))?/', '', (string)$head)")),
 ('head-folded', ('        if ($seen && ($l[0] === \' \' || $l[0] === "\\t")) continue;\n', '')),
 ('head-folded-first', ('        if ($seen && ($l[0] === \' \' || $l[0] === "\\t")) continue;\n', '        if ($l[0] === \' \' || $l[0] === "\\t") continue;\n')),
 ('head-one-is-enough', ("'sender', 'mime-version')))) > 1;", "'sender', 'mime-version')))) > 0;")),
 ('head-any-names', ('    return count(array_intersect_key($seen, array_flip(', '    return count($seen) > 1 || count(array_intersect_key($seen, array_flip(')),
 ('head-other-lines', ("/^([!-9;-~]{1,80})[ \\t]*:/', $l, $m)) return false;", "/^([!-9;-~]{1,80})[ \\t]*:/', $l, $m)) continue;")),
 ('head-past-its-end', ("        if ($l === '' || $i > 390) break;\n", "        if ($l === '') continue; if ($i > 390) break;\n")),
 ('head-without-end', ("(string)$head), 400) as $i => $l) {\n        if ($l === '' || $i > 390) break;\n", "(string)$head)) as $i => $l) {\n        if ($l === '') break;\n")),
 ('head-space-before-colon', ("/^([!-9;-~]{1,80})[ \\t]*:/', $l, $m)) return false;", "/^([!-9;-~]{1,80}):/', $l, $m)) return false;")),
 ('head-letters', ('$seen[strtolower($m[1])] = true;', '$seen[$m[1]] = true;')),
 ('head-old-mac-lines', ("preg_split('/\\r\\n|\\n|\\r/', (string)preg_replace('/^(?:\\xEF", "preg_split('/\\r\\n|\\n/', (string)preg_replace('/^(?:\\xEF")),
 ('kept-tiff-renamed', ("    if ($mime === 'image/tiff') $ok[] = 'tiff';\n", '')),
 ('kept-heif-renamed', ("    if ($mime === 'image/heic' || $mime === 'image/heif') $ok = array('heic', 'heif');", '    if (false) $ok = array();')),
 ('words-inside-unsaid', ("    if (isset($is[$ext])) return 'This .'", "    if (false) return 'This .'")),
 ('words-kinds-no-emails', ('(odt, ods), emails (msg, eml), and text', '(odt, ods), and text')),
 ('shown-tiff', ("return in_array($mime, array('image/png', 'image/jpeg', 'image/gif', 'image/webp'), true);", "return in_array($mime, array('image/png', 'image/jpeg', 'image/gif', 'image/webp', 'image/tiff'), true);")),
 ('list-no-heif', ("        'image/heif' => 'heif',\n", '')),
 # a file's type
 ('type-password-refused', ("        if (in_array($ext, array('docx', 'xlsx', 'pptx'), true) && journalOleHasStream($path, 'EncryptedPackage')) return $byExt[$ext];\n", "")),
 ('type-password-word-only', ("        if (in_array($ext, array('docx', 'xlsx', 'pptx'), true) && journalOleHasStream(", "        if ($ext === 'docx' && journalOleHasStream(")),
 ('type-ole-any-docx', (" && journalOleHasStream($path, 'EncryptedPackage')) return", ") return")),
 ('type-encrypted-unknown', ("'application/cdfv2-unknown', 'application/encrypted', 'application/octet-stream'), true)) {", "'application/cdfv2-unknown'), true)) {")),
 ('ole-pieces-not-joined', ("        $keep = substr($b, -strlen($want));\n", "")),
 ('ole-first-megabyte', ("    while (!$found && !feof($h)) {\n        $b = (string)fread($h, 1048576);", "    for ($once = 1; $once; $once = 0) {\n        $b = (string)fread($h, 1048576);")),
 ('type-zip-order-refused', ("array('application/zip', 'application/x-zip-compressed', 'application/octet-stream'), true)\n        && strncmp(", "array('application/zip', 'application/x-zip-compressed'), true)\n        && strncmp(")),
 ('type-zip-unchecked', ("\n        && strncmp($head, \"PK\\x03\\x04\", 4) === 0) return $byExt[$ext];", ") return $byExt[$ext];")),
 ('type-own-way-add', ("            $mime = journalAttachTypeOf($f['tmp_name'], $fname);", "            $mime = journalSniffMime($f['tmp_name']);")),
 ('type-own-way-version', ("    $mime = journalAttachTypeOf($f['tmp_name'], $name);\n", "    $mime = journalSniffMime($f['tmp_name']);\n")),
 ('type-own-way-pieces', ("        $mime = journalAttachTypeOf($o['part'], isset($m['name']) ? (string)$m['name'] : '');", "        $mime = journalSniffMime($o['part']);")),
 ('type-old-office-refused', ("        if (in_array($ext, array('doc', 'xls', 'ppt'), true)) return $byExt[$ext];", "        if (in_array($ext, array('doc', 'ppt'), true)) return $byExt[$ext];")),
 ('type-opendocument-refused', ("array('docx', 'xlsx', 'pptx', 'ods', 'odt'), true) && in_array($mime, array('application/zip'", "array('docx', 'xlsx', 'pptx', 'odt'), true) && in_array($mime, array('application/zip'")),
 ('type-text-refused', ("        return journalBytesAreText($head) ? 'text/plain' : '';", "        return '';")),
 ('type-text-any-bytes', ("        return journalBytesAreText($head) ? 'text/plain' : '';", "        return 'text/plain';")),
 ('type-page-as-xml', ("        if ($ext === 'xml' && in_array($mime, array('text/html', 'application/xhtml+xml', 'image/svg+xml'), true)) return '';\n", "")),
 ('type-picture-as-xml', ("'application/xhtml+xml', 'image/svg+xml'), true)) return '';", "'application/xhtml+xml'), true)) return '';")),
 ('type-log-refused', ("    if (!isset($byExt[$ext]) && !in_array($ext, journalAttachTextExts(), true)) return '';", "    if (!isset($byExt[$ext])) return '';")),
 ('text-no-utf16', ("    if (strncmp($head, \"\\xFF\\xFE\", 2) === 0 || strncmp($head, \"\\xFE\\xFF\", 2) === 0) return true;\n", "")),
 ('text-no-escape', ("preg_match('/[\\x00-\\x08\\x0E-\\x19\\x1C-\\x1F]/', $head)", "preg_match('/[\\x00-\\x08\\x0B\\x0C\\x0E-\\x1F]/', $head)")),
 ('type-macros-taken', ("    if (journalAttachOfficeOther($ext)) return '';\n", "")),
 ('type-of-raw-name', ("    $ext = strtolower((string)pathinfo(rtrim(journalSafeFilename($name), '. '), PATHINFO_EXTENSION));   // of the name as it is kept", "    $ext = strtolower((string)pathinfo((string)$name, PATHINFO_EXTENSION));   // of the name as it is kept")),
 ('refusal-of-raw-name', ("    $ext = strtolower((string)pathinfo(rtrim(journalSafeFilename($name), '. '), PATHINFO_EXTENSION));\n    if ($o = ", "    $ext = strtolower((string)pathinfo((string)$name, PATHINFO_EXTENSION));\n    if ($o = ")),
 ('refusal-no-save-as', (" . ($o[2] !== '' ? ' Save it as .' . $o[2] . ' in ' . $o[1] . ' and attach that.' : '');", ";")),
 ('refusal-inside-unsaid', ("    if (isset($app[$ext])) {\n        $mime = journalSniffMime($path);", "    if (false) {\n        $mime = journalSniffMime($path);")),
 ('kinds-no-opendocument', ("OpenDocument text and spreadsheets (odt, ods), emails (msg, eml), and text", "and text")),
 # its name
 ('name-text-renamed', ("    if (in_array($canon, journalAttachTextExts(), true)) $ok = journalAttachTextExts();\n", "")),
 ('name-basename', ("    $name = trim($name);\n    if ($name === '') $name = 'attachment';", "    $name = trim(basename($name));\n    if ($name === '') $name = 'attachment';")),
 ('name-beside-unread-add', ("            $fname = (isset($_POST['file_name']) && is_string($_POST['file_name'])", "            $fname = (false && is_string($_POST['file_name'])")),
 ('name-beside-empty-taken', (" && is_string($_POST['file_name']) && trim($_POST['file_name']) !== '') ? $_POST['file_name']", " && is_string($_POST['file_name'])) ? $_POST['file_name']")),
 ('name-beside-unread-version', ("isset($_POST['file_name']) ? $_POST['file_name'] : null);", "null);")),
 # the text sent with it
 ('text-line-breaks-kept', ("trim(str_replace(array(\"\\r\\n\", \"\\r\"), \"\\n\", (string)$src['note_text']))", "trim((string)$src['note_text'])")),
 ('text-lone-cr-kept', ("trim(str_replace(array(\"\\r\\n\", \"\\r\"), \"\\n\", (string)$src['note_text']))", "trim(str_replace(\"\\r\\n\", \"\\n\", (string)$src['note_text']))")),
 ('edit-unchanged-counts', ("        if ($note_text === $nl($note['NOTE_TEXT'])) {", "        if ($note_text === (string)$note['NOTE_TEXT']) {")),
 ('edit-shared-conflict', ("            if ($nl($base_in) !== $nl($note['NOTE_TEXT'])) journalSharedConflict(", "            if ($base_in !== (string)$note['NOTE_TEXT']) journalSharedConflict(")),
 ('edit-base-as-sent', ("            $base_in = (string)$note['NOTE_TEXT'];   // (fsweep) as it is stored", "            // (fsweep) as it is stored")),
 # a large file begun again
 ('start-same-not-known', ("                if ($bu['what'] === $what) $same[$bt] = (int)$bu['at'];\n                elseif (", "                if (")),
 ('start-any-is-same', ("                if ($bu['what'] === $what) $same[$bt]", "                if (true) $same[$bt]")),
 ('start-same-by-name', ("$what = (int)$report['ID'] . ':' . $size . ':' . $kept;", "$what = $kept;"),
                        ("                $what = (isset($m['report_id']) ? (int)$m['report_id'] : 0) . ':' . $size . ':' . (isset($m['name'])", "                $what = (isset($m['name'])")),
 ('start-half-a-minute', ("define('JOURNAL_BIG_START_SECS', 180);", "define('JOURNAL_BIG_START_SECS', 30);")),
 ('start-idle-stays', ("                elseif ($bu['at'] < time() - JOURNAL_BIG_START_SECS) $idle[$bt] = (int)$bu['at'];\n", "")),
 ('start-newest-first', ("        asort($same); asort($idle);", "        arsort($same); arsort($idle);")),
 ('start-all-dropped', ("            if ($mine < JOURNAL_BIG_PER_USER) break;\n", "")),
 ('start-not-counted-off', ("{ $mine--; $all -= (int)$bl[$bt]['size']; }", "{ }")),
 ('start-anyones', ("            if ($bu['user'] !== null && strtolower($bu['user']) === strtolower((string)$currentUserKey)) {\n                $mine++;", "            if (true) {\n                $mine++;"),
                   ("            if (journalBigDrop((string)$bt, $currentUserKey, false, false, false)) {", "            if (journalBigDrop((string)$bt, null, false, false, false)) {")),
 ('start-with-pieces-dropped', ("                if ($bu['next'] !== 0 || $bu['at'] === false) continue;", "                if ($bu['at'] === false) continue;"),
                               ("$currentUserKey, false, false, false)) {", "$currentUserKey, false, false)) {")),
 ('drop-even-begun', (" || (!$evenBegun && is_array($m) && !empty($m['next']))) {", ") {")),
 ('begun-moves-with-pieces', ("                    $bm['shas'][$idx] = $psha;", "                    $bm['at'] = time(); $bm['shas'][$idx] = $psha;")),
 ('piece-php-disk-unsaid', ("                if ($pe === UPLOAD_ERR_NO_TMP_DIR || $pe === UPLOAD_ERR_CANT_WRITE) {", "                if ($pe === UPLOAD_ERR_NO_TMP_DIR) {")),
 ('piece-disk-words-lost', ("define('JOURNAL_BIG_DISK_WORDS', 'The server could not keep a piece of the file. Nothing was saved: try again later, or tell the Penumbra team.');", "define('JOURNAL_BIG_DISK_WORDS', 'The connection was lost.');")),
 # a download
 ('card-500-words-over', ("    if ($status === 500 && $title === '') {", "    if ($status === 500) {")),
 ('card-404-words-over', ("    if ($status === 404 && $title === '') {", "    if ($status === 404) {")),
 ('private-told-apart', ("        if ($report && journalHasPrivateColumn()) {\n            $pm = ", "        if ($report && journalHasPrivateColumn() && " + SEEN + ") {\n            $pm = ")),
 ('again-another-row', ("            if ($first ? $same : $had) return;", "            if (!$first && $had) return;")),
 ('again-forever', ("            if (($first && !$same) || !$had) $parts[$pKey] = $now;", "            if ($first || !$had) $parts[$pKey] = $now;")),
 ('again-unread', ("            if ($again) $m['AGAIN'] = 1;", "            if (false) $m['AGAIN'] = 1;")),
 ('time-large-only', ("        @set_time_limit(140);\n        // ...and only the part", "        if ($total > JOURNAL_ATTACH_MAX_BYTES) @set_time_limit(140);\n        // ...and only the part")),
 ('kept-version-unread', ("            if ($vid > 0) {\n                $vroot = ", "            if (false) {\n                $vroot = ")),
 ('kept-version-any-file', ("AND v.REPORT_ID = :rid AND v.DELETED_AT IS NOT NULL AND \"\n                    . journalFileVersionsWhere('v'),", "AND v.REPORT_ID = :rid AND v.DELETED_AT IS NOT NULL AND \"\n                    . ':vr_root = :vr_root2',")),
 ('kept-versions-unlisted', ("                if (isset($keptVs[$id]) && $rts[$id]['download']) $o1['vs'] = $keptVs[$id];\n", "")),
 # two guards, either is enough: a private thread's are not looked up, and none are given where the file is not
 ('kept-versions-to-all', ("                if (isset($keptVs[$id]) && $rts[$id]['download'])", "                if (isset($keptVs[$id]))"),
                          ("        $c = journalKeptCopy($h);\n        if (is_array($c) && !empty($c['private'])) continue;\n        $byRoot[", "        $byRoot[")),
 # a file number an old note still says
 ('own-checksum-unasked', ("        $nid = array_search($is[$f], $by, true);\n", "        $nid = array_key_first($by);\n")),
 ('own-one-note-asked', ("        if ($f > 0) $say[$f][(int)$n['ID']] = ", "        if ($f > 0) $say[$f] = array(); if ($f > 0) $say[$f][(int)$n['ID']] = ")),
 ('own-no-checksum-lost', ("        if ($nid === false) $nid = array_search('', $by, true);\n", "")),
 ('own-capitals-lost', ("$say[$f][(int)$n['ID']] = (isset($n['ATTACH_SHA256']) && is_string($n['ATTACH_SHA256'])) ? strtolower(trim($n['ATTACH_SHA256'])) : '';", "$say[$f][(int)$n['ID']] = (string)($n['ATTACH_SHA256'] ?? '');")),
 ('own-any-report', ("SELECT ID, SHA256 FROM PENUMBRA_FILES WHERE REPORT_ID = :rid AND OWNER_KIND = 'note'\"", "SELECT ID, SHA256 FROM PENUMBRA_FILES WHERE :rid > 0 AND OWNER_KIND = 'note'\"")),
 ('list-of-any-number', ("journalFileMetaFor($rid, array_keys($own))", "journalFileMetaFor($rid, array_map('journalNoteFileId', $rows))")),
 ('list-words-of-any', ("                $st = $own ? array_intersect_key(pnbft_db_states($rid), $own) : array();", "                $st = pnbft_db_states($rid);")),
 ('version-of-any-number', (" . ($csha !== '' ? \" AND LOWER(h.SHA256) = :csha\" : ''),", ","), (" + ($csha !== '' ? array(':csha' => $csha) : array())) : array();", ") : array();")),
 # the search, the row notes' stamp
 ('search-dropped-unsaid', (" + ($dropped ? array('dropped' => utf8ize($dropped)) : array()), JSON_INVALID", ", JSON_INVALID")),
 ('search-dropped-always', ("($dropped ? array('dropped' => utf8ize($dropped)) : array())", "array('dropped' => utf8ize($dropped))")),
 ('stamp-no-file', ("            if ($fileSel !== '') $fi += journalNoteFileId($r);\n", "")),
 # a zip
 ('zip-newer-taken', ("            if ($wf > 0 && journalNoteFileId($n) > 0 && journalNoteFileId($n) !== $wf) { $newer++; continue; }\n", "")),
 ('zip-unknown-refused', ("            if ($wf > 0 && journalNoteFileId($n) > 0 &&", "            if (journalNoteFileId($n) > 0 &&")),
 ('zip-ids-not-as-many', (" && is_array($data['file_ids']) && count($data['file_ids']) === count($ids))", " && is_array($data['file_ids']))"), ("(isset($was[$i]) && is_scalar($was[$i])) ? max(0, (int)$was[$i]) : 0;", "(isset($was[0]) && is_scalar($was[0])) ? max(0, (int)$was[min($i, count($was) - 1)]) : 0;")),
 ('zip-newer-unsaid', ("'gone' => $gone, 'newer' => $newer,", "'gone' => $gone + $newer,")),
 ('zip-refused-no-access-unsaid', ("            $zipDenied('no_access', $zipAsked);\n", "")),
 ('zip-refused-journal-off-unsaid', ("            $zipDenied('journal_off', $zipAsked);\n", "")),
 ('zip-refused-private-unsaid', ("                    if ($hid) $zipDenied('private', $hid);\n", "")),
 ('zip-refused-missing-said', ("                    if ($hid) $zipDenied('private', $hid);\n", "                    $zipDenied('private', count($missing));\n")),
 ('zip-refusal-lost', ("                } catch (Throwable $e) { error_log('[PENUMBRA JOURNAL] files_zip on report ' . $rid . ': a refusal", "                } catch (Throwable $e) { throw $e; error_log('[PENUMBRA JOURNAL] files_zip on report ' . $rid . ': a refusal")),
 ('zip-reply-bare-key', ("((isset($n['PARENT_ID']) && isset($snapOf[(int)$n['PARENT_ID']])) ? $snapOf[(int)$n['PARENT_ID']] : null)", "null")),
 ('zip-reply-own-row-lost', ("'snap' => isset($t['ROW_SNAPSHOT']) ? $t['ROW_SNAPSHOT'] : (", "'snap' => (")),
 # files_move
 ('move-not-held', ("                    journalFileHoldNew($oci, $fid, (int)$t['REPORT_ID']);\n", "")),
 ('move-not-kept', ("                    journalKeepStamp($oci, (int)$t['REPORT_ID'], $fid, journalFileSettingsRead((int)$t['REPORT_ID']));\n", "")),
 ('move-report-not-held-still', ("                    journalFilesRulesHold($oci, (int)$t['REPORT_ID']);   // (2026-12-23, fsweep) its hold and keep periods still, first of all (THE ORDER)\n", "")),
 ('move-waits-for-good', ("AND ATTACH_FILE_ID IS NULL AND ATTACH_NAME IS NOT NULL FOR UPDATE WAIT 30\");", "AND ATTACH_FILE_ID IS NULL AND ATTACH_NAME IS NOT NULL FOR UPDATE\");")),
]
only = [a for a in args if a != '--anchors']

def suite():   # test_jfiles.php with the one section, and of the others the functions they declare
    L = open(os.path.join(HERE, 'test_jfiles.php'), encoding='utf-8', newline='').read().replace('\r\n', '\n').split('\n')
    heads = [(i, m.group(1)) for i, l in enumerate(L) for m in [re.match(r'// =+ ([A-Z]{1,2}): ', l)] if m]
    tail = next(i for i, l in enumerate(L) if l.startswith('// ---- what PHP said along the way'))
    out = L[:heads[0][0]]; found = False
    for k, (i, n) in enumerate(heads):
        ls = L[i:(heads[k + 1][0] if k + 1 < len(heads) else tail)]
        if n == SECTION: out += ls; found = True; continue
        j = 0
        while j < len(ls):
            if re.match(r'function \w+\(', ls[j]):
                e = j
                if not re.search(r'\}\s*(//.*)?$', ls[j]) or ls[j].count('{') != ls[j].count('}'):
                    e = j + 1
                    while e < len(ls) and not ls[e].startswith('}'): e += 1
                out += ls[j:e + 1]; j = e
            j += 1
    if not found: raise SystemExit('section ' + SECTION + ' is not in the suite')
    return '\n'.join(out + L[tail:])

def run_suite(d):
    tmp = d + '-tmp'; os.mkdir(tmp); t = os.path.join(d, 'test_section.php')
    open(t, 'w', encoding='utf-8', newline='\n').write(SUITE)
    p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip', t, d],
                       capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900, env=dict(os.environ, TMP=tmp, TEMP=tmp))
    shutil.rmtree(tmp, ignore_errors=True)
    out = p.stdout.strip().splitlines()
    return out, [l.split()[1] for l in out if l.startswith('FAIL ')]

def text(): return open(os.path.join(SRC, 'manage_journal.php'), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')

def one(m):
    s = text()
    for old, new in m[1:]:
        c = s.count(old)
        if c != 1: return (m[0], 'ANCHOR %d' % c, 0, old[:80].strip())
        s = s.replace(old, new)
    d = tempfile.mkdtemp(prefix='pnbfssfmut-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        open(os.path.join(d, 'manage_journal.php'), 'wb').write(s.encode('utf-8', 'surrogateescape'))
        t0 = time.time()
        out, fails = run_suite(d)
        last = out[-1] if out else ''
        verdict = 'KILLED' if last == 'RESULT: RED' else ('SURVIVED' if last == 'RESULT: GREEN' else 'CRASHED')   # a crash: the check must fail, not stop the suite
        return (m[0], verdict, time.time() - t0, ' '.join(fails[:6]) + ('' if verdict != 'CRASHED' else ' | ' + last[:160]))
    finally:
        shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    print('app: ' + SRC, flush=True)
    s = text(); bad = 0
    for m in M:   # each mutant's text is there, once
        for old, new in m[1:]:
            if s.count(old) != 1: bad += 1; print('%-32s ANCHOR %d  %s' % (m[0], s.count(old), old[:90].strip()), flush=True)
    if '--anchors' in args:
        print('anchors: %d bad, %d mutants' % (bad, len(M))); sys.exit(1 if bad else 0)
    SUITE = suite()
    d = tempfile.mkdtemp(prefix='pnbfssfctl-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        out, fails = run_suite(d)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    if not out or out[-1] != 'RESULT: GREEN':
        print('CONTROL is not GREEN (' + (out[-1] if out else 'no output') + '): ' + ' '.join(fails[:10]) + ' - nothing judged', flush=True)
        sys.exit(2)
    print('control GREEN', flush=True)
    todo = [m for m in M if not only or m[0] in only]
    res = []
    with ThreadPoolExecutor(max_workers=LANES) as ex:
        for name, verdict, secs, fails in ex.map(one, todo):
            res.append((name, verdict)); print('%-32s %-10s %3ds  %s' % (name, verdict, secs, fails), flush=True)
    print('DONE', sum(1 for r in res if r[1] == 'KILLED'), 'of', len(res), 'killed')
    sys.exit(0 if res and all(r[1] == 'KILLED' for r in res) else 1)
