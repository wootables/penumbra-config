import sys as _s
try: _s.stdout.reconfigure(encoding="utf-8")
except Exception: pass
"""Tiny WebDriver BiDi client for Firefox (stdlib only)."""
import socket, os, base64, json, struct, time

class WS:
    def __init__(self, host="127.0.0.1", port=9222, path="/session"):
        self.s = socket.create_connection((host, port), timeout=400)
        key = base64.b64encode(os.urandom(16)).decode()
        req = (f"GET {path} HTTP/1.1\r\nHost: {host}:{port}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
               f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n")
        self.s.sendall(req.encode())
        buf = b""
        while b"\r\n\r\n" not in buf:
            c = self.s.recv(4096)
            if not c: raise RuntimeError("handshake closed: %r" % buf)
            buf += c
        head, self.rest = buf.split(b"\r\n\r\n", 1)
        if b" 101 " not in head.split(b"\r\n")[0]:
            raise RuntimeError(head.decode(errors="replace"))
    def _recvn(self, n):
        while len(self.rest) < n:
            c = self.s.recv(1 << 20)
            if not c: raise RuntimeError("closed")
            self.rest += c
        d, self.rest = self.rest[:n], self.rest[n:]
        return d
    def send(self, text):
        p = text.encode()
        hdr = bytearray([0x81])
        n = len(p)
        if n < 126: hdr.append(0x80 | n)
        elif n < 65536: hdr.append(0x80 | 126); hdr += struct.pack(">H", n)
        else: hdr.append(0x80 | 127); hdr += struct.pack(">Q", n)
        m = os.urandom(4); hdr += m
        self.s.sendall(bytes(hdr) + bytes(b ^ m[i % 4] for i, b in enumerate(p)))
    def recv(self):
        msg = b""
        while True:
            b1, b2 = self._recvn(2)
            op, n = b1 & 0x0F, b2 & 0x7F
            if n == 126: n = struct.unpack(">H", self._recvn(2))[0]
            elif n == 127: n = struct.unpack(">Q", self._recvn(8))[0]
            if b2 & 0x80: mk = self._recvn(4)
            data = self._recvn(n)
            if op == 9: continue
            if op == 8: raise RuntimeError("ws closed")
            msg += data
            if b1 & 0x80: return msg.decode()

class Bidi:
    def __init__(self, port=9222):
        self.ws = WS(port=port); self.id = 0; self.events = []
        r = self.cmd("session.new", {"capabilities": {}})
        import atexit; atexit.register(self.close)
        self.ctx = self.top()
    def cmd(self, method, params=None, timeout=120):
        self.id += 1; mid = self.id
        self.ws.send(json.dumps({"id": mid, "method": method, "params": params or {}}))
        while True:
            m = json.loads(self.ws.recv())
            if m.get("id") == mid:
                if m.get("type") == "error": raise RuntimeError(f"{method}: {m.get('error')}: {m.get('message')}")
                return m.get("result")
            self.events.append(m)
    def top(self):
        t = self.cmd("browsingContext.getTree", {"maxDepth": 0})["contexts"]
        return t[0]["context"]
    def nav(self, url, wait="complete"):
        return self.cmd("browsingContext.navigate", {"context": self.ctx, "url": url, "wait": wait})
    def ev(self, js, await_promise=True):
        r = self.cmd("script.evaluate", {"expression": js, "target": {"context": self.ctx}, "awaitPromise": await_promise,
                                          "resultOwnership": "none", "serializationOptions": {"maxObjectDepth": 6}})
        if r.get("type") == "exception":
            d = r["exceptionDetails"]; return "EXCEPTION: " + str(d.get("text"))
        return unser(r["result"])
    def click(self, x, y, mods=()):
        acts = [{"type": "pointerMove", "x": int(x), "y": int(y)}, {"type": "pointerDown", "button": 0}, {"type": "pointerUp", "button": 0}]
        src = [{"type": "pointer", "id": "mouse", "parameters": {"pointerType": "mouse"}, "actions": acts}]
        if mods:
            ka = [{"type": "keyDown", "value": k} for k in mods] + [{"type": "pause"}, {"type": "pause"}] + [{"type": "keyUp", "value": k} for k in mods]
            src.insert(0, {"type": "key", "id": "kb", "actions": ka[:len(mods)] + [{"type": "pause"}] * 3 + ka[len(mods) + 2:]})
            src[1]["actions"] = [{"type": "pause"}] + acts
        self.cmd("input.performActions", {"context": self.ctx, "actions": src})
        self.cmd("input.releaseActions", {"context": self.ctx})
    def keys(self, seq):
        acts = []
        for k in seq: acts += [{"type": "keyDown", "value": k}, {"type": "keyUp", "value": k}]
        self.cmd("input.performActions", {"context": self.ctx, "actions": [{"type": "key", "id": "kb", "actions": acts}]})
    def shot(self, path):
        r = self.cmd("browsingContext.captureScreenshot", {"context": self.ctx})
        open(path, "wb").write(base64.b64decode(r["data"]))
    def close(self):
        if getattr(self, "_closed", False): return
        self._closed = True
        try: self.cmd("session.end")
        except Exception: pass

def unser(v):
    t = v.get("type")
    if t in ("string", "number", "boolean"): return v.get("value")
    if t in ("undefined", "null"): return None
    if t == "array": return [unser(x) for x in v.get("value", [])]
    if t == "object": return {(k if isinstance(k, str) else unser(k)): unser(x) for k, x in v.get("value", [])}
    return "<%s>" % t

CTRL, SHIFT, ALT, ESC, ENTER = "\uE009", "\uE008", "\uE00A", "\uE00C", "\uE007"
def chord(b, mods, key):
    acts = [{"type": "keyDown", "value": m} for m in mods] + [{"type": "keyDown", "value": key}, {"type": "keyUp", "value": key}] + [{"type": "keyUp", "value": m} for m in reversed(mods)]
    b.cmd("input.performActions", {"context": b.ctx, "actions": [{"type": "key", "id": "kb", "actions": acts}]})
    b.cmd("input.releaseActions", {"context": b.ctx})
def drag(b, x1, y1, x2, y2, steps=8, button=0):
    acts = [{"type": "pointerMove", "x": int(x1), "y": int(y1)}, {"type": "pointerDown", "button": button}]
    for i in range(1, steps + 1):
        acts.append({"type": "pointerMove", "x": int(x1 + (x2 - x1) * i / steps), "y": int(y1 + (y2 - y1) * i / steps), "duration": 30})
    acts.append({"type": "pointerUp", "button": button})
    b.cmd("input.performActions", {"context": b.ctx, "actions": [{"type": "pointer", "id": "mouse", "parameters": {"pointerType": "mouse"}, "actions": acts}]})
    b.cmd("input.releaseActions", {"context": b.ctx})
def mclick(b, x, y, mods=(), button=0):
    kb = [{"type": "keyDown", "value": m} for m in mods] + [{"type": "pause"}] * 3 + [{"type": "keyUp", "value": m} for m in mods]
    pt = [{"type": "pause"}] * len(mods) + [{"type": "pointerMove", "x": int(x), "y": int(y)}, {"type": "pointerDown", "button": button}, {"type": "pointerUp", "button": button}]
    src = [{"type": "pointer", "id": "mouse", "parameters": {"pointerType": "mouse"}, "actions": pt}]
    if mods: src.insert(0, {"type": "key", "id": "kb", "actions": kb})
    b.cmd("input.performActions", {"context": b.ctx, "actions": src})
    b.cmd("input.releaseActions", {"context": b.ctx})
