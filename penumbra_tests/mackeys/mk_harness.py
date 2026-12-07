# mackeys: mac.html = the wsmenu page (the REAL main.js on the 300-row fixture, the REAL control bar with its titles, the header's
# handle, the console's tabs, the Settings panel, the header menu, the card view, the page menu) PLUS js/penumbra_keys.js where
# index.php loads it (before everything that names a key), the REAL Quick actions module, Find and cell selection.
#   ?plat=mac | win   what navigator.platform says from the page's first script on (the page turns its titles as it loads)
# help_stub.js holds the WHOLE rendered help, so the help's own audit goes through main.js's loading of it.
import importlib.util, os
HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('wsmenu_mk_harness', os.path.join(HERE, '..', 'wsmenu', 'mk_harness.py'))
wsmenu_harness = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(wsmenu_harness)

PLATFORM = '''<script>
(function () {
    var p = /[?&]plat=mac\\b/.test(location.search) ? 'MacIntel' : 'Win32';
    window.__PLAT = p;
    Object.defineProperty(navigator, 'platform', { configurable: true, get: function () { return window.__PLAT; } });
})();
</script>
'''


def build(index_src, tools_json):
    src = wsmenu_harness.build(index_src, tools_json)

    def rep(old, new):
        nonlocal src
        if src.count(old) != 1:
            raise SystemExit('anchor x%d: %r' % (src.count(old), old[:80]))
        src = src.replace(old, new)

    rep('<title>wsmenu</title>\n', '<title>mackeys</title>\n' + PLATFORM)
    rep('<script src="main_hc.js"></script>\n', '<script src="penumbra_keys.js"></script>\n<script src="main_hc.js"></script>\n')
    rep('<script src="penumbra_palette_boot.js" data-js="palette_fake.js" data-css=""></script>\n',
        '<script src="penumbra_palette_boot.js" data-js="penumbra_palette.js?v=1" data-css="penumbra_palette.css?v=1" data-fn="help_functions.json?v=1"></script>\n')
    rep('<script src="wsdriver.js"></script>\n',
        '<link rel="stylesheet" href="penumbra_find.css">\n<script src="penumbra_find.js"></script>\n'
        '<link rel="stylesheet" href="penumbra_cellsel.css">\n<script src="penumbra_cellsel.js"></script>\n'
        '<script src="wsdriver.js"></script>\n<script src="driver.js"></script>\n')
    return src
