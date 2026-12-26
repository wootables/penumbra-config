# =============================================================================
# ROWSAVE, the server half (2026-12-23): plugins/forms/_save_helper.php and penumbra_save_scripts.php, through two test scripts
# of the suite's own (forms/). The scripts that write to OCC have occ.py.
#
# Everything runs over HTTP against php -S on a stage of its own (stage.py): the real files, SQLite for the databases.
#   py -3 -I srv.py [--src BUILD_DIR] [--app APP_DIR] [--php PHP_DIR] [--mutants | --mutant NAME] [--control]
# --control: the helper with its checks taken out must turn the suite red.
# =============================================================================
import json, os, re, shutil, sys, tempfile, threading, time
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
    'nosealed': (HELP, "if (penumbraStateIsEncrypted($state)) ", "if (false) ", ['gate.sealed']),
    'unread': (HELP, "'This report could not be read, so the row was not saved. Try again in a moment.'", "'This report is password-protected, so it cannot use save scripts. The row was not saved.'", ['gate.unreadable']),
    'nojson': (HELP, "if ($type !== 'application/json') ", "if (false) ", ['gate.formPost']),
    'nocsrf': (HELP, "    penumbraCsrfGuard();\n", "", ['gate.noHeader']),
    'nosign': (HELP, "    if (empty($currentUserKey)) {", "    if (false) {", ['gate.unsigned']),
    'nopost': (HELP, "$_SERVER['REQUEST_METHOD'] !== 'POST') {", "false) {", ['gate.get']),
    'nomax': (HELP, "if (strlen((string)$raw) > PENUMBRA_SAVE_BODY_MAX) ", "if (false) ", ['gate.tooLong']),
    'notoken': (HELP, "\n            || !preg_match('/^[A-Za-z0-9_\\-]{16,64}$/D', $token)) {", ") {", ['gate.noToken']),
    'allcols': (HELP, "        foreach ($entry['columns'] as $c) {\n            $u =", "        foreach ($sent as $k => $v) $row[$k] = $v;\n        foreach ($entry['columns'] as $c) {\n            $u =", ['row.onlyListed']),
    'dropquiet': (HELP, "            if ($v !== null && $v !== '' && $v !== false && !in_array($k, $asked, true)) ", "            if (false) ", ['row.notAsked']),
    'oncesure': (HELP, "array('status' => 'error', 'unknown' => true, 'message' => 'This row is still being saved.", "array('status' => 'error', 'message' => 'This row is still being saved.", ['once.atOnceOpen']),
    'nodate': (HELP, "if ($as === 'date' && !penumbraSaveIsDay($v)) ", "if (false) ", ['row.badDate', 'row.badJournalDate']),
    'anyyear': (HELP, "if ($as === 'date' && ($v < '1900-01-01' || $v > '2100-12-31')) ", "if (false) ", ['row.oddYear']),
    'noday': (HELP, " && checkdate((int)$m[2], (int)$m[3], (int)$m[1])", "", ['row.badDate']),
    'nopick': (HELP, "if ($options !== null && !in_array($v, $options, true)) ", "if (false) ", ['row.badPick', 'row.retiredPick']),
    'retired': (HELP, " && empty($o['retired'])", "", ['row.retiredPick']),
    'yesraw': (HELP, "    if ($as === 'yesno') {", "    if (false) {", ['row.yesNo', 'row.toggle']),
    'maybeno': (HELP, "if (!preg_match('/^(?:n|no|false|0|off)?$/iuD', $v)) ", "if (false) ", ['row.notYesNo']),
    'falseword': (HELP, "if (is_bool($v)) $v = $v ? 'yes' : '';", "if (is_bool($v)) $v = $v ? 'true' : 'false';", ['row.boxInText']),
    'nolong': (HELP, " > PENUMBRA_SAVE_VALUE_MAX) penumbraSaveError(", " > 99999999) penumbraSaveError(", ['row.longValue']),
    'noempty': (HELP, "        if (!$any) penumbraSaveError('This row is empty.');\n", "", ['row.empty']),
    'noclaim': (HELP, "    $before = penumbraSaveClaim($token, !empty($in['again']));", "    $before = null;", ['once.sameToken', 'once.noCookie', 'once.atOnce', 'once.half']),
    'nowait': (HELP, "elseif ($had !== null) $out = $had['t'] > $now - PENUMBRA_SAVE_RUNS ? false", "elseif ($had !== null) $out = $had['t'] > $now - PENUMBRA_SAVE_RUNS ? null", ['once.atOnce', 'once.running']),
    'shortrun': (HELP, "define('PENUMBRA_SAVE_RUNS', 180)", "define('PENUMBRA_SAVE_RUNS', 120)", ['once.running']),
    'staleruns': (HELP, "? false\n            : array('status'", "? false : null;\n        elseif (false) $out = array('status'", ['once.neverEnded']),
    'keepfail': (HELP, "        if ($answer !== null) $all[$token] = array('t' => $now, 'a' => $answer);", "        $all[$token] = array('t' => $now, 'a' => $answer);", ['once.errorThenFixed']),
    'oneach': (HELP, "'u_' . (preg_match(", "'u_' . uniqid() . (preg_match(", ['once.sameToken', 'once.noCookie']),
    'crashforgets': (HELP, "    penumbraSaveClaimEnd($a);\n    penumbraSaveAnswer($a);\n}\n", "    penumbraSaveClaimEnd(null);\n    penumbraSaveAnswer($a);\n}\n", ['once.half', 'once.lostDb']),
    'overagain': (HELP, " && !empty($out['over']) && $again) { $before = $out; $out = null; }", " && !empty($out['over'])) { $before = $out; $out = null; }", ['once.half', 'once.lostDb']),
    'savedagain': (HELP, "if (is_array($out) && !empty($out['over']) && $again) {", "if (is_array($out) && $again) {", ['once.savedStays']),
    'neveragain': (HELP, "if (is_array($out) && !empty($out['over']) && $again) { $before = $out; $out = null; }", "", ['once.onPurpose', 'once.tokenColumn']),
    'firstforgotten': (HELP, "&& $again) { $before = $out; $out = null; }", "&& $again) { $out = null; }", ['once.reportChanged', 'once.staysUnclear']),
    'firstlost': (HELP, "    if ($answer === null && !$GLOBALS['pnbSave']['ready']) $answer = $GLOBALS['pnbSave']['before'];\n", '', ['once.staysUnclear']),
    'alwayschecked': (HELP, "    $GLOBALS['pnbSave']['checked'] = $kept;\n", "    $GLOBALS['pnbSave']['checked'] = true;\n", ['once.noFolder']),
    'mustkeep': (HELP, "    return $out;   // an answer that was read holds", "    return $kept ? $out : false;   // an answer that was read holds", ['once.noFolder', 'once.diskFull']),
    'onlywritten': (HELP, "    return $out;   // an answer that was read holds", "    return $kept ? $out : null;   // an answer that was read holds", ['once.diskFull']),
    'emptied': (HELP, "if (!$put($json)) { $put($was); throw", "if (!$put($json)) { throw", ['once.diskFull']),
    'whomswapped': (HELP, "return $GLOBALS['pnbSave']['editor'] ? 'Tell an administrator.' : ", "return !$GLOBALS['pnbSave']['editor'] ? 'Tell an administrator.' : ", ['gate.words']),
    'adminelse': (HELP, "($isAdmin ? 'If you just added it", "(false ? 'If you just added it", ['gate.words']),
    'nolock': (HELP, "if ($fp && flock($fp, LOCK_EX | LOCK_NB)) break;", "if ($fp) break;", ['once.waitsForFile']),
    'keepall': (HELP, "if (count($all) > 1000) ", "if (false) ", ['once.tidy']),
    'keepold': (HELP, " && $v['t'] > $now - 43200; }", "; }", ['once.tidyOld']),
    'keepvals': (HELP, "    if ($answer !== null) $answer = array_intersect_key(", "    if (false) $answer = array_intersect_key(", ['once.fileHolds']),
    'forgetlook': (HELP, "'over' => 1, 'look' => 1));", "'over' => 1));", ['once.look']),
    'noshut': (HELP, "    register_shutdown_function('penumbraSaveShutdown');\n", "", ['ans.throw', 'ans.fatal', 'ans.exit']),
    'leak': (HELP, "function penumbraSaveCrashed($e) {\n", "function penumbraSaveCrashed($e) {\n    penumbraSaveError($e->getMessage());\n", ['ans.throw']),
    'stray': (HELP, "    while (ob_get_level() > $GLOBALS['pnbSave']['level']) { $stray = ob_get_contents() . $stray; ob_end_clean(); }\n", "    while (ob_get_level() > $GLOBALS['pnbSave']['level']) ob_end_flush();\n", ['ans.stray']),
    'auditvals': (HELP, "'action' => $s['action'], 'id' => $id)", "'action' => $s['action'], 'row' => file_get_contents('php://input'), 'id' => $id)", ['audit.noValues']),
    'auditmute': (HELP, "JSON_INVALID_UTF8_SUBSTITUTE),\n            $s['entry']['label'] . ': saved'", "JSON_INVALID_UTF8_SUBSTITUTE),\n            null && $s['entry']['label'] . ': saved'", ['audit.message']),
    'noaudit': (HELP, "        logPenumbraAudit((int)$s['report']['id'], 'FORM_SAVE'", "        if (false) logPenumbraAudit((int)$s['report']['id'], 'FORM_SAVE'", ['audit.row']),
    'auditkills': (HELP, "    } catch (Throwable $e) {\n        error_log('PENUMBRA SAVE audit", "    } catch (TypeError $e) {\n        error_log('PENUMBRA SAVE audit", ['audit.brokenStillSaved']),
    'markup': (HELP, "    if (preg_match('/@@(?:HTML|JSON)/i', $v)) ", "    if (false) ", ['row.noMarkup']),
    'anycol': (HELP, "                if (!isset($takes[$u])) penumbraSaveError(", "                if (false) penumbraSaveError(", ['takes.unknown']),
    'anykind': (HELP, "                if ($takes[$u] !== 'text') $c['as'] = $takes[$u];\n", "", ['takes.kind']),
    'nofill': (HELP, "$takes[$c['name']] = $c['as']; $row[$c['name']] = $c['as'] === 'yesno' ? false : ''; }", "$takes[$c['name']] = $c['as']; }", ['takes.all']),
    'firstonly': (LIST, "@column\\b([^\\r\\n]*)~m', $c, $m)) continue;", "@column\\b([^\\r\\n]*)~m', $c, $m)) break;", ['takes.styles']),
    'whole': (LIST, "            break;\n        }\n        return array_values($out);", "        }\n        return array_values($out);", ['takes.styles']),
    'smallonly': (LIST, "[ \\t]*(.*)$/is', $line, $x)", "[ \\t]*(.*)$/s', $line, $x)", ['takes.styles']),
    'unreadquiet': (LIST, "if (count($unread) < 10) $unread[] =", "if (false) $unread[] =", ['takes.unread']),
    'tellpeople': (LIST, "            $e->people = array_values(array_filter(", "            $nothing = array_values(array_filter(", ['reader.people']),
    'tellnobody': (LIST, "return is_string($p) && $u !== '' && strtolower(trim($p)) === $u; }));", "return false; }));", ['reader.self']),
    'tellsealed': (LIST, "        unset($st->save_scripts);\n        $l = ", "        $l = ", ['reader.sealed']),
    'sealloses': (LIST, "            if ($list) $st->save_scripts = $list; else unset($st->save_scripts);", "            unset($st->save_scripts);", ['keep.sealOn']),
    'sealtrusts': (LIST, "isset($st['save_scripts']) ? $st['save_scripts'] : null;\n        else $l =", "null;\n        else $l =", ['keep.sealOff', 'list.changed']),
    'samename': (LIST, " && !isset($out[$name])) $out[$name]", ") $out[$name]", ['takes.read']),
    'ownlogin': (HELP, "    if (!isset($c['dsn'], $c['user'], $c['pass'])) {", "    if (!isset($c['dsn'], $c['user'], $c['pass'])) { return getConnectionForTable('DUAL');", ['conn.noLogin', 'conn.noFile']),
    'tellwhy': (HELP, "        penumbraSaveError('The database for this could not be reached. The row was not saved. Try again in a moment.');", "        penumbraSaveError('The database could not be reached: ' . $e->getMessage());", ['conn.down']),
    'lostno': (HELP, "    if (in_array($code, $lost, true) || strncmp((string)$e->getCode(), '08', 2) === 0) {", "    if (false) {", ['fail.lost']),
    'losthalf': (HELP, " || strncmp((string)$e->getCode(), '08', 2) === 0) {", ") {", ['fail.lost']),
    'failsays': (HELP, "    penumbraSaveError('The database refused this row. Nothing was saved.');", "    penumbraSaveError($e->getMessage());", ['fail.refused']),
    'dirs': (LIST, "/^[A-Za-z0-9][A-Za-z0-9_\\-]{0,60}\\.php$/D", "/\\.php$/D", ['list.names', 'list.read', 'list.files']),
    'whowide': (LIST, "$e['who'] : 'edit';", "$e['who'] : 'view';", ['who.unknownIsEdit', 'list.read']),
    'nochange': (LIST, "        return json_encode(penumbraSaveScriptsStored($beforeJson)) !== json_encode(penumbraSaveScriptsStored($afterJson));", "        return false;", ['list.changed', 'keep.sealOn']),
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
    # the stage's helper can play a full disk (a file disk.full): the first write of a change gets as far as the file is long already,
    # and what is new of it is cut off. Putting back what was there needs no more room than it had
    h = os.path.join(d, 'plugins', 'forms', '_save_helper.php'); x = open(h, encoding='utf-8', newline='').read(); put = '$put = function ($text) use ($fp) { '
    if x.count(put) != 1: raise SystemExit('the helper writes its file another way now: ' + put)
    open(h, 'w', encoding='utf-8', newline='').write(x.replace(put, put + "static $n = 0; if (is_file(__DIR__ . '/../../disk.full') && !$n++) { $z = fstat($fp)['size']; rewind($fp); fwrite($fp, substr($text, 0, $z)); return false; } "))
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
        r = echo({'LAST_NAME': 'x'}, 's1', report='broken'); ck('gate.unreadable', err(r, 'could not be read') and 'password' not in r[3], r)
        r = echo({'LAST_NAME': 'x'}, 's1', report='plain'); ck('gate.notListed', err(r, 'not set up on the saved report'), r)
        r = echo({'LAST_NAME': 'x'}, 's1'); ck('gate.otherScript', err(r, 'not set up on the saved report'), r)       # s1 is test_add.php's entry
        r = c.post('test_received.php', {'entry': 's2', 'row': {'ID': 101}}); ck('gate.linkAsAdd', err(r, 'not set up on the saved report'), r)
        w = [(echo({'LAST_NAME': 'x'}, 's99', report='private', user=u)[2] or {}).get('message', '') for u in ('viewer1', 'owner1', 'admin1')]   # whom to turn to: each what they can do
        ck('gate.words', w == ['Not saved: this is not set up on the saved report. ' + x for x in ('Tell the report\u2019s owner.', 'Tell an administrator.', 'If you just added it in View Options, save the report first.')], w)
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
        r = echo({'last_name': ' Smith ', 'FIRST_NAME': 'J', 'SALARY': '', 'ID': None, 'OK': False})
        ck('row.onlyListed', sorted(g(r)) == sorted(x['name'] for x in S.COLS), g(r)); ck('row.trimmed', g(r).get('LAST_NAME') == 'Smith', g(r))
        x = echo({'LAST_NAME': 'Smith', 'SALARY': '1'}); ck('row.notAsked', err(x, 'SALARY') and x[2].get('column') == 'SALARY', x)   # the page is older than the saved report: never dropped without a word
        ck('row.missingIsEmpty', g(r).get('COMMENTS') == '' and g(r).get('START_DATE') == '' and g(r).get('ANIMAL_CONTACT') is False, g(r))
        got = (r[2] or {}).get('got') or {}
        ck('row.whoAndWhere', got.get('user') == 'viewer1' and got.get('editor') is False and (got.get('report') or {}).get('id') == 1 and got.get('action') == 'add' and len(got.get('token', '')) >= 16, got)
        ok = [g(echo({'LAST_NAME': 'x', 'ANIMAL_CONTACT': v})).get('ANIMAL_CONTACT') for v in (True, 'true', '1', 'Yes', 1, 'X', ' on ', '\u2713', False, '', 'no', None, 'N', 'off', '0', 0)]
        ck('row.yesNo', ok == [True] * 8 + [False] * 8, ok)
        x = [echo({'LAST_NAME': 'x', 'ANIMAL_CONTACT': v}) for v in ('maybe', 'received', '2026-01-02')]
        ck('row.notYesNo', all(err(r, 'takes yes or no') and r[2].get('column') == 'ANIMAL_CONTACT' for r in x), x)   # never quietly a no
        ck('row.boxInText', [g(echo({'LAST_NAME': 'x', 'COMMENTS': v})).get('COMMENTS') for v in (True, False)] == ['yes', ''])   # the page is older: the column was a tick box
        ck('row.goodDate', g(echo({'LAST_NAME': 'x', 'START_DATE': '2028-02-29'})).get('START_DATE') == '2028-02-29')
        bad = [echo({'LAST_NAME': 'x', 'START_DATE': v})[2] or {} for v in ('2026-02-30', '12/23/2026', 'tomorrow', '2026-13-01')]
        ck('row.badDate', all(x.get('column') == 'START_DATE' and 'not a date' in x.get('message', '') for x in bad), bad)
        odd = [echo({'LAST_NAME': 'x', 'START_DATE': v})[2] or {} for v in ('0026-12-23', '0001-01-01', '1899-12-31', '2101-01-01')]
        ck('row.oddYear', all(x.get('column') == 'START_DATE' and 'year' in x.get('message', '') for x in odd), odd)
        ck('row.edgeYears', [g(echo({'LAST_NAME': 'x', 'START_DATE': v})).get('START_DATE') for v in ('1900-01-01', '2100-12-31')] == ['1900-01-01', '2100-12-31'])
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
        r = t({'name': 'Chemistry', 'NOTE': 'typed for a column nobody ticked'}); ck('takes.notTicked', err(r, 'does not ask for NOTE') and r[2].get('column') == 'NOTE', r)
        r = t({'name': 'Chemistry'}); ck('takes.all', g(r) == {'NAME': 'Chemistry', 'BORN': '', 'OK': False, 'NOTE': ''}, g(r))
        ck('takes.columns', ((r[2] or {}).get('got') or {}).get('columns') == ['NAME', 'BORN', 'OK'], r[2])
        r = t({'NAME': 'x', 'SALARY': '9'}, 's2'); ck('takes.unknown', err(r, 'does not take a column called SALARY') and r[2].get('column') == 'SALARY', r)
        ck('takes.boxAsText', g(t({'NOTE': True}, 's3')).get('NOTE') == 'yes' and err(t({'NOTE': False}, 's3'), 'row is empty'))
        got = php_eval(d, "echo json_encode(array(penumbraSaveScriptColumns('x_takes.php'), penumbraSaveScriptColumns('x_echo.php'), penumbraSaveScriptColumns('_save_helper.php'), penumbraSaveScriptColumns('../x_takes.php'), penumbraSaveScriptColumns('nothere.php')));")
        ck('takes.read', got == [[{'name': 'NAME', 'as': 'text', 'note': ''}, {'name': 'BORN', 'as': 'date', 'note': 'the day'}, {'name': 'OK', 'as': 'yesno', 'note': ''}, {'name': 'NOTE', 'as': 'text', 'note': ''}], [], [], [], []], got)

        with open(os.path.join(d, 'plugins', 'forms', 'styles.php'), 'w', encoding='utf-8') as f:
            f.write('<?php\n/* Copyright: do what you like. */\n/**\n * Saves one.\n *\n * @column born DATE  the day, "as on the card"\n *   @column Name Text\n\t@column OK yesno\n * @column WHEN birthday\n * @column\n * @column BORN text  twice\n * @columns are not one\n */\n/* @column LATER text */\n// @column NOTE text\n$x = 1;\n')
        got = php_eval(d, "$bad = 'x'; echo json_encode(array(penumbraSaveScriptColumns('styles.php', null, $bad), $bad, penumbraSaveScriptColumns('x_echo.php', null, $bad), $bad));"); os.remove(os.path.join(d, 'plugins', 'forms', 'styles.php'))
        ck('takes.styles', isinstance(got, list) and got[0] == [{'name': 'BORN', 'as': 'date', 'note': 'the day, "as on the card"'}, {'name': 'NAME', 'as': 'text', 'note': ''}, {'name': 'OK', 'as': 'yesno', 'note': ''}], got)
        ck('takes.unread', isinstance(got, list) and got[1:] == [['@column WHEN birthday', '@column'], [], []], got)

        # ---- a script's own login (penumbra_forms_config.php), and a database that fails
        way = lambda n: t({'WHICH': n}, 's4', 'x_connect.php')
        r = way('lite'); ck('conn.noFile', err(r, 'not set up on the server yet'), r)
        S.logins(d, {'lite': ('sqlite:' + os.path.join(d, 'other.sqlite').replace('\\', '/'), '', ''), 'down': ('mysql:host=127.0.0.1;port=1;dbname=x', 'SECRET_USER', 'SECRET_PW'), 'odd': ('nodriver:x', 'u', 'p')})
        r = way('lite'); ck('conn.opens', (r[2] or {}).get('id') in (42, '42'), r); r = way('occ'); ck('conn.noLogin', err(r, 'not set up on the server yet'), r)
        rs = [way('down'), way('odd')]; ck('conn.down', all((r[2] or {}).get('message') == 'The database for this could not be reached. The row was not saved. Try again in a moment.' and 'SECRET' not in r[3] for r in rs), rs)
        open(os.path.join(d, 'penumbra_forms_config.php'), 'w').write("<?php throw new Exception('the key is gone');"); r = way('lite'); ck('conn.badFile', err(r, 'not set up on the server yet') and 'key is' not in r[3], r[2])
        fail = lambda code: t({'CODE': code}, 's5', 'x_failed.php')
        rs = [fail(x) for x in ('2006', '2013', '3113', '3135', '08S01', '08P01')]; ck('fail.lost', all(err(r, 'not clear whether this was saved') and r[2].get('unknown') is True and r[2].get('over') is True for r in rs), rs)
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
        ck('once.atOnceOpen', (out['b'][2] or {}).get('unknown') is True, out['b'][2])   # not a definite no: a link's page keeps the token for the next try
        # The tokens are the person's, not the browser session's: its cookie comes with the first answer, and that may be the one that was lost
        count = lambda name: S.rows(d, 'SELECT COUNT(*) FROM PENUMBRA_FORM_TEST WHERE LAST_NAME = ?', (name,))[0][0]
        new = lambda name, tk, who='viewer1', **k: Client(a.port).post('test_add.php', dict({'entry': 's1', 'row': dict(full, LAST_NAME=name), 'token': tk}, **k), user=who)[2] or {}
        t = token(); r1 = new('Nocookie', t); r2 = new('Nocookie', t)
        ck('once.noCookie', count('Nocookie') == 1 and r2.get('repeat') is True and r2.get('id') == r1.get('id') and r1.get('status') == 'success', (r1, r2))
        r3 = new('Nocookie', t, again=True); ck('once.savedStays', count('Nocookie') == 1 and r3.get('repeat') is True, r3)   # what is known to be saved never runs again
        # nobody knows how it ended: the same answer to a second try, and the script again only for someone who read it
        half = lambda tk, **k: c.post('x_half.php', dict({'entry': 's10', 'row': {'LAST_NAME': 'x'}, 'token': tk}, **k))[2] or {}
        t = token(); r1 = half(t); r2 = half(t); n = count('Half')
        ck('once.half', n == 1 and all(r.get('unknown') is True and r.get('over') is True for r in (r1, r2)) and r2.get('repeat') is True, (n, r1, r2))
        r3 = half(t, again=True); ck('once.onPurpose', count('Half') == 2 and r3.get('over') is True and 'repeat' not in r3, (count('Half'), r3))
        t = token(); r1 = c.post('x_failed.php', {'report': 'takes', 'entry': 's5', 'row': {'CODE': '2006'}, 'token': t})[2] or {}; r2 = c.post('x_failed.php', {'report': 'takes', 'entry': 's5', 'row': {'CODE': '1'}, 'token': t})[2] or {}
        ck('once.lostDb', r1.get('over') is True and r2.get('over') is True and r2.get('repeat') is True, (r1, r2))
        tok = lambda tk, **k: c.post('x_token.php', dict({'report': 'takes', 'entry': 's6', 'row': {'LAST_NAME': 'x'}, 'token': tk}, **k))[2] or {}
        t = token(); r1 = tok(t); r2 = tok(t, again=True); ck('once.tokenColumn', r1.get('over') is True and r2.get('status') == 'success' and r2.get('repeat') is True and count('Tokened') == 1, (r1, r2, count('Tokened')))
        # looked for before anything is checked: a second try is told what became of the first, whatever the report is by now
        was = S.rows(d, "SELECT STATE_DATA, AUTHORIZED FROM PENUMBRA_REPORTS WHERE SHORT_ID = 'people'")[0]; bad = []; t = token(); r1 = new('Answerlost', t); t2 = token(); half(t2); noScripts = json.loads(was[0]); noScripts['viewOptions']['saveScripts'] = []
        for col, v in (('STATE_DATA', json.dumps(noScripts)), ('STATE_DATA', '{"encrypted":true,"content":"c2VhbA=="}'), ('STATE_DATA', 'not json'), ('AUTHORIZED', 'someone1')):
            S.rows(d, "UPDATE PENUMBRA_REPORTS SET %s = ? WHERE SHORT_ID = 'people'" % col, (v,)); r2 = new('Answerlost', t); r3 = half(t2, again=True); r4 = new('Never', token())
            if not (r2.get('status') == 'success' and r2.get('repeat') is True and r2.get('id') == r1.get('id')): bad.append(('saved', col, v[:40], r2))
            if not (r3.get('unknown') is True and r3.get('over') is True and r3.get('message', '').endswith('It is still not clear whether the first try was saved.')): bad.append(('unclear', col, v[:40], r3))
            if not (r4.get('status') == 'error' and r4.get('checked') is True and 'unknown' not in r4): bad.append(('no', col, v[:40], r4))
            S.rows(d, "UPDATE PENUMBRA_REPORTS SET STATE_DATA = ?, AUTHORIZED = ? WHERE SHORT_ID = 'people'", was)
        ck('once.reportChanged', not bad and count('Answerlost') == 1 and count('Never') == 0, bad[:2])
        n = count('Half'); r1 = half(t2); r2 = half(t2, again=True); ck('once.staysUnclear', r1.get('over') is True and r1.get('repeat') is True and 'still not clear' not in r1['message'] and count('Half') == n + 1, (r1, r2, n, count('Half')))
        r = c.post('test_add.php', {'entry': 's1', 'row': dict(full, LAST_NAME='')})[2]; r2 = c.post('test_add.php', {'entry': 's1', 'row': full}, user='')[2]; ck('once.checked', r.get('checked') is True and 'checked' not in r2, (r, r2))   # signed out, nobody looked
        # the file: whose, how long, what is in it
        f = os.path.join(d, 'logs', 'penumbra_saves', 'u_viewer1.json')
        os.makedirs(os.path.dirname(f), exist_ok=True)   # (a planted fault may not have made it)
        broken = []
        def held(change=None):
            if not os.path.exists(f): open(f, 'w').write('{}')
            with open(f, encoding='utf-8', errors='replace') as fh: raw = fh.read()
            try: j = json.loads(raw)
            except ValueError: j = None; broken.append(raw[:120])   # (a planted fault may leave half a file: that is a red check, not the end of the suite)
            j = j if isinstance(j, dict) else {}
            if change: change(j); open(f, 'w', encoding='utf-8').write(json.dumps(j))
            return j
        now = int(time.time()); t1, t2, t3 = token(), token(), token()
        held(lambda j: j.update({t1: {'t': now - 150, 'a': None}, t2: {'t': now - 200, 'a': None}, t3: {'t': now - 200, 'a': None}}))
        r1 = new('Running', t1); ck('once.running', r1.get('unknown') is True and 'over' not in r1 and 'still being saved' in r1.get('message', '') and count('Running') == 0, r1)   # IIS lets a request live 150 s
        r2 = new('Stopped', t2); r3 = new('Stopped', t2); n = count('Stopped'); r4 = new('Stopped', t3, again=True); r5 = new('Stopped', t2, again=True)
        ck('once.neverEnded', n == 0 and r2.get('over') is True and r3.get('over') is True and r5.get('status') == 'success' and r4.get('status') == 'success', (n, r2, r3, r4, r5))
        echo({'LAST_NAME': 'Zebulon', 'COMMENTS': 'latex'}); held(); text = open(f, encoding='utf-8').read()
        ck('once.fileHolds', not any(x in text for x in ('Zebulon', 'latex', 'Smith', 'Nocookie', 'Biology')) and '"id"' in text, text[:300])
        held(lambda j: [j.clear(), j.update({'old_%016d' % i: {'t': now - 43300, 'a': {'status': 'success', 'message': 'x'}} for i in range(5)}), j.update({'new_%016d' % i: {'t': now - 60, 'a': {'status': 'success', 'message': 'x'}} for i in range(10)})])
        t = token(); new('Tidy0', t); j = held(); ck('once.tidyOld', len(j) == 11 and t in j and not any(k.startswith('old_') for k in j), sorted(j)[:3])
        t = token(); r1 = c.post('x_look.php', {'report': 'takes', 'entry': 's7', 'row': {'LAST_NAME': 'x'}, 'token': t}); r2 = c.post('x_look.php', {'report': 'takes', 'entry': 's7', 'row': {'LAST_NAME': 'x'}, 'token': t})
        ck('once.look', (r1[2] or {}).get('look') is True and (r2[2] or {}).get('look') is True and (r2[2] or {}).get('repeat') is True, (r1, r2))   # said again, not just "Saved"
        held(lambda j: [j.clear(), j.update({'old_%016d' % i: {'t': now - 43300, 'a': {'status': 'success', 'message': 'x'}} for i in range(5)}), j.update({'new_%016d' % i: {'t': now - 60, 'a': {'status': 'success', 'message': 'x'}} for i in range(1200)})])
        t = token(); r1 = new('Tidy', t); j = held(); ck('once.tidy', r1.get('status') == 'success' and len(j) == 1000 and t in j and 'new_%016d' % 1199 in j and not any(k.startswith('old_') for k in j), (len(j), t in j))
        open(f, 'w').write('{"tok'); t = token(); r1 = new('Mended', t); r2 = new('Mended', t); ck('once.mended', count('Mended') == 1 and r2.get('repeat') is True, (r1, r2))
        import msvcrt
        h = open(f, 'r+b'); msvcrt.locking(h.fileno(), msvcrt.LK_NBLCK, 1 << 20)   # another request of theirs has it for a moment
        t = token(); t0 = time.time(); out = {}
        th = threading.Thread(target=lambda: out.update(r=new('Waited', t))); th.start(); time.sleep(0.8); h.seek(0); msvcrt.locking(h.fileno(), msvcrt.LK_UNLCK, 1 << 20); h.close(); th.join()
        r2 = new('Waited', t); ck('once.waitsForFile', time.time() - t0 > 0.8 and count('Waited') == 1 and out['r'].get('status') == 'success' and r2.get('repeat') is True, (out, r2, count('Waited')))
        r1 = new('Odd', token(), who='../../evil name'); ck('once.oddUser', sorted(os.listdir(os.path.dirname(f))) != [] and all(re.match(r'^u_[a-z0-9_\-]+\.json$', x) for x in os.listdir(os.path.dirname(f))), os.listdir(os.path.dirname(f)))
        # a full disk: the file is read, but what is new does not go into it. Nobody's earlier answers are lost over it
        t = token(); r1 = new('Full', t); was = held(); open(os.path.join(d, 'disk.full'), 'w').close(); r2 = new('Full', t); t2 = token(); r3 = new('Fuller', t2); os.remove(os.path.join(d, 'disk.full'))
        ck('once.diskFull', r1.get('status') == 'success' and r2.get('repeat') is True and count('Full') == 1 and r3.get('status') == 'success' and count('Fuller') == 1 and held() == was and t in was, (r1, r2, r3, count('Full'), held() == was))
        held(); ck('once.fileWhole', not broken, broken)
        os.rename(os.path.dirname(f), os.path.dirname(f) + '_x'); open(os.path.dirname(f), 'w').close()   # the folder cannot be made
        t = token(); r1 = new('Nofolder', t); r2 = new('', token()); os.remove(os.path.dirname(f)); os.rename(os.path.dirname(f) + '_x', os.path.dirname(f))
        ck('once.noFolder', r1.get('status') == 'success' and count('Nofolder') == 1 and r2.get('status') == 'error' and 'checked' not in r2 and 'submitted twice would not be seen' in open(os.path.join(d, 'php.log'), encoding='utf-8', errors='replace').read(), r1)

        # ---- a script that does not answer is answered for
        for name, scr, en in (('throw', 'x_throw.php', 's4'), ('fatal', 'x_fatal.php', 's5'), ('exit', 'x_exit.php', 's6')):
            r = c.post(scr, {'entry': en, 'row': {'LAST_NAME': 'x'}})
            ck('ans.' + name, r[0] == 200 and err(r, 'not clear whether this was saved') and r[2].get('unknown') is True and r[2].get('over') is True and 'SECRET' not in r[3] and 'no_such' not in r[3], r)
        r = c.post('x_stray.php', {'entry': 's7', 'row': {'LAST_NAME': 'x'}}); log = open(os.path.join(d, 'php.log'), encoding='utf-8', errors='replace').read() if os.path.exists(os.path.join(d, 'php.log')) else ''
        ck('ans.stray', r[2] == {'status': 'success', 'message': 'fine'} and 'debug: oops' in log, (r[3], log[-200:]))
        ck('ans.crashLogged', 'SECRET_TABLE' in log, log[-300:])
        S.rows(d, "UPDATE PENUMBRA_REPORTS SET SHORT_ID = 'people' WHERE ID = 1")

        # ---- the audit row: who, which report, script and record; never what was typed
        aud = S.rows(d, "SELECT REPORT_ID, ACTION, AFTER_JSON, WHO, MESSAGE FROM AUDIT WHERE AFTER_JSON LIKE '%test_add.php%' ORDER BY ID LIMIT 1")
        ck('audit.message', bool(aud) and aud[0][4] == 'New person: saved, record %s' % nid, aud)   # what the Auditor shows under "What happened"
        j = json.loads(aud[0][2]) if aud else {}
        ck('audit.row', bool(aud) and aud[0][0] == 1 and aud[0][1] == 'FORM_SAVE' and aud[0][3] == 'viewer1' and j.get('id') == nid and j.get('label') == 'New person' and j.get('action') == 'add', aud)
        allaud = ' '.join(x[0] for x in S.rows(d, 'SELECT AFTER_JSON || MESSAGE FROM AUDIT'))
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
        sealed = lambda l=None, **kw: json.dumps(dict({'encrypted': True, 'content': 'zz', 'opts': {}}, **dict(({} if l is None else {'save_scripts': l}), **kw)))
        bad = S.entry(9, 'x_echo.php', label='Sneaked in'); pairs += [(st([e]), sealed(), True), (st([e]), sealed([e]), False), (sealed([e]), st([e]), False), (sealed([e]), st(), True), (sealed(), sealed([bad]), True)]
        got = php_eval(d, "$o = array(); foreach (json_decode(%s, true) as $p) $o[] = penumbraSaveScriptsChanged($p[0], $p[1]); echo json_encode($o);" % ("'" + json.dumps([[p[0], p[1]] for p in pairs]).replace('\\', '\\\\').replace("'", "\\'") + "'"))
        ck('list.changed', got == [p[2] for p in pairs], got)
        lit = lambda x: "json_decode('" + json.dumps(x).replace('\\', '\\\\').replace("'", "\\'") + "', true)"
        cases = [(st([e]), sealed([bad])), (sealed([e]), st([bad])), ('', sealed([bad])), (sealed([e]), sealed()), (st(), sealed([bad])), (sealed([e]), sealed([e])), (sealed([e]), json.dumps({'query': 'x', 'maps': {}, 'r': 1.0}))]
        got = php_eval(d, "$o = array(); foreach (%s as $p) $o[] = penumbraSaveScriptsKeep($p[0], $p[1]); echo json_encode($o);" % lit(cases)); k = got if isinstance(got, list) else [''] * len(cases); j = [json.loads(x or 'null') or {} for x in k]
        ck('keep.sealOn', j[0].get('save_scripts') == [e] and j[0].get('content') == 'zz' and '"opts":{}' in k[0], k[0])
        ck('keep.sealOff', j[1].get('viewOptions') == {'saveScripts': [e]} and 'save_scripts' not in j[1] and j[6].get('viewOptions') == {'saveScripts': [e]} and '"maps":{}' in k[6] and '"r":1.0' in k[6], (k[1], k[6]))
        ck('keep.sealNew', 'save_scripts' not in j[2] and 'save_scripts' not in j[4], (k[2], k[4])); ck('keep.sealed', j[3].get('save_scripts') == [e] and k[5] == cases[5][1], (k[3], k[5]))
        two = [dict(e, who='list', people=['jdoe', 'Viewer1', 'asmith']), S.entry(2, 'b.php'), dict(e, id='s3', who='list', people=['kim2'])]
        got = php_eval(d, "$o = array(); foreach (array('viewer1', '', 'nobody') as $u) $o[] = json_encode(penumbraSaveScriptsForReader(json_decode(json_encode(%s, JSON_FORCE_OBJECT * 0)), $u)); $o[] = json_encode(penumbraSaveScriptsForReader(json_decode('{\"encrypted\":true,\"content\":\"zz\",\"save_scripts\":[1],\"maps\":{}}'), 'viewer1')); $o[] = json_encode(penumbraSaveScriptsForReader(json_decode('{\"query\":\"x\"}'), 'viewer1')); echo json_encode($o);" % lit(json.loads(st(two))))
        r = [json.loads(x) for x in got] if isinstance(got, list) else [{}] * 5; ppl = lambda x: [q.get('people') for q in x.get('viewOptions', {}).get('saveScripts', [])]
        ck('reader.self', ppl(r[0]) == [['Viewer1'], two[1].get('people'), []], got); ck('reader.people', all(w not in json.dumps(r[:3]) for w in ('jdoe', 'asmith', 'kim2')) and ppl(r[2]) == [[], two[1].get('people'), []], got)
        # ...and the two places that send a report to somebody: their own lines, lifted out of the page and of the list of reports
        rd = lambda rel: open(next(p for p in (os.path.join(b, rel) for b in (src, SRC, APP) if b) if os.path.exists(p)), encoding='utf-8', errors='surrogateescape', newline='').read().replace('\r\n', '\n')
        def cut(t, a, b):
            i = t.index(a); return t[i:t.index(b, i)]
        ix, gr = rd('index.php'), rd('get_server_reports.php'); told = json.dumps(json.loads(st(two)))
        one = cut(ix, '        $decoded = json_decode($preloaded_state_json);', '        // JSON_HEX_TAG'); lst = cut(gr, '                if (isset($clobMap[$rid]) && preg_match(', '            }\n        }\n        $reports[] = array(')
        run = lambda code, **v: php_eval(d, ''.join('$%s = %s; ' % (k, json.dumps(x).replace('$', '\\$') if isinstance(x, str) else str(x).lower()) for k, x in v.items()) + code)
        a1 = run(one + ' echo json_encode($decoded);', preloaded_state_json=told, canEditLoadedReport=False, currentUserKey='viewer1'); a2 = run(one + ' echo json_encode($decoded);', preloaded_state_json=told, canEditLoadedReport=True, currentUserKey='owner1')
        a3 = run('$clobMap = array(3 => $j, 4 => "not json \\"saveScripts\\""); $rid = 3; ' + lst + ' $rid = 4; ' + lst + ' echo json_encode(array(json_decode($clobMap[3]), $clobMap[4]));', j=told, currentUserKey='viewer1')
        ck('reader.page', isinstance(a1, dict) and ppl(a1) == [['Viewer1'], two[1].get('people'), []] and a2 == json.loads(told), (a1, a2)); ck('reader.list', isinstance(a3, list) and ppl(a3[0]) == [['Viewer1'], two[1].get('people'), []] and a3[1] == 'not json "saveScripts"', a3)
        adm = cut(ix, '          $pnb_rs_files = null;\n', '          echo json_encode($pnb_rs_files);'); open(os.path.join(d, 'plugins', 'forms', 'odd.php'), 'w').write('<?php\n/**\n * @column A text\n * @column B day\n */\n')
        a4 = run(adm + ' echo json_encode(array($pnb_rs_files, $pnb_rs_cols, $pnb_rs_odd));', isAdmin=True); a5 = run(adm + ' echo json_encode(array($pnb_rs_files, $pnb_rs_cols, $pnb_rs_odd));', isAdmin=False); os.remove(os.path.join(d, 'plugins', 'forms', 'odd.php'))
        ck('admin.scripts', isinstance(a4, list) and 'odd.php' in a4[0] and a4[1]['odd.php'] == [{'name': 'A', 'as': 'text', 'note': ''}] and a4[2].get('odd.php') == ['@column B day'] and 'occ_add_person.php' not in a4[2] and a5 == [None, None, None], (a4, a5))
        ck('reader.rest', [q.get('script') for q in r[0].get('viewOptions', {}).get('saveScripts', [])] == [q['script'] for q in two] and got[4] == '{"query":"x"}', got); ck('reader.sealed', got[3] == '{"encrypted":true,"content":"zz","maps":{}}', got[3])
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
