# vhmod (2026-12-16): Version History opened in place on Metrics. The page's own inline script + the real module, jQuery, moment
# and main.css in headless Edge, with fake endpoints. Nothing reaches the server.
#   py -3 run.py [--app <app dir>] [--mutants] [--shot]      (no --app: live)
import os, re, sys, json, subprocess, tempfile, shutil, html
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = LIVE = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
SHOT = '--shot' in sys.argv
sys.stdout.reconfigure(errors='replace')   # a red line may hold a sign the console has no letter for
MOD, AN = 'js/penumbra_versions.js', 'analytics_all.php'
MUTANTS = {   # name: (file, text, replacement, a word of a check that must go red)
    'ctrl': (AN, '|| e.button !== 0 || e.ctrlKey || e.metaKey', '|| e.button !== 0 || e.metaKey', 'Ctrl+click'),
    'noretry': (AN, 'loading.catch(function () { loading = null; });', 'loading.catch(function () { });', 'the dialog is open, once'),   # (2026-12-28, faultfix4) named; until then any red check counted
    'nofallback': (AN, "if (!window.open(a.href, '_blank')) window.location.href = a.href;", '', 'a failed load'),
    'nocsrf': (MOD, "$.ajaxSetup({ headers: { 'X-Penumbra-Csrf': '1' } });", '', 'CSRF'),
    'latediff': (MOD, "            if ($b.data('vhTurn') !== tok) return;\n", '', 'slow version'),
    'latecmp': (MOD, "if (failed || $b.data('vhTurn') !== tok) return;", 'if (failed) return;', 'slow compare'),
    'typed': (MOD, "if ($r.find('.audit-note-input').length) return;", '', 'being typed'),
    'movedon': (MOD, "_auditVerPreselect = String(at);", "", 'moved on'),
    'silent': (MOD, "if (host.unseen && host.unseen() && typeof show_text", "if (false && typeof show_text", 'sign-in stopped'),
    'nameless': (MOD, "return remote ? 'Report \"' + sid + '\": ' : '';", "return '';", 'names its report'),
    'dropline': (MOD, "if (left) say(left, 8000);", '', 'moves into'),
    'nolist': (MOD, "&& !(host.unseen && host.unseen())) {\n            show_text('<p><strong>The linked", ") {\n            show_text('<p><strong>The linked", 'nobody sees'),
    'stuck': (MOD, "if (mine.root === _auditChangesRoot || !$c", "if (true || !$c", 'TWO a list left'),
    'deadbtn': (MOD, "if (!(_auditChangesRoot === '#vhChanges' && $('#vhChanges').is(':visible'))) _auditChangesCache = null;", "_auditChangesCache = null; _auditDiffCache = {};", 'TWO the log'),
    'wrongpane': (MOD, "        _auditClaim($btn);   // (closesweep) after", "        if (!$btn.closest(_auditChangesRoot).length) return;   // (closesweep) after", 'TWO Load older'),
    'wronganchor': (MOD, "_auditCmpAnchor = String($on.first().attr('data-audit-ver'));", ';', 'TWO Ctrl+click'),
    'lateother': (MOD, "if (String(sid || '') !== String(_auditChangesShortId || '')) return;", '', 'a late restore'),
    'noseq': (MOD, 'if (seq !== _auditListSeq || (shortId', 'if ((shortId', 'the same report twice'),
    'lostsay': (MOD, 'if (!shown) { sayOutside(html, ms); return; }', '', 'after the dialog closed'),
    'keepfilter': (MOD, "if (o.fresh) _auditVerFilter = { cat: '', user: '' };", '', 'a filter left on'),
    'oldline': (MOD, "if (!shown) return;   // nobody", "// nobody", 'no old sign-in line'),
    'nonet': (MOD, "if (hdr === 'expired' ||", "if (false && hdr === 'expired' ||", 'ran out during a restore'),
    'taskbtn': (MOD, 'penumbra_vars.noTaskRestore === true || ', '', 'no task restore'),
    'nowhy': (MOD, "escapeHtml(why)", "''", 'why a list'),
    'apppath': (MOD, "replace(/[^\\/]*$/, '') + 'index.php'", "replace(/[^\\/]*$/, '') + 'analytics_all.php'", 'index.php'),
    # (2026-12-23, ntsweep) what a restore takes away: the question without its words, not asked at all, a yes that is not sent
    'unsaid': (MOD, "var _raW = (restoreResponse.warnings || [])", "var _raW = []", 'asked word for word, before this version'),
    'unsaidfield': (MOD, "var _raW2 = (r.warnings || [])", "var _raW2 = []", 'asked word for word, before this field'),
    'notasked': (MOD, "if (window.confirm(_auditWhose(vhTarget, vhRemote) + 'before this version is restored:", "if (true || window.confirm(_auditWhose(vhTarget, vhRemote) + 'before this version is restored:", 'a no sends nothing more, before this version'),
    'yeslost': (MOD, "+ _raW2 + '\\n\\nRestore it anyway?')) {\n                                auditData.confirmed = true;", "+ _raW2 + '\\n\\nRestore it anyway?')) {\n                                return;", 'a yes sends it again, before this field'),
}
def src(f):
    t = open(os.path.join(OUT, f), encoding='utf-8', newline='').read().replace('\r\n', '\n')
    m = MUTANTS.get(os.environ.get('VHMOD_MUTANT', ''))
    if m and m[0] == f:
        assert t.count(m[1]) == 1, ('mutant text', t.count(m[1]), m[1]); t = t.replace(m[1], m[2])
    return t
if '--mutants' in sys.argv:
    bad = 0
    for name, m in MUTANTS.items():
        o = subprocess.run([sys.executable] + [a for a in sys.argv if a != '--mutants'], env=dict(os.environ, VHMOD_MUTANT=name), stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=300).stdout.decode('utf-8', 'replace')
        reds = [x for x in o.splitlines() if x.startswith(('FAIL', 'NO OUTPUT'))]; hit = any(m[3].lower() in x.lower() for x in reds); bad += not hit
        print('ok  ' if hit else 'FAIL', 'mutant', name, '->', len(reds), 'red', '' if hit else (reds[:3] or o[-600:]))
    print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)
st = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_vhmod_'))
for d in ('js', 'css'): os.makedirs(os.path.join(st, d))
for f in ('js/jquery-3.7.1.min.js', 'js/moment.min.js', 'js/penumbra_a11y.js', 'css/main.css', 'css/density.css'): shutil.copy(os.path.join(LIVE, f), os.path.join(st, f))
open(os.path.join(st, MOD), 'w', encoding='utf-8', newline='\n').write(src(MOD))
an = src(AN)
i = an.index('/* (vhmod 2026-12-16) Version History in place'); glue = an[an.index('<script>', i) + 8:an.index('</script>', i)]
glue = re.sub(r"var FILES = <\?php.*?\?>;", "var FILES = window.T_FILES;", glue); glue = re.sub(r"var VARS = <\?php.*?\?>;", "var VARS = {isGlobalAdmin:true,tagGrants:[],noTaskRestore:true};", glue)
assert '<?php' not in glue
PAGE = r'''<!doctype html><html><head><meta charset="utf-8"><link rel="stylesheet" href="css/main.css"><link rel="stylesheet" href="css/density.css"></head>
<body data-theme="theme-default" style="min-height:800px"><main><h1>Metrics</h1>
<a class="an-row-link an-vh-link" id="L1" href="index.php?id=demo&vh=1&ver=12" target="_blank" data-vh-sid="demo" data-vh-ver="12" data-vh-title="Demo &lt;b&gt; report">version history</a>
<a class="an-row-link an-vh-link" id="L2" href="index.php?id=other&vh=1&ver=21" target="_blank" data-vh-sid="other" data-vh-ver="21" data-vh-title="Other report">version history</a></main>
<pre id="OUT"></pre><script src="js/penumbra_a11y.js"></script>
<script>
window.T_FILES = ['js/jquery-3.7.1.min.js','js/moment.min.js','js/BROKEN.js'];
var R = [], LOG = [], OPENED = [], CONF = [], MODE = '', SAYNO = null;
var ASK = 'That version does not have the text column "Next step" (200 values): restoring it takes that column off the report for everyone.';   // (ntsweep)
function ok(n, c, d) { R.push((c ? 'ok   ' : 'FAIL ') + n + (c ? '' : '  -> ' + JSON.stringify(d))); }
window.onerror = function (m, s, l) { R.push('FAIL page error ' + m + ' ' + l); };
window.open = function (u) { OPENED.push(u); return {}; };
window.confirm = function (t) { CONF.push(t); return !(SAYNO && SAYNO.test(t)); }; window.alert = function (t) { CONF.push('ALERT ' + t); };
navigator.clipboard && (Object.defineProperty(navigator, 'clipboard', { value: { writeText: function (t) { window.CLIP = t; return Promise.resolve(); } }, configurable: true }));
var st = function (sql, title) { return { report: { query: sql, title: title }, title: title }; };
var LISTS = { demo: [
  { ID: 13, ACTION: 'UPDATE', AUDIT_TIME: '16-DEC-2026 09:10:00 AM', USER_ID: 'bob', SOURCE_DATA: { changed: { cats: ['sql'], state: 0, keys: ['query'] } } },
  { ID: 12, ACTION: 'UPDATE', AUDIT_TIME: '15-DEC-2026 09:10:00 AM', USER_ID: 'ann', SOURCE_DATA: { note: 'why <i>', changed: { cats: ['title'], state: 1, keys: ['title'] } } },
  { ID: 11, ACTION: 'CREATE', AUDIT_TIME: '14-DEC-2026 09:10:00 AM', USER_ID: 'ann', SOURCE_DATA: {} }],
  task: [{ ID: 31, ACTION: 'SCHEDULE_UPDATE', AUDIT_TIME: '13-DEC-2026 09:10:00 AM', USER_ID: 'cy', SOURCE_DATA: {} }],
  other: [{ ID: 21, ACTION: 'UPDATE', AUDIT_TIME: '13-DEC-2026 09:10:00 AM', USER_ID: 'cy', SOURCE_DATA: {} }] };
var RAW = { 13: { before: st('select 1\nfrom a', 'T2'), after: st('select 2\nfrom a', 'T2') }, 12: { before: st('select 1\nfrom a', 'T1'), after: st('select 1\nfrom a', 'T2') },
  11: { before: null, after: st('select 1\nfrom a', 'T1') }, 21: { before: st('x', 'a'), after: st('y', 'a') }, 31: { before: { task_id: 5, subject: 'a' }, after: { task_id: 5, subject: 'b' } } };
var SLOW = [];   // [part of an address, ms], each used once
function fake() {
  jQuery.fx.off = true;   // headless virtual time does not run the fades
  jQuery.ajaxTransport('+*', function (o, orig) { return { send: function (h, done) {
    LOG.push({ url: o.url, type: o.type, h: h, data: orig.data });
    var q = {}; (o.url.split('?')[1] || '').split('&').forEach(function (p) { var k = p.split('='); q[k[0]] = decodeURIComponent(k[1] || ''); });
    var u = o.url.split('?')[0], a = { status: 'error', message: 'no fake ' + u };
    if (u === 'get_audit_log.php') { if (MODE === '403') { setTimeout(function () { done(403, 'Forbidden', { text: '{}' }); }, 5); return; } a = { status: 'success', data: LISTS[q.id], can_note: true }; }
    if (u === 'get_audit_data.php') a = q.raw ? { status: 'success', before: RAW[q.audit_id].before, after: RAW[q.audit_id].after } : { status: 'success', short_id: 'demo', source_audit_id: q.audit_id, state_data: '{}' };
    if (u === 'restore_server_report.php') a = (MODE === 'ask' && !JSON.parse(o.data).confirmed) ? { status: 'confirm', warnings: [ASK], message: 'Nothing was changed yet: this restore needs a confirmation.' } : { status: 'success', message: 'done' };
    if (u === 'version_note.php') { var b = JSON.parse(o.data); a = { status: 'success', note: b.note, note_by: 'me', note_at: 'now' }; }
    var ms = 5; for (var si = 0; si < SLOW.length; si++) if (o.url.indexOf(SLOW[si][0]) >= 0) { ms = SLOW.splice(si, 1)[0][1]; break; }
    if (MODE === 'lost' && u === 'restore_server_report.php') { setTimeout(function () { done(403, 'Forbidden', { text: '{}' }, 'content-type: application/json'); }, ms); return; }
    if (MODE === 'gone' && u === 'get_audit_log.php') { setTimeout(function () { done(404, 'Not Found', { text: '{"status":"error","message":"Report not found."}' }, 'content-type: application/json'); }, ms); return; }
    if (MODE === 'expired' && q.raw === undefined && u === 'get_audit_data.php') { setTimeout(function () { done(403, 'Forbidden', { text: '{"status":"error"}' }, 'content-type: application/json\r\nX-Penumbra-Auth: expired'); }, ms); return; }
    setTimeout(function () { done(200, 'OK', { text: JSON.stringify(a) }, 'content-type: application/json'); }, ms);
  }, abort: function () { } }; });
}
var wait = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
var till = async function (f) { for (var i = 0; i < 60; i++) { if (f()) return true; await wait(50); } return false; };
var $1 = function (s) { return document.querySelector(s); }, vis = function (s) { var e = $1(s); return !!(e && e.getClientRects().length); };
var clk = function (s, o) { var e = typeof s === 'string' ? $1(s) : s; if (!e) { ok('element ' + s, false); return; } var ev = new MouseEvent('click', Object.assign({ bubbles: true, cancelable: true, button: 0 }, o || {})); e.dispatchEvent(ev); return ev; };
var key = function (k, el) { var ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }); (el || document.activeElement || document.body).dispatchEvent(ev); return ev; };
window.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('a') && !e.defaultPrevented) { window.NATIVE = (window.NATIVE || 0) + 1; e.preventDefault(); } });
</script><script>__GLUE__</script><script>
(async function () {
  ok('nothing loaded before a click', !window.jQuery && !$1('#versionHistoryLightbox'));
  clk('#L1', { ctrlKey: true }); ok('Ctrl+click is the browser\'s', window.NATIVE === 1 && !window.jQuery, window.NATIVE);
  // a file that will not load: the link's own address, and the next click tries again
  clk('#L1'); for (var i = 0; i < 40 && !OPENED.length; i++) await wait(50);
  ok('a failed load opens the address', OPENED.length === 1 && /index\.php\?id=demo&vh=1&ver=12$/.test(OPENED[0]), OPENED);
  window.T_FILES[2] = 'js/penumbra_versions.js'; fake(); await wait(20);
  $1('#L1').focus(); clk('#L1'); clk('#L1');
  for (i = 0; i < 60 && !vis('.audit-ver'); i++) await wait(50); await wait(250);
  ok('the dialog is open, once', vis('#versionHistoryLightbox') && document.querySelectorAll('#versionHistoryLightbox').length === 1);
  ok('title as text', $1('#vhDlgTitle').textContent === 'Version History \u2014 Demo <b> report', $1('#vhDlgTitle').textContent);
  ok('subtitle names the id', /^ID: demo/.test($1('.pnb-dlg-sub').textContent));
  ok('three entries', document.querySelectorAll('.audit-ver').length === 3, [$1('#vhChanges').innerHTML.slice(0,300), $1('.vh-say').textContent, LOG]);
  ok('open on the clicked save', $1('.audit-ver[aria-pressed="true"]').getAttribute('data-audit-ver') === '12');
  ok('its diff is drawn', /T1/.test($1('.audit-diff-body').textContent) && /T2/.test($1('.audit-diff-body').textContent), $1('.audit-diff-body').textContent.slice(0, 300));
  ok('its comment, escaped', $1('.audit-note-text').textContent === 'Comment: why <i>', $1('.audit-note-text').textContent);
  ok('CSRF header on every request', LOG.length > 1 && LOG.every(function (l) { return l.h['X-Penumbra-Csrf'] === '1'; }), LOG);
  ok('focus went into the dialog', await till(function () { return $1('#versionHistoryLightbox').contains(document.activeElement); }), document.activeElement && document.activeElement.outerHTML.slice(0, 80));
  var bx = $1('.vh-dlg').getBoundingClientRect(); ok('dialog has its size', bx.width > 700 && bx.height > 300 && bx.left >= 0 && bx.right <= innerWidth + 1, [bx.width, bx.height, innerWidth]);
  clk('[data-audit-verlink]'); await wait(20);
  ok('Copy link points at index.php', /\/index\.php\?id=demo&vh=1&ver=12$/.test(window.CLIP || ''), window.CLIP);
  OPENED.length = 0; clk('[data-audit-asof]'); ok('Open as of points at index.php', OPENED.length === 1 && /\/index\.php\?id=demo&asof=12$/.test(OPENED[0]), OPENED);
  clk('.audit-ver[data-audit-ver="13"]'); await wait(60);
  ok('another save: SQL diff', document.querySelectorAll('.audit-dl.del, .audit-dl.chg').length > 0 && /select 2/.test($1('.audit-diff-body').textContent));
  var n0 = document.querySelectorAll('.audit-diff-body .audit-dl').length; if ($1('[data-audit-secfull]')) { clk('[data-audit-secfull]'); ok('every line', document.querySelectorAll('.audit-diff-body .audit-dl').length >= n0); }
  clk('[data-audit-cmp-arm]'); ok('Compare says what to do, in the dialog', vis('.vh-say') && /pick the version/.test($1('.vh-say').textContent));
  clk('.audit-ver[data-audit-ver="11"]'); await wait(80); ok('compare of two', /Comparing/.test($1('.audit-diff-head').textContent), $1('.audit-diff-head').textContent);
  clk('[data-audit-cmp-exit]'); await wait(50); ok('back to one', !/Comparing/.test($1('.audit-diff-head').textContent));
  clk('.audit-note-edit'); var inp = $1('.audit-note-input'); ok('comment editor', !!inp); var ev = key('Escape', inp);
  await wait(200); ok('Escape cancels the edit only', !$1('.audit-note-input') && vis('#versionHistoryLightbox') && ev.defaultPrevented);
  clk('.audit-note-edit'); $1('.audit-note-input').value = 'new note'; clk('.audit-note-save'); await wait(60);
  ok('comment saved', /new note/.test($1('.audit-diff-why').textContent) && /new note/.test($1('.audit-ver[data-audit-ver="13"]').textContent));
  var f = $1('.audit-vf-user'); f.value = 'ann'; f.dispatchEvent(new Event('change', { bubbles: true })); await wait(50); ok('filter', /Showing 2 of 3/.test($1('.audit-vf-count').textContent), $1('.audit-vf-count').textContent);
  f.value = ''; f.dispatchEvent(new Event('change', { bubbles: true })); await wait(50);
  if (location.hash === '#shot') { $1('#OUT').style.display = 'none'; return; }
  CONF.length = 0; LOG.length = 0; clk('a[data-restore-audit-id]'); await wait(150);
  ok('restore asks, and says this page stays', CONF.length === 1 && /Restore report "demo"/.test(CONF[0]) && /stays open and does not reload/.test(CONF[0]) && !/open in this tab/.test(CONF[0]), CONF);
  ok('restore posted, list read again', LOG.some(function (l) { return l.url === 'restore_server_report.php' && l.type === 'POST'; }) && LOG.some(function (l) { return /^get_audit_log/.test(l.url); }) && vis('.audit-ver'), LOG.map(function (l) { return l.url; }));
  ok('restore said in the dialog', /Version restored for demo/.test($1('.vh-say').textContent), $1('.vh-say').textContent);
  if ($1('[data-audit-restorefield]')) { CONF.length = 0; LOG.length = 0; clk('[data-audit-restorefield]'); await wait(120); ok('restore one field', CONF.length === 1 && /"demo"/.test(CONF[0]) && LOG.some(function (l) { return l.url === 'restore_server_report.php'; }), CONF); }
  // (2026-12-23, ntsweep) what a restore takes away, said by the server: shown in full, sent again on a yes, dropped on a no
  var posts = function () { return LOG.filter(function (l) { return l.url === 'restore_server_report.php'; }); };
  MODE = 'ask';
  for (var ak of [['a[data-restore-audit-id]', 'before this version is restored'], ['[data-audit-restorefield]', 'before this field is restored']]) {
    clk('.audit-ver[data-audit-ver="13"]'); await wait(60);
    SAYNO = /Restore it anyway/; CONF.length = 0; LOG.length = 0; clk(ak[0]); await wait(150);
    ok('asked word for word, ' + ak[1], CONF.length === 2 && CONF[1].indexOf('\u2022 ' + ASK) >= 0 && CONF[1].indexOf(ak[1]) >= 0 && /"demo"/.test(CONF[1]), CONF);
    ok('a no sends nothing more, ' + ak[1], posts().length === 1 && !$1(ak[0]).disabled && !/Restoring/.test($1(ak[0]).textContent), [posts().length, $1(ak[0]) && $1(ak[0]).textContent]);
    SAYNO = null; CONF.length = 0; LOG.length = 0; clk(ak[0]); await wait(150);
    ok('a yes sends it again, ' + ak[1], posts().length === 2 && !JSON.parse(posts()[0].data).confirmed && JSON.parse(posts()[1].data).confirmed === true, posts().map(function (l) { return l.data; }));
  }
  MODE = '';
  key('Escape'); ok('Escape closes', await till(function () { return !vis('#versionHistoryLightbox'); })); ok('focus back on the link', await till(function () { return document.activeElement === $1('#L1'); }), document.activeElement && document.activeElement.outerHTML.slice(0, 90));
  clk('#L2'); for (i = 0; i < 40 && !$1('.audit-ver[data-audit-ver="21"]'); i++) await wait(30); await wait(200);
  ok('another report, its own list and title', document.querySelectorAll('.audit-ver').length === 1 && /Other report/.test($1('#vhDlgTitle').textContent) && $1('.audit-ver').getAttribute('aria-pressed') === 'true');
  ok('old message gone', !vis('.vh-say'));
  clk('.close-lightbox'); await wait(250); ok('X closes', !vis('#versionHistoryLightbox'));
  // (2026-12-16, vhsweep) answers that come late, and what the last look left behind
  var H = function (id, sel) { PenumbraVersions.openHere({ id: id, title: id, select: sel }); }, sel = function () { var e = $1('.audit-ver[aria-pressed="true"]'); return e ? e.getAttribute('data-audit-ver') : null; };
  H('demo', 12); await wait(80); SLOW.push(['restore_server_report', 400]); clk('a[data-restore-audit-id]'); await wait(60); key('Escape'); await wait(30);
  H('other', 21); await wait(700); ok('a late restore leaves the other report on show', document.querySelectorAll('.audit-ver').length === 1 && sel() === '21' && /other/.test($1('#vhDlgTitle').textContent), [$1('#vhDlgTitle').textContent, sel()]);
  key('Escape'); await wait(30); SLOW.push(['get_audit_log', 300]); H('demo', 12); await wait(20); H('demo', 11); await wait(600);
  ok('the same report twice: the save clicked last', sel() === '11' && !vis('.audit-vf-missing'), sel());
  key('Escape'); await wait(30); H('demo', 13); await wait(80);
  if ($1('[data-audit-restorefield]')) { SLOW.push(['restore_server_report', 200]); clk('[data-audit-restorefield]'); await wait(40); key('Escape'); await wait(400); ok('a restore that ends after the dialog closed is said on the page', vis('.vh-say-out.on') && $1('.vh-say-out').textContent.length > 3 && $1('.vh-say-out').getBoundingClientRect().height > 20, $1('.vh-say-out').outerHTML); } else ok('field restore button', false);
  H('demo', 13); await wait(80); ok('that line moves into the dialog when it opens, and names its report', !$1('.vh-say-out.on') && vis('.vh-say') && /^Report "demo": done/.test($1('.vh-say').textContent), $1('.vh-say').textContent);
  f = $1('.audit-vf-user'); f.value = 'bob'; f.dispatchEvent(new Event('change', { bubbles: true })); await wait(30); key('Escape'); await wait(30);
  H('demo', 12); await wait(80); ok('a filter left on does not hide the save clicked', sel() === '12' && vis('.audit-ver[data-audit-ver="12"]') && $1('.audit-vf-user').value === '', [sel(), $1('.audit-vf-user').value]);
  key('Escape'); await wait(30); MODE = '403'; H('demo', 12); key('Escape'); await wait(100); var lone = document.querySelectorAll('.vh-say-out.on').length; MODE = ''; H('other', 21); await wait(100); ok('no old sign-in line over a good list, nor on the page', !lone && !vis('.vh-say') && sel() === '21', $1('.vh-say').textContent);
  MODE = 'expired'; CONF.length = 0; clk('a[data-restore-audit-id]'); await wait(120); ok('a sign-in that ran out during a restore is named', vis('.vh-say') && /sign-in/.test($1('.vh-say').textContent), $1('.vh-say').textContent);
  MODE = ''; key('Escape'); await wait(30); H('task', 31); await wait(120); ok('no task restore without scheduler rights', !$1('a[data-sched-restore-audit-id]') && /needs scheduler rights/.test($1('.audit-diff-head').textContent), $1('.audit-diff-head').textContent);
  // (2026-12-16, closesweep)
  var rf = function (id) { return document.querySelectorAll('[data-audit-restoreid="' + id + '"]').length; };
  key('Escape'); await wait(30); H('other', 21); await wait(60); key('Escape'); H('demo', 11); await wait(80);
  SLOW.push(['audit_id=12', 400]); clk('.audit-ver[data-audit-ver="12"]'); await wait(20); clk('.audit-ver[data-audit-ver="13"]'); await wait(700);
  ok('a slow version is not painted under the one picked after it', sel() === '13' && rf(12) === 0 && rf(13) > 0, [sel(), rf(12), rf(13)]);
  key('Escape'); H('other', 21); await wait(60); key('Escape'); H('demo', 13); await wait(80);
  SLOW.push(['audit_id=11', 400]); clk('.audit-ver[data-audit-ver="11"]', { ctrlKey: true }); await wait(20); clk('.audit-ver[data-audit-ver="13"]'); await wait(700);
  ok('a slow compare is not painted under a single version', sel() === '13' && rf(13) > 0 && !/Each side is the report/.test($1('.audit-diff-body').textContent), $1('.audit-diff-body').textContent.slice(0, 120));
  SLOW.push(['restore_server_report', 300]); clk('a[data-restore-audit-id]'); await wait(40); clk('.audit-ver[data-audit-ver="12"]'); await wait(40); clk('.audit-note-edit'); $1('.audit-note-input').value = 'half a tho'; await wait(700);
  ok('a restore that ends leaves a comment being typed alone', !!$1('.audit-note-input') && $1('.audit-note-input').value === 'half a tho');
  clk('.audit-note-cancel'); clk('.audit-ver[data-audit-ver="13"]'); await wait(40); SLOW.push(['restore_server_report', 300]); clk('a[data-restore-audit-id]'); await wait(40); clk('.audit-ver[data-audit-ver="11"]'); await wait(700);
  ok('a restore that ends keeps a reader who moved on where they are', sel() === '11', sel());
  clk('.audit-ver[data-audit-ver="13"]'); await wait(40); clk('[data-audit-restorefield]'); await wait(80); ok('a result names its report', /^Report "demo": done/.test($1('.vh-say').textContent), $1('.vh-say').textContent);
  clk('.audit-ver[data-audit-ver="13"]'); await wait(40); MODE = 'lost'; SLOW.push(['restore_server_report', 200]); clk('[data-audit-restorefield]'); await wait(40); key('Escape'); await wait(400);
  ok('a restore the sign-in stopped is said although the dialog is closed', vis('.vh-say-out.on') && /"demo": the restore did not finish/.test($1('.vh-say-out').textContent), $1('.vh-say-out').textContent);
  MODE = ''; H('other', 21); await wait(60); key('Escape'); await wait(20); H('demo', 999); await wait(1); key('Escape'); await wait(200);
  ok('a list nobody sees has nothing to say', !$1('.vh-say-out.on'), $1('.vh-say-out').textContent); H('demo', 12); await wait(60);
  key('Escape'); await wait(30); MODE = 'gone'; H('demo', 12); await wait(80); ok('why a list cannot load', /Report not found\./.test($1('#vhChanges').textContent), $1('#vhChanges').textContent);
  key('Escape'); await wait(200);
  MODE = '403'; clk('#L1'); ok('a refused list offers a reload', await till(function () { return vis('.vh-say') && !!$1('.vh-reload'); }), $1('.vh-say').outerHTML);
  $1('#OUT').textContent = R.join('\n') + '\nEND'; document.title = 'done';
})().catch(function (e) { $1('#OUT').textContent = R.join('\n') + '\nFAIL threw ' + (e && e.stack) + '\nEND'; });
</script></body></html>'''
open(os.path.join(st, 'p.html'), 'w', encoding='utf-8').write(PAGE.replace('__GLUE__', glue))
# (2026-12-16, closesweep) index.php's case: the Auditor's pane and the dialog both drawn by one module
TWO = PAGE[:PAGE.index('</script><script>__GLUE__')].replace('<pre id="OUT"></pre>', '<div id="auditSegChanges"></div><div id="versionHistoryLightbox"><h3 id="vhDlgTitle"></h3><p class="pnb-dlg-sub">mine</p><div id="vhChanges"></div></div><pre id="OUT"></pre>') + r"""</script><script src="js/jquery-3.7.1.min.js"></script><script src="js/moment.min.js"></script><script src="js/penumbra_versions.js"></script><script>
(async function () {
  fake(); var $ = jQuery; $('#versionHistoryLightbox').hide(); LISTS.big = []; for (var k = 100; k > 0; k--) { LISTS.big.push({ ID: 100 + k, ACTION: 'UPDATE', AUDIT_TIME: '13-DEC-2026 09:10:00 AM', USER_ID: 'cy', SOURCE_DATA: {} }); RAW[100 + k] = RAW[21]; }
  var esc = function (t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;'); }, none = function () { };
  var vh = PenumbraVersions.create({ $: $, escapeHtml: esc, vars: {}, toast: none, signedOut: none, handledSignOut: none, copyText: function (t, f) { window.CLIP = t; f(); }, openTab: none, shortId: function () { return 'demo'; }, subscribersText: function () { return ''; } });
  var P = '#auditSegChanges ', D = '#vhChanges ', on = function (w) { var e = $1(w + '.audit-ver[aria-pressed="true"]'); return e ? e.getAttribute('data-audit-ver') : null; };
  SLOW.push(['get_audit_log', 200]); vh.render('demo'); vh.openDialog('other', { remote: true, title: 'O' }); await wait(500);
  ok('TWO a list left behind by the other view offers itself', on(D) === '21' && !!$1(P + '[data-audit-showlist]'), $1(P).textContent.slice(0, 80));
  $('#versionHistoryLightbox').hide(); clk(P + '[data-audit-showlist]'); await wait(80); ok('TWO and is drawn when asked', on(P) === '13' && vh.peek().sid === 'demo', on(P));
  vh.openDialog('demo', { select: '12' }); await wait(80); vh.invalidate(); clk(D + '.audit-note-edit'); window.CLIP = ''; ok('TWO the log read again behind the dialog leaves its buttons working', !!$1(D + '.audit-note-input')); clk(D + '.audit-note-cancel'); clk(D + '[data-audit-copyjson]'); ok('TWO Copy JSON too', /select/.test(window.CLIP), window.CLIP);
  $('#versionHistoryLightbox').hide(); vh.invalidate(); vh.render('big', '#auditSegChanges', true); await wait(80); clk(P + '.audit-ver[data-audit-ver="150"]'); await wait(40); vh.openDialog('demo', { select: '11' }); await wait(80); $('#versionHistoryLightbox').hide(); LOG.length = 0;
  clk(P + '[data-audit-vermore]'); await wait(120); ok('TWO Load older works in the view it is clicked in, and keeps its place', LOG.some(function (l) { return /id=big.*limit=500/.test(l.url); }) && on(P) === '150', [LOG.map(function (l) { return l.url; }), on(P)]);
  vh.invalidate(); vh.render('demo', '#auditSegChanges'); await wait(80); vh.openDialog('demo', { select: '11' }); await wait(80); $('#versionHistoryLightbox').hide();
  clk(P + '.audit-ver[data-audit-ver="12"]', { ctrlKey: true }); await wait(80); ok('TWO Ctrl+click compares with the entry on show there', $1(P + '.audit-ver[data-audit-ver="13"]').getAttribute('aria-pressed') === 'true' && /Comparing/.test($1(P + '.audit-diff-head').textContent), $1(P + '.audit-diff-head').textContent);
  $1('#OUT').textContent = R.join('\n') + '\nEND';
})().catch(function (e) { $1('#OUT').textContent = R.join('\n') + '\nFAIL threw ' + (e && e.stack) + '\nEND'; });
</script></body></html>"""
open(os.path.join(st, 'two.html'), 'w', encoding='utf-8').write(TWO)
edge = next(p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe', r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.exists(p))
prof = os.path.join(st, 'prof'); url = 'file:///' + os.path.join(st, 'p.html').replace('\\', '/')
base = [edge, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--allow-file-access-from-files', '--window-size=1400,900', '--user-data-dir=' + prof, '--virtual-time-budget=20000']
if SHOT:
    subprocess.run(base + ['--screenshot=' + os.path.join(HERE, 'shot.png'), url + '#shot'], capture_output=True, timeout=120); print('shot')
else:
    o = subprocess.run(base + ['--dump-dom', url], capture_output=True, timeout=120).stdout.decode('utf-8', 'replace')
    t = re.search(r'<pre id="OUT">(.*?)</pre>', o, re.S); t = html.unescape(t.group(1)) if t else 'NO OUTPUT ' + o[:400]
    o = subprocess.run(base + ['--dump-dom', url.replace('/p.html', '/two.html')], capture_output=True, timeout=120).stdout.decode('utf-8', 'replace')
    t2 = re.search(r'<pre id="OUT">(.*?)</pre>', o, re.S); t2 = html.unescape(t2.group(1)) if t2 else ''
    t += '\n' + (t2 if 'END' in t2 else 'FAIL TWO no output ' + t2[:300])
    # the wiring, read from the files
    idx, main = src('index.php'), src('js/main.js'); W = []
    W.append(('index.php loads the module before main.js', 0 < idx.find('<script defer src="js/penumbra_versions.js?v=') < idx.find('<script defer src="js/main.js?v=')))
    W.append(('main.js makes one and has a stand-in without the file', main.count('window.PenumbraVersions.create({') == 1 and 'js/penumbra_versions.js did not load' in main and "typeof window._pnbNoteClip !== 'function'" in main))
    W.append(('the list is drawn in one place', 'function _auditRenderChanges' in src(MOD) and 'function _auditRenderChanges' not in main))
    W.append(('Metrics: only who may see people, not the calendar', an[:an.index('/* (vhmod 2026-12-16) Version History in place')].rstrip().endswith('<?php if (!$anCalMode && $anCanSeePeople):')))
    for n, c in W: t += '\n' + ('ok   ' if c else 'FAIL ') + n
    bad = t.count('FAIL') + ('END' not in t)
    print(t); print(t.count('ok   '), 'ok', bad, 'fail'); print('RESULT: ' + ('RED' if bad else 'GREEN'))
pnbserve.end(st)
sys.exit(0 if SHOT or not bad else 1)
