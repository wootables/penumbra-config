# delwords client mutants (2026-12-20): single-point breakages of main.js's delete question - how long a deleted note's
# files are kept (Deleted files' days, or to the end of a keep period that is later: each note's ATTACH_KEEP, the latest
# of the files going), a private thread's file kept by its keep period, and the question before a file-only note is taken
# away from a row (.pnb-sharednote-filedel); each must turn client_delq.py red.
#   py -3 mutants_delwords_client.py [--app <app dir>] [--lanes N] [name ...]   (no --app: live; 2 lanes - more lanes of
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
MJ = 'js/main.js'
COPY = (MJ, 'js/jquery-3.7.1.min.js')
M = [
    # how long, for a public note's files: the line at the days' end, the days the store's, for good, several, the month
    ('dw-span-boundary', MJ, "            if (!keep || keep <= journalDayFrom(_jFilesKept)) return '';", "            if (!keep || keep < journalDayFrom(_jFilesKept)) return '';"),
    ('dw-span-30-fixed', MJ, "            if (!keep || keep <= journalDayFrom(_jFilesKept)) return '';", "            if (!keep || keep <= journalDayFrom(30)) return '';"),
    ('dw-span-no-forever', MJ, "            return keep === JK_FOREVER ? 'for good: its keep period has no end.' : 'until ' + journalKeepDayName(keep) + ', when its keep period ends.';", "            return 'until ' + journalKeepDayName(keep) + ', when its keep period ends.';"),
    ('dw-span-several-as-one', MJ, "            if (!one) return 'for ' + _jFilesKept + ' days or to the end of their keep periods, whichever is later.';\n", ""),
    ('dw-day-name-month', MJ, "'Oct', 'Nov', 'Dec'][+m[2] - 1] + ' '", "'Oct', 'Nov', 'Dec'][+m[2]] + ' '"),
    ('dw-day-name-zero', MJ, "[+m[2] - 1] + ' ' + (+m[3]) + ', ' + m[1]", "[+m[2] - 1] + ' ' + m[3] + ', ' + m[1]"),
    ('dw-later-first', MJ, "            return a > b ? a : b;\n        }", "            return a || b;\n        }"),
    ('dw-later-no-check', MJ, "            a = /^\\d{4}-\\d{2}-\\d{2}$/.test(String(a || '')) ? String(a) : '';", "            a = String(a || '');"),
    ('dw-public-span-ignored', MJ, "            if (span) return ' ' + what + ' kept in Deleted files, on the journal\\'s Files tab, '", "            if (false) return ' ' + what + ' kept in Deleted files, on the journal\\'s Files tab, '"),
    # a private thread's: kept to its last day, how long, several
    ('dw-priv-last-day-over', MJ, "            if (!keep || keep < journalDayFrom(0)) return '';", "            if (!keep || keep <= journalDayFrom(0)) return '';"),
    ('dw-priv-ignored', MJ, "            if (kp) return kp;   // (delwords) kept by a keep period\n", ""),
    ('dw-priv-several-as-one', MJ, "            if (files > 1) return ' ' + it + ' go with it,", "            if (false) return ' ' + it + ' go with it,"),
    ('dw-priv-short-as-until', MJ, "                    : keep > journalDayFrom(_jFilesKept) ? 'until '", "                    : true ? 'until '"),
    ('dw-priv-no-forever', MJ, "            return ' ' + it + ' stays in Deleted files ' + (keep === JK_FOREVER ? 'for good: its keep period has no end.'", "            return ' ' + it + ' stays in Deleted files ' + (false ? 'for good: its keep period has no end.'"),
    # the question's dates: passed on, the replies', the note's own
    ('dw-confirm-no-keep', MJ, "            var ft = journalDeleteFilesText(files, fileName, priv, keep);", "            var ft = journalDeleteFilesText(files, fileName, priv);"),
    ('dw-replies-keep-gone', MJ, "                keep: withFile.reduce(function (k, n) { return journalLaterDay(k, n.ATTACH_KEEP); }, ''),", "                keep: '',"),
    ('dw-replies-keep-last', MJ, "                keep: withFile.reduce(function (k, n) { return journalLaterDay(k, n.ATTACH_KEEP); }, ''),", "                keep: withFile.length ? String(withFile[withFile.length - 1].ATTACH_KEEP || '') : '',"),
    ('dw-own-keep-gone', MJ, "                journalLaterDay(own ? self.ATTACH_KEEP : '', r.keep));", "                journalLaterDay('', r.keep));"),
    # a file-only note taken away from a row
    ('dw-filedel-plain', MJ, "            if (!window.confirm(journalFileRemoveQuestion(name, !!fn && sharedFilePrivate(all, fn), fn ? fn.ATTACH_KEEP : ''))) return;", "            if (!window.confirm(journalFileRemoveQuestion(name, false, ''))) return;"),
    ('dw-filedel-no-priv', MJ, "journalFileRemoveQuestion(name, !!fn && sharedFilePrivate(all, fn), fn ? fn.ATTACH_KEEP : '')", "journalFileRemoveQuestion(name, false, fn ? fn.ATTACH_KEEP : '')"),
    ('dw-filedel-no-match', MJ, "            all.forEach(function (n) { if (n && String(n.ID) === String(id)) fn = n; });", "            all.forEach(function (n) { if (n) fn = n; });"),
    ('dw-filedel-wrong-row', MJ, "btn = this, all = rowNotesOf(key), fn = null;", "btn = this, all = rowNotesOf('k1'), fn = null;"),
    ('dw-fileq-priv-plain', MJ, "            if (priv) return q + (journalKeepPrivText(1, 'It', keep) || ' The file is deleted for good: a private thread\\'s files cannot be restored.');\n", ""),
    ('dw-fileq-priv-unkept', MJ, "            if (priv) return q + (journalKeepPrivText(1, 'It', keep) || ' The file", "            if (priv) return q + ('' || ' The file"),
    ('dw-fileq-span-ignored', MJ, "            return q + (span ? ' It is kept in Deleted files, on the journal\\'s Files tab, '", "            return q + (false ? ' It is kept in Deleted files, on the journal\\'s Files tab, '"),
    ('dw-fileq-store-off', MJ, "            if (!(_jFilesKept > 0)) return q + ' The file is deleted for good: no copy of a file is kept.';\n", ""),
    # a card opened: a moved keep-until date is a change (rowNotesSig)
    ('dw-sig-no-keep', MJ, "                    noteIsPrivate(n) ? 'p' : '', n.MENTIONS || '', n.AUTHOR_NAME || '',\n                    n.ATTACH_KEEP || ''].join(", "                    noteIsPrivate(n) ? 'p' : '', n.MENTIONS || '', n.AUTHOR_NAME || ''].join("),
]

def judge(d):
    r = subprocess.run([sys.executable, '-I', os.path.join(HERE, 'client_delq.py'), '--app', d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
    t = re.search(r'TOTAL pass=(\d+) fail=(\d+)', r.stdout)
    return t, [l.split()[1] for l in r.stdout.splitlines() if l.startswith('FAIL')], r.stdout
def copy_app():
    d = tempfile.mkdtemp(prefix='pnbdqm_')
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
        if not t: t, fails, out = judge(d)   # once more: two headless Edges at once now and then give no page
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
