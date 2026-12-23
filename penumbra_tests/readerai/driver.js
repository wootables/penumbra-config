// readerai suite - page half (2026-12-19): Ask about this report (js/penumbra_reader_ai.js, loaded on first use by
// main.js's window.Penumbra.readerAi) on the REAL main.js with the action list, the grouping dialog, the pivot builder,
// the chart builder and Quick actions. ai_reader.php and viz_describe.php are faked here: every body sent is kept
// (SENT, DESC) and each scenario sets the answers. The figures a summary should send are worked out HERE from the
// fixture rows (window.__rowsFixture), not with the module's own readings.
//   xopen     the toolbar button (Enter on it): the module and its css load on first use; the panel (a dialog, the
//             title, the box, the examples from the columns, the privacy line); Esc closes it and the focus goes back
//             (to the toolbar's button when what opened it is gone);
//             an empty question sends nothing; Quick actions' row opens it, the typed words ask it
//   xview     an example asked: the plan's request (the question, the report, the rows, the columns and their kinds,
//             no @@JSON column, what the page cannot do now), the steps applied, Undo takes them back
//   xretry    steps the page refuses: asked again once with the refusal; refused twice, or by the fallback, shown
//   xsum      a summary over a filter: the filter's text not sent, no row's values and no group's name in any request,
//             the figures (rows, group totals, shares, the others, periods, changes, a date, an average, a median),
//             the paragraph filled in and escaped, the figures listed, no Undo for a summary
//   xnames    the pilot's names: the filter's text and the groups' names sent, the privacy line says so
//   xguard    the number check: guard_cases.json (the PHP twin's cases), a paragraph the server dropped, a number, an
//             unknown placeholder, a rise written as a fall and a fall as a rise
//   xchart    a chart: the steps, the chart builder opened, the Describe box given the words; Undo closes the builder
//             and takes the steps back; refused where the chart button is not offered
//   xnone     a 'none' answer's note (escaped), the plan's problems, the endpoint's errors (429, unreachable, 502, an
//             error answer), one question at a time, an answer after the panel closed dropped, a snapshot comparison
//   gsum      on a grouping: the grouping described, the figures over every row, every group closed too
//   psum      over a pivot: the pivot described, the figures over every row
//   xvalue    (raifix) a filter's values counted before any step runs: a value no row holds refused, the values that
//             come close offered as buttons, one picked runs the same steps with it (no new question), the focus kept
//             in the box after the pick and after Undo; a value set's guess listed, != a guess, a filter that would keep
//             no row with the one already on, a clear before it counted from the empty box
//   xrail     (raifix) the floating buttons: the panel sits to their left, follows them when they move, goes over them
//             where there is no room, back in its corner once they are hidden
//   pfilt     (raifix) over a pivot: a filter step narrows the rows it counts (the pivot kept), the summary's figures
//             from those rows, Undo takes the filter off; a guessed value refused and picked there
//   xyear     (yearcol) V_DATE holds plain years, as awdspon's FY does: asked by fiscal year (and by year and month), the
//             figures come out by year, each once; asked by month (a cycle), no period, every row counted as not placed;
//             (viewfix) the years sent with the columns: dates, plain years, a text column of FY 2025 / FY25, none for a
//             text column with one other value in it
//   xpal      (viewfix) Quick actions' order for a sentence: the reader AI's row first, Ask Jarvis (an editor) and Ask
//             help under it; under what the box runs itself, and under Ask help for how to do a thing; never on another
//             report; a flat table closed to its viewers offers only examples it can answer
//   pshut     (viewfix) a report that keeps its pivot for its viewers, as &noadm shows it: what is closed is told to the
//             AI before it plans, the examples and the rows offer no chart, a plan to leave the pivot is refused
(function () {
    var SCN = window.__SCN;
    var R = { scn: SCN, chk: {}, info: {}, errors: [] };
    window.addEventListener('error', function (e) { if (e && e.target && e.target !== window && e.target.tagName) return; R.errors.push(String(e.message || e)); }, false);
    window.addEventListener('unhandledrejection', function (e) { R.errors.push('unhandled: ' + String(e.reason && e.reason.message || e.reason)); });
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(25); return fn(); }
    function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    function set(k, v, info) { R.chk[k] = !!v; if (info !== undefined) R.info[k] = info; }
    function go(p, ms) { return Promise.race([Promise.resolve(p), sleep(ms || 30000).then(function () { return { timeout: true }; })]); }
    function X() { return window.Penumbra.actions; }
    function HM() { return window.Penumbra.headerMenu; }
    function RA() { return window.PenumbraReaderAi; }
    function el(id) { return document.getElementById(id); }
    function panel() { return el('pnbReaderAi'); }
    function isOpen() { var p = panel(); return !!p && !p.hidden && $(p).is(':visible'); }
    function txt(e) { return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; }
    function outText() { return txt(el('pnbRaiOut')); }
    function errText() { var e = el('pnbRaiErr'); return e ? e.textContent : ''; }
    function undoShown() { var b = el('pnbRaiUndo'); return !!b && !b.hidden && $(b).is(':visible'); }
    function askReady() { var b = el('pnbRaiAsk'); return !!b && !b.disabled; }
    async function idle(ms) { await until(function () { return askReady(); }, ms || 30000); await sleep(80); }
    async function calm() { await until(function () { return !$('#loadingOverlay').is(':visible'); }, 20000); await sleep(150); }
    function ths() { return Array.prototype.slice.call(document.querySelectorAll('#tableHeader th')); }
    function th(name) { return ths().filter(function (x) { return x.getAttribute('data-colname') === name; })[0] || null; }
    function vis(name) { var t = th(name); return !!t && t.style.display !== 'none'; }
    function keptTrs() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable > tbody > tr'), function (tr) { return !tr.classList.contains('search-hidden'); }); }
    function keptVals(name) { var i = ths().indexOf(th(name)); return keptTrs().map(function (tr) { var td = tr.children[i]; return td ? td.textContent.trim() : null; }); }
    function sig() { return JSON.stringify([HM().sortKeys(), HM().layout(), String($('#tableSearch').val() || ''), String(window._pnbAppliedSearch || '')]); }
    function unavailFrom(d) { var u = {}; ((d && d.actions) || []).forEach(function (a) { if (a && a.available !== true && a.action) u[a.action] = String(a.available); }); return u; }
    function lightbox() { return $('#visualizationLightbox').is(':visible'); }

    // ------------------------------------------------------------------ the fake endpoints
    var SENT = [], DESC = [], PLAN = null, WRITE = null, DESCRIBE = null;
    function bodies(phase) { return SENT.filter(function (s) { return s.body && s.body.phase === phase; }); }
    function lastBody(phase) { var l = bodies(phase); return l.length ? l[l.length - 1].body : null; }
    function fakeXhr(ans) {
        var d = jQuery.Deferred(), p = d.promise(), fin = false;
        p.abort = function () { if (fin) return; fin = true; d.reject({ status: 0, statusText: 'abort' }, 'abort', 'abort'); };
        setTimeout(function () {
            if (fin) return;
            fin = true;
            if (ans.http === 200) d.resolve(ans.json, 'success', { status: 200 });
            else d.reject({ status: ans.http, responseJSON: ans.json || undefined, responseText: ans.json ? JSON.stringify(ans.json) : '' }, 'error', '');
        }, ans.delay || 0);
        return p;
    }
    function installFakes() {
        var real = jQuery.ajax;
        jQuery.ajax = function (a, b) {
            var opts = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {});
            var url = String(opts.url || '');
            if (/(^|\/)ai_reader\.php/.test(url)) {
                var body = {};
                try { body = JSON.parse(opts.data); } catch (e) { body = { unreadable: String(opts.data) }; }
                SENT.push({ raw: String(opts.data || ''), body: body, method: String(opts.method || opts.type || ''), ctype: String(opts.contentType || '') });
                var fn = (body.phase === 'write') ? WRITE : PLAN;
                return fakeXhr(fn ? fn(body, SENT.length) : { http: 500, json: { status: 'error', message: 'no answer set for ' + body.phase } });
            }
            if (/(^|\/)viz_describe\.php/.test(url)) {
                var db = {};
                try { db = JSON.parse(opts.data); } catch (e) { }
                DESC.push(db);
                return fakeXhr(DESCRIBE ? DESCRIBE(db) : { http: 200, json: { status: 'ok', spec: { type: 'bar', x: 'V_STATUS', y: 'V_AMOUNT', agg: 'sum' } }, delay: 150 });
            }
            return real.apply(this, arguments);
        };
    }
    function planAns(o, delay) {
        var j = { status: 'ok', answer: 'view', steps: [], figures: [], chart: '', note: '', problems: [], fallback: false, model: 'claude-haiku-5-5', names: false, ms: 4 };
        Object.keys(o || {}).forEach(function (k) { j[k] = o[k]; });
        return { http: 200, json: j, delay: delay || 30 };
    }
    function writeAns(text, delay) { return { http: 200, json: { status: 'ok', answered: true, text: text, fallback: false, model: 'claude-haiku-5-5', ms: 4 }, delay: delay || 30 }; }
    function factBy(body, says) { return ((body && body.facts) || []).filter(function (f) { return f.says === says; })[0] || null; }
    function idOf(body, says) { var f = factBy(body, says); return f ? f.id : 'f999'; }
    function labelsOf(body, of) { return ((body && body.labels) || []).filter(function (l) { return l.of === of; }); }
    // ask through main.js's entry (the module loads on the first one); the promise is the whole answer's
    async function asked(q, ms) { var r = await go(window.Penumbra.readerAi.open(q, true), ms || 40000); await sleep(60); return r; }

    // ------------------------------------------------------------------ the fixture, read on its own
    var FX = window.__rowsFixture || [];
    var NAMES_OFF = 'Your question, the column names and the years their dates cover go to an AI service (Claude). Rows are not sent: a summary is written from totals worked out on this page.';
    var NAMES_ON = 'Your question, the column names, the years their dates cover and, for a summary, the names of the groups it lists go to an AI service (Claude). Rows are not sent.';
    var INJ = 'zz <img src=x onerror=window.__raiXss=1 ';   // no closing '>': the tag strip cannot take it out
    function decode(s) { var t = document.createElement('textarea'); t.innerHTML = String(s); return t.value; }
    function ctext(raw) {   // a cell's text: entities decoded, @@HTML and tags taken off
        if (raw === null || raw === undefined) return '';
        var v = decode(String(raw));
        if (v.indexOf('@@HTML') === 0) v = v.substring(6);
        return v.replace(/<[^>]*>/g, '').trim();
    }
    function money(raw) { var t = ctext(raw); return t === '' ? NaN : parseFloat(t.replace(/[$,\s]/g, '')); }
    function pad2(n) { return (n < 10 ? '0' : '') + n; }
    function mdy(raw) { var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(ctext(raw)); return m ? { y: +m[3], iso: m[3] + '-' + pad2(+m[1]) + '-' + pad2(+m[2]) } : null; }
    function r4(v) { return Math.round(v * 1e4) / 1e4; }
    function near(a, b) { return typeof a === 'number' && typeof b === 'number' && isFinite(a) && isFinite(b) && Math.abs(a - b) <= 0.006; }
    function sumOf(rows, f) { var s = 0; rows.forEach(function (r) { var v = f(r); if (isFinite(v)) s += v; }); return s; }
    function amt(rows) { return sumOf(rows, function (r) { return money(r.V_AMOUNT); }); }
    function hamt(r) { return money(r.H_AMT); }
    function groupsOf(rows, key) {
        var m = new Map();
        rows.forEach(function (r) { var k = ctext(r[key]); if (k === '') k = '(blank)'; if (!m.has(k)) m.set(k, []); m.get(k).push(r); });
        return m;
    }
    function ranked(rows, key, val) {   // value high to low, then more rows, then the name
        var list = [];
        groupsOf(rows, key).forEach(function (rs, name) { list.push({ name: name, rows: rs, v: val(rs) }); });
        list.sort(function (x, y) { return (y.v - x.v) || (y.rows.length - x.rows.length) || (x.name < y.name ? -1 : (x.name > y.name ? 1 : 0)); });
        return list;
    }
    function byYear(rows) {
        var Y = new Map();
        rows.forEach(function (r) { var d = mdy(r.V_DATE); if (!d) return; if (!Y.has(d.y)) Y.set(d.y, []); Y.get(d.y).push(r); });
        var ys = Array.from(Y.keys()).sort(function (a, b) { return a - b; });
        return ys.map(function (y) { return { y: y, rows: Y.get(y) }; });
    }
    function spanOf(rows, key) {   // (viewfix) the first and the last year of a column of dates
        var ys = rows.map(function (r) { var m = /(?:19|20)\d\d/.exec(ctext(r[key || 'V_DATE'])); return m ? +m[0] : 0; }).filter(Boolean);
        return [Math.min.apply(null, ys), Math.max.apply(null, ys)];
    }
    function median(vals) { vals = vals.slice().sort(function (a, b) { return a - b; }); var n = vals.length; return n % 2 ? vals[(n - 1) / 2] : (vals[n / 2 - 1] + vals[n / 2]) / 2; }
    // a checker of one write body's facts: want(says, value, kind) notes what did not match
    function checker(body) {
        var bad = [];
        function want(says, v, kind) {
            var f = factBy(body, says), good = !!f && (typeof v === 'string' ? f.value === v : near(f.value, r4(v))) && (!kind || f.kind === kind);
            if (!good) bad.push({ says: says, want: (typeof v === 'string') ? v : r4(v), got: f ? f.value : 'missing', kind: f ? f.kind : null });
            return good;
        }
        return { want: want, bad: bad };
    }
    // a row's values must never be sent; a group's name only where the pilot allows names
    function leaks(raw, extra) {
        var hits = [];
        FX.forEach(function (r) { [r.V_NAME, r.V_ID, r.H_TEXT, r.V_AMOUNT, r.V_DATE].forEach(function (v) { if (v && raw.indexOf(String(v)) !== -1 && hits.length < 12) hits.push(String(v)); }); });
        ['North', 'South', 'East', 'West', 'Central', 'Tier 1', 'Tier 2', 'Tier 3', 'R&D', "O'Brien", 'A & B & C', 'plain', 'Open', 'Closed', 'Pending']
            .forEach(function (v) { if (raw.indexOf('"' + v + '"') !== -1) hits.push(v); });
        (extra || []).forEach(function (v) { if (raw.indexOf(v) !== -1) hits.push(v); });
        return hits;
    }

    async function boot() {
        if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 150000))) throw new Error('boot: never loaded');
        if (!(await until(function () { var P = window.Penumbra || {}; return !!(P.colMenu && P.cards && P.headerMenu && window.PenumbraPalette && window.PenumbraPalette.boot); }, 20000))) throw new Error('no column menu, cards or palette');
        if (/^g/.test(SCN) && !(await until(function () { return document.body.classList.contains('group-mode-active') && $('#groupedResultsContainer').children('.group-wrapper').length > 0; }, 20000))) throw new Error('no grouping on screen');
        if (/^p/.test(SCN) && !(await until(function () { return document.querySelectorAll('#pivotResultTable tbody td[data-agg-idx]').length > 0; }, 20000))) throw new Error('no pivot value cells');
        if (/^x/.test(SCN) && !(await until(function () { return keptTrs().length > 0; }, 20000))) throw new Error('no table rows');
        await sleep(600);
        window.__toasts = [];
        window.show_text = function (html) { window.__toasts.push(String(html)); };
        window.__confirms = 0; window.confirm = function () { window.__confirms++; return true; };
        window.__alerts = 0; window.alert = function () { window.__alerts++; };
        installFakes();
        history.replaceState(null, '', location.pathname + location.search + '&id=lrfix');   // the report's short id, as index.php?id= gives it
        if (!window.Penumbra || !window.Penumbra.actions) throw new Error('no window.Penumbra.actions');
        if (!window.Penumbra.readerAi || !window.Penumbra.readerHost) throw new Error('no window.Penumbra.readerAi / readerHost (main.js)');
        if (!window.PENUMBRA_READERAI_ASSETS) throw new Error('no PENUMBRA_READERAI_ASSETS (index.php)');
    }
    async function filterOpen() {
        var r = await go(X().apply({ action: 'filter', condition: 'V_STATUS = Open' }), 30000);
        await calm();
        var want = FX.filter(function (x) { return x.V_STATUS === 'Open'; });
        var kept = keptTrs().length;
        R.info.filter = { r: r, kept: kept, want: want.length };
        if (!r || r.ok !== true || kept !== want.length) throw new Error('the filter V_STATUS = Open did not keep the Open rows: ' + JSON.stringify(R.info.filter));
        return want;
    }

    // ------------------------------------------------------------------ Quick actions
    function PP() { return window.PenumbraPalette || null; }
    function pbox() { return el('pnbPalette'); }
    function pinput() { return el('pnbPaletteInput'); }
    function prows() { return (PP() && PP().rows) ? PP().rows() : []; }
    function key(k, o) {
        o = o || {};
        var t = o.target || document.activeElement || document.body;
        return !t.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ctrlKey: !!o.ctrl, metaKey: !!o.meta, shiftKey: !!o.shift, altKey: !!o.alt }));
    }
    async function palOpen(text) {
        if (pbox() && PP() && PP().isOpen && PP().isOpen()) { key('Escape', { target: pinput() }); await sleep(80); }
        var a = document.activeElement;
        if (a && a !== document.body && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) { try { a.blur(); } catch (e) { } }
        key('k', { ctrl: true, target: document.activeElement || document.body });
        if (!(await until(function () { return !!pbox() && PP() && PP().mode && PP().mode() === 'root'; }, 8000))) return false;
        if (text) { var i = pinput(); i.value = text; i.dispatchEvent(new Event('input', { bubbles: true })); }
        await sleep(150);
        return true;
    }
    function prow(text, exact) { var rs = prows(); for (var i = 0; i < rs.length; i++) { if (exact ? rs[i].text === text : rs[i].text.indexOf(text) === 0) return { i: i, r: rs[i] }; } return null; }
    async function palRun(i) { if (PP().select) PP().select(i); await sleep(40); key('Enter', { target: pinput() }); await sleep(150); }

    var SC = {};
    SC.xopen = async function () {
        var btn = el('readerAiBtn');
        set('lazyBefore', !window.PenumbraReaderAi && !document.querySelector('script[src*="penumbra_reader_ai"]') && !el('pnbReaderAiCss') && !panel() && !!btn
            && btn.getAttribute('role') === 'button' && btn.getAttribute('tabindex') === '0' && btn.getAttribute('aria-label') === 'Ask about this report',
            { mod: !!window.PenumbraReaderAi, btn: !!btn });
        PLAN = function () { return planAns({ answer: 'none', note: 'That is not something this can do.' }); };
        // Enter on the toolbar button (the toolbar icons' own key handler presses it)
        btn.focus();
        $(btn).trigger($.Event('keydown', { which: 13, keyCode: 13, key: 'Enter' }));
        var up = await until(function () { return isOpen(); }, 15000);
        var css = await until(function () { var p = panel(); return !!p && getComputedStyle(p).position === 'fixed'; }, 8000);
        var lnk = el('pnbReaderAiCss');
        set('lazyAfter', up && css && !!window.PenumbraReaderAi && document.querySelectorAll('script[src="penumbra_reader_ai.js?v=1"]').length === 1
            && !!lnk && /penumbra_reader_ai\.css\?v=1$/.test(lnk.getAttribute('href') || '') && lnk.parentNode === document.head
            && !window.__toasts.some(function (t) { return /could not be loaded/.test(t); }),
            { up: up, css: css, link: lnk && lnk.getAttribute('href'), toasts: window.__toasts });
        if (!up) return;
        await until(function () { return document.activeElement === el('pnbRaiInput'); }, 3000);
        var p = panel(), inp = el('pnbRaiInput');
        set('opened', p.getAttribute('role') === 'dialog' && p.getAttribute('aria-modal') === 'false' && p.getAttribute('aria-labelledby') === 'pnbRaiTitle'
            && txt(el('pnbRaiTitle')) === 'Ask about this report' && document.activeElement === inp && inp.maxLength === 300 && txt(el('pnbRaiAsk')) === 'Ask' && askReady()
            && !undoShown() && outText() === '' && errText() === '',
            { ae: document.activeElement && (document.activeElement.id || document.activeElement.tagName), max: inp.maxLength, ask: txt(el('pnbRaiAsk')) });
        var ex = Array.prototype.map.call(document.querySelectorAll('#pnbRaiExamples button'), function (b) { return [txt(b), b.getAttribute('data-q')]; });
        var WANT = ['Total V_AMOUNT by V_STATUS', 'Sort by V_AMOUNT, largest first', 'Chart V_AMOUNT by year of V_DATE'];
        set('examples', same(ex.map(function (e) { return e[0]; }), WANT) && ex.every(function (e) { return e[0] === e[1]; }), ex);
        set('privacy', txt(el('pnbRaiPrivacy')) === NAMES_OFF, txt(el('pnbRaiPrivacy')));
        // Esc in the box closes the panel; the focus goes back to the button
        inp.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await sleep(120);
        set('escClose', !isOpen() && document.activeElement === btn, { open: isOpen(), ae: document.activeElement && (document.activeElement.id || document.activeElement.tagName) });
        // opened from what is gone once it closes (Quick actions' box, closed by then): the focus goes to the toolbar's button
        var tmp = document.createElement('button');
        tmp.type = 'button'; tmp.textContent = 'opener'; document.body.appendChild(tmp); tmp.focus();
        await go(window.Penumbra.readerAi.open('', false));
        await until(function () { return document.activeElement === el('pnbRaiInput'); }, 3000);
        tmp.parentNode.removeChild(tmp);
        el('pnbRaiInput').dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        await sleep(120);
        set('escNoOpener', !isOpen() && document.activeElement === btn, { open: isOpen(), ae: document.activeElement && (document.activeElement.id || document.activeElement.tagName) });
        // an empty question sends nothing
        await go(window.Penumbra.readerAi.open('', false));
        inp.value = '   ';
        var n0 = SENT.length;
        el('pnbRaiAsk').click();
        await sleep(200);
        set('emptyAsk', SENT.length === n0 && errText() === 'Type a question first.' && askReady(), { sent: SENT.length - n0, err: errText() });
        // Quick actions: the row, run; the typed words, asked
        RA().close();
        await sleep(80);
        var o1 = await palOpen('ask about'), row = prow('Ask about this report', true);
        set('palStatic', o1 && !!row && !row.r.off && row.r.sub === 'a question in plain words: a view, a chart or a short summary',
            { open: o1, row: row && row.r, texts: prows().slice(0, 12).map(function (r) { return r.section + ' | ' + r.text; }) });
        if (row) {
            await palRun(row.i);
            var u2 = await until(function () { return isOpen(); }, 6000);
            set('palStaticRun', u2 && !(PP().isOpen && PP().isOpen()) && el('pnbRaiInput').value.trim() === '' && SENT.length === n0,
                { open: u2, palOpen: !!(PP().isOpen && PP().isOpen()), box: el('pnbRaiInput').value, sent: SENT.length - n0 });
        }
        RA().close();
        await sleep(80);
        var Q = 'Total V_AMOUNT by V_STATUS';
        var o2 = await palOpen(Q), row2 = prow('Ask about this report: ' + Q, true);
        if (row2) {
            await palRun(row2.i);
            await until(function () { return SENT.length > n0; }, 8000);
            await idle(15000);
        }
        var b2 = lastBody('plan');
        set('palTyped', o2 && !!row2 && row2.r.sub === 'a view, a chart or a short summary of the rows in view' && isOpen() && !!b2 && b2.question === Q
            && /That is not something this can do\./.test(outText()),
            { open: o2, row: row2 && row2.r, q: b2 && b2.question, out: outText(), texts: prows().slice(0, 12).map(function (r) { return r.section + ' | ' + r.text; }) });
    };

    SC.xview = async function () {
        var STEPS = [{ action: 'sort', column: 'V_AMOUNT', direction: 'desc' }, { action: 'hide', column: 'V_LINK' }];
        PLAN = function () { return planAns({ answer: 'view', steps: STEPS }); };
        var k0 = HM().sortKeys(), s0 = sig(), d0 = await go(X().describe()), ck = await go(X().check(STEPS));
        await go(window.Penumbra.readerAi.open('', false));
        await until(function () { return document.querySelectorAll('#pnbRaiExamples button').length > 0; }, 5000);
        var exb = Array.prototype.filter.call(document.querySelectorAll('#pnbRaiExamples button'), function (b) { return b.getAttribute('data-q') === 'Sort by V_AMOUNT, largest first'; })[0];
        if (!exb) throw new Error('no example to press');
        exb.click();
        await until(function () { return SENT.length > 0; }, 8000);
        await idle(20000);
        var s = SENT[0] || {}, b = s.body || {};
        var keysOk = same(Object.keys(b).sort(), ['columns', 'filtered', 'phase', 'question', 'report', 'rows', 'title', 'unavailable', 'view']);
        set('planBody', SENT.length === 1 && keysOk && s.method.toUpperCase() === 'POST' && /application\/json/.test(s.ctype) && b.phase === 'plan' && b.report === 'lrfix'
            && b.question === 'Sort by V_AMOUNT, largest first' && typeof b.title === 'string' && b.title !== '' && b.rows === FX.length && b.filtered === false
            && b.view && b.view.view === 'table' && b.view.filter === '' && same(b.view.sort, []) && !b.view.groupedBy && !b.view.pivot,
            { n: SENT.length, keys: Object.keys(b), method: s.method, ctype: s.ctype, report: b.report, q: b.question, title: b.title, rows: b.rows, view: b.view });
        var cols = b.columns || [], by = {};
        cols.forEach(function (c) { by[c.name] = c; });
        var names = (window.__COLS || []).filter(function (c) { return c !== 'H_JSON'; });
        var hg = new Set(FX.map(function (r) { return String(r.H_GROUP === null || r.H_GROUP === undefined ? '' : r.H_GROUP).trim(); }).filter(Boolean)).size;
        set('planCols', same(cols.map(function (c) { return c.name; }), names) && !by.H_JSON && by.V_AMOUNT.kind === 'money' && by.V_DATE.kind === 'date' && by.V_STATUS.kind === 'text'
            && by.V_STATUS.distinct === 3 && !by.V_STATUS.hidden && by.V_ID.id === true && by.H_GROUP.hidden === true && by.H_GROUP.distinct === hg
            && same(by.V_DATE.years, spanOf(FX)) && same(by.H_DATE.years, spanOf(FX, 'H_DATE')) && cols.every(function (c) { return /^[VH]_DATE$/.test(c.name) || !('years' in c); })   // (viewfix)
            && cols.every(function (c) { return Object.keys(c).every(function (k) { return ['name', 'kind', 'distinct', 'id', 'rate', 'hidden', 'years'].indexOf(k) !== -1; }); }),
            { cols: cols.slice(0, 22), hg: hg, span: spanOf(FX) });
        var un = b.unavailable || {};
        set('planUnavail', same(un, unavailFrom(d0)) && un.ungroup === 'The table is not grouped.' && !('sort' in un) && !('filter' in un) && !('hide' in un), un);
        await sleep(200);
        set('viewApplied', same(HM().sortKeys(), ['V_AMOUNT']) && HM().sortDir('V_AMOUNT') === 'desc' && !vis('V_LINK') && !!ck && ck.ok === true && outText() === ck.summary && undoShown(),
            { keys: HM().sortKeys(), link: vis('V_LINK'), out: outText(), want: ck && ck.summary, undo: undoShown() });
        el('pnbRaiUndo').click();
        await until(function () { return /^Taken back/.test(outText()) || errText() !== ''; }, 15000);
        await sleep(200);
        set('viewUndo', /^Taken back/.test(outText()) && same(HM().sortKeys(), k0) && vis('V_LINK') && sig() === s0 && !undoShown() && errText() === '',
            { out: outText(), err: errText(), keys: HM().sortKeys(), link: vis('V_LINK') });
    };

    SC.xretry = async function () {
        var BAD = [{ action: 'hide', column: 'NOT_A_COLUMN' }], GOOD = [{ action: 'sort', column: 'V_DATE', direction: 'asc' }];
        PLAN = function (b) { return planAns({ answer: 'view', steps: b.retry ? GOOD : BAD }); };
        var bad = await go(X().check(BAD));
        await asked('Sort by the date');
        var pl = bodies('plan'), b0 = pl[0] && pl[0].body, b1 = pl[1] && pl[1].body;
        var why = (bad && bad.step ? 'step ' + bad.step + ': ' : '') + (bad && bad.error);
        set('retrySent', pl.length === 2 && !b0.retry && !!b1 && !!b1.retry && b1.retry.error === why && same(b1.retry.plan.steps, BAD) && b1.retry.plan.answer === 'view'
            && b1.question === b0.question && same(b1.columns, b0.columns) && same(b1.view, b0.view),
            { n: pl.length, retry: b1 && b1.retry, why: why });
        set('retryApplied', same(HM().sortKeys(), ['V_DATE']) && HM().sortDir('V_DATE') === 'asc' && outText() !== '' && errText() === '' && undoShown(),
            { keys: HM().sortKeys(), out: outText(), err: errText() });
        // refused twice: shown, nothing changed
        var s1 = sig(), n1 = SENT.length;
        PLAN = function () { return planAns({ answer: 'view', steps: BAD }); };
        await asked('Hide the column');
        var twice = SENT.length - n1, e1 = errText();
        // refused by the fallback model's answer: not asked a third time
        var n2 = SENT.length;
        PLAN = function () { return planAns({ answer: 'view', steps: BAD, fallback: true, model: 'claude-sonnet-5-5' }); };
        await asked('Hide that column');
        var once = SENT.length - n2, e2 = errText();
        set('retryTwice', twice === 2 && once === 1 && e1 === 'Those changes cannot be made here: ' + why && e2 === e1 && sig() === s1 && askReady(),
            { twice: twice, once: once, e1: e1, e2: e2, why: why });
    };

    SC.xsum = async function () {
        var OPEN = await filterOpen();
        // a value no tag strip takes out, in one kept row's H_ENT: the summary must show it as text
        var maps = window.Penumbra.readerHost.rowsKept(), first = OPEN[0], hit = null;
        maps.forEach(function (m) { if (!hit && m.get('V_ID') === first.V_ID) hit = m; });
        if (!hit) throw new Error('no kept row for ' + first.V_ID);
        hit.set('H_ENT', INJ);
        var EXP = OPEN.map(function (r) { if (r !== first) return r; var c = Object.assign({}, r); c.H_ENT = INJ; return c; });
        var SPECS = [{ measure: 'V_AMOUNT', agg: 'sum', by: 'H_GROUP', period: null, top: 3 }, { measure: 'V_AMOUNT', agg: 'sum', by: 'V_DATE', period: 'year', top: 0 },
                     { measure: 'V_DATE', agg: 'min', by: null, period: null, top: 0 }, { measure: 'H_AMT', agg: 'avg', by: null, period: null, top: 0 },
                     { measure: 'H_AMT', agg: 'median', by: null, period: null, top: 0 }, { measure: null, agg: 'count', by: 'H_ENT', period: null, top: 0 }];
        PLAN = function () { return planAns({ answer: 'summary', figures: SPECS }); };
        WRITE = function (b) {
            var ent = labelsOf(b, 'a value of H_ENT').map(function (l) { return '{' + l.id + '}'; });
            return writeAns('Across the {f1} rows in view, {g1} holds the largest total, {' + idOf(b, 'the total of V_AMOUNT for {g1}') + '}. The values of H_ENT are ' + ent.join(', ') + '.');
        };
        window.__raiXss = 0;
        await asked('Summarize the amounts by group and by year');
        var pb = lastBody('plan'), wb = lastBody('write');
        if (!pb || !wb) throw new Error('no plan or write request: ' + SENT.length);
        set('planFilterHidden', pb.filtered === true && pb.view.filter === '(a filter is on: its text is not sent)' && pb.rows === OPEN.length, { filtered: pb.filtered, filter: pb.view.filter, rows: pb.rows });
        var lk = [];
        SENT.forEach(function (s) { lk = lk.concat(leaks(s.raw, ['V_STATUS = Open', INJ.trim(), 'zz <img'])); });
        set('noValues', lk.length === 0 && same(Object.keys(wb).sort(), ['columns', 'facts', 'labels', 'phase', 'question', 'report', 'title']), { leaks: lk.slice(0, 12), keys: Object.keys(wb) });
        var f1 = wb.facts[0];
        set('factRows', !!f1 && f1.id === 'f1' && f1.kind === 'count' && f1.value === OPEN.length && f1.says === 'rows in the view', f1);
        var G = ranked(EXP, 'H_GROUP', amt), tot = amt(EXP), top = G.slice(0, 3), rest = G.slice(3), C = checker(wb);
        C.want('the number of different values of H_GROUP in the view', G.length, 'count');
        C.want('the total of V_AMOUNT over every row in view', tot, 'money');
        top.forEach(function (g, i) { C.want('the total of V_AMOUNT for {g' + (i + 1) + '}', g.v, 'money'); C.want('rows for {g' + (i + 1) + '}', g.rows.length, 'count'); });
        var gl = labelsOf(wb, 'a value of H_GROUP');
        set('factGroups', C.bad.length === 0 && gl.length === 3 && same(gl.map(function (l) { return l.id; }), ['g1', 'g2', 'g3']), { bad: C.bad, labels: gl, want: top.map(function (g) { return [g.name, r4(g.v)]; }) });
        C = checker(wb);
        top.forEach(function (g, i) { C.want('{g' + (i + 1) + '}\'s share of the total of V_AMOUNT', g.v / tot * 100, 'percent'); });
        set('factShares', C.bad.length === 0, C.bad);
        C = checker(wb);
        var rr = [];
        rest.forEach(function (g) { rr = rr.concat(g.rows); });
        C.want('the other values of H_GROUP, not listed one by one', rest.length, 'count');
        C.want('the total of V_AMOUNT for those other values together', amt(rr), 'money');
        C.want('the share of the total of V_AMOUNT those other values hold together', amt(rr) / tot * 100, 'percent');
        C.want('rows for those other values together', rr.length, 'count');
        set('factOthers', rest.length > 0 && C.bad.length === 0, { bad: C.bad, rest: rest.map(function (g) { return g.name; }) });
        var glab = wb.labels.filter(function (l) { return l.id.charAt(0) === 'g'; });
        set('labelsNoNames', glab.length >= 6 && glab.every(function (l) { return l.label === '' || l.label === '(blank)'; })
            && glab.filter(function (l) { return l.label === ''; }).length >= 5, glab);
        var Y = byYear(EXP), N = Y.length, pl = labelsOf(wb, 'V_DATE by year');
        C = checker(wb);
        C.want('the number of periods (V_DATE by year) with rows', N, 'count');
        Y.forEach(function (y, i) { C.want('the total of V_AMOUNT in {p' + (i + 1) + '}', amt(y.rows), 'money'); C.want('rows in {p' + (i + 1) + '}', y.rows.length, 'count'); });
        set('factPeriods', N >= 3 && C.bad.length === 0 && same(pl.map(function (l) { return l.label; }), Y.map(function (y) { return String(y.y); }))
            && same(pl.map(function (l) { return l.id; }), Y.map(function (y, i) { return 'p' + (i + 1); })), { bad: C.bad, labels: pl, years: Y.map(function (y) { return y.y; }) });
        C = checker(wb);
        function change(i, j) {
            var a = amt(Y[i].rows), z = amt(Y[j].rows), d = z - a, dir = d > 0 ? 'a rise' : (d < 0 ? 'a fall' : 'no change');
            var s = 'the change in the total of V_AMOUNT from {p' + (i + 1) + '} to {p' + (j + 1) + '}: ' + dir;
            if (C.want(s, d, 'money') && d !== 0 && factBy(wb, s).change !== true) C.bad.push({ says: s, change: 'not marked' });
            if (a !== 0 && d !== 0) {
                var s2 = 'that change as a share of the figure for {p' + (i + 1) + '}: ' + dir;
                if (C.want(s2, d / Math.abs(a) * 100, 'percent') && factBy(wb, s2).change !== true) C.bad.push({ says: s2, change: 'not marked' });
            }
        }
        change(0, N - 1);
        change(N - 2, N - 1);
        set('factChange', N >= 3 && C.bad.length === 0, C.bad);
        var dmin = EXP.map(function (r) { var d = mdy(r.V_DATE); return d ? d.iso : null; }).filter(Boolean).sort()[0];
        C = checker(wb);
        C.want('the earliest V_DATE over the rows in view', dmin, 'date');
        set('factDates', C.bad.length === 0, C.bad);
        var hv = EXP.map(hamt).filter(isFinite);
        C = checker(wb);
        C.want('the average of H_AMT over the rows in view', sumOf(EXP, hamt) / hv.length, 'number');
        C.want('the median of H_AMT over the rows in view', median(hv), 'number');
        set('factAvg', C.bad.length === 0 && !factBy(wb, 'rows with a value of H_AMT'), C.bad);
        // the paragraph, filled in here
        var p = document.querySelector('#pnbRaiOut .pnb-rai-text');
        var figs = p ? Array.prototype.map.call(p.querySelectorAll('b.pnb-rai-fig'), txt) : [], lbls = p ? Array.prototype.map.call(p.querySelectorAll('b.pnb-rai-lbl'), function (b) { return b.textContent; }) : [];
        var wantFig = [OPEN.length.toLocaleString('en-US'), '$' + r4(top[0].v).toLocaleString('en-US', { maximumFractionDigits: 0 })];
        set('filled', !!p && same(figs, wantFig) && lbls[0] === top[0].name && !/\{[fgp]\d+\}/.test(p.textContent), { figs: figs, want: wantFig, lbls: lbls, top: top[0].name, text: p && p.textContent });
        var ents = [];
        groupsOf(EXP, 'H_ENT').forEach(function (rs, name) { ents.push(name); });
        set('escaped', !!p && same(lbls.slice(1).slice().sort(), ents.slice().sort()) && lbls.indexOf(INJ.trim()) !== -1 && !el('pnbRaiOut').querySelector('img') && !window.__raiXss,
            { lbls: lbls.slice(1), want: ents, img: !!el('pnbRaiOut').querySelector('img'), xss: window.__raiXss });
        var det = document.querySelector('#pnbRaiOut details.pnb-rai-figs'), lis = det ? det.querySelectorAll('li') : [];
        set('figList', !!det && txt(det.querySelector('summary')) === 'Figures used (' + wb.facts.length + ')' && lis.length === wb.facts.length && txt(lis[0]) === 'Rows in the view: ' + OPEN.length
            && !det.open, { summary: det && txt(det.querySelector('summary')), n: lis.length, facts: wb.facts.length, first: lis[0] && txt(lis[0]) });
        set('noUndo', !undoShown() && errText() === '', { undo: undoShown(), err: errText() });
    };

    SC.xnames = async function () {
        window.PENUMBRA_READERAI_ASSETS.names = true;
        var OPEN = await filterOpen(), d = await go(X().describe()), f = d && d.now && d.now.filter;
        PLAN = function () { return planAns({ answer: 'summary', names: true, figures: [{ measure: 'V_AMOUNT', agg: 'sum', by: 'H_GROUP', period: null, top: 3 }] }); };
        WRITE = function () { return writeAns('{g1} holds the largest total, {f4}.'); };
        await asked('Which group has the most?');
        var pb = lastBody('plan'), wb = lastBody('write') || {};
        set('namesFilter', !!pb && typeof f === 'string' && /Open/.test(f) && pb.view.filter === f, { sent: pb && pb.view.filter, now: f });
        var top = ranked(OPEN, 'H_GROUP', amt).slice(0, 3), gl = labelsOf(wb, 'a value of H_GROUP');
        set('namesLabels', same(gl.map(function (l) { return l.label; }), top.map(function (g) { return g.name; })), { sent: gl, want: top.map(function (g) { return g.name; }) });
        set('namesPrivacy', txt(el('pnbRaiPrivacy')) === NAMES_ON, txt(el('pnbRaiPrivacy')));
    };

    SC.xguard = async function () {
        await go(window.Penumbra.readerAi.open('', false));
        var IDS = ['f1', 'f2', 'f3', 'f4', 'f5', 'f6', 'f7', 'f8', 'f9', 'g1', 'g2', 'g3', 'p1', 'p2'], badc = [];
        (window.__GUARD_CASES || []).forEach(function (c) {
            var why = RA().guard(c.text, IDS, c.columns || ['V_AMOUNT', 'H_GROUP']);
            var good = c.ok ? why === '' : (why !== '' && why.indexOf(c.why) !== -1);
            if (!good) badc.push({ id: c.id, why: why, want: c.ok ? '' : c.why });
        });
        set('twinCases', (window.__GUARD_CASES || []).length >= 20 && badc.length === 0, { n: (window.__GUARD_CASES || []).length, bad: badc });
        var LEFT = 'The written summary was left out (';
        function left() { var n = document.querySelector('#pnbRaiOut .pnb-rai-note'), det = document.querySelector('#pnbRaiOut details.pnb-rai-figs'); return { note: txt(n), open: !!det && det.open, text: !!document.querySelector('#pnbRaiOut .pnb-rai-text') }; }
        PLAN = function () { return planAns({ answer: 'summary', figures: [{ measure: null, agg: 'count', by: null, period: null, top: 0 }] }); };
        WRITE = function () { return { http: 200, json: { status: 'ok', answered: false, text: null, dropped: 'it writes a number itself (7)', fallback: true, model: 'claude-sonnet-5-5', ms: 9 }, delay: 30 }; };
        await asked('How many rows?');
        var l1 = left();
        set('serverDropped', l1.note === LEFT + 'it writes a number itself (7)). These are the figures it was given:' && l1.open && !l1.text, l1);
        WRITE = function () { return writeAns('There are {f1} rows, about 7 more than before.'); };
        await asked('How many rows now?');
        var l2 = left();
        set('clientDigit', l2.note === LEFT + 'it writes a number itself (7)). These are the figures it was given:' && l2.open && !l2.text, l2);
        WRITE = function () { return writeAns('There are {f1} rows and {f99} more.'); };
        await asked('How many rows here?');
        var l3 = left();
        set('clientUnknown', l3.note === LEFT + 'it names {f99}, which is not one of the figures). These are the figures it was given:' && !l3.text, l3);
        // a rise written as a fall, a fall as a rise, and a fall as a fall
        PLAN = function () { return planAns({ answer: 'summary', figures: [{ measure: 'V_AMOUNT', agg: 'sum', by: 'V_DATE', period: 'year', top: 0 }, { measure: 'H_AMT', agg: 'min', by: 'V_DATE', period: 'year', top: 0 }] }); };
        var pick = { pos: null, neg: null }, word = '';
        WRITE = function (b) {
            (b.facts || []).forEach(function (f) { if (f.change && f.kind !== 'percent') { if (f.value > 0 && !pick.pos) pick.pos = f.id; if (f.value < 0 && !pick.neg) pick.neg = f.id; } });
            var id = word === 'fell-pos' ? pick.pos : pick.neg;
            return writeAns('The figure ' + (word === 'rose-neg' ? 'rose' : 'fell') + ' by {' + (id || 'f999') + '}.');
        };
        word = 'fell-pos'; await asked('What changed?'); var d1 = left();
        word = 'rose-neg'; await asked('What changed then?'); var d2 = left();
        word = 'fell-neg'; await asked('What changed after?'); var d3 = left();
        set('clientDirection', !!pick.pos && !!pick.neg && d1.note.indexOf('a rise was written as a fall') !== -1 && !d1.text && d2.note.indexOf('a fall was written as a rise') !== -1 && !d2.text
            && d3.text && d3.note === '', { pick: pick, d1: d1, d2: d2, d3: d3 });
    };

    SC.xchart = async function () {
        var WORDS = 'total V_AMOUNT by V_STATUS as a bar chart';
        PLAN = function () { return planAns({ answer: 'chart', steps: [{ action: 'hide', column: 'V_LINK' }], chart: WORDS }); };
        var s0 = sig();
        await asked('Chart the amounts by status', 60000);
        await sleep(300);
        set('chApplied', lightbox() && $('#vizXAxis').val() === 'V_STATUS' && !vis('V_LINK'), { open: lightbox(), x: $('#vizXAxis').val(), link: vis('V_LINK'), err: errText() });
        set('chDescribe', DESC.length === 1 && DESC[0].request === WORDS && $('#vizDescribeInput').val() === WORDS, { desc: DESC.map(function (d) { return d.request; }), box: $('#vizDescribeInput').val() });
        set('chSaid', outText().indexOf('The chart builder opened with: ' + WORDS) !== -1 && undoShown() && errText() === '', { out: outText(), undo: undoShown(), err: errText() });
        el('pnbRaiUndo').click();
        await until(function () { return /^Taken back/.test(outText()) || errText() !== ''; }, 15000);
        await sleep(300);
        set('chUndo', !lightbox() && vis('V_LINK') && /^Taken back/.test(outText()) && sig() === s0 && !undoShown(), { open: lightbox(), link: vis('V_LINK'), out: outText(), err: errText() });
        // the chart button not offered (View Options can take it off): refused, nothing opened
        $('#visualizeBtn').hide();
        PLAN = function () { return planAns({ answer: 'chart', chart: WORDS }); };
        var n0 = DESC.length;
        await asked('Chart it again', 20000);
        await sleep(200);
        set('chRefused', errText() === 'Charts by description are not offered on this report.' && !lightbox() && DESC.length === n0, { err: errText(), open: lightbox(), desc: DESC.length - n0 });
        $('#visualizeBtn').show();
    };

    SC.xnone = async function () {
        var s0 = sig();
        PLAN = function () { return planAns({ answer: 'none', note: '<i>Rows</i> are not sent, so that cannot be answered here.' }); };
        await asked('Who is the top person?');
        var nn = document.querySelector('#pnbRaiOut .pnb-rai-note');
        set('noneNote', !!nn && nn.textContent === '<i>Rows</i> are not sent, so that cannot be answered here.' && !el('pnbRaiOut').querySelector('i') && !undoShown() && sig() === s0,
            { note: nn && nn.textContent, undo: undoShown() });
        PLAN = function () { return planAns({ answer: 'view', steps: [{ action: 'sort', column: 'V_AMOUNT', direction: 'desc' }], problems: ['V_FOO is not a column of this report'] }); };
        await asked('Sort by foo');
        set('problems', errText() === 'That could not be answered here: V_FOO is not a column of this report.' && sig() === s0 && outText() === '', { err: errText(), out: outText() });
        PLAN = function () { return { http: 429, json: { status: 'error', message: 'You have asked a lot in the last minute: try again in a moment.', retry: 30 }, delay: 20 }; };
        await asked('Again');
        set('err429', errText() === 'You have asked a lot in the last minute: try again in a moment.' && outText() === '' && askReady(), { err: errText(), out: outText() });
        PLAN = function () { return { http: 0, json: null, delay: 20 }; };
        await asked('Again please'); var e0 = errText();
        PLAN = function () { return { http: 502, json: null, delay: 20 }; };
        await asked('Once more'); var e502 = errText();
        PLAN = function () { return { http: 200, json: { status: 'error', message: 'Ask about this report is not on for this report.' }, delay: 20 }; };
        await asked('And again'); var eOk = errText();
        set('err0', e0 === 'The AI service could not be reached.' && e502 === 'The AI service answered with an error (502).' && eOk === 'Ask about this report is not on for this report.', { e0: e0, e502: e502, eOk: eOk });
        // one question at a time
        var n0 = SENT.length;
        PLAN = function () { return planAns({ answer: 'none', note: 'Not here.' }, 700); };
        var p1 = window.Penumbra.readerAi.open('first', true);
        await sleep(60);
        var busyNow = !askReady() && txt(el('pnbRaiAsk')) === 'Asking\u2026';
        var r2 = await go(RA().ask('second'), 5000), e2 = errText();
        await go(p1, 10000);
        await sleep(80);
        var qs = SENT.slice(n0).map(function (s) { return s.body.question; });
        set('oneAtATime', busyNow && r2 === null && e2 === 'One question at a time: this answer is still coming.' && same(qs, ['first']) && askReady() && txt(el('pnbRaiAsk')) === 'Ask',
            { busy: busyNow, r2: r2, e2: e2, qs: qs });
        // the panel closed before the answer came: dropped
        PLAN = function () { return planAns({ answer: 'view', steps: [{ action: 'sort', column: 'V_AMOUNT', direction: 'desc' }] }, 700); };
        var p3 = window.Penumbra.readerAi.open('Sort by amount', true);
        await sleep(80);
        RA().close();
        await go(p3, 10000);
        await sleep(400);
        var shut = !isOpen(), keys = HM().sortKeys();
        await go(window.Penumbra.readerAi.open('', false));
        set('staleDropped', shut && sig() === s0 && askReady() && !undoShown() && errText() === '' && outText() === '', { shut: shut, keys: keys, ready: askReady(), undo: undoShown(), out: outText() });
        // a snapshot comparison: refused, nothing sent
        var n3 = SENT.length;
        document.body.classList.add('snapshot-comparison-active');
        await asked('How many rows?');
        set('snapRefused', errText() === 'Leave the snapshot comparison first: answers work from the report\'s own rows.' && SENT.length === n3, { err: errText(), sent: SENT.length - n3 });
        document.body.classList.remove('snapshot-comparison-active');
    };

    SC.gsum = async function () {
        PLAN = function () { return planAns({ answer: 'summary', figures: [{ measure: null, agg: 'count', by: 'H_GROUP', period: null, top: 0 }, { measure: 'V_AMOUNT', agg: 'sum', by: 'H_GROUP2', period: null, top: 0 }] }); };
        WRITE = function () { return writeAns('There are {f1} rows in view.'); };
        var d0 = await go(X().describe());
        await asked('How many rows in each group?');
        var pb = lastBody('plan'), wb = lastBody('write');
        set('gView', !!pb && same(pb.view.groupedBy, ['H_GROUP']) && pb.rows === FX.length && same(pb.unavailable, unavailFrom(d0)) && !('collapseGroups' in pb.unavailable),
            { view: pb && pb.view, rows: pb && pb.rows, un: pb && pb.unavailable });
        function figs(wb) {
            var C = checker(wb), G = ranked(FX, 'H_GROUP', function (rs) { return rs.length; }), T = ranked(FX, 'H_GROUP2', amt);
            C.want('rows in the view', FX.length, 'count');
            C.want('the number of different values of H_GROUP in the view', G.length, 'count');
            G.forEach(function (g, i) { C.want('the number of rows for {g' + (i + 1) + '}', g.rows.length, 'count'); });
            T.forEach(function (g, i) { C.want('the total of V_AMOUNT for {g' + (G.length + i + 1) + '}', g.v, 'money'); });
            return C.bad;
        }
        var bad1 = wb ? figs(wb) : ['no write'];
        set('gFigures', bad1.length === 0, bad1);
        var c = await go(X().apply({ action: 'collapseGroups' }), 20000);
        await calm();
        var closed = document.querySelectorAll('#groupedResultsContainer .group-wrapper.open').length === 0;
        await asked('How many rows in each group now?');
        var wb2 = lastBody('write'), bad2 = (wb2 && wb2 !== wb) ? figs(wb2) : ['no second write'];
        set('gClosed', !!c && c.ok === true && closed && bad2.length === 0, { c: c, closed: closed, bad: bad2 });
    };

    SC.psum = async function () {
        PLAN = function () { return planAns({ answer: 'summary', figures: [{ measure: 'H_AMT', agg: 'sum', by: 'H_GROUP', period: null, top: 0 }] }); };
        WRITE = function () { return writeAns('There are {f1} rows in view.'); };
        await asked('Total by group');
        var pb = lastBody('plan'), wb = lastBody('write');
        set('pView', !!pb && same(pb.view.pivot, { rows: ['H_GROUP', 'H_GROUP2'], columns: ['V_STATUS'], values: ['sum of H_AMT'] }), { pivot: pb && pb.view.pivot });
        var C = checker(wb), G = ranked(FX, 'H_GROUP', function (rs) { return sumOf(rs, hamt); });
        C.want('rows in the view', FX.length, 'count');
        C.want('the total of H_AMT over every row in view', sumOf(FX, hamt), 'number');
        G.forEach(function (g, i) { C.want('the total of H_AMT for {g' + (i + 1) + '}', g.v, 'number'); C.want('rows for {g' + (i + 1) + '}', g.rows.length, 'count'); });
        set('pFigures', !!wb && C.bad.length === 0, C.bad);
    };

    // ------------------------------------------------------------------ (raifix) a filter's values, counted first
    function note() { return txt(document.querySelector('#pnbRaiOut .pnb-rai-note')); }
    function picks() { return Array.prototype.map.call(document.querySelectorAll('#pnbRaiOut .pnb-rai-picks button.pnb-rai-pick'), txt); }
    function ae() { var a = document.activeElement; return a ? (a.id || a.tagName) : null; }
    async function picked(b) {   // a value's button pressed: the steps run with it
        if (b) { b.focus(); b.click(); }
        await until(function () { return undoShown() || errText() !== ''; }, 20000);
        await idle(20000);
        await calm();
    }
    SC.xvalue = async function () {
        var s0 = sig(), OPEN = FX.filter(function (r) { return r.V_STATUS === 'Open'; }), CLOSED = FX.filter(function (r) { return r.V_STATUS === 'Closed'; });
        var NOT_OPEN = FX.filter(function (r) { return r.V_STATUS !== 'Open'; });
        // a value no row holds, in a query of two conditions: nothing changed, the values that come close offered
        PLAN = function () { return planAns({ answer: 'view', steps: [{ action: 'filter', condition: "V_STATUS = 'Opened' and V_AMOUNT > 0" }, { action: 'sort', column: 'V_AMOUNT', direction: 'desc' }] }); };
        await asked('Show the opened ones, largest first');
        var n1 = SENT.length;
        set('guessRefused', note() === 'Nothing was changed: no row has Opened in V_STATUS.' && sig() === s0 && !undoShown() && errText() === '' && bodies('plan').length === 1,
            { note: note(), out: outText(), err: errText(), sent: SENT.length, same: sig() === s0 });
        var grp = document.querySelector('#pnbRaiOut .pnb-rai-picks');
        set('guessPicks', same(picks(), ['Open']) && outText().indexOf('Values of V_STATUS that come close (pick one to use it):') !== -1 && !!grp
            && grp.getAttribute('role') === 'group' && grp.getAttribute('aria-label') === 'Values of V_STATUS', { picks: picks(), out: outText() });
        // Open picked: the same steps with it, the other condition kept, nothing asked of the AI again
        var b = document.querySelector('#pnbRaiOut button.pnb-rai-pick');
        await picked(b);
        var kv = keptVals('V_STATUS');
        set('pickApplied', !!b && SENT.length === n1 && String(window._pnbAppliedSearch || '') === 'V_STATUS = Open and V_AMOUNT > 0' && kv.length > 0 && kv.length <= OPEN.length
            && kv.every(function (v) { return v === 'Open'; }) && same(HM().sortKeys(), ['V_AMOUNT']) && undoShown() && errText() === '',
            { applied: window._pnbAppliedSearch, n: kv.length, open: OPEN.length, keys: HM().sortKeys(), sent: SENT.length - n1, err: errText(), out: outText() });
        set('pickFocus', !!b && document.activeElement === el('pnbRaiInput'), { ae: ae() });
        // Undo: the filter and the sort taken back; the focus in the box, not the filter box
        var u = el('pnbRaiUndo');
        u.focus(); u.click();
        await until(function () { return /^Taken back/.test(outText()) || errText() !== ''; }, 15000);
        await sleep(300);
        set('undoFocus', /^Taken back/.test(outText()) && sig() === s0 && document.activeElement === el('pnbRaiInput'), { out: outText(), err: errText(), ae: ae(), same: sig() === s0 });
        // a value set holding a guess: the values listed, no buttons (one pick would stand for one value of the set)
        PLAN = function () { return planAns({ answer: 'view', steps: [{ action: 'filter', condition: 'V_STATUS = /^(?:Open|Shut)$/' }] }); };
        await asked('Show the open and shut ones');
        set('valueSetListed', note() === 'Nothing was changed: no row has Shut in V_STATUS.' && picks().length === 0 && outText().indexOf('The values V_STATUS holds: Closed, Open, Pending.') !== -1
            && sig() === s0 && errText() === '', { note: note(), out: outText(), picks: picks() });
        // != a value no row holds: leaving it out would keep every row; the pick keeps the != (Openings: close by its
        // first letters alone)
        PLAN = function () { return planAns({ answer: 'view', steps: [{ action: 'filter', condition: 'V_STATUS != Openings' }] }); };
        await asked('Leave out the openings');
        var p2 = picks();
        set('neRefused', note() === 'Nothing was changed: no row has Openings in V_STATUS, so leaving it out would keep every row.' && same(p2, ['Open']) && sig() === s0, { note: note(), picks: p2 });
        var b2 = document.querySelector('#pnbRaiOut button.pnb-rai-pick');
        await picked(b2);
        var kv2 = keptVals('V_STATUS');
        set('nePicked', !!b2 && String(window._pnbAppliedSearch || '') === 'V_STATUS != Open' && kv2.length === NOT_OPEN.length && kv2.indexOf('Open') === -1,
            { applied: window._pnbAppliedSearch, n: kv2.length, want: NOT_OPEN.length, err: errText() });
        if (b2) { await go(X().undo(), 20000); await calm(); }
        // the filter there and the new one together keep no row: nothing changed. The box cleared first, whatever the
        // checks before left in it (where the guesses were applied, as on live before raifix, they pile up there)
        if (String($('#tableSearch').val() || '') || String(window._pnbAppliedSearch || '')) { $('#clearTableSearch').trigger('click'); await calm(); }
        await filterOpen();
        var s1 = sig();
        PLAN = function () { return planAns({ answer: 'view', steps: [{ action: 'filter', condition: 'V_STATUS = Closed' }] }); };
        await asked('Now the closed ones');
        set('zeroJoin', note() === 'Nothing was changed: no row matches V_STATUS = Closed together with the filter already on (V_STATUS = Open).' && picks().length === 0 && sig() === s1,
            { note: note(), out: outText(), same: sig() === s1 });
        // cleared first: counted from an empty box, applied
        PLAN = function () { return planAns({ answer: 'view', steps: [{ action: 'clearFilter' }, { action: 'filter', condition: 'V_STATUS = Closed' }] }); };
        await asked('Only the closed ones');
        var kv3 = keptVals('V_STATUS');
        set('clearThen', String(window._pnbAppliedSearch || '') === 'V_STATUS = Closed' && kv3.length === CLOSED.length && undoShown() && errText() === '',
            { applied: window._pnbAppliedSearch, n: kv3.length, want: CLOSED.length, err: errText(), out: outText() });
    };

    SC.xrail = async function () {
        // the floating buttons where index.php has them (the lower right, over the panel's corner), there before the panel
        var rail = document.getElementById('floating-button-container'), made = !rail;   // the page's own, where the harness has one
        if (!rail) { rail = document.createElement('div'); rail.id = 'floating-button-container'; document.body.appendChild(rail); }
        rail.className = 'pnb-rail';
        rail.style.cssText = 'position:fixed;right:30px;bottom:120px;left:auto;top:auto;width:52px;height:400px;z-index:9997;visibility:visible;';
        rail.innerHTML = '<button type="button" id="raiRailBtn" style="width:38px;height:38px;margin:7px">^</button>';
        function box(e) { var r = e.getBoundingClientRect(); return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), b: Math.round(r.bottom) }; }
        function meets(a, b) { return a.l < b.r && a.r > b.l && a.t < b.b && a.b > b.t; }
        var vw = document.documentElement.clientWidth;
        await go(window.Penumbra.readerAi.open('', false));
        // at once, before a frame: open() placed it (the observers only place it a frame later); and still there after
        var p = panel(), pb0 = p ? box(p) : null, rb = box(rail);
        await sleep(250);
        var pb = p ? box(p) : null;
        set('railClear', !!p && !meets(pb0, rb) && Math.abs(pb0.r - (rb.l - 10)) <= 1 && !meets(pb, rb) && Math.abs(pb.r - (rb.l - 10)) <= 1 && pb.l >= 0
            && !p.classList.contains('pnb-rai-over'), { panel0: pb0, panel: pb, rail: rb, vw: vw, right: p && p.style.right, maxw: p && p.style.maxWidth, cls: rail.className, made: made });
        // dragged (its style changed): the panel follows
        rail.style.right = '200px';
        await sleep(250);
        var pb2 = box(p), rb2 = box(rail);
        set('railMoved', !meets(pb2, rb2) && Math.abs(pb2.r - (rb2.l - 10)) <= 1, { panel: pb2, rail: rb2, right: p.style.right, cls: rail.className });
        // across most of the page: no room beside it, the panel over it
        rail.style.right = '30px'; rail.style.width = (vw - 130) + 'px';
        await sleep(250);
        set('railOver', p.classList.contains('pnb-rai-over') && getComputedStyle(p).zIndex === '9998' && p.style.right === '' && Math.abs(box(p).r - (vw - 16)) <= 1,
            { cls: p.className, z: getComputedStyle(p).zIndex, right: p.style.right, panel: box(p), rail: box(rail) });
        // hidden (an empty rail): the panel back in its corner
        rail.style.width = '52px'; rail.classList.add('pnb-rail-empty');
        await sleep(250);
        set('railGone', !p.classList.contains('pnb-rai-over') && p.style.right === '' && p.style.maxWidth === '' && Math.abs(box(p).r - (vw - 16)) <= 1,
            { cls: p.className, right: p.style.right, panel: box(p) });
    };

    SC.pfilt = async function () {
        // over the pivot: a filter step narrows the rows it counts, the pivot kept; the summary's figures from those rows
        var OPEN = FX.filter(function (r) { return r.V_STATUS === 'Open'; }), PEND = FX.filter(function (r) { return r.V_STATUS === 'Pending'; });
        function pivotOn() { return $('#pivot-output-container').is(':visible') && document.querySelectorAll('#pivotResultTable tbody td[data-agg-idx]').length > 0; }
        PLAN = function () { return planAns({ answer: 'summary', steps: [{ action: 'filter', condition: 'V_STATUS = Open' }], figures: [{ measure: 'H_AMT', agg: 'sum', by: 'H_GROUP', period: null, top: 0 }] }); };
        WRITE = function () { return writeAns('There are {f1} rows in view.'); };
        await asked('Total by group for the open ones');
        await calm();
        var pb = lastBody('plan'), wb = lastBody('write');
        set('pfKept', !!pb && !('filter' in (pb.unavailable || {})) && pivotOn() && String(window._pnbAppliedSearch || '') === 'V_STATUS = Open' && errText() === '' && undoShown(),
            { un: pb && pb.unavailable, pivot: pivotOn(), applied: window._pnbAppliedSearch, err: errText(), out: outText() });
        var C = checker(wb), G = ranked(OPEN, 'H_GROUP', function (rs) { return sumOf(rs, hamt); });
        C.want('rows in the view', OPEN.length, 'count');
        C.want('the total of H_AMT over every row in view', sumOf(OPEN, hamt), 'number');
        G.forEach(function (g, i) { C.want('the total of H_AMT for {g' + (i + 1) + '}', g.v, 'number'); C.want('rows for {g' + (i + 1) + '}', g.rows.length, 'count'); });
        set('pfFigures', !!wb && C.bad.length === 0, C.bad);
        // Undo: the filter off, the pivot still there
        el('pnbRaiUndo').click();
        await until(function () { return /^Taken back/.test(outText()) || errText() !== ''; }, 20000);
        await calm();
        set('pfUndo', /^Taken back/.test(outText()) && pivotOn() && String(window._pnbAppliedSearch || '') === '' && String($('#tableSearch').val() || '') === '',
            { out: outText(), err: errText(), pivot: pivotOn(), applied: window._pnbAppliedSearch });
        // a value no row holds, over the pivot: refused; the pick narrows the pivot
        PLAN = function () { return planAns({ answer: 'view', steps: [{ action: 'filter', condition: 'V_STATUS = Pendin' }] }); };
        await asked('Only the pending ones');
        var nr = note(), b = document.querySelector('#pnbRaiOut button.pnb-rai-pick'), bt = b ? txt(b) : '';
        await picked(b);
        var kept = window.Penumbra.readerHost.rowsKept() || [];
        set('pfGuess', nr === 'Nothing was changed: no row has Pendin in V_STATUS.' && bt === 'Pending' && pivotOn() && String(window._pnbAppliedSearch || '') === 'V_STATUS = Pending'
            && kept.length === PEND.length, { note: nr, pick: bt, pivot: pivotOn(), applied: window._pnbAppliedSearch, kept: kept.length, want: PEND.length, err: errText() });
    };

    // (2026-12-22, yearcol) the r3deploy live check on awdspon: FY holds plain years, and asked by fiscal year it gave no
    // period. Here V_DATE holds its year alone (run.py's page): a time line finer than a year comes out by year, each
    // figure once; a cycle (by month) keeps what was asked, so no row finds a month in a bare year
    SC.xyear = async function () {
        var YR = new Map();
        FX.forEach(function (r) { var y = ctext(r.V_DATE); if (!/^\d{4}$/.test(y)) return; if (!YR.has(y)) YR.set(y, []); YR.get(y).push(r); });
        var Y = Array.from(YR.keys()).sort().map(function (y) { return { y: y, rows: YR.get(y) }; }), N = Y.length, dated = 0;
        Y.forEach(function (y) { dated += y.rows.length; });
        if (N < 3 || dated !== FX.length) throw new Error('the page did not give V_DATE plain years: ' + N + ' years, ' + dated + ' of ' + FX.length + ' rows');
        PLAN = function () { return planAns({ answer: 'summary', figures: [{ measure: 'V_AMOUNT', agg: 'sum', by: 'V_DATE', period: 'fy', top: 0 }, { measure: 'V_AMOUNT', agg: 'sum', by: 'V_DATE', period: 'ym', top: 0 }] }); };
        WRITE = function () { return writeAns('From {p1} to {p' + N + '} the total changed.'); };
        await asked('How did the total change from one fiscal year to the next?');
        var wb = lastBody('write');
        if (!wb) throw new Error('no write request: ' + SENT.length);
        var pl = labelsOf(wb, 'V_DATE by year'), C = checker(wb);
        C.want('the number of periods (V_DATE by year) with rows', N, 'count');
        Y.forEach(function (y, i) { C.want('the total of V_AMOUNT in {p' + (i + 1) + '}', amt(y.rows), 'money'); C.want('rows in {p' + (i + 1) + '}', y.rows.length, 'count'); });
        var d = amt(Y[N - 1].rows) - amt(Y[0].rows);
        C.want('the change in the total of V_AMOUNT from {p1} to {p' + N + '}: ' + (d > 0 ? 'a rise' : (d < 0 ? 'a fall' : 'no change')), d, 'money');
        set('yearPeriods', C.bad.length === 0 && same(pl.map(function (l) { return l.label; }), Y.map(function (y) { return y.y; }))
            && !factBy(wb, 'rows whose V_DATE cannot be put in a period'), { bad: C.bad, labels: pl, years: Y.map(function (y) { return y.y; }) });
        var per = wb.facts.filter(function (f) { return f.says.indexOf('the number of periods (') === 0; });
        set('yearOnce', per.length === 1 && per[0].says === 'the number of periods (V_DATE by year) with rows' && wb.labels.length === N
            && wb.facts.filter(function (f) { return f.says === 'the total of V_AMOUNT in {p1}'; }).length === 1, { per: per, labels: wb.labels.length, want: N });
        // a cycle: no month of any year can come from a bare year
        PLAN = function () { return planAns({ answer: 'summary', figures: [{ measure: null, agg: 'count', by: 'V_DATE', period: 'month', top: 0 }] }); };
        WRITE = function () { return writeAns('No month can be told from the {f1} rows.'); };
        await asked('Which month has the most rows?');
        var wc = lastBody('write');
        C = checker(wc);
        C.want('the number of periods (V_DATE by month) with rows', 0, 'count');
        C.want('rows whose V_DATE cannot be put in a period', dated, 'count');
        set('yearCycle', !!wc && wc !== wb && C.bad.length === 0 && !(wc.labels || []).length, { bad: C.bad, labels: wc && wc.labels });
        // (2026-12-22, viewfix) the years sent with the columns
        function yearsBy() { var o = {}; (lastBody('plan').columns || []).forEach(function (c) { if ('years' in c) o[c.name] = c.years; }); return o; }
        var y1 = yearsBy(), maps = window.Penumbra.readerHost.rowsKept();
        maps.forEach(function (m, i) {
            m.set('H_ENT', ['FY 2024', 'fy25', '2026', 'FY-2023'][i % 4]);          // nothing but years, spelled four ways
            m.set('H_TEXT', i === maps.length - 1 ? 'R01' : '2025');                // one value that is no year
        });
        maps[0].set('V_DATE', '15-JUN-19'); maps[1].set('V_DATE', '12/31/1899');   // a two-digit year; one out of range
        await asked('Which month has the fewest rows?');
        var y2 = yearsBy();
        set('yearsSent', same(y1.V_DATE, [+Y[0].y, +Y[N - 1].y]) && same(y1.H_DATE, spanOf(FX, 'H_DATE')) && same(Object.keys(y1).sort(), ['H_DATE', 'V_DATE']) && same(y2.H_ENT, [2023, 2026]) && !('H_TEXT' in y2) && same(y2.V_DATE, [2019, +Y[N - 1].y])
            && same(Object.keys(y2).sort(), ['H_DATE', 'H_ENT', 'V_DATE']), { y1: y1, y2: y2 });
    };

    // ------------------------------------------------------------------ (viewfix) a sentence typed in Quick actions
    function person(kind) {   // 'viewer' as &noadm shows the page, or 'editor'; Ask help and (an editor) Ask Jarvis on
        var V = window.penumbra_vars, ed = kind === 'editor';
        V.isAdmin = ed; V.isGlobalAdmin = ed; V.canEditReport = ed; V.aiAllowed = true;
        if (!el('helpCenterToc')) $('body').append('<div id="helpCenterToc" style="display:none"><button type="button" class="help-toc-item" data-topic="askHelpLightbox">Ask a question</button></div>');
        window.__helpOpens = window.__helpOpens || [];
        window.openHelpCenter = function (id) { window.__helpOpens.push(id); };
        if (!window.Penumbra.find) window.Penumbra.find = { open: function () { } };   // the harness loads no Find: its row is offered all the same
    }
    async function typed(q) {   // what the box shows for q: the Top match rows by kind, and the rest
        var o = await palOpen(q), rs = prows(), name = function (r) {
            var m = /^(Ask about this report|Ask Jarvis|Ask help): /.exec(r.text);
            return m && r.text === m[0] + q ? { 'Ask about this report': 'AI', 'Ask Jarvis': 'jarvis', 'Ask help': 'help' }[m[1]] : r.text;
        };
        var note = document.querySelector('#pnbPalette .pnb-pal-note');
        return { open: o, top: rs.filter(function (r) { return r.section === 'Top match'; }).map(name), all: rs.map(name), rows: rs, enter: txt(document.querySelector('#pnbPalette .pnb-pal-enter')), note: txt(note),
                 say: rs.slice(0, 9).map(function (r) { return r.section + ' | ' + r.text + (r.off ? ' (off: ' + r.why + ')' : ''); }) };
    }
    function chips() { return Array.prototype.map.call(document.querySelectorAll('#pnbRaiExamples button'), txt); }
    var LONG = 'adjust the pivot so all years are the fiscal year to date';
    SC.xpal = async function () {
        var bad, t, list = [];
        async function want(q, top, more) {
            var g = await typed(q), okTop = same(g.top, top), okMore = !more || more(g);
            if (!g.open || !okTop || !okMore) bad.push({ q: q, want: top, got: g.top, more: okMore, enter: g.enter, note: g.note, say: g.say });
            return g;
        }
        person('viewer');
        PLAN = function () { return planAns({ answer: 'none', note: 'Not here.' }); };
        // a viewer's sentence: the AI's row, then Ask help; Enter asks it (no Help Center)
        bad = [];
        t = await want(LONG, ['AI', 'help'], function (g) { return g.enter === 'ask' && g.all.filter(function (n) { return n === 'AI' || n === 'help'; }).length === 2; });
        key('Enter', { target: pinput() });
        await until(function () { return SENT.length > 0; }, 8000);
        await idle(15000);
        var b = lastBody('plan');
        set('palFirst', !bad.length && SENT.length === 1 && !!b && b.question === LONG && isOpen() && !window.__helpOpens.length && !(PP().isOpen && PP().isOpen()), { bad: bad, sent: SENT.length, q: b && b.question, help: window.__helpOpens, say: t.say });
        if (RA()) RA().close();
        if (pbox()) key('Escape', { target: pinput() });
        await sleep(80);
        // how to do a thing: the free Ask help first, the AI's row under it
        bad = [];
        await want('how do I group by status', ['help', 'AI']);
        await want('How to sort by two columns?', ['help', 'AI']);
        await want('show me how to group', ['help', 'AI']);
        await want('how many rows are open', ['AI', 'help']);
        set('palHowTo', !bad.length, bad);
        // what the box only guessed at: a greyed verb, a hidden column's row, a search for the words themselves
        bad = [];
        await want('group by status and show the total', ['AI', 'help']);
        await want('show me the largest awards', ['AI', 'help']);
        await want('find the rows with the largest amounts', ['AI', 'help']);
        await want('filter to open awards over a million', ['AI', 'help']);
        await want('ask which status is largest', ['AI', 'help']);
        await want('sort by amount then by date', ['AI', 'help']);
        // nothing matches, and no filter box or Find to offer (fycompawd's viewers): no "no matches" over the AI's row; a word or two still says so
        var F0 = window.Penumbra.find, box0 = el('tableSearch');
        window.Penumbra.find = null; box0.id = 'tableSearchOff';
        await want('zzqq xxyy wwvv', ['AI', 'help'], function (g) { return g.note === ''; });
        await want('zzqq xxyy', [], function (g) { return g.note === 'No action, column or report matches zzqq xxyy'; });
        window.Penumbra.find = F0; box0.id = 'tableSearch';
        await want('largest?', ['AI', 'help']);
        set('palGuessed', !bad.length, bad);
        // what the box does itself stays first, the AI's row under it
        bad = [];
        await want('show all hidden columns', ['Show all hidden columns', 'AI']);
        await want('unhide the hidden columns', ['Show all hidden columns', 'AI']);   // its keywords say every word
        t = await typed('show H_GROUP');   // two words: its own row, as before
        if (!same(t.top, ['Show H_GROUP'])) bad.push({ q: 'show H_GROUP', got: t.top, say: t.say });
        await want('filter V_STATUS = Open', ['Filter: V_STATUS = Open', 'AI']);
        await want('find department of energy', ['Find department of energy in the table', 'AI']);
        await want('sort by V_AMOUNT descending', ['Sort V_AMOUNT descending', 'AI']);
        await want('ask help about grouping', ['help', 'AI']);
        set('palLocal', !bad.length, bad);
        // a word or two: nothing moves, the AI's row just above Ask help at the end
        t = await typed('status');
        set('palWord', t.top.indexOf('AI') < 0 && t.all.indexOf('AI') >= 0 && t.all.indexOf('AI') === t.all.indexOf('help') - 1 && t.all.indexOf('AI') === t.all.length - 2, { top: t.top, n: t.all.length, ai: t.all.indexOf('AI'), help: t.all.indexOf('help'), say: t.say });
        // a snapshot comparison: the panel refuses there, so the row is greyed and leads nothing
        document.body.classList.add('snapshot-comparison-active');
        t = await typed(LONG);
        var gr = t.rows.filter(function (r) { return r.text === 'Ask about this report: ' + LONG; })[0];
        document.body.classList.remove('snapshot-comparison-active');
        set('palCompare', same(t.top, ['help']) && !!gr && gr.off && gr.why === 'Leave the snapshot comparison first', { top: t.top, row: gr, say: t.say });
        // an editor: Ask Jarvis between them; first for how to, and for code
        person('editor');
        bad = [];
        await want(LONG, ['AI', 'jarvis', 'help']);
        await want('how do I group by status', ['jarvis', 'help', 'AI']);
        await want('ask jarvis about the status', ['jarvis', 'help', 'AI']);
        await want('ask which status is largest', ['AI', 'jarvis', 'help']);
        await want('select id from awards where fy = 2025', ['jarvis', 'help'], function (g) { return g.all.indexOf('AI') > 1; });
        set('palEditor', !bad.length, bad);
        // a report without it: as before, for both
        var A = window.PENUMBRA_READERAI_ASSETS;
        window.PENUMBRA_READERAI_ASSETS = null;
        bad = [];
        function none(g) { return g.all.indexOf('AI') < 0; }
        await want(LONG, ['jarvis', 'help'], none);
        person('viewer');
        await want(LONG, ['help'], none);
        await want('group by status and show the total', ['group by status and show the total'], function (g) { return none(g) && g.rows[0].off && /^No shown column matches/.test(g.rows[0].why); });
        await want('find the rows with the largest amounts', ['Find the rows with the largest amounts in the table'], none);
        window.PENUMBRA_READERAI_ASSETS = A;
        set('palElsewhere', !bad.length, bad);
        if (pbox()) key('Escape', { target: pinput() });
        // a flat table whose viewers get no grouping, pivot or chart: a sort can still be asked for
        document.body.classList.add('restrict-pivot', 'restrict-grouping');
        $('#visualizeBtn').hide();
        await go(window.Penumbra.readerAi.open('', false));
        await sleep(80);
        set('flatExamples', same(chips(), ['Total V_AMOUNT by V_STATUS', 'Sort by V_AMOUNT, largest first', 'How did V_AMOUNT change by year of V_DATE?']), chips());
    };

    // ------------------------------------------------------------------ (viewfix) a pivot the report keeps for its viewers
    SC.pshut = async function () {
        person('viewer');
        document.body.classList.add('restrict-pivot', 'restrict-grouping', 'restrict-viz');   // main.js applyUserViewRestrictions
        $('#visualizeBtn').hide();
        function pivotOn() { return $('#pivot-output-container').is(':visible') && document.querySelectorAll('#pivotResultTable tbody td[data-agg-idx]').length > 0; }
        var KEPT = 'This report keeps its pivot for its readers', last = spanOf(FX)[1];
        PLAN = function () { return planAns({ answer: 'none', note: 'Not here.' }); };
        await go(window.Penumbra.readerAi.open('', false));
        await sleep(80);
        set('shutExamples', same(chips(), ['Total V_AMOUNT by V_STATUS', 'Show only rows with V_DATE in ' + last, 'How did V_AMOUNT change by year of V_DATE?']), chips());
        await asked('How many rows are in view?');
        var un = (lastBody('plan') || {}).unavailable || {};
        set('shutTold', un.group === 'Grouping is turned off for this report.' && un.pivot === 'Pivots are turned off for this report.' && un.leavePivot === KEPT + '.'
            && un.sort === KEPT + ': sorting by a column is for the table.' && un.chart === 'Charts are not offered on this report.' && !('filter' in un) && !('density' in un), un);
        // a filter still narrows the pivot, and is taken back
        PLAN = function () { return planAns({ answer: 'view', steps: [{ action: 'filter', condition: 'V_DATE = ' + last }] }); };
        await asked('Show only rows with V_DATE in ' + last);
        await calm();
        var kept = window.Penumbra.readerHost.rowsKept().length, wantN = byYear(FX).filter(function (y) { return y.y === last; })[0].rows.length, on1 = pivotOn(), u1 = undoShown();
        el('pnbRaiUndo').click();
        await until(function () { return /^Taken back/.test(outText()) || errText() !== ''; }, 20000);
        await calm();
        set('shutFilter', kept === wantN && wantN < FX.length && on1 && u1 && pivotOn() && window.Penumbra.readerHost.rowsKept().length === FX.length, { kept: kept, want: wantN, on1: on1, undo: u1, after: window.Penumbra.readerHost.rowsKept().length, err: errText() });
        // leaving the pivot anyway: refused, asked once more with the reason, refused again; the pivot still there
        var n0 = SENT.length;
        PLAN = function () { return planAns({ answer: 'view', steps: [{ action: 'leavePivot' }, { action: 'sort', column: 'V_AMOUNT', direction: 'desc' }] }); };
        await asked('List the rows, largest first');
        var bs = SENT.slice(n0).map(function (s) { return s.body; });
        set('shutKept', bs.length === 2 && !!bs[1].retry && bs[1].retry.error === 'step 1: ' + KEPT + '.' && errText() === 'Those changes cannot be made here: step 1: ' + KEPT + '.' && pivotOn(),
            { n: bs.length, retry: bs[1] && bs[1].retry, err: errText(), pivot: pivotOn() });
        RA().close();
        await sleep(80);
        // Quick actions' two rows: no chart in what they offer
        var t = await typed(LONG), r1 = t.rows[0] || {}, o = await palOpen('ask about'), r2 = prow('Ask about this report', true);
        set('shutPalette', same(t.top, ['AI', 'help']) && r1.sub === 'a view or a short summary of the rows in view' && o && !!r2 && r2.r.sub === 'a question in plain words: a view or a short summary', { top: t.top, r1: r1, r2: r2 && r2.r });
    };

    (async function () {
        try {
            await boot();
            if (!SC[SCN]) throw new Error('no scenario ' + SCN);
            await SC[SCN]();
        } catch (e) {
            R.fatal = String((e && e.stack) || e);
        }
        R.info.sent = SENT.length;
        window.__HCRESULT = R;
        window.__HCDONE = true;
    })();
})();
