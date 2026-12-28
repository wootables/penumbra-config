# (daybox, 2026-12-24) A file's date boxes (js/penumbra_daybox.js, window.Penumbra.dayBox) and what they read a typed date with: moment, main.js's own date
# functions and journalHost.resolveDate, lifted from an app tree. A suite that lifts the boxes puts script(app) into its page: after jQuery and the
# page's own window.Penumbra, before the boxes. It also gives the checks
#   $(box).day()         the day a date box holds, 'YYYY-MM-DD' or '' (what .val() of the browser's own date box is)
#   typedInPart(el)      as when a date (or a number) is typed only in part;  typedNoMore(el): and what was there before put back
import os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.append(os.path.join(os.path.dirname(HERE), '_lib'))
import pnblift
def rd(p): return open(p, 'rb').read().replace(b'\0', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
def cut(s, a, b):
    i = s.find(a); j = s.find(b, i) if i >= 0 else -1
    if j < 0: sys.exit('RESULT: RED (js/main.js has no "%s" ... "%s")' % (a.strip()[:60], b.strip()[:60]))
    return s[i:j]
HELP = r'''
$.fn.day = function () { var D = window.Penumbra.dayBox, el = this[0]; return !el ? undefined : D ? D.get(el) : el.value; };
window.typedInPart = function (el) {
    if (el.classList.contains('pnb-day-in')) { el._was = el.value; el.value = '2/3'; el.dispatchEvent(new Event('input', { bubbles: true })); }
    else Object.defineProperty(el, 'validity', { configurable: true, value: { badInput: true, valid: false } });   // a number box reads as '' then
    return el;
};
window.typedNoMore = function (el) {
    if (el.classList.contains('pnb-day-in')) { el.value = el._was || ''; el.dispatchEvent(new Event('input', { bubbles: true })); } else delete el.validity;
    return el;
};
'''
def script(app):
    mj = rd(os.path.join(app, 'js', 'main.js'))
    lift = lambda n: pnblift.find(mj, n, lang='js')['text']
    dates = cut(mj, '    const _parseDateCache = new Map();', '    /**\n     * date_diff() composite output') + '\n' + '\n'.join(lift(n) for n in ('parseDate', 'resolveDynamicValues', 'resolveKeywordDate', 'resolveDynamicDate', 'penumbraFormatRangeEnd'))
    host = cut(mj, '            resolveDate: function (text', '\n        };\n').rstrip()
    return ('(function () {\nvar moment = (function () { var module = { exports: {} }, exports = module.exports;\n' + rd(os.path.join(app, 'js', 'moment.min.js')) + '\nreturn module.exports; })();\n'   # its own: some pages are without it
            + dates + '\nvar host = {\n' + host + '\n};\nwindow.Penumbra = window.Penumbra || {};\nwindow.Penumbra.journalHost = $.extend(window.Penumbra.journalHost || {}, host);\n})();\n' + rd(os.path.join(app, 'js', 'penumbra_daybox.js')) + '\n' + HELP)
