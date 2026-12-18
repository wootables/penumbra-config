// pivotapply suite - page half (2026-12-17): a pivot drawn from a plain description (window.Penumbra.pivots, the
// module js/penumbra_pivotapply.js loaded on first use) on the REAL main.js with the builder lifted from index.php.
//   apdesc   describe(): loaded on first use, the columns and the splits each takes, the builder's value types; a
//            check draws nothing; no pivot, no current()
//   apcheck  check(): each refusal (a column, a split the column cannot take, a value its column cannot give, a
//            derived value first, a field twice, an unknown key, Top N, a filter, a list, the restricted report) and
//            what a description becomes (the builder's settings)
//   apdraw   apply() from the table: drawn through Generate, its summary, the numbers, Undo (to the table, to the
//            pivot before), one at a time, a stale Undo refused, a Generate refusal passed back
//   paround  on a saved pivot: current() and back (the same settings), the sort kept, a value's look, Top N kept and
//            dropped, Top N within a parent, no Grand Total column
//   gapply   over a grouping: the warning, Undo to the plain table
(function () {
    var SCN = window.__SCN;
    var R = { scn: SCN, chk: {}, info: {}, errors: [] };
    window.addEventListener('error', function (e) { R.errors.push(String(e.message || e)); });
    window.addEventListener('unhandledrejection', function (e) { R.errors.push('unhandled: ' + String(e.reason && e.reason.message || e.reason)); });
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(25); return fn(); }
    function cells() { return document.querySelectorAll('#pivotResultTable tbody td[data-agg-idx]'); }
    function P() { return window.Penumbra.pivots; }
    function M() { return window.Penumbra.pivotMenu; }
    function A() { return window.Penumbra.pivotApi; }
    function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    function set(k, v, info) { R.chk[k] = !!v; if (info !== undefined) R.info[k] = info; }
    function strip(r) { if (!r || typeof r !== 'object') return r; var o = {}; for (var k in r) { if (k !== 'undo' && k !== 'settings') o[k] = r[k]; } if (r.settings) o.rows = r.settings.rows; return o; }
    function pick(s) { if (!s) return s; return { rows: s.rows, cols: s.cols, agg: s.agg, aggLabels: s.aggLabels, aggShade: s.aggShade, stickyColCount: s.stickyColCount, rankN: s.rankN, rankDir: s.rankDir, rankAgg: s.rankAgg, rankScope: s.rankScope, rankOther: s.rankOther, totalRowAggs: s.totalRowAggs }; }
    // a promise given at most ms: a check whose promise never settles turns red, and the scenario goes on
    function go(p, ms) { return Promise.race([p, sleep(ms || 25000).then(function () { return { timeout: true }; })]); }
    async function boot() {
        if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 150000))) throw new Error('boot: never loaded');
        if (/^p/.test(SCN) && !(await until(function () { return cells().length > 0; }, 20000))) throw new Error('no pivot value cells');
        await sleep(600);
        window.__toasts = [];
        window.show_text = function (html) { window.__toasts.push(String(html)); };
        if (!window.Penumbra || !window.Penumbra.pivots) throw new Error('no window.Penumbra.pivots');
    }
    function refused(r, re) { return !!r && r.ok === false && re.test(String(r.error || '')); }
    function txt(el) {
        var c = el.cloneNode(true);
        Array.prototype.forEach.call(c.querySelectorAll('.sort-icon, .col-sort-icon, .sort-rank, .pivot-collapse-toggle, button'), function (n) { n.remove(); });
        return c.textContent.replace(/\s+/g, ' ').trim();
    }
    function head(t) {
        return Array.prototype.filter.call(document.querySelectorAll('#pivotResultTable thead th'), function (h) { return !h.hasAttribute('data-row-field') && !h.hasAttribute('colspan') && txt(h) === t; })[0] || null;
    }
    // the pivot's settings, compared as the builder writes them (an empty list and a list of blanks are the same)
    var KEYS = ['rows', 'cols', 'vals', 'agg', 'aggLabels', 'aggColOverrides', 'aggFilters', 'aggFormulas', 'aggShade', 'aggFormat', 'aggHighlight', 'rowLayout', 'colLayout',
        'sortOrder', 'colSortOrder', 'stickyColCount', 'totalColAggs', 'totalRowAggs', 'totalRowAggLabels', 'totalRowAggBaseIdx', 'rankN', 'rankDir', 'rankAgg', 'rankOther', 'rankScope',
        'noBreakdown', 'startExpanded', 'hideEmpty'];
    function norm(v) {
        if (Array.isArray(v) && v.length && v.every(function (x) { return x == null || x === ''; })) return null;
        return v === undefined ? null : v;
    }
    function diffKeys(a, b) { return KEYS.filter(function (k) { return !same(norm(a && a[k]), norm(b && b[k])); }).map(function (k) { return k + ': ' + JSON.stringify(a && a[k]) + ' / ' + JSON.stringify(b && b[k]); }); }

    var SC = {};
    SC.apdesc = async function () {
        set('lazyBefore', !window.PenumbraPivotApply && !document.querySelector('script[src*="penumbra_pivotapply"]'));
        var d = await go(P().describe());
        set('lazyAfter', !!window.PenumbraPivotApply && !!document.querySelector('script[src*="penumbra_pivotapply.js?v=1"]'), { d: d && d.ok, err: d && d.error });
        set('descOk', !!d && d.ok === true && d.allowed === true && d.rows === 300 && d.pivot === null, { ok: d && d.ok, allowed: d && d.allowed, rows: d && d.rows, pivot: d && d.pivot });
        var by = {};
        ((d && d.columns) || []).forEach(function (c) { by[c.name] = c; });
        set('descCols', !!(by.V_DATE && by.V_DATE.kind === 'date' && by.V_DATE.detail === 'day' && by.H_AMT && by.H_AMT.kind === 'number' && by.V_AMOUNT && by.V_AMOUNT.kind === 'number'
            && by.V_NAME && by.V_NAME.kind === 'text' && !by.H_JSON), { V_DATE: by.V_DATE, H_AMT: by.H_AMT, V_AMOUNT: by.V_AMOUNT, V_NAME: by.V_NAME, json: !!by.H_JSON, n: Object.keys(by).length });
        var vb = (by.V_DATE && by.V_DATE.by) || [], ab = (by.H_AMT && by.H_AMT.by) || [];
        set('descSplits', ['year', 'fy', 'yq', 'fyq', 'ym', 'quarter', 'fquarter', 'month', 'monthnum', 'dow'].every(function (x) { return vb.indexOf(x) >= 0; }) && vb.indexOf('hour') < 0 && vb.indexOf('bin') < 0
            && ['bin', 'binlog', 'bins'].every(function (x) { return ab.indexOf(x) >= 0; }) && ab.indexOf('year') < 0 && !(by.V_STATUS && by.V_STATUS.by), { vb: vb, ab: ab, status: by.V_STATUS && by.V_STATUS.by, nl: by.H_NL && by.H_NL.by });
        var opts = Array.prototype.map.call(document.querySelectorAll('#pivot-aggregation-selector option'), function (o) { return o.value; }).filter(Boolean);
        var ids = ((d && d.values) || []).map(function (v) { return v.id; });
        set('descValues', opts.length > 30 && same(ids, opts), { opts: opts.length, ids: ids.length });
        var vv = {};
        ((d && d.values) || []).forEach(function (v) { vv[v.id] = v; });
        set('descReads', !!(vv.sum && vv.sum.reads === 'a number column' && vv.count && vv.count.reads === 'any column, or none' && vv.mode && vv.mode.reads === 'any column'
            && vv.pct_row_total && vv.pct_row_total.reads === 'the value above it' && vv.formula && /labels/.test(vv.formula.reads) && vv.wavg && /weight/.test(vv.wavg.reads)
            && vv.p90 && vv.p90.reads === 'a number column' && vv.sum.rankable === true && vv.mode.rankable === false), { sum: vv.sum, count: vv.count, formula: vv.formula, wavg: vv.wavg, mode: vv.mode });
        var h0 = window.__HC_HIDES;
        var c = await go(P().check({ rows: ['H_GROUP'] }));
        await sleep(300);
        set('checkDraws', !!c && c.ok === true && window.__HC_HIDES === h0 && !M().on() && same(c.settings.rows, ['H_GROUP']), { c: strip(c), h: [h0, window.__HC_HIDES] });
        set('currentNull', (await go(P().current())) === null);
    };

    SC.apcheck = async function () {
        async function ck(spec) { return await go(P().check(spec)); }
        var r, a, b;
        r = await ck({ rows: ['NOPE'] }); set('ckUnknownCol', refused(r, /no column called NOPE/), r);
        r = await ck({ rows: ['V_DATE:hour'] }); set('ckHour', refused(r, /not detailed enough to split by Hour/), r);
        r = await ck({ rows: ['V_DATE:dow'] }); set('ckDow', r.ok === true && r.settings.rows[0] === 'V_DATE:dow', strip(r));
        r = await ck({ rows: [{ field: 'v_date', by: 'Fiscal Year' }] }); set('ckByLabel', r.ok === true && r.settings.rows[0] === 'V_DATE:fy', strip(r));
        r = await ck({ rows: [{ field: 'V_NAME', by: 'year' }] }); set('ckDateOnText', refused(r, /V_NAME is not a date column/), r);
        r = await ck({ rows: ['V_NAME:bin100'] }); set('ckBinText', refused(r, /V_NAME is not a number column/), r);
        r = await ck({ rows: [{ field: 'H_AMT', by: 'bin', width: 50 }] }); set('ckBinNum', r.ok === true && r.settings.rows[0] === 'H_AMT:bin50', strip(r));
        r = await ck({ rows: [{ field: 'H_AMT', edges: [100, 50] }] }); set('ckBinsEdges', r.ok === true && r.settings.rows[0] === 'H_AMT:bins50_100', strip(r));
        r = await ck({ rows: [{ field: 'H_AMT', by: 'bin', width: 2.5 }] }); set('ckBinWidth', refused(r, /whole number/), r);
        r = await ck({ rows: ['H_GROUP'], values: [{ type: 'sum', field: 'V_NAME' }] }); set('ckSumText', refused(r, /needs a number column: V_NAME/), r);
        r = await ck({ rows: ['H_GROUP'], values: [{ type: 'Sum', field: 'h_amt' }, { type: 'Average', field: 'V_AMOUNT' }, { type: 'p90', field: 'H_NUM' }] });
        set('ckSumNum', r.ok === true && same(r.settings.agg, ['sum', 'avg', 'p90']) && same(r.settings.aggColOverrides, ['H_AMT', 'V_AMOUNT', 'H_NUM']) && r.settings.vals === 'H_AMT', strip(r));
        r = await ck({ rows: ['H_GROUP'], values: ['pct_row_total'] }); set('ckDerivedFirst', refused(r, /works from a value above it/), r);
        r = await ck({ rows: ['H_GROUP'], values: ['count', 'pct_row_total'] });
        set('ckDerivedAfter', r.ok === true && same(r.settings.agg, ['count', 'pct_row_total']) && r.settings.aggColOverrides[1] === null, r.ok ? r.settings : r);
        r = await ck({ rows: ['H_GROUP'], values: ['count'] }); set('ckCountDefault', r.ok === true && r.settings.vals === 'H_GROUP' && r.settings.aggColOverrides[0] === 'H_GROUP', r.ok ? r.settings : r);
        r = await ck({ rows: ['H_GROUP'], columns: ['h_group'] }); set('ckDup', refused(r, /used twice/), r);
        r = await ck({ rows: ['H_GROUP'], chart: 'bar' }); set('ckUnknownKey', refused(r, /Unknown pivot setting "chart"/), r);
        a = await ck({ rows: ['H_GROUP'], values: [{ type: 'wavg', field: 'H_AMT', weight: 'H_NUM' }] });
        b = await ck({ rows: ['H_GROUP'], values: [{ type: 'wavg', field: 'H_AMT' }] });
        set('ckWavg', a.ok === true && a.settings.agg[0] === 'wavg@H_NUM' && refused(b, /weight column/), { a: strip(a), agg: a.settings && a.settings.agg, b: b });
        a = await ck({ rows: ['H_GROUP'], values: ['count', 'pct_row_total'], top: { n: 3, by: 2 } });
        b = await ck({ rows: ['H_GROUP'], values: ['count', 'pct_row_total'], top: { n: 3 } });
        set('ckTopBy', refused(a, /cannot rank by/) && b.ok === true && b.settings.rankAgg === 'count' && b.settings.rankN === 3 && b.settings.rankDir === 'top' && b.settings.rankOther === true, { a: a, b: b.ok ? pick(b.settings) : b });
        a = await ck({ rows: ['H_GROUP', 'H_GROUP2'], top: { n: 1, within: 'H_GROUP2' } });
        b = await ck({ rows: ['H_GROUP', 'H_GROUP2'], top: { n: 1, within: 'H_GROUP' } });
        set('ckTopWithin', refused(a, /above the last one/) && b.ok === true && b.settings.rankScope === 'H_GROUP', { a: a, b: b.ok ? pick(b.settings) : b });
        r = await ck({ rows: ['H_GROUP'], grandTotal: false }); set('ckGrandOff', r.ok === true && Array.isArray(r.settings.totalRowAggs) && r.settings.totalRowAggs.length === 0, r.ok ? pick(r.settings) : r);
        a = await ck({ rows: ['H_GROUP'], values: [{ type: 'count', filter: '()' }] });
        b = await ck({ rows: ['H_GROUP'], values: [{ type: 'count', filter: 'V_STATUS = Open' }] });
        set('ckFilter', refused(a, /could not be read/) && b.ok === true && same(b.settings.aggFilters, ['V_STATUS = Open']), { a: a, b: b.ok ? b.settings.aggFilters : b, probe: ['((', '()', ')', 'and'].map(function (f) { return [f, A().filterOk(f)]; }) });
        var d = await go(P().describe()), nl = ((d.columns || []).filter(function (c) { return c.name === 'H_NL'; })[0] || {}).by || [];
        a = await ck({ rows: [{ field: 'H_NL', split: 'new line' }] });
        b = await ck({ rows: [{ field: 'V_NAME', split: ';' }] });
        set('ckDelim', nl.indexOf('dnl') >= 0 && a.ok === true && a.settings.rows[0] === 'H_NL:dnl' && refused(b, /does not hold lists separated by ;/), { nl: nl, a: strip(a), b: b });
        r = await ck({ rows: ['V_DATE:year@H_DATE'] }); set('ckActive', refused(r, /active from one date to another/), r);
        a = await ck({ rows: ['H_GROUP'], frozen: 5 });
        b = await ck({ rows: ['H_GROUP'], rowLayout: 'flat', columnLayout: 'flat', sort: 'desc', frozen: 1, hideEmpty: true, expanded: true, breakdown: false });
        var s = b.settings || {};
        set('ckOptions', refused(a, /frozen must be/) && b.ok === true && s.rowLayout === 'flat' && s.colLayout === 'flat' && s.sortOrder === 'desc' && s.colSortOrder === 'desc'
            && s.stickyColCount === 1 && s.hideEmpty === true && s.startExpanded === true && s.noBreakdown === true, { a: a, s: s });
        document.body.classList.add('restrict-pivot');
        r = await ck({ rows: ['H_GROUP'] });
        var dr = await go(P().describe());
        document.body.classList.remove('restrict-pivot');
        set('ckRestricted', refused(r, /turned off/) && dr.allowed === false, { r: r, allowed: dr.allowed });
        r = await ck({ rows: ['H_GROUP'], values: [{ type: 'sum', field: 'H_AMT', label: '  My   amount  ' }] });
        set('ckLabel', r.ok === true && same(r.settings.aggLabels, ['My amount']) && /Values: My amount/.test(r.summary), strip(r));
    };

    SC.apdraw = async function () {
        var spec = { rows: ['H_GROUP'], columns: ['V_STATUS'], values: [{ type: 'sum', field: 'H_AMT', label: 'Amt' }, 'count'] };
        var r = await go(P().apply(spec)), s = M().settings();
        set('drOk', r.ok === true && M().on() && !!s && same(s.rows, ['H_GROUP']) && same(s.cols, ['V_STATUS']) && same(s.agg, ['sum', 'count']) && same(s.aggLabels, ['Amt', null])
            && cells().length > 0 && typeof r.undo === 'function', { r: strip(r), s: pick(s), cells: cells().length });
        set('drSummary', r.summary === 'Rows: H_GROUP; Columns: V_STATUS; Values: Amt, Count', r.summary);
        // the Count's Grand Total: every row of the report
        var foot = Array.prototype.map.call(document.querySelectorAll('#pivotResultTable tfoot td'), function (td) { return td.textContent.replace(/\s+/g, ' ').trim(); });
        set('drCount', foot.indexOf('300') >= 0, foot.slice(0, 12));
        set('drBuilder', $('#pivot-rows .pivot-column-item').length === 1 && $('#pivot-agg-table-body tr').length === 2 && !$('#pivotErrorBox').text().trim(), { rows: $('#pivot-rows .pivot-column-item').length, aggs: $('#pivot-agg-table-body tr').length });
        var u = r.undo ? await go(r.undo()) : null;
        set('drUndo', !!u && u.ok === true && !M().on() && $('#resultsTable').is(':visible') && !$('#pivot-output-container').is(':visible'), { u: strip(u), on: M().on() });
        var u2 = await go(P().undo());
        set('drUndoOnce', u2.ok === false && /nothing to undo/i.test(u2.error), u2);
        // a pivot, another over it, Undo: the first one back
        var a = await go(P().apply(spec)), s1 = M().settings();
        var b = await go(P().apply({ rows: ['H_GROUP2'], columns: [], values: ['count'] })), s2 = M().settings();
        var ub = await go(P().undo()), s3 = M().settings();
        set('drUndoPivot', a.ok === true && b.ok === true && ub.ok === true && same(s2.rows, ['H_GROUP2']) && same(s2.cols, []) && !diffKeys(s1, s3).length,
            { a: strip(a), b: strip(b), ub: strip(ub), s2: pick(s2), diff: diffKeys(s1, s3) });
        // two at once: the second refused
        var p1 = P().apply({ rows: ['V_STATUS'], columns: [] }), p2 = P().apply({ rows: ['H_FLAG'], columns: [] });
        var r1 = await go(p1), r2 = await go(p2);
        set('drBusy', r1.ok === true && r2.ok === false && /already being drawn/.test(r2.error) && same(M().settings().rows, ['V_STATUS']), { r1: strip(r1), r2: strip(r2), rows: M().settings().rows });
        // an Undo after the pivot was changed another way: refused, the change stays
        var c = await go(P().apply({ rows: ['H_GROUP'], values: ['count'] }));
        var h0 = window.__HC_HIDES, x = M().settings();
        x.stickyColCount = 0;
        M().rebuild(x);
        await until(function () { return (window.__HC_HIDES || 0) > h0 && M().settings().stickyColCount === 0; }, 20000);
        await sleep(400);
        var uc = c.undo ? await go(c.undo()) : null;
        set('drUndoStale', c.ok === true && !!uc && uc.ok === false && /changed since/.test(uc.error) && M().settings().stickyColCount === 0, { c: strip(c), uc: uc });
        // a description the builder's Generate refuses (a formula reading a label that is not there): its reason back,
        // the pivot on screen as it was, the builder's error box empty
        var before = JSON.stringify(M().settings());
        var rf = await go(P().apply({ values: ['count', { type: 'formula', formula: '{Nope} * 2' }] }), 8000);
        set('drRefused', rf.ok === false && /Nope/.test(rf.error) && JSON.stringify(M().settings()) === before && !$('#pivotErrorBox').text().trim() && M().on(), { rf: rf });
    };

    SC.paround = async function () {
        var cur = await go(P().current());
        set('rtCurrent', !!cur && same(cur.rows, ['H_GROUP', 'H_GROUP2']) && same(cur.columns, ['V_STATUS']) && cur.values.length === 1 && cur.values[0].type === 'sum'
            && cur.values[0].field === 'H_AMT' && cur.values[0].label === 'Amt' && cur.frozen === 2 && cur.grandTotal === true && cur.top === null && cur.rowLayout === 'nested', cur);
        var s0 = M().settings();
        var r = await go(P().apply(cur)), s1 = M().settings();
        set('rtSame', r.ok === true && !diffKeys(s0, s1).length, { r: strip(r), diff: diffKeys(s0, s1) });
        // the reader's sort stays over a draw of the same fields
        var th = head('Open'), h0 = window.__HC_HIDES;
        if (th) M().sort(th, 'desc');
        await sleep(600);
        var sorted = !!th && th.getAttribute('aria-sort') === 'descending';
        var k = await go(P().apply({ frozen: 1 }));
        var th2 = head('Open');
        set('keepSort', sorted && k.ok === true && M().settings().stickyColCount === 1 && !!th2 && th2.getAttribute('aria-sort') === 'descending', { sorted: sorted, k: strip(k), now: th2 && th2.getAttribute('aria-sort') });
        // a value's look, its label and Top N carried over a change of rows
        h0 = window.__HC_HIDES;
        var x = M().settings();
        x.aggShade = ['bar']; x.rankN = 2; x.rankDir = 'top'; x.rankAgg = 'sum'; x.rankOther = true;
        M().rebuild(x);
        await until(function () { return (window.__HC_HIDES || 0) > h0 && same(M().settings().aggShade, ['bar']) && M().settings().rankN === 2; }, 20000);
        await sleep(400);
        var c = await go(P().apply({ rows: ['H_GROUP'] })), s2 = M().settings();
        set('carryLook', c.ok === true && same(s2.rows, ['H_GROUP']) && same(s2.cols, ['V_STATUS']) && same(s2.agg, ['sum']) && same(s2.aggShade, ['bar']) && same(s2.aggLabels, ['Amt']) && s2.stickyColCount === 1,
            { c: strip(c), s2: pick(s2) });
        set('carryTop', s2.rankN === 2 && s2.rankDir === 'top' && s2.rankAgg === 'sum', pick(s2));
        var d = await go(P().apply({ values: ['count'] })), s3 = M().settings();
        set('dropTop', d.ok === true && s3.rankDir === null && s3.rankN === null && (d.warnings || []).some(function (w) { return /Top 2 is off/.test(w); }) && same(s3.agg, ['count']) && norm(s3.aggShade) === null,
            { d: strip(d), s3: pick(s3) });
        var t = await go(P().apply({ rows: ['H_GROUP', 'H_GROUP2'], values: [{ type: 'sum', field: 'H_AMT' }], top: { n: 1, dir: 'bottom', within: 'H_GROUP', other: false } })), s4 = M().settings();
        set('topDrawn', t.ok === true && s4.rankN === 1 && s4.rankDir === 'bottom' && s4.rankAgg === 'sum' && s4.rankScope === 'H_GROUP' && s4.rankOther === false, { t: strip(t), s4: pick(s4) });
        var g = await go(P().apply({ grandTotal: false })), s5 = M().settings(), cg = await go(P().current());
        set('grandOff', g.ok === true && Array.isArray(s5.totalRowAggs) && s5.totalRowAggs.length === 0 && !!cg && cg.grandTotal === false, { g: strip(g), s5: pick(s5) });
    };

    SC.gapply = async function () {
        var st0 = A().state();
        var r = await go(P().apply({ rows: ['H_GROUP2'], values: ['count'] }));
        set('grWarn', st0.grouped === true && r.ok === true && (r.warnings || []).some(function (w) { return /grouping on screen was replaced/.test(w); }) && M().on(), { st0: st0, r: strip(r) });
        var u = r.undo ? await go(r.undo()) : null;
        set('grUndo', !!u && u.ok === true && !M().on() && $('#resultsTable').is(':visible'), { u: strip(u), st: A().state() });
    };

    (async function () {
        try {
            await boot();
            if (!SC[SCN]) throw new Error('no scenario ' + SCN);
            await SC[SCN]();
        } catch (e) {
            R.fatal = String((e && e.stack) || e);
        }
        window.__HCRESULT = R;
        window.__HCDONE = true;
    })();
})();
