<?php
/**
 * readerai - Ask about this report, the server half (ai_reader_lib.php, 2026-12-19): the settings, the pilot gate, the
 * checks on what the browser sends, the plan's and the summary's schemas and instructions, the plan check, the number
 * check (guard), the request body, the reply reader and the day's budgets.
 *
 *   php -n test_readerai.php [--dir=<a webroot or a stage>] [--control] [--mutant=NAME | --mutants]
 *
 * Lifts every pnb_rai_* function FROM ai_reader_lib.php by the tokenizer (never copied), renames them for each run
 * (r1_pnb_rai_...) and checks them. No network, no database, no model call: nothing here costs anything.
 * The two phases (pnb_rai_flow, moved here from ai_reader.php 2026-12-20, libmove) run on a fake model that answers
 * from a list (FL plan, FW write); S-flow checks that the endpoint answers through them.
 * guard_cases.json beside this file holds the number check's cases; the browser suite runs js/penumbra_reader_ai.js's
 * guard() on the same file (the twins must agree).
 *   --control   the live webroot: the asserts in $LIVE_RED red (their change not live yet), every other one green.
 *   --mutant=X  one single-point edit of the lifted source; its listed asserts go red (and the run says so). An sm-*
 *               mutant edits a copy of a file beside the lib instead, and turns the static checks it lists red.
 * EXPECTED: "PASS n   FAIL 0" and "RESULT: GREEN"; --mutants: every mutant turns its asserts red.
 * (2026-12-22, r3deploy) the readerai eval's winner (round 3): how figures over periods moved (pnb_rai_trends, TR), the
 * remainder check (pnb_rai_scope, SP), the server twin of the browser's direction check (pnb_rai_direction, DR; S-dirtwin
 * pins its words) and the freeze steps in a row (CP12). Their figures are worded as js/penumbra_reader_ai.js words them,
 * and S-facts pins that wording in both files.
 * (2026-12-22, viewfix) today's date (pnb_rai_today, TD) and the years a column covers (CO2), in the plan's message (PU3,
 * FL10) and its instructions (SY6).
 */
error_reporting(E_ALL);
$APP = '\\\\oitras.oit.ncsu.edu\\c$\\inetpub\\wwwroot\\sponsor_migration\\penumbra';
$DIR = $APP; $MUTANT = ''; $ALL = false; $CONTROL = false;
foreach (array_slice($argv, 1) as $a) {
    if (strpos($a, '--dir=') === 0) $DIR = rtrim(substr($a, 6), '\\/');
    elseif ($a === '--control') $CONTROL = true;
    elseif (strpos($a, '--mutant=') === 0) $MUTANT = substr($a, 9);
    elseif ($a === '--mutants') $ALL = true;
    else { fwrite(STDERR, "unknown argument $a\n"); exit(2); }
}
if ($CONTROL) $DIR = $APP;
$LIB = $DIR . DIRECTORY_SEPARATOR . 'ai_reader_lib.php';
$ENDPOINT = $DIR . DIRECTORY_SEPARATOR . 'ai_reader.php';
$PILOT = $DIR . DIRECTORY_SEPARATOR . 'ai_reader_pilot.php';
$JS = $DIR . DIRECTORY_SEPARATOR . 'js' . DIRECTORY_SEPARATOR . 'penumbra_reader_ai.js';
$CASES = json_decode((string)file_get_contents(__DIR__ . DIRECTORY_SEPARATOR . 'guard_cases.json'), true);
if (!is_array($CASES)) { fwrite(STDERR, "guard_cases.json does not read\n"); exit(2); }

$NAMES = array('pnb_rai_settings', 'pnb_rai_pilot_read', 'pnb_rai_pilot', 'pnb_rai_text', 'pnb_rai_actions', 'pnb_rai_splits', 'pnb_rai_aggs',
    'pnb_rai_clean_columns', 'pnb_rai_clean_view', 'pnb_rai_clean_unavailable', 'pnb_rai_plan_schema', 'pnb_rai_write_schema',
    'pnb_rai_plan_system', 'pnb_rai_write_system', 'pnb_rai_plan_user', 'pnb_rai_retry_user', 'pnb_rai_column_of', 'pnb_rai_field_of',
    'pnb_rai_spec_columns', 'pnb_rai_check_plan', 'pnb_rai_clean_facts', 'pnb_rai_is_period_label', 'pnb_rai_clean_labels',
    'pnb_rai_write_user', 'pnb_rai_numwords', 'pnb_rai_tidy', 'pnb_rai_guard', 'pnb_rai_body', 'pnb_rai_headers', 'pnb_rai_reply',
    'pnb_rai_day_take');

function lift($file, $names) {   // the cfgbak suite's tokenizer walk
    $src = @file_get_contents($file);
    if ($src === false) return array('src' => '', 'missing' => $names);
    $t = token_get_all($src); $n = count($t); $out = ''; $found = array();
    for ($i = 0; $i < $n; $i++) {
        if (!is_array($t[$i]) || $t[$i][0] !== T_FUNCTION) continue;
        $j = $i + 1;
        while ($j < $n && is_array($t[$j]) && $t[$j][0] === T_WHITESPACE) $j++;
        if ($j >= $n || !is_array($t[$j]) || $t[$j][0] !== T_STRING || !in_array($t[$j][1], $names, true)) continue;
        $depth = 0; $started = false; $buf = '';
        for ($k = $i; $k < $n; $k++) {
            $tok = $t[$k];
            if (is_array($tok)) { if ($tok[0] === T_CURLY_OPEN || $tok[0] === T_DOLLAR_OPEN_CURLY_BRACES) { $depth++; $started = true; } $buf .= $tok[1]; }
            else { if ($tok === '{') { $depth++; $started = true; } elseif ($tok === '}') { $depth--; } $buf .= $tok; }
            if ($started && $depth === 0) break;
        }
        $out .= $buf . "\n"; $found[] = $t[$j][1];
    }
    return array('src' => $out, 'missing' => array_values(array_diff($names, $found)));
}

// Each mutant: one edit of the lifted source, and the asserts it must turn red.
$MUTANTS = array(
    'm-names'      => array("elseif (!\$names && \$text !== '(blank)') \$text = '';", "elseif (false) \$text = '';", array('LA1')),
    'm-viewnames'  => array("\$out['filter'] = (\$f === '' || \$names) ? \$f :", "\$out['filter'] = true ? \$f :", array('VW1')),
    'm-digit'      => array("if (preg_match('/\\p{N}/u', \$rest, \$mm)) return", "if (false) return", array('GU-G-digit', 'GU-G-year', 'GU-G-arabic', 'GU-G-half', 'GU-G-colname-not', 'GU-G-numcol')),
    'm-words'      => array("if (preg_match('/\\b(' . implode('|', pnb_rai_numwords()) . ')\\b/iu', \$rest, \$mm)) return", "if (false) return",
                            array('GU-G-two', 'GU-G-twice', 'GU-G-halfword', 'GU-G-percent', 'GU-G-second')),
    'm-share'      => array("if (preg_match('/\\b(?:a|one|two|three)\\s+(?:thirds?|quarters?)\\b", "if (false && preg_match('/\\b(?:a|one|two|three)\\s+(?:thirds?|quarters?)\\b", array('GU-G-third', 'GU-G-quarterof')),
    'm-signs'      => array("if (preg_match('/[%\$\\x{20AC}", "if (false && preg_match('/[%\$\\x{20AC}", array('GU-G-pct', 'GU-G-dollar')),
    'm-unknownph'  => array("foreach (\$m[1] as \$id) { if (!in_array(\$id, \$ids, true)) return", "foreach (\$m[1] as \$id) { if (false) return", array('GU-G-unknown')),
    'm-twoletters' => array("return is_string(\$c) && preg_match('/\\p{L}.*\\p{L}/u', \$c);", "return is_string(\$c) && \$c !== '';", array('GU-G-numcol')),
    'm-col'        => array("return (\$k !== '' && isset(\$byUpper[\$k])) ? \$byUpper[\$k]['name'] : null;", "return (\$k !== '') ? trim(\$name) : null;",
                            array('CP3', 'CP4', 'CP6', 'CP7', 'CP8', 'CP9')),
    'm-spec'       => array("list(\$spec, \$bad) = pnb_rai_spec_columns(\$a, \$spec, \$byUpper);", "\$bad = array();", array('CP7', 'CP8')),
    'm-period'     => array("&& \$byUpper[mb_strtoupper(\$bc)]['kind'] === 'date') \$o['period'] = \$per;", ") \$o['period'] = \$per;", array('CP9')),
    'm-top'        => array("max(0, min(25, (int)\$f['top']))", "(int)\$f['top']", array('CP9')),
    'm-tensteps'   => array("foreach (array_slice(\$raw, 0, 10) as \$i => \$s) {", "foreach (\$raw as \$i => \$s) {", array('CP11')),
    'm-fallback'   => array("if (\$fallbacks) \$b['fallbacks'] = 'default';", '', array('BO2')),
    'm-beta'       => array("if (\$fallbacks) \$h[] = 'anthropic-beta: server-side-fallback-2026-07-01';", '', array('BO2')),
    'm-cache'      => array("'cache_control' => array('type' => 'ephemeral')", "'cache_off' => array('type' => 'ephemeral')", array('BO1')),
    'm-stop'       => array("if (\$stop !== 'end_turn') return array('ok' => false, 'why' => 'stopped');", '', array('RE1')),
    'm-person'     => array("elseif (\$perPerson > 0 && \$mine >= \$perPerson) \$why = 'person';", '', array('DY2')),
    'm-people'     => array("if (\$people && (\$u === '' || !in_array(\$u, \$people, true))) return", "if (false) return", array('PI3')),
    'm-required'   => array("'required' => array('action', 'column', 'direction', 'then', 'condition', 'columns', 'value', 'spec'),",
                            "'required' => array('action', 'column', 'direction', 'then', 'condition', 'columns', 'value'),", array('SC1')),
    'm-facts'      => array("if (!is_int(\$v) && !is_float(\$v)) continue;", '', array('FA1')),
    // (2026-12-20, raifix; 2026-12-22, r3deploy: the eval's P1 wording) the old pivot rule: only pivot, leavePivot and chart over a pivot
    'm-pivotrule'  => array('Over a pivot, the steps filter, clearFilter, density, rowsPerPage and pivot work on it as it is (a filter narrows the rows it counts): keep the pivot for them (showing only some rows is a filter) and for a summary, unless the reader asks for the table or a list of the rows, and put leavePivot first for any other step.',
                            'Over a pivot only pivot, leavePivot and chart work: put leavePivot first for anything else.', array('SY3')),
    // (2026-12-20, libmove) the two phases, moved here from ai_reader.php
    'm-flowfirst'  => array("if (!\$fallback && pnb_rai_can_retry(\$r)) {", "if (false) {", array('FL2')),
    'm-canretry'   => array("array('refusal', 'stopped', 'not JSON', 'unreadable')", "array('stopped', 'not JSON', 'unreadable')", array('FL2')),
    'm-flowagain'  => array("if (\$plan['problems'] && !\$fallback) {", "if (false) {", array('FL3', 'FL4')),
    'm-flowr2'     => array("if (\$r2['ok']) { \$plan", "if (true) { \$plan", array('FL4')),
    'm-flowview'   => array("pnb_rai_clean_view(isset(\$input['view']) ? \$input['view'] : null, \$names)", "pnb_rai_clean_view(isset(\$input['view']) ? \$input['view'] : null, true)", array('FL1')),
    'm-flownames'  => array("'names' => \$names,", "'names' => false,", array('FL8')),
    'm-flowretry'  => array("\$fallback = (\$retry !== null);", "\$fallback = false;", array('FL5')),
    'm-writeagain' => array("if (\$why !== '' && !\$fallback) {", "if (false) {", array('FW2', 'FW3')),
    'm-writefirst' => array("    if (pnb_rai_can_retry(\$r)) {", "    if (false) {", array('FW4')),
    'm-writenames' => array("pnb_rai_clean_labels(isset(\$input['labels']) ? \$input['labels'] : null, \$names)", "pnb_rai_clean_labels(isset(\$input['labels']) ? \$input['labels'] : null, true)", array('FW6')),
    'm-writecols'  => array("if (\$n !== '' && count(\$colNames) < 250) \$colNames[] = \$n;", '', array('FW7')),
    // (2026-12-22, r3deploy) the eval's winner: its prompt rules, the freeze steps, the trends, the remainder check, the direction twin
    'm-yearcol'    => array('A date column of years or fiscal years only (a few different values) takes the year itself: COLUMN = 2025, not a period.', '', array('SY5')),
    'm-wsysrules'  => array('its title describes the whole report, so never use the title to say what the rows in view cover. ', '', array('SY4')),
    'm-freeze'     => array("if (\$n && \$o['action'] === 'freeze' && \$kept[\$n - 1]['action'] === 'freeze') \$kept[\$n - 1] = \$o; else \$kept[] = \$o;", "\$kept[] = \$o;", array('CP12')),
    'm-trblock'    => array("{ \$block++; continue; }", "{ \$block = 0; continue; }", array('TR2')),
    'm-trgap'      => array("if (\$gap) continue;", '', array('TR3')),
    'm-trthree'    => array("if (empty(\$timed[\$k]) || count(\$pts) < 3) continue;", "if (empty(\$timed[\$k]) || count(\$pts) < 2) continue;", array('TR3')),
    'm-trtimed'    => array("if (empty(\$timed[\$k]) || count(\$pts) < 3) continue;", "if (count(\$pts) < 3) continue;", array('TR3')),
    'm-trmost'     => array("elseif (\$size > 0 && \$size == \$most) \$mostAt = '';", '', array('TR2')),
    'm-trnotes'    => array(". (isset(\$T['notes'][\$f['id']]) ? \$T['notes'][\$f['id']] : '')", ". ''", array('TR4')),
    'm-trlines'    => array("if (\$T['lines']) {", "if (false) {", array('TR4')),
    'm-sprest'     => array("if (empty(\$named[\$g])) return", "if (false) return", array('SP1', 'SP3', 'SP4')),
    'm-sprun'      => array('(?:to|through|-)', '(?:XXXX)', array('SP1')),
    'm-spall'      => array('(?:other|remaining)', '(?:XXXX)', array('SP2')),
    'm-spreset'    => array("\$listed = array();\n            if (\$groupCount) \$all[] = \$f['id'];", "if (\$groupCount) \$all[] = \$f['id'];", array('SP3')),
    'm-spcount'    => array("\$groupCount = (bool)preg_match('/^the number of different values of .+ in the view\$/', \$says);",
                            "\$groupCount = strpos(\$says, 'the number of different values of ') === 0;", array('SP4')),
    'm-dirsign'    => array("if (\$f['value'] < 0 && \$isUp) return 'a fall was written as a rise';", '', array('DR1', 'DR2')),
    'm-dirstops'   => array("foreach (array('.', ';', '!', '?') as \$p)", "foreach (array() as \$p)", array('DR1')),
    'm-dirchange'  => array("if (!\$f || empty(\$f['change']) || ", "if (!\$f || ", array('DR1')),
    'm-dirlast'    => array("\$isUp = isset(\$up[strtolower(\$ws[1][count(\$ws[1]) - 1])]);", "\$isUp = isset(\$up[strtolower(\$ws[1][0])]);", array('DR2')),
    'm-scopeflow1' => array("\n    if (\$why === '') \$why = pnb_rai_scope(\$text, \$facts);", '', array('FW8')),
    'm-scopeflow2' => array("\n            if (\$why === '') \$why = pnb_rai_scope(\$text, \$facts);", '', array('FW8')),
    'm-dirflow1'   => array("\n    if (\$why === '') \$why = pnb_rai_direction(\$text, \$facts);", '', array('FW9')),
    'm-dirflow2'   => array("\n            if (\$why === '') \$why = pnb_rai_direction(\$text, \$facts);", '', array('FW9')),
    // (2026-12-22, viewfix) today's date and the years a column covers, told to the plan
    'm-tdzone'     => array("new DateTimeZone('America/New_York')", "new DateTimeZone('UTC')", array('TD1')),
    'm-tdfy'       => array("(int)\$d->format('n') >= 7", "(int)\$d->format('n') > 7", array('TD1')),
    'm-tdline'     => array("if (!empty(\$c['today'])) \$L[] =", "if (false) \$L[] =", array('PU3', 'FL10')),
    'm-tdflow'     => array("'today' => pnb_rai_today(), ", '', array('FL1', 'FL10')),
    'm-yrange'     => array(" && \$y[0] >= 1900 && \$y[0] <= \$y[1] && \$y[1] <= 2100", '', array('CO2')),
    'm-yrint'      => array("is_int(\$y[0]) && is_int(\$y[1]) && ", '', array('CO2')),
    'm-yrnote'     => array("if (!empty(\$col['years'])) \$notes[] =", "if (false) \$notes[] =", array('PU3', 'FL10')),
    'm-yrsay'      => array(" years gives the first and the last year a column of dates, or of years, holds in the view: work out words such as this year, last month or to date from today's date and those years.", '', array('SY6')),
);
// (2026-12-22, r3deploy) the static checks' mutants: one edit of a copy of a file beside the lib, and the checks it turns red
$SMUTANTS = array(
    'sm-dirword'   => array('js', '|slipped|down)\b/gi;', '|down)\b/gi;', array('S-dirtwin')),
    'sm-upword'    => array('js', '|jumped|up)$/i;', '|up)$/i;', array('S-dirtwin')),
    'sm-dirstop'   => array('js', ", before.lastIndexOf('?')) + 1);", ') + 1);', array('S-dirtwin')),
    'sm-libword'   => array('lib', "'slipped', 'down'));", "'down'));", array('S-dirtwin')),
    'sm-libstop'   => array('lib', "foreach (array('.', ';', '!', '?') as \$p)", "foreach (array('.', ';', '!') as \$p)", array('S-dirtwin')),
    'sm-periods'   => array('js', "'the number of periods (' + said", "'the count of periods (' + said", array('S-facts')),
    'sm-change'    => array('js', "' from {' + a.id + '} to {' + z.id + '}'", "' between {' + a.id + '} and {' + z.id + '}'", array('S-facts')),
    'sm-others'    => array('js', "', not listed one by one'", "', not listed'", array('S-facts')),
    'sm-libcount'  => array('lib', 'in the view$/', 'in view$/', array('S-facts')),
);
// the asserts live fails until their change is deployed (--control); empty it once it is
// (2026-12-22, r3deploy 960389a 14:41: the eval's winner is live, so its 18 checks are green there and this list is empty)
$LIVE_RED = array();

function run($LIB, $mutant, $MUTANTS, $NAMES, $CASES, $quiet) {
    // (2026-12-20, libmove) the two phases, moved into the lib: a lib from before the move has none of them (FL / FW red)
    $FLOWS = array('pnb_rai_flow', 'pnb_rai_fail', 'pnb_rai_can_retry', 'pnb_rai_plan_flow', 'pnb_rai_write_flow');
    // (2026-12-22, r3deploy) the eval's round 3: a lib from before it has none of these (TR, SP, DR, FW8 and FW9 red)
    $R3 = array('pnb_rai_trends', 'pnb_rai_scope', 'pnb_rai_dir_words', 'pnb_rai_direction');
    // (2026-12-22, viewfix) today's date for the plan: a lib from before it has none (TD1, PU3, SY6, CO2 and FL10 red)
    $VF = array('pnb_rai_today');
    $L = lift($LIB, array_merge($NAMES, $FLOWS, $R3, $VF));
    $missing = array_values(array_diff($L['missing'], $FLOWS, $R3, $VF));
    if ($missing) { echo "  FAIL lift: " . implode(', ', $missing) . " not found in $LIB\n"; return array('pass' => 0, 'fail' => 1, 'red' => array('LIFT')); }
    $hasFlow = !array_intersect($FLOWS, $L['missing']);
    $hasR3 = !array_intersect($R3, $L['missing']);
    $hasVF = !array_intersect($VF, $L['missing']);
    $src = $L['src'];
    if ($mutant !== '') {
        list($from, $to) = $MUTANTS[$mutant];
        if (substr_count($src, $from) !== 1) { echo "  FAIL mutant $mutant: anchor found " . substr_count($src, $from) . " times\n"; return array('pass' => 0, 'fail' => 1, 'red' => array('ANCHOR')); }
        $src = str_replace($from, $to, $src);
    }
    static $run = 0; $run++; $p = 'r' . $run . '_';
    eval(str_replace('pnb_rai_', $p . 'pnb_rai_', $src));
    $F = function ($name) use ($p) { return $p . 'pnb_rai_' . $name; };
    $pass = 0; $fail = 0; $red = array();
    $ok = function ($id, $cond, $got = null) use (&$pass, &$fail, &$red, $quiet) {
        if ($cond) { $pass++; return; }
        $fail++; $red[] = $id;
        if (!$quiet) echo "  FAIL $id" . ($got === null ? '' : '  (got: ' . substr(json_encode($got, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), 0, 400) . ')') . "\n";
    };
    $call = function ($name) use ($F) { $args = func_get_args(); array_shift($args); return call_user_func_array($F($name), $args); };

    // --- settings ---
    $s = $call('settings', null);
    $ok('ST1', $s['model'] === 'claude-haiku-5-5' && $s['fallback_model'] === 'claude-sonnet-5-6' && $s['effort'] === 'low' && $s['fallback_effort'] === 'medium'
        && $s['per_minute'] === 10 && $s['per_day'] === 2000 && $s['per_person_day'] === 150, $s);
    $s = $call('settings', array('ai_reader_model' => ' claude-x ', 'ai_reader_effort' => 'HIGH', 'ai_reader_fallback_effort' => 'max', 'ai_reader_per_day' => '-5', 'ai_reader_per_minute' => 'x'));
    $ok('ST2', $s['model'] === 'claude-x' && $s['effort'] === 'high' && $s['fallback_effort'] === 'medium' && $s['per_day'] === 0 && $s['per_minute'] === 10, $s);

    // --- the pilot ---
    $r = $call('pilot', array(), 'awdspon', 'bplimon');
    $ok('PI1', $r['on'] === false && $r['why'] === 'report', $r);
    $r = $call('pilot', array('reports' => array(' AWDSPON ')), 'awdspon', 'bplimon');
    $ok('PI2', $r['on'] === true && $r['names'] === false, $r);
    $r1 = $call('pilot', array('reports' => array('awdspon'), 'people' => array('someone')), 'awdspon', 'bplimon');
    $r2 = $call('pilot', array('reports' => array('awdspon'), 'people' => array('BPLIMON')), 'awdspon', 'bplimon');
    $ok('PI3', $r1['on'] === false && $r1['why'] === 'person' && $r2['on'] === true, array($r1, $r2));
    $r = $call('pilot', array('reports' => array('awdspon', 'x'), 'names' => array('awdspon')), 'awdspon', 'bplimon');
    $r3 = $call('pilot', array('reports' => array('awdspon', 'x'), 'names' => array('awdspon')), 'x', 'bplimon');
    $ok('PI4', $r['names'] === true && $r3['on'] === true && $r3['names'] === false, array($r, $r3));
    $tmp = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_rai_' . getmypid() . '_' . $run;
    @mkdir($tmp);
    file_put_contents($tmp . '\\good.php', "<?php return array('reports' => array('lrfix'));");
    file_put_contents($tmp . '\\broken.php', "<?php return array('reports' => array('lrfix')");
    $elog = ini_get('error_log'); ini_set('error_log', 'NUL');   // the broken file's one log line is expected
    $g = $call('pilot_read', $tmp . '\\good.php'); $b = $call('pilot_read', $tmp . '\\broken.php'); $m = $call('pilot_read', $tmp . '\\none.php');
    ini_set('error_log', (string)$elog);
    $ok('PI5', isset($g['reports']) && $g['reports'] === array('lrfix') && $b === array() && $m === array(), array($g, $b, $m));

    // --- one line of text ---
    $ok('TX1', $call('text', "  a\tb\x01\nc  ", 50) === 'a b c' && $call('text', str_repeat('x', 40), 10) === str_repeat('x', 10)
        && $call('text', array('x'), 10) === '' && $call('text', 12, 10) === '12' && $call('text', true, 10) === '', $call('text', "  a\tb\x01\nc  ", 50));

    // --- the columns ---
    $cols = $call('clean_columns', array(array('name' => 'V_AMOUNT', 'kind' => 'money', 'distinct' => 290), array('name' => 'v_amount', 'kind' => 'text'),
        array('name' => 'V_DATE', 'kind' => 'date', 'distinct' => '250'), array('name' => 'V_ID', 'kind' => 'weird', 'id' => 1, 'distinct' => -4),
        array('name' => str_repeat('L', 81)), 'junk', array('name' => 'H_GROUP', 'kind' => 'text', 'distinct' => 6, 'hidden' => true, 'rate' => 0)));
    $ok('CO1', count($cols) === 4 && $cols[0] === array('name' => 'V_AMOUNT', 'kind' => 'money', 'distinct' => 290) && $cols[1]['distinct'] === 250
        && $cols[2] === array('name' => 'V_ID', 'kind' => 'text', 'distinct' => 0, 'id' => true) && $cols[3] === array('name' => 'H_GROUP', 'kind' => 'text', 'distinct' => 6, 'hidden' => true), $cols);

    // (2026-12-22, viewfix) the years a column of dates covers: two whole years, in order, in range; anything else is dropped
    $yc = array();
    foreach (array(array(2024, 2026), array(2025, 2025), array(2026, 2024), array('2024', '2026'), array(2024), 'x', array(1, 9999), array(2024, 2026, 2027), array(2024.5, 2026), null) as $i => $y) $yc[] = array('name' => 'C' . $i, 'kind' => 'date', 'years' => $y);
    $yo = array_map(function ($c) { return $c['years'] ?? null; }, $call('clean_columns', $yc));
    $ok('CO2', $yo === array(array(2024, 2026), array(2025, 2025), null, null, null, null, null, null, null, null), $yo);

    // --- the view ---
    $v = array('view' => 'table', 'filter' => 'V_NAME = Alpha', 'sort' => array(array('column' => 'V_AMOUNT', 'direction' => 'desc'), array('column' => 'V_ID', 'direction' => 'x'), 'junk'),
               'groupedBy' => array('H_GROUP', 'V_DATE:fy', 'x', 'y'), 'pivot' => array('rows' => array('H_GROUP'), 'values' => array('sum of H_AMT')), 'frozen' => null, 'density' => true);
    $off = $call('clean_view', $v, false); $on = $call('clean_view', $v, true);
    $ok('VW1', strpos($off['filter'], 'Alpha') === false && $off['filter'] !== '' && $on['filter'] === 'V_NAME = Alpha'
        && $call('clean_view', array('filter' => ''), false)['filter'] === '', array($off['filter'], $on['filter']));
    $ok('VW2', $off['sort'] === array(array('column' => 'V_AMOUNT', 'direction' => 'desc'), array('column' => 'V_ID', 'direction' => 'asc'))
        && count($off['groupedBy']) === 3 && $off['pivot']['rows'] === array('H_GROUP') && $off['pivot']['columns'] === array() && $off['frozen'] === '' && $off['density'] === '', $off);
    $u = $call('clean_unavailable', array('pivot' => 'Pivots are off here.', 'nope' => 'x', 'sort' => array('x'), 'hide' => '  '));
    $ok('UN1', $u === array('pivot' => 'Pivots are off here.'), $u);

    // --- the schemas: what structured outputs accepts ---
    $schemaBad = function ($s, $path) use (&$schemaBad) {
        if (!is_array($s)) return '';
        foreach (array('minLength', 'maxLength', 'minimum', 'maximum', 'maxItems', 'oneOf', 'allOf', 'not', 'exclusiveMinimum', 'exclusiveMaximum') as $k) {
            if (array_key_exists($k, $s)) return "$path has $k";
        }
        if (isset($s['type']) && is_array($s['type'])) return "$path has a union type";
        if (isset($s['minItems']) && $s['minItems'] > 1) return "$path has minItems > 1";
        if (($s['type'] ?? '') === 'object') {
            if (($s['additionalProperties'] ?? null) !== false) return "$path allows other properties";
            $props = array_keys($s['properties'] ?? array()); $req = $s['required'] ?? array();
            sort($props); sort($req);
            if ($props !== $req) return "$path: required is not every property";
            foreach ($s['properties'] as $k => $sub) { $w = $schemaBad($sub, "$path.$k"); if ($w !== '') return $w; }
        }
        if (isset($s['items'])) return $schemaBad($s['items'], $path . '[]');
        return '';
    };
    $ps = $call('plan_schema'); $ws = $call('write_schema');
    $ok('SC1', $schemaBad($ps, 'plan') === '' && count($ps['properties']['steps']['items']['properties']['action']['enum']) === 22
        && $ps['properties']['figures']['items']['properties']['period']['enum'][0] === '' && count($ps['properties']['figures']['items']['properties']['period']['enum']) === 12, $schemaBad($ps, 'plan'));
    $ok('SC2', $schemaBad($ws, 'write') === '' && strpos(json_encode($ps), '"properties":[]') === false, $schemaBad($ws, 'write'));

    // --- the instructions: every action, period and figure named; no dashes; nothing of a report ---
    $sys = $call('plan_system'); $miss = array();
    foreach (array_merge($call('actions'), $call('splits'), $call('aggs')) as $w) { if (!preg_match('/(^|[^A-Za-z])' . preg_quote($w, '/') . '([^A-Za-z]|$)/', $sys)) $miss[] = $w; }
    $ok('SY1', !$miss && strpos($sys, "\u{2014}") === false && strpos($sys, "\u{2013}") === false && strlen($sys) > 6000, $miss);
    // (2026-12-20, raifix; 2026-12-22, r3deploy: the eval's P1) over a pivot a filter narrows the rows it counts, and density,
    // rows per page and a pivot step work on it too: the pivot kept for them and for a summary
    $ok('SY3', strpos($sys, 'Over a pivot, the steps filter, clearFilter, density, rowsPerPage and pivot work on it as it is (a filter narrows the rows it counts): keep the pivot for them (showing only some rows is a filter) and for a summary, unless the reader asks for the table or a list of the rows, and put leavePivot first for any other step.') !== false
        && strpos($sys, 'Over a pivot only pivot, leavePivot and chart work') === false, strlen($sys));
    // (2026-12-22, r3deploy: the eval's P10) a column of plain years takes the year itself (FY:fy = FY26 keeps no rows there)
    $ok('SY5', strpos($sys, 'A date column of years or fiscal years only (a few different values) takes the year itself: COLUMN = 2025, not a period.') !== false, strlen($sys));
    // (2026-12-22, viewfix) the instructions name what the message gives: today's date and the years, and what they are for
    $ok('SY6', strpos($sys, "the report's title, today's date, how many rows") !== false && strpos($sys, 'and the years a column of dates covers)') !== false
        && strpos($sys, "years gives the first and the last year a column of dates, or of years, holds in the view: work out words such as this year, last month or to date from today's date and those years.") !== false
        && strpos($sys, 'You are never sent rows, or values beyond those years.') !== false, strlen($sys));
    $wsys = $call('write_system');
    $ok('SY2', strpos($wsys, '{f1}') !== false && strpos($wsys, '{g1}') !== false && strpos($wsys, '{p1}') !== false && strpos($wsys, "\u{2014}") === false, strlen($wsys));
    // (2026-12-22, r3deploy: the eval's G1, G3 and G4) a figure over periods said as it moved, the title kept off the rows in
    // view, the number of different values never the other ones
    $ok('SY4', strpos($wsys, 'Say a figure rose or fell in every period, or that one change was the largest, only when the period figures show it') !== false
        && strpos($wsys, 'its title describes the whole report, so never use the title to say what the rows in view cover.') !== false
        && strpos($wsys, 'The number of different values counts every value, the listed ones too: never call it the other ones.') !== false, strlen($wsys));

    // --- the plan's message ---
    $COLS = $call('clean_columns', array(array('name' => 'V_ID', 'kind' => 'text', 'distinct' => 300, 'id' => 1), array('name' => 'V_NAME', 'kind' => 'text', 'distinct' => 140),
        array('name' => 'V_AMOUNT', 'kind' => 'money', 'distinct' => 300), array('name' => 'V_DATE', 'kind' => 'date', 'distinct' => 260), array('name' => 'V_STATUS', 'kind' => 'text', 'distinct' => 3),
        array('name' => 'H_GROUP', 'kind' => 'text', 'distinct' => 6, 'hidden' => 1), array('name' => 'H_AMT', 'kind' => 'number', 'distinct' => 290, 'hidden' => 1)));
    $u = $call('plan_user', array('question' => 'total by group', 'title' => 'Lazy rows fixture', 'rows' => 300, 'filtered' => true, 'columns' => $COLS,
        'view' => $call('clean_view', array('view' => 'table'), false), 'unavailable' => array('freeze' => 'Freeze needs the table.')));
    $ok('PU1', strpos($u, '"Lazy rows fixture"') !== false && strpos($u, 'Rows in the view: 300, with a filter on.') !== false && strpos($u, 'V_ID | text | 300 | id') !== false
        && strpos($u, 'H_GROUP | text | 6 | hidden') !== false && strpos($u, '- freeze: Freeze needs the table.') !== false && str_ends_with($u, "\nThe question: total by group"), $u);
    // (2026-12-22, viewfix) today's date, the fiscal year it is in, and the years a column covers
    $z = new DateTimeZone('UTC'); $t = array();
    if ($hasVF) foreach (array('2026-12-22 23:45', '2026-07-01 03:30', '2026-07-01 04:30', '2027-01-01 04:59', '2027-01-01 05:01') as $i => $w) $t[] = $call('today', $i % 2 ? new DateTime($w, $z) : new DateTimeImmutable($w, $z));
    $ok('TD1', $t === array('Tuesday, December 22, 2026, in fiscal year 2027 (July 1, 2026 to June 30, 2027)', 'Tuesday, June 30, 2026, in fiscal year 2026 (July 1, 2025 to June 30, 2026)',
        'Wednesday, July 1, 2026, in fiscal year 2027 (July 1, 2026 to June 30, 2027)', 'Thursday, December 31, 2026, in fiscal year 2027 (July 1, 2026 to June 30, 2027)',
        'Friday, January 1, 2027, in fiscal year 2027 (July 1, 2026 to June 30, 2027)'), $t);
    $u3 = $call('plan_user', array('question' => 'this year', 'title' => 'T', 'rows' => 9, 'today' => 'A DAY', 'view' => $call('clean_view', array('view' => 'table'), false), 'unavailable' => array(),
        'columns' => $call('clean_columns', array(array('name' => 'V_DATE', 'kind' => 'date', 'distinct' => 260, 'years' => array(2023, 2026)), array('name' => 'FY', 'kind' => 'text', 'distinct' => 1, 'hidden' => 1, 'years' => array(2025, 2025)),
            array('name' => 'V_NAME', 'kind' => 'text', 'distinct' => 4)))));
    $ok('PU3', strpos($u3, ". Rows in the view: 9.\nToday is A DAY.\n\nColumns (") !== false && strpos($u3, "\nV_DATE | date | 260 | years 2023 to 2026\n") !== false
        && strpos($u3, "\nFY | text | 1 | hidden, year 2025\n") !== false && strpos($u3, "\nV_NAME | text | 4\n") !== false && strpos($u, 'Today') === false, $u3);
    $ru = $call('retry_user', 'BASE', array('answer' => 'view'), 'step 1 (sort) names X');
    $ok('PU2', strpos($ru, 'BASE') === 0 && strpos($ru, '{"answer":"view"}') !== false && strpos($ru, 'Why: step 1 (sort) names X') !== false, $ru);

    // --- the plan check ---
    $step = function ($o) { return $o + array('action' => '', 'column' => '', 'direction' => '', 'then' => false, 'condition' => '', 'columns' => array(), 'value' => '', 'spec' => ''); };
    $fig = function ($o) { return $o + array('measure' => '', 'agg' => 'count', 'by' => '', 'period' => '', 'top' => 0); };
    $plan = function ($answer, $steps, $figs = array(), $chart = '', $note = '') { return array('answer' => $answer, 'steps' => $steps, 'figures' => $figs, 'chart' => $chart, 'note' => $note); };
    $c = $call('check_plan', array('answer' => 'maybe'), $COLS);
    $ok('CP1', $c['answer'] === 'none' && count($c['problems']) === 1, $c);
    $c = $call('check_plan', $plan('none', array($step(array('action' => 'sort', 'column' => 'V_ID'))), array(), '', ' I can sort or chart this report. '), $COLS);
    $ok('CP2', $c['answer'] === 'none' && $c['steps'] === array() && $c['note'] === 'I can sort or chart this report.' && !$c['problems'], $c);
    $c = $call('check_plan', $plan('view', array($step(array('action' => 'sort', 'column' => 'v_amount', 'direction' => 'desc', 'then' => true)), $step(array('action' => 'sort', 'column' => 'V_DATE')))), $COLS);
    $ok('CP3', !$c['problems'] && $c['steps'] === array(array('action' => 'sort', 'column' => 'V_AMOUNT', 'direction' => 'desc', 'then' => true), array('action' => 'sort', 'column' => 'V_DATE', 'direction' => 'asc')), $c);
    $c = $call('check_plan', $plan('view', array($step(array('action' => 'hide', 'column' => 'SPONSOR')), $step(array('action' => 'clearSort')))), $COLS);
    $ok('CP4', count($c['problems']) === 1 && strpos($c['problems'][0], 'step 1 (hide) names SPONSOR') === 0 && $c['steps'][1] === array('action' => 'clearSort'), $c);
    $c = $call('check_plan', $plan('view', array($step(array('action' => 'filter', 'condition' => '  ')), $step(array('action' => 'density', 'value' => ''))) ), $COLS);
    $c2 = $call('check_plan', $plan('view', array($step(array('action' => 'filter', 'condition' => 'V_STATUS = Open')), $step(array('action' => 'rowsPerPage', 'value' => 'all')))), $COLS);
    $ok('CP5', count($c['problems']) === 2 && !$c2['problems'] && $c2['steps'] === array(array('action' => 'filter', 'condition' => 'V_STATUS = Open'), array('action' => 'rowsPerPage', 'value' => 'all')), array($c, $c2));
    $c = $call('check_plan', $plan('view', array($step(array('action' => 'showOnly', 'columns' => array('v_name', 'V_AMOUNT', 'V_NAME', 'NOPE'))))), $COLS);
    $ok('CP6', $c['steps'] === array(array('action' => 'showOnly', 'columns' => array('V_NAME', 'V_AMOUNT'))) && count($c['problems']) === 1 && strpos($c['problems'][0], 'NOPE') !== false, $c);
    $c = $call('check_plan', $plan('view', array($step(array('action' => 'group', 'spec' => '{"action":"x","levels":["h_group","v_date:fy",{"field":"v_amount","by":"bin"}],"summary":{"type":"sum","field":"v_amount"},"layout":"list"}')))), $COLS);
    $c2 = $call('check_plan', $plan('view', array($step(array('action' => 'group', 'spec' => '{"levels":["SPONSOR:fy"]}')), $step(array('action' => 'group', 'spec' => '["H_GROUP"]')), $step(array('action' => 'group', 'spec' => 'not json')))), $COLS);
    $ok('CP7', !$c['problems'] && $c['steps'] === array(array('action' => 'group', 'levels' => array('H_GROUP', 'V_DATE:fy', array('field' => 'V_AMOUNT', 'by' => 'bin')), 'summary' => array('type' => 'sum', 'field' => 'V_AMOUNT'), 'layout' => 'list'))
        && count($c2['problems']) === 3 && strpos($c2['problems'][0], 'names SPONSOR,') !== false && count($c2['steps']) === 1, array($c, $c2));
    $c = $call('check_plan', $plan('view', array($step(array('action' => 'pivot', 'spec' => '{"rows":["h_group"],"columns":"v_date:yq","values":[{"type":"sum","field":"h_amt"},{"type":"count"}]}')))), $COLS);
    $c2 = $call('check_plan', $plan('view', array($step(array('action' => 'pivot', 'spec' => '{"rows":["H_GROUP"],"values":[{"type":"sum","field":"AWARD_AMT"}]}')))), $COLS);
    $ok('CP8', !$c['problems'] && $c['steps'][0]['rows'] === array('H_GROUP') && $c['steps'][0]['columns'] === array('V_DATE:yq') && $c['steps'][0]['values'][0]['field'] === 'H_AMT'
        && count($c2['problems']) === 1 && strpos($c2['problems'][0], 'AWARD_AMT') !== false, array($c, $c2));
    $c = $call('check_plan', $plan('summary', array(), array($fig(array('agg' => 'count')), $fig(array('agg' => 'sum', 'measure' => 'v_amount', 'by' => 'v_date', 'period' => 'fy', 'top' => 99)),
        $fig(array('agg' => 'sum', 'measure' => 'V_AMOUNT', 'by' => 'H_GROUP', 'period' => 'fy', 'top' => -2)), $fig(array('agg' => 'avg', 'measure' => 'GRANT')), $fig(array('agg' => 'avg', 'measure' => 'V_AMOUNT', 'by' => 'TEAM')),
        $fig(array('agg' => 'max', 'measure' => 'V_DATE')), $fig(array('agg' => 'count')), $fig(array('agg' => 'count')))), $COLS);
    $ok('CP9', count($c['figures']) === 4 && $c['figures'][1] === array('measure' => 'V_AMOUNT', 'agg' => 'sum', 'by' => 'V_DATE', 'period' => 'fy', 'top' => 25)
        && $c['figures'][2]['period'] === '' && $c['figures'][2]['top'] === 0 && $c['figures'][2]['by'] === 'H_GROUP' && count($c['problems']) === 2
        && strpos(implode(' ', $c['problems']), 'GRANT') !== false && strpos(implode(' ', $c['problems']), 'TEAM') !== false, $c);
    $a = $call('check_plan', $plan('summary', array()), $COLS); $b = $call('check_plan', $plan('chart', array(), array(), '  '), $COLS); $d = $call('check_plan', $plan('view', array()), $COLS);
    $e = $call('check_plan', $plan('chart', array($step(array('action' => 'filter', 'condition' => 'V_STATUS = Open'))), array(), 'sum of V_AMOUNT by V_STATUS'), $COLS);
    $ok('CP10', count($a['problems']) === 1 && count($b['problems']) === 1 && count($d['problems']) === 1 && !$e['problems'] && $e['chart'] === 'sum of V_AMOUNT by V_STATUS' && count($e['steps']) === 1, array($a, $b, $d, $e));
    $many = array(); for ($i = 0; $i < 12; $i++) $many[] = $step(array('action' => 'clearSort'));
    $c = $call('check_plan', $plan('view', $many), $COLS);
    $ok('CP11', count($c['steps']) === 10 && count($c['problems']) === 1, array(count($c['steps']), $c['problems']));
    // (2026-12-22, r3deploy: the eval's G2) freeze steps in a row: only the last stays (each sets how many columns stay in place)
    $c = $call('check_plan', $plan('view', array($step(array('action' => 'freeze', 'column' => 'V_ID')), $step(array('action' => 'freeze', 'column' => 'V_NAME')),
        $step(array('action' => 'sort', 'column' => 'V_AMOUNT', 'direction' => 'desc')), $step(array('action' => 'freeze', 'column' => 'V_DATE')))), $COLS);
    $ok('CP12', !$c['problems'] && $c['steps'] === array(array('action' => 'freeze', 'column' => 'V_NAME'), array('action' => 'sort', 'column' => 'V_AMOUNT', 'direction' => 'desc'),
        array('action' => 'freeze', 'column' => 'V_DATE')), $c);

    // --- the figures the browser sent ---
    $f = $call('clean_facts', array(array('id' => 'f1', 'kind' => 'count', 'value' => 300, 'says' => 'rows in view'), array('id' => 'f2', 'kind' => 'money', 'value' => 1234.56789, 'says' => 'sum of V_AMOUNT'),
        array('id' => 'f2', 'kind' => 'money', 'value' => 1, 'says' => 'again'), array('id' => 'x3', 'value' => 1, 'says' => 'bad id'), array('id' => 'f4', 'kind' => 'money', 'value' => '99', 'says' => 'a string'),
        array('id' => 'f5', 'kind' => 'date', 'value' => '2025-03-05', 'says' => 'latest V_DATE'), array('id' => 'f6', 'kind' => 'date', 'value' => 'March', 'says' => 'bad date'),
        array('id' => 'f7', 'kind' => 'weird', 'value' => -2.0, 'says' => 'change', 'change' => 1), array('id' => 'f8', 'value' => 3, 'says' => ''), array('id' => 'f9', 'value' => true, 'says' => 'a flag')));
    $ok('FA1', count($f) === 4 && $f[1]['value'] === 1234.5679 && $f[2] === array('id' => 'f5', 'kind' => 'date', 'value' => '2025-03-05', 'says' => 'latest V_DATE')
        && $f[3] === array('id' => 'f7', 'kind' => 'number', 'value' => -2, 'says' => 'change', 'change' => true), $f);

    // --- the labels: names only where allowed ---
    $labs = array(array('id' => 'g1', 'of' => 'a value of H_GROUP', 'label' => 'North'), array('id' => 'g2', 'of' => 'a value of H_GROUP', 'label' => '(blank)'),
                  array('id' => 'p1', 'of' => 'V_DATE by fiscal year', 'label' => 'FY25'), array('id' => 'p2', 'of' => 'V_DATE by year and month', 'label' => 'Mar 2025'),
                  array('id' => 'p3', 'of' => 'V_DATE', 'label' => 'Dr. Smith'), array('id' => 'g1', 'label' => 'dup'), array('id' => 'h1', 'label' => 'x'));
    $off = $call('clean_labels', $labs, false); $on = $call('clean_labels', $labs, true);
    $ok('LA1', count($off) === 5 && $off[0]['label'] === '' && $off[1]['label'] === '(blank)' && $off[2]['label'] === 'FY25' && $off[3]['label'] === 'Mar 2025' && $off[4]['label'] === '', $off);
    $ok('LA2', $on[0]['label'] === 'North' && $on[4]['label'] === '', $on);
    $ok('LA3', $call('is_period_label', '2025 Q1') && $call('is_period_label', 'FY25 Q3') && $call('is_period_label', 'Mon') && $call('is_period_label', '07')
        && $call('is_period_label', '14:00') && !$call('is_period_label', 'FY2025') && !$call('is_period_label', 'North') && !$call('is_period_label', '123'), null);
    $wu = $call('write_user', array('question' => 'total by group?', 'title' => 'T', 'facts' => $f, 'labels' => $off));
    $ok('WU1', strpos($wu, '{f2} = 1234.5679 (money): sum of V_AMOUNT') !== false && strpos($wu, '{f7} = -2 (number, a change: say rose or fell): change') !== false
        && strpos($wu, '{g1}: a value of H_GROUP (its name is not sent)') !== false && strpos($wu, '{p1}: V_DATE by fiscal year, "FY25"') !== false && strpos($wu, 'North') === false, $wu);

    // --- the number check (the shared cases) ---
    $ids = array('f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'g1', 'g2', 'g3', 'p1', 'p2');
    foreach ($CASES as $cs) {
        $why = $call('guard', $cs['text'], $ids, isset($cs['columns']) ? $cs['columns'] : array('V_AMOUNT', 'H_GROUP'));
        $ok('GU-' . $cs['id'], $cs['ok'] ? ($why === '') : ($why !== '' && strpos($why, $cs['why']) !== false), $why);
    }
    $ok('GU-long', $call('guard', str_repeat('The total is {f2}. ', 120), $ids, array()) === 'the answer is too long', null);
    $ok('TI1', $call('tidy', " The {F3}  total is **{ g1 }** and {p 2}. ") === 'The {f3} total is {g1} and {p2}.', $call('tidy', " The {F3}  total is **{ g1 }** and {p 2}. "));

    // --- the request ---
    $b = $call('body', 'claude-haiku-5-5', 'SYS', 'USER', $ws, 'low', 2000, false);
    $ok('BO1', $b['model'] === 'claude-haiku-5-5' && $b['max_tokens'] === 2000 && $b['system'][0]['text'] === 'SYS' && $b['system'][0]['cache_control'] === array('type' => 'ephemeral')
        && $b['output_config'] === array('effort' => 'low', 'format' => array('type' => 'json_schema', 'schema' => $ws)) && $b['messages'][0] === array('role' => 'user', 'content' => 'USER')
        && !isset($b['temperature']) && !isset($b['thinking']) && !isset($b['fallbacks']), $b);
    $b2 = $call('body', 'claude-sonnet-5-5', 'SYS', 'USER', $ws, 'medium', 3000, true);
    $h = $call('headers', 'KEY', false); $h2 = $call('headers', 'KEY', true);
    $ok('BO2', ($b2['fallbacks'] ?? null) === 'default' && in_array('anthropic-beta: server-side-fallback-2026-07-01', $h2, true) && count($h2) === 4 && count($h) === 3, array($b2['fallbacks'] ?? null, $h2));
    $ok('BO3', $h === array('Content-Type: application/json', 'x-api-key: KEY', 'anthropic-version: 2023-06-01'), $h);

    // --- the reply ---
    $j = array('stop_reason' => 'end_turn', 'model' => 'claude-haiku-5-5', 'content' => array(array('type' => 'thinking', 'thinking' => ''), array('type' => 'text', 'text' => '{"answered":true,'), array('type' => 'text', 'text' => '"text":"x"}')));
    $r1 = $call('reply', $j); $r2 = $call('reply', array('stop_reason' => 'refusal', 'content' => array())); $r3 = $call('reply', array('stop_reason' => 'max_tokens', 'content' => array(array('type' => 'text', 'text' => '{"answered":true,"text":"x"}'))));
    $r4 = $call('reply', array('stop_reason' => 'end_turn', 'content' => array(array('type' => 'text', 'text' => 'Sure! {"a":1')))); $r5 = $call('reply', 'nope');
    $ok('RE1', $r1['ok'] && $r1['json'] === array('answered' => true, 'text' => 'x') && $r1['model'] === 'claude-haiku-5-5' && $r2['why'] === 'refusal' && $r3['why'] === 'stopped'
        && $r4['why'] === 'not JSON' && $r5['why'] === 'unreadable', array($r1, $r2, $r3, $r4, $r5));

    // --- the day's budgets ---
    $dd = $tmp . '\\day';
    $t = array($call('day_take', $dd, 'a', 2, 0, '2026-12-19'), $call('day_take', $dd, 'b', 2, 0, '2026-12-19'), $call('day_take', $dd, 'c', 2, 0, '2026-12-19'), $call('day_take', $dd, 'c', 2, 0, '2026-12-20'));
    $ok('DY1', $t[0]['ok'] && $t[1]['ok'] && !$t[2]['ok'] && $t[2]['why'] === 'day' && $t[3]['ok'], $t);
    $dp = $tmp . '\\person';
    $t = array($call('day_take', $dp, 'A', 0, 1, '2026-12-19'), $call('day_take', $dp, 'a', 0, 1, '2026-12-19'), $call('day_take', $dp, 'b', 0, 1, '2026-12-19'));
    $ok('DY2', $t[0]['ok'] && !$t[1]['ok'] && $t[1]['why'] === 'person' && $t[2]['ok'], $t);
    $ok('DY3', $call('day_take', $tmp . '\\never', 'a', 0, 0)['ok'] && !is_dir($tmp . '\\never'), null);
    foreach (array($dd, $dp) as $x) { @unlink($x . '\\day.json'); @rmdir($x); }
    @unlink($tmp . '\\good.php'); @unlink($tmp . '\\broken.php'); @rmdir($tmp);
    // --- (2026-12-22, r3deploy) the eval's round 3, on figures worded as js/penumbra_reader_ai.js words them (S-facts pins it) ---
    $fx = function ($id, $kind, $v, $says, $chg = false) { $o = array('id' => $id, 'kind' => $kind, 'value' => $v, 'says' => $says); if ($chg) $o['change'] = true; return $o; };
    // a breakdown as groups() sends it: a sum by H_GROUP, three of its six values listed one by one
    $GF = array($fx('f1', 'count', 300, 'the number of rows in view'), $fx('f2', 'count', 6, 'the number of different values of H_GROUP in the view'),
        $fx('f3', 'money', 1000, 'the total of V_AMOUNT over every row in view'),
        $fx('f4', 'money', 400, 'the total of V_AMOUNT for {g1}'), $fx('f5', 'count', 90, 'rows for {g1}'),
        $fx('f6', 'money', 300, 'the total of V_AMOUNT for {g2}'), $fx('f7', 'count', 80, 'rows for {g2}'),
        $fx('f8', 'money', 100, 'the total of V_AMOUNT for {g3}'), $fx('f9', 'count', 50, 'rows for {g3}'),
        $fx('f10', 'count', 3, 'the other values of H_GROUP, not listed one by one'), $fx('f11', 'money', 200, 'the total of V_AMOUNT for those other values together'),
        $fx('f12', 'count', 80, 'rows for those other values together'), $fx('f13', 'percent', 20, 'the share of the total of V_AMOUNT those other values hold together'));
    // changes as periods() sends them (one of no change comes without the change flag)
    $DF = array($fx('f1', 'count', 300, 'the number of rows in view'), $fx('f2', 'money', 500, 'the total of V_AMOUNT for {g1}'),
        $fx('f3', 'money', 120, 'the change in the total of V_AMOUNT from {p1} to {p3}: a rise', true),
        $fx('f4', 'count', -7, 'the change in the number of rows from {p1} to {p3}: a fall', true),
        $fx('f5', 'money', 0, 'the change in the average of V_AMOUNT from {p1} to {p3}: no change'));
    if (!$hasR3) { foreach (array('TR1', 'TR2', 'TR3', 'TR4', 'SP1', 'SP2', 'SP3', 'SP4', 'DR1', 'DR2') as $id) $ok($id, false, 'the lib has no round 3 yet'); }
    else {
        // how a figure over periods moved: a note on each period's line, and one line for the figure
        $TF = array($fx('f1', 'count', 300, 'the number of rows in view'), $fx('f2', 'count', 4, 'the number of periods (V_DATE by fiscal year) with rows'),
            $fx('f3', 'money', 10, 'the total of V_AMOUNT in {p1}'), $fx('f4', 'count', 3, 'rows in {p1}'), $fx('f5', 'money', 20, 'the total of V_AMOUNT in {p2}'), $fx('f6', 'count', 4, 'rows in {p2}'),
            $fx('f7', 'money', 15, 'the total of V_AMOUNT in {p3}'), $fx('f8', 'count', 2, 'rows in {p3}'), $fx('f9', 'money', 30, 'the total of V_AMOUNT in {p4}'), $fx('f10', 'count', 5, 'rows in {p4}'),
            $fx('f11', 'money', 20, 'the change in the total of V_AMOUNT from {p1} to {p4}: a rise', true), $fx('f12', 'percent', 200, 'that change as a share of the figure for {p1}: a rise', true),
            $fx('f13', 'money', 15, 'the change in the total of V_AMOUNT from {p3} to {p4}: a rise', true), $fx('f14', 'percent', 100, 'that change as a share of the figure for {p3}: a rise', true));
        $T = $call('trends', $TF);
        $ok('TR1', $T['notes'] === array('f5' => ', higher than in {p1}', 'f7' => ', lower than in {p2}', 'f9' => ', higher than in {p3}')
            && $T['lines'] === array('- the total of V_AMOUNT, each period against the one before: higher in {p2}, then lower in {p3}, then higher in {p4}; so it did not move the same way in every period; it moved most from {p3} to {p4}.'), $T);
        // one way all along, said so; two moves of one size, no largest; each periods line starts a figure of its own; no change still a time line
        $T = $call('trends', array($fx('f1', 'count', 3, 'the number of periods (V_DATE by fiscal year) with rows'),
            $fx('f2', 'money', 1, 'the total of V_AMOUNT in {p1}'), $fx('f3', 'money', 2, 'the total of V_AMOUNT in {p2}'), $fx('f4', 'money', 3, 'the total of V_AMOUNT in {p3}'),
            $fx('f5', 'money', 2, 'the change in the total of V_AMOUNT from {p1} to {p3}: a rise', true),
            $fx('f6', 'count', 3, 'the number of periods (V_DATE by year) with rows'),
            $fx('f7', 'count', 9, 'the number of rows in {p4}'), $fx('f8', 'count', 5, 'the number of rows in {p5}'), $fx('f9', 'count', 4, 'the number of rows in {p6}'),
            $fx('f10', 'count', -5, 'the change in the number of rows from {p4} to {p6}: a fall', true),
            $fx('f11', 'count', 3, 'the number of periods (V_DATE by year and quarter) with rows'),
            $fx('f12', 'money', 2, 'the total of V_AMOUNT in {p7}'), $fx('f13', 'money', 2, 'the total of V_AMOUNT in {p8}'), $fx('f14', 'money', 2, 'the total of V_AMOUNT in {p9}'),
            $fx('f15', 'money', 0, 'the change in the total of V_AMOUNT from {p7} to {p9}: no change')));
        $ok('TR2', $T['lines'] === array('- the total of V_AMOUNT, each period against the one before: higher in {p2} and {p3}; so it rose in every period.',
                '- the number of rows, each period against the one before: lower in {p5} and {p6}; so it fell in every period; it moved most from {p4} to {p5}.',
                '- the total of V_AMOUNT, each period against the one before: the same in {p8} and {p9}; so it stayed the same in every period.')
            && count($T['notes']) === 6 && $T['notes']['f13'] === ', the same as in {p7}', $T);
        // no line: a cycle (no change worked out over it), two periods, a period missing between two (their notes still hold),
        // and nothing for a date or for a figure before any periods line
        $T = $call('trends', array($fx('f1', 'money', 5, 'the total of V_AMOUNT in {p9}'),
            $fx('f2', 'count', 3, 'the number of periods (V_DATE by month of the year) with rows'),
            $fx('f3', 'money', 1, 'the total of V_AMOUNT in {p1}'), $fx('f4', 'money', 2, 'the total of V_AMOUNT in {p2}'), $fx('f5', 'money', 3, 'the total of V_AMOUNT in {p3}'),
            $fx('f6', 'count', 2, 'the number of periods (V_DATE by year) with rows'),
            $fx('f7', 'money', 1, 'the total of V_AMOUNT in {p4}'), $fx('f8', 'money', 2, 'the total of V_AMOUNT in {p5}'),
            $fx('f9', 'money', 1, 'the change in the total of V_AMOUNT from {p4} to {p5}: a rise', true),
            $fx('f10', 'count', 4, 'the number of periods (V_DATE by fiscal year) with rows'),
            $fx('f11', 'money', 1, 'the total of V_AMOUNT in {p6}'), $fx('f12', 'money', 2, 'the total of V_AMOUNT in {p7}'), $fx('f13', 'money', 4, 'the total of V_AMOUNT in {p9}'),
            $fx('f14', 'date', '2025-01-01', 'the latest V_DATE in {p6}'),
            $fx('f15', 'money', 3, 'the change in the total of V_AMOUNT from {p6} to {p9}: a rise', true)));
        $ok('TR3', $T['lines'] === array() && $T['notes'] === array('f12' => ', higher than in {p6}', 'f13' => ', higher than in {p7}'), $T);
        // the writer's message: each note after its line, the moves under a heading of their own, neither without a time line
        $wu = $call('write_user', array('question' => 'how did it move?', 'title' => 'T', 'facts' => $TF, 'labels' => array()));
        $wu0 = $call('write_user', array('question' => 'total by group?', 'title' => 'T', 'facts' => $GF, 'labels' => array()));
        $ok('TR4', strpos($wu, "{f5} = 20 (money): the total of V_AMOUNT in {p2}, higher than in {p1}\n") !== false
            && strpos($wu, "{f11} = 20 (money, a change: say rose or fell): the change in the total of V_AMOUNT from {p1} to {p4}: a rise\n") !== false
            && strpos($wu, "\n\nHow each figure over periods moved, from the figures above (say it in words, with the period placeholders):\n- the total of V_AMOUNT, each period against the one before: higher in {p2}, then lower in {p3}") !== false
            && strpos($wu0, 'How each figure') === false && strpos($wu0, 'than in {') === false, $wu);

        // the remainder: given only with every listed group named (a run of them names those between); the number of
        // different values never called the other ones; each breakdown its own
        $sp = function ($t, $facts) use ($call) { return $call('scope', $t, $facts); };
        $a = $sp('Of {f3}, {g1} holds {f4}, {g2} {f6} and {g3} {f8}; the other {f10} groups together hold {f11}.', $GF);
        $b = $sp('{g1} holds {f4} and {g2} {f6}; the rest together hold {f11}.', $GF);
        $c = $sp('{g1} through {g3} hold {f4}, {f6} and {f8}; the other values together hold {f13} of it.', $GF);
        $ok('SP1', $a === '' && strpos($b, 'leaves out some of the groups listed before them') !== false && $c === '', array($a, $b, $c));
        $a = $sp('Besides {g1}, the other {f2} groups hold the rest.', $GF); $b = $sp('The remaining {f2} groups trail {g1}.', $GF); $c = $sp('There are {f2} groups; {g1} holds the most, {f4}.', $GF);
        $ok('SP2', strpos($a, 'calls the number of different values the other ones') !== false && strpos($b, 'calls the number of different values the other ones') !== false && $c === '', array($a, $b, $c));
        $GF2 = array_merge($GF, array($fx('f14', 'count', 3, 'the number of different values of V_STATUS in the view'), $fx('f15', 'money', 700, 'the total of V_AMOUNT for {g4}'),
            $fx('f16', 'count', 200, 'rows for {g4}'), $fx('f17', 'count', 2, 'the other values of V_STATUS, not listed one by one'), $fx('f18', 'money', 300, 'the total of V_AMOUNT for those other values together')));
        $a = $sp('{g4} holds {f15} and the other statuses together {f18}.', $GF2); $b = $sp('{g4} holds {f15}; the other groups together hold {f11}.', $GF2);
        $ok('SP3', $a === '' && strpos($b, 'leaves out some of the groups') !== false, array($a, $b));
        // a count of different values broken down by a group: its own figures are group figures like any other (r3deploy's fix:
        // round 3 read them as the count of groups, so the right paragraph below was dropped and the wrong one passed)
        $XF = array($fx('f1', 'count', 300, 'the number of rows in view'), $fx('f2', 'count', 15, 'the number of different values of DEPT in the view'),
            $fx('f3', 'count', 80, 'the number of different values of SPONSOR over every row in view'),
            $fx('f4', 'count', 30, 'the number of different values of SPONSOR for {g1}'), $fx('f5', 'count', 120, 'rows for {g1}'),
            $fx('f6', 'count', 20, 'the number of different values of SPONSOR for {g2}'), $fx('f7', 'count', 90, 'rows for {g2}'),
            $fx('f8', 'count', 13, 'the other values of DEPT, not listed one by one'), $fx('f9', 'count', 41, 'the number of different values of SPONSOR for those other values together'),
            $fx('f10', 'count', 90, 'rows for those other values together'));
        $a = $sp('{g1} works with {f4} sponsors and {g2} with {f6}; the remaining {f8} departments share the remaining {f9} sponsors.', $XF);
        $b = $sp('{g2} works with {f6} sponsors; the other departments together work with {f9}.', $XF);
        $c = $sp('Besides {g1}, the other {f2} departments work with {f3} sponsors in all.', $XF);
        $ok('SP4', $a === '' && strpos($b, 'leaves out some of the groups') !== false && strpos($c, 'calls the number of different values the other ones') !== false, array($a, $b, $c));

        // the direction twin: the last rise or fall word before a change, in its own sentence, agrees with its sign
        $dr = function ($t) use ($call, $DF) { return $call('direction', $t, $DF); };
        $r = array($dr('It rose by {f3}.'), $dr('It fell by {f3}.'), $dr('Rows rose by {f4}.'), $dr('Rows dropped by {f4}; the total climbed by {f3}.'),
                   $dr('The total fell to {f2}.'), $dr('It rose. {f4} was the change in rows.'), $dr('It rose by {f5}.'));
        $ok('DR1', $r === array('', 'a rise was written as a fall', 'a fall was written as a rise', '', '', '', ''), $r);
        $r = array($dr('It fell at first, then ROSE by {f3} over the years.'), $dr('Rows were down {f4}.'), $dr('Rows were up {f4}.'), $dr('It rose by {f3}, but rows fell by {f4}.'));
        $ok('DR2', $r === array('', '', 'a fall was written as a rise', ''), $r);
    }
    // --- (2026-12-20, libmove) the two phases, moved here from ai_reader.php: a fake model answers from a list ---
    $FLOWIDS = array('FL1', 'FL2', 'FL3', 'FL4', 'FL5', 'FL6', 'FL7', 'FL8', 'FL10', 'FW1', 'FW2', 'FW3', 'FW4', 'FW5', 'FW6', 'FW7');
    if (!$hasFlow) { foreach ($FLOWIDS as $id) $ok($id, false, 'the lib has no pnb_rai_flow yet'); }
    else {
        $fake = function ($answers) {   // the model: its answers in order, every call kept
            return new class($answers) {
                public $answers; public $calls = array();
                public function __construct($a) { $this->answers = $a; }
                public function __invoke($fallback, $system, $user, $schema, $maxTokens) {
                    $this->calls[] = array('fallback' => $fallback, 'system' => $system, 'user' => $user, 'schema' => $schema, 'max' => $maxTokens);
                    return $this->answers ? array_shift($this->answers) : array('ok' => false, 'http' => 502, 'why' => 'net', 'message' => 'no answer left');
                }
            };
        };
        $ans = function ($json, $model) { return array('ok' => true, 'json' => $json, 'model' => $model); };
        $no = function ($why, $http = 502, $msg = 'x') { return array('ok' => false, 'http' => $http, 'why' => $why, 'message' => $msg); };
        $go = function ($phase, $in, $names, $s) use ($call) { return $call('flow', $phase, $in, $names, $s, microtime(true)); };
        $HK = 'claude-haiku-5-5'; $SN = 'claude-sonnet-5-5';
        $IN = array('question' => ' total by group ', 'title' => 'Lazy rows fixture', 'rows' => 300, 'filtered' => true,
            'columns' => array(array('name' => 'V_NAME', 'kind' => 'text', 'distinct' => 140), array('name' => 'V_AMOUNT', 'kind' => 'money', 'distinct' => 300),
                               array('name' => 'H_GROUP', 'kind' => 'text', 'distinct' => 6, 'hidden' => 1)),
            'view' => array('view' => 'table', 'filter' => 'V_NAME = Alpha'), 'unavailable' => array('freeze' => 'Freeze needs the table.'));
        $fcols = $call('clean_columns', $IN['columns']);
        $day = $hasVF ? $call('today') : 'no pnb_rai_today';
        $base = function ($names) use ($call, $IN, $fcols, $day) {
            return $call('plan_user', array('question' => 'total by group', 'title' => 'Lazy rows fixture', 'today' => $day, 'rows' => 300, 'filtered' => true, 'columns' => $fcols,
                'view' => $call('clean_view', $IN['view'], $names), 'unavailable' => $call('clean_unavailable', $IN['unavailable'])));
        };
        $good = $plan('view', array($step(array('action' => 'sort', 'column' => 'v_amount', 'direction' => 'desc'))));
        $bad = $plan('view', array($step(array('action' => 'hide', 'column' => 'SPONSOR'))));

        $s = $fake(array($ans($good, $HK)));
        list($h, $o) = $go('plan', $IN, false, $s);
        $ok('FL1', $h === 200 && array_keys($o) === array('status', 'answer', 'steps', 'figures', 'chart', 'note', 'problems', 'fallback', 'model', 'names', 'ms')
            && $o['status'] === 'ok' && $o['steps'] === array(array('action' => 'sort', 'column' => 'V_AMOUNT', 'direction' => 'desc')) && !$o['problems']
            && $o['fallback'] === false && $o['model'] === $HK && $o['names'] === false && is_int($o['ms']) && count($s->calls) === 1
            && $s->calls[0] === array('fallback' => false, 'system' => $call('plan_system'), 'user' => $base(false), 'schema' => $call('plan_schema'), 'max' => 3000), array($h, $o, count($s->calls)));
        // (2026-12-22, viewfix) the day it is asked, and the years the page sent
        $s = $fake(array($ans($good, $HK)));
        $IY = $IN; $IY['columns'][] = array('name' => 'V_DATE', 'kind' => 'date', 'distinct' => 260, 'years' => array(2024, 2026));
        $go('plan', $IY, false, $s);
        $sent = $s->calls ? $s->calls[0]['user'] : '';
        $ny = new DateTime('now', new DateTimeZone('America/New_York'));
        $ok('FL10', strpos($sent, "\nToday is " . $ny->format('l, F j, Y') . ', in fiscal year ') !== false && strpos($sent, "\nV_DATE | date | 260 | years 2024 to 2026\n") !== false, $sent);
        // an answer that cannot be used: the fallback model, asked the same
        $s = $fake(array($no('refusal', 502, 'The AI declined this question.'), $ans($good, $SN)));
        list($h, $o) = $go('plan', $IN, false, $s);
        $ok('FL2', $h === 200 && $o['fallback'] === true && $o['model'] === $SN && !$o['problems'] && count($s->calls) === 2 && $s->calls[0]['fallback'] === false
            && $s->calls[1]['fallback'] === true && $s->calls[1]['user'] === $base(false) && $s->calls[1]['max'] === 3000, array($h, $o, count($s->calls)));
        // a plan the check refuses: once more of the fallback model, told why
        $why = implode('; ', $call('check_plan', $bad, $fcols)['problems']);
        $s = $fake(array($ans($bad, $HK), $ans($good, $SN)));
        list($h, $o) = $go('plan', $IN, false, $s);
        $ok('FL3', $h === 200 && !$o['problems'] && $o['steps'][0]['column'] === 'V_AMOUNT' && $o['fallback'] === true && $o['model'] === $SN && count($s->calls) === 2
            && $s->calls[1]['fallback'] === true && $s->calls[1]['user'] === $call('retry_user', $base(false), $bad, $why) && strpos($why, 'SPONSOR') !== false, array($h, $o, $why));
        // that retry did not come back: the first plan, problems and all (a failed answer's plan is never read)
        $s = $fake(array($ans($bad, $HK), $no('http') + array('json' => $good, 'model' => $SN)));
        list($h, $o) = $go('plan', $IN, false, $s);
        $ok('FL4', $h === 200 && count($o['problems']) === 1 && $o['model'] === $HK && $o['fallback'] === true && count($s->calls) === 2, array($h, $o));
        // the browser's own check refused a plan (retry): the fallback model at once, and no second retry
        $s = $fake(array($ans($bad, $SN)));
        list($h, $o) = $go('plan', $IN + array('retry' => array('plan' => array('answer' => 'view'), 'error' => 'Hide is not available now.')), false, $s);
        $ok('FL5', $h === 200 && count($s->calls) === 1 && $s->calls[0]['fallback'] === true && count($o['problems']) === 1 && $o['fallback'] === true && $o['model'] === $SN
            && $s->calls[0]['user'] === $call('retry_user', $base(false), array('answer' => 'view'), 'Hide is not available now.'), array($h, $o, count($s->calls)));
        // a call that is not worth asking again (the budget): its status and words, nothing more
        $s = $fake(array($no('budget', 429, 'Ask about this report has used its budget for today. Try again tomorrow.')));
        list($h, $o) = $go('plan', $IN, false, $s);
        $ok('FL6', $h === 429 && $o === array('status' => 'error', 'message' => 'Ask about this report has used its budget for today. Try again tomorrow.') && count($s->calls) === 1, array($h, $o));
        $s = $fake(array());
        list($h1, $o1) = $go('plan', array('question' => "  \t ") + $IN, false, $s);
        list($h2, $o2) = $go('plan', array('columns' => array()) + $IN, false, $s);
        list($h3, $o3) = $go('write', array('question' => '') + $IN, false, $s);
        $ok('FL7', $h1 === 400 && $o1 === array('status' => 'error', 'message' => 'Type a question first.') && $h2 === 400 && $h3 === 400
            && $o2 === array('status' => 'error', 'message' => 'The report has no columns to ask about yet.') && $o3['message'] === 'Type a question first.' && !$s->calls, array($o1, $o2, $o3));
        // names on: the filter's text goes, and the reply says so
        $s = $fake(array($ans($good, $HK)));
        list($h, $o) = $go('plan', $IN, true, $s);
        $ok('FL8', $h === 200 && $o['names'] === true && $s->calls[0]['user'] === $base(true) && strpos($base(true), 'V_NAME = Alpha') !== false && strpos($base(false), 'Alpha') === false,
            array($o['names'], substr($s->calls[0]['user'], -300)));

        $WIN = array('question' => 'total by group?', 'title' => 'T',
            'facts' => array(array('id' => 'f1', 'kind' => 'count', 'value' => 300, 'says' => 'rows in view'), array('id' => 'f2', 'kind' => 'money', 'value' => 1234.5, 'says' => 'sum of V_AMOUNT')),
            'labels' => array(array('id' => 'g1', 'of' => 'a value of H_GROUP', 'label' => 'North')), 'columns' => array('V_AMOUNT', 'H_GROUP', 'FY2025 TOTAL'));
        $wuser = function ($names) use ($call, $WIN) {
            return $call('write_user', array('question' => 'total by group?', 'title' => 'T', 'facts' => $call('clean_facts', $WIN['facts']), 'labels' => $call('clean_labels', $WIN['labels'], $names)));
        };
        $note = function ($w) { return "\n\nAn earlier answer could not be shown: " . $w . '. Write it again with every number and every name as its placeholder.'; };
        $wids = array('f1', 'f2', 'g1');
        $s = $fake(array($ans(array('answered' => true, 'text' => ' The total is **{f2}** across {F1} rows. '), $HK)));
        list($h, $o) = $go('write', $WIN, false, $s);
        $ok('FW1', $h === 200 && array_keys($o) === array('status', 'answered', 'text', 'fallback', 'model', 'ms') && $o['answered'] === true
            && $o['text'] === 'The total is {f2} across {f1} rows.' && $o['fallback'] === false && $o['model'] === $HK && is_int($o['ms']) && count($s->calls) === 1
            && $s->calls[0] === array('fallback' => false, 'system' => $call('write_system'), 'user' => $wuser(false), 'schema' => $call('write_schema'), 'max' => 2000), array($h, $o, count($s->calls)));
        // a paragraph the number check drops: once more of the fallback model, told why
        $w1 = $call('guard', 'The total is $1,234.', $wids, $WIN['columns']);
        $s = $fake(array($ans(array('answered' => true, 'text' => 'The total is $1,234.'), $HK), $ans(array('answered' => true, 'text' => 'The total is {f2}.'), $SN)));
        list($h, $o) = $go('write', $WIN, false, $s);
        $ok('FW2', $h === 200 && $w1 !== '' && $o['answered'] === true && $o['text'] === 'The total is {f2}.' && $o['fallback'] === true && $o['model'] === $SN
            && count($s->calls) === 2 && $s->calls[1]['fallback'] === true && $s->calls[1]['user'] === $wuser(false) . $note($w1), array($h, $o, $w1));
        $w2 = $call('guard', 'It is {f9}.', $wids, $WIN['columns']);
        $s = $fake(array($ans(array('answered' => true, 'text' => 'It is 5.'), $HK), $ans(array('answered' => true, 'text' => 'It is {f9}.'), $SN)));
        list($h, $o) = $go('write', $WIN, false, $s);
        $ok('FW3', $h === 200 && array_keys($o) === array('status', 'answered', 'text', 'dropped', 'fallback', 'model', 'ms') && $o['answered'] === false && $o['text'] === null
            && $o['dropped'] === $w2 && $w2 !== '' && $o['fallback'] === true && $o['model'] === $SN && count($s->calls) === 2, array($h, $o));
        // the first answer could not be used: the fallback model, asked the same; its paragraph is not asked for again
        $s = $fake(array($no('stopped'), $ans(array('answered' => true, 'text' => 'Most of it went to two groups.'), $SN)));
        list($h, $o) = $go('write', $WIN, false, $s);
        $ok('FW4', $h === 200 && $o['answered'] === false && $o['dropped'] !== '' && $o['fallback'] === true && count($s->calls) === 2
            && $s->calls[1]['user'] === $wuser(false) && $s->calls[1]['fallback'] === true, array($h, $o));
        $s = $fake(array());
        list($h1, $o1) = $go('write', array('facts' => array()) + $WIN, false, $s);
        $s2 = $fake(array($no('net', 502, 'The AI service could not be reached.')));
        list($h2, $o2) = $go('write', $WIN, false, $s2);
        $ok('FW5', $h1 === 400 && $o1 === array('status' => 'error', 'message' => 'There are no figures to write from.') && !$s->calls
            && $h2 === 502 && $o2 === array('status' => 'error', 'message' => 'The AI service could not be reached.') && count($s2->calls) === 1, array($o1, $o2));
        // names: a group's name goes only where the pilot allows it
        $s = $fake(array($ans(array('answered' => true, 'text' => 'Most is {g1}.'), $HK))); $go('write', $WIN, false, $s);
        $s2 = $fake(array($ans(array('answered' => true, 'text' => 'Most is {g1}.'), $HK))); $go('write', $WIN, true, $s2);
        $ok('FW6', $s->calls[0]['user'] === $wuser(false) && strpos($s->calls[0]['user'], 'North') === false && $s2->calls[0]['user'] === $wuser(true)
            && strpos($s2->calls[0]['user'], 'North') !== false, null);
        // the report's column names reach the number check (a name may hold a digit)
        $s = $fake(array($ans(array('answered' => true, 'text' => 'In FY2025 TOTAL the most is {g1}.'), $HK)));
        list($h, $o) = $go('write', $WIN, false, $s);
        $ok('FW7', $h === 200 && $o['answered'] === true && $o['text'] === 'In FY2025 TOTAL the most is {g1}.' && count($s->calls) === 1
            && $call('guard', 'In FY2025 TOTAL the most is {g1}.', $wids, array()) !== '', $o);
        // (2026-12-22, r3deploy) the remainder check and the direction check, after the number check: a slip in the first
        // paragraph gets the fallback model, told why; a slip in its paragraph too drops the summary
        if (!$hasR3) { $ok('FW8', false, 'the lib has no round 3 yet'); $ok('FW9', false, 'the lib has no round 3 yet'); }
        else {
            $glabs = array(array('id' => 'g1', 'of' => 'a value of H_GROUP', 'label' => 'North'), array('id' => 'g2', 'of' => 'a value of H_GROUP', 'label' => 'South'),
                           array('id' => 'g3', 'of' => 'a value of H_GROUP', 'label' => 'East'));
            $GIN = array('question' => 'how is it split?', 'title' => 'T', 'facts' => $GF, 'labels' => $glabs, 'columns' => array('V_AMOUNT', 'H_GROUP'));
            $guser = $call('write_user', array('question' => 'how is it split?', 'title' => 'T', 'facts' => $call('clean_facts', $GF), 'labels' => $call('clean_labels', $glabs, false)));
            $slip = '{g1} holds {f4} and {g2} {f6}; the rest together hold {f11}.'; $fixed = '{g1} holds {f4}, {g2} {f6} and {g3} {f8}; the rest together hold {f11}.';
            $w8 = $call('scope', $slip, $call('clean_facts', $GF));
            $s = $fake(array($ans(array('answered' => true, 'text' => $slip), $HK), $ans(array('answered' => true, 'text' => $fixed), $SN)));
            list($h, $o) = $go('write', $GIN, false, $s);
            $s2 = $fake(array($ans(array('answered' => true, 'text' => $slip), $HK), $ans(array('answered' => true, 'text' => $slip), $SN)));
            list($h2, $o2) = $go('write', $GIN, false, $s2);
            $ok('FW8', $h === 200 && $w8 !== '' && $o['answered'] === true && $o['text'] === $fixed && $o['fallback'] === true && $o['model'] === $SN && count($s->calls) === 2
                && $s->calls[1]['fallback'] === true && $s->calls[1]['user'] === $guser . $note($w8)
                && $h2 === 200 && $o2['answered'] === false && $o2['dropped'] === $w8 && count($s2->calls) === 2, array($h, $o, $o2, $w8));
            $PIN = array('question' => 'did it grow?', 'title' => 'T', 'facts' => $DF, 'columns' => array('V_AMOUNT', 'V_DATE'),
                         'labels' => array(array('id' => 'p1', 'of' => 'V_DATE by year', 'label' => '2023'), array('id' => 'p3', 'of' => 'V_DATE by year', 'label' => '2025')));
            $s = $fake(array($ans(array('answered' => true, 'text' => 'It fell by {f3}.'), $HK), $ans(array('answered' => true, 'text' => 'It rose by {f3}.'), $SN)));
            list($h, $o) = $go('write', $PIN, false, $s);
            $s2 = $fake(array($ans(array('answered' => true, 'text' => 'It fell by {f3}.'), $HK), $ans(array('answered' => true, 'text' => 'It dropped by {f3}.'), $SN)));
            list($h2, $o2) = $go('write', $PIN, false, $s2);
            $ok('FW9', $h === 200 && $o['answered'] === true && $o['text'] === 'It rose by {f3}.' && $o['model'] === $SN && count($s->calls) === 2
                && strpos($s->calls[1]['user'], 'An earlier answer could not be shown: a rise was written as a fall.') !== false
                && $h2 === 200 && $o2['answered'] === false && $o2['dropped'] === 'a rise was written as a fall' && count($s2->calls) === 2, array($o, $o2));
        }
    }
    return array('pass' => $pass, 'fail' => $fail, 'red' => $red);
}

// --- the static checks: the files beside the lib ---
function statics($LIB, $ENDPOINT, $PILOT, $JS) {
    $out = array();
    $lib = (string)@file_get_contents($LIB); $ep = (string)@file_get_contents($ENDPOINT); $pf = (string)@file_get_contents($PILOT); $js = (string)@file_get_contents($JS);
    // the twins: the number words the same in both files
    preg_match("/function pnb_rai_numwords\(\) \{\s*return array\((.*?)\);/s", $lib, $a);
    preg_match('/var NUMWORDS = \[(.*?)\];/s', $js, $b);
    $wa = isset($a[1]) ? preg_split("/['\"],\s*['\"]/", trim(preg_replace('/\s+/', ' ', $a[1]), " '\"")) : array();
    $wb = isset($b[1]) ? preg_split("/['\"],\s*['\"]/", trim(preg_replace('/\s+/', ' ', $b[1]), " '\"")) : array();
    $out['S-twin'] = array(count($wa) > 60 && $wa === $wb, count($wa) . ' / ' . count($wb) . ' words');
    // the gates, in order
    $at = array();
    $code = (string)substr($ep, (int)strpos($ep, "require_once 'db_connection.php';"));
    foreach (array('if (empty($currentUserKey))', "'/ai_reader.off'", "\$_SERVER['REQUEST_METHOD']", ') penumbraCsrfGuard();', '$pilot = pnb_rai_pilot(', 'userCanAccessReport($raiConn', 'penumbraAiRateCheck($currentUserKey') as $g) $at[] = strpos($code, $g);
    $sorted = $at; sort($sorted);
    $out['S-gates'] = array(!in_array(false, $at, true) && $at === $sorted, json_encode($at));
    // Claude only; nothing but the API key from the config
    $out['S-claude'] = array($ep !== '' && !preg_match('/gemini|google|openai/i', $ep . $lib) && substr_count($ep, '$anthropic_api_key') === 3, 'key uses ' . substr_count($ep, '$anthropic_api_key'));
    // the pilot as the user decided it (2026-12-19, pilot): on for awdspon, for bplimon only, names off; fycompawd added
    // (2026-12-22, pilot2, the user's "Just switch it on"). Another report,
    // more people or names on is the user's call: change this line with it, never to make a run go green.
    $p = ($pf !== '') ? @eval('?>' . $pf) : null;
    $out['S-pilot'] = array(is_array($p) && $p['reports'] === array('awdspon', 'fycompawd') && $p['people'] === array('bplimon') && $p['names'] === array(), json_encode($p));
    // no em- or en-dash in what readers see or the model reads
    $d = 0; foreach (array($lib, $ep, $pf, $js) as $s) $d += substr_count($s, "\u{2014}") + substr_count($s, "\u{2013}");
    $out['S-emdash'] = array($lib !== '' && $js !== '' && $d === 0, 'dashes ' . $d);
    // (2026-12-20, libmove) the endpoint answers through the lib's two phases (the eval runs the same lines), not its own
    $out['S-flow'] = array(substr_count($ep, "list(\$http, \$body) = pnb_rai_flow(\$phase, \$input, \$pilot['names'], \$send, \$t0);") === 1
        && strpos($ep, 'pnb_rai_check_plan(') === false && strpos($ep, 'pnb_rai_guard(') === false && strpos($ep, 'function pnb_rai_retryable') === false
        && strpos($lib, 'function pnb_rai_flow(') !== false, 'flow calls ' . substr_count($ep, 'pnb_rai_flow('));
    // (2026-12-22, r3deploy) the direction twins: the rise and fall words, and the marks that end a sentence, the same in both files
    $part = function ($src, $head, $end) { $i = strpos($src, $head); if ($i === false) return ''; $j = strpos($src, $end, $i); return ($j === false) ? '' : substr($src, $i, $j - $i); };
    $pw = $part($lib, 'function pnb_rai_dir_words() {', "\n}\n"); $pf2 = $part($lib, 'function pnb_rai_direction(', "\n}\n"); $jf = $part($js, 'function direction(text, F) {', "\n    }\n");
    $words = function ($s) { return preg_match_all("/'([a-z]+)'/", $s, $x) ? $x[1] : array(); };
    $pu = preg_match("/'up' => array\((.*?)\),\s*'down' => array\((.*?)\)\);/s", $pw, $x) ? array($words($x[1]), $words($x[2])) : array(array(), array());
    $jd = preg_match('/var DIR_RE = \/\\\\b\(([a-z|]+)\)\\\\b\/gi;/', $js, $x) ? explode('|', $x[1]) : array();
    $ju = preg_match('/var UP_RE = \/\^\(([a-z|]+)\)\$\/i;/', $js, $x) ? explode('|', $x[1]) : array();
    $ps = (preg_match('/foreach \(array\(([^)]*)\) as /', $pf2, $x) && preg_match_all("/'(.)'/", $x[1], $y)) ? $y[1] : array();
    $jsx = preg_match_all("/before\.lastIndexOf\('(.)'\)/", $jf, $y) ? $y[1] : array();
    $out['S-dirtwin'] = array(count($pu[0]) > 15 && count($pu[1]) > 15 && $pu[0] === $ju && array_merge($pu[0], $pu[1]) === $jd && count($ps) === 4 && $ps === $jsx,
        count($pu[0]) . ' up + ' . count($pu[1]) . ' down / ' . count($ju) . ' of ' . count($jd) . ' words, ends ' . implode('', $ps) . ' / ' . implode('', $jsx));
    // (2026-12-22, r3deploy) the figure lines the lib reads back (pnb_rai_trends, pnb_rai_scope), as the page words them
    $miss = array();
    foreach (array("'the number of periods (' + said + ') with rows'", "what + ' in {' + pid + '}'", "'the change in ' + what + ' from {' + a.id + '} to {' + z.id + '}'",
                   "'the number of different values of ' + b.name + ' in the view'", "'the other values of ' + b.name + ', not listed one by one'",
                   "what + ' for those other values together'", "' those other values hold together'", "'rows for those other values together'",
                   "what + ' for ' + ph", "var id = (k === 'g') ? 'g' + (++ng) : 'p' + (++np);") as $n) { if (strpos($js, $n) === false) $miss[] = 'js: ' . $n; }
    foreach (array("strpos(\$says, 'the number of periods (') === 0", '/^(.+) in \{p(\d{1,3})\}$/', '/^the change in (.+) from \{p\d{1,3}\} to \{p\d{1,3}\}/',
                   '/^the number of different values of .+ in the view$/', "strpos(\$says, 'the other values of ') === 0", "strpos(\$says, 'those other values') !== false") as $n) {
        if (strpos($lib, $n) === false) $miss[] = 'lib: ' . $n;
    }
    $out['S-facts'] = array(!$miss && $lib !== '' && $js !== '', $miss ? implode(' | ', $miss) : 'every line in both');
    return $out;
}

// (2026-12-22, r3deploy) a static mutant: its one edit made on a copy of the file, and the static checks run with that copy
function smutant($which, $from, $to, $LIB, $ENDPOINT, $PILOT, $JS) {
    $files = array('lib' => $LIB, 'ep' => $ENDPOINT, 'pilot' => $PILOT, 'js' => $JS);
    $src = (string)@file_get_contents($files[$which]);
    if (substr_count($src, $from) !== 1) { echo "  FAIL static mutant: anchor found " . substr_count($src, $from) . " times in $which\n"; return array('ANCHOR'); }
    $tmp = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_rai_sm_' . getmypid() . '.txt';
    file_put_contents($tmp, str_replace($from, $to, $src));
    $files[$which] = $tmp;
    $st = statics($files['lib'], $files['ep'], $files['pilot'], $files['js']);
    @unlink($tmp);
    $red = array();
    foreach ($st as $k => $v) { if (!$v[0]) $red[] = $k; }
    return $red;
}

$results = array();
if ($ALL || $MUTANT !== '') {
    $okc = 0; $bad = 0;
    foreach (($MUTANT !== '' ? array($MUTANT) : array_merge(array_keys($MUTANTS), array_keys($SMUTANTS))) as $m) {
        if (isset($SMUTANTS[$m])) {   // (2026-12-22, r3deploy) a static mutant
            list($which, $from, $to, $must) = $SMUTANTS[$m];
            $r = array('red' => smutant($which, $from, $to, $LIB, $ENDPOINT, $PILOT, $JS));
        } elseif (isset($MUTANTS[$m])) {
            $r = run($LIB, $m, $MUTANTS, $NAMES, $CASES, true);
            $must = $MUTANTS[$m][2];
        } else { echo "unknown mutant $m\n"; exit(2); }
        $good = !array_diff($must, $r['red']) && !in_array('ANCHOR', $r['red'], true);
        $good ? $okc++ : $bad++;
        printf("  %s  mutant %-13s turns %s red   [red: %s]\n", $good ? 'PASS' : 'FAIL', $m, implode(' ', $must), implode(' ', $r['red']));
    }
    echo "SUMMARY mutants ok=$okc bad=$bad\n";
    echo ($bad === 0) ? "RESULT: GREEN\n" : "RESULT: RED\n";
    exit($bad === 0 ? 0 : 1);
}
echo "under test: $DIR\n";
$r = run($LIB, '', $MUTANTS, $NAMES, $CASES, false);
$st = statics($LIB, $ENDPOINT, $PILOT, $JS);
foreach ($st as $k => $v) { if ($v[0]) $r['pass']++; else { $r['fail']++; $r['red'][] = $k; echo "  FAIL $k  ({$v[1]})\n"; } }
printf("PASS %d   FAIL %d%s\n", $r['pass'], $r['fail'], $r['red'] ? '   red: ' . implode(' ', $r['red']) : '');
if ($CONTROL) {
    $stays = array_values(array_diff($LIVE_RED, $r['red'])); $other = array_values(array_diff($r['red'], $LIVE_RED));
    echo 'CONTROL: red on live as expected: ' . (implode(' ', array_intersect($LIVE_RED, $r['red'])) ?: 'none') . "\n";
    echo 'CONTROL: expected red but green on live: ' . ($stays ? implode(' ', $stays) : 'none') . '   other reds on live: ' . ($other ? implode(' ', $other) : 'none') . "\n";
    echo (!$stays && !$other) ? "RESULT: GREEN\n" : "RESULT: RED\n";
}
else echo ($r['fail'] === 0 && $r['pass'] > 0) ? "RESULT: GREEN\n" : "RESULT: RED\n";
exit(0);
