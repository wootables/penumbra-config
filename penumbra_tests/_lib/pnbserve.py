r"""pnbserve: the web server of a suite's test page, in place of `python -m http.server` (2026-12-23, srvqueue), and the end of a suite's
browser, in place of `edge.kill()` (2026-12-23, edgeend).

    sys.path.append(r'\\oitras.oit.ncsu.edu\d$\Utilities\PHP_penumbra\penumbra_tests\_lib'); import pnbserve
    srv = pnbserve.start(hp, stage)               # a Popen, as before: srv.kill() ends it
    pnbserve.open_page(call, 'http://127.0.0.1:%d/harness.html' % hp)      # in place of call('Page.navigate', {'url': ...})
    pnbserve.end(stage, srv, keep=keep)           # in the suite's `finally`: its browser, its server and its folder are gone
A suite with no server from start() says instead: stage = pnbserve.watch(tempfile.mkdtemp(prefix='pnb_x_')), and at its end pnbserve.end(stage).
One that is no Python program runs `py -3 -I pnbserve.py for FOLDER PID` once its folder is there, with its own pid.

Why: Python's own server keeps 5 waiting connections (socketserver.TCPServer.request_queue_size). When several browsers started
together, Windows refused some of a page's 40 files, the page never booted, and the suite waited for minutes or printed nothing.
This one asks for 256 (Windows gives 200), and start() comes back only when the port is open, or stops the suite with the reason.
It also reads the table of file types before it serves: python's reads it from the registry at the first request (0.5 s), and every
request that comes meanwhile reads it again (60 at once on a fresh server: 19 s; here 0.1 s).
By hand: py -3 pnbserve.py PORT FOLDER. Its own checks: selftest\serve_check.py and selftest\end_check.py."""
import ctypes
import mmap
import os
import shutil
import subprocess
import sys
import tempfile
import threading
import time
from ctypes import wintypes as w

QUEUE = 256
T0, GUARDS = time.time(), {}      # when the suite began; the way to the guard of each of its folders
SELF = [sys.executable, '-I', os.path.abspath(__file__)]
ALONE = dict(stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, cwd=os.path.dirname(sys.executable),
             creationflags=subprocess.DETACHED_PROCESS | subprocess.ABOVE_NORMAL_PRIORITY_CLASS)      # no window, no Ctrl+C; on a full CPU it comes before the browsers


def serve(port, folder, suite=None):
    import functools
    import http.server
    import mimetypes

    class Files(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass

    class Server(http.server.ThreadingHTTPServer):
        request_queue_size = QUEUE
        allow_reuse_address = False   # Windows would let two servers share one port: each suite would get the other's pages

    try: s = Server(('127.0.0.1', port), functools.partial(Files, directory=folder))
    except OSError as e: print(e, flush=True); sys.exit(1)
    if suite: threading.Thread(target=lambda: (sys.stdin.buffer.read(), os._exit(0)), daemon=True).start()      # its stdin closes when the suite is gone
    print('ready', flush=True)    # the port is open: who comes now waits in the queue
    mimetypes.init()
    s.serve_forever()


def guard(folder, suite, every=2, told=True):
    """The process behind watch(). Its stdin closes when the suite is gone. end() writes a word there first: without it the suite has stopped on the way (an
    error before its `finally`, a time limit, its window closed), and its browser and its folder go now. Who stops a suite often ends all of its children too
    (`timeout` in Git Bash, taskkill /T): so this process is nobody's child.
    While the suite runs it looks every 2 s (0.05 s of work) and notes the pids of its browsers: a process that is nearly gone has no command line any more.
    And it helps a browser that nobody drives (no --remote-debugging-port), one that writes its page and closes by itself: --dump-dom. Edge gives its page
    processes the lowest class, and some threads the lowest priority. With the CPU full they never got their turn, and such a call comes back only when the
    last process is gone: five at once took 93 s in the middle, and with normal priority for all of their parts 14 s. Now and then its
    main process stays for minutes when all others are gone: once it has been alone for four looks, it ends here as if by itself.
    A suite that was started with --keep keeps its folder here too (a copy from before 2026-12-23 sees to that itself and never says so to end()).
    told=False: a suite that is no Python program has no line to this process. It is done when its folder is gone (it has a new one for each mutant), and
    it was stopped when its pid is gone before that."""
    said, over, seen, alone, driven, keep = [], threading.Event(), _seen(folder), {}, {}, '--keep' in _args(suite)
    def wait():
        if not told: K.WaitForSingleObject(K.OpenProcess(0x100000, False, suite), 0xffffffff)       # SYNCHRONIZE; for as long as it takes
        said.append(told and sys.stdin.buffer.read()); over.set()
    threading.Thread(target=wait, daemon=True).start()
    def kin(): return {suite, *seen[1:seen[0] + 1]}
    while not over.wait(every) and (told or os.path.isdir(folder)):
        now, browsers = _edges(folder, kin()), {}
        for pid in set(now) - kin():
            if seen[0] < len(seen) - 1: seen[seen[0] + 1] = pid; seen[0] += 1
        for pid, (main, kind) in now.items(): browsers.setdefault(main, {})[kind if main else pid] = pid
        if None in browsers: _lift(browsers.pop(None))        # nearly gone
        for main, has in browsers.items():        # (not by profile: a suite may use one for several browsers in turn)
            if '' in has and main not in driven: driven[main] = any(x.startswith('--remote-debugging-') for x in _args(main))
            if set(has) - {'', 'crashpad-handler'}: alone[main] = 0        # it has a page, or something else to do
            elif main in alone and '' in has:                              # (one that is just starting has not had any yet)
                alone[main] += 1; _lift([main])
                if alone[main] > 3: h = K.OpenProcess(1, False, main); K.TerminateProcess(h, 0); K.CloseHandle(h)
        _fair([pid for pid, (main, kind) in now.items() if main and not driven.get(main)])
    for _ in range(0 if any(said) else 12):
        end(folder, keep=keep, kin=kin())
        if keep or not os.path.isdir(folder): break


def start(port, folder, mine=None):
    """mine: the suite's own folder, if the served one is not (the profile's, say). It is what goes if the suite dies. A served folder that is older than
    the suite (one that another run has kept), on the share or made by hand is not its own: that one stays."""
    if mine: mine = _own(mine)
    else:
        try: mine = _own(folder) if os.path.getctime(folder) > T0 - 2 else ''
        except ValueError: mine = ''
    if mine: watch(mine)
    p = subprocess.Popen(SELF + [str(port), folder, 'suite'], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL)
    late = threading.Timer(60, p.kill); late.daemon = True; late.start()
    said = p.stdout.readline().decode('utf-8', 'replace').strip(); late.cancel()
    if said != 'ready':
        p.kill(); raise SystemExit('pnbserve: no web server on port %s for %s (%s)' % (port, folder, said or 'it ended without a word'))
    return p


def watch(folder):
    """For a suite that has no server from start(): if it is stopped before its end(), its browser and this folder go all the same. Gives the folder back."""
    own = _own(folder)
    if own not in GUARDS: GUARDS[own] = subprocess.Popen(SELF + ['watch', own, str(os.getpid())], stdin=subprocess.PIPE, **ALONE)
    return folder


# the page's own scripts and style sheets that never came (status 0). One that a scenario leaves out on purpose is a 404: not counted.
LOST = ('(function () { if (document.readyState === "loading") return null; return performance.getEntriesByType("resource").filter(function (e) {'
        ' return e.responseStatus === 0 && /^(script|link)$/.test(e.initiatorType) && e.name.indexOf(location.origin + "/") === 0; })'
        '.map(function (e) { return e.name.split("/").pop(); }).join(" "); })()')


def open_page(call, url, wait=60):
    """Opens url in the suite's tab, and once more, saying so, if the page lost files of its own or did not open. call(method, params) is the
    suite's own DevTools call and gives back the result. After that the suite waits for its page as before."""
    for turn in (1, 2):
        err, lost, t0 = (call('Page.navigate', {'url': url}) or {}).get('errorText'), None, time.time()
        while not err and lost is None and time.time() - t0 < wait:
            try: r = call('Runtime.evaluate', {'expression': LOST, 'returnByValue': True})
            except RuntimeError: r = {}      # some suites' call() raises while the page changes
            if 'exceptionDetails' in r: break       # a page that cannot say is left to the suite
            lost = r.get('result', {}).get('value')
            if lost is None: time.sleep(0.1)
        if not err and not lost: return
        what = 'did not open: ' + err if err else 'lost its own files: ' + lost[:200]     # (a starved browser can drop the first load of a new tab)
        print('  (%s: the test page %s%s)' % (url.split('/', 3)[-1][:120], what, '; opened once more' if turn == 1 else ''), flush=True)
        time.sleep(0.5)
    raise RuntimeError('the test page %s (twice): no result' % what)


K, NT, SH = ctypes.WinDLL('kernel32'), ctypes.WinDLL('ntdll'), ctypes.WinDLL('shell32')
K.OpenProcess.argtypes, K.OpenProcess.restype = [w.DWORD, w.BOOL, w.DWORD], w.HANDLE
K.CloseHandle.argtypes, K.WaitForSingleObject.argtypes = [w.HANDLE], [w.HANDLE, w.DWORD]
K.OpenThread.argtypes, K.OpenThread.restype = [w.DWORD, w.BOOL, w.DWORD], w.HANDLE
K.CreateToolhelp32Snapshot.argtypes, K.CreateToolhelp32Snapshot.restype = [w.DWORD, w.DWORD], w.HANDLE
K.Thread32First.argtypes = K.Thread32Next.argtypes = [w.HANDLE, ctypes.c_void_p]
K.SetThreadPriority.argtypes, K.TerminateProcess.argtypes = [w.HANDLE, ctypes.c_int], [w.HANDLE, w.UINT]
K.GetCurrentThread.restype, K.GetThreadPriority.argtypes = w.HANDLE, [w.HANDLE]
K.GetPriorityClass.argtypes, K.SetPriorityClass.argtypes = [w.HANDLE], [w.HANDLE, w.DWORD]
K.K32EnumProcesses.argtypes, K.LocalFree.argtypes = [ctypes.c_void_p, w.DWORD, ctypes.c_void_p], [ctypes.c_void_p]
NT.NtQueryInformationProcess.argtypes = [w.HANDLE, w.ULONG, ctypes.c_void_p, w.ULONG, ctypes.c_void_p]
SH.CommandLineToArgvW.argtypes, SH.CommandLineToArgvW.restype = [w.LPCWSTR, ctypes.c_void_p], ctypes.POINTER(w.LPWSTR)


class _Thread(ctypes.Structure): _fields_ = [(n, w.DWORD) for n in ('size', 'usage', 'tid', 'pid', 'base', 'delta', 'flags')]       # THREADENTRY32


def _seen(own):
    """The pids of all browser processes that the guard of this folder has seen, in memory that it shares with the suite. The first number says how many."""
    return (w.DWORD * 16384).from_buffer(mmap.mmap(-1, 65536, tagname='pnbserve ' + own.replace(os.sep, '/')))


def _own(folder):
    """The folder's full name if it is a suite's own: below the temp folder, in one that starts with pnb. Anything else is refused, because end()
    ends the browsers in it and deletes it: the temp folder itself would be every suite's browser."""
    temp, full = (os.path.normcase(os.path.abspath(x)) for x in (tempfile.gettempdir(), folder or '.'))
    if not os.path.isabs(folder or '') or not full.startswith(temp + os.sep) or os.sep + 'pnb' not in full[len(temp):]:
        raise ValueError("pnbserve: %r is no suite's own folder (%s\\pnb...)" % (folder, tempfile.gettempdir()))
    return full


def _text(buf): return ctypes.wstring_at(ctypes.c_void_p.from_buffer(buf, ctypes.sizeof(ctypes.c_void_p)).value or 0, w.USHORT.from_buffer(buf).value // 2)       # a UNICODE_STRING


def _split(line): n = ctypes.c_int(); a = SH.CommandLineToArgvW(line, ctypes.byref(n)); args = a[:n.value]; K.LocalFree(a); return args


def _args(pid):
    h, buf = K.OpenProcess(0x1000, False, pid), ctypes.create_string_buffer(70000)
    try: return [] if not h or NT.NtQueryInformationProcess(h, 60, buf, len(buf), None) else _split(_text(buf))
    finally: K.CloseHandle(h)


def _edges(folder, kin=()):
    """Every Edge or Chrome process whose profile (--user-data-dir) is this folder or lies in it: {pid: (main, kind)}, main being the pid of the browser's main
    process, which has started all others, and kind its --type=, '' for the main one. Each process of a browser names its profile. Read from the system
    directly, 0.05 s for 700 processes: WMI needs seconds, and many more on a busy PC. kin: pids that are known to be of this suite. One that is nearly gone
    has no command line any more, it is known by its pid or its parent's: {pid: (None, None)}."""
    ids, got, buf, info, out = (w.DWORD * 16384)(), w.DWORD(), ctypes.create_string_buffer(70000), (ctypes.c_size_t * 6)(), {}
    K.K32EnumProcesses(ids, ctypes.sizeof(ids), ctypes.byref(got))
    for pid in ids[:got.value // 4]:
        h = K.OpenProcess(0x101000, False, pid)       # SYNCHRONIZE, PROCESS_QUERY_LIMITED_INFORMATION: to read, no more
        if not h: continue
        read = NT.NtQueryInformationProcess(h, 60, buf, len(buf), None) & 0xffffffff        # ProcessCommandLineInformation
        line = '' if read else _text(buf); going = read == 0xc000010a and K.WaitForSingleObject(h, 0)       # STATUS_PROCESS_IS_TERMINATING, and it is not over yet
        parent = info[5] if (going or '--user-data-dir=' in line) and not NT.NtQueryInformationProcess(h, 0, info, ctypes.sizeof(info), None) else 0
        K.CloseHandle(h)
        if going and (pid in kin or parent in kin): out[pid] = None, None
        if '--user-data-dir=' not in line: continue
        args = _split(line)
        kind = ([x[7:] for x in args if x.startswith('--type=')] or [''])[0]        # (one of Edge's has a name of its own: identity_helper.exe)
        if not kind and os.path.basename(args[0]).lower() not in ('msedge.exe', 'chrome.exe'): continue      # a tool that starts a browser names the profile too
        for x in args:
            if x.startswith('--user-data-dir=') and (os.path.normcase(os.path.abspath(x[16:])) + os.sep).startswith(folder + os.sep): out[pid] = parent if kind else pid, kind
    return out


def _fair(pids):
    """These processes no longer come after every other program: normal class, and no thread below normal."""
    if not pids: return
    for pid in pids:
        h = K.OpenProcess(0x1200, False, pid)       # PROCESS_SET_INFORMATION, PROCESS_QUERY_LIMITED_INFORMATION
        if h and K.GetPriorityClass(h) in (0x40, 0x4000): K.SetPriorityClass(h, 0x20)       # idle or below normal -> normal
        if h: K.CloseHandle(h)
    _lift(pids, 0)


def _lift(pids, to=15):
    """Every thread of these processes to the highest priority below real time. The threads of an ended process must run once more before the process is
    gone, and Edge has some of the lowest priority: they come after every other program, even when the process itself gets a high priority class."""
    s = K.CreateToolhelp32Snapshot(4, 0); t = _Thread(ctypes.sizeof(_Thread)); more = K.Thread32First(s, ctypes.byref(t))       # TH32CS_SNAPTHREAD
    while more:
        h = K.OpenThread(0xc00, False, t.tid) if t.pid in pids else None        # THREAD_SET_LIMITED_INFORMATION, THREAD_QUERY_LIMITED_INFORMATION
        if h and (to or K.GetThreadPriority(h) < 0): K.SetThreadPriority(h, to)       # 15: THREAD_PRIORITY_TIME_CRITICAL
        if h: K.CloseHandle(h)
        more = K.Thread32Next(s, ctypes.byref(t))
    K.CloseHandle(s)


def end(folder, *procs, keep=False, wait=60, kin=()):
    """The end of a suite, in its `finally`: when this comes back, its browser is gone, and so are procs (its web server, a Popen) and the folder
    (with keep the folder stays). folder is the suite's own, with the browser's profile in it; no other browser is touched. (kin: see _edges)
    It ends those too that have closed by themselves and are still on their way out: on a full core they hold files of the folder for a minute and more.

    edge.kill() was not enough. It ends one process of about 15, and on a busy PC not even that: an ended process needs the CPU once more to go, and
    with all of it in use the browser stayed for minutes, with 0.4 to 1.2 GB and its files. So: every process of this profile, its threads lifted first
    (on a full core all gone after 1 to 4 s; without that some were there after a minute), and again until none is left."""
    own, t0, hs = _own(folder), time.time(), {}        # hs: pid -> its handle, held until all are gone
    procs = [p for p in procs if p]; kin = {os.getpid(), *kin, *(p.pid for p in procs)}; seen = [_seen(g) for g in GUARDS if (own + os.sep).startswith(g + os.sep)]
    me = K.GetCurrentThread(); was = K.GetThreadPriority(me); K.SetThreadPriority(me, 15)        # a second of work, that took up to 20 on a full PC
    try:
        while True:
            found = [p.pid for p in procs if p.poll() is None] + list(_edges(own, kin.union(hs, *(s[1:s[0] + 1] for s in seen))))
            for pid in found:
                h = K.OpenProcess(0x100001, False, pid) if pid not in hs else None        # SYNCHRONIZE, PROCESS_TERMINATE
                if h: hs[pid] = h
            left = [pid for pid in set(found) | set(hs) if pid not in hs or K.WaitForSingleObject(hs[pid], 0)]
            if not left or time.time() - t0 > wait: break
            _lift(left); till = time.time() + 0.5        # then once more: a process or a thread may have been born meanwhile
            for pid in left: K.TerminateProcess(hs.get(pid), 1)
            for pid in left: K.WaitForSingleObject(hs.get(pid), max(0, int(1000 * (till - time.time()))))
            time.sleep(0.02)
        for h in hs.values(): K.CloseHandle(h)
        if left: print('  (pnbserve.end: still running after %d s: %s)' % (wait, left), flush=True)
        for _ in range(50):
            if not keep: shutil.rmtree(own, ignore_errors=True)
            if keep or not os.path.isdir(own): break
            time.sleep(0.2)
        else: print('  (pnbserve.end: this folder cannot be deleted: %s)' % folder, flush=True); return       # (its guard tries again when the suite is gone)
        if keep: print('kept: ' + folder, flush=True)
        g = GUARDS.pop(own, None)
        if g:
            try: g.stdin.write(b'.'); g.stdin.close()       # nothing left to guard
            except OSError: pass
    finally: K.SetThreadPriority(me, was)


if __name__ == '__main__':
    if sys.argv[1] == 'watch': subprocess.Popen(SELF + ['guard'] + sys.argv[2:], stdin=0, **ALONE)       # and is gone: the guard has no parent any more
    elif sys.argv[1] == 'for':
        if K.WaitForSingleObject(K.OpenProcess(0x100000, False, int(sys.argv[3])), 0) != 258: raise SystemExit('pnbserve: no process has the pid ' + sys.argv[3])       # WAIT_TIMEOUT: it runs
        subprocess.Popen(SELF + ['guard', _own(sys.argv[2]), sys.argv[3], 'pid'], stdin=subprocess.DEVNULL, **ALONE)
    elif sys.argv[1] == 'guard': guard(sys.argv[2], int(sys.argv[3]), told=len(sys.argv) == 4)
    else: serve(int(sys.argv[1]), *sys.argv[2:4])
