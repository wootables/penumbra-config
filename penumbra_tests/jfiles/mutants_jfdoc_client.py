# jfdoc client mutants (2026-12-19): single-point breakages of the Files tab's document types, expiry dates, versions and
# settings box (penumbra_journal.js) and main.js's note-box type row; each must turn client_doc.py red.
#   py -3 mutants_jfdoc_client.py [--app <app dir>] [--lanes N] [name ...]   (no --app: live; 2 lanes - more lanes of headless
#   Edge read as false kills). A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
PJ, MJ = 'js/penumbra_journal.js', 'js/main.js'
COPY = (PJ, MJ, 'js/jquery-3.7.1.min.js', 'manage_journal.php')
M = [
    # main.js: the month count, the type picker, the note box's row
    ('c-months-no-cap', MJ, "('0' + Math.min(+m[3], last)).slice(-2);", "('0' + (+m[3])).slice(-2);"),
    ('c-sync-typed-overwritten', MJ, "            else if (a !== '0' || (why === 'type' && mo)) {", "            else {"),
    ('c-sync-type-no-win', MJ, "            else if (a !== '0' || (why === 'type' && mo)) {", "            else if (a !== '0') {"),
    ('c-sync-clears-typed', MJ, "                if (v || a === '1') ex.value = v;", "                ex.value = v;"),
    ('c-sync-hint-date', MJ, "+ ((dd && dd.value) ? 'its date' : 'today') + '.' : '';", "+ 'today' + '.' : '';"),
    ('c-append-always', MJ, "            if (!opt && !dd && !ex) return;\n", "\n"),
    ('c-append-no-group', MJ, " fd.append('doc_group', opt.getAttribute('data-group') || '');", ""),
    ('c-row-without-types', MJ, "            if (!$sel || !$sel.length || !_jDocTypes.length) return;", "            if (!$sel || !$sel.length) return;"),
    ('c-types-unfiltered', MJ, ".filter(function (t) { return t && typeof t.name === 'string' && t.name !== ''; })", ".filter(function (t) { return !!t; })"),
    ('c-opt-unescaped', MJ, "                        + escapeHtml(t.name) + (+t.months > 0 ?", "                        + t.name + (+t.months > 0 ?"),
    ('c-opt-ungrouped-last', MJ, "            groups.sort(function (a, b) { return a === b ? 0 : (a === '' ? -1 : (b === '' ? 1 : 0)); });", ""),
    ('c-opt-case', MJ, "var on = !!sel && low(sel.name) === low(t.name) && low(sel.group) === low(t.group);", "var on = !!sel && sel.name === t.name && sel.group === t.group;"),
    ('c-months-words-years', MJ, "            if (n % 12 === 0) return", "            if (false) return"),
    # penumbra_journal.js: the list
    ('c-exp-today-expired', PJ, ": d < 0 ? 'expired' : d === 0 ? 'today'", ": d <= 0 ? 'expired' : d === 0 ? 'today'"),
    ('c-exp-soon-window', PJ, "d <= flWarnDays() ? 'soon' : 'later'", "d <= 5 ? 'soon' : 'later'"),
    ('c-can-anyone', PJ, "        if (isGlobalAdmin() || flSet().can_edit) return true;\n        return flSame(n.CREATED_BY)", "        return true;\n        return flSame(n.CREATED_BY)"),
    ('c-can-no-up1', PJ, "(flSame(m.up) || flSame(m.up1))", "flSame(m.up)"),
    ('c-nv-max', PJ, ": 1) < flVerMax() || _fl.nv[id])", ": 1) <= flVerMax() || _fl.nv[id])"),
    ('c-verline-at', PJ, "(m.at ? ' on ' + esc(fmtDate(m.at)) : '')\n            + (vs.length ?", "''\n            + (vs.length ?"),
    ('c-vers-href', PJ, "+ '&amp;vid=' + (+v.id || 0);", "+ '&amp;id=' + (+v.id || 0);"),
    ('c-vers-unescaped', PJ, "+ '<span class=\"journal-attach-name\">' + esc(v.name) + '</span>", "+ '<span class=\"journal-attach-name\">' + v.name + '</span>"),
    ('c-hay-no-type', PJ, ", whereText, flTypeText(flMeta(n))].join(' ')", ", whereText].join(' ')"),
    ('c-filter-show-ignored', PJ, "        if (_fl.show) rows = rows.filter(flShowOk);", ""),
    ('c-zip-shown-words', PJ, "how: (String(_fl.q || '').trim() || _fl.show) ? 'shown' : 'all'", "how: String(_fl.q || '').trim() ? 'shown' : 'all'"),
    ('c-show-due-soon', PJ, "            if (s === 'x:due') return k === 'expired' || k === 'today' || k === 'soon';", "            if (s === 'x:due') return k === 'expired' || k === 'today';"),
    ('c-show-notype', PJ, "return want === '' ? !(m && m.t) :", "return want === '' ? true :"),
    ('c-show-stale-pick', PJ, "        if (cur && !$s.find('option').filter(function () { return this.value === cur; }).length) cur = _fl.show = '';", ""),
    ('c-sort-exp-nodate-first', PJ, "if (!ea) return 1; if (!eb) return -1;", "if (!ea) return -1; if (!eb) return 1;"),
    ('c-tab-types', PJ, "        if ((f.types && f.types.length) || (f.settings && f.settings.notify && f.settings.notify.length)) return true;", ""),
    # Edit details, New version
    ('c-det-bad-dates-sent', PJ, "        if (dd && ex && ex < dd) {", "        if (false) {"),
    ('c-det-body-group', PJ, "doc_group: t ? t.group : ''", "doc_group: ''"),
    ('c-det-draft-lost', PJ, "        $(document).on('change', '.jf-docform', function () { flDetDraft(this); });", ""),
    ('c-det-meta-not-applied', PJ, "                if (resp.meta) _filesInfo.meta[fid] = resp.meta; else delete _filesInfo.meta[fid];", ""),
    ('c-det-409-no-reload', PJ, "            if (xhr && (xhr.status === 404 || c === 'changed')) { delete _fl.det[id]; loadNotes(false); return; }", ""),
    ('c-nv-file-not-kept', PJ, "            else { st.file = f; st.err = ''; }", "            else { st.err = ''; }"),
    ('c-nv-type-unchecked', PJ, "            else if (P.journalAttachAllowed && !P.journalAttachAllowed(f)) st.err =", "            else if (false) st.err ="),
    ('c-nv-size-unchecked', PJ, "            if (f.size > max) st.err =", "            if (false) st.err ="),
    # the settings box
    ('c-set-stale-answer', PJ, "                if (st !== _fl.set || !st.open || my !== _flSetReq) return;   // shut, or the panel opened again since", "                if (!st.open) return;"),
    ('c-set-409-theirs-lost', PJ, "                st.data = $.extend({}, d, j.settings);   // theirs, to change again", ""),
    ('c-set-rev-not-sent', PJ, "rev: d.rev || '', types: c.types", "rev: '', types: c.types"),
    ('c-ncommit-splits-names', PJ, "        v.split(/[,;]+/).forEach(function (p) { p = $.trim(p); if (p && (/\\s/.test(p) || !flNAdd(p, ''))) bad.push(p); });",
                                   "        v.split(/[\\s,;]+/).forEach(function (p) { p = $.trim(p); if (p && !flNAdd(p, '')) bad.push(p); });"),
    ('c-ncommit-bad-saved', PJ, "        if (!flNCommit()) return;   // typed text that is no Unity ID: said, nothing sent", "        flNCommit();"),
    ('c-nadd-dupes', PJ, "        if ($box.find('.jf-np').filter(function () { return this.getAttribute('data-uid') === uid; }).length) { flSay(uid + ' is on the list already.'); return true; }", ""),
    # history, Deleted files
    ('c-hist-version-unescaped', PJ, "+ (e.name ? ': ' + esc(e.name) : '')", "+ (e.name ? ': ' + e.name : '')"),
    ('c-hist-details-dropped', PJ, r"            case 'details': t = (e.rule ? 'Moved with the report\'s keep periods, changed by ' + who : 'Its details changed by ' + who) + flDetChange(e.was, e.now); break;",   # (jfkeep)
                                   r"            case 'details': t = (e.rule ? 'Moved with the report\'s keep periods, changed by ' + who : 'Its details changed by ' + who); break;"),
    ('c-deleted-private-type', PJ, "        if (!it.private && it.doc_type) chip =", "        if (it.doc_type) chip ="),
]
def judge(d):
    r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'client_doc.py'), '--app', d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
    t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', r.stdout)
    return t, [l.split()[1] for l in r.stdout.splitlines() if l.startswith('FAIL')], r.stdout
def copy_app():
    d = tempfile.mkdtemp(prefix='pnbdcm_')
    os.makedirs(os.path.join(d, 'js'))
    for f in COPY: shutil.copyfile(os.path.join(APP, f), os.path.join(d, f))
    return d
def run(m):
    name, rel, old, new = m
    d = copy_app()
    try:
        p = os.path.join(d, rel)
        b = open(p, 'rb').read()
        crlf = b.count(b'\r\n') > b.count(b'\n') // 2
        o, n = (old.replace('\n', '\r\n'), new.replace('\n', '\r\n')) if crlf else (old, new)
        ob, nb = o.encode('utf-8'), n.encode('utf-8')
        c = b.count(ob)
        if c != 1: return name, 'ANCHOR %d' % c, ''
        open(p, 'wb').write(b.replace(ob, nb))
        t, fails, out = judge(d)
        if not t: return name, 'NO TOTAL', out[-300:]
        return name, ('KILLED' if int(t.group(2)) > 0 else 'SURVIVED'), ' '.join(fails[:6])
    finally:
        shutil.rmtree(d, ignore_errors=True)
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    d = copy_app()
    try: t, fails, out = judge(d)
    finally: shutil.rmtree(d, ignore_errors=True)
    if not t or int(t.group(2)) != 0:
        print('CONTROL is not GREEN: ' + (' '.join(fails[:8]) if t else out[-300:]) + ' - nothing judged', flush=True)
        sys.exit(2)
    print('control GREEN (%s checks)' % t.group(1), flush=True)
    todo = [m for m in M if not args or m[0] in args]
    with cf.ThreadPoolExecutor(LANES) as ex:
        res = list(ex.map(run, todo))
    k = 0
    for name, v, why in res:
        k += v == 'KILLED'
        print('%-28s %-9s %s' % (name, v, why))
    print('killed %d of %d' % (k, len(todo)))
    sys.exit(0 if k == len(todo) else 1)
