# A dashboard's filter strip (the dashsearch suite's page and its small server, the app's own scripts in dashboard.php's order), and the lightbox forms.
from lab import *
def dash_page(site):
    h = rd(os.path.join(TESTS, 'dashsearch', 'controls3.html')); d = rd(os.path.join(site.app, 'dashboard.php')); b = cut(h, '<body', '<script src="jquery'); scr = re.findall(r'<script>(.*?)</script>', h, re.S)
    assert 'penumbra_dash_vars' in scr[0]
    js = re.findall(r'<script src="js/([\w.\-]+\.js)', d); css = dict.fromkeys(re.findall(r'href="css/([\w.\-]+\.css)', d))
    if js.index('penumbra_daybox.js') > js.index('penumbra_tiles.js'): raise SystemExit('RESULT: RED (dashboard.php loads the date box after the strips)')
    skip = {'penumbra_wsmenu.js'}; first = ['jquery-3.7.1.min.js', 'chart-4.5.1.min.js']
    return ('<!doctype html><html lang="en"><head><meta charset="utf-8"><title>dash</title>' + ERRS + ''.join('<link rel="stylesheet" href="css/%s">' % c for c in css) + '</head>' + b + ''.join('<script src="js/%s"></script>' % j for j in first)
        + '<script>' + scr[0].replace("window.onerror = function", "window.onerror0 = function") + '</script>' + ''.join('<script src="js/%s"></script>' % j for j in js if j not in skip and j not in first) + '<script>function stat(id) { return $(\'.dash-tile[data-tile-id="\' + id + \'"]\').find(".dash-stat-value").text(); }</script></body></html>')
def dash(site, which):
    t = Tally('dash' + ('' if which == 'edge' else ', ' + which)); site.pages['dash'] = dash_page(site); G = '.dash-tile[data-tile-id="c1"] .pnb-fs-group[data-fs-col="%s"]'; B = lambda c, b: (G % c) + ' .pnb-fs-bound[data-fs-bound="%s"]' % b
    p = Page(which, site.url + 'dash', 1300, 900, ready='window.jQuery && document.querySelector(%s) && stat("d1") !== ""' % json.dumps((G % 'OPENED') + '[data-fs-kind="date"] .pnb-day-in'), wait=30); box = lambda: p.val('#dashSearchInput'); stat = lambda: p.ev('stat("d1")')
    lo, hi = B('OPENED', 'min'), B('OPENED', 'max'); note = lambda: p.text((G % 'OPENED') + ' .pnb-fs-rangemsg')
    try:
        t.same('dash: text boxes, their calendars beside them; a number\'s has none', [['text', 'text'], 2, 0], [p.js("return [%s].map(function (s) { return document.querySelector(s).type; });" % ', '.join(json.dumps(x) for x in (lo, hi))), p.js("return document.querySelectorAll(%s + ' .pnb-day-cal').length;" % json.dumps(G % 'OPENED')), p.js("return document.querySelectorAll(%s + ' .pnb-day-cal').length;" % json.dumps(G % 'AMOUNT'))])
        t.same('dash: at first', '3,150.50', stat())
        p.fill(lo, '1/15/2024', leave=None); p.key('Enter'); p.until('document.getElementById("dashSearchInput").value !== ""', 5, 'x'); p.until('stat("d1") === "3,650.50"', 5, 'x'); t.same('dash: the day that was typed is the filter', ['OPENED >= 2024-01-15', '3,650.50', '01/15/2024'], [box(), stat(), p.val(lo)])
        p.click(hi, 12); time.sleep(0.4); p.key('a', ctrl=True); p.type('2/1/2024'); p.click('#dashSearchInput', 12); p.until('/2024-02-01/.test(document.getElementById("dashSearchInput").value)', 5, 'x'); p.until('stat("d1") === "1,650.50"', 5, 'x'); t.same('dash: leaving the pair writes the other end', ['OPENED >= 2024-01-15 and OPENED <= 2024-02-01', '1,650.50'], [box(), stat()])
        had = box(); p.fill(hi, '2/1/24', leave=None); p.key('Enter'); time.sleep(0.5); t.same('dash: a year of two digits is refused, and the filter stays', [had, 'Not a full date', True, '2/1/24'], [box(), note(), p.ring(hi), p.val(hi)])
        time.sleep(0.8); t.same('dash: ...and what was typed is there to be put right', '2/1/24', p.val(hi))
        p.key('a', ctrl=True); p.type('March 11, 2024'); p.key('Enter'); p.until('stat("d1") === "3,650.50"', 5, 'x'); t.same('dash: put right, the day in words', ['OPENED >= 2024-01-15 and OPENED <= 2024-03-11', '3,650.50', None], [box(), stat(), note()])
        time.sleep(0.8)   # (the tiles' answers draw the strip again: one that comes while a calendar is open closes it, as it did with the browser's own box)
        p.pick(lo, '2024-02-01'); time.sleep(0.2); p.key('Enter'); p.until('stat("d1") === "3,250.50"', 5, 'x'); t.same('dash: a day picked', ['OPENED >= 2024-02-01 and OPENED <= 2024-03-11', '3,250.50', '02/01/2024'], [box(), stat(), p.val(lo)])
        p.fill('#dashSearchInput', 'OPENED >= 2024-01-15', leave='Enter'); p.until('document.querySelector(%s).value === "01/15/2024"' % json.dumps(lo), 5, 'x'); t.same('dash: a filter written by hand shows its day', ['01/15/2024', ''], [p.val(lo), p.val(hi)])
        p.fill(hi, '3/4', leave=None); p.key('Enter'); time.sleep(0.3); bad = p.ring(hi); p.click((G % 'OPENED') + ' .pnb-fs-clear'); p.until('document.getElementById("dashSearchInput").value === ""', 5, 'x'); time.sleep(0.5); t.same('dash: clear takes a refused date with it', [True, '', '', '', False, None], [bad, box(), p.val(lo), p.val(hi), p.ring(hi), note()])
        p.into(lo); p.type('/'); t.same('dash: a slash is typed, not taken as a shortcut', '/', p.val(lo))
        t.same('dash: in every theme the whole date is seen', [], p.cut(site, lo, hi)); t.same('dash: a press that comes straight from the box is not lost', [], p.lost(lo, '.dash-tile')); t.same('dash: no error in the page', [], p.errs())
    finally: p.close()
    return t
def forms(site, which):
    t = Tally('forms' + ('' if which == 'edge' else ', ' + which)); W = '#pf_request_wanted_by'
    site.pages['forms'] = '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>forms</title>' + ERRS + '<link rel="stylesheet" href="css/main.css"><link rel="stylesheet" href="css/penumbra_forms.css"></head><body><button id="go">Request</button><script src="js/penumbra_daybox.js"></script><script src="js/penumbra_forms.js"></script><script>window.SAID = []; window.show_text = function (h) { SAID.push(h); }; window.penumbra_vars = { shibboleth: { fname: "Ada", mail: "ada@example.com" } };</script></body></html>'
    p = Page(which, site.url + 'forms', 1000, 800); sent = lambda: [dict(re.findall(r'name="(\w+)"\r\n\r\n(.*?)\r\n--', b, re.S)) for u, b in site.posts if 'submit_home_form' in u]
    try:
        p.js("PenumbraForms.open('request');"); time.sleep(0.4); t.same('forms: Wanted by is typed, with its calendar', ['text', 1], [p.js("return document.querySelector('%s').type;" % W), p.js("return document.querySelectorAll('.pf-modal .pnb-day-cal').length;")]); t.same('forms: ...and looks as the form\'s other boxes', [True, True], p.js("var c = document.querySelector('%s').classList; return [c.contains('pf-control'), c.contains('pnb-day-in')];" % W))
        t.same('forms: in every theme the whole date is seen', [], p.cut(site, W)); t.same('forms: a press that comes straight from the box is not lost', [], p.lost(W)); p.fill('#pf_request_description', 'A list'); p.fill(W, '1/15/27'); p.click('.pf-btn-primary'); time.sleep(0.4); t.same('forms: a year of two digits is refused, and nothing is sent', [0, True, 'pf_request_wanted_by'], [len(sent()), (p.text('.pf-error') or '').endswith('“Wanted by”: type the year in full, with four digits.'), p.focus()])
        p.type('1/15/2027'); t.same('forms: what is typed next takes its place', '1/15/2027', p.val(W)); p.key('Tab'); p.click('.pf-btn-primary'); p.until('SAID.length', 6, 'x'); t.same('forms: the day that was typed is sent', ['A list', '2027-01-15'], [(sent() or [{}])[-1].get(k) for k in ('description', 'wanted_by')])
        time.sleep(0.5); p.js("PenumbraForms.open('request');"); time.sleep(0.4); p.fill('#pf_request_description', 'B'); p.click('.pf-btn-primary'); p.until('SAID.length > 1', 6, 'x'); t.same('forms: without a day', ['B', ''], [(sent() or [{}])[-1].get(k) for k in ('description', 'wanted_by')])
        # a form an author wrote (action(feedback, ...)): its questions go as a list
        time.sleep(0.5); p.js("PenumbraForms.open({ title: 'Ask', submitLabel: 'Send', postForm: 'feedback', fields: [{ name: 'q1', label: 'When', control: 'date', required: true, q: true }] });"); time.sleep(0.4); q = p.js("var e = document.querySelector('.pf-modal .pnb-day-in'); return '#' + e.id;")
        n = len(sent()); p.click('.pf-btn-primary'); time.sleep(0.2); t.same('forms: a day that is asked for must be there', [n, 'Please fill in the highlighted field.'], [len(sent()), p.text('.pf-error')])
        p.fill(q, '1/15/27'); p.click('.pf-btn-primary'); time.sleep(0.2); t.same('forms: ...what is no day is said with the field\'s name', [n, True], [len(sent()), (p.text('.pf-error') or '').endswith('“When”: type the year in full, with four digits.')])
        p.pick(q, '2027-02-03') if which != 'edge' else p.fill(q, '2/3/2027'); p.click('.pf-btn-primary'); p.until('SAID.length > 2', 6, 'x'); t.same('forms: an author\'s question', [{'label': 'When', 'value': '2027-02-03'}], json.loads((sent() or [{}])[-1].get('answers') or '[]'))
        t.same('forms: no error in the page', [], p.errs())
    finally: p.close()
    return t
PARTS = {'dash': dash, 'forms': forms}
def run(site, which='edge', only=None):
    import concurrent.futures as cf
    with cf.ThreadPoolExecutor(2) as ex: return list(ex.map(lambda k: PARTS[k](site, which), [k for k in PARTS if not only or k in only]))
if __name__ == '__main__': main(run)
