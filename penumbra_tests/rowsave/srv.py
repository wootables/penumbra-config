# =============================================================================
# ROWSAVE, the server half (2026-12-23): plugins/forms/_save_helper.php and penumbra_save_scripts.php, through two test scripts
# of the suite's own (forms/). The scripts that write to OCC have occ.py.
#
# Everything runs over HTTP against php -S on a stage of its own (stage.py): the real files, SQLite for the databases.
#   py -3 -I srv.py [--src BUILD_DIR] [--app APP_DIR] [--php PHP_DIR] [--mutants | --mutant NAME] [--control]
# --control: the helper with its checks taken out must turn the suite red.
# =============================================================================
import json, os, shutil, sys, tempfile, threading, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import stage as S

args = sys.argv[1:]
def opt(n, d=None):
    if n in args:
        i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
def flag(n):
    if n in args: args.remove(n); return True
    return False
SRC = opt('--src', r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra')
APP = opt('--app', r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra')
PHP = opt('--php', r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra')
ONE = opt('--mutant'); ALL = flag('--mutants'); CONTROL = flag('--control')

HELP = os.path.join('plugins', 'forms', '_save_helper.php'); LIST = 'penumbra_save_scripts.php'
# name: (file, old, new, the checks that must turn red)
MUTANTS = {
    'noaccess': (HELP, "if (!$rep || !userCanAccessReport($conn, (int)$rep['ID'], $currentUserKey, $user_ouc, $isAdmin)) {", "if (!$rep) {", ['gate.noAccess']),
    'nowho': (HELP, "if (penumbraSaveScriptMayUse($e, $currentUserKey, $editor)) { $entry = $e; break; }", "$entry = $e; break;", ['who.editViewer', 'who.listOther', 'who.linkEdit', 'who.unknownIsEdit']),
    'nolisted': (HELP, "strcasecmp($e['script'], $me) !== 0 || ", "", ['gate.otherScript']),
    'nouse': (HELP, "if ($e['use'] !== $action || ", "if (", ['gate.linkAsAdd']),
    'nosealed': (HELP, "if (!is_array($state) || penumbraStateIsEncrypted($state)) ", "if (!is_array($state)) ", ['gate.sealed']),
    'nojson': (HELP, "if ($type !== 'application/json') ", "if (false) ", ['gate.formPost']),
    'nocsrf': (HELP, "    penumbraCsrfGuard();\n", "", ['gate.noHeader']),
    'nosign': (HELP, "    if (empty($currentUserKey)) {", "    if (false) {", ['gate.unsigned']),
    'nopost': (HELP, "$_SERVER['REQUEST_METHOD'] !== 'POST') {", "false) {", ['gate.get']),
    'nomax': (HELP, "if (strlen((string)$raw) > PENUMBRA_SAVE_BODY_MAX) ", "if (false) ", ['gate.tooLong']),
    'notoken': (HELP, "\n            || !preg_match('/^[A-Za-z0-9_\\-]{16,64}$/D', $token)) {", ") {", ['gate.noToken']),
    'allcols': (HELP, "        foreach ($entry['columns'] as $c) {\n            $u =", "        foreach ($sent as $k => $v) $row[$k] = $v;\n        foreach ($entry['columns'] as $c) {\n            $u =", ['row.onlyListed']),
    'nodate': (HELP, "if ($as === 'date' && !penumbraSaveIsDay($v)) ", "if (false) ", ['row.badDate', 'row.badJournalDate']),
    'noday': (HELP, " && checkdate((int)$m[2], (int)$m[3], (int)$m[1])", "", ['row.badDate']),
    'nopick': (HELP, "if ($options !== null && !in_array($v, $options, true)) ", "if (false) ", ['row.badPick', 'row.retiredPick']),
    'retired': (HELP, " && empty($o['retired'])", "", ['row.retiredPick']),
    'yesraw': (HELP, "    if ($as === 'yesno') {", "    if (false) {", ['row.yesNo', 'row.toggle']),
    'nolong': (HELP, " > PENUMBRA_SAVE_VALUE_MAX) penumbraSaveError(", " > 99999999) penumbraSaveError(", ['row.longValue']),
    'noempty': (HELP, "        if (!$any) penumbraSaveError('This row is empty.');\n", "", ['row.empty']),
    'noclaim': (HELP, "    $before = penumbraSaveClaim($token);", "    $before = null;", ['once.sameToken', 'once.atOnce']),
    'nowait': (HELP, "elseif ($had !== null && $had['t'] > $now - 120) $answer = false;", "elseif (false) $answer = false;", ['once.atOnce']),
    'keepfail': (HELP, "    if ($answer === null) unset($_SESSION['pnb_saves'][$token]);\n    else ", "    ", ['once.errorThenFixed', 'once.crashThenAgain']),
    'noshut': (HELP, "    register_shutdown_function('penumbraSaveShutdown');\n", "", ['ans.throw', 'ans.fatal', 'ans.exit']),
    'leak': (HELP, "function penumbraSaveCrashed($e) {\n", "function penumbraSaveCrashed($e) {\n    penumbraSaveError($e->getMessage());\n", ['ans.throw']),
    'stray': (HELP, "    while (ob_get_level() > $GLOBALS['pnbSave']['level']) { $stray = ob_get_contents() . $stray; ob_end_clean(); }\n", "    while (ob_get_level() > $GLOBALS['pnbSave']['level']) ob_end_flush();\n", ['ans.stray']),
    'auditvals': (HELP, "'action' => $s['action'],\n            'id'", "'action' => $s['action'], 'row' => file_get_contents('php://input'),\n            'id'", ['audit.noValues']),
    'noaudit': (HELP, "        logPenumbraAudit((int)$s['report']['id'], 'FORM_SAVE'", "        if (false) logPenumbraAudit((int)$s['report']['id'], 'FORM_SAVE'", ['audit.row']),
    'auditkills': (HELP, "    } catch (Throwable $e) {\n        error_log('PENUMBRA SAVE audit", "    } catch (TypeError $e) {\n        error_log('PENUMBRA SAVE audit", ['audit.brokenStillSaved']),
    'markup': (HELP, "    if (preg_match('/@@(?:HTML|JSON)/i', $v)) ", "    if (false) ", ['row.noMarkup']),
    'anycol': (HELP, "                if (!isset($takes[$u])) penumbraSaveError(", "                if (false) penumbraSaveError(", ['takes.unknown']),
    'anykind': (HELP, "                if ($takes[$u] !== 'text') $c['as'] = $takes[$u];\n", "", ['takes.kind']),
    'nofill': (HELP, "$takes[$c['name']] = $c['as']; $row[$c['name']] = $c['as'] === 'yesno' ? false : ''; }", "$takes[$c['name']] = $c['as']; }", ['takes.all']),
    'whole': (LIST, "preg_match_all('/^[ \\t]*\\*[ \\t]*@column", "$c[0] = $head; preg_match_all('/^[ \\t\\/*]*[ \\t]*@column", ['takes.read']),
    'samename': (LIST, " && !isset($out[$name])) $out[$name]", ") $out[$name]", ['takes.read']),
    'ownlogin': (HELP, "    if (!isset($c['dsn'], $c['user'], $c['pass'])) {", "    if (!isset($c['dsn'], $c['user'], $c['pass'])) { return getConnectionForTable('DUAL');", ['conn.noLogin', 'conn.noFile']),
    'tellwhy': (HELP, "        penumbraSaveError('The database for this could not be reached. The row was not saved. Try again in a moment.');", "        penumbraSaveError('The database could not be reached: ' . $e->getMessage());", ['conn.down']),
    'lostno': (HELP, "    if (in_array($code, $lost, true) || strncmp((string)$e->getCode(), '08', 2) === 0) {", "    if (false) {", ['fail.lost']),
    'losthalf': (HELP, " || strncmp((string)$e->getCode(), '08', 2) === 0) {", ") {", ['fail.lost']),
    'failsays': (HELP, "    penumbraSaveError('The database refused this row. Nothing was saved.');", "    penumbraSaveError($e->getMessage());", ['fail.refused']),
    'dirs': (LIST, "/^[A-Za-z0-9][A-Za-z0-9_\\-]{0,60}\\.php$/D", "/\\.php$/D", ['list.names', 'list.read', 'list.files']),
    'whowide': (LIST, "$e['who'] : 'edit';", "$e['who'] : 'view';", ['who.unknownIsEdit', 'list.read']),
    'nochange': (LIST, "        return $list($beforeJson) !== $list($afterJson);", "        return false;", ['list.changed']),
    'sealedsame': (LIST, "            if (function_exists('penumbraStateIsEncrypted') && penumbraStateIsEncrypted($st)) return '[]';\n", "", ['list.changed']),
}

token = S.token; Client = S.Client

def php_eval(stagedir, code):
    import subprocess
    p = os.path.join(stagedir, 'eval_%d.php' % threading.get_ident())
    with open(p, 'w', encoding='utf-8') as f: f.write("<?php require __DIR__ . '/db_connection.php'; require __DIR__ . '/penumbra_save_scripts.php'; " + code)
    r = subprocess.run(S.php_cmd(PHP) + [p], capture_output=True, timeout=30)
    os.remove(p)
    try: return json.loads(r.stdout.decode('utf-8', 'replace'))
    except Exception: return {'__bad': (r.stdout + r.stderr).decode('utf-8', 'replace')[:300]}

def suite(src, quiet=False):
    """Runs every check on one build. Returns {name: (ok, detail)}."""
    d = tempfile.mkdtemp(prefix='pnb_rowsave_'); res = {}
    def ck(name, ok, detail=''): res[name] = (bool(ok), '' if ok else str(detail)[:260])
    S.build(d, src, APP)
    a = S.Srv(d, PHP); b = S.Srv(d, PHP)   # two servers on one stage: php -S answers one request at a time, and two saves at once need two
    try:
        c = Client(a.port)
        full = {'LAST_NAME': 'Smith', 'FIRST_NAME': 'Jane', 'UNIT_ID': 'Biology', 'START_DATE': '2026-12-23', 'ANIMAL_CONTACT': True, 'COMMENTS': 'New hire'}
        echo = lambda row, entry='s3', **kw: c.post('x_echo.php', {'entry': entry, 'row': row, **{k: kw.pop(k) for k in list(kw) if k in ('report', 'action', 'token')}}, **kw)
        err = lambda r, part: r[2] is not None and r[2].get('status') == 'error' and part in r[2].get('message', '')

        # ---- the gate
        r = c.raw('GET', '/plugins/forms/test_add.php'); ck('gate.get', r[0] == 405 and err(r, 'not a page to open'), r)
        r = c.raw('POST', '/plugins/forms/test_add.php', 'report=people', {'Content-Type': 'application/x-www-form-urlencoded'}); ck('gate.formPost', err(r, 'as JSON'), r)
        r = c.post('test_add.php', {'entry': 's1', 'row': full}, headers={'X-Penumbra-Csrf': None}); ck('gate.noHeader', r[0] == 403 and not (r[2] or {}).get('id'), r)
        r = c.post('test_add.php', {'entry': 's1', 'row': full}, user=''); ck('gate.unsigned', r[0] == 403 and r[1].get('x-penumbra-auth') == 'expired' and err(r, 'not saved'), r)
        r = c.raw('POST', '/plugins/forms/x_echo.php', '{"report":"people"'); ck('gate.badJson', err(r, 'did not arrive whole'), r)
        r = c.post('x_echo.php', {'entry': 's3', 'row': {'LAST_NAME': 'x'}, 'token': 'short'}); ck('gate.noToken', err(r, 'did not arrive whole'), r)
        r = c.post('x_echo.php', {'entry': 's3', 'row': {'LAST_NAME': 'x'}, 'action': 'update'}); ck('gate.badAction', err(r, 'did not arrive whole'), r)
        r = c.post('x_echo.php', {'entry': 's3', 'row': {'LAST_NAME': 'x' * 270000}}); ck('gate.tooLong', err(r, 'too long to save'), r)
        r1 = echo({'LAST_NAME': 'x'}, report='nosuch'); r2 = echo({'LAST_NAME': 'x'}, 's2', report='private', user='stranger')
        ck('gate.unknownReport', err(r1, 'cannot open this report'), r1); ck('gate.noAccess', err(r2, 'cannot open this report'), r2)
        ck('gate.sameWords', r1[2] is not None and r2[2] is not None and r1[2].get('message') == r2[2].get('message'), (r1[2], r2[2]))
        r = echo({'LAST_NAME': 'x'}, 's1', report='sealed'); ck('gate.sealed', err(r, 'password-protected'), r)
        r = echo({'LAST_NAME': 'x'}, 's1', report='plain'); ck('gate.notListed', err(r, 'does not list this script'), r)
        r = echo({'LAST_NAME': 'x'}, 's1'); ck('gate.otherScript', err(r, 'does not list this script'), r)       # s1 is test_add.php's entry
        r = c.post('test_received.php', {'entry': 's2', 'row': {'ID': 101}}); ck('gate.linkAsAdd', err(r, 'does not list this script'), r)
        r = c.raw('GET', '/plugins/forms/_save_helper.php'); ck('gate.helperAlone', r[0] == 404 and r[3] == '', r)
        r = echo({'LAST_NAME': 'x'}); ck('gate.noStore', r[1].get('cache-control', '').startswith('no-store') and r[1].get('content-type', '').startswith('application/json'), r[1])
        r = c.post('X_ECHO.php', {'entry': 's3', 'row': {'LAST_NAME': 'x'}}); ck('gate.anyCase', (r[2] or {}).get('status') == 'success', r)   # IIS does not mind the case of a file name

        # ---- who may use an entry (report "private": owner1's, viewer1 may open it)
        who = lambda entry, user, **kw: (echo({'LAST_NAME': 'x'}, entry, report='private', user=user, **kw)[2] or {})
        ck('who.editViewer', 'not save with this script' in who('s1', 'viewer1').get('message', ''), who('s1', 'viewer1'))
        ck('who.editOwner', who('s1', 'owner1').get('status') == 'success'); ck('who.editAdmin', who('s1', 'admin1').get('status') == 'success')
        ck('who.editGrant', who('s1', 'grantee', headers={'X-Test-Grant': 'priv*'}).get('status') == 'success')
        ck('who.listOther', 'not save with this script' in who('s2', 'viewer1').get('message', ''))
        ck('who.unknownIsEdit', 'not save with this script' in who('s4', 'viewer1').get('message', ''))
        S.rows(d, "UPDATE PENUMBRA_REPORTS SET AUTHORIZED = 'viewer1,friend1' WHERE SHORT_ID = 'private'")
        ck('who.listNamed', who('s2', 'friend1').get('status') == 'success', who('s2', 'friend1'))
        r = echo({'ID': 1}, report='private', action='link'); ck('who.linkEdit', err(r, 'not save with this script'), r)

        # ---- the row a script gets
        g = lambda r: ((r[2] or {}).get('got') or {}).get('row') or {}
        r = echo({'last_name': ' Smith ', 'FIRST_NAME': 'J', 'SALARY': '1', 'ID': '9'})
        ck('row.onlyListed', sorted(g(r)) == sorted(x['name'] for x in S.COLS), g(r)); ck('row.trimmed', g(r).get('LAST_NAME') == 'Smith', g(r))
        ck('row.missingIsEmpty', g(r).get('COMMENTS') == '' and g(r).get('START_DATE') == '' and g(r).get('ANIMAL_CONTACT') is False, g(r))
        got = (r[2] or {}).get('got') or {}
        ck('row.whoAndWhere', got.get('user') == 'viewer1' and got.get('editor') is False and (got.get('report') or {}).get('id') == 1 and got.get('action') == 'add' and len(got.get('token', '')) >= 16, got)
        ok = [g(echo({'LAST_NAME': 'x', 'ANIMAL_CONTACT': v})).get('ANIMAL_CONTACT') for v in (True, 'true', '1', 'Yes', 1, False, '', 'no', None, 'maybe')]
        ck('row.yesNo', ok == [True] * 5 + [False] * 5, ok)
        ck('row.goodDate', g(echo({'LAST_NAME': 'x', 'START_DATE': '2028-02-29'})).get('START_DATE') == '2028-02-29')
        bad = [echo({'LAST_NAME': 'x', 'START_DATE': v})[2] or {} for v in ('2026-02-30', '12/23/2026', 'tomorrow', '2026-13-01')]
        ck('row.badDate', all(x.get('column') == 'START_DATE' and 'not a date' in x.get('message', '') for x in bad), bad)
        r = echo({'LAST_NAME': 'x', 'UNIT_ID': 'Physics'}); ck('row.badPick', err(r, 'not one of the choices') and r[2].get('column') == 'UNIT_ID', r)
        r = echo({'LAST_NAME': 'x', 'UNIT_ID': 'Old lab'}); ck('row.retiredPick', err(r, 'not one of the choices'), r)
        r = echo({'A': 'a', 'D': '2026-01-05', 'P': 'Chemistry', 'L': '000123', 'T': True}, 's9')
        ck('row.journalKinds', g(r) == {'A': 'a', 'D': '2026-01-05', 'P': 'Chemistry', 'L': '000123', 'T': True}, g(r)); ck('row.toggle', g(r).get('T') is True and g(echo({'A': 'a', 'T': 'yes'}, 's9')).get('T') is True, g(r))
        r = echo({'A': 'a', 'D': 'soon'}, 's9'); ck('row.badJournalDate', err(r, 'not a date') and r[2].get('column') == 'D', r)
        r = echo({'G': 'a'}, 's5', report='private', user='viewer1'); ck('row.goneField', err(r, 'no longer has'), r)
        r = echo({'LAST_NAME': 'x'}, 's6', report='private', user='viewer1'); ck('row.noColumns', err(r, 'No columns are ticked'), r)
        r = echo({'LAST_NAME': 'x', 'COMMENTS': 'y' * 4001}); ck('row.longValue', err(r, 'longer than 4,000') and r[2].get('column') == 'COMMENTS', r)
        r = echo({'LAST_NAME': 'x', 'COMMENTS': ['a']}); ck('row.arrayValue', err(r, 'not a value'), r)
        r = echo({'LAST_NAME': '  ', 'ANIMAL_CONTACT': False}); ck('row.empty', err(r, 'row is empty'), r)
        r = echo({'LAST_NAME': "O'Brien <b>\u00e9\u4e2d", 'COMMENTS': '=1+1'}); ck('row.asTyped', g(r).get('LAST_NAME') == "O'Brien <b>\u00e9\u4e2d" and g(r).get('COMMENTS') == '=1+1', g(r))

        for v in ('@@HTML<b>x</b>', ' @@json[1]', 'Smith @@Html x'):
            r = echo({'LAST_NAME': 'x', 'COMMENTS': v})
            if not (err(r, '@@HTML or @@JSON') and r[2].get('column') == 'COMMENTS'): break
        ck('row.noMarkup', v.endswith('x') and err(r, '@@HTML or @@JSON'), r)

        # ---- a script that says which columns it takes (x_takes.php: NAME text, BORN date, OK yesno, NOTE text)
        t = lambda row, entry='s1', script='x_takes.php': c.post(script, {'report': 'takes', 'entry': entry, 'row': row})
        r = t({'Name': 'Biology', 'BORN': '1990-01-02', 'OK': 'yes'}); ck('takes.kind', g(r).get('BORN') == '1990-01-02' and g(r).get('OK') is True and err(t({'Name': 'Biology', 'BORN': 'soon'}), 'BORN is not a date'), r)
        r = t({'name': 'Chemistry', 'NOTE': 'typed for a column nobody ticked'}); ck('takes.all', g(r) == {'NAME': 'Chemistry', 'BORN': '', 'OK': False, 'NOTE': ''}, g(r))
        ck('takes.columns', ((r[2] or {}).get('got') or {}).get('columns') == ['NAME', 'BORN', 'OK'], r[2])
        r = t({'NAME': 'x', 'SALARY': '9'}, 's2'); ck('takes.unknown', err(r, 'does not take a column called SALARY') and r[2].get('column') == 'SALARY', r)
        ck('takes.boxAsText', g(t({'NOTE': True}, 's3')).get('NOTE') == 'yes' and err(t({'NOTE': False}, 's3'), 'row is empty'))
        got = php_eval(d, "echo json_encode(array(penumbraSaveScriptColumns('x_takes.php'), penumbraSaveScriptColumns('x_echo.php'), penumbraSaveScriptColumns('_save_helper.php'), penumbraSaveScriptColumns('../x_takes.php'), penumbraSaveScriptColumns('nothere.php')));")
        ck('takes.read', got == [[{'name': 'NAME', 'as': 'text', 'note': ''}, {'name': 'BORN', 'as': 'date', 'note': 'the day'}, {'name': 'OK', 'as': 'yesno', 'note': ''}, {'name': 'NOTE', 'as': 'text', 'note': ''}], [], [], [], []], got)

        # ---- a script's own login (penumbra_forms_config.php), and a database that fails
        way = lambda n: t({'WHICH': n}, 's4', 'x_connect.php')
        r = way('lite'); ck('conn.noFile', err(r, 'has no login for its database'), r)
        S.logins(d, {'lite': ('sqlite:' + os.path.join(d, 'other.sqlite').replace('\\', '/'), '', ''), 'down': ('mysql:host=127.0.0.1;port=1;dbname=x', 'SECRET_USER', 'SECRET_PW'), 'odd': ('nodriver:x', 'u', 'p')})
        r = way('lite'); ck('conn.opens', (r[2] or {}).get('id') in (42, '42'), r); r = way('occ'); ck('conn.noLogin', err(r, 'has no login for its database'), r)
        rs = [way('down'), way('odd')]; ck('conn.down', all((r[2] or {}).get('message') == 'The database for this could not be reached. The row was not saved. Try again in a moment.' and 'SECRET' not in r[3] for r in rs), rs)
        open(os.path.join(d, 'penumbra_forms_config.php'), 'w').write("<?php throw new Exception('the key is gone');"); r = way('lite'); ck('conn.badFile', err(r, 'has no login for its database') and 'key is' not in r[3], r[2])
        fail = lambda code: t({'CODE': code}, 's5', 'x_failed.php')
        rs = [fail(x) for x in ('2006', '2013', '3113', '3135', '08S01', '08P01')]; ck('fail.lost', all(err(r, 'not known whether this was saved') and r[2].get('unknown') is True for r in rs), rs)
        rs = [fail(x) for x in ('1', '1062', '1406', '23000')]; ck('fail.refused', all(err(r, 'Nothing was saved') and 'unknown' not in r[2] and 'SECRET' not in r[3] for r in rs), rs)

        # ---- the suite's two scripts, on their table
        n0 = S.rows(d, 'SELECT COUNT(*) FROM PENUMBRA_FORM_TEST')[0][0]
        r = c.post('test_add.php', {'entry': 's1', 'row': full}); nid = (r[2] or {}).get('id')
        row = S.rows(d, 'SELECT LAST_NAME, FIRST_NAME, UNIT_ID, START_DATE, ANIMAL_CONTACT, COMMENTS, CREATED_BY FROM PENUMBRA_FORM_TEST WHERE ID = ?', (nid,)) if nid else []
        ck('add.saved', (r[2] or {}).get('status') == 'success' and row == [('Smith', 'Jane', 'Biology', '2026-12-23', 'Y', 'New hire', 'viewer1')], (r[2], row))
        r = c.post('test_add.php', {'entry': 's1', 'row': dict(full, LAST_NAME='')}); ck('add.needsLast', err(r, 'Last name is needed') and r[2].get('column') == 'LAST_NAME', r)
        r = c.post('test_add.php', {'entry': 's1', 'row': dict(full, UNIT_ID='', LAST_NAME='L' * 61)}); ck('add.tooLong', err(r, 'longer than 60') and r[2].get('column') == 'LAST_NAME', r)
        ck('add.oneRow', S.rows(d, 'SELECT COUNT(*) FROM PENUMBRA_FORM_TEST')[0][0] == n0 + 1)
        open(os.path.join(d, 'lookup.broken'), 'w').close(); r = c.post('test_add.php', {'entry': 's1', 'row': dict(full, LAST_NAME='NoNumber')}); os.remove(os.path.join(d, 'lookup.broken'))
        ck('add.savedAnyway', (r[2] or {}).get('status') == 'success' and 'id' not in r[2] and S.rows(d, "SELECT COUNT(*) FROM PENUMBRA_FORM_TEST WHERE LAST_NAME = 'NoNumber'")[0][0] == 1, r)
        r = c.post('test_received.php', {'action': 'link', 'row': {'ID': 102, 'LAST_NAME': 'Baker'}}); row = S.rows(d, 'SELECT RECEIVED_ON, RECEIVED_BY FROM PENUMBRA_FORM_TEST WHERE ID = 102')
        ck('rec.saved', (r[2] or {}).get('status') == 'success' and r[2]['message'].startswith('Received ') and row == [(time.strftime('%Y-%m-%d'), 'viewer1')], (r[2], row))
        r = c.post('test_received.php', {'action': 'link', 'row': {'ID': 102}}, user='admin1'); row2 = S.rows(d, 'SELECT RECEIVED_BY FROM PENUMBRA_FORM_TEST WHERE ID = 102')
        ck('rec.twice', err(r, 'already marked') and row2 == [('viewer1',)], (r[2], row2))
        r = c.post('test_received.php', {'action': 'link', 'row': {'ID': '101 OR 1=1'}}); ck('rec.badId', err(r, 'not known') and S.rows(d, 'SELECT COUNT(*) FROM PENUMBRA_FORM_TEST WHERE RECEIVED_ON IS NOT NULL')[0][0] == 1, r)

        # ---- one row, one save
        t = token(); r1 = c.post('test_add.php', {'entry': 's1', 'row': dict(full, LAST_NAME='Once'), 'token': t}); r2 = c.post('test_add.php', {'entry': 's1', 'row': dict(full, LAST_NAME='Once'), 'token': t})
        n = S.rows(d, "SELECT COUNT(*) FROM PENUMBRA_FORM_TEST WHERE LAST_NAME = 'Once'")[0][0]
        ck('once.sameToken', n == 1 and (r2[2] or {}).get('status') == 'success' and r2[2].get('repeat') is True and r2[2].get('id') == (r1[2] or {}).get('id'), (n, r1[2], r2[2]))
        t = token(); r1 = c.post('test_add.php', {'entry': 's1', 'row': dict(full, FIRST_NAME='', LAST_NAME='Fixed'), 'token': t}); r2 = c.post('test_add.php', {'entry': 's1', 'row': dict(full, LAST_NAME='Fixed'), 'token': t})
        ck('once.errorThenFixed', err(r1, 'First name') and (r2[2] or {}).get('status') == 'success' and 'repeat' not in r2[2], (r1[2], r2[2]))
        t = token(); out = {}
        def go(k, port): out[k] = c.post('x_slow.php', {'entry': 's8', 'row': {'LAST_NAME': 'Slow'}, 'token': t}, port=port)
        th = threading.Thread(target=go, args=('a', a.port)); th.start(); time.sleep(0.35); go('b', b.port); th.join()
        n = S.rows(d, "SELECT COUNT(*) FROM PENUMBRA_FORM_TEST WHERE LAST_NAME = 'Slow'")[0][0]
        ck('once.atOnce', n == 1 and (out['a'][2] or {}).get('status') == 'success' and err(out['b'], 'still being saved'), (n, out['a'][2], out['b'][2]))
        t = token(); r1 = c.post('x_throw.php', {'entry': 's4', 'row': {'LAST_NAME': 'x'}, 'token': t}); r2 = c.post('x_throw.php', {'entry': 's4', 'row': {'LAST_NAME': 'x'}, 'token': t})
        ck('once.crashThenAgain', (r1[2] or {}).get('unknown') is True and (r2[2] or {}).get('unknown') is True, (r1[2], r2[2]))

        # ---- a script that does not answer is answered for
        for name, scr, en in (('throw', 'x_throw.php', 's4'), ('fatal', 'x_fatal.php', 's5'), ('exit', 'x_exit.php', 's6')):
            r = c.post(scr, {'entry': en, 'row': {'LAST_NAME': 'x'}})
            ck('ans.' + name, r[0] == 200 and err(r, 'not known whether this was saved') and r[2].get('unknown') is True and 'SECRET' not in r[3] and 'no_such' not in r[3], r)
        r = c.post('x_stray.php', {'entry': 's7', 'row': {'LAST_NAME': 'x'}}); log = open(os.path.join(d, 'php.log'), encoding='utf-8', errors='replace').read() if os.path.exists(os.path.join(d, 'php.log')) else ''
        ck('ans.stray', r[2] == {'status': 'success', 'message': 'fine'} and 'debug: oops' in log, (r[3], log[-200:]))
        ck('ans.crashLogged', 'SECRET_TABLE' in log, log[-300:])
        S.rows(d, "UPDATE PENUMBRA_REPORTS SET SHORT_ID = 'people' WHERE ID = 1")

        # ---- the audit row: who, which report, script and record; never what was typed
        aud = S.rows(d, "SELECT REPORT_ID, ACTION, AFTER_JSON, WHO FROM AUDIT WHERE AFTER_JSON LIKE '%test_add.php%' ORDER BY ID LIMIT 1")
        j = json.loads(aud[0][2]) if aud else {}
        ck('audit.row', bool(aud) and aud[0][0] == 1 and aud[0][1] == 'FORM_SAVE' and aud[0][3] == 'viewer1' and j.get('id') == nid and j.get('label') == 'New person' and j.get('action') == 'add', aud)
        allaud = ' '.join(x[0] for x in S.rows(d, 'SELECT AFTER_JSON FROM AUDIT'))
        ck('audit.noValues', bool(aud) and 'Smith' not in allaud and 'New hire' not in allaud and '2026-12-23' not in allaud, allaud[:200])
        ck('audit.onlySaves', S.rows(d, "SELECT COUNT(*) FROM AUDIT WHERE AFTER_JSON LIKE '%x_throw%'")[0][0] == 0)
        open(os.path.join(d, 'audit.broken'), 'w').close()
        r = c.post('test_add.php', {'entry': 's1', 'row': dict(full, LAST_NAME='NoAudit')}); os.remove(os.path.join(d, 'audit.broken'))
        ck('audit.brokenStillSaved', (r[2] or {}).get('status') == 'success' and S.rows(d, "SELECT COUNT(*) FROM PENUMBRA_FORM_TEST WHERE LAST_NAME = 'NoAudit'")[0][0] == 1, r)

        # ---- the list's rules (penumbra_save_scripts.php)
        cases = json.load(open(os.path.join(HERE, 'list_cases.json'), encoding='utf-8'))
        got = php_eval(d, "$c = json_decode(file_get_contents(%s), true); $o = array(); foreach ($c as $x) $o[] = penumbraSaveScriptsRead(array('viewOptions' => array('saveScripts' => $x['in']))); echo json_encode($o);" % json.dumps(os.path.join(HERE, 'list_cases.json').replace('\\', '/')))
        wrong = [x['name'] for x, y in zip(cases, got if isinstance(got, list) else [None] * len(cases)) if y != x['out']]
        ck('list.read', isinstance(got, list) and not wrong, (wrong, got if not isinstance(got, list) else ''))
        got = php_eval(d, "$o = array(); foreach (array('a.php', 'occ_person-2.php', '_save_helper.php', '../a.php', 'a/b.php', 'a.php.txt', 'a.txt', '.php', 'a b.php', \"a.php\\n\", 'http://x/a.php', 'C:a.php', '') as $n) $o[] = penumbraSaveScriptName($n) !== ''; echo json_encode($o);")
        ck('list.names', got == [True, True] + [False] * 7 + [True] + [False] * 3, got)   # a trailing line break is trimmed off, the rest refused
        os.makedirs(os.path.join(d, 'plugins', 'forms', 'sub.php'), exist_ok=True); open(os.path.join(d, 'plugins', 'forms', 'notes.txt'), 'w').close(); open(os.path.join(d, 'plugins', 'forms', 'bad name.php'), 'w').close()
        got = php_eval(d, 'echo json_encode(penumbraSaveScriptFiles());')
        ck('list.files', got == sorted(list(S.EXTRA) + ['test_add.php', 'test_received.php', 'occ_acf_received.php', 'occ_add_person.php']), got)
        ck('list.noFolder', php_eval(d, "echo json_encode(penumbraSaveScriptFiles(__DIR__ . '/nothere'));") == [])
        e = S.entry(1, 'a.php'); st = lambda l=None, **kw: json.dumps(dict({'query': 'x', 'viewOptions': ({} if l is None else {'saveScripts': l})}, **kw))
        pairs = [('', st(), False), ('', st([]), False), (st(), st([e]), True), ('', st([e]), True), (st([e]), st([e]), False), (st([e]), st([e], theme='x'), False), (st([e]), st([dict(e, who='edit')]), True), (st([e]), st(), True),
                 (json.dumps({'encrypted': True, 'content': 'zz', 'viewOptions': {'saveScripts': [e]}}), st([e]), True), (st(), json.dumps({'encrypted': True, 'content': 'zz'}), False), (st([]), st(), False)]
        got = php_eval(d, "$o = array(); foreach (json_decode(%s, true) as $p) $o[] = penumbraSaveScriptsChanged($p[0], $p[1]); echo json_encode($o);" % ("'" + json.dumps([[p[0], p[1]] for p in pairs]).replace('\\', '\\\\').replace("'", "\\'") + "'"))
        ck('list.changed', got == [p[2] for p in pairs], got)
    finally:
        a.stop(); b.stop()
        shutil.rmtree(d, ignore_errors=True)
    return res

def mutated(name):
    f, old, new, want = MUTANTS[name]
    d = tempfile.mkdtemp(prefix='pnb_rowsave_m_')
    try:
        for rel in (HELP, LIST):
            os.makedirs(os.path.dirname(os.path.join(d, rel)), exist_ok=True)
            p = os.path.join(SRC, rel); shutil.copyfile(p if os.path.exists(p) else os.path.join(APP, rel), os.path.join(d, rel))
        for x in os.listdir(os.path.join(SRC, 'plugins', 'forms')):
            if not os.path.exists(os.path.join(d, 'plugins', 'forms', x)): shutil.copyfile(os.path.join(SRC, 'plugins', 'forms', x), os.path.join(d, 'plugins', 'forms', x))
        t = open(os.path.join(d, f), encoding='utf-8', newline='').read()
        if '\r\n' in t: old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
        if t.count(old) != 1: return name, 'ANCHOR x%d' % t.count(old), []
        open(os.path.join(d, f), 'w', encoding='utf-8', newline='').write(t.replace(old, new))
        res = suite(d)
        red = sorted(k for k, v in res.items() if not v[0])
        miss = [w for w in want if w not in red]
        return name, ('BITES' if not miss else 'MISSED ' + ','.join(miss)), red
    finally: shutil.rmtree(d, ignore_errors=True)

t0 = time.time()
if ALL or ONE:
    names = ONE.split(',') if ONE else list(MUTANTS)
    bad = 0
    with ThreadPoolExecutor(12) as ex:
        for name, verdict, red in ex.map(mutated, names):
            if verdict != 'BITES': bad += 1
            print('%-12s %-10s red: %s' % (name, verdict, ', '.join(red)))
    print('mutants %d, not caught %d (%.0f s)' % (len(names), bad, time.time() - t0)); sys.exit(1 if bad else 0)
if CONTROL:
    name, verdict, red = mutated('noaccess'); print('control:', verdict, red); sys.exit(0 if red else 1)
res = suite(SRC)
for k, (ok, detail) in res.items():
    if not ok: print('RED  %-22s %s' % (k, detail))
print('%d checks, %d red (%.0f s)' % (len(res), sum(1 for v in res.values() if not v[0]), time.time() - t0))
sys.exit(1 if any(not v[0] for v in res.values()) else 0)
