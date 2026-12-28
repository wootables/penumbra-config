# =============================================================================
# SUMDEC SUITE (2026-12-21) - the scheduled outputs' SUMMARY TEXT reads as the cells do.
#
# query.php hands every cell over htmlspecialchars()-encoded ("R&D" arrives as "R&amp;D"). A summary that names a
# cell's text must decode it once before it escapes or prints it, as the table's cells do (formatCellContent):
#   F-mail*  the email's footer, Mode / Antimode (renderTotalRow)           schedule_runner.php penumbra_summary_column_stats
#   F-pdf*   the PDF's footer, the same (_renderPdfTotalRow)                  "
#   X-*      the workbook's footer, the same (generate_xlsx_string)          schedule_runner.php, the footer block
#   G-*      the PDF's group heading "Mode of ..." (TCPDF's Cell prints text) plugins/pdf_generator.php, GROUP MODE
# Each Literal check is a cell whose TEXT spells an entity ("AT&amp;T"): decoded once it reads AT&amp;T, twice AT&T.
# The card email's list chips are csched's (P-chipsText); the ?json=1 custom order nestsort's (J-customFlat / -Group).
# (2026-12-21, sumdec2) test_sumdec2.php: a group's LABEL, a group's SUMMARY and the workbook's footer read a cell once too:
#   L-*      a group's label: the PDF's heading (three sites), the email's bands, the workbook's bands and sheet names,
#            the card email's sections - a split level's key is written encoded, as a cell's (penumbra_group_rows_nested)
#   G-*      a group summary over a nested table's values / a link column, as the email and the PDF print it
#            (_cf_compute_group_agg_raw reads the cell's text, compute_group_agg_summary escapes a winning value)
#   X-link*  the workbook's footer reads every type as the email's does (generate_xlsx_string, the footer block)
#   (its custom ORDER checks are nestsort's: R-amp*, J-customTyped, A-*)
# (2026-12-23, grpbands) test_grpbands.php: a group BAND over a split level, a group of LINKS, and a link column of MONEY:
#   B-*      an ancestor band counts and sums each row once, as the page's band counts it, when a split level below files
#            a row under each of its pieces: the email's bands (penumbra_group_ancestor_index with the result's row ids,
#            handed in by every generate_report_html call) and the count / summary group sort (penumbra_group_tree)
#   L-link*  grouped by a link column, a group is the link's TEXT (penumbra_group_level_spec): the email's bands, the PDF's
#            headings (three sites), the workbook's sheets and bands, the card email's sections, a custom order
#   X-cur*   the workbook's footer finds a link column of money as the email's does (generate_xlsx_string, the footer block)
#
#   test_sumdec.php, test_sumdec2.php and test_grpbands.php over a MIRROR of the candidate runner (pivotparity/extract_mirror.php: its
#   functions only - the runner is NEVER required: Oracle, mail), the candidate PDF plugin with live's TCPDF behind it.
#
#   py -3 run.py [--stage DIR]       each file from DIR when it is there, else the live webroot's
#   py -3 run.py --control           the LIVE files: exactly the NEW checks red, every guard green
#   py -3 run.py [--stage DIR] --mutants | --mutant a,b      each fix put back: exactly its checks red
# PHP CLI only (no browser); stages into %TEMP%\pnb_sd_*; writes nothing to the webroot.
# =============================================================================
import os, re, shutil, subprocess, sys, tempfile
try: sys.stdout.reconfigure(encoding='utf-8', errors='backslashreplace')
except Exception: pass

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EXT = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra/ext'   # forward slashes: -d eats a leading \\
EXTRACT = os.path.join(os.path.dirname(HERE), 'pivotparity', 'extract_mirror.php')
if not os.path.isfile(EXTRACT):
    EXTRACT = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\pivotparity\extract_mirror.php'   # (a kit's copy of the suite)

# what the change brings: red on the build before it (the live files until it is deployed)
NEW = {'F-mailMode', 'F-mailAntimode', 'F-mailLiteral', 'F-pdfMode', 'F-pdfAntimode', 'F-pdfLiteral',
       'X-mode', 'X-antimode', 'X-literal', 'X-link', 'G-pdfAgg', 'G-pdfAggName', 'G-pdfAggLiteral', 'G-pdfAggPlain'}
NEW = set()   # (sumdec is LIVE since e6782ec: the control expects every check green; the checks above name what it brought)
# (2026-12-21, sumdec2) red on the build before it
NEW |= {'L-pdfMainPlain', 'L-pdfMainSplit', 'L-pdfRecipientPlain', 'L-pdfRecipientSplit', 'L-pdfFilteredPlain', 'L-pdfFilteredSplit',
        'L-pdfPrinted', 'L-mailSplit', 'L-mailSplitLeaf', 'L-mailSplitAncestor', 'L-xlsxBand', 'L-xlsxSheet', 'L-cards',
        'G-virtMode', 'G-virtLiteral', 'G-linkMode', 'G-linkSum', 'G-linkDistinct', 'G-mailVirt', 'G-mailLink', 'G-pdf',
        'X-linkUnique', 'X-linkSum', 'X-linkMin', 'X-linkMax'}
SPLIT = ['L-pdfMainSplit', 'L-pdfRecipientSplit', 'L-pdfFilteredSplit', 'L-pdfPrinted', 'L-mailSplit', 'L-mailSplitLeaf',
         'L-mailSplitAncestor', 'L-xlsxBand', 'L-xlsxSheet', 'L-cards']
NEW = set()   # (sumdec2 is LIVE since 80781cb: the control expects every check green; the set above names what it brought)
# (2026-12-23, grpbands) red on the build before it
BANDS = ['B-mailCount', 'B-mailSum']
SORTS = ['B-sortCount', 'B-sortSummary']
LINKS = ['L-linkKeys', 'L-linkMail', 'L-linkPdf', 'L-linkSheets', 'L-linkBands', 'L-linkCards', 'L-linkOrder']
NEW |= set(BANDS + SORTS + LINKS) | {'B-mailCalls', 'X-curDefault'}
NEW = set()   # (grpbands is LIVE since ed7db79: the control expects every check green; the sets above name what it brought)
XLINK = ['X-linkUnique', 'X-linkSum', 'X-linkMin', 'X-linkMax']
XCUR = ['X-curDefault', 'X-curSum']   # (2026-12-23, grpbands) a money link column's footer reads the text too
FOOT = ['F-mailMode', 'F-mailAntimode', 'F-mailLiteral', 'F-pdfMode', 'F-pdfAntimode', 'F-pdfLiteral', 'X-mode', 'X-antimode', 'X-literal']
# name: ([(file key, old, new)], the checks it must turn red). 'run' is CRLF: its \n become \r\n.
MUTANTS = {
    # the footers read a cell's entities as they are again (the email, the PDF, and the workbook's Mode / Antimode with them)
    'm-footdec': ([('run', "|| strpos($valStr, '<') !== false || strpos($valStr, '&') !== false)) {", "|| strpos($valStr, '<') !== false)) {")], FOOT),
    # ...or decoded twice: the text "AT&amp;T" reads AT&T
    'm-foottwice': ([('run', "                $valStr = pivot_clean_field_value($valStr);\n",
                      "                $valStr = html_entity_decode(pivot_clean_field_value($valStr), ENT_QUOTES, 'UTF-8');\n")],
                    ['F-mailLiteral', 'F-pdfLiteral', 'X-literal']),
    # the workbook's Mode / Antimode over the raw cells again ((2026-12-21, sumdec2) every type reads the text: re-anchored,
    # and the link columns' Distinct / Sum / Min / Max go red with it)
    'm-xlsxtext': ([('run', "            $_sumVals = $_colText[$h];\n", "            $_sumVals = $_colValues[$h];\n")],
                   ['X-mode', 'X-antimode', 'X-literal', 'X-link'] + XLINK + XCUR),
    # (2026-12-21, sumdec2) ...the other types over the raw cells again, Mode / Antimode kept
    'm2-xlsxall': ([('run', "            $_sumVals = $_colText[$h];\n",
                     "            $_sumVals = ($type === 'mode' || $type === 'antimode') ? $_colText[$h] : $_colValues[$h];\n")], XLINK + XCUR),
    # the PDF's group label decoded twice again, at each of its three sites ((2026-12-23, grpbands) + a link's text: L-linkPdf)
    'm2-pdfmain': ([('run', "$_gLabel = $_gDisplay . \" \" . count($_gRows);",
                     "$_gLabel = html_entity_decode($_gDisplay, ENT_QUOTES, 'UTF-8') . \" \" . count($_gRows);")],
                   ['L-pdfMainPlain', 'L-pdfMainSplit', 'L-pdfPrinted', 'L-linkPdf']),
    'm2-pdfrcpt': ([('run', "$_prGLabel = $_prGDisplay . \" \" . count($_prGRows);",
                     "$_prGLabel = html_entity_decode($_prGDisplay, ENT_QUOTES, 'UTF-8') . \" \" . count($_prGRows);")],
                   ['L-pdfRecipientPlain', 'L-pdfRecipientSplit', 'L-linkPdf']),
    'm2-pdffilt': ([('run', "$_prfGLabel = $_prfGDisplay . \" \" . count($_prfGRows);",
                     "$_prfGLabel = html_entity_decode($_prfGDisplay, ENT_QUOTES, 'UTF-8') . \" \" . count($_prfGRows);")],
                   ['L-pdfFilteredPlain', 'L-pdfFilteredSplit', 'L-linkPdf']),
    # a split level's key left as its pieces read (decoded) again: every reader then decodes it a second time
    'm2-splitkey': ([('run', "        if (!empty($lv['enc'])) $label = htmlspecialchars((string)$label, ENT_QUOTES, 'UTF-8');\n", "")], SPLIT),
    'm2-specenc': ([('run', "'multi' => ($delim !== null || $end !== null), 'enc' => ($delim !== null));", "'multi' => ($delim !== null || $end !== null), 'enc' => false);")], SPLIT),
    # a group summary over the raw cells again (a link's markup; an encoded cell, now escaped, read encoded twice)
    'm2-aggclean': ([('run', "                $_sdCell = trim(pivot_clean_field_value($_sdCell));\n", "")],
                    ['G-linkMode', 'G-linkSum', 'G-linkDistinct', 'G-mailLink', 'G-pdf', 'G-cellMode',
                     'G-aggHtml', 'G-pdfAgg', 'G-pdfAggLiteral', 'G-pdfAggName']),   # (sumdec's headings: their cells encoded)
    # a winning value put in the summary's HTML as it is again
    'm2-aggesc': ([('run', "        $formatted = htmlspecialchars((string)$aggResultText, ENT_QUOTES, 'UTF-8');\n", "        $formatted = $aggResultText;\n")],
                  ['G-virtMode', 'G-virtLiteral', 'G-mailVirt', 'G-pdf', 'G-cellMode', 'G-aggHtml', 'G-pdfAggLiteral']),
    # the PDF's group heading printed as the email's HTML again / decoded twice / its summary with no ": " as it came
    'm-pdfagg': ([('pdf', "$aggText = html_entity_decode((string)$group['agg'], ENT_QUOTES, 'UTF-8');", "$aggText = (string)$group['agg'];")],
                 ['G-pdfAgg', 'G-pdfAggName', 'G-pdfAggLiteral', 'G-pdfAggPlain', 'G-pdf']),   # (+ sumdec2's G-pdf)
    'm-pdfaggtwice': ([('pdf', "$aggText = html_entity_decode((string)$group['agg'], ENT_QUOTES, 'UTF-8');",
                        "$aggText = html_entity_decode(html_entity_decode((string)$group['agg'], ENT_QUOTES, 'UTF-8'), ENT_QUOTES, 'UTF-8');")],
                      ['G-pdfAggLiteral', 'G-pdf']),
    'm-pdfaggelse': ([('pdf', "$pdf->Cell(0, 7, $aggText, 0, 1, 'R');", "$pdf->Cell(0, 7, $group['agg'], 0, 1, 'R');")], ['G-pdfAggPlain']),
    # (2026-12-23, grpbands) an ancestor band holds each listing of a row again: its ids ignored / not asked for
    'm3-ancids': ([('run', "        $rids = ($ids !== null && isset($ids[$path]) && count($ids[$path]) === count($rows)) ? array_values($ids[$path]) : null;\n",
                    "        $rids = null;\n")], BANDS),
    'm3-anccall': ([('run', "$_grpIds = penumbra_grouped_row_ids(array('data' => $data, '_groupRowIds' => $groupRowIds));", '$_grpIds = null;')], BANDS),   # (2026-12-26, faultfix2) setaside: the count and the sums share the ids
    # ...a call that renders the email's table hands it no ids / the ids of another result than its map's
    'm3-callmain': ([('run', "null, $emailCompareNoteHtml, (isset($apiResult['_groupRowIds']) ? $apiResult['_groupRowIds'] : null));",
                      "null, $emailCompareNoteHtml);")], ['B-mailCalls']),
    'm3-callsrc': ([('run', "$prSubtitleHtml, $emailHeaderExtraLinks, null, $emailCompareNoteHtml, (isset($perRecipResult['_groupRowIds']) ? $perRecipResult['_groupRowIds'] : null));",
                     "$prSubtitleHtml, $emailHeaderExtraLinks, null, $emailCompareNoteHtml, (isset($apiResult['_groupRowIds']) ? $apiResult['_groupRowIds'] : null));")], ['B-mailCalls']),
    # ...the group sort ranks an ancestor by each listing again
    # (2026-12-26, faultfix2) in both places: the sort by summary collects a group's rows by itself, each once (ntsweep)
    'm3-tree': ([('run', "                if ($d < $last && is_array($r) && isset($r[PENUMBRA_GROUP_ROWID])) {\n", "                if (false) {\n"),
                 ('run', "                if ($_rid !== null) { if (isset($_once[$_rid])) continue; $_once[$_rid] = true; }\n", "")], SORTS),
    # a link column's group is its markup again / its text decoded and not held encoded (each reader decodes it again)
    'm3-linkkey': ([('run',
                     '            $val = pivot_clean_field_value(preg_replace(\'#<br\\b[^>]*>|</(?:p|div|li|tr|td|th|h[1-6])\\s*>#i\', "\\n", $val));\n'
                     "            return htmlspecialchars(trim(preg_replace('/\\s*[\\r\\n]+\\s*/', ' ', $val)), ENT_QUOTES, 'UTF-8');\n",
                     '            return $val;\n')], LINKS),   # (2026-12-26, faultfix2) setaside: a line break in the link is a space (m3-linkenc too)
    'm3-linkenc': ([('run', "            return htmlspecialchars(trim(preg_replace('/\\s*[\\r\\n]+\\s*/', ' ', $val)), ENT_QUOTES, 'UTF-8');\n", "            return trim(preg_replace('/\\s*[\\r\\n]+\\s*/', ' ', $val));\n")],
                   ['L-linkKeys', 'L-linkMail', 'L-linkPdf', 'L-linkSheets', 'L-linkBands', 'L-linkCards', 'L-linkOrder']),
    # the workbook's footer finds money in a link column's markup no more
    # (2026-12-26, faultfix2) ...and does not ask the email's money map either (penumbra_money_map, setaside): its own reading decides again
    'm3-xlcur': ([('run', "                    $colStats[$h]['isCurrency'] = true;\n", "                    $colStats[$h]['isCurrency'] = false;\n"),
                  ('run', "        $summaryTypes = penumbra_resolve_summaries($headers, penumbra_money_map($headers, $rows), null);",
                   "        $_isCurrencyMap = array();\n        foreach ($headers as $h) $_isCurrencyMap[$h] = $colStats[$h]['isCurrency'];\n"
                   "        $summaryTypes = penumbra_resolve_summaries($headers, $_isCurrencyMap, null);")], ['X-curDefault']),
}

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage_dir = opt('--stage', None)
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
if args: sys.exit('unknown arguments: ' + ' '.join(args))
root = APP if control else (stage_dir or APP)
def pick(rel):
    p = os.path.join(root, rel)
    return p if os.path.exists(p) else os.path.join(APP, rel)
cand = {'run': pick('schedule_runner.php'), 'pdf': pick(os.path.join('plugins', 'pdf_generator.php')),
        'cards': pick('penumbra_cards_email.php')}   # (2026-12-21, sumdec2) the card email's sections (L-cards)
TCPDF = os.path.join(APP, 'plugins', 'lib', 'tcpdf', 'tcpdf.php')   # live's TCPDF behind the candidate plugin
THM, SRCH, CALC = pick('themes_config.php'), pick('penumbra_search.php'), pick('penumbra_calc.php')
MAINCSS = pick(os.path.join('css', 'main.css'))
def fs(p): return p.replace('\\', '/')


def run_test(paths):
    d = tempfile.mkdtemp(prefix='pnb_sd_')
    try:
        os.makedirs(os.path.join(d, 'log'), exist_ok=True)   # the mirror's log_scheduler writes beside itself
        if os.path.exists(MAINCSS):   # the theme readers find css/main.css beside the runner (csched's run_pvtiles)
            os.makedirs(os.path.join(d, 'css'), exist_ok=True); shutil.copyfile(MAINCSS, os.path.join(d, 'css', 'main.css'))
        mir = os.path.join(d, 'mirror.php')
        e = subprocess.run([PHP, '-n', '-d', 'memory_limit=1024M', EXTRACT, fs(paths['run']), fs(mir)], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
        if not os.path.exists(mir): return [('F-mirror', False, ((e.stdout or '') + (e.stderr or ''))[-400:])]
        # mbstring as production loads it; curl because TCPDF on PHP 8 reads its constants (csched's note)
        out = subprocess.run([PHP, '-n', '-d', 'memory_limit=1024M', '-d', 'extension_dir=' + EXT, '-d', 'extension=mbstring', '-d', 'extension=curl',
                              os.path.join(HERE, 'test_sumdec.php'), fs(mir), fs(paths['pdf']), fs(TCPDF), fs(THM), fs(SRCH), fs(CALC)],
                             capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600, cwd=d)
        res = []
        for line in (out.stdout or '').splitlines():
            m = re.match(r'\s+(PASS|FAIL)\s+(\S+)\s*(.*)', line)
            if m: res.append((m.group(2), m.group(1) == 'PASS', m.group(3)))
        if not res: res.append(('F-run', False, ((out.stdout or '') + (out.stderr or ''))[-600:]))
        # (2026-12-21, sumdec2) the second file: labels, group summaries, the workbook's link footer
        out2 = subprocess.run([PHP, '-n', '-d', 'memory_limit=1024M', '-d', 'extension_dir=' + EXT, '-d', 'extension=mbstring', '-d', 'extension=curl',
                               os.path.join(HERE, 'test_sumdec2.php'), fs(mir), fs(paths['run']), fs(paths['pdf']), fs(TCPDF), fs(THM), fs(SRCH), fs(CALC), fs(paths['cards'])],
                              capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600, cwd=d)
        n0 = len(res)
        for line in (out2.stdout or '').splitlines():
            m = re.match(r'\s+(PASS|FAIL)\s+(\S+)\s*(.*)', line)
            if m: res.append((m.group(2), m.group(1) == 'PASS', m.group(3)))
        if len(res) == n0: res.append(('F-run2', False, ((out2.stdout or '') + (out2.stderr or ''))[-600:]))
        # (2026-12-23, grpbands) the third file: a band over a split level, a group of links, a link column of money
        out3 = subprocess.run([PHP, '-n', '-d', 'memory_limit=1024M', '-d', 'extension_dir=' + EXT, '-d', 'extension=mbstring', '-d', 'extension=curl',
                               os.path.join(HERE, 'test_grpbands.php'), fs(mir), fs(paths['run']), fs(paths['pdf']), fs(TCPDF), fs(THM), fs(SRCH), fs(CALC), fs(paths['cards'])],
                              capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600, cwd=d)
        n1 = len(res)
        for line in (out3.stdout or '').splitlines():
            m = re.match(r'\s+(PASS|FAIL)\s+(\S+)\s*(.*)', line)
            if m: res.append((m.group(2), m.group(1) == 'PASS', m.group(3)))
        if len(res) == n1: res.append(('F-run3', False, ((out3.stdout or '') + (out3.stderr or ''))[-600:]))
        return res
    finally:
        shutil.rmtree(d, ignore_errors=True)


def mutated(name):
    d = tempfile.mkdtemp(prefix='pnb_sdm_')
    paths = {}
    for k, p in cand.items():
        dst = os.path.join(d, k + os.path.splitext(p)[1]); shutil.copyfile(p, dst); paths[k] = dst
    for f, old, new in MUTANTS[name][0]:
        t = open(paths[f], 'rb').read().decode('utf-8', 'surrogateescape')
        nl = '\r\n' if '\r\n' in t else '\n'
        o, n = old.replace('\n', nl), new.replace('\n', nl)
        c = t.count(o)
        if c != 1:
            shutil.rmtree(d, ignore_errors=True)
            raise SystemExit("mutant '%s': anchor found %d times in %s, want 1 (needs the FIXED build): %r" % (name, c, f, old[:80]))
        open(paths[f], 'wb').write(t.replace(o, n).encode('utf-8', 'surrogateescape'))
    return d, paths


if __name__ == '__main__':
    print('under test: %s%s' % (', '.join('%s=%s' % kv for kv in cand.items()), '   (CONTROL: the live files)' if control else ''))
    if all_mutants or one_mutant:
        base = {a for a, p, _ in run_test(cand) if not p}
        if base: print('the build under test is red before any mutant: %s' % ' '.join(sorted(base)))
        ok = bad = 0
        for name in (list(MUTANTS) if all_mutants else one_mutant.split(',')):
            d, paths = mutated(name)
            try:
                red = {a for a, p, _ in run_test(paths) if not p} - base
            finally:
                shutil.rmtree(d, ignore_errors=True)
            must = set(MUTANTS[name][1])
            good = red == must
            ok += good; bad += (not good)
            print('  %s  mutant %-14s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', name, ' '.join(sorted(must)), ' '.join(sorted(red))))
        print('SUMMARY mutants ok=%d bad=%d' % (ok, bad))
        print('RESULT: GREEN' if bad == 0 and not base else 'RESULT: RED')
        sys.exit(0)
    res = run_test(cand)
    p = f = 0; failed = []; wrong = []
    for aid, passed, detail in res:
        kind = 'NEW  ' if aid in NEW else 'guard'
        print('  %s  %s %-20s %s' % ('PASS' if passed else 'FAIL', kind, aid, detail))
        if passed: p += 1
        else: f += 1; failed.append(aid)
        if control and ((aid in NEW) == passed): wrong.append(aid)
    seen = {a for a, _, _ in res}
    if control: wrong += sorted(NEW - seen)
    print('TOTAL pass=%d fail=%d   failed: %s' % (p, f, ' '.join(failed)))
    if control:
        print('CONTROL: every NEW check red and every guard green? %s' % ('yes' if not wrong else 'NO - ' + ' '.join(wrong)))
        print('RESULT: GREEN' if not wrong and res else 'RESULT: RED')
    else:
        print('RESULT: GREEN' if f == 0 and p > 0 else 'RESULT: RED')
