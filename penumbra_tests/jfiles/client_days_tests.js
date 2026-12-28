// (2026-12-24, daybox) A file's dates typed as on paper: Dated, Expires and Kept until in the Files tab's Edit details and New version forms, with
// the app's date boxes (js/penumbra_daybox.js, Penumbra.dayBox) and main.js's own date reader, in the whole panel. In the browser's own date box a slash counts for nothing: 1/15/2027
// typed there was November 5, 2027. client_panel_base.js: S the fake server, T what was sent and said. The note box's row: client_send_tests.js, client_forms_tests.js.
//   py -3 client_panel.py --tests client_days_tests.js [--app <app dir>]
var P = window.Penumbra, D = P.dayBox, CAL = null;   // CAL: the box the browser's calendar was asked of (a headless page shows none)
HTMLInputElement.prototype.showPicker = function () { CAL = this; };
var DATED = '.journal-doc-date', EXP = '.journal-doc-exp', KEPT = '.jf-keep-date';
function det(cls) { return $('#jfLiveList .jf-docform' + (cls ? ' ' + cls : ''))[0]; }
function nv(cls) { return $('#jfLiveList .jf-nvform' + (cls ? ' ' + cls : ''))[0]; }
function input(el) { el.dispatchEvent(new Event('input', { bubbles: true })); }
function key(el, k, o) { var e = new KeyboardEvent('keydown', $.extend({ key: k, bubbles: true, cancelable: true }, o || {})); el.dispatchEvent(e); return e.defaultPrevented; }
// typed as by hand: the focus in the box, one character after the other, the first over what stood there. each(): after every one
function hand(el, s, each) { el.focus(); if (!s) { el.value = ''; input(el); } String(s).split('').forEach(function (c, i) { el.value = i ? el.value + c : c; input(el); if (each) each(el.value); }); }
function leave(el) { el.focus(); el.blur(); }
function put(el, s) { hand(el, s); leave(el); }
function bad(el) { return el.getAttribute('aria-invalid') === 'true'; }
// the reader is in the box and what stands there is selected: what they type takes its place, as after Tab
function picked(el) { return document.activeElement === el && !!el.value && el.selectionStart === 0 && el.selectionEnd === el.value.length; }
function pad(n) { return ('0' + n).slice(-2); }
function iso(plus) { var d = new Date(); d.setDate(d.getDate() + (plus || 0)); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function us(day) { return day.slice(5, 7) + '/' + day.slice(8) + '/' + day.slice(0, 4); }
function saved(q) { return q.action === 'file_details' ? { ok: { status: 'success', changed: true, file_id: +q.file_id, meta: { v: 1, up: 'me', t: q.doc_type || undefined, d: q.doc_date || undefined, e: q.expires_on || undefined }, message: 'Saved.' } } : null; }
function last(a) { var x = acts(a); return x[x.length - 1] || {}; }
var TYPES = [{ name: 'Training cert', group: 'HR', months: 12 }, { name: 'Badge', group: '', months: null }];
// Edit details of file 1 (its type counts 12 months, added 2026-12-11) and New version of file 2 (the same type), both open
async function open2(meta) {
    user('admin'); await fresh(3, 0); S.types = clone(TYPES); S.meta = { 101: $.extend({ v: 1, up: 'me' }, meta || {}), 102: { v: 1, up: 'me', t: 'Training cert', g: 'HR' } };
    window.PenumbraJournal.reload(); await wait(100); await idle();
    menu(1, '.jf-det-btn'); await wait(20); menu(2, '.jf-nv-btn'); await wait(20); T.ajax = [];
}

async function runBoxes() {
    await open2({ d: '2026-03-01', t: 'Badge', e: '2027-02-02' });
    var all = $('#jfLiveList .pnb-day-in').get(), name = function (el) { return $(el).closest('label').find('span').text(); }, cal = function (el) { return $(el).closest('.pnb-day').find('.pnb-day-cal')[0]; };
    ok('DB-boxes', all.map(name).sort().join() === 'Dated,Dated,Expires,Expires,Kept until', all.map(name).join());
    ok('DB-text-boxes', all.length === 5 && !$('#jfLiveList input[type="date"]').length && all.every(function (x) { return x.type === 'text' && x.placeholder === 'mm/dd/yyyy' && x.autocomplete === 'off' && !!x.title && x.labels.length === 1; }), all.map(function (x) { return [x.type, x.placeholder, x.autocomplete, x.title.length, x.labels.length].join(' '); }).join());
    ok('DB-calendar-named', all.every(function (x) { var c = cal(x); return c && c.type === 'button' && c.getAttribute('aria-label') === 'Calendar for ' + name(x) && c.tabIndex === 0 && !$(c).closest('label').length; }), all.map(function (x) { return cal(x) && cal(x).getAttribute('aria-label'); }).join());
    ok('DB-shown-as-on-paper', [det(DATED), det(EXP), det(KEPT), nv(DATED)].map(function (x) { return x.value; }).join('|') === '03/01/2026|02/02/2027||' && D.get(det(DATED)) === '2026-03-01', det(DATED).value);
    // where they lie: the words, the box and its button on one line, the button inside the box - at every size of the dialog
    var t = [];
    ['', 'density-compact', 'density-easy-read'].forEach(function (c) {
        $('body').addClass(c);
        all.forEach(function (x) {
            var r = x.getBoundingClientRect(), b = cal(x).getBoundingClientRect(), w = $(x).closest('label').find('span')[0].getBoundingClientRect(), mid = function (q) { return (q.top + q.bottom) / 2; };
            if (!(r.width > 60 && b.width >= 18 && b.left > r.left && b.right <= r.right + 0.5 && b.top >= r.top - 0.5 && b.bottom <= r.bottom + 0.5 && Math.abs(mid(w) - mid(r)) <= 2 && w.right <= r.left && x.scrollWidth <= x.clientWidth + 1)) t.push(c + ' ' + name(x) + ' ' + [r.left, r.right, b.left, b.right, x.scrollWidth, x.clientWidth].map(Math.round));
        });
        $('body').removeClass(c);
    });
    ok('DB-look', !t.length, t.join(' / '));
    // 24 pixels to hit (WCAG 2.5.8), though the box is lower
    t = all.map(function (x) { x.scrollIntoView({ block: 'center' }); var c = cal(x), b = c.getBoundingClientRect(), m = (b.left + b.right) / 2, on = function (y) { return document.elementFromPoint(m, y) === c; }; return b.width >= 24 && on(b.top - 2) && on(b.bottom + 2) && on((b.top + b.bottom) / 2) && x.getBoundingClientRect().height < 24; });
    ok('DB-button-to-hit', t.join() === 'true,true,true,true,true', t.join());
}
// A password manager is told to keep out of the boxes: Expires looks like a card's. When it puts its icon there all the same (LastPass does: an element without
// a size, right behind the field; others beside the field's box), the calendar's button stays where it is and still finds its box
async function runManager() {
    await open2({ d: '2026-03-01', t: 'Badge', e: '2027-02-02' });
    var all = $('#jfLiveList .pnb-day-in').get(), cal = function (x) { return $(x).closest('.pnb-day').find('.pnb-day-cal')[0]; }, r;
    var icon = function (tag) { var d = document.createElement(tag); d.style.cssText = 'position: relative !important; height: 0px !important; width: 0px !important; display: initial !important; float: left !important;'; return d; };
    var at = function () { return all.map(function (x) { var q = x.getBoundingClientRect(), b = cal(x).getBoundingClientRect(); return [q.left, q.right, b.left, b.right].map(Math.round).join(' '); }).join(' / '); };
    ok('DB-manager-kept-out', all.length === 5 && all.every(function (x) { return x.hasAttribute('data-1p-ignore') && x.getAttribute('data-lpignore') === 'true' && x.getAttribute('data-bwignore') === 'true' && x.getAttribute('data-form-type') === 'other'; }), all[0].outerHTML);
    var was = at(); all.forEach(function (x) { $(x).after(icon('div')); }); r = [at() === was]; CAL = null; $(cal(det(EXP))).trigger('click'); r.push(!!CAL && CAL.value === '2027-02-02' && document.activeElement === det(EXP));
    var l = all.map(function (x) { var d = icon('div'); $(x).closest('label').after(d); return d; }); r.push(at() === was); l.forEach(function (d) { d.remove(); });   // behind the label: the calendar stays in its box there too
    ok('DB-manager-icon', r.join() === 'true,true,true', r.join() + ' ' + was + ' -> ' + at());
    all.forEach(function (x) { $(x).closest('label').after(icon('keeper-lock')); x.disabled = true; }); r = all.map(function (x) { return getComputedStyle(cal(x)).visibility; });
    ok('DB-manager-icon-off', r.join() === 'hidden,hidden,hidden,hidden,hidden', r.join()); all.forEach(function (x) { x.disabled = false; });
}
async function runReads() {
    await open2();
    var el = det(DATED), kept = det(KEPT), read = function (s) { put(el, s); return D.get(el); }, no = [];
    [['1/15/2027', '2027-01-15'], ['01/15/2027', '2027-01-15'], ['1-15-2027', '2027-01-15'], ['1/05/2027', '2027-01-05'], ['01/5/2027', '2027-01-05'], ['01-15-2027', '2027-01-15'], ['2027-01-15', '2027-01-15'], [' 1/15/2027 ', '2027-01-15'],
        ['3/2/2027', '2027-03-02'], ['11/5/2027', '2027-11-05'], ['12/31/2100', '2100-12-31'], ['1/1/1900', '1900-01-01'], ['2/29/2028', '2028-02-29'], ['01152027', '2027-01-15'], [' 01152027 ', '2027-01-15'], ['Jan 15, 2027', '2027-01-15'], ['January 15, 2027', '2027-01-15']]
        .forEach(function (x) { var day = read(x[0]); if (day !== x[1] || el.value !== us(x[1]) || bad(el)) no.push(x[0] + ' = ' + day + ' shown ' + el.value); });
    ok('DB-reads', !no.length, no.join(' / '));
    ok('DB-reads-words', read('today') === iso() && el.value === us(iso()) && read('Tomorrow') === iso(1) && read('1 day ago') === iso(-1) && read('2 weeks ago') === iso(-14), el.value);
    // a year of two digits is asked for in full (1 June 55: as if the journal's reader took that form one day); what is no day is no day
    no = []; var H = P.journalHost, own = H.resolveDate; H.resolveDate = function (s, y) { return s === '1 June 55' ? '2055-06-01' : own.call(H, s, y); };
    ['1/15/27', '1-15-27', '01/15/27', '27-01-15', '15-Jan-27', '5 Mar 27', '1 June 55'].forEach(function (s) { if (read(s) || !bad(el) || el.title !== '\u201cDated\u201d: type the year in full, with four digits.' || el.value !== s) no.push(s + ' = ' + D.get(el) + ' ' + el.title); });
    ok('DB-year-in-full', !no.length, no.join(' / ')); H.resolveDate = own;
    no = [];
    ['13/45/2027', '2/30/2027', '2/29/2027', '15/1/2027', '1/1/1899', '1/1/2101', '2027', '1/2027', '1/15', 'soon'].forEach(function (s) {
        if (read(s) || !bad(el) || el.title !== '\u201cDated\u201d: \u201c' + s + '\u201d is not a date from 1900 to 2100. Type month/day/year, such as 1/15/2027, or clear the box.') no.push(s + ' = ' + D.get(el) + ' ' + el.title);
    });
    ok('DB-no-day', !no.length, no.join(' / '));
    put(kept, '12/31/9999'); var k = [D.get(kept)]; put(kept, '1/1/2101'); k.push(D.get(kept)); put(kept, '1/1/1899'); k.push(D.get(kept), kept.title);
    ok('DB-kept-until-later', k.join('|') === '9999-12-31|2101-01-01||\u201cKept until\u201d: \u201c1/1/1899\u201d is not a date from 1900 on. Type month/day/year, such as 1/15/2027, or clear the box.', k.join('|'));
    // the ring goes as it is typed in again, and its own tip is back; a box emptied is well
    put(el, '1/15/27'); var tip = el.title; hand(el, '1'); var r = [bad(el), el.title === el.getAttribute('data-tip') && el.title !== tip];
    put(el, 'soon'); put(el, ''); r.push(bad(el), D.get(el) === '' && D.half(el) === '');
    ok('DB-ring-eases', r.join() === 'false,true,false,true', r.join());
    // only the window was left: the box is typed in on (a browser sends focusout then too, and the box is still the document's own)
    var away = function () { el.dispatchEvent(new FocusEvent('blur')); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); }; hand(el, '1/1'); away(); r = [el.value, bad(el)]; hand(el, '1/15/2027'); away(); r.push(el.value); el.blur(); r.push(el.value);
    ok('DB-window-left', r.join('|') === '1/1|false|1/15/2027|01/15/2027', r.join('|'));
}
async function runSaved() {
    await open2(); S.fail = saved;
    // each box in turn: nothing is sent, the reader is put in the box, and why is said
    var t = [];
    [DATED, EXP, KEPT].forEach(function (c) {
        var el = det(c); put(el, c === KEPT ? 'soon' : '1/15/27'); $('#journalStatusLine').text(''); press(det('.jf-det-save'));
        t.push(sent('file_details') + ' ' + picked(el) + ' ' + bad(el) + ' ' + (el.title === (c === KEPT ? '\u201cKept until\u201d: \u201csoon\u201d is not a date from 1900 on. Type month/day/year, such as 1/15/2027, or clear the box.' : '\u201c' + (c === DATED ? 'Dated' : 'Expires') + '\u201d: type the year in full, with four digits.') && $('#journalStatusLine').text().indexOf(el.title) >= 0)); hand(el, '');
    });
    ok('DB-save-refused', t.join('|') === '0 true true true|0 true true true|0 true true true', t.join('|') + ' ' + $('#journalStatusLine').text());
    // straight from the box, with Save: the typed days go, as they were typed
    hand(det(DATED), '1/15/2027'); hand(det(EXP), '1/05/2028'); hand(det(KEPT), '2-3-2031'); press(det('.jf-det-save')); await idle();
    var q = last('file_details');
    ok('DB-save-sent', sent('file_details') === 1 && q.doc_date === '2027-01-15' && q.expires_on === '2028-01-05' && q.retain_until === '2031-02-03', JSON.stringify(q));
    // not before its own date: by the days, not by how they read (12/1/2027 is before 2/1/2028)
    await open2(); S.fail = saved; put(det(DATED), '1/15/2027'); put(det(EXP), '1/14/2027'); $('#journalStatusLine').text(''); press(det('.jf-det-save'));
    t = [sent('file_details'), picked(det(EXP)), /cannot expire before/.test($('#journalStatusLine').text())]; put(det(DATED), '12/1/2027'); put(det(EXP), '2/1/2028'); press(det('.jf-det-save')); await idle(); t.push(sent('file_details'));
    ok('DB-order', t.join() === '0,true,true,1', t.join());
    // refused by the server, at the box it names
    await open2(); S.fail = function (q) { return q.action === 'file_details' ? { status: 400, json: { status: 'error', code: 'doc_type', field: 'doc_date', message: 'No such day.' } } : null; };
    put(det(DATED), '1/15/2027'); press(det('.jf-det-save')); await idle();
    ok('DB-field', sent('file_details') === 1 && picked(det(DATED)) && det(DATED).value === '01/15/2027', sent('file_details') + ' ' + det(DATED).value + ' ' + document.activeElement.className);
    await open2();
    // New version
    var dt = new DataTransfer(), f = nv('.jf-nv-file'); dt.items.add(new File(['%PDF-1.4 x'], 'c.pdf', { type: 'application/pdf' })); f.files = dt.files; f.dispatchEvent(new Event('change', { bubbles: true })); await wait(20);
    put(nv(EXP), '1/15/28'); press(nv('.jf-nv-go')); await wait(20);
    t = [sent('file_version'), picked(nv(EXP)), $(nv()).find('.jf-err').text() === '\u201cExpires\u201d: type the year in full, with four digits.', nv(EXP).value];
    hand(nv(EXP), '1/15/2028'); hand(nv(DATED), '1/5/2027'); hand(nv(EXP), '1/15/2028'); press(nv('.jf-nv-go')); await idle(); q = last('file_version');
    t.push(sent('file_version'), q.doc_date, q.expires_on);
    ok('DB-version', t.join('|') === '0|true|true|1/15/28|1|2027-01-05|2028-01-15', t.join('|'));
}
async function runMonths() {
    // its expiry follows its date by the type's months, but waits until the day is whole
    await open2({ d: '2026-03-01', t: 'Training cert', g: 'HR', e: '2027-03-01' });
    var seen = {}, seen0, el = det(DATED), ex = det(EXP), hint = function () { return $(det('.journal-doc-hint')).text(); };
    seen0 = ex.value;
    hand(el, '6/15/2028', function (s) { seen[ex.value] = (seen[ex.value] || '') + s.length; });
    ok('DB-months-wait', seen0 === '03/01/2027' && Object.keys(seen).join() === seen0 + ',06/15/2029' && seen[seen0] === '12345678' && D.get(ex) === '2029-06-15' && hint() === 'Expires 1 year after its date.', JSON.stringify(seen) + ' ' + hint());
    hand(el, ''); ok('DB-months-no-date', D.get(ex) === '2027-12-11' && /after the day it was added/.test(hint()), ex.value + ' ' + hint());
    hand(ex, '1/15/2030'); hand(el, '7/1/2028'); ok('DB-months-typed-over', D.get(ex) === '2030-01-15' && ex.getAttribute('data-auto') === '0', ex.value);
    hand(nv(DATED), '1/31/2027'); ok('DB-months-version', D.get(nv(EXP)) === '2028-01-31' && nv(EXP).value === '01/31/2028', nv(EXP).value);
}
async function runKept() {
    // Kept until, counted from the document's date: waits for the whole day as well
    await open2({ d: '2026-03-01', t: 'Cert', g: 'HR', e: '2027-03-01', k: '2031-03-01', kr: 1 }); S.types = [{ name: 'Cert', group: 'HR', months: 12, keep: 5, keep_from: 'doc' }]; window.PenumbraJournal.reload(); await wait(100); await idle();
    $(det('.jf-det-cancel')).trigger('click'); menu(1, '.jf-det-btn'); await wait(20);
    var seen = [det(KEPT).value]; hand(det(DATED), '6/15/2028', function () { var v = det(KEPT).value; if (v !== seen[seen.length - 1]) seen.push(v); });
    ok('DB-kept-until-waits', seen.join() === '03/01/2031,06/15/2033', seen.join());
    // back to the keep period: its day is there, and typing takes its place
    put(det(KEPT), '1/1/2040'); $(det('.jf-keep-rule')).prop('hidden', false); press(det('.jf-keep-rule')); await wait(30); ok('DB-keep-rule-over', det(KEPT).value === '06/15/2033' && picked(det(KEPT)), det(KEPT).value + ' ' + document.activeElement.className);
}
async function runDrawn() {
    // drawn anew: what was typed in part is there as it was typed, ringed, and the day before it is not taken for it
    await open2({ d: '2026-03-01', t: 'Badge' }); S.fail = saved;
    var away = async function () { typeIn('#jfFilter', 'Doc 3'); await wait(400); var gone = !det(); typeIn('#jfFilter', ''); await wait(400); return gone; };
    hand(det(DATED), '4/1/20'); hand(det(EXP), 'next'); hand(det(KEPT), '5/5'); hand(nv(DATED), '1/2/27'); hand(nv(EXP), '13/1/2027');
    var gone = await away(), t = [det(DATED), det(EXP), det(KEPT), nv(DATED), nv(EXP)].map(function (x) { return x.value + (bad(x) && x.title.indexOf('\u201c' + $(x).closest('label').find('span').text() + '\u201d: ') === 0 ? '!' : ''); });
    ok('DB-drawn-typed', gone && t.join('|') === '4/1/20!|next!|5/5!|1/2/27!|13/1/2027!', gone + ' ' + t.join('|'));
    press(det('.jf-det-save')); ok('DB-drawn-not-sent', !sent('file_details') && document.activeElement === det(DATED), sent('file_details'));
    [det(DATED), det(EXP), det(KEPT)].forEach(function (x) { put(x, ''); }); hand(det(DATED), '4/1/2027'); await away();
    ok('DB-drawn-day', det(DATED).value === '04/01/2027' && !bad(det(DATED)) && det(EXP).value === '' && !bad(det(EXP)), det(DATED).value);
    // someone else gives it another date while the reader is in that box, nothing typed yet: the new one, and typing still takes its place
    await open2({ d: '2026-03-01', t: 'Badge' }); det(DATED).focus(); det(DATED).select(); var was = det(DATED); S.meta[101] = $.extend({}, S.meta[101], { d: '2026-04-04' }); window.PenumbraJournal.reload(); await wait(100); await idle();
    ok('DB-focus-back', det(DATED) !== was && det(DATED).value === '04/04/2026' && picked(det(DATED)), (det(DATED) !== was) + ' ' + det(DATED).value + ' ' + document.activeElement.className);
    // ...but while a date is being typed nothing is drawn over it: the rest of it goes behind what is there
    await open2({ d: '2026-03-01', t: 'Badge' }); was = det(DATED); was.focus(); was.select(); document.execCommand('insertText', false, '1/15/2');
    S.meta[101] = $.extend({}, S.meta[101], { d: '2026-05-05' }); window.PenumbraJournal.reload(); await wait(100); await idle(); document.execCommand('insertText', false, '027');
    ok('DB-typing-goes-on', det(DATED) === was && document.activeElement === was && was.value === '1/15/2027', (det(DATED) === was) + ' ' + det(DATED).value);
    // someone else deletes the file while that is in its form: what was entered is not lost without a word
    var gone1 = async function (id) { S.notes = S.notes.filter(function (n) { return n.ID !== id; }); $('#journalStatusLine').text(''); window.PenumbraJournal.reload(); await wait(100); await idle(); return $('#journalStatusLine').text(); };
    await open2(); hand(det(EXP), '1/1'); hand(nv(DATED), '1/2'); t = [await gone1('1'), await gone1('2')];
    ok('DB-half-gone', t[0].indexOf('\u201cDoc 1.pdf\u201d is no longer on a note here') === 0 && t[1].indexOf('\u201cDoc 2.pdf\u201d is no longer on a note here') === 0, t.join(' / '));
    // a form with only that in it is not shut as if nothing had been typed
    await open2(); hand(det(EXP), '1/1'); ok('DB-half-is-typed', P.journalFilesEscape() === false && !!det(), !!det()); hand(det(EXP), ''); det(EXP).focus(); ok('DB-emptied-is-not', P.journalFilesEscape() === true && !det(), !!det());
}
async function runCalendar() {
    await open2({ d: '2026-03-01', t: 'Training cert', g: 'HR', e: '2027-03-01' });
    var el = det(DATED), ex = det(EXP), kept = det(KEPT), btn = function (x) { return $(x).closest('.pnb-day').find('.pnb-day-cal')[0]; }, pick = function (v) { CAL.value = v; CAL.dispatchEvent(new Event('input', { bubbles: true })); }, t, n = 0;
    var at = function (x) { var a = CAL.getBoundingClientRect(), b = x.getBoundingClientRect(); return CAL !== x && [a.left - b.left, a.top - b.top, a.right - b.right, a.bottom - b.bottom].every(function (d) { return Math.abs(d) <= 1; }); };
    press(btn(el));
    ok('DB-calendar', CAL && CAL.type === 'date' && CAL.value === '2026-03-01' && CAL.min === '1900-01-01' && CAL.max === '2100-12-31' && document.activeElement === el && CAL.tabIndex === -1 && CAL.getAttribute('aria-hidden') === 'true' && getComputedStyle(CAL).opacity === '0', CAL && CAL.outerHTML);
    $(det()).on('input.t', function (e) { n++; if (e.target !== el) n += 100; }); pick('2027-01-15'); $(det()).off('.t');
    ok('DB-calendar-picks', el.value === '01/15/2027' && D.get(ex) === '2028-01-15' && n === 1 && document.activeElement === el, el.value + ' ' + ex.value + ' ' + n);
    pick(''); ok('DB-calendar-clears', el.value === '' && !bad(el), el.value);
    // its Escape takes back what its arrow keys did: what was typed that is no day is there again
    hand(el, '1/1'); press(btn(el)); t = [CAL.value]; pick('2027-04-04'); t.push(el.value); pick(''); t.push(el.value, bad(el));
    ok('DB-calendar-left', t.join('|') === '|04/04/2027|1/1|false', t.join('|'));
    hand(el, '5/6/2027'); press(btn(el)); pick('2027-05-07'); pick('2027-05-06'); ok('DB-calendar-left-day', el.value === '05/06/2027', el.value);
    CAL = null; hand(kept, '12/31/9999'); t = [key(kept, 'ArrowDown'), !CAL, key(kept, 'ArrowDown', { altKey: true }), CAL && CAL.value, CAL && CAL.max]; ok('DB-calendar-key', t.join() === 'false,true,true,9999-12-31,9999-12-31', t.join());
    ok('DB-calendar-one', $(det()).find('.pnb-day-under').length === 2 && $(el).closest('.pnb-day').find('.pnb-day-under').length === 1, $(det()).find('.pnb-day-under').length);
    t = []; ['', 'density-compact', 'density-easy-read'].forEach(function (c) { $('body').addClass(c); [el, ex, kept, nv(EXP)].forEach(function (x) { press(btn(x)); t.push(at(x)); }); $('body').removeClass(c); });
    ok('DB-calendar-there', t.join('') === Array(13).join('true'), t.join());   // the browser opens it at that box
    // the mouse on the button leaves the focus to the box
    var m = new MouseEvent('mousedown', { bubbles: true, cancelable: true }); btn(el).dispatchEvent(m); ok('DB-calendar-mouse', m.defaultPrevented);
}
async function runOff() {
    // on its way: no box and no calendar to be had; given back after
    await open2({ d: '2026-03-01' }); S.fail = saved; S.lat = 900; put(det(DATED), '1/15/2027');
    var see = function () { return $(det()).find('.pnb-day').map(function () { return (this.querySelector('.pnb-day-in').disabled ? 'off' : 'on') + ' ' + getComputedStyle(this.querySelector('.pnb-day-cal')).visibility; }).get().join('|'); }, t = [see()];
    press(det('.jf-det-save')); await wait(50); t.push(see()); CAL = null; D.open(det(DATED)); t.push(CAL === null); S.fail = function (q) { return q.action === 'file_details' ? { status: 500, json: { status: 'error', message: 'No.' } } : null; };
    await wait(1100); t.push(see(), det(DATED).value); S.lat = 5;
    ok('DB-off', t.join(' / ') === 'on visible|on visible|on visible / off hidden|off hidden|off hidden / true / on visible|on visible|on visible / 01/15/2027', t.join(' / '));
    // kept permanently: Kept until is off, and what was typed in it in part is gone
    var k = det(KEPT), fv = det('.jf-keep-fv'); put(k, '5/5'); t = [bad(k)]; fv.checked = true; $(fv).trigger('change'); t.push(k.disabled, bad(k), k.value, !P.journalDatesWrong(det())); fv.checked = false; $(fv).trigger('change'); t.push(k.disabled, bad(k));
    ok('DB-permanent', t.join('|') === 'true|true|false||true|false|false', t.join('|'));
    put(k, '5/5'); t = [bad(k)]; $(det('.jf-keep-rule')).prop('hidden', false); press(det('.jf-keep-rule')); await wait(30); k = det(KEPT); t.push(k.value !== '5/5' && !bad(k)); ok('DB-keep-rule', t.join() === 'true,true', t.join() + ' ' + k.value);
}
async function runOldPage() {
    // in a page open since before main.js had the boxes: the browser's own, with its days
    P.dayBox = undefined;
    try {
        await open2({ d: '2026-03-01', t: 'Badge', e: '2027-02-02', k: '2031-01-01' });
        var t = [det(DATED), det(EXP), det(KEPT), nv(DATED), nv(EXP)].map(function (x) { return x.type + ' ' + x.min + ' ' + x.max + ' ' + x.value + ' ' + !!x.title; });
        ok('DB-old-page', t.slice(0, 4).join('|') === 'date 1900-01-01 2100-12-31 2026-03-01 true|date 1900-01-01 2100-12-31 2027-02-02 true|date 1900-01-01 9999-12-31 2031-01-01 true|date 1900-01-01 2100-12-31  true' && /^date 1900-01-01 2100-12-31 2027-12-\d\d true$/.test(t[4]) && !$('#jfLiveList .pnb-day').length, t.join('|'));
    } finally { P.dayBox = D; }
}
(async function () {
    var parts = { runBoxes: runBoxes, runManager: runManager, runReads: runReads, runSaved: runSaved, runMonths: runMonths, runKept: runKept, runDrawn: runDrawn, runCalendar: runCalendar, runOff: runOff, runOldPage: runOldPage };
    for (var k in parts) { try { await parts[k](); } catch (e) { ok('DB-run', false, k + ': ' + (e && (e.stack || e.message))); } }
    ok('DB-no-errors', !OUT.length, OUT.join(' | '));
    document.getElementById('out').textContent = RES.join('\n') + '\nTOTAL pass=' + NP + ' fail=' + NF;
})();
