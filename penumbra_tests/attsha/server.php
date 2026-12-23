<?php
// attsha/server.php APPFILE - the journal download (manage_journal.php action=attachment) checks each file against
// its stored SHA-256 (2026-12-18, attsha). The block is lifted by brace-matching and run against stubs: a matching file is
// sent in 1 MB pieces with X-Penumbra-Sha256 / Repr-Digest; a damaged one is refused (500, damaged:1, audit "checksum")
// and nothing is sent; one stored before the column is sent; a size mismatch or an empty read is a 500.
//   php -n -d extension_dir=... -d extension=mbstring server.php <app>/manage_journal.php
//   (2026-12-20, suitefix) or server.php <app>: the app folder, as the other server halves take it (mbstring is not needed)
error_reporting(E_ALL & ~E_DEPRECATED);
$mjf = (isset($argv[1]) && is_dir($argv[1])) ? rtrim($argv[1], '/\\') . '/manage_journal.php' : (isset($argv[1]) ? $argv[1] : '');
$src = ($mjf !== '' && is_file($mjf)) ? file_get_contents($mjf) : false;
if ($src === false || strpos($src, "if (\$action === 'attachment') {") === false) { echo 'FAIL setup no attachment action in ' . ($mjf === '' ? '(no file named)' : $mjf) . "\nTOTAL pass=0 fail=1\n"; exit(1); }
$src = str_replace("\r\n", "\n", $src);
// (2026-12-22, nocopy) the page's own size limits: since jfbig the download asks JOURNAL_ATTACH_MAX_BYTES how long it may
// take, and without it this suite stopped at its first check
preg_match_all("/^define\('(JOURNAL_ATTACH_\w+)', [\d* ]+\);/m", $src, $fxc, PREG_SET_ORDER);
foreach ($fxc as $c) if (!defined($c[1])) eval($c[0]);
class FxExit extends Exception {} define("OCI_NO_AUTO_COMMIT", 0);
$p = strpos($src, "if (\$action === 'attachment') {");
$toks = token_get_all('<?php ' . substr($src, $p)); $d = 0; $out = ''; $st = false;
foreach ($toks as $t) { $s = is_array($t) ? $t[1] : $t; if (is_array($t) && $t[0] === T_OPEN_TAG) continue;
  if (!$st) { if ($s === '{') { $st = true; $d = 1; } continue; }
  if ($s === '{' || (is_array($t) && in_array($t[0], array(T_CURLY_OPEN, T_DOLLAR_OPEN_CURLY_BRACES)))) $d++;
  if ($s === '}') { $d--; if ($d === 0) break; }
  if (is_array($t) && $t[0] === T_EXIT) { $out .= 'throw new FxExit()'; continue; }
  $out .= $s; }
$BLOCK = str_replace(array("http_response_code(", "header("), array("fx_code(", "fx_hdr("), $out); function fx_code($c = null) { if ($c !== null) $GLOBALS["CODE"] = $c; return $GLOBALS["CODE"]; } function fx_hdr($h) { $GLOBALS["HDR"][] = $h; }
class Lob { public $b; public $o = 0; public $reads = 0; function __construct($b) { $this->b = $b; }
  function size() { return strlen($this->b); } function read($n) { $this->reads++; $r = substr($this->b, $this->o, $n); $this->o += strlen($r); return $r; } function free() { return true; } }
$FX = array(); $AUD = array(); $HDR = array(); $CODE = 200;
function journalHasAttachColumn() { return true; } function journalHasPrivateColumn() { return false; } function journalHasParentColumn() { return false; }
if (!function_exists('journalFilesReady')) { function journalFilesReady() { return false; } }   // (jfiles) no file store here
if (!function_exists('journalLobRead') && ($lp = strpos($src, 'function journalLobRead(')) !== false) {   // (jfiles) the download's piece reader
  $lt = token_get_all('<?php ' . substr($src, $lp)); $ld = 0; $lo = ''; $ls = false;
  foreach ($lt as $t) { $s = is_array($t) ? $t[1] : $t; if (is_array($t) && $t[0] === T_OPEN_TAG) continue; $lo .= $s;
    if ($s === '{' || (is_array($t) && in_array($t[0], array(T_CURLY_OPEN, T_DOLLAR_OPEN_CURLY_BRACES)))) { $ld++; $ls = true; }
    if ($s === '}') { $ld--; if ($ls && $ld === 0) break; } }
  eval($lo); }
function journalShaSel() { return ', ATTACH_SHA256'; }
function queryViaOci8($sql, $b) { return array($GLOBALS['FX']['meta']); }
function journalGetReport($c, $id) { return array('ID' => 1); } function journalCallerCanView() { return true; } function journalCallerCanReadJournal() { return true; }
function journalFileAudit($r, $n, $m, $ok, $in, $why = '', $pv = false) { $GLOBALS['AUD'][] = array($ok, $why, isset($m['ATTACH_SHA256']) ? $m['ATTACH_SHA256'] : null); }
function journalAttachCard($code, $t = '', $b = '') { $GLOBALS['CARD'] = array($code, $t); return false; }
function getOci8Connection() { return 'c'; } function oci_parse($c, $s) { return 's'; } function oci_bind_by_name($s, $n, &$v) { return true; }
function oci_execute($s, $m = 0) { return true; } function oci_fetch_assoc($s) { return array('ATTACH_DATA' => $GLOBALS['FX']['lob']); }
function oci_free_statement($s) { return true; } function oci_error($s = null) { return array('message' => ''); }
function journalAttachCanonicalName($n, $m) { return $n; } function journalSafeFilename($n) { return $n; } function journalPreviewableMime($m) { return false; }
function journalNoteIsPrivate($r) { return false; } function journalNoteVisibleTo() { return true; }
function run($bytes, $storedSha, $size = null) {
  global $BLOCK; $GLOBALS['AUD'] = array(); $GLOBALS['CARD'] = null; $GLOBALS["CODE"] = 200; $GLOBALS["HDR"] = array();
  $GLOBALS['FX'] = array('lob' => new Lob($bytes), 'meta' => array('REPORT_ID' => 1, 'ATTACH_NAME' => 'a.pdf', 'ATTACH_MIME' => 'application/pdf',
     'ATTACH_SIZE' => $size === null ? strlen($bytes) : $size, 'ATTACH_SHA256' => $storedSha));
  $_GET = array('note_id' => '5'); $action = 'attachment'; $conn = null; $currentUserKey = 'u'; $user_ouc = ''; $isAdmin = false;
  ob_start(); try { eval($BLOCK); } catch (FxExit $e) {} $o = ob_get_clean();
  return array('code' => $GLOBALS["CODE"], 'hdr' => $GLOBALS["HDR"], 'out' => $o, 'aud' => $GLOBALS['AUD'], 'card' => $GLOBALS['CARD'], 'reads' => $GLOBALS['FX']['lob']->reads);
}
$R = array(); function A($id, $ok, $d = '') { $GLOBALS['R'][] = array($id, $ok); echo ($ok ? 'PASS ' : 'FAIL ') . $id . ' ' . $d . "\n"; }
$big = ''; for ($i = 0; $i < 2621440 + 77; $i++) $big .= chr(($i * 31 + ($i >> 9)) & 255);
$h = hash('sha256', $big);
$r = run($big, $h);           A('match-sends', $r['code'] === 200 && $r['out'] === $big, 'code ' . $r['code'] . ' len ' . strlen($r['out']));
A('match-chunked', $r['reads'] === 3, 'reads ' . $r['reads']);
A('match-audit', count($r['aud']) === 1 && $r['aud'][0][0] === true && $r['aud'][0][2] === $h);
$r = run($big, strtoupper($h)); A('match-uppercase-stored', $r['code'] === 200 && $r['out'] === $big);
$bad = $big; $bad[1000000] = chr(ord($bad[1000000]) ^ 1);
$r = run($bad, $h);           A('damaged-refused', $r['code'] === 500 && strpos($r['out'], '"damaged":1') !== false && strpos($r['out'], 'This file is damaged') !== false, 'code ' . $r['code']);
A('damaged-nothing-sent', strpos($r['out'], substr($bad, 0, 64)) === false);
A('damaged-audit', count($r['aud']) === 1 && $r['aud'][0][0] === false && $r['aud'][0][1] === 'checksum');
$r = run($big, null);         A('no-stored-sha-sends', $r['code'] === 200 && $r['out'] === $big);
A('no-stored-sha-audit-has-sha', $r['aud'][0][2] === $h);
$r = run($big, $h, strlen($big) + 5); A('size-mismatch-500', $r['code'] === 500 && $r['out'] !== $big && !$r['aud']);
$r = run('', null, 0);        A('empty-500', $r['code'] === 500);
$f = 0; foreach ($R as $x) if (!$x[1]) $f++; echo 'TOTAL pass=' . (count($R) - $f) . ' fail=' . $f . "\n";
$r = run($big, $h); $hs = implode("\n", $r['hdr']);
A('hdr-sha', strpos($hs, 'X-Penumbra-Sha256: ' . $h) !== false); A('hdr-len', strpos($hs, 'Content-Length: ' . strlen($big)) !== false);
A('hdr-repr', strpos($hs, 'Repr-Digest: sha-256=:' . base64_encode(hash('sha256', $big, true)) . ':') !== false);
$f = 0; foreach ($R as $x) if (!$x[1]) $f++; echo 'TOTAL pass=' . (count($R) - $f) . ' fail=' . $f . "\n";
