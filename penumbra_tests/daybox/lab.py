# What the parts of this suite share: the app's files on a local web server, pages put together from them, and the checks' tally.
import datetime, functools, http.server, json, os, re, shutil, subprocess, sys, tempfile, threading, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
TESTS = os.environ.get('PNB_TESTS') or os.path.dirname(HERE)
sys.path.append(os.path.join(TESTS, '_lib')); sys.path.append(os.path.join(TESTS, 'jfiles'))
import keys, pnbserve
LIVE = r'\\oitras.oit.ncsu.edu\c$\inetpub\wwwroot\sponsor_migration\penumbra'
PHP = os.path.join(os.environ.get('PNB_PHP') or r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra', 'php.exe')
def rd(p): return open(p, 'rb').read().replace(b'\0', b'').decode('utf-8', 'replace').replace('\r\n', '\n')
def cut(s, a, b, keep=False):
    i = s.find(a); j = s.find(b, i + len(a)) if i >= 0 else -1
    if j < 0: raise SystemExit('RESULT: RED (no "%s" ... "%s")' % (a.strip()[:70], b.strip()[:70]))
    return s[i:j + (len(b) if keep else 0)]
class Site:
    """The app folder's own css / js / images, and the pages of a test (name -> html) at /name."""
    def __init__(self, app):
        self.app, self.pages, self.posts, me = app, {}, [], self
        self.dir = tempfile.tempdir = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_db_'))   # the browsers' profiles go in it: what is left when this script is stopped goes with it
        class H(http.server.SimpleHTTPRequestHandler):
            def __init__(s, *a, **k): super().__init__(*a, directory=app, **k)
            def log_message(s, *a): pass
            def end_headers(s): s.send_header('Cache-Control', 'no-store'); super().end_headers()
            def do_GET(s):
                n = s.path.split('?')[0].strip('/')
                if n in me.pages: return s.give(me.pages[n].encode('utf-8', 'surrogatepass'), 'text/javascript; charset=utf-8' if n.endswith('.js') else 'text/html; charset=utf-8')
                if not re.match(r'(css|js|images|img|fonts)/', n): s.send_error(404); return
                super().do_GET()
            def do_POST(s):
                b = s.rfile.read(int(s.headers.get('Content-Length') or 0)); me.posts.append((s.path, b.decode('utf-8', 'replace'))); s.give(b'{"success":true}', 'application/json')
            def give(s, b, t): s.send_response(200); s.send_header('Content-Type', t); s.send_header('Content-Length', str(len(b))); s.end_headers(); s.wfile.write(b)
        class Srv(http.server.ThreadingHTTPServer):
            request_queue_size = 64; daemon_threads = True
            def handle_error(s, *a): pass   # a page that was left while it still loaded
        self.s = Srv(('127.0.0.1', 0), H); self.url = 'http://127.0.0.1:%d/' % self.s.server_port
        threading.Thread(target=self.s.serve_forever, daemon=True).start()
    @functools.cached_property
    def themes(self):
        """What themes_config.php gives a page: its styles, and its script (PENUMBRA_THEMES, PENUMBRA_THEME_IDS)."""
        o = subprocess.run([PHP, '-n', '-r', 'require $argv[1]; penumbra_emit_theme_css(); echo "<!--js-->"; penumbra_emit_themes_js();', os.path.join(self.app, 'themes_config.php')], capture_output=True).stdout.decode('utf-8', 'replace').split('<!--js-->')
        if len(o) != 2 or 'id="penumbra-theme-vars"' not in o[0] or 'PENUMBRA_THEME_IDS' not in o[1]: raise SystemExit('RESULT: RED (no themes: %s)' % o[0][:300])
        return o
    def end(self):
        self.s.shutdown(); tempfile.tempdir = None
        try: pnbserve.end(self.dir)
        except Exception as e: print('  (left: %s: %s)' % (self.dir, e))
class Tally:
    def __init__(self, part): self.part, self.good, self.bad = part, 0, []
    def ok(self, name, cond, info=None):
        if cond: self.good += 1
        else: self.bad.append(name); print('  FAIL  %s: %s%s' % (self.part, name, '' if info is None else '   got ' + json.dumps(info, ensure_ascii=False, default=str)[:600]), flush=True)
        if not cond and os.environ.get('PNB_FIRST'): raise RuntimeError('(mutants.py: one failure is enough)')
    def same(self, name, want, got): self.ok(name, want == got, {'want': want, 'got': got})
class Page:
    """A browser's page driven by selectors, with real mouse and keys."""
    def __init__(self, which, url, w=1364, h=900, ready='document.readyState === "complete"', wait=30, **k):
        self.b, self.which = keys.open_browser(which, url, w, h, **k), which; self.until(ready, wait)
    def ev(self, js): return self.b.ev(js)
    def js(self, body):
        r = self.b.ev('(function () {' + body + '})()')
        if isinstance(r, str) and r.startswith('EXCEPTION'): raise RuntimeError(r + ' in ' + body[:200])
        return r
    def until(self, js, wait=10, what=None):
        t = time.time()
        while time.time() - t < wait:
            try:
                if self.b.ev('!!(' + js + ')') is True: return True
            except Exception: pass
            time.sleep(0.05)
        if what is not None: return False
        raise RuntimeError('never: ' + js + '   ' + str(self.b.ev('String(document.title) + " | " + (window.__errs || []).join(" ; ")')))
    def at(self, sel, x=None, y=None):
        """Where to press it: in the middle of the window, and not under anything else."""
        r = self.js("var e = document.querySelector(%s); if (!e) return null; var was = e.getBoundingClientRect(); e.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' }); var q = e.getBoundingClientRect(); if (!q.width) return null;"
                    " window.__drawn = q.top === was.top && q.left === was.left; if (!__drawn) requestAnimationFrame(function () { requestAnimationFrame(function () { window.__drawn = true; }); });"
                    " var x = q.left + %s, y = q.top + %s, h = document.elementFromPoint(x, y); return [x, y, h && (e.contains(h) || h.contains(e)) ? '' : h ? h.outerHTML.slice(0, 120) : 'outside', __drawn];" % (json.dumps(sel), 'q.width / 2' if x is None else x, 'q.height / 2' if y is None else y))
        if not r: raise RuntimeError('not on the page: ' + sel)
        if not r[3]: self.until('window.__drawn', 3, 'drawn')   # the page was moved: Firefox finds what is pressed by what it has drawn, and on a busy PC that comes later
        if r[2]: raise RuntimeError(sel + ' is covered by ' + r[2])
        return r
    def click(self, sel, x=None, y=None): r = self.at(sel, x, y); self.b.click(r[0], r[1]); time.sleep(0.03)
    def right(self, sel): r = self.at(sel); self.b.right(r[0], r[1]); time.sleep(0.3)
    def into(self, sel):
        """The box clicked, its text selected: what is typed next takes its place."""
        self.click(sel, 12); self.b.key('a', ctrl=True)
    def fill(self, sel, text, leave='Tab'):
        self.into(sel); self.b.key('Delete'); self.b.type(text)
        if leave: self.b.key(leave)
        time.sleep(0.03)
    def type(self, t): self.b.type(t)
    def key(self, k, **m): self.b.key(k, **m); time.sleep(0.03)
    def val(self, sel): return self.js("var e = document.querySelector(%s); return e ? e.value : null;" % json.dumps(sel))
    def text(self, sel): return self.js("var e = document.querySelector(%s); return e ? e.textContent.trim() : null;" % json.dumps(sel))
    def day(self, sel): return self.js("return Penumbra.dayBox.get(document.querySelector(%s));" % json.dumps(sel))
    def ring(self, sel): return self.js("return document.querySelector(%s).getAttribute('aria-invalid') === 'true';" % json.dumps(sel))
    def focus(self): return self.js("var e = document.activeElement; return e ? (e.id || e.getAttribute('data-fs-bound') || e.className || e.tagName) : '';")
    def pick(self, sel, day, by='mouse'):
        """A day picked in the browser's own calendar, opened by its button (or Alt+Down). Edge: in the calendar itself, by its keys. Firefox without a window opens
        none, nor does this type a time: there, what a pick does to the box under the text is done by a script. What that box was given is returned."""
        if by == 'mouse': self.click(sel + ' ~ .pnb-day-cal')
        else: self.click(sel, 12); self.b.key('ArrowDown', alt=True)
        time.sleep(0.25 if self.which == 'edge' else 0.05); q = json.dumps(sel)
        had = self.js("var e = document.querySelector(%s), u = e.closest('.pnb-day').querySelector('.pnb-day-under'); return u && { type: u.type, value: u.value, min: u.min, max: u.max, step: u.step, focus: document.activeElement === e };" % q)
        if not had: return None
        if self.which == 'edge' and had['type'] == 'date' and day:
            to, t = datetime.date.fromisoformat(day), time.time(); now = lambda: self.js("var u = document.querySelector(%s).closest('.pnb-day').querySelector('.pnb-day-under'); return u && u.value;" % q)
            v = now()
            while v != day and time.time() - t < 20:   # a key at a time, each when the one before has done its work: on a busy PC the calendar takes its time to open
                n = (to - datetime.date.fromisoformat(v)).days if v else -1
                self.b.key('ArrowDown' if n > 6 else 'ArrowUp' if n < -6 else 'ArrowRight' if n > 0 else 'ArrowLeft'); was, k = v, time.time()
                while (v := now()) == was and time.time() - k < 1: time.sleep(0.01)
            if v != day: raise RuntimeError('the calendar does not get to %s: %s' % (day, v))
            self.b.key('Enter'); time.sleep(0.1)
        else: self.js("var u = document.querySelector(%s).closest('.pnb-day').querySelector('.pnb-day-under'), was = u.type; u.type = 'text'; u.type = was; u.value = %s; u.dispatchEvent(new Event('input', { bubbles: true })); u.dispatchEvent(new Event('change', { bubbles: true }));" % (q, json.dumps(day)))   # (another type: an open calendar closes)
        return had
    def lost(self, sel, but=None, ready=None, texts=('1/%d', '1/%d/2026'), most=8):
        """The buttons near the box that lose a press which comes straight from it, with a text in it that is no day, and with a day: neither what is said about the one nor what
        the page does with the other may move them away in between. but: what the day filters: it is drawn anew when the box is left, as for a number typed beside it.
        ready: what is waited for before each press (the page as it stands once it has come to rest)."""
        return [x for text in texts for x in self._lost(sel, text, most, ready, but if text.count('/') > 1 else None)]
    def _lost(self, sel, text, most, ready, but):
        self.js("if (!window.__on) { window.__on = 1; addEventListener('click', function (e) { if (!window.__take) return; window.__take = 0; window.__hit = e.target; e.preventDefault(); e.stopImmediatePropagation(); }, true); }")
        near = self.js("""var box = document.querySelector(%s), a = box.getBoundingClientRect(), n = 0; box.scrollIntoView({ block: 'center' }); a = box.getBoundingClientRect(); document.querySelectorAll('[data-press]').forEach(function (e) { e.removeAttribute('data-press'); });
            return [].filter.call(document.querySelectorAll('button, a[href], [role="button"], input[type="checkbox"]'), function (e) { var r = e.getBoundingClientRect(), h = r.width > 4 && r.top > a.bottom - 2 && r.bottom < innerHeight && document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                return h && (e === h || e.contains(h)) && !e.disabled && !e.classList.contains('pnb-day-cal') && !(%s && e.closest(%s)); }).sort(function (x, y) { return x.getBoundingClientRect().top - y.getBoundingClientRect().top; }).slice(0, %d).map(function (e) { e.setAttribute('data-press', ++n); return e.id || e.textContent.trim().slice(0, 30) || e.className; });""" % (json.dumps(sel), json.dumps(bool(but)), json.dumps(but or 'x'), most))
        out = []
        for n, what in enumerate(near, 1):
            if ready: self.until(ready, 30, 'x')   # (a server's answer: it takes its time on a busy PC)
            self.fill(sel, text % n, leave=None); r = self.js("var e = document.querySelector('[data-press=\"%d\"]'), q = e && e.getBoundingClientRect(); return q && [q.left + q.width / 2, q.top + q.height / 2, q.top];" % n)
            if not r: out.append(what + ' (gone) after ' + text % n); continue
            self.js("window.__take = 1; window.__hit = null;"); self.b.press(r[0], r[1]); self.until('window.__hit', 1.5, 'x'); time.sleep(0.03)
            if not self.js("var b = document.querySelector('[data-press=\"%d\"]'); window.__take = 0; return !!(b && window.__hit && (b === __hit || b.contains(__hit)));" % n): out.append(what + ' after ' + text % n)
        self.pressed = near; return out
    def cut(self, site, *sels):
        """Where the year would not be seen whole beside the calendar's button: in each theme, and in the one with the least room at Compact and Easy Read too."""
        return self.js(CUT % (json.dumps(site.themes[0]), json.dumps(site.themes[1]), json.dumps(sels)))
    def early(self, url, upto, *ids):
        """What these boxes are while the page `url` has come only as far as the text `upto`: the scripts at its end are not there yet, and somebody types already."""
        self.js("""window.__early = null; fetch(%s).then(function (r) { return r.text(); }).then(function (s) { var f = document.createElement('iframe'), i = s.indexOf(%s); if (i < 0) { window.__early = ['no such text']; return; }
          f.onload = function () { window.__early = %s.map(function (x) { var e = f.contentDocument.getElementById(x); return e ? e.type : 'none'; }); f.remove(); }; f.srcdoc = s.slice(0, i); document.body.appendChild(f); });""" % tuple(json.dumps(x) for x in (url, upto, ids)))
        self.until('window.__early', 15); return self.ev('window.__early')
    def second(self, ready, wait=15):
        """The window this page has opened, driven in the same way (one browser: only the first is closed)."""
        q = Page.__new__(Page); q.b, q.which = self.b.second(), self.which; q.until(ready, wait); return q
    def errs(self): return self.ev('window.__errs || []')
    def shot(self, f): self.b.shot(f)
    def close(self): self.b.close()
CUT = r"""var css = %s, js = %s, sels = %s, b = document.body, was = b.className, out = [], least = [1e9, ''], k = document.createElement('canvas').getContext('2d');
  if (!document.getElementById('penumbra-theme-vars')) document.head.insertAdjacentHTML('beforeend', css);
  (0, eval)(js.replace(/<\/?script[^>]*>/g, ''));
  function look(id, dens) { var row = PENUMBRA_THEMES[id];
    b.classList.remove.apply(b.classList, PENUMBRA_THEME_IDS.concat(['is-dark', 'registry-theme', 'density-compact', 'density-easy-read'])); if (id !== 'theme-default') b.classList.add(id);
    if (row.isDark) b.classList.add('is-dark'); if (row.modern) b.classList.add('registry-theme'); if (dens) b.classList.add('density-' + dens);
    sels.forEach(function (sel) { var e = document.querySelector(sel), s = e && getComputedStyle(e), n = function (x) { return parseFloat(s[x]) || 0; }, w = e && e.getBoundingClientRect().width / (e.currentCSSZoom || 1), need, room;
      if (!w) { out.push(sel + ' is not there'); return; }
      k.font = s.fontStyle + ' ' + s.fontWeight + ' ' + s.fontSize + ' ' + s.fontFamily; k.letterSpacing = s.letterSpacing === 'normal' ? '0px' : s.letterSpacing;
      need = k.measureText(e.getAttribute('data-day') === 'time' ? '08/28/2028 10:28 PM' : '08/28/2028').width; room = w - n('borderLeftWidth') - n('borderRightWidth') - n('paddingLeft') - n('paddingRight');
      if (room - need < least[0]) least = [room - need, id]; if (need > room + .5) out.push([sel, id, dens || 'standard', Math.round(need * 10) / 10 + ' in ' + Math.round(room * 10) / 10].join(' ')); }); }
  PENUMBRA_THEME_IDS.forEach(function (id) { look(id, ''); }); if (least[1]) { look(least[1], 'compact'); look(least[1], 'easy-read'); }
  b.className = was; return PENUMBRA_THEME_IDS.length < 20 ? ['no themes'] : out;"""
ERRS = '<script>window.__errs = []; addEventListener("error", function (e) { __errs.push(String(e.message) + " @" + String(e.filename).split("/").pop() + ":" + e.lineno); }); addEventListener("unhandledrejection", function (e) { __errs.push("unhandled: " + (e.reason && e.reason.stack || e.reason)); });</script>'
def quiet(s): return s.replace('</script', '<\\/script')
def main(run):
    """A part by itself:  py -3 part_x.py [APP_DIR [edge | firefox [what of it ...]]]     (against the live files by default; green: exit code 0)"""
    s = Site(sys.argv[1] if len(sys.argv) > 1 else LIVE); bad = 0
    try:
        for r in run(s, sys.argv[2] if len(sys.argv) > 2 else 'edge', sys.argv[3:]): bad += len(r.bad); print('%s: %d good, %d bad' % (r.part, r.good, len(r.bad)), flush=True)
    finally: s.end()
    sys.exit(1 if bad else 0)
