// The campus directory, stubbed: what get_email_recipients.php answers, for $.ajax and for fetch. Run before penumbra_people.js.
//   __DIR     the people; __ask: every request, { term } or { who: [...] }; __down: it fails (true: 500, or a status); __lag: ms to answer (20)
//   __mute    true: no answer at all
(function () {
    const P = function (uid, first, last, o) {
        return Object.assign({ value: uid + '@ncsu.edu', name: (first + ' ' + last).trim(), fname: first, lname: last, username: uid, dept: 'Physics', title: 'Professor', active: 1, kind: 'person', ouc: '140501', empl_id: '0009' + uid }, o || {});
    };
    window.__P = P;
    window.__DIR = [
        P('jdoe', 'Jane', 'Doe', { dept: 'Office of Research & Innovation', title: 'Research Analyst <b>II</b>', ouc: '060401' }),
        P('jdoe2', 'Janet', 'Doe', { dept: '', title: '', ouc: '060501' }),
        P('kpark', 'Kim', 'Park', { dept: 'Statistics', title: 'Analyst' }),
        P('zed', 'Zed', 'Gone', { active: 0, dept: 'History', title: 'Lecturer' }),
        P('cals_preaward', 'CALS', 'Preaward', { kind: 'group', dept: 'CALS', title: '' }),
        P('box1', 'Help', 'Desk', { kind: 'mailbox', dept: 'OIT', title: '' }),
        P('bot', 'Sync', 'Robot', { kind: 'service', dept: '', title: '', ouc: '' }),
        P('noname', '', '', { dept: 'Music', title: '' }),
        P('poconno', 'Pat', "O'Connor"),
        P('guest', 'Gail', 'Guest', { value: 'gail@partner.org', dept: 'Partner', title: '' }),
        P('qquill', 'Quentin', 'Quill', { value: 'quentin_quill@ncsu.edu' }),   // HR has an alias
        P('oxeno', 'Olga', 'Xeno', { value: 'olga@home.net', active: 0 }),
        P('', 'Vera', 'Nouid', { value: 'vera@home.net', active: 0 })   // no Unity ID: the endpoint gives none
    ];
    window.__ask = [];
    const byName = function (term) {   // every word begins or is in a name, or begins the Unity ID
        const words = String(term || '').toLowerCase().split(/\s+/).filter(Boolean);
        return window.__DIR.filter(function (p) { return words.every(function (w) { return (p.fname + ' ' + p.lname).toLowerCase().indexOf(w) > -1 || p.username.indexOf(w) === 0; }); }).slice(0, 15);
    };
    const byWho = function (who) {
        const ids = String(who).toLowerCase().split(',').map(function (w) { w = w.trim(); return /@ncsu\.edu$/.test(w) ? w.slice(0, -9).split('+')[0] : w; }).slice(0, 200);
        return window.__DIR.filter(function (p) { return ids.indexOf(p.username) > -1 || ids.indexOf(p.value) > -1 || ids.indexOf(p.value.replace(/@ncsu\.edu$/, '')) > -1; });
    };
    const copy = function (x) { return JSON.parse(JSON.stringify(x)); };
    window.__answer = function (method, data) {
        if (method === 'POST') { window.__ask.push({ who: String(data.who).split(',') }); return copy({ ok: window.__notRead ? false : true, people: window.__notRead ? [] : byWho(data.who) }); }
        window.__ask.push({ term: data.term });
        return copy(byName(data.term));
    };
    if (window.__JQ) {
        $.ajax = function (o) {
            if (!/get_email_recipients\.php/.test(String(o.url))) {   // __info: what get_ouc_info.php answers
                window.__other = (window.__other || []).concat([[o.url, o.data]]);
                const later = { done: function (f) { if (window.__info) { setTimeout(function () { f(window.__info); }, 20); } return later; }, fail: function () { return later; } };
                return later;
            }
            const rows = window.__answer(o.type || 'GET', o.data || {}), muted = window.__mute, down = window.__down;
            if (muted) { return {}; }
            setTimeout(function () {
                if (down) { if (o.error) { o.error({ status: down === true ? 500 : down }, 'error'); } return; }
                if (o.success) { o.success(rows); }
                $(document).trigger('ajaxSuccess', [{}, { url: o.url }, rows]);
            }, window.__lag || 20);
            return {};
        };
    }
    window.fetch = function (url, o) {
        const u = new URL(url, 'https://x.test/'), data = {};
        new URLSearchParams(o && o.method === 'POST' ? o.body : u.search).forEach(function (v, k) { data[k] = v; });
        window.__fetched = (window.__fetched || []).concat([{ url: String(url), method: (o && o.method) || 'GET', type: o && o.headers && o.headers['Content-Type'] }]);
        const rows = window.__answer((o && o.method) || 'GET', data), muted = window.__mute, down = window.__down;
        return new Promise(function (done) {
            if (muted) { return; }
            setTimeout(function () { done({ ok: !down, status: down ? 500 : 200, json: function () { return Promise.resolve(rows); } }); }, window.__lag || 20);
        });
    };
})();
