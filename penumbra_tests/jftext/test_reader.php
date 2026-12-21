<?php
// jftext reader suite (2026-12-19): penumbra_filetext.php, the reader behind "search inside files" - the words it takes from
// each kind of file, what it leaves out, and its limits (time, size, memory, passwords, broken files).
//   php -n -d extension_dir=<php>/ext -d extension=mbstring -d extension=zip -d extension=openssl test_reader.php [<app dir>]
//   (no app dir: live; run.py does this). Fixtures, all made for this suite (no real documents):
//     fx/   Word, Excel, PowerPoint and LibreOffice files (gen/office_fx.ps1 of the build), their PDFs, an Edge-printed PDF;
//           *_pw saved with a password
//     fxh/  hand-made PDFs: filters, fonts, object streams, RC4 / AES encryption, broken and hostile files; expect.json
//           says what each must and must not give
//     fxt/  a text in five encodings, CSV, JSON, XML, and a zip bomb (a .docx of 900 KB that unpacks to gigabytes)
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
        'Serif face words Quetzal with H2O and E=mc2.', "Emoji \u{1F600}", '中文字符 日本語 한국어', 'Gharial', 'Second page words Fossa'),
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

// ---------------------------------------------------------------- Z: the fold, warnings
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
