# The helper by itself (js/penumbra_daybox.js): no jQuery, no main.js. What it reads, what a typed date does with real keys, the calendar, a form.
import datetime, json, time
from lab import *
HTML = '''<!doctype html><html lang="en"><head><meta charset="utf-8"><title>core</title>''' + ERRS + '''<link rel="stylesheet" href="css/main.css"><script src="js/penumbra_daybox.js"></script></head><body style="padding:20px">
<form id="f"><p><label for="a">Starts (optional)</label> <input type="date" id="a" name="starts" class="mine" title="When it starts" min="2026-01-01" max="2030-12-31"></p>
<p><input type="datetime-local" id="t" name="ends" aria-label="Ends at" value="2027-01-15T18:00" step="60"></p>
<p><label>Kept <input type="date" id="k" name="kept" value="2027-03-04"></label> <span id="kSay"></span></p>
<p><input type="date" id="off" name="off" value="2027-01-01" disabled aria-label="Off"></p>
<p><input type="datetime-local" id="back" name="back" value="1/5/2027 at six" aria-label="Given back"></p>
<p><label for="must">When <span aria-hidden="true">*</span></label> <input type="date" id="must"> <input type="date" id="old" aria-label="Old"></p>
<p><input type="date" id="plain" name="plain" value="2027-05-06" aria-label="Plain"> <input type="text" id="other" name="other" value="x"> <button type="button" id="go">Go</button></p></form><div id="made"></div><div id="cell" style="position: relative; width: 140px"><input type="text" id="c1" value="1/15/1985"><button type="button" id="cal">c</button></div>
<script>var LOG = [], el = function (i) { return document.getElementById(i); }, D = Penumbra.dayBox, A0 = el('a');
['input', 'change'].forEach(function (w) { document.addEventListener(w, function (e) { LOG.push(w + ':' + (e.target.id || e.target.className) + (e.detail === 'calendar' ? ':calendar' : '')); }); });
A0.addEventListener('change', function () { LOG.push('own'); });
var SPAN = D.dress(A0), AGAIN = D.dress(A0); D.dress(el('t')); D.dress(el('k'), { say: 'kSay', last: 9999 }); D.dress(el('off')); D.dress(el('back')); D.dress(el('must')); D.dress(el('old'), { first: 1, last: 9999 });</script></body></html>'''
def run(site, which='edge', only=None):
    t = Tally('core' + ('' if which == 'edge' else ', ' + which)); site.pages['core'] = HTML; p = Page(which, site.url + 'core', 900, 700)
    try:
        today = datetime.date.today(); d = lambda n: (today + datetime.timedelta(n)).isoformat()
        # ---- what a text is read as
        for s, want in (('1/15/2027', '2027-01-15'), ('01/15/2027', '2027-01-15'), ('1-15-2027', '2027-01-15'), ('1/05/2027', '2027-01-05'), ('01/5/2027', '2027-01-05'), ('2027-01-15', '2027-01-15'), ('2027-1-5', '2027-01-05'),
                        ('01152027', '2027-01-15'), (' 3/4/2026 ', '2026-03-04'), ('January 15, 2027', '2027-01-15'), ('Jan 15 2027', '2027-01-15'), ('jan. 15, 2027', '2027-01-15'), ('sept 3, 2026', '2026-09-03'), ('15-JAN-2027', '2027-01-15'), ('15 Jan 2027', '2027-01-15'),
                        ('today', d(0)), ('TODAY', d(0)), ('today+14', d(14)), ('today - 7', d(-7)), ('yesterday', d(-1)), ('tomorrow', d(1)), ('2/29/2028', '2028-02-29'), ('1/1/1900', '1900-01-01'), ('12/31/2100', '2100-12-31'),
                        ('', ''), ('1/15', ''), ('1/15/27', ''), ('1/15/202', ''), ('1/15/20277', ''), ('2/29/2027', ''), ('4/31/2027', ''), ('13/1/2027', ''), ('0/5/2027', ''), ('1/0/2027', ''), ('12/31/1899', ''), ('1/1/2101', ''), ('1/15-2027', ''),
                        ('15-JAN-27', ''), ('Ja 15, 2027', ''), ('Janus 15, 2027', ''), ('next year', ''), ('45', ''), ('2027', ''), ('1/15/2027 6 PM', '')):
            t.same('read %r' % s, want, p.ev('D.read(%s)' % json.dumps(s)))
        t.same('read: the last and the first year are the box\'s own', ['9999-12-31', '0986-01-02', '', ''], p.ev("[D.read('12/31/9999', 9999), D.read('1/2/0986', 9999, 1), D.read('1/2/0986', 9999), D.read('1/1/2101')]"))
        t.same('text', ['01/15/2027', '01/15/2027 6:00 PM', '01/15/2027 12:00 AM', '01/15/2027 12:30 PM', '1/15', ''], p.ev("[D.text('2027-01-15'), D.text('2027-01-15T18:00'), D.text('2027-01-15T00:00:00'), D.text('2027-01-15T12:30'), D.text('1/15'), D.text(null)]"))
        # ---- a date box that stood in the page
        t.same('dressed: the same element, once', [True, True, True], p.ev("[el('a') === A0, SPAN === AGAIN, SPAN === A0.parentNode && SPAN.className === 'pnb-day']"))
        t.same('dressed: its id, name and class are kept', ['text', 'starts', 'pnb-day-in mine', 'When it starts', 'Starts (optional)'], p.ev("[A0.type, A0.name, A0.className, A0.title, A0.labels[0].textContent]"))
        t.same('dressed: no password manager and no list of old entries lies over it', ['off', '', 'true', 'true', 'other', 'false'], p.ev("['autocomplete', 'data-1p-ignore', 'data-lpignore', 'data-bwignore', 'data-form-type', 'spellcheck'].map(function (x) { return A0.getAttribute(x); })"))
        t.same('dressed: its day is kept and shown', ['2027-03-04', '03/04/2027', '2027-01-15T18:00', '01/15/2027 6:00 PM'], p.ev("[D.get(el('k')), el('k').value, D.get(el('t')), el('t').value]"))
        t.same('dressed: the button says which box', ['Calendar for Starts', 'Calendar for Ends at', 'Calendar for Kept'], p.ev("['a', 't', 'k'].map(function (i) { return el(i).nextElementSibling.getAttribute('aria-label'); })"))
        t.same('dressed: a text a page gives back stays, and is said', ['1/5/2027 at six', True, ''], p.ev("[el('back').value, /is not a date and a time/.test(el('back').title) && el('back').getAttribute('aria-invalid') === 'true', D.get(el('back'))]"))
        t.same('dressed: a box switched off has no button to press', 'hidden', p.ev("getComputedStyle(el('off').nextElementSibling).visibility"))
        t.same('every other box is read and set by its value', ['2027-05-06', 'x', '2027-07-08', ''], p.ev("[D.get(el('plain')), D.get(el('other')), (D.set(el('plain'), '2027-07-08'), el('plain').value), D.half(el('other'))]"))
        # ---- typed with real keys
        for box, typed, day, shown in (('a', '1/15/2027', '2027-01-15', '01/15/2027'), ('a', '3/4/2026', '2026-03-04', '03/04/2026'), ('a', '1-5-2027', '2027-01-05', '01/05/2027'), ('a', 'today', d(0), today.strftime('%m/%d/%Y')), ('k', '12/31/2150', '2150-12-31', '12/31/2150'), ('old', '3/4/0986', '0986-03-04', '03/04/0986'),
                                       ('t', '1/15/2027 6:00 PM', '2027-01-15T18:00', '01/15/2027 6:00 PM'), ('t', '1/5/2027 6pm', '2027-01-05T18:00', '01/05/2027 6:00 PM'), ('t', '1/5/2027 18:30', '2027-01-05T18:30', '01/05/2027 6:30 PM'),
                                       ('t', '1/5/2027, 12:15 a.m.', '2027-01-05T00:15', '01/05/2027 12:15 AM'), ('t', '1/5/2027 at 12 pm', '2027-01-05T12:00', '01/05/2027 12:00 PM'), ('t', '2027-01-05T06:00', '2027-01-05T06:00', '01/05/2027 6:00 AM'), ('t', 'tomorrow 8 am', d(1) + 'T08:00', (today + datetime.timedelta(1)).strftime('%m/%d/%Y') + ' 8:00 AM')):
            p.ev('LOG.length = 0'); p.into('#' + box); p.type(typed); mid = p.ev('D.get(el(%s))' % json.dumps(box)); n = p.ev("LOG.filter(function (x) { return x === 'change:%s'; }).length" % box); p.key('Tab')
            t.same('typed %s' % typed, [day, 0, day, shown, False, 1], [mid, n, p.day('#' + box), p.val('#' + box), p.ring('#' + box), p.ev("LOG.filter(function (x) { return x === 'change:%s'; }).length" % box)])
        # ---- what is no date
        for box, typed, words in (('a', '1/15/27', '“Starts”: type the year in full, with four digits.'), ('a', '1/15', '“Starts”: “1/15” is not a date from 1900 to 2100. Type month/day/year, such as 1/15/2027, or clear the box.'),
                                  ('k', '2/30/2027', '“Kept”: “2/30/2027” is not a date from 1900 on. Type month/day/year, such as 1/15/2027, or clear the box.'),
                                  ('t', '1/15/2027', '“Ends at”: add the time, such as 1/15/2027 6:00 PM.'), ('t', '1/15/2027 6:00', '“Ends at”: say AM or PM, such as 1/15/2027 6:00 PM.'), ('t', '1/15/27 6:00 PM', '“Ends at”: type the year in full, with four digits.'),
                                  ('t', '6:00 PM', '“Ends at”: “6:00 PM” is not a date and a time. Type them like 1/15/2027 6:00 PM, or clear the box.'), ('t', '1/15/2027 25:00', '“Ends at”: “1/15/2027 25:00” is not a date and a time. Type them like 1/15/2027 6:00 PM, or clear the box.'),
                                  ('t', '1/15/2027 6:75 PM', '“Ends at”: “1/15/2027 6:75 PM” is not a date and a time. Type them like 1/15/2027 6:00 PM, or clear the box.'), ('old', '1/15/0000', '“Old”: “1/15/0000” is not a date. Type month/day/year, such as 1/15/2027, or clear the box.'),
                                  ('t', '1/15/2027 13:00 PM', '“Ends at”: “1/15/2027 13:00 PM” is not a date and a time. Type them like 1/15/2027 6:00 PM, or clear the box.')):
            p.into('#' + box); p.type(typed); early = p.ring('#' + box); p.key('Tab')
            t.same('no date: %s' % typed, [False, True, '', typed, typed, words], [early, p.ring('#' + box), p.day('#' + box), p.val('#' + box), p.ev('D.half(el(%s))' % json.dumps(box)), p.js("return el(%s).title;" % json.dumps(box))])
        p.fill('#k', '1/15'); t.same('no date: said in the page too', True, 'is not a date' in (p.text('#kSay') or ''))
        p.click('#k', 30); p.key('End'); p.type('/'); t.same('no date: typing on takes the ring and the words away', [False, ''], [p.ring('#k'), p.text('#kSay')])
        t.same('...and its own tip is back', '', p.js("return el('k').title;")); p.type('2027'); p.key('Tab'); t.same('...then it is a date', '2027-01-15', p.day('#k'))
        # only the window was left (to look a date up elsewhere): the browser sends focusout then too, and the box is still the page's own. A headless one never leaves it: sent by hand
        p.fill('#k', '1/1', leave=None); away = "(function (e) { e.dispatchEvent(new FocusEvent('blur')); e.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); return [e.value, e.hasAttribute('aria-invalid')]; })(el('k'))"
        r = p.ev(away); p.type('5/2027'); t.same('only the window was left: nothing is said about half a date, nor is a whole one changed', [['1/1', False], ['1/15/2027', False], '01/15/2027'], [r, p.ev(away), (p.key('Tab'), p.val('#k'))[1]])
        p.fill('#k', '1/15', leave=None); r = p.at('#go'); p.b.button(r[0], r[1], True); time.sleep(0.1); mid = [p.ring('#k'), p.text('#kSay')]; p.b.button(r[0], r[1], False); time.sleep(0.1)
        t.same('no date: left by a press, it is ringed at once; the words wait until the mouse button is up', [True, '', True], mid + ['is not a date' in (p.text('#kSay') or '')])
        # what a page redraws when a box is left waits for the end of the press, too
        held = "window.RUNS = []; var b = el('go'); b.onclick = function () { RUNS.push('click'); }; D.calm(function () { RUNS.push('at once'); });"; p.js(held); r = p.at('#go'); p.b.button(r[0], r[1], True)
        p.js("D.calm(function () { RUNS.push('later'); }); D.calm(function () { RUNS.push('and this'); });"); p.b.move(r[0] + 1, r[1]); time.sleep(0.1); mid = p.ev('RUNS.slice()'); p.b.button(r[0] + 1, r[1], False); time.sleep(0.1)
        t.same('calm: at once; while the button is down, after its click, in order', [['at once'], ['at once', 'click', 'later', 'and this']], [mid, p.ev('RUNS')])
        lost_up = "RUNS = []; document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, buttons: 1 })); D.calm(function () { RUNS.push('ran'); }); return RUNS.slice();"   # a drop-down's list took the way up
        a = p.js(lost_up); p.b.move(r[0] + 4, r[1] + 60); time.sleep(0.1); b = p.ev('RUNS'); c = p.js(lost_up); p.key('ArrowRight'); time.sleep(0.1); t.same('calm: nobody heard the button go up: the next move of the mouse, or a key, will do', [[], ['ran'], [], ['ran']], [a, b, c, p.ev('RUNS')])
        p.fill('#k', '1/15', leave=None); r = p.at('#go'); p.b.button(r[0], r[1], True); time.sleep(0.1); p.js("D.set(el('k'), '2027-01-15');"); p.b.button(r[0], r[1], False); time.sleep(0.1)
        t.same('no date: the page put it right in the meantime: nothing is said', ['', False], [p.text('#kSay'), p.ring('#k')])
        p.fill('#k', '1/15/2027'); t.same('no date: put right, nothing is said any more', ['', False], [p.text('#kSay'), p.ring('#k')])
        p.fill('#a', '1/15'); p.fill('#a', ''); t.same('emptied: nothing is wrong', [False, '', 'When it starts'], [p.ring('#a'), p.val('#a'), p.js("return el('a').title;")])
        # ---- before anything is sent
        p.fill('#a', '1/15/2027'); p.fill('#t', '1/15/2027'); p.fill('#k', '1/1')
        t.same('wrong(): the first of them', ['t', True], p.ev("(function (w) { return [w.el.id, /add the time/.test(w.message)]; })(D.wrong([el('a'), el('off'), el('other'), el('t'), el('k')]))"))
        t.same('wrong(): a box switched off is not asked', None, p.ev("(function () { el('t').disabled = true; var w = D.wrong([el('t')]); el('t').disabled = false; return w; })()"))
        t.same('wrong(): all well', None, p.ev("D.wrong([el('a'), el('other'), el('plain')])"))
        p.ev("D.enter(el('t'))"); p.type('1/2/2027 9 AM'); p.key('Tab'); t.same('enter(): what is typed takes its place', '2027-01-02T09:00', p.day('#t'))
        t.same('name(): as far as a bracket, without a required field\'s star', ['“Starts”', '“Ends at”', '“When”', 'A box', 'Calendar for When'], p.ev("[D.name(el('a')), D.name(el('t')), D.name(el('must')), D.name(el('other')), el('must').nextElementSibling.getAttribute('aria-label')]"))
        # ---- what a form sends
        p.fill('#k', '1/1')
        t.same('a form sends the day, and what is no day as it was typed', {'starts': '2027-01-15', 'ends': '2027-01-02T09:00', 'kept': '1/1', 'back': '1/5/2027 at six', 'plain': '2027-07-08', 'other': 'x'}, p.ev("Object.fromEntries(new FormData(el('f')))"))
        t.same('...and the box still shows what it did', ['01/15/2027', '1/1'], [p.val('#a'), p.val('#k')])
        # ---- the calendar
        p.fill('#a', '2/3/2027'); p.ev('LOG.length = 0'); had = p.pick('#a', '2027-01-15')
        t.same('calendar: opened at its day, within its own limits, the reader still in the box', {'type': 'date', 'value': '2027-02-03', 'min': '2026-01-01', 'max': '2030-12-31', 'step': '', 'focus': True}, had)
        t.same('calendar: the day picked, and who is told', ['2027-01-15', '01/15/2027', ['input:a:calendar', 'own', 'change:a:calendar']], [p.day('#a'), p.val('#a'), p.ev("LOG.filter(function (x) { return /:a|own/.test(x); }).filter(function (x, i, a) { return x !== a[i - 1]; })")])
        had = p.pick('#t', '2027-06-07T08:30', by='keys'); t.same('calendar: Alt+Down, with a time', [{'type': 'datetime-local', 'value': '2027-01-02T09:00', 'min': '1900-01-01T00:00', 'max': '2100-12-31T23:59', 'step': '60', 'focus': True}, '06/07/2027 8:30 AM'], [had, p.val('#t')])
        had = p.pick('#k', '2027-06-07'); t.same('calendar: a text that is no day opens it empty; its last year', ['', '9999-12-31', '06/07/2027', False], [had['value'], had['max'], p.val('#k'), p.ring('#k')])
        p.fill('#k', '1/1'); p.pick('#k', ''); t.same('calendar: closed without a day: what was typed is still there', '1/1', p.val('#k'))
        p.fill('#k', '1/1/2027'); p.pick('#k', ''); t.same('calendar: its Clear empties the box', '', p.val('#k'))
        t.same('calendar: only one of them lies there', 1, p.ev("document.querySelectorAll('.pnb-day-under').length <= 4 && el('k').parentNode.querySelectorAll('.pnb-day-under').length"))
        p.ev("el('go').onclick = function () { D.open(el('off')); window.OFF = el('off').parentNode.querySelectorAll('.pnb-day-under').length; }"); p.click('#go'); t.same('calendar: a box switched off opens none, also when a script asks for it at a press', 0, p.ev('window.OFF'))
        t.same('calendar: the box under it is no part of the form or the keys', [True, '-1', 'true'], p.ev("(function (u) { return [!u.name, String(u.tabIndex), u.getAttribute('aria-hidden')]; })(document.querySelector('.pnb-day-under'))"))
        # a save script's cell: a box of its own, which the calendar reads and fills all the same
        p.ev("el('cal').onclick = function () { D.open(el('c1'), el('cell')); }"); p.click('#cal'); time.sleep(0.2); q = "document.querySelector('#cell .pnb-day-under')"
        t.same('calendar: a save script\'s cell opens it at its day', '1985-01-15', p.js('var u = %s; return u && u.value;' % q)); p.js("var u = %s; u.value = '2026-03-02'; u.dispatchEvent(new Event('input', { bubbles: true }));" % q)
        t.same('calendar: ...and has the day picked as on paper', '03/02/2026', p.val('#c1'))
        # a password manager that puts its icon behind the box all the same (LastPass: an element without a size)
        r = p.js("""var R = function (e) { var r = e.getBoundingClientRect(); return [r.left, r.top, r.width, r.height].map(Math.round); }, b = el('a'), c = b.parentNode.querySelector('.pnb-day-cal'), was = [R(b), R(c)], d = document.createElement('div');
          d.style.cssText = 'position: relative !important; height: 0px !important; width: 0px !important; display: initial !important; float: left !important;'; b.parentNode.insertBefore(d, c); return [was, [R(b), R(c)]];""")
        t.same('a password manager\'s icon behind the box moves neither the box nor its button', r[0], r[1]); p.pick('#a', '2028-02-03'); t.same('...and the calendar still finds its box', '02/03/2028', p.val('#a'))
        # ---- as text
        p.ev("el('made').innerHTML = D.box({ name: 'A & \"B\"', cls: 'x', v: '2027-01-15', tip: 'T<1>', attrs: ' id=\"m\" data-q=\"1\"', first: 1, last: 9999, off: true }) + D.box({ name: 'N', v: '1/1', time: true, say: 'zz' }) + D.html('Dated', 'journal-doc-date', '2027-02-03', { tip: 'Tip' })")
        t.same('box(): its HTML', ['01/15/2027', 'pnb-day-in x', 'T<1>', '1', '9999', '1', True, 'Calendar for A & "B"'], p.ev("(function (m) { return [m.value, m.className, m.title, m.getAttribute('data-first'), m.getAttribute('data-last'), m.getAttribute('data-q'), m.disabled, m.nextElementSibling.getAttribute('aria-label')]; })(el('m'))"))
        t.same('box(): with a time, not whole', ['time', 'true', 'mm/dd/yyyy h:mm AM', 'zz'], p.ev("(function (m) { return [m.getAttribute('data-day'), m.getAttribute('aria-invalid'), m.placeholder, m.getAttribute('data-say')]; })(el('made').children[1].firstChild)"))
        t.same('html(): a field of a journal\'s row', ['journal-doc-f pnb-day', 'Dated', 'pnb-day-in journal-doc-date', 'pnb-day-cal journal-doc-date-cal', '02/03/2027'], p.ev("(function (m) { var b = m.querySelector('input'); return [m.className, m.querySelector('label > span').textContent, b.className, m.lastChild.className, b.value]; })(el('made').children[2])"))
        t.same('no error in the page', [], p.errs())
    finally: p.close()
    return [t]
if __name__ == '__main__': main(run)
