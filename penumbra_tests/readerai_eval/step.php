<?php
/**
 * readerai eval: one phase of one question through the reader AI's own flow (ai_reader_lib.php pnb_rai_flow: the same
 * prompts, schema, checks and retries as ai_reader.php), with a sender that hands each model call to the runner
 * (run.py) over stdin and stdout. This file touches no network, no key and no log.
 *
 * argv[1] = ai_reader_lib.php (the live one unless run.py is told otherwise).
 * stdin line 1: {"phase": "plan" | "write", "input": {... as the page posts it}, "names": bool, "settings": {}}. The phase
 * "settings" answers {"done": {"http": 200, "body": pnb_rai_settings' answer}} at once: run.py's record of the models.
 * For each model call: out {"call": {"model", "fallback", "timeout", "headers", "raw", "body"}}; in {"http", "response",
 * "net"} (response: the API's reply as text; net: the call never got an answer). Last line out: {"done": {"http", "body"}}.
 *
 * The sender is ai_reader.php's pnb_rai_call less the day's budgets, the proxy and the call log: the model and effort
 * by $fallback, the body from pnb_rai_body, the headers from pnb_rai_headers (run.py puts the sign-in in place of the
 * key), the same timeouts, and the same answers when a call fails. run.py checks that those lines of ai_reader.php
 * still read as copied here (its drift check) before it sends anything.
 */
error_reporting(E_ALL);
ini_set('display_errors', 'stderr');
$lib = isset($argv[1]) ? $argv[1] : '';
if (!is_file($lib)) { fwrite(STDERR, "step.php: no lib at $lib\n"); exit(2); }
require $lib;
foreach (array('pnb_rai_flow', 'pnb_rai_settings', 'pnb_rai_body', 'pnb_rai_headers', 'pnb_rai_reply') as $f) {
    if (!function_exists($f)) { fwrite(STDERR, "step.php: the lib has no $f\n"); exit(2); }
}
$req = json_decode((string)fgets(STDIN), true);
if (!is_array($req) || !isset($req['phase'], $req['input'])) { fwrite(STDERR, "step.php: the request is not JSON\n"); exit(2); }
$S = pnb_rai_settings(isset($req['settings']) && is_array($req['settings']) ? $req['settings'] : array());
$out = function ($a) {
    fwrite(STDOUT, json_encode($a, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE) . "\n");
    fflush(STDOUT);
};
if ($req['phase'] === 'settings') { $out(array('done' => array('http' => 200, 'body' => $S))); exit(0); }
$send = function ($fallback, $system, $user, $schema, $maxTokens) use ($S, $out) {
    $model = $fallback ? $S['fallback_model'] : $S['model'];
    $body = pnb_rai_body($model, $system, $user, $schema, $fallback ? $S['fallback_effort'] : $S['effort'], $maxTokens, $fallback);
    $out(array('call' => array('model' => $model, 'fallback' => (bool)$fallback, 'timeout' => $fallback ? 45 : 25, 'connect' => 8,
        'headers' => pnb_rai_headers('{KEY}', $fallback), 'raw' => json_encode($body), 'body' => $body)));
    $a = json_decode((string)fgets(STDIN), true);
    if (!is_array($a) || !empty($a['net'])) return array('ok' => false, 'http' => 502, 'why' => 'net', 'message' => 'The AI service could not be reached.');
    $httpCode = (int)(isset($a['http']) ? $a['http'] : 0);
    if ($httpCode !== 200) return array('ok' => false, 'http' => 502, 'why' => 'http', 'message' => 'The AI service answered with an error (' . $httpCode . ').');
    $r = pnb_rai_reply(json_decode((string)(isset($a['response']) ? $a['response'] : ''), true));
    if (!$r['ok']) {
        return array('ok' => false, 'http' => 502, 'why' => $r['why'], 'message' => ($r['why'] === 'refusal') ? 'The AI declined this question.' : 'The AI answer could not be read.');
    }
    return array('ok' => true, 'json' => $r['json'], 'model' => ($r['model'] !== '' ? $r['model'] : $model));
};
list($http, $body) = pnb_rai_flow((string)$req['phase'], $req['input'], !empty($req['names']), $send, microtime(true));
$out(array('done' => array('http' => $http, 'body' => $body)));
