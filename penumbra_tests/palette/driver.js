// palette suite - page half (2026-10-20). The command palette (js/penumbra_palette_boot.js +
// js/penumbra_palette.js) on the REAL main.js + the header menu and column modules, the
// saveconf fixture (300 rows; shown V_ID V_NAME V_AMOUNT V_DATE V_LINK V_STATUS).
//   pcold   the first Ctrl+K on a page that never prefetched: the box at once, keys kept, hand-over
//   pfail   the module file is missing: a plain line, Esc closes, nothing hangs
//   pmain   the "?" sheet row, the empty state, fuzzy ranking + marks, greyed vs hidden, the
//           sections, questions -> Ask, the focus trap, Esc restores focus, recents + Clear all,
//           the registry / menu coverage checks
//   ppick   "Which column?" (the freeze on the first five, never a frozen one), real actions
//           (freeze, unfreeze, sort, hide, show all, a theme), the column's own list, Backspace
//   pview   the authoring gate: a viewer never sees Save / Version history / the admin controls
//           (Save greyed when typed in full); an editor does
//   prow    row-level items only while a cell is selected; Filter to "value" runs; (cselhint) Sum this column greyed
//           with no active cell, leads "sum" and selects the active cell's column; Select cells to add them up
(function () {
  var SCN = window.__SCN;
  var R = { scn: SCN, chk: {}, info: {} }; window.__R = R;
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(25); return fn(); }
  function P() { return window.PenumbraPalette || null; }
  function trace(s) { (window.__TRACE = window.__TRACE || []).push(Math.round(performance.now()) + ' ' + s); }
  // null-safe reads: the control (live, no palette) runs every scenario to its end, each check simply false
  function selRow() { return rows()[selIdx()] || {}; }
  function selIdx() { return (P() && P().selected) ? P().selected() : -1; }
  function modeOf() { return (P() && P().mode) ? P().mode() : null; }
  function bootState() { return (P() && P().boot) ? P().boot.state() : 'none'; }
  function pal(name) { return (P() && typeof P()[name] === 'function') ? P()[name] : function () { return []; }; }
  var RECENT_KEY = 'penumbra_palette_recent';
  function A() { return (window.Penumbra && window.Penumbra.headerMenu) || null; }
  function fth(name) { return document.querySelector('#tableHeader th[data-colname="' + name + '"]'); }
  function box() { return document.getElementById('pnbPalette'); }
  function input() { return document.getElementById('pnbPaletteInput'); }
  function rows() { return (P() && P().rows) ? P().rows() : []; }
  function texts() { return rows().map(function (r) { return r.text; }); }
  function row(startsWith, section) { return rows().filter(function (r) { return r.text.indexOf(startsWith) === 0 && (!section || r.section === section); })[0] || null; }
  function rowIndex(startsWith, section) { var rs = rows(); for (var i = 0; i < rs.length; i++) { if (rs[i].text.indexOf(startsWith) === 0 && (!section || rs[i].section === section)) return i; } return -1; }
  function key(k, o) {
    o = o || {}; trace('key ' + k);
    var t = o.target || document.activeElement || document.body;
    var ev = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ctrlKey: !!o.ctrl, metaKey: !!o.meta, shiftKey: !!o.shift, altKey: !!o.alt });
    return !t.dispatchEvent(ev);   // true = default prevented
  }
  function typingTarget(el) { return !!(el && el.tagName && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable || (el.closest && el.closest('.CodeMirror')))); }
  // Ctrl+K from wherever the focus is - unless that is a field (the key stands down there): then from the page
  function ctrlK() {
    var a = document.activeElement;
    if (typingTarget(a) && !(a.id === 'pnbPaletteInput')) { try { a.blur(); } catch (e) { } }
    return key('k', { ctrl: true, target: document.activeElement || document.body });
  }
  function type(text) { trace('type ' + JSON.stringify(text)); var i = input(); if (!i) return; i.value = text; i.dispatchEvent(new Event('input', { bubbles: true })); }
  async function open(text) {
    trace('open ' + JSON.stringify(text || ''));
    if (box()) { key('Escape'); await sleep(30); }
    var prevented = ctrlK(); trace('ctrlK prevented ' + prevented + ' box ' + !!box() + ' open ' + !!(P() && P().isOpen && P().isOpen()) + ' ae ' + (document.activeElement ? document.activeElement.tagName + '#' + document.activeElement.id : null));
    var ok = await until(function () { return !!box() && P() && P().mode && modeOf() === 'root'; }, 5000); trace('until ' + ok);
    if (!ok) return false;
    if (text) type(text);
    await sleep(60);
    return true;
  }
  async function pickRow(startsWith, section) {
    var i = rowIndex(startsWith, section);
    if (i < 0) return false;
    if (P() && P().select) P().select(i);
    return selIdx() === i;
  }
  async function enter() { key('Enter', { target: input() }); await sleep(80); trace('entered'); }
  async function boot() {
    if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 150000))) throw new Error('boot: never loaded');
    await sleep(600);
    // The harness page boots with the fixture's pivot container shown and the flat table hidden
    // (body.penumbra-fs-autoload-pending) - the colmenu suite never minds, it dispatches events on
    // the headers wherever they are. The palette reads the view in force (pivotMenu.on(), the
    // group mode class), so put the page in the flat view it stands for.
    var pvc = document.getElementById('pivot-output-container'); if (pvc) pvc.style.display = 'none';
    document.body.classList.remove('penumbra-fs-autoload-pending');
    window.__toasts = [];
    window.show_text = function (html) { window.__toasts.push(String(html)); };
    // the Help Center's opener, stubbed: the Ask page's form appears as its lazy load would make it
    window.__helpOpens = []; window.__askSubmits = [];
    window.openHelpCenter = function (id, jump, focus) {
      window.__helpOpens.push([id, jump || '', !!focus]);
      if (id === 'askHelpLightbox' && !document.getElementById('pnbAskForm')) {
        setTimeout(function () {
          var f = document.createElement('form'); f.id = 'pnbAskForm'; f.innerHTML = '<textarea id="pnbAskQ"></textarea><button type="submit" id="pnbAskGo">Ask</button>';
          document.body.appendChild(f);
          f.addEventListener('submit', function (e) { e.preventDefault(); window.__askSubmits.push(document.getElementById('pnbAskQ').value); });
        }, 150);
      }
    };
  }
  async function ready() {
    var p = P();
    if (p && p.boot && p.boot.state() === 'idle') p.boot.load();
    return await until(function () { return !!(P() && (P() && P().ready)); }, 15000);
  }
  function noDash(s) { return String(s).indexOf('—') < 0; }

  var S = {};
  // ---------------------------------------------------------------- pcold
  S.pcold = async function () {
    await boot();
    R.info.state0 = P() && P().boot ? bootState() : 'no stub';
    var prevented = ctrlK();
    var b = box(), inp = input();
    R.chk.shellAtOnce = !!(prevented && b && inp && document.activeElement === inp && bootState() === 'loading' && !(P() && P().ready));
    // the letters typed before the module arrives stay in the box
    if (inp) { inp.value = 'fr'; inp.dispatchEvent(new Event('input', { bubbles: true })); }
    var over = await until(function () { return !!((P() && P().ready) && box() && box().querySelector('.pnb-pal-sec')); }, 15000);
    R.chk.handOver = over && bootState() === 'ready' && document.activeElement === input() && document.querySelectorAll('#pnbPalette').length === 1;
    R.chk.keysKept = over && input().value === 'fr';
    await sleep(100);
    R.info.rows = texts().slice(0, 6);
    R.chk.renders = over && !!row('Freeze up to this column', 'Actions');
    key('Escape');
  };
  // ---------------------------------------------------------------- pfail
  S.pfail = async function () {
    await boot();
    var prevented = ctrlK();
    R.chk.shellAtOnce = !!(prevented && box() && input() && bootState() === 'loading');
    var failed = await until(function () { return bootState() === 'failed'; }, 6000);
    await sleep(50);
    var text = box() ? box().textContent : '';
    R.info.text = text.slice(0, 120); R.info.state = bootState();
    R.chk.failLine = failed && /could not be loaded/.test(text) && !/Loading quick actions/.test(text);
    key('Escape', { target: input() });
    await sleep(50);
    R.chk.escCloses = failed && !box();   // (a box that was there: never vacuous on the control)
    // a second press tries once more (palsweep) and says so again when that fails too: a box that never loads for ever.
    // The second try takes what it takes: 50 ms were too few on a busy computer (listlines, 2026-12-29)
    ctrlK(); await until(function () { return bootState() === 'failed'; }, 6000);
    R.chk.noHang = !!box() && /could not be loaded/.test(box().textContent) && bootState() === 'failed';
    // (round 11) the shell's Esc chip is a button that closes it
    var chip = box() ? box().querySelector('button.pnb-pal-esc') : null; if (chip) { chip.click(); } await sleep(50);
    R.chk.escChipCloses = !!chip && chip.getAttribute('aria-label') === 'Close quick actions' && !box();
    if (box()) { key('Escape', { target: input() }); }
  };
  // ---------------------------------------------------------------- pmain
  S.pmain = async function () {
    trace('pmain: boot'); await boot(); trace('pmain: booted');
    await ready(); trace('pmain: ready ' + !!(P() && P().ready));   // (false on the control: no module)
    try { localStorage.removeItem(RECENT_KEY); localStorage.setItem('pnb_recent_reports', JSON.stringify([{ id: 'zzpal', title: 'Palette fixture report', ts: Date.now() }])); } catch (e) { }
    // the "?" sheet names Ctrl+K while the stub is loaded
    window.penumbraToggleShortcutSheet(true); await sleep(50);
    var sheet = document.getElementById('pnbShortcutsLightbox');
    R.chk.sheetRow = !!(sheet && Array.prototype.some.call(sheet.querySelectorAll('.pnb-keys-table kbd'), function (k) { return k.textContent === 'Ctrl+K'; }));
    window.penumbraToggleShortcutSheet(false); await sleep(50);
    // the empty state
    await open('');
    var rt = document.getElementById('resultsTable');
    R.info.diag = { ths: document.querySelectorAll('#tableHeader th[data-colname]').length, hdrs: pal('headers')(), pivotOn: !!(window.Penumbra.pivotMenu && window.Penumbra.pivotMenu.on()), grouped: document.body.classList.contains('group-mode-active'), rtDisp: rt ? getComputedStyle(rt).display : '' };
    var secs = rows().map(function (r) { return r.section; });
    R.info.empty = texts().slice(0, 12);
    R.chk.emptyRecent = secs.indexOf('Recent') < 0;
    R.chk.emptyCommon = secs.indexOf('For this report') >= 0 && rows().length >= 3;
    R.chk.commonAvailOnly = rows().every(function (r) { return !r.off; }) && !row('Ungroup');
    R.chk.hiddenUntilTyped = !row('Ungroup');
    // fuzzy ranking + marks
    type('fr'); await sleep(60);
    R.info.fr = texts().slice(0, 6);
    R.chk.rankTop = rows().length > 0 && rows()[0].section === 'Actions' && rows()[0].text.indexOf('Freeze up to this column') === 0;
    var m = box() ? box().querySelector('.pnb-pal-it .pnb-pal-lab mark') : null;
    R.chk.marks = !!m && m.textContent === 'Fr';
    // greyed with the menu's reason once typed
    type('ungro'); await sleep(60);
    var ug = row('Ungroup');
    R.info.ungro = ug;
    R.chk.greyWhenTyped = !!ug && ug.off === true;
    R.chk.greyReason = !!ug && ug.why === 'Nothing is grouped';
    // the sections
    type('v_am'); await sleep(60);
    R.chk.columnsSec = !!row('V_AMOUNT', 'Columns');
    type('palette fix'); await sleep(400);
    var rep = row('Palette fixture report', 'Reports');
    R.info.rep = rep;
    R.chk.reportsLocal = !!rep && /zzpal/.test(rep.text);
    type('group'); await sleep(60);
    R.chk.helpSec = !!row('Grouping', 'Help');
    var rs = rows();
    R.chk.askLast = rs.length > 1 && rs[rs.length - 1].ask && selIdx() >= 0 && !(rs[selIdx()] || {}).ask;
    // a question: Ask first and selected; Enter opens the Ask page with the text submitted
    var q = 'how do I share this report';
    type(q); await sleep(60);
    rs = rows();
    R.info.q = texts().slice(0, 4);
    R.chk.questionFirst = rs.length > 1 && (rs[0] || {}).ask && selIdx() === 0 && rs.some(function (r) { return r.section === 'Actions'; });   // (the Ask row AHEAD of real matches)
    await enter();
    R.chk.askOpens = !box() && window.__helpOpens.length === 1 && window.__helpOpens[0][0] === 'askHelpLightbox';
    var sub = await until(function () { return window.__askSubmits.length === 1; }, 3000);
    R.chk.askSubmits = sub && window.__askSubmits[0] === q;
    var f = document.getElementById('pnbAskForm'); if (f) f.parentNode.removeChild(f);
    // the focus trap: Tab = next section, Shift+Tab = back, a focus elsewhere comes back
    await open('fr');
    var before = selRow().section;
    key('Tab', { target: input() }); await sleep(30);
    var after = selRow() ? selRow().section : '';
    R.info.tab = [before, after, document.activeElement === input()];
    R.chk.trapTab = document.activeElement === input() && after !== before && after !== '';
    key('Tab', { target: input(), shift: true }); await sleep(30);
    R.chk.trapShiftTab = document.activeElement === input() && selRow().section === before;
    // (a button of the page's own, on screen - the harness's headers sit in a hidden table and cannot take the focus)
    var th = document.createElement('button'); th.id = 'zzFocusProbe'; th.type = 'button'; th.textContent = 'probe'; th.style.cssText = 'position:fixed;left:4px;top:4px;z-index:5;';
    document.body.appendChild(th); th.focus(); await sleep(50);
    R.chk.trapFocusin = document.activeElement === input();
    // the arrows skip greyed rows (the typed word matches greyed and live rows alike)
    type('gr'); await sleep(60);
    var offs = rows().map(function (r) { return r.off; });
    var s0 = selIdx(); key('ArrowDown', { target: input() }); await sleep(20); var s1 = selIdx(); key('ArrowUp', { target: input() }); await sleep(20);
    R.info.arrows = [s0, s1, selIdx(), offs];
    var nextOn = s0; do { nextOn = (nextOn + 1) % offs.length; } while (offs[nextOn]);
    R.chk.arrows = s1 === nextOn && s1 !== s0 && !(rows()[s1] || {}).off && selIdx() === s0;
    // Esc puts the focus back where it was (a button of the page's own, on screen: the harness's
    // table headers and title are not focusable here)
    key('Escape', { target: input() }); await sleep(30);
    th.focus(); await sleep(30);
    var wasTh = document.activeElement === th;
    ctrlK(); await until(function () { return !!box(); }, 2000); await sleep(30);
    var inBox = document.activeElement === input();
    key('Escape', { target: input() }); await sleep(30);
    R.info.esc = [wasTh, inBox, !box(), document.activeElement ? (document.activeElement.tagName + '#' + document.activeElement.id) : null];
    R.chk.escFocus = wasTh && inBox && !box() && document.activeElement === th;
    // recents: a pick is remembered, listed first, cleared by the Settings panel's button
    await open('scroll top');
    await enter();
    var stored = null; try { stored = JSON.parse(localStorage.getItem(RECENT_KEY) || 'null'); } catch (e) { }
    R.info.stored = stored;
    R.chk.recentsStored = !box() && Array.isArray(stored) && stored[0] === 'top';
    await open('');
    R.chk.recentsShown = rows().length > 0 && rows()[0].section === 'Recent' && rows()[0].text === 'Scroll to the top';
    key('Escape', { target: input() }); await sleep(30);
    // main.js's handler ends with setTimeout(location.reload, 1500): a reload mid-scenario restarts
    // the page (and this driver) from the top, so that one timer is dropped on the floor here
    var st0 = window.setTimeout;
    window.setTimeout = function (fn) { if (typeof fn === 'function' && /location\.reload/.test(String(fn))) { trace('clearPrefs: reload timer dropped'); return 0; } return st0.apply(window, arguments); };
    // (2026-11-24, cselhint 2) the cell selection tip, hidden by its x: the clear lists it and brings it back
    localStorage.setItem('penumbra_cellsel_hint', '{"off":1}');
    var cf0 = window.confirm, cfMsg = '';
    window.confirm = function (m) { cfMsg = String(m); return cf0.apply(window, arguments); };
    try { document.getElementById('spClearStorage').click(); await sleep(100); } finally { window.setTimeout = st0; window.confirm = cf0; }
    R.info.cleared = localStorage.getItem(RECENT_KEY);
    R.info.clearMsg = cfMsg.slice(0, 400);
    R.chk.clearHintListed = /Cell selection tip in the status bar: shown again/.test(cfMsg);
    R.chk.clearHint = localStorage.getItem('penumbra_cellsel_hint') === null;
    localStorage.removeItem('penumbra_cellsel_hint');
    R.chk.clearPrefs = Array.isArray(stored) && stored[0] === 'top' && localStorage.getItem(RECENT_KEY) === null;   // (stored first, then gone)
    // every header-menu act has a palette entry or a recorded exemption
    var acts = {}, M = window.Penumbra.colMenu;
    ['V_ID', 'V_NAME', 'V_AMOUNT', 'V_DATE', 'V_LINK', 'V_STATUS', '#'].forEach(function (n) { var t = fth(n); if (t) pal('menuActs')(t).forEach(function (a) { acts[a] = 1; }); });
    var td = document.querySelector('#resultsTable tbody tr td[data-column="' + fth('V_NAME').getAttribute('data-column') + '"]');
    if (td) pal('menuActs')(fth('V_NAME'), { td: td, th: fth('V_NAME'), nested: false, target: td }).forEach(function (a) { acts[a] = 1; });
    var covered = pal('columnActs')(), missing = Object.keys(acts).filter(function (a) { return covered.indexOf(a) < 0 && !((P() && P().exempt) ? P().exempt(a) : false); });
    R.info = Object.assign({ missing: missing, acts: Object.keys(acts) }, R.info);
    R.chk.coverage = Object.keys(acts).length >= 15 && missing.length === 0 && !!M && typeof M.items === 'function';
    // every entry's control or function exists here (or is a control this harness has not got)
    var ABSENT = ['pivot', 'viz', 'download', 'dl-xls', 'dl-pdf', 'dl-print', 'dl-csv', 'dl-tsv', 'dl-json', 'email', 'snapshots', 'journal', 'subscribe', 'settings', 'header', 'find', 'nextpage', 'prevpage', 'clearfilter', 'builder',
                  'taggen', 'managedata', 'formatsql', 'rowlimit', 'wordwrap', 'editorheight', 'tablelist', 'sharestate', 'popout', 'stopquery', 'firstpage', 'lastpage', 'scrollleft', 'scrollright', 'exitpivot', 'expandgroups', 'collapsegroups', 'restoregroup', 'restorepivot', 'asofexit', 'profile', 'rowscard', 'datacard', 'loadcard',
                  'dictionary', 'gendict', 'cmpevergreen', 'col:about',
                  'viewas-viewer', 'viewas-stranger', 'viewas-self',   /* (2026-12-11, viewas) index.php's pnbViewAs says which are offered; the harness has none */
                  'cellsum', 'cellselhelp', 'cellrow', 'cellcol', 'col:copyColumn',   /* (2026-11-24, cselhint; cellrow: cselmenu; cellcol: 2026-12-05 selsweep; col:copyColumn: 2026-12-16 headsel) cell selection loads in prow / pjump / pnote / ptop only: prow tests both rows */
                  'readerai',   /* (2026-12-19, readerai) Ask about this report: index.php writes PENUMBRA_READERAI_ASSETS and #readerAiBtn only for a report ai_reader_pilot.php lists, and this harness has neither (the readerai suite tests the row) */
                  'emaillist',   /* (2026-12-19, buildrow) Build a custom list of recipients...: its link (#emailBuildList) is in this harness only where the real Email dialog is swapped in (pmail tests the row) */
                  'cards', 'cardstable', 'cardsize-compact', 'cardsize-standard', 'cardsize-large', 'cardsize-xl', 'carddetails', 'cardlayout', 'cardconfig', 'cardlayouts', 'board', 'cardsort', 'cardprint', 'cardprintone', 'cardlink'];   /* (2026-10-31, cards round U) Sort the cards...: the cards suite tests it */   /* (2026-10-30, clayout) Settings > Cards (#spCardsSection) is not in this harness either; (round N, ccfg) nor the card view's Configure cards */   /* (2026-10-28, cards + csize) the Table / Cards switch (#pnbCardsSwitch) and the size control (#pnbCardsSize) are not in this harness: the cards suite tests these rows */   /* (2026-10-23) cmpevergreen: no Snapshots button here (pcmplink puts one in) */   // (round 23) index.php's own controls this harness has not got; (2026-10-22) js/penumbra_dict.js is not loaded here (the dict suite tests both rows)
    var reg = pal('registry')(), bad = reg.filter(function (e) { return !e.needs && ABSENT.indexOf(e.id) < 0; }).map(function (e) { return e.id; });
    R.info.regBad = bad; R.info.regN = reg.length;
    R.chk.registryNeeds = reg.length >= 40 && bad.length === 0;
    // (round 2) every entry with a toolbar twin draws that twin's own icon - the sprite symbol it
    // references, or its inline path - and the rows on screen carry them
    function iconKey(svg) { if (!svg) return null; var u = svg.querySelector('use'); if (u) return 'use:' + u.getAttribute('href'); var p = svg.querySelector('path'); return p ? 'path:' + p.getAttribute('d') : null; }
    var twins = pal('registry')().filter(function (e) { return e.icon && e.icon.twin && document.getElementById(e.icon.twin); }), badIcons = [];
    twins.forEach(function (e) {
      var b = document.getElementById(e.icon.twin), s = b.tagName.toLowerCase() === 'svg' ? b : b.querySelector('svg');
      var tpl = document.createElement('div'); tpl.innerHTML = (P() && P().iconMarkup) ? P().iconMarkup(e.id) : '';
      var want = iconKey(s), got = iconKey(tpl.querySelector('svg'));
      if (!want || got !== want) badIcons.push(e.id + ': ' + got + ' vs ' + want);
    });
    await open('');
    var rowSvg = document.querySelector('#pnbPalette .pnb-pal-it[data-id="pivot"] .pnb-pal-ic svg use'), tb = document.querySelector('#pivotBtn use');
    R.info.icons = [twins.length, badIcons, rowSvg ? rowSvg.getAttribute('href') : null, tb ? tb.getAttribute('href') : null];
    R.chk.iconsTwin = twins.length >= 10 && badIcons.length === 0 && !!rowSvg && !!tb && rowSvg.getAttribute('href') === tb.getAttribute('href')
      && !document.querySelector('#pnbPalette .pnb-pal-ic:not(:has(svg)):not(:has(.pnb-pal-glyph))');   // (round 12: an admin tool row carries the menu's own glyph)
    key('Escape', { target: input() }); await sleep(30);
    // (round 4) the icons RENDER as the toolbar's: for three sprite twins, in three themes (a dark one and
    // Wolfpack Red among them), the computed fill / stroke / stroke-width / caps / colour of the box's
    // SVG equal the toolbar icon's (the "black blob" bug: a clone outside the .export-icon rule)
    var THEMES = ['theme-default', 'theme-dark-blue', 'theme-wolfpack'], renderBad = [], renderN = 0;
    function themeTo(t) { THEMES.concat(['theme-charcoal-gold', 'theme-light-sepia']).forEach(function (c) { document.body.classList.remove(c); }); if (t !== 'theme-default') document.body.classList.add(t); document.body.setAttribute('data-theme', t); }
    for (var ti = 0; ti < THEMES.length; ti++) {
      themeTo(THEMES[ti]);
      await open('');
      ['pivot', 'download', 'group'].forEach(function (id) {
        var b = document.getElementById({ pivot: 'pivotBtn', download: 'downloadBtn', group: 'groupTableBtn' }[id]);
        var s = document.querySelector('#pnbPalette .pnb-pal-it[data-id="' + id + '"] .pnb-pal-ic svg');
        if (!b || !s) { renderBad.push(THEMES[ti] + ':' + id + ':missing'); return; }
        var cb = getComputedStyle(b), cs = getComputedStyle(s), selRow = !!s.closest('.pnb-pal-it.is-sel');
        renderN++;
        // (the selected row's icon takes the brand colour on purpose: its colour and its stroke, which
        // resolves currentColor to that colour, are compared with each other, not with the toolbar's)
        ['fill', 'stroke', 'strokeWidth', 'strokeLinecap', 'strokeLinejoin', 'color'].forEach(function (k) {
          if (selRow && (k === 'color' || k === 'stroke')) { if (k === 'stroke' && cs.stroke !== cs.color) renderBad.push(THEMES[ti] + ':' + id + ':selected stroke ' + cs.stroke + ' vs its colour ' + cs.color); return; }
          if (cb[k] !== cs[k]) renderBad.push(THEMES[ti] + ':' + id + ':' + k + ' ' + cs[k] + ' vs ' + cb[k]);
        });
      });
      key('Escape', { target: input() }); await sleep(30);
    }
    themeTo('theme-default');
    R.info.render = [renderN, renderBad.slice(0, 6)];
    R.chk.iconsRendered = renderN === 9 && renderBad.length === 0;
    // (round 5) THE REPORT DISCOVERY GATE: a non-admin's typed text never reaches the server's report
    // search (the Reports section is their own history); a global admin's does
    var xhrUrls = [], xo = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m, u) { xhrUrls.push(String(u)); return xo.apply(this, arguments); };
    var wasGlobal = penumbra_vars.isGlobalAdmin;
    penumbra_vars.isGlobalAdmin = false;
    trace('gate: viewer open'); await open('palette fix'); trace('gate: viewer opened'); await sleep(700);
    var viewerCalls = xhrUrls.filter(function (u) { return u.indexOf('get_server_reports.php') >= 0; }).length;
    var viewerRows = rows().filter(function (r) { return r.section === 'Reports'; }).map(function (r) { return r.text; });
    trace('gate: viewer rows ' + viewerRows.length); key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.isGlobalAdmin = true;
    xhrUrls = [];
    trace('gate: admin open'); await open('palette fix'); trace('gate: admin opened'); await sleep(700);
    var adminCalls = xhrUrls.filter(function (u) { return u.indexOf('get_server_reports.php?mode=quicksearch') >= 0; }).length;
    trace('gate: admin calls ' + adminCalls); key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.isGlobalAdmin = wasGlobal;
    XMLHttpRequest.prototype.open = xo;
    trace('gate: done');
    R.info.gate = [viewerCalls, adminCalls, viewerRows];
    R.chk.reportsGate = viewerCalls === 0 && adminCalls === 1 && viewerRows.some(function (t) { return /Palette fixture report/.test(t); });
    // (round 3) the group-mode icon is candidate C "Sections": the sprite symbol every <use> follows, the
    // toolbar button and the box's Group rows (the cloned twin, and the fallback = the same symbol)
    var GROUP_C = '<path d="m4 4 2.5 2.5L9 4"></path><line x1="12" y1="5" x2="20" y2="5"></line><line x1="8" y1="9.5" x2="20" y2="9.5"></line><line x1="8" y1="13" x2="20" y2="13"></line><path d="m6.25 15.25 2.5 2.5-2.5 2.5"></path><line x1="12" y1="18" x2="20" y2="18"></line>';
    var gsym = document.getElementById('pnbi-group'), gbtn = document.querySelector('#groupTableBtn use');
    await open('');
    var grow = document.querySelector('#pnbPalette .pnb-pal-it[data-id="group"] .pnb-pal-ic svg use');
    var gfall = (function () { var d = document.createElement('div'); d.innerHTML = (P() && P().iconMarkup) ? P().iconMarkup('col:groupBy') : ''; var u = d.querySelector('use'); return u ? u.getAttribute('href') : null; })();
    R.info.group = [gsym ? gsym.innerHTML : null, gbtn ? gbtn.getAttribute('href') : null, grow ? grow.getAttribute('href') : null, gfall];
    R.chk.groupIcon = !!gsym && gsym.innerHTML === GROUP_C && !!gbtn && gbtn.getAttribute('href') === '#pnbi-group' && !!grow && grow.getAttribute('href') === '#pnbi-group' && gfall === '#pnbi-group';
    key('Escape', { target: input() }); await sleep(30);
    // (round 2b) a key dispatched on the WINDOW itself (no Node target - a script's synthetic event, as the
    // live log showed at penumbra_palette.js:774) neither throws nor acts on the open box
    await open('fr');
    var errsBefore = (R.errors || []).length, selBefore = selIdx();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    await sleep(60);
    R.chk.windowKey = (R.errors || []).length === errsBefore && !!box() && selIdx() === selBefore;
    key('Escape', { target: input() }); await sleep(30);
    // no em-dash anywhere the box prints
    await open('fr');
    var all = (box() ? box().textContent : '') + rows().map(function (r) { return r.text + r.why + r.sub; }).join('');
    R.chk.noEmdashUi = !!box() && rows().length > 0 && noDash(all);   // (a box with rows: never vacuous on the control)
    key('Escape', { target: input() });
  };
  // ---------------------------------------------------------------- ppick
  S.ppick = async function () {
    await boot();
    await ready();   // (false on the control: no module)
    await open('freeze up');
    var pvc = document.getElementById('pivot-output-container');
    R.info.pre = { hdrs: pal('headers')(), pivotOn: !!(window.Penumbra.pivotMenu && window.Penumbra.pivotMenu.on()), grouped: document.body.classList.contains('group-mode-active'),
      pvt: !!document.getElementById('pivotResultTable'), pvcDisp: pvc ? getComputedStyle(pvc).display : null, ths: document.querySelectorAll('#tableHeader th[data-colname]').length,
      shownTh: Array.prototype.filter.call(document.querySelectorAll('#tableHeader th[data-colname]'), function (t) { return t.style.display !== 'none'; }).length,
      rows: rows().map(function (r) { return [r.text, r.off, r.why]; }), sel: selIdx(), ae: document.activeElement ? document.activeElement.id : null, mode: modeOf() };
    await enter();
    R.info.post = { mode: modeOf(), box: !!box(), ae: document.activeElement ? document.activeElement.id : null };
    R.chk.pickMode = !!box() && modeOf() === 'pick';
    var t = texts();
    R.info.pick = rows().map(function (r) { return [r.text, r.off, r.why, r.pill]; });
    R.chk.pickOrder = t.slice(0, 7).join(',') === '#,V_ID,V_NAME,V_AMOUNT,V_DATE,V_LINK,V_STATUS';
    var rs = rows();
    R.chk.pickFreezeOff = rs.length >= 7 && !rs[1].off && !rs[4].off && rs[5].off && rs[5].why === 'past the first 5' && rs[6].off;
    // pick V_NAME (the 3rd shown column): # -> V_ID -> V_NAME
    key('ArrowDown', { target: input() }); key('ArrowDown', { target: input() }); await sleep(20);
    R.info.sel = selIdx();
    await enter();
    R.chk.pickFreezeRuns = !box() && A().frozen() === 3;
    var froze = A().frozen() === 3;
    await open('freeze up'); await enter();
    rs = rows();
    R.info.pick2 = rs.slice(0, 4).map(function (r) { return [r.text, r.off, r.pill]; });
    R.chk.pickFrozenPill = rs.length >= 3 && rs[0].off && rs[1].off && rs[2].off && rs[2].pill === 'frozen up to here' && rs[1].pill === 'frozen' && !rs[3].off;
    var un = row('Unfreeze columns', 'Or');
    R.chk.unfreezeOr = !!un && !un.off;
    await pickRow('Unfreeze columns', 'Or'); await enter();
    R.chk.unfreezeRuns = froze && !box() && A().frozen() === 0;   // (frozen first, then not)
    // sort through the picker
    await open('sort asc'); await enter();
    type('v_am'); await sleep(40);
    await enter();
    R.chk.sortRuns = !box() && A().sortDir('V_AMOUNT') === 'asc';
    // hide through the picker, then show all from the column's own list
    await open('hide this'); await enter();
    type('v_sta'); await sleep(40); await enter();
    await sleep(100);
    var hid = fth('V_STATUS').style.display === 'none';
    R.chk.hideRuns = !box() && hid;
    await open('v_name');
    await pickRow('V_NAME', 'Columns'); await enter();
    R.chk.colMode = !!box() && modeOf() === 'col';
    t = texts();
    R.info.col = t;
    R.chk.colItems = t.indexOf('Sort ascending') >= 0 && t.indexOf('Hide this column') >= 0 && t.indexOf('Move column: Left') >= 0 && t.indexOf('Show column(s): Show all columns') >= 0 && t.indexOf('Clear all customizations...') >= 0;   // (colmenu round 33: the Reset list became one item)
    await pickRow('Show column(s): Show all columns'); await enter();
    await sleep(100);
    R.chk.colRun = hid && !box() && fth('V_STATUS').style.display !== 'none';   // (hidden first, then shown again)
    // Backspace on an empty box steps back
    await open('v_name'); await pickRow('V_NAME', 'Columns'); await enter();
    key('Backspace', { target: input() }); await sleep(30);
    R.chk.backspaceBack = modeOf() === 'root';
    // a theme, the Settings panel's own select
    type('theme'); await sleep(40);
    await pickRow('Theme...', 'Actions'); await enter();
    // (2026-11-15) theme-dark-blue is labelled Cyanotype since 2026-11-07 (catch-up commit e65935d; the id stays): the rows are sought by the new label
    R.chk.themePick = !!box() && modeOf() === 'theme' && !!row('Cyanotype') && !!row('Default Light');
    await pickRow('Cyanotype'); await enter();
    R.chk.themeRuns = await until(function () { return document.body.classList.contains('theme-dark-blue'); }, 2000);
  };
  // ---------------------------------------------------------------- pwidth (2026-10-22, colmenu round 33)
  // Fit columns to the page from the box (the width module's own fit: shares of the page, no sideways scroll); every
  // column row's act one the header menu still offers on some column, and every width act an entry or an exemption;
  // Reset this column's width through "Which column?". This harness lifts #results-wrapper apart from the flat table
  // (and hides the table), and the width module fits a flat table only inside it: the scenario puts the table back in.
  S.pwidth = async function () {
    await boot(); await ready();
    var W = window.Penumbra.colWidths, H = window.Penumbra.colWidthsHost;
    var tbl = document.getElementById('resultsTable'), wrap = document.getElementById('results-wrapper');
    if (tbl && wrap && !tbl.closest('#results-wrapper')) { tbl.parentNode.insertBefore(wrap, tbl); wrap.appendChild(tbl); }
    $('#resultsTable').parents().filter(function () { return $(this).css('display') === 'none'; }).show(); $('#resultsTable').show();
    await sleep(300);
    var hs = pal('headers')(), names = ['V_ID', 'V_NAME', 'V_AMOUNT', 'V_DATE', 'V_LINK', 'V_STATUS', '#'];
    R.info.pre = { hs: hs, inWrap: !!(fth('V_NAME') && fth('V_NAME').closest('#results-wrapper')), canFit: !!(W && W.canFit && W.canFit(fth('V_NAME'))),
      wrapW: wrap ? Math.round(wrap.getBoundingClientRect().width) : null, user: (H && H.state) ? JSON.stringify(H.state().user) : null };
    // every column row's act is offered on some column; every act of the menus an entry or a recorded exemption
    var offered = {};
    names.forEach(function (n) { var t = fth(n); if (t) pal('menuActs')(t).forEach(function (a) { offered[a] = 1; }); });
    // (2026-10-24, dictstat) a column row this page does not have (its needs() false: What this column means... on a report
    // with no dictionary, as here) is no dead row
    var gone = pal('registry')().filter(function (e) { return e.pick === 'column' && !e.needs; }).map(function (e) { return e.act; });
    var cacts = pal('columnActs')(), dead = cacts.filter(function (a) { return !offered[a] && gone.indexOf(a) < 0; });
    var missing = Object.keys(offered).filter(function (a) { return cacts.indexOf(a) < 0 && !((P() && P().exempt) ? P().exempt(a) : false); });
    R.info.dead = dead; R.info.missing = missing; R.info.offered = Object.keys(offered).filter(function (a) { return !/^(swap|show|copy)-\d+$/.test(a); });
    R.chk.noDeadColRows = cacts.length >= 10 && dead.length === 0;
    R.chk.widthCoverage = !!offered.fitPage && !!offered.resetWidth && !!offered.fitAll && missing.length === 0;
    // Fit columns to the page
    await open('fit to page');
    var fr = row('Fit all column widths to page');   // (Actions, or Top match when it ranks first)
    R.info.fitRows = rows().slice(0, 4).map(function (r) { return [r.section, r.text, r.off, r.why]; });
    R.chk.fitPageRow = !!fr && !fr.off;
    var picked = !!fr && !fr.off && await pickRow('Fit all column widths to page');
    if (picked) { await enter(); }
    await sleep(600);
    var u = (H && H.state) ? H.state().user : {}, shares = Object.keys(u).filter(function (k) { return /%$/.test(String(u[k])); });
    var shown = hs.filter(function (n) { return n !== '#'; }).length;
    R.info.fit = { picked: picked, box: !!box(), shares: shares.map(function (k) { return k + ' ' + u[k]; }), shown: shown, scroll: wrap ? wrap.scrollWidth : null, client: wrap ? wrap.clientWidth : null, toast: (window.__toasts || []).slice(-1)[0] || '' };
    R.chk.fitPageRuns = picked && !box() && shown >= 5 && shares.length === shown && !!wrap && wrap.clientWidth > 300 && wrap.scrollWidth <= wrap.clientWidth + 1
      && /fitted to the page/.test((window.__toasts || []).slice(-1)[0] || '');
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    // Reset this column's width: the shown columns with the menu's own reason, then one column back
    await open("reset this column's width");
    var rr = row("Reset this column's width...");
    R.info.resetRow = rr ? [rr.section, rr.text, rr.off, rr.why] : null;
    var pk = !!rr && !rr.off && await pickRow("Reset this column's width...");
    if (pk) { await enter(); }
    var list = rows().map(function (r) { return [r.text, r.off, r.why]; }), by = {};
    list.forEach(function (x) { by[x[0]] = x; });
    R.info.resetPick = { mode: modeOf(), list: list };
    R.chk.resetWidthPick = pk && modeOf() === 'pick' && !!by.V_NAME && !by.V_NAME[1] && !!by['#'] && by['#'][1] && !!by['#'][2];
    if (pk) { type('v_name'); await sleep(60); await enter(); await sleep(500); }
    var u2 = (H && H.state) ? H.state().user : {}, left = Object.keys(u2).filter(function (k) { return /%$/.test(String(u2[k])); });
    R.info.after = JSON.stringify(u2);
    R.chk.resetWidthRuns = !!R.chk.fitPageRuns && !!R.chk.resetWidthPick && !box() && u2.V_NAME === undefined && left.length === shown - 1;
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
  };
  // ---------------------------------------------------------------- pcmplink (2026-10-23, lnk40; the user: "copy evergreen link is not in the command palette")
  // The comparison banner's Copy evergreen link as a row: greyed with the banner's own rule while the banner does not
  // show the button (a comparison with live data against a server snapshot), available when it does, and picking it
  // clicks the button. This harness has no Snapshots button and no comparison banner: the scenario puts a stand-in of each.
  S.pcmplink = async function () {
    await boot(); await ready();
    if (!document.getElementById('snapshotBtn')) { var sb = document.createElement('button'); sb.id = 'snapshotBtn'; sb.type = 'button'; sb.textContent = 'Snapshots'; document.body.appendChild(sb); }
    var dock = document.getElementById('snapAnalysisDock');
    if (!dock) { dock = document.createElement('div'); dock.id = 'snapAnalysisDock'; document.body.appendChild(dock); }
    var ev = document.createElement('button'); ev.type = 'button'; ev.className = 'snap-banner-link-evergreen'; ev.style.display = 'none'; ev.textContent = 'Copy evergreen link';
    // the page's own handler is a jQuery one delegated on the document (main.js), and the palette clicks through jQuery's
    // trigger: counted the same way (a native listener on the button does not see that click here)
    var clicks = 0, onEver = function () { clicks++; }; if (window.jQuery) window.jQuery(document).on('click', '.snap-banner-link-evergreen', onEver);
    dock.appendChild(ev);
    var LABEL = 'Copy an evergreen link to this comparison';
    await open('copy evergreen link');
    var r0 = row(LABEL);
    R.info.off = r0 ? [r0.section, r0.off, r0.why] : rows().slice(0, 4).map(function (r) { return [r.section, r.text]; });
    R.chk.everOff = !!r0 && !!r0.off && /server snapshot/.test(String(r0.why || ''));
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    ev.style.display = '';
    await open('copy evergreen link');
    var r1 = row(LABEL);
    R.info.on = r1 ? [r1.section, r1.off, r1.why] : null;
    R.chk.everOn = !!r1 && !r1.off;
    var picked = !!r1 && !r1.off && await pickRow(LABEL);
    R.info.picked = picked; R.info.sel = selRow().text || null;
    if (picked) { await enter(); }
    await sleep(200);
    R.info.clicks = clicks;
    R.chk.everRuns = picked && clicks === 1 && !box();
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    if (window.jQuery) window.jQuery(document).off('click', '.snap-banner-link-evergreen', onEver);
    ev.remove();
  };
  // ---------------------------------------------------------------- pdictcol (2026-10-24, dictstat; the user: "now that we have data
  // dictionaries should we add an entry to show column definition if one exists?") What this column means... as a "Which column?" row:
  // greyed with the Data dictionary row's reason on a report without a dictionary (the module there, no block: has() false); with
  // one (stand-ins: this harness loads no dictionary), the picker offers the column it names and greys the rest with the reason;
  // picking one runs the header menu's own item (the dialog opened at the entry's name).
  S.pdictcol = async function () {
    await boot(); await ready();
    var LABEL = 'What this column means...';
    var realD = window.PenumbraDict, realOpen = window.Penumbra.openDataDictionary, opened = [];
    window.PenumbraDict = { has: function () { return false; }, current: function () { return null; }, entryFor: function () { return null; } };
    try {
      await open('what this column means');
      var r0 = row(LABEL);
      R.info.none = r0 ? [r0.section, r0.off, r0.why] : rows().slice(0, 4).map(function (x) { return [x.section, x.text]; });
      R.chk.aboutGreyed = !!r0 && !!r0.off && r0.why === 'This report has no data dictionary';
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
    } finally {
      if (realD === undefined) { delete window.PenumbraDict; } else { window.PenumbraDict = realD; }
    }
    window.PenumbraDict = { has: function () { return true; }, current: function () { return null; },
      entryFor: function (c) { return String(c) === 'V_AMOUNT' ? { name: 'Amount paid', key: 'AMOUNT PAID', text: 'What was paid.', source: '', draft: false, avoid: false } : null; } };
    window.Penumbra.openDataDictionary = function (f) { opened.push(f); };
    try {
      await open('column meaning');
      var r = row(LABEL);
      R.info.row = r ? [r.section, r.off, r.why] : rows().slice(0, 6).map(function (x) { return [x.section, x.text]; });
      R.chk.aboutRow = !!r && !r.off;
      var picked = !!r && !r.off && await pickRow(LABEL);
      if (picked) { await enter(); }
      var rs = rows(), by = {};
      rs.forEach(function (x) { by[x.text] = x; });
      R.info.pick = rs.slice(0, 8).map(function (x) { return [x.text, x.off, x.why]; });
      R.chk.aboutPick = picked && modeOf() === 'pick' && !!by.V_AMOUNT && !by.V_AMOUNT.off && !!by.V_NAME && !!by.V_NAME.off
        && by.V_NAME.why === "no entry in the report's data dictionary";
      type('v_am'); await sleep(40);
      await enter();
      await sleep(150);
      R.info.opened = opened.slice();
      R.chk.aboutRuns = JSON.stringify(opened) === JSON.stringify(['Amount paid']) && !box();
    } finally {
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
      if (realD === undefined) { delete window.PenumbraDict; } else { window.PenumbraDict = realD; }
      window.Penumbra.openDataDictionary = realOpen;
    }
  };
  // ---------------------------------------------------------------- phlcol (2026-10-24, hlhead) the header menu's Highlight... as a
  // "Which column?" row: available; the picker greys the row numbers; picking a column opens that column's highlight
  // rules on their own (the popover's Highlight section alone)
  // (2026-10-27, fltmenu; the user: "Highlight is a redundant card that is already inside 'Column options...'") no Highlight...
  // row (the header menu has no such item); the word finds Column options..., where the rules are
  S.phlcol = async function () {
    await boot(); await ready();
    await open('highlight');
    var r = row('Highlight...'), o = row('Column options...');
    R.info.rows = rows().slice(0, 8).map(function (x) { return [x.section, x.text, x.off]; });
    R.chk.hlGone = !r && rows().length > 0;
    R.chk.hlFindsOptions = !!o && !o.off;
    key('Escape', { target: input() }); await sleep(30);
    // (2026-11-02, cfsplit) ...and its Filter's Split by ; (a list column's): "split" finds Column options... too
    await open('split');
    var so = row('Column options...');
    R.info.splitRows = rows().slice(0, 8).map(function (x) { return [x.section, x.text, x.off]; });
    R.chk.splitFindsOptions = !!so && !so.off;
    key('Escape', { target: input() }); await sleep(30);
  };
  // ---------------------------------------------------------------- pnestgb (2026-10-25, nestgb; the user: "@@JSON column names
  // shouldn't appear in the command palette's group by, but the nested columns should (just like in group mode UI)") H_JSON
  // shown: the Group by rows a typed "group by" finds hold none for H_JSON and one set per column of its tables, "group by
  // sub_name" leading and opening the Group dialog with SUB_NAME chosen (Apply unpressed); Group by this column...'s "Which
  // column?" lists no H_JSON row, its tables' columns under Nested table columns (V_STATUS still a row: a guard); the typed
  // letters' best match among them is the one Enter takes (amt: SUB_AMT over V_AMOUNT); Enter on SUB_NAME groups by it.
  // (the review) a hidden nested-table column's columns have Group by rows too (the dialog lists them; H_TEXT here, its
  // tables from row 7), never a pick row (the pick lists the shown columns); a column named in digits (the picker's own
  // list throws then) leaves the box working (pnDigitSafe, a guard).
  S.pnestgb = async function () {
    await boot(); await ready();
    var l = A().layout();
    l.cols.forEach(function (c) { if (c.colName === 'H_JSON') c.visible = true; });
    A().applyLayout(l);
    await sleep(500);
    // (2026-10-25, nestcopy, the review) the box reads the nested tables' columns from the rows' data: nothing is drawn - H_TEXT,
    // hidden, keeps its empty (lazy) cells while the box lists its rows (the Copy distinct values ones among them); a guard
    function lazyCells(name) {
      var t = document.querySelector('#tableHeader th[data-colname="' + name + '"]'), id = t ? t.getAttribute('data-column') : null;
      var tds = id === null ? [] : document.querySelectorAll('#resultsTable tbody td[data-column="' + id + '"]');
      return { lazy: Array.prototype.filter.call(tds, function (td) { return td.hasAttribute('data-pnb-lazy'); }).length,
        drawn: Array.prototype.filter.call(tds, function (td) { return !!td.querySelector('.raw-json-data'); }).length };
    }
    var lz0 = lazyCells('H_TEXT');
    var LABEL = 'Group by this column...', gl = document.getElementById('groupingLightbox');
    await open('group by h_json'); await sleep(250);
    var lz1 = lazyCells('H_TEXT');
    R.info.noDraw = [lz0, lz1];
    R.chk.pnCopyNoDraw = lz0.lazy > 0 && lz0.drawn === 0 && lz1.lazy === lz0.lazy && lz1.drawn === 0;
    R.info.combos = texts().slice(0, 12);
    R.chk.pnComboNoParent = rows().length > 0 && !rows().some(function (r) { return /^Group by H_JSON\b/.test(r.text); });
    R.chk.pnComboNested = ['SUB_ID', 'SUB_AMT', 'SUB_NAME'].every(function (s) { var r = row('Group by ' + s); return !!r && !r.off; });
    // a hidden nested-table column's columns (H_TEXT: NOTE_KIND, NOTE_DAYS), as the Group dialog lists them
    await open('group by note_kind'); await sleep(250);
    var rk = row('Group by NOTE_KIND');
    R.info.hidden = [texts().slice(0, 5), rk ? rk.sub : null];
    R.chk.pnComboHidden = !!rk && !rk.off && /H_TEXT/.test(rk.sub || '') && !rows().some(function (r) { return /^Group by H_TEXT\b/.test(r.text); });
    // (guard) a column named in digits: the box still lists what "group by" finds; (2026-10-25, digitcol) and the nested
    // tables' columns too - jQuery's number no longer makes the grouping picker's list throw (pnDigitNested; before: none)
    $(document.querySelector('#tableHeader th[data-colname="V_ID"]')).data('colname', 2021);
    var dOk = false, dNest = false;
    try {
      await open('group by v_st'); await sleep(250); dOk = !!row('Group by V_STATUS') && !!box();
      await open('group by h_json'); await sleep(250);
      dNest = ['SUB_ID', 'SUB_AMT', 'SUB_NAME'].every(function (s) { var r = row('Group by ' + s); return !!r && !r.off; });
    } catch (eD) { R.info.digit = String(eD); }
    $(document.querySelector('#tableHeader th[data-colname="V_ID"]')).removeData('colname');
    R.chk.pnDigitSafe = dOk;
    R.chk.pnDigitNested = dNest;
    // (guard; digitcol) the grouping picker's list throwing for any reason (a stub): the box still lists what "group by" finds
    var sbB = window._penumbraSearchBuilder, sbGet = sbB && sbB.getAvailableColumns, tOk = false;
    if (sbB) { sbB.getAvailableColumns = function () { throw new Error('the grouping list threw (stub)'); }; }
    try { await open('group by v_st'); await sleep(250); tOk = !!sbB && !!row('Group by V_STATUS') && !!box(); } catch (eT) { R.info.listThrows = String(eT); }
    finally { if (sbB) { sbB.getAvailableColumns = sbGet; } }
    R.chk.pnListThrows = tOk;
    // (guard; the second review) a pivot view: no column has Group by rows there (the box reads no headers), so no nested
    // table's columns either
    var pm = window.Penumbra && window.Penumbra.pivotMenu, pmOn = pm ? pm.on : null, pvRows = null;
    if (pm) {
      pm.on = function () { return true; };
      try { await open('group by sub'); await sleep(250); pvRows = texts(); } finally { pm.on = pmOn; }
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
    }
    R.info.pivot = pvRows ? pvRows.slice(0, 6) : null;
    R.chk.pnPivotNone = !!pvRows && !pvRows.some(function (t) { return /^Group by SUB_/.test(t); });
    await open('group by sub_name'); await sleep(350);
    var top = rows()[0];
    R.info.top = top ? [top.section, top.text, top.off, selIdx()] : null;
    var topOk = !!top && top.section === 'Top match' && top.text.indexOf('Group by SUB_NAME') === 0 && !top.off && selIdx() === 0;
    if (topOk) { await enter(); await sleep(600); }
    var selv = document.querySelector('#groupingColumnSelector .pcs-selected');
    R.info.dialog = [gl ? gl.style.display : null, selv ? selv.getAttribute('data-value') : null, document.body.classList.contains('group-mode-active')];
    R.chk.pnComboTop = topOk && !!gl && gl.style.display !== 'none' && !!selv && selv.getAttribute('data-value') === 'SUB_NAME' && !document.body.classList.contains('group-mode-active');
    if (gl) gl.style.display = 'none';
    // "Which column?"
    await open('group by this'); await sleep(120);
    var r0 = row(LABEL), picked = !!r0 && !r0.off && await pickRow(LABEL);
    if (picked) { await enter(); }
    await sleep(120);
    var rs = rows(), by = {};
    rs.forEach(function (x) { by[x.text + '|' + x.section] = x; });
    R.info.pick = rs.map(function (x) { return [x.section, x.text, x.off]; }).slice(0, 16);
    var inPick = picked && modeOf() === 'pick';
    R.chk.pnPickNoParent = inPick && rs.length > 3 && !rs.some(function (x) { return x.text === 'H_JSON'; });
    R.chk.pnPickNested = inPick && ['SUB_ID', 'SUB_AMT', 'SUB_NAME'].every(function (s) { var x = by[s + '|Nested table columns']; return !!x && !x.off; })
      && !by['NOTE_KIND|Nested table columns'];   // (a hidden column's: not in the pick, which lists the shown columns)
    R.chk.pnPickPlain = inPick && !!by['V_STATUS|Shown columns'] && !by['V_STATUS|Shown columns'].off;
    // the typed letters' best match: SUB_AMT (a run of the letters) over V_AMOUNT (scattered)
    if (inPick) { type('amt'); await sleep(80); }
    R.info.amt = [selRow().text, selRow().section, texts().slice(0, 6)];
    R.chk.pnPickPre = inPick && selRow().text === 'SUB_AMT' && selRow().section === 'Nested table columns';
    if (inPick) { type('sub_n'); await sleep(80); }
    var onName = inPick && selRow().text === 'SUB_NAME';
    if (onName) { await enter(); }
    var g = onName && await until(function () { return document.body.classList.contains('group-mode-active') && !!A() && A().groupingColumn() === 'SUB_NAME'; }, 15000);
    R.info.runs = [onName, !!g, !!box(), A() && A().groupingColumn()];
    R.chk.pnPickRuns = !!g && !box();
    if (g) { A().ungroup(); await until(function () { return !document.body.classList.contains('group-mode-active'); }, 15000); }
    // (2026-10-25, nestcopy; the user: "this process should be repeated for the copy distinct values") the Copy distinct values
    // rows: none for H_JSON, one per column of its tables (named as Copy names them: H_JSON-SUB_NAME), a hidden one's too
    // (H_TEXT); Enter opens Copy on that option; a plain column keeps its row (pnCopyPlain, a guard)
    await open('copy distinct h_json'); await sleep(250);
    R.info.copyRows = texts().slice(0, 10);
    R.chk.pnCopyNoParent = rows().length > 0 && !rows().some(function (r) { return r.text === 'Copy distinct values of H_JSON...'; });
    R.chk.pnCopyNested = ['SUB_ID', 'SUB_AMT', 'SUB_NAME'].every(function (s) { var r = row('Copy distinct values of H_JSON-' + s + '...'); return !!r && !r.off; });
    await open('copy distinct note_kind'); await sleep(250);
    var rh = row('Copy distinct values of H_TEXT-NOTE_KIND...');
    R.info.copyHidden = rh ? [rh.text, rh.sub] : texts().slice(0, 5);
    R.chk.pnCopyHidden = !!rh && !rh.off && /H_TEXT/.test(rh.sub || '');
    await open('copy distinct v_name'); await sleep(250);
    var rp = row('Copy distinct values of V_NAME...');
    R.chk.pnCopyPlain = !!rp && !rp.off;
    await open('copy distinct h_json-sub_name'); await sleep(300);
    var cpicked = await pickRow('Copy distinct values of H_JSON-SUB_NAME...');
    if (cpicked) { await enter(); await sleep(700); }
    R.info.copyRun = [cpicked, $('#copyActionsLightbox').is(':visible'), $('#copyColumnSelector').val(), !!box()];
    R.chk.pnCopyRuns = cpicked && !box() && $('#copyActionsLightbox').is(':visible') && $('input[name="copyFormat"][value="single_col"]').is(':checked')
      && $('#copyColumnSelector').val() === 'H_JSON-SUB_NAME';
    $('#copyActionsLightbox').hide();
    // (the review, v2) the report hides Clipboard (body.restrict-clipboard, as its View Option does): every Copy distinct values
    // row off - the nested tables' and a plain column's alike - as the toolbar's Copy is
    var rcn = null, rcp = null;
    document.body.classList.add('restrict-clipboard');
    try {
      await open('copy distinct h_json-sub_name'); await sleep(250);
      rcn = row('Copy distinct values of H_JSON-SUB_NAME...');
      await open('copy distinct v_name'); await sleep(250);
      rcp = row('Copy distinct values of V_NAME...');
    } finally { document.body.classList.remove('restrict-clipboard'); }
    R.info.clipOff = [rcn ? [rcn.off, rcn.why] : null, rcp ? [rcp.off, rcp.why] : null];
    R.chk.pnCopyClipOff = !!rcn && !!rcn.off && !!rcp && !!rcp.off;
    // (the review, v3) a nested-table column whose tables start further down than the header menu's and Copy's readings
    // (stand-ins: neither names it): its own Copy distinct values row is off, as the menu leaves the item out
    var aS = A(), nfW = aS && aS.nestedFields, cpW = aS && aS.nestedCopyPlan, rsp = null;
    if (aS) { aS.nestedFields = function (c) { return String(c) === 'H_JSON' ? null : nfW.apply(this, arguments); }; aS.nestedCopyPlan = function () { return []; }; }
    try { await open('copy distinct h_json'); await sleep(250); rsp = row('Copy distinct values of H_JSON...'); }
    finally { if (aS) { aS.nestedFields = nfW; aS.nestedCopyPlan = cpW; } }
    R.info.sparse = rsp ? [rsp.text, rsp.off, rsp.why] : texts().slice(0, 5);
    R.chk.pnCopySparse = !!rsp && !!rsp.off;
    // (2026-10-25, neststats, the review) the box never works out a nested column's Column stats (a list of facts, as the column's
    // own): a column pick (Hide this column...) walks every shown column's menu, H_JSON's Nested columns lists among them
    var aV = A(), nvW = aV && aV.nestedValues, nvCalls = 0, hidePicked = false;
    if (aV && nvW) { aV.nestedValues = function () { nvCalls++; return nvW.apply(this, arguments); }; }
    try {
      await open('hide this column'); await sleep(150);
      var rH = row('Hide this column...');
      hidePicked = !!rH && !rH.off && await pickRow('Hide this column...');
      if (hidePicked) { await enter(); await sleep(250); type('h_js'); await sleep(250); }
    } finally { if (aV && nvW) { aV.nestedValues = nvW; } }
    R.info.statsWork = { picked: hidePicked, mode: modeOf(), calls: nvCalls };
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    R.chk.pnStatsNoWork = !!nvW && hidePicked && nvCalls === 0;
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
  };
  // ---------------------------------------------------------------- pview
  S.pview = async function () {
    await boot();
    await ready();   // (false on the control: no module)
    penumbra_vars.isAdmin = false; penumbra_vars.isGlobalAdmin = false;
    await open('sav');
    R.chk.saveHidden = !row('Save');
    type('save'); await sleep(40);
    var sv = row('Save');
    R.info.save = sv;
    R.chk.saveGreyExact = !!sv && sv.off && sv.why === 'you can view this report, not edit it';
    type('version'); await sleep(40);
    R.chk.vhHidden = !row('Version history');
    type('admin controls'); await sleep(40);
    R.chk.consoleHidden = !row('Show or hide the admin controls');
    key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
    await open('save');
    sv = row('Save');
    R.info.editor = sv;
    R.chk.editorSave = !!sv && !sv.off;
    type('version'); await sleep(40);
    R.chk.editorVh = !!row('Version history');
    key('Escape', { target: input() });
  };
  // ---------------------------------------------------------------- prow
  S.prow = async function () {
    await boot();
    await ready();   // (false on the control: no module)
    if (!(await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 5000))) throw new Error('no cell selection module');
    // (2026-11-24, cselhint) no cell clicked yet: Sum this column is there, greyed, its reason teaching the drag
    await open('sum this column');
    var sumIdle = row('Sum this column');
    R.info.sumIdle = sumIdle && [sumIdle.off, sumIdle.sub, texts().slice(0, 4)];
    R.chk.sumColIdleGrey = !!sumIdle && !!sumIdle.off;
    key('Escape', { target: input() }); await sleep(30);
    await open('');
    R.chk.noRowItemsIdle = !rows().some(function (r) { return /^(Filter to|Copy this value|Exclude)/.test(r.text); });
    key('Escape', { target: input() }); await sleep(30);
    var th = fth('V_NAME'), td = document.querySelector('#resultsTable tbody tr td[data-column="' + th.getAttribute('data-column') + '"]');
    var val = td.textContent.trim();
    var act = window.Penumbra.cellSel.activate(td);
    await sleep(50);
    await open('');
    R.info.rowsIdle = texts().slice(0, 10); R.info.act = act; R.info.val = val;
    var fr = row('Filter to "' + val + '"', 'For this report');
    R.chk.rowItems = act && !!fr && !!row('Copy this value', 'For this report') && /row \d+, V_NAME/.test(fr.sub);
    // (2026-10-27, copymenu) Copy this row beside Copy this value: the row's own copy, from the selected cell
    var crw = row('Copy this row', 'For this report');
    R.chk.rowCopyRow = act && !!crw && !crw.off && /row \d+, V_NAME/.test(crw.sub);
    var picked = await pickRow('Filter to "' + val + '"');
    R.info.picked = [picked, selIdx(), selRow() ? selRow().text : null, document.activeElement ? document.activeElement.id : null, modeOf()];
    var prevented = key('Enter', { target: input() });
    R.info.enter = [prevented, modeOf(), !!box(), selIdx()];
    await sleep(80);
    await sleep(900);   // the search runs after the filter box is written (the colmenu suite waits as long)
    var q = document.getElementById('tableSearch').value;
    R.info.q = q; R.info.toasts = window.__toasts.slice(0, 3); R.info.boxAfter = !!box();
    R.chk.rowFilterRuns = !box() && q === 'V_NAME = /^(?:' + val + ')$/';
    // (2026-10-27, copymenu 2) the For SQL row went with the menu's item (the user took For SQL out)
    await open('for sql'); await sleep(200);
    R.info.noSql = texts().slice(0, 6);
    R.chk.rowNoSql = !row('Copy distinct values for SQL...');
    key('Escape', { target: input() }); await sleep(30);
    // (2026-10-27, fltmenu) a number cell's At least / At most, rows of their own from the selected cell (the menu's Filter list)
    var tha = fth('V_AMOUNT'), tda = tha ? document.querySelector('#resultsTable tbody tr:not(.search-hidden) td[data-column="' + tha.getAttribute('data-column') + '"]') : null;
    var acta = !!tda && window.Penumbra.cellSel.activate(tda);
    await sleep(50);
    await open('');
    var al = row('At least ', 'For this report'), am = row('At most ', 'For this report');
    R.info.bounds = { al: al && al.text, am: am && am.text, sub: al && al.sub };
    R.chk.rowBounds = acta && !!al && !!am && !al.off && /row \d+, V_AMOUNT/.test(al.sub);
    key('Escape', { target: input() }); await sleep(30);
    // (2026-10-30, selflt) the selected cell one of several selected: the selection's rows (the header menu's), named by it,
    // the cell's own Filter to / Copy this value gone; the picked one filters by every value (two names, a status)
    // (this harness keeps #resultsTable display:none, and a block takes only DRAWN cells: shown for this check alone)
    var rtS = document.getElementById('resultsTable'), rtStyle = rtS.getAttribute('style');
    var ts = document.getElementById('tableSearch'); ts.value = ''; $(ts).trigger('input');
    await sleep(1200);
    rtS.style.display = '';
    var CS2 = window.Penumbra.cellSel, thn = fth('V_NAME'), ths = fth('V_STATUS');
    var vis = Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && !!tr.querySelector('td[data-column]'); });
    function cIn(tr, th) { return (tr && th) ? tr.querySelector('td[data-column="' + th.getAttribute('data-column') + '"]') : null; }
    var s1 = cIn(vis[0], thn), s2 = null, s3 = cIn(vis[0], ths);
    for (var i = 1; i < vis.length && !s2; i++) { var cc = cIn(vis[i], thn); if (cc && s1 && cc.textContent.trim() !== s1.textContent.trim()) s2 = cc; }
    var nsel = (CS2 && typeof CS2.select === 'function' && s1 && s2 && s3) ? CS2.select([{ a: s1, b: s1 }, { a: s2, b: s2 }, { a: s3, b: s3 }]) : 0;
    await sleep(50);
    await open('');
    var sf = row('Filter to the selected values', 'For this report'), sx = row('Exclude the selected values', 'For this report'), sc = row('Copy the selected cells', 'For this report');
    R.info.sel = { n: nsel, cells: [!!s1, !!s2, !!s3, vis.length], sf: sf && [sf.text, sf.sub], sx: !!sx, sc: !!sc, own: texts().filter(function (t) { return /^Filter to "|^Copy this value/.test(t); }).slice(0, 3) };
    R.chk.rowSel = nsel === 3 && !!sf && !!sx && !!sc && !sf.off && sf.sub === 'the 3 selected cells' && !row('Copy this value', 'For this report') && !texts().some(function (t) { return /^Filter to "/.test(t); });
    var pickedSel = await pickRow('Filter to the selected values', 'For this report');
    key('Enter', { target: input() });
    await sleep(1000);
    var qs = ts.value;
    R.info.selRun = { picked: pickedSel, q: qs };
    R.chk.rowSelRuns = pickedSel && /V_NAME = \/\^\(\?:[^)]*\|[^)]*\)\$\//.test(qs) && /V_STATUS = \/\^\(\?:/.test(qs);
    // (2026-12-16, headsel) two whole columns selected (Ctrl+click on their headings), the cell in one of them: the box copies
    // the columns, named by how many rows; "copy whole column" finds Copy whole column..., which asks for one and copies it
    ts.value = ''; $(ts).trigger('input'); await sleep(1200);
    function hpress(th) { ['mousedown', 'mouseup', 'click'].forEach(function (t) { var b = th.getBoundingClientRect(); th.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window, button: 0, buttons: t === 'mousedown' ? 1 : 0, ctrlKey: true, clientX: b.left + 6, clientY: b.top + 6 })); }); }
    var got = [], exec0 = document.execCommand;
    document.execCommand = function (c) {
      if (c !== 'copy') return exec0.apply(document, arguments);
      var dt = new DataTransfer(), ev = new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: dt });
      document.dispatchEvent(ev); if (ev.defaultPrevented) got.push(dt.getData('text/plain')); return ev.defaultPrevented;
    };
    CS2.clear(); hpress(thn); hpress(ths); await sleep(60);
    var wcols = CS2.columns && CS2.columns();
    await open('');
    var cc2 = row('Copy the selected columns', 'For this report'), fs2 = row('Filter to the selected values', 'For this report');
    R.info.selCols = { cols: wcols && [wcols.n, wcols.rows], row: cc2 && [cc2.text, cc2.sub, cc2.off], flt: !!fs2, like: texts().filter(function (t) { return /cop/i.test(t); }).slice(0, 6) };
    R.chk.rowSelCols = !!wcols && wcols.n === 2 && !!cc2 && !cc2.off && cc2.sub === '2 columns, ' + wcols.rows.toLocaleString('en-US') + ' rows' && !fs2;
    var pk2 = await pickRow('Copy the selected columns', 'For this report');
    key('Enter', { target: input() }); await sleep(300);
    var L2 = (got[0] || '').split('\r\n');
    R.info.selColsRun = { picked: pk2, n: got.length, head: L2[0], lines: L2.length };
    R.chk.rowSelColsRuns = pk2 && got.length === 1 && L2[0].split('\t').length === 2 && /V_NAME/.test(L2[0]) && /V_STATUS/.test(L2[0]) && L2.length === wcols.rows + 1;
    CS2.clear(); got = [];
    await open('copy whole column');
    var cw = row('Copy whole column...');
    R.info.whole = { row: cw && [cw.text, cw.off], top: rows()[0] && rows()[0].text };
    R.chk.wholeColTop = !!rows()[0] && rows()[0].text.indexOf('Copy whole column...') === 0;   // three words, yet no question for Ask Jarvis: the row's own name
    var pk3 = await pickRow('Copy whole column...'); await enter(); await sleep(100);
    type('V_STATUS'); await sleep(120); await enter(); await sleep(300);
    var L3 = (got[0] || '').split('\r\n');
    R.info.wholeRun = { picked: pk3, n: got.length, head: L3[0], lines: L3.length, box: !!box() };
    R.chk.wholeColRuns = !!cw && !cw.off && pk3 && got.length === 1 && L3[0] === 'V_STATUS' && L3.length > 10 && !box();
    document.execCommand = exec0;
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    // (2026-11-24, cselhint) a number cell active: "sum" leads with Sum this column, and Enter selects that column's
    // rows on screen (the readout's Sum); "select cells" finds the help row
    ts.value = ''; $(ts).trigger('input'); await sleep(1200);
    var thv = fth('V_AMOUNT'), vis2 = Array.prototype.filter.call(document.querySelectorAll('#resultsTable tbody tr'), function (tr) { return !tr.classList.contains('search-hidden') && tr.style.display !== 'none' && tr.getClientRects().length && !!tr.querySelector('td[data-column]'); });
    var tdv = vis2.length > 1 ? cIn(vis2[1], thv) : null;
    var actv = !!tdv && CS2.activate(tdv);
    await sleep(50);
    await open('sum');
    var sr = row('Sum this column'), top = rows()[0];
    R.info.sumCol = { act: actv, shown: vis2.length, top: top && top.text, off: sr && sr.off, sel: selRow() ? selRow().text : null };
    R.chk.sumColLeads = actv && !!sr && !sr.off && !!selRow() && selRow().text.indexOf('Sum this column') === 0;
    key('Enter', { target: input() }); await sleep(300);
    var stv = CS2.stats(), want = vis2.filter(function (tr) { return !!cIn(tr, thv); }).length;
    R.info.sumColRun = { box: !!box(), count: CS2.count(), want: want, stats: stv, active: CS2.active() === tdv };
    R.chk.sumColRuns = !box() && CS2.count() === want && want > 1 && !!stv && !!stv.sum && CS2.active() === tdv;
    CS2.clear();
    await open('select cells');
    var hr = row('Select cells to add them up');
    R.info.selHelp = hr && [hr.off, hr.sub];
    R.chk.selCellsHelpRow = !!hr && !hr.off;
    key('Escape', { target: input() }); await sleep(30);
    // (2026-11-24, cselmenu) Select this row (Shift+Space): the active cell's row
    if (tdv) { CS2.activate(tdv); await sleep(30); }
    await open('select this row');
    var srw = row('Select this row'), srwSel = !!selRow() && selRow().text.indexOf('Select this row') === 0;
    key('Enter', { target: input() }); await sleep(300);
    var rcs = CS2.cells();
    R.info.selRowRun = { row: srw && [srw.off, srw.sub], lead: srwSel, n: rcs.length, box: !!box() };
    R.chk.selRowRuns = !!srw && !srw.off && srwSel && !box() && rcs.length > 2 && rcs.every(function (c) { return c.parentNode === tdv.parentNode; });
    CS2.clear();
    // (2026-11-24, cselsweep) Sum this column CLICKED: the press on the row dropped the active cell, so it said the column
    // had nothing to add up
    if (tdv) { CS2.activate(tdv); await sleep(30); }
    await open('sum this column'); await sleep(50);
    var opt = Array.prototype.filter.call(box() ? box().querySelectorAll('[role="option"]') : [], function (el) { return el.textContent.indexOf('Sum this column') >= 0; })[0];
    if (opt) {
      opt.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0, buttons: 1 }));
      opt.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, button: 0 }));
      opt.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    }
    await sleep(300);
    R.info.sumClick = { opt: !!opt, count: CS2.count(), want: want, box: !!box(), toasts: window.__toasts.slice(-2) };
    R.chk.sumColClicked = !!opt && CS2.count() === want && want > 1;
    CS2.clear();
    // (2026-12-05, delsweep D1) opened from a control (a button had the focus, as the status bar's Quick actions or the search
    // box's icon leave it): Select this column and Sum this column put the focus on the active cell, where the keys go on
    // (Delete on the column, the arrows) - it went back to that control
    var zob = document.createElement('button'); zob.type = 'button'; zob.id = 'zzDelsweepOpener'; zob.textContent = 'zz'; document.body.appendChild(zob);
    async function fromButton(q, lead) {
      CS2.clear(); if (tdv) { CS2.activate(tdv); } await sleep(30);
      zob.focus(); await sleep(20);
      var opened = await open(q);
      var lead1 = !!selRow() && selRow().text.indexOf(lead) === 0;
      key('Enter', { target: input() }); await sleep(300);
      var ae = document.activeElement;
      return { opened: opened, lead: lead1, n: CS2.count(), focus: !!CS2.active() && ae === CS2.active(), ae: ae ? ae.tagName + '#' + ae.id : null };
    }
    var fcol = await fromButton('select this column', 'Select this column'), fsum = await fromButton('sum this column', 'Sum this column');
    R.info.colFocus = { col: fcol, sum: fsum, want: want };
    R.chk.colFocusCell = fcol.lead && fsum.lead && fcol.n === want && fsum.n === want && want > 1 && fcol.focus && fsum.focus;
    CS2.clear(); zob.remove();
    if (rtStyle === null) rtS.removeAttribute('style'); else rtS.setAttribute('style', rtStyle);
  };

  // ---------------------------------------------------------------- pshot
  // (round 4) the box left OPEN beside the toolbar in Wolfpack Red (the theme of the user's report
  // of the bug) for the runner's screenshot: it crops the box's and the toolbar's icons of the same
  // ---------------------------------------------------------------- prowone
  // (2026-12-16, hssweep) one whole column selected: the box copies it (it offered that for two or more only: the cell's menu has
  // it as This entire column), beside the cell's own value; a column the report leaves out of copies (Notes: main.js
  // journalNotesSkip, stood in for a column here) has no such row, and stays greyed, with its reason, in Copy whole column...
  S.prowone = async function () {
    await boot();
    await ready();
    if (!(await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 5000))) throw new Error('no cell selection module');
    var P = window.Penumbra, C = P.cellSel, rt = document.getElementById('resultsTable'), st = rt.getAttribute('style'), was = P.journalNotesSkip; rt.style.display = ''; await sleep(60);
    function hpress(th) { ['mousedown', 'mouseup', 'click'].forEach(function (t) { var b = th.getBoundingClientRect(); th.dispatchEvent(new MouseEvent(t, { bubbles: true, cancelable: true, view: window, button: 0, buttons: t === 'mousedown' ? 1 : 0, ctrlKey: true, clientX: b.left + b.width / 2, clientY: b.top + b.height / 2 })); }); }
    var got = [], exec0 = document.execCommand, total = window.__rowsFixture ? window.__rowsFixture.length : 300;
    document.execCommand = function (c) {
      if (c !== 'copy') return exec0.apply(document, arguments);
      var dt = new DataTransfer(), ev = new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: dt });
      document.dispatchEvent(ev); if (ev.defaultPrevented) got.push(dt.getData('text/plain')); return ev.defaultPrevented;
    };
    hpress(fth('V_NAME')); await sleep(60); await open('');
    var r1 = row('Copy the selected column', 'For this report'), own = row('Copy this value', 'For this report');
    R.info.one = { cols: C.columns() && C.columns().n, row: r1 && [r1.text, r1.sub, r1.off], own: !!own };
    R.chk.oneRow = !!r1 && !r1.off && r1.sub === '1 column, ' + total.toLocaleString('en-US') + ' rows' && !!own;
    var pk = await pickRow('Copy the selected column', 'For this report'); key('Enter', { target: input() }); await sleep(300);
    var L = (got[0] || '').split('\r\n'); R.info.run = { picked: pk, n: got.length, head: L[0], lines: L.length };
    R.chk.oneRuns = pk && got.length === 1 && L[0] === 'V_NAME' && L.length === total + 1;
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    // two: the row for several, not this one
    hpress(fth('V_STATUS')); await sleep(60); await open('');
    var two = texts().filter(function (t) { return /^Copy the selected column/.test(t); }); R.info.two = two;
    R.chk.oneNotTwo = two.length === 1 && two[0].indexOf('Copy the selected columns') === 0;
    key('Escape', { target: input() }); await sleep(30);
    // Notes
    C.clear(); var nm = fth('V_NAME').getAttribute('data-column'); P.journalNotesSkip = function (v) { var c = String(v && v.getAttribute ? v.getAttribute('data-column') : v); return c === nm || c === 'V_NAME'; };   // (by id, by heading, by name: a journal column's id is its name)
    hpress(fth('V_NAME')); await sleep(60); await open('');
    var r3 = row('Copy the selected column', 'For this report'); key('Escape', { target: input() }); await sleep(30);
    got = []; await open('copy whole column'); await pickRow('Copy whole column...'); await enter(); await sleep(100); type('V_NAME'); await sleep(150);
    var rn = rows().filter(function (x) { return x.text.indexOf('V_NAME') === 0; })[0]; await enter(); await sleep(250);
    R.info.notes = { row: r3 && r3.text, pick: rn && [rn.text, rn.off, rn.why], copies: got.length };
    R.chk.oneNotes = !r3 && !!rn && !!rn.off && rn.why === 'this report leaves notes out of copies' && got.length === 0;
    P.journalNotesSkip = was; document.execCommand = exec0; C.clear();
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    if (st === null) rt.removeAttribute('style'); else rt.setAttribute('style', st);
  };
  // ---------------------------------------------------------------- gwhole
  // (2026-12-16, hssweep) a grouped view: Copy whole column... names a column, no group - every group's rows, each once, and
  // those the filter keeps where it leaves the first group none (its headings are where Quick actions reads the columns)
  S.gwhole = async function () {
    await boot();
    await ready();
    if (!(await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 5000))) throw new Error('no cell selection module');
    var tabs = function () { return Array.prototype.slice.call(document.querySelectorAll('#groupedResultsContainer .group-content > table')); };
    await until(function () { return tabs().length > 1; }, 8000);
    var total = window.__rowsFixture ? window.__rowsFixture.length : 300, n0 = tabs()[0] ? tabs()[0].tBodies[0].rows.length : 0;
    R.info.tabs = [tabs().length, n0, total];
    R.chk.saneGroups = tabs().length > 2 && n0 > 0 && n0 < total;
    var got = [], exec0 = document.execCommand;
    document.execCommand = function (c) {
      if (c !== 'copy') return exec0.apply(document, arguments);
      var dt = new DataTransfer(), ev = new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: dt });
      document.dispatchEvent(ev); if (ev.defaultPrevented) got.push(dt.getData('text/plain')); return ev.defaultPrevented;
    };
    async function whole() {
      got = []; window.__toasts.length = 0;
      await open('copy whole column');
      var cw = row('Copy whole column...'), pk = await pickRow('Copy whole column...'); await enter(); await sleep(100);
      type('V_ID'); await sleep(120); await enter(); await sleep(400);
      return { ok: !!cw && !cw.off && pk, L: (got[0] || '').split('\r\n'), n: got.length, said: window.__toasts.slice(-1)[0] };
    }
    var a = await whole(), uniq = Object.keys(a.L.slice(1).reduce(function (m, x) { m[x] = 1; return m; }, {})).length;
    R.info.all = { ok: a.ok, n: a.n, lines: a.L.length, head: a.L[0], uniq: uniq, said: a.said };
    R.chk.gwAll = a.ok && a.n === 1 && a.L[0] === 'V_ID' && a.L.length === total + 1 && uniq === total;
    var r0 = tabs()[0] ? Array.prototype.slice.call(tabs()[0].tBodies[0].rows) : []; r0.forEach(function (tr) { tr.classList.add('search-hidden'); });
    var b = await whole(); r0.forEach(function (tr) { tr.classList.remove('search-hidden'); });
    R.info.flt = { n: b.n, lines: b.L.length, said: b.said };
    R.chk.gwFilter = b.ok && b.n === 1 && b.L.length === total - n0 + 1;
    document.execCommand = exec0;
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
  };
  // symbol and compares their ink (a filled blob vs an outlined stroke). The rects ride in info.
  S.pshot = async function () {
    await boot();
    await ready();
    ['theme-dark-blue', 'theme-charcoal-gold', 'theme-light-sepia'].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add('theme-wolfpack'); document.body.setAttribute('data-theme', 'theme-wolfpack');
    var tb = document.getElementById('zzToolbar'); if (tb) { tb.style.cssText = 'position:fixed;left:620px;top:40px;z-index:100200;background:var(--bg-surface,#fff);padding:6px;border:1px solid var(--border-color,#ccc);'; }
    await open('');
    await sleep(200);
    var rect = function (el) { if (!el) return null; var r = el.getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)]; };
    R.info.rects = {};
    ['pivot', 'download', 'group', 'email'].forEach(function (id) {
      var bid = { pivot: 'pivotBtn', download: 'downloadBtn', group: 'groupTableBtn', email: 'emailTableBtn' }[id];
      R.info.rects[id] = { pal: rect(document.querySelector('#pnbPalette .pnb-pal-it[data-id="' + id + '"] .pnb-pal-ic svg')), tb: rect(document.getElementById(bid)) };
    });
    R.info.bg = getComputedStyle(document.querySelector('#pnbPalette .pnb-pal')).backgroundColor;
    R.chk.open = !!box() && rows().length > 0;
  };

  // ---------------------------------------------------------------- pcombo
  // (round 4b) combinations made from the report's columns and saved items: each OPENS the familiar
  // dialog with its choice made and applies nothing (the view preferences apart, which the selects
  // themselves make); eight show, then "Show N more"
  S.pcombo = async function () {
    await boot();
    await ready();
    var gl = document.getElementById('groupingLightbox');
    // Group by X as List: the Group dialog with the column and the layout chosen, Apply unpressed
    await open('group by v_status list');
    var r0 = row('Group by V_STATUS as List');
    R.chk.comboGroupRow = !!r0 && !r0.off;
    await pickRow('Group by V_STATUS as List'); await enter(); await sleep(500);
    var selv = document.querySelector('#groupingColumnSelector .pcs-selected');
    R.info.group = [gl ? gl.style.display : null, selv ? selv.getAttribute('data-value') : null, (document.getElementById('groupLayout') || {}).value, document.body.classList.contains('group-mode-active')];
    R.chk.comboGroupOpens = !!gl && gl.style.display !== 'none' && !!selv && selv.getAttribute('data-value') === 'V_STATUS';
    R.chk.comboGroupLayout = (document.getElementById('groupLayout') || {}).value === 'list';
    R.chk.comboGroupNotApplied = R.chk.comboGroupOpens && !document.body.classList.contains('group-mode-active');   // (the dialog opened, and nothing applied: never vacuous)
    if (gl) gl.style.display = 'none';
    // Pivot by X / Chart X: handed to the page's own openers with the column (the builders are not in
    // this harness: the openers are recorded)
    var calls = [], A0 = A(), op = A0.pivotColumn, oc = A0.chartColumn;
    A0.pivotColumn = function (c) { calls.push('pivot:' + c); return true; };
    A0.chartColumn = function (c) { calls.push('chart:' + c); return true; };
    await open('pivot by v_amount'); await pickRow('Pivot by V_AMOUNT'); await enter(); await sleep(120);
    await open('chart v_date'); await pickRow('Chart V_DATE'); await enter(); await sleep(120);
    A0.pivotColumn = op; A0.chartColumn = oc;
    R.info.calls = calls;
    R.chk.comboPivot = calls.indexOf('pivot:V_AMOUNT') >= 0;
    R.chk.comboChart = calls.indexOf('chart:V_DATE') >= 0 && !(window.Penumbra.pivotMenu && window.Penumbra.pivotMenu.on());
    // Copy distinct values of X...: the Copy dialog on the column, Single Column, nothing copied yet
    await open('copy distinct v_name'); await pickRow('Copy distinct values of V_NAME...'); await enter(); await sleep(500);
    var cl = document.getElementById('copyActionsLightbox'), cs = document.getElementById('copyColumnSelector');
    R.info.copy = [cl ? cl.style.display : null, cs ? cs.value : null, (document.querySelector('input[name="copyFormat"]:checked') || {}).value];
    R.chk.comboCopyOpens = !!cl && cl.style.display !== 'none' && !!cs && cs.value === 'V_NAME' && (document.querySelector('input[name="copyFormat"]:checked') || {}).value === 'single_col';
    if (cl) cl.style.display = 'none';
    // Apply group preset P...: the dialog opens, its chip loads the preset (the column it holds shows), nothing applied
    var PP = window.PenumbraPresets;
    if (PP && PP.save) { PP.save('group', PP.reportId(), 'Zeta', { v: 1, levels: ['V_DATE'], agg: null, sort: 'label|asc', limit: null, startDepth: 0 }); }
    R.info.presets = !!(PP && PP.save);
    await open('apply group preset zeta');
    R.chk.comboPresetRow = !!row('Apply group preset Zeta...');
    await pickRow('Apply group preset Zeta...'); await enter();
    var loaded = await until(function () { var c = document.querySelector('#groupPresetMount .pnb-preset-chip'); return !!(c && /Zeta/.test(c.textContent)); }, 6000);
    await sleep(100);
    selv = document.querySelector('#groupingColumnSelector .pcs-selected');
    R.info.preset = [loaded, selv ? selv.getAttribute('data-value') : null, document.body.classList.contains('group-mode-active'), (document.querySelector('#groupPresetMount .pnb-preset-chip') || {}).textContent];
    R.chk.comboPresetLoads = loaded && !!selv && selv.getAttribute('data-value') === 'V_DATE' && !document.body.classList.contains('group-mode-active');
    if (gl) gl.style.display = 'none';
    // Rows per page / Density: the view preference, as the selects make it
    // (the harness's select offers 25 / 50 / 200 / All / None; index.php's 10 / 100 / 200 / 500 / All / None)
    await open('rows per page 50'); var picked50 = await pickRow('Rows per page: 50'); await enter(); await sleep(400);
    R.info.rows = [picked50, document.getElementById('rowsPerPageSelector').value];
    R.chk.comboRows = picked50 && document.getElementById('rowsPerPageSelector').value === '50';
    await open('density compact'); await pickRow('Density: Compact'); await enter(); await sleep(300);
    R.chk.comboDensity = document.getElementById('spDensitySelector').value === 'compact';
    // the cap: "v_" matches dozens of combinations - eight show, then "Show N more" lifts the cap
    await open('v_');
    var rs = rows().filter(function (r) { return r.section === 'Actions'; }), more = rs.filter(function (r) { return r.more; })[0];
    R.info.cap = [rs.length, more ? more.text : null];
    R.chk.comboCap = rs.length === 9 && !!more && /^Show \d+ more/.test(more.text);
    if (more) { await pickRow(more.text); await enter(); await sleep(100); }
    var rs2 = rows().filter(function (r) { return r.section === 'Actions'; });
    R.info.more = [rs2.length, !!box()];
    R.chk.comboMore = !!box() && rs2.length > 9 && !rs2.some(function (r) { return r.more; });
    key('Escape', { target: input() });
  };

  // ---------------------------------------------------------------- pkeys (round 6)
  // the key from the fields and editors, the platform rule and its labels, the breadcrumb's
  // magnifier, the profile card's row
  // (2026-12-06, mackeys) the page turns its titles once, as it loads (js/penumbra_keys.js): a platform switched in the middle turns
  // the Quick actions controls' here, and Windows gets them back
  var winTitles = null;
  function setPlatform(p) {
    Object.defineProperty(navigator, 'platform', { get: function () { return p; }, configurable: true });
    Object.defineProperty(navigator, 'userAgentData', { get: function () { return { platform: /Mac/.test(p) ? 'macOS' : 'Windows' }; }, configurable: true });
    if (winTitles) { winTitles.forEach(function (x) { x[0].title = x[1]; }); winTitles = null; }
    if (/Mac/.test(p) && window.PenumbraKeys) {
      winTitles = Array.prototype.map.call(document.querySelectorAll('[data-pnb-palette][title]'), function (el) { return [el, el.title]; });
      winTitles.forEach(function (x) { window.PenumbraKeys.dom(x[0]); });
    }
  }
  function ae() { return document.activeElement; }
  async function fromField(el, press) {
    var prevented = press(); var ok = await until(function () { return !!box() && modeOf() === 'root'; }, 3000);
    R.info['from_' + el.id] = [prevented, ok, ae() ? ae().id : null];
    return prevented && ok;
  }
  S.pkeys = async function () {
    await boot(); await ready();
    setPlatform('Win32');
    // 1. the filter box: the key opens, Esc returns the focus and the caret
    var f = document.getElementById('tableSearch'); f.focus(); f.value = 'abc'; f.setSelectionRange(1, 1);
    R.chk.fieldOpens = await fromField(f, function () { return key('k', { ctrl: true, target: f }); });
    key('Escape', { target: input() }); await sleep(40);
    R.chk.fieldFocusBack = R.chk.fieldOpens && ae() === f && f.selectionStart === 1 && f.selectionEnd === 1;
    f.value = '';
    // 2. a textarea, 3. an editable note
    var ta = document.getElementById('zzTa'); ta.focus(); ta.setSelectionRange(3, 3);
    R.chk.taOpens = await fromField(ta, function () { return key('k', { ctrl: true, target: ta }); });
    key('Escape', { target: input() }); await sleep(40);
    R.chk.taFocusBack = R.chk.taOpens && ae() === ta && ta.selectionStart === 3;
    var ce = document.getElementById('zzCe'); ce.focus();
    R.chk.ceOpens = await fromField(ce, function () { return key('k', { ctrl: true, target: ce }); });
    key('Escape', { target: input() }); await sleep(40);
    R.chk.ceFocusBack = R.chk.ceOpens && ae() === ce;
    // 4. a REAL CodeMirror editor (the page's own library): the key from inside it, the cursor kept
    var cm = window.CodeMirror ? window.CodeMirror(document.body, { value: 'select 1\nfrom dual where 1 = 1' }) : null;
    if (cm) { cm.focus(); cm.setCursor({ line: 1, ch: 9 }); }
    var cmIn = cm ? cm.getInputField() : null;
    R.chk.cmOpens = !!cm && cm.hasFocus() && await fromField(cmIn && cmIn.id ? cmIn : { id: 'cm' }, function () { return key('k', { ctrl: true, target: cmIn }); });
    key('Escape', { target: input() }); await sleep(60);
    var cur = cm ? cm.getCursor() : null;
    R.info.cm = [!!cm, cm ? cm.hasFocus() : null, cur, ae() ? ae().tagName : null];
    R.chk.cmCursorBack = R.chk.cmOpens && !!cm && cm.hasFocus() && cur.line === 1 && cur.ch === 9;
    // 5. the platform rule: a Mac takes Cmd+K and never Ctrl+K; Windows takes Ctrl+K and never the Windows key
    setPlatform('MacIntel');
    var pMac = key('k', { ctrl: true, target: document.body }); await sleep(120);
    R.chk.macCtrlIgnored = !pMac && !box();
    var pCmd = key('k', { meta: true, target: document.body }); var okCmd = await until(function () { return !!box() && modeOf() === 'root'; }, 3000);
    R.chk.macCmdOpens = pCmd && okCmd;
    // the labels on a Mac: the "?" sheet's row (as a Mac's menus write it), the card's button and the magnifier's title (in words)
    key('Escape', { target: input() }); await sleep(30);
    window.penumbraToggleShortcutSheet(true); await sleep(50);
    function sheetKbds() { var s = document.getElementById('pnbShortcutsLightbox'); return s ? Array.prototype.map.call(s.querySelectorAll('.pnb-keys-table kbd'), function (k) { return k.textContent; }) : []; }
    var sheetMac = sheetKbds();
    window.penumbraToggleShortcutSheet(false); await sleep(30);
    // (round 10) the card's row became the bar's "Search" button: its title carries the key
    var pbtn = document.getElementById('sbPaletteBtn'), mag = document.getElementById('searchPaletteIcon');
    R.info.labels = [sheetMac.filter(function (k) { return /K$/.test(k); }), pbtn ? pbtn.title : null, mag ? mag.title : null];
    R.chk.labelMac = sheetMac.indexOf('⌘K') >= 0 && sheetMac.indexOf('Ctrl+K') < 0 && !!pbtn && /\(Cmd\+K\)/.test(pbtn.title) && !!mag && /\(Cmd\+K\)/.test(mag.title) && !/Ctrl\+K/.test(mag.title);
    setPlatform('Win32');
    var pMeta = key('k', { meta: true, target: document.body }); await sleep(120);
    R.chk.winMetaIgnored = !pMeta && !box();
    var pCtrl = key('k', { ctrl: true, target: document.body }); var okCtrl = await until(function () { return !!box() && modeOf() === 'root'; }, 3000);
    key('Escape', { target: input() }); await sleep(30);
    window.penumbraToggleShortcutSheet(true); await sleep(50);
    var sheetWin = sheetKbds();
    window.penumbraToggleShortcutSheet(false); await sleep(30);
    R.chk.labelWin = pCtrl && okCtrl && sheetWin.indexOf('Ctrl+K') >= 0 && !!pbtn && /\(Ctrl\+K\)/.test(pbtn.title) && !!mag && /\(Ctrl\+K\)/.test(mag.title);
    // 6. the magnifier beside the "?": the same disc; click / Enter open; the Help Center leads; Esc returns
    var q = document.getElementById('searchHelpIcon');
    R.chk.crumbIcon = !!mag && !!q && q.nextElementSibling === mag && mag.getAttribute('role') === 'button' && mag.tabIndex === 0 && mag.getAttribute('data-pnb-palette') === 'open' && mag.getAttribute('data-pnb-from') === 'crumb'
      && mag.title === 'Quick actions: run an action, jump to a column, report or help (Ctrl+K)' && !!mag.querySelector('svg use[href="#pnbi-quick"]');
    if (mag && q) {
      var cm1 = getComputedStyle(mag), cq = getComputedStyle(q), same = [], diff = [];
      ['width', 'height', 'borderRadius', 'borderTopWidth', 'borderTopColor', 'backgroundColor', 'color', 'display'].forEach(function (k) { (cm1[k] === cq[k] ? same : diff).push(k + ':' + cm1[k] + '|' + cq[k]); });
      R.info.crumbStyle = diff;
      R.chk.crumbSameSize = diff.length === 0;
    }
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    if (mag) { mag.click(); }
    var okMag = await until(function () { return !!box() && modeOf() === 'root'; }, 3000); await sleep(60);
    var top = rows()[0] || {};
    R.info.crumbRows = texts().slice(0, 4);
    R.chk.crumbOpens = !!mag && okMag && top.section === 'Help' && top.text === 'Help Center' && !top.off;
    key('Escape', { target: input() }); await sleep(40);
    R.chk.crumbEscFocus = !!mag && ae() === mag;
    if (mag) { mag.focus(); key('Enter', { target: mag }); }
    var okEnter = await until(function () { return !!box() && modeOf() === 'root'; }, 3000);
    R.chk.crumbEnterOpens = !!mag && okEnter;
    key('Escape', { target: input() }); await sleep(30);
    // ...and from the key itself the Help Center does NOT lead (the empty state is the usual one)
    await open('');
    R.chk.plainNoHelpFirst = !!box() && (rows()[0] || {}).section !== 'Help';
    key('Escape', { target: input() }); await sleep(30);
    // 7. (round 10) the card's bottom bar: a "Search" button after Home and Help in BOTH footers (the admin's
    // keeps its pill last), styled by the bar's own rule as its neighbours are, the list row gone; the four
    // buttons on one line without overflow at the card's own width, light and dark; click opens, the card
    // closes, Esc returns to the card's button
    var seg = document.getElementById('zzUserSeg'), ubtn = document.getElementById('zzUserBtn');
    var fv = document.getElementById('zzFootViewer'), fa = document.getElementById('zzFootAdmin');
    function footBtn(f) { return f ? f.querySelector('a[data-pnb-palette="open"]') : null; }
    function footOk(f) {
      var b = footBtn(f); if (!b) return false;
      var kids = Array.prototype.filter.call(f.children, function (k) { return k.nodeType === 1; }), i = kids.indexOf(b);
      var afterHelp = i >= 1 && /Help/.test(kids[i - 1].textContent), beforePill = !f.querySelector('.pnb-admsplit') || kids[i + 1] === f.querySelector('.pnb-admsplit');
      return afterHelp && beforePill && /^\s*Quick actions\s*$/.test(b.textContent) && !!b.querySelector('svg.pnb-foot-ico use[href="#pnbi-quick"]') && b.getAttribute('role') === 'button'
        && b.title === 'Quick actions: run an action, jump to a column, report or help (Ctrl+K)';
    }
    R.info.foot = [fv ? fv.children.length : null, fa ? fa.children.length : null, footBtn(fv) ? footBtn(fv).outerHTML.slice(0, 120) : null];
    R.chk.popBtn = footOk(fv) && footOk(fa) && !!document.getElementById('sbPaletteBtn');
    R.chk.rowGone = !document.getElementById('sbPaletteRow') && !document.querySelector('.sb-pal-row');
    var pb = footBtn(fa), home = fa ? fa.querySelector('a[href="index.php"]') : null, d2 = [];
    if (pb && home) {
      var cb = getComputedStyle(pb), ch = getComputedStyle(home);
      ['fontSize', 'fontWeight', 'paddingTop', 'paddingLeft', 'borderRadius', 'color', 'textAlign', 'whiteSpace', 'flexGrow', 'height'].forEach(function (k) { if (cb[k] !== ch[k]) d2.push(k + ':' + cb[k] + '|' + ch[k]); });
      var ic = getComputedStyle(pb.querySelector('svg')); if (ic.stroke !== cb.color) d2.push('icon stroke ' + ic.stroke + ' vs ' + cb.color);
    }
    R.info.popStyle = d2;
    R.chk.popBtnStyle = !!pb && !!home && d2.length === 0;
    // no wrap, no overflow: every button on the bar's one line, the bar inside the card, the card within its clamp
    var pop = document.getElementById('zzUserPop'), wrapBad = [];
    function wraps(f, theme) {
      var kids = Array.prototype.filter.call(f.children, function (k) { return k.nodeType === 1; }), tops = kids.map(function (k) { return Math.round(k.getBoundingClientRect().top); });
      var oneLine = tops.every(function (t) { return Math.abs(t - tops[0]) < 3; }), inside = f.scrollWidth <= f.clientWidth + 1 && kids.every(function (k) { return k.getBoundingClientRect().right <= f.getBoundingClientRect().right + 1; });
      if (!oneLine || !inside) wrapBad.push(theme + ':' + f.id + ':' + tops.join(',') + ':' + f.scrollWidth + '/' + f.clientWidth);
    }
    function themeOn(t) { ['theme-dark-blue', 'theme-wolfpack', 'theme-charcoal-gold', 'theme-light-sepia'].forEach(function (c) { document.body.classList.remove(c); }); if (t !== 'theme-default') document.body.classList.add(t); }
    ['theme-default', 'theme-dark-blue'].forEach(function (t) { themeOn(t); wraps(fv, t); wraps(fa, t); });
    themeOn('theme-default');
    var popW = pop.getBoundingClientRect().width;
    R.info.wrap = [wrapBad, popW];
    R.chk.popNoWrap = !!fv && !!fa && wrapBad.length === 0 && popW >= 354 && popW <= 510;
    seg.classList.add('sb-open'); ubtn.setAttribute('aria-expanded', 'true');
    if (pb) { pb.click(); }
    var okRow = await until(function () { return !!box() && modeOf() === 'root'; }, 3000);
    R.info.popOpen = [okRow, seg.classList.contains('sb-open'), ubtn.getAttribute('aria-expanded')];
    R.chk.popBtnOpens = !!pb && okRow && !seg.classList.contains('sb-open') && ubtn.getAttribute('aria-expanded') === 'false';
    key('Escape', { target: input() }); await sleep(40);
    R.chk.popEscFocus = !!pb && ae() === ubtn;
    // 8. (round 11) "Quick actions" everywhere a user sees the feature; the bolt on every surface, no magnifier there
    await open('');
    var dlg = box().querySelector('.pnb-pal'), sheetRowText = '';
    window.penumbraToggleShortcutSheet(true); await sleep(40);
    (function () { var sh = document.getElementById('pnbShortcutsLightbox'); if (!sh) return; Array.prototype.forEach.call(sh.querySelectorAll('tr'), function (tr) { if (/Ctrl\+K|\u2318K/.test(tr.textContent)) sheetRowText = tr.textContent; }); })();
    window.penumbraToggleShortcutSheet(false); await sleep(30);
    R.info.names = [dlg.getAttribute('aria-label'), input().getAttribute('aria-label'), sheetRowText.replace(/\s+/g, ' ').trim(), (box().querySelector('.pnb-pal-help') || {}).title];
    R.chk.quickLabel = dlg.getAttribute('aria-label') === 'Quick actions' && input().getAttribute('aria-label') === 'Quick actions' && /Quick actions:/.test(sheetRowText) && !/Command palette|Search actions/i.test(sheetRowText)
      && !!pb && /^\s*Quick actions\s*$/.test(pb.textContent) && pb.title === 'Quick actions: run an action, jump to a column, report or help (Ctrl+K)' && !!mag && mag.title === pb.title && mag.getAttribute('aria-label') === 'Quick actions'
      && !/command palette/i.test(document.getElementById('pnbStatusBar').textContent + box().textContent);
    var sym = document.getElementById('pnbi-quick'), psym = document.getElementById('pnbpal-quick'), boxUse = box().querySelector('.pnb-pal-in .pnb-pal-ico svg use');
    var surfaces = [mag, pb, footBtn(fv), box().querySelector('.pnb-pal-in .pnb-pal-ico')];
    var noMag = surfaces.every(function (el) { return el && !el.querySelector('circle') && !/\uD83D\uDD0D/.test(el.textContent); });
    R.info.bolt = [sym ? sym.innerHTML : null, psym ? psym.innerHTML : null, boxUse ? boxUse.getAttribute('href') : null, noMag];
    R.chk.boltEverywhere = !!sym && /<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/.test(sym.innerHTML) && !!psym && psym.innerHTML === sym.innerHTML
      && !!boxUse && boxUse.getAttribute('href') === '#pnbpal-quick' && !!mag && !!mag.querySelector('use[href="#pnbi-quick"]') && !!pb && !!pb.querySelector('use[href="#pnbi-quick"]') && !!footBtn(fv) && !!footBtn(fv).querySelector('use[href="#pnbi-quick"]') && noMag;   // (null-safe: the x-noicon / x-nobtn mutants remove a surface)
    key('Escape', { target: input() }); await sleep(30);
    // 9. (round 11) the Esc chip is a button: a click closes and returns the focus to the opener; it is out of
    // the Tab cycle; a click on the backdrop closes; a click inside the box does not
    var ta2 = document.getElementById('zzTa'); ta2.focus();
    key('k', { ctrl: true, target: ta2 }); await until(function () { return !!box() && modeOf() === 'root'; }, 3000); await sleep(40);
    var esc = box().querySelector('button.pnb-pal-esc'), escCursor = esc ? getComputedStyle(esc).cursor : null;   // (read NOW: a detached element computes to '')
    R.info.esc = [esc ? esc.tagName : null, esc ? esc.getAttribute('aria-label') : null, esc ? esc.tabIndex : null, escCursor];
    key('Tab', { target: input() }); await sleep(30);
    var tabStays = ae() === input();
    if (esc) { esc.click(); } await sleep(60);
    R.info.escAfter = [!!box(), ae() ? (ae().tagName + '#' + ae().id) : null];
    R.chk.escClick = !!esc && esc.tagName === 'BUTTON' && esc.getAttribute('aria-label') === 'Close quick actions' && escCursor === 'pointer' && !box() && ae() === ta2;
    R.chk.escNotInTab = !!esc && esc.tabIndex === -1 && tabStays;
    await open(''); var veil = box();
    veil.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, clientX: 5, clientY: 5 })); await sleep(60);
    R.chk.backdropClose = !box();
    await open(''); var inside = box().querySelector('.pnb-pal-body');
    inside.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); inside.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })); await sleep(60);
    R.chk.insideClickStays = !!box() && modeOf() === 'root';
    key('Escape', { target: input() });
  };
  // (round 11) the photograph of the box's top row: the bolt, the input, the Esc button
  S.pshot11 = async function () {
    await boot(); await ready();
    Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (l) { l.style.display = 'none'; });
    var ok = await open(''); await sleep(200);
    R.chk.open = ok && !!box() && !!box().querySelector('button.pnb-pal-esc');
  };
  // ---------------------------------------------------------------- pdash / pdasha (round 6)
  // dashboard.php's stand-in: the key opens; the header's buttons and the filter box are the rows;
  // the report tools are hidden; the Help Center runs the page's own Help button; the round-5 gate
  async function bootDash() {
    await until(function () { return document.readyState === 'complete'; }, 20000);
    await sleep(300);
    try { localStorage.removeItem(RECENT_KEY); localStorage.setItem('pnb_recent_reports', JSON.stringify([{ id: 'zzpal', title: 'Palette fixture report', ts: Date.now() }])); } catch (e) { }
  }
  async function dashCommon(admin) {
    trace('dashCommon start'); await bootDash(); trace('booted'); var rdy = await ready(); trace('ready ' + rdy + ' state ' + bootState());
    // (round 13) the module notes the opened dashboard in the browser's own history (the reports' recents twin)
    var recD = []; try { recD = JSON.parse(localStorage.getItem('pnb_recent_dashboards') || '[]'); } catch (e) { }
    R.info.recD = recD;
    R.chk.dashRecentWrite = Array.isArray(recD) && recD.length >= 1 && recD[0].id === 'zzdash' && recD[0].title === 'Fixture dashboard';
    var xhrUrls = [], xo = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m, u) { xhrUrls.push(String(u)); return xo.apply(this, arguments); };
    var okOpen = await (async function () { key('k', { ctrl: true, target: document.body }); return await until(function () { return !!box() && modeOf() === 'root'; }, 5000); })();
    await sleep(80);
    R.chk.dashOpens = okOpen;
    var ts = texts(), secs = rows().map(function (r) { return r.section; });
    R.info.rows = rows().map(function (r) { return r.section + ': ' + r.text; }).slice(0, 12);
    R.chk.dashRows = secs.indexOf('For this dashboard') >= 0 && ts.indexOf('Refresh') >= 0 && ts.indexOf('Edit') >= 0 && ts.indexOf('Filter the dashboard') >= 0 && secs.indexOf('For this report') < 0;
    R.chk.dashPlaceholder = !!input() && input().getAttribute('placeholder') === 'Type an action or a report';
    type('pivot'); await sleep(60);
    var noPivot = !row('Pivot table builder') && !row('Pivot by');
    type('download'); await sleep(60);
    var noDl = !row('Download');
    type('freeze'); await sleep(60);
    R.chk.dashNoTools = noPivot && noDl && !row('Freeze');
    type('feedback'); await sleep(60);
    R.chk.dashNoFeedback = !row('Send feedback');   // (round 8) a report page's entry, never the dashboard's
    type('metrics for'); await sleep(60);
    R.chk.dashNoMetricsRow = okOpen && !row('Metrics for this report');   // (round 13) a report page's row, never the dashboard's
    type('refresh'); await sleep(60);
    var ok = await pickRow('Refresh'); if (ok) { await enter(); } await sleep(80);   // (never Enter on a stranger: with the rows gone the first row may navigate - b-dashrows)
    R.chk.dashRefreshRuns = ok && !box() && (window.__clicks.dashRefreshBtn || 0) === 1;
    await open('filter the'); ok = await pickRow('Filter the dashboard'); if (ok) { await enter(); } await sleep(80);
    R.chk.dashFilterRuns = ok && !box() && ae() === document.getElementById('dashSearchInput');
    await open('help cen'); var hr = row('Help Center'); ok = await pickRow('Help Center'); if (ok) { await enter(); } await sleep(80);
    R.info.help = hr;
    R.chk.dashHelpRow = !!hr && !hr.off && ok && (window.__clicks.dashHelpBtn || 0) === 1;
    await open('palette fix'); await sleep(700);
    var calls = xhrUrls.filter(function (u) { return u.indexOf('get_server_reports.php?mode=quicksearch') >= 0; }).length;
    var local = rows().filter(function (r) { return r.section === 'Reports' && /Palette fixture report/.test(r.text); }).length;
    R.info.gate = [admin, calls, local];
    if (admin) { R.chk.dashGateAdmin = calls === 1 && local === 1; } else { R.chk.dashGateViewer = calls === 0 && local === 1; }
    key('Escape', { target: input() });
    XMLHttpRequest.prototype.open = xo;
  }
  S.pdash = async function () { await dashCommon(false); };
  S.pdasha = async function () { await dashCommon(true); };

  // ---------------------------------------------------------------- pdsec (round 13)
  // the Dashboards section on a report page: the list fixture (manage_dashboard.php = what the server returns
  // THIS caller), matched on title and id, never on the owner or a tag for a non-admin (an admin's term reaches
  // both), after the Reports section, a row's dashboard.php?id= link, one fetch per open from two letters,
  // absent on an empty list, the browser's own history row
  S.pdsec = async function () {
    await boot(); await ready();
    var xhrUrls = [], xo = XMLHttpRequest.prototype.open, none = false;
    XMLHttpRequest.prototype.open = function (m, u) {
      var a = Array.prototype.slice.call(arguments); u = String(u); xhrUrls.push(u);
      if (none && u.indexOf('manage_dashboard.php?action=list') === 0) { a[1] = 'manage_dashboard_none.json'; }
      return xo.apply(this, a);
    };
    function dsec() { return rows().filter(function (r) { return r.section === 'Dashboards' || (r.section === 'Top match' && /dsh/.test(r.text)); }); }   // (round 22) an exact id sits in the slot
    function dcalls() { return xhrUrls.filter(function (u) { return u.indexOf('manage_dashboard.php?action=list') >= 0; }).length; }
    var wasGlobal = penumbra_vars.isGlobalAdmin;
    penumbra_vars.isGlobalAdmin = false;
    try { localStorage.removeItem('pnb_recent_dashboards'); localStorage.setItem('pnb_recent_reports', JSON.stringify([{ id: 'zzpal', title: 'Awards fixture report', ts: Date.now() }])); } catch (e) { }
    var okOpen = await open('a'); await sleep(300);
    R.chk.dashNoFetchShort = okOpen && dcalls() === 0;
    type('awards'); await sleep(700);
    var d = dsec(); R.info.awards = rows().map(function (r) { return r.section + ': ' + r.text; });
    R.chk.dashSection = d.length === 1 && /^Awards overview/.test(d[0].text) && / dshA$/.test(d[0].text) && d[0].sub === 'dashboard';
    R.chk.dashHref = d.length === 1 && d[0].href === 'dashboard.php?id=dshA';
    var secs = rows().map(function (r) { return r.section; });
    R.chk.dashAfterReports = secs.indexOf('Reports') >= 0 && secs.indexOf('Dashboards') > secs.lastIndexOf('Reports');
    type('dshb'); await sleep(80);
    d = dsec(); R.chk.dashById = d.length === 1 && /^Budget burn/.test(d[0].text);
    type('ownerx'); await sleep(80);
    R.chk.dashNotByOwner = okOpen && dsec().length === 0;
    type('tag:finance'); await sleep(80);
    R.chk.dashNoTagViewer = okOpen && dsec().length === 0;
    R.chk.dashFetchedOnce = dcalls() === 1;
    R.info.calls = xhrUrls.filter(function (u) { return u.indexOf('manage_dashboard') >= 0; });
    key('Escape', { target: input() }); await sleep(30);
    // an admin: the owner's name and a tag reach; a new open fetches once more
    penumbra_vars.isGlobalAdmin = true; xhrUrls = [];
    await open('ownerx'); await sleep(700);
    d = dsec(); R.chk.dashByOwnerAdmin = d.length === 1 && /^Awards overview/.test(d[0].text);
    type('tag:finance'); await sleep(80);
    d = dsec(); R.chk.dashByTagAdmin = d.length === 1 && /^Budget burn/.test(d[0].text);
    R.chk.dashRefetchNewOpen = dcalls() === 1;
    key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.isGlobalAdmin = false;
    // an empty list: no section at all
    none = true; await open('awards'); await sleep(700);
    R.chk.dashAbsentEmpty = okOpen && !!box() && dsec().length === 0;
    key('Escape', { target: input() }); await sleep(30);
    // the browser's own history rides along (the module writes it on dashboard.php; planted here)
    try { localStorage.setItem('pnb_recent_dashboards', JSON.stringify([{ id: 'dshZ', title: 'Zebra dashboard', ts: Date.now() }])); } catch (e) { }
    await open('zebra'); await sleep(300);
    d = dsec(); R.chk.dashLocalRow = d.length === 1 && /^Zebra dashboard/.test(d[0].text) && d[0].href === 'dashboard.php?id=dshZ' && d[0].sub === 'dashboard, recently opened';
    key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.isGlobalAdmin = wasGlobal; XMLHttpRequest.prototype.open = xo;
    try { localStorage.removeItem('pnb_recent_dashboards'); } catch (e) { }
  };

  // ---------------------------------------------------------------- pmetr (round 13, the round-12 addition)
  // "Metrics for this report (ID)": absent without ?id=; the admin, the owner and the plain viewer see it (the rule
  // of the metrics page and the home rail's icon: anyone who can open the report); above the all-reports tool row;
  // Enter opens analytics.php?id=<this report> in a new tab
  S.pmetr = async function () {
    await boot(); await ready();
    var opens = [], wo = window.open; window.open = function (u, t) { opens.push([String(u), String(t)]); return null; };
    function mrow() { return row('Metrics for this report'); }
    var was = { a: penumbra_vars.isAdmin, g: penumbra_vars.isGlobalAdmin, o: penumbra_vars.isReportOwner, e: penumbra_vars.canEditReport };
    penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
    var ok = await open('metrics'); R.chk.absentWithoutId = ok && !!box() && !mrow();
    key('Escape', { target: input() }); await sleep(30);
    history.replaceState(null, '', window.location.pathname + '?scn=pmetr&id=zzconf');
    ok = await open('metrics'); var r = mrow(), ri = rowIndex('Metrics for this report'), ti = rowIndex('Metrics', 'Admin tools');
    R.info.admin = [r, ri, ti, texts().slice(0, 6)];
    R.chk.adminSees = ok && !!r && !r.off && r.section === 'Actions' && /^\(zzconf\) /.test(r.sub);
    R.chk.aboveAllReports = ri >= 0 && ti >= 0 && ri < ti;
    var picked = await pickRow('Metrics for this report'); if (picked) { await enter(); } await sleep(80);   // (never Enter on a stranger: the control's first row is the all-reports tool, a navigation)
    R.info.opens = opens;
    R.chk.opensRight = picked && !box() && opens.length === 1 && opens[0][0] === 'analytics.php?id=zzconf' && opens[0][1] === '_blank';
    penumbra_vars.isAdmin = false; penumbra_vars.isGlobalAdmin = false; penumbra_vars.isReportOwner = true; penumbra_vars.canEditReport = true;
    ok = await open('metrics'); r = mrow(); R.info.owner = r;
    R.chk.ownerSees = ok && !!r && !r.off;
    key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.isReportOwner = false; penumbra_vars.canEditReport = false;
    ok = await open('metrics'); r = mrow(); R.info.viewer = r;
    R.chk.viewerSees = ok && !!r && !r.off;
    key('Escape', { target: input() }); await sleep(30);
    window.open = wo; penumbra_vars.isAdmin = was.a; penumbra_vars.isGlobalAdmin = was.g; penumbra_vars.isReportOwner = was.o; penumbra_vars.canEditReport = was.e;
    history.replaceState(null, '', window.location.pathname + '?scn=pmetr');
  };

  // ---------------------------------------------------------------- phand (round 14)
  // the hand-offs: the two rows for "sponsor nih" leading the empty state (no note); Find opens on it with the
  // box untouched; the filter row writes the phrase quoted the grammar's way; a condition row in the grammar's
  // syntax merged into the current filter; < > greyed on a text column, not on a number column; after Actions
  // when actions match; "Filter by V_STATUS..." opens the header menu's value list; a hidden column: no rows
  S.phand = async function () {
    await boot(); await ready();
    var ts = document.getElementById('tableSearch');
    // the flat table on screen: Find scopes to the view in force (the harness boots with the table's wrapper hidden)
    var hiddenUp = $('#resultsTable').parents().filter(function () { return $(this).css('display') === 'none'; });
    R.info.hiddenUp = hiddenUp.map(function () { return this.id || this.className; }).get();
    hiddenUp.show(); $('#resultsTable').show(); await sleep(100);
    function hand() { return rows().filter(function (r) { return r.section === 'Filter and find' || r.section === 'Top match'; }); }
    function hrow(p) { return hand().filter(function (r) { return r.text.indexOf(p) === 0; })[0] || null; }
    function note() { var b = box(); return b ? b.querySelector('.pnb-pal-note') : null; }
    var ok = await open('sponsor nih'); await sleep(200);
    var hf = hrow('Filter this report for'), hd = hrow('Find'); R.info.hand = hand(); R.info.first = rows()[0] || null;
    R.chk.handRows = ok && !!hf && !hf.off && !!hd && !hd.off;
    R.chk.handLeadsEmpty = ok && rows().length > 0 && rows()[0].section === 'Filter and find' && !note();
    var picked = await pickRow('Find'); if (picked) { await enter(); } await sleep(500);
    var F = window.Penumbra && window.Penumbra.find, fs = (F && F._state) ? F._state() : null; R.info.find = fs;
    var FH = window.Penumbra && window.Penumbra.findHost;
    R.info.findDbg = [FH ? FH.flatActive() : 'no host', $('#resultsTable').is(':visible'), $('#pivot-output-container').is(':visible'), $('#groupedResultsContainer').is(':visible'), document.body.className, document.querySelectorAll('#resultsTable tbody tr td[data-column="' + fth('V_NAME').getAttribute('data-column') + '"]:not([data-pnb-lazy])').length];
    R.chk.findNoFilter = picked && !box() && !!fs && fs.open === true && ts.value === '';
    if (F && F.close) { F.close(); } await sleep(150);
    await open('sponsor nih'); picked = await pickRow('Filter this report for'); if (picked) { await enter(); } await sleep(900);
    R.info.q1 = ts.value;
    R.chk.filterQuoted = picked && !box() && ts.value === "'sponsor nih'";
    await open('v_status = open'); await sleep(200);
    var cr = hrow('Filter: '); R.info.cond = cr;
    R.chk.condRow = !!cr && !cr.off && cr.text.indexOf('Filter: V_STATUS = open') === 0;
    picked = await pickRow('Filter: '); if (picked) { await enter(); } await sleep(900);
    R.info.q2 = ts.value;
    R.chk.condMerges = picked && !box() && ts.value === "'sponsor nih' and V_STATUS = open";
    await open('v_name > 5'); await sleep(200); var tcr = hrow('Filter: '); R.info.typeText = tcr;
    await open('v_amount > 5'); await sleep(200); var ncr = hrow('Filter: '); R.info.typeNum = ncr;
    R.chk.typesHonoured = !!tcr && tcr.off && /holds text/.test(tcr.why) && !!ncr && !ncr.off;
    await open('fr'); await sleep(150); var secs = rows().map(function (r) { return r.section; });
    R.chk.handAfterActions = secs.indexOf('Actions') >= 0 && secs.indexOf('Filter and find') > secs.indexOf('Actions');
    await open('v_stat'); await sleep(200); var fb = hrow('Filter by V_STATUS'); R.info.fb = fb;
    picked = await pickRow('Filter by V_STATUS'); if (picked) { await enter(); } await sleep(500);
    var hp = document.querySelector('.pnb-hp-list[data-hp="list"]');
    R.chk.filterByOpens = !!fb && !fb.off && picked && !box() && !!hp;
    key('Escape', { target: document.activeElement || document.body }); await sleep(150);
    var thL = fth('V_LINK'); thL.style.display = 'none';
    await open('v_link = x'); await sleep(200); var h1 = hrow('Filter: ');
    type('v_lin'); await sleep(200); var h2 = hrow('Filter by V_LINK');
    thL.style.display = '';
    R.info.hidden = [h1, h2];
    R.chk.hiddenNoRow = ok && !!h1 && !h1.off && /^Filter: V_LINK = /i.test(h1.text) && !h2;   // (palsweep 3) the condition, never the quoted phrase
    key('Escape', { target: input() }); await sleep(30);
    ts.value = ''; if (window._penumbraSearchAPI && window._penumbraSearchAPI.runTableSearch) { window._penumbraSearchAPI.runTableSearch(); } await sleep(600);
  };
  // the photographs (round 14): "sponsor nih" and a text nothing matches, Dark Blue at the runner's 1500px window
  async function shot14(text) {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=' + SCN + '&id=zzconf');
    ['theme-dark-blue', 'theme-wolfpack', 'theme-charcoal-gold', 'theme-light-sepia'].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add('theme-dark-blue'); await sleep(150);
    Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (l) { l.style.display = 'none'; });
    var ok = await open(text); await sleep(300);
    R.chk.open = ok && !!box() && rows().some(function (r) { return r.section === 'Filter and find'; });
  }
  S.pshot14a = async function () { await shot14('sponsor nih'); };
  S.pshot14b = async function () { await shot14('zzqx'); };

  // ---------------------------------------------------------------- pvo (round 15)
  // the dialogs' own words; the View Options rows (count, state, selecting opens the editor on the option, focused,
  // unchanged); the console's tabs; the scheduler's own new-task path (Add once with EMAIL, nothing saved); a viewer: none
  S.pvo = async function () {
    await boot(); await ready();
    var was = { a: penumbra_vars.isAdmin, g: penumbra_vars.isGlobalAdmin, s: penumbra_vars.canScheduleReport };
    penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true; penumbra_vars.canScheduleReport = true;
    function vo() { return rows().filter(function (r) { return r.text.indexOf('View Options:') === 0; }); }
    var ok = await open('wysiwyg'); await sleep(200);
    R.info.wys = texts().slice(0, 4);
    R.info.reg = [pal('registry')().filter(function (e) { return e.id === 'pivot' || e.id === 'copy'; }), (P() && P().uiWords) ? [String(P().uiWords('pivot')).slice(0, 120), String(P().uiWords('copy')).slice(0, 120)] : null];
    var pl = document.querySelectorAll('#pivotLightbox'), pl0 = pl[0] || null;
    R.info.pivotDlg = [pl.length, pl0 ? pl0.querySelectorAll('.pnb-dlg-title, .pnb-dlg-sub, label, small, h4, legend, button, option, .pnb-subset-tip').length : -1, pl0 ? pl0.textContent.replace(/\s+/g, ' ').slice(0, 100) : null, pl0 ? pl0.parentNode.id : null];
    R.chk.wysiwyg = ok && !!row('Copy table data to the clipboard');
    type('cross-tab'); await sleep(120); var pv = !!row('Pivot table builder');
    type('collapse'); await sleep(120); var gr = !!row('Group the table');
    type('recipients'); await sleep(120); var em = !!row('Email the table data');
    R.info.more = [pv, gr, em];
    R.chk.uiWordsMore = ok && pv && gr && em;
    type('freeze'); await sleep(120); var mrF = rows().filter(function (r) { return r.more; })[0]; if (mrF) { await pickRow(mrF.text); await enter(); await sleep(150); }
    var fi = rowIndex('Freeze'), si = rowIndex('Data snapshots');
    R.info.freeze = [fi, si, texts().slice(0, 6)];
    R.chk.uiBelowLabel = fi >= 0 && si > fi;
    type('view options'); await sleep(200);
    var more = row('Show '); R.info.vo1 = [vo().length, more ? more.text : null];
    if (more) { var pm = await pickRow('Show '); if (pm) { await enter(); } await sleep(200); }
    var tab = document.getElementById('view-options-tab');
    var want = tab ? tab.querySelectorAll('.view-option-item input[type="checkbox"]').length + 3 : -1;   // + layout, title, subtitle (the journal row features are hidden; custom sort orders left View Options 2026-11-25, csmine)
    R.info.vo2 = [vo().length, want, vo().map(function (r) { return r.text + ' | ' + r.sub; })];
    R.chk.voCount = ok && vo().length === want && want >= 10;
    R.chk.voState = vo().some(function (r) { return /^(on|off); /.test(r.sub); }) && vo().some(function (r) { return /^Default; /.test(r.sub); });
    // (2026-12-23, ntsweep) two lookup columns: each one's "Only values from the list" box is a row of its own that names its column
    // (js/penumbra_fields.js gives the box an id and an aria-label)
    var jrc = document.getElementById('journalRowConfig'), jsh = jrc ? jrc.style.display : '', jbx = $('<div></div>').html(['Reviewer', 'Approver'].map(function (n, i) {
      return '<label><input type="checkbox" id="zzLk' + i + '"' + (i ? '' : ' checked') + ' aria-label="Only values from the list: ' + n + '"> Only values from the list</label>'; }).join(''));
    if (jrc) { jrc.style.display = ''; $(jrc).append(jbx); }
    await open('only values'); await sleep(200);
    var lkr = vo().filter(function (r) { return r.text.indexOf('Only values') !== -1; }); R.info.voLookup = lkr.map(function (r) { return r.text + ' | ' + r.sub; });
    R.chk.voLookupNames = lkr.length === 2 && lkr.some(function (r) { return r.text === 'View Options: Only values from the list: Reviewer' && /^on; /.test(r.sub); })
      && lkr.some(function (r) { return r.text === 'View Options: Only values from the list: Approver' && /^off; /.test(r.sub); });
    jbx.remove(); if (jrc) { jrc.style.display = jsh; }
    await open('view options'); await sleep(200);
    var cb = document.getElementById('viewOptionHideEmptyCols'), before = cb ? cb.checked : null;
    var picked = await pickRow('View Options: Hide Empty Columns'); if (picked) { await enter(); } await sleep(800);
    var active = -1; try { active = $('#editorTabs').tabs('option', 'active'); } catch (e) { }
    var voIdx = $('#editorTabs li > a[href="#view-options-tab"]').parent().index();   // (round 22) the strip inside its wrapper, as index.php nests it
    R.info.sel = [picked, document.body.classList.contains('admin-view'), active, voIdx, cb ? cb.checked : null, before, document.activeElement ? document.activeElement.id : null, $('#view-options-tab').is(':visible')];
    R.chk.optionOpens = picked && !box() && document.body.classList.contains('admin-view') && active === voIdx && voIdx >= 0 && $('#view-options-tab').is(':visible');
    R.chk.optionFocused = picked && !!cb && document.activeElement === cb && cb.closest('.view-option-item').classList.contains('pnb-pal-spot');
    R.chk.optionUnchanged = picked && !!cb && cb.checked === before;
    await open('auditor'); await sleep(150);
    var tr = row('Open the editor on Auditor'); R.info.tabs = texts().slice(0, 5);
    type('open the editor'); await sleep(150); var mrT = rows().filter(function (r) { return r.more; })[0]; if (mrT) { await pickRow(mrT.text); await enter(); await sleep(150); }
    var nTabs = $('#editorTabs li > a').length, tabRows = rows().filter(function (r) { return r.text.indexOf('Open the editor on ') === 0; }).length;
    R.info.tabN = [nTabs, tabRows];
    R.chk.tabRows = !!tr && !tr.off && tabRows === nTabs && nTabs >= 4;
    var clicks = 0, jq = 0, btn = document.getElementById('addNewTaskBtn'); if (btn) { btn.addEventListener('click', function () { clicks++; }, true); $(btn).on('click', function () { jq++; }); }
    var xhrUrls = [], xo = XMLHttpRequest.prototype.open; XMLHttpRequest.prototype.open = function (m, u) { xhrUrls.push(String(u)); return xo.apply(this, arguments); };
    await open('schedule an email'); var schRow = row('Schedule an email of this report'), schSaved = /[?&]id=[^&]/.test(location.search);   // (palsweep) a saved report only
    picked = schSaved ? await pickRow('Schedule an email of this report') : false; if (picked) { await enter(); } await sleep(800);
    try { active = $('#editorTabs').tabs('option', 'active'); } catch (e) { }
    var schIdx = $('#editorTabs li > a[href="#scheduler-tab"]').parent().index();
    var saves = xhrUrls.filter(function (u) { return /manage_schedule|schedule_save|save_schedule|save_task/i.test(u); });
    R.info.sched = [picked, clicks, jq, $('#schedNewEventType').val(), active, schIdx, $('#schedulerPlaceholder').is(':visible'), $('.scheduler-config-panel').is(':visible'), xhrUrls.filter(function (u) { return /sched|task/i.test(u); })];
    R.chk.schedRow = !schSaved ? (!!schRow && schRow.off && /Save the report first/.test(schRow.why) && clicks === 0 && jq === 0) : picked && !box() && (clicks === 1 || jq === 1) && clicks <= 1 && jq <= 1 && $('#schedNewEventType').val() === 'EMAIL' && active === schIdx && schIdx >= 0 && saves.length === 0;
    XMLHttpRequest.prototype.open = xo;
    await open('manage sched'); var mr = row("Manage this report's schedules"); R.chk.manageRow = !!mr && !mr.off;   // (two words: three would be a question, loosely matched and capped)
    key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.isAdmin = false; penumbra_vars.isGlobalAdmin = false;
    await open('view options'); await sleep(150); var v1 = vo().length;
    type('schedule an email'); await sleep(120); var v2 = !!row('Schedule an email');
    type('open the editor'); await sleep(120); var v3 = rows().filter(function (r) { return r.text.indexOf('Open the editor on ') === 0; }).length;
    R.info.viewer = [v1, v2, v3];
    R.chk.viewerNoRows = ok && v1 === 0 && !v2 && v3 === 0;
    key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.isAdmin = was.a; penumbra_vars.isGlobalAdmin = was.g; penumbra_vars.canScheduleReport = was.s;
  };
  // the photograph (round 15): "view options" as an admin, Dark Blue
  S.pshot15 = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pshot15&id=zzconf');
    ['theme-dark-blue', 'theme-wolfpack', 'theme-charcoal-gold', 'theme-light-sepia'].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add('theme-dark-blue'); await sleep(150);
    Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (l) { l.style.display = 'none'; });
    penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
    var ok = await open('view options'); await sleep(300);
    R.chk.open = ok && !!box() && rows().some(function (r) { return r.text.indexOf('View Options:') === 0; });
  };

  // ---------------------------------------------------------------- pjar (round 16)
  // Ask Jarvis: the row and its gate, the ranking, nothing sent by listing, Enter opens the console on the panel and
  // the panel's own send runs once with the text (the summary box untouched), the popped-out console takes it
  S.pjar = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pjar&id=zzconf');
    var was = { a: penumbra_vars.isAdmin, g: penumbra_vars.isGlobalAdmin, ai: penumbra_vars.aiAllowed, u: penumbra_vars.aiProxyUrl };
    penumbra_vars.aiProxyUrl = 'ai_assist_stub.json';
    // the panel sends through $.ajax, which the harness answers from its fixture: the stub reply is answered here, the body kept
    var sent = [], ajaxWas = $.ajax;
    $.ajax = function (o) {
      if (o && String(o.url || '').indexOf('ai_assist_stub.json') >= 0) {
        sent.push(String(o.data || '')); setTimeout(function () { if (o.success) { o.success({ status: 'success', reply: 'A stub answer.' }); } }, 60);
        return { done: function () { return this; }, fail: function () { return this; }, always: function () { return this; } };
      }
      return ajaxWas.apply(this, arguments);
    };
    function jrow() { return row('Ask Jarvis:'); }
    function lastSent(i) { try { var b = JSON.parse(sent[i]); return b.messages[b.messages.length - 1]; } catch (e) { return null; } }
    penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true; penumbra_vars.aiAllowed = true;
    var ok = await open('how do I sum a column'); await sleep(200);
    var r1 = jrow(); R.info.admin = [r1, texts().slice(0, 3), selIdx()];
    R.chk.rowForAdmin = ok && !!r1 && !r1.off;
    R.chk.rankQuestion = ok && !!rows()[0] && rows()[0].text.indexOf('Ask Jarvis:') === 0 && rows()[0].section === 'Top match' && !!row('Ask help:') && selIdx() === 0;   // (round 22) the slot; Ask help in its own place
    // (jarvispal, 2026-10-22) the two ask rows together: Ask help right under the slot's Ask Jarvis, not selected; the paid / free sub-lines
    var rh1 = row('Ask help:'); R.info.askSecond = rows().slice(0, 3).map(function (r) { return r.section + ': ' + r.text + ' | ' + r.sub; });
    R.chk.askSecond = ok && !!rows()[1] && rows()[1].text.indexOf('Ask help:') === 0 && rows()[1].section === 'Top match' && !rows()[1].off && rows().filter(function (r) { return r.text.indexOf('Ask help:') === 0; }).length === 1 && selIdx() === 0;
    R.chk.subPaid = ok && !!r1 && r1.sub === 'the paid AI assistant: help, SQL, custom code and data';
    var subQ = !!rh1 && rh1.sub === 'answers from the help text only, with the pages it used';
    key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.isAdmin = false; penumbra_vars.isGlobalAdmin = false; penumbra_vars.aiAllowed = true;   // a grant holder or an owner: the server's flag says yes
    await open('select * from awards'); await sleep(200);
    var r2 = jrow(); R.info.grant = [r2, texts().slice(0, 3)];
    R.chk.rowForGrant = ok && !!r2 && !r2.off;
    R.chk.rankSql = !!rows()[0] && rows()[0].text.indexOf('Ask Jarvis:') === 0 && rows()[0].section === 'Top match' && !!row('Ask help:');
    R.chk.askSecondCode = !!rows()[1] && rows()[1].text.indexOf('Ask help:') === 0 && rows()[1].section === 'Top match';   // (jarvispal) code-like text: the same pair
    key('Escape', { target: input() }); await sleep(30);
    await open('fr'); await sleep(200); var idxJ = rowIndex('Ask Jarvis:'), idxH = rowIndex('Ask help:'), n = rows().length;
    R.info.plain = [idxJ, idxH, n];
    R.chk.rankPlain = idxJ === n - 1 && idxH === n - 2 && idxH > 0;
    var rh2 = row('Ask help:'); R.info.subs = [r1 ? r1.sub : null, rh1 ? rh1.sub : null, rh2 ? rh2.sub : null];
    R.chk.subHelpOnly = subQ && !!rh2 && rh2.sub === 'answers from the help text only';   // (jarvispal) for a question with the pages clause, plain text without
    await open('zzqx'); await sleep(250);
    var jz = jrow(); R.info.empty = [jz, rows().map(function (r) { return r.section + ': ' + r.text; })];
    R.chk.emptyState = !!jz && !!rows()[0] && rows()[0].section === 'Filter and find';   // (round 22) the hand-offs lead by the fixed order; Ask Jarvis keeps its own place
    R.chk.nothingSentOnOpen = ok && sent.length === 0;
    key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.aiAllowed = false;
    await open('how do I sum a column'); await sleep(200);
    R.chk.noRowViewer = ok && !jrow() && !!row('Ask help:');
    R.chk.viewerAskFirst = ok && !jrow() && !!rows()[0] && rows()[0].text.indexOf('Ask help:') === 0 && rows()[0].section === 'Top match' && selIdx() === 0;   // (jarvispal) the viewer: Ask help first
    key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.aiAllowed = true;
    // (round 21, 2026-10-21) the server's flag says yes (a grant elsewhere, the owner of another report) but this viewer
    // may not edit THIS report (no console on the page): no row - it would send the report's SQL and Custom Code
    var ceWas = penumbra_vars.canEditReport; penumbra_vars.canEditReport = false;
    await open('how do I sum a column'); await sleep(200);
    R.chk.noRowNonEditor = ok && !jrow() && !!row('Ask help:');
    key('Escape', { target: input() }); await sleep(30);
    penumbra_vars.canEditReport = ceWas;
    // (jarvispal, 2026-10-22) the panel not on the page at all (neither the toggle nor the penumbraAi export): no row, Ask help first
    var tgls = Array.prototype.slice.call(document.querySelectorAll('[id="toggleAiPanel"]')), aiWas0 = window.penumbraAi;   // (the harness carries the id twice: the toolbar's and the panel block's)
    tgls.forEach(function (t) { t.id = 'zzToggleAiPanelOff'; }); window.penumbraAi = undefined;
    await open('how do I sum a column'); await sleep(200);
    R.info.nopanel = [!!jrow(), rows().slice(0, 2).map(function (r) { return r.section + ': ' + r.text; })];
    R.chk.noPanelAskFirst = ok && !jrow() && !!rows()[0] && rows()[0].text.indexOf('Ask help:') === 0 && rows()[0].section === 'Top match' && selIdx() === 0;
    key('Escape', { target: input() }); await sleep(30);
    tgls.forEach(function (t) { t.id = 'toggleAiPanel'; }); window.penumbraAi = aiWas0;
    // (round 19b) the send checks cover the FALLBACK: without the penumbraAi export the row forwards to the panel (pjip covers the answer in the box)
    var aiWas = window.penumbraAi; window.penumbraAi = undefined;
    var sum = document.getElementById('aiProfileOn'), sumBefore = sum ? sum.checked : null;
    await open('how do I sum a column'); var picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); } await sleep(1000);
    var msgs = Array.prototype.map.call(document.querySelectorAll('#aiChatMessages .ai-msg.user'), function (m) { return m.textContent.trim(); });
    var aiIn = document.getElementById('aiChatInput');
    R.info.dbg = [aiIn ? aiIn.value : null, $('#aiAssistPanel').is(':visible'), document.body.classList.contains('admin-view'), typeof window._pnbById, aiIn ? Object.keys($._data(aiIn, 'events') || {}) : null, (window.__toasts || []).slice(-2), $('#toggleAiPanel').length, $('#aiAssistPanel').length];
    var last = sent.length ? lastSent(0) : null;
    R.info.send = [picked, sent.length, msgs, last ? last.content.slice(0, 60) : null, document.body.classList.contains('admin-view'), $('#aiAssistPanel').is(':visible'), sum ? sum.checked : null];
    R.chk.sendsOnce = picked && !box() && sent.length === 1 && !!last && last.role === 'user' && last.content.indexOf('how do I sum a column') === 0 && msgs.indexOf('how do I sum a column') >= 0;
    R.chk.panelOpens = picked && document.body.classList.contains('admin-view') && $('#aiAssistPanel').is(':visible');
    R.chk.summaryUntouched = picked && !!sum && sum.checked === sumBefore;
    await sleep(600);
    // popped out: the console's node lives in another window (window._admPip.win, as main.js pops it out)
    sent.length = 0;
    var wrap = document.getElementById('admWrapper'); $('#toggleAdminViewBtn').click(); await sleep(500);
    var ifr = document.createElement('iframe'); ifr.id = 'zzPip'; ifr.style.cssText = 'width:600px;height:300px;'; document.body.appendChild(ifr); await sleep(150);
    var pdoc = ifr.contentDocument; pdoc.body.appendChild(wrap); wrap.style.display = 'block';
    var pipWas = window._admPip ? window._admPip.win : undefined; if (window._admPip) { window._admPip.win = ifr.contentWindow; }
    await open('how do I sum a column'); picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); } await sleep(1000);
    var pin = pdoc.getElementById('aiChatInput'), last2 = sent.length ? lastSent(0) : null;
    R.info.pip = [picked, sent.length, pin ? pin.value : null, last2 ? last2.content.slice(0, 40) : null, document.body.classList.contains('admin-view'), !!document.getElementById('admWrapper')];
    R.chk.popOut = picked && !box() && sent.length === 1 && !!last2 && last2.content.indexOf('how do I sum a column') === 0 && !document.body.classList.contains('admin-view');
    if (window._admPip) { window._admPip.win = pipWas; }
    document.body.appendChild(wrap); ifr.remove(); await sleep(150);
    $.ajax = ajaxWas; window.penumbraAi = aiWas;
    penumbra_vars.isAdmin = was.a; penumbra_vars.isGlobalAdmin = was.g; penumbra_vars.aiAllowed = was.ai; penumbra_vars.aiProxyUrl = was.u;
    history.replaceState(null, '', window.location.pathname + '?scn=pjar');
  };
  // the photograph (round 16): a question as an admin, Ask Jarvis first, Dark Blue
  S.pshot16 = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pshot16&id=zzconf');
    ['theme-dark-blue', 'theme-wolfpack', 'theme-charcoal-gold', 'theme-light-sepia'].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add('theme-dark-blue'); await sleep(150);
    Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (l) { l.style.display = 'none'; });
    penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true; penumbra_vars.aiAllowed = true;
    var ok = await open('how do I sum a column'); await sleep(300);
    R.chk.open = ok && !!box() && !!row('Ask Jarvis:');
  };

  // ---------------------------------------------------------------- pchip (round 17)
  // Jarvis's suggested quick actions: the canned reply's block becomes chips for the valid suggestions only (an unknown id, an
  // invented action, a hidden column dropped; four at most), the block never shows as text, the Group chip opens the dialog with
  // V_STATUS and List chosen and applies nothing, a viewer loses the gated ones (Save, View Options)
  // the panel sends through $.ajax, which the harness answers from its fixture: the canned chips reply (ai_assist_chips.json, read once) is
  // answered here as the panel's send expects it
  var chipsReply = null, ajaxChipsWas = null;
  function chipsAjaxOn() {
    if (chipsReply === null) { var x = new XMLHttpRequest(); x.open('GET', 'ai_assist_chips.json', false); x.send(); chipsReply = JSON.parse(x.responseText); }
    if (ajaxChipsWas) { return; }
    ajaxChipsWas = $.ajax;
    $.ajax = function (o) {
      if (o && String(o.url || '').indexOf('ai_assist_chips.json') >= 0) {
        setTimeout(function () { if (o.success) { o.success(chipsReply); } }, 60);
        return { done: function () { return this; }, fail: function () { return this; }, always: function () { return this; } };
      }
      return ajaxChipsWas.apply(this, arguments);
    };
  }
  function chipsAjaxOff() { if (ajaxChipsWas) { $.ajax = ajaxChipsWas; ajaxChipsWas = null; } }
  async function askPanel(q) {
    chipsAjaxOn();
    var inp = document.getElementById('aiChatInput'), before = document.querySelectorAll('#aiChatMessages .ai-msg.assistant').length;
    inp.value = q; inp.dispatchEvent(new Event('input', { bubbles: true }));
    $('#aiSendBtn').click();   // the panel's own send (a synthetic Enter on the textarea does not reach its handler here)
    await until(function () { return document.querySelectorAll('#aiChatMessages .ai-msg.assistant').length > before; }, 6000); await sleep(900);
    return $('#aiChatMessages .ai-msg.assistant').last()[0] || null;
  }
  function chipsOf(m) { return m ? Array.prototype.map.call(m.querySelectorAll('.ai-action-chip'), function (c) { return c.textContent.trim(); }) : []; }
  async function panelUp() {
    if (!document.body.classList.contains('admin-view')) { $('#toggleAdminViewBtn').click(); await sleep(500); }
    if (!$('#aiAssistPanel').is(':visible')) { $('#toggleAiPanel').click(); await sleep(250); }
  }
  S.pchip = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pchip&id=zzconf');
    var was = { a: penumbra_vars.isAdmin, g: penumbra_vars.isGlobalAdmin, ai: penumbra_vars.aiAllowed, u: penumbra_vars.aiProxyUrl };
    penumbra_vars.aiProxyUrl = 'ai_assist_chips.json'; penumbra_vars.aiAllowed = true; penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
    var thL = fth('V_LINK'); thL.style.display = 'none';
    await panelUp();
    var m1 = await askPanel('group it'); var ls = chipsOf(m1), txt = m1 ? m1.textContent : '';
    R.info.chips = [ls, txt.slice(0, 200)];
    R.chk.validRender = ls.length >= 3 && ls.some(function (l) { return /^Group by V_STATUS as List/.test(l); }) && ls.some(function (l) { return /^Filter: V_STATUS = Open/.test(l); }) && ls.some(function (l) { return /^Sort ascending/.test(l); });
    R.chk.unknownDropped = ls.length > 0 && !ls.some(function (l) { return /teleport|zzz/i.test(l); });
    R.chk.hiddenColDropped = ls.length > 0 && !ls.some(function (l) { return /V_LINK/.test(l); });
    R.chk.blockNeverRaw = !!m1 && txt.indexOf('penumbra-actions') < 0 && txt.indexOf('```') < 0 && txt.indexOf('"id"') < 0 && /Group the rows by their status/.test(txt);
    R.chk.maxFour = ls.length > 0 && ls.length <= 4;
    var gc = m1 ? Array.prototype.filter.call(m1.querySelectorAll('.ai-action-chip'), function (c) { return /^Group by V_STATUS as List/.test(c.textContent.trim()); })[0] : null;
    if (gc) { gc.click(); } await sleep(700);
    var gl = document.getElementById('groupingLightbox'), selv = document.querySelector('#groupingColumnSelector .pcs-selected');
    R.info.group = [!!gc, gl ? gl.style.display : null, selv ? selv.getAttribute('data-value') : null, (document.getElementById('groupLayout') || {}).value, document.body.classList.contains('group-mode-active')];
    R.chk.chipOpensPreselected = !!gc && !!gl && gl.style.display !== 'none' && !!selv && selv.getAttribute('data-value') === 'V_STATUS' && (document.getElementById('groupLayout') || {}).value === 'list';
    R.chk.chipOpensNotApplies = R.chk.chipOpensPreselected && !document.body.classList.contains('group-mode-active');
    if (gl) { gl.style.display = 'none'; }
    penumbra_vars.isAdmin = false; penumbra_vars.isGlobalAdmin = false;
    var m2 = await askPanel('group it again'); var vl = chipsOf(m2);
    R.info.viewer = vl;
    R.chk.viewerGatedDropped = vl.length > 0 && !vl.some(function (l) { return /^Save|^View Options/.test(l); }) && ls.some(function (l) { return /^Save/.test(l); });
    thL.style.display = ''; chipsAjaxOff();
    penumbra_vars.isAdmin = was.a; penumbra_vars.isGlobalAdmin = was.g; penumbra_vars.aiAllowed = was.ai; penumbra_vars.aiProxyUrl = was.u;
    history.replaceState(null, '', window.location.pathname + '?scn=pchip');
  };
  // the photograph (round 17): a reply with chips under it, Dark Blue
  S.pshot17 = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pshot17&id=zzconf');
    ['theme-dark-blue', 'theme-wolfpack', 'theme-charcoal-gold', 'theme-light-sepia'].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add('theme-dark-blue'); await sleep(150);
    Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (l) { l.style.display = 'none'; });
    penumbra_vars.aiProxyUrl = 'ai_assist_chips.json'; penumbra_vars.aiAllowed = true; penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
    await panelUp();
    var m = await askPanel('How should I look at the open ones?');
    R.chk.open = !!m && chipsOf(m).length > 0;
  };

  // ---------------------------------------------------------------- pthm (round 18b)
  // themes and densities as rows: every theme of the page's own select, the Theme... action first, the current one
  // marked, a name finds its theme, 'density' = the three densities, 'compact' finds its row, selecting applies it
  S.pthm = async function () {
    await boot(); await ready();
    var ts = document.getElementById('spThemeSelector'), ds = document.getElementById('spDensitySelector');
    var regThemes = ts ? Array.prototype.filter.call(ts.options, function (o) { return /^theme-/.test(o.value); }).map(function (o) { return o.text; }) : [];
    function trows() { return rows().filter(function (r) { return r.text.indexOf('Theme: ') === 0; }); }
    var ok = await open('theme'); await sleep(150);
    var ai = rowIndex('Theme...'), ti = rowIndex('Theme: ');
    var more = row('Show '); if (more) { var pm = await pickRow('Show '); if (pm) { await enter(); } await sleep(200); }
    var got = trows().map(function (r) { return r.text.replace(/^Theme: /, ''); });
    R.info.themes = [regThemes.length, got.length, got.slice(0, 25), ai, ti];
    var SPECIAL = /\((the report's own theme|a different theme each load)\)$/, gotT = got.filter(function (n) { return !SPECIAL.test(n); });   // (palsweep I7)
    var specN = ts ? Array.prototype.filter.call(ts.options, function (o) { return o.value === 'report-default' || o.value === 'random'; }).length : 0;
    R.chk.everyTheme = ok && regThemes.length >= 10 && gotT.length === regThemes.length && regThemes.every(function (n) { return gotT.indexOf(n) >= 0; }) && got.length - gotT.length === specN;
    R.chk.themeActionKept = ok && ai >= 0 && (ti < 0 || ai < ti);
    R.chk.themeCurrentMarked = trows().some(function (r) { return r.sub === 'now'; });
    type('cyanotype'); await sleep(150); var db = row('Theme: Cyanotype'); R.chk.themeByName = !!db && !db.off;
    type('density'); await sleep(150); var dn = rows().filter(function (r) { return r.text.indexOf('Density: ') === 0; });
    R.info.density = [dn.map(function (r) { return r.text; }), ds ? ds.options.length : -1];
    R.chk.densityThree = ok && dn.length === 3 && !!ds && Array.prototype.filter.call(ds.options, function (o) { return o.value !== 'report-default'; }).length === 3;
    type('compact'); await sleep(150); R.chk.densityByName = ok && !!row('Density: Compact');
    var wasVal = ts ? ts.value : null, changes = 0; if (ts) { $(ts).on('change.zzthm', function () { changes++; }); }   // (jQuery: the module triggers the select's change through jQuery, as the panel's own handler listens)
    type('cyanotype'); await sleep(150); var picked = await pickRow('Theme: Cyanotype'); if (picked) { await enter(); }
    var applied = await until(function () { return document.body.classList.contains('theme-dark-blue'); }, 2000);
    R.info.apply = [picked, ts ? ts.value : null, changes, applied];
    R.chk.themeApplies = picked && !box() && !!ts && ts.value === 'theme-dark-blue' && changes === 1 && applied;
    if (ts) { $(ts).off('change.zzthm'); } if (ts && wasVal !== null) { ts.value = wasVal; $(ts).trigger('change'); await sleep(300); }
  };

  // ---------------------------------------------------------------- pjip (round 19b)
  // the answer in the box: the panel's own request answered here through an abortable $.ajax stand-in (the chips reply)
  var jipAjaxWas = null, jipReqs = [], jipDelay = 700, jipReply = null;
  function jipAjaxOn() {
    if (jipReply === null) { var x = new XMLHttpRequest(); x.open('GET', 'ai_assist_chips.json', false); x.send(); jipReply = JSON.parse(x.responseText); }
    if (jipAjaxWas) { return; }
    jipAjaxWas = $.ajax;
    $.ajax = function (o) {
      if (o && String(o.url || '').indexOf('ai_assist') >= 0) {
        var req = { aborted: false, done: false, abort: function () { this.aborted = true; }, body: o.data };
        jipReqs.push(req);
        if (window.__jipSyncFail) { req.done = true; if (o.error) { o.error({ status: 500, responseText: '{"message":"The AI service refused at once"}' }, 'error'); } return req; }   // (jaredge) a failure handed back inside the call
        setTimeout(function () { if (req.aborted) { return; } req.done = true; if (o.success) { o.success(window.__jipReplyOverride || jipReply); } }, jipDelay);
        req.done = false; req.fail = function () { return req; }; req.always = function () { return req; };
        return req;
      }
      return jipAjaxWas.apply(this, arguments);
    };
  }
  function jipAjaxOff() { if (jipAjaxWas) { $.ajax = jipAjaxWas; jipAjaxWas = null; } }
  function aiBox() { var b = box(); return b ? b.querySelector('.pnb-pal-ai') : null; }
  S.pjip = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pjip&id=zzconf');
    var was = { a: penumbra_vars.isAdmin, g: penumbra_vars.isGlobalAdmin, ai: penumbra_vars.aiAllowed, u: penumbra_vars.aiProxyUrl };
    penumbra_vars.aiProxyUrl = 'ai_assist_chips.json'; penumbra_vars.aiAllowed = true; penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
    jipAjaxOn(); jipReqs.length = 0;
    var thL = fth('V_LINK'); thL.style.display = 'none';
    // 1. listing sends nothing; Enter keeps the box open on a waiting line, the console shut
    var adminBefore = document.body.classList.contains('admin-view'), panelBefore = $('#aiAssistPanel').is(':visible');   // (the console may be open from an earlier scenario's localStorage: the row must not CHANGE it)
    var ok = await open('how do I group these rows'); await sleep(150);
    R.chk.nothingSentUntilEnter = ok && jipReqs.length === 0;
    var picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); } await sleep(150);
    var waiting = aiBox() && aiBox().querySelector('.pnb-pal-ai-wait');
    R.info.inplace = [picked, !!box(), !!waiting, adminBefore, document.body.classList.contains('admin-view'), panelBefore, $('#aiAssistPanel').is(':visible'), jipReqs.length];
    R.chk.inPlace = picked && !!box() && !!waiting && document.body.classList.contains('admin-view') === adminBefore && $('#aiAssistPanel').is(':visible') === panelBefore && jipReqs.length === 1;
    // (jaredge) the Jarvis view: the input names no option the list swap removed (absent, or an element in the box)
    var jeActive = function () { var a = input() ? input().getAttribute('aria-activedescendant') : 'no input'; return [a, a === null || !!(box() && box().querySelector('[id="' + a + '"]'))]; };
    var activeWait = jeActive();
    await until(function () { return !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')); }, 4000); await sleep(400);
    var ans = aiBox() ? aiBox().querySelector('.pnb-pal-ai-answer') : null, chips = ans ? ans.querySelectorAll('.ai-action-chip') : [];
    R.info.answer = [ans ? ans.textContent.replace(/\s+/g, ' ').slice(0, 120) : null, chips.length, !!(aiBox() && aiBox().querySelector('[data-ai="continue"]')), !!(aiBox() && aiBox().querySelector('[data-ai="copy"]'))];
    R.chk.answerRenders = !!ans && /Group the rows by their status/.test(ans.textContent) && ans.textContent.indexOf('penumbra-actions') < 0 && !!aiBox().querySelector('[data-ai="continue"]') && !!aiBox().querySelector('[data-ai="copy"]');
    R.chk.answerChips = chips.length >= 3 && chips.length <= 4 && Array.prototype.some.call(chips, function (c) { return /^Group by V_STATUS as List/.test(c.textContent.trim()); });
    var activeDone = jeActive();
    R.info.active = [activeWait, activeDone];
    R.chk.noStaleActive = picked && !!waiting && activeWait[1] && !!ans && activeDone[1];
    // 2. a chip runs its action and closes the box
    var gc = Array.prototype.filter.call(chips, function (c) { return /^Group by V_STATUS as List/.test(c.textContent.trim()); })[0];
    if (gc) { gc.click(); } await sleep(700);
    var gl = document.getElementById('groupingLightbox'), selv = document.querySelector('#groupingColumnSelector .pcs-selected');
    R.chk.chipClosesBox = !!gc && !box() && !!gl && gl.style.display !== 'none' && !!selv && selv.getAttribute('data-value') === 'V_STATUS' && !document.body.classList.contains('group-mode-active');
    if (gl) { gl.style.display = 'none'; }
    // 3. Continue: the panel holds the question and the answer as history
    jipReqs.length = 0; await open('and the totals per status'); picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); }
    await until(function () { return !!(aiBox() && aiBox().querySelector('[data-ai="continue"]')); }, 4000); await sleep(200);
    var hist = jipReqs.length ? JSON.parse(jipReqs[0].body).messages : [];
    R.info.hist = hist.map(function (m) { return m.role + ': ' + String(m.content).slice(0, 40); });
    var cont = aiBox() ? aiBox().querySelector('[data-ai="continue"]') : null; if (cont) { cont.click(); } await sleep(700);
    var users = Array.prototype.map.call(document.querySelectorAll('#aiChatMessages .ai-msg.user'), function (m) { return m.textContent.trim(); });
    var asst = document.querySelectorAll('#aiChatMessages .ai-msg.assistant:not(.ai-typing-indicator)').length;
    R.info.cont = [!!cont, !box(), document.body.classList.contains('admin-view'), $('#aiAssistPanel').is(':visible'), users, asst];
    R.chk.continueCarries = !!cont && !box() && document.body.classList.contains('admin-view') && $('#aiAssistPanel').is(':visible') && users.indexOf('how do I group these rows') >= 0 && users.indexOf('and the totals per status') >= 0 && asst >= 2
      && hist.length >= 3 && hist[0].role === 'user' && /how do I group these rows/.test(hist[0].content) && hist[1].role === 'assistant';
    // 4. a script in the reply is text (the panel's own escaping)
    window.__zzPwned = false; window.__jipReplyOverride = { status: 'success', reply: 'Try this: <img src=x onerror="window.__zzPwned=true"> and <script>window.__zzPwned=true</script> done.' };
    await open('is this safe'); picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); }
    await until(function () { return !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')); }, 4000); await sleep(500);
    ans = aiBox() ? aiBox().querySelector('.pnb-pal-ai-answer') : null;
    R.info.safe = [ans ? ans.innerHTML.slice(0, 160) : null, window.__zzPwned];
    R.chk.sanitized = picked && !!ans && !window.__zzPwned && !ans.querySelector('img, script') && /onerror/.test(ans.textContent);
    window.__jipReplyOverride = null; key('Escape', { target: input() }); await sleep(100);
    // 5. Esc while waiting aborts, nothing recorded
    var before = document.querySelectorAll('#aiChatMessages .ai-msg.user').length; jipReqs.length = 0;
    await open('a question to cancel'); picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); } await sleep(150);
    key('Escape', { target: input() }); await sleep(1200);
    R.info.cancel = [jipReqs.length, jipReqs[0] ? jipReqs[0].aborted : null, document.querySelectorAll('#aiChatMessages .ai-msg.user').length - before, !!box()];
    R.chk.cancelAborts = picked && jipReqs.length === 1 && jipReqs[0].aborted === true && !box() && document.querySelectorAll('#aiChatMessages .ai-msg.user').length === before;
    // 6. a close that is not Esc leaves the request alive: the answer lands in the panel's history
    before = document.querySelectorAll('#aiChatMessages .ai-msg.user').length; jipReqs.length = 0;
    await open('a late answer'); picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); } await sleep(150);
    P().close(false); await sleep(1300);
    var usersNow = Array.prototype.map.call(document.querySelectorAll('#aiChatMessages .ai-msg.user'), function (m) { return m.textContent.trim(); });
    R.info.late = [jipReqs.length, jipReqs[0] ? jipReqs[0].aborted : null, usersNow.slice(-2)];
    R.chk.lateLands = picked && jipReqs.length === 1 && jipReqs[0].aborted === false && usersNow.indexOf('a late answer') >= 0 && document.querySelectorAll('#aiChatMessages .ai-msg.user').length === before + 1;
    // (jaredge, 2026-10-23) 7. the Esc chip while waiting cancels as the Esc key does: aborted, nothing recorded, the box gone
    var jeUsers = function (t) { return Array.prototype.filter.call(document.querySelectorAll('#aiChatMessages .ai-msg.user'), function (m) { return t === undefined || m.textContent.trim() === t; }).length; };
    before = jeUsers(); jipReqs.length = 0;
    await open('a question for the chip'); picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); } await sleep(150);
    var escChip = box() ? box().querySelector('.pnb-pal-esc') : null, chipWaited = !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-wait'));
    if (escChip) { escChip.click(); } await sleep(1300);
    R.info.chip = [picked, chipWaited, !!escChip, !!box(), jipReqs.length, jipReqs[0] ? jipReqs[0].aborted : null, jeUsers() - before];
    R.chk.escChipCancels = picked && chipWaited && !!escChip && !box() && jipReqs.length === 1 && jipReqs[0].aborted === true && jeUsers() === before;
    // 8. Backspace on the emptied input while waiting: back to the list, the question dropped (aborted, nothing recorded)
    before = jeUsers(); jipReqs.length = 0;
    await open('a question to back out of'); picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); } await sleep(150);
    var backFrom = modeOf();
    type(''); await sleep(40); key('Backspace', { target: input() }); await sleep(1300);
    R.info.back = [picked, backFrom, modeOf(), !!box(), rows().length, jipReqs.length, jipReqs[0] ? jipReqs[0].aborted : null, jeUsers() - before];
    R.chk.backCancels = picked && backFrom === 'jarvis' && !!box() && modeOf() === 'root' && rows().length > 0 && jipReqs.length === 1 && jipReqs[0].aborted === true && jeUsers() === before;
    key('Escape', { target: input() }); await sleep(100);
    // 9. one question at a time: a question left running by a close that is not Esc (Ctrl+K again), the box opened again; another
    // mode's Backspace leaves it running; asked again, nothing is sent beside it: the box shows that one waiting and says so, then
    // its answer lands in the box, once in the panel, the second question never
    var Q1 = 'the first of two questions', Q2 = 'and a second question';
    jipReqs.length = 0; jipDelay = 2500;
    await open(Q1); picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); } await sleep(100);
    ctrlK(); await sleep(100);
    var leftRunning = !box() && jipReqs.length === 1 && jipReqs[0].aborted === false;
    await open('v_name'); var colPicked = await pickRow('V_NAME', 'Columns'); if (colPicked) { await enter(); }
    var inCol = modeOf() === 'col';
    key('Backspace', { target: input() }); await sleep(30);
    R.info.other = [picked, leftRunning, colPicked, inCol, modeOf(), jipReqs.length, jipReqs[0] ? jipReqs[0].aborted : null];
    R.chk.backKeepsOther = picked && leftRunning && inCol && modeOf() === 'root' && jipReqs.length === 1 && jipReqs[0].aborted === false;
    type(Q2); await sleep(60); var picked2 = await pickRow('Ask Jarvis:'); if (picked2) { await enter(); } await sleep(100);
    var qEl = aiBox() ? aiBox().querySelector('.pnb-pal-ai-q') : null, stillWait = !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-wait'));
    R.info.one = [picked2, modeOf(), jipReqs.length, qEl ? qEl.textContent : null, stillWait, statusText()];
    R.chk.oneAtATime = leftRunning && picked2 && modeOf() === 'jarvis' && jipReqs.length === 1 && !!qEl && qEl.textContent === Q1 && stillWait;
    R.chk.stillSaid = R.chk.oneAtATime && statusText() === 'Jarvis is still answering your last question. Esc cancels it.';
    await until(function () { return !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')); }, 6000); await sleep(1500);
    qEl = aiBox() ? aiBox().querySelector('.pnb-pal-ai-q') : null;
    R.info.stillLands = [!!box(), qEl ? qEl.textContent : null, !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')), jeUsers(Q1), jeUsers(Q2), jipReqs.length];
    R.chk.stillLands = R.chk.oneAtATime && !!qEl && qEl.textContent === Q1 && !!aiBox().querySelector('.pnb-pal-ai-answer') && jeUsers(Q1) === 1 && jeUsers(Q2) === 0;
    key('Escape', { target: input() }); await sleep(100);
    // 10. a failure handed back inside the call (the request never left) settles the ask: the box closed by Ctrl+K and asked again,
    // the next question is sent (not held behind the failed one)
    jipReqs.length = 0; jipDelay = 700; window.__jipSyncFail = true;
    await open('a question that fails at once'); picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); } await sleep(100);
    var syncErr = aiBox() ? aiBox().querySelector('.pnb-pal-ai-err') : null, syncErrText = syncErr ? syncErr.textContent : null;
    window.__jipSyncFail = false; ctrlK(); await sleep(100);
    await open('and asked again'); var picked3 = await pickRow('Ask Jarvis:'); if (picked3) { await enter(); } await sleep(100);
    var q3 = aiBox() ? aiBox().querySelector('.pnb-pal-ai-q') : null;
    R.info.syncFail = [picked, syncErrText, picked3, jipReqs.length, q3 ? q3.textContent : null, modeOf()];
    R.chk.syncFailAsksAgain = picked && !!syncErr && picked3 && jipReqs.length === 2 && !!q3 && q3.textContent === 'and asked again';
    await until(function () { return !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')); }, 4000);
    key('Escape', { target: input() }); await sleep(100);
    thL.style.display = ''; jipAjaxOff();
    penumbra_vars.isAdmin = was.a; penumbra_vars.isGlobalAdmin = was.g; penumbra_vars.aiAllowed = was.ai; penumbra_vars.aiProxyUrl = was.u;
    history.replaceState(null, '', window.location.pathname + '?scn=pjip');
  };
  // ---------------------------------------------------------------- pjtab (wcag 2.1.1 + 4.1.3, 2026-11-06)
  // once Jarvis has answered in the box, the keyboard reaches the answer: Tab from the input walks the answer, its chips, Continue
  // and Copy in DOM order and wraps inside the box (Shift+Tab back); focus never leaves the dialog; on a button Enter is its own
  // (not swallowed); a re-render keeps the keyboard's place; the arrival is said once ("Jarvis answered. Press Tab to read it.");
  // the list modes still step sections on Tab. Through pjip's stand-in (the chips reply): the real AI endpoint is never called.
  S.pjtab = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pjtab&id=zzconf');
    var was = { a: penumbra_vars.isAdmin, g: penumbra_vars.isGlobalAdmin, ai: penumbra_vars.aiAllowed, u: penumbra_vars.aiProxyUrl };
    penumbra_vars.aiProxyUrl = 'ai_assist_chips.json'; penumbra_vars.aiAllowed = true; penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
    jipAjaxOn(); jipReqs.length = 0; jipDelay = 700;
    var thL = fth('V_LINK'); thL.style.display = 'none';
    var said = [], mo = null;
    var ok = await open('how do I group these rows'); var picked = await pickRow('Ask Jarvis:');
    var st = box() ? box().querySelector('.pnb-pal-status') : null;
    if (st) { mo = new MutationObserver(function () { said.push(st.textContent); }); mo.observe(st, { childList: true, characterData: true, subtree: true }); }
    if (picked) { await enter(); }
    await until(function () { return !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')); }, 4000); await sleep(300);
    var ans = aiBox() ? aiBox().querySelector('.pnb-pal-ai-answer') : null;
    var cont = aiBox() ? aiBox().querySelector('[data-ai="continue"]') : null, copy = aiBox() ? aiBox().querySelector('[data-ai="copy"]') : null;
    var inside = function () { return !!(box() && document.activeElement && box().contains(document.activeElement)); };
    var name = function (n) { return !n ? 'none' : n === input() ? 'input' : n === ans ? 'answer' : n === cont ? 'continue' : n === copy ? 'copy' : (n.classList && n.classList.contains('ai-action-chip')) ? 'chip' : (n.tagName + '.' + n.className); };
    // forward: from the input round to the input again
    try { input().focus(); } catch (e) { }
    var fwd = [], allIn = true, k;
    for (k = 0; k < 12; k++) { key('Tab', { target: document.activeElement }); await sleep(20); fwd.push(name(document.activeElement)); allIn = allIn && inside(); if (document.activeElement === input()) break; }
    R.info.fwd = fwd;
    R.chk.tabAnswer = ok && picked && !!ans && fwd[0] === 'answer';
    R.chk.tabChip = fwd.indexOf('chip') > 0;
    R.chk.tabContinue = fwd.indexOf('continue') > fwd.lastIndexOf('chip') && fwd.indexOf('chip') > 0;
    R.chk.tabCopy = fwd.indexOf('copy') === fwd.indexOf('continue') + 1 && fwd.indexOf('continue') > 0;
    R.chk.tabWraps = fwd.length > 3 && fwd[fwd.length - 1] === 'input' && fwd[fwd.length - 2] === 'copy';
    // backward: Shift+Tab from the input wraps to Copy, then Continue; Shift+Tab from the answer back to the input
    try { input().focus(); } catch (e) { }
    key('Tab', { target: document.activeElement, shift: true }); await sleep(20); var b1 = name(document.activeElement); allIn = allIn && inside();
    key('Tab', { target: document.activeElement, shift: true }); await sleep(20); var b2 = name(document.activeElement); allIn = allIn && inside();
    if (ans) { try { ans.focus(); } catch (e) { } }
    var ansHeld = document.activeElement === ans;   // the trap lets the answer hold the focus
    key('Tab', { target: document.activeElement, shift: true }); await sleep(20); var b3 = name(document.activeElement); allIn = allIn && inside();
    R.info.back = [b1, b2, ansHeld, b3];
    R.chk.shiftTabWraps = b1 === 'copy' && b2 === 'continue' && ansHeld && b3 === 'input';
    // the box is still a modal dialog: a page control's focus comes back inside
    var probe = document.createElement('button'); probe.type = 'button'; probe.textContent = 'probe'; probe.style.cssText = 'position:fixed;left:4px;top:4px;z-index:5;';
    document.body.appendChild(probe); if (cont) { try { cont.focus(); } catch (e) { } } probe.focus(); await sleep(30);
    var backIn = inside(); probe.parentNode.removeChild(probe);
    R.info.inside = [allIn, backIn, name(document.activeElement)];
    R.chk.focusStaysIn = !!ans && allIn && backIn;
    // Enter on a button is the button's own (not swallowed by the box), the box stays in the Jarvis view
    if (copy) { try { copy.focus(); } catch (e) { } }
    var entPrevented = copy ? key('Enter', { target: copy }) : true, spPrevented = copy ? key(' ', { target: copy }) : true;
    R.info.enter = [entPrevented, spPrevented, modeOf(), !!box()];
    R.chk.enterOnButton = !!copy && document.activeElement === copy && !entPrevented && !spPrevented && modeOf() === 'jarvis' && !!box();
    // a re-render (a key typed into the input meanwhile) keeps the keyboard's place: Continue again, the new one
    if (cont) { try { cont.focus(); } catch (e) { } }
    type((input() ? input().value : '') + ' '); await sleep(60);
    var cont2 = aiBox() ? aiBox().querySelector('[data-ai="continue"]') : null;
    R.info.refocus = [name(document.activeElement), !!cont2, cont2 !== cont];
    R.chk.refocusKept = !!cont2 && cont2 !== cont && document.activeElement === cont2;
    // the arrival, said once through the box's one live region
    if (mo) { mo.disconnect(); }
    var DONE = 'Jarvis answered. Press Tab to read it.';
    R.info.said = [statusText(), said.filter(function (s, i) { return s !== said[i - 1]; })];
    R.chk.saidAnswered = shownText() === DONE && said.filter(function (s) { return s.indexOf(DONE) === 0; }).length === 1;   // once: a re-render says nothing again; (wcag mod 2026-11-07) the shown words (the answer's lead follows, never drawn)
    // (wcag sweep, 2026-11-06) the answer is no listbox: the body a region named "Jarvis answer", the combobox collapsed, the footer's
    // Tab hint "next control"; back to the list (Backspace on the emptied input) the listbox "Matches", expanded, "next section"
    var bodyEl = function () { return box() ? box().querySelector('.pnb-pal-body') : null; };
    var tabHint = function () { var hs = box() ? box().querySelectorAll('.pnb-pal-foot .pnb-pal-hint') : []; for (var h = 0; h < hs.length; h++) { var kk = hs[h].querySelector('.pnb-pal-kbd'); if (kk && kk.textContent === 'Tab') { return hs[h].textContent.replace(/\s+/g, ' ').trim(); } } return null; };
    var roleNow = function () { var b = bodyEl(); return [modeOf(), b ? b.getAttribute('role') : null, b ? b.getAttribute('aria-label') : null, input() ? input().getAttribute('aria-expanded') : null, tabHint()]; };
    type(''); await sleep(60);
    var rr = roleNow();
    R.chk.roleRegion = !!ans && rr[0] === 'jarvis' && !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')) && rr[1] === 'region' && rr[2] === 'Jarvis answer' && rr[3] === 'false' && rr[4] === 'Tab next control';
    try { input().focus(); } catch (e) { }
    key('Backspace', { target: input() }); await sleep(80);
    var rb = roleNow();
    R.info.roles = [rr, rb, rows().length];
    R.chk.roleBack = rr[0] === 'jarvis' && rb[0] === 'root' && rows().length > 0 && rb[1] === 'listbox' && rb[2] === 'Matches' && rb[3] === 'true' && rb[4] === 'Tab next section';
    // every other mode: Tab still steps sections, the focus held in the input
    key('Escape', { target: input() }); await sleep(60);
    await open('fr');
    var s0 = selRow().section; key('Tab', { target: input() }); await sleep(30); var s1 = selRow().section;
    var rootOk = document.activeElement === input() && !!s1 && s1 !== s0;
    key('Tab', { target: input(), shift: true }); await sleep(30);
    rootOk = rootOk && document.activeElement === input() && selRow().section === s0;
    R.info.other = [s0, s1, selRow().section, name(document.activeElement)];
    R.chk.otherModesStep = rootOk;
    key('Escape', { target: input() }); await sleep(60);
    thL.style.display = ''; jipAjaxOff();
    penumbra_vars.isAdmin = was.a; penumbra_vars.isGlobalAdmin = was.g; penumbra_vars.aiAllowed = was.ai; penumbra_vars.aiProxyUrl = was.u;
    history.replaceState(null, '', window.location.pathname + '?scn=pjtab');
  };
  // the photograph (round 19b): an answer in the box, Dark Blue
  S.pshot19 = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pshot19&id=zzconf');
    ['theme-dark-blue', 'theme-wolfpack', 'theme-charcoal-gold', 'theme-light-sepia'].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add('theme-dark-blue'); await sleep(150);
    Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (l) { l.style.display = 'none'; });
    penumbra_vars.aiProxyUrl = 'ai_assist_chips.json'; penumbra_vars.aiAllowed = true; penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
    jipAjaxOn();
    var ok = await open('How should I look at the open ones?'); var picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); }
    await until(function () { return !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')); }, 4000); await sleep(400);
    R.chk.open = ok && picked && !!box() && !!(aiBox() && aiBox().querySelector('.ai-action-chip'));
  };

  // ---------------------------------------------------------------- pjbusy / pjbusyrm / pshotjb (jarbusy, 2026-10-23)
  // the user: "when the command palette is asking Jarvis/AI there should be a visible loading animation that grabs the users
  // attention". Asked through pjip's stand-in (an abortable $.ajax answering after jipDelay): the busy card stands where the
  // answer will land, in view (a long pasted question on a 600px-tall window: run.py emulates it), and moves (the bar slides,
  // the dots bounce, the lines shimmer); it is said once, through the footer's status span (the box's one live region), the
  // answer's place aria-busy meanwhile; an answer, an error, Esc (aborted) and a close that is not Esc (the request left
  // alive) each end it; its words and marks read AA in every theme of the registry (text 4.5:1, the moving marks 3:1), no text
  // faded by opacity; the error line that can replace it too. pjbusyrm: the same card under prefers-reduced-motion (run.py
  // emulates it): nothing moves, and it is still plainly busy (the words, a full bar, solid dots) in every theme.
  var JB_SAID = 'Jarvis is thinking. Esc cancels.';
  function busyCard() { var a = aiBox(); return a ? a.querySelector('.pnb-pal-ai-busy') : null; }
  function busyAnims() {   // the busy card's running CSS animations (an element taken out of the page loses its own)
    if (typeof document.getAnimations !== 'function') { return []; }
    return document.getAnimations().filter(function (an) {
      var t = an.effect && an.effect.target;
      return !!(t && t.isConnected && t.closest && t.closest('.pnb-pal-ai-busy')) && an.playState === 'running';
    });
  }
  function jbAnimsAlive() {   // any animation of the card's keyframes still alive anywhere in the page
    if (typeof document.getAnimations !== 'function') { return 0; }
    return document.getAnimations().filter(function (an) { return /^pnbPalAi/.test(an.animationName || '') && an.playState !== 'finished' && an.playState !== 'idle'; }).length;
  }
  function liveRegions(root) { return root ? root.querySelectorAll('[aria-live], [role="status"], [role="alert"], [role="log"]').length : -1; }
  function statusText() { var s = box() ? box().querySelector('.pnb-pal-status') : null; return s ? s.textContent : null; }
  function rgbaOf(s) {   // rgb() / rgba() / color(srgb r g b / a), as getComputedStyle gives them -> [r, g, b (0-255), a (0-1)]
    s = String(s || '').trim();
    var m = /^rgba?\(\s*([^)]*)\)$/.exec(s);
    if (m) { var p = m[1].split(/[\s,\/]+/).filter(Boolean).map(parseFloat); return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1]; }
    m = /^color\(srgb\s+([^)]*)\)$/.exec(s);
    if (m) { var q = m[1].split(/[\s\/]+/).filter(Boolean).map(parseFloat); return [q[0] * 255, q[1] * 255, q[2] * 255, q.length > 3 ? q[3] : 1]; }
    return null;
  }
  function over(top, under) { var a = top[3]; return [0, 1, 2].map(function (k) { return top[k] * a + under[k] * (1 - a); }).concat([1]); }
  function bgUnder(el) {   // the opaque colour behind el: its own background and its ancestors', blended down from the first opaque one
    var layers = [], n;
    for (n = el; n && n.nodeType === 1; n = n.parentElement) {
      var c = rgbaOf(getComputedStyle(n).backgroundColor);
      if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) { break; } }
    }
    var out = [255, 255, 255, 1], i;
    for (i = layers.length - 1; i >= 0; i--) { out = over(layers[i], out); }
    return out;
  }
  function lum(c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
  function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
  function textRatio(el) { if (!el) { return 0; } var bg = bgUnder(el), fg = rgbaOf(getComputedStyle(el).color); return fg ? ratio(over(fg, bg), bg) : 0; }
  function fillRatio(el, behind) { if (!el || !behind) { return 0; } var fg = rgbaOf(getComputedStyle(el).backgroundColor), bg = bgUnder(behind); return fg ? ratio(over(fg, bg), bg) : 0; }
  function faded(el, stop) { for (var n = el; n && n !== stop; n = n.parentElement) { if (parseFloat(getComputedStyle(n).opacity) < 1) { return true; } } return !el; }
  var jbReg = null;
  function themeRegistry() {   // run.py's theme_reg.json: every theme (id, isDark) and the variable blocks index.php emits after the stylesheets
    if (!jbReg) {
      try { var x = new XMLHttpRequest(); x.open('GET', 'theme_reg.json', false); x.send(); jbReg = JSON.parse(x.responseText); } catch (e) { jbReg = { css: '', themes: [] }; }
      if (jbReg.css && !document.getElementById('penumbra-theme-vars')) { var st = document.createElement('style'); st.id = 'penumbra-theme-vars'; st.textContent = jbReg.css; document.head.appendChild(st); }
    }
    return jbReg;
  }
  function jbTheme(t) {   // main.js applyTheme's classes: the theme's own (none for Default Light), data-theme, is-dark
    Array.prototype.slice.call(document.body.classList).forEach(function (c) { if (/^theme-/.test(c)) { document.body.classList.remove(c); } });
    if (t.id !== 'theme-default') { document.body.classList.add(t.id); }
    document.body.setAttribute('data-theme', t.id);
    document.body.classList.toggle('is-dark', !!t.isDark);
  }
  function jbSetup() {
    var was = { a: penumbra_vars.isAdmin, g: penumbra_vars.isGlobalAdmin, ai: penumbra_vars.aiAllowed, u: penumbra_vars.aiProxyUrl, d: jipDelay, cls: document.body.className, dt: document.body.getAttribute('data-theme') };
    penumbra_vars.aiProxyUrl = 'ai_assist_chips.json'; penumbra_vars.aiAllowed = true; penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
    jipAjaxOn(); jipReqs.length = 0;
    return was;
  }
  function jbRestore(was) {
    window.__jipReplyOverride = null; jipDelay = was.d; jipAjaxOff();
    penumbra_vars.isAdmin = was.a; penumbra_vars.isGlobalAdmin = was.g; penumbra_vars.aiAllowed = was.ai; penumbra_vars.aiProxyUrl = was.u;
    document.body.className = was.cls; if (was.dt === null) { document.body.removeAttribute('data-theme'); } else { document.body.setAttribute('data-theme', was.dt); }
  }
  async function jbAsk(text) {   // open, the Ask Jarvis row, Enter: true when the row ran
    var ok = await open(text); var picked = ok && await pickRow('Ask Jarvis:');
    if (picked) { key('Enter', { target: input() }); }
    await sleep(60);
    return !!picked;
  }
  function jbThemes(measure) {   // measure(theme) in every theme of the registry -> { n, bad: [...], worst: {...} }
    var reg = themeRegistry(), out = { n: 0, bad: [], worst: {} };
    reg.themes.forEach(function (t) {
      jbTheme(t);
      var r = measure(t);
      Object.keys(r).forEach(function (k) {
        var need = r[k][1], v = r[k][0];
        if (!(v >= need)) { out.bad.push(t.id + ' ' + k + ' ' + (Math.round(v * 100) / 100)); }
        if (!(k in out.worst) || v < out.worst[k][0]) { out.worst[k] = [Math.round(v * 100) / 100, t.id]; }
      });
      out.n++;
    });
    return out;
  }
  S.pjbusy = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pjbusy&id=zzconf');
    var was = jbSetup(); jipDelay = 1500;
    // 1. a long pasted question (the card pushed under the fold of a 600px-tall window): Enter shows the busy card at once, where
    // the answer will land and in view, large, with its words and the cancel hint; it moves; it is said once (a key typed while it
    // waits says nothing again) through the box's one live region; the answer's place is aria-busy
    var LONG = 'explain this query and why it is slow: SELECT ' + new Array(70).join('a.award_amount_to_date, a.sponsor_name, ') + 'a.fy FROM awards a WHERE a.fy = 2026';
    var picked = await jbAsk(LONG);
    var c = busyCard(), body = box() ? box().querySelector('.pnb-pal-body') : null, cr = c ? c.getBoundingClientRect() : null, br = body ? body.getBoundingClientRect() : null;
    var lab = c ? c.querySelector('.pnb-pal-ai-busytext') : null, hint = c ? c.querySelector('.pnb-pal-ai-hint') : null, dots = c ? c.querySelectorAll('.pnb-pal-ai-dots i') : [];
    var bar = c ? c.querySelector('.pnb-pal-ai-bar') : null, run = bar ? bar.querySelector('i') : null, skel = c ? c.querySelectorAll('.pnb-pal-ai-skel i') : [];
    R.info.shown = [picked, !!c, cr && [Math.round(cr.top), Math.round(cr.bottom), Math.round(cr.width), Math.round(cr.height)], br && [Math.round(br.top), Math.round(br.bottom), Math.round(br.width)], body ? [body.scrollTop, body.scrollHeight, body.clientHeight] : null,
                    lab ? lab.textContent : null, hint ? hint.textContent : null, dots.length, bar ? bar.getBoundingClientRect().height : null, window.innerHeight];
    R.chk.busyShown = picked && !!c && !!c.closest('.pnb-pal-ai-wait') && !!lab && lab.textContent === 'Jarvis is thinking' && !!hint && hint.textContent.replace(/\s+/g, ' ').trim() === 'Esc cancels'
      && cr.height >= 60 && cr.width >= 0.6 * br.width && dots.length === 3 && dots[0].offsetWidth >= 7 && !!bar && bar.getBoundingClientRect().height >= 3
      && Math.abs(bar.getBoundingClientRect().width - cr.width) <= 2 && skel.length >= 2 && parseInt(getComputedStyle(lab).fontWeight, 10) >= 600;
    R.chk.busyInView = !!c && !!br && body.scrollHeight > body.clientHeight && cr.top >= br.top - 1 && cr.bottom <= br.bottom + 1;
    var names = busyAnims().map(function (a) { return a.animationName; });
    var x0 = run ? run.getBoundingClientRect().left : null, tf0 = run ? getComputedStyle(run).transform : null;
    await sleep(260);
    var x1 = run ? run.getBoundingClientRect().left : null, tf1 = run ? getComputedStyle(run).transform : null;
    function count(nm) { return names.filter(function (n) { return n === nm; }).length; }
    R.info.moves = [names, x0, x1, tf0, tf1, !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)];
    R.chk.busyMoves = !!c && count('pnbPalAiBar') === 1 && count('pnbPalAiDot') === 3 && count('pnbPalAiShimmer') === skel.length && (x0 !== x1 || tf0 !== tf1);
    var said = statusText(), regBox = liveRegions(box()), regAi = liveRegions(aiBox()), stEl = box() ? box().querySelector('.pnb-pal-status') : null, muts = 0;
    var mo = new MutationObserver(function (l) { muts += l.length; }); if (stEl) { mo.observe(stEl, { childList: true, characterData: true, subtree: true }); }
    type(LONG + ' '); await sleep(40); type(LONG); await sleep(40);   // two keys typed while it waits: the box renders again
    mo.disconnect();
    R.info.said = [said, stEl ? stEl.getAttribute('aria-live') : null, regBox, regAi, muts, !!busyCard()];
    R.chk.busySaidOnce = said === JB_SAID && !!stEl && stEl.getAttribute('aria-live') === 'polite' && regBox === 1 && regAi === 0 && muts === 0 && !!busyCard();
    R.chk.busyMarked = !!aiBox() && aiBox().getAttribute('aria-busy') === 'true' && !!busyCard();
    // (asktidy, 2026-12-26) while it thinks no key but Esc does anything (nothing asked again, the focus stays), and the footer offers none;
    // its line stays as high; the three hints are back with the answer
    var hintsNow = function () { var f = box() ? box().querySelector('.pnb-pal-foot') : null; return [[].filter.call(f ? f.querySelectorAll('.pnb-pal-hint') : [], function (h) { return h.getClientRects().length > 0 && getComputedStyle(h).visibility === 'visible'; }).length, f ? f.getBoundingClientRect().height : 0]; };
    key('Enter', { target: input() }); key('ArrowDown', { target: input() }); key('Tab', { target: input() });
    var hintsWait = hintsNow(), keysIdle = !!busyCard() && jipReqs.length === 1 && document.activeElement === input();
    var shown1 = !!c;
    await until(function () { return !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')); }, 6000); await sleep(120);
    R.info.answer = [shown1, !!busyCard(), busyAnims().length, jbAnimsAlive(), aiBox() ? aiBox().getAttribute('aria-busy') : 'no box', statusText()];
    var hintsDone = hintsNow();
    R.info.hints = [hintsWait, keysIdle, hintsDone];
    R.chk.busyNoHints = keysIdle && hintsWait[0] === 0 && hintsDone[0] === 3 && hintsWait[1] > 0 && hintsWait[1] === hintsDone[1];
    R.chk.busyEndsOnAnswer = shown1 && !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')) && !busyCard() && jbAnimsAlive() === 0 && aiBox().getAttribute('aria-busy') === null && /answered/.test(statusText() || '');   // (wcag 4.1.3, 2026-11-06: 'answered' or 'Jarvis answered. Press Tab to read it.')
    // 2. an error ends it: the error line in its place (a live alert, as before), nothing left moving, not busy any more
    window.__jipReplyOverride = { status: 'error', message: 'Too many requests right now' }; jipDelay = 700;
    picked = await jbAsk('why does this report run slowly?'); var shown2 = !!busyCard() && busyAnims().length > 0;
    await until(function () { return !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-err')); }, 5000); await sleep(120);
    var err = aiBox() ? aiBox().querySelector('.pnb-pal-ai-err') : null;
    R.info.error = [picked, shown2, err ? err.textContent : null, !!busyCard(), jbAnimsAlive(), aiBox() ? aiBox().getAttribute('aria-busy') : 'no box', statusText()];
    R.chk.busyEndsOnError = shown2 && !!err && /Too many requests right now/.test(err.textContent) && !busyCard() && jbAnimsAlive() === 0 && aiBox().getAttribute('aria-busy') === null && statusText() !== JB_SAID;
    // the error line that replaced it reads 4.5:1 in every theme (its colour was a token no theme defines: a dark red on the dark themes)
    var ev = err ? jbThemes(function () { return { error: [textRatio(aiBox().querySelector('.pnb-pal-ai-err')), 4.5] }; }) : { n: 0, bad: ['no error line'], worst: {} };
    document.body.className = was.cls;
    R.info.errorThemes = [ev.n, ev.bad.slice(0, 8), ev.worst];
    R.chk.errorReadable = shown2 && ev.n >= 18 && !ev.bad.length;
    window.__jipReplyOverride = null;
    // 3. Esc while it waits: the request aborted, the box gone and nothing of the card left running
    jipReqs.length = 0; jipDelay = 5000;
    picked = await jbAsk('a question to cancel?'); var shown3 = !!busyCard() && busyAnims().length > 0;
    key('Escape', { target: input() }); await sleep(150);
    R.info.cancel = [picked, shown3, !!box(), !!document.querySelector('.pnb-pal-ai-busy'), jbAnimsAlive(), jipReqs.length, jipReqs[0] ? jipReqs[0].aborted : null];
    R.chk.busyEndsOnCancel = shown3 && !box() && !document.querySelector('.pnb-pal-ai-busy') && jbAnimsAlive() === 0 && jipReqs.length === 1 && jipReqs[0].aborted === true;
    // 4. a close that is not Esc (Ctrl+K again; the Esc chip cancels as the key does since jaredge): the box goes and the card with it;
    // the request lives on (its answer lands in the panel)
    jipReqs.length = 0; jipDelay = 900;
    picked = await jbAsk('a question to leave running?'); var shown4 = !!busyCard() && busyAnims().length > 0;
    var toggled = ctrlK(); await sleep(150);
    R.info.close = [picked, shown4, toggled, !!box(), !!document.querySelector('.pnb-pal-ai-busy'), jbAnimsAlive(), jipReqs.length, jipReqs[0] ? jipReqs[0].aborted : null];
    R.chk.busyEndsOnClose = shown4 && !box() && !document.querySelector('.pnb-pal-ai-busy') && jbAnimsAlive() === 0 && jipReqs.length === 1 && jipReqs[0].aborted === false;
    await sleep(1100);   // (the late answer lands in the panel's history, nothing in the page)
    // 5. every theme of the registry while it waits: the words 4.5:1 on the card, the hint and its Esc key 4.5:1, the dots and the
    // bar's runner 3:1 on what is behind them; no text faded by opacity
    jipDelay = 60000; jipReqs.length = 0;
    picked = await jbAsk('how do I total the awards by sponsor?');
    var tv = busyCard() ? jbThemes(function () {
      var cc = busyCard(), h = cc.querySelector('.pnb-pal-ai-hint'), b = cc.querySelector('.pnb-pal-ai-bar');
      return { label: [textRatio(cc.querySelector('.pnb-pal-ai-busytext')), 4.5], hint: [textRatio(h), 4.5], escKey: [textRatio(h && h.querySelector('.pnb-pal-kbd')), 4.5],
               dot: [fillRatio(cc.querySelector('.pnb-pal-ai-dots i'), cc), 3], bar: [fillRatio(b && b.querySelector('i'), b), 3] };
    }) : { n: 0, bad: ['no card'], worst: {} };
    document.body.className = was.cls;
    R.info.themes = [picked, tv.n, tv.bad.slice(0, 12), tv.worst];
    R.chk.busyThemes = picked && tv.n >= 18 && !tv.bad.length;
    var cf = busyCard(), fadedOnes = cf ? ['.pnb-pal-ai-busytext', '.pnb-pal-ai-hint', '.pnb-pal-ai-hint .pnb-pal-kbd'].filter(function (s) { return faded(cf.querySelector(s), box()); }) : ['no card'];
    R.info.faded = fadedOnes;
    R.chk.busyNoFade = !!cf && !fadedOnes.length;
    key('Escape', { target: input() }); await sleep(100);
    jbRestore(was);
    history.replaceState(null, '', window.location.pathname + '?scn=pjbusy');
  };
  S.pjbusyrm = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pjbusyrm&id=zzconf');
    var was = jbSetup(); jipDelay = 60000;
    var rm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    var picked = await jbAsk('how do I total the awards by sponsor?'); await sleep(100);
    var c = busyCard(), bar = c ? c.querySelector('.pnb-pal-ai-bar') : null, run = bar ? bar.querySelector('i') : null, dots = c ? c.querySelectorAll('.pnb-pal-ai-dots i') : [], skel = c ? c.querySelectorAll('.pnb-pal-ai-skel i') : [];
    var lab = c ? c.querySelector('.pnb-pal-ai-busytext') : null;
    var r0 = run ? run.getBoundingClientRect() : null, tf0 = run ? getComputedStyle(run).transform : null, op0 = dots.length ? getComputedStyle(dots[0]).opacity : null;
    await sleep(400);
    var r1 = run ? run.getBoundingClientRect() : null, tf1 = run ? getComputedStyle(run).transform : null, op1 = dots.length ? getComputedStyle(dots[0]).opacity : null;
    var stillNames = [run].concat(Array.prototype.slice.call(dots)).concat(Array.prototype.slice.call(skel)).filter(Boolean).map(function (e) { return getComputedStyle(e).animationName; });
    R.info.still = [rm, picked, !!c, busyAnims().length, jbAnimsAlive(), stillNames, r0 && r1 ? [r0.left, r1.left, r0.width, r1.width] : null, tf0, tf1, op0, op1];
    R.chk.rmStill = rm && picked && !!c && busyAnims().length === 0 && jbAnimsAlive() === 0 && stillNames.length >= 6 && stillNames.every(function (n) { return n === 'none'; })
      && r0.left === r1.left && tf0 === tf1 && op0 === op1;
    var cr = c ? c.getBoundingClientRect() : null, rr = run ? run.getBoundingClientRect() : null;
    R.info.obvious = [lab ? lab.textContent : null, cr ? [Math.round(cr.width), Math.round(cr.height)] : null, rr ? [Math.round(rr.width), Math.round(rr.height)] : null,
                      Array.prototype.map.call(dots, function (d) { return [getComputedStyle(d).opacity, d.offsetWidth]; }),
                      Array.prototype.map.call(skel, function (s) { return [Math.round(s.getBoundingClientRect().height), getComputedStyle(s).backgroundColor]; })];
    R.chk.rmObvious = rm && !!c && !!lab && lab.textContent === 'Jarvis is thinking' && cr.height >= 60 && !!rr && rr.width >= 0.9 * cr.width && rr.height >= 3
      && dots.length === 3 && Array.prototype.every.call(dots, function (d) { return getComputedStyle(d).opacity === '1' && d.offsetWidth >= 7; })
      && skel.length >= 2 && Array.prototype.every.call(skel, function (s) { var bc = rgbaOf(getComputedStyle(s).backgroundColor); return s.getBoundingClientRect().height >= 6 && !!bc && bc[3] > 0; });
    var tv = c ? jbThemes(function () {
      var cc = busyCard(), b = cc.querySelector('.pnb-pal-ai-bar');
      return { label: [textRatio(cc.querySelector('.pnb-pal-ai-busytext')), 4.5], dot: [fillRatio(cc.querySelector('.pnb-pal-ai-dots i'), cc), 3], bar: [fillRatio(b && b.querySelector('i'), b), 3] };
    }) : { n: 0, bad: ['no card'], worst: {} };
    document.body.className = was.cls;
    R.info.themes = [tv.n, tv.bad.slice(0, 12), tv.worst];
    R.chk.rmThemes = rm && tv.n >= 18 && !tv.bad.length;
    key('Escape', { target: input() }); await sleep(100);
    jbRestore(was);
    history.replaceState(null, '', window.location.pathname + '?scn=pjbusyrm');
  };
  // pjbusyhc: forced colours (Windows High Contrast; run.py emulates it): the browser drops author fills, so the dots and the bar
  // would vanish into the card; they take the Highlight colour (main.css's forced-colors rule: a fill that carries meaning gets
  // the Highlight pair), the words stay readable
  S.pjbusyhc = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pjbusyhc&id=zzconf');
    var was = jbSetup(); jipDelay = 60000;
    var fc = !!(window.matchMedia && window.matchMedia('(forced-colors: active)').matches);
    var picked = await jbAsk('how do I total the awards by sponsor?'); await sleep(100);
    var c = busyCard(), bar = c ? c.querySelector('.pnb-pal-ai-bar') : null, run = bar ? bar.querySelector('i') : null, dots = c ? c.querySelectorAll('.pnb-pal-ai-dots i') : [];
    var lab = c ? c.querySelector('.pnb-pal-ai-busytext') : null, rd = dots.length ? fillRatio(dots[0], c) : 0, rb = fillRatio(run, bar), rl = textRatio(lab);
    R.info.hc = [fc, picked, !!c, c ? getComputedStyle(c).backgroundColor : null, dots.length ? getComputedStyle(dots[0]).backgroundColor : null, run ? getComputedStyle(run).backgroundColor : null,
                 lab ? getComputedStyle(lab).color : null, Math.round(rd * 100) / 100, Math.round(rb * 100) / 100, Math.round(rl * 100) / 100];
    R.chk.hcMarks = fc && picked && !!c && dots.length === 3 && rd >= 3 && rb >= 3 && rl >= 4.5;
    key('Escape', { target: input() }); await sleep(100);
    jbRestore(was);
    history.replaceState(null, '', window.location.pathname + '?scn=pjbusyhc');
  };
  // the photograph: the busy card mid-animation (run.py: PNB_JBTHEME picks the theme, PNB_JBRM=1 the reduced-motion form, PNB_JBHC=1 forced colours)
  S.pshotjb = async function () {
    var th = (/[?&]theme=([a-z-]+)/.exec(location.search) || [])[1] || 'theme-default';
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pshotjb&id=zzconf');
    Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (l) { l.style.display = 'none'; });
    var reg = themeRegistry(), t = reg.themes.filter(function (x) { return x.id === th; })[0] || { id: th, isDark: false };
    jbTheme(t); await sleep(150);
    jbSetup(); jipDelay = 60000;
    var picked = await jbAsk('How do I total the awards by sponsor?'); await sleep(450);
    R.chk.open = picked && !!box() && !!busyCard();
  };

  // ---------------------------------------------------------------- pshow (round 20)
  // hidden columns as top-level rows: Show all hidden columns (greyed when nothing is hidden), one Show COLUMN per hidden
  // column (the menu's own show-k on the old neighbour), Show the row numbers; none when Column Organization is closed
  function nameOf(th) {
    if (!th) return '';
    var c = th.cloneNode(true), junk = c.querySelectorAll('.sort-icon, .sr-only, button, [aria-hidden="true"], [class*="grip"]');
    for (var i = 0; i < junk.length; i++) { if (junk[i].parentNode) junk[i].parentNode.removeChild(junk[i]); }
    return (c.textContent || '').replace(/\s+/g, ' ').trim() || th.getAttribute('data-colname');
  }
  function MM() { return (window.Penumbra && window.Penumbra.colMenu) || null; }
  function menuAct(th, act) { var m = MM(); if (!m || !th) return null; return m.items(th, null).filter(function (it) { return it.act === act; })[0] || null; }
  S.pshow = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pshow&id=zzconf');
    var a = A(), saved = a ? JSON.parse(JSON.stringify(a.layout())) : null;
    function hiddenNames() { var l = a.layout(); return l.cols.filter(function (c) { return !c.visible; }).map(function (c) { return c.colName; }); }
    function showRows() { return rows().filter(function (r) { return /^Show /.test(r.text); }); }
    var h0 = hiddenNames(), names0 = h0.map(function (n) { return nameOf(fth(n)) || n; }); R.info.h0 = [h0, names0];
    var ok = await open('unhide'); await sleep(200);
    var sa = row('Show all hidden columns'); R.info.sa = [sa, texts().slice(0, 8)];
    R.chk.showAllRow = ok && h0.length > 0 && !!sa && !sa.off && sa.sub.indexOf(h0.length + ' hidden') === 0;
    await open('bring back'); await sleep(200);
    var more = rows().filter(function (r) { return r.more; })[0];   // the Actions cap (8): the rest sit behind "Show N more"
    if (more) { await pickRow(more.text); await enter(); await sleep(200); }
    var ones = showRows().filter(function (r) { return r.text !== 'Show all hidden columns' && r.text !== 'Show the row numbers'; }); R.info.ones = [!!more, ones.length, ones.slice(0, 3)];
    R.chk.showOneRows = ones.length === h0.length && names0.every(function (n) { return ones.some(function (r) { return r.text === 'Show ' + n && !r.off; }); });
    var first = h0[0], firstName = names0[0];
    var picked = await pickRow('Show ' + firstName); if (picked) { await enter(); } await sleep(600);
    var l1 = a.layout(), c1 = l1.cols.filter(function (c) { return c.colName === first; })[0], th1 = fth(first);
    R.info.one = [picked, c1, th1 ? th1.style.display : null, hiddenNames(), (window.__toasts || []).slice(-1)];
    R.chk.showOneRuns = picked && !box() && !!c1 && c1.visible === true && !!th1 && th1.style.display !== 'none' && hiddenNames().length === h0.length - 1;
    await open('show all hidden'); picked = await pickRow('Show all hidden columns'); if (picked) { await enter(); } await sleep(600);
    R.info.all = [picked, hiddenNames()];
    R.chk.showAllRuns = picked && !box() && hiddenNames().length === 0;
    await open('unhide'); await sleep(200);
    var sa2 = row('Show all hidden columns'); R.info.sa2 = [sa2, showRows()];
    R.chk.allShownGreyed = !!sa2 && sa2.off && sa2.why === 'Every column is shown' && showRows().length === 1;
    key('Escape', { target: input() }); await sleep(30);
    // the row numbers hidden through the menu's own item, shown back through the row
    var hideN = menuAct(fth('#'), 'hide'); if (hideN && hideN.run) { hideN.run(); } await sleep(400);
    var numHidden = !!(a.layout().num && !a.layout().num.visible);
    await open('row numbers'); await sleep(200);
    var rn = row('Show the row numbers'); R.info.rn = [numHidden, rn, texts().slice(0, 6)];
    picked = await pickRow('Show the row numbers'); if (picked) { await enter(); } await sleep(600);
    R.chk.rowNumbers = numHidden && !!rn && !rn.off && picked && !!(a.layout().num && a.layout().num.visible);
    // Column Organization closed to the viewer: the menu has no Show list, the box no Show rows (a column hidden first)
    var hideL = menuAct(fth('V_LINK'), 'hide'); if (hideL && hideL.run) { hideL.run(); } await sleep(400);
    var wasAdmin = penumbra_vars.isAdmin, wasHide = window._penumbraHideColumns;
    penumbra_vars.isAdmin = false; window._penumbraHideColumns = true;
    await open('unhide'); await sleep(200);
    R.info.restricted = [a.restricted(), hiddenNames(), showRows(), texts().slice(0, 4)];
    R.chk.restrictedNone = a.restricted() && hiddenNames().length === 1 && showRows().length === 0;
    key('Escape', { target: input() }); await sleep(30);
    // (2026-12-04, optsplit) Column options... picks a column under Column Organization (the column options are their own
    // View Option now); Column Options closed too, the column's row is greyed with that reason
    async function optsPick() {
      if (!(await open('column options'))) return null;
      await sleep(150);
      if (!(await pickRow('Column options'))) return { mode: modeOf(), r: null, rows: texts().slice(0, 4) };
      await enter(); await sleep(200);
      var r = rows().filter(function (x) { return x.text === 'V_NAME'; })[0] || null;
      var out = { mode: modeOf(), r: r ? [r.text, !!r.off, r.why || ''] : null };
      key('Escape', { target: input() }); await sleep(30);
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
      return out;
    }
    var oOpen = await optsPick();
    window._penumbraHideColOptions = true;
    var oShut = await optsPick();
    window._penumbraHideColOptions = false;
    R.info.optsPick = [oOpen, oShut];
    R.chk.optsOrgOpen = !!oOpen && oOpen.mode === 'pick' && !!oOpen.r && !oOpen.r[1];
    R.chk.optsShutWhy = !!oShut && oShut.mode === 'pick' && !!oShut.r && oShut.r[1] && oShut.r[2] === 'Column options are closed to you on this report';
    penumbra_vars.isAdmin = wasAdmin; window._penumbraHideColumns = wasHide;
    if (saved && a.applyLayout) { try { a.applyLayout(saved); } catch (e) { } } await sleep(300);
  };

  // ---------------------------------------------------------------- pjump (round 20)
  // row / page jumps on the flat table (300 rows, 200 per page): the label and the lead, the page turned and the row
  // marked + selected, #N, a bare number ranked lower, pages, first / last / top / bottom, out of range greyed, the
  // filter's own order, Rows = All fills the row itself (findHost.fillRow), no pages under Rows = All
  S.pjump = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pjump&id=zzconf');
    R.info.cellSel = await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 5000);   // cell selection loads after the page (as prow waits for it)
    var hiddenUp = $('#resultsTable').parents().filter(function () { return $(this).css('display') === 'none'; }); hiddenUp.show(); $('#resultsTable').show(); await sleep(100);
    var rs = document.getElementById('rowsPerPageSelector'), pi = document.getElementById('pageInfo'), ts = document.getElementById('tableSearch');
    function setRpp(v) { rs.value = v; $(rs).trigger('change'); }
    function kept() { return Array.prototype.filter.call(document.querySelectorAll('#resultsTable > tbody > tr'), function (tr) { return !tr.classList.contains('search-hidden'); }); }
    function pageText() { return pi ? pi.textContent.replace(/\s+/g, ' ').trim() : ''; }
    function spot() { return document.querySelector('#resultsTable tr.pnb-pal-rowspot'); }
    function spotted(tr) { return !!tr && tr.classList.contains('pnb-pal-rowspot'); }   // (an earlier jump's mark lasts 2.5 s: test the row, not the first marked)
    function applySearchText(text) { var out = document.getElementById('reportSnippetOutput'), a = document.createElement('a'); a.className = 'snippet-action'; a.setAttribute('data-action-name', 'search'); a.setAttribute('data-action-value', text); a.setAttribute('href', '#'); out.appendChild(a); a.click(); a.remove(); }
    function activeTr() { var C = window.Penumbra && window.Penumbra.cellSel, td = (C && C.active) ? C.active() : null; return td ? td.closest('tr') : null; }
    function go() { return rows().filter(function (r) { return r.section === 'Go to' || (r.section === 'Top match' && /^Go to /.test(r.text)); }); }
    setRpp('200'); await sleep(400);
    var n0 = kept().length; R.info.boot = [n0, pageText(), rs ? rs.value : null, !!pi];
    var ok = await open('row 250'); await sleep(200);
    var g1 = go()[0]; R.info.g1 = [g1, texts().slice(0, 4), selIdx()];
    R.chk.rowLabel = ok && n0 === 300 && !!g1 && g1.text === 'Go to row 250 (of 300)' && !g1.off && rowIndex('Go to row 250') === 0 && selIdx() === 0;
    var picked = await pickRow('Go to row 250'); if (picked) { await enter(); } await sleep(500);
    var k = kept(), t250 = k[249], sp = spot();
    var C = window.Penumbra && window.Penumbra.cellSel, tdA = t250 ? t250.querySelector('td[data-column]:not([data-column="#"])') : null;
    R.info.jump = [picked, pageText(), t250 ? t250.style.display : null, !!sp, sp === t250, activeTr() === t250, C && C.active() ? C.active().outerHTML.slice(0, 80) : null, document.activeElement ? document.activeElement.tagName : null];
    R.chk.rowJump = picked && !box() && pageText() === 'Page 2 of 2' && !!t250 && t250.style.display !== 'none' && sp === t250 && activeTr() === t250;
    await open('#120'); await sleep(200); var g2 = go()[0]; R.info.g2 = [g2, selIdx(), rowIndex('Go to row 120')];
    R.chk.hashForm = !!g2 && g2.text === 'Go to row 120 (of 300)' && selIdx() === rowIndex('Go to row 120');
    await open('100'); await sleep(200); var g3 = go()[0], i3 = rowIndex('Go to row 100'); R.info.g3 = [g3, i3, selIdx(), texts().slice(0, 4)];
    var bare = !!g3 && g3.text === 'Go to row 100 (of 300)' && i3 > 0 && selIdx() !== i3;
    await open('row 100'); await sleep(200); R.info.g3b = [rowIndex('Go to row 100'), selIdx()];
    R.chk.bareLower = bare && rowIndex('Go to row 100') === 0 && selIdx() === 0;
    key('Escape', { target: input() }); await sleep(30);
    await open('page 1'); await sleep(200); var gp = go()[0]; R.info.gp = gp;
    picked = await pickRow('Go to page 1'); if (picked) { await enter(); } await sleep(500);
    var k1 = kept();
    R.info.page = [picked, pageText(), k1[0].style.display, k1[200].style.display, spot() === k1[0]];
    R.chk.pageJump = !!gp && gp.text === 'Go to page 1 (of 2)' && !gp.off && picked && pageText() === 'Page 1 of 2' && k1[0].style.display !== 'none' && k1[200].style.display === 'none' && spotted(k1[0]);
    await open('last page'); await sleep(200); var gl = go()[0]; R.info.gl = gl;
    picked = await pickRow('Go to the last page'); if (picked) { await enter(); } await sleep(500);
    R.chk.lastPage = !!gl && gl.text === 'Go to the last page (2 of 2)' && picked && pageText() === 'Page 2 of 2' && spotted(kept()[200]);
    await open('top'); await sleep(200); var gt = go()[0]; R.info.gt = [gt, texts().slice(0, 3)];
    picked = await pickRow('Go to the first row'); if (picked) { await enter(); } await sleep(500);
    R.chk.top = !!gt && gt.text === 'Go to the first row' && picked && pageText() === 'Page 1 of 2' && spotted(kept()[0]);
    await open('bottom'); await sleep(200); var gb = go()[0]; R.info.gb = gb;
    picked = await pickRow('Go to the last row'); if (picked) { await enter(); } await sleep(500);
    R.chk.bottom = !!gb && gb.text === 'Go to the last row (300)' && picked && pageText() === 'Page 2 of 2' && spotted(kept()[299]);
    await open('row 999'); await sleep(200); var g9 = go()[0];
    await open('page 9'); await sleep(200); var p9 = go()[0]; R.info.range = [g9, p9];
    R.chk.outOfRange = !!g9 && g9.off && g9.why === 'The table has 300 rows' && !!p9 && p9.off && p9.why === 'The table has 2 pages';
    key('Escape', { target: input() }); await sleep(30);
    // the filter's own order: row 1 is the first row the search keeps
    await open('v_status = open'); picked = await pickRow('Filter: '); if (picked) { await enter(); } await sleep(900);
    var kf = kept(), nf = kf.length, firstDom = document.querySelector('#resultsTable > tbody > tr'); R.info.filt = [picked, ts ? ts.value : null, nf, kf[0] !== firstDom];
    await open('row 1'); await sleep(200); var gf = go()[0]; R.info.gf = gf;
    picked = await pickRow('Go to row 1'); if (picked) { await enter(); } await sleep(500);
    R.chk.filterOrder = nf > 0 && nf < 300 && !!gf && gf.text === 'Go to row 1 (of ' + nf + ')' && gf.sub.indexOf('in the current filter') === 0 && picked && spotted(kf[0]) && kf[0] !== firstDom;
    applySearchText(''); await sleep(900);   // the snippet's own search action with nothing: the filter off (the Clear button is not wired in the harness)
    R.info.cleared = [ts ? ts.value : null, kept().length];
    // Rows = All: no page to turn to, the row's own fill through findHost.fillRow
    var FH = window.Penumbra.findHost, fillWas = FH.fillRow, fills = [];
    FH.fillRow = function (tr) { fills.push(tr); return fillWas.apply(this, arguments); };
    setRpp('all'); await sleep(400);
    await open('row 150'); picked = await pickRow('Go to row 150'); if (picked) { await enter(); } await sleep(500);
    var k150 = kept()[149]; R.info.fill = [picked, fills.length, fills[0] === k150, pageText()];
    R.chk.lazyFill = picked && fills.length === 1 && fills[0] === k150 && spotted(k150);
    FH.fillRow = fillWas;
    await open('page 2'); await sleep(200); var pa = go()[0]; R.info.pa = pa;
    R.chk.noPagesWhenAll = !!pa && pa.off && pa.why === 'Rows per page is All: one page';
    key('Escape', { target: input() }); await sleep(30);
    setRpp('200'); await sleep(300);
  };

  // ---------------------------------------------------------------- pverb (round 20)
  // a leading verb: filter / search / where / filter by / search for to the filter rows, find / look for / find in to
  // Find, the row first and selected; a verb later in the text stays; a shown column named FILTER keeps its name
  S.pverb = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pverb&id=zzconf');
    var hiddenUp = $('#resultsTable').parents().filter(function () { return $(this).css('display') === 'none'; }); hiddenUp.show(); $('#resultsTable').show(); await sleep(100);
    var ts = document.getElementById('tableSearch');
    function first() { return rows()[0] || {}; }
    function exact(t) { return rows().some(function (r) { return r.text === t; }); }
    var ok = await open('filter v_status = open'); await sleep(200); R.info.f1 = [texts().slice(0, 3), selIdx()];
    R.chk.verbFilterCond = ok && first().text === 'Filter: V_STATUS = open' && first().section === 'Top match' && selIdx() === 0;
    await open('search for acme'); await sleep(200); R.info.f2 = [texts().slice(0, 3), selIdx()];
    R.chk.verbSearchFor = first().text === 'Filter this report for acme' && selIdx() === 0;
    await open('find acme'); await sleep(200); R.info.f3 = [texts().slice(0, 3), selIdx()];
    R.chk.verbFind = first().text === 'Find acme in the table' && selIdx() === 0;
    await open('look for acme'); await sleep(200);
    R.chk.verbLookFor = first().text === 'Find acme in the table' && selIdx() === 0;
    await open('where v_amount > 5'); await sleep(200); R.info.f5 = [texts().slice(0, 3), selIdx()];
    R.chk.verbWhere = first().text === 'Filter: V_AMOUNT > 5' && selIdx() === 0;
    await open('filter by v_status'); await sleep(200); R.info.f6 = [texts().slice(0, 3), selIdx()];
    R.chk.verbFilterBy = first().text === 'Filter by V_STATUS...' && selIdx() === 0;
    await open('acme filter'); await sleep(200); R.info.f7 = texts().slice(0, 4);
    R.chk.midTextKept = exact('Filter this report for acme filter') && !exact('Filter this report for acme');
    var thL = fth('V_LINK'), wasCol = thL.getAttribute('data-colname');
    thL.setAttribute('data-colname', 'FILTER');
    await open('filter open'); await sleep(200); R.info.f8 = texts().slice(0, 4);
    R.chk.colNameKept = exact('Filter this report for filter open') && !exact('Filter this report for open');
    thL.setAttribute('data-colname', wasCol);
    key('Escape', { target: input() }); await sleep(30);
    await open('filter v_status = open'); await enter(); await sleep(900);
    R.info.run = [ts ? ts.value : null, !!box()];
    R.chk.runsOnEnter = !box() && !!ts && ts.value === 'V_STATUS = open';
    await open('clear the filter'); var picked = await pickRow('Clear the filter'); if (picked) { await enter(); } await sleep(600);
  };
  // the photograph (round 20): "row 250" as an admin, Go to first, Dark Blue
  S.pshot20 = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pshot20&id=zzconf');
    ['theme-dark-blue', 'theme-wolfpack', 'theme-charcoal-gold', 'theme-light-sepia'].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add('theme-dark-blue'); await sleep(150);
    Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (l) { l.style.display = 'none'; });
    var hiddenUp = $('#resultsTable').parents().filter(function () { return $(this).css('display') === 'none'; }); hiddenUp.show(); $('#resultsTable').show(); await sleep(100);
    penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
    var ok = await open('row 250'); await sleep(300);
    R.chk.open = ok && !!box() && rowIndex('Go to row 250') === 0;
  };

  // ---------------------------------------------------------------- pnote (round 21)
  // "add a note": the Report journal's composer with the typed text as a draft (nothing posted), the chart's notes,
  // the selected row's own item (the menu's) - the row wins over the report-level rows; the prefill reaches the card
  function r21Vars() {
    if (!penumbra_vars.currentUserKey) penumbra_vars.currentUserKey = 'bplimon';
    if (!penumbra_vars.shibboleth) penumbra_vars.shibboleth = { email: 'me@ncsu.edu' };
    penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
  }
  S.pnote = async function () {
    await boot(); await ready(); r21Vars();
    history.replaceState(null, '', window.location.pathname + '?scn=pnote&id=zzconf');
    R.info.cellSel = await until(function () { return !!(window.Penumbra && window.Penumbra.cellSel); }, 5000);
    var wrap = document.getElementById('journalBtnWrap'); if (wrap) wrap.style.display = '';
    var J = window.PenumbraJournal; R.info.journal = [!!J, !!(J && J.compose), !!document.getElementById('journalLightbox'), !!document.getElementById('journalNoteText')];
    try { var jr = await fetch('penumbra_journal.js'); R.info.jfile = [jr.status, (await jr.text()).length, Array.prototype.map.call(document.scripts, function (sc) { return (sc.src || '').split('/').pop(); }).filter(Boolean).slice(-6)]; } catch (e) { R.info.jfile = String(e); }
    // the journal's POSTs, counted (the stub endpoint answers them): a draft must never post
    var posts = [], ajaxWas = $.ajax;
    $.ajax = function (o) { try { if (o && /manage_journal/.test(String(o.url || '')) && String(o.method || o.type || 'GET').toUpperCase() === 'POST' && !/"action":"mark_seen"/.test(String(o.data || ''))) { posts.push((o.data instanceof FormData) ? 'formdata' : String(o.data).slice(0, 80)); } } catch (e) { } return ajaxWas.apply(this, arguments); };   // a note posted = any POST but the panel's own mark_seen ('add', a reply, an edit, a multipart)
    var postClicks = 0; document.addEventListener('click', function (e) { if (e.target && e.target.id === 'journalPostBtn') postClicks++; }, true);
    function notes() { return rows().filter(function (r) { return r.section === 'Notes' || (r.section === 'Top match' && /note/i.test(r.text)); }); }
    var ok = await open('add a note budget overrun'); await sleep(200);
    var n1 = notes(); R.info.n1 = [n1, texts().slice(0, 3), selIdx()];
    R.chk.journalRow = ok && !!n1[0] && n1[0].text === 'Add a note to the Report journal' && !n1[0].off && rowIndex('Add a note to the Report journal') === 0 && selIdx() === 0 && /"budget overrun" goes in as a draft/.test(n1[0].sub);
    var picked = await pickRow('Add a note to the Report journal'); if (picked) { await enter(); } await sleep(900);
    var lb = document.getElementById('journalLightbox'), nt = document.getElementById('journalNoteText');
    R.info.jp = [picked, lb ? $(lb).is(':visible') : null, nt ? nt.textContent : null, posts, postClicks];
    R.chk.journalPrefilled = picked && !box() && !!lb && $(lb).is(':visible') && !!nt && nt.textContent === 'budget overrun';
    await sleep(600);
    R.chk.notPosted = picked && posts.length === 0 && postClicks === 0 && !!nt && nt.textContent === 'budget overrun';
    $(lb).hide(); await sleep(100);
    // a chart with its note button on the page: its row, the click, the prefill handed to the card
    var cw = document.createElement('button'); cw.type = 'button'; cw.className = 'journal-chartwhole-btn'; cw.setAttribute('data-cw-key', 'k1'); cw.setAttribute('data-cw-snap', JSON.stringify({ Chart: 'Spend by vendor' }));
    document.body.appendChild(cw);
    var cwClicks = 0; $(cw).on('click', function (e) { cwClicks++; e.stopPropagation(); });   // counted on the button itself; the page's own card opener (main.js, delegated) is kept out of it: it needs a real chart
    var pre = [], preWas = window.Penumbra.noteCardPrefill; window.Penumbra.noteCardPrefill = function (t) { pre.push(t); return true; };
    await open('comment: looks high'); await sleep(200);
    var n2 = notes(); R.info.n2 = n2.map(function (r) { return r.text; });
    var cr = n2.filter(function (r) { return /^Add a note to the chart/.test(r.text); })[0];
    R.chk.chartRow = !!cr && /Spend by vendor/.test(cr.text) && n2.length === 2 && n2[0].text === 'Add a note to the Report journal';
    picked = await pickRow('Add a note to the chart'); if (picked) { await enter(); } await sleep(400);
    R.info.cp = [picked, cwClicks, pre];
    R.chk.chartPrefill = picked && cwClicks === 1 && pre.length >= 1 && pre[0] === 'looks high';
    cw.remove(); pre.length = 0;
    // a cell selected on a row that takes notes: the row's own item only, named, the prefill handed on
    var th = fth('V_NAME'), tr = document.querySelector('#resultsTable tbody tr'), td = tr.querySelector('td[data-column="' + th.getAttribute('data-column') + '"]');
    var ntd = document.createElement('td'); ntd.className = 'journal-notes-col'; var nb = document.createElement('button'); nb.type = 'button'; nb.className = 'journal-notes-btn'; nb.setAttribute('data-row-key', 'k1'); ntd.appendChild(nb); tr.appendChild(ntd);
    var nbClicks = 0; nb.addEventListener('click', function () { nbClicks++; }, true);
    var act = window.Penumbra.cellSel.activate(td); await sleep(50);
    await open('note budget'); await sleep(200);
    var n3 = notes(); R.info.n3 = [act, n3, selIdx()];
    R.chk.rowRow = act && n3.length === 1 && n3[0].text === 'Add a note to this row' && /^row \d+, V_NAME; "budget" goes in as a draft/.test(n3[0].sub) && selIdx() === rowIndex('Add a note to this row');
    picked = await pickRow('Add a note to this row'); if (picked) { await enter(); } await sleep(400);
    R.info.rp = [picked, nbClicks, pre];
    R.chk.rowPrefill = picked && nbClicks === 1 && pre.length >= 1 && pre[0] === 'budget';
    window.Penumbra.noteCardPrefill = preWas; ntd.remove();
    // (final sweep) the journal's module not loaded yet (live loads it on the button's first click): the row still lists on the
    // button, Enter clicks the button, and the draft lands once the module reports its composer; without any surface, one greyed row
    var Jwas = window.PenumbraJournal; window.PenumbraJournal = undefined;
    var jbClicks = 0, jbEl = document.getElementById('journalBtn'); $(jbEl).on('click.zz', function () { jbClicks++; setTimeout(function () { window.PenumbraJournal = Jwas; }, 300); });   // the "loader": the module appears later
    await open('add a note lazy draft'); await sleep(200); var nl = notes()[0]; R.info.lazy = [nl, typeof window.PenumbraJournal];
    picked = await pickRow('Add a note to the Report journal'); if (picked) { await enter(); } await sleep(1500);
    var nt2 = document.getElementById('journalNoteText'); R.info.lazyAfter = [picked, jbClicks, nt2 ? nt2.textContent : null, posts];
    // (palsweep, 2026-11-22) the composer still holds the unposted draft an earlier step left ("budget overrun"): the new words go after it
    R.chk.lazyJournal = !!nl && !nl.off && picked && jbClicks === 1 && !!nt2 && nt2.textContent === 'budget overrun lazy draft' && posts.length === 0;
    $(jbEl).off('click.zz'); window.PenumbraJournal = Jwas; $(document.getElementById('journalLightbox')).hide(); await sleep(100);
    var wrapEl = document.getElementById('journalBtnWrap'); if (wrapEl) wrapEl.style.display = 'none';
    await open('add a note'); await sleep(200); var gn = notes().filter(function (r) { return r.text === 'Add a note'; })[0]; R.info.noSurface = [gn, notes().map(function (r) { return r.text; })];
    R.chk.noSurfaceGreyed = !!gn && gn.text === 'Add a note' && gn.off && /journal is off/.test(gn.why);
    if (wrapEl) wrapEl.style.display = '';
    key('Escape', { target: input() }); await sleep(30);
    $.ajax = ajaxWas;
  };

  // ---------------------------------------------------------------- pmail (round 21)
  // "send this report to ...": the row and its lead, the Email dialog opened with the addresses as chips through the
  // dialog's own tokenizer and the name left for its directory list, "Open it in your view" ticked, nothing sent,
  // an address the dialog rejects greyed with the reason, several addresses, the Email action's own gate
  var DIR_STUB = '[{"label": "Smith, Bob (bob)", "value": "bob@ncsu.edu", "fname": "Bob", "lname": "Smith", "username": "bob"}]';
  S.pmail = async function () {
    await boot(); await ready(); r21Vars();
    history.replaceState(null, '', window.location.pathname + '?scn=pmail&id=zzconf');
    var hiddenUp = $('#resultsTable').parents().filter(function () { return $(this).css('display') === 'none'; }); hiddenUp.show(); $('#resultsTable').show(); await sleep(100);
    var btn = document.getElementById('emailTableBtn'), lb = document.getElementById('emailLightbox');
    R.info.have = [!!btn, btn ? $(btn).is(':visible') : null, !!lb, !!document.getElementById('emailInputReal'), typeof window.commitPendingRecipients, typeof window.penumbraLooksLikeEmail];
    var sends = 0; document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#sendEmailBtn')) sends++; }, true);
    var shares = [], ajaxWas = $.ajax;
    var dirCalls = [];
    $.ajax = function (o) { try { if (o && /share\.php/.test(String(o.url || '')) && !(o.data && String(o.data.quota_only) === '1')) { shares.push(String(o.url)); }   // (emailplus, 2026-12-06) quota_only asks what is left of this hour's sends: it is no send
      if (o && /get_email_recipients/.test(String(o.url || ''))) {   // the directory, answered here (the harness's $.ajax answers from its fixture: {} for anything else)
        dirCalls.push(JSON.stringify(o.data || null)); setTimeout(function () { if (o.success) { o.success(JSON.parse(DIR_STUB)); } }, 30);
        return { done: function () { return this; }, fail: function () { return this; }, always: function () { return this; } };
      } } catch (e) { } return ajaxWas.apply(this, arguments); };
    var fetchWas = window.fetch; window.fetch = function (u) { try { if (/share\.php/.test(String(u))) { shares.push(String(u)); } } catch (e) { } return fetchWas.apply(this, arguments); };
    function mrows() { return rows().filter(function (r) { return r.section === 'Email' || (r.section === 'Top match' && /^Email this report/.test(r.text)); }); }
    function chips() { return Array.prototype.map.call(document.querySelectorAll('#emailRecipientContainer .email-capsule'), function (c) { return (c.getAttribute('data-email') || c.textContent).replace(/\s+/g, ' ').trim(); }); }
    var ok = await open('send this report to a@x.edu, bob,'); await sleep(200);   // (round 22) the comma finishes the name: a complete name, for the directory
    var m1 = mrows()[0]; R.info.m1 = [m1, texts().slice(0, 3), selIdx()];
    R.chk.rowValid = ok && !!m1 && m1.text === 'Email this report to a@x.edu, bob' && !m1.off && rowIndex('Email this report to') === 0 && selIdx() === 0;
    var picked = await pickRow('Email this report to'); if (picked) { await enter(); } await sleep(1200);
    var inp = document.getElementById('emailInputReal');
    R.info.open = [picked, lb ? $(lb).is(':visible') : null, chips(), inp ? inp.value : null];
    R.chk.opensPrefilled = picked && !box() && !!lb && $(lb).is(':visible') && chips().some(function (c) { return /a@x\.edu/.test(c); }) && !chips().some(function (c) { return /bob/.test(c) && !/@/.test(c); }) && !!inp && inp.value === 'bob';
    // the directory list the dialog opens on the name (the stub endpoint answers it): a pick there is the dialog's own
    var menuItem = await until(function () { var it = document.querySelector('.ui-autocomplete .ui-menu-item'); return !!(it && it.offsetParent); }, 3000);
    var mi = document.querySelector('.ui-autocomplete .ui-menu-item'); var acI = $(inp).data('ui-autocomplete'); R.info.menu = [menuItem, mi ? mi.textContent.trim() : null, dirCalls, document.activeElement ? document.activeElement.id : null, !!acI, acI ? acI.menu.element.is(':visible') : null, acI ? acI.menu.element.html().slice(0, 200) : null, document.querySelectorAll('.ui-autocomplete').length];
    if (mi) { $(mi).trigger('click'); if (mi.querySelector('div')) { mi.querySelector('div').click(); } } await sleep(400);
    R.info.afterPick = chips();
    R.chk.directoryList = menuItem && chips().some(function (c) { return /bob@ncsu\.edu/.test(c); });
    var inc = document.getElementById('emailIncludeLink'), asv = document.getElementById('emailLinkAsView'), warn = document.getElementById('emailWarnings');
    R.info.view = [inc ? inc.checked : null, asv ? asv.checked : null, asv ? asv.disabled : null, warn ? warn.textContent.replace(/\s+/g, ' ').slice(0, 200) : null];
    R.chk.viewLinkTicked = !!inc && inc.checked && !!asv && asv.checked && !asv.disabled;
    R.chk.nothingSent = picked && sends === 0 && shares.length === 0 && $(lb).is(':visible');
    $(lb).hide(); await sleep(100);
    // (round 22) the complete, invalid address: finished with a separator (a bare "x@x" still being typed is a partial)
    await open('email x@x, jsmith'); await sleep(200); var bad = mrows()[0]; R.info.bad = bad;
    R.chk.invalidGreyed = !!bad && bad.off && bad.why === 'x@x is not an email address';
    await open('email a@x.edu and b@y.edu; c@z.edu'); await sleep(200); var m3 = mrows()[0]; R.info.m3 = m3;
    picked = await pickRow('Email this report to'); if (picked) { await enter(); } await sleep(1200);
    R.info.multi = [picked, chips()];
    R.chk.multiAddresses = !!m3 && m3.text === 'Email this report to a@x.edu, b@y.edu, c@z.edu' && picked && ['a@x.edu', 'b@y.edu', 'c@z.edu'].every(function (a) { return chips().some(function (c) { return c.indexOf(a) >= 0; }); });
    R.chk.nothingSentMulti = sends === 0 && shares.length === 0;
    $(lb).hide(); await sleep(100);
    // (round 22) the verb alone, a half-typed name, a half-typed address: the row at once, never greyed, the dialog opened
    // with the partial left UNCOMMITTED in its recipient input; the row leads whenever the query starts with the verb
    // (emailfix C3, 2026-12-06) the Email dialog keeps an unsent draft's recipients when it reopens (the multi step
    // above left three): the verb alone opens it as the envelope does, the draft kept; Reset then starts it fresh
    await open('send'); await sleep(200);
    picked = await pickRow('Email this report'); if (picked) { await enter(); } await sleep(1200);
    R.info.v0draft = [picked, $(lb).is(':visible'), chips()];
    R.chk.verbAloneKeepsDraft = picked && $(lb).is(':visible') && ['a@x.edu', 'b@y.edu', 'c@z.edu'].every(function (a) { return chips().some(function (c) { return c.indexOf(a) >= 0; }); });
    var rst = document.getElementById('resetEmailSettingsBtn'); if (rst) { rst.click(); await sleep(400); } $(lb).hide(); await sleep(100);
    await open('send'); await sleep(200); var v0 = mrows()[0]; R.info.v0 = [v0, texts().slice(0, 3), selIdx()];
    R.chk.verbAlone = !!v0 && v0.text === 'Email this report...' && !v0.off && rowIndex('Email this report') === 0 && selIdx() === 0;
    picked = await pickRow('Email this report'); if (picked) { await enter(); } await sleep(1200);
    var inp0 = document.getElementById('emailInputReal'); R.info.v0open = [picked, $(lb).is(':visible'), chips(), inp0 ? inp0.value : null, document.activeElement ? document.activeElement.id : null, $('#emailIncludeLink').is(':checked'), $('#emailLinkAsView').is(':checked')];
    R.chk.verbAloneOpens = picked && $(lb).is(':visible') && chips().length === 1 && !!inp0 && inp0.value === '' && document.activeElement === inp0 && $('#emailIncludeLink').is(':checked') && $('#emailLinkAsView').is(':checked');
    $(lb).hide(); await sleep(100);
    await open('send this report to jsm'); await sleep(200); var p1 = mrows()[0]; R.info.p1 = [p1, selIdx()];
    R.chk.partialName = !!p1 && p1.text === 'Email this report to jsm' && !p1.off && p1.sub === 'keep typing, or press Enter to finish the address in the dialog' && rowIndex('Email this report to') === 0 && selIdx() === 0;
    picked = await pickRow('Email this report to'); if (picked) { await enter(); } await sleep(1200);
    var inp1 = document.getElementById('emailInputReal'); R.info.p1open = [picked, chips(), inp1 ? inp1.value : null];
    R.chk.partialNameOpens = picked && $(lb).is(':visible') && !!inp1 && inp1.value === 'jsm' && chips().length === 1;
    $(lb).hide(); await sleep(100);
    await open('send to a@x.'); await sleep(200); var p2 = mrows()[0]; R.info.p2 = [p2, selIdx()];
    R.chk.partialAddress = !!p2 && p2.text === 'Email this report to a@x.' && !p2.off && /keep typing/.test(p2.sub) && selIdx() === 0;
    picked = await pickRow('Email this report to'); if (picked) { await enter(); } await sleep(1200);
    var inp2 = document.getElementById('emailInputReal'); R.info.p2open = [picked, chips(), inp2 ? inp2.value : null, sends, shares.length];
    R.chk.partialAddressOpens = picked && $(lb).is(':visible') && !!inp2 && inp2.value === 'a@x.' && chips().length === 1 && !chips().some(function (c) { return /a@x\./.test(c); }) && sends === 0 && shares.length === 0;
    $(lb).hide(); await sleep(100);
    await open('send feedback'); await sleep(200); var m4 = mrows()[0], i4 = rowIndex('Email this report to'); R.info.m4 = [m4, i4, selIdx(), texts().slice(0, 3)];
    R.chk.verbAlwaysLeads = !m4 && i4 < 0;   // (palsweep 4) "send feedback": no Email row (the feedback action's words); "send ..." to a person still leads (partialName, partialAddress)
    key('Escape', { target: input() }); await sleep(30);
    var disp = btn.style.display; btn.style.display = 'none';
    await open('email a@x.edu'); await sleep(200); R.info.gate = mrows();
    R.chk.gateHidden = mrows().length === 0;
    btn.style.display = disp;
    key('Escape', { target: input() }); await sleep(30);
    // (2026-12-19, buildrow) the Email dialog's "Build a custom list of recipients..." (index.php draws it for administrators only, $isAdmin =
    // isGlobalAdmin): found by the link's own words, only for an administrator and only where the link is, greyed with the Email button's
    // reason while that button is hidden; run, the dialog opened as the toolbar opens it (an unsent draft kept) and the focus on the link,
    // which nothing presses: no list built, no tab opened, nothing sent
    var BL = 'Build a custom list of recipients', blLink = document.getElementById('emailBuildList');
    async function blFind(q) {
      await open(q); await sleep(250);
      var more = rows().filter(function (r) { return r.more; })[0];
      if (!row(BL) && more) { await pickRow(more.text); await enter(); await sleep(200); }
      return row(BL);
    }
    var b1 = await blFind('custom list'); R.info.bl1 = [b1, texts().slice(0, 6), !!blLink];
    R.chk.blRow = !!blLink && !!b1 && b1.text === BL + '...' && !b1.off && /Notice tool/.test(b1.sub);
    var blQs = ['recipients list', 'notice tool', 'visitors', 'ouc', 'access list'], blHits = [];
    for (var bq = 0; bq < blQs.length; bq++) { var bh = await blFind(blQs[bq]); blHits.push(!!bh && !bh.off); }
    R.info.blWords = [blQs, blHits];
    R.chk.blWords = blHits.length === blQs.length && blHits.every(Boolean);
    penumbra_vars.isGlobalAdmin = false; var bg1 = await blFind('custom list');   // a report's editor who is not an administrator: no link, no row
    penumbra_vars.isAdmin = false; var bg2 = await blFind('custom list');
    penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true; var bg3 = await blFind('custom list');
    R.info.blGate = [bg1, bg2, !!bg3];
    R.chk.blGate = !bg1 && !bg2 && !!bg3 && !bg3.off;
    var blParent = blLink ? blLink.parentNode : null, blNext = blLink ? blLink.nextSibling : null;   // a page without the link
    if (blLink) { blParent.removeChild(blLink); }
    var bh1 = await blFind('custom list');
    if (blLink) { blParent.insertBefore(blLink, blNext); }
    var bh2 = await blFind('custom list');
    R.info.blHide = [bh1, !!bh2];
    R.chk.blHide = !!blLink && !bh1 && !!bh2 && !bh2.off;
    var blDisp = btn.style.display; btn.style.display = 'none';   // the Email button's own gate
    var bt1 = await blFind('custom list');
    btn.style.display = blDisp;
    var bt2 = await blFind('custom list');
    R.info.blTool = [bt1, !!bt2];
    R.chk.blToolGate = !!bt1 && bt1.off && bt1.why === 'The toolbar does not offer it here' && !!bt2 && !bt2.off;
    // run: a draft with a recipient in it first (the mail row's own path), the dialog closed; then the row
    var blClicks = 0; document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#emailBuildList')) blClicks++; }, true);
    var blOpenWas = window.open, blOpened = 0; window.open = function () { blOpened++; return null; };
    await open('send this report to zz@x.edu,'); await sleep(200);
    picked = await pickRow('Email this report to'); if (picked) { await enter(); } await sleep(1200);
    var blDraft = chips().slice(); $(lb).hide(); await sleep(100);
    var blS0 = sends, blH0 = shares.length;
    var b5 = await blFind('custom list'), blPicked = !!b5 && await pickRow(BL); if (blPicked) { await enter(); } await sleep(1200);
    var blAe = document.activeElement;
    R.info.blRun = [blPicked, !!box(), $(lb).is(':visible'), blAe ? (blAe.id || blAe.tagName) : null, blDraft, chips(), blClicks, blOpened, sends - blS0, shares.length - blH0, typeof window.PenumbraHandover];
    R.chk.blOpens = blPicked && !box() && $(lb).is(':visible');
    R.chk.blFocus = blPicked && !!blLink && blAe === blLink;
    R.chk.blDraftKept = blPicked && blDraft.some(function (c) { return /zz@x\.edu/.test(c); }) && chips().some(function (c) { return /zz@x\.edu/.test(c); });
    R.chk.blNothingBuilt = blPicked && blClicks === 0 && blOpened === 0 && sends === blS0 && shares.length === blH0 && typeof window.PenumbraHandover === 'undefined';
    window.open = blOpenWas;
    $(lb).hide(); await sleep(100);
    $.ajax = ajaxWas; window.fetch = fetchWas;
  };

  // ---------------------------------------------------------------- pmiss (round 21)
  // the misses log never carries an address or a typed note: the event's text, and the beacon's body on close
  S.pmiss = async function () {
    await boot(); await ready(); r21Vars();
    history.replaceState(null, '', window.location.pathname + '?scn=pmiss&id=zzconf');
    var ev = function (t) { var e = P()._missEvent ? P()._missEvent(t, 'root', null, []) : null; return e ? e.text : null; };
    R.info.ev = [ev('send this report to x@x.edu'), ev('add a note budget overrun'), ev('note: the vendor is late'), ev('zzqx'), ev('comment')];
    R.chk.emailRedacted = ev('send this report to x@x.edu') === 'send [recipients]' && ev('mail a@b.org, c@d.edu') === 'mail [recipients]';   // (round 22) everything after the verb
    R.chk.partialRedacted = ev('send this report to jsm') === 'send [recipients]' && ev('send to a@x.') === 'send [recipients]' && ev('email jsm') === 'email [recipients]' && ev('send') === 'send';
    R.chk.noteRedacted = ev('add a note budget overrun') === 'add a note [note]' && ev('note: the vendor is late') === 'note [note]' && ev('annotate this') === 'annotate [note]';
    R.chk.plainKept = ev('zzqx') === 'zzqx' && ev('comment') === 'comment';
    var bodies = [], fetchWas = window.fetch;
    window.fetch = function (u, o) { try { if (/log_palette_miss/.test(String(u))) { bodies.push(String(o && o.body || '')); } } catch (e) { } return Promise.resolve({ ok: true }); };
    await open('email jsmith@ncsu.edu please'); await sleep(200); key('Escape', { target: input() }); await sleep(150);
    await open('add a note the vendor x@y.edu is late'); await sleep(200); key('Escape', { target: input() }); await sleep(150);
    window.fetch = fetchWas;
    R.info.bodies = bodies;
    R.chk.beaconClean = bodies.length >= 1 && bodies.every(function (b) { return b.indexOf('@') < 0 && b.indexOf('vendor') < 0 && b.indexOf('jsmith') < 0; });
  };
  // the photograph (round 21): "send this report to jsmith@ncsu.edu" as an admin, the Email row first, Dark Blue
  S.pshot21 = async function () {
    await boot(); await ready(); r21Vars();
    history.replaceState(null, '', window.location.pathname + '?scn=pshot21&id=zzconf');
    ['theme-dark-blue', 'theme-wolfpack', 'theme-charcoal-gold', 'theme-light-sepia'].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add('theme-dark-blue'); await sleep(150);
    Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (l) { l.style.display = 'none'; });
    var hiddenUp = $('#resultsTable').parents().filter(function () { return $(this).css('display') === 'none'; }); hiddenUp.show(); $('#resultsTable').show(); await sleep(100);
    var ok = await open('send this report to jsmith@ncsu.edu'); await sleep(300);
    R.chk.open = ok && !!box() && rowIndex('Email this report to') === 0;
  };

  // ---------------------------------------------------------------- ptop (round 22)
  // the Top match slot: a clear intent puts one row first (preselected, not repeated below); partial words get none
  S.ptop = async function () {
    await boot(); await ready(); r21Vars();
    history.replaceState(null, '', window.location.pathname + '?scn=ptop&id=zzconf');
    var hiddenUp = $('#resultsTable').parents().filter(function () { return $(this).css('display') === 'none'; }); hiddenUp.show(); $('#resultsTable').show(); await sleep(100);
    var wrap = document.getElementById('journalBtnWrap'); if (wrap) wrap.style.display = '';
    penumbra_vars.aiAllowed = true; penumbra_vars.canEditReport = true;
    try { localStorage.setItem('pnb_recent_reports', JSON.stringify([{ id: 'zzpal', title: 'Palette fixture report', ts: Date.now() }])); } catch (e) { }   // a recent report, as pmain seeds it: an exact id has a row to lift
    function topOf() { var r = rows()[0]; return (r && r.section === 'Top match') ? r : null; }
    function dupCount(t) { return rows().filter(function (r) { return r.text === t; }).length; }
    async function expectTop(q, startsWith) {
      await open(q); await sleep(q.length >= 3 ? 450 : 200);
      var t = topOf(), ok = !!t && t.text.indexOf(startsWith) === 0 && !t.off && selIdx() === 0 && dupCount(t.text) === 1;
      R.info['top_' + q] = [t ? t.text : null, selIdx(), t ? dupCount(t.text) : null, texts().slice(0, 3)];
      return ok;
    }
    R.chk.topSend = await expectTop('send', 'Email this report...');
    R.chk.topFilter = await expectTop('filter v_status = open', 'Filter: V_STATUS = open');
    R.chk.topFind = await expectTop('find acme', 'Find acme in the table');
    R.chk.topRow = await expectTop('row 250', 'Go to row 250');
    R.chk.topNote = await expectTop('add a note', 'Add a note to the Report journal');
    R.chk.topUnhide = await expectTop('unhide', 'Show all hidden columns');
    R.chk.topTheme = await expectTop('cyanotype', 'Theme: Cyanotype');
    R.chk.topDensity = await expectTop('compact', 'Density: Compact');
    R.chk.topReportId = await expectTop('zzpal', 'Palette fixture report');
    R.chk.topQuestion = await expectTop('how do I sum a column', 'Ask Jarvis:');
    // (final sweep, a live bug) "group by <column>" is a verb: the best-ranked Group by combination leads, not Ask Jarvis
    var cn = P().headers().filter(function (n) { return n !== '#'; })[1];
    R.chk.topGroupBy = await expectTop('group by ' + cn.toLowerCase(), 'Group by ' + cn);
    R.chk.topGroupPartial = await expectTop('group by ' + cn.slice(0, 3).toLowerCase(), 'Group by ');
    await open('group by'); await sleep(200); var gb = topOf(); R.info.groupBare = [gb, texts().slice(0, 3)];
    R.chk.noTopGroupBare = !gb && rows().length > 0;
    await open('spon'); await sleep(450); var s1 = topOf(); R.info.spon = [s1, texts().slice(0, 3)];
    await open('metrics'); await sleep(450); var s2 = topOf(); R.info.metrics = [s2, texts().slice(0, 4)];
    R.chk.noTopAmbiguous = !s1 && !s2 && rows().length > 0 && !!row('Metrics', 'Admin tools') && !!row('Metrics for this report');
    // the sections keep their order under the slot: Actions before Filter and find before Go to, the box's own order
    await open('row 100'); await sleep(200); var secs = rows().map(function (r) { return r.section; }).filter(function (s, i, a) { return a.indexOf(s) === i; }); R.info.order = secs;
    R.chk.fixedOrder = secs[0] === 'Top match' && secs.indexOf('Actions') < secs.indexOf('Filter and find');
    key('Escape', { target: input() }); await sleep(30);
  };

  // ---------------------------------------------------------------- pr23 (round 23)
  // the inventory rows: each new row exists with its control's own visibility and opens it as the button does (a jQuery click
  // counted on the control itself, the page's own handler kept out of the harness's way); the Table info rows from
  // penumbra_vars.reportTables through the exported opener; the console ones behind the authoring gate
  S.pr23 = async function () {
    await boot(); await ready(); r21Vars();
    history.replaceState(null, '', window.location.pathname + '?scn=pr23&id=zzconf');
    var hiddenUp = $('#resultsTable').parents().filter(function () { return $(this).css('display') === 'none'; }); hiddenUp.show(); $('#resultsTable').show(); await sleep(100);
    // the console's toolbar controls as index.php has them (ids only: the page's own handlers need the real editors)
    var tb = document.getElementById('sql-editor-tab');
    ['manageDataBtn', 'formatQuery', 'toggleLimitBtn', 'toggleWordWrapBtn', 'toggleFixedEditorBtn', 'toggleTableListBtn', 'shareQuery', 'popOutWindowBtn'].forEach(function (id) {
      if (!document.getElementById(id)) { var b = document.createElement('button'); b.type = 'button'; b.id = id; b.className = 'toolbar-icon' + (id === 'toggleLimitBtn' ? ' is-active' : ''); b.title = id; tb.appendChild(b); }
    });
    if (!document.getElementById('promptGeneratorIcon')) { var pg = document.createElement('div'); pg.id = 'promptGeneratorIcon'; pg.title = 'Open Tag Generator / Edit Selected Tag'; tb.appendChild(pg); }
    var clicks = {};
    function count(id) { var e = document.getElementById(id); if (!e) return; $(e).off('click'); $(e).on('click', function (ev) { clicks[id] = (clicks[id] || 0) + 1; ev.stopPropagation(); }); }
    ['manageDataBtn', 'formatQuery', 'toggleLimitBtn', 'toggleWordWrapBtn', 'toggleFixedEditorBtn', 'toggleTableListBtn', 'shareQuery', 'popOutWindowBtn', 'promptGeneratorIcon', 'firstPageBtn', 'lastPageBtn', 'scrollLeftBtn', 'scrollRightBtn', 'sbUserBtn'].forEach(count);
    async function runRow(q, label) {
      await open(q); await sleep(250);
      var r = row(label); if (!r || r.off) { return { row: r, picked: false }; }
      var picked = await pickRow(label); if (picked) { await enter(); } await sleep(700);
      return { row: r, picked: picked };
    }
    var a1 = await runRow('tag generator', 'Tag Generator'); R.info.taggen = [a1, clicks.promptGeneratorIcon, document.body.classList.contains('admin-view'), $('#sql-editor-tab').is(':visible')];
    R.chk.tagGenerator = !!a1.row && a1.picked && clicks.promptGeneratorIcon === 1 && document.body.classList.contains('admin-view') && $('#sql-editor-tab').is(':visible');
    var a2 = await runRow('manage local data', 'Manage local data'); R.info.managedata = [a2, clicks.manageDataBtn];
    R.chk.manageData = !!a2.row && a2.picked && clicks.manageDataBtn === 1;
    var a3 = await runRow('format the sql', 'Format the SQL'); R.chk.formatSql = !!a3.row && a3.picked && clicks.formatQuery === 1;
    var a4 = await runRow('row limit', 'Row limit on or off'); R.info.rowlimit = [a4, clicks.toggleLimitBtn];
    R.chk.rowLimit = !!a4.row && /^on; /.test(a4.row.sub) && a4.picked && clicks.toggleLimitBtn === 1;
    var a5 = await runRow('word wrap', 'Word wrap in the editor'); R.chk.wordWrap = !!a5.row && a5.picked && clicks.toggleWordWrapBtn === 1;
    var a6 = await runRow('table list', 'Show or hide the table list'); R.chk.tableList = !!a6.row && a6.picked && clicks.toggleTableListBtn === 1;
    var a7 = await runRow('pop the admin console', 'Pop the admin console out'); R.chk.popOut = !!a7.row && a7.picked && clicks.popOutWindowBtn === 1;
    var a8 = await runRow('share the current state', 'Share the current state'); R.chk.shareState = !!a8.row && a8.picked && clicks.shareQuery === 1;
    var a10 = await runRow('profile and recent', 'Profile and recent reports'); R.info.profile = [a10, clicks.sbUserBtn, !!document.getElementById('sbUserBtn')];
    R.chk.profileCard = !document.getElementById('sbUserBtn') || (!!a10.row && a10.picked && clicks.sbUserBtn === 1);
    // greyed with the control's own reason when the control is hidden: the pivot exit, the group expand, the version preview
    await open('exit the pivot'); await sleep(250); var ex = row('Exit the pivot view'); R.info.ex = ex;
    await open('expand all groups'); await sleep(250); var eg = row('Expand all groups'); R.info.eg = eg;
    await open('leave the version preview'); await sleep(250); var lv = row('Leave the version preview'); R.info.lv = lv;
    R.chk.hiddenGreyed = (!document.getElementById('exitPivotModeBtn') || (!!ex && ex.off && ex.why === 'Not in a pivot view')) && (!document.getElementById('expandAllGroups') || (!!eg && eg.off && eg.why === 'Not in a grouped view')) && (!document.getElementById('sbAsOfExit') || (!!lv && lv.off && lv.why === 'Not previewing a version'));
    key('Escape', { target: input() }); await sleep(30);
    // Table info: one row per table the server named, through the exported opener; none without the list; the console's audience only
    var tiCalls = [], tiWas = window.penumbraShowTableInfo; window.penumbraShowTableInfo = function (t) { tiCalls.push(t); };
    penumbra_vars.reportTables = ['AWARDS', 'VENDORS'];
    await open('table info'); await sleep(250); var t1 = row('Table info: AWARDS'), t2 = row('Table info: VENDORS'); R.info.ti = [t1, t2, texts().slice(0, 4)];
    var pk = await pickRow('Table info: VENDORS'); if (pk) { await enter(); } await sleep(300);
    R.chk.tableInfoRows = !!t1 && !!t2 && !t1.off && pk && tiCalls.length === 1 && tiCalls[0] === 'VENDORS';
    await open('awards'); await sleep(250); R.chk.tableInfoByName = !!row('Table info: AWARDS');
    penumbra_vars.reportTables = [];
    await open('table info'); await sleep(250); R.chk.tableInfoNone = !row('Table info:');
    penumbra_vars.reportTables = ['AWARDS'];
    var wasAdmin = penumbra_vars.isAdmin, wasG = penumbra_vars.isGlobalAdmin; penumbra_vars.isAdmin = false; penumbra_vars.isGlobalAdmin = false;
    await open('table info'); await sleep(250); R.info.tiViewer = texts().slice(0, 4);
    R.chk.tableInfoViewer = !row('Table info:');
    await open('tag generator'); await sleep(250); R.chk.consoleRowsViewer = !row('Tag Generator') && !row('Manage local data');
    penumbra_vars.isAdmin = wasAdmin; penumbra_vars.isGlobalAdmin = wasG; window.penumbraShowTableInfo = tiWas;
    key('Escape', { target: input() }); await sleep(30);
  };

  // ---------------------------------------------------------------- psweep (round 23)
  // the end-to-end sweep: each registry action run from the box as a person would, the visible end state asserted - the
  // dialog / panel open, the format preselected, the page's own function reached where that IS the end state (a spy),
  // nothing applied that should not be. The rows other scenarios already drive to their end state are listed in README.
  S.psweep = async function () {
    await boot(); await ready(); r21Vars();
    history.replaceState(null, '', window.location.pathname + '?scn=psweep&id=zzconf');
    var hiddenUp = $('#resultsTable').parents().filter(function () { return $(this).css('display') === 'none'; }); hiddenUp.show(); $('#resultsTable').show(); await sleep(100);
    var wrap = document.getElementById('journalBtnWrap'); if (wrap) wrap.style.display = '';
    function vis(id) { var e = document.getElementById(id); return !!e && $(e).is(':visible'); }
    function closeAll() { $('.help-lightbox').hide(); $('#pivotLightbox, #visualizationLightbox, #groupingLightbox, #downloadActionsLightbox, #copyActionsLightbox, #manageSnapshotsLightbox, #saveStateLightbox').hide(); }
    async function runRow(q, label) {
      await open(q); await sleep(250);
      var r = row(label); if (!r || r.off) { return { row: r, picked: false }; }
      var picked = await pickRow(label); if (picked) { await enter(); } await sleep(900);
      return { row: r, picked: picked };
    }
    var out = {};
    async function dlg(key, q, label, id) { var a = await runRow(q, label); var v = await until(function () { return vis(id); }, 3000); out[key] = [!!a.row, a.picked, v]; closeAll(); await sleep(150); return !!a.row && a.picked && v === true; }
    // the dialogs
    R.chk.pivotOpens = await dlg('pivot', 'pivot table builder', 'Pivot table builder', 'pivotLightbox');
    R.chk.groupOpens = await dlg('group', 'group the table', 'Group the table', 'groupingLightbox');
    R.chk.downloadOpens = await dlg('download', 'download the report data', 'Download the report data', 'downloadActionsLightbox');
    R.chk.copyOpens = await dlg('copy', 'copy table data', 'Copy table data to the clipboard', 'copyActionsLightbox');
    R.chk.emailOpens = await dlg('email', 'email the table data', 'Email the table data', 'emailLightbox');
    R.chk.snapshotsOpen = await dlg('snapshots', 'data snapshots', 'Data snapshots', 'manageSnapshotsLightbox');
    R.chk.saveOpens = await dlg('save', 'save', 'Save', 'saveStateLightbox');
    // a download format preselected in its dialog, nothing downloaded
    var confirmClicks = 0; document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#confirmDownloadBtn')) confirmClicks++; }, true);
    var a = await runRow('download as csv', 'Download as CSV'); await until(function () { var r = document.querySelector('#downloadActionsLightbox input[name="downloadFormat"][value="csv"]'); return !!(r && r.checked); }, 4000); await sleep(600);
    var rCsv = document.querySelector('#downloadActionsLightbox input[name="downloadFormat"][value="csv"]');
    out.dlcsv = [!!a.row, a.picked, vis('downloadActionsLightbox'), rCsv ? rCsv.checked : null, confirmClicks];
    R.chk.downloadFormat = !!a.row && a.picked && !!rCsv && rCsv.checked && confirmClicks >= 1;
    closeAll(); await sleep(150);
    // the AI panel, the console, the filter box, Find, the pages, the row height
    a = await runRow('ai assistant panel', 'AI assistant panel'); R.chk.aiPanel = !!a.row && a.picked && vis('aiAssistPanel');
    var wasOpen = document.body.classList.contains('admin-view');
    a = await runRow('show or hide the admin controls', 'Show or hide the admin controls'); R.chk.consoleToggles = !!a.row && a.picked && document.body.classList.contains('admin-view') !== wasOpen;
    a = await runRow('jump to the filter box', 'Jump to the filter box'); R.chk.filterFocus = !!a.row && a.picked && document.activeElement === document.getElementById('tableSearch');
    a = await runRow('find in the table', 'Find in the table without filtering it'); var F = window.Penumbra && window.Penumbra.find, fs = (F && F._state) ? F._state() : null; R.chk.findOpens = !!a.row && a.picked && !!fs && fs.open === true; if (F && F.close) { F.close(); } await sleep(150);
    var t = document.getElementById('spRowExpandToggle'), before = t ? t.checked : null;
    a = await runRow('consistent row height', 'Consistent row height on or off'); R.chk.rowHeight = !t || (!!a.row && a.picked && t.checked !== before);
    if (t && t.checked !== before) { t.checked = before; $(t).trigger('change'); }
    // the page's own functions reached (spies): the Help Center, the shortcut sheet, the version history, the report list, the calc dialog, the view link, the metrics tab
    var spy = {};
    function spyOn(obj, name, key) { var was = obj[name]; obj[name] = function () { spy[key] = (spy[key] || 0) + 1; }; return function () { obj[name] = was; }; }
    var undo = [spyOn(window, 'openHelpCenter', 'help'), spyOn(window, 'penumbraToggleShortcutSheet', 'keys'), spyOn(window.Penumbra, 'openVersionHistory', 'vh'), spyOn(window, 'penumbraOpenRepo', 'repo'), spyOn(window, 'open', 'winopen')];
    if (window.PenumbraCalc && window.PenumbraCalc.openDialog) { undo.push(spyOn(window.PenumbraCalc, 'openDialog', 'calc')); }
    if (window.PenumbraViewLink && window.PenumbraViewLink.copy) { undo.push(spyOn(window.PenumbraViewLink, 'copy', 'viewlink')); }
    a = await runRow('help center', 'Help Center'); R.chk.helpCenter = !!a.row && a.picked && spy.help === 1;
    a = await runRow('keyboard shortcuts', 'Keyboard shortcuts'); R.chk.shortcutSheet = !!a.row && a.picked && spy.keys === 1;
    a = await runRow('version history', 'Version history'); R.chk.versionHistory = !!a.row && a.picked && spy.vh === 1;
    a = await runRow('open the report list', 'Open the report list'); R.chk.reportList = !!a.row && a.picked && spy.repo === 1;
    a = await runRow('add a calculated column', 'Add a calculated column'); R.info.calc = [a, spy.calc]; R.chk.calcDialog = !!a.row && a.picked && (spy.calc === 1 || vis('calcColumnLightbox'));
    a = await runRow('copy a link to this view', 'Copy a link to this view'); R.chk.viewLink = !!a.row && a.picked && spy.viewlink === 1;
    a = await runRow('metrics for this report', 'Metrics for this report'); R.chk.metricsTab = !!a.row && a.picked && spy.winopen === 1;
    undo.forEach(function (u) { u(); });
    // column acts through the picker: the header menu's own item reached (Column options, Fit width, Move, Reset: spies on the page's own API)
    var A2 = window.Penumbra.headerMenu, W2 = window.Penumbra.colWidths, spy2 = {};
    var u2 = [spyOn(A2, 'openColOpts', 'opts'), spyOn(A2, 'resetColumn', 'reset'), spyOn(W2, 'fit', 'fit'), spyOn(W2, 'resetOne', 'resetOne')];
    function spyOn2(obj, name, key) { var was = obj[name]; obj[name] = function () { spy2[key] = (spy2[key] || 0) + 1; return was.apply(this, arguments); }; return function () { obj[name] = was; }; }
    async function colAct(q, label, colTyped) { await open(q); await sleep(200); var pk = await pickRow(label); if (!pk) { return false; } await enter(); await sleep(150); type(colTyped); await sleep(100); await enter(); await sleep(600); return true; }
    await colAct('column options', 'Column options...', 'v_am'); R.chk.colOptions = spy.opts === 1;
    await colAct('fit width to contents', 'Fit a column width to contents...', 'v_am'); var fitRow = (rows() || [])[0]; R.info.fit = [spy.fit, modeOf(), fitRow, texts().slice(0, 3)]; R.chk.colFit = spy.fit === 1 || (modeOf() === 'pick' && !!fitRow && fitRow.off && !!fitRow.why);
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    // (colmenu round 33) the menu's per-column reset is its width's now: run, or greyed with the menu's reason (this view's widths)
    await colAct("reset this column's width", "Reset this column's width...", 'v_am'); var rsRow = (rows() || [])[0]; R.info.reset = [spy.resetOne, modeOf(), rsRow];
    R.chk.colReset = spy.resetOne === 1 || (modeOf() === 'pick' && !!rsRow && rsRow.off && !!rsRow.why);
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    u2.forEach(function (u) { u(); });
    var orderBefore = A2.layout().cols.filter(function (c) { return c.visible; }).map(function (c) { return c.colName; });
    await colAct('move column to the end', 'Move column to the end...', 'v_id'); await sleep(400);
    var orderAfter = A2.layout().cols.filter(function (c) { return c.visible; }).map(function (c) { return c.colName; }); R.info.move = [orderBefore, orderAfter];
    R.chk.colMoveEnd = orderBefore[0] === 'V_ID' && orderAfter[orderAfter.length - 1] === 'V_ID';
    R.info.sweep = out;
    key('Escape', { target: input() }); await sleep(30);
  };

  // ---------------------------------------------------------------- pperf (the final sweep)
  // a wide report: 20 clones of every shown header (315 columns); a keystroke that matches every column must stay fast
  // (live measured 8.9 s before the fix: every combination built the header menu for its column on every keystroke)
  S.pperf = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pperf&id=zzconf');
    var ths = Array.prototype.slice.call(document.querySelectorAll('#tableHeader th[data-colname]')), tr = ths[0].parentNode, added = [];
    for (var k = 0; k < 20; k++) { ths.forEach(function (th, i) { var c = th.cloneNode(true); c.setAttribute('data-colname', th.getAttribute('data-colname') + '_X' + k); c.setAttribute('data-column', 'x' + k + '_' + i); tr.appendChild(c); added.push(c); }); }
    var cols = document.querySelectorAll('#tableHeader th[data-colname]').length;
    async function measure(q) { await open(''); await sleep(60); var inp = input(); var t0 = performance.now(); inp.value = q; inp.dispatchEvent(new Event('input', { bubbles: true })); var d = performance.now() - t0; var n = rows().length; key('Escape', { target: inp }); await sleep(40); return [Math.round(d), n]; }
    async function best(q) { var r = await measure(q); for (var z = 0; z < 2; z++) { var y = await measure(q); if (y[0] < r[0]) { r = y; } } return r; }
    var a = await best('v'), b = await best('v_am'), c = await best('group by v'); R.info.perf = [cols, a, b, c];
    added.forEach(function (x) { x.remove(); });
    R.chk.wideTyping = cols >= 120 && a[1] > 0 && a[0] < 500 && b[0] < 500 && c[0] < 500;   // (round 24b) 43-115 ms before it; headless leaves room. (2026-12-28, jbtn) the fastest of three and 500, not 200: on a busy PC live's own took up to 224; its fault takes 6,800
  };

  // ---------------------------------------------------------------- pshot6 (round 6)
  // the page as the runner photographs it: the breadcrumb with the "?" and the magnifier beside it,
  // the profile card open with its "Search actions and reports" row; the rects for the crops
  S.pshot6 = async function () {
    await boot(); await ready();
    var seg = document.getElementById('zzUserSeg'), ubtn = document.getElementById('zzUserBtn');
    Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (l) { l.style.display = 'none'; });   // (the plumbing's save-state lightbox sits over the page: not in the photo)
    seg.classList.add('sb-open'); ubtn.setAttribute('aria-expanded', 'true');
    // the plumbing's inputs sit over the page's top: the trail is lifted into a box of its own for the photo
    var crumb = document.getElementById('zzCrumb');
    if (crumb) { crumb.style.cssText = 'position:fixed;top:300px;left:420px;z-index:99999;background:var(--bg-surface,#fff);padding:10px 14px;border:1px solid #ccc;border-radius:6px;display:inline-flex;align-items:center;gap:6px;'; }
    window.scrollTo(0, 0); await sleep(150);
    function rect(id) { var e = document.getElementById(id); if (!e) return null; var b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }
    R.info.rects = { crumb: rect('zzCrumb'), card: rect('zzUserPop'), mag: rect('searchPaletteIcon'), footViewer: rect('zzFootViewer'), footAdmin: rect('zzFootAdmin') };
    (function () { var fa = document.getElementById('zzFootAdmin'), b = fa ? fa.getBoundingClientRect() : null, e = b ? document.elementFromPoint(b.left + 40, b.top + 10) : null; R.info.topmost = e ? (e.tagName + '#' + e.id + '.' + e.className) : null; R.info.bodyClass = document.body.className; })();
    var m = R.info.rects.mag, w = R.info.rects.footAdmin, v = R.info.rects.footViewer;
    R.chk.crumbShown = !!m && m[2] > 0 && m[3] > 0 && m[1] >= 0 && m[1] < window.innerHeight;
    R.chk.footShown = !!w && !!v && w[2] > 0 && w[3] > 0 && w[1] >= 0 && w[1] + w[3] <= window.innerHeight && !!document.querySelector('#zzFootAdmin a[data-pnb-palette]');
  };
  // (round 10) the same card in the dark theme: both footers with their Search button
  S.pshot10 = async function () {
    await boot(); await ready();
    ['theme-dark-blue', 'theme-wolfpack', 'theme-charcoal-gold', 'theme-light-sepia'].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add('theme-dark-blue');
    var seg = document.getElementById('zzUserSeg'), ubtn = document.getElementById('zzUserBtn');
    Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (l) { l.style.display = 'none'; });   // (the plumbing's save-state lightbox sits over the page: not in the photo)
    seg.classList.add('sb-open'); ubtn.setAttribute('aria-expanded', 'true');
    window.scrollTo(0, 0); await sleep(200);
    function rect(id) { var e = document.getElementById(id); if (!e) return null; var b = e.getBoundingClientRect(); return [Math.round(b.left), Math.round(b.top), Math.round(b.width), Math.round(b.height)]; }
    R.info.rects = { card: rect('zzUserPop'), footViewer: rect('zzFootViewer'), footAdmin: rect('zzFootAdmin') };
    var w = R.info.rects.footAdmin;
    R.chk.open = !!w && w[2] > 0 && !!document.querySelector('#zzFootAdmin a[data-pnb-palette]') && document.body.classList.contains('theme-dark-blue');
  };

  // ---------------------------------------------------------------- pfn (round 7)
  // the Functions and tags section: the index fetched once, on the first open and never before; the
  // loading row; the rows (signature, summary, where), their ranking (names, then parameters and
  // options, then summaries), the cap; the anchors; the inserts, each in its own editor only
  var fnReq = 0, fnDelay = 0;
  (function () {   // from the page's first moment: every request for the index is counted (and may be slowed)
    var xo = XMLHttpRequest.prototype.open, xs = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function (m, u) { this.__fn = /help_functions/.test(String(u)); if (this.__fn) { fnReq++; } return xo.apply(this, arguments); };
    XMLHttpRequest.prototype.send = function () { var x = this, a = arguments; if (x.__fn && fnDelay) { setTimeout(function () { xs.apply(x, a); }, fnDelay); return; } return xs.apply(x, a); };
  })();
  function fnSec() { return rows().filter(function (r) { return r.section === 'Functions and tags'; }); }
  function fnRow(startsWith) { return fnSec().filter(function (r) { return r.text.indexOf(startsWith) === 0; })[0] || null; }
  function fnStateOf() { return (P() && P().fnState) ? P().fnState() : null; }
  async function openFromCm(cm, text) {
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    cm.focus(); key('k', { ctrl: true, target: cm.getInputField() });
    var ok = await until(function () { return !!box() && modeOf() === 'root'; }, 3000);
    if (ok && text) { type(text); await sleep(60); }
    return ok;
  }
  function expectedFnTemplate(cm, id, signature) {
    try {
      var H = window.PenumbraSnippetHelp, h = H.hint(cm, {}), list = (h && h.list) || [], i, d;
      for (i = 0; i < list.length; i++) { d = String(list[i].displayText || ''); if (d === id) { return String(list[i].text); } }
      for (i = 0; i < list.length; i++) { d = String(list[i].displayText || ''); if (d.indexOf(id + '(') === 0) { return String(list[i].text); } }
    } catch (e) { }
    return signature;
  }
  S.pfn = async function () {
    await boot(); await ready(); await sleep(400);   // (the idle prefetch has loaded the module by now)
    R.info.lazy = [fnReq, fnStateOf()];
    R.chk.lazyIndex = fnReq === 0 && fnStateOf() === 'idle';
    // the first open fetches the index; a slowed answer shows the loading row
    fnDelay = 400;
    await open('sum');
    var lr = fnSec()[0] || null;
    R.info.loading = [lr, fnStateOf()];
    R.chk.loadingRow = !!lr && lr.loading && /Loading the functions and tags/.test(lr.text) && lr.off;
    fnDelay = 0;
    var ready7 = await until(function () { return fnStateOf() === 'ready'; }, 6000); await sleep(80);
    var sumRow = fnRow('sum(');
    R.info.sum = sumRow;
    R.chk.fnRow = ready7 && !!sumRow && sumRow.pill === 'browser + email' && /sum of a numeric column/.test(sumRow.sub) && !sumRow.off;
    R.chk.fetchedOnce = fnReq === 1;
    key('Escape', { target: input() }); await sleep(30);
    await open('sum');
    R.chk.cachedInMemory = fnReq === 1 && !!fnRow('sum(');
    // a parameter name finds the functions that take it; a name outranks a parameter
    type('CONDITION'); await sleep(60);
    var byParam = fnSec();
    R.info.param = byParam.slice(0, 4).map(function (r) { return r.text + ' | ' + r.sub.slice(0, 30); });
    R.chk.paramQuery = byParam.some(function (r) { return r.text.indexOf('count(') === 0 && r.sub.indexOf('CONDITION: ') === 0; }) && byParam.some(function (r) { return r.text.indexOf('sum(') === 0; });
    type('count'); await sleep(60);
    R.chk.namesFirst = fnSec().length > 0 && fnSec()[0].text.indexOf('count(') === 0;
    // the tags: an option name finds its tag (the row says which option); the two subquery tags
    type('noquote'); await sleep(60);
    var pr = fnRow('[PROMPT');
    R.info.noquote = pr;
    R.chk.tagOption = !!pr && pr.sub.indexOf('noquote ') === 0 && pr.pill === 'SQL editor';
    type('subquery'); await sleep(60);
    R.chk.tagRows = !!fnRow('[SUBQUERY') && !!fnRow('[CTE_SUBQUERY');
    // one letter finds nothing; "row" matches many summaries: eight, then Show N more
    type('s'); await sleep(60);
    R.chk.fnMinChars = ready7 && fnSec().length === 0;   // (never vacuous: the index is there)
    type('row'); await sleep(60);
    var capped = fnSec(), more = capped.filter(function (r) { return r.more; })[0];
    R.info.cap = [capped.length, more ? more.text : null];
    R.chk.fnCap = capped.length === 9 && !!more && /^Show \d+ more/.test(more.text);
    if (more) { await pickRow(more.text); await enter(); await sleep(100); }
    var all = fnSec();
    R.chk.fnMore = !!box() && all.length > 9 && !all.some(function (r) { return r.more; });
    // Enter opens the reference at the entry's heading: a function's id, a tag's syntax section, an
    // option's table
    type('sum'); await sleep(60); await pickRow('sum(', 'Functions and tags'); await enter(); await sleep(60);
    var ho = window.__helpOpens.slice(-1)[0] || [];
    R.info.anchors = [ho];
    R.chk.anchorFn = !box() && ho[0] === 'optionsHelpLightbox' && ho[1] === 'sum';
    await open('prompt'); await pickRow('[PROMPT', 'Functions and tags'); await enter(); await sleep(60);
    ho = window.__helpOpens.slice(-1)[0] || []; R.info.anchors.push(ho);
    R.chk.anchorTag = !box() && ho[0] === 'promptsHelpLightbox' && ho[1] === 'prompts';
    await open('noquote'); await pickRow('[PROMPT', 'Functions and tags'); await enter(); await sleep(60);
    ho = window.__helpOpens.slice(-1)[0] || []; R.info.anchors.push(ho);
    R.chk.anchorOption = !box() && ho[0] === 'promptsHelpLightbox' && ho[1] === 'pr-params';
    // from the Custom Code editor: the section leads, Shift+Enter inserts the editor's own template at the cursor
    var cmS = window.CodeMirror(document.body, { mode: 'snippet', value: 'Total:  here' }), sumSig = (sumRow && sumRow.text) || '';
    cmS.setCursor({ line: 0, ch: 7 });
    var tpl = expectedFnTemplate(cmS, 'sum', sumSig);   // (read BEFORE the insert: the hint's list follows the token at the cursor)
    var okS = await openFromCm(cmS, 'sum');
    R.chk.editorFirst = okS && rows().length > 0 && rows()[0].section === 'Functions and tags';
    var sRow = fnRow('sum('); await pickRow('sum(', 'Functions and tags');
    key('Enter', { shift: true, target: input() }); await sleep(120);
    R.info.insert = [sRow && sRow.insert, cmS.getValue().slice(0, 80), tpl.slice(0, 60), cmS.hasFocus()];
    R.chk.insertSnippet = !!sRow && sRow.insert && !box() && cmS.getValue() === 'Total: ' + tpl + ' here' && cmS.hasFocus();
    R.chk.insertCursor = cmS.getValue().indexOf('Total: ' + tpl.slice(0, 4)) === 0 && /here$/.test(cmS.getValue());
    // ...a tag has no insert there
    await openFromCm(cmS, 'prompt'); var pS = fnRow('[PROMPT');
    R.chk.insertOnlySql = !!pS && !pS.insert;
    key('Escape', { target: input() }); await sleep(30);
    // from the SQL editor: a tag inserts, a function does not (Shift+Enter then opens its reference instead)
    var cmQ = window.CodeMirror(document.body, { mode: 'text/x-sql', value: 'SELECT 1 FROM dual WHERE x = ' });
    cmQ.setCursor({ line: 0, ch: cmQ.getValue().length });
    await openFromCm(cmQ, 'prompt'); var pQ = fnRow('[PROMPT'); await pickRow('[PROMPT', 'Functions and tags');
    key('Enter', { shift: true, target: input() }); await sleep(120);
    R.info.sqlInsert = [pQ && pQ.insert, cmQ.getValue()];
    R.chk.insertSql = !!pQ && pQ.insert && !box() && cmQ.getValue() === 'SELECT 1 FROM dual WHERE x = [PROMPT;type=text;name=text1;message=Enter text]' && cmQ.hasFocus();
    var before = cmQ.getValue(), opens = window.__helpOpens.length;
    await openFromCm(cmQ, 'sum'); var sQ = fnRow('sum('); await pickRow('sum(', 'Functions and tags');
    key('Enter', { shift: true, target: input() }); await sleep(120);
    R.info.sqlFn = [sQ && sQ.insert, cmQ.getValue() === before, window.__helpOpens.length - opens];
    R.chk.insertOnlySnippet = !!sQ && !sQ.insert && cmQ.getValue() === before && !/sum\(/.test(cmQ.getValue());
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    // from the page itself nothing inserts
    await open('sum'); var sB = fnRow('sum(');
    R.chk.noInsertFromBody = !!sB && !sB.insert && !/Shift\+Enter/.test(document.getElementById('pnbPaletteList').textContent);
    key('Escape', { target: input() });
  };
  // ---------------------------------------------------------------- pfeed (round 8)
  // "Send feedback to the report owner...": absent without a saved report, the author's FIRST rendered
  // action(feedback) call reused (label, types, to:, freeze:LABEL; the commented-out call ignored), the
  // default spec with the freeze checkbox otherwise, nothing sent on open, greyed for the owner
  var sendReq = 0;
  (function () {
    var xo = XMLHttpRequest.prototype.open, f0 = window.fetch;
    XMLHttpRequest.prototype.open = function (m, u) { if (/submit_home_form/.test(String(u))) { sendReq++; } return xo.apply(this, arguments); };
    if (f0) { window.fetch = function (u) { if (/submit_home_form/.test(String(u))) { sendReq++; } return f0.apply(this, arguments); }; }
  })();
  function modal() { return document.querySelector('.pf-modal'); }
  function modalInfo() {
    var m = modal(); if (!m) return null;
    var sel = m.querySelector('select[name="type"]'), fz = m.querySelector('input[name="freeze"]'), fzLab = fz ? m.querySelector('label[for="' + fz.id + '"]') : null;
    return { title: (m.querySelector('.pf-title') || {}).textContent, intro: (m.querySelector('.pf-sub') || {}).textContent,
             types: sel ? Array.prototype.map.call(sel.options, function (o) { return o.value; }) : null,
             freeze: !!fz, freezeChecked: !!(fz && fz.checked), freezeLabel: fzLab ? fzLab.textContent : null,
             labels: Array.prototype.map.call(m.querySelectorAll('label.pf-label'), function (l) { return l.textContent.replace(/\s+/g, ' ').trim(); }) };
  }
  async function openFeedbackViaBox() {
    await open('feedback'); var r = row('Send feedback'); if (!r || r.off) return r;
    await pickRow('Send feedback'); await enter();
    await until(function () { return !!modal(); }, 8000); await sleep(150);
    return r;
  }
  function closeModal() { var c = document.querySelector('.pf-modal .pf-close'); if (c) c.click(); }
  S.pfeed = async function () {
    await boot(); await ready();
    var link = document.querySelector('#reportSnippetOutput a.snippet-action[data-action-name="feedback"]');
    R.info.link = [link ? link.textContent : null, link ? link.getAttribute('data-action-value') : null, document.querySelectorAll('#reportSnippetOutput a.snippet-action[data-action-name="feedback"]').length];
    // 1. no ?id= in the address: not a saved report, the row is absent
    await open('feedback'); R.chk.absentWithoutId = !!box() && !row('Send feedback');
    key('Escape', { target: input() }); await sleep(30);
    history.replaceState(null, '', window.location.pathname + '?scn=pfeed&id=zzconf');
    // 2. the author's first rendered call: its label, types, to: and freeze:LABEL; the commented-out one ignored
    var r = await openFeedbackViaBox(); var m = modalInfo();
    R.info.authored = [r, m, sendReq];
    R.chk.entryShown = !!r && !r.off && r.section === 'Actions';
    R.chk.authoredSpec = !!m && m.title === 'Ask the data steward' && JSON.stringify(m.types) === JSON.stringify(['Bug', 'Question']) && m.freeze && !m.freezeChecked
      && m.freezeLabel === 'Freeze a copy of this dataset for review' && /contact for this report/.test(m.intro) && m.labels.some(function (l) { return /^What happened\?/.test(l); });
    R.chk.authoredNotCommented = !!m && m.title !== 'Old form' && m.types.indexOf('Commented out?') < 0 && m.title !== 'Second form';
    await sleep(500);
    R.chk.nothingSent = !!modal() && sendReq === 0;
    closeModal(); await sleep(60);
    // 3. no rendered call: the default three-way form with the freeze checkbox on offer
    document.getElementById('reportSnippetOutput').innerHTML = '';
    r = await openFeedbackViaBox(); m = modalInfo();
    R.info.dflt = [m, sendReq];
    R.chk.defaultSpec = !!m && m.title === 'Send feedback to the report owner' && JSON.stringify(m.types) === JSON.stringify(['Bug', 'Suggestion', 'Question']) && /owner of this report/.test(m.intro)
      && m.labels.some(function (l) { return /^What happened\?/.test(l); }) && m.labels.some(function (l) { return /^What would help\?/.test(l); });
    R.chk.defaultFreeze = !!m && m.freeze && !m.freezeChecked && m.freezeLabel === 'Freeze a copy of this dataset for review';
    closeModal(); await sleep(60);
    R.chk.nothingSent = R.chk.nothingSent && sendReq === 0;
    // 4. the owner: greyed with the reason
    penumbra_vars.isReportOwner = true;
    await open('feedback'); r = row('Send feedback'); R.info.owner = r;
    R.chk.ownerGreyed = !!r && r.off && r.why === 'You own this report, so feedback would come to you';
    penumbra_vars.isReportOwner = false;
    key('Escape', { target: input() });
  };
  // the photograph: the authored form open over the report
  S.pshot8 = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pshot8&id=zzconf');
    document.getElementById('reportSnippetOutput').innerHTML = '';   // the default form
    var r = await openFeedbackViaBox(); await sleep(200);
    R.chk.open = !!r && !!modal();
  };
  // ---------------------------------------------------------------- prank (round 9)
  // the rankings on real labels, the marks inside one word, the box's width, paddings and one-line footer
  function actRows() { return rows().filter(function (r) { return r.section === 'Actions' && !r.more; }); }
  function hasRow(re) { return rows().some(function (r) { return re.test(r.text); }); }
  S.prank = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=prank&id=zzconf');   // the feedback entry shows on a saved report
    // "bug": the feedback row leads through its keyword; no letters picked across words
    await open('bug'); var a = actRows();
    R.info.bug = rows().slice(0, 6).map(function (r) { return r.section + ': ' + r.text; });
    R.chk.rankBug = a.length > 0 && a[0].text.indexOf('Send feedback to the report owner') === 0 && !hasRow(/Find in the table/) && !hasRow(/Audit Log/);
    await open('feedback'); a = actRows();
    R.chk.rankFeedback = a.length > 0 && a[0].text.indexOf('Send feedback to the report owner') === 0;
    await open('fr'); a = actRows();
    R.info.fr = a.slice(0, 4).map(function (r) { return r.text; });
    R.chk.rankFr = a.length > 1 && a[0].text.indexOf('Freeze up to this column') === 0 && hasRow(/^Refresh the report/);
    await open('grp'); a = actRows();
    R.info.grp = a.slice(0, 4).map(function (r) { return r.text; });
    R.chk.rankGrp = a.length > 0 && a[0].text.indexOf('Group the table') === 0;
    var marks = Array.prototype.map.call(document.querySelectorAll('#pnbPalette .pnb-pal-it[data-id="group"] .pnb-pal-lab mark'), function (m) { return m.textContent; }).join('');
    R.info.marks = marks;
    R.chk.marksWord = marks === 'Grp';
    await open('exp'); a = actRows();
    R.info.exp = a.slice(0, 6).map(function (r) { return r.text; });
    R.chk.rankExp = a.length > 0 && /^Download/.test(a[0].text) && !hasRow(/Find in the table|Keyboard shortcuts|Scroll to the|admin controls/);
    // the box: 760px wide on this 1500px window, the footer one line with its "?" beside the hints
    var bx = box().querySelector('.pnb-pal'), foot = box().querySelector('.pnb-pal-foot'), hint = foot.querySelector('.pnb-pal-hint'), help = foot.querySelector('.pnb-pal-help');
    var bw = bx.getBoundingClientRect().width, fh = foot.getBoundingClientRect().height;
    R.info.box = [bw, fh, hint.getBoundingClientRect().top, help.getBoundingClientRect().top, getComputedStyle(foot).flexWrap];
    R.chk.boxWide = Math.round(bw) === 760;
    R.chk.footerOneLine = fh <= 44 && Math.abs(hint.getBoundingClientRect().top - help.getBoundingClientRect().top) < 6 && getComputedStyle(foot).flexWrap === 'nowrap';
    var cin = getComputedStyle(box().querySelector('.pnb-pal-in')), cbody = getComputedStyle(box().querySelector('.pnb-pal-body')), cfoot = getComputedStyle(foot);
    R.info.pad = [cin.padding, cbody.padding, cfoot.padding];
    R.chk.padding = cin.padding === '13px 15px' && cbody.padding === '9px 5px' && cfoot.padding === '11px 17px';
    // the owner's greyed row: the label whole, the reason capped at 42% with an ellipsis
    penumbra_vars.isReportOwner = true;
    await open('bug');
    var it = document.querySelector('#pnbPalette .pnb-pal-it[data-id="feedback"]'), lab = it && it.querySelector('.pnb-pal-lab'), why = it && it.querySelector('.pnb-pal-why');
    var labW = lab ? lab.getBoundingClientRect().width : 0, whyW = why ? why.getBoundingClientRect().width : 0, rowW = it ? it.getBoundingClientRect().width : 0;
    R.info.owner = [labW, whyW, rowW, why ? why.textContent : null, lab ? lab.firstChild.textContent : null];
    // the label itself ("Send feedback to the report owner...", ~230px) is whole: the lab box keeps at least 300px;
    // the reason is capped at half the row and shows whole when it fits
    R.chk.ownerLabelFits = !!it && labW >= 300 && whyW <= rowW * 0.5 + 1 && /so feedback would come to you/.test(why.textContent) && why.scrollWidth <= why.clientWidth + 1;
    penumbra_vars.isReportOwner = false;
    key('Escape', { target: input() });
  };
  // the photograph: "bug" as the owner, Amethyst, the window 1440 wide (run.py sets the viewport)
  S.pshot9 = async function () {
    await boot(); await ready();
    history.replaceState(null, '', window.location.pathname + '?scn=pshot9&id=zzconf');
    // (the harness carries main.css's theme classes, not index.php's emitted registry: Dark Blue is its dark theme)
    ['theme-dark-blue', 'theme-wolfpack', 'theme-charcoal-gold', 'theme-light-sepia'].forEach(function (c) { document.body.classList.remove(c); });
    document.body.classList.add('theme-dark-blue'); await sleep(150);
    penumbra_vars.isReportOwner = true;
    var ok = await open('bug'); await sleep(200);
    R.chk.open = ok && !!box() && !!row('Send feedback');
  };
  // ---------------------------------------------------------------- ptools / ptoolsv (round 12)
  // the Admin tools rows against the menu the page renders: an admin's page carries the menu (the real chrome's
  // output, menu + the tools JSON beside it) - every row matches a menu link, in the menu's order, with its
  // glyph and description; a row opens its tool through the menu's own link. A viewer's page has no menu:
  // no rows, no section, nothing typed finds a tool.
  function menuItems() { return Array.prototype.map.call(document.querySelectorAll('#zzFootAdmin .pnb-admmenu a[role="menuitem"]'), function (a) { return { label: a.textContent.replace(/^\S+\s+/, '').trim(), href: a.getAttribute('href'), glyph: a.textContent.trim().split(/\s+/)[0] }; }); }
  function toolRows() { return rows().filter(function (r) { return r.section === 'Admin tools'; }); }
  S.ptools = async function () {
    await boot(); await ready();
    var menu = menuItems(), list = window.PENUMBRA_ADMIN_TOOLS || [];
    R.info.menu = menu.map(function (m) { return m.label + '>' + m.href; });
    await open(''); var idle = toolRows();
    R.info.idle = idle.map(function (r) { return r.text + '>' + r.href; });
    var same = menu.length >= 5 && idle.length === menu.length && menu.every(function (m, i) { return idle[i] && idle[i].text === m.label && idle[i].href === m.href && !idle[i].off; });
    var glyphs = Array.prototype.map.call(document.querySelectorAll('#pnbPalette .pnb-pal-it[data-id^="tool:"] .pnb-pal-glyph'), function (g) { return g.textContent; });
    R.info.glyphs = glyphs;
    R.chk.toolsMatchMenu = same && glyphs.length === menu.length && glyphs.every(function (g, i) { return g === menu[i].glyph; }) && list.length === menu.length;
    R.chk.toolsDesc = idle.length > 0 && idle.every(function (r) { return r.sub && r.sub.length > 10; });   // (never vacuous)
    // typed: "gra" finds Grants first among the tools, by its name; "scheduled" finds the Calendar by its description
    type('gra'); await sleep(60); var t1 = toolRows();
    type('scheduled'); await sleep(60); var t2 = toolRows();
    R.info.typed = [t1.map(function (r) { return r.text; }), t2.map(function (r) { return r.text; })];
    R.chk.toolsTyped = t1.length > 0 && t1[0].text === 'Grants' && t2.some(function (r) { return r.text === 'Calendar'; });
    // a row opens its tool the way the menu does: through the menu's link (intercepted here, never followed)
    var opened = [];
    Array.prototype.forEach.call(document.querySelectorAll('#zzFootAdmin .pnb-admmenu a'), function (a) { a.addEventListener('click', function (e) { e.preventDefault(); opened.push(a.getAttribute('href')); }); });
    type('gra'); await sleep(60); await pickRow('Grants', 'Admin tools'); await enter(); await sleep(80);
    R.info.opened = opened;
    R.chk.toolOpens = !box() && opened.length === 1 && opened[0] === 'grants_admin.php';
    // the report tools are untouched on the report page: the Actions section still leads with them
    // (palsweep hotfix, 2026-11-21) a tool just opened sits under Recent (Grants) and is not listed twice: the two sections together hold the menu
    await open(''); var recT = rows().filter(function (r) { return r.section === 'Recent' && menu.some(function (m) { return m.label === r.text; }); });
    R.info.afterReport = [recT.map(function (r) { return r.text; }), toolRows().length];
    R.chk.toolsAfterReport = rows().length > 0 && rows()[0].section !== 'Admin tools' && toolRows().length + recT.length === menu.length && recT.some(function (r) { return r.text === 'Grants'; }) && !toolRows().some(function (r) { return r.text === 'Grants'; });
    key('Escape', { target: input() });
  };
  S.ptoolsv = async function () {
    await boot(); await ready();
    var hasMenu = !!document.querySelector('.pnb-admmenu'), list = window.PENUMBRA_ADMIN_TOOLS;
    await open(''); var idle = toolRows();
    type('grants'); await sleep(60); var typed = toolRows();
    type('repository'); await sleep(60); var typed2 = toolRows();
    R.info.viewer = [hasMenu, list ? list.length : null, idle.length, typed.length, typed2.length, rows().map(function (r) { return r.section; }).filter(function (v, i, a) { return a.indexOf(v) === i; })];
    R.chk.viewerNoTools = !hasMenu && !list && idle.length === 0 && typed.length === 0 && typed2.length === 0 && rows().every(function (r) { return r.section !== 'Admin tools'; });
    key('Escape', { target: input() });
  };
  // ---------------------------------------------------------------- padmin (round 12)
  // an admin tool page (adm.html, the real status bar the chrome renders): the key opens the box, the admin
  // tools and the family settings are the rows, the report tools are absent, a row opens its tool, the card's
  // Quick actions button is there with the bolt, Esc and the focus as everywhere
  S.padmin = async function () {
    await until(function () { return document.readyState === 'complete'; }, 20000); await sleep(300);
    try { localStorage.removeItem(RECENT_KEY); } catch (e) { }
    await ready();
    var stub = document.querySelector('script[src*="penumbra_palette_boot.js"]');
    R.chk.adminStub = !!stub && /data-fn=/.test(stub.outerHTML) && !!(window.PENUMBRA_ADMIN_VARS && window.PENUMBRA_ADMIN_VARS.page === 'admin' && window.PENUMBRA_ADMIN_VARS.isAdmin === true);
    key('k', { ctrl: true, target: document.body }); var ok = await until(function () { return !!box() && modeOf() === 'root'; }, 5000); await sleep(80);
    R.chk.adminOpens = ok;
    var secs = rows().map(function (r) { return r.section; }).filter(function (v, i, a) { return a.indexOf(v) === i; }), ts = texts();
    R.info.rows = rows().map(function (r) { return r.section + ': ' + r.text; }).slice(0, 14);
    var menuN = document.querySelectorAll('#pnbStatusBar .pnb-admmenu a[role="menuitem"]').length;
    R.chk.adminRows = secs.indexOf('Admin tools') >= 0 && toolRows().length === menuN && menuN >= 5 && ts.indexOf('Grants') >= 0 && ts.indexOf('Health') >= 0;
    R.chk.adminSettings = secs.indexOf('For this page') >= 0 && ts.some(function (t) { return /Settings panel/.test(t); }) && ts.some(function (t) { return /^Theme/.test(t); }) && ts.indexOf('Help Center') >= 0;
    R.chk.adminPlaceholder = !!input() && input().getAttribute('placeholder') === 'Type an action, a tool or a report';
    type('pivot'); await sleep(60); var noPivot = !row('Pivot');
    type('download'); await sleep(60); var noDl = !row('Download');
    type('freeze'); await sleep(60); var noFreeze = !row('Freeze');
    type('refresh'); await sleep(60); var noRefresh = !row('Refresh the report');
    R.chk.adminNoReportTools = ok && noPivot && noDl && noFreeze && noRefresh;   // (never vacuous: the box was open)
    type('metrics for'); await sleep(60); R.chk.adminNoReportMetrics = ok && !row('Metrics for this report');   // (round 13)
    var opened = [];
    Array.prototype.forEach.call(document.querySelectorAll('#pnbStatusBar .pnb-admmenu a'), function (a) { a.addEventListener('click', function (e) { e.preventDefault(); opened.push(a.getAttribute('href')); }); });
    type('heal'); await sleep(60); await pickRow('Health', 'Admin tools'); await enter(); await sleep(80);
    R.chk.adminToolOpens = !box() && opened.length === 1 && opened[0] === 'health.php';
    var pb = document.querySelector('#pnbStatusBar .sb-upop-foot a[data-pnb-palette="open"]');
    R.chk.adminCardBtn = !!pb && /^\s*Quick actions\s*$/.test(pb.textContent) && !!pb.querySelector('svg.pnb-foot-ico polygon') && /\(Ctrl\+K\)$/.test(pb.title);
    // Esc chip and the focus back: open from the page's theme select, close with the chip
    var sel = document.getElementById('spThemeSelector'); sel.focus();
    key('k', { ctrl: true, target: sel }); await until(function () { return !!box(); }, 3000); await sleep(40);
    var bx = box(), chip = bx ? bx.querySelector('button.pnb-pal-esc') : null; if (chip) { chip.click(); } await sleep(60);   // (null-safe: the control has no box here)
    R.chk.adminEscBack = !!chip && !box() && document.activeElement === sel;
  };
  // the photograph: an admin page, "gra" typed
  S.pshot12 = async function () {
    await until(function () { return document.readyState === 'complete'; }, 20000); await sleep(300); await ready();
    key('k', { ctrl: true, target: document.body }); var ok = await until(function () { return !!box() && modeOf() === 'root'; }, 5000);
    type('gra'); await sleep(200);
    R.chk.open = ok && !!box() && toolRows().length > 0;
  };
  // the photographs: a function search from the Custom Code editor, a tag search from the SQL editor
  async function shot7(mode, value, text) {
    await boot(); await ready();
    var cm = window.CodeMirror(document.body, { mode: mode, value: value });
    cm.getWrapperElement().style.cssText = 'position:fixed;left:20px;top:120px;width:520px;height:120px;border:1px solid #ccc;z-index:5;background:#fff;';
    cm.setCursor({ line: 0, ch: value.length });
    var ok = await openFromCm(cm, text);
    await until(function () { return fnStateOf() === 'ready'; }, 6000); await sleep(150);
    R.chk.open = ok && !!box() && fnSec().length > 0;
  }
  S.pshot7f = async function () { await shot7('snippet', 'Total awarded: ', 'sum'); };
  S.pshot7t = async function () { await shot7('text/x-sql', 'SELECT * FROM awards WHERE fy = ', 'prompt'); };

  // ---------------------------------------------------------------- psrank (2026-10-21, the searchrank follow-up)
  // The Reports section keeps the server's relevance order (get_server_reports.php: the id is the text, starts with it,
  // a word of the id or the title starts with it, anywhere; newest within). The quicksearch answers with the list live
  // gave for "EPA" (quicksearch_epa.json): a title-weighted fuzzy score had put four mid-word "Department" titles over
  // fi-epa / fi-epa-c and the cap of six cut them. Then the browser's own rows: one the server listed too takes the
  // server's place, one it did not list ranks by the same tiers, a viewer's (no server list) too; and tag:NAME keeps
  // the old order (the browser's own tagged row first).
  S.psrank = async function () {
    await boot(); await ready();
    var xhrUrls = [], xo = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m, u) {
      var a = Array.prototype.slice.call(arguments); u = String(u); xhrUrls.push(u);
      if (u.indexOf('get_server_reports.php?mode=quicksearch') === 0) { a[1] = 'quicksearch_epa.json'; }
      return xo.apply(this, a);
    };
    var wasGlobal = penumbra_vars.isGlobalAdmin, recentsWere = null;
    try { recentsWere = localStorage.getItem('pnb_recent_reports'); } catch (e) { }
    function recents(list) { try { localStorage.setItem('pnb_recent_reports', JSON.stringify(list.map(function (x) { return { id: x[0], title: x[1], ts: Date.now() }; }))); } catch (e) { } }
    // a row's id: the word after its title (a tag pill, when there is one, follows it)
    function rids() { return rows().filter(function (r) { return r.section === 'Reports'; }).map(function (r) { var t = r.text.replace(/tag: .*$/, ''); return t.slice(t.lastIndexOf(' ') + 1); }); }
    async function look(text, n) {
      await open(text); await until(function () { return rids().length >= n; }, 4000); await sleep(150);
      var ids = rids(); key('Escape', { target: input() }); await sleep(30); return ids;
    }
    var DEPT = ['cdprop', 'cdawd', 'hitratio', 'award_compare_monthdeptprimespon'];
    penumbra_vars.isGlobalAdmin = true;
    // the server's list alone (the one recent row matches nothing): its order, cut at six
    recents([['zzpal', 'Palette fixture report']]);
    var a = await look('EPA', 6); R.info.server = a;
    R.chk.serverOrder = a.join(' ') === 'epa-perm fi-epa-c fi-epa fi-epa-c-spoofer cdprop cdawd';
    var lastId = Math.max(a.indexOf('fi-epa'), a.indexOf('fi-epa-c')), firstDept = Math.min.apply(null, DEPT.map(function (d) { var i = a.indexOf(d); return i < 0 ? 99 : i; }));
    R.chk.idOverMidword = a.indexOf('fi-epa') >= 0 && a.indexOf('fi-epa-c') >= 0 && firstDept < 99 && lastId < firstDept;
    // with the browser's own rows: fi-epa (the server lists it too) once, at the server's place; epa-zz (its id starts
    // with the text; not listed) after the server's own such row; cdx-dept (a mid-word title; not listed) under the cut;
    // hitratio under an old title that starts with EPA: ranked from the server's copy (a mid-word title), under the cut
    recents([['cdx-dept', 'Spend by Department'], ['fi-epa', 'Financial Interest & External Professional Activities'], ['epa-zz', 'Zz local copy'], ['hitratio', 'EPA hit ratio (an old title)']]);
    var b = await look('EPA', 6); R.info.merged = b;
    R.chk.mergeOrder = b.join(' ') === 'epa-perm epa-zz fi-epa-c fi-epa fi-epa-c-spoofer cdprop';
    // a viewer: no server list (the discovery gate); the browser's own rows by the same tiers
    penumbra_vars.isGlobalAdmin = false;
    recents([['cdprop', 'Proposals by Department and College Over the Past 5 Fiscal Years-to-Date'], ['fi-epa', 'Financial Interest & External Professional Activities'], ['epa-perm', 'External Professional Activity (EPA) Permission Levels']]);
    var c = await look('epa', 3); R.info.viewer = c;
    R.chk.viewerTiers = c.join(' ') === 'epa-perm fi-epa cdprop';
    // a word starts after a character that is no letter or digit, and an accented letter is one (Oracle's [:alnum:]
    // agrees): "hn" starts no word of "Kuehn" spelt with u-umlaut, so that row (the higher fuzzy score) sits under x-hn
    recents([['kuehn', 'Awards for K' + String.fromCharCode(252) + 'hn'], ['x-hn', 'Zz notes']]);
    var e = await look('hn', 2); R.info.accent = e;
    R.chk.accentWord = e.join(' ') === 'x-hn kuehn';
    // tag:NAME has no relevance order to keep: the browser's own tagged row first, as before (a home row carries tags)
    penumbra_vars.isGlobalAdmin = true;
    recents([['zzpal', 'Palette fixture report']]);
    var hr = document.createElement('div'); hr.className = 'pnl-row'; hr.style.display = 'none';
    hr.setAttribute('data-short-id', 'zz-coi'); hr.setAttribute('data-tags', 'COI'); hr.innerHTML = '<span class="pnl-row-title">Zz conflicts</span>';
    document.body.appendChild(hr);
    var d = await look('tag:COI', 6); R.info.tag = d;
    R.chk.tagLocalFirst = d.length === 6 && d[0] === 'zz-coi';
    hr.parentNode.removeChild(hr);
    penumbra_vars.isGlobalAdmin = wasGlobal; XMLHttpRequest.prototype.open = xo;
    try { if (recentsWere === null) { localStorage.removeItem('pnb_recent_reports'); } else { localStorage.setItem('pnb_recent_reports', recentsWere); } } catch (e) { }
    R.info.calls = xhrUrls.filter(function (u) { return u.indexOf('get_server_reports.php?mode=quicksearch') === 0; }).length;
  };

  // ---------------------------------------------------------------- pchartby (dtpick, 2026-11-05; the user: "the user should
  // always be able to choose") a date column's Chart COLUMN by...: the column's own Chart by list in place (As is, then every
  // grouping), each running Chart this column with its grouping; Chart COLUMN says it groups; none on a text column
  S.pchartby = async function () {
    await boot(); await ready();
    var A0 = A(), oc = A0.chartColumn, calls = [];
    A0.chartColumn = function (c, s) { calls.push([c, s === undefined ? null : s]); return true; };
    try {
      await open('chart v_date by');
      var r0 = row('Chart V_DATE by...');
      R.info.root = texts().slice(0, 8);
      R.chk.pcbRow = !!r0 && !r0.off && /as is, Year, Fiscal Year/.test(r0.sub || '');
      await pickRow('Chart V_DATE by...'); await enter(); await sleep(150);
      var t1 = texts();
      R.info.list = { mode: modeOf(), rows: t1, input: input() ? input().value : null };
      R.chk.pcbList = modeOf() === 'col' && t1.length >= 11 && t1.every(function (x) { return x.indexOf('Chart by: ') === 0; })
        && t1.some(function (x) { return /^Chart by: As is/.test(x); }) && t1.indexOf('Chart by: Fiscal Year') >= 0;
      await pickRow('Chart by: Fiscal Year'); await enter(); await sleep(150);
      R.info.calls = calls.slice();
      R.chk.pcbRuns = JSON.stringify(calls) === JSON.stringify([['V_DATE', 'fy']]) && !box();
      // Chart V_DATE: still one pick, it says it groups by a period
      await open('chart v_date');
      var r1 = rows().filter(function (r) { return r.text === 'Chart V_DATE'; })[0];
      R.chk.pcbChartSub = !!r1 && /grouped into periods that suit its dates/.test(r1.sub || '');   // (dtpick B: no "by" - Chart X by... ranks first)
      // a text column: no Chart ... by... row, its Chart row as it was
      await open('chart v_name');
      var r2 = rows().filter(function (r) { return r.text === 'Chart V_NAME'; })[0];
      R.chk.pcbText = !row('Chart V_NAME by...') && !!r2 && !/grouped/.test(r2.sub || '');
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
    } finally { A0.chartColumn = oc; }
  };

  // ---------------------------------------------------------------- pnchart (numchart, 2026-11-06; the user: "Why not apply
  // this same logic when its a currency/number?") a money column's Chart COLUMN by...: the column's own Chart by list in place
  // (its X axes, no As is), each running Chart this column with that X axis; Chart COLUMN says it charts the column's total
  S.pnchart = async function () {
    await boot(); await ready();
    var A0 = A(), oc = A0.chartColumn, calls = [];
    A0.chartColumn = function (c, s) { calls.push([c, s === undefined ? null : s]); return true; };
    try {
      await open('chart v_amount by');
      var r0 = row('Chart V_AMOUNT by...');
      R.info.root = texts().slice(0, 8);
      R.chk.pncRow = !!r0 && !r0.off && /^pick the X axis: /.test(r0.sub || '') && /Bins/.test(r0.sub || '');
      await pickRow('Chart V_AMOUNT by...'); await enter(); await sleep(150);
      var t1 = texts();
      R.info.list = { mode: modeOf(), rows: t1 };
      R.chk.pncList = modeOf() === 'col' && t1.length >= 3 && t1.every(function (x) { return x.indexOf('Chart by: ') === 0; })
        && t1.indexOf('Chart by: Bins') >= 0 && !t1.some(function (x) { return x === 'Chart by: As is'; });
      await pickRow('Chart by: Bins'); await enter(); await sleep(150);
      R.info.calls = calls.slice();
      R.chk.pncRuns = JSON.stringify(calls) === JSON.stringify([['V_AMOUNT', 'bin']]) && !box();
      await open('chart v_amount');
      var r1 = rows().filter(function (r) { return r.text === 'Chart V_AMOUNT'; })[0];
      R.info.chartSub = r1 ? r1.sub : null;
      R.chk.pncChartSub = !!r1 && /its total by the column that groups it best/.test(r1.sub || '');
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
    } finally { A0.chartColumn = oc; }
  };

  // ---------------------------------------------------------------- pactive (dtpick B, 2026-11-05) the start/end
  // pair's Chart active by... row (main.js headerMenu.activeVariants, stubbed: this fixture has one date column) opens
  // the column's Chart active by list in place; "chart v_date by" ranks Chart V_DATE by... first (the Chart row's
  // sub no longer says "by")
  S.pactive = async function () {
    await boot(); await ready();
    var A0 = A(), keepV = A0.activeVariants, keepC = A0.chartActive, calls = [];
    A0.activeVariants = function (c) {
      if (c !== 'V_DATE') return [];
      return [{ id: 'year', label: 'Year', start: 'V_DATE', end: 'V_END' }, { id: 'fy', label: 'Fiscal Year', start: 'V_DATE', end: 'V_END', suggested: true }];
    };
    A0.chartActive = function (c, id) { calls.push([c, id]); return true; };
    try {
      await open('chart active');
      var r0 = row('Chart active by... (V_DATE to V_END)');
      R.info.root = texts().slice(0, 6);
      R.chk.paRow = !!r0 && !r0.off && /every period it runs/.test(r0.sub || '');
      await pickRow('Chart active by... (V_DATE to V_END)'); await enter(); await sleep(150);
      var t1 = texts();
      R.info.list = { mode: modeOf(), rows: t1, input: input() ? input().value : null };
      R.chk.paList = modeOf() === 'col' && t1.length === 2 && t1[0] === 'Chart active by: Year' && t1[1] === 'Chart active by: Fiscal Year (suggested)';
      await pickRow('Chart active by: Fiscal Year (suggested)'); await enter(); await sleep(150);
      R.info.calls = calls.slice();
      R.chk.paRuns = JSON.stringify(calls) === JSON.stringify([['V_DATE', 'fy']]);
      await open('chart v_name active');
      R.chk.paNone = !row('Chart active by... (V_NAME');
      await open('chart v_date by');
      R.info.rank = texts().slice(0, 3);
      R.chk.paRank = texts()[0] === 'Chart V_DATE by...';
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
      // every act of the Chart active by list: an entry or a recorded exemption
      var macts = pal('menuActs')(fth('V_DATE')), cov = pal('columnActs')(), miss = macts.filter(function (x) { return cov.indexOf(x) < 0 && !P().exempt(x); });
      R.info.cover = { acts: macts, missing: miss };
      R.chk.paCover = macts.indexOf('chartActive-fy') >= 0 && miss.length === 0;
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
    } finally { A0.activeVariants = keepV; A0.chartActive = keepC; }
  };

  // ---------------------------------------------------------------- ppvactive (dtpick D2, 2026-11-05) the pair's
  // Pivot active by... row (main.js headerMenu.pivotActiveVariants, stubbed as pactive does) opens the column's Pivot
  // active by list in place; "pivot by v_date active" ranks it first; every act of the list covered
  S.ppvactive = async function () {
    await boot(); await ready();
    var A0 = A(), keepV = A0.pivotActiveVariants, keepP = A0.pivotActive, keepCV = A0.activeVariants, calls = [];
    A0.pivotActiveVariants = function (c) {
      if (c !== 'V_DATE') return [];
      return [{ id: 'year', label: 'Year', start: 'V_DATE', end: 'V_END' }, { id: 'fy', label: 'Fiscal Year', start: 'V_DATE', end: 'V_END' }];
    };
    A0.pivotActive = function (c, id) { calls.push([c, id]); return true; };
    try {
      await open('pivot active');
      var r0 = row('Pivot active by... (V_DATE to V_END)');
      R.info.root = texts().slice(0, 6);
      R.chk.ppRow = !!r0 && !r0.off && /every period it runs/.test(r0.sub || '');
      await pickRow('Pivot active by... (V_DATE to V_END)'); await enter(); await sleep(150);
      var t1 = texts();
      R.info.list = { mode: modeOf(), rows: t1, input: input() ? input().value : null };
      R.chk.ppList = modeOf() === 'col' && t1.length === 2 && t1[0] === 'Pivot active by: Year' && t1[1] === 'Pivot active by: Fiscal Year';
      await pickRow('Pivot active by: Fiscal Year'); await enter(); await sleep(150);
      R.info.calls = calls.slice();
      R.chk.ppRuns = JSON.stringify(calls) === JSON.stringify([['V_DATE', 'fy']]);
      await open('pivot by v_name active');
      R.chk.ppNone = !row('Pivot active by... (V_NAME');
      await open('pivot by v_date active');
      R.info.rank = texts().slice(0, 3);
      R.chk.ppRank = /^Pivot active by\.\.\. \(V_DATE to V_END\)$/.test(texts()[0] || '');
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
      var macts = pal('menuActs')(fth('V_DATE')), cov = pal('columnActs')(), miss = macts.filter(function (x) { return cov.indexOf(x) < 0 && !P().exempt(x); });
      R.info.cover = { acts: macts, missing: miss };
      R.chk.ppCover = macts.indexOf('pivotActive-fy') >= 0 && miss.length === 0;
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
    } finally { A0.pivotActiveVariants = keepV; A0.pivotActive = keepP; A0.activeVariants = keepCV; }
  };

  // ---------------------------------------------------------------- pfbucket (fbucket 2, 2026-11-06; the user: "supporting it in
  // the dropdown menu of the search bar similar to the dropdown menus of charting") Filter COLUMN by...: a column's buckets (the
  // Visual Filter Builder's second dropdown) in place; a pick opens the builder on a new row for it (openBucketRow, recorded
  // here); "filter X by fiscal" selects the row and narrows its list; a money column has one, a text column none; a typed
  // bucket condition (V_DATE:fy = FY26) is a condition on the column and runs into the filter box
  // (2026-12-12, copies) Show duplicates in COLUMN: the filter's count of copies, beside what the box holds
  S.pcopies = async function () {
    await boot(); await ready();
    var tsb = document.getElementById('tableSearch');
    await open('duplicates v_status');
    var r = row('Show duplicates in V_STATUS');
    R.info.dups = { rows: texts().slice(0, 5), sub: r && r.sub };
    R.chk.cpRow = !!r && !r.off && /share a value/.test(r.sub || '');
    if (r) { await pickRow('Show duplicates in V_STATUS'); await enter(); await sleep(600); }
    R.info.box = tsb.value;
    R.chk.cpRuns = tsb.value === 'V_STATUS:copies > 1' && !box();
    // a typed copies condition is a condition on the column
    await open('V_NAME:copies = 1');
    R.chk.cpHand = !!row('Filter: V_NAME:copies = 1');
    R.info.hand = texts().slice(0, 4);
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
  };
  S.pfbucket = async function () {
    await boot(); await ready();
    var B = window._penumbraSearchBuilder, ob = B ? B.openBucketRow : null, calls = [];
    if (B) B.openBucketRow = function (c, sx) { calls.push([c, sx]); return true; };
    try {
      await open('filter v_date by');
      var r0 = row('Filter V_DATE by...');
      R.info.root = texts().slice(0, 8);
      R.chk.fbRow = !!r0 && !r0.off && /^pick the bucket: Year, Fiscal Year, /.test(r0.sub || '');
      R.chk.fbTop = selRow().text === 'Filter V_DATE by...';
      await enter(); await sleep(150);
      var t1 = texts();
      R.info.list = { mode: modeOf(), rows: t1, input: input() ? input().value : null, ph: input() ? input().getAttribute('placeholder') : null };
      R.chk.fbList = modeOf() === 'fbucket' && t1.length >= 10 && t1[0] === 'Year' && t1[1] === 'Fiscal Year' && t1.indexOf('Day of Week') >= 0
        && !!input() && input().value === '' && input().getAttribute('placeholder') === 'Which bucket?';
      await pickRow('Fiscal Year'); await enter(); await sleep(150);
      R.info.calls = calls.slice();
      R.chk.fbRuns = JSON.stringify(calls) === JSON.stringify([['V_DATE', ':fy']]) && !box();
      // "filter v_date by fiscal": the row is the top match, its list narrowed to the fiscal buckets
      calls.length = 0;
      await open('filter v_date by fiscal');
      var top = selRow().text;
      await enter(); await sleep(150);
      var t2 = texts();
      R.info.narrow = { top: top, mode: modeOf(), rows: t2, input: input() ? input().value : null };
      R.chk.fbNarrow = top === 'Filter V_DATE by...' && modeOf() === 'fbucket' && !!input() && input().value === 'fiscal'
        && JSON.stringify(t2.slice().sort()) === JSON.stringify(['Fiscal Quarter', 'Fiscal Year', 'Fiscal Year › Quarter']);
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
      // a money column has its row (its bins); a text column with no buckets (V_STATUS: Open / Closed / Pending) has none
      // (this fixture's V_NAME, two words a cell, reads as a list split by a space - as the Group dialog reads it: its row is right)
      await open('filter v_amount by');
      var r3 = row('Filter V_AMOUNT by...');
      R.info.num = r3 ? r3.sub : null;
      R.chk.fbNum = !!r3 && /Bins of /.test(r3.sub || '');
      await open('filter v_status by');
      R.info.text = texts().slice(0, 6);
      R.chk.fbText = !row('Filter V_STATUS by...');
      // (fbucket sweep) the row's keywords hold the bucket ids: two words, each in the label or the keywords, find it
      // ("v_date fy", "v_date dow"; "filter v_date by fy" is a question: its long words alone find the row)
      await open('v_date fy');
      var kwFy = !!row('Filter V_DATE by...');
      await open('v_date dow');
      R.info.kw = [kwFy, !!row('Filter V_DATE by...')];
      R.chk.fbKw = kwFy && !!row('Filter V_DATE by...');
      // a typed bucket condition: Filter: V_DATE:fy = FY26, run into the filter box
      await open('V_DATE:fy = FY26');
      var h = row('Filter: V_DATE:fy = FY26');
      R.info.hand = texts().slice(0, 6);
      R.chk.fbHand = !!h && !h.off;
      if (h) { await pickRow('Filter: V_DATE:fy = FY26'); await enter(); await sleep(500); }
      var tsb = document.getElementById('tableSearch');
      R.info.box = tsb ? tsb.value : null;
      R.chk.fbHandRuns = !!h && !!tsb && tsb.value === 'V_DATE:fy = FY26';
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
      // a slow reading (150 ms a column). fbSlow: the keystroke right after the box opens waits at most ~0.5 s for it.
      // fbWarm: the reading begins in idle moments when the box opens, so a keystroke after a wait (nothing typed
      // meanwhile: an empty box renders no combinations) finds every column read - at once, with the row
      var api = window._penumbraSearchAPI, g0 = api ? api.getBucketVariants : null, d1 = -1, d2 = -1, warmRow = false;
      if (g0) { api.getBucketVariants = function () { var t = performance.now(); while (performance.now() - t < 150) { } return g0.apply(api, arguments); }; }
      try {
        if (P() && P().open) { P().open(''); }
        var t0 = performance.now(); type('filter v_date by'); d1 = Math.round(performance.now() - t0);
        if (box()) { key('Escape', { target: input() }); await sleep(30); }
        if (P() && P().open) { P().open(''); }
        await sleep(2500);
        var t1 = performance.now(); type('filter v_date by'); d2 = Math.round(performance.now() - t1);
        warmRow = !!row('Filter V_DATE by...');
      } finally { if (g0) { api.getBucketVariants = g0; } }
      R.info.slow = { firstMs: d1, afterWaitMs: d2, row: warmRow };
      R.chk.fbSlow = d1 >= 0 && d1 < 500;
      R.chk.fbWarm = d2 >= 0 && d2 < 140 && warmRow;
      if (box()) { key('Escape', { target: input() }); await sleep(30); }
    } finally { if (B) B.openBucketRow = ob; }
  };

  // (wcag mod, 2026-11-07, the November rescan's Moderate M6 + M7 [4.1.3]) the box's one live region (the footer's status) says
  // more to a screen reader, its shown words unchanged: a search with no match "No matches"; the Which column?, column-actions,
  // Filter COLUMN by... and theme lists their count ("N options" untyped, "N matches" typed, "No matches"); a Jarvis answer
  // "It begins: <its first sentence>" (150 characters at most) after "Jarvis answered. Press Tab to read it.", once. The extra words sit in a
  // .pnb-pal-sr span inside the status, never drawn (1px clipped). The main list's own count and the desktop Esc chip unchanged (guards).
  function srText() { var s = box() ? box().querySelector('.pnb-pal-status .pnb-pal-sr') : null; return s ? s.textContent : null; }
  function shownText() { var s = box() ? box().querySelector('.pnb-pal-status') : null; if (!s) return null; var t = ''; Array.prototype.forEach.call(s.childNodes, function (n) { if (n.nodeType === 3) t += n.nodeValue; }); return t; }
  function srHiddenNow() { var s = box() ? box().querySelector('.pnb-pal-status .pnb-pal-sr') : null; if (!s) return false; var r = s.getBoundingClientRect(), cs = getComputedStyle(s); return r.width <= 1 && r.height <= 1 && cs.position === 'absolute' && cs.overflow === 'hidden'; }
  function cnt(n, typed) { return n ? n + (typed ? (n === 1 ? ' match' : ' matches') : (n === 1 ? ' option' : ' options')) : 'No matches'; }
  // (palsweep I9, 2026-11-21) the list modes say which list they are first: "Sort ascending: 12 options"; palM() drops that name, palHas() asks for it
  function palM(s) { return String(s == null ? '' : s).replace(/^[^:]+: /, ''); }
  function palHas(s) { return /^[^:]+: /.test(String(s == null ? '' : s)); }
  S.pwcagm = async function () {
    await boot(); await ready();
    // the main list: a typed search with no match says "No matches"; nothing shown in the footer for it; the hidden words not drawn
    // (the filter box and Find take any text on a report: both out of the way for this one search, back after it)
    var tsb = document.getElementById('tableSearch'), tsd = tsb ? tsb.style.display : '', PF = window.Penumbra ? window.Penumbra.find : undefined;
    if (tsb) tsb.style.display = 'none'; if (window.Penumbra) window.Penumbra.find = null;
    var ok, note, stEl;
    try {
      ok = await open('zzqqxxjj');
      note = box() ? box().querySelector('.pnb-pal-note') : null; stEl = box() ? box().querySelector('.pnb-pal-status') : null;
      R.info.none = [ok, texts().slice(0, 4), note ? note.textContent : null, shownText(), srText(), stEl ? stEl.getBoundingClientRect().width : null];
      R.chk.srHidden = srHiddenNow() && !!stEl && stEl.getBoundingClientRect().width <= 1;
    } finally { if (tsb) tsb.style.display = tsd; if (window.Penumbra) window.Penumbra.find = PF; }
    R.chk.noMatchSaid = ok && !!note && shownText() === '' && srText() === 'No matches';
    // a search with matches: the shown count as before, nothing extra (a guard)
    type('freeze up'); await sleep(60);
    R.info.some = [shownText(), srText()];
    R.chk.matchCountKept = /^[0-9]+ match(es)?/.test(shownText() || '') && srText() === null;
    // Which column?: "N options" untyped, "N matches" typed, "No matches"; the footer shows none of it
    await enter(); await sleep(60);
    var p0 = [modeOf(), rows().length, shownText(), srText()];
    type('v_am'); await sleep(60);
    var p1 = [rows().length, shownText(), srText()];
    type('zzqq'); await sleep(60);
    var p2 = [rows().length, shownText(), srText()];
    R.info.pick = [p0, p1, p2];
    R.chk.pickCount = p0[0] === 'pick' && p0[1] > 1 && p0[2] === '' && palHas(p0[3]) && palM(p0[3]) === cnt(p0[1], false) && p1[0] >= 1 && p1[1] === '' && palM(p1[2]) === cnt(p1[0], true);
    R.chk.pickNone = p0[0] === 'pick' && p2[0] === 0 && p2[1] === '' && palM(p2[2]) === 'No matches';
    // a column's actions
    await open('v_name'); await pickRow('V_NAME', 'Columns'); await enter(); await sleep(60);
    var c0 = [modeOf(), rows().length, shownText(), srText()];
    type('sort'); await sleep(60);
    var c1 = [rows().length, shownText(), srText()];
    R.info.col = [c0, c1];
    R.chk.colCount = c0[0] === 'col' && c0[1] > 3 && c0[2] === '' && palHas(c0[3]) && palM(c0[3]) === cnt(c0[1], false) && c1[0] >= 1 && palM(c1[2]) === cnt(c1[0], true);
    // Filter COLUMN by...: the column's buckets
    var B = window._penumbraSearchBuilder, ob = B ? B.openBucketRow : null;
    if (B) B.openBucketRow = function () { return true; };
    try {
      await open('filter v_date by'); await pickRow('Filter V_DATE by...'); await enter(); await sleep(150);
      var b0 = [modeOf(), rows().length, shownText(), srText()];
      R.info.bucket = b0;
      R.chk.bucketCount = b0[0] === 'fbucket' && b0[1] >= 10 && b0[2] === '' && palHas(b0[3]) && palM(b0[3]) === cnt(b0[1], false);
    } finally { if (B) B.openBucketRow = ob; }
    // the theme list
    await open('theme'); await pickRow('Theme...', 'Actions'); await enter(); await sleep(60);
    var t0 = [modeOf(), rows().length, shownText(), srText()];
    type('dark'); await sleep(60);
    var t1 = [rows().length, shownText(), srText()];
    R.info.theme = [t0, t1];
    R.chk.themeCount = t0[0] === 'theme' && t0[1] > 5 && t0[2] === '' && palHas(t0[3]) && palM(t0[3]) === cnt(t0[1], false) && t1[0] >= 1 && palM(t1[2]) === cnt(t1[0], true);
    key('Escape', { target: input() }); await sleep(60);
    // the desktop Esc chip: shown, its word "Esc", no X drawn (a guard: unchanged)
    await open('');
    var esc0 = box() ? box().querySelector('.pnb-pal-in > .pnb-pal-esc') : null, ecs = esc0 ? getComputedStyle(esc0) : null, er = esc0 ? esc0.getBoundingClientRect() : null;
    R.info.escDesk = esc0 ? [ecs.display, ecs.fontSize, getComputedStyle(esc0, '::before').content, esc0.textContent, Math.round(er.width), Math.round(er.height)] : null;
    R.chk.escDesktopSame = !!esc0 && ecs.display !== 'none' && ecs.fontSize === '11px' && esc0.textContent === 'Esc' && /^(none|normal)$/.test(getComputedStyle(esc0, '::before').content);
    key('Escape', { target: input() }); await sleep(60);
    // Jarvis: the answer's first sentence said after the shown words, once; a long first sentence capped at 150 characters
    history.replaceState(null, '', window.location.pathname + '?scn=pwcagm&id=zzconf');
    var was = { a: penumbra_vars.isAdmin, g: penumbra_vars.isGlobalAdmin, ai: penumbra_vars.aiAllowed, u: penumbra_vars.aiProxyUrl };
    penumbra_vars.aiProxyUrl = 'ai_assist_chips.json'; penumbra_vars.aiAllowed = true; penumbra_vars.isAdmin = true; penumbra_vars.isGlobalAdmin = true;
    jipAjaxOn(); jipReqs.length = 0; jipDelay = 400;
    var thL = fth('V_LINK'); thL.style.display = 'none';
    var DONE = 'Jarvis answered. Press Tab to read it.', said = [], mo = null;
    try {
      await open('how do I group these rows'); var picked = await pickRow('Ask Jarvis:');
      var st = box() ? box().querySelector('.pnb-pal-status') : null;
      if (st) { mo = new MutationObserver(function () { said.push(st.textContent); }); mo.observe(st, { childList: true, characterData: true, subtree: true }); }
      if (picked) { await enter(); }
      await until(function () { return !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')); }, 4000); await sleep(200);
      type((input() ? input().value : '') + ' '); await sleep(80);   // a re-render: nothing said again
      if (mo) { mo.disconnect(); }
      var full = DONE + ' It begins: Group the rows by their status and look at the open ones.';
      R.info.lead = [picked, shownText(), srText(), said.filter(function (s, i) { return s !== said[i - 1]; })];
      R.chk.leadSaid = !!picked && shownText() === DONE && srText() === ' It begins: Group the rows by their status and look at the open ones.' && srHiddenNow()
        && said.filter(function (s) { return s === full; }).length === 1;
      key('Escape', { target: input() }); await sleep(80);
      var longS = 'Word '; while (longS.length < 300) { longS += 'more words without any stop '; }
      window.__jipReplyOverride = { status: 'success', reply: longS + 'end. Second sentence.' };
      await open('why are these rows grouped like this today'); picked = await pickRow('Ask Jarvis:'); if (picked) { await enter(); }
      await until(function () { return !!(aiBox() && aiBox().querySelector('.pnb-pal-ai-answer')); }, 4000); await sleep(200);
      var lt = srText() || '';
      R.info.cap = [picked, lt.length, lt.slice(-20), shownText()];
      R.chk.leadCapped = !!picked && shownText() === DONE && lt.indexOf(' It begins: Word more words') === 0 && lt.length <= 12 + 150 && /\.\.\.$/.test(lt) && lt.indexOf('Second') < 0;
    } finally {
      window.__jipReplyOverride = null;
      if (box()) { key('Escape', { target: input() }); await sleep(60); }
      thL.style.display = ''; jipAjaxOff();
      penumbra_vars.isAdmin = was.a; penumbra_vars.isGlobalAdmin = was.g; penumbra_vars.aiAllowed = was.ai; penumbra_vars.aiProxyUrl = was.u;
      history.replaceState(null, '', window.location.pathname + '?scn=pwcagm');
    }
  };
  // (wcag mod, 2026-11-07, M8 [1.4.10]) a 400px-wide window (the runner sets it; 400% zoom of a 1600px screen): the box fills the
  // screen and keeps its close control for pointer and touch: the Esc chip drawn as an X, 24px at least, named "Close quick actions";
  // a click on it closes the box
  S.pnarrow = async function () {
    await boot(); await ready();
    var ok = await open('');
    var bx = box() ? box().querySelector('.pnb-pal') : null, br = bx ? bx.getBoundingClientRect() : null;
    var esc0 = box() ? box().querySelector('.pnb-pal-in > .pnb-pal-esc') : null, ecs = esc0 ? getComputedStyle(esc0) : null, er = esc0 ? esc0.getBoundingClientRect() : null;
    var before = esc0 ? getComputedStyle(esc0, '::before').content : null;
    R.info.narrow = { ok: ok, w: window.innerWidth, box: br ? [Math.round(br.width), Math.round(br.height)] : null, esc: esc0 ? [ecs.display, Math.round(er.width), Math.round(er.height), before, esc0.getAttribute('aria-label'), ecs.color] : null };
    R.chk.sheetFull = ok && window.innerWidth <= 480 && !!br && Math.round(br.width) === window.innerWidth;
    R.chk.escNarrowShown = !!esc0 && ecs.display !== 'none' && er.width >= 24 && er.height >= 24 && er.right <= window.innerWidth && before === '"×"' && esc0.getAttribute('aria-label') === 'Close quick actions';
    var shown = !!esc0 && ecs.display !== 'none';
    if (shown) { esc0.click(); await sleep(80); }
    R.chk.escNarrowCloses = shown && !box();
  };

  // ================================================================ (palsweep, 2026-11-21) the Quick actions sweep's 40 fixes, held
  // ppsrank: the Top match and the hand-offs (672b50d, ed43d1e); ppskeys: keys, focus, Esc order, Jarvis, the editor insert (batch 2,
  // 7014099); ppsnarrow: a 400px window (a greyed row's reason under its name). Each check has a mutant in run.py reverting its fix.
  function ppsSetup(name) {
    r21Vars();
    history.replaceState(null, '', window.location.pathname + '?scn=' + name + '&id=zzconf');
    var hiddenUp = $('#resultsTable').parents().filter(function () { return $(this).css('display') === 'none'; }); hiddenUp.show(); $('#resultsTable').show();
    penumbra_vars.aiAllowed = true; penumbra_vars.canEditReport = true;
  }
  function ppsTop() { var r = rows()[0]; return (r && r.section === 'Top match') ? r : null; }
  async function ppsTopFor(q) { await open(q); await sleep(q.length >= 3 ? 450 : 200); var t = ppsTop(); R.info['t_' + q] = [t ? t.text : null, t ? !!t.off : null, t ? t.why : null, texts().slice(0, 4)]; return t; }
  S.ppsrank = async function () {
    await boot(); await ready(); ppsSetup('ppsrank'); await sleep(100);
    // (1) a late redraw - the functions index answering 500 ms after the first open - keeps the row the keyboard moved to
    fnDelay = 500;
    await open('v_'); await sleep(30);
    key('ArrowDown', { target: input() }); key('ArrowDown', { target: input() });
    var bi = selIdx(), before = selRow().text;
    await until(function () { return fnStateOf() === 'ready' || fnStateOf() === 'failed'; }, 5000); await sleep(150);
    fnDelay = 0;
    R.info.late = [bi, before, selIdx(), selRow().text, fnStateOf()];
    R.chk.lateRedrawKept = bi >= 2 && !!before && selRow().text === before && selIdx() === bi && fnStateOf() === 'ready';
    var t;
    // (2) "group by X": a row for X only; no such column = a greyed row that says so, never the first column's
    t = await ppsTopFor('group by zz'); R.chk.groupNoCol = !!t && t.off && /No shown column matches "zz"/.test(t.why || '');
    // ...and a word that every Group by row carries as a keyword ("sections") names no column: never the first column's row
    t = await ppsTopFor('group by sections'); R.chk.groupKwNoCol = rows().length > 0 && !(t && !t.off && /^Group by V_/.test(t.text));
    t = await ppsTopFor('group by v_status'); R.chk.groupCol = !!t && !t.off && t.text.indexOf('Group by V_STATUS') === 0;
    // (4) an action whose name starts with the words leads; "send feedback" is no recipient; "email questions@..." is
    t = await ppsTopFor('send feedback'); R.chk.feedbackTop = !!t && /^Send feedback/.test(t.text) && rowIndex('Email this report to') < 0;
    t = await ppsTopFor('email questions@ncsu.edu'); R.chk.mailAddress = !!t && t.text === 'Email this report to questions@ncsu.edu';
    // (6) "sort by NAME": the column's own sort, from a word of its name; never from the middle of a word
    t = await ppsTopFor('sort by name'); R.chk.verbRow = !!t && !t.off && t.text === 'Sort V_NAME ascending';
    if (R.chk.verbRow) { await enter(); await sleep(300); }
    R.chk.verbRuns = !!R.chk.verbRow && !box() && !!A() && A().sortDir('V_NAME') === 'asc';
    t = await ppsTopFor('sort v_amount desc'); R.chk.verbDesc = !!t && t.text === 'Sort V_AMOUNT descending';
    await ppsTopFor('sort by ame'); R.chk.verbWordStart = !rows().some(function (r) { return /^Sort V_NAME/.test(r.text); }) && rows().length > 0;
    // (25) a question that starts with "where" is no filter
    t = await ppsTopFor('where do i change the theme'); R.chk.whereQuestion = rows().length > 0 && !(t && /^Filter/.test(t.text)) && !rows().some(function (r) { return /^Filter this report for do i/.test(r.text); });
    // (8) and/or: every part a condition = as typed; "and" inside one value = one quoted value
    t = await ppsTopFor('filter v_status = open and v_name = x'); R.chk.compoundAsTyped = !!t && t.text === 'Filter: v_status = open and v_name = x';
    t = await ppsTopFor('filter v_status = Electrical and Computer'); R.chk.andInValue = !!t && t.text === "Filter: V_STATUS = 'Electrical and Computer'";
    // (5) the name that IS the text first; (I3) accents folded, the highlight on the text's own characters
    var m1 = (P() && P().match) ? P().match('pi', 'PI') : null, m2 = (P() && P().match) ? P().match('pi', 'PI_NAME') : null;
    R.chk.exactFirst = !!m1 && !!m2 && m1.score > m2.score;
    var mf = (P() && P().match) ? P().match('resume', 'R\u00e9sum\u00e9') : null;
    R.chk.accentFold = !!mf && mf.idx.join(',') === '0,1,2,3,4,5';
    // the header menu's Find in this column... has its row
    await open('find in this column'); await sleep(150); var fi = row('Find in this column...');
    R.chk.findInRow = !!fi && !fi.off;
    // (9) a snapshot comparison: no per-column Group by / Chart / Copy rows
    document.body.classList.add('snapshot-comparison-active');
    await open('group by v_status'); await sleep(150);
    R.info.cmp = texts().slice(0, 4);
    R.chk.cmpNoCombos = rows().length > 0 && !rows().some(function (r) { return /^Group by V_STATUS/.test(r.text); });
    document.body.classList.remove('snapshot-comparison-active');
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
  };
  S.ppskeys = async function () {
    await boot(); await ready(); ppsSetup('ppskeys'); await sleep(100);
    // (7) Esc with the box open: the box closes and a page Escape handler registered after main.js never sees it
    window.__zzPageEsc = [];
    await open('v_');
    key('Escape', { target: input() }); await sleep(60);
    R.info.esc = [!!box(), window.__zzPageEsc.length];
    R.chk.escFirst = !box() && window.__zzPageEsc.length === 0;
    key('Escape', { target: document.body }); await sleep(30);
    R.chk.escPageAfter = window.__zzPageEsc.length === 1;   // the box shut: the page's own Escape works (a guard)
    window.__zzPageEsc = null;
    // Ctrl+K again closes the box; (12) over the full-screen chart viewer nothing opens
    await open('v'); ctrlK(); await sleep(60); R.chk.toggleCloses = !box();
    var ov = document.createElement('div'); ov.id = 'chartCarouselOverlay'; ov.style.cssText = 'position:fixed;inset:0;z-index:5;'; document.body.appendChild(ov);
    ctrlK(); await sleep(80); R.chk.fullscreenIgnored = !box(); ov.remove();
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    // (31) Page Down / Page Up move a page of the list; the page behind stays
    await open('a'); await sleep(60);
    var y0 = window.scrollY, s0 = selIdx(), pd = key('PageDown', { target: input() }), s1 = selIdx(); key('PageUp', { target: input() }); var s2 = selIdx();
    R.info.page = [s0, s1, s2, rows().length, window.scrollY - y0, pd];
    R.chk.pageMoves = pd && s1 > s0 + 1 && s2 < s1 && window.scrollY === y0;
    // (I2, 32) the chip: a click on its name steps back one level with the words typed before; (I9) the mode said first
    await open('sort asc'); await pickRow('Sort ascending'); await enter(); await sleep(60);
    var m0 = modeOf(); type('v_n'); await sleep(50);
    var say = srText(), ct = box() ? box().querySelector('.pnb-pal-chip-t') : null;
    if (ct) { ct.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true })); } await sleep(60);
    R.info.chip = [m0, say, modeOf(), input() ? input().value : null];
    R.chk.chipBack = m0 === 'pick' && !!ct && modeOf() === 'root' && !!input() && input().value === 'sort asc';
    R.chk.modeSaid = m0 === 'pick' && /^Sort ascending: /.test(say || '');
    await pickRow('Sort ascending'); await enter(); await sleep(60); type(''); await sleep(30); key('Backspace', { target: input() }); await sleep(60);
    R.chk.backspaceKeeps = modeOf() === 'root' && !!input() && input().value === 'sort asc';
    // (14) a press on the box's own frame keeps the focus in the input
    await open('v'); var foot = box() ? box().querySelector('.pnb-pal-foot') : null, fe = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
    if (foot) { foot.dispatchEvent(fe); } await sleep(30);
    R.chk.frameKeepsFocus = !!foot && fe.defaultPrevented && document.activeElement === input();
    // (23) each section a group named by its heading; a note sits outside the listbox
    await open('v'); await sleep(60);
    var gs = box() ? box().querySelectorAll('#pnbPaletteList > [role="group"]') : [], named = Array.prototype.filter.call(gs, function (g) { var id = g.getAttribute('aria-labelledby'), h = id ? document.getElementById(id) : null; return !!h && h.textContent.trim().length > 0; });
    R.info.groups = [gs.length, named.length];
    R.chk.groupsNamed = named.length >= 2 && !!box() && !box().querySelector('#pnbPaletteList > .pnb-pal-sec') && !box().querySelector('#pnbPaletteList > .pnb-pal-it');
    await open('sort asc'); await pickRow('Sort ascending'); await enter(); await sleep(60); type('zzqqxx'); await sleep(60);
    R.chk.noteOutside = !!box() && !!box().querySelector('.pnb-pal-notes .pnb-pal-note') && !box().querySelector('#pnbPaletteList .pnb-pal-note');
    // (I9) Show N more: the keyboard stays on the first row it brought
    await open('a'); await sleep(60); var mi = rowIndex('Show ');
    if (mi >= 0 && P() && P().select) { P().select(mi); await enter(); await sleep(80); }
    R.info.more = [mi, selIdx(), selRow().text];
    R.chk.moreKeeps = mi > 0 && selIdx() >= mi && !selRow().off && !/^Show \d+ more/.test(selRow().text || '');
    // (I5) recents: the first three that apply shown, of the ten kept
    try { localStorage.setItem(RECENT_KEY, JSON.stringify(['refresh', 'settings', 'header', 'rowheight', 'save', 'vh', 'console', 'ai'])); } catch (e) { }
    await open(''); await sleep(60);
    var rec = rows().filter(function (r) { return r.section === 'Recent'; });
    R.info.rec = rec.map(function (r) { return r.text; });
    R.chk.recentsThree = rec.length === 3;
    try { localStorage.removeItem(RECENT_KEY); } catch (e) { }
    // (I6) a switched-off control is never clicked; the toast says so
    var hb = document.getElementById('settingsPanelHandle'), hclicks = 0;
    if (hb) { $(hb).on('click.zzps', function () { hclicks++; }); hb.setAttribute('aria-disabled', 'true'); }
    window.__toasts = [];
    await open('open or close the settings panel'); await pickRow('Open or close the Settings panel'); await enter(); await sleep(150);
    R.info.dis = [!!hb, hclicks, window.__toasts.slice(-1)];
    R.chk.disabledNotClicked = !!hb && hclicks === 0 && window.__toasts.some(function (x) { return /switched off/.test(x); });
    if (hb) { hb.removeAttribute('aria-disabled'); $(hb).off('click.zzps'); }
    // (10) row height reads the state in force: on, the panel's checkbox stale (as a page load leaves it), one run turns it off
    var tg = document.getElementById('spRowExpandToggle');
    if (tg) {
      document.body.classList.remove('disable-auto-expand'); tg.checked = false;
      await open('consistent row height'); await pickRow('Consistent row height'); await enter(); await sleep(200);
    }
    R.chk.rowHeightFirst = !!tg && document.body.classList.contains('disable-auto-expand');
    document.body.classList.remove('disable-auto-expand'); if (tg) { tg.checked = false; }
    // (28) Shift+Enter replaces the word being typed (the Custom Code editor's own Ctrl+Space way)
    var cm = window.CodeMirror ? window.CodeMirror(document.body, { mode: 'snippet', value: 'x = cou' }) : null, ci = -1;
    if (cm) {
      cm.setCursor({ line: 0, ch: 7 });
      await openFromCm(cm, 'count');
      await until(function () { return fnStateOf() === 'ready'; }, 5000); type('count'); await sleep(100);
      var rs = rows(); for (var k = 0; k < rs.length; k++) { if (rs[k].insert && rs[k].text.indexOf('count(') === 0) { ci = k; break; } }
      if (ci >= 0) { P().select(ci); key('Enter', { target: input(), shift: true }); await sleep(150); }
    }
    R.info.ins = [ci, cm ? cm.getValue() : null];
    R.chk.insertReplaces = ci >= 0 && /^x = count\(/.test(cm.getValue()) && cm.getValue().indexOf('coucount') < 0;
    if (cm) { cm.getWrapperElement().remove(); }
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
    // (26) Ask Jarvis in the box waits while the panel's own request is on its way; (13) typing over an answer goes back to the list
    var sb = document.getElementById('aiSendBtn'), madeSb = false;
    if (!sb) { sb = document.createElement('button'); sb.id = 'aiSendBtn'; document.body.appendChild(sb); madeSb = true; }
    sb.classList.add('ai-btn-loading');
    var asks = 0, AIw = window.penumbraAi;
    var stubAi = { ask: function () { asks++; return { abort: function () { } }; }, render: function (x) { return String(x); }, split: function (x) { return { text: String(x), actions: [] }; }, chips: function () { }, open: function () { } };
    window.penumbraAi = stubAi;
    await open('how do i sum a column'); await sleep(200); var ji = rowIndex('Ask Jarvis:');
    if (ji >= 0) { P().select(ji); await enter(); await sleep(150); }
    R.info.jb = [ji, asks, modeOf()];
    R.chk.jarvisWaitsForPanel = ji >= 0 && asks === 0 && modeOf() !== 'jarvis';
    sb.classList.remove('ai-btn-loading');
    stubAi.ask = function (q, h) { asks++; setTimeout(function () { h.done('An answer.'); }, 10); return { abort: function () { } }; };
    await open('how do i sum a column'); await sleep(200); ji = rowIndex('Ask Jarvis:');
    if (ji >= 0) { P().select(ji); await enter(); await sleep(150); }
    var jm = modeOf(); type('sort by name'); await sleep(80);
    R.info.jt = [ji, jm, modeOf()];
    R.chk.typeLeavesAnswer = jm === 'jarvis' && modeOf() === 'root' && !!box() && !box().querySelector('.pnb-pal.pnb-pal-jarvis');
    if (madeSb) { sb.remove(); } window.penumbraAi = AIw;
    if (box()) { key('Escape', { target: input() }); await sleep(30); }
  };
  // (22) a 400px window: a greyed row's reason goes under its name (it squeezed the name away)
  S.ppsnarrow = async function () {
    await boot(); await ready();
    await open('leave the version preview'); await sleep(150);
    var it = box() ? box().querySelector('.pnb-pal-it.is-off') : null, lab = it ? it.querySelector('.pnb-pal-lab') : null, why = it ? it.querySelector('.pnb-pal-why') : null;
    var lr = lab ? lab.getBoundingClientRect() : null, wr = why ? why.getBoundingClientRect() : null;
    R.info.narrow = { w: window.innerWidth, lab: lr ? Math.round(lr.width) : null, why: (wr && lr) ? [Math.round(wr.width), Math.round(wr.top - lr.top)] : null };
    R.chk.greyNameShown = window.innerWidth <= 480 && !!lr && lr.width >= 120 && !!wr && wr.top >= lr.bottom - 2;
    if (box()) { key('Escape', { target: input() }); }
  };

  // ---------------------------------------------------------------- puhid
  // (2026-12-06, viewermark; the user: "Add rows + Quick actions") View Options' toolbar options and Add Rows, unticked, as an
  // editor sees them here: a row that does what a hidden control does wears the "hidden from viewers" marker (the class, the
  // EDITORS ONLY tooltip, the words read after its name) - each option its own rows and no others, the combinations and the
  // typed rows too; the rows readers keep stay plain; ticked again, nothing is marked. A reader never sees the marker, is
  // refused Ungroup where grouping is closed to them, and is told that Add rows is turned off.
  S.puhid = async function () {
    await boot(); await ready();
    var V = penumbra_vars, NOTE = 'EDITORS ONLY: View Options hide this from this report\'s viewers.', B = document.body;
    V.isAdmin = true; V.isGlobalAdmin = true;
    // index.php's wrapper round the filter box (the control the Search Bar option marks): the test page has the box alone
    var fb = document.getElementById('tableSearch'), fw = document.createElement('span');
    fw.className = 'search-wrapper'; fb.parentNode.insertBefore(fw, fb); fw.appendChild(fb);
    // (menumark) this page has no cards: what Show as a board asks them, and the switch index.php draws where they are offered
    if (!document.getElementById('pnbCardsSwitch')) { var csw = document.createElement('span'); csw.id = 'pnbCardsSwitch'; document.body.appendChild(csw); }
    if (!window.Penumbra.cards) { window.Penumbra.cards = { canBoard: function () { return true; }, board: function () { return { on: false }; }, boardOffered: function () { return true; }, showBoard: function () { } }; }
    // what each option marks: [typed, the row's id | 'combo:kind:' (starts with) | '~first words' (a typed row has no id)]
    var OWN = {
      Search: [['jump to the filter box', 'filter'], ['visual filter builder', 'builder'], ['V_STATUS = Open', '~Filter: '], ['V_STATUS = Open and V_NAME = Alpha', '~Filter: '],
               ['zebrafish', '~Filter this report for '], ['V_STATUS', '~Filter by '], ['filter V_DATE by', 'combo:filterby:']],
      Snapshots: [['data snapshots', 'snapshots']],
      Email: [['email the table data', 'email'], ['email', '~Email this report...'], ['email this report to jsmith', '~Email this report to ']],
      Grouping: [['group the table', 'group'], ['group by V_STATUS', 'combo:group:'], ['group by this column', 'col:groupBy'], ['custom groups of this column', 'col:groupCustom'],
                 ['show as a board', 'board']],   // (2026-12-06, menumark) from the flat table it opens the Group dialog
      Clipboard: [['copy table data', 'copy'], ['copy distinct V_STATUS', 'combo:copydistinct:']],
      Export: [['download the report data', 'download'], ['download as excel', 'dl-xls'], ['download as pdf', 'dl-pdf'], ['download as csv', 'dl-csv'], ['download as tsv', 'dl-tsv'], ['download as json', 'dl-json'], ['print', 'dl-print']],
      Pivot: [['pivot table builder', 'pivot'], ['pivot by V_STATUS', 'combo:pivot:']],
      Viz: [['visualization builder', 'viz'], ['chart V_STATUS', 'combo:chart:']],
      AddRows: [['add rows', 'addrows']],
      // (menumark) the column options (colsweep marked their rows; a column named after the verb was plain)
      Columns: [['hide this column', 'col:hide'], ['hide V_NAME', 'verb:col:hide:'], ['move column left', 'col:move-left'], ['show only this column', 'col:only'], ['reset all columns', 'resetall']],
      CalcColumns: [['add a calculated column', 'calc-add'], ['add a calculated column beside', 'col:calc-right']],
      ColOptions: [['column options', 'col:options'], ['column options of V_STATUS', 'combo:colopts:']]
    };
    var OPTS = Object.keys(OWN);
    // what readers keep whatever those options say
    var KEPT = [['clear the filter', 'clearfilter'], ['filter by value', 'col:filter'], ['filter to this page', 'pagefilter'], ['copy column name', 'col:copyName'], ['expand all groups', 'expandgroups'],
                ['collapse all groups', 'collapsegroups'], ['subscribe', 'subscribe'], ['next page', 'nextpage'], ['find in the table', 'find'], ['find in this column', 'col:findIn'],
                ['sort V_NAME', 'verb:col:sortAsc:'], ['freeze V_NAME', 'verb:col:freeze:'], ['fit V_NAME', 'verb:col:fit:']];   // (menumark) the other verbs: every viewer's
    function vo(name, on) { var cb = document.getElementById('viewOption' + name); if (cb) { cb.checked = on; $(cb).trigger('change'); } }
    function all(on) { OPTS.forEach(function (o) { vo(o, on); }); }
    function hit(want) {
      return Array.prototype.filter.call(box() ? box().querySelectorAll('.pnb-pal-it') : [], function (r) {
        var id = r.getAttribute('data-id') || '', lab = r.querySelector('.pnb-pal-lab');
        return want.charAt(0) === '~' ? (!id && !!lab && lab.textContent.indexOf(want.slice(1)) === 0) : want.slice(-1) === ':' ? id.indexOf(want) === 0 : id === want;
      })[0] || null;
    }
    // 'U' a row marked whole, '-' a plain one, '?' anything between, 'none' no such row
    async function look(q, want) {
      type(''); type(q);
      var r = await until(function () { return hit(want); }, 1500);
      if (!r) return 'none';
      var lab = r.querySelector('.pnb-pal-lab'), sr = r.querySelector('.pnb-pal-uh-sr'), tip = String(lab.getAttribute('title') || '');
      if (r.classList.contains('pnb-user-hidden') && tip.slice(-NOTE.length) === NOTE && !!sr && sr.textContent === ' (hidden from viewers)') return 'U';
      return (!r.classList.contains('pnb-user-hidden') && tip.indexOf('EDITORS ONLY') < 0 && !sr) ? '-' : '?';
    }
    // every row of OWN: marked exactly when its option is one of off; the mismatches
    async function sweep(off) {
      var bad = [], i, j;
      for (i = 0; i < OPTS.length; i++) {
        for (j = 0; j < OWN[OPTS[i]].length; j++) {
          var p = OWN[OPTS[i]][j], want = off.indexOf(OPTS[i]) >= 0 ? 'U' : '-', got = await look(p[0], p[1]);
          if (got !== want) bad.push(OPTS[i] + ' "' + p[0] + '" ' + got + ' not ' + want);
        }
      }
      return bad;
    }
    async function kept() { var bad = [], i; for (i = 0; i < KEPT.length; i++) { var g = await look(KEPT[i][0], KEPT[i][1]); if (g !== '-') bad.push(KEPT[i][1] + ' ' + g); } return bad; }
    R.info.boxes = OPTS.filter(function (o) { var c = document.getElementById('viewOption' + o); return !c || !c.checked; });
    all(true);
    await open('');
    var w = await sweep([]);
    R.info.on = w.slice(0, 8);
    R.chk.plainOn = !!box() && R.info.boxes.length === 0 && w.length === 0;
    // one option at a time
    var one = [], i;
    for (i = 0; i < OPTS.length; i++) { vo(OPTS[i], false); one = one.concat((await sweep([OPTS[i]])).map(function (x) { return OPTS[i] + ' off: ' + x; })); vo(OPTS[i], true); }
    R.info.one = one.slice(0, 12);
    R.chk.eachItsOwn = one.length === 0;
    // all of them
    all(false);
    w = await sweep(OPTS); R.info.off = w.slice(0, 12);
    R.chk.allMarked = w.length === 0;
    w = await kept(); R.info.kept = w;
    R.chk.keptPlain = w.length === 0;
    // Ungroup (what it can do is read as Quick actions opens): an editor is not refused it, it is marked
    key('Escape', { target: input() }); B.classList.add('group-mode-active'); await open('');
    var ug = await look('ungroup', 'ungroup'), ugr = hit('ungroup');
    R.info.ungroup = [ug, ugr ? ugr.className : null];
    R.chk.ungroupMarked = ug === 'U' && !ugr.classList.contains('is-off');
    R.info.boardGrouped = await look('show as a board', 'board');   // (menumark) there it only changes the layout: every viewer's
    R.chk.boardGrouped = R.info.boardGrouped === '-';
    key('Escape', { target: input() }); B.classList.remove('group-mode-active');
    // the journal's marker is its module's own (journalRemark): the row and the typed note follow the button's class
    var jb = document.getElementById('journalBtn'), jw = document.getElementById('journalBtnWrap'), jd = jw ? jw.style.display : '', url0 = window.location.href;
    if (jw) jw.style.display = '';
    history.replaceState(null, '', window.location.pathname + '?scn=puhid&id=zzconf');   // a note is a report's: as pnote
    await open('');
    var j0 = [await look('report journal', 'journal'), await look('note hello there', '~Add a note to the Report journal')];
    if (jb) jb.classList.add('pnb-user-hidden');
    var j1 = [await look('report journal', 'journal'), await look('note hello there', '~Add a note to the Report journal')];
    if (jb) jb.classList.remove('pnb-user-hidden');
    if (jw) jw.style.display = jd;
    history.replaceState(null, '', url0);
    R.info.journal = [j0, j1];
    R.chk.journalFollows = j0.join() === '-,-' && j1.join() === 'U,U';
    // (2026-12-06, menumark) a column picked first: its own list is its right-click menu's, so the same items are marked there
    // (colMenu.items: what the colmenu suite holds to a viewer's menu), a greyed one with its reason alone
    var CL = { bad: [], marked: {}, greyed: 0 }, CMN = window.Penumbra.colMenu;
    function menuMarks(th) {
      var got = [];
      (function walk(items) {
        items.forEach(function (it) {
          if (!it || typeof it !== 'object') return;
          if (/(^| )pnb-user-hidden( |$)/.test(it.cls || '')) got.push(it.act);
          if (it.sub && typeof it.items === 'function' && !it.disabled && it.act !== 'stats') walk(it.items() || []);
        });
      })(CMN.items(th, null) || []);
      return got;
    }
    async function colList(name, off) {
      all(true); off.forEach(function (o) { vo(o, false); });
      key('Escape', { target: input() }); await open(name.toLowerCase());
      if (!(await pickRow(name, 'Columns'))) { CL.bad.push('no row for ' + name); return []; }
      await enter();
      var acts = pal('menuActs')(fth(name)), menu = menuMarks(fth(name)), rs = Array.prototype.slice.call(box() ? box().querySelectorAll('.pnb-pal-it') : []), got = [];
      if (modeOf() !== 'col' || rs.length !== acts.length || acts.length < 10) { CL.bad.push(name + ': ' + modeOf() + ' ' + rs.length + ' rows, ' + acts.length + ' items'); return []; }
      rs.forEach(function (r, i) {
        var m = r.classList.contains('pnb-user-hidden'), lab = r.querySelector('.pnb-pal-lab'), y = r.querySelector('.pnb-pal-why'), sr = r.querySelector('.pnb-pal-uh-sr'), tip = String(lab.getAttribute('title') || '');
        if (m) got.push(acts[i]);
        if (m !== (menu.indexOf(acts[i]) >= 0)) CL.bad.push(off.join('+') + ' off: ' + name + ' ' + acts[i] + (m ? ' marked, not in its menu' : ' marked in its menu, not here'));
        if (m !== (tip.slice(-NOTE.length) === NOTE) || m !== (!!sr && sr.textContent === ' (hidden from viewers)')) CL.bad.push('half marked: ' + acts[i]);
        if (y && y.textContent.indexOf('EDITORS ONLY') >= 0) CL.bad.push('the note as a reason: ' + acts[i] + ' ' + y.textContent);
        if (m && y && y.textContent) CL.greyed++;
      });
      return got;
    }
    var CO = ['Columns', 'CalcColumns', 'ColOptions', 'Grouping', 'Clipboard', 'Viz'], co;
    R.info.colNone = (await colList('V_STATUS', [])).concat(await colList('V_STATUS', ['Snapshots', 'Export', 'Search', 'Email', 'AddRows']));
    for (co = 0; co < CO.length; co++) { CL.marked[CO[co]] = (await colList('V_STATUS', [CO[co]])).concat(await colList('V_ID', [CO[co]]), CO[co] === 'Viz' ? await colList('V_DATE', ['Viz']) : []); }
    R.info.col = { bad: CL.bad.slice(0, 10), marked: CL.marked, greyed: CL.greyed };
    R.chk.colList = CL.bad.length === 0 && R.info.colNone.length === 0 && CL.greyed > 0
      && ['Columns:hide', 'Columns:move-left', 'ColOptions:options', 'Grouping:groupBy', 'Grouping:groupCustom', 'Clipboard:copy-', 'Viz:chart'].every(function (x) { var p = x.split(':'); return CL.marked[p[0]].some(function (a) { return String(a).indexOf(p[1]) === 0; }); })
      && CO.every(function (o) { return CL.marked[o].length > 0; });
    // (menumark) the dashes inside the label's own clip (overflow: hidden, for its ellipsis): 3px under the text they fell below
    // it on a 100% screen, and a marked row was amber alone
    function dashGap(r) {
      var lab = r.querySelector('.pnb-pal-lab'), uh = r.querySelector('.pnb-pal-uh'), b = document.createElement('span'), cs, y;
      if (!uh) return -99;
      cs = getComputedStyle(uh); b.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
      uh.appendChild(b); y = b.getBoundingClientRect().bottom; uh.removeChild(b);
      if (cs.textDecorationLine !== 'underline' || cs.textDecorationStyle !== 'dashed') return -99;
      return Math.round((lab.getBoundingClientRect().bottom - y - parseFloat(cs.textUnderlineOffset) - 1) * 100) / 100;
    }
    await colList('V_STATUS', OPTS);
    R.info.dash = Array.prototype.map.call(box() ? box().querySelectorAll('.pnb-pal-it.pnb-user-hidden') : [], dashGap);
    R.chk.dashShown = R.info.dash.length > 5 && Math.min.apply(null, R.info.dash) >= 0;
    key('Escape', { target: input() }); key('Escape', { target: input() }); await open('');
    // ticked again: nothing
    all(true);
    w = await sweep([]); R.info.back = w.slice(0, 8);
    R.chk.backPlain = w.length === 0 && (await look('ungroup', 'ungroup')) === '-';
    // a reader: their page has no such boxes, so nothing is toggled for them. Unticked here quietly, and the app's marker pass
    // run once (Add Rows' own change runs it), which must leave a reader's page alone
    key('Escape', { target: input() });
    V.isAdmin = false; V.isGlobalAdmin = false; V.canEditReport = false;
    OPTS.forEach(function (o) { var cb = document.getElementById('viewOption' + o); if (cb) cb.checked = false; });
    $(document.getElementById('viewOptionAddRows')).trigger('change');
    B.classList.add('group-mode-active');
    await open('');
    w = await sweep([]); R.info.reader = w.slice(0, 8).concat([document.querySelectorAll('.pnb-user-hidden').length]);
    R.chk.readerPlain = w.length === 0 && document.querySelectorAll('.pnb-user-hidden').length === 0;
    function why(want) { var r = hit(want), y = r && r.querySelector('.pnb-pal-why'); return !r ? 'none' : r.classList.contains('is-off') ? 'off: ' + (y ? y.textContent : '') : 'on'; }
    async function reopened(q, want, fn) { key('Escape', { target: input() }); fn(); await open(''); await look(q, want); return why(want); }
    await look('ungroup', 'ungroup'); var u0 = why('ungroup');
    var u1 = await reopened('ungroup', 'ungroup', function () { B.classList.add('restrict-grouping'); });
    var u2 = await reopened('ungroup', 'ungroup', function () { B.classList.remove('restrict-grouping', 'group-mode-active'); });
    R.info.readerUngroup = [u0, u1, u2];
    R.chk.readerUngroup = u0 === 'on' && u1 === 'off: Grouping is closed to you on this report' && u2 === 'off: Nothing is grouped';
    window._penumbraHideAddRows = false;
    await look('add rows', 'addrows'); var a0 = why('addrows');
    window._penumbraHideAddRows = true;
    await look('add rows', 'addrows'); var a1 = why('addrows');
    window._penumbraHideAddRows = false;
    R.info.readerAddRows = [a0, a1];
    R.chk.readerAddRows = a0 === 'on' && a1 === 'off: Adding rows to the view is turned off for this report';
    key('Escape', { target: input() });
  };
  window.addEventListener('error', function (e) { (R.errors = R.errors || []).push(String(e.message)); });
  (async function () {
    try {
      if (!S[SCN]) throw new Error('unknown scenario ' + SCN);
      await S[SCN]();
    } catch (e) { R.fatal = String(e && e.stack || e); }
    window.__HCRESULT = R; window.__HCDONE = true;
  })();
})();
