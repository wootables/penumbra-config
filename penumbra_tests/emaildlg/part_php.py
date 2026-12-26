"""share.php itself, whole, one PHP process a request (share_req.php): its includes, its CSRF check and mail() are taken out of a
temporary copy, so no database is asked and nothing is sent. Send once (the claim file), who it is from, the limits the dialog
asks for, refused addresses, the splitter against the same cases as the page's (split_cases.json), and the size the page weighs a
body at against the size share.php does. Called by run.py."""
import base64
import concurrent.futures
import json
import os
import quopri
import re
import shutil
import subprocess
import sys
import tempfile
import time

import pnblift

HERE = os.path.dirname(os.path.abspath(__file__))
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
SHIB = {'HTTP_SHIB_GIVENNAME': 'Jane', 'HTTP_SHIB_SN': 'Doe', 'HTTP_SHIB_MAIL': 'jdoe@ncsu.edu'}
# (2026-12-21, sgmem) the hand-written bodies of guard_prep.php the pre-pass is to refuse: too irregular to check
PREP_REFUSED = ['<select>x<td a=1>y</select>z', '<select><div>x</div></select>y', '<svg><b>x</b></svg>y',
                '<svg><foreignObject><div>x</div></foreignObject></svg>y', '<template><td>x</td></template>y']


def read(p):
    with open(p, encoding='utf-8', newline='') as f:
        return f.read()


def once(text, old, new):
    if text.count(old) != 1:
        raise ValueError('share.php: found %d times: %s' % (text.count(old), old))
    return text.replace(old, new)


def run(app, m, share=None, guard=None):
    """[(name, ok, info)]; m: main.js's text (f_wire); share: share.php's text (a mutant's), else the folder's own; guard:
    share_guard.php's text (a mutant's, 2026-12-21 sgmem), else the folder's own"""
    rows = []

    def ok(name, cond, info=None):
        rows.append((name, bool(cond), info))

    work = tempfile.mkdtemp(prefix='pnb_emaildlg_php_')
    s = share if share is not None else read(os.path.join(app, 'share.php'))
    s = once(s, "require_once 'db_connection.php';", '')
    s = re.sub(r"(?m)^require_once 'penumbra_health\.php';[^\r\n]*", '', s, count=1)
    s = re.sub(r'(?m)^penumbraCsrfGuard\(\);[^\r\n]*', '', s, count=1)
    s = once(s, 'if (mail($to, ', 'if (zz_mail($to, ')
    s = once(s, 'if (mail($oneRecipient, ', 'if (zz_mail($oneRecipient, ')
    if re.search(r'(?<![\w$>])mail\(\$', s):
        raise ValueError('share.php: a mail() call this suite does not know')
    texts = {}   # folder: a share.php of its own
    claims = set()
    quotas = set()   # (2026-12-20, suitefix) secaudit2's hourly claims: a folder in %TEMP% per copy of share.php
    n = [0]

    def request(folder='a', **q):
        """one request; folder: its own copy of share.php, so its own claims"""
        d = os.path.join(work, folder)
        if not os.path.isdir(d):
            os.makedirs(d, exist_ok=True)
            with open(os.path.join(d, 'share.php'), 'w', encoding='utf-8', newline='') as f:
                f.write(texts.get(folder, s))
            shutil.copy(os.path.join(app, 'share_limits.php'), d)
            # (2026-12-20, suitefix) secaudit2 (c71c619): share.php requires share_guard.php beside it (the HTML rebuild,
            # the attachment types, the hourly claim, inside / outside). A build from before it has none, and its share.php
            # does not ask for it.
            if guard is not None:
                with open(os.path.join(d, 'share_guard.php'), 'w', encoding='utf-8', newline='') as f:
                    f.write(guard)
            elif os.path.isfile(os.path.join(app, 'share_guard.php')):
                shutil.copy(os.path.join(app, 'share_guard.php'), d)
        n[0] += 1
        rp = os.path.join(d, 'req%d_%d.json' % (n[0], time.time_ns() % 1000000))
        q.setdefault('server', SHIB)
        # (2026-12-20, suitefix) secaudit2: only an admin may email outside ncsu.edu, and these addresses (a@x.edu ...) are
        # outside it, so the requests are an admin's unless they say otherwise (f_inside: anyone else)
        q.setdefault('admin', True)
        with open(rp, 'w', encoding='utf-8') as f:
            json.dump(q, f)
        r = subprocess.run([PHP, '-n', os.path.join(HERE, 'share_req.php'), os.path.join(d, 'share.php'), rp], capture_output=True, timeout=120)
        out = r.stdout.decode('utf-8', 'replace').strip()
        try:
            a = json.loads(out.splitlines()[-1])
        except Exception:
            return {'code': 0, 'body': {}, 'raw': (out + r.stderr.decode('utf-8', 'replace'))[:800], 'mails': [], 'audit': [], 'claim': None, 'php': ['no answer'], 'fatal': None}
        try:
            a['body'] = json.loads(a['body'])
        except Exception:
            a['raw'], a['body'] = a['body'], {}
        if a.get('claim'):
            claims.add(os.path.dirname(a['claim']))
        if a.get('quota'):
            quotas.add(os.path.dirname(a['quota']))
        return a

    def post(to='a@x.edu', sid='tok-12345678.aaaa', **more):
        p = {'email': to, 'subject': 'Monthly report', 'html_content': '<!DOCTYPE html><html><body class="x"><p>Body here</p></body></html>', 'attachments': '[]', 'show_recipients': '0'}
        if sid is not None:
            p['send_id'] = sid
        p.update(more)
        return p

    def html(mail):
        part = mail['message'].split('Content-Transfer-Encoding: quoted-printable', 1)[1]
        part = re.split(r'\r\n--PHP-', part, maxsplit=1)[0]
        return quopri.decodestring(part.encode('utf-8', 'surrogateescape')).decode('utf-8', 'replace').strip()

    quiet = []   # what PHP itself said on any request

    def note(*answers):
        quiet.extend(str(a.get('php')) + ' ' + str(a.get('fatal')) for a in answers if a.get('php') or a.get('fatal'))

    # ---- one email, then the same one again
    def f_once():
        a = request('once', post=post())
        b = request('once', post=post())
        c = request('once', post=post(sid='tok-12345678.bbbb'))
        d = request('once', post=post(), user='other')
        e = request('once', post=post(), used=30)
        g = request('once', post=post(sid='tok-99999999.cccc'), used=30)
        note(a, b, c, d, e, g)
        ok('send once: the first goes', a['code'] == 200 and a['body'].get('sent') == 1 and a['body'].get('sent_to') == ['a@x.edu'] and len(a['mails']) == 1 and len(a['audit']) == 1, a)
        ok('send once: the same email again is answered 409 with who has it, and nothing is sent or counted',
           b['code'] == 409 and b['body'].get('duplicate') == 'sent' and b['body'].get('sent') == 1 and b['body'].get('sent_to') == ['a@x.edu']
           and b['body'].get('failed') == [] and not b['mails'] and not b['audit'] and re.search(r'already went to 1 person at \d+:\d\d [AP]M\. Nothing was sent again\.', b['body'].get('error', '')), b)
        ok('send once: a changed email (another id) goes; so does another person\'s with the same id', c['code'] == 200 and len(c['mails']) == 1 and d['code'] == 200 and len(d['mails']) == 1, [c['code'], d['code']])
        ok('send once: a repeat is answered ahead of the hourly limit; a new email is refused by it', e['code'] == 409 and e['body'].get('duplicate') == 'sent' and g['code'] == 429 and not g['mails'], [e['code'], g['code'], g['body']])

    # ---- a claim being sent, and one whose request died
    def f_state():
        a = request('state', post=post())
        cf = a['claim']
        with open(cf, 'w', encoding='utf-8') as f:
            json.dump({'state': 'sending', 't': int(time.time()) - 20}, f)
        b = request('state', post=post())
        with open(cf, 'w', encoding='utf-8') as f:
            json.dump({'state': 'sending', 't': int(time.time()) - 320}, f)
        c = request('state', post=post())
        with open(cf, 'w', encoding='utf-8') as f:
            pass   # made, not written yet
        d = request('state', post=post())
        note(a, b, c, d)
        ok('claim: under 300 s it is still being sent', b['code'] == 409 and b['body'].get('duplicate') == 'sending' and not b['mails'], b)
        ok('claim: after 300 s nobody knows: it may have gone out', c['code'] == 409 and c['body'].get('duplicate') == 'unknown' and 'may have gone out' in c['body'].get('error', '') and not c['mails'], c)
        ok('claim: a file made but not written yet reads as being sent', d['code'] == 409 and d['body'].get('duplicate') == 'sending' and not d['mails'], d)

    # ---- two requests at the same moment
    def f_race():
        request('race', post=post(sid='tok-warm0001.aaaa'))   # makes the folder
        p = {'post': post(sid='tok-race0001.aaaa'), 'slow_ms': 1500, 'hold_until': time.time() + 5}   # all past the first look, then at once
        with concurrent.futures.ThreadPoolExecutor(4) as ex:
            got = list(ex.map(lambda i: request('race', **dict(p)), range(4)))
        note(*got)
        went = [g for g in got if g['code'] == 200 and len(g['mails']) == 1]
        told = [g for g in got if g['code'] == 409 and g['body'].get('duplicate') in ('sending', 'sent') and not g['mails']]
        ok('claim: of four identical requests at once exactly one sends', len(went) == 1 and len(told) == 3, [(g['code'], g['body'].get('duplicate'), len(g['mails'])) for g in got])

    # ---- a refused address
    def f_refused():
        a = request('ref', post=post('a@x.edu; bad@x.edu', 'tok-ref00001.aaaa'), refuse=['bad@x.edu'])
        b = request('ref', post=post('a@x.edu; bad@x.edu', 'tok-ref00001.aaaa'))
        c = request('ref', post=post('bad@x.edu', 'tok-ref00002.aaaa'), refuse=['bad@x.edu'])
        d = request('ref', post=post('bad@x.edu', 'tok-ref00002.aaaa'))
        note(a, b, c, d)
        ok('refused: the rest get it; who did not, and why, comes back', a['code'] == 207 and a['body'].get('sent_to') == ['a@x.edu'] and a['body'].get('failed') == ['bad@x.edu']
           and a['body'].get('failed_why') == {'bad@x.edu': 'the mail server said: <bad@x.edu>: Recipient address rejected: User unknown in local recipient table'}, a['body'])
        ok('refused: a repeat says so again and names the refused address', b['code'] == 409 and b['body'].get('duplicate') == 'sent' and b['body'].get('failed') == ['bad@x.edu'] and not b['mails'], b)
        ok('refused by all: 500, one row a failed address, and the same email can be tried again', c['code'] == 500 and c['body'].get('failed') == ['bad@x.edu'] and [x[0] for x in c['audit']] == ['EMAIL_FAIL'] and d['code'] == 200 and len(d['mails']) == 1, [c, d['code']])

    # ---- who it is from
    def f_from():
        a = request('from', post=post(sid='tok-from0001.aaaa'))
        h, body = (a['mails'][0]['headers'], html(a['mails'][0])) if a['mails'] else ('', '')
        ok('from: "Jane Doe via Penumbra" on our own address, replies to the sender', 'From: "Jane Doe via Penumbra" <no-reply@ncsu.edu>\r\n' in h and '\r\nReply-To: jdoe@ncsu.edu\r\n' in h, h)
        # (2026-12-20, suitefix) secaudit2: the posted HTML is parsed and rebuilt (its <!DOCTYPE>, <html> and <body> go) and
        # mailed in a box of the server's own, between the server's "sent you this" line and its footer
        ok('from: the body opens with who sent it, then what was posted, rebuilt, in a box of the server\'s own, and ends with where replies go',
           re.fullmatch(r'<div [^>]*>Jane Doe \(jdoe@ncsu\.edu\) sent you this from Penumbra Reports\.</div><div style="overflow-x:visible;overflow-y:clip;"><p>Body here</p>'
                        r'<div style="clear:both;"></div></div><div [^>]*>[^<]*(?:<br>[^<]*)*Replies go to Jane Doe \(jdoe@ncsu\.edu\)\.</div>', body)
           and 'unmonitored' not in body, body)
        b = request('from', post=post(sid='tok-from0002.aaaa'), server={'HTTP_SHIB_GIVENNAME': 'Zoë "Z"\r\nBcc: x@y.z', 'HTTP_SHIB_SN': '<Müller-Hohenstein>, Jr\\', 'HTTP_SHIB_MAIL': 'zmuller@ncsu.edu'})
        hb = b['mails'][0]['headers'] if b['mails'] else ''
        line = hb.split('\r\n')[0]
        words = re.findall(r'=\?UTF-8\?B\?([A-Za-z0-9+/=]+)\?=', line)
        name = ''.join(base64.b64decode(w).decode('utf-8') for w in words)
        ok('from: a name outside ASCII is encoded whole, on one line; quotes, brackets and line breaks are gone, so it adds no header', line.startswith('From: =?UTF-8?B?') and line.endswith('?= <no-reply@ncsu.edu>')
           and name == 'Zoë Z Bcc: x@y.z Müller-Hohenstein, Jr via Penumbra' and len(words) == 2 and all(len(w) + 12 <= 75 for w in words) and '\r\nBcc' not in hb and hb.split('\r\n')[1] == 'Reply-To: zmuller@ncsu.edu', [line, name, hb])
        c = request('from', post=post(sid='tok-from0003.aaaa'), server={}, user='svc')
        hc, bc = (c['mails'][0]['headers'], html(c['mails'][0])) if c['mails'] else ('', '')
        ok('from: no name known: the plain From, the address still named', 'From: Penumbra Reports <no-reply@ncsu.edu>\r\n' in hc and 'svc (svc@ncsu.edu) sent you this from Penumbra Reports.' in bc, [hc, bc[:200]])
        note(a, b, c)

    # ---- what the dialog asks for before it builds anything
    def f_quota():
        a = request('quota', post={'quota_only': '1'}, used=28, next_s=1200)
        b = request('quota', post={'quota_only': '1'}, used=30, next_s=1199, config={'mta_max_message_bytes': 5000000})
        c = request('quota', post={'quota_only': '1'}, db_down=True)
        note(a, b, c)
        ok('limits: what is used, the limits, and when the next one is free only once none is left', a['code'] == 200 and a['body'] == {'status': 'ok', 'used': 28, 'limit': 30, 'max_recipients': 50, 'max_message_bytes': 9728000, 'next_free_in_s': 0}
           and b['body'].get('next_free_in_s') == 1199 and b['body'].get('max_message_bytes') == 5000000 and not a['mails'] and not a['audit'], [a['body'], b['body']])
        # (2026-12-20, suitefix) secaudit2: a count that fails is no answer (503), which the dialog reads as none; it used to
        # read as none used
        ok('limits: a count that fails is a 503, not none used', c['code'] == 503 and 'could not be counted' in str(c['body'].get('error'))
           and 'used' not in c['body'] and not c['mails'], [c['code'], c['body']])

    # ---- (2026-12-20, suitefix) secaudit2 (c71c619): outside NC State, admins only. ncsu.edu and its subdomains are NC State's;
    # a look-alike (evil-ncsu.edu) is not. A refused email is refused whole, before anything is built, claimed or sent.
    def f_inside():
        a = request('inside', post=post('a@x.edu; b@ncsu.edu; c@evil-ncsu.edu', 'tok-ins00001.aaaa'), admin=False)
        b = request('inside', post=post('b@ncsu.edu; d@cals.ncsu.edu', 'tok-ins00002.aaaa'), admin=False)
        c = request('inside', post=post('a@x.edu', 'tok-ins00003.aaaa'))
        note(a, b, c)
        err = str(a['body'].get('error'))
        ok('outside ncsu.edu: anyone but an admin is refused (403), the outside addresses named, nothing sent, claimed or written down',
           a['code'] == 403 and sorted(a['body'].get('outside') or []) == ['a@x.edu', 'c@evil-ncsu.edu'] and 'Only Penumbra admins' in err
           and 'addressed to 2: ' in err and not a['mails'] and not a['audit'] and not (a['claim'] and os.path.exists(a['claim'])),
           [a['code'], a['body'], len(a['mails']), a['audit']])
        ok('outside ncsu.edu: ...anyone may send to ncsu.edu and its subdomains; an admin may send outside',
           b['code'] == 200 and sorted(x['to'] for x in b['mails']) == ['b@ncsu.edu', 'd@cals.ncsu.edu'] and c['code'] == 200 and len(c['mails']) == 1,
           [[b['code'], [x['to'] for x in b['mails']], b['body']], [c['code'], len(c['mails'])]])

    # ---- an old page, a strange id, a store that cannot be made
    def f_without():
        a = request('none', post=post(sid=None))
        b = request('none', post=post(sid=None))
        c = request('none', post=post(sid='../../x'))
        note(a, b, c)
        ok('no id (an old page) or a strange one: sent as before, nothing claimed', all(x['code'] == 200 and len(x['mails']) == 1 and not x['claim'] for x in (a, b, c)), [(x['code'], x['claim']) for x in (a, b, c)])
        d = request('blocked', post=post(sid='tok-blkd0001.aaaa'))
        folder = os.path.dirname(d['claim']) if d['claim'] else ''
        good = False
        if folder and os.path.basename(folder).startswith('penumbra_share_claims_') and os.path.isdir(folder):
            shutil.rmtree(folder)
            with open(folder, 'w') as f:
                f.write('in the way')
            e1 = request('blocked', post=post(sid='tok-blkd0002.aaaa'))
            e2 = request('blocked', post=post(sid='tok-blkd0002.aaaa'))
            os.remove(folder)
            note(d, e1, e2)
            good = e1['code'] == 200 and e2['code'] == 200 and len(e1['mails']) == 1 and len(e2['mails']) == 1
        ok('a claim store that cannot be made never stops an email', good, d)

    # ---- one message for everyone, and the splitter
    def f_split():
        a = request('split', post=post('a@x.edu; b@y.edu', 'tok-show0001.aaaa', show_recipients='1'))
        b = request('split', post=post('a@x.edu; b@y.edu', 'tok-show0002.aaaa'))
        note(a, b)
        ok('recipients: one shared message when they may see each other, else one each', [x['to'] for x in a['mails']] == ['a@x.edu, b@y.edu'] and [x['to'] for x in b['mails']] == ['a@x.edu', 'b@y.edu'], [[x['to'] for x in a['mails']], [x['to'] for x in b['mails']]])
        with open(os.path.join(HERE, 'split_cases.json'), encoding='utf-8') as f:
            cases = [c for c in json.load(f) if len(c) == 2]
        bad = []

        def one(c):
            r = request('split', post=post(c[0], None))
            want = [(re.search(r'<([^<>]+)>\s*$', t).group(1) if '<' in t else t) for t in c[1]]
            got = [x['to'] for x in r['mails']]
            return None if got == want and (want or r['code'] == 400) else [c[0], want, got, r['code'], r['body']]
        with concurrent.futures.ThreadPoolExecutor(4) as ex:
            bad = [x for x in ex.map(one, cases) if x]
        ok('splitter: the same people as on the page for every case in split_cases.json (%d)' % len(cases), not bad, bad)

    # ---- (emailnine) the size of a body as the page weighs it (_pnbEmailWire), against PHP's own encoding and share.php's limit
    def f_wire():
        limit = 1120000
        cell = '<td style="font-family:Arial,sans-serif;font-size:12px;color:#1f2937;padding:4px 8px;border-bottom:1px solid #e5e7eb">Grant %d, Université – $1,204.50</td>'
        texts = {'plain text': 'The quick brown fox. ' * 400, 'a table': ''.join(cell % i for i in range(200)), 'only =': '=' * 5000, 'two bytes': 'é' * 5000,
                 'three bytes': '–' * 5000, 'four bytes': '\U0001f4c8' * 3000, 'control characters': '\t\n\x7f' * 3000,
                 'lines cut short by long characters': ('x' * 64 + '\U0001f4c8' + 'x' * 3) * 800, 'a bit of all': 'a=é–\U0001f4c8\n b' * 1500}
        d = os.path.join(work, 'wirefiles')
        os.makedirs(d, exist_ok=True)
        with open(os.path.join(d, 'w.php'), 'w', encoding='utf-8') as f:
            f.write("<?php echo json_encode(array_map(function ($s) { return strlen(quoted_printable_encode($s)); }, json_decode(file_get_contents($argv[1]), true)));")
        with open(os.path.join(d, 't.json'), 'w', encoding='utf-8') as f:
            json.dump(texts, f)
        php = json.loads(subprocess.run([PHP, '-n', os.path.join(d, 'w.php'), os.path.join(d, 't.json')], capture_output=True, timeout=60).stdout.decode())
        # in the page: what it weighs each of them at, and the most rows it would send a cut table again with (no attachment, and one)
        js = ('window.PENUMBRA_MAX_MESSAGE_BYTES = %d;\n' % limit
              + ''.join(pnblift.lift(m, n, kind='var') + '\n' for n in ('PENUMBRA_EMAIL_SHELL_RESERVE', 'PENUMBRA_EMAIL_ENCODING_FACTOR'))
              + ''.join(pnblift.lift(m, n) + '\n' for n in ('_emailBodyBudgetBytes', '_pnbEmailWire', '_pnbEmailMoreRows'))
              + 'var T = ' + json.dumps(texts) + ', CELL = ' + json.dumps('<tr>' + cell.replace('%d', '1') + '</tr>') + ', w = {};\n'
              + 'Object.keys(T).forEach(function (k) { w[k] = _pnbEmailWire(T[k]); });\n'
              + 'function most(att) { var lo = 1, hi = 20000; while (hi - lo > 1) { var n = (lo + hi) >> 1, b = CELL.repeat(n);'
              + ' b = "<table>" + b + "</table>";'   # (2026-12-20, suitefix) the rows in a table, as the page sends them (below)
              + ' if (_pnbEmailMoreRows("x", 1000, att, function () { return b; }) === b) lo = n; else hi = n; } return lo; }\n'
              + 'window.__OUT = { w: w, most: [most([]), most([{ content: "A".repeat(400000) }])] };\n')
        with open(os.path.join(d, 'w.js'), 'w', encoding='utf-8', newline='') as f:
            f.write(js)
        r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'runjs.py'), os.path.join(d, 'w.js')], capture_output=True, timeout=420)
        out = json.loads(r.stdout.decode('utf-8', 'replace'))['out']
        off = {k: (out['w'][k], php[k]) for k in texts if not php[k] <= out['w'][k] <= php[k] * 1.015}
        ok('size: the page never weighs a body lighter than PHP sends it, nor more than 1.5%% heavier (%d texts)' % len(texts), not off, off)
        row = '<tr>' + cell.replace('%d', '1') + '</tr>'
        # (2026-12-20, suitefix) secaudit2: share.php parses the body and rebuilds it, as a browser would. Rows outside a table
        # lose their tags there (so the body would weigh far less than it was posted at), and cost the parser memory that grows
        # with the square of their number (until the pre-pass, 2026-12-21 sgmem: f_stray); the page always sends its rows in a
        # table, and so does this test.
        tab = lambda n: '<table>' + row * n + '</table>'
        big = [{'filename': 'data.csv', 'content': 'A' * 400000, 'encoding': 'base64'}]
        got = []
        for i, (n_rows, att) in enumerate(((out['most'][0], []), (out['most'][1], big))):
            a = request('wire', post=post(sid='tok-wire%04d.aaaa' % i, html_content=tab(n_rows), attachments=json.dumps(att)), config={'mta_max_message_bytes': limit})
            b = request('wire', post=post(sid='tok-wirf%04d.aaaa' % i, html_content=tab(int(n_rows * 1.05)), attachments=json.dumps(att)), config={'mta_max_message_bytes': limit})
            note(a, b)
            got.append([n_rows, a['code'], len(a['mails']), b['code'], b['body'].get('message_bytes')])
        ok('size: the most rows the page sends again are taken by share.php, with an attachment and without; 5% more are refused',
           all(g[0] > 100 and g[1] == 200 and g[2] == 1 and g[3] == 413 for g in got) and got[1][0] < got[0][0], got)

    # ---- (2026-12-21, sgmem) table rows outside any table: the clean-up takes memory in step with their number. The parser
    # (lexbor) grows a text node in place only while nothing was stored after it, and a cell's style is; the tree builder
    # joins the rows' text across the <tr> and <td> it ignores, so each row copied all the text before it: 5,904 rows
    # (957 KB) went past the 256M memory_limit, and nothing was sent. share_guard.php's pre-pass puts a <meta> in front of
    # such text, which the clean-up drops again.
    def f_stray():
        row = ('<tr><td style="font-family:Arial,sans-serif;font-size:12px;color:#1f2937;padding:4px 8px;border-bottom:1px solid #e5e7eb">'
               'Grant 1, Université – $1,204.50</td></tr>')
        a = request('stray', post=post(sid='tok-stry0001.aaaa', html_content=row * 6000), memory_limit='64M')
        note(a)
        body = html(a['mails'][0]) if a['mails'] else ''
        ok('rows outside a table: 6,000 of them (1 MB) are cleaned and sent under a 64 MB memory_limit, their text joined up as the parser joins it',
           a['code'] == 200 and len(a['mails']) == 1 and not a.get('fatal') and ('Grant 1, Université – $1,204.50' * 6000) in body,
           [a['code'], a.get('fatal'), 'peak %.1f MB' % ((a.get('peak') or 0) / 1048576), len(body), a.get('raw', '')[:300]])

    # ---- (2026-12-21, sgmem) the pre-pass changes nothing a body comes to (guard_prep.php): hand-written bodies and 1,500
    # random ones of fragments, with it on every body and without it, and full-size ones through the guard as it is
    def f_prep():
        g = guard
        if g is None:
            g = read(os.path.join(app, 'share_guard.php')) if os.path.isfile(os.path.join(app, 'share_guard.php')) else ''
        d = os.path.join(work, 'prep')
        os.makedirs(d, exist_ok=True)
        gp = os.path.join(d, 'share_guard.php')
        with open(gp, 'w', encoding='utf-8', newline='') as f:
            f.write(g)
        r = subprocess.run([PHP, '-n', '-d', 'memory_limit=512M', os.path.join(HERE, 'guard_prep.php'), gp, '1', '1500'], capture_output=True, timeout=300)
        err = r.stderr.decode('utf-8', 'replace').strip()
        try:
            a = json.loads(r.stdout.decode('utf-8', 'replace').strip().splitlines()[-1])
        except Exception:
            a = {'error': (r.stdout.decode('utf-8', 'replace') + err)[:600]}
        good = not a.get('error') and not err
        ok('the pre-pass: %s bodies (%s hand-written, %s random, %s full-size, %s KB) come out byte for byte as without it'
           % (a.get('hand', 0) + a.get('random', 0) + a.get('big', 0), a.get('hand'), a.get('random'), a.get('big'), (a.get('bytes') or 0) // 1024),
           good and a.get('hand', 0) >= 90 and a.get('random') == 1500 and a.get('big', 0) >= 7 and not a.get('differ'), a.get('error') or err or a.get('differ'))
        ok('the pre-pass: ...it refuses only a <template>, and an <svg> or <select> it cannot read through (five hand-written; random ones only with those)',
           good and sorted(a.get('refused') or []) == sorted(PREP_REFUSED), a.get('refused'))
        ok('the pre-pass: ...and sets text apart in a quarter of them or more', good and a.get('changed', 0) * 4 >= a.get('hand', 0) + a.get('random', 0), a.get('changed'))

    # ---- old claims go: about one request in 20 looks, and here each one does (2026-12-25: of 80 requests none looked in one
    # run out of 60, and the check was red)
    def f_sweep():
        texts['sweep'] = once(s, 'if (mt_rand(1, 20) === 1) share_claims_sweep($shareClaimDir);', 'share_claims_sweep($shareClaimDir);')
        a = request('sweep', post=post(sid='tok-swp00001.aaaa'))
        folder = os.path.dirname(a['claim'])
        old, young = os.path.join(folder, 'old.json'), os.path.join(folder, 'young.json')
        for p, age in ((old, 3 * 86400), (young, 86400)):
            with open(p, 'w') as f:
                f.write('{}')
            os.utime(p, (time.time() - age, time.time() - age))
        b = request('sweep', post=post(sid='tok-swp00002.aaaa'))
        note(a, b)
        ok('claims more than two days old go, younger ones stay', b['code'] == 200 and not os.path.exists(old) and os.path.exists(young), [b['code'], os.path.exists(old), os.path.exists(young)])

    try:
        flows = [f_once, f_state, f_race, f_refused, f_from, f_quota, f_inside, f_without, f_split, f_wire, f_stray, f_prep, f_sweep]
        with concurrent.futures.ThreadPoolExecutor(4) as ex:
            for fu, f in [(ex.submit(f), f) for f in flows]:
                try:
                    fu.result()
                except Exception as e:
                    ok(f.__name__ + ' ran', False, '%s: %s' % (type(e).__name__, e))
        ok('no PHP warning or notice on any request', not quiet, quiet[:5])
        return rows
    finally:
        for c in claims:
            if os.path.basename(c).startswith('penumbra_share_claims_') and os.path.isdir(c):
                shutil.rmtree(c, ignore_errors=True)
        for c in quotas:
            if os.path.basename(c).startswith('penumbra_share_quota_') and os.path.isdir(c):
                shutil.rmtree(c, ignore_errors=True)
        shutil.rmtree(work, ignore_errors=True)
