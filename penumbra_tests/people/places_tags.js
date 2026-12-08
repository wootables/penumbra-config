// Tags: find people to tag (people_places.py).
finish(async function () {
    const PP = PenumbraPeople, inp = q('#peopleSearch'), out = q('#searchResults'), hits = function () { return qa('label.hit', out); };
    typeIn(inp, 'doe'); const wait = out.textContent; await sleep(400);
    ok('each match is a box to tick and the helper\'s row, with the Unity ID', !drawn(hits().map(function (l) { return l.lastElementChild; }), ['jdoe', 'jdoe2'], { id: 'uid', use: 'access' }) && same(hits().map(function (l) { const b = l.firstElementChild; return [b.name, b.value, b.getAttribute('aria-label'), l.children.length].join('|'); }), ['jdoe', 'jdoe2'].map(function (u) { return ['emplid[]', '0009' + u, PP.rowLabel(person(u), { id: 'uid', use: 'access' }), 2].join('|'); })), [wait, hits().map(function (l) { return l.outerHTML; })[0]]);
    typeIn(inp, 'zzz'); await sleep(400);
    ok('nobody', out.textContent === 'No one matches.', out.textContent);
    window.__down = true; typeIn(inp, 'doe'); await sleep(400); window.__down = false;
    ok('a search that fails says so', out.textContent === 'Search failed (HTTP 500).', out.textContent);
    window.__lag = 500; typeIn(inp, 'doe'); await sleep(300); window.__lag = 20; typeIn(inp, 'park'); await sleep(900);
    ok('an older answer does not take the newer one\'s place', hits().length === 1 && /Kim Park/.test(hits()[0].textContent), out.textContent);
    window.__ask = []; typeIn(inp, 'd'); await sleep(400);
    ok('one letter asks nothing', out.textContent === 'Type at least two characters.' && window.__ask.length === 0, [out.textContent, window.__ask]);
    window.__lag = 300; typeIn(inp, 'doe'); await sleep(300); typeIn(inp, ''); await sleep(500); window.__lag = 20;
    ok('an answer that comes when the box is empty again shows nobody', window.__ask.length === 1 && out.textContent === 'Type at least two characters.', [out.textContent.slice(0, 80), window.__ask]);
});
