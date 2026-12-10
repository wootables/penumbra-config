# bigtab: one part of it undone at a time. name: (file, its text (once in the file), what it is then, the checks that must turn red)
_SYNC = '    function _pnbBigTableSync(pairs) {\n'
_BLUE, _BIG, _NO = 'body.theme-blueprint', ':where(.pnb-big-table:not(.pnb-long-table))', ':where(:not(.pnb-big-table))'
_CELLS = ':is(#resultsTable, #groupedResultsContainer .group-content table, #pivotResultTable) tbody :is(td, th)'
_ROWS = ':is(#resultsTable, #groupedResultsContainer .group-content table) tbody > tr'
_HOVER = _ROWS + ':hover:where(:not(.pnb-scratch-row)) :is(td, th):where(:not([style*="background"]))'
_GHOST = _BLUE + ':not(.pnb-no-watermark)'
_LIGHT, _GHOSTS = ('%s%s %s,\n%s%s %s,\n%s%s %s {' % tuple(x for s, k in ((_NO, _CELLS), (_BIG, _ROWS), (_BIG, _HOVER)) for x in (b, s, k)) for b in (_BLUE, _GHOST))
_OPEN = "            });\n            try { _pnbBigTableSync(); } catch (eBt) { }   // (bigtab) now"
_FLAT = "try { if (_flatTable && _flatTable.style.display !== 'none') _pnbBigTable(_pnbAddTable({ cells: 0, pins: 0 }, _flatTable, _pnbPageRows.length)); } catch (eBt) { }\n        updateFilteredResultCount(allRows);\n"
_FROZEN = "):where(:not([style*=\"background\"])){background:inherit}');"
_TABLE = '    background: var(--zebra-light) padding-box;\n'
_LONGHEAD = 'body.theme-blueprint.pnb-long-table '

MUTANTS = {
    # ---- the count (js\main.js)
    'limit': ('main.js', 'var _PNB_BIG_CELLS = 3000,', 'var _PNB_BIG_CELLS = 3100,', ['N-above']),
    'lower': ('main.js', 'var _PNB_BIG_CELLS = 3000,', 'var _PNB_BIG_CELLS = 2900,', ['N-below']),
    'pins': ('main.js', '_PNB_LONG_PINS = 2000;', '_PNB_LONG_PINS = 2400;', ['N-more', 'N-frozen2']),
    'fewerpins': ('main.js', '_PNB_LONG_PINS = 2000;', '_PNB_LONG_PINS = 1990;', ['N-most']),
    'stripes': ('main.js', '        try { _pnbBigTableSync(shownRows); } catch (eBt) { }\n', '', ['N-bigpivot', 'W-groups', 'W-list']),           # the striping pass counts no more
    'flat': ('main.js', _FLAT, 'updateFilteredResultCount(allRows);\n', ['K-rows']),                                                      # only the striping after it: too late
    'late': ('main.js', _FLAT, _FLAT.split('\n')[1].strip() + '\n        ' + _FLAT.split('\n')[0] + '\n', ['K-load', 'K-rows']),           # ...one line too late
    'none': ('main.js', '            try { _pnbBigTableSync(); } catch (eBt) { }   // (bigtab) the rows left displayed keep their boxes\n', '', ['W-none']),
    'slide': ('main.js', _OPEN, '            });\n            // now', ['W-groups']),                                                            # a group opened: after the slide
    'rebuild': ('main.js', '        try { _pnbBigTableSync(); } catch (eBt) { }   // (bigtab) before anything below measures\n', '', ['K-groupload']),
    'grouprows': ('main.js', "if (document.body.classList.contains('group-mode-active')) setTimeout(_pnbBigTableSync, 0);", '', ['W-limit']),
    'capevent': ('main.js', "['penumbra:groupCapChanged', 'penumbra:freeze-changed'].forEach", "['penumbra:freeze-changed'].forEach", ['W-limit']),
    'freezeevent': ('main.js', "['penumbra:groupCapChanged', 'penumbra:freeze-changed'].forEach", "['penumbra:groupCapChanged'].forEach", ['W-freeze']),
    'cmprows': ('main.js', "if (e.target && e.target.id === 'pnbGcapRowsSel') setTimeout(_pnbBigTableSync, 0);", '', ['W-compare']),    # a comparison's own Rows per group
    'emptyswitch': ('main.js', '_pnbNaColsGrouped(); _pnbBigTableSync(); }', '_pnbNaColsGrouped(); }', ['W-empty']),
    'emptycols': ('main.js', "return na ? n - na.split(' ').length : n;", 'return n;', ['W-empty']),
    'hiddencols': ('main.js', "for (var i = 0; i < cells.length; i++) if (cells[i].style.display !== 'none') n++;", 'n = cells.length;', ['W-columns']),
    'closedgroups': ('main.js', '                if (!el.style.display) return 0;   // closed', '                // closed', ['W-groups']),
    'grouplimit': ('main.js', "cap = parseInt(el.getAttribute('data-pnb-gcap'), 10) || Infinity;", 'cap = Infinity;', ['W-limit']),
    'listoff': ('main.js', "el.classList.contains('search-hidden') || el.classList.contains('pnb-gl-off')) return 0;", "el.classList.contains('search-hidden')) return 0;", ['W-list']),
    'heads': ('main.js', 'size.pins += heads * cols + rows', 'size.pins += 2 * cols + rows', ['N-inside']),                                   # a table without a heading has none to pin
    'frozencells': ('main.js', ' : 1 + frozen);', ' : 1);', ['N-frozen2', 'W-freeze']),
    'pivotcells': ('main.js', "(table.id === 'pivotResultTable' ? cols : 1 + frozen)", '(1 + frozen)', ['N-bigpivot']),
    'measures': ('main.js', _SYNC, _SYNC + '        if (document.body.offsetWidth < 1) return;\n', ['K-freeze', 'K-expand']),                        # the count asks for a size itself
    'frozenfill': ('main.js', _FROZEN, _FROZEN.replace('background:inherit', 'background-color:inherit'), ['L-frozen', 'N-frozen']),          # frozen cells without the picture
    'frozenown': ('main.js', _FROZEN, "){background:inherit !important}');", ['L-fills']),                                                    # ...or with it over their own fill
    # ---- the pictures (css\main.css)
    'amber': ('main.css', '%s.pnb-big-table %s {\n    background-attachment: scroll;' % ('body.theme-terminal', _CELLS), '%s.pnb-big-table %s {\n' % ('body.theme-terminal', _CELLS), ['N-whole', 'C-amber', 'T-pins']),
    'cells': ('main.css', _LIGHT, _LIGHT.replace(_NO, ''), ['N-whole', 'C-chalkboard', 'T-pins']),                                           # the cells keep the picture
    'ghostcells': ('main.css', _GHOSTS, _GHOSTS.replace(_NO, ''), ['N-whole', 'L-flat']),                                                    # ...the lessons, loose in each cell
    'rows': ('main.css', _GHOSTS, _GHOSTS.replace('%s%s %s,\n' % (_GHOST, _BIG, _ROWS), ''), ['L-flat', 'L-stacked', 'L-list']),              # no lessons on the rows
    'rowslight': ('main.css', _LIGHT, _LIGHT.replace('%s%s %s,\n' % (_BLUE, _BIG, _ROWS), ''), ['L-nowater']),
    'hover': ('main.css', _GHOSTS, _GHOSTS.replace(',\n%s%s %s {' % (_GHOST, _BIG, _HOVER), ' {'), ['L-flat', 'L-stacked', 'L-list']),
    'hoverlight': ('main.css', _LIGHT, _LIGHT.replace(',\n%s%s %s {' % (_BLUE, _BIG, _HOVER), ' {'), ['L-nowater']),
    'hoverfill': ('main.css', _GHOSTS, _GHOSTS.replace(':where(:not([style*="background"]))', ''), ['L-fills']),                              # the picture over a cell's own fill
    'hoverpasted': ('main.css', _GHOSTS, _GHOSTS.replace(':where(:not(.pnb-scratch-row))', ''), ['L-pasted']),
    'insiderows': ('main.css', _GHOSTS, _GHOSTS.replace(_ROWS + ',', _ROWS.replace('content table) tbody', 'content > table) > tbody') + ','), ['L-inside']),      # the rows of a table inside a cell without it
    'insidehover': ('main.css', _GHOSTS, _GHOSTS.replace(' :is(td, th):where(:not([style', ' > :is(td, th):where(:not([style'), ['L-inside']),
    'watermark': ('main.css', _GHOSTS, _GHOSTS.replace('%s%s %s,' % (_GHOST, _BIG, _ROWS), '%s%s %s,' % (_BLUE, _BIG, _ROWS)), ['L-nowater']),    # Watermark off and the lessons stay
    'paper': ('main.css', 'body.theme-blueprint.pnb-big-table %s {\n    background-image: none;' % _ROWS, 'body.theme-blueprint.pnb-big-table %s {\n' % _ROWS, ['L-print']),
    'letters': ('main.css', _TABLE, '', ['L-letters']),                                                                                       # no plain colour behind the letters
    'padding': ('main.css', _TABLE, _TABLE.replace(' padding-box', ''), ['L-frozen']),
    'shadow': ('main.css', _TABLE + '    box-shadow: none;\n', _TABLE, ['L-letters']),
    'stacked': ('main.css', '%s.pnb-gl-on%s #groupedResultsContainer .group-content > table {' % (_BLUE, _BIG), '%s%s #groupedResultsContainer .group-content > table {' % (_BLUE, _BIG), ['L-stacked']),
    'gap': ('main.css', '%s%s #resultsTable > thead,\n' % (_BLUE, _BIG), '', ['L-gap']),                                                      # nothing behind the headings
    'longgroups': ('main.css', _LONGHEAD + '#groupedResultsContainer .group-content table :is(th, tfoot td),\n', '', ['N-manygroups']),
    'longtotals': ('main.css', ',\n' + _LONGHEAD + '#pivotResultTable tfoot td {\n', ' {\n', ['N-bigpivot']),
    'longrule': ('main.css', '    background-size: 320px 7px, 0 0, 0 0 !important;', '    background-size: 0 0 !important;', ['L-long']),       # a group's headings without their chalk rule
    'longpivot': ('main.css', _LONGHEAD + '#pivotResultTable thead th {\n    background-attachment: scroll !important;\n', _LONGHEAD + '#pivotResultTable thead th {\n', ['N-bigpivot']),
    'othertheme': ('main.css', '%s.pnb-big-table %s {\n' % ('body.theme-terminal', _CELLS), 'body.pnb-big-table tbody td { letter-spacing: 0.01em; }\n%s.pnb-big-table %s {\n' % ('body.theme-terminal', _CELLS), ['T-same']),
    'newtheme': ('main.css', '%s.pnb-big-table %s {\n' % ('body.theme-terminal', _CELLS), 'body.theme-midnight tbody td { background: linear-gradient(#123, #234) fixed; }\n%s.pnb-big-table %s {\n' % ('body.theme-terminal', _CELLS), ['T-pins']),
}
