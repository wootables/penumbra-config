# Planted faults: each takes one line of 2026-12-28 back, on the page alone, and must turn its part red.
# name: (sheet, its words now, what stands there instead, the part, which page of it, the theme, what is red then)
M = 'css/main.css'
ROW = lambda t, page, kind: (M, '#F0E68C);\n   --pnb-link: var(--pnb-row-hover-link);', '#F0E68C);', 'links', page, t, r'^row .*%s' % kind)
LINK = lambda t, c, page: (M, '.theme-%s #mainReportSubtitle a {\n    color: var(--pnb-link, var(--brand-text, %s));' % (t, c), '.theme-%s #mainReportSubtitle a {\n    color: var(--brand-text, %s);' % (t, c), 'links', page, t, r'^row .*lk-')
LIST = '.theme-%s #serverReportListTable tbody tr:hover td {\n    background-color: var(--row-hover) !important;\n    color: var(--pnb-row-hover-text) !important;\n'; SET2 = '    --pnb-link: var(--pnb-row-hover-link);   /* (rowlinks) */\n'
BACK = 'tr:hover td.snap-cell-modified {\n    color: var(--text-main);\n    --pnb-link: initial;\n'; HEAD = '    outline-color: currentColor !important;\n    outline-offset: -4px !important;\n'
LABEL = '    #pivotResultTable .pivot-row-sticky-text {\n        --pnb-room: 4px;\n        margin: -4px;\n        padding: 4px 20px 4px 4px;'; TALL = '    :is(#resultsTable, #groupedResultsContainer) .pnb-stick-cell {\n        margin: -4px;\n        padding: 4px;'
LATE = lambda t, now, then: t.replace(now, now.replace(':has(a)', '') + ':has(%s)' % then, 1)   # room only while the focus is there
TITLE = '    #pivotResultTable thead th .pivot-header-text:has(a) {\n        margin: -4px;\n        padding: 4px;'; CLIP = '    overflow: clip;\n    overflow-clip-margin: 4px;'; INK = ' { outline-color: currentColor !important; }'
IN = ':where(#resultsTable, #pivotResultTable, #groupedResultsContainer .group-content > table) > thead > tr > th :focus-visible' + INK; FILL = 'td.pnb-csel-active:is(.pnb-heat-fill, [style*="background"]):focus-visible,\n'; ROWFILL = ':is(#resultsTable, #groupedResultsContainer, #pivotResultTable) tr[style*="background"] > td.pnb-csel-active:not([data-row-field], .pivot-grand-total):is(:not(tr:hover > td), td[data-pnb-over] ~ td):focus-visible { outline-color: currentColor !important; outline-offset: -4px !important; }'
OWN = '.theme-graphite-brass .nested-json-container,\n'; TH = '.theme-graphite-brass :is(#resultsTable, #groupedResultsContainer, #pivotResultTable) td th,\n'; HAND = 'td [style*="background"]:not(:focus-visible) { --pnb-link: initial; }'; HANDTEXT = 'td a[style*="background"]:focus-visible { color: var(--brand-text, #d9bc74); }'
ALL = '    :is(#resultsTable, #groupedResultsContainer) .journal-toggle-all'; BOX = '    border: 1.5px solid var(--border-color, #b0b0b0);\n    border-radius: 4px;\n    background: var(--bg-surface, #fff);\n    color:'
DRILL = '.infobox-drill-table thead th[tabindex]:focus-visible { outline-offset: -4px !important;'   # (no words of a comment in here: Firefox's copies have none)
FAULTS = {
    # the four themes' colors, the rule that hands them on, the links that take them
    'brass-color': (M, '--pnb-row-hover-link: #14171c;', '--pnb-row-hover-link: #d9bc74;', 'links', 'l-group', 'graphite-brass', r'^row .*lk-link'),
    'blue-color': (M, '--pnb-row-hover-link: #b0dbff;', '--pnb-row-hover-link: #8ecbff;', 'links', 'l-group', 'dark-blue', r'^row .*lk-link'),
    'wolf-color': (M, '--pnb-row-hover-link: #ff8585;', '--pnb-row-hover-link: #ff5c5c;', 'links', 'l-group', 'wolfpack-dark', r'^row .*lk-link'),
    'folio-color': (M, '--pnb-row-hover-link: #5c4029;', '--pnb-row-hover-link: initial;', 'links', 'l-group', 'light-sepia', r'^row .*lk-cflt'),
    'row-flat': ROW('graphite-brass', 'l-flat', 'lk-link'), 'row-pivot': ROW('dark-blue', 'l-ones', 'lk-(label|inner)'), 'row-shut': ROW('wolfpack-dark', 'l-shut', 'lk-(inner|shut)'), 'row-group': ROW('light-sepia', 'l-group', 'lk-cflt'),
    'new-theme': (M, '.registry-theme .group-action-link {\n    color: var(--pnb-link, var(--brand-text, var(--table-link-color, var(--brand-secondary))));', '.registry-theme .group-action-link {\n    color: var(--brand-text, var(--table-link-color, var(--brand-secondary)));', 'calm', 'rlNew', 'terminal', r"^a new theme's color, on the row"),
    'brass-link': LINK('graphite-brass', '#d9bc74', 'l-shut'), 'blue-link': LINK('dark-blue', '#8ecbff', 'l-flat'), 'wolf-link': LINK('wolfpack-dark', '#ecd3a0', 'l-ones'),
    'filter-value': (M, 'cursor: pointer;\n    color: var(--pnb-link, var(--brand-text, var(--brand-primary, #336699)));', 'cursor: pointer;\n    color: var(--brand-text, var(--brand-primary, #336699));', 'links', 'l-flat', 'wolfpack-dark', r'^row .*lk-cflt'),
    # what keeps a ground of its own in the row
    'bar': (M, SET2 + '}\n#pivotResultTable tbody tr:hover:not(.hover-disabled)', '}\n#pivotResultTable tbody tr:hover:not(.hover-disabled)', 'own', 'own', 'dark-blue', r'^row .*lk-bar'),
    'bar-pivot': (M, '#FFFACD);\n    --pnb-link: var(--pnb-row-hover-link);\n', '#FFFACD);\n', 'own', 'own-pivot', 'wolfpack-dark', r'^row .*lk-bar'),
    'bar-brass': (M, 'background-color: var(--bg-surface, #1e2228);\n    --pnb-link: initial;', 'background-color: var(--bg-surface, #1e2228);', 'own', 'own', 'graphite-brass', r'^row .*lk-bar'),
    'jumped-text': (M, BACK, BACK.replace('    color: var(--text-main);\n', ''), 'own', 'own', 'graphite-brass', r'^row .*lk-jumped-text'),
    'jumped-link': (M, BACK, BACK.replace('    --pnb-link: initial;\n', ''), 'own', 'own', 'graphite-brass', r'^row .*lk-jumped(?!-)'),
    'changed': (M, ',\n.theme-graphite-brass #groupedResultsContainer #snapshotComparisonContainer tbody tr:hover td.snap-cell-modified {', ' {', 'own', 'own', 'graphite-brass', r'^row .*lk-changed'),
    'nested': (M, OWN, '', 'own', 'own', 'graphite-brass', r'^row .*lk-nested(?!-)'),
    'keep-head': (M, TH, '', 'calm', 'rlKeeps', 'graphite-brass', r'^kept: a link in the heading of an HTML table'), 'keep-hand': (M, HAND, HAND.replace('background', 'no-such'), 'calm', 'rlKeeps', 'graphite-brass', r'^kept: a link on a ground by hand'),
    'hand-frame': (M, HAND, HAND.replace(':not(:focus-visible)', ''), 'calm', 'rlKeeps', 'graphite-brass', r'^kept: the frame of a link with a ground by hand'), 'hand-lit': (M, HAND, HAND.replace(':not(:focus-visible)', ''), 'lit', 'grouped', 'graphite-brass', r'^link by hand in cell lit: .*:1'),
    'hand-text': (M, HANDTEXT, HANDTEXT.replace('a[', 'b['), 'calm', 'rlKeeps', 'graphite-brass', r'^kept: a link with a ground by hand, with the focus'),
    'list-blue': (M, LIST % 'dark-blue' + SET2, LIST % 'dark-blue', 'own', 'own-list', 'dark-blue', r'^row .*lk-restore'), 'list-brass': (M, LIST % 'graphite-brass' + SET2, LIST % 'graphite-brass', 'own', 'own-list', 'graphite-brass', r'^row .*lk-restore'),
    'list-link': (M, 'color: var(--pnb-link, #58a6ff) !important;', 'color: #58a6ff !important;', 'own', 'own-list', 'graphite-brass', r'^row .*lk-restore'),
    # ...and a rule that gives a cell another ground there later on
    'cell-total': (M, '.theme-graphite-brass #pivotResultTable td.pivot-grand-total {', '.theme-graphite-brass #pivotResultTable td%s {' % ('.pivot-grand-total' * 5), 'cells', 'totals', 'graphite-brass', r'^pivot tr > td\.pivot-grand-total: a link 1\.'),
    'cell-shut': (M, '\n.pivot-group-summary-row td:not(.pnb-heat-fill) {', '\n#pivotResultTable %s td:not(.pnb-heat-fill) {' % ('.pivot-group-summary-row' * 5), 'cells', 'shut', 'graphite-brass', r'^pivot tr\.pivot-group-summary-row.*: a link 1\.'),
    # the frame: its color in the row, the room for it in a label and in a tall row's cell, the headings
    'frame-color': (M, 'outline: 2px solid var(--pnb-link, var(--brand-text, var(--brand-primary, var(--pnb-focus-ring, #15539e)))) !important;', 'outline: 2px solid var(--brand-text, var(--brand-primary, var(--pnb-focus-ring, #15539e))) !important;', 'lit', 'grouped', 'graphite-brass', r'^journal-toggle-box in cell lit: .*top 1\.\d:1'),
    'label': (M, LABEL, LABEL.replace('.pivot-row-sticky-text', '.off'), 'frames', 'pivot', 'default', r'^pivot-collapse-toggle in label 0 tall: top 0 %, right 0 %'),
    'label-note': (M, LABEL, LABEL.replace('.pivot-row-sticky-text', '.off'), 'frames', 'pivot:compact', 'default', r'^journal-pvnote-btn in label 0 tall: '),
    'label-room': (M, LABEL, LABEL.replace('4px', '3px').replace('20px', '19px'), 'frames', 'pivotones', 'default', r'^pivot-collapse-toggle in label \d.*: '),
    'label-late': (M, LABEL, LATE(LABEL, '.pivot-row-sticky-text', ':focus-visible'), 'calm', 'rlCalm', 'default', r'^a label \(.*the focus changes a box'),
    'label-pin': (M, LABEL, LABEL + '\n    }\n    #pivotResultTable .pivot-row-sticky-text:has(:focus-visible) {\n        top: calc(var(--pnb-stick-top, 0px) + 4px);', 'calm', 'rlCalm', 'default', r'^a label \(.*the focus changes a box: DIV (top|inset)'),
    'label-dots': (M, LABEL, LABEL.replace('4px 20px 4px 4px', '4px'), 'calm', 'rlCalm', 'default', r'^labels, regular, the room moves something'),
    'label-cut': (M, LABEL, LABEL.replace('4px 20px 4px 4px', '4px 26px 4px 4px'), 'calm', 'rlCalm', 'default', r'^a text -?\d+ letters from the limit is cut: true \| false'),
    'label-arrow': (M, 'right: var(--pnb-room, 0px);', 'right: 0;', 'calm', 'rlCalm', 'default', r'^labels, regular, the room moves something'),
    'label-jump': (M, 'scroll-padding: 0 4px;', 'scroll-padding: 0 20px 0 4px;', 'calm', 'rlStep', 'default', r'^step: the label scrolls to its arrow'),
    'label-paper': (M, '@media screen {\n' + LABEL, '@media all {\n' + LABEL, 'calm', 'rlCalm', 'default', r'^on paper: '),
    'label-opened': (M, 'td.cell-to-expand .pivot-collapse-toggle-right {\n    top: var(--pnb-room, 0px);', 'td.cell-to-expand .pivot-collapse-toggle-right {\n    top: 0;', 'calm', 'rlCalm', 'default', r'^an opened label, regular, the room moves something'),
    'label-far': (M, LABEL, LABEL.split('\n')[0] + '\n' + CLIP, 'calm', 'rlFar', 'default', r'^far: the third link is not seen'),
    'label-pinned': (M, LABEL, LABEL.split('\n')[0] + '\n' + CLIP, 'pinned', 'pivot', 'default', r'^pinned: pivot-collapse-toggle: top 0 %'),
    'fx-wide': (M, '@supports (-moz-appearance: none) {\n        #pivotResultTable td[data-row-field]:where(:has(> .pivot-row-sticky-text)) { overflow: visible; }', '@supports (-moz-appearance: none) {\n        #pivotResultTable td[data-row-field] { overflow: visible; }', 'calm', 'rlSpill', 'default', r'^spill: a long name in a label cell without a label box, column \d: seen beyond'),
    'cell-wide': (M, '#pivotResultTable td[data-row-field] {\n    overflow: clip;\n}', '#pivotResultTable td[data-row-field] {\n    overflow: visible;\n}', 'calm', 'rlSpill', 'default', r'^spill: a long name in a label cell without a label box, column \d: seen beyond'),
    'fx-deep': (M, '@supports (-moz-appearance: none) {\n        #pivotResultTable td[data-row-field]:where(:has(> .pivot-row-sticky-text)) { overflow: visible; }', '@supports (-moz-appearance: none) {\n        .off { overflow: visible; }', 'pinned', 'pivot', 'default', r'^pinned: pivot-collapse-toggle: top 0 %, right 0 %, bottom 0 %, left 0 %'),
    'tall': (M, TALL, TALL.replace('.pnb-stick-cell', '.off'), 'frames', 'cells', 'default', r'^link in cell: '),
    'tall-pinned': (M, TALL, TALL.split('\n')[0] + '\n' + CLIP, 'pinned', 'cells', 'default', r'^pinned: link: top 0 %'),
    'tall-moves': (M, TALL, TALL.replace('padding: 4px', 'padding: 3px'), 'calm', 'rlOpened', 'default', r'^tall cells, regular, the room moves something'),
    'tall-late': (M, TALL, LATE(TALL, '.pnb-stick-cell', ':focus-visible'), 'calm', 'rlOpened', 'default', r'^a tall cell, the focus changes a box'),
    'nested-close': (M, '.density-compact .nested-json-cell :focus-visible { outline-offset: 0px !important; }', '', 'nested', 'grouped:compact', 'default', r'^link in a nested table in cell: top 0 %'),
    # the cell the arrow keys are in
    'cell-inside': (M, 'td.pnb-csel-active:focus-visible { outline-offset: -2px !important; }', '', 'keys', 'cells', 'default', r'^a cell between two rows: bottom 0 %'),
    'cell-lit': (M, 'td.pnb-csel-active:focus-visible { outline-offset: -2px !important; }', '', 'keys lit', 'grouped', 'graphite-brass', r'^a cell between two rows lit: '),
    'cell-fill': (M, FILL, '', 'keys', 'cells', 'default', r'^a cell with a fill: top 1\.'), 'cell-kinds': (M, 'td.pnb-csel-active:focus-visible { outline-offset: -2px !important; }', '', 'cells', 'pivot', 'default', r"the cell's own frame 4 px from where it belongs"),
    'row-fill': (M, ROWFILL, ROWFILL.replace(', #pivotResultTable)', ')'), 'calm', 'rlFill("#pivot', 'default', r"^filled row in #pivotResultTable, a value's frame: "), 'row-fill-lit': (M, ROWFILL, ROWFILL.replace(':is(:not(tr:hover > td), td[data-pnb-over] ~ td)', ''), 'calm', 'rlFill("#pivot', 'default', r"^filled row in #pivotResultTable, a value's frame, the row highlighted"),
    'row-fill-over': (M, ROWFILL, ROWFILL.replace(', td[data-pnb-over] ~ td)', ')'), 'calm', 'rlFill("#pivot', 'default', r"^filled row in #pivotResultTable, a value's frame, the pointer on a label over several rows"),
    'row-fill-label': (M, ROWFILL, ROWFILL.replace('[data-row-field], ', ''), 'calm', 'rlFill("#pivot', 'default', r"^filled row in #pivotResultTable, a label's frame"),
    'row-fill-table': (M, ROWFILL, ROWFILL.replace('#resultsTable, ', ''), 'calm', 'rlFill("#cont', 'default', r"^filled row in #container-parent, a value's frame: "), 'row-fill-group': (M, ROWFILL, ROWFILL.replace('#groupedResultsContainer, ', ''), 'calm', 'rlFill("#grou', 'default', r"^filled row in #groupedResultsContainer, a value's frame: "),
    # the headings, and what stands in them
    'head-in-color': (M, IN, IN.replace(':where(', '.off:where('), 'heads', 'grouped', 'wolfpack', r'^the box in a heading: .*:1'), 'head-in-link': (M, IN, IN.replace('#pivotResultTable, ', ''), 'heads', 'pivot', 'wolfpack', r'^a link in a heading: .*:1'),
    'head-box-ink': (M, BOX + ' inherit;', BOX + ' transparent;', 'heads', 'cells', 'default', r'^the box in a heading: '),
    'head-link-room': (M, TITLE, TITLE.replace('.pivot-header-text', '.off'), 'heads', 'pivot', 'default', r'^a link in a heading: top 0 %'), 'head-link-moves': (M, TITLE, TITLE.replace('margin: -4px', 'margin: 0'), 'calm', 'rlCalm', 'default', r'^headings, regular, the room moves something'), 'head-link-late': (M, TITLE, LATE(TITLE, '.pivot-header-text:has(a)', ':focus-visible'), 'calm', 'rlCalm', 'default', r'^a linked heading, the focus changes a box'),
    'head-blue': (M, 'body.theme-dark-blue #pivotResultTable thead th a {\n    color: inherit;', 'body.theme-dark-blue #pivotResultTable thead th.off a {\n    color: inherit;', 'heads', 'pivot', 'dark-blue', r'^a link in a sorted heading: .*1\.\d:1'),
    'head-list': (M, '#pivotResultTable, #serverReportListTable, #grouped', '#pivotResultTable, #grouped', 'heads', 'list', 'default', r'^the first heading: right 0 %, left 0 %'),
    'head-drill': (M, DRILL + ' outline-color: currentColor !important; }', DRILL + ' }', 'heads', 'drill', 'wolfpack', r'^the first heading: .*:1'),
    'tick': (M, ':is([aria-checked="true"], [aria-checked="mixed"]) svg { stroke: var(--bg-surface, #fff); }', ':is([aria-checked="mixed"]) svg { stroke: var(--bg-surface, #fff); }', 'calm', 'rlTick', 'default', r'^the tick of the box in a heading \(true\)'),
    'forced-tick': (M, ALL + ':is([aria-checked="true"], [aria-checked="mixed"]) svg { stroke: currentColor; }', '', 'calm', 'rlNew', 'default', r'^forced colors, the tick of the box in a heading \(true\)'),
    'forced-all': (M, ALL + ':focus-visible { outline-color: CanvasText !important; }', '', 'calm', 'rlNew', 'default', r'^forced colors, the frame of the box in a heading \(true\)'),
    'forced': (M, '.journal-toggle-box.is-on:focus-visible { outline-color: CanvasText !important; }', '.journal-toggle-box.is-off:focus-visible { outline-color: CanvasText !important; }', 'calm', 'rlNew', 'default', r"^forced colors, a ticked box's frame"),
    'head-inside': (M, HEAD, HEAD.split('\n')[0] + '\n', 'heads', 'cells', 'default', r'^a heading between two: top 0 %'),
    'head-rim': (M, HEAD, HEAD.replace('-4px', '-2px'), 'heads', 'cells', 'default', r'^a sorted heading: .*1\.\d:1'), 'fill-rim': (M, ROWFILL, ROWFILL.replace('-4px', '-2px'), 'keys', 'cells', 'default', r'^a cell with a fill: .*1\.\d:1'),
    'head-pivot': (M, ':is(#resultsTable, #pivotResultTable, #serverReportListTable', ':is(#resultsTable, #serverReportListTable', 'heads', 'pivot', 'terminal', r'^the first heading: top 0 %'),
    'head-groups': (M, '#serverReportListTable, #groupedResultsContainer .group-content > table) > thead', '#serverReportListTable) > thead', 'heads', 'grouped', 'default', r'^the first heading: top 0 %'),
    'head-color': (M, HEAD, HEAD.split('\n')[1] + '\n', 'heads', 'cells', 'wolfpack', r'^a heading between two: .*1\.\d:1'),
}
