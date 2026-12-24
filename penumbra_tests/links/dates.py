# The spellings of a date (2026-12-08, linkfix3 #1): what the page and the server read, side by side.
#   py -3 dates.py --app DIR          prints the whole table
# run.py runs it too: check(app) -> [(name, ok, new, why)].
# Page: penumbraParseRangeEnd and the link's reader, lifted out of main.js into headless Edge. Server: resolveParamDateExpression
# (shared_logic.php) and the scheduler's _sr_resolve_relative_date (penumbra_search.php).
import datetime, html, json, os, re, shutil, subprocess, sys, tempfile
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIB = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'
sys.path.insert(0, LIB)
import pnblift, pnbserve

Y = datetime.date.today().year
ASK, TWO = 'asked', 'asked: two dates'
# The text, the day it stands for (or ASK / TWO), and True when the app read it otherwise before linkfix3
T = [
    # numbers, month first
    ('07-01-25', '2025-07-01', 1), ('07-01-2025', '2025-07-01', 1), ('7-1-25', '2025-07-01', 1), ('7-1-2025', '2025-07-01', 1), ('12-31-2025', '2025-12-31', 1), ('12-31-25', '2025-12-31', 1),
    ('07/01/25', '2025-07-01', 0), ('7/1/2025', '2025-07-01', 0), ('12/31/2025', '2025-12-31', 0), ('01/05/55', '1955-01-05', 0), ('01-05-55', '1955-01-05', 1), ('1/5/1926', '1926-01-05', 0),
    ('13-07-2025', ASK, 1), ('13/07/2025', ASK, 0), ('31-12-25', ASK, 1), ('02-30-2025', ASK, 1), ('7/1-2025', ASK, 1), ('00-01-25', ASK, 1),
    # the year first
    ('2025-07-01', '2025-07-01', 0), ('2025-7-1', '2025-07-01', 0), ('2025/07/01', '2025-07-01', 0), ('2025/7/1', '2025-07-01', 0), ('2025.07.01', '2025-07-01', 1), ('20250701', '2025-07-01', 1),
    ('2025-02-30', ASK, 0), ('2025-13-45', ASK, 0), ('20251301', ASK, 0), ('99999999', ASK, 0),
    # the picker's own, in any case
    ('01-JUL-25', '2025-07-01', 0), ('1-jul-25', '2025-07-01', 0), ('01-JUL-2025', '2025-07-01', 0), ('31-DEC-49', '2049-12-31', 0), ('01-JAN-1950', '1950-01-01', 0), ('01-JAN-50', '1950-01-01', 0),
    ('31-FEB-2025', ASK, 0), ('01-XXX-25', ASK, 0), ('FEB-30-2025', ASK, 1),
    # a month by its name
    ('July 1, 2025', '2025-07-01', 0), ('July 1 2025', '2025-07-01', 0), ('Jul 1, 2025', '2025-07-01', 0), ('Jul. 1, 2025', '2025-07-01', 0), ('July 1st, 2025', '2025-07-01', 0), ('JULY  1,  2025', '2025-07-01', 0),
    ('Jul-01-2025', '2025-07-01', 0), ('Jul-1-2025', '2025-07-01', 1), ('1 July 2025', '2025-07-01', 0), ('1st July 2025', '2025-07-01', 0), ('1-July-2025', '2025-07-01', 0), ('1JUL2025', '2025-07-01', 0), ('1 Jul 25', '2025-07-01', 0),
    ('Sept 5, 2025', '2025-09-05', 0), ('5-Sept-2025', '2025-09-05', 0), ('May 5, 2025', '2025-05-05', 0), ('2025-JUL-01', '2025-07-01', 0), ('July 45, 2025', ASK, 1),
    # a month and a year alone: the first of it
    ('JUL-25', '2025-07-01', 1), ('Jul-25', '2025-07-01', 1), ("Jul '25", '2025-07-01', 1), ('JUL/25', '2025-07-01', 1), ('JUL-2025', '2025-07-01', 0), ('July 2025', '2025-07-01', 0), ('July, 2025', '2025-07-01', 1),
    ('2025-07', '2025-07-01', 0), ('2025/07', '2025-07-01', 1), ('07/2025', '2025-07-01', 1), ('7-2025', '2025-07-01', 1), ('2025 July', '2025-07-01', 0), ('JUL-55', '1955-07-01', 1),
    # without a year: this one
    ('July 1', '%d-07-01' % Y, 0), ('1 July', '%d-07-01' % Y, 0), ('25-JUL', '%d-07-25' % Y, 0), ('July 25th', '%d-07-25' % Y, 0), ('7/1', '%d-07-01' % Y, 0), ('7-1', '%d-07-01' % Y, 1),
    # with a weekday or a time
    ('Tue, 1 Jul 2025', '2025-07-01', 0), ('Tuesday, July 1, 2025', '2025-07-01', 0), ('2025-07-01T00:00:00Z', '2025-07-01', 1), ('2025-07-01T04:00:00.000Z', '2025-07-01', 0), ('2025-07-01 10:30', '2025-07-01', 0),
    ('7/1/2025 12:00 AM', '2025-07-01', 0), ('7/1/2025 11:59:59 PM', '2025-07-01', 0), ('07-01-2025 12:00:00 AM', '2025-07-01', 1), ('2025-07-01T23:30:00-05:00', '2025-07-01', 1), ('July 1, 2025 at 5 pm', '2025-07-01', 1),
    # what can be two dates
    ('JUL 25', TWO, 1), ('July 25', TWO, 1), ('JUL25', TWO, 1), ('07.01.2025', TWO, 1), ('1.7.2025', TWO, 1), ('07.01.25', TWO, 1),
    # two digits behind a month are a year from 2010 to the next one, and where no day has them
    ('JUN-30', TWO, 1), ('DEC-31', TWO, 1), ('JUL-01', TWO, 1), ('JAN-09', TWO, 1), ('JUN/30', TWO, 1), ('JAN-%02d' % ((Y + 2) % 100), TWO, 1), ('JAN-10', '2010-01-01', 1), ('JAN-%02d' % ((Y + 1) % 100), '%d-01-01' % (Y + 1), 1),
    ('JAN-32', '2032-01-01', 1), ('JAN-99', '1999-01-01', 1), ('JAN-00', '2000-01-01', 1), ("Jun '30", '2030-06-01', 1), ("JUN'01", '2001-06-01', 1),
    # no date
    ('2025', ASK, 1), ('FY2025', ASK, 1), ('FY25', ASK, 1), ('Q1 2025', ASK, 1), ('fiscal year 2025', ASK, 1), ('abc1', ASK, 1), ('soon', ASK, 0), ('January', ASK, 0), ('last year', ASK, 0), ('1735689600', ASK, 1),
    ('Building 7 of 9', ASK, 1), ('5', ASK, 1), ('last fiscal year', ASK, 0),
]
# What nobody can be asked about, a report's default= and a saved task's answer: the day the server has always made of it
OLD = [('June 30', '%d-06-30' % Y), ('July 25', '%d-07-25' % Y), ('JUL 25', '%d-07-25' % Y), ('JUN-30', '%d-06-30' % Y), ('13-07-2025', '2025-07-13'), ('31-12-2025', '2025-12-31'), ('1.7.2025', '2025-07-01'), ('9/31/2025', '2025-10-01')]
# Worked out when the report runs: the page passes these on as they are, and the server must read them as before
REL = ['TODAY', 'TODAY-30', 'SYSDATE+7', 'yesterday', 'first day of last month', 'last day of this quarter', 'first day of this fiscal year', '3 months ago', 'last friday', 'first day of 9 months ago', '+30 days', '-1 month',
       'first monday of january 2027', '2 weeks ago monday']


def lifted(app):
    src = pnblift.read(os.path.join(app, 'js', 'main.js'))
    out = []
    for n in ('penumbraFormatRangeEnd', 'penumbraParseRangeEnd', 'resolveKeywordDate', 'resolveDynamicDate', '_pnbLinkCut', '_pnbDateOnly', '_pnbDateText', '_pnbDateWritten', '_pnbDateShown', '_pnbLinkDate'):
        try: out.append(pnblift.lift(src, n, lang='js'))
        except pnblift.LiftError: out.append('var %s = null;' % n)
    try: out.append(pnblift.find(src, '_PNB_DATE_WORDS', lang='js', kind='var')['text'])
    except pnblift.LiftError: pass
    return '\n'.join(out)


PAGE = r'''
var OUT = {};
LIST.forEach(function (t) {
    var r;
    try {
        r = _pnbLinkDate({ name: 'd' }, t);
        if (typeof r === 'string') r = { text: t, rule: r };   // before linkfix3: the day alone
        r.shown = _pnbDateShown ? _pnbDateShown(r.text) : '';
    } catch (e) { r = { asked: String(e.pnbAsk || e.message) }; }
    OUT[t] = r;
});
document.getElementById('out').textContent = 'PNBOUT' + JSON.stringify(OUT) + 'PNBEND';
'''


def page(app, texts):
    d = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_lnkd_'))
    try:
        for f in ('moment.min.js', 'moment.js'):
            p = os.path.join(app, 'js', f)
            if os.path.exists(p): shutil.copyfile(p, os.path.join(d, 'moment.js')); break
        open(os.path.join(d, 'p.html'), 'w', encoding='utf-8').write('<!DOCTYPE html><meta charset="utf-8"><pre id="out"></pre><script src="moment.js"></script><script>var LIST = %s;\n%s\n%s</script>'
                                                                   % (json.dumps(texts).replace('</', '<\\/'), lifted(app).replace('</', '<\\/'), PAGE))
        o = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--user-data-dir=' + os.path.join(d, 'p'), '--virtual-time-budget=4000', '--dump-dom',
                            'file:///' + os.path.join(d, 'p.html').replace('\\', '/')], stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, timeout=90).stdout.decode('utf-8', 'replace')
        m = re.search(r'<pre id="out">PNBOUT(.*?)PNBEND</pre>', o, re.S)
        if not m: raise SystemExit('dates: the page said nothing: ' + o[:400])
        return json.loads(html.unescape(m.group(1)))
    finally: pnbserve.end(d)


SERVER = r'''<?php
date_default_timezone_set('America/New_York');
$APP = $argv[1]; $in = json_decode(file_get_contents($argv[2]), true);
foreach (array('shared_logic.php', 'penumbra_search.php') as $f) {
    $t = tempnam(sys_get_temp_dir(), 'pnblk'); file_put_contents($t, preg_replace('/^\s*(?:require|include)(?:_once)?\b[^\n]*$/m', '', file_get_contents("$APP/$f"))); require_once $t; @unlink($t);
}
$out = array();
foreach ($in as $t) {
    $s = _sr_resolve_relative_date($t, 'date');
    $out[$t] = array('o' => resolveParamDateExpression($t, 'oracle', 'date', true), 'm' => resolveParamDateExpression($t, 'mssql', 'date', true), 's' => $s === null ? $t : $s,
        'd' => array(resolveParamDateExpression($t, 'oracle', 'date'), resolveParamDateExpression($t, 'mssql', 'date')),
        'r' => penumbraDateRangeResolve(array('type' => 'date-range'), $t . '..01-JAN-2099'), 'n' => resolveParamDateExpression($t, 'oracle', null), 'x' => resolveParamDateExpression($t, 'oracle', 'text'));
}
echo json_encode($out);
'''


def server(app, texts):
    d = tempfile.mkdtemp(prefix='pnb_lnkd_')
    try:
        open(os.path.join(d, 's.php'), 'w').write(SERVER); open(os.path.join(d, 'in.json'), 'w', encoding='utf-8').write(json.dumps(texts))
        o = subprocess.run([PHP, '-n', os.path.join(d, 's.php'), app, os.path.join(d, 'in.json')], stdout=subprocess.PIPE, stderr=subprocess.STDOUT).stdout.decode('utf-8', 'replace')
        try: return json.loads(o)
        except ValueError: raise SystemExit('dates: ' + o[:800])
    finally: shutil.rmtree(d, ignore_errors=True)


MON = 'JAN FEB MAR APR MAY JUN JUL AUG SEP OCT NOV DEC'.split()
def iso(t):    # a date as either database is sent it, as YYYY-MM-DD; None when it is none
    m = re.fullmatch(r'(\d{1,2})-([A-Za-z]{3})-(\d{4}|\d{2})', t or '')
    if m and m.group(2).upper() in MON:
        y = int(m.group(3)) + (0 if len(m.group(3)) == 4 else 1900 if int(m.group(3)) >= 50 else 2000)
        try: return datetime.date(y, MON.index(m.group(2).upper()) + 1, int(m.group(1))).isoformat()
        except ValueError: return None
    if re.fullmatch(r'\d{4}-\d\d-\d\d', t or ''):
        try: return datetime.date.fromisoformat(t).isoformat()
        except ValueError: return None
    return None


def check(app):
    texts = list(dict.fromkeys([t[0] for t in T] + REL + [t[0] for t in OLD]))
    P, S, out = page(app, texts), server(app, texts), []
    for t, want, new in T:
        p, s = P[t], S[t]
        if want in (ASK, TWO):
            ok = 'asked' in p and (('two dates' in p['asked']) == (want == TWO)); why = json.dumps(p)
            out.append(('dates.page %s' % t, ok, bool(new), why))
            bad = {k: s[k] for k in ('o',) if iso(s[k]) is not None}      # ...and the server makes no date of it
            out.append(('dates.server %s' % t, not bad, None, json.dumps(bad)))
            out.append(('dates.range %s' % t, 'error' in s['r'], None, json.dumps(s['r'])))
        else:
            # the page: the day for the rules, and what it sends on is that day to the server
            ok = 'asked' not in p and (p['rule'] == '' or iso(p['rule']) == want) and p['shown'] != '' and iso(p['shown']) == want
            out.append(('dates.page %s' % t, ok, bool(new), json.dumps(p)))
            out.append(('dates.server %s' % t, iso(s['o']) == want and iso(s['s']) == want, None, json.dumps([s['o'], s['s']])))
            out.append(('dates.mssql %s' % t, iso(s['m']) == want or t == '01-JAN-50', None, json.dumps(s['m'])))
            out.append(('dates.range %s' % t, s['r'].get('from') is not None and iso(s['r']['from']) == want if ':' not in t and ' pm' not in t and not t.startswith('Tue') else True, None, json.dumps(s['r'])))
    for t, want in OLD:
        out.append(('dates.old %s' % t, [iso(x) for x in S[t]['d'] + [S[t]['s']]] == [want] * 3, False, json.dumps(S[t])))
    for t in REL:
        out.append(('dates.page %s' % t, 'asked' not in P[t] and P[t]['text'] == t, False, json.dumps(P[t])))
        out.append(('dates.server %s' % t, iso(S[t]['o']) is not None and iso(S[t]['s']) == iso(S[t]['o']) and (P[t]['shown'] == '' or iso(P[t]['shown']) == iso(S[t]['o'])), False, json.dumps([S[t], P[t]])))
    return out


if __name__ == '__main__':
    app = os.path.abspath(sys.argv[sys.argv.index('--app') + 1])
    res = check(app)
    for r in res:
        if not r[1]: print('  FAIL  %s   %s' % (r[0], r[3][:260]))
    print('%d checks, %d red' % (len(res), len([r for r in res if not r[1]])))
