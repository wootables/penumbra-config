# =============================================================================
# ROWSAVE: a MySQL of the suite's own (2026-12-23), for the scripts that write to OCC
#
# The server's own mysqld 8.0 (the program OCC's data runs on) with an EMPTY data folder in %TEMP%, on 127.0.0.1 only. OCC's
# tables are made in it exactly as they are there (MyISAM, ucs2, no transactions) and filled with made-up people. OCC's own
# database is never opened: nothing here knows its address or its login.
#   My(base, php_dir, data=None)   base: a folder with bin\mysqld.exe and share\; data: an initialized data folder to use again
#   .occ(name) -> Occ              one database with OCC's tables; .q(sql, args) runs one statement in it as root
# =============================================================================
import json, os, shutil, socket, subprocess, sys, tempfile, threading, time
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from stage import tied
BASE = r'\\oitras.oit.ncsu.edu\c$\Program Files\MySQL\MySQL Server 8.0'
NOWIN = getattr(subprocess, 'CREATE_NO_WINDOW', 0)
SIZES = ['--innodb-buffer-pool-size=32M', '--innodb-log-file-size=4M', '--innodb-log-files-in-group=2']
FAST = ['--skip-log-bin', '--innodb-doublewrite=OFF', '--innodb-flush-log-at-trx-commit=0', '--innodb-flush-method=normal', '--performance-schema=OFF']   # it need not survive a power cut
NEEDS = ['bin/' + n for n in ('mysqld.exe', 'libcrypto-1_1-x64.dll', 'libssl-1_1-x64.dll', 'libmecab.dll', 'libprotobuf.dll', 'libprotobuf-lite.dll')]

PIPE = r'''<?php
// one JSON line in: {"db", "sql", "args"}; one out: {"rows", "n"} or {"error"}
$d = new PDO('mysql:host=127.0.0.1;port=' . $argv[1] . ';charset=utf8mb4', 'root', '', array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_STRINGIFY_FETCHES => true));
while (($l = fgets(STDIN)) !== false) {
    $j = json_decode($l, true);
    try {
        if ($j['db'] !== '') $d->exec('USE `' . $j['db'] . '`');
        $st = $d->prepare($j['sql']); $st->execute($j['args']);
        $o = array('rows' => $st->columnCount() ? $st->fetchAll(PDO::FETCH_NUM) : array(), 'n' => $st->rowCount());
    } catch (PDOException $e) { $o = array('error' => $e->getMessage()); }
    echo json_encode($o, JSON_INVALID_UTF8_SUBSTITUTE), "\n"; flush();
}
'''

OCC = '''
CREATE TABLE unit (unit_id int NOT NULL, unit_name varchar(100) DEFAULT NULL, PRIMARY KEY (unit_id)) ENGINE=MyISAM DEFAULT CHARSET=ucs2 COLLATE=ucs2_unicode_ci;
CREATE TABLE personal_info (person_id int unsigned NOT NULL AUTO_INCREMENT, last_name varchar(50) DEFAULT NULL, middle_initial char(1) DEFAULT NULL,
  first_name varchar(50) DEFAULT NULL, ps_id varchar(9) DEFAULT NULL, unit_id int DEFAULT 0, dob date DEFAULT NULL, supervisor varchar(100) DEFAULT NULL,
  unity_id varchar(8) DEFAULT NULL, separation date DEFAULT NULL, PRIMARY KEY (person_id), KEY last_name (last_name)) ENGINE=MyISAM DEFAULT CHARSET=ucs2 COLLATE=ucs2_unicode_ci;
CREATE TABLE animal_contact (animal_contact_id int unsigned NOT NULL AUTO_INCREMENT, person_id int unsigned NOT NULL DEFAULT 0, rcvd_acf tinyint DEFAULT NULL,
  rcvd_acf_date date DEFAULT NULL, waived tinyint DEFAULT NULL, report_mailed date DEFAULT NULL, acf_comments varchar(250) DEFAULT NULL, billed_ehs_date date DEFAULT NULL,
  amt_billed decimal(7,2) DEFAULT 0.00, billing_comments varchar(250) DEFAULT NULL, PRIMARY KEY (animal_contact_id), KEY person_id (person_id)) ENGINE=MyISAM DEFAULT CHARSET=ucs2 COLLATE=ucs2_unicode_ci;
CREATE TABLE immunization (immunization_id int unsigned NOT NULL AUTO_INCREMENT, person_id int unsigned NOT NULL DEFAULT 0, immunization_type varchar(15) DEFAULT NULL,
  immunization_date varchar(10) DEFAULT NULL, immunization_comments varchar(250) DEFAULT NULL, PRIMARY KEY (immunization_id)) ENGINE=MyISAM DEFAULT CHARSET=ucs2 COLLATE=ucs2_unicode_ci;
INSERT INTO unit VALUES (1, 'Animal Science'), (2, 'Applied Ecology'), (3, 'Chemistry'), (4, 'Food Science'), (5, 'Field Labs'), (6, 'Field Labs'), (7, ' Plant  Pathology'), (8, '4021'), (4021, 'Numbered 4021');
INSERT INTO personal_info (person_id, last_name, middle_initial, first_name, ps_id, unit_id, dob, supervisor, unity_id) VALUES
  (11, 'Adams', 'Q', 'Ruth', '000111222', 1, '1980-04-05', 'Pat Lead', ''), (12, 'Baker', '', ' Tom ', '4455', 3, NULL, '', ''),
  (13, 'Garc\u00eda', '', 'Ana', '', 0, '1975-01-02', '', ''), (14, 'Ortiz', '', 'Lee', '', 2, '1990-09-09', '', '');
INSERT INTO animal_contact (animal_contact_id, person_id, rcvd_acf, rcvd_acf_date, waived, acf_comments, amt_billed, billing_comments) VALUES
  (21, 11, 1, '2025-02-03', 0, 'On file', 28, ''), (22, 13, 0, NULL, 0, 'Asked twice', 0, ''), (23, 13, 0, NULL, 0, 'Second record', 0, ''), (24, 14, 0, '2026-10-01', 0, '', 0, '')
'''

def free():
    s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p

class My:
    def __init__(self, base, php_cmd, data=None):
        self.top = tempfile.mkdtemp(prefix='pnb_rowsave_my_'); self.lock = threading.Lock(); self.p = self.sql = None
        try:
            if base[:2] in ('\\\\', '//'):   # started over the network it takes minutes: its program first (60 MB)
                far, base = base, os.path.join(self.top, 'mysql'); os.makedirs(os.path.join(base, 'bin'))
                for f in NEEDS: shutil.copyfile(os.path.join(far, f), os.path.join(base, f))
                for d in ('charsets', 'english'): shutil.copytree(os.path.join(far, 'share', d), os.path.join(base, 'share', d))
            exe = os.path.join(base, 'bin', 'mysqld.exe'); common = [exe, '--no-defaults', '--basedir=' + base] + SIZES + FAST
            if data is None:
                data = os.path.join(self.top, 'data'); os.makedirs(data)
                r = subprocess.run(common + ['--initialize-insecure', '--datadir=' + data, '--log-error=' + os.path.join(self.top, 'init.log')], creationflags=NOWIN, timeout=240)
                if r.returncode: raise SystemExit('MySQL would not set up a data folder: ' + open(os.path.join(self.top, 'init.log'), errors='replace').read()[-400:])
            self.port = free()
            self.p = tied(subprocess.Popen(common + ['--datadir=' + data, '--port=%d' % self.port, '--bind-address=127.0.0.1', '--mysqlx=OFF',
                '--sql-mode=', '--log-error=' + os.path.join(self.top, 'my.log')], creationflags=NOWIN, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL))
            for _ in range(600):   # sql_mode is empty on purpose: the loosest a server can be, so that the helper's own setting is what is tested
                try: socket.create_connection(('127.0.0.1', self.port), 0.3).close(); break
                except OSError:
                    if self.p.poll() is not None: raise SystemExit('MySQL would not start: ' + open(os.path.join(self.top, 'my.log'), errors='replace').read()[-400:])
                    time.sleep(0.1)
            pipe = os.path.join(self.top, 'pipe.php'); open(pipe, 'w', encoding='utf-8').write(PIPE)
            self.sql = tied(subprocess.Popen(php_cmd + [pipe, str(self.port)], stdin=subprocess.PIPE, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, creationflags=NOWIN))
            for u, p in (('occ_form', 'form-pw'), ('occ_read', 'read-pw')):
                self.q('', "DROP USER IF EXISTS '%s'@'%%'" % u); self.q('', "CREATE USER '%s'@'%%' IDENTIFIED WITH mysql_native_password BY '%s'" % (u, p))
        except BaseException: self.stop(); raise
    def q(self, db, sql, args=()):
        with self.lock:
            self.sql.stdin.write((json.dumps({'db': db, 'sql': sql, 'args': list(args)}) + '\n').encode()); self.sql.stdin.flush()
            l = self.sql.stdout.readline()
        o = json.loads(l) if l.strip() else {'error': 'no answer'}
        if 'error' in o: raise RuntimeError(o['error'] + ' in ' + sql[:120])
        return [tuple(r) for r in o['rows']] if o['rows'] else o['n']
    def occ(self, name): return Occ(self, name)
    def stop(self):
        try:
            if self.sql and self.p and self.p.poll() is None: self.q('', 'SHUTDOWN'); self.p.wait(20)
        except Exception: pass
        for x in (self.sql, self.p):
            if x and x.poll() is None: x.kill(); x.wait()
        for _ in range(20):
            shutil.rmtree(self.top, ignore_errors=True)
            if not os.path.exists(self.top): break
            time.sleep(0.3)

class Occ:
    """One database with OCC's tables. occ_form may do in it what the old form's login may (SELECT, INSERT, UPDATE, DELETE); occ_read may only read."""
    def __init__(self, my, name):
        self.my, self.name = my, name
        my.q('', 'DROP DATABASE IF EXISTS `%s`' % name); my.q('', 'CREATE DATABASE `%s` DEFAULT CHARSET=ucs2 COLLATE=ucs2_unicode_ci' % name)
        for s in OCC.split(';\n'):
            if s.strip(): self.q(s.strip())
        for t in ('personal_info', 'animal_contact', 'immunization', 'unit'):
            my.q('', "GRANT SELECT, INSERT, UPDATE, DELETE ON `%s`.`%s` TO 'occ_form'@'%%'" % (name, t)); my.q('', "GRANT SELECT ON `%s`.`%s` TO 'occ_read'@'%%'" % (name, t))
    def q(self, sql, args=()): return self.my.q(self.name, sql, args)
    def dsn(self): return 'mysql:host=127.0.0.1;port=%d;dbname=%s;charset=utf8mb4' % (self.my.port, self.name)
    def drop(self): self.my.q('', 'DROP DATABASE IF EXISTS `%s`' % self.name)
