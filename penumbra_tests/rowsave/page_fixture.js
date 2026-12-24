// rowsave, the page half: the report each scenario runs on. Loaded after the harness's own fixture, before jQuery and main.js.
(function () {
  var S = window.__SCN;
  var LINK = '@@HTML<a href="#" data-replace="plugins/forms/test_received.php">Mark received</a>';
  var cols = ['ID', 'LAST_NAME', 'FIRST_NAME', 'UNIT_ID', 'START_DATE', 'ANIMAL_CONTACT', 'COMMENTS', 'ACF'];
  // as query.php answers: text escaped, @@HTML cells as they are
  var data = [
    ['101', 'Adams', 'Ruth', 'Biology', '2026-01-12', 'Y', 'First visit', LINK],
    ['102', 'Baker', 'Tom', 'Chemistry', '2026-03-02', 'N', '', LINK],
    ['103', 'O&#039;Brien', 'Kit', 'Biology', '2026-05-20', 'Y', 'R&amp;D &lt;lab&gt;', '@@HTML<b>Due</b> <a href="#" data-replace="plugins/forms/test_received.php">Mark received</a> <i>today</i>'],
    ['104', 'Diaz', 'Ana', 'Biology', '2026-06-15', 'N', null, 'Received 12/01/2026'],
    ['105', 'Evans', 'Lee', 'Chemistry', '2026-07-08', 'Y', 'Old kind', '@@HTML<a href="#" data-replace="plugins/old_lookup.php?id=105">Look up</a>'],
    ['106', 'Ford', 'Max', 'Biology', '2026-08-30', 'N', '', LINK]
  ];
  var rows = data.map(function (r) { var o = {}; cols.forEach(function (c, i) { o[c] = r[i]; }); return o; });
  var FIELDS = [
    { key: 'unit', type: 'pick', label: 'Unit ID', options: [{ id: 'o1', label: 'Biology' }, { id: 'o2', label: 'Chemistry' }, { id: 'o3', label: 'Old lab', retired: true }] },
    { key: 'due', type: 'date', label: 'Due' },
    { key: 'sup', type: 'lookup', label: 'Supervisor', source: 'PS_NAMES.NAME:EMPLID', strict: true },
    { key: 'ref', type: 'lookup', label: 'Referred by', source: 'PS_NAMES.NAME:EMPLID', strict: false }
  ];
  var PERSON = [{ name: 'LAST_NAME', as: 'text' }, { name: 'FIRST_NAME', as: 'text' }, { name: 'UNIT_ID', as: 'field:unit' }, { name: 'START_DATE', as: 'date' },
                { name: 'ANIMAL_CONTACT', as: 'yesno' }, { name: 'COMMENTS', as: 'text' }];
  var add = { id: 's1', use: 'add', label: 'New person', script: 'test_add.php', who: 'view', columns: PERSON };
  var link = { id: 's2', use: 'link', label: 'Mark received', script: 'test_received.php', who: 'view' };
  var look = { id: 's3', use: 'add', label: 'Visit <b>', script: 'visit.php', who: 'view', columns: [{ name: 'LAST_NAME', as: 'text' }, { name: 'FIRST_NAME', as: 'field:sup' }, { name: 'UNIT_ID', as: 'field:ref' }, { name: 'COMMENTS', as: 'toggle:seen' }] };
  var scripts = [add, link];
  if (/^(lookup|two|addlink|shotlook)/.test(S)) scripts = [add, link, look];
  if (/^(setadd|setown|noscripts)/.test(S)) scripts = [];
  if (S === 'who') scripts = [Object.assign({}, add, { id: 's1', label: 'All', who: 'view' }), Object.assign({}, add, { id: 's4', label: 'Mine', who: 'list', people: ['harness'] }),
    Object.assign({}, add, { id: 's5', label: 'Theirs', who: 'list', people: ['someone'] }), Object.assign({}, add, { id: 's6', label: 'Editors', who: 'edit' }), Object.assign({}, add, { id: 's7', label: 'No columns', columns: [] })];
  var vo = { journalEnabled: true, journalKeyColumns: ['ID'], journalToggles: [{ key: 'seen', label: 'Seen' }], journalFields: FIELDS };
  // OCC's people, for the end-to-end run on its tables and for the pictures: the two scripts that ship, on a report without
  // the birth date the form asks for. OCC_ID says who a row stands for; readers do not see it.
  var OCC = /^(e2eocc|shot)/.test(S);
  if (OCC) {
    var MARK = '@@HTML<a href="#" data-replace="plugins/forms/occ_acf_received.php">Mark received</a>';
    cols = ['OCC_ID', 'LAST_NAME', 'FIRST_NAME', 'PERSONNEL_ID', 'UNIT', 'SUPERVISOR', 'ACF_COMMENTS', 'ACF'];
    rows = [['11', 'Adams', 'Ruth', '000111222', 'Animal Science', 'Pat Lead', 'On file', 'Received 02/03/2025'], ['12', 'Baker', 'Tom', '000004455', 'Chemistry', '', '', MARK],
            ['13', 'Garc\u00eda', 'Ana', '', '', '', 'Asked twice', MARK], ['14', 'Ortiz', 'Lee', '', 'Applied Ecology', '', '', MARK]].map(function (r) { var o = {}; cols.forEach(function (c, i) { o[c] = r[i]; }); return o; });
    scripts = [{ id: 's1', use: 'add', label: 'New person', script: 'occ_add_person.php', who: 'view', columns: [['LAST_NAME', 'text'], ['FIRST_NAME', 'text'], ['PERSONNEL_ID', 'text'], ['BIRTH_DATE', 'date'],
      ['UNIT', 'text'], ['SUPERVISOR', 'text'], ['ACF_RECEIVED_ON', 'date'], ['ACF_COMMENTS', 'text']].map(function (c) { return { name: c[0], as: c[1] }; }) },
      { id: 's2', use: 'link', label: 'Mark received', script: 'occ_acf_received.php', who: 'view' }];
    vo.journalKeyColumns = ['OCC_ID']; vo.journalToggles = []; vo.journalFields = [];
  }
  if (scripts.length) vo.saveScripts = scripts;
  if (/^(readerclosed|e2e)/.test(S)) vo.hideAddRows = true;
  var st = {
    name: 'people', query: 'SELECT * FROM PENUMBRA_FORM_TEST', reportTitle: 'People to enroll', theme: 'theme-default', density: 'standard',
    visibleColumns: ['#', 0, 1, 2, 3, 4, 5, 6, 7], columnOrder: [0, 1, 2, 3, 4, 5, 6, 7], sortCriteria: [], noLimit: true, rowExpandDefault: false,
    resolverLinksDefault: true, rowsPerPage: 'all', reportSnippet: '', viewOptions: vo
  };
  if (OCC) { st.name = 'occ'; st.query = 'SELECT * FROM OCC_PEOPLE'; st.reportTitle = 'OCC people'; st.visibleColumns = ['#', 1, 2, 3, 4, 5, 6, 7]; }
  if (S === 'prompted') st.query = 'SELECT * FROM PENUMBRA_FORM_TEST WHERE UNIT_ID <> [PROMPT;name=unit_out;message=Leave out which unit?]';
  if (S === 'link') st.visibleColumns = ['#', 0, 1, 2, 3, 4, 5, 7];                // COMMENTS hidden: the script gets it all the same
  if (/^linkgroup/.test(S)) { st.groupBy = 'UNIT_ID'; st.groupStartDepth = 3; }
  // the theme list index.php prints (themes_config.php), as far as these pages use it: without it no theme counts as dark
  window.PENUMBRA_THEMES = { 'theme-default': { id: 'theme-default', label: 'Default Light', isDark: false }, 'theme-dark-blue': { id: 'theme-dark-blue', label: 'Cyanotype', isDark: true } };
  if (/^(?:shot|look)dark/.test(S)) st.theme = 'theme-dark-blue';
  window.__STORED = st;
  var v = window.penumbra_vars;
  v.preloadedState = st;
  v.reportVersion = { id: OCC ? 'occ' : 'people', at: '2026-12-23 10:00:00.000000' };
  v.saveScriptFiles = ['occ_person.php', 'test_add.php', 'test_received.php'];
  if (S === 'setown') {   // two scripts that name their columns, one that does not
    v.saveScriptFiles = ['own_a.php', 'own_b.php', 'plain.php'];
    v.saveScriptColumns = { 'own_a.php': [{ name: 'LAST_NAME', as: 'text', note: '' }, { name: 'BORN', as: 'date', note: 'tells <i>two</i> people apart' }, { name: 'UNIT_ID', as: 'text', note: '' }, { name: 'OK', as: 'yesno', note: '' }, { name: 'REMARK', as: 'text', note: '' }],
      'own_b.php': [{ name: 'REMARK', as: 'date', note: '' }, { name: 'LAST_NAME', as: 'text', note: '' }], 'plain.php': [] };
  }
  if (OCC) { v.saveScriptFiles = ['occ_acf_received.php', 'occ_add_person.php']; v.saveScriptColumns = { 'occ_add_person.php': window.__OCC_COLUMNS, 'occ_acf_received.php': [] }; }
  if (/^(editor|setread)/.test(S)) { v.isGlobalAdmin = false; v.saveScriptFiles = null; }
  if (/^(reader|who|lookup|e2e|shotreader|shotlook)/.test(S)) { v.isGlobalAdmin = false; v.isAdmin = false; v.canEditReport = false; v.saveScriptFiles = null; }
  window.__queryResponse = { data: rows };
  window.__COLS = cols;
  window.__E2E = /^e2e/.test(S);
  if (window.__E2E) document.cookie = 'testuser=viewer1; path=/';

  // ---- the requests: a save script's is real (the server answers what __answer says), a lookup's and the old link's are made up
  window.__calls = []; window.__runs = []; window.__looks = []; window.__gets = [];
  window.__answer = function () { return { body: '{"status":"success","message":"Saved","id":7790}' }; };
  window.__people = [{ value: '900', label: 'Smith, Jo' }, { value: '901', label: 'Smith, Al' }, { value: '902', label: 'Smithers, Bo' }, { value: '903', label: 'Smith, Al' }];
  function b64(s) { return btoa(unescape(encodeURIComponent(s))); }
  window.__myAjax = function (real, opts, url) {
    var $ = window.jQuery, d, p, t;
    if (/^(?:\.?\/)?plugins\/forms\//.test(url)) {
      var body = JSON.parse(opts.data);
      window.__calls.push({ url: url, type: opts.type, body: body, at: performance.now() });
      if (window.__E2E) return real.call($, opts);
      var say = window.__answer(body, window.__calls.length - 1) || {};
      return real.call($, $.extend({}, opts, { headers: { 'X-Test-Reply': b64(JSON.stringify(say)) } }));
    }
    if (/(?:^|\/)query\.php/.test(url)) window.__runs.push(typeof opts.data === 'string' ? opts.data : JSON.stringify(opts.data || null));   // seen, not answered here
    if (/get_autofill_values\.php/.test(url)) {
      window.__looks.push(opts.data);
      d = $.Deferred();
      t = setTimeout(function () {
        var a = window.__lookAnswer ? window.__lookAnswer(opts.data) : null, term = String(opts.data.term).toLowerCase();
        if (a && a.fail) d.reject({ status: a.fail, responseJSON: a.json, responseText: JSON.stringify(a.json || '') }, 'error');
        else d.resolve(window.__people.filter(function (x) { return x.label.toLowerCase().indexOf(term) !== -1; }));
      }, 20);
      p = d.promise(); p.abort = function () { clearTimeout(t); d.reject({ status: 0, statusText: 'abort' }, 'abort'); };
      return p;
    }
    if (/plugins\/old_lookup\.php/.test(url)) {
      window.__gets.push({ url: url, type: opts.type });
      setTimeout(function () { opts.success({ status: 'success', message: 'Smith' }); }, 20);
      return $.Deferred().promise();
    }
    if (window.__E2E && /query\.php/.test(url) && !opts.__fetched) {
      d = $.Deferred();
      real.call($, { url: 'query.php?report=' + st.name, type: 'GET', dataType: 'json' }).then(function (j) { window.__queryResponse = j; opts.__fetched = true; $.ajax(opts).then(d.resolve, d.reject); }, function (x) { window.__errors.push('e2e query: ' + x.status + ' ' + x.responseText); });
      p = d.promise(); p.abort = function () {};
      return p;
    }
    return null;
  };
})();
