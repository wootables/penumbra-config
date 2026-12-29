"""NOTICE BY EMAIL SUITE (2026-12-11, noticemail): the Notice tool's "By email" page.

  py -3 -I run.py                     against LIVE
  py -3 -I run.py --app=<dir>         against a staged copy (the app's *.php, js\\, css\\)
  py -3 -I run.py --part=php          one part alone: php | http | edge
  py -3 -I run.py --control           must report fail=2
  py -3 -I run.py --mutant=N          N = 1..  one thing broken on purpose in a copy: the checks named with it must fail
  py -3 -I run.py --mutant=all        all of them, one line each (20 minutes, on a busy PC 35); --mutant=php | http | edge: those of one part; --mutant=3,17: these

  php    test_noticemail.php   who a list comes to, the message, the sending: the app's functions on a made-up campus (world.php, SQLite)
  http   page.py               the page's answers over HTTP, with a pretend mail server
  edge   page_tests.js         the page itself, clicked through in headless Edge

EXPECTED: "SUMMARY  pass=623  fail=0" (2026-12-11, after the sweep): php 260, http 72, edge 291.
No Oracle, no campus mail, nothing written outside %TEMP%. The same page to look at by hand, with nobody real in it: page.py --only=none --keep.
"""
import os
import re
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PHPDIR = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra'
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
A, M, N, J = 'penumbra_audience.php', 'penumbra_notice_mail.php', 'notice_email.php', 'js/penumbra_notice_email.js'

# (the part that has to see it, file, the text, what it becomes, the checks that must fail: one name, or a tuple of them)
# (2026-12-28, faultfix4) The names are new: until then any red was enough, and that hid three that broke something else (a syntax error, a test that
# tripped). Other checks may go red as well. The browser part stops at its first red check (--first), so there the name is that one's.
MUTANTS = [
    # who a list comes to
    ('php', A, "'do' => $i === 0 || $do === '' ? 'add' : $do", "'do' => $do === '' ? 'add' : $do",
        'the first step always adds; one that says nothing adds too'),
    ('php', A, "((int)$w['win'] - 1)", "(int)$w['win']",
        ('the window: calendar days, today counted', 'visitors of a report in 90 days: the first minutes of the 90th day are in, the day before is out')),
    ('php', A, "if ($s['do'] === 'keep') $set = array_intersect_key($set, $got);", '',
        ('keep only', 'keep only an OUC: also those the directory calls inactive')),
    ('php', A, "$this->alias[$n] = isset($byId[$n]) ? $byId[$n] : (isset($byMail[$n]) ? $byMail[$n] : $n);", "$this->alias[$n] = $n;",
        ('a list of people', 'kept by the address')),
    ('php', A, "if ($s['do'] !== 'add') { foreach ($set as $k => $x)", "if (false) { foreach ($set as $k => $x)",
        ('keep only an OUC: also those the directory calls inactive', 'leave out an OUC: them too')),
    ('php', A, "$this->strange = array(); $this->past = array();", "$this->strange = array();",
        'one of them who was left out is not added back by their OUC'),
    ('php', A, "if (isset($this->folk[$k]) && !$this->folk[$k]['on']) $this->past[]", "if (isset($this->folk[$k])) $this->past[]",
        'an old record of somebody who is active counts for nothing'),
    ('php', A, "return $this->fromDirectory(\"P.KIND = 'person' AND P.ACTIVE = 1\");", "return $this->fromDirectory(\"P.KIND = 'person'\");",
        'keep only everyone active: not them'),
    ('php', A, "return penumbraAsPersonEmail($k) !== '' && !isset($this->folk[$k]);", 'return false;',
        "the app's own accounts and an admin's test sign-ins are nobody"),
    ('php', A, "$ready = false;\n                $said[] = $r + array('err'", "$said[] = $r + array('err'",
        'a step the database did not answer: not ready, and it says so'),
    ('php', A, "$ready = false;\n                $said[] = $r + (isset($s['bad'])", "$said[] = $r + (isset($s['bad'])",
        ('a step that still waits: the list is not ready, and nothing is dropped by it', 'a step that cannot be read: not ready')),
    ('php', A, "'nomail' : (!$one['on'] && strcmp($seen, $fresh) < 0 ? 'gone' : '')", "'nomail' : ''",
        'left, and not seen lately: not ticked; left but seen lately: here'),
    ('php', A, "if ($mail !== '') $byMail[$mail] = $k;", '',
        'two people, one mailbox: one message'),
    ('php', A, "if ($was['on'] || !$one['on']) { $one = $was;", "if (true) { $one = $was;",
        '...under the one who is still here: somebody active is never unticked for a record that is not'),
    ('php', A, "if (isset($got[$k]) || isset($mails[$this->mailOf($k)])) unset($set[$k]);", "if (isset($got[$k])) unset($set[$k]);",
        'an address left out is left out whoever has it'),
    ('php', A, "if (penumbraAuthListIsPublic($r['AUTHORIZED'])) { $open++; continue; }", "if (penumbraAuthListIsPublic($r['AUTHORIZED'])) continue;",
        'a report open to everyone names nobody, and the step says so'),
    ('php', A, "elseif (self::isName($e) && $e !== 'adminonly') $names[$e] = true;", "elseif ($e !== '' && $e !== 'adminonly') $names[$e] = true;",
        ('on an access list: people, and an OUC as the people in it', '...and what lets nobody in is nobody: no 140@ncsu.edu')),
    ('php', A, "if (!$in && penumbraWildcardMatch($p['pattern'], $all[$id]['sid'])) $in = true;", '',
        'grantees for a report: a pattern that covers it, or a tag on it'),
    ('php', A, "if (!isset($off[$e]) && filter_var", "if (filter_var",
        'scheduled mail: typed and subscribed, less the opted out, tests and paused ones'),
    ('php', A, "if (!isset($want[$rid]) && !(ctype_digit($rid) && isset($want['#' . $rid]))) continue;", '',
        ('...of one report', '...one filed under its number')),
    ('php', A, "(a.REPORT_ID IS NULL OR NOT '", "(NOT '",
        'visitors of any report: the home page is not one, a deleted report was'),
    ('php', A, "addcslashes($w, '\\\\%_')", '$w',
        ('...a % in it is a %, not anything', '...and an _ an _, not any letter')),
    ('php', A, "&& ($c['from'] === '' || $c['to'] === '')) $c['wait'] = 'days';", "&& false) $c['wait'] = 'days';",
        '...and the step waits for it: never a window nobody asked for'),
    ('php', A, 'if ($i >= PENUMBRA_AUDIENCE_STEPS) {', 'if (false) {',
        'at most twelve steps; the thirteenth is not cut off in silence'),
    ('php', A, "if (count($seen) > $cap) $c['bad'] =", "if (false) $c['bad'] =",
        ('300 values in a step, and no more: a list that was cut would leave out nobody it was asked to', '3,000 in a pasted list, or of reports')),
    ('php', A, "foreach ($codes as $c) { if (strpos(' ' . $had, ' ' . $c) === false) $miss[] = (string)$c; }", '',
        '...an OUC, a people tag, a class, a job title that nobody has, in a list too'),
    # the message
    ('php', M, "str_replace('style=\"width:640px; max-width:640px;'", "str_replace('style=\"width:641px;'",
        "...as wide as a phone allows: the shell's fixed width was there to replace"),
    ('php', M, "array(\"\\r\", \"\\n\", '\"', '\\\\', '<', '>')", "array(\"\\r\", \"\\n\", '\"', '\\\\')",
        r'''the From line is the shared email's: "A \"B\" <c@d.e>\r\nBcc: x"'''),
    ('php', M, "'~^https?://[^\\s<>\"\\']+$~i'", "'~^\\w+:[^\\s]+$~i'",
        ('a button to nowhere good: javascript:alert(1)', 'a button to nowhere good: data:text/html,x', 'a button to nowhere good: https://x.org/"onclick="')),
    ('php', M, "'<strong>$1</strong>', penumbra_email_h($s))", "'<strong>$1</strong>', $s)",
        'markup is text'),
    ('php', M, "preg_replace('/^\\./m', '=2E', quoted_printable_encode($s))", 'quoted_printable_encode($s)',
        'lines mail can carry: short, whole, none starting with a dot'),
    # the sending
    ('php', M, '$note("> $i");   // what cannot be written down is not sent', '',
        ('a request that died on one person: counted as lost, never mailed twice', 'looked at while it sends: the one on its way is not lost')),
    ('php', M, "if ($st['now'] >= 0) $note('? ' . $st['now'] . ' no answer');", '',
        ('a request that died on one person: counted as lost, never mailed twice', 'two requests in a row that died: it pauses, before it has tried everybody that way')),
    ('php', M, "if (array_sum($st['row']) >= 5)", "if (array_sum($st['row']) >= 500)",
        ('five in a row is the relay: it stops there, says why, and those five go again', 'two requests in a row that died: it pauses, before it has tried everybody that way')),
    ('php', M, " && (!isset($st['again'][$i]) || $st['again'][$i] < 2)", '',
        'five refused for good: it comes to an end, the others served first, the third refusal stands'),
    ('php', M, 'if ($size === false || $raw === false || strlen($raw) < $size) throw', 'if (false) throw',
        'a record that cannot be read sends nothing, and says so'),
    ('php', M, " || ($st['whole'] < $st['size'] && !ftruncate($log, $st['whole']))", '',
        '...and not added to: the last one goes, nobody twice'),
    ('php', M, "return preg_match('/^Failed to receive/i', $why) ? 'lost' : 'no';", "return 'later';",
        ('what went wrong, read', 'the line broke: they may have it, so it never goes again')),
    ('php', M, "if (penumbraNoticeMailWhy($why) === 'them') $st['row'] = array();", "if (false) $st['row'] = array();",
        'six bad addresses in a row, says a relay that is there: they cost only themselves'),
    ('php', M, "if ($late) $pause($late);", '',
        '"not now" for one: the others go, and that one waits'),
    ('php', M, ' || is_file($stop)) break;', ') break;',
        'Stop, pressed while it sends: after the message on its way'),
    ('php', M, 'LOCK_EX | LOCK_NB', 'LOCK_SH | LOCK_NB',
        '...however the first one holds it: never two at once'),
    ('php', M, '$now - PENUMBRA_NOTICE_MAIL_KEEP * 86400', '$now - 9 * PENUMBRA_NOTICE_MAIL_KEEP * 86400',
        'after 90 days a send leaves the file'),
    ('php', M, 'if (++$n > $limit && ', 'if (++$n > $limit || ',
        '...the last few, and every older one that has not come to its end'),
    ('php', M, "$tell() && @file_put_contents($f, '1') !== false", '$tell()',
        'its row in the activity log: asked for until it is written, then no more'),
    # the ways in
    ('php', 'analytics_all.php', "if ($excludeAdmins) $s[] = array('do' => 'drop', 'who' => 'admin'", "if (false) $s[] = array('do' => 'drop', 'who' => 'admin'",
        'the person, the OUC, the admins and "me" go along'),
    ('php', 'penumbra_admin_chrome.php', 'border-radius: 6px 6px 0 0; padding: 9px 18px; margin: 0; font: inherit;', 'border-radius: 6px; padding: 9px 18px; margin: 0; font: inherit;',
        'in the dress of the Tags page, rule for rule (the strip itself has another margin)'),
    # the page's answers
    ('http', N, "if (empty($currentUserKey) || !$isAdmin) {", 'if (empty($currentUserKey)) {',
        ('not an admin: find answers nothing but that', 'not an admin: lists answers nothing but that', 'not an admin: jobs answers nothing but that', 'not an admin: start answers nothing but that', 'not an admin: test answers nothing but that', 'not an admin: no page either')),
    ('http', N, "if (!hash_equals($CSRF, isset($_POST['csrf']) && is_string($_POST['csrf']) ? $_POST['csrf'] : ''))", 'if (false)',
        ('without the token nothing is done', '...and so far nothing was filed, mailed or logged')),
    ('http', N, " || $now[$k]['mail'] !== $mail)", ')',
        ("...and with an address that is not the directory's: the page is to read its list again", "...and with somebody else's address: the page is to read its list again")),
    ('http', N, "if ($job['by']['uid'] !== $by['uid']) pnb_ne_refuse(", 'if (false) pnb_ne_refuse(',
        'another admin cannot carry it on'),
    ('http', N, "if ($old) { pnb_ne_told($old); pnb_ne_answer(array('ok' => true, 'job' => pnb_ne_say($old, $by))); }", "if ($old) $id = bin2hex(random_bytes(16));",
        'the same press again is the same send'),
    ('http', N, "if ($no) @logPenumbraAudit(null, 'EMAIL_FAIL'", "if (false) @logPenumbraAudit(null, 'EMAIL_FAIL'",
        '...and it is on the error list'),
    ('http', N, "if ($new) @unlink(penumbraNoticeMailFile($job['id'], 'json'", "if (false) @unlink(penumbraNoticeMailFile($job['id'], 'json'",
        'none of that was filed, mailed or logged'),   # (2026-12-28, faultfix3) it was a syntax error: the page did not draw
    ('http', N, "if ($old) { pnb_ne_told($old);", "if ($old) {",
        '...the same press again writes it'),
    ('http', N, "pnb_ne_told($job);\n            try { $st = penumbraNoticeMailStep", "try { $st = penumbraNoticeMailStep",
        ('without that row it does not go', '...and so does carrying it on, first')),
    ('http', N, "if (!is_array($t) || !isset($t[0], $t[1]) || !is_scalar($t[0]) || !is_string($t[1])) pnb_ne_refuse('This page is out of date. Reload it: what you entered is kept.');", "if (!is_array($t) || !isset($t[0], $t[1])) continue;",
        ('a send is refused with a person of another shape', 'a send is refused with a person with no address')),
    # the page
    ('edge', J, 'mine = ++asked;   // an answer still on its way is to the steps as they were', 'mine = asked;',
        'a late answer to the steps as they were is not taken for the list'),
    ('edge', J, "if (t) { return ['Step ' + (i + 1) + ': \"'", "if (false) { return ['Step ' + (i + 1) + ': \"'",
        'a name that is typed and not added: Send says so, and goes there'),
    ('edge', J, "if (!a || a.wait || a.bad || a.err) { return ['Step '", "if (false) { return ['Step '",
        'Send says what is missing and goes there'),
    ('edge', J, "if (type && type.value.replace(/[,\\s]/g, '') !== String(n))", 'if (false)',
        '...the right one'),
    ('edge', J, "if (d && d.again) { buttons(", 'if (false) { buttons(',
        '...and there is only Close'),
    ('edge', J, "if (b.hasAttribute('data-again')) { ans = null; ask();", "if (b.hasAttribute('data-again')) {",
        'Try again'),
    ('edge', J, 'function (why) { hold(false); runNote = why; progress(curJob); }', 'function (why) { runNote = why; progress(curJob); }',
        '...and when that did not arrive, it can be pressed again'),
    ('edge', J, "if (sending) { dlg.showModal(); return; }", '',
        '...nor does a second Escape'),
    ('edge', J, ' && JSON.stringify(msg) === sentMsg', '',
        'the words in the form were not the ones sent, so they stay'),
    ('edge', J, "var h = (needsVals(s) && s.had[srcKey(s)]) || [];", 'var h = [];',
        '...and what was picked is there when it comes back'),
    ('edge', J, "return m.length ? m.join(';') : r.replace(/\\t/g, ' ');", "return r.replace(/\\t/g, ',');",
        'rows of a spreadsheet: of a row with an address in it, the address is the person'),
    ('edge', J, 'if (got && entered(old)) {', 'if (false) {',
        'a list handed over on top of another: said, with a way back'),
    ('edge', J, "!DOES.some(function (x) { return x[0] === d; })) { lost = true; return; }", "!DOES.some(function (x) { return x[0] === d; })) { return; }",
        'a list with a step this page does not know: none of it, and it says so'),
    ('edge', J, 'if (same.length === 1) {', 'if (same.length) {',
        'a title two reports have is asked about, not guessed'),
    ('edge', J, "function can(p) { return p[OUT] !== 'nomail'; }", 'function can(p) { return true; }',
        '...and the box at the top does not count them'),
    ('edge', J, 'if (mine !== useN || dlg.open) { return; }', '',
        'an earlier send that arrives while the question is open changes nothing'),
    ('edge', J, 'if (mine !== useN || dlg.open) { return; }', 'if (dlg.open) { return; }',
        '...and one asked for before Send was pressed no longer comes'),
    ('edge', J, 'msg: it.msg, steps: it.steps', 'msg: msg, steps: steps',
        '...what goes is what the question showed'),
    ('edge', J, "j.why ? j.why + ' At the last count: '", "j.why ? j.why + ' '",
        'no answer any more: its numbers are the last ones heard, and it says so'),
    ('edge', J, 'if (j.done || (!j.busy && (j.stopped || j.down || !j.left)))', 'if (j.done || j.stopped || j.down || !j.left)',
        'carried on, it waits for the other tab, and nobody is mailed again'),
    ('edge', J, "(j.done || j.gone ? '' : j.mine && !j.busy", "(!j.left ? '' : j.mine && !j.busy",
        'one that broke off after its last message can be finished'),
    ('edge', J, " box.querySelector('.ne-all button').focus();", '',
        '...all of it when asked, and the focus stays on the button'),
    ('edge', J, 'if (at === box || !at || document.contains(at)) { return; }', 'return;',
        'the list is drawn again: the focus is still on the person it was on'),
    ('edge', J, 'parts = [inp.value.slice(0, inp.selectionStart), t, inp.value.slice(inp.selectionEnd)].join', 'parts = [t].join',
        'a list pasted beside something typed: what was typed is not lost'),
    ('edge', J, ' && !(L || []).some(name)', '',
        'a title with a comma in it is pasted as one'),
    ('edge', J, "i > 2 ? '.ne-up' : '.ne-do'", "'.ne-ico'",
        '...until it is the second, which has none: never on Remove'),
    ('edge', 'system_notice.php', 'if (!whole(w)) { return; }', '',
        'a people list with nobody on it: it says so, and opens nothing for everybody'),
    ('edge', 'system_notice.php', "if (named.length) { steps.push({ 'do': 'add'", "if (named.length) { steps.push({ 'do': steps.length ? 'keep' : 'add'",
        '...with an OUC among them: of its people, those who were; the ones named as well'),
]


def parts(app, which, control=False, first=False):
    """[(part, pass, fail, text)]"""
    o = []
    if which in ('', 'php'):
        tmp = tempfile.mkdtemp(prefix='pnb_noticemail_php_')   # all it writes, the app's own table cache too, goes with this folder
        r = subprocess.run([os.path.join(PHPDIR, 'php.exe'), '-n', '-d', 'sys_temp_dir=' + tmp, '-d', 'extension_dir=ext', '-d', 'extension=php_mbstring.dll', '-d', 'extension=php_pdo_sqlite.dll', '-d', 'date.timezone=America/New_York',
                            os.path.join(HERE, 'test_noticemail.php'), '--app=' + app.replace('\\', '/')] + (['--control'] if control else []), capture_output=True, cwd=PHPDIR, timeout=300)
        shutil.rmtree(tmp, ignore_errors=True)
        o.append(('php', r.stdout.decode('utf-8', 'replace') + r.stderr.decode('utf-8', 'replace')))
    for p in ('http', 'edge'):
        if which in ('', p):
            r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'page.py'), '--app=' + app, '--only=' + p] + (['--control'] if control and p == 'http' else []) + (['--first'] if first else []), capture_output=True, timeout=600)
            o.append((p, r.stdout.decode('utf-8', 'replace') + r.stderr.decode('utf-8', 'replace')))
    out = []
    for p, t in o:
        m = re.search(r'SUMMARY  pass=(\d+)  fail=(\d+)', t)
        out.append((p, int(m.group(1)) if m else 0, int(m.group(2)) if m else 1, t if m else t + '\n  (the %s part did not finish)\n' % p))
    return out


def mutate(app, n, stage):
    """one of MUTANTS on the stage, run, and put back: (what is wrong with it or '', the part, the file, the checks that failed)"""
    part, f, old, new, want = MUTANTS[n - 1]
    p = os.path.join(stage, *f.split('/'))
    with open(p, encoding='utf-8', newline='') as h:
        was = h.read()
    if was.count(old) != 1:
        return 'the text is there %d times: %s' % (was.count(old), old[:70]), part, f, []
    with open(p, 'w', encoding='utf-8', newline='') as h:
        h.write(was.replace(old, new))
    try:
        r = parts(stage, part, first=True)[0]
        red = [re.sub(r'   got .*', '', x) for x in re.findall(r'(?m)^  FAIL  ([^\r\n]*)', r[3])]
        green = [x for x in ((want,) if isinstance(want, str) else want) if x not in red]
        why = 'STAYED GREEN: ' + ' | '.join(green) if green else '' if want else 'NAMES NO CHECK'
        if 'did not finish)' in r[3]:   # a test that trips over the fault says nothing about the checks behind that place
            said = re.sub(r"(?m)^(?:'.*'|.*(?:CMD\.EXE was started|UNC paths are not supported).*)\r?$", '', r[3])   # what cmd.exe says about the network folder
            why = (why + '; ' if why else '') + 'THE TEST STOPPED: ' + ' '.join(said.split())[-300:]
        return why, part, f, red
    finally:
        with open(p, 'w', encoding='utf-8', newline='') as h:
            h.write(was)


def main(argv):
    a = dict(x[2:].split('=', 1) if '=' in x else (x[2:], '1') for x in argv if x.startswith('--'))
    app = os.path.abspath(a.get('app') or LIVE) if not (a.get('app') or LIVE).startswith('\\\\') else (a.get('app') or LIVE)
    if a.get('mutant'):
        stage = tempfile.mkdtemp(prefix='pnb_noticemail_stage_')
        try:
            for f in os.listdir(app):
                if f.endswith('.php') and os.path.isfile(os.path.join(app, f)):
                    shutil.copy2(os.path.join(app, f), stage)
            for d, x in (('js', '.js'), ('css', '.css'), ('help', '.php')):
                os.makedirs(os.path.join(stage, d))
                for f in os.listdir(os.path.join(app, d)):
                    if f.endswith(x):
                        shutil.copy2(os.path.join(app, d, f), os.path.join(stage, d))
            which = [n for n in range(1, len(MUTANTS) + 1) if a['mutant'] in ('all', MUTANTS[n - 1][0]) or str(n) in a['mutant'].split(',')]
            if not which:
                raise SystemExit('no such mutant: ' + a['mutant'])
            for p in sorted(set(MUTANTS[n - 1][0] for n in which)):   # green with nothing broken, or a red proves nothing
                r = parts(stage, p)[0]
                if r[2]:
                    print(r[3] + '\nthe copy itself is red: no mutant was tried')
                    return 2
            alive = 0
            for n in which:
                why, part, f, red = mutate(app, n, stage)
                alive += bool(why)
                print('mutant %-3d %-5s %-34s %s   red: %s' % (n, part, f, 'NOT SEEN, ' + why if why else 'seen', ' | '.join(red) or 'none'), flush=True)
            print('SUMMARY  mutants tried=%d  not seen=%d' % (len(which), alive))
            return 1 if alive else 0
        finally:
            shutil.rmtree(stage, ignore_errors=True)
    r = parts(app, a.get('part', ''), 'control' in a)
    for p, good, bad, t in r:
        # (and cmd.exe's three lines about a network folder, from the Python helper that lifts functions)
        print(re.sub(r"(?m)^(SUMMARY |'\\\\|CMD\.EXE was|UNC paths are).*\n?", '', t.replace('\r', '')).rstrip())
        print('   %s: pass=%d fail=%d' % (p, good, bad))
    print('SUMMARY  pass=%d  fail=%d' % (sum(x[1] for x in r), sum(x[2] for x in r)))
    return 1 if any(x[2] for x in r) else 0


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.exit(main(sys.argv[1:]))
