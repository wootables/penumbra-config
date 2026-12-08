// Recipients and Make this recurring (run by part_recip.py). Each check pushes { name, ok, info }.
(async function () {
    const R = [];
    function ok(name, cond, info) { R.push({ name: name, ok: !!cond, info: typeof info === 'string' ? info : JSON.stringify(info) }); }
    const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    const ev = window.__T.ev;
    const $in = $('#emailInputReal');
    const live = function () { return (document.getElementById('emailRecipLive') || {}).textContent; };
    const chips = function () { return $('#emailRecipientContainer .email-capsule').map(function () { return this.getAttribute('data-email'); }).get(); };
    const chip = function (a) { return $('#emailRecipientContainer .email-capsule').filter(function () { return this.getAttribute('data-email') === a; }); };
    const warn = function () { const w = $('#emailWarnings'); return w.is(':visible') ? w.text() : ''; };
    const lookups = function (uid) { return window.__ajaxLog.filter(function (c) { return c.who && c.who.indexOf(uid + '@ncsu.edu') !== -1; }).length; };   // requests that asked about them
    const typeEnter = function (v) { $in.val(v).trigger($.Event('keydown', { key: 'Enter' })); };

    // ---- the directory, stubbed: $.ajax answers get_email_recipients.php, then fires ajaxSuccess. A search takes its people from DIR,
    // a list of addresses (POST who=) finds them by Unity ID or address, as the endpoint does
    const P = function (value, name, username, dept, title, active, o) { return Object.assign({ value: value, name: name, fname: name.split(' ')[0], lname: name.split(' ').slice(1).join(' '), username: username, dept: dept, title: title, active: active, kind: '' }, o || {}); };
    const jane = P('jane_doe@ncsu.edu', 'Jane Doe', 'jdoe', 'Office of Research & Innovation', 'Research Analyst <b>II</b>', 1, { ouc: '060401' });
    const bob = P('bob@ncsu.edu', 'Bob Smith', 'bob', 'Physics', 'Professor', 0, { kind: 'person' });
    const DIR = { jan: [jane, P('cals_preaward@ncsu.edu', 'CALS Preaward', 'cals_preaward', 'CALS', '', 1, { kind: 'group' }), bob] };
    const ALL = DIR.jan.concat([P('kim.park@ncsu.edu', 'Kim Park', 'kpark', 'Statistics', 'Analyst', 1, { ouc: '140201' }), P('kparker@ncsu.edu', 'Kay Parker', 'kparker', 'History', 'Dean', 1),
        P('newid@ncsu.edu', 'New Person', 'newid', 'Music', 'Lecturer', 1), P('zed@ncsu.edu', 'Zed Inactive', 'zed', 'History', 'Lecturer', 0)]);
    $.ajax = function (o) {
        const who = o.type === 'POST' ? String(o.data.who).split(',') : null;
        window.__ajaxLog.push({ url: o.url, term: o.data && o.data.term, who: who });
        const ids = (who || []).map(function (a) { return a.replace(/(\+.*)?@ncsu\.edu$/, ''); });
        const ans = who ? { ok: true, people: ALL.filter(function (p) { return ids.indexOf(p.username) !== -1 || ids.indexOf(p.value.replace('@ncsu.edu', '')) !== -1; }) } : DIR[o.data.term] || [];
        setTimeout(function () {
            if (window.__ajaxFail) { if (o.error) o.error({ status: 500 }, 'error'); return; }
            if (o.success) o.success(ans);
            $(document).trigger('ajaxSuccess', [{}, { url: o.url }, ans]);
        }, 20);
        return { done: function () { return this; }, fail: function () { return this; } };
    };
    $('#emailTableBtn').on('click', function () { $('#emailLightbox').css('display', 'flex').show(); });
    $('#toggleAdminViewBtn').on('click', function () { $('#admWrapper').show(); });
    $('a[href="#scheduler-tab"]').on('click', function (e) { e.preventDefault(); window.__tab = (window.__tab || 0) + 1; });

    // ---- R3: markup
    const lab = document.querySelector('#emailLightbox label[for="emailInputReal"]');
    const reg = document.getElementById('emailRecipLive'), wbox = document.getElementById('emailWarnings');
    ok('markup: To labels the box, whose name starts with To', lab && lab.textContent.trim() === 'To:' && /^To/.test($in.attr('aria-label')) && !document.querySelector('label[for="emailRecipient"]'), [lab && lab.textContent, $in.attr('aria-label')]);
    ok('markup: polite live region in the dialog\'s form', reg && reg.getAttribute('role') === 'status' && reg.getAttribute('aria-live') === 'polite' && reg.classList.contains('sr-only') && !!reg.closest('form'), reg && reg.outerHTML);
    ok('markup: notices are a named region, not live', wbox && wbox.getAttribute('role') === 'region' && !!wbox.getAttribute('aria-label') && !wbox.hasAttribute('aria-live'), wbox && wbox.outerHTML.slice(0, 120));

    // ---- open: your own chip is silent; the link shows
    $('#emailTableBtn').trigger('click');
    ev('addEmailCapsule')('jsmith@ncsu.edu', null);
    ev('initEmailAutocomplete')();
    await sleep(250);
    const link = document.getElementById('emailMakeRecurring');
    ok('open: your own chip is not announced, carries your department, no flag', live() === '' && /Department: Research Admin/.test(chip('jsmith@ncsu.edu').attr('title')) && !chip('jsmith@ncsu.edu').attr('data-pnb-flag'), [live(), chip('jsmith@ncsu.edu').attr('title')]);
    ok('R4: the link shows for a report you can schedule', link && link.style.display !== 'none' && !!link.title, link && link.outerHTML);
    penumbra_vars.canScheduleReport = false; $('#emailTableBtn').trigger('click');
    const hidden1 = link.style.display === 'none';
    penumbra_vars.canScheduleReport = true; window.__asof = true; $('#emailTableBtn').trigger('click');
    const hidden2 = link.style.display === 'none';
    window.__asof = false; const USP = window.URLSearchParams; window.URLSearchParams = function () { return { get: function () { return null; } }; };
    $('#emailTableBtn').trigger('click'); const hidden3 = link.style.display === 'none'; window.URLSearchParams = USP;
    $('#emailTableBtn').trigger('click');
    ok('R4: hidden when you cannot schedule, on an earlier version, and with no saved report', hidden1 && hidden2 && hidden3 && link.style.display !== 'none', [hidden1, hidden2, hidden3]);

    // ---- R1: the suggestion list
    $in.val('jan').trigger('focus').autocomplete('search', 'jan');
    await sleep(400);
    const $m = $('.ui-autocomplete.pnb-people-list'), $li = $m.children('li');
    const rowOf = function (i) { const li = $li.get(i); return { said: li && li.getAttribute('aria-label'), kids: li ? li.children.length : 0, meta: $(li).find('.pnb-person-more').text(), tag: $(li).find('.pnb-person-off').text(), tagTitle: $(li).find('.pnb-person-off').attr('title'), bold: $(li).find('b').length }; };
    const r0 = rowOf(0), r1 = rowOf(1), r2 = rowOf(2);
    ok('list: one menu item per <li>, in the endpoint\'s order (active first)', $m.is(':visible') && $li.length === 3 && r0.kids === 1 && r1.kids === 1 && $li.find('.pnb-person-id').map(function () { return $(this).text(); }).get().join() === 'jane_doe@ncsu.edu,cals_preaward@ncsu.edu,bob@ncsu.edu', [$li.length, r0, r1, r2]);
    ok('list: department and title on the second line, escaped', r0.meta === 'Office of Research & Innovation · Research Analyst <b>II</b>' && r0.bold === 0, r0);
    ok('list: a group account says what it is; a person does not', r1.meta === 'Group account · CALS' && !/account/.test(r0.meta) && r1.tag === '', [r0.meta, r1.meta]);
    ok('list: an inactive person is marked, with why', r2.tag === 'inactive' && r2.tagTitle === 'This account is inactive: mail may not reach them' && r0.tag === '', r2);
    ok('list: what the widget says names the person, the address, inactive, department and title',
        r0.said === 'Jane Doe, jane_doe@ncsu.edu, Office of Research & Innovation, Research Analyst <b>II</b>' && r1.said === 'CALS Preaward, cals_preaward@ncsu.edu, Group account, CALS' && r2.said === 'Bob Smith, bob@ncsu.edu, inactive, Physics, Professor', [r0.said, r1.said, r2.said]);
    $in.trigger($.Event('keydown', { keyCode: $.ui.keyCode.DOWN, key: 'ArrowDown' }));
    await sleep(200);
    const widgetSays = $('.ui-helper-hidden-accessible').text();
    ok('list: the arrow key announces that text (the widget\'s own region)', /Jane Doe, jane_doe@ncsu\.edu, Office of Research/.test(widgetSays), widgetSays);

    // ---- R3: a pick is announced, never flagged
    const before = window.__ajaxLog.length;
    $li.eq(0).find('.ui-menu-item-wrapper').trigger('click');
    await sleep(400);
    const $jane = chip('jane_doe@ncsu.edu');
    ok('pick: the chip shows the name, its tooltip the address, department and title', $jane.length === 1 && $jane.attr('data-name') === 'Jane Doe' && /^Jane Doe <jane_doe@ncsu\.edu>\nDepartment: Office of Research & Innovation\nJob title: Research Analyst <b>II<\/b>$/.test($jane.attr('title')), $jane.attr('title'));
    ok('pick: announced, no flag, no lookup of its own', live() === 'Added Jane Doe. 2 recipients.' && !$jane.attr('data-pnb-flag') && window.__ajaxLog.length === before, [live(), window.__ajaxLog.length - before]);
    ok('chip: the x says who it removes', $jane.find('.remove-email').attr('aria-label') === 'Remove Jane Doe' && chip('jsmith@ncsu.edu').find('.remove-email').attr('aria-label') === 'Remove Jan Smith', $jane.find('.remove-email').attr('aria-label'));

    // ---- R2: a typed slip
    typeEnter('jdoe@ncsu.ed');
    await sleep(300);
    const $typo = chip('jdoe@ncsu.ed'), $rm = $typo.find('.remove-email'), sr = document.getElementById($rm.attr('aria-describedby') || 'none');
    ok('typed slip: amber chip, warning sign, words for screen readers tied to its x', $typo.hasClass('is-flagged') && $typo.attr('data-pnb-flag') === 'typo' && $typo.find('.pnb-pill-ico[aria-hidden="true"]').length === 1 && sr && sr.textContent === '(may be mistyped)' && $typo[0].contains(sr), $typo.prop('outerHTML'));
    ok('typed slip: a real button offers the fix; the x stays a button', $typo.find('button.pnb-pill-fix').text() === 'Did you mean jdoe@ncsu.edu?' && $rm.is('button'), $typo.text());
    ok('typed slip: one announcement, with the count and the flag', live() === 'Added jdoe@ncsu.ed. 3 recipients. jdoe@ncsu.ed may be mistyped. Did you mean jdoe@ncsu.edu?', live());
    ok('typed slip: tooltip and the notice line', /May be mistyped\. Did you mean jdoe@ncsu\.edu\?/.test($typo.attr('title')) && warn() === '1 address may be mistyped: check the marked recipients before you send.', [$typo.attr('title'), warn()]);
    ok('typed slip: the address is still sent to as typed (information only)', $('#emailRecipient').val().indexOf('jdoe@ncsu.ed;') !== -1, $('#emailRecipient').val());
    $in.val('half a name');
    $typo.find('.pnb-pill-fix').trigger('click');
    await sleep(250);
    ok('fix: the corrected chip takes the slip\'s place, the box keeps its text and gets the focus', chips().join() === 'jsmith@ncsu.edu,jane_doe@ncsu.edu,jdoe@ncsu.edu' && $in.val() === 'half a name' && document.activeElement === $in[0], [chips(), $in.val()]);
    ok('fix: announced, the slip\'s notice gone, the hidden list right', live() === 'Replaced jdoe@ncsu.ed with jdoe@ncsu.edu.' && warn() === '' && $('#emailRecipient').val() === 'jsmith@ncsu.edu;jane_doe@ncsu.edu;jdoe@ncsu.edu;', [live(), warn(), $('#emailRecipient').val()]);
    await sleep(800);
    const $jd = chip('jdoe@ncsu.edu');
    ok('fix: someone the list already named (by Unity ID) needs no lookup; no flag, and the tooltip has the record', lookups('jdoe') === 0 && !$jd.attr('data-pnb-flag') && /^Jane Doe <jdoe@ncsu\.edu>\nDepartment: Office of Research & Innovation\n/.test($jd.attr('title')), [lookups('jdoe'), $jd.attr('title')]);
    $in.val('');
    typeEnter('kpark@ncsu.edu');
    await sleep(1000);
    const $kp = chip('kpark@ncsu.edu');
    ok('Unity ID: one lookup, found under another address, so no flag; the tooltip gets the record', lookups('kpark') === 1 && !$kp.attr('data-pnb-flag') && $kp.attr('title') === 'Kim Park <kpark@ncsu.edu>\nDepartment: Statistics\nJob title: Analyst', [lookups('kpark'), $kp.attr('title')]);

    // ---- R2: the directory
    typeEnter('nobody@ncsu.edu');
    await sleep(900);
    const $no = chip('nobody@ncsu.edu');
    ok('not found: flagged after one lookup, with the words', $no.attr('data-pnb-flag') === 'notfound' && lookups('nobody') === 1 && /Not found in the campus directory: check the spelling/.test($no.attr('title')) && !$no.find('.pnb-pill-fix').length, [$no.attr('title'), lookups('nobody')]);
    ok('not found: said and noted', live() === 'nobody@ncsu.edu was not found in the campus directory: check the spelling.' && warn() === '1 address is not in the campus directory: check the marked recipients before you send.', [live(), warn()]);
    typeEnter('bob@ncsu.edu');
    await sleep(800);
    ok('inactive, already seen in the list: flagged at once, no lookup', chip('bob@ncsu.edu').attr('data-pnb-flag') === 'inactive' && lookups('bob') === 0 && chip('bob@ncsu.edu').attr('title').split('This account is inactive').length === 2, [chip('bob@ncsu.edu').attr('title'), lookups('bob')]);
    typeEnter('zed@ncsu.edu');
    await sleep(800);
    ok('inactive, from the lookup', chip('zed@ncsu.edu').attr('data-pnb-flag') === 'inactive' && lookups('zed') === 1, lookups('zed'));
    typeEnter('a@gmail.co'); await sleep(250);
    ok('the notice counts each kind in one line', warn() === '1 address may be mistyped, 1 address is not in the campus directory and 2 accounts are inactive: check the marked recipients before you send.', warn());
    $no.find('.remove-email').trigger('click');
    await sleep(300);
    const n1 = chips().length;
    ok('x: gone, said by name, the line redrawn without it', !chip('nobody@ncsu.edu').length && live() === 'Removed nobody@ncsu.edu. ' + n1 + ' recipients.' && warn() === '1 address may be mistyped and 2 accounts are inactive: check the marked recipients before you send.' && document.activeElement === $in[0], [live(), warn()]);
    typeEnter('nobody@ncsu.edu'); await sleep(250);
    ok('the same address again: the kept answer, no new request', chip('nobody@ncsu.edu').attr('data-pnb-flag') === 'notfound' && lookups('nobody') === 1, lookups('nobody'));
    $in.val('').trigger($.Event('keydown', { key: 'Backspace' }));
    await sleep(300);
    ok('Backspace: the last chip goes, said aloud', !chip('nobody@ncsu.edu').length && live() === 'Removed nobody@ncsu.edu. ' + (n1) + ' recipients.', [live(), chips()]);
    // (emailnine) the repeats of a HELD Backspace stop at the chips, here and in the Scheduler; a fresh press takes one
    const press = function (el, rep) { el.value = ''; el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace', repeat: rep, bubbles: true, cancelable: true })); };
    typeEnter('held0@x.edu'); typeEnter('held1@x.edu'); typeEnter('held2@x.edu'); await sleep(250);
    const hd0 = chips().join();
    press($in[0], true); press($in[0], true); await sleep(250);
    const hd1 = chips().join();
    press($in[0], false); await sleep(250);
    ok('Backspace held: no chip goes; a fresh press takes the last one', hd1 === hd0 && hd0 === chips().join() + ',held2@x.edu', [hd0, hd1, chips().join()]);
    ['held0@x.edu', 'held1@x.edu', 'held2@x.edu'].forEach(function (a) { chip(a).find('.remove-email').trigger('click'); }); await sleep(250);
    const sIn = document.getElementById('schedEmailInput'), sChips = function () { return $('#schedEmailContainer .email-capsule').map(function () { return this.getAttribute('data-email') || $(this).data('email'); }).get().join(); };
    ['s1@x.edu', 's2@x.edu', 's3@x.edu'].forEach(function (a) { ev('addEmailCapsule')(a, null, '#schedEmailContainer', '#schedEmailInput'); });
    const sh0 = sChips();
    press(sIn, true); press(sIn, true); await sleep(100);
    const sh1 = sChips();
    press(sIn, false); await sleep(100);
    ok('Backspace held in the Scheduler: no recipient goes; a fresh press takes the last one', sh0 === 's1@x.edu,s2@x.edu,s3@x.edu' && sh1 === sh0 && sChips() === 's1@x.edu,s2@x.edu', [sh0, sh1, sChips()]);
    $('#schedEmailContainer .email-capsule').remove();
    window.__ajaxFail = true;
    typeEnter('quiet@ncsu.edu'); await sleep(900);
    ok('a failed lookup flags nothing and is asked again next time', !chip('quiet@ncsu.edu').attr('data-pnb-flag') && lookups('quiet') === 1, lookups('quiet'));
    window.__ajaxFail = false;
    chip('quiet@ncsu.edu').find('.remove-email').trigger('click');
    await sleep(300);
    typeEnter('zed+list@ncsu.edu'); await sleep(900);
    ok('jdoe+word@ncsu.edu is jdoe: the known record, no lookup', chip('zed+list@ncsu.edu').attr('data-pnb-flag') === 'inactive' && lookups('zed+list') === 0 && lookups('zed') === 1, [lookups('zed+list'), lookups('zed')]);
    chip('zed+list@ncsu.edu').find('.remove-email').trigger('click'); await sleep(300);
    const askedSoFar = window.__ajaxLog.length;
    $in.val('p1@x.edu; "Pat Two" <p2@y.edu>; p3@z.edu, p4@w.edu').trigger('paste');   // a box turns pasted line breaks into spaces
    await sleep(300);
    const n2 = chips().length;
    ok('a pasted list is one announcement, and outside addresses ask the directory nothing', live() === 'Added 4 addresses. ' + n2 + ' recipients.' && window.__ajaxLog.length === askedSoFar, [live(), chips()]);
    $in.val('q1@ncsu.edu q2@ncsu.edu q3@ncsu.edu').trigger('paste');
    await sleep(2000);
    ok('three pasted campus addresses: one request for all of them, each flagged', window.__ajaxLog.length === askedSoFar + 1 && lookups('q1') === 1 && lookups('q2') === 1 && lookups('q3') === 1 && ['q1', 'q2', 'q3'].every(function (u) { return chip(u + '@ncsu.edu').attr('data-pnb-flag') === 'notfound'; }), [window.__ajaxLog.slice(askedSoFar), warn()]);
    ['q1', 'q2', 'q3'].forEach(function (u) { chip(u + '@ncsu.edu').remove(); });
    ev('syncEmailHiddenInput')();

    // ---- duplicates: a fix onto an address already there
    typeEnter('jdoe@ncsu.ed'); await sleep(250);
    chip('jdoe@ncsu.ed').find('.pnb-pill-fix').trigger('click'); await sleep(300);
    ok('a fix onto someone already there just removes the slip and says why', chips().filter(function (a) { return a === 'jdoe@ncsu.edu'; }).length === 1 && !chip('jdoe@ncsu.ed').length && /jdoe@ncsu\.edu is already a recipient\.$/.test(live()), live());

    // ---- the hover card
    const overIt = async function ($c) {
        const c = $c[0];
        c.dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true, view: window }));
        await sleep(500);
        const p = document.getElementById('pnbHoverCard');
        const o = { open: !!(p && p.classList.contains('open')), text: p ? p.textContent.replace(/\s+/g, ' ') : '', rows: p ? p.querySelectorAll('.pnb-hc-vars tr').length : 0, bold: p ? p.querySelectorAll('b').length : 0 };
        ev('_pnbHoverCard').hideNow();
        return o;
    };
    const c1 = await overIt($jane);
    ok('card: an Email dialog chip opens with department and job title above its 20 variables, escaped', c1.open && /^Jane Doe <jane_doe@ncsu\.edu> ?Department: Office of Research & Innovation ?Job title: Research Analyst <b>II<\/b> ?/.test(c1.text) && c1.rows === 20 && c1.bold === 0, c1);
    const c2 = await overIt($jd);
    ok('card: a typed Unity ID address the list already named shows that record, under the address typed', c2.open && c2.rows === 20 && /^Jane Doe <jdoe@ncsu\.edu>/.test(c2.text) && /Their directory record/.test(c2.text) && /\{EMAIL\}jdoe@ncsu\.edu/.test(c2.text), c2);
    const c2b = await overIt($kp);
    ok('card: ...and so does one the lookup found', c2b.open && c2b.rows === 20 && /^Kim Park <kpark@ncsu\.edu>/.test(c2b.text) && /\{DEPT\}Statistics/.test(c2b.text), c2b);
    typeEnter('newid@ncsu.edu');
    chip('newid@ncsu.edu')[0].dispatchEvent(new MouseEvent('mouseover', { bubbles: true, cancelable: true, view: window }));
    await sleep(450);
    const early = document.getElementById('pnbHoverCard').textContent, askedEarly = lookups('newid');
    await sleep(700);
    const late = document.getElementById('pnbHoverCard').textContent;
    ev('_pnbHoverCard').hideNow();
    ok('card: open before the answer, it fills in when the answer comes', askedEarly === 0 && early.indexOf('No directory record on this page yet') !== -1 && lookups('newid') === 1 && late.indexOf('Department: Music') !== -1 && late.indexOf('{FNAME}New') !== -1, [early, late]);
    typeEnter('gone@ncsu.edu');
    chip('gone@ncsu.edu').find('.remove-email').trigger('click');
    await sleep(900);
    ok('a chip removed before its turn is not looked up', lookups('gone') === 0 && !chip('gone@ncsu.edu').length, lookups('gone'));
    const c3 = await overIt(chip('bob@ncsu.edu'));
    ok('card: a flagged chip says why', c3.open && /This account is inactive: mail may not reach them\./.test(c3.text), c3);
    const c4 = await overIt(chip('a@gmail.co'));
    ok('card: a typo chip\'s card names the fix', c4.open && /Did you mean a@gmail\.com\?/.test(c4.text), c4);
    ok('the native tooltip stays off once the card has it', !$jane[0].hasAttribute('title') && $jane[0].hasAttribute('data-pnb-title'), $jane.attr('data-pnb-title'));
    // ---- R4: make this recurring
    $('#emailRecipientContainer .email-capsule').not($jane).not($jd).not(chip('jsmith@ncsu.edu')).remove();
    ev('syncEmailHiddenInput')();
    $('#emailSubject').val('Weekly <proposals>'); $('#emailBodyPreamble').val('<p>Hello & welcome</p>');
    $('#emailInsertData').prop('checked', false); $('#emailAttachCSV').prop('checked', false); $('#emailAttachXLS').prop('checked', true); $('#emailAttachPDF').prop('checked', true);
    $('input[name="emailExcelHeaderOption"][value="include"]').prop('checked', true);
    $('#emailIncludeSnippet').prop('checked', true); $('#emailIncludeLink').prop('checked', true); $('#emailLinkAsView').prop('checked', true); $('#emailShowRecipients').prop('checked', false);
    window.__filter = 'DEPT:"Physics" <x>'; window.__setDirty(true); window.__setMine(['Hidden here', 'Column order', 'Column widths', 'Sort']); window.__promptWarn = '<span class="pw">Warning: Empty prompt</span>';
    link.click();
    const closedAtOnce = !$('#emailLightbox').is(':visible');
    await sleep(400);
    const schedChips = $('#schedEmailContainer .email-capsule').map(function () { return this.getAttribute('data-email') + '|' + this.getAttribute('data-name'); }).get();
    const note = $('#schedMsgContainer').text();
    ok('R4: the dialog closes, the Scheduler tab opens on a new EMAIL event', closedAtOnce && $('#admWrapper').is(':visible') && window.__tab === 1 && JSON.stringify(window.__osf) === '[[null,"EMAIL"]]', [closedAtOnce, window.__tab, window.__osf]);
    ok('R4: recipients with their names', schedChips.join() === 'jsmith@ncsu.edu|Jan Smith,jane_doe@ncsu.edu|Jane Doe,jdoe@ncsu.edu|', schedChips);
    ok('R4: subject, message and ticks', $('#schedSubject').val() === 'Weekly <proposals>' && $('#schedBodyPreamble').val() === '<p>Hello & welcome</p>' && !$('#schedAttachCsv').is(':checked') && $('#schedAttachXlsx').is(':checked') && $('#schedAttachPdf').is(':checked') && !$('#schedIncludeBody').is(':checked') && $('#schedIncludeSnippet').is(':checked') && $('#schedIncludeLink').is(':checked'), [$('#schedSubject').val(), $('#schedBodyPreamble').val()]);
    ok('R4: one notice after the form\'s own, naming what is not carried, escaped', $('#schedMsgContainer').is(':visible') && $('#schedMsgContainer .pw').length === 1 && /^Warning: Empty promptFilled in from your email, your filter included \(Apply Filter\)\. Pick when it runs under Schedule, then press Add New Scheduled Task: nothing is saved until you do\./.test(note) && /the Excel header data/.test(note) && /"As you see it now"/.test(note) && /separate copies/.test(note) && !/the filter/.test(note) && $('#schedSearchFilter').val() === 'DEPT:"Physics" <x>' && note.indexOf('; your unsaved changes to the report and your own view of the table: columns, sort (a scheduled email uses the report as saved).') > 0 && !/the PDF/.test(note) && $('#schedMsgContainer').find('x').length === 0, note);
    ok('R4: the schedule box has the focus', document.activeElement && document.activeElement.id === 'schedCron', document.activeElement && document.activeElement.id);
    ok('R4: the email draft is as it was', chips().join() === 'jsmith@ncsu.edu,jane_doe@ncsu.edu,jdoe@ncsu.edu' && $('#emailSubject').val() === 'Weekly <proposals>' && $('#emailAttachPDF').is(':checked') && $('#emailLinkAsView').is(':checked'), [chips()]);
    // the PDF the Scheduler cannot take, the plain link, everyone in one message, no filter
    $('#emailTableBtn').trigger('click'); window.__osf = null; window.__filter = ''; window.__setDirty(false); window.__setMine(['Column widths']); window.__promptWarn = ''; window.__pdfOff = true;
    $('#emailLinkAsView').prop('checked', false); $('#emailShowRecipients').prop('checked', true); $('input[name="emailExcelHeaderOption"][value="table-only"]').prop('checked', true);
    $in.val('late@x.edu');
    link.click(); await sleep(400);
    ok('R4: an address still being typed goes along, and stays in the email', $('#schedEmailContainer .email-capsule[data-email="late@x.edu"]').length === 1 && chip('late@x.edu').length === 1 && $in.val() === '', chips());
    chip('late@x.edu').remove(); ev('syncEmailHiddenInput')();
    const note2 = $('#schedMsgContainer').text();
    ok('R4: a PDF too large for the Scheduler is not ticked and is named; nothing else is', !$('#schedAttachPdf').is(':checked') && /Not carried over: the PDF \(this table is too large for a scheduled PDF\)\.$/.test(note2), note2);
    window.__pdfOff = false; $('#emailAttachPDF').prop('checked', false); $('#emailTableBtn').trigger('click'); link.click(); await sleep(400);
    ok('R4: nothing left out, no "Not carried over"', /nothing is saved until you do\.$/.test($('#schedMsgContainer').text()), $('#schedMsgContainer').text());
    // a filter a scheduled run would read another way stays out, and is named: me(), a {NAME} of each recipient's own
    for (const f of ['OWNER = me(unityid)', 'DEPT = {DEPT}', 'OUC = { ouc }']) {
        $('#emailTableBtn').trigger('click'); window.__filter = f; $('#schedSearchFilter').val('');
        link.click(); await sleep(400);
        const n3 = $('#schedMsgContainer').text();
        ok('R4: left out and named: ' + f, $('#schedSearchFilter').val() === '' && n3.indexOf('the filter "' + f + '" (a scheduled email would read it another way)') > 0 && !/your filter included/.test(n3), n3);
    }
    for (const f of ['START_DATE > TODAY-30', 'NAME = "{"', 'some words']) {
        $('#emailTableBtn').trigger('click'); window.__filter = f; $('#schedSearchFilter').val('');
        link.click(); await sleep(400);
        ok('R4: goes along: ' + f, $('#schedSearchFilter').val() === f && /your filter included/.test($('#schedMsgContainer').text()), $('#schedMsgContainer').text());
    }
    // ...and what only this page has: an own calculated column, the summary of a grouping that is not the report's, a comparison's
    // change type. The filter's names are read by the app's own parser: inside parentheses and in a bucket (PAID:fy) too.
    let sum = [];
    window._penumbraSearchAPI = { pivotLabelRefs: function (f) { return { shared: /SHARED/.test(f) ? ['SHARED'] : [], labelOnly: [] }; }, getGroupSummaryColumns: function () { return sum; } };
    window.PenumbraCalc = { applied: function () { return [{ name: 'MARGIN' }, { name: 'PAID ON' }, { name: 'SAVED_CALC' }]; }, isCalc: function (n) { return n === 'MARGIN' || n === 'PAID ON'; } };
    const recur = async function (f) {
        $('#emailTableBtn').trigger('click'); window.__filter = f; $('#schedSearchFilter').val('');
        link.click(); await sleep(400);
        const t = $('#schedMsgContainer').text(), box = $('#schedSearchFilter').val();
        return { carried: box === f && /your filter included/.test(t), out: box === '' && t.indexOf('the filter "' + f + '" (a scheduled email would read it another way)') > 0, note: t };
    };
    for (const f of ['MARGIN > 5', 'DEPT = Physics and (margin > 5 or AMOUNT > 10)', '{PAID ON:fy} = FY26', "'PAID ON' > 2024-01-01", '__SNAP_TYPE = "New Rows"', '__ALL physics', 'SHARED > 3']) {
        const o = await recur(f);
        ok('R4: left out and named: ' + f, o.out && !o.carried, o);
    }
    for (const f of ['SAVED_CALC > 5', 'DEPT = MARGIN', 'START_DATE:fy = FY26', 'margins up']) {
        const o = await recur(f);
        ok('R4: goes along: ' + f, o.carried && !o.out, o);
    }
    sum = ['Sum of AMOUNT'];
    const grp = { m: 'group', g: { by: 'DEPT', agg: { column: 'AMOUNT', type: 'sum' } } };
    window.__screen({ now: grp, base: { state: { groupBy: 'OUC', groupAgg: { column: 'AMOUNT', type: 'sum' } } } });
    const g1 = await recur('{Sum of AMOUNT} > 5000'), g1b = await recur('AMOUNT > 5000');
    ok('R4: the summary of your own grouping is left out; the column itself goes along', g1.out && !g1.carried && g1b.carried, [g1, g1b]);
    window.__screen({ now: grp, base: { state: { groupBy: 'dept', groupAgg: { column: 'AMOUNT', type: 'sum' } } } });
    const g2 = await recur('{Sum of AMOUNT} > 5000');
    ok('R4: ...and goes along when the saved report groups the same way', g2.carried && !g2.out, g2);
    window.__screen({ now: null, base: { state: { groupBy: 'DEPT', groupAgg: { column: 'AMOUNT', type: 'sum' } } } });
    const g3 = await recur('{Sum of AMOUNT} > 5000');
    ok('R4: ...not when the view cannot be read', g3.out, g3);
    sum = [];
    window.__screen({ snap: true });
    const s1 = await recur('DEPT = Physics');
    window.__screen({ cmp: true });
    const s2 = await recur('DEPT = Physics');
    window.__screen({});
    const s3 = await recur('DEPT = Physics');
    ok('R4: a snapshot or a comparison on screen is named as not carried over', /the snapshot on screen \(a scheduled email runs the report again\)/.test(s1.note) && /the comparison on screen \(tick Send as Change Analysis/.test(s2.note) && !/snapshot|comparison/.test(s3.note), [s1.note, s2.note, s3.note]);
    // the line belongs to the event it filled in
    ok('R4: the line is its own element', $('#schedMsgContainer .pnb-recur-note').length === 1 && $('#schedMsgContainer').is(':visible'), $('#schedMsgContainer').html());
    window.__openSched({ id: 7 }, 'EMAIL');
    const left1 = window.__noteAtOpen;
    $('#schedMsgContainer').html('<span>Saved.</span><div class="pnb-recur-note">Filled in from your email.</div>').show();
    window.__openSched({ id: 8 }, 'EMAIL');
    ok('R4: another event opened does not say it was filled in from an email; what else the box says stays', left1 === '|false' && window.__noteAtOpen === 'Saved.|true', [left1, window.__noteAtOpen]);
    window.__filter = '';
    // unsaved edits in the Scheduler kept: the email comes back
    $('#emailTableBtn').trigger('click'); window.__osf = null; window.__confirmAns = false;
    link.focus(); link.click(); await sleep(900);
    ok('R4: keeping a form\'s unsaved edits brings the email back, untouched', window.__osf === null && $('#emailLightbox').is(':visible') && chips().length === 3 && document.activeElement.id === 'emailMakeRecurring', [window.__osf, $('#emailLightbox').is(':visible'), document.activeElement.id]);
    // ---- a pasted column of "Name <address>" lines (a one-line box turns its line breaks into spaces): everyone stays
    $('#emailRecipientContainer .email-capsule').remove();
    $in.val('').trigger('focus');
    $in[0].focus();
    document.execCommand('insertText', false, 'Ann One <ann@x.edu>' + String.fromCharCode(10) + 'Bo Two <bo@y.edu>');
    const boxed = $in.val();
    $in.trigger('paste'); await sleep(300);
    const pastedNames = $('#emailRecipientContainer .email-capsule').map(function () { return this.getAttribute('data-name'); }).get();
    ok('paste: two "Name <address>" lines are two people, named', chips().join() === 'ann@x.edu,bo@y.edu' && pastedNames.join() === 'Ann One,Bo Two', [boxed, chips(), pastedNames]);
    const badSplit = window.__splitCases.filter(function (c) { return JSON.stringify(ev('splitRecipientTokens')(c[0])) !== JSON.stringify(c[1]); })
        .map(function (c) { return [c[0], ev('splitRecipientTokens')(c[0])]; });
    ok('splitter: every case in split_cases.json (' + window.__splitCases.length + ')', badSplit.length === 0, badSplit);

    // ---- the pass's body goes out unless only the one before it fits the size limit
    const fits = ev('_pnbEmailFits'), S = function (n) { return 'x'.repeat(n); };
    window.PENUMBRA_MAX_MESSAGE_BYTES = 1120000;   // room for 1,000,000 characters of body, with nothing attached
    const f1 = fits(S(900), S(500), []), f2 = fits(S(900), S(1000), []), f3 = fits(S(999000), S(999999), []), f4 = fits(S(999000), S(1000001), []);
    ok('size: a smaller body always goes; a grown one while it fits; else the one before the pass', f1.length === 500 && f2.length === 1000 && f3.length === 999999 && f4.length === 999000, [f1.length, f2.length, f3.length, f4.length]);
    const f5 = fits(S(400000), S(500000), [{ content: S(700000) }]), f6 = fits(S(300000), S(350000), [{ content: S(700000) }]);
    ok('size: attachments take their share of the room', f5.length === 400000 && f6.length === 350000, [f5.length, f6.length]);

    // ---- (emailnine) a table the size limit cut is built again with the room the pass left: Send's own steps (part_recip.py
    // lifts them into __build), a table whose rows the page makes, a pass that takes the filler (k) out of them
    const K = 'k'.repeat(500), MAX = window.PENUMBRA_MAX_MESSAGE_BYTES, ROOM = MAX - 16384, wire = ev('_pnbEmailWire');
    const light = function (i) { return '<tr><td style="' + K + '">' + 'x'.repeat(440) + i + '</td></tr>'; };   // the pass halves it
    const heavy = function (i) { return '<tr><td>' + 'y'.repeat(960) + i + '</td></tr>'; };                       // the pass takes nothing
    const rowsIn = function (h) { return (h.match(/<tr>/g) || []).length; };
    const b1 = window.__build({ rows: 300, row: light });
    ok('room: a table that fits is built once and goes whole', rowsIn(b1.body) === 300 && b1.builds.length === 1 && b1.budget === 0, [rowsIn(b1.body), b1.builds]);
    const b2 = window.__build({ rows: 5000, row: light });
    ok('room: a table that was cut is built again, and the body that goes fills the message without going over',
        b2.builds.length === 2 && rowsIn(b2.body) > 1.8 * b2.builds[0][1] && wire(b2.body) <= ROOM && wire(b2.body) > 0.85 * ROOM && b2.budget === 0 && b2.mail === 'true,true',
        [rowsIn(b2.body), b2.builds, wire(b2.body), ROOM, b2.budget, b2.mail]);
    const b3 = window.__build({ rows: 5000, row: function (i) { return i < 900 ? light(i) : heavy(i); } });
    ok('room: heavier rows further down: built a third time, smaller, and it fits', b3.builds.length === 3 && b3.builds[2][0] < b3.builds[1][0] && rowsIn(b3.body) > b3.builds[0][1] && wire(b3.body) <= ROOM, [rowsIn(b3.body), b3.builds, wire(b3.body)]);
    const b4 = window.__build({ rows: 5000, row: function (i) { return i < 780 ? light(i) : '<tr><td>' + 'z'.repeat(60000) + i + '</td></tr>'; }, free: 780 });
    ok('room: what was built first goes when a bigger one is over the limit', b4.builds.length === 2 && b4.builds[1][1] > b4.builds[0][1] && rowsIn(b4.body) === b4.builds[0][1] && wire(b4.body) <= ROOM, [rowsIn(b4.body), b4.builds, wire(b4.body)]);
    const b5 = window.__build({ rows: 5000, row: light, cards: '<p>cards</p>', ran: true });
    ok('room: cards are never built again, whatever the last table did', b5.builds.length === 0 && b5.body === 'HEAD<p>cards</p>', [b5.builds, b5.body.slice(0, 80)]);
    const b6 = window.__build({ rows: 5000, row: light, attachments: [{ content: 'A'.repeat(MAX) }] });
    ok('room: attachments that left none: built once, no row', b6.builds.length === 1 && b6.builds[0][0] === 1 && rowsIn(b6.body) === 0, b6.builds);
    window.PENUMBRA_MAX_MESSAGE_BYTES = 9728000;   // the real limit: what is kept back for the rest of the message is a small part of it
    const b7 = window.__build({ rows: 12000, row: light, noPass: true });
    window.PENUMBRA_MAX_MESSAGE_BYTES = MAX;
    ok('room: with the pass off there is nothing to win: built once', b7.builds.length === 1 && b7.builds[0][1] < 12000 && rowsIn(b7.body) === b7.builds[0][1], b7.builds);
    const b8 = window.__build({ rows: 5000, row: light, attachments: [{ content: 'A'.repeat(400000) }] });
    ok('room: attachments take their share of it', b8.builds.length === 2 && wire(b8.body) + 400000 * 77 / 76 <= ROOM && rowsIn(b8.body) < rowsIn(b2.body), [rowsIn(b8.body), wire(b8.body)]);
    const b9 = window.__build({ rows: 5000, row: light, breakAt: 2 });
    ok('room: a second build that breaks leaves no budget set for Copy as HTML', /ZZ_BREAK/.test(b9.err) && b9.budget === 0, [b9.err, b9.budget]);

    // ---- (emailnine) the dialog's estimate: what a row weighs, by the cells of the first rows on screen
    const $box = $('<div></div>').appendTo('body'), rb = ev('_pnbEmailRowBytes');
    const tr = function (n, o) { o = o || {}; let h = '<tr' + (o.hide ? ' style="display:none"' : '') + '>'; for (let i = 0; i < n; i++) h += '<td>' + (o.nest && i === 0 ? '<div class="nested-json-container"><div><div class="nested-json-cell">a</div><div class="nested-json-cell">b</div></div></div>' : 'v') + '</td>'; for (let j = 0; j < (o.off || 0); j++) h += '<td style="display:none">h</td>'; return h + '</tr>'; };
    $box.html('<table id="resultsTable"><thead><tr><th>A</th></tr></thead><tbody>' + tr(40, { hide: true }) + tr(8, { off: 5 }) + tr(8, { off: 5 }) + '</tbody></table>');
    const w1 = rb(false, false);
    $('#resultsTable tbody').html(tr(8, { nest: true }));
    const w2 = rb(false, false);
    $('#resultsTable tbody').html(Array.from({ length: 12 }, function (x, i) { return tr(i < 10 ? 4 : 100); }).join(''));
    const w3 = rb(false, false);
    ok('estimate: 200 a cell shown (a hidden column and another page count nothing), a nested table\'s cells too, off the first ten rows', w1 === 1600 && w2 === 2000 && w3 === 800, [w1, w2, w3]);
    $box.html('<table id="pivotResultTable"><tbody>' + tr(6) + '</tbody></table><div id="groupedResultsContainer"><div class="group-leaf"><div class="group-content" style="display:none"><table><tbody>' + tr(30) + '</tbody></table></div></div>'
        + '<div class="group-leaf open"><div class="group-content"><table><tbody>' + tr(3) + '</tbody></table></div></div></div>');
    const w4 = rb(true, false), w5 = rb(false, true);
    ok('estimate: a pivot\'s own table; a grouping\'s open groups', w4 === 1200 && w5 === 600, [w4, w5]);
    window.Penumbra = { cards: { mailable: function () { return true; } } };
    $box.html('<div id="pnbCardsHost"><div class="pnb-card"><dl><dt>a</dt><dd>1</dd><dt>b</dt><dd>2</dd></dl></div><div class="pnb-card"><b>t</b></div></div>');
    const w6 = rb(false, false);
    delete window.Penumbra;
    $box.empty();
    const w7 = rb(false, false);
    $box.remove();
    ok('estimate: a card 500 and 240 a field; nothing on screen: ten cells', w6 === 740 && w7 === 2000, [w6, w7]);

    document.getElementById('out').textContent = JSON.stringify({ R: R, errs: window.__errs });
})().catch(function (e) { document.getElementById('out').textContent = JSON.stringify({ R: [{ name: 'the test run', ok: false, info: String(e && e.stack || e) }], errs: window.__errs }); });
