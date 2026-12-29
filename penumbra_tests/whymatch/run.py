# =============================================================================
# whymatch - "matched by title, owner (Jane Doe)" beside each result of the home screen's repository search, 2026-12-15
#   py -3 run.py [--app DIR] [--control] [--mutants] [--show]
# get_server_reports.php?mode=quicksearch&why=1 says what each listed report matched (penumbraReportReasonsFor). test.php lifts the
# endpoint's own helpers and its quicksearch block and runs them over made-up reports in SQLite: named cases (A), random reports and
# terms judged by a naive second reading (P: every row has a reason, none untrue, none missing), what a non-admin is told (N), what it
# costs and that nothing changes without &why=1 (C). What the page does with the answer: suite homefast.
# --app DIR    get_server_reports.php, penumbra_verified.php and db_connection.php under test; a missing one comes from live. Default: LIVE.
# --control    the endpoint before the change (commit 5dffb6d): RED.   --mutants  one deliberate break at a time; each must be RED.
# No database, no network; writes one file to %TEMP% for a mutant and removes it.
# =============================================================================
import io, json, os, shutil, subprocess, sys, tempfile
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); TESTS = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
sys.path.insert(0, os.path.join(TESTS, '_oldver'))
from oldver import git_show
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'; EXT = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext'
BEFORE = '5dffb6d'
args = sys.argv[1:]
app = None
if '--app' in args: i = args.index('--app'); app = args[i + 1]; del args[i:i + 2]
control, mutants, show = '--control' in args, '--mutants' in args, '--show' in args
if [a for a in args if a not in ('--control', '--mutants', '--show')]: raise SystemExit('unknown arguments: %s' % ' '.join(args))
def pick(f):
    p = os.path.join(app, f) if app else ''
    return p if p and os.path.isfile(p) else os.path.join(APP, f)
MUT = [   # (what is broken, from, to), all in get_server_reports.php
 ('a non-admin told of the owner', "    if (!$open) return $why;\n", ""),
 ('a non-admin\'s rows read in full', "    if ($open) {\n        // (2026-12-16, homefast4)", "    if (true) {\n        // (2026-12-16, homefast4)"),
 ('a long list of recipients cut short', "foreach (penumbraClobTextRows($mail, 'PENUMBRA_SCHEDULED_TASKS', array('RECIPIENTS')) as $x)", "foreach ($mail as $x)"),
 # (2026-12-28, faultfix4) it was the task's own number, which is no report here: the run ended in an error before any check ("RUN")
 ('the recipients of another report', "$f[intval($x['RID'])]['RECIPIENTS'][]", "$f[min(array_keys($f))]['RECIPIENTS'][]"),
 ('the access list left out', "                $f[$id]['AUTHORIZED'] = (string)$x['AUTHORIZED'];\n", ""),
 ('the settings left out', "                $f[$id]['STATE_DATA'] = (string)$x['STATE_DATA'];\n", ""),
 ('the first tag only', "if (penumbraWhyWord($t, $term) !== null) $tags[] = $t; }", "if (!$tags && penumbraWhyWord($t, $term) !== null) $tags[] = $t; }"),
 ('the whole access list', "        if (penumbraWhyWord($e, $term) === null) continue;\n", ""),
 ('the address for a name that matched', "if ($name !== '' && penumbraWhyWord($name, $term) !== null) $e = $name;\n            else if", "if"),
 ('recipients forgotten', "    if ($mail) $why[] = ", "    if (false) $why[] = "),
 ('reviewers forgotten', "    if ($revs) $why[] = ", "    if (false) $why[] = "),
 ('scrambled text quoted', "        if (isset($hidden[$k])) { $inDark", "        if (false) { $inDark"),
 ('scrambled-only rows listed', "        if (!$dark) $out[] = $r;", "        $out[] = $r;"),
 ('the saved title said twice', "if ($s[0] === 'saved title' && $inTitle) continue;", ""),
 ('no limit on a value', "{' . (int)$max . '}(?=.)/us', $s, $m) ? rtrim($m[0]) . \"\\u{2026}\" : $s;", "{' . (int)$max . '}(?=.)/us', $s, $m) ? $s : $s;"),
 ('setting names searched again', "    $seen = $always ? str_ireplace($always, '', $json) : $json;\n    $st = json_decode", "    $seen = $json;\n    $st = json_decode"),
 ('a setting name everyone has is a reason', "if ($word === null && !in_array('\"' . $k . '\":', $always, true) && ", "if ($word === null && "),
 ('tag: names no tag', "        foreach ($rows as $i => $r) $rows[$i]['MATCHED'] = array(array('tag', (string)$how['tag']));", "        foreach ($rows as $i => $r) $rows[$i]['MATCHED'] = array();"),
 ('asked for without &why=1', "&& isset($_GET['why']) && $_GET['why'] === '1')", ")"),
]
work = tempfile.mkdtemp(prefix='pnb_whymatch_')
def go(f):
    p = subprocess.run([PHP, '-n', '-d', 'extension_dir=' + EXT, '-d', 'extension=pdo_sqlite', '-d', 'date.timezone=America/New_York', os.path.join(HERE, 'test.php'), '--file', f, '--lib', work],
                       capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=500, cwd=work)
    try: return json.loads(p.stdout)['asserts']
    except Exception: return [{'id': 'RUN', 'ok': False, 'detail': (p.stdout + p.stderr).strip()[:400]}]
try:
    for f in ('penumbra_verified.php', 'db_connection.php'): shutil.copyfile(pick(f), os.path.join(work, f))
    cand = git_show(BEFORE, 'get_server_reports.php') if control else pick('get_server_reports.php')
    print('file: ' + cand)
    a = go(cand); bad = [x for x in a if not x['ok']]
    for x in a:
        if show or not x['ok']: print(('  ok   ' if x['ok'] else '  FAIL ') + x['id'] + ' | ' + x['detail'][:300])
    print('pass %d fail %d' % (len(a) - len(bad), len(bad)))
    if control:
        print('CONTROL ' + ('RED as it must be' if bad else 'NOT as expected: green')); sys.exit(0 if bad else 1)
    missed = []
    if mutants and not bad:
        src = io.open(cand, encoding='utf-8', newline='').read(); crlf = '\r\n' in src; src = src.replace('\r\n', '\n')
        for name, x, y in MUT:
            if src.count(x) != 1: missed.append(name + ' (its text stands %d times)' % src.count(x)); continue
            t = src.replace(x, y); f = os.path.join(work, 'get_server_reports.php')
            io.open(f, 'w', encoding='utf-8', newline='').write(t.replace('\n', '\r\n') if crlf else t)
            red = [z['id'] for z in go(f) if not z['ok']]
            if not red: missed.append(name)
            print(('caught  ' if red else 'MISSED  ') + name + ' -> ' + ', '.join(red)[:150], flush=True)
        print('mutants missed: ' + (', '.join(missed) or 'none'))
    ok = not bad and not missed
    print('RESULT: ' + ('GREEN' if ok else 'RED')); sys.exit(0 if ok else 1)
finally:
    shutil.rmtree(work, ignore_errors=True)
