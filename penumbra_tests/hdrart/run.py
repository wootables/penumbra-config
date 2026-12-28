# =============================================================================
# WATERMARK SUITE "hdrart" (2026-12-07)
#
# View Options > Watermark off (body.pnb-no-watermark) takes away every picture a
# theme draws, also the ones painted in the header card's own background (the
# user: "Background images ... should also be considered as watermarks"). Each
# theme names its drawing in --hdr-art; the switch sets that to none.
#
# One page with the app's real main.css + density.css + the registry's variables
# (themes_config.php, through emit.php) walks every theme x on/off x header state
# x width in headless Edge and reads the COMPUTED styles. The theme list comes
# from the registry, so a NEW theme is covered: a picture that the switch misses
# turns B1 red (url() art) - gradient-only art goes into --hdr-art and CARD below.
#
#   py -3 run.py               candidate = the live webroot
#   py -3 run.py --app DIR     candidate = DIR (app layout; a file DIR lacks comes from live)
#   py -3 run.py --mutants     single-point edits of main.css, each must turn exactly its checks red
#   --keep                     keep the staging dir
#
# Stages into %TEMP%; writes nothing to the webroot. Needs Python 3 and Edge.
# =============================================================================
import html as htmllib, json, os, re, shutil, subprocess, sys, tempfile, time
sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve   # ends the browser and deletes its folder (_lib\README.md)
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass

HERE = os.path.dirname(os.path.abspath(__file__))
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = next(p for p in (r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe',
                        r'C:\Program Files\Microsoft\Edge\Application\msedge.exe') if os.path.exists(p))
WIDTHS = (1800, 1200, 700)

# theme -> how many background layers its header card keeps with Watermark off (its colours and light)
CARD = {'theme-dark-blue': 2, 'theme-graphite-brass': 3, 'theme-wolfpack': 0, 'theme-wolfpack-dark': 0, 'theme-midnight': 1,
        'theme-monochrome': 0, 'theme-solarized-light': 1, 'theme-solarized-dark': 1, 'theme-tangerine': 0, 'theme-amethyst': 3,
        'theme-matrix': 1, 'theme-hello-kitty': 0, 'theme-ember': 2}
# what stays with the option off: (theme, piece) -> why
STAYS = {('theme-light-sepia', 'body::before'): 'the paper', ('theme-light-sepia', 'header::after'): 'the paper',
         ('theme-light-sepia', 'toolbar'): 'the paper', ('theme-blueprint', 'header::before'): "the board's frame and tray",
         ('theme-neon-pulse', 'header::before'): 'the pulse in the tube',
         ('theme-gruvbox', 'header'): 'the stripes'}   # (2026-12-26) one SVG layer since grooveseam; gradients before, which B1 does not take for a picture
# the layer over the header is the side fades or the paper here, not a picture
AFTER_STAYS = ['theme-light-sepia', 'theme-ember', 'theme-graphite-brass', 'theme-solarized-dark', 'theme-solarized-light']
# these draw nothing behind the text or beside the page
NOTHING = {'theme-light-sepia', 'theme-neon-pulse', 'theme-gruvbox', 'theme-terminal'}

MUTANTS = {
    'noswitch':   ([('body.pnb-no-watermark #reportHeaderContainer {\n    --hdr-art: none !important;\n}\n', '')],
                   ['A2', 'B1', 'B2', 'E1']),
    'moonoutside': (None, ['B1', 'B2']),   # a url() layer in Penumbra Eclipse's own background, beside its --hdr-art (below)
    'sidefades':  ([(':not(.theme-graphite-brass):not(.theme-solarized-dark):not(.theme-solarized-light) #reportHeaderContainer::after {',
                     ':not(.theme-graphite-brass) #reportHeaderContainer::after {')], ['C1']),
    'glint':      ([('body.theme-solarized-dark.pnb-no-watermark #reportHeaderContainer {\n    border-image: none;\n    border-bottom-color: rgba(224, 174, 90, .5);\n}\n', '')], ['C2']),
    'leaves':     ([('body.theme-forest.pnb-no-watermark::before,   /* (hdrart) with the bamboo they fall from */\nbody.theme-forest.pnb-no-watermark::after,\n', '')], ['B1', 'D1']),
    'sparks':     ([('body.theme-ember.pnb-no-watermark::before,   /* (hdrart) with the coals they rise from */\nbody.theme-ember.pnb-no-watermark::after,\n', '')], ['D1']),
}

PAGE = '''<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>hdrart</title>
<link rel="stylesheet" href="css/main.css"><link rel="stylesheet" href="css/density.css">
%(vars)s
<style>*,*::before,*::after{animation:none !important;transition:none !important}
#reportInfoPanel,#promptInfoContainer{display:block !important}#defaultTitleView{display:none !important}</style></head>
<body data-theme="theme-default">
<div id="reportHeaderContainer" role="banner"><div id="defaultTitleView"></div>
 <div id="reportInfoPanel"><div style="margin-bottom:7px"><nav class="pnb-crumb"><a class="safe-home-link" href="#">PENUMBRA</a></nav></div>
  <h2 id="mainReportTitle">Awards by Unit</h2><div id="mainReportSubtitle" style="display:block">Fiscal year 2027</div></div>
 <div id="promptInfoContainer"><ul id="promptInfoList"><li>College: All</li></ul></div>
 <div id="reportSnippetOutput"><p>Awards received this fiscal year.</p></div></div>
<div id="resultsHeader"><div class="header-left"><input type="text" id="tableSearch"></div></div>
<div id="pnbSplitStage"><div id="table-view-container"><div id="results-wrapper"><table id="resultsTable"><thead><tr><th>A</th><th>B</th></tr></thead>
<tbody><tr class="zebra-light"><td>1</td><td>2</td></tr><tr class="zebra-dark"><td>3</td><td>4</td></tr></tbody></table></div></div></div>
<script>
window.addEventListener('load', function () {
  var THEMES = %(themes)s;
  var STATES = { normal: ['', ''], compact: ['density-compact', ''], easy: ['density-easy-read', ''], embed: ['embed-only-header', ''],
                 bare: ['pnb-bare-header', ''], collapsed: ['', 'is-collapsed'], split: ['pnb-layout-split', 'layout-split'], dash: ['', 'layout-dashboard'] };
  var EL = { body: 'body', header: '#reportHeaderContainer', title: '#mainReportTitle', toolbar: '#resultsHeader',
             td1: '#resultsTable tbody tr:nth-child(1) td:nth-child(2)', td2: '#resultsTable tbody tr:nth-child(2) td:nth-child(2)' };
  var P = ['backgroundImage', 'backgroundColor', 'borderImageSource', 'borderTopWidth', 'borderBottomWidth', 'borderBottomColor', 'display', 'color', 'height'];
  var out = {}, header = document.getElementById('reportHeaderContainer');
  THEMES.forEach(function (t) { Object.keys(STATES).forEach(function (st) { ['on', 'off'].forEach(function (mode) {
    var cls = t.id === 'theme-default' ? [] : [t.id];
    if (t.dark) { cls.push('is-dark'); } if (t.modern) { cls.push('registry-theme'); }
    if (mode === 'off') { cls.push('pnb-no-watermark'); } if (STATES[st][0]) { cls.push(STATES[st][0]); }
    document.body.className = cls.join(' '); document.body.setAttribute('data-theme', t.id); header.className = STATES[st][1];
    var rec = {};
    Object.keys(EL).forEach(function (k) { var el = document.querySelector(EL[k]); [null, '::before', '::after'].forEach(function (ps) {
      var cs = getComputedStyle(el, ps);
      if (ps && (cs.content === 'none' || cs.content === 'normal')) { return; }
      var o = {}; P.forEach(function (p) { o[p] = cs[p]; });
      if (k === 'header' && !ps) { o.art = cs.getPropertyValue('--hdr-art').trim(); }
      rec[k + (ps || '')] = o;
    }); });
    out[t.id + '|' + st + '|' + mode] = rec;
  }); }); });
  var pre = document.createElement('pre'); pre.id = 'out'; pre.textContent = JSON.stringify({ rules: document.styleSheets[0].cssRules.length, rec: out });
  document.body.textContent = ''; document.body.appendChild(pre);
});
</script></body></html>'''


def stage(app):
    d = pnbserve.watch(tempfile.mkdtemp(prefix='pnbhdrart_'))
    os.makedirs(os.path.join(d, 'css'))
    for f in ('css/main.css', 'css/density.css', 'themes_config.php'):
        src = os.path.join(app, f) if app and os.path.isfile(os.path.join(app, f)) else os.path.join(LIVE, f)
        shutil.copyfile(src, os.path.join(d, f))
    shutil.copyfile(os.path.join(HERE, 'emit.php'), os.path.join(d, 'emit.php'))
    r = subprocess.run([PHP, os.path.join(d, 'emit.php'), os.path.join(d, 'themes_config.php'), d], capture_output=True, text=True, timeout=120)
    assert os.path.isfile(os.path.join(d, 'themes.json')), 'emit.php: ' + r.stdout + r.stderr
    return d


def run_page(d, w):
    themes = [t for t in json.load(open(os.path.join(d, 'themes.json'), encoding='utf-8')) if not t['legacy']]
    page, dom = os.path.join(d, 'page.html'), os.path.join(d, 'dom.txt')
    open(page, 'w', encoding='utf-8', newline='\n').write(PAGE % {'vars': open(os.path.join(d, 'theme_css.html'), encoding='utf-8').read(),
                                                                  'themes': json.dumps([{k: t[k] for k in ('id', 'dark', 'modern')} for t in themes])})
    for _ in range(3):
        prof = tempfile.mkdtemp(prefix='prof', dir=d)
        with open(dom, 'wb') as fh:
            p = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-first-run', '--disable-extensions', '--hide-scrollbars',
                                  '--allow-file-access-from-files', '--user-data-dir=' + prof, '--window-size=%d,900' % w,
                                  '--virtual-time-budget=60000', '--dump-dom', 'file:///' + page.replace(os.sep, '/')], stdout=fh, stderr=subprocess.DEVNULL)
            t0 = time.time()
            while time.time() - t0 < 120 and p.poll() is None:
                time.sleep(0.5)
                if b'</html>' in open(dom, 'rb').read()[-400:]:
                    break
        pnbserve.end(prof)
        m = re.search(r'<pre id="out">(.*?)</pre>', open(dom, encoding='utf-8', errors='replace').read(), flags=re.S)
        if m:
            o = json.loads(htmllib.unescape(m.group(1)))
            return themes, o['rules'], o['rec']
    raise RuntimeError('no answer from Edge at width %d' % w)


def layers(s):
    out, depth, cur, q = [], 0, '', None
    for ch in s:
        if q:
            q = None if ch == q else q
        elif ch in '"\'':
            q = ch
        elif ch in '()':
            depth += 1 if ch == '(' else -1
        elif ch == ',' and depth == 0:
            out.append(cur.strip()); cur = ''
            continue
        cur += ch
    out.append(cur.strip())
    return [x for x in out if x and x != 'none']


def shown(o):
    return bool(o) and o['display'] != 'none'


def check(d):
    """{check id: [what is wrong, ...]} - an empty list is a pass"""
    res = {k: [] for k in ('R1', 'A1', 'A2', 'B1', 'B2', 'C1', 'C2', 'D1', 'D2', 'E1', 'E2')}
    for w in WIDTHS:
        themes, rules, rec = run_page(d, w)
        ids = [t['id'] for t in themes]
        if rules < 3000 or len(ids) < 22 or set(CARD) - set(ids):
            res['R1'].append('width %d: %d rules, %d themes' % (w, rules, len(ids)))
        for key, r in rec.items():
            t, st, mode = key.split('|')
            at = '%s %s %d' % (t, st, w)
            if mode == 'off':
                if r['header']['art'] not in ('', 'none'):
                    res['A2'].append(at)
                for piece, o in r.items():
                    if piece.startswith('title') or not shown(o):
                        continue   # the mark beside the title stays
                    if 'url(' in o['backgroundImage'] and (t, piece) not in STAYS:
                        res['B1'].append('%s: %s' % (at, piece))
        for t in ids:
            on, off = rec[t + '|normal|on'], rec[t + '|normal|off']
            at = '%s %d' % (t, w)
            if t in CARD:
                # the drawing is named in --hdr-art and the card paints it (two themes draw theirs on wider windows only)
                if w == 1800 and (on['header']['art'] in ('', 'none') or len(layers(on['header']['backgroundImage'])) <= CARD[t]):
                    res['A1'].append(at)
                if len(layers(off['header']['backgroundImage'])) != CARD[t]:
                    res['B2'].append('%s: %d layers, the card has %d' % (at, len(layers(off['header']['backgroundImage'])), CARD[t]))
            elif on['header']['art'] not in ('', 'none'):
                res['A1'].append(at + ': has --hdr-art but is not in CARD')
            if t in AFTER_STAYS and on.get('header::after', {}).get('backgroundImage') != off.get('header::after', {}).get('backgroundImage'):
                res['C1'].append(at)
            # nothing but pictures moves
            for piece, p in (('header', 'height'), ('header', 'backgroundColor'), ('header', 'borderTopWidth'), ('header', 'borderBottomWidth'),
                             ('title', 'color'), ('title', 'height'), ('toolbar', 'height'), ('body', 'backgroundColor')):
                if on[piece][p] != off[piece][p]:
                    res['E2'].append('%s: %s %s %s -> %s' % (at, piece, p, on[piece][p], off[piece][p]))
            if w == 1800:
                same = all(on.get(x) == off.get(x) or (x == 'header' and dict(on[x], art='') == dict(off[x], art='')) for x in set(on) | set(off))
                if same != (t in NOTHING):
                    res['E1'].append('%s: the switch %s' % (t, 'changes nothing' if same else 'changes something'))
        e = rec['theme-solarized-dark|normal|off']['header']
        if e['borderImageSource'] != 'none' or e['borderBottomColor'] != 'rgba(224, 174, 90, 0.5)':
            res['C2'].append('width %d: %s %s' % (w, e['borderImageSource'][:40], e['borderBottomColor']))
        for t in ('theme-forest', 'theme-ember'):
            for ps in ('body::before', 'body::after'):
                if w == 1800 and not shown(rec[t + '|normal|on'].get(ps)):
                    res['D1'].append('%s %s is not drawn with the option on' % (t, ps))
                if shown(rec[t + '|normal|off'].get(ps)):
                    res['D1'].append('%s %s still drawn at %d' % (t, ps, w))
        if 'url(' in rec['theme-harbor|normal|off'].get('body::after', {}).get('backgroundImage', ''):
            res['D2'].append("Harbor's lighthouse at %d" % w)
    return res


WHAT = {'R1': 'the stylesheet loaded and every registry theme was walked',
        'A1': 'each drawing is named in --hdr-art and painted while the option is on',
        'A2': 'off: --hdr-art is none on every theme, in every header state and width',
        'B1': 'off: no picture is left behind the header, toolbar, page or cells',
        'B2': "off: the card keeps exactly its own layers (colours and light)",
        'C1': 'off: the side fades and the paper stay',
        'C2': "off: Penumbra Eclipse's hairline is plain, with no glint under a moon that is gone",
        'D1': 'off: no falling leaves (Zen Forest) and no rising sparks (Ember)',
        'D2': "off: no lighthouse (Harbor)",
        'E1': 'the switch changes every theme but the four that draw nothing',
        'E2': 'nothing moves: sizes, text colours and flat colours are the same on and off'}


def main():
    args = sys.argv[1:]
    app = args[args.index('--app') + 1] if '--app' in args else None
    d = stage(app)
    css = os.path.join(d, 'css', 'main.css')
    good = open(css, encoding='utf-8', newline='').read()
    fails = 0
    try:
        if '--mutants' not in args:
            for k, v in check(d).items():
                print('%-4s %s  %s%s' % ('ok' if not v else 'FAIL', k, WHAT[k], '' if not v else '\n       ' + '\n       '.join(v[:6]) + ('\n       .. %d more' % (len(v) - 6) if len(v) > 6 else '')))
                fails += bool(v)
            print('\n%d checks, %d failed' % (len(WHAT), fails))
        else:
            for name, (edits, want) in MUTANTS.items():
                s = good
                if name == 'moonoutside':
                    i = s.index('68% 50% / 430px 430px no-repeat')
                    j = s.index('        var(--hdr-art),\n', i)
                    s = s[:j] + "        url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E\") 0 0 no-repeat,\n" + s[j:]
                else:
                    for a, b in edits:
                        assert s.count(a) == 1, '%s: the text to change is there %d times' % (name, s.count(a))
                        s = s.replace(a, b)
                open(css, 'w', encoding='utf-8', newline='').write(s)
                red = sorted(k for k, v in check(d).items() if v)
                ok = red == sorted(want)
                fails += not ok
                print('%-4s mutant %-12s red: %s%s' % ('ok' if ok else 'FAIL', name, ' '.join(red) or 'none', '' if ok else '   wanted: ' + ' '.join(want)))
            print('\n%d mutants, %d wrong' % (len(MUTANTS), fails))
    finally:
        pnbserve.end(d, keep='--keep' in args)
    sys.exit(1 if fails else 0)


main()
