<?php
// ---- table-8: "= ?" and "= (a name in Chinese)" find that value, not every blank and every other name ----
clean();
$zw = "\xE5\xBC\xA0\xE4\xBC\x9F"; $wf = "\xE7\x8E\x8B\xE8\x8A\xB3";
$V8 = array('?', '', 'Call the PI', '-', $zw, $wf, 'In Progress', 'A-1', "\xD0\x98\xD0\xB2\xD0\xB0\xD0\xBD \xD0\x9F.", 'U.S. Navy', 'Caf' . "\xC3\xA9" . ' 12');
$R8 = array(); foreach ($V8 as $i => $v) $R8[] = array('ID' => 'R' . ($i + 1), 'NEXT STEP' => $v, 'AMT' => '1');
$no = array('viewOptions' => array());
$Q8 = array('q' => array('NEXT STEP = ?', 'R1'), 'dash' => array('NEXT STEP = -', 'R4'), 'zh' => array("NEXT STEP = $zw", 'R5'), 'zhq' => array("NEXT STEP = \"$wf\"", 'R6'),
    'zhne' => array("NEXT STEP != $zw", 'R1 R2 R3 R4 R6 R7 R8 R9 R10 R11'), 'empty' => array('NEXT STEP = empty', 'R2'),
    'word' => array('NEXT STEP = In-Progress', 'R7'), 'word2' => array('NEXT STEP = inprogress', 'R7'), 'code' => array('NEXT STEP = A1', 'R8'), 'dots' => array('NEXT STEP = "US Navy"', 'R10'), 'accent' => array('NEXT STEP = cafe-12', 'R11'),
    'ru' => array("NEXT STEP = \"\xD0\xB8\xD0\xB2\xD0\xB0\xD0\xBD-\xD0\xBF\"", 'R9'), 'nomatch' => array('NEXT STEP = "**"', ''), 'mixzh' => array("NEXT STEP = \"{$zw}-\"", 'R5'));
foreach ($Q8 as $k => $q) {
    ck("T8-t-$k", ids(php_apply_search_filter($R8, 'standard', $q[0])), $q[1]);
    ck("T8-c-$k", (string)cnt($R8, $no, $q[0]), (string)($q[1] === '' ? 0 : count(explode(' ', $q[1]))));
}
ck('T8-quotes', ids(php_apply_search_filter($R8, 'standard', 'NEXT STEP = ""')), 'R2');
ck('T8-word', ids(php_apply_search_filter($R8, 'standard', "= $zw")), 'R5');
$bad = array(array('ID' => 'R1', 'X' => "Caf\xE9 A-1"), array('ID' => 'R2', 'X' => "\xE9"), array('ID' => 'R3', 'X' => ''));   // not UTF-8 (a Windows-1252 cell)
ck('T8-bytes', ids(php_apply_search_filter($bad, 'standard', 'X = "Caf A1"')), ids(php_apply_search_filter($bad, 'standard', 'X = "CAF-A1"')));
ck('T8-bytes-none', ids(php_apply_search_filter($bad, 'standard', 'X = "?"')), '');
// a symbol's drawing marks are no letters: U+FE0F after a check mark and after a warning sign, a keycap's frame, a name's written form (U+E0100)
$chk = "\u{2714}\u{FE0F}"; $wrn = "\u{26A0}\u{FE0F}"; $kat = "\u{845B}";
$R8m = array(); foreach (array($chk, $wrn, '', "1\u{FE0F}\u{20E3}", $kat . "\u{E0100}", "\u{2714}", 'x') as $i => $v) $R8m[] = array('ID' => 'R' . ($i + 1), 'SIGN' => $v, 'AMT' => '1');
foreach (array('mark' => array("SIGN = $chk", 'R1'), 'markq' => array("SIGN = \"$wrn\"", 'R2'), 'markne' => array("SIGN != $chk", 'R2 R3 R4 R5 R6 R7'), 'keycap' => array('SIGN = 1', 'R4'), 'form' => array("SIGN = $kat", 'R5')) as $k => $q) {
    ck("T8-t-$k", ids(php_apply_search_filter($R8m, 'standard', $q[0])), $q[1]);
    ck("T8-c-$k", (string)cnt($R8m, $no, $q[0]), (string)count(explode(' ', $q[1])));
}
// ...and the same in the API, a send, a highlight rule, "Send only when" and a pivot's filter, on a data column and on a text column
clean();
$V8 = array(); foreach ($R8 as $r) if ($r['NEXT STEP'] !== '') $V8[$r['ID']] = html_entity_decode($r['NEXT STEP'], ENT_QUOTES, 'UTF-8');
store(array('say' => $V8)); marks(array());
$S8 = st(array(array('key' => 'say', 'type' => 'text', 'label' => 'Say')));
$R8g = array(); foreach ($R8 as $r) $R8g[] = $r + array('AMT' => '1', 'DEPT' => 'A');
foreach (array('q' => array('= ?', 'R1'), 'zh' => array("= $zw", 'R5'), 'word' => array('= In-Progress', 'R7')) as $k => $q) {
    foreach (array('d' => '{NEXT STEP} ', 'j' => 'Say ') as $c => $col) {
        ck("T8-a-$c-$k", api($R8g, $S8, $col . $q[0]), $q[1]);
        ck("T8-s-$c-$k", send($R8g, $S8, $col . $q[0]), $q[1]);
        ck("T8-hl-$c-$k", hl($R8g, $S8, $col . $q[0]), $q[1]);
        ck("T8-skip-$c-$k", skip_($R8g, $S8, 'count(' . $col . $q[0] . ') = 1'), true);
        ck("T8-pivot-$c-$k", pv($R8g, $S8, $col . $q[0]), 'A=1  Grand Total=1');
    }
}
