//FIXTURE-BEGIN
    // (2026-12-28, dateopts) a date column's options: its earliest and latest day, its quick picks
    if (/^date_do/.test(S)) {
      st.viewOptions.journalFields.forEach(function (f) { if (f.key === 'due' && S !== 'date_doedit') { f.min = 'TODAY'; f.max = 'TODAY+30'; f.picks = ['yesterday', 'today', 'days30', 'days60', 'eonm']; } });
      st.reportSnippet = '';
    }
//FIXTURE-END
  var DO_PHP = window.__DO_PHP || {};   // what the server reads each phrase as: t_dateopts.py puts it here
  function doDef() { return (window._penumbraJournalFields || []).filter(function (f) { return f.key === 'due'; })[0]; }
  function doI(n) { return window.moment().startOf('day').add(n, 'days').format('YYYY-MM-DD'); }
  function doPosts() { return (window.__J.fieldPosts || []).length; }
  function doOff(act) { var a = actItem(act); return a ? a.getAttribute('aria-disabled') === 'true' : null; }
  // the cell's menu, the date box, the heading's menu, under limits TODAY .. TODAY+30 and five quick picks
  S.date_docell = async function () {
    var c = dCell(K[1]), n0 = doPosts(), eonm = window.moment().add(1, 'month').endOf('month').format('YYYY-MM-DD');
    clickEl(c); await until(function () { return !!actItem('date-pick'); }, 3000);
    var acts = Array.prototype.map.call(document.querySelectorAll('.pnb-hm .pnb-hm-item'), function (x) { return x.querySelector('.pnb-hm-label').textContent.trim(); });
    rec('D-list', acts.join('|') === 'Yesterday|Today|In 30 days|In 60 days|End of next month|Pick a date\u2026|Clear', acts.join('|'));
    rec('D-off', doOff('date-yesterday') && !doOff('date-today') && !doOff('date-days30') && doOff('date-days60') && doOff('date-eonm') === (eonm > doI(30)), 'eonm ' + eonm + ' ' + doOff('date-eonm'));
    var y = actItem('date-yesterday');
    rec('D-why', /before the earliest day Due takes, /.test(y.getAttribute('title') || y.textContent), y.outerHTML.slice(0, 400));
    clickEl(y); await sleep(200);
    rec('D-offclick', doPosts() === n0, doPosts() + '');
    if (!actItem('date-days30')) { clickEl(dCell(K[1])); await until(function () { return !!actItem('date-days30'); }, 3000); }
    clickEl(actItem('date-days30')); await until(function () { return doPosts() > n0; }, 3000);
    rec('D-pick', lastPost().value === doI(30) && lastPost().row_key === K[1], JSON.stringify(lastPost()));
    closeMenu(); await sleep(100);
    window.Penumbra.fields.openDateBox('due', K[5], dCell(K[5])); await until(function () { return !!box(); }, 2000);
    var save = box().querySelector('.pnb-datebox-save');
    rec('D-hint', document.getElementById('pnbDateBoxHint').textContent.indexOf('Due takes days from ' + window.moment(doI(0)).format('MMM D, YYYY') + ' to ' + window.moment(doI(30)).format('MMM D, YYYY') + '.') === 0, document.getElementById('pnbDateBoxHint').textContent.slice(0, 90));
    typeBox('TODAY+31'); await sleep(50); var n1 = doPosts();
    rec('D-over', save.disabled && / is after the latest day Due takes, /.test(boxSays()) && document.querySelector('.pnb-datebox-says').classList.contains('is-bad'), boxSays());
    keyEl(boxIn(), 'Enter'); await sleep(200);
    rec('D-enter', !!box() && doPosts() === n1, 'box ' + !!box());
    typeBox('yesterday'); await sleep(50);
    rec('D-under', save.disabled && / is before the earliest day Due takes, /.test(boxSays()), boxSays());
    var $in = $(boxIn());
    rec('D-cal', window.moment($in.datepicker('option', 'minDate')).format('YYYY-MM-DD') === doI(0) && window.moment($in.datepicker('option', 'maxDate')).format('YYYY-MM-DD') === doI(30), String($in.datepicker('option', 'minDate')));
    typeBox('TODAY+30'); await sleep(50);
    rec('D-edge', !save.disabled && !document.querySelector('.pnb-datebox-says').classList.contains('is-bad'), boxSays());
    keyEl(boxIn(), 'Enter'); await until(function () { return doPosts() > n1; }, 3000);
    rec('D-save', lastPost().value === doI(30), JSON.stringify(lastPost()));
    // a day from before the limits stays, and Save on it as it is does nothing
    await sleep(200); var n2 = doPosts();
    rec('D-stays', dCell(K[3]).textContent.trim() === doI(-3), dCell(K[3]).textContent);
    window.Penumbra.fields.openDateBox('due', K[3], dCell(K[3])); await until(function () { return !!box(); }, 2000); await sleep(60);
    rec('D-held', !box().querySelector('.pnb-datebox-save').disabled && /3 days ago/.test(boxSays()), boxSays());
    keyEl(boxIn(), 'Enter'); await sleep(250);
    rec('D-heldsave', !box() && doPosts() === n2, doPosts() - n2 + ' posts');
    // the heading's
    var hi = window.Penumbra.fields.headerItem(document.querySelector('#tableHeader th[data-column="' + DSENT + '"]')).items();
    rec('D-bulk', hi.map(function (x) { return x === '-' ? '-' : x.act + (x.disabled ? '!' : ''); }).join() === 'bulk-yesterday!,bulk-today,bulk-days30,bulk-days60!,bulk-eonm' + (eonm > doI(30) ? '!' : '') + ',bulk-pick,-,bulk-clear', JSON.stringify(hi.map(function (x) { return x.act; })));
  };
  // the editor: the Options button, the two limits, the quick picks, what a save writes and a load reads
  S.date_doedit = async function () {
    if (window.Penumbra.syncJournalRowConfigUI) window.Penumbra.syncJournalRowConfigUI();
    await sleep(200);
    var D = function () { return document.querySelector('#journalFieldList .journal-field-def[data-key="due"]'); }, q = function (s) { return D().querySelector(s); };
    var stat = function () { return document.getElementById('journalFieldStatus').textContent; }, out = function () { return JR.buildStateObject().viewOptions.journalFields.filter(function (f) { return f.key === 'due'; })[0]; };
    var cm = document.querySelector('.CodeMirror');
    if (cm && cm.CodeMirror) cm.CodeMirror.setValue('SELECT * FROM JR_FIXTURE'); else $('#sqlQuery').val('SELECT * FROM JR_FIXTURE');
    var was = JSON.stringify(out()), more = q('.journal-field-def-more');
    rec('E-none', !/min|max|picks/.test(was), was);
    rec('E-button', !!more && more.textContent === 'Options' && more.getAttribute('aria-label') === 'Options of Due' && more.getAttribute('aria-expanded') === 'false' && !!document.getElementById(more.getAttribute('aria-controls')), more ? more.outerHTML : 'none');
    clickEl(more); await sleep(100);
    var on = Array.prototype.filter.call(D().querySelectorAll('.journal-date-pick'), function (x) { return x.checked; }).map(function (x) { return x.value; }).join();
    rec('E-picks', D().classList.contains('is-open') && on === 'today,tomorrow,week' && D().querySelectorAll('.journal-date-pick').length === 12, on);
    var set = async function (which, v) { var i = q('.journal-date-limit[data-limit="' + which + '"]'); i.focus(); i.value = v; $(i).trigger('input'); var live = i.parentNode.querySelector('.journal-date-says').textContent; $(i).trigger('change'); await sleep(80); return live; };
    var l1 = await set('min', 'today');
    rec('E-min', doDef().min === 'TODAY' && l1 === 'Today that is ' + dLong(doI(0)) && /1 row holds a day outside the limits: it stays\./.test(stat()) && /from TODAY/.test(q('.jrc-facts').textContent), [doDef().min, l1, stat(), q('.jrc-facts').textContent].join(' | '));
    var l2 = await set('max', 'yesterday');
    rec('E-crossed', doDef().max === undefined && /That is before the earliest day/.test(l2) && q('[data-limit="max"]').value === 'yesterday' && q('[data-limit="max"]').getAttribute('aria-invalid') === 'true' && /is unchanged/.test(stat()), l2 + ' | ' + stat());
    var l3 = await set('max', 'banana');
    rec('E-bad', doDef().max === undefined && l3 === 'That is not a date.', l3);
    await set('max', 'TODAY + 90');
    rec('E-max', doDef().max === 'TODAY+90' && q('[data-limit="max"]').value === 'TODAY+90' && !q('[data-limit="max"]').hasAttribute('aria-invalid') && /from TODAY to TODAY\+90/.test(q('.jrc-facts').textContent), JSON.stringify(doDef()));
    await set('max', '12/31/2099');
    rec('E-fixed', doDef().max === '2099-12-31' && /to Dec 31, 2099/.test(q('.jrc-facts').textContent) && !/moves with/.test(stat()), JSON.stringify(doDef()) + stat());
    // a day refused only for the other limit is taken as soon as that one allows it; one still refused keeps its reason
    var keep = JSON.stringify(doDef()); await set('min', '2026-01-01'); await set('max', '2026-12-31'); await set('min', '2027-01-01');
    rec('E-order', doDef().min === '2026-01-01' && /after the latest day/.test(q('[data-limit="min"]').parentNode.querySelector('.journal-date-says').textContent), JSON.stringify(doDef()));
    await set('max', '2026-12-30'); rec('E-order-still', doDef().min === '2026-01-01' && q('[data-limit="min"]').getAttribute('aria-invalid') === 'true', JSON.stringify(doDef()));
    await set('max', '2027-12-31'); rec('E-order-both', doDef().min === '2027-01-01' && doDef().max === '2027-12-31' && !q('[data-limit="min"]').hasAttribute('aria-invalid') && /earliest day you typed, Jan 1, 2027, is taken too/.test(stat()), JSON.stringify(doDef()) + stat());
    await set('min', 'first day of fiscal year'); rec('E-fiscal', doDef().min === 'first day of fiscal year', JSON.stringify(doDef()));
    await set('min', 'TODAY'); await set('max', '12/31/2099'); rec('E-order-end', JSON.stringify(doDef()) === keep, JSON.stringify(doDef()) + ' was ' + keep);
    clickEl(q('.journal-date-pick[value="days30"]')); await sleep(80);
    clickEl(q('.journal-date-pick[value="tomorrow"]')); await sleep(80);
    rec('E-pickset', doDef().picks.join() === 'today,week,days30' && /offers Today, In a week, In 30 days and Pick a date now/.test(stat()), JSON.stringify(doDef().picks) + stat());
    var o = out();
    rec('E-save', JSON.stringify([o.min, o.max, o.picks]) === '["TODAY","2099-12-31",["today","week","days30"]]', JSON.stringify(o));
    rec('E-read', JSON.stringify(JR.penumbraCleanJournalFields([o], [])[0]) === JSON.stringify(JR.penumbraCleanJournalFields([JSON.parse(JSON.stringify(o))], [])[0]) && JR.penumbraCleanJournalFields([o], [])[0].max === '2099-12-31', '');
    // removed and put back: with its options
    clickEl(q('.journal-field-def-remove')); await sleep(150); clickEl(document.querySelector('.journal-field-undo')); await sleep(150);
    rec('E-undo', JSON.stringify(out()) === JSON.stringify(o), JSON.stringify(out()));
    // a rename keeps them too
    var nm = q('.journal-field-def-label'); nm.value = 'Deadline 2'; $(nm).trigger('change'); await sleep(80); nm.value = 'Due'; $(nm).trigger('change'); await sleep(80);
    rec('E-rename', doDef().max === '2099-12-31' && doDef().picks.length === 3, JSON.stringify(doDef()));
    clickEl(q('.journal-date-pick[value="days30"]')); clickEl(q('.journal-date-pick[value="tomorrow"]')); await sleep(80);
    rec('E-std', doDef().picks === undefined, 'the usual three are not written: ' + JSON.stringify(doDef().picks));
    ['today', 'tomorrow', 'week'].forEach(function (v) { clickEl(q('.journal-date-pick[value="' + v + '"]')); }); await sleep(80);
    clickEl(dCell(K[1])); await until(function () { return !!actItem('date-pick'); }, 3000);
    rec('E-nopicks', JSON.stringify(out().picks) === '[]' && !actItem('date-today') && !!actItem('date-pick'), JSON.stringify(out().picks)); closeMenu();
    ['today', 'tomorrow', 'week'].forEach(function (v) { clickEl(q('.journal-date-pick[value="' + v + '"]')); });
    await set('min', ''); await set('max', '');
    rec('E-back', JSON.stringify(out()).replace(/,"oldLabels":\[[^\]]*\]/, '') === was.replace(/,"oldLabels":\[[^\]]*\]/, ''), JSON.stringify(out()) + ' was ' + was);
    var C = JR.penumbraCleanJournalFields([{ key: 'a', type: 'date', label: 'A', min: 5, max: ['x'], picks: 'today' }, { key: 'b', type: 'date', label: 'B', min: '  TODAY  ', picks: ['today', 'today', '<b>', 7, 'later1'] }], []);
    rec('E-clean', JSON.stringify(C) === '[{"key":"a","type":"date","label":"A"},{"key":"b","type":"date","label":"B","min":"TODAY","picks":["today","later1"]}]', JSON.stringify(C));
  };
  // every phrase as the server reads it (out/parity_php.json, made on the same day)
  S.date_dosame = async function () {
    var bad = [], R = window.Penumbra.journalHost.resolveDate, I = window.Penumbra.fields._internals;
    Object.keys(DO_PHP).forEach(function (p) { var a = R(p), b = DO_PHP[p]; if (b && b > '2100-12-31') b = null; if (a !== b) bad.push(p + ': page ' + a + ', server ' + b); });
    rec('P-same', Object.keys(DO_PHP).length > 30 && bad.length === 0, bad.join('; '));
    // what the editor keeps as a phrase is a phrase that moves; the rest is kept as its day
    var roll = Object.keys(DO_PHP).filter(function (p) { return R(p) && !I.isRolling(p); });
    rec('P-rolls', roll.every(function (p) { return /^\d{4}-\d\d-\d\d$/.test(p); }), roll.join());
    rec('P-picks', I.dayPicks.every(function (q) { return /^\d{4}-\d\d-\d\d$/.test(I.pickDay(q) || ''); }), I.dayPicks.map(function (q) { return q.id + '=' + I.pickDay(q); }).join());
  };
