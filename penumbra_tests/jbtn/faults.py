# Planted faults: each takes one rule of 2026-12-28 back, on the page alone, and must turn its button red.
# name: (page, sheet, its words now, what stands there instead, screen, measure, the theme, what is red then)
M, J, C, F = 'css/main.css', 'css/penumbra_journal.css', 'css/penumbra_cards.css', 'css/penumbra_fields.css'
D = 'var(--accent-danger, #cc0000)'; T = 'var(--text-main, #333)'; S = 'var(--bg-surface, #fff)'
LIT = '#pivotResultTable tr:hover > td:where(:not([rowspan]), [rowspan="1"]):where(:not(td[data-pnb-over] ~ td))'; ANY = LIT.replace(':where(:not([rowspan]), [rowspan="1"])', '')
BAND = '1.5:1 to 2.0:1 */\n.theme-%s #groupedResultsContainer .group-hide:hover {'; OWN = lambda t, sign, c: ('table', M, BAND % t, BAND % t + ' }\n.theme-%s #groupedResultsContainer .group-%s { color: %s; }\n.theme-%s #groupedResultsContainer .group-hide:hover {' % (t, sign, c, t), 'grouped', '', t, r'^rest .*group-%s' % sign)
THREE = ':is(.theme-dark-blue, .theme-graphite-brass, .theme-wolfpack-dark) button:is('; FOUR = ':where(body:not(.theme-dark-blue, .theme-graphite-brass, .theme-light-sepia, .theme-wolfpack-dark)) '
POST = '    background: color-mix(in srgb, %s 85%%, %s);\n    color: %s;\n}\n' % (D, T, S)
FAULTS = {
    'reply-tint': ('window', M, '10%%, %s);\n    outline: none;\n}\n/* (2026-12-28, jbtn) Four' % S, '10%, transparent);\n    outline: none;\n}\n/* (2026-12-28, jbtn) Four', 'notes&adm=1', 'mBtn', 'terminal', r'^hover .*journal-note-reply-btn'),
    'three': ('window', M, THREE, '.off button:is(', 'notes&adm=1', 'mBtn', 'dark-blue', r'^hover .*journal-note-reply-btn'),
    'lock-both': ('window', M, '.journal-note-edit-btn, .journal-note-priv-btn, ', '.journal-note-edit-btn, ', 'notes&adm=1', 'mBtn', 'dark-blue', r'^both .*journal-note-priv-btn'),
    'chip-size': ('window', M, ':where(.is-dark) .journal-attach-chip:hover > .journal-attach-size,\n', '', 'notes&adm=1', 'mBtn', 'terminal', r'^hover .*journal-attach-size'),
    'chip-opening': ('window', M, ',\n:where(.is-dark) .journal-attach-chip.is-loading:hover::after { color: inherit; }', ' { color: inherit; }', 'notes&adm=1&get=1', 'mBtn', 'terminal', r'^hover .*journal-attach-chip.*::after'),
    'cancel-upload': ('window', M, '.pnb-sharednote-cancel, .pnb-upbar-cancel):is(', '.pnb-sharednote-cancel):is(', 'up&ed=1', 'mBtn', 'dark-blue', r'^hover .*pnb-upbar-cancel'),
    'shared-hover': ('window', M, '.pnb-sharednote-cancel, .pnb-upbar-cancel):is(', '.pnb-upbar-cancel):is(', 'snedit', 'mBtn', 'dark-blue', r'^hover .*pnb-sharednote-cancel'),
    'shared-focus': ('window', M, '.pnb-upbar-cancel):is(:hover, :focus-visible):not(:disabled)', '.pnb-upbar-cancel):hover:not(:disabled)', 'snedit', 'mBtn', 'dark-blue', r'^focus .*pnb-sharednote-cancel'),
    'chart-open': ('window', M, 'background: %s;   /* (2026-12-28, jbtn) as the pivot icon\'s */' % S, 'background: var(--bg-hover, rgba(0, 0, 0, 0.04));', 'chartbtn', 'mBtn', 'dark-blue', r'^hover .*journal-chartwhole-btn'),
    'note-words': ('window', M, '.is-dark .journal-rownote-item:hover,\n.is-dark .journal-note:hover { --text-muted: var(--pnb-muted-lit); }\n', '', 'notes&adm=1', 'mLine', 'terminal', r'^row .*journal-note-date'),
    'card-post': ('window', M, FOUR + '.journal-rownote-post:hover', FOUR + '.journal-rownote-post.off:hover', 'card', 'mPost', 'terminal', r'^hover .*journal-rownote-post'),
    'post-ink': ('window', J, POST, POST.replace('    color: %s;\n' % S, ''), 'notes&adm=1', 'mBtn', 'terminal', r'^hover .*journalPostBtn'),
    'post-four': ('window', J, FOUR + '.journal-post-btn:hover', '.journal-post-btn:hover', 'notes&adm=1', 'mBtn', 'dark-blue', r'^hover .*journalPostBtn'),
    'post-four-card': ('window', M, FOUR + '.journal-rownote-post:hover', '.journal-rownote-post:hover', 'card', 'mBtn', 'dark-blue', r'^hover .*journal-rownote-post'),
    'view-count': ('window', J, '.is-dark .jf-view:hover > .jf-view-n { color: inherit; }', '', 'menu&adm=1', 'mBtn', 'terminal', r'^hover .*jf-view-n'),
    'refused': ('window', J, ':where(.theme-dark-blue) :is(.jf-ev-refused, .jf-ev-zip_stop) .jf-ev-what {', '.jf-ev-what.off {', 'hist&ed=1', 'mLine', 'dark-blue', r'^rest .*jf-ev-what'),
    'add-note': ('window', M, '.journal-rownote-addbtn, .pnb-sharednote-editbtn', '.pnb-sharednote-editbtn', 'recdisc', 'mBtn', 'dark-blue', r'^hover .*journal-rownote-addbtn'),
    'card-head': ('window', C, '.pnb-sharednote-editbtn:focus-visible { color: var(--brand-text, var(--brand-primary, #336699)); }', '.pnb-sharednote-editbtn:focus-visible { color: var(--brand-primary, #336699); }', 'rec', 'mBtn', 'wolfpack-dark', r'^hover .*pnb-sharednote-editbtn .*svg'),
    'icon-open': ('table', M, 'background: %s;   /* (2026-12-28, jbtn) the surface, not a wash' % S, 'background: var(--bg-hover, rgba(0, 0, 0, 0.04));   /*', 'pivot', '', 'terminal', r'^hover .*journal-pvnote-btn\.has-notes ::after'),
    'icon-row': ('table', M, LIT + ' .journal-pvnote-btn:not(.has-notes, :hover, .is-open),\n', '', 'pivot', '', 'graphite-brass', r'^row button\.journal-pvnote-btn svg'),
    'icon-focus': ('table', M, '.is-open, :focus-visible),\n    #groupedResultsContainer', '.is-open),\n    #groupedResultsContainer', 'pivot', '', 'terminal', r'^both button\.journal-pvnote-btn ring'),
    'icon-band': ('table', M, ',\n#groupedResultsContainer .group-header:hover .journal-pvnote-btn:not(.has-notes, :hover, .is-open) { color: var(--pnb-ruled-ink, inherit);', ' { color: var(--pnb-ruled-ink, inherit);', 'grouped', '', 'light-sepia', r'^row .*is-group \[band\] svg'),
    'notes-row': ('table', M, ':is(.theme-dark-blue, .theme-graphite-brass, .theme-wolfpack-dark) #pivotResultTable tr:hover', '#pivotResultTable tr.off:hover', 'pivot', '', 'graphite-brass', r'^row .*has-notes'),
    'notes-band': ('table', M, '#groupedResultsContainer .group-header:hover .journal-pvnote-btn.has-notes:not(', '#groupedResultsContainer .group-header.off .journal-pvnote-btn.has-notes:not(', 'grouped', '', 'forest', r'^row .*has-notes \[band\] ::after'),
    'notes-band-rest': ('table', M, ':is(.theme-dark-blue, .theme-light-sepia) #groupedResultsContainer', '.off #groupedResultsContainer', 'grouped', '', 'light-sepia', r'^rest .*has-notes \[band\] ::after'),
    'icon-line': ('table', M, ':where(.theme-hello-kitty, .theme-light-sepia) #grouped', ':where(.theme-hello-kitty) #grouped', 'grouped', '', 'light-sepia', r'^rest .*is-group \[band\] svg'),
    'icon-list': ('table', M, ':where(.theme-hello-kitty, .theme-light-sepia) #grouped', ':where(.theme-light-sepia) #grouped', 'grouplist', '', 'hello-kitty', r'^rest .*is-group \[band\] svg'),
    'icon-kitty': ('table', M, ':where(.theme-hello-kitty) #pivotResultTable .journal-pvnote-btn:not(.has-notes, :hover, .is-open),\n', '', 'pivot', '', 'hello-kitty', r'^rest button\.journal-pvnote-btn svg'),
    'cell-count': ('table', M, ':where(.theme-dark-blue) .journal-notes-btn.has-notes {', '.off .journal-notes-btn.has-notes {', 'cells', '', 'dark-blue', r'^rest .*journal-notes-btn'),
    'cell-empty': ('table', F, ':not(:focus-visible)::after { opacity: .8; }', ':not(:focus-visible)::after { }', 'cells', '', 'graphite-brass', r'^row .*journal-field-cell.*::after'),
    'box-save': ('table', F, 'body:is(.theme-dark-blue, .theme-wolfpack-dark) #pnbTextBox .pnb-textbox-save', 'body.off #pnbTextBox .pnb-textbox-save', 'textbox', '', 'dark-blue', r'^hover .*pnb-textbox-save'),
    'locked': ('table', M, '#journalRowConfig .is-locked .jrc-cols > :not(#journalNotesDefs) :is(.jrc-row > :not(.jrc-acts), .jrc-acts > :not(.journal-field-def-more)) { opacity: 0.55; }', '#journalRowConfig .is-locked .jrc-cols { opacity: 0.55; }', 'panel-dup', '', 'default', r'^rest .*journal-field-def-more'),
    'locked-read': ('table', M, '#journalRowConfig .is-locked .journal-field-def-body .jrc-box:disabled { opacity: 0.8; }', '', 'panel-read', '', 'light-sepia', r'^rest .*jrc-box'),
    'still-files': ('window', M, ':where(.is-dark) .journal-attach-chip:hover >', '.is-dark .journal-attach-chip:hover >', 'files&ed=1', 'mStill', 'terminal', r'^row .*journal-attach-size'),
    'still-card': ('window', C, '{ background: transparent; --text-muted: inherit; }', '{ background: transparent; }', 'recnotes', 'mStill', 'terminal', r'^row .*journal-rownote-when'),
    'still-label': ('table', M, LIT + ' .journal-pvnote-btn.has-notes', ANY + ' .journal-pvnote-btn.has-notes', 'pivot-still', '', 'graphite-brass', r'^row .*journal-pvnote-btn.*has-notes'),
    'still-empty': ('table', M, LIT + ' .journal-pvnote-btn:not(.has-notes, :hover, .is-open),', ANY + ' .journal-pvnote-btn:not(.has-notes, :hover, .is-open),', 'pivot-still', '', 'graphite-brass', r'^row button\.journal-pvnote-btn(?!.*has-notes)'),
    # hidex: the signs of a group's band and of a pivot's labels
    'x': ('table', M, '    flex-shrink: 0;\n    cursor: pointer;\n    color: var(--chrome-muted);\n', '    flex-shrink: 0;\n    cursor: pointer;\n    color: #bbb;\n', 'groupshut', '', 'default', r'^rest .*group-hide'),
    'x-graphite': OWN('graphite-brass', 'hide', '#434a55'), 'x-wolfpack': OWN('wolfpack-dark', 'hide', '#57514a'), 'chevron-graphite': OWN('graphite-brass', 'chevron', '#5d6370'), 'chevron-wolfpack': OWN('wolfpack-dark', 'chevron', '#666'),
    'x-red': ('table', M, '.is-dark #groupedResultsContainer .group-hide:hover {', '.off #groupedResultsContainer .group-hide:hover {', 'grouped', '', 'blueprint', r'^hover .*group-hide'),
    'x-red-folio': ('table', M, 'color: var(--accent-danger);   /* (2026-12-28, hidex)', 'color: #c0392b;   /*', 'grouped', '', 'light-sepia', r'^hover .*group-hide'),
    'arrow': ('table', M, ':where(body:not(.is-dark)) .pivot-collapse-toggle { opacity: 0.6; }', '', 'pivotshut', '', 'harbor', r'^rest .*pivot-collapse-toggle'),
    'arrow-folio': ('table', M, ':where(.theme-light-sepia, .theme-hello-kitty .pivot-group', ':where(.theme-hello-kitty .pivot-group', 'pivot', '', 'light-sepia', r'^rest .*pivot-collapse-toggle'),
    'arrow-kitty': ('table', M, ':where(.theme-light-sepia, .theme-hello-kitty .pivot-group-summary-row)', ':where(.theme-light-sepia)', 'pivotshut', '', 'hello-kitty', r'^rest .*pivot-collapse-toggle'),
    'arrow-gold': ('table', M, ':where(.theme-graphite-brass #pivotResultTable tr:hover >', ':where(.off #pivotResultTable tr:hover >', 'pivotones', '', 'graphite-brass', r'^beside .*pivot-collapse-toggle'),
    'arrow-ring': ('table', M, ',\n.pivot-collapse-toggle:focus-visible {', ' {', 'pivot', '', 'terminal', r'^focus .*pivot-collapse-toggle.* ring'),
    'still-arrow': ('table', M, LIT.replace('#pivotResultTable ', '.theme-graphite-brass #pivotResultTable ') + ') .pivot', ANY.replace('#pivotResultTable ', '.theme-graphite-brass #pivotResultTable ') + ') .pivot', 'pivot-still', '', 'graphite-brass', r'^row .*pivot-collapse-toggle')}
