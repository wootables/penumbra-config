# Planted breaks for a file's dates typed as on paper (2026-12-24, daybox): the boxes and their reader (js/penumbra_daybox.js, out of main.js since 2026-12-25), the Files tab's forms
# (penumbra_journal.js), their look (main.css). Each must turn its page red (days: client_panel.py --tests client_days_tests.js; send: client_big.py --part helpers;
# forms: client_forms.py). The pages run unbroken first: they must be GREEN, or nothing is judged.
#   py -3 mutants_days.py [--app <app dir>] [--lanes N] [--anchors] [name ...]   (no --app: live; 2 lanes, 3 at most)
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import mutants_fsweep_filestab as F   # its pages, several in one browser
F.COPY['days'], F.RUN['days'] = F.COPY['panel'], ['client_panel.py', '--tests', 'client_days_tests.js']
ONE = {'send': ['client_big.py', '--part', 'helpers'], 'forms': ['client_forms.py']}   # each in a browser of its own
FILES = sorted(set(F.COPY['panel'] + F.COPY['text'] + ('js/penumbra_cellsel.js',)))
MJ, PJ, MC, DB = 'js/main.js', 'js/penumbra_journal.js', 'css/main.css', 'js/penumbra_daybox.js'
M = [
    # ---- the box
    ('box-the-browsers-own', 'days', DB, "<input type=\"text\" class=\"pnb-day-in' + (cls", "<input type=\"date\" class=\"pnb-day-in' + (cls"),
    ('box-iso-shown', 'days', DB, "return m + '/' + d + '/' + y + (h ?", "return y + '-' + m + '-' + d + (h ?"),
    ('box-day-and-month-turned', 'days', DB, "return m + '/' + d + '/' + y + (h ?", "return d + '/' + m + '/' + y + (h ?"),
    ('box-no-tip', 'days', DB, "OR, first) : o.tip || '') + '\">';", "OR, first) : '') + '\">';"),
    ('calendar-unnamed', 'days', DB, "aria-label=\"Calendar' + (named ? ' for ' + named : '') + '\"", "aria-label=\"Calendar\""),
    ('calendar-in-the-label', 'days', DB, "+ '</label>' + button(name, 'pnb-day-cal ' + cls + '-cal') + '</span>';", "+ button(name, 'pnb-day-cal ' + cls + '-cal') + '</label></span>';"),
    # ---- what it reads
    ('read-zeros', 'days', DB, "if ((m = /^(\\d{1,2})([\\/-])(\\d{1,2})\\2(\\d{4})$/.exec(s)))", "if ((m = /^([1-9]\\d?)([\\/-])([1-9]\\d?)\\2(\\d{4})$/.exec(s)))"),
    ('read-no-slashes', 'days', DB, "return day(+m[3], +m[1], +m[2], first, last); }", "return day(+m[3], +m[2], +m[1], first, last); }"),
    ('read-month-is-a-word', 'days', DB, "/[a-z]{4}|now|ago/i.test(String(s).replace(MONTH, ''))", "/[a-z]{4}|now|ago/i.test(s)"),
    ('read-blanks', 'days', DB, "        s = String(s).trim();\n        if ((m", "        s = String(s);\n        if ((m"),
    ('read-short-year', 'days', DB, "return guessed(s, d) ? '' : d; }", "return d; }"),
    ('read-today-is-short', 'days', DB, "&& !/[a-z]{4}|now|ago/i.test(String(s).replace(MONTH, '')); }", "; }"),
    ('read-ago-is-short', 'days', DB, "/[a-z]{4}|now|ago/i", "/[a-z]{4}|now/i"),
    ('read-short-year-said-as-no-date', 'days', DB, "{ return guessed(s, taken(s, last, first)) || /^", "{ return false && /^"),
    ('read-short-year-dashes', 'days', DB, " || /^\\d?\\d([\\/-])\\d?\\d\\1\\d\\d$/.test(s); }", "; }"),
    ('read-last-year', 'days', DB, "y <= (last || 2100)", "y <= 2100"),
    ('read-any-last-year', 'days', DB, "y <= (last || 2100)", "y <= 9999"),
    ('read-first-year', 'days', DB, "y >= (first || 1900)", "y >= 1000"),
    ('kept-until-to-2100', 'days', PJ, "{ off: st.kf === '1' || st.busy, last: 9999,", "{ off: st.kf === '1' || st.busy,"),
    ('kept-until-said-to-2100', 'days', DB, "(last > 2100 ? 'on' : 'to 2100')", "'to 2100'"),
    # ---- the ring and its words
    ('ring-none', 'days', DB, "        el.setAttribute('aria-invalid', 'true');\n", ""),
    ('ring-no-words', 'days', DB, "        el.title = (timed(el) ? whyTime : why)(called(el), s, lastOf(el), OR, firstOf(el));\n", ""),
    ('ring-clear-unsaid', 'days', DB, "var OR = ', or clear the box';", "var OR = '';"),
    ('ring-stays', 'days', DB, "    on('input', '.pnb-day-in', ease);\n", ""),
    ('ring-tip-lost', 'days', DB, "        el.title = el.getAttribute('data-tip') || '';\n", ""),
    ('left-not-read', 'days', DB, "if (el.ownerDocument.activeElement !== el) { set(el, el.value); }", ""),
    ('left-with-the-window', 'days', DB, "if (el.ownerDocument.activeElement !== el) { set(el, el.value); }", "set(el, el.value);"),
    ('left-half-dropped', 'days', DB, "if (el.ownerDocument.activeElement !== el) { set(el, el.value); }", "if (el.ownerDocument.activeElement !== el) { set(el, get(el)); }"),
    # ---- the calendar
    ('calendar-empty', 'days', DB, "        under.value = had;\n", ""),
    ('calendar-elsewhere', 'days', DB, "        under.style.left = el.offsetLeft + 'px';\n        under.style.top = el.offsetTop + 'px';\n", "        under.style.left = under.style.top = '0px';\n"),
    ('calendar-any-year', 'days', DB, "end('max', lastOf(el) + '-12-31', 'T23:59');", "end('max', '2100-12-31', 'T23:59');"),
    ('calendar-seen', 'days', MC, "border: 0; opacity: 0; pointer-events: none; }", "border: 0; pointer-events: none; }"),
    ('calendar-in-the-tab-order', 'days', DB, "        under.tabIndex = -1;\n", ""),
    ('calendar-focus-lost', 'days', DB, "        el.focus({ preventScroll: true });\n", ""),
    ('calendar-pick-unsaid', 'days', DB, " tell(el, 'input'); });", " });"),
    ('calendar-pick-twice', 'days', DB, "function (e) { e.stopPropagation(); set(el, text(under.value ||", "function (e) { set(el, text(under.value ||"),
    ('calendar-escape-empties', 'days', DB, "set(el, text(under.value || (had ? '' : was)));", "set(el, text(under.value));"),
    ('calendar-clear-puts-back', 'days', DB, "set(el, text(under.value || (had ? '' : was)));", "set(el, text(under.value || was));"),
    ('calendar-left-lying', 'days', DB, "        Array.prototype.forEach.call(at.querySelectorAll('.pnb-day-under'), function (x) { x.parentNode.removeChild(x); });\n", ""),
    ('calendar-no-key', 'days', DB, "if (e.altKey && e.key === 'ArrowDown') {", "if (false) {"),
    ('calendar-every-arrow', 'days', DB, "if (e.altKey && e.key === 'ArrowDown') {", "if (e.key === 'ArrowDown') {"),
    ('calendar-takes-the-focus', 'days', DB, "    on('mousedown', '.pnb-day-cal', function (el, e) { e.preventDefault(); });", ""),
    ('calendar-while-off', 'days', DB, "if (!PICKER || !at || el.disabled) { return; }", "if (!PICKER || !at) { return; }"),
    ('calendar-seen-while-off', 'days', MC, ".pnb-day:has(.pnb-day-in:disabled) > .pnb-day-cal { visibility: hidden; }", ""),
    ('manager-let-in', 'days', DB, "autocomplete=\"off\" data-1p-ignore data-lpignore=\"true\" data-bwignore=\"true\" data-form-type=\"other\"';", "autocomplete=\"off\"';"),
    ('manager-moves-the-button', 'days', MC, ".pnb-day > label { display: inline-flex; align-items: center; min-width: 0; }", ".pnb-day > label { display: inline-flex; align-items: center; gap: 5px; min-width: 0; }"),
    ('manager-behind-the-label', 'days', MC, ".pnb-day { position: relative; display: inline-flex; min-width: 0; max-width: 100%; gap: 0; }", ".pnb-day { position: relative; display: inline-flex; min-width: 0; max-width: 100%; }"),
    ('manager-button-while-off', 'days', MC, ".pnb-day:has(.pnb-day-in:disabled) > .pnb-day-cal", ".pnb-day > label:has(:disabled) + .pnb-day-cal"),
    ('calendar-beside-the-box', 'days', MC, ".pnb-day > .pnb-day-cal { position: absolute; top: 0;", ".pnb-day > .pnb-day-cal { top: 0;"),
    ('calendar-hard-to-hit', 'days', MC, ".pnb-day > .pnb-day-cal::before { content: ''; position: absolute; inset: min(0px, (100% - 24px) / 2) 0; }", ""),
    ('box-too-narrow', 'days', MC, "width: calc(6.5em + 32px);", "width: calc(4em + 26px);"),
    # ---- the forms: nothing that is no day is sent, nothing typed is lost
    ('wrong-not-stopped', 'days', DB, "function half(el) { var s = is(el) ? el.value.trim() : '';", "function half(el) { var s = '';"),
    ('wrong-not-looked-for', 'days', MJ, "root.querySelectorAll('.pnb-day-in, input[type=\"number\"]')", "root.querySelectorAll('input[type=\"number\"]')"),
    ('wrong-order-by-its-look', 'days', MJ, "from = D.get(r.querySelector('.journal-doc-date')), to = D.get(ex);", "from = (r.querySelector('.journal-doc-date') || {}).value, to = (ex || {}).value;"),
    ('wrong-order', 'send', MJ, "if (!from || !to || to >= from) return false;", "if (true) return false;"),
    # ...and the reader is put in the box with what stands there selected
    ('entered-adds', 'days', DB, "if (is(el)) { el.select(); } }", "}"),
    ('entered-details-adds', 'days', PJ, "flDay().enter(wrong.el); return; }\n        flDetDraft($f[0]);", "wrong.el.focus(); return; }\n        flDetDraft($f[0]);"),
    ('entered-version-adds', 'days', PJ, "flNvErr($f[0], st, wrong.message); flDay().enter(wrong.el);", "flNvErr($f[0], st, wrong.message); wrong.el.focus();"),
    ('entered-field-adds', 'days', PJ, "        flDay().enter(el);\n        return true;", "        el.focus();\n        return true;"),
    ('entered-drawn-anew-adds', 'days', PJ, "if (el) flDay().enter(el); } else flFocusBack(at);", "if (el) el.focus(); } else flFocusBack(at);"),
    ('entered-back-adds', 'days', PJ, "flDay().enter($e[0], { preventScroll: true });", "$e[0].focus({ preventScroll: true });"),
    ('entered-note-box-adds', 'forms', PJ, "flDay().enter(wrong.el); return; }\n        if (tooManyMentions(text)) return;", "wrong.el.focus(); return; }\n        if (tooManyMentions(text)) return;"),
    ('months-do-not-wait', 'days', MJ, "if (why === 'date' && D.half(dd)) return;", ""),
    ('months-iso-shown', 'days', MJ, "if (v || a === '1') D.set(ex, v);", "if (v || a === '1') ex.value = v;"),
    ('months-from-today', 'days', MJ, "journalAddMonths(day || added || journalDocToday(), mo)", "journalAddMonths(added || journalDocToday(), mo)"),
    ('draft-half-lost', 'days', PJ, "        st[k + 'x'] = s;\n", "        st[k + 'x'] = '';\n"),
    ('draft-half-taken-for-the-day', 'days', PJ, "        if (!s) st[k] = flDay().get(el);\n", "        st[k] = s || flDay().get(el);\n"),
    ('draft-half-not-typed', 'days', PJ, "e: !!st.ex || (st.e || '')", "e: (st.e || '')"),
    ('draft-followed-while-typed', 'days', PJ, "if (!r || st.busy || flDetTouched(st).any || (f && flHalf(f))) return;", "if (!r || st.busy) return;"),
    ('draft-half-version-not-typed', 'days', PJ, "st.d || st.dx || st.ex ||", "st.d ||"),
    ('permanent-ringed', 'days', PJ, "if (st.kf && st.kx) { st.kx = ''; flDay().set(kin, st.k); }", ""),
    ('keep-rule-half-stays', 'days', PJ, "st.kh = st.kx = '';", "st.kh = '';"),
    ('forms-the-browsers-own', 'days', PJ, "return P.dayBox || {", "return {"),
    ('draft-day-before-lost', 'days', PJ, "        if (!s) st[k] = flDay().get(el);\n", "        st[k] = flDay().get(el);\n"),
    ('old-page', 'days', PJ, "return P.dayBox || {", "return P.dayBox; return {"),
    ('old-page-kept-until', 'days', PJ, "max=\"' + (o.last || 2100) + '-12-31\"", "max=\"2100-12-31\""),
    # ---- the note box's row
    ('note-sent-as-typed', 'send', MJ, "var dd = window.Penumbra.dayBox.get(row.querySelector('.journal-doc-date')),", "var dd = (row.querySelector('.journal-doc-date') || {}).value,"),
    ('note-box-the-browsers-own', 'send', MJ, "+ window.Penumbra.dayBox.html('Dated', 'journal-doc-date', '', { tip: 'The document\\'s own date, as on it (optional)' })", "+ '<label class=\"journal-doc-f\"><span>Dated</span><input type=\"date\" class=\"journal-doc-date\"></label>'"),
    ('note-half-posted', 'forms', MJ, "if (x.disabled || !(s ||", "if (x.disabled || !(false ||"),
]
def alone(m):   # one page in a browser of its own
    name, kind, rel, old, new = m; d = tempfile.mkdtemp(prefix='pnbdb_')
    try:
        for f in FILES:
            os.makedirs(os.path.dirname(os.path.join(d, f)) or d, exist_ok=True); shutil.copyfile(os.path.join(F.APP, f), os.path.join(d, f))
        if old is not None:
            p = os.path.join(d, rel); b = open(p, 'rb').read()
            if b.count(b'\r\n') > b.count(b'\n') // 2: old, new = old.replace('\n', '\r\n'), new.replace('\n', '\r\n')
            if b.count(old.encode('utf-8')) != 1: return {name: ('ANCHOR %d' % b.count(old.encode('utf-8')), '')}
            open(p, 'wb').write(b.replace(old.encode('utf-8'), new.encode('utf-8')))
        for _ in range(3):
            o = subprocess.run([sys.executable, os.path.join(HERE, ONE[kind][0]), '--app', d] + ONE[kind][1:], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600).stdout
            t = re.findall(r'TOTAL pass=(\d+) fail=(\d+)', o)
            if t: break
        if not t: return {name: ('NO TOTAL', o[-200:])}
        bad = sum(int(x[1]) for x in t)
        return {name: ('KILLED', ' '.join(l.split('  ')[0][5:] for l in o.splitlines() if l.startswith('FAIL'))) if bad else ('SURVIVED', str(sum(int(x[0]) for x in t)))}
    finally: shutil.rmtree(d, ignore_errors=True)
def judged(ms): return F.judged(ms) if ms[0][1] == 'days' else alone(ms[0])
if __name__ == '__main__':
    print('app: ' + F.APP, flush=True); names = F.args
    if '--anchors' in names:
        bad = 0
        for name, kind, rel, old, new in M:
            c = open(os.path.join(F.APP, rel), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n').count(old)
            if c != 1: bad += 1; print('%-34s ANCHOR %d' % (name, c), flush=True)
        print('anchors: %d of %d bad' % (bad, len(M))); sys.exit(1 if bad else 0)
    todo = [m for m in M if not names or m[0] in names]; kinds = sorted(set(m[1] for m in todo)); k = 0
    with cf.ThreadPoolExecutor(F.LANES) as ex:
        for res in ex.map(judged, [[(x, x, '', None, None)] for x in kinds]):
            for kind, (v, n) in res.items():
                if v != 'SURVIVED': print('CONTROL (%s) is not GREEN: %s %s - nothing judged' % (kind, v, n[:300]), flush=True); os._exit(2)
                print('control %s GREEN (%s checks)' % (kind, n), flush=True)
        days = [m for m in todo if m[1] == 'days']
        for res in ex.map(judged, [days[i:i + F.BATCH] for i in range(0, len(days), F.BATCH)] + [[m] for m in todo if m[1] != 'days']):
            for name, (v, why) in res.items():
                k += v == 'KILLED'; print('%-34s %-9s %s' % (name, v, ' '.join(why.split()[:5])), flush=True)
    print('killed %d of %d' % (k, len(todo))); sys.exit(0 if k == len(todo) else 1)
