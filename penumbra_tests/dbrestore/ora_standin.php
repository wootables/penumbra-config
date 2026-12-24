<?php
/**
 * An Oracle stand-in for the restore suite: schema NC_REPORTING in an SQLite database in memory, behind the same small
 * door as DbRestoreOci. It answers the SQL db_backup_job.php and db_restore_job.php send - the dictionary views from its
 * own notes of the tables, everything else from real tables with real keys and links - and refuses what Oracle refuses:
 *
 *   ''                   is NULL, only EMPTY_CLOB() is an empty text (ORA-01400 from a NOT NULL column otherwise)
 *   GENERATED ALWAYS     takes no row that brings its own number (ORA-32795)
 *   DDL                  commits what is open
 *   a READ ONLY session  and the read account write nothing (ORA-01456, ORA-01031)
 *   names                of constraints and indexes are one to a schema (ORA-02264, ORA-00955)
 *   a bind               that is not in the statement (ORA-01036), a long one after a LOB (ORA-24816)
 *   DBMS_LOB.SUBSTR      that starts inside an emoji (ORA-22831); one that ends inside an emoji comes back short
 *   a text               that is no number, date or hex where one is wanted
 *
 * Tables are made from CREATE TABLE as DBMS_METADATA prints it, and printed that way again.
 */
class OraStandIn {
    public $t = array();                    // table => notes, see table()
    public $now = '2026-12-16 14:00:00';
    public $reader = false;                 // the app's read account
    public $sql = array();                  // what was asked, in short
    public $on = null;                      // callable(string sql): may throw, for one statement to fail
    public $spoil = null;                   // callable(table, row) -> row: a trigger that changes what goes in
    public $free = '9000000000', $quota = null;   // bytes in the tablespace; the account's limit in it
    public $limit = null;                   // how long one call may take, ms
    public $longs = true, $batched = 0;     // does an array take texts over 4000 bytes; rows that came in arrays
    private $db, $open = false, $ro = false, $seq = 0, $sys = 0;

    function __construct() {
        $this->db = new Pdo\Sqlite('sqlite::memory:');
        $this->db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
        $this->db->exec('ATTACH \':memory:\' AS "NC_REPORTING"');
        $this->db->exec('PRAGMA foreign_keys = ON');
        $want = function ($re, $err) { return function ($v) use ($re, $err) { if ($v === null || preg_match($re, (string)$v)) return $v; throw new Exception($err); }; };
        $d = '\d{4}-\d\d-\d\d \d\d:\d\d:\d\d';
        $f = array(
            'TO_DATE'         => $want("/^$d$/", 'ORA-01861: literal does not match format string'),
            'TO_TIMESTAMP'    => $want("/^$d\\.\\d{6}$/", 'ORA-01861: literal does not match format string'),
            'TO_TIMESTAMP_TZ' => $want("/^$d\\.\\d{6} [+-]\\d\\d:\\d\\d$/", 'ORA-01861: literal does not match format string'),
            'TO_NUMBER'       => array('OraStandIn', 'number'),
            'HEXTORAW'        => function ($v) { if ($v === null) return null; if (strlen($v) % 2 || !ctype_xdigit($v)) throw new Exception('ORA-01465: invalid hex number'); return hex2bin($v); },
            'RAWTOHEX'        => function ($v) { return $v === null ? null : strtoupper(bin2hex($v)); },
            'EMPTY_CLOB'      => function () { return ''; },
            'EMPTY_BLOB'      => function () { return ''; },
            'LENGTH2'         => function ($v) { return $v === null || $v === '' ? null : self::units($v); },
            'DBMS_LOB_GETLENGTH' => function ($v) { return $v === null ? null : self::units($v); },
            'DBMS_LOB_SUBSTR' => array('OraStandIn', 'slice'),
        );
        foreach ($f as $n => $fn) $this->db->createFunction($n, $fn, -1);
    }

    // ------------------------------------------------------------------ the door (DbRestoreOci)
    function formats() {}
    function begin() { $this->ro = true; }
    function end() { if ($this->open) { $this->db->rollBack(); $this->open = false; } $this->ro = false; }
    function close() { $this->end(); }
    function timeout($ms) { $this->limit = $ms; }
    function commit() { if ($this->open) { $this->db->commit(); $this->open = false; } }

    function plain($sql) {
        $this->heard($sql);
        if (preg_match('/^(ALTER SESSION|SET TRANSACTION|BEGIN DBMS_METADATA)/', $sql)) return;
        if ($this->ro) throw new Exception('ORA-01456: may not perform insert/delete/update operation inside a READ ONLY transaction');
        if ($this->reader) throw new Exception('ORA-01031: insufficient privileges');
        $this->commit();
        $this->ddl(trim($sql));
    }
    function all($sql, array $b = array()) {
        $this->heard($sql);
        if (strpos($sql, 'ALL_') === false) throw new Exception("stand-in: all() is for the dictionary: $sql");
        return $this->dictionary($sql, $b);
    }
    function value($sql, array $b = array()) {
        if (strpos($sql, 'GET_DDL') !== false) { $this->heard($sql . ' ' . $b[':n']); return $this->printed($b[':k'], $b[':n']); }
        if (strpos($sql, 'CURRENT_TIMESTAMP') !== false) return $this->now;
        if (strpos($sql, 'FROM USER_FREE_SPACE') !== false) return $this->free;
        if (strpos($sql, 'FROM USER_TS_QUOTAS') !== false) return $this->quota;
        if (strpos($sql, 'ALL_SEQUENCES') !== false) { foreach ($this->t as $x) if ($x['id'] && $x['id']['seq'] === $b[':s']) return (string)$x['id']['last']; return null; }
        foreach ($this->rows($sql, $b) as $r) return $r[0];
        return null;
    }
    function rows($sql, array $b = array(), $prefetch = 500) {
        $this->heard($sql);
        if (strpos($sql, ' FOR UPDATE') !== false) $this->write();
        $st = $this->ask($sql, array_map(function ($v) { return array('s', $v, ''); }, $b));
        try { while (($r = $st->fetch(PDO::FETCH_NUM)) !== false) yield array_map(function ($v) { return $v === null ? null : (string)$v; }, $r); }
        finally { $st->closeCursor(); }
    }
    function dml($sql, array $b) {
        $this->heard($sql); $this->write();
        $lob = null;
        preg_match_all('/:\w+/', $sql, $m);
        foreach ($m[0] as $n) {
            if (!isset($b[$n])) continue;
            if ($b[$n][0] === 'l') $lob = $n; elseif ($lob !== null && strlen((string)$b[$n][1]) > 1333) throw new Exception('ORA-24816: Expanded non LONG bind data supplied after actual LONG or LOB column');
        }
        return $this->put($sql, $b);
    }
    function bulk($sql, array $a, $n) {
        $this->heard($sql); $this->write();
        if (!preg_match('/^BEGIN FORALL i IN 1 \.\. :n (INSERT .*); END;$/s', $sql, $m)) throw new Exception('PLS-00103: ' . $sql);
        $one = preg_replace('/(:c\d+)\(i\)/', '$1', $m[1]);
        // an array of texts: no text over 32767 bytes, the ones over 4000 last; a statement that fails leaves nothing of itself
        preg_match_all('/:c\d+/', $one, $m); $lob = false;
        foreach ($m[0] as $k) {
            if (count($a[$k]) !== $n) throw new Exception('ORA-06502: PL/SQL: numeric or value error');
            $len = max(array_map('strlen', array_map('strval', $a[$k])));
            if ($len > 32767) throw new Exception('ORA-06502: PL/SQL: numeric or value error: character string buffer too small');
            if ($len > 4000) $lob = true; elseif ($lob && $len > 1333) throw new Exception('ORA-24816: Expanded non LONG bind data supplied after actual LONG or LOB column');
        }
        if ($lob && !$this->longs) throw new Exception('ORA-01461: can bind a LONG value only for insert into a LONG column');
        $this->db->exec('SAVEPOINT one');
        try { for ($i = 0; $i < $n; $i++) { $b = array(); foreach ($a as $k => $v) $b[$k] = array('s', $v[$i], ''); $this->put($one, $b); } }
        catch (Throwable $e) { $this->db->exec('ROLLBACK TO one'); throw $e; }
        finally { $this->db->exec('RELEASE one'); }
        $this->batched += $n;
    }

    // ------------------------------------------------------------------ for the suite
    /** The app adds a row and lets the table number it. Returns the number. */
    function add($table, array $row) {
        $x =& $this->t[$table]; $id = $x['id'];
        if ($id && !isset($row[$id['col']])) { $row = array($id['col'] => (string)$id['last']) + $row; $x['id']['last']++; }
        $this->row($table, $row);
        return $id ? $row[$id['col']] : null;
    }
    /** A row as it is (an empty text too), whatever the identity says. Not committed. */
    function row($table, array $row) {
        $this->write(); $c = array(); $v = array(); $b = array(); $i = 0;
        foreach ($row as $n => $x) { $c[] = '"' . $n . '"'; $b[':c' . $i] = $x; $v[] = $this->t[$table]['cols'][$n]['type'] === 'NUMBER' ? "TO_NUMBER(:c$i)" : ":c$i"; $i++; }
        $st = $this->db->prepare('INSERT INTO "NC_REPORTING"."' . $table . '" (' . implode(', ', $c) . ') VALUES (' . implode(', ', $v) . ')');
        foreach ($b as $k => $x) $st->bindValue($k, $x, $x === null ? PDO::PARAM_NULL : PDO::PARAM_STR);
        $st->execute();
    }
    /** SQL of the suite's own, committed. Returns the rows it touched. */
    function run($sql) { $n = $this->db->exec($sql); return $n; }
    /** Everything in a table, in no order that matters: one string a row, sorted. */
    function content($table) {
        $c = array(); foreach ($this->t[$table]['cols'] as $n => $x) $c[] = '"' . $n . '"';
        $out = array();
        foreach ($this->db->query('SELECT ' . implode(', ', $c) . ' FROM "NC_REPORTING"."' . $table . '"', PDO::FETCH_NUM) as $r) $out[] = serialize(array_map(function ($v) { return $v === null ? null : (string)$v; }, $r));
        sort($out, SORT_STRING);
        return $out;
    }
    function get($sql) { $r = $this->db->query($sql)->fetch(PDO::FETCH_NUM); return $r === false ? null : ($r[0] === null ? null : (string)$r[0]); }

    // ------------------------------------------------------------------ inside
    private function heard($sql) { $this->sql[] = $sql; if ($this->on) call_user_func($this->on, $sql); }
    private function write() {
        if ($this->ro) throw new Exception('ORA-01456: may not perform insert/delete/update operation inside a READ ONLY transaction');
        if ($this->reader) throw new Exception('ORA-01031: insufficient privileges');
        if (!$this->open) { $this->db->beginTransaction(); $this->open = true; }
    }
    private function put($sql, array $b) {
        if (preg_match('/^INSERT INTO "NC_REPORTING"\."([^"]+)" \(([^)]*)\)/', $sql, $m)) {
            $x = $this->t[$m[1]]; $cols = explode(', ', str_replace('"', '', $m[2]));
            if ($x['id'] && $x['id']['type'] === 'ALWAYS' && in_array($x['id']['col'], $cols, true)) throw new Exception('ORA-32795: cannot insert into a generated always identity column');
            foreach ($cols as $c) if ($x['cols'][$c]['virt'] !== null) throw new Exception('ORA-54013: INSERT operation disallowed on virtual columns');
            if ($this->spoil) $b = call_user_func($this->spoil, $m[1], $b);
        }
        return $this->ask($sql, $b)->rowCount();
    }
    private function ask($sql, array $b) {
        $sql = strtr($sql, array('DBMS_LOB.SUBSTR(' => 'DBMS_LOB_SUBSTR(', 'DBMS_LOB.GETLENGTH(' => 'DBMS_LOB_GETLENGTH(', ' FOR UPDATE WAIT 15' => ''));
        $sql = preg_replace('/^((?:DELETE FROM|UPDATE) ("[^"]+"\."[^"]+").*? WHERE )(.*?)(?: AND )?ROWNUM <= (\d+)$/s', '$1rowid IN (SELECT rowid FROM $2 WHERE ($3) LIMIT $4)', $sql);
        $sql = str_replace('WHERE ()', 'WHERE 1', $sql);
        $sql = preg_replace('/^(SELECT .*) WHERE ROWNUM <= (\d+)$/s', '$1 LIMIT $2', $sql);
        $st = $this->db->prepare($sql);
        foreach ($b as $k => $v) {
            if (!preg_match('/' . $k . '\b/', $sql)) throw new Exception('ORA-01036: illegal variable name/number ' . $k);
            if ($v[0] !== 'l' && $v[1] === '') $v[1] = null;
            $st->bindValue($k, $v[1], $v[1] === null ? PDO::PARAM_NULL : ($v[2] === 'BLOB' ? PDO::PARAM_LOB : PDO::PARAM_STR));
        }
        $st->execute();
        return $st;
    }

    static function number($v) {
        if ($v === null) return null;
        if (!preg_match('/^-?(\d+(\.\d+)?|\.\d+)(E[+-]?\d+)?$/', (string)$v)) throw new Exception('ORA-01722: invalid number');
        if (preg_match('/^-?\d{1,18}$/', (string)$v)) return (int)$v;
        return preg_replace(array('/(\.\d*?)0+$/', '/\.$/', '/^(-?)0+\./'), array('$1', '', '$1.'), (string)$v);   // as Oracle prints it
    }
    static function units($s) { return preg_match('/[^\x00-\x7f]/', $s) ? intdiv(strlen(iconv('UTF-8', 'UTF-16BE', $s)), 2) : strlen($s); }
    static function slice($s, $n, $p) {
        if ($s === null || $s === '') return null;
        if (!preg_match('/[^\x00-\x7f]/', $s)) { $r = substr($s, $p - 1, $n); return $r === '' ? null : $r; }
        $u = iconv('UTF-8', 'UTF-16BE', $s); $r = substr($u, 2 * ($p - 1), 2 * $n);
        if ($r === '') return null;
        if ((ord($r[0]) & 0xFC) === 0xDC) throw new Exception('ORA-22831: Offset or offset+amount does not land on character boundary');
        if ((ord($r[strlen($r) - 2]) & 0xFC) === 0xD8) $r = substr($r, 0, -2);
        return iconv('UTF-16BE', 'UTF-8', $r);
    }

    private function ddl($sql) {
        $q = '"NC_REPORTING"\."([^"]+)"'; $list = function ($s) { return explode(', ', str_replace('"', '', $s)); };
        if (preg_match("/^CREATE TABLE $q\\s*\\((.*)\\)\\s*$/s", $sql, $m)) return $this->create($m[1], $m[2]);
        if (preg_match("/^CREATE (UNIQUE )?INDEX $q ON $q \\(([^)]*)\\)/", $sql, $m)) {
            $this->fresh($m[2]);
            $this->t[$m[3]]['ix'][$m[2]] = array('unique' => $m[1] !== '', 'cols' => $list($m[4]));
            return $m[1] !== '' ? $this->rebuild($m[3]) : null;
        }
        if (preg_match("/^ALTER TABLE $q ADD CONSTRAINT \"([^\"]+)\" FOREIGN KEY \\(([^)]*)\\) REFERENCES $q \\(([^)]*)\\)(?: ON DELETE (CASCADE|SET NULL))?$/", $sql, $m)) {
            $this->here($m[1]); $this->here($m[4]); $this->fresh($m[2]);
            $this->t[$m[1]]['fk'][$m[2]] = array('cols' => $list($m[3]), 'parent' => $m[4], 'pcols' => $list($m[5]), 'rule' => isset($m[6]) ? $m[6] : 'NO ACTION');
            return $this->rebuild($m[1]);
        }
        if (preg_match("/^ALTER TABLE $q MODIFY \\(\"([^\"]+)\" GENERATED (ALWAYS|BY DEFAULT)( ON NULL)? AS IDENTITY( \\(START WITH (LIMIT VALUE|\\d+)\\))?\\)$/", $sql, $m)) {
            $this->here($m[1]); $id =& $this->t[$m[1]]['id'];
            if (!$id || $id['col'] !== $m[2]) throw new Exception('ORA-30673: column to be modified is not an identity column');
            $id['type'] = $m[3]; $id['onnull'] = ($m[3] === 'ALWAYS' ? $id['onnull'] : !empty($m[4]));
            if (isset($m[6]) && ctype_digit($m[6])) $id['last'] = (int)$m[6];                 // (2026-12-23, fsweep)
            elseif (isset($m[5]) && $m[5] !== '') $id['last'] = 1 + (int)$this->get('SELECT MAX("' . $m[2] . '") FROM "NC_REPORTING"."' . $m[1] . '"');
            return;
        }
        if (preg_match("/^COMMENT ON TABLE $q IS '(.*)'$/s", $sql, $m)) { $this->here($m[1]); $this->t[$m[1]]['comment'] = str_replace("''", "'", $m[2]); return; }
        if (preg_match("/^COMMENT ON COLUMN $q\\.\"([^\"]+)\" IS '(.*)'$/s", $sql, $m)) { $this->here($m[1]); $this->t[$m[1]]['said'][$m[2]] = str_replace("''", "'", $m[3]); return; }
        if (preg_match("/^GRANT (\\w+) ON $q TO \"([^\"]+)\"( WITH GRANT OPTION)?$/", $sql, $m)) { $this->here($m[2]); $this->t[$m[2]]['grants'][] = array($m[3], $m[1], isset($m[4]) ? 'YES' : 'NO'); return; }
        if (preg_match("/^CREATE OR REPLACE (?:EDITIONABLE )?TRIGGER $q\\s.*? ON $q/s", $sql, $m)) { $this->here($m[2]); $this->t[$m[2]]['trg'][$m[1]] = $sql; return; }
        if (preg_match("/^ALTER TRIGGER $q ENABLE$/", $sql, $m)) { foreach ($this->t as $x) if (isset($x['trg'][$m[1]])) return; throw new Exception('ORA-04080: trigger does not exist'); }
        if (preg_match("/^DROP TABLE $q CASCADE CONSTRAINTS PURGE$/", $sql, $m)) {
            $this->here($m[1]);
            $this->off(function () use ($m) { $this->db->exec('DROP TABLE "NC_REPORTING"."' . $m[1] . '"'); });
            unset($this->t[$m[1]]);
            foreach ($this->t as $n => $x) foreach ($x['fk'] as $k => $f) if ($f['parent'] === $m[1]) { unset($this->t[$n]['fk'][$k]); $this->rebuild($n); }
            return;
        }
        throw new Exception("ORA-00900: invalid SQL statement (stand-in): $sql");
    }
    private function here($t) { if (!isset($this->t[$t])) throw new Exception("ORA-00942: table or view does not exist ($t)"); }
    private function fresh($name) {
        foreach ($this->t as $x) {
            if (isset($x['fk'][$name]) || isset($x['uq'][$name]) || ($x['pk'] && $x['pk']['name'] === $name)) throw new Exception("ORA-02264: name already used by an existing constraint ($name)");
            if (isset($x['ix'][$name])) throw new Exception("ORA-00955: name is already used by an existing object ($name)");
        }
    }
    private function create($name, $body) {
        if (isset($this->t[$name])) throw new Exception("ORA-00955: name is already used by an existing object ($name)");
        $x = array('cols' => array(), 'pk' => null, 'uq' => array(), 'fk' => array(), 'ix' => array(), 'id' => null, 'comment' => null, 'said' => array(), 'grants' => array(), 'trg' => array(), 'size' => 0);
        foreach (preg_split('/,\s*\n\s*/', trim($body)) as $it) {
            if (preg_match('/^(?:CONSTRAINT "([^"]+)" )?(PRIMARY KEY|UNIQUE) \(([^)]*)\)\s+USING INDEX\s+ENABLE$/s', $it, $m)) {
                $n = $m[1] !== '' ? $m[1] : 'SYS_C' . (++$this->sys); $this->fresh($n); $c = explode(', ', str_replace('"', '', $m[3]));
                if ($m[2] === 'UNIQUE') $x['uq'][$n] = $c; else $x['pk'] = array('name' => $n, 'cols' => $c);
                continue;
            }
            if (!preg_match('/^"([^"]+)" (VARCHAR2|CHAR|NUMBER|RAW|CLOB|BLOB|DATE|TIMESTAMP)(?: ?\((\d+)[^)]*\))?( WITH TIME ZONE)?(.*)$/s', $it, $m)) throw new Exception("ORA-00902: invalid datatype (stand-in): $it");
            $c = array('type' => $m[2] === 'TIMESTAMP' ? 'TIMESTAMP(6)' . $m[4] : $m[2], 'len' => $m[3] === '' ? null : (int)$m[3], 'null' => strpos($m[5], 'NOT NULL ENABLE') === false, 'def' => null, 'virt' => null);
            if (preg_match('/GENERATED (ALWAYS|BY DEFAULT)( ON NULL)? AS IDENTITY.*START WITH (\d+)/', $m[5], $g)) $x['id'] = array('col' => $m[1], 'type' => $g[1], 'onnull' => $g[2] !== '', 'seq' => 'ISEQ$$_' . (++$this->seq), 'last' => (int)$g[3]);
            elseif (preg_match('/GENERATED ALWAYS AS \((.*)\) VIRTUAL/', $m[5], $g)) $c['virt'] = $g[1];
            elseif (preg_match("/DEFAULT ('[^']*'|\\S+)/", $m[5], $g)) $c['def'] = $g[1];
            $x['cols'][$m[1]] = $c;
        }
        $this->db->exec($this->lite($name, $x));
        $this->t[$name] = $x;
    }
    /** The same table for SQLite, its keys and links in it. */
    private function lite($name, array $x) {
        $q = function ($a) { return '"' . implode('", "', $a) . '"'; }; $L = array();
        foreach ($x['cols'] as $n => $c) {
            $type = $c['type'] === 'NUMBER' ? '' : ($c['type'] === 'BLOB' || $c['type'] === 'RAW' ? ' BLOB' : ' TEXT');
            $def = $c['def'] === null ? '' : ' DEFAULT ' . (preg_match("/^('.*'|\\d+)$/", $c['def']) ? $c['def'] : "'" . $this->now . ".000000'");
            $L[] = '"' . $n . '"' . $type . ($c['virt'] !== null ? ' GENERATED ALWAYS AS (' . $c['virt'] . ') VIRTUAL' : $def . ($c['null'] ? '' : ' NOT NULL'));
        }
        if ($x['pk']) $L[] = 'PRIMARY KEY (' . $q($x['pk']['cols']) . ')';
        foreach ($x['uq'] as $c) $L[] = 'UNIQUE (' . $q($c) . ')';
        foreach ($x['ix'] as $i) if ($i['unique']) $L[] = 'UNIQUE (' . $q($i['cols']) . ')';
        foreach ($x['fk'] as $f) $L[] = 'FOREIGN KEY (' . $q($f['cols']) . ') REFERENCES "' . $f['parent'] . '" (' . $q($f['pcols']) . ')' . ($f['rule'] === 'NO ACTION' ? '' : ' ON DELETE ' . $f['rule']);
        return 'CREATE TABLE "NC_REPORTING"."' . $name . '" (' . implode(', ', $L) . ')';
    }
    private function off($fn) { $this->db->exec('PRAGMA foreign_keys = OFF'); try { $fn(); } finally { $this->db->exec('PRAGMA foreign_keys = ON'); } }
    /** SQLite adds no link to a table that is there: a new one, the rows over, the old one out. */
    private function rebuild($name) {
        $x = $this->t[$name]; $c = array(); foreach ($x['cols'] as $n => $d) if ($d['virt'] === null) $c[] = '"' . $n . '"';
        $c = implode(', ', $c); $s = '"NC_REPORTING".';
        $this->off(function () use ($name, $x, $c, $s) {
            $this->db->exec($this->lite($name . '~', $x));
            $this->db->exec("INSERT INTO $s\"$name~\" ($c) SELECT $c FROM $s\"$name\"");
            $this->db->exec("DROP TABLE $s\"$name\"");
            $this->db->exec("ALTER TABLE $s\"$name~\" RENAME TO \"$name\"");
        });
        $bad = $this->db->query("PRAGMA \"NC_REPORTING\".foreign_key_check(\"$name\")")->fetch();
        if ($bad) throw new Exception("ORA-02298: cannot validate ($name) - parent keys not found");
    }

    /** CREATE TABLE / INDEX / TRIGGER as DBMS_METADATA prints them (SEGMENT_ATTRIBUTES, REF_CONSTRAINTS, SQLTERMINATOR off). */
    private function printed($kind, $name) {
        if ($kind === 'TRIGGER') foreach ($this->t as $x) if (isset($x['trg'][$name])) return "\n  " . $x['trg'][$name] . "\nALTER TRIGGER \"NC_REPORTING\".\"$name\" ENABLE";
        if ($kind === 'INDEX') foreach ($this->t as $n => $x) if (isset($x['ix'][$name])) return "\n  CREATE " . ($x['ix'][$name]['unique'] ? 'UNIQUE ' : '') . "INDEX \"NC_REPORTING\".\"$name\" ON \"NC_REPORTING\".\"$n\" (\"" . implode('", "', $x['ix'][$name]['cols']) . "\") \n  ";
        if ($kind !== 'TABLE' || !isset($this->t[$name])) throw new Exception("ORA-31603: object \"$name\" of type $kind not found in schema \"NC_REPORTING\"");
        $x = $this->t[$name]; $L = array();
        foreach ($x['cols'] as $n => $c) {
            $s = '"' . $n . '" ' . (strpos($c['type'], 'TIMESTAMP') === 0 ? 'TIMESTAMP (6)' . substr($c['type'], 12) : $c['type'] . ($c['len'] === null ? '' : '(' . $c['len'] . ($c['type'] === 'VARCHAR2' ? ' CHAR' : '') . ')'));
            if ($x['id'] && $x['id']['col'] === $n) $s .= ' GENERATED ' . $x['id']['type'] . ($x['id']['onnull'] ? ' ON NULL' : '') . ' AS IDENTITY MINVALUE 1 MAXVALUE 9999999999999999999999999999 INCREMENT BY 1 START WITH ' . $x['id']['last'] . ' CACHE 20 NOORDER  NOCYCLE  NOKEEP  NOSCALE ';
            if ($c['virt'] !== null) $s .= ' GENERATED ALWAYS AS (' . $c['virt'] . ') VIRTUAL ';
            elseif ($c['def'] !== null) $s .= ' DEFAULT ' . $c['def'];
            $L[] = $s . ($c['null'] ? '' : ' NOT NULL ENABLE');
        }
        $key = function ($n, $what, $c) { return (strpos($n, 'SYS_C') === 0 ? ' ' : " CONSTRAINT \"$n\" ") . $what . ' ("' . implode('", "', $c) . "\")\n  USING INDEX  ENABLE"; };
        if ($x['pk']) $L[] = $key($x['pk']['name'], 'PRIMARY KEY', $x['pk']['cols']);
        foreach ($x['uq'] as $n => $c) $L[] = $key($n, 'UNIQUE', $c);
        return "\n  CREATE TABLE \"NC_REPORTING\".\"$name\" \n   (\t" . implode(", \n\t", $L) . "\n   ) ";
    }

    private function dictionary($sql, array $b) {
        $re = isset($b[':pat']) ? '/^' . strtr($b[':pat'], array('\\_' => '_', '%' => '.*', '_' => '.', '$' => '\\$')) . '$/' : null;
        $t = array(); foreach ($this->t as $n => $x) if ($re !== null ? preg_match($re, $n) : $n === $b[':t']) $t[$n] = $x;
        ksort($t); $o = array();
        $keys = function ($x) { return ($x['pk'] ? array($x['pk']['name'] => $x['pk']['cols']) : array()) + $x['uq']; };
        preg_match('/FROM (ALL_\w+)/', $sql, $m);
        foreach ($t as $n => $x) switch ($m[1]) {
            case 'ALL_TABLES': $o[] = array('TABLE_NAME' => $n, 'NUM_ROWS' => $x['size'], 'AVG_ROW_LEN' => 1, 'TEMPORARY' => 'N', 'COMMENTS' => $x['comment']); break;
            case 'ALL_TAB_COLS':
                foreach ($x['cols'] as $c => $d) $o[] = array('COLUMN_NAME' => $c, 'DATA_TYPE' => $d['type'], 'DATA_LENGTH' => $d['len'], 'DATA_PRECISION' => null, 'DATA_SCALE' => null, 'NULLABLE' => $d['null'] ? 'Y' : 'N',
                    'VIRTUAL_COLUMN' => $d['virt'] !== null ? 'YES' : 'NO', 'DEFAULT_LENGTH' => $d['def'] !== null || ($x['id'] && $x['id']['col'] === $c) ? 10 : null, 'DEFAULT_ON_NULL' => $x['id'] && $x['id']['col'] === $c && $x['id']['onnull'] ? 'YES' : 'NO');
                break;
            case 'ALL_CONSTRAINTS':
                if (strpos($sql, 'JOIN') !== false) { if ($x['pk']) foreach ($x['pk']['cols'] as $c) $o[] = array('COLUMN_NAME' => $c); break; }
                foreach ($keys($x) as $k => $c) $o[] = array('CONSTRAINT_NAME' => $k, 'CONSTRAINT_TYPE' => $x['pk'] && $k === $x['pk']['name'] ? 'P' : 'U', 'TABLE_NAME' => $n, 'R_CONSTRAINT_NAME' => null, 'DELETE_RULE' => null, 'INDEX_NAME' => $k);
                foreach ($x['fk'] as $k => $f) {
                    $r = null; foreach ($keys($this->t[$f['parent']]) as $pk => $c) if ($c === $f['pcols']) $r = $pk;
                    $o[] = array('CONSTRAINT_NAME' => $k, 'CONSTRAINT_TYPE' => 'R', 'TABLE_NAME' => $n, 'R_CONSTRAINT_NAME' => $r, 'DELETE_RULE' => $f['rule'], 'INDEX_NAME' => null);
                }
                break;
            case 'ALL_CONS_COLUMNS': foreach ($keys($x) + array_map(function ($f) { return $f['cols']; }, $x['fk']) as $k => $cs) foreach ($cs as $c) $o[] = array('CONSTRAINT_NAME' => $k, 'COLUMN_NAME' => $c); break;
            case 'ALL_INDEXES':
                foreach ($keys($x) as $k => $c) $o[] = array('OWNER' => 'NC_REPORTING', 'INDEX_NAME' => $k, 'TABLE_NAME' => $n);
                foreach ($x['ix'] as $k => $i) if ($i['unique'] || strpos($sql, "UNIQUENESS = 'UNIQUE'") === false) $o[] = array('OWNER' => 'NC_REPORTING', 'INDEX_NAME' => $k, 'TABLE_NAME' => $n);
                break;
            case 'ALL_IND_COLUMNS': foreach ($keys($x) + array_map(function ($i) { return $i['cols']; }, $x['ix']) as $k => $cs) foreach ($cs as $c) $o[] = array('INDEX_NAME' => $k, 'COLUMN_NAME' => $c); break;
            case 'ALL_TAB_IDENTITY_COLS': if ($x['id']) $o[] = array('TABLE_NAME' => $n, 'COLUMN_NAME' => $x['id']['col'], 'GENERATION_TYPE' => $x['id']['type'], 'SEQUENCE_NAME' => $x['id']['seq']); break;
            case 'ALL_TRIGGERS': if (!$this->reader) foreach ($x['trg'] as $k => $s) $o[] = array('OWNER' => 'NC_REPORTING', 'TRIGGER_NAME' => $k, 'TABLE_NAME' => $n); break;
            case 'ALL_TAB_COMMENTS': if ($re === null || $x['comment'] !== null) $o[] = array('TABLE_NAME' => $n, 'COMMENTS' => $x['comment']); break;
            case 'ALL_COL_COMMENTS': foreach ($x['said'] as $c => $s) $o[] = array('TABLE_NAME' => $n, 'COLUMN_NAME' => $c, 'COMMENTS' => $s); break;
            case 'ALL_TAB_PRIVS': if (!$this->reader) foreach ($x['grants'] as $g) $o[] = array('TABLE_NAME' => $n, 'GRANTEE' => $g[0], 'PRIVILEGE' => $g[1], 'GRANTABLE' => $g[2]); break;
            default: throw new Exception("stand-in: {$m[1]} is not known");
        }
        return $o;
    }
}
