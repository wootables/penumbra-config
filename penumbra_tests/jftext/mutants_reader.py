# jftext reader mutants (2026-12-19): single-point breakages of penumbra_filetext.php; each must turn test_reader.php red.
#   py -3 mutants_reader.py [--app <app dir>] [--lanes N] [name ...]   (no --app: live). The reader and penumbra_search.php
#   (its accent table) are copied from the app into a folder of their own per mutant. A control run (no mutant) goes first:
#   it must be GREEN, or nothing is judged.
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
    # the entry point: limits, states, kinds
    ('r-max-ignored', r"""    $max = isset($opt['max']) ? max(100, (int)$opt['max']) : PNBFT_MAX_CHARS;""", r"""    $max = PNBFT_MAX_CHARS;"""),
    ('r-later-never', r"""        if (!$partial) { $out['state'] = 'later'; $out['why'] = $e->getMessage(); return $out; }""" + "\n", ""),
    ('r-images-read', r"""    if ($kind === 'image' || $kind === '') { $out['state'] = 'skip'; return $out; }""", r"""    if ($kind === '') { $out['state'] = 'skip'; return $out; }"""),
    ('r-one-letter-words', r"""if (!preg_match('/(?:[^\p{L}\p{N}]*+[\p{L}\p{N}]){3}/u', $body))""", r"""if (!preg_match('/(?:[^\p{L}\p{N}]*+[\p{L}\p{N}]){1}/u', $body))"""),
    ('r-cut-mid-word', r"""    if ($sp > 0 && strlen($t) - $sp < 400) $t = substr($t, 0, $sp);""" + "\n", ""),
    ('r-kind-by-name-only', r"""    if (strpos(substr($b, 0, 1024), '%PDF-') !== false) return 'pdf';""" + "\n", ""),
    ('r-json-as-text', r"""        elseif ($kind === 'json') $run->add(pnbft_json_text(pnbft_text_decode($bytes)));""", r"""        elseif ($kind === 'json') $run->add(pnbft_text_decode($bytes));"""),
    ('r-xml-as-text', r"""        elseif ($kind === 'xml') $run->add(pnbft_xml_plain(pnbft_text_decode($bytes)));""", r"""        elseif ($kind === 'xml') $run->add(pnbft_text_decode($bytes));"""),
    ('r-no-time-limit', r"""            if (microtime(true) > $this->until) throw new PnbFtStop('time');""" + "\n", ""),
    # text: encodings, cleaning
    ('r-utf16be-unseen', r"""            if ($ev > $n * 0.2 && $od < $n * 0.02) return pnbft_utf16($b, 'UTF-16BE');""" + "\n", ""),
    ('r-no-cp1252', "    if (preg_match('//u', $b)) return $b;\n    return pnbft_cp1252($b);", "    return $b;"),
    ('r-zero-width-kept', r"""        '/[\x{00AD}\x{200B}-\x{200D}\x{2060}\x{FEFF}\x{0300}-\x{036F}]/u',""", r"""        '/[\x{FEFF}]/u',"""),
    ('r-ligature-kept', r""""\u{FB01}" => 'fi', """, ""),
    ('r-controls-kept', r"""    $s = preg_replace('/[\x00-\x08\x0E-\x1D\x1F\x7F]/', '', $s);""" + "\n", ""),
    # (pnbft_fold_char's one-character, same-width guard on penumbra_fold is not broken here: a scan of every character up to
    # U+2FFFF on 2026-12-19 found none that penumbra_search.php's table folds to several characters or to another width, so
    # taking it away changes nothing today; it guards a later table.)
    # Office: Word, PowerPoint, Excel, passwords, the part limit
    # (Dropping delText / instrText from the list changes nothing: only w:t is read. moveFrom and mc:Fallback hold w:t.)
    ('r-docx-moved-away-kept', r"""$w . 'moveFrom', """, ""),
    ('r-docx-text-box-twice', r"""    foreach (array($mc . 'Fallback', $w . 'delText',""", r"""    foreach (array($w . 'delText',"""),
    ('r-pptx-no-notes', r"""            if ($rel[0] === 'notesSlide' || $rel[0] === 'diagramData' || $rel[0] === 'comments') $one($rel[1]);""",
                        r"""            if ($rel[0] === 'diagramData' || $rel[0] === 'comments') $one($rel[1]);"""),
    ('r-pptx-part-order', r"""    if ($pres !== null && preg_match_all('#<(?:\w+:)?sldId\b""", r"""    if (false && preg_match_all('#<(?:\w+:)?sldId\b"""),
    ('r-xlsx-no-shared-strings', "    if ($ssPart !== '') {\n        $sx = null;", "    if (false) {\n        $sx = null;"),
    ('r-no-part-limit', r"""function pnbft_zip_feed($b, array $e, PnbFtRun $run, $cut, callable $fn, $cap = PNBFT_PART_MAX) {""",
                        r"""function pnbft_zip_feed($b, array $e, PnbFtRun $run, $cut, callable $fn, $cap = 1073741824) {"""),
    ('r-ooxml-password-unseen', r"""    if ($o->has('EncryptedPackage') || $o->has("\x06DataSpaces")) throw new PnbFtLocked('office: saved with a password');""",
                                r"""    if (false) throw new PnbFtLocked('office: saved with a password');"""),
    ('r-doc-password-unseen', r"""    if ($flags & 0x0100) throw new PnbFtLocked('doc: saved with a password');""", r"""    if (false) throw new PnbFtLocked('doc: saved with a password');"""),
    ('r-xls-password-unseen', r"""            case 0x002F: throw new PnbFtLocked('xls: saved with a password');   // FILEPASS""", r"""            case 0x002F: break;   // FILEPASS"""),
    # (a .ppt saved with a password is seen twice over - its Current User token and its UserEditAtom: both taken away)
    ('r-ppt-password-unseen', [(r"""        if ($tok === 0xF3D1C4DF) throw new PnbFtLocked('ppt: saved with a password');""", r"""        if (false) throw new PnbFtLocked('ppt: saved with a password');"""),
                               (r"""                if ($enc !== 0 && $enc < 0xFFFFF) throw new PnbFtLocked('ppt: saved with a password');""", r"""                if (false) throw new PnbFtLocked('ppt: saved with a password');""")]),
    # PDF
    ('r-pdf-start-lost', r"""                if ($st['out'] !== '') { $t = $st['out']; $st['out'] = ''; $this->run->add($t . "\n\n"); }""" + "\n", ""),
    ('r-pdf-password-unseen', r"""        if (!$ok) throw new PnbFtLocked('pdf: needs a password to open');""" + "\n", ""),
    ('r-pdf-no-rc4', r"""    if ($kl === 0 || $data === '') return $data;""", r"""    return $data;"""),
    ('r-pdf-no-lzw', r"""        case 'LZWDecode': case 'LZW': return pnbft_predict(pnbft_lzw($data, isset($pp['EarlyChange']) ? (int)$pp['EarlyChange'] : 1, $cap), $pp);""",
                     r"""        case 'LZWDecode': case 'LZW': return '';"""),
    ('r-pdf-object-stream-offsets', r"""                        if (!isset($offs[$o])) $offs[$o] = $first + (int)$x[2];""", r"""                        if (!isset($offs[$o])) $offs[$o] = (int)$x[2];"""),
    ('r-pdf-stream-past-memory', r"""        $cap = $this->run->fit($cap);   // what it unpacks to: no more than memory allows""" + "\n", ""),
    # (check()'s memory test is a second guard: fit() keeps every stream of the fixtures under it)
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
