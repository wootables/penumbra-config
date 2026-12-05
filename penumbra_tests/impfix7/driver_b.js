// impfix7 lane B checks - browser half. The REAL main.js (hooked: window.__HC.* = parseCSVToObjects,
// _xlsxSheetToObjects, the parse notes, detectSingleTableTitle, updateSelectorHighlights, populateSelectorBox,
// showImportMoreOptions, a toast clear) in the impgrant harness: every manage_imports.php request in
// window.__imports, answered by window.__IMPORT_ANSWER; every save in window.__saves.
(function () {
  var SCN = window.__SCN;
  var R = { scn: SCN, chk: {}, info: {}, notes: [] };
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  async function until(fn, ms) { var t = Date.now(); while (!fn() && Date.now() - t < ms) await sleep(20); return fn(); }
  var TSV = 'ID\tNAME\tAMT\r\n1\tAda\t00123\r\n2\tBob\t5\r\n3\tCy, Jr\t7\r\n';
  function paste(text, target) {
    var dt = new DataTransfer(); dt.setData('text/plain', text);
    var ev = new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true });
    (target || document.body).dispatchEvent(ev);
    return ev;
  }
  function ov() { return document.getElementById('pnbPasteOverlay'); }
  function closeOv() { var o = ov(); if (o) { var c = o.querySelector('.pnb-paste-cancel'); if (c) c.click(); } if (ov()) ov().remove(); }
  function reqs(a) { return window.__imports.filter(function (b) { return b.action === a; }); }
  function lastReq(a) { var l = reqs(a); return l[l.length - 1]; }
  function toast() { var t = document.getElementById('action_overlay'); return t ? t.textContent.replace(/\s+/g, ' ') : ''; }
  function cells() {
    return ov() ? Array.prototype.map.call(ov().querySelectorAll('tbody tr'), function (tr) {
      return Array.prototype.map.call(tr.querySelectorAll('td'), function (td) { return td.textContent; });
    }) : null;
  }
  function heads() { return ov() ? Array.prototype.map.call(ov().querySelectorAll('thead th'), function (th) { return th.textContent; }) : null; }
  function ovText() { return ov() ? ov().textContent.replace(/\s+/g, ' ') : ''; }
  async function go() { document.getElementById('pnbPasteGo').click(); await sleep(150); }
  function pickAppend(target) {
    var r = ov().querySelector('input[name="pnbPasteMode"][value="append"]'); r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true }));
    if (target) { var s = document.getElementById('pnbPasteTarget'); s.value = target; s.dispatchEvent(new Event('change', { bubbles: true })); }
  }
  function okAppend(b) {
    if (b.action === 'append') return { ok: true, json: { status: 'success', id: b.id || 5, before_count: 3, row_count: 3 + b.rows.length, added: b.rows.length, new_columns: [], missing: [], token: 'T1' } };
    if (b.action === 'append_undo') return { ok: true, json: { status: 'success', id: 5, row_count: b.before_count } };
    return { ok: true, json: { status: 'success', id: 900, data: [] } };
  }
  function setSql(q) { document.querySelector('.CodeMirror').CodeMirror.setValue(q); }
  function sideItem(name) { return document.querySelector('#tableSelectorContent .selector-item[data-type="imported"][data-value="' + name + '"]'); }
  function menuOf(name) {
    document.querySelectorAll('.context-submenu').forEach(function (m) { m.remove(); });
    var it = sideItem(name);
    if (!it) return null;
    window.__HC.menu(it, $(it), { pageX: 10, pageY: 10, preventDefault: function () {}, stopPropagation: function () {} });
    var m = document.querySelector('.context-submenu');
    var o = m ? { title: (m.querySelector('.disabled-menu-item') || {}).textContent || '', acts: Array.prototype.map.call(m.querySelectorAll('.submenu-item[data-action]'), function (x) { return x.getAttribute('data-action'); }) } : null;
    if (m) m.remove();
    return o;
  }
  function seed(m) { window._penumbraImportMeta = window._penumbraImportMeta || {}; for (var k in m) window._penumbraImportMeta[k] = m[k]; }
  async function boot() {
    if (!(await until(function () { return window.__queryDone >= 1 && (window.__HC_HIDES || 0) >= 1; }, 150000))) throw new Error('boot: never loaded');
    await sleep(400);
    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
  }
  function csv(text, d) { window.__HC.resetNotes(); var rows = window.__HC.parseCSV(text, d); return { rows: rows, notes: (window.__HC.notes() || []).slice() }; }
  function xlsx(raw, sheet) { window.__HC.resetNotes(); var o = window.__HC.xlsxRows(raw, sheet); return { rows: o.rows, notes: (window.__HC.notes() || []).slice() }; }

  var S = {
    // (#5) a value that only begins with a quote is text; (#1) a totals line at the end goes, said; the title
    parse: async function () {
      // --- lone quote, Ctrl+V on the page (tab-separated) ---
      paste('ID\tNOTE\tAMT\r\n1\t"approx. 6 in\t5\r\n2\tplain\t7\r\n3\t"Smith, ""Jr"""\t9\r\n');
      var c = cells();
      R.info.lq = { heads: heads(), cells: c };
      R.chk.pasteLoneQuote = !!c && c.length === 3 && c[0][1] === '"approx. 6 in' && c[0][2] === '5' && c[1][1] === 'plain' && c[2][1] === 'Smith, "Jr"' && c[2][2] === '9';
      closeOv();
      // --- the same in a CSV (a dropped .csv reads through the same parser) ---
      var a = csv('ID,NOTE,AMT\n1,"approx. 6 in,5\n2,plain,7\n3,"Smith, ""Jr""",9\n', ',');
      R.info.csvLq = a.rows;
      R.chk.csvLoneQuote = a.rows.length === 3 && a.rows[0].NOTE === '"approx. 6 in' && a.rows[0].AMT === '5' && a.rows[2].NOTE === 'Smith, "Jr"' && a.rows[2].AMT === '9';
      var b = csv('ID,NOTE\n1,"\n2,x\n', ',');
      R.chk.csvDitto = b.rows.length === 2 && b.rows[0].NOTE === '"' && b.rows[1].NOTE === 'x';
      var q = csv('ID,NOTE\n1,"two\nlines"\n2,x\n', ',');
      R.chk.csvQuotedNewline = q.rows.length === 2 && q.rows[0].NOTE === 'two\nlines' && q.rows[1].ID === '2';
      // --- a Penumbra export pasted back (its # column and its TOTALS line) ---
      paste('#\tNAME\tAMT\tQTY\r\n1\tAda\t$1,234.00\t5\r\n2\tBob\t$100.00\t7\r\nTOTALS\t\t$1,334.00\t12\r\n');
      var t = cells();
      R.info.tot = { heads: heads(), cells: t, text: ovText().slice(0, 600) };
      R.chk.pasteTotals = !!t && t.length === 2 && t[0][0] === 'Ada' && t[1][0] === 'Bob';
      R.chk.pasteTotalsNote = /The last line \(TOTALS\) looks like a totals line and was left out\./.test(ovText());
      closeOv();
      // --- the same through the grid (every pasted column is one of the report's): the note in the status line ---
      paste('#\tV_NAME\tV_AMOUNT\r\n1\tAda\t$5.00\r\n2\tBob\t$7.00\r\nTOTALS\t\t$12.00\r\n');
      var gridOn = !!ov() && ov().getAttribute('data-mode') === 'grid';
      var gl = ov() ? Array.prototype.filter.call(ov().querySelectorAll('#pnbRowsGrid > tbody > tr'), function (tr) {
        return Array.prototype.some.call(tr.querySelectorAll('.pnb-grid-in'), function (x) { return x.value !== ''; });
      }).length : -1;
      var gs = document.getElementById('pnbPasteStatus');
      R.info.grid = { on: gridOn, lines: gl, status: gs ? gs.textContent : null };
      R.chk.gridTotalsNote = gridOn && gl === 2 && !!gs && /The last line \(TOTALS\) looks like a totals line and was left out\./.test(gs.textContent);
      closeOv();
      var av = csv('"#","NAME","AMT","QTY"\r\n"1","Ada","$1,234.00","5"\r\n"2","Bob","($100.00)","7"\r\n"AVERAGES","","$567.00","6"\r\n', ',');
      R.info.av = av;
      R.chk.csvAverages = av.rows.length === 2 && av.rows[1].NAME === 'Bob' && av.notes.some(function (n) { return /The last line \(AVERAGES\) looks like a totals line and was left out\./.test(n); });
      var sp = csv('NAME,A,B,C,D\nX,1,2,3,4\nTotal,,,,\nY,5,6,7,8\n', ',');
      R.info.sp = sp;
      R.chk.csvSparseNote = sp.rows.length === 2 && sp.rows[1].NAME === 'Y' && sp.notes.some(function (n) { return /^1 mostly blank line that starts with Total \(or Grand Total\) was left out as a total line\.$/.test(n); });
      var k1 = csv('NAME,A,B\nX,1,2\nTotal Corp,5,6\n', ',');
      R.chk.csvKeepsTotalCorp = k1.rows.length === 2 && k1.rows[1].NAME === 'Total Corp' && k1.notes.length === 0;
      var k2 = csv('NAME,A,B\nX,1,2\nTOTALS,abc,5\n', ',');
      R.chk.csvKeepsTextTotals = k2.rows.length === 2 && k2.rows[1].NAME === 'TOTALS' && k2.notes.length === 0;
      // --- the same from a workbook (SheetJS header:1 rows) ---
      var x = xlsx([['#', 'NAME', 'AMT'], [1, 'Ada', 1234], [2, 'Bob', 100], ['TOTALS', '', 1334]], 'Budget');
      R.info.x = x;
      R.chk.xlsxTotals = x.rows.length === 2 && x.notes.some(function (n) { return /^The last line \(TOTALS\) looks like a totals line and was left out \(worksheet Budget\)\.$/.test(n); });
      var xs = xlsx([['NAME', 'A', 'B', 'C', 'D'], ['X', 1, 2, 3, 4], ['Grand Total', '', '', '', ''], ['Y', 5, 6, 7, 8]], '');
      R.info.xs = xs;
      R.chk.xlsxSparseNote = xs.rows.length === 2 && xs.notes.some(function (n) { return /^1 mostly blank line that starts with Total \(or Grand Total\) was left out as a total line\.$/.test(n); });
      // --- the name reader itself (_pnbImportTagNames: live main.js has none, so this one is red there by absence) ---
      var tn = window.__HC.tagNames, bad = [];
      [
        ['SELECT * FROM [IMPORT; name=a] x JOIN [IMPORT; name = B ;] y', '["A","B"]'],
        ['-- [IMPORT; name=C]\nSELECT 1 FROM [IMPORT; name=D]', '["D"]'],
        ['/* [IMPORT; name=E] */ SELECT \'[IMPORT; name=F]\' AS s, "[IMPORT; name=G]" FROM [IMPORT; name=H]', '["H"]'],
        ["SELECT q'[ [IMPORT; name=I] ]' FROM [IMPORT; name=J]", '["J"]'],
        ["SELECT nq'{ [IMPORT; name=Q] }', 'it''s' FROM [IMPORT; name=K]", '["K"]'],
        ["[PROMPT; label=Investigator's name; name=pi] SELECT * FROM [IMPORT; name=L] WHERE x = [PROMPT; name=p2]", '["L"]'],
        ['SELECT * FROM [IMPORT; name=M] a, [IMPORT; name=m] b, [IMPORT; name=N; sheet=x] c, [IMPORT; sheet=y] d', '["M","N"]'],
        ['SELECT 1 FROM DUAL', '[]']
      ].forEach(function (c) { var got = tn ? JSON.stringify(tn(c[0])) : 'none'; if (got !== c[1]) bad.push([c[0].slice(0, 40), got]); });
      var aw = tn ? JSON.stringify(tn('SELECT * FROM [IMPORT; name=My Data;] a, [IMPORT; name=MY DATA] b', true)) : 'none';
      R.info.tagNames = { bad: bad, asWritten: aw };
      R.chk.tagNamesUnit = !!tn && bad.length === 0 && aw === '["My Data"]';
      // --- the auto-title of a one-import report ---
      R.info.titles = [window.__HC.title('SELECT * FROM [IMPORT; name=My Data;]'), window.__HC.title('SELECT * FROM [IMPORT; name=My Data]')];
      R.chk.titleNameSemi = R.info.titles[0] === 'My Data';
      R.chk.titlePlain = R.info.titles[1] === 'My Data';
    },
    // (#3) whose an import is, wherever it is listed; a viewer's page keeps what it had
    owner: async function () {
      seed({
        ZZ_LIST: { id: 5, filename: 'zz.csv', row_count: 3, mine: false, owner: 'ann' },
        ZZ_VIEW: { id: 9, filename: 'v.csv', row_count: 4, mine: false, owner: '' },
        ZZ_MINE: { id: 6, filename: 'm.csv', row_count: 2, mine: true, owner: 'harness' }
      });
      window.__HC.psb();
      var sl = sideItem('ZZ_LIST'), sv = sideItem('ZZ_VIEW'), sm = sideItem('ZZ_MINE');
      R.info.side = [sl && sl.textContent.trim(), sv && sv.textContent.trim(), sm && sm.textContent.trim()];
      R.chk.sideColleague = !!sl && /\(3 rows, ann's\)/.test(sl.textContent);
      R.chk.sideViewer = !!sv && /\(4 rows, shared with you\)/.test(sv.textContent);
      R.chk.sideMine = !!sm && /\(2 rows\)/.test(sm.textContent) && !/'s\)/.test(sm.textContent);
      var ml = menuOf('ZZ_LIST');
      R.chk.menuColleague = !!ml && /\(3 rows, ann's\)/.test(ml.title);
      // an administrator keeps what the server lets them do to a colleague's import: the x, Rename, Duplicate, Delete
      R.chk.adminKeeps = !!sl && !!sl.querySelector('[data-action="remove-import"]') && !!ml
        && ['import-rename', 'import-duplicate', 'import-delete'].every(function (x) { return ml.acts.indexOf(x) !== -1; });
      // a viewer (no admin, no imports grant): the report's import is named as shared, and keeps every look-and-copy row;
      // Rename / Delete / the x (which the server refuses them) are gone
      penumbra_vars.isGlobalAdmin = false; penumbra_vars.importGrant = null;
      window.__HC.psb();
      var sv2 = sideItem('ZZ_VIEW'), mv = menuOf('ZZ_VIEW');
      R.info.menus = [ml, mv];
      R.chk.menuViewer = !!mv && /\(4 rows, shared with you\)/.test(mv.title);
      R.chk.viewerKeeps = !!mv && ['import-open', 'import-open-new', 'import-copy-name', 'import-copy-tag', 'import-insert-tag', 'import-show-raw', 'import-view-ddl']
        .every(function (x) { return mv.acts.indexOf(x) !== -1; });
      R.chk.viewerBare = !!mv && !!sv2 && !sv2.querySelector('[data-action="remove-import"]')
        && ['import-rename', 'import-duplicate', 'import-delete'].every(function (x) { return mv.acts.indexOf(x) === -1; });
      penumbra_vars.isGlobalAdmin = true;
      window.__HC.psb();
      // the Add rows dialog (an administrator: every listed import is a target)
      window.__IMPORT_ANSWER = okAppend;
      paste(TSV);
      var opts = {};
      if (ov()) Array.prototype.forEach.call(ov().querySelectorAll('#pnbPasteTarget option'), function (o) { opts[o.value] = o.textContent; });
      R.info.opts = opts;
      R.chk.optColleague = opts.ZZ_LIST === "ZZ_LIST (ann's)";
      R.chk.optViewer = opts.ZZ_VIEW === 'ZZ_VIEW (shared with you)';
      R.chk.optMine = opts.ZZ_MINE === 'ZZ_MINE';
      var nm = document.getElementById('pnbPasteName');
      var ex = document.getElementById('pnbRowsExisting');
      if (nm && ex) {
        nm.value = 'zz_list'; nm.dispatchEvent(new Event('input', { bubbles: true }));
        R.info.ex1 = ex.textContent;
        R.chk.existsColleague = /ZZ_LIST already exists \(3 rows, ann's\)\. Importing replaces its rows in place/.test(ex.textContent);
        nm.value = 'zz_view'; nm.dispatchEvent(new Event('input', { bubbles: true }));
        R.info.ex2 = ex.textContent;
        R.chk.existsViewer = /ZZ_VIEW already exists \(4 rows, shared with you\)\./.test(ex.textContent);
        nm.value = 'PASTED_1'; nm.dispatchEvent(new Event('input', { bubbles: true }));
      }
      if (ov()) {
        pickAppend('ZZ_LIST');
        await go();
        var a = lastReq('append');
        R.chk.appendColleague = !!a && a.id === 5 && a.import_name === 'ZZ_LIST';
      }
      closeOv();
    },
    // (#3, #5) the two lists at boot: the report's says MINE only, yours says whose; &names= as the server reads them
    bootown: async function () {
      var u = (window.__ajaxLog || []).filter(function (x) { return /action=list_for_report/.test(x); });
      R.info.urls = u;
      R.chk.namesSent = u.length >= 1 && /[?&]names=ZZ_LIST(&|$)/.test(u[0]);
      var m = window._penumbraImportMeta.ZZ_LIST;
      R.info.meta = m;
      R.chk.ownerNamed = !!m && m.mine === false && m.owner === 'ann';
      window.__HC.psb();
      var sl = sideItem('ZZ_LIST');
      R.info.side = sl && sl.textContent.trim();
      R.chk.sideNamed = !!sl && /\(3 rows, ann's\)/.test(sl.textContent);
    },
    // (#5) a run, the sidebar highlight and the run again after an append read the names the server reads
    run: async function () {
      seed({ ZZ_LIST: { id: 5, filename: 'a.csv', row_count: 3, mine: true }, ZZ_OLD: { id: 7, filename: 'o.csv', row_count: 3, mine: true },
             ZZ_B: { id: 8, filename: 'b.csv', row_count: 3, mine: true } });
      var orig = jQuery.ajax, qd = [];
      jQuery.ajax = function (a, b) {
        var o = (typeof a === 'string') ? jQuery.extend({ url: a }, b || {}) : (a || {});
        if (/query\.php/.test(String(o.url || ''))) qd.push(o.data);
        return orig.apply(this, arguments);
      };
      setSql("SELECT * FROM [IMPORT; name=ZZ_LIST] a, [IMPORT; name=ZZ_B;] b -- [IMPORT; name=ZZ_OLD]\n/* [IMPORT; name=ZZ_OLD] */ WHERE a.X <> '[IMPORT; name=ZZ_OLD]'");
      var q0 = window.__queryDone;
      $('#executeQuery').trigger('click');
      await until(function () { return window.__queryDone > q0; }, 8000);
      var last = qd[qd.length - 1] || {};
      var refs = {}; try { refs = JSON.parse(last.importRefs || '{}'); } catch (e) { refs = { err: String(e) }; }
      R.info.refs = refs;
      R.chk.refsAsServer = JSON.stringify(Object.keys(refs).sort()) === '["ZZ_B","ZZ_LIST"]' && refs.ZZ_LIST === 5 && refs.ZZ_B === 8 && !last.importData;
      window.__HC.psb();
      window.__HC.hl();
      var hl = ['ZZ_LIST', 'ZZ_B', 'ZZ_OLD'].map(function (n) { var it = sideItem(n); return !!it && it.classList.contains('highlighted'); });
      R.info.hl = hl;
      R.chk.hlAsServer = hl[0] === true && hl[1] === true && hl[2] === false;
      // the run again after rows are added: not for a commented-out tag; yes for name=X;
      window.__IMPORT_ANSWER = okAppend;
      setSql('SELECT * FROM [IMPORT; name=ZZ_OLD] -- [IMPORT; name=ZZ_LIST]\n');
      await sleep(200);
      var r0 = window.__queryDone;
      paste(TSV);
      if (ov()) { pickAppend('ZZ_LIST'); await go(); }
      await sleep(1500);
      R.info.rerun1 = { r0: r0, r1: window.__queryDone, appended: reqs('append').length };
      R.chk.noRerunComment = reqs('append').length === 1 && window.__queryDone === r0;
      closeOv();
      setSql('SELECT * FROM [IMPORT; name=ZZ_LIST;]');
      await sleep(200);
      var s0 = window.__queryDone;
      paste(TSV);
      if (ov()) { pickAppend('ZZ_LIST'); await go(); }
      await until(function () { return window.__queryDone > s0; }, 4000);
      R.info.rerun2 = { s0: s0, s1: window.__queryDone, appended: reqs('append').length };
      R.chk.rerunNameSemi = reqs('append').length === 2 && window.__queryDone > s0;
      closeOv();
      jQuery.ajax = orig;
    },
    // (#2, #5) a save links the imports the server will read, and says every answer that leaves readers without rows
    save: async function () {
      // a colleague's import whose owner this page's list names (as for an editor of the report), and one whose owner
      // it does not (as for a reader): the server's answers name neither (impfix7 contract, 2026-12-04)
      seed({ ZZ_LIST: { id: 5, filename: 'a.csv', row_count: 3, mine: false, owner: 'ann' }, ZZ_OLD: { id: 7, filename: 'o.csv', row_count: 3, mine: true },
             ZZ_B: { id: 8, filename: 'b.csv', row_count: 3, mine: false } });
      setSql("SELECT * FROM [IMPORT; name=ZZ_LIST] a, [IMPORT; name=ZZ_B;] b -- [IMPORT; name=ZZ_OLD]\n/* [IMPORT; name=ZZ_OLD] */ WHERE a.X <> '[IMPORT; name=ZZ_OLD]'");
      var answers = {};
      window.__IMPORT_ANSWER = function (b) {
        if (b.action === 'link' && answers[b.id]) return answers[b.id];
        if (b.action === 'link') return { ok: true, json: { status: 'success', linked: true } };
        return { ok: true, json: { status: 'success', data: [] } };
      };
      async function saveWith(a) {
        answers = a;
        window.__HC.clearToasts();
        var n = window.__saves.length, l = reqs('link').length;
        $('#confirmServerSaveBtn').prop('disabled', false).trigger('click');
        await until(function () { return window.__saves.length > n; }, 8000);
        await sleep(700);
        return { saved: window.__saves.length > n, links: reqs('link').slice(l), text: toast() };
      }
      var s1 = await saveWith({
        5: { ok: true, json: { status: 'success', linked: false, served: false, reason: 'not_yours', owner_has_same: false } },
        8: { ok: false, status: 403, json: { status: 'error', message: 'Not allowed to link' } }
      });
      R.info.s1 = { links: s1.links.map(function (x) { return x.id; }), text: s1.text.slice(0, 700) };
      R.chk.saved = s1.saved;
      R.chk.linkIds = JSON.stringify(s1.links.map(function (x) { return x.id; }).sort()) === '[5,8]' && s1.links.every(function (x) { return x.report_id === 7; });
      R.chk.notYoursSaid = /The import ZZ_LIST is ann's, so it could not be linked to this report: people who open the report will get "Import not found"\./.test(s1.text);
      R.chk.errorSaid = /The import ZZ_B could not be linked to this report \(Not allowed to link\)/.test(s1.text);
      var s2 = await saveWith({
        5: { ok: true, json: { status: 'success', linked: false, served: true, reason: 'owner_has', report_owner: 'bob' } },
        8: { ok: true, json: { linked: false, served: true, reason: 'owner_name' } }
      });
      R.info.s2 = s2.text.slice(0, 500);
      R.chk.ownerHasSaid = /This report's owner \(bob\) has an import named ZZ_LIST too, so yours was not linked: the report reads its owner's import, not yours\./.test(s2.text);
      R.chk.ownerNameQuiet = s2.links.length === 2 && !/ZZ_B/.test(s2.text);
      var s3 = await saveWith({
        5: { ok: true, json: { status: 'success', linked: true } },
        8: { ok: true, json: { linked: false, served: false, reason: 'not_yours', owner_has_same: true } }
      });
      R.info.s3 = s3.text.slice(0, 500);
      R.chk.linkedQuiet = s3.links.length === 2 && !/ZZ_LIST/.test(s3.text);
      R.chk.ownerSameSaid = /The import ZZ_B is someone else's, so it could not be linked to this report: people who open the report will get the report owner's own import ZZ_B, which holds other data\./.test(s3.text);
      var s4 = await saveWith({
        5: { ok: true, json: { status: 'success', kept: true, served: false, import_name: 'ZZ_LIST', linked_to: 'other1' } },
        8: { ok: true, json: { status: 'success', kept: true, served: true, import_name: 'ZZ_B', linked_to: 'other2' } }
      });
      R.info.s4 = s4.text.slice(0, 500);
      R.chk.keptSaid = /The import ZZ_LIST stays linked to report other1, so people who only view this report will not get its rows\./.test(s4.text) && !/other2/.test(s4.text);
      // an older server's answer that names the import and its owner: the tag's name and this page's owner come first
      var s5 = await saveWith({
        5: { ok: true, json: { status: 'success', linked: false, served: false, reason: 'not_yours', import_name: 'ZZ_WRONG', owner: 'zed', owner_has_same: false } },
        8: { ok: true, json: { status: 'success', linked: false, served: false, reason: 'not_yours', import_name: 'ZZ_B', owner: 'cy', owner_has_same: false } }
      });
      R.info.s5 = s5.text.slice(0, 500);
      R.chk.ownerFromList = /The import ZZ_LIST is ann's, so it could not be linked/.test(s5.text) && !/zed|ZZ_WRONG/.test(s5.text);
      R.chk.ownerAnswerFallback = /The import ZZ_B is cy's, so it could not be linked to this report: people who open the report will get "Import not found"\./.test(s5.text);
      // the Save dialog's import warning: not for a tag in a comment, as before for one the run reads
      setSql('SELECT 1 FROM DUAL -- [IMPORT; name=ZZ_OLD]\n');
      $('#importDataSaveWarning').show();
      $('#saveQuery').trigger('click');
      await sleep(1200);
      var w1 = $('#importDataSaveWarning').css('display');
      $('#saveStateLightbox').hide();
      setSql('SELECT * FROM [IMPORT; name=ZZ_LIST]');
      $('#importDataSaveWarning').hide();
      $('#saveQuery').trigger('click');
      await sleep(1200);
      var w2 = $('#importDataSaveWarning').css('display');
      $('#saveStateLightbox').hide();
      R.info.warn = [w1, w2];
      R.chk.warnHiddenComment = w1 === 'none';
      R.chk.warnShownTag = w2 !== 'none';
    }
  };
  (async function () {
    try {
      await boot();
      if (!S[SCN]) throw new Error('unknown scenario ' + SCN);
      await S[SCN]();
    } catch (e) { R.fatal = String((e && e.stack) || e); }
    R.errors = window.__errors.concat(window.__rejections).slice(0, 10);
    R.hookErr = [window.__HC_ERR, window.__HC_ERR2].filter(Boolean).join('; ');
    window.__HCRESULT = R; window.__HCDONE = true;
    document.getElementById('out').textContent = 'DONE';
  })();
})();
