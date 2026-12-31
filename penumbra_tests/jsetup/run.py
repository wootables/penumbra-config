# =============================================================================
# THE JOURNAL'S SETUP PANEL, suite "jsetup" (2026-12-24, jopts): View Options > Report Journal, the box in which a report's
# editors choose the row key, add the columns people fill in and turn on the row notes.
#
# The REAL main.js and js/penumbra_fields.js with every stylesheet and theme of the app, the panel in a copy of the console,
# on the pick list suite's page (its fixture and fake server: picklist\run.py's page builder, so that folder must be beside
# this one). A real mouse and real keys over CDP. What a click then does to the table is jrowfeat's, picklist's, pvnotes' and
# togglefix's to check; this one checks the panel itself.
#
#   py -3 run.py                                candidate = the live app
#   py -3 run.py --dir D                        a build laid out like the webroot; a file D lacks comes from the live app
#   py -3 run.py --scn a,b   --verbose   --shots DIR
#   py -3 run.py --firefox                      the same checks in the installed Firefox, headless (rowsave\page.py's client)
#   py -3 run.py --mutants | --mutant a,b       one thing broken at a time: exactly the checks named for it go red
#
# About 40 s, the planted breaks about two minutes (three pages at a time in one headless Edge), Firefox about 80 s (two of
# them, a page at a time in each: the keys go to the window in front). Writes to %TEMP% only.
# Needs Python 3 + websocket-client.
# =============================================================================
import base64, json, os, re, shutil, socket, subprocess, sys, tempfile, threading, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor
import websocket
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, '..', '_lib')); sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
args = sys.argv[1:]
def opt(n, d=None):
    if n in args: i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
def flag(n):
    if n in args: args.remove(n); return True
    return False
DIR, SCN, SHOTS, ONE = opt('--dir', APP), opt('--scn'), opt('--shots'), opt('--mutant')
ALLM, VERBOSE, FOX = flag('--mutants'), flag('--verbose'), flag('--firefox')
if args: raise SystemExit('unknown arguments: ' + ' '.join(args))
def f(rel):
    p = os.path.join(DIR, rel)
    return p if os.path.isfile(p) else os.path.join(APP, rel)
CSS1 = ['jquery-ui.css', 'codemirror.min.css', 'show-hint.css', 'foldgutter.css', 'main.css', 'penumbra_people.css', 'penumbra_idcard.css', 'penumbra_verified.css', 'penumbra_tiles.css', 'density.css']
CSS2 = ['search_builder.css', 'penumbra_presets.css', 'penumbra_dict.css', 'penumbra_colwidths.css', 'penumbra_grouplist.css', 'penumbra_groupcap.css', 'penumbra_cellsel.css', 'penumbra_cards.css',
        'penumbra_fields.css', 'penumbra_rowsave.css', 'penumbra_colmenu.css', 'penumbra_wsmenu.css', 'penumbra_aiprofile.css', 'penumbra_find.css', 'penumbra_railfade.css', 'penumbra_palette.css']
THEMES = 'default dark-blue graphite-brass light-sepia wolfpack wolfpack-dark midnight monochrome solarized-light solarized-dark forest neon-pulse tangerine amethyst gruvbox terminal matrix hello-kitty blueprint harbor ember bordeaux'.split()

# ---- planted breaks: name -> (file, old, new, scenarios, the checks that must go red: these and no others)
M, FJ, CSS, PAL = 'js/main.js', 'js/penumbra_fields.js', 'css/main.css', 'js/penumbra_palette.js'
MUTANTS = {
    'k-change': (M, "_jKeyOpen = this.getAttribute('aria-expanded') !== 'true';", "_jKeyOpen = false;", ['key'], ['KL-open', 'KL-twice']),
    'k-twice': (M, "            if (e.originalEvent && e.originalEvent.detail > 1) return;   // a double click's second: it closed what the first opened\n            _jKeyOpen =", "            _jKeyOpen =", ['key'], ['KL-twice']),
    'k-auto': (M, "(!cols.length || (_jKeyOpen === null ? !(v && (v.ok || v.reason === 'nodata')) : _jKeyOpen))", "(_jKeyOpen === null ? false : _jKeyOpen)", ['key'], ['KL-none', 'KL-shared']),
    'k-norows': (M, "!(v && (v.ok || v.reason === 'nodata'))", "!(v && v.ok)", ['run'], ['RN-empty']),
    'r-follow': (M, "            setupFollowsRun();\n            var real = false;", "            var real = false;", ['run'], ['RN-double', 'RN-columns', 'RN-typing', 'RN-focus', 'RN-marks']),
    'r-typing': (M, "                if (at && $(at).closest('.jrc-cols').length) { _jPanelLate = true; return; }\n", "", ['run'], ['RN-typing', 'RN-focus']),
    'r-late': (M, "function () { if (_jPanelLate) setupFollowsRun(); });", "function () { });", ['run'], ['RN-typing', 'RN-focus']),
    'r-chips': (M, "if (cols.length && cols.join('\\n') !== had.join('\\n')) {", "if (false) {", ['run'], ['RN-columns']),
    'k-lock': (M, "$('#journalRowCfgStep2').find('#journalAddToggleBtn, .journal-toggle-def-label", "$('#journalRowCfgStep2').find('.journal-toggle-def-label", ['key'], ['KL-untick', 'KL-none', 'KL-shared', 'KL-norows']),
    'k-over': (CSS, "#journalRowConfig #journalKeyPick:not([hidden]) + .jrc-line { grid-column: 2 / -1; grid-row: 2; }", "#journalRowConfig #journalKeyPick:not([hidden]) { grid-row: 2; }", ['key'], ['KL-still']),
    'k-bold': (CSS, "#journalRowConfig .journal-keycol-chip.is-checked {   /* not bold: a wider one moves the rest */\n", "#journalRowConfig .journal-keycol-chip.is-checked {   /* not bold: a wider one moves the rest */\n    font-weight: 600;\n", ['key'], ['KL-still']),
    'r-ends': (M, "        try { window.Penumbra.journalSetupFollows(); } catch (eJs)", "        try { } catch (eJs)", ['run'], ['RN-slow', 'RN-failed']),
    'r-marks': (M, "            if (!$note.length) return;\n            drawKeyRow(v);\n", "            if (!$note.length) return;\n            _jPanelRows = masterRowData;\n            drawKeyRow(v);\n", ['run'], ['RN-marks']),
    'm-asks': (M, "            if (fieldsMod() && fieldsMod().syncAdds) fieldsMod().syncAdds();", "", ['menu'], ['MN-asks']),
    'm-why': (M, "why: b.title,", "why: '',", ['menu'], ['MN-limits', 'MN-asks']),
    'm-off': (M, "if (!cm || typeof cm.openItems !== 'function') { $box.prop('hidden', !$box.prop('hidden')); return; }", "if (!cm || typeof cm.openItems !== 'function') return;", ['menu'], ['MN-off']),
    'm-nofields': (M, "b.hidden = !fieldsMod() && !/^journalAdd(?:Toggle|Notes)/.test(b.id);", "b.hidden = false;", ['menu'], ['MN-nofields']),
    'm-focus': (M, "{ focusEl: btn, kbd: true, noClear: true }", "{ kbd: false, noClear: true }", ['menu'], ['MN-keys']),
    'a-open': (FJ, "            _open[f.key] = 1;   // (jopts) its options are the next thing to set\n", "", ['add'], ['AD-open']),
    'a-foot': (CSS, "#journalRowConfig .jrc-foot:has(.journal-rowcfg-status:not(:empty)) > .journal-rowcfg-foot { display: none; }", "", ['add'], ['AD-foot']),
    'l-follow': (FJ, "        if (f) $('#journalFieldList .journal-field-def[data-key=\"' + cssq(fk) + '\"] > .journal-field-def-head > .jrc-facts').html(factsHtml(f));", "", ['lines'], ['LN-follow']),
    'l-kept': (FJ, "var open = !!(more && _open[f.key]),", "var open = false,", ['lines'], ['LN-kept']),
    'l-locked': (FJ, ".not('.journal-field-def-more').prop('disabled', lock)", ".prop('disabled', lock)", ['lines'], ['LN-locked']),
    'l-from': (FJ, "(p ? 'from the ' : 'copied from the ')", "'from the '", ['lines'], ['LN-from']),
    'l-save': (CSS, "#saveScriptsConfig :is(.journal-rowcfg-desc, .journal-rowcfg-foot, .journal-rowcfg-status) {", "#saveScriptsConfigX :is(.journal-rowcfg-desc, .journal-rowcfg-foot, .journal-rowcfg-status) {", ['lines'], ['LK-save']),
    # (2026-12-28, whowhen) Who and When, each column's own, and the row notes'
    'w-old': (M, "def = $.extend({}, d);\n                    if (on) def[prop]", "def = $.extend({}, d); if (!on) { delete def.who; delete def.when; }\n                    if (on) def[prop]", ['who'], ['WH-one', 'WH-back', 'WH-cells', 'WH-new', 'WH-undo', 'WH-undo-old', 'WH-rename', 'WH-saved']),
    'w-expand': (FJ, "        whoExpand();\n        var fk = $(this).closest", "        var fk = $(this).closest", ['who'], ['WH-undo-old']),
    'w-fields': (FJ, "        if (f.who) c.who = true;\n        if (f.when) c.when = true;\n        return c;", "        return c;", ['who'], ['WH-undo', 'WH-undo-old', 'WH-rename', 'WH-saved']),
    'w-save': (M, "|| _pnbWhoCols.every(function (d) { return !!(d && d.who && d.when); }));", ");", ['who'], ['WH-back']),
    'w-read': (M, "                        if (t.who) d.who = true;   // (2026-12-28, whowhen)\n", "", ['who'], ['WH-read', 'WH-names']),
    'w-names': (M, "            whoBoxNames($(this).closest('.journal-toggle-def'), defByKey(key));   // (whowhen)\n", "", ['who'], ['WH-rename']),
    'w-notes': (M, "if (!x || noteIsPrivate(x) || threadIsPrivate(notes, noteRootId(x))) continue;", "if (!x || noteIsPrivate(x)) continue;", ['whonotes'], ['NW-private', 'NW-bands', 'NW-filter', 'NW-find', 'NW-sums']),
    'w-says': (M, "        vb = whoOut(vb); va = whoOut(va);\n", "", ['who'], ['WH-says']),
    'w-find': (M, "            if (d.k === 'wn') return whoText(notesWhoMeta(rk), d.kind);   // (2026-12-28, whowhen)\n", "", ['whonotes'], ['NW-find']),
    'w-sums': (M, "            if (d.k === 'wn') return whoText(pasted ? null : notesWhoMeta(rk), d.kind);   // (2026-12-28, whowhen)\n", "", ['whonotes'], ['NW-sums']),
    'w-state': (M, "nw = /^__notes(?:__(\\w+))?$/i.exec((kind === 'BY' || kind === 'ON') ? m[2] : '');", "nw = null;", ['whonotes'], ['NW-state']),
    'w-taken': (FJ, "out.push('Notes', 'Last note by', 'Last note on');", "out.push('Notes');", ['whonotes'], ['NW-taken-off']),
    'l-place': (CSS, "#journalRowConfig .jrc-row > .jrc-facts { grid-area: 1 / 3; }\n", "", ['lines'], ['LN-icon']),
    'l-marks': (FJ, "' name\"' + NOPM + '>'", "' name\">'", ['lines'], ['LN-keepout']),
    'l-shut': (FJ, ", def + '.journal-field-opt-add', def + '.journal-field-def-more');", ", def + '.journal-field-opt-add');", ['move'], ['MV-shut']),
    'l-under': (FJ, "            if (a && list.contains(a) && /^(?:INPUT|SELECT)$/.test(a.tagName)) { renderSoon(); return; }", "            ", ['move'], ['MV-typing']),
    # (2026-12-28, ncols) the Notes lines: taken off and kept, brought back, named, up to four, before the journal table can have a second one
    'n-keep': (M, "if (ck && _jSavedNotes[ck] === undefined && !notesCountOf(ck)) {", "if (ck) {", ['notes3'], ['ND-kept', 'E-notes3']),
    'n-drop': (M, "if (ck && _jSavedNotes[ck] === undefined && !notesCountOf(ck)) {", "if (false) {", ['notes3'], ['ND-dropped', 'ND-none']),
    'n-undo': (M, "            if (u && u.def && !notesColBy(u.ck)) window._penumbraJournalNotesMore = more.slice(0, u.at)", "            if (false) window._penumbraJournalNotesMore = more.slice(0, u.at)", ['notes3'], ['ND-undo', 'E-notes3']),
    'n-old': (M, "list = notesColBy(ck).old.concat(was === undefined ? [] : [was])", "list = notesColBy(ck).old", ['notes2'], ['NC-old', 'E-notes2']),
    'n-last': (M, "if (last) { window._penumbraJournalRowNotes = false; window._penumbraJournalNotesFirstOff = false; }", "if (last) { window._penumbraJournalNotesFirstOff = false; }", ['notes', 'notes3'], ['NT-off', 'NT-undo', 'NT-back', 'NT-off2', 'ND-none', 'ND-one']),
    'n-one': (M, "return (!m || m.off) ? m : $.extend({}, m, { off: true }); });\n                window._penumbraJournalNotesFirstOff = true;", "return m; });", ['notes3'], ['ND-one']),
    'n-ready': (M, "if ((!c || c.key) && !_jColsReady) {", "if (false) {", ['noteready'], ['NR-ddl', 'NR-ask', 'NR-unsure', 'NR-since']),
    'n-firstready': (M, "if ((!c || c.key) && !_jColsReady) {", "if (!_jColsReady) {", ['noteready'], ['NR-first']),
    'n-four': (M, "var why = on >= PENUMBRA_NOTES_MAX ? ", "var why = false ? ", ['notes3'], ['ND-four']),
    'n-key': (M, "(on && !(v && v.ok)) ? 'A second Notes column needs the row key first.' : null;", "null;", ['notes'], ['NT-nokey2']),
    'n-held': (M, "if (!back || notesNameHeld(c.label, ck)) {", "if (!back) {", ['notes3'], ['ND-renamed', 'ND-none', 'E-notes3']),
    'n-facts': (M, "                $d.find('.jrc-facts').html(notesFactsHtml(c, i, v));\n", "", ['notes', 'notes2'], ['NT-says', 'NT-keyed', 'NC-own']),
    'n-open': (M, "            if (!back) _jNotesOpen[ck] = 1;   // what it is comes next to set\n", "", ['notes', 'notes2'], ['NT-new', 'NT-keyed', 'NC-add', 'E-notes2']),
    'n-undofocus': (M, "            $('#journalToggleStatus .journal-notes-undo').trigger('focus');\n", "", ['notes'], ['NT-off', 'NT-undo', 'E-notes']),
    'n-warn': (M, "if (tu !== 'NOTES' && noteNamed[tu]) msgs.push(", "if (false) msgs.push(", ['notes2'], ['NC-warned']),
    'n-data': (M, "if (dataCols[c.label.toUpperCase()]) msgs.push(", "if (false) msgs.push(", ['notes2'], ['NC-warned']),
    'n-live': (CSS, "#journalRowConfig .is-locked .jrc-cols > :not(#journalNotesDefs) :is(", "#journalRowConfig .is-locked .jrc-cols :is(", ['lines'], ['LN-notes']),
    'q-notes': (PAL, ".closest('.journal-field-def:not(.is-open), .journal-notes-def:not(.is-open)')", ".closest('.journal-field-def:not(.is-open)')", ['palette'], ['PA-notes']),
    'p-note': (M, "            // ...and the row key's note drops a stale \"saved with the key\" at once.\n            try { if ($('#journalKeyUniqueNote').length && keyCols())", "            // ...and the row key's note drops a stale \"saved with the key\" at once.\n            try { if (document.getElementById('journalKeyUniqueNote') && keyCols())", ['pop'], ['PO-saved']),
    'p-typing': (FJ, "    function inEditor() {\n        var list = $('#journalFieldList')[0], a = list && list.ownerDocument.activeElement;", "    function inEditor() {\n        var a = document.activeElement, list = document.getElementById('journalFieldList');", ['pop'], ['PO-typing']),
    'q-moved': (PAL, " || f.closest('label') || target) : target);", " || target) : target);", ['palette'], ['PA-moved']),
    'q-open': (PAL, "if (more) { click(more); }", "", ['palette'], ['PA-opens', 'PA-moved', 'PA-notes']),
    'q-words': (PAL, "'report journal', lab, cb,", "'journal row features', lab, cb,", ['palette'], ['PA-rows']),
    'v-line': (CSS, "grid-template-columns: 15px clamp(110px, 33%, 320px) minmax(0, 1fr) auto auto;", "grid-template-columns: 15px 560px minmax(0, 1fr) auto auto;", ['fit'], ['LK-lines', 'LK-fit']),
    'v-muted': (CSS, "#journalRowConfig .jrc-row:focus-within > .jrc-facts { color: color-mix(in srgb, var(--text-main, #333) 25%, var(--text-muted, #666)); }", "#journalRowConfig .jrc-row:focus-within > .jrc-facts { }", ['colours'], ['LK-contrast']),
    'v-touch': (CSS, "@media (hover: hover) {\n    #journalRowConfig .jrc-row:not(:hover, :focus-within) .jrc-in", "@media all {\n    #journalRowConfig .jrc-row:not(:hover, :focus-within) .jrc-in", ['touch'], ['LK-touch']),
}

O = lambda i, l, c='', **k: dict({'id': i, 'label': l, 'color': c}, **k)
KEY = ['PROTOCOL NO.', 'PROTOCOL TYPE']
T1 = [{'key': 'toggle1', 'label': 'Done'}]
STATUS = {'key': 'status', 'type': 'pick', 'label': 'Status', 'options': [O('o1', 'Not started', 'grey'), O('o2', 'In progress', 'blue'), O('o3', 'Done', 'green'), O('o4', 'Withdrawn', '', retired=True)]}
DUE = {'key': 'due', 'type': 'date', 'label': 'Due'}
NEXT = {'key': 'nextstep', 'type': 'text', 'label': 'Next step'}
REV = {'key': 'reviewer', 'type': 'lookup', 'label': 'Reviewer', 'source': "FACULTY.CONCAT(LNAME, ', ', FNAME):UNITY_ID", 'strict': False, 'fromPrompt': 'PI Name'}
ALL = {'journalKeyColumns': KEY, 'journalToggles': T1, 'journalFields': [STATUS, DUE, NEXT, REV], 'journalRowNotes': True, 'journalToggleWho': True}
NEW = {'journalKeyColumns': None, 'journalToggles': [], 'journalFields': [], 'journalRowNotes': False}

LOOK = r"""
<script>
/* the panel in a copy of the console: #admWrapper > #view-options-tab at the width asked for, over the page */
window.LOOKREADY = function () {
  if (window.__looked) return; window.__looked = true;
  var P = new URLSearchParams(location.search), w = parseInt(P.get('cw'), 10) || 851, adm = document.getElementById('admWrapper'), tab = document.getElementById('view-options-tab');
  adm.innerHTML = ''; adm.style.cssText = 'position:fixed;left:0;top:0;z-index:20000;display:block;margin:0;padding:0;border:0;width:' + w + 'px;height:' + window.innerHeight + 'px;overflow:auto;background:var(--bg-surface,#fff);';
  adm.appendChild(tab); tab.style.display = 'block'; tab.style.padding = '16px'; tab.style.boxSizing = 'border-box';
  document.querySelector('#view-options-tab .view-options-eu').style.display = 'none';
  document.getElementById('viewOptionJournal').checked = true;
  if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
};
/* a run's answer can come late (__queryWait, ms), or be an error (__queryFail); so can that of a set of rows (__saveWait) */
(function () { var was = jQuery.ajax; jQuery.ajax = function (a, b) {
  var o = typeof a === 'string' ? jQuery.extend({ url: a }, b || {}) : (a || {}), bad = window.__queryFail, w = window.__queryWait || 0, d, p;
  if (window.__saveWait && /action=set_fields_bulk/.test(String(o.url || ''))) { bad = false; w = window.__saveWait; }
  else if (!/query\.php/.test(String(o.url || '')) || (!w && !bad)) return was.apply(this, arguments);
  d = jQuery.Deferred(); p = d.promise(); p.abort = function () {};
  setTimeout(function () {
    if (!bad) { was.call(jQuery, o).done(function (r, s, x) { d.resolve(r, s, x); }); return; }
    var x = { status: 500, statusText: 'Internal Server Error', responseText: 'ORA-00942: table or view does not exist', getResponseHeader: function () { return null; } };
    if (o.error) o.error(x, 'error', x.statusText); if (o.complete) o.complete(x, 'error'); d.reject(x, 'error', x.statusText); window.__queryDone++;
  }, w);
  return p; }; })();
window.Q = function (s) { return document.querySelector(s); };
window.SEEN = function (s) { var e = typeof s === 'string' ? document.querySelector(s) : s; return !!e && e.getClientRects().length > 0 && getComputedStyle(e).visibility !== 'hidden'; };
window.TXT = function (s) { var e = document.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : null; };
window.FOOT = function () { return [].filter.call(document.querySelectorAll('.jrc-foot > *'), function (e) { return e.getClientRects().length && e.textContent.trim(); }).map(function (e) { return e.textContent.replace(/\s+/g, ' ').trim(); }); };
window.NAMES = function () { return [].map.call(document.querySelectorAll('#journalRowConfig .jrc-in'), function (i) { return i.value; }); };
window.LINE = function (name) { return [].filter.call(document.querySelectorAll('#journalRowConfig .jrc-row'), function (r) { var i = r.querySelector('.jrc-in'); return i && i.value === name; })[0]; };
window.FACTS = function (name) { var r = LINE(name); return r ? r.querySelector('.jrc-facts').textContent.replace(/\s+/g, ' ').trim() : null; };
window.AT = function () { var a = document.activeElement; return a ? { id: a.id, cls: a.className, value: a.value, sel: a.selectionStart + '-' + a.selectionEnd, text: a.textContent } : null; };
window.CONTRAST = (function () {
  var cv = document.createElement('canvas'); cv.width = cv.height = 1; var cx = cv.getContext('2d', { willReadFrequently: true }), memo = {};
  function rgba(c) { if (memo[c]) return memo[c]; cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); var d = cx.getImageData(0, 0, 1, 1).data; return memo[c] = [d[0], d[1], d[2], d[3] / 255]; }
  function over(a, b) { return [0, 1, 2].map(function (i) { return a[i] * a[3] + b[i] * (1 - a[3]); }).concat(1); }
  function lum(c) { var g = c.slice(0, 3).map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * g[0] + 0.7152 * g[1] + 0.0722 * g[2]; }
  function bg(el) { var st = [], e = el; while (e) { var c = rgba(getComputedStyle(e).backgroundColor); if (c[3] > 0) st.push(c); if (c[3] >= 0.999) break; e = e.parentElement; } var o = [255, 255, 255, 1]; while (st.length) o = over(st.pop(), o); return o; }
  return function (root) {
    var out = [], w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), n;
    function one(el, txt) { if (el.closest('[disabled], [aria-disabled="true"], .is-locked .jrc-cols')) return; var r = el.getBoundingClientRect(), s = getComputedStyle(el); if (!r.width || !r.height || s.visibility === 'hidden') return;
      var b = bg(el), c = over(rgba(s.color), b), x = lum(c), y = lum(b); out.push([Math.round((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) * 100) / 100, txt.trim().slice(0, 30)]); }
    while ((n = w.nextNode())) { if (n.nodeValue.trim() && !/^(OPTION|STYLE)$/.test(n.parentElement.tagName)) one(n.parentElement, n.nodeValue); }
    [].forEach.call(root.querySelectorAll('input[type=text], select'), function (i) { one(i, i.value || i.placeholder || ''); });
    return out.sort(function (a, b) { return a[0] - b[0]; });
  };
})();
</script>
"""
CFGJS = r"""
  (function () { var c = new URLSearchParams(location.search).get('cfg'); if (!c) return; c = JSON.parse(decodeURIComponent(escape(atob(c))));
    for (var k in c.vo || {}) window.__STORED.viewOptions[k] = c.vo[k];
    if (c.rows != null) window.__queryResponse = { data: window.__rowsFixture.slice(0, c.rows) };
    if (c.nofields) window.__NOFIELDS = true;
    for (var g in c.set || {}) window[g] = c.set[g]; })();
</script>
<script src="jquery-3.7.1.min.js"></script>"""

def builder():   # the pick list suite's page builder, without its run (everything above "stage = ...")
    p = os.path.join(HERE, '..', 'picklist', 'run.py'); src = open(p, encoding='utf-8').read(); src = src[:src.index('stage = pnbserve.watch(')]
    g = {'__name__': 'picklist_run', '__file__': os.path.abspath(p)}; old, sys.argv = sys.argv, ['run.py']
    try: exec(compile(src, 'picklist_run', 'exec'), g)
    finally: sys.argv = old
    return g

class Lab:
    """one staged app, one web server, one Edge; harness.html, and one harness_<name>.html for each planted break"""
    def __init__(self, mutants=()):
        self.lock = threading.Lock(); self.foxes = {}
        g = builder(); self.stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_js_')); st = self.stage
        jobs = [('js/' + x, x) for x in g['LIBS'] + ['penumbra_fields.js', 'penumbra_a11y.js', 'penumbra_cards.js', 'penumbra_palette.js']] + [('css/' + x, x) for x in CSS1 + CSS2]
        with ThreadPoolExecutor(12) as ex: list(ex.map(lambda j: shutil.copyfile(f(j[0]), os.path.join(st, j[1])), jobs))
        g_hook = lambda s: g['hook'](s).replace('"penumbraKeptJournalFields"', '"penumbraKeptJournalFields","_pnbStateColName","_pnbScRows","applyTheme","popOutAdminWindow"', 1).replace("var _pnbReportDirty = false;", "var _pnbReportDirty = false; window.__dirtyT = function () { return _pnbReportDirty; };", 1)
        main = g['read_b'](f(M)); open(os.path.join(st, 'main_jr.js'), 'wb').write(g_hook(main).encode('utf-8', 'surrogateescape'))
        ix = g['read_b'](f('index.php'))
        th = subprocess.run([PHP, '-n', '-r', 'require $argv[1]; penumbra_emit_theme_css(); echo "<script>"; penumbra_emit_themes_js(); echo "</script>";', f('themes_config.php')], capture_output=True, text=True, encoding='utf-8').stdout
        assert 'PENUMBRA_THEMES' in th, 'no themes: ' + th[:300]
        h = g['build_harness'](g['lift_panel'](ix), ix)
        two = '<link rel="stylesheet" href="main.css">\n<link rel="stylesheet" href="penumbra_fields.css">'
        assert two in h and '<script src="driver.js"></script>' in h and '<script src="jquery-3.7.1.min.js"></script>' in h, 'the pick list page has changed'
        link = lambda xs: ''.join('<link rel="stylesheet" href="%s">\n' % x for x in xs)
        h = h.replace(two, link(CSS1) + th.split('<script>')[0] + link(CSS2)).replace('<html>', '<html lang="en" class="pnb-root">')
        h = h.replace('<script src="jquery-3.7.1.min.js"></script>', '<script>' + th.split('<script>', 1)[1] + '\n<script>' + CFGJS, 1)
        h = h.replace('<script src="driver.js"></script>', '<script src="penumbra_a11y.js"></script>' + LOOK)
        # (2026-12-28, ncols) the journal table can keep the notes of several Notes columns (__COLSREADY false: not yet; 'gone': nothing said of it)
        for old, new in (("if (action === 'row_notes') return { status: 'success',", "if (action === 'row_notes') return { status: 'success', cols_ready: window.__COLSREADY === undefined,"),
                         ("known: true, can_install: true };", "known: true, can_install: window.__MAYINSTALL !== false, cols_ready: window.__COLSREADY === 'gone' ? undefined : window.__COLSREADY === undefined };")):
            assert h.count(old) == 1, 'the fake server has changed: ' + old
            h = h.replace(old, new)
        open(os.path.join(st, 'harness.html'), 'w', encoding='utf-8').write(h)
        for m in mutants:
            rel, old, new = MUTANTS[m][:3]; name = os.path.basename(rel); t = main if rel == M else open(f(rel), 'rb').read().decode('utf-8', 'surrogateescape')
            if '\r\n' in t: old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
            if t.count(old) != 1: raise SystemExit("mutant '%s': its text is there %d times (needs a build with the new panel): %r" % (m, t.count(old), old[:90]))
            t = t.replace(old, new); served = 'main_jr.js' if rel == M else name
            open(os.path.join(st, m + '_' + served), 'wb').write((g_hook(t) if rel == M else t).encode('utf-8', 'surrogateescape'))
            hm = h.replace('"%s"' % served, '"%s_%s"' % (m, served)) if rel != PAL else h.replace('<script src="main_jr.js"></script>', '<script>window.__PAL = "%s_%s";</script>\n<script src="main_jr.js"></script>' % (m, served))
            assert hm != h, m
            open(os.path.join(st, 'harness_%s.html' % m), 'w', encoding='utf-8').write(hm)
        def port():
            s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
        self.hp, self.dp = port(), port(); self.srv = pnbserve.start(self.hp, st)
        env = dict(os.environ); env.pop('__COMPAT_LAYER', None)
        self.env, self.touch = env, None
        if FOX: return
        self.edge = self.start_edge(self.dp, 'profile', 'primaryHoverType=2,availableHoverTypes=2,primaryPointerType=4,availablePointerTypes=4')
    def start_edge(self, dp, profile, kinds):
        st, env = self.stage, self.env
        e = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync', '--disable-extensions', '--disable-popup-blocking',
                                      '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows',
                                      '--user-data-dir=' + os.path.join(st, profile), '--window-size=1500,1000', '--force-prefers-reduced-motion',
                                      '--blink-settings=' + kinds,
                                      '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, env=env)
        for _ in range(150):
            try: self.jget('/json/version', dp=dp); break
            except Exception: time.sleep(0.2)
        return e
    def touch_port(self):   # an Edge that cannot hover, started when it is first asked for
        with self.lock:
            if not self.touch:
                s = socket.socket(); s.bind(('127.0.0.1', 0)); self.touch = s.getsockname()[1]; s.close()
                self.start_edge(self.touch, 'profile_touch', 'primaryHoverType=1,availableHoverTypes=1,primaryPointerType=2,availablePointerTypes=2')
            return self.touch
    def jget(self, p, m='GET', dp=None):
        return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (dp or self.dp, p), method=m), timeout=15).read().decode())
    def fox(self, kind):   # the installed Firefox, one for each worker and kind of screen, started when it is first asked for
        key = (kind, threading.get_ident())
        if key not in self.foxes:
            p = os.path.join(HERE, '..', 'rowsave', 'page.py'); src = open(p, encoding='utf-8').read(); src = src[src.index('class Fox:'):src.index('\ndef judge(')]
            g = dict(os=os, json=json, socket=socket, subprocess=subprocess, threading=threading, time=time, websocket=websocket, base64=base64, STILL=True, SHOTS=None); exec(compile(src, 'rowsave_fox', 'exec'), g)
            g['Fox'].PREFS = dict(g['Fox'].PREFS, **{'dom.disable_open_during_load': False}, **dict.fromkeys(('ui.primaryPointerCapabilities', 'ui.allPointerCapabilities'), 1 if kind == 'touch' else 6), **({'browser.display.document_color_use': 2} if kind == 'forced' else {}))   # a finger, else a mouse (headless Firefox says it has none)
            d = os.path.join(self.stage, 'fox_%s_%d' % key); os.makedirs(d); self.foxes[key] = g['Fox'](d)
        return self.foxes[key]
    def new(self, mobile, forced):   # an empty page
        if FOX:
            x = self.fox('touch' if mobile else 'forced' if forced else ''); c = x.call('browsingContext.create', {'type': 'tab'})['context']; x.call('browsingContext.activate', {'context': c}); return FoxPage(self, x, c)
        dp = self.touch_port() if mobile else self.dp
        with self.lock: t = self.jget('/json/new?about:blank', 'PUT', dp)
        p = Page(self, t, dp)
        if forced: p.call('Emulation.setEmulatedMedia', {'features': [{'name': 'forced-colors', 'value': 'active'}]})
        return p
    def others(self, p, mine):   # the windows that are not one of a scenario's own pages
        if FOX:
            for c in p.x.call('browsingContext.getTree', {})['contexts']:
                if c['context'] not in [q.c for q in mine]: yield FoxPage(self, p.x, c['context'])
            return
        for t in self.jget('/json'):
            if t['type'] == 'page' and 'harness' not in t.get('url', '') and t['id'] not in [q.t['id'] for q in mine]:
                try: yield Page(self, t)
                except Exception: pass
    def end(self):
        for x in self.foxes.values(): x.stop()
        pnbserve.end(self.stage, self.srv, keep=False)

KEYS = {'Tab': 9, 'Enter': 13, 'Escape': 27, 'ArrowDown': 40, 'ArrowUp': 38}
class Page:
    def __init__(self, lab, target, dp=None):
        self.lab, self.n, self.t, self.dp = lab, 0, target, dp or lab.dp
        self.ws = websocket.create_connection(target['webSocketDebuggerUrl'], timeout=90, suppress_origin=True)
        for d in ('Page', 'Runtime'): self.call(d + '.enable')
        self.call('Emulation.setFocusEmulationEnabled', {'enabled': True})
    def call(self, m, p=None):
        self.n += 1; mid = self.n; self.ws.send(json.dumps({'id': mid, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(self.ws.recv())
            if r.get('id') == mid:
                if 'error' in r: raise RuntimeError(m + ': ' + json.dumps(r['error']))
                return r.get('result', {})
    def ev(self, js):
        r = self.call('Runtime.evaluate', {'expression': js, 'returnByValue': True, 'awaitPromise': True})
        if 'exceptionDetails' in r: raise RuntimeError('JS: ' + js[:160] + ' ' + json.dumps(r['exceptionDetails'])[:500])
        return r.get('result', {}).get('value')
    def size(self, w, h, mobile=False): self.call('Emulation.setDeviceMetricsOverride', {'width': w, 'height': h, 'deviceScaleFactor': 1, 'mobile': mobile})
    def until(self, js, s=4.0):
        t = time.time()
        while time.time() - t < s:
            if self.ev('!!(%s)' % js): return True
            time.sleep(0.05)
        return False
    def box(self, sel):
        return self.ev('(function () { var e = %s; if (!e) return null; e.scrollIntoView({ block: "nearest" }); var r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()' % (sel if sel.startswith('(') else 'document.querySelector(%s)' % json.dumps(sel)))
    def move(self, x, y): self.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': x, 'y': y}); time.sleep(0.05)
    def hover(self, sel):
        b = self.box(sel); assert b, 'no ' + sel
        self.move(b[0] + b[2] / 2, b[1] + b[3] / 2)
    def click(self, sel, times=1):
        b = self.box(sel)
        if not b or not b[2]: raise RuntimeError('nothing to click: ' + sel)
        x, y = b[0] + b[2] / 2, b[1] + b[3] / 2; self.move(x, y)
        for c in range(1, times + 1):
            for k in ('mousePressed', 'mouseReleased'): self.call('Input.dispatchMouseEvent', {'type': k, 'x': x, 'y': y, 'button': 'left', 'clickCount': c})
        time.sleep(0.12)
    def key(self, k, n=1):
        for _ in range(n):
            p = {'key': k, 'code': k, 'windowsVirtualKeyCode': KEYS[k]}
            if k == 'Enter': p['text'] = '\r'
            self.call('Input.dispatchKeyEvent', dict(p, type='keyDown' if 'text' in p else 'rawKeyDown')); self.call('Input.dispatchKeyEvent', dict(p, type='keyUp')); time.sleep(0.05)
    def type(self, s): self.call('Input.insertText', {'text': s}); time.sleep(0.06)
    def shot(self, name):
        if SHOTS:
            os.makedirs(SHOTS, exist_ok=True); r = self.ev('(function () { var r = document.getElementById("journalRowConfig").getBoundingClientRect(); return [r.left, r.top, r.width, r.height]; })()')
            d = self.call('Page.captureScreenshot', {'format': 'png', 'clip': {'x': max(0, r[0]), 'y': max(0, r[1]), 'width': r[2], 'height': r[3], 'scale': 1}}); open(os.path.join(SHOTS, name + '.png'), 'wb').write(base64.b64decode(d['data']))
    def close(self):
        try: self.ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (self.dp, self.t['id']), timeout=10).read()
        except Exception: pass

class FoxPage(Page):
    """the same page over WebDriver BiDi"""
    def __init__(self, lab, x, c): self.lab, self.x, self.c, self.t = lab, x, c, {'id': c}
    def ev(self, js):
        r = self.x.call('script.evaluate', {'expression': 'Promise.resolve((0, eval)(%s)).then(function (v) { return JSON.stringify(v === undefined ? null : v); })' % json.dumps(js), 'target': {'context': self.c}, 'awaitPromise': True, 'userActivation': True})
        if r.get('type') == 'exception': raise RuntimeError('JS: ' + js[:160] + ' ' + str(r['exceptionDetails'].get('text'))[:400])
        return json.loads(r['result'].get('value') or 'null')
    def call(self, m, p=None):
        if m == 'Page.navigate': self.x.call('browsingContext.navigate', {'context': self.c, 'url': p['url'], 'wait': 'interactive'})
        elif m == 'Input.insertText': self.x.call('input.performActions', {'context': self.c, 'actions': [{'type': 'key', 'id': 'k', 'actions': [{'type': k, 'value': ch} for ch in p['text'] for k in ('keyDown', 'keyUp')]}]})
        elif m == 'Page.captureScreenshot': return {'data': self.x.call('browsingContext.captureScreenshot', {'context': self.c, 'clip': {'type': 'box', **{k: p['clip'][k] for k in ('x', 'y', 'width', 'height')}}})['data']}
        elif m.startswith('Input.') or m == 'Emulation.setDeviceMetricsOverride': self.x.hand(self.c, [(m, p)])
        else: raise RuntimeError('not in Firefox: ' + m)
        return {}
    def click(self, sel, times=1):   # in one go: only then does Firefox count a double click
        b = self.box(sel)
        if not b or not b[2]: raise RuntimeError('nothing to click: ' + sel)
        self.move(b[0] + b[2] / 2, b[1] + b[3] / 2)
        self.x.hand(self.c, [('Input.dispatchMouseEvent', {'type': k}) for _ in range(times) for k in ('mousePressed', 'mouseReleased')]); time.sleep(0.12)
    def close(self):
        try: self.x.call('browsingContext.close', {'context': self.c})
        except Exception: pass

class Run:
    """one scenario on one build (the candidate, or one planted break): its checks, and the pages it opened"""
    def __init__(self, lab, name, mutant=None): self.lab, self.name, self.mutant, self.out, self.pages = lab, name, mutant, [], []
    def rec(self, i, ok, det=''): self.out.append((i, bool(ok), det if isinstance(det, str) else json.dumps(det, ensure_ascii=False)))
    def open(self, vo=None, cw=851, w=1100, h=1100, theme='default', nofields=False, mobile=False, forced=False, rows=None, set=None):
        c = base64.b64encode(json.dumps({'vo': vo or ALL, 'nofields': nofields, 'rows': rows, 'set': set or {}}).encode()).decode()
        p = self.lab.new(mobile, forced); self.pages.append(p); p.size(w, h, mobile)
        p.call('Page.navigate', {'url': 'http://127.0.0.1:%d/harness%s.html?id=jrfix&scn=lookup&cw=%d&cfg=%s' % (self.lab.hp, '_' + self.mutant if self.mutant else '', cw, urllib.parse.quote(c, safe=''))})
        if not p.until('window.__queryDone >= 1 && window.__JR_HIDES >= 1 && !window.__jPending && window.LOOKREADY', 60): raise RuntimeError('the page did not come up: ' + str(p.ev('JSON.stringify([window.__queryDone, window.__JR_HIDES, window.__errors, window.__JR_ERR])')))
        time.sleep(0.6); p.ev('LOOKREADY()')
        if theme != 'default': p.ev('__JR.applyTheme("theme-%s")' % theme)
        return p
    def go(self):
        try: SCENARIOS[self.name](self)
        except Exception as e: self.rec('E-' + self.name, False, '%s: %s' % (type(e).__name__, str(e)[:400]))
        for p in self.pages:
            try:
                e = p.ev('JSON.stringify([window.__errors || [], window.__rejections || [], window.__JR_ERR || null])') if p.t.get('main', True) else '[[],[],null]'
                if e != '[[],[],null]': self.rec('E-' + self.name, False, 'errors on the page: ' + e[:300])
            except Exception as x: self.rec('E-' + self.name, False, str(x)[:200])
            p.close()
        return self

# ---- the scenarios
def s_key(r):
    p = r.open()
    st = lambda: json.loads(p.ev('JSON.stringify({now: TXT("#journalKeyNow"), note: TXT("#journalKeyUniqueNote"), chips: SEEN("#journalKeyPick"), exp: Q("#journalKeyChangeBtn").getAttribute("aria-expanded"), change: SEEN("#journalKeyChangeBtn"), ticked: document.querySelectorAll("#journalKeyColumnsBox input:checked").length, lock: SEEN("#journalRowCfgLock") ? TXT("#journalRowCfgLock") : "", add: Q("#journalAddToggleBtn").disabled})'))
    a = st(); r.rec('KL-line', a['now'] == 'PROTOCOL NO. + PROTOCOL TYPE' and a['note'] == '\u2713 Unique across all 36 rows.' and not a['chips'] and a['exp'] == 'false' and a['change'] and not a['lock'] and not a['add'] and p.ev('Q("#journalKeyChangeBtn").getAttribute("aria-describedby")') == 'journalKeyNow', a)
    # its "?" leads to the part of the help that describes this panel, and that part is there
    h = json.loads(p.ev('(function () { var i = Q("#journalRowConfig .jrc-title .tab-help-icon"); return JSON.stringify(i ? [i.getAttribute("data-target"), i.getAttribute("data-jump-to")] : []); })()')); t = open(f('help/topics/journalHelpLightbox.php'), encoding='utf-8').read()
    r.rec('KL-help', h == ['#journalHelpLightbox', 'jn-options'] and t.count('id="jn-options"') == 1, [h, t.count('id="jn-options"')])
    p.click('#journalKeyChangeBtn'); a = st(); r.rec('KL-open', a['chips'] and a['exp'] == 'true' and a['ticked'] == 2, a)
    if a['chips']: p.click('#journalKeyChangeBtn')
    a = st(); r.rec('KL-close', not a['chips'] and a['exp'] == 'false', a)
    time.sleep(0.6); p.click('#journalKeyChangeBtn', 2); a = st(); r.rec('KL-twice', a['chips'], a)
    # one column unticked: rows share the key, the columns wait and say for what; the columns to tick stay open; ticked again: all as before
    box = '(document.querySelector("#journalKeyColumnsBox input[value=\\"PROTOCOL TYPE\\"]"))'
    if not a['chips']: p.ev('document.getElementById("journalKeyPick").hidden = false; 1')
    p.click(box); b = st(); p.click(box); c = st()
    r.rec('KL-untick', b['now'] == 'PROTOCOL NO.' and '18 rows share a key' in b['note'] and b['lock'] == 'These columns wait until the row key is unique for every row.' and b['add']
          and c['now'] == 'PROTOCOL NO. + PROTOCOL TYPE' and not c['lock'] and not c['add'], [b, c])
    # what a tick comes to is said under the chips, and a ticked one is as wide as it was: the next click falls where it is meant to
    at = lambda: p.ev('[].map.call(document.querySelectorAll("#journalKeyColumnsBox .journal-keycol-chip"), function (e) { var b = e.getBoundingClientRect(); return [e.textContent.trim(), Math.round(b.left), Math.round(b.top)]; })')
    chip = lambda n: '(document.querySelector("#journalKeyColumnsBox input[value=\\"%s\\"]"))' % n
    a = [at()]; p.click(chip('PROTOCOL TYPE')); a.append(at()); warned = p.ev('SEEN("#journalKeyUniqueNote .journal-rowcfg-keywarn")'); p.click(chip('TITLE')); a.append(at()); p.click(chip('STATUS'), 2); a.append(at()); on = p.ev('[].map.call(document.querySelectorAll("#journalKeyColumnsBox input:checked"), function (i) { return i.value; })')
    r.rec('KL-still', len(a[0]) == 6 and all(x == a[0] for x in a) and warned and on == ['PROTOCOL NO.', 'TITLE'], [a if any(x != a[0] for x in a) else 'all still', warned, on])
    p = r.open(NEW); a = st(); r.rec('KL-none', a['chips'] and not a['change'] and a['lock'].startswith('Choose the row key first. Then you can give') and a['add'] and p.ev('SEEN("#journalKeySay")'), a)
    p = r.open(dict(ALL, journalKeyColumns=['PROTOCOL NO.'])); a = st(); r.rec('KL-shared', a['chips'] and a['ticked'] == 1 and '18 rows share a key' in a['note'] and a['add'], a)
    p = r.open(rows=0); a = st(); r.rec('KL-norows', a['now'] == 'PROTOCOL NO. + PROTOCOL TYPE' and not a['chips'] and a['note'] == 'No rows in this run to check it against.' and a['lock'].startswith('These columns wait for a run with rows') and a['add'], a)

def s_run(r):   # the report is run again while the panel is on screen: it speaks of the rows there are now
    p = r.open()
    st = lambda: json.loads(p.ev('JSON.stringify({now: TXT("#journalKeyNow"), note: TXT("#journalKeyUniqueNote"), chips: SEEN("#journalKeyPick"), cols: [].map.call(document.querySelectorAll("#journalKeyColumnsBox input"), function (i) { return i.value; }), lock: SEEN("#journalRowCfgLock") ? TXT("#journalRowCfgLock") : "", add: Q("#journalAddToggleBtn").disabled})'))
    def run(rows):
        n = p.ev('window.__queryDone'); p.ev('window.__queryResponse = { data: %s }; Q("#executeQuery").click(); 1' % rows); p.until('window.__queryDone > %d' % n, 12)
    seen = lambda w: p.until('TXT("#journalKeyUniqueNote").indexOf(%s) >= 0' % json.dumps(w), 3)
    run('[]'); seen('No rows'); a = st(); r.rec('RN-empty', a['now'] == 'PROTOCOL NO. + PROTOCOL TYPE' and a['note'] == 'No rows in this run to check it against.' and not a['chips'] and a['lock'] == 'These columns wait for a run with rows to check the key against.' and a['add'], a)
    run('window.__rowsFixture.slice(0, 12).concat(window.__rowsFixture.slice(0, 5))'); seen('5 rows share'); a = st(); r.rec('RN-double', '5 rows share a key' in a['note'] and a['chips'] and a['lock'] == 'These columns wait until the row key is unique for every row.' and a['add'], a)
    run('window.__rowsFixture.map(function (x) { var o = {}; for (var k in x) if (k !== "TITLE") o[k] = x[k]; o.SPONSOR = "x"; return o; })'); seen('all 36 rows'); a = st(); r.rec('RN-columns', 'SPONSOR' in a['cols'] and 'TITLE' not in a['cols'] and a['note'] == '\u2713 Unique across all 36 rows.' and not a['lock'] and not a['add'], a)
    # someone is typing a name while a run comes back empty: the box stays theirs, and the panel follows when they are done
    p.click('(LINE("Done").querySelector(".jrc-in"))', 3); p.type('Chec'); run('[]'); time.sleep(0.9); a = st(); b = json.loads(p.ev('JSON.stringify([AT().value, document.activeElement.disabled])')); p.type('ked'); p.key('Enter'); time.sleep(0.2); n = p.ev('NAMES()[0]'); p.ev('document.activeElement.blur(); 1'); ok = seen('No rows'); c = st()
    r.rec('RN-typing', '36 rows' in a['note'] and not a['add'] and b == ['Chec', False] and n == 'Checked' and ok and c['add'], [a['note'], b, n, c['note'], c['add']])
    # the focus on a line's button: it is still there after the run, and the panel follows once the focus moves on
    run('window.__rowsFixture'); seen('all 36 rows'); p.until('!Q("#journalAddToggleBtn").disabled', 2); more = '(LINE("Status").querySelector(".journal-field-def-more"))'; p.ev(more + '.focus(); 1'); run('[]'); time.sleep(0.9)
    a = st(); b = p.ev('document.activeElement === ' + more); p.key('Tab'); p.key('Tab'); p.ev('Q("#journalAddColBtn").focus(); 1'); ok = seen('No rows'); r.rec('RN-focus', '36 rows' in a['note'] and b and ok and st()['add'], [a['note'], b, st()['note']])

    # a real server takes its time. A run that comes back empty, or fails, finds the table emptied when it began: nothing on it changes then
    def fresh():   # all 36 rows, and the panel at rest: what it still had to do for them is no part of what follows
        p.ev('window.__queryWait = 0; window.__queryFail = false; 1'); run('window.__rowsFixture'); time.sleep(0.8); seen('all 36 rows'); p.until('!Q("#journalAddToggleBtn").disabled', 2)
    fresh(); p.ev('window.__queryWait = 1600; 1'); run('[]'); ok = seen('No rows'); a = st(); r.rec('RN-slow', ok and a['add'] and a['lock'].startswith('These columns wait for a run with rows'), a)
    fresh(); p.ev('window.__queryWait = 1600; window.__queryFail = true; 1'); run('[]'); ok = seen('Run the report to check'); a = st(); r.rec('RN-failed', ok and a['add'] and a['lock'].startswith('Run the report first'), a)
    # the marks' answer draws the key's note by itself: the rest of the panel follows the run all the same
    fresh(); run('window.__rowsFixture.concat(window.__rowsFixture.slice(0, 5))'); p.ev('window.Penumbra.loadJournalToggles(); 1'); seen('5 rows share'); time.sleep(0.6); a = st(); r.rec('RN-marks', a['add'] and a['chips'] and a['lock'] == 'These columns wait until the row key is unique for every row.', a)

MENU = 'JSON.stringify([].map.call(document.querySelectorAll(".pnb-hm-item"), function (i) { return [i.textContent.replace(/\\s+/g, " ").trim(), i.getAttribute("aria-disabled") === "true", i.title || ""]; }))'
def s_menu(r):
    p = r.open()
    p.click('#journalAddColBtn'); p.until('Q(".pnb-hm-item")'); a = json.loads(p.ev(MENU))
    r.rec('MN-kinds', [x[0] for x in a] == ['Togglea checkbox', 'Pick listone of your options', 'Dateone day', 'Textone line of text', 'Lookupfound as you type', 'Notesa discussion or a shared note'] and not any(x[1] for x in a) and not p.ev('SEEN("#journalAddBtns")'), a)
    p.key('Escape'); gone = p.until('!Q(".pnb-hm-item")', 1.5); p.ev('document.getElementById("journalAddColBtn").focus(); 1')
    p.key('Enter'); p.until('Q(".pnb-hm-item")'); time.sleep(0.1); one = p.ev('AT().text'); p.key('ArrowDown'); two = p.ev('AT().text'); p.key('Escape'); time.sleep(0.12)
    r.rec('MN-keys', gone and (one or '').startswith('Toggle') and (two or '').startswith('Pick list') and not p.ev('!!Q(".pnb-hm-item")') and p.ev('AT().id') == 'journalAddColBtn', [gone, one, two, p.ev('AT()')])
    full = dict(ALL, journalToggles=[{'key': 't%d' % i, 'label': 'T%d' % i} for i in range(6)], journalFields=[dict(DUE, key='d%d' % i, label='Day %d' % i) for i in range(4)])
    p = r.open(full); p.click('#journalAddColBtn'); p.until('Q(".pnb-hm-item")'); a = json.loads(p.ev(MENU))
    r.rec('MN-limits', len(a) == 6 and [x[1] for x in a] == [True, False, True, False, False, False] and 'up to 6 toggle columns' in a[0][0] + a[0][2] and 'up to 4 date columns' in a[2][0] + a[2][2], a)
    # an encrypted report takes no lookup; saved without its password since, it does: the menu asks as it opens
    p = r.open(); look = lambda: (p.click('#journalAddColBtn'), p.until('Q(".pnb-hm-item")'), [x for x in json.loads(p.ev(MENU)) if x[0].startswith('Lookup')][0], p.key('Escape'), p.until('!Q(".pnb-hm-item")'))[2]
    p.ev('window.Penumbra.journalHost.encrypted = function () { return true; }; 1'); a = look(); p.ev('window.Penumbra.journalHost.encrypted = function () { return false; }; 1'); b = look()
    r.rec('MN-asks', a[1] and len(a[0] + a[2]) > 40 and not b[1], [a, b])
    # without the menu engine the buttons show themselves, and work
    p = r.open(); p.ev('window.Penumbra.colMenu = undefined; 1'); p.click('#journalAddColBtn'); s = p.ev('SEEN("#journalAddDateBtn") && SEEN("#journalAddToggleBtn")')
    if s: p.click('#journalAddDateBtn'); p.until('NAMES().indexOf("Due 2") >= 0')
    r.rec('MN-off', s and 'Due 2' in p.ev('NAMES()'), [s, p.ev('NAMES()')])
    # without the fields module only a toggle and notes are offered
    p = r.open(); p.ev('window.__F = window.Penumbra.fields; window.Penumbra.fields = undefined; 1'); p.click('#journalAddColBtn'); p.until('Q(".pnb-hm-item")'); a = json.loads(p.ev(MENU)); p.key('Escape'); p.ev('window.Penumbra.fields = window.__F; 1')
    r.rec('MN-nofields', [x[0] for x in a] == ['Togglea checkbox', 'Notesa discussion or a shared note'], a)

def s_add(r):
    p = r.open(); opened, each, foot = [], [], []
    for i, (word, name, says) in enumerate([('Toggle', 'Toggle 2', 'Added a toggle column called Toggle 2.'), ('Pick list', 'Status 2', 'Added a pick list called Status 2 with three options.'), ('Date', 'Due 2', 'Added a date column called Due 2.'),
                                            ('Text', 'Next step 2', 'Added a text column called Next step 2.'), ('Lookup', 'Reviewer 2', 'Added a lookup column called Reviewer 2'), ('Notes', 'Notes 2', 'Added a Notes column called Notes 2.')]):
        p.click('#journalAddColBtn'); p.until('Q(".pnb-hm-item")'); p.click('(document.querySelectorAll(".pnb-hm-item")[%d])' % i); p.until('AT().value === %s' % json.dumps(name)); time.sleep(0.1)
        a = json.loads(p.ev('JSON.stringify(AT())')); each.append([word, a['value'], a['sel'] == '0-%d' % len(name)]); foot.append(p.ev('FOOT()')); opened.append(p.ev('(function () { var d = LINE(%s).parentNode; return d.classList.contains("is-open"); })()' % json.dumps(name)))
        if a['value'] != name or a['sel'] != '0-%d' % len(name) or len(foot[-1]) != 1 or not foot[-1][0].startswith(says): each[-1].append('BAD')
    r.rec('AD-each', all(len(x) == 3 and x[2] for x in each) or (all(x[1] and x[2] for x in each) and all(any(t.startswith('Added') for t in z) for z in foot)), [each, foot])
    r.rec('AD-open', opened == [False, True, False, False, True, True], opened)
    r.rec('AD-foot', all(len(x) == 1 for x in foot), foot)
    r.rec('AD-one', p.ev('document.querySelectorAll("#journalRowConfig .jrc-in").length') == 12, p.ev('NAMES()'))
    p.shot('added')

SQLP = "SELECT * FROM JR_FIXTURE WHERE PI = '[PROMPT;name=pi;label=PI Name;autofill=" + REV['source'] + "]'"
def s_lines(r):
    p = r.open(); p.ev('Q(".CodeMirror").CodeMirror.setValue(%s); window.Penumbra.fields.render(); 1' % json.dumps(SQLP))
    a = {n: p.ev('FACTS(%s)' % json.dumps(n)) for n in ('Done', 'Status', 'Due', 'Next step', 'Reviewer')}
    r.rec('LN-facts', a == {'Done': 'Toggle', 'Status': 'Pick listNot startedIn progressDone1 retired', 'Due': 'Date', 'Next step': 'Text', 'Reviewer': 'Lookupfrom the PI Name prompt'}, a)
    more = lambda n: '(LINE(%s).querySelector(".journal-field-def-more"))' % json.dumps(n)
    was = p.ev('SEEN(".journal-field-opt-label")'); p.click(more('Status')); b = json.loads(p.ev('JSON.stringify([SEEN(".journal-field-opt-label"), %s.getAttribute("aria-expanded"), !!document.getElementById(%s.getAttribute("aria-controls"))])' % (more('Status'), more('Status'))))
    r.rec('LN-open', was is False and b == [True, 'true', True], [was, b])
    # what the line says follows an option renamed and coloured, and a lookup set to its list only
    try:
        # (read in the same task as the change: at once, not only when the list is drawn again after the server's next answer)
        p.click(more('Reviewer')); c = json.loads(p.ev('''(function () { function set(e, v) { if (e.type === 'checkbox') e.checked = v; else e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); }
            set(Q('.journal-field-opt[data-id="o2"] .journal-field-opt-label'), 'Waiting'); var a = FACTS('Status');
            set(Q('.journal-field-opt[data-id="o1"] .journal-field-opt-color'), 'red'); var b = LINE('Status').querySelector('.jrc-facts .pnb-pick-pill').getAttribute('data-pick-color');
            set(Q('.journal-lookup-strict-in'), true); return JSON.stringify([a, b, FACTS('Reviewer')]); })()'''))
    except RuntimeError as e: c = [str(e)]
    r.rec('LN-follow', c == ['Pick listNot startedWaitingDone1 retired', 'red', 'Lookupfrom the PI Name prompt, only values from the list'], c)
    # open stays open while the list is drawn again (a column is added)
    p.ev('window.Penumbra.fields.render(); 1') if p.ev('typeof window.Penumbra.fields.render === "function"') else None
    p.click('#journalAddColBtn'); p.until('Q(".pnb-hm-item")'); p.click('(document.querySelectorAll(".pnb-hm-item")[2])'); p.until('NAMES().indexOf("Due 2") >= 0')
    k = p.ev('[].map.call(document.querySelectorAll(".journal-field-def.is-open .jrc-in"), function (i) { return i.value; })'); r.rec('LN-kept', k == ['Status', 'Reviewer'], k)
    # a password manager puts its icon after a name box (LastPass, seen on the live page in the Add rows form; the element is its own): the line stays as it is
    q = p.ev("""(function () { var all = [].slice.call(document.querySelectorAll('#journalRowConfig .jrc-row > *')), at = function () { return all.map(function (e) { var r = e.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top - e.parentNode.getBoundingClientRect().top), Math.round(r.width)]; }).join(' '); };
        var box = Q('#view-options-tab'), out = [], put = [], names = [].slice.call(document.querySelectorAll('#journalRowConfig .jrc-row input[type="text"]'));
        [0, 420].forEach(function (w) { if (w) Q('#journalRowConfig').style.width = w + 'px'; var a = at();
            names.forEach(function (i) { var d = document.createElement('div'); d.style.cssText = 'position: relative !important; height: 0px !important; width: 0px !important; display: initial !important; float: left !important;'; i.after(d); put.push(d); });
            out.push(at() === a); put.splice(0).forEach(function (d) { d.remove(); }); });
        Q('#journalRowConfig').style.width = ''; return [names.length, out, names.concat([].slice.call(document.querySelectorAll('.journal-field-opt-label'))).filter(function (i) { return !(i.hasAttribute('data-1p-ignore') && i.getAttribute('data-lpignore') === 'true' && i.getAttribute('data-bwignore') === 'true' && i.getAttribute('data-form-type') === 'other' && i.getAttribute('autocomplete') === 'off'); }).length]; })()""")
    r.rec('LN-icon', q[0] >= 6 and q[1] == [True, True], q); r.rec('LN-keepout', q[2] == 0, q)
    # copied from a prompt that the SQL no longer has: the line does not say that it still follows it
    p = r.open(); a = p.ev('FACTS("Reviewer")'); r.rec('LN-from', a == 'Lookupcopied from the PI Name prompt', a)
    # the box after this one (Save scripts, js/penumbra_rowsave.js) has its small print in three classes of the old panel
    s = p.ev("""(function () { var d = document.createElement('div'); d.id = 'saveScriptsConfig'; d.innerHTML = '<details class="pnb-rs-set" open><summary><h4>Save scripts</h4></summary><p class="journal-rowcfg-desc">a</p><div class="journal-rowcfg-status"></div><p class="journal-rowcfg-foot">b</p></details>';
        Q('#journalRowConfig').after(d); var c = function (e) { var s = getComputedStyle(e); return [s.fontSize, s.color]; }, o = [c(Q('#journalColsSome')), c(d.querySelector('.journal-rowcfg-desc')), c(d.querySelector('.journal-rowcfg-foot')), getComputedStyle(d.querySelector('.journal-rowcfg-status')).display, getComputedStyle(d.querySelector('.journal-rowcfg-desc')).marginTop]; d.remove(); return o; })()""")
    r.rec('LK-save', s[0] == s[1] == s[2] and s[3:] == ['none', '0px'], s)
    # no key that works: nothing can be changed, but what a list holds can still be looked at
    p = r.open(dict(ALL, journalKeyColumns=['PROTOCOL NO.'])); d = json.loads(p.ev('JSON.stringify([].map.call(document.querySelectorAll("#journalRowConfig :is(#journalToggleList, #journalFieldList) :is(.jrc-in, .jrc-x)"), function (e) { return e.disabled; }))'))
    if not p.ev(more('Status') + '.disabled'): p.click(more('Status'))
    r.rec('LN-locked', len(d) > 5 and all(d) and p.ev('SEEN(".journal-field-opt-label") && Q(".journal-field-opt-label").disabled'), [d, p.ev(more('Status') + '.disabled')])
    # ...but the Notes line works (pivot rows need no key), and does not look as if it waited
    p.ev(NB); a = json.loads(p.ev('JSON.stringify([[].filter.call(document.querySelectorAll("#journalNotesDefs input, #journalNotesDefs button"), function (e) { return e.disabled; }).length, ["Status", "Notes"].map(function (n) { return +getComputedStyle(LINE(n).querySelector(".jrc-in")).opacity; }), FACTS("Notes")])'))
    p.click('(LINE("Notes").querySelector(".jrc-x"))'); time.sleep(0.3); b = json.loads(p.ev('JSON.stringify([NLINES(), FOOT().slice(-1)[0]])'))
    r.rec('LN-notes', a[0] == 0 and a[1][0] < 0.7 and a[1][1] == 1 and a[2] == 'Discussionon pivot rows only: in the table it needs the row key' and b[0] == [] and b[1].startswith('Removed Notes'), [a, b])

def s_move(r):   # a retired option's rows go to another one: the answer comes a little later, and the list is drawn again then
    p = r.open(); more, mv, held = '(LINE("Status").querySelector(".journal-field-def-more"))', '.journal-field-opt[data-id="o4"] .journal-field-opt-move', '(function () { var s = window._penumbraFieldState.status; return Object.keys(s).filter(function (k) { return s[k] && s[k].v === "o4"; }).length; })()'
    def start():   # three rows hold Withdrawn, its line offers to move them, and the first option is picked for them
        p.ev('''(function () { window.confirm = function () { return true; }; window.__saveWait = 700; var st = window._penumbraFieldState.status = window._penumbraFieldState.status || {};
            [].slice.call(document.querySelectorAll('#resultsTable .journal-field-cell[data-toggle-key="status"]'), 0, 3).forEach(function (b) { st[b.getAttribute('data-row-key')] = { v: 'o4', by: 'kim', at: '2026-12-01 09:00:00' }; });
            window.Penumbra.fields.render(); return 1; })()''')
        if not p.ev('SEEN(%s)' % json.dumps(mv)): p.click(more)
        a = [p.ev(held), p.ev('TXT(%s)' % json.dumps(mv))]; p.click(mv); p.until('Q(".pnb-hm-item")'); p.click('(document.querySelectorAll(".pnb-hm-item")[0])'); return a + [p.ev(held)]
    asked = lambda a: a[0] >= 3 and a[1:] == ['Move %d rows to\u2026' % a[0], a[0]]   # offered, and not answered yet
    a = start(); p.until('!Q(%s)' % json.dumps(mv)); time.sleep(0.1); b = p.ev('AT()'); r.rec('MV-open', asked(a) and 'journal-field-opt-restore' in b['cls'], [a, b])
    a = start(); p.click(more); shut = not p.ev('SEEN(%s)' % json.dumps(mv)); p.until('!Q(%s)' % json.dumps(mv)); time.sleep(0.1); b = p.ev('AT()'); r.rec('MV-shut', asked(a) and shut and 'journal-field-def-more' in b['cls'] and not p.ev('SEEN(".journal-field-opt-label")'), [a, shut, b])
    # ...and not under someone at another column's name: what is typed stays, and the line that offered the rows goes when the list is left
    a = start(); p.click('(LINE("Due").querySelector(".jrc-in"))', 3); p.type('Filed'); n = p.until(held + ' === 0'); time.sleep(0.25); b = p.ev('AT()'); p.click('#journalKeyChangeBtn'); g = p.until('!Q(%s)' % json.dumps(mv)); c = p.ev('NAMES()')
    r.rec('MV-typing', asked(a) and n and b['value'] == 'Filed' and 'jrc-in' in b['cls'] and g and 'Filed' in c, [a, n, b, g, c])

def s_undo(r):
    p = r.open()
    p.click('(LINE("Done").querySelector(".jrc-x"))'); p.until('Q(".journal-toggle-undo")'); time.sleep(0.1); a = [p.ev('FOOT()'), p.ev('AT().cls'), p.ev('NAMES()')]
    p.key('Enter'); p.until('NAMES().indexOf("Done") >= 0'); time.sleep(0.15); b = [p.ev('FOOT()'), p.ev('AT().value'), p.ev('NAMES()')]
    r.rec('UN-toggle', a[0] == ['Removed Done (its 2 marks stay saved). Undo'] and a[1] == 'journal-toggle-undo' and 'Done' not in a[2] and b[1] == 'Done' and b[2][0] == 'Done' and b[0][0].startswith('Restored Done with its 2 marks.'), [a, b])
    p.click('(LINE("Status").querySelector(".jrc-x"))'); p.until('Q(".journal-field-undo")'); time.sleep(0.1); a = [p.ev('FOOT()'), p.ev('AT().cls'), p.ev('NAMES()')]
    p.key('Enter'); p.until('NAMES().indexOf("Status") >= 0'); time.sleep(0.15); b = [p.ev('FOOT()'), p.ev('AT().value'), p.ev('NAMES()')]
    r.rec('UN-field', len(a[0]) == 1 and a[0][0].startswith('Removed Status') and a[1] == 'journal-field-undo' and 'Status' not in a[2] and b[1] == 'Status' and b[2] == ['Done', 'Status', 'Due', 'Next step', 'Reviewer', 'Notes'] and len(b[0]) == 1, [a, b])
    # an Undo on offer is not taken away by the other side's words: both show until its own side says something else
    p.click('(LINE("Due").querySelector(".jrc-x"))'); p.until('Q(".journal-field-undo")'); p.click('(LINE("Done").querySelector(".jrc-in"))', 3); p.type('Checked'); p.key('Enter'); time.sleep(0.2)
    r.rec('UN-stays', p.ev('SEEN(".journal-field-undo")') and any('Checked' in x for x in p.ev('FOOT()')), p.ev('FOOT()'))

# ---- (2026-12-28, ncols) the Notes lines: one kind under "+ Add column", up to four of them
NB = r"""(function () {
  window.MORE = function (name) { return LINE(name).querySelector('.journal-notes-def-more, .journal-field-def-more'); };
  window.IN = function (name, sel) { return LINE(name).closest('.journal-notes-def').querySelector(sel); };
  window.NLINES = function () { return [].map.call(document.querySelectorAll('#journalNotesDefs .journal-notes-def'), function (d) { return d.querySelector('.jrc-in').value; }); };
  window.NHEADS = function () { return [].filter.call(document.querySelectorAll('#tableHeader th'), function (h) { return /^__JOURNAL_NOTES|____notes/.test(h.getAttribute('data-column') || ''); }).map(function (h) { var c = h.cloneNode(true); [].forEach.call(c.querySelectorAll('button, svg, .ui-resizable-handle, [aria-hidden="true"]'), function (x) { x.remove(); }); return c.textContent.replace(/\s+/g, ' ').trim(); }); };
  window.NVO = function () { var v = (window.__JR.buildStateObject() || {}).viewOptions || {}, o = {}; Object.keys(v).forEach(function (k) { if (/^journal(?:RowNotes|Notes)/.test(k)) o[k] = v[k]; }); return o; };
  window.ICONS = function () { return document.querySelectorAll('#resultsTable .journal-notes-btn').length; };
  window.K0 = window.__MARKED[0];
  return 1; })()"""
class Box:
    """a page with the Notes helpers, and what the notes scenarios ask of it"""
    def __init__(self, r, vo=None, **k): self.p = r.open(vo, **k); self.p.ev(NB)
    def g(self, js): return json.loads(self.p.ev('JSON.stringify(%s)' % js) or 'null')
    def wait(self, s=0.35): time.sleep(s)
    def menu(self): self.p.click('#journalAddColBtn'); self.p.until('Q(".pnb-hm-item")'); return json.loads(self.p.ev(MENU))
    def pick(self, word):
        a = self.menu(); i = next((i for i, x in enumerate(a) if x[0].startswith(word)), -1)
        if i < 0: raise RuntimeError('not in the menu: ' + word + ' ' + str(a))
        self.p.click('(document.querySelectorAll(".pnb-hm-item")[%d])' % i); self.wait(); return a
    def esc(self): self.p.key('Escape'); self.p.until('!Q(".pnb-hm-item")', 1.5)
    def name(self, was, now): self.p.click('(LINE(%s).querySelector(".jrc-in"))' % json.dumps(was), 3); self.p.type(now); self.p.key('Enter'); self.wait()
    def x(self, name): self.p.click('(LINE(%s).querySelector(".jrc-x"))' % json.dumps(name)); self.wait()
    def more(self, name):
        if self.p.ev('MORE(%s).getAttribute("aria-expanded")' % json.dumps(name)) != 'true': self.p.click('(MORE(%s))' % json.dumps(name))
    def tick(self, name, sel): self.p.click('(IN(%s, %s))' % (json.dumps(name), json.dumps(sel))); self.wait()
    def foot(self): return self.p.ev('FOOT()')

def s_notes(r):
    b = Box(r); p = b.p; st = lambda: [p.ev('SEEN("#journalNotesModeDiscussion")'), p.ev('SEEN("#journalNotesExportEnable")'), p.ev('SEEN("#journalNotesSay") ? TXT("#journalNotesSay") : ""'), p.ev('FACTS("Notes")')]
    a = st(); r.rec('NT-line', a == [False, False, '', 'Discussion'] and p.ev('NAMES().slice(-1)[0]') == 'Notes' and p.ev('SEEN("#journalNotesWhoEnable") && !Q("#journalNotesWhoEnable").checked') and not p.ev('!!Q("#journalRowCfgNotes, #journalRowNotesEnable")'), a)
    b.more('Notes'); c = st(); r.rec('NT-open', c == [True, True, 'A thread of notes on each row, each with its author and date.', 'Discussion'] and p.ev('MORE("Notes").getAttribute("aria-controls")') == 'journalNotesOpts', c)
    p.click('#journalNotesModeShared'); b.wait(0.2); d = st(); f1 = b.foot(); p.click('#journalNotesExportEnable'); b.wait(0.2); e = st(); f2 = b.foot()
    r.rec('NT-says', d[2:] == ['One note on each row that everyone can edit.', 'Shared note'] and e[2] == d[2] + " Anyone who gets the report's emails reads the notes." and e[3] == 'Shared notein downloads and emails', [d, e])
    r.rec('NT-told', f1[-1:] == ['Notes is a Shared note: one note on each row that everyone can edit. Save the report so others can edit notes they did not write.'] and f2[-1:] == ['Notes goes out with the report: copies, downloads, scheduled emails and the API carry it with every note on the row, one per line. Save the report to keep it.'], [f1, f2])
    a = b.g('NVO()'); r.rec('NT-kept', a.get('journalRowNotes') is True and a.get('journalNotesMode') == 'shared' and a.get('journalNotesExport') is True and not any(k in a for k in ('journalNotesLabel', 'journalNotesOld', 'journalNotesFirstOff', 'journalNotesMore')), a)
    p.shot('notes_open')
    # x takes it off and keeps its notes; Undo brings it back as it was
    a = b.g('[ICONS(), NHEADS()]'); b.x('Notes'); c = [b.foot(), p.ev('AT().cls'), b.g('[ICONS(), NHEADS(), NLINES(), NVO()]')]
    r.rec('NT-off', a[0] == 36 and a[1] == ['Notes'] and c[0] == ['Removed Notes (its 2 notes stay saved). Undo'] and c[1] == 'journal-notes-undo' and c[2][:3] == [0, [], []] and not c[2][3].get('journalRowNotes'), [a, c])
    p.key('Enter'); b.wait(0.6); c = [b.foot(), p.ev('AT().value'), b.g('[ICONS(), NHEADS(), NLINES(), NVO()]'), p.ev('FACTS("Notes")')]
    r.rec('NT-undo', c[0] == ['Restored Notes with its 2 notes.'] and c[1] == 'Notes' and c[2][:3] == [36, ['Notes'], ['Notes']] and c[2][3].get('journalNotesMode') == 'shared' and c[3] == 'Shared notein downloads and emails', c)
    # ...and so does "+ Add column", later on
    b.x('Notes'); a = b.pick('Notes'); b.wait(0.4); c = [b.foot(), p.ev('AT().value'), b.g('[ICONS(), NHEADS(), NLINES()]')]
    r.rec('NT-back', a[-1] == ['Notescomes back with its notes', False, ''] and c[0] == ['Notes is back, with any notes written in it. There is a note icon on every row, in the table and in grouped rows, and at the start of each row in a pivot. Save the report to keep it.'] and c[1] == 'Notes' and c[2] == [36, ['Notes'], ['Notes']], [a[-1], c])
    # a report that never had any
    b = Box(r, dict(ALL, journalRowNotes=False)); p = b.p; a0 = b.g('[ICONS(), NLINES()]'); a = b.pick('Notes'); b.wait(0.4); c = [b.foot(), b.g('AT()'), b.g('[ICONS(), NHEADS(), NVO()]'), p.ev('MORE("Notes").getAttribute("aria-expanded")')]
    r.rec('NT-new', a0 == [0, []] and a[-1][0] == 'Notesa discussion or a shared note' and c[0] == ['Added a Notes column called Notes. There is a note icon on every row, in the table and in grouped rows, and at the start of each row in a pivot. Rename it if you like, then save the report to keep it.'] and c[1]['value'] == 'Notes' and c[1]['sel'] == '0-5' and c[2] == [36, ['Notes'], {'journalRowNotes': True}] and c[3] == 'true', [a0, a[-1], c])
    b.x('Notes'); c = [b.foot(), b.g('NVO()')]; r.rec('NT-off2', c[0] == ['Removed Notes (its 2 notes stay saved). Undo'] and not any(c[1].values()), c)
    # no row key: Notes can be had all the same (pivot rows), the others say what they wait for
    b = Box(r, NEW); p = b.p; lock = p.ev('TXT("#journalRowCfgLock")'); a = b.menu(); b.esc(); b.pick('Notes'); c = [b.foot(), p.ev('FACTS("Notes")'), b.g('[ICONS(), NVO()]')]; d = b.menu()
    r.rec('NT-nokey', lock == 'Choose the row key first. Then you can give every row a checkbox, a pick list, a date, a text, a lookup or notes. (Notes on pivot rows need no key.)' and [x[1] for x in a] == [True] * 5 + [False] and all(x[2] == lock or lock in x[0] for x in a[:5])
          and c[0] == ['Added a Notes column called Notes. There is a note icon at the start of each row in a pivot. The table and grouped rows show it once there is a row key. Rename it if you like, then save the report to keep it.'] and c[1] == 'Discussionon pivot rows only: in the table it needs the row key' and c[2] == [0, {'journalRowNotes': True}], [lock, a, c])
    r.rec('NT-nokey2', d[-1][0].startswith('Notes') and d[-1][1] and 'A second Notes column needs the row key first.' in d[-1][0] + d[-1][2], d[-1]); b.esc()
    # the key is ticked: the line says so no more, and Options and the name stay as they are
    p.ev('LINE("Notes").querySelector(".jrc-in").focus(); 1')
    for v in KEY: p.click('(document.querySelector("#journalKeyColumnsBox input[value=\\"%s\\"]"))' % v)
    b.wait(0.6); c = [p.ev('FACTS("Notes")'), b.g('[ICONS(), NHEADS()]'), p.ev('SEEN("#journalNotesModeDiscussion")')]; r.rec('NT-keyed', c == ['Discussion', [36, ['Notes']], True], c)

def s_notes2(r):
    b = Box(r); p = b.p
    a = b.pick('Notes'); c = [b.foot(), b.g('AT()'), b.g('[NLINES(), NHEADS(), NVO()]'), p.ev('MORE("Notes 2").getAttribute("aria-expanded")')]; m = (c[2][2].get('journalNotesMore') or [{}])[0]
    r.rec('NC-add', c[0] == ['Added a Notes column called Notes 2. There is a note icon on every row, in the table and in grouped rows. Rename it if you like, then save the report to keep it.'] and c[1]['value'] == 'Notes 2' and c[1]['sel'] == '0-7'
          and c[2][:2] == [['Notes', 'Notes 2'], ['Notes', 'Notes 2']] and m == {'key': m.get('key'), 'label': 'Notes 2'} and re.fullmatch('n[a-z0-9]{6,12}', m['key'] or '') and c[3] == 'true', c)
    # its name: one only typed never becomes an old name; the heading, its Who and When and the control names follow
    b.name('Notes 2', 'PI notes'); a = [b.foot(), b.g('[NLINES(), NHEADS(), NVO().journalNotesMore]'), p.ev('IN("PI notes", ".journal-notes-def-remove").getAttribute("aria-label")'), p.ev('IN("PI notes", ".journal-notes-who-cb").getAttribute("aria-label")')]
    r.rec('NC-name', a[0] == ['Named it PI notes. Save the report to keep it.'] and a[1] == [['Notes', 'PI notes'], ['Notes', 'PI notes'], [dict(m, label='PI notes')]] and a[2:] == ['Remove the Notes column PI notes', 'Who: a column PI notes last by'], a)
    # each has settings of its own
    b.tick('PI notes', '.journal-notes-type[value="shared"]'); b.tick('PI notes', '.journal-notes-export-cb'); b.tick('PI notes', '.journal-notes-who-cb[data-kind="on"]'); f = b.foot(); a = b.g('[NVO(), NHEADS(), [FACTS("Notes"), FACTS("PI notes")]]')
    r.rec('NC-own', a[0] == {'journalRowNotes': True, 'journalNotesMore': [{'key': m['key'], 'label': 'PI notes', 'mode': 'shared', 'export': True, 'when': True}]} and a[1] == ['Notes', 'PI notes', 'PI notes last on'] and a[2] == ['Discussion', 'Shared notein downloads and emails'] and f == ['The table now has a column PI notes last on: the day of the newest note on each row. Private notes are left out.'], [a, f])
    p.shot('notes_two')
    # saved, then renamed: the old name is kept, once, and not the one it goes back to
    p.ev('window.Penumbra.journalMarkLoadedNotes(__JR.buildStateObject().viewOptions); 1'); b.name('PI notes', 'Dean notes'); f = b.foot(); a = [b.g('NVO().journalNotesMore[0].oldLabels')]; b.name('Dean notes', 'Chair notes'); a.append(b.g('NVO().journalNotesMore[0].oldLabels')); b.name('Chair notes', 'PI notes'); a.append(b.g('NVO().journalNotesMore[0].oldLabels || null'))
    b.name('Notes', 'Staff notes'); a.append(b.g('[NVO().journalNotesLabel, NVO().journalNotesOld, NHEADS()]'))
    r.rec('NC-old', f == ['Named it Dean notes. Filters, snippets and scheduled tasks that say PI notes keep working. Save the report to keep it.'] and a == [['PI notes'], ['PI notes'], None, ['Staff notes', ['Notes'], ['Staff notes', 'PI notes', 'PI notes last on']]], [f, a])
    # names it cannot have: the name before it stays, and the line says why
    bad = []
    for n in ('Staff notes', 'Status', 'TITLE', 'Notes', 'Staff notes last by', 'a, b', 'x|y', ''):
        b.name('PI notes', n) if n else (p.click('(LINE("PI notes").querySelector(".jrc-in"))', 3), p.ev('document.activeElement.value = ""; 1'), p.key('Enter'), b.wait())
        t = b.foot(); bad.append([n, b.g('NLINES()'), bool(t and t[-1].endswith('It is still PI notes.'))])
    r.rec('NC-taken', all(x[1] == ['Staff notes', 'PI notes'] and x[2] for x in bad), bad)
    # ...nor can another kind have a Notes column's
    b.name('Due', 'PI notes last on'); a = [b.g('NAMES()'), b.foot()]; b.name('Due', 'staff NOTES'); a.append(b.g('NAMES()')); r.rec('NC-theirs', 'Due' in a[0] and 'Due' in a[2] and 'PI notes last on' not in a[0], a)

    # saved so in earlier days (or put in by hand): a toggle and a Notes column of one name, a Notes column called what a data column is
    b = Box(r, dict(ALL, journalToggles=[{'key': 'toggle1', 'label': 'internal'}], journalNotesMore=[{'key': 'n1a', 'label': 'Internal'}, {'key': 'n2b', 'label': 'Title'}])); t = b.p.ev('TXT("#journalToggleWarn")')
    r.rec('NC-warned', '\u201CInternal\u201D is also the name of a Notes column - rename this toggle.' in t and 'A data column is already named \u201CTitle\u201D - rename this Notes column.' in t, t)

def s_notes3(r):   # taken off, brought back, up to four
    b = Box(r); p = b.p; b.pick('Notes'); k = b.g('NVO().journalNotesMore[0].key')
    # never saved, nothing in it: gone for good but for Undo
    b.x('Notes 2'); a = [b.foot(), b.g('[NLINES(), NHEADS(), NVO()]'), b.menu()]; b.esc(); r.rec('ND-dropped', a[0] == ['Removed Notes 2. Undo'] and a[1] == [['Notes'], ['Notes'], {'journalRowNotes': True}] and len(a[2]) == 6, a)
    p.click('.journal-notes-undo'); b.wait(); a = [b.foot(), b.g('[NLINES(), NHEADS(), NVO().journalNotesMore]'), p.ev('AT().value')]; r.rec('ND-undo', a == [['Restored Notes 2.'], [['Notes', 'Notes 2'], ['Notes', 'Notes 2'], [{'key': k, 'label': 'Notes 2'}]], 'Notes 2'], a)
    # saved, with notes in it: kept, and offered by name
    p.ev('(function () { var J = window.__J, K = K0 + "\\u2405%s"; J.notes[K] = [{ ID: 921, REPORT_ID: 7, SCOPE: "row", ROW_KEY: K0, NOTE_COL: "%s", NOTE_TEXT: "for the PI", CREATED_BY: "kim", CREATED_AT: "2026-10-03 08:00:00", PARENT_ID: null }]; J.counts[K] = 1; window.Penumbra.journalMarkLoadedNotes(__JR.buildStateObject().viewOptions); window.Penumbra.loadJournalRowNotes(); return 1; })()' % (k, k)); b.wait()
    n = lambda: b.g('[[].map.call(document.querySelectorAll("#resultsTable .journal-notes-btn.has-notes"), function (e) { return e.closest("td").getAttribute("data-column").replace("__JOURNAL_NOTES", "") + ":" + (/^\\d+/.exec(e.textContent.trim()) || [""])[0]; }), NHEADS()]'); a = [n()]
    b.x('Notes 2'); a += [b.foot(), b.g('NVO().journalNotesMore'), n()]; c = b.menu(); b.esc()
    r.rec('ND-kept', a[0] == [[':2', '__%s:1' % k], ['Notes', 'Notes 2']] and a[1] == ['Removed Notes 2 (its 1 note stays saved). Undo'] and a[2] == [{'key': k, 'label': 'Notes 2', 'off': True}] and a[3] == [[':2'], ['Notes']] and c[-1] == ['Notes: Notes 2removed, comes back with its note', False, ''], [a, c[-2:]])
    b.pick('Notes: Notes 2'); b.wait(0.5); a = [b.foot(), b.g('NVO().journalNotesMore'), n()]; r.rec('ND-back', a[0][0].startswith('Notes 2 is back, with any notes written in it. There is a note icon on every row') and a[1] == [{'key': k, 'label': 'Notes 2'}] and a[2] == [[':2', '__%s:1' % k], ['Notes', 'Notes 2']], a)
    # the first one off while another stays, and back in its place
    b.name('Notes', 'Staff'); b.x('Staff'); a = [b.foot(), b.g('[NLINES(), NHEADS(), NVO()]')]; c = b.menu(); b.esc(); b.pick('Notes: Staff'); b.wait(0.5); d = b.g('[NLINES(), NHEADS(), NVO().journalNotesFirstOff || null]')
    r.rec('ND-first', a[0] == ['Removed Staff (its 2 notes stay saved). Undo'] and a[1][:2] == [['Notes 2'], ['Notes 2']] and a[1][2].get('journalNotesFirstOff') is True and a[1][2].get('journalRowNotes') is True and [x[0] for x in c[-2:]] == ['Notesa discussion or a shared note', 'Notes: Staffremoved, comes back with its 2 notes'] and d == [['Staff', 'Notes 2'], ['Staff', 'Notes 2'], None], [a, c[-2:], d])
    # its name went to another column meanwhile: another one for it, the old one kept
    b.x('Notes 2'); p.ev('$(LINE("Due").querySelector(".jrc-in")).val("Notes 2").trigger("change"); 1'); b.wait(); a = [b.g('NAMES()'), b.foot()]; b.name('Status', 'Dean'); b.pick('Notes: Notes 2'); a.append(b.g('NLINES()'))
    r.rec('ND-renamed', a[0].count('Notes 2') == 1 and a[2] == ['Staff', 'Notes 3'], a)
    # four at the most
    b.pick('Notes'); b.pick('Notes'); a = [b.g('NLINES()'), b.g('NHEADS()')]; c = b.menu()[-1]; b.esc(); r.rec('ND-four', a[0] == a[1] and len(a[0]) == 4 and len(set(a[0])) == 4 and c[1] and 'A report can have up to 4 Notes columns.' in c[0] + c[2], [a, c])
    p.shot('notes_four')
    # all off, one after the other: row notes are off, and each of them is still on offer
    for x in list(a[0]): b.x(x)
    a = [b.g('[NLINES(), NHEADS(), ICONS(), NVO()]'), [x[0] for x in b.menu()[5:]]]; b.esc()
    r.rec('ND-none', a[0][:3] == [[], [], 0] and not a[0][3].get('journalRowNotes') and not a[0][3].get('journalNotesFirstOff') and a[1][0].startswith('Notesa discussion') and [x[:12] for x in a[1][1:]] == ['Notes: Staff', 'Notes: Notes'], a)
    b.pick('Notes: Notes 3'); b.wait(0.5); a = b.g('[NLINES(), NHEADS(), NVO()]'); r.rec('ND-one', a[:2] == [['Notes 3'], ['Notes 3']] and a[2].get('journalNotesFirstOff') is True and a[2].get('journalRowNotes') is True, a)

DDLN = 'ALTER TABLE NC_REPORTING.PENUMBRA_JOURNAL ADD (NOTE_COL VARCHAR2(40 CHAR));'
def s_noteready(r):   # the journal table has not the new column yet
    b = Box(r, set={'__COLSREADY': False}); p = b.p; p.ev('window.__CLIP = []; navigator.clipboard.writeText = function (t) { __CLIP.push(t); return Promise.resolve(); }; 1')
    b.pick('Notes'); b.wait(); a = [b.foot(), b.g('NLINES()'), p.ev('TXT("#journalToggleStatus code")')]; p.ev('Q("#journalToggleStatus .journal-field-copyddl") && 1') and p.click('#journalToggleStatus .journal-field-copyddl'); b.wait(0.15); a += [b.g('__CLIP'), p.ev('TXT("#journalToggleStatus .journal-field-copyddl")')]
    r.rec('NR-ddl', len(a[0]) == 1 and a[0][0].startswith('A second Notes column needs an update to the journal tables first') and a[1] == ['Notes'] and a[2] == DDLN and a[3] == [DDLN] and a[4] == 'Copied', a)
    p.ev('window.__MAYINSTALL = false; 1'); b.pick('Notes'); b.wait(); a = b.foot(); r.rec('NR-ask', len(a) == 1 and a[0].endswith('Ask an administrator.') and 'ALTER' not in a[0], a)
    p.ev('window.__COLSREADY = "gone"; 1'); b.pick('Notes'); b.wait(); a = b.foot(); r.rec('NR-unsure', a == ['The Notes column was not added: the journal tables could not be checked just now. Try again in a moment.'] and b.g('NLINES()') == ['Notes'], a)
    # it is there since: the next try goes through
    p.ev('window.__COLSREADY = undefined; 1'); b.pick('Notes'); b.wait(0.5); a = b.g('[NLINES(), NHEADS()]'); r.rec('NR-since', a == [['Notes', 'Notes 2']] * 2, a)
    # the first one needs none of it
    b = Box(r, dict(ALL, journalRowNotes=False), set={'__COLSREADY': False}); b.pick('Notes'); b.wait(0.4); a = b.g('[NLINES(), ICONS()]'); r.rec('NR-first', a == [['Notes'], 36], a)

def s_pop(r):
    p = r.open(); me = 'w%d' % id(p); p.ev('document.getElementById("journalRowConfig").setAttribute("data-me", "%s"); __JR.popOutAdminWindow(); 1' % me); q = None; t0 = time.time()
    while not q and time.time() - t0 < 8:
        time.sleep(0.3)
        for x in r.lab.others(p, r.pages):
            try: q = x if x.ev('(document.getElementById("journalRowConfig") || { getAttribute: function () { return ""; } }).getAttribute("data-me")') == me else None
            except RuntimeError: pass   # a window still on its way
            if q: break
    if not q: r.rec('PO-menu', False, 'no window with the panel'); return
    q.t = dict(q.t, main=False); r.pages.insert(0, q); q.size(1100, 900); time.sleep(0.3)
    q.click('#journalAddColBtn'); m = [q.ev('document.querySelectorAll(".pnb-hm-item").length'), p.ev('document.querySelectorAll(".pnb-hm-item").length')]; r.rec('PO-menu', m == [6, 0], m)
    q.key('ArrowDown'); q.key('Enter'); q.until('document.activeElement.value === "Status 2"'); a = q.ev('[document.activeElement.value, !!document.activeElement.closest(".is-open")]'); r.rec('PO-add', a == ['Status 2', True], a)
    q.click('#journalKeyChangeBtn'); note = lambda: q.ev('document.getElementById("journalKeyUniqueNote").textContent.replace(/\\s+/g, " ").trim()')
    for v in ('TITLE', 'PROTOCOL TYPE'): q.click('(document.querySelector("#journalKeyColumnsBox input[value=\\"%s\\"]"))' % v); time.sleep(0.15)
    a = note(); p.ev('window.Penumbra.journalMarkLoadedKey(); 1'); time.sleep(0.25); b = note()
    r.rec('PO-saved', 'The report is saved with the key PROTOCOL NO. + PROTOCOL TYPE' in a and b == '\u2713 Unique across all 36 rows.', [a, b])
    # a column removed there: Undo has the focus, and brings it back
    x = lambda n: '([].filter.call(document.querySelectorAll("#journalRowConfig .jrc-row"), function (r) { var i = r.querySelector(".jrc-in"); return i && i.value === "%s"; })[0].querySelector(".jrc-x"))' % n
    names = lambda: q.ev('[].map.call(document.querySelectorAll("#journalRowConfig .jrc-in"), function (i) { return i.value; })'); q.click('#journalKeyColumnsBox input[value="TITLE"]'); q.click('#journalKeyColumnsBox input[value="PROTOCOL TYPE"]'); time.sleep(0.2); o = []
    for n, u in (('Done', 'journal-toggle-undo'), ('Due', 'journal-field-undo')):
        q.click(x(n)); q.until('document.querySelector(".%s")' % u); time.sleep(0.15); o.append([n in names(), q.ev('document.activeElement.className')]); q.key('Enter'); q.until('!document.querySelector(".%s")' % u, 2); time.sleep(0.15); o[-1] += [n in names(), q.ev('document.activeElement.value')]
    r.rec('PO-undo', o == [[False, 'journal-toggle-undo', True, 'Done'], [False, 'journal-field-undo', True, 'Due']], o)
    # someone types an option's name there while the values come in: the box stays theirs (the key saved first: under another one they are held aside)
    p.ev('window.Penumbra.journalMarkLoadedKey(); 1'); time.sleep(0.25)
    row = '([].filter.call(document.querySelectorAll("#journalRowConfig .jrc-row"), function (r) { var i = r.querySelector(".jrc-in"); return i && i.value === "Status"; })[0].parentNode)'
    if not q.ev(row + '.classList.contains("is-open")'): q.click('(%s.querySelector(".journal-field-def-more"))' % row)
    q.click('(%s.querySelector(".journal-field-opt-label"))' % row, 3); q.type('Queued')
    p.ev('window.Penumbra.fields.onLoad({ field_ready: true, fields: { status: { zz: { v: "o4", by: "a", at: "" } } } }, 9999); 1'); time.sleep(0.4); a = q.ev('[document.activeElement.className, document.activeElement.value]'); q.key('Enter'); time.sleep(0.2); b = q.ev(row + '.querySelector(".pnb-pick-pill").textContent'); c = p.ev('Object.keys((window._penumbraFieldState || {}).status || {}).join()')
    r.rec('PO-typing', 'journal-field-opt-label' in a[0] and a[1] == 'Queued' and b == 'Queued' and c == 'zz', [a, b, c])
    q.ev('document.activeElement.blur(); 1'); p.ev('window.__queryWait = 500; window.__queryResponse = { data: [] }; $("#executeQuery").trigger("click"); 1'); q.until('/No rows/.test(document.getElementById("journalKeyUniqueNote").textContent)', 4)
    time.sleep(0.1); r.rec('PO-run', note().startswith('No rows in this run to check it against.') and q.ev('document.getElementById("journalAddToggleBtn").disabled'), note())

def s_palette(r):
    p = r.open(); p.ev('(function () { window.toggleConsole = window.toggleConsole || function () {}; var s = document.createElement("script"); s.src = window.__PAL || "penumbra_palette.js"; s.onload = function () { window.__palOn = 1; }; document.head.appendChild(s); })(); 1')
    if not p.until('window.__palOn && window.PenumbraPalette && window.PenumbraPalette.open', 8): r.rec('PA-rows', False, 'no palette: ' + str(p.ev('JSON.stringify([window.__palOn, typeof window.PenumbraPalette, window.__errors])'))[:300]); return
    p.ev('window.penumbra_vars.canEditReport = true; window.PenumbraPalette.open("report journal"); 1'); time.sleep(0.5)
    rows = lambda: json.loads(p.ev('JSON.stringify(window.PenumbraPalette.rows().map(function (x) { return x.text; }))'))
    a = rows(); want = ['Who: a column Done by', 'Include notes in downloads and emails: Notes', 'Only values from the list: Reviewer', 'Allow file attachments']
    r.rec('PA-rows', all(any('View Options: ' + w in x for x in a) for w in want) and not any('PROTOCOL' in x or 'In a week' in x for x in a), a[:14])
    p.ev('window.PenumbraPalette.close(); window.PenumbraPalette.open("only values"); 1'); time.sleep(0.5); a = rows(); n = next((i for i, x in enumerate(a) if 'Only values from the list: Reviewer' in x), -1)
    closed = not p.ev('SEEN(".journal-lookup-strict-in")')
    if n >= 0: p.ev('window.PenumbraPalette.select(%d); 1' % n); time.sleep(0.1); p.key('Enter'); time.sleep(0.8)
    r.rec('PA-opens', n >= 0 and closed and p.ev('SEEN(".journal-lookup-strict-in") && document.activeElement === Q(".journal-lookup-strict-in")') and not p.ev('Q(".journal-lookup-strict-in").checked'), [n, closed, p.ev('AT()'), a[:4]])
    # its line drawn again between the list and the pick (the tab that opens does that): it finds the new one
    p.ev('(function () { var m = LINE("Reviewer").querySelector(".journal-field-def-more"); if (m.getAttribute("aria-expanded") === "true") m.click(); window.PenumbraPalette.open("only values"); })(); 1'); time.sleep(0.5); a = rows(); n = next((i for i, x in enumerate(a) if 'Only values from the list: Reviewer' in x), -1); p.ev('window.Penumbra.fields.render(); 1')
    if n >= 0: p.ev('window.PenumbraPalette.select(%d); 1' % n); time.sleep(0.1); p.key('Enter'); time.sleep(0.8)
    r.rec('PA-moved', n >= 0 and p.ev('SEEN(".journal-lookup-strict-in") && document.activeElement === Q(".journal-lookup-strict-in")'), [n, p.ev('AT()'), a[:4]])
    # a Notes column's Include is under its Options: they open, and it is there to be ticked
    p.ev('window.PenumbraPalette.open("include notes"); 1'); time.sleep(0.5); a = rows(); n = next((i for i, x in enumerate(a) if 'Include notes in downloads and emails: Notes' in x), -1); closed = not p.ev('SEEN("#journalNotesExportEnable")')
    if n >= 0: p.ev('window.PenumbraPalette.select(%d); 1' % n); time.sleep(0.1); p.key('Enter'); time.sleep(0.8)
    r.rec('PA-notes', n >= 0 and closed and p.ev('SEEN("#journalNotesExportEnable") && AT().id === "journalNotesExportEnable" && !Q("#journalNotesExportEnable").checked'), [n, closed, p.ev('AT()'), a[:4]])

FIT = r"""(function (w) { document.getElementById("admWrapper").style.width = w + "px"; var o = [], b = document.getElementById("journalRowConfig"), r = b.getBoundingClientRect();
  [].forEach.call(b.querySelectorAll("*"), function (e) { var x = e.getBoundingClientRect(); if (x.width && (x.right > r.right - 1 || x.left < r.left + 1)) o.push("out: " + e.tagName + "." + e.className + " " + Math.round(x.right - r.right)); });
  [].forEach.call(b.querySelectorAll(".jrc-row, .journal-field-opt, .jrc-part, .journal-lookup-row, .journal-date-row, .journal-date-picks > div, .jrc-facts, .jrc-acts, .journal-keycol-box"), function (row) { var k = [].filter.call(row.children, function (c) { return c.getClientRects().length; }), i, j;
    for (i = 0; i < k.length; i++) for (j = i + 1; j < k.length; j++) { var A = k[i].getBoundingClientRect(), B = k[j].getBoundingClientRect(); if (Math.min(A.right, B.right) - Math.max(A.left, B.left) > 1 && Math.min(A.bottom, B.bottom) - Math.max(A.top, B.top) > 1) o.push("over: " + k[i].className + " / " + k[j].className); } });
  [].forEach.call(b.querySelectorAll(".jrc-btn, .jrc-name, .jrc-type, .pnb-pick-pill, .jrc-rowname, .journal-keycol-chip"), function (e) { if (e.getClientRects().length && e.scrollWidth > e.clientWidth + 1) o.push("cut: " + e.className + " " + e.textContent.slice(0, 20)); });
  return JSON.stringify(o.slice(0, 4)); })(%d)"""
def s_fit(r):
    p = r.open(w=1700, h=1500)
    h = json.loads(p.ev('JSON.stringify([].map.call(document.querySelectorAll("#journalRowConfig .jrc-row"), function (e) { return Math.round(e.getBoundingClientRect().height); }))')); tall = p.ev('Math.round(Q("#journalRowConfig").getBoundingClientRect().height)')
    r.rec('LK-lines', len(h) == 6 and [h[0], h[2], h[3], h[5]] == [min(h)] * 4 and max(h) <= (65 if FOX else 50) and tall <= 505, [h, tall])   # (Firefox breaks the lookup's line once more)   # (nofiles) 460 and the Files part; (whowhen) Who and When took room: a pick list's options and a lookup's source may take a second line; time.sleep(0.1); p.shot('lines')
    # with everything open, the key's chips and a warning under them too; terminal has the widest letters of the 22 themes
    p.ev('document.querySelectorAll(".journal-field-def-more, .journal-notes-def-more").forEach(function (b) { b.click(); }); Q("#journalKeyChangeBtn").click(); Q("#journalKeyColumnsBox input[value=TITLE]").click(); 1'); time.sleep(0.2)
    bad = {} if p.ev('SEEN("#journalKeyColumnsBox") && SEEN(".journal-rowcfg-keywarn")') else {'the key': 'its chips and the warning are not on screen'}
    for t in ('terminal', 'default', 'wolfpack'):
        p.ev('__JR.applyTheme("theme-%s")' % t)
        for w in (330, 400, 540, 671, 673, 851, 1211, 1213, 1600):
            o = json.loads(p.ev(FIT % w))
            if o: bad['%s %d' % (t, w)] = o
    r.rec('LK-fit', not bad, bad); p.shot('open')

def s_colours(r):
    p = r.open(h=1400); p.ev('document.querySelectorAll(".journal-field-def-more, .journal-notes-def-more").forEach(function (b) { b.click(); }); 1'); p.hover('(LINE("Status").querySelector(".jrc-facts"))'); low = []
    for t in THEMES:
        p.ev('__JR.applyTheme("theme-%s")' % t)
        for wait in (0.03, 0.5):   # looked at again before it is called too weak: a colour can still be on its way
            time.sleep(wait); c = json.loads(p.ev('JSON.stringify(CONTRAST(document.getElementById("journalRowConfig")).slice(0, 2))'))
            if c[0][0] >= 4.5: break
        low += [[c[0][0], t, c[0][1]]]
    low.sort(); r.rec('LK-contrast', len(low) == 22 and low[0][0] >= 4.5, low[:4])
    # the measure itself: grey on grey is found
    p.ev('Q("#journalColsSome").style.cssText = "color:#777;background:#999"; 1'); time.sleep(0.1); c = json.loads(p.ev('JSON.stringify(CONTRAST(document.getElementById("journalRowConfig")).slice(0, 1))')); r.rec('LK-measure', c[0][0] < 2, c)
    # by keyboard every stop shows a ring; and in forced colours a name box shows its frame
    p.ev('Q("#journalColsSome").style.cssText = ""; __JR.applyTheme("theme-terminal"); var a = document.createElement("button"); a.id = "START"; Q("#journalRowConfig").before(a); a.focus(); 1'); stops, bare = 0, []
    for _ in range(60):
        p.key('Tab'); x = json.loads(p.ev('(function () { var a = document.activeElement, s = getComputedStyle(a); return JSON.stringify(a.closest("#journalRowConfig") ? [a.id || a.className, s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 1] : null); })()'))
        if x is None: break
        stops += 1; bare += [] if x[1] else [x[0]]
    r.rec('LK-rings', stops >= 25 and not bare, [stops, bare])

def s_forced(r):   # Windows contrast themes: a name box shows its frame
    p = r.open(theme='terminal', forced=True); on = p.ev('matchMedia("(forced-colors: active)").matches'); p.move(5, 1090)
    x = json.loads(p.ev('(function () { var i = LINE("Due").querySelector(".jrc-in"), s = getComputedStyle(i), g = getComputedStyle(LINE("Due").querySelector(".jrc-ico")); return JSON.stringify([s.borderTopStyle, s.borderTopWidth, s.borderTopColor, g.stroke]); })()'))
    r.rec('LK-forced', on and x[0] == 'solid' and x[1] == '1px' and x[2] not in ('rgba(0, 0, 0, 0)', 'transparent'), x)

def s_touch(r):
    p = r.open(cw=390, w=390, h=1500, theme='terminal', mobile=True); no = p.ev('matchMedia("(hover: none)").matches')
    x = json.loads(p.ev('JSON.stringify([].map.call(document.querySelectorAll("#journalRowConfig .jrc-in"), function (e) { var c = getComputedStyle(e).borderTopColor; return c !== "rgba(0, 0, 0, 0)" && c !== "transparent"; }))'))
    r.rec('LK-touch', no and len(x) == 6 and all(x), [no, x])
    p.ev('document.querySelectorAll(".journal-field-def-more, .journal-notes-def-more").forEach(function (b) { b.click(); }); 1'); time.sleep(0.15)
    s = json.loads(p.ev('JSON.stringify([].filter.call(document.querySelectorAll("#journalRowConfig button, #journalRowConfig input:not([type=checkbox]):not([type=radio]), #journalRowConfig select"), function (e) { var r = e.getBoundingClientRect(); return r.width && Math.min(r.width, r.height) < 24; }).map(function (e) { return e.className; }))'))
    r.rec('LK-taps', not s, s); p.shot('touch')

# ---- (2026-12-28, whowhen) Who and When on each column's line, and the row notes' two
WHO = r'''(function () {
  window.HEADS = function () { return [].map.call(document.querySelectorAll('#tableHeader th[data-column^="__JOURNAL"]'), function (h) { return h.getAttribute('data-column').replace('__JOURNAL_', ''); }); };
  window.WHOS = function () { return HEADS().filter(function (h) { return /^(BY|ON)__/.test(h); }); };
  window.WB = function (name, k) { return LINE(name).querySelector('.journal-who-cb[data-kind="' + k + '"]'); };
  window.TICKS = function () { var o = {}; NAMES().forEach(function (n) { if (WB(n, 'by')) o[n] = (WB(n, 'by').checked ? 'w' : '') + (WB(n, 'on').checked ? 'n' : ''); }); return o; };
  window.VO = function () { var v = (window.__JR.buildStateObject() || {}).viewOptions || {}, o = { all: v.journalToggleWho === undefined ? null : v.journalToggleWho };
    (v.journalToggles || []).concat(v.journalFields || []).forEach(function (d) { o[d.key] = (d.who ? 'w' : '') + (d.when ? 'n' : ''); }); o.notes = (v.journalNotesWho ? 'w' : '') + (v.journalNotesWhen ? 'n' : ''); return o; };
  window.CELL = function (key, col) { var i = window.__rowsFixture.map(window.__keyOf).indexOf(key), t = document.querySelector('#resultsTable > tbody > tr[data-row-index="' + i + '"]') || document.querySelectorAll('#resultsTable > tbody > tr')[i]; var c = t && t.querySelector('td[data-column="__JOURNAL_' + col + '"]'); return c ? c.textContent.trim() : null; };
  window.SEENROWS = function () { return [].filter.call(document.querySelectorAll('#resultsTable > tbody > tr'), function (t) { return t.getClientRects().length && !t.classList.contains('search-hidden'); }).length; };
  return 1; })()'''
OFF = dict(ALL, journalToggleWho=False)
def s_who(r):
    p = r.open(); p.ev(WHO); g = lambda js: json.loads(p.ev('JSON.stringify(%s)' % js)); wait = lambda: time.sleep(0.45)
    both = {n: 'wn' for n in ('Done', 'Status', 'Due', 'Next step', 'Reviewer')}
    a = [g('TICKS()'), g('WHOS()'), g('VO()'), p.ev('Q("#journalNotesWhoEnable").checked || Q("#journalNotesWhenEnable").checked')]
    p.ev('window.VOSTART = JSON.parse(JSON.stringify(__JR.buildStateObject())); 1')
    r.rec('WH-old', a[0] == both and len(a[1]) == 10 and a[2]['all'] is True and a[2]['toggle1'] == '' and a[2]['due'] == '' and a[3] is False, a)
    p.click('(WB("Done", "by"))'); wait(); a = [g('TICKS()'), g('WHOS()'), g('VO()'), p.ev('document.activeElement === WB("Done", "by")'), p.ev('FOOT()')]
    r.rec('WH-one', a[0] == dict(both, Done='n') and len(a[1]) == 9 and 'BY__toggle1' not in a[1] and 'ON__toggle1' in a[1] and a[2]['all'] is None and a[2]['toggle1'] == 'n' and a[2]['status'] == 'wn', a[:3])
    s = g('''(function () { var o = window.VOSTART, n = __JR.buildStateObject(), f = function (a, b) { return __JR._pnbScRows({ state: a, authorized: 'public', tags: [], enc: false }, b, 'public', [], false).filter(function (x) { return /^viewOptions[.]journal/.test(x.key); }).map(function (x) { return x.k + ': ' + x.v; }); };
      return [f(o, n), f(n, o), f(o, o)]; })()'''); w = ['View Options: Journal row toggles: changes Done']; r.rec('WH-says', s == [w, w, []], s)
    r.rec('WH-stays', a[3] and a[4] == ['The column Done by is off. Who set each row is still kept: hover its cell.'], a[3:])
    p.key('Tab'); r.rec('WH-tab', p.ev('document.activeElement === WB("Done", "on")'), p.ev('AT()'))
    p.click('(WB("Done", "by"))'); wait(); a = [g('VO()'), g('WHOS()'), p.ev('CELL(__MARKED[0], "BY__toggle1")'), p.ev('CELL(__MARKED[0], "ON__toggle1")'), p.ev('FOOT()')]
    r.rec('WH-back', a[0]['all'] is True and a[0]['toggle1'] == '' and a[0]['due'] == '' and len(a[1]) == 10, a[:2]); r.rec('WH-cells', a[2:4] == ['pat', '2026-10-01'] and a[4] == ['The table now has a column Done by: who set each row.'], a[2:])
    p.ev('$("#journalAddDateBtn").trigger("click"); 1'); p.until('NAMES().indexOf("Due 2") >= 0'); wait(); a = [g('TICKS()'), g('VO()'), len(g('WHOS()'))]
    r.rec('WH-new', a[0] == dict(both, **{'Due 2': ''}) and a[1]['all'] is None and a[1]['due'] == 'wn' and a[2] == 10, a)
    p.click('(WB("Due", "on"))'); wait(); p.click('(LINE("Due").querySelector(".jrc-x"))'); p.until('Q(".journal-field-undo")'); time.sleep(0.1); p.key('Enter'); p.until('NAMES().indexOf("Due") >= 0'); wait()
    p.click('(LINE("Done").querySelector(".jrc-x"))'); p.until('Q(".journal-toggle-undo")'); b = g('WHOS()'); p.key('Enter'); p.until('NAMES().indexOf("Done") >= 0'); wait(); a = [g('TICKS()'), g('WHOS()')]
    r.rec('WH-undo', a[0]['Due'] == 'w' and a[0]['Done'] == 'wn' and 'BY__due' in a[1] and 'ON__due' not in a[1] and 'BY__toggle1' not in b and 'BY__toggle1' in a[1], [a, b])
    for old, new in (('Done', 'Checked'), ('Due', 'Deadline')): p.click('(LINE("%s").querySelector(".jrc-in"))' % old, 3); p.type(new); p.key('Enter'); wait()
    a = [g('[WB("Checked", "by"), WB("Deadline", "on")].map(function (b) { return [b.getAttribute("aria-label"), b.closest("label").title]; })'), g('TICKS()')]
    r.rec('WH-rename', a[0][0][0] == 'Who: a column Checked by' and 'Checked by' in a[0][0][1] and a[0][1][0] == 'When: a column Deadline set on' and 'Deadline set on' in a[0][1][1] and a[1]['Checked'] == 'wn' and a[1]['Deadline'] == 'w', a)
    p.ev('window.Penumbra.journalMarkLoadedKey(); 1'); a = g('TICKS()'); r.rec('WH-saved', a['Checked'] == 'wn' and a['Deadline'] == 'w', a)
    # from the old one switch: a column taken away, another one's box changed, and the first put back with both
    p = r.open(); p.ev(WHO); p.click('(LINE("Due").querySelector(".jrc-x"))'); p.until('Q(".journal-field-undo")'); p.click('(WB("Next step", "on"))'); wait()
    p.click('.journal-field-undo'); p.until('NAMES().indexOf("Due") >= 0'); wait(); a = g('TICKS()'); r.rec('WH-undo-old', a == dict(both, **{'Next step': 'w'}), a)
    # a report saved since: each column's own, read back as it was written
    vo = dict(OFF, journalToggles=[dict(T1[0], who=True)], journalFields=[dict(STATUS, when=True), dict(DUE, who=True), NEXT, dict(REV, who=True, when=True)]); vo.pop('journalToggleWho')
    p = r.open(vo); p.ev(WHO); a = [json.loads(p.ev('JSON.stringify([TICKS(), WHOS(), VO()])'))]
    r.rec('WH-read', a[0][0] == {'Done': 'w', 'Status': 'n', 'Due': 'w', 'Next step': '', 'Reviewer': 'wn'} and a[0][1] == ['BY__toggle1', 'ON__status', 'BY__due', 'BY__reviewer', 'ON__reviewer'] and a[0][2]['status'] == 'n' and a[0][2]['nextstep'] == '' and a[0][2]['all'] is None, a)
    a = p.ev('window.Penumbra.journalMergeCols ? window.Penumbra.journalMergeCols([]) : []'); r.rec('WH-names', all(x in a for x in ('Done by', 'Status on', 'Due set by')) and not any(x in a for x in ('Done on', 'Status by', 'Due set on')), a)

def s_whonotes(r):
    p = r.open(OFF); p.ev(WHO); g = lambda js: json.loads(p.ev('JSON.stringify(%s)' % js)); wait = lambda: time.sleep(0.5)
    # the second marked row: lee's note, then a private thread of pat's with a public reply under it; a third row: a private one alone
    p.ev('''(function () { var J = window.__J, K = window.__MARKED[1], Z = window.__keyOf(window.__rowsFixture[7]), n = function (id, k, by, at, par, pv) { return { ID: id, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: k, NOTE_TEXT: 'n' + id, CREATED_BY: by, AUTHOR_NAME: by, CREATED_AT: at, PARENT_ID: par, IS_PRIVATE: pv }; };
      window.ZK = Z; J.notes[K] = [n(911, K, 'lee', '2026-10-05 08:00:00', null, 0), n(912, K, 'pat', '2026-10-06 08:00:00', null, 1), n(913, K, 'kim', '2026-10-07 08:00:00', 912, 0)]; J.counts[K] = 3;
      J.notes[Z] = [n(914, Z, 'pat', '2026-10-08 08:00:00', null, 1)]; J.counts[Z] = 1; window.Penumbra.loadJournalRowNotes(); return 1; })()'''); wait()
    r.rec('NW-off', g('WHOS()') == [] and g('VO()')['notes'] == '', [g('WHOS()'), g('VO()')])
    p.click('#journalNotesWhoEnable'); wait(); p.click('#journalNotesWhenEnable'); wait(); a = [g('HEADS().slice(-3)'), g('VO()'), p.ev('FOOT()'), g('[].slice.call(document.querySelectorAll("#tableHeader th")).filter(function (h) { return /____notes/.test(h.getAttribute("data-column") || ""); }).map(function (h) { return h.textContent.trim(); })')]
    r.rec('NW-on', a[0] == ['NOTES', 'BY____notes', 'ON____notes'] and a[1]['notes'] == 'wn' and a[1]['all'] is None and a[1]['toggle1'] == '' and a[2] == ['The table now has a column Last note on: the day of the newest note on each row. Private notes are left out.'], a[:3])
    r.rec('NW-heads', len(a[3]) == 2 and a[3][0].startswith('Last note by') and a[3][1].startswith('Last note on'), a[3])
    c = g('[__MARKED[0], __MARKED[1], ZK].map(function (k) { return [CELL(k, "BY____notes"), CELL(k, "ON____notes")]; })'); r.rec('NW-private', c == [['lee', '2026-10-01'], ['lee', '2026-10-05'], ['', '']], c)
    # what Find and the footer read in a cell not drawn yet: never the note's text
    c = g('''[2, 22, 7].map(function (i) { var P = window.Penumbra, m = __JR.master(); return ["BY", "ON"].map(function (k) { return P.journalCellText("__JOURNAL_" + k + "____notes", m[i]); }); })''')
    r.rec('NW-find', c == [['lee', '2026-10-01'], ['lee', '2026-10-05'], ['', '']], c)
    c = g('''(function () { var o = []; [].forEach.call(document.querySelectorAll("#resultsTable > tbody > tr"), function (t) { var b = t.querySelector('td[data-column="__JOURNAL_BY____notes"]'), d = t.querySelector('td[data-column="__JOURNAL_ON____notes"]'); if (!b || !d) return;
      var x = window.Penumbra.journalSumText("__JOURNAL_BY____notes", t), y = window.Penumbra.journalSumText("__JOURNAL_ON____notes", t); if (x || y) o.push([x, y]); }); return o; })()''')
    r.rec('NW-sums', sorted(c) == [['lee', '2026-10-01'], ['lee', '2026-10-05']], c)
    c = g('["__JOURNAL_BY____notes", "__JOURNAL_ON____notes:yyyy", "__JOURNAL_BY__gone"].map(function (n) { return __JR._pnbStateColName(__JR.buildStateObject(), n); })'); r.rec('NW-state', c == ['Last note by', 'Last note on:yyyy', 'a removed column'], c)
    lab = g('["Last note by", "Last note on"].map(function (n) { var f = window.Penumbra.journalToggleGroupLabel(n.toUpperCase()), m = __JR.master(); return f ? [f(m[2]), f(m[22]), f(m[7])] : null; })'); r.rec('NW-bands', lab == [['lee', 'lee', '[Blank]'], ['2026-10-01', '2026-10-05', '[Blank]']], lab)
    n = []
    for q in ('Last note by = lee', '"Last note by" = pat', 'Last note on = 2026-10-05', ''): p.ev('$("#tableSearch").val(%s); __JR.runTableSearch(); 1' % json.dumps(q)); time.sleep(0.6); n.append(p.ev('SEENROWS()'))
    r.rec('NW-filter', n[:3] == [2, 0, 1] and n[3] > 20, n)
    # a note written since: the cells follow
    p.ev('''(function () { var J = window.__J, K = window.__MARKED[0]; J.notes[K].push({ ID: 950, REPORT_ID: 7, SCOPE: 'row', ROW_KEY: K, NOTE_TEXT: 'more', CREATED_BY: 'kim', CREATED_AT: '2026-10-09 08:00:00', PARENT_ID: 901, IS_PRIVATE: 0 }); J.counts[K]++; window.Penumbra.loadJournalRowNotes(); return 1; })()'''); wait()
    c = g('[CELL(__MARKED[0], "BY____notes"), CELL(__MARKED[0], "ON____notes")]'); r.rec('NW-follows', c == ['kim', '2026-10-09'], c)
    p.ev('window.Penumbra.fields && $("#journalToggleList .jrc-x").first().trigger("click"); 1'); wait(); r.rec('NW-kept', g('WHOS()') == ['BY____notes', 'ON____notes'], g('WHOS()'))
    p.click('(LINE("Notes").querySelector(".jrc-x"))'); wait(); a = [g('HEADS()'), p.ev('SEEN("#journalNotesWhoEnable")')]; p.click('.journal-notes-undo'); wait(); a.append(g('WHOS()')); a.append(p.ev('Q("#journalNotesWhoEnable").checked'))
    r.rec('NW-notes-off', not any('____' in h or h == 'NOTES' for h in a[0]) and a[1] is False and a[2] == ['BY____notes', 'ON____notes'] and a[3], a)
    # a name of ours on another column: refused for a new one, said for one that has it
    p.click('(LINE("Due").querySelector(".jrc-in"))', 3); p.type('Last note by'); p.key('Enter'); wait(); a = [p.ev('NAMES()'), p.ev('FOOT()')]; r.rec('NW-taken', 'Due' in a[0] and 'Last note by' not in a[0], a)
    # ...and while there is no Notes column: the names are kept for one
    q = r.open(dict(ALL, journalRowNotes=False)); q.click('(LINE("Due").querySelector(".jrc-in"))', 3); q.type('Last note by'); q.key('Enter'); wait(); a = [q.ev('NAMES()'), q.ev('FOOT()')]; r.rec('NW-taken-off', 'Due' in a[0] and 'Last note by' not in a[0], a)
    p.ev('$("#journalAddToggleBtn").trigger("click"); 1'); wait(); p.type('Last note by'); p.key('Enter'); wait(); a = p.ev('TXT("#journalToggleWarn")'); r.rec('NW-warned', a and 'Last note by' in a and 'another column has that name too' in a, a)

def s_dateopts(r):   # (2026-12-28, dateopts) a date column's Options with a real mouse and keys: its limits, its quick picks
    p = r.open(h=900); D = 'Q("#journalFieldList .journal-field-def[data-key=due]")'; F = 'window._penumbraJournalFields.filter(function (f) { return f.key === "due"; })[0]'
    lim = lambda w: '(%s.querySelector("[data-limit=%s]"))' % (D, w); says = lambda w: p.ev('%s.parentNode.querySelector(".journal-date-says").textContent' % lim(w))
    p.click('(%s.querySelector(".journal-field-def-more"))' % D)
    r.rec('DO-opens', p.ev('SEEN("[data-limit=min]") && %s.querySelectorAll(".journal-date-pick:checked").length === 3' % D) and says('min') == says('max') == 'Any day', [says('min')])
    p.click(lim('min')); p.type('today'); a = says('min'); p.key('Tab'); time.sleep(0.15)
    r.rec('DO-tab', p.ev(F + '.min') == 'TODAY' and a.startswith('Today that is ') and p.ev('document.activeElement === %s' % lim('max')), [p.ev(F + '.min'), a, p.ev('AT()')])
    p.type('TODAY-1'); p.key('Enter'); time.sleep(0.15)
    r.rec('DO-crossed', p.ev(F + '.max === undefined') and 'before the earliest day' in says('max') and p.ev('%s.value' % lim('max')) == 'TODAY-1' and p.ev('document.activeElement === %s' % lim('max')), [says('max')])
    p.ev(lim('max') + '.select(); 1'); p.type('TODAY+90'); p.key('Enter'); time.sleep(0.15)
    r.rec('DO-max', p.ev(F + '.max') == 'TODAY+90' and p.ev(D + '.querySelector(".jrc-facts").textContent').endswith('from TODAY to TODAY+90') and 'latest day' in p.ev('Q("#journalFieldStatus").textContent'), [p.ev('JSON.stringify(%s)' % F), p.ev('Q("#journalFieldStatus").textContent')])
    p.click('(%s.querySelector(".journal-date-pick[value=days30]"))' % D); time.sleep(0.15)
    r.rec('DO-pick', p.ev(F + '.picks.join()') == 'today,tomorrow,week,days30' and p.ev('document.activeElement === %s.querySelector(".journal-date-pick[value=days30]")' % D), p.ev('JSON.stringify(%s)' % F)); p.shot('dateopts')
    p.key(' ' if False else 'Tab'); r.rec('DO-named', p.ev('[].every.call(%s.querySelectorAll(".journal-date-limit"), function (i) { return i.labels.length === 1 && !!document.getElementById(i.getAttribute("aria-describedby").split(" ")[1]); })' % D), '')
    # with no key the panel can be looked at and not changed
    p2 = r.open(vo=dict(ALL, journalKeyColumns=None)); p2.ev(D + '.querySelector(".journal-field-def-more").click(); 1'); time.sleep(0.1)
    r.rec('DO-locked', p2.ev('SEEN("[data-limit=min]") && [].every.call(%s.querySelectorAll(".journal-date-limit, .journal-date-pick"), function (e) { return e.disabled; })' % D), '')
    for t in ('dark', 'terminal'): p.ev('__JR.applyTheme("theme-%s")' % t); time.sleep(0.3); p.shot('dateopts-' + t)

def s_files(r):   # (2026-12-30, nofiles) Files: one box for the whole report
    p = r.open(); on = 'Q("#journalFilesAllow").checked'; no = 'window._penumbraJournalNoFiles'
    st = lambda: p.ev('[%s, %s, SEEN("#journalFilesSay"), document.body.classList.contains("pnb-no-files"), TXT("#journalToggleStatus")]' % (on, no))
    says = lambda: p.ev('window.Penumbra.journalAttachRefusal(new File(["x"], "a.txt", { type: "text/plain" }))')
    a = st(); r.rec('FL-on', a == [True, False, False, False, ''] and says() == '', [a, says()]); p.shot('files-on')
    p.click('#journalFilesAllow'); a = st(); r.rec('FL-off', a[:4] == [False, True, True, True] and 'Save the report' in a[4] and says().startswith('cannot be added'), [a, says()]); p.shot('files-off')
    p.click('#journalRowCfgFiles label'); a = st(); r.rec('FL-label', a[:4] == [True, False, False, False] and says() == '', a)
    p.key('Tab') if False else p.ev('Q("#journalFilesAllow").focus(); 1'); r.rec('FL-named', p.ev('Q("#journalFilesAllow").labels[0].textContent.trim() === "Allow file attachments" && !!document.getElementById(Q("#journalFilesAllow").getAttribute("aria-describedby"))'))
    # a report saved with it off, with no key and with nothing in the journal but itself; the box says so, and what is said of a save
    p = r.open(vo=dict(ALL, journalNoFiles=True)); a = st(); r.rec('FL-saved', a == [False, True, True, True, ''] and says() != '', a)
    p = r.open(vo=dict(NEW, journalNoFiles=True)); a = st(); p.click('#journalFilesAllow'); b = st(); r.rec('FL-nokey', a[:4] == [False, True, True, True] and b[:4] == [True, False, False, False], [a, b])
    rows = lambda x, y: p.ev('JSON.stringify(__JR._pnbScRows({ state: { viewOptions: %s } }, { viewOptions: %s }).filter(function (x) { return /journalNoFiles/.test(x.key); }).map(function (x) { return x.k + ": " + x.v; }))' % (json.dumps(x), json.dumps(y)))
    a, b = rows({'journalEnabled': True}, {'journalEnabled': True, 'journalNoFiles': True}), rows({'journalNoFiles': True}, {}); r.rec('FL-says', [json.loads(a), json.loads(b)] == [['View Options: Journal file attachments: on ' + chr(8594) + ' off'], ['View Options: Journal file attachments: off ' + chr(8594) + ' on']], [a, b])
    # the note card: no Attach, a file dropped on it is refused in words, the words of the box do not ask for files
    for cw, w in ((1400, 1700), (851, 1100), (560, 800)):
        q = r.open(cw=cw, w=w); fit = q.ev('(function () { var b = Q("#journalRowConfig"), f = Q("#journalRowCfgFiles").getBoundingClientRect(), k = Q("#journalRowCfgStep1").getBoundingClientRect(), c = Q("#journalRowCfgStep2").getBoundingClientRect(); return [b.scrollWidth <= b.clientWidth + 1, f.top >= k.bottom - 1, f.top >= c.bottom - 1 || f.right <= c.left, Math.round(f.top - k.top), Math.round(f.height)]; })()')
        r.rec('FL-fit-%d' % cw, fit[0] and fit[1] and fit[2] and (cw < 1180 or fit[3] <= 110), fit); q.click('#journalFilesAllow'); q.shot('files-%d' % cw)

def s_files2(r):   # (2026-12-30, nofiles, the sweep) what the box does to the chip, to a save, in the console's own window
    p = r.open(); vo = lambda: p.ev('(__JR.buildStateObject().viewOptions || {}).journalNoFiles'); chip = lambda: p.ev('SEEN("#pnbDirtyBadge")'); dirty = lambda: p.ev('window.__dirtyT()')
    a = [vo(), dirty()]; p.click('#journalFilesAllow'); time.sleep(0.7); b = [vo(), dirty()]; p.click('#journalFilesAllow'); time.sleep(0.7); c = [vo(), dirty()]
    r.rec('FX-save', [a[0], b[0], c[0]] == [None, True, None], [a, b, c]); r.rec('FX-unsaved', not a[1] and b[1], [a, b, c])
    p.click('#viewOptionJournal') if p.ev('SEEN("#viewOptionJournal")') else p.ev('Q("#viewOptionJournal").click(); 1'); time.sleep(0.3); h = p.ev('SEEN("#journalRowConfig")'); p.ev('Q("#viewOptionJournal").click(); 1'); time.sleep(0.4)
    r.rec('FX-journal-off-on', not h and p.ev('SEEN("#journalFilesAllow") && Q("#journalFilesAllow").checked'), h)
    p = r.open(vo=dict(ALL, journalNoFiles=True)); p.ev('Q("#viewOptionJournal").click(); 1'); time.sleep(0.3); k = p.ev('(__JR.buildStateObject().viewOptions || {}).journalNoFiles'); p.ev('Q("#viewOptionJournal").click(); 1'); time.sleep(0.4)
    r.rec('FX-kept-while-off', k is True and p.ev('!Q("#journalFilesAllow").checked && SEEN("#journalFilesSay")'), k)
    p = r.open(); me = 'f%d' % id(p); p.ev('document.getElementById("journalRowConfig").setAttribute("data-me", "%s"); __JR.popOutAdminWindow(); 1' % me); q = None; t0 = time.time()
    while not q and time.time() - t0 < 8:
        time.sleep(0.3)
        for x in r.lab.others(p, r.pages):
            try: q = x if x.ev('(document.getElementById("journalRowConfig") || { getAttribute: function () { return ""; } }).getAttribute("data-me")') == me else None
            except RuntimeError: pass
            if q: break
    if not q: r.rec('FX-window', False, 'no window with the panel'); return
    q.t = dict(q.t, main=False); r.pages.insert(0, q); q.size(1100, 900); time.sleep(0.3); q.click('#journalFilesAllow'); time.sleep(0.4)
    a = [q.ev('document.getElementById("journalFilesAllow").checked'), q.ev('document.getElementById("journalFilesSay").hidden'), p.ev('window._penumbraJournalNoFiles'), p.ev('document.body.classList.contains("pnb-no-files")'), p.ev('(__JR.buildStateObject().viewOptions || {}).journalNoFiles'), q.ev('document.getElementById("journalToggleStatus").textContent')]
    r.rec('FX-window', a[:5] == [False, False, True, True, True] and 'Save the report' in a[5], a)

SCENARIOS = {'files2': s_files2, 'files': s_files, 'dateopts': s_dateopts, 'who': s_who, 'whonotes': s_whonotes, 'key': s_key, 'run': s_run, 'menu': s_menu, 'add': s_add, 'lines': s_lines, 'move': s_move, 'undo': s_undo, 'notes': s_notes, 'notes2': s_notes2, 'notes3': s_notes3, 'noteready': s_noteready, 'pop': s_pop, 'palette': s_palette, 'fit': s_fit, 'colours': s_colours, 'forced': s_forced, 'touch': s_touch}
EXPECT = 147   # (nofiles) fifteen more

def main():
    names = SCN.split(',') if SCN else list(SCENARIOS); muts = ONE.split(',') if ONE else list(MUTANTS) if ALLM else []
    lab = Lab(muts); t0 = time.time(); ok = bad = 0
    try:
        with ThreadPoolExecutor(2 if FOX else 3) as ex:
            if muts:
                jobs = [(m, s) for m in muts for s in MUTANTS[m][3]]; res = list(ex.map(lambda j: Run(lab, j[1], j[0]).go(), jobs))
                for m in muts:
                    red = sorted(set(i for j, x in zip(jobs, res) if j[0] == m for i, good, _ in x.out if not good)); must = sorted(MUTANTS[m][4]); good = red == must
                    ok += good; bad += not good; print('  %s  %-12s turns red: %s%s' % ('PASS' if good else 'FAIL', m, ' '.join(red) or '(nothing)', '' if good else '   (should be: %s)' % ' '.join(must)))
                    if not good and VERBOSE:
                        for j, x in zip(jobs, res):
                            if j[0] == m:
                                for i, g, d in x.out:
                                    if not g: print('          %s %s' % (i, d[:500]))
                print('SUMMARY planted breaks ok=%d bad=%d' % (ok, bad))
            else:
                res = list(ex.map(lambda n: Run(lab, n).go(), names)); n = 0
                for x in res:
                    for i, good, d in x.out:
                        n += 1; ok += good; bad += not good
                        if VERBOSE or not good: print('  %s  %-12s %s' % ('PASS' if good else 'FAIL', i, d[:700]))
                if not SCN and n != EXPECT: bad += 1; print('  FAIL  %d checks ran, %d expected' % (n, EXPECT))
                print('TOTAL pass=%d fail=%d' % (ok, bad))
    finally: lab.end()
    print('%.0f s' % (time.time() - t0)); print('RESULT: ' + ('RED' if bad else 'GREEN')); sys.exit(1 if bad else 0)
if __name__ == '__main__': main()
