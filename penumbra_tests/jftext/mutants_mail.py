# jftext, emails (2026-12-25, jfkinds): single-point breakages of the email part of penumbra_filetext.php (.eml and Outlook's .msg); each must turn
# "test_reader.php <app> mail" red.   py -3 mutants_mail.py [--app <app dir>] [--lanes N] [--anchors] [name ...]   (no --app: live)
# As mutants_reader.py: the reader and penumbra_search.php are copied into a folder of their own per breakage; a control run (none) goes first and must be GREEN.
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
T = os.environ.get('JFT_PHP') or '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'   # JFT_PHP: a PHP folder on this PC, many times faster to start
PHP = [T + '/php.exe', '-n', '-d', 'extension_dir=' + T + '/ext', '-d', 'extension=mbstring', '-d', 'extension=zip', '-d', 'extension=openssl']
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
LANES = 3
if '--lanes' in args:
    i = args.index('--lanes'); LANES = int(args[i + 1]); del args[i:i + 2]
FT = 'penumbra_filetext.php'
COPY = (FT, 'penumbra_search.php')
M = [
    # what it is, character sets
    ('kind-after-the-pdf', "    if ($mime === 'message/rfc822' || ($ext === 'eml' && $mime === '')) return 'mail';   // (jfkinds) first: what is attached may stand near its start\n    if (strpos(substr($b, 0, 1024), '%PDF-') !== false) return 'pdf';\n",
        "    if (strpos(substr($b, 0, 1024), '%PDF-') !== false) return 'pdf';\n    if ($mime === 'message/rfc822' || ($ext === 'eml' && $mime === '')) return 'mail';\n"),
    ('kind-any-eml-name', "($ext === 'eml' && $mime === '')", "false"),
    ('set-language-kept', "preg_replace('/\\*.*$/s', '', (string)$cs)", "(string)$cs"),
    ('set-latin1-as-it-says', "'iso-8859-1' => 'windows-1252', ", ""),
    ('set-gb2312-as-it-says', "'gb2312' => 'gb18030', ", ""),
    ('set-mb-not-asked', "    if (isset($mb[$cs])) return (string)mb_convert_encoding($s, 'UTF-8', $cs);\n", ""),
    ('set-iconv-not-asked', "function_exists('iconv') && preg_match(", "false && preg_match("),
    ('set-unknown-is-nothing', "    return $r === false || $r === '' ? pnbft_text_decode($s) : $r;\n}\n/** The character set a Windows", "    return (string)$r;\n}\n/** The character set a Windows"),
    ('page-number-1250s', "    if ($cp >= 1250 && $cp <= 1258) return 'windows-' . $cp;\n", ""),
    ('page-number-iso', "    if ($cp > 28590 && $cp <= 28606) return 'iso-8859-' . ($cp - 28590);\n", ""),
    ('page-number-koi8', "20866 => 'koi8-r', ", ""),
    # a page
    ('html-lines', "        if (isset($line[$name])) $out .= \"\\n\";\n        elseif", "        if"),
    ('html-cells', "        elseif (isset($cell[$name])) $out .= \"\\t\";\n", ""),
    ('html-style-shown', "$drop = array('style' => 1, ", "$drop = array("),
    ('html-script-shown', "'script' => 1, 'title'", "'title'"),
    ('html-title-shown', "'title' => 1, 'xml'", "'xml'"),
    ('html-xml-shown', ", 'xml' => 1);", ");"),
    ('html-comment-shown', "substr($h, $i, 4) === '<!--' && !isset($none['--'])", "false"),
    ('html-less-than', "$tag = $c !== '' && ($c === '/' || $c === '!' || $c === '?' || ctype_alpha($c));", "$tag = $c !== '';"),
    ('html-end-in-quotes', "                if ($z < $n && $h[$z] === $h[$q]) { $q = $z + 1; continue; }\n", ""),
    ('html-quote-past-a-tag', "strcspn($h, '<' . $h[$q], $q + 1)", "strcspn($h, $h[$q], $q + 1)"),
    ('html-any-quote', "if (substr(rtrim(substr($h, max($i, $q - 8), min(8, $q - $i))), -1) === '=') {", "if (true) {"),
    ('html-entities', "    return html_entity_decode($out, ENT_QUOTES | ENT_HTML5, 'UTF-8');\n}\n\n/** Of a mail written twice", "    return $out;\n}\n\n/** Of a mail written twice"),
    ('html-style-open-eats-all', "else $none[$name] = true; }\n    }\n", "else $p = $n; }\n    }\n"),
    ('html-closed-in-itself', " && $h[$q - 1] !== '/' && !isset($none[$name])", " && !isset($none[$name])"),
    ('html-looked-for-again', "else $none[$name] = true; }\n    }\n", "}\n    }\n"),
    # written twice; dates; pictures of its own
    ('pick-plain', "    return $n($plain) * 2 < $n($html) ? $html : $plain;\n", "    return $plain;\n"),
    ('pick-page', "    return $n($plain) * 2 < $n($html) ? $html : $plain;\n", "    return $html;\n"),
    ('date-remark', "trim(preg_replace('/\\([^()]*\\)/', ' ', (string)$t))", "(string)$t"),
    ('date-not-on-paper', " . ' (' . date('n/j/Y', $u) . ')';", ";"),
    ('own-pictures-listed', "trim((string)$name)) === 1; }", "trim((string)$name)) === 2; }"),
    # headers
    ('head-folded', "explode(\"\\n\", preg_replace('/\\r?\\n[ \\t]+/', ' ', $h))", "explode(\"\\n\", $h)"),
    ('head-none', "    if (preg_match('/\\A\\r?\\n/', $b, $m)) { $at = strlen($m[0]); return $out; }\n", ""),
    ('head-crlf', "$y = strpos($b, \"\\n\\r\\n\");", "$y = false;"),
    ('head-lf', "$x = strpos($b, \"\\n\\n\"); $y", "$x = false; $y"),
    ('head-later-end', "($y === false ? $x : min($x, $y))", "($y === false ? $x : $y)"),
    ('words-raw', "    if (!preg_match('//u', $v)) $v = pnbft_text_decode($v);\n", ""),
    ('words-one-by-one', "'/' . $one . '(?:\\s*' . str_replace('(', '(?:', $one) . ')*/'", "'/' . $one . '/'"),
    ('words-underscore', "strtr($x[3], '_', ' ')", "$x[3]"),
    ('words-first-set', "            if ($cs !== null && strcasecmp($cs, $x[1]) !== 0) { $out .= pnbft_charset($raw, $cs); $raw = ''; }\n", ""),
    ('words-base64', "strtolower($x[2]) === 'b' ?", "$x[2] === 'b' ?"),
    ('value-escaped', "preg_replace('/\\\\\\\\(.)/s', '$1', $x[2])", "$x[2]"),
    ('value-pieces-as-they-come', "        ksort($list); $cs", "        $cs"),
    ('value-all-decoded', "$raw .= $x[1] ? rawurldecode($x[0]) : $x[0];", "$raw .= rawurldecode($x[0]);"),
    ('value-set', "{ $cs = $k[1]; $x[0] = $k[2]; }", "{ $x[0] = $k[2]; }"),
    ('value-words', "$out[$n] = pnbft_mail_words($val);", "$out[$n] = $val;"),
    # parts
    ('split-in-a-line', "        if ($i > $from && $b[$i - 1] !== \"\\n\") continue;\n", ""),
    ('split-longer-boundary', "        if (!$last && trim(substr($b, $p, min(256, $eol - $p))) !== '') continue;", "        if (false) continue;"),
    ('split-past-the-last', "        if ($last) { $whole = true; break; }\n", "        if ($last) { $whole = true; continue; }\n"),
    ('split-to-the-end-of-all', "    if (($n - $p) * 2 < strlen($b)) {", "    if (false) {"),
    ('cut-off-unsaid', "        if (!$whole) $run->cut = $run->torn = true;   // cut off before its end\n", ""),
    ('cut-off-inside-unsaid', "            if ($one->cut) $run->cut = true;\n", ""),
    ('bytes-base64', "return $enc === 'base64' ? (string)base64_decode($s) : (", "return ("),
    ('bytes-quoted', "$enc === 'quoted-printable' ? quoted_printable_decode(str_replace(\"\\0\", '', $s)) : $s", "$s"),
    ('bytes-zero', "quoted_printable_decode(str_replace(\"\\0\", '', $s))", "quoted_printable_decode($s)"),
    ('bytes-as-written', "    $enc = strtolower(trim((string)$enc));\n    return $enc === 'base64'", "    $enc = (string)$enc;\n    return $enc === 'base64'"),
    ('mail-mark', "    if (strncmp($b, \"\\xEF\\xBB\\xBF\", 3) === 0) $b = substr($b, 3);\n    if (strpos(substr($b, 0, 65536)", "    if (strpos(substr($b, 0, 65536)"),
    ('mail-cr', "    if (strpos(substr($b, 0, 65536), \"\\n\") === false) $b = strtr($b, \"\\r\", \"\\n\");\n", ""),
    ('mail-sender', "'from', 'sender', 'to'", "'from', 'to'"),
    ('mail-hidden-copy', "'cc', 'bcc') as $k", "'cc') as $k"),
    ('mail-said-twice', "    $run->add(implode(\"\\n\", array_unique(array_filter($top, 'strlen'))) . \"\\n\\n\");\n    $names = array();", "    $run->add(implode(\"\\n\", array_filter($top, 'strlen')) . \"\\n\\n\");\n    $names = array();"),
    ('mail-files-unnamed', "    if ($names) $run->add(\"\\n\\n\" . implode(\"\\n\", array_keys($names)) . \"\\n\\n\");\n", ""),
    ('part-no-end', "    if ($depth >= PNBFT_MAIL_DEPTH) { $run->cut = true; return; }\n    if (strpos($type", "    if (strpos($type"),
    ('part-encrypted', "        if ($type === 'multipart/encrypted') { $run->cut = true; $run->hurt = 'mail: its text is encrypted'; return; }\n", ""),
    ('part-no-boundary', "        if (!$parts) { $run->add(pnbft_mail_text(substr($b, $at, $end - $at), $enc, '', false, $run)); return; }", "        if (!$parts) return;"),
    ('part-digest', "$given = $type === 'multipart/digest' ? 'message/rfc822' : 'text/plain';", "$given = 'text/plain';"),
    ('part-both-ways', "        if ($type !== 'multipart/alternative') {", "        if (true) {"),
    ('part-other-ways', "$run->add(pnbft_mail_pick($as[0], $as[1]) ?: $as[2]);", "$run->add(pnbft_mail_pick($as[0], $as[1]));"),
    ('part-mail-as-text', "    if ($type === 'message/rfc822' || $type === 'message/global') {", "    if (false) {"),
    ('part-mail-unnamed', "        if ($name !== '') $names[$name] = true;\n        pnbft_part(", "        pnbft_part("),
    ('part-smime', "    if (strpos($type, 'pkcs7-mime') !== false) { $run->cut = true; $run->hurt = 'mail: its text is encrypted or signed'; return; }\n", ""),
    ('part-signature', "    if (strpos($type, '-signature') !== false) return;   // a signature is no file a person attached\n", ""),
    ('part-attached-read', "    if ($disp === 'attachment' || !$text", "    if (!$text"),
    ('part-named-data-read', " || ($name !== '' && $disp !== 'inline' && $type !== 'text/plain' && $type !== 'text/html')) {", ") {"),
    ('part-own-picture', "        if ($name !== '' && !pnbft_mail_inner_pic($name)) $names[$name] = true;\n        return;\n    }\n    if ($name", "        if ($name !== '') $names[$name] = true;\n        return;\n    }\n    if ($name"),
    ('part-text-unnamed', "    if ($name !== '') $names[$name] = true;\n    $run->add(pnbft_mail_text(", "    $run->add(pnbft_mail_text("),
    ('page-own-set', "    if ($cs === '' && preg_match('/<meta", "    if (false && preg_match('/<meta"),
    # Outlook's
    ('msg-behind', "$who($str($kids, 0x0042), $str($kids, 0x5D02) ?: $str($kids, 0x0065))", "''"),
    ('msg-inner-address', "$a = strpos($a, '@') !== false ? trim($a) : '';", "$a = trim($a);"),
    ('msg-smtp-address', "$str($k, 0x39FE) ?: $str($k, 0x3003)", "$str($k, 0x3003)"),
    ('msg-people-of-the-line', "implode('; ', $to[$t]) : $str($kids, $id); }", "implode('; ', $to[$t]) : ''; }"),
    ('msg-copy-as-to', "$to[isset($to[$t]) ? $t : 1][$name] = $w;", "$to[2][$name] = $w;"),
    ('msg-received', "foreach (array(0x0039, 0x0E06) as $id) {", "foreach (array(0x0039) as $id) {"),
    ('msg-both-dates', "$top[] = pnbft_mail_date($u); break; }", "$top[] = pnbft_mail_date($u); }"),
    ('msg-1601', " - 11644473600 : 0;", " : 0;"),
    ('msg-page-set', "pnbft_cp_charset($long(0x3FDE)), true, $run)", "'', true, $run)"),
    ('msg-page-in-unicode', " : pnbft_html_text(pnbft_scrub($str($kids, 0x1013)), $run);", " : '';"),
    ('msg-text-set', "$long(0x3FFD) ?: ($long(0x3FDE) ?: 1252)", "1252"),
    ('msg-text-set-2', "$long(0x3FFD) ?: ($long(0x3FDE) ?: 1252)", "$long(0x3FFD) ?: 1252"),
    ('msg-rich', "    if (trim($text) === '' && isset($kids['__substg1.0_10090102'])) $text", "    if (false) $text"),
    ('msg-rich-always', "    if (trim($text) === '' && isset($kids['__substg1.0_10090102'])) $text", "    if (isset($kids['__substg1.0_10090102'])) $text"),
    ('msg-hidden-file', " && !(isset($f[0x7FFE]) && $f[0x7FFE][1][0] !== \"\\0\")", ""),
    ('msg-own-picture', "if ($n !== '' && !pnbft_mail_inner_pic($n)", "if ($n !== ''"),
    ('msg-short-name', "trim($str($k, 0x3707) ?: ($str($k, 0x3704) ?: $str($k, 0x3001)))", "trim($str($k, 0x3704))"),
    ('msg-mail-inside', "{ $mails[] = $in; continue; }", "{ continue; }"),
    ('msg-inside-shift', "$at === 0 ? 32 : 24", "32"),
    ('msg-signed', "        if ($secret && isset($k['__substg1.0_37010102'])) {", "        if (false) {"),
    ('msg-secret-unsaid', "    if ($secret) { $run->cut = true; $run->hurt = 'mail: its text is encrypted'; }\n", ""),
    ('msg-list-cut-unsaid', "    if ($o->short) $o->torn = true;", "    if (false) $o->torn = true;"),
    ('msg-list-end', "$this->short = $this->end !== 0xFFFFFFFE || strlen($dir) % $this->ss !== 0;", "$this->short = $this->end !== 0xFFFFFFFE;"),
    ('msg-table-cut', "$s = isset($tbl[$s]) ? $tbl[$s] : 0xFFFFFFFF;", "$s = isset($tbl[$s]) ? $tbl[$s] : 0xFFFFFFFE;"),
    ('msg-ansi', "    return isset($kids[$k . '001e']) ? pnbft_charset((string)$o->read($kids[$k . '001e']), $cs) : '';", "    return '';"),
    # rich text
    ('rtf-unpacked', "    if ($h['type'] === 0x414C454D) return substr($s, 16, $h['raw']);\n", ""),
    ('rtf-first-words', "'{\\rtf1\\ansi\\mac\\deff0\\deftab720{\\fonttbl;}", "'{\\rtf1\\ansi\\deff0\\deftab720{\\fonttbl;}"),
    ('rtf-end-mark', "                if ($f === $w) break 2;   // it points at itself: the end\n", ""),
    ('rtf-page', "$html = preg_match('/\\\\\\\\fromhtml1\\b/', substr($r, 0, 1024)) === 1;", "$html = false;"),
    ('rtf-only-parts', "{ $flush(); $g['rtf'] = $v !== 0; continue; }", "{ continue; }"),
    ('rtf-font-set', "$font[(int)$x[1]] = $cs[(int)$x[2]];", "$font[(int)$x[1]] = 1252;"),
    ('rtf-stand-in', "$u = $v & 0xFFFF; $eat = $g['uc'];", "$u = $v & 0xFFFF; $eat = 0;"),
    ('rtf-pair', "{ $hi = $u; continue; }", "{ $u = 0xFFFD; }"),
    ('rtf-lists-shown', "explode(' ', 'fonttbl colortbl", "explode(' ', 'colortbl"),
    ('rtf-star-shown', "if ($fresh && ($star || isset($skip[$w]))) {", "if ($fresh && isset($skip[$w])) {"),
    ('rtf-par', "if ($w === 'par' || ", "if ("),
    ('rtf-tab', "elseif ($w === 'tab' || $w === 'cell') $buf .= \"\\t\";", "elseif ($w === 'cell') $buf .= \"\\t\";"),
    ('rtf-letters-in-hex', "elseif ($shown) $buf .= chr(hexdec($m[3]));", "elseif ($shown) $buf .= '?';"),
    ('rtf-braces', "            if ($shown) $buf .= $m[4] === '~'", "            if (false) $buf .= $m[4] === '~'"),
    ('rtf-marks-as-tags', "$out .= $html && !$g['tag'] ? htmlspecialchars($s, ENT_NOQUOTES | ENT_SUBSTITUTE, 'UTF-8') : $s; };", "$out .= $s; };"),
]
def copy_app():
    d = tempfile.mkdtemp(prefix='jftmail_')
    for f in COPY: shutil.copyfile(os.path.join(APP, f), os.path.join(d, f))
    return d
def judge(d):
    try: p = subprocess.run(PHP + [os.path.join(HERE, 'test_reader.php'), d, 'mail'], capture_output=True, text=True, encoding='utf-8', errors='replace', timeout=240)
    except subprocess.TimeoutExpired: return 'TIMEOUT', [], ''
    out = p.stdout + p.stderr
    return re.search(r'^PASS: (\d+)   FAIL: (\d+)\nRESULT: (?:GREEN|RED)$', out, re.M), re.findall(r'^FAIL (\S+)', out, re.M), out
def run(m):
    name, old, new = m; d = copy_app()
    try:
        p = os.path.join(d, FT); b = open(p, 'rb').read(); c = b.count(old.encode('utf-8'))
        if c != 1: return name, 'ANCHOR %d' % c, ''
        if '--anchors' in sys.argv: return name, 'KILLED', 'anchor ok'
        open(p, 'wb').write(b.replace(old.encode('utf-8'), new.encode('utf-8')))
        t, fails, out = judge(d)
        if t == 'TIMEOUT': return name, 'KILLED', 'timeout'
        if not t: return name, 'KILLED' if 'Fatal error' in out else 'BROKEN', 'no total: ' + ' '.join(out.strip().splitlines()[-2:])[:200]   # (a parse error is a mistake of this list)
        return name, ('KILLED' if int(t.group(2)) > 0 else 'SURVIVED'), ' '.join(fails[:5])
    finally:
        shutil.rmtree(d, ignore_errors=True)
if __name__ == '__main__':
    print('app: ' + APP, flush=True)
    only = [a for a in args if not a.startswith('--')]
    if '--anchors' not in args:
        d = copy_app()
        try: t, fails, out = judge(d)
        finally: shutil.rmtree(d, ignore_errors=True)
        if not t or t == 'TIMEOUT' or int(t.group(2)) != 0:
            print('CONTROL is not GREEN: ' + (' '.join(fails[:8]) if t and t != 'TIMEOUT' else out[-300:]) + ' - nothing judged', flush=True); sys.exit(2)
        print('control GREEN (%s checks)' % t.group(1), flush=True)
    todo = [m for m in M if not only or m[0] in only]
    with cf.ThreadPoolExecutor(LANES) as ex: res = list(ex.map(run, todo))
    k = 0
    for name, v, why in res:
        k += v == 'KILLED'
        if v != 'KILLED' or '--quiet' not in args: print('%-28s %-9s %s' % (name, v, why))
    print('killed %d of %d' % (k, len(todo)))
    sys.exit(0 if k == len(todo) else 1)
