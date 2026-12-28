# What the helper reads against what a report's date column takes (main.js, journalHost.resolveDate): never another day. On a report's page, and on one without main.js.
import datetime, json, itertools
from lab import *
import days_lift
def texts():
    out = []
    for m, d, y in itertools.product(('1', '01', '3', '9', '10', '12', '13', '0', '00'), ('1', '05', '5', '15', '29', '30', '31', '32', '0'), ('2027', '2028', '1900', '1899', '2100', '2101', '9999', '0986', '27', '50', '99', '202', '20277')):
        out += ['%s/%s/%s' % (m, d, y), '%s-%s-%s' % (m, d, y)]
        if len(y) == 4: out.append('%s-%s-%s' % (y, m, d))
    for m, d, y in itertools.product(('Jan', 'jan', 'JAN', 'January', 'Janu', 'Feb', 'Sept', 'September', 'Dec', 'Ja', 'Foo', 'May', 'Mayor'), ('1', '01', '15', '29', '31', '32'), ('2027', '2028', '27', '1899', '2101')):
        out += ['%s %s, %s' % (m, d, y), '%s %s %s' % (m, d, y), '%s. %s, %s' % (m, d, y), '%s-%s-%s' % (d, m, y), '%s %s %s' % (d, m, y), '%s/%s/%s' % (d, m, y)]
    for m, d, y in itertools.product(('01', '12', '13', '00'), ('01', '15', '31', '32', '00'), ('1900', '2027', '2099', '2100', '1899')): out += [m + d + y, y + m + d]
    for w in ('today', 'yesterday', 'tomorrow', 'now', 'sysdate', 'next friday', 'last monday', 'first day of this month', 'last day of last month', 'end of month', 'start of year', '3 days ago', 'in 2 weeks', '70 years ago', 'christmas', 'never', '', ' ', '-', '/', '1', '15', '2027', '1/', '1/15', '1/15/', '1/15/2',
              '1.15.2027', '1 15 2027', '1/15/2027 6:00 PM', '2027-01-15T18:00', '2027/01/15', '20270115', 'Q1 2027', 'FY27', '1//15/2027', '1/15-2027', '--1/15/2027', '1/15/2027x', 'x1/15/2027', '$1/15/2027', '１/15/2027'): out += [w, w.upper(), w.title(), '  ' + w + ' ']
    for w, s, n in itertools.product(('today', 'TODAY', 'Today', 'sysdate'), ('+', '-', ' + ', ' - ', '+ '), ('0', '1', '7', '30', '365', '1000', '9999', '10000', '1.5', 'x')): out.append(w + s + n)
    return list(dict.fromkeys(out))
def run(site, which='edge', only=None):
    t = Tally('read'); T = texts(); lib = ''.join('<script src="js/%s"></script>' % x for x in ('jquery-3.7.1.min.js', 'moment.min.js'))
    host = '<script>window.Penumbra = window.Penumbra || {}; window.escapeHtml = String;</script><script>' + quiet(days_lift.script(site.app)) + '</script>'
    site.pages['read'] = '<!doctype html><meta charset="utf-8"><title>read</title>' + ERRS + lib + '<script src="js/penumbra_daybox.js"></script><script>var BARE = Penumbra.dayBox.read, TEXTS = ' + quiet(json.dumps(T)) + ''';
      var first = TEXTS.map(function (s) { return BARE(s, 2100); });</script>''' + host
    p = Page(which, site.url + 'read', 800, 600, ready='window.Penumbra && Penumbra.journalHost && Penumbra.journalHost.resolveDate')
    try:
        r = p.js('''var R = Penumbra.journalHost.resolveDate, D = Penumbra.dayBox, out = { other: [], more: [], fewer: [], bare: [], took: [], both: 0, none: 0 };
          TEXTS.forEach(function (s, i) { var a = D.read(s, 2100), b = R(s, 2100) || '', c = first[i];
            if (a && b && a !== b) out.other.push([s, a, b]); else if (a && b) out.both++; else if (a) out.more.push([s, a]); else if (b) out.fewer.push([s, b]); else out.none++;
            if (c && c !== a) out.bare.push([s, c, a]); if (a) out.took.push([s, a]); if (c) out.took.push([s, c]); });
          return out;''')
        print('   %d texts: %d the same day in both, %d no date in both, %d only the box takes, %d only a date column takes' % (len(T), r['both'], r['none'], len(r['more']), len(r['fewer'])))
        t.same('a year of two digits is asked for in full, whatever a column takes it for', [], p.js("return TEXTS.filter(function (s) { return /^\\s*(\\d\\d?[\\/-]\\d\\d?[\\/-]\\d\\d|[a-z]+\\.? \\d\\d?,? \\d\\d|\\d\\d?[ -][a-z]+[ -]\\d\\d)\\s*$/i.test(s) && Penumbra.dayBox.read(s, 2100); });")[:12])
        t.same('never another day than a date column takes', [], r['other'][:12])
        t.same('without main.js it reads the same day, or none', [], r['bare'][:12])
        def real(d):
            try: return datetime.date.fromisoformat(d).isoformat() == d
            except ValueError: return False
        t.ok('what the box takes is a day of the calendar', len(r['took']) > 500 and all(real(x[1]) for x in r['took']), [x for x in r['took'] if not real(x[1])][:12] or len(r['took']))
        # what the box takes and a column does not: numbers with a zero in front of only one of them, or without slashes, and today's own words in the box's limits
        import re
        t.same('what only the box takes is a whole date', [], [x for x in r['more'] if not re.match(r'\s*(\d{1,2}[/-]\d{1,2}[/-]\d{4}|\d{4}-\d{1,2}-\d{1,2}|\d{8}|[A-Za-z]+\.? +\d{1,2},? +\d{4}|\d{1,2}[ -][A-Za-z]+[ -]\d{4}|today *([+-] *\d+)?)\s*$', x[0], re.I)][:12])
        t.same('what only a column takes has a year of two digits', [], [x for x in r['fewer'] if re.search(re.escape(x[1][:4]), x[0])][:12])
        t.same('no error in the page', [], p.errs())
        return [t]
    finally: p.close()
if __name__ == '__main__': main(run)
