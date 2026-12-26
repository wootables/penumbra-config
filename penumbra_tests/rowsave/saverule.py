# =============================================================================
# ROWSAVE, the save rule (2026-12-23): save_server_state.php and restore_server_report.php as they are, over SQLite
#
# Only an administrator changes a report's save scripts. Anyone else's save or restore keeps the list the report has; a new
# report of theirs has none. The two endpoints run whole, over HTTP: every shared function they reach is lifted from the
# app's db_connection.php by name, the database is one SQLite file behind a thin translation of the Oracle in their SQL.
#   py -3 -I saverule.py [--src BUILD_DIR] [--app APP_DIR] [--php PHP_DIR] [--mutants] [--control]
# --control: without the rule (penumbraSaveScriptsKeep hands back what it was given) the suite must turn red.
# =============================================================================
import http.client, json, os, re, shutil, sqlite3, sys, tempfile, threading
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import stage as S
import pnblift

args = sys.argv[1:]
def opt(n, d=None):
    if n in args:
        i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
def flag(n):
    if n in args: args.remove(n); return True
    return False
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
SRC = opt('--src', LIVE); APP = opt('--app', LIVE); PHP = opt('--php', r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra')
MUT = flag('--mutants'); CONTROL = flag('--control')
ENDS = ['save_server_state.php', 'restore_server_report.php']
WHOLE = ['penumbra_report_tags.php', 'penumbra_people_tags.php', 'journal_export.php', 'penumbra_save_scripts.php', 'report_auth.php', 'penumbra_verified.php', 'penumbra_email_shell.php', 'penumbra_directory.php']
RULE = 'penumbra_save_scripts.php'
MUTANTS = {
    'keepnothing': (RULE, "        if (!penumbraSaveScriptsChanged($beforeJson, $afterJson)) return $afterJson;\n", "        return $afterJson;\n", ['own.changed', 'own.removed', 'new.none', 'roll.older', 'roll.other', 'undel.edited']),
    'dropall': (RULE, "            if ($list) $st->viewOptions->saveScripts = $list; else unset(", "            if (false) $st->viewOptions->saveScripts = $list; else unset(", ['own.changed', 'own.removed', 'roll.older', 'seal.off']),
    'arrays': (RULE, "        } else if (is_object($st)) {", "        } else if (false) {", ['own.objects', 'new.objects']),
    'seallost': (RULE, "            if ($list) $st->save_scripts = $list; else unset($st->save_scripts);", "            unset($st->save_scripts);", ['seal.on', 'seal.off']),
    'quiet': (ENDS[0], "        'save_scripts' => isset($pnbRsList) ? $pnbRsList : null,\n", "", ['answer.kept', 'answer.new']),
    'saveoff': (ENDS[0], "                if ($pnbRsKept !== $state_data_json) {\n                    $pnbRsList", "                if (false) {\n                    $pnbRsList", ['own.changed', 'own.removed']),
    'newoff': (ENDS[0], "            if ($pnbRsKept !== $state_data_json) {\n                $pnbRsList", "            if (false) {\n                $pnbRsList", ['new.none']),
    'auditold': (ENDS[0], "                    $after_json_obj['report'] = $decoded_input_state;\n                }\n            }\n\n            // Save-time SQL scope", "                }\n            }\n\n            // Save-time SQL scope", ['own.history', 'admin.keeps']),
    'linktakes': (ENDS[0], "            if (!$isAdmin || !empty($data['keep_save_scripts'])) {", "            if (!$isAdmin) {", ['admin.keeps']),
    'rolloff': (ENDS[1], "                $state_data = penumbraSaveScriptsKeep(is_string($before_state_clob)", "                $nothing = penumbraSaveScriptsKeep(is_string($before_state_clob)", ['roll.older', 'roll.other']),
    'undelall': (ENDS[1], "                $state_data = penumbraSaveScriptsKeep('', (string)$state_data);", "", ['undel.edited']),
    'undelnone': (ENDS[1], "            if (!$pnbSameAsDeleted) {\n                require_once", "            if (true) {\n                require_once", ['undel.asWas']),
}

STUB = r'''<?php
ini_set('display_errors', '0'); ini_set('log_errors', '1'); ini_set('error_log', __DIR__ . '/php.log');
date_default_timezone_set('America/New_York');
$config = array('csrf_guard_mode' => 'enforce', 'trusted_proxy_ips' => array(), 'saved_sql_mode' => 'enforce');
$currentUserKey = isset($_SERVER['HTTP_X_TEST_USER']) ? $_SERVER['HTTP_X_TEST_USER'] : ''; $currentUser = $currentUserKey; $user_ouc = '';
$isAdmin = $currentUserKey === 'admin1' && empty($_GET['noadm']);
$userGrants = array('reports' => array(array('pattern' => 'team_*', 'scheduler' => false)), 'tags' => array(), 'sql' => array('ieprd' => array('PENUMBRA_FORM_TEST')));
$oracleTableNames = array('PENUMBRA_FORM_TEST'); $pinsTableNames = array(); $infoEdTableNames = array(); $hrTableNames = array(); $finTableNames = array(); $allowedUsers = array('admin1'); $noadm = !empty($_GET['noadm']);
class PnbLite extends PDO {   // the Oracle in the endpoints' SQL, as SQLite reads it
    #[\ReturnTypeWillChange]
    public function prepare($sql, $o = array()) {
        $sql = str_replace('NC_REPORTING.', '', $sql);
        $sql = preg_replace('/\s+FETCH\s+FIRST\s+(\d+)\s+ROWS?\s+ONLY/i', ' LIMIT $1', $sql);
        $sql = preg_replace('/\bSYSTIMESTAMP\s*-\s*INTERVAL\s*\'\d+\'\s*\w+/i', "'2000-01-01'", $sql);
        $sql = preg_replace('/\b(?:SYSTIMESTAMP|SYSDATE)\b/i', 'CURRENT_TIMESTAMP', $sql);
        $sql = preg_replace('/\s+NULLS\s+(?:LAST|FIRST)/i', '', $sql);
        return parent::prepare($sql, $o);
    }
}
function pnbTestDb() {
    static $d = null;
    if ($d === null) {
        $d = new PnbLite('sqlite:' . __DIR__ . '/data.sqlite', null, null, array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 10));
        error_reporting(E_ALL & ~E_DEPRECATED); $m = 'sqliteCreateFunction';
        $d->$m('TO_CHAR', function ($v, $f = null) { return $v; });
        $d->$m('TO_NUMBER', function ($v) { return $v; });
        $d->$m('JSON_VALUE', function ($j, $p) { $a = json_decode((string)$j, true); $k = substr($p, 2); return (is_array($a) && isset($a[$k]) && is_scalar($a[$k])) ? $a[$k] : null; });
    }
    return $d;
}
function getConnectionForTable($t) { return pnbTestDb(); }
function getOci8Connection() { throw new Exception('no OCI8 here'); }
function readClobViaOci8($table, $col, $where, $val) {
    $st = pnbTestDb()->prepare("SELECT $col FROM $table WHERE $where = :w"); $st->execute(array(':w' => $val)); $v = $st->fetchColumn();
    return $v === false ? null : $v;
}
function execClobUpdate($c, $table, $setCols, $clobCols, $where, $whereBinds, $extraSet = array()) {
    $set = array(); $b = $whereBinds;
    foreach ($setCols as $k => $v) { $set[] = "$k = :b_" . strtolower($k); $b[':b_' . strtolower($k)] = $v; }
    $st = pnbTestDb()->prepare("UPDATE $table SET " . implode(', ', array_merge($set, $extraSet)) . " WHERE $where"); $st->execute($b);
    return $st->rowCount();
}
function execClobInsert($c, $table, $cols, $clobCols, $rawCols = array(), $returnIdCol = null, $noCommit = false) {
    $b = array(); foreach ($cols as $k => $v) $b[':b_' . strtolower(trim($k, '"'))] = $v;
    pnbTestDb()->prepare("INSERT INTO $table (" . implode(', ', array_merge(array_keys($cols), array_keys($rawCols))) . ') VALUES (' . implode(', ', array_merge(array_keys($b), array_values($rawCols))) . ')')->execute($b);
    return $returnIdCol ? (int)pnbTestDb()->lastInsertId() : true;
}
function logPenumbraAudit($rid, $action, $before, $after, $message = null, $extra = null) {
    pnbTestDb()->prepare('INSERT INTO PENUMBRA_AUDIT (REPORT_ID, ACTION, "BEFORE", "AFTER", USER_ID, "TIMESTAMP") VALUES (?, ?, ?, ?, ?, CURRENT_TIMESTAMP)')->execute(array($rid, $action, $before, $after, $GLOBALS['currentUserKey']));
    return (int)pnbTestDb()->lastInsertId();
}
'''
OWN = ['getConnectionForTable', 'getOci8Connection', 'readClobViaOci8', 'execClobUpdate', 'execClobInsert', 'logPenumbraAudit']

def lifted(texts, dbc):
    """Every function of db_connection.php the endpoints reach, one through another, and the constants those use."""
    have = set(re.findall(r'^\s*function\s+&?([A-Za-z_]\w*)\s*\(', dbc, re.M)) - set(OWN)
    out, todo = {}, set()
    def calls(t): return {n for n in re.findall(r'\b([A-Za-z_]\w*)\s*\(', t) if n in have} | {n for n in re.findall(r'''['"]([A-Za-z_]\w*)['"]''', t) if n in have}
    for t in texts: todo |= calls(t)
    local = set(n for t in texts for n in re.findall(r'^\s*function\s+&?([A-Za-z_]\w*)\s*\(', t, re.M))
    while todo:
        n = todo.pop()
        if n in out or n in local: continue
        try: out[n] = pnblift.lift(dbc, n, lang='php')
        except Exception as e: raise SystemExit('lift %s: %s' % (n, e))
        todo |= calls(out[n]) - set(out)
    code = '\n'.join(out.values())
    consts = [m.group(0) for m in re.finditer(r'^[ \t]*(?:if\s*\(!defined\(\'(\w+)\'\)\)\s*)?define\(\'(\w+)\',[^\n]*\);', dbc, re.M) if m.group(2) in code or any(m.group(2) in t for t in texts)]
    return '\n'.join(consts) + '\n' + code + '\n'

def build(d, src):
    def pick(rel):
        p = os.path.join(src, rel)
        return p if os.path.exists(p) else os.path.join(APP, rel)
    for rel in ENDS + WHOLE:
        if os.path.exists(pick(rel)): shutil.copyfile(pick(rel), os.path.join(d, rel))
    rd = lambda p: open(p, encoding='utf-8', errors='surrogateescape', newline='').read()
    texts = [rd(os.path.join(d, r)) for r in ENDS + WHOLE if os.path.exists(os.path.join(d, r))]
    with open(os.path.join(d, 'db_connection.php'), 'w', encoding='utf-8', errors='surrogateescape', newline='') as f:
        f.write(STUB + lifted(texts, rd(pick('db_connection.php'))))

A1 = S.entry(1, 'test_add.php', label='New person'); A2 = S.entry(2, 'test_received.php', 'link', label='Mark'); BAD = S.entry(3, 'x_echo.php', label='Sneaked in')
def st(scripts=None, q='SELECT * FROM PENUMBRA_FORM_TEST', **more):
    v = {'hideAddRows': True, 'maps': {}}
    if scripts is not None: v['saveScripts'] = scripts
    return dict({'query': q, 'customSortOrders': {}, 'ratio': 1.0, 'viewOptions': v}, **more)
def fresh(d):
    p = os.path.join(d, 'data.sqlite')
    if os.path.exists(p): os.remove(p)
    c = sqlite3.connect(p)
    c.executescript('''
      CREATE TABLE PENUMBRA_REPORTS (ID INTEGER PRIMARY KEY AUTOINCREMENT, SHORT_ID TEXT, TITLE TEXT, OWNER_ID TEXT, AUTHORIZED TEXT, STATE_DATA TEXT, CREATED_AT TEXT DEFAULT CURRENT_TIMESTAMP, UPDATED_AT TEXT);
      CREATE TABLE PENUMBRA_AUDIT (ID INTEGER PRIMARY KEY AUTOINCREMENT, REPORT_ID INTEGER, ACTION TEXT, "BEFORE" TEXT, "AFTER" TEXT, USER_ID TEXT, "TIMESTAMP" TEXT, SOURCE_DATA TEXT, MESSAGE TEXT);
      CREATE TABLE PENUMBRA_SCHEDULED_TASKS (ID INTEGER PRIMARY KEY, REPORT_ID TEXT, IS_ACTIVE INTEGER);
      CREATE TABLE PENUMBRA_REPORT_TAG (REPORT_ID INTEGER, TAG TEXT, CREATED_BY TEXT, CREATED_AT TEXT, NOTE TEXT);
    ''')
    for sid, state in (('people', st([A1, A2])), ('bare', st(None))):
        c.execute("INSERT INTO PENUMBRA_REPORTS (SHORT_ID, TITLE, OWNER_ID, AUTHORIZED, STATE_DATA) VALUES (?, ?, 'owner1', 'public', ?)", (sid, sid, json.dumps(state)))
    gone = {'report': st([A1]), 'short_id': 'gone', 'title': 'gone', 'authorized': 'public', 'owner_id': 'owner1', 'created_at': '2026-01-01 00:00:00', 'tags': []}
    c.execute('INSERT INTO PENUMBRA_AUDIT (ID, REPORT_ID, ACTION, "BEFORE", USER_ID, "TIMESTAMP") VALUES (50, 77, \'DELETE\', ?, \'owner1\', CURRENT_TIMESTAMP)', (json.dumps(gone),))
    c.commit(); c.close()
def db(d, sql, a=()):
    c = sqlite3.connect(os.path.join(d, 'data.sqlite'), timeout=10)
    try: return c.execute(sql, a).fetchall()
    finally: c.close()

def suite(src):
    d = tempfile.mkdtemp(prefix='pnb_rowsave_r_'); res = []
    def ck(n, ok, info=''): res.append((n, bool(ok), info))
    try:
        build(d, src); fresh(d); srv = S.Srv(d, PHP)
        def call(page, body, user):
            c = http.client.HTTPConnection('127.0.0.1', srv.port, timeout=20)
            c.request('POST', '/' + page, json.dumps(body), {'Content-Type': 'application/json', 'X-Penumbra-Csrf': '1', 'X-Test-User': user})
            r = c.getresponse(); t = r.read().decode('utf-8', 'replace'); c.close()
            return r.status, t
        def save(sid, state, user='owner1', **more):
            r = call(ENDS[0], dict({'short_id': sid, 'title': 'T', 'state_data': json.dumps(state), 'overwrite': True, 'authorized': 'public'}, **more), user)
            return r
        def raw(sid):
            r = db(d, 'SELECT STATE_DATA FROM PENUMBRA_REPORTS WHERE SHORT_ID = ? ORDER BY ID DESC', (sid,)); return r[0][0] if r else None
        def scripts(sid):
            t = raw(sid); v = json.loads(t).get('viewOptions') if t else None
            return v.get('saveScripts', 'none') if isinstance(v, dict) else 'none'
        def good(r): return r[0] == 200 and ('"success":true' in r[1] or '"status":"success"' in r[1])
        log = lambda: open(os.path.join(d, 'php.log'), encoding='utf-8', errors='replace').read()[-700:] if os.path.exists(os.path.join(d, 'php.log')) else ''
        try:
            # ---- saving over a report
            same = st([A1, A2], theme='theme-dark'); r = save('people', same)
            ck('own.same', good(r) and raw('people') == json.dumps(same), (r, log()))                                        # byte for byte
            r = save('people', st([A1, dict(A2, who='edit'), BAD], theme='t2')); ck('own.changed', good(r) and scripts('people') == [A1, A2] and json.loads(raw('people'))['theme'] == 't2', (r, scripts('people'), log()))
            t = raw('people'); ck('own.objects', '"customSortOrders":{}' in t and '"maps":{}' in t and '"ratio":1.0' in t, t[:300])
            a = db(d, "SELECT \"AFTER\" FROM PENUMBRA_AUDIT WHERE ACTION = 'UPDATE' ORDER BY ID DESC LIMIT 1")
            ck('own.history', a and json.loads(a[0][0])['report']['viewOptions'].get('saveScripts') == [A1, A2], a)            # Version History has what was stored
            r = save('people', st(None, theme='t3')); ck('own.removed', good(r) and scripts('people') == [A1, A2], (r, scripts('people')))
            ans = lambda r: json.loads(r[1]).get('save_scripts', 'not told') if good(r) else r
            r = save('people', st([BAD], theme='t4')); ck('answer.kept', ans(r) == [A1, A2], r); r = save('people', st([A1, A2], theme='t5')); ck('answer.same', ans(r) is None, r)   # the page takes the list that was stored
            # a password put on and taken off by its owner: the list is there again
            env = lambda l=None: dict({'encrypted': True, 'content': 'c2VhbA=='}, **({} if l is None else {'save_scripts': l})); src = {'scope_source_query': 'SELECT * FROM PENUMBRA_FORM_TEST'}
            r = save('people', env([A1, BAD]), **src); ck('seal.on', good(r) and json.loads(raw('people')).get('save_scripts') == [A1, A2] and scripts('people') == 'none', (r, raw('people'), log()))
            r = save('people', env(), **src); ck('seal.kept', good(r) and json.loads(raw('people')).get('save_scripts') == [A1, A2], (r, raw('people')))
            r = save('people', st(None, theme='t6')); ck('seal.off', good(r) and scripts('people') == [A1, A2] and 'save_scripts' not in json.loads(raw('people')) and ans(r) == [A1, A2], (r, raw('people')))
            r = save('people', env([A1, A2]), 'admin1', **src); r = save('people', env([A2]), 'admin1', **src); ck('seal.admin', good(r) and json.loads(raw('people')).get('save_scripts') == [A2] and ans(r) is None, (r, raw('people'))); save('people', st([A1, A2]), 'admin1')
            # an administrator, from a page opened on somebody's link: it took no scripts from there, and the report keeps its own
            r = save('people', st(None, theme='t7'), 'admin1', keep_save_scripts=True); a = db(d, "SELECT \"AFTER\" FROM PENUMBRA_AUDIT WHERE ACTION = 'UPDATE' ORDER BY ID DESC LIMIT 1")
            ck('admin.keeps', good(r) and scripts('people') == [A1, A2] and ans(r) == [A1, A2] and json.loads(raw('people'))['theme'] == 't7' and json.loads(a[0][0])['report']['viewOptions'].get('saveScripts') == [A1, A2], (r, scripts('people'), log()))
            r = save('people', st([BAD]), 'stranger'); ck('stranger', not good(r) and scripts('people') == [A1, A2], r)
            r = save('people', st([A2, BAD]), 'admin1'); ck('admin.changes', good(r) and scripts('people') == [A2, BAD], (r, scripts('people')))
            r = save('people', st(None), 'admin1'); ck('admin.removes', good(r) and scripts('people') == 'none', r)
            r = save('bare', st([BAD])); ck('own.adds', good(r) and scripts('bare') == 'none' and '"hideAddRows":true' in raw('bare'), (r, raw('bare')))
            r = save('bare', {'query': 'SELECT * FROM PENUMBRA_FORM_TEST', 'viewOptions': {'saveScripts': [BAD]}}); ck('own.noEmptyOptions', good(r) and 'viewOptions' not in json.loads(raw('bare')), raw('bare'))
            sealed = {'encrypted': True, 'content': 'c2VhbA==', 'viewOptions': {'saveScripts': [BAD]}}
            r = save('bare', sealed, scope_source_query='SELECT * FROM PENUMBRA_FORM_TEST'); ck('own.sealed', good(r) and json.loads(raw('bare'))['content'] == 'c2VhbA==', (r, raw('bare')))
            r = save('bare', st([BAD])); ck('overSealed', good(r) and scripts('bare') == 'none', (r, raw('bare')))
            # ---- a new report
            r = save('team_seal', env([BAD]), overwrite=False, **src); ck('seal.new', good(r) and 'save_scripts' not in json.loads(raw('team_seal')), (r, raw('team_seal'), log()))
            r = save('team_new', st([A1]), overwrite=False); ck('answer.new', ans(r) == [], r); ck('new.none', good(r) and scripts('team_new') == 'none', (r, raw('team_new'), log()))
            t = raw('team_new') or ''; ck('new.objects', '"customSortOrders":{}' in t and '"hideAddRows":true' in t, t[:300])
            r = save('team_adm', st([A1]), 'admin1', overwrite=False); ck('new.admin', good(r) and scripts('team_adm') == [A1], (r, log()))
            # ---- a version put back
            fresh(d)
            def roll(sid, state, user='owner1', act='UPDATE', **more):
                return call(ENDS[1], dict({'restore_action': act, 'short_id': sid, 'title': 'T', 'state_data': json.dumps(state), 'authorized': 'public', 'confirmed': True}, **more), user)
            r = roll('people', st(None, theme='old')); ck('roll.older', good(r) and scripts('people') == [A1, A2] and json.loads(raw('people')).get('theme') == 'old', (r, raw('people'), log()))
            r = roll('people', st([BAD], theme='old2')); ck('roll.other', good(r) and scripts('people') == [A1, A2] and json.loads(raw('people')).get('theme') == 'old2', (r, scripts('people'), log()))
            r = roll('people', st([A2], theme='old3'), 'admin1'); ck('roll.admin', good(r) and scripts('people') == [A2], (r, scripts('people'), log()))
            # ---- a deleted report brought back
            r = roll('gone', st([A1]), act='DELETE', source_audit_id=50, prior_report_id=77); ck('undel.asWas', good(r) and scripts('gone') == [A1], (r, raw('gone'), log()))
            fresh(d)
            r = roll('gone', st([BAD]), act='DELETE', source_audit_id=50, prior_report_id=77); ck('undel.edited', good(r) and scripts('gone') == 'none', (r, raw('gone'), log()))
            fresh(d)
            r = roll('gone', st([A1, BAD]), 'admin1', act='DELETE', source_audit_id=50, prior_report_id=77); ck('undel.admin', good(r) and scripts('gone') == [A1, BAD], (r, raw('gone'), log()))
        finally: srv.stop()
    finally: shutil.rmtree(d, ignore_errors=True)
    return res

def mutated(name, edit):
    d = tempfile.mkdtemp(prefix='pnb_rowsave_rm_')
    try:
        for rel in ENDS + [RULE]:
            p = os.path.join(SRC, rel); shutil.copyfile(p if os.path.exists(p) else os.path.join(APP, rel), os.path.join(d, rel))
        f, old, new = edit; p = os.path.join(d, f)
        t = open(p, encoding='utf-8', newline='').read()
        if '\r\n' in t: old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
        if t.count(old) != 1: return name, None, 'ANCHOR x%d' % t.count(old)
        open(p, 'w', encoding='utf-8', newline='').write(t.replace(old, new))
        return name, [n for n, ok, _ in suite(d) if not ok], ''
    finally: shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    if CONTROL:
        n, red, why = mutated('control', MUTANTS['keepnothing'][:3]); print('CONTROL red: %s %s' % (red, why)); print('RESULT: ' + ('GREEN' if red else 'RED')); sys.exit(0 if red else 1)
    if MUT:
        bad = 0
        with ThreadPoolExecutor(3) as ex:
            for n, red, why in ex.map(lambda k: mutated(k, MUTANTS[k][:3]), MUTANTS):
                miss = [x for x in MUTANTS[n][3] if red is None or x not in red]; bad += bool(miss)
                print('  %s  %-12s must turn red: %s   [red: %s] %s' % ('FAIL' if miss else 'PASS', n, ' '.join(MUTANTS[n][3]), ' '.join(red or []), why))
        print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)
    res = suite(SRC)
    for n, ok, info in res:
        if not ok: print('  FAIL  %-20s %s' % (n, str(info)[:1500]))
    red = [n for n, ok, _ in res if not ok]
    print('TOTAL %d checks, %d red' % (len(res), len(red))); print('RESULT: ' + ('RED' if red else 'GREEN')); sys.exit(1 if red else 0)
