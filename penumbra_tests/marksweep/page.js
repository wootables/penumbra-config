// marksweep suite - page half (2026-12-07). run.py opens a page, works the mouse and the keys over CDP and asks these what is there.
(function () {
  var CLASSES = ['search', 'snapshots', 'grouping', 'clipboard', 'export', 'pivot', 'viz'];
  function one(s) { return document.querySelector(s); }
  function shown(el) { return !!(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden'); }
  function text(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(25); return !!fn(); }
  function busy() { return shown(one('#loadingOverlay')); }
  // the page has stopped changing: no run under way, the same picture five times in a row
  async function quiet(ms) {
    var was = '', same = 0, t = Date.now();
    while (same < 5 && Date.now() - t < ms) {
      await sleep(120);
      var now = document.body.className + '|' + busy() + '|' + document.querySelectorAll('#resultsTable > tbody > tr').length + '|' + text(one('#errorBox')).slice(0, 80);
      if (now === was) same++; else { same = 0; was = now; }
    }
    return same >= 5;
  }
  // every tooltip on the page, as someone sees it: in a tip's own place, not faded out, not behind something
  function tips() {
    return Array.prototype.map.call(document.querySelectorAll('.ui-tooltip'), function (e) {
      var c = getComputedStyle(e), r = e.getBoundingClientRect(), on = null;
      if (r.width) {
        var pe = e.style.pointerEvents; e.style.pointerEvents = 'auto';
        var hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        e.style.pointerEvents = pe; on = !!hit && (hit === e || e.contains(hit));
      }
      return { text: text(e), seen: c.display !== 'none' && parseFloat(c.opacity) > 0.3 && r.width > 0, top: on, host: e.parentNode === document.body ? 'body' : (e.parentNode.className || e.parentNode.tagName).split(' ')[0],
        x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), h: Math.round(r.height) };
    });
  }

  // the contrast of an element's letters against what is painted behind them (any CSS colour, see-through ones too)
  function contrast(el) {
    var cv = document.createElement('canvas'); cv.width = cv.height = 1; var g = cv.getContext('2d', { willReadFrequently: true }), bgs = [], e;
    function put(c) { g.fillStyle = c; g.fillRect(0, 0, 1, 1); return Array.prototype.slice.call(g.getImageData(0, 0, 1, 1).data); }
    function alpha(c) { g.clearRect(0, 0, 1, 1); return put(c)[3]; }
    function lum(d) { function f(v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); } return 0.2126 * f(d[0]) + 0.7152 * f(d[1]) + 0.0722 * f(d[2]); }
    for (e = el; e; e = e.parentElement) { var b = getComputedStyle(e).backgroundColor, a = alpha(b); if (a) bgs.push(b); if (a > 253) break; }
    g.fillStyle = '#fff'; g.fillRect(0, 0, 1, 1); var d = put('rgba(0,0,0,0)'); bgs.reverse().forEach(function (b) { d = put(b); });
    var back = lum(d), front = lum(put(getComputedStyle(el).color));
    return Math.round((Math.max(back, front) + 0.05) / (Math.min(back, front) + 0.05) * 100) / 100;
  }

  window.MS = {
    sleep: sleep, until: until, tips: tips,
    errors: function () { return (window.__errors || []).concat((window.__rejections || []).map(function (x) { return 'rejected: ' + x; })); },
    // ---- V: what the page took from its reader
    classes: function () { return CLASSES.filter(function (c) { return document.body.classList.contains('restrict-' + c); }).join(' '); },
    opened: async function (how) {
      var ok = how === 'hang' ? await until(function () { return window.__hung > 0 && busy(); }, 30000)
        : (how === 'snap' ? await until(function () { return document.querySelectorAll('#resultsTable > tbody > tr').length > 0 && !busy(); }, 30000)
          : await until(function () { return window.__queryDone > 0 && !busy(); }, 30000));
      if (how === 'hang') return ok;
      return ok && await quiet(15000);
    },
    stop: async function () { one('#stopQueryBtn').click(); await until(function () { return !busy(); }, 5000); return quiet(8000); },
    again: async function (run) {
      if (run === 'error') window.__queryResponse = { error: 'ORA-00942: table or view does not exist' };
      if (run === 'norows') window.__queryResponse = { data: [] };
      if (run === 'hang') window.__PV.run = 'hang';
      var q = window.__queryDone; window.jQuery('#executeQuery').trigger('click');
      if (run === 'hang') { await until(function () { return window.__hung > 0; }, 8000); await sleep(250); return true; }
      await until(function () { return window.__queryDone > q && !busy(); }, 20000); return quiet(8000);
    },
    said: function () { return { rows: document.querySelectorAll('#resultsTable > tbody > tr').length, box: text(one('#errorBox')).slice(0, 90), busy: busy() }; },
    // ---- T: the menus' tooltips
    // (the fixture's page has the Save dialog open over the table)
    clear: function () { Array.prototype.forEach.call(document.querySelectorAll('.help-lightbox'), function (d) { d.style.display = 'none'; d.removeAttribute('aria-modal'); }); return true; },
    off: function (ids) { ids.split(' ').forEach(function (id) { var b = window.jQuery('#' + id); if (!b.length) throw new Error('no box ' + id); b.prop('checked', false).trigger('change'); }); return true; },
    at: async function (sel) {
      await until(function () { return shown(one(sel)); }, 6000);   // (a busy machine draws it later)
      var e = one(sel); if (!e) return null;
      e.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      var r = e.getBoundingClientRect(); return { x: r.left + Math.min(40, r.width / 2), y: r.top + r.height / 2, l: r.left, t: r.top, w: r.width, h: r.height };
    },
    menus: function () { return document.querySelectorAll('.pnb-hm').length; },
    focus: function () { var a = document.activeElement; return a ? (a.getAttribute('data-act') || a.id || a.tagName) : ''; },
    focusOn: function (sel) { var e = one(sel); if (!e) return false; if (!e.hasAttribute('tabindex') && !/^(A|BUTTON|INPUT)$/.test(e.tagName)) e.setAttribute('tabindex', '0'); e.focus(); return document.activeElement === e; },
    listed: function () { return Array.prototype.map.call(document.querySelectorAll('.pnb-hm-sub .pnb-hm-item'), function (e) { var r = e.getBoundingClientRect(); return { act: e.getAttribute('data-act'), x: r.left + 30, y: r.top + r.height / 2, marked: e.classList.contains('pnb-user-hidden') }; }); },
    // how many tooltips were BUILT since the last time this was asked (each one makes the browser style the whole page again)
    built: function () { var n = window.__msBuilt || 0; window.__msBuilt = 0; return n; },
    add: function (html) { var d = document.createElement('div'); d.innerHTML = html; document.body.appendChild(d.firstChild); return true; },
    drop: function (sel) { var e = one(sel); e.parentNode.removeChild(e); return true; },
    // ---- P: how Quick actions shows a marked row
    palette: async function (q) {
      var P = window.PenumbraPalette; if (P.isOpen()) { P.close(); await sleep(200); }
      P.open('', null, ''); await until(function () { return one('#pnbPaletteInput'); }, 4000);
      var i = one('#pnbPaletteInput'); i.value = q; i.dispatchEvent(new Event('input', { bubbles: true })); await sleep(450);
      return document.querySelectorAll('#pnbPalette .pnb-pal-it').length;
    },
    palRows: function () {
      return Array.prototype.map.call(document.querySelectorAll('#pnbPalette .pnb-pal-it'), function (r) {
        var lab = r.querySelector('.pnb-pal-lab'), uh = r.querySelector('.pnb-pal-uh'), m = lab && lab.querySelector('mark'), c = uh || lab ? getComputedStyle(uh || lab) : null, k = m ? getComputedStyle(m) : null;
        return { id: r.getAttribute('data-id') || text(lab), sel: r.classList.contains('is-sel'), off: r.classList.contains('is-off'), marked: r.classList.contains('pnb-user-hidden'), color: c ? c.color : '',
          line: c ? c.textDecorationLine + ' ' + c.textDecorationStyle : '', match: k ? k.textDecorationLine + ' ' + k.textDecorationStyle : '', ratio: m ? contrast(m) : null };
      });
    },
    // ---- F: a chart's Full Screen view
    fsButtons: function () {
      var o = {};
      Array.prototype.forEach.call(document.querySelectorAll('#chartCarouselOverlay .cc-action-btn'), function (b) {
        var t = b.getAttribute('title') || '', ring = getComputedStyle(b).outlineStyle;
        o[b.getAttribute('data-act')] = (shown(b) ? 'shown' : 'hidden') + (b.classList.contains('pnb-user-hidden') ? ' marked' + (/EDITORS ONLY/.test(t) ? '' : ' WITHOUT NOTE') + (ring === 'dashed' ? '' : ' WITHOUT RING') : (/EDITORS ONLY/.test(t) ? ' NOTE ONLY' : ''));
      });
      return o;
    },
    buttons: function (ids) { var o = {}; ids.split(' ').forEach(function (id) { var b = document.getElementById(id); o[id] = !b ? 'none' : (shown(b) ? 'shown' : 'hidden') + (b.classList.contains('pnb-user-hidden') ? ' marked' + (getComputedStyle(b).outlineStyle === 'dashed' ? '' : ' WITHOUT RING') : ''); }); return o; },
    counter: function () { return text(one('#chartCarouselOverlay .cc-counter')); }
  };
  new MutationObserver(function (l) {
    l.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, function (n) { if (n.classList && n.classList.contains('ui-tooltip')) window.__msBuilt = (window.__msBuilt || 0) + 1; }); });
  }).observe(document.documentElement, { childList: true, subtree: true });
})();
