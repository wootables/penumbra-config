# fsweep (2026-12-23): each mutant undoes one of four small fixes in manage_journal.php - a document type named "0" on an upload, a
# type whose months lead past the year 2100, the file name with a dot at its end or a version number for an ending, and a note's file
# known by its checksum as well as its number - and section SE
# of test_jfiles.php must go RED on every one. Only that section runs, so a mutant takes seconds.
#   py -3 mutants_fsweep_small.py [--app <app dir>] [--lanes N] [--only name,name] [--anchors] [name ...]      (no --app: live).
#   Each mutant's copy goes in a temp folder, removed after. A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
import os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
args = sys.argv[1:]
SRC = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); SRC = args[i + 1]; del args[i:i + 2]
LANES = 2
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
if '--only' in args:
    i = args.index('--only'); args[i:i + 2] = args[i + 1].split(',')
SECTION = 'SE'
FILES = ('manage_journal.php', 'files_purge_job.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'purge_report_cli.php', 'penumbra_maintenance.php', 'journal_export.php',
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php')
MJ = 'manage_journal.php'
M = [
 ('zero-type-not-sent', MJ, "($docSent('doc_type') || $docSent('doc_date') || array_key_exists('expires_on', $_POST))", "(!empty($_POST['doc_type']) || !empty($_POST['doc_date']) || array_key_exists('expires_on', $_POST))"),
 ('past-2100-stored', MJ, "        if ($ex !== '' && journalYmd($ex) === false) { $field = 'expires_on';", "        if (false) { $field = 'expires_on';"),
 ('past-2100-any-refused', MJ, "        if ($ex !== '' && journalYmd($ex) === false) { $field = 'expires_on';", "        if ($ex === '' || journalYmd($ex) === false) { $field = 'expires_on';"),
 ('past-2100-wrong-field', MJ, "        if ($ex !== '' && journalYmd($ex) === false) { $field = 'expires_on';", "        if ($ex !== '' && journalYmd($ex) === false) { $field = 'doc_date';"),
 ('past-2100-said-plain', MJ, "'With this type the file would expire after 2100:", "'Not a date:"),
 ('name-dots-stay', MJ, "    $name = rtrim($name, '. ');\n    $base = $name;", "    $base = $name;"),
 ('name-version-cut', MJ, "preg_match('/^(?![0-9]+$)[A-Za-z0-9]{1,10}$/D'", "preg_match('/^[A-Za-z0-9]{1,10}$/D'"),
 ('name-digit-first-kept', MJ, "preg_match('/^(?![0-9]+$)[A-Za-z0-9]{1,10}$/D'", "preg_match('/^(?![0-9])[A-Za-z0-9]{1,10}$/D'"),
 # a note's file by its number and its checksum
 ('own-details-by-number', MJ, "        if ($head && !journalNoteSaysFile($note, $head['SHA256'])) $head = null;", "        //"),
 ('own-history-by-number', MJ, "                        if ($fs && !journalNoteSaysFile($n, $fs[0]['SHA256'])) $fid = 0;", "                        //"),
 ('own-keep-by-number', MJ, "            . (journalHasShaColumn() ? \" AND (j.ATTACH_SHA256 IS NULL OR LOWER(j.ATTACH_SHA256) = f.SHA256)\" : '')", "            . ''"),
 ('own-keep-no-checksum', MJ, "AND (j.ATTACH_SHA256 IS NULL OR LOWER(j.ATTACH_SHA256) = f.SHA256)", "AND LOWER(j.ATTACH_SHA256) = f.SHA256"),
 ('own-no-checksum-refused', MJ, "    return $is === '' || $is === strtolower(", "    return $is === strtolower("),
 ('own-capitals-refused', MJ, "is_string($note['ATTACH_SHA256'])) ? strtolower(trim($note['ATTACH_SHA256'])) : '';\n    return $is", "is_string($note['ATTACH_SHA256'])) ? trim($note['ATTACH_SHA256']) : '';\n    return $is"),
 # what the last readers found
 ('end-dot-taken', MJ, "    $ext = strtolower((string)pathinfo(rtrim(journalSafeFilename($name), '. '), PATHINFO_EXTENSION));   // of", "    $ext = strtolower((string)pathinfo(journalSafeFilename($name), PATHINFO_EXTENSION));   // of"),
 ('end-dot-unsaid', MJ, "    $ext = strtolower((string)pathinfo(rtrim(journalSafeFilename($name), '. '), PATHINFO_EXTENSION));\n    if ($o", "    $ext = strtolower((string)pathinfo(journalSafeFilename($name), PATHINFO_EXTENSION));\n    if ($o"),
 ('late-keep-old', MJ, "        if ($row) journalKeepApply($oci, $reportId, journalKeepMoves(array($row), $was, $now));\n", ""),
 ('late-keep-over-hand', MJ, "        if ($row) journalKeepApply($oci, $reportId, journalKeepMoves(array($row), $was, $now));\n", "        if ($row) journalKeepStamp($oci, $reportId, $fid, $now);\n"),
 ('restore-no-row', MJ, "                journalFilesRulesHold($oci, $rid, true);\n                $one = journalKeptFiles($rid, $fid, $see, $seeB);", "                $one = journalKeptFiles($rid, $fid, $see, $seeB);"),
 ('restore-old-copy', MJ, "                $target = $one[0];\n                $gk = journalKeptGroupKey($tc);\n                $group = journalKeptGroup($gk", "                $gk = null; if (false) $group = journalKeptGroup($gk"),
 ('restore-not-asked-again', MJ, "                if (!$rt || !$rt['see']) { $gone = true; throw new Exception('gone'); }\n                if (!$rt['restore']) {", "                if (false) {"),
 ('restore-admin-told-gone', MJ, "                if (!$rt || !$rt['see']) { $gone = true;", "                if (!$rt || !$rt['restore']) { $gone = true;"),
]
only = [a for a in args if a]

def reduced():   # what comes before the first section, the functions of the others, this section, the end
    ls = open(os.path.join(HERE, 'test_jfiles.php'), encoding='utf-8', newline='').read().replace('\r\n', '\n').split('\n')
    heads = [(i, m.group(1)) for i, m in ((i, re.match(r'// =+ ([A-Z]{1,2}): ', l)) for i, l in enumerate(ls)) if m]
    tail = next(i for i, l in enumerate(ls) if l.startswith('// ---- what PHP said along the way'))
    out = ls[:heads[0][0]]
    for k, (i, n) in enumerate(heads):
        sec = ls[i:heads[k + 1][0] if k + 1 < len(heads) else tail]
        if n == SECTION: out += sec; continue
        j = 0
        while j < len(sec):
            if re.match(r'function \w+\(', sec[j]):
                e = j
                if not re.search(r'\}\s*(//.*)?$', sec[j]) or sec[j].count('{') != sec[j].count('}'):
                    e = j + 1
                    while e < len(sec) and not sec[e].startswith('}'): e += 1
                out += sec[j:e + 1]; j = e
            j += 1
    return '\n'.join(out + ls[tail:])
SUITE = reduced()

def run_suite(d):
    os.makedirs(os.path.join(d, 't', 'jfiles')); os.makedirs(os.path.join(d, 'tmp'))
    t = os.path.join(d, 't', 'jfiles', 'test_jfiles.php'); open(t, 'w', encoding='utf-8', newline='\n').write(SUITE)
    env = dict(os.environ); env['TEMP'] = env['TMP'] = os.path.join(d, 'tmp')
    p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring', '-d', 'extension=zip', t, d],
                       capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=900, env=env)
    out = p.stdout.strip().splitlines()
    return out, [l.split()[1] for l in out if l.startswith('FAIL ')]

def one(m):
    name, fn, old, new = m
    s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
    c = s.count(old) if old else 0
    if c != 1: return (name, 'ANCHOR %d' % c, 0, '')
    d = tempfile.mkdtemp(prefix='pnbfssmallmut-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        open(os.path.join(d, fn), 'wb').write(s.replace(old, new).encode('utf-8', 'surrogateescape'))
        t0 = time.time()
        out, fails = run_suite(d)
        last = out[-1] if out else ''
        verdict = 'KILLED' if last == 'RESULT: RED' else ('SURVIVED' if last == 'RESULT: GREEN' else 'CRASHED')   # a crash: the check must fail, not stop the suite
        return (name, verdict, time.time() - t0, ' '.join(fails[:6]) + ('' if verdict != 'CRASHED' else ' | ' + last[:160]))
    finally:
        shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    print('app: ' + SRC, flush=True)
    if '--anchors' in only:   # only check each mutant's text is there, once
        bad = 0
        for name, fn, old, new in M:
            s = open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')
            c = s.count(old)
            if c != 1: bad += 1; print('%-30s ANCHOR %d' % (name, c), flush=True)
        print('anchors: %d of %d bad' % (bad, len(M)))
        sys.exit(1 if bad else 0)
    todo = [m for m in M if not only or m[0] in only]
    d = tempfile.mkdtemp(prefix='pnbfssmallctl-')
    try:
        for f in FILES: shutil.copy(os.path.join(SRC, f), d)
        out, fails = run_suite(d)
    finally:
        shutil.rmtree(d, ignore_errors=True)
    if not out or out[-1] != 'RESULT: GREEN':
        print('CONTROL is not GREEN (' + (out[-1] if out else 'no output') + '): ' + ' '.join(fails[:10]) + ' - nothing judged', flush=True)
        sys.exit(2)
    print('control GREEN', flush=True)
    res = []
    with ThreadPoolExecutor(max_workers=LANES) as ex:
        for name, verdict, secs, fails in ex.map(one, todo):
            res.append((name, verdict)); print('%-30s %-10s %3ds  %s' % (name, verdict, secs, fails), flush=True)
    print('DONE', sum(1 for r in res if r[1] == 'KILLED'), 'of', len(res), 'killed')
    sys.exit(0 if res and all(r[1] == 'KILLED' for r in res) else 1)
