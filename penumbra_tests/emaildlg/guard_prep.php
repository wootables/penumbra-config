<?php
// (2026-12-21, sgmem) share_guard.php's pre-pass (penumbra_share_parse_prep) changes nothing a body comes to (part_php.py):
//     php -n guard_prep.php <share_guard.php> <seed> <count>
// The guard is loaded three times: with the pre-pass taken out (the clean-up as it was before it), as it is, and with the
// pre-pass on every body (its 32 KB threshold 0). Hand-written bodies and <count> random ones of fragments go through the
// first and the third, full-size bodies through the first and the second; each must come out of both byte for byte the
// same, or be refused by the pre-pass (too irregular to check). Prints one line of JSON.
error_reporting(E_ALL);
ini_set('display_errors', 'stderr');
$src = (string)file_get_contents($argv[1]);
$seed = (int)($argv[2] ?? 1);
$count = (int)($argv[3] ?? 1000);
$call = '$prep = penumbra_share_parse_prep($html, $prepWhy);';
$limit = '$small = 32768)';
if (substr_count($src, $call) !== 1 || substr_count($src, $limit) !== 1) {
    echo json_encode(array('error' => 'share_guard.php has no pre-pass as this check knows it (' . substr_count($src, $call) . ' calls, '
        . substr_count($src, $limit) . ' thresholds)')), "\n";
    exit;
}
eval('?>' . str_replace('penumbra_share_', 'zzplain_share_', str_replace($call, '$prep = $html;', $src)));
eval('?>' . str_replace('penumbra_share_', 'zzzero_share_', str_replace($limit, '$small = 0)', $src)));
eval('?>' . $src);

$T = "Grant 1, Universit\xC3\xA9 \xE2\x80\x93 \$1,204.50";
$hand = array(
  // rows and cells outside a table, end tags with attributes: the text is joined across them
  "<tr><td style=\"color:red\">$T</td></tr><tr><td style=\"color:red\">$T</td></tr>",
  "x<td a=1>y<td a=1>z", "<p>a</b a=1>b</b a=1>c</p>", "<table>xy<td>z</td>xy<td>z</td></table>",
  "<table>xy<!--c-->xy<!--c--></table>", "<table> <b>x</b> <b>y</b> </table>", "<table><tr> <td>1</td> \n <td>2</td></tr></table>",
  // column groups: white space up to the first other character, or form feed, stays in the group
  "<table><colgroup> x</colgroup></table>", "<table><colgroup><col> x <col></colgroup>y</table>", "<table><col>\t\n x</table>",
  "<table><colgroup>&#32;x</colgroup></table>", "<table><colgroup> \0x</colgroup></table>", "<table><colgroup>\0 x</colgroup></table>",
  "<table><colgroup> </>x</colgroup></table>", "<table><colgroup><!--c--> x</colgroup></table>", "<table><colgroup></col> x</colgroup></table>",
  "<table><colgroup> \f x</colgroup></table>", "<table><col> \f </table>x", "<table><colgroup>&#12; x</colgroup></table>",
  "<table><colgroup>  \t\f</colgroup></table>", "<table><colgroup>&#13;&#32;&Tab;&NewLine;x</colgroup></table>", "<table><col>\f<col> x</table>",
  "<table><colgroup>\r\n x</colgroup></table>", "<table><colgroup> &#x0C;y</colgroup></table>",
  "<table><colgroup>\f<!--c--> x</colgroup></table>", "<table><col>&#12;</col> x</table>", "<table><col>\0</col> x</table>",
  // what reads through to its end
  "<pre>\nx</pre><pre>\n\ny</pre>", "<listing>\nx</listing>", "<pre></b>\nx</pre>", "<textarea>\nx</textarea>y",
  "<select><option>a</option><option>b</option></select>c", "<select>x<td a=1>y</select>z", "<select><div>x</div></select>y",
  "<svg><title>t</title><path d=\"M0 0\"/></svg>x", "<svg><b>x</b></svg>y", "<math><mi>x</mi></math>y", "<p><b>x</p><svg><title>y</title></svg>z",
  "<svg><![CDATA[a<b>c]]></svg>x", "<svg><foreignObject><div>x</div></foreignObject></svg>y", "<template><td>x</td></template>y",
  "<script>a</script>b<script><!--<script>x</script>y--></script>c", "<style>a</style b=\">\">c", "<title>a</b></title>b",
  "<plaintext>a<td a=1>b", "x<td a=1>y<plaintext>z<td a=1>w",
  // comments, odd tags, references
  "a<!---->b<!-->c<!--->d<!-- x --!>e<!--<!-->f<!-- -- -->g", "a<!x>b<?y>c</3>d<![CDATA[e]]>f", "a</>b</ >c< d<3e",
  "<!DOCTYPE html>x<!doctype a>y", "<html a=1>x<html b=2>y", "<head>x</head>y<body z=1>w", "<form>a<form>b</form>c",
  "<table><input type=hidden>x<input type=hidden>y</table>", "<table><form>x<form>y</table>", "<table><style>s</style>x<style>s</style>y</table>",
  "a&#32;b&Tab;c&NewLine;d&nbsp;e&amp;f", "<table>&#32;<b>x</b>&#9;</table>", "<table>\0x\0</table>", "x\r\ny\rz",
  "<b>aa<table><image>Q2Z</table>", "aa<table><image a=1>bb</table>", "<table><tr>aa<image>bb</tr></table>", "<table><tr><td>aa<image>bb</td></tr></table>",
  // formatting elements, blocks, tables in tables
  "<b><i>x</b>y</i>z", "<a><a>x</a>y</a>z", "<p><div>x</p>y</div>", "<ul><li>a<li>b</ul>c", "<dl><dt>a<dd>b</dl>",
  "<table><caption>c</caption><tr><th>h</th></tr></table>", "<table><td>x</table>y", "<td>x</td><th>y</th><caption>z</caption>",
  "<table><tr><td><table><tr><td>in</td></tr></table>out</td></tr></table>", "<table><select><option>a</option></select>x</table>",
  "<p><b>x</p><table>   <tr><td>y</td></tr></table>", "<p><b>x</p><table><tr>  <td>y</td>  </tr>  </table>", "<a><table>x <tr> y</table>",
  "<div a=\"x>y\" b='p>q' c=r/s d=/>e", "<DIV CLASS=X>x</DIV>", "<br/>x<br />y<img src=x>z", "<p/>x", "<a/b>x", "</br>x</p>y",
  "<noscript><b>x</b></noscript>", "<plaintext><b>x", "<xmp><b>x</xmp>y", "<iframe><b></iframe>x", "<noembed>a</noembed>b",
  "<table><tbody><tr><td>1</td></tr></tbody><tbody><tr><td>2</td></tr></tbody></table>", "x<table>y</table>z",
  "<table><tr><td>a</td>b<td>c</td>d</tr></table>", "<table><tr>a<td>b</td></tr></table>", "<table>a<tr><td>b</td></tr>c</table>",
);
$frag = array(
  'x', 'Grant 1', ' ', "\n", "\t", "\r\n", "\r", "\0", "\f", '  ', ' x', 'x ', '&#32;', '&#x20;', '&Tab;', '&NewLine;', '&nbsp;', '&amp;', '&#0;', '&#13;', '&#12;', '&', '<', '< ', '<3', '</>', '</',
  '<table>', '</table>', '<tr>', '</tr>', '<td>', '</td>', '<td a=1>', '</td a=1>', '<th>', '</th>', '<tbody>', '</tbody>', '<thead>', '<tfoot>', '</tfoot>', '<caption>', '</caption>',
  '<colgroup>', '</colgroup>', '<col>', '</col>', '<col span=2>', '<TD STYLE="color:red">', '<tr a="">',
  '<b>', '</b>', '<b a=1>', '</b a=1>', '<i>', '</i>', '<a href=x>', '</a>', '<nobr>', '</nobr>', '<font color=red>', '</font>', '<span>', '</span>', '<div>', '</div>', '<p>', '</p>',
  '<li>', '</li>', '<ul>', '</ul>', '<dd>', '<dt>', '<h1>', '</h1>', '<h2>', '<button>', '</button>', '<form>', '</form>', '<option>', '</option>', '<optgroup>', '<ruby>', '<rt>', '<rp>',
  '<object>', '</object>', '<marquee>', '<noscript>', '</noscript>', '<custom-el>', '</custom-el>', '<q>', '</q a=1>', '<label>', '<menu>',
  '<br>', '<br/>', '</br>', '<img src=a>', '<wbr>', '<hr>', '<input>', '<input type=hidden>', '<meta>', '<link>', '<image>', '<embed>', '<keygen>', '<param>', '<source>', '<area>',
  '<html a=1>', '</html>', '<head>', '</head>', '<body b=2>', '</body>', '<frameset>', '<isindex>', '<pre>', '</pre>', "<pre>\n", "<listing>\n",
  '<style>a{b:c}</style>', '<title>t</b></title>', "<textarea>\nx</textarea>", '<script>a</script>', '<script><!--<script>x</script>-->y</script>',
  '<xmp><b></xmp>', '<iframe>x</iframe>', '<noembed>x</noembed>', '<noframes>x</noframes>',
  '<!--c-->', '<!---->', '<!-->', '<!--->', '<!--x--!>', '<!x>', '<?x y>', '</3>', '<![CDATA[x]]>', '<!DOCTYPE html>',
  '<div a="x>y">', '<div a=b/>', '<div/>', '<a/b>', '<div a b=c d>', '<span title="&#32;">', '<B>', '</B>', '<TABLE>',
);
$foreign = array('<select>', '</select>', '<select><option>a</option></select>', '<svg>', '</svg>', '<svg><path/></svg>',
  '<svg><title>t</title></svg>', '<math><mi>x</mi></math>', '<svg/>', '<math>', '</math>', '<template>', '</template>', '<SVG>');
$out = array('hand' => 0, 'random' => 0, 'big' => 0, 'differ' => array(), 'refused' => array(), 'refused_random' => 0, 'changed' => 0);

function zz_one($h, $plain, $prepped, $prep, $small, &$out, $tag) {
    $w1 = $w2 = $w3 = '';
    $a = $plain($h, $w1);
    $b = $prepped($h, $w2);
    $p = $prep($h, $w3, $small);
    if ($p !== null && $p !== $h) $out['changed']++;
    if ($b === null && $p === null) return 'refused';
    if ($a === $b) return 'same';
    if (count($out['differ']) < 5) $out['differ'][] = array($tag, $h, $a, $b);
    return 'differ';
}
foreach ($hand as $k => $h) {
    $out['hand']++;
    if (zz_one($h, 'zzplain_share_clean_html', 'zzzero_share_clean_html', 'zzzero_share_parse_prep', 0, $out, 'hand ' . $k) === 'refused') $out['refused'][] = $h;
}
mt_srand($seed);
$nf = count($frag);
$all = array_merge($frag, $foreign);
for ($k = 0; $k < $count; $k++) {
    $f = ($k % 4 === 3) ? $all : $frag;   // one in four may hold <svg>, <math>, <select> or <template>
    $h = '';
    for ($j = mt_rand(1, 40); $j > 0; $j--) $h .= $f[mt_rand(0, count($f) - 1)];
    $out['random']++;
    if (zz_one($h, 'zzplain_share_clean_html', 'zzzero_share_clean_html', 'zzzero_share_parse_prep', 0, $out, 'random ' . $k) === 'refused') {
        $out['refused_random']++;
        if (!preg_match('~<(svg|math|select|template)~i', $h) && count($out['refused']) < 40) $out['refused'][] = $h;
    }
}
// full size, through the guard as it is: what the page sends, and what it is said to be refused for
$cell = '<td style="font-family:Arial,sans-serif;font-size:12px;color:#1f2937;padding:4px 8px;border-bottom:1px solid #e5e7eb">';
$big = array(
  '<table><thead><tr><th>Award</th><th>Amount</th></tr></thead><tbody>' . str_repeat("<tr>$cell$T</td>$cell<span class=\"pill\">Open</span> <a href=\"https://www.ncsu.edu/\">link</a><br>more</td></tr>", 400) . '</tbody></table>',
  "<table>\n" . str_repeat("  <tr>\n    $cell$T</td>\n    $cell<b>x</b> y</td>\n  </tr>\n", 400) . "</table>\n",
  str_repeat("<tr>$cell$T</td></tr>", 600),
  '<div>' . str_repeat("<p style=\"margin:0\">$T <i>a</i> b</p>\n<ul><li>one</li> <li>two</li></ul>", 300) . '</div>',
  '<table>' . str_repeat("<tr><td><table><tr>$cell$T</td></tr></table> after</td><td>x</b a=1>y</td></tr>", 300) . '</table>',
  '<table><colgroup> ' . str_repeat("<col span=\"1\"> \f x", 1500) . '</colgroup></table>',
  str_repeat("<table><tr><td>$T</td></tr></table> \n<b style=\"x\">$T</b>", 400),
);
foreach ($big as $k => $h) {
    $out['big']++;
    if (zz_one($h, 'zzplain_share_clean_html', 'penumbra_share_clean_html', 'penumbra_share_parse_prep', 32768, $out, 'big ' . $k) === 'refused') $out['refused'][] = substr($h, 0, 200);
}
$out['bytes'] = array_sum(array_map('strlen', $big));
echo json_encode($out, JSON_INVALID_UTF8_SUBSTITUTE), "\n";
