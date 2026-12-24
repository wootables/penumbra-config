# fsweep (2026-12-23): the reader's fixes undone one at a time - test_reader.php's FS- checks must turn red on each.
#   py -3 mutants_fsweep_reader_office.py [--app <app dir>] [--lanes N] [name ...]   (no --app: live). As mutants_reader.py:
#   each breakage on a copy of its own, a control run first.
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
T = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
PHP = [T + '/php.exe', '-n', '-d', 'extension_dir=' + T + '/ext', '-d', 'extension=mbstring', '-d', 'extension=zip', '-d', 'extension=openssl']
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
LANES = 4
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
FT = 'penumbra_filetext.php'
COPY = (FT, 'penumbra_search.php')
M = [
    # a text file with a broken byte
    ('fs-broken-byte-all-windows', r"""    return $r === null ? pnbft_cp1252($b) : $r;""", r"""    return pnbft_cp1252($b);"""),
    ('fs-mark-not-heeded', r"""    if (!$mark) {""", r"""    if (true) {"""),
    ('fs-windows-file-as-utf8', r"""    if (!$mark) {""", r"""    if (false) {"""),
    ('fs-windows-file-uncounted', r""" <= preg_match_all('/(?:' . $pair""", r""" < 0 * preg_match_all('/(?:' . $pair"""),
    ('fs-text-settled-too-soon', r"""array_slice($n, 128, 64)) * 3 <= """, r"""array_slice($n, 128, 64)) <= """),
    ('fs-text-a-byte-at-a-time', r"""        $n = count_chars($b, 0);""", r"""        $n = count_chars($b, 0); preg_replace_callback('/[\x80-\xFF]/', function ($m) { return pnbft_cp1252($m[0]); }, $b);"""),
    ('fs-halves-not-joined', r""")(*SKIP)(*F)|' . $pair . '|[\x80-\xFF]/', function""", r""")(*SKIP)(*F)|[\x80-\xFF]/', function"""),
    # JSON, XML
    ('fs-json-raw', r"""    if (strlen($s) <= 4 * 1048576 && json_validate($s, 128)) {""", r"""    if (false) {"""),
    ('fs-json-quote-lost', r"""array('"' => '', "\x01" => '"')""", r"""array('"' => '', "\x01" => '')"""),
    ('fs-json-splits-strings', r"""array('/"[^"]*+"(*SKIP)(*F)|[{}\[\],]\s*+/',""", r"""array('/[{}\[\],]\s*+/',"""),
    ('fs-json-room-for-spaces', r"""        $run->cut = !in_array($kind, array('text', 'xml', 'json'), true);""", r"""        $run->cut = true;"""),
    ('fs-xml-no-attributes', r"""pnbft_xml_plain(pnbft_text_decode($bytes), true)""", r"""pnbft_xml_plain(pnbft_text_decode($bytes))"""),
    ('fs-xml-attributes-in-a-pdf-form', r"""function pnbft_xml_plain($x, $attrs = false) {""", r"""function pnbft_xml_plain($x, $attrs = true) {"""),
    ('fs-xml-namespaces-kept', r"""\s(?!xmlns[\s:=]|xsi:|xml:)""", r"""\s"""),
    ('fs-xml-cdata-less-than', r"""preg_replace('#<(?![A-Za-z/!])#', '&lt;', substr($x, $i + 9, $j - $i - 9))""", r"""substr($x, $i + 9, $j - $i - 9)"""),
    ('fs-xml-cdata-by-a-pattern', r"""    $r = ''; $p = 0;
    while (($i = strpos($x, '<![CDATA[', $p)) !== false && ($j = strpos($x, ']]>', $i + 9)) !== false) {   // a "less than" in it starts no tag (by plain search: a pattern gives up past a million bytes)
        $r .= substr($x, $p, $i - $p) . ' ' . preg_replace('#<(?![A-Za-z/!])#', '&lt;', substr($x, $i + 9, $j - $i - 9)) . ' ';
        $p = $j + 3;
    }
    $x = str_replace(array('<![CDATA[', ']]>'), ' ', $r . substr($x, $p));
""", r"""    $r = preg_replace_callback('#<!\[CDATA\[(.*?)\]\]>#s', function ($m) { return ' ' . preg_replace('#<(?![A-Za-z/!])#', '&lt;', $m[1]) . ' '; }, $x);
    $x = str_replace(array('<![CDATA[', ']]>'), ' ', $r === null ? $x : $r);
"""),
    ('fs-xml-tag-ends-in-a-value', r"""'#<(?:[^>"\']++|"[^"]*+"|\'[^\']*+\')*+>#'""", r"""'#<[^>]*>#'"""),
    # a damaged zip part
    ('fs-zip-damage-unsaid', r"""                $run->cut = $run->torn = $short = true;
            }""", r"""                $short = true;
            }"""),
    ('fs-zip-damage-no-words', r"""                $run->cut = $run->torn = $short = true;
            }""", r"""                $run->cut = $short = true;
            }"""),
    ('fs-zip-end-missing-no-words', r"""!== ZLIB_STREAM_END))) $run->cut = $run->torn = $short = true;""", r"""!== ZLIB_STREAM_END))) $run->cut = $short = true;"""),
    ('fs-zip-checksum-no-words', r"""sprintf('%08x', $e[5])) $run->cut = $run->torn = true;""", r"""sprintf('%08x', $e[5])) $run->cut = true;"""),
    ('fs-torn-is-none', r"""        if ($stopped === '' && $run->torn) $out['why']""", r"""        if (false) $out['why']"""),
    ('fs-zip-list-short-unsaid', r"""    if ($short) $run->cut = $run->torn = true;""", r""""""),
    ('fs-zip-list-always-short', r"""    $short = $i < min($tot, 200000);""", r"""    $short = $i <= min($tot, 200000);"""),
    ('fs-ole-short-unseen', r"""        if (strlen($s) < $e['size']) $this->torn = true;""", r""""""),
    ('fs-ole-short-unsaid', r"""    if ($o->torn) $run->cut = $run->torn = true;""", r""""""),
    ('fs-ole-short-no-words', r"""    if ($o->torn) $run->cut = $run->torn = true;""", r"""    if ($o->torn) $run->cut = true;"""),
    ('fs-feed-looks-each-time', r"""$ask = strlen($buf) + max(524288, strlen($buf) >> 2);""", r"""$ask = 2097152;"""),
    ('fs-feed-step-stays', r"""$buf = (string)substr($buf, $at); $ask = 2097152; }""", r"""$buf = (string)substr($buf, $at); }"""),
    ('fs-feed-time-not-asked', r"""        if (strlen($buf) >= $ask) {
            $run->check();""", r"""        if (strlen($buf) >= $ask) {"""),
    ('fs-lift-any-number', r"""    if (substr_count($x, '<') > 300000) return $x;""", r""""""),
    ('fs-odf-old-cells-kept', r"""'loext:sender-initials', 'table:tracked-changes', 'svg:title'""", r"""'loext:sender-initials', 'svg:title'"""),
    ('fs-odf-cut-inside-the-changes', r"""array('text:tracked-changes', 'table:tracked-changes', 'office:binary-data', 'office:forms', 'text:note '""", r"""array('text:tracked-changes', 'office:binary-data', 'office:forms', 'text:note '"""),
    ('fs-odf-initials-kept', r"""'meta:creator-initials', 'loext:sender-initials',""", r"""'meta:creator-initials',"""),
    ('fs-odf-picture-name-kept', r"""'svg:title', 'svg:desc') as""", r"""'svg:desc') as"""),
    ('fs-odf-picture-words-kept', r"""'svg:title', 'svg:desc') as""", r"""'svg:title') as"""),
    ('fs-odf-list-of-parts-needed', r"""pnbft_part($run, 'pnbft_zip_get', $b, $dir, 'META-INF/manifest.xml', $run, 4194304)""", r"""pnbft_zip_get($b, $dir, 'META-INF/manifest.xml', $run, 4194304)"""),
    ('fs-xls-box-one-record', r"""while ($have < $cch && $p + 4 <= $n""", r"""while (!$chunks && $p + 4 <= $n"""),
    ('fs-xls-box-letters-not-counted', r"""intdiv(strlen($cd) - 1, (ord($cd[0]) & 1) + 1);""", r"""strlen($cd) - 1;"""),
    ('fs-json-half-a-character', r"""'/(?:\\\\u[0-9A-Fa-f]{4})+/'""", r"""'/(?:\\\\u[0-9A-Fa-f]{4})/'"""),
    ('fs-zip-spot-loses-its-step', r"""                $r = pnbft_inflate_rest($b, $start, $p - strlen($chunk), $p);""", r"""                $r = '';"""),
    ('fs-zip-end-missing-unsaid', r"""    if (!$short && ($total < $e[3] || ($ctx && inflate_get_status($ctx) !== ZLIB_STREAM_END))) $run->cut = $run->torn = $short = true;""", r"""    if (false) $run->cut = $run->torn = $short = true;"""),
    # a part damaged from its first byte
    ('fs-damaged-part-ends-the-reading', r"""    catch (Throwable $e) { $run->cut = true; $run->hurt = $e->getMessage(); return null; }""", r"""    catch (Throwable $e) { throw $e; }"""),
    ('fs-damaged-part-unsaid', r"""{ $run->cut = true; $run->hurt = $e->getMessage(); return null; }""", r"""{ $run->hurt = $e->getMessage(); return null; }"""),
    ('fs-damaged-all-of-it-empty', r"""    if ($stopped === '') $stopped = $run->hurt;""", r""""""),
    ('fs-damaged-document-by-its-header', r"""        if ($i === 0) pnbft_zip_feed(...$read); else pnbft_part(""", r"""        pnbft_part("""),
    ('fs-damaged-word-notes', r"""        if ($i === 0) pnbft_zip_feed(...$read); else pnbft_part($run, 'pnbft_zip_feed', ...$read);""", r"""        pnbft_zip_feed(...$read);"""),
    ('fs-damaged-word-chart', r"""        $x = pnbft_part($run, 'pnbft_zip_get', $b, $dir, $rel[1], $run, 16777216);""", r"""        $x = pnbft_zip_get($b, $dir, $rel[1], $run, 16777216);"""),
    ('fs-damaged-pptx-part', r"""        $x = pnbft_part($run, 'pnbft_zip_get', $b, $dir, $part, $run, 16777216);""", r"""        $x = pnbft_zip_get($b, $dir, $part, $run, 16777216);"""),
    ('fs-damaged-pptx-order', r"""    $pres = pnbft_part($run, 'pnbft_zip_get', $b,""", r"""    $pres = pnbft_zip_get($b,"""),
    ('fs-damaged-list-of-parts', r"""    $x = pnbft_part($run, 'pnbft_zip_get', $b, $dir, $relName, $run, 4194304);""", r"""    $x = pnbft_zip_get($b, $dir, $relName, $run, 4194304);"""),
    ('fs-damaged-workbook', r"""    $wb = (string)pnbft_part($run, 'pnbft_zip_get', $b,""", r"""    $wb = (string)pnbft_zip_get($b,"""),
    ('fs-damaged-styles', r"""pnbft_part($run, 'pnbft_zip_get', $b, $dir, $stPart,""", r"""pnbft_zip_get($b, $dir, $stPart,"""),
    ('fs-damaged-sheet', r"""        pnbft_part($run, 'pnbft_zip_feed', $b, $dir[$sh[1]],""", r"""        pnbft_zip_feed($b, $dir[$sh[1]],"""),
    ('fs-damaged-xlsx-comments', r"""            $cx = pnbft_part($run, 'pnbft_zip_get', $b, $dir, $name, $run, 16777216);
            if ($cx === null) continue;""", r"""            $cx = pnbft_zip_get($b, $dir, $name, $run, 16777216);
            if ($cx === null) continue;"""),
    ('fs-damaged-xlsx-thread', r"""            $cx = pnbft_part($run, 'pnbft_zip_get', $b, $dir, $name, $run, 16777216);
            if ($cx !== null)""", r"""            $cx = pnbft_zip_get($b, $dir, $name, $run, 16777216);
            if ($cx !== null)"""),
    ('fs-damaged-xlsx-chart', r"""            $dx = pnbft_part($run, 'pnbft_zip_get', $b,""", r"""            $dx = pnbft_zip_get($b,"""),
    ('fs-zip-checksum-unread', r"""$e[5] !== 0 && hash_final""", r"""false && hash_final"""),
    # Word
    ('fs-word-no-smartart', r"""        if (($rel[0] !== 'diagramData' && $rel[0] !== 'chart') || isset($done[$rel[1]])) continue;""", r"""        if ($rel[0] !== 'chart' || isset($done[$rel[1]])) continue;"""),
    ('fs-word-no-chart', r"""        if (($rel[0] !== 'diagramData' && $rel[0] !== 'chart') || isset($done[$rel[1]])) continue;""", r"""        if ($rel[0] !== 'diagramData' || isset($done[$rel[1]])) continue;"""),
    ('fs-chart-names-lost', r"""    return $out . "\n" . pnbft_xml_dec(implode("\n", array_keys($names)));""", r"""    return $out;"""),
    ('fs-chart-names-by-a-pattern', r"""    foreach (array_merge(pnbft_inner($x, $c . 'strCache'), pnbft_inner($x, $c . 'multiLvlStrCache')) as $y) {""", r"""    preg_match_all('#<' . $q . '((?:multiLvlS|s)trCache)\b[^>]*>(.*?)</' . $q . '\1>#s', $x, $m);
    foreach (isset($m[2]) ? $m[2] : array() as $y) {"""),
    ('fs-no-equations', r"""    if (strpos($x, 'Math') === false) return $x;""", r"""    return $x;"""),
    ('fs-word-tab-with-a-space', r"""'(tab|cr|noBreakHyphen)\s+/>#'""", r"""'(none)\s+/>#'"""),
    ('fs-word-ptab-unseen', r"""strpos($x, 'To=') !== false""", r"""false"""),
    ('fs-word-no-ptab', r"""'ptab\b[^>]*>#'""", r"""'none\b[^>]*>#'"""),
    ('fs-word-box-in-the-sentence', r"""    if (strpos($x, 'Content') !== false) $x = pnbft_lift($x, array($w . 'txbxContent'), array($w . 'p'));""", r""""""),
    ('fs-lift-loses-the-box', r"""$out .= substr($x, $p, $end - $p) . $held; $held = ''; $p = $end;""", r"""$out .= substr($x, $p, $end - $p); $held = ''; $p = $end;"""),
    # PowerPoint
    ('fs-pptx-no-older-comments', r"""        if ($type === 'comments') {""", r"""        if (false) {"""),
    ('fs-pptx-no-chart', r""" || $rel[0] === 'comments' || $rel[0] === 'chart') $one(""", r""" || $rel[0] === 'comments') $one("""),
    ('fs-pptx-order-double-quotes-only', r""":id\s*=\s*["\']([^"\']+)["\']#', $pres""", r""":id\s*=\s*"([^"]+)"#', $pres"""),
    ('fs-pptx-number-double-quotes-only', r"""["\']slidenum["\']""", r""""slidenum""" + '"'),
    ('fs-ppt-no-comments', r"""unpack('v', substr($doc, $q + 2, 2))[1] === 0x2EE0) $walk""", r"""false) $walk"""),
    ('fs-ppt-all-tag-data', r"""unpack('v', substr($doc, $q + 2, 2))[1] === 0x2EE0) $walk($q, $e, $depth + 1, false)""", r"""true) $walk($q, $e, $depth + 1, true)"""),
    # Excel
    ('fs-xlsx-comments-one-place', r"""'#^xl/comments(?:/[^/]+|[^/]*)\.xml$#'""", r"""'#^xl/comments[^/]*\.xml$#'"""),
    ('fs-xlsx-no-charts', r"""'#^xl/(?:drawings/drawing|charts/chart|diagrams/data)\d*\.xml$#'""", r"""'#^xl/drawings/drawing\d*\.xml$#'"""),
    ('fs-xlsx-no-page-header', r"""        $run->add(implode("\n", array_keys($hf)) . "\n\n");""", r"""        $run->add("\n\n");"""),
    ('fs-header-codes-kept', r"""    return $r === null ? '' : trim($r);
}""", r"""    return $s;
}"""),
    ('fs-xls-no-page-header', r"""            case 0x0014: case 0x0015: """, r"""            case 0x7014: case 0x7015: """),
    ('fs-xlsx-empty-string-uncounted', r"""            if ($r !== null) $piece = $r;
            $piece = str_replace(""", r"""            $piece = str_replace("""),
    ('fs-xlsx-type-double-quotes-only', r"""preg_match('/\bt\s*=\s*["\'](\w+)["\']/', $a, $tm)""", r"""preg_match('/\bt\s*=\s*"(\w+)"/', $a, $tm)"""),
    ('fs-xlsx-style-double-quotes-only', r"""preg_match('/\bs\s*=\s*["\'](\d+)["\']/', $a, $sm)""", r"""preg_match('/\bs\s*=\s*"(\d+)"/', $a, $sm)"""),
    ('fs-xlsx-sheets-double-quotes-only', r""":id\s*=\s*["\']([^"\']+)["\']#', $a""", r""":id\s*=\s*"([^"]+)"#', $a"""),
    ('fs-xlsx-1904-double-quotes-only', r"""["\'](?:1|true)["\']""", r""""(?:1|true)""" + '"'),
    ('fs-xlsx-formats-by-a-pattern', r"""($cx = pnbft_inner($st, $sp . 'cellXfs')) && """, r"""preg_match('#<' . $qs . 'cellXfs\b[^>]*>(.*?)</' . $qs . 'cellXfs>#s', $st, $cx) && """),
    ('fs-excel-blank-date-as-a-day', r"""        if ($f < 1 && !$d1904 && !empty($plan['day'])) return '';""", r""""""),
    ('fs-excel-1904-first-day-lost', r"""        if ($f < 1 && !$d1904 && """, r"""        if ($f < 1 && """),
    ('fs-excel-midnight-lost', r"""        if ($f < 1 && !$d1904 && !empty($plan['day'])) return '';""", r"""        if ($f < 1 && !$d1904) return '';"""),
    ('fs-xls-spelling-on-the-row-before', r"""    if ($raw === '') return array($shown, '');""", r""""""),
    ('fs-excel-raw-only', r"""    return array($raw, $shown !== '' && strpos($raw, $shown) === false ? $shown : '');""", r"""    return array($raw, '');"""),
    ('fs-excel-shown-only', r"""    return array($raw, $shown !== '' && strpos($raw, $shown) === false ? $shown : '');""", r"""    return array($shown !== '' ? $shown : $raw, '');"""),
    ('fs-excel-twice-the-same', r"""$shown !== '' && strpos($raw, $shown) === false ? $shown : ''""", r"""$shown"""),
    ('fs-excel-hours-as-a-day', r"""    if ($f['date'] && isset($f['plan']['count']) && $shown !== '') return array($shown, '');""", r"""    if (false) return array($shown, '');"""),
    ('fs-excel-negative-as-positive', r"""    $p = $f < 0 && $n > 1 ? $s[1] : """, r"""    $p = """),
    ('fs-excel-foreign-months', r"""                if (isset($x[2]) && $x[2] !== '' && !in_array(""", r"""                if (false && !in_array("""),
    ('fs-excel-second-spelling-counts', r"""    if ($run->extra > 0 && pnbft_len($body) > $max) $body = pnbft_clean(pnbft_xl_fit($text, $max));""", r""""""),
    ('fs-xls-spelling-on-the-next-row', r"""        $cell($r, $v);   // (a new row ends the one before, its second spellings with it)
        if ($y !== '') $tail[$y] = true;""", r"""        if ($y !== '') $tail[$y] = true;
        $cell($r, $v);"""),
    ('fs-number-shortcut-wrong', r"""substr($v, -1) > '0' && strcspn($v, 'eE') === strlen($v)) return $v;""", r"""substr($v, -1) > '0') return (string)(int)$v;"""),
    # OpenDocument
    ('fs-odt-note-in-the-sentence', r"""array('text:note', 'office:annotation', 'draw:text-box', 'draw:custom-shape'), array(""", r"""array('none:none'), array("""),
    ('fs-odt-shape-in-the-sentence', r"""'draw:text-box', 'draw:custom-shape'), array(""", r"""'draw:text-box'), array("""),
    ('fs-odt-cut-inside-a-shape', r"""'draw:text-box', 'draw:custom-shape') as $tag)""", r"""'draw:text-box') as $tag)"""),
    ('fs-ods-name-double-quotes-only', r"""(?:"([^"]*)"|\'([^\']*)\')[^>]*>#')""", r""""([^"]*)"()[^>]*>#')"""),
    ('fs-odt-note-number-kept', r"""array('text:note-citation', 'text:tracked-changes',""", r"""array('text:tracked-changes',"""),
    ('fs-odt-cut-inside-a-note', r"""'office:forms', 'text:note ', 'office:annotation ', 'draw:text-box', 'draw:custom-shape') as $tag) {""", r"""'office:forms') as $tag) {"""),
    ('fs-word-cut-inside-a-box', r"""            return $p !== false && pnbft_inside($buf, $p, $w . 'txbxContent') ? false : $p;""", r"""            return $p;"""),
    ('fs-closed-in-itself-is-open', r"""    return $open > 0 && $open > preg_match_all(""", r"""    return $open > 0 && $open > 0 * preg_match_all("""),
    # what a search looks for
    ('fs-terms-one-letter-dropped', r"""        if ($t === '' || isset($out[$t]) || isset($over[$t])) continue;""", r"""        if (pnbft_len($t) < 2 || isset($out[$t]) || isset($over[$t])) continue;"""),
    ('fs-terms-sign-stripped', r"""            if ($u !== null && pnbft_len($u) === 1) $u = """, r"""            if (false) $u = """),
    ('fs-terms-dash-looked-for', r"""        if (!preg_match('/[\p{L}\p{N}]/u', $t)) $signs[$t] = true;
        elseif""", r"""        if"""),
    ('fs-terms-sign-alone-lost', r"""    if (!$out) $out = array_slice($signs, 0, 12, true);""", r""""""),
    ('fs-terms-left-unsaid', r"""    $left = array_values($over);""", r"""    $left = array();"""),
    ('fs-terms-too-long-unsaid', r"""    if ($long) $left[] = "\u{2026}";""", r""""""),
    ('fs-terms-200-of-the-query', r"""    $long = pnbft_len($q) > 2000;
    if ($long) $q = pnbft_cut($q, 2000);""", r"""    $long = false;
    $q = pnbft_cut($q, 200);"""),
    ('fs-terms-inside-words', r"""[\p{P}\p{S}]*$/u', $x) === 1;""", r"""[\p{P}\p{S}]*$/u', $x) === 2;"""),
    ('fs-snippet-marks-letters', r"""            if ($edge[0] && ($cp > 0 ? """, r"""            if (false && ($cp > 0 ? """),
]
def judge(d):
    try:
        r = subprocess.run(PHP + [os.path.join(HERE, 'test_reader.php'), d], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=600)
        out = r.stdout + r.stderr
    except subprocess.TimeoutExpired:
        return 'TIMEOUT', ['timeout'], ''
    t = re.search(r'PASS: (\d+)\s+FAIL: (\d+)', out)
    return t, [l.split()[1] for l in out.splitlines() if l.startswith('FAIL ')], out
def copy_app():
    d = tempfile.mkdtemp(prefix='pnbrdm_')
    for f in COPY:
        if os.path.isfile(os.path.join(APP, f)): shutil.copyfile(os.path.join(APP, f), os.path.join(d, f))
    return d
def run(m):
    name, pairs = m[0], (m[1] if len(m) == 2 else [(m[1], m[2])])   # one breakage, or a few that only together take a thing away
    d = copy_app()
    try:
        p = os.path.join(d, FT)
        b = open(p, 'rb').read()
        crlf = b.count(b'\r\n') > b.count(b'\n') // 2
        for old, new in pairs:
            o, n = (old.replace('\n', '\r\n'), new.replace('\n', '\r\n')) if crlf else (old, new)
            ob, nb = o.encode('utf-8'), n.encode('utf-8')
            c = b.count(ob)
            if c != 1: return name, 'ANCHOR %d' % c, ''
            b = b.replace(ob, nb)
        open(p, 'wb').write(b)
        t, fails, out = judge(d)
        if t == 'TIMEOUT': return name, 'KILLED', 'timeout'
        if not t: return name, 'KILLED', 'no total: ' + ' '.join(out.strip().splitlines()[-2:])[:160]   # a fatal error is red too
        return name, ('KILLED' if int(t.group(2)) > 0 else 'SURVIVED'), ' '.join(fails[:6])
    finally:
        shutil.rmtree(d, ignore_errors=True)
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    d = copy_app()
    try: t, fails, out = judge(d)
    finally: shutil.rmtree(d, ignore_errors=True)
    if not t or t == 'TIMEOUT' or int(t.group(2)) != 0:
        print('CONTROL is not GREEN: ' + (' '.join(fails[:8]) if t and t != 'TIMEOUT' else out[-300:]) + ' - nothing judged', flush=True)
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
