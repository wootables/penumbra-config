// links suite - page half (2026-12-07). run.py opens a link, calls these and compares what they say.
(function () {
  window.__closed = 0; window.close = function () { window.__closed++; };   // a download's tab closes itself
  function one(s, r) { return (r || document).querySelector(s); }
  function all(s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); }
  function vis(el) { return !!(el && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden'); }
  function text(el) { return el ? String(el.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(25); return !!fn(); }
  function dlg() { return all('.modal-prompt-overlay').filter(vis)[0] || null; }

  // What someone who opened the link has in front of them
  function state() {
    var trs = all('#resultsTable > tbody > tr'), shown = trs.filter(function (t) { return t.style.display !== 'none' && !t.classList.contains('search-hidden') && vis(t); });
    var d = dlg(), inp = d ? (one('[id$="_input"]:not([id$="_filter_input"])', d) || one('select, textarea, input[type="text"], input[type="password"]', d)) : null, sel = one('#rowsPerPageSelector'), sp = one('#penumbraDownloadSplash'), box = one('#pnbNoSearchMatches');
    return {
      total: trs.length, shown: shown.length,
      view: vis(one('#groupedResultsContainer')) ? 'grouped' : vis(one('#pivot-output-container')) ? 'pivot' : (vis(one('#resultsTable')) ? 'flat' : 'none'),
      sel: sel ? sel.value : null,
      search: one('#tableSearch') ? one('#tableSearch').value : null,
      // the standard table's headings that carry a sort, in the table's order: "V_NAME desc"
      sort: all('#tableHeader th.sorted').map(function (th) { return text(th).replace(/[^\w ].*$/, '').replace(/ ?\d+$/, '').trim() + (th.getAttribute('aria-sort') === 'descending' ? ' desc' : ''); }),
      noMatch: vis(box) ? text(one('#pnbNoSearchMatchesHint')) : '',
      // the answers bar: what it says, and whether the link set it
      chips: all('#promptInfoList a.prompt-byline-link').filter(vis).map(function (a) {
        return text(a).replace(/ ?\d+$/, function (m) { return one('.prompt-count', a) ? '' : m; }) + (a.classList.contains('is-url-conflict') ? ' [link, mine kept]' : a.classList.contains('is-url-overridden') ? ' [link]' : '');
      }),
      tips: all('#promptInfoList a.prompt-byline-link').filter(vis).map(function (a) { return a.getAttribute('title') || ''; }),
      keep: vis(one('#pnbLinkKeep')) ? one('#pnbLinkKeep').getAttribute('title') : null,
      // the question on screen
      ask: d ? text(one('.modal-prompt-content', d)).slice(0, 400) : null,
      askNote: d ? text(one('.pnb-prompt-linknote', d)) || null : null,
      askHas: !inp ? null : inp.multiple ? Array.prototype.filter.call(inp.options, function (o) { return o.selected; }).map(function (o) { return o.value; }).join('|') : inp.value,
      notices: all('.pnb-toast-card').map(text),
      err: text(one('#errorBox')),
      dl: vis(sp) ? text(sp) : null,
      files: window.__files.map(function (f) { return f.name; }),
      runs: window.__queries.length,
      addr: location.search,
      theme: (document.body.className.match(/\btheme-[\w-]+/) || [''])[0],
      hash: location.hash
    };
  }
  // The page has loaded and stopped changing: rows, a message, a question or the download page's last word is there, and nothing moved for a second
  async function settled(ms) {
    var t0 = Date.now(), was = '', same = 0;
    ms = ms || 40000;
    await until(function () { return document.readyState === 'complete'; }, ms);
    while (Date.now() - t0 < ms) {
      await sleep(200);
      var o = one('#loadingOverlay'), s = state(), busy = !!(o && o.getClientRects().length);
      var there = s.total > 0 || s.err || s.ask || s.view === 'pivot' || s.view === 'grouped' || (s.dl && !/Preparing|waiting/i.test(s.dl)) || window.__PV.quiet;
      var now = JSON.stringify(s) + busy;
      // a cover over a question is as calm as it gets
      if (there && (!busy || s.ask) && now === was) { if (++same >= 6) return true; } else same = 0;
      was = now;
    }
    return false;
  }
  // This browser's answers to the report's questions: "name: value" by the prompt's message
  function kept() {
    var out = {};
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (!/^penumbra_prompt_/.test(k)) continue;
      try {
        var o = JSON.parse(localStorage.getItem(k)), v = Array.isArray(o) ? o : o.values !== undefined ? o.values : o.value;
        out[o.message || k] = Array.isArray(v) ? v.map(function (x) { return (x && typeof x === 'object') ? x.value : x; }).join('|') : v;
      } catch (e) { out[k] = 'unreadable'; }
    }
    return out;
  }
  // The answers a run sent, by the order the query holds them: the values of params / the text of the SQL's binds
  function sent(n) {
    var q = window.__queries[n === undefined ? window.__queries.length - 1 : n];
    if (!q) return 'no run';
    var d = q.data, p = d.params !== undefined ? d.params : d.parameters;
    if (typeof p === 'string') { try { p = JSON.parse(p); } catch (e) { } }
    return p === undefined ? Object.keys(d).join(',') : p;
  }
  async function press(which) {   // the question's button
    var d = dlg();
    if (!d) return false;
    one(which === 'cancel' ? '[id$="_cancel"], [id$="_no"]' : '[id$="_ok"], [id$="_yes"]', d).click();
    await until(function () { return dlg() !== d; }, 4000);
    return true;
  }
  async function type(v) {   // an answer in the question on screen
    var d = dlg(), i = one('[id$="_input"]:not([id$="_filter_input"])', d) || one('select, textarea, input[type="text"]', d);
    if (i.multiple) Array.prototype.forEach.call(i.options, function (o) { o.selected = v.indexOf(o.value) >= 0; }); else i.value = v;
    window.jQuery(i).trigger('input').trigger('change');
    await sleep(150);
  }

  window.LK = {
    state: state, settled: settled, until: until, sleep: sleep, kept: kept, sent: sent, press: press, type: type,
    errors: function () { return (window.__errors || []).concat((window.__rejections || []).map(function (x) { return 'rejected: ' + x; })); },
    run: async function () { var n = window.__queries.length; window.jQuery('#executeQuery').trigger('click'); await until(function () { return window.__queries.length > n; }, 15000); return settled(); },
    chip: async function (i) { all('#promptInfoList a.prompt-byline-link').filter(vis)[i || 0].click(); await until(dlg, 6000); await sleep(300); },
    keepIt: async function () { var b = one('#pnbLinkKeep'); if (b) b.click(); await sleep(400); },
    // the notice of the link: its text alone
    note: async function (ms) { await until(function () { return all('.pnb-toast-card').some(function (c) { return /NOTICE:/.test(text(c)) && !/Column layout preserved/.test(text(c)); }); }, ms || 6000); return all('.pnb-toast-card').map(text).filter(function (t) { return /NOTICE:/.test(t) && !/Column layout preserved/.test(t); }).map(function (t) { return t.replace(/^.*?NOTICE:\s*/, ''); }); },
    // ...and whether it can be read: nothing lies over its middle
    noteSeen: function () { var c = all('.pnb-toast-card').filter(function (x) { return /NOTICE:/.test(text(x)); })[0], r = c && c.getBoundingClientRect(), t = r && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !!(t && c.contains(t)); },
    // the filter box, as typing does it
    filter: async function (v) { var b = window.jQuery('#tableSearch'); b.val(v).trigger('input'); var e = window.jQuery.Event('keydown'); e.key = 'Enter'; e.which = e.keyCode = 13; b.trigger(e); var k = window.jQuery.Event('keyup'); k.key = 'Enter'; k.which = k.keyCode = 13; b.trigger(k); await sleep(700); return settled(); },
    sortBy: async function (col) { var th = all('#tableHeader th').filter(function (t) { return text(t).indexOf(col) === 0; })[0]; th.click(); await sleep(600); return settled(); },
    file: async function (i) { var f = window.__files[i || 0]; if (!f) return null; await until(function () { return f.text !== null; }, 5000); return { name: f.name, lines: String(f.text || '').trim().split(/\r?\n/).length, head: String(f.text || '').split(/\r?\n/)[0].slice(0, 300), first: String(f.text || '').split(/\r?\n/)[1], text: String(f.text || '').slice(0, 2000) }; },
    // Save to Server, the real one (the harness keeps what it sends): the state it would write
    save: async function (id) {
      var n = window.__saves.length;
      window.jQuery('#serverSaveIdInput').val(id || 'lrfix').trigger('input');
      await sleep(1200);   // its own check of the ID says something in the status box first
      window.jQuery('#confirmServerSaveBtn').prop('disabled', false).trigger('click');
      if (!(await until(function () { return window.__saves.length > n; }, 6000))) return { refused: text(one('#serverSaveStatus')) };
      var s = window.__saves[window.__saves.length - 1].state_data;
      await sleep(300);
      return (typeof s === 'string') ? JSON.parse(s) : s;
    },
    // the Save dialog as it opens, and its list: [{ key, on, link }]
    openSave: async function () { one('#saveQuery').click(); await sleep(900); return window.LK.saveRows(); },
    saveRows: function () {
      return all('#pnbSaveChg .pnb-sc-row').map(function (r) {
        var t = one('input[type="checkbox"]', r), b = one('.pnb-sc-mine', r);
        return text(r).slice(0, 120) + (t ? (t.checked ? ' [on]' : ' [off]') : '') + (b ? ' {' + text(b) + '}' : '');
      });
    },
    tick: async function (word) { var r = all('#pnbSaveChg .pnb-sc-row').filter(function (x) { return text(x).indexOf(word) >= 0; })[0]; one('input[type="checkbox"]', r).click(); await sleep(500); return window.LK.saveRows(); },
    click: function (s) { var e = one(s); if (!e) return false; e.click(); return true; },
    text: function (s) { return text(one(s)); }
  };
})();
