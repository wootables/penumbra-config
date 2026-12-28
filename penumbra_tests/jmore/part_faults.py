# The faults part_input.py --fault <name> puts into the page: (which part, the end of the name of a check that must be red, [(file, old, new)])
C, J = 'css/penumbra_journal.css', 'js/penumbra_journal.js'
FAULTS = {
    'ring-outside': ('edge', 'key-ring', [(C, ".jhist-ev:focus-visible { outline-offset: -2px !important; }", ".jhist-ev:focus-visible { }")]),
    'no-focus-back': ('edge', 'key', [(J, "        if (had) btn.blur();", "        if (0) btn.blur();")]),
    'drawn-in-one': ('edge', 'mouse', [(J, "        $(ul).append(_histShown.slice(was, _histDrawn)", "        $(ul).prepend(_histShown.slice(was, _histDrawn)")]),
    'no-wrap': ('looks', 'whole', [(C, ".jf-more.journal-more { flex: 0 0 auto; flex-wrap: wrap;", ".jf-more.journal-more { flex: 0 0 auto; flex-wrap: nowrap;")]),
    'faint-mark': ('looks', 'contrast', [(C, "    line-height: 15px;\n    color: var(--brand-text, var(--brand-primary, #336699));", "    line-height: 15px;\n    color: var(--border-color, #bbb);")]),
}
