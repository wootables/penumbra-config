"""NOTICE BY EMAIL SUITE (2026-12-11, noticemail): the Notice tool's "By email" page.

  py -3 -I run.py                     against LIVE
  py -3 -I run.py --app=<dir>         against a staged copy (the app's *.php, js\\, css\\)
  py -3 -I run.py --part=php          one part alone: php | http | edge
  py -3 -I run.py --control           must report fail=2
  py -3 -I run.py --mutant=N          N = 1..  one thing broken on purpose in a copy: must report at least one fail
  py -3 -I run.py --mutant=all        all of them, one line each (about 20 minutes); --mutant=php | http | edge: those of one part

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

# (the part that has to see it, file, the text, what it becomes)
MUTANTS = [
    # who a list comes to
    ('php', A, "'do' => $i === 0 || $do === '' ? 'add' : $do", "'do' => $do === '' ? 'add' : $do"),
    ('php', A, "((int)$w['win'] - 1)", "(int)$w['win']"),
    ('php', A, "if ($s['do'] === 'keep') $set = array_intersect_key($set, $got);", ''),
    ('php', A, "$this->alias[$n] = isset($byId[$n]) ? $byId[$n] : (isset($byMail[$n]) ? $byMail[$n] : $n);", "$this->alias[$n] = $n;"),
    ('php', A, "if ($s['do'] !== 'add') { foreach ($set as $k => $x)", "if (false) { foreach ($set as $k => $x)"),
    ('php', A, "$this->strange = array(); $this->past = array();", "$this->strange = array();"),
    ('php', A, "if (isset($this->folk[$k]) && !$this->folk[$k]['on']) $this->past[]", "if (isset($this->folk[$k])) $this->past[]"),
    ('php', A, "return $this->fromDirectory(\"P.KIND = 'person' AND P.ACTIVE = 1\");", "return $this->fromDirectory(\"P.KIND = 'person'\");"),
    ('php', A, "return penumbraAsPersonEmail($k) !== '' && !isset($this->folk[$k]);", 'return false;'),
    ('php', A, "$ready = false;\n                $said[] = $r + array('err'", "$said[] = $r + array('err'"),
    ('php', A, "$ready = false;\n                $said[] = $r + (isset($s['bad'])", "$said[] = $r + (isset($s['bad'])"),
    ('php', A, "'nomail' : (!$one['on'] && strcmp($seen, $fresh) < 0 ? 'gone' : '')", "'nomail' : ''"),
    ('php', A, "if ($mail !== '') $byMail[$mail] = $k;", ''),
    ('php', A, "if ($was['on'] || !$one['on']) { $one = $was;", "if (true) { $one = $was;"),
    ('php', A, "if (isset($got[$k]) || isset($mails[$this->mailOf($k)])) unset($set[$k]);", "if (isset($got[$k])) unset($set[$k]);"),
    ('php', A, "if (penumbraAuthListIsPublic($r['AUTHORIZED'])) { $open++; continue; }", "if (penumbraAuthListIsPublic($r['AUTHORIZED'])) continue;"),
    ('php', A, "elseif (self::isName($e) && $e !== 'adminonly') $names[$e] = true;", "elseif ($e !== '' && $e !== 'adminonly') $names[$e] = true;"),
    ('php', A, "if (!$in && penumbraWildcardMatch($p['pattern'], $all[$id]['sid'])) $in = true;", ''),
    ('php', A, "if (!isset($off[$e]) && filter_var", "if (filter_var"),
    ('php', A, "if (!isset($want[$rid]) && !(ctype_digit($rid) && isset($want['#' . $rid]))) continue;", ''),
    ('php', A, "(a.REPORT_ID IS NULL OR NOT '", "(NOT '"),
    ('php', A, "addcslashes($w, '\\\\%_')", '$w'),
    ('php', A, "&& ($c['from'] === '' || $c['to'] === '')) $c['wait'] = 'days';", "&& false) $c['wait'] = 'days';"),
    ('php', A, 'if ($i >= PENUMBRA_AUDIENCE_STEPS) {', 'if (false) {'),
    ('php', A, "if (count($seen) > $cap) $c['bad'] =", "if (false) $c['bad'] ="),
    ('php', A, "foreach ($codes as $c) { if (strpos(' ' . $had, ' ' . $c) === false) $miss[] = (string)$c; }", ''),
    # the message
    ('php', M, "str_replace('style=\"width:640px; max-width:640px;'", "str_replace('style=\"width:641px;'"),
    ('php', M, "array(\"\\r\", \"\\n\", '\"', '\\\\', '<', '>')", "array(\"\\r\", \"\\n\", '\"', '\\\\')"),
    ('php', M, "'~^https?://[^\\s<>\"\\']+$~i'", "'~^\\w+:[^\\s]+$~i'"),
    ('php', M, "'<strong>$1</strong>', penumbra_email_h($s))", "'<strong>$1</strong>', $s)"),
    ('php', M, "preg_replace('/^\\./m', '=2E', quoted_printable_encode($s))", 'quoted_printable_encode($s)'),
    # the sending
    ('php', M, '$note("> $i");   // what cannot be written down is not sent', ''),
    ('php', M, "if ($st['now'] >= 0) $note('? ' . $st['now'] . ' no answer');", ''),
    ('php', M, "if (array_sum($st['row']) >= 5)", "if (array_sum($st['row']) >= 500)"),
    ('php', M, " && (!isset($st['again'][$i]) || $st['again'][$i] < 2)", ''),
    ('php', M, 'if ($size === false || $raw === false || strlen($raw) < $size) throw', 'if (false) throw'),
    ('php', M, " || ($st['whole'] < $st['size'] && !ftruncate($log, $st['whole']))", ''),
    ('php', M, "return preg_match('/^Failed to receive/i', $why) ? 'lost' : 'no';", "return 'later';"),
    ('php', M, "if (penumbraNoticeMailWhy($why) === 'them') $st['row'] = array();", "if (false) $st['row'] = array();"),
    ('php', M, "if ($late) $pause($late);", ''),
    ('php', M, ' || is_file($stop)) break;', ') break;'),
    ('php', M, 'LOCK_EX | LOCK_NB', 'LOCK_SH | LOCK_NB'),
    ('php', M, '$now - PENUMBRA_NOTICE_MAIL_KEEP * 86400', '$now - 9 * PENUMBRA_NOTICE_MAIL_KEEP * 86400'),
    ('php', M, 'if (++$n > $limit && ', 'if (++$n > $limit || '),
    ('php', M, "$tell() && @file_put_contents($f, '1') !== false", '$tell()'),
    # the ways in
    ('php', 'analytics_all.php', "if ($excludeAdmins) $s[] = array('do' => 'drop', 'who' => 'admin'", "if (false) $s[] = array('do' => 'drop', 'who' => 'admin'"),
    ('php', 'penumbra_admin_chrome.php', 'border-radius: 6px 6px 0 0; padding: 9px 18px; margin: 0; font: inherit;', 'border-radius: 6px; padding: 9px 18px; margin: 0; font: inherit;'),
    # the page's answers
    ('http', N, "if (empty($currentUserKey) || !$isAdmin) {", 'if (empty($currentUserKey)) {'),
    ('http', N, "if (!hash_equals($CSRF, isset($_POST['csrf']) && is_string($_POST['csrf']) ? $_POST['csrf'] : ''))", 'if (false)'),
    ('http', N, " || $now[$k]['mail'] !== $mail)", ')'),
    ('http', N, "if ($job['by']['uid'] !== $by['uid']) pnb_ne_refuse(", 'if (false) pnb_ne_refuse('),
    ('http', N, "if ($old) { pnb_ne_told($old); pnb_ne_answer(array('ok' => true, 'job' => pnb_ne_say($old, $by))); }", "if ($old) $id = bin2hex(random_bytes(16));"),
    ('http', N, "if ($no) @logPenumbraAudit(null, 'EMAIL_FAIL'", "if (false) @logPenumbraAudit(null, 'EMAIL_FAIL'"),
    ('http', N, "if ($new) @unlink(penumbraNoticeMailFile($job['id'], 'json'", "if (false) @unlink(penumbraNoticeMailFile($job['id'], 'json'"),   # (2026-12-28, faultfix3) it was a syntax error: the page did not draw
    ('http', N, "if ($old) { pnb_ne_told($old);", "if ($old) {"),
    ('http', N, "pnb_ne_told($job);\n            try { $st = penumbraNoticeMailStep", "try { $st = penumbraNoticeMailStep"),
    ('http', N, "if (!is_array($t) || !isset($t[0], $t[1]) || !is_scalar($t[0]) || !is_string($t[1])) pnb_ne_refuse('This page is out of date. Reload it: what you entered is kept.');", "if (!is_array($t) || !isset($t[0], $t[1])) continue;"),
    # the page
    ('edge', J, 'mine = ++asked;   // an answer still on its way is to the steps as they were', 'mine = asked;'),
    ('edge', J, "if (t) { return ['Step ' + (i + 1) + ': \"'", "if (false) { return ['Step ' + (i + 1) + ': \"'"),
    ('edge', J, "if (!a || a.wait || a.bad || a.err) { return ['Step '", "if (false) { return ['Step '"),
    ('edge', J, "if (type && type.value.replace(/[,\\s]/g, '') !== String(n))", 'if (false)'),
    ('edge', J, "if (d && d.again) { buttons(", 'if (false) { buttons('),
    ('edge', J, "if (b.hasAttribute('data-again')) { ans = null; ask();", "if (b.hasAttribute('data-again')) {"),
    ('edge', J, 'function (why) { hold(false); runNote = why; progress(curJob); }', 'function (why) { runNote = why; progress(curJob); }'),
    ('edge', J, "if (sending) { dlg.showModal(); return; }", ''),
    ('edge', J, ' && JSON.stringify(msg) === sentMsg', ''),
    ('edge', J, "var h = (needsVals(s) && s.had[srcKey(s)]) || [];", 'var h = [];'),
    ('edge', J, "return m.length ? m.join(';') : r.replace(/\\t/g, ' ');", "return r.replace(/\\t/g, ',');"),
    ('edge', J, 'if (got && entered(old)) {', 'if (false) {'),
    ('edge', J, "!DOES.some(function (x) { return x[0] === d; })) { lost = true; return; }", "!DOES.some(function (x) { return x[0] === d; })) { return; }"),
    ('edge', J, 'if (same.length === 1) {', 'if (same.length) {'),
    ('edge', J, "function can(p) { return p[OUT] !== 'nomail'; }", 'function can(p) { return true; }'),
    ('edge', J, 'if (mine !== useN || dlg.open) { return; }', ''),
    ('edge', J, 'if (mine !== useN || dlg.open) { return; }', 'if (dlg.open) { return; }'),
    ('edge', J, 'msg: it.msg, steps: it.steps', 'msg: msg, steps: steps'),
    ('edge', J, "j.why ? j.why + ' At the last count: '", "j.why ? j.why + ' '"),
    ('edge', J, 'if (j.done || (!j.busy && (j.stopped || j.down || !j.left)))', 'if (j.done || j.stopped || j.down || !j.left)'),
    ('edge', J, "(j.done || j.gone ? '' : j.mine && !j.busy", "(!j.left ? '' : j.mine && !j.busy"),
    ('edge', J, " box.querySelector('.ne-all button').focus();", ''),
    ('edge', J, 'if (at === box || !at || document.contains(at)) { return; }', 'return;'),
    ('edge', J, 'parts = [inp.value.slice(0, inp.selectionStart), t, inp.value.slice(inp.selectionEnd)].join', 'parts = [t].join'),
    ('edge', J, ' && !(L || []).some(name)', ''),
    ('edge', J, "i > 2 ? '.ne-up' : '.ne-do'", "'.ne-ico'"),
    ('edge', 'system_notice.php', 'if (!whole(w)) { return; }', ''),
    ('edge', 'system_notice.php', "if (named.length) { steps.push({ 'do': 'add'", "if (named.length) { steps.push({ 'do': steps.length ? 'keep' : 'add'"),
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
    """one of MUTANTS on the stage, run, and put back: how many checks saw it"""
    part, f, old, new = MUTANTS[n - 1]
    p = os.path.join(stage, *f.split('/'))
    with open(p, encoding='utf-8', newline='') as h:
        was = h.read()
    if was.count(old) != 1:
        return 'the text is there %d times: %s' % (was.count(old), old[:70]), part, f
    with open(p, 'w', encoding='utf-8', newline='') as h:
        h.write(was.replace(old, new))
    try:
        r = parts(stage, part, first=True)[0]
        return r[2], part, f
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
            which = [n for n in range(1, len(MUTANTS) + 1) if a['mutant'] in ('all', MUTANTS[n - 1][0], str(n))]
            for p in sorted(set(MUTANTS[n - 1][0] for n in which)):   # green with nothing broken, or a red proves nothing
                r = parts(stage, p)[0]
                if r[2]:
                    print(r[3] + '\nthe copy itself is red: no mutant was tried')
                    return 2
            alive = 0
            for n in which:
                got, part, f = mutate(app, n, stage)
                bad = isinstance(got, str) or not got
                alive += bad
                print('mutant %-3d %-5s %-34s %s' % (n, part, f, got if isinstance(got, str) else '%d RED' % got if got else 'NOT SEEN'), flush=True)
            print('SUMMARY  mutants not seen=%d' % alive)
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
