<?php
// jftext reader suite, section E (2026-12-25, jfkinds): emails, .eml written out here, .msg in fxe/ (gen_msg.py there makes them).
// Not run by itself: php ... test_reader.php <app dir> mail
date_default_timezone_set('America/New_York');   // as the app
$exp = json_decode((string)@file_get_contents($H . '/fxe/expect.json'), true);
A('E-expect-there', is_array($exp) && count($exp) === 18, is_array($exp) ? count($exp) . ' entries' : 'no expect.json');
foreach ((array)$exp as $name => $e) {
    $r = R((string)@file_get_contents($H . '/fxe/' . $name), $name, array(), 'application/vnd.ms-outlook');
    $BODIES[$name] = $r['body'];
    $miss = missing($r, $e['has']); $has = present($r, $e['not']);
    A('E-read-' . $name, $r['state'] === $e['state'] && $r['kind'] === 'ole' && !$miss && !$has, said($r) . ($miss ? ' missing: ' . implode(' | ', $miss) : '') . ($has ? ' has: ' . implode(' | ', $has) : '') . ' ' . json_encode($r['flat']));
}
$bad = array();   // cut anywhere: said, unless none of its words is lost
foreach (array('m_unicode', 'm_html', 'm_latin', 'm_inside', 'm_rtf', 'm_wide_sectors') as $k) {
    $m = (string)@file_get_contents($H . '/fxe/' . $k . '.msg'); $whole = pnbft_read($m, '', 'x.msg')['body']; $n = 0;
    for ($at = strlen($m) - 64; $at > 600; $at -= max(64, intdiv(strlen($m), 150))) { $r = pnbft_read(substr($m, 0, $at), '', 'x.msg'); $n++; if (!in_array($r['state'], array('cut', 'failed'), true) && $r['body'] !== $whole) $bad[] = "$k at $at: " . $r['state']; }
    if ($n < 70 || $whole === '') $bad[] = "$k: $n cuts";
}
$m = (string)@file_get_contents($H . '/fxe/m_unicode.msg'); $r = R(substr_replace($m, pack('V', 0xFFFFFF), 0x4C, 4), 'cut.msg');   // the table of what follows what is not there: only the first few streams are found
if (!in_array($r['state'], array('cut', 'failed'), true)) $bad[] = 'no table: ' . said($r);
$m = (string)@file_get_contents($H . '/fxe/m_long.msg'); $n = strlen($m) > 0x200 ? unpack('V', substr($m, 0x2C, 4))[1] : 0;   // above 64 KB that table has parts: one of them lost
for ($i = 0; $i < $n; $i++) { $r = R(substr_replace($m, pack('V', 0xFFFFFFFF), 0x4C + 4 * $i, 4), 'cut.msg'); if (!in_array($r['state'], array('cut', 'failed'), true)) $bad[] = "table part $i: " . said($r); }
if ($n < 2) $bad[] = 'a table of ' . $n . ' part(s)';
A('E-msg-cut-short-said', !$bad, count($bad) . ': ' . implode(' | ', array_slice($bad, 0, 6)));
function E($head, $body = '', array $o = array()) {   // a mail of these headers and this body, line ends as mail has them
    return R(str_replace("\n", empty($o['lf']) ? "\r\n" : "\n", $head . "\n\n") . (empty($o['raw']) ? str_replace("\n", empty($o['lf']) ? "\r\n" : "\n", $body) : $body), 'mail.eml', $o, 'message/rfc822');
}
function eq($id, $r, $want, $state = 'ok') { A($id, $r['state'] === $state && $r['kind'] === 'mail' && $r['flat'] === $want, said($r) . ' ' . json_encode($r['flat'], JSON_UNESCAPED_UNICODE)); $GLOBALS['BODIES'][$id] = $r['body']; }
$MH = "Subject: Yak\nFrom: a@b.c"; $mh = 'Yak a@b.c ';
// headers: the subject first, then who, to whom and when; words in their encodings; a long line folded; each said once
eq('E-headers', E("Date: Mon, 22 Dec 2025 10:15:00 -0500 (EST)\nMessage-ID: <1@x>\nX-Spam: junk\nTo: \"Lee, Kim\" <kim@example.edu>,\n\tRay <ray@example.edu>\nFrom: Sam <s@example.edu>\nCc: dean@example.edu\nSender: Sam <s@example.edu>\nSubject: Fit test\n for May", 'Hi there.'),
    'Fit test for May Sam <s@example.edu> "Lee, Kim" <kim@example.edu>, Ray <ray@example.edu> dean@example.edu Monday, December 22, 2025 10:15 AM (12/22/2025) Hi there.');
eq('E-headers-encoded', E("Subject: =?utf-8?Q?R=C3=A9sum=C3=A9_of?= =?UTF-8?B?IEpvc8M=?=\n =?utf-8?B?qQ==?= plain =?iso-8859-1?q?caf=E9?=\nFrom: =?windows-1251?B?yujs?= <kim@example.edu>", 'x yz'), "Résumé of José plain café Ким <kim@example.edu> x yz");
eq('E-headers-sender-and-hidden', E("Subject: Yak\nFrom: a@b.c\nSender: desk@example.edu\nBcc: hidden@example.edu\nDate: Mon, 22 Dec 2025 10:15:00 -0500 (Eastern Standard Time)"), 'Yak a@b.c desk@example.edu hidden@example.edu Monday, December 22, 2025 10:15 AM (12/22/2025)');
eq('E-headers-two-sets', E("Subject: =?utf-8*en?Q?caf=C3=A9?= =?koi8-r*ru?B?8NI=?=", 'x yz'), 'caféПр x yz');   // side by side: no space between them
eq('E-headers-raw-bytes', E("Subject: Caf\xE9 list\nFrom: Jos\xC3\xA9 <j@example.edu>", 'words'), 'Café list José <j@example.edu> words');
eq('E-date-as-it-stands', E("$MH\nDate: some day in May", 'words'), $mh . 'some day in May words');
eq('E-date-in-this-time-zone', E("$MH\nDate: Tue, 23 Dec 2025 03:30:00 +0000", 'words'), $mh . 'Monday, December 22, 2025 10:30 PM (12/22/2025) words');
eq('E-line-ends-lf', E("$MH\nTo: x@y.z", "one\ntwo", array('lf' => 1)), $mh . 'x@y.z one two');
eq('E-line-ends-cr', R("Subject: Yak\rFrom: a@b.c\r\rone\rtwo", 'm.eml', array(), 'message/rfc822'), $mh . 'one two');
eq('E-line-ends-mixed', R("Subject: Yak\nFrom: a@b.c\n\none\r\n\r\ntwo", 'm.eml', array(), 'message/rfc822'), $mh . 'one two');
eq('E-mark', R("\xEF\xBB\xBFSubject: Yak\r\nFrom: a@b.c\r\n\r\nwords", 'm.eml', array(), 'message/rfc822'), $mh . 'words');
eq('E-mailbox-line-and-mark', R("\xEF\xBB\xBFFrom kim@example.edu Mon Dec 22 10:15:00 2025\nSubject: Yak\nFrom: a@b.c\n\nwords", 'm.eml', array(), 'message/rfc822'), $mh . 'words');
eq('E-headers-alone', E($MH), trim($mh));
$r = E('', ''); A('E-nothing-in-it', $r['state'] === 'none' && $r['body'] === '', said($r));
// what kind it is: the mail, not what is attached near its start; a mail saved as text is that text
$r = R("$MH\n\n%PDF-1.4 is how a PDF starts", 'm.eml'); A('E-kind-before-the-pdf', $r['kind'] === 'mail' && $r['flat'] === $mh . '%PDF-1.4 is how a PDF starts', said($r));
$r = R("$MH\n\nwords", 'mail.txt', array(), 'text/plain'); A('E-kind-text-stays-text', $r['kind'] === 'text' && strpos($r['body'], 'Subject: Yak') === 0, said($r));
// the text: its encoding and its character set, one named wrong or not at all
$cs = array(array('iso-8859-1', 'quoted-printable', "caf=E9 =96 10 =80 a long =\r\nline", 'café – 10 € a long line'), array('KOI8-R', 'base64', base64_encode("\xF0\xD2\xC9\xD7\xC5\xD4"), 'Привет'), array('"iso-2022-jp"', '7bit', "\x1B\$BF|K\\\x1B(B mail", '日本 mail'),
    array('gb2312', '8bit', "\xD6\xD0\xCE\xC4\xE9\x46", '中文镕'), array('gbk', '8bit', "\xD6\xD0\xCE\xC4\xE9", '中文?'), array('windows-1250', '8bit', "\xE8\xEC\xF8", 'čěř'), array('macintosh', '8bit', "caf\x8E", 'café'), array('x-unheard-of', '8bit', "caf\xC3\xA9", 'café'), array('us-ascii', '8bit', "caf\xE9 noir", 'café noir'), array('utf-16le', 'base64', base64_encode("w\0i\0d\0e\0"), 'wide'), array('UTF-8', 'BASE64', "Y2Fm\r\nw6k=\r\n", 'café'));
$bad = array(); foreach ($cs as $c) { $r = E("$MH\nContent-Type: text/plain; charset={$c[0]}\nContent-Transfer-Encoding: {$c[1]}", $c[2], array('raw' => 1)); if ($r['state'] !== 'ok' || $r['flat'] !== $mh . $c[3]) $bad[] = $c[0] . ': ' . json_encode($r['flat'], JSON_UNESCAPED_UNICODE); }
A('E-character-sets', !$bad, implode(' | ', $bad));
$WARN = array_values(array_filter($WARN, function ($w) { return strpos($w, 'iconv(): Wrong encoding, conversion from "x-unheard-of"') !== 0; }));   // asked with an @: the name is nobody's
A('E-code-pages', array_map('pnbft_cp_charset', array(1200, 1251, 28592, 65001, 932, 20866, 437, 0)) === array('utf-16le', 'windows-1251', 'iso-8859-2', 'utf-8', 'cp932', 'koi8-r', '', ''));
eq('E-zero-byte', E("$MH\nContent-Transfer-Encoding: quoted-printable", "one\0two =C3=A9", array('raw' => 1)), $mh . 'onetwo é');
$r = E("$MH", "caf\xC3\xA9", array('raw' => 1)); A('E-character-set-unsaid', $r['flat'] === $mh . 'café', $r['flat']);
// a page: what it shows
$page = function ($h, $more = '') use ($MH) { return E("$MH\nContent-Type: text/html$more", $h); };
eq('E-page', $page("<html><head><title>tt</title><style type='x'>.a { b: c }</style><script>var z = '<p>';</script></head><body><p>The <b>axo</b>lo<span\n class='q'>tl</span>\nis &lt;here&gt;&nbsp;&amp; na&iuml;ve &#8211; &#x263A;</p><!-- a > note --><xml><o:z>99</o:z></xml><div>one<script src=x />k<script>gone</script><br>two</div><table><tr><td>c1</td><td>c2</td></tr></table>end</body></html>"),
    $mh . 'The axolotl is <here> & naïve – ☺ onek two c1 c2 end');
eq('E-page-tags', $page('<p title="a > b" class=\'x>y\'>one</p><p title=don\'t>it\'s two</p><img alt="><p>three</p><p title="x">a < b and 5<6 <3<![if !x]>four<![endif]><o:p>five</o:p><STYLE>no</STYLE>SIX</html>'), $mh . 'one it\'s two three a < b and 5<6 <3fourfiveSIX');
eq('E-page-lines', E("$MH\nContent-Type: text/html", '<p>one</p>two<br>three<ul><li>four<li>five</ul>'), $mh . 'one two three four five');
A('E-page-lines-apart', preg_match('/one\n+two\n+three\n+four\n+five/', $page('<p>one</p>two<br>three<ul><li>four<li>five</ul>')['body']) === 1);
eq('E-page-says-its-set', $page("<meta http-equiv=Content-Type content='text/html; charset=windows-1251'><p>\xCF\xF0\xE8\xE2\xE5\xF2</p>"), $mh . 'Привет');
eq('E-page-left-open', $page('<p>first<style>.a{}'), $mh . 'first.a{}');
// a mail in parts
$mix = function ($kind, array $parts, $more = '', $end = "--=_q--\n") use ($MH) { $s = "a note for old programs\n"; foreach ($parts as $p) $s .= "--=_q\n$p\n"; return E("$MH\nContent-Type: multipart/$kind; $more boundary=\"=_q\"", $s . $end); };
$plain = "Content-Type: text/plain\n\nThe narwhal form is attached.\n"; $asPage = "Content-Type: text/html\n\n<p>The narwhal form is <i>attached</i> here.</p>\n";
eq('E-two-ways-once', $mix('alternative', array($plain, $asPage)), $mh . 'The narwhal form is attached.');
eq('E-two-ways-a-stub', $mix('alternative', array("Content-Type: text/plain\n\nSee the page.\n", $asPage)), $mh . 'The narwhal form is attached here.');
eq('E-two-ways-with-pictures', $mix('alternative', array("\nx\n", "Content-Type: multipart/related; boundary=in\n\n--in\n$asPage\n--in\nContent-Type: image/png; name=\"image001.png\"\nContent-ID: <1>\n\nabc\n--in--\n")), $mh . 'The narwhal form is attached here.');
eq('E-invitation', $mix('alternative', array($plain, "Content-Type: text/x-amp-html\n\n<html amp>twice</html>\n", "Content-Type: text/calendar\n\nBEGIN:VCALENDAR\n")), $mh . 'The narwhal form is attached.');
eq('E-invitation-alone', $mix('alternative', array("Content-Type: text/calendar\n\nSUMMARY:Fit test\n")), $mh . 'SUMMARY:Fit test');
$pdf = "Content-Type: application/pdf\nContent-Transfer-Encoding: base64\nContent-Disposition: attachment; ";
eq('E-files-named-not-read', $mix('mixed', array($plain, $pdf . "filename=\"Consent v1.2.pdf\"\n\n" . base64_encode('%PDF-1.4 secret wombat') . "\n", "Content-Type: text/plain; name=\"list.txt\"\nContent-Disposition: attachment; filename=\"list.txt\"\n\nwords of the list\n",
    "Content-Type: text/csv; name=rows.csv\n\na,b\n", "Content-Type: image/png\nContent-Disposition: inline; filename=image002.png\n\nx\n", "Content-Type: image/jpeg; name=\"IMG_1.jpg\"\n\nx\n", "Content-Type: application/octet-stream\n\nno name\n")), $mh . 'The narwhal form is attached. Consent v1.2.pdf list.txt rows.csv IMG_1.jpg');
eq('E-file-names', $mix('mixed', array($plain, $pdf . "filename*1*=%C3%A9%20of; filename*0*=utf-8''R%C3%A9sum;\n filename*2=\" Jos%41.pdf\"\n\nx\n", $pdf . "filename*=koi8-r'ru'%F0%D2.pdf\n\nx\n", $pdf . "filename=\"=?utf-8?B?w4kucGRm?=\"\n\nx\n", $pdf . "filename=\"a \\\"b\\\"; c.pdf\"\n\nx\n",
    "Content-Type: application/pdf; name*0=\"long \"; name*1=name.pdf\n\nx\n")), $mh . 'The narwhal form is attached. Résumé of Jos%41.pdf Пр.pdf É.pdf a "b"; c.pdf long name.pdf');
eq('E-text-part-read', $mix('mixed', array($plain, "Content-Type: text/plain; name=\"notes.txt\"\n\nold programs send text so\n", "Content-Type: text/html\nContent-Disposition: inline\n\n<p>a footer</p>\n")), $mh . 'The narwhal form is attached. old programs send text so a footer notes.txt');
$in = "Subject: Old news\nFrom: r@s.t\nContent-Type: multipart/mixed; boundary=two\n\n--two\n\nThe wombat was here.\n--two\n{$pdf}filename=inner.pdf\n\nx\n--two--\n";
eq('E-mail-in-a-mail', $mix('mixed', array($plain, "Content-Type: message/rfc822\n\n$in", $pdf . "filename=outer.pdf\n\nx\n")), $mh . 'The narwhal form is attached. Old news r@s.t The wombat was here. inner.pdf outer.pdf');
eq('E-mail-in-a-mail-packed', $mix('mixed', array("Content-Type: message/rfc822; name=\"fw.eml\"\nContent-Transfer-Encoding: base64\n\n" . chunk_split(base64_encode(str_replace("\n", "\r\n", $in)), 76, "\n"))), $mh . 'Old news r@s.t The wombat was here. inner.pdf fw.eml');
eq('E-digest', $mix('digest', array("\nSubject: one\n\nfirst\n", "\nSubject: two\n\nsecond\n")), $mh . 'one first two second');
eq('E-signed', $mix('signed', array($plain, "Content-Type: application/pkcs7-signature; name=\"smime.p7s\"\nContent-Transfer-Encoding: base64\n\nAAAA\n")), $mh . 'The narwhal form is attached.');
// the lines between the parts: others that start the same, one with spaces after it, one inside a line, the last one missing
eq('E-boundaries', E("$MH\nContent-Type: multipart/mixed; boundary=b", "--b1\nnot yet\n--b  \n\none --b two --b\n--bb\n--b\nContent-Type: multipart/mixed; boundary=b2\n\n--b2\n\nthree\n--b2--\nafter\n--b--\n--b\n\nnot read\n"), $mh . 'one --b two --b --bb three');
eq('E-cut-off', $mix('mixed', array($plain, "Content-Type: text/plain\n\nThe last words"), '', ''), $mh . 'The narwhal form is attached. The last words', 'cut');
eq('E-cut-off-inside', $mix('alternative', array($plain, "Content-Type: multipart/related; boundary=in\n\n--in\n$asPage")), $mh . 'The narwhal form is attached.', 'cut');
eq('E-no-boundary', E("$MH\nContent-Type: multipart/mixed", "as it stands"), $mh . 'as it stands');
foreach (array('E-encrypted' => "multipart/encrypted; boundary=x", 'E-encrypted-smime' => 'application/pkcs7-mime; smime-type=enveloped-data; name="smime.p7m"') as $id => $t) { $r = E("$MH\nContent-Type: $t", "--x\n\nAAAA\n--x--"); A($id, $r['state'] === 'cut' && $r['flat'] === trim($mh) && $r['why'] !== '', said($r) . ' ' . $r['flat']); }
// limits: parts one in the other, a file made to be slow
$deep = function ($n) use ($MH) { $s = $z = ''; for ($i = 0; $i < $n; $i++) { $s .= "Content-Type: multipart/mixed; boundary=b$i\n\n--b$i\n"; $z = "\n--b$i--" . $z; } return R("$MH\n$s\ndeep words$z\n", 'm.eml', array(), 'message/rfc822'); };
$r = $deep(12); $r2 = $deep(60);
A('E-parts-in-parts', $r['state'] === 'ok' && $r['flat'] === $mh . 'deep words' && $r2['state'] === 'cut' && $r2['flat'] === trim($mh), said($r) . ' / ' . said($r2));
$n = 1500000; $bad = array();
foreach (array('quotes closed far off' => "<p x='a>", 'comments never closed' => '<!-- a ', 'styles never closed' => '<style>a') as $k => $x) { $r = E("$MH\nContent-Type: text/html", '<p>first dugong</p>' . str_repeat($x, intdiv($n, strlen($x))) . "'", array('raw' => 1, 'sec' => 12)); if ($r['state'] === 'later' || $r['ms'] > 9000 || strpos($r['flat'], 'first dugong') === false) $bad[] = $k . ' ' . said($r); }
// (2026-12-28, faultfix4) 100,000 parts, 25,000 until then: half a second as it should be; each part looked through to the mail's end took 4.6 s with 25,000, and passed
$r = E("$MH\nContent-Type: multipart/mixed; boundary=zz", str_repeat("--zz\nContent-Type: multipart/mixed; boundary=qq\n\nab\n", 100000), array('sec' => 12)); if ($r['state'] === 'later' || $r['ms'] > 9000) $bad[] = 'parts ' . said($r);
A('E-slow-files-quick', !$bad, implode(' | ', $bad));
// a large file attached is passed over, not copied: 40 MB within 64 MB more
$b = "$MH\nContent-Type: multipart/mixed; boundary=zz\n\n--zz\n\nfirst words\n--zz\n{$pdf}filename=scan.pdf\n\n" . str_repeat("QUJDREVGR0hJSktMTU5PUFFSU1RVVldYWVphYmNkZWZnaGlqa2xtbm9wcXJzdHV2d3h5ejAxMjM0\n", 520000) . "--zz--\n"; if (function_exists('memory_reset_peak_usage')) memory_reset_peak_usage(); $m0 = memory_get_usage();
$r = pnbft_read($b, 'message/rfc822', 'big.eml', array('sec' => 60)); A('E-large-file-passed-over', $r['state'] === 'ok' && strpos($r['body'], 'scan.pdf') !== false && memory_get_peak_usage() - $m0 < 8 * 1048576, $r['state'] . ' ' . $r['why'] . ' ' . round((memory_get_peak_usage() - $m0) / 1048576) . ' MB more'); $b = '';
// Outlook's packed rich text: the two examples of its specification ([MS-OXRTFCP] 4.1)
$fsRun = new PnbFtRun(20, 1000000);
A('E-packed-rich-text', pnbft_lzfu(hex2bin('2d0000002b0000004c5a4675f1c5c7a703000a007263706731323542320af32068656c090020627705b06c647d0a800fa0'), $fsRun) === "{\\rtf1\\ansi\\ansicpg1252\\pard hello world}\r\n"
    && pnbft_lzfu(hex2bin('1a0000001c0000004c5a4675e2d44b51410004205758595a0d6e7d010eb0'), $fsRun) === '{\rtf1 WXYZWXYZWXYZWXYZWXYZ}');
// what is looked for in a mail: an address, a day as it is written on paper, the name of what was attached
$g = pnbft_fold($BODIES['E-headers'] . ' ' . $BODIES['E-files-named-not-read']); $bad = array(); foreach (array('kim@example.edu', '12/22/2025', '"December 22, 2025"', 'consent v1.2.pdf') as $q) foreach (pnbft_terms($q) as $t) if (mb_strpos($g, $t) === false) $bad[] = $t;
A('E-found-by', !$bad, implode(' | ', $bad));
