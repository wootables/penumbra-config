// Sending an email: the lifted helpers, the open handler, Send up to the build, share.php's answers (part_send.py).
(async function () {
    const R = [];
    function ok(name, cond, info) { R.push({ name: name, ok: !!cond, info: cond ? '' : String(info === undefined ? '' : info).slice(0, 700) }); }
    const sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
    const T = window.__T;
    const H = function (n) { return T.ev(n); };
    const lastToasts = function (from) { return __toasts.slice(from).map(function (t) { return t.t; }).join(' | '); };
    function setFlat(rows, cols) {
        let h = '';
        for (let c = 0; c < cols; c++) h += '<th>C' + c + '</th>';
        $('#tableHeader tr').html(h);
        const tb = document.querySelector('#resultsTable tbody');
        let b = '';
        for (let r = 0; r < rows; r++) b += '<tr><td>' + r + '</td></tr>';
        tb.innerHTML = b;
    }
    function setRecips(list) {
        $('#emailRecipientContainer .email-capsule').remove();
        list.forEach(function (a) { addEmailCapsule(a); });
        syncEmailHiddenInput();
    }
    function chips() { return $('#emailRecipientContainer .email-capsule').map(function () { return $(this).data('email'); }).get(); }
    const quotaOk = function () { window.__quota = { status: 'ok', used: 3, limit: 30, max_recipients: 50, max_message_bytes: 9728000, next_free_in_s: 0 }; };

    // ---- helpers ------------------------------------------------------------------------------------------------
    const hash = H('_pnbEmailHash');
    ok('fnv-1a vectors', hash('') === '811c9dc5' && hash('a') === 'e40c292c' && hash('foobar') === 'bf9cf968', [hash(''), hash('a'), hash('foobar')]);
    const tok1 = H('_pnbEmailNewToken')(), tok2 = H('_pnbEmailNewToken')();
    ok('token is 32 hex, fresh each time', /^[0-9a-f]{32}$/.test(tok1) && tok1 !== tok2, tok1 + ' ' + tok2);
    const sid = H('_pnbEmailSendId');
    const s1 = sid(tok1, ['b@x.edu', 'a@x.edu'], 'Subj', '0'), s2 = sid(tok1, ['a@x.edu', 'b@x.edu'], 'Subj', '0');
    ok('send_id format fits share.php', /^[0-9a-f]{32}\.[0-9a-f]{8}$/.test(s1) && /^[A-Za-z0-9._-]{8,100}$/.test(s1), s1);
    ok('send_id ignores recipient order', s1 === s2, s1 + ' ' + s2);
    ok('send_id differs by subject, flag, token', s1 !== sid(tok1, ['a@x.edu', 'b@x.edu'], 'Subj2', '0')
        && s1 !== sid(tok1, ['a@x.edu', 'b@x.edu'], 'Subj', '1') && s1 !== sid(tok2, ['a@x.edu', 'b@x.edu'], 'Subj', '0'));
    ok('address list', JSON.stringify(H('_pnbEmailAddrList')(' B@x.edu;a@x.edu, b@x.edu;;')) === '["b@x.edu","a@x.edu"]', JSON.stringify(H('_pnbEmailAddrList')(' B@x.edu;a@x.edu, b@x.edu;;')));
    const qt = H('_pnbEmailQuotaText');
    ok('quota: 6 left says nothing', qt({ used: 24, limit: 30, nextFreeAt: 0 }) === '', qt({ used: 24, limit: 30 }));
    ok('quota: 5 left', qt({ used: 25, limit: 30 }) === '5 of your 30 emails this hour are left.', qt({ used: 25, limit: 30 }));
    ok('quota: 1 left', qt({ used: 29, limit: 30 }) === '1 of your 30 emails this hour is left.', qt({ used: 29, limit: 30 }));
    const q30 = qt({ used: 30, limit: 30, nextFreeAt: Date.now() + 300000 });
    ok('quota: none left, next time', /^You've sent 30 emails in the last hour, the most allowed\. The next one can go at \d{1,2}:\d\d [AP]M\.$/.test(q30), q30);
    ok('quota: none left, no time', qt({ used: 31, limit: 30, nextFreeAt: 0 }) === "You've sent 30 emails in the last hour, the most allowed. Try again in a few minutes.");
    ok('sizes', H('_pnbEmailSize')(6809600) === '6.5 MB' && H('_pnbEmailSize')(500000) === '488 KB', H('_pnbEmailSize')(6809600) + ' ' + H('_pnbEmailSize')(500000));
    ok('own address from the Shibboleth form', H('_pnbEmailOwnAddress')() === 'jdoe@ncsu.edu', H('_pnbEmailOwnAddress')());
    const yest = new Date(Date.now() - 86400000);
    ok('time names the day when not today', / on [A-Z][a-z]{2} \d{1,2}$/.test(H('_pnbEmailWhen')(yest)) && !/ on /.test(H('_pnbEmailWhen')(new Date())), H('_pnbEmailWhen')(yest));
    const b64 = function (n) { return 'A'.repeat(Math.ceil(n * 4 / 3)); };
    const ao = H('_pnbEmailAttachOver');
    const m1 = ao([{ filename: 'r.pdf', content: b64(7000000) }], 9728000);
    ok('V1a: one PDF over', /^The PDF is 6\.7 MB, more than the 6\.5 MB of attachments an email can carry, so nothing was sent\. Untick “Attach PDF file” and send again/.test(m1), m1);
    const m2 = ao([{ filename: 'r.csv', content: b64(1000000) }, { filename: 'r.pdf', content: b64(6000000) }], 9728000);
    ok('V1a: two files over, biggest named', /^The attached files come to 6\.7 MB \(the PDF 5\.7 MB, the CSV file 977 KB\), more than the 6\.5 MB/.test(m2) && /Untick “Attach PDF file”/.test(m2), m2);
    ok('V1a: under the cap', ao([{ filename: 'r.pdf', content: b64(6000000) }], 9728000) === '');
    ok('V1a: charts not counted', ao([{ filename: 'chart_0.png', content: b64(9000000), cid: 'c0' }], 9728000) === '');
    const keep = H('_pnbEmailRetryKeep')(['a@x.edu, b@x.edu', 'c@x.edu'], { 'a@x.edu, b@x.edu': 'the mail server said: no' });
    const kept = H('_pnbEmailRetries')[keep];
    ok('U6: refused list split, reasons per address', JSON.stringify(kept.list) === '["a@x.edu","b@x.edu","c@x.edu"]' && kept.why['b@x.edu'] === 'the mail server said: no' && !kept.why['c@x.edu'], JSON.stringify(kept));

    // ---- V1c / U4c: a PDF certain to be over ----------------------------------------------------------------------
    setFlat(5000, 10);
    $('#emailAttachPDF').prop('checked', true);
    const tb = H('_pnbEmailTooBig')(9728000);
    ok('V1c: 5,000 x 10 PDF stops', /^A PDF of these 5,000 rows would be at least 7\.2 MB, more than the 6\.5 MB of attachments an email can carry\./.test(tb), tb);
    setFlat(1000, 10);
    ok('V1c: 1,000 x 10 PDF goes', H('_pnbEmailTooBig')(9728000) === '');
    setFlat(5000, 10);
    $('#emailAttachPDF').prop('checked', false);
    ok('V1c: no PDF ticked, no stop', H('_pnbEmailTooBig')(9728000) === '');
    $('#emailBodyPreamble').val('x'.repeat(3000));
    const pre = H('_pnbEmailTooBig')(1000);
    ok('U4c: typed message over the limit', /^The message you typed is 3 KB on its own, more than the 1 KB an email can be\. Shorten it, then send again\.$/.test(pre), pre);
    $('#emailBodyPreamble').val('');
    // pivot: summary rows left out, last header row's cells
    $('#table-wrap').hide();
    $('#pivot-output-container').show();
    $('#pivotResultTable thead').html('<tr><th rowspan="2">Dept</th><th colspan="2">A</th><th colspan="2">B</th></tr><tr><th>S</th><th>C</th><th>S</th><th>C</th></tr>');
    $('#pivotResultTable tbody').html('<tr><td>1</td></tr><tr class="pivot-group-summary-row"><td>s</td></tr><tr><td>2</td></tr><tr><td>3</td></tr><tr class="pivot-group-summary-row"><td>s</td></tr><tr><td>4</td></tr>');
    const pc = H('_pnbEmailPdfCells')();
    ok('V1c: pivot cells floor', pc && pc.rows === 4 && pc.cells === 16, JSON.stringify(pc));
    $('#pivot-output-container').hide();
    $('#table-wrap').show();
    setFlat(10, 3);

    // ---- notices survive updateEmailWarnings ----------------------------------------------------------------------
    $('#emailLightbox').show();
    H('_pnbEmailNotes').send = { kind: 'warn', html: 'SEND NOTE' };
    H('updateEmailWarnings')(true);
    await sleep(0);
    ok('notes drawn on top after a redraw', $('#emailWarnings').children().first().hasClass('pnb-email-note')
        && /SEND NOTE/.test($('#emailWarnings').children().first().html()) && $('#emailWarnings .base-note').length === 1, $('#emailWarnings').html());
    H('_pnbEmailNotes').send = null;
    H('_pnbEmailNotesDraw')();
    ok('note removed, panel kept', $('#emailWarnings .pnb-email-note').length === 0 && $('#emailWarnings .base-note').length === 1, $('#emailWarnings').html());
    $('#emailLightbox').hide();

    // ---- open handler: first open, V2, U2 token, U4 quota at open --------------------------------------------------
    let n0 = __ajax.length;
    $('#emailTableBtn').trigger('click');
    await sleep(30);
    ok('first open: fresh, token, quota asked', $('#emailLightbox').is(':visible') && chips().length === 1
        && /^[0-9a-f]{32}$/.test(H('_pnbEmailDraftToken')) && __ajax.slice(n0).some(function (o) { return o.data && o.data.quota_only === '1'; }),
        JSON.stringify({ chips: chips(), tok: H('_pnbEmailDraftToken'), ajax: __ajax.length - n0 }));
    addEmailCapsule('draft@x.edu');
    syncEmailHiddenInput();
    $('#emailLightbox').hide();
    const tokDraft = H('_pnbEmailDraftToken');
    window.penumbraEmailStartFresh();
    __rowCount = 0;
    let t0 = __toasts.length;
    $('#emailTableBtn').trigger('click');
    ok('V2: refused open drops the request', !$('#emailLightbox').is(':visible') && /no data/.test(lastToasts(t0)) && H('_pnbEmailFreshAsked') === false, lastToasts(t0));
    __rowCount = 10;
    $('#emailTableBtn').trigger('click');
    ok('V2: a later open keeps the draft', chips().indexOf('draft@x.edu') !== -1 && H('_pnbEmailDraftToken') === tokDraft, JSON.stringify(chips()));
    $('#emailLightbox').hide();
    window.penumbraEmailStartFresh();
    $('#emailTableBtn').trigger('click');
    ok('V2: an open that goes through starts fresh', chips().indexOf('draft@x.edu') === -1 && H('_pnbEmailDraftToken') !== tokDraft, JSON.stringify(chips()));
    window.penumbraEmailStartFresh();
    window.penumbraEmailStartFresh(false);
    ok('V2: penumbraEmailStartFresh(false) drops it', H('_pnbEmailFreshAsked') === false);
    H('_pnbEmailFreshNext = true');
    __rowCount = 0;
    $('#emailLightbox').hide();
    $('#emailTableBtn').trigger('click');
    ok('V2: a refused open keeps the after-a-send flag', H('_pnbEmailFreshNext') === true);
    H('_pnbEmailFreshNext = false');
    __rowCount = 10;
    $('#emailTableBtn').trigger('click');
    await sleep(30);

    // ---- Send: the checks before the build ---------------------------------------------------------------------------
    async function send(copy) {
        window.__reached = 0;
        const a0 = __ajax.length, t1 = __toasts.length, al = __alerts.length;
        window.__asks = [];
        if (copy) $('#sendEmailCopyBtn').trigger('click'); else document.getElementById('sendEmailBtn').click();
        await sleep(80);
        // the build stops at once here, and Send's own catch says so: not what these tests are about
        const said = __toasts.slice(t1).map(function (t) { return t.t; }).filter(function (t) { return !/could not be put together/.test(t); }).join(' | ');
        return { reached: window.__reached, ajax: __ajax.slice(a0), toasts: said, alerts: __alerts.slice(al), asks: window.__asks, cover: window.__cover,
            busy: H('_pnbEmailSending'), disabled: $('#sendEmailBtn').prop('disabled') || $('#sendEmailCopyBtn').prop('disabled') };
    }
    const free = function (r) { return !r.busy && !r.disabled; };
    quotaOk();
    setRecips(['a@x.edu', 'b@x.edu']);
    let r = await send(false);
    ok('U4: checks pass, one quota POST, build starts', r.reached === 1 && r.ajax.length === 1 && r.ajax[0].data.quota_only === '1' && !r.toasts && free(r), JSON.stringify(r));
    ok('Send closes the dialog and takes Send before it asks share.php', r.asks.length === 1 && r.asks[0].cover === 1 && r.asks[0].sending === true && r.asks[0].closing === true, JSON.stringify(r.asks));
    // ---- (buildlist) "Build a custom list of recipients": Send's checks and build, with nobody in To: and no question about the hour's sends
    window.penumbraYieldToPaint = function () { return Promise.resolve(); };
    $('#emailLightbox').append('<a href="#" id="emailBuildList">Build a custom list of recipients</a>');
    async function buildList() {
        window.__reached = 0;
        const a0 = __ajax.length, al = __alerts.length;
        $('#emailBuildList').trigger('click');
        await sleep(80);
        return { reached: window.__reached, ajax: __ajax.length - a0, alerts: __alerts.slice(al), busy: H('_pnbEmailSending'), disabled: $('#sendEmailBtn').prop('disabled') };
    }
    setRecips([]);
    r = await buildList();
    ok('buildlist: builds with nobody in To:, and share.php is not asked', r.reached === 1 && r.ajax === 0 && !r.alerts.length && free(r), JSON.stringify(r));
    ok('buildlist: the dialog comes back to its link', H('_pnbEmailPressed') === 'emailBuildList' && $('#emailLightbox').is(':visible') && H('_pnbEmailListNext') === false);
    setRecips(Array.from({ length: 53 }, function (_, i) { return 'p' + i + '@x.edu'; }));
    r = await buildList();
    ok('buildlist: 53 people are no reason to stop', r.reached === 1, JSON.stringify(r));
    r = await send(false);
    ok('...and Send after it is Send again', r.reached === 0 && /at most 50 people/.test(r.toasts), JSON.stringify(r));
    H("_pnbEmailNotes").send = { kind: 'info', stop: true, list: true, html: 'HANDED OVER' };
    setRecips([]);
    $('#emailBodyPreamble').trigger('change');
    await sleep(20);
    ok('buildlist: the notice with its link stays when the draft changes', /HANDED OVER/.test(H('_pnbEmailNotes').send.html), H('_pnbEmailNotes').send);
    setRecips(['not-an-address']);
    r = await buildList();
    ok('buildlist: a broken address stops it', r.reached === 0 && /not valid email addresses/.test(r.alerts.join()), JSON.stringify(r));
    $('#emailBuildList').remove();
    setRecips(['a@x.edu', 'b@x.edu']);
    H('_pnbEmailFreshNext = true');   // as "already went" leaves it
    await send(true);
    const fresh1 = H('_pnbEmailFreshNext');
    await send(false);
    ok('a draft sent again is kept until it goes (not by a copy)', fresh1 === true && H('_pnbEmailFreshNext') === false, [fresh1, H('_pnbEmailFreshNext')]);
    window.__onAsk = function () { __rowCount = 0; };
    r = await send(false);
    ok('rows gone while share.php is asked: nothing is built', r.reached === 0 && /NOT SENT:.*There is no data to email: the table has no rows right now\./.test(r.toasts) && free(r) && r.cover === 0
        && $('#emailLightbox').is(':visible'), JSON.stringify(r));
    window.__onAsk = null;
    __rowCount = 10;
    const many = [];
    for (let i = 0; i < 51; i++) many.push('p' + i + '@x.edu');
    setRecips(many);
    r = await send(false);
    ok('U4a: 51 recipients stop before asking, the dialog still open', r.reached === 0 && r.ajax.length === 0 && /NOT SENT:.*One email can go to at most 50 people, and this one has 51\. Remove 1, then send again\./.test(r.toasts)
        && $('#emailWarnings .pnb-email-note').length === 1 && $('#emailLightbox').is(':visible') && free(r) && chips().length === 51 && r.cover === 0, JSON.stringify(r));
    // the notice follows the draft
    const note = function () { return $('#emailWarnings .pnb-email-note').text(); };
    const dropChip = function () { $('#emailRecipientContainer .email-capsule').last().remove(); syncEmailHiddenInput(); };
    setRecips(many.concat(['x1@x.edu', 'x2@x.edu']));
    await send(false);
    const c53 = note();
    dropChip();
    const c52 = note();
    dropChip(); dropChip();
    ok('a stop about too many counts down as chips go, then goes', /this one has 53\. Remove 3,/.test(c53) && /this one has 52\. Remove 2,/.test(c52) && note() === '', [c53, c52, note()].join(' || '));
    setRecips([]);
    await send(false);
    const nob = note();
    setRecips(['a@x.edu']);
    ok('a stop for nobody goes with the first recipient', /There is nobody to send this to yet/.test(nob) && note() === '', nob + ' || ' + note());
    setRecips(['a@x.edu']);
    window.__quota = { status: 'ok', used: 30, limit: 30, max_recipients: 50, max_message_bytes: 9728000, next_free_in_s: 300 };
    r = await send(false);
    ok('U4b: hourly limit stops', r.reached === 0 && /NOT SENT:.*You(&#39;|')ve sent 30 emails in the last hour, the most allowed\. The next one can go at \d{1,2}:\d\d [AP]M\./.test(r.toasts) && free(r)
        && /You've sent 30/.test($('#emailWarnings .pnb-email-note').text()) && $('#emailWarnings .pnb-email-note').length === 1 && r.cover === 0 && $('#emailLightbox').is(':visible'), JSON.stringify(r));
    $('#emailBodyPreamble').trigger('change');
    await sleep(20);
    ok('at the limit a change to the draft leaves the limit standing, once', /You've sent 30/.test(note()) && $('#emailWarnings .pnb-email-note').length === 1, $('#emailWarnings').html());
    $('#emailLightbox').hide();
    $('#emailTableBtn').trigger('click');
    await sleep(30);
    ok('...and so does opening it again', /You've sent 30/.test(note()) && $('#emailWarnings .pnb-email-note').length === 1, $('#emailWarnings').html());
    // a try whose answer was lost: the same email goes on at the limit (share.php says what became of it); another one does not
    H('_pnbEmailUnsure = ' + JSON.stringify(sid(H('_pnbEmailDraftToken'), ['a@x.edu'], $('#emailSubject').val(), '0')));
    r = await send(false);
    const on1 = r.reached;
    setRecips(['a@x.edu', 'b@x.edu']);
    r = await send(false);
    ok('at the limit, the same email after a lost answer is asked about; another is stopped', on1 === 1 && r.reached === 0 && /You(&#39;|')ve sent 30/.test(r.toasts), on1 + ' ' + JSON.stringify(r));
    H("_pnbEmailUnsure = ''");
    setRecips(['a@x.edu']);
    H('_pnbEmailNotes.send = _pnbEmailNotes.quota = null');   // the stops above
    H('_pnbEmailNotesDraw()');
    window.__quota = 'fail';
    r = await send(false);
    ok('U4b: no quota answer carries on', r.reached === 1 && free(r) && $('#emailWarnings .pnb-email-note').length === 0, JSON.stringify(r));
    window.__quota = { status: 'ok', used: 27, limit: 30, max_recipients: 50, max_message_bytes: 9728000, next_free_in_s: 0 };
    r = await send(false);
    ok('U4: 3 left goes, and says so', r.reached === 1 && /3 of your 30 emails this hour are left\./.test($('#emailWarnings .pnb-email-note').text()), $('#emailWarnings').html());
    quotaOk();
    setFlat(5000, 10);
    $('#emailAttachPDF').prop('checked', true);
    r = await send(false);
    ok('U4c/V1c: PDF certain to be over stops before the build', r.reached === 0 && r.ajax.length === 0 && /A PDF of these 5,000 rows/.test(r.toasts) && free(r), JSON.stringify(r));
    const pdfNote = note();
    $('#emailAttachPDF').prop('checked', false).trigger('change');
    ok('...and its notice goes with the tick', /A PDF of these 5,000 rows/.test(pdfNote) && !/A PDF of these/.test(note()), pdfNote + ' || ' + note());   // the hour's count may stay
    setFlat(10, 3);
    setRecips([]);
    r = await send(true);
    ok('U5: a copy needs no recipients', r.reached === 1 && !r.alerts.length && free(r), JSON.stringify(r));
    r = await send(false);
    ok('Send with every chip removed (";") stops before the build', r.reached === 0 && !r.alerts.length && r.ajax.length === 0
        && /NOT SENT:.*There is nobody to send this to yet\. Add at least one recipient, then send again\./.test(r.toasts) && free(r), JSON.stringify(r));
    $('#emailRecipient').val('');
    r = await send(false);
    ok('Send with an empty list still alerts', r.alerts.length === 1 && r.reached === 0, JSON.stringify(r));
    const cuk = penumbra_vars.currentUserKey;
    penumbra_vars.shibboleth.email = '';
    penumbra_vars.currentUserKey = '';
    r = await send(true);
    ok('U5: no own address stops the copy', r.reached === 0 && /Your own email address is not known here/.test(r.toasts) && free(r), JSON.stringify(r));
    penumbra_vars.shibboleth.email = 'Jane Doe <JDoe@ncsu.edu>';
    penumbra_vars.currentUserKey = cuk;
    setRecips(['a@x.edu']);
    window.__reached = 0;
    const nA = __ajax.length;
    document.getElementById('sendEmailBtn').click();
    document.getElementById('sendEmailBtn').click();
    $('#sendEmailCopyBtn').trigger('click');
    await sleep(80);
    ok('one Send at a time while share.php is asked', __ajax.length - nA === 1 && window.__reached === 1 && !H('_pnbEmailSending'), (__ajax.length - nA) + ' ' + window.__reached);

    // ---- share.php answers ---------------------------------------------------------------------------------------
    H('_pnbEmailFreshNext = false');
    let cb = window.__mkCb(false, 'a@x.edu;b@x.edu;c@x.edu;', 'a@x.edu;b@x.edu;c@x.edu;');
    t0 = __toasts.length;
    cb.success({ status: 'success', sent: 2, sent_to: ['a@x.edu', 'b@x.edu'], failed: ['c@x.edu'], failed_why: { 'c@x.edu': 'the mail server said: User unknown' } }, 'success', {});
    const tt = __toasts.slice(t0);
    ok('U6: 207 toast offers Fix and resend (30 s, action)', tt.length === 1 && /Fix and resend to them/.test(tt[0].t) && tt[0].d === 30000 && tt[0].o && tt[0].o.action === true
        && H('_pnbEmailFreshNext') === true, JSON.stringify(tt));
    $('#emailLightbox').hide();
    const tokB = H('_pnbEmailDraftToken');
    const $lnk = $('<div class="toast-copy">' + tt[0].t + '</div>').appendTo('body').find('.pnb-email-fixresend');
    $lnk.trigger('click');
    await sleep(20);
    ok('U6: Fix and resend reopens with the refused address only', $('#emailLightbox').is(':visible') && JSON.stringify(chips()) === '["c@x.edu"]'
        && /These addresses did not get this email: c@x\.edu \(the mail server said: User unknown\)\. Everyone else got it\./.test($('#emailWarnings .pnb-email-note').text())
        && H('_pnbEmailDraftToken') !== tokB && H('_pnbEmailFreshNext') === false, JSON.stringify({ c: chips(), n: $('#emailWarnings').text() }));
    $('.toast-copy').remove();
    // a copy went
    H('_pnbEmailFreshNext = false');
    $('#emailLightbox').hide();
    cb = window.__mkCb(true, 'jdoe@ncsu.edu', '');
    let l0 = __logs.length;
    t0 = __toasts.length;
    cb.success({ status: 'success', sent: 1, sent_to: ['jdoe@ncsu.edu'] }, 'success', {});
    await sleep(20);
    ok('U5: copy went, dialog back, draft kept', /SUCCESS:.*A copy went to you \(jdoe@ncsu\.edu\)\. Your recipients haven't been sent anything yet\./.test(lastToasts(t0))
        && H('_pnbEmailFreshNext') === false && $('#emailLightbox').is(':visible') && __logs.length === l0 + 1, lastToasts(t0));
    // what a failed copy says: your recipients were sent nothing, and the button is the copy's own
    const dead = function (status, text) { return { status: status, responseText: text || '', getResponseHeader: function () { return ''; } }; };
    const fail = async function (copy, x, lapsed) {
        window.__lapsed = !!lapsed;
        H("_pnbEmailUnsure = ''");
        const c = window.__mkCb(copy, copy ? 'jdoe@ncsu.edu' : 'a@x.edu;', copy ? '' : 'a@x.edu;'), f0 = __toasts.length;
        c.error(x);
        await sleep(20);
        window.__lapsed = false;
        return { t: lastToasts(f0), unsure: H('_pnbEmailUnsure') };
    };
    const cases = [['a dropped connection', dead(0)], ['an answer that cannot be read', dead(200, 'Notice: x {"status":1}')], ['a server that died part way', dead(502)]];
    for (const c of cases) {
        const mine = await fail(true, c[1]), theirs = await fail(false, c[1]);
        ok('a failed copy has its own words: ' + c[0], /\bcopy\b/.test(mine.t) && /Your recipients have been sent nothing\. Look in your inbox before you ask for another copy\./.test(mine.t)
            && !/Send it again|Some recipients/.test(mine.t), mine.t);
        ok('a failed send says it is not sent twice, and is remembered: ' + c[0], /Send it again: if it already went, it is not sent twice\./.test(theirs.t) && !/\bcopy\b/.test(theirs.t) && theirs.unsure === 'SID', JSON.stringify(theirs));
    }
    const out1 = await fail(true, dead(0), true), out2 = await fail(false, dead(0), true);
    ok('an expired sign-in names the button that was pressed', /so the copy never reached the server.*then press Send me a copy first /.test(out1.t) && /so the email never reached the server.*then press Send &mdash;/.test(out2.t)
        && out2.unsure === '', out1.t + ' || ' + out2.t);
    // 409s
    const xhr = function (status, json) { return { status: status, responseJSON: json, responseText: JSON.stringify(json), getResponseHeader: function () { return ''; } }; };
    cb = window.__mkCb(false, 'a@x.edu;', 'a@x.edu;');
    l0 = __logs.length;
    t0 = __toasts.length;
    $('#emailLightbox').hide();
    cb.error(xhr(409, { error: 'x', duplicate: 'sent', sent: 5, sent_to: ['a@x.edu', 'b@x.edu', 'c@x.edu', 'd@x.edu', 'e@x.edu'], failed: [], at: '2026-12-06T10:42:00-05:00' }));
    await sleep(20);
    ok('U2: 409 sent - told, not logged as a failure, next open fresh', /NOTICE:.*This email already went to 5 people at \d{1,2}:\d\d [AP]M( on [A-Z][a-z]{2} \d{1,2})? \(a@x\.edu, b@x\.edu, c@x\.edu and 2 more\)\. Nothing was sent again\./.test(lastToasts(t0))
        && __logs.length === l0 && H('_pnbEmailFreshNext') === true && $('#emailLightbox').is(':visible')
        && /Send again anyway/.test($('#emailWarnings .pnb-email-note').html()), lastToasts(t0) + ' || ' + $('#emailWarnings').html());
    addEmailCapsule('new@x.edu');
    syncEmailHiddenInput();
    ok('after "already went" a changed draft is kept, the notice stays', H('_pnbEmailFreshNext') === false && /Send again anyway/.test($('#emailWarnings .pnb-email-note').html()), $('#emailWarnings').html());
    t0 = __toasts.length;
    cb.error(xhr(409, { duplicate: 'sent', sent: 1, sent_to: ['a@x.edu'], failed: ['no<b>@x.edu', 'gone@x.edu'], at: new Date().toISOString() }));
    const nRef = $('#emailWarnings .pnb-email-note');
    ok('"already went" names the addresses the mail server refused', /already went to 1 person .*\(a@x\.edu\)\. Nothing was sent again\. The mail server did not accept it for no&lt;b&gt;@x\.edu, gone@x\.edu\./.test(lastToasts(t0))
        && nRef.find('b').length === 0 && nRef.find('.pnb-email-fixresend').length === 1 && nRef.find('.pnb-email-sendagain').length === 1, lastToasts(t0) + ' || ' + nRef.html());
    nRef.find('.pnb-email-fixresend').trigger('click');
    await sleep(20);
    ok('...and Fix and resend there opens with only those', JSON.stringify(chips()) === '["no<b>@x.edu","gone@x.edu"]' && /These addresses did not get this email: no<b>@x\.edu, gone@x\.edu\. Everyone else got it\./.test(note())
        && H('_pnbEmailFreshNext') === false, JSON.stringify(chips()) + ' ' + note());
    H('_pnbEmailFreshNext = false');
    t0 = __toasts.length;
    // (2026-12-25) a time of today is told alone, another day's with its day: noon today, and 26 hours ago. (Ten minutes ago is
    // yesterday for the first ten minutes of a day: these were red then.)
    const noon = function () { const d = new Date(); d.setHours(12, 0, 0, 0); return d.toISOString(); };
    cb.error(xhr(409, { duplicate: 'sending', at: noon() }));
    ok('U2: 409 sending', /CHECK:.*This email is still being sent \(started 12:00 PM\)\. Wait a minute, then check with a recipient before sending again\./.test(lastToasts(t0)) && H('_pnbEmailFreshNext') === false, lastToasts(t0));
    t0 = __toasts.length;
    cb.error(xhr(409, { duplicate: 'unknown', at: new Date(Date.now() - 26 * 3600000).toISOString() }));
    ok('U2: 409 unknown, a try of another day: its day too', /CHECK:.*An earlier try at \d{1,2}:\d\d [AP]M on [A-Z][a-z]{2} \d{1,2} may have gone out\. Nothing was sent again\./.test(lastToasts(t0)), lastToasts(t0));
    t0 = __toasts.length;
    cb.error(xhr(409, { duplicate: 'unknown', at: noon() }));
    ok('U2: 409 unknown', /CHECK:.*An earlier try at 12:00 PM may have gone out\. Nothing was sent again\. Check with a recipient, or send it again anyway\./.test(lastToasts(t0)), lastToasts(t0));
    $('#emailLightbox').hide();
    $('#emailTableBtn').trigger('click');
    await sleep(20);
    ok('a repeat\'s notice is still there at the next open', /An earlier try at/.test(note()), note());
    const tokC = H('_pnbEmailDraftToken');
    quotaOk();
    setRecips(['a@x.edu']);
    window.__reached = 0;
    $('#emailWarnings .pnb-email-sendagain').trigger('click');
    await sleep(80);
    ok('U2: Send again anyway - new token, sends', H('_pnbEmailDraftToken') !== tokC && window.__reached === 1 && $('#emailWarnings .pnb-email-note').length === 0, H('_pnbEmailDraftToken') + ' ' + window.__reached);
    cb = window.__mkCb(true, 'jdoe@ncsu.edu', '');
    H('_pnbEmailFreshNext = false');
    cb.error(xhr(409, { duplicate: 'sent', sent: 1, sent_to: ['jdoe@ncsu.edu'], at: new Date().toISOString() }));
    ok('U2: 409 on a copy keeps the draft', H('_pnbEmailFreshNext') === false && /data-copy="1"/.test($('#emailWarnings .pnb-email-note').html()), $('#emailWarnings').html());
    cb = window.__mkCb(false, 'a@x.edu;', 'a@x.edu;');
    l0 = __logs.length;
    cb.error(xhr(500, { error: 'Server failed to send email.' }));
    ok('a 500 is still logged as a failed send', __logs.length === l0 + 1 && __logs[l0].f && __logs[l0].f.status === 500, JSON.stringify(__logs.slice(l0)));

    document.getElementById('out').textContent = JSON.stringify({ R: R, errs: window.__errs, unhandled: window.__unhandled });
})().catch(function (e) {
    document.getElementById('out').textContent = JSON.stringify({ R: [{ name: 'FATAL', ok: false, info: String(e && e.stack || e) }], errs: window.__errs });
});
