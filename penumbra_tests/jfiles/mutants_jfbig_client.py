# jfbig client mutants (2026-12-21): single-point breakages of a file over 25 MB on the page - main.js's journalSend (which
# file goes in pieces, upload_start and its answer, each piece with its index and checksum, each sent again up to 3 times
# for the failures worth it and not for a refusal, an expired sign-in, Cancel, what was sent dropped and when it is said
# page-wide, the note's own request naming the upload), the upload bar's hooks, the chip's download in parts
# (_journalFetchParts: Range, If-Range, each part checked and asked for again, the parts put together with the file's name
# and checksum), and the caps and senders of every form; each must turn its suite red (client_big.py, or client_doc.py for
# the Files tab's version form and sendWithFile).
#   py -3 mutants_jfbig_client.py [--app <app dir>] [--lanes N] [--anchors] [name ...]   (no --app: live; 2 lanes - more lanes
#   of headless Edge read as false kills). A control run of each suite (no mutant) goes first: it must be GREEN.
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
COPY = (PJ, MJ, 'js/jquery-3.7.1.min.js', 'js/moment.min.js', 'manage_journal.php')
SUITE = {'big': ['client_big.py', '--page', 'big'], 'doc': ['client_doc.py']}   # (2026-12-23, fsweep) the second page's breaks: mutants_fsweep_sendfile.py
M = [
    # journalSend: which file goes in pieces
    ('send-big-whole', MJ, "big = +file.size > JOURNAL_ATTACH_MAX_BYTES;", "big = false;", 'big'),
    ('send-small-pieces', MJ, "big = +file.size > JOURNAL_ATTACH_MAX_BYTES;", "big = +file.size > 0;", 'big'),
    ('send-no-formdata-pieces', MJ, " || typeof FormData === 'undefined' || !(fd instanceof FormData)) {", " || typeof FormData === 'undefined') {", 'big'),
    ('send-small-no-bar', MJ, "                if (up) opts.xhr = up.xhr;\n                cur = $.ajax(opts);", "                cur = $.ajax(opts);", 'big'),
    ('send-small-unbound', MJ, "            if (up && up.bind) up.bind(p);\n", "", 'big'),
    ('cap-off', MJ, "if (+file.size > JOURNAL_ATTACH_BIG_MAX_BYTES) return 'is too large", "if (false) return 'is too large", 'big'),
    ('no-subtle-sent', MJ, "if (big && (!window.crypto || !window.crypto.subtle || typeof fd.get !== 'function'", "if (big && (typeof fd.get !== 'function'", 'big'),
    # what was sent, dropped
    ('drop-none', MJ, "                var t = tok; tok = '';\n                $.ajax({ url: base, method: 'POST', dataType: 'json', contentType: 'application/json', global: !!global, data: JSON.stringify({ action: 'upload_cancel', token: t }) });", "                var t = tok; tok = '';", 'big'),
    ('drop-global-always', MJ, "global: !!global, data: JSON.stringify({ action: 'upload_cancel'", "global: true, data: JSON.stringify({ action: 'upload_cancel'", 'big'),
    ('drop-global-never', MJ, "drop(!!x && (+x.status === 0 || st === 'parsererror'));", "drop(false);", 'big'),
    ('expired-ignored', MJ, "if (h !== 'expired') return false;", "return false;", 'big'),
    ('abort-no-drop', MJ, "if (c && c.abort && (tok || !big)) { try { c.abort(); } catch (e) { } }\n                drop(false);", "if (c && c.abort && (tok || !big)) { try { c.abort(); } catch (e) { } }", 'big'),
    ('abort-request-left', MJ, "                if (c && c.abort && (tok || !big)) { try { c.abort(); } catch (e) { } }\n", "", 'big'),
    # upload_start
    ('start-stopped-no-drop', MJ, "if (stopped || D.state() !== 'pending') { drop(false); return; }", "if (stopped || D.state() !== 'pending') { return; }", 'big'),
    ('start-piece-size-ignored', MJ, "if (+r.piece_bytes > 0) PIECE = +r.piece_bytes;", "", 'big'),
    # (2026-12-23, fsweep) whose file it is
    ('start-note-unsaid', MJ, "note: fd.get('action') === 'add' ?", "note: false ?", 'big'),
    ('start-version-as-a-note', MJ, "note: fd.get('action') === 'add' ?", "note: true ?", 'big'),
    ('start-private-as-open', MJ, "? 'private' : 'open') : undefined }) });", "? 'open' : 'open') : undefined }) });", 'big'),
    ('start-private-reply-as-open', MJ, "String(fd.get('private') || fd.get('expect_private'))", "String(fd.get('private'))", 'big'),
    ('start-pieces-unchecked', MJ, "if (+r.pieces > 0 && +r.pieces !== n) { fail(", "if (false) { fail(", 'big'),
    ('start-retry-none', MJ, "if ((s === 0 || s === 502 || s === 504 || st === 'timeout') && tries < 3) {", "if (false) {", 'big'),
    ('start-retry-refusals', MJ, "if ((s === 0 || s === 502 || s === 504 || st === 'timeout') && tries < 3) {", "if (tries < 3) {", 'big'),
    ('start-expired-ignored', MJ, "                    if (expired(x)) return;\n                    var s = x ? +x.status || 0 : 0;\n                    if ((s === 0 || s === 502", "                    var s = x ? +x.status || 0 : 0;\n                    if ((s === 0 || s === 502", 'big'),
    ('start-cancel-ignored', MJ, "setTimeout(function () { if (!stopped) start(tries + 1); }, wait(tries));", "setTimeout(function () { start(tries + 1); }, wait(tries));", 'big'),
    ('start-token-unchecked', MJ, "if (r && /^[0-9a-f]{32}$/.test(String(r.token || ''))) tok = String(r.token);", "if (r && r.token) tok = String(r.token);", 'big'),
    ('start-bar-late', MJ, "if (up && up.begin) up.begin();   // a large file's bar at once", "", 'big'),
    # upload_piece
    ('piece-sha-other', MJ, "f.append('sha256', sha);", "f.append('sha256', sha.split('').reverse().join(''));", 'big'),
    ('piece-index-off', MJ, "f.append('index', String(i));", "f.append('index', String(i + 1));", 'big'),
    ('piece-global', MJ, "contentType: false, processData: false, global: false, timeout: 150000 };", "contentType: false, processData: false, global: true, timeout: 150000 };", 'big'),
    ('piece-no-bar', MJ, "if (up && up.piece) o.xhr = up.piece(at, len);", "", 'big'),
    ('piece-refusal-taken', MJ, "if (!r || r.status !== 'success') { fail((r && r.message) || 'A piece of the file was not taken", "if (false) { fail((r && r.message) || 'A piece of the file was not taken", 'big'),
    ('piece-len-whole', MJ, "var at = i * PIECE, len = Math.min(PIECE, file.size - at);", "var at = i * PIECE, len = PIECE;", 'big'),
    ('piece-expired-ignored', MJ, "                    if (expired(x)) return;\n                    var s = x ? +x.status || 0 : 0;\n                    var again =", "                    var s = x ? +x.status || 0 : 0;\n                    var again =", 'big'),
    ('retry-note-kept', MJ, "if (tries && up && up.say) up.say('');", "", 'big'),
    ('retry-none', MJ, "if (again && tries < 3) {", "if (false) {", 'big'),
    ('retry-4', MJ, "if (again && tries < 3) {", "if (again && tries < 4) {", 'big'),
    ('retry-no-422', MJ, "var again = s === 0 || s === 408 || s === 422 || s === 500", "var again = s === 0 || s === 408 || s === 500", 'big'),
    ('retry-no-503', MJ, "s === 502 || s === 503 || s === 504 || st === 'timeout' || st === 'parsererror';", "s === 502 || s === 504 || st === 'timeout' || st === 'parsererror';", 'big'),
    # (no mutant drops st === 'timeout': a jQuery timeout's status is 0, which is sent again all the same)
    ('retry-refusals', MJ, "var again = s === 0 || s === 408 || s === 422 || s === 500 || s === 502 || s === 503 || s === 504 || st === 'timeout' || st === 'parsererror';", "var again = true;", 'big'),
    ('retry-no-wait', MJ, "var wait = function (tries) { return 1000 * Math.pow(2, tries); };", "var wait = function (tries) { return 0; };", 'big'),
    # the note's own request
    ('last-not-sent', MJ, "if (up && up.sent) up.sent();", "", 'big'),
    ('last-file-kept', MJ, "fd['delete']('attachment');\n", "", 'big'),
    ('last-no-token', MJ, "fd.append('attach_upload', tok);", "", 'big'),
    ('final-refused-kept', MJ, "if (!resp || resp.status !== 'success') { tok = t; drop(false); } else tok = '';", "tok = '';", 'big'),
    ('final-fail-kept', MJ, "                    tok = t; drop(false);\n                    D.reject.apply(D, arguments);", "                    D.reject.apply(D, arguments);", 'big'),
    # the upload bar's hooks
    ('bar-piece-whole-frac', MJ, "frac = Math.min(1, (at + len * Math.min(1, e.loaded / e.total)) / size);", "frac = Math.min(1, e.loaded / e.total);", 'big'),
    ('bar-say-unpainted', MJ, "say: function (t) { note = t ? String(t) : ''; clearTimeout(timer); timer = null; paint(); },", "say: function (t) { note = t ? String(t) : ''; },", 'big'),
    ('bar-sent-unfinished', MJ, "sent: function () { sentAll = true; frac = 1;", "sent: function () { frac = 1;", 'big'),
    ('bar-note-unsaid', MJ, " + ' (' + pct + '%)' + (note ? ' \u00b7 ' + note : ''));", " + ' (' + pct + '%)');", 'big'),
    # a download in parts
    ('parts-whole-size', MJ, "var PART = 8 * 1048576, parts = []", "var PART = 64 * 1048576, parts = []", 'big'),
    ('parts-range-past', MJ, "'Range': 'bytes=' + from + '-' + (Math.max(from + 1, Math.min(total, from + PART)) - 1) };", "'Range': 'bytes=' + from + '-' + (Math.max(from + 1, Math.min(total, from + PART))) };", 'big'),
    ('parts-no-if-range', MJ, "if (etag) h['If-Range'] = etag;", "", 'big'),
    ('parts-expired-ignored', MJ, "                    if (r.type === 'opaqueredirect' || (r.headers.get('X-Penumbra-Auth') || '') === 'expired') {\n                        if (typeof handleSessionExpiredError === 'function') handleSessionExpiredError();\n                        throw stop(", "                    if (false) {\n                        if (typeof handleSessionExpiredError === 'function') handleSessionExpiredError();\n                        throw stop(", 'big'),
    ('parts-busy-final', MJ, "if (!busy) e.final = true;", "e.final = true;", 'big'),
    ('parts-refusal-retried', MJ, "if (!busy) e.final = true;", "", 'big'),
    ('parts-replaced-taken', MJ, "if (from > 0) throw stop('The file was replaced while it was coming in.", "if (false) throw stop('The file was replaced while it was coming in.", 'big'),
    ('parts-range-unchecked', MJ, "if (!cr || +cr[1] !== from || +cr[2] < from) throw stop(", "if (!cr) throw stop(", 'big'),
    ('parts-total-unchecked', MJ, "else if (+cr[3] !== total) throw stop(", "else if (false) throw stop(", 'big'),
    ('parts-cut-taken', MJ, "if (b.size !== want) throw new Error('cut short');", "", 'big'),
    ('parts-no-retry', MJ, "if (tries >= 3) throw stop(", "if (true) throw stop(", 'big'),
    ('parts-retry-4', MJ, "if (tries >= 3) throw stop(", "if (tries >= 4) throw stop(", 'big'),
    ('parts-no-wait', MJ, "return new Promise(function (res) { setTimeout(res, 1000 * Math.pow(2, tries)); })", "return new Promise(function (res) { setTimeout(res, 0); })", 'big'),
    ('parts-uncounted', MJ, "if (prog) { try { prog(got, total); } catch (x) { } }", "", 'big'),
    ('parts-sha-lost', MJ, "hd.set('X-Penumbra-Sha256', head.headers.get('X-Penumbra-Sha256') || '');", "", 'big'),
    ('parts-name-lost', MJ, "hd.set('Content-Disposition', head.headers.get('Content-Disposition') || '');", "", 'big'),
    ('parts-total-from-chip', MJ, "if (from === 0) { head = r; etag = r.headers.get('ETag') || ''; total = +cr[3]; }", "if (from === 0) { head = r; etag = r.headers.get('ETag') || ''; }", 'big'),
    ('parts-whole-dropped', MJ, "                    if (res.whole) return res.whole;\n", "", 'big'),
    # the chip
    ('chip-never-parts', MJ, "var inParts = bigSize > JOURNAL_PARTS_OVER &&", "var inParts = false &&", 'big'),
    ('chip-small-parts', MJ, "var inParts = bigSize > JOURNAL_PARTS_OVER &&", "var inParts = bigSize > 0 &&", 'big'),
    ('chip-size-kept', MJ, "if (inParts && szEl) szEl.textContent = szWas;", "", 'big'),
    ('chip-count-unsaid', MJ, "function (got, all) { if (szEl) szEl.textContent = _journalFmtSize(got) + ' of ' + _journalFmtSize(all); }", "function (got, all) { }", 'big'),
    # every form's cap, and how it sends
    # (2026-12-23, fsweep) the picker, the drop, journalSend, a note's card and the Shared note all ask journalAttachRefusal: one cap for the five
    ('cap-refusal-25', MJ, "if (+file.size > JOURNAL_ATTACH_BIG_MAX_BYTES) return", "if (+file.size > JOURNAL_ATTACH_MAX_BYTES) return", 'big'),
    ('cap-pj-composer-25', PJ, "var maxB = +P.journalAttachMaxBytes || 25 * 1048576;", "var maxB = 25 * 1048576;", 'big'),
    ('cap-pj-version-25', PJ, "var max = +P.journalAttachMaxBytes || 25 * 1048576;", "var max = 25 * 1048576;", 'big'),   # (2026-12-23, fsweep) the page's words come from main.js: the source check has this one
    ('cap-penumbra-25', MJ, "window.Penumbra.journalAttachMaxBytes = JOURNAL_ATTACH_BIG_MAX_BYTES;", "window.Penumbra.journalAttachMaxBytes = JOURNAL_ATTACH_MAX_BYTES;", 'big'),
    ('pj-send-bypass', PJ, "        if (P.journalSend) return P.journalSend(opts, file, up);\n", "", 'doc'),
    ('pj-old-main-no-bar', PJ, "        if (P.journalSend) return P.journalSend(opts, file, up);\n        if (up) opts.xhr = up.xhr;\n", "        if (P.journalSend) return P.journalSend(opts, file, up);\n", 'doc'),
    ('pj-composer-whole', PJ, "        sendWithFile(opts, file, up).done(function (resp) { landed(resp); })", "        $.ajax(opts).done(function (resp) { landed(resp); })", 'big'),
    ('pj-version-whole', PJ, "        sendWithFile(opts, file, up).done(function (resp) {   // (2026-12-21, jfbig)", "        $.ajax(opts).done(function (resp) {   // (2026-12-21, jfbig)", 'doc'),
    ('mj-rownote-whole', MJ, "var _pgReq = window.Penumbra.journalSend(opts, file, _pgUp).", "var _pgReq = $.ajax(opts).", 'big'),
    ('mj-shared-whole', MJ, "return window.Penumbra.journalSend(o, f, up);", "return $.ajax(o);", 'big'),
]
only = args
def judge(d, suite):
    r = subprocess.run([sys.executable, '-I', os.path.join(HERE, SUITE[suite][0])] + SUITE[suite][1:] + ['--app', d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900)
    t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', r.stdout)
    return t, [l.split()[1] for l in r.stdout.splitlines() if l.startswith('FAIL')], r.stdout
def copy_app():
    d = tempfile.mkdtemp(prefix='pnbbgm_')
    os.makedirs(os.path.join(d, 'js'))
    for f in COPY: shutil.copyfile(os.path.join(APP, f), os.path.join(d, f))
    return d
def run(m):
    name, rel, old, new, suite = m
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
        t, fails, out = judge(d, suite)
        if not t: t, fails, out = judge(d, suite)   # once more: two headless Edges at once now and then give no page
        if not t: return name, 'NO TOTAL', out[-300:]
        return name, ('KILLED' if int(t.group(2)) > 0 else 'SURVIVED'), suite + ': ' + ' '.join(fails[:6])
    finally:
        shutil.rmtree(d, ignore_errors=True)
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    if '--anchors' in args:   # only check each mutant's text is there, once
        bad = 0
        for name, rel, old, new, suite in M:
            c = open(os.path.join(APP, rel), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n').count(old)
            if c != 1: bad += 1; print('%-28s ANCHOR %d' % (name, c), flush=True)
        print('anchors: %d of %d bad' % (bad, len(M)))
        sys.exit(1 if bad else 0)
    todo = [m for m in M if not args or m[0] in args]
    for s in sorted(set(m[4] for m in todo)):
        d = copy_app()
        try: t, fails, out = judge(d, s)
        finally: shutil.rmtree(d, ignore_errors=True)
        if not t or int(t.group(2)) != 0:
            print('CONTROL ' + s + ' is not GREEN: ' + (' '.join(fails[:8]) if t else out[-300:]) + ' - nothing judged', flush=True)
            sys.exit(2)
        print('control %s GREEN (%s checks)' % (s, t.group(1)), flush=True)
    with cf.ThreadPoolExecutor(LANES) as ex:
        res = list(ex.map(run, todo))
    k = 0
    for name, v, why in res:
        k += v == 'KILLED'
        print('%-28s %-9s %s' % (name, v, why))
    print('killed %d of %d' % (k, len(todo)))
    sys.exit(0 if k == len(todo) else 1)
