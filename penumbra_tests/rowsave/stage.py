# =============================================================================
# ROWSAVE: the stage both halves of the suite run on (2026-12-23)
#
# A folder laid out as the app is, with the REAL save helper, scripts, list rules and report_auth.php, and a
# db_connection.php of its own: the shared rules lifted from the app by name (pnblift), the databases swapped for one
# SQLite file. So plugins/forms/*.php runs as on the server, over HTTP, and nothing reaches Oracle or OCC.
#   build(dir, src, app)   src: the candidate build (falls back to app), app: the app's files; forms/ here holds two test scripts
#   logins(dir, {...})     the stage's penumbra_forms_config.php: name -> (dsn, user, password)
#   Srv(dir)               php -S on a free port; .port, .stop()
#   Client(port)           a person's requests, with their session
# =============================================================================
import atexit, ctypes, http.client, json, os, shutil, socket, sqlite3, subprocess, sys, tempfile, threading, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '_lib'))
import pnblift, pnbserve

# Every folder a run makes is in this one, the browser's profile too. It goes when the run ends, and pnbserve's guard sees to that
# when the run is cut off (a time limit, a closed window): _lib\README.md, "pnbserve.end".
TOP = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_rowsave_')); tempfile.tempdir = TOP
@atexit.register
def _gone(): tempfile.tempdir = None; pnbserve.end(TOP)   # (it takes a folder of the system's own Temp folder only)

# The web servers and the MySQL of a run end with it, however it ends: they are in one Windows job, and Windows ends a job's
# processes with its last handle, which is this process's. (pnbserve's guard ends browsers only.)
class _Basic(ctypes.Structure): _fields_ = [('t1', ctypes.c_int64), ('t2', ctypes.c_int64), ('flags', ctypes.c_uint32), ('a', ctypes.c_size_t), ('b', ctypes.c_size_t), ('c', ctypes.c_uint32), ('d', ctypes.c_size_t), ('e', ctypes.c_uint32), ('f', ctypes.c_uint32)]
class _Limits(ctypes.Structure): _fields_ = [('basic', _Basic), ('io', ctypes.c_uint64 * 6), ('m', ctypes.c_size_t * 4)]
_K = ctypes.WinDLL('kernel32', use_last_error=True)
_K.CreateJobObjectW.restype = ctypes.c_void_p; _K.CreateJobObjectW.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p]
_K.SetInformationJobObject.argtypes = [ctypes.c_void_p, ctypes.c_int, ctypes.c_void_p, ctypes.c_uint32]; _K.AssignProcessToJobObject.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
_L = _Limits(); _L.basic.flags = 0x2000   # KILL_ON_JOB_CLOSE
_JOB = _K.CreateJobObjectW(None, None)
if not _JOB or not _K.SetInformationJobObject(_JOB, 9, ctypes.byref(_L), ctypes.sizeof(_L)): raise ctypes.WinError(ctypes.get_last_error())
def tied(p):
    if not _K.AssignProcessToJobObject(_JOB, int(p._handle)) and p.poll() is None: raise ctypes.WinError(ctypes.get_last_error())
    return p

LIFT = ['penumbraSessionStart', 'penumbraIsReportOwner', 'penumbraAuthListIsPublic', 'userCanAccessReport', 'penumbraWildcardMatch',
        'penumbraReportGrantMatches', 'penumbraStateIsEncrypted', 'penumbraCsrfGuard', 'penumbraDenyUnauthenticated',
        'penumbraAuditSafeUrl', 'penumbraAuditClip',
        'penumbraNormalizeTableList', 'penumbraLoadSubquerySources', 'penumbraSubquerySource', 'penumbraConnectSubquerySource']   # how the app itself reads OCC

STUB = r'''<?php
// The suite's db_connection.php: the app's own shared rules (lifted below), one SQLite file in place of the databases.
if (is_file(__DIR__ . '/penumbra_crash.php')) require_once __DIR__ . '/penumbra_crash.php';   // the app's own crash page, first as there
ini_set('display_errors', '0'); ini_set('log_errors', '1'); ini_set('error_log', __DIR__ . '/php.log');
session_save_path(__DIR__ . '/sess');
date_default_timezone_set('America/New_York');
$config = array('csrf_guard_mode' => 'enforce', 'trusted_proxy_ips' => array());
function penumbra_home() { return __DIR__; }
$allowedUsers = array('admin1');
$currentUserKey = isset($_SERVER['HTTP_X_TEST_USER']) ? $_SERVER['HTTP_X_TEST_USER'] : (isset($_COOKIE['testuser']) ? $_COOKIE['testuser'] : '');
$currentUser = $currentUserKey;
$user_ouc = '';
$isAdmin = in_array($currentUserKey, $allowedUsers);
$userGrants = array('reports' => array(), 'tags' => array(), 'sql' => array());
if (!empty($_SERVER['HTTP_X_TEST_GRANT'])) $userGrants['reports'][] = array('pattern' => $_SERVER['HTTP_X_TEST_GRANT']);
class PnbTestStmt extends PDOStatement {   // with a file lookup.broken: the connection is lost right after a row went in
    static $in = false;
    protected function __construct() {}
    public function execute(?array $p = null): bool {
        if (self::$in && is_file(__DIR__ . '/lookup.broken') && strpos(ltrim($this->queryString), 'SELECT ID FROM PENUMBRA_FORM_TEST') === 0) throw new PDOException('ORA-03113: end-of-file on communication channel');
        $r = parent::execute($p);
        if (strpos(ltrim($this->queryString), 'INSERT INTO PENUMBRA_FORM_TEST') === 0) self::$in = true;
        return $r;
    }
}
function pnbTestDb() {
    static $d = null;
    if ($d === null) {
        $d = new PDO('sqlite:' . __DIR__ . '/data.sqlite', null, null, array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_TIMEOUT => 10));
        $d->setAttribute(PDO::ATTR_STATEMENT_CLASS, array('PnbTestStmt', array()));
        $fn = function ($v, $f) { return ($v === null || $v === '') ? null : $v; };
        if (method_exists($d, 'createFunction')) $d->createFunction('TO_DATE', $fn, 2); else $d->sqliteCreateFunction('TO_DATE', $fn, 2);
    }
    return $d;
}
function getConnectionForTable($t) { return strtoupper(trim($t)) === 'DUAL' ? pnbTestDb() : null; }   // as the app: a table on no list has none
function readClobViaOci8($table, $clobCol, $whereCol, $whereVal) {
    $st = pnbTestDb()->prepare("SELECT $clobCol FROM $table WHERE $whereCol = :w");
    $st->execute(array(':w' => $whereVal));
    $v = $st->fetchColumn();
    return $v === false ? null : $v;
}
function logPenumbraAudit($rid, $action, $before, $after, $message = null, $extra = null) {
    if (is_file(__DIR__ . '/audit.broken')) throw new Exception('ORA-01653: audit table full');
    pnbTestDb()->prepare('INSERT INTO AUDIT (REPORT_ID, ACTION, AFTER_JSON, WHO, MESSAGE) VALUES (?, ?, ?, ?, ?)')->execute(array($rid, $action, $after, $GLOBALS['currentUserKey'], $message));
}
function penumbraReportTagsOf($sid) { return array(); }
'''

# Scripts that misbehave, for the helper to answer for; and one that hands back what it was given.
EXTRA = {
    'x_echo.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); penumbraSaveDone('ok', array('id' => 1, 'got' => $form));",
    'x_throw.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); throw new Exception('ORA-00942: SECRET_TABLE');",
    'x_fatal.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); no_such_function_at_all();",
    'x_exit.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); exit;",
    'x_stray.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); echo 'debug: oops'; echo $nope; penumbraSaveDone('fine');",
    # one that says which columns it takes, one per way a login can be missing or wrong, one per way a database can fail
    'x_takes.php': "<?php\n/**\n * @column NAME text\n * @column BORN date  the day\n * @column ok yesno\n *   @column NOTE text\n * @column NAME date\n * @column BAD number\n */\nrequire __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); penumbraSaveDone('ok', array('id' => 1, 'got' => $form));\n/** @column LATER text */",
    'x_connect.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); $db = penumbraSaveConnect($form['row']['WHICH']); penumbraSaveDone('ok', array('id' => $db->query('SELECT 41 + 1')->fetchColumn()));",
    'x_failed.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); $c = $form['row']['CODE'];"
                    " class PnbE extends PDOException { function __construct($c) { parent::__construct('SECRET_TABLE said no'); if (ctype_digit($c)) $this->errorInfo = array('HY000', (int)$c, ''); else $this->code = $c; } } penumbraSaveFailed(new PnbE($c));",
    'x_strict.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); try { penumbraSaveConnect('occ')->prepare('INSERT INTO personal_info (last_name) VALUES (?)')->execute(array(str_repeat('L', 60))); } catch (PDOException $e) { penumbraSaveFailed($e); } penumbraSaveDone('cut short');",
    # its row goes in, then it stops; one that stores the token and looks it up first, as the README says
    'x_half.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); getConnectionForTable('DUAL')->exec(\"INSERT INTO PENUMBRA_FORM_TEST (LAST_NAME, FIRST_NAME, CREATED_BY) VALUES ('Half', 'H', 'x')\"); throw new Exception('gone');",
    'x_look.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); penumbraSaveDone('The person was saved, but not the form.', array('id' => 5, 'look' => true));",
    'x_token.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); $db = getConnectionForTable('DUAL'); $q = $db->prepare('SELECT ID FROM PENUMBRA_FORM_TEST WHERE ENTRY_KEY = ?'); $q->execute(array($form['token']));"
                   " if ($id = $q->fetchColumn()) penumbraSaveDone('Saved', array('id' => $id, 'repeat' => true)); $db->prepare(\"INSERT INTO PENUMBRA_FORM_TEST (LAST_NAME, FIRST_NAME, CREATED_BY, ENTRY_KEY) VALUES ('Tokened', 'T', 'x', ?)\")->execute(array($form['token'])); throw new Exception('gone');",
    'x_slow.php': "<?php require __DIR__ . '/_save_helper.php'; $form = penumbraSaveStart(); usleep(900000);"
                  " getConnectionForTable('DUAL')->exec(\"INSERT INTO PENUMBRA_FORM_TEST (LAST_NAME, FIRST_NAME, CREATED_BY) VALUES ('Slow', 'S', 'x')\"); penumbraSaveDone('slow');",
}

COLS = [{'name': 'LAST_NAME', 'as': 'text'}, {'name': 'FIRST_NAME', 'as': 'text'}, {'name': 'UNIT_ID', 'as': 'field:unit'},
        {'name': 'START_DATE', 'as': 'date'}, {'name': 'ANIMAL_CONTACT', 'as': 'yesno'}, {'name': 'COMMENTS', 'as': 'text'}]
JF = [{'key': 'unit', 'type': 'pick', 'label': 'Unit', 'options': [{'id': 'o1', 'label': 'Biology'}, {'id': 'o2', 'label': 'Chemistry'}, {'id': 'o3', 'label': 'Old lab', 'retired': True}]},
      {'key': 'due', 'type': 'date', 'label': 'Due'}, {'key': 'who', 'type': 'lookup', 'label': 'Supervisor', 'source': 'PS_NAMES.NAME:EMPLID', 'strict': True}]

def entry(i, script, use='add', who='view', people=None, columns=None, label=None):
    e = {'id': 's%d' % i, 'use': use, 'label': label or 'Entry %d' % i, 'script': script, 'who': who}
    if people: e['people'] = people
    if use == 'add': e['columns'] = columns if columns is not None else COLS
    return e

def state(scripts, **vo):
    v = {'journalEnabled': True, 'journalKeyColumns': ['ID'], 'journalFields': JF, 'journalToggles': [{'key': 'seen', 'label': 'Seen'}], 'saveScripts': scripts}
    v.update(vo)
    return {'query': 'SELECT * FROM PENUMBRA_FORM_TEST', 'viewOptions': v}

# What the OCC report's admin ticked for occ_add_person.php: none of these are columns of a table in Penumbra
OCCCOLS = [{'name': n, 'as': a} for n, a in (('LAST_NAME', 'text'), ('FIRST_NAME', 'text'), ('MIDDLE_INITIAL', 'text'), ('PERSONNEL_ID', 'text'), ('UNITY_ID', 'text'),
           ('BIRTH_DATE', 'date'), ('UNIT', 'text'), ('SUPERVISOR', 'text'), ('SEPARATION_DATE', 'date'), ('ACF_RECEIVED', 'yesno'), ('ACF_RECEIVED_ON', 'date'), ('WAIVED', 'yesno'),
           ('REPORT_MAILED', 'date'), ('ACF_COMMENTS', 'text'), ('BILLED_EHS', 'date'), ('AMOUNT_BILLED', 'text'), ('BILLING_COMMENTS', 'text'))]

def reports():
    mix = [{'name': 'A', 'as': 'text'}, {'name': 'D', 'as': 'field:due'}, {'name': 'P', 'as': 'field:unit'}, {'name': 'L', 'as': 'field:who'},
           {'name': 'T', 'as': 'toggle:seen'}, {'name': 'G', 'as': 'field:gone'}]
    return [
        (1, 'people', 'owner1', 'public', state([entry(1, 'test_add.php', label='New person'), entry(2, 'test_received.php', 'link', label='Mark received'),
                                                  entry(3, 'x_echo.php'), entry(4, 'x_throw.php'), entry(5, 'x_fatal.php'), entry(6, 'x_exit.php'),
                                                  entry(7, 'x_stray.php'), entry(8, 'x_slow.php'), entry(9, 'x_echo.php', columns=mix[:5]), entry(10, 'x_half.php')])),
        (2, 'private', 'owner1', 'viewer1', state([entry(1, 'x_echo.php', who='edit'), entry(2, 'x_echo.php', who='list', people=['Friend1']), entry(3, 'x_echo.php', 'link', who='edit'),
                                                    entry(4, 'x_echo.php', who='sometimes'), entry(5, 'x_echo.php', columns=mix[5:]), entry(6, 'x_echo.php', columns=[])])),
        (3, 'sealed', 'owner1', 'public', {'encrypted': True, 'content': 'c2VhbGVk', 'viewOptions': {'saveScripts': [entry(1, 'x_echo.php')]}}),
        (4, 'plain', 'owner1', 'public', state([])),
        (5, 'occ', 'owner1', 'viewer1', state([entry(1, 'occ_add_person.php', columns=OCCCOLS, label='New person'), entry(2, 'occ_acf_received.php', 'link', label='Mark received'),
                                                entry(3, 'occ_add_person.php', columns=OCCCOLS[:2], label='Names only'), entry(4, 'x_strict.php', columns=OCCCOLS[:1])])),
        (6, 'takes', 'owner1', 'public', state([entry(1, 'x_takes.php', columns=[{'name': 'Name', 'as': 'field:unit'}, {'name': 'BORN', 'as': 'text'}, {'name': 'OK', 'as': 'text'}]),
                                                 entry(2, 'x_takes.php', columns=[{'name': 'NAME', 'as': 'text'}, {'name': 'SALARY', 'as': 'text'}]), entry(3, 'x_takes.php', columns=[{'name': 'NOTE', 'as': 'yesno'}]),
                                                 entry(4, 'x_connect.php', columns=[{'name': 'WHICH', 'as': 'text'}]), entry(5, 'x_failed.php', columns=[{'name': 'CODE', 'as': 'text'}]), entry(6, 'x_token.php'), entry(7, 'x_look.php')])),
        (7, 'broken', 'owner1', 'public', {'x': 1}),
    ]

def build(stage, src, app):
    def pick(rel):
        p = os.path.join(src, rel)
        return p if os.path.exists(p) else os.path.join(app, rel)
    os.makedirs(os.path.join(stage, 'plugins', 'forms'), exist_ok=True)
    os.makedirs(os.path.join(stage, 'sess'), exist_ok=True)
    os.makedirs(os.path.join(stage, 'logs'), exist_ok=True)   # the app's state folder: the helper keeps its tokens under it
    dbc = open(pick('db_connection.php'), encoding='utf-8', errors='surrogateescape', newline='').read()
    lifted = '\n'.join(pnblift.lift(dbc, n, lang='php') for n in LIFT)
    with open(os.path.join(stage, 'db_connection.php'), 'w', encoding='utf-8', errors='surrogateescape', newline='') as f:
        f.write(STUB + lifted + '\n')
    for rel in ('report_auth.php', 'penumbra_save_scripts.php', 'penumbra_crash.php', 'penumbra_maintenance.php'):
        shutil.copyfile(pick(rel), os.path.join(stage, rel))
    forms = os.path.join(src, 'plugins', 'forms')
    if not os.path.isdir(forms): forms = os.path.join(app, 'plugins', 'forms')
    for where in (os.path.join(HERE, 'forms'), forms):
        for f in os.listdir(where): shutil.copyfile(os.path.join(where, f), os.path.join(stage, 'plugins', 'forms', f))
    for f, code in EXTRA.items():
        with open(os.path.join(stage, 'plugins', 'forms', f), 'w', encoding='utf-8', newline='') as h: h.write(code)
    fresh(stage)

def logins(stage, who):
    with open(os.path.join(stage, 'penumbra_forms_config.php'), 'w', encoding='utf-8', newline='') as f:
        f.write('<?php return json_decode(<<<\'J\'\n' + json.dumps({k: {'dsn': v[0], 'user': v[1], 'pass': v[2]} for k, v in who.items()}) + '\nJ\n, true);\n')

def fresh(stage):
    p = os.path.join(stage, 'data.sqlite')
    if os.path.exists(p): os.remove(p)
    d = sqlite3.connect(p)
    d.executescript('''
      CREATE TABLE PENUMBRA_REPORTS (ID INTEGER PRIMARY KEY, SHORT_ID TEXT, TITLE TEXT, OWNER_ID TEXT, AUTHORIZED TEXT, STATE_DATA TEXT);
      CREATE TABLE AUDIT (ID INTEGER PRIMARY KEY, REPORT_ID INTEGER, ACTION TEXT, AFTER_JSON TEXT, WHO TEXT, MESSAGE TEXT);
      CREATE TABLE PENUMBRA_FORM_TEST (ID INTEGER PRIMARY KEY, LAST_NAME TEXT NOT NULL, FIRST_NAME TEXT NOT NULL, UNIT_ID TEXT, START_DATE TEXT,
        ANIMAL_CONTACT TEXT, COMMENTS TEXT, RECEIVED_ON TEXT, RECEIVED_BY TEXT, CREATED_BY TEXT NOT NULL, CREATED_AT TEXT DEFAULT CURRENT_TIMESTAMP, ENTRY_KEY TEXT UNIQUE);
      INSERT INTO PENUMBRA_FORM_TEST (ID, LAST_NAME, FIRST_NAME, UNIT_ID, START_DATE, ANIMAL_CONTACT, CREATED_BY) VALUES
        (101, 'Adams', 'Ruth', 'Biology', '2026-01-12', 'Y', 'seed'), (102, 'Baker', 'Tom', 'Chemistry', '2026-03-02', 'N', 'seed'), (103, 'O''Brien', 'Kit', 'Biology', NULL, 'Y', 'seed');
    ''')
    for i, sid, own, auth, st in reports():
        d.execute('INSERT INTO PENUMBRA_REPORTS VALUES (?, ?, ?, ?, ?, ?)', (i, sid, 'Report ' + sid, own, auth, json.dumps(st) if sid != 'broken' else '{"query": "SEL'))
    d.commit(); d.close()

def rows(stage, sql, args=()):
    d = sqlite3.connect(os.path.join(stage, 'data.sqlite'), timeout=10)
    try:
        out = d.execute(sql, args).fetchall()
        d.commit()
        return out
    finally: d.close()

def php_cmd(php_dir):
    ext = os.path.join(php_dir, 'ext')
    # no OPcache: it holds a file for 2 s, and a check that rewrites one must not get the old one. Forward slashes: PHP reads
    # a -d value as an ini string, where \\ is ONE backslash, and \\server\... would not be found
    return [os.path.join(php_dir, 'php.exe'), '-n', '-d', 'opcache.enable=0', '-d', 'extension_dir=' + ext.replace('\\', '/')] + [x for e in ('pdo_sqlite', 'mbstring', 'pdo_mysql', 'mysqli') if os.path.exists(os.path.join(ext, 'php_%s.dll' % e)) for x in ('-d', 'extension=' + e)]

_TOK = [0]; _LOCK = threading.Lock()
def token():
    with _LOCK: _TOK[0] += 1; return 'tok_%020d' % _TOK[0]

class Client:
    def __init__(self, port, report='people'): self.port = port; self.jar = {}; self.report = report
    def raw(self, method, path, body=None, headers=None, user='viewer1', port=None):
        h = {'Content-Type': 'application/json', 'X-Penumbra-Csrf': '1'}
        if user: h['X-Test-User'] = user
        jar = self.jar.setdefault(user, {})
        if jar: h['Cookie'] = '; '.join('%s=%s' % kv for kv in jar.items())
        for k, v in (headers or {}).items():
            if v is None: h.pop(k, None)
            else: h[k] = v
        c = http.client.HTTPConnection('127.0.0.1', port or self.port, timeout=20)
        c.request(method, path, body, h)
        r = c.getresponse(); t = r.read().decode('utf-8', 'replace')
        for k, v in r.getheaders():
            if k.lower() == 'set-cookie': n, _, w = v.split(';')[0].partition('='); jar[n] = w
        try: j = json.loads(t)
        except Exception: j = None
        return r.status, dict((k.lower(), v) for k, v in r.getheaders()), j, t
    def post(self, script, body, **kw):
        b = dict({'report': self.report, 'action': 'add', 'token': token(), 'row': {}}, **body)
        return self.raw('POST', '/plugins/forms/' + script, json.dumps(b), **kw)

class Srv:
    def __init__(self, stage, php_dir):
        s = socket.socket(); s.bind(('127.0.0.1', 0)); self.port = s.getsockname()[1]; s.close()
        self.p = tied(subprocess.Popen(php_cmd(php_dir) + ['-S', '127.0.0.1:%d' % self.port, '-t', stage], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
        for _ in range(100):
            try:
                socket.create_connection(('127.0.0.1', self.port), 0.3).close(); return
            except OSError: time.sleep(0.05)
        self.stop(); raise SystemExit('php -S did not start')
    def stop(self):
        self.p.kill(); self.p.wait()
