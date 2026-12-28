# Planted faults for the history cards by keyboard (2026-12-26, histkeys): one piece of the fix taken away at a time, each must turn its checks red.
#   py -3 mutants_page.py --list mutants_histkeys.py --probes p_histkeys.js [--dir BUILD] [--only a,b]     (15 minutes)
TABS = 1   # real keys and a real pointer (window.__CDPREQ): of two pages in one browser the one behind gets none, and runs out of time
F, J = 'fields', 'main'
B, C = 'text_hkbox', 'text_hkcell'
M = {
    # ---- the toggles' boxes (main.js) ----
    'bx-scroll': (J, "if (!_histByFocus) clearTimeout(_histShowTimer);", "clearTimeout(_histShowTimer);", B,
                  ['HK-box-first', 'HK-box-arrow', 'HK-box-tab', 'HK-box-rest', 'HK-box-under', 'HK-box-other', 'HK-box-up', 'HK-box-page']),
    'bx-jump': (J, "if (!_histByFocus) clearTimeout(_histShowTimer);", "", B, ['HK-box-jump']),
    'bx-enter': (J, "if (byFocus || !ptrResting(e, soon)) soon();", "soon();", B, ['HK-box-first', 'HK-box-under', 'HK-box-nudge']),
    'bx-leave': (J, "if (e.type !== 'mouseleave' || !ptrResting(e)) hideHistPop();", "hideHistPop();", B, ['HK-box-rest']),
    'bx-card': (J, ".on('mouseleave', function (e) { if (!ptrResting(e)) hideHistPop(); });", ".on('mouseleave', hideHistPop);", B, ['HK-box-oncard']),
    'bx-shows': (J, "            if (!histBoxShows($btn[0])) return;\n", "", B, ['HK-box-gone', 'HK-box-onward', 'HK-box-pageonward']),
    'bx-showsbox': (J, " && !cardClipped({}, el);", ";", B, ['HK-box-onward']),
    'bx-showswin': (J, "return r.bottom > 0 && r.top < window.innerHeight && !cardClipped({}, el);", "return !cardClipped({}, el);", B, ['HK-box-gone', 'HK-box-pageonward']),
    # ---- the pointer that rests (main.js), for both ----
    'pt-keys': (J, "if (e.key === 'Tab' || e.key === 'ArrowDown' || e.key === 'ArrowUp') _ptrRests = true;", "", B, ['HK-box-first', 'HK-box-rest', 'HK-box-under', 'HK-box-nudge', 'HK-box-oncard', 'HK-box-other']),
    'pt-new': (J, "var moved = _ptrX !== null && (e.clientX !== _ptrX || e.clientY !== _ptrY);", "var moved = e.clientX !== _ptrX || e.clientY !== _ptrY;", B, ['HK-box-first']),
    'pt-moved': (J, "            if (moved) _ptrRests = false;\n", "", B, ['HK-box-moves', 'HK-box-after']),   # (one move sends a leave and an enter: the second one has the first one's coordinates)
    'pt-later': (J, "            _ptrLater = null;\n            go();\n", "            _ptrLater = null;\n", B, ['HK-box-nudge']),
    'pt-wheel': (J, "window.addEventListener('wheel', function () { _ptrRests = false; }, { capture: true, passive: true });", "", B, ['HK-box-wheel']),
    'pt-focus': (J, "if (!f || !f.classList || !(f.classList.contains('journal-toggle-box') || f.classList.contains('journal-field-cell'))) return false;", "", B, ['HK-box-elsewhere']),
    'pt-cells': (J, " || f.classList.contains('journal-field-cell'))) return false;", ")) return false;", C, ['HK-cell-first', 'HK-cell-rest', 'HK-cell-under', 'HK-cell-nudge', 'HK-cell-oncard', 'HK-cell-grows', 'HK-cell-other']),
    'pt-host': (J, "            ptrResting: ptrResting, histBoxShows", "            histBoxShows", C, ['HK-cell-first', 'HK-cell-rest', 'HK-cell-under', 'HK-cell-nudge', 'HK-cell-oncard', 'HK-cell-grows']),
    # ---- the cells of a pick list, a date, a text or a lookup (js/penumbra_fields.js) ----
    'cl-scroll': (F, "if (_histByFocus) closeHist(); else hideHistNow();", "hideHistNow();", C,
                  ['HK-cell-first', 'HK-cell-arrow', 'HK-cell-rest', 'HK-cell-under', 'HK-cell-other', '?HK-cell-tab', 'HK-cell-up', 'HK-cell-page']),
    'cl-jump': (F, "if (_histByFocus) closeHist(); else hideHistNow();", "closeHist();", C, ['HK-cell-jump']),
    'cl-enter': (F, "if (byFocus || !resting(e, soon)) soon();", "soon();", C, ['HK-cell-first', 'HK-cell-under', 'HK-cell-nudge']),
    'cl-leave': (F, "if (e.type !== 'mouseleave' || !resting(e)) hideHist();", "hideHist();", C, ['HK-cell-rest']),
    'cl-card': (F, ".on('mouseleave', function (e) { if (!resting(e)) hideHist(); })", ".on('mouseleave', hideHist)", C, ['HK-cell-oncard']),
    'cl-shows': (F, "        if (h && h.histBoxShows && !h.histBoxShows(btn)) return;", "", C, ['HK-cell-onward', 'HK-cell-pageonward']),
    'cl-cardin': (F, "if (!resting(e)) { clearTimeout(_histHideT); clearTimeout(_histShowT); }", "clearTimeout(_histHideT); clearTimeout(_histShowT);", C, ['HK-cell-grows']),
}
