<?php
// One request to share.php under the command line (part_php.py):  php -n share_req.php <share.php copy> <request.json>
// The copy is share.php with its includes, its CSRF check and mail() taken out (part_php.py); what they give is below. Nothing
// is sent and no database is asked. Prints one line of JSON: the status, the body, the mails, the audit rows, the claim file.
error_reporting(E_ALL);
ini_set('display_errors', 'stderr');
ini_set('log_errors', '0');
date_default_timezone_set('America/New_York');
$zzReq = json_decode((string)file_get_contents($argv[2]), true);
// (2026-12-21, sgmem) a ceiling of the request's own (f_stray: the clean-up of rows outside a table); the peak comes back
if (!empty($zzReq['memory_limit'])) ini_set('memory_limit', (string)$zzReq['memory_limit']);
$zzPhp = array();   // warnings and notices of share.php's own (none is right)
set_error_handler(function ($no, $msg, $file, $line) use (&$zzPhp) {
    if (strpos($msg, 'SMTP server response') === 0 || strpos($msg, 'mail(): ') === 0) return false;   // zz_mail's: error_get_last must have it
    if (!(error_reporting() & $no)) return false;
    $zzPhp[] = $msg . ' @' . $line;
    return true;
});
$zzMails = array();
$zzAudit = array();
$_POST = $zzReq['post'];
$_SERVER['REQUEST_METHOD'] = isset($zzReq['method']) ? $zzReq['method'] : 'POST';
foreach ((isset($zzReq['server']) ? $zzReq['server'] : array()) as $k => $v) $_SERVER[$k] = $v;
$currentUserKey = isset($zzReq['user']) ? $zzReq['user'] : 'jdoe';
$config = isset($zzReq['config']) ? $zzReq['config'] : array();
$isAdmin = !empty($zzReq['admin']);   // (2026-12-20, suitefix) secaudit2: outside ncsu.edu is an admin's to send (part_php.py)

function penumbraDenyUnauthenticated() { http_response_code(403); }
function penumbraUnityEmail($u) {
    $u = strtolower(trim((string)$u));
    if ($u === '') return '';
    return strpos($u, '@') !== false ? $u : $u . '@ncsu.edu';
}
function queryViaOci8($sql, $binds = array()) {
    global $zzReq;
    // the count of the hour's sends comes after share.php's first look at the claim and before it claims: requests held here until
    // one moment all find no claim, and then claim together
    while (!empty($zzReq['hold_until']) && microtime(true) < $zzReq['hold_until']) usleep(500);
    if (!empty($zzReq['db_down'])) throw new Exception('ORA-03113');
    $n = isset($zzReq['used']) ? (int)$zzReq['used'] : 0;
    return array(array('CNT' => $n, 'NEXT_S' => isset($zzReq['next_s']) ? $zzReq['next_s'] : null));
}
function logPenumbraAudit($rid, $action, $before, $after, $message = null, $extra = null) {
    global $zzAudit;
    $zzAudit[] = array($action, $message);
}
// mail(): an address on the request's "refuse" list is refused in the words PHP's own mail() leaves on Windows
function zz_mail($to, $subject, $message, $headers) {
    global $zzReq, $zzMails;
    if (!empty($zzReq['slow_ms'])) usleep(1000 * (int)$zzReq['slow_ms']);
    $zzMails[] = array('to' => $to, 'subject' => $subject, 'headers' => $headers, 'message' => $message);
    foreach ((isset($zzReq['refuse']) ? $zzReq['refuse'] : array()) as $bad) {
        if (strpos($to, $bad) === false) continue;
        @trigger_error('mail(): SMTP server response: 550 5.1.1 <' . $bad . '>: Recipient address rejected: User unknown in local recipient table', E_USER_WARNING);
        return false;
    }
    return true;
}
register_shutdown_function(function () use (&$zzPhp) {
    global $zzMails, $zzAudit, $shareClaimFile, $shareQuotaFile;
    $body = '';
    while (ob_get_level() > 0) $body = ob_get_clean() . $body;
    $code = http_response_code();
    $fatal = error_get_last();
    $fatal = ($fatal && in_array($fatal['type'], array(E_ERROR, E_PARSE, E_CORE_ERROR, E_COMPILE_ERROR), true)) ? $fatal['message'] : null;
    echo json_encode(array('code' => $code === false ? 200 : $code, 'body' => $body, 'mails' => $zzMails, 'audit' => $zzAudit,
        'claim' => isset($shareClaimFile) ? $shareClaimFile : null,
        'quota' => isset($shareQuotaFile) ? $shareQuotaFile : null,   // (2026-12-20, suitefix) secaudit2's hourly claims, to clear away
        'php' => $zzPhp, 'fatal' => $fatal, 'peak' => memory_get_peak_usage()), JSON_INVALID_UTF8_SUBSTITUTE), "\n";
});
ob_start();
include $argv[1];
