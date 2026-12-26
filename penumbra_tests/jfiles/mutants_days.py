# Planted breaks for a file's dates typed as on paper (2026-12-24, daybox): main.js's boxes (Penumbra.dayBox) and the reader under them, the Files tab's forms
# (penumbra_journal.js), their look (main.css). Each must turn its page red (days: client_panel.py --tests client_days_tests.js; send: client_big.py --part helpers;
# forms: client_forms.py). The pages run unbroken first: they must be GREEN, or nothing is judged.
#   py -3 mutants_days.py [--app <app dir>] [--lanes N] [--anchors] [name ...]   (no --app: live; 2 lanes, 3 at most)
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import mutants_fsweep_filestab as F   # its pages, several in one browser
F.COPY['days'], F.RUN['days'] = F.COPY['panel'], ['client_panel.py', '--tests', 'client_days_tests.js']
ONE = {'send': ['client_big.py', '--part', 'helpers'], 'forms': ['client_forms.py']}   # each in a browser of its own
FILES = sorted(set(F.COPY['panel'] + F.COPY['text'] + ('js/penumbra_cellsel.js',)))
MJ, PJ, MC = 'js/main.js', 'js/penumbra_journal.js', 'css/main.css'
M = [
    # ---- the box
    ('box-the-browsers-own', 'days', MJ, "<input type=\"text\" class=\"pnb-day-in ' + cls + '\"", "<input type=\"date\" class=\"pnb-day-in ' + cls + '\""),
    ('box-iso-shown', 'days', MJ, "return String(v || '').replace(/^(\\d{4})-(\\d\\d)-(\\d\\d)$/, '$2/$3/$1'); }", "return String(v || ''); }"),
    ('box-day-and-month-turned', 'days', MJ, "'$2/$3/$1'); }", "'$3/$2/$1'); }"),
    ('box-no-tip', 'days', MJ, ": o.tip) + '\"></label>'", ": '') + '\"></label>'"),
    ('calendar-unnamed', 'days', MJ, "aria-label=\"Calendar for ' + name + '\"", "aria-label=\"Calendar\""),
    ('calendar-in-the-label', 'days', MJ, "+ '\"></label>'\n                    + button(", "+ '\">'\n                    + button("),
    # ---- what it reads
    ('read-zeros', 'days', MJ, ".replace(/^0?([1-9]\\d?)([\\/-])0?([1-9]\\d?)\\2(?=\\d{4}$)/, '$1$2$3$2')", ""),
    ('read-no-slashes', 'days', MJ, "'$1/$2/$3')   // without the slashes", "'$2/$1/$3')   // without the slashes"),
    ('read-month-is-a-word', 'days', MJ, "/[a-z]{4}|now|ago/i.test(String(s).replace(MONTH, ''))", "/[a-z]{4}|now|ago/i.test(s)"),
    ('read-blanks', 'days', MJ, "resolveDate(String(s).trim().replace(", "resolveDate(String(s).replace("),
    ('read-short-year', 'days', MJ, "return guessed(s, day) ? '' : day; }", "return day; }"),
    ('read-today-is-short', 'days', MJ, "&& !/[a-z]{4}|now|ago/i.test(String(s).replace(MONTH, '')); }", "; }"),
    ('read-ago-is-short', 'days', MJ, "/[a-z]{4}|now|ago/i", "/[a-z]{4}|now/i"),
    ('read-short-year-said-as-no-date', 'days', MJ, "(guessed(s, taken(s, last)) || /^", "(false && /^"),
    ('read-short-year-dashes', 'days', MJ, " || /^\\d?\\d([\\/-])\\d?\\d\\1\\d\\d$/.test(s) ?", " ?"),
    ('read-last-year', 'days', MJ, "y <= (last || 2100)", "y <= 2100"),
    ('read-any-last-year', 'days', MJ, "y <= (last || 2100)", "y <= 9999"),
    ('read-first-year', 'days', MJ, "return (y >= 1900 && y <= (last", "return (y >= 1000 && y <= (last"),
    ('kept-until-to-2100', 'days', PJ, "{ off: st.kf === '1' || st.busy, last: 9999,", "{ off: st.kf === '1' || st.busy,"),
    ('kept-until-said-to-2100', 'days', MJ, "(last > 2100 ? 'on' : 'to 2100')", "'to 2100'"),
    # ---- the ring and its words
    ('ring-none', 'days', MJ, "if (s) { el.setAttribute('aria-invalid', 'true'); el.title", "if (s) { el.title"),
    ('ring-no-words', 'days', MJ, "el.setAttribute('aria-invalid', 'true'); el.title = why(journalBoxName(el), s, lastOf(el), OR); }", "el.setAttribute('aria-invalid', 'true'); }"),
    ('ring-clear-unsaid', 'days', MJ, "var OR = ', or clear the box';", "var OR = '';"),
    ('ring-stays', 'days', MJ, "$(document).on('input', '.pnb-day-in', function () { ease(this); });", ""),
    ('ring-tip-lost', 'days', MJ, "el.removeAttribute('aria-invalid'); el.title = el.getAttribute('data-tip') || ''; }", "el.removeAttribute('aria-invalid'); }"),
    ('left-not-read', 'days', MJ, "set(this, half(this) || get(this));   // (still", "void 0;   // (still"),
    ('left-with-the-window', 'days', MJ, "if (this.ownerDocument.activeElement !== this) set(this,", "set(this,"),
    ('left-half-dropped', 'days', MJ, "set(this, half(this) || get(this));   // (still", "set(this, get(this));   // (still"),
    # ---- the calendar
    ('calendar-empty', 'days', MJ, "height: el.offsetHeight }).val(get(el));", "height: el.offsetHeight });"),
    ('calendar-elsewhere', 'days', MJ, ".css({ left: el.offsetLeft, top: el.offsetTop, width: el.offsetWidth, height: el.offsetHeight })", ".css({ left: 0, top: 0 })"),
    ('calendar-any-year', 'days', MJ, "min: '1900-01-01', max: lastOf(el) + '-12-31' })", "min: '1900-01-01', max: '2100-12-31' })"),
    ('calendar-seen', 'days', MC, "border: 0; opacity: 0; pointer-events: none; }", "border: 0; pointer-events: none; }"),
    ('calendar-in-the-tab-order', 'days', MJ, "'class': 'pnb-day-under', tabindex: -1,", "'class': 'pnb-day-under',"),
    ('calendar-focus-lost', 'days', MJ, "                el.focus({ preventScroll: true });\n                box.getBoundingClientRect();", "                box.getBoundingClientRect();"),
    ('calendar-pick-unsaid', 'days', MJ, " el.dispatchEvent(new Event('input', { bubbles: true })); });\n                at.appendChild(box);", " });\n                at.appendChild(box);"),
    ('calendar-pick-twice', 'days', MJ, "function (e) { e.stopPropagation(); set(el, box.value ||", "function (e) { set(el, box.value ||"),
    ('calendar-escape-empties', 'days', MJ, "set(el, box.value || (had ? '' : was));", "set(el, box.value);"),
    ('calendar-clear-puts-back', 'days', MJ, "set(el, box.value || (had ? '' : was));", "set(el, box.value || was);"),
    ('calendar-left-lying', 'days', MJ, "                $(at).find('.pnb-day-under').remove();\n", ""),
    ('calendar-no-key', 'days', MJ, "if (e.altKey && e.key === 'ArrowDown') {", "if (false) {"),
    ('calendar-every-arrow', 'days', MJ, "if (e.altKey && e.key === 'ArrowDown') {", "if (e.key === 'ArrowDown') {"),
    ('calendar-takes-the-focus', 'days', MJ, "$(document).on('mousedown', '.pnb-day-cal', function (e) { e.preventDefault(); });", ""),
    ('calendar-while-off', 'days', MJ, "if (!PICKER || !at || el.disabled) return;", "if (!PICKER || !at) return;"),
    ('calendar-seen-while-off', 'days', MC, ".pnb-day > label:has(:disabled) ~ .pnb-day-cal { visibility: hidden; }", ""),
    ('manager-let-in', 'days', MJ, "autocomplete=\"off\" data-1p-ignore data-lpignore=\"true\" data-bwignore=\"true\" data-form-type=\"other\"';\n            function html(", "autocomplete=\"off\"';\n            function html("),
    ('manager-moves-the-button', 'days', MC, ".pnb-day > label { display: inline-flex; align-items: center; min-width: 0; }", ".pnb-day > label { display: inline-flex; align-items: center; gap: 5px; min-width: 0; }"),
    ('manager-behind-the-label', 'days', MC, ".pnb-day { position: relative; gap: 0; }", ".pnb-day { position: relative; }"),
    ('manager-button-while-off', 'days', MC, ".pnb-day > label:has(:disabled) ~ .pnb-day-cal", ".pnb-day > label:has(:disabled) + .pnb-day-cal"),
    ('calendar-beside-the-box', 'days', MC, ".pnb-day > .pnb-day-cal { position: absolute; top: 0;", ".pnb-day > .pnb-day-cal { top: 0;"),
    ('calendar-hard-to-hit', 'days', MC, ".pnb-day > .pnb-day-cal::before { content: ''; position: absolute; inset: -3px 0; }", ""),
    ('box-too-narrow', 'days', MC, "width: calc(6.5em + 32px);", "width: calc(4em + 26px);"),
    # ---- the forms: nothing that is no day is sent, nothing typed is lost
    ('wrong-not-stopped', 'days', MJ, "function half(el) { var s = el && el.classList.contains('pnb-day-in') ? el.value.trim() : '';", "function half(el) { var s = '';"),
    ('wrong-not-looked-for', 'days', MJ, "root.querySelectorAll('.pnb-day-in, input[type=\"number\"]')", "root.querySelectorAll('input[type=\"number\"]')"),
    ('wrong-order-by-its-look', 'days', MJ, "from = D.get(r.querySelector('.journal-doc-date')), to = D.get(ex);", "from = (r.querySelector('.journal-doc-date') || {}).value, to = (ex || {}).value;"),
    ('wrong-order', 'send', MJ, "if (!from || !to || to >= from) return false;", "if (true) return false;"),
    # ...and the reader is put in the box with what stands there selected
    ('entered-adds', 'days', MJ, "if (el.classList.contains('pnb-day-in')) el.select(); }", "}"),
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
