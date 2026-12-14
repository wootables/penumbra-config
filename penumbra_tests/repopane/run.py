# repopane - the repository's details pane names every setting a report can save (2026-12-13, panecheck).
#
#   py -3 run.py                 the live app
#   py -3 run.py --app DIR       a candidate (app layout; a file DIR lacks comes from live)
#   py -3 run.py --mutants       prove the checks: each change below must turn the named check red
#   py -3 run.py --list          print what the app saves and what the pane says about it
#
# Why: the pane keeps its own hand-written rows, so a new saved setting was simply missing from it (found 2026-12-13:
# a dozen were). The app's side is read on every run, the way the bulkset suite reads it (main.js buildStateObject,
# _PNB_SC_KEYS, _PNB_SC_VO). The pane's side is REPO_PANE_SETTINGS in js/penumbra_repository.js: each setting is
# either shown (and then its name must really be read in the pane's code) or left out with a reason.
# A red P1 / P2 means: add a row for the new setting to the pane (_repoMoreConfig), or name it under notShown.
import os, re, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(os.path.dirname(HERE), '_lib'))
sys.path.insert(0, r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib')
import pnblift
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
args = sys.argv[1:]
def opt(name, default=None):
    return args[args.index(name) + 1] if name in args and args.index(name) + 1 < len(args) else default
APP = opt('--app', LIVE)
def pick(rel):
    p = os.path.join(APP, rel)
    return p if os.path.isfile(p) else os.path.join(LIVE, rel)
def read(rel): return open(pick(rel), 'rb').read().decode('utf-8', 'replace')

def app_side(main_js):
    save = re.sub(r'//.*', '', pnblift.lift(main_js, 'buildStateObject', lang='js', kind='fn'))
    first = re.search(r'\bconst state = \{(.*?)^\s*\};', save, re.S | re.M)
    saved = set(re.findall(r'(?:^|, )\s*(\w+)(?=\s*(?::|,\s*$))', first.group(1) if first else '', re.M)
                + re.findall(r'\bstate\.(\w+) = ', save) + re.findall(r'\bstateObject\.(\w+) = ', main_js))
    keys = lambda name: set(re.findall(r'^\s*(\w+)\s*:', re.sub(r'//.*', '', pnblift.lift(main_js, name, lang='js', kind='var')), re.M)) | \
                        set(re.findall(r'[{,]\s*(\w+)\s*:\s*[\[\'"]', re.sub(r'//.*', '', pnblift.lift(main_js, name, lang='js', kind='var'))))
    view = set(re.findall(r'\bviewOptions\.(\w+) = ', save))
    return sorted(saved | keys('_PNB_SC_KEYS')), sorted(view | keys('_PNB_SC_VO'))

def pane_side(repo_js):
    m = re.search(r'var REPO_PANE_SETTINGS = (\{.*?\n    \});', repo_js, re.S)
    if not m: return None
    body = re.sub(r'//.*', '', m.group(1))
    part = lambda name: re.search(r'\b%s:\s*([\[{].*?[\]}])\s*(?:,\s*\n|\n)' % name, body, re.S)
    lst = lambda name: re.findall(r"'(\w+)'", part(name).group(1)) if part(name) else []
    obj = lambda name: re.findall(r"^\s*(\w+):\s*'", part(name).group(1), re.M) if part(name) else []
    return {'shown': lst('shown'), 'notShown': obj('notShown'), 'viewShown': lst('viewShown'), 'viewNotShown': obj('viewNotShown')}

def pane_code(repo_js):
    out = ''
    for fn in ('renderServerReportDetails', '_repoMoreConfig', 'dTheme', 'dLayout'):
        try: out += re.sub(r'//.*', '', pnblift.lift(repo_js, fn, lang='js', kind='fn')) + '\n'
        except Exception: pass
    return out

def checks(main_js, repo_js):
    res = []
    ok = lambda name, good, detail='': res.append((name, bool(good), detail))
    saved, view = app_side(main_js)
    pane = pane_side(repo_js)
    ok('P0 the app\'s side was read (main.js buildStateObject, _PNB_SC_KEYS, _PNB_SC_VO)', len(saved) >= 20 and len(view) >= 20, '%d settings, %d View Options' % (len(saved), len(view)))
    ok('P0b the pane declares what it shows (penumbra_repository.js REPO_PANE_SETTINGS)', pane is not None and len(pane['shown']) >= 10)
    if pane is None: return res, saved, view, pane
    def apart(here, app):
        return {'in the app only': [k for k in app if k not in here], 'in the pane\'s list only, or twice': [k for i, k in enumerate(here) if k not in app or here.index(k) != i]}
    clean = lambda d: not any(d.values())
    a = apart(pane['shown'] + pane['notShown'], saved)
    ok('P1 every setting a save writes is shown in the details pane, or left out with a reason', clean(a), json.dumps(a))
    b = apart(pane['viewShown'] + pane['viewNotShown'], view)
    ok('P2 ...and so is every View Option', clean(b), json.dumps(b))
    code = pane_code(repo_js)
    miss = [k for k in pane['shown'] if not re.search(r'\.%s\b' % re.escape(k), code)]
    ok('P3 a setting declared as shown is really read in the pane\'s code', code and not miss, 'not read: ' + ', '.join(miss))
    missv = [k for k in pane['viewShown'] if not re.search(r'\.%s\b' % re.escape(k), code)]
    ok('P4 ...and so is a View Option declared as shown', code and not missv, 'not read: ' + ', '.join(missv))
    return res, saved, view, pane

# name -> (file, old, new, the check that must turn red)
MUTANTS = {
    'app-setting':  ('js/main.js', "state.frozenCols = _frozenCols;", "state.frozenCols = _frozenCols; state.pageTint = 'sand';", 'P1'),
    'app-setting2': ('js/main.js', "    var _PNB_SC_KEYS = {", "    var _PNB_SC_KEYS = { pageTint: ['look', 'Page tint'],", 'P1'),
    'app-view':     ('js/main.js', "viewOptions.bareHeader = true;", "viewOptions.bareHeader = true; viewOptions.hideFooter = true;", 'P2'),
    'app-viewname': ('js/main.js', "    var _PNB_SC_VO = {", "    var _PNB_SC_VO = { hideFooter: 'Footer',", 'P2'),
    'pane-forgot':  ('js/penumbra_repository.js', "'rowsPerPage', ", "", 'P1'),
    'pane-extra':   ('js/penumbra_repository.js', "shown: ['query', ", "shown: ['query', 'noSuchSetting', ", 'P1'),
    'pane-viewgone': ('js/penumbra_repository.js', "'hideAddRows', 'hideWatermark',", "'hideAddRows',", 'P2'),
    'pane-norow':   ('js/penumbra_repository.js', "var fz = Array.isArray(s.frozenCols) ? s.frozenCols.length : (parseInt(s.frozenCols, 10) || 0);", "var fz = 0;", 'P3'),
    'pane-noviewrow': ('js/penumbra_repository.js', "if (vo.hideWatermark) disabledList.push('Watermark');", "", 'P4'),
    'pane-nolist':  ('js/penumbra_repository.js', "var REPO_PANE_SETTINGS = {", "var REPO_PANE_SETTINGS_X = {", 'P0b'),
}

main_js, repo_js = read('js/main.js'), read('js/penumbra_repository.js')
res, saved, view, pane = checks(main_js, repo_js)
if '--list' in args:
    print('settings a save writes:', ', '.join(saved)); print('View Options:', ', '.join(view)); print('pane:', json.dumps(pane, indent=1)); sys.exit(0)
fail = 0
for name, good, detail in res:
    print(('  PASS  ' if good else '  FAIL  ') + name + ('' if good and not name.startswith('P0 ') else '   ' + detail)); fail += 0 if good else 1
if '--mutants' in args:
    for nm, (rel, old, new, want) in MUTANTS.items():
        src = {'js/main.js': main_js, 'js/penumbra_repository.js': repo_js}
        if src[rel].count(old) != 1:
            print('  FAIL  mutant %s: its anchor is in %s %d times' % (nm, rel, src[rel].count(old))); fail += 1; continue
        src[rel] = src[rel].replace(old, new)
        try: r2 = checks(src['js/main.js'], src['js/penumbra_repository.js'])[0]
        except Exception as e: r2 = [(want, False, str(e))]
        red = [n.split(' ')[0] for n, g, d in r2 if not g]
        good = want in red
        print(('  PASS  ' if good else '  FAIL  ') + 'mutant %-14s turns %s red   (red: %s)' % (nm, want, ', '.join(red) or 'none')); fail += 0 if good else 1
print('RESULT: ' + ('GREEN' if not fail else 'RED') + '   candidate: ' + APP)
sys.exit(1 if fail else 0)
