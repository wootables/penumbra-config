<?php
// jftext reader suite (2026-12-19): penumbra_filetext.php, the reader behind "search inside files" - the words it takes from
// each kind of file, what it leaves out, and its limits (time, size, memory, passwords, broken files).
//   php -n -d extension_dir=<php>/ext -d extension=mbstring -d extension=zip -d extension=openssl test_reader.php [<app dir>]
//   (no app dir: live; run.py does this). Fixtures, all made for this suite (no real documents):
//     fx/   Word, Excel, PowerPoint and LibreOffice files (gen/office_fx.ps1 of the build), their PDFs, an Edge-printed PDF;
//           *_pw saved with a password
//     fxh/  hand-made PDFs: filters, fonts, object streams, RC4 / AES encryption, broken and hostile files; expect.json
//           says what each must and must not give
//     fxp/  PDFs that need a program or a key to make: Edge-printed, encrypted, saved again, signed, damaged; expect.json
//           says the state and the words of each
//     fxt/  a text in five encodings, CSV, JSON, XML, and a zip bomb (a .docx of 900 KB that unpacks to gigabytes)
//     fxe/  Outlook messages (.msg) as Windows writes a compound file; expect.json says what each must and must not give; gen_msg.py makes them
// test_reader.php <app dir> mail: the emails alone (test_mail.php), in seconds.
// Each check prints PASS or FAIL; the last lines are the totals and RESULT: GREEN or RED.
error_reporting(E_ALL);
ini_set('display_errors', '1');
ini_set('memory_limit', '256M');   // as the web tier
$WARN = array();
set_error_handler(function ($no, $str, $file, $line) use (&$WARN) { $WARN[] = "$str at " . basename($file) . ":$line"; return true; });
$app = isset($argv[1]) ? rtrim(str_replace('\\', '/', $argv[1]), '/') : '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra';
$lib = $app . '/penumbra_filetext.php';
if (!is_file($lib)) { echo "FATAL no $lib\n"; exit(2); }
foreach (array('mbstring', 'zip', 'openssl') as $e) if (!extension_loaded($e)) { echo "FATAL the $e extension is not loaded (the web tier has it): see run.py\n"; exit(2); }
require $lib;
echo "reader: $lib\n";
$H = __DIR__;
$P = 0; $F = 0;
function A($id, $ok, $info = '') { global $P, $F; if ($ok) { $P++; echo "PASS $id\n"; } else { $F++; echo "FAIL $id" . ($info !== '' ? '  -- ' . $info : '') . "\n"; } }
function R($bytes, $name, array $opt = array(), $mime = '') {
    if (function_exists('memory_reset_peak_usage')) memory_reset_peak_usage();
    $t = hrtime(true);
    $r = pnbft_read($bytes, $mime, $name, $opt + array('sec' => 60));
    $r['ms'] = (hrtime(true) - $t) / 1e6;
    $r['mb'] = memory_get_peak_usage() / 1048576;
    $r['flat'] = preg_replace('/\s+/u', ' ', (string)$r['body']);
    return $r;
}
function said($r) { return $r['state'] . ' ' . $r['kind'] . ' ' . round($r['ms']) . 'ms ' . pnbft_len($r['body']) . 'ch' . ($r['why'] !== '' ? ' why=' . $r['why'] : ''); }
function missing($r, array $want) { $m = array(); foreach ($want as $w) if (mb_strpos($r['flat'], $w) === false) $m[] = $w; return $m; }
function present($r, array $not) { $m = array(); foreach ($not as $w) if (mb_strpos($r['flat'], $w) !== false) $m[] = $w; return $m; }
$BODIES = array();   // every text read, for the fold check at the end
if (isset($argv[2]) && $argv[2] === 'mail') goto mail;

// ---------------------------------------------------------------- F: Office, OpenDocument and their PDFs (fx/)
$want = array(
    'word' => array('Quarterly Budget Review', 'Café résumé naïve façade', 'Zürich Øresund', 'alpha bravo charlie', 'Footnote words Quokka',
        'Alpha Cell Beta Cell Gamma Cell', '4,250.75', 'Link text Ocelot', 'Paragraph 40 of the long part', 'Second page heading Marmot', 'Header Text Zebra',
        'Footer Text Yak', 'Textbox Words Ibex', '“smart quotes”'),
    'book' => array('Budget', 'Travel Llama', '1234.5', '3/15/2025', 'Équipement', '2469', 'TRUE', 'Café Zürich', '12:00', 'Formula text Gecko',
        'Cell comment Wombat', 'Row 300 label', 'Second sheet words Tapir', '12.5%', 'Travel Llama 1234.5 3/15/2025'),
    'deck' => array('Moved First Wallaby', 'Slide Title Platypus', 'Bullet one Kiwi', 'Bullet two Emu', 'Cell Koala', 'Cell Bilby', 'Moved First Wallaby Slide Title', 'Speaker notes Dingo'),
    'edge' => array('Edge Printed Heading Pangolin', 'office difficult affluent flight fjord', 'café naïve Ångström Œuvre ß straße', 'Spaced letters Okapi',
        'Small Caps Words Axolotl', 'North Carolina $1,234,567.89 -4.5%', 'column starts Narwhal', 'reading order Manatee', 'code_line(42) == true;',
        'Serif face words Quetzal with H2O and E=mc2.', "Emoji \u{FFFD}", '中文字符 日本語 한국어', 'Gharial', 'Second page words Fossa'),
);
$pdfLacks = array('Cell comment Wombat', 'Speaker notes Dingo', 'Textbox Words Ibex');   // not printed, so not in the PDF
$not = array('word' => array('DeletedWord', 'MERGEFORMAT'));   // a tracked deletion; a field's code
$order = array('deck' => array('Moved First Wallaby', 'Slide Title Platypus'), 'edge' => array('column starts Narwhal', 'Right column words'));
$kindOf = array('docx' => 'zip', 'xlsx' => 'zip', 'pptx' => 'zip', 'odt' => 'zip', 'ods' => 'zip', 'doc' => 'ole', 'xls' => 'ole', 'ppt' => 'ole', 'pdf' => 'pdf');
$files = glob($H . '/fx/*'); sort($files);
A('F-fixtures-there', count($files) === 17, count($files) . ' files in fx/');
foreach ($files as $f) {
    $name = basename($f); $ext = strtolower(pathinfo($name, PATHINFO_EXTENSION)); $stem = preg_replace('/[_.].*$/', '', $name);
    $r = R(file_get_contents($f), $name);
    if (strpos($name, '_pw') !== false) {   // saved with a password: an encrypted Office file is an OLE box, whatever its name says
        A('F-locked-' . $name, $r['state'] === 'locked' && $r['kind'] === 'ole' && $r['body'] === '' && $r['why'] !== '', said($r));
        continue;
    }
    $BODIES[$name] = $r['body'];
    $w = array_values(array_filter(isset($want[$stem]) ? $want[$stem] : array(), function ($x) use ($ext, $pdfLacks) { return $ext !== 'pdf' || !in_array($x, $pdfLacks, true); }));
    $miss = missing($r, $w);
    A('F-read-' . $name, $r['state'] === 'ok' && $r['kind'] === $kindOf[$ext] && !$miss, said($r) . ($miss ? ' missing: ' . implode(' | ', $miss) : ''));
    if (isset($not[$stem]) && $ext !== 'pdf' && $ext !== 'doc') {   // (a .doc keeps deleted text in its stream; a PDF has none)
        $has = present($r, $not[$stem]);
        A('F-leaves-out-' . $name, !$has, implode(' | ', $has));
    }
    if (isset($order[$stem])) {
        $a = mb_strpos($r['flat'], $order[$stem][0]); $b = mb_strpos($r['flat'], $order[$stem][1]);
        A('F-order-' . $name, $a !== false && $b !== false && $a < $b, $order[$stem][0] . ' before ' . $order[$stem][1] . ': ' . var_export($a, true) . ' ' . var_export($b, true));
    }
}

// Word files made here: tracked changes, a field, a text box written twice (for Word 2010 and for older Word)
function mkzip(array $parts) {
    $p = tempnam(sys_get_temp_dir(), 'pnbftz');
    $z = new ZipArchive(); $z->open($p, ZipArchive::OVERWRITE);
    foreach ($parts as $name => $x) $z->addFromString($name, $x);
    $z->close(); $b = file_get_contents($p); @unlink($p); return $b;
}
$CT = '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
$tc = 'w:author="t" w:date="2026-01-01T00:00:00Z"';
$doc = '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:mc="http://schemas.openxmlformats.org/markup-compatibility/2006" xmlns:wps="http://schemas.microsoft.com/office/word/2010/wordprocessingShape"><w:body>'
    . '<w:p><w:r><w:t xml:space="preserve">Kept words Saiga </w:t></w:r><w:del w:id="1" ' . $tc . '><w:r><w:delText>Deleted words Uakari</w:delText></w:r></w:del></w:p>'
    . '<w:p><w:moveFrom w:id="2" ' . $tc . '><w:r><w:t>Moved away Saola</w:t></w:r></w:moveFrom></w:p>'
    . '<w:p><w:moveTo w:id="3" ' . $tc . '><w:r><w:t>Moved here Takin</w:t></w:r></w:moveTo></w:p>'
    . '<w:p><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText xml:space="preserve"> MERGEFIELD Quagga \\* MERGEFORMAT </w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>Field result Quoll</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:p>'
    . '<w:p><w:r><mc:AlternateContent><mc:Choice Requires="wps"><w:drawing><wps:txbx><w:txbxContent><w:p><w:r><w:t>Box words Vaquita</w:t></w:r></w:p></w:txbxContent></wps:txbx></w:drawing></mc:Choice>'
    . '<mc:Fallback><w:pict><w:txbxContent><w:p><w:r><w:t>Box words Vaquita</w:t></w:r></w:p></w:txbxContent></w:pict></mc:Fallback></mc:AlternateContent></w:r></w:p>'
    . '</w:body></w:document>';
$r = R(mkzip(array('[Content_Types].xml' => $CT, 'word/document.xml' => $doc)), 'tracked.docx');
$BODIES['tracked.docx'] = $r['body'];
$miss = missing($r, array('Kept words Saiga', 'Moved here Takin', 'Field result Quoll', 'Box words Vaquita')); $has = present($r, array('Uakari', 'Saola', 'Quagga', 'MERGEFIELD'));
A('F-word-tracked-changes', $r['state'] === 'ok' && !$miss && !$has && substr_count($r['body'], 'Vaquita') === 1, said($r) . ' ' . json_encode($r['body']));
// a deck whose slide parts are not in the deck's order: the deck's order is the one read
$p = tempnam(sys_get_temp_dir(), 'pnbftp'); copy($H . '/fx/deck.pptx', $p);
$z = new ZipArchive(); $z->open($p);
$pres = (string)$z->getFromName('ppt/presentation.xml');
$pres2 = str_replace('<p:sldId id="258" r:id="rId2"/><p:sldId id="256" r:id="rId3"/>', '<p:sldId id="256" r:id="rId3"/><p:sldId id="258" r:id="rId2"/>', $pres);
$z->addFromString('ppt/presentation.xml', $pres2); $z->close();
$r = R(file_get_contents($p), 'reordered.pptx'); @unlink($p);
$a = mb_strpos($r['flat'], 'Slide Title Platypus'); $b = mb_strpos($r['flat'], 'Moved First Wallaby');
A('F-pptx-deck-order-not-part-order', $pres2 !== $pres && $r['state'] === 'ok' && $a !== false && $b !== false && $a < $b, said($r) . ' ' . var_export($a, true) . ' ' . var_export($b, true));
// the text box of word.docx: once (Word writes it twice)
$r = R(file_get_contents($H . '/fx/word.docx'), 'word.docx');
A('F-word-text-box-once', substr_count($r['body'], 'Textbox Words Ibex') === 1, substr_count($r['body'], 'Textbox Words Ibex') . ' times');

// ---------------------------------------------------------------- H: hand-made PDFs (fxh/expect.json)
$exp = json_decode((string)@file_get_contents($H . '/fxh/expect.json'), true);
A('H-expect-there', is_array($exp) && count($exp) === 18, is_array($exp) ? count($exp) . ' entries' : 'no expect.json');
foreach ((array)$exp as $name => $e) {
    $r = R(file_get_contents($H . '/fxh/' . $name), $name, array(), 'application/pdf');
    if (!empty($e['locked'])) { A('H-locked-' . $name, $r['state'] === 'locked' && $r['body'] === '', said($r)); continue; }
    $BODIES[$name] = $r['body'];
    $miss = missing($r, $e['has']); $has = present($r, $e['not']);
    $st = in_array($name, array('h_big300.pdf', 'h_hostile.pdf'), true) ? 'cut' : 'ok';
    A('H-read-' . $name, $r['state'] === $st && $r['kind'] === 'pdf' && !$miss && !$has, said($r) . ($miss ? ' missing: ' . implode(' | ', $miss) : '') . ($has ? ' has: ' . implode(' | ', $has) : ''));
    if ($name === 'h_hostile.pdf') A('H-hostile-quick', $r['ms'] < 10000 && $r['mb'] < 200, said($r) . sprintf(' peak %.0f MB', $r['mb']));
    if ($name === 'h_big300.pdf') A('H-big-cut-at-the-limit', pnbft_len($r['body']) <= PNBFT_MAX_CHARS && pnbft_len($r['body']) > PNBFT_MAX_CHARS - 1000 && $r['why'] === '', said($r));
}

// FS (2026-12-23): how glyphs make words, damaged and oddly built PDFs, what annotations show, lists without end. Most of
// the PDFs are made here (fspdf); fxp/ has the ones that need a program or a key to make, its expect.json says what each must give
function fswarn(callable $fn) { global $WARN; $w = $WARN; $r = $fn(); $WARN = $w; return $r; }   // a damaged stream: zlib's own warning is no fault
function fswidths() {   // Arial, 32 to 126
    static $w = null;
    if ($w === null) $w = array_map('intval', explode(' ', '278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584'));
    return $w;
}
function fsfont($enc = '/WinAnsiEncoding', $more = '') { return '<</Type/Font/Subtype/TrueType/BaseFont/Arial/FirstChar 32/LastChar 126/Widths[' . implode(' ', fswidths()) . ']/Encoding' . $enc . $more . '>>'; }
function fsstream($data, $d = '') { return "<<$d/Length " . strlen($data) . ">>\nstream\n$data\nendstream"; }
function fsflate($data, $d = '') { return fsstream(gzcompress($data, 9), '/Filter/FlateDecode' . $d); }
/** A PDF: one page for each content; $o: fonts (name => dictionary), annots (list, on the first page), objs (number => body, 40 and up), page (more of the page), raw (contents are whole objects) */
function fspdf($contents, array $o = array()) {
    $contents = (array)$contents; $obj = array(3 => fsfont()); $kids = array(); $fonts = '/F1 3 0 R'; $n = 10;
    foreach (isset($o['fonts']) ? $o['fonts'] : array() as $k => $f) $fonts .= "/$k $f";
    foreach ($contents as $i => $c) {
        $obj[$n] = '<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents ' . ($n + 1) . " 0 R/Resources<</Font<<$fonts>>" . (isset($o['res']) ? $o['res'] : '') . '>>' . ($i === 0 && isset($o['annots']) ? '/Annots[' . implode(' ', $o['annots']) . ']' : '') . (isset($o['page']) ? $o['page'] : '') . '>>';
        $obj[$n + 1] = empty($o['raw']) ? fsstream($c) : $c;
        $kids[] = "$n 0 R"; $n += 2;
    }
    $obj[1] = '<</Type/Catalog/Pages 2 0 R>>'; $obj[2] = '<</Type/Pages/Count ' . count($kids) . '/Kids[' . implode(' ', $kids) . ']>>';
    $obj = $obj + (isset($o['objs']) ? $o['objs'] : array()); ksort($obj);
    $out = "%PDF-1.7\n"; $at = array();
    foreach ($obj as $k => $b) { $at[$k] = strlen($out); $out .= "$k 0 obj\n$b\nendobj\n"; }
    $x = strlen($out); $out .= "xref\n0 1\n0000000000 65535 f \n";
    foreach ($at as $k => $p) $out .= "$k 1\n" . sprintf("%010d 00000 n \n", $p);
    return $out . 'trailer<</Size ' . (max(array_keys($obj)) + 1) . "/Root 1 0 R>>\nstartxref\n$x\n%%EOF\n";
}
/** Text drawn one letter at a time, each where it belongs: $twice points further once more (a fake bold), $track em between letters */
function fsletters($x, $y, $size, $text, $twice = 0, $track = 0.0, $f = 'F1') {
    $w = fswidths(); $s = "BT /$f $size Tf ";
    for ($i = 0; $i < strlen($text); $i++) {
        $c = $text[$i]; $e = '(' . addcslashes($c, '()\\') . ') Tj ';
        $s .= sprintf('1 0 0 1 %.3F %.3F Tm ', $x, $y) . $e;
        if ($twice) $s .= sprintf('1 0 0 1 %.3F %.3F Tm ', $x + $twice, $y) . $e;
        $x += ($w[ord($c) - 32] / 1000 + $track) * $size;
    }
    return $s . "ET\n";
}
function fsat($x, $y, $size, $text, $f = 'F1') { return "BT /$f $size Tf 1 0 0 1 $x $y Tm (" . addcslashes($text, '()\\') . ") Tj ET\n"; }
function fstj($y, $tj, $size = 12, $f = 'F1') { return "BT /$f $size Tf 72 $y Td [$tj] TJ ET\n"; }
function fsw($text, $size) { $w = 0; foreach (str_split($text) as $c) $w += fswidths()[ord($c) - 32]; return $w * $size / 1000; }
/** The lines read of it */
function fslines($pdf, &$r = null) { global $BODIES; static $k = 0; $r = R($pdf, 'fs.pdf'); $BODIES['fs' . (++$k)] = $r['body']; return explode("\n", $r['body']); }
function fseq($id, $pdf, array $want, $state = 'ok') { $l = fslines($pdf, $r); $l = array_values(array_filter($l, 'strlen')); A($id, $l === $want && $r['state'] === $state, said($r) . ' ' . json_encode($l, JSON_UNESCAPED_UNICODE)); }

// two narrow letters side by side are two letters; the same text printed again a little further is a fake bold, read once
fseq('FS-narrow-double-letters', fspdf(fsletters(72, 700, 12, 'Will all fellows bill Illinois') . fsletters(72, 680, 9.5, 'Phase II, Title III, 11/11/2011') . fsletters(72, 660, 12, 'skiing, Hawaii; llama ...')),
    array('Will all fellows bill Illinois', 'Phase II, Title III, 11/11/2011', 'skiing, Hawaii; llama ...'));
fseq('FS-fake-bold-once', fspdf(fsletters(72, 700, 12, 'Will all fellows bill II', 0.3) . fsletters(72, 680, 12, 'Illinois call', 0.6) . fsat(72, 660, 12, 'Whole run Illinois') . fsat(72.4, 660, 12, 'Whole run Illinois')
    . fsat(72, 640, 12, 'll') . fsat(72.5, 640.2, 12, 'll') . fsat(72, 620, 30, 'Shadow title') . fsat(73.5, 618.5, 30, 'Shadow title')),
    array('Will all fellows bill II', 'Illinois call', 'Whole run Illinois', 'll', 'Shadow title'));

// letters set apart in a heading: one word; letters that are words of their own: not
$sp = function ($t, $step) { $o = ''; foreach (str_split($t) as $c) $o .= '(' . $c . ')' . $step . ' '; return $o; };
fseq('FS-spaced-letters-in-one-go', fspdf(fstj(700, $sp('MEMORANDUM', -250)) . fstj(680, $sp('SPACED', -300) . '-400 ' . $sp('LETTERS', -300)) . fstj(660, $sp('Budget', -200) . '( )-200 ' . $sp('narwhal', -200))
    . fsletters(72, 640, 12, 'MEMORANDUM', 0, 0.3) . "BT /F1 12 Tf 3 Tc 72 620 Td (UNDERSTANDING of) Tj ET\n"), array('MEMORANDUM', 'SPACED LETTERS', 'Budget narwhal', 'MEMORANDUM', 'UNDERSTANDING of'));
fseq('FS-single-letters-stay-apart', fspdf(fstj(700, '(Options )-300 (A)-300 (B)-300 (C)-300 (D)-300 (E)-300 (only)') . fstj(680, '(Pay)-300 (A)-300 (B)-300 (C)-300 (D)-300 (E)') . fstj(660, '(Grades A)-280 (B)-280 (C)-280 (D)-280 (F)')
    . fsat(72, 640, 10, 'Yes') . fsat(100, 640, 10, 'X') . fsat(140, 640, 10, 'Y') . fsat(180, 640, 10, 'N') . fsat(220, 640, 10, 'Z') . fsat(260, 640, 10, 'W')
    . fstj(620, '(5)-300 (6)-300 (7)-300 (8)-300 (9)-300 (0)') . fstj(600, '(A)-300 (1)-300 (B)-300 (2)-300 (C)-300 (3)')), array('Options A B C D E only', 'Pay A B C D E', 'Grades A B C D F', 'Yes X Y N Z W', '5 6 7 8 9 0', 'A 1 B 2 C 3'));

// a gap written at the start of a TJ, not between two strings of it
fseq('FS-gap-at-the-start', fspdf("BT /F1 12 Tf 72 700 Td (Section) Tj 1 0 0 rg [-278 (4)] TJ [-278(of)-278]TJ [(nine)]TJ ET\n" . "BT /F1 12 Tf 72 680 Td [(Salaries)] TJ [-2500 (1,250)] TJ [-2500(2,500)] TJ ET\n"
    . "BT /F1 12 Tf 72 660 Td [(kern)] TJ [20 (ed)] TJ [-40 (words)] TJ ET\n"), array('Section 4 of nine', 'Salaries 1,250 2,500', 'kernedwords'));

// raised and lowered letters stay in their word
$x = 72 + fsw('the 21', 11); $y = $x + fsw('st', 7); $o1 = fsat(72, 700, 11, 'the 21') . fsat($x, 704, 7, 'st') . fsat($y, 700, 11, '-century students');
$x = 72 + fsw('H', 11); $y = $x + fsw('2', 7); $o1 .= fsat(72, 680, 11, 'H') . fsat($x, 677.5, 7, '2') . fsat($y, 680, 11, 'O and more');
fseq('FS-raised-letters', fspdf($o1 . fsat(72, 660, 24, 'Heading') . fsat(72, 642, 10, 'body one') . fsat(72, 630, 7, 'small label') . fsat(72, 619, 12, 'value')), array('the 21st-century students', 'H2O and more', 'Heading', 'body one', 'small label', 'value'));

// TeX draws an accent, steps back and draws the letter under it
$tex = '<</Type/Font/Subtype/Type1/BaseFont/CMR10/FirstChar 0/LastChar 255/Widths[' . implode(' ', array_fill(0, 256, 500)) . ']/Encoding<</Type/Encoding/Differences[1/dieresis/acute/cedilla/grave/dotlessi/caron]>>>>';
fseq('FS-accents-of-two-glyphs', fspdf(fstj(700, "(Schr\x01)500(odinger and P)-10(oincar\x02)500(e)", 10, 'T') . "BT /T 10 Tf 72 680 Td (Fran\x03) Tj -5 0 Td 20 0 Td (cois) Tj 25 0 Td (Dvor\x06) Tj 20 0 Td (ak) Tj ET\n"
    . fstj(660, "(na\x01)500(\x05ve)-333(r\x02)500(esum\x02)500(e)", 10, 'T'), array('fonts' => array('T' => $tex))), array('Schrodinger and Poincare', 'Francois Dvorak', "na\u{131}ve resume"));
$l = fslines(fspdf("BT /F1 12 Tf 72 700 Td (Schr) Tj 25.3 0 Td /Span<</ActualText<FEFF006F0308>>>BDC (o) Tj 1 0 Td (i) Tj EMC 5.7 0 Td (dinger) Tj ET\n" . fsat(72, 680, 12, 'Poincare')));
A('FS-accent-drawn-after-its-letter', pnbft_fold(implode('|', $l)) === 'schrodinger|poincare', json_encode($l));
// TeX's bitmap fonts: a letter is named by its code alone
$t3 = function ($d) { return '<</Type/Font/Subtype/Type3/FontBBox[0 0 1 1]/FontMatrix[.01 0 0 .01 0 0]/FirstChar 0/LastChar 127/Widths[' . implode(' ', array_fill(0, 128, 50)) . "]/CharProcs<<>>/Encoding<</Type/Encoding/Differences[$d]>>>>"; };
$abc = '45/a45 97' . implode('', array_map(function ($c) { return "/a$c"; }, range(97, 122)));
fseq('FS-bitmap-fonts', fspdf("BT /A 10 Tf 72 700 Td (di\x1Berent-o\x1Ece) Tj 0 -20 Td /B 10 Tf (di\x0Berent-o\x0Ece) Tj 0 -20 Td /C 10 Tf (abc) Tj 0 -20 Td /D 10 Tf (narwhal) Tj ET\n" . fsat(72, 600, 12, 'Words here'), array('fonts' => array('A' => $t3("27/a27/a28/a29/a30/a31 $abc"), 'B' => $t3("11/a11/a12/a13/a14/a15 $abc"), 'C' => $t3('97/square/circle/star'), 'D' => $t3('0' . implode('', array_map(function ($c) { return "/a$c"; }, range(0, 127))))))),
    array('different-office', 'different-office', 'Words here'));

// a hyphen at a line's end: the word is found written together, and its parts; an ID as it is written
$hy = function ($a, $b) { return fspdf(fsat(72, 700, 12, $a) . fsat(72, 685, 12, $b)); };
fseq('FS-word-divided-at-the-line-end', $hy('the docu-', 'mentation of costs'), array('the docu-mentation documentation of costs'));
$l = fslines($hy('Protocol IACUC-24-', '113 as amended')); A('FS-id-divided-at-its-hyphen', strpos($l[0], 'Protocol IACUC-24-113 as amended') === 0, json_encode($l));
$l = fslines($hy('the non-', 'federal sponsor')); A('FS-own-hyphen-at-the-line-end', $l === array('the non-federal nonfederal sponsor'), json_encode($l));
$l = fslines($hy('grant R01-GM-', 'NIH')); A('FS-hyphen-before-capitals', strpos($l[0], 'R01-GM-NIH') !== false, json_encode($l));
$l = fslines($hy('pre-', 'and post-award rules')); A('FS-hyphen-left-hanging', $l === array('pre-', 'and post-award rules'), json_encode($l));
$l = fslines($hy('items -', 'first')); A('FS-dash-is-no-hyphen', $l === array('items -', 'first'), json_encode($l));
// a hyphen drawn with the soft hyphen's glyph is a hyphen; one that only an ActualText names is where a word may be divided
$shy = fsfont('<</Type/Encoding/BaseEncoding/WinAnsiEncoding/Differences[1/softhyphen]>>');
$l = fslines(fspdf("BT /S 12 Tf 72 700 Td (IACUC\x0124\x01113, well\x01known) Tj ET\n" . "BT /F1 12 Tf 72 680 Td (docu) Tj /Span<</ActualText<FEFF00AD>>>BDC (-) Tj EMC ET\n" . fsat(72, 665, 12, 'mentation'), array('fonts' => array('S' => $shy))));
A('FS-soft-hyphens', $l === array('IACUC-24-113, well-known', 'documentation'), json_encode($l));

// Hebrew and Arabic are drawn as they are seen, from the left: read in their own order, numbers and Latin words in theirs
$rtl = function ($t) { $h = ''; $m = array(); foreach (preg_split('//u', $t, -1, PREG_SPLIT_NO_EMPTY) as $c) { $h .= sprintf('%04X', mb_ord($c)); $m[mb_ord($c)] = $c; } return $h; };
$cmap = fsstream("begincmap 1 begincodespacerange <0000> <FFFF> endcodespacerange 1 beginbfrange <0000> <FFFF> <0000> endbfrange endcmap");
$uni = array('fonts' => array('U' => '40 0 R'), 'objs' => array(40 => '<</Type/Font/Subtype/Type0/BaseFont/X/Encoding/Identity-H/DescendantFonts[<</Type/Font/Subtype/CIDFontType2/BaseFont/X/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/DW 500>>]/ToUnicode 41 0 R>>', 41 => $cmap));
$seen = function ($t) { return implode('', array_reverse(preg_split('//u', $t, -1, PREG_SPLIT_NO_EMPTY))); };
$he = "\u{5E9}\u{5DC}\u{5D5}\u{5DD} \u{5E2}\u{5D5}\u{5DC}\u{5DD}"; $ar = "\u{627}\u{644}\u{639}\u{631}\u{628}\u{64A}\u{629}";
fseq('FS-right-to-left', fspdf('BT /U 12 Tf 72 700 Td <' . $rtl($seen($he)) . "> Tj ET\n" . 'BT /U 12 Tf 72 680 Td <' . $rtl('Contact ' . $seen($ar) . ' 1,250 end') . "> Tj ET\n"
    . 'BT /U 12 Tf 72 660 Td <' . $rtl($seen("\u{5E9}\u{5DC}") . ' 2026 ' . $seen("\u{5DD}\u{5D5}")) . "> Tj ET\n"
    . 'BT /U 12 Tf 72 640 Td /Span<</ActualText<FEFF' . $rtl($ar) . '>>>BDC <' . $rtl($seen($ar)) . "> Tj EMC ET\n", $uni), array($he, "Contact $ar 1,250 end", "\u{5DD}\u{5D5} 2026 \u{5E9}\u{5DC}", $ar));

// an inline picture: what follows it is read, whatever bytes it has; its data may end without a space
$img = "q 1 0 0 1 72 720 cm BI /W 4 /H 4 /BPC 8 /CS /G ID \x01\x02\xFF\x80EIx\x90\x03\x04\x05\x06\x07\x08\x0B\x0C\x0E\nEI Q ";
fseq('FS-words-after-an-inline-picture', fspdf(array($img . "BT /F1 12 Tf 72 700 Td (\xA9 2026 Zebra \x93quoted\x94) Tj ET " . $img . "BT /F1 12 Tf 72 680 Td <A9> Tj ( more words) Tj ET\n",
    "BI /W 4 /H 4 /BPC 8 /CS /G /F /A85 ID 9jqo^BlbD-BleB1DJ+*+F(f,q~>EI BT /F1 12 Tf 72 700 Td (After text data) Tj ET " . $img . fsat(72, 680, 12, 'and the rest'))),
    array("\u{A9} 2026 Zebra \u{201C}quoted\u{201D}", "\u{A9} more words", 'After text data', 'and the rest'));
fseq('FS-words-after-a-picture-that-could-go-on', fspdf($img . "BT /F\xE9 12 Tf 72 700 Td (Words in a font called so) Tj ET\n" . fsat(72, 680, 12, 'and the rest')), array('Words in a font called so', 'and the rest'));

// annotations: what a person sees there, once; what is hidden, a button's caption and the bytes of a signature are not words
$ap = function ($t, $n = 41) { return array($n => fsstream("BT /F1 12 Tf 5 5 Td ($t) Tj ET", '/Type/XObject/Subtype/Form/BBox[0 0 200 30]/Resources<</Font<</F1 3 0 R>>>>')); };
$an = function ($sub, $n, $more = '') { return "<</Type/Annot/Subtype/$sub/Rect[72 600 272 630]/AP<</N $n 0 R>>$more>>"; };
fseq('FS-annotations-as-seen', fspdf(fsat(72, 700, 12, 'Page words'), array('objs' => $ap('APPROVED walrus', 41) + $ap('Hidden words', 42) + $ap('Push here', 43) + $ap('North Carolina', 44) + $ap('Signed by Ibex', 45) + $ap('Kept value', 46) + $ap('State On words', 47) + $ap('State Off words', 48)
    + array(49 => '<</Type/Sig/Filter/Adobe.PPKLite/Contents<' . str_repeat('3041424344', 40) . '>/Cert(CERTBYTES)/Name(CERTNAME)>>', 50 => '<</FT/Btn/T(b)>>'),
    'annots' => array($an('Stamp', 41), $an('Stamp', 42, '/F 2'), $an('Widget', 43, '/FT/Btn'), $an('Widget', 43, '/Parent 50 0 R'), $an('Widget', 44, '/FT/Ch/V(NC)'), $an('Widget', 45, '/FT/Sig/V 49 0 R'), $an('Widget', 46, '/FT/Tx/V(Kept  value)'), $an('Widget', 46, '/FT/Tx/V(Longer than kept value)'),
        '<</Type/Annot/Subtype/Widget/FT/Tx/Rect[0 0 9 9]/AS/On/AP<</N<</On 47 0 R/Off 48 0 R>>>>>>', $an('Link', 41, '/Contents(link words)')))),
    array('Page words', 'APPROVED walrus', 'NC', 'North Carolina', 'Signed by Ibex', 'Kept value', 'Longer than kept value', 'State On words'));
$pic = array('res' => '/XObject<</Im 60 0 R>>', 'objs' => array(60 => fsstream("\xFF\xD8\xFF", '/Type/XObject/Subtype/Image/Width 1/Height 1/Filter/DCTDecode')) + $ap('RECEIVED walrus'));
fseq('FS-scan-with-a-stamp-is-read-in-part', fspdf('q 612 0 0 792 0 0 cm /Im Do Q', $pic + array('annots' => array($an('Stamp', 41)))), array('RECEIVED walrus'), 'cut');
fseq('FS-page-with-a-logo-is-read-whole', fspdf('q 50 0 0 50 0 0 cm /Im Do Q ' . fsat(72, 700, 12, 'Typed page'), $pic + array('annots' => array($an('Stamp', 41)))), array('Typed page', 'RECEIVED walrus'));

// circles and lists without end: the reading ends, in time and memory, and says what it has
$b = str_replace('<</Length ' . strlen(fsat(72, 700, 12, 'Round narwhal')) . '>>', '<</Length 40 0 R>>', fspdf(fsat(72, 700, 12, 'Round narwhal'), array('objs' => array(40 => "<</Length 11 0 R>>\nstream\nx\nendstream"))));
$r = R($b, 'c.pdf'); A('FS-length-in-a-circle', strpos($b, '/Length 40 0 R') !== false && $r['state'] === 'ok' && $r['flat'] === 'Round narwhal' && $r['mb'] < 60, said($r));
$e = "\0\0\0\0\0"; $b = "%PDF-1.7\n4 0 obj\n<</Type/XRef/Size 6/W[1 3 1]/Root 1 0 R/Length 30>>\nstream\n$e\x02\0\0\x05\0$e$e$e\x02\0\0\x05\0\nendstream\nendobj\nstartxref\n9\n%%EOF\n";
$r = R($b, 'c.pdf'); A('FS-packed-objects-in-a-circle', $r['state'] === 'failed' && $r['mb'] < 60, said($r));
$z = gzcompress('7 0 ' . str_repeat(' ', 30000000), 9); $b = "%PDF-1.7\n5 0 obj\n<</Type/ObjStm/N 1/First 7 0 R/Filter/FlateDecode/Length " . strlen($z) . ">>\nstream\n$z\nendstream\nendobj\n"; $z = '';   // where its objects start is told by an object in it
$x = strlen($b); $b .= "4 0 obj\n<</Type/XRef/Size 8/W[1 3 1]/Root 7 0 R/Length 40>>\nstream\n$e$e$e$e$e\x01\0\0\x09\0$e\x02\0\0\x05\0\nendstream\nendobj\nstartxref\n$x\n%%EOF\n";
$r = R($b, 'c.pdf'); A('FS-large-packed-objects-in-a-circle', $r['state'] === 'failed' && strpos($r['why'], 'catalog') !== false && $r['mb'] < 100, said($r) . sprintf(' peak %.0f MB', $r['mb']));
$b = fspdf(fsat(72, 700, 12, 'Chain narwhal')); $b = str_replace('<</Length ' . strlen(fsat(72, 700, 12, 'Chain narwhal')) . '>>', '<</Length 50 0 R>>', substr($b, 0, strpos($b, "xref\n")));
for ($i = 50; $i < 100000; $i++) $b .= "$i 0 obj\n<</Length " . ($i + 1) . " 0 R>>\nstream\nx\nendstream\nendobj\n";
$m = memory_get_usage() / 1048576; $r = R($b . "trailer<</Root 1 0 R>>\n%%EOF", 'c.pdf'); A('FS-lengths-in-a-chain', $r['state'] === 'ok' && $r['flat'] === 'Chain narwhal' && $r['mb'] - $m < 60, said($r) . sprintf(' peak %.0f MB', $r['mb'])); $b = '';
$keys = ''; for ($i = 0; $i < 1200000; $i++) $keys .= '/' . dechex($i) . ' 1';
$bomb = function ($s) { return fspdf(fsflate(fsat(72, 700, 12, 'Words here narwhal') . $s . "\n" . fsat(72, 680, 12, 'more after')), array('raw' => true)); };
foreach (array('numbers' => array('[' . str_repeat('1 ', 8000000) . '] TJ', 'cut'), 'lists' => array('[' . str_repeat('[1]', 900000) . '] TJ', 'cut'), 'keys' => array('/P <<' . $keys . '>> BDC EMC', 'cut'),
    'operands' => array(str_repeat('()', 1500000) . ' Tj', 'ok'), 'operand-names' => array(str_repeat('/a', 2500000) . ' Do', 'ok')) as $k => $x) {
    $r = R($bomb($x[0]), 'bomb.pdf', array('partial' => true)); A('FS-list-without-end-' . $k, $r['state'] === $x[1] && strpos($r['flat'], 'Words here narwhal more after') === 0 && $r['why'] === '' && $r['mb'] < 120, said($r) . sprintf(' peak %.0f MB', $r['mb']));
}
$r = R(fspdf(fsflate(str_repeat("\0 ", 2000000) . "\0(" . implode("\0", str_split('ab')), '/DecodeParms<</Predictor 12/Columns 1>>'), array('raw' => true)), 'bomb.pdf', array('partial' => true)); A('FS-narrow-rows-without-end', $r['mb'] < 120, said($r) . sprintf(' peak %.0f MB', $r['mb']));
$r = R(fspdf(array(fsstream(fsat(72, 700, 12, 'Words here narwhal')), fsstream(gzcompress(fsat(72, 700, 12, 'x')), '/Filter[' . str_repeat('/RL ', 30000) . '/Fl]')), array('raw' => true)), 'f.pdf', array('sec' => 2)); A('FS-filters-without-end', $r['ms'] < 6000, said($r));

// cut off in the middle of a string of hex; a page that is not in the file; the ones in fxp/
$b = fspdf(array(fsat(72, 700, 12, 'First page'), fsat(72, 700, 12, 'Second page'))); $c = substr($b, 0, strpos($b, "xref\n")) . "trailer\n<</Size 14/Root 1 0 R/ID[<" . str_repeat('AB', 20);
$r = R($c, 'c.pdf'); A('FS-cut-off-in-a-hex-string', $r['state'] === 'ok' && $r['flat'] === 'First page Second page', said($r));
$r = R(substr($b, 0, strpos($b, "12 0 obj\n")), 'c.pdf'); A('FS-page-not-in-the-file', $r['state'] === 'cut' && $r['flat'] === 'First page', said($r) . ' ' . $r['flat']);
$r = fswarn(function () { return R(fspdf(fsstream("\x78\x9C\xFF\xFF\xFF" . str_repeat("\xFF", 40), '/Filter/FlateDecode'), array('raw' => true)), 'c.pdf'); });
A('FS-damaged-and-no-words-is-not-none', $r['state'] === 'failed' && strpos($r['why'], 'damaged') !== false, said($r));
// a file cut short before or in what a page draws, not before the page itself: read in part, and with nothing left it could not be read
$two = array(fsat(72, 700, 12, 'First page words'), fsat(72, 700, 12, 'Second page words') . fsat(72, 680, 12, 'and its end narwhal'));
$b = fspdf($two); $z = fspdf(array_map('fsflate', $two), array('raw' => true)); $at = strpos($b, "13 0 obj\n"); $bad = array();
foreach (array('before it' => substr($b, 0, $at), 'packed' => substr($z, 0, strpos($z, "13 0 obj\n")), 'after its number' => substr($b, 0, $at + 9), 'in its dictionary' => substr($b, 0, $at + 11), 'later in it' => substr($b, 0, $at + 20),
    'before its data' => substr($b, 0, strpos($b, 'stream', $at) + 3)) as $k => $c) { $r = R($c, 'c.pdf'); if ($r['state'] !== 'cut' || $r['flat'] !== 'First page words') $bad[] = "$k: " . said($r) . ' ' . $r['flat']; }
A('FS-content-not-in-the-file', !$bad, implode(' | ', $bad));
$r = R(substr($b, 0, strpos($b, 'and its end')), 'c.pdf'); A('FS-content-cut-off', $r['state'] === 'cut' && $r['flat'] === 'First page words Second page words', said($r) . ' ' . $r['flat']);
$b = fspdf(fsat(72, 700, 12, 'Only page')); $r = fswarn(function () use ($b) { return R(substr($b, 0, strpos($b, "11 0 obj\n")), 'c.pdf'); });
A('FS-only-page-without-its-content', $r['state'] === 'failed' && strpos($r['why'], 'damaged') !== false, said($r));
$b = fspdf('/Fm Do ' . $two[0], array('res' => '/XObject<</Fm 40 0 R>>', 'objs' => $ap('Words in a form', 40))); $r = R(substr($b, 0, strpos($b, "40 0 obj\n")), 'c.pdf'); A('FS-form-not-in-the-file', $r['state'] === 'cut' && $r['flat'] === 'First page words', said($r) . ' ' . $r['flat']);
$r = R(fspdf(array(fsstream($two[0]), fsstream($two[1], '/Filter/BrotliDecode')), array('raw' => true)), 'c.pdf'); A('FS-packed-in-a-way-not-read', $r['state'] === 'cut' && $r['flat'] === 'First page words', said($r) . ' ' . $r['flat']);
$b = fspdf('BT ET'); $c = array(substr($b, 0, 38), substr($b = fspdf(array('( ) Tj ' . fsat(72, 700, 12, '-'), 'x')), 0, strpos($b, "12 0 obj\n"))); $bad = array();   // in its catalog; with nothing but spaces and dashes before the end
foreach ($c as $k => $x) { $r = R($x, 'c.pdf'); if ($r['state'] !== 'failed') $bad[] = "$k: " . said($r); }
A('FS-cut-off-with-no-words-is-not-none', !$bad, implode(' | ', $bad));
fseq('FS-scan-with-two-letters-on-it-has-no-words', fspdf('q 612 0 0 792 0 0 cm /Im Do Q', array('annots' => array($an('Stamp', 42)), 'objs' => $ap('OK', 42) + $pic['objs']) + $pic), array(), 'none');
// an update of a file, cut off before its own table: the file as it was before is read, and not called whole
$b = fspdf(fsat(72, 700, 12, 'Draft figures')); $u = $b . "11 0 obj\n" . fsstream(fsat(72, 700, 12, 'Signed figures')) . "\nendobj\n"; $bad = array();
foreach (array($u, substr($u, 0, strlen($b) + 40), substr($u, 0, strlen($b) + 9)) as $k => $c) { $r = R($c, 'c.pdf'); if ($r['state'] !== 'cut' || $r['flat'] !== 'Draft figures') $bad[] = "$k: " . said($r) . ' ' . $r['flat']; }
$r = R($u . "xref\n11 1\n" . sprintf("%010d 00000 n \n", strlen($b)) . 'trailer<</Size 12/Root 1 0 R/Prev ' . strrpos($b, "xref\n0 1") . ">>\nstartxref\n" . strlen($u) . "\n%%EOF\n", 'c.pdf'); if ($r['state'] !== 'ok' || $r['flat'] !== 'Signed figures') $bad[] = 'whole: ' . said($r) . ' ' . $r['flat'];
A('FS-update-cut-off', !$bad, implode(' | ', $bad));
// a file that is whole may name what it does not have: nothing is lost
$r = R(fspdf($two[0], array('page' => '/Contents[11 0 R 77 0 R null 78 0 R]', 'objs' => array(78 => 'null'))), 'c.pdf'); A('FS-left-out-by-its-writer-is-whole', $r['state'] === 'ok' && $r['flat'] === 'First page words', said($r) . ' ' . $r['flat']);
$r = R(str_replace('/Kids[10 0 R 12 0 R]', '/Kids[10 0 R 72 0 R]', fspdf($two)), 'c.pdf'); A('FS-page-missing-from-a-whole-file', $r['state'] === 'cut' && $r['flat'] === 'First page words', said($r) . ' ' . $r['flat']);   // but a page it does not have is
// ... and may never mark the last block of what is packed, or hold a line's end and no more
$sync = function ($s, $less = 0, $end = '') { $h = deflate_init(ZLIB_ENCODING_DEFLATE); $d = deflate_add($h, $s, ZLIB_SYNC_FLUSH); return fsstream(substr($d, 0, strlen($d) - $less) . $end, '/Filter/FlateDecode'); };
$im = 'q 612 0 0 792 0 0 cm /Im Do Q'; $raw = array('raw' => true); $no = fsstream("\n", '/Filter/FlateDecode'); $bad = array();
foreach (array('typed' => array($sync($two[0]), 'ok'), 'typed, a line end after it' => array($sync($two[0], 0, "\r\n"), 'ok'),
    'scan' => array($sync($im), 'none'), 'empty and scan' => array(array($no, fsflate($im)), 'none'), 'empty and typed' => array(array($no, fsflate($two[0])), 'ok'), 'only its first two bytes' => array(array(fsflate($two[0]), fsstream("\x78\x9C", '/Filter/FlateDecode')), 'cut'), 'really cut' => array(array(fsflate($two[0]), $sync($two[1], 9)), 'cut')) as $k => $x) {
    $r = R(fspdf($x[0], $raw + $pic), 'c.pdf'); if ($r['state'] !== $x[1] || ($x[1] !== 'none' && strpos($r['flat'], 'First page words') !== 0)) $bad[] = "$k: " . said($r);
}
A('FS-packed-without-an-end-mark-is-whole', !$bad, implode(' | ', $bad));

// "pass-" / "through", "year-" / "to-date": compounds, not a hyphen left hanging
$bad = array(); foreach (array('pass-through entity', 'year-to-date costs', 'month-to-month rent', 'up-to-date.', 'follow-through.', 'one-and-only one') as $w) { $k = strpos($w, '-') + 1; $r = R($hy('the ' . substr($w, 0, $k), substr($w, $k)), 'c.pdf'); $w = strtok($w, ' '); if (strpos($r['flat'], "the $w") !== 0) $bad[] = "$w: " . $r['flat']; }
A('FS-compounds-with-to-and-through', !$bad, implode(' | ', $bad));
$l = fslines($hy('from pre-', 'to post-award')); A('FS-hyphen-left-hanging-before-to', $l === array('from pre-', 'to post-award'), json_encode($l));
// the lines of a stamp or a field too; what the field's value says already is not said again
$ap2 = function ($n, $a, $b) { return array($n => fsstream("BT /F1 12 Tf 5 20 Td ($a) Tj 0 -14 Td ($b) Tj ET", '/Type/XObject/Subtype/Form/BBox[0 0 200 40]/Resources<</Font<</F1 3 0 R>>>>')); };
fseq('FS-divided-in-a-stamp', fspdf(fsat(72, 700, 12, 'Page words'), array('objs' => $ap2(41, 'Approved by Smith-', 'Jones, IACUC-24-') + $ap2(42, 'The bud-', 'get is due') + $ap2(43, 'A non-', 'federal award') + $ap2(44, 'Total bud-', 'get'),
    'annots' => array($an('Stamp', 41), $an('Widget', 42, '/FT/Tx/V(The budget is due)'), $an('Widget', 43, '/FT/Tx/V(A non-federal award)'), $an('Widget', 44, '/FT/Tx/V(budget)')))),
    array('Page words', 'Approved by Smith-Jones, IACUC-24-', 'The budget is due', 'A non-federal award', 'Total bud-get budget'));

// the list at the head of an object stream is read to its end, one pair at a time; past what is kept, the reading says so
$many = function ($head, $body, $n) use ($cmap, $two) {   // the page's font is number 9 in the object stream; its glyphs are three from their letters
    $b = "%PDF-1.7\n"; $at = array(); $g = ''; foreach (str_split('Narwhal agreement') as $c) $g .= sprintf('%04X', ord($c) - 3);
    foreach (array(1 => '<</Type/Catalog/Pages 2 0 R>>', 2 => '<</Type/Pages/Count 1/Kids[3 0 R]>>', 3 => '<</Type/Page/Parent 2 0 R/Contents 4 0 R/Resources<</Font<</U 9 0 R/F1 7 0 R>>>>>>', 4 => fsstream($two[0] . "BT /U 12 Tf 72 680 Td <$g> Tj ET"),
        5 => fsstream("begincmap 1 begincodespacerange <0000> <FFFF> endcodespacerange 1 beginbfrange <0000> <00FF> <0003> endbfrange endcmap"), 6 => fsflate($head . $body, "/Type/ObjStm/N $n/First " . strlen($head)), 7 => '<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>') as $k => $o) { $at[$k] = strlen($b); $b .= "$k 0 obj\n$o\nendobj\n"; }
    $x = strlen($b); $rows = str_repeat("\0", 9); for ($k = 1; $k < 8; $k++) $rows .= "\x01" . pack('N', $at[$k]) . pack('N', 0);
    $rows .= "\x01" . pack('N', $x) . pack('N', 0) . "\x02" . pack('N', 6) . pack('N', $n - 1);
    return $b . "8 0 obj\n" . fsstream($rows, '/Type/XRef/Size 10/W[1 4 4]/Root 1 0 R') . "\nendobj\nstartxref\n$x\n%%EOF";
};
$body = '<</Type/Font/Subtype/Type0/BaseFont/X/Encoding/Identity-H/DescendantFonts[<</Type/Font/Subtype/CIDFontType2/BaseFont/X/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/DW 500>>]/ToUnicode 5 0 R>>';
$head = ''; for ($i = 100000; $i < 190000; $i++) $head .= "$i 00000001 "; $r = R($many($head . '9 0 ', $body, 90001), 'c.pdf'); A('FS-long-head-of-packed-objects', strlen($head) > 1300000 && $r['state'] === 'ok' && $r['flat'] === 'First page words Narwhal agreement', said($r) . ' ' . $r['flat']);
$head = ''; for ($i = 100000; $i < 300000; $i++) $head .= "$i 0 "; $r = R($many($head . '9 0 ', $body, 200001), 'c.pdf'); A('FS-more-packed-objects-than-are-kept', $r['state'] === 'cut' && strpos($r['flat'], 'First page words') === 0, said($r) . ' ' . $r['flat']);
$head = str_repeat('1 0 ', 2500000); $z = $many($head . '9 0 ', $body, 2500001); $head = ''; $m = memory_get_usage() / 1048576; $r = R($z, 'c.pdf'); A('FS-head-of-pairs-without-end', $r['state'] === 'ok' && $r['flat'] === 'First page words Narwhal agreement' && $r['mb'] - $m < 60, said($r) . sprintf(' peak %.0f MB', $r['mb'] - $m));

// an equation is not a spaced-out word; a heading with a sign in it still is one
$sg = fsfont('<</Type/Encoding/BaseEncoding/WinAnsiEncoding/Differences[1/minus/multiply/lessequal]>>');
fseq('FS-equation-keeps-its-spaces', fspdf(fstj(720, "(a)-278(x)-278(\x01)-278(b)-278(\x02)-278(c)-278(\x03)-278(d)", 12, 'S') . fstj(700, '(y)-278(=)-278(a)-167(x)-222(+)-222(b)') . fsletters(72, 680, 12, 'a=b+c=d', 0, 0.3) . fstj(660, $sp('ART', -300) . '-400 (+)-700 ' . $sp('DESIGN', -300)), array('fonts' => array('S' => $sg))), array("a x \u{2212} b \u{D7} c \u{2264} d", 'y = a x + b', 'a = b + c = d', 'ART + DESIGN'));

// the sign of an amount keeps its side in Hebrew; after Arabic letters it is drawn on the other side of the number
fseq('FS-amounts-right-to-left', fspdf('BT /U 12 Tf 72 700 Td <' . $rtl($seen("\u{5D4}\u{5DB}\u{5DC}") . ' 26% $1,250.50 ' . $seen("\u{5E1}\u{5DA}")) . "> Tj ET\n" . 'BT /U 12 Tf 72 680 Td <' . $rtl($seen("\u{643}\u{644}\u{647}") . ' 26% 1,250.50$ ' . $seen("\u{633}\u{646}\u{629}")) . "> Tj ET\n", $uni),
    array("\u{5E1}\u{5DA} $1,250.50 26% \u{5D4}\u{5DB}\u{5DC}", "\u{633}\u{646}\u{629} $1,250.50 %26 \u{643}\u{644}\u{647}"));

// many small inline pictures with nothing between their data and EI: looked through once, not once for each
$r = R(fspdf(fsflate($two[0] . str_repeat('BI ID xEI ', 200000) . fsat(72, 680, 12, 'after them')), $raw), 'c.pdf', array('sec' => 40)); A('FS-many-inline-pictures', $r['state'] === 'ok' && $r['flat'] === 'First page words after them', said($r));

$exp = json_decode((string)@file_get_contents($H . '/fxp/expect.json'), true);
A('FS-samples-there', is_array($exp) && count($exp) === count(glob($H . '/fxp/*.pdf')), is_array($exp) ? count($exp) . ' entries' : 'no expect.json');
foreach ((array)$exp as $name => $e) {
    $r = fswarn(function () use ($H, $name) { return R(file_get_contents($H . '/fxp/' . $name), $name, array(), 'application/pdf'); });
    $BODIES[$name] = $r['body']; $miss = missing($r, $e['has']); $has = present($r, $e['not']);
    A('FS-read-' . $name, $r['state'] === $e['state'] && !$miss && !$has, said($r) . ($miss ? ' missing: ' . implode(' | ', $miss) : '') . ($has ? ' has: ' . implode(' | ', $has) : ''));
}
unset($b, $c, $e, $r, $x, $z, $keys, $img, $exp, $head, $body); gc_collect_cycles();   // (M, below, reads with little memory)

// ---------------------------------------------------------------- T: plain text, CSV, JSON, XML (fxt/)
$plain = array('Plain text Wapiti café “quotes” — dash', 'Second line Xerus');
foreach (array('t_utf8.txt', 't_utf8bom.txt', 't_utf16le.txt', 't_utf16be_nobom.txt', 't_cp1252.txt') as $name) {
    $r = R(file_get_contents($H . '/fxt/' . $name), $name);
    $BODIES[$name] = $r['body'];
    $miss = missing($r, $plain);
    A('T-text-' . $name, $r['state'] === 'ok' && $r['kind'] === 'text' && !$miss && strpos($r['body'], "\xEF\xBB\xBF") === false && strpos($r['body'], "\0") === false, said($r) . ($miss ? ' missing: ' . implode(' | ', $miss) : ''));
}
$r = R(file_get_contents($H . '/fxt/t_data.csv'), 't_data.csv');
A('T-csv', $r['state'] === 'ok' && !missing($r, array('Name,Amount', '"Yak, the",12.50', 'Zorilla,7')), said($r));
$r = R(file_get_contents($H . '/fxt/t_data.json'), 't_data.json');
A('T-json-values-not-syntax', $r['state'] === 'ok' && $r['kind'] === 'json' && !missing($r, array('Json title Agouti', 'Json item Babirusa', 'café')) && !present($r, array('{', '"title"', '\u00e9')), said($r) . ' ' . json_encode($r['flat']));
$r = R(file_get_contents($H . '/fxt/t_data.xml'), 't_data.xml');
A('T-xml-text-not-tags', $r['state'] === 'ok' && $r['kind'] === 'xml' && !missing($r, array('Xml words Civet', 'Cdata words Degu', '& Ermine é')) && !present($r, array('<', 'CDATA', '&amp;', '&#')), said($r) . ' ' . json_encode($r['flat']));
$r = R(file_get_contents($H . '/fxt/zipbomb.docx'), 'zipbomb.docx');
A('T-zip-bomb-stopped', $r['state'] === 'cut' && $r['kind'] === 'zip' && !missing($r, array('Bomb start Fossa')) && $r['ms'] < 5000 && $r['mb'] < 128, said($r) . sprintf(' peak %.0f MB', $r['mb']));

// ---------------------------------------------------------------- L: limits, odd input
function slowpdf($n) {   // a few words and a long run of drawing between them: seconds to read, 30 KB to keep
    $z = gzcompress("BT /F1 9 Tf 20 700 Td (Alpha start) Tj ET\n" . str_repeat("1 0 0 1 0 0 cm\n", $n) . "BT /F1 9 Tf 20 600 Td (Omega end) Tj ET\n");
    $objs = array('<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
        "<< /Length " . strlen($z) . " /Filter /FlateDecode >>\nstream\n" . $z . "\nendstream", '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>');
    $out = "%PDF-1.4\n"; $offs = array();
    foreach ($objs as $i => $o) { $offs[] = strlen($out); $out .= ($i + 1) . " 0 obj\n" . $o . "\nendobj\n"; }
    $x = strlen($out);
    $out .= "xref\n0 " . (count($objs) + 1) . "\n0000000000 65535 f \n";
    foreach ($offs as $o) $out .= sprintf("%010d 00000 n \n", $o);
    return $out . "trailer\n<< /Size " . (count($objs) + 1) . " /Root 1 0 R >>\nstartxref\n" . $x . "\n%%EOF\n";
}
function slowdocx($n) {   // the same in a Word file: a long run of empty paragraphs between two
    $p = tempnam(sys_get_temp_dir(), 'pnbftd');
    $z = new ZipArchive(); $z->open($p, ZipArchive::OVERWRITE);
    $z->addFromString('[Content_Types].xml', '<?xml version="1.0"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    $z->addFromString('word/document.xml', '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Alpha start</w:t></w:r></w:p>'
        . str_repeat('<w:p><w:r><w:t xml:space="preserve"> </w:t></w:r></w:p>', $n) . '<w:p><w:r><w:t>Omega end</w:t></w:r></w:p></w:body></w:document>');
    $z->close(); $b = file_get_contents($p); @unlink($p); return $b;
}
$sp = slowpdf(1000000);
$r = R($sp, 'slow.pdf', array('sec' => 1, 'partial' => true));
A('L-pdf-out-of-time-keeps-the-start', $r['state'] === 'cut' && $r['why'] === 'time' && $r['body'] === 'Alpha start' && $r['ms'] < 2500, said($r) . ' ' . json_encode($r['body']));
$r = R($sp, 'slow.pdf', array('sec' => 1));
A('L-pdf-out-of-time-later', $r['state'] === 'later' && $r['why'] === 'time' && $r['body'] === '', said($r));
$r = R($sp, 'slow.pdf', array('sec' => 60, 'partial' => true));
A('L-pdf-given-time-whole', $r['state'] === 'ok' && !missing($r, array('Alpha start', 'Omega end')), said($r));
$sp = null;
$sd = slowdocx(2000000);
$r = R($sd, 'slow.docx', array('sec' => 0.2, 'partial' => true));
A('L-docx-out-of-time-keeps-the-start', $r['state'] === 'cut' && $r['why'] === 'time' && $r['body'] === 'Alpha start' && $r['ms'] < 1500, said($r) . ' ' . json_encode($r['body']));
$r = R($sd, 'slow.docx', array('sec' => 0.2));
A('L-docx-out-of-time-later', $r['state'] === 'later' && $r['body'] === '', said($r));
$r = R($sd, 'slow.docx', array('sec' => 60));   // its document.xml unpacks to 104 MB: read to the part's limit, the rest left
A('L-docx-part-limit', $r['state'] === 'cut' && $r['why'] === '' && $r['body'] === 'Alpha start' && $r['mb'] < 128, said($r) . sprintf(' peak %.0f MB', $r['mb']));
$sd = slowdocx(200000);
$r = R($sd, 'slow.docx', array('sec' => 60));
A('L-docx-whole', $r['state'] === 'ok' && !missing($r, array('Alpha start', 'Omega end')), said($r));
$sd = null;
$long = trim(str_repeat('word ', 3000));
$r = R($long, 'long.txt', array('max' => 1002));   // 1,002 characters end in the middle of a word: it is left out
A('L-max-cut-at-a-word', $r['state'] === 'cut' && pnbft_len($r['body']) === 999 && substr($r['body'], -5) === ' word', said($r));
$r = R($long, 'long.txt', array('max' => 20000));
A('L-under-max-whole', $r['state'] === 'ok' && $r['body'] === $long, said($r));
$r = R("\x89PNG\r\n\x1a\n" . str_repeat("\0", 64), 'photo.png');
A('L-picture-skipped', $r['state'] === 'skip' && $r['kind'] === 'image' && $r['body'] === '', said($r));
$r = R("\xFF\xD8\xFF\xE0" . str_repeat("\0", 64), 'scan.jpg', array(), 'image/jpeg');
A('L-jpeg-skipped', $r['state'] === 'skip', said($r));
$r = R('', 'empty.txt');
A('L-empty-no-words', $r['state'] === 'none' && $r['body'] === '', said($r));
$r = R(" -- a . b \n", 'dots.txt');
A('L-few-letters-no-words', $r['state'] === 'none', said($r));
$r = R('%PDF-1.4 garbage', 'g.pdf');
A('L-broken-pdf-failed', $r['state'] === 'failed' && $r['kind'] === 'pdf' && $r['why'] !== '' && $r['body'] === '', said($r));
$r = R("PK\x03\x04garbage", 'g.docx');
A('L-broken-zip-failed', $r['state'] === 'failed' && $r['kind'] === 'zip' && $r['why'] !== '', said($r));
$r = R("\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1garbage", 'g.doc');
A('L-broken-ole-failed', $r['state'] === 'failed' && $r['kind'] === 'ole' && $r['why'] !== '', said($r));
$r = R(file_get_contents($H . '/fx/word.pdf'), 'misnamed.txt');
A('L-kind-from-the-bytes', $r['state'] === 'ok' && $r['kind'] === 'pdf' && !missing($r, array('Quarterly Budget Review')), said($r));
$r = R("Line one Vicuna\r\nLine\ttwo\x07 Wren\x00\xE2\x80\x8B zero\xC2\xADwidth \xEF\xAC\x81ne", 'ctl.txt');
A('L-clean-controls-ligatures', $r['state'] === 'ok' && strpos($r['body'], "\x07") === false && strpos($r['body'], "\0") === false && strpos($r['body'], "\xE2\x80\x8B") === false
    && strpos($r['body'], "\xC2\xAD") === false && mb_strpos($r['flat'], 'Line one Vicuna') !== false && mb_strpos($r['body'], 'fine') !== false && mb_strpos($r['body'], 'zerowidth') !== false, json_encode($r['body']));
$r = R("caf\xE9 cr\xE8me br\xFBl\xE9e", 'latin1.txt');
A('L-cp1252-guessed', $r['state'] === 'ok' && $r['body'] === 'café crème brûlée', json_encode($r['body']));
$r = R("Bad \xC3\x28 bytes \xF0\x9F\x98\x80 kept", 'bad.txt');
A('L-valid-utf8-out', $r['state'] === 'ok' && preg_match('//u', $r['body']) === 1 && mb_strpos($r['body'], 'kept') !== false, json_encode($r['body']));

// ---------------------------------------------------------------- M: a smaller memory limit - the reader keeps to what is left, it does not die
$GLOBALS['LOWMEM'] = '';
register_shutdown_function(function () {
    if ($GLOBALS['LOWMEM'] === '') return;
    $e = error_get_last();
    echo 'FAIL M-low-memory-' . $GLOBALS['LOWMEM'] . '  -- died: ' . ($e ? $e['message'] : '?') . "\nRESULT: RED\n";
});
gc_collect_cycles();
$was = ini_get('memory_limit');
ini_set('memory_limit', '64M');
foreach (array('fxh/h_hostile.pdf' => 'cut', 'fxt/zipbomb.docx' => 'cut', 'fxh/h_big300.pdf' => 'cut', 'fx/word.docx' => 'ok', 'fx/edge.pdf' => 'ok') as $f => $st) {
    $GLOBALS['LOWMEM'] = basename($f);
    $r = R(file_get_contents($H . '/' . $f), basename($f));
    A('M-low-memory-' . basename($f), $r['state'] === $st && $r['mb'] < 56, said($r) . sprintf(' peak %.0f MB', $r['mb']));
}
$GLOBALS['LOWMEM'] = '';
ini_set('memory_limit', $was);

// ---------------------------------------------------------------- E: emails (2026-12-25, jfkinds). Loaded here, not before: section M counts what is in memory
mail:
require __DIR__ . '/test_mail.php';
if (isset($argv[2]) && $argv[2] === 'mail') goto done;

// ---------------------------------------------------------------- FS: found in the sweep of 2026-12-23 (the text, Office and search part)
$FSR = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
function fs_rels(array $r) {   // array(type, target), ...
    $o = '<?xml version="1.0"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">';
    foreach ($r as $i => $x) $o .= '<Relationship Id="rId' . ($i + 1) . '" Type="' . $GLOBALS['FSR'] . '/' . $x[0] . '" Target="' . $x[1] . '"/>';
    return $o . '</Relationships>';
}
function fs_docx($body, array $rels = array(), array $more = array()) {
    return mkzip(array('[Content_Types].xml' => $GLOBALS['CT'], '_rels/.rels' => fs_rels(array(array('officeDocument', 'word/document.xml'))), 'word/_rels/document.xml.rels' => fs_rels($rels),
        'word/document.xml' => '<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:m="http://schemas.openxmlformats.org/officeDocument/2006/math"><w:body>' . $body . '</w:body></w:document>') + $more);
}
function fs_fill($p, $n) { $o = ''; for ($i = 0; $i < $n; $i++) $o .= str_replace('%', md5($i . $p), $p); return $o; }   // $n times $p, a % in it never the same: a file that does not pack to nothing, so that it is read in pieces
function fs_wp($t) { return '<w:p><w:r><w:t xml:space="preserve">' . $t . '</w:t></w:r></w:p>'; }
function fs_xlsx($data, array $fmts = array(), $sst = null, array $more = array(), $after = '') {   // $fmts: style 1, 2, ...: a format's number, or its code
    $S = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'; $own = ''; $xf = '<xf numFmtId="0"/>';
    foreach (array_values($fmts) as $i => $f) { if (is_int($f)) $xf .= '<xf numFmtId="' . $f . '"/>'; else { $own .= '<numFmt numFmtId="' . (164 + $i) . '" formatCode="' . htmlspecialchars($f) . '"/>'; $xf .= '<xf numFmtId="' . (164 + $i) . '"/>'; } }
    return mkzip(array_replace(array('[Content_Types].xml' => '<Types/>', '_rels/.rels' => fs_rels(array(array('officeDocument', 'xl/workbook.xml'))),
        'xl/_rels/workbook.xml.rels' => fs_rels(array(array('worksheet', 'worksheets/sheet1.xml'), array('styles', 'styles.xml'), array('sharedStrings', 'sharedStrings.xml'))),
        'xl/workbook.xml' => '<workbook xmlns="' . $S . '" xmlns:r="' . $GLOBALS['FSR'] . '"><sheets><sheet name="Sheet one" sheetId="1" r:id="rId1"/></sheets></workbook>',
        'xl/styles.xml' => '<styleSheet xmlns="' . $S . '"><numFmts>' . $own . '</numFmts><cellXfs>' . $xf . '</cellXfs></styleSheet>', 'xl/sharedStrings.xml' => '<sst xmlns="' . $S . '">' . $sst . '</sst>',
        'xl/worksheets/sheet1.xml' => '<worksheet xmlns="' . $S . '"><sheetData>' . $data . '</sheetData>' . $after . '</worksheet>'), $more));
}
function fs_c($s, $v) { return '<c s="' . $s . '"><v>' . $v . '</v></c>'; }
function fs_odt($body) { return mkzip(array('mimetype' => 'application/vnd.oasis.opendocument.text', 'content.xml' => '<office:document-content xmlns:office="o" xmlns:text="t" xmlns:draw="d" xmlns:dc="c"><office:body><office:text>' . $body . '</office:text></office:body></office:document-content>')); }
class FsOle extends PnbFtOle {   // an old Office file with one stream, made here
    public $fsName; public $fsData;
    function __construct($name, $data) { $this->fsName = $name; $this->fsData = $data; }
    function stream($n, $x = null) { return $n === $this->fsName ? $this->fsData : null; }
    function has($n) { return $n === $this->fsName; }
}
$dmlns = ' xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"';
$smart = '<dgm:dataModel xmlns:dgm="http://schemas.openxmlformats.org/drawingml/2006/diagram"' . $dmlns . '><dgm:pt><dgm:t><a:p><a:r><a:t>Associate Dean Okapi</a:t></a:r></a:p></dgm:t></dgm:pt></dgm:dataModel>';
$chart = '<c:chartSpace xmlns:c="http://schemas.openxmlformats.org/drawingml/2006/chart"' . $dmlns . '><c:chart><c:title><c:tx><c:rich><a:p><a:r><a:t>Gibbon awards by year</a:t></a:r></a:p></c:rich></c:tx></c:title><c:ser><c:tx><c:strRef><c:f>A!$B$1</c:f><c:strCache><c:pt idx="0"><c:v>Series Lemur</c:v></c:pt></c:strCache></c:strRef></c:tx>'
    . '<c:val><c:numRef><c:numCache><c:pt idx="0"><c:v>777123</c:v></c:pt></c:numCache></c:numRef></c:val></c:ser></c:chart></c:chartSpace>';

// Word
$r = R(fs_docx(fs_wp('Protocol narwhal') . '<w:p><m:oMath><m:r><m:t>dosage</m:t></m:r><m:r><m:t xml:space="preserve">=weight</m:t></m:r></m:oMath></w:p>', array(array('diagramData', 'diagrams/data1.xml'), array('chart', 'charts/chart1.xml')),
    array('word/diagrams/data1.xml' => $smart, 'word/charts/chart1.xml' => $chart)), 'a.docx'); $BODIES['fs1'] = $r['body'];
A('FS-word-equation', !missing($r, array('Protocol narwhal dosage=weight')), json_encode($r['body']));
A('FS-word-smartart', $r['state'] === 'ok' && substr_count($r['flat'], 'Associate Dean Okapi') === 1, json_encode($r['body']));
A('FS-word-chart', !missing($r, array('Gibbon awards by year', 'Series Lemur')) && !present($r, array('777123')), json_encode($r['body']));
$r = R(fs_docx('<w:p><w:pPr><w:tabs><w:tab w:val="left" w:pos="720" /></w:tabs></w:pPr><w:r><w:t>over</w:t><w:t>view</w:t><w:tab /><w:t>marmot</w:t><w:cr /><w:t>next</w:t><w:ptab w:relativeTo="margin" w:alignment="right" w:leader="none"/><w:t>part well</w:t><w:noBreakHyphen /><w:t>known</w:t></w:r></w:p>'), 'a.docx');
A('FS-word-tabs-however-written', $r['flat'] === 'overview marmot next part well-known', json_encode($r['body']));
$r = R(fs_docx('<w:p><w:r><w:t>left</w:t><w:ptab w:relativeTo="margin" w:alignment="right" w:leader="none"/><w:t>right</w:t></w:r></w:p>'), 'a.docx'); A('FS-word-page-header-tab', $r['flat'] === 'left right', json_encode($r['body']));
$box = '<w:r><w:pict><w:txbxContent>' . fs_wp('Box words lemur') . fs_wp('more in the box') . '</w:txbxContent></w:pict></w:r>';
$r = R(fs_docx('<w:p><w:r><w:t xml:space="preserve">The sponsor </w:t></w:r>' . $box . '<w:r><w:t>approved this</w:t></w:r></w:p>' . fs_wp('Next line')), 'a.docx');
A('FS-word-box-leaves-its-sentence-whole', $r['body'] === "The sponsor approved this\nBox words lemur\nmore in the box\nNext line", json_encode($r['body']));
$r = R(fs_docx(fs_fill('<w:p w:rsidR="%"><w:r><w:rPr><w:b/><w:sz w:val="20"/></w:rPr></w:r></w:p>', 19000) . '<w:p><w:r><w:t xml:space="preserve">The sponsor </w:t></w:r>' . str_replace('</w:txbxContent>', fs_fill('<w:p w:rsidR="%"><w:r><w:rPr><w:b/></w:rPr></w:r></w:p>', 16000) . '</w:txbxContent>', $box) . '<w:r><w:t>approved this</w:t></w:r></w:p>'), 'a.docx');
A('FS-word-box-across-two-pieces', $r['state'] === 'ok' && !missing($r, array('The sponsor approved this Box words lemur')), said($r) . ' ' . json_encode($r['body']));

// PowerPoint
$old = '<p:cmLst xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cm authorId="0"><p:pos x="1" y="2"/><p:text>Old remark &amp; pangolin</p:text></p:cm><p:cm><p:text>Second remark</p:text></p:cm></p:cmLst>';
$r = R(mkzip(array('[Content_Types].xml' => '<Types/>', '_rels/.rels' => fs_rels(array(array('officeDocument', 'ppt/presentation.xml'))), 'ppt/presentation.xml' => '<p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main" xmlns:r="' . $FSR . '"><p:sldIdLst><p:sldId id="256" r:id="rId1"/></p:sldIdLst></p:presentation>',
    'ppt/_rels/presentation.xml.rels' => fs_rels(array(array('slide', 'slides/slide1.xml'))), 'ppt/slides/slide1.xml' => '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"' . $dmlns . '><a:p><a:r><a:t>Slide title narwhal</a:t></a:r></a:p></p:sld>',
    'ppt/slides/_rels/slide1.xml.rels' => fs_rels(array(array('chart', '../charts/chart1.xml'), array('comments', '../comments/comment1.xml'))), 'ppt/charts/chart1.xml' => $chart, 'ppt/comments/comment1.xml' => $old)), 'a.pptx'); $BODIES['fs2'] = $r['body'];
A('FS-pptx-older-comments', $r['state'] === 'ok' && !missing($r, array('Slide title narwhal', "Old remark & pangolin Second remark")) && substr_count($r['body'], 'pangolin') === 1, json_encode($r['body']));
A('FS-pptx-chart', substr_count($r['flat'], 'Gibbon awards by year') === 1 && !missing($r, array('Series Lemur')), json_encode($r['body']));
$x = !function_exists('pnbft_chart_text') ? '' : pnbft_chart_text(str_replace('</c:strCache>', str_repeat('<c:pt idx="1"><c:v>Series Lemur</c:v></c:pt>', 25000) . '<c:pt idx="2"><c:v>Last name tapir</c:v></c:pt></c:strCache>', $chart)); A('FS-chart-of-many-names', strpos($x, 'Last name tapir') !== false && strpos($x, 'Gibbon awards') !== false, json_encode(substr($x, 0, 200)));
$sld = function ($t) use ($dmlns) { return '<p:sld xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"' . $dmlns . '><a:p><a:r><a:t>' . $t . "</a:t></a:r></a:p><a:p><a:fld id='{1}' type='slidenum'><a:t>777</a:t></a:fld></a:p></p:sld>"; };
$deck = array('_rels/.rels' => fs_rels(array(array('officeDocument', 'ppt/presentation.xml'))), 'ppt/presentation.xml' => "<p:presentation xmlns:p='http://schemas.openxmlformats.org/presentationml/2006/main' xmlns:r='" . $FSR . "'><p:sldId id='256' r:id='rId2'/><p:sldId id='257' r:id='rId1'/></p:presentation>",
    'ppt/_rels/presentation.xml.rels' => fs_rels(array(array('slide', 'slides/slide1.xml'), array('slide', 'slides/slide2.xml'))), 'ppt/slides/slide1.xml' => $sld('Slide words walrus'), 'ppt/slides/slide2.xml' => $sld('First words narwhal'),
    'ppt/slides/_rels/slide2.xml.rels' => fs_rels(array(array('chart', '../charts/chart1.xml'))), 'ppt/charts/chart1.xml' => str_replace('</c:chart>', fs_fill('<!--%-->', 60) . '</c:chart>', $chart));
$r = R(mkzip($deck), 'a.pptx'); A('FS-pptx-single-quotes', $r['flat'] === 'First words narwhal Gibbon awards by year Series Lemur Slide words walrus', json_encode($r['body']));   // the deck's order, no slide number
$rec = function ($t, $ver, $inst, $d) { return pack('vvV', ($inst << 4) | $ver, $t, strlen($d)) . $d; }; $u16 = function ($s) { return mb_convert_encoding($s, 'UTF-16LE', 'UTF-8'); };
$cm = $rec(0x2EE0, 15, 0, $rec(0x0FBA, 0, 0, $u16('A. Author')) . $rec(0x0FBA, 0, 1, $u16('Old deck comment pangolin')) . $rec(0x0FBA, 0, 2, $u16('AA')) . $rec(0x2EE1, 0, 0, str_repeat("\0", 28)));
$tags = function ($in) use ($rec, $u16) { return $rec(0x1388, 15, 0, $rec(0x138A, 15, 0, $rec(0x0FBA, 0, 0, $u16('___PPT10')) . $rec(0x138B, 0, 0, $in))); };
$run = new PnbFtRun(20, 1000000); pnbft_ppt(new FsOle('PowerPoint Document', $rec(0x03EE, 15, 0, $rec(0x0FA0, 0, 0, $u16('Slide words walrus')) . $tags($cm) . $tags($rec(0x0FBA, 0, 1, $u16('Tag data numbat'))))), $run);
A('FS-ppt-comments', trim($run->text()) === "Slide words walrus\nOld deck comment pangolin", json_encode($run->text()));

// Excel
$cx = '<comments xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><commentList><comment ref="A1"><text><r><t>Cell remark capybara</t></r></text></comment></commentList></comments>';
$r = R(fs_xlsx('<row><c t="inlineStr"><is><t>Budget words</t></is></c></row>', array(), null, array('xl/comments/comment1.xml' => $cx, 'xl/charts/chart1.xml' => $chart, 'xl/diagrams/data1.xml' => $smart),
    '<headerFooter><oddHeader>&amp;L&amp;"Arial,Bold"&amp;12Confidential gecko&amp;R&amp;D</oddHeader><oddFooter>&amp;CPage &amp;P of &amp;N R&amp;&amp;D list</oddFooter></headerFooter>'), 'a.xlsx'); $BODIES['fs3'] = $r['body'];
A('FS-xlsx-comments-in-a-folder', substr_count($r['body'], 'Cell remark capybara') === 1, json_encode($r['body']));
A('FS-xlsx-chart-and-smartart', !missing($r, array('Gibbon awards by year', 'Associate Dean Okapi')), json_encode($r['body']));
A('FS-xlsx-page-header', !missing($r, array('Confidential gecko', 'R&D list')) && !present($r, array('Arial', '&12', '&C')), json_encode($r['body']));
foreach (array('<si/>', '<si />', '<si><t/></si>') as $i => $e) {
    $r = R(fs_xlsx('<row><c t="s"><v>0</v></c><c t="s"><v>2</v></c></row>', array(), '<si><t>first quoll</t></si>' . $e . '<si><t>third numbat</t></si>'), 'a.xlsx');
    A('FS-xlsx-empty-string-counts-' . $i, !missing($r, array('first quoll third numbat')), json_encode($r['body']));
}
$r = R(fs_xlsx("<row><c r='A1' t='s'><v>1</v></c><c r='B1' s='1'><v>46000</v></c></row>", array(14), '<si><t>first quoll</t></si><si><t>second tapir</t></si>'), 'a.xlsx');
A('FS-xlsx-single-quotes', !missing($r, array('second tapir 12/9/2025')), json_encode($r['body']));
$r = R(fs_xlsx('<row><c t="inlineStr"><is><t>Total walrus</t></is></c>' . fs_c(1, '48250') . fs_c(2, '1234567.891') . fs_c(3, '46000') . fs_c(4, '-1500') . fs_c(5, '2769') . fs_c(6, '1.6875') . fs_c(7, '12') . '</row><row><c t="inlineStr"><is><t>Next row</t></is></c>' . fs_c(1, '48250') . '</row>',
    array(4, '"$"#,##0.00', '[$-409]mmmm\ d\,\ yyyy;@', 44, '00000', 46, '# ?/?')), 'a.xlsx'); $BODIES['fs4'] = $r['body'];
A('FS-xlsx-amounts-as-shown', !missing($r, array('48,250.00', '$1,234,567.89', 'December 9, 2025', '(1,500.00)', '02769')), json_encode($r['body']));
A('FS-xlsx-raw-numbers-stay-in-place', strpos($r['body'], 'Total walrus 48250 1234567.891 12/9/2025 -1500 2769 40:30:00 12 48,250.00 ') !== false && strpos($r['body'], "\nNext row 48250 48,250.00") !== false, json_encode($r['body']));
A('FS-xlsx-hours-past-a-day', !present($r, array('1900')), json_encode($r['body']));
$r = R(fs_xlsx('<row>' . fs_c(1, '48250') . fs_c(2, '46000') . fs_c(0, '7') . '</row>', array(1, 14)), 'a.xlsx');
A('FS-xlsx-never-twice-the-same', $r['body'] === "Sheet one\n48250 12/9/2025 7", json_encode($r['body']));
$rows = ''; for ($i = 0; $i < 400; $i++) $rows .= '<row>' . fs_c(1, 1000000 + $i) . '<c t="inlineStr"><is><t>word' . $i . '</t></is></c></row>';
$b = fs_xlsx($rows, array('"$"#,##0.00')); $r = R($b, 'a.xlsx'); $all = pnbft_len($r['body']);
$r = R($b, 'a.xlsx', array('max' => 7000));
A('FS-xlsx-second-spellings-take-no-room', $all > 7000 && $r['state'] === 'ok' && !missing($r, array('word399', '$1,000,000.00')) && pnbft_len($r['body']) <= 7000, said($r) . ' of ' . $all);
$biff = function ($t, $d) { return pack('vv', $t, strlen($d)) . $d; }; $ustr = function ($s) { return pack('vC', strlen($s), 0) . $s; };
$xls = $biff(0x0809, pack('vv', 0x0600, 5)) . $biff(0x041E, pack('v', 164) . $ustr('"$"#,##0.00')) . $biff(0x00E0, pack('vv', 0, 0)) . $biff(0x00E0, pack('vv', 0, 164)) . $biff(0x00E0, pack('vv', 0, 15)) . $biff(0x000A, '')
    . $biff(0x0809, pack('vv', 0x0600, 0x10)) . $biff(0x0014, $ustr('&CConfidential gecko')) . $biff(0x0203, pack('vvve', 0, 0, 1, 48250.5)) . $biff(0x0203, pack('vvve', 0, 1, 2, 46000)) . $biff(0x0203, pack('vvve', 1, 0, 1, 75000)) . $biff(0x000A, '');
$run = new PnbFtRun(20, 1000000); pnbft_xls(new FsOle('Workbook', $xls), $run); $x = pnbft_clean($run->text());
A('FS-xls-amounts-as-shown', strpos($x, "48250.5 12/9/2025 $48,250.50 9-Dec-25\n75000 $75,000.00") !== false, json_encode($x));
A('FS-xls-page-header', strpos($x, 'Confidential gecko') !== false && strpos($x, '&C') === false, json_encode($x));
// a format's cells as Excel shows them: null where the format is not read (the number stays as it is)
$bad = array();
foreach (array(array('1234.5', '#,##0.00', '1,234.50'), array('-1500', '"$"#,##0.00_);\("$"#,##0.00\)', '($1,500.00)'), array('-1500', '"$"#,##0.00', '-$1,500.00'), array('0', '_("$"* #,##0.00_);_("$"* \(#,##0.00\);_("$"* "-"??_);_(@_)', ''), array('0.1234', '0.0%', '12.3%'),
    array('46000', '[$-F800]dddd\,\ mmmm\ dd\,\ yyyy', 'Tuesday, December 9, 2025'), array('46000', 'yyyy\-mm\-dd', '2025-12-09'), array('46000', 'mm/dd/yy', '12/09/25'), array('46000', 'd-mmm-yy', '9-Dec-25'), array('46000.5', 'm/d/yy h:mm AM/PM', '12/9/25 12:00 PM'),
    array('0.500682', 'h:mm', '12:00'), array('1250000', '0.0,,"M"', '1.3M'), array('2026', '"FY"0', 'FY2026'), array('5.25', '0.0##', '5.25'), array('5', '0.##', '5'), array('0.5', '#.00', '.50'), array('1500', "[$\u{20AC}-2]\\ #,##0.00", "\u{20AC} 1,500.00"),
    array('0', 'd-mmm-yy', ''), array('0', '[$-F800]dddd\,\ mmmm\ dd\,\ yyyy', ''), array('0.5', 'm/d/yy h:mm AM/PM', ''), array('0', 'yyyy', ''), array('1', 'd-mmm-yy', '1-Jan-00'), array('0', 'h:mm AM/PM', '12:00 AM'), array('0', '"Yes";"Yes";"No"', 'No'), array('46000', '[$-407]d. mmmm yyyy', null), array('5551234', '[<=9999999]###\-####;\(###\)\ ###\-####', null), array('123456789', '000\-00\-0000', null), array('0.5', '# ?/?', null), array('1234', '0.00E+00', null), array('3', 'General', null)) as $x) {
    $p = function_exists('pnbft_fmt_plan') ? pnbft_fmt_plan(200, $x[1]) : null; $g = $p === null ? null : pnbft_fmt_show($x[0], $p, false);
    if ($g !== $x[2]) $bad[] = $x[1] . ': ' . json_encode($g);
}
A('FS-excel-formats', !$bad, implode(' | ', $bad));
$blank = '<row>' . fs_c(1, '0') . fs_c(2, '0') . fs_c(3, '0') . fs_c(4, '0.5') . '<c t="inlineStr"><is><t>End date quokka</t></is></c></row><row>' . fs_c(1, '46000') . '</row>'; $fmts = array('d-mmm-yy', 'mmmm d, yyyy', 'yyyy-mm-dd', 'd-mmm-yy h:mm');
$r = R(fs_xlsx($blank, $fmts), 'a.xlsx'); $r2 = R(fs_xlsx($blank, $fmts, null, array('xl/workbook.xml' => str_replace('"', "'", '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="' . $FSR . '"><workbookPr date1904="1"/><sheets><sheet name="Marmot budget" sheetId="1" r:id="rId1"/></sheets></workbook>'))), 'a.xlsx');
A('FS-xlsx-blank-date-is-no-date', $r['body'] === "Sheet one\n12:00 End date quokka\n12/9/2025 9-Dec-25", json_encode($r['body']));   // (0: a formula that points at an empty cell)
A('FS-xlsx-workbook-in-single-quotes', $r2['body'] === "Marmot budget\n1-Jan-04 January 1, 1904 1904-01-01 12:00 End date quokka 1-Jan-04 12:00\n12/10/2029 10-Dec-29", json_encode($r2['body']));   // (in the 1904 system 0 is a day)
$xls = $biff(0x0809, pack('vv', 0x0600, 5)); foreach (array('d-mmm-yy', 'mmmm d, yyyy', 'h:mm AM/PM') as $i => $f) $xls .= $biff(0x041E, pack('v', 164 + $i) . $ustr($f)); foreach (array(0, 164, 165, 166) as $f) $xls .= $biff(0x00E0, pack('vv', 0, $f));
$lab = function ($row, $s) use ($biff, $ustr) { return $biff(0x0204, pack('vvv', $row, 9, 0) . $ustr($s)); }; $xls .= $biff(0x000A, '') . $biff(0x0809, pack('vv', 0x0600, 0x10));
$xls .= $biff(0x0203, pack('vvve', 0, 0, 1, 46000)) . $lab(0, 'Quokka') . $biff(0x0203, pack('vvve', 1, 0, 2, 0)) . $lab(1, 'Wombat') . $biff(0x0203, pack('vvve', 2, 0, 3, 0)) . $lab(2, 'Tapir') . $biff(0x000A, '');
$run = new PnbFtRun(20, 1000000); pnbft_xls(new FsOle('Workbook', $xls), $run); $x = pnbft_clean($run->text());
A('FS-xls-nothing-on-the-row-before', $x === "12/9/2025 Quokka 9-Dec-25\nWombat\n12:00 AM Tapir", json_encode($x));
$r = R(fs_xlsx('<row>' . fs_c(59999, '46000') . '</row>', array_fill(0, 60000, 14)), 'a.xlsx'); A('FS-xlsx-many-formats', $r['body'] === "Sheet one\n12/9/2025", json_encode($r['body']));   // (its styles are past a million bytes)

// OpenDocument
$fp = '<text:p>The sponsor %sapproved this.</text:p><text:p>Next line</text:p>';
$note = '<text:note text:id="n1" text:note-class="footnote"><text:note-citation>7</text:note-citation><text:note-body><text:p>Foot words tapir</text:p></text:note-body></text:note>';
foreach (array('note' => array($note, 'Foot words tapir'), 'comment' => array('<office:annotation office:name="0"><dc:creator>A. Author</dc:creator><text:p>Check with okapi</text:p></office:annotation>', 'Check with okapi'),
    'shape' => array('<draw:custom-shape draw:style-name="g1"><text:p>Shape words ibex</text:p><draw:enhanced-geometry/></draw:custom-shape>', 'Shape words ibex'), 'box' => array('<draw:frame><draw:text-box><text:p>Box words lemur</text:p></draw:text-box></draw:frame>', 'Box words lemur')) as $k => $x) {
    $r = R(fs_odt(sprintf($fp, $x[0])), 'a.odt'); $BODIES['fs_odt_' . $k] = $r['body'];
    A('FS-odt-' . $k . '-leaves-its-sentence-whole', $r['body'] === "The sponsor approved this.\n" . $x[1] . "\nNext line", json_encode($r['body']));
}
$r = R(fs_odt(fs_fill('<text:p text:style-name="%"><text:span text:style-name="T1"/></text:p>', 19000) . '<text:p>The sponsor ' . str_replace('<text:note-body>', '<text:note-body>' . fs_fill('<text:p text:style-name="%"><text:span text:style-name="T1"/></text:p>', 16000), $note) . 'approved this.</text:p>'), 'a.odt');
$in = function ($x, $tag) { return function_exists('pnbft_inside') ? pnbft_inside($x, strlen($x), $tag) : null; };   // is the end of $x inside an element $tag?
A('FS-odt-closed-in-itself-is-not-open', $in('<office:forms a="1"/><text:p></text:p>', 'office:forms') === false && $in('<text:note a="1"><text:p></text:p>', 'text:note ') === true && $in('<text:note a="1"><text:p></text:p></text:note>', 'text:note ') === false);
A('FS-odt-note-across-two-pieces', $r['state'] === 'ok' && $r['flat'] === 'The sponsor approved this. Foot words tapir', said($r) . ' ' . json_encode($r['body']));
$fill = '<text:p text:style-name="%"><text:span text:style-name="T1"/></text:p>'; $r = R(fs_odt(fs_fill($fill, 19000) . '<text:p>The sponsor <draw:custom-shape draw:style-name="g1">' . fs_fill($fill, 16000) . '<text:p>Shape words ibex</text:p></draw:custom-shape>approved this.</text:p>'), 'a.odt');
A('FS-odt-shape-across-two-pieces', $r['state'] === 'ok' && $r['flat'] === 'The sponsor approved this. Shape words ibex', said($r) . ' ' . json_encode($r['body']));
$r = R(fs_odt("<table:table table:name='Marmot table'><table:table-row><table:table-cell><text:p>Cell words</text:p></table:table-cell></table:table-row></table:table>"), 'a.odt'); A('FS-ods-table-name-in-single-quotes', $r['flat'] === 'Marmot table Cell words', json_encode($r['body']));

// text with a broken byte; JSON and XML
$es = "Jos\u{E9} Garc\u{ED}a, M\u{E9}rida. "; $say = array('a-stray-byte' => array($es . "the board\x92s \u{F1}", "Jos\u{E9} Garc\u{ED}a, M\u{E9}rida. the board\u{2019}s \u{F1}"), 'its-end-cut-off' => array($es . "words caf\xC3", "Jos\u{E9} Garc\u{ED}a, M\u{E9}rida. words caf\u{C3}"),
    'the-mark-decides' => array("\xEF\xBB\xBFone \x93quoted\x94 caf\u{E9}", "one \u{201C}quoted\u{201D} caf\u{E9}"), 'two-halves-of-a-character' => array($es . "ok \xED\xA0\xBD\xED\xB8\x80", "Jos\u{E9} Garc\u{ED}a, M\u{E9}rida. ok \u{FFFD}"),
    'counted-as-windows' => array("one \xC3\xA9 \xA9 \x93two\x94", "one \u{C3}\u{A9} \u{A9} \u{201C}two\u{201D}"), 'still-windows' => array("caf\xE9 cr\xE8me \xA9 \xC3\xA9 na\xEFve", "caf\u{E9} cr\u{E8}me \u{A9} \u{C3}\u{A9} na\u{EF}ve"));
$best = function ($fn) { $m = 9e9; for ($i = 0; $i < 4; $i++) { $t = hrtime(true); $fn(); $m = min($m, (hrtime(true) - $t) / 1e6); } return max(0.5, $m); };   // ms
foreach (array('french' => "Le num\xE9ro re\xE7u \xE0 l'\xE9cole \xE9tait \xE9lev\xE9. ", 'cyrillic' => "\xC1\xFB\xF1\xF2\xF0\xE0\xFF \xEA\xEE\xF0\xE8\xF7\xED\xE5\xE2\xE0\xFF 12. ", 'dos' => "Le num\x82ro re\x87u \x85 l'\x82cole \x82tait \x82lev\x82. ") as $k => $x) {   // the time beside that of one plain conversion: 40 to 90 times it, when each byte was converted alone
    $x = str_repeat($x, intdiv(1500000, strlen($x))); $a = $best(function () use ($x) { pnbft_cp1252($x); }); $d = $best(function () use ($x) { pnbft_text_decode($x); });
    A('FS-text-converted-once-' . $k, pnbft_text_decode($x) === pnbft_cp1252($x) && $d < 15 * $a, sprintf('%.1f ms, one conversion %.1f ms', $d, $a));
}
foreach ($say as $k => $x) { $r = R($x[0], 'a.txt'); A('FS-text-' . $k, $r['state'] === 'ok' && $r['body'] === $x[1], json_encode($r['body'], JSON_UNESCAPED_UNICODE)); }
$r = R('{"100234": "Approved", "PI": {"7": "Marmot"}, "id":123456789012345678901, "amount":1234.50, "rate": 3.0, "list": [1, 2, "a, b: {c}"], "said": "a \"quoted\" word\tand \\\\ caf\u00e9 \ud83d\ude00", "on": true, "none": null}', 'a.json'); $BODIES['fs5'] = $r['body'];
A('FS-json-names-and-numbers-as-written', !missing($r, array('100234: Approved', '7: Marmot', 'id: 123456789012345678901', 'amount: 1234.50', 'rate: 3.0')), json_encode($r['body']));
A('FS-json-strings-whole', !missing($r, array('a, b: {c}', "said: a \"quoted\" word and \\ caf\u{E9} \u{FFFD}", 'on: true', 'none: null')), json_encode($r['body'], JSON_UNESCAPED_UNICODE));
$r = R('first words' . str_repeat(str_repeat(' ', 4000) . "\n", 400) . 'last words', 'a.txt', array('max' => 5000)); A('FS-text-room-is-for-words', $r['state'] === 'ok' && $r['flat'] === 'first words last words', said($r));
$b = '{' . str_repeat(str_repeat(' ', 4000) . "\n", 400) . '"end": "finalword"}'; $r = R($b, 'a.json', array('max' => 5000));
A('FS-json-room-is-for-words', $r['state'] === 'ok' && $r['body'] === 'end: finalword', said($r));
$r = R('<?xml version="1.0"?><awards xmlns:x="urn:none" xsi:schemaLocation="nowhere"><award id="2026-1234" pi=\'Okapi\'>First <b>sentence</b> here</award><row note="budget &gt; 5000 > dollars" id="A17"/><![CDATA[Budget < 5000 and rate > 3 percent]]></awards>', 'a.xml'); $BODIES['fs6'] = $r['body'];
A('FS-xml-attribute-values', !missing($r, array('First sentence here', '2026-1234 Okapi', 'budget > 5000 > dollars A17')) && !present($r, array('urn:none', 'nowhere', 'pi=')), json_encode($r['body']));
A('FS-xml-less-than-in-cdata', !missing($r, array('Budget < 5000 and rate > 3 percent')), json_encode($r['body']));
$r = R('<r><![CDATA[a < b]]><n>between</n><![CDATA[' . str_repeat('Rates below 5 < 6 percent. ', 42000) . 'last < words]]><n>after it</n></r>', 'a.xml', array('max' => 2000000)); A('FS-xml-long-cdata', $r['state'] === 'ok' && strpos($r['body'], 'a < b between Rates below 5 < 6') === 0 && substr($r['body'], -21) === 'last < words after it' && pnbft_len($r['body']) > 1100000, said($r) . ' ' . json_encode(substr($r['body'], 0, 60)));
$r = R(file_get_contents($H . '/fxh/h_xfa.pdf'), 'h_xfa.pdf');
A('FS-xml-a-pdf-form-as-before', !present($r, array('form1')), json_encode($r['body']));

// a damaged zip part: the words before the spot are kept, and the file is not called whole
$x = ''; for ($i = 0; $i < 12000; $i++) $x .= fs_wp('line ' . $i . ' ' . substr(md5((string)$i), 0, 12));
$x = '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' . $x . '</w:body></w:document>'; $z = gzdeflate($x, 6);
$rawzip = function ($data, $crc = null) use ($x) {
    $rel = fs_rels(array(array('officeDocument', 'word/document.xml'))); $out = ''; $cd = '';
    foreach (array(array('_rels/.rels', $rel, 0, strlen($rel), crc32($rel)), array('word/document.xml', $data, 8, strlen($x), $crc === null ? crc32($x) : $crc)) as $e) {
        $cd .= "PK\x01\x02" . pack('vvvvvvVVVvvvvvVV', 20, 20, 0, $e[2], 0, 0, $e[4], strlen($e[1]), $e[3], strlen($e[0]), 0, 0, 0, 0, 0, strlen($out)) . $e[0];
        $out .= "PK\x03\x04" . pack('vvvvvVVVvv', 20, 0, $e[2], 0, 0, 0, strlen($e[1]), $e[3], strlen($e[0]), 0) . $e[0] . $e[1];
    }
    return $out . $cd . "PK\x05\x06" . pack('vvvvVVv', 0, 0, 2, 2, strlen($cd), strlen($out), 0);
};
$last = function ($r) { return preg_match_all('/line (\d+)/', $r['body'], $m) ? (int)end($m[1]) : -1; };
$hurt = function ($at) use ($z) { for ($k = 0; $k < 40; $k++) $z[$at + $k] = "\xFF"; return $z; };
$r = R($rawzip($z), 'a.docx'); A('FS-zip-sound-is-whole', $r['state'] === 'ok' && $last($r) === 11999, said($r));
$at = 5 * 16384 + 12000; $r = R($rawzip($hurt($at)), 'a.docx'); $ctx = inflate_init(ZLIB_ENCODING_RAW); $n = substr_count(inflate_add($ctx, substr($z, 0, $at), ZLIB_SYNC_FLUSH), '</w:p>');
A('FS-zip-damaged-is-not-whole', $r['state'] === 'cut' && $r['why'] === '', said($r));
A('FS-zip-damaged-keeps-up-to-the-spot', $last($r) >= $n - 8 && $last($r) <= $n + 40, $last($r) . ' of ' . $n);
$r = R($rawzip($hurt(3000)), 'a.docx'); A('FS-zip-damaged-though-it-unpacks', $r['state'] === 'cut' && $last($r) > 20, said($r));   // (this spot unpacks to other words: only the checksum tells)
$ctx = deflate_init(ZLIB_ENCODING_RAW); $n = strpos($x, '</w:p>', 700000) + 6; $r = R($rawzip(deflate_add($ctx, substr($x, 0, $n), ZLIB_FULL_FLUSH) . str_repeat("\xFF", 50000)), 'a.docx'); $n = substr_count($x, '</w:p>', 0, $n);   // no unpacker goes past this spot
A('FS-zip-refused-midway-keeps-what-is-before', $r['state'] === 'cut' && $r['why'] === '' && $last($r) >= $n - 4 && $last($r) < $n, said($r) . ' ' . $last($r) . ' of ' . $n);
$r = R($rawzip($z, 0), 'a.docx'); $r2 = R($rawzip(substr($z, 0, 100000), 0), 'a.docx'); A('FS-zip-no-checksum-given', $r['state'] === 'ok' && $r2['state'] === 'cut' && $last($r2) > 100, said($r) . ' ' . said($r2));
$r = R($rawzip($hurt(0)), 'a.docx'); A('FS-zip-damaged-from-the-start-failed', $r['state'] === 'failed', said($r));
$r = R($rawzip(substr($z, 0, 100000)), 'a.docx'); A('FS-zip-end-missing', $r['state'] === 'cut' && $last($r) > 100, said($r));
$r = R($rawzip(gzdeflate(substr($x, 0, 400000), 6)), 'a.docx'); A('FS-zip-ends-too-soon', $r['state'] === 'cut' && $last($r) > 100, said($r));
// a part of its own (a chart, a header, a sheet) damaged from its first byte: the parts after it are read all the same
$spoil = function (array $parts, array $which) { $b = mkzip($parts); foreach ($which as $p) { $q = strpos($b, $p) - 30; $l = unpack('vm/x16/vn/ve', substr($b, $q + 8, 22)); if ($l['m'] !== 8) return 'not packed: ' . $p; $q += 30 + $l['n'] + $l['e']; $b[$q] = $b[$q + 1] = "\xFF"; } return $b; };
$pad = fs_fill('<!--%-->', 60); $S = ' xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'; $wp = ' xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'; $sheet = function ($t) use ($S, $pad) { return "<worksheet$S>$pad<sheetData><row><c t=\"inlineStr\"><is><t>$t</t></is></c></row></sheetData></worksheet>"; };
$book = array('_rels/.rels' => fs_rels(array(array('officeDocument', 'xl/workbook.xml'))), 'xl/workbook.xml' => "<workbook$S xmlns:r=\"$FSR\">$pad<sheets><sheet name=\"One\" r:id=\"rId1\"/><sheet name=\"Two\" r:id=\"rId2\"/></sheets></workbook>", 'xl/_rels/workbook.xml.rels' => fs_rels(array(array('worksheet', 'worksheets/sheet1.xml'), array('worksheet', 'worksheets/sheet2.xml'), array('styles', 'styles.xml'))),
    'xl/worksheets/sheet1.xml' => $sheet('Quokka first'), 'xl/worksheets/sheet2.xml' => $sheet('Quokka second'), 'xl/styles.xml' => "<styleSheet$S>$pad</styleSheet>", 'xl/charts/chart1.xml' => $deck['ppt/charts/chart1.xml'], 'xl/threadedComments/t1.xml' => "<ThreadedComments>$pad<text>Thread words</text></ThreadedComments>", 'xl/comments1.xml' => str_replace('</commentList>', $pad . '</commentList>', $cx));
$word = array('_rels/.rels' => fs_rels(array(array('officeDocument', 'word/document.xml'))), 'word/document.xml' => "<w:document$wp>$pad" . fs_wp('Body words okapi') . '</w:document>', 'word/_rels/document.xml.rels' => fs_rels(array(array('footnotes', 'footnotes.xml'), array('header', 'header1.xml'), array('chart', 'charts/chart1.xml'), array('diagramData', 'diagrams/data1.xml'))),
    'word/footnotes.xml' => "<w:footnotes$wp>$pad" . fs_wp('Foot words tapir') . '</w:footnotes>', 'word/header1.xml' => "<w:hdr$wp>$pad" . fs_wp('Header words yak') . '</w:hdr>', 'word/charts/chart1.xml' => $deck['ppt/charts/chart1.xml'], 'word/diagrams/data1.xml' => $smart);
$deck['ppt/presentation.xml'] = str_replace('</p:', $pad . '</p:', $deck['ppt/presentation.xml']);
foreach (array('pptx-chart' => array($deck, 'ppt/charts/chart1.xml', array('First words narwhal', 'Slide words walrus')), 'pptx-slide' => array($deck, 'ppt/slides/slide2.xml', array('Slide words walrus', 'Gibbon awards')), 'pptx-order' => array($deck, 'ppt/presentation.xml', array('Slide words walrus First words narwhal')), 'pptx-list-of-parts' => array($deck, 'ppt/slides/_rels/slide2.xml.rels', array('First words narwhal', 'Slide words walrus')),
    'xlsx-workbook' => array($book, 'xl/workbook.xml', array('Quokka first Quokka second')), 'xlsx-thread' => array($book, 'xl/threadedComments/t1.xml', array('Quokka second', 'Cell remark capybara')), 'xlsx-chart' => array($book, 'xl/charts/chart1.xml', array('Quokka first', 'Quokka second', 'Cell remark capybara')), 'xlsx-comments' => array($book, 'xl/comments1.xml', array('Quokka first', 'Quokka second', 'Gibbon awards')), 'xlsx-sheet' => array($book, 'xl/worksheets/sheet1.xml', array('One', 'Quokka second', 'Cell remark capybara')), 'xlsx-styles' => array($book, 'xl/styles.xml', array('Quokka first', 'Quokka second')),
    'word-notes' => array($word, 'word/footnotes.xml', array('Body words okapi', 'Header words yak', 'Gibbon awards')), 'word-chart' => array($word, 'word/charts/chart1.xml', array('Body words okapi', 'Header words yak', 'Associate Dean Okapi'))) as $k => $x) {
    $r = R($spoil($x[0], array($x[1])), 'a.' . strtr(strtok($k, '-'), array('word' => 'docx'))); A('FS-damaged-' . $k . '-leaves-the-rest', $r['state'] === 'cut' && $r['why'] === 'zip: entry damaged' && !missing($r, $x[2]), said($r) . ' ' . json_encode($r['body']));
}
$r = R($spoil($deck, array('ppt/slides/slide1.xml', 'ppt/slides/slide2.xml', 'ppt/charts/chart1.xml')), 'a.pptx'); $r2 = R($spoil($word, array('word/document.xml')), 'a.docx');
A('FS-damaged-all-of-it-failed', $r['state'] === 'failed' && $r['why'] === 'zip: entry damaged' && $r2['state'] === 'failed', said($r) . ' ' . said($r2));   // never "no words in it", nor a document read by its page header alone
// the last reading: damaged before its first word it could not be read; it is never "no words in it"
$raw1 = function ($xml, $data = null, $crc = null) {   // an OpenDocument file of one part, its packed bytes and its checksum as given
    if ($data === null) $data = gzdeflate($xml, 6); if ($crc === null) $crc = crc32($xml); $n = 'content.xml';
    $l = "PK\x03\x04" . pack('vvvvvVVVvv', 20, 0, 8, 0, 0, $crc, strlen($data), strlen($xml), strlen($n), 0) . $n . $data;
    $c = "PK\x01\x02" . pack('vvvvvvVVVvvvvvVV', 20, 20, 0, 8, 0, 0, $crc, strlen($data), strlen($xml), strlen($n), 0, 0, 0, 0, 0, 0) . $n;
    return $l . $c . "PK\x05\x06" . pack('vvvvVVv', 0, 0, 1, 1, strlen($c), strlen($l), 0);
};
$none = '<office:document-content><office:automatic-styles>' . fs_fill('<style:style style:name="%"/>', 3000) . '</office:automatic-styles><office:body><office:text>%s</office:text></office:body></office:document-content>'; $late = sprintf(str_replace('%"', '%%"', $none), '<text:p>Late words okapi</text:p>'); $none = str_replace('%s', '<draw:image/>', $none);
$dctx = deflate_init(ZLIB_ENCODING_RAW); $bad = array();
foreach (array('midway' => $raw1($late, deflate_add($dctx, substr($late, 0, 30000), ZLIB_FULL_FLUSH) . str_repeat("\xFF", 20000)), 'its end missing' => $raw1($late, substr(gzdeflate($late, 6), 0, 20000)), 'only the checksum tells' => $raw1($none, null, 12345)) as $k => $b) {
    $r = R($b, 'a.odt'); if ($r['state'] !== 'failed' || $r['why'] !== 'damaged, no words could be read' || $r['body'] !== '') $bad[] = $k . ': ' . said($r); }
A('FS-damaged-before-its-first-word', !$bad, implode(' | ', $bad));
$r = R($raw1($none), 'a.odt'); $r2 = R($raw1($late), 'a.odt'); $r3 = R($raw1($late, null, 12345), 'a.odt'); A('FS-sound-without-words-is-none', $r['state'] === 'none' && $r['why'] === '' && $r2['state'] === 'ok' && $r3['state'] === 'cut' && $r3['why'] === '' && $r3['flat'] === 'Late words okapi', said($r) . ' ' . said($r2) . ' ' . said($r3));
$b = mkzip($deck); $r = R($b, 'a.pptx'); $q = strrpos($b, "PK\x01\x02"); $b[$q] = 'x'; $r2 = R($b, 'a.pptx'); A('FS-zip-list-of-parts-cut-short', $r['state'] === 'ok' && $r2['state'] === 'cut' && $r2['why'] === '', said($r) . ' ' . said($r2));
$odt = array('mimetype' => 'application/vnd.oasis.opendocument.text', 'META-INF/manifest.xml' => '<manifest:manifest>' . $pad . '</manifest:manifest>', 'content.xml' => '<office:document-content><office:body><office:text><text:p>Body words okapi</text:p></office:text></office:body></office:document-content>');
$r = R(mkzip($odt), 'a.odt'); $r2 = R($spoil($odt, array('META-INF/manifest.xml')), 'a.odt'); A('FS-odf-list-of-parts-damaged', $r['state'] === 'ok' && $r2['state'] === 'cut' && $r2['flat'] === 'Body words okapi', said($r) . ' ' . said($r2));

// a piece without a place to cut is looked at again a few times, not at every step, and the clock with it; then as before
$x = '<a>' . str_repeat(fs_fill('<b c="%"/>', 2600), 100) . '</a>'; $b = $raw1($x); $e = pnbft_zip_dir($b)['content.xml']; $n = 0; $got = array();
$run = new PnbFtRun(60, 1000000); pnbft_zip_feed($b, $e, $run, function ($s) use (&$n) { $n++; return false; }, function ($s) use (&$got) { $got[] = strlen($s); });
A('FS-long-piece-looked-at-a-few-times', $n <= 12 && $got === array(strlen($x)) && strlen($x) > 10000000, $n . ' looks, ' . json_encode($got));
$n = 0; $got = array(); pnbft_zip_feed($b, $e, $run, function ($s) use (&$n) { return ++$n === 1 ? false : strrpos($s, '/>') + 2; }, function ($s) use (&$got) { $got[] = strlen($s); }); $g = array_slice($got, 1);
A('FS-pieces-small-again-after-a-long-one', array_sum($got) === strlen($x) && count($g) > 2 && max($g) < 2300000 && $got[0] > 2600000, json_encode($got));
$n = 0; $why = ''; $run = new PnbFtRun(60, 1000000); try { pnbft_zip_feed($b, $e, $run, function ($s) use (&$n, $run) { $n++; $run->until = 0; return false; }, function ($s) { }); } catch (PnbFtStop $t) { $why = $t->getMessage(); }
A('FS-long-piece-keeps-to-its-time', $n === 1 && $why === 'time', $n . ' looks, ' . $why);
$x = '<draw:text-box>' . str_repeat('<text:p>a</text:p>', 160000) . '</draw:text-box>'; if (function_exists('memory_reset_peak_usage')) memory_reset_peak_usage(); $m = memory_get_usage(); $y = pnbft_lift($x, array('draw:text-box'), array('text:p')); $m = (memory_get_peak_usage() - $m) / 1048576;
A('FS-tags-past-counting-left-in-place', $y === $x && $m < 10, sprintf('%.0f MB', $m)); $x = $y = null;

// OpenDocument: what a sheet's cells said before a change, a picture's name and words, who wrote a comment: not words of the document
$old = function ($n) { $o = ''; for ($i = 0; $i < $n; $i++) $o .= '<table:cell-content-change table:id="ct' . $i . '"><office:change-info><dc:creator>P</dc:creator></office:change-info><table:previous><table:change-track-table-cell><text:p>Oldvalue ' . md5((string)$i) . '</text:p></table:change-track-table-cell></table:previous></table:cell-content-change>'; return '<table:tracked-changes>' . $o . '</table:tracked-changes>'; };
$sheet1 = '<table:table table:name="One"><table:table-row><table:table-cell><text:p>new value</text:p></table:table-cell></table:table-row></table:table>'; $r = R(fs_odt($old(2) . $sheet1), 'a.ods'); $r2 = R(fs_odt($old(11000) . $sheet1), 'a.ods');
A('FS-ods-recorded-changes', $r['state'] === 'ok' && $r['flat'] === 'One new value' && $r2['state'] === 'ok' && $r2['flat'] === 'One new value', json_encode($r['body']) . ' ' . said($r2) . ' ' . json_encode(substr($r2['body'], 0, 80)));
$r = R(fs_odt('<text:p>Paragraph <draw:frame><draw:image/><svg:title>Budget logo</svg:title><svg:desc>Alt words</svg:desc></draw:frame>begins<office:annotation office:name="0"><dc:creator>A. Author</dc:creator><loext:sender-initials>PPX</loext:sender-initials><text:p>comment words</text:p></office:annotation> here.</text:p>'), 'a.odt');
A('FS-odt-picture-name-and-initials', $r['body'] === "Paragraph begins here.\ncomment words", json_encode($r['body']));

// an old Office file cut short, its tables in front as some exporters write them (Office writes them last): read in part, or not at all
$ole = function ($name, $data) {
    $data = str_pad($data, max(4096, 512 * intdiv(strlen($data) + 511, 512)), "\0"); $ns = intdiv(strlen($data), 512); $nf = 1; while ($nf * 128 < $nf + 1 + $ns) $nf++;
    $fat = str_repeat(pack('V', 0xFFFFFFFD), $nf) . pack('V', 0xFFFFFFFE); for ($i = 1; $i <= $ns; $i++) $fat .= pack('V', $i === $ns ? 0xFFFFFFFE : $nf + 1 + $i);
    $ent = function ($n, $type, $child, $start, $size) { $u = mb_convert_encoding($n, 'UTF-16LE', 'UTF-8') . "\0\0"; return str_pad($u, 64, "\0") . pack('vCCVVV', strlen($u), $type, 1, 0xFFFFFFFF, 0xFFFFFFFF, $child) . str_repeat("\0", 36) . pack('VVV', $start, $size, 0); };
    return "\xD0\xCF\x11\xE0\xA1\xB1\x1A\xE1" . str_repeat("\0", 16) . pack('vvvvv', 0x3E, 3, 0xFFFE, 9, 6) . str_repeat("\0", 6) . pack('VVVVVVVVV', 0, $nf, $nf, 0, 4096, 0xFFFFFFFE, 0, 0xFFFFFFFE, 0) . str_pad(pack('V*', ...range(0, $nf - 1)), 436, "\xFF")
        . str_pad($fat, 512 * $nf, "\xFF") . str_pad($ent('Root Entry', 5, 1, 0xFFFFFFFE, 0) . $ent($name, 2, 0xFFFFFFFF, $nf + 1, strlen($data)), 512, "\0") . $data;
};
$xr = function ($t, $d) { return pack('vv', $t, strlen($d)) . $d; }; $bof = $xr(0x0809, pack('vvvvVV', 0x0600, 0x0010, 0, 0, 0, 0)); $eof = $xr(0x000A, ''); $cell = function ($r, $t) use ($xr) { return $xr(0x0204, pack('vvvv', $r, 0, 0, strlen($t)) . "\0" . $t); };
$x = $bof; for ($i = 0; $i < 1500; $i++) $x .= $cell($i, 'cell' . $i . ' ' . substr(md5((string)$i), 0, 12)); $x .= $eof; $b = $ole('Workbook', $x); $last5 = function ($r) { return preg_match_all('/cell(\d+)/', $r['body'], $m) ? (int)end($m[1]) : -1; };
$r = R($b, 'a.xls'); $r2 = R(substr($b, 0, intdiv(strlen($b) * 6, 10)), 'a.xls'); A('FS-old-office-cut-short', $r['state'] === 'ok' && $last5($r) === 1499 && $r2['state'] === 'cut' && $r2['why'] === '' && $last5($r2) > 700 && $last5($r2) < 1000, said($r) . ' ' . said($r2) . ' ' . $last5($r2));
$r = R(substr($b, 0, strpos($b, 'cell0') - 2), 'a.xls'); A('FS-old-office-cut-before-its-words', $r['state'] === 'failed' && $r['why'] === 'damaged, no words could be read', said($r));

// a long text box in an old workbook goes on over several records: one byte a letter, two, or changing between them; the formats' record after them and the cell behind it as before
$t = ''; for ($i = 0; $i < 2500; $i++) $t .= 'word' . $i . ' '; $u = function ($s) { return mb_convert_encoding($s, 'UTF-16LE', 'UTF-8'); }; $txo = function ($n) use ($xr) { return $xr(0x01B6, pack('vvvvvvvv', 0, 0, 0, 0, 0, $n, 16, 0) . "\0\0"); }; $fmt = $xr(0x3C, pack('vvVvvV', 0, 0, 0, strlen($t), 0, 0));
$one = function ($s) use ($xr) { $o = ''; foreach (str_split($s, 8223) as $p) $o .= $xr(0x3C, "\0" . $p); return $o; }; $two = ''; foreach (str_split($u($t), 8222) as $p) $two .= $xr(0x3C, "\1" . $p); $bad = array();
foreach (array('one byte' => $one($t), 'two bytes' => $two, 'changing' => $xr(0x3C, "\0" . substr($t, 0, 8000)) . $xr(0x3C, "\1" . $u(substr($t, 8000, 4000))) . $one(substr($t, 12000)), 'an empty record between' => $xr(0x3C, "\0" . substr($t, 0, 8000)) . $xr(0x3C, '') . $one(substr($t, 8000))) as $k => $c) {
    $run = new PnbFtRun(20, 1000000); pnbft_xls(new FsOle('Workbook', $bof . $txo(strlen($t)) . $c . $fmt . $cell(0, 'the cell') . $eof), $run); $w = trim(preg_replace('/\s+/', ' ', $run->text())); if ($w !== $t . 'the cell') $bad[] = $k . ': ' . strlen($w) . ' of ' . strlen($t . 'the cell') . ', ends ' . json_encode(substr($w, -30)); }
foreach (array('no record' => '', 'one with nothing in it' => $xr(0x3C, '')) as $k => $c) { $run = new PnbFtRun(20, 1000000); pnbft_xls(new FsOle('Workbook', $bof . $txo(10) . $c . $cell(0, 'the cell') . $eof), $run); if (trim($run->text()) !== 'the cell') $bad[] = $k . ': ' . json_encode($run->text()); }
A('FS-xls-long-text-box', !$bad, implode(' | ', $bad));

// the two halves of a character in JSON that is read as it stands (one object a line): one mark, as in a small file
$r = R("{\"a\":\"launch \\ud83d\\ude80 day caf\\u00e9\"}\n{\"a\":\"second line\"}\n", 'a.json'); $r2 = R('[{"a":"launch \ud83d\ude80 day caf\u00e9"}]', 'a.json'); A('FS-json-two-halves-a-line', !missing($r, array("launch \u{FFFD} day caf\u{E9}", 'second line')) && !missing($r2, array("launch \u{FFFD} day caf\u{E9}")), json_encode(array($r['body'], $r2['body']), JSON_UNESCAPED_UNICODE));

// a form's fields: one that is hidden or only on paper, and a password (stars on the page; its mark may stand on the field above), are not read; one shown twice is read once
$w = function ($d) { return '<</Type/Annot/Subtype/Widget/Rect[100 100 300 120]' . $d . '>>'; };
fseq('FS-fields-hidden-or-starred', fspdf(fsat(72, 700, 12, 'Page words'), array('objs' => array(60 => '<</FT/Tx/T(a)/V(SEENVALUE)>>', 61 => '<</FT/Tx/Ff 8192/T(p)/V(PASSVALUE)>>', 62 => '<</FT/Tx/Ff 8192/T(q)>>'),
    'annots' => array($w('/F 2/Parent 60 0 R'), $w('/F 4/Parent 60 0 R'), $w('/F 6/FT/Tx/V(HIDDENVALUE)'), $w('/F 36/FT/Tx/V(PRINTEDVALUE)'), $w('/F 4/Parent 61 0 R'), $w('/F 4/Parent 62 0 R/V(PASSABOVE)'), $w('/F 4/FT/Tx/Ff 4096/V(MANY LINES)')))), array('Page words', 'SEENVALUE', 'MANY LINES'));
$WARN = array_values(array_filter($WARN, function ($w) { return strpos($w, 'inflate_add(): data error') !== 0; }));   // the reader's own @: this handler hears them all the same

// what a search looks for
$bad = array();
foreach (array('Exhibit B' => array('exhibit', 'b'), 'Phase 2, Part C' => array('phase', '2', 'part', 'c'), 'C++ code' => array('c++', 'code'), '5% of (b) #5 $5' => array('5%', 'of', 'b', '#5', '$5'), 'a' => array('a'), 'budget - 2026' => array('budget', '2026'), '&' => array('&'),
    'R & D' => array('r', 'd'), '"&" pepper' => array('pepper'), "party \u{1F600}" => array('party'), '"Exhibit C" b, 2026 2026' => array('exhibit c', 'b', '2026'), '""' => array(), ' ' => array(), "\u{201C}brown fox\u{201D} ran" => array('brown fox', 'ran')) as $q => $w) { $l = null; $g = pnbft_terms($q, $l); if ($g !== $w || $l !== array()) $bad[] = $q . ' ' . json_encode(array($g, $l)); }
A('FS-terms-no-word-dropped', !$bad && pnbft_terms('Exhibit B') === array('exhibit', 'b'), implode(' | ', $bad));
$l = null; $g = pnbft_terms('one two three four five six seven eight nine ten eleven twelve Thirteen "Four Teen" one thirteen', $l);
A('FS-terms-past-twelve-named', count($g) === 12 && $g[11] === 'twelve' && $l === array('Thirteen', 'Four Teen'), json_encode(array($g, $l)));
$l = null; $g = pnbft_terms(str_repeat('word ', 1000) . 'z', $l); A('FS-terms-too-long-said', $g === array('word') && $l === array("\u{2026}"), json_encode($l));
$l = null; $g = pnbft_terms(str_repeat('longer', 60) . ' and more words after the two hundredth character', $l); A('FS-terms-after-200-characters', count($g) === 9 && pnbft_len($g[0]) === 200 && $g[8] === 'character' && $l === array(), json_encode($g));
$bad = array(); foreach (array('b' => '11', '5%' => '11', 'c++' => '11', 'exhibit b' => '01', 'b flat' => '10', 'budget' => '00', "b's" => '00', '2026' => '00', "\u{E9}" => '11') as $t => $w) if (implode('', array_map('intval', function_exists('pnbft_term_edges') ? pnbft_term_edges($t) : array())) !== $w) $bad[] = $t;
A('FS-terms-whole-words', !$bad, implode(' | ', $bad));
$sn = function ($w, $t, $a = false, $b = false) { $o = ''; foreach (pnbft_snippet($w, $t, $a, $b) as $x) $o .= $x[1] ? '[' . $x[0] . ']' : $x[0]; return $o; };
A('FS-snippet-marks-whole-words', $sn('Abbey budget, exhibit B (b) tab', array('b')) === 'Abbey budget, exhibit [B] ([b]) tab', $sn('Abbey budget, exhibit B (b) tab', array('b')));
A('FS-snippet-marks-other-words-inside-too', $sn('Two budgets here', array('budget')) === 'Two [budget]s here', $sn('Two budgets here', array('budget')));

// ---------------------------------------------------------------- Z: the fold, warnings
done:
$bad = array();
foreach ($BODIES as $name => $b) {
    $f = pnbft_fold($b);
    if (pnbft_len($f) !== pnbft_len($b) || ($b !== '' && $f === '')) $bad[] = $name . ' ' . pnbft_len($b) . '/' . pnbft_len($f);
}
A('Z-fold-keeps-each-length', count($BODIES) > 25 && !$bad, count($BODIES) . ' texts; ' . implode(', ', array_slice($bad, 0, 5)));
A('Z-fold-folds', pnbft_fold('Ångström CAFÉ Œuvre') === (function_exists('penumbra_fold') ? 'angstrom cafe œuvre' : mb_strtolower('Ångström CAFÉ Œuvre')) || pnbft_fold('CAFÉ') === 'cafe', pnbft_fold('Ångström CAFÉ Œuvre'));
A('Z-no-php-warnings', !$WARN, implode(' / ', array_slice($WARN, 0, 5)));
printf("peak memory %.1f MB\n", memory_get_peak_usage(true) / 1048576);
echo "PASS: $P   FAIL: $F\n";
echo 'RESULT: ' . ($F ? 'RED' : 'GREEN') . "\n";
exit($F ? 1 : 0);
