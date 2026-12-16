"""BUILD A LIST (2026-12-15): a report's finished email, handed from the Email dialog to notice_email.php and sent from there.
  py -3 -I run.py [--app=<dir>]     Uses the noticemail suite's lab: SQLite campus, pretend mail server. Nothing real is read or mailed.
  --mutants                         one thing broken on purpose at a time, in a copy: each must be seen
Send's own "Build a custom list of recipients" checks are in emaildlg (send_tests.js). Expected: pass=67 fail=0."""
import base64
import glob
import json
import os
import shutil
import subprocess
import sys
import tempfile
import time
import urllib.parse

HERE = os.path.dirname(os.path.abspath(__file__))
PHPDIR = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
sys.path.insert(0, os.path.join(PHPDIR, 'penumbra_tests', 'noticemail'))
import page  # noqa: E402
from page import ok, same  # noqa: E402

b64 = lambda s: base64.b64encode(s.encode()).decode()


def http(lab):
    print('1. Over HTTP')
    t = lab.ask('notice_email.php')[2]
    lab.csrf = page.re.search(r'"csrf":"([a-f0-9]{32})"', t).group(1)
    rep = {'sid': 'BUDGET', 'title': 'The other budget', 'rows': 3, 'html': '<p>.dot</p><b id="R">José</b>\n.x<img src="cid:c0">',
           'files': [{'filename': 'c.png', 'content': b64('PNG'), 'cid': 'c0'}, {'filename': 'z.png', 'content': b64('PNG'), 'cid': 'unseen'}, {'filename': 'Año "1".csv', 'content': b64('a,b\r\n' * 300)}]}
    msg = {'subject': 'Budget', 'text': '', 'look': 'info', 'from': 'me', 'link': '', 'label': ''}
    step = {'do': 'add', 'who': 'people', 'vals': ['jdoe', 'bob']}
    to = [['jdoe', 'jane_doe@ncsu.edu'], ['bob', 'bob@ncsu.edu']]

    def do(what, j, r=rep):
        d = {'csrf': lab.csrf, 'do': what, 'j': json.dumps(j)}
        if r is not None:
            d['report'] = r if isinstance(r, str) else json.dumps(r)
        x = lab.ask('notice_email.php', d)[2]
        try:
            return json.loads(x)
        except ValueError:
            return {'ok': None, 'text': x[:600]}
    start = lambda c, r=rep, **o: do('start', dict({'id': c * 32, 'rep': 1, 'msg': msg, 'steps': [step], 'to': to}, **o), r)
    f = lambda c: glob.glob(os.path.join(lab.out, 'penumbra_notice_mail', c * 32 + '.report*'))

    bad = [('cut short', json.dumps(rep)[:-9]), ('not there', None), ('with no body', dict(rep, html=' ')), ('with a program', dict(rep, files=[{'filename': 'a.exe', 'content': 'AAAA'}])),
           ('whose file breaks out of its part', dict(rep, files=[{'filename': 'a.csv', 'content': 'AA\r\n--x'}])), ('with 11 files', dict(rep, files=[{'filename': '%d.csv' % i, 'content': 'AAAA'} for i in range(11)])),
           ('over the mail server\'s limit', dict(rep, files=[{'filename': 'a.csv', 'content': 'A' * 9800000}]))]
    for n, r in bad:
        a = start('1', r)
        ok('a report %s: nothing is filed' % n, a.get('ok') is False and not f('1') and not lab.do('jobs')['jobs'], a)
    ok('...the size is said', 'at most 9.3 MB' in a['error'], a)
    a = do('start', {'id': '1' * 32, 'msg': msg, 'steps': [step], 'to': to}, None)
    ok('no report and no message: still refused', 'Write the message' in a.get('error', ''), a)
    many = 'x' * 6000000
    a = do('find', {'steps': [{'do': 'add', 'who': 'people', 'vals': ['p%d@x.edu' % i for i in range(90)]}]}, None)
    a = start('1', dict(rep, html=many), steps=[{'do': 'add', 'who': 'people', 'vals': ['p%d@x.edu' % i for i in range(90)]}], to=[[p[0], p[3]] for p in a['people']])
    ok('too much for all of them: how many it could go to is said', a.get('ok') is False and 'one send takes at most 500 MB' in a['error'] and ' people.' in a['error'], a)

    a = do('reach', {'sid': 'BUDGET'}, None)
    who = [w[0] for w in a.get('who', [])]
    ok('who can open it: the access list, its OUC, the owner, administrators', a.get('ok') and not a['open'] and {'jdoe', 'owner2', 'adm'} <= set(who) and 'bob' not in who and 'cat' not in who, a)
    same('one open to everybody', (True, True), (do('reach', {'sid': 'budget'}, None).get('ok'), do('reach', {'sid': 'budget'}, None).get('open')))
    who = [w[0] for w in do('reach', {'sid': 'ORI_awards'}, None).get('who', [])]
    ok('an outside address, or another spelling of somebody, on the access list lets nobody in, as in the app', 'ext@duke.edu' not in who and 'jane_doe' in who and 'adm' in who, who)
    ok('one that is not there', do('reach', {'sid': 'nosuch'}, None).get('ok') is False)

    a = start('a')
    ok('filed, the report beside it', a.get('ok') and len(f('a')) == 1, a)
    lab.do('stop', {'id': 'a' * 32})
    a = lab.do('step', {'id': 'a' * 32})
    ok('stopped, it keeps its report', a['job']['stopped'] and len(f('a')) == 1, a)
    lab.do('stop', {'id': 'a' * 32, 'go': 1})
    a = lab.do('step', {'id': 'a' * 32})
    ok('sent to both, and the report is gone', a.get('ok') and a['job']['sent'] == 2 and a['job']['done'] and not f('a'), a)
    m = [x[2] for x in lab.mails()]
    g = m[0]
    raw = open(sorted(glob.glob(os.path.join(lab.mail, '*.eml')))[0], encoding='latin-1').read()
    tree = [p.get_content_type() for p in g.walk()]
    same('the parts', ['multipart/mixed', 'multipart/alternative', 'text/plain', 'multipart/related', 'text/html', 'image/png', 'text/csv'], tree)
    same('...none of them broken', [], [d for p in g.walk() for d in p.defects])
    h = [p for p in g.walk() if p.get_content_type() == 'text/html'][0].get_content().replace('\r', '')
    ok('the report is under the card, whole', 'A report from Penumbra' in h and rep['html'] in h and h.index('Sent by') < h.index('id="R"') < h.index('</body>'), h[-900:])
    c = [p for p in g.walk() if p.get_content_type() == 'text/csv'][0]
    same('the file, with its name', (True, 'a,b\r\n' * 300, 'attachment'), ("filename*=UTF-8''A%C3%B1o%201.csv" in raw, c.get_payload(decode=True).decode(), c.get_content_disposition()))
    same('the chart is the body\'s picture', '<c0>', [p for p in g.walk() if p.get_content_type() == 'image/png'][0]['Content-ID'])
    ok('each has their own', [x['To'] for x in m] == ['jane_doe@ncsu.edu', 'bob@ncsu.edu'])
    u = lab.audit()
    d = json.loads(u[0][3])
    ok('the activity log names the report and holds none of it', d['report']['sid'] == 'BUDGET' and d['report']['files'] == ['Año 1.csv'] and 'id="R"' not in json.dumps(u) and 'with the report BUDGET' in u[0][4], u[0])
    ok('nor does the send\'s own record', 'id=\\"R' not in open(os.path.join(lab.out, 'penumbra_notice_mail', 'a' * 32 + '.json'), encoding='utf-8').read())

    open(os.path.join(lab.out, 'penumbra_notice_mail', 'a' * 32 + '.report'), 'w').close()   # the request that ended it was cut off before this went
    lab.do('step', {'id': 'a' * 32})
    ok('a report left by a send that is through goes the next time', not f('a'))
    start('b')
    n = os.path.join(lab.out, 'penumbra_notice_mail', 'b' * 32)
    open(n + '.log', 'w', newline='').write('> 0\n+ 0\n')
    for x in f('b'):
        os.remove(x)
    lab.no_mail()
    a = lab.do('step', {'id': 'b' * 32})
    ok('a send whose report is gone mails nobody, and says so', a.get('ok') is False and 'no longer kept' in a['error'] and not lab.mails(), a)
    ok('...and that asking again will not help', a.get('job', {}).get('gone') is True and a['job']['left'] == 1, a)
    a = lab.do('job', {'id': 'b' * 32})['job']
    same('Use again has only who was not sent it', [{'do': 'add', 'who': 'people', 'of': '', 'vals': ['bob']}], a['steps'])
    start('c')
    old = time.time() - 3 * 86400
    os.utime(f('c')[0], (old, old))
    with open(os.path.join(lab.out, 'tick.php'), 'w') as h:
        h.write('<?php require $argv[1]; penumbra_maintenance_tick(array("x" => "off"), "", function () {}, $argv[2], array());')
    subprocess.run([os.path.join(PHPDIR, 'php.exe'), '-n', os.path.join(lab.out, 'tick.php'), os.path.join(lab.app, 'penumbra_maintenance.php'), lab.out], timeout=60)
    ok('the scheduler takes an abandoned report after two days, with nobody on the page', not f('c'))
    start('e')
    os.utime(f('e')[0], (old, old))
    lab.do('jobs')
    f = lambda c, g=f: g('e' if c == 'c' else c)
    ok('an abandoned report goes after two days', not f('c'))
    lab.flag('NOLOG')
    a = start('d')
    ok('no activity log, no send and no report left', a.get('ok') is False and not f('d'), a)
    lab.flag('NOLOG', None)
    lab.audit()
    a = do('test', {'rep': 1, 'msg': msg}, dict(rep, files=[{'filename': '\u5831' * 150 + '.csv', 'content': 'AAAA'}]))
    u = lab.audit()
    ok('...and is in the activity log, as its data went out', len(u) == 1 and 'test to its sender, with the report BUDGET' in u[0][4] and 'id="R"' not in json.dumps(u), u)
    raw = open(sorted(glob.glob(os.path.join(lab.mail, '*.eml')))[-1], 'rb').read()
    ok('no line of a message over 998 bytes, however long the name', max(len(x) for x in raw.split(b'\r\n')) <= 998, max(len(x) for x in raw.split(b'\r\n')))
    ok('a test carries it', a.get('ok') and 'id="R"' in lab.mails()[-1][2].get_body(('html',)).get_content(), a)
    p = os.path.join(lab.out, 'php.log')
    log = open(p, encoding='utf-8', errors='replace').read() if os.path.exists(p) else ''
    same('PHP had nothing to complain about', [], [x for x in log.splitlines() if 'PHP ' in x and 'activity' not in x][:5])
    lab.no_mail()


def edge(lab):
    print('2. In a browser')
    js = open(os.path.join(lab.app, 'js', 'main.js'), encoding='utf-8', newline='').read()
    a = js.index('    function _pnbEmailListText() {')
    lift = js[a:js.index("    // (emailplus U6) A send's refused addresses, kept", a)]
    with open(os.path.join(lab.out, 'test.js'), 'w', encoding='utf-8', newline='') as h:
        h.write('window.__LIFT = ' + json.dumps(lift) + ';\n' + open(os.path.join(HERE, 'tests.js'), encoding='utf-8').read())
    for x in glob.glob(os.path.join(lab.out, 'penumbra_notice_mail', '*')):
        os.remove(x)
    out = os.path.join(lab.out, 'out.json')
    e = subprocess.Popen([page.EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--remote-debugging-port=0', '--user-data-dir=' + os.path.join(lab.out, 'edge'), '--window-size=1400,1000', lab.web + 'notice_email.php'],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    end = time.time() + 120
    while time.time() < end and not os.path.exists(out):
        time.sleep(.2)
    time.sleep(.3)
    subprocess.run(['taskkill', '/F', '/T', '/PID', str(e.pid)], capture_output=True)
    if not os.path.exists(out):
        ok('the page tests ran to their end', False)
        return
    got = json.load(open(out, encoding='utf-8'))
    for x in got['R']:
        ok(x['name'], x['ok'], x.get('info'))
    same('to their end', True, got['end'])
    same('no script errors', [], [x for x in got.get('errs') or [] if 'ransition' not in x])
    same('what left: the test and one each', ['adm@ncsu.edu', 'ext@duke.edu', 'jane_doe@ncsu.edu'], sorted(x[2]['To'] for x in lab.mails()))


R, M, N, J, X = 'penumbra_notice_report.php', 'penumbra_notice_mail.php', 'notice_email.php', 'js/penumbra_notice_email.js', 'js/main.js'
MUTANTS = [
    (R, "if ($bytes * $people > PENUMBRA_NOTICE_REPORT_TOTAL) {", "if (false) {"),
    (R, "if ($bytes > $max) return", "if (false) return"),
    (R, "if (!isset($types[$ext])) return null;", "if (!isset($types[$ext])) $types[$ext] = 'application/octet-stream';"),
    (R, " || strspn($f['content'], 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=') !== strlen($f['content'])", ""),
    (R, "if ($cid !== '' && strpos($o['html'], 'cid:' . $cid) === false) continue;", ""),
    (R, "if (!is_array($r) || !isset($r['html'], $r['files'])) throw", "if (!is_array($r)) return null; if (false) throw"),
    (R, "if ($t && $t < $now - PENUMBRA_NOTICE_REPORT_DAYS * 86400) @unlink($f);", ""),
    (M, "        @unlink(penumbraNoticeMailFile($job['id'], 'report'));   // a report's", "        // a report's"),
    (N, "    if (!$r) pnb_ne_refuse($why);\n", ""),
    (N, "    if ($new) @unlink(penumbraNoticeMailFile($job['id'], 'report'));\n", ""),
    (N, "array('owner', 'grant') as $w", "array('access', 'owner', 'grant') as $w"),
    (N, "if (!$say['gone']) throw $e;", "throw $e;"),
    (M, "if ($st['done']) @unlink(", "if (false) @unlink("),
    (M, "$steps = !$o['gone'] ?", "$steps = true ?"),
    (R, ", 0, 80, 'UTF-8') . '.' . $ext", ", 0, 200, 'UTF-8') . '.' . $ext"),
    ('penumbra_maintenance.php', "time() - 2 * 86400) @unlink($f);", "0) @unlink($f);"),
    (J, "return t.length > 2 ? '\\\\ufffd' : t;", "return t;"),
    (J, "steps: whole ? old.steps : got.steps", "steps: got.steps"),
    (J, "at !== 'about:srcdoc' && at !== 'about:blank' && pvHtml", "false"),
    ('js/penumbra_handover.js', "run('readwrite', clean)", "run('readwrite', function () { })"),
    (J, "pvRep === r.tok && pvDrawn === r.tok", "false"),
    (J, "return d.html.replace(/src=", "return d.html.replace(/zzz="),
    (J, "ticks: ticks, rep: rep ? rep.tok : '' }", "ticks: ticks }"),
    (J, "if (out.length) { warn.push(", "if (false) { warn.push("),
    (J, "if (!rep && !msg.text.trim())", "if (!msg.text.trim())"),
    (J, "            if (rep) { window.PenumbraHandover.drop(rep.tok)['catch'](function () { }); attach(''); drawSum(); }\n", ""),
    ('js/penumbra_handover.js', " && String(m.by).toLowerCase() === String(who).toLowerCase()", ""),
    (X, "to: to.length === 1 && to[0] === own ? [] : to", "to: to"),
    (X, "Math.min(bodyRows, all),", "all,"),
]


def mutants(app):
    stage, alive = tempfile.mkdtemp(prefix='pnb_buildlist_'), 0
    try:
        for d in ('', 'js', 'css'):
            os.makedirs(os.path.join(stage, d), exist_ok=True)
            for f in glob.glob(os.path.join(app, d, '*.*')):
                if os.path.isfile(f) and f.endswith(('.php', '.js', '.css')):
                    shutil.copy2(f, os.path.join(stage, d))
        shutil.copytree(os.path.join(app, 'help'), os.path.join(stage, 'help'))
        for i, (f, a, b) in enumerate(MUTANTS, 1):
            p = os.path.join(stage, *f.split('/'))
            was = open(p, 'rb').read()
            if was.count(a.encode()) != 1:
                print('mutant %d: the text is there %d times' % (i, was.count(a.encode())))
                alive += 1
                continue
            open(p, 'wb').write(was.replace(a.encode(), b.encode()))
            r = subprocess.run([sys.executable, '-I', os.path.abspath(__file__), '--app=' + stage], capture_output=True, timeout=400)
            open(p, 'wb').write(was)
            t = r.stdout.decode('utf-8', 'replace')
            alive += r.returncode == 0
            print('mutant %-2d %-32s %s' % (i, f, 'NOT SEEN' if r.returncode == 0 else t.strip().splitlines()[-1] if t.strip() else 'stopped'), flush=True)
    finally:
        shutil.rmtree(stage, ignore_errors=True)
    print('SUMMARY  mutants not seen=%d' % alive)
    return 1 if alive else 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    app = next((x[6:] for x in sys.argv[1:] if x.startswith('--app=')), LIVE)
    if '--mutants' in sys.argv:
        sys.exit(mutants(app))
    start0 = subprocess.Popen

    def production(a, **k):   # the server's own php.ini limits; the lab's PHP has no ini, and 8 MB is its default
        return start0(a[:2] + ['-d', 'post_max_size=64M', '-d', 'memory_limit=256M'] + a[2:] if a[0].endswith('php.exe') else a, **k)
    page.subprocess.Popen = production
    lab = page.Lab(app)
    page.subprocess.Popen = start0
    try:
        http(lab)
        edge(lab)
    finally:
        lab.stop()
    print('SUMMARY  pass=%d  fail=%d' % (len(page.PASS), len(page.FAIL)))
    sys.exit(1 if page.FAIL else 0)
