# A runnable copy of a build's PHP for my server checks: its top-level *.php and plugins\, a stub db_connection.php (no
# configuration, no database), and api_tail.php = index.php's steps from the query's answer to the JSON answer.
#   py -3 mkapp.py <build dir> <app dir>
import os, shutil, sys
src, dst = sys.argv[1], sys.argv[2]
if os.path.isdir(dst): shutil.rmtree(dst)
os.makedirs(dst)
for f in os.listdir(src):
    if f.endswith('.php'): shutil.copyfile(os.path.join(src, f), os.path.join(dst, f))
shutil.copytree(os.path.join(src, 'plugins'), os.path.join(dst, 'plugins'))
os.makedirs(os.path.join(dst, 'js'))
STUB = r'''<?php
// STUB for the checks: no configuration, no database.
$config = array();
if (!function_exists('penumbra_home')) { function penumbra_home() { return __DIR__ . '/home'; } }
function queryViaOci8($sql, $binds = array(), $callTimeoutMs = 0, $memBudgetBytes = 0) {
    $GLOBALS['Q'][] = $sql;
    if (stripos($sql, 'FROM PENUMBRA_REPORTS') !== false) return array(array('ID' => 7));
    if (strpos($sql, 'STATE = 2') !== false) return isset($GLOBALS['DB']['fields']) ? $GLOBALS['DB']['fields'] : array();
    if (strpos($sql, 'STATE = 1') !== false) return isset($GLOBALS['DB']['marks']) ? $GLOBALS['DB']['marks'] : array();
    if (stripos($sql, 'NOTE_TEXT') !== false && stripos($sql, 'FROM PENUMBRA_JOURNAL') !== false) return isset($GLOBALS['DB']['notes']) ? $GLOBALS['DB']['notes'] : array();
    return array();
}
'''
open(os.path.join(dst, 'db_connection.php'), 'w', encoding='utf-8', newline='').write(STUB)
os.makedirs(os.path.join(dst, 'home'))
L = open(os.path.join(src, 'index.php'), encoding='utf-8', newline='').read().splitlines(True)
a = next(i for i, s in enumerate(L) if '$response = json_decode($raw_json, true);' in s)
b = next(i for i, s in enumerate(L) if i > a and "penumbraApiFail(404, 'Report not found or access denied.', 'not_found');" in s)
while L[b].strip() != 'exit;': b -= 1
open(os.path.join(dst, 'api_tail.php'), 'w', encoding='utf-8', newline='').write('<?php\n' + ''.join(L[a:b + 1]))
