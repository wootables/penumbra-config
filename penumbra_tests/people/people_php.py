"""get_email_recipients.php (a search, and many people at once), the notes' people list (manage_journal.php) and the scheduler's check
of a recipient (schedule_runner.php), each request one PHP process on a stub directory (who_req.php). No database. Called by run.py."""
import json
import os
import shutil
import subprocess
import tempfile

import pnblift

HERE = os.path.dirname(os.path.abspath(__file__))
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
HR = ['empl_id', 'jobcode', 'jobcode_prefix', 'empl_class', 'empl_status', 'pi_eligible', 'oucs', 'oucs2d', 'oucs4d']
PLAIN = ['label', 'value', 'name', 'fname', 'lname', 'username', 'ouc', 'ouc2d', 'ouc4d', 'dept', 'active', 'title', 'kind']


def run(app):
    rows, work = [], tempfile.mkdtemp(prefix='pnb_people_php_')
    try:
        def put(name, text):
            with open(os.path.join(work, name), 'w', encoding='utf-8', newline='') as f:
                f.write(text)
        put('get_email_recipients.php', app.read('get_email_recipients.php'))
        put('penumbra_directory.php', app.read('penumbra_directory.php'))
        put('db_connection.php', '<?php /* the request script has its stubs */')
        put('notes_people.php', '<?php\n' + pnblift.lift(app.read('manage_journal.php'), 'journalAccessListPeople', lang='php'))
        sr = app.read('schedule_runner.php')
        fns = [pnblift.lift(sr, n, lang='php') for n in ('extractAuthIdentifier', 'lookup_recipient_coi_details', '_sr_alias_unity', '_sr_normalize_auth_list', '_sr_entry_address',
                                                        '_sr_auth_list_has', '_sr_recipient_auth_failure')]
        # ...and the lines that work out one recipient's Unity ID, out of the middle of the task loop
        a0, a1 = sr.index("$username = substr($email, 0, strpos($email, '@'));"), sr.index("$parsed_recipients[] = array(")
        assert 0 < a1 - a0 < 6000 and sr.count("$parsed_recipients[] = array(") == 1
        put('runner_fns.php', '<?php\n' + '\n'.join(fns) + "\nfunction pnbUsernameOf($email, $conn) { $fname = ''; $lname = '';\n" + sr[a0:a1] + '\nreturn $username; }\n')
        with open(os.path.join(HERE, 'who_req.php'), encoding='utf-8') as f:
            put('who_req.php', f.read())
        n = [0]

        def req(**o):
            n[0] += 1
            put('r%d.json' % n[0], json.dumps(dict({'mode': 'endpoint'}, **o)))
            r = subprocess.run([PHP, '-n', os.path.join(work, 'who_req.php'), os.path.join(work, 'r%d.json' % n[0])], capture_output=True, timeout=60)
            res = json.loads(r.stdout.decode('utf-8', 'replace') or '{}')
            res['err'] = r.stderr.decode('utf-8', 'replace')
            return res

        def ok(name, cond, info=None):
            rows.append((name, bool(cond), info))

        a = req(post={'who': 'JDoe@ncsu.edu, kpark ,zed+news@ncsu.edu,nobody@ncsu.edu,gail@partner.org,jdoe'})
        people = {p['value']: p for p in (a['out'] or {}).get('people', [])}
        ok('who: addresses and Unity IDs, mixed, in one statement; whoever is not there is left out', a['out'] and a['out']['ok'] is True and len(a['sql']) == 1 and
           sorted(people) == ['gail@partner.org', 'jdoe@ncsu.edu', 'kpark@ncsu.edu', 'zed@ncsu.edu'] and len(a['out']['people']) == 4, [a['raw'], a['err'], len(a['sql'])])
        ok('who: the active record of two is the one that comes', people.get('jdoe@ncsu.edu', {}).get('active') == 1 and people['jdoe@ncsu.edu']['dept'] == 'Physics', people.get('jdoe@ncsu.edu'))
        ok('who: jdoe+news@ncsu.edu is asked for as jdoe; an outside address as it is', sorted(v for k, v in a['sql'][0][1].items() if k.startswith(':u')) == ['jdoe', 'kpark', 'nobody', 'zed'] and
           'gail@partner.org' in a['sql'][0][1].values() and 'gail@partner.org@ncsu.edu' not in a['sql'][0][1].values(), a['sql'][0][1])
        b = req(get={'term': 'kim park'})
        ok('who answers with the same row as the search does', b['out'] and len(b['out']) == 1 and b['out'][0] == people.get('kpark@ncsu.edu'), [b['raw'], people.get('kpark@ncsu.edu')])
        ok('without being an administrator, no HR field, in either', sorted(b['out'][0]) == sorted(PLAIN) and all(sorted(p) == sorted(PLAIN) for p in a['out']['people']), sorted(b['out'][0]))
        c = req(post={'who': 'kpark'}, admin=True)
        d = req(get={'term': 'park'}, admin=True)
        ok('an administrator gets them, in both', sorted(c['out']['people'][0]) == sorted(PLAIN + HR) and c['out']['people'][0] == d['out'][0] and d['out'][0]['oucs'] == '060401|140201', c['raw'])
        e = req(post={'who': ','.join('u%d@ncsu.edu' % i for i in range(260))})
        ok('who: 200 at most', len([k for k in e['sql'][0][1] if k.startswith(':u')]) == 200 and e['out'] == {'ok': True, 'people': []}, len(e['sql'][0][1]))
        f = req(post={'who': 'mmail@ncsu.edu,nomail,cals_preaward@ncsu.edu'})
        got = {p['username']: (p['value'], p['kind'], p['label']) for p in f['out']['people']}
        ok('who: an account with no Unity ID goes by its address, one with no address by its Unity ID, a group says so',
           got == {'mmail': ('mmail@ncsu.edu', 'person', 'Mary Mail <mmail@ncsu.edu>'), 'nomail': ('nomail@ncsu.edu', 'person', 'Nat Nomail <nomail@ncsu.edu>'),
                   'cals_preaward': ('cals_preaward@ncsu.edu', 'group', 'CALS Preaward <cals_preaward@ncsu.edu> (group)')}, got)
        al = req(post={'who': 'quentin_quill@ncsu.edu,qquill,gail@partner.org,pat@home.net'})
        got = {p['value']: p['username'] for p in al['out']['people']}
        ok('who: the Unity ID is the one on file, whatever the address; what stands before the @ of an outside one is none',
           got == {'quentin_quill@ncsu.edu': 'qquill', 'gail@partner.org': '', 'pat@home.net': 'pat9'} and not al['err'], [got, al['err']])
        g = req(post={'who': 'jdoe'}, throw=True)
        h = req(post={'who': 'jdoe'}, conn=False)
        ok('who: a directory that was not read says ok false, never "nobody"', g['out'] == {'ok': False, 'people': []} and h['out'] == {'ok': False, 'people': []}, [g['raw'], h['raw']])
        i = req(post={'who': ''})
        j = req(post={'who': ['a', 'b']}, get={'term': 'x'})
        ok('who: an empty list is an empty answer and no statement; a list in another shape is not one', i['out'] == {'ok': True, 'people': []} and i['sql'] == [] and j['out'] == [], [i['raw'], j['raw']])
        bad = "x' or 1=1 --,a b,%,<b>@ncsu.edu,jdoe"
        k = req(post={'who': bad})
        ok('who: what cannot be an ID is not asked for, and everything else is bound', len(k['out']['people']) == 1 and sorted(k['sql'][0][1].values()) == ['jdoe', 'jdoe@ncsu.edu'] and '1=1' not in k['sql'][0][0], k['sql'])
        m = req(user='', post={'who': 'jdoe'})
        ok('not signed in: refused, nothing asked', m['status'] == 401 and m['out'] == [] and m['sql'] == [], [m['status'], m['raw']])
        q = req(get={'term': 'j'})
        ok('a search of one letter is still no search', q['out'] == [] and q['sql'] == [], q['raw'])
        ok('no PHP notice in any of them', not any(x['err'] for x in (a, b, c, d, e, f, g, h, i, j, k, m, q) if x is not g), [x['err'][:200] for x in (a, b, c, d, e, f, h, i, j, k, m, q) if x['err']][:2])

        nl = req(mode='notes', uids=['jdoe', 'ghost', 'zed'], oucs=['0604'])
        by = {p['username']: p for p in (nl['out'] or [])}
        ok('notes: who may open the report carries department, job title, kind and active, as a search does',
           by.get('jdoe') == {'username': 'jdoe', 'name': 'Jane Doe', 'dept': 'Physics', 'title': 'Professor', 'active': 1, 'kind': 'person'} and by.get('zed', {}).get('active') == 0 and
           by.get('kpark') == {'username': 'kpark', 'name': 'Kim Park', 'dept': 'Research', 'title': 'Analyst', 'active': 1, 'kind': 'person'}, [nl['raw'], nl['err']])
        ok('notes: someone on the list whom the directory does not have is still there, by Unity ID', by.get('ghost') == {'username': 'ghost', 'name': ''}, by.get('ghost'))
        ok('notes: two statements, as before (the list, the departments); sorted by name', len(nl['sql']) == 2 and [p['username'] for p in nl['out']] == ['ghost', 'jdoe', 'kpark', 'zed'] and not nl['err'], [len(nl['sql']), [p['username'] for p in nl['out'] or []], nl['err']])

        # ---- the scheduler: a typed recipient HR has under an alias
        Q, L = 'Quentin Quill <quentin_quill@ncsu.edu>', 'Jane Doe <jdoe@ncsu.edu>, Quentin Quill <qquill@ncsu.edu>'
        cases = [
            ('the access list names their Unity ID', {'to': Q, 'list': L}, None, '', 'qquill'),
            ('...in capitals, alone', {'to': 'QUENTIN_QUILL@NCSU.EDU', 'list': 'QQuill'}, None, '', 'qquill'),
            ('they own the report', {'to': Q, 'list': 'jdoe', 'owner': 'QQUILL'}, None, '', 'qquill'),
            ('they are an administrator', {'to': Q, 'list': 'jdoe', 'admins': ['QQUILL']}, None, '', 'qquill'),
            ('they hold a grant on the report', {'to': Q, 'list': 'jdoe', 'grants': {'qquill': ['rep1']}}, None, '', 'qquill'),
            ('a grant on another report', {'to': Q, 'list': 'jdoe', 'grants': {'qquill': ['rep2']}}, 'QUENTIN_QUILL', '', 'qquill'),
            ('nothing names them: the run stops at them, as before', {'to': Q, 'list': 'jdoe'}, 'QUENTIN_QUILL', '', 'qquill'),
            ('their department is on the list, as before', {'to': Q, 'list': '1402'}, None, '', 'qquill'),
            ('someone who left, by their department: "inactive", as before', {'to': 'olga_xeno@ncsu.edu', 'list': '1402'}, 'OLGA_XENO', 'inactive', 'oxeno'),
            ('someone who left, named on the list: let in, as before under their Unity ID', {'to': 'olga_xeno@ncsu.edu', 'list': '1402, oxeno'}, None, '', 'oxeno'),
            ('the address is another person\'s Unity ID: it is that person, and only they', {'to': 'pair@ncsu.edu', 'list': 'other9'}, 'PAIR', '', 'pair'),
            ('...and they are let in', {'to': 'pair@ncsu.edu', 'list': 'pair'}, None, '', 'pair'),
            ('a private address opens nothing by its owner\'s Unity ID', {'to': 'pat@home.net', 'list': 'pat9'}, 'pat@home.net', '', 'pat'),
            ('a Unity ID\'s own address, as before', {'to': 'kpark@ncsu.edu', 'list': 'jdoe'}, 'KPARK', '', 'kpark'),
            ('an address nobody has', {'to': 'some_one@ncsu.edu', 'list': 'someone'}, 'SOME_ONE', '', 'some_one'),
            ('a group account, named on the list', {'to': 'cals_preaward@ncsu.edu', 'list': 'cals_preaward@ncsu.edu'}, None, '', 'cals_preaward'),
            ('a subscriber under somebody else\'s address is not that person', {'to': 'quentin_quill@ncsu.edu', 'list': 'qquill', 'sub': 'kpark'}, 'QUENTIN_QUILL', '', 'kpark'),
            ('a subscriber is who they signed in as, whoever has that address on file', {'to': 'signin8@ncsu.edu', 'list': 'other8', 'sub': 'signin8'}, 'SIGNIN8', '', 'signin8'),
            ('...who, typed, is that person', {'to': 'signin8@ncsu.edu', 'list': 'other8'}, None, '', 'other8'),
            ('a subscriber goes by the Unity ID they subscribed with', {'to': 'quentin_quill@ncsu.edu', 'list': 'kpark', 'sub': 'kpark'}, None, '', 'kpark'),
        ]
        rn = req(mode='runner', cases=[c[1] for c in cases])
        for (name, case, blamed, why, user), g7 in zip(cases, rn['out'] or [{}] * len(cases)):
            ok('scheduler: ' + name, (g7.get('blamed'), g7.get('why'), g7.get('username')) == (blamed, why, user), [g7, rn['raw'][:200], rn['err'][:300]])
        one = req(mode='runner', cases=[{'to': 'quentin_quill@ncsu.edu', 'list': 'quentin_quill@ncsu.edu'}, {'to': 'kpark@ncsu.edu', 'list': 'jdoe'}, {'to': Q, 'list': L}])
        ok('scheduler: an address that is on the list asks nothing, one that is a Unity ID once, an alias twice', [x['reads'] for x in one['out'] or []] == [0, 1, 2] and not one['err'] and not rn['err'], [one['raw'], one['err'], rn['err']])
        dn = req(mode='runner', throw=True, cases=[{'to': Q, 'list': L}])
        ok('scheduler: a directory that was not read: "unknown", and their address stands for them', [(x['blamed'], x['why'], x['username']) for x in dn['out'] or []] == [('QUENTIN_QUILL', 'unknown', 'quentin_quill')], [dn['raw'], dn['err'][:300]])
        return rows
    finally:
        shutil.rmtree(work, ignore_errors=True)
