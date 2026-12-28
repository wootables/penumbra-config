# Notice & Maintenance (its two ends: a day and a time) and By email (the days somebody was here): the app's own PHP pages on PHP's own server, with the made-up
# campus of the noticemail suite. Nothing here reaches the live state file, Oracle or anybody's mailbox.
import datetime, json, os, re, time
from lab import *
sys.path.append(os.path.join(TESTS, 'noticemail')); import page as nm
if os.environ.get('PNB_PHP'): nm.PHPDIR = os.environ['PNB_PHP']
def run(site, which='edge', only=None):
    t = Tally('admin' + ('' if which == 'edge' else ', ' + which)); lab = nm.Lab(site.app); p = None
    now = datetime.datetime.now(); soon = now + datetime.timedelta(1); us = soon.strftime('%m/%d/%Y').lstrip('0').replace('/0', '/')
    def state(half): return re.sub(r'\s+', ' ', p.js("var s = document.querySelectorAll('.nm-cols .state')[%d]; return s.textContent;" % half)).strip()
    def flash(): return p.text('.flash') or ''
    def press(do, stays=False):
        p.ev('window.MARK = 1'); p.click('button[value="%s"]' % do)
        if stays: time.sleep(0.4); return p.ev('window.MARK || 0') == 1
        return p.until('!window.MARK && document.readyState === "complete"', 10, 'said')
    try:
        p = Page(which, lab.web + 'system_notice.php', 1364, 1000); yes = "window.confirm = function () { return true; }"
        t.same('notice: both ends are text boxes with a calendar, the second one filled', ['text', 'text', 2, '', True], p.js("var a = document.getElementById('nu'), b = document.getElementById('mu'); return [a.type, b.type, document.querySelectorAll('.pnb-day-cal').length, a.value, /^\\d\\d\\/\\d\\d\\/\\d{4} \\d{1,2}:\\d\\d [AP]M$/.test(b.value)];"))
        t.same('notice: the ends are these boxes before the rest of the page has come', ['text', 'text'], p.early('system_notice.php', '<script src="js/penumbra_people.js', 'nu', 'mu'))
        # ---- the banner's end
        p.fill('#nm', 'Patching on Friday'); p.into('#nu'); p.type('1/15/2027 6:00 PM'); p.key('Enter')
        t.same('notice: Enter in the box sends nothing', True, p.ev('document.querySelector(".flash") === null'))
        press('save_notice'); t.same('notice: the end that was typed is the end it has', [True, True, '01/15/2027 6:00 PM'], ['Notice posted' in flash(), 'until Fri 15 Jan 2027 6:00pm' in state(0), p.val('#nu')])
        p.fill('#nu', '1/5/2027'); t.same('notice: no time: said under its box', '“Auto-remove at”: add the time, such as 1/5/2027 6:00 PM.', p.text('#nuSay'))
        t.same('notice: ...and nothing is sent, the reader is in the box', [True, 'nu', '1/5/2027'], [press('save_notice', True), p.focus(), p.js("return String(getSelection());") if which == 'edge' else p.val('#nu')])
        p.key('Delete'); p.type('1/5/2027 9am'); press('save_notice'); t.ok('notice: put right, it is sent', 'until Tue 5 Jan 2027 9:00am' in state(0), state(0))
        p.fill('#nu', '1/5'); press('clear_notice'); t.same('notice: Clear asks for no end', [True, True], ['Notice cleared' in flash(), 'No notice is currently posted' in state(0)])
        p.fill('#nm', 'No end'); press('save_notice'); t.ok('notice: without an end it stays', 'no expiry' in state(0), state(0))
        p.pick('#nu', '2027-02-03T07:30'); press('save_notice'); t.ok('notice: an end picked in the calendar', 'until Wed 3 Feb 2027 7:30am' in state(0), state(0))
        t.same('notice: in every theme the whole date is seen, and its time', [], p.cut(site, '#nu', '#mu')); t.same('notice: a press that comes straight from the box is not lost', [], p.lost('#nu'))
        # ---- maintenance
        p.ev(yes); p.fill('#mm', 'Down'); p.fill('#mu', us + ' 18:30'); press('start_maintenance')
        t.ok('maintenance: the end that was typed is the end it has', ('until ' + soon.strftime('%a ') + str(soon.day) + soon.strftime(' %b %Y 6:30pm')) in state(1), [state(1), flash()])
        p.ev(yes); p.fill('#mu', us + ' 6:30'); t.same('maintenance: morning or evening is asked for, nothing is sent', ['“Ends at”: say AM or PM, such as %s 6:00 PM.' % us, True, 'mu'], [p.text('#muSay'), press('start_maintenance', True), p.focus()])
        p.ev(yes); press('end_maintenance'); t.ok('maintenance: ending it asks for no end', 'ended' in flash(), flash())
        t.same('maintenance: a press that comes straight from the box is not lost', [], p.lost('#mu'))
        # ---- the server
        csrf = re.search(r'name="csrf" value="([a-f0-9]+)"', lab.ask('system_notice.php')[2]).group(1)
        post = lambda **d: re.sub(r'\s+', ' ', re.sub(r'<style.*?</style>|<script.*?</script>', '', lab.ask('system_notice.php', dict({'csrf': csrf}, **d))[2], flags=re.S))
        had = post(do='save_notice', notice_message='Kept', notice_level='info', notice_scope='all', notice_until='2027-01-15T18:00')
        t.ok('server: what the browser\'s own box sent is still taken', 'until Fri 15 Jan 2027 6:00pm' in had, had[had.find('LIVE') - 40:][:300])
        for bad in ('1/15/2027 6:00 PM', '2027-02-30T18:00', '2027-01-15T25:00', '2027-01-15', 'soon', '2027-01-15T18:00; x', '+1 day'):
            r = post(do='save_notice', notice_message='Other', notice_level='info', notice_scope='all', notice_until=bad)
            t.ok('server: refuses the end %r, and says so' % bad, 'is not a date and a time' in r and 'Nothing was changed' in r and 'Notice posted' not in r and 'Kept' in r and 'value="%s"' % bad in r, r[r.find('class="flash'):][:300])
        r = post(do='start_maintenance', maint_message='x', maint_scope='all', maint_until='1/15/27'); t.ok('server: refuses to start maintenance with it too', 'is not a date and a time' in r and 'MAINTENANCE MODE IS ON' not in r, r[r.find('class="flash'):][:300])
        r = post(do='save_notice', notice_message='<b>x</b>', notice_level='info', notice_scope='all', notice_until='"><script>alert(1)</scr' + 'ipt>'); t.ok('server: what it says back is text', '<script>alert(1)' not in r, r[r.find('class="flash'):][:300])
        # ---- By email
        p.ev('location.href = "notice_email.php"'); p.until('document.querySelector(".ne-win")', 15)
        p.js("var s = document.querySelector('.ne-win'); s.value = 'custom'; s.dispatchEvent(new Event('change', { bubbles: true }));"); p.until("document.querySelectorAll('.ne-step .pnb-day-in, #neSteps .pnb-day-in').length === 2")
        F, T = '#neSteps .pnb-day-in[aria-label$="first day"]', '#neSteps .pnb-day-in[aria-label$="last day"]'
        t.same('by email: the last thirty days, shown as on paper', [(now - datetime.timedelta(29)).strftime('%m/%d/%Y'), now.strftime('%m/%d/%Y')], [p.val(F), p.val(T)])
        kept = "(function () { var o = null; for (var i = 0; i < localStorage.length; i++) { var v = localStorage.getItem(localStorage.key(i)); if (/\"steps\"/.test(v)) o = JSON.parse(v); } var s = o && (o.steps || (o.a && o.a.steps)); return s ? [s[0].from, s[0].to] : null; })()"
        p.js("window.SENT = []; var f = window.fetch; window.fetch = function (u, o) { SENT.push(decodeURIComponent(String(o && o.body || '').replace(/\\+/g, ' '))); return f.apply(this, arguments); };")
        # a report, so that the list is asked for
        p.js("var b = document.querySelector('#neSteps input:not(.pnb-day-in):not([type=checkbox])'); if (b) { b.focus(); }"); p.type('*'); time.sleep(0.4); p.key('Enter'); time.sleep(0.7)
        p.fill(F, '1/5/2026'); p.fill(T, '3/4/2026'); time.sleep(0.9)
        sent = [x for x in p.ev('SENT') if '"from"' in x]
        t.ok('by email: the days that were typed are the days asked for', bool(sent) and '"from":"2026-01-05"' in sent[-1] and '"to":"2026-03-04"' in sent[-1], [p.ev('SENT'), p.val(F), p.val(T), p.text('#neSteps')])
        p.fill(F, '1/5/26'); t.same('by email: what is no day is said, and stays', ['1/5/26', True, True], [p.val(F), p.ring(F), 'type the year in full' in (p.text('#neDay0') or '')])
        p.until('/Pick both days/.test((document.querySelector("#neSteps .ne-note") || {}).textContent)', 30, 'x'); t.same('by email: ...while nobody is looked for', 'Pick both days.', p.text('#neSteps .ne-note'))
        p.fill(F, '1/5/2025'); t.same('by email: put right', ['', '01/05/2025'], [p.text('#neDay0'), p.val(F)])
        t.same('by email: in every theme the whole date is seen', [], p.cut(site, F, T)); t.same('by email: a press that comes straight from the box is not lost', [], p.lost(F, ready="(document.querySelector('#neSteps .ne-note') || {}).textContent"))
        t.same('no error in the page', [], [x for x in p.errs() if 'ViewTransition' not in x and 'Transition was' not in x])
        log = os.path.join(lab.out, 'php.log'); t.same('no PHP message', '', open(log, encoding='utf-8', errors='replace').read()[:400] if os.path.exists(log) else '')
    finally:
        if p: p.close()
        lab.stop()
    return [t]
if __name__ == '__main__': main(run)
