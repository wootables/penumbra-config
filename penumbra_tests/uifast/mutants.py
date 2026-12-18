# Broken copies of the uifast change: each must turn the checks named with it red (others may go red too). run.py --mutants [--mutant NAME,NAME]
import os, sys
# name: (file on the stage, old, new, the parts to run, the checks that have to be red)
M = {
    # --- the quick way gives other answers ------------------------------------------------------------------------------------------------
    'order': ('main.js', "            return out.length > 500 ? null : jQuery.uniqueSort(out);", "            return out;", ['same'], ['S-flat']),
    'hidden': ('main.js', "if (jQuery.expr.pseudos.visible(els[i])) out.push(els[i]);", "out.push(els[i]);", ['same'], ['S-flat']),
    'twins': ('main.js', "if (document.querySelectorAll(m[i]).length > 1) return null;", ";", ['same'], ['S-twins']),
    'inner': ('main.js', "if (els.length !== 1 || ((!m[1] || (m[3] && !m[4])) && holds(table, 'table'))) return null;", "if (els.length !== 1) return null;", ['same'], ['S-inner']),
    'searched': ('main.js', "if (!m[5] || !/(^|\\s)search-hidden(\\s|$)/.test(tr.className)) out.push(tr);", "out.push(tr);", ['same'], ['S-search']),
    'fieldrow': ('main.js', "!holds(table.tBodies[0], m[1]) ? _pnbOffRows(sel) : null", "true ? _pnbOffRows(sel) : null", ['same'], ['S-twins']),
    'offrows': ('main.js', "if (el === table && c.tagName === 'TBODY') continue;", ";", ['same'], ['S-off']),
    'offway': ('main.js', "if (c === way[i + 1]) { down(i + 1); continue; }", "if (c === way[i + 1]) { continue; }", ['same'], ['S-off']),
    # --- ...or is not taken, or never left -------------------------------------------------------------------------------------------------
    'notquick': ('main.js', "            if (sel.length > 600) return null;", "            return null;", ['same', 'asks'], ['S-quick', 'A-copy', 'A-escnone']),
    'loop': ('main.js', "if (a.slow > 1 || a.run > 20) return null;", "if (a.slow > 1) return null;", ['same'], ['S-loop']),
    'slow': ('main.js', "if (a.slow > 1 || a.run > 20) return null;", "if (a.run > 20) return null;", ['same'], ['S-slow']),
    # --- an everyday action goes through the rows again --------------------------------------------------------------------------------------
    'busy': ('main.js', "els = _pnbOffRows('.context-submenu, .infobox-overlay, .modal-prompt-overlay', doc);", "els = doc.querySelectorAll('.context-submenu, .infobox-overlay, .modal-prompt-overlay');", ['asks'], ['A-pgdn', 'A-settings']),
    'pageinfo': ('main.js', "nums = [], trs = _pnbFlatRows();", "nums = [], trs = document.querySelectorAll('#resultsTable > tbody > tr');", ['asks'], ['A-right']),
    'cache': ('main.js', "jQuery.expr.cacheLength = 2000;", "jQuery.expr.cacheLength = 60;", ['read'], ['R-click']),
    # --- a text box comes into the page --------------------------------------------------------------------------------------------------------
    'palbox': ('penumbra_palette.js', '<input type="checkbox" class="pnb-pal-input"', '<input type="text" class="pnb-pal-input"', ['fields'], ['F-quick']),
    'bootbox': ('penumbra_palette_boot.js', '<input type="checkbox" class="pnb-pal-input"', '<input type="text" class="pnb-pal-input"', ['fields'], ['F-standin']),
    'tickbox': ('penumbra_palette.js', "        veil.querySelector('input').type = 'text';\n", "", ['fields'], ['F-works']),
    # --- :visible ---------------------------------------------------------------------------------------------------------------------------------
    'allshow': ('main.js', "if (elem.checkVisibility()) return true;", "return true;", ['visible'], ['V-flat']),
    'details': ('main.js', "if (!elem.closest('details:not([open])')) return false;", "return false;", ['visible'], ['V-details']),
    'drawings': ('main.js', "if (elem && typeof elem.checkVisibility === 'function' && 'offsetWidth' in elem) {", "if (elem && typeof elem.checkVisibility === 'function') {", ['visible'], ['V-flat']),
    # --- the strip --------------------------------------------------------------------------------------------------------------------------------
    'fades': ('main.js', "            if (_railNow[key] === on) return false;", "            ;", ['strip'], ['T-still']),
    'once': ('main.js', "            if (_railNow[key] === on) return false;", "            if (key in _railNow) return false;", ['strip'], ['T-short']),
    'under': ('penumbra_railfade.js', "        if (!top || !rail.contains(top)) { return null; }\n", "", ['strip'], ['T-under']),
    # --- <html> is asked again at every small change --------------------------------------------------------------------------------------------
    'hassheet': ('main.css', "html.pnb-cc-persistent,\n", "body:has(.zz-none) #tableSearch { color: red; }\nhtml.pnb-cc-persistent,\n", ['still'], ['H-sheets', 'H-added']),
    'hasstyle': ('main.css', "html.pnb-cc-persistent,\n", ".zz:has([style*=\"color\"]) { color: red; }\nhtml.pnb-cc-persistent,\n", ['still'], ['H-sheets']),
    'bothways': ('main.css', "html:not(.pnb-root):has(> body.is-dark) {", "html:has(> body.is-dark) {", ['still'], ['H-sheets', 'H-added', 'H-mark']),
    'nonestays': ('main.js', "        if (!on) { el.remove(); return; }", "        if (!on) return;", ['still'], ['H-none']),
    'nonerules': ('main.js', "        _pnbNoneCss(_dataHidden);\n", "", ['still'], ['H-none']),
    'darkroot': ('main.js', "        new MutationObserver(put).observe(document.body, { attributes: true, attributeFilter: ['class'] });\n", "", ['still'], ['H-dark']),
    'tip': ('search_builder.js', "tip.classList.toggle('pnb-tip-off', box.value !== '');", ";", ['still'], ['H-tip']),
    'siblings': ('main.css', "html.pnb-cc-persistent,\n", "#resultsHeader ~ .help-lightbox .pnb-subset-tip { font-style: inherit; }\n.zz-none > * + * { margin: 0; }\nhtml.pnb-cc-persistent,\n", ['still'], ['H-siblings', 'H-calm']),
    'rowsib': ('main.css', "table.pnb-adm-table tr:where(:not(:first-child)) td {", ".pnb-adm-table tr + tr td {", ['still'], ['H-siblings']),
    'dot': ('main.js', "if (seg.classList.contains('sb-any') !== on) seg.classList.toggle('sb-any', on);", ";", ['still'], ['H-dot']),
    'level': ('main.css', "    z-index: 2147483646;   /* above everything", "    z-index: 2147483647;   /* above everything", ['still'], ['H-link']),
    # --- a dialog goes through the rows again and again -----------------------------------------------------------------------------------------
    'plan': ('main.js', "                if (!_past) {", "                if (true) {", ['rowwise'], ['L-copy', 'L-download']),
    'plans': ('main.js', "                'download', _dlOpenPlan.length > 0", "                'download'", ['rowwise'], ['L-download']),
    'views': ('main.js', "        var anySnap = localSnaps.length > 0 ||", "        var anySnap = true || localSnaps.length > 0 ||", ['rowwise'], ['L-snapshots']),
    'mailrows': ('main.js', "if (els[i].style.display === 'none' || els[i].classList.contains('search-hidden') || els[i].offsetParent === null) continue;", "if (els[i].offsetParent === null) continue;", ['rowwise'], ['L-email']),
    # --- the rows ---------------------------------------------------------------------------------------------------------------------------------
    'norule': ('main.css', "#resultsTable > tbody > tr { isolation: isolate; }", "#resultsTable > tbody > tr { isolation: auto; }", ['rows'], ['P-on']),
    'ring': ('main.css', "#resultsTable > tbody > tr { isolation: isolate; }", "#resultsTable > tbody > tr { isolation: isolate; } #resultsTable > tbody > tr:hover > td:nth-child(4) { outline: 3px solid rgb(200, 0, 0) !important; }", ['rows'], ['P-default']),
}

def go(rig, run, names, res):
    names = names or list(M); bad = []
    for name in names:
        f, old, new, parts, want = M[name]; path = os.path.join(rig.stage, f); src = open(path, 'rb').read(); crlf = src.count(b'\r\n') > src.count(b'\n') / 2
        o, w = ((t.replace('\n', '\r\n') if crlf else t).encode('utf-8') for t in (old, new))
        if src.count(o) != 1: print('MUTANT %-10s its text stands %d times in %s' % (name, src.count(o), f)); bad.append(name); continue
        rig.put(f, src.replace(o, w))
        try: red = run(rig, parts, ['theme-default'])
        except Exception as e: red = ['?']; print('   the run ended with %s: %s' % (type(e).__name__, str(e)[:200]))
        finally: rig.put(f, src)
        missed = [c for c in want if c not in red]
        print('MUTANT %-10s %s   red: %s%s' % (name, 'caught' if not missed else 'NOT CAUGHT', ' '.join(red)[:160], '   still green: ' + ' '.join(missed) if missed else ''), flush=True)
        if missed: bad.append(name)
    print('%d mutants, %d caught%s' % (len(names), len(names) - len(bad), '   not: ' + ' '.join(bad) if bad else '')); return 1 if bad else 0
