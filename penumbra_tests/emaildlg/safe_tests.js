// penumbraEmailSafeHtml / penumbraEmailSafeCheck (run by run.py in headless Edge).
var __R = { checks: {}, info: {}, report: {}, done: false };
function chk(name, ok, info) { __R.checks[name] = !!ok; if (info !== undefined) __R.info[name] = info; }
var T = window.__eshT;
var SAFE = window.penumbraEmailSafeHtml;
function dom(html) { return new DOMParser().parseFromString('<!DOCTYPE html><html><head></head><body>' + html, 'text/html').body; }
function st(html, sel) { var e = dom(html).querySelector(sel); return e ? e.getAttribute('style') : 'NOELEMENT'; }
function at(html, sel, a) { var e = dom(html).querySelector(sel); return e ? e.getAttribute(a) : 'NOELEMENT'; }
// the check's frames have no stylesheet, so a sparkline's rules (main.css .pnb-spark, written inline by the pass) show as a change: not one
function unintended(r) { return r.diffs.filter(function (d) { return d.class === 'unintended' && !/td(?::\d+)?>span(?:>i(?::\d+)?)?$/.test(d.path); }); }
function eq(name, got, want) { chk(name, got === want, { got: got, want: want }); }

// ---- the profile's own styles (laneE_profile.md, demosnippet on theme-dark-blue) ----
var CELL = 'background-color: rgba(0, 0, 0, 0); color: rgb(224, 233, 248); font-weight: 400; font-style: normal; text-align: left; border-width: 0px 1px 1px 0px; border-style: none solid solid none; border-color: rgb(224, 233, 248) color(srgb 0.225882 0.283137 0.426667) color(srgb 0.225882 0.283137 0.426667); padding: 9px; vertical-align: middle; display: table-cell; font-size: 12px; font-family: verdana, sans-serif;';
var TH = 'background-color: rgb(29, 89, 184); color: rgb(255, 255, 255); font-weight: 700; font-style: normal; text-align: left; border-width: 1px 1px 1px 0px; border-style: solid solid solid none; border-color: color(srgb 0.225882 0.283137 0.426667) color(srgb 1 1 1 / 0.28) color(srgb 0.225882 0.283137 0.426667) color(srgb 0.225882 0.283137 0.426667); padding: 9px 25px 9px 9px; vertical-align: middle; display: table-cell; font-size: 12px; font-family: verdana, sans-serif; background-image: linear-gradient(to top, rgb(29, 89, 184), rgb(36, 104, 204));';
var TR1 = 'background-color: rgb(7, 14, 34); color: rgb(224, 233, 248); font-weight: 400; font-style: normal; text-align: start; border-width: 0px; border-style: none; border-color: rgb(224, 233, 248) rgb(224, 233, 248) rgb(224, 233, 248) color(srgb 0.225882 0.283137 0.426667); padding: 0px; vertical-align: middle; display: table-row; font-size: 12px; font-family: verdana, sans-serif;';
var TR2 = TR1.replace('rgb(7, 14, 34)', 'rgb(13, 26, 57)');
var THR = TR1.replace('rgb(7, 14, 34)', 'rgba(0, 0, 0, 0)');
var TABLE = 'width: 100%; background-color: rgba(0, 0, 0, 0); color: rgb(224, 233, 248); font-weight: 400; font-style: normal; text-align: start; border-width: 0px; border-style: none; border-color: rgb(224, 233, 248); padding: 0px; vertical-align: baseline; display: table; font-size: 12px; font-family: verdana, sans-serif;';
var SPARK = '<span class="pnb-spark" style="height:20px;width:24px;"><i class="pnb-spark-bar" style="height:1px;width:24px;background-color:var(--brand-primary, #007bff);"></i></span>';

function mainTable(rows, cols, rich) {
    var h = '<table cellpadding="4" cellspacing="0" style="' + TABLE + '"><thead><tr style="' + THR + '">';
    for (var c = 0; c < cols; c++) h += '<th bgcolor="#1d59b8" data-column="' + c + '" data-colname="Col ' + c + '" style="' + TH + '">Col ' + c + '</th>';
    h += '</tr></thead><tbody>';
    for (var r = 0; r < rows; r++) {
        h += '<tr style="' + (r % 2 ? TR2 : TR1) + '">';
        for (var k = 0; k < cols; k++) {
            var inner = 'Duke University';
            if (rich) {
                if (k === 1) inner = '<a href="https://example.edu/award/' + r + '">Award ' + r + '</a>';
                else if (k >= 2 && k <= 4) inner = '<code>CODE-' + r + '-' + k + '</code>';
                else if (k === 5 || k === 6) {
                    inner = '<span class="pnb-spark" style="height:20px;width:24px;">';
                    for (var b = 0; b < 8; b++) inner += '<i class="pnb-spark-bar" style="height:' + (1 + (r + b) % 19) + 'px;width:2px;background-color:var(--brand-primary, #007bff);"></i>';
                    inner += '</span>';
                } else if (k === 7) inner = '<span style="color: rgb(46, 184, 92); font-weight: 700;">$' + (r * 1234) + '</span>';
            }
            h += '<td data-column="' + k + '" style="' + CELL + '">' + inner + '</td>';
        }
        h += '</tr>';
    }
    return h + '</tbody></table>';
}
var HEADER_BLOCK = '\n                <div style="font-family: Verdana, sans-serif; border:1px solid #3a486d; background-color:#10204a; margin-bottom:20px; border-radius:8px; overflow:hidden;">\n'
    + '                    <table width="100%" border="0" cellspacing="0" cellpadding="0" style="width:100%; border-collapse:collapse; background-color:#10204a;">\n'
    + '                        <tr>\n'
    + '                            <td style="width:5px; background-color:#1D59B8; padding:0;"></td>\n'
    + '                            <td valign="top" style="padding:15px;"><h2 style="margin: 0; color: #b4e2ff;">Demo snippet</h2><p style="margin: 5px 0 0; color: #a6b8d6; font-size: 10px;">&#8627; Data loaded 12/06/2026. 100 rows</p>'
    + '<p style="margin: 10px 0 0;"><a href="https://www3.example.edu/r?id=demosnippet" style="color: #b4e2ff; font-weight: bold; text-decoration: underline;">View this report</a></p></td>\n'
    + '                            <td valign="top" align="right" style="padding:15px 15px 15px 0; white-space:nowrap; font-size:14px; font-weight:bold; color:#E0E9F8;">'
    + '<div class="pnb-x" data-k="1" style="display: block; text-align: right;"><b>Total</b> <code id="hcode" style="background: rgba(127,127,127,0.20); padding: 0 4px; border-radius: 3px; cursor: pointer;">$1,234</code></div>'
    + SPARK
    + '<details style="margin-top: 6px;"><summary style="cursor: pointer; color: color(srgb 0.65 0.72 0.84); font-size: 11px; user-select: none;">Prompt answers</summary>'
    + '<table id="ptab" style="border-collapse: collapse; margin-top: 4px;"><colgroup><col style="width: 120px;"><col></colgroup>'
    + '<tr><th id="pth" style="text-align: left; padding: 2px 8px; color: rgb(224, 233, 248); background-color: color-mix(in srgb, var(--brand-primary, #1d59b8) 30%, transparent); font-weight: 700;">PI</th>'
    + '<td id="ptd" style="padding: 2px 8px; text-align: left;"><code id="pcode" style="background: rgba(127,127,127,0.20); padding: 0 4px;">bplimon</code> <i id="pi" style="opacity: 0.75; font-style: normal;">(you)</i></td></tr>'
    + '</table></details></td>\n'
    + '                        </tr>\n'
    + '                    </table>\n'
    + '                </div>';
var CARDS = '<div id="band" style="background-color: #990000; color: #fff; border-radius: 12px; padding: 14px 20px; border-color: currentcolor; border-width: medium; border-style: none; border-image: none; vertical-align: middle; margin: 0 0 8px;"><span style="color: #fff; font-weight: 700;">Group A</span> <span id="cnt" style="background-color: rgb(42, 42, 42); color: #e0e0e0; border-radius: 10px; padding: 2px 8px;">12</span></div>'
    + '<div id="card" style="background-color: rgb(42, 42, 42); border-radius: 10px; padding: 14px 20px; border-color: currentcolor; border-width: medium; border-style: none; border-image: none; vertical-align: middle;">'
    + '<table id="ctab" width="100%" border="0" cellpadding="0" cellspacing="0" style="border-collapse: collapse;"><tr><td id="cl" style="color: #959595; font-size: 12px;">Count of rows</td><td style="color: #e0e0e0; font-size: 12px; text-align: right;">4,601</td></tr></table></div>';

var pending = [];
try {
    // ---- 0. internals ----
    chk('namedCount', T.named.size === 148, T.named.size);
    var c1 = T.col('color(srgb 0.225882 0.283137 0.426667)');
    eq('colSrgb', T.hex(c1), '#3a486d');
    eq('colOklch', T.hex(T.col('oklch(0.7 0.1 200)')), '#40b1b7');
    var cm = T.col('color-mix(in srgb, red 30%, blue)');
    eq('colMix', T.hex(cm), '#4d00b3');
    var a28 = T.col('color(srgb 1 1 1 / 0.28)');
    chk('colAlpha', a28 && Math.abs(a28.a - 0.28) < 1e-9 && a28.r === 255, a28);
    var okA = T.col('oklab(0.5 0.1 -0.1 / 0.5)');
    chk('colCanvasAlpha', okA && Math.abs(okA.a - 0.5) < 0.01 && Math.abs(okA.r - 129) <= 2 && Math.abs(okA.b - 154) <= 2, okA);
    chk('colNotColour', T.col('solid') === null && T.col('garbage(1)') === null, [T.col('solid'), T.col('garbage(1)')]);
    eq('vars1', T.vars('var(--a, var(--b, #123456))', null, 0), '#123456');
    eq('vars2', T.vars('var(--a, var(--b))', null, 0), null);
    eq('vars3', T.vars('1px solid var(--c, #ccc)', null, 0), '1px solid #ccc');
    eq('vars4', T.vars('var(--c, blue)', { '--c': 'red' }, 0), 'red');
    eq('vars5', T.vars('var(--x)', null, 0), null);
    eq('tidy1', T.tidy('verdana,  sans-serif'), 'verdana,sans-serif');
    eq('tidy2', T.tidy('0px 1px 1px 0px'), '0 1px 1px 0');
    eq('tidy3', T.tidy('calc(0px + 10px)'), 'calc(0px + 10px)');
    eq('tidy4', T.tidy('"Segoe UI", Arial'), "'Segoe UI',Arial");
    eq('tidy5', T.tidy('url(data:image/png;base64, AA, BB) 0px'), 'url(data:image/png;base64, AA, BB) 0');
    var p = T.parse('color: red; background: url(a;b.png); color: blue !important; color: green');
    eq('parseDedupe', JSON.stringify(p), JSON.stringify([['background', 'url(a;b.png)', false], ['color', 'blue', true]]));
    // readable: hue kept, just far enough
    var fx = T.readable({ r: 0x95, g: 0x95, b: 0x95, a: 1 }, { r: 0x99, g: 0, b: 0, a: 1 }, 4.5, 1);
    var fxr = T.ratio(fx, { r: 0x99, g: 0, b: 0 });
    chk('readableGrey', fxr >= 4.5 && fxr < 4.7 && fx.r === fx.g && fx.g === fx.b && fx.r > 0x95, { fix: T.hex(fx), ratio: fxr });
    var fb = T.readable({ r: 0, g: 0, b: 238, a: 1 }, { r: 7, g: 14, b: 34, a: 1 }, 4.5, 1);
    var fbr = T.ratio(fb, { r: 7, g: 14, b: 34 });
    chk('readableLink', fbr >= 4.5 && fbr < 4.8 && fb.b > fb.r && fb.r === fb.g, { fix: T.hex(fb), ratio: fbr });

    // ---- 1. the typical cell, the header cell, two striped rows, the table in <body> ----
    var MT = mainTable(2, 3, false);
    var out1 = SAFE(MT);
    eq('cellStyle', st(out1, 'tbody tr td'), 'color:#e0e9f8;border-right:1px solid #3a486d;border-bottom:1px solid #3a486d;padding:9px;font-size:12px;font-family:verdana,sans-serif');
    eq('cellBgcolorStripe1', at(out1, 'tbody tr:nth-child(1) td', 'bgcolor'), '#070e22');
    eq('cellBgcolorStripe2', at(out1, 'tbody tr:nth-child(2) td', 'bgcolor'), '#0d1a39');
    eq('cellNoData', at(out1, 'tbody tr td', 'data-column'), null);
    eq('rowStyle', st(out1, 'tbody tr'), 'background-color:#070e22;color:#e0e9f8;font-size:12px;font-family:verdana,sans-serif');
    eq('headStyle', st(out1, 'th'), 'background-color:#1d59b8;color:#fff;font-weight:700;text-align:left;border-top:1px solid #3a486d;border-right:1px solid #5c87cc;border-bottom:1px solid #3a486d;padding:9px 25px 9px 9px;font-size:12px;font-family:verdana,sans-serif;background-image:linear-gradient(to top,#1d59b8,#2468cc)');
    eq('headBgcolorKept', at(out1, 'th', 'bgcolor'), '#1d59b8');
    eq('headRowStyle', st(out1, 'thead tr'), 'color:#e0e9f8;font-size:12px;font-family:verdana,sans-serif');
    eq('tableStyle', st(out1, 'table'), 'width:100%;color:#e0e9f8;padding:0;vertical-align:baseline;font-size:12px;font-family:verdana,sans-serif');
    eq('tableNoBgcolor', at(out1, 'table', 'bgcolor'), null);
    eq('tableAttrsKept', at(out1, 'table', 'cellpadding') + '/' + at(out1, 'table', 'cellspacing'), '4/0');
    pending.push(window.penumbraEmailSafeCheck(MT).then(function (r) {
        chk('checkMain', r.diffCount === 0 && r.unreadableLeft === 0, r);
    }));

    // ---- 2. the header block skeleton: stripe td, details/summary, sparkline, pills ----
    var out2 = SAFE(HEADER_BLOCK);
    eq('hdrDiv', st(out2, 'div'), 'font-family:Verdana,sans-serif;border:1px solid #3a486d;background-color:#10204a;margin-bottom:20px;border-radius:8px;overflow:hidden');
    eq('hdrTableBgcolor', at(out2, 'table', 'bgcolor'), '#10204a');
    eq('hdrTableStyle', st(out2, 'table'), 'width:100%;border-collapse:collapse;background-color:#10204a');
    eq('hdrStripe', st(out2, 'td'), 'width:5px;background-color:#1d59b8;padding:0');
    eq('hdrMetaTd', st(out2, 'td:nth-child(2)'), 'padding:15px;font-family:Verdana,sans-serif');
    eq('hdrSnipTd', st(out2, 'td:nth-child(3)'), 'padding:15px 15px 15px 0;white-space:nowrap;font-size:14px;font-weight:bold;color:#e0e9f8;font-family:Verdana,sans-serif');
    eq('hdrDivInner', st(out2, 'td:nth-child(3) > div'), 'text-align:right');
    eq('hdrDivClass', at(out2, 'td:nth-child(3) > div', 'class') + '|' + at(out2, 'td:nth-child(3) > div', 'data-k'), 'null|null');
    eq('hdrCode', st(out2, '#hcode'), 'background-color:#263355;padding:0 4px;border-radius:3px');
    eq('hdrSparkBar', st(out2, 'td:nth-child(3) > span > i'), 'display:inline-block;vertical-align:bottom;min-height:1px;margin-right:0;height:1px;width:24px;background-color:#007bff');
    eq('hdrSparkSpan', st(out2, 'td:nth-child(3) > span'), 'display:inline-block;vertical-align:middle;line-height:0;white-space:nowrap;margin:0 4px;height:20px;width:24px');
    eq('hdrSummary', st(out2, 'summary'), 'color:#a6b8d6;font-size:11px');
    eq('hdrPth', st(out2, '#pth'), 'text-align:left;padding:2px 8px;color:#e0e9f8;background-color:#14316b;font-weight:700;font-family:Verdana,sans-serif;font-size:14px');
    eq('hdrPtd', st(out2, '#ptd'), 'padding:2px 8px;text-align:left;color:#e0e9f8;font-family:Verdana,sans-serif;font-size:14px');
    eq('hdrPtab', at(out2, '#ptab', 'bgcolor'), null);
    eq('hdrPcode', st(out2, '#pcode'), 'background-color:#263355;padding:0 4px');
    eq('hdrItalic', st(out2, '#pi'), 'opacity:0.75;font-style:normal');
    eq('hdrH2', st(out2, 'h2'), 'margin:0;color:#b4e2ff');
    eq('hdrLink', st(out2, 'a'), 'color:#b4e2ff;font-weight:bold;text-decoration:underline');
    eq('hdrCol', st(out2, 'col'), 'width:120px');
    pending.push(window.penumbraEmailSafeCheck(HEADER_BLOCK).then(function (r) {
        chk('checkHeader', unintended(r).length === 0 && r.unreadableLeft === 0, r);
    }));

    // ---- 3. grouped cards (nestedgrouptest): currentcolor / medium / none borders, tables on coloured blocks ----
    var out3 = SAFE(CARDS);
    eq('bandStyle', st(out3, '#band'), 'background-color:#900;color:#fff;border-radius:12px;padding:14px 20px;vertical-align:middle;margin:0 0 8px');
    eq('cardStyle', st(out3, '#card'), 'background-color:#2a2a2a;border-radius:10px;padding:14px 20px;vertical-align:middle');
    eq('cardTableBgcolor', at(out3, '#ctab', 'bgcolor'), '#2a2a2a');
    eq('cardLabel', st(out3, '#cl'), 'color:#959595;font-size:12px');
    pending.push(window.penumbraEmailSafeCheck(CARDS).then(function (r) {
        chk('checkCards', r.diffCount === 0 && r.unreadableLeft === 0, r);
    }));

    // ---- 4. E1 values ----
    var E1 = '<div id="a" style="background-color: oklch(0.7 0.1 200)">ok</div>'
        + '<div id="b" style="border: 2px dashed color-mix(in srgb, red 30%, blue)">x</div>'
        + '<div id="c" style="color: var(--x); padding: 1px">x</div>'
        + '<div id="d" style="color: var(--a, var(--b, #123456))">x</div>'
        + '<div id="e" style="--c: #cc0000"><span id="e1" style="color: var(--c, blue)">x</span></div>'
        + '<table><tr><td id="f" style="color: rgb(10,20,30); border: 1px solid currentcolor">x</td></tr></table>'
        + '<div id="g" style="color: hsl(200 50% 40%)">x</div>'
        + '<div id="h" style="background: rgba(127,127,127,0.20)">x</div>'
        + '<div id="i" style="background-image: linear-gradient(red, blue); background: #fff">x</div>'
        + '<div id="j" style="color: light-dark(#333, #eee)">x</div>'
        + '<div id="k" style="background-color: #000000c0; color: #fff">x</div>'
        + '<div id="l" style="background: linear-gradient(rgba(0, 0, 0, 0.6), rgb(10, 20, 30)); color: #fff">x</div>'
        + '<div id="m" style="box-shadow: rgba(0, 0, 0, 0.1) 0px 2px 4px; color: #333">x</div>'
        + '<div id="n" style="outline: 1px solid color(srgb 0 0 0 / 0.5)">x</div>'
        + '<div id="o" style="background-color: #000; color: rgba(255, 255, 255, 0.8)">a<b id="o1" style="background-color: #444">b</b></div>';
    var out4 = SAFE(E1);
    eq('e1Oklch', st(out4, '#a'), 'background-color:#40b1b7');
    eq('e1MixBorder', st(out4, '#b'), 'border:2px dashed #4d00b3');
    eq('e1VarNoFallback', st(out4, '#c'), 'padding:1px');
    eq('e1VarNested', st(out4, '#d'), 'color:#123456');
    eq('e1VarInline', st(out4, '#e1') + '|' + st(out4, '#e'), 'color:#c00|null');
    eq('e1CurrentColor', st(out4, '#f'), 'color:#0a141e;border:1px solid #0a141e');
    eq('e1Hsl', st(out4, '#g'), 'color:#379');
    eq('e1BgAlpha', st(out4, '#h'), 'background-color:#e5e5e5');
    eq('e1BgShorthandReset', st(out4, '#i'), 'background-color:#fff');
    eq('e1LightDark', st(out4, '#j'), 'color:#333');
    eq('e1Hex8', st(out4, '#k'), 'background-color:#3f3f3f;color:#fff');
    eq('e1GradSeeThrough', st(out4, '#l'), 'background:linear-gradient(rgba(0,0,0,0.6),#0a141e);color:#fff');   // a colour behind it would show through
    eq('e1Shadow', st(out4, '#m'), 'box-shadow:rgba(0,0,0,0.1) 0 2px 4px;color:#333');
    eq('e1Outline', st(out4, '#n'), 'outline:1px solid #808080');
    eq('e1TextAlpha', st(out4, '#o') + '|' + st(out4, '#o1'), 'background-color:#000;color:#ccc|background-color:#444;color:#dadada');
    pending.push(window.penumbraEmailSafeCheck(E1).then(function (r) {
        chk('checkE1', r.diffCount === 0 && r.unreadableLeft === 0, r);
    }));

    // ---- 5. E2 rules: what stays ----
    var E2 = '<table border="1"><tr><td id="a" style="border-style: none; padding: 2px">x</td></tr></table>'
        + '<em id="b" style="font-style: normal">x</em>'
        + '<table><tr><td id="c" nowrap style="white-space: normal">x</td></tr></table>'
        + '<div style="text-align:center"><table><tr><td id="d" style="text-align:left">x</td></tr></table></div>'
        + '<table><tr valign="top"><td id="e" style="vertical-align: middle">x</td></tr></table>'
        + '<table><tr id="f0" style="vertical-align: top"><td id="f" style="vertical-align: top">x</td></tr></table>'
        + '<div id="g" style="mso-hide: all; color: #c00">x</div>'
        + '<div id="h" class="a" data-x="1" aria-label="z" title="t" style="color: #c00">x</div>'
        + '<div id="i" style="color: #c00; color: blue">x</div>'
        + '<div id="j" style="color: #c00 !important; color: blue">x</div>'
        + '<img id="k" alt="" width="10" height="10" style="display: block; border: 0;">'
        + '<span id="l" style="color: transparent">x</span>'
        + '<b><span id="m" style="font-weight: 400">x</span></b>'
        + '<table><tr><th id="n" style="font-weight: 400; text-align: left; vertical-align: middle; display: table-cell">x</th></tr></table>'
        + '<div id="o" style="font-weight: 400; white-space: normal; font-style: normal; display: block; cursor: pointer; transition: all 0.2s; pointer-events: none; user-select: none; opacity: 1">x</div>'
        + '<div style="white-space: nowrap"><span id="p" style="white-space: normal">x</span></div>'
        + '<div hidden id="q" style="display: block">x</div>'
        + '<span id="r" style="display: inline; vertical-align: middle">x</span>'
        + '<div id="s" style="border-top: 1px solid red; border-top-color: blue; border-width: 3px 0 0 2px">x</div>'
        + '<div id="t" style="border: 1px solid red; border-right-style: none; border-left-width: 0px">x</div>'
        + '<div id="u" style="border-image: url(x.png) 30 round; border: 1px solid red">x</div>'
        + '<div id="v" style="font-family: &quot;Segoe UI&quot;, Arial; padding: 0px 0px 0px 4px">x</div>';
    var out5 = SAFE(E2);
    eq('e2TableBorderAttr', st(out5, '#a'), 'border:0;padding:2px');
    eq('e2EmNormal', st(out5, '#b'), 'font-style:normal');
    eq('e2NowrapCell', st(out5, '#c'), 'white-space:normal');
    eq('e2CentredParent', st(out5, '#d'), 'text-align:left');
    eq('e2ValignRow', st(out5, '#e'), 'vertical-align:middle');
    eq('e2TopRow', st(out5, '#f0') + '|' + st(out5, '#f'), 'vertical-align:top|vertical-align:top');
    eq('e2Mso', st(out5, '#g'), 'mso-hide:all;color:#c00');
    eq('e2Attrs', [at(out5, '#h', 'class'), at(out5, '#h', 'data-x'), at(out5, '#h', 'aria-label'), at(out5, '#h', 'title'), at(out5, '#h', 'id')].map(String).join('|'), 'null|null|z|t|h');
    eq('e2Dupe', st(out5, '#i'), 'color:blue');
    eq('e2Important', st(out5, '#j'), 'color:#c00!important');
    eq('e2Img', st(out5, '#k') + '|' + at(out5, '#k', 'width'), 'display:block;border:0|10');
    eq('e2Transparent', st(out5, '#l'), 'color:transparent');
    eq('e2BoldParent', st(out5, '#m'), 'font-weight:400');
    eq('e2Th', st(out5, '#n'), 'font-weight:400;text-align:left');
    eq('e2Defaults', st(out5, '#o'), null);
    eq('e2NowrapParent', st(out5, '#p'), 'white-space:normal');
    eq('e2Hidden', st(out5, '#q'), 'display:block');
    eq('e2Span', st(out5, '#r'), 'vertical-align:middle');
    eq('e2BorderOrder', st(out5, '#s'), 'border-top:3px solid blue');
    eq('e2BorderSides', st(out5, '#t'), 'border-top:1px solid red;border-bottom:1px solid red');
    eq('e2BorderImage', st(out5, '#u') !== null && st(out5, '#u').indexOf('border-image') >= 0, true);
    eq('e2Quotes', st(out5, '#v'), "font-family:'Segoe UI',Arial;padding:0 0 0 4px");
    pending.push(window.penumbraEmailSafeCheck(E2).then(function (r) {
        chk('checkE2', r.diffCount === 0 && r.unreadableLeft === 0, r);
    }));

    // ---- 5b. a <style> in the body (Custom Code, a hand-written message) ----
    // one that styles something in the body: it goes as it was built (inline beats a style sheet)
    var STY = '<style>.t th{background:#003366;color:#fff}</style><div style="color:#333;font-family:Verdana;font-size:12px"><table class="t"><tr><th>Sponsor</th></tr></table></div>';
    eq('styleThatMatches', SAFE(STY), STY);
    var STM = '<style>@media screen { @supports (color: red) { td { color: red } } }</style><table><tr><td style="color:rgb(1, 2, 3)">x</td></tr></table>';
    eq('styleInsideMedia', SAFE(STM), STM);
    var STI = '<style>@import url("x.css");</style><p style="color:rgb(1, 2, 3)">x</p>';
    eq('styleImports', SAFE(STI), STI);
    // one for the page itself matches nothing here: the pass runs, and class stays (without it a cell could start to match)
    var STP = '<style>#pivotResultTable thead th{border-left:2px solid red} .pnb-card-pvfields dd:empty{display:none} @keyframes k{from{opacity:0}}</style>'
        + '<div class="a" data-y="2" style="color:rgb(1, 2, 3)">x</div>';
    eq('styleForThePage', at(SAFE(STP), 'div', 'class') + '|' + st(SAFE(STP), 'div') + '|' + at(SAFE(STP), 'div', 'data-y'), 'a|color:#010203|null');
    pending.push(window.penumbraEmailSafeCheck(STY).then(function (r) { chk('checkStyled', r.diffCount === 0 && r.intendedCount === 0, r); }));

    // ---- 5c. gradients: a solid colour behind one only where the gradient hides it ----
    var bar = function (id, css, inner) { return '<table><tr><td id="' + id + '" style="' + css + '">' + (inner || '$412') + '</td></tr></table>'; };
    var G = bar('a', 'background-image:linear-gradient(90deg,#9bb7e0 0%,#9bb7e0 40%,transparent 40%);background-repeat:no-repeat')   // PenumbraHeat mode: 'bar'
        + bar('b', 'background-image:linear-gradient(90deg,transparent 50%,#9bb7e0 50%,#9bb7e0 62.5%,transparent 62.5%);background-repeat:no-repeat')   // both ways
        + bar('c', 'background:linear-gradient(90deg,#4caf50 40%,#eee 0)')   // a bar on its track: every colour solid
        + bar('d', 'background:linear-gradient(#4caf50,#4caf50) no-repeat 0 0/40% 100%')   // a bar drawn by its size
        + bar('e', 'background-image:linear-gradient(#4caf50,#4caf50);background-size:40% 100%;background-repeat:no-repeat')
        + bar('f', 'background-image:conic-gradient(#4caf50 40%,#eee 0)')   // a pie
        + bar('g', 'background-image:linear-gradient(180deg, rgb(52, 152, 219), rgb(44, 62, 80));color:#fff', 'Sponsor')   // a fill
        + bar('h', 'background:linear-gradient(rgba(80,52,28,.3),rgba(80,52,28,0)),linear-gradient(180deg,#e4d9c7,#d9ccb6)')   // a fill under a shade
        + bar('i', 'background-image:linear-gradient(90deg,#3b82f6 0%,#1e40af 100%);background-size:100% 100%')
        + bar('j', 'background-color:#fff;background-image:linear-gradient(90deg,#9bb7e0 40%,transparent 40%)');
    var outG = SAFE(G), gs = function (id) { return /background-color:(#[0-9a-f]+)/.exec(st(outG, '#' + id) || '') ? RegExp.$1 + '|' + at(outG, '#' + id, 'bgcolor') : 'none|' + at(outG, '#' + id, 'bgcolor'); };
    eq('barKeepsItsLength', ['a', 'b', 'c', 'd', 'e', 'f'].map(gs).join(' '), 'none|null none|null none|null none|null none|null none|null');
    eq('barStaysDrawn', st(outG, '#a'), 'background-image:linear-gradient(90deg,#9bb7e0 0%,#9bb7e0 40%,transparent 40%);background-repeat:no-repeat');
    eq('fillGetsItsColour', [gs('g'), gs('h'), gs('i')].join(' '), '#3498db|#3498db #e4d9c7|#e4d9c7 #3b82f6|#3b82f6');
    eq('barOnAFill', st(outG, '#j'), 'background-color:#fff;background-image:linear-gradient(90deg,#9bb7e0 40%,transparent 40%)');
    pending.push(window.penumbraEmailSafeCheck(G).then(function (r) { chk('checkGradients', r.diffCount === 0 && r.contrastFixed === 0, r); }));
    // text on a gradient is the author's: white on light to dark blue stays white; off it, the contrast step still works
    var GT = '<div id="a" style="background:linear-gradient(135deg,#3b82f6,#1e40af);color:#fff">7 forms <i id="a1" style="color:#dbeafe">open</i> <b id="a2" style="background-color:#fff;color:#ddd">pale</b></div>'
        + '<div id="b" style="background-image:linear-gradient(90deg,#036,transparent);color:#fff">fades out</div><p id="c" style="color:#eeeeee">off it</p>';
    var outGT = SAFE(GT);
    eq('textOnAGradientStays', [/color:#fff/.test(st(outGT, '#a')), st(outGT, '#a1'), /color:#fff/.test(st(outGT, '#b'))].join('|'), 'true|color:#dbeafe|true');
    chk('textOffItIsFixed', T.ratio(T.col(/(?:^|;)color:([^;]+)/.exec(st(outGT, '#a2'))[1]), T.col('#fff')) >= 4.5 && T.ratio(T.col(/color:([^;]+)/.exec(st(outGT, '#c'))[1]), T.col('#fff')) >= 4.5, [st(outGT, '#a2'), st(outGT, '#c')]);
    // currentcolor in a background is the element's own text colour, wherever the colour is written
    eq('ownCurrentColor', st(SAFE('<div style="color:#333"><span style="background:currentColor;color:#2eb85c">&nbsp;</span></div>'), 'span'), 'background-color:#2eb85c;color:#2eb85c');
    eq('parentsCurrentColor', st(SAFE('<div style="color:#333"><span style="background:currentColor">&nbsp;</span></div>'), 'span'), 'background-color:#333');

    // ---- 5d. the font shorthand ----
    var F = function (inner) { return SAFE('<div style="font-family:Verdana;font-size:12px">' + inner + '</div>'); };
    eq('fontOnACell', st(F('<table><tr><td style="font:bold 14px Georgia,serif">x</td></tr></table>'), 'td'), 'font:bold 14px Georgia,serif');
    eq('fontFromTheTable', st(F('<table style="font:14px Georgia"><tr><td>x</td></tr></table>'), 'td'), 'font-family:Georgia;font-size:14px');
    eq('fontThenLonghand', st(F('<table style="font:14px Georgia;font-size:20px"><tr><td>x</td></tr></table>'), 'td'), 'font-family:Georgia;font-size:20px');
    eq('normalUnderFontBold', st(SAFE('<div style="font:bold 14px Georgia"><span style="font-weight:normal">x</span></div>'), 'span'), 'font-weight:normal');
    eq('fontInherit', st(F('<table><tr><td style="font:inherit">x</td></tr></table>'), 'td'), 'font:inherit;font-family:Verdana;font-size:12px');
    eq('fontNotOne', st(F('<table><tr><td style="font:nonsense">x</td></tr></table>'), 'td'), 'font:nonsense;font-family:Verdana;font-size:12px');

    // ---- 6. E4 readable text ----
    var E4 = '<div style="background-color:#990000"><span id="a" style="color:#959595">low</span></div>'
        + '<p id="b" style="color:#777777">grey on white</p>'
        + '<p id="c" style="color:#777777; font-size:24px">large grey</p>'
        + '<p id="d" style="color:#777777; font-size:19px; font-weight:bold">bold grey</p>'
        + '<table><tr style="background-color:#070e22"><td id="e0" style="color:#e0e9f8"><a id="e" href="https://x.example/">link</a></td></tr></table>'
        + '<div style="background-color:#000"><span id="f" style="color:rgba(255,255,255,0.3)">faint</span></div>'
        + '<table><tr style="background-color:#070e22"><td id="g">no colour</td></tr></table>'
        + '<div style="background-color:#222"><span id="h" style="color:#444; opacity:0.5">dim</span></div>'
        + '<div style="background-color:#222; display:none"><span id="i" style="color:#333">hidden</span></div>'
        + '<p id="j" style="color:#767676">just passes</p>';
    var out6 = SAFE(E4);
    var ratioOf = function (html, sel, bg) { var s = st(html, sel); var m = /color:(#[0-9a-f]{3,6})/.exec(s || ''); if (!m) return 0; return T.ratio(T.col(m[1]), T.col(bg)); };
    chk('e4Band', ratioOf(out6, '#a', '#990000') >= 4.5 && ratioOf(out6, '#a', '#990000') < 4.7, st(out6, '#a'));
    chk('e4Grey', ratioOf(out6, '#b', '#ffffff') >= 4.5 && ratioOf(out6, '#b', '#ffffff') < 4.7, st(out6, '#b'));
    eq('e4Large', st(out6, '#c'), 'color:#777;font-size:24px');
    eq('e4LargeBold', st(out6, '#d'), 'color:#777;font-size:19px;font-weight:bold');
    chk('e4Link', ratioOf(out6, '#e', '#070e22') >= 4.5, st(out6, '#e'));
    chk('e4Alpha', ratioOf(out6, '#f', '#000000') >= 4.5, st(out6, '#f'));
    chk('e4NoColour', ratioOf(out6, '#g', '#070e22') >= 4.5 && at(out6, '#g', 'bgcolor') === '#070e22', [st(out6, '#g'), at(out6, '#g', 'bgcolor')]);
    var hs = st(out6, '#h'), hm = /color:(#[0-9a-f]{3,6})/.exec(hs || '');
    var hseen = hm ? { r: T.col(hm[1]).r * 0.5 + 0x22 * 0.5, g: T.col(hm[1]).g * 0.5 + 0x22 * 0.5, b: T.col(hm[1]).b * 0.5 + 0x22 * 0.5 } : null;
    chk('e4Opacity', hseen && T.ratio(hseen, T.col('#222')) >= 4.5, [hs, hseen && T.ratio(hseen, T.col('#222'))]);
    eq('e4Hidden', st(out6, '#i'), 'color:#333');
    eq('e4JustPasses', st(out6, '#j'), 'color:#767676');
    pending.push(window.penumbraEmailSafeCheck(E4).then(function (r) {
        // every diff here is a contrast fix
        chk('checkE4', r.diffCount === 0 && r.unreadableLeft === 0 && r.contrastFixed === 6, r);
    }));
    // a value hidden on purpose (the colour of a fill the email carries) stays hidden; light text on the email's own white comes back
    var HID = '<table><tr style="background-color:#ffffff"><td id="h1" style="color:#ffffff">0</td></tr><tr style="background-color:#f5f7fa"><td id="h2" style="color:#fff">0</td></tr>'
        + '<tr><td id="h3" style="background-color:#1d59b8;color:rgb(29, 89, 184)">0</td></tr></table><p id="h4" style="color:#fdfdfd">lost its dark ground</p>'
        + '<table><tr style="background-color:#ffffff"><td id="h5" style="color:#bbbbbb">pale</td></tr></table>';
    var outH = SAFE(HID);
    chk('hiddenStays', st(outH, '#h1') === 'color:#fff' && /color:#fff/.test(st(outH, '#h2')) && /color:#1d59b8/.test(st(outH, '#h3')), [st(outH, '#h1'), st(outH, '#h2'), st(outH, '#h3')]);
    chk('lostGroundComesBack', T.ratio(T.col(/color:([^;]+)/.exec(st(outH, '#h4'))[1]), { r: 255, g: 255, b: 255, a: 1 }) >= 4.5, st(outH, '#h4'));
    chk('paleStillFixed', T.ratio(T.col(/color:([^;]+)/.exec(st(outH, '#h5'))[1]), { r: 255, g: 255, b: 255, a: 1 }) >= 4.5, st(outH, '#h5'));
    // { contrast: false }: text colours stay as the theme drew them (a theme whose low contrast is the user's choice)
    var out6b = SAFE(E4, { contrast: false });
    eq('e4OptOut', st(out6b, '#b') + '|' + st(out6b, '#a') + '|' + st(out6b, '#e'), 'color:#777|color:#959595|null');
    pending.push(window.penumbraEmailSafeCheck(E4, { contrast: false }).then(function (r) {
        chk('checkE4OptOut', r.diffCount === 0 && r.intendedCount === 0 && r.contrastFixed === 0, r);
    }));

    // ---- 7. E5: the off switch, garbage in ----
    window.__pnbEmailSafeOff = true;
    eq('e5Off', SAFE(MT), MT);
    window.__pnbEmailSafeOff = false;
    eq('e5Empty', SAFE(''), '');
    eq('e5NotString', SAFE(null), null);
    var broken = '<table><tr><td style="color: rgb(1,2,3">x</td><div style="border: 1px solid ;;; color:">y</div>';
    chk('e5Broken', typeof SAFE(broken) === 'string', SAFE(broken));

    // ---- 7b. elements alike in all that counts are worked out once: random bodies against the pass that keeps nothing ----
    (function () {
        var seed = 20261206;
        function rnd(n) {   // mulberry32
            seed = (seed + 0x6D2B79F5) | 0;
            var x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
            x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
            return ((x ^ (x >>> 14)) >>> 0) % n;
        }
        function one(a) { return a[rnd(a.length)]; }
        var STYLES = ['', 'color: rgb(255, 255, 255)', 'color: #777', 'color: #f5f5f5', 'color: rgba(0, 0, 0, 0.55)', 'color: inherit', 'color: currentcolor; background: rgba(20, 40, 90, 0.5)',
            'background-color: rgb(7, 14, 34); color: rgb(224, 233, 248)', 'background-color: rgba(0, 0, 0, 0)', 'background: #fff', 'background-color: rgb(29, 89, 184)', 'background: transparent',
            'background-image: linear-gradient(90deg, #1d59b8 0%, #1d59b8 40%, transparent 40%)', 'background: linear-gradient(#eee, #ccc); color: #bbb', 'background-image: url(cid:x)',
            'font-family: Verdana, sans-serif; font-size: 13px', 'font-size: 11px', 'font-size: 0', 'font: italic 700 12px/1.4 Arial', 'font-weight: 400; font-style: normal', 'font-weight: bolder', 'font-size: 2em',
            'border: 1px solid rgba(0, 0, 0, 0.1)', 'border-width: 0px 1px 1px 0px; border-style: none solid solid none; border-color: currentcolor', 'border: 0', 'border-top: 2px dashed currentcolor',
            'text-align: left', 'text-align: right', 'text-align: start; vertical-align: middle', 'vertical-align: top', 'vertical-align: middle; white-space: normal', 'white-space: nowrap',
            'display: none', 'display: table-cell', 'visibility: hidden', 'opacity: 0.6', 'opacity: 1; cursor: pointer', 'padding: 4px 8px; line-height: 1.4', 'width: 120px !important; color: #999 !important',
            '--x: #c00; color: var(--x)', 'color: var(--x, #0a0)', 'color: var(--none)', 'color: color(srgb 0.2 0.3 0.4)', 'background-color: color-mix(in srgb, #1d59b8 30%, transparent)', 'color: transparent'];
        var ATTRS = ['', '', '', ' bgcolor="#102040"', ' bgcolor="#fff"', ' bgcolor="eeeeee"', ' align="right"', ' align="left"', ' valign="top"', ' valign="middle"', ' nowrap', ' hidden', ' class="a"',
            ' data-k="1"', ' border="1"', ' border="0"', ' rules="all"', ' frame="box"', ' width="40"', ' color="#eee"', ' color="red"', ' title="x"'];
        var TEXTS = ['', ' ', 'a', 'Duke', '&nbsp;', '<b>x</b>', '<a href="u">l</a>', '<a>n</a>', '<i></i>', '<span> </span>', '<font color="#eee">f</font>', '<svg width="4" height="4"><text fill="currentcolor">t</text></svg>'];
        // a table as a report has it: a column's cells and every other row are alike, but now and then one differs in one thing
        function body() {
            var k, out = '';
            function open(t, s, a) { return '<' + t + a + (s || rnd(3) === 0 ? ' style="' + s + '"' : '') + '>'; }
            function tag(t, inner) { return open(t, one(STYLES), one(ATTRS)) + inner + '</' + t + '>'; }
            function some(v, list) { return rnd(8) ? v : one(list); }
            function row(cols, look, depth) {
                var h = open('tr', some(look[0], STYLES), some(look[1], ATTRS));
                cols.forEach(function (c) { h += open(c[0], some(c[1], STYLES), some(c[2], ATTRS)) + (depth && rnd(12) === 0 ? table(depth - 1) : rnd(2) ? c[3] : one(TEXTS)) + '</' + c[0] + '>'; });
                return h + '</tr>';
            }
            function table(depth) {
                var cols = [], looks = [[one(STYLES), one(ATTRS)], [one(STYLES), '']], n = 2 + rnd(3), h = '', j;
                for (j = 0; j < n; j++) cols.push([rnd(6) ? 'td' : 'th', one(STYLES), rnd(2) ? '' : one(ATTRS), one(TEXTS)]);
                for (j = 0; j < 5 + rnd(8); j++) h += row(cols, looks[j % 2], depth);
                return tag('table', (rnd(2) ? tag('thead', row(cols, looks[0], 0)) : '') + tag('tbody', h));
            }
            for (k = 0; k < 2; k++) out += tag(one(['div', 'p', 'h2', 'pre', 'center', 'div']), one(TEXTS)) + tag('div', table(2) + one(TEXTS)) + table(1);
            return out;
        }
        var bad = [], n = 0, all = 0;
        window.__eshWorks = 0;
        for (var b = 0; b < 200; b++) {
            var h = body(), opts = { contrast: b % 5 !== 0 }, A = T.run(h, true, opts), w = window.__eshPlain(h, true, opts);
            all += A.stats.elements; n++;
            if (A.html !== w.html || JSON.stringify(A.stats) !== JSON.stringify(w.stats) || JSON.stringify(A.log) !== JSON.stringify(w.log)) {
                if (bad.length < 2) { for (var i = 0; i < A.html.length && A.html[i] === w.html[i];) i++; bad.push([b, A.html.slice(Math.max(0, i - 160), i + 60), w.html.slice(Math.max(0, i - 160), i + 60)]); } else bad.push(b);
            }
        }
        chk('onceSameAsEach', n === 200 && !bad.length, { bodies: n, elements: all, worked: window.__eshWorks, differ: bad.length, first: bad.slice(0, 2) });
        chk('onceIsUsed', window.__eshWorks > 0 && window.__eshWorks < all * 0.8, [window.__eshWorks, all]);   // over a fifth of them, some 40,000, came from one worked out before
        // a big nested body (a row holds three tables of its own): the work is for the sets in it, not for its elements
        function inner(r, k) {
            var t = '<table cellpadding="4" cellspacing="0" style="' + TABLE + '"><thead><tr style="' + THR + '">';
            for (var c = 0; c < 4; c++) t += '<th style="' + TH + '">Field ' + c + '</th>';
            t += '</tr></thead><tbody>';
            for (var q = 0; q < 3 + (r + k) % 4; q++) { t += '<tr style="' + (q % 2 ? TR2 : TR1) + '">'; for (c = 0; c < 4; c++) t += '<td data-column="' + c + '" style="' + CELL + '">' + (c === 2 && q % 3 === 0 ? '' : 'v ' + r + '.' + k + '.' + q + '.' + c) + '</td>'; t += '</tr>'; }
            return t + '</tbody></table>';
        }
        var big = '<table cellpadding="4" cellspacing="0" style="' + TABLE + '"><tbody>';
        for (var r = 0; r < 420; r++) big += '<tr style="' + (r % 2 ? TR2 : TR1) + '"><td style="' + CELL + '">Row ' + r + '</td><td style="' + CELL + '">' + inner(r, 0) + '</td><td style="' + CELL + '">' + inner(r, 1) + '</td><td style="' + CELL + '">' + inner(r, 2) + '</td></tr>';
        big += '</tbody></table>';
        window.__eshWorks = 0;
        var t0 = performance.now(), N = T.run(big, false, {}), ms = Math.round(performance.now() - t0);
        __R.report.nested = { chars: big.length, after: N.html.length, elements: N.stats.elements, worked: window.__eshWorks, ms: ms };
        chk('onceBigNested', N.stats.elements > 30000 && window.__eshWorks > 0 && window.__eshWorks < 120, __R.report.nested);
        chk('onceBigSame', N.html === window.__eshPlain(big, false, {}).html);
    })();

    // ---- 8. the synthetic 100 x 15 report (typical cell and rows), and a ~4,000-element one for the time ----
    var big = HEADER_BLOCK + mainTable(100, 15, false);
    var enc = new TextEncoder();
    var t0 = performance.now(); var outBig = SAFE(big); var tBig = performance.now() - t0;
    var rich = HEADER_BLOCK + mainTable(100, 15, true);
    var nRich = dom(rich).getElementsByTagName('*').length;
    var times = [];
    for (var rep = 0; rep < 5; rep++) { var t1 = performance.now(); var outRich = SAFE(rich); times.push(performance.now() - t1); }
    times.sort(function (x, y) { return x - y; });
    __R.report.plain100x15 = { charsBefore: big.length, charsAfter: outBig.length, bytesBefore: enc.encode(big).length, bytesAfter: enc.encode(outBig).length,
        saved: (100 * (1 - outBig.length / big.length)).toFixed(1) + '%', ms: Math.round(tBig), elements: dom(big).getElementsByTagName('*').length };
    __R.report.rich100x15 = { elements: nRich, charsBefore: rich.length, charsAfter: outRich.length, saved: (100 * (1 - outRich.length / rich.length)).toFixed(1) + '%',
        msMedianOf5: Math.round(times[2]), msAll: times.map(Math.round), stats: window.__pnbEmailSafeLast && window.__pnbEmailSafeLast.stats };
    chk('perfFastestUnder200', times[0] < 200, times);   // about 4,000 elements; the fastest of the five, as other suites may be running
    pending.push(window.penumbraEmailSafeCheck(big).then(function (r) {
        __R.report.checkPlain = { bytesBefore: r.bytesBefore, bytesAfter: r.bytesAfter, ms: r.ms, coloursConverted: r.coloursConverted,
            contrastFixed: r.contrastFixed, unreadableLeft: r.unreadableLeft, diffCount: r.diffCount, intendedCount: r.intendedCount, elements: r.elements, stats: r.stats };
        chk('checkBig', unintended(r).length === 0 && r.unreadableLeft === 0, unintended(r).slice(0, 5));
    }));
    pending.push(window.penumbraEmailSafeCheck(rich).then(function (r) {
        __R.report.checkRich = { bytesBefore: r.bytesBefore, bytesAfter: r.bytesAfter, ms: r.ms, unreadableLeft: r.unreadableLeft,
            diffCount: r.diffCount, intendedCount: r.intendedCount, contrastFixed: r.contrastFixed, firstDiffs: r.diffs.slice(0, 3) };
        chk('checkRich', unintended(r).length === 0 && r.unreadableLeft === 0, unintended(r).slice(0, 5));
    }));
    // what one cell costs before and after
    var cellBefore = '<td style="' + CELL + '">Duke University</td>';
    var oneRow = SAFE('<table><tr style="' + TR1 + '">' + cellBefore + '</tr></table>');
    __R.report.typicalCell = { before: cellBefore.length, after: oneRow.match(/<td[^>]*>Duke University<\/td>/)[0].length, html: oneRow.match(/<td[^>]*>Duke University<\/td>/)[0] };
} catch (e) {
    __R.fatal = String(e && e.stack || e);
}
window.__OUTP = Promise.all(pending).then(function () { __R.done = true; return __R; }, function (e) { __R.fatal = String(e && e.stack || e); return __R; });
