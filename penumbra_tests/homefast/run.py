# =============================================================================
# homefast - the home screen: what it costs to load, and the repository search under its box, 2026-12-15
#   py -3 run.py [--app DIR] [--control] [--mutants [server|browser]] [--rounds N] [--seed N] [--shots DIR] [--contrast]
# The home page ran six reads of the whole audit log for its pulse (for viewers too, who see one figure of it), signed in to Oracle
# twice, asked the repository again on every redraw of the lists, and said "no matches" before the answer was in. The second round
# (homefast2): the email schedules' long texts came one by one, some 160 round trips; "/" and the arrow keys went under the page header.
# The third (homefast3): the repository's list read its schedules' texts the same slow way. The fourth (homefast4): its reports' settings
# too, one report at a time; and a piece of a text never starts inside an emoji any more, which would have failed the list.
#   test.php + landing.php   the page's OWN code (index.php's landing block and markup, cut out by their first lines) over a made-up
#                            log in SQLite, old page against new: the same figures, the same html, one read; a schedule's
#                            texts at every length around the pieces its row brings; the repository's list, its schedules and
#                            its reports' settings, the old read against the new                                           S * L *
#   page.py                  the html that came out of it, with the real landing.js, pinned_reports.js, main.css and density.css, in
#                            headless Edge over CDP: one request per term, "matched by ...", failures said, 22 themes, phone;
#                            what the keyboard reaches stands clear of the header and the status bar                     J * V * K *
# What a row matched is worked out on the server: suite whymatch.
# --app DIR    the files under test in the app's layout; one it lacks comes from live. Default: LIVE.
# --control    the app before the change (commit 5dffb6d): must be RED.   --mutants  one deliberate break at a time; each must be RED.
# Stages into %TEMP%\pnb_homefast_* and removes it; writes nothing beside this file or to the webroot; no network, no database.
# SQLite cannot show Oracle's speed: an admin's home page carries its own times, in a comment at the top of .pnl-landing.
# =============================================================================
import io, os, shutil, subprocess, sys, tempfile
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__)); TESTS = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
sys.path.insert(0, os.path.join(TESTS, '_oldver'))
from oldver import git_show
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'; EXT = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext'
BEFORE = '5dffb6d'
FILES = ['index.php', 'db_connection.php', 'get_server_reports.php', 'themes_config.php', 'css/main.css', 'css/density.css', 'js/landing.js', 'js/pinned_reports.js']
args = sys.argv[1:]
def opt(n, d=None):
    if n in args: i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
def flag(n):
    if n in args: args.remove(n); return True
    return False
app = opt('--app'); rounds = opt('--rounds', '60'); seed = opt('--seed', '1215'); shots = opt('--shots'); contrast = flag('--contrast')
control = flag('--control'); mutants = flag('--mutants'); half = args.pop(0) if mutants and args and args[0] in ('server', 'browser') else ''
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))

SERVER = [   # (what is broken, file, from, to)
 ('a re-run counted as a view', 'index.php', 'WHERE EARLIER = 0', 'WHERE EARLIER >= 0'),
 ('a minute short', 'index.php', "INTERVAL '10' MINUTE PRECEDING", "INTERVAL '9' MINUTE PRECEDING"),
 ('a pull shadows an open', 'index.php', 'COUNT(CASE WHEN PULL = 0 THEN 1 END) OVER', 'COUNT(1) OVER'),
 ('an open at the same instant shadows', 'index.php', "AND INTERVAL '0.000001' SECOND PRECEDING", 'AND CURRENT ROW'),
 ('a pull is a view', 'index.php', 'COUNT(CASE WHEN PULL = 0 AND TS > SYSDATE - 30 THEN 1 END)', 'COUNT(CASE WHEN TS > SYSDATE - 30 THEN 1 END)'),
 ('the first day without the 10 minutes before it', 'index.php', "TRUNC(SYSDATE) - 59 - INTERVAL '10' MINUTE", 'TRUNC(SYSDATE) - 59'),
 ('a machine account counted', 'index.php', "('DEV_API','SCHEDULER','PEOPLE_SYNC','DB_BACKUP'))\" . ($onlyMine", "('DEV_API'))\" . ($onlyMine"),
 ('a viewer reads everyone', 'index.php', 'penumbraHomePulseSql($safeKey, $pnlSysIdSql, !$isAdmin)', 'penumbraHomePulseSql($safeKey, $pnlSysIdSql)'),
 ('last opened: any action', 'index.php', "WHERE USER_ID = '$safeKey' AND ACTION = 'OPEN' GROUP BY REPORT_ID", "WHERE USER_ID = '$safeKey' GROUP BY REPORT_ID"),
 ('last opened: the first, not the last', 'index.php', 'MAX(TIMESTAMP) as LAST_OPEN FROM', 'MIN(TIMESTAMP) as LAST_OPEN FROM'),
 ('two sign-ons again', 'index.php', 'penumbraOneOracleSession($oracleConn);', ''),
 ('the open session not taken', 'db_connection.php', 'if ($shared) return $oci8conn = $shared;', ''),
 ('any connection taken for it', 'db_connection.php', " && $conn->pnbLabel() === 'ieprd'", ''),
 ('the timings shown to everyone', 'index.php', '<?php if ($isAdmin && !empty($pnl_laps)): ?>', '<?php if (!empty($pnl_laps)): ?>'),
 ('a failed pulse says nothing', 'index.php', 'if ($isAdmin) $pnl_load_error = true;', ''),
 ('a text starts one late', 'db_connection.php', "$start = 'DBMS_LOB.SUBSTR(' . $col . ', 1330, 1)';", "$start = 'DBMS_LOB.SUBSTR(' . $col . ', 1330, 2)';"),
 ('the second piece starts one late', 'db_connection.php', "', 1330, 1331) END AS '", "', 1330, 1332) END AS '"),
 ('the second piece always asked for', 'db_connection.php', "CASE WHEN LENGTH2(' . $start . ') = 1330 THEN DBMS_LOB.SUBSTR(' . $col . ', 1330, 1331) END AS '", "DBMS_LOB.SUBSTR(' . $col . ', 1330, 1331) AS '"),
 ('the second piece left out', 'db_connection.php', "elseif ($len > 1330) $rows[$i][$c] .= $more;", "elseif ($len > 1330) ;"),
 ('an emoji where the pieces meet', 'db_connection.php', "if ($len > 2660 || ($len > 1330 && $more === null)) $long[$i]", "if ($len > 2660) $long[$i]"),
 ('a long text cut short', 'db_connection.php', "if ($len > 2660 || ", "if ($len > 26600 || "),
 ('an empty text told as none', 'db_connection.php', "elseif ((string)$row[$c . '_LEN'] === '0') $rows[$i][$c] = '';", ''),
 ('the lengths sent along', 'db_connection.php', "unset($rows[$i][$c . '_MORE'], $rows[$i][$c . '_LEN']);", "unset($rows[$i][$c . '_MORE']);"),
 ('a deleted row stays, cut short', 'db_connection.php', "        else unset($rows[$i]);\n", ''),
 ('the long ones one by one', 'db_connection.php', "$whole = penumbraClobTexts($table, $cols, $long);", "$whole = array(); foreach ($long as $x) $whole += penumbraClobTexts($table, $cols, array($x));"),
 ('a refusal loses the texts', 'db_connection.php', "        $rows = queryViaOci8('SELECT ID, ' . implode(', ', $cols) . $from);", '        $rows = array();'),
 ('a refusal says nothing', 'db_connection.php', "        error_log('penumbraClobTexts, ' . $table . ': ' . $e->getMessage());\n", ''),
 ('a torn text reads as nothing', 'db_connection.php', "if (!is_array($rows)) throw new Exception('its JSON does not read: ' . json_last_error_msg());", 'if (!is_array($rows)) $rows = array();'),
 ('no rows taken for a refusal', 'db_connection.php', "isset($got[0]['J']) ? json_decode($got[0]['J'], true) : array();", "json_decode((string)$got[0]['J'], true);"),
 ('the order of the list in the statement', 'db_connection.php', "    sort($ids);", "    "),
 ('a CLOB in the list again', 'index.php', "penumbraClobTextSql('t.RECIPIENTS', 'RECIPIENTS') . \",", "penumbraClobTextSql('t.RECIPIENTS', 'RECIPIENTS') . \", t.RECIPIENTS AS R0,"),
 ('a thousand rows of buffer', 'index.php', '$pnlFyStmt->setAttribute(PDO::ATTR_PREFETCH, 100);', ''),
 ('the sign-on told as 0', 'index.php', "if (!isset($pnbSignOnMs)) $pnlLap('Oracle sign-on');", "$pnlLap('Oracle sign-on');"),
 ('the list: a CLOB again', 'get_server_reports.php', "penumbraClobTextSql('RECIPIENTS', 'RECIPIENTS') . \",", "penumbraClobTextSql('RECIPIENTS', 'RECIPIENTS') . \", OPTIONS AS O0,"),
 ('the list: a thousand rows of buffer', 'get_server_reports.php', '$stmt->setAttribute(PDO::ATTR_PREFETCH, 100);', ''),
 ('the list forgets the recipients', 'get_server_reports.php', "'PENUMBRA_SCHEDULED_TASKS', array('RECIPIENTS', 'OPTIONS')) as $row)", "'PENUMBRA_SCHEDULED_TASKS', array('OPTIONS')) as $row)"),
 ('the settings one report at a time again', 'get_server_reports.php', '$clobMap = penumbraReportStates($numericIds);', '$clobMap = array(); foreach ($numericIds as $x) $clobMap += penumbraReportStates(array($x));'),
 ('the settings of the wrong report', 'get_server_reports.php', '$clobMap = penumbraReportStates($numericIds);', '$clobMap = array_combine($numericIds, array_pad(array_values(penumbraReportStates($numericIds)), count($numericIds), ""));'),
 ('a table\'s reports: the first hundred only', 'get_server_reports.php', 'foreach (array_chunk(array_keys($byId), 100) as $ids) {', 'foreach (array_slice(array_chunk(array_keys($byId), 100), 0, 1) as $ids) {'),
 ('a failed pulse leaves half the hours', 'index.php', '$pulse_hourly = array_fill(0, 24, 0); $pulse_daily = array();\n                if', 'if'),
]
BROWSER = [
 ('asks again on every redraw', 'js/landing.js', 'if (q === repoShown) return; ', 'if (q === repoShown) { repoShown = ""; } '),
 ('asks again while on its way', 'js/landing.js', 'if (q === repoAsked) return; ', ''),
 ('keeps nothing', 'js/landing.js', 'if (ans) keepRepo(ans);', ''),
 ('keeps for ever', 'js/landing.js', '(Date.now() - repoKept[i].at < 120000)', '(true)'),
 ('the old request runs on', 'js/landing.js', 'if (x) { try { x.abort(); } catch (e) { } }', ''),
 ('a value goes in as markup', 'js/landing.js', 'return html + escapeHtml(value.slice(from));', 'return html + value.slice(from);'),
 ('only the first match in bold', 'js/landing.js', 'while (value.length > q.length &&', 'if (value.length > q.length &&'),
 ('a failure reads as nothing found', 'js/landing.js', "show('pnlRepoStatus', !ans);\n        show('pnlRepoCard', !ans || count > 0);", "show('pnlRepoCard', count > 0);"),
 ('the reason is not asked for', 'js/landing.js', '&why=1&search=', '&search='),
 ('markup left in a title', 'js/landing.js', ".replace(/<\\/?[a-z!][^>]*>/gi, '').trim() || sid;", '.trim() || sid;'),
 ('a tag hidden between two measurements', 'js/pinned_reports.js', 'cut.push(measured[i].tag);', "measured[i].tag.classList.add('pnl-row-sid-hidden');"),
 ('the reason never gives way', 'css/main.css', '    flex: 0 1000 auto;\n', '    flex: none;\n'),
 ('no line of its own on a phone', 'css/main.css', '    .pnl-row-why { flex: 1 1 100%; margin-left: 0; }\n', ''),
 ('muted on the highlighted row', 'css/main.css', '.pnl-row.pnl-active .pnl-row-why,\n', ''),
 ('the box left under the header', 'js/landing.js', 'if (byKey && !pressing) clearOfBars(e.target);', ''),
 ('rows lit where nobody sees them', 'js/landing.js', '        clearOfBars(row);\n', ''),
 ('the page moves under the mouse', 'js/landing.js', 'if (byKey && !pressing) clearOfBars(e.target);', 'clearOfBars(e.target);'),
 ('a click in the box moves the page', 'js/landing.js', 'if (byKey && !pressing)', 'if (byKey)'),
 ('the keyboard ignored after one click', 'js/landing.js', 'setTimeout(function() { pressing = false; }, 0);', ''),
 ('the status bar forgotten', 'js/landing.js', 'else if (r.bottom > low) window.scrollBy(0, Math.min(r.bottom - low, r.top - high));', ''),
 ('a header that scrolls away counted', 'js/landing.js', "head && getComputedStyle(head).position === 'sticky' ?", 'head ?'),
 ('only as much header as shows', 'js/landing.js', 'window.scrollBy(0, r.top - high);', 'window.scrollBy(0, r.top - head.getBoundingClientRect().bottom - 8);'),
 ('one size whatever the text size', 'css/main.css', '    font-size: .85em;       /* of .pnl-row', '    font-size: 12px;       /* of .pnl-row'),
]

work = tempfile.mkdtemp(prefix='pnb_homefast_')
def at(rel): return os.path.join(work, 'app', rel.replace('/', os.sep))
def source(rel):
    if control: return git_show(BEFORE, rel)
    p = os.path.join(app, rel.replace('/', os.sep)) if app else ''
    return p if p and os.path.isfile(p) else os.path.join(APP, rel.replace('/', os.sep))
def read(p): return io.open(p, encoding='utf-8', errors='surrogateescape', newline='').read()
def run(cmd):
    p = subprocess.run(cmd, capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=400, cwd=work)
    return p.returncode, (p.stdout or ''), (p.stderr or '').strip()
def server(n, page):
    return run([PHP, '-n', '-d', 'extension_dir=' + EXT, '-d', 'extension=pdo_sqlite', os.path.join(HERE, 'test.php'), '--new', at('index.php'), '--old', git_show(BEFORE, 'index.php'),
                '--db', at('db_connection.php'), '--list', at('get_server_reports.php'), '--oldlist', git_show(BEFORE, 'get_server_reports.php'), '--themes', at('themes_config.php'), '--rounds', str(n), '--seed', seed] + (['--page', os.path.join(work, 'page.json')] if page else []))
def browser(extra=()): return run([sys.executable, os.path.join(HERE, 'page.py'), '--app', os.path.join(work, 'app'), '--page', os.path.join(work, 'page.json')] + list(extra))
def reds(out): return [l[7:].split(' | ')[0] for l in out.split('\n') if l.startswith('  FAIL')]
try:
    for d in ('app', 'app/css', 'app/js'): os.makedirs(os.path.join(work, d))
    for f in FILES: shutil.copyfile(source(f), at(f))
    print('files: ' + ('the app before the change (%s)' % BEFORE if control else (app + ' (missing ones from LIVE)') if app else 'LIVE'))
    rc1, out1, err1 = server(10 if mutants else rounds, True); print(out1 + err1)
    rc2, out2, err2 = (0, '', '') if mutants and half == 'server' else browser((['--shots', shots] if shots else []) + (['--contrast'] if contrast else [])); print(out2 + err2)
    red = reds(out1) + reds(out2); ok = rc1 == 0 and rc2 == 0
    if control:
        need = ['S3', 'S5', 'S6', 'S13', 'S17', 'S18', 'L2', 'J3a', 'J4b', 'J8a', 'J9a', 'J13b', 'K1', 'K2', 'K3']; miss = [n for n in need if not any(r.startswith(n + ' ') for r in red)]
        agree = not any(r.startswith('S1 ') for r in red)
        print('CONTROL %s: %d red%s' % ('RED as it must be' if not miss and agree else 'NOT as expected', len(red), '' if not miss else '; green that should be red: ' + ', '.join(miss)))
        sys.exit(0 if not miss and agree else 1)
    missed = []
    if mutants and ok:
        for kind, lst in (('server', SERVER), ('browser', BROWSER)):
            if half and half != kind: continue
            for name, f, a, b in lst:
                keep = read(at(f)); crlf = '\r\n' in keep; t = keep.replace('\r\n', '\n')
                if t.count(a) != 1: missed.append(name + ' (its text stands %d times in %s)' % (t.count(a), f)); continue
                t = t.replace(a, b); io.open(at(f), 'w', encoding='utf-8', errors='surrogateescape', newline='').write(t.replace('\n', '\r\n') if crlf else t)
                rc, out, err = server(40, False) if kind == 'server' else browser()
                io.open(at(f), 'w', encoding='utf-8', errors='surrogateescape', newline='').write(keep)
                if rc == 0: missed.append(name)
                print(('caught  ' if rc else 'MISSED  ') + name + ' -> ' + ('; '.join(reds(out)) or err[-100:])[:170], flush=True)
        print('mutants missed: ' + (', '.join(missed) or 'none'))
    ok = ok and not missed
    print('RESULT: ' + ('GREEN' if ok else 'RED   ' + ', '.join(r.split(' ')[0] for r in red))); sys.exit(0 if ok else 1)
finally:
    shutil.rmtree(work, ignore_errors=True)
