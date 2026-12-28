# jfkeep client mutants (2026-12-20): single-point breakages of the Files tab's keep periods (penumbra_journal.js: the
# keep-until line and the Show filter, Edit details' Kept until field and what it sends, a new version's word, the
# settings box's Kept for / Counted from and the "Save anyway" ask, the words of Deleted files and of a file's history;
# (delwords) a details save giving the note its keep-until date, the rows' cards read again when dates move);
# each must turn client_doc.py --tests client_keep_tests.js red.
#   py -3 mutants_jfkeep_client.py [--app <app dir>] [--lanes N] [name ...]   (no --app: live; 2 lanes - more lanes of
#   headless Edge read as false kills). A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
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
COPY = (PJ, MJ, 'js/jquery-3.7.1.min.js', 'js/moment.min.js', 'js/penumbra_daybox.js', 'manage_journal.php')
M = [
    # the list: a file's keep-until line, the Show filter
    ('k-over-on-last-day', PJ, "function flKeepOver(m) { return !!(m && m.k && m.k !== FL_FOREVER && flDaysTo(m.k) < 0); }", "function flKeepOver(m) { return !!(m && m.k && m.k !== FL_FOREVER && flDaysTo(m.k) <= 0); }"),
    ('k-line-none', PJ, "        if (m && m.k) {   // (2026-12-20, jfkeep) its keep-until date", "        if (false) {   // (2026-12-20, jfkeep) its keep-until date"),
    ('k-line-over-unmarked', PJ, "(flKeepOver(m) ? ' is-keep-over' : '')", "''"),
    ('k-show-no-group', PJ, "        if (anyK) h += '<optgroup label=\"Keep period\">", "        if (false) h += '<optgroup label=\"Keep period\">"),
    ('k-show-over-any', PJ, "            if (s === 'k:over') return flKeepOver(m);", "            if (s === 'k:over') return !!(m && m.k);"),
    ('k-show-none-all', PJ, "            if (s === 'k:none') return !(m && m.k);", "            if (s === 'k:none') return true;"),
    # the rule, as the server's
    ('k-rule-doc-ignored', PJ, "var base = p.from === 'doc' ? d : p.from === 'expiry' ? e : '';", "var base = p.from === 'expiry' ? e : '';"),
    ('k-rule-expiry-ignored', PJ, "var base = p.from === 'doc' ? d : p.from === 'expiry' ? e : '';", "var base = p.from === 'doc' ? d : '';"),
    ('k-rule-years-as-months', PJ, "P.journalAddMonths(base, +p.keep * 12)", "P.journalAddMonths(base, +p.keep)"),
    ('k-rule-unlisted-none', PJ, "        if (!p) return null;\n        if (p.keep === 'forever')", "        if (!p) return '';\n        if (p.keep === 'forever')"),
    ('k-added-from-note', PJ, "var a = (m && m.ad) || (m && m.at ? String(m.at).slice(0, 10) : '') ||", "var a = (m && m.at ? String(m.at).slice(0, 10) : '') ||"),
    # Edit details
    ('k-open-hand-follows', PJ, "        if (k ? !(m && m.kr) : !!flDetKeepRule(r, m, st)) st.ka = '0';\n", ""),
    ('k-sync-hand-moves', PJ, "        if (st.ka === '1') {\n            var rule = flDetKeepRule(r, m, st);\n            if (rule !== null) { st.k = rule === FL_FOREVER ? '' : rule; st.kf = rule === FL_FOREVER ? '1' : ''; flDay().set(kin, st.k);",
                              "        if (true) {\n            var rule = flDetKeepRule(r, m, st);\n            if (rule !== null) { st.k = rule === FL_FOREVER ? '' : rule; st.kf = rule === FL_FOREVER ? '1' : ''; flDay().set(kin, st.k);"),
    ('k-typed-not-hand', PJ, "        $(document).on('input change', '.jf-docform .jf-keep-date', function () { var id = $(this).closest('.jf-file').attr('data-note-id'); if (id && _fl.det[id]) _fl.det[id].ka = '0'; });\n", ""),
    ('k-forever-not-hand', PJ, "        $(document).on('input change', '.jf-docform .jf-keep-fv', function () { var id = $(this).closest('.jf-file').attr('data-note-id'); if (id && _fl.det[id]) _fl.det[id].ka = '0'; });\n", ""),
    ('k-follow-dead', PJ, "            st.ka = '1';\n            flRepaintItem(id, '.jf-keep-date');", "            flRepaintItem(id, '.jf-keep-date');"),
    ('k-send-rule-as-date', PJ, "retain_until: st.ka === '0' ? (st.kf === '1' ? 'forever' : (st.k || '')) : 'rule'", "retain_until: st.kf === '1' ? 'forever' : (st.k || '')"),
    ('k-send-forever-as-date', PJ, "retain_until: st.ka === '0' ? (st.kf === '1' ? 'forever' : (st.k || '')) : 'rule'", "retain_until: st.ka === '0' ? (st.k || '') : 'rule'"),
    ('k-send-for-anyone', PJ, "var kSend = !$f.find('.jf-keep-date').length ? {} :", "var kSend = false ? {} :"),
    ('k-field-for-anyone', PJ, "        if (!flCanKeep()) return '';\n", ""),
    ('k-admin-no-field', PJ, "function flCanKeep() { return isGlobalAdmin() || !!flSet().can_edit; }", "function flCanKeep() { return !!flSet().can_edit; }"),
    ('k-hint-no-date-said', PJ, r"var from = p.from === 'doc' ? (st.d ? 'the document\'s date' : 'the day it was added (it has no date)')", r"var from = p.from === 'doc' ? 'the document\'s date'"),
    ('k-nv-no-word', PJ, "        if (kp && +kp.keep >= 1) keeps += ' Its keep period is counted again", "        if (false) keeps += ' Its keep period is counted again"),
    ('k-nv-hand-word', PJ, "var kp = (m && m.k && m.kr) ? flKeepPeriod(m.t || '', m.g || '') : null;", "var kp = (m && m.k) ? flKeepPeriod(m.t || '', m.g || '') : null;"),
    # the settings box
    ('k-sel-no-off-list', PJ, "        if (cur && cur !== 'forever' && ys.indexOf(+cur) < 0) { ys.push(+cur); ys.sort(function (a, b) { return a - b; }); }\n", ""),
    ('k-from-always-on', PJ, "(+keep >= 1 ? '' : ' disabled')", "''"),
    ('k-from-toggle-dead', PJ, "            $f.prop('disabled', !(+this.value >= 1));\n", ""),
    ('k-collect-no-keep', PJ, "            types.push($.extend({ name: nm, group: g, months: mo === '' ? null : mo }, kp ? { keep: kp } : {}, +kp >= 1 ? { keep_from: kf } : {}));",
                              "            types.push({ name: nm, group: g, months: mo === '' ? null : mo });"),
    ('k-collect-from-forever', PJ, "kp ? { keep: kp } : {}, +kp >= 1 ? { keep_from: kf } : {}));", "kp ? { keep: kp } : {}, kp ? { keep_from: kf } : {}));"),
    ('k-default-not-sent', PJ, "        return $.extend({ types: types, notify: notify }, dk ? { keep: dk } : {}, +dk >= 1 ? { keep_from: $('#jfSetWrap .jf-d-from').val() || 'added' } : {});",
                               "        return { types: types, notify: notify };"),
    ('k-confirm-never', PJ, "confirm === true ? { keep_confirm: 1 } : {}", "{}"),
    ('k-confirm-always', PJ, "confirm === true ? { keep_confirm: 1 } : {}", "{ keep_confirm: 1 }"),
    ('k-earlier-not-asked', PJ, "            } else if (xhr && xhr.status === 409 && code === 'keep_earlier') {", "            } else if (false) {"),
    ('k-earlier-stays', PJ, "            if (!$(e.target).closest('.jf-set-earlier').length) $('#jfSetWrap .jf-set-earlier').empty().prop('hidden', true);\n", ""),
    ('k-anyway-dead', PJ, "        $(document).on('click', '.jf-set-anyway', function () { flSetSave(true); });   // (2026-12-20, jfkeep)\n", ""),
    ('k-moved-no-reload', PJ, "                if (+resp.moved > 0 || +resp.renamed > 0) { loadNotes(false); rowNotesChanged(); }", "                if (+resp.moved > 0 || +resp.renamed > 0) { rowNotesChanged(); }"),   # (delwords) the line now reads the rows too
    ('k-moved-word-lost', PJ, "st.msg = String(resp.message || 'Saved.');", "st.msg = 'Saved.';"),
    ('k-applied-keep-lost', PJ, "rev: s.rev || '', keep: s.keep || null, keep_from: s.keep_from || null });", "rev: s.rev || '' });"),
    ('k-summary-no-kept', PJ, "        if (kt.length || dk) s += ' Kept: '", "        if (false) s += ' Kept: '"),
    # Deleted files, a file's history
    ('k-del-forever-unsaid', PJ, "        if (!it.held && it.keep === FL_FOREVER) meta.push('kept permanently (its keep period)');   // (2026-12-20, jfkeep) on hold: its badge says it\n        else if", "        if"),
    ('k-del-held-forever-said', PJ, "        if (!it.held && it.keep === FL_FOREVER) meta.push(", "        if (it.keep === FL_FOREVER) meta.push("),   # (2026-12-24, frows)
    ('k-del-keep-unmarked', PJ, "'kept until ' + esc(filesDay(it.kept_until)) + ' (its keep period)'", "'kept until ' + esc(filesDay(it.kept_until))"),
    ('k-del-private-days', PJ, "(it.held || (it.keep && String(it.keep) >= filesToday()) ? 'It is here only because '", "(true ? 'It is here only because '"),
    ('k-del-private-days-over', PJ, "(it.keep && String(it.keep) >= filesToday())", "(it.keep)"),
    ('k-del-30-as-kept', PJ, "'removed on or after '", "'kept until '"),
    ('k-del-private-why', PJ, "(it.held ? 'it is on hold' : 'its keep period has not ended')", "'it is on hold'"),
    ('k-del-intro', PJ, " Restore puts a file back with its note.</p>'", "</p>'"),
    ('k-del-intro-private', PJ, " Files of private threads are not kept. Restore puts", " Restore puts"),
    ('k-hist-rule-unsaid', PJ, r"t = (e.rule ? 'Moved with the report\'s keep periods, changed by ' + who : 'Its details changed by ' + who) + t; break;",
                               "t = 'Its details changed by ' + who + t; break;"),
    ('k-hist-version-keep', PJ, "                + (e.keep !== undefined ? '; its keep-until date now ' + esc(flKeepDay(e.keep || '')) : ''); break;", "                + ''; break;"),
    ('k-hist-change-keep', PJ, "        if ((was.retain_until || '') !== (now.retain_until || '')) out.push('keep-until date '", "        if (false) out.push('keep-until date '"),
    ('k-keepday-forever', PJ, "function flKeepDay(k) { return !k ? 'none' : k === FL_FOREVER ? 'permanent' : filesDay(k); }", "function flKeepDay(k) { return !k ? 'none' : filesDay(k); }"),
    # (2026-12-20, delwords) the note's keep-until date after a details save, and the rows' cards read again
    ('dw-det-no-patch', PJ, "            if (kNow) r.n.ATTACH_KEEP = kNow; else delete r.n.ATTACH_KEEP;\n", ""),
    ('dw-det-keep-stays', PJ, "            if (kNow) r.n.ATTACH_KEEP = kNow; else delete r.n.ATTACH_KEEP;", "            if (kNow) r.n.ATTACH_KEEP = kNow;"),
    ('dw-det-was-blind', PJ, "            var kWas = String(r.n.ATTACH_KEEP || ''), kNow", "            var kWas = '', kNow"),
    ('dw-det-rows-never', PJ, "            if (kNow !== kWas && r.rowish) rowNotesChanged();\n", ""),
    ('dw-det-rows-always', PJ, "            if (kNow !== kWas && r.rowish) rowNotesChanged();", "            rowNotesChanged();"),
    ('dw-det-rows-not-rowish', PJ, "            if (kNow !== kWas && r.rowish) rowNotesChanged();", "            if (kNow !== kWas) rowNotesChanged();"),
    ('dw-det-rows-moved-blind', PJ, "            if (kNow !== kWas && r.rowish) rowNotesChanged();", "            if (r.rowish) rowNotesChanged();"),
    ('dw-set-no-rows', PJ, "                if (+resp.moved > 0 || +resp.renamed > 0) { loadNotes(false); rowNotesChanged(); }", "                if (+resp.moved > 0 || +resp.renamed > 0) { loadNotes(false); }"),
    ('dw-set-rows-always', PJ, "                if (+resp.moved > 0 || +resp.renamed > 0) { loadNotes(false); rowNotesChanged(); }", "                rowNotesChanged(); if (+resp.moved > 0 || +resp.renamed > 0) { loadNotes(false); }"),
    # (delwords) the hold-release questions and the Files tab's title
    ('dw-rel-report-plain', PJ, "' days is removed at the next clean-up, and a private thread\\'s deleted file now, but one within its keep period stays in'\n                + ' Deleted files to its end. A file held on its own stays held.'", "' days is removed at the next clean-up, and a private thread\\'s deleted file now. A file held on its own stays held.'"),
    ('dw-rel-priv-plain', PJ, "            else if (it && it.private) q += (it.keep && it.keep >= filesToday())", "            else if (it && it.private) q += (false)"),
    ('dw-rel-priv-boundary', PJ, "            else if (it && it.private) q += (it.keep && it.keep >= filesToday())", "            else if (it && it.private) q += (it.keep && it.keep > filesToday())"),
    ('dw-rel-priv-no-forever', PJ, "(it.keep === FL_FOREVER ? 'for good: its keep period has no end.' : 'until '", "(false ? 'for good: its keep period has no end.' : 'until '"),
    ('dw-rel-priv-keep-day', PJ, "'until ' + filesDay(it.kept_until || it.keep) + ', then it is deleted for good.'", "'until ' + filesDay(it.keep) + ', then it is deleted for good.'"),
    ('dw-tab-title-days', PJ, "'; ' + n + ' deleted, kept at least ' + filesDays() + ' days'", "'; ' + n + ' deleted, kept ' + filesDays() + ' days'"),
]
def judge(d):
    r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'client_doc.py'), '--app', d, '--tests', 'client_keep_tests.js'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=1700)
    t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', r.stdout)
    return t, [l.split()[1] for l in r.stdout.splitlines() if l.startswith('FAIL')], r.stdout
def copy_app():
    d = tempfile.mkdtemp(prefix='pnbkpm_')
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
        if not t: t, fails, out = judge(d)   # (delwords) once more: two headless Edges at once now and then give no page
        if not t: return name, 'NO TOTAL', out[-300:]
        return name, ('KILLED' if int(t.group(2)) > 0 else 'SURVIVED'), ' '.join(fails[:6])
    finally:
        shutil.rmtree(d, ignore_errors=True)
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    if '--anchors' in args:   # only check each mutant's text is there, once
        bad = 0
        for name, rel, old, new in M:
            c = open(os.path.join(APP, rel), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n').count(old)
            if c != 1: bad += 1; print('%-28s ANCHOR %d' % (name, c), flush=True)
        print('anchors: %d of %d bad' % (bad, len(M)))
        sys.exit(1 if bad else 0)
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
