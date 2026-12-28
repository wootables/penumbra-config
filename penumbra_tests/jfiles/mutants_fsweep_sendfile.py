# fsweep mutants (2026-12-23): single-point breakages of main.js's file sending, chips and drops (journalSend, the chip and its
# preview, the picker, the drop, the sign-in dialog, leaving the page) and of the helpers other files call: each undoes one fix
# and must turn client_big.py's second page red (client_send_tests.js), its first page ('big'), or two scenarios of the paste
# suite beside it, on the whole main.js ('paste': notepaste/run.py --scn signin,panel).
#   py -3 mutants_fsweep_sendfile.py [--app <app dir>] [--lanes N] [--anchors] [name ...]   (no --app: live; 2 lanes)
# A control run of each part (no mutant) goes first: it must be GREEN.
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
APP = os.path.abspath(APP)
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
MJ, CSS = 'js/main.js', 'css/main.css'
COPY = (MJ, CSS, 'js/penumbra_journal.js', 'js/penumbra_cellsel.js', 'js/jquery-3.7.1.min.js', 'js/moment.min.js', 'js/penumbra_daybox.js', 'css/penumbra_journal.css', 'manage_journal.php', 'index.php')
M = [
    # a file the browser cannot read any more
    ('gone-not-looked-at', MJ, "if (typeof file.slice !== 'function') begin();", "if (true) begin();", 'sending'),
    ('gone-piece-words', MJ, "                }, function () {\n                    fail(GONE, null, '', 'file');\n                });", "                }, function () {\n                    fail('The file could not be read on this computer.', null, '', 'file');\n                });", 'sending'),
    ('gone-code', MJ, "code: code || 'upload', message", "code: 'upload', message", 'sending'),
    ('gone-no-bar', MJ, "                begin: later,", "                begin: function () { },", 'sending'),
    ('gone-sent-after-cancel', MJ, "            var begin = function () {\n                if (stopped || D.state() !== 'pending') return;", "            var begin = function () {", 'sending'),
    ('small-fail-remade', MJ, ".fail(function () { cur = null; D.rejectWith(this, arguments); });", ".fail(function () { cur = null; fail('The note was not saved.'); });", 'sending'),
    # the sign-in ran out before a large file was begun
    ('signin-unheard', MJ, "if (!tok && !global) return;", "if (!tok) return;", 'sending'),
    ('cancel-asks-all-the-same', MJ, "if (!tok && !global) return;", "", 'sending'),
    # Cancel
    ('cancel-start-stopped', MJ, "if (c && c.abort && (tok || !big)) {", "if (c && c.abort) {", 'sending'),
    ('cancel-small-left', MJ, "if (c && c.abort && (tok || !big)) {", "if (c && c.abort && tok) {", 'sending'),
    # what a failed piece says
    ('words-always-lost', MJ, "|| st === 'parsererror' || !said;", "|| st === 'parsererror' || true;", 'sending'),
    ('words-page-of-a-gateway', MJ, "|| st === 'parsererror' || !said;", "|| st === 'parsererror';", 'sending'),
    ('words-502', MJ, "lost = s === 0 || s === 408 || s === 502 || s === 504", "lost = s === 0 || s === 408 || s === 504", 'sending'),
    ('words-bar', MJ, "(lost ? 'the connection was lost' : 'the server could not take a piece')", "'the connection was lost'", 'sending'),
    ('words-nothing-saved', MJ, "if (said && !/nothing was saved/i.test(said)) said += ' Nothing was saved: send it again.';", "", 'sending'),
    # leaving the page
    ('leave-unasked', MJ, "            if (!_journalSends) return;", "            return;", 'sending'),
    ('leave-asked-for-good', MJ, "q.always(function () { _journalSends--; });", "", 'sending'),
    ('leave-files-only', MJ, "var one = count($.ajax(opts));", "var one = $.ajax(opts);", 'sending'),
    ('leave-files-uncounted', MJ, "var D = count($.Deferred()), cur", "var D = $.Deferred(), cur", 'sending'),
    ('stay-reads-as-left', MJ, "if (e.type === 'beforeunload') _jLeaveT = setTimeout(", "if (false) _jLeaveT = setTimeout(", 'sending'),
    ('left-reads-as-stay', MJ, "if (e.type === 'beforeunload') _jLeaveT = setTimeout(", "_jLeaveT = setTimeout(", 'sending'),
    ('back-reads-as-left', MJ, "_jPageLeaving = e.type !== 'pageshow';", "_jPageLeaving = true;", 'sending'),
    # (2026-12-25, jfkinds) the file box's list by the browser, what a drop takes, a pasted picture's name
    ('kinds-heic-asked-of-apple', MJ, "if (!/^Apple/.test(navigator.vendor || '')) JOURNAL_ATTACH_ACCEPT += ',' + JOURNAL_ATTACH_HEIC;", "JOURNAL_ATTACH_ACCEPT += ',' + JOURNAL_ATTACH_HEIC;", 'helpers'),
    ('kinds-heic-asked-of-none', MJ, "if (!/^Apple/.test(navigator.vendor || '')) JOURNAL_ATTACH_ACCEPT += ',' + JOURNAL_ATTACH_HEIC;", "", 'helpers'),
    ('kinds-heic-by-its-type', MJ, "var JOURNAL_ATTACH_HEIC = '.heic,.heif';", "var JOURNAL_ATTACH_HEIC = 'image/heic,.heic,.heif';", 'helpers'),
    ('kinds-no-emails', MJ, ".xml,.log,.tif,.tiff,.msg,.eml,image/png", ".xml,.log,.tif,.tiff,image/png", 'picking'),
    ('kinds-no-tiff', MJ, ".xml,.log,.tif,.tiff,.msg,.eml,image/png", ".xml,.log,.tif,.msg,.eml,image/png", 'picking'),
    ('paste-tiff-as-it-came', MJ, "if (/^image\\.(png|jpe?g|gif|webp|tiff?|hei[cf])$/i.test(f.name || '') || !f.name) {", "if (/^image\\.(png|jpe?g|gif|webp)$/i.test(f.name || '') || !f.name) {", 'picking'),
    ('paste-tiff-as-png', MJ, "(/^image\\/(png|jpe?g|gif|webp|tiff|hei[cf])$/i.exec(f.type || '')", "(/^image\\/(png|jpe?g|gif|webp)$/i.exec(f.type || '')", 'picking'),
    # what cannot be attached: one function, asked by the four
    ('refusal-not-sending', MJ, "            var no = journalAttachRefusal(file);\n", "            var no = '';\n", 'sending'),
    ('refusal-not-picking', MJ, "            var no = journalAttachRefusal(f);   // (attsweep #15)", "            var no = '';   // (attsweep #15)", 'picking'),
    ('refusal-not-dropping', MJ, "            var no = journalAttachRefusal(f);   // (2026-12-18, attsweep #18)", "            var no = '';   // (2026-12-18, attsweep #18)", 'picking'),
    ('refusal-raw-name', MJ, "refuse('&ldquo;' + escapeHtml(f.name) + '&rdquo; ' + escapeHtml(no));", "refuse('&ldquo;' + f.name + '&rdquo; ' + escapeHtml(no));", 'picking'),
    ('refusal-end-dot', MJ, "exec(String(file && file.name || '').replace(/[.\\s]+$/, ''))", "exec(String(file && file.name || ''))", 'helpers'),
    ('allowed-end-dot', MJ, "String(file && file.name || '').replace(/[.\\s]+$/, '').toLowerCase()", "String(file && file.name || '').toLowerCase()", 'helpers'),
    ('refusal-empty-taken', MJ, "if (+file.size === 0) return 'is empty.';", "", 'helpers'),
    ('refusal-office-other', MJ, "Object.prototype.hasOwnProperty.call(JOURNAL_ATTACH_OFFICE_OTHER, ext) ? JOURNAL_ATTACH_OFFICE_OTHER[ext] : null;", "null;", 'helpers'),
    # downloads
    ('parts-from-25', MJ, "var JOURNAL_PARTS_OVER = 8 * 1048576;", "var JOURNAL_PARTS_OVER = 25 * 1048576;", 'chips'),
    ('parts-again-unsaid', MJ, "from === 0 && tries ? href", "false ? href", 'chips'),
    ('parts-again-each', MJ, "from === 0 && tries ? href", "tries ? href", 'chips'),
    ('opening-at-once', MJ, "if (ms >= 300) a.classList.add('is-loading');", "a.classList.add('is-loading');", 'chips'),
    ('opening-stays', MJ, "c.a.classList.remove('is-loading', 'is-counted');", "c.a.classList.remove('is-counted');", 'chips'),
    ('opening-late', MJ, "if (!Object.keys(_jGets).length) { clearInterval(_jGetsT); _jGetsT = null; }", "setTimeout(function () { g.chips[0].a.classList.add('is-loading'); }, 0);", 'chips'),
    ('opening-unsaid', CSS, ".journal-attach-chip.is-loading::after { content: 'Opening\\2026';", ".journal-attach-chip.is-loading::after { content: none;", 'chips'),
    ('opening-cursor', CSS, ".journal-attach-chip.is-loading { cursor: progress; }", "", 'chips'),
    ('chip-over-column', CSS, "    box-sizing: border-box;   /* (2026-12-23, fsweep) a long name's chip", "    /* (2026-12-23, fsweep) a long name's chip", 'chips'),
    # the preview
    ('preview-large-picture', MJ, " && !(+size > 10 * 1048576);", ";", 'chips'),
    ('preview-click-lost', MJ, "if (c && c.isConnected) c.dispatchEvent(", "if (false) c.dispatchEvent(", 'preview'),
    ('preview-click-keys', MJ, "view: window, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey }", "view: window }", 'preview'),
    ('preview-click-gone-chip', MJ, "if (c && c.isConnected) c.dispatchEvent(", "if (c) c.dispatchEvent(", 'preview'),
    ('preview-of-gone-chip', MJ, "                if (!_attChipSeen($chip[0])) { if (_$attPop) _$attPop.css('display', 'none').empty(); return; }\n", "", 'preview'),
    ('preview-before-it-stays', MJ, "                if (!_attChipSeen($chip[0])) { if (_$attPop) _$attPop.css('display', 'none').empty(); return; }\n", "                if (!_attChipSeen($chip[0])) return;\n", 'preview'),
    ('preview-chip-goes', MJ, " && !_attChipSeen(_$attPop.data('chip'))) _$attPop", " && false) _$attPop", 'preview'),
    ('preview-goes-at-any-move', MJ, " && !_attChipSeen(_$attPop.data('chip'))) _$attPop", ") _$attPop", 'preview'),
    ('preview-of-hidden-chip', MJ, " && getComputedStyle(c).visibility !== 'hidden'; }", "; }", 'preview'),
    ('preview-late', MJ, "if (_attChipSeen($chip[0])) _positionAttPop($p, $chip); else $p.css('display', 'none').empty();", "_positionAttPop($p, $chip);", 'preview'),
    # a file dropped on the panel while its note box is out of sight
    ('panel-drop-to-import', MJ, "                    out.push({ el: box, input: journalPanelInput(true), panel: true });\n", "", 'picking'),
    ('panel-drop-to-import-page', MJ, "                    out.push({ el: box, input: journalPanelInput(true), panel: true });\n", "", 'paste'),
    ('panel-no-place-to-import', MJ, "if (!zs[i].input && !zs[i].panel) continue;", "if (!zs[i].input) continue;", 'picking'),
    ('panel-unlit', MJ, "if (el && !unlit) el.classList.add('journal-drop-target');", "if (el) el.classList.add('journal-drop-target');", 'picking'),
    ('panel-dragged-over-opens', MJ, "input: journalPanelInput(true), panel: true", "input: journalPanelInput(false), panel: true", 'picking'),
    ('panel-version-as-note', MJ, "if (input.classList.contains('journal-attach-input')) {", "if (true) {", 'picking'),
    ('panel-note-unchecked', MJ, "if (input.classList.contains('journal-attach-input')) {", "if (false) {", 'picking'),
    ('panel-second-file-unsaid', MJ, "if (files.length > 1 && !input.multiple) say('One file per version", "if (false) say('One file per version", 'picking'),
    # the sign-in dialog over the panel
    ('signin-closes-panel', MJ, ".not('#journalLightbox').fadeOut();", ".fadeOut();", 'signIn'),
    ('signin-closes-panel-page', MJ, ".not('#journalLightbox').fadeOut();", ".fadeOut();", 'paste'),
    ('signin-escape-to-panel', MJ, "if ($sso.length && $('.modal-prompt-overlay:visible').last()[0] === $sso[0]) {", "if (false) {", 'paste'),
    # the helpers
    ('no-answer-refusals', MJ, "journalFailText(xhr, '') !== '') return false;", "false) return false;", 'helpers'),
    ('no-answer-503', MJ, "return s === 0 || s === 408 || s === 502 || s === 503 || s === 504 || st === 'timeout';", "return s === 0 || s === 408 || s === 502 || s === 504 || st === 'timeout';", 'helpers'),
    ('found-known', MJ, "(before && Object.prototype.hasOwnProperty.call(before, String(n.ID)))", "(before && before[String(n.ID)])", 'helpers'),
    ('found-other-file', MJ, "+n.ATTACH_SIZE === +sent.file.size", "true", 'helpers'),
    ('found-other-thread', MJ, "if (String(n.PARENT_ID == null ? '' : n.PARENT_ID) !== String(sent.parent == null ? '' : sent.parent)) return;", "", 'helpers'),
    ('dates-year', 'js/penumbra_daybox.js', "return guessed(s, d) ? '' : d; }", "return d; }", 'helpers'),
    ('dates-half', MJ, "!(s || (x.validity && x.validity.badInput))", "!(x.validity && x.validity.badInput)", 'helpers'),
    ('dates-number-half', MJ, "!(s || (x.validity && x.validity.badInput))", "!s", 'helpers'),
    ('dates-order', MJ, "|| to >= from) return false;", "|| true) return false;", 'helpers'),
    ('types-pick-dropped', MJ, "if (off) list = list.concat([{ name: pick.name", "if (false) list = list.concat([{ name: pick.name", 'helpers'),
    ('types-not-redrawn', MJ, "if (JSON.stringify(_jDocTypes) !== was) journalDocRowsRedraw();", "", 'helpers'),
    ('types-months-old', MJ, "if (pick && !off) journalDocSync(", "if (false) journalDocSync(", 'helpers'),
    ('added-day-ignored', MJ, "journalAddMonths(day || added || journalDocToday(), mo)", "journalAddMonths(day || journalDocToday(), mo)", 'helpers'),
    ('delete-bar-own-files', MJ, "noteRootId(x) !== id || String(x.CREATED_BY || '').toLowerCase() === me) return;", "noteRootId(x) !== id) return;", 'helpers'),
    ('delete-bar-empty', MJ, "return (txt || !n.ATTACH_NAME)", "return (txt)", 'helpers'),
    ('delete-bar-editor', MJ, "if (!n || v.isGlobalAdmin || v.canEditReport || noteRootId(n)", "if (!n || v.isGlobalAdmin || noteRootId(n)", 'helpers'),
    ('pill-x-cut', CSS, ".journal-attach-pill > .journal-attach-pill-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; }", ".journal-attach-pill > .journal-attach-pill-name { flex: 0 0 auto; }", 'picking'),
]
def command(suite, d):
    if suite == 'paste': return [os.path.join(HERE, '..', 'notepaste', 'run.py'), '--app', d, '--scn', 'signin,panel']
    if suite == 'big': return [os.path.join(HERE, 'client_big.py'), '--app', d, '--page', 'big']
    return [os.path.join(HERE, 'client_big.py'), '--app', d, '--page', 'send', '--part', suite]
def judge(d, suite):
    r = subprocess.run([sys.executable] + command(suite, d), capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1200, env=dict(os.environ, PYTHONIOENCODING='utf-8'))
    t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', r.stdout)
    fails = [l.split()[1] for l in r.stdout.splitlines() if l.strip().startswith('FAIL')]
    if t and (int(t.group(2)) > 0) != bool(fails): t = None   # the browser gave out in the middle
    return t, fails, r.stdout + r.stderr[-300:]
def copy_app():
    d = tempfile.mkdtemp(prefix='pnbfsm_')
    for f in COPY:
        os.makedirs(os.path.dirname(os.path.join(d, f)), exist_ok=True); shutil.copyfile(os.path.join(APP, f), os.path.join(d, f))
    return d
def read(rel): return open(os.path.join(APP, rel), 'rb').read()
def broken(m):   # the file's bytes with the break in, or how often its text is there
    name, rel, old, new, suite = m
    b = read(rel)
    if b.count(b'\r\n') > b.count(b'\n') // 2: old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
    c = b.count(old.encode('utf-8'))
    return b.replace(old.encode('utf-8'), new.encode('utf-8')) if c == 1 else c
def run(m):
    name, rel, old, new, suite = m
    b = broken(m)
    if isinstance(b, int): return name, 'ANCHOR %d' % b, ''
    d = copy_app()
    try:
        open(os.path.join(d, rel), 'wb').write(b)
        for _ in range(3):   # a busy PC: a browser that gave no page is asked again
            t, fails, out = judge(d, suite)
            if t: break
        if not t: return name, 'NO TOTAL', out[-300:]
        return name, ('KILLED' if fails else 'SURVIVED'), suite + ': ' + ' '.join(fails[:6])
    finally:
        shutil.rmtree(d, ignore_errors=True)
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    if '--anchors' in args:   # only check each mutant's text is there, once
        bad = [(m[0], broken(m)) for m in M if isinstance(broken(m), int)]
        for n, c in bad: print('%-28s ANCHOR %d' % (n, c))
        print('anchors: %d of %d bad' % (len(bad), len(M)))
        sys.exit(1 if bad else 0)
    todo = [m for m in M if not args or m[0] in args]
    for s in sorted(set(m[4] for m in todo)):
        d = copy_app()
        try:
            for _ in range(3):
                t, fails, out = judge(d, s)
                if t: break
        finally: shutil.rmtree(d, ignore_errors=True)
        if not t or fails:
            print('CONTROL ' + s + ' is not GREEN: ' + (' '.join(fails[:8]) if t else out[-300:]) + ' - nothing judged', flush=True)
            sys.exit(2)
        print('control %s GREEN (%s checks)' % (s, t.group(1)), flush=True)
    k = 0
    with cf.ThreadPoolExecutor(LANES) as ex:
        for name, v, why in ex.map(run, todo):
            k += v == 'KILLED'
            print('%-28s %-9s %s' % (name, v, why), flush=True)
    print('killed %d of %d' % (k, len(todo)))
    sys.exit(0 if k == len(todo) else 1)
