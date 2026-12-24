# jftext client mutants (2026-12-19): single-point breakages of the Files tab's search inside files (penumbra_journal.js:
# the filter, the files_search and files_text_read calls, the line under the filter, the line of text inside a file);
# each must turn client_doc.py --tests client_text_tests.js red.
#   py -3 mutants_jftext_client.py [--app <app dir>] [--lanes N] [name ...]   (no --app: live; 2 lanes - more lanes of
#   headless Edge read as false kills). A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
PJ, MJ = 'js/penumbra_journal.js', 'js/main.js'
COPY = (PJ, MJ, 'js/jquery-3.7.1.min.js', 'manage_journal.php')
M = [
    # on or off; when the words are looked for inside
    ('t-on-ignores-off', PJ, "function flTextOn() { return !!(_filesInfo && _filesInfo.text && _filesInfo.text.on); }", "function flTextOn() { return !!(_filesInfo && _filesInfo.text); }"),
    # (2026-12-23, fsweep) one letter is a word of its own now: asked too; quotes alone are not
    ('t-will-one-letter', PJ, "flTextOn() && flTerms(q).terms.length > 0 &&", "flTextOn() && flTerms(q).terms.join('').length > 1 &&"),
    ('t-will-quotes-count', PJ, "flTextOn() && flTerms(q).terms.length > 0 &&", "flTextOn() && String(q || '').trim() !== '' &&"),
    ('t-will-no-stored-file', PJ, " && flRows().some(function (r) { return +r.n.ATTACH_FILE_ID > 0; });", ";"),
    ('t-placeholder-same', PJ, "var ph = flTextOn() ? 'Filter by name, type, note, person, row or words inside\\u2026' :", "var ph = false ? 'Filter by name, type, note, person, row or words inside\\u2026' :"),
    # the filter
    ('t-for-any-words', PJ, "return (t && !t.err && t.q === String(_fl.q || '').trim()) ? t : null; }", "return (t && !t.err) ? t : null; }"),
    ('t-hit-any-term', PJ, "            return !!h && txHas.every(function (f, i) { return h.t.indexOf(i) >= 0 || f(hay); });", "            return !!h;"),
    ('t-fold-accents', PJ, "        try { s = s.normalize('NFD').replace(/[\\u0300-\\u036f]/g, ''); } catch (e) { /* an old browser: as it is */ }\n", ""),
    ('t-filter-quotes', PJ, r"""re = /"([^"]*)"?|([^\s"]+)/g;""", r"""re = /"([^"]*)"(?!)|(\S+)/g;"""),
    # files_search
    ('t-search-get', PJ, "        $.ajax({ url: API, method: 'POST', contentType: 'application/json', dataType: 'json',   // POST: the words stay out of the web server's log",
                         "        $.ajax({ url: API, method: 'GET', contentType: 'application/json', dataType: 'json',   // POST: the words stay out of the web server's log"),
    ('t-search-q-in-url', PJ, "        $.ajax({ url: API, method: 'POST', contentType: 'application/json', dataType: 'json',   // POST: the words stay out of the web server's log",
                              "        $.ajax({ url: API + '?q=' + encodeURIComponent(q), method: 'POST', contentType: 'application/json', dataType: 'json',"),
    ('t-search-untrimmed', PJ, "    function flTextSearch(q) {\n        q = String(q || '').trim();", "    function flTextSearch(q) {\n        q = String(q || '');"),
    ('t-answer-older-search', PJ, "                if (my !== _flTxReq || String(_fl.q || '').trim() !== q) return;   // a newer search, or other words typed since (theirs to come)",
                                  "                if (String(_fl.q || '').trim() !== q) return;"),
    ('t-answer-other-words', PJ, "                if (my !== _flTxReq || String(_fl.q || '').trim() !== q) return;   // a newer search, or other words typed since (theirs to come)",
                                 "                if (my !== _flTxReq) return;"),
    ('t-answer-info-ignored', PJ, "                if (info !== _filesInfo) { flTextSearch(_fl.q); return; }   // the list read again meanwhile: asked again, for it\n", ""),
    ('t-need-ignores-stale', PJ, "&& !(_fl.tx && _fl.tx.q === q && !_fl.tx.err && !_fl.tx.stale); }", "&& !(_fl.tx && _fl.tx.q === q && !_fl.tx.err); }"),
    ('t-need-ignores-error', PJ, "&& !(_fl.tx && _fl.tx.q === q && !_fl.tx.err && !_fl.tx.stale); }", "&& !(_fl.tx && _fl.tx.q === q && !_fl.tx.stale); }"),
    ('t-looking-not-set', PJ, "                _fl.tq = flTextNeed(v) ? String(v).trim() : '';   // (jftext) an empty list says it is looking (the words are looked for once the typing rests)\n", ""),
    ('t-said-too-soon', PJ, "                if (!flTextNeed(v)) flSay(String(v).trim() ?", "                if (true) flSay(String(v).trim() ?"),
    ('t-said-no-reason', PJ, "        flSay(flMatches(n) + ((t && t.q === q && t.err) ? ' ' + t.err : ''));", "        flSay(flMatches(n));"),
    ('t-fail-not-drawn', PJ, "                flPaintList();   // the files whose names match, the reason above them", "                flTextLine();"),
    ('t-no-need-not-drawn', PJ, "            if (was) flPaintList(); else flTextLine();   // a list that said it was looking shows what it has", "            flTextLine();"),
    ('t-start-not-drawn', PJ, "        if (was !== q) flPaintList(); else flTextLine();   // an empty list says it is looking, not that nothing matches", "        flTextLine();"),
    # the line under the filter; the line inside a file
    ('t-line-unescaped', PJ, "            else if (_fl.tx && _fl.tx.q === q && _fl.tx.err) out.push(esc(_fl.tx.err) + flAgain('search', 'Search again'));", "            else if (_fl.tx && _fl.tx.q === q && _fl.tx.err) out.push(_fl.tx.err + flAgain('search', 'Search again'));"),
    ('t-line-no-locked', PJ, "                if (c.l) no.push(c.l + ' locked with a password');\n", ""),
    ('t-line-no-more', PJ, "                if (tx && tx.more) {   // (2026-12-23, fsweep)", "                if (false) {   // (2026-12-23, fsweep)"),
    ('t-line-no-long', PJ, "                if (c.c) out.push(", "                if (false) out.push("),
    ('t-inside-unescaped', PJ, "            return (p && p[1]) ? '<mark class=\"jf-hit\">' + esc(p[0]) + '</mark>' : esc(p ? p[0] : '');",
                               "            return (p && p[1]) ? '<mark class=\"jf-hit\">' + esc(p[0]) + '</mark>' : (p ? p[0] : '');"),
    ('t-inside-not-marked', PJ, "            return (p && p[1]) ? '<mark class=\"jf-hit\">' + esc(p[0]) + '</mark>' : esc(p ? p[0] : '');",
                                "            return esc(p ? p[0] : '');"),
    # files_text_read
    ('t-read-not-only-unread', PJ, "if (f && st[f] === 'u' && !trd.tried[f] && ids.length < 200) ids.push(f);", "if (f && st[f] !== undefined && !trd.tried[f] && ids.length < 200) ids.push(f);"),
    ('t-read-tried-again', PJ, "if (f && st[f] === 'u' && !trd.tried[f] && ids.length < 200) ids.push(f);", "if (f && st[f] === 'u' && ids.length < 200) ids.push(f);"),
    ('t-read-cap', PJ, "if (f && st[f] === 'u' && !trd.tried[f] && ids.length < 200) ids.push(f);", "if (f && st[f] === 'u' && !trd.tried[f] && ids.length < 300) ids.push(f);"),
    ('t-read-busy-ignored', PJ, "        if (!flTextOn() || _fl.trd.busy) return;", "        if (!flTextOn()) return;"),
    ('t-read-left-not-again', PJ, "                if (+resp.read > 0 && Array.isArray(resp.left) && resp.left.length) flTextRead();\n", ""),
    ('t-read-left-kept-tried', PJ, "                (Array.isArray(resp.left) ? resp.left : []).forEach(function (f) { delete trd.tried[f]; });\n", ""),
    ('t-read-state-lost', PJ, "Object.keys(resp.st || {}).forEach(function (f) { var k = resp.st[f]; if (k) s[f] = k; else delete s[f]; got = true; });",
                              "Object.keys(resp.st || {}).forEach(function (f) { delete s[f]; got = true; });"),
    ('t-reread-no-search', PJ, "                if (got && (_fl.tx || _fl.tq)) { if (_fl.tx) _fl.tx.stale = true; flTextSearch(_fl.q); } else flTextLine();",
                               "                flTextLine();"),
    ('t-reread-misses-asked', PJ, "                if (got && (_fl.tx || _fl.tq)) { if (_fl.tx) _fl.tx.stale = true; flTextSearch(_fl.q); } else flTextLine();",
                                  "                if (got && _fl.tx) { _fl.tx.stale = true; flTextSearch(_fl.q); } else flTextLine();"),
    ('t-tab-not-read', PJ, "        flTextRead();   // (2026-12-19, jftext) the words of the files listed that were not read yet\n", ""),
]
def judge(d):
    r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'client_doc.py'), '--app', d, '--tests', 'client_text_tests.js'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1700)
    t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', r.stdout)
    return t, [l.split()[1] for l in r.stdout.splitlines() if l.startswith('FAIL')], r.stdout
def copy_app():
    d = tempfile.mkdtemp(prefix='pnbtxm_')
    os.makedirs(os.path.join(d, 'js'))
    for f in COPY: shutil.copyfile(os.path.join(APP, f), os.path.join(d, f))
    return d
def run(m):
    name, rel, old, new = m
    d = copy_app()
    try:
        p = os.path.join(d, rel)
        b = open(p, 'rb').read()
        crlf = b.count(b'\r\n') > b.count(b'\n') // 2
        o, n = (old.replace('\n', '\r\n'), new.replace('\n', '\r\n')) if crlf else (old, new)
        ob, nb = o.encode('utf-8'), n.encode('utf-8')
        c = b.count(ob)
        if c != 1: return name, 'ANCHOR %d' % c, ''
        open(p, 'wb').write(b.replace(ob, nb))
        t, fails, out = judge(d)
        if not t: return name, 'NO TOTAL', out[-300:]
        return name, ('KILLED' if int(t.group(2)) > 0 else 'SURVIVED'), ' '.join(fails[:6])
    finally:
        shutil.rmtree(d, ignore_errors=True)
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    d = copy_app()
    try: t, fails, out = judge(d)
    finally: shutil.rmtree(d, ignore_errors=True)
    if not t or int(t.group(2)) != 0:
        print('CONTROL is not GREEN: ' + (' '.join(fails[:8]) if t else out[-300:]) + ' - nothing judged', flush=True)
        sys.exit(2)
    print('control GREEN (%s checks)' % t.group(1), flush=True)
    todo = [m for m in M if not args or m[0] in args]
    with cf.ThreadPoolExecutor(LANES) as ex:
        res = list(ex.map(run, todo))
    k = 0
    for name, v, why in res:
        k += v == 'KILLED'
        print('%-28s %-9s %s' % (name, v, why))
    print('killed %d of %d' % (k, len(todo)))
    sys.exit(0 if k == len(todo) else 1)
