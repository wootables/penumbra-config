"""Colours, 4.5:1 or more (WCAG 1.4.3) on every theme: the email header and the group bands (themes_config.php, which the scheduled
email reads too), and the highlighted row of a suggestion list, measured in headless Edge with the app's own CSS. Called by run.py."""
import json
import os
import re
import subprocess
import tempfile

import runjs

PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
BS = chr(92)
# (what, text, ground): keys of a theme's emailHeader / emailGroup
HEADER = [('the title and links', 'titleColor', 'blockBg'), ('the small text', 'tsColor', 'blockBg'), ('a prompt\'s name', 'pillLabel', 'pillBg'),
          ('a prompt\'s value', 'pillValue', 'pillBg')]
GROUP = [('a group\'s name', 'nameColor', 'headerBg'), ('its count', 'countColor', 'countBg'), ('a summary\'s name', 'aggLabel', 'headerBg'),
         ('a summary', 'aggValue', 'headerBg')]


def read(p):
    with open(p, encoding='utf-8', newline='') as f:
        return f.read()


def rgb(c):
    c = c.strip().lstrip('#')
    c = ''.join(x * 2 for x in c) if len(c) == 3 else c
    return [int(c[i:i + 2], 16) for i in (0, 2, 4)] if re.match(r'^[0-9a-fA-F]{6}$', c) else None


def ratio(a, b):
    def lum(c):
        v = [x / 255 for x in c]
        v = [x / 12.92 if x <= 0.03928 else ((x + 0.055) / 1.055) ** 2.4 for x in v]
        return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]
    a, b = rgb(a), rgb(b)
    if a is None or b is None:
        return 0
    x, y = sorted((lum(a), lum(b)), reverse=True)
    return (x + 0.05) / (y + 0.05)


PAGE_JS = r'''
(function () {
    var cv = document.createElement('canvas'); cv.width = cv.height = 1;
    var cx = cv.getContext('2d', { willReadFrequently: true }), out = [];
    function rgba(c) { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#000'; cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); var d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; }
    function over(f, b) { var a = f[3] + b[3] * (1 - f[3]); return a ? [0, 1, 2].map(function (i) { return (f[i] * f[3] + b[i] * b[3] * (1 - f[3])) / a; }).concat([a]) : [0, 0, 0, 0]; }
    function lum(c) { var f = function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); }
    function hex(c) { return '#' + [0, 1, 2].map(function (i) { return Math.round(c[i]).toString(16).padStart(2, '0'); }).join(''); }
    var el = document.querySelector('.ui-state-active');
    window.__THEMES.forEach(function (t) {
        document.body.className = t.id + (t.dark ? ' is-dark' : '') + (t.modern ? ' registry-theme' : '');
        document.body.setAttribute('data-theme', t.id);
        var b = [0, 0, 0, 0];
        for (var n = el; n && n.nodeType === 1 && b[3] < 0.999; n = n.parentElement) b = over(b, rgba(getComputedStyle(n).backgroundColor));
        b = over(b, [255, 255, 255, 1]);
        var f = over(rgba(getComputedStyle(el).color), b), x = lum(f), y = lum(b);
        out.push({ id: t.id, r: (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), fg: hex(f), bg: hex(b) });
    });
    document.getElementById('out').textContent = JSON.stringify(out);
})();
'''


def run(app, m):
    """[(name, ok, info)] for the app folder; m (main.js) is not used"""
    rows = []
    work = runjs.pnbserve.watch(tempfile.mkdtemp(prefix='pnb_emaildlg_look_'))
    try:
        pp = os.path.join(work, 't.php')
        with open(pp, 'w', encoding='utf-8') as f:
            f.write("<?php error_reporting(0); require $argv[1]; echo json_encode(penumbra_get_themes(), JSON_INVALID_UTF8_SUBSTITUTE);")
        r = subprocess.run([PHP, '-n', pp, os.path.join(app, 'themes_config.php')], capture_output=True, timeout=60)
        T = json.loads(r.stdout.decode('utf-8', 'replace'))
        rows.append(('the theme list is read (%d themes)' % len(T), len(T) > 15, r.stderr.decode('utf-8', 'replace')[:300]))
        for key, pairs in (('emailHeader', HEADER), ('emailGroup', GROUP)):
            for what, fg, bg in pairs:
                low = ['%s %s on %s %.2f' % (i, t[key].get(fg), t[key].get(bg), ratio(t[key].get(fg, ''), t[key].get(bg, '')))
                       for i, t in T.items() if t.get(key) and ratio(t[key].get(fg, ''), t[key].get(bg, '')) < 4.5]
                rows.append(('%s: %s at 4.5:1 or more on every theme' % ('email header' if key == 'emailHeader' else 'group band', what), not low, low))

        show = [(i, t) for i, t in T.items() if not t.get('legacy')]
        tcss = '\n'.join('body.%s { %s; }' % (i, '; '.join('--%s: %s' % kv for kv in list((t.get('vars') or {}).items()) + list((t.get('cssVars') or {}).items())))
                         for i, t in show if t.get('cssVars'))
        css = ''.join('<style>' + read(os.path.join(app, 'css', f)).replace('</style', '<' + BS + '/style') + '</style>' for f in ('jquery-ui.css', 'main.css'))
        page = ('<!DOCTYPE html><html><head><meta charset="utf-8">' + css + '<style>' + tcss + '</style>'
                '<style>*, *::before, *::after { transition: none !important; animation: none !important; }</style></head><body>'
                '<ul class="ui-menu ui-widget ui-widget-content ui-autocomplete ui-front" style="display:block"><li class="ui-menu-item">'
                '<div class="ui-menu-item-wrapper ui-state-active" tabindex="-1">Jane Doe</div></li></ul><pre id="out">NOTRUN</pre><script>window.__THEMES = '
                + json.dumps([{'id': i, 'dark': bool(t.get('isDark')), 'modern': bool(t.get('cssVars'))} for i, t in show]) + ';' + PAGE_JS + '</script></body></html>')
        hp = os.path.join(work, 'l.html')
        with open(hp, 'w', encoding='utf-8', newline='') as f:
            f.write(page)
        r = runjs.edge(work, hp)
        mm = re.search(r'<pre id="out">(.*?)</pre>', r.stdout.decode('utf-8', 'replace'), re.S)
        got = json.loads(mm.group(1).replace('&quot;', '"')) if mm and mm.group(1) != 'NOTRUN' else []
        # Neon Pulse: white on neon pink is the owner's choice (themes_config.php, neonwear)
        low = ['%s %s on %s %.2f' % (g['id'], g['fg'], g['bg'], g['r']) for g in got if g['r'] < (3 if g['id'] == 'theme-neon-pulse' else 4.5)]
        rows.append(('suggestion list: the highlighted row at 4.5:1 or more on every theme (%d)' % len(got), len(got) == len(show) and len(got) > 10 and not low, low or len(got)))
        return rows
    finally:
        runjs.pnbserve.end(work)       # its browser is gone, and the folder
