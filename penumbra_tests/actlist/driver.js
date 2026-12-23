// actlist suite - page half (2026-12-18): the action list (window.Penumbra.actions, js/penumbra_actions.js loaded on first
// use) on the REAL main.js with the column menu, the card view, Quick actions, the grouping dialog, the pivot builder and
// the chart builder.
//   xdesc     describe(): loaded on first use; the list, what the flat table offers and why not, the columns, the view
//             now, main.js's actionsApi; a check applies nothing
//   xcheck    check(): each refusal (the list, a step, its settings, a column, a value, the page as the steps before it
//             leave it) and what a list becomes (its lines, its summary)
//   xapply    apply() / undo() on the flat table: a sort and a further level, columns hidden / shown / frozen, density
//             and rows per page (their kept picks put back as they were), a filter and its clearing (the filter box), a
//             query written again condition by condition (a value of several words quoted, its joins and parentheses
//             kept, joined to the filter there; raifix 12-20) and run, an undo once only, a stale undo refused, busy
//             refused, one apply at a time
//   xfail     a list the page refuses at its fourth step: the steps before it taken back, nothing to undo; a list check
//             refuses applies nothing
//   xcards    the rows as cards and their size, each undone (the viewer's kept view and size as they were)
//   xchart    a chart of a column in the chart builder; refused while the builder is open; undo closes it
//   xrestrict a reader of a report that keeps its columns: hide / show refused, the sort still theirs
//   gstep     on a grouping (H_GROUP, every group open): describe, the layout (the groups open before kept), every group
//             closed / opened (undo: the groups open before), a sort in every group, the grouping removed and put back,
//             a new grouping undone, freezing refused until the list ungroups first
//   pstep     over a pivot: the table's steps refused, a filter narrowing the rows it counts (the pivot kept; undone;
//             cleared and undone; raifix 12-20), a list that leaves it first, leaving it undone (the pivot again)
(function () {
    var SCN = window.__SCN;
    var R = { scn: SCN, chk: {}, info: {}, errors: [] };
    window.addEventListener('error', function (e) { R.errors.push(String(e.message || e)); });
    window.addEventListener('unhandledrejection', function (e) { R.errors.push('unhandled: ' + String(e.reason && e.reason.message || e.reason)); });
    function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
    async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(25); return fn(); }
    function X() { return window.Penumbra.actions; }
    function HM() { return window.Penumbra.headerMenu; }
    function C() { return window.Penumbra.cards; }
    function CH() { return window.Penumbra.cardsHost; }
    function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
    function set(k, v, info) { R.chk[k] = !!v; if (info !== undefined) R.info[k] = info; }
    function go(p, ms) { return Promise.race([p, sleep(ms || 25000).then(function () { return { timeout: true }; })]); }
    function refused(r, text, step) { return !!r && r.ok === false && String(r.error) === text && (step === undefined || r.step === step); }
    function ok(r) { return !!r && r.ok === true; }
    async function calm() { await until(function () { return !$('#loadingOverlay').is(':visible'); }, 20000); await sleep(150); }
    var IDS = ['filter', 'clearFilter', 'sort', 'clearSort', 'hide', 'show', 'showOnly', 'showAll', 'freeze', 'unfreeze', 'view', 'cardSize', 'density',
               'rowsPerPage', 'group', 'groupLayout', 'expandGroups', 'collapseGroups', 'ungroup', 'pivot', 'leavePivot', 'chart'];
    var SIZE_SAY = { compact: 'Small', standard: 'Medium', large: 'Large', xl: 'Extra large' };
    function avOf(d) { var av = {}; ((d && d.actions) || []).forEach(function (a) { av[a.action] = a.available; }); return av; }
    // the flat table
    function ths() { return Array.prototype.slice.call(document.querySelectorAll('#tableHeader th')); }
    function th(name) { return ths().filter(function (x) { return x.getAttribute('data-colname') === name; })[0] || null; }
    function vis(name) { var t = th(name); return !!t && t.style.display !== 'none'; }
    function shownNames() { return ths().filter(function (x) { return x.style.display !== 'none' && x.getAttribute('data-colname') && x.getAttribute('data-colname') !== '#'; }).map(function (x) { return x.getAttribute('data-colname'); }); }
    function shownPos(name) { var v = ths().filter(function (x) { return x.style.display !== 'none'; }); return v.indexOf(th(name)) + 1; }
    function rowsShown() { return $('#resultsTable > tbody > tr:visible'); }
    function cells(name) {
        var i = ths().indexOf(th(name));
        return rowsShown().map(function () { var td = this.children[i]; return td ? td.textContent.trim() : null; }).get();
    }
    function num(s) { return parseFloat(String(s).replace(/[^0-9.\-]/g, '')); }
    function desc(v) { if (v.length < 2) return false; for (var i = 1; i < v.length; i++) { if (num(v[i - 1]) < num(v[i])) return false; } return true; }
    function lsv(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
    function density() { var c = document.body.classList; return c.contains('density-compact') ? 'compact' : (c.contains('density-easy-read') ? 'easy-read' : 'standard'); }
    function look() { return { d: density(), r: String($('#rowsPerPageSelector').val()), dk: lsv('penumbra_pref_density'), rk: lsv('penumbra_report_preferences') }; }
    function lay() { return JSON.stringify(HM().layout()); }
    function fz() { return HM().frozen() || 0; }
    function flt() { return { box: String($('#tableSearch').val() || ''), applied: String(window._pnbAppliedSearch || '') }; }
    function chip() { var c = document.getElementById('sbCustomCols'); return !!c && $(c).css('display') !== 'none'; }
    function pageSig() { return JSON.stringify([HM().sortKeys(), lay(), density(), !!C().on(), C().size(), String($('#rowsPerPageSelector').val()), flt(), fz()]); }
    // the grouped view
    function grouped() { return document.body.classList.contains('group-mode-active'); }
    function bands() { return $('#groupedResultsContainer').children('.group-wrapper'); }
    function keys() { return bands().map(function () { return this.getAttribute('data-group-key'); }).get(); }
    function wpath(w) { return w.getAttribute('data-group-path') || w.getAttribute('data-group-key') || ''; }
    function openPaths() {
        return Array.prototype.filter.call(document.querySelectorAll('#groupedResultsContainer .group-wrapper.open'), function (w) { return !!wpath(w) && !w.closest('.group-grand-total'); }).map(wpath);
    }
    function glay() { var LH = window.Penumbra.groupLayoutHost; var v = LH ? String(LH.get() || 'stacked') : 'stacked'; return v; }
    function bandCells(i, name) {
        var w = bands()[i], t = w ? w.querySelector('table') : null;
        if (!t) return [];
        var hs = Array.prototype.slice.call(t.querySelectorAll('thead th')), k = -1;
        hs.forEach(function (h, j) { if (h.getAttribute('data-colname') === name) k = j; });
        return Array.prototype.filter.call(t.querySelectorAll('tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && tr.children.length === hs.length; })
            .map(function (tr) { return tr.children[k] ? tr.children[k].textContent.trim() : null; });
    }
    async function boot() {
        if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 150000))) throw new Error('boot: never loaded');
        if (!(await until(function () { var P = window.Penumbra || {}; return !!(P.colMenu && P.cards && P.headerMenu && window.PenumbraPalette && window.PenumbraPalette.boot); }, 20000))) throw new Error('no column menu, cards or Quick actions');
        if (/^g/.test(SCN) && !(await until(function () { return grouped() && bands().length > 0; }, 20000))) throw new Error('no grouping on screen');
        if (/^p/.test(SCN) && !(await until(function () { return document.querySelectorAll('#pivotResultTable tbody td[data-agg-idx]').length > 0; }, 20000))) throw new Error('no pivot value cells');
        if (/^x/.test(SCN) && !(await until(function () { return rowsShown().length > 0; }, 20000))) throw new Error('no table rows');
        await sleep(600);
        window.__toasts = [];
        window.show_text = function (html) { window.__toasts.push(String(html)); };
        window.__confirms = 0; window.confirm = function () { window.__confirms++; return true; };
        window.__alerts = 0; window.alert = function () { window.__alerts++; };
        if (!window.Penumbra || !window.Penumbra.actions) throw new Error('no window.Penumbra.actions');
    }

    var SC = {};
    SC.xdesc = async function () {
        set('lazyBefore', !window.PenumbraActions && !document.querySelector('script[src*="penumbra_actions"]'));
        var d = await go(X().describe());
        set('lazyAfter', ok(d) && !!window.PenumbraActions && !!document.querySelector('script[src*="penumbra_actions.js?v=1"]'), { ok: d && d.ok, err: d && d.error });
        var acts = (d && d.actions) || [], by = {};
        acts.forEach(function (a) { by[a.action] = a; });
        set('descList', same(acts.map(function (a) { return a.action; }), IDS)
            && acts.every(function (a) { return typeof a.does === 'string' && a.does.length > 5 && !!a.settings && typeof a.settings === 'object' && !Array.isArray(a.settings); })
            && same(Object.keys(by.sort.settings), ['column', 'direction', 'then']) && same(Object.keys(by.clearSort.settings), []) && same(Object.keys(by.filter.settings), ['condition'])
            && same(Object.keys(by.showOnly.settings), ['columns']) && same(Object.keys(by.view.settings), ['value']), acts.map(function (a) { return a.action; }));
        var av = avOf(d);
        var yes = ['filter', 'clearFilter', 'sort', 'clearSort', 'hide', 'show', 'showOnly', 'showAll', 'freeze', 'unfreeze', 'view', 'density', 'rowsPerPage', 'group', 'pivot', 'chart'];
        set('descAvail', yes.every(function (k) { return av[k] === true; })
            && av.cardSize === 'The card size is for the cards: show the rows as cards first.'
            && av.groupLayout === 'The table is not grouped.' && av.expandGroups === 'The table is not grouped.' && av.collapseGroups === 'The table is not grouped.'
            && av.ungroup === 'The table is not grouped.' && av.leavePivot === 'There is no pivot on screen.', av);
        var cols = (d && d.columns) || {}, hid = cols.hidden || [];
        set('descCols', same(cols.shown, ['V_ID', 'V_NAME', 'V_AMOUNT', 'V_DATE', 'V_LINK', 'V_STATUS']) && same(cols.shown, shownNames())
            && hid.indexOf('H_GROUP') >= 0 && hid.indexOf('H_AMT') >= 0 && hid.indexOf('#') < 0 && hid.length === 14, cols);
        set('descNow', same(d && d.now, { filter: '', sort: [], frozen: null, view: 'table', cardSize: null, density: 'standard', rowsPerPage: String($('#rowsPerPageSelector').val()),
            grouped: false, groupLayout: null, pivot: false }), { now: d && d.now, rows: $('#rowsPerPageSelector').val() });
        var V = window.Penumbra.actionsApi;
        set('descHook', !!V && typeof V.openNow === 'function' && typeof V.openTo === 'function' && V.openNow() === null && V.openTo(null) === true, { V: !!V });
        var before = pageSig();
        var c = await go(X().check([{ action: 'sort', column: 'V_AMOUNT', direction: 'desc' }, { action: 'hide', column: 'V_LINK' }, { action: 'density', value: 'compact' }, { action: 'view', value: 'cards' }]));
        set('checkNoApply', ok(c) && c.steps.length === 4 && pageSig() === before, { c: c, before: before, after: pageSig() });
    };

    SC.xcheck = async function () {
        var x = X(), r = {};
        function ck(s) { return go(x.check(s)); }
        var GIVE = "Give one step, such as { action: 'sort', column: 'AMOUNT', direction: 'desc' }, or a list of up to 10.";
        r.a = await ck(null); r.b = await ck('sort'); r.c = await ck([]); r.d = await ck(42);
        set('ckNotList', [r.a, r.b, r.c, r.d].every(function (y) { return refused(y, GIVE, 0); }), r);
        var ten = [], eleven = [];
        for (var i = 0; i < 11; i++) { eleven.push({ action: 'clearSort' }); if (i < 10) ten.push({ action: 'clearSort' }); }
        r = { a: await ck(eleven), b: await ck(ten) };
        set('ckTooMany', refused(r.a, 'A list has 10 steps at most.', 0) && refused(r.b, 'The rows are not sorted.', 1), r);
        r = { a: await ck([{ action: 'sort', column: 'V_ID', direction: 'asc' }, 'hide']) };
        set('ckNotObj', refused(r.a, "Each step is an object such as { action: 'sort', column: 'AMOUNT', direction: 'desc' }.", 2), r);
        r = { a: await ck({ column: 'V_ID' }) };
        set('ckNoAction', refused(r.a, 'Each step needs an action: one of ' + IDS.join(', ') + '.', 0), r);
        r = { a: await ck({ action: 'explode' }), b: await ck([{ action: 'density', value: 'compact' }, { action: 'explode' }]) };
        set('ckUnknown', refused(r.a, 'There is no action called explode. The actions are ' + IDS.join(', ') + '.', 0) && refused(r.b, 'There is no action called explode. The actions are ' + IDS.join(', ') + '.', 2), r);
        r = { a: await ck({ action: 'sort', column: 'V_ID', direction: 'asc', colour: 'red' }) };
        set('ckSetting', refused(r.a, 'sort has no setting called colour. Its settings: column, direction, then.'), r);
        r = { a: await ck({ action: 'clearSort', column: 'V_ID' }), b: await ck({ action: 'showAll', x: 1 }) };
        set('ckNoSettings', refused(r.a, 'clearSort takes no settings.') && refused(r.b, 'showAll takes no settings.'), r);
        r = { a: await ck({ action: 'sort', column: 'V_ID' }), b: await ck({ action: 'hide', column: '  ' }), c: await ck({ action: 'filter', condition: null }) };
        set('ckNeed', refused(r.a, 'sort needs a direction.') && refused(r.b, 'hide needs a column.') && refused(r.c, 'filter needs a condition.'), r);
        r = { a: await ck({ action: 'sort', column: 'V_ID', direction: 'up' }), b: await ck({ action: 'sort', column: 'V_ID', direction: 'Descending' }) };
        set('ckDir', refused(r.a, "direction is 'asc' or 'desc'.") && ok(r.b) && same(r.b.steps, [{ action: 'sort', does: 'Sort by V_ID, descending' }]), r);
        r = { a: await ck({ action: 'sort', column: 'V_ID', direction: 'asc', then: 'yes' }), b: await ck({ action: 'sort', column: 'V_ID', direction: 'asc', then: true }),
              c: await ck([{ action: 'sort', column: 'V_STATUS', direction: 'asc' }, { action: 'sort', column: 'V_AMOUNT', direction: 'desc', then: true }]),
              d: await ck([{ action: 'sort', column: 'V_STATUS', direction: 'asc' }, { action: 'sort', column: 'V_AMOUNT', direction: 'desc', then: true }, { action: 'sort', column: 'V_STATUS', direction: 'desc', then: true }]),
              e: await ck([{ action: 'sort', column: 'V_STATUS', direction: 'asc' }, { action: 'sort', column: 'V_STATUS', direction: 'asc', then: true }]) };
        set('ckThen', refused(r.a, 'then is true or false.') && ok(r.b) && r.b.steps[0].does === 'Sort by V_ID, ascending'
            && ok(r.c) && r.c.steps[1].does === 'Sort by V_AMOUNT, descending, as a further level'
            && ok(r.d) && r.d.steps[2].does === 'Sort by V_STATUS, descending, at its level of the sort'
            && refused(r.e, 'The rows are sorted by V_STATUS that way already.', 2), r);
        r = { a: await ck({ action: 'sort', column: 'NOPE', direction: 'asc' }), b: await ck({ action: 'sort', column: '#', direction: 'asc' }), c: await ck({ action: 'hide', column: '#' }) };
        set('ckCol', refused(r.a, 'There is no column called NOPE.') && refused(r.b, 'There is no column called #.') && refused(r.c, 'There is no column called #.'), r);
        r = { a: await ck({ action: 'sort', column: 'H_GROUP', direction: 'asc' }), b: await ck({ action: 'freeze', column: 'H_GROUP' }), c: await ck({ action: 'chart', column: 'H_GROUP' }) };
        set('ckHidden', refused(r.a, 'H_GROUP is hidden: show it first, then sort by it.') && refused(r.b, 'H_GROUP is hidden: show it first, then freeze it.')
            && refused(r.c, 'H_GROUP is hidden: show it first, then chart it.'), r);
        r = { a: await ck({ action: 'SORT', column: 'v_amount', direction: 'DESC' }) };
        set('ckCase', ok(r.a) && same(r.a.steps, [{ action: 'sort', does: 'Sort by V_AMOUNT, descending' }]), r);
        r = { a: await ck([{ action: 'show', column: 'H_GROUP' }, { action: 'sort', column: 'H_GROUP', direction: 'asc' }]) };
        set('ckChainShow', ok(r.a) && r.a.steps.length === 2 && r.a.summary === 'Show H_GROUP. Sort by H_GROUP, ascending.', r);
        r = { a: await ck([{ action: 'hide', column: 'V_STATUS' }, { action: 'sort', column: 'V_STATUS', direction: 'asc' }]) };
        set('ckChainHide', refused(r.a, 'V_STATUS is hidden: show it first, then sort by it.', 2), r);
        r = { a: await ck({ action: 'groupLayout', value: 'list' }), b: await ck({ action: 'collapseGroups' }), c: await ck({ action: 'ungroup' }) };
        set('ckNotGrouped', refused(r.a, 'The table is not grouped.') && refused(r.b, 'The table is not grouped.') && refused(r.c, 'The table is not grouped.'), r);
        r = { a: await ck([{ action: 'group', levels: ['H_GROUP'], layout: 'stacked' }, { action: 'groupLayout', value: 'list' }]),
              b: await ck([{ action: 'group', levels: ['H_GROUP'], layout: 'stacked' }, { action: 'expandGroups' }]),
              c: await ck([{ action: 'group', levels: ['H_GROUP'], layout: 'list' }, { action: 'expandGroups' }]),
              d: await ck([{ action: 'group', levels: ['H_GROUP'], layout: 'list' }, { action: 'groupLayout', value: 'list' }]) };
        set('ckChainGroup', ok(r.a) && r.a.steps[0].action === 'group' && r.a.steps[1].does === 'Group layout: List' && ok(r.b)
            && refused(r.c, 'Opening every group is for the Stacked layout.', 2) && refused(r.d, 'The groups are List already.', 2), r);
        r = { a: await ck([{ action: 'sort', column: 'V_ID', direction: 'asc' }, { action: 'group', levels: ['NOPE'] }]) };
        set('ckGroupBad', refused(r.a, 'There is no column called NOPE to group by.', 2), r);
        r = { a: await ck([{ action: 'chart', column: 'V_AMOUNT' }, { action: 'sort', column: 'V_ID', direction: 'asc' }]), b: await ck([{ action: 'sort', column: 'V_ID', direction: 'asc' }, { action: 'chart', column: 'V_AMOUNT' }]) };
        set('ckChartLast', refused(r.a, 'A chart opens the chart builder over the page: make it the last step.', 1) && ok(r.b) && r.b.steps[1].does === 'Chart V_AMOUNT in the chart builder', r);
        var rows = String($('#rowsPerPageSelector').val()), sz = C().size();
        r = { a: await ck({ action: 'clearSort' }), b: await ck({ action: 'clearFilter' }), c: await ck({ action: 'unfreeze' }), d: await ck({ action: 'show', column: 'V_ID' }),
              e: await ck({ action: 'hide', column: 'H_GROUP' }), f: await ck({ action: 'view', value: 'table' }), g: await ck({ action: 'density', value: 'standard' }),
              h: await ck({ action: 'rowsPerPage', value: rows }), i: await ck([{ action: 'view', value: 'cards' }, { action: 'view', value: 'cards' }]),
              j: await ck([{ action: 'view', value: 'cards' }, { action: 'cardSize', value: sz }]) };
        set('ckAlready', refused(r.a, 'The rows are not sorted.') && refused(r.b, 'The filter is empty already.') && refused(r.c, 'No columns are frozen.')
            && refused(r.d, 'V_ID is shown already.') && refused(r.e, 'H_GROUP is hidden already.') && refused(r.f, 'The rows are a table already.')
            && refused(r.g, 'The density is Standard already.') && refused(r.h, 'Rows per page is ' + (rows === 'all' ? 'All' : rows) + ' already.')
            && refused(r.i, 'The rows are cards already.', 2) && refused(r.j, 'The cards are ' + SIZE_SAY[sz] + ' already.', 2), { r: r, rows: rows, sz: sz });
        r = { a: await ck({ action: 'density', value: 'huge' }), b: await ck({ action: 'density', value: 'Easy Read' }), c: await ck({ action: 'rowsPerPage', value: '7' }),
              d: await ck({ action: 'rowsPerPage', value: 'none' }), e: await ck({ action: 'rowsPerPage', value: 'ALL' }), f: await ck({ action: 'view', value: 'grid' }),
              g: await ck([{ action: 'view', value: 'cards' }, { action: 'cardSize', value: 'huge' }]), h: await ck([{ action: 'view', value: 'cards' }, { action: 'cardSize', value: 'Extra large' }]),
              i: await ck({ action: 'cardSize', value: 'large' }) };
        var ROWS = 'value is one of 10, 25, 50, 100, 200, 500, all.';
        set('ckValues', refused(r.a, "value is 'standard', 'compact' or 'easy-read'.") && ok(r.b) && r.b.steps[0].does === 'Density: Easy read'
            && refused(r.c, ROWS) && refused(r.d, ROWS) && ok(r.e) && r.e.steps[0].does === 'Rows per page: All' && refused(r.f, "value is 'table' or 'cards'.")
            && refused(r.g, "value is 'compact', 'standard', 'large' or 'xl'.", 2) && ok(r.h) && r.h.steps[1].does === 'Card size: Extra large'
            && refused(r.i, 'The card size is for the cards: show the rows as cards first.'), r);
        r = { a: await ck({ action: 'leavePivot' }), b: await ck([{ action: 'pivot', rows: ['H_GROUP'], columns: ['V_STATUS'], values: 'count' }, { action: 'leavePivot' }]),
              c: await ck([{ action: 'pivot', rows: ['H_GROUP'], columns: ['V_STATUS'], values: 'count' }, { action: 'sort', column: 'V_ID', direction: 'asc' }]) };
        set('ckNoPivot', refused(r.a, 'There is no pivot on screen.') && ok(r.b) && r.b.steps[0].action === 'pivot' && r.b.steps[1].does === 'Leave the pivot for the table'
            && refused(r.c, 'Leave the pivot first: sorting by a column is for the table.', 2), r);
        r = { a: await ck([{ action: 'view', value: 'cards' }, { action: 'freeze', column: 'V_NAME' }]) };
        set('ckFreezeCards', refused(r.a, 'Freezing columns is for the flat table, not the cards.', 2), r);
        r = { a: await ck([{ action: 'sort', column: 'V_AMOUNT', direction: 'desc' }, { action: 'hide', column: 'V_LINK' }, { action: 'density', value: 'compact' }]) };
        set('ckSummary', ok(r.a) && r.a.summary === 'Sort by V_AMOUNT, descending. Hide V_LINK. Density: Compact.'
            && same(r.a.steps, [{ action: 'sort', does: 'Sort by V_AMOUNT, descending' }, { action: 'hide', does: 'Hide V_LINK' }, { action: 'density', does: 'Density: Compact' }]), r);
        r = { a: await ck({ action: 'showOnly', columns: ['v_status', 'V_ID', 'V_ID'] }), b: await ck({ action: 'showOnly', columns: [] }), c: await ck({ action: 'showOnly', columns: 'V_ID' }),
              d: await ck({ action: 'showOnly', columns: ['V_ID', 'NOPE'] }), e: await ck({ action: 'showOnly', columns: ['V_ID', 'V_NAME', 'V_AMOUNT', 'V_DATE', 'V_LINK', 'V_STATUS'] }) };
        set('ckShowOnly', ok(r.a) && r.a.steps[0].does === 'Show only V_ID, V_STATUS' && refused(r.b, 'columns is a list of one or more column names.')
            && refused(r.c, 'columns is a list of one or more column names.') && refused(r.d, 'There is no column called NOPE.') && refused(r.e, 'Those are the columns shown already.'), r);
        r = { a: await ck([{ action: 'showOnly', columns: ['V_ID'] }, { action: 'hide', column: 'V_ID' }]) };
        set('ckNothing', refused(r.a, 'The last column shown cannot be hidden.', 2), r);
    };

    SC.xapply = async function () {
        var x = X(), r, r2, u, start = pageSig(), L0 = lay(), ids0 = cells('V_ID'), chip0 = chip();
        // a sort, then a further level; undo takes the level back, then (a sort from none) the sort
        r = await go(x.apply({ action: 'sort', column: 'V_AMOUNT', direction: 'desc' }));
        var v = cells('V_AMOUNT'), k1 = HM().sortKeys();
        r2 = await go(x.apply({ action: 'sort', column: 'V_STATUS', direction: 'asc', then: true }));
        var k2 = HM().sortKeys(), d2 = [HM().sortDir('V_AMOUNT'), HM().sortDir('V_STATUS')];
        set('apSort', ok(r) && same(r.steps, [{ action: 'sort', does: 'Sort by V_AMOUNT, descending' }]) && r.summary === 'Sort by V_AMOUNT, descending.'
            && same(k1, ['V_AMOUNT']) && desc(v.slice(0, 40)) && ok(r2) && r2.summary === 'Sort by V_STATUS, ascending, as a further level.'
            && same(k2, ['V_AMOUNT', 'V_STATUS']) && same(d2, ['desc', 'asc']), { r: r, r2: r2, k1: k1, k2: k2, d2: d2, v: v.slice(0, 5) });
        u = await go(x.undo());
        var k3 = HM().sortKeys(), d3 = HM().sortDir('V_AMOUNT');
        HM().sort(th('V_AMOUNT'), null); await calm();
        var mid = HM().sortKeys();
        r = await go(x.apply({ action: 'sort', column: 'V_AMOUNT', direction: 'desc' }));
        var u2 = await go(x.undo());
        await sleep(250);
        set('apUndo', ok(u) && u.summary === 'Taken back: Sort by V_STATUS, ascending, as a further level.' && same(k3, ['V_AMOUNT']) && d3 === 'desc' && same(mid, [])
            && ok(r) && ok(u2) && same(HM().sortKeys(), []) && same(cells('V_ID'), ids0) && pageSig() === start && chip() === chip0, { u: u, k3: k3, d3: d3, mid: mid, u2: u2, keys: HM().sortKeys(), ids: cells('V_ID').slice(0, 5) });
        u = await go(x.undo());
        set('apUndoOnce', refused(u, 'There is nothing to undo.'), u);
        // columns: hidden (the column menu's own Hide), shown, frozen; undone together
        var fpos = shownPos('V_NAME');
        r = await go(x.apply([{ action: 'hide', column: 'V_LINK' }, { action: 'show', column: 'H_GROUP' }, { action: 'freeze', column: 'V_NAME' }]));
        await sleep(250);
        var chipC = chip();
        set('apCols', ok(r) && !vis('V_LINK') && vis('H_GROUP') && fz() === fpos && fpos > 1 && r.summary === 'Hide V_LINK. Show H_GROUP. Freeze the columns up to V_NAME.'
            && chipC === true && chip0 === false, { r: r, fz: fz(), fpos: fpos, shown: shownNames(), chip: chipC, chip0: chip0 });
        u = await go(x.undo());
        await sleep(250);
        set('apColsUndo', ok(u) && vis('V_LINK') && !vis('H_GROUP') && fz() === 0 && lay() === L0 && chip() === chip0, { u: u, fz: fz(), shown: shownNames(), same: lay() === L0, chip: chip() });
        // only some columns, then every column: each undone to the layout before
        r = await go(x.apply({ action: 'showOnly', columns: ['V_STATUS', 'V_ID'] }));
        var only = shownNames();
        u = await go(x.undo());
        var back1 = lay() === L0;
        r2 = await go(x.apply({ action: 'showAll' }));
        var all = ths().every(function (t) { return t.style.display !== 'none'; }) && shownNames().length >= 19;
        u2 = await go(x.undo());
        await sleep(250);
        set('apShowUndo', ok(r) && same(only, ['V_ID', 'V_STATUS']) && ok(u) && back1 && ok(r2) && all && ok(u2) && lay() === L0 && chip() === chip0,
            { r: r, only: only, u: u, back1: back1, r2: r2, all: all, n: shownNames().length, u2: u2, shown: shownNames(), chip: chip() });
        // density and rows per page, undone: the lists and the kept picks as they were
        var lk0 = look();
        r = await go(x.apply([{ action: 'density', value: 'compact' }, { action: 'rowsPerPage', value: '25' }]));
        var lk1 = look(), n1 = rowsShown().length;
        set('apLook', ok(r) && lk1.d === 'compact' && lk1.r === '25' && n1 === 25 && r.summary === 'Density: Compact. Rows per page: 25.' && lk1.dk !== lk0.dk && lk1.rk !== lk0.rk,
            { r: r, lk0: lk0, lk1: lk1, n: n1 });
        u = await go(x.undo());
        await sleep(250);
        set('apLookUndo', ok(u) && same(look(), lk0) && rowsShown().length === ids0.length && chip() === chip0, { u: u, look: look(), lk0: lk0, n: rowsShown().length, chip: chip() });
        // a filter (Quick actions' own), undone; Quick actions' recent list untouched
        var rec0 = lsv('penumbra_palette_recent');
        r = await go(x.apply({ action: 'filter', condition: 'V_STATUS = Closed' }));
        var st = cells('V_STATUS'), f1 = flt();
        set('apFilter', ok(r) && st.length > 0 && st.length < 300 && st.every(function (s) { return s === 'Closed'; }) && /V_STATUS/.test(f1.applied) && f1.box === f1.applied
            && r.summary === 'Filter: V_STATUS = Closed.' && lsv('penumbra_palette_recent') === rec0, { r: r, f: f1, n: st.length, some: st.slice(0, 4), rec: lsv('penumbra_palette_recent') });
        u = await go(x.undo());
        set('apFilterUndo', ok(u) && same(flt(), { box: '', applied: '' }) && same(cells('V_ID'), ids0), { u: u, f: flt(), n: cells('V_ID').length });
        // a filter cleared through the list, undone: the filter back
        r = await go(x.apply({ action: 'filter', condition: 'V_STATUS = Open' }));
        var fo = flt(), no = cells('V_STATUS').length;
        r2 = await go(x.apply({ action: 'clearFilter' }));
        var fc = flt(), nc = cells('V_ID').length;
        set('apClear', ok(r) && ok(r2) && r2.summary === 'Clear the filter.' && same(fc, { box: '', applied: '' }) && nc === ids0.length && no > 0 && no < 300, { r: r, r2: r2, fo: fo, fc: fc, nc: nc, no: no });
        u = await go(x.undo());
        var stO = cells('V_STATUS');
        set('apClearUndo', ok(u) && same(flt(), fo) && stO.length === no && stO.every(function (s) { return s === 'Open'; }), { u: u, f: flt(), fo: fo, n: stO.length });
        $('#clearTableSearch').trigger('click'); await calm();
        // (2026-12-20, raifix) a query written again condition by condition: a value of several words quoted (the box reads
        // a bare one as one word and stray terms), a value set and what the box cannot read as written, the joins and
        // parentheses kept; joined to the filter there (an or query in parentheses), the strip's join or its own
        var AM = window.PenumbraActions, ftBad = [], FT = [
            ['V_NAME = A & B & C and V_STATUS = Open', '', "V_NAME = 'A & B & C' and V_STATUS = Open"],
            ['(V_STATUS = Open OR V_STATUS = Pending) and V_NAME contains zz top', '', "(V_STATUS = Open OR V_STATUS = Pending) and V_NAME 'zz top'"],
            ['V_STATUS = /^(?:Open|Pending)$/', 'V_AMOUNT > 5', 'V_AMOUNT > 5 and V_STATUS = /^(?:Open|Pending)$/'],
            ['plain words here', '', "'plain words here'"],
            ['V_STATUS = Open or V_STATUS = Closed', 'V_AMOUNT > 5', 'V_AMOUNT > 5 and (V_STATUS = Open or V_STATUS = Closed)'],
            ["V_NAME = 'Smith or Jones' and V_STATUS != Open", '', "V_NAME = 'Smith or Jones' and V_STATUS != Open"],
            ['= Withdrawn', '', '= Withdrawn'],
            ['(V_NAME = A & B & C or V_STATUS = Pending) and V_AMOUNT > 0', '', "(V_NAME = 'A & B & C' or V_STATUS = Pending) and V_AMOUNT > 0"]
        ];
        if (AM && typeof AM.filterText === 'function' && typeof AM.filterLeaves === 'function') {
            FT.forEach(function (c) { var got = AM.filterText(c[0], c[1]); if (got !== c[2]) ftBad.push({ cond: c[0], box: c[1], got: got, want: c[2] }); });
            var TS = window.PenumbraTiles ? window.PenumbraTiles.strip : null, g2 = null;
            if (TS) window.PenumbraTiles.strip = null;
            try { g2 = AM.filterText('V_STATUS = Open or V_STATUS = Closed', 'V_AMOUNT > 5'); } catch (eS) { g2 = String(eS); } finally { if (TS) window.PenumbraTiles.strip = TS; }
            if (!TS || g2 !== 'V_AMOUNT > 5 and (V_STATUS = Open or V_STATUS = Closed)') ftBad.push({ nostrip: true, strip: !!TS, got: g2 });
            var lv = AM.filterLeaves("V_NAME = 'Smith and Jones' and V_STATUS = Open"), L = (lv && lv.leaves) || [];
            if (!(L.length === 2 && L[0].column === 'V_NAME' && L[0].operator === 'equals' && L[0].value === 'Smith and Jones' && L[1].column === 'V_STATUS' && L[1].value === 'Open')) ftBad.push({ leaves: lv });
        } else ftBad.push('no PenumbraActions.filterText');
        set('apFilterText', ftBad.length === 0, ftBad);
        // a query of its own, run on the real filter box: what it keeps, undone
        r = await go(x.apply({ action: 'filter', condition: '(V_STATUS = Open or V_STATUS = Pending) and V_AMOUNT > 0' }));
        var sq = cells('V_STATUS'), fq = flt();
        set('apFilterQuery', ok(r) && sq.length > 0 && sq.every(function (s) { return s === 'Open' || s === 'Pending'; }) && sq.indexOf('Open') >= 0 && sq.indexOf('Pending') >= 0
            && fq.applied === '(V_STATUS = Open or V_STATUS = Pending) and V_AMOUNT > 0' && fq.box === fq.applied, { r: r, f: fq, n: sq.length, some: sq.slice(0, 6) });
        u = await go(x.undo());
        await calm();
        if (flt().box) { $('#clearTableSearch').trigger('click'); await calm(); }
        // a stale undo: the reader sorted by hand since
        r = await go(x.apply({ action: 'sort', column: 'V_ID', direction: 'desc' }));
        HM().sort(th('V_NAME'), 'asc'); await calm();
        u = await go(x.undo());
        set('apStale', ok(r) && refused(u, 'The view has changed since, so the last change cannot be taken back from here.') && same(HM().sortKeys(), ['V_NAME']), { r: r, u: u, keys: HM().sortKeys() });
        if (HM().sortKeys().length) { HM().sort(th(HM().sortKeys()[0]), null); await calm(); }
        // busy: the page's loading veil up
        $('#loadingOverlay').show();
        var pb = x.apply({ action: 'sort', column: 'V_ID', direction: 'asc' });
        setTimeout(function () { $('#loadingOverlay').hide(); }, 400);
        r = await go(pb);
        await sleep(600);
        set('apBusy', refused(r, 'Penumbra is busy: try again when it is done.', 0) && same(HM().sortKeys(), []), { r: r, keys: HM().sortKeys() });
        if (HM().sortKeys().length) { HM().sort(th('V_ID'), null); await calm(); }
        // one apply at a time
        var p1 = x.apply({ action: 'sort', column: 'V_ID', direction: 'desc' }), p2 = x.apply({ action: 'density', value: 'compact' });
        var a1 = await go(p1), a2 = await go(p2);
        set('apTwice', ok(a1) && refused(a2, 'Another change is still being applied.', 0) && density() === 'standard', { a1: a1, a2: a2, d: density() });
    };

    SC.xfail = async function () {
        var x = X(), max = HM().frozenMax, L0 = lay(), lk0 = look(), s0 = pageSig();
        var r = await go(x.apply([{ action: 'sort', column: 'V_AMOUNT', direction: 'desc' }, { action: 'density', value: 'compact' }, { action: 'hide', column: 'V_LINK' }, { action: 'freeze', column: 'V_STATUS' }]));
        set('fRun', !!r && r.ok === false && r.error === 'Only the first ' + max + ' columns shown can be frozen (the row numbers count).' && r.step === 4 && r.undone === true && !('left' in r), { r: r, max: max });
        set('fBack', same(HM().sortKeys(), []) && density() === 'standard' && vis('V_LINK') && lay() === L0 && same(look(), lk0) && pageSig() === s0,
            { keys: HM().sortKeys(), d: density(), link: vis('V_LINK'), look: look(), lk0: lk0 });
        var u = await go(x.undo());
        set('fNoUndo', refused(u, 'There is nothing to undo.'), u);
        var c = await go(x.apply([{ action: 'sort', column: 'V_AMOUNT', direction: 'desc' }, { action: 'sort', column: 'NOPE', direction: 'asc' }]));
        set('fCheckFirst', refused(c, 'There is no column called NOPE.', 2) && !('undone' in c) && same(HM().sortKeys(), []), c);
    };

    // xdens (12-18, from the live check on awdspon): the report's default density is Compact and the viewer's own
    // Standard is stored for it, so Standard shows while the Settings panel's list still holds its report-default row
    // (it catches up only when the panel opens). Undo must bring back the density that SHOWED, the stored choice and
    // the list as they were.
    SC.xdens = async function () {
        var x = X(), s0 = String($('#spDensitySelector').val()), d0 = density(), dk0 = lsv('penumbra_pref_density'), r, u;
        set('dnSetup', s0 === 'report-default' && d0 === 'standard' && dk0 === '{"lrfix":"standard"}', { s0: s0, d0: d0, dk0: dk0 });
        r = await go(x.apply({ action: 'density', value: 'compact' }));
        set('dnApply', ok(r) && r.summary === 'Density: Compact.' && density() === 'compact' && lsv('penumbra_pref_density') === '{"lrfix":"compact"}',
            { r: r, d: density(), dk: lsv('penumbra_pref_density') });
        u = await go(x.undo());
        await sleep(250);
        set('dnUndo', ok(u) && density() === 'standard' && lsv('penumbra_pref_density') === dk0 && String($('#spDensitySelector').val()) === s0,
            { u: u, d: density(), dk: lsv('penumbra_pref_density'), list: $('#spDensitySelector').val(), s0: s0 });
    };
    SC.xcards = async function () {
        var x = X(), c = C(), pref0 = CH().prefGet(), size0 = c.size(), sz0 = CH().sizeGet(), chip0 = chip();
        var r = await go(x.apply([{ action: 'view', value: 'cards' }, { action: 'cardSize', value: 'large' }]));
        await sleep(300);
        var nCards = document.querySelectorAll('#pnbCardsHost .pnb-card').length;
        set('cdOn', ok(r) && c.on() === true && c.size() === 'large' && $('#pnbCardsHost').is(':visible') && nCards > 0 && r.summary === 'Show the rows as cards. Card size: Large.',
            { r: r, on: c.on(), size: c.size(), n: nCards });
        var u = await go(x.undo());
        await sleep(300);
        set('cdUndoView', ok(u) && c.on() === false && c.size() === size0 && !$('#pnbCardsHost').is(':visible') && $('#resultsTable').is(':visible')
            && same(CH().prefGet(), pref0) && same(CH().sizeGet(), sz0) && chip() === chip0,
            { u: u, on: c.on(), size: c.size(), size0: size0, pref: CH().prefGet(), pref0: pref0, sz: CH().sizeGet(), sz0: sz0, chip: chip(), chip0: chip0 });
        var r1 = await go(x.apply({ action: 'view', value: 'cards' }));
        var szA = c.size(), skA = CH().sizeGet();
        var r2 = await go(x.apply({ action: 'cardSize', value: 'Extra large' }));
        var big = c.size();
        var u2 = await go(x.undo());
        set('cdUndoSize', ok(r1) && ok(r2) && big === 'xl' && ok(u2) && c.size() === szA && same(CH().sizeGet(), skA) && c.on() === true,
            { r1: r1, r2: r2, big: big, u2: u2, size: c.size(), szA: szA, sk: CH().sizeGet(), skA: skA });
        var d = await go(x.describe()), av = avOf(d);
        var k = await go(x.check({ action: 'freeze', column: 'V_NAME' }));
        set('cdFreeze', av.freeze === 'Freezing columns is for the flat table, not the cards.' && refused(k, 'Freezing columns is for the flat table, not the cards.')
            && av.cardSize === true && !!d && d.now.view === 'cards', { av: av, k: k, now: d && d.now });
        c.set('table');
    };

    SC.xchart = async function () {
        var x = X(), $lb = $('#visualizationLightbox');
        var r = await go(x.apply({ action: 'chart', column: 'V_STATUS' }), 45000);
        var dl = document.getElementById('downloadChart');
        set('chApply', ok(r) && r.summary === 'Chart V_STATUS in the chart builder.' && $lb.is(':visible') && $('#vizXAxis').val() === 'V_STATUS' && !!dl && !dl.disabled,
            { r: r, open: $lb.is(':visible'), x: $('#vizXAxis').val(), dl: !!dl && !dl.disabled, type: $('#vizChartType').val() });
        var k = await go(x.check({ action: 'chart', column: 'V_AMOUNT' })), d = await go(x.describe()), av = avOf(d);
        var OPEN = 'The chart builder is open: close it first, so the chart in it is not replaced.';
        set('chOpenRefused', refused(k, OPEN) && av.chart === OPEN, { k: k, av: av.chart });
        var u = await go(x.undo(), 15000);
        await sleep(300);
        set('chUndo', ok(u) && u.summary === 'Taken back: Chart V_STATUS in the chart builder.' && !$lb.is(':visible'), { u: u, open: $lb.is(':visible') });
    };

    SC.xrestrict = async function () {
        window.penumbra_vars.isAdmin = false; window._penumbraHideColumns = true;
        var x = X(), CL = 'This report keeps its columns as they are for its readers.';
        var d = await go(x.describe()), av = avOf(d);
        set('rsDesc', HM().restricted() === true && av.hide === CL && av.show === CL && av.showOnly === CL && av.showAll === CL && av.sort === true && av.freeze === true, av);
        var k1 = await go(x.check({ action: 'hide', column: 'V_LINK' })), k2 = await go(x.check({ action: 'showAll' }));
        var k3 = await go(x.check([{ action: 'sort', column: 'V_ID', direction: 'asc' }, { action: 'show', column: 'H_GROUP' }]));
        set('rsHide', refused(k1, CL) && refused(k2, CL) && refused(k3, CL, 2), { k1: k1, k2: k2, k3: k3 });
        var r = await go(x.apply({ action: 'sort', column: 'V_NAME', direction: 'asc' }));
        var ks = HM().sortKeys();
        var u = await go(x.undo());
        set('rsSort', ok(r) && same(ks, ['V_NAME']) && ok(u) && same(HM().sortKeys(), []), { r: r, ks: ks, u: u, keys: HM().sortKeys() });
        // (2026-12-22, viewfix) View Options' Grouping and Pivot / Crosstab turned off for viewers: said before a step is made,
        // in the grouping and pivot modules' own words, and nothing changes
        var GO = 'Grouping is turned off for this report.', PO = 'Pivots are turned off for this report.', PA = window.Penumbra.pivotApi, GA = window.Penumbra.groupApi;
        document.body.classList.add('restrict-grouping', 'restrict-pivot');
        var a2 = avOf(await go(x.describe()));
        var g1 = await go(x.apply({ action: 'group', levels: ['H_GROUP'] })), p1 = await go(x.apply({ action: 'pivot', rows: ['H_GROUP'], values: 'count' }));
        var own1 = await go(window.Penumbra.groupings.check({ levels: ['H_GROUP'] })), own2 = await go(window.Penumbra.pivots.check({ rows: ['H_GROUP'], values: 'count' }));
        set('rsClosed', a2.group === GO && a2.pivot === PO && a2.leavePivot === 'There is no pivot on screen.' && a2.sort === true && a2.filter === true && refused(g1, GO) && refused(p1, PO)
            && !!own1 && own1.error === GO && !!own2 && own2.error === PO && !GA.state().grouped && !PA.state().pivot, { av: a2, g1: g1, p1: p1, own1: own1, own2: own2 });
        document.body.classList.remove('restrict-grouping', 'restrict-pivot');
        var a3 = avOf(await go(x.describe()));
        set('rsOpen', a3.group === true && a3.pivot === true, { group: a3.group, pivot: a3.pivot });
    };

    SC.gstep = async function () {
        var x = X(), G = window.Penumbra.groupApi, r, u;
        var keys0 = keys(), open0 = openPaths();
        var d = await go(x.describe()), av = avOf(d);
        set('gDesc', ok(d) && !!d.now && d.now.grouped === true && d.now.groupLayout === 'stacked' && av.groupLayout === true && av.expandGroups === true && av.collapseGroups === true
            && av.ungroup === true && av.sort === true && av.freeze === 'Freezing columns is for the flat table, not the grouped view.' && av.unfreeze === 'Frozen columns are for the flat table.'
            && av.leavePivot === 'There is no pivot on screen.' && open0.length === keys0.length && keys0.length >= 5, { now: d && d.now, av: av, keys0: keys0, open0: open0 });
        // two groups closed by hand; the List layout and back: those two still closed
        var hd = bands().map(function () { return $(this).children('.group-header')[0]; }).get();
        $(hd[1]).trigger('click'); $(hd[3]).trigger('click');
        await sleep(600);
        var openA = openPaths(), chosen0 = G.state().chosen;
        r = await go(x.apply({ action: 'groupLayout', value: 'list' }));
        var GL = window.Penumbra.groupList, lst = glay(), lon = !!(GL && GL.state().on);
        set('gLayout', ok(r) && lst === 'list' && lon && r.summary === 'Group layout: List.' && openA.length === keys0.length - 2, { r: r, lay: lst, on: lon, openA: openA });
        u = await go(x.undo());
        await sleep(300);
        set('gLayoutUndo', ok(u) && glay() === 'stacked' && !(GL && GL.state().on) && G.state().chosen === chosen0 && same(keys(), keys0) && same(openPaths(), openA),
            { u: u, lay: glay(), chosen: G.state().chosen, chosen0: chosen0, keys: keys(), open: openPaths(), openA: openA });
        // every group closed, undone; every group opened, undone: the groups open before
        r = await go(x.apply({ action: 'collapseGroups' }));
        var shut = openPaths().length;
        set('gCollapse', ok(r) && shut === 0 && r.summary === 'Close every group.', { r: r, open: openPaths() });
        u = await go(x.undo());
        set('gCollapseUndo', ok(u) && same(openPaths(), openA), { u: u, open: openPaths(), openA: openA });
        r = await go(x.apply({ action: 'expandGroups' }));
        var allOpen = openPaths().length === keys0.length;
        u = await go(x.undo());
        set('gExpandUndo', ok(r) && allOpen && ok(u) && same(openPaths(), openA), { r: r, allOpen: allOpen, u: u, open: openPaths(), openA: openA });
        // a sort in every group, undone
        var ids0 = bandCells(0, 'V_ID');
        r = await go(x.apply({ action: 'sort', column: 'V_AMOUNT', direction: 'desc' }));
        var am = bandCells(0, 'V_AMOUNT'), am2 = bandCells(2, 'V_AMOUNT');
        set('gSort', ok(r) && same(HM().sortKeys(), ['V_AMOUNT']) && desc(am) && desc(am2), { r: r, keys: HM().sortKeys(), am: am.slice(0, 5), n: am.length });
        u = await go(x.undo());
        set('gSortUndo', ok(u) && same(HM().sortKeys(), []) && same(bandCells(0, 'V_ID'), ids0) && ids0.length > 5, { u: u, keys: HM().sortKeys(), ids: bandCells(0, 'V_ID').slice(0, 5), ids0: ids0.slice(0, 5) });
        // the grouping removed and put back: its groups, the ones open, its settings
        var gs0 = JSON.stringify(G.snapshot()), keys1 = keys(), open1 = openPaths();
        r = await go(x.apply({ action: 'ungroup' }));
        set('gUngroup', ok(r) && !grouped() && rowsShown().length > 0 && r.summary === 'Remove the grouping.', { r: r, grouped: grouped(), n: rowsShown().length });
        u = await go(x.undo());
        await sleep(300);
        set('gUngroupUndo', ok(u) && grouped() && same(keys(), keys1) && same(openPaths(), open1) && JSON.stringify(G.snapshot()) === gs0,
            { u: u, grouped: grouped(), keys: keys(), keys1: keys1, open: openPaths(), open1: open1, snap: G.snapshot(), gs0: gs0 });
        // a grouping of its own (the grouping module), undone
        r = await go(x.apply({ action: 'group', levels: ['V_STATUS'] }), 40000);
        var k2 = keys();
        set('gGroup', ok(r) && grouped() && k2.length === 3 && ['Open', 'Closed', 'Pending'].every(function (s) { return k2.indexOf(s) >= 0; }) && r.steps[0].action === 'group' && typeof r.summary === 'string',
            { r: r, keys: k2 });
        u = await go(x.undo(), 40000);
        await sleep(300);
        set('gGroupUndo', ok(u) && grouped() && same(keys(), keys1) && JSON.stringify(G.snapshot()) === gs0, { u: u, keys: keys(), snap: G.snapshot() });
        // freezing is for the flat table: refused here, fine once the list ungroups first
        var f1 = await go(x.check({ action: 'freeze', column: 'V_NAME' })), f2 = await go(x.check([{ action: 'ungroup' }, { action: 'freeze', column: 'V_NAME' }]));
        set('gFreeze', refused(f1, 'Freezing columns is for the flat table, not the grouped view.') && ok(f2) && f2.summary === 'Remove the grouping. Freeze the columns up to V_NAME.', { f1: f1, f2: f2 });
    };

    SC.pstep = async function () {
        var x = X(), PA = window.Penumbra.pivotApi;
        var d = await go(x.describe()), av = avOf(d);
        var k1 = await go(x.check({ action: 'sort', column: 'V_ID', direction: 'asc' })), k2 = await go(x.check({ action: 'filter', condition: 'V_STATUS = Open' }));
        var k3 = await go(x.check({ action: 'hide', column: 'V_LINK' })), k4 = await go(x.check({ action: 'chart', column: 'V_STATUS' })), k5 = await go(x.check({ action: 'freeze', column: 'V_NAME' }));
        set('pRefuse', ok(d) && d.now.pivot === true && av.leavePivot === true && refused(k1, 'Leave the pivot first: sorting by a column is for the table.')
            && refused(k3, 'Leave the pivot first: hiding a column is for the table.')
            && refused(k4, 'Leave the pivot first: a chart of a column is for the table.') && refused(k5, 'Freezing columns is for the flat table, not the pivot.'),
            { now: d && d.now, av: av, k1: k1, k2: k2, k3: k3, k4: k4, k5: k5 });
        var c = await go(x.check([{ action: 'leavePivot' }, { action: 'sort', column: 'V_ID', direction: 'asc' }]));
        set('pChain', ok(c) && c.summary === 'Leave the pivot for the table. Sort by V_ID, ascending.', c);
        // (2026-12-20, raifix) a filter over the pivot narrows the rows it counts (V_STATUS across: its other columns go),
        // the pivot kept; undone; cleared through the list and undone (the filter back)
        function pvOn() { return !!PA.state().pivot && $('#pivot-output-container').is(':visible') && document.querySelectorAll('#pivotResultTable tbody td[data-agg-idx]').length > 0; }
        function pvHeads() { return Array.prototype.map.call(document.querySelectorAll('#pivotResultTable thead th'), function (h) { return h.textContent.replace(/\s+/g, ' ').trim(); }); }
        function has(hs, w) { return hs.some(function (h) { return new RegExp('\\b' + w + '\\b').test(h); }); }
        var h0 = pvHeads(), rf = await go(x.apply({ action: 'filter', condition: 'V_STATUS = Open' }), 40000);
        await calm();
        var h1 = pvHeads(), f1 = flt();
        set('pFilter', ok(k2) && k2.summary === 'Filter: V_STATUS = Open.' && ok(rf) && pvOn() && f1.applied === 'V_STATUS = Open' && has(h0, 'Closed') && has(h1, 'Open') && !has(h1, 'Closed') && !has(h1, 'Pending'),
            { k2: k2, r: rf, f: f1, pivot: pvOn(), h0: h0, h1: h1 });
        var uf = await go(x.undo(), 40000);
        await calm();
        set('pFilterUndo', ok(rf) && ok(uf) && pvOn() && same(flt(), { box: '', applied: '' }) && has(pvHeads(), 'Closed'), { u: uf, f: flt(), pivot: pvOn(), h: pvHeads() });
        var rp = await go(x.apply({ action: 'filter', condition: 'V_STATUS = Pending' }), 40000);
        await calm();
        var fp = flt(), rc = await go(x.apply({ action: 'clearFilter' }), 40000);
        await calm();
        var fc = flt(), on1 = pvOn(), hc = pvHeads(), uc = await go(x.undo(), 40000);
        await calm();
        set('pClear', ok(rp) && ok(rc) && rc.summary === 'Clear the filter.' && same(fc, { box: '', applied: '' }) && on1 && has(hc, 'Closed') && ok(uc) && same(flt(), fp)
            && fp.applied === 'V_STATUS = Pending' && pvOn() && has(pvHeads(), 'Pending') && !has(pvHeads(), 'Open'), { rp: rp, rc: rc, fc: fc, on1: on1, uc: uc, f: flt(), fp: fp, h: pvHeads() });
        if (flt().box || flt().applied) { $('#clearTableSearch').trigger('click'); await calm(); }
        var s0 = PA.settings(), w0 = JSON.stringify([s0.rows, s0.cols, s0.agg]);
        var r = await go(x.apply({ action: 'leavePivot' }), 40000);
        set('pLeave', ok(r) && !PA.state().pivot && !$('#pivot-output-container').is(':visible') && rowsShown().length > 0, { r: r, pivot: PA.state().pivot, n: rowsShown().length });
        var u = await go(x.undo(), 40000);
        await sleep(300);
        var s1 = PA.state().pivot ? PA.settings() : null;
        set('pLeaveUndo', ok(u) && !!s1 && JSON.stringify([s1.rows, s1.cols, s1.agg]) === w0 && document.querySelectorAll('#pivotResultTable tbody td[data-agg-idx]').length > 0,
            { u: u, s1: s1 && [s1.rows, s1.cols, s1.agg], w0: w0 });
        // (2026-12-22, viewfix) a report that keeps its pivot for its viewers: no way out of it, a filter still on offer
        document.body.classList.add('restrict-pivot');
        var KP = 'This report keeps its pivot for its readers', ak = avOf(await go(x.describe()));
        var q1 = await go(x.apply([{ action: 'leavePivot' }, { action: 'sort', column: 'V_ID', direction: 'asc' }]), 20000), q2 = await go(x.check({ action: 'sort', column: 'V_ID', direction: 'asc' }));
        var q3 = await go(x.check({ action: 'chart', column: 'V_STATUS' })), q4 = await go(x.check({ action: 'pivot', rows: ['H_GROUP'], values: 'count' })), q5 = await go(x.check({ action: 'filter', condition: 'V_STATUS = Open' }));
        set('pKept', ak.leavePivot === KP + '.' && ak.pivot === 'Pivots are turned off for this report.' && ak.hide === KP + ': hiding a column is for the table.' && ak.filter === true && ak.density === true
            && refused(q1, KP + '.', 1) && refused(q2, KP + ': sorting by a column is for the table.') && refused(q3, KP + ': a chart of a column is for the table.')
            && refused(q4, 'Pivots are turned off for this report.') && ok(q5) && pvOn(), { av: ak, q1: q1, q2: q2, q3: q3, q4: q4, q5: q5, on: pvOn() });
        document.body.classList.remove('restrict-pivot');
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
