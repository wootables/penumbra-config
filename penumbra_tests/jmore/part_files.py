# "Add files" on the Files tab in a journal of more notes than are drawn (files_tests.js), on the jfiles suite's own page for that form (client_add.py).
#   py -3 part_files.py [--app <folder>] [--fault name | --names]
import os, sys
import lab
a = sys.argv[1:]; sys.argv = sys.argv[:1]   # (client_add.py reads an --app of its own)
import client_add as ca
def opt(n, d=None): return a[a.index(n) + 1] if n in a else d
J = 'js/penumbra_journal.js'
FAULTS = {   # name: the check that must be red, the text and what stands there instead
    'files-of-drawn': ('J-files-behind', "(notesCache || []).forEach(function (n) { if (n) byId[String(n.ID)] = n; });\n", "(notesCache || []).forEach(function (n) { if (n) byId[String(n.ID)] = n; });\n        if (_ln.ready) notesCache = notesCache.slice(0, 200);\n"),
    'added-push-out': ('J-on-top', "        else if (total > _ln.total) _ln.limit += total - _ln.total;\n", ""),
    'show-not-drawn': ('J-show-behind', "        if (t && !$c.length) { _ln.lead = t.id; paintNotes(); $c = noteCardAt(id); }\n", ""),
    'filter-of-drawn': ('J-filter', "keep = !q ? all : all.filter(", "keep = !q ? all : all.slice(0, 200).filter("),
    'steps-ended': ('J-show-all', "        if (!same) { listStop('notes'); _ln.limit = LIST_PAGE; }", "        listStop('notes'); if (!same) _ln.limit = LIST_PAGE;"),
    'new-forgotten': ('J-new', "        var opening = !_ln.fresh;\n", "        var opening = true;\n"),
    'twin-of-drawn': ('J-twin-behind', "        var t = (rows || flRows()).filter(function (r) { return ", "        var t = (rows || flRows()).filter(function (r) { return !!noteCardAt(r.n.ID).length && "),
    'lost-not-looked': ('J-lost-found', "        if (it.lost) {\n            faSeek(", "        if (false) {\n            faSeek("),
}
def page(app, fault=None):
    ca.ST = app; rd, tests = ca.rd, ca.tests
    def read(p):
        s = rd(p)
        if fault and p.endswith(J):
            if s.count(fault[1]) != 1: raise SystemExit('RESULT: RED (a planted fault does not fit: %d times: %s)' % (s.count(fault[1]), fault[1].strip()[:90]))
            s = s.replace(fault[1], fault[2])
        return s
    ca.rd = read; ca.tests = lambda n: lab.text(n) if n == 'files_tests.js' else tests(n)
    try: s = ca.page('files_tests.js')
    finally: ca.rd, ca.tests = rd, tests
    i = s.rindex('<script>') + 8   # lose() and what goes with it, which client_add.py gives to its own two only
    return s[:i] + ca.esc(tests('client_addsafe_base.js')) + '\n</script><script>' + s[i:]
if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    if '--names' in a: print(','.join(FAULTS)); sys.exit(0)
    print(lab.edge(page(opt('--app', lab.LIVE), FAULTS[opt('--fault')] if '--fault' in a else None), virtual=1500000, wait=390))
