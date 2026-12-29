# Planted faults for the boxes and cards the keyboard goes to (2026-12-27, underhead): one piece of the rule taken away at a time, each must turn its checks red.
#   py -3 pagerun_cards.py [--dir BUILD] --probes p_underhead.js --mutants mutants_underhead.py [--mutant uh-edges]     (7 minutes; started in this folder, or give both files with their full paths)
J = 'js/main.js'
KEYS = "/^(Tab|Home|End|Arrow(Up|Down|Left|Right))$/"
SKIP = "if (!host || el === host || el.matches('td, th, .group-content, .pnb-cards-grid')\n                || el.closest('thead, #pnbGroupList, .pnb-gcap-bar, .pnb-gl-ptotal')) return;"
KEEP = "held = !!a && a !== td && td.contains(a) && !(d && d.contains(a));"
# (2026-12-28, faultfix4) Since rowlinks (css/main.css) a pinned label or text has 4px of room of its own, and nothing in it stands within 2px of the heading: uh-pinstay, uh-pinlabel
# and uh-pintext turned nothing red any more. They take both away: the rule's piece, and that room as the focus comes.
ROOM = "p.style.cssText += '; margin: 0; padding: 0; --pnb-room: 0px';"
STAY = "if (held && (!td.moveBefore || a.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;"
MUTANTS = [
    # ---- which focus it looks after ----
    ('uh-rule', J, SKIP, "return;", ['UH-flat-up', 'UH-flat-row', 'UH-flat-text', 'UH-flat-tab'], ['textuhflat']),
    ('uh-tab', J, KEYS, "/^(Home|End|Arrow(Up|Down|Left|Right))$/", ['UH-flat-tab'], ['textuhflat']),
    ('uh-arrows', J, KEYS, "/^(Tab|Home|End)$/", ['UH-flat-up', 'UH-flat-text'], ['textuhflat']),
    ('uh-ends', J, KEYS, "/^(Tab|Arrow(Up|Down))$/", ['UH-cards-ends'], ['textcardsuhflat']),
    ('uh-anykey', J, "var el = _focusKey ? e.target : null;", "var el = e.target;", ['UH-still-script', 'UH-still-mouse'], ['textuhstill']),
    ('uh-keyup', J, "['keyup', 'pointerdown'].forEach(function (t) { window.addEventListener(t, function () { _focusKey = false; }, true); });", "['pointerdown'].forEach(function (t) { window.addEventListener(t, function () { _focusKey = false; }, true); });", ['UH-still-script'], ['textuhstill']),
    ('uh-pointer', J, "['keyup', 'pointerdown'].forEach(function (t) { window.addEventListener(t, function () { _focusKey = false; }, true); });", "['keyup'].forEach(function (t) { window.addEventListener(t, function () { _focusKey = false; }, true); });", ['UH-still-mouse'], ['textuhstill']),
    ('uh-cell', J, "el.matches('td, th, .group-content, .pnb-cards-grid')", "el.matches('th, .group-content, .pnb-cards-grid')", ['UH-still-cell'], ['textuhstill']),
    ('uh-heading', J, "el.matches('td, th, .group-content, .pnb-cards-grid')\n                || el.closest('thead, ", "el.matches('td, .group-content, .pnb-cards-grid')\n                || el.closest('", ['UH-still-heading'], ['textuhstill']),
    ('uh-table', J, "if (!host || el === host || ", "if (!host || ", ['UH-still-table'], ['textuhstill']),
    ('uh-group', J, "el.matches('td, th, .group-content, .pnb-cards-grid')", "el.matches('td, th, .pnb-cards-grid')", ['UH-still-group'], ['textuhstacklate']),
    ('uh-lane', J, "el.matches('td, th, .group-content, .pnb-cards-grid')", "el.matches('td, th, .group-content')", ['UH-still-lane'], ['textcardsuhboard']),
    ('uh-names', J, "el.closest('thead, #pnbGroupList, .pnb-gcap-bar, .pnb-gl-ptotal')", "el.closest('thead, .pnb-gcap-bar, .pnb-gl-ptotal')", ['UH-list-names'], ['textuhlist']),
    ('uh-morebtn', J, "el.closest('thead, #pnbGroupList, .pnb-gcap-bar, .pnb-gl-ptotal')", "el.closest('thead, #pnbGroupList, .pnb-gl-ptotal')", ['UH-still-more'], ['textuhstackcap']),
    ('uh-totalbtn', J, "el.closest('thead, #pnbGroupList, .pnb-gcap-bar, .pnb-gl-ptotal')", "el.closest('thead, #pnbGroupList, .pnb-gcap-bar')", ['UH-still-total'], ['textuhlistnest']),
    ('uh-cards', J, "(el.closest('#pnbCardsHost') || el.closest('#groupedResultsContainer, #results-wrapper'))", "el.closest('#groupedResultsContainer, #results-wrapper')", ['UH-cards-up', 'UH-cards-boxes'], ['textcardsuhflat']),
    # what is pinned itself: a pivot's row label, the text of a row taller than the view
    ('uh-pinstay', J, "if (pin && seen(b.top + 1) && seen(b.bottom - 1)) return;", "(function (p) { if (p) " + ROOM + " })(pin);", ['UH-still-label', 'UH-still-pinned'], ['textuhpivot', 'textuhstackpin']),
    ('uh-pinnever', J, "if (pin && seen(b.top + 1) && seen(b.bottom - 1)) return;", "if (pin) return;", ['UH-pivot-up', 'UH-pivot-near'], ['textuhpivot']),
    ('uh-pinhalf', J, "if (pin && seen(b.top + 1) && seen(b.bottom - 1)) return;", "if (pin && seen(b.bottom - 1)) return;", ['UH-pivot-half'], ['textuhpivot']),
    ('uh-pinlabel', J, "el.closest('.pivot-row-sticky-text, .pnb-stick-cell')", "(function (p) { if (p) " + ROOM + " return el.closest('.pnb-stick-cell'); })(el.closest('.pivot-row-sticky-text'))", ['UH-still-label'], ['textuhpivot']),
    ('uh-pintext', J, "el.closest('.pivot-row-sticky-text, .pnb-stick-cell')", "(function (p) { if (p) " + ROOM + " return el.closest('.pivot-row-sticky-text'); })(el.closest('.pnb-stick-cell'))", ['UH-still-pinned'], ['textuhstackpin']),
    ('uh-pinrow', J, "var row = pin ? null : el.closest('tr')", "var row = el.closest('tr')", ['UH-pivot-near'], ['textuhpivot']),
    # ---- how much of it is shown ----
    ('uh-row', J, "whole ? Math.max(b.top - q.top, 2) : 8,", "8,", ['UH-flat-row'], ['textuhflat']),
    ('uh-tallrow', J, "whole = !!q && q.height <= 90;", "whole = !!q;", ['UH-tall-place'], ['textuhtall']),
    ('uh-top', J, "Math.min(er.bottom + below - end, er.top - above - start)", "er.bottom + below - end", ['UH-tall-top'], ['textuhtall']),
    ('uh-topcard', J, "Math.min(r.bottom + below - vr.bottom, r.top - above - edge)", "r.bottom + below - vr.bottom", ['UH-cards-tall'], ['textcardsuhflat']),
    # ---- what lies over the rows ----
    ('uh-flatbox', J, "rowBox(el.parentElement) || el.closest('#results-wrapper')", "rowBox(el.parentElement)", ['UH-flat-up', 'UH-flat-row', 'UH-flat-text', 'UH-flat-tab'], ['textuhflat']),
    ('uh-head', J, "headH = th ? th.getBoundingClientRect().height : ", "headH = th ? 0 : ", ['UH-flat-up', 'UH-flat-row', 'UH-flat-text', 'UH-flat-tab'], ['textuhflat']),
    ('uh-edges', J, "var vr = pageScroller ? pageEdges() : ", "var vr = pageScroller ? { top: 0, bottom: window.innerHeight } : ", ['UH-stack-up', 'UH-stack-down', 'UH-stack-tab'], ['textuhstack']),
    ('uh-moved', J, "var vr = pageScroller ? pageEdges() : ", "var vr = pageScroller ? { top: 0, bottom: window.innerHeight } : ", ['UH-moved'], ['textuhmoved']),
    ('uh-total', J, "if (gs && gs.bottom !== 'auto' && gs.visibility !== 'hidden') bottom -= tall(gt);", "", ['UH-stack-down'], ['textuhstack']),
    ('uh-listtotal', J, "if (gs && gs.bottom !== 'auto' && gs.visibility !== 'hidden')", "if (gs && gs.visibility !== 'hidden')", ['UH-list-page'], ['textuhlist']),
    ('uh-lanetotal', J, "if (gs && gs.bottom !== 'auto' && gs.visibility !== 'hidden')", "if (gs && gs.bottom !== 'auto')", ['UH-board'], ['textcardsuhboard']),
    ('uh-more', J, "(more ? more.offsetHeight : 0)", "0", ['UH-more-down'], ['textuhstackcap']),
    ('uh-status', J, "bottom: bottom - tall(document.getElementById('pnbStatusBar'))", "bottom: bottom", ['UH-stack-down'], ['textuhstack']),
    ('uh-dock', J, "['reportHeaderContainer', 'snapAnalysisDock', 'resultsHeader'].forEach(function (id) {", "['reportHeaderContainer', 'resultsHeader'].forEach(function (id) {", ['UH-phone-up'], ['textuhstackphone']),
    ('uh-phone', J, "if (!free || id === 'snapAnalysisDock') top += tall(document.getElementById(id));", "top += tall(document.getElementById(id));", ['UH-phone-place'], ['textuhstackphone']),
    ('uh-parked', J, "if (!free || id === 'snapAnalysisDock') top += tall(document.getElementById(id));", "var x = document.getElementById(id); if (tall(x)) top = Math.max(top, x.getBoundingClientRect().bottom);", ['UH-stacklate'], ['textuhstacklate']),
    ('uh-own', J, "if (own && own.parentElement) el = own.parentElement;", "", ['UH-bands-place'], ['textuhbands']),
    ('uh-bands', J, "edge = vr.top + stickyCover(el, (headH && box.parentNode.classList.contains('group-leaf')) ? headH : 0);", "edge = vr.top;", ['UH-stack-up', 'UH-stack-tab'], ['textuhstack']),
    ('uh-leaf', J, "stickyCover(el, (headH && box.parentNode.classList.contains('group-leaf')) ? headH : 0)", "stickyCover(el, 0)", ['UH-stack-up', 'UH-stack-tab'], ['textuhstack']),
    ('uh-firstband', J, "headH ? at[d + 1] + headH : 0", "headH ? at[d] + hd.getBoundingClientRect().height + headH : 0", ['UH-wrap-up'], ['textuhstackwrap']),
    ('uh-ownband', J, "Math.max(h, at[d] + hd.getBoundingClientRect().height, ", "Math.max(h, ", ['UH-wrap-tab'], ['textuhstackwrap']),
    ('uh-level', J, "d = Math.min(parseInt(w.getAttribute('data-group-depth'), 10) || 0, 2);", "d = 0;", ['UH-nest-up'], ['textuhstacknest']),
    # ---- (2026-12-27, tallfocus) a row taller than the view: its cells' content is moved into a box that is pinned, and the focus goes along ----
    ('uh-keep', J, KEEP, "held = false;", ['UH-keep-down', 'UH-keep-up', 'UH-keep-tab'], ['textuhkeep']),
    ('uh-keepgroup', J, KEEP, "held = false;", ['UH-keep-stackdown', 'UH-keep-stackup', 'UH-keep-mark', 'UH-keep-card'], ['textuhstackkeep']),
    ('uh-keeplist', J, KEEP, "held = false;", ['UH-keep-list'], ['textuhlistkeep']),
    ('uh-keepcell', J, "held = !!a && a !== td && td.contains(a)", "held = !!a && td.contains(a)", ['UH-keep-oldcell'], ['textuhkeepold']),
    ('uh-keepin', J, KEEP, "held = !!a && a !== td && td.contains(a);", ['UH-keep-beside'], ['textuhkeepfield']),
    ('uh-keepold', J, STAY + "\n        var move = held ? 'moveBefore' : 'insertBefore';", STAY.replace('!td.moveBefore || ', '') + "\n        var move = held && td.moveBefore ? 'moveBefore' : 'insertBefore';", ['UH-keep-old'], ['textuhkeepold']),
    ('uh-keeptext', J, "!td.moveBefore || a.isContentEditable || ", "!td.moveBefore || ", ['UH-keep-field'], ['textuhkeepfield']),
    ('uh-keepkinds', J, "a.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(a.tagName))) return;", "a.isContentEditable)) return;", ['UH-keep-field'], ['textuhkeepfield']),
    ('uh-keepbefore', J, "for (k = 0; k < at; k++) d[move](nodes[k], first);", "for (k = 0; k < at; k++) d.insertBefore(nodes[k], first);", ['UH-keep-beside'], ['textuhkeepfield']),
    ('uh-keepafter', J, "for (k = at + 1; k < nodes.length; k++) d[move](nodes[k], null);", "for (k = at + 1; k < nodes.length; k++) d.appendChild(nodes[k]);", ['UH-keep-beside'], ['textuhkeepfield']),
    ('uh-keeporder', J, "d[move](nodes[k], first);", "d[move](nodes[k], null);", ['UH-keep-beside'], ['textuhkeepfield']),
]
