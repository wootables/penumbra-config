// (2026-12-27, ftidy) The Files tab in the whole panel: the tabs and the toolbar that stay in sight as a long list is scrolled (what is pinned and when, the
// line under it, what gets the keyboard's focus, where another order or search begins), the list on paper (which files, which columns, what never goes on
// it, the frame it is printed from), and a download on its way as the list is drawn anew. client_panel_base.js: S the fake server, T what was sent, said, saved.
//   py -3 client_panel.py --tests client_tidy_tests.js [--app <app dir>]
// (No frames tick reliably under virtual time, and a ResizeObserver tells with them: one that looks every 20 ms. The browsers' own: real/, look/ and live.)
window.ResizeObserver = function (cb) {
    var at = [], t = setInterval(function () { var n = at.filter(function (x) { var k = x.el.offsetWidth + 'x' + R(x.el).height + 'x' + x.el.clientHeight; if (k === x.k) return false; x.k = k; return true; }); if (n.length) cb(n.map(function (x) { return { target: x.el }; })); }, 20);
    this.observe = function (el) { at.push({ el: el }); };
    this.disconnect = function () { at = []; clearInterval(t); };
};
function R(el) { return el.getBoundingClientRect(); }
function bd() { return $('#journalFilesBody')[0]; }
function tabsLine() { return $('#journalFilesBody > .jf-top')[0]; }
function bars() { return document.getElementById('jfBars'); }
function to(y) { var b = bd(); b.scrollTop = y; b.dispatchEvent(new Event('scroll')); }   // (under virtual time the browser's own event comes when it likes)
// what is pinned (the tabs' line, the toolbar) and which of the two has the line under it: "11 01"
function pins() { var h = function (el, c) { return el && el.classList.contains(c) ? 1 : 0; }; return h(bd(), 'is-top-pinned') + '' + h(bd(), 'is-bars-pinned') + ' ' + h(tabsLine(), 'is-over') + h(bars(), 'is-over'); }
function told(k) { return bd().style.getPropertyValue(k === 'pad' ? '--jf-pad' : '--jf-top-h'); }   // the tabs' height; how much of the box is covered now
function box(css) { $.extend(bd().style, { minHeight: '', maxHeight: '' }, css || {}); return wait(120); }
function reload() { window.PenumbraJournal.reload(); return wait(100); }
function type(v) { var el = $('#jfFilter')[0]; el.focus({ preventScroll: true }); el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); }
function hit(el, dy) { var r = R(el), x = document.elementFromPoint((r.left + r.right) / 2, r.top + (dy || r.height / 2)); return !!x && el.contains(x); }   // it is what shows there
function rd(n) { return Math.round(n * 10) / 10; }
function start() { return rd(R($('#jfLiveList')[0]).top - R(bars()).bottom); }   // how far under the toolbar the list begins
function shown(el) { return rd(R(el).top) >= rd(R($(el).closest('#jfLiveList, #jfLiveMore').length && bd().classList.contains('is-bars-pinned') ? bars() : tabsLine()).bottom) && R(el).bottom <= R(bd()).bottom + 1; }   // clear of what is pinned

async function runPins() {
    S.meta = {}; user('admin'); await fresh(40, 40); await box();
    var b = bd(), h = R(tabsLine()).height, hb = R(bars()).height, look = function () { return getComputedStyle(tabsLine()).position + ' ' + getComputedStyle(bars()).position; };
    ok('FT-pins-on', pins() === '11 00' && look() === 'sticky sticky' && told('top') === Math.floor(h + 0.02) + 'px' && told('pad') === Math.ceil(h + hb) + 'px' && getComputedStyle(b).scrollPaddingTop === Math.ceil(h + hb) + 12 + 'px' && b.scrollHeight > b.clientHeight + 800, [pins(), look(), told('top'), told('pad'), getComputedStyle(b).scrollPaddingTop, h, hb, b.clientHeight]);
    // nothing moves as they get pinned
    var snap = function () { return [tabsLine(), $('.jf-toolbar')[0], $('#jfFilter')[0], $('#jfZipBtn')[0], item(1)[0], $('#jfLiveList .jf-item')[0], $('#jfSum')[0]].map(function (x) { var r = R(x); return [r.left, r.top, r.right, r.bottom].map(rd).join(); }).join(' | ') + ' ' + b.scrollHeight + ' ' + b.scrollWidth; };
    var on = snap(); b.classList.remove('is-top-pinned', 'is-bars-pinned'); var off = snap(), free = look(); b.classList.add('is-top-pinned', 'is-bars-pinned');
    ok('FT-pins-nothing-moves', on === off && free === 'static static' && b.scrollWidth <= b.clientWidth, on + ' and ' + off + ' ' + free);
    // scrolled: one under the other at the box's top, over the files
    to(900); var top = rd(R(tabsLine()).top - R(b).top), gap = rd(R(bars()).top - R(tabsLine()).bottom), ways = [hit(tabsLine()), hit($('.jf-toolbar')[0]), hit(bars(), 2), hit(tabsLine(), 2)].join();
    ok('FT-pins-stay', b.scrollTop === 900 && Math.abs(top) <= 0.1 && gap <= 0 && gap >= -1.1 && ways === 'true,true,true,true' && R(item(1)[0]).height > 0 && start() < -500, [b.scrollTop, top, gap, ways, start()]);
    var ground = [tabsLine(), bars()].map(function (x) { return getComputedStyle(x).backgroundColor; }), own = getComputedStyle($('#journalLightbox .lightbox-content')[0]).backgroundColor;
    ok('FT-pins-ground', ground[0] === own && ground[1] === own && /^rgb\(/.test(own), ground + ' on ' + own);
    // the line: under the lower one only, once files have gone under it; as each view is left and come back to, without a scroll of its own
    var s = [pins()]; to(0); s.push(pins()); to(1); s.push(pins()); to(3); s.push(pins()); to(900); s.push(pins());
    view('del'); s.push(pins()); to(300); s.push(pins()); var under = R($('#jfDelWrap')[0]).top < R(tabsLine()).bottom - 1; view('live'); s.push(pins() + ' ' + bd().scrollTop);
    ok('FT-pins-line', s.join(', ') === '11 01, 11 00, 11 00, 11 01, 11 01, 11 00, 11 10, 11 01 900' && under, s.join(', ') + ' ' + under);
    // ...also as what stands over the list goes, or comes, with nothing scrolled (the form that adds files, put away; Safari does not hold the place)
    b.style.overflowAnchor = 'none';
    var pd = function () { return told('pad') === Math.ceil(h) + 'px' ? 'tabs' : told('pad') === Math.ceil(h + hb) + 'px' ? 'both' : told('pad'); };   // ...and what the box says it covers
    $('#jfAddSlot').append('<div class="t-form" style="height:500px"></div>'); await wait(60); to(300); s = [pins() + ' ' + pd()]; $('.t-form').remove(); await wait(60); s.push(pins() + ' ' + pd() + ' ' + b.scrollTop); $('#jfAddSlot').append('<div class="t-form" style="height:500px"></div>'); await wait(60); s.push(pins() + ' ' + pd()); $('.t-form').remove(); await wait(60); b.style.overflowAnchor = '';
    ok('FT-pins-line-by-itself', s.join(', ') === '11 10 tabs, 11 01 both 300, 11 10 tabs', s.join(', '));
    s = []; for (var vw of ['del', 'live']) { view(vw); s.push(pd()); } ok('FT-pins-pad-of-each-view', s.join() === 'tabs,both', s.join());
    var ln = getComputedStyle(bars(), '::after'), lt = getComputedStyle(tabsLine(), '::after').content; ok('FT-pins-line-look', ln.content === '""' && ln.position === 'absolute' && ln.borderBottomWidth === '1px' && lt === 'none', [ln.content, ln.position, ln.borderBottomWidth, lt]);
    // not where they would take a third of it: the tabs' line alone, or neither
    s = []; to(0); for (var px of [100, 200, 260, 400]) { await box({ minHeight: px + 'px', maxHeight: px + 'px' }); s.push(px + ': ' + pins() + ' ' + (told('top') === (px < 122 ? 0 : Math.floor(h + 0.02)) + 'px') + ' ' + (told('pad') === (px < 122 ? 0 : px < 265 ? Math.ceil(h) : Math.ceil(h + hb)) + 'px')); }
    ok('FT-pins-low-box', h > 36 && h < 40 && s.join(' | ') === '100: 00 00 true true | 200: 11 00 true true | 260: 11 00 true true | 400: 11 00 true true'.replace('200: 11', '200: 10').replace('260: 11', '260: 10'), h + ' ' + hb + ' ' + s.join(' | '));
    await box({ minHeight: '200px', maxHeight: '200px' }); to(600); var one = pins() + ' ' + hit(tabsLine()) + ' ' + (R(bars()).bottom < R(b).top); await box({ minHeight: '100px', maxHeight: '100px' }); to(600); var none = pins() + ' ' + (R(tabsLine()).bottom < R(b).top);
    ok('FT-pins-low-box-scrolled', one === '10 10 true true' && none === '00 00 true', one + ', ' + none);
    // ...a box that is low because it holds little is not a low box
    await fresh(1, 0); await box(); ok('FT-pins-few-files', pins() === '11 00' && b.scrollHeight <= b.clientHeight + 1 && b.clientHeight < 265, [pins(), b.clientHeight, b.scrollHeight]);
    // a line more in the toolbar's box (a zip on its way): told at once
    await fresh(40, 2); await box(); var was = told('pad'); $('#jfZipLine').prop('hidden', false).html('<div style="height:40px">x</div>'); await wait(120); var more = told('pad'); $('#jfZipLine').prop('hidden', true).empty(); await wait(120);
    ok('FT-pins-more-lines', parseInt(more, 10) >= parseInt(was, 10) + 40 && told('pad') === was, was + ' ' + more + ' ' + told('pad'));
    // ...the notes to the list, how much a zip takes and what was not searched, are not pinned: they go with it, and the line comes as soon as one goes under the toolbar
    to(0); var bare = R(bars()).height, nt = [$('#jfPartsNote').text('A zip takes at most so much.').prop('hidden', false)[0], $('#jfTextLine').text('Not searched inside: 1 picture.').prop('hidden', false)[0]]; await wait(120);
    s = [nt.every(function (x) { return R(x).height > 10 && R(x).top >= R(bars()).bottom - 0.5 && R(x).bottom < R($('#jfLiveList')[0]).top; }), R(bars()).height === bare, pins()]; to(8); s.push(pins()); to(900); s.push(pins(), nt.every(function (x) { return R(x).bottom < R(bars()).top; }), told('pad') === was);
    ok('FT-pins-notes-go', s.join() === 'true,true,11 00,11 01,11 01,true,true', s.join()); $(nt).prop('hidden', true).text(''); to(0);
    // ...the lines of what is on its way may take more: the lowest box the toolbar is pinned in keeps it with a zip's line there, its progress and Cancel in sight; not with lines that would leave the list next to nothing
    s = []; for (var lh of [0, 62, 140]) { $('#jfZipLine').prop('hidden', !lh).html(lh ? '<div style="height:' + lh + 'px">x</div>' : ''); await box({ minHeight: '316px', maxHeight: '316px' }); s.push(lh + ': ' + pins()); }
    $('#jfZipLine').prop('hidden', true).empty(); var low = Math.ceil((R(tabsLine()).height + R($('.jf-toolbar')[0]).height + 12) * 3.2) + 1; await box({ minHeight: low + 'px', maxHeight: low + 'px' }); s.push('lowest: ' + pins());
    await fresh(12, 0, true); await box({ minHeight: low + 'px', maxHeight: low + 'px' }); to(300); S.zipLat = 900; press($('#jfZipBtn')[0]); await wait(250); var zl = $('#jfZipLine')[0], zc = zl.querySelector('.jf-zip-cancel'); s.push('a zip: ' + pins(), !!zc && R(zl).height >= 40 && hit(zc) && R(zc).bottom < R(b).bottom);
    if (zc) press(zc); await wait(300); await fresh(40, 2); await box(); ok('FT-pins-low-box-lines', s.join(' | ') === '0: 11 00 | 62: 11 00 | 140: 10 00 | lowest: 11 00 | a zip: 11 01 | true' && pins() === '11 00', s.join(' | ') + ' ' + pins() + ' ' + low);
    // the dialog zoomed: no gap between the two, where files would show through
    s = [];
    for (var d of ['density-easy-read', 'density-compact']) { document.body.classList.add(d); await box(); to(900); await wait(120); s.push(d + ' ' + pnbZoomOf(b).toFixed(2) + ' ' + pins() + ' ' + rd(R(tabsLine()).top - R(b).top) + ' ' + (function (g) { return g <= 0.05 && g > -1.3 ? 'meet' : 'gap ' + g; })(R(bars()).top - R(tabsLine()).bottom) + ' ' + (function (g) { return g >= 0 && g < 1.2 ? 'covered' : 'off by ' + g; })(parseFloat(told('pad')) * pnbZoomOf(b) - (R(bars()).bottom - R(b).top))); document.body.classList.remove(d); }
    await box(); ok('FT-pins-zoomed', s.join(' | ') === 'density-easy-read 1.15 11 01 0 meet covered | density-compact 0.90 11 01 0 meet covered', s.join(' | '));
}
async function runStart() {
    // another order, a search, Show from the pinned toolbar: the list begins right under it - not when it is only read again, nor where the toolbar is not pinned
    user('admin'); await fresh(60, 2); S.types = [{ name: 'Cert', group: '', months: null }]; S.meta = {}; for (var i = 1; i <= 50; i++) S.meta[100 + i] = { v: 1, t: 'Cert', g: '' }; await reload(); await box();
    var b = bd(), s = []; to(1200); $('#jfSort').val('name').trigger('change'); s.push(start()); to(1200); $('#jfShow').val($('#jfShow option').filter(function () { return /^Cert/.test($(this).text()); }).val()).trigger('change'); s.push(start(), $('#jfLiveList .jf-item').length);
    to(1200); type('Doc'); await wait(400); s.push(start());
    for (var fr = 0; fr < 10 && pins() !== '11 00'; fr++) await Promise.race([wait(500), new Promise(function (r) { requestAnimationFrame(r); })]);   // (2026-12-28, jbtn) the line under the toolbar goes with the page's next frame, on a busy PC a late one
    ok('FT-start', s.join() === '0,0,50,0' && pins() === '11 00', s.join() + ' ' + b.scrollTop + ' ' + pins());
    S.hold = { at: '2026-12-23 09:00:00', by: 'me', reason: 'an audit' }; await reload(); var high = R($('#jfHoldTop')[0]).height; to(1200); $('#jfSort').val('size').trigger('change'); s = [start(), b.scrollTop]; S.hold = null; await reload();
    ok('FT-start-under-what-is-above', high > 20 && Math.abs(s[0]) <= 0.5 && s[1] >= high - 1, high + ' ' + s);
    // ...at a note to the list, when it has one; and with the panel emptied since the last key, nothing at all
    S.zip = { max_files: 5, max_bytes: 104857600 }; S.hold = { at: '2026-12-23 09:00:00', by: 'me', reason: 'an audit' }; await reload(); to(1200); $('#jfSort').val('name').trigger('change'); var pn = $('#jfPartsNote')[0]; s = [vis('#jfPartsNote') !== null, rd(R(pn).top - R(bars()).bottom), start() > 15, b.scrollTop > 15];
    S.zip = null; S.hold = null; await reload(); ok('FT-start-at-the-note', s[0] && Math.abs(s[1]) <= 0.5 && s[2] && s[3], s.join());
    var wrong = [], hear = function (e) { wrong.push(e.message); }; window.addEventListener('error', hear); type('Do'); $('#journalFilesBody').empty(); await wait(300); window.removeEventListener('error', hear); ok('FT-start-with-no-panel', !wrong.length && !$('#jfBars').length, wrong.join());
    await fresh(60, 2); await box(); b = bd(); type(''); await wait(300);
    // ...from the top nothing scrolls
    to(0); $('#jfSort').val('new').trigger('change'); var y0 = b.scrollTop; type(''); await wait(400); $('#jfShow').val('').trigger('change'); ok('FT-start-at-the-top', y0 === 0 && b.scrollTop === 0, y0 + ' ' + b.scrollTop);
    to(1200); await reload(); var y1 = b.scrollTop; $('#jfLiveList .jf-pick').eq(30).prop('checked', true).trigger('change'); var y2 = b.scrollTop; $('.jf-sel-clear').trigger('click');
    await box({ minHeight: '200px', maxHeight: '200px' }); to(700); $('#jfSort').val('old').trigger('change'); var y3 = b.scrollTop; $('#jfSort').val('new').trigger('change'); await box();
    ok('FT-start-only-then', y1 === 1200 && y2 === 1200 && y3 === 700, [y1, y2, y3]);
    S.hold = { at: '2026-12-23 09:00:00', by: 'me', reason: 'an audit' }; await reload(); s = [];   // (with a line above the list: it does not begin at the box's top)
    for (var d of ['density-easy-read', 'density-compact']) { document.body.classList.add(d); await box(); to(1200); $('#jfSort').val('name').trigger('change'); s.push(Math.abs(start()) <= 1.2 && b.scrollTop > 15 ? 'there' : start() + ' ' + b.scrollTop); document.body.classList.remove(d); $('#jfSort').val('new').trigger('change'); }
    S.hold = null; await reload(); await box(); ok('FT-start-zoomed', s.join() === 'there,there', s.join());
}
async function runFocus() {
    // what gets the keyboard's focus comes to rest under what is pinned, not behind it
    S.meta = {}; user('admin'); await fresh(130, 60); await box();
    var b = bd(), bad = [], n = 0, tried = {};
    var each = function (box, sel, off) {   // every kind of control in the third row from there on, put right behind the pinned lines first
        $(box).find(sel).filter(function () { return $(this).is(':visible') && !this.disabled; }).each(function (i) {
            if (i % 9 !== 4) return;
            document.activeElement.blur(); to(0); b.scrollTop = R(this).top - R(b).top - (off || 12); var hid = !shown(this); this.focus(); n += hid ? 1 : 0; tried[sel] = (tried[sel] || 0) + 1;
            if (!shown(this) || document.activeElement !== this) bad.push(sel + ' ' + i + ' at ' + rd(R(this).top - R(tabsLine()).bottom));
        });
    };
    each('#jfLiveList', '.jf-pick'); each('#jfLiveList', '.journal-attach-chip'); each('#jfLiveList', '.jf-more-btn'); each('#jfLiveList', '.jf-show-note', 60);
    var m = $('#jfLiveMore button').filter(':visible')[0]; to(0); b.scrollTop = 99999; b.scrollTop = Math.min(b.scrollTop, R(m).top - R(b).top + b.scrollTop); m.focus(); tried.more = shown(m) ? 1 : 0;
    ok('FT-focus-live', !bad.length && n >= 25 && Object.keys(tried).length === 5 && tried.more === 1, bad.slice(0, 5).join(', ') + ' ' + n + ' ' + JSON.stringify(tried));
    bad = []; n = 0; tried = {}; view('del'); await wait(60); each('#jfDelWrap', '.jf-more-btn'); each('#jfDelWrap', '.journal-attach-chip');
    S.types = []; for (var i = 0; i < 30; i++) S.types.push({ name: 'Type ' + i, group: 'G', months: 12 }); await reload(); view('set'); await wait(60);
    S.fail = function (q) { return q.action === 'files_settings' ? { ok: { status: 'success', ready: true, types: clone(S.types), notify: [], rev: 'r1', types_max: 100, notify_max: 50, warn_days: 30 } } : null; }; press($('.jf-set-open')[0]); await wait(120); each('#jfSetWrap', 'input'); each('#jfSetWrap', 'select'); each('#jfSetWrap', '.jf-t-rm');
    ok('FT-focus-other-views', !bad.length && n >= 20 && Object.keys(tried).length === 5, bad.slice(0, 5).join(', ') + ' ' + n + ' ' + JSON.stringify(tried));
    // ...and the cells of that form's table have no lines round them: the boxes in them have their own (main.css draws light grey ones in every table)
    var cells = $('#jfSetWrap .jf-types').find('th, td').filter(':visible'), lined = cells.filter(function () { var c = getComputedStyle(this); return ['Top', 'Right', 'Bottom', 'Left'].some(function (x) { return parseFloat(c['border' + x + 'Width']) > 0; }); });
    ok('FT-types-no-lines', innerWidth > 900 && cells.length === 186 && !lined.length && getComputedStyle($('.jf-t-name')[0]).borderTopWidth === '1px', [innerWidth, cells.length, lined.length, getComputedStyle($('.jf-t-name')[0]).borderTopWidth]);
    // where only the tabs' line is pinned: the toolbar itself under it
    view('live'); await box({ minHeight: '200px', maxHeight: '200px' }); s = [];
    for (var id of ['#jfFilter', '#jfSort', '#jfZipBtn']) { document.activeElement.blur(); to(0); b.scrollTop = R($(id)[0]).top - R(b).top - 6; var hid = !shown($(id)[0]); $(id)[0].focus(); s.push(hid + ' ' + shown($(id)[0])); }
    ok('FT-focus-toolbar', pins().slice(0, 2) === '10' && s.join() === 'true true,true true,true true', pins() + ' ' + s.join());
    // what is pinned gets it without a scroll; so does the search as one types in it, for its caret: the box begins at its top then, but for a page down from there
    await box(); s = []; var edge = function () { return getComputedStyle(b).scrollPaddingTop; }, pad = edge(), hits = 0;
    $(tabsLine()).add(bars()).find('button, input, select').filter(function () { return $(this).is(':visible') && !this.disabled; }).each(function () { document.activeElement.blur(); to(900); this.focus(); this.scrollIntoView({ block: 'nearest' }); hits++; if (b.scrollTop !== 900) s.push((this.id || this.className) + ' ' + b.scrollTop); });
    ok('FT-focus-pinned-stays', !s.length && hits >= 7, hits + ' ' + s.join(', '));
    var f = $('#jfFilter')[0], key = function (k) { f.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true })); return edge(); }; f.focus(); s = [edge(), key('d'), key('PageDown'), key('PageUp'), key('d'), key('PageDown')]; f.blur(); s.push(edge()); f.focus(); s.push(edge()); f.blur();
    ok('FT-focus-search', parseFloat(pad) > 80 && s.join() === ['0px', '0px', pad, pad, '0px', pad, pad, '0px'].join(), pad + ': ' + s.join());
}
var s;
async function runOther() {
    // another report's files being read, and the box scrolled meanwhile; a browser that cannot say when a size changes
    user('admin'); await fresh(40, 2); await box(); to(500); S.lat = 300; window.Penumbra.journalReportId = 'rpt2'; window.PenumbraJournal.reload(); for (var i = 0; i < 6; i++) { if (bd()) bd().dispatchEvent(new Event('scroll')); await wait(40); }
    S.lat = 5; await idle(); await files(); await wait(60); ok('FT-other-report', !OUT.length && pins().slice(0, 2) === '11', OUT.join() + ' ' + pins()); window.Penumbra.journalReportId = 'rpt1'; await closePanel();
    var RO = window.ResizeObserver; window.ResizeObserver = undefined; $('#journalFilesBody').empty().removeClass('is-top-pinned is-bars-pinned').removeAttr('style'); await openPanel(); await files(); await wait(60); var p = pins(); to(900); p += ' ' + pins(); window.ResizeObserver = RO; ok('FT-no-size-news', p === '11 00 11 01', p); $('#journalFilesBody').empty();
}

// ---- the list on paper
var PR = [], REFUSE = false, LOADING = false, AFTERLOAD = null;
document.addEventListener('load', function (e) {
    var f = e.target; if (f.id !== 'jfPrintFrame') return;
    LOADING = true;   // until the page's own handler of this event is through: this one is asked after it
    f.addEventListener('load', function () { LOADING = false; if (AFTERLOAD) AFTERLOAD(); }, { once: true });
    f.contentWindow.print = function () { PR.push({ loading: LOADING, title: document.title, name: f.title, html: f.srcdoc, doc: f.contentDocument, el: f, n: $('iframe').length, on: document.activeElement }); if (REFUSE) throw new Error('no'); };
}, true);
function pb() { return $('#jfPrintBtn')[0]; }
function pt() { return (pb().disabled ? 'off: ' : '') + pb().title + (pb().getAttribute('aria-label') === pb().title ? '' : ' <> ' + pb().getAttribute('aria-label')); }
async function print() { var n = PR.length; press(pb()); await until(function () { return PR.length > n; }, 3000); await wait(20); return PR[PR.length - 1]; }
function heads(p) { return $(p.doc).find('th').map(function () { return $(this).text(); }).get().join('|'); }
function lines(p) { return $(p.doc).find('tbody tr').map(function () { return $(this).find('td').map(function () { return $(this).text().replace(/\u00a0/g, ' '); }).get().join('|'); }).get(); }
function said(p) { return $(p.doc).find('p').text(); }
function tick(id) { item(id).find('.jf-pick').prop('checked', true).trigger('change'); }
async function runPrint() {
    $('#mainReportTitle').remove(); $('<h2 id="mainReportTitle"></h2>').text('Protocols  & "their" files').appendTo(document.body); var was = document.title = 'The page';
    // the button: beside Download, and what it says it will print
    user('reader'); await fresh(0, 0); var none = pb() ? pt() : 'none';
    await fresh(3, 0); s = [pt()]; tick(2); s.push(pt()); tick(3); s.push(pt()); $('.jf-sel-clear').trigger('click'); S.notes[0].IS_PRIVATE = '1'; await reload(); s.push(pt()); tick(1); s.push(pt()); var zipOn = !$('#jfZipBtn').prop('disabled'); tick(2); s.push(pt()); $('.jf-sel-clear').trigger('click');
    ok('FT-print-says', s.join(' | ') === 'Print this list: 3 files | Print a list of the 1 file selected | Print a list of the 2 files selected | Print this list: 2 files. Files in private threads are not printed | off: Print this list. Files in private threads are not printed | Print a list of the 1 file selected. Files in private threads are not printed'
        && zipOn && none === 'off: Print this list', none + ' / ' + s.join(' | '));
    // too little room for the toolbar: Download and Print go to the next line together, and not before the search box gave way
    var tb = $('.jf-toolbar')[0], rows = {}; for (var w = 800; w >= 320; w -= 4) { tb.style.width = w + 'px'; var z1 = R($('#jfZipBtn')[0]), p1 = R(pb()), f1 = R($('.jf-filter')[0]); rows[w] = (Math.abs(z1.top - p1.top) < 0.6 && p1.left - z1.right > 4 && p1.right <= R(tb).right + 0.6 ? 'o' : 'APART') + (Math.abs(z1.top - f1.top) < 0.6 ? 1 : 2) + (f1.width >= 139.5 ? '' : 'NARROW'); } tb.style.width = '';
    var ks = Object.keys(rows), apart = ks.filter(function (x) { return !/^o[12]$/.test(rows[x]); }), ones = ks.filter(function (x) { return rows[x] === 'o1'; }).map(Number), first = Math.min.apply(null, ones); ok('FT-print-with-download', !apart.length && ones.length === (800 - first) / 4 + 1 && first <= 600 && first >= 500, [apart.length, first, rows[first - 4], rows[320]].join(' '));
    // ...and the toolbar needs no second line where it had none before there was a button to print (the search box began at 180 px then)
    var least = function () { for (var w = 800; w >= 320; w--) { tb.style.width = w + 'px'; if (Math.abs(R($('#jfZipBtn')[0]).top - R($('.jf-filter')[0]).top) >= 0.6) break; } tb.style.width = ''; return w + 1; };
    var now1 = least(), fb = $('.jf-filter')[0].style; pb().style.setProperty('display', 'none', 'important'); fb.flexBasis = '180px'; var then1 = least(); pb().style.removeProperty('display'); fb.flexBasis = ''; ok('FT-print-no-line-more', now1 <= then1 && then1 - now1 < 20 && then1 > 500 && then1 < 700 && R(pb()).width === 32, now1 + ' was ' + then1);
    var r = R(pb()), z = R($('#jfZipBtn')[0]); ok('FT-print-button', pb().previousElementSibling === $('#jfZipBtn')[0] && !pb().nextElementSibling && r.width === 32 && Math.abs(r.height - z.height) < 0.6 && Math.abs(r.top - z.top) < 0.6 && r.left - z.right >= 4 && $(pb()).find('svg').attr('aria-hidden') === 'true' && pb().type === 'button', [r.width, r.height, z.height, r.left - z.right]);
    // pressed where it would go off: the keyboard's place is not lost
    pb().focus(); tick(1); await wait(20); var a1 = document.activeElement !== document.body && document.activeElement !== pb(); $('.jf-sel-clear').trigger('click'); ok('FT-print-focus-kept', a1, focusOn());
    // what is on the page
    user('admin'); await fresh(4, 0);
    $.extend(S.notes[0], { ATTACH_NAME: 'a_b-c <i>&"x"\u2009.pdf', NOTE_TEXT: 'secret words', CREATED_BY: 'kdoe', AUTHOR_NAME: 'Kim Doe', ATTACH_SIZE: '1536' });
    $.extend(S.notes[1], { SCOPE: 'row', ROW_KEY: 'k1', ROW_SNAPSHOT: JSON.stringify({ ID: '100245', Title: 'Protocol 24-118' }), CREATED_BY: 'lee', AUTHOR_NAME: 'Lee Park' });
    $.extend(S.notes[2], { IS_PRIVATE: '1', ATTACH_NAME: 'hidden.pdf' }); S.notes[3].AUTHOR_NAME = 'A name that is longer than twenty-six letters';
    S.types = [{ name: 'Cert', group: 'HR', months: 12 }, { name: 'Cert', group: 'Lab', months: null }];
    S.meta = { 101: { v: 3, up: 'LEE', at: '2026-12-21 10:00:00', t: 'Cert', g: 'HR', d: '2026-01-05', e: '2020-01-01', k: '2021-01-01' }, 102: { v: 1, k: '9999-12-31' }, 104: { v: 2, up: 'ME', at: '2026-12-22 10:00:00', e: '2099-02-03', k: '2099-03-04' } }; S.held[102] = { at: '2026-12-23 09:00:00', by: 'me', reason: 'lawsuit' };
    await reload(); $('#jfSort').val('name').trigger('change'); var p = await print(), L = lines(p);
    ok('FT-print-columns', heads(p) === 'File|Type|Size|Added|By|Dated|Expires|Kept until|On' && $(p.doc).find('th[scope="col"]').length === 9 && L.length === 3, heads(p) + ' ' + L.length);
    ok('FT-print-lines', L[0] === 'a_b-c <i>&"x"\u2009.pdf, version 3|HR \u00b7 Cert|1.5 KB|Dec 21, 2026|Lee Park|Jan 5, 2026|Jan 1, 2020 (expired)|Jan 1, 2021 (ended)|' && /^Doc 2\.pdf\|\|1000 B\|Dec 12, 2026\|Lee Park\|\|\|permanently\|.*100245/.test(L[1]) && L[2] === 'Doc 4.pdf, version 2||1000 B|Dec 22, 2026|A name that is longer than twenty-six letters||Feb 3, 2099|Mar 4, 2099|', L.join(' / '));
    ok('FT-print-row', !/^\S\s/.test(L[1].split('|')[8]) && L[1].split('|')[8].length > 5, L[1].split('|')[8]);   // its row's name, without the sign before it
    ok('FT-print-never', !/secret words|hidden\.pdf|lawsuit|hold|<i>/i.test(p.html.replace(/<title>.*?<\/title>/, '')) && !$(p.doc).find('i, img, script, a').length, (p.html.match(/secret words|hidden\.pdf|lawsuit|hold|<i>/ig) || []).join());
    ok('FT-print-breaks', /a_<wbr>b-<wbr>c /.test(p.html) && /Dec\u00a021,\u00a02026/.test(p.html) && /Lee\u00a0Park/.test(p.html) && /1\.5\u00a0KB/.test(p.html) && /A name that is longer/.test(p.html), p.html.slice(p.html.indexOf('<tbody>'), p.html.indexOf('<tbody>') + 260));
    ok('FT-print-head', $(p.doc).find('h1').text() === 'Protocols & "their" files' && /^3 files on notes, 3\.5 KB \u00b7 Name \u00b7 Printed .*20\d\d/.test(said(p)) && p.doc.documentElement.lang === 'en', $(p.doc).find('h1').text() + ' / ' + said(p));
    ok('FT-print-paper', /@page \{ size: landscape;/.test(p.html) && getComputedStyle(p.doc.body).backgroundColor === 'rgb(255, 255, 255)' && getComputedStyle(p.doc.body).color === 'rgb(0, 0, 0)' && getComputedStyle($(p.doc).find('tr')[1]).breakInside === 'avoid', getComputedStyle(p.doc.body).backgroundColor);
    // the frame it is printed from, and the names round it
    ok('FT-print-title', p.title === 'Protocols & "their" files - Files' && p.name === p.title && p.doc.title === p.title && document.title === was, [p.title, p.name, p.doc.title, document.title]);
    ok('FT-print-frame', p.el.isConnected && p.n === 1 && p.el.getAttribute('aria-hidden') === 'true' && p.el.tabIndex === -1 && R(p.el).right < 0 && R(p.el).width > 600 && p.on === pb() && document.activeElement === pb(), [p.n, R(p.el).right, R(p.el).width, focusOn()]);
    var p2 = await print(), n2 = $('iframe').length; pb().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })); var n3 = $('iframe').length; await print(); document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true })); var n4 = $('iframe').length;
    ok('FT-print-frame-goes', p2.n === 1 && n2 === 1 && n3 === 0 && n4 === 0, [p2.n, n2, n3, n4]);
    // not in the load event itself: browsers put print() off until it is over, and the page has its own name back by then. Pressed again before the first one got to print: once, and nothing is said
    ok('FT-print-after-the-load', PR.length === 3 && PR.every(function (x) { return x.loading === false; }), PR.map(function (x) { return x.loading; }));
    AFTERLOAD = function () { AFTERLOAD = null; pb().dispatchEvent(new MouseEvent('pointerdown', { bubbles: true })); press(pb()); }; await print(); await wait(60);
    ok('FT-print-pressed-twice', PR.length === 4 && AFTERLOAD === null && PR[3].title === p.title && document.title === was && !line() && $('iframe').length === 1, [PR.length, line(), $('iframe').length, document.title]);
    // the ones picked; the ones a filter shows, and by which
    tick(2); p = await print(); s = [lines(p).length + ' ' + said(p)]; $('.jf-sel-clear').trigger('click');
    type('  doc   4 '); await wait(400); p = await print(); s.push(lines(p).length + ' ' + said(p)); $('#jfShow').val($('#jfShow option').filter(function () { return /^HR/.test($(this).text()); }).val()).trigger('change'); type(''); await wait(400); p = await print(); s.push(lines(p).length + ' ' + said(p) + ' ' + heads(p)); $('#jfShow').val('').trigger('change');
    ok('FT-print-picked', /^1 1 of 3 files on notes \(the ones selected\), 1000 B \u00b7 Name \u00b7 Printed /.test(s[0]), s[0]);
    ok('FT-print-shown', /^1 1 of 3 files on notes, 1000 B \u00b7 Shown: search \u201cdoc 4\u201d \u00b7 Name/.test(s[1]) && /^1 1 of 3 files on notes, 1\.5 KB \u00b7 Shown: \u201cHR.*\u201d \u00b7 Name/.test(s[2]), s.slice(1).join(' / '));
    ok('FT-print-empty-columns', / File\|Type\|Size\|Added\|By\|Dated\|Expires\|Kept until$/.test(s[2]), s[2]);   // (On: no file of these has a row)
    // a row's label with a whole abstract in it: each value cut short, so that what comes after it shows as well; never half an emoji; in all never longer than a few lines
    var snap0 = S.notes[1].ROW_SNAPSHOT, on = async function (o) { S.notes[1].ROW_SNAPSHOT = JSON.stringify(o); await reload(); return lines(await print())[1].split('|')[8]; };
    s = [await on({ ID: '100245', Abstract: 'First\n\n   line ' + 'x'.repeat(57) + '\ud83d\ude00 ' + 'more words '.repeat(60), Title: 'Protocol 24-118' }), await on({ Parts: 'one \u00b7 '.repeat(90) + 'end' }), await on({ ID: '100245', Title: 'T'.repeat(73) })]; S.notes[1].ROW_SNAPSHOT = snap0; await reload();
    ok('FT-print-row-long', s[0] === 'ID: 100245 \u00b7 Abstract: First line ' + 'x'.repeat(57) + '\u2026 \u00b7 Title: Protocol 24-118' && s[1].length === 250 && /^Parts: one \u00b7 one .*\u2026$/.test(s[1]) && s[2] === 'ID: 100245 \u00b7 Title: ' + 'T'.repeat(73), s.join(' / '));
    // it could not be printed: said, and the page has its name back
    REFUSE = true; await print(); REFUSE = false; ok('FT-print-refused', line() === 'The list could not be printed from this browser.' && document.title === was, line() + ' ' + document.title);
    // all of a long list, not the hundred that show; few columns: upright; no title to be had
    $('#mainReportTitle').remove(); S.meta = {}; await fresh(105, 0); p = await print(); L = lines(p);
    ok('FT-print-all', $('#jfLiveList .jf-item').length === 100 && L.length === 105 && /^105 files on notes, 103 KB \u00b7 Newest first/.test(said(p)) && heads(p) === 'File|Size|Added|By' && /size: portrait;/.test(p.html) && /\|Me Myself$/.test(L[0]), [$('#jfLiveList .jf-item').length, L.length, said(p), heads(p), L[0]]);
    ok('FT-print-order', L.slice(0, 20).map(function (x) { return x.split('|')[0]; }).join() === names().slice(0, 20).join(), L.slice(0, 3).join());
    ok('FT-print-no-title', p.title === 'Files' && $(p.doc).find('h1').text() === 'Report', p.title + ' ' + $(p.doc).find('h1').text());
    $('#jfPrintFrame').remove();
    // an iPhone or iPad prints the page round a frame, or nothing: no such button there. A Mac, a touch screen of another make: as ever
    var is = async function (vendor, touch) { Object.defineProperty(navigator, 'vendor', { get: function () { return vendor; }, configurable: true }); Object.defineProperty(navigator, 'maxTouchPoints', { get: function () { return touch; }, configurable: true }); $('#journalFilesBody').empty(); await fresh(2, 0); return $('#jfPrintBtn').length + ' ' + $('#jfZipBtn').length; };
    s = [await is('Apple Computer, Inc.', 5), await is('Apple Computer, Inc.', 0), await is('Google Inc.', 10), await is('', 5)]; delete navigator.vendor; delete navigator.maxTouchPoints; $('#journalFilesBody').empty(); await fresh(2, 0);
    ok('FT-print-not-on-an-iphone', s.join() === '0 1,1 1,1 1,1 1' && $('#jfPrintBtn').length === 1, s.join() + ' ' + $('#jfPrintBtn').length);
}

// ---- a download on its way, and the list drawn anew
async function runGets() {
    var held = [], busy = function ($c) { var n = $c.next('.journal-attach-stop'); return ($c.attr('aria-busy') === 'true' ? 'on its way' : 'at rest') + (n.length ? ', ' + n.text() : ''); }, chip = function (id) { return item(id).find('.journal-attach-chip'); };
    S.meta = {}; user('admin'); await fresh(12, 2);
    S.fetch = function (url, body, o) { return /action=attachment/.test(url) ? new Promise(function (res, rej) { held.push({ url: url, res: res, sig: o.signal }); if (o.signal) o.signal.addEventListener('abort', function () { rej(new DOMException('aborted', 'AbortError')); }); }) : null; };
    press(chip(5)[0]); await until(function () { return chip(5).next('.journal-attach-stop').length; }); var s1 = busy(chip(5)), r = R(chip(5)[0]), q = R(chip(5).next()[0]);
    ok('FT-get-in-list', held.length === 1 && s1 === 'on its way, Cancel' && q.left - r.right >= 3 && q.left - r.right <= 12 && Math.abs((q.top + q.bottom) / 2 - (r.top + r.bottom) / 2) <= 2 && !item(5).hasClass('is-picked'), [held.length, s1, q.left - r.right]);
    // drawn anew: at once, not at the next look
    $('#jfSort').val('old').trigger('change'); var s2 = busy(chip(5)); type('Doc 5'); await wait(400); $('#jfFilter').val(''); $('#jfFilter')[0].dispatchEvent(new Event('input', { bubbles: true })); await wait(400);
    ok('FT-get-another-order', s2 === 'on its way, Cancel' && busy(chip(5)) === s2 && $('.journal-attach-stop').filter(':visible').length === 1, s2 + ' ' + busy(chip(5)));
    // the keyboard on Cancel as the list is read again: still there
    chip(5).next()[0].focus(); var before = document.activeElement; await reload(); var now = document.activeElement; ok('FT-get-focus-on-cancel', before !== now && now.className === 'journal-attach-stop' && $(now).closest('.jf-item').attr('data-note-id') === '5', focusOn());
    // the Notes tab has the same file's chip: it says so too
    $('#journalTabBtnNotes').trigger('click'); await wait(400); var $n = $('#journalNotesList .journal-note[data-note-id="5"] .journal-attach-chip').first(), s3 = busy($n); await files();
    ok('FT-get-on-the-notes-tab', s3 === 'on its way, Cancel', s3 + ' ' + $n.length);
    press(chip(5).next()[0]); await wait(30); ok('FT-get-cancelled', held.length === 1 && held[0].sig.aborted && busy(chip(5)) === 'at rest' && busy($n) === 'at rest' && document.activeElement === chip(5)[0] && !T.saves.length && !T.toasts.length, [busy(chip(5)), busy($n), focusOn(), T.toasts.join()]);
    // ...and one of a deleted file
    view('del'); await wait(60); var del1 = function () { return row('f9').find('.journal-attach-chip').first(); }; press(del1()[0]); await until(function () { return del1().next('.journal-attach-stop').length; }); del1().next()[0].focus(); await reload();
    ok('FT-get-deleted-file', busy(del1()) === 'on its way, Cancel' && document.activeElement === del1().next()[0], busy(del1()) + ' ' + focusOn()); press(del1().next()[0]); view('live'); await wait(30); held.splice(1, 1);
    // one that comes through while the list is another
    press(chip(6)[0]); await until(function () { return chip(6).next('.journal-attach-stop').length; }); await reload(); var s4 = busy(chip(6)); held[1].res(new Response(new Blob(['x']), { status: 200 })); await until(function () { return busy(chip(6)) === 'at rest'; });
    ok('FT-get-comes-through', s4 === 'on its way, Cancel' && busy(chip(6)) === 'at rest' && T.saves.length === 1 && T.saves[0].name === 'Doc 6.pdf', s4 + ' ' + T.saves.length);
    $('#jfSort').val('new').trigger('change');
    // how soon it says so, and can be cancelled: a small file, one that comes in parts (8 MB of its 20 in)
    S.notes[8].ATTACH_SIZE = '20971520'; await reload(); s = [];
    for (var id of [8, 9]) {
        var t0 = Date.now(), t = {}, look = function () { var $c = chip(id), k = $c.hasClass('is-loading') + ' ' + $c.hasClass('is-counted') + ' ' + $c.find('.journal-attach-size').text() + ($c.next('.journal-attach-stop').length ? ' Cancel' : ''); if (!(k in t)) t[k] = Date.now() - t0; };
        S.fetch = function (url, body, o) { var m = /^bytes=(\d+)-(\d+)/.exec((o.headers || {}).Range || ''); return m && m[1] === '0' ? Promise.resolve(new Response(new Blob([new Uint8Array(8388608)]), { status: 206, headers: { 'Content-Range': 'bytes 0-8388607/20971520', 'Content-Type': 'application/octet-stream' } }))
            : new Promise(function (res, rej) { o.signal.addEventListener('abort', function () { rej(new DOMException('aborted', 'AbortError')); }); }); };
        press(chip(id)[0]); for (var k = 0; k < 260; k++) { look(); await wait(10); } press(chip(id).next()[0]); await wait(20);
        s.push(Object.keys(t).map(function (x) { return x + ' at ' + t[x]; }).join(', '));
    }
    var when = function (x, re) { var m = re.exec(x); return m ? +m[1] : -1; }, a = when(s[0], /true false 1000 B at (\d+)/), a2 = when(s[0], /true false 1000 B Cancel at (\d+)/), c1 = when(s[1], /true true 8\.0 MB of 20\.0 MB at (\d+)/), c2 = when(s[1], /true true 8\.0 MB of 20\.0 MB Cancel at (\d+)/);
    ok('FT-get-when', a >= 300 && a < 500 && a2 >= 2000 && a2 < 2200 && c1 >= 300 && c1 < 500 && c2 >= 600 && c2 < 800 && T.saves.length === 1 && !T.toasts.length, s.join(' / '));
}
(async function () {
    var parts = { runPins: runPins, runStart: runStart, runFocus: runFocus, runOther: runOther, runPrint: runPrint, runGets: runGets };
    for (var k in parts) { try { await parts[k](); } catch (e) { ok('FT-run', false, k + ': ' + (e && (e.stack || e.message))); } }
    ok('FT-no-errors', !OUT.length, OUT.join(' | '));
    document.getElementById('out').textContent = RES.join('\n') + '\nTOTAL pass=' + NP + ' fail=' + NF;
})();
