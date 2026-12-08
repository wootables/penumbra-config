// wsmenu rmark (2026-12-06, menumark; the user: "ok, now mark the right-click menus too"): the page's own menu draws the grouped
// view's items (penumbra_colmenu.js colMenu.groupViewItems) with a renderer of its own, so an editor's "hidden from viewers" marks
// are held to what a viewer is left with here too. uhKit is the colmenu suite's (its driver.js has the same text). run.py puts
// this file in the page and calls window.__uhMarks().
(function () {
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(f, ms) { var t0 = performance.now(), v; while (performance.now() - t0 < ms) { v = f(); if (v) { return v; } await sleep(50); } return f(); }
  function panelsAll() { return Array.prototype.slice.call(document.querySelectorAll('#pnbPageMenu, .pnb-pm.pnb-hm-sub')); }
  function closeMenu() {
    var m = document.getElementById('pnbPageMenu'), a = document.activeElement;
    if (m) { ((a && a.closest && a.closest('.pnb-pm')) ? a : m).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); }
    if (document.getElementById('pnbPageMenu')) { window.dispatchEvent(new Event('blur')); }
  }
  // a right-click on the control bar's white space
  function open() {
    var g = window.__ws.gap('#resultsHeader', 'right'), t = g ? document.elementFromPoint(g.x, g.y) : null;
    if (t) { t.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2, buttons: 2, clientX: g.x, clientY: g.y })); }
  }
  // (2026-12-06, menumark) The editor's markers against what a viewer is left with, menu by menu. walk(open): every item of
  // the menu open() draws and of every list it opens (Column stats aside), by its path. place(name, open, o): the same menu
  // as a viewer with every option on, as a viewer with one off (the page's own switches: main.js applyUserViewRestrictions)
  // and as an editor with that option's box unticked. What the option takes from the viewer must be exactly what the editor
  // sees marked, with nothing else about the menu changed. tally(): a check per option over every place (uhGrouping...).
  // R: where the checks (R.chk) and what was seen (R.info) go.
  function uhKit(R) {
    // option: its View Options box, the class a viewer's page wears, the toolbar button it hides, the viewer's flag
    var OPT = {
      columns: ['viewOptionColumns', null, null, '_penumbraHideColumns'], calc: ['viewOptionCalcColumns', null, null, '_penumbraHideCalcColumns'],
      opts: ['viewOptionColOptions', null, null, '_penumbraHideColOptions'], grouping: ['viewOptionGrouping', 'restrict-grouping', 'groupTableBtn'],
      clipboard: ['viewOptionClipboard', 'restrict-clipboard', 'copyActionsBtn'], viz: ['viewOptionViz', 'restrict-viz', 'visualizeBtn'],
      pivot: ['viewOptionPivot', 'restrict-pivot', 'pivotBtn'], snapshots: ['viewOptionSnapshots', 'restrict-snapshots', 'snapshotBtn'],
      'export': ['viewOptionExport', 'restrict-export', 'downloadBtn'], search: ['viewOptionSearch', 'restrict-search', null], email: ['viewOptionEmail', null, 'emailTableBtn']
    };
    var NOTE = 'EDITORS ONLY', SUF = ' (hidden from viewers)', K = { OPT: OPT, bad: {}, marks: {}, places: 0, walks: 0, ms: 0, made: [] };
    var admin0 = window.penumbra_vars.isAdmin, flags0 = {}, boxes0 = {};
    function el(id) { return document.getElementById(id); }
    // the page this suite draws has no toolbar and no View Options: a button and a box for each option, as a report has them
    Object.keys(OPT).forEach(function (w) {
      var o = OPT[w], b, c = el(o[0]);
      if (!c) { c = document.createElement('input'); c.type = 'checkbox'; c.id = o[0]; c.style.display = 'none'; document.body.appendChild(c); K.made.push(c); }
      boxes0[o[0]] = c.checked; c.checked = true;
      if (o[2]) {
        b = el(o[2]);
        if (!b) { b = document.createElement('span'); b.id = o[2]; document.body.appendChild(b); K.made.push(b); }
        if (!jQuery(b).is(':visible')) { document.body.appendChild(b); b.style.cssText = 'display:inline-block;width:20px;height:20px;'; }
      }
      if (o[3]) { flags0[o[3]] = window[o[3]]; window[o[3]] = false; }
    });
    K.REST = ['snapshots', 'export', 'search', 'email'];   // no menu in this suite asks about these: off together
    K.as = function (who, w) {
      window.penumbra_vars.isAdmin = who === 'editor';
      Object.keys(OPT).forEach(function (k) {
        var o = OPT[k], off = w === 'boxes' || k === w || (w === 'rest' && K.REST.indexOf(k) >= 0), view = off && who !== 'editor' && w !== 'boxes';
        el(o[0]).checked = !off;
        if (o[1]) { document.body.classList.toggle(o[1], view); }
        if (o[2]) { el(o[2]).style.display = view ? 'none' : 'inline-block'; }
        if (o[3]) { window[o[3]] = view; }
      });
    };
    K.options = function () { return Object.keys(OPT).filter(function (k) { return K.REST.indexOf(k) < 0; }).concat(K.REST.length ? ['rest'] : []); };
    K.restore = function () {
      K.as('editor', null);
      window.penumbra_vars.isAdmin = admin0;
      Object.keys(flags0).forEach(function (f) { window[f] = flags0[f]; });
      Object.keys(boxes0).forEach(function (b) { if (el(b)) { el(b).checked = boxes0[b]; } });
      K.made.forEach(function (n) { if (n.parentNode) { n.parentNode.removeChild(n); } });
    };
    K.read = function (e, path) {
      var l = e.querySelector('.pnb-hm-label'), cs = l ? getComputedStyle(l) : null;
      // (the item a list opens on has the focus: jQuery UI's tooltip holds its title, and it is filled, its label in the row's colour)
      return { p: path + e.getAttribute('data-act'), m: e.classList.contains('pnb-user-hidden'), t: e.getAttribute('title') || jQuery(e).data('ui-tooltip-title') || '', a: e.getAttribute('aria-label') || '',
               l: l ? l.textContent : '', n: ((e.querySelector('.pnb-hm-note') || {}).textContent || '').trim(), sub: e.hasAttribute('aria-expanded'), off: e.getAttribute('aria-disabled') === 'true', dash: !!cs && /underline/.test(cs.textDecorationLine) && cs.textDecorationStyle === 'dashed',
               c: (cs && document.activeElement !== e) ? cs.color : null };
    };
    // the table's rows past the first few go (the menus read the data, not them): a walk lays the page out again at each list
    // it opens, and draws in a seventh of the time
    K.thin = function (n) {
      Array.prototype.forEach.call(document.querySelectorAll('#resultsTable > tbody, #groupedResultsContainer .group-content > table > tbody'), function (b) {
        Array.prototype.slice.call(b.rows).filter(function (r) { return r.style.display !== 'none'; }).slice(n).forEach(function (r) { r.parentNode.removeChild(r); });
      });
    };
    K.walk = function (open) {
      var out = [], t0 = performance.now();
      closeMenu(); open();
      (function rec(depth, path) {
        var p = panelsAll()[depth];
        if (!p) { return; }
        Array.prototype.filter.call(p.querySelectorAll('.pnb-hm-item'), function (e) { return e.getClientRects().length > 0; }).forEach(function (e) {
          var x = K.read(e, path), act = e.getAttribute('data-act');
          out.push(x);
          if (e.hasAttribute('aria-expanded') && !x.off && !/^(bdStats|stats|neststats-\d+)$/.test(act)) { e.click(); rec(depth + 1, x.p + '>'); }
        });
      })(0, '');
      closeMenu();
      K.walks++; K.ms += performance.now() - t0;
      return out;
    };
    // the same item in another place: Adjust <value>... leaves the Calculated column list for the top of the menu when that list
    // goes; Copy and Filter are lists only while two items or more are in them
    var BUNDLE = /^(copyMenu|filterMenu)$/;
    function key(x) { return x.p.replace(/^calc>(?=calcAdj)/, '').replace(/^(copyMenu|filterMenu)>/, ''); }
    function keys(w) { return w.filter(function (x) { return !BUNDLE.test(x.p); }).map(key); }
    function minus(a, b) { return a.filter(function (x, i) { return b.indexOf(x) < 0 && a.indexOf(x) === i; }).sort(); }
    K.place = async function (name, open) {
      await sleep(0);
      K.as('viewer', null); var v1 = keys(K.walk(open));
      K.as('editor', null); var e1 = K.walk(open);
      var info = { n: v1.length, plain: e1.filter(function (x) { return x.m; }).map(key) }, bad = [];
      // every box unticked on a page that is no editor's, with nothing of its own closed: no mark
      K.as('viewer', 'boxes'); info.viewer = K.walk(open).filter(function (x) { return x.m; }).map(key);
      if (info.viewer.length) { bad.push('a viewer sees marks: ' + info.viewer.join(' ')); }
      if (!v1.length) { bad.push('no menu'); }
      if (info.plain.length) { bad.push('marked with every box ticked: ' + info.plain.join(' ')); }
      // an editor's own items (none so far): a viewer has them in no case, and no option marks them
      info.editorOnly = minus(keys(e1), v1);
      var ws = K.options();
      for (var i = 0; i < ws.length; i++) { await sleep(0); one(ws[i]); }
      function one(w) {
        K.as('viewer', w); var v = K.walk(open);
        K.as('editor', w); var e = K.walk(open);
        var lost = minus(v1, keys(v)), mk = minus(keys(e.filter(function (x) { return x.m; })), []), b = [];
        if (lost.join() !== mk.join()) { b.push('not marked: [' + minus(lost, mk).join(' ') + '] marked, but viewers keep it: [' + minus(mk, lost).join(' ') + ']'); }
        if (e.map(function (x) { return x.p + '|' + x.l; }).join('\n') !== e1.map(function (x) { return x.p + '|' + x.l; }).join('\n')) { b.push('the editor\'s menu changed'); }
        e.forEach(function (x, i) {
          var y = e1[i];
          if (!y || y.p !== x.p) { return; }
          if (!x.m) { if (x.t !== y.t || x.a !== y.a || x.dash) { b.push('plain but changed: ' + x.p); } return; }
          if (BUNDLE.test(x.p)) { b.push('a list marked that viewers keep an item of: ' + x.p); }
          // (2026-12-07, marksweep) an item that only opens a list has no tooltip, marked or not: the note lay over that list, whose items
          // carry it. And a marked item's name keeps what stands beside its label ("Show column(s), 14 hidden")
          var none = x.sub && !x.off && !y.t;
          if (none ? x.t !== '' : x.t.indexOf(y.t ? y.t + ' -- ' + NOTE : NOTE) !== 0) { b.push('tooltip: ' + x.p + ' ' + JSON.stringify(x.t)); }
          if (!none && x.t.split(NOTE).length !== 2) { b.push('the note more than once: ' + x.p); }
          if (x.a !== (y.a || y.l + (y.n ? ', ' + y.n : '')) + SUF) { b.push('name: ' + x.p + ' ' + JSON.stringify(x.a)); }
          // (marksweep) amber and dashes; a greyed one keeps its grey, with the dashes
          if (!x.dash || (x.c !== null && (x.off ? x.c !== y.c : x.c === y.c))) { b.push('look: ' + x.p + ' ' + x.c); }
        });
        if (mk.length) { K.marks[w] = (K.marks[w] || []).concat(mk.map(function (k) { return name + ':' + k; })); }
        info[w] = mk.join(' ');
        if (b.length) { K.bad[w] = (K.bad[w] || []).concat(b.map(function (t) { return name + ': ' + t; })); }
      }
      if (bad.length) { K.bad.all = (K.bad.all || []).concat(bad.map(function (t) { return name + ': ' + t; })); }
      K.places++;
      (R.info.uh = R.info.uh || {})[name] = info;
      K.as('editor', null);
    };
    // must: option -> paths that have to be among its marks (place:path), so that no check passes on an empty menu
    K.tally = function (must) {
      R.info.uhBad = K.bad; R.info.uhCost = { places: K.places, walks: K.walks, ms: Math.round(K.ms) };
      R.chk.uhPlain = !K.bad.all;
      K.options().forEach(function (w) {
        var nm = 'uh' + w.charAt(0).toUpperCase() + w.slice(1), got = K.marks[w] || [], miss = (must[w] || []).filter(function (p) { return got.indexOf(p) < 0; });
        if (miss.length) { (R.info.uhMiss = R.info.uhMiss || {})[w] = miss; }
        // an option named by no list takes nothing from any menu here, and marks nothing
        R.chk[nm] = !K.bad[w] && !miss.length && (must[w] ? got.length > 0 : got.length === 0);
      });
    };
    return K;
  }
  // (2026-12-06, presetgate; the user, of the presets an author shared with the report: "Hide them all") The Presets list of a
  // right-click menu, as each person gets it. preKit(R): this page's uhKit over Pivot / Crosstab, Grouping and the two together
  // (its 'rest'), with a pivot and a grouping preset of this person's own and one of each shared with the report. The preset
  // server is a function here: .server its rows, .asked how often it was called. The page needs js/penumbra_presets.js and a
  // report id (run.py: &pre=1&id=).
  function preKit(R) {
    var K = uhKit(R), P = window.PenumbraPresets, id = P.reportId();
    var pv = { rows: ['V_STATUS'], cols: [], vals: 'H_AMT', agg: 'sum', aggs: ['sum'] };
    function gr(col) { return { v: 1, levels: [col], agg: null, sort: 'label|asc', limit: null, startDepth: 0 }; }
    K.REST = ['pivot', 'grouping'];
    K.options = function () { return K.REST.concat(['rest']); };
    K.PV = [{ ns: 'pivot', name: 'Team pivot', data: pv, created_by: 'author' }]; K.GR = [{ ns: 'group', name: 'Team grouping', data: gr('H_GROUP2'), created_by: 'author' }];
    K.server = K.PV.concat(K.GR);
    K.asked = 0;
    P.shared._setTransport(function (method, url, body, cb) {
      var rows = K.server;
      K.asked++;
      setTimeout(function () { cb(200, { status: 'success', data: rows, can_write: false, can_manage: false, sharing: false, me: 'reader' }); }, 60);
    });
    K.own = function (pivots, groupings) {
      P.remove(P.NS.PIVOT, id, 'My pivot'); P.remove(P.NS.GROUP, id, 'My grouping');
      if (pivots) { P.save(P.NS.PIVOT, id, 'My pivot', pv); }
      if (groupings) { P.save(P.NS.GROUP, id, 'My grouping', gr('V_STATUS')); }
    };
    K.own(true, true);
    // a page that has not asked for the shared presets yet; warm: one that has them, and asks no more (uhKit walks at once)
    K.fresh = function () { P.shared._reset(); P.shared._setTtl(30000); K.asked = 0; };
    K.warm = async function () { K.fresh(); P.shared._setTtl(3600000); P.shared.fetch(id, true, null); await until(function () { return !!P.shared.state(id).ts; }, 3000); };
    // the menu open() draws: its Presets entry and the list that opens beside it, once the shared presets are in. entry: false
    // where the menu has none. The list stays open for K.pick.
    K.look = async function (open) {
      closeMenu(); open();
      var m = panelsAll()[0], e = m ? m.querySelector('.pnb-hm-item[data-act="presets"]') : null, out = { menu: !!m, entry: !!e, rows: [], marks: [], on: [], label: {}, why: {}, name: {} }, x;
      if (e) {
        x = K.read(e, ''); out.title = x.t; out.mark = x.m;
        e.click();
        await until(function () { var s = panelsAll()[1]; return !!s && !s.querySelector('[data-act="presetsLoading"]'); }, 4000);
        await sleep(40);
        Array.prototype.forEach.call(panelsAll()[1] ? panelsAll()[1].querySelectorAll('.pnb-hm-sep, .pnb-hm-head, .pnb-hm-item') : [], function (n) {
          var act = n.getAttribute('data-act');
          out.rows.push(n.classList.contains('pnb-hm-sep') ? '-' : (n.classList.contains('pnb-hm-head') ? 'H:' + n.textContent : act));
          if (!act) { return; }
          x = K.read(n, ''); out.label[act] = x.l; out.why[act] = x.t; out.name[act] = x.a;
          if (x.m) { out.marks.push(act); }
          if (n.getAttribute('aria-checked') === 'true') { out.on.push(act); }
        });
      }
      out.asked = K.asked;
      return out;
    };
    K.pick = function (act) {
      var s = panelsAll()[1], n = s ? s.querySelector('.pnb-hm-item[data-act="' + act + '"]') : null;
      if (!n) { closeMenu(); return false; }
      n.click();
      return true;
    };
    // what a viewer finds in the list, by the view on screen (a flat report's own table, the report's own grouping, its own pivot)
    // and the option that is off: the rows and the entry's tooltip. null: no entry at all
    var P_ = 'H:Pivot preset-pivot-0 preset-pivot-shared-0', G_ = 'H:Grouping preset-group-0 preset-group-shared-0';
    var YOURS = ' presets (yours and the report\'s shared ones)', FLAT = ', the flat table', DEF = ', the report\'s default view';
    var ALL = 'Pivot and grouping' + YOURS + FLAT + DEF;
    K.WANT = {
      flat: { on: [P_ + ' ' + G_, ALL], pivot: [G_, 'Grouping' + YOURS + FLAT + DEF], grouping: [P_, 'Pivot' + YOURS + FLAT + DEF], rest: null },
      group: { on: [P_ + ' ' + G_ + ' - presetsFlat presetsRestore', ALL], pivot: [G_ + ' - presetsFlat presetsRestore', 'Grouping' + YOURS + FLAT + DEF],
               grouping: [P_ + ' - presetsRestore', 'Pivot' + YOURS + DEF], rest: ['presetsRestore', 'The report\'s default view'] },
      pivot: { on: [P_ + ' ' + G_ + ' - presetsFlat presetsRestore', ALL], pivot: [G_ + ' - presetsRestore', 'Grouping' + YOURS + DEF],
               grouping: [P_ + ' - presetsFlat presetsRestore', 'Pivot' + YOURS + FLAT + DEF], rest: ['presetsRestore', 'The report\'s default view'] }
    };
    // a viewer's menu with both options on, with one off and with both off, each on a page that has not asked yet. The server is
    // asked once where its answer can be shown, and never where it cannot. -> {on, pivot, grouping, rest}: as it should be
    K.viewer = async function (at, open) {
      var out = {}, seen = {}, offs = [null, 'pivot', 'grouping', 'rest'], i, k, v, w;
      for (i = 0; i < offs.length; i++) {
        k = offs[i] || 'on'; w = K.WANT[at][k];
        K.as('viewer', offs[i]); K.fresh();
        v = seen[k] = await K.look(open);
        closeMenu();
        out[k] = v.menu && !v.mark && !v.marks.length && (w === null ? !v.entry && v.asked === 0 : v.entry && v.rows.join(' ') === w[0] && v.title === w[1] && v.asked === (k === 'rest' ? 0 : 1));
      }
      (R.info.pre = R.info.pre || {})[at] = Object.keys(seen).map(function (n) { var s = seen[n]; return n + ': ' + (s.entry ? s.rows.join(' ') + ' | ' + s.title : (s.menu ? 'no entry' : 'NO MENU')) + ' | asked ' + s.asked + (s.mark || s.marks.length ? ' | MARKED' : ''); });
      return out;
    };
    return K;
  }
  // how far the dashes stop above the bottom of the label's own clip (overflow: hidden, for its ellipsis): below 0 they are cut off
  function dashGap(n) {
    var lab = n.querySelector('.pnb-hm-label'), cs = getComputedStyle(lab), b = document.createElement('span'), y;
    b.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    lab.appendChild(b); y = b.getBoundingClientRect().bottom; lab.removeChild(b);
    if (cs.textDecorationLine !== 'underline' || cs.textDecorationStyle !== 'dashed') { return -99; }
    return Math.round((lab.getBoundingClientRect().bottom - y - parseFloat(cs.textUnderlineOffset) - 1) * 100) / 100;
  }
  window.__uhMarks = async function () {
    var R = { chk: {}, info: {} }, K = uhKit(R), H = window.Penumbra.headerMenu, gaps = [];
    await K.place('flat', open);
    window.Penumbra.groupByColumn('V_STATUS');
    await until(function () { return document.body.classList.contains('group-mode-active') && H.groupingColumn() === 'V_STATUS' && document.querySelectorAll('#groupedResultsContainer > .group-wrapper').length === 3; }, 15000);
    await sleep(700);
    K.thin(3);
    await K.place('grouped', open);
    K.as('editor', 'grouping'); closeMenu(); open();
    function marked(p) { return Array.prototype.filter.call(p ? p.querySelectorAll('.pnb-hm-item.pnb-user-hidden') : [], function (e) { return e.getClientRects().length > 0; }); }
    marked(panelsAll()[0]).forEach(function (n) { gaps.push(dashGap(n)); });
    marked(panelsAll()[0]).forEach(function (n) { if (n.hasAttribute('aria-expanded')) { n.click(); marked(panelsAll()[1]).forEach(function (m) { gaps.push(dashGap(m)); }); } });
    closeMenu(); K.as('editor', null);
    K.tally({ grouping: ['grouped:gSort', 'grouped:gSort>gsort-label-asc', 'grouped:gConfigure', 'grouped:ungroup'] });
    R.info.gaps = gaps; R.info.places = K.places;
    K.restore();
    return R;
  };
  // (2026-12-06, presetgate) the page's own menu and its Presets list: a viewer's, with Pivot / Crosstab off, Grouping off and both
  // off, and an editor's with the boxes unticked - on the flat table, then in a grouped view (the report's own: rpre says so)
  window.__preMarks = async function () {
    var R = { chk: {}, info: {} }, K = preKit(R), H = window.Penumbra.headerMenu, gd = window._reportDefaultGroup, f, g, e;
    try {
      f = await K.viewer('flat', open);
      K.as('editor', 'rest'); K.fresh(); e = await K.look(open); closeMenu();
      R.info.editor = { rows: e.rows.join(' '), marks: e.marks.join(' '), mark: e.mark, asked: e.asked };
      R.chk.editorBoth = R.info.editor.rows === K.WANT.flat.on[0] && e.mark === true && e.asked === 1 && R.info.editor.marks === 'preset-pivot-0 preset-pivot-shared-0 preset-group-0 preset-group-shared-0';
      await K.warm(); await K.place('flat', open);
      window.Penumbra.groupByColumn('V_STATUS');
      await until(function () { return document.body.classList.contains('group-mode-active') && H.groupingColumn() === 'V_STATUS' && document.querySelectorAll('#groupedResultsContainer > .group-wrapper').length === 3; }, 15000);
      await sleep(700);
      window._reportDefaultGroup = { groupBy: 'V_STATUS' };
      K.thin(3);
      g = await K.viewer('group', open);
      await K.warm(); await K.place('grouped', open);
      ['on', 'pivot', 'grouping', 'rest'].forEach(function (k) { R.chk[k] = f[k] && g[k]; });
      K.tally({
        pivot: ['flat:presets>preset-pivot-0', 'flat:presets>preset-pivot-shared-0', 'grouped:presets>preset-pivot-0'],
        grouping: ['flat:presets>preset-group-0', 'flat:presets>preset-group-shared-0', 'grouped:presets>preset-group-0', 'grouped:presets>presetsFlat'],
        rest: ['flat:presets', 'flat:presets>preset-pivot-0', 'grouped:presets>preset-group-0', 'grouped:presets>presetsFlat']
      });
    } finally { window._reportDefaultGroup = gd; K.restore(); }
    return R;
  };
})();
