# Runs JavaScript with Windows' own chakra.dll (the JsRT hosting API) from Python: no browser, no network.
# usage: py -3 -I jsrt.py file1.js [file2.js ...]   (the files are run in order in one context; print(...) writes a line)
import ctypes, sys, os
from ctypes import c_void_p, c_uint, c_int, c_size_t, byref, POINTER, c_wchar_p, c_ushort
lib = ctypes.WinDLL('chakra.dll')
JsRef = c_void_p
NATIVE = ctypes.WINFUNCTYPE(c_void_p, c_void_p, ctypes.c_bool, POINTER(c_void_p), c_ushort, c_void_p)
def chk(e, what=''):
    if e != 0:
        raise RuntimeError('JsRT error 0x%x %s' % (e, what))
class RT:
    def __init__(self):
        self.rt = c_void_p()
        chk(lib.JsCreateRuntime(0, None, byref(self.rt)), 'runtime')
        self.ctx = c_void_p()
        chk(lib.JsCreateContext(self.rt, byref(self.ctx)), 'context')
        chk(lib.JsSetCurrentContext(self.ctx), 'setctx')
        self._keep = []
        self.fn('print', self._print)
    def tostr(self, v):
        s = c_void_p()
        chk(lib.JsConvertValueToString(v, byref(s)), 'tostr')
        p = c_void_p(); n = c_size_t()
        chk(lib.JsStringToPointer(s, byref(p), byref(n)), 'ptr')
        raw = ctypes.string_at(p.value, n.value * 2) if n.value else b''
        return raw.decode('utf-16-le', 'surrogatepass')
    def _print(self, args):
        sys.stdout.buffer.write((' '.join(args) + '\n').encode('utf-8', 'replace')); sys.stdout.flush()
    def fn(self, name, py):
        def cb(callee, is_new, argv, argc, state):
            args = [self.tostr(c_void_p(argv[i])) for i in range(1, argc)]
            r = py(args)
            out = c_void_p()
            if r is None:
                lib.JsGetUndefinedValue(byref(out))
            else:
                r = str(r); lib.JsPointerToString(ctypes.c_wchar_p(r), c_size_t(len(r.encode('utf-16-le')) // 2), byref(out))
            return out.value
        c = NATIVE(cb); self._keep.append(c)
        f = c_void_p(); chk(lib.JsCreateFunction(c, None, byref(f)), 'fn')
        g = c_void_p(); chk(lib.JsGetGlobalObject(byref(g)))
        pid = c_void_p(); chk(lib.JsGetPropertyIdFromName(ctypes.c_wchar_p(name), byref(pid)))
        chk(lib.JsSetProperty(g, pid, f, ctypes.c_bool(True)))
    def run(self, src, name='script'):
        src = src.replace(chr(0), '\\u0000'); res = c_void_p()
        e = lib.JsRunScript(ctypes.c_wchar_p(src), c_size_t(0), ctypes.c_wchar_p(name), byref(res))
        if e != 0:
            ex = c_void_p()
            if lib.JsGetAndClearException(byref(ex)) == 0:
                msg = self.tostr(ex)
                for prop in ('stack', 'line', 'column'):
                    pid = c_void_p(); lib.JsGetPropertyIdFromName(ctypes.c_wchar_p(prop), byref(pid))
                    v = c_void_p()
                    if lib.JsGetProperty(ex, pid, byref(v)) == 0:
                        try: msg += '\n  ' + prop + ': ' + self.tostr(v)
                        except Exception: pass
                raise RuntimeError('JS error 0x%x in %s: %s' % (e, name, msg))
            raise RuntimeError('JS error 0x%x in %s' % (e, name))
        return self.tostr(res)
if __name__ == '__main__':
    rt = RT()
    for f in sys.argv[1:]:
        rt.run(open(f, encoding='utf-8', errors='replace', newline='').read(), os.path.basename(f))
