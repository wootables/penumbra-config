# jfiles client mutants (2026-12-19, jfpanel): single-point breakages of the Files tab's page code and main.js's upload bar;
# each must turn client.py red.   py -3 mutants_client.py [--app <app dir>] [--lanes N]   (no --app: live; 2 lanes)
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
APP = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
LANES = int(sys.argv[sys.argv.index('--lanes') + 1]) if '--lanes' in sys.argv else 2   # more lanes of headless Edge read as false kills
PJ, MJ = 'js/penumbra_journal.js', 'js/main.js'
M = [
    ('sha-any', PJ, "if (want[hex] > 0) { want[hex]--; checked++; }", "if (true) { want[hex]--; checked++; }"),
    ('short-ok', PJ, "                else if (got !== total) throw cut(got, buf);\n", "\n"),
    ('long-ok', PJ, "if (got + c.length > total) { try { rd.cancel(); } catch (e) { } throw fail('The zip came longer than the server said, so it was not saved. Try again.'); }", "if (false) { }"),
    ('plan-files', PJ, "if (cur.length && (cur.length + 1 > L.files || b + s > L.bytes))", "if (cur.length && (cur.length > L.files || b + s > L.bytes))"),
    ('sel-ignored', PJ, "        if (picked.length) return { rows: picked, how: 'sel' };\n", "\n"),
    ('reset-guard', PJ, "            if (st !== _fl) return;\n            flZipLine('success', esc(said));\n", "            flZipLine('success', esc(said));\n"),
    ('refocus-catch', PJ, "            flZipUi();\n            if (refocus) flZipRefocus();\n        });\n", "            flZipUi();\n        });\n"),
    ('changed-noreload', PJ, "            if (err && err.changed) loadNotes(false);   // the list as it is now: download again from it\n", "\n"),
    ('sel-noprune', PJ, "        Object.keys(_fl.sel).forEach(function (k) { if (!live[k]) delete _fl.sel[k]; });", ""),
    ('hist-noreload', PJ, "if (again) flHistLoad(k); else flHistPaint(k);", "flHistPaint(k);"),
    ('skeleton-always', PJ, "        if (!$b.children('.jf-live').length) {\n            $b.html(flSkeletonHtml());\n", "        if (true) {\n            $b.html(flSkeletonHtml());\n"),
    ('del-no-history', PJ, "        if (flCanHistory() && !it.private && +id) btns +=", "        if (false) btns +="),
    ('ev-unescaped', PJ, "(e.reason ? ': <span class=\"jf-reason-text\">' + esc(e.reason) + '</span>' : '')", "(e.reason ? ': <span class=\"jf-reason-text\">' + e.reason + '</span>' : '')"),
    ('shownote-nofilter', PJ, "{ $('#journalSearch').val(''); setNoteFilter(''); $c = $('#journalNotesList').find(sel); }", "{ }"),
    ('release-on-report-hold', PJ, "            else if (held !== 'r') btns += '<button type=\"button\" class=\"jf-btn jf-btn-quiet jf-file-release\">Release hold</button>';",
                                   "            else btns += '<button type=\"button\" class=\"jf-btn jf-btn-quiet jf-file-release\">Release hold</button>';"),
    ('name-not-numeric', 'js/penumbra_journal.js', "nm(b), undefined, { sensitivity: 'base', numeric: true }", "nm(b), undefined, { sensitivity: 'base' }"),
    ('up-cancel-after-sent', MJ, "if ((jq || req) && !sentAll && !stopped) { stopped = true;", "if ((jq || req) && !stopped) { stopped = true;"),
    ('up-raw-abort', MJ, "if (jq && jq.abort) jq.abort(); else req.abort();", "req.abort();"),   # a raw abort reads as an expired sign-in
    ('up-no-delay', MJ, "timer = setTimeout(paint, size > 2 * 1048576 ? 0 : 400);", "timer = setTimeout(paint, 0);"),
]
def run(m):
    name, rel, old, new = m
    d = tempfile.mkdtemp(prefix='pnbflm_')
    try:
        os.makedirs(os.path.join(d, 'js'))
        for f in (PJ, MJ, 'js/jquery-3.7.1.min.js'): shutil.copyfile(os.path.join(APP, f), os.path.join(d, f))
        p = os.path.join(d, rel)
        b = open(p, 'rb').read()
        crlf = b.count(b'\r\n') > b.count(b'\n') // 2
        o, n = (old.replace('\n', '\r\n'), new.replace('\n', '\r\n')) if crlf else (old, new)
        ob, nb = o.encode('utf-8'), n.encode('utf-8')
        c = b.count(ob)
        if c != 1: return name, 'ANCHOR %d' % c, ''
        open(p, 'wb').write(b.replace(ob, nb))
        r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'client.py'), '--app', d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1700)
        t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', r.stdout)
        fails = [l.split()[1] for l in r.stdout.splitlines() if l.startswith('FAIL')]
        if not t: return name, 'NO TOTAL', r.stdout[-300:]
        return name, ('KILLED' if int(t.group(2)) > 0 else 'SURVIVED'), ' '.join(fails[:6])
    finally:
        shutil.rmtree(d, ignore_errors=True)
print('app: ' + APP)
with cf.ThreadPoolExecutor(LANES) as ex:
    res = list(ex.map(run, M))
k = 0
for name, v, why in res:
    k += v == 'KILLED'
    print('%-24s %-9s %s' % (name, v, why))
print('killed %d of %d' % (k, len(M)))
sys.exit(0 if k == len(M) else 1)
