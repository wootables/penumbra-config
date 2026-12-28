# cards: harness.html = the colmenu harness (the REAL main.js on the saveconf fixture, 300 rows;
# shown V_ID V_NAME V_AMOUNT V_DATE V_LINK V_STATUS, hidden H_*; the column options, calculated
# column, column width and header menu modules; g* scenarios open grouped by H_GROUP, p* on a
# pivot) PLUS the card view: css/penumbra_cards.css + js/penumbra_cards.js (after main.js, as
# index.php loads them), the Table / Cards switch, the card host and the View Options Cards card
# LIFTED from the index.php under test (absent on the control: live has none of them), the pager
# buttons, the Exit pivot button, the registry's theme CSS (theme_vars.css) and ids (themes.js)
# for the 18-theme contrast check, and per-scenario stored states / seeds (see SCN in run.py).
import importlib.util, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
COLMENU = os.environ.get('PNB_COLMENU_HARNESS') or os.path.join(HERE, '..', 'colmenu', 'mk_harness.py')
_spec = importlib.util.spec_from_file_location('colmenu_mk_harness_cards', COLMENU)
colmenu_harness = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(colmenu_harness)

# the Cards option each scenario's stored report carries ({} = on with guesses)
CFG = {
    'cauto': {}, 'cguess': {}, 'cpage': {}, 'pcoff': {}, 'gcards': {}, 'gcoll': {}, 'gncoll': {}, 'ggcards': {}, 'gglnest': {}, 'cvlA': {}, 'cvlB': {}, 'cvlT': {}, 'cphone': {}, 'cperf': {}, 'cmore': {},
    'cesc': {'title': 'V_NAME'},
    'cfull': {'title': 'V_NAME', 'sub': ['V_ID', 'V_STATUS'], 'big': 'H_AMT', 'pill': 'V_STATUS', 'bar': 'H_NUM', 'fields': ['V_DATE', 'V_LINK', 'H_TEXT', 'H_CODE']},
    'chl': {'pill': 'V_STATUS'}, 'cbar': {'bar': 'V_AMOUNT'}, 'ca11y': {'pill': 'V_STATUS', 'bar': 'H_NUM', 'sub': ['V_ID']},
    'cauthB': {'title': 'V_NAME', 'sub': ['V_ID'], 'big': 'H_AMT', 'pill': 'V_STATUS', 'bar': 'H_NUM', 'fields': ['V_DATE', 'V_LINK', 'H_TEXT', 'H_CODE']},
    'cauthM': {'title': 'GONE_COL', 'fields': ['V_DATE', 'GONE2']},
    'cviewer': {'title': 'V_NAME'},
    # (csize) sizes and the phone default
    'csize': {'size': 'large'}, 'cszvlA': {}, 'cszvlB': {}, 'cnarrowA': {}, 'cnarrowT': {},
    # (cxl) Extra large; (cmenu) the right-click menus (a pill = V_STATUS gives a text value to filter to; the V_LINK field a link)
    'cxl': {'size': 'xl'}, 'cxlvl': {}, 'cmenu': {'pill': 'V_STATUS'}, 'gmenu': {}, 'pmenu': {}, 'cmsize': {'pill': 'V_STATUS'}, 'gmsize': {},
    # (cdet) the details window: a card showing three HIDDEN columns (the window must list none of them)
    'cdet': {'title': 'V_NAME', 'big': 'H_AMT', 'pill': 'V_STATUS', 'bar': 'H_NUM', 'fields': ['V_DATE', 'H_TEXT']}, 'gdet': {}, 'pdet': {}, 'cdetph': {},
    'cmword': {'pill': 'V_STATUS'},   # (cardword) the guessed fields V_NAME / V_DATE / V_LINK, a pill to right-click
    # (curl) curl1 and curl4 have NO entry: the report's option is off there; curl2 / curl3 / cshare have it on
    'curl2': {}, 'curl3': {}, 'cshare': {},
    'cnote': {}, 'cnotedet': {}, 'ctmenu': {}, 'cflink': {}, 'ctrow': {'title': 'V_NAME'}, 'gtrow': {'title': 'V_NAME'}, 'cnest': {'title': 'V_NAME', 'fields': ['H_TEXT', 'V_DATE']}, 'ctclear': {},
    'clay1': {'title': 'V_NAME', 'fields': ['V_DATE', 'V_ID']}, 'pw3dup': {},   # (clay) named card layouts
    'gw3agg': {'title': 'V_NAME', 'fields': ['V_DATE', 'V_ID']},   # (cleft) the sweep's leftovers   # (2026-12-27, faultfix3) stood behind the comment above: the scene ran without it
    'cw2det': {'title': 'V_NAME', 'fields': ['V_DATE', 'V_ID']}, 'cw2nest': {'title': 'V_NAME', 'fields': ['H_TEXT', 'V_DATE']}, 'cw2more': {'title': 'V_NAME'}, 'cw2pdf': {'title': 'V_NAME'},
    'gw2band': {'title': 'V_NAME', 'fields': ['V_DATE', 'V_ID']}, 'gw2mail': {'title': 'V_NAME', 'fields': ['V_DATE', 'V_ID']}, 'pw2piv': {}, 'pw2next': {},   # (csw2) the second card sweep
    'csweep': {'title': 'V_NAME', 'fields': ['V_DATE', 'V_ID']}, 'gsweep': {'title': 'V_NAME', 'fields': ['V_DATE', 'V_ID']}, 'gbcols': {}, 'cpct': {'title': 'V_NAME', 'bar': 'V_AMOUNT'},
    'cfindgo': {'title': 'V_NAME'}, 'ctsel': {'title': 'V_NAME'},   # (cnest sweep)   # (crow) the window over the table   # (cardnotes) the notes in the card (the driver turns row notes on)
    # (round K) the card's words (a pill to right-click); Find on cards showing V_NAME, V_AMOUNT (the big number, guessed)
    # and V_DATE alone (V_ID, V_LINK, V_STATUS buried); grouped; a TEXT column picked for the bar (stays pickable)
    'ckword': {'pill': 'V_STATUS'}, 'cfind': {'title': 'V_NAME', 'fields': ['V_DATE']}, 'gfind': {}, 'cbarpick': {'bar': 'V_STATUS'},
    # (round L) the Sort list flat and grouped; a field that is blank on some rows (H_NULL: null / '' / a word); Find on
    # pivot tiles; the viewer's own title and fields over the report's (clayoutB: seeded)
    'csort': {}, 'gsort': {}, 'cempty': {'title': 'V_NAME', 'fields': ['H_NULL', 'V_DATE']}, 'pfind': {},
    'clayout': {'title': 'V_NAME', 'fields': ['V_DATE']}, 'clayoutB': {'title': 'V_NAME', 'fields': ['V_DATE']},
    'cdetrow': {'title': 'V_NAME'},   # (the sweep) the details window keeps its row: 25 rows a page, as cpage
    'pvfind': {},   # (round M) Find on a pivot of three measures (pv*: Amt, N, Mean)
    # (round O) a card with every part (white space vs text); the details past the page (25 a page) and past the 1,000
    # drawn (1,003 rows, All); the status bar's Cards segment
    'cwhite': {'title': 'V_NAME', 'big': 'H_AMT', 'pill': 'V_STATUS', 'bar': 'H_NUM', 'fields': ['V_DATE', 'V_ID']}, 'cdetpage': {}, 'cdetmore': {}, 'cseg': {},
    # (round P) Extra large with four short fields (one row's status made long), on a desktop and on a phone; ccolsview has
    # NO entry: a report with no card setup (the Cards segment not shown yet)
    'cdens': {'title': 'V_NAME', 'sub': ['V_ID'], 'big': 'H_AMT', 'pill': 'V_STATUS', 'fields': ['V_DATE', 'H_TEXT']}, 'cdensph': {}, 'gdens': {},   # (cdens) density
    'cdpack': {'title': 'V_NAME', 'sub': ['V_ID'], 'big': 'H_AMT', 'pill': 'V_STATUS', 'fields': ['V_DATE', 'H_TEXT']},   # (cdpack) packed at every size x density
    'gboard': {}, 'cboard': {'pill': 'H_GROUP'}, 'cboardload': {},   # (round S) the board
    'gboardvl': {}, 'cboardrx': {},   # (bdlay) gboard's link; a viewer the report keeps from grouping
    'gboardagg': {},   # (bandrest) lanes with a group summary
    'gboardfew': {}, 'gboardbig': {}, 'gbandbig': {},   # (bdlay2) three lanes that fit; 2,500 rows in six lanes
    'cfieldsB': {'title': 'V_NAME', 'fields': ['V_ID', 'V_DATE']},   # (round R) the viewer's kept labels-off setup seeded over it
    'cfields': {'title': 'V_NAME', 'fields': ['V_ID', 'V_AMOUNT', 'V_DATE', 'V_LINK', 'V_STATUS', 'H_CODE', 'H_NUM', 'H_DATE', 'H_MONEY', 'H_AMT']},   # (round R) ten fields
    'cfmt': {'title': 'V_NAME', 'sub': ['V_STATUS'], 'big': 'H_AMT', 'fields': ['V_DATE', 'V_ID']},   # (cfmt) highlight rules on every part
    'cfmtbig': {'title': 'V_NAME', 'fields': ['V_DATE']},   # (cfmt2) the same rules on 2,500 rows: main.js defers its format pass
    'pvhtml': {},   # (round Q) a pivot on link-valued fields (the rows patch below)
    'pvcfg': {'pivot': {'big': 'N', 'pill': 'parent', 'bar': 'Amt', 'fields': ['Amt', 'Mean'], 'nolabels': 1}}, 'pvcfgB': {},   # (pvcfg) the report's tiles setup on a three-measure pivot; pvcfgB opens pvcfg's link
    'plab': {'pivot': {'pill': 'm0', 'bar': 'm0'}},   # (pvlab) one measure with no label: the pill's and the bar's word
    'cvlE': {}, 'cvlF': {}, 'pvlA': {}, 'pvlB': {},   # (linkpos) the card at the top + open details in a link; a pivot's scroll (pvl*: 300 pivot rows, a 700px wrapper)
    'cbarrank': {'bar': 'H_NUM'}, 'cvlC': {}, 'cvlD': {},   # (clbar) the rank-scaled bar; the link's card setup (cvlD opens cvlC's link)
    'pfsort': {},   # (round U) pivot tiles sorted (pf*: H_GROUP down)
    # (cprint) print as cards: a card with every part (three hidden columns on it: the page lists none), 25 a page; grouped; pivot tiles
    'cprint': {'title': 'V_NAME', 'big': 'H_AMT', 'pill': 'V_STATUS', 'bar': 'H_NUM', 'fields': ['V_DATE', 'H_TEXT']}, 'gprint': {}, 'pprint': {},
    'cxl2': {'size': 'xl', 'title': 'V_NAME', 'fields': ['V_ID', 'V_STATUS', 'V_DATE', 'V_AMOUNT']}, 'cxl2ph': {'size': 'xl', 'title': 'V_NAME', 'fields': ['V_ID', 'V_STATUS', 'V_DATE', 'V_AMOUNT']},
    # (cfix) a long text field (H_TEXT, hidden) on the card; a report with Pack the cards off; over a pivot
    'cfix': {'title': 'V_NAME', 'fields': ['H_TEXT', 'V_ID', 'V_DATE']}, 'cfixprint': {'title': 'V_NAME', 'big': 'H_AMT', 'pill': 'V_STATUS', 'bar': 'H_NUM', 'fields': ['V_DATE', 'H_TEXT']}, 'gfix2': {}, 'cfixB': {'title': 'V_NAME', 'nopack': 1}, 'pfix': {}, 'pfixB': {'nopack': 1},
    # (cchips) a list column's values as chips: H_TEXT a semicolon list of "Last, First" names, H_CODE a pipe list of codes,
    # V_NAME a "Last, First" pair (no list), V_STATUS plain text
    'cchips': {'title': 'V_ID', 'fields': ['H_TEXT', 'H_CODE', 'V_NAME', 'V_STATUS']},
    'citem': {'title': 'V_ID', 'fields': ['H_TEXT', 'H_CODE', 'V_NAME', 'V_STATUS']},   # (cfsplit 4) a chip's own Filter to / Exclude / Copy
    # (cdash) the email's cards: every slot, a list field (chips), a highlighted pill; grouped; a pivot (no cards body)
    'cmail': {'title': 'V_ID', 'sub': ['V_NAME'], 'pill': 'V_STATUS', 'big': 'H_AMT', 'bar': 'H_NUM', 'fields': ['H_TEXT', 'V_DATE', 'V_LINK']},
    'gmail': {'title': 'V_ID', 'sub': ['V_NAME'], 'pill': 'V_STATUS', 'big': 'H_AMT', 'fields': ['H_TEXT', 'V_DATE']}, 'pmail': {},
    # (cflt) Click to filter field by field: a list field (chips), a plain text one to filter, a link field
    'cflt': {'title': 'V_ID', 'fields': ['H_TEXT', 'V_NAME', 'V_STATUS', 'V_LINK']},
    # (csched) the saved view: an editor's Save while cards show; a report saved showing cards (no viewer pick: it opens in cards)
    'csave': {'title': 'V_ID', 'sub': ['V_NAME'], 'pill': 'V_STATUS', 'big': 'H_AMT', 'bar': 'H_NUM', 'fields': ['H_TEXT', 'V_DATE', 'V_LINK']},
    'copen': {'title': 'V_ID', 'fields': ['V_NAME'], 'open': 1, 'sent': {'title': 'V_ID', 'fields': ['V_NAME']}},
}
# the viewer's own saved pick (penumbra_column_prefs.lrfix.view = cards), seeded before boot
PREF_CARDS = ['cw2det', 'cw2nest', 'cw2more', 'cw2pdf', 'gw2band', 'gw2mail', 'pw2piv', 'pw2next', 'cnest', 'csweep', 'gsweep', 'gbcols', 'cpct', 'cfindgo', 'cdpack', 'cflt', 'cdens', 'cdensph', 'gbandbig', 'cfmtbig', 'cfmt', 'cfull', 'pcoff', 'gcards', 'gcoll', 'gncoll', 'ggcards', 'gglnest', 'cvlT', 'ca11y', 'cphone', 'cbar', 'chl', 'cviewer', 'csize', 'cxl', 'cmenu', 'gmenu', 'pmenu', 'cmsize', 'gmsize', 'cdet', 'gdet', 'pdet', 'cdetph', 'cmword', 'curl3', 'cnote', 'cnotedet', 'cflink', 'ckword', 'cfind', 'gfind', 'csort', 'gsort', 'cempty', 'pfind', 'clayout', 'clayoutB', 'cdetrow', 'pvfind', 'cwhite', 'cdetpage', 'cdetmore', 'cseg', 'cxl2', 'cxl2ph', 'pvhtml', 'cfields', 'cfieldsB', 'cboard', 'cbarrank', 'cvlC', 'pfsort', 'cvlE', 'pvcfg', 'plab', 'cprint', 'gprint', 'pprint', 'cfix', 'cfixB', 'pfix', 'pfixB', 'cfixprint', 'gfix2', 'cboardrx', 'cchips', 'cmail', 'gmail', 'csave']
PREF_CARDS = PREF_CARDS + ['citem']   # (cfsplit 4)
PREF_CARDS = PREF_CARDS + ['pw3dup', 'gw3agg']   # (cleft)
PREF_CARDS = PREF_CARDS + ['clay1']   # (clay)
PREF_CARDS = PREF_CARDS + ['pvgt', 'pvgtB']   # (pvgt)
PREF_CARDS = PREF_CARDS + ['pvgtD', 'pvgtC']   # (pvgt2)
CFG.update({'pvgtD': {}, 'pvgtC': {}})   # (pvgt2) no setup: the guesses
PREF_CARDS = PREF_CARDS + ['pw4drv']   # (bdj)
CFG.update({'pvgt': {}, 'pvgtB': {'pivot': {'fields': ['N']}}})   # (pvgt) the Grand Total tile: no setup; N picked alone
# (ccopy) Copy As-Is while cards show: a flat report 25 a page with a hidden big number and a ruled pill; grouped; a pivot
CFG.update({'ccopy': {'title': 'V_NAME', 'big': 'H_AMT', 'pill': 'V_STATUS', 'fields': ['V_DATE', 'H_TEXT']}, 'gcopy': {'title': 'V_NAME', 'fields': ['V_DATE', 'V_ID']}, 'pcopy': {}})
PREF_CARDS = PREF_CARDS + ['ccopy', 'gcopy', 'pcopy']   # (ccopy)
CFG.update({'gbcopy': {'title': 'V_NAME', 'fields': ['V_DATE', 'V_ID']}, 'ggcopy': {'title': 'V_NAME', 'fields': ['V_DATE', 'V_ID']}})   # (csweep3) a nested Board, the List layout
PREF_CARDS = PREF_CARDS + ['gbcopy', 'ggcopy']   # (csweep3)
CFG.update({'pw5more': {}}); PREF_CARDS = PREF_CARDS + ['pw5more']   # (csweep3) the tiles' Show more by keyboard
# (cardlink, 2026-11-05) a card's link by its record: cklA makes the links (flat cards), cklB / C / D open them (sorted
# the other way: page 2; a record no row has; one the filter hides), cklT / cklTB the table's own window, gklA / gklB the
# grouped cards, pklP a pivot tile (no link of its own)
CFG.update({'cklA': {}, 'cklB': {}, 'cklC': {}, 'cklD': {}, 'cklT': {}, 'cklTB': {}, 'gklA': {}, 'gklB': {}, 'gklT': {}, 'gklTB': {}, 'pklP': {},
            'gklC': {}, 'gklD': {}, 'gklE': {}, 'pklB': {}})   # (cardlink 2) a link with a folded group; a pivot tile's link
PREF_CARDS = PREF_CARDS + ['cklA', 'gklA', 'pklP', 'gklC']
CFG.update({'pcopymore': {}}); PREF_CARDS = PREF_CARDS + ['pcopymore']   # (pvcopy) every tile copied, past Show more
CFG.update({'pmailt': {}}); PREF_CARDS = PREF_CARDS + ['pmailt']   # (pvmail) the Email Report's body over a pivot's tiles
CFG.update({'chid': {'title': 'V_NAME', 'fields': ['V_DATE', 'V_ID']}, 'pmhid': {}}); PREF_CARDS = PREF_CARDS + ['chid', 'pmhid']   # (mailhid) a value hidden by its highlight mails blank
CFG.update({'pvsave': {'pivot': {'big': 'N', 'pill': 'parent', 'bar': 'Amt', 'fields': ['Amt', 'Mean'], 'nolabels': 1}},
            'ptpar': {'pivot': {'big': 'N', 'pill': 'parent', 'bar': 'Amt', 'fields': ['Amt', 'Mean'], 'nolabels': 1}}, 'ptpar2': {}})
CFG.update({'pvgap': {}}); PREF_CARDS = PREF_CARDS + ['pvgap']   # (tilegap) a tile email's blank column, as on screen
CFG.update({'pmsty': {}, 'cbarm': {'title': 'V_NAME', 'big': 'V_AMOUNT', 'fields': ['V_DATE', 'V_ID']}}); PREF_CARDS = PREF_CARDS + ['pmsty', 'cbarm']   # (emailnine) mailed cards: the report's own style over the tiles, a data bar
PREF_CARDS = PREF_CARDS + ['pvsave', 'ptpar', 'ptpar2']   # (pvsched) the Save's tiles; the parity dumps (pvcfg's three measures + its setup; the plain pivot)
# (viewstrict, 2026-11-05) a strict link visit: vstA makes the link (a column hidden, a calculated column, theme, row
# height), vstB opens it as a reader with their own calculated column / row height / theme, vstC as one with none
CFG.update({'vstA': {}, 'vstB': {}, 'vstC': {}})
# (hscroll, 2026-11-06) the folded header in a link (hsA); a Stacked box scrolled sideways (ghsA makes, ghsB opens); the
# Board scrolled to a lane (gbdA makes, gbdB opens)
CFG.update({'hsA': {}, 'ghsA': {}, 'ghsB': {}, 'gbdA': {}, 'gbdB': {}})
PREF_CARDS = PREF_CARDS + ['gbdA']
CFG.update({'gwcag': {}}); PREF_CARDS = PREF_CARDS + ['gwcag']   # (wcagser, 2026-11-06) Stacked bands: the head no button, main.js's name + X
PREF_TABLE = ['cnarrowT', 'curl2', 'ctmenu', 'ctrow', 'gtrow', 'ctclear', 'ctsel', 'cklT', 'gklT']   # (csize) the viewer chose Table: the phone default yields; (curl) ?cards=1 wins over it


def _lift(index_src, rx, what):
    if index_src is None: return ''
    m = re.search(rx, index_src, re.S)
    return m.group(0) if m else ''   # '' on the control (live has no card view)


def build(index_src):
    src = colmenu_harness.build(index_src)

    def rep(old, new):
        nonlocal src
        if src.count(old) != 1:
            raise SystemExit('anchor x%d: %r' % (src.count(old), old[:80]))
        src = src.replace(old, new)

    # index.php's viewport meta (line 74): without it a phone lays the page out 980px wide
    rep('<title>colmenu</title>', '<title>cards</title>\n<meta name="viewport" content="width=device-width, initial-scale=1">')
    # (bdlay2) the status bar's grouping chip and its card (the colmenu harness writes them for its gchipnest alone): gboard
    # opens the card's Layout line
    rep('/[?&]scn=gchipnest(?:&|$)/', '/[?&]scn=(?:gchipnest|gboard)(?:&|$)/')
    rep('<link rel="stylesheet" href="penumbra_colmenu.css">\n',
        '<link rel="stylesheet" href="penumbra_colmenu.css">\n<link rel="stylesheet" href="penumbra_cards.css">\n<link rel="stylesheet" href="theme_vars.css">\n'
        # (round O) the status bar's Cards card drawn open: a control's visibility is then the segment's (reachable); the
        # card's own open / close is read from its class and aria
        '<style>#sbCardsPop { display: block !important; }</style>\n')
    # index.php order: the card view after main.js (and the column modules); the theme ids for the driver
    # (2026-10-30, the sweep) the card view BEFORE the menu engine and both DEFERRED, as index.php loads them: the card
    # view's init then runs at once and its window-capture key listener comes before the engine's (parsed in place, its
    # init waited for DOMContentLoaded and the engine's came first - which hid an Escape that closed the details window
    # under an open menu)
    rep('<script src="penumbra_colmenu.js"></script>\n', '<script defer src="penumbra_cards.js"></script>\n<script defer src="penumbra_colmenu.js"></script>\n')
    rep('<script src="driver.js"></script>\n', '<script src="themes.js"></script>\n<script src="driver.js"></script>\n')
    # (round K) Find in results for the scenarios that use it (index.php loads it after the card view)
    rep('<script defer src="penumbra_cards.js"></script>\n', '<script>if (/^(clay1)$/.test(window.__SCN)) document.write(\'<link rel="stylesheet" href="penumbra_presets.css"><script src="penumbra_presets.js"></scr\' + \'ipt>\');</script>\n<script defer src="penumbra_cards.js"></script>\n')   # (clay)
    rep('<script defer src="penumbra_colmenu.js"></script>\n', '<script defer src="penumbra_colmenu.js"></script>\n'
        '<script>if (/^(cfind|gfind|pfind|pvfind|cchips|cfindgo|pvgtB|pvgtD|pvgtC)$/.test(window.__SCN)) document.write(\'<link rel="stylesheet" href="penumbra_find.css"><script defer src="penumbra_find.js"></scr\' + \'ipt>\');</script>\n')   # (deferred, after the engine, as index.php)
    # the switch, after the row count (index.php: inside #tableSearchContainer; the harness keeps the count beside it)
    # (round O) the status bar's Cards segment - the switch, the size, the Sort list, Configure cards - after Cols, as
    # index.php draws it; a build without one (the control: live) has the controls beside the row count
    seg = _lift(index_src, r'\n([ \t]*)<div class="sb-seg sb-click sb-cards-seg" id="sbCardsSeg".*?\n\1</div>', 'the Cards segment')
    if seg:
        rep('  <div class="sb-seg" id="sbUserSeg"></div>', seg.strip('\n') + '\n  <div class="sb-seg" id="sbUserSeg"></div>')
    else:
        sw = _lift(index_src, r'<span id="pnbCardsSwitch"[^\n]*', 'the switch')
        szs = _lift(index_src, r'<select id="pnbCardsSize"[^\n]*', 'the size control')   # (csize)
        srt = _lift(index_src, r'<select id="pnbCardsSort"[^\n]*', 'the sort list')   # (round L, csort) the list and its arrow
        rep('<span id="resultCount"></span>', '<span id="resultCount"></span>' + sw + szs + srt)
    # (round O) Cols as index.php labels it (its label and its card's heading read Fields while cards show)
    # (round P) the Cols card itself, lifted from the index.php under test where it has the Layout line (#sbColsView; its
    # PHP comments out): the count opens it through main.js, the module's line at its end; a build without one (the
    # control: live) keeps the bare heading. The count a focusable button, as index.php's (the line's link puts the focus
    # back on it)
    clp = _lift(index_src, r'\n([ \t]*)<div class="sb-pop sb-cl-pop" id="sbColsPop".*?\n\1</div>', 'the Cols card') if (index_src and 'id="sbColsView"' in index_src) else ''
    clp = re.sub(r'<\?php.*?\?>', '', clp, flags=re.S).strip('\n')
    rep('<div class="sb-seg" id="sbColsSeg"><span id="sbCols"></span>', '<div class="sb-seg" id="sbColsSeg"><span class="sb-cols-open" id="sbColsOpen" role="button" tabindex="0"><span class="sb-lab">Cols</span> <span id="sbCols"></span></span>' + (clp or '<span class="sb-pop-h" id="sbColsPopHead">Columns</span>'))
    # (bdlay) the Layout row's Board radio, lifted from the index.php under test into the colmenu harness's own dialog
    # markup (live has none: its control has Stacked / List alone)
    blab = _lift(index_src, r'<label class="grp-lb-board"[^\n]*</label>', 'the Board radio')
    if blab:
        rep('      <label><input type="radio" name="groupLayoutChoice" value="list"> List</label>\n',
            '      <label><input type="radio" name="groupLayoutChoice" value="list"> List</label>\n      ' + blab + '\n')
    host = _lift(index_src, r'<div id="pnbCardsHost"[^\n]*', 'the host')
    rep('<div id="pivot-output-container" style="display:none"></div></div>', '<div id="pivot-output-container" style="display:none"></div>' + host + '</div>')
    # the View Options Cards card (the editor's form), in a #view-options-tab of its own - (round N) gone from index.php:
    # lifted on the control alone (live's); Configure cards builds its own window. The Exit pivot button
    vo = _lift(index_src, r'<div class="view-option-item pnb-cards-vo">.*?pnb-cards-note.*?</p>\s*</div>\s*</div>', 'the Cards card')
    vo = re.sub(r'<span class="tab-help-icon"[^>]*>\?</span>', '', vo)
    rep('<div id="pnbStatusBar">', '<script>if (/print$/.test(new URLSearchParams(location.search).get("scn") || "")) document.write(\'<p id="dataLoadedTimestamp">Data retrieved on: Oct 31, 2026 9:00 AM</p>'
        '<div id="downloadActionsLightbox" class="help-lightbox" style="display:none"><div class="lightbox-content">'   # (2026-11-15) the Print row is gone from the real dialog
        '<label style="display: block;"><input type="radio" name="downloadFormat" value="pdf"> <strong>PDF</strong></label></div></div>\');</script>\n<div id="pnbStatusBar">')   # (cprint)
    # (crow) the cell selection (the table's active cell) for the row window's scenarios
    rep('<div id="pnbStatusBar">', '<script>if (/^(ctrow|gtrow|ctsel)$/.test(new URLSearchParams(location.search).get("scn") || "")) document.write(\'<link rel="stylesheet" href="penumbra_cellsel.css"><script src="penumbra_cellsel.js"></scr\' + \'ipt>\');</script>\n<div id="pnbStatusBar">')
    rep('<div id="pnbStatusBar">', '<div id="view-options-tab" style="display:none"><div class="view-options-grid">' + vo + '</div></div>\n<button id="exitPivotModeBtn" type="button">Exit pivot</button>\n<div id="pnbStatusBar">')
    # (round I) the pager's Rows: label and the list's title, as index.php has them (the module reads them)
    plb = _lift(index_src, r'<label for="rowsPerPageSelector"[^>]*>[^<]*</label>', 'the pager label')
    ptt = re.search(r'<select id="rowsPerPageSelector" (title="[^"]*")', index_src or '')
    rep('<div id="paginationControls"><select id="rowsPerPageSelector">', '<div id="paginationControls">' + plb + '<select id="rowsPerPageSelector"' + ((' ' + ptt.group(1)) if ptt else '') + '>')
    # the pager buttons, so a scenario turns pages through main.js's own handlers
    rep('<span id="pageInfo"></span>', '<span id="pageInfo"></span><button id="firstPageBtn">|&lt;</button><button id="prevPageBtn">&lt;</button>'
        '<button id="nextPageBtn">&gt;</button><button id="lastPageBtn">&gt;|</button>')
    # cperf / cmore: a big report (?rows=N, default 1000), the usual six columns shown
    rep('(/^mperf|^mrerun/.test(window.__SCN) ? (+P.get("rows") || 20000) : 300)',
        '(/^mperf|^mrerun/.test(window.__SCN) ? (+P.get("rows") || 20000) : (/^(cperf|cmore|cfmtbig|gboardbig|gbandbig|gw2band)$/.test(window.__SCN) ? (+P.get("rows") || 1000) : (/^(cdetmore|cfindgo|cw2more|pw2next|pw5more|pcopymore)$/.test(window.__SCN) ? 1003 : 300)))')   # (round O) cdetmore: past the 1,000 drawn
    # cesc: a value the server escaped (an image tag as text) in the title column
    rep('    window.__rowsFixture = rows;\n',
        '    if (window.__SCN === "cxl2" || window.__SCN === "cxl2ph") { rows[2].V_NAME = "Long status row"; rows[2].V_STATUS = "Waiting on the sponsor for the final signed agreement"; }\n'   # (round P) the one card that keeps one column
        '    if (window.__SCN === "pvhtml") rows.forEach(function (r) { ["H_GROUP", "H_GROUP2", "V_STATUS"].forEach(function (c) { if (r[c] != null && r[c] !== "") r[c] = "@@HTML<a href=\\"#" + c + "\\">" + r[c] + "</a>"; }); });\n'   # (round Q) link-valued pivot fields, as ?id=int-col-mat's
        '    if (window.__SCN === "cbarrank") { rows[0].H_NUM = "1000000000"; rows[1].H_NUM = "500"; rows[2].H_NUM = "500"; rows[3].H_NUM = "0"; }\n'   # (clbar) one huge value, two ties, a zero
        '    if (/^(cchips|cmail|gmail|cflt|csave|citem)$/.test(window.__SCN)) { var PPL = ["Palmtag, Scott", "Smith, Jo", "Kumar, Ravi", "Okafor, Ada", "Lindqvist, Eva", "Moreau, Luc", "Tanaka, Yui", "Byrne, Cara"], CODES = ["H865", "TSW912", "P220", "K104", "R377"], FIRST = ["Ann", "Ben", "Cy", "Dee", "Eli", "Fay"];\n'
        '      rows.forEach(function (r, i) { var n = 1 + (i * 7) % 4, ps = [], cs = [], k; for (k = 0; k < n; k++) ps.push(PPL[(i + k * 3) % PPL.length]); for (k = 0; k <= i % 3; k++) cs.push(CODES[(i + k) % CODES.length]); r.H_TEXT = ps.join(";"); r.H_CODE = cs.join("|"); r.V_NAME = "Lname" + i + ", " + FIRST[i % FIRST.length]; });\n'
        '      rows[0].H_TEXT = PPL.join("; ") + "; Zeta, Quinn"; rows[1].H_TEXT = "Palmtag, Scott; Smith, Jo;Smith, Jo"; rows[2].H_TEXT = "Kumar, Ravi";\n'
        '      rows[3].H_TEXT = "@@HTML<a href=\\"#x\\">Palmtag, Scott;Smith, Jo</a>"; rows[4].H_TEXT = "Smith, Joanne;Kumar, Ravi"; }\n'   # (cchips) nine values (six shown); a repeat; one; a link; a near miss
        '    if (window.__SCN === "cmail") rows[0].V_LINK = "@@HTML<a href=\\"#\\" data-search=\\"V_STATUS = //Open//\\">Find open</a>";\n'   # (cdash) a Click to Filter link: the email makes it text
        '    if (window.__SCN === "cpct") rows.forEach(function (r, i) { r.V_AMOUNT = String([0.125, 0.5, 0.25, 0.8, 0.05][i % 5]); });\n'   # (cnest sweep) a Percent format over fractions
        '    if (/^(cnest|cw2nest)$/.test(window.__SCN)) rows.forEach(function (r, i) { r.H_TEXT = "@@JSON" + JSON.stringify([{ KIND: "Memo", DAYS: i % 5 }, { KIND: "Call", DAYS: (i + 2) % 7 }, { KIND: "Visit", DAYS: 10 + i % 3 }]); });\n'   # (cnest) a nested table on each card
        '    if (window.__SCN === "cesc") rows[0].V_NAME = "&lt;img src=x onerror=\\"window.__pwn=1\\"&gt; Alpha";\n'
        '    window.__rowsFixture = rows;\n')
    # the stored report: the Cards option, the page size, a report highlight rule, a grouped subtotal
    cfg = '{' + ', '.join('%s: %s' % (k, _js(v)) for k, v in CFG.items()) + '}'
    rep('    window.__STORED = st;\n',
        '    window.__CARDS_CFG = ' + cfg + ';\n'
        '    if (Object.prototype.hasOwnProperty.call(window.__CARDS_CFG, S)) st.viewOptions = Object.assign({}, st.viewOptions || {}, { cards: window.__CARDS_CFG[S] });\n'
        '    if (S === "cpage" || S === "cdetrow" || S === "ctrow" || S === "cdetpage" || S === "cfmtbig" || S === "cprint" || S === "cfixprint") st.rowsPerPage = "25";\n'
        '    if (S === "cguess") { st.visibleColumns = ["#", 0, 1, 7, 2, 3, 4, 5]; st.columnOrder = [0, 1, 7, 2, 3, 4, 5, 6, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19]; }\n'
        '    if (S === "cfindgo") st.rowsPerPage = "all";   // (cnest sweep) past the 1,000 drawn\n'
        '    if (S === "ctsel") st.rowsPerPage = "25";\n'
        '    if (S === "cw2more" || S === "pw2next" || S === "pw5more" || S === "pcopymore") st.rowsPerPage = "all";   // (csw2) past the 1,000 drawn\n'
        '    if (S === "cw2pdf") st.rowsPerPage = "25";   // (csw2) a PDF of 25 cards\n'
        '    if (S === "pw2piv" || S === "pw2next" || S === "pw5more" || S === "pcopymore") st.pivot.rows = ["V_ID"];   // (csw2) a tile per row\n'
        '    if (S === "pw3dup") { st.pivot.agg = ["sum", "sum"]; st.pivot.aggLabels = null; st.pivot.aggColOverrides = ["H_AMT", "H_AMT"]; }   // (cleft) two Sums the builder names alike\n'
        '    if (S === "gw3agg") st.groupAgg = { column: "H_AMT", type: "sum" };   // (cleft) the group summary on the headings\n'
        '    if (S === "cpct") st.columnFormats = { V_AMOUNT: "percent" };\n'
        '    if (S === "gbcols") st.groupLayout = "board";\n'
        '    if (S === "cperf" || S === "cmore" || S === "cdetmore" || S === "cxl2" || S === "cxl2ph") st.rowsPerPage = "all";\n'
        '    if (S === "chl") st.columnHighlights = { V_STATUS: [{ id: "r1", w: "V_STATUS = //Closed//", css: "background-color: #ffebee; color: #c62828; font-weight: bold" }] };\n'
        '    if (S === "cfmt" || S === "cfmtbig") st.columnHighlights = { V_NAME: [{ id: "t1", w: "", css: "background-color: #ffebee; color: #c62828" }], V_STATUS: [{ id: "s1", w: "V_STATUS = //Closed//", css: "font-style: italic; color: #2e7d32" }], H_AMT: [{ id: "b1", w: "", css: "background-color: #e8f5e9" }], V_DATE: [{ id: "f1", w: "", css: "font-weight: bold; text-decoration: underline" }] };\n'
        '    if (S === "cchips") { st.columnHighlights = { H_TEXT: [{ id: "c1", w: "H_TEXT = /Okafor/", css: "background-color: #e8f5e9; color: #1b5e20" }] }; st.visibleColumns = ["#", 0, 1, 5, 6, 19]; }   // (cchips) the lists shown in the table: Find reads them\n'
        '    if (S === "cmail" || S === "gmail" || S === "csave") { st.columnHighlights = { H_TEXT: [{ id: "c1", w: "H_TEXT = /Okafor/", css: "background-color: #e8f5e9; color: #1b5e20" }], V_STATUS: [{ id: "r1", w: "V_STATUS = //Closed//", css: "background-color: #ffebee; color: #c62828; font-weight: bold" }] }; st.visibleColumns = ["#", 0, 1, 2, 3, 4, 5, 6, 19]; }   // (cdash)\n'
        '    if (S === "gcards") st.groupAgg = { column: "H_AMT", type: "sum" };\n'
        '    if (S === "ggcards" || S === "gglnest") st.groupLayout = "list";   // (glist) the List layout (the colmenu harness loads penumbra_grouplist.js for gg*)\n'
        '    if (S === "gglnest") st.groupBy = "H_GROUP,H_GROUP2";\n'
        '    if (S === "gbdA" || S === "gbdB") st.groupLayout = "board";   // (hscroll) a Board to scroll sideways\n'
        '    if (S === "gboard") st.groupLayout = "board";   // (bdlay) a report saved grouped as a Board\n'
        '    if (S === "gboardbig") st.groupLayout = "board";   // (bdlay2) 2,500 rows in six lanes\n'
        '    if (S === "gboardfew") { st.groupBy = "V_STATUS"; st.groupLayout = "board"; }   // (bdlay2) three lanes: every one fits\n'
        '    if (S === "gboardagg") { st.groupBy = "V_STATUS"; st.groupLayout = "board"; st.groupAgg = { column: "H_AMT", type: "sum" }; }   // (bandrest) three lanes with a sum\n'
        '    if (S === "gdens") st.groupLayout = "board";   // (cdens) the board at each density\n'
        '    if (S === "pvlA" || S === "pvlB") { st.pivot.rows = ["V_ID"]; st.pivot.cols = ["H_GROUP", "V_STATUS"]; }   // (linkpos) a pivot tall and wide enough to scroll\n'
        '    if (S === "pvcfg" || S === "pvcfgB" || S === "pvsave" || S === "ptpar") { st.pivot.agg = ["sum", "count", "avg"]; st.pivot.aggLabels = ["Amt", "N", "Mean"]; st.pivot.aggColOverrides = ["H_AMT", "H_AMT", "H_AMT"]; }   // (pvcfg) three measures\n'
        '    if (S === "plab") st.pivot.aggLabels = null;   // (pvlab) the one measure has no label (no sub-header: pvMeasureLabels finds none)\n'
        '    if (S === "pvgt") st.pivot.cols = [];   // (pvgt) no column field, as ?id=cprojects: the Grand Total row keyed ""\n'
        '    if (S === "pvgtD") st.pivot.cols = [];   // (pvgt2) no column field, Find loaded\n'
        '    if (S === "pvgtC") st.pivot.noBreakdown = true;   // (pvgt2) no breakdown: the Grand Total row\'s totals carry no keys\n'
        '    if (S === "pw4drv") { st.pivot.agg = ["sum", "pct_change"]; st.pivot.aggLabels = ["Amt", "Chg"]; st.pivot.aggColOverrides = ["H_AMT", "H_AMT"]; }   // (bdj) a % change measure\n'
        '    window.__STORED = st;\n')
    # a viewer (cviewer): no View Options form, the report's option alone
    rep('    window.__queryResponse = { data: rows };\n',
        '    if (S === "cviewer") { window.penumbra_vars.canEditReport = false; window.penumbra_vars.isAdmin = false; window.penumbra_vars.isGlobalAdmin = false; }\n'
        '    window.__queryResponse = { data: rows };\n')
    # seeds: the viewer's saved pick; cbar's data bar on V_AMOUNT (the Settings panel's shading pref)
    rep("  (function () { try { localStorage.clear(); } catch (e) {} })();\n",
        "  (function () { try { localStorage.clear(); } catch (e) {} })();\n"
        "  (function () { try { var cs = new URLSearchParams(location.search).get('scn') || '';\n"
        "    var pref = " + _js(PREF_CARDS) + ".indexOf(cs) >= 0 ? { view: 'cards' } : (" + _js(PREF_TABLE) + ".indexOf(cs) >= 0 ? { view: 'table' } : null);\n"
        "    if (cs === 'cbar') pref = Object.assign(pref || {}, { shade: { V_AMOUNT: 'bar' } });\n"
    "    if (cs === 'clayoutB') pref = Object.assign(pref || {}, { cards: { title: 'V_STATUS', fields: ['V_ID', 'V_AMOUNT'] } });   // (round L) the viewer's own layout\n"
        "    if (cs === 'cboardload') pref = Object.assign(pref || {}, { view: 'board', board: 'H_GROUP' });   // (round S) a kept board, a flat report; (bdlay) it reads as cards\n"
        "    if (cs === 'cfieldsB') pref = Object.assign(pref || {}, { cards: { own: 1, title: 'V_NAME', fields: ['V_ID', 'V_AMOUNT', 'V_DATE'], nolabels: 1 } });   // (round R) a kept labels-off setup\n"
        "    if (/^ckl[AB]$/.test(cs)) { var kst = document.createElement('style'); kst.textContent = '#pnbCardDetails .pnb-cdet-body { max-height: 70px !important; overflow: auto !important; }'; document.head.appendChild(kst); }   // (cardlink 2) a details window that scrolls\n"
    "    if (cs === 'vstB') { localStorage.setItem('penumbra_calc_columns', JSON.stringify({ lrfix: [{ name: 'MYCALC', formula: '{H_NUM} * 2' }] })); localStorage.setItem('penumbra_pref_rowExpand', JSON.stringify({ lrfix: true })); localStorage.setItem('penumbra_pref_density', JSON.stringify({ lrfix: 'standard' })); }   // (viewstrict) the reader's own\n"
    "    if (/^ghs/.test(cs)) { var hst = document.createElement('style'); hst.textContent = '#groupedResultsContainer .group-content { max-width: 320px; } #groupedResultsContainer .group-content > table { min-width: 900px; }'; document.head.appendChild(hst); }   // (hscroll) a group box narrower than its table\n"
    "    if (/^pvl/.test(cs)) { var pst = document.createElement('style'); pst.textContent = '#results-wrapper { max-width: 700px; }'; document.head.appendChild(pst); }   // (linkpos) a wrapper the pivot overflows sideways\n"
        "    if (pref) localStorage.setItem('penumbra_column_prefs', JSON.stringify({ lrfix: pref }));\n"
        "    if (cs === 'cviewer') { var vt = document.getElementById('view-options-tab'); if (vt) vt.parentNode.removeChild(vt); }   // a viewer has no View Options form\n"
        "  } catch (e) {} })();\n")
    # (ccopy) the Copy dialog and its button for the copy scenarios: the dialog lifted from the index.php under test
    # (live's on the control; its PHP tags dropped) IN PLACE of the colmenu harness's bare stub (its radios and
    # button, which the other scenarios' quick copies use: kept there; removed here as soon as it is parsed, before
    # main.js binds), so Copy As-Is runs through main.js's own handlers on the real markup
    cpd = _lift(index_src, r'<div id="copyActionsLightbox" class="help-lightbox">.*?\n</div>\n', 'the Copy dialog')
    cpd = re.sub(r'<\?php.*?\?>', '', cpd, flags=re.S).replace('<div id="copyActionsLightbox" class="help-lightbox">', '<div id="copyActionsLightbox" class="help-lightbox" style="display:none">', 1)
    cpon = '/^(ccopy|gcopy|pcopy|gbcopy|ggcopy|pcopymore)$/.test(new URLSearchParams(location.search).get("scn") || "")'
    rep('<div id="copyActionsLightbox" style="display:none">\n',
        '<script>if (' + cpon + ') document.write(' + _js('<button id="copyActionsBtn" type="button">Copy</button>' + cpd).replace('</', '<\\/') + ');</script>\n'
        '<div id="copyActionsLightbox" style="display:none">\n')
    rep('  <button id="confirmCopyBtn">Copy</button>\n</div>\n',
        '  <button id="confirmCopyBtn">Copy</button>\n</div>\n<script>if (' + cpon + ') { var _cs = document.currentScript.previousElementSibling; if (_cs && _cs.id === "copyActionsLightbox" && !_cs.classList.contains("help-lightbox")) _cs.parentNode.removeChild(_cs); }</script>\n')
    rep('    window.__STORED = st;\n',
        '    if (S === "gbcopy") { st.groupBy = "H_GROUP,H_GROUP2"; st.groupLayout = "board"; }   // (csweep3) a nested Board\n'
        '    if (S === "ggcopy") st.groupLayout = "list";   // (csweep3) the List layout\n'
        '    if (S === "ccopy") { st.rowsPerPage = "25"; st.columnHighlights = { V_STATUS: [{ id: "r1", w: "V_STATUS = //Closed//", css: "background-color: #ffebee; color: #c62828; font-weight: bold" }] }; }   // (ccopy) 300 rows 25 a page; a ruled pill\n'
        '    window.__STORED = st;\n')
    return src


def _js(v):
    import json
    return json.dumps(v)


# (wcag mod 2026-11-07) cwmkbd: the keyboard's Fields list on a card's menu (M1), the focus after a redraw (M5), the tokens
# (M3, M4); cwmmail: the mailed bar's words (M25, cmail's setup); cwmmail2: the bar's field listed; pvwmail: a tile's bar
# words (three measures, the bar Amt, the big N); pvwmail2: the bar on the big number's measure
CFG.update({'cwmkbd': {'pill': 'V_STATUS'}, 'cwmmail': dict(CFG['cmail']), 'cwmmail2': {'title': 'V_ID', 'bar': 'H_NUM', 'fields': ['H_NUM', 'V_NAME']},
            'pvwmail': {'pivot': {'big': 'N', 'bar': 'Amt'}}, 'pvwmail2': {'pivot': {'big': 'Amt', 'bar': 'Amt'}}})
PREF_CARDS = PREF_CARDS + ['cwmkbd', 'cwmmail', 'cwmmail2', 'pvwmail', 'pvwmail2']
_build_before_wcagmod = build
def build(index_src):
    src = _build_before_wcagmod(index_src)
    cs = '/^(ctrow|gtrow|ctsel)$/.test('   # the cell selection loaded for cwmkbd too (Show as table: the row's cell, as the app has it)
    if src.count(cs) != 1: raise SystemExit('wcagmod cellsel anchor x%d' % src.count(cs))
    src = src.replace(cs, '/^(ctrow|gtrow|ctsel|cwmkbd)$/.test(')
    old = '    window.__STORED = st;\n'
    if src.count(old) != 1: raise SystemExit('wcagmod anchor x%d' % src.count(old))
    return src.replace(old, '    if (S === "pvwmail" || S === "pvwmail2") { st.pivot.agg = ["sum", "count", "avg"]; st.pivot.aggLabels = ["Amt", "N", "Mean"]; st.pivot.aggColOverrides = ["H_AMT", "H_AMT", "H_AMT"]; }   // (wcag mod 2026-11-07) three measures\n' + old)

# (menumark, 2026-12-06) the cards' menus and an editor's "hidden from viewers" markers: flat cards with a pill, a number and a
# date; the grouped view (opening on the List layout); a pivot's tiles
CFG.update({'cmark': {'pill': 'V_STATUS', 'fields': ['V_NAME', 'V_AMOUNT', 'V_DATE']}, 'ggmark': {'title': 'V_ID', 'fields': ['V_NAME', 'V_AMOUNT', 'V_DATE']}, 'pmark': {}})
PREF_CARDS = PREF_CARDS + ['cmark', 'ggmark', 'pmark']
_build_before_menumark = build
def build(index_src):
    src = _build_before_menumark(index_src)
    old = '    window.__STORED = st;\n'
    if src.count(old) != 1: raise SystemExit('menumark anchor x%d' % src.count(old))
    return src.replace(old, '    if (S === "ggmark") st.groupLayout = "list";   // (menumark)\n' + old)

if __name__ == '__main__':
    APP = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
    open(os.path.join(HERE, 'harness.html'), 'w', encoding='utf-8', newline='\n').write(build(open(os.path.join(APP, 'index.php'), encoding='utf-8', errors='surrogateescape').read()))
    print('harness written')
