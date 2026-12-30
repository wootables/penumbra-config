# fsweep client mutants (2026-12-23): single-point breakages of the journal panel's forms as the sweep left them (penumbra_journal.js:
# the note box and a post with no answer, Edit details and two people at once, New version, the document types' box, the list
# drawn round a form that is typed in, Escape, a dropped file, answers that come after the panel was closed). Each must turn its
# suite red: doc and keep = client_doc.py with client_doc_tests.js / client_keep_tests.js, forms = client_forms.py.
#   py -3 mutants_fsweep_fileforms.py [--app <app dir>] [--lanes N] [--anchors] [name ...]   (2 lanes - more lanes of headless
#   Edge read as false kills). Six breaks are judged in one browser, after the unbroken copy: that one must be GREEN there, or they are not judged.
import concurrent.futures as cf, html, json, os, re, shutil, subprocess, sys, tempfile
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
PJ, MJ = 'js/penumbra_journal.js', 'js/main.js'
EDGE = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
COPY = (PJ, MJ, 'js/jquery-3.7.1.min.js', 'js/moment.min.js', 'js/penumbra_daybox.js', 'manage_journal.php', 'index.php')
M = [
    # Edit details: dates typed in part, what it opened on, a second Save
    ('det-half', PJ, "        if (wrong) { status(esc(wrong.message), 'warn'); flDay().enter(wrong.el); return; }\n        flDetDraft($f[0]);", "        flDetDraft($f[0]);", 'doc'),
    ('det-no-was', PJ, "st.fid ? { file_id: st.fid, was: st.was } : {}", "{}", 'doc'),
    ('det-was-now', PJ, "st.fid ? { file_id: st.fid, was: st.was } : {}", "st.fid ? { file_id: st.fid, was: flDetStart(r, flMeta(r.n)).was } : {}", 'doc'),
    ('det-409-dropped', PJ, "            if (open() && now && c === 'changed' && +j.file_id) {", "            if (false) {", 'doc'),
    ('det-409-typed-lost', PJ, "        if (!mine.e) { st.e = nw.e; st.a = nw.a; }", "        st.e = nw.e; st.a = nw.a;", 'doc'),
    ('det-409-theirs-unseen', PJ, "        if (!mine.d) st.d = nw.d;\n", "", 'doc'),
    ('det-409-old-was', PJ, "        st.fid = fid; st.was = nw.was; st.kw = nw.kw; st.fresh = 1;", "        st.fid = fid; st.kw = nw.kw; st.fresh = 1;", 'doc'),
    # (st.fresh there: nothing to break any more where a form can be inert - it stands still while it is saved, so no focus holds the old one)
    ('det-409-own-quarrel', PJ, "        if (mine.any && !flDetTouched(st).any) {", "        if (false) {", 'doc'),
    ('det-409-untouched-unsaid', PJ, "                + (mine.any ? 'Yours were not saved.", "                + (true ? 'Yours were not saved.", 'doc'),
    ('det-unread-meta-lost', PJ, "else if (!resp.meta_unread) delete _filesInfo.meta[fid];", "else delete _filesInfo.meta[fid];", 'doc'),
    ('det-unread-no-list', PJ, "                late(resp.message || 'Saved.', 'success');\n                loadNotes(false);\n", "                late(resp.message || 'Saved.', 'success');\n", 'doc'),
    ('det-types-unheard', PJ, "            if (open() && j.types) { st.fresh = 1; flTypesNow(j.types); }", "", 'doc'),
    ('det-field-no-focus', PJ, "            if (open() && j.field) flFieldFocus(flForm(id, '.jf-docform'), String(j.field));", "", 'doc'),
    ('det-added-unmarked', PJ, "(added ? ' data-added=\"' + added + '\"' : '')", "''", 'doc'),
    ('det-months-stale', PJ, "            else { st.e = ex; if (!ex) st.a = ''; }", "", 'doc'),
    ('det-months-own-moved', PJ, "            if (ex !== st.e && m && m.e && st.e === m.e) st.a = '0';   // the date the file has: other months do not move it\n            else {", "            {", 'doc'),
    ('det-follow-never', PJ, "        flDetFollow();   // (2026-12-23, fsweep)\n", "", 'doc'),
    ('det-follow-typed', PJ, "            if (!r || st.busy || flDetTouched(st).any ||", "            if (!r || st.busy ||", 'doc'),
    ('det-noanswer-as-error', PJ, "        return signedOut(xhr) ? 'Nothing was saved: your sign-in has run out. Sign in again, then save again.' : noAnswer(xhr, st) ? unsure : failText(xhr, words);", "        return failText(xhr, words);", 'doc'),
    # the keep-until date
    ('keep-click-twice', PJ, "$(document).on('input change', '.jf-docform .jf-keep-fv', function", "$(document).on('change', '.jf-docform .jf-keep-fv', function", 'keep'),
    ('keep-over-by-hand', PJ, "        if (k && m.ko) st.ka = 'o';", "", 'keep'),
    ('keep-over-never-later', PJ, "past = !!rule && rule >= k;", "past = false;", 'keep'),
    ('keep-over-shortened', PJ, "        if (kSend.retain_until && st.ka === 'o' && !flDetKeepOver(r, flMeta(r.n), st)) kSend.retain_until = st.kf === '1' ? 'forever' : st.k;\n", "", 'keep'),
    ('keep-over-forever-as-date', PJ, "kSend.retain_until = st.kf === '1' ? 'forever' : st.k;", "kSend.retain_until = st.k;", 'keep'),
    ('keep-unlisted-by-hand', PJ, "        if (st.ka === '0' && (rule !== null || st.kh)) return", "        if (st.ka === '0') return", 'keep'),
    ('keep-unlisted-typed', PJ, "_fl.det[id].kh = '1'; });", "_fl.det[id].kh = ''; });", 'keep'),
    ('keep-was-for-anyone', PJ, "        if (flCanKeep()) st.was.retain_until =", "        st.was.retain_until =", 'keep'),
    ('keep-was-9999', PJ, "st.was.retain_until = k === FL_FOREVER ? 'forever' : k;", "st.was.retain_until = k;", 'keep'),
    # New version
    ('nv-half', PJ, "        if (wrong) { flNvErr($f[0], st, wrong.message); flDay().enter(wrong.el); return; }\n", "", 'doc'),
    ('nv-half-pick', PJ, "            if (r && flHalf(form)) {", "            if (false) {", 'doc'),
    ('nv-refusal', PJ, "            var no = P.journalAttachRefusal ? P.journalAttachRefusal(f) : null;", "            var no = null;", 'doc'),
    ('nv-name', PJ, "        fd.append('file_name', file.name);   // (2026-12-23, fsweep) beside it: in the file's own header a double quote arrives as %22\n        st.busy", "        st.busy", 'doc'),
    ('nv-noanswer-no-list', PJ, "                loadNotes(false); rowNotesChanged();\n            }, 2000);", "            }, 2000);", 'doc'),
    ('nv-late-unsaid', PJ, "ifPanelGoes(tell); else tell();\n        });\n    }", "ifPanelGoes(tell);\n        });\n    }", 'doc'),
    ('nv-cleared-unsaid', PJ, "            if (seen()) ifPanelGoes(tell); else tell();", "            if (!seen()) tell();", 'doc'),
    ('nv-other-report', PJ, "            if (open()) delete _fl.nv[id];\n            late(resp.message || 'Saved.', 'success');\n            if (String(rid) !== String(reportId())) return;", "            delete _fl.nv[id];\n            late(resp.message || 'Saved.', 'success');", 'doc'),
    ('nv-field', PJ, "            field = String(j.field || '');\n", "", 'doc'),
    ('nv-months', PJ, "            st.e = mo ? P.journalAddMonths(st.d || filesToday(), mo) : '';\n            if (!st.e) st.a = '';\n", "", 'doc'),
    # the list drawn round a form that is typed in
    ('draw-anew', PJ, "        if (!any) { $ul.html(shown.map(flItemHtml).join('')); return; }", "        { $ul.html(shown.map(flItemHtml).join('')); return; }", 'doc'),
    ('draw-focus-moved', PJ, "            if (li === pin) before = false; else ul.insertBefore(li, before ? pin : null);", "            ul.insertBefore(li, null);", 'doc'),
    ('draw-round-not', PJ, "            if (k) flDrawRound(li, nw, k.forms);\n", "", 'doc'),
    ('draw-other-file-kept', PJ, " || (+r.n.ATTACH_FILE_ID || 0) !== (+li.getAttribute('data-file-id') || 0)) return out;", ") return out;", 'doc'),
    ('draw-place-lost', PJ, "        if (!flNextDue()) flFocusBack(at);", "        ", 'doc'),
    ('draw-half-unseen', PJ, "(f.contains(document.activeElement) || flHalf(f))) out.push(f);", "false) out.push(f);", 'doc'),
    # the document types' box
    ('set-no-was', PJ, "            if (wn && (wn !== nm || wg !== g)) types[types.length - 1].was = { name: wn, group: wg };\n", "", 'doc'),
    ('set-was-name-only', PJ, "            if (wn && (wn !== nm || wg !== g))", "            if (wn && wn !== nm)", 'doc'),
    ('set-renamed-no-list', PJ, "if (+resp.moved > 0 || +resp.renamed > 0) {", "if (+resp.moved > 0) {", 'doc'),
    ('set-message', PJ, "            st.msg = String(resp.message || 'Saved.');", "            st.msg = (+resp.moved > 0 && resp.message) ? String(resp.message) : 'Saved.';", 'doc'),
    ('set-409-old-keep', PJ, "$.extend({}, d, { keep: null, keep_from: null }, j.settings);", "$.extend({}, d, j.settings);", 'doc'),
    ('set-half', PJ, "        if (wrong) { $('#jfSetWrap .jf-set-err').text(wrong.message); wrong.el.focus(); return; }\n", "", 'doc'),
    ('set-loading-for-good', PJ, "                if (st !== _fl.set || !st.open || my !== _flSetReq) return;\n                st.err = signedOut", "                if (st !== _fl.set || !st.open || my !== _flSetReq || (xhr && xhr.status === 0)) return;\n                st.err = signedOut", 'doc'),
    ('set-again-dead', PJ, "        $(document).on('click', '.jf-set-again', flSetOpen);", "        ", 'doc'),
    ('set-look-never', PJ, "            if (!signedOut(xhr) && noAnswer(xhr, how)) {", "            if (false) {", 'doc'),
    ('set-look-spaces', PJ, "return $.trim(String(v || '').replace(/\\s+/g, ' ')); }", "return String(v || ''); }", 'doc'),
    ('set-look-keep', PJ, "(o.notify || []).map(function (u) { return flLow(u); }), k(o)]);", "(o.notify || []).map(function (u) { return flLow(u); })]);", 'doc'),
    ('set-look-people', PJ, "(o.notify || []).map(function (u) { return flLow(u); }), k(o)]);", "k(o)]);", 'doc'),
    ('set-look-as-saved', PJ, "                        if (ok && flSetSame(now, c)) landed(", "                        if (ok) landed(", 'doc'),
    ('set-signin', PJ, "            if (!signedOut(xhr) && noAnswer(xhr, how)) {", "            if (true) {", 'doc'),
    ('set-late', PJ, "            sayLate((had ? '' : about) + words, nw ? 'warn' : 'success', rid, about + words);", "            status((had ? '' : about) + words, nw ? 'warn' : 'success');", 'doc'),
    # refused because of someone else, when the panel was closed before the answer or goes right after it; opened again: the line names what it is about
    ('det-409-closed', PJ, "            if ($(flForm(id, '.jf-docform')).is(':visible')) ifPanelGoes(tell); else tell();", "            if ($(flForm(id, '.jf-docform')).is(':visible')) ifPanelGoes(tell);", 'doc'),
    ('det-409-cleared', PJ, "            if ($(flForm(id, '.jf-docform')).is(':visible')) ifPanelGoes(tell); else tell();", "            if (!$(flForm(id, '.jf-docform')).is(':visible')) tell();", 'doc'),
    ('det-409-twice', PJ, "            if ($(flForm(id, '.jf-docform')).is(':visible')) ifPanelGoes(tell); else tell();", "            tell();", 'doc'),
    ('det-409-own-nameless', PJ, "            late('The details are stored as you typed them.', 'success');", "            sayLate('The details are stored as you typed them.', 'success');", 'doc'),
    ('late-nameless', PJ, "        sayLate(had ? esc(words) : named, kind, rid, named);", "        sayLate(esc(words), kind, rid, named);", 'doc'),
    ('late-always-named', PJ, "        sayLate(had ? esc(words) : named, kind, rid, named);", "        sayLate(named, kind, rid, named);", 'doc'),
    ('set-409-closed', PJ, "                tell(st.err, 'warn');   // (2026-12-23, fsweep) in the form, and nobody saw it once the panel was closed\n", "", 'doc'),
    ('set-earlier-closed', PJ, "                tell('Nothing was saved yet: the change would keep", "                if (false) tell('Nothing was saved yet: the change would keep", 'doc'),
    ('set-refused-cleared', PJ, "if (seen()) ifPanelGoes(function () { late(words, kind); }); else late(words, kind); };", "if (!seen()) late(words, kind); };", 'doc'),
    ('set-refused-twice', PJ, "if (seen()) ifPanelGoes(function () { late(words, kind); }); else late(words, kind); };", "late(words, kind); };", 'doc'),
    ('set-late-nameless', PJ, "words = 'Document types and expiry emails: ' + words; sayLate(esc(words), kind, rid); };", "sayLate(esc(words), kind, rid); };", 'doc'),
    ('set-saved-nameless', PJ, "            sayLate((had ? '' : about) + words, nw ?", "            sayLate(words, nw ?", 'doc'),
    # Escape, a dropped file
    ('esc-hits', PJ, "        if ($hits.length && $hits.is(':visible')) { flNHide(); $('#jfSetWrap .jf-n-input').trigger('focus'); return true; }\n", "", 'doc'),
    ('esc-set-typed', PJ, " || JSON.stringify(flSetCollect()) !== st.held)) return false;", ")) return false;", 'doc'),
    ('esc-name-typed', PJ, "if (st.data && ($.trim($('#jfSetWrap .jf-n-input').val() || '') || ", "if (st.data && (", 'doc'),
    ('esc-det-typed', PJ, "        if (det ? flDetTouched(d).any : (d.file || d.d || d.a === '0')) return false;", "        if (!det && (d.file || d.d || d.a === '0')) return false;", 'doc'),
    ('esc-nv-typed', PJ, "        if (det ? flDetTouched(d).any : (d.file || d.d || d.a === '0')) return false;", "        if (det && flDetTouched(d).any) return false;", 'doc'),
    ('esc-half', PJ, "        if (!d || d.busy || flHalf(form)) return false;", "        if (!d || d.busy) return false;", 'doc'),
    ('esc-signin', PJ, " || $('#ssoRefreshLightbox').is(':visible')) return false;", ") return false;", 'doc'),
    ('drop-peek-opens', PJ, "        if (!peek) switchJournalTab('notes');", "        switchJournalTab('notes');", 'doc'),
    ('drop-tab-shut', PJ, "        if (!peek) switchJournalTab('notes');\n", "", 'doc'),
    ('drop-edit', PJ, "comp.style.display === 'none' || editTarget) return null;", "comp.style.display === 'none') return null;", 'doc'),
    ('drop-first-form', PJ, "        var mine = nv.filter(function (x) { return !!at && x.closest('.jf-nvform').contains(at); })[0] || nv[0];", "        var mine = nv[0];", 'doc'),
    ('drop-busy', PJ, "filter(function () { return !this.disabled && ", "filter(function () { return ", 'doc'),
    # the note box
    ('post-half', PJ, "        if (wrong) { status(esc(wrong.message), 'warn'); fileSaid(); flDay().enter(wrong.el); return; }\n        if (tooManyMentions(text))", "        if (tooManyMentions(text))", 'forms'),
    ('composer-file-box', PJ, "        if (P.journalAttachAccept) $('#journalComposer .journal-attach-input').attr('accept', P.journalAttachAccept);", "        if (false) $('#x').attr('y', 1);", 'forms'),   # (2026-12-25, jfkinds)
    ('post-refusal', PJ, "        var no = (file && P.journalAttachRefusal) ? P.journalAttachRefusal(file) : '';", "        var no = '';", 'forms'),
    ('post-name', PJ, "            fd.append('file_name', file.name);   // (2026-12-23, fsweep) beside it: in the file's own header a double quote arrives as %22\n            if (P.journalDocAppend)", "            if (P.journalDocAppend)", 'forms'),
    ('post-types', PJ, "                if (here) flTypesNow(fj.types);\n", "", 'forms'),
    ('post-field', PJ, "                if (here) flFieldFocus($('#journalComposer .journal-attach-selected')[0], fj.field);\n", "", 'forms'),
    ('elsewhere-types', PJ, "                if (here) flTypesNow(fj.types);\n", "                flTypesNow(fj.types);\n", 'forms'),
    ('elsewhere-focus', PJ, "                if (here) flFieldFocus($('#journalComposer .journal-attach-selected')[0], fj.field);\n", "                flFieldFocus($('#journalComposer .journal-attach-selected')[0], fj.field);\n", 'forms'),
    ('elsewhere-line', PJ, "        if (here) status(msg, kind);\n        if (here && ", "        status(msg, kind);\n        if (here && ", 'forms'),
    ('elsewhere-unsaid', PJ, "        if (here && $('#journalLightbox').is(':visible')) ifPanelGoes(tell); else tell();\n    }\n    // (2026-12-23, fsweep) What became", "        if ($('#journalLightbox').is(':visible')) ifPanelGoes(tell); else tell();\n    }\n    // (2026-12-23, fsweep) What became", 'forms'),
    ('elsewhere-looking', PJ, "                if (here) status('No answer came back. Looking whether your note", "                status('No answer came back. Looking whether your note", 'forms'),
    ('look-old-main', PJ, "            if (!P.journalFindSaved) { then('unsure'); return; }", "            if (!P.journalFindSaved) { then('not'); return; }", 'forms'),
    ('look-old-main-no-list', PJ, "                    if (not || how === 'unsure') loadNotes(false);", "                    if (not) loadNotes(false);", 'forms'),
    ('post-no-look', PJ, "            if (noAnswer(xhr, st)) {   // (2026-12-23, fsweep) never posted again by itself; Post waits for the look", "            if (false) {", 'forms'),
    ('post-free-meanwhile', PJ, "            if (!looking) settle();", "            settle();", 'forms'),
    ('post-never-free', PJ, "function (how, n) {\n                    settle();\n", "function (how, n) {\n", 'forms'),
    ('look-older', PJ, "return (isNaN(now) || isNaN(c) || now - c <= age) && (!sent.fits", "return (true) && (!sent.fits", 'forms'),
    ('look-known', PJ, "notesCache.forEach(function (n) { if (n) known[String(n.ID)] = 1; });", "", 'forms'),
    ('look-redirect', PJ, "then(r.type === 'opaqueredirect' || (r.headers", "then((r.headers", 'forms'),
    ('look-saved-kept', PJ, "                    if (how === 'saved') { landed(", "                    if (false) { landed(", 'forms'),
    ('signin-as-error', PJ, "            if (signedOut(xhr)) { outSaid(); return; }\n", "", 'forms'),
    ('lost-other-report', PJ, "        var lost = lostSaid(_lostPost) ? _lostPost : null;", "        var lost = _lostPost;", 'forms'),
    ('lost-twice', PJ, "status(lost.msg, lost.kind); _lostPost = null; } else", "status(lost.msg, lost.kind); } else", 'forms'),
    ('lost-cleared', PJ, "        if (here && $('#journalLightbox').is(':visible')) ifPanelGoes(tell); else tell();\n    }\n    // (2026-12-23, fsweep) What became", "        if (!here || !$('#journalLightbox').is(':visible')) tell();\n    }\n    // (2026-12-23, fsweep) What became", 'forms'),
    # a refused reply, an edit: told with the panel closed, looked for when no answer came
    ('reply-gone-unsaid', PJ, "        postStatus('The note you were replying to has been deleted,", "        status('The note you were replying to has been deleted,", 'forms'),
    ('reply-privacy-unsaid', PJ, "        postStatus((replyTo !== r || !left ? ", "        status((replyTo !== r || !left ? ", 'forms'),
    ('edit-saved-unsaid', PJ, "            sayLate(msg, (unauth || offj || resp.mail_notice) ? 'warn' : 'success', rid);", "            status(msg, (unauth || offj || resp.mail_notice) ? 'warn' : 'success');", 'forms'),
    ('edit-refused-unsaid', PJ, "            sayLate(open ? line + box('the box') + more : alone, kind, rid, alone);", "            status(open ? line + box('the box') + more : alone, kind);", 'forms'),
    ('edit-refused-nameless', PJ, "            sayLate(open ? line + box('the box') + more : alone, kind, rid, alone);", "            sayLate(line + box('the box') + more, kind, rid, alone);", 'forms'),
    ('edit-text-lost', PJ, "            } else if (out) { more = endEdit(true); holdPrivateFor(t.priv); }", "            } else if (out) { endEdit(false); }", 'forms'),
    ('edit-private-lost', PJ, "            } else if (out) { more = endEdit(true); holdPrivateFor(t.priv); }", "            } else if (out) { more = endEdit(true); }", 'forms'),
    ('edit-text-claimed', PJ, "return (out && open) ? ' Your text is still in ' + where", "return out ? ' Your text is still in ' + where", 'forms'),
    ('edit-own-quarrel', PJ, "            if (xhr && xhr.status === 409 && holds((failJson(xhr) || {}).current, text)) {", "            if (false) {", 'forms'),
    ('edit-noanswer', PJ, "            if (!noAnswer(xhr, st)) { failed(", "            if (true) { failed(", 'forms'),
    ('edit-free-meanwhile', PJ, ".always(function () { if (!looking) settle(); });\n    }", ".always(function () { settle(); });\n    }", 'forms'),
    ('edit-never-free', PJ, "            readAgain(rid, function (how, resp) {\n                settle();\n", "            readAgain(rid, function (how, resp) {\n", 'forms'),
    ('edit-look-saved', PJ, "                if (holds(n, text)) { landed({ status: 'success' }, true); return; }\n", "", 'forms'),
    ('edit-look-any', PJ, "                if (holds(n, text)) { landed(", "                if (n) { landed(", 'forms'),
    ('edit-look-typed-lost', PJ, "            if (more) t.base = t.start = text; else if (editTarget === t) endEdit(false);", "            if (editTarget === t) endEdit(false);", 'forms'),
    ('edit-look-old-base', PJ, "            if (more) t.base = t.start = text; else if (editTarget === t) endEdit(false);", "            if (!more && editTarget === t) endEdit(false);", 'forms'),
    ('edit-look-theirs', PJ, "                else if (holds(n, t.base)) refused(", "                else if (n) refused(", 'forms'),
    ('edit-look-no-list', PJ, "                if (how === 'read') loadNotes(false);\n            });\n", "            });\n", 'forms'),
    ('edit-look-signin', PJ, "                if (how === 'out') { signIn(); return; }\n", "", 'forms'),
    ('edit-signin', PJ, "            if (signedOut(xhr)) { signIn(); return; }\n", "", 'forms'),
    # the delete button
    ('bar-not-drawn', PJ, "        var bar = canDelete ? deleteBar(n, t) : '';", "        var bar = '';", 'forms'),
    ('bar-asked', PJ, "            if (bar) { status(esc(bar), 'warn'); return; }", "", 'forms'),
    # (the panel's own word for a public reply of a private thread: main.js's journalDeleteQuestion says it itself by now; it is for an open page of before)
    ('del-public-as-private', PJ, "!P.journalPrivate.isPrivate(self) && threadIsPrivate(noteRootOf(self))) {", "true) {", 'forms'),
    ('del-late', PJ, "            sayLate(esc((resp.message || 'Note deleted.') + delBack), 'success', rid);", "            status(esc((resp.message || 'Note deleted.') + delBack), 'success');", 'forms'),
    ('priv-late', PJ, "sayLate(said, 'success', rid);\n                // (2026-12-23, ntsweep) a reply or an edit open", "sayLate(said, 'success', 'other');\n                // (2026-12-23, ntsweep) a reply or an edit open", 'forms'),
    ('priv-late-failed', PJ, "sayLate('<strong>Error:</strong> ' + esc(failText(xhr, 'Could not change who sees this note. Please try again.')), 'error', rid);", "status('<strong>Error:</strong> ' + esc(failText(xhr, 'Could not change who sees this note. Please try again.')), 'error');", 'forms'),
    ('del-noanswer-no-list', PJ, "so the note may have been deleted: the list is read again.', 'warn', rid);\n                setTimeout(function () { loadNotes(false); if (rowish) rowNotesChanged(); }, 2000);\n", "so the note may have been deleted: the list is read again.', 'warn', rid);\n", 'forms'),
    ('priv-noanswer', PJ, "                if (noAnswer(xhr, st)) {   // (2026-12-23, fsweep) it may be changed all the same", "                if (false) {", 'forms'),
    ('priv-noanswer-no-list', PJ, "                    setTimeout(function () { loadNotes(false); if (rowish) rowNotesChanged(); }, 2000);\n", "", 'forms'),
    # the note box: its file's type and dates while it is sent; an answered note emptied; mention e-mails held back; "clear its text instead"
    ('box-doc-not-locked', PJ, "        var $docF = file ? $('#journalComposer .journal-docrow').find('select, input').prop('disabled', true) : $();", "        var $docF = $();", 'forms'),
    ('box-doc-stays-locked', PJ, ".text(editTarget ? 'Save' : 'Post Note'); $docF.prop('disabled', false); _postFile = null;", ".text(editTarget ? 'Save' : 'Post Note'); _postFile = null;", 'forms'),
    ('box-doc-no-focus', PJ, "                $docF.prop('disabled', false);   // before settle(): a box that is off takes no focus\n", "", 'forms'),
    ('clear-answered-refused', PJ, "        if (!text && !t.hasFile && !answered) {", "        if (!text && !t.hasFile) {", 'forms'),
    ('clear-any-row-note', PJ, "        var answered = t.scope === 'row' && notesCache.some(function (x) { return !!x && String(x.PARENT_ID || '') === t.id; });", "        var answered = t.scope === 'row';", 'forms'),
    ('clear-any-answered', PJ, "        var answered = t.scope === 'row' && notesCache.some(", "        var answered = notesCache.some(", 'forms'),
    ('edit-notice-unsaid', PJ, "            if (resp.mail_notice) msg += ' ' + esc(String(resp.mail_notice));   // (2026-12-23, fsweep)", "   // ", 'forms'),
    ('edit-notice-unescaped', PJ, "            if (resp.mail_notice) msg += ' ' + esc(String(resp.mail_notice));   // (2026-12-23, fsweep)", "            if (resp.mail_notice) msg += ' ' + String(resp.mail_notice);   // ", 'forms'),
    ('edit-notice-as-done', PJ, "sayLate(msg, (unauth || offj || resp.mail_notice) ? 'warn' : 'success', rid);", "sayLate(msg, (unauth || offj) ? 'warn' : 'success', rid);", 'forms'),
    ('bar-clear-older', MJ, "+ (txt && !older ? ' You can clear", "+ (txt ? ' You can clear", 'forms'),
    ('bar-older-any-row', MJ, " || String(x.SCOPE || '') !== 'row' || String(x.ROW_KEY || '') !== String(n.ROW_KEY || '') || (x.NOTE_COL || '') !== (n.NOTE_COL || '')) return false;", " || String(x.SCOPE || '') !== 'row') return false;", 'forms'),
    ('bar-older-an-answer', MJ, "String(x.ID) === id || noteRootId(x) !== String(x.ID) || noteIsPrivate(x) || String(x.SCOPE", "String(x.ID) === id || noteIsPrivate(x) || String(x.SCOPE", 'forms'),
    ('bar-older-a-private', MJ, "noteRootId(x) !== String(x.ID) || noteIsPrivate(x) || String(x.SCOPE", "noteRootId(x) !== String(x.ID) || String(x.SCOPE", 'forms'),
    ('bar-older-same-second', MJ, "return a > b || (a === b && +x.ID > +n.ID);", "return a > b;", 'forms'),
    ('bar-older-same-second-any', MJ, "return a > b || (a === b && +x.ID > +n.ID);", "return a >= b;", 'forms'),
]
SUITE = {'doc': ['client_doc.py', '--tests', 'client_doc_tests.js'], 'keep': ['client_doc.py', '--tests', 'client_keep_tests.js'], 'forms': ['client_forms.py']}
PER = 6   # breaks judged in one browser: each is a page of its own in a frame, one after the other
def page(d, suite, out):   # the suite's page over the app in d
    s = SUITE[suite]
    r = subprocess.run([sys.executable, '-I', os.path.join(HERE, s[0]), '--app', d] + s[1:] + ['--page', out], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=300)
    if not os.path.isfile(out): return r.stdout[-300:] + r.stderr[-300:]
    t = open(out, encoding='utf-8').read()
    say = '<script>(function () { var t = setInterval(function () { var o = document.getElementById("out").textContent; if (/TOTAL pass=/.test(o)) { clearInterval(t); parent.postMessage(o, "*"); } }, 50); })();</script></body>'
    open(out, 'w', encoding='utf-8').write(t[:t.rindex('</body>')] + say + t[t.rindex('</body>') + 7:])
    return ''
def frames(d, files):   # -> each page's own words, '' for one that never ended
    h = ('<!DOCTYPE html><html><body><pre id="res">[]</pre><script>var F = ' + json.dumps(files) + ', R = [], i = -1, f = null, t = 0;\n'
         'function next() { if (f) f.remove(); clearTimeout(t); i++; document.getElementById("res").textContent = JSON.stringify(R); if (i >= F.length) return;\n'
         'f = document.createElement("iframe"); f.style.cssText = "width:1200px;height:900px;border:0"; f.src = F[i]; document.body.appendChild(f); t = setTimeout(function () { R[i] = ""; next(); }, 120000); }\n'
         'window.addEventListener("message", function (e) { if (f && e.source === f.contentWindow) { R[i] = String(e.data); next(); } }); next();</script></body></html>')
    p = os.path.join(d, 'host.html'); open(p, 'w', encoding='utf-8').write(h)
    r = subprocess.run([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--allow-file-access-from-files', '--user-data-dir=' + os.path.join(d, 'prof'),
                        '--virtual-time-budget=1800000', '--dump-dom', 'file:///' + p.replace('\\', '/')], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1500)
    m = re.search(r'<pre id="res">(.*?)</pre>', r.stdout, re.S)
    try: res = json.loads(html.unescape(m.group(1))) if m else []
    except ValueError: res = []
    return [(res[k] or '') if k < len(res) else '' for k in range(len(files))]
def judge(o):   # one page's words: (TOTAL's match, the checks that failed)
    return re.search(r'TOTAL pass=(\d+) fail=(\d+)', o), [l.split()[1] for l in o.splitlines() if l.startswith('FAIL')]
def copy_app(root, name):
    d = os.path.join(root, name)
    os.makedirs(os.path.join(d, 'js'))
    for f in COPY: shutil.copyfile(os.path.join(APP, f), os.path.join(d, f))
    return d
def run(ms):   # a batch, with the unbroken copy ('') before it: that one must be GREEN there too
    root = pnbserve.watch(tempfile.mkdtemp(prefix='pnbfsm_')); out = {}; files = []
    try:
        for k, m in enumerate(ms):
            name, rel, old, new, suite = m
            d = copy_app(root, str(k))
            p = os.path.join(d, rel)
            b = open(p, 'rb').read()
            crlf = b.count(b'\r\n') > b.count(b'\n') // 2
            o, n = (old.replace('\n', '\r\n'), new.replace('\n', '\r\n')) if crlf else (old, new)
            c = b.count(o.encode('utf-8')) if o else 1
            if c != 1: out[name] = ('ANCHOR %d' % c, ''); continue
            if o: open(p, 'wb').write(b.replace(o.encode('utf-8'), n.encode('utf-8')))
            f = os.path.join(root, '%d.html' % k); why = page(d, suite, f)
            if why: out[name] = ('NO PAGE', why); continue
            files.append((name, '%d.html' % k))
        for again in (0, 1):   # once more: two headless Edges at once now and then give no page
            left = [x for x in files if x[0] not in out]
            if not left: break
            for x, o in zip(left, frames(root, [x[1] for x in left])):
                t, fails = judge(o)
                if t: out[x[0]] = ('KILLED' if int(t.group(2)) > 0 else 'SURVIVED', ' '.join(fails[:6]) if int(t.group(2)) else t.group(1) + ' checks')
        return [(m[0],) + out.get(m[0], ('NO TOTAL', '')) for m in ms]
    finally:
        pnbserve.end(root)
def anchors():
    bad = 0
    for name, rel, old, new, suite in M:
        c = open(os.path.join(APP, rel), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n').count(old)
        if c != 1: bad += 1; print('%-28s ANCHOR %d' % (name, c), flush=True)
    print('anchors: %d of %d bad' % (bad, len(M)))
    return bad
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    if '--anchors' in args: sys.exit(1 if anchors() else 0)
    todo = [m for m in M if not args or m[0] in args]
    batches = []
    for s in sorted(set(m[4] for m in todo)):
        ms = [m for m in todo if m[4] == s]
        batches += [[('', PJ, '', '', s)] + ms[i:i + PER] for i in range(0, len(ms), PER)]
    k = 0; bad = []
    with cf.ThreadPoolExecutor(LANES) as ex:
        for ms, res in zip(batches, ex.map(run, batches)):
            if res[0][1] != 'SURVIVED':
                print('CONTROL %s is not GREEN: %s %s - not judged: %s' % (ms[0][4], res[0][1], res[0][2], ' '.join(m[0] for m in ms[1:])), flush=True); bad.append(ms[0][4]); continue
            print('control %s GREEN (%s)' % (ms[0][4], res[0][2]), flush=True)
            for name, v, why in res[1:]:
                k += v == 'KILLED'
                print('%-28s %-9s %s' % (name, v, why), flush=True)
    print('killed %d of %d' % (k, len(todo)))
    sys.exit(2 if bad else 0 if k == len(todo) else 1)
