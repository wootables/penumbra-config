// fhealth page check: health.php's FILE STORAGE CHARTS script over the card pnb_fh_card draws (client_fh.py builds the page:
// a 504 px card in the hub's grid, as on a 1364 px window).
(function () {
    var out = [], pass = 0, fail = 0;
    function ok(name, cond, detail) { if (cond) { pass++; out.push('PASS ' + name); } else { fail++; out.push('FAIL ' + name + (detail !== undefined ? ' ' + detail : '')); } }
    function card() { return document.getElementById('pnbCardFiles'); }
    function open() { card().setAttribute('data-open', '1'); }
    function svgs() { return card().querySelectorAll('svg.pnb-fh-svg'); }
    function P(svg) { return JSON.parse(svg.getAttribute('data-pts')); }
    function at(svg, i) { var r = svg.getBoundingClientRect(), vb = svg.viewBox.baseVal, p = P(svg)[i]; return { x: r.left + p[0] * r.width / vb.width, y: r.top + p[1] * r.height / vb.height }; }
    function move(el, x, y) { el.dispatchEvent(new MouseEvent('mousemove', { bubbles: true, clientX: x, clientY: y })); }
    function leave(el, to) { el.dispatchEvent(new MouseEvent('mouseout', { bubbles: true, relatedTarget: to || document.body })); }
    function key(el, k) { var e = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true }); el.dispatchEvent(e); return e.defaultPrevented; }
    function wrap(svg) { return svg.closest('.pnb-fh-chart'); }
    function tip(svg) { var t = wrap(svg).querySelector('.pnb-fh-tip'); return { shown: getComputedStyle(t).display !== 'none', title: t.firstChild.textContent, text: t.lastChild.textContent, el: t }; }
    function say(svg) { return wrap(svg).querySelector('.pnb-fh-say').textContent; }
    function hov(svg) { return wrap(svg).classList.contains('hov'); }
    function focusOn(el) { el.focus(); if (document.activeElement !== el || !hov(el)) el.dispatchEvent(new FocusEvent('focusin', { bubbles: true })); }
    function blurOff(el) { el.blur(); el.dispatchEvent(new FocusEvent('focusout', { bubbles: true })); }
    try {
        open();
        var s = svgs();
        ok('C-two-charts', s.length === 2 && s[0].classList.contains('pnb-fh-line') && s[1].classList.contains('pnb-fh-cols'), s.length);
        var L = s[0], C = s[1], pl = P(L), pc = P(C), n = pl.length, nc = pc.length;
        ok('C-points', n === N1 && nc === 6, n + ' ' + nc);
        ok('C-drawn', L.getBoundingClientRect().width > 300 && C.getBoundingClientRect().width > 300, L.getBoundingClientRect().width + ' ' + C.getBoundingClientRect().width);
        ok('C-at-rest', !tip(L).shown && !tip(C).shown && getComputedStyle(L.querySelector('.pnb-fh-x')).visibility === 'hidden' && getComputedStyle(L.querySelector('.pnb-fh-hd')).visibility === 'hidden'
            && say(L) === '' && say(C) === '');
        // no motion: the app's own rule sets 0.001 ms, which is at once
        var tdT = getComputedStyle(tip(L).el), tdX = getComputedStyle(L.querySelector('.pnb-fh-x'));
        ok('C-no-motion', parseFloat(tdT.transitionDuration) <= 0.001 && parseFloat(tdX.transitionDuration) <= 0.001 && tdT.animationName === 'none',
            [tdT.transitionProperty, tdT.transitionDuration, tdX.transitionProperty, tdX.transitionDuration, tdT.animationName].join(' | '));
        // a chart never picked: the focus starts on the newest point (a month here), and says it
        focusOn(C);
        ok('C-focus-fresh-newest', document.activeElement === C && hov(C) && tip(C).title === pc[nc - 1][2] && say(C) === pc[nc - 1][2] + ': ' + pc[nc - 1][3], JSON.stringify([tip(C).title, say(C)]));
        blurOff(C); ok('C-focus-fresh-blur', !hov(C));
        // the pointer over a night: its figures, the crosshair and the dot on it - and the live line keeps quiet
        var a = at(L, 7); move(L, a.x + 1, a.y);
        var t = tip(L);
        ok('C-line-hover', t.shown && t.title === pl[7][2] && t.text === pl[7][3] && hov(L), JSON.stringify([t.shown, t.title, t.text]));
        ok('C-hover-quiet', say(L) === '', say(L));
        ok('C-crosshair', +L.querySelector('.pnb-fh-x').getAttribute('x1') === pl[7][0] && +L.querySelector('.pnb-fh-hd').getAttribute('cx') === pl[7][0]
            && +L.querySelector('.pnb-fh-hd').getAttribute('cy') === pl[7][1] && getComputedStyle(L.querySelector('.pnb-fh-x')).visibility === 'visible');
        var tr = t.el.getBoundingClientRect();
        ok('C-tip-above', Math.abs((tr.left + tr.right) / 2 - a.x) < 2 && Math.abs(tr.bottom - (a.y - 10)) < 3, JSON.stringify([tr.left, tr.right, tr.bottom, a.x, a.y]));   // 10 px over the point
        var a6 = at(L, 6), a7 = at(L, 7);
        move(L, a6.x + (a7.x - a6.x) * 0.3, a6.y); ok('C-nearest', tip(L).title === pl[6][2], tip(L).title);
        move(L, a6.x + (a7.x - a6.x) * 0.7, a6.y); ok('C-nearest-2', tip(L).title === pl[7][2], tip(L).title);
        var aR = at(L, n - 4), aR2 = at(L, n - 3);   // near the right, where a pixel / unit mix-up adds up
        move(L, aR.x + (aR2.x - aR.x) * 0.3, aR.y); ok('C-nearest-right', tip(L).title === pl[n - 4][2], tip(L).title + ' / ' + pl[n - 4][2]);
        move(L, aR.x + (aR2.x - aR.x) * 0.7, aR.y); ok('C-nearest-right-2', tip(L).title === pl[n - 3][2], tip(L).title + ' / ' + pl[n - 3][2]);
        var r = L.getBoundingClientRect();
        tip(L).el.style.minWidth = '240px';   // a wide tip (a long figure, a narrow chart): at either end it must still sit inside the chart
        move(L, r.left + 1, r.top + 10); ok('C-left-end', tip(L).title === pl[0][2], tip(L).title);
        var wr = wrap(L).getBoundingClientRect();
        tr = tip(L).el.getBoundingClientRect();
        ok('C-tip-inside-left', tr.left >= wr.left - 1 && tr.right <= wr.right + 1 && tr.width >= 240, JSON.stringify([tr.left, tr.right, wr.left, wr.right]));
        move(L, r.right - 1, r.top + 10); ok('C-right-end', tip(L).title === pl[n - 1][2], tip(L).title);
        tr = tip(L).el.getBoundingClientRect();
        ok('C-tip-inside', tr.left >= wr.left - 1 && tr.right <= wr.right + 1 && tr.width >= 240, JSON.stringify([tr.left, tr.right, wr.left, wr.right]));
        tip(L).el.style.minWidth = '';
        leave(L.querySelector('.pnb-fh-ln'), L); ok('C-out-inside-keeps', hov(L));
        leave(L, document.body); ok('C-out-hides', !hov(L) && !tip(L).shown);
        // a chart picked by the pointer: the focus goes on from that point
        move(L, a.x + 1, a.y); leave(L, document.body);
        focusOn(L);
        ok('C-focus-goes-on', tip(L).shown && tip(L).title === pl[7][2] && say(L) === pl[7][2] + ': ' + pl[7][3], JSON.stringify([tip(L).title, say(L)]));
        leave(L, document.body); ok('C-focus-keeps-on-mouseout', hov(L) && document.activeElement === L, String(document.activeElement === L));
        // the keys, each step said
        key(L, 'End'); ok('C-key-end', tip(L).title === pl[n - 1][2] && say(L) === pl[n - 1][2] + ': ' + pl[n - 1][3]);
        var pd = key(L, 'ArrowLeft');
        ok('C-key-left', pd && tip(L).title === pl[n - 2][2] && say(L) === pl[n - 2][2] + ': ' + pl[n - 2][3], say(L));
        key(L, 'ArrowDown'); ok('C-key-down', tip(L).title === pl[n - 3][2]);
        key(L, 'ArrowUp'); ok('C-key-up', tip(L).title === pl[n - 2][2]);
        key(L, 'ArrowRight'); ok('C-key-right', tip(L).title === pl[n - 1][2]);
        key(L, 'Home'); ok('C-key-home', tip(L).title === pl[0][2] && say(L) === pl[0][2] + ': ' + pl[0][3]);
        key(L, 'ArrowLeft'); ok('C-key-floor', tip(L).title === pl[0][2]);
        key(L, 'End'); key(L, 'ArrowRight'); ok('C-key-ceiling', tip(L).title === pl[n - 1][2]);
        ok('C-key-other', !key(L, 'x') && !key(L, 'Tab') && !key(L, 'Enter') && tip(L).title === pl[n - 1][2]);
        key(L, 'Escape'); ok('C-key-escape', !hov(L));
        key(L, 'ArrowLeft'); ok('C-key-after-escape', hov(L) && tip(L).title === pl[n - 2][2]);
        blurOff(L); ok('C-blur-hides', !hov(L));
        ok('C-keys-elsewhere', !key(document.body, 'ArrowLeft') && !hov(L));
        // the columns: the month's own bar, the rest dimmed; a month with none; Escape puts the bar back too
        var nb = C.querySelectorAll('.pnb-fh-bar').length;
        ok('C-bars', nb === 4, nb);
        var ac = at(C, 5); move(C, ac.x, ac.y + 5);
        var on = C.querySelectorAll('.pnb-fh-bar.on');
        ok('C-bar-hover', on.length === 1 && on[0].getAttribute('data-i') === '5' && tip(C).title === pc[5][2] && tip(C).text === pc[5][3]
            && getComputedStyle(on[0]).fillOpacity === '1' && getComputedStyle(C.querySelector('.pnb-fh-bar:not(.on)')).fillOpacity === '0.45', JSON.stringify([tip(C).title, tip(C).text]));
        var ae = at(C, 1); move(C, ae.x, ae.y - 5);
        ok('C-empty-month', tip(C).text === 'nothing added' && tip(C).title === pc[1][2] && C.querySelectorAll('.pnb-fh-bar.on').length === 0, tip(C).text);
        move(C, ac.x, ac.y + 5); leave(C, document.body); ok('C-bars-off', C.querySelectorAll('.pnb-fh-bar.on').length === 0 && !hov(C));
        focusOn(C); key(C, 'End'); key(C, 'Escape'); ok('C-bars-off-escape', C.querySelectorAll('.pnb-fh-bar.on').length === 0 && !hov(C)); blurOff(C);
        move(document.body, 10, 10); ok('C-elsewhere', !hov(L) && !hov(C));
        // the table views
        var dt = card().querySelectorAll('details.pnb-fh-table');
        ok('C-tables', dt.length === 2 && dt[0].querySelectorAll('tbody tr').length === N1 && dt[1].querySelectorAll('tbody tr').length === 6 && !dt[0].open, dt.length);
        // (fsweep) the small tables' headings are quiet: not the report table's bar, in no theme - which a table elsewhere keeps
        dt[0].open = true;
        var th = dt[0].querySelector('thead th'), cls = document.body.className, bad = [], barred = 0;
        var other = document.createElement('table'); other.innerHTML = '<thead><tr><th>A</th></tr></thead>'; document.body.appendChild(other);
        [''].concat(THEMES).forEach(function (t) {
            document.body.className = cls + ' ' + t;
            var s1 = getComputedStyle(th), muted, probe = document.createElement('span');
            probe.style.color = 'var(--text-muted)'; th.parentNode.parentNode.parentNode.parentNode.appendChild(probe); muted = getComputedStyle(probe).color; probe.remove();
            if (s1.backgroundImage !== 'none' || s1.backgroundColor !== 'rgba(0, 0, 0, 0)' || s1.color !== muted || s1.textShadow !== 'none' || s1.boxShadow !== 'none' || s1.cursor !== 'default') {
                bad.push([t, s1.backgroundImage.slice(0, 40), s1.backgroundColor, s1.color, muted, s1.textShadow, s1.cursor].join(' '));
            }
            if (getComputedStyle(other.querySelector('th')).backgroundImage !== 'none') barred++;
        });
        document.body.className = cls; other.remove(); dt[0].open = false;
        ok('FS-C-table-headings', !bad.length && THEMES.length > 20 && barred > THEMES.length / 2, bad.length + ' of ' + (THEMES.length + 1) + '; a table elsewhere has its bar in ' + barred + ': ' + bad.slice(0, 3).join(' | '));
        // the colours: the theme's brand ink for the marks, the text inks for the words, the surface for the end dot's ring
        ok('C-colours', getComputedStyle(L.querySelector('.pnb-fh-ln')).stroke === 'rgb(153, 0, 0)' && getComputedStyle(C.querySelector('.pnb-fh-bar')).fill === 'rgb(153, 0, 0)'
            && getComputedStyle(L.querySelector('.pnb-fh-ax')).fill === 'rgb(102, 102, 102)' && getComputedStyle(L.querySelector('.pnb-fh-val')).fill === 'rgb(34, 34, 34)'
            && getComputedStyle(L.querySelector('.pnb-fh-dot')).stroke === 'rgb(255, 255, 255)' && getComputedStyle(L.querySelector('.pnb-fh-ln')).strokeWidth === '2px',
            [getComputedStyle(L.querySelector('.pnb-fh-ln')).stroke, getComputedStyle(L.querySelector('.pnb-fh-ax')).fill].join(' '));
        // the rows: the biggest first five, the rest behind "show 2 more"; two lines each; a deleted report unlinked; a long title cut, not wrapped
        var rows = card().querySelectorAll('.pnb-rows-fh > .pnb-row'), more = card().querySelectorAll('.pnb-rows-fh .pnb-rows-more .pnb-row');
        ok('C-rows', rows.length === 5 && more.length === 2 && getComputedStyle(card().querySelector('.pnb-rows-more')).display === 'none', rows.length + ' ' + more.length);
        var p0 = rows[0].querySelector('.p'), c0 = rows[0].querySelector('.c'), rr0 = rows[0].getBoundingClientRect(), d0 = rows[0].querySelector('.d');
        ok('C-row-lines', p0.textContent === '4 files, including 1 earlier version (40 MB)' && rows[1].querySelector('.p').textContent === '3 files, including 1 in Deleted files (293 KB)'
            && rows[3].querySelector('.p').textContent === '1 file' && c0.textContent === '70.3 MB'
            && p0.getBoundingClientRect().top >= d0.getBoundingClientRect().bottom - 1 && rr0.right - c0.getBoundingClientRect().right < 12 && d0.getBoundingClientRect().width > 300
            && p0.getBoundingClientRect().right >= c0.getBoundingClientRect().right - 1 && getComputedStyle(p0).fontSize === '11.5px',   // the second line: the whole width, under the size too
            JSON.stringify([p0.textContent, c0.textContent, rr0.right - c0.getBoundingClientRect().right, d0.getBoundingClientRect().width,
                p0.getBoundingClientRect().right, c0.getBoundingClientRect().right, getComputedStyle(p0).fontSize]));
        var gone = rows[3].querySelector('.d');
        ok('C-row-gone', !gone.querySelector('a') && /a deleted report \(number 301\)/.test(gone.textContent), gone.textContent);
        var lng = rows[4].querySelector('.d'), ls = getComputedStyle(lng);
        ok('C-row-long-title', ls.whiteSpace === 'nowrap' && ls.textOverflow === 'ellipsis' && ls.overflow === 'hidden' && lng.getBoundingClientRect().height < 24,
            [ls.whiteSpace, ls.textOverflow, ls.overflow, lng.getBoundingClientRect().height].join(' '));
        ok('C-row-escaped', rows[2].querySelector('a').textContent === 'Internal college matters <dev> & co', rows[2].querySelector('a').textContent);
        // the layout: stacked in the hub's column, side by side in a wide card, at most 560 px a chart; text near 1:1
        var cw = card().querySelectorAll('.pnb-fh-chart'), g = document.getElementById('fhGrid');
        var r0 = cw[0].getBoundingClientRect(), r1 = cw[1].getBoundingClientRect(), sc = L.getBoundingClientRect().width / L.viewBox.baseVal.width;
        ok('C-stacked', r1.top >= r0.bottom && Math.abs(r0.left - r1.left) < 1 && r0.width > 440 && r0.width <= 560 && Math.abs(r0.width - r1.width) < 1, JSON.stringify([r0.top, r0.bottom, r1.top, r0.width, r1.width]));
        ok('C-text-near-1to1', 11 * sc >= 10 && 11 * sc <= 13, sc);
        g.style.gridTemplateColumns = '860px';   // too narrow for two: each alone on its line, held at 560
        r0 = cw[0].getBoundingClientRect(); r1 = cw[1].getBoundingClientRect();
        ok('C-capped', r1.top >= r0.bottom && Math.abs(r0.width - 560) < 1 && Math.abs(r1.width - 560) < 1, JSON.stringify([r0.width, r1.width]));
        g.style.gridTemplateColumns = '1100px';
        r0 = cw[0].getBoundingClientRect(); r1 = cw[1].getBoundingClientRect();
        ok('C-side-by-side', Math.abs(r0.top - r1.top) < 1 && r1.left > r0.right && r0.width <= 560 && r1.width <= 560 && r0.width > 440, JSON.stringify([r0.top, r1.top, r0.width, r1.width]));
        g.style.gridTemplateColumns = '504px';
        // a refresh swaps the card (innerHTML: no script runs) - the one handler draws the new nights
        document.getElementById('pnbHubLeft').innerHTML = CARD2; open();
        var L2 = svgs()[0], pl2 = P(L2);
        var b = at(L2, 3); move(L2, b.x, b.y);
        ok('C-after-swap', pl2.length === N2 && tip(L2).shown && tip(L2).title === pl2[3][2] && tip(L2).text === pl2[3][3], JSON.stringify([pl2.length, tip(L2).title]));
        leave(L2, document.body);
    } catch (e) { ok('C-threw', false, String(e && e.stack || e)); }
    document.getElementById('out').textContent = out.join('\n') + '\nTOTAL pass=' + pass + ' fail=' + fail;
})();
