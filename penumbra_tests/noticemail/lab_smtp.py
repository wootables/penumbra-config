# A pretend mail server: takes every message, keeps it in out\, delivers nothing. An address with "refuse" in it is
# turned down, while out\DOWN exists it takes nothing ("not now"), and while out\SLOW exists each message takes a quarter second. usage: py -3 lab_smtp.py <port> <out folder>
import os, socketserver, sys, threading, time
port, out = int(sys.argv[1]), sys.argv[2]
os.makedirs(out, exist_ok=True)
lock = threading.Lock()
count = [0]
class H(socketserver.StreamRequestHandler):
    def say(self, s): self.wfile.write((s + '\r\n').encode())
    def handle(self):
        self.say('220 sink ready')
        frm, to = '', []
        while True:
            line = self.rfile.readline()
            if not line: return
            l = line.decode('latin-1').rstrip('\r\n'); u = l.upper()
            if u.startswith(('EHLO', 'HELO')): self.say('250 sink')
            elif u.startswith('MAIL FROM'): frm = l; self.say('250 ok')
            elif u.startswith('RCPT TO'):
                if os.path.exists(os.path.join(out, 'DOWN')): self.say('421 4.3.2 not taking mail now')
                elif 'refuse' in l: self.say('550 5.1.1 no such user here')
                else: to.append(l); self.say('250 ok')
            elif u == 'DATA':
                self.say('354 go')
                data = b''
                while True:
                    d = self.rfile.readline()
                    if d in (b'.\r\n', b'.\n', b''): break
                    data += d[1:] if d.startswith(b'..') else d
                if os.path.exists(os.path.join(out, 'SLOW')): time.sleep(.25)
                with lock:
                    count[0] += 1; n = count[0]
                with open(os.path.join(out, '%05d.eml' % n), 'wb') as f: f.write((frm + '\r\n' + '\r\n'.join(to) + '\r\n\r\n').encode('latin-1') + data)
                self.say('250 taken')
            elif u == 'RSET': frm, to = '', []; self.say('250 ok')
            elif u == 'QUIT': self.say('221 bye'); return
            else: self.say('250 ok')
class S(socketserver.ThreadingTCPServer):
    allow_reuse_address = True; daemon_threads = True
S(('127.0.0.1', port), H).serve_forever()
