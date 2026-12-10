<?php
/**
 * test_promptparity.php <app dir> <corpus.txt> [--control]
 *
 * The two PHP prompt engines, as shipped, against the shared corpus:
 *   - process_scheduler_prompts() is lifted out of schedule_runner.php BY NAME
 *     (never require that file: it opens Oracle and sends mail);
 *   - index.php's ?json=1 prompt passes are top-level code, so they are CUT OUT
 *     by their first and last comment lines and compiled into a function. One
 *     textual change: `exit;` becomes a throw, so a refusal can be reported
 *     instead of ending the run;
 *   - the shared helpers are lifted out of shared_logic.php by name (never
 *     require it either: it opens the database on include).
 * Nothing here is a pasted copy of the code under test.
 *
 * <app dir> must hold shared_logic.php, schedule_runner.php, index.php and
 * penumbra_search.php - run.ps1 assembles it (stage files, live for the rest).
 */
date_default_timezone_set('America/New_York');   // php -n drops date.timezone
ob_start();                                      // a CLI header() after output warns INTO captured text

$APP     = rtrim($argv[1], '/' . chr(92));
$CORPUS  = $argv[2];
$CONTROL = in_array('--control', $argv, true);

$pass = 0; $fail = 0; $lines = array();
function check($label, $got, $want) {
    global $pass, $fail, $lines;
    if ($got === $want) { $pass++; $lines[] = '  ok   ' . $label; return; }
    $fail++;
    $lines[] = '  FAIL ' . $label;
    $lines[] = '     got : ' . var_export($got, true);
    $lines[] = '     want: ' . var_export($want, true);
}
function section($t) { global $lines; $lines[] = ''; $lines[] = '--- ' . $t; }
function finish() {
    global $pass, $fail, $lines;
    while (ob_get_level() > 0) { ob_end_clean(); }
    echo implode("\n", $lines), "\n\nPASS: $pass   FAIL: $fail\n";
    exit($fail === 0 ? 0 : 1);
}

function lift($file, array $names) {
    $code = file_get_contents($file);
    if ($code === false) { fwrite(STDERR, "cannot read $file\n"); exit(2); }
    $want = array_flip($names);
    $tokens = token_get_all($code);
    $n = count($tokens); $out = ''; $found = array(); $depth = 0;
    for ($i = 0; $i < $n; $i++) {
        $t = $tokens[$i];
        if ($depth === 0 && is_array($t) && $t[0] === T_FUNCTION) {
            $k = $i + 1;
            while ($k < $n && is_array($tokens[$k]) && in_array($tokens[$k][0], array(T_WHITESPACE, T_COMMENT, T_DOC_COMMENT), true)) { $k++; }
            if ($k < $n && is_array($tokens[$k]) && $tokens[$k][0] === T_STRING) {
                $fname = $tokens[$k][1]; $buf = ''; $d = 0; $opened = false;
                for ($j = $i; $j < $n; $j++) {
                    $tt = $tokens[$j]; $txt = is_array($tt) ? $tt[1] : $tt; $buf .= $txt;
                    if (is_array($tt) && ($tt[0] === T_CURLY_OPEN || $tt[0] === T_DOLLAR_OPEN_CURLY_BRACES)) { $d++; }
                    elseif ($txt === '{') { $d++; $opened = true; }
                    elseif ($txt === '}') { $d--; if ($opened && $d === 0) { break; } }
                }
                if (isset($want[$fname])) { $out .= "if (!function_exists('$fname')) {\n$buf\n}\n"; $found[$fname] = true; }
                $i = $j; continue;
            }
        }
        if (is_array($t)) { if ($t[0] === T_CURLY_OPEN || $t[0] === T_DOLLAR_OPEN_CURLY_BRACES) { $depth++; } }
        elseif ($t === '{') { $depth++; } elseif ($t === '}') { $depth--; }
    }
    foreach ($names as $nm) { if (!isset($found[$nm])) { fwrite(STDERR, "lift: function $nm not found in $file\n"); exit(2); } }
    return $out;
}

// ---- stubs for what the lifted code calls but this test has no business running
function log_scheduler($m) {}
function penumbraPromptDateRange($t, $c, $cond = '') { return null; }   // the MIN/MAX lookup: a database call
class EngineExit extends Exception {}

// ---- the code under test
$F_SHARED = $APP . '/shared_logic.php';
$F_RUNNER = $APP . '/schedule_runner.php';
$F_INDEX  = $APP . '/index.php';
// (2026-11-30, savedsql) the ?json=1 prompt passes moved, unchanged, to penumbra_saved_sql.php (query.php runs them too)
if (is_file($APP . '/penumbra_saved_sql.php')) $F_INDEX = $APP . '/penumbra_saved_sql.php';
eval(lift($F_SHARED, array(
    'extractPromptTags', 'resolveParamDateExpression', 'penumbraApplyDateRangeKeyword',
    'penumbraDateRangeIsType', 'penumbraDateRangeSplit', 'penumbraDateRangeParseEnd', 'penumbraDateRangeFormatEnd',
    'penumbraDateRangeResolve', 'penumbraDateRangeEmit', 'penumbraDateRangeDisplay', 'penumbraDateRangeUrlValue',
    'penumbraDateRangeSplice',
    'penumbraPromptUnquoteTemplate', 'penumbraPromptSplice', 'penumbraPromptSqlBefore', 'penumbraPromptFollowsBareIn',
    'penumbraNoQuoteTypeIsAllowed', 'penumbraNoQuoteTypeError', 'penumbraNoQuoteValueIsAllowed', 'penumbraNoQuoteValueError',
    'penumbraResolveMeInPromptValue', 'penumbraUnknownMeVarsMessage',
)));
// The multi-select operator reader, join rule and IS NULL look-ahead (2026-09-29) are
// lifted only when present: the files from before them then run the corpus and fail
// exactly its 2026-09-29 cases - the positive control - instead of dying on the lift.
$OPHELPERS = array('penumbraPromptOperatorBefore', 'penumbraPromptJoin', 'penumbraPromptSqlAfter', 'penumbraPromptFollowedByIsNull');
$sharedText = (string)file_get_contents($F_SHARED);
$opHelpersFound = array_values(array_filter($OPHELPERS, function ($n) use ($sharedText) { return strpos($sharedText, 'function ' . $n . '(') !== false; }));
if ($opHelpersFound) { eval(lift($F_SHARED, $opHelpersFound)); }
// The per-option template parser moved from the runner into shared_logic.php (second
// pass, 2026-09-29) so ?json=1 could use it: lift it from whichever file has it.
function lift_present($file, array $names) {
    $text = (string)file_get_contents($file);
    $have = array_values(array_filter($names, function ($n) use ($text) { return strpos($text, 'function ' . $n . '(') !== false; }));
    if ($have) { eval(lift($file, $have)); }
    return $have;
}
$optionParserShared = lift_present($F_SHARED, array('penumbraPromptOptionTemplates', 'penumbraPromptOptionSplit',
    'penumbraPromptUnquotedDoubleColon', 'penumbraPromptUnquotedColon'));
// Third pass (2026-09-29): the join of several per-option pieces.
$joinPiecesShared = lift_present($F_SHARED, array('penumbraPromptJoinPieces'));
// (2026-11-19, promptfix sweep) helpers both PHP engines call since then: a tag in a SQL comment emits '' (scanner +
// q-quote reader), multi-select values split then decoded, resultif decided in SQL order, the noquote option reader,
// the query.php param_types store. Lifted when present, so older files still run.
lift_present($F_SHARED, array('penumbraSqlQQuoteClose', 'penumbraPromptTagsInComments', 'penumbraMultiValueList',
    'penumbraResultIfCheck', 'penumbraNoQuoteOptionValues', 'penumbraParamTypes',
    'penumbraPromptOptionGroups'));   // W6 review #2: every options= group in the noquote check
// (2026-11-19, promptfix2 A5/A8) a skipped resultif child's quote/paren span, and nothing picked under a negated
// operator (1=1): both PHP engines call these since round 2. Lifted when present.
lift_present($F_SHARED, array('penumbraResultIfSkipSpan', 'penumbraPromptEmptyExclude'));
// (2026-11-19, promptfix3 S1) ?json=1 never reads a reserved URL name as a prompt answer: one PHP list. Lifted when present.
lift_present($F_SHARED, array('penumbraUrlReservedNames', 'penumbraUrlNameReserved'));
// (apifix, 2026-11-22) index.php's ?json=1 passes read answers (penumbraApiPromptAnswer: the raw query string,
// then $_GET) and turn a date prompt's YYYY-MM-DD into DD-MON-YY through penumbra_api.php: lifted when present.
if (is_file($APP . '/penumbra_api.php')) lift_present($APP . '/penumbra_api.php', array('penumbraApiRawParams', 'penumbraApiPromptAnswer', 'penumbraApiIsoDate', 'penumbraApiLooksLikeDate'));
// (2026-11-20, promptfix4 Z1) every Oracle date literal goes through these (four digits only when RR would misread two).
lift_present($F_SHARED, array('penumbraOracleDateLiteral', 'penumbraOracleRRYear'));
// (2026-12-08, linkfix3 #1) a date prompt's text without its weekday and time, read before strtotime. Lifted when present.
lift_present($F_SHARED, array('penumbraDateOnly'));
// (2026-11-19) subqsweep (41364e4 / 26e5cba): both PHP engines ask penumbraOffsetInMssqlTag whether a tag sits inside an
// MS-SQL [SUBQUERY]; it and the subquery tag readers it leans on, lifted when present.
lift_present($F_SHARED, array('penumbraOffsetInMssqlTag', 'penumbraFindSubqueryTags', 'penumbraSubqueryTagFields', 'penumbraTagCloseAt',
    'penumbraSelectListNames', 'penumbraGateDropCteReads', 'penumbraRepairJsonCellsUtf8'));
require_once $APP . '/penumbra_search.php';     // _sr_resolve_relative_date(): pure, no I/O
eval(lift($F_RUNNER, array('process_scheduler_prompts')));
lift_present($F_RUNNER, array('penumbra_parse_per_option_templates', 'penumbra_split_options_value',
    'penumbra_find_unquoted_double_colon', 'penumbra_find_unquoted_colon'));

$idx = str_replace("\r\n", "\n", (string)file_get_contents($F_INDEX));
$s = strpos($idx, "        // Pass 1: Build an 'Answer Map'");
$e = strpos($idx, "        // --- 1.5 SQL-CONTEXT me() SUBSTITUTION");
if ($s === false || $e === false || $e <= $s) { fwrite(STDERR, "could not locate index.php's prompt passes\n"); exit(2); }
$passes = str_replace('exit;', 'throw new EngineExit(ob_get_clean());', substr($idx, $s, $e - $s));
$GLOBALS['__meRe'] = '/\bme\(\s*[A-Za-z0-9_]*\s*\)/i';
eval('function json_engine($sql, $get) {
    $_GET = $get;
    $jsonMeMap = null;
    $jsonMeTokenRe = $GLOBALS["__meRe"];
    ob_start();
' . $passes . '
    ob_end_clean();
    return $sql;
}');

function run_json($sql, $get) {
    $level = ob_get_level();
    try { $o = json_engine($sql, $get); }
    catch (EngineExit $x) { $j = json_decode($x->getMessage(), true); $o = 'REFUSED: ' . (is_array($j) && isset($j['error']) ? $j['error'] : $x->getMessage()); }
    catch (Throwable $x) { $o = 'THREW: ' . $x->getMessage(); }
    while (ob_get_level() > $level) { ob_end_clean(); }
    return $o;
}
function run_runner($sql, $answers) {
    $a = array(); $b = array();
    try { return process_scheduler_prompts($sql, $answers, $a, $b, array()); }
    catch (Throwable $x) { return 'REFUSED: ' . $x->getMessage(); }
}

// ---- the corpus (format: see its own header)
function load_corpus($file) {
    $text = file_get_contents($file);
    if ($text === false) { fwrite(STDERR, "cannot read $file\n"); exit(2); }
    $cases = array(); $group = ''; $cur = null;
    foreach (preg_split('/\r?\n/', $text) as $line) {
        if (trim($line) === '' || $line[0] === '#') { continue; }
        if (!preg_match('/^([a-z]+):(.*)$/', $line, $m)) { fwrite(STDERR, "corpus: cannot read this line: $line\n"); exit(2); }
        $k = $m[1]; $v = trim($m[2]);
        if ($k === 'group') { $group = $v; continue; }
        if ($k === 'case') {
            if ($cur !== null) { $cases[] = $cur; }
            $cur = array('group' => $group, 'label' => $v, 'sql' => null, 'answers' => array(), 'mode' => '', 'expect' => array());
            continue;
        }
        if ($cur === null) { fwrite(STDERR, "corpus: '$k:' before any case:\n"); exit(2); }
        if ($k === 'sql') { $cur['sql'] = str_replace('\n', "\n", $v); }
        elseif ($k === 'ans') {
            foreach (($v === '' ? array() : explode('&', $v)) as $pair) {
                $eq = strpos($pair, '=');
                $cur['answers'][substr($pair, 0, $eq)] = str_replace('%26', '&', substr($pair, $eq + 1));   // (2026-11-19) %26 = a literal & in a value
            }
        }
        elseif ($k === 'mode') { $cur['mode'] = $v; }
        elseif ($k === 'all') { $cur['expect'] = array('browser' => $v, 'runner' => $v, 'json' => $v); }
        elseif ($k === 'browser' || $k === 'runner' || $k === 'json') { $cur['expect'][$k] = $v; }
        else { fwrite(STDERR, "corpus: unknown key '$k:'\n"); exit(2); }
    }
    if ($cur !== null) { $cases[] = $cur; }
    foreach ($cases as $c) {
        if ($c['sql'] === null || count($c['expect']) !== 3) { fwrite(STDERR, "corpus: case '" . $c['label'] . "' needs sql: and an expectation for all three engines\n"); exit(2); }
    }
    return $cases;
}

// =============================================================================
section('shared helpers (shared_logic.php)');

check('unquote: "x"',                       penumbraPromptUnquoteTemplate('"AND c = :val"'), 'AND c = :val');
check("unquote: 'x'",                       penumbraPromptUnquoteTemplate("'AND c = :val'"), 'AND c = :val');
check('unquote: "" is the EMPTY template',  penumbraPromptUnquoteTemplate('""'), '');
check("unquote: '' is the EMPTY template",  penumbraPromptUnquoteTemplate("''"), '');
check('unquote: bare text is left alone',   penumbraPromptUnquoteTemplate('AND c = :val'), 'AND c = :val');
check('unquote: a MISMATCHED pair is left alone', penumbraPromptUnquoteTemplate('"AND c = :val' . "'"), '"AND c = :val' . "'");
check('unquote: one pair only',             penumbraPromptUnquoteTemplate("\"'x'\""), "'x'");
check('unquote: a lone quote is not a pair', penumbraPromptUnquoteTemplate('"'), '"');
check('unquote: quotes INSIDE stay',        penumbraPromptUnquoteTemplate("AND c LIKE '%' || :val"), "AND c LIKE '%' || :val");

check('splice: plain',                          penumbraPromptSplice('c = [T] AND z', 4, 3, "'v'"), "c = 'v' AND z");
check("splice: '[T]' loses BOTH author quotes", penumbraPromptSplice("c = '[T]' AND z", 5, 3, "'v'"), "c = 'v' AND z");
check('splice: a quote on ONE side only is left alone', penumbraPromptSplice("c = 'x' AND e = [T]", 16, 3, "'v'"), "c = 'x' AND e = 'v'");
check('splice: tag at offset 0',                penumbraPromptSplice('[T] z', 0, 3, 'P'), 'P z');
check('splice: tag at the very end',            penumbraPromptSplice("c = '[T]'", 5, 3, "'v'"), "c = 'v'");
check('splice: noquote KEEPS the pair',         penumbraPromptSplice("c = '[T]' AND z", 5, 3, 'a', true), "c = 'a' AND z");
check('splice: the date-range twin still consumes the pair', penumbraDateRangeSplice("d BETWEEN '[T]' y", 11, 3, "'A' AND 'B'"), "d BETWEEN 'A' AND 'B' y");

check("sqlBefore: a pair around the tag - its opening quote is gone", penumbraPromptSqlBefore("c IN ('[T]')", 7, 3), 'c IN (');
check('sqlBefore: no pair',                     penumbraPromptSqlBefore('c IN ([T])', 6, 3), 'c IN (');
check('sqlBefore: a quote in front only',       penumbraPromptSqlBefore("c = 'x' || '[T] z", 12, 3), "c = 'x' || '");
check('sqlBefore: noquote - the pair stays, so it is still in front', penumbraPromptSqlBefore("c = '[T]'", 5, 3, true), "c = '");
check('sqlBefore: offset 0',                    penumbraPromptSqlBefore('[T] z', 0, 3), '');

check('bareIn: c IN',                 penumbraPromptFollowsBareIn('WHERE c IN '), true);
check('bareIn: c NOT IN, no space',   penumbraPromptFollowsBareIn('WHERE c NOT IN'), true);
check('bareIn: lower case + newline', penumbraPromptFollowsBareIn("WHERE c in\n"), true);
check('bareIn: UPPER(c) IN',          penumbraPromptFollowsBareIn('WHERE UPPER(c) IN '), true);
check('bareIn: IN ( - already open',  penumbraPromptFollowsBareIn('WHERE c IN ('), false);
check('bareIn: a word ENDING in "in"', penumbraPromptFollowsBareIn('FROM a JOIN '), false);
check('bareIn: =',                    penumbraPromptFollowsBareIn('WHERE c = '), false);
check('bareIn: nothing in front',     penumbraPromptFollowsBareIn(''), false);

if (count($opHelpersFound) !== count($OPHELPERS)) {
    // Pre-2026-09-29 files (the positive control): the corpus below is what must go red.
    $lines[] = '  ---- skipped: ' . implode(', ', array_diff($OPHELPERS, $opHelpersFound)) . ' not in this shared_logic.php';
} else {
// penumbraPromptOperatorBefore (2026-09-29): "operand | operator | text", or NULL.
function opb($s) {
    $r = penumbraPromptOperatorBefore($s);
    return ($r === null) ? null : $r['operand'] . ' | ' . $r['operator'] . ' | ' . $r['text'];
}
check('opBefore: c =',                          opb('WHERE c = '), 'c | = | c = ');
check('opBefore: c=  (no space)',               opb('WHERE c='), 'c | = | c=');
check('opBefore: c != / c<>',                   opb('WHERE c != ') . ' / ' . opb('WHERE c<>'), 'c | != | c !=  / c | <> | c<>');
check('opBefore: c LIKE',                       opb('WHERE c LIKE '), 'c | LIKE | c LIKE ');
check('opBefore: NOT LIKE is the operator, c the operand', opb('WHERE c NOT LIKE '), 'c | NOT LIKE | c NOT LIKE ');
check('opBefore: not  like + a line break',     opb("WHERE c not  like\n"), "c | NOT LIKE | c not  like\n");
check('opBefore: NOT IN',                       opb('WHERE c NOT IN '), 'c | NOT IN | c NOT IN ');
check('opBefore: t.c <>',                       opb('WHERE t.c <> '), 't.c | <> | t.c <> ');
check('opBefore: "My Col" =',                   opb('WHERE "My Col" = '), '"My Col" | = | "My Col" = ');
check('opBefore: t . "My Col" (spaces kept)',   opb('WHERE t . "My Col" != '), 't . "My Col" | != | t . "My Col" != ');
check('opBefore: [My Col] = (MS-SQL)',          opb('WHERE [My Col] = '), '[My Col] | = | [My Col] = ');
check('opBefore: UPPER(c) =',                   opb('WHERE UPPER(c) = '), 'UPPER(c) | = | UPPER(c) = ');
check("opBefore: NVL(c, 'x)') - a paren inside a literal", opb("WHERE NVL(c, 'x)') LIKE "), "NVL(c, 'x)') | LIKE | NVL(c, 'x)') LIKE ");
check('opBefore: pkg.fn(TRIM(c)) NOT LIKE',     opb('WHERE pkg.fn(TRIM(c)) NOT LIKE '), 'pkg.fn(TRIM(c)) | NOT LIKE | pkg.fn(TRIM(c)) NOT LIKE ');
check('opBefore: (a || b) =',                   opb('WHERE (a || b) = '), '(a || b) | = | (a || b) = ');
check('opBefore: AND(c) = - a keyword is not a function name', opb('WHERE x = 1 AND(c) = '), '(c) | = | (c) = ');
check('opBefore: UPPER(c)LIKE (glued)',         opb('WHERE UPPER(c)LIKE '), 'UPPER(c) | LIKE | UPPER(c)LIKE ');
check('opBefore: >= <= := are not ours',        array(opb('WHERE c >= '), opb('WHERE c <= '), opb('c := ')), array(null, null, null));
check('opBefore: JOIN ends in "in" but is not IN', opb('FROM a JOIN '), null);
check('opBefore: cLIKE is a word, not LIKE',    opb('WHERE cLIKE '), null);
check('opBefore: IN ( - a parenthesis is already open', opb('WHERE c IN ('), null);
check('opBefore: BETWEEN / IS are not ours',    array(opb('WHERE c BETWEEN '), opb('WHERE c IS ')), array(null, null));
check('opBefore: an operator with no operand',  array(opb('= '), opb('WHERE (= ')), array(null, null));
check('opBefore: a quote in front (c = \'[T]\')', opb("WHERE c = '"), null);
check('opBefore: a PROMPT tag is not an operand', array(opb('WHERE [PROMPT;type=select;name=s] = '), opb('WHERE [PROMPT] = ')), array(null, null));
check('opBefore: ... nor inside one',           opb('WHERE UPPER([PROMPT;type=text;name=x]) = '), null);
check('opBefore: an unbalanced ) reads nothing', opb('WHERE c) = '), null);
// Second pass, 2026-09-29: a function name a space away from its parenthesis.
check('opBefore: UPPER (c) = - a name a space away',  opb('WHERE UPPER (c) = '), 'UPPER (c) | = | UPPER (c) = ');
check('opBefore: pkg.fn (c) !=',                      opb('WHERE pkg.fn (c) != '), 'pkg.fn (c) | != | pkg.fn (c) != ');
check('opBefore: AND (c) / WHERE (c) / NOT (c) - keywords a space away are not names',
    array(opb('WHERE x = 1 AND (c) = '), opb('SELECT 1 FROM t WHERE (c) = '), opb('WHERE a IN (1) OR NOT (c) LIKE ')),
    array('(c) | = | (c) = ', '(c) | = | (c) = ', '(c) | LIKE | (c) LIKE '));
check('opBefore: FROM / JOIN / DISTINCT are keywords too', array(opb('JOIN (c) = '), opb('SELECT DISTINCT (c) = ')),
    array('(c) | = | (c) = ', '(c) | = | (c) = '));

check('join: = / LIKE / IN -> OR',              penumbraPromptJoin('=') . penumbraPromptJoin('LIKE', null) . penumbraPromptJoin('IN', ''), ' OR  OR  OR ');
check('join: != / <> / NOT LIKE -> AND',        penumbraPromptJoin('!=') . penumbraPromptJoin('<>') . penumbraPromptJoin('NOT LIKE'), ' AND  AND  AND ');
check('join: logic=or wins over a negated operator', penumbraPromptJoin('NOT LIKE', 'or'), ' OR ');
check('join: logic=and wins over =',            penumbraPromptJoin('=', 'and'), ' AND ');
check('join: logic= is read without case or spaces', penumbraPromptJoin('=', ' AND ') . penumbraPromptJoin('!=', 'Or'), ' AND  OR ');
check('join: an unknown logic= is the default', penumbraPromptJoin('!=', 'xor') . penumbraPromptJoin('LIKE', 'xor'), ' AND  OR ');

check("sqlAfter: a pair around the tag - its closing quote is gone", penumbraPromptSqlAfter("c = '[T]' AND z", 5, 3), ' AND z');
check('sqlAfter: no pair',                      penumbraPromptSqlAfter('c = [T] AND z', 4, 3), ' AND z');
check('sqlAfter: a quote after only',           penumbraPromptSqlAfter("c = [T]' z", 4, 3), "' z");
check('sqlAfter: noquote - the pair stays',     penumbraPromptSqlAfter("c = '[T]' AND z", 5, 3, true), "' AND z");
check('sqlAfter: tag at the very end',          penumbraPromptSqlAfter('c = [T]', 4, 3), '');

check('isNull: IS NULL',                        penumbraPromptFollowedByIsNull(' IS NULL OR c IN (1)'), true);
check('isNull: is  not null + a line break',    penumbraPromptFollowedByIsNull("\n  is  not null )"), true);
check('isNull: IS NULLS is not IS NULL',        penumbraPromptFollowedByIsNull(' IS NULLS'), false);
check('isNull: ISNULL( is a function',          penumbraPromptFollowedByIsNull(' ISNULL(c, 1)'), false);
check('isNull: something else',                 penumbraPromptFollowedByIsNull(' = 1') || penumbraPromptFollowedByIsNull(''), false);
}
// The per-option template parser, shared since the second pass (2026-09-29).
if (count($optionParserShared) === 4) {
    check('optionTemplates: the Display::Template shorthand', penumbraPromptOptionTemplates('type=select;options=All::"AND 1=1",Open:O'), array('All' => 'AND 1=1'));
    check('optionTemplates: Display:Value::Template',        penumbraPromptOptionTemplates("options=Everything:ALL::'1=1',B"), array('ALL' => '1=1'));
    check('optionTemplates: a comma inside the quoted template', penumbraPromptOptionTemplates('options=Name::"last_name, first_name",Dept:dept;noquote'), array('Name' => 'last_name, first_name'));
    check('optionTemplates: two options= groups, either side of autofill=', penumbraPromptOptionTemplates('options=All::"1=1";autofill=T.C;options=None::"c IS NULL"'), array('All' => '1=1', 'None' => 'c IS NULL'));
    check('optionTemplates: no :: marker, no entry',         penumbraPromptOptionTemplates('options=A,B:b'), array());
} else {
    $lines[] = '  ---- skipped: the per-option template parser is not in this shared_logic.php';
}
if ($joinPiecesShared) {
    check('joinPieces: none -> nothing',                penumbraPromptJoinPieces(array(), 'AND c = :val', ' OR '), '');
    check('joinPieces: ONE piece exactly as it is',      penumbraPromptJoinPieces(array('and a'), 'AND c = :val', ' OR '), 'and a');
    check("joinPieces: the prompt template's AND goes in front, off every piece", penumbraPromptJoinPieces(array('and a', 'AND b'), 'AND c = :val', ' OR '), 'AND (a OR b)');
    check('joinPieces: a prompt template with no connector - none in front, none inside', penumbraPromptJoinPieces(array('and a', 'b'), 'c = :val', ' OR '), '(a OR b)');
    check("joinPieces: no prompt template - the pieces' own connector", penumbraPromptJoinPieces(array('or a', 'or b'), null, ' AND '), 'or (a AND b)');
} else {
    $lines[] = '  ---- skipped: penumbraPromptJoinPieces is not in this shared_logic.php';
}

// =============================================================================
$cases = load_corpus($CORPUS);
$group = null;
foreach ($cases as $c) {
    if ($c['group'] !== $group) { $group = $c['group']; section('corpus: ' . $group); }
    check('scheduler | ' . $c['label'], run_runner($c['sql'], $c['answers']), $c['expect']['runner']);
    check('?json=1   | ' . $c['label'], run_json($c['sql'], $c['answers']),   $c['expect']['json']);
}

// =============================================================================
section('engine wiring the corpus format cannot say');

// A task stores a multi-select answer as an ARRAY; the scheduler joins it itself.
check('scheduler | an ARRAY answer straight after IN',
    run_runner('SELECT 1 FROM t WHERE c IN [PROMPT;type=multi-select;name=m;options=A,B,C]', array('m' => array('A', 'B'))),
    "SELECT 1 FROM t WHERE c IN ('A', 'B')");
check('scheduler | an ARRAY of ONE straight after IN',
    run_runner('SELECT 1 FROM t WHERE c IN [PROMPT;type=multi-select;name=m;options=A,B,C]', array('m' => array('A'))),
    "SELECT 1 FROM t WHERE c IN ('A')");
// "Wilson, Alyson" in a TEXT prompt is one value - the quote rule must not turn it into a list.
check('scheduler | a comma in a TEXT answer stays one value, quoted tag or not',
    run_runner("SELECT 1 FROM t WHERE c = '[PROMPT;type=text;name=x]'", array('x' => 'Wilson, Alyson')),
    "SELECT 1 FROM t WHERE c = 'Wilson, Alyson'");
check('?json=1   | a comma in a TEXT answer stays one value, quoted tag or not',
    run_json("SELECT 1 FROM t WHERE c = '[PROMPT;type=text;name=x]'", array('x' => 'Wilson, Alyson')),
    "SELECT 1 FROM t WHERE c = 'Wilson, Alyson'");
// noquote on a type that may not use it is still refused - quotes around the tag change nothing.
check('scheduler | noquote on type=text is still refused',
    substr(run_runner("SELECT 1 FROM t WHERE c = '[PROMPT;type=text;name=x;noquote]'", array('x' => 'v')), 0, 8), 'REFUSED:');
check('?json=1   | noquote on type=text is still refused',
    substr(run_json("SELECT 1 FROM t WHERE c = '[PROMPT;type=text;name=x;noquote]'", array('x' => 'v')), 0, 8), 'REFUSED:');

// NO ANSWER + quotes around the tag: DELIBERATELY left byte for byte as it was before
// 2026-09-21. The browser strips the pair and binds a real NULL; the PHP engines keep
// the pair around their "no answer" literal. That is wrong, but it is VALID SQL that a
// scheduled task or a tile may be living on (task #50 walks this path every morning),
// so it changes only after the saved reports have been read. These pins are here so
// the quote rule cannot reach this path by accident.
check("scheduler | no answer, quoted tag: still the string 'NULL' (pinned as-is, README 6)",
    run_runner("SELECT 1 FROM t WHERE c = '[PROMPT;type=text;name=x]' AND z = 1", array()),
    "SELECT 1 FROM t WHERE c = 'NULL' AND z = 1");
check("?json=1   | no answer, quoted tag: still '''' (pinned as-is, README 6)",
    run_json("SELECT 1 FROM t WHERE c = '[PROMPT;type=text;name=x]' AND z = 1", array()),
    "SELECT 1 FROM t WHERE c = '''' AND z = 1");
// ... and for a multi-select after a comparison: since the second pass (2026-09-29) its
// ANSWERED form expands like the unquoted one; its no-answer literal must not move.
check("scheduler | no answer, quoted multi-select after =: still 'NULL' (pinned as-is)",
    run_runner("SELECT 1 FROM t WHERE c = '[PROMPT;type=multi-select;name=m;options=A,B]' AND z = 1", array()),
    "SELECT 1 FROM t WHERE c = 'NULL' AND z = 1");
check("?json=1   | no answer, quoted multi-select after =: still '''' (pinned as-is)",
    run_json("SELECT 1 FROM t WHERE c = '[PROMPT;type=multi-select;name=m;options=A,B]' AND z = 1", array()),
    "SELECT 1 FROM t WHERE c = '''' AND z = 1");
check('scheduler | no answer, bare tag: NULL',
    run_runner('SELECT 1 FROM t WHERE c = [PROMPT;type=text;name=x] AND z = 1', array()),
    'SELECT 1 FROM t WHERE c = NULL AND z = 1');
check("?json=1   | no answer, bare tag: ''",
    run_json('SELECT 1 FROM t WHERE c = [PROMPT;type=text;name=x] AND z = 1', array()),
    "SELECT 1 FROM t WHERE c = '' AND z = 1");

if ($CONTROL) { section('control'); check('CONTROL (deliberately false - must FAIL)', 'a', 'b'); }
finish();
