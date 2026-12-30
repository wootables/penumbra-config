# Planted breaks for the sweep of the journal file storage (2026-12-23), package filestab: the Files tab's list, search, zip, Deleted files,
# holds and history (penumbra_journal.js) and its styles (penumbra_journal.css). Each takes one of the fixes back; the page named with it
# (list: client.py's lifted part, panel: client_panel.py, text: client_doc.py --tests client_text_tests.js) must go red. (2026-12-24, frows) ...and
# its one-line rows with their menus, its views, the filter's frame (rows-, views-, filter-: page rows, client_panel.py --tests client_rows_tests.js).
#   py -3 mutants_fsweep_filestab.py [--app <app dir>] [--lanes N] [--anchors] [name ...]   (no --app: live; 2 lanes, 3 at most: more lanes of
#   headless Edge read as false kills). The three pages run unbroken first: they must be GREEN, or nothing is judged.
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
J, C = 'js/penumbra_journal.js', 'css/penumbra_journal.css'
COPY = {'list': (J, 'js/main.js', 'js/jquery-3.7.1.min.js'), 'text': (J, 'js/main.js', 'js/jquery-3.7.1.min.js', 'js/moment.min.js', 'js/penumbra_daybox.js', 'manage_journal.php'),
        'panel': (J, C, 'js/main.js', 'js/jquery-3.7.1.min.js', 'js/moment.min.js', 'js/penumbra_daybox.js', 'css/main.css', 'index.php', 'js/penumbra_a11y.js', 'js/jquery-ui.min.js', 'css/jquery-ui.css', 'css/density.css')}
COPY['rows'] = COPY['panel']
RUN = {'list': ['client.py', '--fsweep'], 'panel': ['client_panel.py', '--tests', 'client_panel_tests.js'], 'rows': ['client_panel.py', '--tests', 'client_rows_tests.js'], 'text': ['client_doc.py', '--tests', 'client_text_tests.js', '--fsweep']}   # --fsweep: the FS- checks alone, the whole pages take minutes
M = [
    # ---- the zip
    ('zip-no-file-ids', 'list', J, ",\n            file_ids: notes.map(function (n) { return +n.ATTACH_FILE_ID || 0; }) };", " };"),
    ('zip-new-version-called-damaged', 'list', J, "var whole = flCrc32(e.data) === e.crc;", "var whole = false;"),
    ('zip-damaged-called-new-version', 'list', J, "var whole = flCrc32(e.data) === e.crc;", "var whole = true;"),
    ('zip-crc-of-the-next-entry', 'list', J, "crc = dv.getUint32(p + 16, true)", "crc = dv.getUint32(p + 62, true)"),
    ('zip-other-size-list-not-read', 'list', J, "if (!sizes[sz]) return Promise.reject(other(files[j], ", "if (!sizes[sz]) return Promise.reject(new Error("),
    ('zip-changed-not-read-again', 'list', J, "{ kind: whole ? 'warn' : 'error', changed: true }", "{ kind: whole ? 'warn' : 'error' }"),
    ('zip-stop-file-not-named', 'list', J, "at = buf ? flZipStopAt(buf, got, notes || []) : null;", "at = null;"),
    ('zip-stop-names-the-one-before', 'list', J, "return (p === got && k > 0 && notes[k - 1]) || null;", "return (p === got && k > 1 && notes[k - 2]) || null;"),
    ('zip-stop-names-one-it-was-in', 'list', J, "return (p === got && k > 0 && notes[k - 1]) || null;", "return (k > 1 && notes[k - 2]) || null;"),
    ('zip-stop-as-a-lost-connection', 'list', J, "return pump().then(null, function (e) { throw e instanceof TypeError ? cut(got, buf) : e; }).then(", "return pump().then("),
    ('zip-error-by-its-words', 'list', J, "(err && err.message && !(err instanceof TypeError)) ? err.message", "(err && err.message && !/fetch|network|load failed/i.test(err.message)) ? err.message"),
    ('zip-part-cancelled-unsaid', 'list', J, "(m > 1 ? 'Download of part ' + (k + 1) + ' of ' + m + ' cancelled: that part was not saved.' : 'Download cancelled: nothing was saved.')", "'Download cancelled: nothing was saved.'"),
    ('zip-parts-lost-by-a-sort', 'list', J, "(all !== true && p.ids !== undefined && p.ids === flIds(flChosen().rows))", "false"),
    ('zip-parts-kept-over-a-change', 'list', J, "(all !== true && p.ids !== undefined && p.ids === flIds(flChosen().rows))", "(all !== true && p.ids !== undefined)"),
    ('zip-parts-start-again-unsaid', 'list', J, "        if (p.next > 0 && p.next < m) flZipLine(", "        if (false) flZipLine("),
    ('zip-one-shown', 'list', J, "else if (!n || (c.how !== 'sel' && n === 1)) label = 'Download';", "else if (!n) label = 'Download';"),
    ('zip-stop-one-file-has-others', 'list', J, "+ (one ? 'It was not saved.' : 'Nothing was saved, not even the files before it.')", "+ 'Nothing was saved, not even the files before it.'"),
    ('zip-stop-one-file-tick-others', 'list', J, "(one && !body.part ? '' : 'tick the other files", "(false ? '' : 'tick the other files"),
    ('zip-stop-part-others-unsaid', 'list', J, "(one && !body.part ? '' : 'tick the other files", "(one ? '' : 'tick the other files"),
    ('zip-stop-inside-one-file', 'list', J, "(one ? 'file by its name in the list.' : 'files one by one.')", "'files one by one.'"),
    ('zip-lost-with-the-panel', 'panel', J, "if ((zb && here(zb.rid)) || (zp && zp.next > 0 && here(zp.rid))) $.extend", "if (zp && zp.next > 0 && here(zp.rid)) $.extend"),
    ('zip-parts-lost-with-the-panel', 'panel', J, "if ((zb && here(zb.rid)) || (zp && zp.next > 0 && here(zp.rid))) $.extend", "if (zb && here(zb.rid)) $.extend"),
    ('zip-parts-of-the-list-of-before', 'panel', J, "        if (_fl.plan && _fl.plan.all) flPlanDrop();", "        "),
    ('zip-picked-parts-lost', 'panel', J, "        if (_fl.plan && _fl.plan.all) flPlanDrop();", "        if (_fl.plan) flPlanDrop();"),
    ('zip-ends-on-the-notes-tab-unsaid', 'panel', J, "return st !== _fl || !$('#jfZipLine').is(':visible');", "return st !== _fl || !$('#journalLightbox').is(':visible');"),
    ('zip-late-words-unescaped', 'panel', J, "if (far) sayLate(esc('Journal files: ' + msg),", "if (far) sayLate('Journal files: ' + msg,"),
    ('zip-kept-for-any-report', 'panel', J, "here = function (r) { return r !== undefined && String(r) === String(reportId()); };", "here = function (r) { return r !== undefined; };"),
    ('zip-progress-not-drawn-again', 'panel', J, "            if (_fl.busy && _fl.busy.line) flZipLine.apply(null, _fl.busy.line);\n            else if", "            if"),
    ('zip-next-part-not-drawn-again', 'panel', J, "            else if (_fl.plan && _fl.plan.said) flZipLine('success', esc(_fl.plan.said));\n", ""),
    ('zip-done-away-unsaid', 'panel', J, "            if (far) sayLate(esc('Journal files: ' + said), 'success', rid);\n", ""),
    ('zip-failed-away-unsaid', 'panel', J, "            if (far) sayLate(esc('Journal files: ' + msg)", "            if (false) sayLate(esc('Journal files: ' + msg)"),
    # ---- the list's answers
    ('list-older-answer-drawn', 'panel', J, "return my < _listGot || String(reportId()) !== String(rid);", "return String(reportId()) !== String(rid);"),
    ('list-newest-asked-only', 'panel', J, "return my < _listGot || String(reportId()) !== String(rid);", "return my !== _listAsk || String(reportId()) !== String(rid);"),
    ('list-of-another-report', 'panel', J, "return my < _listGot || String(reportId()) !== String(rid);", "return my < _listGot;"),
    ('list-seen-lost', 'panel', J, "markSeen = _listSeen === String(rid); _listSeen = '';", ""),
    ('list-seen-each-time', 'panel', J, "markSeen = _listSeen === String(rid); _listSeen = '';", "markSeen = _listSeen === String(rid);"),
    ('list-late-failure-said', 'panel', J, "            if (late()) return;\n            if (unread) { unread(); return; }\n", "            if (unread) { unread(); return; }\n"),
    ('list-unread-button-stuck', 'panel', J, "            back();\n            sayLate(said + LIST_UNREAD, 'warn', rid);", "            sayLate(said + LIST_UNREAD, 'warn', rid);"),
    ('list-unread-unsaid', 'panel', J, "            sayLate(said + LIST_UNREAD, 'warn', rid);\n", ""),
    ('list-no-answer-silent', 'panel', J, "            if (flAborted(xhr, st)) return;\n            listUnread(", "            if (xhr && xhr.status === 0) return;\n            listUnread("),
    ('list-stopped-said', 'panel', J, "            if (flAborted(xhr, st)) return;\n            listUnread(", "            listUnread("),
    ('list-loading-stays', 'panel', J, "            $('#journalNotesList > .journal-list-wait').text('The notes could not be loaded.');\n", ""),
    ('list-again-does-nothing', 'panel', J, "loadNotes(false); }\n            else if (what === 'deleted')", "}\n            else if (what === 'deleted')"),
    ('list-again-unsaid', 'panel', J, "{ $(this).text('Loading\u2026'); $('#journalNotesList > .journal-list-wait')", "{ $('#journalNotesList > .journal-list-wait')"),
    ('list-again-focus-lost', 'panel', J, "            if (on) $l.find('.jf-again').trigger('focus');\n", ""),
    ('list-read-focus-lost', 'panel', J, "            if (again) { if (mentionMf) mentionMf.focus();", "            if (false) { if (mentionMf) mentionMf.focus();"),
    ('list-read-error-stays', 'panel', J, "            var again = listUnread('');", "            var again = false;"),
    ('list-unread-hides-the-note-saved', 'panel', J, "        var had = $.trim($l.html());", "        var had = '';"),
    ('list-unread-note-saved-in-red', 'panel', J, "had && kind !== 'error' ? 'warn' : 'error');", "'error');"),
    ('list-read-kind-not-put-back', 'panel', J, "if (had) $l.attr('data-kind', kind); else status('');", "if (!had) status('');"),
    ('list-refusal-unescaped', 'panel', J, "'<strong>Error:</strong> ') + esc(msg) + flAgain('list'", "'<strong>Error:</strong> ') + msg + flAgain('list'"),
    ('deleted-list-of-before-again', 'panel', J, "            _filesData = null;   // the list of before may", "            // the list of before may"),
    ('restore-busy-as-an-error', 'panel', J, "j.code === 'gone' || j.code === 'busy') ? 'warn'", "j.code === 'gone') ? 'warn'"),
    ('restore-does-not-wait', 'panel', J, "        _filesWait = _filesReq + 1;\n        next.req = _filesReq;   // (2026-12-24, frows)\n        $('#jfDelWrap').find(FILES_ACTS).prop('disabled', true);\n", "        next.req = _filesReq;\n"),
    ('restore-works-before-the-answer', 'panel', J, "        if (_filesWait) $('#jfDelWrap').find(FILES_ACTS).prop('disabled', true);\n", ""),
    ('restore-waits-for-ever', 'panel', J, "                if (my >= _filesWait) _filesWait = 0;\n                if (!resp ||", "                if (!resp ||"),
    ('private-deleted-files-unsaid', 'panel', J, "var hid = want ? (+resp.files_hidden || 0) : 0;", "var hid = 0;"),
    ('private-unread-button-stuck', 'panel', J, "loadNotes(false, function () { $b.prop('disabled', false); sayLate(said + LIST_UNREAD, 'warn', rid); });", "loadNotes(false);"),
    ('private-gone-list-not-read', 'panel', J, "                if (xhr && xhr.status === 404) { loadNotes(false); if (rowish) rowNotesChanged(); }", "                "),
    # ---- the keyboard's place
    ('focus-not-put-back', 'panel', J, "        flFocus(p.find(), p.sel);\n", ""),
    ('focus-next-forgotten', 'panel', J, "        if (flNextDue()) { flFocus(_flNext.find(last !== false));", "        if (flNextDue()) {"),
    ('focus-deleted-unread-lost', 'panel', J, "            if (_flNext || _flIn) { flFocus($('#jfDelWrap .jf-again')[0]); flNet(); }", "            "),
    ('focus-taken-from-elsewhere', 'panel', J, "if (!el || el.disabled || (a && a !== document.body && !a.disabled) || !$(el).is(':visible')) return;", "if (!el || el.disabled || !$(el).is(':visible')) return;"),
    ('focus-show-more-lost', 'panel', J, "            if (had) flFocus($f.eq(was)", "            if (false) flFocus($f.eq(was)"),
    ('show-more-unsaid', 'panel', J, "            flSay($f.length + ' of ' + flFilter(flRows()).length + ' files shown.');\n", ""),
    ('focus-cancel-lost', 'panel', J, "            flFocus($it.find('.jf-file-hold')[0]);\n", ""),
    ('report-reason-lost', 'panel', J, "        if (why) $('#jfHoldReason').val(why);\n", ""),
    # ---- holds
    ('hold-text-lost', 'list', J, "$(document).on('input', '.jf-file-reason', function () { _fl.holds[$(this).closest('.jf-item').attr('data-hist-key')] = this.value; });", ""),
    ('hold-form-lost', 'list', J, "            if (!held) { items += flItemBtn('jf-file-hold', 'Hold'); form = flHoldFormHtml(k); }", "            if (!held) items += flItemBtn('jf-file-hold', 'Hold');"),
    ('hold-text-unescaped', 'list', J, "aria-label=\"Why this file is held\" value=\"' + esc(_fl.holds[k]) + '\">'", "aria-label=\"Why this file is held\" value=\"' + _fl.holds[k] + '\">'"),
    ('hold-form-stays-after', 'list', J, "            if (key) delete _fl.holds[key]; else $('#jfHoldReason').val('');\n", ""),
    ('hold-unseen-unsaid', 'list', J, "        var uns = +hd.unseen || 0,", "        var uns = 0,"),
    ('hold-no-files-yet', 'list', J, "(!files ? 'No files yet: files added are held'\n                    : held >= files ?", "(held >= files ?"),
    ('release-report-hold-unsaid', 'list', J, "            if (flReportHeld()) q += ' The report\\'s own hold stays on, so this file stays held.';", "            if (false) q += '';"),
    # ---- Deleted files
    ('deleted-more-unsaid', 'list', J, "            if (d && +d.more > 0) h +=", "            if (false) h +="),
    ('deleted-versions-not-listed', 'list', J, "        var vs = Array.isArray(it.vs) ? it.vs : [],", "        var vs = [],"),
    ('deleted-version-by-its-note', 'list', J, "(fid ? 'file_id=' + (+fid) : 'note_id=' + encodeURIComponent(r.id))", "'note_id=' + (r ? encodeURIComponent(r.id) : '')"),
    ('version-number-lost', 'list', J, "<span class=\"jf-ver-no\">Version ' + (+v.v || '?')", "<span class=\"jf-ver-no\">Version ' + (+v.n || '?')"),
    ('deleted-versions-close', 'list', J, "(vOpen ? flVersHtml(null, vs, id) : '')", "''"),
    ('deleted-no-answer-unsaid', 'list', J, "if (flAborted(xhr, st)) { _filesLoaded = false; renderFilesTab(true); return; }", "if (xhr && xhr.status === 0) { _filesLoaded = false; renderFilesTab(true); return; }"),
    ('deleted-stopped-said', 'list', J, "if (flAborted(xhr, st)) { _filesLoaded = false; renderFilesTab(true); return; }", ""),
    ('again-does-nothing', 'list', J, "            else if (what === 'deleted') {", "            else if (false) {"),
    # ---- histories
    ('hist-asked-at-each-draw', 'list', J, "            var anew = _fl.delFor !== d;", "            var anew = true;"),
    ('hist-never-asked-again', 'list', J, "            var anew = _fl.delFor !== d;", "            var anew = false;"),
    ('hist-of-a-file-gone', 'list', J, "                if (!kept[k]) delete _fl.hist[k];\n                else if (_fl.hist[k].open)", "                if (_fl.hist[k].open)"),
    ('hist-of-a-note-gone', 'list', J, "if (k.charAt(0) === 'n' && !live[k.slice(1)]) delete _fl.hist[k];", ""),
    ('hist-words', 'list', J, "        checksum: 'it did not match its SHA-256 checksum', missing: 'it was not in the file store' };", "        };"),
    ('hist-version-unsaid', 'list', J, "(e.version ? ' (version ' + (+e.version) + ')' : '') + (e.why ?", "(e.why ?"),
    ('hist-type-changed-unsaid', 'list', J, "                if (e.type_changed) t =", "                if (false) t ="),
    ('hist-no-answer-unsaid', 'list', J, "if (h.req !== my || !h.open || flAborted(xhr, st)) return;", "if (h.req !== my || !h.open || (xhr && xhr.status === 0)) return;"),
    ('hist-no-load-again', 'list', J, "            else if (what === 'hist' && _fl.hist[k]) {", "            else if (false) {"),
    # ---- the filter, and the words inside files
    # (2026-12-25, jfkinds) the words for a photo, a scan, an email
    ('find-photo', 'text', J, "/^image\\/hei/.test(m) ? 'picture image photo' : ", ""),
    ('find-scan', 'text', J, "m === 'image/tiff' ? 'picture image scan' : ", ""),
    ('find-email', 'text', J, "m === 'message/rfc822' ? 'email mail message' : ", ""),
    ('find-outlook', 'text', J, "/ms-outlook/.test(m) ? 'email mail message outlook' : ", ""),
    ('find-by-the-raw-type', 'text', J, "flKindText(n.ATTACH_MIME), n.NOTE_TEXT", "n.ATTACH_MIME, n.NOTE_TEXT"),
    ('find-no-kinds', 'text', J, "flKindText(n.ATTACH_MIME), n.NOTE_TEXT", "n.NOTE_TEXT"),
    ('find-letter-anywhere', 'text', J, "        if (!a && !b) return function", "        if (true) return function"),
    ('find-signs-stay', 'text', J, "                u = w.replace(/^[\\p{P}\\p{S}]+|[\\p{P}\\p{S}]+$/gu, '');", "                u = w;"),
    ('find-sign-of-one-letter-lost', 'text', J, "                if (/^.$/u.test(u)) u =", "                if (false) u ="),
    ('find-own-letter-table', 'text', J, "        if (window.penumbraFold) return window.penumbraFold(s);", "        "),
    ('find-lines-of-a-note', 'text', J, "r.hayF = flFold(r.hay).replace(/\\s+/g, ' ');", "r.hayF = flFold(r.hay);"),
    ('find-left-unsaid', 'text', J, "            if (nm.length) out.push('Only the first '", "            if (false) out.push('Only the first '"),
    ('find-left-of-the-server', 'text', J, "var left = (flTextFor() || {}).left || flTerms(q).left", "var left = flTerms(q).left"),
    ('find-left-unescaped', 'text', J, "return '&ldquo;' + esc(w) + '&rdquo;'; }).join(', ')", "return '&ldquo;' + w + '&rdquo;'; }).join(', ')"),
    ('find-no-answer-silent', 'text', J, "if (!flAborted(xhr, st)) _fl.tx = { q: q, err:", "if (!(xhr && xhr.status === 0)) _fl.tx = { q: q, err:"),
    ('find-stopped-said', 'text', J, "if (!flAborted(xhr, st)) _fl.tx = { q: q, err:", "if (true) _fl.tx = { q: q, err:"),
    ('find-none-match-unasked', 'text', J, "        else if (!rows.length && flTextWill(_fl.q) && !flTextFor())", "        else if (false)"),
    ('find-no-search-again', 'text', J, "            if (what === 'search') {", "            if (false) {"),
    ('find-new-file-not-looked-in', 'text', J, "        flTextNew();\n        renderFilesTab(!del);", "        renderFilesTab(!del);"),
    ('find-same-files-asked-again', 'text', J, "var f = +r.n.ATTACH_FILE_ID || 0; return f && !tx.ids[f]; })) return;", "return true; })) return;"),
    ('find-one-files-match', 'text', J, "return n === 1 ? '1 file matches.' : n + ' files match.';", "return n + ' file' + (n === 1 ? '' : 's') + ' match.';"),
    ('find-first-part-words', 'text', J, "'Searched in part: ' + c.c + (c.c === 1 ?", "'Not searched: ' + c.c + (c.c === 1 ?"),
    ('hold-form-over-a-search', 'text', J, "        if (!flNextDue()) flPlaceBack(place);\n", ""),
    # ---- the looks
    ('chip-in-one-piece', 'panel', J, "+ '<span class=\"journal-note-rowref-t\">&#9783; ' + col + esc(label) + '</span> <span class=\"journal-note-rowref-go\"", "+ '&#9783; ' + col + esc(label) + ' <span class=\"journal-note-rowref-go\""),
    ('chip-too-wide', 'panel', C, ".jf-body .jf-where .journal-note-rowref.journal-note-rowref { max-width: 260px;", ".jf-body .jf-where .journal-note-rowref.journal-note-rowref { max-width: none;"),
    ('chip-no-dots', 'panel', C, ".journal-note-rowref-t { min-width: 0; overflow: hidden; text-overflow: ellipsis; }", ".journal-note-rowref-t { min-width: 0; overflow: hidden; }"),
    ('chip-arrow-pushed-out', 'panel', C, ".journal-note-rowref-t { min-width: 0; overflow: hidden; text-overflow: ellipsis; }", ".journal-note-rowref-t { flex: 0 0 auto; }"),
    ('chip-filed-pushed-out', 'panel', C, ".journal-note-filed-tag { flex: 0 0 auto; max-width: calc(100% - 1.8em); overflow: hidden; text-overflow: ellipsis; }", ".journal-note-filed-tag { flex: 0 1 auto; min-width: 0; overflow: hidden; width: 0; }"),
    ('look-second-scroll-bar', 'panel', C, "    position: relative;   /* (2026-12-23, fsweep) the text for screen readers", "    /* (2026-12-23, fsweep) the text for screen readers"),
    ('look-placeholder', 'panel', C, ".jf-in::placeholder,\n.jf-n-input::placeholder,\n.jf-reason::placeholder { color: var(--text-muted, #666); opacity: 1; }", ".jf-x::placeholder { color: var(--text-muted, #666); opacity: 1; }"),
    ('look-box-in-the-pill', 'panel', C, "input.jf-n-input:not(#zz) { border: 0 !important;", "input.jf-n-input { border: 0;"),
    ('look-tab-frame', 'panel', C, ".journal-tabs .journal-tab { background: transparent; border: 0;", ".journal-tab { background: transparent; border: 0;"),
    ('look-ring-in-the-pill', 'panel', C, ".jf-n-input:focus,\n.jf-n-input:focus-visible { outline: none !important; }", ".jf-x:focus { outline: none !important; }"),
    ('look-long-type', 'panel', C, ".jf-body .journal-doc-type { max-width: min(260px, 100%); min-width: 0;", ".jf-body .journal-doc-type {"),
    ('look-long-type-box', 'panel', C, ".jf-body .journal-doc-f { max-width: 100%; min-width: 0; }", ""),
    ('look-link-boxed', 'panel', C, ".jf-body .jf-linkbtn.jf-linkbtn,\n", ".jf-x,\n"),
    ('look-link-boxed-in-the-line', 'panel', C, ".journal-status .jf-linkbtn.jf-linkbtn,\n", ""),
    ('look-long-version', 'panel', C, ".jf-ver > .journal-attach-chip:hover { flex: 0 1 auto; min-width: 110px;", ".jf-ver > .journal-attach-chip:hover { flex: 0 0 auto;"),
    ('look-long-version-edge', 'panel', 'css/main.css', "    box-sizing: border-box;   /* (2026-12-23, fsweep) a long name's chip was 20px wider than its column, under the buttons beside it */\n", ""),
    ('look-phone-note-head', 'panel', C, "    .journal-note-head { flex-wrap: wrap; }", "    "),
    ('look-phone-name', 'rows', C, "    .jf-chipline > .journal-attach-chip:hover { flex: 1 1 100%; max-width: none; }", "    .jf-chipline > .journal-attach-chip:hover { max-width: none; }"),
    # ---- no answer to a hold or a restore; answers that come while the panel, opened again, still reads its list
    ('noanswer-hold-as-a-no', 'panel', J, "if (!signedOut(xhr) && noAnswer(xhr, st)) { filesUnsure('No answer came back, so the hold", "if (false) { filesUnsure('No answer came back, so the hold"),
    ('noanswer-restore-as-a-no', 'panel', J, "if (!signedOut(xhr) && noAnswer(xhr, st)) { filesUnsure('No answer came back, so the file", "if (false) { filesUnsure('No answer came back, so the file"),
    ('noanswer-every-no', 'panel', J, "if (!signedOut(xhr) && noAnswer(xhr, st)) { filesUnsure('No answer came back, so the hold", "if (true) { filesUnsure('No answer came back, so the hold"),
    ('noanswer-list-not-read', 'panel', J, "            filesReread(said, back, rid, next);\n            if (rows) rowNotesChanged();", "            if (rows) rowNotesChanged();"),
    ('noanswer-rows-untold', 'panel', J, "            if (rows) rowNotesChanged();\n", ""),
    ('late-version-list-of-before', 'panel', J, "            if (String(rid) !== String(reportId())) return;   // (2026-12-23, fsweep) not here(): the panel", "            if (!here()) return;   // (2026-12-23, fsweep) not here(): the panel"),
    ('late-details-list-of-before', 'panel', J, "if (String(rid) === String(reportId())) { loadNotes(false); rowNotesChanged(); }", ""),
    ('late-settings-list-of-before', 'panel', J, "            } else if (String(rid) === String(reportId())) {   // (2026-12-23, fsweep) this report's list", "            } else if (false) {   // (2026-12-23, fsweep) this report's list"),
    ('late-settings-rows-untold', 'panel', J, "                loadNotes(false);\n                if (+resp.moved > 0 || +resp.renamed > 0) rowNotesChanged();\n            }\n            sayLate(", "                loadNotes(false);\n            }\n            sayLate("),
    # ---- a zip: its end on the Notes tab, the parts left of picked files or a filter's
    ('zip-notes-tab-as-the-files-tab', 'panel', J, "return st !== _fl || !$('#jfZipLine').is(':visible');", "return st !== _fl || !$('#jfZipLine').length || !$('#journalLightbox').is(':visible');"),
    ('zip-words-of-before-stay', 'panel', J, "        if (/^Journal files: /.test($('#journalStatusLine').text())) status('');", ""),
    ('zip-parts-lost-by-sorting', 'panel', J, "_fl.sort = this.value; flPaintList(); flToStart(); });", "_fl.sort = this.value; flPlanDrop(); flPaintList(); flToStart(); });"),
    ('zip-ticks-lost-with-the-panel', 'panel', J, "sel: zp && !zp.all ? _fl.sel : {} });", "sel: {} });"),
    # ---- a form on its way
    ('lock-details', 'panel', J, "        var off = st.busy ? ' disabled' : '';", "        var off = '';"),
    ('lock-details-keep', 'panel', J, "{ off: st.kf === '1' || st.busy, last: 9999,", "{ off: st.kf === '1', last: 9999,"),
    ('lock-details-dated', 'panel', J, "st.dx || st.d, { off: st.busy, tip: 'The document", "st.dx || st.d, { tip: 'The document"),
    ('lock-details-expires', 'panel', J, "st.ex || st.e, { off: st.busy, attrs: ' data-auto=\"' + esc(st.a || '') + '\"',\n", "st.ex || st.e, { attrs: ' data-auto=\"' + esc(st.a || '') + '\"',\n"),
    ('lock-details-forever', 'panel', J, "(st.kf === '1' ? ' checked' : '') + (st.busy ? ' disabled' : '') + '> Permanently", "(st.kf === '1' ? ' checked' : '') + '> Permanently"),
    ('lock-version-dated', 'panel', J, "st.dx || st.d, { off: st.busy, tip: 'The new version", "st.dx || st.d, { tip: 'The new version"),
    ('lock-version-expires', 'panel', J, "st.ex || st.e, { off: st.busy, attrs: ' data-auto=\"' + esc(st.a || '') + '\"', tip: 'The day the new version", "st.ex || st.e, { attrs: ' data-auto=\"' + esc(st.a || '') + '\"', tip: 'The day the new version"),
    ('lock-settings', 'panel', J, "        $('#jfSetWrap .jf-setbox').prop('inert', true);\n", ""),
    ('lock-settings-for-good', 'panel', J, "                $('#jfSetWrap .jf-setbox').prop('inert', false);\n                $('#jfSetWrap .jf-set-err').text(words);", "                $('#jfSetWrap .jf-set-err').text(words);"),
    ('lock-settings-asked', 'panel', J, "said, and saved only with Save anyway\n                $('#jfSetWrap .jf-setbox').prop('inert', false);\n", "said, and saved only with Save anyway\n"),
    ('settings-checking-in-another', 'panel', J, "                if (open()) {   // not in one opened anew since", "                if (true) {   // not in one opened anew since"),
    # ---- Deleted files past the newest 300
    ('deleted-more-no-button', 'panel', J, "(_fl.delMost < 3000 ? ' <button", "(false ? ' <button"),
    ('deleted-more-the-same-300', 'panel', J, "(_fl.delMost > 300 ? '&most=' + _fl.delMost : '')", "''"),
    ('deleted-more-no-place', 'panel', J, "            flNextPlace(function (last) { return last ? $('#jfDelWrap .jf-item')[was] : null; });\n", ""),
    ('deleted-more-kept-for-good', 'panel', J, "delFor: null, delMost: 300,", "delFor: null, delMost: (_fl && _fl.delMost) || 300,"),
    ('deleted-more-said-anyway', 'panel', J, " && d.more === undefined && _fl.delMost === 300) h +=", " && d.more === undefined) h +="),
    ('deleted-more-no-loading', 'panel', J, "            $('#jfDelWrap .jf-del-more').prop('disabled', true).text('Loading…');", ""),
    ('deleted-more-one-step', 'panel', J, "_fl.delMost = Math.max(300, ((_filesData && _filesData.data) || []).length) + 300;", "_fl.delMost = 600;"),
    # ---- (2026-12-24, frows) a file's menu
    ('rows-menu-no-focus', 'rows', J, "        if (it && !again) it.focus({ preventScroll: true });\n", ""),
    ('rows-menu-said-open', 'rows', J, "        o.b.setAttribute('aria-expanded', 'false');\n", ""),
    ('rows-menu-not-said-open', 'rows', J, "        b.setAttribute('aria-expanded', 'true');\n", ""),
    ('rows-menu-its-button-opens-again', 'rows', J, "if (_flMenu && _flMenu.k === k) flMenuClose(true); else if (k) flMenuOpen(k);", "if (k) flMenuOpen(k);"),
    ('rows-menu-no-arrow-up', 'rows', J, "if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;", "if (e.key !== 'ArrowDown') return;"),
    ('rows-menu-arrow-up-first', 'rows', J, "            if (e.key === 'ArrowUp' && _flMenu) $(_flMenu.m).find('.jf-mi:visible:enabled').last().trigger('focus');\n", ""),
    ('rows-menu-open-after-a-choice', 'rows', J, "        $(document).on('click', '.jf-menu .jf-mi', function () { flMenuClose(true); });", "        "),
    ('rows-menu-tab-stays-in', 'rows', J, "        $(document).on('keydown', '.jf-menu', function (e) { if (e.key === 'Tab') flMenuClose(true); });", "        "),
    ('rows-menu-press-elsewhere', 'rows', J, "        document.addEventListener('mousedown', off, true);\n", ""),
    ('rows-menu-focus-elsewhere', 'rows', J, "function (e) { if (_flMenu && !(e.target.contains && e.target", "function (e) { if (false && !(e.target.contains && e.target"),
    ('rows-menu-over-a-scroll', 'rows', J, "e.target.contains && e.target.contains(_flMenu.m)) flMenuClose(true); }, true);", "false) flMenuClose(true); }, true);"),
    ('rows-menu-shut-by-its-own-scroll', 'rows', J, "if (_flMenu && e.target !== _flMenu.m && e.target.contains", "if (_flMenu && e.target.contains"),
    ('rows-menu-over-a-resize', 'rows', J, "        window.addEventListener('resize', function () { flMenuClose(true); });\n", ""),
    ('rows-menu-escape', 'rows', J, "        if (flMenuClose(true) || faEscape()) return true;", "        if (faEscape()) return true;"),
    ('rows-menu-under-the-window', 'rows', J, "r.top - 3 - at.height >= 8) top = r.top - 3 - at.height;", "false) top = 0;"),
    ('rows-menu-in-a-moved-box', 'rows', J, "m.style.top = Math.round((top - at.top) / z) + 'px';", "m.style.top = Math.round(top / z) + 'px';"),
    ('rows-menu-button-measured-first', 'rows', J, "        m.style.left = m.style.top = '0px';   // before the button is measured: where it was the last time it may stick out of the dialog, which then has a scroll bar and stands 8 px higher\n        m.style.maxHeight = Math.floor((window.innerHeight - 16) / z) + 'px';\n        r = b.getBoundingClientRect();\n", "        r = b.getBoundingClientRect();\n        m.style.left = m.style.top = '0px';   // before the button is measured: where it was the last time it may stick out of the dialog, which then has a scroll bar and stands 8 px higher\n        m.style.maxHeight = Math.floor((window.innerHeight - 16) / z) + 'px';\n"),
    ('rows-menu-size-left', 'rows', J, "m.style.left = Math.round((left - at.left) / z) + 'px';", "m.style.left = Math.round(left - at.left) + 'px';"),
    ('rows-menu-size-top', 'rows', J, "m.style.top = Math.round((top - at.top) / z) + 'px';", "m.style.top = Math.round(top - at.top) + 'px';"),
    ('rows-menu-size-low-window', 'rows', J, "        m.style.maxHeight = Math.floor((window.innerHeight - 16) / z) + 'px';\n", ""),
    ('rows-menu-size-low-window-zoom', 'rows', J, "Math.floor((window.innerHeight - 16) / z) + 'px'", "Math.floor(window.innerHeight - 16) + 'px'"),
    ('rows-tip-on-the-button', 'rows', J, "\" aria-label=\"' + esc('More for ' + name)", "\" title=\"More\" aria-label=\"' + esc('More for ' + name)"),
    ('filter-tip-on-the-box', 'rows', J, "            $tip.data('inside', inside).attr('title',", "            $tip.data('inside', inside); $('#jfFilter').attr('title',"),
    ('filter-tip-only-with-text', 'rows', J, "if ($tip.length && $tip.data('inside') !== inside) {", "if ($tip.length && inside && $tip.data('inside') !== inside) {"),
    ('rows-deleted-nobodys-note', 'rows', J, "else if (where || it.note.reply || !snip) meta.push(", "else if (where || it.note.reply) meta.push("),
    ('rows-deleted-named-twice', 'rows', J, "if (!snip && added && !where && !it.note.reply && flLow(it.uploaded_by) === flLow(it.note.author)) meta[added - 1]", "if (false) meta[added - 1]"),
    ('rows-deleted-another-name-lost', 'rows', J, "&& flLow(it.uploaded_by) === flLow(it.note.author)) meta[added - 1]", ") meta[added - 1]"),
    ('rows-release-says-nothing', 'rows', J, "        if ($btn.is('.jf-mi')) status(esc(busy), 'info');", "        "),
    ('rows-clear-unnamed', 'rows', J, ' jf-sel-clear" aria-label="Clear the selection" hidden>', ' jf-sel-clear" hidden>'),
    ('views-ring-cut', 'rows', C, ".jf-view:focus-visible { outline-offset: -2px !important; }", ".jf-view:focus-visible { outline-offset: -2px; }"),
    ('views-ring-cut-at-the-edge', 'rows', C, "    margin-left: -4px;\n", "    margin-left: -4px; padding-left: 0;\n"),
    ('views-jump-without-a-hold', 'rows', C, ".jf-body > [hidden],\n#jfHoldTop:empty { display: none; }", ".jf-body > [hidden] { display: none; }"),
    ('rows-soon-without-its-day', 'rows', J, "        else if (kind === 'soon') out.push('expires ' + esc(filesDay(m.e)));", "        else if (kind === 'none') out.push('expires ' + esc(filesDay(m.e)));"),
    ('history-said-too-early', 'rows', J, "        flSay('Loading its history…');", "        flSay('History shown under the file.');"),
    ('history-error-not-said', 'rows', J, "flSay(h.err || 'History shown under the file.'); } }", "flSay('History shown under the file.'); } }"),
    ('history-said-at-every-reading', 'rows', J, "    function flHistSay(h) { if (h.say) { h.say = false;", "    function flHistSay(h) { if (h) {"),
    ('history-again-not-said', 'rows', J, "_fl.hist[k].err = ''; _fl.hist[k].say = true;", "_fl.hist[k].err = '';"),
    ('zip-end-said-twice', 'rows', J, "            if (!far) flSay(said);", "            flSay(said);"),
    ('zip-failed-said-twice', 'rows', J, "            if (!far) flSay(msg);", "            flSay(msg);"),
    ('zip-end-not-said', 'rows', J, "            if (!far) flSay(said);", "            if (far) flSay(said);"),
    ('sum-without-words', 'rows', J, "'<span class=\"jf-sum-w\"> in all</span>'", "''"),
    ('sum-words-on-a-phone', 'rows', C, "@media (max-width: 600px) { .jf-sum-w {", "@media (max-width: 60px) { .jf-sum-w {"),
    ('rows-deleted-just-reply', 'rows', J, "(it.note.reply ? (where || !snip ? 'reply' : 'in a reply') : 'note')", "(it.note.reply ? 'reply' : 'note')"),
    ('forms-gone-unsaid', 'rows', J, "        flFormsGone(live);   // (2026-12-24, frows)\n", ""),
    ('forms-gone-behind-notes', 'rows', J, "        if (!$('#journalFilesBody').is(':visible')) return;   // said when the tab shows again\n", ""),
    ('forms-gone-while-saved', 'rows', J, "                if (live[id] || o[id].busy) return;", "                if (live[id]) return;"),
    ('forms-gone-nothing-entered', 'rows', J, "        gone(_fl.det, function (st) { return flDetTouched(st).any; });", "        gone(_fl.det, function (st) { return true; });"),
    ('forms-gone-new-version', 'rows', J, "        gone(_fl.nv, function (st) { return !!(st.file || st.d || st.dx || st.ex || (st.e && st.a !== '1')); });\n", ""),
    ('focus-nowhere', 'rows', J, "        flFocus((p.row && $(p.row).find('.jf-more-btn')[0]) || $('#journalFilesBody .jf-view.is-active')[0]);", "        "),
    ('focus-past-its-row', 'rows', J, "        flFocus((p.row && $(p.row).find('.jf-more-btn')[0]) || ", "        flFocus("),
    ('types-button-loses-its-place', 'rows', J, "#jfLiveMore, #jfDelWrap, #jfSetWrap');", "#jfLiveMore, #jfDelWrap');"),
    ('focus-off-not-kept', 'rows', J, "        _flOff = $e.length === 1 && $e[0].disabled ? at : null;", "        _flOff = null;"),
    ('focus-off-of-long-ago', 'rows', J, "        if (el && el !== document.body) _flOff = null;   // the reader has gone on\n", ""),
    ('focus-form-gone-to-the-tab', 'rows', J, "        else if (!$e.length) flFocus($f.find('.jf-more-btn')[0] || $('#jfView-live')[0]);", "        else if (!$e.length) { }"),
    ('focus-net-none', 'rows', J, "    function flNet() { if (_flIn && !_flOff && !_flNext) flFocus(", "    function flNet() { if (false) flFocus("),
    ('focus-net-too-early', 'rows', J, "    function flNet() { if (_flIn && !_flOff && !_flNext) flFocus(", "    function flNet() { if (_flIn && !_flNext) flFocus("),
    ('focus-net-before-the-next', 'rows', J, "    function flNet() { if (_flIn && !_flOff && !_flNext) flFocus(", "    function flNet() { if (_flIn && !_flOff) flFocus("),
    ('focus-next-used-early', 'rows', J, "return !!_flNext && _filesReq > _flNext.req; }", "return !!_flNext; }"),
    ('focus-next-used-by-another-list', 'rows', J, "req: later ? Infinity : _filesReq };", "req: _filesReq };"),
    ('focus-next-never', 'panel', J, "        next.req = _filesReq;   // (2026-12-24, frows)\n", ""),
    ('focus-select-all-off-under-one', 'rows', J, "        if (had && !shown.length) flZipFocus();\n", ""),
    ('focus-row-not-its-menu', 'rows', J, " || $i.find('.jf-more-btn')[0] || $i.filter('.jf-item')[0] : null);", " || $i.filter('.jf-item')[0] : null);"),
    ('focus-refused-drawn-again', 'rows', J, "_flNext = null; flFocus($btn[0]); flPlaceBack(place); };", "_flNext = null; flFocus($btn[0]); };"),
    ('focus-refused-restore-drawn-again', 'rows', J, "_flNext = null; flFocus(btn); flPlaceBack(place); };", "_flNext = null; flFocus(btn); };"),
    ('focus-net-after-a-press-on-nothing', 'rows', J, "        document.addEventListener('mousedown', function () { _flIn = false; }, true);", "        "),
    ('focus-net-from-elsewhere', 'rows', J, "{ _flIn = !!(e.target.closest && e.target.closest('#journalFilesBody')); }", "{ _flIn = true; }"),
    ('focus-clear-to-a-button-off', 'rows', J, "$(b && !b.disabled ? b : '#jfFilter').trigger('focus'); }", "$(b).trigger('focus'); }"),
    ('focus-download-off-under-one', 'rows', J, "        if (had && !_fl.busy) flZipFocus();", "        if (had && !_fl.busy && n) flZipFocus();"),
    ('rows-menu-shut-by-deleted-unread', 'rows', J, "        var not = function (msg) {", "        var not = function (msg) { flMenuClose(true);"),
    ('rows-menu-safari', 'rows', J, "if (_flMenu && !(e.target.contains && e.target.contains(_flMenu.m))) off(e); }, true);", "off(e); }, true);"),
    ('views-types-smudge', 'rows', C, ".jf-body .jf-types { box-shadow: none; }", ".jf-types { box-shadow: none; }"),
    ('rows-dark-ticked', 'rows', C, "body.is-dark .jf-item.jf-file.is-picked { background:", "body.is-dark .jf-none { background:"),
    ('rows-dark-focus', 'rows', C, "body.is-dark .jf-item:hover,\nbody.is-dark .jf-item:focus-within { background:", "body.is-dark .jf-none { background:"),
    ('rows-menu-left-edges', 'rows', J, "Math.min(r.right, window.innerWidth - 8) - at.width);", "Math.min(r.left, window.innerWidth - 8));"),
    ('rows-menu-measured-late', 'rows', C, "    transition-property: none;   /* as .jf-body: Firefox measured the place it had the last time, and put it in the window's corner */\n", ""),
    ('rows-height-kept-late', 'rows', C, "    transition-property: none;   /* with reduced motion main.css gives everything transitions of 0.001 ms: a height kept would come a frame late (Firefox) */\n", ""),
    ('rows-menu-lost-by-a-search', 'rows', J, "        flZipUi();\n        flGets();\n        flMenuAgain();   // (2026-12-24, frows)\n", "        flZipUi();\n        flGets();\n"),
    ('rows-menu-lost-in-deleted-files', 'rows', J, "        flViewSync();   // (2026-12-24, frows)\n        flGets();\n        flMenuAgain();\n", "        flViewSync();   // (2026-12-24, frows)\n        flGets();\n"),
    ('rows-menu-over-the-other-tab', 'rows', J, "        flMenuClose();   // (2026-12-24, frows) a file's menu goes with its tab\n", ""),
    ('rows-menu-over-another-view', 'rows', J, "        if (!b || v === _fl.view || !flViewHas(v)) return;\n        flMenuClose();\n", "        if (!b || v === _fl.view || !flViewHas(v)) return;\n"),
    ('rows-choice-shuts-its-form', 'rows', J, "            if (_fl.det[id]) { $(flForm(id, '.jf-docform'))", "            if (_fl.det[id]) { delete _fl.det[id]; flRepaintItem(id); return; $(flForm(id, '.jf-docform'))"),
    ('rows-focus-not-to-the-button', 'rows', J, "return (el && el.closest && el.closest('.jf-menu[hidden]')) ? $(el).closest('.jf-item').find('.jf-more-btn')[0] : el; }", "return el; }"),
    # ---- the views
    ('views-first', 'rows', J, "if (!_fl.view || !flViewHas(_fl.view)) _fl.view = 'live';", "if (!_fl.view || !flViewHas(_fl.view)) _fl.view = !n.live && n.del ? 'del' : 'live';"),   # (2026-12-26, addfiles) always On notes: files are added there
    ('views-one-taken-away', 'rows', J, "if (!_fl.view || !flViewHas(_fl.view)) _fl.view = 'live';", "if (!_fl.view) _fl.view = 'live';"),
    ('views-keys-stop', 'rows', J, "($t.index(this) + d + $t.length) % $t.length;", "Math.min($t.length - 1, Math.max(0, $t.index(this) + d));"),
    ('views-keys-to-a-hidden-one', 'rows', J, "$t = $(this).closest('[role=\"tablist\"]').find('[role=\"tab\"]:visible');", "$t = $(this).closest('[role=\"tablist\"]').find('[role=\"tab\"]');"),
    ('views-at-the-top', 'rows', J, "        b.scrollTop = _fl.at[v] || 0;", "        b.scrollTop = 0;"),
    ('views-dialog-shrinks', 'rows', J, "        flMenuClose();\n        flKeepHeight();\n", "        flMenuClose();\n"),
    ('views-sum-on-all', 'rows', J, "        $('#jfSum').prop('hidden', _fl.view !== 'live');\n", ""),
    ('views-hold-said-twice', 'rows', J, "        $('#jfHoldTop').prop('hidden', _fl.view === 'hold');   // its own view says it whole\n", ""),
    ('views-hold-focus-lost', 'rows', J, "{ flViewGo('hold'); $('#jfView-hold').trigger('focus'); }", "{ flViewGo('hold'); }"),
    # ---- the filter's frame, Show, Download
    ('filter-dialog-shrinks', 'rows', J, "                flKeepHeight();   // (2026-12-24, frows)\n", ""),
    ('filter-show-dialog-shrinks', 'rows', J, "flPlanDrop(); flKeepHeight();\n", "flPlanDrop();\n"),
    ('filter-escape-from-anywhere', 'rows', J, "if (el && (el.id === 'jfFilter' || el.id === 'jfFilterClear') && $('#jfFilter').val())", "if (el && $('#jfFilter').val())"),
    ('filter-escape-shuts-the-panel', 'rows', J, "        if (el && (el.id === 'jfFilter' || el.id === 'jfFilterClear') && $('#jfFilter').val()) { flFilterClear(); return true; }\n", ""),
    ('filter-not-said-searching', 'rows', J, "$('#jfFound').text(_fl.tq ? 'Searching\\u2026' : ", "$('#jfFound').text("),
    ('filter-count-without-words', 'rows', J, "(String(_fl.q || '').trim() || _fl.show) && all.length ? rows.length", "all.length ? rows.length"),
    ('filter-frame-no-ring', 'rows', C, ".journal-search-bar:focus-within,\n.jhist-filter-search:focus-within {", ".journal-search-bar:focus-within {"),
    ('filter-zip-button-grows', 'rows', C, "#jfZipBtn::before { content: \"Download 88 selected\";", "#jfZipBtn::before { content: \"\";"),
    ('filter-line-moves-with-the-bar', 'rows', C, "    scrollbar-gutter: stable;", "    "),
    # ---- the rows
    ('rows-long-name-pushes', 'rows', C, ".jf-chipline > .journal-attach-chip:hover { flex: 1 1 220px; min-width: 110px;", ".jf-chipline > .journal-attach-chip:hover { flex: 0 0 auto; min-width: 110px;"),
    ('rows-name-cut-to-nothing', 'rows', C, ".jf-chipline { display: flex; flex-wrap: wrap;", ".jf-chipline { display: flex; flex-wrap: nowrap;"),
    ('rows-name-takes-the-line', 'rows', C, ".jf-chipline > .journal-attach-chip:hover { flex: 1 1 220px; min-width: 110px; max-width: max-content;", ".jf-chipline > .journal-attach-chip:hover { flex: 1 1 220px; min-width: 110px;"),
    ('rows-words-wrap', 'rows', C, "overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }\n.jf-snip::before", "}\n.jf-snip::before"),
    ('show-note-with-its-tip', 'rows', J, "if (f) { f.title = ''; try", "if (f) { try"),
    ('show-note-tip-lost', 'rows', J, " f.title = tip; }", " }"),
    ('rows-dot-no-room', 'rows', C, ".jf-facts::after,\n.jf-snip::before {", ".jf-snip::before {"),
    ('rows-dot-fixed-gap', 'rows', C, ".jf-snip::before { position: absolute; transform: translateX(-100%); }", ".jf-snip::before { position: absolute; transform: translateX(-12px); }"),
    ('rows-dot-over-the-words', 'rows', C, ".jf-snip::before { position: absolute; transform: translateX(-100%); }", ".jf-snip::before { position: absolute; }"),
    ('rows-dot-left-over', 'rows', C, " clip-path: inset(-6px -6px -6px -4px); }", " }"),
    ('rows-link-keeps-room', 'rows', C, ".jf-body .jf-where .journal-note-rowref.journal-note-rowref { max-width: 260px;", ".jf-body .jf-where .journal-note-rowref.journal-note-rowref { max-width: min(260px, 100%);"),
    ('rows-half-an-emoji', 'rows', J, "s.slice(0, n - 1).replace(/[\\ud800-\\udbff]$/, '') + ", "s.slice(0, n - 1) + "),
    ('rows-people-by-their-id', 'rows', J, "return (_fl.names.hasOwnProperty(flLow(uid)) && _fl.names[flLow(uid)]) || uid;", "return uid;"),
    ('rows-buttons-of-one-name', 'rows', J, " aria-label=\"' + esc('Show note of ' + n.ATTACH_NAME) + '\"", ""),
    ('rows-restore-of-one-name', 'rows', J, " aria-label=\"' + esc('Restore ' + name) + '\"", ""),
    ('rows-phone-note-button-gone', 'rows', C, ".jf-show-note:not(:only-child) { display: none; }", ".jf-show-note { display: none; }"),
    ('rows-phone-total-on-its-own', 'rows', C, "    .jf-views { display: inline; }\n", ""),
    ('rows-phone-lists-on-two-lines', 'rows', C, "{ flex: 1 1 110px; min-width: 0; max-width: none; }", "{ flex: 0 0 auto; }"),
    ('rows-phone-tick-moves-the-list', 'rows', C, "    .jf-selsum-n { display: none; }", "    "),
    ('rows-phone-no-note-in-the-menu', 'rows', C, "    .jf-body .jf-menu .jf-m-note.jf-m-note { display: block; }\n", ""),
]
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
BATCH = 6   # so many pages one after the other in one browser, each in a frame of its own: starting it is what takes the time
TELL = "<script>var TELL = setInterval(function () { var o = document.getElementById('out').textContent; if (/TOTAL pass=/.test(o)) { clearInterval(TELL); parent.postMessage({ page: PAGE, out: o }, '*'); } }, 50);</script>"
FRAMES = """<!DOCTYPE html><html><head><meta charset="utf-8"></head><body><pre id="out">running</pre><script>
var L = LIST, R = {}, i = -1, t = 0;
function next() { var f = document.querySelector('iframe'); if (f) f.remove(); clearTimeout(t); if (++i >= L.length) { document.getElementById('out').textContent = JSON.stringify(R); return; }
    f = document.createElement('iframe'); f.style.cssText = 'width:1364px;height:900px;border:0'; f.src = L[i]; document.body.appendChild(f); t = setTimeout(next, 200000); }
window.addEventListener('message', function (e) { if (e.data && e.data.page === L[i]) { R[L[i]] = e.data.out; next(); } });
next();
</script></body></html>"""
def build(m, out):   # one page: the app's files with the break in them (m[3] None: none); '' or why it could not be made
    name, kind, rel, old, new = m
    d = tempfile.mkdtemp(prefix='pnbfsm_')
    try:
        for f in COPY[kind]:
            os.makedirs(os.path.dirname(os.path.join(d, f)) or d, exist_ok=True); shutil.copyfile(os.path.join(APP, f), os.path.join(d, f))
        if old is not None:
            p = os.path.join(d, rel); b = open(p, 'rb').read()
            if b.count(b'\r\n') > b.count(b'\n') // 2: old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
            c = b.count(old.encode('utf-8'))
            if c != 1: return 'ANCHOR %d' % c
            open(p, 'wb').write(b.replace(old.encode('utf-8'), new.encode('utf-8')))
        r = subprocess.run([sys.executable, '-I', '-X', 'utf8', os.path.join(HERE, RUN[kind][0]), '--app', d, '--page', out] + RUN[kind][1:], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300)
        if not os.path.isfile(out): return 'NO PAGE ' + (r.stdout + r.stderr)[-200:]
        s = open(out, encoding='utf-8').read()
        open(out, 'w', encoding='utf-8').write(s.replace('</body>', TELL.replace('PAGE', json.dumps(os.path.basename(out))) + '</body>') if s.count('</body>') == 1 else s[:s.rindex('</body>')] + TELL.replace('PAGE', json.dumps(os.path.basename(out))) + '</body></html>')
        return ''
    finally:
        shutil.rmtree(d, ignore_errors=True)
def batch(ms):   # {name: (verdict, fails)}; a page that gave no total is missing
    d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbfsb_')); res = {}
    try:
        names = {}
        for m in ms:
            why = build(m, os.path.join(d, m[0] + '.html'))
            if why: res[m[0]] = (why, '')
            else: names[m[0] + '.html'] = m[0]
        if names:
            q = os.path.join(d, 'all.html'); open(q, 'w', encoding='utf-8').write(FRAMES.replace('LIST', json.dumps(list(names))))
            r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--user-data-dir=' + os.path.join(d, 'prof'), '--window-size=1400,1000',
                                '--virtual-time-budget=%d' % (210000 * len(names)), '--dump-dom', 'file:///' + q.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=7200)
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
