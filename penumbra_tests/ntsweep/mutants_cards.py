# Planted faults for the checks of a note box on a card (2026-12-25, cardbox): one line of the fix taken away at a time, each must turn its checks red.
#   py -3 pagerun_cards.py [--dir BUILD] --probes p_cards.js --mutants mutants_cards.py [--mutant cb-less]     (2 minutes; started in this folder, or give both files with their full paths)
C = 'js/penumbra_cards.js'
MUTANTS = [
    ('cb-newcut', C, "            if (cut && !c.classList.contains('is-clipped') && c.querySelector('.journal-rownote-inline.is-composing')) {", "            if (false) {", ['CB-opens', 'CB-grows'], ['textcardsbox']),
    ('cb-watch', C, "        b._pnbRO.observe(b);\n", "", ['CB-grows'], ['textcardsbox']),
    ('cb-less', C, "else { delete openCards[k]; card.classList.add('is-clipped'); }", "else { delete openCards[k]; }", ['CB-less'], ['textcardsboxmore']),
    ('cb-shared', C, "if (card && e.target.classList.contains('journal-note-input') && ", "if (card && e.target.classList.contains('journal-rownote-input') && ", ['CB-handle'], ['textcardsboxshared']),
]
