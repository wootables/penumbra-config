<?php
/* The suite's small campus, grown to a size worth looking at: 420 more people, 60 reports, a few thousand visits. */
require_once __DIR__ . '/world.php';
(function () use ($W) {
    mt_srand(7);
    $one = function ($a) { return $a[mt_rand(0, count($a) - 1)]; };
    $F = explode(' ', 'Ana Ben Carla Dev Elena Femi Grace Hiro Ines Jamal Kim Luis Mei Nadia Omar Priya Quinn Rosa Sam Tara Uma Victor Wen Ximena Yusuf Zara');
    $L = explode(' ', "Adams Baker Chen Diaz Evans Flores Gupta Hughes Ito Johnson Khan Lopez Miller Nguyen O'Brien Patel Quist Rivera Smith Turner Usman Vance Walker Xu Young Zhang");
    $D = array('110101' => 'Animal Science', '110201' => 'Crop and Soil Sciences', '140101' => 'Electrical Engineering', '140201' => 'Civil Engineering', '140301' => 'Computer Science', '170101' => 'Physics',
               '170201' => 'Chemistry', '060101' => 'Research Office', '060201' => 'Sponsored Programs', '130101' => 'Teacher Education', '160101' => 'English', '510101' => 'OIT');
    $T = array('Analyst', 'Associate Professor', 'Professor', 'Research Administrator', 'Grants Manager', 'Department Head', 'Accountant');
    $W->beginTransaction();
    $p = $W->prepare('INSERT INTO PENUMBRA_PEOPLE VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)');
    $g = $W->prepare('INSERT INTO PENUMBRA_PEOPLE_TAGS VALUES (?,?)');
    $ids = array();
    for ($i = 0; $i < 420; $i++) {
        $f = $one($F); $l = $one($L); $o = $one(array_keys($D)); $t = $one($T); $u = strtolower($f[0] . preg_replace('/[^A-Za-z]/', '', $l)) . $i; $fac = strpos($t, 'Professor') !== false || $t === 'Department Head';
        $ids[] = $u;
        $p->execute(array("L$i", $u, ($i % 9 === 0 ? strtolower("{$f}_" . preg_replace('/[^A-Za-z]/', '', $l)) . $i : ($i === 5 ? 'refuse5' : $u)) . '@ncsu.edu', $f, $l, (string)$o, $D[$o], $i % 23 === 0 ? 0 : 1, $t, 'person', $fac ? 1 : 0, $fac ? 'EFX' : 'SPA', $fac ? 'Faculty' : 'SHRA', 1.0));
        if ($i % 11 === 0) $g->execute(array("L$i", 'PREAWARD'));
    }
    $W->exec("INSERT INTO PENUMBRA_REPORTS VALUES (95, 'budget-copy', 'Budget by college', 'owner1', 'public', '2026-05-01 09:00:00', '')");   // two reports of one title
    $W->exec("INSERT INTO PENUMBRA_REPORTS VALUES (96, 'space-f', 'Space, by floor', 'owner1', 'public', '2026-05-01 09:00:00', '')");   // and one whose title has a comma
    $topics = array('Awards by college', 'Proposals in review', 'Expenditures by fund', 'IACUC protocols', 'Effort certification', 'PI workload', 'Subaward status', 'Cost share', 'Closeout list', 'Space survey');
    $tag = array('FINANCE', 'AWARDS', 'COMPLIANCE', 'INT_COLLEGE', 'DRAFT');
    $tab = array('AWARDS', 'PROPOSALS', 'LEDGER', 'PEOPLE', 'PROTOCOLS', 'JOBS');
    $r = $W->prepare('INSERT INTO PENUMBRA_REPORTS VALUES (?,?,?,?,?,?,?)');
    $rt = $W->prepare('INSERT INTO PENUMBRA_REPORT_TAGS VALUES (?,?)');
    $a = $W->prepare('INSERT INTO PENUMBRA_AUDIT VALUES (?,?,?,?,?)');
    for ($i = 0; $i < 60; $i++) {
        $n = 100 + $i; $x = $topics[$i % 10];
        $r->execute(array($n, strtolower(str_replace(' ', '-', $x)) . '-' . $i, $x . ' ' . (2018 + $i % 9), $one($ids), $i % 3 ? 'public' : implode(', ', array($one($ids), $one($ids), '14')), '2026-05-01 09:00:00',
            json_encode(array('query' => 'SELECT * FROM ' . $tab[$i % 6] . ($i % 4 ? '' : ' JOIN PEOPLE ON 1=1')))));
        $rt->execute(array($n, $tag[$i % 5]));
        for ($k = 0, $m = mt_rand(5, 60); $k < $m; $k++) $a->execute(array($one($ids), 'OPEN', w_ago(mt_rand(0, 200), mt_rand(7, 18)), $n, null));
    }
    $W->commit();
})();
