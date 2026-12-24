<?php
// rowsave, end to end: the report's rows, as query.php answers them. The test table through the stage's SQLite; OCC's people
// (?report=occ) through the app's own read-only connection to a database named in the config (penumbraConnectSubquerySource)
require __DIR__ . '/db_connection.php';
$out = array();
$mark = function ($script) { return '@@HTML<a href="#" data-replace="plugins/forms/' . $script . '">Mark received</a>'; };
$got = function ($day) { return $day === null ? 'Received' : 'Received ' . date('m/d/Y', strtotime($day)); };
if (isset($_GET['report']) && $_GET['report'] === 'occ') {
    list($penumbraSubquerySources, $x) = penumbraLoadSubquerySources(array('subquery_sources' => json_decode(file_get_contents(__DIR__ . '/occ_source.json'), true)));
    $rows = penumbraConnectSubquerySource('occ')->query("SELECT p.person_id AS OCC_ID, last_name AS LAST_NAME, TRIM(first_name) AS FIRST_NAME, ps_id AS PERSONNEL_ID, unit_name AS UNIT, supervisor AS SUPERVISOR, acf_comments AS ACF_COMMENTS,
        rcvd_acf, rcvd_acf_date FROM personal_info p LEFT JOIN unit u ON u.unit_id = p.unit_id LEFT JOIN animal_contact a ON a.animal_contact_id = (SELECT MIN(b.animal_contact_id) FROM animal_contact b WHERE b.person_id = p.person_id) ORDER BY last_name", PDO::FETCH_ASSOC);
    foreach ($rows as $r) { $r['ACF'] = (int)$r['rcvd_acf'] === 1 ? $got($r['rcvd_acf_date']) : $mark('occ_acf_received.php'); unset($r['rcvd_acf'], $r['rcvd_acf_date']); $out[] = $r; }
} else {
    foreach (pnbTestDb()->query("SELECT ID, LAST_NAME, FIRST_NAME, UNIT_ID, START_DATE, ANIMAL_CONTACT, COMMENTS, RECEIVED_ON FROM PENUMBRA_FORM_TEST ORDER BY ID", PDO::FETCH_ASSOC) as $r) {
        $r['ACF'] = $r['RECEIVED_ON'] === null ? $mark('test_received.php') : $got($r['RECEIVED_ON']); unset($r['RECEIVED_ON']); $out[] = $r;
    }
}
foreach ($out as $i => $r) foreach ($r as $k => $v) $out[$i][$k] = $v === null ? null : ($k === 'ACF' ? $v : htmlspecialchars((string)$v, ENT_QUOTES));
header('Content-Type: application/json');
echo json_encode(array('data' => $out));
