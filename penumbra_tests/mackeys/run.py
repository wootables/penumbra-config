# =============================================================================
# MACKEYS SUITE (2026-12-06) - the keys a Mac's reader is shown (js/penumbra_keys.js)
#
# The app writes its keys the Windows way and js/penumbra_keys.js turns them on a Mac: Cmd+K in a sentence, the menus' symbols on a
# key chip, Control kept for Space, Q and Tab, fn with an F key and with an arrow for Page Up / Page Down / Home / End.
# Each scenario opens the REAL page (mk_harness.py) twice, as a Mac and as Windows, reads the same things on both (driver.js) and
# compares: nothing of Windows left on the Mac, nothing changed on Windows.
#   unit    the helper alone against tables.json (names, chips, keycaps, sentences, HTML, pieces of page; turned twice; Windows)
#   page    every title, placeholder and label the server wrote        sheet   the "?" sheet, row by row
#   press   every key the sheet names, pressed as that keyboard sends it: the same thing happens on both
#   quick   Quick actions' keycaps, words and tips                     menus   the page's, a heading's, a cell's, a selection's menu
#   find    Find's bar and its Select key (Option+A types a letter)    words   a toast, the loading tips, an AI answer, the SQL editor's tip
#   help    the WHOLE rendered help, as main.js loads it               tips    tooltips, real hovers (a late title, a cell's, one with a single key)
#   arrows  Cmd with an arrow in a field and at a wide table's edge    static  the three pages load the helper first; one Mac test
#
#   py -3 run.py                  candidate = the live files
#   py -3 run.py --stage DIR      a stage in the app layout (what it lacks comes from live)
#   py -3 run.py --control        the app WITHOUT the helper file: every check but the guards goes RED
#   py -3 run.py --mutants | --mutant NAME[,NAME]
#   --scn a,b   a subset;  --dump  what the page showed, as JSON
# Builds on the wsmenu page (..\wsmenu\mk_harness.py; PNB_COLMENU_DIR names another colmenu folder) and renders the help with
# ..\helpv2\render.php. Headless Edge over CDP; stages into %TEMP%\pnb_mk_*; writes nothing to the webroot.
# =============================================================================
import html, json, os, re, shutil, socket, subprocess, sys, tempfile, time, urllib.request
import websocket
try: sys.stdout.reconfigure(encoding='utf-8', errors='replace')
except Exception: pass

HERE = os.path.dirname(os.path.abspath(__file__))
APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
TESTS = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests'
PHP = r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\php.exe'
EDGE = r'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
LIBS = ['jquery-3.7.1.min.js', 'jquery-ui.min.js', 'moment.min.js', 'pako.min.js', 'codemirror.min.js', 'sql.min.js',
        'show-hint.js', 'foldcode.js', 'foldgutter.js', 'brace-fold.js', 'comment-fold.js', 'placeholder.js',
        'penumbra_snippet_help.js', 'purify.min.js', 'penumbra_template.js', 'penumbra_people.js', 'penumbra_tiles.js', 'penumbra_a11y.js', 'penumbra_grouplist.js']
CSS = ['density.css', 'penumbra_colwidths.css', 'penumbra_grouplist.css', 'penumbra_cellsel.css', 'penumbra_find.css', 'penumbra_palette.css',
       'penumbra_colmenu.css', 'penumbra_cards.css', 'penumbra_wsmenu.css', 'main.css']
SCN = ['unit', 'static', 'page', 'sheet', 'press', 'quick', 'menus', 'find', 'words', 'help', 'arrows', 'tips']
CHK = {
    'unit': ['U-tables'],
    'static': ['X-pages', 'X-oneTest', 'X-plain', 'X-asides'],
    'page': ['P-none', 'P-same', 'P-win', 'P-handle', 'P-aria'],
    'sheet': ['S-rows', 'S-keys', 'S-left', 'S-legend', 'S-win'],
    'press': ['K-same', 'K-taken', 'K-menu', 'K-win'],
    'quick': ['Q-opens', 'Q-caps', 'Q-words', 'Q-left', 'Q-back'],
    'menus': ['M-page', 'M-tips', 'M-sel', 'M-left', 'M-win'],
    'find': ['F-opens', 'F-tips', 'F-optA', 'F-optOther'],
    'words': ['W-toast', 'W-tips', 'W-ai', 'W-editor'],
    'help': ['H-left', 'H-kbd', 'H-note', 'H-asides'],
    'arrows': ['A-field', 'A-page', 'A-wide', 'A-narrow'],
    'tips': ['T-late', 'T-cell', 'T-single'],
}
# what holds without the helper too: Windows' own side, the keys themselves (they never needed it), the two arrow guards
GUARDS = {'S-rows', 'S-win', 'M-win', 'P-win', 'K-win', 'P-same', 'X-asides', 'X-pages', 'X-oneTest', 'H-asides', 'T-cell', 'Q-opens', 'F-opens', 'F-optOther', 'H-note',
          'A-field', 'A-page', 'A-wide', 'A-narrow'}

# (text key, anchor, replacement): each mutant must turn the checks it names red
MUTANTS = {
    # --- the helper
    'u-space': ([('keys', "if (!/^(?:space|q|tab)$/.test(low(real[i]))) { stay = false; }", "stay = false;")], ['U-tables', 'S-keys', 'M-sel'], ['unit', 'sheet', 'menus']),
    'u-order': ([('keys', "ORDER = ['Control', 'Option', 'Shift', 'Cmd']", "ORDER = ['Cmd', 'Control', 'Option', 'Shift']")], ['U-tables', 'S-keys', 'Q-caps'], ['unit', 'sheet', 'quick']),
    'u-loose': ([('keys', "return full ? str.replace(LONE,", "return true ? str.replace(LONE,"), ('keys', "if (!(full ? MAYBE_FULL : MAYBE).test(str)) { return s; }", "")], ['U-tables', 'W-toast', 'W-ai'], ['unit', 'words']),
    'u-tags': ([('keys', "return bit.charAt(0) === '<' ? bit : text(bit, full); });", "return text(bit, full); });")], ['U-tables', 'W-toast', 'W-ai'], ['unit', 'words']),
    'u-lit': ([('keys', "if (seen.indexOf(k) >= 0 || within(k, '.pnb-key-lit')) { continue; }", "if (seen.indexOf(k) >= 0) { continue; }")], ['U-tables'], ['unit']),
    'u-mac': ([('keys', "        return /mac|iphone|ipad|ipod/i.test(p);\n", "        return true;\n")], ['U-tables', 'P-win', 'S-win', 'M-win'], ['unit', 'page', 'sheet', 'menus']),
    'u-nopage': ([('keys', "function page() { if (isMac() && document.body) { dom(document.body, false); } }", "function page() { }")], ['P-none', 'P-handle', 'P-aria'], ['page']),
    'u-fkey': ([('keys', "var mine = full || within(el, '[data-pnb-keys]'), i, v, v2;", "var mine = full, i, v, v2;")], ['U-tables', 'P-handle'], ['unit', 'page']),
    'u-win': ([('keys', "all(root, '.pnb-key-win').forEach(", "[].forEach(")], ['U-tables', 'H-kbd', 'H-left'], ['unit', 'help']),
    'k-none': ([('keys', "    w.addEventListener('keydown', menuKey);\n", "")], ['K-same', 'K-taken', 'K-menu'], ['press']),
    'k-button': ([('keys', "view: win, button: 0, buttons: 0,", "view: win, button: 2, buttons: 2,")], ['K-same', 'K-menu'], ['press']),
    'k-twice': ([('keys', "if (e.defaultPrevented || e.repeat ||", "if (e.repeat ||")], ['K-menu'], ['press']),
    'k-held': ([('keys', "if (e.defaultPrevented || e.repeat ||", "if (e.defaultPrevented ||")], ['K-menu'], ['press']),
    'k-any': ([('keys', "!e.shiftKey || e.ctrlKey || e.altKey || e.metaKey || !isMac()", "!isMac()")], ['K-menu'], ['press']),
    'k-eats': ([('keys', "clientY: Math.max(4, Math.round(r.bottom - 4)) }))) { e.preventDefault(); }", "clientY: Math.max(4, Math.round(r.bottom - 4)) })) || 1) { e.preventDefault(); }")], ['K-menu'], ['press']),
    'k-pop': ([('keys', "        if (pop) { pop.addEventListener('keydown', menuKey); }\n", "")], ['K-menu'], ['press']),
    'k-win': ([('keys', "e.metaKey || !isMac()) { return; }", "e.metaKey) { return; }")], ['K-win'], ['press']),
    # --- main.js
    'm-tip': ([('main', "if (window.PenumbraKeys && !this.closest('td, .pnb-card')) t = window.PenumbraKeys.text(t);", "")], ['T-late'], ['tips']),
    'm-tipcell': ([('main', "if (window.PenumbraKeys && !this.closest('td, .pnb-card')) t =", "if (window.PenumbraKeys) t =")], ['T-cell'], ['tips']),
    'm-toast': ([('main', "const safeText = window.PenumbraKeys ? window.PenumbraKeys.html(cleanText) : cleanText;", "const safeText = cleanText;")], ['W-toast'], ['words']),
    'm-ai': ([('main', "return window.PenumbraKeys ? window.PenumbraKeys.html(html) : html;", "return html;")], ['W-ai'], ['words']),
    'm-editor': ([('main', "if (window.PenumbraKeys) window.PenumbraKeys.dom(tip, true);", "")], ['W-editor'], ['words']),
    'm-load': ([('main', "_pnbKeyHtml(tips[idx], true)", "tips[idx]")], ['W-tips'], ['words']),
    'm-chip': ([('main', "var c = _pnbKeyChip(k);", "var c = k;")], ['S-keys', 'S-left'], ['sheet']),
    'm-dup': ([('main', "if (!c || (from[c] && from[c] !== k)) return;", "if (!c) return;")], ['S-keys'], ['sheet']),
    'm-twice': ([('main', "if (!c || (from[c] && from[c] !== k)) return;", "if (!c || from[c]) return;")], ['S-keys', 'S-win'], ['sheet']),
    'm-label': ([('main', "esc(_pnbKeyText(label, true))", "esc(label)")], ['S-left'], ['sheet']),
    'm-legend': ([('main', "        if (window.PenumbraKeys && window.PenumbraKeys.isMac()) {\n            html += '<p class=\"pnb-keys-intro pnb-keys-mac\">", "        if (false) {\n            html += '<p class=\"pnb-keys-intro pnb-keys-mac\">")], ['S-legend'], ['sheet']),
    'm-help': ([('main', "if (window.PenumbraKeys) window.PenumbraKeys.dom($('#helpContentContainer')[0], true);", "")], ['H-left', 'H-kbd'], ['help']),
    'm-caret': ([('main', "if (e.metaKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && _pnbIsTypingTarget(e.target)) return;", "")], ['A-field'], ['arrows']),
    'm-back': ([('main', "} else if (e.metaKey && _pnbHorizontalScrollTargets().some(", "} else if (false && _pnbHorizontalScrollTargets().some(")], ['A-wide'], ['arrows']),
    'm-allback': ([('main', "} else if (e.metaKey && _pnbHorizontalScrollTargets().some(function (t) { return t.scrollWidth > t.clientWidth + 2; })) {", "} else if (e.metaKey) {")], ['A-narrow'], ['arrows']),
    # --- the modules
    'q-caps': ([('pal', "keyCaps(it.keys).map(", "it.keys.map(")], ['Q-caps'], ['quick']),
    'q-sub': ([('pal', "esc(keyText(it.sub))", "esc(it.sub)")], ['Q-words', 'Q-left'], ['quick']),
    'q-back': ([('pal', "chipText ? keyText('Back (Backspace)', true) : '';", "chipText ? 'Back (Backspace)' : '';")], ['Q-back'], ['quick']),
    'w-note': ([('ws', "esc(window.PenumbraKeys ? window.PenumbraKeys.note(it.note) : it.note)", "esc(it.note)")], ['M-page'], ['menus']),
    'w-tip': ([('ws', "(it.title ? ' title=\"' + esc(keyText(it.title)) + '\"' : '')", "(it.title ? ' title=\"' + esc(it.title) + '\"' : '')")], ['M-tips', 'M-left'], ['menus']),
    'w-fkey': ([('ws', "function fKey(k) { return window.PenumbraKeys ? window.PenumbraKeys.name(k, true) : k; }", "function fKey(k) { return k; }")], ['M-page'], ['menus']),
    'c-note': ([('menu', "return window.PenumbraKeys ? window.PenumbraKeys.note(s) : s;", "return s;")], ['M-sel', 'M-left'], ['menus']),
    'c-tip': ([('menu', "return window.PenumbraKeys ? window.PenumbraKeys.text(s) : s;", "return s;")], ['M-left'], ['menus']),
    'f-bar': ([('find', "if (window.PenumbraKeys) { window.PenumbraKeys.dom(bar, true); }", "")], ['F-tips'], ['find']),
    'f-says': ([('find', "keyText(' - Ctrl+C copies them, one per line')", "' - Ctrl+C copies them, one per line'")], ['F-optA'], ['find']),
    'f-optA': ([('find', " || (e.code === 'KeyA' && !/^[a-z]$/i.test(k))", "")], ['F-optA'], ['find']),
    'f-optAny': ([('find', "(e.code === 'KeyA' && !/^[a-z]$/i.test(k))", "(!/^[a-z]$/i.test(k))")], ['F-optOther'], ['find']),
    # --- the pages and the help
    'x-late': ([('index', "<script defer src=\"js/penumbra_keys.js?v=", "<script defer src=\"js/zz_gone.js?v=")], ['X-pages'], ['static']),
    'x-dash': ([('dash', "<script src=\"js/penumbra_keys.js?v=", "<script src=\"js/zz_gone.js?v=")], ['X-pages'], ['static']),
    'x-chrome': ([('chrome', "<script src=\"js/penumbra_keys.js?v=", "<script src=\"js/zz_gone.js?v=")], ['X-pages'], ['static']),
    'x-another': ([('csel', "window.PenumbraKeys && window.PenumbraKeys.isMac()) { return; }", "/Mac/.test(navigator.platform)) { return; }")], ['X-oneTest'], ['static']),
    'h-code': ([('us', "<kbd>Shift</kbd>+click selects from the last cell", "<code>Ctrl+Q</code> and <kbd>Shift</kbd>+click selects from the last cell")], ['H-left'], ['help']),
    'h-aside': ([('us', "to copy the block: it pastes into Excel", "(<kbd>Cmd</kbd>+<kbd>C</kbd> on a Mac) to copy the block: it pastes into Excel")], ['H-asides', 'X-asides'], ['help', 'static']),
}

args = sys.argv[1:]
def opt(name, default=None):
    if name in args:
        i = args.index(name); v = args[i + 1]; del args[i:i + 2]; return v
    return default
def flag(name):
    if name in args: args.remove(name); return True
    return False
stage_dir = opt('--stage', None)
scn_arg = opt('--scn', None)
one_mutant = opt('--mutant', None)
all_mutants = flag('--mutants')
control = flag('--control')
dump = flag('--dump')
keep = flag('--keep')
if args: raise SystemExit('unknown arguments: %s' % ' '.join(args))
src_root = stage_dir or APP
def pick(rel):
    p = os.path.join(src_root, rel.replace('/', os.sep))
    return p if os.path.exists(p) else os.path.join(APP, rel.replace('/', os.sep))
def read_b(p):
    return open(p, 'rb').read().decode('utf-8', 'surrogateescape') if os.path.exists(p) else ''
RELS = {'keys': 'js/penumbra_keys.js', 'main': 'js/main.js', 'colfmt': 'js/penumbra_colfmt.js', 'calc': 'js/penumbra_calc.js', 'colw': 'js/penumbra_colwidths.js',
        'menu': 'js/penumbra_colmenu.js', 'cards': 'js/penumbra_cards.js', 'us_js': 'js/penumbra_userseg.js', 'ws': 'js/penumbra_wsmenu.js', 'csel': 'js/penumbra_cellsel.js',
        'find': 'js/penumbra_find.js', 'stub': 'js/penumbra_palette_boot.js', 'pal': 'js/penumbra_palette.js',
        'index': 'index.php', 'dash': 'dashboard.php', 'chrome': 'penumbra_admin_chrome.php', 'us': 'help/topics/userSettingsHelpLightbox.php'}
sys.path.insert(0, HERE)
import mk_harness

def hook(src):
    """main.js's ready closure run at once, with a way to read the names inside it (window.__IN)."""
    anchor = '$(document).ready(function () {'
    i = src.find(anchor)
    if i < 0 or i > 400: raise SystemExit('closure anchor not found')
    out = src[:i] + ';(function () {\r\nwindow.__IN = function (k) { return eval(k); };\r\n' + src[i + len(anchor):]
    j = out.rfind('});')
    out = out[:j] + '})();' + out[j + 3:]
    hl = '    function hideLoading() {'
    if out.count(hl) != 1: raise SystemExit('hideLoading anchor count %d' % out.count(hl))
    return out.replace(hl, hl + '\n        window.__HC_HIDES = (window.__HC_HIDES || 0) + 1;')
def mutate(texts, name):
    t = dict(texts)
    for f, old, new in MUTANTS[name][0]:
        crlf = lambda x: x.replace('\n', '\r\n')
        if t[f].count(old) != 1 and t[f].count(crlf(old)) == 1: old, new = crlf(old), crlf(new)
        if t[f].count(old) != 1: raise SystemExit("mutant '%s': %s anchor found %d times: %r" % (name, f, t[f].count(old), old[:90]))
        t[f] = t[f].replace(old, new)
    return t
def tools_json(chrome):
    rows = []
    for m in re.finditer(r"'(\w+)'\s*=>\s*array\('label' => '([^']*)',\s*'href' => '([^']*)',\s*'icon' => '([^']*)',\s*'desc' => '([^']*)'\)", chrome):
        rows.append({'id': m.group(1), 'label': m.group(2), 'href': m.group(3), 'icon': html.unescape(m.group(4)), 'desc': m.group(5)})
    if len(rows) < 7: raise SystemExit('tools registry: %d rows read from the chrome (want 7)' % len(rows))
    return json.dumps(rows)

stage = tempfile.mkdtemp(prefix='pnb_mk_')
if not re.search(r'pnb_mk_[^\\/]+$', stage): raise SystemExit('bad stage dir')
for f in LIBS: shutil.copyfile(os.path.join(APP, 'js', f), os.path.join(stage, f))
for f in CSS: shutil.copyfile(pick('css/' + f), os.path.join(stage, f))
for f in ('driver.js', 'unit.js'): shutil.copyfile(os.path.join(HERE, f), os.path.join(stage, f))
shutil.copyfile(os.path.join(HERE, '..', 'wsmenu', 'wsdriver.js'), os.path.join(stage, 'wsdriver.js'))
TABLES = open(os.path.join(HERE, 'tables.json'), encoding='utf-8').read()

# the help under test as an app folder of its own (the live one, the stage's files over it), so a mutant can change a topic
helpapp = os.path.join(stage, 'happ')
_help_for = [None]
def render_help(texts):
    key = texts['us']
    if _help_for[0] == key: return
    if not os.path.isdir(helpapp):
        os.makedirs(helpapp)
        for root in ([APP] if not stage_dir else [APP, stage_dir]):
            if os.path.isdir(os.path.join(root, 'help')): shutil.copytree(os.path.join(root, 'help'), os.path.join(helpapp, 'help'), dirs_exist_ok=True)
            for f in os.listdir(root):
                if f.startswith('help') and f.endswith('.php'): shutil.copyfile(os.path.join(root, f), os.path.join(helpapp, f))
    open(os.path.join(helpapp, 'help', 'topics', 'userSettingsHelpLightbox.php'), 'wb').write(key.encode('utf-8', 'surrogateescape'))
    r = subprocess.run([PHP, '-n', os.path.join(TESTS, 'helpv2', 'render.php'), '--app=' + helpapp, '--what=body', '--admin'], capture_output=True, timeout=180, cwd=tempfile.gettempdir())
    body = re.sub(r'(?is)<script\b.*?</script>', '', r.stdout.decode('utf-8', 'replace'))
    if 'searchHelpLightbox' not in body: raise SystemExit('the help did not render: %s %s' % (body[:300], r.stderr.decode('utf-8', 'replace')[:300]))
    open(os.path.join(stage, 'help_stub.js'), 'w', encoding='utf-8').write('window.__HELP_STUB = ' + json.dumps(body).replace('</', '<\\/') + ';\n')
    _help_for[0] = key

def write_stage(t, with_help):
    def w(name, s): open(os.path.join(stage, name), 'wb').write(s.encode('utf-8', 'surrogateescape'))
    w('mac.html', mk_harness.build(t['index'], tools_json(t['chrome'])))
    w('unit.html', '<!doctype html><html><head><meta charset="utf-8"><title>unit</title></head><body><script>window.__PLAT = "MacIntel";'
      'Object.defineProperty(navigator, "platform", { configurable: true, get: function () { return window.__PLAT; } });'
      'window.__T = ' + TABLES.replace('</', '<\\/') + ';</script><script src="penumbra_keys.js"></script><script src="unit.js"></script></body></html>')
    w('main_hc.js', hook(t['main']))
    w('help_functions.json', '{}')
    for k, name in (('keys', 'penumbra_keys.js'), ('colfmt', 'penumbra_colfmt.js'), ('calc', 'penumbra_calc.js'), ('colw', 'penumbra_colwidths.js'), ('menu', 'penumbra_colmenu.js'),
                    ('cards', 'penumbra_cards.js'), ('us_js', 'penumbra_userseg.js'), ('ws', 'penumbra_wsmenu.js'), ('csel', 'penumbra_cellsel.js'), ('find', 'penumbra_find.js'),
                    ('stub', 'penumbra_palette_boot.js'), ('pal', 'penumbra_palette.js')):
        w(name, t[k])
    if with_help: render_help(t)
    elif not os.path.exists(os.path.join(stage, 'help_stub.js')): w('help_stub.js', 'window.__HELP_STUB = "";\n')

def free_port():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
hp, dp = free_port(), free_port()
srv = subprocess.Popen([sys.executable, '-m', 'http.server', str(hp), '--bind', '127.0.0.1', '--directory', stage], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
edge = subprocess.Popen([EDGE, '--headless=new', '--disable-gpu', '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--disable-sync',
                         '--disable-extensions', '--user-data-dir=' + os.path.join(stage, 'p'), '--window-size=1500,900',
                         '--remote-debugging-port=%d' % dp, '--remote-allow-origins=*', 'about:blank'], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
def jget(p, m='GET'):
    return json.loads(urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:%d%s' % (dp, p), method=m), timeout=15).read().decode())
for _ in range(150):
    try: jget('/json/version'); break
    except Exception: time.sleep(0.2)

class Pg:
    def __init__(s, path):
        s.t = jget('/json/new?about:blank', 'PUT')
        s.ws = websocket.create_connection(s.t['webSocketDebuggerUrl'], timeout=120, suppress_origin=True)
        s.n = 0
        s.call('Network.enable'); s.call('Network.setCacheDisabled', {'cacheDisabled': True})
        s.call('Emulation.setFocusEmulationEnabled', {'enabled': True})
        s.call('Page.navigate', {'url': 'http://127.0.0.1:%d/%s' % (hp, path)})
    def call(s, m, p=None):
        s.n += 1; mid = s.n
        s.ws.send(json.dumps({'id': mid, 'method': m, 'params': p or {}}))
        while True:
            r = json.loads(s.ws.recv())
            if r.get('id') == mid: return r.get('result', {})
    def ev(s, js):
        r = s.call('Runtime.evaluate', {'expression': js, 'returnByValue': True, 'awaitPromise': True})
        if 'exceptionDetails' in r: return {'__exc': str(r['exceptionDetails'].get('exception', {}).get('description', r['exceptionDetails']))[:400]}
        return r.get('result', {}).get('value')
    def wait(s, js, t=20.0):
        t0 = time.time()
        while time.time() - t0 < t:
            v = s.ev(js)
            if v and not (isinstance(v, dict) and '__exc' in v): return v
            time.sleep(0.15)
        return None
    def move(s, pt): s.call('Input.dispatchMouseEvent', {'type': 'mouseMoved', 'x': pt['x'], 'y': pt['y'], 'button': 'none', 'buttons': 0})
    def close(s):
        try: s.ws.close()
        except Exception: pass
        try: urllib.request.urlopen('http://127.0.0.1:%d/json/close/%s' % (dp, s.t['id']), timeout=10).read()
        except Exception: pass

READY = '!!(window.__mk && window.__ws && window.__queryDone >= 1 && document.querySelector("#resultsTable tbody tr") && document.title && document.title !== "mackeys")'
def tips_of(p):
    """Three tooltips, opened by a real hover: the button made after the page loaded, a cell, the pivot builder's button."""
    out = p.ev('window.__mk.S.tipsSet()') or {}
    for k, sel in (('late', '#zzLate'), ('cell', '#zzCell'), ('pivot', '#pivotBtn')):
        pt = p.ev('(function () { var e = document.querySelector("%s"); if (!e) return null; if (!/zzLate/.test(e.id)) e.scrollIntoView({ block: "center" }); var r = e.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) }; })()' % sel)
        out[k] = None
        if not pt or '__exc' in pt: continue
        p.move({'x': 3, 'y': 3}); time.sleep(0.35)
        p.move({'x': pt['x'] - 2, 'y': pt['y']}); p.move(pt)
        for _ in range(30):
            time.sleep(0.1)
            v = p.ev('(function () { var l = Array.prototype.filter.call(document.querySelectorAll(".ui-tooltip"), function (t) { return t.getClientRects().length && getComputedStyle(t).opacity > 0.2; }); return l.length ? l[l.length - 1].textContent : null; })()')
            if v: out[k] = v; break
    return out
def look(scn, plat):
    """What the page shows: the scenario's data, or {'fatal': ...}; a page that did not come up is opened once more."""
    for again in (0, 1):
        p = Pg('mac.html?id=lrfix&scn=wsr&role=admin&plat=' + plat)
        try:
            if not p.wait(READY, 60):
                if again: return {'fatal': 'the page never came up: %s' % json.dumps(p.ev('[document.title, window.__queryDone, (window.__errors || []).slice(0, 4), !!window.__mk]'))}
                continue
            time.sleep(0.5)
            d = tips_of(p) if scn == 'tips' else p.ev('(async function () { return await window.__mk.S["%s"](); })()' % scn)
            d = d if isinstance(d, dict) else {'fatal': 'no data: %r' % (d,)}
            if '__exc' in d: d = {'fatal': d['__exc']}
            d['errors'] = p.ev('(window.__errors || []).slice(0, 5)') or []
            return d
        finally: p.close()

# ------------------------------------------------------------------ the judging
WIN = re.compile(r'(?:^|[^A-Za-z0-9_$+#&-])(?:(?:Ctrl|CTRL|Alt|ALT)(?![A-Za-z0-9_])|F(?:1[0-2]|[1-9])(?![A-Za-z0-9_-])|Page ?(?:Up|Down)(?![A-Za-z])|Backspace|[Mm]enu key)')
MAC = re.compile(r'(?:Cmd|CMD|Option|OPTION|Control|CONTROL|fn)\+|[\u2318\u2325\u2303\u21e7]|\bfn F?\d|\bfn ')
CMD, OPT, CTL, SHF = '\u2318', '\u2325', '\u2303', '\u21e7'
def win_chip(c): return bool(re.search(r'Ctrl|Alt|Menu|Backspace|Page|^(?:Home|End)$|\+', c)) or bool(re.match(r'F\d', c))
SHEET_MAC = {'Help Center': ['fn F1'], 'Show or hide the report header': ['fn F2'], 'Settings panel': [CMD + ','], 'Download the report data': [SHF + CMD + 'D'],
             'Pivot table builder (Firefox keeps Cmd+Shift+P for a private window)': [OPT + SHF + 'P', SHF + CMD + 'P'],
             'Next or previous page of rows': ['fn ' + OPT + '\u2193', 'fn ' + OPT + '\u2191'], 'First or last page': ['fn ' + CMD + '\u2190', 'fn ' + CMD + '\u2192'],
             'Scroll the table; flips the page at the edge': ['fn \u2193', 'fn \u2191'], 'Top or bottom of the page': [CMD + '\u2191', CMD + '\u2193'],
             "Quick actions: run an action, a column's actions, a report or a help topic": [CMD + 'K'], 'Select the whole table': [CMD + 'A'],
             "Select the active cell's column (its rows on screen)": [CTL + 'Space'], "Select the active cell's row": [SHF + 'Space'],
             'With whole columns selected: ask to hide them; Enter hides them, with Undo': ['Delete'], 'On the column headings: select whole columns': ['Drag', CMD + '-click'],   # (2026-12-16, headsel)
             "The selection's menu: every figure, Copy all figures, Select, Filter (or right-click the selection)": ['fn ' + SHF + 'F10'],
             'Select cells: their Sum, Average and Count show in the status bar': ['Drag', SHF + '-click', CMD + '-click'], "Add a cell's value to the filter": [OPT + '-click'],
             'Pressed twice: dock or undock the console': ['Esc', 'Esc'], 'Run the query': ['fn F9'], 'Editor: fold or unfold every block': [CTL + 'Q'], 'Editor: autocomplete': [CTL + 'Space']}
SHEET_WIN = {'Help Center': ['F1'], 'Settings panel': ['Ctrl+,'], 'Pivot table builder (Firefox keeps Ctrl+Shift+P for a private window)': ['Alt+Shift+P', 'Ctrl+Shift+P'],
             'First or last page': ['Ctrl+Home', 'Ctrl+End'], "Select the active cell's column (its rows on screen)": ['Ctrl+Space'],
             'With whole columns selected: ask to hide them; Enter hides them, with Undo': ['Delete', 'Backspace'], 'On the column headings: select whole columns': ['Drag', 'Ctrl+click'],   # (2026-12-16, headsel)
             "The selection's menu: every figure, Copy all figures, Select, Filter (or right-click the selection)": ['Shift+F10', 'Menu key'],
             'Pressed twice: dock or undock the console': ['Esc', 'Esc'], 'Run the query': ['F9'], 'Editor: fold or unfold every block': ['Ctrl+Q']}

def judge(scn, m, w):
    out = []
    def A(cid, ok, d=''): out.append((cid, bool(ok), str(d)[:700]))
    if m.get('fatal') or w.get('fatal'):
        for c in CHK[scn]: A(c, False, 'mac: %s  win: %s' % (m.get('fatal'), w.get('fatal')))
        return out
    if scn == 'page':
        left = [x[:2] for x in m['attrs'] if x[2]]
        A('P-none', not left and len(m['attrs']) >= 10, 'named %d, left %s' % (len(m['attrs']), left[:6]))
        mk, wk = sorted(x[0] for x in m['attrs']), sorted(x[0] for x in w['attrs'])
        A('P-same', mk == wk and len(wk) >= 10, 'mac %d win %d; only one side: %s' % (len(mk), len(wk), sorted(set(mk) ^ set(wk))[:6]))
        bad = [x[:2] for x in w['attrs'] if not x[2] or MAC.search(x[1])]
        A('P-win', not bad and any('(Ctrl+K)' in x[1] for x in w['attrs']), bad[:5])
        A('P-handle', m['handle'] == '(fn+F2) Toggle Header Visibility' and w['handle'] == '(F2) Toggle Header Visibility', [m['handle'], w['handle']])
        wa, ma = dict(map(tuple, w['aria'])), dict(map(tuple, m['aria']))
        ctl = {k: v for k, v in wa.items() if re.search(r'Control\+(?!Space|q\b|Tab)', v)}
        A('P-aria', len(ctl) >= 1 and set(wa) == set(ma) and all(ma[k] == re.sub(r'Control\+(?!Space|q\b|Tab)', 'Meta+', v) for k, v in wa.items()), [len(wa), list(ctl.items())[:4], [ma.get(k) for k in list(ctl)[:4]]])
    if scn == 'sheet':
        mr, wr = m['rows'], w['rows']
        A('S-rows', len(mr) == len(wr) >= 45, [len(mr), len(wr)])
        mm, ww = {}, {}     # a label can have two rows (a key with Ctrl, and one of the single keys)
        for c, l in mr: mm.setdefault(l, []).append(c)
        for c, l in wr: ww.setdefault(l, []).append(c)
        diff = [(k, v, mm.get(k)) for k, v in SHEET_MAC.items() if v not in mm.get(k, [])]
        A('S-keys', not diff, diff[:5])
        left = [(c, l) for c, l in mr if any(win_chip(x) for x in c) or WIN.search(l)]
        A('S-left', not left and not any(WIN.search(x) for x in m['intro'][:1]), [left[:5], [x[:80] for x in m['intro'] if WIN.search(x)]])
        A('S-legend', m['mac'] == 1 and w['mac'] == 0 and len(m['intro']) == 2 and len(w['intro']) == 1 and (CMD + ' is Command (Cmd)') in m['intro'][1] and (CTL + 'Space') in m['intro'][1], [m['mac'], w['mac'], m['intro'][-1][:120]])
        diff = [(k, v, ww.get(k)) for k, v in SHEET_WIN.items() if v not in ww.get(k, [])]
        bad = [(c, l) for c, l in wr if any(MAC.search(x) for x in c) or MAC.search(l)]
        A('S-win', not diff and not bad, [diff[:4], bad[:4]])
    if scn == 'press':
        # the key a Mac's reader is told, pressed as a Mac sends it, does what the Windows key does (a Mac's sheet has one Delete and
        # no Menu key: those two names are Windows' only)
        kw = {k['at']: k for k in w['keys']}
        DID = ('took', 'clicks', 'opened', 'sel', 'on', 'said', 'ctx', 'copied', 'inMenu', 'place', 'menu', 'edit')
        same = lambda a, b: all(a[f] == b[f] for f in DID)
        diff = [(k['chip'], (kw.get(k['at']) or {}).get('chip'), k['label'][:40], [k[f] for f in DID], [(kw.get(k['at']) or {}).get(f) for f in DID])
                for k in m['keys'] if k['at'] not in kw or not same(k, kw[k['at']])]
        only = [k['chip'] for k in w['keys'] if k['at'] not in {x['at'] for x in m['keys']}]
        A('K-same', not diff and len(m['keys']) >= 45 and only == ['Backspace', 'Menu key'], [len(m['keys']), len(w['keys']), only, diff[:4]])
        # ... and it is not two nothings: every one of them did something, on a page where it has something to do
        idle = [k['chip'] + ' ' + k['label'][:30] for k in m['keys'] if not k['took']]
        A('K-taken', len(m['keys']) >= 45 and not idle and not m['stuck'] and not m['stuckEnd'] and not w['stuck'], [len(m['keys']), idle[:8], m['stuck'][:2], m['stuckEnd'], w['stuck'][:2]])
        # Shift+F10 (a Mac's browsers send no contextmenu event for it: the helper does): the menu opens with the focus in it, once;
        # not where a control takes the key itself, not for another F10, not again while it is held; in the console's own window too
        f, s10 = m['f10'], [k for k in m['keys'] if k['chip'].endswith('F10')]
        A('K-menu', len(s10) == 1 and s10[0]['ctx'] == 1 and s10[0]['inMenu'] and s10[0]['menu'] >= 5 and s10[0]['self']
          and [f[x] for x in ('own', 'plain', 'cmd', 'opt', 'held')] == [0] * 5 and f['free'] == [1, False] and f['seen'] == [0, False, False, True, True] and f['pop'] == [1, 0], [s10, f])
        # off a Mac the browser sends it: the helper sends none and takes nothing
        f, s10 = w['f10'], [k for k in w['keys'] if k['chip'].endswith('F10')]
        A('K-win', len(s10) == 1 and s10[0]['ctx'] == 1 and not s10[0]['self'] and [f[x] for x in ('own', 'plain', 'cmd', 'opt', 'held')] == [0] * 5 and f['free'] == [0, False] and f['pop'] == [0, 0], [s10, f])
    if scn == 'quick':
        A('Q-opens', m['took'] and w['took'] and m['seen'] > 20 and w['seen'] > 20, [m['took'], w['took'], m['seen'], w['seen']])
        caps = lambda d: [(d['rows'].get(k) or {}).get('caps') for k in ('download', 'help', 'header')]
        A('Q-caps', caps(m) == [[SHF, CMD, 'D'], ['fn', 'F1'], ['fn', 'F2']] and caps(w) == [['Ctrl', 'Shift', 'D'], ['F1'], ['F2']], [caps(m), caps(w)])
        sub = lambda d: (d['rows'].get('cellselhelp') or {}).get('sub') or ''
        A('Q-words', 'Shift+click, Cmd+click; Cmd+C copies them' in sub(m) and 'Shift+click, Ctrl+click; Ctrl+C copies them' in sub(w), [sub(m), sub(w)])
        A('Q-left', not m['left'] and len(w['left']) >= 1, [m['left'][:4], len(w['left'])])
        A('Q-back', m['chip'] == 'Back (Delete)' and w['chip'] == 'Back (Backspace)', [m['stepped'], m['chip'], w['chip']])
    if scn == 'menus':
        by = lambda d, k: {i['act']: i for i in (d.get(k) or [])}
        notes = lambda d: {a: i['note'] for a, i in by(d, 'page').items() if a in ('header', 'settings', 'quick', 'rerun', 'help')}
        nm, nw = notes(m), notes(w)
        wantm = {'header': 'fn F2', 'settings': CMD + ',', 'quick': CMD + 'K', 'rerun': 'fn F9', 'help': 'fn F1'}
        wantw = {'header': 'F2', 'settings': 'Ctrl+,', 'quick': 'Ctrl+K', 'rerun': 'F9', 'help': 'F1'}
        A('M-page', len(nw) >= 4 and set(nm) == set(nw) and all(wantm[k] == v for k, v in nm.items()) and all(wantw[k] == v for k, v in nw.items()), [nm, nw])
        tm, tw = by(m, 'page'), by(w, 'page')
        t = lambda d, a: (d.get(a) or {}).get('title', '')
        A('M-tips', '(Cmd+K)' in t(tm, 'quick') and '(fn+F2)' in t(tm, 'header') and '(Ctrl+K)' in t(tw, 'quick') and '(F2)' in t(tw, 'header'), [t(tm, 'quick')[-40:], t(tm, 'header')[-40:], t(tw, 'quick')[-40:]])
        sn = lambda d: {a: i['note'] for a, i in by(d, 'sel').items() if a in ('selCopyCols', 'selTable', 'selColumn', 'selRow')}   # (2026-12-16, headsel) a whole column is selected: Ctrl+C is Copy this column's
        A('M-sel', m['count'] > 1 and sn(m) == {'selCopyCols': CMD + 'C', 'selTable': CMD + 'A', 'selColumn': CTL + 'Space', 'selRow': SHF + 'Space'}
          and sn(w) == {'selCopyCols': 'Ctrl+C', 'selTable': 'Ctrl+A', 'selColumn': 'Ctrl+Space', 'selRow': 'Shift+Space'}, [m['count'], sn(m), sn(w)])
        every = lambda d: [(k, i) for k in ('page', 'head', 'cell', 'sel') for i in (d.get(k) or [])]
        left = [(k, i['act'], i['note'], i['title'][:100]) for k, i in every(m) if win_chip(i['note']) and re.search('Ctrl|Alt|^F', i['note']) or WIN.search(i['title'])]
        A('M-left', not left and all(m.get(k) for k in ('page', 'head', 'cell', 'sel')), [left[:5], [len(m.get(k) or []) for k in ('page', 'head', 'cell', 'sel')]])
        bad = [(k, i['act'], i['note'], i['title'][:100]) for k, i in every(w) if MAC.search(i['note']) or MAC.search(i['title'])]
        A('M-win', not bad and all(w.get(k) for k in ('page', 'head', 'cell', 'sel')), bad[:5])
    if scn == 'find':
        A('F-opens', m['took'] and w['took'] and m['bar'] and w['bar'], [m['took'], w['took'], m['bar'], w['bar']])
        if m['bar'] and w['bar']:
            am, aw = [x[1] for x in m['attrs']], [x[1] for x in w['attrs']]
            A('F-tips', not [x for x in m['attrs'] if x[2]] and any('ready for Cmd+C (Option+A)' in x for x in am) and any('ready for Ctrl+C (Alt+A)' in x for x in aw)
              and m['words'] and all("Cmd+F again opens the browser's own find" in x for x in m['words']) and all("Ctrl+F again opens the browser's own find" in x for x in w['words']), [am[:4], m['words'][:1]])
            A('F-optA', m['optA'] and w['optA'] and m['count'] > 0 and w['count'] == m['count'] and 'Cmd+C copies them' in m['says'] and 'Ctrl+C copies them' in w['says'], [m['optA'], w['optA'], m['count'], w['count'], m['says'], w['says']])
            A('F-optOther', not m['optOther'] and not w['optOther'] and m['countOther'] == 0 and w['countOther'] == 0, [m['optOther'], m['countOther']])
        else:
            for c in ('F-tips', 'F-optA', 'F-optOther'): A(c, False, 'no bar')
    if scn == 'words':
        href = 'index.php?q=Alt+5&x=Ctrl+C'
        A('W-toast', m['toast'] == 'Hid V_NAME (CMD+Z to undo) or open it, then press Control+Space. F1' and w['toast'] == 'Hid V_NAME (CTRL+Z to undo) or open it, then press Ctrl+Space. F1'
          and m['toastHref'] == href and w['toastHref'] == href, [m['toast'], m['toastHref'], w['toast']])
        left = [t for t in m['tips'] if WIN.search(t) or not MAC.search(t)]
        A('W-tips', len(w['tips']) >= 5 and len(m['tips']) == len(w['tips']) and not left and all(WIN.search(t) for t in w['tips']), [len(w['tips']), left[:3]])
        A('W-ai', m['ai'].startswith('Press Control+Space or Cmd+Shift+P, then Option+click. An F1 visa stays.') and w['ai'].startswith('Press Ctrl+Space or Ctrl+Shift+P, then Alt+click. An F1 visa stays.')
          and 'say("Ctrl+K");' in m['aiCode'], [m['ai'][:120], m['aiCode']])
        A('W-editor', str(m['editor']).startswith('Press Control + Space (or double-click)') and str(w['editor']).startswith('Press Ctrl + Space (or double-click)'), [m['editor'], w['editor']])
    if scn == 'help':
        A('H-left', not m['left'] and not m['attrs'] and m['blocks'] > 1500 and len(w['left']) > 100, [m['blocks'], len(m['left']), m['left'][:5], m['attrs'][:3], len(w['left'])])
        A('H-kbd', m['ctrlKbds'] == 0 and w['ctrlKbds'] > 60 and m['winOnly'] == 0 and w['winOnly'] >= 5, [m['ctrlKbds'], w['ctrlKbds'], m['winOnly'], w['winOnly']])
        A('H-note', m['lit'] == w['lit'] and 'Control+Space' in w['lit'] and 'Mission Control' in w['lit'] and 'for Ctrl' in w['lit'], [m['lit'][:120]])
        A('H-asides', m['asides'] == 0 and w['asides'] == 0, [m['asides'], w['asides']])
    if scn == 'arrows':
        for side, d in (('mac', m), ('win', w)): d['_s'] = side
        still = lambda x: not x['prevented'] and not x['clicks']
        goes = lambda x, b: x['prevented'] and x['clicks'] == [b]
        A('A-field', all(still(d['fieldMetaUp']) and still(d['fieldMetaDown']) and still(d['fieldMetaLeft']) and goes(d['fieldCtrlDown'], 'scrollBottomBtn') for d in (m, w)), [m['fieldMetaUp'], m['fieldMetaDown'], m['fieldCtrlDown'], m['fieldMetaLeft']])
        A('A-page', all(goes(d['pageMetaDown'], 'scrollBottomBtn') and goes(d['pageMetaUp'], 'scrollTopBtn') for d in (m, w)), [m['pageMetaDown'], m['pageMetaUp']])
        A('A-wide', all(d['wide']['clips'] and d['wide']['leftEdge'] and d['wide']['right'] and d['wide']['moved'] and d['wide']['rightEdge'] and not d['wide']['ctrlLeftEdge'] for d in (m, w)), [m['box'], m['targets'], m['wide']])
        A('A-narrow', all(not d['narrow']['clips'] and not d['narrow']['left'] for d in (m, w)), m['narrow'])
    if scn == 'tips':
        A('T-late', m['late'] == 'Saves it (CMD+S), or Option+click' and w['late'] == 'Saves it (CTRL+S), or Alt+click', [m['late'], w['late']])
        A('T-cell', m['cell'] == w['cell'] == 'Student pressed Ctrl+C on an F1 visa', [m['cell'], w['cell']])
        A('T-single', str(m['pivot']).startswith('(P or OPTION+SHIFT+P') and str(w['pivot']).startswith('(P or ALT+SHIFT+P'), [m['pivot'], w['pivot']])
    errs = [x for x in (m.get('errors') or []) + (w.get('errors') or [])]
    A('E-' + scn, not errs, errs[:4])
    return out

def static(t):
    out = []
    def A(cid, ok, d=''): out.append((cid, bool(ok), str(d)[:700]))
    def first(src, a, *after):
        i = src.find(a)
        return i > 0 and all(src.find(b) > i for b in after)
    A('X-pages', first(t['index'], '<script defer src="js/penumbra_keys.js?v=<?php echo filemtime(', 'src="js/penumbra_a11y.js', 'src="js/main.js', 'src="js/penumbra_palette_boot.js')
      and first(t['dash'], '<script src="js/penumbra_keys.js?v=<?php echo @filemtime(', 'src="js/penumbra_a11y.js', 'src="js/penumbra_palette_boot.js', 'src="js/penumbra_dashboard.js')
      and first(t['chrome'], '<script src="js/penumbra_keys.js?v=<?php echo (int)$kj;', 'src="js/penumbra_a11y.js'), 'the helper loads before everything that names a key')
    # one test for a Mac in the whole app: another script asking navigator.platform would drift from it (main.js shows the value in
    # its browser report, the stub has its own for a page without the helper)
    asks, d = [], os.path.join(APP, 'js')
    rel_of = {v: k for k, v in RELS.items()}
    for f in sorted(set(os.listdir(d)) | {'penumbra_keys.js'}):
        if not re.match(r'(?:penumbra_\w+|main|search_builder|landing|pinned_reports|dashboard\w*)\.js$', f): continue
        src = t[rel_of['js/' + f]] if 'js/' + f in rel_of else read_b(pick('js/' + f))
        code = re.sub(r'(?m)^\s*(?://|\*|/\*).*$', '', src)
        n = len(re.findall(r'navigator\.platform|userAgentData|Macintosh|MacIntel', code))
        allow = {'penumbra_keys.js': 9, 'penumbra_palette_boot.js': 1, 'main.js': 1}.get(f, 0)
        if n > allow: asks.append('%s x%d' % (f, n))
    A('X-oneTest', not asks, asks)
    k = t['keys']
    A('X-plain', bool(k) and all(ord(c) < 128 for c in k) and '(?<' not in k and '=>' not in k and not re.search(r'(?m)^\s*(?:let|const)\s', k), 'ASCII, no look-behind, no newer syntax (an older Safari drops the whole file)')
    # "Cmd+C on a Mac" beside a key: the help is turned as a whole, so an aside would say it twice
    A('X-asides', not re.search(r'\bon a Mac\b', re.sub(r'<\?php.*?\?>|<!--.*?-->', '', t['us'], flags=re.S)), '')
    return out

def run_all(texts, scns):
    write_stage(texts, 'help' in scns)
    res, raw = [], {}
    for s in scns:
        if s == 'static': res += static(texts); continue
        if s == 'unit':
            p = Pg('unit.html')
            u = p.wait('window.__UNIT || null', 20) or {'n': 0, 'red': ['the unit page never finished']}
            p.close()
            res.append(('U-tables', u['n'] >= 550 and not u['red'], '%d checks, %d red %s' % (u['n'], len(u['red']), u['red'][:4]))); raw[s] = u
            continue
        m, w = look(s, 'mac'), look(s, 'win')
        raw[s] = {'mac': m, 'win': w}
        res += judge(s, m, w)
    return res, raw

rc = 1
try:
    scns = scn_arg.split(',') if scn_arg else list(SCN)
    bad = [s for s in scns if s not in CHK]
    if bad: raise SystemExit('no such scenario: %s' % bad)
    texts = {k: read_b(pick(v)) for k, v in RELS.items()}
    if control: texts['keys'] = ''
    print('%s: %s' % ('CONTROL (no helper file)' if control else 'candidate', src_root))
    if all_mutants or one_mutant:
        ok = miss = 0
        for name in (one_mutant.split(',') if one_mutant else list(MUTANTS)):
            edits, must, ms = MUTANTS[name]
            res, _ = run_all(mutate(texts, name), ms)
            red = [a for a, p, _d in res if not p]
            good = all(x in red for x in must)
            ok += good; miss += not good
            print('  %s  mutant %-10s turns %s red   [red: %s]' % ('PASS' if good else 'FAIL', name, ' '.join(must), ' '.join(red)), flush=True)
        print('SUMMARY mutants ok=%d bad=%d' % (ok, miss))
        print('RESULT: GREEN' if not miss else 'RESULT: RED'); rc = 1 if miss else 0
    else:
        res, raw = run_all(texts, scns)
        if dump: print(json.dumps(raw, indent=1, ensure_ascii=False))
        want_ids = [c for s in scns for c in CHK[s]]
        have = {a for a, _p, _d in res}
        res += [(c, False, 'the check never ran') for c in want_ids if c not in have]
        if control:
            wrong = [(a, p, d) for a, p, d in res if not a.startswith('E-') and (p if a not in GUARDS else not p)]
            for a, p, d in res: print('  %s  %-12s %s' % ('green' if p else 'red  ', a, d if not p and a in GUARDS else ''))
            print('CONTROL: %d checks, wrong: %s' % (len(res), [a for a, _p, _d in wrong])); print('RESULT: GREEN' if not wrong else 'RESULT: RED'); rc = 1 if wrong else 0
        else:
            for a, p, d in res: print('  %s  %-12s %s' % ('PASS' if p else 'FAIL', a, d))
            fails = [a for a, p, _d in res if not p]
            print('TOTAL pass=%d fail=%d   failed: %s' % (len(res) - len(fails), len(fails), ' '.join(fails)))
            print('RESULT: GREEN' if not fails else 'RESULT: RED'); rc = 1 if fails else 0
finally:
    for pr in (edge, srv):
        try: pr.kill()
        except Exception: pass
    time.sleep(0.5)
    if not keep: shutil.rmtree(stage, ignore_errors=True)
sys.exit(rc)
