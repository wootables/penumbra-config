# The journal on a report's real page: Toggle History's two days, and the days of a file about to be attached (main.js draws that row), each typed with real keys.
from report import *
HEAD = '''<script>
window.JOURNAL = function (url, o) {
  var q = Object.fromEntries(new URLSearchParams(url.split('?')[1] || '')), b = o.data; (window.JR = window.JR || []).push(q);
  if (b instanceof FormData) { window.POSTED = Object.fromEntries(b); return { status: 'success', id: 5 }; }
  if (q.action === 'list') return { status: 'success', installed: true, private_ready: true, as_of: null, data: [], report: { id: 1, short_id: 'zzconf', title: 'T' },
    files: { kept_days: 30, deleted: 0, zip: { max_files: 500, max_bytes: 104857600 }, history: true, types: [{ id: 1, name: 'Certificate', months: 12 }], meta: {}, text: { on: true, st: {} }, settings: { can_edit: true, versions_max: 50, warn_days: 30, notify: [] } } };
  if (q.action === 'toggle_history_search') return { status: 'success', events: [{ on: true, by: 'jdoe', at: '2026-12-01 10:00:00', toggle: 'DONE', parts: ['ID-1001'], now: null }], truncated: false, summary: null };
  return { status: 'success' };
};
</script>'''
def hist(site, which):
    t = Tally('history' + ('' if which == 'edge' else ', ' + which)); p = open_report(site, which, 'r_journal')
    asked = lambda: p.ev("(window.JR || []).filter(function (q) { return q.action === 'toggle_history_search'; }).map(function (q) { return [q.from, q.to]; })")
    try:
        t.same('history: its boxes are such boxes before the journal is opened', ['text', 'text'], p.js("return ['jHistFrom', 'jHistTo'].map(function (i) { return document.getElementById(i).type; });"))
        p.js("window._penumbraJournalHidden = false; window._penumbraJournalToggles = [{ key: 'DONE', label: 'Done' }]; $('#journalBtn').trigger('click');"); p.until('window.PenumbraJournal && $("#journalTabBtnHistory").is(":visible")', 15); time.sleep(0.6)
        p.click('#journalTabBtnHistory'); p.until('document.querySelector("#jHistResults li")', 6); t.same('history: every change at first', [['', '']], asked())
        t.same('history: two text boxes, each with its calendar', [['text', 'text'], 2], [p.js("return ['jHistFrom', 'jHistTo'].map(function (i) { return document.getElementById(i).type; });"), p.js("return document.querySelectorAll('.jhist-date .pnb-day-cal').length;")])
        p.fill('#jHistFrom', '1/15/2026'); time.sleep(0.4); t.same('history: the day that was typed is asked for', ['2026-01-15', ''], asked()[-1]); t.same('history: ...and shown as on paper', '01/15/2026', p.val('#jHistFrom'))
        n = len(asked()); p.fill('#jHistTo', '3/4/26'); time.sleep(0.4); t.same('history: a year of two digits asks for nothing', n, len(asked())); t.same('history: ...and says why', '\u201cTo date\u201d: type the year in full, with four digits.', p.text('#jHistSay')); t.ok('history: ...the list stays', p.js("return document.querySelectorAll('#jHistResults li').length;") == 1)
        p.fill('#jHistTo', '3/4/2026', leave='Enter'); time.sleep(0.4); t.same('history: put right', [['2026-01-15', '2026-03-04'], ''], [asked()[-1], p.text('#jHistSay')])
        p.pick('#jHistTo', '2026-03-09'); time.sleep(0.5); t.same('history: a day picked is asked for at once', ['2026-01-15', '2026-03-09'], asked()[-1])
        p.fill('#jHistFrom', '1/15'); time.sleep(0.2); p.click('#jHistClear'); time.sleep(0.5); t.same('history: Clear', [['', ''], '', '', '', False], [asked()[-1], p.val('#jHistFrom'), p.val('#jHistTo'), p.text('#jHistSay'), p.ring('#jHistFrom')])
        p.fill('#jHistFrom', '1/15/2026'); p.fill('#jHistTo', '3/4'); time.sleep(0.2); p.js("$('#journalLightbox').hide(); PenumbraJournal.open();"); p.until('$("#journalLightbox").is(":visible") && $("#journalTabBtnHistory").is(":visible")', 10); time.sleep(0.4); p.click('#journalTabBtnHistory'); time.sleep(0.5)
        t.same('history: the journal opened again asks for every change', [['', ''], '', '', '', False], [asked()[-1], p.val('#jHistFrom'), p.val('#jHistTo'), p.text('#jHistSay'), p.ring('#jHistTo')])
        n = len(asked()); p.js("var b = document.querySelector('[data-jhist-days], .jhist-quick'); if (b) b.click(); return !!b;")
        t.same('history: in every theme the whole date is seen', [], p.cut(site, '#jHistFrom', '#jHistTo')); t.same('history: a press that comes straight from the box is not lost', [], p.lost('#jHistFrom', '#jHistResults')); t.same('history: no error in the page', [], p.errs() + p.ev('__errors') + p.ev('__rejections'))
    finally: p.close()
    return t
def attach(site, which):
    t = Tally('attach' + ('' if which == 'edge' else ', ' + which)); p = open_report(site, which, 'r_journal'); R = '#journalComposer .journal-docrow '
    try:
        p.js("window._penumbraJournalHidden = false; $('#journalBtn').trigger('click');"); p.until('window.PenumbraJournal && $("#journalComposer").is(":visible")', 15); time.sleep(0.5)
        p.js("var i = document.querySelector('#journalComposer .journal-attach-input'), dt = new DataTransfer(); dt.items.add(new File(['hello'], 'a.txt', { type: 'text/plain' })); i.files = dt.files; i.dispatchEvent(new Event('change', { bubbles: true }));"); time.sleep(0.6)
        have = p.js("return [].map.call(document.querySelectorAll('#journalComposer .pnb-day-in'), function (e) { return [e.type, e.className, e.closest('.pnb-day').querySelectorAll('.pnb-day-cal').length]; });"); t.same('attach: a file\'s days are typed, each with its calendar', [['text', 1], ['text', 1]], [[x[0], x[2]] for x in have])
        if len(have) == 2:
            d, e = ['#journalComposer .pnb-day-in.' + [c for c in x[1].split() if c.startswith('journal-')][0] for x in have]
            t.same('attach: in every theme the whole date is seen', [], p.cut(site, d, e)); t.same('attach: a press that comes straight from the box is not lost', [], p.lost(d) + p.lost(e)); p.fill(d, '1/15/2027'); p.fill(e, '1/15/2028'); t.same('attach: the days that were typed', ['2027-01-15', '2028-01-15', '01/15/2027', '01/15/2028'], [p.day(d), p.day(e), p.val(d), p.val(e)])
            p.fill(e, 'today'); t.same('attach: today', datetime.date.today().isoformat(), p.day(e)); p.fill(e, 'first of next month'); m = datetime.date.today().replace(day=28) + datetime.timedelta(days=7)
            w = p.day(e); t.ok('attach: what a date column takes, or refused', w in ('', m.replace(day=1).isoformat()), w)
            p.fill(e, '1/15/27'); t.same('attach: a year of two digits is refused', ['', True], [p.day(e), p.ring(e)])
            line = lambda: p.text('#journalStatusLine'); p.click('#journalPostBtn'); time.sleep(0.4); t.same('attach: Post Note says it, and nothing is sent', ['\u201cExpires\u201d: type the year in full, with four digits.', True, None], [line(), p.js("return document.activeElement === document.querySelector('%s');" % e), p.ev('window.POSTED || null')])
            p.type('1/15/2020'); p.key('Tab'); p.click('#journalPostBtn'); time.sleep(0.4); t.same('attach: a file does not expire before its own date', ['A file cannot expire before its own date: change one of the two dates.', None], [line(), p.ev('window.POSTED || null')])
            p.fill(e, '1/15/2028'); p.click('#journalPostBtn'); p.until('window.POSTED', 5, 'x'); t.same('attach: the days that were typed are sent', ['2027-01-15', '2028-01-15'], p.ev("[POSTED.doc_date, POSTED.expires_on]"))
        t.same('attach: no error in the page', [], p.errs() + p.ev('__errors') + p.ev('__rejections'))
    finally: p.close()
    return t
PARTS = {'history': hist, 'attach': attach}
def run(site, which='edge', only=None):
    import concurrent.futures as cf
    report_pages(site, 'r_journal', head=HEAD)
    with cf.ThreadPoolExecutor(2) as ex: return list(ex.map(lambda k: PARTS[k](site, which), [k for k in PARTS if not only or k in only]))
if __name__ == '__main__': main(run)
