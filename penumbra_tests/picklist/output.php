<?php
// =============================================================================
// PICK LISTS SUITE "picklist" - SERVER OUTPUT HALF (2026-11-11, PICKLIST_SPEC.md)
//
// A pick list in the ?json=1 API, scheduled emails and task filters: journal_export.php's resolver reads each
// row's option (PENUMBRA_JOURNAL_TOGGLE, STATE = 2, FIELD_VALUE) and names a column of TEXT for each list (its
// option's label, NAME_2 beside a data column), with its who / when columns. They ride in the resolver's
// whoMeta / whoNames (kind 'field'), never a toggle column. A saved sort, grouping, summary, highlight rule or
// layout naming the column by its page name (__JOURNAL_FIELD__<key>) names the output's; a renamed list's old
// names and an option's old labels (= / != only, a current label wins) still find it; the list's order is the
// sort and group order; a report whose only journal column is a pick list gets all of this too.
//
//   php -n -d extension_dir=//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext -d extension=mbstring output.php
//        [--app DIR]        the build under test: journal_export.php, penumbra_search.php, schedule_runner.php
//                           (default: the live webroot; a file DIR lacks is read from the live webroot)
//        [--mutant NAME]    a single-point revert of that build: exactly its asserts must go red
//        [--mutants]        every mutant
//        [--control]        DIR is the build BEFORE the change: exactly CONTROL_RED fails
//
// R-* the resolver   X-* snapshot / strip / columns   S-* sort / group / list order   F-* task filters
// H-* schedule_runner.php (summaries, highlight rules, the page's order, saved layout, snippets, wiring)
// D-* date columns (2026-11-12, DATE_SPEC.md)   TX-* text columns (2026-12-19, TEXT_LOOKUP_SPEC.md part A)
// LK-* lookup columns (2026-12-19, TEXT_LOOKUP_SPEC.md part B); TX-enc / LK-enc (2026-12-20, sweepfix SJ1): their values
//      HTML-encoded in server rows, as every database cell
// PK-* / NT-* (2026-12-20, sibenc): SJ1's siblings - a pick list's label (and the list's order) and a row's notes encoded too
// =============================================================================
error_reporting(E_ALL);

if (getenv('PNB_PLO_CHILD')) { plo_child(getenv('PNB_PLO_CHILD')); exit(0); }

$APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra';
$args = $argv; array_shift($args);
$opt = function ($n, $d = null) use (&$args) { $i = array_search($n, $args, true); if ($i === false) return $d; $v = $args[$i + 1]; array_splice($args, $i, 2); return $v; };
$flag = function ($n) use (&$args) { $i = array_search($n, $args, true); if ($i === false) return false; array_splice($args, $i, 1); return true; };
$app = $opt('--app', $APP);
$oneMutant = $opt('--mutant');
$allMutants = $flag('--mutants');
$control = $flag('--control');
if ($args) { fwrite(STDERR, 'unknown arguments: ' . implode(' ', $args) . "\n"); exit(2); }

// --- mutants: [file, old (the change's text), new (as before / broken), must-red] ---------------------------------
$MUTANTS = array(
    // (2026-11-12, DATE_SPEC.md) date columns
    'd-gbsfx'     => array('journal_export.php', "            \$levels[\$i] = str_replace(',', '&#44;', \$to) . \$sfx;\n", "            \$levels[\$i] = str_replace(',', '&#44;', \$to);\n", array('D-group')),
    'd-gbparse'   => array('journal_export.php', "            if (!isset(\$byWho[strtoupper(\$t)]) && preg_match(", "            if (false && preg_match(", array('D-group')),
    'd-type'      => array('journal_export.php', "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'text' && \$fd['type'] !== 'lookup')) continue;\n                if (\$fPer", "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'text' && \$fd['type'] !== 'lookup')) continue;\n                if (\$fPer",
                           array('D-names', 'D-values', 'D-alias', 'D-alone', 'D-filter', 'D-caps', 'D-group', 'D-bucket')),
    'd-pass'      => array('journal_export.php', "                if (\$fieldDefs[\$fk]['type'] === 'date') {   // (2026-11-12)", "                if (false) {   // (2026-11-12)",
                           array('D-values', 'D-filter', 'D-bucket')),
    'd-sfx'       => array('journal_export.php', "\$fSfx = (\$fIsDate || \$fd['type'] === 'text' || \$fd['type'] === 'lookup') ? array(", "\$fSfx = (\$fd['type'] === 'text' || \$fd['type'] === 'lookup') ? array(",
                           array('D-names', 'D-values', 'D-alias')),
    // (2026-12-19, TEXT_LOOKUP_SPEC.md part A) text columns
    't-type'      => array('journal_export.php', "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'text' && \$fd['type'] !== 'lookup')) continue;\n                if (\$fPer", "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'lookup')) continue;\n                if (\$fPer",
                           array('TX-names', 'TX-values', 'TX-alias', 'TX-alone', 'TX-filter', 'TX-group', 'TX-sort', 'TX-sum', 'TX-caps', 'TX-enc')),
    't-sfx'       => array('journal_export.php', "\$fSfx = (\$fIsDate || \$fd['type'] === 'text' || \$fd['type'] === 'lookup') ? array(", "\$fSfx = (\$fIsDate || \$fd['type'] === 'lookup') ? array(",
                           array('TX-names', 'TX-values', 'TX-alias', 'TX-sort', 'TX-sum')),
    't-def'       => array('journal_export.php', "                if (\$fd['type'] === 'text') {   // (2026-12-19, TEXT_LOOKUP_SPEC.md 8.2) a text column", "                if (false) {   // (2026-12-19, TEXT_LOOKUP_SPEC.md 8.2) a text column",
                           array('TX-names', 'TX-values', 'TX-alias', 'TX-filter', 'TX-sort', 'TX-sum', 'TX-enc')),
    't-pass'      => array('journal_export.php', "                } elseif (\$fieldDefs[\$fk]['type'] === 'text') {", "                } elseif (false) {",
                           array('TX-values', 'TX-filter', 'TX-enc')),
    't-safe'      => array('journal_export.php', "\$flbl = htmlspecialchars(journalNoteCellSafe(\$fv), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');", "\$flbl = htmlspecialchars(\$fv, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');",
                           array('TX-values')),
    // (2026-12-20, sweepfix SJ1) a text value goes into server rows encoded, as every database cell
    't-enc'       => array('journal_export.php', "\$flbl = htmlspecialchars(journalNoteCellSafe(\$fv), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');", "\$flbl = journalNoteCellSafe(\$fv);",
                           array('TX-values', 'TX-enc')),
    't-noorder'   => array('journal_export.php', "            if (\$fd['type'] === 'text' || \$fd['type'] === 'lookup') continue;   // (2026-12-19) no options either: natural text order\n",
                           "            if (\$fd['type'] === 'lookup') continue;   // (2026-12-19) no options either: natural text order\n",
                           array('TX-names')),
    't-cap'       => array('journal_export.php', "\$fPer = array('pick' => 0, 'date' => 0, 'text' => 0, 'lookup' => 0);", "\$fPer = array('pick' => 0, 'date' => 0, 'text' => -9, 'lookup' => 0);",
                           array('TX-caps')),
    't-unread'    => array('journal_export.php', "\$isSet = (\$isDate || \$fd['type'] === 'text' || \$fd['type'] === 'lookup');", "\$isSet = (\$isDate || \$fd['type'] === 'lookup');",
                           array('TX-unread')),
    't-unreadtype' => array('journal_export.php', "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'text' && \$fd['type'] !== 'lookup')) continue;\n                \$isDate", "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'lookup')) continue;\n                \$isDate",
                           array('TX-unread')),
    // (2026-12-19, TEXT_LOOKUP_SPEC.md part B) lookup columns
    'l-type'      => array('journal_export.php', "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'text' && \$fd['type'] !== 'lookup')) continue;\n                if (\$fPer", "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'text')) continue;\n                if (\$fPer",
                           array('LK-names', 'LK-values', 'LK-alias', 'LK-alone', 'LK-filter', 'LK-group', 'LK-sort', 'LK-sum', 'LK-caps', 'LK-enc')),
    'l-sfx'       => array('journal_export.php', "\$fSfx = (\$fIsDate || \$fd['type'] === 'text' || \$fd['type'] === 'lookup') ? array(", "\$fSfx = (\$fIsDate || \$fd['type'] === 'text') ? array(",
                           array('LK-names', 'LK-values', 'LK-alias', 'LK-sort', 'LK-sum')),
    'l-def'       => array('journal_export.php', "                if (\$fd['type'] === 'lookup') {   // (2026-12-19, part B) a lookup column", "                if (false) {   // (2026-12-19, part B) a lookup column",
                           array('LK-names', 'LK-values', 'LK-alias', 'LK-filter', 'LK-sort', 'LK-sum', 'LK-enc')),
    'l-pass'      => array('journal_export.php', "                } elseif (\$fieldDefs[\$fk]['type'] === 'lookup') {", "                } elseif (false) {",
                           array('LK-values', 'LK-filter', 'LK-enc')),
    'l-label'     => array('journal_export.php', "\$flbl = htmlspecialchars(journalNoteCellSafe(\$fus === false ? \$fv : substr(\$fv, \$fus + 1)), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');", "\$flbl = htmlspecialchars(journalNoteCellSafe(\$fv), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');",
                           array('LK-values', 'LK-filter', 'LK-enc')),
    'l-safe'      => array('journal_export.php', "\$flbl = htmlspecialchars(journalNoteCellSafe(\$fus === false ? \$fv : substr(\$fv, \$fus + 1)), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');", "\$flbl = htmlspecialchars((\$fus === false ? \$fv : substr(\$fv, \$fus + 1)), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');",
                           array('LK-values')),
    // (2026-12-20, sweepfix SJ1) a lookup label goes into server rows encoded, as a text
    'l-enc'       => array('journal_export.php', "\$flbl = htmlspecialchars(journalNoteCellSafe(\$fus === false ? \$fv : substr(\$fv, \$fus + 1)), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');", "\$flbl = journalNoteCellSafe(\$fus === false ? \$fv : substr(\$fv, \$fus + 1));",
                           array('LK-values', 'LK-enc')),
    'l-noorder'   => array('journal_export.php', "            if (\$fd['type'] === 'text' || \$fd['type'] === 'lookup') continue;   // (2026-12-19) no options either: natural text order\n",
                           "            if (\$fd['type'] === 'text') continue;   // (2026-12-19) no options either: natural text order\n",
                           array('LK-names')),
    'l-cap'       => array('journal_export.php', "\$fPer = array('pick' => 0, 'date' => 0, 'text' => 0, 'lookup' => 0);", "\$fPer = array('pick' => 0, 'date' => 0, 'text' => 0, 'lookup' => -9);",
                           array('LK-caps')),
    'l-unread'    => array('journal_export.php', "\$isSet = (\$isDate || \$fd['type'] === 'text' || \$fd['type'] === 'lookup');", "\$isSet = (\$isDate || \$fd['type'] === 'text');",
                           array('LK-unread')),
    'l-unreadtype' => array('journal_export.php', "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'text' && \$fd['type'] !== 'lookup')) continue;\n                \$isDate", "(\$fd['type'] !== 'pick' && \$fd['type'] !== 'date' && \$fd['type'] !== 'text')) continue;\n                \$isDate",
                           array('LK-unread')),
    'alone-gate'  => array('journal_export.php', 'if ((empty($toggles) && !$notesRead && !$fieldDefs) || empty($keyCols)) return null;', 'if ((empty($toggles) && !$notesRead) || empty($keyCols)) return null;',
                           array('R-alone', 'S-sort-alone', 'S-group-alone', 'F-alone', 'H-sum-alone', 'H-snipcols', 'H-sniptree', 'D-alone', 'D-filter', 'D-group', 'D-bucket', 'TX-alone', 'TX-filter', 'TX-group', 'LK-alone', 'LK-filter', 'LK-group')),
    'alone-ret'   => array('journal_export.php', 'if (empty($colMeta) && empty($whoMeta) && $notesSearch === null) return null;', 'if (empty($colMeta) && $notesSearch === null) return null;',
                           array('R-alone', 'S-sort-alone', 'S-group-alone', 'F-alone', 'H-sum-alone', 'H-snipcols', 'H-sniptree', 'D-alone', 'D-filter', 'D-group', 'D-bucket', 'TX-alone', 'TX-filter', 'TX-group', 'LK-alone', 'LK-filter', 'LK-group')),
    'label'       => array('journal_export.php', 'if ($fo[\'id\'] === $fv) { $flbl = htmlspecialchars(journalNoteCellSafe($fo[\'label\']), ENT_QUOTES | ENT_SUBSTITUTE, \'UTF-8\'); break; }', 'if (false) { $flbl = $fo[\'label\']; break; }',   // (sibenc) re-anchored
                           array('R-values', 'R-alone', 'X-columns', 'F-label', 'F-old', 'F-old-not', 'F-current-wins', 'F-oldname', 'F-retired', 'F-alone', 'F-grouped', 'F-other', 'PK-enc', 'PK-order', 'PK-own')),
    'unknown'     => array('journal_export.php', '$flbl = \'(unknown option)\';', '$flbl = $fv;',
                           array('R-values', 'R-alone', 'X-columns')),
    'parked'      => array('journal_export.php', "                if (defined('JOURNAL_PARK_OPEN') && strpos(\$rk, JOURNAL_PARK_OPEN) === 0) continue;   // filed under another key\n                if (\$fieldDefs", "                if (\$fieldDefs",   // (2026-11-12) the date branch follows it now
                           array('R-parked')),
    'readfail'    => array('journal_export.php', 'if (!is_array($fr)) $fieldDefs = array();', 'if (!is_array($fr)) $fr = array();',
                           array('R-readfail')),
    'who'         => array('journal_export.php', "\$fieldWho[\$fk] = array_values(array_filter(array('by', 'on'), function (\$k) use (\$vo, \$fd) { return journalWhoOn(\$vo, \$fd, \$k); }));", "\$fieldWho[\$fk] = array('by', 'on');",   // (2026-11-12) re-anchored
                           array('R-nowho', 'R-alone', 'D-alone', 'TX-alone', 'LK-alone')),
    'clean-tk'    => array('journal_export.php', '|| isset($fTk[$fk]) ||', '||',
                           array('R-clean')),
    'clean-4'     => array('journal_export.php', "                if (\$fPer[\$fd['type']] >= 4) continue;\n", "",   // (2026-11-12) the cap is per type now
                           array('R-clean', 'D-caps', 'TX-caps', 'LK-caps')),
    'alias'       => array('journal_export.php', 'foreach ($fd[\'oldLabels\'] as $fol) {', 'foreach (array() as $fol) {',
                           array('R-alias', 'S-sort', 'S-group', 'F-oldname', 'H-snipcols', 'H-sniptree', 'D-alias', 'D-filter', 'D-group', 'TX-alias', 'TX-filter', 'TX-group', 'TX-sort', 'LK-alias', 'LK-filter', 'LK-group', 'LK-sort')),
    'order'       => array('journal_export.php', "'order' => array_merge(\$fLive, \$fRet)", "'order' => array_merge(\$fRet, \$fLive)",
                           array('R-clean', 'S-orders', 'S-orders-sort', 'PK-order')),
    'orders-own'  => array('journal_export.php', 'if (isset($have[$own])) { $out[$name] = $fEncOrd($out[$have[$own]]); continue; }', '',   // (sibenc) re-anchored
                           array('S-orders-own', 'PK-own')),
    // (2026-12-20, sibenc) SJ1's siblings: a pick list's label, the list's order, the report's own order, a row's notes
    'p-enc'       => array('journal_export.php', "{ \$flbl = htmlspecialchars(journalNoteCellSafe(\$fo['label']), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); break; }", "{ \$flbl = journalNoteCellSafe(\$fo['label']); break; }",
                           array('PK-enc', 'PK-order', 'PK-own')),
    'p-safe'      => array('journal_export.php', "{ \$flbl = htmlspecialchars(journalNoteCellSafe(\$fo['label']), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); break; }", "{ \$flbl = htmlspecialchars(\$fo['label'], ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); break; }",
                           array('PK-enc', 'PK-order')),
    'p-order'     => array('journal_export.php', "if (\$fo['retired']) \$fRet[] = \$fEnc; else \$fLive[] = \$fEnc;", "if (\$fo['retired']) \$fRet[] = \$fo['label']; else \$fLive[] = \$fo['label'];",
                           array('PK-order')),
    'p-own'       => array('journal_export.php', '$out[$name] = $fEncOrd($out[$have[$own]]);', '$out[$name] = $out[$have[$own]];',
                           array('PK-own')),
    'p-cmp'       => array('journal_export.php', "\$k = strtolower(trim(html_entity_decode((string)\$v, ENT_QUOTES | ENT_HTML5, 'UTF-8')));", "\$k = strtolower(trim((string)\$v));",
                           array('PK-order')),   // the API's flat sort hands it decoded text
    'p-old'       => array('journal_export.php', "if (!isset(\$fOldMap[\$fu])) \$fOldMap[\$fu] = \$fo['label'];", "if (!isset(\$fOldMap[\$fu])) \$fOldMap[\$fu] = htmlspecialchars(\$fo['label'], ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');",
                           array('PK-enc')),   // the labels a typed value is matched against stay as typed
    'n-enc'       => array('journal_export.php', "(isset(\$nn[1]['map'][\$rk]) ? htmlspecialchars((string)\$nn[1]['map'][\$rk], ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') : '')",
                           "(isset(\$nn[1]['map'][\$rk]) ? (string)\$nn[1]['map'][\$rk] : '')",
                           array('NT-enc', 'NT-shared')),
    'n-search'    => array('journal_export.php', ": journalNotesFlatten(\$list)); \$ncCount[", ": htmlspecialchars(journalNotesFlatten(\$list), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')); \$ncCount[",
                           array('NT-enc')),   // encoded where a search reads it: "Notes contains R&D" finds nothing
    'n-shsearch'  => array('journal_export.php', "journalNoteCellSafe(\$nc['shared'] ? journalSharedNoteText(\$list) :", "journalNoteCellSafe(\$nc['shared'] ? htmlspecialchars(journalSharedNoteText(\$list), ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8') :",
                           array('NT-shared')),
    'sort-map'    => array('journal_export.php', "            foreach (\$resolver['whoMeta'] as \$wm) \$map[strtoupper((\$wm['kind'] === 'field' ? '__JOURNAL_FIELD__' : (\$wm['kind'] === 'by' ? '__JOURNAL_BY__' : '__JOURNAL_ON__')) . \$wm['key'])] = (string)\$wm['name'];",
                           "            foreach (\$resolver['whoMeta'] as \$wm) \$map[strtoupper((\$wm['kind'] === 'by' ? '__JOURNAL_BY__' : '__JOURNAL_ON__') . \$wm['key'])] = (string)\$wm['name'];",
                           array('S-sort', 'S-sort-alone', 'TX-sort', 'LK-sort')),
    'sort-gate'   => array('journal_export.php', 'if (!is_array($criteria) || !is_array($resolver) || (empty($resolver[\'colMeta\']) && empty($resolver[\'whoMeta\']))) return $criteria;', 'if (!is_array($criteria) || !is_array($resolver) || empty($resolver[\'colMeta\'])) return $criteria;',
                           array('S-sort-alone')),
    'group-map'   => array('journal_export.php', "\$byWho[strtoupper((\$wm['kind'] === 'field' ? '__JOURNAL_FIELD__' : (\$wm['kind'] === 'by' ? '__JOURNAL_BY__' : '__JOURNAL_ON__')) . \$wm['key'])]", "\$byWho[strtoupper((\$wm['kind'] === 'by' ? '__JOURNAL_BY__' : '__JOURNAL_ON__') . \$wm['key'])]",
                           array('S-group', 'S-group-alone', 'D-group', 'TX-group', 'LK-group')),
    'group-gate'  => array('journal_export.php', 'if (!is_array($resolver) || (empty($resolver[\'colMeta\']) && empty($resolver[\'whoMeta\'])) || !is_string($groupBy)) return $groupBy;', 'if (!is_array($resolver) || empty($resolver[\'colMeta\']) || !is_string($groupBy)) return $groupBy;',
                           array('S-group-alone', 'D-group', 'TX-group', 'LK-group')),
    'opt-call'    => array('penumbra_search.php', "    \$parsedQuery = _journal_field_option_conditions(\$parsedQuery, \$toggleResolver);\n", '',
                           array('F-old', 'F-old-not', 'F-oldname', 'F-alone', 'F-grouped', 'PK-enc')),   // (sibenc) PK-enc types an old label
    'opt-cur'     => array('penumbra_search.php', "isset(\$fo['cur'][\$want]) || ", '',
                           array('F-current-wins')),
    'opt-ops'     => array('penumbra_search.php', "        if (!in_array(\$op, array('=', '==', '!=', '<>', \"\\xE2\\x89\\xA0\"), true)) continue;\n        \$bare", "        \$bare",
                           array('F-contains')),
    'filter-gate' => array('penumbra_search.php', "if (\$toggleResolver && (!empty(\$toggleResolver['colNames']) || !empty(\$toggleResolver['whoNames']) || !empty(\$toggleResolver['notesCols']))) {", "if (\$toggleResolver && (!empty(\$toggleResolver['colNames']) || !empty(\$toggleResolver['notesCols']))) {",
                           array('F-alone', 'D-filter', 'D-bucket', 'TX-filter', 'LK-filter')),
    'sum-gate'    => array('schedule_runner.php', "if (!is_array(\$resolver) || (empty(\$resolver['colMeta']) && empty(\$resolver['whoMeta'])) || !is_array(\$state)) return \$state;", "if (!is_array(\$resolver) || empty(\$resolver['colMeta']) || !is_array(\$state)) return \$state;",
                           array('H-sum-alone')),
    'sum-map'     => array('schedule_runner.php', "\$from = strtoupper((\$wm['kind'] === 'field' ? '__JOURNAL_FIELD__' : (\$wm['kind'] === 'by' ? '__JOURNAL_BY__' : '__JOURNAL_ON__')) . \$wm['key']);", "\$from = strtoupper((\$wm['kind'] === 'by' ? '__JOURNAL_BY__' : '__JOURNAL_ON__') . \$wm['key']);",
                           array('H-sum', 'H-sum-alone', 'TX-sum', 'LK-sum')),
    'hl-map'      => array('schedule_runner.php', "if (!empty(\$jt['whoMeta'])) foreach (\$jt['whoMeta'] as \$wm) \$map[strtoupper((\$wm['kind'] === 'field' ? '__JOURNAL_FIELD__' : (\$wm['kind'] === 'by' ? '__JOURNAL_BY__' : '__JOURNAL_ON__')) . \$wm['key'])] = (string)\$wm['name'];", "if (!empty(\$jt['whoMeta'])) foreach (\$jt['whoMeta'] as \$wm) \$map[strtoupper((\$wm['kind'] === 'by' ? '__JOURNAL_BY__' : '__JOURNAL_ON__') . \$wm['key'])] = (string)\$wm['name'];",
                           array('H-hl')),
    'screen'      => array('schedule_runner.php', "        if (\$fm['kind'] !== 'field') continue;", "        continue;",
                           array('H-order')),
    'places'      => array('schedule_runner.php', "\$page[(string)\$wm['name']] = (\$wm['kind'] === 'field' ? '__JOURNAL_FIELD__' : (\$wm['kind'] === 'by' ? '__JOURNAL_BY__' : '__JOURNAL_ON__')) . \$wm['key'];", "\$page[(string)\$wm['name']] = (\$wm['kind'] === 'by' ? '__JOURNAL_BY__' : '__JOURNAL_ON__') . \$wm['key'];",
                           array('H-places', 'H-places-hidden')),
    'snip-gate'   => array('schedule_runner.php', "if (!\$jt || (empty(\$jt['colNames']) && empty(\$jt['whoNames']) && empty(\$jt['notesCols']))) return \$out;", "if (!\$jt || (empty(\$jt['colNames']) && empty(\$jt['notesCols']))) return \$out;",
                           array('H-snipcols')),
    'tree-gate'   => array('schedule_runner.php', "if (!is_array(\$tree) || !\$jt || (empty(\$jt['colNames']) && empty(\$jt['whoNames']) && empty(\$jt['notesCols']))) return \$tree;", "if (!is_array(\$tree) || !\$jt || (empty(\$jt['colNames']) && empty(\$jt['notesCols']))) return \$tree;",
                           array('H-sniptree')),
    'gs-gate'     => array('schedule_runner.php', "if (\$jtRes && (!empty(\$jtRes['colNames']) || !empty(\$jtRes['whoNames']) || !empty(\$jtRes['notesCols']))) {", "if (\$jtRes && (!empty(\$jtRes['colNames']) || !empty(\$jtRes['notesCols']))) {",
                           array('H-wired')),
    'orders-wire' => array('schedule_runner.php', "            if (\$_jfOrders) \$state['customSortOrders'] = \$_jfOrders;\n", '',
                           array('H-wired')),
);
// What the build before the change gets wrong (frozen from its first control run, on the live build of 2026-11-11).
$CONTROL_RED = array('R-names', 'R-values', 'R-parked', 'R-nowho', 'R-alone', 'R-clean', 'R-alias', 'X-columns',
    'S-sort', 'S-sort-alone', 'S-group', 'S-group-alone', 'S-orders', 'S-orders-own', 'S-orders-sort',
    'F-label', 'F-old', 'F-old-not', 'F-current-wins', 'F-oldname', 'F-retired', 'F-empty', 'F-alone', 'F-other', 'F-grouped',
    'H-sum', 'H-sum-alone', 'H-hl', 'H-order', 'H-places', 'H-places-hidden', 'H-snipcols', 'H-sniptree', 'H-wired',
    'D-names', 'D-values', 'D-alias', 'D-noorder', 'D-alone', 'D-filter', 'D-caps', 'D-group', 'D-bucket',   // (2026-11-12) the build before pick lists reads no date column either
    'TX-names', 'TX-values', 'TX-alias', 'TX-noorder', 'TX-alone', 'TX-filter', 'TX-group', 'TX-sort', 'TX-sum', 'TX-caps', 'TX-unread', 'TX-enc',   // (2026-12-19) nor a text column
    'LK-names', 'LK-values', 'LK-alias', 'LK-noorder', 'LK-alone', 'LK-filter', 'LK-group', 'LK-sort', 'LK-sum', 'LK-caps', 'LK-unread', 'LK-enc',   // nor a lookup column
    'PK-enc', 'PK-order', 'PK-own', 'NT-enc', 'NT-shared');   // (2026-12-20, sibenc) nor an encoded pick label or note
// ...every "as before" assert (R-toggles, R-alone-nokey, R-none, R-noquery, R-readfail, X-snapshot, X-strip, F-regex,
// F-contains, F-bare, F-clean) PASSES on the old build.

$EXPECT = array('P-loaded', 'P-lifted',
    'R-names', 'R-values', 'R-parked', 'R-toggles', 'R-nowho', 'R-alone', 'R-alone-nokey', 'R-none', 'R-noquery', 'R-readfail', 'R-clean', 'R-alias',
    'X-snapshot', 'X-strip', 'X-columns',
    'S-sort', 'S-sort-alone', 'S-group', 'S-group-alone', 'S-orders', 'S-orders-own', 'S-orders-sort',
    'F-label', 'F-old', 'F-old-not', 'F-current-wins', 'F-regex', 'F-contains', 'F-oldname', 'F-retired', 'F-empty', 'F-alone', 'F-bare', 'F-other', 'F-grouped', 'F-clean',
    'H-sum', 'H-sum-alone', 'H-hl', 'H-order', 'H-places', 'H-places-hidden', 'H-snipcols', 'H-sniptree', 'H-wired',
    'D-names', 'D-values', 'D-alias', 'D-noorder', 'D-alone', 'D-filter', 'D-caps', 'D-group', 'D-bucket',   // (2026-11-12) date columns
    'TX-names', 'TX-values', 'TX-alias', 'TX-noorder', 'TX-alone', 'TX-filter', 'TX-group', 'TX-sort', 'TX-sum', 'TX-caps', 'TX-unread', 'TX-enc',   // (2026-12-19) text columns
    'LK-names', 'LK-values', 'LK-alias', 'LK-noorder', 'LK-alone', 'LK-filter', 'LK-group', 'LK-sort', 'LK-sum', 'LK-caps', 'LK-unread', 'LK-enc',   // (2026-12-19) lookup columns
    'PK-enc', 'PK-order', 'PK-own', 'NT-enc', 'NT-shared');   // (2026-12-20, sibenc) a pick label and a row's notes encoded

function plo_files($app, $APP) {
    $files = array();
    foreach (array('journal_export.php', 'penumbra_search.php', 'schedule_runner.php') as $f) {
        $p = file_exists($app . '/' . $f) ? $app . '/' . $f : $APP . '/' . $f;
        $files[$f] = file_get_contents($p);
    }
    return $files;
}
function plo_mutate($files, $name, $MUTANTS) {
    list($mf, $old, $new) = $MUTANTS[$name];
    $crlf = strpos($files[$mf], "\r\n") !== false;
    if ($crlf) { $old = str_replace("\n", "\r\n", $old); $new = str_replace("\n", "\r\n", $new); }
    $c = substr_count($files[$mf], $old);
    if ($c !== 1) { fwrite(STDERR, "mutant $name: anchor found $c times\n"); exit(2); }
    $files[$mf] = str_replace($old, $new, $files[$mf]);
    return $files;
}
function plo_run_child($files) {
    $dir = sys_get_temp_dir() . DIRECTORY_SEPARATOR . 'pnb_picklist_out_' . getmypid() . '_' . mt_rand(1000, 9999);
    if (!preg_match('/pnb_picklist_out_\d+_\d{4}$/', $dir)) { fwrite(STDERR, "bad temp dir\n"); exit(2); }
    mkdir($dir);
    foreach ($files as $f => $src) file_put_contents($dir . '/' . $f, $src);
    $cmd = '"' . PHP_BINARY . '" -n -d extension_dir=//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext -d extension=mbstring "' . __FILE__ . '"';
    $env = array('PNB_PLO_CHILD' => $dir, 'SystemRoot' => getenv('SystemRoot'), 'TEMP' => getenv('TEMP'), 'TMP' => getenv('TMP'));
    $p = proc_open($cmd, array(1 => array('pipe', 'w'), 2 => array('pipe', 'w')), $pipes, null, $env);
    $out = stream_get_contents($pipes[1]); $err = stream_get_contents($pipes[2]);
    fclose($pipes[1]); fclose($pipes[2]); proc_close($p);
    foreach (array_keys($files) as $f) if (file_exists($dir . '/' . $f)) unlink($dir . '/' . $f);
    rmdir($dir);
    $res = json_decode($out, true);
    if (!is_array($res)) return array(array('FATAL', false, substr($out . ' ' . $err, 0, 1500)));
    return $res;
}
function plo_eval($res, $EXPECT) {
    $got = array(); $out = array();
    foreach ($res as $r) $got[$r[0]] = $r;
    foreach ($EXPECT as $id) $out[] = isset($got[$id]) ? $got[$id] : array($id, false, 'NOT RECORDED');
    foreach ($got as $id => $r) if (!in_array($id, $EXPECT, true)) $out[] = array($id, false, 'UNEXPECTED ' . $r[2]);
    return $out;
}

$base = plo_files($app, $APP);
echo 'build: ' . $app . "\n";
if ($allMutants || $oneMutant) {
    $ok = 0; $bad = 0;
    foreach (($oneMutant ? explode(',', $oneMutant) : array_keys($MUTANTS)) as $m) {
        $res = plo_eval(plo_run_child(plo_mutate($base, $m, $MUTANTS)), $EXPECT);
        $red = array(); foreach ($res as $r) if (!$r[1]) $red[] = $r[0];
        $must = $MUTANTS[$m][3]; sort($red); sort($must);
        $good = ($red === $must);
        $good ? $ok++ : $bad++;
        printf("  %s  mutant %-12s turns %s red   [red: %s]\n", $good ? 'PASS' : 'FAIL', $m, implode(' ', $MUTANTS[$m][3]), implode(' ', $red));
        if (!$good) foreach ($res as $r) if (!$r[1]) printf("        %-16s %s\n", $r[0], substr($r[2], 0, 300));
    }
    printf("SUMMARY mutants ok=%d bad=%d\n%s\n", $ok, $bad, ($bad === 0 && $ok > 0) ? 'RESULT: GREEN' : 'RESULT: RED');
    exit($bad ? 1 : 0);
}
$res = plo_eval(plo_run_child($base), $EXPECT);
$p = 0; $f = 0; $failed = array();
foreach ($res as $r) { printf("  %s  %-16s %s\n", $r[1] ? 'PASS' : 'FAIL', $r[0], substr($r[2], 0, 400)); if ($r[1]) $p++; else { $f++; $failed[] = $r[0]; } }
printf("TOTAL pass=%d fail=%d   failed: %s\n", $p, $f, implode(' ', $failed));
if ($control) {
    if ($CONTROL_RED === null) { echo "CONTROL: not frozen yet - red set: " . implode(' ', $failed) . "\nRESULT: RED\n"; exit(1); }
    $a = $failed; $b = $CONTROL_RED; sort($a); sort($b);
    echo ($a === $b) ? "CONTROL: exactly CONTROL_RED fails\nRESULT: GREEN\n" : "CONTROL: red set differs from CONTROL_RED\nRESULT: RED\n";
    exit($a === $b ? 0 : 1);
}
echo $f ? "RESULT: RED\n" : "RESULT: GREEN\n";
exit($f ? 1 : 0);

// =============================================================================
// THE CHILD: the build's three files, a fake database
// =============================================================================
function queryViaOci8($sql, $binds = array()) {
    $GLOBALS['Q'][] = $sql;
    if (stripos($sql, 'FROM PENUMBRA_REPORTS') !== false) return array(array('ID' => 7));
    if (strpos($sql, 'STATE = 2') !== false) {
        if ($GLOBALS['DB']['fieldFail'] !== null) throw new Exception($GLOBALS['DB']['fieldFail']);
        return $GLOBALS['DB']['fields'];
    }
    if (strpos($sql, 'STATE = 1') !== false) return $GLOBALS['DB']['marks'];
    // (2026-12-20, sibenc) row notes: a check's own (NT-*), else none
    if (stripos($sql, 'NOTE_TEXT') !== false && stripos($sql, 'FROM PENUMBRA_JOURNAL') !== false) return $GLOBALS['DB']['notes'];
    if (stripos($sql, 'FROM PENUMBRA_JOURNAL') !== false) return array();   // row notes: none
    return array();
}
function plo_db_reset() {
    $park = defined('JOURNAL_PARK_OPEN') ? JOURNAL_PARK_OPEN : "\xE2\x90\x82";
    $GLOBALS['Q'] = array();
    $GLOBALS['DB'] = array('fieldFail' => null, 'notes' => array(),
        'marks' => array(array('TOGGLE_KEY' => 'rev', 'ROW_KEY' => 'P-1', 'UPDATED_BY' => 'ann', 'UPDATED_ON' => '2026-11-09')),
        'fields' => array(
            array('TOGGLE_KEY' => 'f1', 'ROW_KEY' => 'P-1', 'FIELD_VALUE' => 'o2', 'UPDATED_BY' => 'jdoe', 'UPDATED_ON' => '2026-11-10'),
            array('TOGGLE_KEY' => 'f1', 'ROW_KEY' => 'P-2', 'FIELD_VALUE' => null, 'UPDATED_BY' => 'x', 'UPDATED_ON' => '2026-11-10'),
            array('TOGGLE_KEY' => 'f1', 'ROW_KEY' => 'P-3', 'FIELD_VALUE' => 'o4', 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-11-08'),
            array('TOGGLE_KEY' => 'f1', 'ROW_KEY' => 'P-4', 'FIELD_VALUE' => 'o9', 'UPDATED_BY' => 'lee', 'UPDATED_ON' => '2026-11-07'),
            array('TOGGLE_KEY' => 'f1', 'ROW_KEY' => 'P-5', 'FIELD_VALUE' => 'o3', 'UPDATED_BY' => 'pat', 'UPDATED_ON' => '2026-11-06'),
            array('TOGGLE_KEY' => 'f1', 'ROW_KEY' => $park . 'OLD' . "\xE2\x90\x83" . 'P-2', 'FIELD_VALUE' => 'o1', 'UPDATED_BY' => 'old', 'UPDATED_ON' => '2026-01-01'),
            array('TOGGLE_KEY' => 'f2', 'ROW_KEY' => 'P-1', 'FIELD_VALUE' => 'o2', 'UPDATED_BY' => 'jdoe', 'UPDATED_ON' => '2026-11-10'),
            array('TOGGLE_KEY' => 'rev', 'ROW_KEY' => 'P-2', 'FIELD_VALUE' => 'o1', 'UPDATED_BY' => 'odd', 'UPDATED_ON' => '2026-11-10'),
        ));
}
function plo_rows() {
    $out = array();
    foreach (array(array('P-1', 'Alpha', 'x'), array('P-2', 'Beta', 'y'), array('P-3', 'Gamma', 'y'), array('P-4', 'Delta', 'y'), array('P-5', 'Epsilon', 'y')) as $r) {
        $out[] = array('PROPOSAL ID' => $r[0], 'TITLE' => $r[1], 'STATUS' => $r[2]);
    }
    return $out;
}
function plo_fields() {
    return array(
        array('key' => 'f1', 'type' => 'pick', 'label' => 'Progress', 'oldLabels' => array('Stage'), 'options' => array(
            array('id' => 'o1', 'label' => 'Not started', 'color' => 'grey'),
            array('id' => 'o2', 'label' => 'In progress', 'color' => 'blue', 'oldLabels' => array('Started', 'Done')),
            array('id' => 'o3', 'label' => 'Done', 'color' => 'green'),
            array('id' => 'o4', 'label' => 'Parked', 'retired' => true))),
        array('key' => 'f2', 'type' => 'pick', 'label' => 'Status', 'options' => array(
            array('id' => 'o1', 'label' => 'Open'), array('id' => 'o2', 'label' => 'Closed'))));
}
function plo_state($over = array()) {
    $vo = array('journalEnabled' => true, 'journalKeyColumns' => array('PROPOSAL ID'),
        'journalToggles' => array(array('key' => 'rev', 'label' => 'Reviewed')), 'journalToggleWho' => true,
        'journalFields' => plo_fields());
    foreach ($over as $k => $v) { if ($v === null) unset($vo[$k]); else $vo[$k] = $v; }
    return array('viewOptions' => $vo);
}
function plo_res($over = array()) {
    $rows = plo_rows();
    return journalExportToggleResolver('rpt', plo_state($over), array_keys($rows[0]));
}
function plo_lift($src, $name) {
    $p = strpos($src, "function $name(");
    if ($p === false) return null;
    $toks = token_get_all('<?php ' . substr($src, $p)); $out = ''; $depth = 0; $open = false;
    foreach ($toks as $t) {
        $s = is_array($t) ? $t[1] : $t;
        if (is_array($t) && $t[0] === T_OPEN_TAG) continue;
        $out .= $s;
        if ($s === '{' || (is_array($t) && ($t[0] === T_CURLY_OPEN || $t[0] === T_DOLLAR_OPEN_CURLY_BRACES))) { $depth++; $open = true; }
        if ($s === '}') { $depth--; if ($open && $depth === 0) break; }
    }
    return $out;
}

function plo_child($dir) {
    ini_set('display_errors', 'stderr');   // a warning on stdout would spoil the JSON (a control run's build lacks the new keys)
    $R = array();
    $A = function ($id, $ok, $detail = '') use (&$R) { $R[] = array($id, (bool)$ok, is_string($detail) ? $detail : json_encode($detail, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)); };
    require $dir . '/journal_export.php';
    require $dir . '/penumbra_search.php';
    $A('P-loaded', function_exists('journalExportToggleResolver') && function_exists('php_apply_search_filter'), 'the build: ' . $dir);
    $runner = file_get_contents($dir . '/schedule_runner.php');
    $lifted = array();
    foreach (array('penumbra_sched_toggle_summaries', 'penumbra_hl_reads_column', 'penumbra_hl_journal_rules', 'penumbra_sched_journal_screen_order',
                   'penumbra_sched_journal_places', '_snippet_journal_toggles', '_snippet_merge_journal_cols', '_snippet_normalize_toggle_tree',
                   'penumbra_custom_sort_entry', 'get_custom_sort_comparator',
                   // (2026-12-19) what get_custom_sort_comparator() calls since pvsweep2 (#38): main.js compareValues()'s twin
                   'pvsw2_sort_key', 'pvsw2_val_info', 'pvsw2_compare_values', '_penumbra_summary_clean_number',
                   'penumbra_custom_order_map') as $fn) {   // (2026-12-23, ntsweep) its order map, since sumdec2
        $src = plo_lift($runner, $fn);
        if ($src !== null && !function_exists($fn)) { eval($src); $lifted[] = $fn; }
    }
    $A('P-lifted', count($lifted) === 15, $lifted);
    $col = function ($rows, $name) { return implode(',', array_map(function ($r) use ($name) { return isset($r[$name]) ? (string)$r[$name] : '-'; }, $rows)); };
    $vals = function ($res, $name) {
        $o = array();
        foreach (plo_rows() as $r) { $v = journalExportToggleRowValues($res, $r); $o[] = array_key_exists($name, $v) ? $v[$name] : '-'; }
        return implode(',', $o);
    };

    // ---- R: the resolver ----------------------------------------------------------------------------------------
    plo_db_reset();
    $res = plo_res();
    $A('R-names', is_array($res) && $res['colNames'] === array('REVIEWED')
        && $res['whoNames'] === array('REVIEWED BY', 'REVIEWED ON', 'PROGRESS', 'PROGRESS BY', 'PROGRESS ON', 'STATUS_2', 'STATUS BY', 'STATUS ON')
        && isset($res['fieldNames']) && $res['fieldNames'] === array('PROGRESS', 'STATUS_2'),
        is_array($res) ? array($res['colNames'], $res['whoNames'], isset($res['fieldNames']) ? $res['fieldNames'] : null) : 'no resolver');
    $A('R-values', is_array($res) && $vals($res, 'PROGRESS') === 'In progress,,Parked,(unknown option),Done'
        && $vals($res, 'PROGRESS BY') === 'jdoe,,kim,lee,pat' && $vals($res, 'PROGRESS ON') === '2026-11-10,,2026-11-08,2026-11-07,2026-11-06'
        && $vals($res, 'STATUS_2') === 'Closed,,,,',
        is_array($res) ? array($vals($res, 'PROGRESS'), $vals($res, 'PROGRESS BY'), $vals($res, 'PROGRESS ON'), $vals($res, 'STATUS_2')) : 'no resolver');
    $A('R-parked', is_array($res) && isset($res['whoMap']['f1']) && count($res['whoMap']['f1']) === 4, 'rows read for f1: ' . (is_array($res) && isset($res['whoMap']['f1']) ? implode(' ', array_keys($res['whoMap']['f1'])) : '-'));
    $A('R-toggles', is_array($res) && $vals($res, 'REVIEWED') === '1,0,0,0,0' && $vals($res, 'REVIEWED BY') === 'ann,,,,',
        'a STATE 2 row under a toggle key marks nothing: ' . (is_array($res) ? $vals($res, 'REVIEWED') : '-'));
    plo_db_reset();
    $r2 = plo_res(array('journalToggleWho' => false));
    $A('R-nowho', is_array($r2) && $r2['whoNames'] === array('PROGRESS', 'STATUS_2'), is_array($r2) ? $r2['whoNames'] : 'no resolver');
    plo_db_reset();
    $alone = plo_res(array('journalToggles' => array(), 'journalToggleWho' => false));
    $A('R-alone', is_array($alone) && $alone['colNames'] === array() && $alone['whoNames'] === array('PROGRESS', 'STATUS_2') && $vals($alone, 'PROGRESS') === 'In progress,,Parked,(unknown option),Done',
        is_array($alone) ? array($alone['colNames'], $alone['whoNames']) : 'no resolver for a report whose only journal column is a pick list');
    plo_db_reset();
    $A('R-alone-nokey', plo_res(array('journalToggles' => array(), 'journalKeyColumns' => array())) === null, 'no key columns: none');
    plo_db_reset();
    $none = plo_res(array('journalToggles' => array(), 'journalFields' => null));
    $A('R-none', $none === null, 'no toggle, no pick list, no notes: none, as before');
    plo_db_reset();
    plo_res(array('journalFields' => null));
    $q2 = 0; foreach ($GLOBALS['Q'] as $q) if (strpos($q, 'STATE = 2') !== false) $q2++;
    $A('R-noquery', $q2 === 0, 'no pick list: their rows are not read (' . $q2 . ' reads)');
    plo_db_reset(); $GLOBALS['DB']['fieldFail'] = 'ORA-00904: "FIELD_VALUE": invalid identifier';
    $rf = plo_res();
    plo_db_reset(); $GLOBALS['DB']['fieldFail'] = 'ORA-00904: "FIELD_VALUE": invalid identifier';
    $rfa = plo_res(array('journalToggles' => array()));
    $A('R-readfail', is_array($rf) && $rf['colNames'] === array('REVIEWED') && $rf['whoNames'] === array('REVIEWED BY', 'REVIEWED ON') && $rfa === null,
        'a table without FIELD_VALUE: the toggles as before, no pick list column; ' . json_encode(is_array($rf) ? $rf['whoNames'] : null) . ' / alone: ' . json_encode($rfa === null));
    plo_db_reset();
    $f = plo_fields();
    $messy = array(
        array('key' => 'd1', 'type' => 'multi', 'label' => 'When', 'options' => array()),   // (2026-11-12) 'date' is a type now: D-*; (2026-12-19) 'lookup' too: LK-*
        array('key' => 'REV', 'type' => 'pick', 'label' => 'Clash', 'options' => array()),
        array('key' => '__x', 'type' => 'pick', 'label' => 'Reserved', 'options' => array()),
        array('key' => 'F1', 'type' => 'pick', 'label' => 'Progress', 'oldLabels' => array('Stage'), 'options' => array_merge(
            array(array('id' => 'x1', 'label' => 'bad id'), array('id' => 'o2', 'label' => 'In progress', 'oldLabels' => array('Started'))),
            array(array('id' => 'o2', 'label' => 'duplicate')), $f[0]['options'])),
        array('key' => 'f1', 'type' => 'pick', 'label' => 'Again', 'options' => array()),
        array('key' => 'f2', 'type' => 'pick', 'label' => '', 'options' => array(array('id' => 'o1', 'label' => '   '))),
        array('key' => 'f3', 'type' => 'pick', 'label' => 'Three', 'options' => array()),
        array('key' => 'f4', 'type' => 'pick', 'label' => 'Four', 'options' => array()),
        array('key' => 'f5', 'type' => 'pick', 'label' => 'Five', 'options' => array()));
    $rc = plo_res(array('journalFields' => $messy, 'journalToggleWho' => false));
    $rcOrd = function ($n) use ($rc) { return (is_array($rc) && isset($rc['fieldOpts'][$n]['order'])) ? $rc['fieldOpts'][$n]['order'] : null; };
    $A('R-clean', is_array($rc) && isset($rc['fieldNames']) && $rc['fieldNames'] === array('PROGRESS', 'STATUS_2', 'THREE', 'FOUR')
        && $rcOrd('PROGRESS') === array('In progress', 'Not started', 'Done', 'Parked') && $rcOrd('STATUS_2') === array('o1'),
        is_array($rc) ? array(isset($rc['fieldNames']) ? $rc['fieldNames'] : null, $rcOrd('PROGRESS'), $rcOrd('STATUS_2')) : 'no resolver');
    $A('R-alias', is_array($res) && isset($res['aliasMap']['STAGE']) && $res['aliasMap']['STAGE'] === 'PROGRESS'
        && isset($res['aliasMap']['STAGE BY']) && $res['aliasMap']['STAGE BY'] === 'PROGRESS BY' && isset($res['aliasMap']['STAGE ON']) && $res['aliasMap']['STAGE ON'] === 'PROGRESS ON',
        is_array($res) ? $res['aliasMap'] : null);

    // ---- X: a snapshot never carries them; a comparison strips them; the output's columns -------------------------
    $snap = journalDecorateRowsWithToggles(plo_rows(), array('journalToggleResolver' => $res));
    $A('X-snapshot', isset($snap[0]['REVIEWED']) && !isset($snap[0]['PROGRESS']) && !isset($snap[0]['STATUS_2']), array_keys($snap[0]));
    $full = plo_rows(); foreach ($full as $i => $r) foreach (journalExportToggleRowValues($res, $r) as $n => $v) $full[$i][$n] = $v;
    $st = journalStripWhoCols($full, $res);
    $A('X-strip', !isset($st[0]['PROGRESS']) && !isset($st[0]['PROGRESS BY']) && !isset($st[0]['STATUS_2']) && isset($st[0]['REVIEWED']), array_keys($st[0]));
    plo_db_reset();
    $rows = plo_rows();
    $jt = journalExportToggleColumns('rpt', plo_state(), $rows);
    $A('X-columns', in_array('PROGRESS', $jt['whoNames'], true) && in_array('STATUS_2', $jt['whoNames'], true) && $jt['colNames'] === array('REVIEWED')
        && $col($rows, 'PROGRESS') === 'In progress,,Parked,(unknown option),Done' && $col($rows, 'STATUS') === 'x,y,y,y,y',
        array($jt['colNames'], $jt['whoNames'], $col($rows, 'PROGRESS')));

    // ---- S: a saved sort / grouping by the page's names; the list's order ------------------------------------------
    $sc = journalExportMapSortCriteria(array(
        array('colIdentifier' => '__JOURNAL_FIELD__f1', 'colIndex' => '__JOURNAL_FIELD__f1', 'direction' => 'asc'),
        array('colIdentifier' => '__JOURNAL_BY__f1', 'direction' => 'asc'), array('colIdentifier' => 'Stage', 'direction' => 'asc'),
        array('colIdentifier' => '__JOURNAL_TOGGLE__rev', 'direction' => 'asc')), $res);
    $A('S-sort', $sc[0]['colIdentifier'] === 'PROGRESS' && $sc[0]['colIndex'] === 'PROGRESS' && $sc[1]['colIdentifier'] === 'PROGRESS BY'
        && $sc[2]['colIdentifier'] === 'PROGRESS' && $sc[3]['colIdentifier'] === 'REVIEWED', array_map(function ($c) { return $c['colIdentifier']; }, $sc));
    $sca = is_array($alone) ? journalExportMapSortCriteria(array(array('colIdentifier' => '__JOURNAL_FIELD__F1', 'direction' => 'asc')), $alone) : null;
    $A('S-sort-alone', $sca && $sca[0]['colIdentifier'] === 'PROGRESS', $sca);
    $A('S-group', journalExportToggleGroupBy('__JOURNAL_FIELD__f1,TITLE', $res) === 'PROGRESS,TITLE' && journalExportToggleGroupBy('Stage', $res) === 'PROGRESS'
        && journalExportToggleGroupBy('__JOURNAL_ON__f1', $res) === 'PROGRESS ON' && journalExportToggleGroupBy('__JOURNAL_TOGGLE__rev', $res) === 'REVIEWED',
        array(journalExportToggleGroupBy('__JOURNAL_FIELD__f1,TITLE', $res), journalExportToggleGroupBy('Stage', $res), journalExportToggleGroupBy('__JOURNAL_ON__f1', $res)));
    $A('S-group-alone', is_array($alone) && journalExportToggleGroupBy('__JOURNAL_FIELD__f1', $alone) === 'PROGRESS', is_array($alone) ? journalExportToggleGroupBy('__JOURNAL_FIELD__f1', $alone) : 'no resolver');
    $hasOrders = function_exists('journalExportFieldSortOrders');
    $so = $hasOrders ? journalExportFieldSortOrders(array(), $res) : null;
    $A('S-orders', $so === array('PROGRESS' => array('values' => array('Not started', 'In progress', 'Done', 'Parked')), 'STATUS_2' => array('values' => array('Open', 'Closed'))), $so);
    $own = array('__JOURNAL_FIELD__F1' => array('values' => array('Done', 'Not started')), 'status_2' => array('values' => array('Closed')));
    $so2 = $hasOrders ? journalExportFieldSortOrders($own, $res) : null;
    $A('S-orders-own', is_array($so2) && isset($so2['PROGRESS']) && $so2['PROGRESS']['values'] === array('Done', 'Not started') && !isset($so2['STATUS_2']) && $so2['status_2']['values'] === array('Closed'),
        'the report\'s own order for the column wins: ' . json_encode($so2));
    $sorted = null;
    if (is_array($so) && function_exists('get_custom_sort_comparator')) {
        $cmp = get_custom_sort_comparator($so, 'progress');
        $sorted = array('Done', '', 'In progress', '(unknown option)', 'Not started', 'Parked');
        if ($cmp) usort($sorted, $cmp);
    }
    $A('S-orders-sort', $sorted === array('Not started', 'In progress', 'Done', 'Parked', '', '(unknown option)'), 'the runner\'s comparator: ' . json_encode($sorted));

    // ---- F: task filters (php_apply_search_filter, as the runner and ?json=1 &search= call it) --------------------
    $ids = function ($q, $r = null, $mode = 'standard') use ($res) {
        $data = plo_rows();
        if ($mode === 'grouped') $data = array('G' => array('rows' => $data));
        $out = php_apply_search_filter($data, $mode, $q, null, $r === null ? $res : $r);
        if ($mode === 'grouped') $out = isset($out['G']['rows']) ? $out['G']['rows'] : array();
        return implode(',', array_map(function ($x) { return $x['PROPOSAL ID']; }, is_array($out) ? $out : array()));
    };
    $A('F-label', $ids('Progress = "In progress"') === 'P-1', $ids('Progress = "In progress"'));
    $A('F-old', $ids('Progress = Started') === 'P-1' && $ids("Progress = 'started'") === 'P-1', 'an option\'s old label: ' . $ids('Progress = Started') . ' / ' . $ids("Progress = 'started'"));
    $A('F-old-not', $ids('Progress != Started') === 'P-2,P-3,P-4,P-5', $ids('Progress != Started'));
    $A('F-current-wins', $ids('Progress = Done') === 'P-5', 'a label an option has now wins over an old one: ' . $ids('Progress = Done'));
    $A('F-regex', $ids('Progress = /Started/') === '', 'a regex is read as written: ' . $ids('Progress = /Started/'));
    $A('F-contains', $ids('Progress contains Started') === '', 'a contains is read as written: ' . $ids('Progress contains Started'));
    $A('F-oldname', $ids('Stage = Started') === 'P-1', 'a renamed list\'s old name, an option\'s old label: ' . $ids('Stage = Started'));
    $A('F-retired', $ids('Progress = Parked') === 'P-3', $ids('Progress = Parked'));
    $A('F-empty', $ids('Progress = empty') === 'P-2', $ids('Progress = empty'));
    $A('F-alone', is_array($alone) && $ids('Progress = Started', $alone) === 'P-1', is_array($alone) ? $ids('Progress = Started', $alone) : 'no resolver');
    $A('F-bare', $ids('Closed') === '' && $ids('jdoe') === '', 'a bare word reads the data\'s own columns: ' . $ids('Closed') . '|' . $ids('jdoe'));
    $A('F-other', $ids('Status_2 = Closed') === 'P-1' && $ids('Status = x') === 'P-1' && $ids('Status = y') === 'P-2,P-3,P-4,P-5',
        'the list beside a data column of its name: ' . $ids('Status_2 = Closed') . ' / the data column: ' . $ids('Status = x'));
    $A('F-grouped', $ids('Progress = Started', null, 'grouped') === 'P-1', $ids('Progress = Started', null, 'grouped'));
    $fo = php_apply_search_filter(plo_rows(), 'standard', 'Progress != "no such option"', null, $res);
    $A('F-clean', count($fo) === 5 && !isset($fo[0]['PROGRESS']) && !isset($fo[0]['REVIEWED']), 'the rows come back as they were: ' . json_encode(isset($fo[0]) ? array_keys($fo[0]) : null));

    // ---- H: schedule_runner.php -------------------------------------------------------------------------------------
    $sum = function_exists('penumbra_sched_toggle_summaries')
        ? penumbra_sched_toggle_summaries(array('columnSummaries' => array('__JOURNAL_FIELD__F1' => 'count', '__JOURNAL_BY__F1' => 'countDistinct')), $res) : null;
    $A('H-sum', is_array($sum) && isset($sum['columnSummaries']['PROGRESS']) && $sum['columnSummaries']['PROGRESS'] === 'count' && isset($sum['columnSummaries']['PROGRESS BY']), $sum);
    $sum2 = (function_exists('penumbra_sched_toggle_summaries') && is_array($alone)) ? penumbra_sched_toggle_summaries(array('columnSummaries' => array('__JOURNAL_FIELD__F1' => 'count')), $alone) : null;
    $A('H-sum-alone', is_array($sum2) && isset($sum2['columnSummaries']['PROGRESS']), $sum2);
    $hl = null;
    if (function_exists('penumbra_hl_journal_rules')) {
        _snippet_journal_toggles($res);
        $hl = penumbra_hl_journal_rules(array(array('targetColumn' => '__JOURNAL_FIELD__F1', 'condition' => ''), array('targetColumn' => '__JOURNAL_FIELD__NOPE', 'condition' => '')));
        _snippet_journal_toggles(false);
    }
    $A('H-hl', is_array($hl) && count($hl) === 1 && $hl[0]['targetColumn'] === 'PROGRESS', $hl);
    plo_db_reset();
    $rn = plo_res(array('journalRowNotes' => true, 'journalNotesExport' => true));
    $order = null;
    if (function_exists('penumbra_sched_journal_screen_order') && is_array($rn)) {
        $names = array_merge($rn['colNames'], $rn['whoNames'], array($rn['notesName']));
        $order = penumbra_sched_journal_screen_order($rn, $names);
    }
    $A('H-order', $order === array('REVIEWED', 'REVIEWED BY', 'REVIEWED ON', 'PROGRESS', 'PROGRESS BY', 'PROGRESS ON', 'STATUS_2', 'STATUS BY', 'STATUS ON', 'NOTES'), $order);
    $pl = $pl2 = null;
    if (function_exists('penumbra_sched_journal_places')) {
        $journal = penumbra_sched_journal_screen_order($res, array_merge($res['colNames'], $res['whoNames']));
        $keys = array('PROPOSAL ID', 'TITLE', 'STATUS');
        $pl = penumbra_sched_journal_places($keys, $journal, array('columnOrder' => array(0, '__JOURNAL_FIELD__f1', 1, 2)), $keys, $res);
        $pl2 = penumbra_sched_journal_places($keys, $journal, array('columnOrder' => array(0, '__JOURNAL_FIELD__f1', 1, 2),
            'visibleColumns' => array(0, 1, 2)), $keys, $res);
    }
    $pi = is_array($pl) ? array_search('PROGRESS', $pl, true) : false;
    $A('H-places', is_array($pl) && $pi !== false && $pi === array_search('PROPOSAL ID', $pl, true) + 1 && $pl[$pi + 1] === 'PROGRESS BY', 'the saved layout puts it after PROPOSAL ID: ' . json_encode($pl));
    $A('H-places-hidden', is_array($pl2) && !in_array('PROGRESS', $pl2, true) && in_array('PROGRESS BY', $pl2, true), 'a layout that hides it: ' . json_encode($pl2));
    $sc2 = (function_exists('_snippet_merge_journal_cols') && is_array($alone)) ? _snippet_merge_journal_cols(array('PROPOSAL ID', 'TITLE'), $alone) : null;
    $A('H-snipcols', is_array($sc2) && in_array('PROGRESS', $sc2, true) && in_array('STAGE', $sc2, true), $sc2);
    $tree = null;
    if (function_exists('_snippet_normalize_toggle_tree') && is_array($alone)) {
        $alias = journalExportAliasMapFor($alone, array('PROPOSAL ID', 'TITLE'));
        $tree = _snippet_normalize_toggle_tree(array(array('type' => 'condition', 'column' => 'Stage', 'op' => '=', 'value' => 'Done')), $alone, $alias);
    }
    $A('H-sniptree', is_array($tree) && $tree[0]['column'] === 'PROGRESS' && $tree[0]['value'] === 'Done', $tree);
    $w = array(
        substr_count($runner, "if (\$jtRes && (!empty(\$jtRes['colNames']) || !empty(\$jtRes['whoNames']) || !empty(\$jtRes['notesCols']))) {"),   // (2026-12-28, ncols) + a renamed Notes column
        substr_count($runner, "_journal_field_option_conditions(\$rowParts, \$jtRes)"),
        substr_count($runner, "journalExportFieldSortOrders(isset(\$state['customSortOrders'])"),
        substr_count($runner, "if (\$_jfOrders) \$state['customSortOrders'] = \$_jfOrders;"));
    $A('H-wired', $w === array(1, 1, 1, 1), 'the runner\'s group-summary filter and its sort orders: ' . json_encode($w));


    // ---- D: date columns (2026-11-12, DATE_SPEC.md) ---------------------------------------------------------------
    // A field of type 'date': its value is a day, passed through as stored (anything that is not one day shows as
    // "(not a date)"); its who / when columns are "<LABEL> SET BY" / "SET ON"; no custom order (its days sort as
    // text); TODAY in a task filter is the day the task runs; four of each type.
    $dd = function ($n) { return date('Y-m-d', strtotime(($n >= 0 ? '+' : '') . $n . ' days')); };
    $dateDef = array('key' => 'due', 'type' => 'date', 'label' => 'Due', 'oldLabels' => array('Deadline'));
    plo_db_reset();
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'due', 'ROW_KEY' => 'P-1', 'FIELD_VALUE' => '2026-11-21', 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-11-12');
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'due', 'ROW_KEY' => 'P-2', 'FIELD_VALUE' => '2026-02-30', 'UPDATED_BY' => 'lee', 'UPDATED_ON' => '2026-11-11');
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'due', 'ROW_KEY' => 'P-4', 'FIELD_VALUE' => 'o2', 'UPDATED_BY' => 'pat', 'UPDATED_ON' => '2026-11-10');
    $dres = plo_res(array('journalFields' => array_merge(plo_fields(), array($dateDef))));
    $A('D-names', is_array($dres) && isset($dres['fieldNames']) && $dres['fieldNames'] === array('PROGRESS', 'STATUS_2', 'DUE')
        && array_slice($dres['whoNames'], -3) === array('DUE', 'DUE SET BY', 'DUE SET ON') && !isset($dres['fieldOpts']['DUE']),
        is_array($dres) ? array($dres['whoNames'], isset($dres['fieldNames']) ? $dres['fieldNames'] : null, isset($dres['fieldOpts']) ? array_keys($dres['fieldOpts']) : null) : 'no resolver');
    $A('D-values', is_array($dres) && $vals($dres, 'DUE') === '2026-11-21,(not a date),,(not a date),'
        && $vals($dres, 'DUE SET BY') === 'kim,lee,,pat,' && $vals($dres, 'DUE SET ON') === '2026-11-12,2026-11-11,,2026-11-10,',
        is_array($dres) ? array($vals($dres, 'DUE'), $vals($dres, 'DUE SET BY'), $vals($dres, 'DUE SET ON')) : 'no resolver');
    $A('D-alias', is_array($dres) && isset($dres['aliasMap']['DEADLINE'], $dres['aliasMap']['DEADLINE SET ON']) && $dres['aliasMap']['DEADLINE'] === 'DUE'
        && $dres['aliasMap']['DEADLINE SET ON'] === 'DUE SET ON' && !isset($dres['aliasMap']['DEADLINE ON']),
        is_array($dres) ? array_intersect_key($dres['aliasMap'], array('DEADLINE' => 1, 'DEADLINE SET ON' => 1, 'DEADLINE SET BY' => 1, 'DEADLINE ON' => 1)) : 'no resolver');
    $so = (function_exists('journalExportFieldSortOrders') && is_array($dres)) ? journalExportFieldSortOrders(array(), $dres) : null;
    $A('D-noorder', is_array($so) && isset($so['PROGRESS']) && !isset($so['DUE']), is_array($so) ? array_keys($so) : $so);
    plo_db_reset();
    $GLOBALS['DB']['fields'] = array(
        array('TOGGLE_KEY' => 'due', 'ROW_KEY' => 'P-1', 'FIELD_VALUE' => $dd(9), 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-11-12'),
        array('TOGGLE_KEY' => 'due', 'ROW_KEY' => 'P-2', 'FIELD_VALUE' => $dd(0), 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-11-12'),
        array('TOGGLE_KEY' => 'due', 'ROW_KEY' => 'P-4', 'FIELD_VALUE' => $dd(-3), 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-11-12'),
        array('TOGGLE_KEY' => 'due', 'ROW_KEY' => 'P-5', 'FIELD_VALUE' => $dd(2), 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-11-12'));
    $fres = plo_res(array('journalFields' => array($dateDef), 'journalToggles' => null, 'journalToggleWho' => null));
    $A('D-alone', is_array($fres) && isset($fres['fieldNames']) && $fres['fieldNames'] === array('DUE') && $fres['whoNames'] === array('DUE'),
        is_array($fres) ? array($fres['whoNames'], isset($fres['fieldNames']) ? $fres['fieldNames'] : null) : 'no resolver');
    $dq = array('Due < TODAY', 'Due >= TODAY and Due <= TODAY+3', 'Due = empty', 'Deadline < TODAY', 'Due > TODAY+7');
    $dgot = array(); foreach ($dq as $q) $dgot[$q] = is_array($fres) ? $ids($q, $fres) : '-';
    $A('D-filter', $dgot === array('Due < TODAY' => 'P-4', 'Due >= TODAY and Due <= TODAY+3' => 'P-2,P-5', 'Due = empty' => 'P-3',
        'Deadline < TODAY' => 'P-4', 'Due > TODAY+7' => 'P-1'), $dgot);
    // (3b, 2026-11-12) a date column by a period: a grouping level keeps its period on the column's output name (the
    // runner's level spec then reads DUE:ym as it reads a data date column's); a task's filter by a period
    $gb = is_array($fres) ? array(journalExportToggleGroupBy('__JOURNAL_FIELD__due:ym,TITLE', $fres), journalExportToggleGroupBy('Deadline:YM', $fres),
        journalExportToggleGroupBy('Due:year', $fres), journalExportToggleGroupBy('__JOURNAL_FIELD__due', $fres)) : null;
    $A('D-group', is_array($gb) && $gb[0] === 'DUE:ym,TITLE' && $gb[1] === 'DUE:ym' && strtoupper($gb[2]) === 'DUE:YEAR' && $gb[3] === 'DUE', $gb);
    $ml = date('M Y', strtotime('+2 days'));
    $bw = array();
    foreach (array('P-1' => 9, 'P-2' => 0, 'P-4' => -3, 'P-5' => 2) as $pid => $n) if (date('M Y', strtotime(($n >= 0 ? '+' : '') . $n . ' days')) === $ml) $bw[] = $pid;
    $bgot = is_array($fres) ? $ids("Due:ym = '" . $ml . "'", $fres) : '-';
    $A('D-bucket', $bgot === implode(',', $bw), array($ml, $bgot, $bw));
    $many = plo_fields();
    for ($di = 1; $di <= 5; $di++) $many[] = array('key' => 'd' . $di, 'type' => 'date', 'label' => 'Date ' . $di);
    $many[] = array('key' => 'lk', 'type' => 'multi', 'label' => 'Who');
    plo_db_reset();
    $cres = plo_res(array('journalFields' => $many));
    $A('D-caps', is_array($cres) && isset($cres['fieldNames']) && $cres['fieldNames'] === array('PROGRESS', 'STATUS_2', 'DATE 1', 'DATE 2', 'DATE 3', 'DATE 4'),
        is_array($cres) && isset($cres['fieldNames']) ? $cres['fieldNames'] : 'no resolver');

    // ---- TX: text columns (2026-12-19, TEXT_LOOKUP_SPEC.md part A, 8.2) ------------------------------------------
    // A field of type 'text': its value is the text as typed, never read as cell markup (journalNoteCellSafe: a word
    // joiner between the two @ of @@HTML / @@JSON, as a row's notes); its who / when columns are "<LABEL> SET BY" /
    // "SET ON"; no custom order (its texts sort as text); a renamed column's old name still finds it; four per report.
    $textDef = array('key' => 'nx', 'type' => 'text', 'label' => 'Next step', 'oldLabels' => array('Todo'));
    $wj = "\xE2\x81\xA0";
    plo_db_reset();
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'nx', 'ROW_KEY' => 'P-1', 'FIELD_VALUE' => 'Call the PI', 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18');
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'nx', 'ROW_KEY' => 'P-2', 'FIELD_VALUE' => '@@HTML <img src=x onerror=alert(1)>', 'UPDATED_BY' => 'lee', 'UPDATED_ON' => '2026-12-17');
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'nx', 'ROW_KEY' => 'P-4', 'FIELD_VALUE' => "R\xC3\xA9union \xE2\x80\x94 call the PI", 'UPDATED_BY' => 'pat', 'UPDATED_ON' => '2026-12-16');
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'nx', 'ROW_KEY' => 'P-5', 'FIELD_VALUE' => 'see @@json{"a":1}', 'UPDATED_BY' => 'ann', 'UPDATED_ON' => '2026-12-15');
    $tres = plo_res(array('journalFields' => array_merge(plo_fields(), array($textDef))));
    $A('TX-names', is_array($tres) && isset($tres['fieldNames']) && $tres['fieldNames'] === array('PROGRESS', 'STATUS_2', 'NEXT STEP')
        && array_slice($tres['whoNames'], -3) === array('NEXT STEP', 'NEXT STEP SET BY', 'NEXT STEP SET ON') && !isset($tres['fieldOpts']['NEXT STEP']),
        is_array($tres) ? array($tres['whoNames'], isset($tres['fieldNames']) ? $tres['fieldNames'] : null, isset($tres['fieldOpts']) ? array_keys($tres['fieldOpts']) : null) : 'no resolver');
    // (2026-12-20, sweepfix SJ1) ...and HTML-encoded, as query.php hands on every database cell
    $tWant = 'Call the PI|@' . $wj . '@HTML &lt;img src=x onerror=alert(1)&gt;||R' . "\xC3\xA9" . 'union ' . "\xE2\x80\x94" . ' call the PI|see @' . $wj . '@json{&quot;a&quot;:1}';
    $tGot = array(); foreach (plo_rows() as $r) { $v = is_array($tres) ? journalExportToggleRowValues($tres, $r) : array(); $tGot[] = array_key_exists('NEXT STEP', $v) ? $v['NEXT STEP'] : '-'; }
    $A('TX-values', is_array($tres) && implode('|', $tGot) === $tWant
        && $vals($tres, 'NEXT STEP SET BY') === 'kim,lee,,pat,ann' && $vals($tres, 'NEXT STEP SET ON') === '2026-12-18,2026-12-17,,2026-12-16,2026-12-15',
        is_array($tres) ? array(implode('|', $tGot), $vals($tres, 'NEXT STEP SET BY'), $vals($tres, 'NEXT STEP SET ON')) : 'no resolver');
    $A('TX-alias', is_array($tres) && isset($tres['aliasMap']['TODO'], $tres['aliasMap']['TODO SET BY']) && $tres['aliasMap']['TODO'] === 'NEXT STEP'
        && $tres['aliasMap']['TODO SET BY'] === 'NEXT STEP SET BY' && !isset($tres['aliasMap']['TODO BY']),
        is_array($tres) ? array_intersect_key($tres['aliasMap'], array('TODO' => 1, 'TODO SET BY' => 1, 'TODO SET ON' => 1, 'TODO BY' => 1)) : 'no resolver');
    $so = (function_exists('journalExportFieldSortOrders') && is_array($tres)) ? journalExportFieldSortOrders(array(), $tres) : null;
    $A('TX-noorder', is_array($so) && isset($so['PROGRESS']) && !isset($so['NEXT STEP']), is_array($so) ? array_keys($so) : $so);
    plo_db_reset();
    $GLOBALS['DB']['fields'] = array(
        array('TOGGLE_KEY' => 'nx', 'ROW_KEY' => 'P-1', 'FIELD_VALUE' => 'Call the PI', 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18'),
        array('TOGGLE_KEY' => 'nx', 'ROW_KEY' => 'P-2', 'FIELD_VALUE' => 'call the pi', 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18'),
        array('TOGGLE_KEY' => 'nx', 'ROW_KEY' => 'P-4', 'FIELD_VALUE' => 'Email the dean', 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18'),
        array('TOGGLE_KEY' => 'nx', 'ROW_KEY' => 'P-5', 'FIELD_VALUE' => 'Wait for the PI', 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18'));
    $xres = plo_res(array('journalFields' => array($textDef), 'journalToggles' => null, 'journalToggleWho' => null));
    $A('TX-alone', is_array($xres) && isset($xres['fieldNames']) && $xres['fieldNames'] === array('NEXT STEP') && $xres['whoNames'] === array('NEXT STEP'),
        is_array($xres) ? array($xres['whoNames'], isset($xres['fieldNames']) ? $xres['fieldNames'] : null) : 'no resolver');
    $xq = array('Next step = "Call the PI"' => 'P-1,P-2', 'Next step contains PI' => 'P-1,P-2,P-5', 'Next step = empty' => 'P-3',
                'Next step != "Call the PI"' => 'P-3,P-4,P-5', 'Todo contains wait' => 'P-5', 'Next step = Done' => '');
    $xgot = array(); foreach ($xq as $q => $w) $xgot[$q] = is_array($xres) ? $ids($q, $xres) : '-';
    $A('TX-filter', $xgot === $xq, $xgot);
    $gb = is_array($xres) ? array(journalExportToggleGroupBy('__JOURNAL_FIELD__nx,TITLE', $xres), journalExportToggleGroupBy('Todo', $xres)) : null;
    $A('TX-group', is_array($gb) && $gb[0] === 'NEXT STEP,TITLE' && $gb[1] === 'NEXT STEP', $gb);
    $sc = is_array($tres) ? journalExportMapSortCriteria(array(array('colIdentifier' => '__JOURNAL_FIELD__nx', 'direction' => 'asc'),
        array('colIdentifier' => '__JOURNAL_BY__nx', 'direction' => 'asc'), array('colIdentifier' => 'Todo', 'direction' => 'desc')), $tres) : null;
    $A('TX-sort', is_array($sc) && $sc[0]['colIdentifier'] === 'NEXT STEP' && $sc[1]['colIdentifier'] === 'NEXT STEP SET BY' && $sc[2]['colIdentifier'] === 'NEXT STEP',
        is_array($sc) ? array_map(function ($c) { return $c['colIdentifier']; }, $sc) : null);
    $sum = (function_exists('penumbra_sched_toggle_summaries') && is_array($tres))
        ? penumbra_sched_toggle_summaries(array('columnSummaries' => array('__JOURNAL_FIELD__NX' => 'countDistinct', '__JOURNAL_ON__NX' => 'count')), $tres) : null;
    $A('TX-sum', is_array($sum) && isset($sum['columnSummaries']['NEXT STEP'], $sum['columnSummaries']['NEXT STEP SET ON']) && $sum['columnSummaries']['NEXT STEP'] === 'countDistinct', $sum);
    $many = plo_fields();
    for ($ti = 1; $ti <= 5; $ti++) $many[] = array('key' => 't' . $ti, 'type' => 'text', 'label' => 'Text ' . $ti);
    $many[] = array('key' => 'lk', 'type' => 'multi', 'label' => 'Owner');
    plo_db_reset();
    $cres = plo_res(array('journalFields' => $many));
    $A('TX-caps', is_array($cres) && isset($cres['fieldNames']) && $cres['fieldNames'] === array('PROGRESS', 'STATUS_2', 'TEXT 1', 'TEXT 2', 'TEXT 3', 'TEXT 4'),
        'four text columns; a type this build does not know is left out: ' . json_encode(is_array($cres) && isset($cres['fieldNames']) ? $cres['fieldNames'] : 'no resolver'));
    $un = function_exists('journalUnreadNames') ? journalUnreadNames(array('journalToggleWho' => true, 'journalFields' => array($textDef)), array('TITLE'), array('fields')) : null;
    $A('TX-unread', is_array($un) && isset($un['NEXT STEP'], $un['NEXT STEP SET BY'], $un['NEXT STEP SET ON'], $un['TODO'], $un['TODO SET ON']) && !isset($un['NEXT STEP BY']),
        'a text column that could not be read: its names, a filter on them is false: ' . json_encode(is_array($un) ? array_keys($un) : $un));
    // (2026-12-20, sweepfix SJ1) Typed markup comes out HTML-encoded, as query.php hands on a database cell: a scheduled
    // email's rewrite(), {COLUMN} tokens, lookup() and group Mode read text, never a live link. A search reads it as it reads
    // the same text in a database column (NOTE, encoded as query.php encodes it) - but for <...>: (2026-12-23, ntsweep) typed, it is
    // text, found as it was typed, as on the page; in a database cell it is markup.
    $typed = 'Send <draft v2> to "PI" & R&D'; $link = '<a href="https://evil.example/login">Sign in again</a>';
    plo_db_reset();
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'nx', 'ROW_KEY' => 'P-1', 'FIELD_VALUE' => $typed, 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18');
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'nx', 'ROW_KEY' => 'P-3', 'FIELD_VALUE' => $link, 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18');
    $eres = plo_res(array('journalFields' => array_merge(plo_fields(), array($textDef))));
    $eGot = array(); foreach (plo_rows() as $r) { $v = is_array($eres) ? journalExportToggleRowValues($eres, $r) : array(); $eGot[] = array_key_exists('NEXT STEP', $v) ? $v['NEXT STEP'] : '-'; }
    $eWant = htmlspecialchars($typed, ENT_QUOTES) . '||' . htmlspecialchars($link, ENT_QUOTES) . '||';
    $eData = plo_rows();
    foreach ($eData as $ei => $er) $eData[$ei]['NOTE'] = '';
    $eData[0]['NOTE'] = htmlspecialchars($typed, ENT_QUOTES); $eData[2]['NOTE'] = htmlspecialchars($link, ENT_QUOTES);
    $eIds = function ($q) use ($eData, $eres) {
        $out = is_array($eres) ? php_apply_search_filter($eData, 'standard', $q, null, $eres) : array();
        return implode(',', array_map(function ($x) { return $x['PROPOSAL ID']; }, is_array($out) ? $out : array()));
    };
    $ePar = array(); foreach (array('contains "R&D"', 'contains PI', '= "Sign in again"', 'contains evil.example', 'contains "<draft v2>"') as $q) $ePar[$q] = array($eIds('Next step ' . $q), $eIds('Note ' . $q));
    $eOk = array_values($ePar) === array(array('P-1', 'P-1'), array('P-1', 'P-1'), array('', 'P-3'), array('P-3', ''), array('P-1', ''));
    $A('TX-enc', is_array($eres) && implode('|', $eGot) === $eWant && $eOk,
        array(implode('|', $eGot), $ePar));

    // ---- LK: lookup columns (2026-12-19, TEXT_LOOKUP_SPEC.md part B, 8.2) ---------------------------------------
    // A field of type 'lookup': its value is a label typed or picked, or the lookup's ID, U+001F, the label picked. The
    // output's column is the label (the ID is the page's and the history's), never read as cell markup; its who / when
    // columns are "<LABEL> SET BY" / "SET ON"; no custom order (its labels sort as text); a renamed column's old name still
    // finds it; a filter reads the label, so two people of one name are one value there; four per report.
    $lkDef = array('key' => 'rv', 'type' => 'lookup', 'label' => 'Reviewer', 'oldLabels' => array('Owner'),
                   'source' => "FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID", 'strict' => true);
    plo_db_reset();
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'rv', 'ROW_KEY' => 'P-1', 'FIELD_VALUE' => "004321\x1FSmith, John", 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18');
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'rv', 'ROW_KEY' => 'P-2', 'FIELD_VALUE' => "009999\x1FSmith, John", 'UPDATED_BY' => 'lee', 'UPDATED_ON' => '2026-12-17');
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'rv', 'ROW_KEY' => 'P-4', 'FIELD_VALUE' => 'Typed by hand', 'UPDATED_BY' => 'pat', 'UPDATED_ON' => '2026-12-16');
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'rv', 'ROW_KEY' => 'P-5', 'FIELD_VALUE' => "X1\x1F@@HTML <img src=x onerror=alert(1)>", 'UPDATED_BY' => 'ann', 'UPDATED_ON' => '2026-12-15');
    $lres = plo_res(array('journalFields' => array_merge(plo_fields(), array($lkDef))));
    $A('LK-names', is_array($lres) && isset($lres['fieldNames']) && $lres['fieldNames'] === array('PROGRESS', 'STATUS_2', 'REVIEWER')
        && array_slice($lres['whoNames'], -3) === array('REVIEWER', 'REVIEWER SET BY', 'REVIEWER SET ON') && !isset($lres['fieldOpts']['REVIEWER']),
        is_array($lres) ? array($lres['whoNames'], isset($lres['fieldNames']) ? $lres['fieldNames'] : null, isset($lres['fieldOpts']) ? array_keys($lres['fieldOpts']) : null) : 'no resolver');
    $lWant = 'Smith, John|Smith, John||Typed by hand|@' . $wj . '@HTML &lt;img src=x onerror=alert(1)&gt;';   // (sweepfix SJ1) encoded
    $lGot = array(); foreach (plo_rows() as $r) { $v = is_array($lres) ? journalExportToggleRowValues($lres, $r) : array(); $lGot[] = array_key_exists('REVIEWER', $v) ? $v['REVIEWER'] : '-'; }
    $A('LK-values', is_array($lres) && implode('|', $lGot) === $lWant
        && $vals($lres, 'REVIEWER SET BY') === 'kim,lee,,pat,ann' && $vals($lres, 'REVIEWER SET ON') === '2026-12-18,2026-12-17,,2026-12-16,2026-12-15',
        is_array($lres) ? array(str_replace("\x1F", '<US>', implode('|', $lGot)), $vals($lres, 'REVIEWER SET BY'), $vals($lres, 'REVIEWER SET ON')) : 'no resolver');
    $A('LK-alias', is_array($lres) && isset($lres['aliasMap']['OWNER'], $lres['aliasMap']['OWNER SET BY']) && $lres['aliasMap']['OWNER'] === 'REVIEWER'
        && $lres['aliasMap']['OWNER SET BY'] === 'REVIEWER SET BY' && !isset($lres['aliasMap']['OWNER BY']),
        is_array($lres) ? array_intersect_key($lres['aliasMap'], array('OWNER' => 1, 'OWNER SET BY' => 1, 'OWNER SET ON' => 1, 'OWNER BY' => 1)) : 'no resolver');
    $so = (function_exists('journalExportFieldSortOrders') && is_array($lres)) ? journalExportFieldSortOrders(array(), $lres) : null;
    $A('LK-noorder', is_array($so) && isset($so['PROGRESS']) && !isset($so['REVIEWER']), is_array($so) ? array_keys($so) : $so);
    plo_db_reset();
    $GLOBALS['DB']['fields'] = array(
        array('TOGGLE_KEY' => 'rv', 'ROW_KEY' => 'P-1', 'FIELD_VALUE' => "004321\x1FSmith, John", 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18'),
        array('TOGGLE_KEY' => 'rv', 'ROW_KEY' => 'P-2', 'FIELD_VALUE' => "009999\x1FSmith, John", 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18'),
        array('TOGGLE_KEY' => 'rv', 'ROW_KEY' => 'P-4', 'FIELD_VALUE' => 'Doe, Pat', 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18'),
        array('TOGGLE_KEY' => 'rv', 'ROW_KEY' => 'P-5', 'FIELD_VALUE' => "001234\x1FSmith, Jane", 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18'));
    $yres = plo_res(array('journalFields' => array($lkDef), 'journalToggles' => null, 'journalToggleWho' => null));
    $A('LK-alone', is_array($yres) && isset($yres['fieldNames']) && $yres['fieldNames'] === array('REVIEWER') && $yres['whoNames'] === array('REVIEWER'),
        is_array($yres) ? array($yres['whoNames'], isset($yres['fieldNames']) ? $yres['fieldNames'] : null) : 'no resolver');
    $yq = array('Reviewer = "Smith, John"' => 'P-1,P-2', 'Reviewer contains smith' => 'P-1,P-2,P-5', 'Reviewer = empty' => 'P-3',
                'Reviewer != "Smith, John"' => 'P-3,P-4,P-5', 'Owner = "Doe, Pat"' => 'P-4', 'Reviewer contains 004321' => '');
    $ygot = array(); foreach ($yq as $q => $w) $ygot[$q] = is_array($yres) ? $ids($q, $yres) : '-';
    $A('LK-filter', $ygot === $yq, $ygot);
    $gb = is_array($yres) ? array(journalExportToggleGroupBy('__JOURNAL_FIELD__rv,TITLE', $yres), journalExportToggleGroupBy('Owner', $yres)) : null;
    $A('LK-group', is_array($gb) && $gb[0] === 'REVIEWER,TITLE' && $gb[1] === 'REVIEWER', $gb);
    $sc = is_array($lres) ? journalExportMapSortCriteria(array(array('colIdentifier' => '__JOURNAL_FIELD__rv', 'direction' => 'asc'),
        array('colIdentifier' => '__JOURNAL_ON__rv', 'direction' => 'asc'), array('colIdentifier' => 'Owner', 'direction' => 'desc')), $lres) : null;
    $A('LK-sort', is_array($sc) && $sc[0]['colIdentifier'] === 'REVIEWER' && $sc[1]['colIdentifier'] === 'REVIEWER SET ON' && $sc[2]['colIdentifier'] === 'REVIEWER',
        is_array($sc) ? array_map(function ($c) { return $c['colIdentifier']; }, $sc) : null);
    $sum = (function_exists('penumbra_sched_toggle_summaries') && is_array($lres))
        ? penumbra_sched_toggle_summaries(array('columnSummaries' => array('__JOURNAL_FIELD__RV' => 'countDistinct', '__JOURNAL_BY__RV' => 'count')), $lres) : null;
    $A('LK-sum', is_array($sum) && isset($sum['columnSummaries']['REVIEWER'], $sum['columnSummaries']['REVIEWER SET BY']) && $sum['columnSummaries']['REVIEWER'] === 'countDistinct', $sum);
    $many = plo_fields();
    for ($li = 1; $li <= 5; $li++) $many[] = array('key' => 'l' . $li, 'type' => 'lookup', 'label' => 'Lookup ' . $li, 'source' => 'PEOPLE.NAME');
    $many[] = array('key' => 'mx', 'type' => 'multi', 'label' => 'Several');
    plo_db_reset();
    $cres = plo_res(array('journalFields' => $many));
    $A('LK-caps', is_array($cres) && isset($cres['fieldNames']) && $cres['fieldNames'] === array('PROGRESS', 'STATUS_2', 'LOOKUP 1', 'LOOKUP 2', 'LOOKUP 3', 'LOOKUP 4'),
        'four lookup columns; a type this build does not know is left out: ' . json_encode(is_array($cres) && isset($cres['fieldNames']) ? $cres['fieldNames'] : 'no resolver'));
    $un = function_exists('journalUnreadNames') ? journalUnreadNames(array('journalToggleWho' => true, 'journalFields' => array($lkDef)), array('TITLE'), array('fields')) : null;
    $A('LK-unread', is_array($un) && isset($un['REVIEWER'], $un['REVIEWER SET BY'], $un['REVIEWER SET ON'], $un['OWNER'], $un['OWNER SET ON']) && !isset($un['REVIEWER BY']),
        'a lookup column that could not be read: its names, a filter on them is false: ' . json_encode(is_array($un) ? array_keys($un) : $un));
    // (2026-12-20, sweepfix SJ1) a lookup's label comes out encoded, as a text's; the ID stays the page's and the history's
    plo_db_reset();
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'rv', 'ROW_KEY' => 'P-2', 'FIELD_VALUE' => "X9\x1FO'Brien & <Co>", 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18');
    $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'rv', 'ROW_KEY' => 'P-4', 'FIELD_VALUE' => 'Typed & "quoted"', 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18');
    $kres = plo_res(array('journalFields' => array_merge(plo_fields(), array($lkDef))));
    $kGot = array(); foreach (plo_rows() as $r) { $v = is_array($kres) ? journalExportToggleRowValues($kres, $r) : array(); $kGot[] = array_key_exists('REVIEWER', $v) ? $v['REVIEWER'] : '-'; }
    $kq = is_array($kres) ? array($ids('Reviewer contains Brien', $kres), $ids('Reviewer contains X9', $kres), $ids('Reviewer contains quoted', $kres)) : null;
    $A('LK-enc', is_array($kres) && implode('|', $kGot) === '|O&#039;Brien &amp; &lt;Co&gt;||Typed &amp; &quot;quoted&quot;|' && $kq === array('P-2', '', 'P-4'),
        array(str_replace("\x1F", '<US>', implode('|', $kGot)), $kq));

    // ---- PK / NT: SJ1's siblings (2026-12-20, sibenc) -------------------------------------------------------------------
    // A pick list's option label and a row's notes went into server rows as typed while a text and a lookup label (SJ1) and
    // every database cell (query.php) go encoded: a label's or a note's <b> or link was live markup in a scheduled email's
    // rewrite(), {COLUMN} token, Custom Code lookup() or group Mode of. Now the same: htmlspecialchars after
    // journalNoteCellSafe. The list's order is encoded alike (the sorts compare it with the rows' values as they are); an
    // option's old labels and its labels now stay as typed (a filter's value is typed, and the search decodes a cell first).
    $pkDef = array('key' => 'sg', 'type' => 'pick', 'label' => 'Sign off', 'options' => array(
        array('id' => 'o1', 'label' => 'R&D review', 'oldLabels' => array('R&D')),
        array('id' => 'o2', 'label' => "PI's <b>OK</b>"),
        array('id' => 'o3', 'label' => '@@HTML <img src=x onerror=alert(1)>'),
        array('id' => 'o4', 'label' => '"Final" <a href="https://evil.example/">sign</a>', 'retired' => true)));
    $pkEnc = array('R&amp;D review', 'PI&#039;s &lt;b&gt;OK&lt;/b&gt;', '@' . $wj . '@HTML &lt;img src=x onerror=alert(1)&gt;',
                   '&quot;Final&quot; &lt;a href=&quot;https://evil.example/&quot;&gt;sign&lt;/a&gt;');   // the list's order: o4 retired, last
    plo_db_reset();
    foreach (array('P-1' => 'o1', 'P-2' => 'o2', 'P-3' => 'o3', 'P-5' => 'o4') as $prk => $pov) {
        $GLOBALS['DB']['fields'][] = array('TOGGLE_KEY' => 'sg', 'ROW_KEY' => $prk, 'FIELD_VALUE' => $pov, 'UPDATED_BY' => 'kim', 'UPDATED_ON' => '2026-12-18');
    }
    $pres = plo_res(array('journalFields' => array_merge(plo_fields(), array($pkDef))));
    $pGot = array(); foreach (plo_rows() as $r) { $v = is_array($pres) ? journalExportToggleRowValues($pres, $r) : array(); $pGot[] = array_key_exists('SIGN OFF', $v) ? $v['SIGN OFF'] : '-'; }
    $pWant = array($pkEnc[0], $pkEnc[1], $pkEnc[2], '', $pkEnc[3]);
    // the same labels in a database column (LABEL), as query.php encodes a cell: a filter reads both alike, but for <...>
    // (2026-12-23, ntsweep): a label's is typed text, found as typed; a cell's is markup
    $pData = plo_rows();
    foreach (array('R&D review', "PI's <b>OK</b>", '', '', '"Final" <a href="https://evil.example/">sign</a>') as $pi => $pl) $pData[$pi]['LABEL'] = htmlspecialchars($pl, ENT_QUOTES);
    $pIds = function ($q) use ($pData, $pres) {
        $out = is_array($pres) ? php_apply_search_filter($pData, 'standard', $q, null, $pres) : array();
        return implode(',', array_map(function ($x) { return $x['PROPOSAL ID']; }, is_array($out) ? $out : array()));
    };
    $pPar = array(); foreach (array('contains "R&D"', 'contains OK', 'contains Final', 'contains evil.example', 'contains onerror') as $q) $pPar[$q] = array($pIds('Sign off ' . $q), $pIds('Label ' . $q));
    $pOk = array_values($pPar) === array(array('P-1', 'P-1'), array('P-2', 'P-2'), array('P-5', 'P-5'), array('P-5', ''), array('P-3', ''));
    $pOld = array($pIds('Sign off = "R&D review"'), $pIds('Sign off = "R&D"'), $pIds('Sign off != "R&D"'));   // the label now; an old label; not it
    $A('PK-enc', is_array($pres) && $pGot === $pWant && $pOk
        && $pOld === array('P-1', 'P-1', 'P-2,P-3,P-4,P-5'),
        array(implode('|', $pGot), $pPar, $pOld));
    // the order: the rows' own values, sorted by the scheduler's comparator (get_custom_sort_comparator) and the API's
    // (journalExportFieldOrderCmp): the list's labels in its order, then a row without one
    $pso = (function_exists('journalExportFieldSortOrders') && is_array($pres)) ? journalExportFieldSortOrders(array(), $pres) : null;
    $pShuf = array($pGot[4], $pGot[3], $pGot[2], $pGot[0], $pGot[1]);
    $pS1 = $pShuf; $pC1 = (is_array($pso) && function_exists('get_custom_sort_comparator')) ? get_custom_sort_comparator($pso, 'Sign off') : null; if ($pC1) usort($pS1, $pC1);
    $pS2 = $pShuf; $pC2 = (is_array($pres) && function_exists('journalExportFieldOrderCmp')) ? journalExportFieldOrderCmp(array(), $pres, 'SIGN OFF') : null; if ($pC2) usort($pS2, $pC2);
    $pSorted = array_merge($pkEnc, array(''));
    // ...and index.php's flat sort hands the API's comparator the text the page shows (penumbraApiSortText: decoded), its
    // grouping a band's label as the rows carry it (encoded, $pS2)
    $pDec = function ($v) { return trim(html_entity_decode((string)$v, ENT_QUOTES | ENT_HTML5, 'UTF-8')); };
    $pS4 = array_map($pDec, $pShuf); if ($pC2) usort($pS4, $pC2);
    $A('PK-order', is_array($pso) && isset($pso['SIGN OFF']['values']) && $pso['SIGN OFF']['values'] === $pkEnc && $pC1 && $pC2 && $pS1 === $pSorted && $pS2 === $pSorted
        && $pS4 === array_map($pDec, $pSorted),
        array(is_array($pso) && isset($pso['SIGN OFF']) ? $pso['SIGN OFF'] : null, $pS1, $pS2, $pS4));
    // the report's own order for the column, saved under its page name as the page shows the labels (typed): encoded too
    $pOwn = array('__JOURNAL_FIELD__SG' => array('values' => array('"Final" <a href="https://evil.example/">sign</a>', "PI's <b>OK</b>")));
    $pso2 = (function_exists('journalExportFieldSortOrders') && is_array($pres)) ? journalExportFieldSortOrders($pOwn, $pres) : null;
    $pS3 = $pShuf; $pC3 = (is_array($pso2) && function_exists('get_custom_sort_comparator')) ? get_custom_sort_comparator($pso2, 'SIGN OFF') : null; if ($pC3) usort($pS3, $pC3);
    $A('PK-own', is_array($pso2) && isset($pso2['SIGN OFF']['values']) && $pso2['SIGN OFF']['values'] === array($pkEnc[3], $pkEnc[1]) && $pC3
        && array_slice($pS3, 0, 2) === array($pkEnc[3], $pkEnc[1]),
        array(is_array($pso2) && isset($pso2['SIGN OFF']) ? $pso2['SIGN OFF'] : null, $pS3));
    // A row's notes (the Notes column: "Include notes in downloads and emails"), a thread flattened one note a line: encoded
    // as a database cell, its line breaks kept (the email and PDF tables print one note a line). A notes search reads the
    // notes as typed, as the page reads its own, and answers as before: a typed "&amp;" is found as typed, a link's address
    // as written (it never reads them through the decoding a database cell takes).
    $ntNotes = array(
        array('ID' => '11', 'ROW_KEY' => 'P-1', 'NOTE_TEXT' => "Budget <50k, wait for sponsor>\nthen R&D", 'CREATED_BY' => 'kim', 'AUTHOR_NAME' => "Kim O'Neil",
              'PARENT_ID' => null, 'ATTACH_NAME' => 'q&a.pdf', 'CREATED_AT' => '2026-12-18 09:00:00'),
        array('ID' => '12', 'ROW_KEY' => 'P-1', 'NOTE_TEXT' => 'Use &amp; as typed', 'CREATED_BY' => 'lee', 'AUTHOR_NAME' => 'Lee',
              'PARENT_ID' => '11', 'ATTACH_NAME' => null, 'CREATED_AT' => '2026-12-19 10:00:00'),
        array('ID' => '13', 'ROW_KEY' => 'P-3', 'NOTE_TEXT' => '@@HTML <a href="https://evil.example/login">Sign in again</a>', 'CREATED_BY' => 'pat', 'AUTHOR_NAME' => '',
              'PARENT_ID' => null, 'ATTACH_NAME' => null, 'CREATED_AT' => '2026-12-17 08:00:00'));
    $ntP1 = '2026-12-18 Kim O&#039;Neil: Budget &lt;50k, wait for sponsor&gt; then R&amp;D [file: q&amp;a.pdf]' . "\n  \xE2\x86\xB3 " . '2026-12-19 Lee: Use &amp;amp; as typed';
    $ntP3 = '2026-12-17 pat: @' . $wj . '@HTML &lt;a href=&quot;https://evil.example/login&quot;&gt;Sign in again&lt;/a&gt;';
    $ntRun = function ($mode) use ($ntNotes) {
        plo_db_reset();
        $GLOBALS['DB']['notes'] = $ntNotes;
        $over = array('journalRowNotes' => true, 'journalNotesExport' => true);
        if ($mode !== null) $over['journalNotesMode'] = $mode;
        $nres = plo_res($over);
        $got = array(); foreach (plo_rows() as $r) { $v = is_array($nres) ? journalExportToggleRowValues($nres, $r) : array(); $got[] = array_key_exists('NOTES', $v) ? $v['NOTES'] : '-'; }
        $data = plo_rows();
        $ids = function ($q) use ($data, $nres) {
            $out = is_array($nres) ? php_apply_search_filter($data, 'standard', $q, null, $nres) : array();
            return implode(',', array_map(function ($x) { return $x['PROPOSAL ID']; }, is_array($out) ? $out : array()));
        };
        return array($nres, $got, $ids);
    };
    list($nres, $nGot, $nIds) = $ntRun(null);
    $nWant = array('contains "R&D"' => 'P-1', 'contains "&amp;"' => 'P-1', 'contains "Kim O\'Neil"' => 'P-1', 'contains "Sign in"' => 'P-3',
                   'contains evil.example' => 'P-3', 'contains 50k' => 'P-1', '= budget' => 'P-1', '!= budget' => 'P-2,P-3,P-4,P-5');
    $nPar = array(); foreach (array_keys($nWant) as $q) $nPar[$q] = $nIds('Notes ' . $q);
    $A('NT-enc', is_array($nres) && $nGot === array($ntP1, '', $ntP3, '', '') && $nPar === $nWant,
        array($nGot, $nPar));
    // ...a Shared note: the row's newest root note, its own line breaks kept, its files after it
    list($sres, $sGot, $sIds) = $ntRun('shared');
    $sP1 = 'Budget &lt;50k, wait for sponsor&gt;' . "\n" . 'then R&amp;D' . "\n" . '[file: q&amp;a.pdf]';
    $sP3 = '@' . $wj . '@HTML &lt;a href=&quot;https://evil.example/login&quot;&gt;Sign in again&lt;/a&gt;';
    $sPar = array($sIds('Notes contains "then R&D"'), $sIds('Notes contains "q&a.pdf"'), $sIds('Notes contains "<50k"'));
    $A('NT-shared', is_array($sres) && $sGot === array($sP1, '', $sP3, '', '') && $sPar === array('P-1', 'P-1', 'P-1'),
        array($sGot, $sPar));

    echo json_encode($R, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);
}
