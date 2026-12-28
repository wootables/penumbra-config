# fsweep, package card (2026-12-23): planted breaks of the card's and the Shared note's file handling in main.js / main.css. Each undoes
# one fix; the FS- scenarios of run.py must go red for each, at the check named with it.
#   py -3 mutants_fsweep_card.py [--app <app dir>] [--lanes N] [--anchors] [name ...]
# Runs run.py from a copy of this folder whose mutants.json holds these, eight at a time in one headless Edge (1 lane unless told: two lose
# their connection on a busy PC). What a browser that went away still owed is run again, up to three times without a result; so is a break
# whose page did not get as far as its check: that says nothing about the break.
import concurrent.futures as cf, json, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
LANES = 1
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
# name: (old, new, scenario, the check that must be red[, 'css' or 'day': js/penumbra_daybox.js]); two texts to change: both as tuples
M = {
    # ---- (2026-12-24, daybox) a file's dates typed as on paper, with real keys
    'db-box-the-browsers-own': ("<input type=\"text\" class=\"pnb-day-in' + (cls", "<input type=\"date\" class=\"pnb-day-in' + (cls", 'dbkeys', 'DB-keys', 'day'),
    'db-refused-adds': ("window.Penumbra.dayBox.enter(_pgBad.el);", "_pgBad.el.focus();", 'dbkeys', 'DB-keys-over'),
    'db-field-adds': ("window.Penumbra.dayBox.enter(_pjE);", "_pjE.focus();", 'dbkeys', 'DB-keys-field'),
    'db-short-year-taken': ("return guessed(s, d) ? '' : d; }", "return d; }", 'dbkeys', 'DB-keys-short-year', 'day'),
    'db-sent-as-typed': ("var dd = window.Penumbra.dayBox.get(row.querySelector('.journal-doc-date')), ex = window.Penumbra.dayBox.get(row.querySelector('.journal-doc-exp'));",
                         "var dd = (row.querySelector('.journal-doc-date') || {}).value || '', ex = (row.querySelector('.journal-doc-exp') || {}).value || '';", 'dbkeys', 'DB-keys-sent'),
    'db-draft-date-lost': ("            if (d) window.Penumbra.dayBox.set(d, doc.date);\n", "", 'fsdraft', 'FS-draft-doc'),
    'db-draft-expiry-lost': ("            if (x) { window.Penumbra.dayBox.set(x, doc.exp); x.setAttribute('data-auto', doc.auto); }\n", "", 'dbkeys', 'DB-keys-draft'),
    # ---- the note card: what is written while a note is on its way, and what a failed one brings back
    'land-drops-draft': ("                if (_pgHeld) $panel.find('.journal-rownote-private').prop('checked', true);\n",
     "                delete _pvDrafts[pvDraftKey(kind, rowKey)];\n                if (_pgHeld) $panel.find('.journal-rownote-private').prop('checked', true);\n", 'fsdraft', 'FS-keep-priv'),
    'close-drops-typed': ("                cardDraftKeep(pvDraftKey(c.kind, c.key), $(c.el).find('.journal-rownote-panel').first());\n",
                          "                if (!$(c.el).find('.journal-rownote-panel').data('postInFlight')) cardDraftKeep(pvDraftKey(c.kind, c.key), $(c.el).find('.journal-rownote-panel').first());\n", 'fsdraft', 'FS-keep-typed'),
    'sent-text-a-draft': ("                if (d.html === sent.html || (mf ? mf.getText() : inEl.textContent).trim() === sent.text) d.html = '';\n", "", 'fsdraft', 'FS-sent-no-draft'),
    'sent-file-a-draft': ("                if (d.file === sent.file) d.file = null;\n", "", 'fsdraft', 'FS-sent-no-draft'),
    'behind-private-public': ("            d.priv = !d.replyTo && ((!(sent && d.behind) && $p.find('.journal-rownote-private').prop('checked') === true) || !!(sent && sent.priv));\n",
     "            d.priv = !d.replyTo && !(sent && d.behind) && $p.find('.journal-rownote-private').prop('checked') === true;\n", 'fsdraft', 'FS-keep-reply-priv'),
    'fail-over-newer': ("d = _pvDrafts[dk] = draftJoin(back, _pvDrafts[dk]);", "d = _pvDrafts[dk] = draftJoin(back, null);", 'fsdraft', 'FS-fail-newer'),
    'fail-open-unseen': ("            var $p = $in || cardBoxOpen(dk, kind, key), d;\n", "            var $p = null, d;\n", 'fsdraft', 'FS-fail-open'),
    'fail-file-unsaid': ("            return (where.left ? ' The file \"'", "            return (false ? ' The file \"'", 'fsdraft', 'FS-fail-files'),
    'fail-priv-public': ("                    priv: (fresh || !_pgReply) && (_pgSentPriv || !!_pgWas || $input.closest('.journal-rownote-compose').find('.journal-rownote-private').prop('checked') === true), sent: _pgSent });",
     "                    priv: false, sent: _pgSent });", 'fsdraft', 'FS-fail-priv'),
    'draft-priv-public': ("                else if (_draft.priv) $el.find('.journal-rownote-private').prop('checked', true);", "                else if (false) $el.find('.journal-rownote-private').prop('checked', true);", 'fsdraft', 'FS-fail-priv'),
    'fail-doc-gone': ("_pgDoc = file ? cardDocGet($panel) : null,", "_pgDoc = null,", 'fsdraft', 'FS-fail-doc'),
    'draft-doc-gone': ("            if (d.file) d.doc = cardDocGet($p);\n", "", 'fsdraft', 'FS-draft-doc'),
    'open-card-old-list': ("            if (c && c.el && c.key === rowKey && c.kind === kind && !($p && $p[0] && c.el.contains($p[0]))) els.push(c.el);\n", "", 'fsdraft', 'FS-land-paint'),
    'inline-taken-drops': ("            if ($p.data('postInFlight') && !landed && focusTo) return false;\n", "            if ($p.data('postInFlight') && !landed) return false;\n", 'fsdraft', 'FS-inline-taken'),
    'inline-cancel-closes': ("            if ($p.data('postInFlight') && !landed && focusTo) return false;\n", "", 'fsdraft', 'FS-inline-waits'),
    'inline-priv-public': ("            else if (kept && kept.priv) $p.find('.journal-rownote-private').prop('checked', true);", "            else if (false) $p.find('.journal-rownote-private').prop('checked', true);", 'fsdraft', 'FS-inline-taken'),
    'edit-over-newer': ("} else if (asNew) where = cardPutBack(dk, kind, rowKey, { html: html, replyTo: null, file: null, priv: !!editPriv, holdPriv: !!editPriv });\n",
     "} else if (asNew) _pvDrafts[dk] = { html: html, replyTo: null, file: null, priv: !!editPriv, holdPriv: !!editPriv };\n", 'fsedit', 'FS-edit-newer'),
    'edit-open-unseen': ("                    else if ($open && !cardDraftOf($open)) {",
     "                    else if (false) {", 'fsedit', 'FS-edit-open'),
    'edit-before-dropped': ("            if (cardBoxFull(was)) {\n", "            if (false) {\n", 'fsedit', 'FS-edit-before'),
    'edit-before-public': ("            if (said && st.replyTo && (st.replyTo.priv === true || st.replyTo.wasPriv)) said += cardHoldPrivate($panel);\n",
     "", 'fsedit', 'FS-edit-before-priv'),
    'leave-text-unasked': ("            _journalSends++;   // (2026-12-23, fsweep) the save from", "            // (2026-12-23, fsweep) the save from", 'fssend', 'FS-sh-leave'),
    'leave-asked-for-good': ("if (!run.over) { run.over = true; _journalSends--; }", "run.over = true;", 'fssend', 'FS-sh-leave'),
    'changed-try-again': ("gone: !!(j && j.code === 'file') });", "gone: false });", 'fssend', 'FS-sh-changed'),
    'changed-with-others': ("var gone = failed.every(function (x) { return x.gone; });", "var gone = failed.some(function (x) { return x.gone; });", 'fssend', 'FS-sh-changed-mix'),
    # ---- before a note is sent, sent with it, and no answer
    'post-empty-sent': ("                if (_pgNo) { $status.attr('data-kind', 'error').text('\"' + file.name + '\" ' + _pgNo); return; }\n", "", 'fspost', 'FS-empty'),
    'post-dates-sent': ("                if (_pgBad) { $status.attr('data-kind', 'error').text(_pgBad.message); try { window.Penumbra.dayBox.enter(_pgBad.el); } catch (eBd) { } return; }\n", "", 'fspost', 'FS-dates'),
    'post-type-old-list': ("                    if ($.isArray(_pj5.types)) window.Penumbra.journalDocTypesSet(_pj5.types);\n", "", 'fspost', 'FS-type'),
    'post-type-no-focus': ("                    if (_pjE && _pjE.isConnected) { try { window.Penumbra.dayBox.enter(_pjE); } catch (eF5) { } }\n", "", 'fspost', 'FS-type'),
    'post-doc-not-locked': ("                $_pgDocF = $panel.find('.journal-attach-selected .journal-docrow').find('select, input').prop('disabled', true);\n", "", 'fslock', 'FS-lock'),
    'post-doc-stays-locked': ("                $_pgDocF.prop('disabled', false);\n                cardPaintOwed(", "                cardPaintOwed(", 'fslock', 'FS-lock'),
    'post-doc-any-file': ("                $_pgDocF = $panel.find('.journal-attach-selected .journal-docrow').find('select, input').prop('disabled', true);\n",
                          "                $_pgDocF = $panel.find('.journal-attach-selected .journal-docrow').find('select, input').prop('disabled', true); setTimeout(function () { $panel.find('.journal-attach-selected .journal-docrow').find('select, input').prop('disabled', true); }, 90);\n", 'fslock', 'FS-lock-next'),
    'post-type-off-no-focus': ("                    $_pgDocF.prop('disabled', false);   // a box that is off takes no focus\n", "", 'fspost', 'FS-type'),
    'edit-typed-thrown': ("                else if (!_seOff) endCardEdit($panel, false);\n",
     "                if (!_seOff) endCardEdit($panel, false);\n", 'fsedtyped', 'FS-edit-typed'),
    'edit-typed-unsaid': ("                if (_seMore) said.push('What you typed since is still in the box: Save again.');\n", "", 'fsedtyped', 'FS-edit-typed'),
    'edit-typed-blank-kept': (" && _seNow !== '' && _seNow !== text;", " && _seNow !== text;", 'fsedtyped', 'FS-edit-typed-blank'),
    'edit-typed-same-kept': ("_seOn && (_seBox !== _seIn || _seIn.innerHTML !== _seHtml) && _seNow !== '' && _seNow !== text;",
     "_seOn && _seNow !== '';", 'fsedtyped', 'FS-edit-typed-saves'),
    'edit-typed-box-closed': ("                if (!_seMore && !_seOff && $panel.hasClass('journal-rownote-inline')) inlineClose(",
     "                if (!_seOff && $panel.hasClass('journal-rownote-inline')) inlineClose(", 'fsedtyped', 'FS-edit-typed-inline'),
    'edit-two-one-lost': ("else if ($any || other) { where = cardPutBeside(", "else if ($any) { where = cardPutBeside(", 'fsedtwo', 'FS-edit-two'),
    'edit-two-joined': ("                if (l[i].editId && d && d.editId && String(l[i].editId) !== String(d.editId)) {", "                if (false) {", 'fsedtwo', 'FS-edit-two'),
    'edit-two-unsaid': (" where.behind = other; }", " }", 'fsedtwo', 'FS-edit-two'),
    'edit-two-open-unasked': ("other = $any ? $any.data('editId') : (_pvDrafts[dk] || {}).editId;",
     "other = (_pvDrafts[dk] || {}).editId;", 'fsedtwo', 'FS-edit-two-hand'),
    'edit-mails-held-unsaid': ("                if (resp.mail_notice) said.push(String(resp.mail_notice));   // (2026-12-23, fsweep)", "   // ", 'fslock', 'FS-edit-notice'),
    'edit-mails-held-as-done': ("(un || off || resp.mail_notice || _seMore || _seKept) ? 'warn' : 'success'",
     "(un || off || _seMore || _seKept) ? 'warn' : 'success'", 'fslock', 'FS-edit-notice'),
    'shared-mails-held-unsaid': ("                + (said.note ? (said.un || said.off ? ' ' : '') + said.note : '');", ";", 'fsnotice', 'FS-sh-notice'),
    'shared-mails-held-as-done': ("(said.un || said.off || said.note) ? 'warn' : 'success', mt);", "(said.un || said.off) ? 'warn' : 'success', mt);", 'fsnotice', 'FS-sh-notice'),
    'mention-warn-mailed': ("'. They will not be emailed about this note, and the report will not open for them until the owner adds them.'", "'. They would be e-mailed a link they cannot open.'", 'fslock', 'FS-mention-warn'),
    'post-name-gone': ("                fd.append('file_name', file.name);   // (2026-12-23, fsweep) as this computer has it: a double quote in a part's name arrives as %22\n", "", 'fspost', 'FS-name'),
    'no-answer-refused': ("                if (!window.Penumbra.journalNoAnswer(xhr, st)) { d.reject(xhr, ''); return; }\n", "                d.reject(xhr, ''); return;\n", 'fspost', 'FS-noans-saved'),
    'no-answer-not-found': ("                        if (n) d.resolve({ status: 'success', found: n });\n                        else d.reject(", "                        d.reject(", 'fspost', 'FS-noans-saved'),
    'no-answer-taken-saved': ("                    }).fail(none);\n", "                    }).fail(function () { d.resolve({ status: 'success', found: {} }); });\n", 'fspost', 'FS-noans-blind'),
    'edit-no-answer': ("n && String(n.ID) === String(noteId) && String(n.NOTE_TEXT == null", "false && String(n.NOTE_TEXT == null", 'fspost', 'FS-noans-edit'),
    'next-file-public': ("                var _pgHeld = (!_pgSame || _pgNext) && _pgSentPriv;\n", "                var _pgHeld = !_pgSame && _pgSentPriv;\n", 'fspost', 'FS-next-priv'),
    # ---- the x, Make private, the clear's question, what a card compares
    'x-not-greyed': ("            var bar = window.Penumbra.journalDeleteBar(_jAudNotes || [n], n);\n", "            var bar = '';\n", 'fsx', 'FS-x-grey'),
    'x-inline-not-greyed': ("                + rowNoteDelHtml(n, canDel)\n                + '</span><span class=\"journal-rownote-when\"", "                + rowNoteDelHtml(n, canDel).replace(' aria-disabled=\"true\"', '')\n                + '</span><span class=\"journal-rownote-when\"", 'fsx', 'FS-x-inline'),
    'x-asked-all-same': ("            if (delBar) { delSay('warn', delBar); return; }\n", "", 'fsx', 'FS-x-says'),
    'x-priv-thread-plain': (" || (!!self && threadIsPrivate(notes, noteRootId(self)));   // (2026-12-23, fsweep)", ";   // (2026-12-23, fsweep)", 'fsx', 'FS-x-priv'),
    'private-files-unsaid': ("                if (hid > 0) said += ' '", "                if (false) said += ' '", 'fsx', 'FS-hidden'),
    'private-gone-unread': ("                if (xhr && xhr.status === 404 && window.Penumbra.loadJournalRowNotes) {", "                if (false) {", 'fsx', 'FS-priv-gone'),
    'sig-no-file': ("                    n.ATTACH_SIZE || '', n.ATTACH_SHA256 || '', n.ATTACH_FILE_ID || ''].join('\\u0001'));", "                    ''].join('\\u0001'));", 'fswipe', 'FS-sig'),
    'wipe-files-unsaid': ("                        + journalWipeFilesText()\n                        + 'OK = delete permanently.", "                        + 'OK = delete permanently.", 'fswipe', 'FS-wipe-words'),
    # ---- the Shared note
    'sh-added-dropped': ("more = here && ((box._snFiles || []).length > 0 || sharedChanged(box)),", "more = false,", 'fssend', 'FS-sh-added'),
    'sh-unpick-sent': ("            if (run) { run.files = run.files.filter(function (x) { return x !== f; }); sharedStatus(", "            if (run) { sharedStatus(", 'fssend', 'FS-sh-unpick'),
    'sh-unpick-going': ("            if (run && run.now === f) {", "            if (false) {", 'fssend', 'FS-sh-now'),
    'sh-no-id': ("            if (base === null || run.id) { send(); return; }\n", "            if (true) { send(); return; }\n", 'fssend', 'FS-sh-id'),
    'sh-gone-an-edit': ("                if (!id) run.base = null;\n", "", 'fssend', 'FS-sh-gone'),
    'read-while-saving-unseen': ("            } else if (c && c.el && c.key === key && c.kind === kind) $(c.el).find('.journal-rownote-panel').first().data('notesOwed', true);\n", "            }\n", 'fspost', 'FS-noans-list'),
    # ...with the row read between the text and its files, as it was: the card kept the old text
    'sh-old-text-shown': (("            } else if (c && c.el && c.key === key && c.kind === kind) $(c.el).find('.journal-rownote-panel').first().data('notesOwed', true);\n", "                    if (run.files.length) { sharedSaveFiles(box, run, key, id, said); return; }\n"),
                          ("            }\n", "                    refreshCardNotes(key, 'row');\n                    if (run.files.length) { sharedSaveFiles(box, run, key, id, said); return; }\n"), 'fssend', 'FS-sh-paint'),
    'sh-first-file-no-row': ("            var snap = rootId ? null : rowSnapshotOf(key);", "            var snap = null;", 'fssend', 'FS-sh-snap'),
    'sh-name-gone': ("            fd.append('file_name', f.name);   // (2026-12-23, fsweep) as this computer has it\n", "", 'fssend', 'FS-sh-snap'),
    'sh-empty-staged': ("no = window.Penumbra.journalAttachRefusal(f);   // (2026-12-23, fsweep) in the words the server has for it", "no = '';", 'fssend', 'FS-sh-empty'),
    'sh-lost-unseen': ("                if ((!open || b._snFrom === run.ed) && (!b._snSaving || b._snSaving === run)) open = b;\n", "", 'fslost', 'FS-sh-lost-open'),
    'sh-lost-twice': ("            else if (d && d.from === run.ed) {\n                if (d.html === null)", "            else if (false) {\n                if (d.html === null)", 'fslost', 'FS-sh-lost-more'),
    'sh-lost-conflict-gone': ("var j = journalFailJson(xhr), inBox = run.ed.parentNode === box && noteBoxHere(box);\n",
     "var j = journalFailJson(xhr), inBox = true;\n", 'fslost', 'FS-sh-lost-conflict'),
    'sh-draft-old-base': ("            else if (d && d.from === run.ed) { d.base = base; d.id = id; d.rid = rid; }\n",
     "", 'fslost', 'FS-sh-draft-base'),
    'sh-draft-file-old-text': ("                var d = { html: typed ? ta.innerHTML : null, base:", "                var d = { html: ta.innerHTML, base:", 'fslost', 'FS-sh-draft-file'),
    'sh-no-answer-text': ("                    return (n && notePlain(n.NOTE_TEXT) === notePlain(text) && String(n.CREATED_BY || '').toLowerCase() === meUid()) ? n : null;\n", "                    return null;\n", 'fslost', 'FS-sh-noans'),
    'sh-no-answer-stops': ("                if (noAnswer) {   // (2026-12-23, fsweep) it may be in", "                    if (false) {   // (2026-12-23, fsweep) it may be in", 'fslost', 'FS-sh-noans-not'),
    'sh-del-replies-unsaid': ("            if (!window.confirm(reps.length\n", "            if (!window.confirm(false\n", 'fsdel', 'FS-sh-del-replies'),
    'sh-del-also-kept': ("                    sharedAlsoGone(box, key, resp.also_deleted);\n", "", 'fsdel', 'FS-sh-del-also'),
    'sh-long-name-out': (".pnb-sharednote-file { display: inline-flex; align-items: center; min-width: 0; max-width: 100%; }", ".pnb-sharednote-file { display: inline-flex; align-items: center; }", 'fsdel', 'FS-sh-long', 'css'),
    'sh-x-not-greyed': ("                var bar = canDel ? window.Penumbra.journalDeleteBar(_sfAll, x) : '';", "                var bar = '';", 'fsdelx', 'FS-sh-x-grey'),
    # ---- (2026-12-27, ftidy) what was said of a file goes with it: a row's note box, a Shared note's
    'ft-stays-by-another': ("        $(document).on('change', '.journal-rownote-panel .journal-attach-input', noteFileSaidGone);\n", "", 'ftsaid', 'FT-said-goes'),
    'ft-stays-without-it': ("        $(document).on('click', '.journal-rownote-panel .journal-attach-clear', noteFileSaidGone);\n", "", 'ftsaid', 'FT-said-goes'),
    'ft-after-the-x-is-gone': (("        $(document).on('click', '.journal-rownote-panel .journal-attach-clear', noteFileSaidGone);\n", "            $wrap.find('.journal-attach-selected').empty();\n"),
                               ("", "            $wrap.find('.journal-attach-selected').empty(); noteFileSaidGone.call(this);\n"), 'ftsaid', 'FT-said-goes'),
    'ft-since-goes': ("            if (was && $st.text() === was) $st", "            if (was) $st", 'ftsaid', 'FT-said-since-stays'),
    'ft-line-kept-red': ("$st.removeAttr('data-kind').text('');\n            $p.removeData('fileSaid');", "$st.text('');\n            $p.removeData('fileSaid');", 'ftsaid', 'FT-said-goes'),
    'ft-ours-stays': ("                if (_pgNo || _pgBad) $panel.data('fileSaid', _pgNo ? '\"' + file.name + '\" ' + _pgNo : _pgBad.message);", "                if (_pgNo) $panel.data('fileSaid', '\"' + file.name + '\" ' + _pgNo);", 'ftsaid', 'FT-said-goes'),
    'ft-no-file-stays': ("                if (_pgNo || _pgBad) $panel.data('fileSaid', _pgNo ? '\"' + file.name + '\" ' + _pgNo : _pgBad.message);", "                if (!_pgNo && _pgBad) $panel.data('fileSaid', _pgBad.message);", 'ftsaid', 'FT-said-goes'),
    'ft-cancelled-stays': ("                    $panel.data('fileSaid', $status.text());\n                    return;\n", "                    return;\n", 'ftsaid', 'FT-said-cancelled-goes'),
    'ft-refused-stays': ("                if (file && window.Penumbra.journalFileRefused && window.Penumbra.journalFileRefused(xhr)) $panel.data('fileSaid', $status.text());   // (2026-12-27, ftidy)\n", "", 'ftsaid', 'FT-said-goes'),
    'ft-of-the-note-goes': ("return c === 'file' || c === 'upload' || c === 'doc_type' || (!c && (s === 400 || s === 413));", "return true;", 'ftsaid', 'FT-said-of-the-note-stays'),
    'ft-changed-since-stays': ("return c === 'file' || c === 'upload' ||", "return c === 'upload' ||", 'ftsaid', 'FT-said-changed-since'),
    'ft-sh-stays': ("            else sharedSaidGone(box, f);\n", "", 'ftsaidsh', 'FT-sh-goes-with-the-last'),
    'ft-sh-of-another-goes': ("(f ? sd.files.indexOf(f) < 0 : sd.files.length > 0)", "(!f && sd.files.length > 0)", 'ftsaidsh', 'FT-sh-of-another-stays'),
    'ft-sh-with-the-first': ("            if (!sd.files.length) sharedStatus(box, sd.rest[0], sd.rest[1]);", "            sharedStatus(box, sd.rest[0], sd.rest[1]);", 'ftsaidsh', 'FT-sh-goes-with-the-last'),
    'ft-sh-saved-unsaid': ("failed.map(function (x) { return x.f; }), [null, saved]);", "failed.map(function (x) { return x.f; }));", 'ftsaidsh', 'FT-sh-goes-with-the-last'),
    'ft-sh-text-wiped': ("            else sharedSaidGone(box);\n", "            else sharedStatus(box, null, '');\n", 'ftsaidask', 'FT-sh-of-the-text-stays'),
    'ft-sh-ask-unsaid-by-a-refusal': ("if (ask) { text = (text ? text + ' ' : '') + ask; kind = kind || 'warn'; }", "if (ask && !text) { text = ask; kind = kind || 'warn'; }", 'ftsaidask', 'FT-sh-ask-stays'),
    'ft-sh-ask-unsaid-by-the-rest': ("ask = (box._snAsk || {}).say;\n            if (!st) return;", "ask = kind === 'error' && !(box._snFiles || []).length ? '' : (box._snAsk || {}).say;\n            if (!st) return;", 'ftsaidask', 'FT-sh-ask-behind-the-rest'),
    'ft-sh-ask-not-as-a-warning': ("+ ask; kind = kind || 'warn'; }", "+ ask; }", 'ftsaidask', 'FT-sh-ask-stays'),
    'ft-sh-ask-not-kept': ("if (box._snAsk) { box._snAsk.say = ask; ask = ''; }", "", 'ftsaidask', 'FT-sh-ask-stays'),
    'ft-sh-ask-twice': ("{ box._snAsk.say = ask; ask = ''; }", "{ box._snAsk.say = ask; }", 'ftsaidask', 'FT-sh-ask-stays'),
    'ft-sh-ask-lost-by-a-close': ("                var ask = box._snAsk || { base:", "                var ask = (!box.isConnected && box._snAsk) || { base:", 'ftsaidask', 'FT-sh-ask-again-after-a-close'),
    'ft-sh-mentions-go': ("['warn', add + (men ? ' ' + men : '')]);", "['warn', add]);", 'ftsaidask', 'FT-sh-mentions-stay'),
    'ft-sh-last-word-stays': ("                $(box).children('.journal-rownote-status').remove();   // (2026-12-27, ftidy)", "                // (2026-12-27, ftidy)", 'ftsaidask', 'FT-sh-the-last-word-goes'),
    'ft-sh-refused-stays': ("            else sharedSaidGone(box);\n", "", 'ftsaidask', 'FT-sh-ask-stays'),
    'ft-sh-by-its-name': ("sd.files = sd.files.filter(function (x) { return x !== f; });", "sd.files = (box._snFiles || []).filter(function (x) { return sd.files.some(function (y) { return y.name === x.name; }); });", 'ftsaidask', 'FT-sh-picked-again'),
    'ft-sh-whatever-it-says': ("!sd || st.textContent !== sd.text || ", "!sd || ", 'ftsaidask', 'FT-sh-of-the-text-stays'),
    'ft-sh-more-unsaid': ("(mt ? ' ' + mt : ''), [], ['warn', add + (men ? ' ' + men : '')]);", "(mt ? ' ' + mt : ''), []);", 'ftsaidask', 'FT-sh-more-to-save-stays'),
    # ---- what failed, and a card opened again meanwhile
    'edit-into-draft': ("else if ($any || other) { where = cardPutBeside(", "else if (other) { where = cardPutBeside(", 'fsagain', 'FS-again-edit-posted'),
    'post-into-draft': ("            if (!$p && cardBoxOpen(dk, kind, key, true)) return cardPutBeside(dk, back);\n", "", 'fsagain', 'FS-again-post-posted'),
    'beside-not-taken': ("            var l = _pvBeside[dk] || [], d = _pvDrafts[dk] || null, said = '';\n", "            var l = [], d = _pvDrafts[dk] || null, said = '';\n", 'fsagain', 'FS-again-post-editing'),
    'how-back-unsaid': ("function cardHowBack(where) { return where.busy ?", "function cardHowBack(where) { return false ?", 'fsagain', 'FS-again-edit'),
    'edit-gone-over-draft': ("key, { html: html, replyTo: null, file: null, priv: !!priv, holdPriv: !!priv }, $panel);\n",
     "key, null, $panel); inEl.innerHTML = html;\n", 'fsagain', 'FS-again-edit-gone'),
    'edit-gone-public': ("            var id = d.editId, html = d.editHtml || '', priv = d.editPriv || false, from = d.editFrom, note = null;\n",
     "            var id = d.editId, html = d.editHtml || '', priv = false, from = d.editFrom, note = null;\n", 'fsagain', 'FS-again-edit-gone'),
    'two-same-twice': ("                if (of && now && now.html === of.html) {", "                if (false) {", 'fsagaintwo', 'FS-two-boxes'),
    'two-old-twice': ("was = $.extend({}, was, { html: draftWithout(was.html, of.html) });", "was = $.extend({}, was);", 'fsagaintwo', 'FS-two-boxes-first'),
    'two-posted-a-draft': (" else if (!was && of && now && now.html === of.html && now.file === of.file) return;\n", "\n", 'fsagaintwo', 'FS-two-boxes-posted'),
    'two-failed-lost': ("            if (!_pvDrafts[dk]) $p.removeData('draftOf');", "", 'fsagaintwo', 'FS-two-boxes-failed'),
    'priv-any-thread': ("(reply.priv !== true || !r || String(r.id) !== String(reply.id)); })) reply = null;", "reply.priv !== true; })) reply = null;", 'fsagainpriv', 'FS-priv-reply'),
    'priv-no-thread': ("var r = d.replyTo || d.behind; return isPriv(d)", "var r = null; return isPriv(d)", 'fsagainpriv', 'FS-priv-reply-same'),
    'unreply-unsaid': ("                + (where.unreply ? ' The text", "                + (false ? ' The text", 'fsagainpriv', 'FS-priv-reply'),
    'behind-forgotten': (" else if (d.html === of.html) d.behind = of.behind || null;", "", 'fsagainpriv', 'FS-priv-reply-behind'),
    'behind-for-good': (" else if (d.html === of.html) d.behind = of.behind || null;", " else d.behind = of.behind || null;", 'fsagainpriv', 'FS-priv-reply-added'),
    'caret-written-anew': ("            if (d.above) boxTextAbove(inEl, d.above);\n", "            inEl.innerHTML = d.html;\n", 'fscaret', 'FS-caret'),
    'caret-top-above': ("            if (full ? !top : !here) return;\n", "            if (full || !here) return;\n", 'fscaret', 'FS-caret-top'),
    'caret-empty-before': ("            if (full ? !top : !here) return;\n", "            if (!full || !top) return;\n", 'fscaret', 'FS-caret-empty'),
    'sh-own-no-wait': ("            if (box._snSaving || (prev && (prev.text !== null || prev.base === null))) {", "            if (box._snSaving) {", 'fsagainsh', 'FS-sh-own-wait'),
    'sh-own-old-base': ("            else sharedBoxesOf(run.dk).forEach(function (b) { if (b._snFrom === run.ed) { b._snBase = base; b._snId = id; b._snRid = rid; } });\n",
     "", 'fsagainsh', 'FS-sh-own-text'),
    'sh-back-twice': ("            if (open && open._snFrom === run.ed) back.html = null;\n            else if (d &&", "            if (d &&", 'fsagainsh', 'FS-sh-twice'),
    'sh-from-forgotten': ("files: left, from: box._snFrom || ed };", "files: left, from: ed };", 'fsagainsh', 'FS-sh-twice-closed'),
    'sh-caret-anew': ("                    boxTextAbove(ta, back.html);\n", "                    ta.innerHTML = back.html + (ta.innerHTML ? '<br>' + ta.innerHTML : '');\n", 'fsagainsh', 'FS-sh-caret'),
    'sh-none-saved': (" : (run.textIn ? 'The note is' : ''), said); return; }", " : 'The note is', said); return; }", 'fsagainsh', 'FS-sh-none'),
    # ---- the words after no answer
    'sh-words-as-it-was': ("(n && notePlain(n.NOTE_TEXT) === notePlain(run.base)) ? 'the row", "true ? 'the row", 'fswords', 'FS-sh-words-theirs'),
    'sh-words-not-gone': ("                    if (!isIn(now)) return 'the row\\'s note was deleted meanwhile';\n", "", 'fswords', 'FS-sh-words-gone'),
    'sh-words-no-other': ("return n ? 'the row has another note now' : 'the note is not on the row';", "return 'the note is not on the row';", 'fswords', 'FS-sh-words-other'),
    'sh-words-not-cleared': ("                    if (!text && !isIn(now)) return {};\n", "", 'fswords', 'FS-sh-words-cleared'),
    'words-edit-as-it-did': ("notePlain(n.NOTE_TEXT) === _seHad ?", "true ?", 'fswordsed', 'FS-words-edit-theirs'),
    'words-edit-not-gone': ("if (!n) { _seGone = true; return ''; }", "if (!n) return 'the note reads as it did';", 'fswordsed', 'FS-words-edit-gone'),
}
want = [a for a in args if not a.startswith('--')] or list(M)
FILES = {'js': 'js/main.js', 'css': 'css/main.css', 'day': 'js/penumbra_daybox.js'}
def edits(n):
    old, new = M[n][0], M[n][1]
    return list(zip(old, new)) if isinstance(old, tuple) else [(old, new)]

def lane(names, tries=3):
    """{name: (killed, the red checks)} for these, in one browser"""
    out, idle, todo = {}, 0, names
    while todo and idle < tries:
        idle += 1; names = todo[:8]
        d = tempfile.mkdtemp(prefix='pnbsnm_')
        try:
            for f in ('run.py', 'driver.js', 'harness.html', 'server.php'): shutil.copyfile(os.path.join(HERE, f), os.path.join(d, f))
            json.dump({n: {'edits': [list(e) + ([M[n][4]] if len(M[n]) > 4 else []) for e in edits(n)], 'must': None, 'scn': [M[n][2]]} for n in names},
                      open(os.path.join(d, 'mutants.json'), 'w', encoding='utf-8'))
            r = subprocess.run([sys.executable, '-u', os.path.join(d, 'run.py'), '--app', APP, '--mutants'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=3600)
            lines = r.stdout.splitlines()
            for at, l in enumerate(lines):
                m = re.match(r'\s+EXPLORE mutant (\S+)\s+red: (.*)$', l)
                if m and m.group(1) in names:
                    red = m.group(2).split()
                    said = {}   # the red checks' own lines, below it
                    for l2 in lines[at + 1:]:
                        if not l2.startswith('        '): break
                        said[l2.split()[0]] = l2.split(None, 1)[1] if ' ' in l2.strip() else ''
                    if 'E-' + M[m.group(1)][2] in red and (M[m.group(1)][3] not in red or 'NOT RECORDED' in said.get(M[m.group(1)][3], '')): continue
                    idle = 0; out[m.group(1)] = (M[m.group(1)][3] in red, ' '.join(red)); print('  %s %-24s %s' % ('KILLED  ' if out[m.group(1)][0] else 'SURVIVED', m.group(1), out[m.group(1)][1]), flush=True)
            todo = [n for n in todo if n not in out]
            if todo and idle >= tries: print((r.stdout + r.stderr)[-600:])
        finally:
            shutil.rmtree(d, ignore_errors=True)
    for n in todo: out[n] = (False, 'NOT RUN'); print('  NOT RUN  ' + n, flush=True)
    return out
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    text = {k: open(os.path.join(APP, f), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n') for k, f in FILES.items()}
    bad = [(n, text[M[n][4] if len(M[n]) > 4 else 'js'].count(e[0])) for n in want for e in edits(n)]
    bad = [b for b in bad if b[1] != 1]
    for n, c in bad: print('  ANCHOR %d %s' % (c, n))
    print('anchors: %d of %d bad' % (len(bad), len(want)), flush=True)
    if bad or '--anchors' in args: sys.exit(1 if bad else 0)
    want.sort(key=lambda n: M[n][2])
    with cf.ThreadPoolExecutor(LANES) as ex:
        res = {}
        for r in ex.map(lane, [want[i::LANES] for i in range(LANES)]): res.update(r)
    k = sum(1 for v in res.values() if v[0])
    print('caught %d of %d' % (k, len(want)))
    print('RESULT: ' + ('GREEN' if k == len(want) else 'RED'))
    sys.exit(0 if k == len(want) else 1)
