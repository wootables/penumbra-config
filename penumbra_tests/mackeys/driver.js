// mackeys: what each surface of the page shows, read the same way on a Mac and on Windows (run.py opens the page as both and
// compares). Every scenario returns plain data; the judging is run.py's. window.__IN(name) reads a name inside main.js's closure.
(function () {
    'use strict';
    // a key name a Mac's reader should not meet (the Windows spellings, alone or in a combination; "fn+F1" is fine)
    var WIN = /(?:^|[^A-Za-z0-9_$+#&-])(?:(?:Ctrl|CTRL|Alt|ALT)(?![A-Za-z0-9_])|F(?:1[0-2]|[1-9])(?![A-Za-z0-9_-])|Page ?(?:Up|Down)(?![A-Za-z])|Backspace|[Mm]enu key)/;
    var MAC = /(?:Cmd|CMD|Option|OPTION|Control|CONTROL|fn)\+|[⌘⌥⌃]/;
    var ATTR = ['title', 'placeholder', 'data-placeholder', 'aria-label'];
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    async function until(f, ms) { var t0 = Date.now(), v; while (Date.now() - t0 < (ms || 4000)) { v = f(); if (v) { return v; } await sleep(40); } return f(); }
    function txt(el) { return el ? String(el.textContent).replace(/\s+/g, ' ').trim() : ''; }
    function list(root, sel) { return root ? Array.prototype.slice.call(root.querySelectorAll(sel)) : []; }
    function codeOf(k) { var f = /^F(\d+)$/.exec(k); return f ? 111 + (+f[1]) : ({ ' ': 32, Escape: 27, Enter: 13, Backspace: 8, Delete: 46, PageUp: 33, PageDown: 34, End: 35, Home: 36, ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40, ContextMenu: 93, ',': 188 }[k] || (/^[a-z0-9]$/i.test(k) ? k.toUpperCase().charCodeAt(0) : 0)); }
    function key(k, o) {
        o = o || {};
        var ev = new KeyboardEvent('keydown', { key: k, code: o.code || '', keyCode: o.vk || codeOf(k), which: o.vk || codeOf(k), ctrlKey: !!o.ctrl, metaKey: !!o.meta, altKey: !!o.alt, shiftKey: !!o.shift, bubbles: true, cancelable: true });
        (o.target || document.activeElement || document.body).dispatchEvent(ev);
        return ev.defaultPrevented;
    }
    // the attributes a reader meets, with their key names; the report's own cells are not the app's words
    function attrs(root) {
        var out = [];
        list(root, '[title],[placeholder],[data-placeholder],[aria-label]').forEach(function (el) {
            if (el.closest('td, .pnb-card, .pnb-key-lit')) { return; }
            ATTR.forEach(function (a) { var v = el.getAttribute(a); if (v && (WIN.test(v) || MAC.test(v))) { out.push([(el.id || el.className || el.tagName) + '@' + a, v.slice(0, 200), WIN.test(v)]); } });
        });
        return out;
    }
    function texts(root, sel) { return list(root, sel).map(txt); }
    var S = {};

    // the page as the server wrote it: every title, placeholder and label that names a key, and the aria-keyshortcuts
    S.page = async function () {
        var h = document.getElementById('headerToggleHandle');
        return { attrs: attrs(document.body), handle: h ? h.getAttribute('title') : null,
                 aria: list(document.body, '[aria-keyshortcuts]').map(function (e) { return [(e.id || e.className), e.getAttribute('aria-keyshortcuts')]; }) };
    };

    // the "?" sheet: each row's chips and words, the notes above, whether a Mac's own note is there
    S.sheet = async function () {
        window.penumbraToggleShortcutSheet(true); await sleep(80);
        var lb = document.getElementById('pnbShortcutsLightbox');
        var rows = list(lb, '.pnb-keys-table tbody tr').map(function (tr) { return [texts(tr, 'kbd'), txt(tr.cells[1])]; });
        var out = { rows: rows, intro: texts(lb, '.pnb-keys-intro'), mac: list(lb, '.pnb-keys-mac').length, want: null };
        window.penumbraToggleShortcutSheet(false);
        return out;
    };

    // Quick actions, opened with this keyboard's key: three rows' keycaps, every row's words and tips, the chip that goes back
    S.quick = async function () {
        var mac = window.__PLAT === 'MacIntel';
        var took = key('k', mac ? { meta: true, target: document.body } : { ctrl: true, target: document.body });
        await until(function () { var i = document.getElementById('pnbPaletteInput'); return i && window.PenumbraPalette && window.PenumbraPalette.ready && document.querySelector('.pnb-pal-it'); }, 8000);
        var inp = document.getElementById('pnbPaletteInput');
        async function type(v) { inp = document.getElementById('pnbPaletteInput'); inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true })); await sleep(250); }
        function row(id) { var r = document.querySelector('.pnb-pal-it[data-id="' + id + '"]'); return r ? { caps: texts(r, '.pnb-pal-keys .pnb-pal-kbd'), sub: txt(r.querySelector('.pnb-pal-sub')), why: txt(r.querySelector('.pnb-pal-why')) } : null; }
        var out = { took: took, rows: {}, left: [], seen: 0 };
        function scan() { list(document, '.pnb-pal-it').forEach(function (r) {
            out.seen++;
            var w = txt(r) + ' | ' + list(r, '[title]').map(function (e) { return e.getAttribute('title'); }).join(' | ');
            if (WIN.test(w)) { out.left.push(w.slice(0, 200)); } }); }
        scan();
        await type('download the report data'); out.rows.download = row('download'); scan();
        await type('help center'); out.rows.help = row('help'); scan();
        await type('select cells to add them up'); out.rows.cellselhelp = row('cellselhelp'); scan();
        await type('show or hide the report header'); out.rows.header = row('header'); scan();
        await type('configure cards'); out.rows.cards = row('cardsconfig'); scan();
        // a step in: the chip's own title
        await type('sort'); var go = list(document, '.pnb-pal-it').filter(function (r) { return r.querySelector('.pnb-pal-arrow'); })[0];
        if (go) { go.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); go.click(); await sleep(250); }
        var chip = document.querySelector('.pnb-pal-chip'); out.chip = chip ? chip.getAttribute('title') : null; out.stepped = !!go;
        if (window.PenumbraPalette.close) { window.PenumbraPalette.close(); }
        await sleep(60);
        return out;
    };

    // the right-click menus: the page's, a heading's, a cell's, a selection's - every item's note and tip
    function menuOf(id) {
        var m = document.getElementById(id); if (!m) { return null; }
        return list(m, '.pnb-hm-item').map(function (n) { return { act: n.getAttribute('data-act'), label: txt(n.querySelector('.pnb-hm-label')), note: txt(n.querySelector('.pnb-hm-note')), title: n.getAttribute('title') || String(jQuery(n).data('ui-tooltip-title') || '') }; });   // the tooltip widget holds the title of the row in focus
    }
    function rclick(el, pt) {
        var r = el.getBoundingClientRect(), x = pt ? pt.x : r.left + 8, y = pt ? pt.y : r.top + 8;
        el.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: x, clientY: y }));
        el.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, clientX: x, clientY: y }));
    }
    function esc() { key('Escape', { target: document.activeElement || document.body }); }
    S.menus = async function () {
        var out = {}, g = window.__ws.gap('#resultsHeader', 'right');
        if (g) { rclick(document.elementFromPoint(g.x, g.y), g); await until(function () { return document.getElementById('pnbPageMenu'); }, 1500); out.page = menuOf('pnbPageMenu'); esc(); await sleep(80); }
        var th = list(document, '#resultsTable thead th[data-column]').filter(function (x) { return x.getClientRects().length && x.getAttribute('data-column') !== '#'; })[1];
        rclick(th); await until(function () { return document.getElementById('pnbHeadMenu'); }, 1500); out.head = menuOf('pnbHeadMenu'); esc(); await sleep(80);
        var td = list(document, '#resultsTable tbody td[data-column]').filter(function (x) { return x.getClientRects().length && x.getAttribute('data-column') !== '#'; })[2];
        rclick(td); await until(function () { return document.getElementById('pnbHeadMenu'); }, 1500); out.cell = menuOf('pnbHeadMenu'); esc(); await sleep(80);
        var C = window.Penumbra.cellSel; C.clear(); C.activate(td); await sleep(40); key(' ', { ctrl: true, target: td }); await sleep(80);
        out.count = C.count();
        rclick(td); await until(function () { return document.getElementById('pnbHeadMenu'); }, 1500); out.sel = menuOf('pnbHeadMenu'); esc(); await sleep(80);
        C.clear();
        return out;
    };

    // Find: its bar's tips, its Select key (Option+A types a letter of its own on a Mac), what it says then
    S.find = async function () {
        var mac = window.__PLAT === 'MacIntel';
        var took = key('f', mac ? { meta: true, target: document.body } : { ctrl: true, target: document.body });
        var bar = await until(function () { var b = document.getElementById('pnbFindBar'); return b && !b.hidden ? b : null; }, 3000), inp = bar && bar.querySelector('.pnb-find-input');
        if (!bar) { return { took: took, bar: false }; }
        var out = { took: took, bar: true, attrs: attrs(bar), words: texts(bar, '.pnb-find-tip, #pnbFindAbout') };
        inp.focus(); inp.value = 'a'; inp.dispatchEvent(new Event('input', { bubbles: true }));
        await until(function () { var b = bar.querySelector('.pnb-find-sel'); return b && !b.disabled; }, 5000);
        out.sel = !bar.querySelector('.pnb-find-sel').disabled;
        var C = window.Penumbra.cellSel; C.clear();
        out.optA = key(mac ? 'å' : 'a', { alt: true, code: 'KeyA', target: inp }); await sleep(250);
        out.count = C.count(); out.says = txt(bar.querySelector('.pnb-find-at'));
        // a plain letter typed with Option held for another sign is not the key
        C.clear(); out.optOther = key(mac ? '∫' : 'b', { alt: true, code: 'KeyB', target: inp }); await sleep(100); out.countOther = C.count();
        window.Penumbra.find.close ? window.Penumbra.find.close() : esc();
        C.clear();
        return out;
    };

    // a toast, the tips of the loading screen, an answer of the AI panel, the help as main.js loads it
    S.words = async function () {
        var out = {};
        window.show_text("<p id='undo_text'>Hid V_NAME (CTRL+Z to undo) or <a id='zzLink' href='index.php?q=Alt+5&amp;x=Ctrl+C'>open it</a>, then press Ctrl+Space. <span id='zzVisa'>F1</span></p>", 4000); await sleep(120);
        var a = document.getElementById('zzLink'), p = document.getElementById('undo_text');
        out.toast = txt(p); out.toastHref = a ? a.getAttribute('href') : null;
        var tips = window.__IN('LOADING_TIPS').concat(window.__IN('ADMIN_LOADING_TIPS')), box = document.getElementById('loadingTip');
        out.tips = [];
        for (var i = 0; i < tips.length; i++) {
            if (!WIN.test(tips[i].replace(/<[^>]*>/g, ''))) { continue; }
            window.__IN('_showLoadingTip')(tips, i); await sleep(360);
            out.tips.push(txt(box));
        }
        var d = document.createElement('div');
        d.innerHTML = window.__IN('renderAiMarkdown')('Press **Ctrl+Space** or `Ctrl+Shift+P`, then Alt+click. An F1 visa stays.\n\n```js\nsay("Ctrl+K");\n```\n');
        out.ai = txt(d); out.aiCode = txt(d.querySelector('pre'));
        // the empty SQL editor's tip, as main.js built it (its keys are pieces of page, not a sentence)
        var cm = window.__IN('typeof editor === "undefined" ? null : editor'), ph = cm && cm.getOption && cm.getOption('placeholder');
        out.editor = ph && ph.querySelector ? txt(ph.querySelector('.pnb-cm-ph-tip')) : null;
        return out;
    };
    S.help = async function () {
        await new Promise(function (r) { window.__IN('ensureHelpLoaded')(r); });
        var box = document.getElementById('helpContentContainer'), out = { left: [], blocks: 0 };
        var LEAF = 'p,li,td,th,h1,h2,h3,h4,h5,h6,summary,dt,dd,pre,div,button,label';
        list(box, LEAF).filter(function (b) { return !b.querySelector('p,li,td,th,h1,h2,h3,h4,h5,h6,summary,dt,dd,pre,div,table') && !b.closest('.pnb-key-lit'); }).forEach(function (b) {
            out.blocks++;
            var t = txt(b); if (WIN.test(t)) { var tp = b.closest('[id$="HelpLightbox"], [id$="Lightbox"], [id$="-storage"]'); out.left.push((tp ? tp.id : '?') + ': ' + t.slice(0, 160)); }
        });
        out.attrs = attrs(box).filter(function (x) { return x[2]; });
        out.kbds = list(box, 'kbd').length; out.winOnly = list(box, '.pnb-key-win').length;
        out.ctrlKbds = list(box, 'kbd').filter(function (k) { return /^(?:Ctrl|Alt)\b/.test(k.textContent) && !k.closest('.pnb-key-lit'); }).length;
        out.lit = txt(document.getElementById('us-mac-keys')); out.asides = (box.textContent.match(/\bon a Mac\b/g) || []).length;
        return out;
    };

    // the arrows with Cmd: a Mac's caret moves in a field stay the field's; Back (Cmd+Left) never leaves a wide report
    S.arrows = async function () {
        var out = {}, ta = document.createElement('textarea'), clicks = [];
        ta.value = 'one\ntwo\nthree'; ta.id = 'zzTa'; document.body.appendChild(ta);
        ['scrollTopBtn', 'scrollBottomBtn'].forEach(function (id) {
            var b = document.getElementById(id); if (!b) { b = document.createElement('button'); b.id = id; document.body.appendChild(b); }
            b.addEventListener('click', function () { clicks.push(id); });
        });
        function press(k, o) { clicks.length = 0; var p = key(k, o); return { prevented: p, clicks: clicks.slice() }; }
        ta.focus();
        out.fieldMetaUp = press('ArrowUp', { meta: true, target: ta }); out.fieldMetaDown = press('ArrowDown', { meta: true, target: ta });
        out.fieldCtrlDown = press('ArrowDown', { ctrl: true, target: ta }); out.fieldMetaLeft = press('ArrowLeft', { meta: true, target: ta });
        ta.blur();
        out.pageMetaDown = press('ArrowDown', { meta: true, target: document.body }); out.pageMetaUp = press('ArrowUp', { meta: true, target: document.body });
        // a table wider than its box, then one that fits; the edges asked twice (the first press may still move it)
        var T = window.__IN('_pnbHorizontalScrollTargets')(), box = T[0], w0 = box.style.width, ov0 = box.style.overflowX, t = box.querySelector('table'), mw = t ? t.style.minWidth : '';
        out.targets = T.length; out.box = box.className || box.tagName;
        if (t) { t.style.minWidth = '3000px'; } box.style.width = '600px'; box.style.overflowX = 'auto'; await sleep(120);
        box.scrollLeft = 0;
        out.wide = { clips: box.scrollWidth > box.clientWidth + 2, leftEdge: key('ArrowLeft', { meta: true, target: document.body }), right: key('ArrowRight', { meta: true, target: document.body }), moved: box.scrollLeft > 0 };
        box.scrollLeft = 99999; out.wide.rightEdge = key('ArrowRight', { meta: true, target: document.body });
        box.scrollLeft = 0; out.wide.ctrlLeftEdge = key('ArrowLeft', { ctrl: true, target: document.body });
        if (t) { t.style.minWidth = '0'; t.style.width = '300px'; } box.style.width = '1200px'; await sleep(120);
        out.narrow = { clips: T.some(function (x) { return x.scrollWidth > x.clientWidth + 2; }), left: key('ArrowLeft', { meta: true, target: document.body }) };
        if (t) { t.style.minWidth = mw; t.style.width = ''; } box.style.width = w0; box.style.overflowX = ov0; ta.remove();
        return out;
    };

    // for the tooltips run.py hovers: a title written after the page loaded, the same words in a cell, one with a single key
    S.tipsSet = async function () {
        var d = document.getElementById('downloadBtn') || document.querySelector('#resultsHeader [title]');
        var td = list(document, '#resultsTable tbody td[data-column]').filter(function (x) { return x.getClientRects().length && x.getAttribute('data-column') !== '#'; })[1];
        var late = document.createElement('button'); late.id = 'zzLate'; late.textContent = 'late'; late.setAttribute('title', 'Saves it (CTRL+S), or Alt+click'); late.style.cssText = 'position:fixed;left:700px;top:300px;z-index:99999;width:80px;height:30px;';
        document.body.appendChild(late); td.id = 'zzCell'; td.setAttribute('title', 'Student pressed Ctrl+C on an F1 visa');
        return { download: d ? d.id : null, pivot: !!document.getElementById('pivotBtn') };
    };

    // every key the sheet names, pressed as this keyboard sends it: was it taken, what did it click, what opened, what is selected.
    // run.py compares the two platforms row by row: the key a Mac's reader is told must do what the Windows key does.
    // A Mac sends Option+Shift+L as the letter it types, Cmd+Shift+D as a small d, the key marked delete as Backspace.
    var OPT_SHIFT = { L: 'Ò', P: '∏' };
    function eventOf(chip) {
        if (/click|rag|rrows/.test(chip)) { return null; }
        var mac = window.__PLAT === 'MacIntel', o = {}, fn = /^fn /.test(chip), c = chip.replace(/^fn /, '');
        if (mac) { c = c.replace(/[⌃⌥⇧⌘]/g, function (x) { o[{ '⌃': 'ctrl', '⌥': 'alt', '⇧': 'shift', '⌘': 'meta' }[x]] = true; return ''; }); }
        else { c = c.replace(/\b(Ctrl|Alt|Shift)\+/g, function (x, n) { o[n.toLowerCase()] = true; return ''; }); }
        var k = (mac ? (fn ? { '↑': 'PageUp', '↓': 'PageDown', '←': 'Home', '→': 'End' } : { '↑': 'ArrowUp', '↓': 'ArrowDown', '←': 'ArrowLeft', '→': 'ArrowRight' })
            : { Up: 'ArrowUp', Down: 'ArrowDown', Left: 'ArrowLeft', Right: 'ArrowRight', 'Page Up': 'PageUp', 'Page Down': 'PageDown', 'Menu key': 'ContextMenu' })[c]
            || { Space: ' ', Delete: mac ? 'Backspace' : 'Delete' }[c] || c;
        if (!o.ctrl && !o.meta && !o.alt && !o.shift && !/^(?:F\d+|Page\w+|Home|End|Delete|Backspace|ContextMenu)$/.test(k)) { return null; }   // a single key, Enter, Esc: the same on both
        if (/^[A-Z]$/.test(k)) { o.code = 'Key' + k; o.vk = k.charCodeAt(0); k = (mac && o.alt) ? (OPT_SHIFT[k] || k) : ((mac || !o.shift) ? k.toLowerCase() : k); }
        return { k: k, o: o };
    }
    S.press = async function () {
        window.penumbraToggleShortcutSheet(true); await sleep(80);
        var todo = [], C = window.Penumbra.cellSel, rec = [], said = [], mac = window.__PLAT === 'MacIntel';
        list(document.getElementById('pnbShortcutsLightbox'), 'h4').forEach(function (h) {
            if (!/Anywhere on the page|In the table|Admin console/.test(txt(h))) { return; }
            var t = h.nextElementSibling; while (t && t.tagName !== 'TABLE') { t = t.nextElementSibling; }
            list(t, 'tbody tr').forEach(function (tr, i) { texts(tr, 'kbd').forEach(function (c, n) { var e = eventOf(c); if (e) { todo.push({ at: txt(h).slice(0, 12) + '/' + i + '/' + n, chip: c, label: txt(tr.cells[1]).slice(0, 70), e: e }); } }); });
        });
        window.penumbraToggleShortcutSheet(false); await sleep(60);
        // what a key clicks is noted, not done: no dialog of this half-page opens over the next key
        var trig = jQuery.event.trigger, click = HTMLElement.prototype.click, show = window.show_text;
        jQuery.event.trigger = function (ev, data, el) { if ((ev && ev.type || ev) === 'click' && el && el.nodeType === 1) { rec.push(el.id || el.className || el.tagName); return; } return trig.apply(this, arguments); };
        HTMLElement.prototype.click = function () { rec.push(this.id || this.className || this.tagName); };
        window.show_text = function (h) { said.push(String(h).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60)); };
        function open() { return list(document.body, '.help-lightbox, .lightbox, .ui-dialog, [role="dialog"], [role="menu"], #settingsPanel.is-open, #pnbFindBar, #pnbPalette').filter(function (x) { return x.getClientRects().length && !x.hidden; }).map(function (x) { return x.id || x.className; }); }
        function cell(n) { return list(document, '#resultsTable tbody tr').filter(function (r) { return r.getClientRects().length; })[3].querySelectorAll('td[data-column]')[n]; }
        // everything a key opened is put away again: the next one meets the page, not a dialog
        async function tidy() {
            var i, left;
            for (i = 0; i < 12; i++) {
                left = open();
                if (!left.length && !window.__IN('_pnbHotkeyUiBusy()')) { return []; }
                if (document.querySelector('.pnb-hm')) { key('Escape'); }   // a menu closes itself and gives the focus back
                if (window.PenumbraPalette && window.PenumbraPalette.isOpen && window.PenumbraPalette.isOpen()) { window.PenumbraPalette.close(); }
                if (window.Penumbra.find && window.Penumbra.find.close) { window.Penumbra.find.close(); }
                jQuery('#settingsPanel').removeClass('is-open');
                list(document, '.help-lightbox, .lightbox, .infobox-overlay, .modal-prompt-overlay').forEach(function (x) { x.style.display = 'none'; });
                list(document, '.ui-dialog, [role="dialog"]').forEach(function (x) { if (x.getClientRects().length && !x.hidden) { x.style.display = 'none'; } });
                await sleep(60);
            }
            return left;
        }
        function page(id) { var b = document.getElementById(id); if (b && !b.disabled) { click.call(b); } }
        // a page where the key has something to do: the second page of rows, the window at its end, a table wider than its box
        async function setUp(t) {
            var box, tb;
            if (/^Next or previous|^First or last page/.test(t.label) && /^(?:PageUp|Home)$/.test(t.e.k)) { page('nextPageBtn'); await sleep(150); return function () { page('firstPageBtn'); }; }
            if (/^Scroll the table/.test(t.label) && t.e.k === 'PageDown') { window.scrollTo(0, 1e6); await sleep(60); return function () { window.scrollTo(0, 0); }; }
            if (/^Scroll the table/.test(t.label) && t.e.k === 'PageUp') { box = window.__IN('_pnbVisibleResultsWrapper()'); box.scrollTop = 600; await sleep(60); return function () { box.scrollTop = 0; }; }
            if (/^Scroll a wide table/.test(t.label)) {
                box = window.__IN('_pnbHorizontalScrollTargets')()[0]; tb = box.querySelector('table');
                var was = [box.style.width, box.style.overflowX, tb.style.minWidth];
                tb.style.minWidth = '3000px'; box.style.width = '600px'; box.style.overflowX = 'auto'; await sleep(120); box.scrollLeft = 500;
                return function () { box.style.width = was[0]; box.style.overflowX = was[1]; tb.style.minWidth = was[2]; box.scrollLeft = 0; };
            }
            return null;
        }
        var out = { keys: [], stuck: [] }, ctx = 0, copied = null;
        function count() { ctx++; }
        window.addEventListener('contextmenu', count, true);
        try {
            for (var i = 0; i < todo.length; i++) {
                var t = todo[i], grid = /^In the table/.test(t.at), ed = /^Editor: /.test(t.label), td = null, cm = null, undo = null;
                var stuck = await tidy(); if (stuck.length) { out.stuck.push([t.chip, stuck]); }
                if (document.activeElement && document.activeElement !== document.body) { document.activeElement.blur(); }
                C.clear(); window.scrollTo(0, 0); undo = await setUp(t);
                if (grid) { td = cell(2); C.activate(td); await sleep(30); if (/^(?:Delete|Backspace)$/.test(t.e.k)) { key(' ', { ctrl: true, target: document.activeElement || td }); await sleep(40); } }
                if (ed) { cm = window.__IN('editor'); cm.setValue('SELECT *\nFROM (\n  SELECT 1 AS A\n) x'); cm.setCursor({ line: 0, ch: 3 }); cm.focus(); await sleep(40); }
                var was = open(); rec.length = 0; said.length = 0; ctx = 0; copied = null;
                var o = {}; for (var p in t.e.o) { o[p] = t.e.o[p]; }
                o.target = ed ? cm.getInputField() : (grid ? (document.activeElement || td) : document.body);
                var took = key(t.e.k, o), self = took, ev;
                // the browser's own part, on both: its copy key sends a copy event to the element with the focus
                if (!took && /^Copy the selection/.test(t.label)) { ev = new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: new DataTransfer() }); took = !o.target.dispatchEvent(ev); copied = ev.clipboardData.getData('text/plain').slice(0, 60); }
                // the browser's own part, off a Mac: Shift+F10 and the Menu key send a contextmenu event to the element with the focus
                if (!took && !mac && ((t.e.k === 'F10' && o.shift) || t.e.k === 'ContextMenu')) { took = !o.target.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, button: 0, clientX: 30, clientY: 30 })); }
                await sleep(90);
                var now = open().filter(function (x) { return was.indexOf(x) < 0; }), ae = document.activeElement, mr = now.length && document.querySelector('.pnb-hm') ? document.querySelector('.pnb-hm').getBoundingClientRect() : null;
                out.keys.push({ at: t.at, chip: t.chip, label: t.label, self: self, took: took, clicks: rec.slice(), opened: now, sel: C.count(), ctx: ctx, copied: copied,
                    inMenu: !!(ae && ae.closest && ae.closest('.pnb-hm')), place: mr ? [Math.round(mr.left), Math.round(mr.top)] : null,   // from the keyboard a menu drops from the cell, not from a pointer
                    on: grid && ae && ae.tagName === 'TD' ? ae.getAttribute('data-column') + '/' + ae.parentNode.rowIndex : '', said: said.length,
                    menu: now.length && document.querySelector('.pnb-hm') ? list(document, '.pnb-hm .pnb-hm-item').length : 0,
                    edit: ed ? [list(document, '.CodeMirror-hints').length, cm.getAllMarks().filter(function (m) { return m.__isFold; }).length] : null });
                if (ed) { list(document, '.CodeMirror-hints').forEach(function (x) { x.remove(); }); cm.setValue(''); cm.getInputField().blur(); }
                if (undo) { undo(); await sleep(60); }
            }
            out.stuckEnd = await tidy();
            // Shift+F10 on its own: a control that takes the key itself (a card, a chart's cog, a pivot's chip) gets no second menu;
            // F10 with other keys is not the menu's; held down it is asked for once
            var b1 = document.createElement('button'), b2 = document.createElement('button'), seen = null;
            b1.textContent = b2.textContent = 'zz'; document.body.appendChild(b1); document.body.appendChild(b2);
            b1.addEventListener('keydown', function (e) { e.preventDefault(); });
            b2.addEventListener('contextmenu', function (e) { seen = [e.button, e.ctrlKey, e.shiftKey, e.cancelable, e.view === window]; e.stopPropagation(); });
            function menus(el, o) { ctx = 0; el.focus(); o.target = el; var p = key('F10', o); return [ctx, p]; }
            out.f10 = { own: menus(b1, { shift: true })[0], plain: menus(b2, {})[0], cmd: menus(b2, { shift: true, meta: true })[0], opt: menus(b2, { shift: true, alt: true })[0] };
            seen = null; out.f10.free = menus(b2, { shift: true }); out.f10.seen = seen;   // nobody took the event: the key stays the browser's
            ctx = 0; b2.focus(); b2.dispatchEvent(new KeyboardEvent('keydown', { key: 'F10', keyCode: 121, shiftKey: true, repeat: true, bubbles: true, cancelable: true })); out.f10.held = ctx;
            // the console in its own window: a page of its own, which main.js announces
            var fr = document.createElement('iframe'), fd, fb, popped = 0; document.body.appendChild(fr); fd = fr.contentDocument;
            fd.body.innerHTML = '<button id="zzPop">Run</button>'; fb = fd.getElementById('zzPop');
            fr.contentWindow.addEventListener('contextmenu', function () { popped++; }, true);
            document.dispatchEvent(new CustomEvent('penumbra:console-window', { detail: { doc: fd } }));
            fb.focus(); ctx = 0; fb.dispatchEvent(new fr.contentWindow.KeyboardEvent('keydown', { key: 'F10', keyCode: 121, shiftKey: true, bubbles: true, cancelable: true }));
            out.f10.pop = [popped, ctx];
            b1.remove(); b2.remove(); fr.remove();
        } finally { window.removeEventListener('contextmenu', count, true); jQuery.event.trigger = trig; HTMLElement.prototype.click = click; window.show_text = show; }
        C.clear();
        return out;
    };

    window.__mk = { S: S, WIN: WIN.source };
})();
