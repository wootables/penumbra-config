"""bulkset suite, the look (2026-12-07, bulksync): the real dialog on index.php's own stylesheets, in their own order, in every theme.
L1 the pages came up; L2 every text of every step can be read (WCAG 1.4.3, 4.5:1); L3 nothing runs out of the dialog on a wide
window, a narrow one and a phone. Called by run.py; `stage(...)` is also there for taking pictures."""
import json
import os
import re
import subprocess
import time

STEPS = ('edit', 'plain', 'list', 'preview', 'done')
WIDTHS = ((1400, 900), (700, 900), (390, 800))
# 3:1 for an x (a sign, 1.4.11), and in Neon Pulse for the row of a list you are on: white on its neon fill is the owner's choice
# (themes_config.php, neonwear)
ALLOWED = lambda x: 3 if 'pnb-pill-x' in x['what'] or (x['theme'] == 'theme-neon-pulse' and 'the row you are on' in x['what']) else 4.5


def stage(folder, read, pick, php):
    """Writes look.html into folder (beside the files run.py puts there) and returns the themes, as the page wants them."""
    f = os.path.join(folder, 'themes.php')
    open(f, 'w', encoding='utf-8').write(
        "<?php error_reporting(0); require $argv[1]; ob_start(); penumbra_emit_theme_css(); $css = ob_get_clean();"
        " echo json_encode(array('themes' => penumbra_get_themes(), 'css' => $css), JSON_INVALID_UTF8_SUBSTITUTE);")
    got = json.loads(subprocess.run([php, '-n', f, pick('themes_config.php')], capture_output=True, timeout=60).stdout.decode('utf-8', 'replace'))
    themes = [{'id': i, 'dark': bool(t.get('isDark')), 'modern': bool(t.get('cssVars')), 'label': t.get('label')} for i, t in got['themes'].items() if not t.get('legacy')]
    part = lambda css: '<style>' + css.replace('</style', '<\\/style') + '</style>'
    out, t = '', read(pick('index.php'))
    t = t[t.index('href="css/jquery-ui.css"'):]   # (its error pages are documents of their own)
    for m in re.finditer(r'href="(css/[\w.-]+\.css)|(penumbra_emit_theme_css\(\);)|<style>(.*?)</style>', t, re.S):
        if m.group(1):
            p = pick(m.group(1).replace('/', os.sep))
            if os.path.isfile(p): out += part(read(p))
        elif m.group(2): out += part(re.sub(r'</?style[^>]*>', '', got['css']))
        else: out += part(re.sub(r'(?s)<\?(?:php|=).*?\?>', '', m.group(3)))
    out += ''.join(part(read(pick(os.path.join('css', n)))) for n in ('penumbra_repository.css', 'penumbra_bulkset.css'))   # loaded on first use
    html = ('<!doctype html><html><head><meta charset="utf-8"><title>look</title>' + out +
            '<style>*, *::before, *::after { transition: none !important; animation: none !important; }</style></head><body class="admin-view" data-theme="theme-default">'
            '<script>window.PENUMBRA_THEMES = ' + json.dumps({x['id']: {'label': x['label']} for x in themes}) + ';</script>'
            '<script src="jquery.js"></script><script src="jquery-ui.js"></script><script src="penumbra_people.js"></script>'
            '<script src="cand_bulkset.js"></script><script src="look.js"></script></body></html>')
    open(os.path.join(folder, 'look.html'), 'w', encoding='utf-8', newline='').write(html)
    open(os.path.join(folder, 'look.js'), 'w', encoding='utf-8', newline='').write(read(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'look.js')))
    return themes


def call(edge, js):
    r = edge.cmd('Runtime.evaluate', {'expression': js, 'awaitPromise': True, 'returnByValue': True})
    return r.get('result', {}).get('result', {}).get('value')


def goto(edge, size, step):
    edge.cmd('Emulation.setDeviceMetricsOverride', {'width': size[0], 'height': size[1], 'deviceScaleFactor': 1, 'mobile': False})
    at = '/look.html?%d' % edge.n   # an address of its own: the page before it still answers for a moment
    edge.cmd('Page.navigate', {'url': 'http://127.0.0.1:%d%s' % (edge.hp, at)})
    for _ in range(300):
        if call(edge, "location.href.endsWith('%s') && document.readyState === 'complete' && typeof window.__go" % at) == 'function': break
        time.sleep(0.05)
    return call(edge, 'window.__go(%s)' % json.dumps(step))


def run(edge, folder, read, pick, php):
    themes, ran, low, n, wide = stage(folder, read, pick, php), [], [], 0, []
    for size in WIDTHS:
        for step in STEPS:
            said = goto(edge, size, step)
            if said != 'ok': ran.append('%s at %d: %s' % (step, size[0], said)); continue
            wide += ['%s at %d: %s' % (step, size[0], x) for x in call(edge, 'window.__wide()') or []]
            if size is WIDTHS[0]:
                for x in call(edge, 'window.__read(%s)' % json.dumps(themes)) or []:
                    n += 1
                    if x['r'] < ALLOWED(x): low.append('%s, %s: %s "%s" %s on %s %.2f' % (x['theme'], step, x['what'], x['text'], x['fg'], x['bg'], x['r']))
    edge.cmd('Emulation.clearDeviceMetricsOverride')
    return [('L1 the dialog came up on the report page\'s stylesheets, in five states and three widths (%d themes)' % len(themes), len(themes) > 15 and not ran, '; '.join(ran)[:600]),
            ('L2 every text can be read in every theme (%d measured)' % n, n > len(themes) * 60 and not low, '%d too faint: ' % len(low) + '; '.join(low[:40])),
            ('L3 nothing runs out of the dialog, down to a phone', not wide, '; '.join(wide[:12]))]
