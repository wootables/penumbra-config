# =============================================================================
# SEVERAL NOTES COLUMNS (ncols, 2026-12-28): the page and the journal's endpoint together, in headless Edge.
#
#   py -3 run.py --dir <the app>     (without --dir: the live site)
#   ... --scn cells,write             some scenarios   --list their names   --verbose every check
#   ... --mutants [a,b]               planted breaks: each must turn a check red
#   ... --shots DIR                   pictures
#   ... --firefox                     the same in the installed Firefox (the box's suite, jsetup, has its client)
# bench.py says how the page and the endpoint are put together, server_cols.php tests the endpoint on its own.
# =============================================================================
import base64, json, os, re, sys, time, traceback
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
sys.stdout.reconfigure(encoding='utf-8', errors='replace')
import bench, mutants
ARG = lambda n, d=None: sys.argv[sys.argv.index(n) + 1] if n in sys.argv and sys.argv.index(n) + 1 < len(sys.argv) and not sys.argv[sys.argv.index(n) + 1].startswith('--') else d
APP = ARG('--dir', r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra')
SHOTS, VERBOSE, FOX = ARG('--shots'), '--verbose' in sys.argv, '--firefox' in sys.argv
SEP, TODAY = '\u2405', '2026-12-19'   # the bench's day
KEY = ['PROTOCOL NO.', 'PROTOCOL TYPE']
def rk(i, ck=''):   # the row at place i of the fixture, and its note key in a column
    n = i + 1; return '%d\u241f%s' % (25400 + n % 18, 'Exempt' if n <= 18 else 'Expedited' if n <= 30 else 'Amendment/Renewal') + (SEP + ck if ck else '')
ONE = {'journalEnabled': True, 'journalKeyColumns': KEY, 'journalRowNotes': True}
MORE = [{'key': 'n1a', 'label': 'PI feedback', 'mode': 'shared', 'export': True, 'who': True, 'when': True}, {'key': 'n2b', 'label': 'Internal'}]
GONE = {'key': 'n3c', 'label': 'Old remarks', 'export': True, 'off': True}
THREE = dict(ONE, journalToggles=[{'key': 'toggle1', 'label': 'Done'}], journalNotesExport=True, journalNotesMore=MORE + [GONE])
NOTES = [(0, '', 'kim', 'first here'), (0, '', 'lee', 'a reply to it', 1), (0, 'n1a', 'kim', 'PI says yes'), (0, 'n3c', 'pat', 'kept, not shown'), (1, 'n2b', 'pat', 'internal only'),
         (2, 'n1a', 'lee', 'PI says no'), (2, '', 'kim', 'third row, first column')]

class NRun:
    """one scenario: its own journal, its pages, its checks"""
    def __init__(self, lab, name, mutant=None):
        self.lab, self.name, self.mutant, self.out, self.pages = lab, name, mutant, [], []
        self.w = lab.worker(mutant); self.W = lab.workers[self.w]
    def rec(self, i, ok, det=''): self.out.append((i, bool(ok), det if isinstance(det, str) else json.dumps(det, ensure_ascii=False)))
    def is_(self, i, got, want): self.rec(i, got == want, got if got == want else {'got': got, 'want': want})
    # the journal
    def note(self, i, ck, user, text, parent=None, **more):
        b = dict({'action': 'add', 'report_id': 'jj', 'scope': 'row', 'row_key': rk(i, ck), 'note_text': text}, **more)
        if parent: b['parent_id'] = parent
        a = self.W.ask(do='run', action='add', user=user, body=b)
        if (a.get('j') or {}).get('status') != 'success': raise RuntimeError('a note for the test was refused: ' + json.dumps(a)[:400])
    def state(self, vo): self.W.ask(do='state', vo=vo)
    def rows(self, where='1 = 1'): return self.W.ask(do='rows', where=where)['rows']
    def last(self): return self.rows()[-1]
    def seed(self, vo=THREE, notes=NOTES):
        self.state(dict(vo, journalNotesMore=[{k: v for k, v in c.items() if k != 'off'} for c in vo.get('journalNotesMore', [])]))   # a column taken off was there when its notes were written
        for n in notes: self.note(*n)
        self.state(vo)
    def calls(self, act): return [c for c in self.W.calls if c['act'] == act]
    # the page
    def open(self, vo=THREE, user='kim', w=1500, h=950, st=None, pv=None, rows=None, set=None, theme=None, state=True, extra=''):
        if state: self.state(vo)
        ed = user in ('owner', 'adm')
        self.lab.cfg[(self.w, user)] = {'vo': vo, 'st': st or {}, 'rows': rows, 'set': set or {}, 'pv': dict({'isAdmin': ed, 'isGlobalAdmin': user == 'adm', 'canEditReport': ed, 'currentUserKey': user}, **(pv or {}))}
        p = self.lab.new(False, False); self.pages.append(p); self.up = p; p.size(w, h)
        p.call('Page.navigate', {'url': 'http://127.0.0.1:%d/w%s/%s/nc.html?id=jj%s' % (self.lab.np, self.w, user, extra)})
        if not p.until('window.__queryDone >= 1 && window.__JR_HIDES >= 1 && window.NC && NC.quiet()', 60): raise RuntimeError('the page did not come up: ' + str(p.ev('JSON.stringify([window.__queryDone, window.__JR_HIDES, window.__errors, window.__JR_ERR, window.__REALWAIT])')))
        time.sleep(0.7); self.quiet(p)
        p.ev('(document.querySelector("#resultsTable").getClientRects().length ? document.querySelector("#resultsTable") : document.getElementById("groupedResultsContainer")).scrollIntoView(); 1'); time.sleep(0.15)   # clear of the messages at the bottom
        if theme: p.ev('__JR.applyTheme("theme-%s")' % theme); time.sleep(0.3)
        return p
    def quiet(self, p, s=8): return p.until('NC.quiet()', s)
    def front(self, p):   # a scenario with several pages goes back to an older one: Firefox slows a tab behind another down
        if FOX and self.up is not p: p.x.call('browsingContext.activate', {'context': p.c}); time.sleep(0.2)
        self.up = p
    def j(self, p, js): return json.loads(p.ev('JSON.stringify(%s)' % js) or 'null')
    def mouse(self, p, x, y, button='left', alt=False):   # a click with another button, or with Alt held
        self.front(p); p.move(x, y)
        if FOX:
            keys = lambda k: [{'type': 'key', 'id': 'k', 'actions': [{'type': k, 'value': '\ue00a'}]}] if alt else None; go = lambda a: a and p.x.call('input.performActions', {'context': p.c, 'actions': a})
            go(keys('keyDown')); go([{'type': 'pointer', 'id': 'm', 'actions': [{'type': k, 'button': 2 if button == 'right' else 0} for k in ('pointerDown', 'pointerUp')]}]); go(keys('keyUp'))
        else:
            for k in ('mousePressed', 'mouseReleased'): p.call('Input.dispatchMouseEvent', {'type': k, 'x': x, 'y': y, 'button': button, 'clickCount': 1, 'modifiers': 1 if alt else 0})
    def card(self, p, i, ck, wait=True):   # opened by a click on its cell
        self.front(p)
        p.ev('NC.btn(%d, %s) && NC.btn(%d, %s).scrollIntoView({ block: "center", inline: "nearest" }); 1' % (i, json.dumps(ck), i, json.dumps(ck))); time.sleep(0.12)   # clear of a pinned heading
        p.click('(NC.btn(%d, %s))' % (i, json.dumps(ck)))
        if wait: p.until('NC.card() && NC.card().key === NC.nk(%d, %s)' % (i, json.dumps(ck)), 5)
        time.sleep(0.25); self.quiet(p); return self.j(p, 'NC.card()')
    def type(self, p, s): p.type(s); time.sleep(0.1)
    def press(self, p, sel, s=0.35): self.front(p); p.click(sel); time.sleep(s); self.quiet(p); time.sleep(0.15)
    def shot(self, p, name, clip=None):
        if not SHOTS: return
        os.makedirs(SHOTS, exist_ok=True); c = {'format': 'png'}
        if clip: b = p.box(clip); c['clip'] = {'x': max(0, b[0] - 12), 'y': max(0, b[1] - 12), 'width': b[2] + 24, 'height': b[3] + 24, 'scale': 1}
        elif FOX: c['clip'] = {'x': 0, 'y': 0, 'width': 1500, 'height': 900, 'scale': 1}
        open(os.path.join(SHOTS, name + '.png'), 'wb').write(base64.b64decode(p.call('Page.captureScreenshot', c)['data']))
    def go(self):
        try: SCENARIOS[self.name](self)
        except Exception as e: self.rec('E-' + self.name, False, '%s: %s %s' % (type(e).__name__, str(e)[:500], traceback.format_exc().strip().split('\n')[-3 if len(traceback.format_exc().strip().split('\n')) > 2 else 0].strip()[:160]))
        for p in self.pages:
            try:
                e = p.ev('JSON.stringify([window.__errors || [], window.__rejections || [], window.__JR_ERR || null])')
                if e != '[[],[],null]': self.rec('E-' + self.name, False, 'errors on the page: ' + e[:400])
            except Exception as x: self.rec('E-' + self.name, False, str(x)[:200])
            p.close()
        bad = [c for c in self.W.calls if c['thrown'] or c['warn']]
        if bad: self.rec('E-' + self.name, False, 'the endpoint: ' + json.dumps([[c['act'], c['thrown'], c['warn']] for c in bad])[:400])
        return self

exec(open(os.path.join(HERE, 'scenarios.py'), encoding='utf-8').read())

def main():
    if '--list' in sys.argv: print('\n'.join(SCENARIOS)); return 0
    names = [x for x in (ARG('--scn') or '').split(',') if x] or list(SCENARIOS); muts = ([x for x in (ARG('--mutants') or '').split(',') if x] or list(mutants.PAGE)) if '--mutants' in sys.argv else []
    if muts: names = [(s, m) for m in muts for s in mutants.PAGE[m][3]]
    g = bench.setup_suite(APP, ['--firefox'] if FOX else ()); lab = bench.make_lab(g); t0 = time.time()
    try:
        with ThreadPoolExecutor(2 if FOX else 5) as ex: runs = list(ex.map(lambda n: (NRun(lab, *n) if muts else NRun(lab, n)).go(), names))
    finally: lab.end()
    ok = bad = 0
    if muts:
        for m in muts:
            red = [(i, d) for r in runs if r.mutant == m for i, good, d in r.out if not good]; must = mutants.PAGE[m][4]; good = bool(red) and all(x in [i for i, d in red] for x in must); ok += good; bad += not good
            print('  %s  %-14s turns red: %s%s' % ('PASS' if good else 'FAIL', m, ' '.join(i for i, d in red) or '(nothing)', '' if good else '   (should have: %s)' % ' '.join(must)))
            if VERBOSE and not good:
                for i, d in red: print('          %s %s' % (i, d[:400]))
        print('%d runs, %d s' % (len(runs), time.time() - t0)); print('SUMMARY planted breaks ok=%d bad=%d' % (ok, bad)); print('RESULT: ' + ('RED' if bad or not ok else 'GREEN')); return 1 if bad else 0
    for r in runs:
        for i, good, det in r.out:
            ok += good; bad += not good
            if VERBOSE or not good: print('  %s  %-22s %s' % ('PASS' if good else 'FAIL', i, det[:420 if good else 1500]))
    if not ARG('--scn') and ok + bad != EXPECT: bad += 1; print('  FAIL  %d checks ran, %d expected' % (ok + bad - 1, EXPECT))
    print('%d scenarios, %d s' % (len(runs), time.time() - t0)); print('TOTAL pass=%d fail=%d' % (ok, bad)); print('RESULT: ' + ('RED' if bad or not ok else 'GREEN')); return 1 if bad else 0
if __name__ == '__main__': sys.exit(main())
