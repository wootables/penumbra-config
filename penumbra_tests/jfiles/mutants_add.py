# Planted breaks for "Add files" on the Files tab (2026-12-26, addfiles): each takes one rule of the form back - in js/main.js (the row finder, dropping and
# pasting), js/penumbra_journal.js (the form and the sending) or css/penumbra_journal.css (its looks) - and the page of checks named with it must go red.
# rows: client_addrows_tests.js, form: client_add_tests.js, send: client_addsend_tests.js, safe: client_addsafe_tests.js, lost: client_addlost_tests.js, walk: client_addwalk_tests.js, all through client_add.py.
#   py -3 mutants_add.py [--app <app dir>] [--lanes N] [--anchors] [name ...]   (no --app: live; 2 lanes, 3 at most.) The unbroken pages run first: they
#   must be GREEN, or nothing is judged. --anchors: only looks whether each break's text is there, once.
import concurrent.futures as cf, html, json, os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = min(3, int(args[i + 1])); del args[i:i + 2]
A, J, C = 'js/main.js', 'js/penumbra_journal.js', 'css/penumbra_journal.css'
COPY = (A, J, C, 'index.php', 'js/jquery-3.7.1.min.js', 'js/moment.min.js', 'js/jquery-ui.min.js', 'js/penumbra_daybox.js', 'js/penumbra_a11y.js', 'css/jquery-ui.css', 'css/main.css', 'css/penumbra_people.css', 'css/density.css')
RUN = {'rows': 'client_addrows_tests.js', 'form': 'client_add_tests.js', 'send': 'client_addsend_tests.js', 'safe': 'client_addsafe_tests.js', 'lost': 'client_addlost_tests.js', 'walk': 'client_addwalk_tests.js'}
M = [
    # ---- the row finder (main.js)
    ('rows-pasted-offered', 'rows', A, "k = rowIsPasted(i) ? '' : (rowKeyFromMap(x.data[i]) || '');", "k = rowKeyFromMap(x.data[i]) || '';"),
    ('rows-long-keys-offered', 'rows', A, "if (rowKeyBlank(k) || rowKeyTooLong(k)) k = '';", "if (rowKeyBlank(k)) k = '';"),
    ('rows-blank-keys-offered', 'rows', A, "if (rowKeyBlank(k) || rowKeyTooLong(k)) k = '';", "if (rowKeyTooLong(k)) k = '';"),
    ('rows-hidden-column-told', 'rows', A, "if (c && c !== '#' && c.indexOf('__') !== 0 && th.style.display !== 'none' && kc.indexOf(c) < 0) out.push(c);", "if (c && c !== '#' && c.indexOf('__') !== 0 && kc.indexOf(c) < 0) out.push(c);"),
    ('rows-nested-table-as-text', 'rows', A, "return v.substring(0, 6) === '@@JSON' ? '' : /[<&@]|[^\\S ]|  |^ | $/.test(v) ? cleanKeyValue(v) : v;", "return /[<&@]|[^\\S ]|  |^ | $/.test(v) ? cleanKeyValue(v) : v;"),
    ('rows-markup-of-a-cell', 'rows', A, "return v.substring(0, 6) === '@@JSON' ? '' : /[<&@]|[^\\S ]|  |^ | $/.test(v) ? cleanKeyValue(v) : v;", "return v.substring(0, 6) === '@@JSON' ? '' : v;"),
    ('rows-cleaned-twice', 'rows', A, "v = _jrCut(_jrText(m, cols[c]), 60); if (v) rest.push(v);", "v = rowSnapValue(_jrText(m, cols[c]), 60); if (v) rest.push(v);"),
    ('rows-tip-cleaned-twice', 'rows', A, "var v = _jrCut(_jrText(m, c), 80); return v ?", "var v = rowSnapValue(_jrText(m, c), 80); return v ?"),
    ('rows-half-a-letter', 'rows', A, "s.substring(0, max - 1).replace(/[\\uD800-\\uDBFF]$/, '') + '\\u2026'; }", "s.substring(0, max - 1) + '\\u2026'; }"),
    ('rows-half-a-letter-found', 'rows', A, "v.substring(p - 20, p + 40).replace(/^[\\uDC00-\\uDFFF]/, '')", "v.substring(p - 20, p + 40)"),
    ('rows-half-a-letter-at-its-end', 'rows', A, "v.substring(0, 60)).replace(/[\\uD800-\\uDBFF]$/, '').trim()", "v.substring(0, 60)).trim()"),
    ('rows-long-head', 'rows', A, "function _jrHead(k) { return _jrCut(k.split(KEY_SEP).filter(Boolean).join(' \\u00b7 '), 120); }", "function _jrHead(k) { return k.split(KEY_SEP).filter(Boolean).join(' \\u00b7 '); }"),
    ('rows-place-untold', 'rows', A, "for (c = 0; miss && !hit && c < cols.length; c++) {", "for (c = 0; false; c++) {"),
    ('rows-place-far-in-untold', 'rows', A, "hit = cols[c] + ': ' + (p > 24 ?", "hit = cols[c] + ': ' + (false ?"),
    ('rows-key-first-lost', 'rows', A, "var g = x.low[i].indexOf(line) === 0 ? 1 : 2;", "var g = 2;"),
    ('rows-key-other-marks', 'rows', A, "if (x.low[i] === line || _jrWords(x.key[i].split(KEY_SEP).join(' ')) === as) {", "if (x.low[i] === line) {"),
    ('rows-exact-of-two', 'rows', A, "exact: exact.length === 1 ? x.key[exact[0]] : null", "exact: exact.length ? x.key[exact[0]] : null"),
    ('rows-more-unsaid', 'rows', A, "if (is.length >= max) { more = true; return true; }", "if (is.length >= max) return true;"),
    ('rows-more-of-keys-unsaid', 'rows', A, "had = {}, more = n > is.length;", "had = {}, more = false;"),
    ('rows-found-twice', 'rows', A, "if (!_jrKey(x, i) || had[i]) return false;", "if (!_jrKey(x, i)) return false;"),
    ('rows-any-word', 'rows', A, "return ws.every(function (w) { return s.indexOf(w) >= 0; }); };", "return ws.some(function (w) { return s.indexOf(w) >= 0; }); };"),
    ('rows-stop-does-nothing', 'rows', A, "return function () { off = true; clearTimeout(t); };", "return function () { };"),
    ('rows-answers-at-once', 'rows', A, "            t = setTimeout(go, 0);\n            return function", "            go();\n            return function"),
    ('rows-in-one-stretch', 'rows', A, "if (!(i & 15) && performance.now() > until) {", "if (false) {"),
    ('rows-of-the-report-before', 'rows', A, "if (!_jrIx || _jrIx.data !== masterRowData || _jrIx.n !== n || ", "if (!_jrIx || "),
    ('rows-pasted-since', 'rows', A, "_jrIx.from !== _pnbScratchFrom || _jrIx.kc !== kc) {", "_jrIx.kc !== kc) {"),
    ('rows-by-another-key', 'rows', A, "_jrIx.from !== _pnbScratchFrom || _jrIx.kc !== kc) {", "_jrIx.from !== _pnbScratchFrom) {"),
    ('name-a-date', 'rows', A, "return !ds.some(function (d) { return /^", "return true || !ds.some(function (d) { return /^"),
    ('name-a-short-key', 'rows', A, "if (!/^[0-9]+$/.test(all)) return all.length >= (/[0-9]/.test(all) ? 4 : 5);", "if (!/^[0-9]+$/.test(all)) return true;"),
    ('name-a-short-number', 'rows', A, "            if (all.length < 5) return false;\n", ""),
    ('name-any-part-of-a-key', 'rows', A, "if (ps.every(function (p) { return at[p]; })) hits.push(", "if (ps.some(function (p) { return at[p]; })) hits.push("),
    ('name-of-two-rows', 'rows', A, "then(hits.length === 1 ? x.key[hits[0].i] : null);", "then(hits.length ? x.key[hits[0].i] : null);"),
    ('name-the-shorter-key', 'rows', A, "hits = hits.filter(function (h) { return !hits.some(", "hits = hits.filter(function (h) { return true || !hits.some("),
    ('name-letters-and-digits', 'rows', A, ".replace(/([^0-9 ])(?=[0-9])|([0-9])(?=[^0-9 ])/g, '$1$2 ').trim();", ".trim();"),
    ('name-of-an-object', 'rows', A, "names = Object.create(null), tell", "names = {}, tell"),
    ('why-key-not-saved', 'rows', A, "                if (keyDirty()) return KEY_DIRTY_TIP;\n                var v = computeValidity();", "                var v = computeValidity();"),
    ('why-key-twice', 'rows', A, "return v.ok ? '' : v.reason === 'nodata' ?", "return true ? '' : v.reason === 'nodata' ?"),
    ('why-no-rows', 'rows', A, "v.reason === 'nodata' ? 'The report shows no rows now.'", "false ? 'The report shows no rows now.'"),
    ('why-no-row-notes', 'rows', A, "if (rowFeaturesBlocked() || !window._penumbraJournalRowNotes || !keyCols()) return null;", "if (!keyCols()) return null;"),
    ('info-without-its-values', 'rows', A, "row_snapshot: JSON.stringify(buildRowSnapshot(m)) };", "row_snapshot: '{}' };"),
    ('info-tip-in-one-line', 'rows', A, ".filter(Boolean).slice(0, 8).join('\\n');", ".filter(Boolean).slice(0, 8).join(' ');"),
    # ---- dropping and pasting (main.js)
    ('paste-as-text-only', 'form', A, "if ($(noteEl).closest('.jf-add').length && window.Penumbra.journalFilesAdd) {", "if (false) {"),
    ('drop-one-of-them', 'form', A, "for (var i = 0; i < files.length && (!i || input.multiple); i++) dt.items.add(files[i]);", "dt.items.add(files[0]);"),
    ('drop-where-unsaid', 'form', A, "journalPanelDropped(z, e.dataTransfer.files, e); else", "journalPanelDropped(z, e.dataTransfer.files); else"),
    ('drop-more-unsaid', 'form', A, "($sel.closest('#journalComposer').length ? ' Add files on the Files tab takes several.' : '')", "''"),
    # ---- the tab
    ('tab-title', 'form', J, "if (!live && !n) return 'No files yet: add the first one here';", "if (!live && !n) return '';"),
    ('tab-starts-on-deleted', 'form', J, "if (!_fl.view || !flViewHas(_fl.view)) _fl.view = 'live';", "if (!_fl.view || !flViewHas(_fl.view)) _fl.view = flRows().length ? 'live' : 'del';"),
    ('tab-list-of-the-report-before', 'form', J, "        if (_listRid !== String(reportId())) return [];", "        if (false) return [];"),
    ('tab-list-on-its-way', 'form', J, "(_listRid === String(reportId()) ? 'No files here yet. Use", "(true ? 'No files here yet. Use"),
    ('tab-list-not-read', 'form', J, "if (_listBad !== !!msg) { _listBad = !!msg;", "if (false) { _listBad = !!msg;"),
    ('tab-other-view-stays', 'form', J, "        faWatch(a);\n        flViewGo('live');\n        faPlace();\n        a.unread", "        faWatch(a);\n        faPlace();\n        a.unread"),
    # ---- files put into the form
    ('add-refused-silently', 'form', J, "if (why) { no.push('\\u201c' + f.name + '\\u201d ' + why); return; }", "if (why) return;"),
    ('add-refused-taken', 'form', J, "if (why) { no.push('\\u201c' + f.name + '\\u201d ' + why); return; }", ""),
    ('add-the-same-twice', 'form', J, "it.file.size === f.size && it.file.lastModified === f.lastModified; })) {", "false; })) {"),
    ('add-another-of-that-name-lost', 'form', J, "it.file.size === f.size && it.file.lastModified === f.lastModified; })) {", "it.file.size === f.size; })) {"),
    ('add-more-than-fifty', 'form', J, "if (a.items.length >= FA_MOST) { over++; return; }", ""),
    ('add-too-many-unsaid', 'form', J, "        if (over) now.push('At most '", "        if (false) now.push('At most '"),
    ('add-form-for-nothing', 'form', J, "if (!a.items.length) { status(no.concat(now).map(esc).join('<br>'), 'error'); return; }", ""),
    ('add-words-of-before-stay', 'form', J, "        faNo(no, now);\n        if (!fresh.length) {", "        if (no.length || now.length) faNo(no, now);\n        if (!fresh.length) {"),
    ('add-unsaid', 'form', J, "        flSay(fresh.length === 1 ? fresh[0].file.name + ' is in the form.'", "        if (false) flSay(fresh.length === 1 ? fresh[0].file.name + ' is in the form.'"),
    ('add-keyboard-stays', 'form', J, "fresh[0].el.querySelector('.journal-doc-type, .jf-a-row, .jf-a-note')).focus({ preventScroll: true });", "fresh[0].el.querySelector('.journal-doc-type, .jf-a-row, .jf-a-note'));"),
    ('add-keyboard-over-a-phone', 'form', J, "(touch ? fresh[0].el : ", "(false ? fresh[0].el : "),
    ('name-as-markup', 'form', J, "title=\"' + esc(f.name) + '\">' + esc(f.name) + '</span><span class=\"jf-size\">'", "title=\"' + esc(f.name) + '\">' + f.name + '</span><span class=\"jf-size\">'"),
    ('private-not-as-it-was-left', 'form', J, "((a.run ? a.run.priv : JP.pref && JP.pref()) ? ' checked' : '')", "(a.run && a.run.priv ? ' checked' : '')"),
    ('private-not-remembered', 'form', J, "if (P.journalPrivate && P.journalPrivate.setPref) P.journalPrivate.setPref(this.checked); faWho(); });", "faWho(); });"),
    # ---- types and dates
    ('doc-list-of-before', 'form', J, "        a.items.forEach(function (it) { faDoc(it); faRowNow(it); });\n        if (!a.run) faHere(a);", "        a.items.forEach(function (it) { if (it.types === undefined) faDoc(it); faRowNow(it); });\n        if (!a.run) faHere(a);"),
    ('doc-off-the-list-lost', 'form', J, "P.journalDocOptionsHtml(on ? ts : ts.concat([{ name: pick.name, group: pick.group, months: null, off: true }]), pick);", "P.journalDocOptionsHtml(ts, pick);"),
    # ---- the row
    ('row-line-without-row-notes', 'form', J, "        box.hidden = why === null;\n", "        box.hidden = false;\n"),
    ('row-why-unsaid', 'form', J, "<span class=\"jf-a-why\">Whole report. ' + esc(why) + '</span>'", "<span class=\"jf-a-why\">Whole report.</span>'"),
    ('row-from-its-name-unsaid', 'form', J, "(r.how === 'name' ? '<span class=\"jf-a-from\">from the file\\u2019s name</span>' : '')", "''"),
    ('row-name-over-the-reader', 'form', J, "if (key && !it.row && !faTyped(it) && it.state === '') faPick(it, key, 'name'); });", "if (key) faPick(it, key, 'name'); });"),
    ('row-name-looked-up-for-nothing', 'form', J, "    function faEnd(it) { faStop(it);", "    function faEnd(it) { "),
    ('row-never-looked-at-again', 'form', J, "if (/^(?:why|none)/.test(faBox(it, 'jf-a-rowf').getAttribute('data-kind') || '')) faRowNow(it);", ""),
    ('row-changed-under-add', 'form', J, "if (_fa && !_fa.run && !$(e.target).is('.jf-a-go')) _fa.items.forEach(", "if (_fa && !_fa.run) _fa.items.forEach("),
    ('row-picked-keyboard-lost', 'form', J, "        if (el) el.focus({ preventScroll: true });\n        return true;", "        return true;"),
    ('row-off-keyboard-on-the-note', 'form', J, "el = held && ((!r && faBox(it, 'jf-a-row')) || faBox(it, 'jf-a-note'));", "el = held && faBox(it, 'jf-a-note');"),
    ('row-picked-keyboard-taken', 'form', J, "el = held && ((!r && faBox(it, 'jf-a-row')) || faBox(it, 'jf-a-note'));", "el = (!r && faBox(it, 'jf-a-row')) || faBox(it, 'jf-a-note');"),
    ('list-over-a-reader-gone', 'form', J, "if (document.activeElement === x) faList(it, q); else if (r.exact)", "if (true) faList(it, q); else if (r.exact)"),
    ('list-left-before-it-came', 'form', J, "if (document.activeElement === x) faList(it, q); else if (r.exact) faPick(it, r.exact, 'pick');", "if (document.activeElement === x) faList(it, q);"),
    ('list-of-nothing-typed-stays', 'form', J, "if (!x || !P.journalRows || (!q && !open)) { faShut(it); return; }", "if (!x || !P.journalRows || (!q && !open)) return;"),
    ('list-row-as-markup', 'form', J, "'<span class=\"jf-a-hit-r\">' + esc(w.rest) + '</span>'", "'<span class=\"jf-a-hit-r\">' + w.rest + '</span>'"),
    ('list-key-as-markup', 'form', J, "<span class=\"jf-a-hit-k\">' + esc(w.head) + '</span>'", "<span class=\"jf-a-hit-k\">' + w.head + '</span>'"),
    ('list-typed-as-markup', 'form', J, "'No row the report shows matches \\u201c' + esc(q) + '\\u201d.'", "'No row the report shows matches \\u201c' + q + '\\u201d.'"),
    ('pill-as-markup', 'form', J, "(r.rest ? ' \\u00b7 ' + esc(r.rest) : '') + '</span>'", "(r.rest ? ' \\u00b7 ' + r.rest : '') + '</span>'"),
    ('list-more-unsaid', 'form', J, "            : r.more ? '<li class=\"jf-a-more\" role=\"presentation\">'", "            : false ? '<li class=\"jf-a-more\" role=\"presentation\">'"),
    ('list-count-unsaid', 'form', J, "        flSay(!r.rows.length ? 'No row matches.' :", "        if (false) flSay(!r.rows.length ? 'No row matches.' :"),
    ('list-two-lit', 'form', J, "h.classList.toggle('is-on', k === i);", "if (k === i) h.classList.add('is-on');"),
    ('list-lit-untold', 'form', J, "if (hs[i]) x.setAttribute('aria-activedescendant', hs[i].id); else", "if (!hs[i])"),
    ('list-lit-by-the-pointer-not', 'form', J, "if (it && it.on !== i) faOn(it, i); });", "});"),
    ('list-takes-the-keyboard', 'form', J, "$d.on('mousedown', '.jf-a-rows', function (e) { e.preventDefault(); });", ""),
    ('list-escape', 'form', J, "return !!it && faShut(it); }", "return false; }"),
    ('list-escape-out-of-turn', 'form', J, "if (flMenuClose(true) || faEscape()) return true;", "if (flMenuClose(true)) return true;"),
    ('list-arrow-does-not-open', 'form', J, "if (!open) { faLook(it, true); return; }", "if (!open) return;"),
    ('list-arrows-stop-at-the-end', 'form', J, "faOn(it, (it.on + (e.key === 'ArrowDown' ? 1 : n - 1)) % n);", "faOn(it, Math.max(0, Math.min(n - 1, it.on + (e.key === 'ArrowDown' ? 1 : -1))));"),
    ('list-enter', 'form', J, "if (open && it.on >= 0) faTake(it, it.on);\n", "\n"),
    ('list-tab-always-picks', 'form', J, "(it.moved || (n === 1 && !it.got.more))", "true"),
    ('list-tab-never-picks', 'form', J, "(it.moved || (n === 1 && !it.got.more))", "false"),
    ('list-key-typed-and-left', 'form', J, "if (q && it.got && it.got.exact) faPick(it, it.got.exact, 'pick'); else faShut(it); });", "faShut(it); });"),
    ('list-stays-when-left', 'form', J, "if (q && it.got && it.got.exact) faPick(it, it.got.exact, 'pick'); else faShut(it); });", "if (q && it.got && it.got.exact) faPick(it, it.got.exact, 'pick'); });"),
    ('twin-wherever-it-is', 'form', J, "&& (key === null ? !r.rowish : String(r.root.SCOPE) === 'row' && String(r.root.ROW_KEY) === key); })[0];", "; })[0];"),
    ('twin-on-any-row', 'form', J, "(key === null ? !r.rowish : String(r.root.SCOPE) === 'row' && String(r.root.ROW_KEY) === key)", "(key === null ? !r.rowish : false)"),
    ('twin-other-letters', 'form', J, "return String(r.n.ATTACH_NAME || '').toLowerCase() === low &&", "return String(r.n.ATTACH_NAME || '') === it.file.name &&"),
    ('twin-version-for-all', 'form', J, "(flCanEdit(t.n, flMeta(t.n)) ? ' For a newer copy of it,", "(true ? ' For a newer copy of it,"),
    # ---- who is told
    ('who-myself', 'form', J, "if (u === me) return; if (ids.indexOf(u) < 0)", "if (ids.indexOf(u) < 0)"),
    ('who-twice-unsaid', 'form', J, "(twice ? ' for each file that mentions them' : '')", "''"),
    ('who-not-on-the-list', 'form', J, "        if (not.length) t += (t ? ' ' : '') + who(not)", "        if (false) t += (t ? ' ' : '') + who(not)"),
    ('who-private-unsaid', 'form', J, "        if (faPriv(a)) t = !told.length ?", "        if (false) t = !told.length ?"),
    ('who-never-asked', 'form', J, "if (ask && ask !== a.asked) { a.asked = ask;", "if (false) { a.asked = ask;"),
    ('who-journal-off', 'form', J, "        if (told.length && adminPeek()) t +=", "        if (false) t +="),
    ('who-name-forgotten', 'form', J, "return (a.who[u] && a.who[u].name) || '@' + u; });", "return '@' + u; });"),
    # ---- the same for the others
    ('same-over-their-own', 'form', J, "mine = function (k) { return v[k] !== '' && v[k] !== (g[k] || ''); }", "mine = function (k) { return false; }"),
    ('same-given-once', 'form', J, "            it.given = { type: !row || opt ? s.type : g.type, date: s.date, exp: s.exp, row: s.row, note: s.note };\n", ""),
    ('same-over-the-row-of-its-name', 'form', J, "if ((it.row && it.row.how === 'name') || mine('row') || faTyped(it))", "if (mine('row') && it.row.how !== 'name' || faTyped(it))"),
    ('same-own-unsaid', 'form', J, "(own ? ' What ' + (n === 1 ? 'it has of its'", "(false ? ' What ' + (n === 1 ? 'it has of its'"),
    ('same-of-nothing', 'form', J, "{ faErr(src, 'Fill in this file first: its type, dates, row or note then go to the others.'); return; }", ""),
    ('same-expiry-of-its-own-lost', 'form', J, "exp = (v.auto !== '1' && mine('exp')) || half('journal-doc-exp');", "exp = half('journal-doc-exp');"),
    # ---- left out, cancelled, undone
    ('out-keyboard-lost', 'form', J, "        (next && !next.hidden ? next : a.el.querySelector('.jf-a-go')).focus({ preventScroll: true });\n", ""),
    ('out-unsaid', 'form', J, "        if (!it.lost) flSay(it.file.name + ' is left out.');\n", "        if (!it.lost) flSay('');\n"),
    ('out-last-leaves-an-empty-form', 'form', J, "if (a.items.length === 1 && !a.run) { faCancel(); return; }", ""),
    ('cancel-no-undo', 'form', J, " <button type=\"button\" class=\"jf-linkbtn jf-a-undo\">Undo</button>', 'info');", "', 'info');"),
    ('cancel-keyboard-lost', 'form', J, "        $('#jfAddBtn').trigger('focus');\n    }\n    function faUndo", "    }\n    function faUndo"),
    ('cancel-empty-list-unsaid', 'form', J, "        $('#jfLiveList > .is-none').prop('hidden', false);\n", ""),
    ('undo-left-in-the-line', 'form', J, " if ($('#journalStatusLine .jf-a-undo').length) status('');", ""),
    ('undo-on-the-other-tab', 'form', J, "flViewGo('live'); else switchJournalTab('files');\n        faPlace();", "flViewGo('live');\n        faPlace();"),
    ('undo-keyboard-lost', 'form', J, "        a.el.querySelector('.jf-a-go').focus({ preventScroll: true });\n        a.el.scrollIntoView({ block: 'nearest' });\n    }", "    }"),
    # ---- the panel closed and opened, the page left
    ('away-unsaid', 'form', J, "status(a.run ? 'Files are being added: see the Files tab.' : faStill(a), 'info');", "status('', 'info');"),
    ('away-toast', 'form', J, "            a.told = true;\n            window.show_text(", "            a.told = true;\n            if (false) window.show_text("),
    ('away-toast-once', 'form', J, "if (lb.style.display !== 'none') { a.told = false; return; }", "if (lb.style.display !== 'none') return;"),
    ('away-page-left', 'form', J, "if (!_fa || !_fa.items.length) return; e.preventDefault(); return 'Files are not added yet.';", "return;"),
    ('away-form-lost', 'form', J, "if (a.el.parentNode !== slot) { slot.appendChild(a.el); if", "if (a.el.parentNode !== slot) { if"),
    # ---- a New version form beside it
    ('drop-on-a-version-form', 'form', J, "nv = over ? [over] : drop.n > 1 || _fa ? [] :", "nv = drop.n > 1 || _fa ? [] :"),
    ('drop-several-on-a-version', 'form', J, "nv = over ? [over] : drop.n > 1 || _fa ? [] :", "nv = over ? [over] : _fa ? [] :"),
    ('drop-over-a-version-chosen', 'form', J, "nv.filter(function (x) { return !(_fl.nv[$(x).closest('.jf-file').attr('data-note-id')] || {}).file; });", "nv;"),
    ('drop-to-the-note-box', 'form', J, "if (add) { if (!peek) flViewGo('live'); return add; }", ""),
    # ---- the looks
    ('look-foot-scrolls-away', 'form', C, ".jf-a-foot { position: sticky; bottom: 0;", ".jf-a-foot {"),
    ('look-foot-seen-through', 'form', C, "padding: 8px 12px; background: var(--bg-surface, #fff); border-top: 1px solid var(--border-color, #ccc); border-radius: 0 0 5px 5px; }", "padding: 8px 12px; border-top: 1px solid var(--border-color, #ccc); }"),
    ('look-under-the-foot', 'form', C, "calc(var(--jf-a-foot, 54px) + 8px)", "0px"),
    ('look-lit-row', 'form', C, ".jf-a-hit.is-on { background: var(--pnb-list-on, var(--brand-primary, #336699)); color: var(--pnb-list-on-ink, #fff); }", ".jf-a-hit.is-on { background: #6b6b6b; }"),
    ('look-list-under-the-note', 'form', C, ".jf-a-rows { position: absolute; z-index: 5;", ".jf-a-rows { position: absolute; z-index: -1;"),
    ('look-labels-out-of-line', 'form', C, ".jf-a-l { flex: 0 0 var(--jf-a-l);", ".jf-a-l { flex: 0 0 auto;"),
    ('look-long-name', 'form', C, ".jf-a-head > .jf-name { flex: 0 1 auto; min-width: 60px; }", ".jf-a-head > .jf-name { flex: 0 0 auto; max-width: none; }"),
    ('look-shut-faded', 'form', C, ".jf-a-file.is-off .jf-a-unrow { visibility: hidden; }", ".jf-a-file.is-off { opacity: 0.6; }"),
    ('look-button-in-the-middle', 'form', C, "gap: 12px; margin: 0 2px 0 auto; }", "gap: 12px; }"),
    ('look-phone-labels', 'form', C, "    .jf-a-line { flex-direction: column; align-items: stretch; gap: 2px; }\n", ""),
    ('look-phone-list-too-wide', 'form', C, "    .jf-a-rows { width: auto; max-width: 100%; }\n", "    .jf-a-rows { min-width: 460px; }\n"),
    # ---- what is looked at before anything is sent
    ('check-dates', 'send', J, "        if (w) return { el: w.el, msg: w.message };\n", ""),
    ('check-row-typed', 'send', J, "if (faTyped(it)) return { el: row, msg: 'Pick the row", "if (false) return { el: row, msg: 'Pick the row"),
    ('check-other-columns', 'send', J, "if (why !== '' || R.cols() !== it.row.cols) return {", "if (why !== '') return {"),
    ('check-row-not-now', 'send', J, "if (why !== '' || R.cols() !== it.row.cols) return {", "if (R.cols() !== it.row.cols) return {"),
    ('check-private-on-a-shared-row', 'send', J, "if (priv && R.shared && R.shared()) return {", "if (false) return {"),
    ('check-long-note', 'send', J, "        if (noteChars(t) > NOTE_MAX_CHARS) return { el: note,", "        if (false) return { el: note,"),
    ('check-many-people', 'send', J, "        if (n > MENTION_MAX) return { el: note,", "        if (false) return { el: note,"),
    ('check-only-the-last-shown', 'send', J, "if (w && !bad) { bad = w; w.it = it; } return w; });", "if (w) { bad = w; w.it = it; } return w; });"),
    ('check-old-words-stay', 'send', J, "faErr(it, wrong[i] ? wrong[i].msg : bad && it.lost ? it.why : '');", "if (wrong[i]) faErr(it, wrong[i].msg);"),
    ('check-reader-not-taken-there', 'send', J, "if (bad) { flDay().enter(bad.el);", "if (bad) {"),
    ('send-name-not-waited-for', 'send', J, "if (a.items.some(function (it) { return it.naming; })) {", "if (false) {"),
    ('send-key-typed-whole', 'send', J, "        if (typed) {\n            a.asking = true;", "        if (false) {\n            a.asking = true;"),
    ('send-pressed-twice', 'send', J, "if (!a || a.run || a.asking || !a.items.length) return;", "if (!a || a.asking || !a.items.length) return;"),
    ('send-keyboard-lost', 'send', J, "        if (run.held) a.el.querySelector('.jf-a-go').focus({ preventScroll: true });   // what the reader", "        // what the reader"),
    ('send-all-at-once', 'send', J, "        faPaint();\n        faPost(a, it, 0);", "        faPaint();\n        faPost(a, it, 0);\n        if (run.at < run.todo.length) faNext(a);"),
    ('send-boxes-open', 'send', J, "faBox(it, 'jf-a-note').setAttribute('contenteditable', off ? 'false' : 'true');", ""),
    ('send-fields-open', 'send', J, "find('select, input, button').prop('disabled', off);", "find('select, input, button').prop('disabled', false);"),
    ('send-count-unsaid', 'send', J, "(run.todo.length > 1 ? 'Adding ' + run.at + ' of ' + run.todo.length + '\\u2026' : 'Adding\\u2026')", "'Adding\\u2026'"),
    # ---- what goes out
    ('post-other-report', 'send', J, "        fd.append('report_id', run.rid);\n        if (row) {", "        fd.append('report_id', reportId());\n        if (row) {"),
    ('post-no-scope', 'send', J, "            fd.append('scope', 'row');\n            fd.append('row_key', now.row_key);", "            fd.append('row_key', now.row_key);"),
    ('post-no-key-columns', 'send', J, "            fd.append('key_cols', now.key_cols);\n            if (root)", "            if (root)"),
    ('post-row-as-it-was', 'send', J, "now = row ? R.info(row.key) : null;", "now = null;"),
    ('post-row-gone', 'send', J, "now = (now && now.post) || (row && row.post);", "now = now ? now.post : row ? { row_key: '', key_cols: '', row_snapshot: '' } : null;"),
    ('post-snapshot-with-a-reply', 'send', J, "if (root) fd.append('parent_id', root); else fd.append('row_snapshot', now.row_snapshot);", "if (root) fd.append('parent_id', root); fd.append('row_snapshot', now.row_snapshot);"),
    ('post-no-people', 'send', J, "parseMentionsFromText(text).map(function (u) { return { user: u, name: (a.who[u] && a.who[u].name) || '' }; })", "[]"),
    ('post-people-without-names', 'send', J, "return { user: u, name: (a.who[u] && a.who[u].name) || '' }; })", "return { user: u, name: '' }; })"),
    ('post-not-private', 'send', J, "        if (run.priv && !root) fd.append('private', '1');\n", ""),
    ('post-journal-on', 'send', J, "        if (journalOnFlag() !== null) fd.append('journal_on', String(journalOnFlag()));\n        fd.append('attachment', it.file, it.file.name);", "        fd.append('attachment', it.file, it.file.name);"),
    ('post-no-name', 'send', J, "        fd.append('file_name', it.file.name);\n        if (P.journalDocAppend) P.journalDocAppend(fd, it.el);", "        if (P.journalDocAppend) P.journalDocAppend(fd, it.el);"),
    ('post-no-type', 'send', J, "        if (P.journalDocAppend) P.journalDocAppend(fd, it.el);\n        up =", "        up ="),
    # ---- the answers
    ('answer-error-as-added', 'send', J, "if (!resp || resp.status !== 'success') { no(", "if (!resp) { no("),
    ('answer-error-goes-on', 'send', J, "|| 'The file could not be added.', true); return; }", "|| 'The file could not be added.'); return; }"),
    ('answer-cut-as-a-refusal', 'send', J, "if (up && up.cancelled()) { run.why = 'cut';", "if (false) { run.why = 'cut';"),
    ('answer-signed-out-as-a-refusal', 'send', J, "            if (signedOut(xhr)) { run.why = 'out'; run.stop = true; on('wait'); return; }\n            if (shared && tries < 3)", "            if (shared && tries < 3)"),
    ('answer-limit-goes-on', 'send', J, "/^(?:cap|private_cap|busy)$/.test(code) || ", ""),
    ('answer-no-access-goes-on', 'send', J, "s === 401 || s === 403 || ", ""),
    ('answer-server-errors-go-on', 'send', J, "(s >= 500 && ++run.bad500 > 1)", "false"),
    ('answer-first-server-error-stops', 'send', J, "(s >= 500 && ++run.bad500 > 1)", "s >= 500"),
    ('answer-refused-stops-the-rest', 'send', J, "if (stop) run.stop = true; on('no'); };", "run.stop = true; on('no'); };"),
    ('answer-type-list-of-before', 'send', J, "if (code === 'doc_type') { flTypesNow(j.types); a.items.forEach(faDoc); it.field", "if (code === 'doc_type') { it.field"),
    ('answer-box-not-shown', 'send', J, "        if (last) flFieldFocus(last.el, last.field);\n        else if", "        if"),
    ('noanswer-as-a-refusal', 'send', J, "            if (noAnswer(xhr, st)) {   // it may be there all the same: looked for,", "            if (false) {   // it may be there all the same: looked for,"),
    ('noanswer-older-one-taken', 'send', J, "        notesCache.forEach(function (n) { if (n) run.known[String(n.ID)] = 1; });\n        status('');", "        status('');"),
    ('noanswer-own-one-taken', 'send', J, "        if (id) run.known[String(id)] = a.mine[String(id)] = 1;\n        (resp.mention_results", "        (resp.mention_results"),
    ('noanswer-goes-on', 'send', J, "once more first.' : unsure, true);", "once more first.' : unsure);"),
    # ---- the one note of a row of Shared notes
    ('shared-as-any-row', 'send', J, "if (shared && root === undefined) {", "if (false) {"),
    ('shared-written-meanwhile', 'send', J, "if (s === 409 && j.conflict && j.current && j.current.ID) {", "if (false) {"),
    ('shared-deleted-meanwhile', 'send', J, "if (s === 404 && code === 'parent_gone') { faPost(a, it, tries + 1); return; }", ""),
    ('shared-for-ever', 'send', J, "if (shared && tries < 3) {", "if (shared && tries < 9) {"),
    ('shared-signed-out', 'send', J, "if (signedOut(xhr)) { run.why = 'out'; run.stop = true; on('wait'); } else no('The note of its row", "if (true) no('The note of its row"),
    ('shared-unread-goes-on', 'send', J, "so the file was not sent. Try again in a moment.', true);", "so the file was not sent. Try again in a moment.');"),
    # ---- stopped, taken out, put in
    ('stop-goes-on', 'send', J, "if (faMore(a.run)) a.run.stop = true;", ""),
    ('stop-waiting-ones-stay-shut', 'send', J, "if (it.state !== 'wait') return; it.state = ''; if (it.lost) faErr(it, it.why); });", "if (it.state !== 'wait') return; if (it.lost) faErr(it, it.why); });"),
    ('stop-beside-the-bar', 'send', J, "stop.style.visibility = run && run.todo.length < 2 && !faMore(run) ? 'hidden' : '';", ""),
    ('stop-rest-unsaid', 'send', J, "if (rest && run.why !== 'out') { msg +=", "if (false) { msg +="),
    ('out-meanwhile-still-sent', 'send', J, "if (a.run && a.run.todo.indexOf(it) >= a.run.at) a.run.todo.splice(a.run.todo.indexOf(it), 1);", ""),
    ('out-button-goes-keyboard-lost', 'send', J, "if (held && (!at.offsetWidth || at.style.visibility === 'hidden')) go.focus({ preventScroll: true });", ""),
    # ---- the end
    ('end-list-not-read', 'send', J, "function faRead(rows) { loadNotes(false); if (rows)", "function faRead(rows) { if (rows)"),
    ('end-rows-untold', 'send', J, "{ loadNotes(false); if (rows) rowNotesChanged(); if", "{ loadNotes(false); if"),
    ('end-rows-told-for-nothing', 'send', J, "{ loadNotes(false); if (rows) rowNotesChanged(); if", "{ loadNotes(false); rowNotesChanged(); if"),
    ('end-emails-unsaid', 'send', J, "if (r.emailed) run.mail[r.user] = 1;", ""),
    ('end-not-on-the-list-unsaid', 'send', J, "if (!r.authorized) run.un[r.user] = 1; });", "});"),
    ('end-row-unsaid', 'send', J, "(run.got[0].row ? ' to the row ' + esc(run.got[0].row.head) : '')", "''"),
    ('end-name-as-markup', 'send', J, "one = function (it) { return '\\u201c' + esc(it.file.name) + '\\u201d'; };", "one = function (it) { return '\\u201c' + it.file.name + '\\u201d'; };"),
    ('end-keyboard-lost', 'send', J, "if (_fa !== a) { on = document.getElementById('jfAddBtn'); if (on) on.focus({ preventScroll: true }); return; }", "if (_fa !== a) return;"),
    ('end-keyboard-taken', 'send', J, "        if (!held) return;\n        if (_fa !== a)", "        if (_fa !== a)"),
    ('end-toast-without-the-reason', 'send', J, "alone += ' ' + not + esc(no[0].why); }", "alone += ' ' + not + 'the reason is under it.'; }"),
    ('end-opened-meanwhile', 'send', J, "status(a.run ? 'Files are being added: see the Files tab.' : faStill(a), 'info');", "status(faStill(a), 'info');"),
    ('end-toast-of-a-run', 'send', J, "if (a.told || _fa !== a || a.run || typeof", "if (a.told || _fa !== a || typeof"),
    # ---- the file being sent, kept in sight
    ('sight-first-left', 'send', J, "follow = !last || faSeen(a, last);", "follow = !!last && faSeen(a, last);"),
    ('sight-not-followed', 'send', J, "if (follow && a.el.isConnected) faShow(it);", ""),
    ('sight-dragged-back', 'send', J, "follow = !last || faSeen(a, last);", "follow = true;"),
    ('sight-dragged-back-late', 'send', J, "if (it.state === 'send' && faSeen(a, it)) faShow(it);", "if (it.state === 'send') faShow(it);"),
    ('sight-bar-under-the-foot', 'send', J, "if (it.state === 'send' && faSeen(a, it)) faShow(it);", ""),
    ('sight-bar-of-a-tall-one', 'send', J, "[it.el, it.el.querySelector('.pnb-upbar'), faBox(it, 'jf-a-err')].forEach", "[it.el, faBox(it, 'jf-a-err')].forEach"),
    ('sight-end-in-the-middle-of-the-list', 'send', J, "        if (top && !_fa) $('#journalFilesBody').scrollTop(0);", "        "),
    ('sight-end-pulled-back-up', 'send', J, "if (top && !_fa) $('#journalFilesBody').scrollTop(0);", "if (!_fa) $('#journalFilesBody').scrollTop(0);"),
    ('sight-refused-without-its-name', 'send', J, "if (run.no.length) faShow(last || run.no[0]);", "if (run.no.length) faBox(last || run.no[0], 'jf-a-err').scrollIntoView({ block: 'nearest' });"),
    ('sight-refused-left', 'send', J, "if (run.no.length) faShow(last || run.no[0]);", ""),
    ('sight-why-under-the-foot', 'send', J, "[it.el, it.el.querySelector('.pnb-upbar'), faBox(it, 'jf-a-err')].forEach", "[it.el, it.el.querySelector('.pnb-upbar')].forEach"),
    ('sight-foot-not-measured', 'send', C, "calc(var(--jf-a-foot, 54px) + 8px)", "0px"),
    ('look-list-over-its-box', 'form', J, "Math.max(84, Math.min(290, b.clientHeight - (parseFloat(b.style.getPropertyValue('--jf-top-h')) || 0) - x.offsetHeight - 12))", "290"),
    ('look-list-shown-before-its-height', 'form', J, "        if (b) ul.style.maxHeight = Math.max(", "        ul.hidden = false;\n        if (b) ul.style.maxHeight = Math.max("),
    # ---- the names of many files at once
    ('names-a-pass-each', 'rows', A, "else if (x.wait) x.wait.push(me);", ""),
    ('names-told-though-stopped', 'rows', A, "return function () { clearTimeout(me.t); me.then = function () { }; };", "return function () { clearTimeout(me.t); };"),
    ('names-stopped-too-late', 'rows', A, "return function () { clearTimeout(me.t); me.then = function () { }; };", "return function () { };"),
    ('names-first-only', 'rows', A, "x.wait = null; w.forEach(tell);", "x.wait = null; tell(w[0]);"),
    ('rows-white-space', 'rows', A, "/[<&@]|[^\\S ]|  |^ | $/.test(v)", "/[<&@]/.test(v)"),
    ('rows-white-space-odd', 'rows', A, "/[<&@]|[^\\S ]|  |^ | $/.test(v)", "/[<&@]|  |^ | $/.test(v)"),
    ('rows-white-space-ends', 'rows', A, "/[<&@]|[^\\S ]|  |^ | $/.test(v)", "/[<&@]|[^\\S ]|  /.test(v)"),
    # ---- what must never go wrong (client_addsafe_tests.js): Private, a type or a day nobody picked, a file there twice, a large one, pasting
    ('rows-dot-as-a-word', 'rows', A, "ws = _pnbFold(q).split(/[\\s\\u00b7]+/)", "ws = _pnbFold(q).split(/\\s+/)"),
    ('add-twice-unsaid', 'form', J, "        if (had.length) now.push(", "        if (false) now.push("),
    ('safe-private-open-while-they-go', 'safe', J, "        $(a.el).find('.jf-a-private').prop('disabled', !!run);", ""),
    ('safe-sent-before-the-list', 'safe', J, "        if (_listRid !== String(reportId())) {   // whether a note", "        if (false) {   // whether a note"),
    ('safe-list-not-asked-again', 'safe', J, "            if (_listBad) loadNotes(false);\n            return;\n        }\n        if (P.journalPrivate", "            return;\n        }\n        if (P.journalPrivate"),
    ('safe-list-asked-twice', 'safe', J, "            if (_listBad) loadNotes(false);\n            return;\n        }\n        if (P.journalPrivate", "            loadNotes(false);\n            return;\n        }\n        if (P.journalPrivate"),
    ('safe-unread-words-stay', 'safe', J, "        if (a.unread && _listRid === String(reportId())) { a.unread = false; faNo([]); }\n", ""),
    ('safe-box-not-made-late', 'safe', J, "        if (P.journalPrivate && P.journalPrivate.ready() && !a.el.querySelector('.jf-a-private')) faPlace();", ""),
    ('safe-ticked-box-taken', 'safe', J, "} else if (!ready && !faPriv(a)) $t.remove();", "} else if (!ready) $t.remove();"),
    ('safe-empty-box-stays', 'safe', J, "} else if (!ready && !faPriv(a)) $t.remove();", "}"),
    ('safe-box-in-a-run-as-it-was-left', 'safe', J, "((a.run ? a.run.priv : JP.pref && JP.pref()) ? ' checked' : '')", "(JP.pref && JP.pref() ? ' checked' : '')"),
    ('safe-type-by-its-place', 'safe', J, "if (!type && opt) to.selectedIndex = opt.index;", "if (!type && opt) to.selectedIndex = faBox(src, 'journal-doc-type').selectedIndex;"),
    ('safe-off-type-unsaid', 'safe', J, "        if (off) faErr(src, 'Its type", "        if (false) faErr(src, 'Its type"),
    ('safe-off-type-wipes', 'safe', J, "if (!type && opt) to.selectedIndex = opt.index; else if (!type) off = true;", "if (!type) { to.selectedIndex = opt ? opt.index : 0; off = !opt; }"),
    ('safe-given-type-forgotten', 'safe', J, "type: !row || opt ? s.type : g.type,", "type: s.type,"),
    ('safe-half-day-wiped', 'safe', J, "date = mine('date') || half('journal-doc-date')", "date = mine('date')"),
    ('safe-half-expiry-wiped', 'safe', J, "mine('exp')) || half('journal-doc-exp');", "mine('exp'));"),
    ('safe-half-day-given-on', 'safe', J, "        if (w) { faErr(src, w.message); D.enter(w.el); return; }", ""),
    ('safe-not-looked-for-first', 'lost', J, "        if (it.lost) {\n            faSeek(", "        if (false) {\n            faSeek("),
    ('safe-changed-taken-for-it', 'lost', J, "if (how === 'saved' && like) faGot(", "if (how === 'saved') faGot("),
    ('safe-changed-words-unseen', 'lost', J, "return JSON.stringify([v.note, v.row, v.type, v.date, v.exp, a.run.priv]);", "return JSON.stringify([v.row, v.type, v.date, v.exp, a.run.priv]);"),
    ('safe-changed-row-unseen', 'lost', J, "return JSON.stringify([v.note, v.row, v.type, v.date, v.exp, a.run.priv]);", "return JSON.stringify([v.note, v.type, v.date, v.exp, a.run.priv]);"),
    ('safe-changed-type-unseen', 'lost', J, "return JSON.stringify([v.note, v.row, v.type, v.date, v.exp, a.run.priv]);", "return JSON.stringify([v.note, v.row, v.date, v.exp, a.run.priv]);"),
    ('safe-changed-day-unseen', 'lost', J, "return JSON.stringify([v.note, v.row, v.type, v.date, v.exp, a.run.priv]);", "return JSON.stringify([v.note, v.row, v.type, v.exp, a.run.priv]);"),
    ('safe-changed-expiry-unseen', 'lost', J, "return JSON.stringify([v.note, v.row, v.type, v.date, v.exp, a.run.priv]);", "return JSON.stringify([v.note, v.row, v.type, v.date, a.run.priv]);"),
    ('safe-changed-private-unseen', 'lost', J, "return JSON.stringify([v.note, v.row, v.type, v.date, v.exp, a.run.priv]);", "return JSON.stringify([v.note, v.row, v.type, v.date, v.exp]);"),
    ('safe-sent-on-a-guess', 'lost', J, "then(how === 'saved' || how === 'not' ? how : 'unsure', n);", "then(how, n);"),
    ('safe-stop-ignored-while-looking', 'lost', J, "                if (how === 'not' && run.stop) { on('wait'); return; }", ""),
    ('safe-stop-forgets-it-was-lost', 'lost', J, "if (how === 'not' && run.stop) { on('wait'); return; }", "if (how === 'not' && run.stop) { it.lost = null; on('wait'); return; }"),
    ('safe-twin-taken-for-it', 'lost', J, "$.extend({}, l.known, a.mine)", "l.known"),
    ('safe-list-not-read-after-a-loss', 'lost', J, "            if (how !== 'saved') a.run.look = true;", ""),
    ('safe-list-not-read-when-it-is-there', 'lost', J, "run.look = it.there = it.was = true;", "it.there = true;"),
    ('safe-there-called-not-added', 'lost', J, "run.look = it.there = it.was = true;", "run.look = true;"),
    ('safe-looking-words-wiped', 'lost', J, "(it.seek ? 'No answer came back. Looking whether it was added\\u2026' + (it.seek === 'again' && faLarge(it) ? ' This can take two minutes for a large file.' : '') : '')", "''"),
    ('safe-lost-called-not-added', 'lost', J, "var lost = run.no.filter(function (it) { return it.lost; })[0]", "var lost = null"),
    ('safe-signed-out-as-no-answer', 'lost', J, "            if (how === 'out') { a.run.why = 'out'; a.run.stop = true; it.state = 'wait'; faNext(a); return; }", ""),
    ('safe-big-refused-stops', 'safe', J, "(code === 'upload' && !s)", "code === 'upload'"),
    ('safe-big-not-through-goes-on', 'safe', J, "(code === 'upload' && !s) || ", ""),
    ('safe-bar-lost', 'safe', J, " if (a.run && a.run.up) a.run.up.say('');", ""),
    ('safe-left-out-still-counted', 'safe', J, "        if (a.run && a.run.no.indexOf(it) >= 0) a.run.no.splice(a.run.no.indexOf(it), 1);", ""),
    ('safe-badge-unread', 'safe', J, "if (rows) rowNotesChanged(); if (P.refreshJournalBadge) P.refreshJournalBadge(); }", "if (rows) rowNotesChanged(); }"),
    ('safe-badge-for-nothing', 'safe', J, "        if (here && (n || run.look)) faRead(run.rows);", "        if (here) faRead(run.rows);"),
    ('safe-paste-not-on-the-tab', 'safe', J, "            if (!nv) { faAdd(fs); return; }", "            if (!nv) return;"),
    ('safe-paste-taken-twice', 'safe', J, "            if (e.isDefaultPrevented() || !P.journalPastedFiles", "            if (!P.journalPastedFiles"),
    # the file without an answer: which one it is, and what is said of it (the second look of the review, 2026-12-26)
    ('lost-fits-not-asked', 'lost', J, " && (!sent.fits || (!!x && sent.fits(x)))", ""),
    ('lost-on-any-row', 'lost', J, "return (reply || String(n.ROW_KEY == null ? '' : n.ROW_KEY) === String(key)) && (x ===", "return (x ==="),
    ('lost-reply-by-its-row', 'lost', J, "return (reply || String(n.ROW_KEY == null", "return (String(n.ROW_KEY == null"),
    ('lost-any-name', 'lost', J, " && (x === bare(own.replace(end, '')) || x === all || (x.length > 50 && all.indexOf(x) === 0));", ";"),
    ('lost-name-kept-without-its-end', 'lost', J, "(x === bare(own.replace(end, '')) || x === all ||", "(x === bare(own.replace(end, '')) ||"),
    ('lost-name-with-its-end', 'lost', J, "(x === bare(own.replace(end, '')) || x === all ||", "(x === all ||"),
    ('lost-name-dots-at-its-end', 'lost', J, "own = String(name || '').replace(/[.\\s]+$/, '')", "own = String(name || '')"),
    ('lost-name-cut', 'lost', J, " || (x.length > 50 && all.indexOf(x) === 0)", ""),
    ('lost-name-begins-alike', 'lost', J, "(x.length > 50 && all.indexOf(x) === 0)", "(all.indexOf(x) === 0)"),
    ('lost-name-signs', 'lost', J, "return s.replace(/[^\\p{L}\\p{N}]+/gu, '');", "return s;"),
    ('lost-name-our-letters-only', 'lost', J, "return s.replace(/[^\\p{L}\\p{N}]+/gu, '');", "return s.replace(/[^A-Za-z0-9]+/g, '');"),
    ('lost-in-the-first-report', 'lost', J, "    function faHere(a) { a.items.forEach(", "    function faHere(a) { [].forEach("),
    ('lost-cancel-says-not-added', 'lost', J, "' taken out of the form' + faNot(a, ', not added') + '.", "' taken out of the form' + ', not added' + '."),
    ('lost-cancel-list-as-it-was', 'lost', J, "        if (faLost(a)) faRead(", "        if (false) faRead("),
    ('lost-still-says-not-added', 'lost', J, "faNot(a, ', not added yet')", "', not added yet'"),
    ('lost-of-which-unsaid', 'lost', J, "(a.items.length === 1 ? 'it' : n > 2 ? n + ' of them' : l.join(' and '))", "'it'"),
    ('lost-signed-out-says-nothing-added', 'lost', J, "        open = !!faLost(a);", "        open = false;"),
    ('lost-called-not-sent', 'lost', J, "rest[0].lost ? one(rest[0]) + ' was not sent again.' : ", ""),
    ('walk-cancel-says-not-added', 'walk', J, "' taken out of the form' + faNot(a, ', not added') + '.", "' taken out of the form' + ', not added' + '."),
    ('there-called-not-added-by-cancel', 'lost', J, "return a.items.some(function (it) { return it.was; }) ? '' : not;", "return not;"),
    ('there-forgotten-at-the-next-add', 'lost', J, "return it.was; }) ? '' : not;", "return it.there; }) ? '' : not;"),
    # ---- (the third look at it, 2026-12-26) still at it, a copy of the report, two of them, and what is said meanwhile
    ('still-not-waited', 'lost', J, "&& !a.run.stop && Date.now() < l.till) setTimeout(", "&& false) setTimeout("),
    ('still-large-as-small', 'lost', J, "(faLarge(it) ? 150 : 10)", "10"),
    ('still-small-as-large', 'lost', J, "(faLarge(it) ? 150 : 10)", "150"),
    ('still-stop-ignored', 'lost', J, "&& !a.run.stop && Date.now() < l.till) setTimeout(function () { if (a.run.stop) end(); else faSeek(a, it, when, then); }, 2000);", "&& Date.now() < l.till) setTimeout(function () { faSeek(a, it, when, then); }, 2000);"),
    ('lost-copy-words-stay', 'lost', J, "        if (!a.run) faHere(a);\n", ""),
    ('lost-copy-made-meanwhile', 'lost', J, "   // (its rows said so since)\n        faHere(a);\n", "   // (its rows said so since)\n"),
    ('lost-copy-while-looked-for', 'lost', J, "        if (!a.run) faHere(a);\n", "        faHere(a);\n"),
    ('lost-two-one-named', 'lost', J, ": l.join(' and ')) + ', so '", ": l[0]) + ', so '"),
    ('lost-many-all-named', 'lost', J, "n > 2 ? n + ' of them' : l.join(", "l.join("),
    ('lost-words-wiped-by-another', 'lost', J, "wrong[i].msg : bad && it.lost ? it.why : '');", "wrong[i].msg : '');"),
    ('lost-words-gone-after-stop', 'lost', J, "it.state = ''; if (it.lost) faErr(it, it.why); });", "it.state = ''; });"),
    ('lost-cancel-rows-untold', 'lost', J, "faRead(a.items.some(function (it) { return it.lost && it.lost.row; }));", "faRead(false);"),
    ('lost-cancel-rows-for-nothing', 'lost', J, "faRead(a.items.some(function (it) { return it.lost && it.lost.row; }));", "faRead(true);"),
    ('lost-out-rows-untold', 'lost', J, "if (!a.run) faRead(it.lost.row);", "if (!a.run) faRead(false);"),
    ('lost-out-rows-for-nothing', 'lost', J, "if (!a.run) faRead(it.lost.row);", "if (!a.run) faRead(true);"),
    ('lost-out-in-a-run-rows-untold', 'lost', J, "a.run.look = true; if (it.lost.row) a.run.rows = true; }", "a.run.look = true; }"),
    ('lost-off-its-row-since', 'lost', J, "if (row || wasRow) run.rows = true;", "if (row) run.rows = true;"),
    ('there-for-everyone-unsaid', 'lost', J, "open = run.priv && String(n.IS_PRIVATE) !== '1';", "open = false;"),
    ('there-private-called-open', 'lost', J, "open = run.priv && String(n.IS_PRIVATE) !== '1';", "open = run.priv;"),
    ('there-open-as-it-was-meant', 'lost', J, "open = run.priv && String(n.IS_PRIVATE) !== '1';", "open = String(n.IS_PRIVATE) !== '1';"),
    ('already-words-stay', 'lost', J, "    function faLess(a) { if (a.now) faNo(a.no); }", "    function faLess(a) { }"),
    ('already-goes-with-the-refused', 'lost', J, "    function faLess(a) { if (a.now) faNo(a.no); }", "    function faLess(a) { if (a.now) faNo([]); }"),
    ('already-words-stay-at-the-end', 'lost', J, "        if (n) faLess(a);\n", ""),
    ('unread-words-take-the-others', 'safe', J, "        a.unread = false;\n        faNo(no, now);", "        faNo(no, now);"),
    ('still-stop-looks-once-more', 'lost', J, "setTimeout(function () { if (a.run.stop) end(); else faSeek(a, it, when, then); }, 2000);", "setTimeout(function () { faSeek(a, it, when, then); }, 2000);"),
    ('still-large-unsaid', 'lost', J, "(it.seek === 'again' && faLarge(it) ? ' This can take two minutes for a large file.' : '')", "''"),
    ('still-large-said-of-all', 'lost', J, "(it.seek === 'again' && faLarge(it) ? ' This", "(it.seek === 'again' ? ' This"),
    ('still-large-said-too-soon', 'lost', J, "(it.seek === 'again' && faLarge(it) ? ' This", "(faLarge(it) ? ' This"),
    ('there-what-to-do-unsaid', 'lost', J, ". Leave it out, unless you want it there a second time.');", ".');"),
    ('words-stay-for-good', 'form', J, "if (!_fa) return; faNo([]); _fa.el.querySelector", "if (!_fa) return; _fa.el.querySelector"),
    ('words-put-away-keyboard-lost', 'form', J, "faNo([]); _fa.el.querySelector('.jf-a-go').focus({ preventScroll: true }); });", "faNo([]); });"),
    ('words-gone-their-x-stays', 'form', C, ".jf-body .jf-a-foot > .jf-a-no[hidden] + .jf-a-no-x.jf-a-no-x { display: none; }\n", ""),
    ('words-their-x-under-them', 'form', C, ".jf-a-no { flex: 1 1 calc(100% - 37px);", ".jf-a-no { flex: 1 1 100%;"),
    ('words-their-x-elsewhere-on-a-phone', 'form', C, "    .jf-body .jf-a-foot > .jf-a-no-x.jf-a-no-x { order: -2; }\n", ""),
    ('lost-toast-says-add', 'lost', J, "(faLost(a) ? 'look' : 'add '", "(false ? 'look' : 'add '"),
    ('lost-out-says-left-out', 'lost', J, "        if (!it.lost) flSay(it.file.name + ' is left out.');", "        if (true) flSay(it.file.name + ' is left out.');"),
    ('lost-out-list-as-it-was', 'lost', J, "            if (!a.run) faRead(it.lost.row); else {", "            if (a.run) {"),
    ('lost-out-list-as-it-was-at-the-end', 'lost', J, " else { a.run.look = true; if (it.lost.row) a.run.rows = true; }", ""),
    ('there-its-row-unmarked', 'lost', J, " if (row || wasRow) run.rows = true;", ""),
    ('there-button-untold', 'lost', J, "        if (here && (n || run.look)) faRead(run.rows);", "        if (here && n) faRead(run.rows);"),
    ('there-called-not-added', 'lost', J, "(no.some(function (it) { return it.there; }) ? ' files are still in the form: ' : ' files were not added: ')", "' files were not added: '"),
    ('stop-not-while-looked-for', 'lost', J, " || (!!it && it.seek === 'again')", ""),
    ('stop-offered-for-nothing', 'lost', J, " || (!!it && it.seek === 'again')", " || (!!it && !!it.seek)"),
    ('stop-stays-as-it-goes', 'lost', J, "else { faPaint(); faPost(a, it, 0); }", "else faPost(a, it, 0);"),
    ('stop-gone-with-the-keyboard', 'lost', J, "(!at.offsetWidth || at.style.visibility === 'hidden')", "!at.offsetWidth"),
    ('words-out-of-sight', 'safe', J, "a.el.querySelector('.jf-a-no').scrollIntoView({ block: 'nearest' }); return; }   // the form can be out of sight", "return; }"),
    ('words-foot-not-measured', 'safe', J, "        p.hidden = !all.length; p.innerHTML = all.map(esc).join('<br>');\n        faFoot(a);", "        p.hidden = !all.length; p.innerHTML = all.map(esc).join('<br>');"),
    ('words-every-one-named', 'safe', J, "        if (no.length > 4) no = no.slice(0, 3).concat((no.length - 3) + ' more files cannot be added either.');\n", ""),
    ('words-kinds-each-time', 'safe', J, "            if (at > 0) { kinds = why.slice(at + 1); why = why.slice(0, at); }", "            "),
    ('words-kinds-unsaid', 'safe', J, "        if (kinds) no.push(kinds);\n", ""),
    ('words-over-the-files', 'form', C, "max-height: min(136px, 20vh); margin: 0; overflow-y: auto;", "margin: 0; overflow-y: auto;"),
    ('words-cut-off', 'form', C, "max-height: min(136px, 20vh); margin: 0; overflow-y: auto;", "max-height: min(136px, 20vh); margin: 0; overflow-y: hidden;"),
    ('words-over-the-files-in-a-low-window', 'form', C, "max-height: min(102px, 20vh);", "max-height: 102px;"),
    ('words-over-the-files-on-a-phone', 'form', C, "    .jf-a-no { order: -2; max-height: min(102px, 20vh); }\n", "    .jf-a-no { order: -2; }\n"),
    ('words-beside-the-buttons', 'form', C, ".jf-a-no { flex: 1 1 calc(100% - 37px);", ".jf-a-no { flex: 0 1 auto;"),
    ('words-between-the-buttons-on-a-phone', 'form', C, "    .jf-a-no { order: -2; max-height: min(102px, 20vh); }\n", "    .jf-a-no { max-height: min(102px, 20vh); }\n"),
    ('safe-paste-on-another-tab', 'safe', J, "!tab || tab.hidden || !tab.offsetWidth ||", "!tab ||"),
    ('safe-paste-with-the-panel-closed', 'safe', J, "!tab || tab.hidden || !tab.offsetWidth ||", "!tab || tab.hidden ||"),
    ('safe-paste-from-the-page-behind', 'safe', J, " || (at && at !== document.body && !$(at).closest('#journalLightbox').length)) return;", ") return;"),
    ('safe-paste-by-the-cursor', 'safe', J, "            var at = document.activeElement, tab = document.getElementById('journalTabFiles'), fs, nv, dt;", "            var at = e.target, tab = document.getElementById('journalTabFiles'), fs, nv, dt;"),
    ('safe-paste-left-to-the-browser', 'safe', J, "            if (!fs.length) return;\n            e.preventDefault();\n", "            if (!fs.length) return;\n"),
    ('safe-paste-not-as-a-version', 'safe', J, "            nv = $(at).closest('.jf-nvform').find('.jf-nv-file:enabled')[0];", "            nv = null;"),
    ('safe-paste-second-version-unsaid', 'safe', J, "            if (fs.length > 1 && window.show_text)", "            if (false)"),
    ('safe-paste-text-ignored', 'safe', A, "if (txt && !fs.every(function (f) { return f.name && txt.indexOf(f.name) >= 0; })) return [];", ""),
    ('safe-paste-their-names-as-text', 'safe', A, "if (txt && !fs.every(function (f) { return f.name && txt.indexOf(f.name) >= 0; })) return [];", "if (txt) return [];"),
    ('safe-paste-names-typed-in-a-note', 'safe', A, "if ((!txt || $el.closest('.jf-add').length) && journalAttachPasted(el, cd)) return;", "if (!txt && journalAttachPasted(el, cd)) return;"),
    ('safe-paste-the-first-only', 'safe', A, "if (all.length) window.Penumbra.journalFilesAdd(all);", "if (all.length) window.Penumbra.journalFilesAdd([all[0]]);"),
    ('safe-paste-image-without-a-name', 'safe', A, "return fs.map(journalPastedName);", "return fs;"),
    # ---- what the reader who does anything in any order must see too
    ('walk-all-at-once', 'walk', J, "        faPaint();\n        faPost(a, it, 0);", "        faPaint();\n        faPost(a, it, 0);\n        if (run.at < run.todo.length) faNext(a);"),
    ('walk-stopped-ones-stay-shut', 'walk', J, "if (it.state !== 'wait') return; it.state = ''; if (it.lost) faErr(it, it.why); });", "if (it.state !== 'wait') return; if (it.lost) faErr(it, it.why); });"),
    ('walk-left-out-still-sent', 'walk', J, "if (a.run && a.run.todo.indexOf(it) >= a.run.at) a.run.todo.splice(a.run.todo.indexOf(it), 1);", ""),
    ('walk-undo-left-in-the-line', 'walk', J, " if ($('#journalStatusLine .jf-a-undo').length) status('');", ""),
    ('walk-sent-twice', 'walk', J, "            if (noAnswer(xhr, st)) {   // it may be there all the same: looked for,", "            if (false) {   // it may be there all the same: looked for,"),
    ('walk-form-lost', 'walk', J, "if (a.el.parentNode !== slot) { slot.appendChild(a.el); if", "if (a.el.parentNode !== slot) { if"),
    ('walk-not-private', 'walk', J, "        if (run.priv && !root) fd.append('private', '1');\n", ""),
    ('walk-row-gone', 'walk', J, "now = (now && now.post) || (row && row.post);", "now = now ? now.post : row ? { row_key: '', key_cols: '', row_snapshot: '' } : null;"),
    ('walk-lost-not-looked-for', 'walk', J, "        if (it.lost) {\n            faSeek(", "        if (false) {\n            faSeek("),
    ('walk-sent-on-a-guess', 'walk', J, "then(how === 'saved' || how === 'not' ? how : 'unsure', n);", "then(how, n);"),
    ('walk-half-days-wiped', 'walk', J, "date = mine('date') || half('journal-doc-date')", "date = mine('date')"),
    ('walk-private-open', 'walk', J, "        $(a.el).find('.jf-a-private').prop('disabled', !!run);", ""),
    ('walk-changed-taken-for-it', 'walk', J, "if (how === 'saved' && like) faGot(", "if (how === 'saved') faGot("),
]
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
BATCH = 6   # so many pages one after the other in one browser, each in a frame of its own: starting it is what takes the time
# (checks that wait in vain can use up a page's time: one that has red ones by then is red)
TELL = "<script>var TELLT = Date.now(), TELL = setInterval(function () { var o = document.getElementById('out').textContent; if (!/TOTAL pass=/.test(o) && NF && Date.now() - TELLT > 170000) o = RES.join('\\n') + '\\nTOTAL pass=' + NP + ' fail=' + NF; if (/TOTAL pass=/.test(o)) { clearInterval(TELL); parent.postMessage({ page: PAGE, out: o }, '*'); } }, 50);</script>"
FRAMES = """<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><pre id="out">running</pre><script>
var L = LIST, R = {}, i = -1, t = 0;
function next() { var f = document.querySelector('iframe'); if (f) f.remove(); clearTimeout(t); if (++i >= L.length) { document.getElementById('out').textContent = JSON.stringify(R); return; }
    f = document.createElement('iframe'); f.style.cssText = 'width:1364px;height:900px;border:0'; f.src = L[i]; document.body.appendChild(f); t = setTimeout(next, 1200000); }
window.addEventListener('message', function (e) { if (e.data && e.data.page === L[i]) { R[L[i]] = e.data.out; next(); } });
next();
</script></body></html>"""
def build(m, out):   # one page: the app's files with the break in them (m[3] None: none); '' or why it could not be made
    name, kind, rel, old, new = m
    d = tempfile.mkdtemp(prefix='pnbfam_')
    try:
        for f in COPY:
            os.makedirs(os.path.dirname(os.path.join(d, f)) or d, exist_ok=True); shutil.copyfile(os.path.join(APP, f), os.path.join(d, f))
        if old is not None:
            p = os.path.join(d, rel); b = open(p, 'rb').read()
            if b.count(b'\r\n') > b.count(b'\n') // 2: old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
            c = b.count(old.encode('utf-8'))
            if c != 1: return 'ANCHOR %d' % c
            open(p, 'wb').write(b.replace(old.encode('utf-8'), new.encode('utf-8')))
        r = subprocess.run([sys.executable, '-I', '-X', 'utf8', os.path.join(HERE, 'client_add.py'), '--app', d, '--page', out, '--tests', RUN[kind]], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300)
        if not os.path.isfile(out): return 'NO PAGE ' + (r.stdout + r.stderr)[-200:]
        s = open(out, encoding='utf-8').read()
        if kind == 'walk': s = s.replace('var BOOK = null, _aj1', 'window.FROM = 1; var BOOK = null, _aj1', 1)   # the first twelve readers: more take longer than a page has here
        open(out, 'w', encoding='utf-8').write(s.replace('</body>', TELL.replace('PAGE', json.dumps(os.path.basename(out))) + '</body>') if s.count('</body>') == 1 else s[:s.rindex('</body>')] + TELL.replace('PAGE', json.dumps(os.path.basename(out))) + '</body></html>')
        return ''
    finally:
        shutil.rmtree(d, ignore_errors=True)
def batch(ms):   # {name: (verdict, fails)}; a page that gave no total is missing
    d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbfab_')); res = {}
    try:
        names = {}
        for m in ms:
            why = build(m, os.path.join(d, m[0] + '.html'))
            if why: res[m[0]] = (why, '')
            else: names[m[0] + '.html'] = m[0]
        if names:
            q = os.path.join(d, 'all.html'); open(q, 'w', encoding='utf-8').write(FRAMES.replace('LIST', json.dumps(list(names))))
            r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'), '--window-size=1400,1000',
                                '--virtual-time-budget=%d' % (1210000 * len(names)), '--dump-dom', 'file:///' + q.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=7200)
            o = re.search(r'<pre id="out">(\{.*?\})</pre>', r.stdout, re.S)
            for page, out in (json.loads(html.unescape(o.group(1))) if o else {}).items():
                t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', out)
                res[names[page]] = ('KILLED' if int(t.group(2)) else 'SURVIVED', ' '.join(l.split('  ')[0][5:] for l in out.splitlines() if l.startswith('FAIL')) if int(t.group(2)) else t.group(1))
        return res
    finally:
        pnbserve.end(d)
def judged(ms):   # those without a total once more, each alone
    res = batch(ms)
    for m in ms:
        for _ in range(2):
            if m[0] in res: break
            res.update(batch([m]))
        res.setdefault(m[0], ('NO TOTAL', ''))
    return res
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    if '--anchors' in args:   # only: is each one's text there, once
        bad = 0
        for name, kind, rel, old, new in M:
            c = open(os.path.join(APP, rel), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n').count(old)
            if c != 1: bad += 1; print('%-34s ANCHOR %d' % (name, c), flush=True)
        print('anchors: %d of %d bad' % (bad, len(M)))
        sys.exit(1 if bad else 0)
    todo = [m for m in M if not args or m[0] in args]
    for kind, (v, n) in sorted(judged([(k, k, '', None, None) for k in sorted(set(m[1] for m in todo))]).items()):
        if v != 'SURVIVED':
            print('CONTROL (%s) is not GREEN: %s %s - nothing judged' % (kind, v, n[:300]), flush=True); sys.exit(2)
        print('control %s GREEN (%s checks)' % (kind, n), flush=True)
    k = 0
    with cf.ThreadPoolExecutor(LANES) as ex:
        for res in ex.map(judged, [todo[i:i + BATCH] for i in range(0, len(todo), BATCH)]):
            for name, (v, why) in res.items():
                k += v == 'KILLED'
                print('%-34s %-9s %s' % (name, v, ' '.join(why.split()[:5])), flush=True)
    print('killed %d of %d' % (k, len(todo)))
    sys.exit(0 if k == len(todo) else 1)
