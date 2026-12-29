// (2026-12-24, frows) The Files tab's rows, menus, views and filter frame in the whole panel, with js/penumbra_a11y.js (the app's keys for every
// menu) and Escape as main.js gives it: a file's menu opened by the mouse and the keys, what shuts it, the keyboard's place after it, a list drawn
// anew under it, where it stands; the tabs of the views, each view's own place, the dialog's steady height; how many of how many in the filter's
// frame; one line a file. client_panel_base.js: S the fake server, T what was sent, said and saved, and what these pages' checks share.
//   py -3 client_panel.py --tests client_rows_tests.js [--app <app dir>]
var escs = [];
document.addEventListener('keydown', function (e) {   // main.js's one Escape handler, first of all: what no list, menu or form takes closes the panel
    if (e.key !== 'Escape') return;
    var took = Penumbra.journalFilesEscape();
    escs.push(took);
    if (took) { e.preventDefault(); e.stopImmediatePropagation(); }
}, true);
// a key as pressed on what has the focus; true: nothing else is to happen with it (its default was prevented)
function key(k, el) { var e = new KeyboardEvent('keydown', { key: k, code: k, keyCode: { ArrowDown: 40, ArrowUp: 38, ArrowLeft: 37, ArrowRight: 39, Home: 36, End: 35, Escape: 27, Tab: 9, Enter: 13 }[k] || 0, bubbles: true, cancelable: true }); return !(el || document.activeElement || document.body).dispatchEvent(e); }
function down(el) { el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); }
function esc1() { escs = []; key('Escape'); return escs[0]; }
function openMenus() { return $('#journalFilesBody .jf-menu').filter(':visible').map(function () { return this.id + ':' + $(this).closest('.jf-item').find('.jf-more-btn').attr('aria-expanded'); }).get().join(',') + '/' + $('#journalFilesBody .jf-more-btn[aria-expanded="true"]').length; }
var NONE = '/0';
function M(id) { return row(id).find('.jf-menu')[0]; }
function B(id) { return row(id).find('.jf-more-btn')[0]; }
function its(id) { return $(M(id)).find('.jf-mi:visible').map(function () { return $(this).text(); }).get().join('|'); }
function onItem() { var a = document.activeElement; return a && a.classList.contains('jf-mi') ? $(a).text() + ' of ' + a.closest('.jf-menu').id : at(); }
function R(el) { return el.getBoundingClientRect(); }
function seen(el) { var r = R(el), x = document.elementFromPoint((r.left + r.right) / 2, (r.top + r.bottom) / 2); return !!x && (x === el || el.contains(x)); }
function views() { return $('.jf-view:visible').map(function () { return $(this).text().trim() + ($(this).attr('aria-selected') === 'true' ? '*' : ''); }).get().join(' | '); }
function pane() { return $('#journalFilesBody > [role="tabpanel"]:visible').map(function () { return this.id; }).get().join(); }
function reload() { window.PenumbraJournal.reload(); return wait(100); }
// The files 3 and 4 first in the list, so that nothing has to scroll to them: under virtual time the event of a scroll comes when it likes, and shuts a menu
function onTop() { S.notes.forEach(function (n) { if (n.ID === '3' || n.ID === '4') n.CREATED_AT = '2026-12-2' + (6 - n.ID) + ' 10:00:00'; }); }
async function openMenu(id) { press(B(id)); await wait(20); }
function cls() { var a = document.activeElement, it = $(a).closest('.jf-item'); return a.className + ' of ' + (it.attr('data-note-id') || ''); }
function words(sel) { return $(sel).filter(':visible').find('*').addBack().contents().filter(function () { return this.nodeType === 3 && $(this.parentNode).is(':visible'); }).map(function () { return this.nodeValue; }).get().join('|').replace(/\s+/g, ' ').trim(); }   // only what shows
function type(v) { var el = $('#jfFilter')[0]; el.focus(); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }

async function runMenu() {
    user('admin');
    await fresh(30, 2);
    S.notes[1].CREATED_BY = 'lee'; S.notes[1].AUTHOR_NAME = 'Lee Park'; onTop(); await reload();
    var b = B(3), m = M(3);
    ok('FR-menu-shut', openMenus() === NONE && $('.jf-more-btn').length === 32 && b.getAttribute('aria-haspopup') === 'menu' && b.getAttribute('aria-controls') === m.id && b.getAttribute('aria-label') === 'More for Doc 3.pdf'
        && m.getAttribute('role') === 'menu' && m.getAttribute('aria-label') === 'Doc 3.pdf' && $('.jf-menu').length === $.uniqueSort($('.jf-menu').get()).length, openMenus() + ' ' + $('.jf-more-btn').length);
    await openMenu(3);
    ok('FR-menu-opens', openMenus() === 'jfMenu-n3:true/1' && its(3) === 'Edit details|New version|History|Hold' && onItem() === 'Edit details of jfMenu-n3', openMenus() + ' ' + its(3) + ' ' + onItem());
    var at0 = R(b), box = R(m), over = $(m).find('.jf-mi:visible').get().every(seen);
    ok('FR-menu-under-its-button', Math.abs(box.right - at0.right) <= 1 && box.top - at0.bottom >= 0 && box.top - at0.bottom <= 6 && box.width > 100 && over, [box.left, box.top, box.right, box.bottom].map(Math.round) + ' of ' + [at0.left, at0.top, at0.right, at0.bottom].map(Math.round) + ' ' + over);
    var walk = [];
    ['ArrowDown', 'End', 'ArrowDown', 'ArrowUp', 'Home', 'ArrowUp', 'ArrowUp'].forEach(function (k) { var p = key(k); walk.push($(document.activeElement).text() + (p ? '' : ' (not taken)')); });
    ok('FR-menu-keys', walk.join('|') === 'New version|Hold|Edit details|Hold|Edit details|Hold|History' && $(m).find('[tabindex="0"]').length === 1 && document.activeElement.tabIndex === 0, walk.join('|'));
    press(B(3)); await wait(20);
    ok('FR-menu-shut-by-its-button', openMenus() === NONE && at() === 'jf-btn jf-btn-quiet jf-more-btn of 3', openMenus() + ' ' + at());
    B(3).focus(); var p1 = key('ArrowDown'); await wait(20); var first = onItem(); esc1(); await wait(20); var p2 = key('ArrowUp'); await wait(20);
    ok('FR-menu-opened-by-the-arrows', p1 && p2 && first === 'Edit details of jfMenu-n3' && onItem() === 'Hold of jfMenu-n3', first + ' then ' + onItem());
    var t1 = esc1(); await wait(20); var a1 = at(), o1 = openMenus(), t2 = esc1();
    ok('FR-menu-escape', t1 === true && a1 === 'jf-btn jf-btn-quiet jf-more-btn of 3' && o1 === NONE && t2 === false, t1 + ' ' + a1 + ' ' + o1 + ', then the panel: ' + (t2 === false));
    // the filter's words stay when Escape shuts a menu, and go with the next one there
    type('Doc'); await wait(200); await openMenu(3); esc1(); var kept = $('#jfFilter').val(); $('#jfFilter')[0].focus(); var took = esc1();
    ok('FR-escape-menu-then-words', kept === 'Doc' && took === true && $('#jfFilter').val() === '' && at() === 'jfFilter' && esc1() === false, kept + ' / ' + took + ' ' + $('#jfFilter').val());
    await openMenu(3); var tab = key('Tab'); await wait(20);
    ok('FR-menu-tab-goes-on', tab === false && openMenus() === NONE && at() === 'jf-btn jf-btn-quiet jf-more-btn of 3', tab + ' ' + openMenus() + ' ' + at());
    await openMenu(3); down($('.jf-toolbar')[0]); await wait(20); var o2 = openMenus(); esc1();
    await openMenu(3); down(M(3)); down($(M(3)).find('.jf-mi:visible')[1]); down(B(3)); await wait(20); var o3 = openMenus();
    ok('FR-menu-shut-by-a-press-elsewhere', o2 === NONE && o3 === 'jfMenu-n3:true/1', o2 + ' ' + o3);
    down(B(4)); press(B(4)); await wait(20);
    ok('FR-menu-one-at-a-time', openMenus() === 'jfMenu-n4:true/1' && onItem() === 'Edit details of jfMenu-n4', openMenus() + ' ' + onItem());
    $('#jfSort')[0].focus(); await wait(20);
    ok('FR-menu-shut-by-the-focus', openMenus() === NONE && at() === 'jfSort', openMenus() + ' ' + at());
    // Safari gives the focus, as a button is pressed, to what holds it and can have it (js/penumbra_a11y.js may have made the panel's box that): the second press shuts the menu all the same
    var box6 = $('#journalLightbox .lightbox-content').attr('tabindex', '-1')[0];
    await openMenu(4); down(B(4)); box6.focus({ preventScroll: true }); var o6 = openMenus(), a6 = document.activeElement === box6; HTMLElement.prototype.click.call(B(4)); await wait(20);
    ok('FR-menu-shut-by-its-button-in-safari', a6 && o6 === 'jfMenu-n4:true/1' && openMenus() === NONE, a6 + ' ' + o6 + ' then ' + openMenus());
    $(box6).removeAttr('tabindex');
    // the list scrolled, the window made smaller: it would stand where its row no longer is
    await openMenu(4); M(4).dispatchEvent(new Event('scroll')); $('#jfShow')[0].dispatchEvent(new Event('scroll')); var o5 = openMenus(); $('#journalFilesBody')[0].dispatchEvent(new Event('scroll')); await wait(20);
    ok('FR-menu-shut-by-a-scroll', o5 === 'jfMenu-n4:true/1' && openMenus() === NONE && at() === 'jf-btn jf-btn-quiet jf-more-btn of 4', openMenus() + ' ' + at());
    await openMenu(4); window.dispatchEvent(new Event('resize')); await wait(20);
    ok('FR-menu-shut-by-a-resize', openMenus() === NONE && at() === 'jf-btn jf-btn-quiet jf-more-btn of 4', openMenus() + ' ' + at());
    // over its button where there is no room under it, all of it in the window
    var last = $('#jfLiveList .jf-file').filter(function () { var r = R(this), q = R($('#journalFilesBody')[0]); return r.bottom <= q.bottom - 2; }).last().attr('data-note-id');
    var spare = window.innerHeight - R(B(last)).bottom;
    await openMenu(last); box = R(M(last)); at0 = R(B(last));
    ok('FR-menu-in-the-window', box.top >= 8 && box.bottom <= window.innerHeight - 7 && (spare > box.height + 11 ? box.top >= at0.bottom : box.bottom <= at0.top) && $(M(last)).find('.jf-mi:visible').get().every(seen), 'row ' + last + ', ' + Math.round(spare) + ' px under it: ' + [box.top, box.bottom].map(Math.round) + ' of ' + [at0.top, at0.bottom].map(Math.round));
    esc1();
    var low = Math.round(R(B(last)).bottom + 60), tall = window.innerHeight; Object.defineProperty(window, 'innerHeight', { value: low, configurable: true });   // a window that ends 60 px under it
    await openMenu(last); box = R(M(last)); at0 = R(B(last)); esc1(); Object.defineProperty(window, 'innerHeight', { value: tall, configurable: true });
    ok('FR-menu-over-its-button', box.height > 70 && at0.top - box.bottom >= 0 && at0.top - box.bottom <= 6 && Math.abs(box.right - at0.right) <= 1, [box.top, box.bottom].map(Math.round) + ' of ' + [at0.top, at0.bottom].map(Math.round));
    var $dlg = $('#journalLightbox .lightbox-content').css('transform', 'translateZ(0)');   // what is fixed stands in that box then, not in the window
    var b3 = B(3), then = null; b3.getBoundingClientRect = function () { if (then === null) then = M(3).style.left + ' ' + M(3).style.top; return HTMLElement.prototype.getBoundingClientRect.call(this); };
    await wait(50); await openMenu(3); delete b3.getBoundingClientRect; box = R(M(3)); at0 = R(B(3)); esc1(); $dlg.css('transform', '');
    ok('FR-menu-out-of-the-way-first', then === '0px 0px', then);   // where it was the last time it can give the dialog a scroll bar: all of it stands 8 px higher then, the button too
    ok('FR-menu-in-a-moved-box', Math.abs(box.right - at0.right) <= 1 && box.top - at0.bottom >= 0 && box.top - at0.bottom <= 6, [box.right, box.top].map(Math.round) + ' of ' + [at0.right, at0.bottom].map(Math.round));
    // main.css gives everything transitions of 0.001 ms where reduced motion is asked for: Firefox then measured the menu where it had been, and put it in the window's corner
    ok('FR-menu-placed-at-once', [M(3), $('#journalFilesBody')[0]].every(function (e) { return getComputedStyle(e).transitionProperty === 'none'; }), [M(3), $('#journalFilesBody')[0]].map(function (e) { return getComputedStyle(e).transitionProperty; }));
    // each choice: the menu is shut first, what it does has the focus
    menu(3, '.jf-det-btn'); await wait(20); var f1 = cls(), o4 = openMenus();
    menu(3, '.jf-nv-btn'); await wait(20); var f2 = cls();
    menu(3, '.jf-det-btn'); await wait(20); var f3 = cls();
    ok('FR-menu-choice-opens-a-form', o4 === NONE && /journal-doc-\w+ of 3$/.test(f1) && /jf-nv-file.* of 3$/.test(f2) && f3 === f1 && item(3).find('.jf-docform').length === 1 && item(3).find('.jf-nvform').length === 1, [f1, f2, f3].join(' / '));
    ok('FR-menu-says-what-is-open', $(M(3)).find('.jf-det-btn').attr('aria-expanded') === 'true' && $(M(3)).find('.jf-nv-btn').attr('aria-expanded') === 'true' && $(M(4)).find('.jf-det-btn').attr('aria-expanded') === 'false');
    press(item(3).find('.jf-nv-cancel')[0]); await wait(20); var c1 = at(); press(item(3).find('.jf-det-cancel')[0]); await wait(20);
    ok('FR-form-shut-back-to-the-menu', c1 === 'jf-btn jf-btn-quiet jf-more-btn of 3' && at() === c1 && !item(3).find('.jf-docform, .jf-nvform').length, c1 + ' / ' + at());
    menu(3, '.jf-hist-btn'); await wait(60); var h1 = its3(), g1 = at(), open1 = item(3).find('.jf-hist').is(':visible');
    menu(3, '.jf-hist-btn'); await wait(60);
    ok('FR-menu-history', open1 && h1 === 'Edit details|New version|Hide history|Hold' && g1 === 'jf-btn jf-btn-quiet jf-more-btn of 3' && its3() === 'Edit details|New version|History|Hold' && !item(3).find('.jf-hist').is(':visible') && at() === g1, h1 + ' ' + g1 + ' then ' + its3() + ' ' + at());
    function its3() { return $(M(3)).find('.jf-mi').not('.jf-m-note').map(function () { return $(this).text(); }).get().join('|'); }
    // what a choice sets going is said, as its menu is shut by then
    S.held = { 103: { at: '2026-12-23 09:00:00', by: 'me', reason: 'Audit' } }; await reload(); S.lat = 200;
    menu(3, '.jf-file-release'); await wait(40); var r1 = line(), r2 = openMenus(); await wait(900); S.lat = 5;
    ok('FR-release-said', /Releasing the hold\u2026/.test(r1 || '') && r2 === NONE && /Released/.test(line() || '') && !S.held[103] && !item(3).find('.jf-held-tag').length, r1 + ' then ' + line());
    // a menu of Deleted files
    view('del'); await openMenu('f9');
    ok('FR-menu-of-a-deleted-file', openMenus() === 'jfMenu-f9:true/1' && its('f9') === 'History|Hold' && onItem() === 'History of jfMenu-f9', openMenus() + ' ' + its('f9'));
    esc1(); menu('f9', '.jf-file-hold'); await wait(20);
    ok('FR-menu-hold-a-deleted-file', at() === 'jf-reason jf-file-reason of f9', at());
    press(row('f9').find('.jf-file-hold-cancel')[0]); view('live'); await wait(20);
}
async function runRedraw() {   // the list is drawn anew under an open menu: a search's answer, somebody's new note
    user('admin');
    await fresh(6, 1); onTop(); await reload();
    await openMenu(3); key('ArrowDown'); var b0 = B(3);
    await reload();
    ok('FR-redraw-menu-stays', B(3) !== b0 && openMenus() === 'jfMenu-n3:true/1' && onItem() === 'New version of jfMenu-n3', (B(3) !== b0) + ' ' + openMenus() + ' ' + onItem());
    var r = R(M(3)), q = R(B(3));
    ok('FR-redraw-menu-in-its-place', Math.abs(r.right - q.right) <= 1 && r.top - q.bottom >= 0 && r.top - q.bottom <= 6, [r.right, r.top].map(Math.round) + ' of ' + [q.right, q.bottom].map(Math.round));
    await wait(400);   // (the shared menu script's own look at new menus)
    key('ArrowDown'); var n1 = onItem(), t = esc1(); await wait(20);
    ok('FR-redraw-menu-works', n1 === 'History of jfMenu-n3' && t === true && openMenus() === NONE && at() === 'jf-btn jf-btn-quiet jf-more-btn of 3', n1 + ' ' + t + ' ' + openMenus() + ' ' + at());
    // its row is gone by then, or its file is no longer the reader's to change
    await openMenu(3); S.notes = S.notes.filter(function (n) { return n.ID !== '3'; }); await reload();
    ok('FR-redraw-row-gone', openMenus() === NONE && !item(3).length && esc1() === false, openMenus());
    await openMenu(4);
    ok('FR-redraw-row-gone-others-work', openMenus() === 'jfMenu-n4:true/1' && onItem() === 'Edit details of jfMenu-n4', openMenus() + ' ' + onItem());
    esc1();
    // the filter leaves its row out while it is open (words typed before, answered now)
    S.lat = 150; type('Doc 5'); press(B(4)); await wait(20); $('#jfFilter')[0].value = 'Doc 5'; await wait(900); S.lat = 5;
    ok('FR-redraw-row-filtered-out', openMenus() === NONE && names().join() === 'Doc 5.pdf' && esc1() === false, openMenus() + ' ' + names().join());
    press($('#jfFilterClear')[0]); await wait(250);
    S.lat = 150; type('Doc'); await openMenu(4); var b4 = B(4); $('#jfFilter')[0].value = 'Doc'; await wait(900); S.lat = 5;
    ok('FR-redraw-by-a-search', B(4) !== b4 && openMenus() === 'jfMenu-n4:true/1' && onItem() === 'Edit details of jfMenu-n4' && esc1() === true && openMenus() === NONE, (B(4) !== b4) + ' ' + openMenus() + ' ' + onItem());
    press($('#jfFilterClear')[0]); await wait(250);
    view('del'); await openMenu('f9'); var b9 = B('f9'); await reload();
    ok('FR-redraw-deleted-menu-stays', B('f9') !== b9 && openMenus() === 'jfMenu-f9:true/1' && onItem() === 'History of jfMenu-f9' && esc1() === true, (B('f9') !== b9) + ' ' + openMenus() + ' ' + onItem());
    view('live');
    // ...and could not be read again: its rows are gone, and the menu with them
    view('del'); await openMenu('f9'); S.fail = function (q) { return q.action === 'files_deleted' ? { status: 500, json: { status: 'error', message: 'No answer.' } } : null; }; await reload(); S.fail = null;
    var e9 = esc1();
    ok('FR-redraw-not-read', openMenus() === NONE && e9 === false && /No answer/.test($('#jfDelWrap').text()), openMenus() + ' ' + e9 + ' ' + $('#jfDelWrap').text());
    press($('#jfDelWrap .jf-again')[0]); await wait(100); view('live');
    // another view, the panel's other tabs, the panel shut
    await openMenu(4); $('#jfView-del').trigger('click'); var o1 = openMenus(); view('live'); var o2 = openMenus();
    await openMenu(4); $('#journalTabBtnNotes').trigger('click'); await wait(20); $('#journalTabBtnFiles').trigger('click'); await wait(60); var o3 = openMenus();
    await openMenu(4); await closePanel(); await openPanel(); await files(); var o4 = openMenus(), e4 = esc1();
    ok('FR-menu-shut-with-its-tab', o1 === NONE && o2 === NONE && o3 === NONE && o4 === NONE && e4 === false, [o1, o2, o3, o4, e4].join(' '));
}
async function runSaid() {   // what is said aloud, and where the keyboard is, when something ends or goes away meanwhile
    user('admin'); await fresh(5, 1); onTop(); await reload();
    var aloud = function () { return $('#jfAnnounce').text(); }, no = function (a, words) { S.fail = function (q) { return q.action === a ? words : null; }; };
    // a history: said once it is there, or that it is not; not when the list is read again
    S.lat = 150; menu(3, '.jf-hist-btn'); await wait(40); var h1 = aloud(); await wait(500); var h2 = aloud();
    no('file_history', { status: 500, json: { status: 'error', message: 'No history now.' } });
    menu(4, '.jf-hist-btn'); await wait(40); var h3 = aloud(); await wait(500); var h4 = aloud(); S.fail = null;
    press(item(4).find('.jf-again')[0]); await wait(500); var h5 = aloud();
    $('#jfAnnounce').text(''); var asked = sent('file_history'); await reload(); await wait(600); var h6 = aloud(); S.lat = 5;
    ok('FR-history-said', h1 === 'Loading its history\u2026' && h2 === 'History shown under the file.' && h3 === h1 && h4 === 'No history now.' && h5 === h2 && h6 === '' && sent('file_history') === asked + 2 && item(3).find('.jf-ev').is(':visible'), [h1, h2, h3, h4, h5, h6].join(' / ') + ' ' + (sent('file_history') - asked));
    // a zip that ends while another view shows: in the panel's line, which is read out - not twice
    await fresh(3, 1, true); var zip = async function (v) { $('#journalStatusLine').text(''); press($('#jfZipBtn')[0]); await wait(30); view(v); await wait(900); var r = [aloud(), line() || '']; view('live'); return r; };
    S.zipLat = 300; var z1 = await zip('del'), z2 = await zip('live');
    S.fetch = function (u, b) { return b.action === 'files_zip' ? wait(300).then(function () { return new Response(JSON.stringify({ status: 'error', message: 'No zip now.' }), { status: 500, headers: { 'Content-Type': 'application/json' } }); }) : null; };
    var z3 = await zip('del'), z4 = await zip('live'); S.fetch = null; S.zipLat = 0;
    ok('FR-zip-end-said-once', !/^Saved/.test(z1[0]) && /^Journal files: Saved /.test(z1[1]) && /^Saved /.test(z2[0]) && !/Saved/.test(z2[1]) && !/No zip/.test(z3[0]) && /^Journal files: No zip now/.test(z3[1]) && /^No zip now/.test(z4[0]) && !/No zip/.test(z4[1]), [z1, z2, z3, z4].map(function (z) { return z[0].slice(0, 24) + ' + ' + z[1].slice(0, 28); }).join(' / '));
    // someone else deletes the file something is being entered for: said, once the tab shows, and the keyboard is not left nowhere
    var leave = function (id) { S.notes = S.notes.filter(function (n) { return n.ID !== String(id); }); return reload(); }, dated = '.jf-docform .journal-doc-date', quiet = function () { $('#journalStatusLine').text(''); }, told = function () { return $('#journalStatusLine').text(); };
    var GONE = function (n) { return '\u201cDoc ' + n + '.pdf\u201d is no longer on a note here: its note was deleted, or made private. What you entered for it was not saved.'; }, dateIt = function (id) { menu(id, '.jf-det-btn'); typeIn('#jfLiveList .jf-file[data-note-id="' + id + '"] ' + dated, '2026-02-03'); };
    await fresh(8, 1); onTop(); await reload(); dateIt(3); item(3).find(dated)[0].focus(); quiet(); await leave(3); var g1 = told(), g2 = at();
    ok('FR-form-of-a-file-gone', g1 === GONE(3) && g2 === 'jfView-live' && !item(3).length, g1 + ' ' + g2);
    menu(4, '.jf-nv-btn'); await wait(20); typeIn('#jfLiveList .jf-file[data-note-id="4"] .jf-nvform .journal-doc-date', '2026-02-03'); $('#jfSort')[0].focus(); quiet(); await leave(4); var g3 = told(), g4 = at();
    ok('FR-form-of-a-file-gone-focus-elsewhere', g3 === GONE(4) && g4 === 'jfSort', g3 + ' ' + g4);
    dateIt(5); quiet(); $('#journalTabBtnNotes').trigger('click'); await leave(5); $('#jfSort').trigger('change'); var g5 = told(); await files(); var g6 = told();   // (a list drawn behind the Notes tab, as by a search's late answer)
    ok('FR-form-of-a-file-gone-said-in-its-tab', g5 === '' && g6 === GONE(5), g5 + ' / ' + g6);
    dateIt(6); S.lat = function (q) { return q.action === 'file_details' ? 400 : 5; }; no('file_details', { status: 404, json: { status: 'error', code: 'gone', message: 'This note was deleted.' } });
    press(item(6).find('.jf-det-save')[0]); await wait(20); quiet(); await leave(6); var g7 = told(); await wait(700); var g8 = told(); S.lat = 5; S.fail = null;
    menu(7, '.jf-det-btn'); await wait(20); quiet(); await leave(7); var g9 = told(), g10 = at();
    ok('FR-form-of-a-file-gone-only-then', g7 === '' && /This note was deleted/.test(g8) && g9 === '' && g10 === 'jfView-live', [g7, g8, g9, g10].join(' / '));   // (on its way: its answer says it; nothing entered: nothing to say)
    // whatever had the focus and is gone after that: its row's menu, else the tab
    item(1).find('.jf-pick')[0].focus(); await leave(1); var p1 = at();
    menu(2, '.jf-file-hold'); await wait(20); var p2 = at(); S.held = { 102: { at: '2026-12-23 09:00:00', by: 'kim', reason: 'Audit' } }; await reload(); var p3 = at(); S.held = {};
    view('del'); row('f9').find('.jf-restore')[0].focus(); S.deleted = []; await reload(); var p4 = at(); view('live');
    ok('FR-focus-never-nowhere', p1 === 'jfView-live' && p2 === 'jf-reason jf-file-reason of 2' && p3 === 'jf-btn jf-btn-quiet jf-more-btn of 2' && p4 === 'jfView-del', [p1, p2, p3, p4].join(' / '));
    // Save, and Add the version, are off until their answer is there and cannot have the focus: refused, they have it again; done, or the file gone, it is on the file's menu, else on the tab
    await fresh(8, 1); onTop(); await reload(); S.lat = function (q) { return /^file_(details|version)$/.test(q.action) ? 120 : 5; };
    var send1 = async function (id) { menu(id, '.jf-nv-btn'); await wait(20); var i = item(id).find('.jf-nv-file')[0], dt = new DataTransfer(); dt.items.add(new File(['x'], 'x.pdf')); i.files = dt.files; $(i).trigger('change'); await wait(10); press(item(id).find('.jf-nv-go')[0]); await wait(30); };
    dateIt(3); no('file_details', { status: 500, json: { status: 'error', message: 'Not now.' } }); press(item(3).find('.jf-det-save')[0]); await wait(30); var b1 = at(); await reload(); await wait(150); var b2 = at();
    S.fail = null; press(item(3).find('.jf-det-save')[0]); await wait(250); var b3 = at();
    no('file_version', { status: 500, json: { status: 'error', message: 'Not now.' } }); await send1(4); await until(function () { return item(4).find('.jf-nvform .jf-err').text(); }); await wait(20); var b4 = at();   // (a file is read before it is sent: that takes what it takes)
    S.fail = null; press(item(4).find('.jf-nv-go')[0]); await until(function () { return !item(4).find('.jf-nvform').length; }); await wait(20); var b5 = at();
    dateIt(5); no('file_details', { status: 404, json: { status: 'error', code: 'gone', message: 'Gone.' } }); press(item(5).find('.jf-det-save')[0]); S.notes = S.notes.filter(function (n) { return n.ID !== '5'; }); await wait(300); var b6 = at();
    S.fail = null; dateIt(6); press(item(6).find('.jf-det-save')[0]); await wait(30); $('#jfSort')[0].focus(); await wait(250); var b7 = at(); S.lat = 5; $('#jfSort')[0].blur(); await reload(); var b8 = at();   // (gone on, and that lost later: not back to a form of long ago)
    ok('FR-focus-after-an-answer', b1 === 'nowhere' && b2 === 'jf-btn jf-det-save of 3' && b3 === 'jf-btn jf-btn-quiet jf-more-btn of 3' && b4 === 'jf-btn jf-nv-go of 4' && b5 === 'jf-btn jf-btn-quiet jf-more-btn of 4' && b6 === 'jfView-live' && b7 === 'jfSort' && b8 === 'jfView-live', [b1, b2, b3, b4, b5, b6, b7, b8].join(' / '));
    // "Clear" while no file shows: Download is off, so the search box; and a list of deleted files that cannot be read again: Load again, or the tab when another view shows
    $('#jfLiveList .jf-pick')[0].click(); type('nothing like it'); await wait(600); press($('.jf-sel-clear')[0]); await wait(20); var c1 = at() + (btn('#jfZipBtn')); type(''); await wait(300); $('#jfLiveList .jf-pick')[0].click(); press($('.jf-sel-clear')[0]); var c2 = at();
    view('del'); $('#jfDelWrap .jf-restore')[0].focus(); no('files_deleted', { net: true }); await reload(); var c3 = at(); S.fail = null; await reload(); view('live'); $('#jfLiveList .jf-pick')[0].focus(); no('files_deleted', { net: true }); await leave(+item(1).attr('data-note-id') ? $('#jfLiveList .jf-file').first().attr('data-note-id') : 0); var c4 = at(); S.fail = null;
    ok('FR-focus-net', c1 === 'jfFilterDownload (off)' && c2 === 'jfZipBtn' && /jf-again/.test(c3) && c4 === 'jfView-live', [c1, c2, c3, c4].join(' / '));
    // Download, then words that leave no file: it goes off under the reader. And a file's open menu stays when only Deleted files could not be read again
    await reload(); $('#jfZipBtn')[0].focus(); $('#jfFilter').val('nothing like it')[0].dispatchEvent(new Event('input', { bubbles: true })); await wait(600); var c6 = at(); type(''); await wait(300);
    $('#jfPickAll')[0].focus(); $('#jfFilter').val('nothing like it')[0].dispatchEvent(new Event('input', { bubbles: true })); await wait(600); var c10 = at(); type(''); await wait(300);
    var id7 = $('#jfLiveList .jf-file').first().attr('data-note-id'); await openMenu(id7); no('files_deleted', { net: true }); await reload(); var c7 = openMenus() + ' ' + onItem(); esc1(); S.fail = null; await reload();
    view('del'); await openMenu('f9'); no('files_deleted', { net: true }); await reload(); var c8 = openMenus() + ' ' + at(); S.fail = null; await reload(); var c9 = openMenus() + ' ' + at(); view('live');   // (c9: read again, it does not open by itself)
    ok('FR-focus-net-off-and-menus', c6 === 'jfFilter' && c10 === 'jfFilter' && c7 === 'jfMenu-n' + id7 + ':true/1 Edit details of jfMenu-n' + id7 && /^\/0 .*jf-again/.test(c8) && c9 === NONE + ' jfView-del', [c6, c10, c7, c8, c9].join(' / '));
    // Two in a row: Deleted files, read again for the first, answers when the second is pressed already. That leaves the second one's place alone - and one that is refused then is not nowhere
    user('admin'); await fresh(8, 3); onTop(); await reload();
    var two = function () { var n = 0; S.lat = function (q) { return q.action === 'files_deleted' ? 90 : q.action === 'file_hold' && ++n > 1 ? 250 : 5; }; };
    var both = async function (blur) { two(); typeIn('#jfHoldReason', 'records'); press($('.jf-report-hold')[0]); await until(function () { return $('.jf-report-release').length; }); await wait(10); if (blur === 'no') no('file_hold', { status: 500, json: { status: 'error', message: 'Not now.' } }); press($('.jf-report-release')[0]); if (blur) document.activeElement.blur(); await wait(700); var x = at(); S.fail = null; return x; };   // (blur: as Chrome does to a button switched off)
    two(); menu(4, '.jf-file-hold'); typeIn('.jf-file-reason', 'audit'); press(item(4).find('.jf-file-hold-go')[0]); await until(function () { return item(4).find('.jf-file-release').length; }); await wait(10); menu(4, '.jf-file-release'); await wait(700); var d1 = at() + ' ' + item(4).find('.jf-menu .jf-file-hold').length;
    view('hold'); var d2 = await both(), d3 = await both(true), d4 = await both('no'); S.lat = 5; await reload();
    // ...nor does a list read again for someone else's note while the button's own answer is still on its way
    var other = async function (bad) { S.lat = function (q) { return q.action === 'file_restore' ? 400 : 5; }; if (bad) no('file_restore', { status: 500, json: { status: 'error', message: 'Not now.' } }); press(row('f10').find('.jf-restore')[0]); document.activeElement.blur(); await wait(20); window.PenumbraJournal.reload(); await wait(700); S.lat = 5; S.fail = null; return at(); };
    view('del'); var ids = $('#jfDelWrap .jf-item').map(function () { return $(this).attr('data-file-id'); }).get().join(), d5 = await other(true), d6 = await other();
    ok('FR-focus-two-in-a-row', d1 === 'jf-btn jf-btn-quiet jf-more-btn of 4 1' && d2 === 'jf-btn jf-report-hold' && d3 === 'jf-btn jf-report-hold' && d4 === 'jf-btn jf-report-release', [d1, d2, d3, d4].join(' / '));
    ok('FR-focus-list-read-meanwhile', ids === '9,10,11' && d5 === 'jf-btn jf-restore of f10' && d6 === 'jf-btn jf-restore of f11', [ids, d5, d6].join(' / '));
    // Released, and the whole report was put on hold meanwhile: neither Hold nor Release is in its menu, so the menu's button it is
    view('live'); S.held = { 104: { at: '2026-12-23 09:00:00', by: 'me', reason: 'Audit' } }; S.hold = null; await reload(); S.fail = function (q) { if (q.action !== 'file_hold') return null; S.hold = { at: '2026-12-23 09:00:00', by: 'kim', reason: 'Records' }; S.held = { 104: 'r' }; return { ok: { status: 'success', message: 'Released.' } }; };
    menu(4, '.jf-file-release'); await wait(200); S.fail = null;
    ok('FR-focus-its-menu-when-neither', at() === 'jf-btn jf-btn-quiet jf-more-btn of 4' && !item(4).find('.jf-file-hold, .jf-file-release').length, at() + ' ' + item(4).find('.jf-mi').length);
    S.hold = null; S.held = {}; user('editor'); await fresh(8, 1); onTop(); await reload();
    // ...but not for one who pressed the mouse on nothing: the focus is theirs to drop
    await reload(); $('#jfLiveList .jf-pick')[0].focus(); down($('.jf-toolbar')[0]); document.activeElement.blur(); await reload(); var c5 = at(); $('#jfSort')[0].focus(); $('#journalTabBtnNotes')[0].focus(); document.activeElement.blur(); await reload();
    ok('FR-focus-dropped-stays-so', c5 === 'nowhere' && at() === 'nowhere', c5 + ' / ' + at());
    // the types' own button keeps the focus as the list is read again
    view('set'); var t1 = $('#jfSetWrap .jf-set-open')[0]; t1.focus(); await reload(); var t2 = $('#jfSetWrap .jf-set-open')[0];
    ok('FR-types-button-keeps-the-focus', t2 !== t1 && document.activeElement === t2, (t2 !== t1) + ' ' + at()); view('live');
}
async function runViews() {
    user('admin');
    await fresh(3, 2);
    ok('FR-views', views() === 'On notes 3* | Deleted files 2 | Document types | Hold' && pane() === 'jfLivePane', views() + ' ' + pane());
    ok('FR-views-roles', $('.jf-views').attr('role') === 'tablist' && $('.jf-view').get().every(function (b) { var p = document.getElementById(b.getAttribute('aria-controls')); return b.getAttribute('role') === 'tab' && p && p.getAttribute('role') === 'tabpanel' && p.getAttribute('aria-labelledby') === b.id; }));
    var went = [];
    $('#jfView-live')[0].focus();
    ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End'].forEach(function (k) { var p = key(k); went.push(at() + ':' + pane() + (p ? '' : ' (not taken)')); });
    ok('FR-views-keys', went.join('|') === 'jfView-del:jfDelWrap|jfView-set:jfSetWrap|jfView-hold:jfHoldWrap|jfView-live:jfLivePane|jfView-hold:jfHoldWrap|jfView-live:jfLivePane|jfView-hold:jfHoldWrap', went.join('|'));
    ok('FR-views-other-keys', key('a') === false && key('Tab') === false && key('ArrowDown') === false && pane() === 'jfHoldWrap');
    // they stand still from view to view, with no hold on as well; the ring of the one with the focus is whole (the scroll box ends beside the first and over them all)
    var tops = [], cuts = [], inn = R($('#journalFilesBody')[0]), $now = $('<style>* { transition: none !important; }</style>').appendTo('head');   // (Firefox reads the first moment of a transition, however short)
    ['live', 'del', 'set', 'hold'].forEach(function (v) {
        view(v); var b = $('#jfView-' + v)[0]; b.blur(); b.focus({ preventScroll: true, focusVisible: true });
        var r = R(b), c = getComputedStyle(b), o = parseFloat(c.outlineWidth) + parseFloat(c.outlineOffset); tops.push(Math.round(r.top * 10) / 10);
        if (c.outlineStyle === 'none' || !(parseFloat(c.outlineWidth) >= 2) || r.left - o < inn.left - 0.1 || r.top - o < inn.top - 0.1) cuts.push(v + ': ' + c.outline + ' ' + c.outlineOffset + ' ' + [r.left - inn.left, r.top - inn.top].map(Math.round));
        $('#journalFilesBody > [role="tabpanel"]:visible, .jf-toolbar:visible').find('button, a[href], input, select, textarea').filter(':visible:enabled').each(function () {   // ...and of whatever begins at its left edge
            this.focus({ preventScroll: true, focusVisible: true }); if (document.activeElement !== this) return;
            var q = R(this), s = getComputedStyle(this), w = s.outlineStyle === 'none' ? 0 : parseFloat(s.outlineWidth) + parseFloat(s.outlineOffset);
            if (q.left - w < inn.left - 0.1 || q.right + w > inn.right + 0.1) cuts.push(v + ': ' + (this.id || this.className) + ' ' + [q.left - inn.left, inn.right - q.right].map(Math.round));
        });
    });
    ok('FR-views-stand-still', Math.max.apply(null, tops) - Math.min.apply(null, tops) < 0.6, tops.join());
    var bc = document.body.className, $two = $('<table class="jf-types">').appendTo('#jfSetWrap').add($('<table>').appendTo('body'));   // (one where the form has it; any other table has the app's shadow)
    var shade = ['', 'theme-dark-blue is-dark', 'theme-graphite-brass is-dark', 'theme-wolfpack-dark is-dark'].map(function (c) { document.body.className = c; return $two.map(function () { return getComputedStyle(this).boxShadow; }).get(); });
    document.body.className = bc; $two.remove();
    ok('FR-types-no-shadow', shade.every(function (s) { return s[0] === 'none' && s[1] !== 'none'; }), shade.join(' / '));
    $now.remove();
    ok('FR-views-ring', !cuts.length, cuts.join(' / '));
    // the panel's own tabs, too
    $('#journalTabBtnFiles')[0].focus(); key('ArrowLeft'); var a1 = at(); key('ArrowRight'); await wait(30);
    ok('FR-panel-tabs-keys', a1 !== 'journalTabBtnFiles' && /^journalTabBtn/.test(a1) && at() === 'journalTabBtnFiles' && pane() === 'jfHoldWrap', a1 + ' / ' + at() + ' ' + pane());
    // a reader has two of them, and no more keys than tabs
    user('reader'); await fresh(3, 2); $('#jfView-live')[0].focus(); key('ArrowLeft'); var a2 = at(); key('ArrowLeft');
    ok('FR-views-of-a-reader', views() === 'On notes 3* | Deleted files 2' && a2 === 'jfView-del' && at() === 'jfView-live', views() + ' ' + a2 + ' ' + at());
    // the first one shown: the files on notes, also with deleted ones only: (2026-12-26, addfiles) files are added there
    user('admin'); await fresh(0, 2); var v1 = views(); await fresh(0, 0); var v2 = views(); await fresh(2, 0); var v3 = views();
    ok('FR-first-view', v1 === 'On notes* | Deleted files 2 | Document types | Hold' && v2 === 'On notes* | Deleted files | Document types | Hold' && v3 === 'On notes 2* | Deleted files | Document types | Hold', [v1, v2, v3].join(' / '));
    // the reader's view stays as the list is read again, and what it was left with
    await fresh(40, 2); var body = $('#journalFilesBody')[0], dlg = $('#journalLightbox .lightbox-content')[0], tall = R(dlg).height, tabsAt = R($('.jf-views')[0]).top;
    body.scrollTop = 300; var place = body.scrollTop; menu(9, '.jf-det-btn'); await wait(20); body.scrollTop = place; typeIn(item(9).find('.journal-doc-date')[0] ? '#jfLiveList .jf-file[data-note-id="9"] .journal-doc-date' : '#jfFilter', '2026-02-03');
    var hs = [];
    for (var i = 0; i < 3; i++) ['del', 'set', 'hold', 'live'].forEach(function (v) { $('#jfView-' + v).trigger('click'); hs.push(Math.round(R(dlg).height)); });
    ok('FR-view-keeps-its-place', place > 200 && body.scrollTop === place && item(9).find('.journal-doc-date').day() === '2026-02-03', place + ' then ' + body.scrollTop + ', ' + item(9).find('.journal-doc-date').day());
    ok('FR-dialog-keeps-its-height', Math.min.apply(null, hs) >= tall - 1 && Math.max.apply(null, hs) <= tall + 1, Math.round(tall) + ': ' + hs.join());
    view('del'); await reload();
    ok('FR-view-over-a-reload', pane() === 'jfDelWrap' && /Deleted files 2\*/.test(views()), views());
    view('hold'); user('editor'); await reload();
    ok('FR-view-taken-away', pane() === 'jfLivePane' && views() === 'On notes 40* | Deleted files 2 | Document types', views() + ' ' + pane());
    // the whole of what is picked and how big stands beside the tabs of the files on notes only
    user('admin'); await fresh(3, 2); var s1 = words('#jfSum'); press(item(2).find('.jf-pick')[0]); item(2).find('.jf-pick').trigger('change'); await wait(20); var s2 = $('#jfLiveCount:visible').text() + $('#jfSelSum:visible').text() + '|' + $('.jf-sel-clear:visible').text(), top2 = R($('#jfLiveList')[0]).top; view('del'); var s3 = words('#jfSum'); view('live');
    press($('.jf-sel-clear')[0]); await wait(20);
    ok('FR-sum', s1 === '2.9 KB| in all' && s2 === '1 selected \u00b7 1000 B|Clear' && s3 === '' && words('#jfSum') === '2.9 KB| in all' && Math.abs(R($('#jfLiveList')[0]).top - top2) < 0.6, [s1, s2, s3, words('#jfSum')].join(' / '));
    ok('FR-clear-named', $('.jf-sel-clear').attr('aria-label') === 'Clear the selection' && $('.jf-sel-clear').text() === 'Clear', $('.jf-sel-clear').attr('aria-label'));
    // a report on hold: one line over every view but its own, which says it whole
    S.hold = { at: '2026-12-23 09:00:00', by: 'lee', reason: 'Records request 2026-44' }; await reload();
    var l1 = vis('#jfHoldTop'); view('del'); var l2 = vis('#jfHoldTop'); press($('.jf-hold-go')[0]); await wait(20);
    ok('FR-hold-line', /^On holdThis report's files, since [^,]+(, \d+)?, by lee: Records request 2026-44Details$/.test(l1) && l2 === l1 && vis('#jfHoldTop') === null && pane() === 'jfHoldWrap' && at() === 'jfView-hold' && /Records request 2026-44/.test(vis('#jfHoldWrap')), l1 + ' / ' + vis('#jfHoldTop') + ' ' + pane() + ' ' + at());
    ok('FR-hold-line-one-line', (function () { view('live'); return R($('#jfHoldTop .jf-holdline')[0]).height < 40; })(), R($('#jfHoldTop .jf-holdline')[0]).height);
    S.hold = null; await reload();
    ok('FR-hold-line-gone', !vis('#jfHoldTop') && R($('#jfHoldTop')[0]).height === 0, vis('#jfHoldTop') + ' ' + R($('#jfHoldTop')[0]).height);
}
async function runFilter() {
    user('admin'); S.textOn = true; S.words = { 102: 'the zebra crossing' }; S.text = {};
    await fresh(8, 0, true);
    var frame = $('#jfFilter').closest('.jhist-filter-search')[0], look = function () { var c = getComputedStyle(frame); return [c.outlineStyle + c.outlineWidth + c.outlineColor, c.boxShadow, c.borderColor].join(' '); };
    var tall0 = R($('#journalLightbox .lightbox-content')[0]).height;
    $('#jfSort')[0].focus(); var plain = look(), h0 = R(frame).height, top0 = R($('#jfLiveList')[0]).top; $('#jfFilter')[0].focus(); var ring = look();
    ok('FR-filter-frame-shows-the-focus', plain !== ring, plain + ' -> ' + ring);
    ok('FR-filter-quiet', $('#jfFound').text() === '' && !$('#jfFilterClear').is(':visible'), $('#jfFound').text());
    S.lat = 200; type('zebra'); await wait(500); var f1 = $('#jfFound').text(), top1 = R($('#jfLiveList')[0]).top; await wait(600);
    ok('FR-filter-searching', f1 === 'Searching\u2026' && Math.abs(top1 - top0) < 0.6 && Math.abs(R(frame).height - h0) < 0.6, f1 + ' list ' + (top1 - top0) + ' px');
    ok('FR-filter-dialog-height', Math.abs(R($('#journalLightbox .lightbox-content')[0]).height - tall0) < 0.6, R($('#journalLightbox .lightbox-content')[0]).height + ' of ' + tall0);
    ok('FR-filter-found', $('#jfFound').text() === '1 of 8' && names().join() === 'Doc 2.pdf' && $('#jfFilterClear').is(':visible') && inFrame('#jfFound') && inFrame('#jfFilterClear'), $('#jfFound').text() + ' ' + names().join());
    function inFrame(s) { var a = R($(s)[0]), b = R(frame); return a.left >= b.left && a.right <= b.right && a.top >= b.top && a.bottom <= b.bottom && R($('#jfFilter')[0]).right <= R($('#jfFound')[0]).left + 0.6; }
    S.lat = 5; press($('#jfFilterClear')[0]); await wait(250);
    ok('FR-filter-cleared', $('#jfFilter').val() === '' && $('#jfFound').text() === '' && names().length === 8 && at() === 'jfFilter' && !$('#jfFilterClear').is(':visible'), at() + ' ' + names().length);
    // Escape: only in the box, and only with words in it
    type('Doc 3'); await wait(400); var one = names().length; press(item(3).find('.jf-pick')[0]); var elsewhere = esc1(); $('#jfFilter')[0].focus(); var there = esc1(); await wait(250);
    ok('FR-filter-escape', one === 1 && elsewhere === false && there === true && names().length === 8 && at() === 'jfFilter' && esc1() === false, one + ' ' + elsewhere + ' ' + there + ' ' + names().length);
    $('.jf-sel-clear').trigger('click');
    S.meta = { 102: { v: 1, e: '2020-01-01' } }; await closePanel(); await openPanel(); await files(); var tall1 = R($('#journalLightbox .lightbox-content')[0]).height;   // (opened anew: a height kept before is gone)
    $('#jfShow').val('x:expired').trigger('change'); await wait(20);
    ok('FR-show-found', names().join() === 'Doc 2.pdf' && $('#jfFound').text() === '1 of 8' && Math.abs(R($('#journalLightbox .lightbox-content')[0]).height - tall1) < 0.6, names().join() + ' ' + $('#jfFound').text() + ' ' + R($('#journalLightbox .lightbox-content')[0]).height + ' of ' + tall1);
    $('#jfShow').val('').trigger('change'); S.meta = {}; await reload();
    // Download is as wide whatever it says (a tick or a word moved the boxes beside it)
    var w = [], b = $('#jfZipBtn')[0], left = [];
    var take = function () { w.push(b.textContent + ' ' + Math.round(R(b).width * 10) / 10); left.push(Math.round(R(b).left * 10) / 10); };
    take(); item(1).find('.jf-pick').prop('checked', true).trigger('change'); take(); $('#jfPickAll').prop('checked', true).trigger('change'); take(); $('.jf-sel-clear').trigger('click');
    type('Doc 3'); await wait(400); take(); type('zzz'); await wait(400); take(); press($('#jfFilterClear')[0]); await wait(250);
    S.zipLat = 400; $('#jfZipBtn').trigger('click'); await wait(30); take(); await wait(900); S.zipLat = 0;
    var wide = w.map(function (x) { return +x.split(' ').pop(); });
    ok('FR-zip-button-one-width', w.length === 6 && w[5].indexOf('Downloading\u2026') === 0 && Math.max.apply(null, wide) - Math.min.apply(null, wide) < 0.6 && Math.max.apply(null, left) - Math.min.apply(null, left) < 0.6, w.join(' | ') + ' at ' + left.join());
}
async function runSizes() {   // Compact and Easy Read (css/density.css) zoom the dialog: what is measured is in the screen's pixels, a style's lengths are in the dialog's
    user('admin');
    for (var d of ['density-compact', 'density-easy-read']) {
        document.body.classList.add(d); await fresh(30, 2); onTop(); await reload();
        var zoom = window.pnbZoomOf($('#journalFilesBody')[0]), tall = window.innerHeight, dlg = $('#journalLightbox .lightbox-content')[0], nm = d.slice(8);
        var low = function (v) { Object.defineProperty(window, 'innerHeight', { value: v, configurable: true }); };
        var stands = async function () { await openMenu(3); var m = R(M(3)), b = R(B(3)), all = $(M(3)).find('.jf-mi:visible').get().every(seen); esc1(); return { right: Math.round(m.right - b.right), under: Math.round(m.top - b.bottom), over: Math.round(b.top - m.bottom), top: Math.round(m.top), bottom: Math.round(m.bottom), all: all }; };
        var a = await stands();
        ok('FR-size-menu-' + nm, zoom !== 1 && Math.abs(a.right) <= 1 && a.under >= 0 && a.under <= 6 && a.all, zoom + ' ' + JSON.stringify(a));
        low(Math.round(R(B(3)).bottom + 60)); a = await stands(); low(tall);
        ok('FR-size-menu-over-its-button-' + nm, Math.abs(a.right) <= 1 && a.over >= 0 && a.over <= 6, JSON.stringify(a));
        low(90); a = await stands(); low(tall);   // lower than the menu: it scrolls in itself
        ok('FR-size-menu-in-a-low-window-' + nm, a.top >= 7 && a.bottom <= 83, JSON.stringify(a));
        var h0 = R(dlg).height; type('Doc 3'); await wait(400); var h1 = R(dlg).height, n1 = names().length; press($('#jfFilterClear')[0]); await wait(250); view('hold'); var h2 = R(dlg).height; view('live');
        ok('FR-size-height-' + nm, n1 === 1 && Math.abs(h1 - h0) <= 1 && Math.abs(h2 - h0) <= 1, [h0, h1, h2].map(Math.round) + ' ' + n1);
        document.body.classList.remove(d);
    }
}
// a colour as it is seen: over what stands under it, and how much two of them differ (WCAG)
function rgba(s) { var m = (s.match(/[\d.]+/g) || []).map(Number), k = /^color\(srgb/.test(s) ? 255 : 1; return [m[0] * k, m[1] * k, m[2] * k, m.length > 3 ? m[3] : 1]; }
function under(el) { var c = [255, 255, 255], L = []; for (; el; el = el.parentElement) { var b = rgba(getComputedStyle(el).backgroundColor); if (b[3] > 0) L.push(b); if (b[3] === 1) break; } while (L.length) { var x = L.pop(); c = c.map(function (v, i) { return v * (1 - x[3]) + x[i] * x[3]; }); } return c; }
function lum(c) { var f = c.slice(0, 3).map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; }
function reads(el) { var a = lum(rgba(getComputedStyle(el).color)), b = lum(under(el)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); }
async function runTips() {   // the last: from here on the app's own tooltip is there. It opens for what has the focus, too
    window.tipsOn();
    user('admin'); S.textOn = false; await fresh(8, 2);
    var tips = function () { return $('.ui-tooltip:visible').map(function () { return $(this).text(); }).get().join(' | '); }, said = [];
    $('#jfSort')[0].focus(); await wait(900);
    $('#jfFilter')[0].focus(); await wait(900); said.push(tips()); type('Doc 5'); await wait(900); said.push(tips());
    await openMenu(5); await wait(900); said.push(tips()); esc1(); await wait(900); said.push(at() + ' ' + tips());
    ok('FR-no-tip-over-the-list', said.join('/') === '//' + '/jf-btn jf-btn-quiet jf-more-btn of 5 ', said.join(' / '));
    var g = $('#jfFilterTip svg')[0]; g.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, clientX: R(g).left + 3, clientY: R(g).top + 3 })); await wait(900);
    ok('FR-tip-on-the-magnifier', /^Finds a file by its name, type or note, the person, the row\. Words in quotes/.test(tips()) && R($('#jfFilterTip')[0]).width > 0, tips());
    g.dispatchEvent(new MouseEvent('mouseout', { bubbles: true })); $('#jfFilterTip').trigger('mouseleave'); await wait(400); S.textOn = true; await reload();
    ok('FR-tip-with-the-words-inside', /the row, or words inside the file\. Words in quotes/.test($('#jfFilterTip').attr('title')) && !tips(), $('#jfFilterTip').attr('title') + ' ' + tips());
    press(item(5).find('.jf-show-note')[0]); await wait(900); var f5 = document.activeElement;
    ok('FR-show-note-without-a-tip', $(f5).is('.journal-note[data-note-id="5"] .journal-attach-chip') && /^Download Doc 5/.test(f5.title) && !tips(), at() + ' ' + f5.title + ' / ' + tips());
}
async function runRows() {
    user('admin'); S.types = [{ name: 'Certificate', group: 'HR', months: 12 }];
    await fresh(5, 1);
    var LONG = 'IACUC_24-118_Continuing_Review_Annual_Report_with_all_attachments_signed_by_everyone_FINAL_v7_(2)_scanned_2026-12-01_and_a_long_tail_after_it_that_goes_on_for_a_good_while.pdf';
    S.types = [{ name: 'Certificate', group: 'HR', months: 12 }];
    $.extend(S.notes[1], { CREATED_BY: 'kdoe', AUTHOR_NAME: 'Kim Doe', ATTACH_NAME: LONG, NOTE_TEXT: 'Words of a note. '.repeat(40) });
    $.extend(S.notes[2], { CREATED_BY: 'kim', AUTHOR_NAME: '', IS_PRIVATE: '1', NOTE_TEXT: 'x'.repeat(198) + '\ud83d\ude00\ud83d\ude00 end' });
    $.extend(S.notes[3], { PARENT_ID: '2', CREATED_BY: 'lee', AUTHOR_NAME: 'Lee Park', NOTE_TEXT: '' });
    S.meta = { 102: { v: 3, up: 'LEE', at: '2026-12-20 10:00:00', up1: 'kdoe', t: 'Certificate', g: 'HR', d: '2026-01-02', e: '2020-01-01', k: '9999-12-31', vs: [{ id: 1, v: 2, name: 'b.pdf', size: 2, by: 'lee', at: '2026-12-15 10:00:00' }, { id: 2, v: 1, name: 'a.pdf', size: 2, by: 'lee', at: '2026-12-12 10:00:00' }] } };
    S.held = { 102: { at: '2026-12-23 09:00:00', by: 'me', reason: 'Audit of the 2025 budget, ' + 'and what came with it '.repeat(12) } };
    await reload();
    var lines = $('#jfLiveList .jf-file').map(function () { var c = $(this).find('.jf-chipline')[0], m = $(this).find('.jf-meta')[0]; return [this.getAttribute('data-note-id'), Math.round(R(c).height), Math.round(R(m).height), Math.round(R(this).height)].join(':'); }).get();
    ok('FR-row-two-lines', $('#jfLiveList .jf-file').length === 5 && lines.every(function (x, i) { var p = x.split(':'); return p[0] === '2' || (+p[1] <= 32 && +p[2] <= 24 && +p[3] <= 66); }), lines.join(' '));
    var c2 = item(2).find('.jf-chipline')[0], acts = item(2).find('.jf-actions')[0], nm = item(2).find('.journal-attach-name')[0];
    ok('FR-row-long-name', nm.scrollWidth > nm.clientWidth && R(c2).height <= 32 && $(c2).find('.jf-badge').length === 3 && $(c2).children().get().every(function (x) { return R(x).right <= R(acts).left + 1; }) && $('#journalFilesBody')[0].scrollWidth <= $('#journalFilesBody')[0].clientWidth, R(c2).height + ' ' + $(c2).find('.jf-badge').length + ' badges');
    // a narrow list: the name keeps 220 px, the badges go on under it; there and in a wide one it is no wider than its words
    var nameOf = function (id) { var c = item(id).find('.jf-chipline')[0], a = $(c).children()[0], g = $(c).find('.jf-badge').get(); return { name: Math.round(R(a).width), room: Math.round(R(c).width), under: g.filter(function (x) { return R(x).top >= R(a).bottom - 1; }).length, of: g.length, high: Math.round(R(c).height), whole: $(a).find('.journal-attach-name')[0].scrollWidth <= $(a).find('.journal-attach-name')[0].clientWidth, in: g.every(function (x) { return R(x).right <= R(c).right + 1; }) }; };
    var wide1 = nameOf(1), wide2 = nameOf(2); $('#journalFilesBody').css('width', '520px'); var nar1 = nameOf(1), nar2 = nameOf(2); $('#journalFilesBody').css('width', '');
    ok('FR-row-name-keeps-its-room', wide2.under === 0 && nar2.name >= 220 && nar2.under >= 1 && nar2.in && nar2.high <= 54 && wide1.whole && nar1.whole && wide1.name === nar1.name && wide1.name < 150, JSON.stringify([wide1, wide2, nar1, nar2]));
    var by = function (id) { return item(id).find('.jf-by').text(); };
    ok('FR-row-people', by(1) === 'You \u00b7 Dec 11, 2026' && by(2) === 'Lee Park \u00b7 Dec 20, 2026' && item(2).find('.jf-by').attr('title').split('\n')[1].indexOf('The first by Kim Doe, ') === 0 && by(3) === 'kim \u00b7 Dec 13, 2026' && by(4) === 'Lee Park \u00b7 Dec 14, 2026', [by(1), by(2), by(3), by(4)].join(' / '));
    // the day a file expires stands in its row, not in a tip alone (a finger and the keys open none): among the facts, or in its badge once it is past
    var day = function (k) { var d = new Date(); d.setDate(d.getDate() + k); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }, said = function (s) { return new Date(s + 'T12:00:00').toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' }); };
    var meta0 = clone(S.meta); $.extend(S.meta, { 101: { v: 1, e: day(12) }, 103: { v: 1, e: day(90) }, 104: { v: 1, e: day(-1) } }); await reload();
    var exp = [1, 3, 4].map(function (id) { return item(id).find('.jf-badge.jf-exp').text() + ':' + (item(id).find('.jf-facts').text().match(/expires [^\u00b7]+/) || [''])[0].trim(); });
    ok('FR-row-day-it-expires', exp.join('|') === 'Expires in 12 days:expires ' + said(day(12)) + '|:expires ' + said(day(90)) + '|Expired yesterday:', exp.join('|'));
    S.meta = meta0; await reload();
    // the dot before the note's words: beside the facts, and out of the row (cut off) when they begin a line of their own; a long row link takes no more than it shows
    $.extend(S.notes[4], { SCOPE: 'row', ROW_KEY: 'k1', ROW_SNAPSHOT: JSON.stringify({ ID: '100245', Title: 'Protocol 24-118 with a long title that goes on and on', PI: 'Doe, Kim' }), NOTE_TEXT: 'Words of it' }); await reload();
    var dot = function (id) { var s = item(id).find('.jf-snip')[0], f = item(id).find('.jf-facts')[0], m = item(id).find('.jf-meta')[0], lk = item(id).find('.journal-note-rowref')[0]; b = getComputedStyle(s, '::before'), one = $('<span style="position:absolute;white-space:pre"> \u00b7 </span>').appendTo(m), w = R(one[0]).width; one.remove();
        return { wraps: R(s).top >= R(f).bottom - 2, out: Math.round(R(m).left - R(s).left), gap: +(R(s).left - (lk ? R(lk).right : R(f).right)).toFixed(1), w: +w.toFixed(1), own: +(parseFloat(b.width) + 2).toFixed(1), left: b.transform, at: b.position + ' ' + getComputedStyle(s).position + ' ' + getComputedStyle(m).position, char: b.content.indexOf('\u00b7') === 2, cut: getComputedStyle(m).clipPath }; };
    // as wide as the dots between the facts and a pixel on each side, in a typewriter font too (Terminal, Matrix); drawn left of the words
    var same = function (d) { return !d.wraps && Math.abs(d.gap - d.w - 2) <= 1.2 && Math.abs(d.own - d.w - 2) <= 0.6 && new RegExp('^matrix\\(1, 0, 0, 1, -' + Math.floor(d.own)).test(d.left) && d.at === 'absolute static relative' && d.char; };
    var d5 = dot(5), $f = $('#journalFilesBody'); $f.css('font-family', 'Consolas, monospace'); var t5 = dot(5); $f.css('width', '430px'); var tn = dot(5); $f.css('font-family', ''); var n5 = dot(5); $f.css('width', '');
    ok('FR-row-dot', same(d5) && same(t5) && t5.w > d5.w + 3 && [n5, tn].every(function (d) { return d.wraps && d.out === 0 && /inset\(.*-4px\)/.test(d.cut); }), JSON.stringify([d5, t5, n5, tn]));
    var sn = item(3).find('.jf-snip').text(), tip = item(2).find('.jf-snip').attr('title');
    ok('FR-row-words-cut', !/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/.test(sn) && /\u2026\u201d$/.test(sn) && tip.length <= 601 && !item(4).find('.jf-snip').length, sn.slice(-6) + ' ' + tip.length);
    ok('FR-row-names-differ', $('.jf-show-note').not('.jf-m-note').map(function () { return this.getAttribute('aria-label') || $(this).text(); }).get().sort().join('|') === ['Show note of Doc 1.pdf', 'Show note of Doc 3.pdf', 'Show note of Doc 4.pdf', 'Show note of Doc 5.pdf', 'Show note of ' + LONG].sort().join('|')
        && $('.jf-restore').attr('aria-label') === 'Restore Old 0.pdf', $('.jf-show-note').eq(0).attr('aria-label') + ' ' + $('.jf-restore').attr('aria-label'));
    // the note itself, from the row's own button
    press(item(5).find('.jf-actions > .jf-show-note')[0]); await wait(60);
    ok('FR-show-note', $('#journalTabNotes').is(':visible') && $('#journalNotesList .journal-note[data-note-id="5"]').is(':visible'));
    await files();
    // a deleted file's note without words: whose it was stands in the facts, when in its tip; a name just said is not said again
    var noteOf = function (o) { return $.extend({ scope: 'report', text: '', author: 'kdoe', author_name: 'Kim Doe', created_at: '2026-12-12 10:00:00', reply: false }, o); };
    var was = S.deleted[0], some = [noteOf({}), noteOf({ scope: 'row' }), noteOf({ author: 'me', author_name: 'Me Myself' }), noteOf({ reply: true }), noteOf({ text: 'Its words', scope: 'row' }), noteOf({ text: 'Its words' }), noteOf({ author: 'lee', author_name: 'Lee Park' }), noteOf({ text: 'Its words', reply: true }), noteOf({ text: 'Its words', reply: true, scope: 'row' })];
    S.deleted = some.map(function (n, i) { return { note: was.note, row: $.extend({}, was.row, { file_id: 900 + i, note: n, uploaded_by: i === 0 || i === 6 ? 'KDOE' : 'me' }) }; }); await reload(); view('del');
    var fact = some.map(function (n, i) { return row('f' + (900 + i)).find('.jf-facts').text().split(' \u00b7 ').slice(2).join(' \u00b7 '); }), tip2 = some.map(function (n, i) { return row('f' + (900 + i)).find('.jf-meta [title*=" by "]').map(function () { return this.title; }).get().join('+'); });
    ok('FR-row-deleted-whose-note', fact.join('|') === 'added by Kim Doe|note on a row by Kim Doe|note by you|reply by Kim Doe|note on a row||added by Kim Doe \u00b7 note by Lee Park|in a reply|reply on a row' && tip2.every(function (x, i) { return /(Note|Reply) by (Kim Doe|Me Myself|Lee Park), .*2026/.test(x); }), fact.join('|') + ' // ' + tip2.join(' | '));
    view('live');
    // the small text of a ticked row and of one with the focus, in the dark themes that have the least to spare
    var least = 99, low4 = [], names4 = '.jf-by, .jf-facts, .jf-snip, .journal-attach-size', was4 = document.body.className, $still = $('<style>* { transition: none !important; }</style>').appendTo('head');   // (a colour that is on its way is read as the one before)
    [['terminal', '#271f17', '#e8c88a', '#a8865a', '#ff9e1b'], ['matrix', '#0b1f0c', '#58f570', '#3da24c', '#00ff41']].forEach(function (c) {   // (their colours as main.js's table has them)
        var th = c[0]; document.body.className = 'is-dark'; $('#journalLightbox .lightbox-content')[0].style.cssText = '--bg-surface:' + c[1] + ';--text-main:' + c[2] + ';--text-muted:' + c[3] + ';--brand-primary:' + c[4] + ';background:' + c[1]; var $r = item(3).addClass('is-picked');
        [$r, item(4)].forEach(function ($x, i) { if (i) $x.find('.jf-pick')[0].focus(); $x.find(names4).filter(':visible').each(function () { var q = reads(this); least = Math.min(least, q); if (!(q >= 4.5)) low4.push(th + ' ' + (i ? 'focus' : 'ticked') + ' ' + this.className + ' ' + q.toFixed(2)); }); });
        $r.removeClass('is-picked');
    });
    document.body.className = was4; $still.remove(); $('#journalLightbox .lightbox-content').removeAttr('style');
    ok('FR-dark-rows-read', !low4.length && least < 5 && item(3).find(names4).length >= 3, least.toFixed(2) + ' ' + low4.join(' / '));   // (nothing near it: the themes were not read)
    // who may do nothing with a file has no menu for it (on a phone neither: its own button stays)
    user('reader'); S.meta = { 102: { v: 1, t: 'Certificate', g: 'HR' } }; S.held = {}; await reload();
    ok('FR-row-without-a-menu', !B(2) && !B(4) && item(2).find('.jf-actions > button').length === 1 && its5() === 'Edit details|New version', its5());
    function its5() { return $(M(5)).find('.jf-mi').not('.jf-m-note').map(function () { return $(this).text(); }).get().join('|'); }
    var f = $('<iframe style="width:375px;height:700px;border:0">').appendTo('body')[0], doc = f.contentDocument, w = function (el) { return R(el).width > 0; };
    doc.open(); doc.write('<!DOCTYPE html><html><head>' + $('head style').map(function () { return this.outerHTML; }).get().join('') + '<style>* { transition: none !important; }</style></head><body>' + $('#journalLightbox')[0].outerHTML + '</body></html>'); doc.close(); await wait(100);
    var $p = function (id) { return $(doc).find('#jfLiveList .jf-file[data-note-id="' + id + '"]'); }; $p(5).find('.jf-menu').prop('hidden', false);
    ok('FR-phone-show-note', w($p(2).find('.jf-actions > .jf-show-note')[0]) && !w($p(5).find('.jf-actions > .jf-show-note')[0]) && w($p(5).find('.jf-menu .jf-m-note')[0]) && w($p(5).find('.jf-more-btn')[0]) && $(M(5)).find('.jf-m-note').length === 1 && !(function () { press(B(5)); var x = w($(M(5)).find('.jf-m-note')[0]); esc1(); return x; })(), 'without a menu ' + w($p(2).find('.jf-actions > .jf-show-note')[0]) + ', with one ' + w($p(5).find('.jf-actions > .jf-show-note')[0]) + ' ' + w($p(5).find('.jf-menu .jf-m-note')[0]));
    var size = async function (w) { f.style.width = w + 'px'; for (var i = 0; i < 40 && f.contentWindow.innerWidth !== w; i++) await wait(50); await wait(300); };   // (a frame out of sight is laid out late in Firefox)
    await size(560);   // a short name with a small badge and room beside it: as the others
    var nm3 = $p(3).find('.jf-chipline')[0], bg3 = $(nm3).find('.jf-badge')[0], low3 = bg3 && R(bg3).top >= R($(nm3).children()[0]).bottom - 1; await size(375);
    var nm5 = $p(2).find('.jf-chipline')[0], ch5 = $(nm5).children()[0], bg5 = $(nm5).find('.jf-badge')[0];
    ok('FR-phone-name', bg5 && R(ch5).width >= R(nm5).width - 1 && R(bg5).top >= R(ch5).bottom - 1 && low3 && $(doc).find('#journalFilesBody')[0].scrollWidth <= $(doc).find('#journalFilesBody')[0].clientWidth, bg5 ? R(ch5).width + ' of ' + R(nm5).width + ', the badge at ' + R(bg5).top + ' under ' + R(ch5).bottom : 'no badge');
    ok('FR-phone-touch', $(doc).find('#journalFilesBody .jf-more-btn, #journalFilesBody .jf-view:visible, #journalFilesBody #jfZipBtn').get().filter(w).every(function (x) { return R(x).height >= 24 && R(x).width >= 24; }), $(doc).find('#journalFilesBody .jf-more-btn').get().slice(0, 1).map(function (x) { return R(x).width + 'x' + R(x).height; }).join());
    // the head there: the total and, right of it, Add files (2026-12-26, addfiles) at the end of the last tabs' line or on the next, the two lists on one; the first tick does not move the files (the number of them is on Download)
    $(doc).find('.jf-view').prop('hidden', false);
    var $h = function (s) { return R($(doc).find(s)[0]); }, mid = function (r) { return (r.top + r.bottom) / 2; }, tabs5 = $h('.jf-view[data-view="hold"]'), sum5 = $h('#jfSum'), add5 = $h('#jfAddBtn'), total5 = $(doc).find('#jfSum').html(), list5 = $h('#jfLiveList').top;
    ok('FR-phone-sum-words', $h('.jf-sum-w').width <= 1 && $(doc).find('.jf-sum-w').text() === ' in all' && R($('.jf-sum-w')[0]).width > 20, $h('.jf-sum-w').width + ' and ' + R($('.jf-sum-w')[0]).width);   // there only read out
    $('#jfLiveList .jf-pick').slice(0, 2).each(function () { this.checked = true; $(this).trigger('change'); }); await wait(20);
    $(doc).find('#jfSum').html($('#jfSum').html());
    ok('FR-phone-head', $h('.jf-view[data-view="live"]').bottom <= tabs5.top && Math.abs(mid(sum5) - mid(add5)) <= 3 && sum5.right <= add5.left && (sum5.left >= tabs5.right || sum5.top >= tabs5.bottom - 3) && add5.bottom <= $h('.jf-toolbar').top && $h('.jf-toolbar').right - add5.right < 12 && $h('#jfShow').top === $h('#jfSort').top && $h('#jfLiveList').top === list5
        && /^2 selected \u00b7 [\d.]+ KB$/.test($('#jfSelSum').text()) && w($('.jf-selsum-n')[0]) && w($(doc).find('.jf-selsum')[0]) && !w($(doc).find('.jf-selsum-n')[0]), JSON.stringify([mid(sum5), mid(add5), mid(tabs5), $h('#jfShow').top, $h('#jfSort').top, $h('#jfLiveList').top, list5, $('#jfSelSum').text()]));
    // (2026-12-27, ftidy) the search has a line of its own there, beside the box that picks all; Download and Print share the last one, to its end
    var sr5 = $h('.jf-filter'), pk5 = $h('.jf-pickall'), zb5 = $h('#jfZipBtn'), pr5 = $h('#jfPrintBtn'), tb5 = $h('.jf-toolbar'); ok('FR-phone-toolbar', Math.abs(mid(sr5) - mid(pk5)) <= 3 && pk5.right <= sr5.left && tb5.right - sr5.right < 2 && sr5.bottom <= $h('#jfShow').top && $h('#jfShow').bottom <= zb5.top && Math.abs(mid(zb5) - mid(pr5)) < 1 && zb5.right <= pr5.left && pr5.width === 32 && Math.abs(tb5.right - pr5.right) < 2, JSON.stringify([sr5, pk5, zb5, pr5, tb5].map(function (r) { return [r.left, r.top, r.right, r.bottom].map(Math.round).join(); })));
    $(doc).find('#jfSum').html(total5); await size(320); var body5 = $(doc).find('#journalFilesBody')[0];
    ok('FR-phone-small', $h('#jfShow').top === $h('#jfSort').top && $h('#jfSort').right <= $h('.jf-toolbar').right + 1 && Math.abs(mid($h('#jfSum')) - mid($h('#jfAddBtn'))) <= 3 && $h('#jfAddBtn').right <= $h('.jf-toolbar').right + 1 && $h('#jfAddBtn').bottom <= $h('.jf-toolbar').top && body5.scrollWidth <= body5.clientWidth, JSON.stringify([$h('#jfShow').top, $h('#jfSort').top, $h('#jfSort').right, $h('.jf-toolbar').right, body5.scrollWidth, body5.clientWidth]));
    // (2026-12-28, faultfix4) a large phone has room at the end of the last tabs' line: there the total and Add files do stand on it (at 375 they go on the next)
    await size(430); var last5 = $h('.jf-view[data-view="hold"]');
    ok('FR-phone-end-beside-the-tabs', Math.abs(mid($h('#jfAddBtn')) - mid(last5)) <= 3 && $h('#jfSum').left >= last5.right && $h('#jfAddBtn').right <= $h('.jf-toolbar').right + 1, JSON.stringify([mid($h('#jfAddBtn')), mid(last5), $h('#jfSum').left, last5.right]));
    $('.jf-sel-clear').trigger('click');
    $(f).remove();
}
(async function () {
    var parts = { runMenu: runMenu, runRedraw: runRedraw, runSaid: runSaid, runViews: runViews, runFilter: runFilter, runSizes: runSizes, runRows: runRows, runTips: runTips };
    for (var k in parts) { try { await parts[k](); } catch (e) { ok('FR-run', false, k + ': ' + (e && (e.stack || e.message))); } }
    ok('FR-no-errors', !OUT.length, OUT.join(' | '));
    document.getElementById('out').textContent = RES.join('\n') + '\nTOTAL pass=' + NP + ' fail=' + NF;
})();
