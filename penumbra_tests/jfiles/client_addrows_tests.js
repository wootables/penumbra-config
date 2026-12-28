// (2026-12-26, addfiles) The rows a file can go on: main.js's Penumbra.journalRows, over tables made here (rows_lift.py: setRows, setPasted, setKeyDirty). What
// typed words find, and which first; a file named after a row, and names that only look like one; what a row is told and sent with; when none can be picked.
//   py -3 client_add.py --tests client_addrows_tests.js [--app <app dir>]
var JR = window.Penumbra.journalRows, SEP = '\u241F';
function find(q, max) { return new Promise(function (r) { JR.find(q, max || 8, r); setTimeout(function () { r({ rows: [], more: false, exact: 'NO ANSWER' }); }, 5000); }); }
function named(n) { return new Promise(function (r) { JR.named(n, r); setTimeout(function () { r('NO ANSWER'); }, 5000); }); }
async function keys(q, max) { var f = await find(q, max); return f.rows.map(function (r) { return r.key; }).join(',') + (f.more ? '+' : '') + (f.exact ? ' =' + f.exact : ''); }
async function nm(list) { var o = []; for (var i = 0; i < list.length; i++) o.push((await named(list[i])) || '-'); return o.join(' '); }
var COLS = ['PROTOCOL', 'PI', 'TITLE', 'STATUS', '-SSN', 'NOTE_COL'];
var ROWS = [
    ['IACUC-21-123', 'Smith, Anna', 'Housing of mice', 'Approved', '111-22-3333', ''],
    ['IACUC-21-124', 'L\u00f3pez, Jos\u00e9', 'Rat study', 'Expired', '222-33-4444', 'sm'],
    ['IACUC-21-1234', 'Smithson, Bo', 'Zebrafish', 'In review', '333-44-5555', ''],
    ['IRB-7', 'Lee, Kim', 'Survey of <b>parents</b> &amp; schools', 'Approved', '444-55-6666', ''],
    ['', 'Nobody', 'A row whose key is empty', '', '', ''],
    ['SMITH-1', 'Park, Lee', 'Named smith by its key', 'Approved', '555-66-7777', '']
];

async function runFind() {
    setRows(COLS, ROWS);
    ok('AR-by-key', await keys('21-123') === 'IACUC-21-123,IACUC-21-1234', await keys('21-123'));
    ok('AR-key-before-others', await keys('smith') === 'SMITH-1,IACUC-21-123,IACUC-21-1234', await keys('smith'));
    ok('AR-very-key-first', await keys('iacuc-21-123') === 'IACUC-21-123,IACUC-21-1234 =IACUC-21-123', await keys('iacuc-21-123'));
    ok('AR-key-other-marks', await keys('IACUC 21 123') === 'IACUC-21-123,IACUC-21-1234 =IACUC-21-123' && await keys('  iacuc-21-124 ') === 'IACUC-21-124 =IACUC-21-124', await keys('IACUC 21 123') + ' / ' + await keys('  iacuc-21-124 '));
    // a key of two columns, typed (or pasted) as the list shows it
    setRows(['PROTOCOL', 'YEAR', 'PI'], [['IRB-7', '2024', 'Park'], ['IRB-7', '2025', 'Lee'], ['IRB-8', '2024', 'Kim']], ['PROTOCOL', 'YEAR']);
    var k2 = 'IRB-7' + SEP + '2024', shown = (await find('irb-7')).rows[0].head;
    ok('AR-key-as-it-is-shown', shown === 'IRB-7 \u00b7 2024' && await keys(shown) === k2 + ' =' + k2 && await keys('irb-7 2024') === k2 + ' =' + k2, shown + ' / ' + await keys(shown) + ' / ' + await keys('irb-7 2024'));
    setRows(['ID', 'A'], [['X-ABC-1', 'a'], ['ABC-2', 'b'], ['Y-ABC-3', 'c'], ['ABC-4', 'd']]);
    ok('AR-key-that-begins-with-it', await keys('abc') === 'ABC-2,ABC-4,X-ABC-1,Y-ABC-3', await keys('abc'));
    setRows(COLS, ROWS);
    ok('AR-several-words', await keys('smith mice') === 'IACUC-21-123' && await keys('approved lee') === 'IRB-7,SMITH-1', await keys('smith mice') + ' / ' + await keys('approved lee'));
    ok('AR-key-and-column', await keys('irb survey') === 'IRB-7', await keys('irb survey'));
    ok('AR-accents', await keys('lopez jose') === 'IACUC-21-124' && await keys('L\u00d3PEZ') === 'IACUC-21-124', await keys('lopez jose'));
    ok('AR-plain-text-of-a-cell', await keys('parents & schools') === 'IRB-7' && await keys('<b>') === '', await keys('parents & schools'));
    ok('AR-hidden-column-not-searched', await keys('111-22-3333') === '' && await keys('222-33') === '', await keys('111-22-3333'));
    ok('AR-row-without-a-key', await keys('nobody') === '' && (await find('', 20)).rows.length === 5, await keys('nobody'));
    var f = await find('', 3), g = await find('', 5);
    ok('AR-nothing-typed-first-rows', f.rows.map(function (r) { return r.key; }).join() === 'IACUC-21-123,IACUC-21-124,IACUC-21-1234' && f.more === true && g.rows.length === 5 && g.more === false && f.exact === null, f.rows.length + ' ' + f.more + ' / ' + g.rows.length + ' ' + g.more);
    ok('AR-more', await keys('approved', 2) === 'IACUC-21-123,IRB-7+' && await keys('approved', 3) === 'IACUC-21-123,IRB-7,SMITH-1', await keys('approved', 2) + ' / ' + await keys('approved', 3));
    ok('AR-more-of-the-keys', await keys('iacuc', 2) === 'IACUC-21-123,IACUC-21-124+' && await keys('iacuc', 3) === 'IACUC-21-123,IACUC-21-124,IACUC-21-1234', await keys('iacuc', 2) + ' / ' + await keys('iacuc', 3));
    var r = (await find('irb')).rows[0], s = (await find('zebrafish')).rows[0], h = (await find('expired')).rows[0];
    ok('AR-told-by', r.head === 'IRB-7' && r.rest === 'Lee, Kim \u00b7 Survey of parents & schools \u00b7 Approved' && r.hit === '' && s.hit === '' && h.hit === '', JSON.stringify(r) + JSON.stringify(h));
    setRows(['ID', 'A', 'B', 'C', 'D', 'E'], [['1001', 'one', 'two', 'three', 'four words to find here', 'x'], ['1002', '', 'two', '', 'four', 'five']]);
    var d = (await find('words')).rows[0], e = (await find('1002')).rows[0], long = 'start ' + 'pad '.repeat(30) + 'needle ' + 'pad '.repeat(30);
    ok('AR-where-it-was-found', d.rest === 'one \u00b7 two \u00b7 three' && d.hit === 'D: four words to find here' && e.rest === 'two \u00b7 four \u00b7 five', JSON.stringify(d) + ' ' + e.rest);
    setRows(['ID', 'A', 'B', 'C', 'D'], [['1001', 'one', 'two', 'three', long]]);
    d = (await find('needle')).rows[0];
    ok('AR-found-far-in-a-long-value', /^D: \u2026.*needle.*\u2026$/.test(d.hit) && d.hit.length < 75, d.hit);
    // signs that look like a tag are words of the value: shown whole, in the list, the tip and where it was found
    var was = ROWS, EM = '\ud83d\ude00'; setRows(COLS, [['K-1000', 'Ages &lt;18 and &gt;65', 'a', 'b', '', 'x'], ['K-2000', 'P', 'c', 'd', '', 'Dose &lt;5 mg and &gt;2 ml'], ['K-3000', 'x'.repeat(58) + EM + 'y'.repeat(40), 'e', 'f', '', 'z'.repeat(30) + EM + 'q'.repeat(18) + ' needle ' + 'w'.repeat(32) + EM + EM], ['K-4000', 'x'.repeat(78) + EM + 'y'.repeat(9), 'g', 'h', '', '']]);
    var l1 = await find('k-1000'), l2 = await find('dose'), l3 = await find('needle'), whole = function (t) { return !/[\ud800-\udbff](?![\udc00-\udfff])|(?:^|[^\ud800-\udbff])[\udc00-\udfff]/.test(t); };
    ok('AR-less-than-is-text', l1.rows[0].rest.indexOf('Ages <18 and >65 \u00b7 a') === 0 && l2.rows[0].hit === 'NOTE_COL: Dose <5 mg and >2 ml' && JR.info('K-1000').tip.indexOf('PI: Ages <18 and >65\n') > 0, JSON.stringify(l1.rows[0]) + JSON.stringify(l2.rows[0]));
    ok('AR-no-half-letters', /needle/.test(l3.rows[0].hit) && whole(l3.rows[0].hit) && whole(l3.rows[0].rest) && l3.rows[0].rest.indexOf('x'.repeat(58) + '\u2026 ') === 0 && whole(JR.info('K-4000').tip) && /^\u2026q/.test(l3.rows[0].hit.slice(10)) && /w\u2026$/.test(l3.rows[0].hit), JSON.stringify(l3.rows[0]) + JSON.stringify(JR.info('K-4000').tip));
    setRows(COLS, was);
    setRows(['ID', 'J'], [['1001', '@@JSON[{"A":"nested"}]'], ['1002', 'plain']]);
    ok('AR-nested-table-no-text', await keys('nested') === '' && (await find('1001')).rows[0].rest === '', await keys('nested'));
    // white space as a reader sees it, whatever kind the value holds
    setRows(['ID', 'A', 'B', 'C'], [['WS-1', ' led  by\tKim ', 'one\u00a0two', 'plain words'], ['WS-2', 'x\ny', ' first', 'last ']]);
    l1 = await find('ws-1'); l2 = await find('ws-2'); ok('AR-white-space', l1.rows[0].rest === 'led by Kim \u00b7 one two \u00b7 plain words' && l2.rows[0].rest === 'x y \u00b7 first \u00b7 last', l1.rows[0].rest + ' / ' + l2.rows[0].rest);
    // two keys that read the same: none of them is the one meant, unless it is typed as it is
    setRows(['ID', 'A'], [['AB-1', 'x'], ['ab 1', 'y']]);
    ok('AR-exact-only-one', await keys('ab 1') === 'AB-1,ab 1' && await keys('ab-1') === 'AB-1 =AB-1', await keys('ab 1') + ' / ' + await keys('ab-1'));
    // stopped: it never answers; asked anew after the rows are others
    var got = 0, stop = JR.find('ab', 8, function () { got++; }); stop(); await wait(50);
    setRows(['ID', 'A'], [['ZZ-9', 'x']]);
    ok('AR-stopped-and-fresh', got === 0 && await keys('zz') === 'ZZ-9' && await keys('ab') === '', got + ' ' + await keys('zz'));
    var late = 0; JR.find('zz', 8, function () { late = 1; }); var atOnce = late; await wait(30);
    ok('AR-answers-later-never-at-once', atOnce === 0 && late === 1, atOnce + ' ' + late);
}
async function runNamed() {
    setRows(COLS, ROWS);
    var a = await nm(['IACUC-21-123.pdf', 'iacuc21_123 renewal.pdf', 'Smith IACUC 21 123 (signed).PDF', 'IACUC-21-1234.pdf', 'renewal of IACUC-21-124 v2.docx']);
    ok('AN-key-in-the-name', a === 'IACUC-21-123 IACUC-21-123 IACUC-21-123 IACUC-21-1234 IACUC-21-124', a);
    a = await nm(['IACUC-211-23.pdf', 'IACUC-21-12.pdf', 'IACUC-21-12345.pdf', 'Budget 2027.xlsx', 'xIACUC-21-123.pdf', '', '.pdf']);
    ok('AN-only-looks-like-one', a === '- - - - - - -', a);
    a = await nm(['IACUC-21-123 and IACUC-21-124.pdf', 'IACUC-21-123 IACUC-21-123.pdf']);
    ok('AN-two-rows-none', a === '- IACUC-21-123', a);
    a = await nm(['IRB-7.pdf', 'irb7 consent.pdf', 'IRB 7.2.pdf']);
    ok('AN-short-key', a === 'IRB-7 IRB-7 IRB-7', a);
    setRows(['ID'], [['7'], ['12'], ['2027'], ['120'], ['x1'], ['ab'], ['abcd'], ['abcde'], ['a123']]);
    a = await nm(['7.pdf', 'Budget 12.pdf', 'Budget 2027.xlsx', 'Page 120.pdf', 'x1.pdf', 'ab.pdf', 'abcd.pdf', 'abcde.pdf', 'a123.pdf']);
    ok('AN-too-short-to-tell', a === '- - - - - - - abcde a123', a);
    setRows(['ID'], [['20261226'], ['12262026'], ['26122026'], ['261226'], ['2026-12'], ['12-26-2026'], ['2026-12-26'], ['20269926'], ['123456'], ['98765'], ['12-2026']]);
    a = await nm(['Scan 20261226.pdf', 'Scan 12262026.pdf', 'Scan 26122026.pdf', 'Scan 261226.pdf', 'Scan 2026-12.pdf', 'Scan 12-26-2026.pdf', 'Scan 2026-12-26.pdf', 'Scan 12-2026.pdf']);
    ok('AN-a-date-is-no-key', a === '- - - - - - - -', a);
    a = await nm(['Scan 20269926.pdf', 'Doc 98765.pdf']);
    ok('AN-numbers-that-are-no-date', a === '20269926 98765', a);
    setRows(['PROT', 'YR', 'WHO'], [['P-100', '3', 'Smith'], ['P-100', '4', 'Lee'], ['P-200', '3', 'Park']], ['PROT', 'YR']);
    a = await nm(['P-100 year 3.pdf', '4_P100.pdf', 'P-100.pdf', 'P-200-3.pdf', 'P-200 year 4.pdf']);
    ok('AN-every-part-of-a-key', a === ['P-100', '3'].join(SEP) + ' ' + ['P-100', '4'].join(SEP) + ' - ' + ['P-200', '3'].join(SEP) + ' -', a);
    ok('AR-key-of-two-parts', await keys('p-100 3') === ['P-100', '3'].join(SEP) + ' =' + ['P-100', '3'].join(SEP) && (await find('p-200')).rows[0].head === 'P-200 \u00b7 3', await keys('p-100 3') + ' ' + (await find('p-200')).rows[0].head);
    setRows(['PROT', 'YR', 'WHO'], [['', '', 'Blankman'], ['P-1', '2', 'Other']], ['PROT', 'YR']);
    ok('AR-key-of-blank-parts', await keys('blankman') === '' && (await find('', 9)).rows.length === 1, await keys('blankman'));
    setRows(['ID'], [['21-1234'], ['21-1234-B'], ['OTHER-9999']]);
    a = await nm(['21-1234-B.pdf', '21-1234.pdf', '21-1234 C.pdf']);
    ok('AN-the-longer-key-wins', a === '21-1234-B 21-1234 21-1234', a);
    setRows(['ID', 'A'], [['Pr\u00f6j-77\u00c9', 'x'], ['\u65e5\u672c\u8a9e-12', 'y']]);
    a = await nm(['proj-77e.pdf', 'PR\u00d6J 77\u00c9.pdf', '\u65e5\u672c\u8a9e 12.pdf']);
    ok('AN-accents-and-other-scripts', a === 'Pr\u00f6j-77\u00c9 Pr\u00f6j-77\u00c9 \u65e5\u672c\u8a9e-12', a);
    setRows(['ID'], [['constructor'], ['toString'], ['__proto__']]);
    a = await nm(['constructor.pdf', 'toString.pdf', 'proto notes.pdf', 'hasOwnProperty.pdf']);
    ok('AN-names-of-an-object', a === 'constructor toString __proto__ -', a);
}
async function runInfo() {
    var long = 'L'.repeat(200);
    setRows(['PROTOCOL', 'PI', 'TITLE', 'STATUS', '-SSN', 'MORE'], [['IACUC-21-123', 'Smith, Anna', 'Housing <i>of</i> mice', long, '111-22-3333', '']].concat(ROWS.slice(1, 3)));
    var i = JR.info('IACUC-21-123'), p = i.post, snap = JSON.parse(p.row_snapshot);
    ok('AI-what-it-is-sent-with', p.row_key === 'IACUC-21-123' && p.key_cols === '["PROTOCOL"]' && /IACUC-21-123/.test(p.row_snapshot) && /Smith, Anna/.test(p.row_snapshot) && Object.keys(p).join() === 'row_key,key_cols,row_snapshot', JSON.stringify(p).slice(0, 260));
    ok('AI-its-tip', /^PROTOCOL: IACUC-21-123\nPI: Smith, Anna\nTITLE: Housing of mice\nSTATUS: L+\u2026?$/.test(i.tip) && i.tip.indexOf('SSN') < 0 && i.tip.indexOf('111-22') < 0 && i.tip.length < 220, i.tip);
    ok('AI-no-such-row', JR.info('IACUC-99') === null && JR.info('') === null && JR.info(null) === null, String(JR.info('IACUC-99')));
    ok('AI-cols', JR.cols() === '["PROTOCOL"]', JR.cols());
    // the same rows, known by another column since
    var k1 = await keys('mice'); window._penumbraJournalKeyColumns = ['PI']; var k2 = await keys('mice'), c2 = JR.cols(), i2 = JR.info('Smith, Anna'); window._penumbraJournalKeyColumns = ['PROTOCOL'];
    ok('AR-known-by-another-column', k1 === 'IACUC-21-123' && k2 === 'Smith, Anna' && c2 === '["PI"]' && !!i2 && i2.post.key_cols === '["PI"]' && await keys('mice') === 'IACUC-21-123', k1 + ' ' + k2 + ' ' + c2);
    ok('AW-can', JR.why() === '', JR.why());
    setPasted(1);
    ok('AW-pasted-rows-not-offered', await keys('iacuc') === 'IACUC-21-123' && JR.info('IACUC-21-124') === null && (await named('IACUC-21-124.pdf')) === null, await keys('iacuc'));
    setPasted(Infinity);
    ok('AW-pasted-rows-posted', await keys('iacuc') === 'IACUC-21-123,IACUC-21-124,IACUC-21-1234', await keys('iacuc'));
    setKeyDirty(true); var w = JR.why(); setKeyDirty(false);
    ok('AW-key-not-saved', /Save the report first/.test(w), w);
    setRows(['ID', 'A'], [['1', 'x'], ['1', 'y']]); w = JR.why();
    ok('AW-key-twice', /same key \(ID\)/.test(w), w);
    setRows(['ID', 'A'], []); w = JR.why();
    ok('AW-no-rows', w === 'The report shows no rows now.', w);
    setRows(['ID', 'A'], [['1', 'x']], ['GONE']); w = JR.why();
    ok('AW-column-gone', /no longer has the column.*GONE/.test(w), w);
    setRows(['ID', 'A'], [['1', 'x']]);
    window._penumbraJournalRowNotes = false; var n1 = JR.why(); window._penumbraJournalRowNotes = true;
    window._penumbraJournalHidden = true; var n2 = JR.why(); window._penumbraJournalHidden = false;
    var kc = window._penumbraJournalKeyColumns; window._penumbraJournalKeyColumns = []; var n3 = JR.why(); window._penumbraJournalKeyColumns = kc;
    ok('AW-no-row-notes-here', n1 === null && n2 === null && n3 === null && JR.why() === '', [n1, n2, n3].join());
    // a key too long to keep notes under is not offered
    setRows(['ID', 'A'], [['K' + 'k'.repeat(1001), 'needle'], ['SHORT-1', 'needle']]);
    ok('AW-key-too-long', await keys('needle') === 'SHORT-1', (await keys('needle')).slice(0, 60));
    setRows(['ID', 'A'], [['W-' + 'w'.repeat(300), 'needle']]);
    var h = (await find('needle')).rows[0].head;
    ok('AR-a-long-key-is-cut', h.length === 120 && /\u2026$/.test(h), h.length);
}
async function runSlices() {   // a clock that goes on by a millisecond each time it is looked at: the walk stops for a moment again and again
    var rows = []; for (var i = 0; i < 3200; i++) rows.push(['R-' + (1000 + i), 'x']); setRows(['ID', 'A'], rows);
    var now = performance.now.bind(performance), set = window.setTimeout, t = now(), n = 0;
    performance.now = function () { return t += 1; }; window.setTimeout = function (f, ms) { if (ms === 0) n++; return set.apply(window, arguments); };
    var f = await find('r-4199'); performance.now = now; window.setTimeout = set;
    ok('AB-a-moment-at-a-time', f.exact === 'R-4199' && n >= 20 && n < 400, n + ' times');
}
async function runAtOnce() {   // many files picked at once: one pass over the rows for all their names; one that is not asked any more is not told
    var rows = []; for (var i = 0; i < 3000; i++) rows.push(['R-' + (5000 + i), 'x']);
    setRows(['ID', 'A'], rows);
    var split = String.prototype.split, n = 0, got = []; String.prototype.split = function (a) { if (a === SEP) n++; return split.apply(this, arguments); };
    var ask = function (k) { return new Promise(function (r) { var stop = JR.named('R-' + k + ' a.pdf', function (key) { got.push(key); r(); }); if (k === 5003) { stop(); r(); } setTimeout(r, 5000); }); };
    await Promise.all([5001, 5002, 5003, 5004, 5005, 5006].map(ask)); await named('R-7999.pdf'); String.prototype.split = split;
    ok('AN-many-names-in-one-pass', n > 3000 && n < 10000, n + ' keys taken apart');
    ok('AN-many-names-at-once', got.join() === 'R-5001,R-5002,R-5004,R-5005,R-5006', got.join());
    var late = 0, stop = JR.named('R-5001.pdf', function () { late++; }); stop(); await wait(30); ok('AN-stopped-after-the-pass', late === 0, late);
}
async function runBig() {   // many rows: it never stands still for them, and other work goes on between
    var rows = []; for (var i = 0; i < 24000; i++) rows.push(['PRJ-' + (100000 + i), 'Person ' + (i % 500), 'Title of the project number ' + i, i % 3 ? 'Open' : 'Closed']);
    setRows(['ID', 'WHO', 'TITLE', 'STATE'], rows);
    var f = await find('prj-123999'), g = await find('person 499 closed', 8), n = await named('PRJ-110007 budget.xlsx');
    ok('AB-found-among-many', f.exact === 'PRJ-123999' && f.rows.length === 1 && g.rows.length === 8 && g.more === true && n === 'PRJ-110007', f.exact + ' ' + g.rows.length + ' ' + n);
}
(async function () {
    try { await runFind(); await runNamed(); await runInfo(); await runSlices(); await runAtOnce(); await runBig(); }
    catch (e) { NF++; RES.push('FAIL the checks stopped: ' + e.message + ' ' + String(e.stack).split('\n').slice(1, 4).join(' | ')); }
    log(RES.join('\n')); log('TOTAL pass=' + NP + ' fail=' + NF);
})();
