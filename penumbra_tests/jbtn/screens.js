// The journal's window, its Files tab and the note cards, screen by screen, over a server that is not there: ?s=<screen>&me=&adm=1&ed=1&m=<what is
// measured>. window.py lists the screens; the app's own code draws them (window.py lifts it), this file only answers, clicks and types.
(function () {
  function dayPlus(n) { var d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  window.dayPlus = dayPlus;
  var s = Q.get('s') || 'files', adm = Q.get('adm') === '1', ed = adm || Q.get('ed') === '1';
  var SN = { ID: '100245', Title: 'Protocol 24-118', PI: 'Doe, Kim' };
  function note(id, o) { return $.extend({ ID: String(id), PARENT_ID: null, SCOPE: 'report', CREATED_BY: 'kdoe', AUTHOR_NAME: 'Kim Doe', CREATED_AT: '2026-12-' + ('0' + (1 + id % 20)).slice(-2) + ' 10:0' + (id % 10) + ':00', NOTE_TEXT: 'Signed copy for the file.', IS_PRIVATE: 0, MENTIONS: '' }, o || {}); }
  function wf(n, name, size, mime, fid) { n.ATTACH_NAME = name; n.ATTACH_SIZE = String(size); n.ATTACH_MIME = mime; n.ATTACH_FILE_ID = fid ? String(fid) : null; n.ATTACH_SHA256 = ('cd' + (fid || 0)).padEnd(64, 'a'); return n; }
  window.TYPES = [{ name: 'Training certificate', group: 'Personnel', months: 12, keep: 3, keep_from: 'expiry' }, { name: 'Protocol approval', group: 'IACUC', months: 36, keep: 7, keep_from: 'doc' },
    { name: 'Signed agreement', group: 'Contracts', months: null, keep: 'forever' }, { name: 'Site visit report', group: '', months: null }];
  var LONG = 'IACUC_24-118_Continuing_Review_Annual_Report_with_all_attachments_signed_by_everyone_FINAL_v7_(2)_scanned_2026-12-01.pdf';
  window.LONG = LONG;
  var N = [], META = {}, SET = { can_edit: ed, versions_max: 50, warn_days: 30, notify: ed ? ['kdoe', 'lpark'] : undefined, rev: 'r3' }, F = null, DEL = [], HOLD = null, HELD = {};
  var P1 = 'application/pdf', X1 = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  function few() {
    N = [
      wf(note(1, { AUTHOR_NAME: 'Kim Doe' }), 'Training certificate K Doe.pdf', 301234, P1, 201),
      wf(note(2, { CREATED_BY: 'lpark', AUTHOR_NAME: 'Lee Park', SCOPE: 'row', ROW_KEY: '100245', ROW_SNAPSHOT: JSON.stringify(SN), NOTE_TEXT: 'Approval letter from the committee, received by campus mail and scanned the same day. The second page has the conditions, which the PI has to answer before the first order of animals is placed with the vendor.' }), 'Approval letter 24-118.pdf', 1901234, P1, 202),
      wf(note(3, { CREATED_BY: 'me', AUTHOR_NAME: 'Me Myself', NOTE_TEXT: '' }), 'Budget table.xlsx', 45233, 'application/vnd.ms-excel', 203),
      wf(note(4, { CREATED_BY: 'lpark', AUTHOR_NAME: 'Lee Park', PARENT_ID: '2', SCOPE: 'row', ROW_KEY: '100245', NOTE_TEXT: 'Here is the photo of the cage card.' }), 'cage card.png', 845233, 'image/png', 204),
      wf(note(5, { IS_PRIVATE: 1, MENTIONS: 'me', NOTE_TEXT: 'Only for the two of us.' }), 'Draft letter.docx', 25233, X1, 205),
      wf(note(6, { CREATED_BY: 'lpark', AUTHOR_NAME: 'Lee Park' }), 'Master agreement.pdf', 62914560, P1, 206),
      wf(note(7, { CREATED_BY: 'me', AUTHOR_NAME: 'Me Myself', NOTE_TEXT: 'Old certificate' }), LONG, 2901234, P1, 207)
    ];
    META = {
      '201': { v: 3, up: 'lpark', at: '2026-12-18 09:00:00', up1: 'kdoe', ad: '2026-12-18', t: 'Training certificate', g: 'Personnel', d: '2025-12-28', e: dayPlus(5), k: dayPlus(5 + 1095), kr: 1,
        vs: [{ id: 190, v: 2, name: 'Training certificate K Doe 2025.pdf', mime: P1, size: 290000, sha256: 'ab'.repeat(32), by: 'lpark', at: '2026-06-01 10:00:00' }, { id: 180, v: 1, name: 'scan0001.pdf', mime: P1, size: 280000, sha256: 'ef'.repeat(32), by: 'kdoe', at: '2025-12-29 10:00:00' }] },
      '202': { v: 1, up: 'lpark', t: 'Protocol approval', g: 'IACUC', d: '2026-11-20', e: dayPlus(0), k: '2033-11-20', kr: 1 },
      '203': { v: 1, up: 'me', t: 'Site visit report', d: '2026-10-01' },
      '204': { v: 1, up: 'lpark' }, '205': { v: 1, up: 'kdoe' },
      '206': { v: 1, up: 'lpark', t: 'Signed agreement', g: 'Contracts', d: '2024-02-01', k: '9999-12-31', kr: 1 },
      '207': { v: 2, up: 'me', at: '2026-12-08 12:00:00', up1: 'me', t: 'Training certificate', g: 'Personnel', d: '2023-10-01', e: dayPlus(-83), k: dayPlus(-3), kr: 1, vs: [{ id: 195, v: 1, name: LONG, mime: P1, size: 2700000, sha256: 'aa'.repeat(32), by: 'me', at: '2023-10-02 10:00:00' }] }
    };
  }
  function del() {
    var base = { mime: P1, uploaded_at: '2026-11-01 10:00:00', held: false, private: false, no_note: false, can_download: true, can_restore: true, together: 0, version_no: 1, doc_type: null, doc_group: null };
    DEL = [
      $.extend({}, base, { file_id: 301, name: 'Old waiver form.pdf', size: 120000, sha256: 'ab'.repeat(32), uploaded_by: 'kdoe', deleted_by: 'me', deleted_at: '2026-12-20 14:03:00', kept_until: dayPlus(27), note: { id: 90, author: 'kdoe', author_name: 'Kim Doe', created_at: '2026-11-01 10:00:00', scope: 'report', text: 'The waiver as signed in November.', reply: false } }),
      $.extend({}, base, { file_id: 302, name: LONG, size: 2700000, sha256: 'ab'.repeat(32), uploaded_by: 'lpark', deleted_by: 'lpark', deleted_at: '2026-12-15 09:00:00', kept_until: '2031-04-01', keep: '2031-04-01', version_no: 3, doc_type: 'Training certificate', doc_group: 'Personnel', together: 2, note: { id: 91, author: 'lpark', author_name: 'Lee Park', created_at: '2026-11-02 10:00:00', scope: 'row', text: '', reply: true } }),
      $.extend({}, base, { file_id: 303, name: 'Lost root.pdf', size: 1000, uploaded_by: 'lpark', deleted_by: 'lpark', deleted_at: '2026-12-15 09:00:00', kept_until: dayPlus(22), no_note: true, can_restore: false })
    ];
    if (adm) DEL.push($.extend({}, base, { file_id: 304, name: null, sha256: null, size: 20000, uploaded_by: null, deleted_by: 'kdoe', deleted_at: '2026-12-10 09:00:00', kept_until: dayPlus(17), private: true, held: true, can_download: false, can_restore: false, keep: '2027-04-01', hold: { at: '2026-12-01 08:00:00', by: 'adm', reason: 'Records request 2026-44', report: false } }));
  }
  few();
  del();
  if (Q.get('del') === '0') DEL = [];
  if (adm) { HOLD = { report: null, files: N.length + DEL.length, held: 1, deleted: DEL.length }; HELD = { '203': { at: '2026-12-02 08:00:00', by: 'adm', reason: 'Audit of the 2025 budget' } }; }
  if (adm && Q.get('rh') === '1') { HOLD.report = { at: '2026-12-02 08:00:00', by: 'adm', reason: 'Records request 2026-44 from the general counsel' }; HOLD.held = HOLD.files; N.forEach(function (n) { HELD[n.ATTACH_FILE_ID] = 'r'; }); }
  var types = Q.get('types') === '0' ? [] : TYPES;
  if (Q.get('types') === '0') { Object.keys(META).forEach(function (k) { delete META[k].t; delete META[k].g; }); }
  var ST = { '204': 's', '205': 'ok', '201': 'n', '206': 'l', '202': 'ok', '203': 'ok', '207': 'ok' };
  F = { kept_days: 30, deleted: DEL.length, zip: { max_files: 500, max_bytes: 104857600 }, history: ed, types: types, settings: SET, meta: META, text: { on: true, st: ST } };
  if (adm) { F.hold = HOLD; F.held = HELD; }
  window.SRV = { list: function () { return { status: 'success', installed: true, private_ready: true, report: { title: 'Protocols and their documents' }, data: N, files: F, as_of: 'x' }; } };
  window.AJAX = [];
  window.HANG = {};     // action -> true: never answers
  $.ajax = function (o) {
    var d = $.Deferred(), url = String(o.url || ''), a = (/action=([a-z_]+)/.exec(url) || [])[1], body = null;
    if (!a && o.data) { if (o.data instanceof FormData) a = o.data.get('action'); else { try { body = JSON.parse(o.data); a = body.action; } catch (e) { } } }
    AJAX.push({ a: a, url: url, body: body, o: o });
    var p = d.promise(); p.abort = function () { };
    if (o.xhr) { try { var x = o.xhr(); window.LASTXHR = x; } catch (e) { } }
    if (HANG[a]) return p;
    setTimeout(function () {
      var r = { status: 'success' };
      if (window.ANSWER && ANSWER[a]) { r = ANSWER[a](body, o); if (r && r.__net) { d.reject({ status: 0, getResponseHeader: function () { return null; } }, 'error', ''); return; } if (r && r.__fail) { d.reject({ status: r.__fail, responseJSON: r.json, responseText: JSON.stringify(r.json || {}), getResponseHeader: function () { return null; } }, 'error', ''); return; } }
      else if (a === 'list') r = SRV.list();
      else if (a === 'files_deleted') r = { status: 'success', ready: true, kept_days: 30, data: DEL, can_hold: adm, hold: HOLD || undefined };
      else if (a === 'file_history') r = { status: 'success', file: { sha256: 'cd'.repeat(32), added_at: '2026-12-10 10:00:00' }, events: [
          { kind: 'details', by: 'kdoe', by_name: 'Kim Doe', at: '2026-12-22 11:00:00', was: { doc_type: 'Badge', expires_on: '2026-12-01' }, now: { doc_type: 'Training certificate', doc_group: 'Personnel', expires_on: '2027-12-01', retain_until: '2030-12-01' } },
          { kind: 'download', by: 'me', at: '2026-12-21 11:00:00', version: 2 }, { kind: 'zip', by: 'lpark', by_name: 'Lee Park', at: '2026-12-20 11:00:00', files: 12, bytes: 8123456 },
          { kind: 'refused', by: 'jroe', by_name: 'Jo Roe', at: '2026-12-19 11:00:00', why: 'no_access' }, { kind: 'version', by: 'lpark', by_name: 'Lee Park', at: '2026-12-18 09:00:00', version: 3, name: 'Training certificate K Doe.pdf', size: 301234, keep: '2030-12-28' },
          { kind: 'hold', by: 'adm', by_name: 'Ad Min', at: '2026-12-02 08:00:00', reason: 'Audit of the 2025 budget' }, { kind: 'added', by: 'kdoe', by_name: 'Kim Doe', at: '2026-12-01 10:00:00' }] };
      else if (a === 'files_settings') r = { status: 'success', ready: true, types: TYPES, notify: ['kdoe', 'lpark', 'jroe'], names: { kdoe: 'Kim Doe', lpark: 'Lee Park', jroe: 'Jo Roe' }, warn: [{ uid: 'jroe', why: 'report' }], rev: 'r3', types_max: 100, notify_max: 50, warn_days: 30, versions_max: 50, by: 'kdoe', at: '2026-12-20 10:11:00', can_edit: true, keep: 3, keep_from: 'added' };
      else if (a === 'files_search') r = { status: 'success', terms: ['certificate'], hits: { '202': { t: [0], s: [['the applicant shall hold a valid ', 0], ['certificate', 1], [' for the whole of the approval period, and send a copy of each renewal to the office before', 0]] }, '203': { t: [0], s: [['Column A: ', 0], ['certificate', 1], [' fees, travel', 0]] } }, st: ST };
      d.resolve(r);
    }, 5);
    return p;
  };
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  window.wait = wait;
  function theme(t) { var row = PENUMBRA_THEMES[t] || {}, b = document.body; if (t !== 'theme-default') b.classList.add(t); b.setAttribute('data-theme', t); if (row.isDark) { b.classList.add('is-dark'); document.documentElement.classList.add('pnb-root-dark'); } if (row.modern) b.classList.add('registry-theme'); }
  window.fire = function (sel, type) { var el = typeof sel === 'string' ? document.querySelector(sel) : sel; if (!el) { ERR.push('no ' + sel); return; } el.dispatchEvent(new Event(type, { bubbles: true })); };
  window.pick = function (input, name, size, type) { var dt = new DataTransfer(); dt.items.add(new File([new Uint8Array(size || 100)], name, { type: type || P1 })); input.files = dt.files; input.dispatchEvent(new Event('change', { bubbles: true })); };
  window.item = function (id) { return document.querySelector('#jfLiveList .jf-file[data-note-id="' + id + '"]'); };
  var ST8 = window.STATES = window.STATES || {};
  // (addfiles) the report's table, and files put into the form
  window.table = function () {
    var pi = ['Smith, Anna', 'Doe, Kim', 'Park, Lee', 'Nu\u00f1ez, Jos\u00e9', 'Roe, Jo'], st = ['Approved', 'Expired', 'In review'], sp = ['Mouse', 'Rat', 'Zebrafish', 'Rabbit'], rows = [];
    for (var i = 1; i <= 400; i++) rows.push(['IACUC-' + (19 + i % 6) + '-' + (100 + i), pi[i % 5], sp[i % 4] + ' study ' + i, st[i % 3], '2027-0' + (1 + i % 9) + '-15']);
    rows[0] = ['IACUC-21-123', 'Smith, Anna', 'Housing and handling of mice in shared rooms', 'Approved', '2027-03-15'];
    setRows(['PROTOCOL', 'PI', 'TITLE', 'STATUS', 'EXPIRES'], rows);
  };
  window.addPick = async function (list) { var dt = new DataTransfer(); list.forEach(function (f) { dt.items.add(new File([new Uint8Array(f[1])], f[0], { lastModified: 1 })); }); var i = document.getElementById('jfAddFile'); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true })); await wait(120); };
  window.fa = function (n, sel) { return document.querySelectorAll('.jf-a-file')[n].querySelector(sel); };
  window.typeRow = async function (n, v) { var x = fa(n, '.jf-a-row'); for (var i = 0; i < 40 && !x; i++) { await wait(100); x = fa(n, '.jf-a-row'); } x.focus(); x.value = v; fire(x, 'input'); await wait(300); };
  async function files() { if (Q.get('rows') !== '0' && !window._tableSet) { window._tableSet = 1; table(); } PenumbraJournal.open(); await wait(60); document.querySelector('#journalTabBtnFiles').click(); await wait(60); }
  window.openFiles = files;
  window.view = async function (v, old) { var b = document.getElementById('jfView-' + v); if (b) { b.click(); await wait(20); } else document.getElementById(old).scrollIntoView(); };
  var TWO = [['IACUC-21-123.pdf', 1258291], ['Budget 2027.xlsx', 49152]], FIVE = TWO.concat([[LONG, 2901234], ['Training record.docx', 88000], ['Photo.jpg', 3400000]]);
  $.extend(ST8, {
    add: async function () { await files(); await addPick(TWO); },
    addlist: async function () { await files(); await addPick(TWO); await typeRow(1, Q.get('q') || 'smi'); },
    addfull: async function () { await files(); await addPick(TWO); var t = fa(0, '.journal-doc-type'); t.selectedIndex = 3; fire(t, 'change'); fa(0, '.jf-a-note').textContent = 'The renewal, signed by both. The second page has the conditions, which run to the end of the year.'; fire(fa(0, '.jf-a-note'), 'input'); fa(0, '.jf-a-all').click(); await wait(30); $('.jf-a-private').prop('checked', true).trigger('change'); await wait(20); },
    addno: async function () { await files(); await addPick(TWO.concat([['macro.xlsm', 100], ['empty.pdf', 0]])); if (Q.get('w')) { fa(0, '.jf-a-note').textContent = 'For @alee and @bkim'; fire(fa(0, '.jf-a-note'), 'input'); document.querySelector('.jf-a-private').click(); await wait(200); } if (Q.get('x')) { document.querySelector('.jf-a-no-x').click(); await wait(50); } },
    adderr: async function () { await files(); await addPick(TWO.concat([['macro.xlsm', 100], ['empty.pdf', 0]])); $('.jf-a-private').prop('checked', false); await typeRow(1, 'nobody'); document.querySelector('.jf-a-go').click(); await wait(300); },
    addrun: async function () { await files(); await addPick(FIVE); HANG.add = true; document.querySelector('.jf-a-go').click(); await wait(80); if (window.LASTXHR) LASTXHR.upload.dispatchEvent(new ProgressEvent('progress', { lengthComputable: true, loaded: 1300000, total: 3000000 })); await wait(20); },
    addlost: async function () {   // no answer, and the notes cannot be read to look for it
      window.ANSWER = window.ANSWER || {}; await files(); await addPick(TWO); ANSWER.add = function () { ANSWER.list = function () { return { __fail: 500, json: { status: 'error', message: 'Not now.' } }; }; return { __net: 1 }; };
      document.querySelector('.jf-a-go').click(); await wait(2500);
    },
    addtold: async function () {   // it had been added after all, and the words were changed since
      window.ANSWER = window.ANSWER || {}; await files(); await addPick([TWO[1]]); fa(0, '.jf-a-note').textContent = 'Second version'; fire(fa(0, '.jf-a-note'), 'input');
      ANSWER.add = function (b, o) { var q = o.data instanceof FormData ? Object.fromEntries(o.data.entries()) : JSON.parse(o.data); ANSWER.add = null; ANSWER.list = function () { ANSWER.list = null; return { __fail: 500, json: { status: 'error', message: 'Not now.' } }; };
        N.unshift(wf(note(900, { CREATED_BY: 'me', AUTHOR_NAME: 'Me Myself', NOTE_TEXT: q.note_text, CREATED_AT: '2026-12-26 20:00:00' }), q.file_name, TWO[1][1], P1, 900)); META['900'] = { v: 1, up: 'me' }; return { __net: 1 }; };
      document.querySelector('.jf-a-go').click(); await wait(2500); fa(0, '.jf-a-note').textContent = 'Second version, with the costs of the summer'; fire(fa(0, '.jf-a-note'), 'input'); document.querySelector('.jf-a-go').click(); await wait(2500);
    },
    addunread: async function () { await files(); await addPick(TWO); window.Penumbra.journalReportId = 'other'; HANG.list = true; document.querySelector('.jf-a-go').click(); await wait(400); },
    notes: async function () { PenumbraJournal.open(); await wait(60); },
    pick: async function () { PenumbraJournal.open(); await wait(60); pick(document.querySelector('#journalComposer .journal-attach-input'), 'Budget.pdf'); await wait(20); },
    up: async function () { PenumbraJournal.open(); await wait(60); var i = document.querySelector('#journalComposer .journal-attach-input'); pick(i, LONG, 3000000); HANG.add = true; document.getElementById('journalPostBtn').click(); await wait(60); if (window.LASTXHR) LASTXHR.upload.dispatchEvent(new ProgressEvent('progress', { lengthComputable: true, loaded: 1300000, total: 3000000 })); await wait(20); },
    files: files,
    tick: async function () { await files(); item(1).querySelector('.jf-pick').click(); item(7).querySelector('.jf-pick').click(); await wait(20); },
    search: async function () { await files(); var f = document.getElementById('jfFilter'); f.value = 'certificate'; fire(f, 'input'); await wait(700); },
    nomatch: async function () { await files(); ANSWER = { files_search: function () { return { status: 'success', terms: ['zebra'], hits: {} }; } }; var f = document.getElementById('jfFilter'); f.value = 'zebra'; fire(f, 'input'); await wait(700); },
    det: async function () { await files(); item(1).querySelector('.jf-det-btn').click(); await wait(20); item(1).scrollIntoView({ block: 'center' }); },
    nv: async function () { await files(); item(1).querySelector('.jf-nv-btn').click(); await wait(20); pick(item(1).querySelector('.jf-nv-file'), LONG); await wait(20); item(1).scrollIntoView({ block: 'center' }); },
    vers: async function () { await files(); item(1).querySelector('.jf-vers-btn').click(); await wait(20); item(1).scrollIntoView({ block: 'center' }); },
    hist: async function () { await files(); item(1).querySelector('.jf-hist-btn').click(); await wait(40); item(1).scrollIntoView({ block: 'center' }); },
    holdform: async function () { await files(); item(1).querySelector('.jf-file-hold').click(); await wait(20); item(1).scrollIntoView({ block: 'center' }); },
    set: async function () { await files(); await view('set', 'jfSetWrap'); document.querySelector('.jf-set-open').click(); await wait(60); },
    setsum: async function () { await files(); await view('set', 'jfSetWrap'); },
    deleted: async function () { await files(); await view('del', 'jfDelWrap'); },
    hold: async function () { await files(); await view('hold', 'jfHoldWrap'); },
    zip: async function () { await files(); window.fetch = function () { return new Promise(function () { }); }; document.getElementById('jfZipBtn').click(); await wait(20); }
  });
  window.ANSWER = {};
  // what comes a moment later is there too, each time: a "?" gets its role 0.4 s after it was drawn (penumbra_a11y.js), a file's row is looked for.
  // Go on when nothing has changed for 0.7 s
  async function settled() {
    var was = null, same = 0, left = 60;
    while (same < 9 && left--) { var now = [].filter.call(document.querySelectorAll(BTN_SEL), function (e) { return e.getClientRects().length; }).map(function (e) { return e.className + '|' + e.textContent + '|' + !!e.disabled; }).join('\n'); same = now === was ? same + 1 : 0; was = now; await wait(80); }
    if (same < 9) ERR.push('the screen does not come to rest');
  }
  window.RUN = async function () {
    theme(Q.get('t') || 'theme-default');
    try { await (ST8[s] || function () { ERR.push('no state ' + s); })(); } catch (e) { ERR.push(String(e && e.stack || e)); }
    if (Q.get('get')) await GET();   // downloads running (print.js)
    await settled();
    var m = Q.get('m');
    var out = {};
    try { if (m && window[m]) out = await window[m](); } catch (e) { ERR.push(String(e && e.stack || e)); }
    window.__OUT = { f: Q.get('f'), err: ERR, out: out }; document.title = 'DONE';
    if (window.parent !== window) window.parent.postMessage(window.__OUT, '*');
  };
})();
// the note card of a row (Discussion and Shared note), over main.js's own builders
(function () {
  var P1 = 'application/pdf';
  function row(id, o) { return $.extend({ ID: String(id), PARENT_ID: null, SCOPE: 'row', ROW_KEY: '100245', CREATED_BY: 'kdoe', AUTHOR_NAME: 'Kim Doe', CREATED_AT: '2026-12-1' + (id % 10) + ' 10:00:00', NOTE_TEXT: '', IS_PRIVATE: 0, MENTIONS: '' }, o || {}); }
  var A = function (n, name, size, mime, fid) { n.ATTACH_NAME = name; n.ATTACH_SIZE = String(size); n.ATTACH_MIME = mime || P1; n.ATTACH_FILE_ID = String(fid || 1); n.ATTACH_SHA256 = 'ab'.repeat(32); return n; };
  function notes() { return [
    A(row(11, { NOTE_TEXT: 'Address: 12 Main St\nPhone: 555 0100\nThe signed agreement is attached.' }), 'Master agreement signed.pdf', 1301234),
    A(row(12, { PARENT_ID: '11', CREATED_BY: 'me', AUTHOR_NAME: 'Me Myself' }), LONG, 2301234),
    A(row(13, { PARENT_ID: '11', CREATED_BY: 'lpark', AUTHOR_NAME: 'Lee Park' }), 'cage card.png', 845233, 'image/png'),
    A(row(14, { IS_PRIVATE: 1, MENTIONS: 'me', CREATED_BY: 'lpark', AUTHOR_NAME: 'Lee Park', NOTE_TEXT: 'Only for you' }), 'Draft letter.docx', 25233, 'application/msword'),
    row(15, { CREATED_BY: 'me', AUTHOR_NAME: 'Me Myself', NOTE_TEXT: 'One of mine' })]; }
  function card(inner, w) {
    window._penumbraRowNotes = { '100245': notes() };
    var el = document.createElement('div'); el.className = 'journal-pvnote-card is-row'; el.setAttribute('data-pvn-key', '100245'); el.setAttribute('data-pvn-kind', 'row');
    el.style.left = '8px'; el.style.top = '20px';
    el.innerHTML = '<div class="journal-rownote-panel"><div class="pnb-dlg-head journal-rownote-head"><span class="pnb-dlg-ico" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 4a2 2 0 0 1 2-2h11a2 2 0 0 1 2 2v16a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z"/></svg></span><div class="pnb-dlg-tt"><div class="pnb-dlg-title journal-rownote-title">Notes</div><div class="pnb-dlg-sub journal-rownote-ref">100245</div></div><button type="button" class="close-lightbox journal-rownote-close" aria-label="Close notes">&times;</button></div>' + inner() + '</div>';
    document.body.appendChild(el); return el;
  }
  $.extend(window.STATES, {
    card: async function () { window._penumbraJournalAttachReady = true; PMAIN.keptDays(30); PMAIN.canHide(); var el = card(function () { return PMAIN.body('100245', 'row'); }); el.querySelectorAll('.journal-rownote-act').forEach(function (a) { a.style.opacity = 1; }); await wait(30); },
    cardpick: async function () { var el = card(function () { return PMAIN.body('100245', 'row'); }); await wait(30); pick(el.querySelector('.journal-attach-input'), LONG); await wait(30); },
    sn: async function () { window._penumbraJournalNotesMode = 'shared'; card(function () { return PMAIN.shared('100245', false); }); await wait(30); },
    snedit: async function () { window._penumbraJournalNotesMode = 'shared'; var el = card(function () { return PMAIN.shared('100245', false); }); var b = el.querySelector('.pnb-sharednote'); PMAIN.sharedOpen(b); await wait(30); PMAIN.sharedAdd(b, [new File(['abc'], LONG, { type: P1 }), new File(['abc'], 'Short.pdf', { type: P1 })]); await wait(30); },
    popbad: async function () { await openFiles(); var c = item(4).querySelector('.journal-attach-chip'); item(4).scrollIntoView({ block: 'center' }); await wait(1200); $(c).trigger('mouseenter'); await wait(500); }
  });
})();
(function () {
  $.extend(window.STATES, {
    // a record card (cards view) of a given inner width with the row's Shared note inside, and the same with one with the composer picked
    rec: async function () { window._penumbraJournalNotesMode = 'shared'; window._penumbraRowNotes = {}; var h = document.createElement('div'); h.id = 'pnbCardsHost'; h.style.cssText = 'width:300px;margin:20px;padding:10px;border:1px solid #bbb;border-radius:8px;overflow:hidden;background:var(--bg-surface,#fff)'; document.body.appendChild(h);
      var P1 = 'application/pdf', mk = function (id, o) { return $.extend({ ID: String(id), PARENT_ID: null, SCOPE: 'row', ROW_KEY: '100245', CREATED_BY: 'me', AUTHOR_NAME: 'Me Myself', CREATED_AT: '2026-12-11 10:00:00', NOTE_TEXT: '', IS_PRIVATE: 0, MENTIONS: '' }, o); };
      window._penumbraRowNotes['100245'] = [mk(1, { NOTE_TEXT: 'Address: 12 Main St' }), mk(2, { PARENT_ID: '1', ATTACH_NAME: 'Continuing review 24-118 signed by the PI.pdf', ATTACH_SIZE: '1234567', ATTACH_MIME: P1, ATTACH_FILE_ID: '9', ATTACH_SHA256: 'ab'.repeat(32) }), mk(3, { PARENT_ID: '1', ATTACH_NAME: 'Photo.png', ATTACH_SIZE: '1234567', ATTACH_MIME: 'image/png', ATTACH_FILE_ID: '8', ATTACH_SHA256: 'ab'.repeat(32) })];
      h.innerHTML = PMAIN.shared('100245', true, 'Notes'); await wait(30); },
    longrow: async function () { SRV0 = SRV.list; SRV.list = function () { var r = SRV0(); r.data.forEach(function (n) { if (n.ROW_SNAPSHOT) n.ROW_SNAPSHOT = JSON.stringify({ TITLE: 'Effects of long-term feeding on the growth of juvenile fish in ponds', ABSTRACT: 'The Committee reviewed the request and found that the work described here can go on for one more year', LOG_DATE: '24-SEP-25' }); }); return r; }; await openFiles(); item(2).scrollIntoView({ block: 'center' }); }
  });
})();
// downloads that are under way on the Files tab
window.GET = async function () {
  var parts = {};
  window.fetch = function (u, o) {
    var r = /bytes=(\d+)-(\d+)?/.exec((o.headers || {}).Range || ''), k = String(u);
    if (r && (parts[k] = (parts[k] || 0) + 1) <= +(Q.get('parts') || 3)) {
      var a = document.querySelector('.journal-attach-chip[href="' + k.replace(/&again=1$/, '').replace(/"/g, '') + '"]') || {}, all = a.getAttribute ? +a.getAttribute('data-size') : 6e7, from = +r[1], to = Math.min(all - 1, r[2] ? +r[2] : all - 1);
      return new Promise(function (ok) { setTimeout(function () { ok(new Response(new Blob([new Uint8Array(to - from + 1)]), { status: 206, headers: { 'Content-Range': 'bytes ' + from + '-' + to + '/' + all, 'Content-Type': 'application/octet-stream' } })); }, 40); });
    }
    return new Promise(function (ok, no) { if (o.signal) o.signal.addEventListener('abort', function () { no(new DOMException('aborted', 'AbortError')); }); });
  };
  Array.prototype.forEach.call(document.querySelectorAll(Q.get('only') || '.journal-attach-chip'), function (a) { if (a.offsetParent) a.click(); });
  await new Promise(function (r) { setTimeout(r, +(Q.get('ms') || 2400)); });
};
// a menu open on a row; the views
(function () {
  var S = window.STATES;
  S.menu = async function () { await openFiles(); item(+(Q.get('row') || 7)).querySelector('.jf-more-btn').click(); await wait(60); };
  S.delmenu = async function () { await openFiles(); await view('del'); document.querySelectorAll('#jfDelWrap .jf-more-btn')[0].click(); await wait(60); };
  S.held = async function () { await openFiles(); await view('hold'); };
})();
// a reply, an edit, the Toggle History, the set-up card, a long list, mentions, a filter, a chart's note button
(function () {
  var S = window.STATES, U = { alee: 'Anna Lee', bkim: 'Bo Kim' };
  function clickOf(sel, root) { var b = (root || document).querySelector(sel); if (!b) { ERR.push('no ' + sel); return null; } b.click(); return b; }
  async function panel() { PenumbraJournal.open(); await wait(80); }
  $.extend(S, {
    jreply: async function () { await panel(); clickOf('#journalNotesList .journal-note-reply-btn'); await wait(40); },
    jedit: async function () { await panel(); clickOf('#journalNotesList .journal-note-edit-btn'); await wait(40); },
    jsearch: async function () { await panel(); $('#journalSearchBar').show(); var i = document.getElementById('journalSearch'); i.value = 'letter'; fire(i, 'input'); await wait(400); },
    jinstall: async function () { ANSWER.list = function () { return { status: 'success', installed: false, private_ready: true, data: [] }; }; await panel(); },
    jment: async function () { var L = SRV.list; SRV.list = function () { var r = L(); r.data[0].NOTE_TEXT = 'For @alee and @bkim: see https://example.org/form'; r.data[0].MENTIONS = 'alee,bkim'; return r; }; await panel(); },
    jmore: async function () { var L = SRV.list; SRV.list = function () { var r = L(), b = r.data[0]; r.data = []; for (var i = 1; i <= 450; i++) r.data.push($.extend({}, b, { ID: String(i), NOTE_TEXT: 'Note ' + i, ATTACH_NAME: null, ATTACH_FILE_ID: null, ATTACH_SIZE: null, ATTACH_MIME: null, ATTACH_SHA256: null })); return r; }; await panel(); await wait(200); document.getElementById('journalNotesList').scrollTop = 1e6; await wait(50); },
    jhist: async function () {
      window._penumbraJournalToggles = [{ key: 'done', label: 'Done' }, { key: 'paid', label: 'Paid' }]; window._penumbraJournalKeyColumns = ['ID'];
      var ev = function (i, st, by, x) { return $.extend({ state: st, by: by, at: '2026-12-1' + i + ' 10:00:00', toggle: 'done', label: 'Done', parts: ['10024' + i], keyCols: ['ID'], now: { on: !!st, by: by, at: '2026-12-1' + i + ' 10:00:00' } }, x || {}); };
      ANSWER.toggle_history_search = function () { return { status: 'success', truncated: true, partial: true, mode: '', events: [ev(1, 1, 'kdoe'), ev(2, 0, 'lpark', { bulk: true }), ev(3, 1, 'me', { toggle: 'gone', label: 'Sent' })].concat(Array.apply(null, Array(300)).map(function (_, i) { return ev(i % 9, i % 2, 'kdoe'); })), summary: { changes: 303, rows: 12, marked: 160, unmarked: 143, people: [{ user: 'kdoe', marked: 100, unmarked: 90 }, { user: 'lpark', marked: 40, unmarked: 53 }, { user: 'me', marked: 20, unmarked: 0 }] } }; };
      await panel(); clickOf('#journalTabBtnHistory'); await wait(120); if (Q.get('me1')) { clickOf('#jHistMe'); await wait(80); } if (Q.get('days')) { clickOf('.jhist-preset[data-days="7"]'); await wait(80); }
    },
    cardreply: async function () { await S.card(); clickOf('.journal-pvnote-card .journal-rownote-reply-btn'); await wait(40); },
    cardedit: async function () { await S.card(); clickOf('.journal-pvnote-card .journal-rownote-edit-btn'); await wait(40); },
    // the same row's notes as a discussion, in a card and in its details: my own (Edit), somebody else's, a reply, a private one, one with a file
    recnotes: async function () {
      window._penumbraJournalNotesMode = ''; window._penumbraJournalAttachReady = true; var P1 = 'application/pdf', mk = function (id, o) { return $.extend({ ID: String(id), PARENT_ID: null, SCOPE: 'row', ROW_KEY: '100245', CREATED_BY: 'me', AUTHOR_NAME: 'Me Myself', CREATED_AT: '2026-12-11 10:00:00', NOTE_TEXT: '', IS_PRIVATE: 0, MENTIONS: '' }, o); };
      window._penumbraRowNotes = { '100245': [mk(1, { NOTE_TEXT: 'Address: 12 Main St' }), mk(2, { CREATED_BY: 'kdoe', AUTHOR_NAME: 'Kim Doe', NOTE_TEXT: 'Letter received', ATTACH_NAME: 'Continuing review 24-118.pdf', ATTACH_SIZE: '1234567', ATTACH_MIME: P1, ATTACH_FILE_ID: '9', ATTACH_SHA256: 'ab'.repeat(32) }),
        mk(3, { PARENT_ID: '2', NOTE_TEXT: 'Thank you' }), mk(4, { NOTE_TEXT: 'Only for the two of us', IS_PRIVATE: 1 })] };
      ['pnbCardsHost', 'pnbCardDetails'].forEach(function (id) { var h = document.createElement('div'); h.id = id; h.style.cssText = 'width:420px;margin:20px;padding:10px;border:1px solid #bbb;border-radius:8px;background:var(--bg-surface,#fff)'; h.innerHTML = Penumbra.journalInlineNotes.html('100245', 'Notes'); document.body.appendChild(h); }); await wait(40);
    },
    recdisc: async function () {
      window._penumbraJournalNotesMode = ''; window._penumbraJournalAttachReady = true;
      ['pnbCardsHost', 'pnbCardDetails'].forEach(function (id) { var h = document.createElement('div'); h.id = id; h.style.cssText = 'width:320px;margin:20px;padding:10px;border:1px solid #bbb;border-radius:8px;background:var(--bg-surface,#fff)'; h.innerHTML = Penumbra.journalInlineNotes.html('100245', 'Notes') + Penumbra.journalInlineNotes.html('100999', 'Notes'); document.body.appendChild(h); });
      [].forEach.call(document.querySelectorAll('.journal-rownote-act'), function (a) { a.style.opacity = 1; }); await wait(40); var b = document.querySelector('#pnbCardDetails .journal-rownote-inline:last-child .journal-rownote-addbtn'); if (b && Q.get('compose')) { b.click(); await wait(60); }
    },
    chartbtn: async function () {
      var h = document.createElement('div'); h.id = 'reportSnippetOutput'; h.innerHTML = [0, 1, 2].map(function (i) { return '<div class="penumbra-chart-filter-wrapper" style="position:relative;width:260px;height:80px;margin:20px;background:var(--bg-surface,#fff)"><button type="button" class="journal-chartwhole-btn' + (i ? ' has-notes' : '') + (i === 2 ? ' is-open' : '') + '" data-count="' + (i ? '2' : '') + '"><svg viewBox="0 0 24 24"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg></button></div>'; }).join(''); document.body.appendChild(h); await wait(30);
    }
  });
})();
