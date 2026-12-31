# py -3 mkmir.py <build> <mirror dir>: the build's PHP files with a db_connection.php of the harness's own (no configuration,
# no database), and index.php's API steps after the query as api_tail.php (the finders' t8_mk.php).
import os, shutil, sys
build, out = sys.argv[1], sys.argv[2]
app = os.path.join(out, 'app')
shutil.rmtree(app, ignore_errors=True)
os.makedirs(os.path.join(app, 'plugins')); os.makedirs(os.path.join(out, 'home'), exist_ok=True)
for f in os.listdir(build):
    if f.endswith('.php') and f != 'db_connection.php': shutil.copyfile(os.path.join(build, f), os.path.join(app, f))
for f in ('file_transport.php', 'pdf_generator.php'):
    shutil.copyfile(os.path.join(build, 'plugins', f), os.path.join(app, 'plugins', f))
open(os.path.join(app, 'db_connection.php'), 'w', newline='\n').write(r"""<?php
// STUB for the harness: no configuration, no database.
$config = array();
if (!function_exists('penumbra_home')) { function penumbra_home() { return dirname(__DIR__) . '/home'; } }
function queryViaOci8($sql, $binds = array(), $callTimeoutMs = 0, $memBudgetBytes = 0) {
    $GLOBALS['Q'][] = $sql;
    if (!empty($GLOBALS['DB']['columns']) && stripos($sql, 'ALL_TAB_COLUMNS') !== false) return array(array('CNT' => 1));   // (2026-12-29, notelook) IS_PRIVATE, NOTE_COL are there
    if (stripos($sql, 'FROM PENUMBRA_REPORTS') !== false) return array(array('ID' => 7));
    if (strpos($sql, 'STATE = 2') !== false) return isset($GLOBALS['DB']['fields']) ? $GLOBALS['DB']['fields'] : array();
    if (strpos($sql, 'STATE = 1') !== false) return isset($GLOBALS['DB']['marks']) ? $GLOBALS['DB']['marks'] : array();
    if (stripos($sql, 'NOTE_TEXT') !== false && stripos($sql, 'FROM PENUMBRA_JOURNAL') !== false) return isset($GLOBALS['DB']['notes']) ? $GLOBALS['DB']['notes'] : array();
    return array();
}
""")
L = open(os.path.join(build, 'index.php'), encoding='utf-8', newline='').read().split('\n')
a = next(i for i, s in enumerate(L) if '$response = json_decode($raw_json, true);' in s)
b = next(i for i, s in enumerate(L) if i > a and "penumbraApiFail(404, 'Report not found or access denied.', 'not_found');" in s)
e = b
while e > a and L[e].strip() != 'exit;': e -= 1
open(os.path.join(app, 'api_tail.php'), 'w', encoding='utf-8', newline='').write('<?php\n' + '\n'.join(L[a:e + 1]) + '\n')
print('mirror of %s: %s (API steps %d-%d)' % (build, app, a + 1, e + 1))
