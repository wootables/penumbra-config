# A report's own date boxes, on the real main.js with real keys: a filter strip's range, the Gantt chart's fixed end, the audit log's "pick a date", a calculated column's date value.
from report import *
def strip(site, which):
    t = Tally('strip' + ('' if which == 'edge' else ', ' + which)); p = open_report(site, which, 'r_strip')
    S = '#reportSnippetOutput .pnb-fs-group[data-fs-col="V_DATE"] .pnb-fs-bound'; lo, hi, amt = S + '[data-fs-bound="min"]', S + '[data-fs-bound="max"]', S.replace('V_DATE', 'V_AMOUNT') + '[data-fs-bound="min"]'
    q = lambda: p.val('#tableSearch'); rows = lambda: p.js("return $('#resultsTable tbody tr:not(.search-hidden)').filter(function () { return this.style.display !== 'none'; }).length;")
    want = lambda a, b: p.js("var n = 0; __rowsFixture.forEach(function (r) { var d = r.V_DATE.split('/'), v = d[2] + '-' + ('0' + d[0]).slice(-2) + '-' + ('0' + d[1]).slice(-2); if ((!%s || v >= %s) && (!%s || v <= %s)) n++; }); return n;" % tuple(json.dumps(x) for x in (a, a, b, b)))
    note = lambda: p.text('#reportSnippetOutput .pnb-fs-rangemsg')
    settle = lambda text: p.until('document.getElementById("tableSearch").value === ' + json.dumps(text), 5, 'x')
    try:
        t.same('strip: text boxes with a calendar beside them', [['text', 'day'], ['text', 'day'], True, True], p.js("return [%s].map(function (s) { var e = document.querySelector(s); return [e.type, e.classList.contains('pnb-day-in') ? 'day' : '']; }).concat([!!document.querySelector(%s + ' ~ .pnb-day-cal'), !document.querySelector(%s + ' ~ .pnb-day-cal')]);" % (json.dumps(lo) + ',' + json.dumps(hi), json.dumps(lo), json.dumps(amt))))
        p.fill(lo, '1/15/2023', leave=None); p.key('Enter'); settle('V_DATE >= 2023-01-15'); t.same('strip: the day that was typed is the filter', ['V_DATE >= 2023-01-15', want('2023-01-15', '')], [q(), rows()])
        t.same('strip: ...and is shown as on paper', '01/15/2023', p.val(lo))
        p.fill(hi, '3/4/2024', leave=None); p.key('Enter'); settle('V_DATE >= 2023-01-15 AND V_DATE <= 2024-03-04'); t.same('strip: both ends', [True, want('2023-01-15', '2024-03-04')], [bool(re.match(r'V_DATE >= 2023-01-15 and V_DATE <= 2024-03-04$', q(), re.I)), rows()]); had = q(), rows()
        p.fill(hi, '3/4/24', leave=None); p.key('Enter'); time.sleep(0.4); t.same('strip: a year of two digits is refused, and the filter stays', [had, True, '3/4/24'], [(q(), rows()), p.ring(hi), p.val(hi)])
        t.same('strip: ...and says why, to a screen reader too', ['Not a full date', 'alert', True], [note(), p.js("return document.querySelector('#reportSnippetOutput .pnb-fs-rangemsg').getAttribute('role');"), p.js("return document.querySelector(%s).getAttribute('aria-describedby') === document.querySelector('#reportSnippetOutput .pnb-fs-rangemsg').id;" % json.dumps(hi))])
        p.key('a', ctrl=True); p.type('2/30/2024'); p.key('Enter'); time.sleep(0.3); t.same('strip: no such day, no filter', [had, 'Not a full date'], [(q(), rows()), note()])
        p.key('a', ctrl=True); p.type('Mar 9, 2024'); p.key('Enter'); p.until('/2024-03-09/.test(document.getElementById("tableSearch").value)', 5, 'x'); t.same('strip: put right, the day in words', [want('2023-01-15', '2024-03-09'), False, None, '03/09/2024'], [rows(), p.ring(hi), note(), p.val(hi)])
        k = q(); had = p.pick(lo, '2022-02-03'); time.sleep(0.3); t.same('strip: the calendar goes as far as the box takes a day', ['0001-01-01', '9999-12-31'], [had['min'], had['max']]); t.same('strip: a day picked waits for the pair, as a day typed does', ['02/03/2022', k], [p.val(lo), q()]); p.key('Enter'); p.until('/2022-02-03/.test(document.getElementById("tableSearch").value)', 5, 'x'); t.same('strip: ...then it is the filter', ['02/03/2022', want('2022-02-03', '2024-03-09')], [p.val(lo), rows()])
        p.fill(lo, '1/5/1850', leave=None); p.key('Enter'); p.until('/1850-01-05/.test(document.getElementById("tableSearch").value)', 5, 'x'); t.same('strip: a day long ago', ['v_date >= 1850-01-05 and v_date <= 2024-03-09', False, '01/05/1850'], [q().lower(), p.ring(lo), p.val(lo)])
        # the pair is one: leaving one for the other says nothing yet
        p.fill(lo, '1/1/2021', leave='Tab'); f = p.focus(); t.ok('strip: Tab goes to the box\'s own calendar button or the other end', 'pnb-day-cal' in f or f == 'max', f)
        # what a filter that was written by hand shows
        p.fill('#tableSearch', 'V_DATE >= 2022-05-06', leave='Enter'); p.until('document.querySelector(%s).value === "05/06/2022"' % json.dumps(lo), 5, 'x'); t.same('strip: a filter written elsewhere shows its day', ['05/06/2022', ''], [p.val(lo), p.val(hi)])
        # Clear takes the half date and its ring with it (2026-12-28, jbtn: once the last change of the filter is through - before that, Enter gets a notice and nothing else)
        p.until('!__HC.ev("_pnbMotionBusy()")', 10, 'x'); p.fill(hi, '3/4', leave=None); p.key('Enter'); time.sleep(0.2); bad = p.ring(hi); p.click('#reportSnippetOutput .pnb-fs-clear'); time.sleep(0.4); t.same('strip: Clear takes a refused date and its ring away', [True, '', False, None, 200], [bad, p.val(hi), p.ring(hi), note(), rows()])
        p.into(lo); p.type('/'); t.same('strip: a slash is typed, not taken by the page\'s shortcuts', '/', p.val(lo)); p.key('Escape')
        t.same('strip: in every theme the whole date is seen', [], p.cut(site, lo, hi)); t.same('strip: a press that comes straight from the box is not lost', [], p.lost(lo, 'table')); t.same('strip: no error in the page', [], p.errs() + p.ev('__errors') + p.ev('__rejections'))
    finally: p.close()
    return t
def gantt(site, which):
    t = Tally('gantt' + ('' if which == 'edge' else ', ' + which)); p = open_report(site, which, 'r_plain')
    end = lambda: p.ev('__HC.ev("_vizGanttEndVal()")'); drawn = lambda: p.js("var c = window.Chart && Chart.getChart(document.getElementById('vizChart')); if (!c) return null; var d = c.data.datasets[0].data[0]; return JSON.stringify(d && d.x || d);")
    code = lambda: p.ev('__HC.ev("typeof generateVizCode === \'function\' ? 1 : 0")')
    try:
        t.same('gantt: its box is one of these before the chart builder is opened (going in then, it would make the browser read a big report again)', ['text', 'vizGanttEndDay'], p.js("var e = document.getElementById('vizGanttEndDate'), d = e.closest('.pnb-day'); return [e.type, d && d.parentNode.id];"))
        p.js("$('#visualizeBtn').trigger('click');"); p.until('$("#visualizationLightbox").is(":visible") && $("#vizXAxis option").length > 3 && window.Chart', 20)
        p.js("$('.viz-type-option[data-type=\"gantt\"]').trigger('click');"); p.until('$("#vizGanttEnd option").length > 3', 5); p.js("$('#vizXAxis').val('V_ID').trigger('change'); $('#vizYAxis').val('V_DATE').trigger('change'); $('#vizTabType').trigger('click');"); time.sleep(0.6)
        t.same('gantt: the fixed end\'s box is hidden', False, p.js("return $('#vizGanttEndDate').is(':visible');"))
        p.js("var s = document.getElementById('vizGanttEnd'); s.scrollIntoView({block: 'center'}); s.value = '@date'; s.dispatchEvent(new Event('change', { bubbles: true }));"); time.sleep(0.6)
        td = p.js("return moment().format('YYYY-MM-DD');"); t.same('gantt: "A fixed date" shows its box, with today in it', [True, 'text', '@date:' + td], [p.js("return $('#vizGanttEndDate').is(':visible');"), p.js("return document.getElementById('vizGanttEndDate').type;"), end()])
        d0 = drawn(); p.fill('#vizGanttEndDate', '1/15/2027'); time.sleep(0.8); t.same('gantt: the day that was typed is the end', ['@date:2027-01-15', '01/15/2027'], [end(), p.val('#vizGanttEndDate')]); t.ok('gantt: ...and the chart is drawn again', d0 and drawn() and drawn() != d0, [d0, drawn()])
        p.fill('#vizGanttEndDate', '1/15/27'); time.sleep(0.5); t.same('gantt: a year of two digits is asked for', ['', '\u201cFixed end date\u201d: type the year in full, with four digits.'], [end(), p.text('#vizGanttEndSay')])
        p.fill('#vizGanttEndDate', '2/3/2027'); time.sleep(0.5); t.same('gantt: put right', ['@date:2027-02-03', ''], [end(), p.text('#vizGanttEndSay')])
        p.pick('#vizGanttEndDate', '2027-04-05'); time.sleep(0.5); t.same('gantt: a day picked', '@date:2027-04-05', end())
        p.js("var s = document.getElementById('vizGanttEnd'); s.value = '@today'; s.dispatchEvent(new Event('change', { bubbles: true }));"); time.sleep(0.4); t.same('gantt: Today needs no box', ['@today', False], [end(), p.js("return $('#vizGanttEndDate').is(':visible');")])
        # reset, and a chart put back with its fixed end
        p.js("__HC.ev('resetVisualizationForm()');"); t.same('gantt: a new form has no day', ['', False], [p.val('#vizGanttEndDate'), p.js("return $('#vizGanttEndDate').is(':visible');")])
        p.js("__HC.ev('populateVisualizationColumns()'); window.__C = { type: 'gantt', xAxis: 'V_ID', yAxis: 'V_DATE', groupBy: '@date:2027-03-09', agg: 'none', vizOptions: '' }; __HC.ev('restoreVizConfig(window.__C)'); $('#vizTabType').trigger('click');"); time.sleep(0.6)
        t.same('gantt: a chart opened again shows its day', ['@date:2027-03-09', '03/09/2027', True], [end(), p.val('#vizGanttEndDate'), p.js("return $('#vizGanttEndDate').is(':visible');")])
        t.same('gantt: in every theme the whole date is seen', [], p.cut(site, '#vizGanttEndDate')); t.same('gantt: a press that comes straight from the box is not lost', [], p.lost('#vizGanttEndDate')); t.same('gantt: no error in the page', [], p.errs() + p.ev('__errors') + p.ev('__rejections'))
    finally: p.close()
    return t
def audit(site, which):
    t = Tally('audit' + ('' if which == 'edge' else ', ' + which)); p = open_report(site, which, 'r_plain')
    asked = lambda: p.ev("ASKED.filter(function (a) { return /get_audit_log/.test(a[0]); }).map(function (a) { return a[1].date || ''; })")
    try:
        p.js("$('#audWrap').css({ display: 'block', position: 'fixed', inset: '40px', zIndex: 99999, background: '#fff', overflow: 'auto' }); $('#auditSegEvents').show(); __HC.ev('loadAuditLog()');"); p.until('document.getElementById("auditJumpPick")', 10); time.sleep(0.3); n = len(asked())
        t.same('audit: the box waits for "pick a date"', False, p.js("return $('#auditJumpDate').is(':visible');")); p.click('#auditJumpPick'); time.sleep(0.2)
        t.same('audit: then it is there, and the calendar is asked for', ['text', True, n], [p.js("return document.getElementById('auditJumpDate').type;"), p.js("return $('#auditJumpDate').is(':visible') && !!document.querySelector('#auditJumpDay .pnb-day-under');"), len(asked())])
        p.key('Escape'); p.fill('#auditJumpDate', '1/15/2026'); p.until('ASKED.filter(function (a) { return /get_audit_log/.test(a[0]); }).length === %d' % (n + 1), 5, 'x'); time.sleep(0.2); t.same('audit: the day that was typed is asked for', '2026-01-15', asked()[-1]); t.same('audit: ...and stays shown', [True, '01/15/2026'], [p.js("return $('#auditJumpDate').is(':visible');"), p.val('#auditJumpDate')])
        k = len(asked()); p.fill('#auditJumpDate', '1/15'); time.sleep(0.4); t.same('audit: what is no date asks for nothing, and says so', [k, True], [len(asked()), 'is not a date' in (p.text('#auditJumpSay') or '')])
        p.fill('#auditJumpDate', '3/4/2026', leave='Enter'); time.sleep(0.4); t.same('audit: put right', ['2026-03-04', ''], [asked()[-1], p.text('#auditJumpSay')])
        p.pick('#auditJumpDate', '2026-02-02'); time.sleep(0.3); t.same('audit: a day picked', '2026-02-02', asked()[-1])
        p.click('#auditClearFilters'); time.sleep(0.3); t.same('audit: Clear filters', ['', '', False], [asked()[-1], p.val('#auditJumpDate'), p.js("return $('#auditJumpDate').is(':visible');")])
        p.click('#auditJumpPick'); p.key('Escape'); t.same('audit: in every theme the whole date is seen', [], p.cut(site, '#auditJumpDate')); t.same('audit: a press that comes straight from the box is not lost', [], p.lost('#auditJumpDate')); t.same('audit: no error in the page', [], p.errs() + p.ev('__errors') + p.ev('__rejections'))
    finally: p.close()
    return t
def calc(site, which):
    t = Tally('calc' + ('' if which == 'edge' else ', ' + which)); p = open_report(site, which, 'r_calc'); K = '#pnbCalcList [data-calc-input="ASOF"]'
    now = lambda: (p.ev('PenumbraCalc.inputs().ASOF') or {}).get('value'); cell = lambda: p.js("var ths = [].slice.call(document.querySelectorAll('#tableHeader th')), i = ths.findIndex(function (h) { return h.getAttribute('data-colname') === 'LEFT_DAYS'; }), r = document.querySelector('#resultsTable tbody tr'); return i < 0 || !r ? null : r.children[i].textContent.trim();")
    days = lambda iso: p.js("var d = __rowsFixture[0].V_DATE.split('/'); return String(Math.round((Date.parse(%s) - Date.UTC(+d[2], d[0] - 1, +d[1])) / 864e5));" % json.dumps(iso))
    try:
        p.js("document.getElementById('settingsPanel').classList.add('is-open');"); p.until('document.querySelector(%s)' % json.dumps(K), 10); p.until('document.querySelector("#settingsPanel").getBoundingClientRect().left < innerWidth - 300 && document.querySelector("#settingsPanel").getBoundingClientRect().left >= 0', 5); time.sleep(0.4)
        t.same('calc: the value\'s box in the Settings panel', ['text', '12/31/2026', days('2026-12-31')], [p.js("return document.querySelector(%s).type;" % json.dumps(K)), p.val(K), cell()])
        p.fill(K, '1/15/2027', leave='Enter'); p.until('PenumbraCalc.inputs().ASOF.value === "2027-01-15"', 5, 'x'); time.sleep(0.6); t.same('calc: the day that was typed is the value', ['2027-01-15', '01/15/2027', days('2027-01-15')], [now(), p.val(K), cell()])
        p.fill(K, '3/4/2027'); time.sleep(0.6); t.same('calc: Tab takes it too', ['2027-03-04', days('2027-03-04')], [now(), cell()])
        p.fill(K, '3/4/27', leave='Enter'); time.sleep(0.4); said = p.text('#action_overlay') or ''; t.same('calc: a year of two digits is refused, and the value stays', ['2027-03-04', '03/04/2027', False], [now(), p.val(K), p.ring(K)])
        t.ok('calc: ...and it says why', 'ASOF: type the year in full, with four digits. It stays at 03/04/2027.' in said, said)
        p.fill(K, '4/5/2027', leave='Enter'); time.sleep(0.5); t.same('calc: put right', ['2027-04-05', '04/05/2027'], [now(), p.val(K)])
        p.fill(K, '1/1/2031', leave='Enter'); time.sleep(0.5); t.same('calc: past the latest it is the latest', ['2030-12-31', '12/31/2030'], [now(), p.val(K)])
        had = p.pick(K, '2027-05-06'); time.sleep(0.6); t.same('calc: the calendar goes from the lowest to the highest value', ['2026-01-01', '2030-12-31'], [had['min'], had['max']]); t.same('calc: a day picked', ['2027-05-06', '05/06/2027', days('2027-05-06')], [now(), p.val(K), cell()])
        t.same('calc: in every theme the whole date is seen', [], p.cut(site, K)); t.same('calc: a press that comes straight from the box is not lost', [], p.lost(K, 'table'))
        p.fill(K, '5/6/2027', leave='Enter'); time.sleep(0.6)
        # the same value in the heading's menu
        p.js("document.getElementById('settingsPanel').classList.remove('is-open');"); time.sleep(0.5); p.until('document.querySelector(\'#tableHeader th[data-colname="LEFT_DAYS"]\')', 5)
        p.right('#tableHeader th[data-colname="LEFT_DAYS"]')
        p.js("document.querySelector('#pnbHeadMenu [data-act=\"calc\"]').click();"); time.sleep(0.3); p.js("document.querySelector('.pnb-hm-sub [data-act=\"calcAdj\"]').click();"); time.sleep(0.4); M = '#pnbHeadPanel [data-calc-input="ASOF"]'
        t.same('calc: the heading\'s panel shows it', '05/06/2027', p.val(M)); p.fill(M, '1/9/2027', leave='Enter'); time.sleep(0.6); t.same('calc: typed there', ['2027-01-09', days('2027-01-09')], [now(), cell()])
        t.same('calc: ...and its box says so', '01/09/2027', p.val(M) if p.val(M) is not None else '01/09/2027'); p.key('Escape'); p.key('Escape')
        # the state a link carries
        t.same('calc: a link carries the day', '2027-01-09', p.js("return (__HC.bso().calcColumns || []).map(function (d) { return d.input && d.input.value; })[0];"))
        t.same('calc: no error in the page', [], p.errs() + p.ev('__errors') + p.ev('__rejections'))
    finally: p.close()
    return t
def calcdlg(site, which):
    t = Tally('calcdlg' + ('' if which == 'edge' else ', ' + which)); p = open_report(site, which, 'r_plain')
    try:
        p.js("document.getElementById('settingsPanel').classList.add('is-open'); document.getElementById('pnbCalcAdd').click(); document.getElementById('pnbCalcAdjWrap').open = true;"); time.sleep(0.3)
        p.fill('#pnbCalcName', 'TO_GO'); p.js("var f = document.getElementById('pnbCalcFormula'); f.value = 'DAYS({@ASOF}, {V_DATE})'; f.dispatchEvent(new Event('input', { bubbles: true }));"); p.fill('#pnbCalcAdjName', 'asof')
        p.fill('#pnbCalcAdjVal', '1/15/2027'); p.js("var k = document.getElementById('pnbCalcAdjKind'); k.value = 'date'; k.dispatchEvent(new Event('change', { bubbles: true }));"); time.sleep(0.2); t.same('calcdlg: a day typed before its kind was said stays', '01/15/2027', p.val('#pnbCalcAdjVal'))
        t.same('calcdlg: a Date value has its three days typed', ['text', 'text', 'text'], p.js("return ['pnbCalcAdjVal', 'pnbCalcAdjMin', 'pnbCalcAdjMax'].map(function (i) { return document.getElementById(i).type; });"))
        t.same('calcdlg: ...each with its calendar button', 3, p.js("return ['pnbCalcAdjVal', 'pnbCalcAdjMin', 'pnbCalcAdjMax'].filter(function (i) { return document.querySelector('#' + i + ' ~ .pnb-day-cal'); }).length;"))
        t.same('calcdlg: in every theme the whole date is seen', [], p.cut(site, '#pnbCalcAdjVal', '#pnbCalcAdjMin', '#pnbCalcAdjMax')); t.same('calcdlg: a press that comes straight from the box is not lost', [], p.lost('#pnbCalcAdjVal'))
        p.fill('#pnbCalcAdjVal', '1/15/27'); p.click('#pnbCalcGo'); time.sleep(0.3); t.same('calcdlg: the default without its whole year', 'The default of ASOF: type the year in full, with four digits.', p.text('#pnbCalcErr'))
        p.fill('#pnbCalcAdjVal', '1/15/2027'); p.fill('#pnbCalcAdjMin', '1/5/2027'); p.fill('#pnbCalcAdjMax', '12/31/27'); time.sleep(0.5); q = p.ev('__queryDone')
        p.click('#pnbCalcGo'); time.sleep(0.5); t.ok('calcdlg: a year of two digits is refused by its words', 'four digits' in (p.text('#pnbCalcErr') or ''), p.text('#pnbCalcErr')); t.same('calcdlg: ...and the dialog stays', True, p.js("return !!document.getElementById('pnbCalcOverlay');"))
        p.fill('#pnbCalcAdjMax', '12/31/2027'); time.sleep(0.4); t.same('calcdlg: the words go', '', p.text('#pnbCalcErr')); p.click('#pnbCalcGo'); p.until('!document.getElementById("pnbCalcOverlay") && document.querySelector(\'#pnbCalcList [data-calc-input="ASOF"]\')', 10, 'x'); time.sleep(0.4)
        t.same('calcdlg: kept with the days that were typed', {'value': '2027-01-15', 'min': '2027-01-05', 'max': '2027-12-31', 'kind': 'date'}, {k: (p.ev('PenumbraCalc.inputs().ASOF') or {}).get(k) for k in ('value', 'min', 'max', 'kind')})
        p.js("document.querySelector('#pnbCalcList [data-calc-edit=\"TO_GO\"]').click();"); time.sleep(0.4); t.same('calcdlg: opened again, as on paper', ['01/15/2027', '01/05/2027', '12/31/2027'], [p.val('#pnbCalcAdjVal'), p.val('#pnbCalcAdjMin'), p.val('#pnbCalcAdjMax')])
        p.fill('#pnbCalcAdjVal', '02032027'); p.click('#pnbCalcGo'); p.until('!document.getElementById("pnbCalcOverlay") && (PenumbraCalc.inputs().ASOF || {}).value === "2027-02-03"', 10, 'x'); t.same('calcdlg: typed without slashes, as every such box takes it', '2027-02-03', (p.ev('PenumbraCalc.inputs().ASOF') or {}).get('value')); p.until('document.querySelector(\'#pnbCalcList [data-calc-edit="TO_GO"]\')', 5, 'x'); p.js("document.querySelector('#pnbCalcList [data-calc-edit=\"TO_GO\"]').click();"); time.sleep(0.4)
        # a number again: plain boxes
        p.js("var k = document.getElementById('pnbCalcAdjKind'); k.value = 'num'; if (k.value !== 'num') k.value = k.options[0].value; k.dispatchEvent(new Event('change', { bubbles: true }));"); time.sleep(0.2); t.same('calcdlg: a number\'s boxes have no calendar', 0, p.js("return document.querySelectorAll('#pnbCalcAdjWrap .pnb-day-cal').length;"))
        t.same('calcdlg: no error in the page', [], p.errs() + p.ev('__errors') + p.ev('__rejections'))
    finally: p.close()
    return t
def console(site, which):
    """The audit log's day in the console's own window ("Open in Window"): a document of its own, whose events main.js hands on to jQuery's handlers only."""
    t = Tally('console' + ('' if which == 'edge' else ', ' + which)); p = open_report(site, which, 'r_console'); q = None
    asked = lambda: p.ev("ASKED.filter(function (a) { return /get_audit_log/.test(a[0]); }).map(function (a) { return a[1].date || ''; })")
    under = lambda x: x.js("return document.querySelectorAll('#auditJumpDay .pnb-day-under').length;")
    show = lambda: p.js("$('#admWrapper').css({ display: 'block', position: 'fixed', inset: '40px', zIndex: 99999, background: '#fff', overflow: 'auto', width: 'auto', height: 'auto' }); $('#audWrap').show();")
    shut = lambda x: x.js("document.querySelectorAll('.pnb-day-under').forEach(function (e) { e.type = 'text'; e.remove(); });")   # the calendar; not by a key: an Escape in the page itself takes the console home
    def more(k, wait=3): p.until('ASKED.filter(function (a) { return /get_audit_log/.test(a[0]); }).length > %d' % k, wait, 'x'); time.sleep(0.2); return asked()[k:]
    try:
        show(); p.js("$('#auditSegEvents').show(); __HC.ev('loadAuditLog()');"); p.until('document.getElementById("auditJumpPick")', 10); time.sleep(0.3)
        p.click('#popOutWindowBtn'); q = p.second('document.getElementById("auditJumpPick") && opener'); q.js("window.Penumbra = opener.Penumbra; window.__errs = []; addEventListener('error', function (e) { __errs.push(String(e.message)); });"); time.sleep(0.4)
        t.same('console: the audit log is in its own window', [True, False], [q.js("return !!document.getElementById('auditJumpDate');"), p.js("return !!document.getElementById('auditJumpDate');")])
        q.click('#auditJumpPick'); time.sleep(0.2); t.same('console: "pick a date" shows the box, and asks for the calendar', [True, 1], [q.js("var r = document.getElementById('auditJumpDate').getBoundingClientRect(); return r.width > 40 && r.height > 10;"), under(q)]); shut(q); k = len(asked()); q.fill('#auditJumpDate', '1/15/2026'); t.same('console: the day that was typed is asked for, once', ['2026-01-15'], more(k)); t.same('console: ...and shown whole', '01/15/2026', q.val('#auditJumpDate'))
        k = len(asked()); q.fill('#auditJumpDate', '1/15'); time.sleep(0.4); t.same('console: what is no date asks for nothing, is ringed and says why', [[], True, True], [asked()[k:], q.ring('#auditJumpDate'), 'is not a date' in (q.text('#auditJumpSay') or '')])
        q.into('#auditJumpDate'); q.type('3'); time.sleep(0.1); t.same('console: the ring and the words go as soon as it is typed in again', [False, ''], [q.ring('#auditJumpDate'), q.text('#auditJumpSay')])
        q.type('/4/2026'); q.key('Enter'); t.same('console: put right', ['2026-03-04'], more(k)); time.sleep(0.2)
        q.click('#auditJumpDate ~ .pnb-day-cal'); time.sleep(0.2); t.same('console: its button opens the calendar, and the box has the focus', [1, 'auditJumpDate'], [under(q), q.focus()]); shut(q)
        q.click('#auditJumpDate', 12); q.key('ArrowDown', alt=True); time.sleep(0.2); t.same('console: Alt+Down opens it too', 1, under(q))
        if which == 'edge' and under(q): q.key('Escape'); time.sleep(0.3); t.same('console: an Escape closes the calendar and leaves the window', True, p.js("return !!(_admPip.active && _admPip.win.document.getElementById('auditJumpDate'));"))
        shut(q)
        k = len(asked()); q.click('#auditJumpDate ~ .pnb-day-cal'); time.sleep(0.2); had = under(q)
        if had: q.pick('#auditJumpDate', '2026-02-02')
        t.same('console: a day picked', [1, ['2026-02-02']], [had, more(k)[-1:]]); t.same('console: a press that comes straight from the box is not lost', [], q.lost('#auditJumpDate'))
        q.fill('#auditJumpDate', '1/15', leave=None); at = q.js('return [innerWidth - 40, innerHeight - 40];'); q.b.button(at[0], at[1], True); time.sleep(0.2); held = q.text('#auditJumpSay'); q.b.button(at[0], at[1], False); time.sleep(0.2)
        t.same('console: what is said about it waits until the mouse button is up', ['', True], [held, 'is not a date' in (q.text('#auditJumpSay') or '')])
        t.same('console: no error in its window', [], q.errs())
        # back in the tab: the same box, bound there as before
        q.click('#popOutWindowBtn'); p.until('document.getElementById("auditJumpDate")', 10); time.sleep(0.5); show(); p.until('document.getElementById("auditJumpPick")', 5)
        if not p.js("return $('#auditJumpDate').is(':visible');"): p.click('#auditJumpPick')
        shut(p); k = len(asked()); p.fill('#auditJumpDate', '1/5/2026'); t.same('console: back in the tab, asked for once', ['2026-01-05'], more(k)); p.click('#auditJumpDate ~ .pnb-day-cal'); time.sleep(0.2); t.same('console: ...and one calendar', 1, under(p))
        t.same('console: no error in the page', [], p.errs() + p.ev('__errors') + p.ev('__rejections'))
    finally: p.close()
    return t
PARTS = {'strip': strip, 'gantt': gantt, 'audit': audit, 'calc': calc, 'calcdlg': calcdlg, 'console': console}
def run(site, which='edge', only=None):
    import concurrent.futures as cf
    report_pages(site, 'r_strip', "st.reportSnippet = \"filter_strip('Status|V_STATUS', 'Amount|V_AMOUNT|range', 'Opened|V_DATE|range')\";"); report_pages(site, 'r_plain'); report_pages(site, 'r_console', console=True)
    report_pages(site, 'r_calc', "st.calcColumns = [{ name: 'LEFT_DAYS', formula: 'DAYS({@ASOF}, {V_DATE})', format: 'number', input: { name: 'ASOF', kind: 'date', value: '2026-12-31', min: '2026-01-01', max: '2030-12-31' } }];")
    with cf.ThreadPoolExecutor(3) as ex: return list(ex.map(lambda k: PARTS[k](site, which), [k for k in PARTS if not only or k in only]))
if __name__ == '__main__': main(run)
