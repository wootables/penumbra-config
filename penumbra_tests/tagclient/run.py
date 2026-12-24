# =============================================================================
# TAGCLIENT (2026-11-28, tagfix T1 / T7 / T8 / T13 / T16 / T19): the browser side of the label tags, as BEHAVIOUR.
# The real code - js/pinned_reports.js whole (+ landing.js), and the blocks of js/main.js, js/penumbra_repository.js and
# js/penumbra_dashboard.js cut out by their own first lines - runs in headless Edge on stub pages (XHR / fetch / $.ajax /
# checkServerId are stubs: nothing reaches a network; no ports, no PHP).
#   t8_build.py    the home filter: a pin's tags survive every redraw, one request                       T8 *
#   main_build.py  the Save dialog's ID check and tag pills, Version History's tag note, the schedule
#                  editor's condition preview, a restore's question and follow-up        T1 / T7 / T13 / T19 / T16 / T3 / T4 *
#   rd_build.py    the repository pencil and Undo toast, the dashboard Tags row and its 409s           repo * / undo * / dash *
#
#   py -3 run.py                 candidate = LIVE
#   py -3 run.py --stage DIR     a stage in the app layout (js\ inside; a file it lacks comes from live)
#   py -3 run.py --control       the candidate must be RED on what the fixes are about (the files before the fix)
#   py -3 run.py --mutants       one single-point revert per part of the fix; each must turn its checks red
# Stages into %TEMP%\pnb_tagclient_*; writes nothing beside this file or to the webroot.
# =============================================================================
import html, json, os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
sys.dont_write_bytecode = True
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import t8_build, main_build, rd_build

LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
if not os.path.isfile(EDGE): EDGE = r'C:\Program Files\Microsoft\Edge\Application\msedge.exe'
FILES = ['main.js', 'penumbra_versions.js', 'pinned_reports.js', 'penumbra_repository.js', 'penumbra_dashboard.js']
LIBS = ['landing.js', 'jquery-3.7.1.min.js']

args = sys.argv[1:]
def opt(name, default):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
stage_dir = opt('--stage', None)
CONTROL = '--control' in args
MUTANTS = '--mutants' in args

# what the files before the fix must be red on (--control): a check name starts with one of these
CONTROL_RED = ['B1 ', 'B2 ', 'T3 a', 'T3 c', 'T4 b', 'T4 c', 'T4 d', 'T1 f', 'undo a', 'undo b', 'dash e ', 'T1 b', 'T1 c ', 'T1 e', 'T7 a ', 'T7 f ', 'T7 h ', 'T13 a ', 'T13 d', 'T19', 'T16 b', 'T8 4c', 'T8 4d', 'T8 6 ', 'repo a ', 'repo c2', 'dash a ', 'dash c']
# name: (file, from, to, [checks that must go red], [prefixes every red must start with])
M = {
    't8-nostamp': ('pinned_reports.js', "        _stampKnownTags(rows);   // (tagfix T8) before the asked-once test: a rebuilt pin is known, not asked for\n", "", ['T8 4c', 'T8 4d', 'T8 6 '], ['T8']),
    't8-nokeep': ('pinned_reports.js', "                if (Object.prototype.hasOwnProperty.call(d.data, gk)) _tagsGot[gk] = (Array.isArray(d.data[gk]) ? d.data[gk] : []).join(' ');\n", "", ['T8 2c', 'T8 4c'], ['T8']),
    't8-norecent': ('pinned_reports.js', "        _stampKnownTags(recRows);\n", "", ['T8 6c'], ['T8']),
    't1-lowercase': ('main.js', "                if (currentId && shortId === currentId) {", "                if (currentId && shortId.toLowerCase() === currentId.toLowerCase()) {", ['T1 b '], ['T1']),
    't1-notwin': ('main.js', "            } else if (data.case_twin) {", "            } else if (false) {", ['T1 c ', 'T1 c2'], ['T1']),
    't1-makers': ('main.js', "        while ((data.exists || data.case_twin) && attempts < 10) {\r\n            newId = _copyIdCandidate();   // (autoid)", "        while (data.exists && attempts < 10) {\r\n            newId = _copyIdCandidate();   // (autoid)", ['T1 e'], ['T1']),   # (2026-11-29) re-anchored: autoid a087cff seeds Generate from the grant pattern
    't1-mint': ('main.js', "            if (!d.exists && !d.case_twin) return derived[i];", "            if (!d.exists) return derived[i];", ['T1 e2'], ['T1']),
    't1-catch': ('main.js', "            if (/only in letter case is taken/.test(String(errorMsg))) { try { fieldErr('#serverSaveIdInput'); focusFirstBad(); } catch (eCt) { } }\r\n", "", ['T1 f'], ['T1']),
    't1-dashtwin': ('penumbra_dashboard.js', "            if (x && x.status === 409 && x.responseJSON && x.responseJSON.case_twin) {", "            if (false) {", ['dash e ', 'dash e2'], ['dash']),
    't3-ask': ('penumbra_versions.js', "                                (Array.isArray(resp.tags_then_recorded) && resp.tags_then_recorded.join('|') !== (resp.tags_then || []).join('|')\n                                    ? ", "                                (false\n                                    ? ", ['T3 a'], ['T3']),
    't3-tell': ('penumbra_versions.js', "                                    (Array.isArray(resp.tags_then_recorded) && resp.tags_then_recorded.join('|') !== (resp.tags_then || []).join('|')   // (2026-11-28, tagfix T3 / T4) as _rtAsk", "                                    (false", ['T3 c'], ['T3']),
    't4-fumsg': ('penumbra_versions.js', ".replace(/\\s+/g, '') !== '') _fuSay(fu.message || 'The access list or the tags were not all put back.');", ".replace(/\\s+/g, '') === null) _fuSay(fu.message || 'The access list or the tags were not all put back.');", ['T4 c', 'T4 d'], ['T4']),
    't4-undo': ('penumbra_repository.js', "                    var _undoMsg = String((response && response.message) || 'Report restored successfully.');", "                    var _undoMsg = 'Report restored successfully.';", ['undo a', 'undo b'], ['undo']),
    't7-nostrip': ('main.js', "                if (!data.exists && !data.case_twin) _pnbTagsForCreate(shortId);", "                if (false) _pnbTagsForCreate(shortId);", ['T7 a ', 'T7 e ', 'T7 f '], ['T7', 'B1', 'B2']),
    't7-twinstrips': ('main.js', "                if (!data.exists && !data.case_twin) _pnbTagsForCreate(shortId);", "                if (!data.exists) _pnbTagsForCreate(shortId);", ['T7 d'], ['T7', 'T1 c3']),
    't7-noback': ('main.js', "                else _pnbTagsCreateBack();\r\n", "                else { }\r\n", ['T7 b ', 'T7 f3'], ['T7']),
    't7-reseatdrops': ('main.js', "        _pnbTagsCreateBack();   // (2026-11-28, tagfix T7) the locked pills a create took off are not \"removed here\": back first\r\n", "", ['T7 e2'], ['T7']),
    't7-gone': ('main.js', "            try { _goneCut = _pnbTagsForCreate(shortId) || []; } catch (eGc) { _goneCut = []; }\r\n", "", ['T7 h ', 'T7 h2'], ['T7']),
    't7-admin': ('main.js', "        if (penumbra_vars.isGlobalAdmin) return [];\r\n        var st = _pnbTagsCreate ||", "        var st = _pnbTagsCreate ||", [], ['T7', 'T1', 'T13']),   # an admin holds every tag: nothing is locked, so nothing may move (all green = the guard is belt and braces)
    't7-seedalways': ('main.js', "        if (!st.seeded && !_copyIdAllowed(String(shortId || ''))) {", "        if (!st.seeded) {", ['T7 g'], ['T7', 'B1']),
    't7-seedagain': ('main.js', "            st.seeded = true;\r\n", "", ['T7 f2'], ['T7']),
    't7-keepseed': ('main.js', "        if (st.seed) now = now.filter(function (t) { return t !== st.seed; });", "        if (false) now = now.filter(function (t) { return t !== st.seed; });", ['T7 f3'], ['T7']),
    't13-main': ('main.js', "        var tKnown = _tagVocab().indexOf(t) !== -1;\r\n", "        var tKnown = _tagVocab().indexOf(t) !== -1;\r\n        if (!tKnown) { _tagHint('No tag called ' + t + ' exists yet. New tags start in the Tags tool.'); return; }\r\n", ['T13 a ', 'T13 a2', 'T13 d'], ['T13']),
    't13-nonote': ('main.js', "        if (tKnown) _tagHint('');\r\n        else _tagHint(", "        if (true) _tagHint('');\r\n        else _tagHint(", ['T13 a2', 'T13 d'], ['T13']),
    't13-repo': ('penumbra_repository.js', "            var known = _repoTagVocab().indexOf(t) !== -1;\n", "            var known = _repoTagVocab().indexOf(t) !== -1;\n            if (!known) { $hint.text('No tag called ' + t + ' exists yet. New tags start in the Tags tool.'); return false; }\n", ['repo a ', 'repo f'], ['repo']),
    't13-repo400': ('penumbra_repository.js', "                if (j && Array.isArray(j.tags) && xhr.status !== 400 && _srDetailReport === report) {", "                if (j && Array.isArray(j.tags) && _srDetailReport === report) {", ['repo c2'], ['repo']),
    't13-dash': ('penumbra_dashboard.js', "                addPill(t);\r\n                say((vocab.indexOf(t) !== -1 || !has(t)) ? ''", "                if (vocab.indexOf(t) === -1) { say(t + ' is not an existing tag.'); continue; }\r\n                addPill(t);\r\n                say((vocab.indexOf(t) !== -1 || !has(t)) ? ''", ['dash a ', 'dash a2', 'dash c'], ['dash']),
    't13-dashsave': ('penumbra_dashboard.js', "            var _svTagWay = /^No tag called /.test(_svWhy) ?", "            var _svTagWay = false ?", ['dash d'], ['dash']),
    't16-uncheckedwins': ('main.js', "            } else if (!_scOnHold && sub.checked === false && sub.reason) {", "            } else if (sub.checked === false && sub.reason) {", ['T16 b'], ['T16']),
    't16-namesonly': ('main.js', "            var _scOnHold = _scHoldWhy !== '' || _scHeld.length > 0;", "            var _scOnHold = _scHeld.length > 0;", ['T16 b'], ['T16']),
    't16-nowarn': ('main.js', "            if (_scOnHold) {\r\n                warn = true;\r\n", "            if (_scOnHold) {\r\n", ['T16 a', 'T16 b'], ['T16']),
    't19-savedialog': ('penumbra_versions.js', "        if (src === 'save' || src === 'save as') return did + ' in the Save dialog", "        if (false) return did + ' in the Save dialog", ['T19 b'], ['T19']),
    't19-unwired': ('penumbra_versions.js', "? escapeHtml(_auditTagRowNote(row.ACTION, _meMsg)) : _meHint[row.ACTION];", "? _meHint[row.ACTION] : _meHint[row.ACTION];", ['T19 h'], ['T19']),
    'b1-keepseed': ('main.js', "        if (st.seed && _copyIdAllowed(String(shortId || ''))) {", "        if (false) {", ['B1 b'], ['B1']),
    'b2-first': ('main.js', "        var vocab = _tagVocab(), pick = vocab.length ? '' : held[0];", "        var vocab = [], pick = held[0];", ['B2 a'], ['B2']),
}

def src_of(name):
    if stage_dir:
        for p in (os.path.join(stage_dir, 'js', name), os.path.join(stage_dir, name)):
            if os.path.isfile(p): return p
    return os.path.join(LIVE, 'js', name)

def run_pages(work, tag):
    js = os.path.join(work, 'js')
    pages = [('t8', os.path.join(work, 't8_%s.html' % tag), ''), ('main', os.path.join(work, 'main_%s.html' % tag), '?id=awdspon'), ('rd', os.path.join(work, 'rd_%s.html' % tag), '')]
    t8_build.make(js, js, pages[0][1]); main_build.make(os.path.join(js, 'main.js'), js, pages[1][1]); rd_build.make(js, js, pages[2][1])
    out = []
    for key, page, q in pages:
        url = 'file:///' + page.replace('\\', '/') + q
        m = None
        for attempt in (1, 2, 3):   # headless Edge now and then hangs or dumps before the page is done: asked again, a fresh profile each time
            try:
                r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files', '--user-data-dir=' + os.path.join(work, 'ud_%s_%s_%d' % (key, tag, attempt)),
                                    '--virtual-time-budget=90000', '--dump-dom', url], capture_output=True, timeout=120)
            except subprocess.TimeoutExpired:
                pnbserve.end(os.path.join(work, 'ud_%s_%s_%d' % (key, tag, attempt))); continue
            m = re.search(r'data-result="([^"]*)"', r.stdout.decode('utf-8', 'replace'))
            if m: break
        if not m: out.append('FAIL ' + key + ' page gave no result'); continue
        res = json.loads(html.unescape(m.group(1)))
        for c in res.get('checks', []): out.append(c if key != 't8' else c[:5] + 'T8 ' + c[5:])
        for e in res.get('errs', []): out.append('FAIL ' + key + ' page error: ' + e)
    return out

work = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_tagclient_'))
code = 1
try:
    os.makedirs(os.path.join(work, 'js'))
    for f in FILES + LIBS: shutil.copyfile(src_of(f), os.path.join(work, 'js', f))
    print('candidate:', stage_dir or 'LIVE')
    if MUTANTS:
        bad = 0
        for name, (f, frm, to, want, pref) in M.items():
            p = os.path.join(work, 'js', f); orig = open(p, 'rb').read()
            fb, tb = frm.encode('utf-8'), to.encode('utf-8')
            if orig.count(fb) != 1:
                print('  FAIL  mutant %-18s anchor occurs %d times' % (name, orig.count(fb))); bad += 1; continue
            open(p, 'wb').write(orig.replace(fb, tb))
            try: res = run_pages(work, name.replace('-', '_'))
            finally: open(p, 'wb').write(orig)
            reds = [c[5:] for c in res if c.startswith('FAIL ')]
            missing = [w for w in want if not any(r.startswith(w) for r in reds)]
            stray = [r for r in reds if not any(r.startswith(x) for x in pref)]
            ok = not missing and not stray and (bool(reds) == bool(want))
            if not ok: bad += 1
            print('  %s  mutant %-18s reds=%d%s%s' % ('PASS' if ok else 'FAIL', name, len(reds), (' MISSING ' + repr(missing)) if missing else '', (' STRAY ' + repr([s[:60] for s in stray])) if stray else ''))
        print('MUTANTS %d   failed: %d' % (len(M), bad)); print('RESULT: ' + ('GREEN' if not bad else 'RED')); code = 0 if not bad else 1
    else:
        res = run_pages(work, 'cand')
        fails = [c for c in res if c.startswith('FAIL ')]
        for c in res: print('  ' + c[:4] + '  ' + c[5:][:400])
        if CONTROL:
            reds = [c[5:] for c in fails]
            missing = [w for w in CONTROL_RED if not any(r.startswith(w) for r in reds)]
            print('CONTROL: %d red; expected reds missing: %s' % (len(reds), missing or 'none'))
            print('RESULT: ' + ('GREEN (the control is red where it must be)' if not missing else 'RED')); code = 0 if not missing else 1
        else:
            print('TOTAL pass=%d fail=%d' % (len(res) - len(fails), len(fails))); print('RESULT: ' + ('GREEN' if not fails and res else 'RED')); code = 0 if not fails and res else 1
finally:
    pnbserve.end(work)
sys.exit(code)
