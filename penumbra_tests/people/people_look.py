"""The look of people in every theme, measured in headless Edge on the four pages' own stylesheets in their own order, with the markup
js/penumbra_people.js makes: every text readable (WCAG 1.4.3, 4.5:1; an x 3:1, 1.4.11), one person's pill alike wherever it is, and a
report's tags as they were. Called by run.py."""
import json
import os
import re
import subprocess
import tempfile

import runjs
from people_helper import text

PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
BS = chr(92)
# stylesheets a page loads later, after its own links (the repository and the journal panel)
LATER = {'index.php': ['css/penumbra_repository.css', 'css/penumbra_journal.css']}
PAGES = {'index.php': '', 'dashboard.php': 'pnb-dash', 'grants_admin.php': 'pnb-adm pnb-adm-dz', 'tags_admin.php': 'pnb-adm pnb-adm-dz',
         'system_notice.php': 'pnb-adm pnb-adm-dz'}   # (2026-12-11, whoscope) Notice & Maintenance: People


def sheets(app, page, theme_css):
    """the page's styles in order: its links, the theme's variables where the page prints them, its own <style>"""
    out, part = '', lambda css: '<style>' + css.replace('</style', '<' + BS + '/style') + '</style>'
    t = app.read(page)
    if page == 'index.php':   # (its error pages are documents of their own)
        t = t[t.index('href="css/jquery-ui.css"'):]
    if page.endswith('_admin.php') or 'penumbra_admin_head(' in t:   # penumbra_admin_head() comes first
        head = app.read('penumbra_admin_chrome.php')
        head = head[head.index('href="css/main.css'):head.index('penumbra_emit_theme_css();') + 30]
        t = '<link ' + head + t
    for m in re.finditer(r'href="(css/[\w.-]+\.css)|(penumbra_emit_theme_css\(\);)|<style>(.*?)</style>', t, re.S):
        if m.group(1):
            if os.path.exists(os.path.join(app.root, *m.group(1).split('/'))):
                out += part(app.read(m.group(1)))
        elif m.group(2):
            out += '<style>' + theme_css + '</style>'
        else:
            out += part(re.sub(r'(?s)<\?(?:php|=).*?\?>', '', m.group(3)))
    return out + ''.join(part(app.read(f)) for f in LATER.get(page, []))


def run(app):
    rows, work = [], runjs.pnbserve.watch(tempfile.mkdtemp(prefix='pnb_people_look_'))
    try:
        pp = os.path.join(work, 't.php')
        with open(pp, 'w', encoding='utf-8') as f:
            f.write("<?php error_reporting(0); require $argv[1]; ob_start(); penumbra_emit_theme_css(); $css = ob_get_clean();"
                    " echo json_encode(array('themes' => penumbra_get_themes(), 'css' => $css), JSON_INVALID_UTF8_SUBSTITUTE);")
        r = subprocess.run([PHP, '-n', pp, os.path.join(app.root, 'themes_config.php')], capture_output=True, timeout=60)
        got = json.loads(r.stdout.decode('utf-8', 'replace'))
        T = got['themes']
        css = re.sub(r'</?style[^>]*>', '', got['css'])
        show = [{'id': i, 'dark': bool(t.get('isDark')), 'modern': bool(t.get('cssVars'))} for i, t in T.items() if not t.get('legacy')]
        rows.append(('the theme list is read (%d themes)' % len(show), len(show) > 15 and len(css) > 1000, r.stderr.decode('utf-8', 'replace')[:300]))
        pill, lists = {}, {}
        for page, body in PAGES.items():
            html = ('<!DOCTYPE html><html><head><meta charset="utf-8">' + sheets(app, page, css) +
                    '<style>*, *::before, *::after { transition: none !important; animation: none !important; } #out { display: none; }</style></head><body><div id="root"></div><pre id="out">NOTRUN</pre>'
                    '<script>window.__PAGE = ' + json.dumps(page) + '; window.__BODY = ' + json.dumps(body) + '; window.__THEMES = ' + json.dumps(show) + ';</script>'
                    '<script>' + runjs.safe(app.read('js/penumbra_people.js')) + '</script><script>' + runjs.safe(text('look_page.js')) + '</script></body></html>')
            hp = os.path.join(work, page + '.html')
            with open(hp, 'w', encoding='utf-8', newline='') as f:
                f.write(html)
            r = runjs.edge(work, hp, '--window-size=1400,1000', '--virtual-time-budget=20000')
            out = r.stdout.decode('utf-8', 'replace')
            m = re.search(r'<pre id="out">(.*?)</pre>', out, re.S)
            if not m or m.group(1) == 'NOTRUN':
                rows.append((page + ': the page ran', False, r.stderr.decode('utf-8', 'replace')[-500:]))
                continue
            res = json.loads(m.group(1).replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&amp;', '&'))
            # Neon Pulse: white on its neon fill is the owner's choice (themes_config.php, neonwear), here in the highlighted row of a list
            low, n = [], 0
            for x in res['text']:
                n += 1
                need = 3 if x['part'] == 'x' or (x['theme'] == 'theme-neon-pulse' and x['what'].startswith('list, highlighted')) else 4.5
                if x['r'] < need:
                    low.append('%s %s %s: %s on %s %.2f' % (x['theme'], x['what'], x['part'], x['fg'], x['bg'], x['r']))
            rows.append(('%s: every text of every pill and row can be read, in every theme (%d measured)' % (page, n), n >= len(show) * 10 and not low, low[:12] or n))
            for k, ok, info in res['checks']:
                rows.append((page + ': ' + k, ok, info))
            for k, v in res['pill'].items():
                pill[page + ' ' + k] = v
            for k, v in res['list'].items():
                lists[page + ' ' + k] = v
            if page != 'tags_admin.php':   # once more in high contrast
                with open(hp, 'w', encoding='utf-8', newline='') as f:
                    f.write(html.replace('<script>window.__PAGE', '<script>window.__HC = 1; window.__PAGE'))
                r = runjs.edge(os.path.join(work, 'hc'), hp, '--force-high-contrast', '--window-size=1400,1000', '--virtual-time-budget=20000')
                m = re.search(r'<pre id="out">(.*?)</pre>', r.stdout.decode('utf-8', 'replace'), re.S)
                res = json.loads(m.group(1).replace('&lt;', '<').replace('&gt;', '>').replace('&quot;', '"').replace('&amp;', '&')) if m and m.group(1) != 'NOTRUN' else {'checks': [['high contrast: the page ran', False, '']]}
                for k, ok, info in res['checks']:
                    rows.append((page + ': ' + k, ok, info))
        # a list of suggestions (jQuery UI's four, the notes', a dashboard's, Grants'), then a person's pill: one look in every place, theme by theme
        first = sorted(lists)[0] if lists else ''
        bad = ['%s, %s: %s, not %s' % (k, t, v[t], lists[first][t]) for k, v in lists.items() for t in v if v[t] != lists[first][t]]
        rows.append(('a list of suggestions has one panel, one row and one highlight, theme by theme (%s)' % '; '.join(sorted(lists)), len(lists) == 5 and not bad, bad[:6] or len(lists)))
        for what, some in (('a person\'s pill', {k: v for k, v in pill.items() if not k.endswith('marked')}), ('a marked one', {k: v for k, v in pill.items() if k.endswith('marked')})):
            first = sorted(some)[0] if some else ''
            bad = ['%s, %s: %s, not %s' % (k, t, v[t], some[first][t]) for k, v in some.items() for t in v if v[t] != some[first][t]]
            rows.append(('%s has one look in all %d places, theme by theme (%s)' % (what, len(some), '; '.join(sorted(some))), len(some) == 6 and not bad, bad[:8] or len(some)))
        return rows
    finally:
        runjs.pnbserve.end(work)       # its browser is gone, and the folder
