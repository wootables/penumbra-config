# jftext reader mutants, the PDF part's fixes of 2026-12-23 (fsweep): each takes one of them away again, or a care it was made
# with; each must turn test_reader.php red.
#   py -3 mutants_fsweep_reader_pdf.py [--app <app dir>] [--lanes N] [name ...]   Made as mutants_reader.py is (see there).
import concurrent.futures as cf, os, re, shutil, subprocess, sys, tempfile
HERE = os.path.dirname(os.path.abspath(__file__))
T = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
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
    # letters into words
    ('fs-double-letters-lost', r"""< min(0.25 * $pem, max(0.05 * $pem, 0.5 * (abs($ex - $sx) + abs($ey - $sy))))) return;""", r"""< 0.25 * $pem) return;"""),
    ('fs-fake-bold-twice', r"""< min(0.25 * $pem, max(0.05 * $pem, 0.5 * (abs($ex - $sx) + abs($ey - $sy))))) return;""", r"""< 0.01 * $pem) return;"""),
    ('fs-spaced-letters-split', r""" && pnbft_letter($u)) $apart = true;""", r""" && pnbft_letter($u)) $apart = false;"""),
    ('fs-letters-and-numbers-joined', r"""pnbft_letter($last) && pnbft_letter($u)) $apart = true;""", r"""pnbft_one($last) && pnbft_one($u)) $apart = true;"""),
    ('fs-equation-joined', r""" || ($sign && $sign * 5 >= $all)) return null;""", r""") return null;"""),
    ('fs-heading-with-a-plus-split', r"""($sign && $sign * 5 >= $all)""", r"""$sign"""),
    ('fs-signs-of-ascii-only', r"""strpos("=+<>\xC2\xC3\xE2", $x[0][0])""", r"""strpos("=+<>", $x[0][0])"""),
    ('fs-single-letters-joined', r"""        if (!$one[$i - 1] || !$one[$i]) return null;""" + "\n", ""),
    ('fs-start-gap-lost', r"""            $m[4] += $lead * $m[0]; $m[5] += $lead * $m[1]; $adv -= $lead;""" + "\n", ""),
    ('fs-raised-letters-break', r"""$dx * $st['uy']) / ($em > $pem ? $em : $pem);""", r"""$dx * $st['uy']) / $pem;"""),
    ('fs-accent-splits-one-go', r"""elseif ($d < -0.15 && ($k = pnbft_accent($txt)) > 0)""", r"""elseif (false && ($k = pnbft_accent($txt)) > 0)"""),
    ('fs-accent-splits-pieces', r"""if ($gap < -0.15 && ($k = pnbft_accent($out)) > 0)""", r"""if (false && ($k = pnbft_accent($out)) > 0)"""),
    ('fs-accent-moves-the-pen', r"""if ($dx * $st['ux'] + $dy * $st['uy'] > 0 || abs(""", r"""if (true || abs("""),
    ('fs-bitmap-font-unread', r"""        if ($tu === null && $sub === 'Type3' && is_array($diffs)) $codes = $this->bitmapCodes($diffs, $codes);""" + "\n", ""),
    ('fs-bitmap-ligatures', r"""$codes[($new ? 27 : 11) + $i] = $u;""", r"""$codes[27 + $i] = $u;"""),
    ('fs-numbered-pictures-read', r""" || $low > 8) return $codes;""", r""") return $codes;"""),
    ('fs-drawn-hyphen-lost', r"""    if ($u === "\u{AD}") return '-';""" + "\n", ""),
    ('fs-division-mark-shown', r"""    if ($st['shy']) { if ($txt === '-' || $txt === "\u{2010}") $txt = "\u{AD}"; $st['shy'] = false; }""" + "\n", ""),
    ('fs-rtl-as-seen', r"""    $st['out'] .= $head . pnbft_rtl($out);""", r"""    $st['out'] .= $head . $out;"""),
    ('fs-rtl-actualtext-turned', r"""else { $txt = pnbft_rtl($st['act']);""", r"""else { $txt = $st['act'];"""),
    ('fs-rtl-numbers-turned', r"""        return $x === null ? $t : $x;""", r"""        return $t;"""),
    ('fs-amount-sign-moves', r"""$s = preg_match('/^\p{Hebrew}/u', $d[0]) ? '[\p{Sc}%#]*+' : '';""", r"""$s = '';"""),
    ('fs-amount-sign-arabic', r"""$s = preg_match('/^\p{Hebrew}/u', $d[0]) ? '[\p{Sc}%#]*+' : '';""", r"""$s = '[\p{Sc}%#]*+';"""),
    ('fs-divided-word-parts-only', r"""$own : $own . ' ' . $one;""", r"""$own : $own;"""),
    ('fs-divided-word-whole-only', r"""$own : $own . ' ' . $one;""", r"""$own : $one;"""),
    ('fs-hanging-hyphen-joined', r"""\n(?!(?:and|or|nor|to)(?:\s|$))(?=[\p{L}\p{N}])\S++(?:(?<=""", r"""\n(?=[\p{L}\p{N}])\S++(?:(?<="""),
    ('fs-compounds-left-divided', r"""\n(?!(?:and|or|nor|to)(?:\s|$))(?=[\p{L}\p{N}])\S++(?:(?<=""", r"""\n(?!(?:and|or|nor|to)\b)(?=[\p{L}\p{N}])\S++(?:(?<="""),
    ('fs-through-left-divided', r"""\n(?!(?:and|or|nor|to)(?:\s|$))(?=[\p{L}\p{N}])\S++(?:(?<=""", r"""\n(?!(?:and|or|nor|to|through)(?:\s|$))(?=[\p{L}\p{N}])\S++(?:(?<="""),
    ('fs-stamp-lines-divided', r"""                        $s = pnbft_unbreak($s);""" + "\n", ""),
    # a page, its pictures, its annotations
    ('fs-picture-end-by-strings', r"""substr($next, 0, strcspn($next, '(<'))""", r"""$next"""),
    ('fs-picture-to-the-end', r"""        if ($first !== null) return $first;""" + "\n", ""),
    ('fs-picture-text-data', r"""\r ]|~>|[0-9A-Fa-f]>)EI""", r"""\r ])EI"""),
    ('fs-pictures-one-by-one', r"""        if ($i === 0 && $none) continue;""" + "\n", ""),
    ('fs-signature-bytes', r"""                    if (!array_is_list($v)) return '';""" + "\n", ""),
    ('fs-stamps-unread', r"""if ($sub === 'Widget' || $sub === 'Stamp' || $sub === 'FreeText' || $sub === 'Watermark') {""", r"""if (false) {"""),
    ('fs-hidden-read', r"""$sub === 'Popup' || ((int)$this->num(isset($a['F']) ? $a['F'] : 0) & 34)) continue;""", r"""$sub === 'Popup') continue;"""),
    ('fs-field-paper-only-read', r"""$sub === 'Popup' || ((int)$this->num(isset($a['F']) ? $a['F'] : 0) & 34)) continue;""", r"""$sub === 'Popup' || ((int)$this->num(isset($a['F']) ? $a['F'] : 0) & 2)) continue;"""),
    ('fs-field-password-read', r"""if ((int)$this->num($d['Ff']) & 8192) return ''; break;""", r"""break;"""),
    ('fs-field-password-mark-above', r"""            $d = $this->get(isset($d['Parent']) ? $d['Parent'] : null);
        }
        $d = $w; $guard = 0;""", r"""            break;
        }
        $d = $w; $guard = 0;"""),
    ('fs-button-caption', r"""if ($this->get($d['FT']) === 'Btn') return ''; break;""", r"""break;"""),
    ('fs-said-twice', r"""if ($fs !== '' && strpos($ft, $fs) === false && strpos($ft, $fw) === false) {""", r"""if ($fs !== '') {"""),
    ('fs-divided-value-said-twice', r""" && strpos($ft, $fw) === false) {""", r""") {"""),
    ('fs-stamped-scan-whole', r"""    if ($chars > 0 && $pdf->pics && !$pdf->drew) $run->cut = true;""" + "\n", ""),
    # the file: its table, its key, its newest copies
    ('fs-older-table-lost', r"""        if ($ok && $this->gap) $this->scan(true);""" + "\n" + r"""        elseif ($ok)""", r"""        if ($ok)"""),
    ('fs-key-too-late', r"""        elseif ($ok) $this->cryptOnce();""" + "\n", ""),
    ('fs-key-after-the-scan', r"""isset($this->tr[$k]))) $this->tr[$k] = $tr[$k];""" + "\n" + r"""            $this->cryptOnce();""", r"""isset($this->tr[$k]))) $this->tr[$k] = $tr[$k];"""),
    ('fs-older-copy-wins', r"""if ($h === null || $h[0] !== 1 || $h[1] < $e[1]) $this->xref""", r"""if ($h === null) $this->xref"""),
    ('fs-attachments-lock-it', r"""        if ((int)$this->num(isset($d['V']) ? $d['V'] : 0) >= 4 && $plain('StmF') && $plain('StrF')) return;""" + "\n", ""),
    # damage, and saying so
    ('fs-wrong-checksum', r"""pnbft_inflate_buf($zlib ? substr($s, 2) : $s, ZLIB_ENCODING_RAW, $cap, $run);""", r"""pnbft_inflate_buf($s, $zlib ? ZLIB_ENCODING_DEFLATE : ZLIB_ENCODING_RAW, $cap, $run);"""),
    ('fs-damage-takes-more', r"""$step = 256;   // (2026""", r"""break;   // (2026"""),
    ('fs-damage-not-said', r""") $run->cut = true;   // stopped before its end""", r""") $r = '';   // stopped before its end"""),
    ('fs-no-end-mark-is-damage', r"""if ($r === false || substr(rtrim($s, "\r\n"), -4) !== "\0\0\xFF\xFF" || strlen($out) > $cap) $run->cut""", r"""$run->cut"""),
    ('fs-end-mark-and-a-line-end', r"""substr(rtrim($s, "\r\n"), -4)""", r"""substr($s, -4)"""),
    ('fs-line-end-is-damage', r"""    if ($n === strspn($s, "\r\n")) return '';""", r"""    if ($n === 0) return '';"""),
    ('fs-lost-content-not-said', r"""        elseif ($e === null && $this->ready && ($this->scanned || $this->gap)) $this->run->cut = true;""" + "\n", ""),
    ('fs-left-out-is-lost', r"""elseif ($e === null && $this->ready && ($this->scanned || $this->gap))""", r"""elseif ($e === null && $this->ready)"""),
    ('fs-torn-content-not-said', r"""        if ($s->torn) $this->run->cut = true;""" + "\n", ""),
    ('fs-torn-object-not-said', r"""        if ($r >= $this->n && $this->ready) $this->run->cut = true;   // the file ends in this object""" + "\n", ""),
    ('fs-no-content-stream-not-said', r"""{ if ($s !== null) $this->run->cut = true; continue; }""", r"""continue;"""),
    ('fs-way-not-read-not-said', r"""{ if ($this->ready) $this->run->cut = true; return null; }""", r"""return null;"""),
    ('fs-cut-update-is-whole', r"""obj(?![A-Za-z])/', $this->b, $m, 0, $sx)) $this->run->cut = true;""", r"""obj(?![A-Za-z])/', $this->b, $m, 0, $sx)) $m = null;"""),
    ('fs-lost-page-not-said', r"""if ($depth > 0) $this->run->cut = true; return; }""", r"""return; }"""),
    ('fs-damaged-is-none', r"""throw new Exception('pdf: damaged, no words could be read');""", r"""$chars = 0;"""),
    ('fs-damaged-and-blank-is-none', r"""if ($run->cut && preg_match('/(?:[^\p{L}\p{N}]*+[\p{L}\p{N}]){3}/u', $run->text()) === 0) throw""", r"""if ($run->cut && $run->bytes <= 0) throw"""),
    ('fs-short-stamp-is-damage', [(r"""    if ($chars > 0 && $pdf->pics && !$pdf->drew) $run->cut = true;""" + "\n", ""), (r"""    $x = $pdf->xfaText(""", r"""    if ($chars > 0 && $pdf->pics && !$pdf->drew) $run->cut = true;""" + "\n    $x = $pdf->xfaText(")]),
    ('fs-catalog-not-looked-at-again', r"""        $this->cache = array();   // (2026-12-23, fsweep) what was looked at so far""", r"""        // (2026-12-23, fsweep) what was looked at so far"""),
    ('fs-hex-string-cut-off', r"""$p = min($e + 1, strlen($b));""", r"""$p = $e + 1;"""),
    # circles, lists without end
    ('fs-circle-in-packed', [(r"""        $this->cache[$num] = null;   // (2026""", r"""        // (2026"""), (r"""        $this->os[$sn] = null;   // a circle""", r"""        // a circle""")]),
    ('fs-chain-too-deep', r"""if ($this->deep >= 64) return null;""", r"""if ($this->deep >= 6400000) return null;"""),
    ('fs-long-array', r"""if (count($out) >= PNBFT_LIST_MAX) { pnbft_pdf_skip($b, $p, '[');""", r"""if (false) { pnbft_pdf_skip($b, $p, '[');"""),
    ('fs-long-dictionary', r"""if (count($out) >= PNBFT_LIST_MAX) { pnbft_pdf_skip($b, $p, '<');""", r"""if (false) { pnbft_pdf_skip($b, $p, '<');"""),
    ('fs-operands-pile-up', r"""if ($nops > 4096) { $ops = array(); $nops = 0; $run->check(); }""", r"""if (false) { $ops = array(); $nops = 0; $run->check(); }"""),
    ('fs-rows-in-a-list', [(r"""        $out .= pack('C*', ...$cur);""", r"""        $rows[] = pack('C*', ...$cur);"""), (r"""        $prev = $cur;""" + "\n" + r"""        $run->tick();""" + "\n    }\n    return $out;", r"""        $prev = $cur;""" + "\n" + r"""        $run->tick();""" + "\n    }\n    return implode('', $rows);")]),
    ('fs-head-of-one-megabyte', r"""}, substr($data, 0, $first), $cnt""", r"""}, substr($data, 0, min($first, 1048576)), $cnt"""),
    ('fs-head-in-a-list', r"""                    $run->tick();""" + "\n" + r"""                    $o = (int)$x[1];""", r"""                    static $all = array(); $all[] = $x; $o = (int)$x[1];"""),
    ('fs-head-past-the-limit', r"""if (count($offs) >= PNBFT_LIST_MAX) $run->cut = true; else $offs[$o]""", r"""if (count($offs) < PNBFT_LIST_MAX) $offs[$o]"""),
    ('fs-filters-no-clock', r"""            $this->run->check();   // (a list of filters can be long)""" + "\n", ""),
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
