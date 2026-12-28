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
  async function copied(sel) {
    await until(function () { return !!one(sel); }, 9000);
    window.__clip = null; navigator.clipboard.writeText = function (t) { window.__clip = String(t); return Promise.resolve(); };
    if (!one(sel)) return 'no button';
    one(sel).click(); await sleep(700);
    return window.__clip ? decodeURIComponent(window.__clip.replace(/^[^?]*/, '')) : null;
  }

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
    tick: async function (word) { var r = all('#pnbSaveChg .pnb-sc-row').filter(function (x) { return text(x).indexOf(word) >= 0 && one('input[type="checkbox"]', x); })[0]; one('input[type="checkbox"]', r).click(); await sleep(500); return window.LK.saveRows(); },
    // ...the same list in short: "Sort -" unticked, "Sort +" ticked, then whose it is; with the ticks of the calculated columns', the formats' and the rules' own lists
    list: async function (open) {
      if (open !== false) await window.LK.openSave();
      return all('#pnbSaveChg .pnb-sc-row').filter(function (r) { return !r.closest('.pnb-sc-book') && !/^View Options: (Email|Grouping|Clipboard|Pivot|Visualizations|Column Organization)/.test(text(one('.pnb-sc-k', r))); }).map(function (r) {
        var t = one('input[type="checkbox"]', r), b = one('.pnb-sc-mine', r);
        return text(one('.pnb-sc-k', r)) + (t ? (t.checked ? ' +' : ' -') : '') + (b ? ' ' + text(b) : '') + (one('.pnb-sc-lost', r) ? ' LOST' : '');
      });
    },
    lists: function () {
      return all('#pnbCalcSaveRow input[type="checkbox"], #pnbHlSaveRow input[type="checkbox"]').map(function (t) {
        var k = t.getAttribute('data-calc-save') || (t.getAttribute('data-calc-drop') ? 'remove ' + t.getAttribute('data-calc-drop') : text(t.closest('label')));
        return k + (t.checked ? ' +' : ' -');
      });
    },
    tickIn: async function (word) { var t = all('#pnbCalcSaveRow label, #pnbHlSaveRow label').filter(function (x) { return text(x).indexOf(word) >= 0; })[0]; one('input[type="checkbox"]', t).click(); await sleep(700); return window.LK.lists(); },
    // what a save writes otherwise than the report has it (the fixture's own state aside: its name and its View Options)
    wrote: async function (id) {
      var o = penumbra_vars.preloadedState, s = await window.LK.save(id), out = [];
      if (s.refused) return s;
      var bare = function (k, v) {
        if (k === 'viewOptions') { var c = {}; Object.keys(v || {}).forEach(function (x) { if (!/^hide/.test(x)) c[x] = v[x]; }); v = c; }
        return (v === undefined || v === null || (typeof v === 'object' && !Object.keys(v).length) || v === '') ? '' : JSON.stringify(v);
      };
      Object.keys(Object.assign({}, o, s)).sort().forEach(function (k) { if (!/^(name|resolverLinksDefault)$/.test(k) && bare(k, o[k]) !== bare(k, s[k])) out.push(k + ': ' + (bare(k, s[k]) || 'none').slice(0, 400)); });
      return out;
    },
    // the first chart in the file against the chart on the page once it is still: the part of either picture that is not its background, in per mille
    chart: async function () {
      await until(function () { return window.__files.length > 0; }, 15000);
      var f = window.__files[0], b = f && new Uint8Array(await f.blob.arrayBuffer()), pic = null, i, j = -1;
      if (!f) return 'no file';
      if (/\.xlsx$/.test(f.name)) {
        var wb = new ExcelJS.Workbook(); await wb.xlsx.load(b.buffer);
        var m = (wb.model.media || [])[0]; if (m) pic = new Blob([m.buffer], { type: 'image/png' });
      } else {
        for (i = 0; i < b.length - 2 && j < 0; i++) if (b[i] === 0xFF && b[i + 1] === 0xD8 && b[i + 2] === 0xFF) j = i;
        if (j >= 0) { for (i = j + 2; i < b.length - 1; i++) if (b[i] === 0xFF && b[i + 1] === 0xD9) break; pic = new Blob([b.slice(j, i + 2)], { type: 'image/jpeg' }); }
      }
      if (!pic) return 'no picture in ' + f.name;
      await sleep(2500);
      // (2026-12-27, faultfix3) the page's own chart to its end: it is still when the file finished it, and only then (f2-pdf)
      var live = window.Chart && Chart.getChart(one('#reportSnippetOutput canvas'));
      if (live && Chart.animator.running(live)) { live.stop(); live.update('none'); }
      var ink = function (src) {
        var c = document.createElement('canvas'), x = c.getContext('2d'), n = 0;
        c.width = 600; c.height = 300; x.fillStyle = '#ffffff'; x.fillRect(0, 0, 600, 300); x.drawImage(src, 0, 0, 600, 300);
        for (var d = x.getImageData(0, 0, 600, 300).data, k = 0; k < d.length; k += 4) if (Math.abs(d[k] - d[0]) + Math.abs(d[k + 1] - d[1]) + Math.abs(d[k + 2] - d[2]) > 60) n++;
        return Math.round(n / 180);
      };
      var a = ink(await createImageBitmap(pic)), z = ink(one('#reportSnippetOutput canvas'));
      return (z > 30 && Math.abs(a - z) <= 5 ? 'same ' : 'not the same: ') + a + ' in the file, ' + z + ' on the page';
    },
    // ---- the links that the page's own buttons make: what each copies (__clip), as it reads
    // Download > Create direct download link: what its dialog says, and its Copy
    fileLink: async function (fmt) {
      var r = one('input[name="downloadFormat"][value="' + (fmt || 'csv') + '"]'); r.checked = true; window.jQuery(r).trigger('change');
      one('#createDownloadLinkBtn').click(); await sleep(400); return text(one('#dlLinkOptionsBody'));
    },
    copyFile: async function () { return copied('#dlLinkOptionsCopyBtn'); },
    // full screen > Copy Direct Link; a comparison's Copy link (ever: its evergreen one); Share, whose new tab stays shut
    copyShow: async function () { return copied('#chartCarouselOverlay .cc-action-btn[data-act="copylink"]'); },
    copyCmp: async function (ever) { return copied('#snapAnalysisDock ' + (ever ? '.snap-banner-link-evergreen' : '.snap-banner-link')); },
    copyShare: async function () {
      var P = HTMLAnchorElement.prototype, own = Object.getOwnPropertyDescriptor(P, 'dispatchEvent');
      P.dispatchEvent = function () { return true; };
      try { return await copied('#shareQuery'); } finally { if (own) Object.defineProperty(P, 'dispatchEvent', own); else delete P.dispatchEvent; }
    },
    // Data snapshots: one of the list ticked (its number, or 'local': the newest of this browser's own), then Load As View
    loadSnap: async function (id) {
      var row = function () { return all('#manageSnapshotsLightbox tr').filter(function (r) { return id === 'local' ? r.getAttribute('data-snap-kind') === 'local' : r.getAttribute('data-snap-key') === String(id); })[0]; };
      window.jQuery('#snapshotBtn').trigger('click'); await until(row, 6000); await sleep(700);   // (the server's come after this browser's own, and the list is drawn again)
      if (!row()) return 'no such row: ' + all('#manageSnapshotsLightbox tr').map(function (r) { return r.getAttribute('data-snap-kind') + ' ' + r.getAttribute('data-snap-key'); }).join(', ');
      all('#manageSnapshotsLightbox .snap-row-cb').forEach(function (b) { if (b.checked && b !== one('.snap-row-cb', row())) b.click(); });   // (the one compared is ticked when the dialog opens)
      if (!one('.snap-row-cb', row()).checked) one('.snap-row-cb', row()).click(); await sleep(300); one('#loadSnapshotBtn').click(); await sleep(900);
      return settled();
    },
    // ...two of them compared, or one with the report's rows (Data snapshots, Compare)
    compare: async function (ids) {
      var row = function (id) { return all('#manageSnapshotsLightbox tr').filter(function (r) { return r.getAttribute('data-snap-key') === String(id); })[0]; };
      window.jQuery('#snapshotBtn').trigger('click'); await until(function () { return row(ids[0]); }, 6000); await sleep(700);
      all('#manageSnapshotsLightbox .snap-row-cb').forEach(function (b) { if (b.checked) b.click(); });
      for (var i = 0; i < ids.length; i++) { one('.snap-row-cb', row(ids[i])).click(); await sleep(300); }
      one(ids.length > 1 ? '#compareSnapshotAbBtn' : '#compareSnapshotBtn').click();
      await until(function () { return document.body.classList.contains('snapshot-comparison-active'); }, 9000); await sleep(600);
      return settled();
    },
    // a comparison: what stands in its card and its groups, and its own x
    cmp: function () { return document.body.classList.contains('snapshot-comparison-active') ? all('#snapshotComparisonContainer .group-header').map(function (h) { return text(h).replace(/\s*[^\w)]*$/, ''); }) : null; },
    endCmp: async function () { var x = one('#snapAnalysisDock .snap-banner-close'); if (!x) return 'no x'; x.click(); await until(function () { return !document.body.classList.contains('snapshot-comparison-active'); }, 8000); await sleep(400); return settled(); },
    // the suggestions under the question's box, and one of them taken
    suggested: async function () { await until(function () { return all('.ui-autocomplete .ui-menu-item').some(vis); }, 3000); return all('.ui-autocomplete .ui-menu-item').filter(vis).map(text); },
    pick: async function (i) { await window.LK.suggested(); var m = all('.ui-autocomplete .ui-menu-item').filter(vis)[i || 0], w = one('.ui-menu-item-wrapper', m) || m; window.jQuery(w).trigger('mouseenter').trigger('mouseover').trigger('click'); await sleep(300); },
    click: function (s) { var e = one(s); if (!e) return false; e.click(); return true; },
    text: function (s) { return text(one(s)); }
  };
})();
