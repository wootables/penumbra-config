// The dialog's row estimate (run by part_est.py). Each check pushes { name, ok, info }.
(async function () {
    const R = [], ev = window.__T.ev;
    function ok(name, cond, info) { R.push({ name: name, ok: !!cond, info: typeof info === 'string' ? info : JSON.stringify(info) }); }
    const size = function (s) { return new Blob([s]).size; };
    const guess = function () { return ev('_pnbEmailFilesGuess')(); };
    const csv = function (o) { return ev('getExportData')('csv', o); };
    const tick = function (c, x, p) { $('#emailAttachCSV').prop('checked', !!c); $('#emailAttachXLS').prop('checked', !!x); $('#emailAttachPDF').prop('checked', !!p); };
    const notes = function () { ev('updateEmailWarnings')(true); return $('#emailWarnings').text().replace(/\s+/g, ' '); };
    const near = function (a, b, pct) { return Math.abs(a - b) <= b * pct / 100; };
    const lim = function (n) { window.PENUMBRA_MAX_MESSAGE_BYTES = n; };
    const roughly = function (t) { const m = /roughly ([\d,]+) of the ([\d,]+) rows/.exec(t); return m ? [+m[1].replace(/,/g, ''), +m[2].replace(/,/g, '')] : null; };

    // ---- a table of `n` rows: a short column, one whose text gets longer down the table, one not shown; a totals line
    const COLS = ['ID', 'NOTE', 'HIDDEN'];
    const flat = function (n, o) {
        o = o || {};
        $('#resultsTable > thead').html('<tr id="tableHeader">' + COLS.map(function (c, i) { return '<th data-column="' + i + '" data-colname="' + c + '"' + (i === 2 ? ' style="display:none"' : '') + '>' + c + '</th>'; }).join('') + '</tr>');
        let h = '';
        for (let i = 0; i < n; i++) {
            h += '<tr' + (o.hide && i % o.hide === 0 ? ' class="search-hidden" style="display:none"' : '') + '><td data-column="0">R' + i + '</td><td data-column="1">' + (o.text ? o.text(i) : 'x'.repeat(20 + Math.floor(i / 10)) + ', "q"') + '</td><td data-column="2" style="display:none">' + 'h'.repeat(300) + '</td></tr>';
        }
        $('#resultsTable > tbody').html(h);
        $('#resultsTable > tfoot').html('<tr><td data-column="0">Total</td><td data-column="1">' + 't'.repeat(5000) + '</td><td data-column="2"></td></tr>');
    };
    flat(1000);
    window.__filled = []; window.__filledAll = 0;
    const s = csv({ sample: 40 }), lines = s.content.trim().split('\n');
    ok('sample: 40 rows, evenly spaced, as the file writes them, and the count of every row', s.rowCount === 1000 && lines.length === 41 && lines[0] === 'ID,NOTE' && lines[1].indexOf('R0,"xxx') === 0 && lines[2].indexOf('R25,') === 0 && lines[40].indexOf('R975,') === 0 && /, ""q"""$/.test(lines[1]), [s.rowCount, lines.length, lines.slice(0, 3)]);
    ok('sample: no totals line, and only its own rows are drawn', s.content.indexOf('ttttt') < 0 && window.__filled.join() === '40' && window.__filledAll === 0, [window.__filled, window.__filledAll]);
    const whole = csv();
    ok('the file itself is as before: every row, the totals line, every row drawn', whole.rowCount === 1000 && whole.content.trim().split('\n').length === 1002 && window.__filledAll === 1 && window.__filled.join() === '40', [whole.content.trim().split('\n').length, window.__filledAll]);

    // ---- a guess against the file
    tick(); ok('no file ticked, nothing to weigh', guess() === null, guess());
    tick(1);
    const g1 = guess(), real1 = size(whole.content) - 5010;
    ok('CSV: within 3% of the file', g1.files === 1 && near(g1.bytes, real1, 3), [g1.bytes, real1]);
    flat(1000, { text: function (i) { return String.fromCharCode(0x4E2D).repeat(30) + i; } });   // three bytes a letter
    const g2 = guess(), real2 = size(csv().content) - 5010;
    ok('CSV: weighed in bytes, not in letters', near(g2.bytes, real2, 3), [g2.bytes, real2]);
    flat(900, { hide: 3 });
    const g3 = guess(), real3 = size(csv().content) - 5010;
    ok('CSV: the rows the filter hides are not in it', csv().rowCount === 600 && near(g3.bytes, real3, 3), [g3.bytes, real3]);
    flat(12);
    const g4 = guess(), real4 = size(csv().content) - 5010;
    ok('CSV: a table of fewer rows than the sample is weighed whole', Math.abs(g4.bytes - real4) < 20, [g4.bytes, real4]);
    flat(1000);
    tick(0, 1); const x1 = guess(); tick(0, 0, 1); const p1 = guess(); tick(1, 1, 1); const all = guess();
    ok('two or three files add up', all.files === 3 && Math.round(all.bytes) === Math.round(g1.bytes + x1.bytes + p1.bytes) && x1.files === 1 && x1.bytes < g1.bytes && p1.bytes === 260 * 2000, [g1.bytes, x1.bytes, p1.bytes, all.bytes]);
    const keepP = window.Penumbra;
    window.Penumbra = { cards: { on: function () { return true; } } };
    const pc = [ev('_pnbEmailPdfCells')(), ev('_pnbEmailPdfCells')(true)]; tick(0, 0, 1);
    const p2 = guess();
    window.Penumbra = keepP;
    ok('cards on screen: a PDF is weighed by its pages; the check before Send still leaves it alone', pc[0] === null && pc[1].rows === 1000 && p2.bytes === 680 * 1000 + 130 * 2000, [pc, p2]);

    // ---- what the dialog says
    const cell = ev('_pnbEmailRowBytes')(false, false);   // a row of the body
    tick(); lim(400000);
    const t0 = notes(), r0 = roughly(t0);
    ok('notice: no file ticked: how many rows should fit, and what to do', r0 && r0[1] === 1000 && r0[0] > 50 && /should fit under the message size limit\. The email will carry what fits/.test(t0) && /Attach the report instead if recipients need every row\./.test(t0), t0);
    tick(1);
    const t1 = notes(), r1 = roughly(t1), wire = g1.bytes * 4 / 3 * 77 / 76;
    ok('notice: a file ticked: fewer rows, by what the file takes on its way (base64 and its line breaks), and why', r1 && r1[0] < r0[0] && Math.abs((r0[0] - r1[0]) * cell * ev('PENUMBRA_EMAIL_ENCODING_FACTOR') - wire) < 3 * cell && /beside the attached file \(about \d+ KB\)/.test(t1) && !/Attach the report instead/.test(t1), [r0, r1, cell, wire, t1]);
    tick(1, 1);
    const t2 = notes();
    ok('notice: two files are files', /beside the attached files \(about \d+ KB\)/.test(t2), t2);
    tick(1); lim(100000);
    const t3 = notes();
    ok('notice: a file too big for an email is said before anything is built, and no row count with it', /The attached file is likely to be about \d+ KB, and an email can carry 68 KB of attachments\. Untick it, or filter the table to fewer rows: over that size nothing is sent\./.test(t3) && !roughly(t3), t3);
    lim(Math.ceil(g1.bytes / 0.7) + 20);
    const edge = [/likely to be about/.test(notes())]; lim(Math.floor(g1.bytes / 0.7) - 20); edge.push(/likely to be about/.test(notes())); lim(100000);
    ok('notice: ...from the size share.php refuses (70% of its limit), not before', edge.join() === 'false,true', edge);
    tick(1, 1);
    ok('notice: ...files: untick one', /The attached files are likely to be about \d+ KB.* Untick one,/.test(notes()), notes());
    tick(1); lim(9728000);
    const t4 = notes();
    ok('notice: a table and a file that fit: how many rows, nothing about size', /^\S* ?1,000 rows will appear in the email body\.$/.test(t4.trim()), t4);
    lim(400000); tick(); notes();
    const before = roughly($('#emailWarnings').text());
    const seen = ['#emailAttachCSV', '#emailAttachXLS', '#emailAttachPDF'].map(function (id) {
        $(id).prop('checked', true).trigger('change');
        const r = roughly($('#emailWarnings').text().replace(/\s+/g, ' ')), big = /attached file is likely/.test($('#emailWarnings').text());
        $(id).prop('checked', false).trigger('change');
        return big || (!!r && r[0] < before[0]);
    });
    ok('notice: ticking any of the three files counts again at once', seen.join() === 'true,true,true', [before, seen]);

    // ---- groups, and a pivot
    $('#flat').hide(); $('#groupedResultsContainer').show().html(['A', 'B'].map(function (k, g) {
        let h = ''; for (let i = 0; i < 200; i++) h += '<tr data-row-index="' + (g * 200 + i) + '"><td data-column="0">R' + i + '</td><td data-column="1">' + 'y'.repeat(30 + g * 60) + '</td></tr>';
        return '<div class="group-wrapper group-leaf" data-group-key="' + k + '"><div class="group-content"><table><thead><tr><th data-column="0" data-colname="ID">ID</th><th data-column="1" data-colname="NOTE">NOTE</th></tr></thead><tbody>' + h + '</tbody></table></div></div>';
    }).join(''));
    tick(1);
    const g5 = guess(), real5 = size(csv().content);
    ok('groups: the CSV has every group\'s rows, open or not', near(g5.bytes, real5, 3) && csv().rowCount === 400, [g5 && g5.bytes, real5]);
    $('#groupedResultsContainer').hide(); $('#pivot-output-container').show();
    // two labels down the side (the first spans its rows), three values
    const P = [['College', 'Dept', 'A', 'B', 'C']]; let ph = '';
    for (let c = 0; c < 30; c++) for (let d = 0; d < 10; d++) {
        const v = ['College of ' + 'c'.repeat(8), 'Department ' + c + '-' + d, '1234', '"5', '$6,789'];
        P.push(v); ph += '<tr>' + v.map(function (x, i) { return i === 0 ? (d === 0 ? '<th rowspan="10">' + x + '</th>' : '') : '<td>' + x + '</td>'; }).join('') + '</tr>';
    }
    window.__pivot = P;
    $('#pivotResultTable').html('<thead><tr>' + P[0].map(function (x) { return '<th>' + x + '</th>'; }).join('') + '</tr></thead><tbody>' + ph + '<tr class="pivot-group-summary-row"><td>' + 'z'.repeat(9000) + '</td></tr></tbody>');
    const g6 = guess(), real6 = size(P.map(function (r) { return r.map(function (x) { return ev('escapeCsvCell')(x); }).join(','); }).join('\n'));
    ok('pivot: within 15% of its CSV (a label that spans rows is written on each; a group\'s summary is not)', near(g6.bytes, real6, 15), [g6 && g6.bytes, real6]);
    $('#pivotResultTable').empty();
    ok('nothing on screen: nothing to weigh, no error', guess() === null, guess());
    document.getElementById('out').textContent = JSON.stringify({ R: R, errs: window.__errs });
})().catch(function (e) { document.getElementById('out').textContent = JSON.stringify({ R: [{ name: 'the test run', ok: false, info: String(e && e.stack || e) }], errs: window.__errs }); });
