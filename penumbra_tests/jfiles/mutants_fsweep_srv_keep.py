# fsweep (2026-12-23), keep periods, document types, Edit details and new versions: each mutant undoes one fix in
# manage_journal.php, or leaves out its guard - and section SC of test_jfiles.php must go RED on every one.
#   py -3 mutants_fsweep_srv_keep.py [--app <app dir>] [--lanes N] [--only SC,V] [--anchors] [name ...]
# Only the sections named by --only run (SC): the suite's preamble, those sections, and the other sections' functions, as
# tools/jfparts.py cuts it. --anchors: only checks that each mutant's text is there, once. Each mutant's copy goes in a temp
# folder, removed after. A control run (no mutant) goes first: it must be GREEN, or nothing is judged.
import os, re, shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
LIVE = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
args = sys.argv[1:]
def opt(n, d):
    if n in args:
        i = args.index(n); v = args[i + 1]; del args[i:i + 2]; return v
    return d
SRC = opt('--app', LIVE); LANES = int(opt('--lanes', '2')); ONLY = [x for x in opt('--only', 'SC').split(',') if x]
MJ = 'manage_journal.php'
# what the suite reads of the app
FILES = (MJ, 'files_purge_job.php', 'files_expiry_job.php', 'report_auth.php', 'penumbra_directory.php', 'penumbra_email_shell.php', 'purge_report_cli.php', 'penumbra_maintenance.php', 'journal_export.php',
         'purge_report_data.php', 'restore_server_report.php', 'penumbra_filetext.php', 'files_text_job.php', 'penumbra_search.php', 'penumbra_files_clear.php', 'penumbra_files_health.php', 'penumbra_health.php', 'health.php')
LOCK = "journalFilesRulesHold($oci, $rid);\n"
M = [
 # kept longer than the rule says: the mark, what moves it, what takes it away, what is said of it
 ('next-no-mark', MJ, "    if ($rNow === false) return array($was, !$follows);\n    if (($follows && $may) || !journalKeepShorter($rNow, $was)) return array((string)$rNow, false);\n    return array($was, true);",
                      "    if ($rNow === false) return array($was, !$follows);\n    if (($follows && $may) || !journalKeepShorter($rNow, $was)) return array((string)$rNow, false);\n    return array($was, false);"),
 ('next-mark-ignored', MJ, "    if (!$follows && !$over) return array($was, false);   // set by hand", "    if (!$follows) return array($was, false);   // set by hand"),
 ('next-anyone-shortens', MJ, "    if (($follows && $may) || !journalKeepShorter($rNow, $was)) return", "    if ($follows || !journalKeepShorter($rNow, $was)) return"),
 ('next-over-shortened', MJ, "    if (($follows && $may) || !journalKeepShorter($rNow, $was)) return", "    if ($may || !journalKeepShorter($rNow, $was)) return"),
 ('next-no-rule-unmarks', MJ, "    if ($rNow === false) return array($was, !$follows);", "    if ($rNow === false) return array($was, false);"),
 ('next-hand-follows', MJ, "    if (!$follows && !$over) return array($was, false);   // set by hand\n", ""),
 ('moves-over-stays', MJ, "        if (!$follows && !$over) continue;", "        if (!$follows) continue;"),
 ('moves-over-shortened', MJ, "        if (!$follows && journalKeepShorter($n, $was)) continue;\n", ""),
 ('moves-hand-moved', MJ, "        if (!$follows && !$over) continue;", ""),
 ('apply-mark-stays', MJ, "    foreach ($moves as $fid => $m) { if (!empty($m['over'])) journalKeepOverSet($oci, $fid, false); }", ""),
 ('set-mark-not-read', MJ, " AS IS_DEL\" . journalKeepOverSel('f.')\n", " AS IS_DEL\"\n"),
 ('det-mark-not-written', MJ, "                    if ($overNow !== $over) journalKeepOverSet($oci, $fid, $overNow);\n", ""),
 ('ver-mark-not-written', MJ, "            if ($overNow) journalKeepOverSet($oci, $newId, true);\n", ""),
 ('mark-other-words-lost', MJ, "    if ($on) $j['keep_over'] = 1; else unset($j['keep_over']);", "    $j = $on ? array('keep_over' => 1) : array();"),
 ('meta-no-ko', MJ, "            elseif ($kr !== false && !empty($h['KEEP_OVER']) && journalKeepShorter($kr, (string)$h['RETAIN_UNTIL'])) $out[$id]['ko'] = 1;", ""),
 ('det-not-said', MJ, "                $heldBack = $overNow && $kNew !== $kOld;\n            }\n", "            }\n"),
 ('det-said-always', MJ, "                $heldBack = $overNow && $kNew !== $kOld;\n            }\n", "                $heldBack = $overNow;\n            }\n"),
 ('ver-not-said', MJ, "            $heldBack = $overNow && $kNew !== $kOld;\n            if ($kNow !== '' || $kWas !== '')", "            if ($kNow !== '' || $kWas !== '')"),
 ('det-sent-back-is-by-hand', MJ, "                    if ($over && $kNow === $kWas) list($kNow, $overNow) = journalKeepNext($kWas, $kOld, $kNew, true, false);\n", ""),
 ('det-sent-back-never-later', MJ, "                    if ($over && $kNow === $kWas) list($kNow, $overNow) = journalKeepNext($kWas, $kOld, $kNew, true, false);\n", "                    $overNow = $over && $kNow === $kWas && $kNow !== $kNew;\n"),
 ('det-by-hand-marked', MJ, "                    if ($over && $kNow === $kWas) list($kNow, $overNow) =", "                    $overNow = $over;\n                    if ($over && $kNow === $kWas) list($kNow, $overNow) ="),
 ('det-follow-no-rule-unmarks', MJ, "                    $overNow = $over && $kNew === false;   // no rule says", "                    $overNow = false;   // no rule says"),
 ('det-follow-stays-marked', MJ, "                    $overNow = $over && $kNew === false;   // no rule says", "                    $overNow = $over;   // no rule says"),
 # a type renamed takes its files along; one taken off is said
 ('ren-ignored', MJ, "                if ($ren) $as = journalDocTypesAs($rows, $ren);\n", ""),
 ('ren-heads-only', MJ, "                    journalDocTypesApply($oci, $rid, $as + journalDocTypesAs(", "                    journalDocTypesApply($oci, $rid, $as); if (false) journalDocTypesApply($oci, $rid, $as + journalDocTypesAs("),
 ('ren-not-written', MJ, "            journalOciRun($oci, \"UPDATE PENUMBRA_FILES SET DOC_TYPE = :t, CATEGORY = :g WHERE REPORT_ID = :rid AND ID IN (\" . implode(', ', $ph) . \")\", $b);", ""),
 ('ren-rule-by-old-name', MJ, "        $n = journalKeepRuleDate($new, isset($as[$id]) ? $as[$id] + $r : $r);", "        $n = journalKeepRuleDate($new, $r);"),
 ('ren-rule-by-new-name-twice', MJ, "        $o = journalKeepRuleDate($old, $r);", "        $o = journalKeepRuleDate($old, isset($as[$id]) ? $as[$id] + $r : $r);"),
 ('ren-swap-runs-over', MJ, "    foreach ($by as $ids) {\n        $a = $as[$ids[0]];", "    foreach ($by as $ids) {\n        $a = $as[$ids[0]]; $ids = array_map(function ($x) { return (int)$x['ID']; }, (array)queryViaOci8(\"SELECT ID FROM PENUMBRA_FILES WHERE DOC_TYPE IS NOT NULL\"));"),
 ('ren-deleted-left', MJ, "        if (isset($to[$k]) && ((string)$r['DOC_TYPE']", "        if (empty($r['IS_DEL']) && isset($to[$k]) && ((string)$r['DOC_TYPE']"),
 ('ren-case-matters', MJ, "        $k = mb_strtolower($g . \"\\x1F\" . trim((string)$r['DOC_TYPE']), 'UTF-8');", "        $k = $g . \"\\x1F\" . trim((string)$r['DOC_TYPE']);"),
 ('ren-old-name-unchecked', MJ, "        if (!$o || !$n) continue;\n        $k =", "        if (!$n) continue;\n        if (!$o) $o = array('name' => is_scalar($r['was']['name']) ? (string)$r['was']['name'] : '', 'group' => '');\n        $k ="),
 ('group-as-a-name', MJ, "            if ($nr && !array_filter($ren, function ($r) { return $r[0]['name'] !== $r[1]['name']; })) $say", "            if (false) $say"),   # (2026-12-25, faultfix) from mutants_fsweep_srv_notes.py, whose section reads no such words
 ('ren-not-counted', MJ, "                    $nr = count(array_intersect_key($as, $seen));\n", ""),
 ('ren-not-in-audit', MJ, "                    + ($ren ? array('renamed' =>", "                    + (false ? array('renamed' =>"),
 ('off-not-said', MJ, "                        if ($o['files']) $orphans[] =", "                        if (false) $orphans[] ="),
 ('off-renamed-said', MJ, "                    foreach ($ren as $r) { if ($r[0]['name'] === $o['name'] && $r[0]['group'] === $o['group']) continue 2; }\n", ""),
 # numbers of the files the person sees only
 ('count-all-moved', MJ, "                    $nm = count(array_intersect_key($moves, $seen));", "                    $nm = count($moves);"),
 ('count-all-renamed', MJ, "                    $nr = count(array_intersect_key($as, $seen));", "                    $nr = count($as);"),
 ('count-all-shorter', MJ, "                    $shown = array_intersect_key($short, $seen);", "                    $shown = $short;"),
 ('count-all-asked-moved', MJ, "'moved' => count(array_intersect_key($moves, $seen)),", "'moved' => count($moves),"),
 ('count-all-off', MJ, "                        foreach ($rows as $r) { if (isset($seen[(int)$r['ID']]) && ", "                        foreach ($rows as $r) { if ("),
 ('count-unseen-not-asked', MJ, "                if ($short && empty($data['keep_confirm'])) throw new Exception('files kept for less time, not confirmed');",
                                "                if (array_intersect_key($short, journalFilesSeen($rid, $currentUserKey, $editor, $isAdmin)) && empty($data['keep_confirm'])) throw new Exception('files kept for less time, not confirmed');"),
 ('seen-no-deleted', MJ, " AND DELETED_AT IS NOT NULL\" . $see, $b) as $r) $out[(int)$r['ID']] = true;", " AND 1 = 0\" . $see, $b) as $r) $out[(int)$r['ID']] = true;"),
 ('panel-none-not-said', MJ, "            + array('keep' => null, 'keep_from' => 'added');   // (2026-12-23, fsweep) ...none is said too", "            ;   // (2026-12-23, fsweep) ...none is said too"),
 ('view-none-not-said', MJ, "                    + array('keep' => null, 'keep_from' => 'added');   // (fsweep) none: said, not left out", "                    ;"),
 # requests that cross: the rows held in their order, and read again under them
 ('add-not-held', MJ, "journalFilesRulesHold($ociF, $report_id);", "true;"),
 ('add-old-rule', MJ, "                    $dset = journalFileSettingsRead((int)$report_id);\n                    // (2026-12-23, fsweep) its type renamed", "                    if (!isset($dset)) $dset = journalFileSettingsRead((int)$report_id);\n                    // (2026-12-23, fsweep) its type renamed"),
 ('add-type-not-looked-up-again', MJ, "                    if (isset($attachDoc['DOC_TYPE']) && !journalDocTypeFind($dset['types'],", "                    if (false && !journalDocTypeFind($dset['types'],"),
 ('det-report-not-held', MJ, "                " + LOCK + "                if (journalOciRows(", "                if (journalOciRows("),
 ('det-file-not-held', MJ, "DELETED_AT IS NULL FOR UPDATE WAIT 30\", array(':fid' => $fid)) && $seeAgain()) {", "DELETED_AT IS NULL\", array(':fid' => $fid)) && $seeAgain()) {"),
 ('det-old-head', MJ, "            if (!$h2) $gone();\n            $head = $h2;", "            if (!$h2) $gone();"),
 ('det-old-rule', MJ, "                    $h2 = journalFileHead($rid, $fid);\n                    $set = journalFileSettingsRead($rid);\n", "                    $h2 = journalFileHead($rid, $fid);\n"),
 ('ver-report-not-held', MJ, "            " + LOCK + "            // the note and the file's newest version held still", "            // the note and the file's newest version held still"),
 ('ver-held-before-the-bytes', MJ, "            $newId = journalFileInsert($oci, $newMeta, $attach['bytes']);\n            " + LOCK, "            " + LOCK + "            $newId = journalFileInsert($oci, $newMeta, $attach['bytes']);\n"),
 ('ver-old-rule', MJ, "            $set = journalFileSettingsRead($rid);\n            $doc2 = $docOf($h2, $set);", "            $doc2 = $docOf($h2, $set);"),
 ('ver-old-type', MJ, "            if ($doc2 !== $doc) {\n", "            if (false) {\n"),
 ('ver-old-head', MJ, "            $h2 = $seeAgain() ? journalFileHead($rid, $fid) : null;\n            if (!$h2) { $gone = true; throw new Exception('the file changed meanwhile'); }", "            $seeAgain(); $h2 = $head;"),
 ('set-not-held', MJ, "                journalFilesRulesHold($oci, $rid, true);\n                if ($set['id'] > 0) {", "                if ($set['id'] > 0) {"),
 ('set-goes-on-without', MJ, "                journalFilesRulesHold($oci, $rid, true);\n                if ($set['id'] > 0) {", "                journalFilesRulesHold($oci, $rid);\n                if ($set['id'] > 0) {"),
 ('busy-refuses-all', MJ, "        if ($must) throw $e;\n        error_log('[PENUMBRA JOURNAL] report '", "        throw $e;\n        error_log('[PENUMBRA JOURNAL] report '"),
 ('first-save-not-counted', MJ, "                    if (count($srows) !== 1) { $lost = true; throw new Exception('another first save came first'); }\n", ""),
 # what the form was opened on
 ('was-ignored', MJ, "                if ($ov !== (string)$wv) $other = true;\n", ""),
 ('was-file-ignored', MJ, "            $other = $newer;\n", "            $other = false;\n"),
 ('was-date-of-anyone', MJ, "            foreach ($was + ($mayKeep ? array('retain_until' => $kWas) : array()) as $wk => $wv) {", "            foreach ($was + array('retain_until' => $kWas) as $wk => $wv) {"),
 ('was-date-ignored', MJ, "            foreach ($was + ($mayKeep ? array('retain_until' => $kWas) : array()) as $wk => $wv) {", "            foreach ($was as $wk => $wv) {"),
 ('was-forever-unknown', MJ, "                if ($wk === 'retain_until' && $ov === 'forever') $ov = JOURNAL_KEEP_FOREVER;\n", ""),
 ('was-not-sent-refused', MJ, "                if (!array_key_exists($wk, $opened)) continue;\n                $ov = is_scalar($opened[$wk])", "                $ov = isset($opened[$wk]) && is_scalar($opened[$wk])"),
 ('was-no-meta', MJ, "$no(409, array('code' => 'changed', 'file_id' => $fid, 'meta' => isset($meta[$fid]) ? $meta[$fid] : null,", "$no(409, array('code' => 'changed',"),
 ('was-one-word-for-both', MJ, "'message' => ($newer ? 'This file was given a new version", "'message' => (false ? 'This file was given a new version"),
 ('gone-no-meta', MJ, "$no(409, array('code' => 'changed', 'file_id' => null, 'meta' => null, 'message' => 'The file changed meanwhile", "$no(409, array('code' => 'changed', 'message' => 'The file changed meanwhile"),
 # a private thread's file in the audit
 ('priv-type-in-audit', MJ, "                unset($aw['doc_type'], $aw['doc_group'], $an['doc_type'], $an['doc_group']);\n", ""),
 ('priv-type-change-not-said', MJ, "                if ($was['doc_type'] !== $now['doc_type'] || $was['doc_group'] !== $now['doc_group']) $tc = array('type_changed' => 1);\n", ""),
 ('priv-history-not-said', MJ, "                    if (!empty($a['type_changed'])) $e['type_changed'] = true;", ""),
 ('priv-not-looked-at-again', MJ, "                if (!$isPriv && isset(journalFilePrivateThreads($v2)[journalNoteThreadId($n)])) { $isPriv = true; $what = 'a private note\\'s file'; }\n", ""),
 ('priv-name-still-said', MJ, "{ $isPriv = true; $what = 'a private note\\'s file'; }", "$isPriv = true;"),
 ('priv-unseen-goes-on', MJ, "                return true;\n            }\n            return false;\n        };", "                return true;\n            }\n            return true;\n        };"),
 # saved is said to be saved
 ('det-read-fails', MJ, "                    return array('meta' => null, 'meta_unread' => 1);\n", "                    throw $e;\n"),
 ('det-read-not-said', MJ, "                    return array('meta' => null, 'meta_unread' => 1);\n", "                    return array('meta' => null);\n"),
 ('ver-read-fails', MJ, "        catch (Throwable $e) { error_log('[PENUMBRA JOURNAL] file_version: file ' . $newId . ' was saved,", "        catch (Throwable $e) { throw $e; error_log('[PENUMBRA JOURNAL] file_version: file ' . $newId . ' was saved,"),
 ('set-count-fails', MJ, "            } catch (Throwable $se) {   // saved: the answer goes without the numbers\n", "            } catch (Throwable $se) {   // saved: the answer goes without the numbers\n                throw $se;\n"),
 # a refusal says which box, and the list as it is
 ('refused-no-list-add', MJ, "                + ($field === 'doc_type' ? array('types' => $types) : array())));\n        };", "                ));\n        };"),
 ('refused-no-field-add', MJ, "array('status' => 'error', 'code' => 'doc_type', 'field' => $field, 'message' => $err", "array('status' => 'error', 'code' => 'doc_type', 'message' => $err"),
 ('refused-no-list-details', MJ, " + ($field === 'doc_type' ? array('types' => $set['types']) : array()));   // (fsweep) the list as it is", ");   // (fsweep) the list as it is"),
 ('refused-no-field-details', MJ, "$no(400, array('code' => 'invalid', 'field' => $field, 'message' => $err . ' Nothing was saved.')", "$no(400, array('code' => 'invalid', 'message' => $err . ' Nothing was saved.')"),
 ('refused-no-field-date', MJ, "array('code' => 'invalid', 'field' => 'retain_until', ", "array('code' => 'invalid', "),
 ('refused-no-field-version', MJ, "'code' => 'invalid', 'field' => $field, 'message' => $err . ' No version was added.'", "'code' => 'invalid', 'message' => $err . ' No version was added.'"),
 # a file from before the store, moved in
 ('move-no-hold', MJ, "                    journalFileHoldNew($oci, $fid, (int)$t['REPORT_ID']);\n", ""),
 ('move-no-period', MJ, "                    journalKeepStamp($oci, (int)$t['REPORT_ID'], $fid, journalFileSettingsRead((int)$t['REPORT_ID']));\n", ""),
 ('move-not-held', MJ, "                    journalFilesRulesHold($oci, (int)$t['REPORT_ID']);", "                    "),
]

def cut(only):   # the suite with these sections alone
    lines = open(os.path.join(HERE, 'test_jfiles.php'), encoding='utf-8', newline='').read().replace('\r\n', '\n').split('\n')
    pat = re.compile(r'// =+ ([A-Z]{1,2}): ')
    heads = [(i, pat.match(l).group(1)) for i, l in enumerate(lines) if pat.match(l)]
    tail = next(i for i, l in enumerate(lines) if l.startswith('// ---- what PHP said along the way'))
    miss = [x for x in only if x not in [n for _, n in heads]]
    if miss: print('no such section: ' + ', '.join(miss)); sys.exit(2)
    out = lines[:heads[0][0]]
    for k, (i, n) in enumerate(heads):
        ls = lines[i:(heads[k + 1][0] if k + 1 < len(heads) else tail)]
        if n in only: out += ls; continue
        j = 0
        while j < len(ls):   # a function another section declares at the top level
            if re.match(r'function \w+\(', ls[j]):
                e = j
                if not re.search(r'\}\s*(//.*)?$', ls[j]) or ls[j].count('{') != ls[j].count('}'):
                    e = j + 1
                    while e < len(ls) and not ls[e].startswith('}'): e += 1
                out += ls[j:e + 1]; j = e
            j += 1
    t = '\n'.join(out + lines[tail:])
    # two short cuts for the time: a function is lifted from its own lines (the harness reads the file on to its end for each), and
    # the first red check ends the run
    for x, y in (("$toks = token_get_all('<?php ' . substr($src, $p));", "$pe = strpos($src, $whole ? \"\\n}\\n\" : \"\\n    }\\n\", $p); $toks = token_get_all('<?php ' . substr($src, $p, $pe === false ? null : $pe + 7 - $p));"),
                 ("    if ($ok) $PASS++; else $FAIL++;\n", "    if ($ok) $PASS++; else { echo 'FAIL ' . $id . \"\\nRESULT: RED\\n\"; exit; }\n")):
        if t.count(x) != 1: print('the suite has changed: ' + x); sys.exit(2)
        t = t.replace(x, y)
    return t

def run_suite(d):
    env = dict(os.environ); env.pop('__COMPAT_LAYER', None); os.makedirs(d + '/tmp'); env['TEMP'] = env['TMP'] = (d + '/tmp').replace('/', '\\')
    p = subprocess.run([P + '/php.exe', '-n', '-c', P + '/test.ini', '-d', 'date.timezone=America/New_York', d + '/t/test_jfiles.php', d + '/app'], stdin=subprocess.DEVNULL, capture_output=True, text=True,
                       encoding='utf-8', errors='replace', timeout=900, env=env, cwd=d + '/tmp', creationflags=subprocess.BELOW_NORMAL_PRIORITY_CLASS)
    out = p.stdout.strip().splitlines()
    return out, [l.split()[1] for l in out if l.startswith('FAIL ')]

def text(fn): return open(os.path.join(SRC, fn), 'rb').read().decode('utf-8', 'surrogateescape').replace('\r\n', '\n')

def one(m):
    name, fn, old, new = m
    s = text(fn) if fn else ''
    if fn and s.count(old) != 1: return (name, 'ANCHOR %d' % s.count(old), 0, '')
    d = tempfile.mkdtemp(prefix='pnbfskeep-').replace('\\', '/')
    try:
        os.makedirs(d + '/app'); os.makedirs(d + '/t')
        open(d + '/t/test_jfiles.php', 'w', encoding='utf-8', newline='\n').write(SUITE)
        for f in FILES:
            if os.path.isfile(os.path.join(SRC, f)): shutil.copy(os.path.join(SRC, f), d + '/app')
        if fn: open(d + '/app/' + fn, 'wb').write(s.replace(old, new).encode('utf-8', 'surrogateescape'))
        t0 = time.time()
        out, fails = run_suite(d)
        last = out[-1] if out else ''
        verdict = 'KILLED' if last == 'RESULT: RED' else ('SURVIVED' if last == 'RESULT: GREEN' else 'CRASHED')   # a crash: the check must fail, not stop the suite
        return (name, verdict, time.time() - t0, ' '.join(fails[:6]) + ('' if verdict != 'CRASHED' else ' | ' + ' '.join(out[-2:])[:200]))
    finally:
        shutil.rmtree(d, ignore_errors=True)

if __name__ == '__main__':
    print('app: ' + SRC, flush=True)
    if '--anchors' in args:
        bad = [(m[0], text(m[1]).count(m[2])) for m in M if text(m[1]).count(m[2]) != 1]
        for b in bad: print('%-30s ANCHOR %d' % b, flush=True)
        print('anchors: %d of %d bad' % (len(bad), len(M))); sys.exit(1 if bad else 0)
    SUITE = cut(ONLY)
    todo = [m for m in M if not args or m[0] in args]
    c = one(('control', '', '', ''))
    if c[1] != 'SURVIVED': print('CONTROL is not GREEN: ' + c[1] + ' ' + c[3] + ' - nothing judged', flush=True); sys.exit(2)
    print('control GREEN', flush=True)
    res = []
    with ThreadPoolExecutor(max_workers=LANES) as ex:
        for name, verdict, secs, fails in ex.map(one, todo):
            res.append((name, verdict)); print('%-30s %-10s %3ds  %s' % (name, verdict, secs, fails), flush=True)
    print('DONE', sum(1 for r in res if r[1] == 'KILLED'), 'of', len(res), 'killed')
    sys.exit(0 if res and all(r[1] == 'KILLED' for r in res) else 1)
