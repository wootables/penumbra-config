// (2026-12-26, addfiles) A reader who does anything, in any order, with the form that adds files: hundreds of random steps (files picked, dropped and pasted, rows
// looked for and picked, notes, types, dates, "Use the same", Private, left out, Cancel, Undo, Add, Stop, the panel closed and opened, the report run again,
// other people's changes, answers that refuse, come late or never come), with books kept of every file. What must always hold: no file is lost, none is
// there twice (but for one the reader was told of, and sent again), each went with the row, words and dates that stood beside it, nothing left out is ever sent, one goes at a time, the keyboard's place
// is never lost, no script error. The steps follow from a number (a seed): a red one names its seed and its last steps, and comes back the same. MET counts the
// moments that matter (an answer lost, a file left out in mid-run, a row gone since it was picked ...): each of them must have come up, or the walk proves nothing.
//   py -3 client_add.py --tests client_addwalk_tests.js [--app <app dir>]
var BOOK = null, _aj1 = $.ajax, MET = { told: 0, found: 0, noread: 0, row: 0, rowGone: 0, reply: 0, priv: 0, many: 0, outRun: 0, stop: 0, bar: 0, undo: 0, shutRun: 0, no: 0, '500': 0, cap: 0, '401': 0, '403': 0, net: 0, saved: 0, unsure: 0, late: 0, type: 0, paste: 0, half: 0, privRun: 0, thereOut: 0 };
$.ajax = function (o) { var q = parseReq(o); if (BOOK && q.action === 'add') BOOK.sent(q); return _aj1.call($, o); };
function rng(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
var KINDS = ['no', 'late', 'unsure', 'cap', '401', 'late', '403', 'saved', 'net', 'unsure', '500', 'type'], LESS = ROWS.slice(0, 2), OUT401 = { status: 401, json: { status: 'error', message: 'Expired' }, hdr: { 'X-Penumbra-Auth': 'expired' } };
function inForm() { return $('.jf-add .jf-a-file .jf-name').map(function () { return $(this).text(); }).get(); }
function there() { return S.notes.map(function (n) { return n.ATTACH_NAME; }).filter(Boolean); }
function going() { return /Adding/.test($('.jf-a-go').text() || ''); }

async function walk(seed, steps) {
    var r = rng(seed), any = function (a) { return a[Math.floor(r() * a.length)]; }, some = function ($x) { return $x.length ? $x.eq(Math.floor(r() * $x.length)) : $x; }, said = [], red = 0, c = 0;
    var who = any(['admin', 'editor', 'reader', 'reader']), shared = seed % 3 === 0, bad = null, badList = false;
    var P = {}, O = {}, L = {}, maybe = {}, told = {}, gone = {}, words = {}, FS = {};   // the files picked; left out; taken away, there or not; there all the same, though no answer said so; the reader was told that; deleted by others; the reader's own notes
    var sh = Penumbra.journalRows.shared, rt = Penumbra.journalRows.root;
    var wrong = function (what, d) { red++; ok('AW-' + what, false, 'seed ' + seed + ' (' + who + (shared ? ', shared' : '') + ') step ' + said.length + ': ' + d + ' | ' + said.slice(-9).join(' > ')); };
    var errsAt = function () { return OUT.filter(function (x) { return /JS ERROR|UNHANDLED/.test(x); }); };
    BOOK = null; OUT.length = 0;
    await start(who, 3, 1, true);
    var rl = rng(seed + 5000); S.lat = function () { return 3 + Math.floor(rl() * 60); }; S.addLat = function () { return [10, 80, 300, 900][Math.floor(rl() * 4)]; };
    if (shared) {
        S.shared = true; S.notes[0].SCOPE = 'row'; S.notes[0].ROW_KEY = 'IRB-7'; Penumbra.journalRows.shared = function () { return true; };   // this row has its note already
        Penumbra.journalRows.root = function (k) { var d = $.Deferred(); setTimeout(function () { var x = S.notes.filter(function (n) { return n.SCOPE === 'row' && n.ROW_KEY === k && !n.PARENT_ID; })[0]; d.resolve(x ? x.ID : null); }, 10); return d.promise(); };
    }
    S.fail = function (q) {
        if (q.action === 'list' && badList) { if (badList === 'noread' && going()) MET.noread++; badList = false; return { status: 500, json: { status: 'error', message: 'Not now.' } }; }
        if (q.action !== 'add' || !bad) return null;
        var b = bad; bad = null; MET[b.k]++;
        return typeof b.v === 'function' ? b.v(q) : b.v;
    };
    BOOK = { sent: function (q) {
        var f = q.file_name, k = inForm().indexOf(f), $f = A(k), pill = $f.find('.jf-a-pill-name b').text();
        if (O[f]) wrong('left-out-is-not-sent', f);
        if (there().indexOf(f) >= 0 && !told[f] && !gone[f]) wrong('sent-once', f);
        if (T.now > 0) wrong('one-at-a-time', f + ' beside ' + T.now);
        if (pill) { MET.row++; if (!Penumbra.journalRows.info(pill)) MET.rowGone++; } if (q.parent_id) MET.reply++; if (q['private'] === '1') MET.priv++; if (/ of /.test(go())) MET.many++;
        if (k < 0) return;   // (the panel is being opened: the form stands nowhere for a moment)
        if (String(q.note_text) !== noteOf(k).trim()) wrong('its-words', f + ': "' + q.note_text + '" beside "' + noteOf(k) + '"');
        if ((q.row_key || '') !== pill) wrong('its-row', f + ': ' + q.row_key + ' beside ' + pill);
        if ((q.scope || '') !== (pill ? 'row' : '') || (!!q.row_snapshot) !== (!!pill && !q.parent_id)) wrong('its-row-whole', f + ': ' + JSON.stringify([q.scope, q.parent_id, q.row_snapshot]));
        if (A(k).find('.journal-docrow').length && ((q.doc_date || '') !== dayOf(k) || (q.expires_on || '') !== dayOf(k, 'exp'))) wrong('its-dates', f + ': ' + q.doc_date + ' ' + q.expires_on + ' beside ' + dayOf(k) + ' ' + dayOf(k, 'exp'));
        var priv = $('.jf-a-private').prop('checked') === true; if ((q['private'] === '1') !== priv && !q.parent_id) wrong('private', f + ': ' + q['private'] + ' beside ' + priv);
    } };
    var file = function () { var n = any(['W', 'W', 'IRB-7 w', shared ? 'IRB-7 w' : 'W', 'PRJ-503 w', 'iacuc 21-124 w', 'Nobody-9 w']) + (++c) + any(['.pdf', '.docx']); FS[n] = F(n, any([900, 1000, 3 * 1048576])); P[n] = 1; return FS[n]; };
    var halves = function () { return $('.jf-add .jf-a-file').slice(1).find('.journal-doc-date, .journal-doc-exp').get().filter(function (x) { return Penumbra.dayBox.half(x) !== ''; }); };
    var tabs = function () { return $('#journalFilesBody').is(':visible') && $('#jfAddBtn').is(':visible'); };
    var drop = function (fs) { var b = $('#journalFilesBody')[0].getBoundingClientRect(), x = b.left + b.width * (0.2 + 0.6 * r()), y = b.top + b.height * (0.1 + 0.8 * r()); document.elementFromPoint(x, y).dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, clientX: x, clientY: y, dataTransfer: dt(fs) })); };   // where a pointer can be
    var hit = function ($x) { if (!$x.length) return false; $x[0].focus(); HTMLElement.prototype.click.call($x[0]); return true; };
    var act = {
        pick: function () { if (!tabs()) return 'no button'; var fs = []; for (var i = any([1, 1, 2, 3]); i > 0; i--) fs.push(file()); pick(fs); return 'picked ' + fs.map(function (f) { return f.name; }).join('+'); },
        drop: function () { if (!tabs()) return 'nowhere to drop'; var fs = [file()]; if (r() < 0.6) fs.push(file()); drop(fs); return 'dropped ' + fs.map(function (f) { return f.name; }).join('+'); },
        paste: function () { if (!tabs()) return 'nowhere to paste'; var a = document.activeElement, el = $(a).closest('#journalLightbox').length ? a : document.body, fs = [file()], had = inForm().length; if (r() < 0.5) fs.push(file()); el.dispatchEvent(pasteEvent(dt(fs))); if (inForm().length !== Math.min(50, had + fs.length)) wrong('pasted-ones-are-there', inForm().join()); MET.paste++; return 'pasted ' + fs.map(function (f) { return f.name; }).join('+'); },
        odd: function () { if (!tabs()) return 'no button'; var had = inForm().join(); pick([F('Tool.exe', 900, { type: 'application/x-msdownload' }), F('Empty.pdf', 0)]); if (inForm().join() !== had) wrong('odd-ones-stay-out', inForm().join()); return 'picked what cannot be added'; },
        again: function () { var l = inForm().filter(function (x, i) { return !/Added/.test(A(i).find('.jf-a-state').text()); }), n = any(l.length ? l : ['']); if (!n || !tabs()) return 'nothing to pick again'; pick([FS[n]]); if (inForm().filter(function (x) { return x === n; }).length !== 1 || !/ in the form already\./.test($('.jf-a-no').text())) wrong('the-same-once', n); return 'picked again ' + n; },
        look: function () { var $x = some($('.jf-a-row:visible:enabled')); if (!$x.length) return 'no row box'; $x[0].focus(); $x[0].value = any(['lee', 'prj', 'iacuc-21-1', 'irb-7', 'zzz', 'smith', 'PRJ-505', '']); $x[0].dispatchEvent(new Event('input', { bubbles: true })); return 'row? ' + $x[0].value; },
        arrow: function () { var a = document.activeElement; if (!$(a).is('.jf-a-row')) return 'no arrow'; var k = any(['ArrowDown', 'ArrowDown', 'ArrowUp']); key(k, a); return k; },
        enter: function () { var a = document.activeElement; if (!$(a).is('.jf-a-row')) return 'no Enter'; key('Enter', a); return 'Enter'; },
        tab: function () { var a = document.activeElement; if (!$(a).is('.jf-a-row')) return 'no Tab'; if (!key('Tab', a)) { var n = $(a).closest('.jf-a-file').find('.jf-a-note')[0]; if (n) n.focus(); } return 'Tab'; },
        hit: function () { var $x = some($('.jf-a-hit:visible')); if (!$x.length) return 'no list'; var t = $x.find('.jf-a-hit-k').text(); $x[0].dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); HTMLElement.prototype.click.call($x[0]); return 'chose ' + t; },
        esc: function () { Penumbra.journalFilesEscape(); return 'Escape'; },
        unrow: function () { var $x = some($('.jf-a-unrow:visible:enabled')); return hit($x) ? 'row taken off' : 'no row to take off'; },
        note: function (f) { var $x = f ? A(inForm().indexOf(f)).find('.jf-a-note[contenteditable="true"]:visible') : some($('.jf-a-note[contenteditable="true"]:visible')); if (!$x.length) return 'no note'; var n = $x.closest('.jf-a-file').find('.jf-name').text(), t = any(['', 'About ', 'For @alee ', 'To @zout ']) + 'note ' + (++c); $x[0].focus(); $x[0].textContent = t; $x[0].dispatchEvent(new Event('input', { bubbles: true })); words[n] = t; return 'wrote "' + t + '" for ' + n; },
        type: function () { var $x = some($('.jf-add .journal-doc-type:visible:enabled')); if (!$x.length) return 'no type'; $x[0].focus(); $x[0].selectedIndex = Math.floor(r() * $x[0].options.length); $x[0].dispatchEvent(new Event('change', { bubbles: true })); return 'type ' + $x[0].selectedIndex; },
        date: function () { var $x = some($('.jf-add').find('.journal-doc-date, .journal-doc-exp').filter(':visible:enabled')); if (!$x.length) return 'no date'; var v = any(['12/1/2026', '2026-12-05', '1/2/2027', '', '2/30/2027', '2/3']); $x[0].focus(); $x[0].value = v; ['input', 'change'].forEach(function (e) { $x[0].dispatchEvent(new Event(e, { bubbles: true })); }); $x[0].blur(); $x[0].focus(); return 'date ' + v; },
        same: function () {   // a day typed in part is the reader's: it stays as it is
            var $b = $('.jf-a-all:visible'), hs = halves().map(function (x) { return [x, x.value]; });
            if (!hit($b)) return 'no others'; if (hs.length) MET.half++; hs.forEach(function (h) { if (h[0].value !== h[1]) wrong('half-days-stay', '"' + h[1] + '" is "' + h[0].value + '"'); }); return 'the same for all';
        },
        priv: function () { var $x = $('.jf-a-private:visible'); if (going() && $x.length) MET.privRun++; return hit($x) ? 'Private ' + $x.prop('checked') : 'no Private'; },
        out: function () { var $x = some($('.jf-a-x:visible')); var n = $x.closest('.jf-a-file').find('.jf-name').text(); if (going() && $x.length) MET.outRun++; return hit($x) ? 'left out ' + n : 'none to leave out'; },
        cancel: function () { var $x = $('.jf-a-cancel'); if (!$x.is(':visible') || $x.css('visibility') === 'hidden') return 'no Cancel'; var t = $x.text(); if (going()) MET.stop++; hit($x); return t; },
        undo: function () { if (!hit($('.jf-a-undo:visible'))) return 'no Undo'; MET.undo++; return 'Undo'; },
        add: function () { var $x = $('.jf-a-go:visible'), t = $x.text(); return hit($x) ? t : 'no Add'; },
        send: function () { var $x = some($('.jf-a-note[contenteditable="true"]:visible')); if (!$x.length) return 'no note'; $x[0].focus(); key('Enter', $x[0], { ctrlKey: true }); return 'Ctrl+Enter'; },
        bar: function () { if (!hit($('.jf-add .pnb-upbar-cancel:visible'))) return 'no bar'; MET.bar++; return 'Cancel on the bar'; },
        view: function () { var $x = some($('.jf-view:visible')); return hit($x) ? 'view ' + $x[0].id : 'no views'; },
        notes: function () { return $('#journalTabBtnNotes').is(':visible') && hit($('#journalTabBtnNotes')) ? 'Notes tab' : 'no tabs'; },
        back: function () { if (!$('#journalLightbox').is(':visible')) window.PenumbraJournal.open(); hit($('#journalTabBtnFiles')); return 'Files tab'; },
        shut: function () { if (!$('#journalLightbox').is(':visible')) return 'shut already'; if (going()) MET.shutRun++; $('#journalLightbox .close-lightbox').trigger('click'); return 'panel closed'; },
        reread: function () { window.PenumbraJournal.reload(); return 'read again'; },
        others: function () { S.notes.push(mkNote({ ATTACH_NAME: 'Other ' + (++c) + '.pdf', ATTACH_SIZE: '500', ATTACH_FILE_ID: String(90000 + c), CREATED_BY: 'lee', AUTHOR_NAME: 'Lee Park', CREATED_AT: utcNow() })); window.PenumbraJournal.reload(); return 'someone added a file'; },
        gone: function () { var x = any(S.notes.length > 2 ? S.notes : [null]); if (!x) return 'few left'; S.notes = S.notes.filter(function (n) { return n !== x && n.PARENT_ID !== x.ID; }); Object.keys(P).forEach(function (f) { if (there().indexOf(f) < 0 && inForm().indexOf(f) < 0 && !O[f]) gone[f] = 1; }); if (x.ATTACH_NAME) gone[x.ATTACH_NAME] = 1; window.PenumbraJournal.reload(); return 'someone deleted ' + (x.ATTACH_NAME || x.ID); },
        rows: function () { setRows(COLS, any([ROWS, ROWS, LESS])); setKeyDirty(r() < 0.15); window.PenumbraJournal.reload(); return 'the report ran again'; },
        types: function () { if (who === 'reader' && r() < 0.5) return 'types as they are'; S.types = clone(any([TYPES, TYPES.slice(0, 1), TYPES.concat([{ name: 'Letter', group: '', months: 12 }]), []])); window.PenumbraJournal.reload(); return S.types.length + ' types'; },
        bad: function () {
            var k = r() < 0.6 ? KINDS[seed % KINDS.length] : any(KINDS.concat(['no', 'saved', 'unsure', 'late']));   // each reader has a trouble of their own
            bad = { k: k, v: { no: { status: 400, json: { status: 'error', message: 'Not this one.' } }, '500': { status: 500, json: { status: 'error', message: 'Broken.' } }, cap: { status: 400, json: { status: 'error', code: 'cap', message: 'The most notes.' } }, '401': OUT401,
                '403': { status: 403, json: { status: 'error', message: 'No access.' } }, net: { net: true }, saved: function (q) { addNote(q); return { net: true }; },
                unsure: function (q) { addNote(q); maybe[q.file_name] = 1; badList = true; return { net: true }; },
                late: function (q) { var b = BOOK; maybe[q.file_name] = 1; setTimeout(function () { if (BOOK && BOOK === b) addNote(q); }, 2500); return { net: true }; }, type: function () { return { status: 400, json: { status: 'error', code: 'doc_type', field: 'doc_type', types: clone(S.types), message: 'Pick another type.' } }; } }[k] };
            return 'next answer: ' + k;
        }
    };
    var W = { pick: 8, drop: 4, paste: 3, odd: 1, again: 2, look: 9, arrow: 5, enter: 5, tab: 2, hit: 5, esc: 2, unrow: 3, note: 7, type: 4, date: 4, same: 4, priv: 3, out: 4, cancel: 3, undo: 6, add: 12, send: 3, bar: 3, view: 2, notes: 1, back: 2, shut: 1, reread: 3, others: 2, gone: 2, rows: 3, types: 2, bad: 6 }, bag = [];
    Object.keys(W).forEach(function (k) { for (var i = 0; i < W[k]; i++) bag.push(k); });
    $('#jfAddBtn')[0].focus();
    for (var s = 0; s < steps && !red; s++) {
        var k = any(bag), had = inForm(), run = going(), lost = '', t, now;
        if (!tabs() && k !== 'back' && r() < 0.8) k = 'back';
        else if (run && r() < 0.6) k = any(['out', 'out', 'cancel', 'bar', 'bar', 'view', 'others', 'reread', 'pick', 'drop', 'paste', 'priv', 'priv', 'rows', 'shut']);
        else if (!run && (lost = had.filter(function (f) { return maybe[f] && !told[f]; })[0]) && r() < 0.7) k = any(['add', 'blind', 'change', 'change']);   // one that is there all the same: added again as it is (the notes cannot be read then, too), or changed first
        else if (!run && had.some(function (f) { return maybe[f] && there().indexOf(f) >= 0; }) && r() < 0.5) k = any(['out', 'cancel', 'shut']);   // ...or taken out
        else if (!run && r() < 0.4 && $('.jf-a-pill-name b').get().some(function (b) { return !Penumbra.journalRows.info($(b).text()); })) k = 'add';   // a row that is gone since it was picked
        else if (!run && r() < 0.4 && halves().length) k = 'same';
        else if (!run && had.length && r() < 0.25) k = any(['add', 'add', 'add', 'bad', 'bad', 'rows']);
        var nt = T.toasts.length, inside = $(document.activeElement).closest('#journalFilesBody').length > 0;
        had.forEach(function (f, i) { if (!told[f] && there().indexOf(f) >= 0 && /^Not sent: it was added the first time after all/.test(err(i))) { told[f] = 1; MET.told++; } });   // it stands there as the next thing is done
        try { if (k === 'blind') { badList = 'noread'; k = 'add'; } t = k === 'change' ? act.note(lost) : act[k](); } catch (e) { wrong('step-runs', k + ': ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 3).join(' ')); break; }
        said.push(t); now = inForm();
        // of a file that is there nobody says that it was not added: neither as it is taken out of the form nor as the panel is closed on it
        var isThere = function (f) { return there().indexOf(f) >= 0; }, took = k === 'out' || k === 'cancel' ? had.filter(function (f) { return now.indexOf(f) < 0 && isThere(f); }) : k === 'shut' && !run ? now.filter(isThere) : [], heard = k === 'shut' ? T.toasts.slice(nt).join(' ') : (line() || '');
        if (took.length) MET.thereOut++;
        if (took.length && (k === 'cancel' || k === 'shut') && /not added/.test(heard)) wrong('not-called-missing', took.join() + ': ' + heard);
        if (took.length && !told[took[0]] && k === 'out' && !/may have been added/.test(heard)) wrong('left-out-though-there', took.join() + ': ' + heard);
        if (k === 'out' || k === 'cancel') had.forEach(function (f) { if (now.indexOf(f) < 0) { L[f] = 1; if (there().indexOf(f) < 0) O[f] = 1; } });
        if (run && k === 'cancel' && now.length !== had.length) wrong('stop-keeps-the-files', had.join() + ' then ' + now.join());
        if (k === 'undo') now.forEach(function (f) { delete O[f]; delete L[f]; });
        if (errsAt().length) { wrong('no-error', errsAt().join(' / ')); break; }
        if (r() < (going() ? 0.85 : 0.4)) { await wait(Math.floor(r() * (going() ? 200 : 40))); continue; }   // ...and on with the next while this one is on its way
        // at rest: nothing is being sent or looked for
        for (var q = 0, i = 0; q < 5 && i < 3000; i++) { await wait(20); q = going() || WAY ? 0 : q + 1; }
        if (errsAt().length) { wrong('no-error', errsAt().join(' / ')); break; }
        if (going()) { wrong('it-ends', go()); break; }
        now = inForm();
        Object.keys(P).forEach(function (f) {
            var a = now.filter(function (x) { return x === f; }).length, b = there().filter(function (x) { return x === f; }).length;
            if (!a && !b && !O[f] && !gone[f]) wrong('none-lost', f + ' | form ' + now.join() + ' | line ' + line());
            if (a && b && !told[f] && /^Not sent: it was added the first time after all/.test(err(now.indexOf(f)))) { told[f] = 1; MET.told++; }
            if (maybe[f] === 1 && b && !a) { maybe[f] = 2; MET.found++; }
            if (a > 1 || (b > 1 && !told[f])) wrong('none-twice', f + ' ' + a + ' ' + b);
            if (b === 1 && !a && !L[f] && !gone[f] && words[f] !== undefined) { var w = S.notes.filter(function (n) { return n.ATTACH_NAME === f; })[0].NOTE_TEXT; if (w !== words[f].trim()) wrong('added-as-it-stood', f + ': "' + w + '" not "' + words[f] + '"'); }
            if (a && b && !maybe[f]) wrong('added-ones-leave', f + ': ' + err(now.indexOf(f)));
            if (a && O[f]) wrong('left-out-stays-out', f);
            if (a && words[f] && noteOf(now.indexOf(f)) !== words[f]) wrong('words-stay', f + ': "' + noteOf(now.indexOf(f)) + '" not "' + words[f] + '"');
        });
        if (shared) S.notes.forEach(function (n) { if (n.SCOPE === 'row' && !n.PARENT_ID && S.notes.some(function (m) { return m !== n && m.SCOPE === 'row' && !m.PARENT_ID && m.ROW_KEY === n.ROW_KEY; })) wrong('one-note-a-row', n.ROW_KEY); });
        if (!$('#journalLightbox').is(':visible')) continue;
        if (!tabs()) continue;
        if (inside && here() === 'nowhere') wrong('keyboard-somewhere', t);
        if ($('.jf-a-rows:visible').length > 1) wrong('one-list', $('.jf-a-rows:visible').length);
        var ids = $('#journalLightbox [id]').map(function () { return this.id; }).get(), two = ids.filter(function (x, i) { return ids.indexOf(x) !== i; }); if (two.length) wrong('ids-once', two.slice(0, 4).join());
        var txt = $('#journalFilesBody').text() + ' ' + (line() || ''), odd = txt.match(/undefined|NaN|\[object|null|Invalid/); if (odd) wrong('words', odd[0] + ' in ' + txt.substr(Math.max(0, odd.index - 40), 90));
        var body = $('#journalFilesBody')[0]; if (body.scrollWidth > body.clientWidth + 1) wrong('no-sideways', body.scrollWidth + ' in ' + body.clientWidth);
        if (!now.length) { if ($('.jf-add').length) wrong('no-empty-form', ''); continue; }
        if (go() !== (now.length > 1 ? 'Add ' + now.length + ' files' : 'Add file')) wrong('its-button', go() + ' for ' + now.length);
        if ($('.jf-a-cancel').text() !== 'Cancel' || $('.jf-a-cancel').css('visibility') === 'hidden') wrong('cancel-is-back', $('.jf-a-cancel').text());
        if ($('.jf-add .is-off').length || $('.jf-add').find('input, select, button').filter(':disabled').length || $('.jf-a-note[contenteditable="false"]').length) wrong('none-left-off', $('.jf-add').find(':disabled').first().attr('class') || 'a note');
        if ($('.jf-a-state').text()) wrong('no-state-left', $('.jf-a-state').text());
        if ($('.jf-a-private').prop('checked') && !/^Only you/.test($('.jf-a-who').text())) wrong('who-sees-them', $('.jf-a-who').text());
        if ($('.jf-add').is(':visible') && $('.jf-a-all:visible').length !== (now.length > 1 ? 1 : 0)) wrong('the-same-button', $('.jf-a-all:visible').length + ' for ' + now.length);
    }
    BOOK = null; Penumbra.journalRows.shared = sh; Penumbra.journalRows.root = rt; S.shared = false; S.fail = null; S.lat = 5; setKeyDirty(false);
    return { steps: said.length, picked: Object.keys(P).length, added: adds().length, log: said };
}
(async function () {
    var n = 0, p = 0, a = 0, first = window.SEED || window.FROM || 1, seeds = window.SEED ? 1 : 12, steps = 70;
    var never = function () { return Object.keys(MET).filter(function (k) { return !MET[k]; }); }, all = !window.SEED && !window.FROM;
    for (var i = 0; i < seeds || (all && !NF && i < 30 && never().length); i++) {   // on with the next readers until each of the moments has come up
        try { var w = await walk(first + i, steps); n += w.steps; p += w.picked; a += w.added; if (window.SEED) log(w.log.join('\n')); } catch (e) { ok('AW-run', false, 'seed ' + (first + i) + ' ' + (e && (e.stack || e.message))); BOOK = null; }
    }
    ok('AW-steps', n === i * steps || NF > 0, n);
    if (!NF) ok('AW-always', !all || !never().length, i + ' readers, ' + n + ' steps, ' + p + ' files, ' + a + ' sent; never met: ' + (never().join() || 'none') + ' ' + JSON.stringify(MET));
    document.getElementById('out').textContent = (window.SEED ? OUT.join('\n') + '\n' : '') + RES.join('\n') + '\nTOTAL pass=' + NP + ' fail=' + NF;
})();
