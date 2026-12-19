// groupapply suite - page half (2026-12-17): a grouping applied from a plain description (window.Penumbra.groupings,
// the module js/penumbra_groupapply.js loaded on first use) on the REAL main.js with the REAL grouping dialog lifted
// from index.php, the List layout's module and the pivot builder.
//   adesc    describe(): loaded on first use; the columns (where, kind, how many values, their choices), the
//            dialog's summaries, the layouts; a check applies nothing; no grouping, no current()
//   acheck   check(): each refusal and what a description becomes (the dialog's snapshot), its summary text
//   aapply   apply() from the table: through the dialog's Apply (never a confirm or an alert), the groups drawn,
//            busy refused, Undo to the table, one at a time, a stale Undo refused; a date period and ranges; a nested
//            column; the layout the number of groups picks; a layout named is kept; a layout flipped in place
//   garound  on a grouping (H_GROUP, every level open): current() and back, what is left out kept, a summary sort
//            without its summary, a new sort with a new layout, Undo to the grouping before
//   paround  over a pivot: the warning, Undo draws the pivot again
//   narrow   an 800px window: List refused
//   arownum  (2026-12-18, grprownum) the '#' row-number column: not in main.js getColumnsForGrouping() (the search
//            builder's list, then the table header's), describe() or the dialog's pickers; check() refuses it
(function () {
    var SCN = window.__SCN;
    var R = { scn: SCN, chk: {}, info: {}, errors: [] };
    window.addEventListener('error', function (e) { R.errors.push(String(e.message || e)); });
    window.addEventListener('unhandledrejection', function (e) { R.errors.push('unhandled: ' + String(e.reason && e.reason.message || e.reason)); });
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(25); return fn(); }
    function G() { return window.Penumbra.groupings; }
    function A() { return window.Penumbra.groupApi; }
    function M() { return window.Penumbra.pivotMenu; }
    function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    function set(k, v, info) { R.chk[k] = !!v; if (info !== undefined) R.info[k] = info; }
    function strip(r) { if (!r || typeof r !== 'object') return r; var o = {}; for (var k in r) { if (k !== 'undo') o[k] = r[k]; } return o; }
    // a promise given at most ms: a check whose promise never settles turns red, and the scenario goes on
    function go(p, ms) { return Promise.race([p, sleep(ms || 25000).then(function () { return { timeout: true }; })]); }
    function refused(r, re) { return !!r && r.ok === false && re.test(String(r.error || '')); }
    function snap() { var a = A(); return a ? a.snapshot() : null; }
    function lay(x) { return x || 'stacked'; }
    function grouped() { return document.body.classList.contains('group-mode-active'); }
    function bands() { return $('#groupedResultsContainer').children('.group-wrapper'); }
    function keys() { return bands().map(function () { return this.getAttribute('data-group-key'); }).get(); }
    // a band's rows, as the status bar's count sort reads them (never a row of a table inside a cell or a card)
    function rowsOf(w) { return $(w).find('tbody tr:not(.search-hidden)').filter(function () { return !$(this).closest('td, .pnb-card', w).length; }).length; }
    function counts($b) { return $b.map(function () { return rowsOf(this); }).get(); }
    // the fixture's rows per value of a column, largest first (ties by name)
    function tally(col) {
        var t = Object.create(null);
        window.__rowsFixture.forEach(function (r) { var v = r[col] == null ? '' : String(r[col]); t[v] = (t[v] || 0) + 1; });
        return Object.keys(t).map(function (k) { return { k: k, n: t[k] }; }).sort(function (a, b) { return (b.n - a.n) || (a.k < b.k ? -1 : 1); });
    }
    async function boot() {
        if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 150000))) throw new Error('boot: never loaded');
        if (/^g/.test(SCN) && !(await until(function () { return grouped() && bands().length > 0; }, 20000))) throw new Error('no grouping on screen');
        if (/^p/.test(SCN) && !(await until(function () { return document.querySelectorAll('#pivotResultTable tbody td[data-agg-idx]').length > 0; }, 20000))) throw new Error('no pivot value cells');
        await sleep(600);
        window.__toasts = [];
        window.show_text = function (html) { window.__toasts.push(String(html)); };
        window.__confirms = 0; window.confirm = function () { window.__confirms++; return true; };
        window.__alerts = 0; window.alert = function () { window.__alerts++; };
        if (!window.Penumbra || !window.Penumbra.groupings) throw new Error('no window.Penumbra.groupings');
    }
    async function nestedName() {
        var d = await go(G().describe());
        var n = ((d && d.columns) || []).filter(function (c) { return c.where === 'nested' && /SUB_NAME/.test(c.name); })[0];
        return n ? n.name : 'SUB_NAME';
    }

    var SC = {};
    SC.adesc = async function () {
        set('lazyBefore', !window.PenumbraGroupApply && !document.querySelector('script[src*="penumbra_groupapply"]'));
        var d = await go(G().describe());
        set('lazyAfter', !!window.PenumbraGroupApply && !!document.querySelector('script[src*="penumbra_groupapply.js?v=1"]'), { ok: d && d.ok, err: d && d.error });
        set('descOk', !!d && d.ok === true && d.allowed === true && d.rows === 300 && d.maxLevels === 3 && d.grouping === null,
            { ok: d && d.ok, allowed: d && d.allowed, rows: d && d.rows, max: d && d.maxLevels, grouping: d && d.grouping });
        var by = {}, cols = (d && d.columns) || [];
        cols.forEach(function (c) { by[c.name] = c; });
        var nested = cols.filter(function (c) { return c.where === 'nested'; });
        set('descCols', !!(by.V_STATUS && by.V_STATUS.where === 'visible' && by.V_STATUS.kind === 'text' && by.V_STATUS.values === 3 && !by.V_STATUS.by
            && by.H_GROUP && by.H_GROUP.where === 'hidden' && by.H_GROUP.values === 5 && by.V_DATE && by.V_DATE.kind === 'date'
            && by.H_AMT && by.H_AMT.kind === 'number' && by.H_AMT.bins === true && !by.H_GROUP.bins && !by.H_JSON
            && nested.length >= 2 && nested.every(function (c) { return !c.bins; })),
            { V_STATUS: by.V_STATUS, H_GROUP: by.H_GROUP, V_DATE: by.V_DATE && by.V_DATE.kind, H_AMT: by.H_AMT, json: !!by.H_JSON, nested: nested.map(function (c) { return c.name; }), n: cols.length });
        var ids = function (c) { return ((c && c.by) || []).map(function (b) { return b.id; }); };
        var vb = ids(by.V_DATE), ab = ids(by.H_AMT);
        set('descChoices', ['year', 'fy', 'yq', 'fyq', 'ym', 'quarter', 'fquarter', 'month', 'monthnum', 'dow'].every(function (x) { return vb.indexOf(x) >= 0; })
            && vb.indexOf('hour') < 0 && ab.indexOf('bin') >= 0 && ab.indexOf('binlog') >= 0 && ab.indexOf('year') < 0
            && ((by.V_DATE && by.V_DATE.by) || []).some(function (b) { return b.id === 'fy' && /fiscal/i.test(b.label); }), { vb: vb, ab: ab, nl: by.H_NL && by.H_NL.by });
        var opts = $('#groupAggType option').map(function () { return this.value; }).get();
        var sm = {};
        ((d && d.summaries) || []).forEach(function (x) { sm[x.id] = x; });
        set('descSummaries', opts.length === 12 && same(((d && d.summaries) || []).map(function (x) { return x.id; }), opts)
            && sm.sum.reads === 'a number column' && sm.stddev.reads === 'a number column' && sm.min.reads === 'a number or date column'
            && sm.mode.reads === 'any column' && sm.count_distinct.reads === 'any column' && sm.avg.label === 'Average', { opts: opts, sm: d && d.summaries });
        var ly = {};
        ((d && d.layouts) || []).forEach(function (l) { ly[l.id] = l; });
        set('descLayouts', !!(ly.stacked && ly.stacked.ok === true && ly.list && ly.list.ok === true && ly.board && ly.board.ok === false && /card view/.test(ly.board.why)),
            d && d.layouts);
        var h0 = window.__HC_HIDES;
        var c = await go(G().check({ levels: ['H_GROUP'] }));
        await sleep(300);
        set('checkNoApply', !!c && c.ok === true && !grouped() && window.__HC_HIDES === h0 && !$('#groupedResultsContainer').is(':visible'), strip(c));
        var cu = await go(G().current());
        set('currentNull', cu === null, cu);
    };

    SC.acheck = async function () {
        var g = G();
        function ck(spec) { return go(g.check(spec)); }
        var nest = await nestedName(), r;
        r = await ck('H_GROUP'); set('ckNotObj', refused(r, /Describe the grouping as an object/), r);
        r = await ck({ levels: ['H_GROUP'], colour: 1 }); set('ckUnknownKey', refused(r, /Unknown grouping setting "colour"/), r);
        r = await ck({}); set('ckNoLevels', refused(r, /Name the column to group by/), r);
        r = await ck({ levels: [] }); set('ckEmpty', refused(r, /levels needs one to 3 columns/), r);
        r = await ck({ levels: ['H_GROUP', 'H_GROUP2', 'V_STATUS', 'H_FLAG'] }); set('ckTooMany', refused(r, /at most 3 levels/), r);
        r = await ck({ levels: ['NOPE'] }); set('ckUnknownCol', refused(r, /There is no column called NOPE to group by/), r);
        r = await ck({ levels: ['V_DATE:fy', { field: 'v_date', by: 'year' }] }); set('ckDup', refused(r, /V_DATE is at level 1 and level 2/), r);
        r = await ck({ levels: ['H_GROUP', nest] }); set('ckNestedDeep', refused(r, /is a nested column, so it can only be the outermost level/), r);
        r = await ck({ levels: [nest, 'H_GROUP'] }); set('ckNestedOuter', !!r && r.ok === true && same(r.settings.levels, [nest, 'H_GROUP']), strip(r));
        window.__confirms = 0;
        r = await ck({ levels: ['V_ID'] }); set('ckUnique', refused(r, /Every row has a different V_ID/) && window.__confirms === 0, r);
        r = await ck({ levels: [{ field: 'H_GROUP', by: 'fy' }] }); set('ckByText', refused(r, /"fy" is not a way to group H_GROUP\. It is grouped by its values as they are\./), r);
        r = await ck({ levels: [{ field: 'V_DATE', by: 'hour' }] }); set('ckHour', refused(r, /"hour" is not a way to group V_DATE\. Its choices: year, fy/), r);
        r = await ck({ levels: [{ field: 'V_DATE', by: 'Fiscal Year' }] }); set('ckByLabel', !!r && r.ok === true && same(r.settings.levels, ['V_DATE:fy']), strip(r));
        r = await ck({ levels: ['v_date:FY'] }); set('ckTokenStr', !!r && r.ok === true && same(r.settings.levels, ['V_DATE:fy']), strip(r));
        r = await ck({ levels: ['V_DATE:decade'] }); set('ckTokenBad', refused(r, /"decade" is not a way to group V_DATE/), r);
        r = await ck({ levels: [{ field: 'H_AMT', by: 'bin' }] }); set('ckBinAuto', !!r && r.ok === true && same(r.settings.levels, ['H_AMT:bin']), strip(r));
        r = await ck({ levels: [{ field: 'H_AMT', width: 25 }] }); set('ckBinWidth', !!r && r.ok === true && same(r.settings.levels, ['H_AMT:bin25']), strip(r));
        r = await ck({ levels: ['H_AMT:bin25'] }); set('ckBinStr', !!r && r.ok === true && same(r.settings.levels, ['H_AMT:bin25']), strip(r));
        r = await ck({ levels: [{ field: 'H_AMT', width: 2.5 }] }); set('ckBinWidthBad', refused(r, /must be a whole number above 0/), r);
        r = await ck({ levels: [{ field: 'H_AMT', edges: [150, 50, 100] }] }); set('ckBinEdges', !!r && r.ok === true && same(r.settings.levels, ['H_AMT:bins50_100_150']), strip(r));
        r = await ck({ levels: [{ field: 'H_AMT', width: 25, edges: [50] }] }); set('ckWidthEdges', refused(r, /a width or edges, not both/), r);
        r = await ck({ levels: [{ field: 'H_GROUP', width: 10 }] }); set('ckBinText', refused(r, /H_GROUP is not a number column with enough different values/), r);
        r = await ck({ levels: [{ field: 'H_GROUP', colour: 'red' }] }); set('ckLevelKey', refused(r, /Unknown level setting "colour"/), r);
        r = await ck({ levels: [{ field: 'H_GROUP', split: ';' }] }); set('ckSplitNone', refused(r, /H_GROUP does not hold lists separated by ";"/), r);
        r = await ck({ levels: [{ field: 'H_NL', split: 'New Line' }] }); set('ckSplit', !!r && r.ok === true && same(r.settings.levels, ['H_NL:dnl']), strip(r));
        // the summary: its type, its column
        r = await ck({ levels: ['H_GROUP'], summary: { type: 'sum', field: 'H_GROUP2' } }); set('ckSumText', refused(r, /Sum reads numbers, and H_GROUP2 does not hold numbers/), r);
        r = await ck({ levels: ['H_GROUP'], summary: { type: 'Average', field: 'h_amt' } }); set('ckSumLabel', !!r && r.ok === true && same(r.settings.agg, { column: 'H_AMT', type: 'avg' }), strip(r));
        r = await ck({ levels: ['H_GROUP'], summary: { type: 'total', field: 'V_AMOUNT' } }); set('ckSumWord', !!r && r.ok === true && same(r.settings.agg, { column: 'V_AMOUNT', type: 'sum' }), strip(r));
        r = await ck({ levels: ['H_GROUP'], summary: { type: 'min', field: 'V_DATE' } }); set('ckMinDate', !!r && r.ok === true && same(r.settings.agg, { column: 'V_DATE', type: 'min' }), strip(r));
        r = await ck({ levels: ['H_GROUP'], summary: { type: 'max', field: 'H_GROUP2' } }); set('ckMaxText', refused(r, /Max reads numbers or dates, and H_GROUP2 holds neither/), r);
        r = await ck({ levels: ['H_GROUP'], summary: { type: 'mode', field: 'H_GROUP2' } }); set('ckModeText', !!r && r.ok === true && same(r.settings.agg, { column: 'H_GROUP2', type: 'mode' }), strip(r));
        r = await ck({ levels: ['H_GROUP'], summary: 'sum' }); set('ckSumNoField', refused(r, /A summary needs its column/), r);
        r = await ck({ levels: ['H_GROUP'], summary: { type: 'p90', field: 'H_AMT' } }); set('ckSumType', refused(r, /"p90" is not a summary\. Use sum, avg, median/), r);
        // the sort and top / bottom
        r = await ck({ levels: ['H_GROUP'], sort: 'summary' }); set('ckSortSumNone', refused(r, /Sorting by the summary needs a summary/), r);
        r = await ck({ levels: ['H_GROUP'], sort: 'count' }); set('ckSortDefault', !!r && r.ok === true && r.settings.sort === 'count|desc', strip(r));
        r = await ck({ levels: ['H_GROUP'], sort: { by: 'label', dir: 'descending' } }); set('ckSortDir', !!r && r.ok === true && r.settings.sort === 'label|desc', strip(r));
        r = await ck({ levels: ['H_GROUP'], sort: 'colour' }); set('ckSortBad', refused(r, /sort\.by must be label, count, summary/), r);
        r = await ck({ levels: ['H_GROUP'], top: { n: 3, by: 'count' } });
        set('ckTopBy', !!r && r.ok === true && r.settings.sort === 'count|desc' && same(r.settings.limit, { n: 3, dir: 'top', other: true, minRows: 0 }), strip(r));
        r = await ck({ levels: ['H_GROUP'], sort: 'label', top: { n: 3, by: 'count' } }); set('ckTopConflict', refused(r, /top keeps the groups in the sort order, which is by label/), r);
        r = await ck({ levels: ['H_GROUP'], top: { n: 2.5 } }); set('ckTopN', refused(r, /top\.n must be a whole number/), r);
        r = await ck({ levels: ['H_GROUP'], top: {} }); set('ckTopNone', refused(r, /top needs n/), r);
        r = await ck({ levels: ['H_GROUP'], top: { minRows: 5, dir: 'bottom', other: false } });
        set('ckTopMin', !!r && r.ok === true && same(r.settings.limit, { n: 0, dir: 'bottom', other: false, minRows: 5 }), strip(r));
        // the levels open at first, the layout
        r = await ck({ levels: ['H_GROUP', 'H_GROUP2'], expanded: true }); set('ckExpanded', !!r && r.ok === true && r.settings.startDepth === 2, strip(r));
        r = await ck({ levels: ['H_GROUP'], expanded: 4 }); set('ckExpandedBad', refused(r, /expanded must be 0 to 3/), r);
        r = await ck({ levels: ['H_GROUP'], expanded: 2 });
        var r9 = await ck({ levels: ['H_GROUP'], expanded: 3 });
        set('ckExpandedReach', !!r && r.ok === true && r.settings.startDepth === 1 && !!r9 && r9.ok === true && r9.settings.startDepth === 3, { r: strip(r), r9: strip(r9) });
        r = await ck({ levels: ['H_GROUP'], layout: 'board' }); set('ckBoard', refused(r, /The board layout needs the card view/), r);
        r = await ck({ levels: ['H_GROUP'], layout: 'grid' }); set('ckLayoutBad', refused(r, /layout must be stacked, list, board/), r);
        r = await ck({ levels: ['H_GROUP'], layout: 'list' }); set('ckList', !!r && r.ok === true && r.settings.layout === 'list' && /shown as a list\.$/.test(r.summary), strip(r));
        // what it says
        var lb = A().label('V_DATE:fy');
        r = await ck({ levels: ['H_GROUP', { field: 'V_DATE', by: 'fy' }], summary: { type: 'sum', field: 'H_AMT' }, top: { n: 3, by: 'summary' }, expanded: 1 });
        set('ckSummary', !!r && r.ok === true && r.summary === 'Grouped by H_GROUP, then ' + lb + '; each group shows Sum of H_AMT; sorted by the summary, highest first; '
            + 'the first 3 groups kept, the rest in (Other); the first level open; laid out as the number of groups suits.' && same(r.warnings, [])
            && same(r.settings, { v: 1, levels: ['H_GROUP', 'V_DATE:fy'], agg: { column: 'H_AMT', type: 'sum' }, sort: 'summary|desc', limit: { n: 3, dir: 'top', other: true, minRows: 0 }, startDepth: 1 }),
            { r: strip(r), lb: lb });
        $('#tableSearch').val('North');
        r = await ck({ levels: ['H_GROUP'] });
        $('#tableSearch').val('');
        set('ckSearchWarn', !!r && r.ok === true && (r.warnings || []).some(function (w) { return w === 'The search "North" is still on: the groups hold only the rows it keeps.'; }), strip(r));
        document.body.classList.add('restrict-grouping');
        r = await ck({ levels: ['H_GROUP'] });
        var d = await go(g.describe()), a = await go(g.apply({ levels: ['H_GROUP'] }));
        document.body.classList.remove('restrict-grouping');
        set('ckRestricted', refused(r, /Grouping is turned off for this report/) && refused(a, /Grouping is turned off/) && !!d && d.allowed === false && !grouped(), { r: r, a: strip(a), allowed: d && d.allowed });
    };

    SC.aapply = async function () {
        var g = G();
        window.__confirms = 0; window.__alerts = 0;
        var r = await go(g.apply({ levels: ['H_GROUP'], summary: { type: 'sum', field: 'H_AMT' }, top: { n: 3, by: 'count' } }), 30000), s = snap();
        set('apOk', !!r && r.ok === true && grouped() && !!s && same(s.levels, ['H_GROUP']) && same(s.agg, { column: 'H_AMT', type: 'sum' }) && s.sort === 'count|desc'
            && same(s.limit, { n: 3, dir: 'top', other: true, minRows: 0 }) && same(r.settings, s), { r: strip(r), s: s });
        // the groups drawn: the 3 largest, largest first, then (Other) with the rest
        var b = bands(), other = b.filter('[data-group-other]'), real = b.not('[data-group-other]'), cnt = counts(real), t = tally('H_GROUP');
        var rest = other.length ? rowsOf(other[0]) : -1;
        set('apDrawn', real.length === 3 && other.length === 1 && same(cnt, [t[0].n, t[1].n, t[2].n]) && cnt[0] + cnt[1] + cnt[2] + rest === 300,
            { cnt: cnt, rest: rest, t: t, keys: keys() });
        set('apAsk', window.__confirms === 0 && window.__alerts === 0, { confirms: window.__confirms, alerts: window.__alerts });
        set('apSummaryText', !!r && r.summary === 'Grouped by H_GROUP; each group shows Sum of H_AMT; sorted by size, largest first; the first 3 groups kept, the rest in (Other); every group closed; laid out as the number of groups suits.',
            r && r.summary);
        $('#loadingOverlay').css('display', 'flex');
        var busy = await go(g.apply({ levels: ['H_GROUP2'] }));
        $('#loadingOverlay').hide();
        set('apBusy', refused(busy, /Penumbra is busy/) && same(snap().levels, ['H_GROUP']), busy);
        // Undo: to the table, once
        var u = r && r.undo ? await go(r.undo(), 30000) : null;
        set('apUndo', !!u && u.ok === true && !grouped() && !$('#groupedResultsContainer').is(':visible') && $('#resultsTable').is(':visible') && u.settings === null,
            { u: strip(u), st: A().state() });
        var u2 = r && r.undo ? await go(r.undo()) : null, u3 = await go(g.undo());
        set('apUndoOnce', refused(u2, /Only the last grouping applied this way can be undone/) && refused(u3, /There is nothing to undo/), { u2: u2, u3: u3 });
        // a stale Undo: the reader sorted the groups since
        var r2 = await go(g.apply({ levels: ['H_GROUP2'] }), 30000);
        window.Penumbra.groupMenu.sort('label', 'desc');
        await sleep(200);
        var u4 = r2 && r2.undo ? await go(r2.undo()) : null;
        set('apStale', !!r2 && r2.ok === true && refused(u4, /The grouping has changed since/) && grouped() && same(snap().levels, ['H_GROUP2']), { r2: strip(r2), u4: u4 });
        // a date period, then ranges of one's own, every level open
        var r3 = await go(g.apply({ levels: [{ field: 'V_DATE', by: 'fy' }, { field: 'H_AMT', edges: [50, 100, 150] }], expanded: true }), 30000), s3 = snap();
        set('apBuckets', !!r3 && r3.ok === true && !!s3 && same(s3.levels, ['V_DATE:fy', 'H_AMT:bins50_100_150']) && s3.startDepth === 2 && bands().length >= 4 && bands().length <= 6
            && bands().first().attr('data-group-col') === 'V_DATE:fy' && $('#groupedResultsContainer .group-wrapper .group-wrapper').length > bands().length,
            { r3: strip(r3), s3: s3, n: bands().length, col: bands().first().attr('data-group-col'), inner: $('#groupedResultsContainer .group-wrapper .group-wrapper').length });
        // a nested (@@JSON) column, outermost
        var nest = await nestedName();
        var r4 = await go(g.apply({ levels: [nest] }), 30000), s4 = snap();
        set('apNested', !!r4 && r4.ok === true && !!s4 && same(s4.levels, [nest]) && bands().length >= 10, { r4: strip(r4), s4: s4, n: bands().length });
        // no layout named and none chosen: past 8 groups the number of groups picks List (grpauto)
        var r5 = await go(g.apply({ levels: ['V_NAME'] }), 30000), s5 = snap();
        set('apAuto', !!r5 && r5.ok === true && !!s5 && lay(s5.layout) === 'list' && A().state().chosen === false && bands().length > 8,
            { r5: strip(r5), s5: s5, chosen: A().state().chosen, n: bands().length });
        // a layout named is chosen: a regroup that names none keeps it
        var r6 = await go(g.apply({ levels: ['H_GROUP2'], layout: 'stacked' }), 30000), s6 = snap();
        var r7 = await go(g.apply({ levels: ['V_NAME'] }), 30000), s7 = snap();
        set('apPicked', !!r6 && r6.ok === true && lay(s6 && s6.layout) === 'stacked' && !!r7 && r7.ok === true && lay(s7 && s7.layout) === 'stacked' && A().state().chosen === true,
            { r6: strip(r6), r7: strip(r7), s6: s6, s7: s7, chosen: A().state().chosen });
        // only the layout: flipped in place (the Apply completes at once)
        var k0 = keys();
        var r8 = await go(g.apply({ layout: 'list' }), 30000), s8 = snap();
        set('apList', !!r8 && r8.ok === true && lay(s8 && s8.layout) === 'list' && same(s8.levels, ['V_NAME']) && same(keys(), k0), { r8: strip(r8), s8: s8 });
    };

    SC.garound = async function () {
        var g = G();
        var c0 = await go(g.current()), s0 = snap();
        set('rtCurrent', !!c0 && same(c0.levels, ['H_GROUP']) && c0.summary === null && same(c0.sort, { by: 'label', dir: 'asc' }) && c0.top === null && c0.expanded === 3
            && (c0.layout === undefined || c0.layout === 'stacked'), { c0: c0, s0: s0 });
        var r = await go(g.apply(c0), 30000);
        set('rtSame', !!r && r.ok === true && same(snap(), s0) && bands().length === 6, { r: strip(r), s0: s0, now: snap() });
        // what is left out is kept: a summary and a limit added keep the levels and the open levels
        var r1 = await go(g.apply({ summary: { type: 'sum', field: 'H_AMT' }, top: { n: 2, other: false } }), 30000), s1 = snap();
        set('keepSummary', !!r1 && r1.ok === true && !!s1 && same(s1.levels, ['H_GROUP']) && same(s1.agg, { column: 'H_AMT', type: 'sum' }) && s1.startDepth === 3
            && same(s1.limit, { n: 2, dir: 'top', other: false, minRows: 0 }) && bands().length === 2 && $('#groupedResultsContainer .group-agg-value').length >= 2, { r1: strip(r1), s1: s1 });
        // new levels keep the summary, the limit and the open levels; the summary's sort, highest first
        var r2 = await go(g.apply({ levels: ['H_GROUP2'], sort: 'summary' }), 30000), s2 = snap();
        var av = bands().map(function () { return parseFloat(this.getAttribute('data-agg-value')); }).get();
        set('keepLevels', !!r2 && r2.ok === true && !!s2 && same(s2.levels, ['H_GROUP2']) && same(s2.agg, { column: 'H_AMT', type: 'sum' }) && s2.sort === 'summary|desc'
            && s2.startDepth === 3 && same(s2.limit, s1.limit) && av.length === 2 && av[0] >= av[1], { r2: strip(r2), s2: s2, av: av });
        // the summary taken away: its sort falls back to the name, and says so
        var r3 = await go(g.apply({ summary: null }), 30000), s3 = snap();
        set('sortFallback', !!r3 && r3.ok === true && !!s3 && s3.agg === null && s3.sort === 'label|asc' && same(keys(), ['Tier 1', 'Tier 2'])
            && (r3.warnings || []).some(function (w) { return w === 'With no summary, the groups are sorted by name.'; }), { r3: strip(r3), s3: s3, keys: keys() });
        // a new sort with a new layout: the groups ranked again (a regroup), then the layout
        var t = tally('H_GROUP2'), want = [t[0].k, t[1].k];
        var r4 = await go(g.apply({ sort: 'count', layout: 'list' }), 30000), s4 = snap();
        set('sortLayout', !!r4 && r4.ok === true && !!s4 && s4.sort === 'count|desc' && lay(s4.layout) === 'list' && same(keys(), want) && !same(want, ['Tier 1', 'Tier 2']),
            { r4: strip(r4), s4: s4, keys: keys(), want: want, t: t });
        // Undo: the grouping before, as it was (its sort, its layout, the layout not chosen)
        var u = r4 && r4.undo ? await go(r4.undo(), 30000) : null, su = snap();
        set('undoGroup', !!u && u.ok === true && same(su, s3) && same(keys(), ['Tier 1', 'Tier 2']) && A().state().chosen === false, { u: strip(u), su: su, s3: s3, chosen: A().state().chosen });
    };

    SC.paround = async function () {
        var g = G(), before = M().settings();
        var r = await go(g.apply({ levels: ['H_GROUP'] }), 30000);
        set('pvWarn', !!r && r.ok === true && (r.warnings || []).some(function (w) { return w === 'The pivot on screen was replaced: Undo brings it back.'; }), strip(r));
        set('pvGrouped', grouped() && !$('#pivot-output-container').is(':visible') && same(snap() && snap().levels, ['H_GROUP']) && bands().length === 6, { st: A().state(), n: bands().length });
        var u = r && r.undo ? await go(r.undo(), 40000) : null, after = M().on() ? M().settings() : null;
        set('pvUndo', !!u && u.ok === true && M().on() && !grouped() && !!after && same([after.rows, after.cols, after.agg, after.aggLabels], [before.rows, before.cols, before.agg, before.aggLabels])
            && document.querySelectorAll('#pivotResultTable tbody td[data-agg-idx]').length > 0, { u: strip(u), before: before && before.rows, after: after && [after.rows, after.cols, after.agg] });
    };

    SC.narrow = async function () {
        var g = G();
        var r = await go(g.check({ levels: ['H_GROUP'], layout: 'list' })), d = await go(g.describe());
        var l = ((d && d.layouts) || []).filter(function (x) { return x.id === 'list'; })[0];
        set('narrowList', refused(r, /The list layout needs a window at least 900 pixels wide/) && !!l && l.ok === false, { r: r, l: l });
    };

    SC.arownum = async function () {
        var g = G(), api = A(), sb = window._penumbraSearchBuilder;
        function names(c) { return c ? [].concat(c.visible || [], c.hidden || [], c.nested || []).map(function (n) { return String((n && n.name) || n); }) : []; }
        // the guard: the page has the column (main.js builds the header's '#' cell) and the builder lists it
        var th = document.querySelector('#tableHeader th[data-colname="#"]');
        var sbList = names(sb && typeof sb.getAvailableColumns === 'function' ? sb.getAvailableColumns() : null);
        set('rnGuard', !!th && sbList.indexOf('#') >= 0 && sbList.indexOf('V_STATUS') >= 0, { th: !!th, sb: !!sb, sbList: sbList });
        // main.js getColumnsForGrouping() as live pages read it (the builder there)
        var c = names(api.columns());
        set('rnSbCols', c.indexOf('#') < 0 && c.indexOf('V_STATUS') >= 0 && c.indexOf('H_GROUP') >= 0, c);
        var d = await go(g.describe());
        var dn = ((d && d.columns) || []).map(function (x) { return x.name; });
        set('rnDescribe', !!d && d.ok === true && dn.indexOf('#') < 0 && dn.indexOf('V_STATUS') >= 0, dn);
        var r1 = await go(g.check({ levels: ['#'] })), r2 = await go(g.check({ levels: ['H_GROUP', '#'] }));
        var r3 = await go(g.check({ levels: ['H_GROUP'], summary: { type: 'count', field: '#' } }));
        set('rnCheck', refused(r1, /^There is no column called # to group by\.$/) && refused(r2, /^There is no column called # to group by\.$/)
            && refused(r3, /^There is no column called # to summarise\.$/), { r1: r1, r2: r2, r3: r3 });
        // the fallback (no builder): the table header's list
        var cf;
        delete window._penumbraSearchBuilder;
        try { cf = names(api.columns()); } finally { window._penumbraSearchBuilder = sb; }
        set('rnFallback', cf.indexOf('#') < 0 && cf.indexOf('V_STATUS') >= 0 && cf.indexOf('H_GROUP') >= 0, cf);
        // the dialog as the toolbar's Group button opens it: a level's picker and the summary's column picker
        var btn = document.getElementById('groupTableBtn'), evs = btn ? ($._data(btn, 'events') || {}) : {};
        var dbg = { btn: !!btn, bound: !!(evs.click && evs.click.length) };
        $('#groupTableBtn').trigger('click');
        await sleep(150);
        var lv = $('#groupingColumnSelector .pcs-item').map(function () { return this.getAttribute('data-value'); }).get();
        var ag = $('#groupAggColumn .pcs-item').map(function () { return this.getAttribute('data-value'); }).get();
        var shown = $('#groupingLightbox').css('display') !== 'none';
        $('#groupingLightbox').stop(true, true).hide();
        set('rnDialog', shown && lv.indexOf('#') < 0 && ag.indexOf('#') < 0 && lv.indexOf('V_STATUS') >= 0 && ag.indexOf('V_STATUS') >= 0 && lv.indexOf('H_GROUP') >= 0,
            { shown: shown, dbg: dbg, lv: lv, ag: ag });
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
