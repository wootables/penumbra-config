# DAYBOX, the planted faults: each breaks one thing in a copy of the app, and the part of the suite that is about it has to turn red.
#   py -3 mutants.py [--app APP_DIR] [--only name,name] [--n 3]          against the live files by default (the app itself is only read)
import concurrent.futures as cf, os, queue, re, shutil, sys, tempfile, threading, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import run
sys.path.append(os.path.join(os.environ.get('PNB_TESTS') or os.path.dirname(HERE), '_lib')); import pnbserve
D, M, T, B, C, F, J, N = ('js/' + x + '.js' for x in ('penumbra_daybox', 'main', 'penumbra_tiles', 'penumbra_dashboard', 'penumbra_calc', 'penumbra_forms', 'penumbra_journal', 'penumbra_notice_email'))
H, A, S, I = 'health.php', 'analytics_all.php', 'system_notice.php', 'index.php'
FAULTS = [   # name, file, what stands there once, what stands there then (two texts to change: both as tuples), the parts that must see it
    # ---- the text that is read
    ('month-day', D, 'return day(+m[4], +m[1], +m[3], first, last); }', 'return day(+m[4], +m[3], +m[1], first, last); }', 'core read'),
    ('iso', D, 'return day(+m[1], +m[2], +m[3], first, last); }', 'return day(+m[1], +m[3], +m[2], first, last); }', 'core read'),
    ('no-slashes', D, 'return day(+m[3], +m[1], +m[2], first, last); }', 'return ""; }', 'core'),
    ('in-words', D, 'return day(+m[3], month(m[1]), +m[2], first, last); }', 'return day(+m[3], month(m[1]) + 1, +m[2], first, last); }', 'core read'),
    ('two-digits', D, "return guessed(s, d) ? '' : d; }", 'return d; }', 'read strip attach'),
    ('no-such-day', D, " && t.getUTCMonth() === m - 1 && t.getUTCDate() === d ? ", ' ? ', 'core read'),
    ('any-year', D, 'return y >= (first || 1900) && y <= (last || 2100) && ', 'return ', 'core'),
    ('first-year', D, 'function firstOf(el) { return +el.getAttribute(\'data-first\') || 1900; }', 'function firstOf(el) { return 1900; }', 'core strip'),
    ('last-year', D, 'function lastOf(el) { return +el.getAttribute(\'data-last\') || 2100; }', 'function lastOf(el) { return 2100; }', 'core'),
    ('today', D, 't.setDate(t.getDate() + (m[3] ? -1 : m[4] ? 1 : +((m[1] || \'\') + (m[2] || 0))));', '', 'core'),
    ('noon', D, 'if (m[4]) { h = h % 12 + ', 'if (m[4]) { h = h + ', 'core'),
    ('am-or-pm', D, "{ return { day: m[1], at: '?' }; }", "{ return { day: m[1], at: two(h) + ':' + (m[3] || '00') }; }", 'core admin'),
    ('minutes', D, 'if (+m[3] > 59 || ', 'if (', 'core'),
    ('time-lost', D, "return d && d + 'T' + p.at;", 'return d;', 'core admin'),
    # ---- the box
    ('shown-as-data', D, "return m + '/' + d + '/' + y + (h ?", "return y + '-' + m + '-' + d + (h ?", 'core gantt calc'),
    ('no-ring', D, "        el.setAttribute('aria-invalid', 'true');\n", '', 'core history'),
    ('ring-stays', D, "        el.removeAttribute('aria-invalid');\n", '', 'core'),
    ('no-words', D, "calm(function () { if (el.hasAttribute('aria-invalid')) { x.textContent = el.title; } });", '', 'core gantt health'),
    ('words-move-the-button', D, 'if (pressed) { later.push(run); } else { run(); }', 'run();', 'core health metrics admin'),
    ('words-never-come', D, 'later.splice(0).forEach(function (run) { run(); });', '', 'core'),
    ('words-after-it-is-put-right', D, "if (el.hasAttribute('aria-invalid')) { x.textContent = el.title; }", 'x.textContent = words;', 'core'),
    ('no-key-counts', D, "['mouseup', 'dragend', 'keydown']", "['mouseup', 'dragend']", 'core'),
    ('no-move-counts', D, 'if (pressed && !e.buttons) { up(); }', '', 'core'),
    ('any-move-counts', D, 'if (pressed && !e.buttons) { up(); }', 'up();', 'core'),
    ('before-the-click', D, 'setTimeout(function () { later.splice(0).forEach(function (run) { run(); }); }, 0);', 'later.splice(0).forEach(function (run) { run(); });', 'core'),
    ('words-stay', D, "        el.title = el.getAttribute('data-tip') || '';\n        say(el, '');\n", "        el.title = el.getAttribute('data-tip') || '';\n", 'core history'),
    ('tip-lost', D, "        el.title = el.getAttribute('data-tip') || '';\n        say(el, '');\n", "        say(el, '');\n", 'core'),
    ('left-as-typed', D, "if (el.ownerDocument.activeElement !== el) { set(el, el.value); }", '', 'core'),
    ('left-with-the-window', D, "if (el.ownerDocument.activeElement !== el) { set(el, el.value); }", 'set(el, el.value);', 'core'),
    ('off-is-asked', D, "var s = el && !el.disabled ? half(el) : '';", "var s = el ? half(el) : '';", 'core'),
    ('not-selected', D, 'if (is(el)) { el.select(); }', '', 'core health'),
    ('own-class-lost', D, 'v: v, cls: el.className, time:', "v: v, cls: '', time:", 'core forms'),
    ('not-escaped', D, "{ '&': '&amp;', '<': '&lt;', '>': '&gt;', '\"': '&quot;', \"'\": '&#39;' }[c]", 'c', 'core'),
    ('no-password-manager', D, 'data-lpignore="true" ', '', 'core'),
    ('form-sends-the-text', D, 'e.formData.set(el.name, get(el) || el.value.trim());', '', 'core admin'),
    ('no-name', D, "String(el.getAttribute('aria-label') || t)", "String('')", 'core gantt'),
    ('star-in-the-name', D, "function (x) { x.parentNode.removeChild(x); });   // the star", "function (x) { });   // the star", 'core forms'),
    # ---- the calendar
    ('no-button', D, "return PICKER ? '<button", "return !PICKER ? '<button", 'core strip calc'),
    ('pick-unsaid', D, "e.stopPropagation(); tell(el, 'change'); }", 'e.stopPropagation(); }', 'core audit'),
    ('pick-told-as-typed', D, "bubbles: true, detail: 'calendar'", 'bubbles: true', 'core metrics'),
    ('no-limits', D, "        end('max', lastOf(el) + '-12-31', 'T23:59');\n", '', 'core health'),
    ('opens-at-today', D, '        under.value = had;\n', '', 'core'),
    ('two-under', D, "'.pnb-day-under'), function (x) { x.parentNode.removeChild(x); }", "'.pnb-day-under'), function (x) { }", 'core'),
    ('focus-lost', D, '        el.focus({ preventScroll: true });\n', '', 'core'),
    ('typed-text-lost', D, "set(el, text(under.value || (had ? '' : was)));", 'set(el, text(under.value));', 'core'),
    ('no-alt-down', D, "if (e.altKey && e.key === 'ArrowDown') { e.preventDefault(); open(el); }", '', 'core'),
    ('opens-when-off', D, 'if (!PICKER || !at || el.disabled) { return; }', 'if (!PICKER || !at) { return; }', 'core'),
    ('in-the-tab-order', D, '        under.tabIndex = -1;\n', '', 'core'),
    ('cell-not-read', D, "var had = el ? dayIn(el) : ''", 'var had = get(el)', 'core'),
    ('cell-filled-as-data', D, "set(el, text(under.value || (had ? '' : was)));", "set(el, under.value || (had ? '' : was));", 'core'),
    ('icon-moves-the-button', 'css/main.css', 'min-width: 0; max-width: 100%; gap: 0; }', 'min-width: 0; max-width: 100%; gap: 6px; }', 'core'),
    # ---- the year is seen whole, in every theme
    ('box-cuts-the-year', 'css/main.css', '.pnb-day .pnb-day-in { box-sizing: border-box; min-width: 0; width: calc(6.5em + 32px);', '.pnb-day .pnb-day-in { box-sizing: border-box; min-width: 0; width: calc(4.6em + 32px);', 'history audit'),
    ('strip-cuts-the-year', 'css/main.css', '.pnb-fstrip .pnb-fs-group .pnb-fs-rangebox .pnb-fs-bound.pnb-day-in { width: calc(7.4em + 38px); }', '.pnb-fstrip .pnb-fs-group .pnb-fs-rangebox .pnb-fs-bound.pnb-day-in { width: calc(5em + 32px); }', 'strip dash'),
    ('calc-cuts-the-year', C, 'pnb-calc-knob-d{width:calc(6.5em + 32px);min-width:calc(6.5em + 32px);', 'pnb-calc-knob-d{width:62px;min-width:62px;', 'calc'),
    # ---- a filter strip, on a report and on a dashboard
    ('strip-reads-as-data', T, "return kind !== 'date' || v === '' ? fsBound(v, kind) : window.Penumbra.dayBox.read(v, 9999, 1) || null;", 'return fsBound(v, kind);', 'strip dash'),
    ('strip-takes-no-date', T, 'window.Penumbra.dayBox.read(v, 9999, 1) || null;', "window.Penumbra.dayBox.read(v, 9999, 1);", 'strip dash'),
    ('strip-commit', M, 'var b = _pnbFsLib().typed(this.value, kind);', 'var b = _pnbFsLib().bound($(this).val(), kind);', 'strip'),
    ('strip-shows-the-data', M, "window.Penumbra.dayBox.set(this, rg[$(this).attr('data-fs-bound')] || '');", "$(this).val(rg[$(this).attr('data-fs-bound')] || '');", 'strip'),
    ('dash-commit', B, 'var b = T.strip.typed(this.value, kind);', 'var b = T.strip.bound($(this).val(), kind);', 'dash'),
    ('dash-clear', B, "find('.pnb-fs-bound').each(function () { this.defaultValue = this.value; });\n        controlsApply(", "find('.nothing').each(function () { this.defaultValue = this.value; });\n        controlsApply(", 'dash'),
    # ---- the chart builder
    ('gantt-reads-the-text', M, "        return D.get(el);\n    }\n", "        return el.value;\n    }\n", 'gantt'),
    ('gantt-always-there', M, "$('#vizGanttEndDay').toggle($('#vizGanttEnd').val() === '@date');", "$('#vizGanttEndDay').show();", 'gantt'),
    ('gantt-no-today', M, "if (!_vizGanttEndDay() && $(this).val() === '@date' && _vizGanttEndDay('today')) $('#vizGanttEndDate').trigger('change');", '_vizGanttEndDay();', 'gantt'),
    ('gantt-old-day-kept', M, "        _vizGanttEndDay('');   // (gone)\n", '', 'gantt'),
    ('gantt-opened-empty', M, '                    _vizGanttEndDay(String(c.groupBy).slice(6));\n', '', 'gantt'),
    ('gantt-no-reason', I, 'id="vizGanttEndDate" data-say="vizGanttEndSay"', 'id="vizGanttEndDate" data-say="x"', 'gantt'),
    ('page-boxes-late', D, "function (el) { dress(el); });\n", "function (el) { });\n", 'gantt history'),
    # ---- the console in its own window (daybox3)
    ('console-not-told', D, "    document.addEventListener('penumbra:console-window', function (e) { if (e.detail && e.detail.doc) { listen(e.detail.doc); } });\n", '', 'console'),
    ('console-asks-the-page', D, '            doc.addEventListener(what, function (e) {\n', '            document.addEventListener(what, function (e) {\n', 'console'),
    ('console-moves-the-button', D, "doc.addEventListener('mousedown', function () { pressed = true; }, true);", "document.addEventListener('mousedown', function () { pressed = true; }, true);", 'console'),
    # ---- the audit log
    ('audit-asks-for-the-text', M, '        var v = window.Penumbra.dayBox.get(this);\n', '        var v = this.value;\n', 'audit'),
    ('audit-asks-anyway', M, '        if (window.Penumbra.dayBox.wrong([this])) return;   // no date: its words say so, and the list stays as it is\n', '', 'audit'),
    ('audit-no-calendar', M, '        window.Penumbra.dayBox.open($d[0]);\n', '', 'audit'),
    ('audit-clear', M, "$('#auditJumpDate').data('open', false).each(function () { window.Penumbra.dayBox.set(this, ''); });", "$('#auditJumpDate').data('open', false);", 'audit'),
    # ---- the calculated columns
    ('calc-reads-the-text', C, 'if (isDateInput(inp)) return typedDay(v);', 'if (isDateInput(inp)) return v || null;', 'calc'),
    ('calc-shows-the-data', C, 'return isDateInput(inp) ? days().text(v) : trimNum(v, 10); }', 'return isDateInput(inp) ? v : trimNum(v, 10); }', 'calc'),
    ('calc-no-reason', C, "(isDateInput(cur) ? esc(days().why(cur.name, txt.slice(0, 40), 9999, '', 1)) + ' It stays at ' : ", '(', 'calc'),
    ('calc-no-limits', C, "' max=\"' + esc(x.max) + '\"' : '') + (x.step !== undefined ? ' step=\"' + x.step + '\"' : '') })", "'' : '') + (x.step !== undefined ? ' step=\"' + x.step + '\"' : '') })", 'calc'),
    ('calc-dialog-no-reason', C, "if (rd(val) === null) return date && val ? why('default', val) : ", 'if (rd(val) === null) return ', 'calcdlg'),
    ('calc-dialog-kind', C, 'var keep = date ? typedDay(el.value) : ', 'var keep = date ? \'\' : ', 'calcdlg'),
    # ---- the forms
    ('form-sends-what-was-typed', F, 'function valueOf(fld) { return fld.day ? fld.day.get(fld.ctrl) : fld.ctrl.value; }', 'function valueOf(fld) { return fld.ctrl.value; }', 'forms'),
    ('form-takes-no-date', F, 'noDay = fld.day ? fld.day.wrong([fld.ctrl]) : null;', 'noDay = null;', 'forms'),
    ('form-no-reason', F, "showError(why || 'Please fill in the highlighted field.');", "showError('Please fill in the highlighted field.');", 'forms'),
    ('form-class-lost', F, "            fld.ctrl.classList.remove('pf-invalid');\n            noDay", "            fld.ctrl.className = 'pf-control';\n            noDay", 'forms'),
    ('form-not-selected', F, 'if (why) { bad.day.enter(bad.ctrl); } else { bad.ctrl.focus(); }', 'bad.ctrl.focus();', 'forms'),
    # ---- the journal: Toggle History, a file being attached
    ('history-asks-anyway', J, "        if (P.dayBox && P.dayBox.wrong && P.dayBox.wrong($('#jHistFrom, #jHistTo').get())) return;   // (daybox2) no date: said there, and the list stays\n", '', 'history'),
    ('history-asks-for-the-text', J, 'return new_ ? D.get(el) : el.value;', 'return el.value;', 'history'),
    ('history-clear', J, "$('#jHistToggle').val(''); jHistDay('jHistFrom', ''); jHistDay('jHistTo', '');\n", "$('#jHistToggle').val('');\n", 'history'),
    ('history-opened-again', J, "$('#jHistUser').val(''); jHistDay('jHistFrom', ''); jHistDay('jHistTo', '');\n", "$('#jHistUser').val('');\n", 'history'),
    ('history-no-reason', I, 'id="jHistTo" data-say="jHistSay"', 'id="jHistTo" data-say="x"', 'history'),
    ('attach-expires-first', M, 'if (!from || !to || to >= from) return false;', 'return false;', 'attach'),
    ('attach-takes-no-date', M, "                if (x.disabled || !(s || (x.validity && x.validity.badInput))) return false;\n", '                return false;\n', 'attach'),
    # ---- By email
    ('email-asks-for-the-text', N, 's[k] = day.get(this); changed(day.calm);', 's[k] = this.value; changed();', 'admin'),
    ('email-moves-the-button', N, 'changed(day.calm);', 'changed();', 'admin'),
    ('email-no-reason', N, "{ say: 'neDay' + i }", '{}', 'admin'),
    # ---- Health
    ('health-takes-no-date', H, '        if (bad) { day.enter(bad.el); return; }   // no date: said beside Apply\n', '', 'health'),
    ('health-no-reason', H, "day.dress(inp, { say: 'pnbRangeErr' });", 'day.dress(inp, {});', 'health'),
    ('health-old-days-kept', H, "        day.set(fromIn, btn.getAttribute('data-from') || '');\n", '', 'health'),
    ('health-days-to-come', H, 'id="pnbRangeFrom" max="<?php echo pnb_h($pnbToday); ?>"', 'id="pnbRangeFrom"', 'health'),
    ('health-not-selected', H, 'if (first) day.enter(first);', 'if (first) first.focus();', 'health'),
    # ---- Metrics
    ('metrics-goes-as-it-is-typed', A, "filterChanged(e.detail !== 'calendar');", 'filterChanged(false);', 'metrics'),
    ('metrics-pick-waits', A, "filterChanged(e.detail !== 'calendar');", 'filterChanged(true);', 'metrics'),
    ('metrics-goes-without-a-date', A, '        if (datePairs.some(function (p) { return p.refused(); })) return;', '', 'metrics'),
    ('metrics-asks-though-not-used', A, 'const bad = used() ? day.wrong(boxes) : null;', 'const bad = day.wrong(boxes);', 'metrics'),
    ('metrics-enter', A, '                if (pair.ready()) submitFilters();\n                else if (!pair.refused()) pair.enter();\n', '', 'metrics'),
    ('metrics-quick-range-kept', A, "if (qrIn) qrIn.value = '';   // typed dates are not a quick range any more", '', 'metrics'),
    ('metrics-no-reason', A, "{ say: 'fRangeSay' }", '{}', 'metrics'),
    ('metrics-dressed-late', A, ("                <script>['fFrom', 'fTo'].forEach(function (id) { Penumbra.dayBox.dress(document.getElementById(id), { say: 'fRangeSay' }); });</script>\n", "            if (touched) el.addEventListener('input', touched);\n"),
        ('', "            day.dress(el, { say: 'fRangeSay' });\n            if (touched) el.addEventListener('input', touched);\n"), 'metrics'),
    ('metrics-other-end', A, 'day.enter(day.get(fromIn) ? toIn : fromIn);', 'day.enter(fromIn);', 'metrics'),
    # ---- Notice & Maintenance
    ('notice-sends-it', S, '            if (bad) { e.preventDefault(); DAY.enter(bad.el); return; }\n', '', 'admin'),
    ('notice-no-reason', S, "{ say: 'nuSay' }", '{}', 'admin'),
    ('notice-dressed-late', S, ("      <script>Penumbra.dayBox.dress(document.getElementById('nu'), { say: 'nuSay' });</script>\n", "    var DAY = window.Penumbra.dayBox;\n"),
        ('', "    var DAY = window.Penumbra.dayBox; DAY.dress(document.getElementById('nu'), { say: 'nuSay' });\n"), 'admin'),
    ('notice-server-guesses', S, "!checkdate((int)$m[2], (int)$m[3], (int)$m[1])) return false;", '!checkdate((int)$m[2], (int)$m[3], (int)$m[1])) return (int)strtotime($raw);', 'admin'),
    ('notice-server-says-nothing', S, '            } elseif ($nUntil === false) {\n', '            } elseif (false) {\n', 'admin'),
    ('maintenance-server-says-nothing', S, '            if ($until === false) {\n', '            if (false) {\n', 'admin'),
]
def two(x): return x if isinstance(x, tuple) else (x,)
def rd(p): return open(p, 'rb').read().replace(b'\r\n', b'\n').decode('utf-8', 'surrogateescape')
if __name__ == '__main__':
    sys.stdout.reconfigure(errors='replace')
    a = sys.argv[1:]; arg = lambda k, d: a[a.index(k) + 1] if k in a else d
    app = os.path.abspath(arg('--app', run.LIVE)); only = [x for x in arg('--only', '').split(',') if x]; n = int(arg('--n', 3)); t0 = time.time()
    own = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_dbm_')); os.environ['PNB_FIRST'] = '1'; bad, todo = [], []; lock = threading.Lock()
    try:
        for f in FAULTS:
            wrong = [(x, k) for x in two(f[2]) for k in [rd(os.path.join(app, f[1])).count(x)] if k != 1]
            if wrong: bad.append(f[0]); print('  FAIL  %s: "%s" stands %d times in %s' % (f[0], wrong[0][0].strip()[:70], wrong[0][1], f[1]), flush=True)
            else: todo += [(f, p) for p in f[4].split() if not only or f[0] in only]
        base = os.path.join(own, 'base'); shutil.copytree(app, base, ignore=shutil.ignore_patterns('log', 'logs', '*.bak*', 'exports', '.git')); free = queue.Queue()
        for i in range(n):   # a copy for each lane; what is not changed in it is one file with the base's
            c = os.path.join(own, 'lane%d' % i); shutil.copytree(base, c, copy_function=os.link); free.put(c)
        def one(x):
            f, p = x; c = free.get(); at = os.path.join(c, f[1])
            try:
                s = rd(os.path.join(base, f[1]))
                for old, new in zip(two(f[2]), two(f[3])): s = s.replace(old, new)
                os.unlink(at); open(at, 'wb').write(s.encode('utf-8', 'surrogateescape'))
                ok, k, out = run.part(c, p, wait=240); why = re.findall(r'^ *FAIL +(.*)$|^((?:RESULT: RED|\w*Error).*)$', out, re.M); why = next((y[0] or y[1] for y in why), '')
                with lock:
                    if ok: bad.append(f[0] + '/' + p)
                    print(('  FAIL  %s: %s stays green' % (f[0], p)) if ok else 'red as it should: %s, %s: %s' % (f[0], p, why[:170]), flush=True)
            finally: os.unlink(at); os.link(os.path.join(base, f[1]), at); free.put(c)
        with cf.ThreadPoolExecutor(n) as ex: list(ex.map(one, todo))
    finally: pnbserve.end(own)
    print('%d faults, %d runs in %d s' % (len(FAULTS), len(todo), time.time() - t0)); print('RESULT: ' + ('RED: ' + ', '.join(bad) if bad else 'GREEN')); sys.exit(1 if bad else 0)
