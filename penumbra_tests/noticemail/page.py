"""NOTICE BY EMAIL SUITE, the page part (2026-12-11, noticemail).

The app's own notice_email.php and system_notice.php on PHP's built-in server (lab_router.php), a made-up campus behind them (lab_db.php,
world.php) and a pretend mail server in front (lab_smtp.py): nothing here reaches Oracle, the campus mail relay or anybody's mailbox.

  1. over HTTP: the gate, the token, what a send checks before it files anything, who may carry it on, what mail leaves, the activity log
  2. in headless Edge: page_tests.js clicks through the page

usage: py -3 -I page.py --app=<dir> [--only=http|edge|none] [--first] [--keep] [--control]
  --first  the browser part ends at its first failure
  --keep   print the page's address and wait; with --only=none nothing is tested: a page to look at and click, with nobody real in it
The last line is "SUMMARY  pass=N  fail=M"; run.py says what N should be.
"""
import email
import email.policy
import glob
import http.cookiejar
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
import time
import urllib.parse
import urllib.request

HERE = os.path.dirname(os.path.abspath(__file__))
PHPDIR = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
sys.path.insert(0, os.path.join(PHPDIR, 'penumbra_tests', '_lib'))
import pnblift  # noqa: E402

EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
PASS, FAIL = [], []


def ok(name, cond, info=None):
    (PASS if cond else FAIL).append(name)
    if not cond:
        print('  FAIL  ' + name + ('' if info is None else '   got ' + json.dumps(info, ensure_ascii=False, default=str)[:700]))


def same(name, want, got):
    ok(name, want == got, got)


def port():
    s = socket.socket()
    s.bind(('127.0.0.1', 0))
    p = s.getsockname()[1]
    s.close()
    return p


class Lab:
    def __init__(self, app):
        self.app, self.procs = app, []
        self.out = tempfile.mkdtemp(prefix='pnb_noticemail_page_')
        self.mail = os.path.join(self.out, 'mail')
        os.makedirs(self.mail)
        smtp, web = port(), port()
        self.web = 'http://127.0.0.1:%d/' % web   # not localhost: that tries ::1 first, two seconds a request
        env = dict(os.environ, LAB_APP=app.replace('\\', '/'), LAB_OUT=self.out.replace('\\', '/'))
        quiet = {'stdin': subprocess.DEVNULL, 'stdout': subprocess.DEVNULL, 'stderr': subprocess.DEVNULL}   # stdin too: with --keep this waits on it, and a Python the page starts would wait for that
        self.procs.append(subprocess.Popen([sys.executable, '-I', os.path.join(HERE, 'lab_smtp.py'), str(smtp), self.mail], **quiet))
        # opcache off: with another php.exe of this PC already holding its shared memory, a second one can refuse to start (ASLR)
        self.procs.append(subprocess.Popen([os.path.join(PHPDIR, 'php.exe'), '-n', '-d', 'extension_dir=ext', '-d', 'extension=php_mbstring.dll', '-d', 'extension=php_pdo_sqlite.dll',
                                            '-d', 'opcache.enable=0', '-d', 'date.timezone=America/New_York', '-d', 'SMTP=127.0.0.1', '-d', 'smtp_port=%d' % smtp, '-d', 'session.save_path=' + self.out, '-d', 'sys_temp_dir=' + self.out,
                                            '-d', 'display_errors=1', '-d', 'html_errors=1', '-d', 'error_reporting=-1', '-d', 'log_errors=1', '-d', 'error_log=' + os.path.join(self.out, 'php.log'),
                                            '-S', '127.0.0.1:%d' % web, os.path.join(HERE, 'lab_router.php')], cwd=PHPDIR, env=env, **quiet))
        for p in (smtp, web):
            for _ in range(30):
                try:
                    socket.create_connection(('127.0.0.1', p), 1).close()
                    break
                except OSError:
                    time.sleep(.1)
            else:
                self.stop()
                raise SystemExit('the lab did not start')
        self.jar = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(http.cookiejar.CookieJar()))

    def flag(self, name, value=''):
        p = os.path.join(self.out, name)
        if value is None:
            if os.path.exists(p):
                os.remove(p)
        else:
            with open(p, 'w') as f:
                f.write(value)

    def ask(self, path, data=None):
        """(status, headers, text)"""
        r = urllib.request.Request(self.web + path, data=None if data is None else urllib.parse.urlencode(data).encode())
        try:
            with self.jar.open(r, timeout=60) as a:
                return a.status, a.headers, a.read().decode('utf-8', 'replace')
        except urllib.error.HTTPError as a:
            return a.code, a.headers, a.read().decode('utf-8', 'replace')

    def do(self, what, j=None, token=None):
        s, h, t = self.ask('notice_email.php', {'csrf': self.csrf if token is None else token, 'do': what, 'j': json.dumps(j or {})})
        try:
            return json.loads(t)
        except ValueError:
            return {'ok': None, 'status': s, 'text': t[:500]}

    def mails(self):
        """what the mail server took: [(envelope from, [envelope to], message)]"""
        o = []
        for f in sorted(glob.glob(os.path.join(self.mail, '*.eml'))):
            with open(f, 'rb') as h:
                env, msg = h.read().split(b'\r\n\r\n', 1)
            e = env.decode().split('\r\n')
            o.append((e[0], e[1:], email.message_from_bytes(msg, policy=email.policy.default)))
        return o

    def no_mail(self):
        for f in glob.glob(os.path.join(self.mail, '*.eml')):
            os.remove(f)

    def audit(self, clear=True):
        p, o = os.path.join(self.out, 'audit.txt'), []
        if os.path.exists(p):
            with open(p, encoding='utf-8') as f:
                o = [json.loads(x) for x in f if x.strip()]
            if clear:
                os.remove(p)
        return o

    def stop(self):
        for p in self.procs:
            p.kill()
            p.wait()
        for _ in range(20):   # Edge lets go of its profile a moment after it is ended
            shutil.rmtree(self.out, ignore_errors=True)
            if not os.path.exists(self.out):
                break
            time.sleep(.25)


def http_part(lab):
    print('1. Over HTTP')
    s, h, t = lab.ask('notice_email.php')
    lab.csrf = re.search(r'"csrf":"([a-f0-9]{32})"', t).group(1) if 'csrf' in t else ''
    ok('the page draws, with a token and no PHP message', s == 200 and lab.csrf != '' and not re.search(r'<b>(Warning|Deprecated|Notice|Fatal error)</b>', t), t[:300])
    if not lab.csrf:
        return
    ids = re.findall(r'\bid="([^"]+)"', t)
    same('no id twice', [], sorted({i for i in ids if ids.count(i) > 1}))
    s, h, t = lab.ask('system_notice.php')
    ok('the Notice page draws with its tabs and its button', s == 200 and 'id="nmMail"' in t and 'aria-label="Notice pages"' in t and not re.search(r'<b>(Warning|Deprecated|Notice|Fatal error)</b>', t), t[:300])

    step = {'do': 'add', 'who': 'people', 'vals': ['jdoe', 'bob']}
    to = [['jdoe', 'jane_doe@ncsu.edu'], ['bob', 'bob@ncsu.edu']]
    msg = {'subject': 'Down Friday', 'text': 'Hello **all**.\n.dot', 'look': 'warn', 'from': 'me', 'link': 'budget', 'label': ''}
    new = lambda c: c * 32
    start = lambda c, **o: lab.do('start', dict({'id': new(c), 'msg': msg, 'steps': [step], 'to': to}, **o))

    lab.flag('NOADMIN')
    for what in ('find', 'lists', 'jobs', 'start', 'test'):
        a = lab.do(what, {'steps': [step]})
        ok('not an admin: %s answers nothing but that' % what, a == {'ok': False, 'error': 'You are not signed in as an administrator any more. Reload the page.'}, a)
    same('...as refused', 403, lab.ask('notice_email.php', {'csrf': lab.csrf, 'do': 'find', 'j': '{}'})[0])
    s, h, t = lab.ask('notice_email.php')
    ok('not an admin: no page either', s == 403 and t == 'Admin access required.', t[:200])
    lab.flag('NOADMIN', None)
    lab.flag('USER', '')
    s, h, t = lab.ask('notice_email.php', {'csrf': lab.csrf, 'do': 'find', 'j': '{}'})
    ok('not signed in: the page is told to ask for it', s == 403 and h.get('X-Penumbra-Auth') == 'expired', (s, dict(h)))
    lab.flag('USER', None)
    for tok in ('', 'x' * 32):
        a = lab.do('start', {'id': new('9'), 'msg': msg, 'steps': [step], 'to': to}, tok)
        ok('without the token nothing is done', a.get('ok') is False and 'out of date' in a.get('error', ''), a)
    ok('an unknown request is refused', lab.do('zap').get('ok') is False)
    same('...and so far nothing was filed, mailed or logged', ([], [], []), (lab.do('jobs').get('jobs'), lab.mails(), lab.audit()))

    a = lab.do('find', {'steps': [step]})
    same('who the steps come to', (True, [['jdoe', 'jdoe', 'Jane Doe', 'jane_doe@ncsu.edu'], ['bob', 'bob', 'Bob Roe', 'bob@ncsu.edu']]), (a.get('ready'), [p[:4] for p in a.get('people', [])]))
    a = lab.do('lists')
    ok('what the pickers offer, the app\'s own colleges and connections named', a.get('ok') and [x[1][:11] for x in a['lists']['oucs'] if x[0] == '14'] == ['Engineering'] and ['fin', 'hr', 'ieprd', 'infoed', 'pins'] == sorted(x[0] for x in a['lists']['conns']) and all(a['lists'][k] for k in ('reports', 'tags', 'conns', 'tables', 'ptags', 'classes')),
       {k: v if not isinstance(v, list) else v[:3] for k, v in (a.get('lists') or {}).items()})
    a = lab.do('preview', {'msg': dict(msg, link='nosuch')})
    ok('the preview: the card, the From and Subject lines, and a button to no report', a.get('ok') and 'Down Friday' in a['html'] and a['from'] == 'Ada Min via Penumbra <no-reply@ncsu.edu>' and a['subject'] == '[Penumbra] Down Friday' and a['why'] == ['No report has the ID nosuch.'], a)

    for name, o, word in (('no subject', {'msg': dict(msg, subject=' ')}, 'Write a subject'), ('no message', {'msg': dict(msg, text='')}, 'Write the message'), ('a button to no report', {'msg': dict(msg, link='nosuch')}, 'No report has the ID'),
                          ('a button to a script', {'msg': dict(msg, link='javascript:x')}, 'The button needs'), ('nobody', {'to': []}, 'Nobody is on the list'), ('a step that still waits', {'steps': [step, {'do': 'keep', 'who': 'dir', 'of': 'ouc'}]}, 'not finished'),
                          ('a step it does not know', {'steps': [{'who': 'zap'}]}, 'not finished'), ('2,001 people', {'to': [['u%d' % i, 'u%d@ncsu.edu' % i] for i in range(2001)]}, 'at most 2,000'), ('an id of another shape', {'id': '../x'}, 'out of date'),
                          ('a person of another shape', {'to': to + [['cat']]}, 'out of date'), ('a person with no address', {'to': to + [['cat', None]]}, 'out of date')):
        a = start('8', **o)
        ok('a send is refused with %s' % name, a.get('ok') is False and word in a.get('error', ''), a)
    for name, t2 in (('an address that is not the directory\'s', [['jdoe', 'evil@x.org']]), ('somebody else\'s address', [['jdoe', 'bob@ncsu.edu']]), ('no address', [['jdoe', '']]), ('an account of the app\'s own', [['scheduler', 'scheduler@ncsu.edu']]),
                     ('an OUC', [['14', 'jane_doe@ncsu.edu']])):
        a = start('8', to=to + t2 if t2[0][0] != 'jdoe' else t2)
        ok('...and with %s: the page is to read its list again' % name, a.get('ok') is False and a.get('again') == 1 and 'nothing was sent' in a.get('error', ''), a)
    lab.flag('MOVED')
    a = start('8')
    ok('...and when an address changed since the list was drawn', a.get('again') == 1 and 'jdoe' in a.get('error', ''), a)
    lab.flag('MOVED', None)
    lab.flag('DBDOWN')
    a = start('8')
    ok('...and while the directory cannot be read', a.get('ok') is False and 'did not answer' in a.get('error', ''), a)
    lab.flag('DBDOWN', None)
    lab.flag('NOLOG')
    a = start('8')
    ok('...and while the activity log cannot be written: no mass mail without its row', a.get('ok') is False and 'activity log' in a.get('error', ''), a)
    lab.flag('NOLOG', None)
    same('none of that was filed, mailed or logged', ([], [], []), (lab.do('jobs').get('jobs'), lab.mails(), lab.audit()))

    a = start('a')
    same('filed: two people, none sent yet', (True, 2, 2, 0, True), (a.get('ok'), a['job']['n'], a['job']['left'], a['job']['sent'], a['job']['mine']))
    b = start('a', to=to[:1])
    same('the same press again is the same send', (2, 1), (b['job']['n'], len(lab.do('jobs')['jobs'])))
    same('filing it mails nobody', [], lab.mails())
    lab.flag('USER', 'owner2')
    a = lab.do('step', {'id': new('a')})
    ok('another admin cannot carry it on', a.get('ok') is False and 'Only adm' in a.get('error', ''), a)
    a = lab.do('stop', {'id': new('a')})
    ok('...but can stop it', a.get('ok') and a['job']['stopped'] and not a['job']['mine'], a)
    a = lab.do('stop', {'id': new('a'), 'go': 1})
    ok('...and not start it again', a.get('ok') is False, a)
    lab.flag('USER', None)
    a = lab.do('step', {'id': new('a')})
    same('stopped, it sends nothing', (True, 0, []), (a['job']['stopped'], a['job']['sent'], lab.mails()))
    lab.do('stop', {'id': new('a'), 'go': 1})
    a = lab.do('step', {'id': new('a')})
    same('its sender lets it go on', (2, 0, True), (a['job']['sent'], a['job']['left'], a['job']['done']))
    m = lab.mails()
    same('one message each, to that person alone', [['RCPT TO:<jane_doe@ncsu.edu>'], ['RCPT TO:<bob@ncsu.edu>']], [x[1] for x in m])
    same('...the To line too', ['jane_doe@ncsu.edu', 'bob@ncsu.edu'], [x[2]['To'] for x in m])
    g = m[0][2]
    same('from the app\'s own address, with the sender\'s name; answers go to the sender', ('MAIL FROM:<no-reply@ncsu.edu>', 'Ada Min via Penumbra <no-reply@ncsu.edu>', 'adm@ncsu.edu', '[Penumbra] Down Friday'),
         (m[0][0], str(g['From']).replace('"', ''), str(g['Reply-To']), str(g['Subject'])))
    same('a text part and a card', ['text/plain', 'text/html'], [p.get_content_type() for p in g.iter_parts()])
    ok('...and each reads whole, a line with a dot in front included', '\n.dot' in g.get_body(('plain',)).get_content().replace('\r', '') and '<strong>all</strong>' in g.get_body(('html',)).get_content() and '</html>' in g.get_body(('html',)).get_content(), g.get_body(('plain',)).get_content())
    ok('each has its own Message-ID', len({str(x[2]['Message-ID']) for x in m}) == 2)
    u = lab.audit()
    same('the activity log: who sent it, that it was stopped, how it ended', [('NOTICE_EMAIL', 'Notice email started, to 2 people: Down Friday'), ('NOTICE_EMAIL', 'Notice email stopped with 2 people to go: Down Friday'), ('NOTICE_EMAIL', 'Notice email finished, 2 of 2 people: Down Friday')], [(x[1], x[4]) for x in u])
    d = json.loads(u[0][3]) if u else {}
    same('...the list, the steps and the message with it', (['jdoe', 'bob'], 'Hello **all**.\n.dot', 'people'), (d.get('to'), d.get('message'), (d.get('steps') or [{}])[0].get('who')))
    lab.do('step', {'id': new('a')})
    same('asked again, a finished send does nothing', (2, 0), (len(lab.mails()), len(lab.audit())))

    lab.no_mail()
    time.sleep(1.1)   # the two sends in different seconds, as in life
    a = start('b', steps=[{'do': 'add', 'who': 'people', 'vals': ['refuse5', 'bob']}], to=[['gquist5', 'refuse5@ncsu.edu'], ['bob', 'bob@ncsu.edu']])
    a = lab.do('step', {'id': new('b')})
    ok('an address the mail server refuses: named with its reason, the others get it', a.get('ok') and a['job']['sent'] == 1 and a['job']['refused'] == 1 and a['job']['no'][0][0] == 'refuse5@ncsu.edu' and '550' in a['job']['no'][0][1] and len(lab.mails()) == 1, a)
    same('...and it is on the error list', ['NOTICE_EMAIL', 'NOTICE_EMAIL', 'EMAIL_FAIL'], [x[1] for x in lab.audit()])
    lab.no_mail()
    a = lab.do('test', {'msg': msg, 'to': 'bob@ncsu.edu'})
    m = lab.mails()
    same('a test goes to whoever asks, whatever else is posted, and says it is one', (True, 'adm@ncsu.edu', [['RCPT TO:<adm@ncsu.edu>']], 'Test: [Penumbra] Down Friday', []), (a.get('ok'), a.get('to'), [x[1] for x in m], str(m[0][2]['Subject']) if m else '', lab.audit()))
    a = lab.do('jobs')
    same('what was sent before, newest first, without the messages', (['b', 'a'], False), ([x['id'][0] for x in a['jobs']], any('msg' in x for x in a['jobs'])))
    a = lab.do('job', {'id': new('a')})
    same('one of them to use again: its message and its steps', ('budget', ['jdoe', 'bob']), (a['job']['msg']['link'], a['job']['steps'][0]['vals']))
    lab.no_mail()
    lab.flag('mail/DOWN')
    start('c')
    a = lab.do('step', {'id': new('c')})['job']
    same('the mail server is away: nobody is given up, and why is said', (0, 2, False, 0, 'SMTP server response: 421 4.3.2 not taking mail now'), (a['sent'], a['left'], a['done'], a['refused'], a['down']))
    lab.flag('mail/DOWN', None)
    lab.do('stop', {'id': new('c'), 'go': 1})
    a = lab.do('step', {'id': new('c')})['job']
    same('...and when it is back both get it, once', (2, 0, True, '', 2), (a['sent'], a['left'], a['done'], a['down'], len(lab.mails())))
    same('...with one row in the activity log that it started and one that it ended', ['Notice email started, to 2 people: Down Friday', 'Notice email finished, 2 of 2 people: Down Friday'], [x[4] for x in lab.audit()])
    lab.no_mail()
    lab.audit()
    kept = lambda c, kind: os.path.join(lab.out, 'penumbra_notice_mail', new(c) + '.' + kind)
    began, ended = 'Notice email started, to 2 people: Down Friday', 'Notice email finished, 2 of 2 people: Down Friday'
    start('d')
    same('the activity log has its row before anything goes', [began], [x[4] for x in lab.audit()])
    os.remove(kept('d', 'told'))   # the request that filed it was cut off before the row was written
    lab.flag('NOLOG')
    a = lab.do('step', {'id': new('d')})
    ok('without that row it does not go', a.get('ok') is False and 'activity log' in a.get('error', '') and not lab.mails(), a)
    lab.flag('NOLOG', None)
    a = start('d')
    same('...the same press again writes it', (True, 2, [began]), (a.get('ok'), a['job']['left'], [x[4] for x in lab.audit()]))
    os.remove(kept('d', 'told'))
    a = lab.do('step', {'id': new('d')})['job']
    same('...and so does carrying it on, first', (2, True, [began, ended]), (a['sent'], a['done'], [x[4] for x in lab.audit()]))
    with open(kept('d', 'log'), 'w', newline='') as f:   # it broke off after the last message, and that one was put off
        f.write('> 0\n+ 0\n> 1\n- 1 SMTP server response: 451 4.7.1 try again later\n')
    lab.no_mail()
    a = [x for x in lab.do('jobs')['jobs'] if x['id'] == new('d')][0]
    same('a send that broke off after its last message is not done', (0, False, 1), (a['left'], a['done'], a['refused']))
    a = lab.do('step', {'id': new('d')})['job']
    same('...finishing it sends nothing: who was put off waits', (1, False, 0, 'SMTP server response: 451 4.7.1 try again later', 0), (a['left'], a['done'], a['refused'], a['down'], len(lab.mails())))
    a = lab.do('step', {'id': new('d')})['job']
    same('...and then gets it, alone', (2, True, [['RCPT TO:<bob@ncsu.edu>']], [ended]), (a['sent'], a['done'], [x[1] for x in lab.mails()], [x[4] for x in lab.audit()]))
    ok('one that is not there', lab.do('job', {'id': new('7')}).get('ok') is False and lab.do('step', {'id': '../../x'}).get('ok') is False)
    log = open(os.path.join(lab.out, 'php.log'), encoding='utf-8', errors='replace').read() if os.path.exists(os.path.join(lab.out, 'php.log')) else ''
    same('PHP had nothing to complain about', [], [x for x in log.splitlines() if re.search(r'PHP (Warning|Deprecated|Notice|Fatal|Parse)', x)][:5])


def edge_part(lab, first=False):
    print('2. In a browser')
    js = os.path.join(lab.app, 'js', 'penumbra_notice_email.js')
    cases = [(w, o, v) for w, o in (('people', ''), ('dir', 'ouc'), ('dir', 'tag'), ('dir', 'class'), ('dir', 'title'), ('visited', 'report'), ('visited', 'tag'), ('visited', 'conn'), ('visited', 'table'), ('grant', 'table'))
             for v in (' Jane  Doe <JDoe@NCSU.edu> ', 'x@Duke.edu', '14', '1401', '140', 'FIN: ledger', 'a:b:c', 'Ori_*', 'finance', '', '<>', 'a b')]
    with tempfile.NamedTemporaryFile('w', suffix='.php', delete=False, encoding='utf-8') as f:
        f.write("<?php require $argv[1]; $o = array(); foreach (json_decode(file_get_contents('php://stdin'), true) as $c) { $s = penumbraAudienceClean(array(array('who' => $c[0], 'of' => $c[1], 'vals' => array($c[2])))); $o[] = isset($s[0]['vals'][0]) ? $s[0]['vals'][0] : ''; }"
                " $n = array(); foreach (penumbraAudienceKinds() as $w => $k) foreach ($k['of'] ? array_keys($k['of']) : array('') as $of) $n[] = array($w, $of, penumbraAudienceNeedsValues($w, $of)); echo json_encode(array('norm' => $o, 'needs' => $n));")
    r = subprocess.run([os.path.join(PHPDIR, 'php.exe'), '-n', '-d', 'extension_dir=ext', '-d', 'extension=php_mbstring.dll', f.name, os.path.join(lab.app, 'penumbra_audience.php')], input=json.dumps(cases).encode(), capture_output=True, timeout=60, cwd=PHPDIR)
    os.remove(f.name)
    server = json.loads(r.stdout.decode('utf-8', 'replace'))
    with open(os.path.join(HERE, 'page_tests.js'), encoding='utf-8') as f:
        test = f.read()
    with open(os.path.join(lab.out, 'test.js'), 'w', encoding='utf-8', newline='') as f:
        f.write('window.__PARITY = { first: ' + json.dumps(first) + ', cases: ' + json.dumps(cases) + ', norm: ' + json.dumps(server['norm']) + ', needs: ' + json.dumps(server['needs']) + ',\n' +
                pnblift.lift_file(js, 'norm').strip().replace('function norm', 'fnNorm: function', 1) + ',\n' + pnblift.lift_file(js, 'needsVals').strip().replace('function needsVals', 'fnNeeds: function', 1) + '};\n' + test)
    for p, js in (('notice_email.php', 'js/penumbra_notice_email.js'), ('system_notice.php', 'id="nmMail"')):   # a page that does not draw would be waited for in vain
        c, _, h = lab.ask(p)
        if c != 200 or js not in h or '</html>' not in h:
            ok('%s is drawn to its end' % p, False, [c, h[-300:]])
            return
    prof, out = os.path.join(lab.out, 'edge'), os.path.join(lab.out, 'out.json')
    lab.no_mail()
    e = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--remote-debugging-port=0', '--user-data-dir=' + prof, '--window-size=1400,1000', lab.web + 'notice_email.php'],
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        end = time.time() + 240
        while time.time() < end and not os.path.exists(out):
            time.sleep(.2)
    finally:
        subprocess.run(['taskkill', '/F', '/T', '/PID', str(e.pid)], capture_output=True)
        e.wait()
        time.sleep(.5)
    if not os.path.exists(out):
        ok('the page tests ran to their end', False, 'no answer in 240 s')
        return
    with open(out, encoding='utf-8') as f:
        got = json.load(f)
    for x in got['R']:
        ok(x['name'], x['ok'], x.get('info'))
    same('the page tests ran to their end', True, got.get('end'))
    # (the browser's own word about the admin pages' fade between pages, when a page is left early)
    same('no script errors on either page', [], [x for x in got.get('errs') or [] if 'ViewTransition' not in x and 'Transition was' not in x])
    same('the messages that left: one to each person sent to, the test to its sender', got.get('mailed'), len(lab.mails()))


def main(argv):
    a = dict(x[2:].split('=', 1) if '=' in x else (x[2:], '1') for x in argv if x.startswith('--'))
    if not a.get('app'):
        raise SystemExit('--app=<dir> is required')
    lab = Lab(a['app'])
    try:
        if a.get('only') in (None, 'http'):
            http_part(lab)
        if a.get('only') in (None, 'edge'):
            edge_part(lab, 'first' in a)
    finally:
        if 'keep' in a:
            print('kept: ' + lab.out + '  ' + lab.web + 'notice_email.php', flush=True)
            input('Enter to stop')
        lab.stop()
    if 'control' in a:
        ok('CONTROL: this one fails', False)
    print('SUMMARY  pass=%d  fail=%d' % (len(PASS), len(FAIL)))
    return 1 if FAIL else 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.exit(main(sys.argv[1:]))
