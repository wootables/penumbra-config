<?php
// =============================================================================
// LOOKUP COLUMNS SUITE "lookupsrv" - THE SERVER SIDE (2026-12-19, TEXT_LOOKUP_SPEC.md part B: 7.1-7.3, 12)
//
//   A-*  report_auth.php penumbraAutofillParse(): an autofill= text read as the page reads it (autofill_cases.json;
//        suite picklist LK-parse runs the same table through main.js)
//   B-*  penumbraJournalLookupSource(): a saved report's Lookup column, as main.js restores the report's columns
//   C-*  penumbraValueLookupTableAllowed() given a saved column's lookup (jfield): confirmed on the report for this caller
//   D-*  db_connection.php penumbraSavedSqlLookupBlocked() / ...Message() / ...Log(): the save rule's decision
//   E-*  get_autofill_values.php's jfield path: the SHIPPED endpoint, run with a fake database, a child process each
//        (E-db-fail, 2026-12-20, sweepfix SL4: a database failure reading the report answers 500, not the 404; 2026-12-23,
//        ntsweep: E-db-fail-exec, a statement the database refuses, through db_connection.php's own readClobViaOci8() over
//        faked oci_* calls, and E-db-fail-confirm, the confirmation's own read; E-cond-or, a source's condition is one
//        condition beside the typed text; E-cond-chars, any character inside its quotes, as every literal is bound)
//        (E-cond-second-*, E-cond-words, E-expr-*, 2026-12-30, condwords: the lookup security review's #2 and #3) a condition is one
//        condition, never a second query; every function name of an expression is judged, whole
//   N-*  get_autofill_values.php without jfield: a prompt's own type-ahead answers as before
//   F-*  save_server_state.php and restore_server_report.php ask the rule where the SQL rule is asked (source pins;
//        suite restore runs the restore paths)
//   H-*  the harness itself: the lift, the endpoint's rewrites, the fixture's sign-ins
//   G-*  (2026-12-21, lookfix: the lookup security review's #1) db_connection.php penumbraAutofillTargetTables(), the one
//        reader of autofill= targets (the extractor, report_auth.php's lending, the scope lists of save_server_state.php,
//        query.php and index.php), its split pinned to the cover rule's; D-hidden-* and C-hidden: the review's case, a
//        prompt read past a leading NUL / U+FEFF / U+00A0 / U+2028 / U+3000
//
//   php -n -d extension_dir=//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext -d extension=mbstring run.php
//        [--app DIR]          the build under test (default: the live webroot)
//        [--control]          adds one deliberately false assert, which MUST be red
//        [--mutant NAME | --mutants]   single-point reverts on a temp copy: exactly the named asserts go red
// db_connection.php opens databases when required, so its functions are LIFTED by the tokenizer; report_auth.php and
// penumbra_search.php are required as they are. The endpoint is the build's own file with seven rewrites, each counted
// (H-rewrites): its three requires, the JSON header, http_response_code(), exit, the range mode's require.
// Two refusals have a second layer behind them, so no single mutant can show them (an encrypted state: the endpoint's
// own check and the confirmation's; the save rule's: penumbraSavedSqlLookupBlocked's and its reader's). E-encrypted and
// D-enc-after pin the answer.
// =============================================================================
error_reporting(E_ALL);
date_default_timezone_set('America/New_York');
ini_set('error_log', 'NUL');   // the rule's "would refuse" lines (log stage) are not the suite's output
$LIVE = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra';
$args = $argv; array_shift($args);
$opt = function ($n, $d = null) use (&$args) { $i = array_search($n, $args, true); if ($i === false) return $d; $v = isset($args[$i + 1]) ? $args[$i + 1] : null; array_splice($args, $i, 2); return $v; };
$flag = function ($n) use (&$args) { $i = array_search($n, $args, true); if ($i === false) return false; array_splice($args, $i, 1); return true; };
$app = rtrim(str_replace('\\', '/', (string)$opt('--app', $LIVE)), '/');
$child = $opt('--child');
$work = $opt('--work');
$oneMutant = $opt('--mutant');
$allMutants = $flag('--mutants');
$control = $flag('--control');
$listOnly = $flag('--list');
if ($args) { fwrite(STDERR, 'unknown arguments: ' . implode(' ', $args) . "\n"); exit(2); }
$FILES = array('report_auth.php', 'db_connection.php', 'get_autofill_values.php', 'save_server_state.php', 'restore_server_report.php', 'penumbra_search.php',
    'query.php', 'index.php');   // (2026-12-21, lookfix) G-sites reads the two scope lists there
$DBFN = array('penumbraSavedSqlMode', 'penumbraSavedSqlLookupBlocked', 'penumbraSavedSqlLookupMessage', 'penumbraSavedSqlLookupLog',
    'penumbraStateIsEncrypted', 'penumbraTablesOutOfScope', 'penumbraScopeTableSet', 'penumbraHiddenAllowList', 'penumbraWildcardMatch',
    'penumbraIsReportOwner', 'penumbraReportGrantMatches', 'penumbraExtractReportTables', 'penumbraExtractSqlTables',
    'penumbraExtractSqlTablesUncached', 'penumbraSqlScrub', 'penumbraSqlForbiddenFunction', 'penumbraAuthListIsPublic', 'penumbraCp1252ToUtf8',
    'penumbraAutofillTargetTables', 'penumbraSavedSqlOwnSqlBlocked');   // (2026-12-21, lookfix) the shared reader; the SQL rule beside the lookup rule

// --- mutants: name => [file, old, new, must-red] ------------------------------------------------------------------------
$MUTANTS = array(
    // report_auth.php: the shared parse
    'parse-firstpipe'  => array('report_auth.php', "        \$bar = strpos(\$val, '|');                             // the FIRST pipe",
                                "        \$bar = strrpos(\$val, '|');                             // the FIRST pipe", array('A-parse')),
    'parse-depth'      => array('report_auth.php', "elseif (\$ch === ':' && \$depth === 0) \$colon = \$k;", "elseif (\$ch === ':') \$colon = \$k;", array('A-parse')),
    // report_auth.php: a saved column's source
    'src-journal'      => array('report_auth.php', "        if (!isset(\$vo['journalEnabled']) || \$vo['journalEnabled'] !== true) return null;\n        if (!isset(\$vo['journalFields']) || !is_array(\$vo['journalFields'])) return null;\n        \$clean",
                                "        if (!isset(\$vo['journalFields']) || !is_array(\$vo['journalFields'])) return null;\n        \$clean", array('B-journal-off', 'E-journal-off')),
    'src-cap'          => array('report_auth.php', "!isset(\$per[\$fd['type']]) || \$per[\$fd['type']] >= 4) continue;\n            \$fk = \$clean(",
                                "!isset(\$per[\$fd['type']]) || \$per[\$fd['type']] >= 5) continue;\n            \$fk = \$clean(", array('B-cap', 'E-fifth')),
    'src-toggle'       => array('report_auth.php', "                \$taken[\$tk === '' ? 'done' : \$tk] = true;\n            }\n        } elseif (!empty(\$vo['journalToggle'])) {\n            \$taken['done'] = true;\n        }\n        \$per = array('pick' => 0, 'date' => 0, 'text' => 0, 'lookup' => 0);",
                                "            }\n        } elseif (!empty(\$vo['journalToggle'])) {\n            \$taken['done'] = true;\n        }\n        \$per = array('pick' => 0, 'date' => 0, 'text' => 0, 'lookup' => 0);", array('B-toggle', 'E-toggle-key')),
    'src-type'         => array('report_auth.php', "            if (\$fd['type'] !== 'lookup') return null;\n", "", array('B-type', 'E-notlookup')),
    'src-name'         => array('report_auth.php', "            \$p = penumbraAutofillParse(\$src);\n            if (\$p === null || preg_match('/\\{[a-zA-Z0-9_-]+\\}/', \$p['condition'])) return null;\n            \$label",
                                "            \$p = penumbraAutofillParse(\$src);\n            if (\$p === null) return null;\n            \$label", array('B-name-token', 'E-name-token')),
    'src-long'         => array('report_auth.php', "            if (\$src === '' || strlen(\$src) > 1000) return null;\n            \$p = penumbraAutofillParse(\$src);",
                                "            if (\$src === '' || strlen(\$src) > 5000) return null;\n            \$p = penumbraAutofillParse(\$src);", array('B-long')),
    // report_auth.php: the confirmation
    'jf-texts'         => array('report_auth.php', "\$pnbJf['normTable'] === \$normTable\n                                        && \$pnbJfTexts === array(\$pnbJf['column'], (string)\$pnbJf['valueColumn'], \$pnbJf['condition'])) {",
                                "\$pnbJf['normTable'] === \$normTable) {", array('C-texts')),
    'jf-table'         => array('report_auth.php', "if (is_array(\$pnbJf) && \$pnbJf['normTable'] === \$normTable\n", "if (is_array(\$pnbJf)\n", array('C-table')),
    'jf-return'        => array('report_auth.php', "        if (is_array(\$lookup) && isset(\$lookup['jfield'])) return \$pnbJfOk;", "", array('C-fallthrough-log', 'C-table')),
    'jf-metaopen'      => array('report_auth.php', "if (in_array(\$normTable, \$metadataOpen, true) && !(is_array(\$lookup) && isset(\$lookup['jfield']))) return true;",
                                "if (in_array(\$normTable, \$metadataOpen, true)) return true;", array('C-meta', 'E-meta-stranger', 'E-meta-name-stranger')),
    // get_autofill_values.php: the jfield path
    // (2026-12-30, lkbounds) the search text's limits
    'lt-min'           => array('get_autofill_values.php', "if (\$pnbJfLen < 3 || \$pnbJfLen > 500) {", "if (\$pnbJfLen > 500) {",
                                array('E-term-empty', 'E-term-missing', 'E-term-array', 'E-term-two', 'E-term-spaces', 'E-term-notutf8')),
    'lt-max'           => array('get_autofill_values.php', "if (\$pnbJfLen < 3 || \$pnbJfLen > 500) {", "if (\$pnbJfLen < 3) {", array('E-term-501')),
    'lt-trim'          => array('get_autofill_values.php', "preg_replace('/^[\s\p{Z}]+|[\s\p{Z}]+\$/u', '', \$term)", "\$term", array('E-term-spaces', 'E-term-500', 'E-term-notutf8')),
    'lt-units'         => array('get_autofill_values.php', " + preg_match_all('/[\\xF0-\\xF4]/', \$pnbJfTerm)", "", array('E-term-emoji')),
    'lt-bytes'         => array('get_autofill_values.php', "preg_match_all('/[^\\x80-\\xBF]/', \$pnbJfTerm)", "strlen(\$pnbJfTerm)", array('E-term-500')),
    'lt-array'         => array('get_autofill_values.php', "(isset(\$_GET['term']) && is_string(\$_GET['term'])) ? \$_GET['term'] : ''", "isset(\$_GET['term']) ? \$_GET['term'] : ''",
                                array('E-term-array', 'N-term-array')),
    'lt-all'           => array('get_autofill_values.php', "if (\$pnbJfield !== null) {   // (2026-12-30, lkbounds", "if (true) {   // (2026-12-30, lkbounds", array('N-term-empty', 'N-term-two', 'N-term-array')),
    'lt-escape'        => array('get_autofill_values.php', "\$esc = preg_match(", "\$esc = false && preg_match(", array('E-term-wild')),
    'ep-early'         => array('get_autofill_values.php', "    if (is_array(\$pnbJf) && !penumbraValueLookupTableAllowed(\$pnbJf['table'], \$isAdmin, \$userGrants, \$currentUserKey, \$user_ouc,",
                                "    if (false && !penumbraValueLookupTableAllowed(\$pnbJf['table'], \$isAdmin, \$userGrants, \$currentUserKey, \$user_ouc,",
                                array('E-stranger', 'E-stranger-hostile', 'E-meta-stranger', 'E-meta-name-stranger', 'E-locked', 'E-reads', 'E-db-fail-confirm', 'E-term-short-gone')),   // and one read fewer
    'ep-table'         => array('get_autofill_values.php', "    \$_GET['table'] = \$pnbJf['table'];\n", "",   // the request's own table: none (a 400) or a hostile one (the 404)
                                array('E-admin', 'E-cond-bound', 'E-fourth', 'E-granted', 'E-hostile-cond', 'E-meta', 'E-meta-name', 'E-ok', 'E-owner', 'E-params',
                                      'E-strings', 'E-system', 'E-viewer-hostile', 'E-cond-or', 'E-cond-chars', 'E-cond-second-intersect', 'E-cond-second-minus',
                                      'E-cond-second-except', 'E-cond-words', 'E-expr-digit', 'E-expr-dotted', 'E-expr-dotted-space', 'E-expr-noparen', 'E-expr-ok',
                                      'E-term-empty', 'E-term-missing', 'E-term-array', 'E-term-two', 'E-term-spaces', 'E-term-notutf8', 'E-term-501',   // (lkbounds)
                                      'E-term-500', 'E-term-emoji', 'E-term-wild')),
    'ep-mode'          => array('get_autofill_values.php', "    unset(\$_GET['mode']);\n", "", array('E-params')),
    // (2026-12-20, sweepfix) SL4: a failed read answers 500; SL1: the parse trims as the page's String.trim
    'ep-dbfail'        => array('get_autofill_values.php', "        error_log('Lookup column read failed: ' . \$e->getMessage());\n        http_response_code(500);\n        echo json_encode(['error' => 'A database error occurred.']);\n        exit;\n",
                                "        error_log('Lookup column read failed: ' . \$e->getMessage());\n        \$pnbJf = null;\n", array('E-db-fail', 'E-db-fail-exec', 'E-db-fail-read', 'E-db-fail-confirm')),
    // (2026-12-23, ntsweep)
    'ep-loud'          => array('get_autofill_values.php', "'TRIM(SHORT_ID)', \$pnbJfSid, true);", "'TRIM(SHORT_ID)', \$pnbJfSid);", array('E-db-fail-exec', 'E-db-fail-read')),
    'db-loud-exec'     => array('db_connection.php', "    if (!\$ran && \$failLoud) {\n", "    if (false) {\n", array('E-db-fail-exec')),
    'db-loud-read'     => array('db_connection.php', "    if (\$failLoud && \$data === false) throw", "    if (false) throw", array('E-db-fail-read')),
    'cond-parens'      => array('get_autofill_values.php', array("\$whereClauses[] = '(' . preg_replace_callback(", "            }, \$condition) . ')';"),
                                array("\$whereClauses[] = preg_replace_callback(", "            }, \$condition);"), array('E-cond-bound', 'E-cond-or', 'E-cond-chars', 'E-cond-words')),
    'cond-bare'        => array('get_autofill_values.php', "\$pnbCondBare = preg_replace(\"/'((?:''|[^'])*)'/\", \"''\", \$condition);", "\$pnbCondBare = \$condition;", array('E-cond-chars', 'E-cond-words')),
    // (2026-12-30, condwords) one condition, never a second query; whole function names
    'cond-second'      => array('get_autofill_values.php', "'/\\b(SELECT|INTERSECT|MINUS|EXCEPT|UNION|INSERT|", "'/\\b(UNION|INSERT|",
                                array('E-cond-second-intersect', 'E-cond-second-minus', 'E-cond-second-except', 'N-cond-second')),
    'cond-from'        => array('get_autofill_values.php', "'/\\b(SELECT|INTERSECT|MINUS|EXCEPT|UNION|INSERT|", "'/\\b(FROM|SELECT|INTERSECT|MINUS|EXCEPT|UNION|INSERT|", array('E-cond-words')),
    'cond-inquotes'    => array('get_autofill_values.php', "TRUNCATE|GRANT|REVOKE|INTO)\\b/i', \$pnbCondBare)", "TRUNCATE|GRANT|REVOKE|INTO)\\b/i', \$condition)", array('E-cond-words')),
    'expr-names'       => array('get_autofill_values.php', "([0-9]*[a-zA-Z_][a-zA-Z0-9_]*)\\s*\\(/', \$column", "([a-zA-Z_]+)\\s*\\(/', \$column", array('E-expr-digit')),
    'expr-dot'         => array('get_autofill_values.php', "(\$funcMatch[1] !== '' ? '.' : '') . ", "", array('E-expr-dotted', 'E-expr-dotted-space')),
    'expr-types'       => array('get_autofill_values.php', "['VARCHAR2', 'NVARCHAR2']", "[]", array('E-expr-ok')),
    'expr-deny'        => array('get_autofill_values.php', "penumbraSqlForbiddenFunction(\$column) !== null", "false", array('E-expr-noparen')),
    'cond-nbsp'        => array('get_autofill_values.php', "        \$condition = str_replace(\"\\u{00A0}\", ' ', \$condition);\n", "", array('E-cond-chars')),
    'cond-nolist'      => array('get_autofill_values.php', "        if (is_string(\$pnbCondBare) && preg_match(", "        if (true || preg_match(", array('E-cond-outside')),
    'af-trim'          => array('report_auth.php', "            \$r = preg_replace('/^[\\s\\x{FEFF}]+|[\\s\\x{FEFF}]+\$/u', '', \$s);\n", "            \$r = \$s;\n",
                                array('A-parse', 'G-reader', 'G-extract', 'D-hidden-sql', 'C-hidden')),   // (lookfix) the shared reader trims through the parse
    'ep-404'           => array('get_autofill_values.php', "    if (!is_array(\$pnbJf)) {\n        http_response_code(404);", "    if (!is_array(\$pnbJf)) {\n        http_response_code(403);",
                                array('E-unknown', 'E-notlookup', 'E-stranger', 'E-stranger-hostile', 'E-meta-stranger', 'E-meta-name-stranger', 'E-encrypted',
                                      'E-journal-off', 'E-name-token', 'E-fifth', 'E-toggle-key', 'E-no-sid', 'E-no-report', 'E-key-shape', 'E-jfield-array',
                                      'E-jfield-empty', 'E-locked', 'E-term-short-gone')),
    'ep-gate'          => array('get_autofill_values.php', "if (\$pnbJfield === null && !penumbraValueLookupTableAllowed(", "if (!penumbraValueLookupTableAllowed(",
                                // the plain check on a saved lookup: a source that is no prompt of the report is the caller's own grant's
                                // to allow, so a viewer, the owner, a report grant are refused; an admin's and the refusals are as before
                                array('E-cond-bound', 'E-fourth', 'E-granted', 'E-hostile-cond', 'E-ok', 'E-owner', 'E-params', 'E-reads', 'E-strings', 'E-system', 'E-cond-or', 'E-cond-chars', 'E-cond-outside',
                                      'E-cond-second-intersect', 'E-cond-second-minus', 'E-cond-second-except', 'E-cond-words', 'E-expr-ok',
                                      'E-term-500', 'E-term-emoji', 'E-term-wild')),   // (lkbounds)
    // db_connection.php: the save rule
    'ss-unchanged'     => array('db_connection.php', "if (\$src === '' || strlen(\$src) > 1000 || isset(\$had[\$src])) continue;", "if (\$src === '' || strlen(\$src) > 1000) continue;",
                                array('D-unchanged', 'D-trim', 'D-moved-key')),
    'ss-covers'        => array('db_connection.php', "                if (in_array(\$norm, \$sqlTables, true)) continue;\n",   // (lookfix) re-anchored: a covered lookup now passes through the SQL rule's tables
                                "                if (in_array(\$norm, \$sqlTables, true)) {}\n", array('D-covered')),
    'ss-grants'        => array('db_connection.php', "            if (!penumbraTablesOutOfScope(\$grants, array(\$norm), array())) continue;\n", "", array('D-grant', 'D-norm', 'D-star')),
    'ss-name'          => array('db_connection.php', "            if (\$p === null || preg_match('/\\{[a-zA-Z0-9_-]+\\}/', \$p['condition'])) continue;\n            \$norm",
                                "            if (\$p === null) continue;\n            \$norm", array('D-name')),
    'ss-long'          => array('db_connection.php', "if (\$src === '' || strlen(\$src) > 1000 || isset(\$had[\$src])) continue;", "if (\$src === '' || isset(\$had[\$src])) continue;",
                                array('D-long')),
    'ss-before'        => array('db_connection.php', "        foreach (\$lookups(\$b) as \$fd) \$had[trim(\$fd['source'])] = true;\n", "",
                                array('D-unchanged', 'D-trim', 'D-moved-key')),
    'ss-more'          => array('db_connection.php', "' So do ' . (count(\$blocked) - 1) . ' more of its lookup columns.'", "''", array('D-msg2')),
    // the four callers
    'sv-update'        => array('save_server_state.php', "                    \$pnbSsLk = penumbraSavedSqlLookupBlocked(is_string(\$before_state_data) ? \$before_state_data : '', \$state_data_json, \$userGrants);",
                                "                    \$pnbSsLk = array();", array('F-save-update')),
    'sv-create'        => array('save_server_state.php', "                \$pnbSsLk = penumbraSavedSqlLookupBlocked('', \$state_data_json, \$userGrants);", "                \$pnbSsLk = array();",
                                array('F-save-create')),
    'rs-update'        => array('restore_server_report.php', "                    \$pnbSsLk = penumbraSavedSqlLookupBlocked(is_string(\$before_state_clob) ? \$before_state_clob : '', (string)\$state_data, \$userGrants);",
                                "                    \$pnbSsLk = array();", array('F-restore-update')),
    'rs-create'        => array('restore_server_report.php', "                \$pnbSsLk = penumbraSavedSqlLookupBlocked('', (string)\$state_data, \$userGrants);", "                \$pnbSsLk = array();",
                                array('F-restore-create')),
    // (2026-12-21, lookfix) the shared reader and the second lock. Either layer alone keeps the review's case refused
    // (D-hidden-refused stays green under lf-tags and lf-sqlsaw); only both gone (lf-both) let it save.
    'lf-tags'          => array('db_connection.php', "        if (function_exists('penumbraAutofillParse') && preg_match_all(",
                                "        if (false && function_exists('penumbraAutofillParse') && preg_match_all(", array('G-reader', 'G-extract', 'D-hidden-sql', 'C-hidden')),
    'lf-sqlsaw'        => array('db_connection.php', "                if (in_array(\$norm, \$sqlTables, true)) continue;\n", "                continue;\n", array()),
    'lf-both'          => array('db_connection.php',
                                array("        if (function_exists('penumbraAutofillParse') && preg_match_all(", "                if (in_array(\$norm, \$sqlTables, true)) continue;\n"),
                                array("        if (false && function_exists('penumbraAutofillParse') && preg_match_all(", "                continue;\n"),
                                array('G-reader', 'G-extract', 'D-hidden-sql', 'C-hidden', 'D-hidden-refused')),
    'lf-split'         => array('db_connection.php', "\\s*\\bokonly\\b|\\s*\\bshare\\b)[^;]*)*)/', (string)\$inner, \$pairs, PREG_SET_ORDER)) continue;",
                                "\\s*\\bokonly\\b)[^;]*)*)/', (string)\$inner, \$pairs, PREG_SET_ORDER)) continue;", array('G-split')),
    // ...and each of the five sites reads through it (an extractor without it loses even the prompts the cover reads plainly)
    'lf-extract'       => array('db_connection.php', "        foreach (penumbraAutofillTargetTables(\$sql) as \$t) \$tables[] = \$t;\n",
                                "        foreach (array() as \$t) \$tables[] = \$t;\n", array('G-extract', 'G-sites', 'D-hidden-sql', 'D-covered')),
    'lf-lend'          => array('report_auth.php', "foreach (penumbraAutofillTargetTables(\$rq) as \$av) { \$allowedTables[] = \$av; }",
                                "foreach (array() as \$av) { \$allowedTables[] = \$av; }", array('G-sites')),
    'lf-save'          => array('save_server_state.php', "foreach (penumbraAutofillTargetTables(\$scope_src) as \$pnbAfT) {", "foreach (array() as \$pnbAfT) {", array('G-sites')),
    'lf-query'         => array('query.php', "foreach (penumbraAutofillTargetTables(isset(\$pnbSsState['query']) ? \$pnbSsState['query'] : '') as \$pnbSsT)",
                                "foreach (array() as \$pnbSsT)", array('G-sites')),
    'lf-index'         => array('index.php', "foreach (penumbraAutofillTargetTables(\$pnbScopeState['query']) as \$pnbScopeT)", "foreach (array() as \$pnbScopeT)", array('G-sites')),
);

// --- harness: lift, fakes ------------------------------------------------------------------------------------------------
function pnb_lift($file, array $names) {   // the restore suite's tokenizer lift
    $src = file_get_contents($file);
    $toks = token_get_all($src);
    $n = count($toks); $code = ''; $found = array(); $off = 0;
    for ($i = 0; $i < $n; $i++) {
        $t = $toks[$i]; $txt = is_array($t) ? $t[1] : $t;
        if (is_array($t) && $t[0] === T_FUNCTION) {
            $j = $i + 1;
            while ($j < $n && is_array($toks[$j]) && in_array($toks[$j][0], array(T_WHITESPACE, T_COMMENT, T_DOC_COMMENT), true)) $j++;
            if ($j < $n && is_array($toks[$j]) && $toks[$j][0] === T_STRING && in_array($toks[$j][1], $names, true) && !isset($found[$toks[$j][1]])) {
                $depth = 0; $started = false; $scan = $off; $end = null;
                for ($k = $i; $k < $n; $k++) {
                    $ktxt = is_array($toks[$k]) ? $toks[$k][1] : $toks[$k];
                    if ($ktxt === '{' || (is_array($toks[$k]) && ($toks[$k][0] === T_CURLY_OPEN || $toks[$k][0] === T_DOLLAR_OPEN_CURLY_BRACES))) { $depth++; $started = true; }
                    elseif ($ktxt === '}') { $depth--; if ($started && $depth === 0) { $end = $scan + strlen($ktxt); break; } }
                    $scan += strlen($ktxt);
                }
                if ($end !== null) { $code .= substr($src, $off, $end - $off) . "\n\n"; $found[$toks[$j][1]] = true; }
            }
        }
        $off += strlen($txt);
    }
    return array('code' => $code, 'found' => array_keys($found));
}
class PnbHarnessExit extends Exception {}
class PnbHarnessRange extends Exception {}
$H = array('code' => 200, 'headers' => array(), 'sql' => array(), 'binds' => array(), 'clob' => array());
$FX = array('states' => array(), 'reports' => array(), 'rows' => array());
function pnbH_code($c = null) { global $H; if ($c !== null) $H['code'] = (int)$c; return $H['code']; }
function pnbH_header($h) { global $H; $H['headers'][] = $h; }
function penumbraDenyUnauthenticated() { pnbH_code(403); }
function penumbraReportTagsOf($sid) { return array(); }
function penumbraApiAccessPair() { return null; }
function penumbraApiStateNeedsUnlock($st) { return true; }   // a password-protected report: never unlocked in these runs
function penumbraApiAccessGranted($sid, $st, $user) { return false; }
// (2026-12-23, ntsweep) the oci_* calls db_connection.php's own readClobViaOci8() makes, over $FX['oci']: 'refused' a statement the
// database refuses (oci_execute says false), 'unread' a CLOB that cannot be read
if (!defined('OCI_NO_AUTO_COMMIT')) define('OCI_NO_AUTO_COMMIT', 0);
class FakeLob { function size() { return 9; } function read($n) { return false; } function free() { } }
if (!function_exists('oci_parse')) {
    function oci_parse($c, $sql) { return (object)array('sql' => $sql); }
    function oci_bind_by_name($s, $n, &$v) { return true; }
    function oci_execute($s, $m = 0) { global $FX; return $FX['oci'] !== 'refused'; }
    function oci_error($s = null) { return array('message' => 'ORA-00942: table or view does not exist'); }
    function oci_fetch_assoc($s) { global $FX; return $FX['oci'] === 'unread' ? array('STATE_DATA' => new FakeLob()) : false; }
    function oci_free_statement($s) { return true; }
}
function getOci8Connection() { return new stdClass(); }
function readClobViaOci8($table, $col, $whereCol, $val, $failLoud = false) {
    global $H, $FX;
    $H['clob'][] = $table . '.' . $col . ':' . $val;
    if (!empty($FX['oci'])) return pnbReal_readClobViaOci8($table, $col, $whereCol, $val, $failLoud);
    if (!empty($FX['clobFail'])) throw new Exception('ORA-03113: end-of-file on communication channel');   // (sweepfix SL4)
    if ($table !== 'PENUMBRA_REPORTS' || $col !== 'STATE_DATA' || !isset($FX['states'][$val])) return null;
    return is_string($FX['states'][$val]) ? $FX['states'][$val] : json_encode($FX['states'][$val]);
}
class FakeStmt {
    public $sql; public $binds = array(); private $rows = null; private $i = 0;
    function __construct($sql) { $this->sql = $sql; }
    function bindValue($k, $v, $t = null) { global $H; $this->binds[$k] = $v; $H['binds'][] = array($k, $v); return true; }
    function execute($p = null) {
        global $FX;
        if (strpos($this->sql, 'PENUMBRA_REPORTS WHERE TRIM(SHORT_ID) = :sid') !== false) {
            $sid = isset($this->binds[':sid']) ? $this->binds[':sid'] : '';
            $this->rows = isset($FX['reports'][$sid]) ? array($FX['reports'][$sid]) : array();
        } else {
            $this->rows = isset($FX['rows']) ? $FX['rows'] : array();
        }
        $this->i = 0;
        return true;
    }
    function fetch($mode = null) {
        if ($this->rows === null || $this->i >= count($this->rows)) return false;
        $r = $this->rows[$this->i++];
        return ($mode === PDO::FETCH_NUM) ? array_values($r) : $r;
    }
}
class FakePdo { function prepare($sql) { global $H; $H['sql'][] = $sql; return new FakeStmt($sql); } }
$FX_PDO = new FakePdo();
function getConnectionForTable($t) {
    global $FX, $FX_PDO;
    if (!empty($FX['dualFail']) && $t === 'DUAL') throw new Exception('ORA-12541: TNS:no listener');   // (ntsweep) the confirmation's read
    return empty($FX['noconn']) ? $FX_PDO : null;
}

function build_work($app, $work) {
    global $DBFN;
    $lift = pnb_lift($app . '/db_connection.php', $DBFN);
    $code = "<?php\n" . $lift['code'];
    $real = pnb_lift($app . '/db_connection.php', array('readClobViaOci8'));   // (ntsweep) the page's own, beside the fake one
    $code .= str_replace('function readClobViaOci8(', 'function pnbReal_readClobViaOci8(', $real['code']);
    if (preg_match('/define\(\s*\'PENUMBRA_SAVED_SQL_MODE\'\s*,\s*\'(\w+)\'\s*\)/', (string)file_get_contents($app . '/db_connection.php'), $m)) {
        $code .= "if (!defined('PENUMBRA_SAVED_SQL_MODE')) define('PENUMBRA_SAVED_SQL_MODE', '" . $m[1] . "');\n";
    }
    file_put_contents($work . '/lift.php', $code);
    $src = file_get_contents($app . '/get_autofill_values.php');
    $n = array();
    $rep = function ($old, $new, $key) use (&$src, &$n) { $n[$key] = substr_count($src, $old); $src = str_replace($old, $new, $src); };
    $rep("require_once 'db_connection.php';", "// [harness] db_connection.php: the lifted functions and the fakes are loaded", 'db');
    $rep("require_once 'report_auth.php';", "require_once '" . $app . "/report_auth.php';", 'auth');
    $rep("require_once __DIR__ . '/penumbra_search.php';", "require_once '" . $app . "/penumbra_search.php';", 'search');
    $rep("header('Content-Type: application/json');", "pnbH_header('Content-Type: application/json');", 'header');
    $rep('http_response_code(', 'pnbH_code(', 'code');
    $rep('exit;', 'throw new PnbHarnessExit();', 'exit');
    $rep("require_once 'shared_logic.php';", 'throw new PnbHarnessRange();', 'range');
    file_put_contents($work . '/endpoint.php', $src);
    return array('found' => $lift['found'], 'counts' => $n);
}
function boot($app, $work) {
    require_once $work . '/lift.php';
    require_once $app . '/report_auth.php';
    require_once $app . '/penumbra_search.php';
}
function php_flags() {
    $f = array();
    $ed = ini_get('extension_dir');
    if ($ed) { $f[] = '-d'; $f[] = 'extension_dir=' . $ed; }
    if (extension_loaded('mbstring')) { $f[] = '-d'; $f[] = 'extension=mbstring'; }
    return $f;
}
function run_self(array $more, $errFile) {
    $cmd = array_merge(array(PHP_BINARY, '-n'), php_flags(), array(__FILE__), $more);
    $p = proc_open($cmd, array(0 => array('pipe', 'r'), 1 => array('pipe', 'w'), 2 => array('file', $errFile, 'w')), $pipes);
    if (!is_resource($p)) return array(-1, '');
    fclose($pipes[0]);
    $out = stream_get_contents($pipes[1]);
    fclose($pipes[1]);
    return array(proc_close($p), $out);
}
function app_file($app, $f) {   // a build folder may hold only the files it changes: the rest come from live
    global $LIVE;
    return is_file($app . '/' . $f) ? $app . '/' . $f : $LIVE . '/' . $f;
}
function rm_tree($d) {
    if (!is_dir($d)) return;
    foreach (scandir($d) as $f) { if ($f === '.' || $f === '..') continue; $p = $d . '/' . $f; if (is_dir($p)) rm_tree($p); else @unlink($p); }
    @rmdir($d);
}

// --- fixtures -------------------------------------------------------------------------------------------------------------
$SRC_PEOPLE = "PEOPLE.CONCAT(LNAME, ', ', FNAME):UNITY_ID";
$PROMPT_SQL = "SELECT * FROM AWARD WHERE PI = [PROMPT name=pi; label=PI Name; autofill=FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID]";
function fx_lk($key, $source, $extra = array()) {
    return array_merge(array('key' => $key, 'type' => 'lookup', 'label' => 'Reviewer', 'source' => $source, 'strict' => false), $extra);
}
function fx_state($fields, $vo = array(), $top = array()) {
    global $PROMPT_SQL;
    return array_merge(array('query' => $PROMPT_SQL, 'viewOptions' => array_merge(array('journalEnabled' => true,
        'journalToggles' => array(array('key' => 'done', 'label' => 'Done')), 'journalFields' => $fields), $vo)), $top);
}
$PICK = array('key' => 'status', 'type' => 'pick', 'label' => 'Status', 'options' => array(array('id' => 'o1', 'label' => 'Open')));
$G0 = array('sql' => array(), 'reports' => array());
$GP = array('sql' => array('ieprd' => array('PEOPLE')), 'reports' => array());
$GSTAR = array('sql' => array('ieprd' => '*'), 'reports' => array());
$REPORTS = array('lkrep' => array('OWNER_ID' => 'owner1', 'AUTHORIZED' => 'viewer1'));
$ROWS = array(array('Smith, Jane', '001234'), array('Smith, John', '004321'), array('Smith, John', '009999'));
$oracleTableNames = array('AWARD', 'DUAL', 'PEOPLE', 'FACULTY', 'PENUMBRA_REPORTS', 'ALL_USERS');
$hrTableNames = array('PS_PERSONAL_DATA'); $pinsTableNames = array(); $infoEdTableNames = array(); $finTableNames = array();
$noadm = false; $allowedUsers = array('adminx'); $penumbraAsPersonReal = null; $currentUserKey = ''; $isAdmin = false; $user_ouc = '';

// The endpoint runs: name => what differs from viewer1 asking lkrep's reviewer column for 'smi'.
function endpoint_scenarios() {
    global $SRC_PEOPLE, $PICK, $G0, $GP, $REPORTS, $ROWS;
    $base = array('user' => 'viewer1', 'admin' => false, 'grants' => $G0, 'reports' => $REPORTS, 'rows' => $ROWS,
        'get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => 'smi'),
        'states' => array('lkrep' => fx_state(array($PICK, fx_lk('reviewer', $SRC_PEOPLE)))));
    $one = function ($src, $extra = array()) use ($base, $PICK) {
        return array_merge($base, array('states' => array('lkrep' => fx_state(array($PICK, fx_lk('reviewer', $src))))), $extra);
    };
    $five = array();
    for ($i = 1; $i <= 5; $i++) $five[] = fx_lk('lk' . $i, 'PEOPLE.NAME', array('label' => 'L' . $i));
    $enc = array('encrypted' => true, 'content' => 'c2VhbGVk', 'scope_tables' => array('AWARD.PI'),
        'viewOptions' => array('journalEnabled' => true, 'journalFields' => array(fx_lk('reviewer', $SRC_PEOPLE))));
    return array(
        'ok'                => $base,
        'params'            => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => 'smi', 'table' => 'PS_PERSONAL_DATA',
                                   'column' => 'SSN', 'valueColumn' => 'EMPLID', 'condition' => '1=1', 'isExpression' => '1', 'mode' => 'range'))),
        'unknown'           => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'nosuch', 'term' => 'smi'))),
        'notlookup'         => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'status', 'term' => 'smi'),   // a pick list that carries a source
                                   'states' => array('lkrep' => fx_state(array(array_merge($PICK, array('source' => $SRC_PEOPLE)), fx_lk('reviewer', $SRC_PEOPLE)))))),
        'stranger'          => array_merge($base, array('user' => 'stranger')),
        'stranger-hostile'  => $one('PEOPLE.DBMS_XMLGEN(LNAME):UNITY_ID', array('user' => 'stranger')),
        'viewer-hostile'    => $one('PEOPLE.DBMS_XMLGEN(LNAME):UNITY_ID'),
        'hostile-cond'      => $one('PEOPLE.NAME|1=1 UNION SELECT SSN FROM PS_PERSONAL_DATA'),
        'system'            => $one('ALL_USERS.USERNAME'),
        'meta'              => $one('PENUMBRA_REPORTS.STATE_DATA'),
        'meta-stranger'     => $one('PENUMBRA_REPORTS.STATE_DATA', array('user' => 'stranger')),
        'meta-name'         => $one('PENUMBRA_REPORTS.TITLE', array('rows' => array(array('Awards by PI')))),
        'meta-name-stranger'=> $one('PENUMBRA_REPORTS.TITLE', array('user' => 'stranger', 'rows' => array(array('Awards by PI')))),
        'encrypted'         => array_merge($base, array('states' => array('lkrep' => $enc))),
        'locked'            => array_merge($base, array('states' => array('lkrep' => fx_state(array(fx_lk('reviewer', 'PEOPLE.NAME')),
                                   array(), array('encrypted' => true))))),   // password-protected, not unlocked: the report lends a viewer nothing
        'journal-off'       => array_merge($base, array('states' => array('lkrep' => fx_state(array(fx_lk('reviewer', $SRC_PEOPLE)), array('journalEnabled' => false))))),
        'name-token'        => $one("PEOPLE.NAME|DEPT = '{dept}'"),
        'fifth'             => array_merge($base, array('states' => array('lkrep' => fx_state($five)), 'get' => array('short_id' => 'lkrep', 'jfield' => 'lk5', 'term' => 'smi'))),
        'fourth'            => array_merge($base, array('states' => array('lkrep' => fx_state($five)), 'get' => array('short_id' => 'lkrep', 'jfield' => 'lk4', 'term' => 'smi'),
                                   'rows' => array(array('Smith, Jane')))),
        'toggle-key'        => array_merge($base, array('states' => array('lkrep' => fx_state(array(fx_lk('done', $SRC_PEOPLE)))), 'get' => array('short_id' => 'lkrep', 'jfield' => 'done', 'term' => 'smi'))),
        'no-sid'            => array_merge($base, array('get' => array('jfield' => 'reviewer', 'term' => 'smi'))),
        'no-report'         => array_merge($base, array('get' => array('short_id' => 'zzz', 'jfield' => 'reviewer', 'term' => 'smi'))),
        'admin'             => array_merge($base, array('user' => 'adminx', 'admin' => true)),
        'owner'             => array_merge($base, array('user' => 'owner1')),
        'granted'           => array_merge($base, array('user' => 'granted', 'grants' => array('sql' => array(), 'reports' => array(array('pattern' => 'lk*'))))),
        'signedout'         => array_merge($base, array('user' => '')),
        'strings'           => $one('PEOPLE.NAME', array('rows' => array(array('Smith, Jane'), array('Doe, Pat')))),
        'cond-bound'        => $one("PEOPLE.NAME:UNITY_ID|STATUS = 'A'"),
        'cond-or'           => $one("PEOPLE.NAME:UNITY_ID|STATUS = 'A' OR STATUS = 'B'"),   // (2026-12-23, ntsweep)
        'cond-chars'        => $one("PEOPLE.NAME:UNITY_ID|GRP = 'Arts & Sciences / Caf\u{00E9}'\u{00A0}AND STATUS = 'A;B'"),
        'cond-outside'      => $one("PEOPLE.NAME:UNITY_ID|GRP & 1 = 'x'"),
        // (2026-12-30, condwords) a second query behind the condition, and what only looks like one
        'cond-second-intersect' => $one("PEOPLE.NAME|STATUS = 'A') INTERSECT SELECT NAME FROM AWARD WHERE (1 = 1"),
        'cond-second-minus'     => $one("PEOPLE.NAME|STATUS = 'A') minus select NAME FROM AWARD WHERE (1 = 1"),
        'cond-second-except'    => $one("PEOPLE.NAME|STATUS = 'A') EXCEPT SELECT NAME FROM AWARD WHERE (1 = 1"),
        'cond-words'        => $one("PEOPLE.NAME:UNITY_ID|KIND = 'Minus select' AND SELECTED = 'Y' AND EXCEPT_FLAG = 'N' AND EXTRACT(YEAR FROM START_DATE) = 2026"),
        'expr-digit'        => $one('PEOPLE.CONCAT(LNAME, X1(FNAME)):UNITY_ID'),
        'expr-dotted'       => $one('PEOPLE.CONCAT(LNAME, PKG.UPPER(FNAME)):UNITY_ID'),
        'expr-dotted-space' => $one('PEOPLE.CONCAT(LNAME, PKG . UPPER (FNAME)):UNITY_ID'),
        'expr-noparen'      => $one('PEOPLE.CONCAT(LNAME, UTL_DEMO.NAME_OF):UNITY_ID'),
        'expr-ok'           => $one("PEOPLE.CONCAT(NVL2(PEOPLE.LNAME, LNAME, 'no. 2'), CAST(UNITY_ID AS VARCHAR2(20)), CAST(FNAME AS nvarchar2 (20))):UNITY_ID"),
        'key-shape'         => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'Reviewer', 'term' => 'smi'))),
        'jfield-array'      => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => array('reviewer'), 'term' => 'smi'))),
        'jfield-empty'      => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => '', 'term' => 'smi'))),
        'db-fail'           => array_merge($base, array('clobFail' => true)),   // (2026-12-20, sweepfix SL4) the database failed
        'db-fail-exec'      => array_merge($base, array('oci' => 'refused')),   // (2026-12-23, ntsweep) ...without an exception of its own
        'db-fail-read'      => array_merge($base, array('oci' => 'unread')),
        'db-fail-confirm'   => array_merge($base, array('dualFail' => true)),
        // (2026-12-30, lkbounds: the review's #5) a lookup column's search has the page's own limits here too: 3 to 500 characters
        'term-empty'        => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => ''))),
        'term-missing'      => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer'))),
        'term-array'        => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => array('smith')))),
        'term-two'          => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => 'sm'))),
        'term-spaces'       => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => " \u{a0}sm \u{3000} "))),
        'term-notutf8'      => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => "smith\xE9"))),
        'term-501'          => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => str_repeat('a', 501)))),
        'term-short-gone'   => array_merge($base, array('user' => 'stranger', 'get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => 's'))),
        'term-500'          => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => ' ' . str_repeat("\u{e9}", 500) . ' '))),
        'term-emoji'        => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => "a\u{1f44d}"))),   // three to the page
        'term-wild'         => array_merge($base, array('get' => array('short_id' => 'lkrep', 'jfield' => 'reviewer', 'term' => '%%% s_i'))),
        // without jfield: a prompt's own type-ahead, as before
        'n-term-empty'      => array_merge($base, array('grants' => $GP, 'get' => array('table' => 'PEOPLE', 'column' => 'NAME', 'term' => ''))),   // a select's whole list
        'n-term-two'        => array_merge($base, array('grants' => $GP, 'get' => array('table' => 'PEOPLE', 'column' => 'NAME', 'term' => 'sm'))),
        'n-term-array'      => array_merge($base, array('grants' => $GP, 'get' => array('table' => 'PEOPLE', 'column' => 'NAME', 'term' => array('smith')))),
        'n-prompt'          => array_merge($base, array('get' => array('short_id' => 'lkrep', 'table' => 'FACULTY', 'column' => "CONCAT(LNAME, ', ', FNAME)",
                                   'valueColumn' => 'UNITY_ID', 'isExpression' => '1', 'term' => 'smi'))),
        'n-lookup-table'    => array_merge($base, array('get' => array('short_id' => 'lkrep', 'table' => 'PEOPLE', 'column' => 'NAME', 'term' => 'smi'))),
        'n-own-grant'       => array_merge($base, array('grants' => $GP, 'get' => array('table' => 'PEOPLE', 'column' => 'NAME', 'term' => 'smi'),
                                   'rows' => array(array('Smith, Jane')))),
        'n-cond-second'     => array_merge($base, array('grants' => $GP, 'get' => array('table' => 'PEOPLE', 'column' => 'NAME', 'term' => 'smi',   // (condwords)
                                   'condition' => "STATUS = 'A') INTERSECT SELECT NAME FROM AWARD WHERE (1 = 1"))),
    );
}

// --- the child: one endpoint run ------------------------------------------------------------------------------------------
if ($child !== null) {
    boot($app, $work);
    $SC = endpoint_scenarios();
    if (!isset($SC[$child])) { echo json_encode(array('error' => 'no scenario ' . $child)); exit(0); }
    $S = $SC[$child];
    $FX = array('states' => $S['states'], 'reports' => $S['reports'], 'rows' => $S['rows'], 'clobFail' => !empty($S['clobFail']),   // (sweepfix SL4)
        'oci' => isset($S['oci']) ? $S['oci'] : '', 'dualFail' => !empty($S['dualFail']));   // (ntsweep)
    $_GET = $S['get'];
    $currentUserKey = $S['user']; $isAdmin = $S['admin']; $userGrants = $S['grants']; $user_ouc = '';
    $pnbHRange = false;
    ob_start();
    try { require $work . '/endpoint.php'; }
    catch (PnbHarnessExit $e) { }
    catch (PnbHarnessRange $e) { $pnbHRange = true; }
    $pnbHBody = ob_get_clean();
    echo json_encode(array('code' => $H['code'], 'body' => $pnbHBody, 'sql' => $H['sql'], 'binds' => $H['binds'], 'clob' => $H['clob'],
        'range' => $pnbHRange, 'headers' => $H['headers']));
    exit(0);
}

// --- mutants ------------------------------------------------------------------------------------------------------------
if ($oneMutant !== null || $allMutants) {
    $names = $allMutants ? array_keys($MUTANTS) : array($oneMutant);
    $bites = 0; $bad = 0;
    foreach ($names as $mn) {
        if (!isset($MUTANTS[$mn])) { echo "unknown mutant $mn; known: " . implode(' ', array_keys($MUTANTS)) . "\n"; exit(2); }
        list($mf, $mo, $mnew, $want) = $MUTANTS[$mn];
        $tmp = str_replace('\\', '/', sys_get_temp_dir()) . '/pnb_lookupsrv_mut_' . getmypid() . '_' . $mn;
        rm_tree($tmp); @mkdir($tmp);
        foreach ($FILES as $f) copy(app_file($app, $f), "$tmp/$f");
        $t = file_get_contents("$tmp/$mf");
        // (2026-12-21, lookfix) an anchor may be a list of pairs, applied in order in one file (lf-both: two layers at once)
        $mPairs = is_array($mo) ? array_map(null, $mo, $mnew) : array(array($mo, $mnew));
        $mStale = '';
        $mCrlf = strpos($t, "\r\n") !== false;
        foreach ($mPairs as $mPair) {
            list($po, $pn) = $mPair;
            if ($mCrlf) { $po = str_replace("\n", "\r\n", $po); $pn = str_replace("\n", "\r\n", $pn); }
            $c = substr_count($t, $po);
            if ($c !== 1) { $mStale = "  STALE  $mn: the anchor is in $mf $c times\n"; break; }
            $t = str_replace($po, $pn, $t);
        }
        if ($mStale !== '') { echo $mStale; $bad++; rm_tree($tmp); continue; }
        file_put_contents("$tmp/$mf", $t);
        list($rc, $out) = run_self(array('--app', $tmp, '--list'), $tmp . '/stderr.txt');
        $red = array_values(array_filter(array_map('trim', explode("\n", trim($out))), 'strlen'));
        sort($red); $w = $want; sort($w);
        if ($rc !== 0) { echo "  ERROR  $mn: exit $rc " . trim((string)@file_get_contents($tmp . '/stderr.txt')) . "\n"; $bad++; }
        elseif ($red === $w) { echo "  " . ($w ? 'BITES' : 'SAME ') . "  $mn" . ($w ? ': ' . implode(', ', $red) : ' (no answer changes, as meant)') . "\n"; $bites++; }
        else { echo "  WRONG  $mn: red " . json_encode($red) . ", meant " . json_encode($w) . "\n"; $bad++; }
        rm_tree($tmp);
    }
    echo "\nMUTANTS: " . $bites . ' as meant, ' . $bad . " not\n";
    exit($bad ? 1 : 0);
}

// --- the run ------------------------------------------------------------------------------------------------------------
$pass = 0; $fail = 0; $reds = array();
function A($name, $cond, $detail = '') {
    global $pass, $fail, $reds, $listOnly;
    if ($cond) { $pass++; if (!$listOnly) echo "  PASS  $name\n"; return; }
    $fail++; $reds[] = $name;
    if (!$listOnly) echo "  FAIL  $name" . ($detail !== '' ? "\n        " . $detail : '') . "\n";
}
$work = str_replace('\\', '/', sys_get_temp_dir()) . '/pnb_lookupsrv_' . getmypid();
rm_tree($work); @mkdir($work);
$fromLive = array();
@mkdir($work . '/app');
foreach ($FILES as $f) {
    $from = app_file($app, $f);
    if (!is_file($from)) { fwrite(STDERR, "$f is missing from $app and from live\n"); rm_tree($work); exit(2); }
    if ($from !== $app . '/' . $f) $fromLive[] = $f;
    copy($from, $work . '/app/' . $f);
}
if (!$listOnly) echo 'build: ' . $app . ($fromLive && $app !== $LIVE ? ' (from live: ' . implode(', ', $fromLive) . ')' : '') . "\n";
$app = $work . '/app';
$built = build_work($app, $work);
$missing = array_values(array_diff($DBFN, $built['found']));
A('H-lift', !$missing, 'not lifted from db_connection.php: ' . implode(', ', $missing));
if ($missing) { rm_tree($work); if ($listOnly) { echo implode("\n", $reds) . "\n"; exit(0); } exit(1); }
$cn = $built['counts'];
A('H-rewrites', $cn['db'] === 1 && $cn['auth'] === 1 && $cn['search'] === 1 && $cn['header'] === 1 && $cn['range'] === 1 && $cn['code'] >= 15 && $cn['exit'] >= 15,
    json_encode($cn));
boot($app, $work);
A('H-auth', checkAuthorization('viewer1', 'viewer1', '') === true && checkAuthorization('viewer1', 'stranger', '') === false
    && penumbraIsReportOwner('owner1', 'owner1') === true && penumbraReportGrantMatches(array('reports' => array(array('pattern' => 'lk*'))), 'lkrep') === true,
    'the fixture\'s sign-ins do not read as meant');

// A: the parse, case by case
$cases = json_decode(file_get_contents(__DIR__ . '/autofill_cases.json'), true);
$aBad = array();
foreach (array_merge($cases['cases'], $cases['serverOnly']) as $c) {
    $got = penumbraAutofillParse($c['src']);
    if ($got !== $c['want']) $aBad[] = json_encode($c['src']) . ' -> ' . json_encode($got);
}
A('A-parse', count($cases['cases']) === 25 && count($cases['serverOnly']) === 2 && !$aBad, implode('; ', $aBad));   // (2026-12-20) 7 trim cases
A('A-nonstring', penumbraAutofillParse(null) === null && penumbraAutofillParse(array('PEOPLE.NAME')) === null && penumbraAutofillParse(7) === null);

// G: the one reader of autofill= targets (2026-12-21, lookfix: the lookup security review's #1)
$HID = array('nul' => "\x00", 'feff' => "\u{FEFF}", 'nbsp' => "\u{00A0}", 'ls' => "\u{2028}", 'ideo' => "\u{3000}");
$gq = function ($c, $src = 'PEOPLE.NAME') { return 'SELECT 1 AS X FROM DUAL WHERE 1 = [PROMPT name=x; label=Who; autofill=' . $c . $src . ']'; };
$gBad = array();
foreach (array('plain' => '') + $HID as $hn => $hc) {
    $r = penumbraAutofillTargetTables($gq($hc));
    if ($r !== array('PEOPLE')) $gBad[] = $hn . '=' . json_encode($r);
}
$gEx = penumbraAutofillTargetTables("SELECT 1 FROM DUAL WHERE 1 = [PROMPT name=x; autofill=\u{FEFF}FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID]");
$gSc = penumbraAutofillTargetTables("SELECT 1 FROM DUAL WHERE 1 = [PROMPT name=x; autofill=\u{00A0}NC_REPORTING.PEOPLE.NAME:ID|STATUS = 'A']");
$gTwo = penumbraAutofillTargetTables("SELECT * FROM AWARD WHERE A = [PROMPT name=a; autofill=FACULTY.NAME] AND B = [PROMPT name=b; autofill=\x00PEOPLE.NAME]"
    . " AND C = [PROMPT name=c; autofill=faculty.LNAME]");
A('G-reader', !$gBad && $gEx === array('FACULTY') && $gSc === array('PEOPLE') && $gTwo === array('FACULTY', 'PEOPLE')
    && penumbraAutofillTargetTables($gq("\u{200B}")) === array()   // the page's trim keeps a zero-width space: no prompt runs, none is read
    && penumbraAutofillTargetTables('SELECT * FROM AWARD') === array() && penumbraAutofillTargetTables('') === array()
    && penumbraAutofillTargetTables(null) === array() && penumbraAutofillTargetTables(array('autofill=PEOPLE.NAME')) === array(),
    implode(' ', $gBad) . ' expr=' . json_encode($gEx) . ' schema=' . json_encode($gSc) . ' two=' . json_encode($gTwo));
$gXBad = array();
foreach (array('plain' => '') + $HID as $hn => $hc) {
    $r = penumbraExtractReportTables(json_encode(array('query' => $gq($hc))));
    sort($r);
    if ($r !== array('DUAL', 'PEOPLE')) $gXBad[] = $hn . '=' . json_encode($r);
}
A('G-extract', !$gXBad, implode(' ', $gXBad));
$gLit = function ($code, $prefix) {
    $p = strpos($code, "'" . $prefix);
    if ($p === false) return '';
    $e = strpos($code, "'", $p + 1);
    return $e === false ? '' : substr($code, $p, $e - $p + 1);
};
$gCover = pnb_lift($app . '/report_auth.php', array('penumbraValueLookupReportCovers'));
$gReader = pnb_lift($app . '/db_connection.php', array('penumbraAutofillTargetTables'));
$gL = array($gLit($gCover['code'], '/\[\s*PROMPT\b(?:'), $gLit($gCover['code'], '/^\[\s*PROMPT\b/i'), $gLit($gCover['code'], '/([a-zA-Z0-9_-]+)=('));
A('G-split', $gL[0] !== '' && $gL[1] !== '' && $gL[2] !== '' && $gReader['found'] === array('penumbraAutofillTargetTables')
    && strpos($gReader['code'], $gL[0]) !== false && strpos($gReader['code'], $gL[1]) !== false && strpos($gReader['code'], $gL[2]) !== false,
    'the tag regex and the attribute split, byte for byte as penumbraValueLookupReportCovers has them: ' . json_encode($gL));
$gSite = array(
    'db_connection.php'     => 'foreach (penumbraAutofillTargetTables($sql) as $t) $tables[] = $t;',
    'report_auth.php'       => 'foreach (penumbraAutofillTargetTables($rq) as $av) { $allowedTables[] = $av; }',
    'save_server_state.php' => 'foreach (penumbraAutofillTargetTables($scope_src) as $pnbAfT) {',
    'query.php'             => "foreach (penumbraAutofillTargetTables(isset(\$pnbSsState['query']) ? \$pnbSsState['query'] : '') as \$pnbSsT) \$reportTables[] = \$pnbSsT;",
    'index.php'             => "foreach (penumbraAutofillTargetTables(\$pnbScopeState['query']) as \$pnbScopeT) \$pnbScopeTables[] = \$pnbScopeT;",
);
$gSiteBad = array();
foreach ($gSite as $gf => $gNeedle) {
    $gTxt = (string)file_get_contents($app . '/' . $gf);
    $gScans = preg_match_all('/preg_match_all\(\s*\'\/autofill/i', $gTxt);
    if (strpos($gTxt, $gNeedle) === false || $gScans !== ($gf === 'db_connection.php' ? 1 : 0)) {
        $gSiteBad[] = $gf . ': ' . (strpos($gTxt, $gNeedle) === false ? 'no call to the reader' : 'calls it') . ', ' . $gScans . ' scan(s) of its own';
    }
}
A('G-sites', !$gSiteBad, implode('; ', $gSiteBad));

// B: a saved column's source
$B = function ($state, $key) { return penumbraJournalLookupSource($state, $key); };
$b1 = $B(fx_state(array($PICK, fx_lk('reviewer', ' ' . $SRC_PEOPLE . ' ', array('label' => ' Approver ', 'strict' => true)))), 'reviewer');
A('B-ok', $b1 === array('key' => 'reviewer', 'label' => 'Approver', 'source' => $SRC_PEOPLE, 'strict' => true, 'table' => 'PEOPLE', 'normTable' => 'PEOPLE',
    'column' => "CONCAT(LNAME, ', ', FNAME)", 'valueColumn' => 'UNITY_ID', 'condition' => '', 'isExpression' => true), json_encode($b1));
$b2 = $B(fx_state(array(fx_lk('reviewer', 'NC_REPORTING.PEOPLE.NAME', array('label' => '', 'strict' => 0)))), 'reviewer');
A('B-defaults', is_array($b2) && $b2['label'] === 'Reviewer' && $b2['strict'] === false && $b2['table'] === 'NC_REPORTING.PEOPLE' && $b2['normTable'] === 'PEOPLE'
    && $b2['valueColumn'] === '' && $b2['isExpression'] === false, json_encode($b2));
A('B-journal-off', $B(fx_state(array(fx_lk('reviewer', 'PEOPLE.NAME')), array('journalEnabled' => false)), 'reviewer') === null
    && $B(fx_state(array(fx_lk('reviewer', 'PEOPLE.NAME')), array('journalEnabled' => 'true')), 'reviewer') === null);
A('B-type', $B(fx_state(array($PICK)), 'status') === null && $B(fx_state(array(array_merge($PICK, array('source' => 'PEOPLE.NAME')))), 'status') === null
    && $B(fx_state(array(array('key' => 'nx', 'type' => 'text', 'label' => 'Next', 'source' => 'PEOPLE.NAME'))), 'nx') === null, 'a field of another type, a source on it too');
A('B-unknown', $B(fx_state(array(fx_lk('reviewer', 'PEOPLE.NAME'))), 'other') === null && $B(array('query' => 'x'), 'reviewer') === null && $B('x', 'reviewer') === null);
$five = array(); for ($i = 1; $i <= 5; $i++) $five[] = fx_lk('lk' . $i, 'PEOPLE.NAME');
$mixed = array(array('key' => 'p1', 'type' => 'pick', 'label' => 'P'), array('key' => 't1', 'type' => 'text', 'label' => 'T'));
A('B-cap', is_array($B(fx_state($five), 'lk4')) && $B(fx_state($five), 'lk5') === null && is_array($B(fx_state(array_merge($mixed, $five)), 'lk4')),
    'four lookups a report, whatever else it has');
A('B-dupkey', $B(fx_state(array(array('key' => 'reviewer', 'type' => 'pick', 'label' => 'R'), fx_lk('reviewer', 'PEOPLE.NAME'))), 'reviewer') === null
    && $B(fx_state(array(fx_lk('reviewer', 'PEOPLE.NAME'), fx_lk('reviewer', 'FACULTY.NAME'))), 'reviewer')['table'] === 'PEOPLE', 'the first of a key is the column');
A('B-toggle', $B(fx_state(array(fx_lk('done', 'PEOPLE.NAME'))), 'done') === null
    && $B(fx_state(array(fx_lk('flag', 'PEOPLE.NAME')), array('journalToggles' => array(array('key' => 'flag')))), 'flag') === null
    && $B(fx_state(array(fx_lk('done', 'PEOPLE.NAME')), array('journalToggles' => array(), 'journalToggle' => true)), 'done') === null
    && is_array($B(fx_state(array(fx_lk('done', 'PEOPLE.NAME')), array('journalToggles' => array(array('key' => 'other')))), 'done')),
    'a toggle column\'s key is the toggle\'s');
A('B-key-shape', $B(fx_state(array(fx_lk('reviewer', 'PEOPLE.NAME'))), 'Reviewer') === null && $B(fx_state(array(fx_lk('__x', 'PEOPLE.NAME'))), '__x') === null
    && $B(fx_state(array(fx_lk('reviewer', 'PEOPLE.NAME'))), '') === null && $B(fx_state(array(fx_lk('reviewer', 'PEOPLE.NAME'))), array('reviewer')) === null
    && is_array($B(fx_state(array(fx_lk('Rev!ewer', 'PEOPLE.NAME'))), 'revewer')), 'keys as the page cleans them');
$long = 'PEOPLE.NAME|NAME = \'' . str_repeat('x', 1000 - 21) . '\'';
A('B-long', strlen($long) === 1000 && is_array($B(fx_state(array(fx_lk('reviewer', $long))), 'reviewer'))
    && $B(fx_state(array(fx_lk('reviewer', $long . ' '))), 'reviewer') !== null && $B(fx_state(array(fx_lk('reviewer', 'X' . $long))), 'reviewer') === null,
    'at most 1,000 characters, after the trim');
A('B-name-token', $B(fx_state(array(fx_lk('reviewer', "PEOPLE.NAME|DEPT = '{dept}'"))), 'reviewer') === null
    && is_array($B(fx_state(array(fx_lk('reviewer', "PEOPLE.NAME|DEPT = '{dept'"))), 'reviewer')), 'TL7: a {name} has no answer here');
A('B-bad-source', $B(fx_state(array(fx_lk('reviewer', 'NOTASOURCE'))), 'reviewer') === null && $B(fx_state(array(fx_lk('reviewer', ''))), 'reviewer') === null
    && $B(fx_state(array(array('key' => 'reviewer', 'type' => 'lookup', 'label' => 'R'))), 'reviewer') === null
    && $B(fx_state(array(array('key' => 'reviewer', 'type' => 'lookup', 'source' => array('PEOPLE.NAME')))), 'reviewer') === null);

// C: the confirmation, called as the endpoint calls it
$C = function ($user, $table, $texts, $jfield, $states, $extra = array()) {
    global $FX, $REPORTS, $ROWS, $G0, $noadm, $allowedUsers, $currentUserKey;
    $FX = array('states' => $states, 'reports' => $REPORTS, 'rows' => $ROWS);
    $_GET = array_merge(array('short_id' => 'lkrep'), isset($extra['get']) ? $extra['get'] : array());
    $noadm = !empty($extra['noadm']); $allowedUsers = isset($extra['allowed']) ? $extra['allowed'] : array('adminx'); $currentUserKey = $user;
    $lk = array('kind' => 'autofill', 'texts' => $texts);
    if ($jfield !== null) $lk['jfield'] = $jfield;
    $r = penumbraValueLookupTableAllowed($table, !empty($extra['admin']), isset($extra['grants']) ? $extra['grants'] : $G0, $user, '', $lk);
    $noadm = false; $allowedUsers = array('adminx'); $_GET = array();
    return $r;
};
$stOk = array('lkrep' => fx_state(array($PICK, fx_lk('reviewer', $SRC_PEOPLE))));
$tx = array("CONCAT(LNAME, ', ', FNAME)", 'UNITY_ID', '');
A('C-match', $C('viewer1', 'PEOPLE', $tx, 'reviewer', $stOk) === true && $C('owner1', 'PEOPLE', $tx, 'reviewer', $stOk) === true
    && $C('viewer1', 'NC_REPORTING.PEOPLE', $tx, 'reviewer', $stOk) === true);
A('C-texts', $C('viewer1', 'PEOPLE', array('NAME', '', ''), 'reviewer', $stOk) === false && $C('viewer1', 'PEOPLE', array("CONCAT(LNAME, ', ', FNAME)", 'UNITY_ID', '1=1'), 'reviewer', $stOk) === false
    && $C('viewer1', 'PEOPLE', array("CONCAT(LNAME, ', ', FNAME)", '', ''), 'reviewer', $stOk) === false);
A('C-table', $C('viewer1', 'FACULTY', $tx, 'reviewer', $stOk) === false && $C('viewer1', 'PS_PERSONAL_DATA', $tx, 'reviewer', $stOk) === false);
A('C-stranger', $C('stranger', 'PEOPLE', $tx, 'reviewer', $stOk) === false && $C('viewer1', 'PEOPLE', $tx, 'reviewer', $stOk, array('get' => array('short_id' => 'zzz'))) === false
    && $C('viewer1', 'PEOPLE', $tx, 'reviewer', $stOk, array('get' => array('short_id' => ''))) === false);
A('C-admin', $C('adminx', 'PS_PERSONAL_DATA', array('SSN', '', ''), 'nosuch', $stOk, array('admin' => true)) === true);
$stForged = array('lkrep' => array('encrypted' => true, 'content' => 'c2VhbGVk', 'viewOptions' => array('journalEnabled' => true, 'journalFields' => array(fx_lk('reviewer', $SRC_PEOPLE)))));
A('C-enc', $C('viewer1', 'PEOPLE', $tx, 'reviewer', $stForged) === false && $C('owner1', 'PEOPLE', $tx, 'reviewer', $stForged) === false,
    'a sealed state lends nothing to a column it shows in the clear (the owner passes the lock and meets the seal)');
// a jfield lookup that is not confirmed is refused even where a prompt's lookup would pass under 'log': it is never judged as one
A('C-fallthrough-log', $C('viewer1', 'AWARD', array('PI', '', ''), 'reviewer', $stOk, array('noadm' => true, 'allowed' => array('viewer1'), 'get' => array('savedsql' => 'log'))) === false
    && $C('viewer1', 'AWARD', array('PI', '', ''), null, $stOk, array('noadm' => true, 'allowed' => array('viewer1'), 'get' => array('savedsql' => 'log'))) === true,
    'the second call (no jfield, the log stage) is the old rule\'s pass');
$stMeta = array('lkrep' => fx_state(array(fx_lk('mt', 'PENUMBRA_REPORTS.TITLE'))));
A('C-meta', $C('stranger', 'PENUMBRA_REPORTS', array('TITLE', '', ''), 'mt', $stMeta) === false && $C('viewer1', 'PENUMBRA_REPORTS', array('TITLE', '', ''), 'mt', $stMeta) === true
    && $C('stranger', 'PENUMBRA_REPORTS', array('TITLE', '', ''), null, $stMeta) === true, 'the plain picker stays open; a column\'s lookup is confirmed');
// C-hidden (2026-12-21, lookfix): a prompt's own type-ahead (no jfield) on a report whose prompt reads past a leading U+FEFF.
// The page runs that prompt, so its table is lent as the save rule judged it, and only for that prompt's own lookup.
$stHid = array('lkrep' => fx_state(array(), array(), array('query' => $gq("\u{FEFF}"))));
$stPln = array('lkrep' => fx_state(array(), array(), array('query' => $gq(''))));
A('C-hidden', $C('viewer1', 'PEOPLE', array('NAME', '', ''), null, $stHid) === true && $C('viewer1', 'PEOPLE', array('NAME', '', ''), null, $stPln) === true
    && $C('viewer1', 'PEOPLE', array('SSN', '', ''), null, $stHid) === false && $C('stranger', 'PEOPLE', array('NAME', '', ''), null, $stHid) === false);

// D: the save rule's decision
$D = function ($before, $after, $grants) { return penumbraSavedSqlLookupBlocked($before === null ? '' : json_encode($before), json_encode($after), $grants); };
$aP = fx_state(array($PICK, fx_lk('reviewer', $SRC_PEOPLE)));
$blk = array(array('key' => 'reviewer', 'label' => 'Reviewer', 'table' => 'PEOPLE'));
A('D-blocked', $D(null, $aP, $G0) === $blk && $D(fx_state(array($PICK)), $aP, $G0) === $blk, json_encode($D(null, $aP, $G0)));
A('D-covered', $D(null, fx_state(array(fx_lk('reviewer', "FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID"))), $G0) === array(), 'a prompt of the report makes it');
A('D-partial', $D(null, fx_state(array(fx_lk('reviewer', 'FACULTY.SALARY'))), $G0) === array(array('key' => 'reviewer', 'label' => 'Reviewer', 'table' => 'FACULTY'))
    && $D(null, fx_state(array(fx_lk('reviewer', "FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID|SALARY > 0"))), $G0) !== array(), 'the prompt\'s table, not its columns');
A('D-grant', $D(null, $aP, $GP) === array());
A('D-star', $D(null, $aP, $GSTAR) === array());
A('D-unchanged', $D($aP, $aP, $G0) === array());
A('D-trim', $D(fx_state(array(fx_lk('reviewer', ' ' . $SRC_PEOPLE . '  '))), $aP, $G0) === array());
A('D-moved-key', $D(fx_state(array(fx_lk('old', $SRC_PEOPLE, array('label' => 'Old')))), $aP, $G0) === array(), 'the same source under another key is not new');
A('D-changed', $D(fx_state(array(fx_lk('reviewer', 'PEOPLE.NAME'))), $aP, $G0) === $blk);
$encA = array('encrypted' => true, 'content' => 'c2VhbGVk', 'viewOptions' => array('journalEnabled' => true, 'journalFields' => array(fx_lk('reviewer', $SRC_PEOPLE))));
A('D-enc-after', $D(null, $encA, $G0) === array(), 'its lookups cannot run (7.3)');
A('D-enc-before', $D($encA, $aP, $G0) === $blk, 'a sealed state before has no readable sources: every one is new');
A('D-name', $D(null, fx_state(array(fx_lk('reviewer', "PEOPLE.NAME|DEPT = '{dept}'"))), $G0) === array(), 'TL7: never runs, not judged');
$long2 = 'PEOPLE.NAME|NAME = \'' . str_repeat('x', 1000 - 21) . '\'';
A('D-long', $D(null, fx_state(array(fx_lk('reviewer', $long2 . 'x'))), $G0) === array() && $D(null, fx_state(array(fx_lk('reviewer', $long2))), $G0) === $blk);
A('D-bad', $D(null, fx_state(array(fx_lk('reviewer', 'NOTASOURCE'), fx_lk('r2', ''), array('key' => 'r3', 'type' => 'lookup'))), $G0) === array());
A('D-types', $D(null, fx_state(array($PICK, array('key' => 'd', 'type' => 'date', 'label' => 'D', 'source' => 'PEOPLE.NAME'),
    array('key' => 't', 'type' => 'text', 'label' => 'T', 'source' => 'PEOPLE.NAME'))), $G0) === array(), 'only a lookup has a source');
A('D-label', $D(null, fx_state(array(fx_lk('reviewer', $SRC_PEOPLE, array('label' => '')))), $G0)[0]['label'] === 'Reviewer'
    && $D(null, fx_state(array(fx_lk('reviewer', $SRC_PEOPLE, array('label' => ' Approver ')))), $G0)[0]['label'] === 'Approver');
A('D-norm', $D(null, fx_state(array(fx_lk('reviewer', 'NC_REPORTING.PEOPLE.NAME'))), $G0) === $blk && $D(null, fx_state(array(fx_lk('reviewer', 'nc_reporting.people.NAME'))), $GP) === array());
$six = array(); for ($i = 1; $i <= 6; $i++) $six[] = fx_lk('lk' . $i, 'PEOPLE.NAME');
A('D-all', count($D(null, fx_state($six), $G0)) === 6, 'every entry, not only the four a page shows');
A('D-noquery', $D(null, array('viewOptions' => array('journalEnabled' => true, 'journalFields' => array(fx_lk('reviewer', "FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID")))), $G0)
    === array(array('key' => 'reviewer', 'label' => 'Reviewer', 'table' => 'FACULTY')), 'no SQL, no prompt to make it');
A('D-garbage', $D(null, 'x', $G0) === array() && penumbraSavedSqlLookupBlocked('', '{', $G0) === array() && penumbraSavedSqlLookupBlocked('{', json_encode($aP), $G0) === $blk);
$two = array(array('key' => 'reviewer', 'label' => 'Reviewer', 'table' => 'PEOPLE'), array('key' => 'r2', 'label' => 'Second', 'table' => 'FACULTY'));
A('D-msg1', penumbraSavedSqlLookupMessage($blk) === "The Reviewer lookup reads PEOPLE, which your SQL grants do not cover. Use one of the report's prompts. Nothing was saved.",
    penumbraSavedSqlLookupMessage($blk));
A('D-msg2', penumbraSavedSqlLookupMessage($two) === "The Reviewer lookup reads PEOPLE, which your SQL grants do not cover. Use one of the report's prompts. So do 1 more of its lookup columns. Nothing was saved.",
    penumbraSavedSqlLookupMessage($two));
A('D-log', penumbraSavedSqlLookupLog($two) === 'lookups=reviewer=PEOPLE,r2=FACULTY', penumbraSavedSqlLookupLog($two));
// D-hidden (2026-12-21, lookfix): the review's case. SQL that reads only DUAL, a prompt on PEOPLE behind a leading NUL /
// U+FEFF / U+00A0 / U+2028 / U+3000, and a Lookup column over PEOPLE, saved by an editor with no SQL grant. Before, the SQL
// rule saw only DUAL and the lookup rule counted the prompt: saved. Now the SQL rule sees PEOPLE (the shared reader), and
// the lookup rule counts the prompt only over a table the SQL rule sees (the second lock): either layer alone refuses it
// (mutants lf-tags, lf-sqlsaw, lf-both).
$dHid = function ($c, $grants) use ($gq) {
    $st = json_encode(fx_state(array(fx_lk('reviewer', 'PEOPLE.NAME')), array(), array('query' => $gq($c))));
    return array(array_values(penumbraSavedSqlOwnSqlBlocked('', $st, $grants)), penumbraSavedSqlLookupBlocked('', $st, $grants));
};
$dW = array(); $dSql = true; $dRef = true; $dGr = true;
foreach (array('plain' => '') + $HID as $hn => $hc) {
    list($s0, $l0) = $dHid($hc, $G0);
    list($s1, $l1) = $dHid($hc, $GP);
    if ($s0 !== array('PEOPLE')) { $dSql = false; $dW[] = $hn . ': the SQL rule gave ' . json_encode($s0); }
    if (!$s0 && !$l0) { $dRef = false; $dW[] = $hn . ': both rules passed it'; }
    if ($s1 !== array() || $l1 !== array()) { $dGr = false; $dW[] = $hn . ' with a PEOPLE grant: ' . json_encode(array($s1, $l1)); }
}
A('D-hidden-sql', $dSql, implode('; ', $dW));
A('D-hidden-refused', $dRef, implode('; ', $dW));
A('D-hidden-granted', $dGr, implode('; ', $dW));

// E / N: the endpoint, one child process a run
$runs = array();
foreach (array_keys(endpoint_scenarios()) as $sn) {
    list($rc, $out) = run_self(array('--child', $sn, '--work', $work, '--app', $app), $work . '/child_err.txt');
    $j = json_decode(trim($out), true);
    if (!is_array($j) || !isset($j['code'])) $j = array('code' => -1, 'body' => '', 'sql' => array(), 'binds' => array(), 'clob' => array(), 'range' => false,
        'crash' => trim($out) . ' ' . trim((string)@file_get_contents($work . '/child_err.txt')));
    $runs[$sn] = $j;
}
$GONE = 'This lookup column is not available on this report now. Reload the page.';
$af = function ($r) { return array_values(array_filter((array)$r['sql'], function ($s) { return stripos($s, 'SELECT DISTINCT') !== false; })); };
$say = function ($r) use ($af) { return 'code ' . $r['code'] . ' body ' . substr((string)$r['body'], 0, 200) . ' sql ' . json_encode($af($r)) . (isset($r['crash']) ? ' CRASH ' . substr($r['crash'], 0, 300) : ''); };
$gone = function ($sn) use ($runs, $GONE, $af, $say) {
    $r = $runs[$sn];
    A('E-' . $sn, $r['code'] === 404 && json_decode($r['body'], true) === array('error' => $GONE) && !$af($r), $say($r));
};
$okSql = "SELECT DISTINCT CONCAT(LNAME, ', ', FNAME) AS label, UNITY_ID AS value FROM PEOPLE WHERE ";
$r = $runs['ok'];
A('E-ok', $r['code'] === 200 && count($af($r)) === 1 && strpos($af($r)[0], $okSql) === 0 && substr($af($r)[0], -38) === 'ORDER BY 1 FETCH FIRST 10000 ROWS ONLY'
    && json_decode($r['body'], true) === array(array('label' => 'Smith, Jane', 'value' => '001234'), array('label' => 'Smith, John', 'value' => '004321'),
        array('label' => 'Smith, John', 'value' => '009999'))
    && in_array(array(':term_0_', '%SMI%'), $r['binds'], true), $say($r));
$r = $runs['params'];
A('E-params', $r['code'] === 200 && !$r['range'] && count($af($r)) === 1 && strpos($af($r)[0], $okSql) === 0
    && stripos(implode(' ', $af($r)), 'PS_PERSONAL_DATA') === false && stripos(implode(' ', $af($r)), 'SSN') === false && stripos(implode(' ', $af($r)), 'EMPLID') === false
    && stripos(implode(' ', $af($r)), '1=1') === false, 'the page\'s parameters ran: ' . $say($r));
foreach (array('unknown', 'notlookup', 'stranger', 'stranger-hostile', 'meta-stranger', 'meta-name-stranger', 'encrypted', 'journal-off',
               'name-token', 'fifth', 'toggle-key', 'no-sid', 'no-report', 'key-shape', 'jfield-array', 'jfield-empty', 'locked') as $sn) $gone($sn);
$r = $runs['db-fail'];
A('E-db-fail', $r['code'] === 500 && json_decode($r['body'], true) === array('error' => 'A database error occurred.') && !$af($r),
    'the report could not be read: a database error, not "Reload the page" for a column that is still there: ' . $say($r));
foreach (array('exec', 'read', 'confirm') as $sn) {   // (2026-12-23, ntsweep)
    $r = $runs['db-fail-' . $sn];
    A('E-db-fail-' . $sn, $r['code'] === 500 && json_decode($r['body'], true) === array('error' => 'A database error occurred.') && !$af($r), $say($r));
}
$r = $runs['viewer-hostile'];
A('E-viewer-hostile', $r['code'] === 400 && json_decode($r['body'], true) === array('error' => 'Disallowed function in expression: DBMS_XMLGEN') && !$af($r), $say($r));
$r = $runs['hostile-cond'];
A('E-hostile-cond', $r['code'] === 400 && json_decode($r['body'], true) === array('error' => 'Disallowed SQL keywords in condition.') && !$af($r), $say($r));
$r = $runs['system'];
A('E-system', $r['code'] === 400 && json_decode($r['body'], true) === array('error' => 'System tables are not allowed.') && !$af($r), $say($r));
$r = $runs['meta'];
A('E-meta', $r['code'] === 403 && json_decode($r['body'], true) === array('error' => 'Access Denied: only the name columns of this table can be looked up.') && !$af($r), $say($r));
$r = $runs['meta-name'];
A('E-meta-name', $r['code'] === 200 && count($af($r)) === 1 && strpos($af($r)[0], 'SELECT DISTINCT TITLE FROM PENUMBRA_REPORTS WHERE ') === 0
    && json_decode($r['body'], true) === array('Awards by PI'), $say($r));
$r = $runs['fourth'];
A('E-fourth', $r['code'] === 200 && count($af($r)) === 1 && strpos($af($r)[0], 'SELECT DISTINCT NAME FROM PEOPLE WHERE ') === 0, $say($r));
foreach (array('admin', 'owner', 'granted') as $sn) {
    $r = $runs[$sn];
    A('E-' . $sn, $r['code'] === 200 && count($af($r)) === 1 && strpos($af($r)[0], $okSql) === 0 && count(json_decode($r['body'], true)) === 3, $say($r));
}
$r = $runs['signedout'];
A('E-signedout', $r['code'] === 403 && json_decode($r['body'], true) === array('error' => 'Access Denied.') && !$r['clob'], $say($r));
$r = $runs['strings'];
A('E-strings', $r['code'] === 200 && json_decode($r['body'], true) === array('Smith, Jane', 'Doe, Pat') && strpos($af($r)[0], 'SELECT DISTINCT NAME FROM PEOPLE WHERE ') === 0, $say($r));
$r = $runs['cond-bound'];
A('E-cond-bound', $r['code'] === 200 && count($af($r)) === 1 && preg_match('/ AND \(STATUS = :cnd_1_\) ORDER BY 1/', $af($r)[0]) && in_array(array(':cnd_1_', 'A'), $r['binds'], true),
    $say($r) . ' binds ' . json_encode($r['binds']));
// (2026-12-23, ntsweep) an OR belongs to the source's condition: without the parentheses every 'B' was listed, whatever was typed
$r = $runs['cond-or'];
A('E-cond-or', $r['code'] === 200 && count($af($r)) === 1 && preg_match('/ AND \(STATUS = :cnd_1_ OR STATUS = :cnd_2_\) ORDER BY 1/', $af($r)[0])
    && in_array(array(':cnd_1_', 'A'), $r['binds'], true) && in_array(array(':cnd_2_', 'B'), $r['binds'], true), $say($r) . ' binds ' . json_encode($r['binds']));
$r = $runs['cond-chars'];
A('E-cond-chars', $r['code'] === 200 && count($af($r)) === 1 && preg_match('/ AND \(GRP = :cnd_1_ AND STATUS = :cnd_2_\) ORDER BY 1/', $af($r)[0])
    && in_array(array(':cnd_1_', "Arts & Sciences / Caf\u{00E9}"), $r['binds'], true) && in_array(array(':cnd_2_', 'A;B'), $r['binds'], true), $say($r) . ' binds ' . json_encode($r['binds']));
$r = $runs['cond-outside'];
A('E-cond-outside', $r['code'] === 400 && !$af($r), 'the list still holds outside the quotes: ' . $say($r));
// (2026-12-30, condwords) the condition is one condition: only UNION was refused, and the second query's table was never judged
foreach (array('cond-second-intersect' => 'E', 'cond-second-minus' => 'E', 'cond-second-except' => 'E', 'n-cond-second' => 'N') as $sn => $pre) {
    $r = $runs[$sn];
    A($pre . '-' . preg_replace('/^n-/', '', $sn), $r['code'] === 400 && json_decode($r['body'], true) === array('error' => 'Disallowed SQL keywords in condition.') && !$af($r), $say($r));
}
$r = $runs['cond-words'];
A('E-cond-words', $r['code'] === 200 && count($af($r)) === 1
    && preg_match('/ AND \(KIND = :cnd_1_ AND SELECTED = :cnd_2_ AND EXCEPT_FLAG = :cnd_3_ AND EXTRACT\(YEAR FROM START_DATE\) = 2026\) ORDER BY 1/', $af($r)[0])
    && in_array(array(':cnd_1_', 'Minus select'), $r['binds'], true), 'quoted words, longer names and EXTRACT(.. FROM ..) stay: ' . $say($r));
// ...and every function name of an expression is judged, whole: one with a digit was not seen, of a dotted one only the last part
foreach (array('expr-digit' => ': X1', 'expr-dotted' => ': .UPPER', 'expr-dotted-space' => ': .UPPER', 'expr-noparen' => '.') as $sn => $nm) {
    $r = $runs[$sn];
    A('E-' . $sn, $r['code'] === 400 && json_decode($r['body'], true) === array('error' => 'Disallowed function in expression' . $nm) && !$af($r), $say($r));
}
$r = $runs['expr-ok'];
A('E-expr-ok', $r['code'] === 200 && count($af($r)) === 1 && strpos($af($r)[0], "SELECT DISTINCT CONCAT(NVL2(PEOPLE.LNAME, LNAME, 'no. 2'), CAST(UNITY_ID AS VARCHAR2(20)), CAST(FNAME AS nvarchar2 (20))) AS label, UNITY_ID AS value FROM PEOPLE WHERE ") === 0,
    'NVL2, a dotted column and the VARCHAR2 types stay: ' . $say($r));
$r = $runs['n-prompt'];
A('N-prompt', $r['code'] === 200 && count($af($r)) === 1 && strpos($af($r)[0], "SELECT DISTINCT CONCAT(LNAME, ', ', FNAME) AS label, UNITY_ID AS value FROM FACULTY WHERE ") === 0, $say($r));
$r = $runs['n-lookup-table'];
A('N-lookup-table', $r['code'] === 403 && json_decode($r['body'], true) === array('error' => 'Access Denied: this table is not in your report or grant scope.') && !$af($r),
    'a column\'s table is lent only to the column: ' . $say($r));
$r = $runs['n-own-grant'];
A('N-own-grant', $r['code'] === 200 && count($af($r)) === 1 && strpos($af($r)[0], 'SELECT DISTINCT NAME FROM PEOPLE WHERE ') === 0, $say($r));
A('E-reads', count(array_filter($runs['ok']['clob'], function ($c) { return $c === 'PENUMBRA_REPORTS.STATE_DATA:lkrep'; })) === 2,
    'the state is read twice (the source, the confirmation), not three times: ' . json_encode($runs['ok']['clob']));

// (2026-12-30, lkbounds) the search text's own limits, asked once the column is confirmed for this caller
$short = array('error' => 'Type at least 3 characters to search.');
foreach (array('term-empty', 'term-missing', 'term-array', 'term-two', 'term-spaces', 'term-notutf8') as $sn) {
    $r = $runs[$sn]; A('E-' . $sn, $r['code'] === 400 && json_decode($r['body'], true) === $short && !$af($r), $say($r));
}
$r = $runs['term-501']; A('E-term-501', $r['code'] === 400 && json_decode($r['body'], true) === array('error' => 'A search holds at most 500 characters.') && !$af($r), $say($r));
$gone('term-short-gone');
foreach (array('term-500' => '%' . str_repeat('E', 500) . '%', 'term-emoji' => "%A\u{1f44d}%") as $sn => $want) {
    $r = $runs[$sn]; A('E-' . $sn, $r['code'] === 200 && count($af($r)) === 1 && in_array(array(':term_0_', $want), $r['binds'], true), $say($r));
}
$r = $runs['term-wild'];
A('E-term-wild', $r['code'] === 200 && in_array(array(':term_0_', '%!%!%!%%'), $r['binds'], true) && in_array(array(':term_1_', '%S!_I%'), $r['binds'], true)
    && substr_count($af($r)[0], " LIKE :term_0_ ESCAPE '!' AND ") === 1 && substr_count($af($r)[0], " LIKE :term_1_ ESCAPE '!'") === 1, json_encode($r['binds']) . ' ' . $say($r));
$r = $runs['n-term-empty']; A('N-term-empty', $r['code'] === 200 && count(json_decode($r['body'], true)) === 3 && count($af($r)) === 1 && strpos($af($r)[0], 'LIKE') === false, $say($r));
$r = $runs['n-term-two']; A('N-term-two', $r['code'] === 200 && in_array(array(':term_0_', '%SM%'), $r['binds'], true), $say($r));
$r = $runs['n-term-array']; A('N-term-array', $r['code'] === 200 && is_array(json_decode($r['body'], true)) && strpos($r['body'], 'Array') === false && strpos(implode(' ', $af($r)), 'LIKE') === false, $say($r));

// F: the callers (source pins: where the rule is asked)
$ss = str_replace("\r\n", "\n", (string)file_get_contents($app . '/save_server_state.php'));
$rs = str_replace("\r\n", "\n", (string)file_get_contents($app . '/restore_server_report.php'));
$at = function ($hay, $needle) { $p = strpos($hay, $needle); return $p === false ? -1 : $p; };
$u0 = $at($ss, "if (!\$isAdmin) {\n                \$existingReportTables = penumbraExtractReportTables(\$before_state_data);");
$u1 = $at($ss, "penumbraSavedSqlOwnSqlBlocked(is_string(\$before_state_data) ? \$before_state_data : '', \$state_data_json, \$userGrants);");
$u2 = $at($ss, "\$pnbSsLk = penumbraSavedSqlLookupBlocked(is_string(\$before_state_data) ? \$before_state_data : '', \$state_data_json, \$userGrants);");
$u3 = $at($ss, "\$oosTables = penumbraTablesOutOfScope(\$userGrants, \$newReportTables, \$existingReportTables);");
$uSeg = ($u2 >= 0 && $u3 > $u2) ? substr($ss, $u2, $u3 - $u2) : '';
A('F-save-update', $u0 >= 0 && $u0 < $u1 && $u1 < $u2 && $u2 < $u3
    && strpos($uSeg, "if (penumbraSavedSqlMode() === 'enforce') {") !== false && strpos($uSeg, "'action' => 'overwrite_lookup'") !== false
    && strpos($uSeg, 'throw new Exception(penumbraSavedSqlLookupMessage($pnbSsLk));') !== false && strpos($uSeg, "error_log('PENUMBRA SAVEDSQL would refuse lookup field:") !== false,
    'an editor\'s save over a report: beside the SQL rule, before the scope check and any write');
$c0 = $at($ss, "\$oosTables = penumbraTablesOutOfScope(\$userGrants, \$newReportTables);");
$c1 = $at($ss, "\$pnbSsLk = penumbraSavedSqlLookupBlocked('', \$state_data_json, \$userGrants);");
$c2 = $at($ss, '(2026-11-14, savegone)');
$cSeg = ($c1 >= 0 && $c2 > $c1) ? substr($ss, $c1, $c2 - $c1) : '';
A('F-save-create', $c0 >= 0 && $c0 < $c1 && $c1 < $c2 && strpos(substr($ss, $c0, $c1 - $c0), "if (penumbraSavedSqlMode() !== 'off') {") !== false
    && strpos($cSeg, "'action' => 'create_lookup'") !== false && strpos($cSeg, 'throw new Exception(penumbraSavedSqlLookupMessage($pnbSsLk));') !== false,
    'a new report: every source is new');
$r1 = $at($rs, "penumbraSavedSqlOwnSqlBlocked(is_string(\$before_state_clob) ? \$before_state_clob : '', (string)\$state_data, \$userGrants);");
$r2 = $at($rs, "\$pnbSsLk = penumbraSavedSqlLookupBlocked(is_string(\$before_state_clob) ? \$before_state_clob : '', (string)\$state_data, \$userGrants);");
$r3 = $at($rs, "\$oosTables = penumbraTablesOutOfScope(\$userGrants, \$restoreTables, \$existingTables);");
$rSeg = ($r2 >= 0 && $r3 > $r2) ? substr($rs, $r2, $r3 - $r2) : '';
A('F-restore-update', $r1 >= 0 && $r1 < $r2 && $r2 < $r3 && strpos($rSeg, "'action' => 'restore_lookup'") !== false
    && strpos($rSeg, "throw new Exception('That version has a lookup column of its own. ' . penumbraSavedSqlLookupMessage(\$pnbSsLk));") !== false);
$k0 = $at($rs, "if (!\$pnbSameAsDeleted && penumbraSavedSqlMode() !== 'off') {");
$k1 = $at($rs, "\$pnbSsLk = penumbraSavedSqlLookupBlocked('', (string)\$state_data, \$userGrants);");
$kSeg = $k1 >= 0 ? substr($rs, $k1, 900) : '';
A('F-restore-create', $k0 >= 0 && $k0 < $k1 && $k1 - $k0 < 2000 && strpos($kSeg, "'action' => 'restore_create_lookup'") !== false
    && strpos($kSeg, "throw new Exception('That is not the deleted report as it was. ' . penumbraSavedSqlLookupMessage(\$pnbSsLk));") !== false,
    'an undelete that is not the deleted report as it was');

if ($control) A('Z-control', false, 'this assert is false on purpose: the suite can go red');
rm_tree($work);
if ($listOnly) { echo implode("\n", $reds) . ($reds ? "\n" : ''); exit(0); }
echo "\nTOTAL pass=$pass fail=$fail\n";
echo ($fail === 0 ? "RESULT: GREEN\n" : "RESULT: RED\n");
exit($fail === 0 ? 0 : 1);
