# Dashboards (2026-12-08, linkfix3 #12): the answers in a dashboard's address. dashboard.php's page with the REAL penumbra_dashboard.js and
# penumbra_tiles.js; its server is stubbed here: the rows of the reports, filtered by their questions as ?json=1 would (a name nobody asked for is
# refused unless the page says it came from the address), and a kiosk hop. What the reports ask for comes from the app's own penumbraDashAsks.
import base64, html, json, os, urllib.parse
N = 3     # new in this round
FILES = {'css': ('main.css', 'penumbra_people.css', 'penumbra_tiles.css', 'penumbra_dashboard.css'),
         'js': ('jquery-3.7.1.min.js', 'chart-4.5.1.min.js', 'penumbra_keys.js', 'penumbra_people.js', 'penumbra_a11y.js', 'purify.min.js', 'penumbra_tiles.js', 'penumbra_dashboard.js')}
AW = [{'COLLEGE': c, 'AMOUNT': str(a), 'FY': fy} for fy, k in (('2025', 1), ('2026', 10)) for c, a in (('Engineering', 13 * k), ('Sciences', 20 * k), ('Design', 200 * k))]
# asks: name -> (column, default, settings of its tag). 2025 sums to 233, 2026 to 2330
FYQ = {'fy': ('FY', '2025', 'type=text')}
REPORTS = {
    'awards': {'rows': AW, 'asks': FYQ},
    'year': {'rows': AW, 'asks': {'fiscal_year': ('FY', '2025', 'type=text')}},
    'units': {'rows': AW, 'asks': {'fy': ('FY', '2025', 'type=text'), 'colleges': ('COLLEGE', None, 'type=multi-select')}},
    'plain': {'rows': AW, 'asks': {}},
    'coded': {'rows': AW, 'asks': {}, 'code': 'alert(x) [PROMPT; name=person; type=text] <b>data(dept)</b>'},
    'closed': {'rows': AW, 'asks': FYQ, 'auth': 'adminonly'},
    'college': {'rows': [{'COLLEGE': 'College of Engineering', 'AMOUNT': '7'}, {'COLLEGE': 'College of Design', 'AMOUNT': '9'}], 'asks': {'COLLEGE': ('COLLEGE', None, 'type=text')}},
}
def stat(i, rep, **k): return dict({'id': i, 'type': 'stat', 'report': rep, 'label': 'Total of ' + i, 'agg': 'sum', 'column': 'AMOUNT', 'format': 'number', 'w': 4, 'h': 1, 'source': 'live'}, **k)
def frame(i, rep, **k): return dict({'id': i, 'type': 'embed', 'report': rep, 'label': 'Report ' + i, 'show': 'both', 'w': 12, 'h': 6}, **k)
NOTE = {'id': 'n1', 'type': 'note', 'label': 'About', 'text': 'A note', 'w': 4, 'h': 1}
CASES, ORDER = {}, []
def case(name, qs, steps, tiles, title='Awards', more=None, fast=False, **k):      # fast: a display that goes round turns when the test says so (TURN), not by the clock
    assert name not in CASES, name
    ORDER.append(name)
    state = dict({'version': 1, 'theme': 'theme-default', 'refreshSeconds': 0, 'tiles': tiles}, **k)
    CASES[name] = {'qs': 'id=dash-a&' + qs if qs else 'id=dash-a', 'steps': steps, 'cfg': {}, 'fast': fast, 'dash': dict({'dash-a': {'title': title, 'state': state}}, **(more or {}))}

# One turn of the display: its timer runs, and may do its work once for each __turn(), which comes back when the next dashboard shows.
# (2026-12-28, faultfix3) By the clock, however slow, a busy PC was on the next dashboard before a check had read this one
TURN = r'''<script>(function () { var si = window.setInterval, left = 0, z = function (n) { return new Promise(function (r) { setTimeout(r, n); }); };
  window.setInterval = function (f, ms) { return ms < 15000 ? si.apply(window, arguments) : si.call(window, function () { if (left > 0) { left--; f(); } }, ms / 100); };
  window.__turn = async function () { var was = location.search, t = Date.now(); left = 1;
    while (location.search === was && Date.now() - t < 25000) await z(50);
    do { await z(300); } while (!(%s) && Date.now() - t < 25000); }; })();</script>'''
def asks_of(app, php, here, tiles):
    # a report's SQL as its maker would write it: one condition a question
    def sql(a): return 'select * from t where 1=1' + ''.join(' and %s = [PROMPT; name=%s; %s%s]' % (c, n, how, '' if d is None else '; default=' + d) for n, (c, d, how) in a.items())
    c = {'tiles': tiles, 'reports': {k: {'state': {'query': sql(v['asks']), 'reportSnippet': v.get('code', '')}, 'auth': v.get('auth', 'public')} for k, v in REPORTS.items()}}
    return json.loads(php(os.path.join(here, 'test_links.php'), app, '--asks', base64.b64encode(json.dumps(c).encode()).decode()))
def page(name, qs, head, asks):
    d = CASES[name]['dash']; sid = dict(urllib.parse.parse_qsl(qs)).get('id', ''); d = d.get(sid)
    v = {'currentUserKey': 'tester', 'isAdmin': False, 'canCreate': False, 'reportGrantPatterns': [], 'tagVocabulary': [], 'tagGrants': [], 'tagsReady': False, 'shortId': sid, 'found': True, 'canEdit': False, 'noadm': False,
         'shibboleth': {'name': 'Ada', 'lname': 'Lovelace'}, 'meta': {'short_id': sid, 'title': d['title'], 'owner_id': 'owner', 'authorized': 'public', 'updated_at': '', 'version': '1', 'tags': []},
         'state': d['state'], 'asks': asks, 'builderAssets': {'css': [], 'js': []}, 'themes': [{'id': 'theme-default', 'label': 'Default Light', 'isDark': False, 'modern': False}], 'themeAliases': {}}
    return ('<!DOCTYPE html><html lang="en"><head>' + head + '<meta charset="UTF-8"><title>' + html.escape(d['title']) + '</title>' + ''.join('<link rel="stylesheet" href="%s">' % f for f in FILES['css'])
            + (TURN % READY if CASES[name].get('fast') else '')
            + '<script>window.__err = []; window.onerror = function (m, s, l) { window.__err.push(m + " @" + String(s).split("/").pop() + ":" + l); };</script>'
            + ''.join('<script src="%s"></script>' % f for f in FILES['js'][:2]) + '<script>const penumbra_dash_vars = ' + json.dumps(v).replace('</', '<\\/') + ';</script></head>'
            + '<body class="pnb-dash theme-default" data-theme="theme-default"><div id="dashApp" class="dash-app"><header class="dash-head" id="dashHead"><div class="dash-head-title" id="dashHeadTitle"></div>'
            + '<div class="dash-head-actions" id="dashHeadActions"></div></header><main id="dashMain" class="dash-main" tabindex="-1"><div class="dash-loading" id="dashBootNote">Loading&hellip;</div></main></div>'
            + ''.join('<script src="%s"></script>' % f for f in FILES['js'][2:]) + '</body></html>')
def rows(p):      # ?json=1 -> (status, answer)
    rep = REPORTS.get(p.get('id', ''))
    if rep is None or rep.get('auth'): return 403, {'error': 'You do not have access to this report.'}
    own = {'id', 'json', 'limit', 'search', 'dsearch', 'via', 'pnbdash'}
    odd = [k for k in p if k not in own and k not in rep['asks'] and k not in p.get('pnbdash', '').split(',')]
    if odd: return 400, {'error': 'Unknown parameter ' + odd[0], 'error_code': 'unknown_parameter'}
    out = rep['rows']
    for n, (col, dflt, how) in rep['asks'].items():
        v = p.get(n, dflt)
        if v is None or (v == '' and 'multi' in how): continue
        out = [r for r in out if r[col] in (v.split(',') if 'multi' in how else [v])]
    return 200, {'data': out, 'columns': list(rep['rows'][0])}
def answer(name, path, qs, head, app, php, here):      # -> (status, body, type)
    p = dict(urllib.parse.parse_qsl(qs, keep_blank_values=True))
    if path == 'dashboard.php':
        # as dashboard.php does: asked for only when the address has answers
        more = [k for k in p if k.lower() not in ('id', 'kiosk', 'search', 'theme', 'rows', 'noheader', 'via')]
        return 200, page(name, qs, head, asks_of(app, php, here, CASES[name]['dash'][p['id']]['state']['tiles']) if more else None), 'text/html; charset=utf-8'
    if path == 'index.php' and 'json' in p: s, a = rows(p); return s, json.dumps(a), 'application/json'
    if path == 'index.php': return 200, '<!doctype html><title>a report</title>', 'text/html; charset=utf-8'
    if path == 'manage_dashboard.php' and p.get('action') == 'get':
        d = CASES[name]['dash'][p['id']]
        a = {'status': 'success', 'short_id': p['id'], 'title': d['title'], 'owner_id': 'owner', 'authorized': 'public', 'updated_at': '', 'version': '1', 'can_edit': False, 'tags': [], 'tags_ready': False, 'state': d['state']}
        if p.get('asks') == '1': a['asks'] = asks_of(app, php, here, d['state']['tiles'])
        return 200, json.dumps(a), 'application/json'
    return 200, '{"status":"success","data":[]}', 'application/json'
READY = "document.querySelectorAll('#dashMain .dash-tile').length > 0 && !/Loading/.test(document.querySelector('#dashMain').textContent)"
# What is on the screen: the title, the lines under it, each tile's text, where its "open" link and its frame lead
SEE = r'''(function () {
  function t(e) { return e ? String(e.textContent || '').replace(/\s+/g, ' ').trim() : ''; }
  function q(u) { return u ? decodeURIComponent(String(u).split('?')[1] || '') : null; }
  return { title: t(document.querySelector('#dashHeadTitle h1')), notes: Array.from(document.querySelectorAll('.dash-url-note')).map(t), tips: Array.from(document.querySelectorAll('.dash-url-note [title]')).map(function (e) { return e.title; }),
    tiles: Array.from(document.querySelectorAll('#dashMain .dash-tile:not(.dash-tile-note)')).map(function (x) { var f = x.querySelector('iframe'); return f ? q(f.getAttribute('src')) : t(x.querySelector('.dash-tile-body')); }),
    heads: Array.from(document.querySelectorAll('#dashMain .dash-tile-label')).map(t), open: Array.from(document.querySelectorAll('#dashMain .dash-tile-open')).map(function (a) { return q(a.getAttribute('href')); }), addr: location.search }; })()'''

T, U = stat('t1', 'awards'), stat('t2', 'awards', agg='max')
ALL = 'From the address, applied to every tile: '
case('y3-exact', 'fy=2026', [('used', False, None, {'tiles': ['2,330', '2,000'], 'notes': [ALL + 'fy = 2026']})], [T, U])
case('y3-case', 'FY=2026', [('used', N, None, {'tiles': ['2,330', '2,000'], 'notes': [ALL + 'FY = 2026']}), ('open', N, None, {'open': ['id=awards&fy=2026&via=dashboard dash-a'] * 2}), ('addr', False, None, {'addr': '?id=dash-a&FY=2026'})], [T, U])
case('y3-flat', 'FiscalYear=2026', [('used', N, None, {'tiles': ['2,330'], 'notes': [ALL + 'FiscalYear = 2026']})], [stat('t1', 'year')])      # without its sign
case('y3-typo', 'FYY=2026', [('why', N, None, {'tiles': ['233', '200'], 'notes': ['Not used: FYY = 2026. The reports on this dashboard ask for fy.']})], [T, U])
case('y3-none', 'FY=2026', [('why', N, None, {'tiles': ['2,563'], 'notes': ['Not used: FY = 2026. The reports on this dashboard have no prompts.']})], [stat('t1', 'plain')])
case('y3-some', 'fy=2026', [('some', N, None, {'tiles': ['2,330', '2,563'], 'notes': ['From the address: fy = 2026 (1 of 2 tiles)'], 'tips': ['Used by Total of t1']})], [T, stat('t2', 'plain'), NOTE])
case('y3-note', 'fy=2026', [('every', False, None, {'notes': [ALL + 'fy = 2026']})], [T, NOTE])      # a note shows no data
case('y3-own', 'FY=2026', [('wins', N, None, {'tiles': ['2,330'], 'open': ['id=awards&fy=2026&via=dashboard dash-a']})], [stat('t1', 'awards', prompts={'fy': '2025'})])
case('y3-signs', 'Fiscal-Year=2026&FiscalYear=2025', [('first', N, None, {'tiles': ['2,330'], 'notes': [ALL + 'Fiscal-Year = 2026', 'Not used: FiscalYear = 2025. The reports on this dashboard ask for fiscal_year.']})], [stat('t1', 'year')])
case('y3-spelt', 'FY=2025&fy=2026', [('own', N, None, {'tiles': ['2,330'], 'notes': [ALL + 'fy = 2026', 'Not used: FY = 2025. The reports on this dashboard ask for fy.']})], [T])
case('y3-two', 'fy=2026', [('each', N, None, {'tiles': ['2,330', '233'], 'notes': ['From the address: fy = 2026 (1 of 2 tiles)']})], [T, stat('t2', 'year')])
case('y3-list', 'fy=2026&Colleges=Engineering&Colleges=Design', [('both', N, None, {'tiles': ['2,130'], 'notes': [ALL + 'fy = 2026 · Colleges = Engineering · Colleges = Design']})], [stat('t1', 'units')])
case('y3-list-form', 'colleges[]=Engineering&colleges[]=Sciences', [('both', N, None, {'tiles': ['33']})], [stat('t1', 'units')])
case('y3-list-one', 'colleges=Engineering,Design', [('asis', False, None, {'tiles': ['213'], 'notes': [ALL + 'colleges = Engineering,Design']})], [stat('t1', 'units')])
# an empty answer is none: the tile's own stays, or the report's
case('y3-blank', 'fy=', [('own', N, None, {'tiles': ['2,330'], 'notes': []})], [stat('t1', 'awards', prompts={'fy': '2026'})])
case('y3-blank-list', 'colleges=', [('all', False, None, {'tiles': ['233']})], [stat('t1', 'units', prompts={'colleges': 'Design'})])
case('y3-blank-dflt', 'fy=', [('default', N, None, {'tiles': ['233'], 'notes': []})], [T])
# a report this person may not open: its questions are not told, and nothing is said about it
case('y3-closed', 'fy=2026&zz=1', [('neutral', N, None, {'notes': ['From the address: fy = 2026 (1 of 2 tiles) · zz = 1']})], [T, stat('t2', 'closed')])
case('y3-closed-own', 'FY=2026', [('own name', N, None, {'open': ['id=closed&fy=2026&via=dashboard dash-a'], 'notes': ['From the address: FY = 2026']})], [stat('t2', 'closed', prompts={'fy': '2025'})])
# what reads no live report takes no answer
case('y3-inline', 'fy=2026', [('some', N, None, {'notes': ['From the address: fy = 2026 (1 of 2 tiles)']})], [T, stat('t2', '', source='inline', json='[{"AMOUNT":"5"}]')])
# a frame is the whole report: its custom code asks and reads too; a data tile has the SQL alone
case('y3-frame', 'FY=2026&Person=Lee&dept=Physics', [('src', N, None, {'tiles': ['id=coded&noadm&embed=1&via=dashboard dash-a&FY=2026&person=Lee&dept=Physics']}), ('notes', N, None, {'notes': [ALL + 'Person = Lee · dept = Physics', 'Not used: FY = 2026. The reports on this dashboard ask for person.']})], [frame('f1', 'coded')])
case('y3-code', 'person=Lee', [('why', N, None, {'notes': ['Not used: person = Lee. The reports on this dashboard have no prompts.']})], [stat('t1', 'coded')])
# a label, the title and the subtitle show an answer by any of its names
case('y3-title', 'Fiscal-Year=2026', [('title', N, None, {'title': 'Awards of 2026', 'heads': ['Total for 2026']})], [stat('t1', 'year', label='Total for data(FISCAL_YEAR)')], title='Awards of fiscal_year')
case('y3-text', 'fy=2026', [('only', N, None, {'title': 'Awards 2026', 'notes': ['From the address: fy = 2026 (in the text only, no report asks for it)']})], [stat('t1', 'plain')], title='Awards FY')
# ...each once (the answer may hold the name again), and a choice's comma as a comma
case('y3-title-once', 'college=College%20of%20Engineering', [('title', N, None, {'title': 'Awards for College of Engineering', 'heads': ['Only College of Engineering'], 'tiles': ['7']})], [stat('t1', 'college', label='Only COLLEGE')], title='Awards for college')
case('y3-title-comma', 'Colleges=Food%26%2344%3B%20Bio', [('title', N, None, {'title': 'Awards of Food, Bio', 'heads': ['Total, Food, Bio'], 'notes': [ALL + 'Colleges = Food, Bio']})], [stat('t1', 'units', label='Total, data(colleges)')], title='Awards of colleges')
case('y3-text-comma', 'unit=Food%26%2344%3B%20Bio', [('title', N, None, {'title': 'Awards of Food, Bio'})], [stat('t1', 'plain')], title='Awards of unit')
# the app's own that a dashboard does not read, and what mail programs add
case('y3-app', 'theme=ember&rows=50', [('why', N, None, {'notes': ['Not used: theme and rows. They work in the link of a report only.'], 'tiles': ['233']})], [T])
case('y3-app-one', 'noheader', [('why', N, None, {'notes': ['Not used: noheader. It works in the link of a report only.']})], [T])
case('y3-quiet', 'utm_source=mail&t=1796701478389&via=mail&search=&theme=', [('quiet', N, None, {'notes': []})], [T])
# a display that goes round: the next dashboard's reports are asked about too
HOP = {'dash-b': {'title': 'Years', 'state': {'version': 1, 'theme': 'theme-default', 'refreshSeconds': 0, 'tiles': [stat('b1', 'year'), stat('b2', 'awards')]}}}
case('y3-kiosk', 'kiosk=1&Fiscal_Year=2026&FY=2025', [('a', False, None, {'tiles': ['233']}),
     ('b', N, '__turn()', {'tiles': ['2,330', '233'], 'title': 'Years', 'addr': '?id=dash-b&kiosk=1&Fiscal_Year=2026&FY=2025'})], [T], more=HOP, cycle={'ids': ['dash-b'], 'seconds': 40}, fast=True)
# ...once: the next round has them already
ROUND = '''(async () => { for (let i = 0; i < 3; i++) await __turn();
  return performance.getEntriesByType('resource').filter(e => /manage_dashboard/.test(e.name) && /action=get/.test(e.name)).map(e => /asks=1/.test(e.name) ? 'asks' : 'no').join(' '); })()'''
case('y3-kiosk-round', 'kiosk=1&Fiscal_Year=2026', [('asked', N, ('value', ROUND), 'asks no no'), ('used', N, None, {'title': 'Years', 'tiles': ['2,330', '233']})], [T], more=HOP, cycle={'ids': ['dash-b'], 'seconds': 40}, fast=True)
