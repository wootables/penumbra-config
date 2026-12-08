// A report's new owner (people_places.py).
finish(async function () {
    const PP = PenumbraPeople;
    let got = null;
    const open = function () { got = null; window.__askOwner('New owner', 'Now: jroe', function (uid, name) { got = [uid, name]; }); return { inp: q('#srOwnerAskInput'), note: function () { return q('.sr-owner-ask-picked').textContent; }, go: q('.sr-owner-ask-ok'), rows: function () { return qa('#srOwnerAsk li.ui-menu-item'); } }; };
    let o = open(); await sleep(50);
    typeIn(o.inp, 'doe'); await sleep(450);
    ok('the suggestions are the helper\'s rows, with the Unity ID', !drawn(o.rows().map(function (l) { return l.firstElementChild; }), ['jdoe', 'jdoe2'], { id: 'uid', use: 'access' }) && o.rows()[0].getAttribute('aria-label') === PP.rowLabel(person('jdoe'), { id: 'uid', use: 'access' }) && !!q('#srOwnerAsk .pnb-people-list'), o.rows().map(function (l) { return l.outerHTML; })[0]);
    press(o.inp, 'ArrowDown'); press(o.inp, 'Enter'); await sleep(50);
    ok('Enter picks: it names the person and lets you go on, it does not go on itself', !!q('#srOwnerAsk') && got === null && o.note() === 'New owner: Jane Doe (jdoe)' && !o.go.disabled && o.inp.value === 'jdoe', [got, q('#srOwnerAsk') && o.note()]);
    typeIn(o.inp, 'jdoex'); ok('typing on takes the pick back', o.go.disabled && o.note() === '', o.note()); await sleep(400);
    typeIn(o.inp, 'gone'); await sleep(450); press(o.inp, 'ArrowDown'); press(o.inp, 'Enter'); await sleep(50);
    ok('an inactive account says so', o.note() === 'New owner: Zed Gone (zed). This account is inactive: they may not be able to sign in.' && !o.go.disabled, o.note());
    press(o.inp, 'Enter'); ok('the next Enter goes on, with the Unity ID', same(got, ['zed', 'Zed Gone']) && !q('#srOwnerAsk'), got);
    o = open(); await sleep(50);
    const onScreen = function () { return o.rows().filter(function (l) { return l.getClientRects().length; }).length; };
    typeIn(o.inp, 'gail'); await sleep(450);
    const gail = onScreen(); typeIn(o.inp, 'vera'); await sleep(450);
    ok('a Unity ID is what it takes: HR may have any address for them, without one they are not offered', gail === 1 && onScreen() === 0 && o.note() === 'Nobody in the directory matches "vera".', [gail, onScreen(), o.note()]);
    window.__down = true; typeIn(o.inp, 'doee'); await sleep(450); window.__down = false;
    ok('a search that fails says that, not "nobody"', o.note() === 'The directory could not be searched just now. Try again in a moment.', o.note());
    typeIn(o.inp, 'doe'); await sleep(450);
    const was = onScreen(); press(o.inp, 'Escape'); await sleep(50);
    const esc = [was, onScreen(), !!q('#srOwnerAsk'), o.inp.value, document.activeElement === o.inp]; press(o.inp, 'Escape');
    ok('Escape over the list closes the list, the next one the box', same(esc, [2, 0, true, 'doe', true]) && !q('#srOwnerAsk') && got === null, [esc, !!q('#srOwnerAsk'), got]);
    window.PenumbraPeople = undefined; o = open(); await sleep(50);   // a page opened before the helper came, with this module loaded since
    ok('without the helper the box opens and says it cannot search', o.note() === 'The people picker is not available on this page.' && o.go.disabled, o.note());
    window.PenumbraPeople = PP;
});
