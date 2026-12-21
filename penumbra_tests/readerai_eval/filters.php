<?php
/**
 * readerai eval: what a filter keeps, by Penumbra's own search engine (penumbra_search.php, the PHP twin of the page's
 * filter box: pure functions, no database, no side effects), over the values captured from the page
 * (contexts/<report>_values.json: each column's values with how many rows hold each). The grader (grade.py) calls it.
 *
 * argv[1] = penumbra_search.php. stdin: {"columns": [names], "values": {COL: [[value, rows], ...]}, "queries": [text]}.
 * stdout: {"results": [{"text", "leaves": [{"type", "column", "op", "value", "keeps": [values] | null}],
 *          "rows": n | null (null: not every leaf is on one column with captured values), "top_or": bool}]}.
 * A leaf's keeps: the captured values of its column that leaf alone keeps (null: the column has none captured).
 */
error_reporting(E_ALL);
ini_set('display_errors', 'stderr');
$lib = isset($argv[1]) ? $argv[1] : '';
if (!is_file($lib)) { fwrite(STDERR, "filters.php: no search engine at $lib\n"); exit(2); }
require $lib;
foreach (array('php_parse_search_query', '_search_query_leaves', 'php_evaluate_search_row') as $f) {
    if (!function_exists($f)) { fwrite(STDERR, "filters.php: the engine has no $f\n"); exit(2); }
}
$in = json_decode(stream_get_contents(STDIN), true);
if (!is_array($in)) { fwrite(STDERR, "filters.php: the input is not JSON\n"); exit(2); }
$columns = array_values(array_filter(isset($in['columns']) ? $in['columns'] : array(), 'is_string'));
$byUpper = array();
foreach ($columns as $c) $byUpper[mb_strtoupper($c)] = $c;
$values = isset($in['values']) && is_array($in['values']) ? $in['values'] : array();
$valuesUpper = array();
foreach ($values as $c => $list) $valuesUpper[mb_strtoupper((string)$c)] = array((string)$c, is_array($list) ? $list : array());

/** The column a leaf names, as the report spells it ('' for none). */
function fx_col($leaf, $byUpper) {
    if (!isset($leaf['column']) || !is_string($leaf['column'])) return '';
    $k = mb_strtoupper(trim($leaf['column'], " {}\t"));
    return isset($byUpper[$k]) ? $byUpper[$k] : $leaf['column'];
}

$out = array();
foreach ((isset($in['queries']) && is_array($in['queries'])) ? $in['queries'] : array() as $text) {
    $text = (string)$text;
    $parsed = php_parse_search_query($text, $columns);
    $leaves = array();
    $cols = array();
    foreach (_search_query_leaves($parsed) as $leaf) {
        $type = isset($leaf['type']) ? (string)$leaf['type'] : '';
        $col = ($type === 'condition') ? fx_col($leaf, $byUpper) : '';
        $o = array('type' => $type, 'column' => $col, 'op' => isset($leaf['op']) ? (string)$leaf['op'] : '',
                   'value' => isset($leaf['value']) && is_scalar($leaf['value']) ? (string)$leaf['value'] : '', 'keeps' => null);
        $u = mb_strtoupper($col);
        if ($type === 'condition' && $col !== '' && isset($valuesUpper[$u])) {
            list($name, $list) = $valuesUpper[$u];
            $keeps = array();
            foreach ($list as $pair) {
                $v = (string)$pair[0];
                if (php_evaluate_search_row(array($name => $v), array($leaf), $columns)) $keeps[] = $v;
            }
            $o['keeps'] = $keeps;
        }
        $cols[$type === 'condition' ? $u : '*' . $type] = 1;
        $leaves[] = $o;
    }
    $rows = null;
    if ($leaves && count($cols) === 1) {
        $u = key($cols);
        if (isset($valuesUpper[$u])) {
            list($name, $list) = $valuesUpper[$u];
            $rows = 0;
            foreach ($list as $pair) {
                if (php_evaluate_search_row(array($name => (string)$pair[0]), $parsed, $columns)) $rows += (int)$pair[1];
            }
        }
    }
    $topOr = false;   // an or at the top of the filter (not inside parentheses): its conditions are not all required
    foreach ($parsed as $p) { if (isset($p['type'], $p['op']) && $p['type'] === 'logical' && strtolower($p['op']) === 'or') $topOr = true; }
    $out[] = array('text' => $text, 'leaves' => $leaves, 'rows' => $rows, 'top_or' => $topOr);
}
echo json_encode(array('results' => $out), JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE), "\n";
