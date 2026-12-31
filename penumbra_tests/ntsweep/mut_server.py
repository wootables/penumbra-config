# The server fixes of patch_after / patch_review / patch_setup / patch_late / patch_ints / patch_opts, taken away one at a time (ntsweep, 2026-12-23): the
# test beside each must go red, and exactly the checks named.   py -3 mut_server.py <build> [name,name] [--show]
import os, re, shutil, subprocess, sys, threading, queue
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.environ.get('NT_OUT') or __import__('tempfile').mkdtemp(prefix='pnb_nt_'); sys.stdout.reconfigure(encoding='utf-8')
PHPD = (os.environ.get('NT_PHP') or r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra')
PHP = [os.path.join(PHPD, 'php.exe'), '-n', '-d', 'extension_dir=' + os.path.join(PHPD, 'ext').replace('\\', '/'), '-d', 'extension=mbstring']
a = [x for x in sys.argv[1:] if not x.startswith('--')]; show = '--show' in sys.argv
build = os.path.abspath(a[0]); only = a[1].split(',') if len(a) > 1 else None
R, J, S, X, P, G, L = 'restore_server_report.php', 'manage_journal.php', 'schedule_runner.php', 'journal_export.php', 'penumbra_search.php', 'get_autofill_values.php', 'shared_logic.php'
MJ, SB, I = 'js/main.js', 'js/search_builder.js', 'index.php'
M = {
 'pv-asked': (R, "if (is_array($pnbNew)) {   // (2026-12-23, ntsweep)", "if (!$pnbEncNew && is_array($pnbNew)) {   // (2026-12-23, ntsweep)", 'after', 'PV-on PV-unsaid PV-both PV-off'),
 'typed-none': (S, "    if (!is_array($jt) || !is_array($rowData)) return array();\n    $out = array();", "    return array();\n    $out = array();", 'words', 'W-count W-markup W-lookup-id W-not W-hidden W-notes'),
 'typed-hidden': (S, "foreach (array_keys((array)$GLOBALS['penumbra_jrn_hidden']['names']) as $h) unset($names[strtoupper((string)$h)]);", "", 'words', 'W-hidden'),
 'typed-notes': (S, "if (isset($jt['notesSearch']) && function_exists('journalExportNotesSearchValues')) {\n        $nv = journalExportNotesSearchValues($jt, $rowData);\n        foreach", "if (false) {\n        $nv = array();\n        foreach", 'words', 'W-notes'),
 'typed-neg': (S, "$anyMatch = _cf_test_condition(($_gt[1] && $posOp === '=') ? 'contains' : $posOp, $part['value'], $_gt[0], $upper);", "", 'words', 'W-not W-notes'),
 'go-cmp': (S, "(get_custom_sort_comparator($customSortOrders, $key) ?: penumbra_sched_text_group_cmp($key));", "get_custom_sort_comparator($customSortOrders, $key);", 'late', 'GO-text GO-desc GO-first GO-lookup GO-second-level GO-signs'),
 'go-blank': (S, "        if ($ba !== $bb) return $ba ? 1 : -1;\n        // as typed: the labels", "        // as typed: the labels", 'late', 'GO-text GO-desc GO-first GO-lookup GO-second-level GO-signs'),
 'go-decode': (S, "return pvsw2_compare_values(pvsw2_val_info(html_entity_decode((string)$a, ENT_QUOTES, 'UTF-8')), pvsw2_val_info(html_entity_decode((string)$b, ENT_QUOTES, 'UTF-8')));", "return pvsw2_compare_values(pvsw2_val_info((string)$a), pvsw2_val_info((string)$b));", 'late', 'GO-signs'),
 'wc-ignored': (S, "                if ($bang !== '') continue;\n                $to = $w;", "                $to = $w;", 'late', ''),
 'wc-toggle': (X, "$u = $ign ? journalUpperKey($to !== null ? $to : $s) : journalWatchedColOf($s, $resolver);", "$u = journalWatchedColOf($s, $resolver);", 'late', 'WC-seen WC-seen'),
 'wc-field': (X, "if (!$ign && !isset($fields[$u]) && function_exists('journalWatchedColOf'))", "if (!isset($fields[$u]) && function_exists('journalWatchedColOf'))", 'late', ' '.join(['WC-seen'] * 6)),
 'xl-units': (S, "    $u = $n + preg_match_all('/[\\xF0-\\xF4]/', $s);\n", "    $u = $n;\n", 'late', 'XL-emoji'),
 'gone-off': (X, "            if (function_exists('journalGoneCols')) journalGoneCols(journalUnreadNames($vo, $existingCols, array('toggles', 'fields', 'notes')));   // (ntsweep)\n            return null;", "            return null;", 'gone', 'GN-journal-off-said GN-said'),
 'gone-keys': (X, "        if (empty($keyCols) && function_exists('journalGoneCols')) journalGoneCols(", "        if (false) journalGoneCols(", 'gone', 'GN-no-key-saved-said'),
 'pr-name': (G, "if (preg_match('/\\{[a-zA-Z0-9_-]+\\}/', $condition, $pnbTok)) {", "if (false) {", 'prompt', 'PC-token'),
 'pr-date': (G, "        if (!$isMssql) $condition = preg_replace(\"/\\bDATE\\s*'(\\d{4}-\\d{2}-\\d{2})'/i\", \"TO_DATE('$1','YYYY-MM-DD')\", $condition);\n", "", 'prompt', 'PC-date'),
 'pr-words': (G, "GRANT|REVOKE|INTO)\\b/i', $pnbCondBare)) {", "GRANT|REVOKE|INTO)\\b/i', $condition)) {", 'prompt', 'PC-text-grant PC-text-words PC-text-select PC-words-in-names'),   # (2026-12-30, condwords) SELECT too
 'pr-second': (G, "'/\\b(SELECT|INTERSECT|MINUS|EXCEPT|UNION|", "'/\\b(UNION|", 'prompt', 'PC-refused-intersect PC-refused-minus PC-refused-except'),
 'rg-second': (L, "'/\\b(SELECT|INTERSECT|MINUS|EXCEPT|UNION|", "'/\\b(UNION|", 'prompt', 'PR-range-refused-intersect PR-range-refused-minus PR-range-refused-except'),
 'pr-stacked': (G, "if ($isMssql && (!function_exists('penumbraSqlStackedStatement')", "if (false && (!function_exists('penumbraSqlStackedStatement')", 'prompt', 'PC-refused-mssql-print PC-refused-mssql-set'),
 'rg-stacked': (L, "if ($isMssql && (!function_exists('penumbraSqlStackedStatement')", "if (false && (!function_exists('penumbraSqlStackedStatement')", 'prompt', 'PR-range-refused-mssql-print PR-range-refused-mssql-set'),
 'pr-dash': (G, "if (preg_match('/--|\\/\\*/', $pnbCondBare)) {", "if (preg_match('/--|\\/\\*/', $condition)) {", 'prompt', 'PC-text-dashes'),
 'rg-name': (L, "        if (preg_match('/\\{[a-zA-Z0-9_-]+\\}/', $condition)) return null;\n", "", 'prompt', 'PR-range-token'),
 'rg-date': (L, "        if (!$isMssql) $condition = preg_replace(\"/\\bDATE\\s*'(\\d{4}-\\d{2}-\\d{2})'/i\", \"TO_DATE('$1','YYYY-MM-DD')\", $condition);\n", "", 'prompt', 'PR-range'),
 'rg-words': (L, "GRANT|REVOKE|INTO)\\b/i', $condBare)) return null;", "GRANT|REVOKE|INTO)\\b/i', $condition)) return null;", 'prompt', 'PR-range-words-in-names PR-range'),
 'rt-pick': (R, "$d['type'] === 'pick' ? '' : ' set'", "' set'", 'restoretasks', 'RT-who-when'),
 # what is read again once a note's file is stored (add): its thread deleted, also one of the whole report's; the thread's key; a Shared note there
 'n8-root': (J, "if (empty($rkNow)) {", "if (false) {", 'srvnotes', 'N8-thread-deleted N8-thread-deleted-late N8-report-thread 0-php'),
 'n8-report': (J, "if ($reply_root !== null) {\n                        $rootNow", "if ($reply_root !== null && $scope === 'row') {\n                        $rootNow", 'srvnotes', 'N8-report-thread'),
 'n8-follow': (J, "$insertCols['ROW_KEY'] = $row_key = utf8ize((string)$rkNow[0]['ROW_KEY']);", ";", 'srvnotes', 'N8-reply-follows'),
 'n8-shared': (J, "if ($now) { @oci_rollback($ociF); journalSharedConflict(", "if (false) { @oci_rollback($ociF); journalSharedConflict(", 'srvnotes', 'N8-shared-meanwhile N8-shared-since'),
 'n8-flags': (J, "journalNoteColShared($report, $note_col, true)", "journalNoteColShared($report, $note_col)", 'srvnotes', 'N8-shared-since N8-shared-no-more'),
 'n8-flags-read': (J, "    if (!$fresh && isset($cache[$id])) return $cache[$id];", "    if (isset($cache[$id])) return $cache[$id];", 'ints', 'FL FL'),
 'l2-apos': (P, "|[A-Za-z0-9\\x80-\\xff]\\')|", ")|", 'late2', ''),
 'l2-empty': (P, "'/^([\\'\"]?)empty\\\\1$/iD'", "'/^empty$/iD'", 'late2', ''),
 'l2-old': (P, "$exact = preg_match('#^//(.+)//$#sD', $want, $xm) === 1;", "$exact = false;", 'late2', ''),
 # a quote or a pattern right behind an opening parenthesis: the server's filter, the schedules' conditions, the page's filter, the strip and the dashboards, the builder
 'p2-server': (P, "    if (preg_match('#\\((?:[\"\\']|!?/)#', $query)) {", "    if (false) {", 'late2', ''),
 'p2-value': (P, "|(?:[=<>]|\\b(?:eq|ne|gt|lt|contains))\\s*\\(+)|(^|\\s)", ")|(^|\\s)", 'late2', ''),
 'p2-sched': (S, "    if (preg_match('#\\((?:[\"\\']|!?/)#', $conditionStr)) {", "    if (false) {", 'late', ' '.join(['FC-paren'] * 6)),
 'p2-sched-slash': (S, ["$)|!?/(?:\\\\\\\\/|[^/])+/[iI]?|\"[^\"]*\"|\\'[^\\']*\\'|[A-Za-z0-9\\x80-\\xff]\\')|(>=", "    preg_match_all('#\\{[^}]+\\}|//.*?//(?=[\\s)]|$)|"],
                    ["$|[^$])|!?/(?:\\\\\\\\/|[^/])+/[iI]?|\"[^\"]*\"|\\'[^\\']*\\'|[A-Za-z0-9\\x80-\\xff]\\')|(>=", "    preg_match_all('#\\{[^}]+\\}|//.*?//|"], 'late', ' '.join(['FC-paren'] * 3)),
 'p2-sched-apos': (S, "|[A-Za-z0-9\\x80-\\xff]\\')|(>=|<=", ")|(>=|<=", 'late', ' '.join(['FC-apos'] * 5)),
 'p2-page': ('js/main.js', "        if (/\\((?:[\"']|!?\\/)/.test(query)) {", "        if (false) {", 'late2js', ''),
 'p2-strip-paren': ('js/penumbra_tiles.js', "(?=\\))|\\(+(?=[\"']|!?\\/)|\\S+/g;", "(?=\\))|\\S+/g;", 'late2js', 'strip'),
 'p2-strip-slash': ('js/penumbra_tiles.js', ["    var SPLIT_PROTECT = /(\\/\\/.*?\\/\\/(?=[\\s)]|$)|", "    var SPLIT_TOKEN = /\\{[^}]+\\}|\\/\\/.*?\\/\\/(?=[\\s)]|$)|"], ["    var SPLIT_PROTECT = /(\\/\\/.*?\\/\\/|", "    var SPLIT_TOKEN = /\\{[^}]+\\}|\\/\\/.*?\\/\\/|"], 'late2js', 'strip'),
 'p2-strip-apos': ('js/penumbra_tiles.js', "|[A-Za-z0-9\\u0080-\\uffff]')|(>=", ")|(>=", 'late2js', 'strip'),
 'p2-rows': ('js/search_builder.js', "            '\\\\/\\\\/.*?\\\\/\\\\/(?=[\\\\s)]|$)' +", "            '\\\\/\\\\/.*?\\\\/\\\\/' +", 'late2js', 'rows'),
 # ---- the reader of skip conditions (_custcond_kind .. _custcond_words, schedule_runner.php): t_ints.php AP skip, SK ----
 'cr-bare': (S, "return $v['k'] === 'is' ? $v['v'] : abs($v['v']) > $v['e'];", "return $v['k'] === 'is' ? $v['v'] : true;", 'ints', '{SK SC AP PC OP}'),
 'cr-is-is': (S, "$op = $a['k'] === 'is' ? null : _custcond_take(", "$op = _custcond_take(", 'ints', 'SK'),
 'cr-fixed': (S, "($fn === 'fixed' ? 2 : 0)", "0", 'ints', 'SK SK'),
 'cr-round-pct': (S, "_custcond_num($v['v'] < 0 ? -$n : $n, $v['pct']);", "_custcond_num($v['v'] < 0 ? -$n : $n);", 'ints', 'SK'),
 'cr-floor-near': (S, "$n = abs($v['v'] - round($v['v'])) <= $v['e'] ? round($v['v']) : $v['v'];", "$n = $v['v'];", 'ints', 'SK SK'),
 'cr-floor-ceil': (S, "($fn === 'floor' ? floor($n) : ceil($n))", "floor($n)", 'ints', 'SK'),
 'cr-abs-pct': (S, "ceil($n)), $v['pct'], $fn", "ceil($n)), false, $fn", 'ints', '{SK SC AP PC OP}'),
 'cr-today-days': (S, "(int)date('j') + (int)preg_replace('/\\s+/', '', (string)$days)", "(int)date('j')", 'ints', ' '.join(['SK'] * 4)),
 'cr-day-gran': (S, "        if (!$d || $d['gran'] !== 'day') _custcond_no();\n", "", 'ints', '{SK SC AP PC OP}'),
 'cr-calc-off-plus': (S, ": $off + $o);\n", ": 0);\n", 'ints', '{SK SC AP PC OP}'),
 'cr-none-quoted': (S, "$any = '\"[^\"]*\"|' . ($c->way", "$any = ($c->way", 'ints', 'SK SK'),
 'cr-nothing': (S, "    if ($want === '') _custcond_no();\n", "", 'ints', 'SK'),
 'cr-unit': (S, "        $unit = pow(10, $cells['dec']);\n", "        $unit = 1;\n", 'ints', '{SK SC AP PC OP}'),
 'cr-and-or': (S, "        if ($word !== null && strcasecmp($next, $word) !== 0) _custcond_no();", "        ", 'ints', 'SK'),
 'cr-or': (S, "$word === 'and' ? $met[$i] && $is : $met[$i] || $is;", "$met[$i] && $is;", 'ints', '{SK SC AP PC OP}'),
 'cr-quoted-name': (S, "|\"([^\"{}]*)\"' . $end . '|\\'([^\\'{}]*)\\'' . $end . ')'", ")'", 'ints', '{SK SC AP PC OP}'),
 'cr-codes': (S, "html_entity_decode($s, ENT_QUOTES | ENT_HTML5, 'UTF-8')", "$s", 'ints', '{SK SC AP PC OP}'),
 'cr-cell-long': (S, " && strlen(preg_replace('/\\D/', '', $s)) < 16)", ")", 'ints', 'SK'),
 'cr-cell-odd': (S, "$o[preg_match('/\\d/', $s) ? 'odd' : 'word']++;", "$o['word']++;", 'ints', '{SK SC AP PC OP}'),
 'cr-toggle-not': (S, "$met[$i] = ($s === '1') === ($on !== $not);", "$met[$i] = ($s === '1') === $on;", 'ints', 'SK'),
 'cr-toggle-word': (S, "        if ($on === null) _custcond_no();\n", "", 'ints', 'SK'),
 'cr-empty-cell': (S, "            if (strcasecmp($s, 'empty') === 0) _custcond_no();   // a cell that says so\n", "", 'ints', 'SK SK'),
 'cr-notes-count': (S, "$of = $kind === 'notes' ? _custcond_cells($c, $c->count[$name]) : $cells;", "$of = $cells;", 'ints', 'SK SK SK'),
 'cr-test-odd': (S, "if (!$of['odd'] && !$of[$k === 'num' ? 'day' : 'num'] &&", "if (!$of[$k === 'num' ? 'day' : 'num'] &&", 'ints', ' '.join(['SK'] * 6)),
 'cr-test-other': (S, "if (!$of['odd'] && !$of[$k === 'num' ? 'day' : 'num'] &&", "if (!$of['odd'] &&", 'ints', 'SK'),
 'cr-test-words': (S, " && ($of[$k] || !$of['word']) && ", " && ", 'ints', 'SK SK'),
 'cr-test-blank': (S, "$x === null ? $op === '!=' :", "$x === null ? false :", 'ints', 'SK'),
 'cr-whole': (S, "_custcond_take($c, '//\\s*((?:[^/\"{}|]|/(?!/))+?)\\s*//' . $end);", "null;", 'ints', ' '.join(['SK'] * 5)),
 'cr-in': (S, "$in = $op === 'contains' || $kind === 'notes';", "$in = $op === 'contains';", 'ints', '{SK SC AP PC OP}'),
 'cr-w-call': (S, " || preg_match('~^\\w+\\(~', $s)) return false;", ") return false;", 'ints', 'SK'),
 'cr-w-blank': (S, "if (preg_match('~^(?:null|nil|nan|", "if (preg_match('~^(?:nil|nan|", 'ints', 'SK'),
 'cr-w-prompt': (S, "|prompt\\d*)$|", ")$|", 'ints', 'SK'),
 'cr-w-word': (S, "|\\xe2\\x80[\\x80-\\x9f\\xa4-\\xaf\\xb2-\\xb7]|\\xe2\\x81[\\x9f-\\xaf]|\\xe2\\x88\\x92|\\xc2[\\xa0\\xad]|\\xe3\\x80\\x80|\\xef\\xbb\\xbf~i'", "~i'", 'ints', '{SK SC AP PC OP}'),
 'cr-half': (S, "$n = floor(abs($v['v']) * $p + 0.5 + ($v['e'] + abs($v['v']) * 2.3e-16) * $p) / $p;", "$n = floor(abs($v['v']) * $p + 0.5) / $p;", 'ints', ' '.join(['SK'] * 4)),
 'cr-half-sign': (S, "_custcond_num($v['v'] < 0 ? -$n : $n, $v['pct']);", "_custcond_num($n, $v['pct']);", 'ints', '{SK SC AP PC OP}'),
 'cr-times-cells': (S, "            if (!empty($v['at']) && $of['at'] && in_array($v['v'], $of['v'], true)) _custcond_no();", "           ", 'ints', '{SK SC AP PC OP}'),
 'cr-blanks': (S, "    return trim(preg_replace(preg_match('//u', $s) ? '/[\\s\\x{a0}]+/u' : '/\\s+/', ' ', $s));", "    return trim($s);", 'ints', '{SK SC AP PC OP}'),
 'cr-blanks-hard': (S, "preg_replace(preg_match('//u', $s) ? '/[\\s\\x{a0}]+/u' : '/\\s+/', ' ', $s)", "preg_replace('/\\s+/', ' ', $s)", 'ints', '{SK SC AP PC OP}'),
 'cr-word-quotes': (S, "array('/\\xe2\\x80[\\x98\\x99\\x9b]|\\xca\\xbc/', '/\\xe2", "array('/\\xe2\\x80[\\x9b]|\\xca\\xbc/', '/\\xe2", 'ints', 'SK SK SK'),
 'cr-word-dashes': (S, "'/\\xe2\\x80[\\x90-\\x95]|\\xe2\\x88\\x92/'), array(", "'/\\xe2\\x88\\x92/'), array(", 'ints', '{SK SC AP PC OP}'),
 'cr-whole-slash': (S, "'//\\s*((?:[^/\"{}|]|/(?!/))+?)\\s*//' . $end", "'//\\s*([^/()\"{}|]+?)\\s*//' . $end", 'ints', 'SK SK SK'),
 'cr-blank-lead': (S, "if ($in && ($blank || $s !== trim($s))) _custcond_no();", "if ($in && $s !== trim($s)) _custcond_no();", 'ints', 'SK'),
 'cr-blank-end': (S, "if ($in && ($blank || $s !== trim($s))) _custcond_no();", "if ($in && $blank) _custcond_no();", 'ints', 'SK'),
 # ---- patch_ints.py and patch_opts.py (t_ints.php) ----
 'in-notes': (P, "    return array_map('strval', array_keys($kinds));", "    return array_map('strval', array_keys(array_diff($kinds, array('notes'))));", 'ints', 'NN NN NN NN NN NN NN NN'),
 'in-oldperiod': (P, "        if ($bb !== '' && isset($aliasCols[$bb])) {", "        if (false) {", 'ints', 'OP OP OP OP OP IN IN'),
 'in-internal': (X, "            $all += $names;\n", "", 'ints', 'IN IN IN IN IN IN IN IN IN'),
 'in-unread': (X, "(string)(isset($node['bucket']['base']) ? $node['bucket']['base'] : $node['column'])", "(string)$node['column']", 'ints', 'UR'),
 'pc-parse': (S, "        $cfBk = $cfBkMap ? _search_bucket_of($t0, $cfBkMap) : null;\n", "        $cfBk = null;\n", 'ints', ''),
 'pc-range': (S, "$t1 !== null && preg_match('/^[<>]=?$/D', $opMap[$t0IsOp]) && ($cfN = count($tree)) >= 2", "$t1 !== null && ($cfN = 0)", 'ints', 'OP PC PC PC PC'),
 'pc-rangebk': (S, "                if (isset($tree[$cfN - 2]['bucket'])) $condition['bucket'] = $tree[$cfN - 2]['bucket'];\n", "", 'ints', 'OP PC'),
 'pc-eval': (S, "        } else if (isset($part['bucket'])) {\n", "        } else if (false) {\n", 'ints', ''),
 'pc-rules': (S, "$prepared['_parsed'] = _cf_bucket_ready($prepared['_parsed'], $aggRows);", ";", 'ints', 'OP OP OP PC PC PC PC'),
 'pc-rewrite': (S, "$prepared['_parsed'] = _cf_bucket_ready($prepared['_parsed'], $allRows);", ";", 'ints', 'PC'),
 'pc-snip': (S, "$parsed = _cf_bucket_ready($parsed, $data, $jtRead ? $jt : null, $nRead);\n    $filtered = array();", "$filtered = array();\n    $filtered = array();", 'ints', '{SK SC AP PC OP}'),
 'pc-lookup': (S, "$parsed = _cf_bucket_ready($parsed, $data, $jtRead ? $jt : null, $nRead);\n\n    foreach ($data as $row) {", "$x = 0;\n\n    foreach ($data as $row) {", 'ints', 'PC'),
 'pc-pivot': (S, "                $_pvParsed = _cf_bucket_ready($_pvParsed, $flatRows, ", "                $x = array($_pvParsed, $flatRows, ", 'ints', 'PC'),
 'pc-journal': (S, "    if ($jt) foreach ($rows as $i => $row) $rows[$i] = _snippet_toggle_eval_row($row, $jt);\n", "", 'ints', 'OP OP OP'),
 'pc-width': (S, "    $parsed = _search_bucket_auto_widths($parsed, $rows, 'flat');\n", "", 'ints', 'PC'),
 'pc-nested': (S, "    if (stripos((string)$condStr, ':copies') !== false) $GLOBALS['penumbra_copies_rows'] = array($expanded, $data);", "    ", 'ints', 'PC'),
 'pc-old': (S, "            if (isset($node['bucket']['base']) && isset($alias[strtoupper((string)$node['bucket']['base'])])) {", "            if (false) {", 'ints', 'OP OP OP OP OP'),
 'pc-reads': (S, "            if (isset($node['bucket']['base'])) $col = strtoupper((string)$node['bucket']['base']);", "            ", 'ints', '{SK SC AP PC OP}'),
 'ds-names': ('penumbra_api.php', "    foreach ($g as $i => $lv) {\n        if (!preg_match('/^__JOURNAL_", "    foreach (array() as $i => $lv) {\n        if (!preg_match('/^__JOURNAL_", 'ints', 'DS'),
 'em-filter': (P, "        if ($want === '' || (!$exact && $want === 'EMPTY')) continue;", "        if ($want === '') continue;", 'ints', 'EM EM'),
 'em-rules': (S, "if ($fwu !== '' && ($fwx || $fwu !== 'EMPTY') && !isset(", "if ($fwu !== '' && !isset(", 'ints', 'EM EM'),
 'em-exact': (S, "                    if ($fwx) $fw = trim($fwm[1]);\n", "", 'ints', 'EM EM EM'),
 'ds-comma': ('penumbra_api.php', "            $g = journalExportGroupLevels($g, $res);\n", "", 'ints', 'DS'),
 # a name with an apostrophe or parentheses; a send grouped by an old name a nested column has; the API's order of a text column's groups
 'ap-quote': (S, 'if ($ch === \'"\' || ($ch === "\'" && !preg_match($_word, substr($text, $j - 1, 3)))) {', 'if ($ch === \'"\' || $ch === "\'") {', 'ints', '{AP}'),
 'go-old': (S, "$_jgRes['aliasMap'] = array_diff_key(", "$x = array_diff_key(", 'ints', 'GO'),
 'go-task': (S, "                _snippet_journal_toggles($journal_toggle_resolver);   // this report's names", "                // this report's names", 'ints', 'GO'),
 'nv-given': (S, "    $names = _snippet_detect_virtual_columns($data);\n    $out = array();\n", "    foreach ((array)reset($data) as $k => $v) { if (strtoupper((string)$k) === $name) return array(); }\n    $names = _snippet_detect_virtual_columns($data);\n    $out = array();\n", 'ints', ' '.join(['NV'] * 14)),
 'nv-own': (S, "        if ($lent && is_array($row)) unset($row[strtoupper($targetCol)]);", "        if (0) unset($row[strtoupper($targetCol)]);", 'ints', ' '.join(['NV'] * 9)),
 'ao-call': ('index.php', "if (!$pnbGCmp && !empty($journal_toggle_resolver)) $pnbGCmp = penumbraApiTextGroupCmp(", "if (false) $pnbGCmp = penumbraApiTextGroupCmp(", 'apiorder', 'AO-text AO-text-za AO-lookup AO-limit AO-inner AO-send-asc AO-send-desc'),
 'ao-blank': ('penumbra_api.php', "        if (($a === '[Blank]') !== ($b === '[Blank]')) return $a === '[Blank]' ? 1 : -1;\n        $ka = ", "        $ka = ", 'apiorder', 'AO-text AO-text-za AO-lookup AO-limit AO-inner AO-send-asc AO-send-desc'),
 'ao-numbers': ('penumbra_api.php', "        if ($ka[1] !== null && $kb[1] !== null) return $ka[1] <=> $kb[1];\n        return penumbraApiCollateCmp($a, $b, true);\n    };\n}\n\n/** The grouping", "        return strcmp($a, $b);\n    };\n}\n\n/** The grouping", 'apiorder', 'AO-text AO-text-za AO-lookup AO-limit AO-inner AO-send-asc AO-send-desc'),
 # an empty text right before a ")"
 'e-search': (P, "|(?:\"\"|\\'\\')(?=\\\\))|\\\\S+#'", "|\\\\S+#'", 'late2', ''),
 'e-sched': (S, "|(?:\"\"|\\'\\')(?=\\))|\\S+#'", "|\\S+#'", 'late', ' '.join(['FC-paren'] * 3)),
 'e-page': ('js/main.js', "|(?:\"\"|'')(?=\\))|\\S+/g) || [];", "|\\S+/g) || [];", 'late2js', ' '.join(['paren'] * 3)),
 'e-strip': ('js/penumbra_tiles.js', "|(?:\"\"|'')(?=\\))|\\(+(?=", "|\\(+(?=", 'late2js', ''),
 # patch_opts.py on the page (t_opts.py)
 'o-ops': ('js/search_builder.js', "        fragment = plainOperator(fragment);\n", "", 'opts', 'OB OB OB OB OB OB OB-eq OB-ne OB-gt OB-lt OB-read OB-read OB-read'),
 'o-part': ('js/penumbra_palette.js', "if ((c === '\"' || c === \"'\") && (i === 0 || /[\\s(=<>!]/.test(t.charAt(i - 1)))) { q = c; continue; }", "if (c === '\"' || c === \"'\") { q = c; continue; }", 'opts', 'QA QA QA'),
 'o-empty': ('js/penumbra_fields.js', "if (!u || (u === 'EMPTY' && !ex)) return want;", "if (!u) return want;", 'opts', 'EM EM EM EM'),
 'o-emptyx': ('js/penumbra_fields.js', "if (!u || (u === 'EMPTY' && !ex)) return want;", "if (!u || u === 'EMPTY') return want;", 'opts', 'EM'),
 'o-apos': ('js/main.js', "|[A-Za-z0-9\\u0080-\\uffff]')|(>=|<=|<>|!=|==|>|<|=)/g,\r\n            (match, protected_group", "|[A-Za-z0-9\\u0080-\\uffff]'(?=[A-Za-z0-9\\u0080-\\uffff]))|(>=|<=|<>|!=|==|>|<|=)/g,\r\n            (match, protected_group", 'opts', 'AP AP'),
 # ---- the last reader's findings (t_rev4.py, t_counts.py, t_ints.php: SK CL PN CE) ----
 'rv-word': (MJ, "const word = !!window._penumbraJournalRowNotes || (window._penumbraJournalFields || []).some(f => !!f && (f.type === 'text' || f.type === 'lookup'));", "const word = !!window._penumbraJournalRowNotes;", 'rev4', 'WJ WJ'),
 'rv-word-all': (MJ, ".some(f => !!f && (f.type === 'text' || f.type === 'lookup'));", ".some(f => !!f);", 'rev4', 'WJ'),
 'rv-right': (MJ, "            return !!ref && reads(ref[1]);", "            return false;", 'rev4', 'WJ WJ'),
 'rv-period': (MJ, "if (p.column != null && reads((p.bucket && p.bucket.base) || p.column)) return true;", "if (p.column != null && reads(p.column)) return true;", 'rev4', 'WJ WJ'),
 'rv-caps': (MJ, "(_snipJrnNames.has(colName) && !_pnbNestLent(colName))) && !['count']", "_snipJrnNames.has(colName)) && !['count']", 'rev4', 'LS'),
 'rv-alias': (MJ, "if (!top[k = String(jc[i].name).toUpperCase()]) top[k] = jc[i].alias ? 3 : 2;", "if (!jc[i].alias && !top[k = String(jc[i].name).toUpperCase()]) top[k] = 2;", 'rev4', 'QN QN'),
 'rv-away': (MJ, "(top[k] === 3 || (top[k] === 2 && jc.away) ? 2 : 1)", "(top[k] === 2 && jc.away ? 2 : 1)", 'rev4', 'QN'),
 'rv-off': (MJ, "(_jcSeen && _jcSeen.length ? _jcSeen : journalColsOff())", "(_jcSeen || journalSearchCols())", 'rev4', 'QN'),
 'rv-said': (MJ, "var s = c.map(function (x) { return (x.alias ? '~' : '') + x.name; }).join('\\n');", "var s = c.filter(function (x) { return !x.alias; }).map(function (x) { return x.name; }).join('\\n');", 'rev4', 'QN'),
 'rv-link': (MJ, "|\"[^\"]*\"|'[^']*'|[A-Za-z0-9\\u0080-\\uffff]')|(>=|<=|<>|!=|==|>|<|=)/g,\n            function", "|\"[^\"]*\"|'[^']*')|(>=|<=|<>|!=|==|>|<|=)/g,\n            function", 'rev4', 'VL VL'),
 'rv-link-lt': (MJ, "|'[^']*'|[A-Za-z0-9\\u0080-\\uffff]')|<(?=[A-Za-z!\\/?])/g", "|'[^']*')|<(?=[A-Za-z!\\/?])/g", 'rev4', 'VL-lt'),
 'rv-lent-word': (MJ, "return table.some(function (c) { return _epqColKey(c) === k; }) ? '(' + w + ')' : w;", "return w;", 'rev4', 'LT-word'),
 'rv-lent-name': (MJ, "(c === '#' ? c : _pnbFilterName(c, table, true) || '{' + c + '}')", "(c === '#' ? c : '{' + c + '}')", 'rev4', 'LT-random'),
 'rv-lent-none': (MJ, "        return say(_pnbLentParts(ast, lent));", "        return s;", 'rev4', 'LT-random LT-name LT-word'),
 # ...a band's X: the name as the filter reads it (CX)
 'rv-x-bare': (MJ, "        return forms.filter(function (f) {\n            var c = f", "        return n; forms.filter(function (f) {\n            var c = f", 'rev4', None),
 'rv-x-forms': (MJ, "forms = ['{' + n + '}', \"'\" + n + \"'\", '\"' + n + '\"'];", "forms = ['{' + n + '}'];", 'rev4', None),
 # ...a row of the filter builder that nobody touched keeps its text (t_rowkeep.py)
 'rk-src': (SB, "        return (s && s.state === rowState($row)) ? s.text : '';", "        return '';", 'rowkeep', None),
 'rk-state': (SB, "        return (s && s.state === rowState($row)) ? s.text : '';", "        return s ? s.text : '';", 'rowkeep', None),
 'rk-col': (SB, "if (col ? p && (name === col || name === col + ':COPIES') : p || named) $row", "if (p) $row", 'rowkeep', 'RN RN RN RG RG RS RS'),
'rk-named': (SB, "if (col ? p && (name === col || name === col + ':COPIES') : p || named) $row", "if (col ? p && (name === col || name === col + ':COPIES') : p) $row", 'rowkeep', 'RN RN RN RG RG'),
 'rk-one': (SB, "p = (p && p.length === 1) ? p[0] : null;", "p = (p && p.length) ? p[0] : null;", 'rowkeep', 'RS'),
 'rk-unknown': (SB, "if (col ? p && (name === col || name === col + ':COPIES') : p || named) $row", "if (p && (name ? name === col || name === col + ':COPIES' : !col && p.type === 'global')) $row", 'rowkeep', None),
 'rk-bare': (SB, "        if (/^\\s*\\(/.test(String(fragment))) fragment = bareFragment(fragment);\n", "", 'rowkeep', None),
 'rk-bare-src': (SB, "cond.src = /^\\(/.test(text) ? bareFragment(text) : text;", "cond.src = text;", 'rowkeep', None),
 'rk-bare-word': (SB, "if (names.some(function (n) { return String(n).toUpperCase() === word; }) || /^(?:and", "if (/^(?:and", 'rowkeep', None),
 'rk-close': (SB, "            var seg = /^(\\x00\\d+\\x00[^()]*)(\\)+)$/.exec(m[0]), end", "            var seg = null, end", 'rowkeep', None),
 'rk-alike': (SB, "(_level === 'one' && !(_grp && sbReadsAlike(query, _grp)))", "(_level === 'one' && !_grp)", 'rowkeep', None),
 'rk-alike-each': (SB, " && rows.every(function (r) { return parse(r.text).length === 1; })", "", 'rowkeep', None),
 'rk-phrase': (SB, "        if (inner && inner === inner.trim() && ", "        if (false && ", 'rowkeep', None),
 'rk-quoted': (SB, "/^(?:\"[^\"]+\"|'[^']+')$/.test(said) ? { column: '', operator: 'contains', value: said } : ", "", 'rowkeep', 'BX'),
 'rk-own-quotes': (SB, "(col ? /^(?:not_contains|starts_with|ends_with)$/ : /^(?:not_contains|starts_with|ends_with|regex|not_regex)$/)", "/^(?:not_contains|starts_with|ends_with|regex|not_regex)$/", 'rowkeep', None),
 'rk-blank': (SB, "if (/^=\\s*(?:empty|''|\"\")$/i.test(str))", "if (/^=\\s*empty$/i.test(str))", 'rowkeep', None),
 'rk-blank-not': (SB, "if (/^!=\\s*(?:empty|''|\"\")$/i.test(str))", "if (/^!=\\s*empty$/i.test(str))", 'rowkeep', None),
 'rk-quick': (SB, "        if (whole && /(?:[=>]|\\b(?:eq|ne))\\s*\\/\\/.+\\/\\/$/i.test(f)) r.whole = true;", "", 'rowkeep', None),
 'rk-quick-ops': (SB, "        if (whole && /(?:[=>]|\\b(?:eq|ne))\\s*\\/", "        if (whole && /=\\s*\\/", 'rowkeep', None),
 'rk-own-words': (SB, " || /^(?:and|or|contains|eq|ne|gt|lt|empty|\\{[^}]*\\}|\\S+:\\w+)$/i.test(m[1])) break;", ") break;", 'rowkeep', None),
 'rk-range-side': (SB, "c2.joiner === 'and' && (c2.grouped || (!c1.grouped && !(c3 && c3.grouped))) && c1.column", "c2.joiner === 'and' && c1.column", 'rowkeep', None),
 'rk-range-src': (SB, "src: (c1.src && c2.src) ? c1.src + ' and ' + c2.src : undefined   // (ntsweep)", "src: undefined   // (ntsweep)", 'rowkeep', None),
 'rk-dash': (SB, "            if (/=\\s*\\/\\/.+\\/\\/$/.test(String(src).trim())) $row.data('sb-src', { text: String(src), state: rowState($row) });\n", "", 'rowkeep', None),
 'rk-pattern': (SB, "(col ? /^(?:not_contains|starts_with|ends_with)$/ : /^(?:not_contains|starts_with|ends_with|regex|not_regex)$/).test(operator) ? value.trim().replace(", "false ? value.trim().replace(", 'rowkeep', None),
 'rk-regex': (SB, "(col ? /^(?:not_contains|starts_with|ends_with)$/ : /^(?:not_contains|starts_with|ends_with|regex|not_regex)$/).test(operator)", "/^(?:not_contains|starts_with|ends_with)$/.test(operator)", 'rowkeep', None),
 'rk-phrase-paren': (SB, "|empty|\\{.*\\}|\\(.*\\))$/i.test(inner)) r.value = inner;", "|empty)$/i.test(inner)) r.value = inner;", 'rowkeep', None),
 'rk-step': ('js/penumbra_actions.js', "        if (/^\\s*(?:\"[^\"]*\"|'[^']*')\\s*$|(?:[=>]|", "        if (false && /^\\s*(?:\"[^\"]*\"|'[^']*')\\s*$|(?:[=>]|", 'rowkeep', None),
 'rv-mode': (MJ, "cellTexts.push(_pnbFsCellText(rowMap.get(aggCol)));", "cellTexts.push(String(rowMap.get(aggCol) || '').trim());", 'counts', 'C-builder-mode'),
 'fl-empty': (J, "        if ($raw === '' && $fresh && isset($cache[$id])) return $cache[$id];", "        ", 'ints', None),
 'fl-throws': (J, "        if ($fresh && isset($cache[$id])) return $cache[$id];\n    }\n    return $cache[$id] = $f;", "    }\n    return $cache[$id] = $f;", 'ints', None),
 # ...a name with a parenthesis, a call's own result, the parentheses typed round one side (t_ints.php: SP), the flags read again (FL)
 # ...groups ordered by a summary: two columns whose names differ by case alone, a number inside a hidden nested table, &plain=1 (t_group.php: HID-name)
 'gh-first': (S, "                if (in_array($idx, $visibleIndices)) break;   // the first of that name is shown", "                if (in_array($idx, $visibleIndices)) continue;   // the first of that name is shown", 'group', 'HID-name'),
 'gh-nest': (I, "                if ($pnbGBring === null && $pnbGHid) {", "                if (false) {", 'group', 'HID-name'),
 'gh-front': (I, "strtoupper((string)$pnbK) === $pnbGSum ? $pnbGVal + $pnbGrow : $pnbGrow + $pnbGVal;", "$pnbGrow + $pnbGVal;", 'group', 'HID-name'),
 'gh-plain': (I, "foreach ($pnbPlain ? $rows : array() as $i => $r)", "foreach (array() as $i => $r)", 'group', ''),
 'cl-gone': (S, "    if (function_exists('journalGoneCols')) journalGoneCols(array());\n    \n    // Default: Assume", "    \n    // Default: Assume", 'ints', 'CL'),
 'pn-past': (P, "    foreach (_search_journal_past() as $k) { if (!isset($top[$k])) $top[$k] = 2; }", "    ", 'ints', ''),
 'pn-both': (P, "($top[$k] === 2 ? 2 : 1) : (count($cs)", "1 : (count($cs)", 'ints', ''),
 'pn-own': (P, "    foreach (array($own, function_exists(", "    foreach (array(function_exists(", 'ints', ''),
 'pn-run': (P, "    foreach (array($own, function_exists('_snippet_journal_toggles') ? _snippet_journal_toggles() : null) as $r) {", "    foreach (array($own) as $r) {", 'ints', ''),
 'pn-off': (P, "    if (function_exists('journalGoneCols') && function_exists('journalUnreadCols')) $out += array_diff_key(", "    if (false) $out += array_diff_key(", 'ints', ''),
 'pn-done': (P, "    if ($set === array()) _search_journal_past(false);", "    ", 'ints', 'PN'),
 'pn-kept': (S, " . ':' . implode(',', _search_journal_past());", ";", 'ints', 'PN'),
 'ce-empty': (S, "if ($condition !== null && $condition['type'] === 'condition' && $condition['op'] === 'contains' && preg_match('/^([\\'\"]?)empty\\1$/iD'", "if (false && preg_match('/^([\\'\"]?)empty\\1$/iD'", 'ints', 'CE CE CE CE'),
 'hid-mail': (S, "foreach ($_gsCol !== '' ? $originalKeys : array() as $idx => $key) {", "foreach (array() as $idx => $key) {", 'group', ''),
 'hid-mail-jrn': (S, "                if (!empty($preserveCols) && in_array($key, $preserveCols, true)) $_gbJrn[] = $key;\n                else { $visibleIndices[] = $idx; $_gbHiddenKeys[] = $key; $groupColumnWasHidden = true; }\n                break;", "                if (!empty($preserveCols) && in_array($key, $preserveCols, true)) break;\n                else { $visibleIndices[] = $idx; $_gbHiddenKeys[] = $key; $groupColumnWasHidden = true; }\n                break;", 'group', ''),
 'gs-once': (S, "                if ($_rid !== null) { if (isset($_once[$_rid])) continue; $_once[$_rid] = true; }\n", "", 'group', 'HID-once HID-once'),
 'hid-mail-old': (S, "if ($_gsRes && !in_array($_gsCol, array_map('strtoupper', $originalKeys), true))", "if (false)", 'group', 'HID-mail'),
 'hid-mail-stays': (S, "else { $visibleIndices[] = $idx; $_gbHiddenKeys[] = $key; $groupColumnWasHidden = true; }\n                break;", "else { $visibleIndices[] = $idx; }\n                break;", 'group', 'HID-stays-hidden'),
 'hid-api': (I, "if ($pnbGPlan && $pnbGNote === null && isset($state['groupSort']['key']) && $state['groupSort']['key'] === 'summary'", "if (false && isset($state['groupSort']['key']) && $state['groupSort']['key'] === 'summary'", 'group', 'HID-api HID-name HID-name'),
 'hid-api-stays': (I, "                    $pnbGExtra[] = $pnbK;\n                }\n            }\n", "                }\n            }\n", 'group', ''),
 'n8-late': (J, "                    if ($reply_root !== null) {\n                        $rootNow = journalNotesHold($ociF, $report_id, array($reply_root));", "                    if (false) {\n                        $rootNow = journalNotesHold($ociF, $report_id, array($reply_root));", 'srvnotes', ''),
 'ml-edit': (J, "(isset($pnbEditOut['mail_notice']) ? str_replace(' The note is saved.', ' ', $pnbEditOut['mail_notice']) : '') . 'The note is saved, but its", "'The note is saved, but its", 'srvnotes', 'ML-edit-both'),
 'ml-edit-said': (J, "        if ($pnbMailFail) $pnbEditOut['mail_notice'] = ", "        if (false) $pnbEditOut['mail_notice'] = ", 'srvnotes', 'ML-edit-fails ML-edit-both'),
}
W = os.path.join(OUT, 'mutsrv'); shutil.rmtree(W, ignore_errors=True); os.makedirs(W)
try: import mut_setaside; M.update(mut_setaside.faults(build))   # the reader of skip conditions, and the mail's own content (2026-12-25)
except ImportError: pass
def run(c, cwd=None): r = subprocess.run(c, cwd=cwd, capture_output=True); return (r.stdout + r.stderr).decode('utf-8', 'replace')
def copy(name):
    d = os.path.join(W, name); os.makedirs(d)
    for e in os.scandir(build):
        if e.is_file() and e.name.endswith('.php'): os.link(e.path, os.path.join(d, e.name))
        elif e.is_dir() and e.name in ('plugins', 'help', 'css'): shutil.copytree(e.path, os.path.join(d, e.name), copy_function=os.link)
    os.makedirs(os.path.join(d, 'js'))
    for f in os.listdir(os.path.join(build, 'js')):
        if f.endswith('.js'): os.link(os.path.join(build, 'js', f), os.path.join(d, 'js', f))
    return d
def test(kind, d):
    app = d + '_app'
    if kind in ('words', 'gone', 'apiorder'):
        run([sys.executable, os.path.join(HERE, 'mkapp.py'), d, app])
        return run(PHP + [os.path.join(HERE, 't_%s.php' % kind), app], HERE)
    if kind == 'group':
        run([sys.executable, os.path.join(HERE, 'mkapp.py'), d, app])
        return run(PHP + [os.path.join(HERE, 't_group.php'), app, 'hidden'], HERE)
    if kind == 'late':
        run([sys.executable, 'mkmir.py', d.replace('\\', '/'), app.replace('\\', '/')], HERE)
        return run(PHP + ['-d', 'extension=zip', os.path.join(HERE, 't_late.php'), app.replace('\\', '/'), d.replace('\\', '/')], HERE)
    if kind.startswith('page:'):   # a page in headless Edge: page:<runner>:<its scenarios' file>:<scenarios>   (2026-12-25)
        _, runner, probes, scn = kind.split(':'); e = dict(os.environ, PNB_PHP=PHPD); e.pop('__COMPAT_LAYER', None)
        x = subprocess.run([sys.executable, os.path.join(HERE, runner), '--dir', d, '--probes', os.path.join(HERE, probes), '--scn', scn], cwd=HERE, capture_output=True, env=e); return (x.stdout + x.stderr).decode('utf-8', 'replace')
    if kind == 'schedpdf':
        run([sys.executable, 'mkmir.py', d.replace('\\', '/'), app.replace('\\', '/')], HERE)
        return run(PHP + ['-d', 'extension=zip', os.path.join(HERE, 't_sched.php'), app.replace('\\', '/'), d.replace('\\', '/'), 'o9'], HERE)
    if kind == 'dashjs': return run([sys.executable, os.path.join(HERE, 't_dashjs.py'), d.replace('\\', '/')], HERE)
    if kind == 'quote': return run([sys.executable, os.path.join(HERE, 't_quote.py'), d.replace('\\', '/')], HERE)
    if kind == 'skiprand': return run([sys.executable, os.path.join(HERE, 't_skiprand.py'), d.replace('\\', '/')], HERE)
    if kind.split(':')[0] == 'mailsum':   # mailsum:notes: that part alone
        run([sys.executable, 'mkmir.py', d.replace('\\', '/'), app.replace('\\', '/')], HERE)
        return run(PHP + ['-d', 'extension=zip', os.path.join(HERE, 't_mailsum.php'), app.replace('\\', '/'), d.replace('\\', '/')] + kind.split(':')[1:], HERE)
    if kind == 'opts': return run([sys.executable, os.path.join(HERE, 't_opts.py'), d.replace('\\', '/')], HERE)
    if kind == 'rowkeep': return run([sys.executable, os.path.join(HERE, 't_rowkeep.py'), d.replace('\\', '/')], HERE)
    if kind == 'rev4': return run([sys.executable, os.path.join(HERE, 't_rev4.py'), d.replace('\\', '/')], HERE)
    if kind == 'counts': return run([sys.executable, os.path.join(HERE, 't_counts.py'), '--dir', d.replace('\\', '/')], HERE)
    if kind == 'late2js': return run([sys.executable, os.path.join(HERE, 't_late2.py'), d.replace('\\', '/')], HERE)
    return run(PHP + [os.path.join(HERE, 't_%s.php' % kind), d.replace('\\', '/')], HERE)
def reds(out):
    r = re.findall(r'^\s*(?:BUG|FAIL|BAD)\s+(.+?)(?: - |   |  got |$)', out, re.M)
    return [x.strip() for x in r], len(re.findall(r'^\s*(?:ok|PASS)\s', out, re.M))
if only and [x for x in only if x not in M]: raise SystemExit('no such fix: ' + ' '.join(x for x in only if x not in M) + '\nthere are: ' + ' '.join(M))
bad, q, lock = [], queue.Queue(), threading.Lock()
kinds = []
for k, m in M.items():
    if (not only or k in only) and m[3] not in kinds: kinds.append(m[3])
base = {}
for k in kinds: q.put(('base-' + k, None, k))
for k in M:
    if not only or k in only: q.put((k, M[k], M[k][3]))
def work():
    while True:
        try: name, m, kind = q.get_nowait()
        except queue.Empty: return
        try:
            at = re.sub(r'[^\w-]+', '_', name)[:90]; d = copy(at)   # a folder name
            if m:
                p = os.path.join(d, *m[0].split('/')); t = open(p, 'rb').read().decode('utf-8')
                for o, n in zip(m[1] if isinstance(m[1], list) else [m[1]], m[2] if isinstance(m[2], list) else [m[2]]):
                    if t.count(o) == 0 and '\r\n' in t: o, n = o.replace('\n', '\r\n'), n.replace('\n', '\r\n')
                    if t.count(o) != 1: raise Exception('the text is there %d times: %r' % (t.count(o), o[:90]))
                    t = t.replace(o, n)
                os.remove(p); open(p, 'wb').write(t.encode('utf-8'))
            out = test(kind, d); r, n = reds(out)
            open(os.path.join(W, at + '.txt'), 'w', encoding='utf-8').write(out)
            with lock:
                if not m:
                    ok = not r and n > 0; print('%-14s %s: %d ok, red: %s' % (name, kind, n, ' | '.join(r) or 'none'), flush=True)
                else:
                    want = m[4].split() if m[4] else None; got = [x.split()[0].rstrip(':' if kind.startswith('page:') else '') for x in r]; ok = bool(r) and (want is None or got == want)
                    if want and want[0][0] == '{': ok = bool(r) and set(x.rstrip(':') for x in got) <= set(m[4].strip('{}').split())   # these kinds of check, whatever their number
                    print('%-14s %s  %d red of %d: %s%s' % (name, 'caught' if ok else 'NOT AS EXPECTED', len(r), len(r) + n, ' | '.join(x[:70] for x in r[:9]) or out[-200:].replace('\n', ' '), '' if want is None or ok else '   WANTED ' + m[4]), flush=True)
                if not ok: bad.append(name)
        except Exception as e:
            with lock: bad.append(name); print('%-14s ERROR %s' % (name, e), flush=True)
        finally:
            for x in (os.path.join(W, at), os.path.join(W, at) + '_app'): shutil.rmtree(x, ignore_errors=True)
ts = [threading.Thread(target=work) for _ in range(3)]
[t.start() for t in ts]; [t.join() for t in ts]
if not os.environ.get('NT_OUT'): shutil.rmtree(OUT, ignore_errors=True)   # its own folder
print('RESULT: ' + ('RED ' + ' '.join(bad) if bad else 'GREEN')); sys.exit(1 if bad else 0)
