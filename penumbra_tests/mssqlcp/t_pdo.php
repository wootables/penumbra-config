<?php
// t_pdo: PenumbraMssqlPdo / PenumbraMssqlStmt over a real PDO driver. SQLite keeps text as the bytes it is handed, as
// PINS keeps what the ODBC driver hands it, so "what went out" can be read back with hex() and compared by bytes:
//   new = PenumbraMssqlPdo (stage, what connectPins builds now)   old = plain PDO (what connectPins built before)
// PINS's own row is played by bytes written as PINS stores them: Windows-1252 ("Aret\xE9 Associates", LEN 16).
require __DIR__ . '/lift.php';
error_reporting(E_ALL);
$NOTES = array();
set_error_handler(function ($no, $str, $file, $line) use (&$NOTES) { $NOTES[] = "$str (line $line)"; return true; });
pnb_lift_load($STAGE . 'db_connection.php', array('penumbraCp1252Extras', 'penumbraUtf8Chr', 'penumbraCp1252ByteMap',
    'penumbraCp1252FromUtf8Map', 'penumbraCp1252ToUtf8', 'penumbraMssqlUtf8Back', 'penumbraMssqlCp1252Text',
    'penumbraMssqlCp1252Sql', 'penumbraMssqlCp1252IsText', 'penumbraMssqlUtf8Exception', 'penumbraMssqlNameMap',
    'penumbraMssqlRekey', 'penumbraNewMssqlOdbc', 'PenumbraMssqlStmt', 'PenumbraMssqlPdo'));
ok(!$NOTES, 'the classes declare with no notice on PHP ' . PHP_VERSION . ' (every override matches PDO\'s signature)', $NOTES);
ok(!pnb_has_def($LIVE . 'db_connection.php', 'PenumbraMssqlPdo'), 'base: connectPins built a plain PDO');

$OPTS = array(PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC);
function conns() {
    global $OPTS;
    $n = new PenumbraMssqlPdo('sqlite::memory:', null, null, $OPTS);
    $o = new PDO('sqlite::memory:', null, null, $OPTS);
    foreach (array($n, $o) as $c) {
        $c->exec('CREATE TABLE Sponsors (Sponsor_TRK_Numb INTEGER, Sponsor_Name TEXT)');
        $ins = $c->prepare('INSERT INTO Sponsors VALUES (?, CAST(? AS TEXT))');
        // the rows as PINS stores them: bytes in Windows-1252, written past any conversion (PARAM_LOB is not text here;
        // CAST makes the bytes a TEXT value again, so they compare as text)
        foreach (array(array(62378, "Aret\xE9 Associates"), array(1, 'Plain Sponsor'), array(2, "St. Jude Children\x92s")) as $r) {
            $ins->bindValue(1, $r[0], PDO::PARAM_INT); $ins->bindValue(2, $r[1], PDO::PARAM_LOB); $ins->execute();
        }
    }
    return array($n, $o);
}
list($new, $old) = conns();
ok(get_class($new) === 'PenumbraMssqlPdo' && $new->getAttribute(PDO::ATTR_STATEMENT_CLASS) === array('PenumbraMssqlStmt'), 'statements are PenumbraMssqlStmt');
$h = $new->query("SELECT hex(Sponsor_Name) AS h FROM Sponsors WHERE Sponsor_TRK_Numb = 62378")->fetch()['h'];
ok($h === bin2hex("Aret\xE9 Associates") || strtoupper($h) === hx("Aret\xE9 Associates"), 'fixture: 62378 is stored in 1252 bytes, as on PINS', $h);

echo "=== what goes out ===\n";
$q = "SELECT hex('é') AS h, length(CAST('é' AS BLOB)) AS n";
$rn = $new->query($q)->fetch(); $ro = $old->query($q)->fetch();
ok($rn['h'] === 'E9' && (int)$rn['n'] === 1, "new: 'é' goes out as one byte E9 (LEN('é') = 1)", $rn);
ok($ro['h'] === 'C3A9' && (int)$ro['n'] === 2, "old: 'é' went out as C3 A9 (LEN 2 - the bug)", $ro);
$rn = $new->query("SELECT hex('€’–') AS h")->fetch()['h'];
ok($rn === '809296', 'new: € ’ – go out as 80 92 96', $rn);
$rn = $new->query("SELECT hex('丁é') AS h")->fetch()['h'];
ok($rn === strtoupper(bin2hex('丁é')), 'new: a literal holding 丁 goes out exactly as before', $rn);

echo "=== the match: typed, prompt bind, [IMPORT] row ===\n";
$typed = "SELECT Sponsor_TRK_Numb AS id FROM Sponsors WHERE Sponsor_Name = 'Areté Associates'";
ok($new->query($typed)->fetchAll() === array(array('id' => 62378)), "typed in the SQL: Sponsor_Name = 'Areté Associates' finds 62378");
ok($old->query($typed)->fetchAll() === array(), "old: the same SQL found nothing (it asked for 'AretÃ© Associates')");
$bindSql = 'SELECT Sponsor_TRK_Numb AS id FROM Sponsors WHERE Sponsor_Name = :p1';
$st = $new->prepare($bindSql); $st->bindValue(':p1', 'Areté Associates'); $st->execute();
ok($st->fetchAll() === array(array('id' => 62378)), 'prompt answer (bindValue :p1): finds 62378');
$st = $old->prepare($bindSql); $st->bindValue(':p1', 'Areté Associates'); $st->execute();
ok($st->fetchAll() === array(), 'old: the bound answer found nothing');
$st = $new->prepare($bindSql); $st->execute(array(':p1' => 'Areté Associates'));
ok($st->fetchAll() === array(array('id' => 62378)), 'execute(array): finds 62378');
$st = $new->prepare('SELECT Sponsor_TRK_Numb AS id FROM Sponsors WHERE Sponsor_Name = ?'); $st->execute(array('Areté Associates'));
ok($st->fetchAll() === array(array('id' => 62378)), 'execute(array) with ? markers: finds 62378');
$imp = "WITH imp AS (SELECT * FROM (VALUES ('Areté Associates', 1), ('Plain Sponsor', 2)) AS t) "
     . "SELECT s.Sponsor_TRK_Numb AS id FROM Sponsors s JOIN imp ON s.Sponsor_Name = imp.column1 ORDER BY 1";
ok($new->query($imp)->fetchAll() === array(array('id' => 1), array('id' => 62378)), '[IMPORT]-style VALUES row: joins to 62378');
ok($old->query($imp)->fetchAll() === array(array('id' => 1)), 'old: the VALUES row did not join');
$st = $new->prepare($bindSql); $st->bindValue(':p1', 'St. Jude Children’s'); $st->execute();
ok($st->fetchAll() === array(array('id' => 2)), "a right quote (’) matches PINS's 0x92");
$st = $new->prepare($bindSql); $st->bindValue(':p1', "St. Jude Children\u{0092}s"); $st->execute();
ok($st->fetchAll() === array(array('id' => 2)), 'U+0092 (that cell as the old ISO-8859-1 reading showed it) matches too');

echo "=== bindParam reads the variable at execute ===\n";
$st = $new->prepare($bindSql);
$v = 'nobody'; $st->bindParam(':p1', $v);
$v = 'Areté Associates'; $st->execute();
ok($st->fetchAll() === array(array('id' => 62378)), 'bindParam: the value set after binding is the one sent (converted)');
ok($v === 'Areté Associates', 'bindParam: the caller\'s variable keeps its UTF-8 text');
$v = 'Plain Sponsor'; $st->execute();
ok($st->fetchAll() === array(array('id' => 1)), 'bindParam: a second execute sends the new value');
$st = $new->prepare('SELECT Sponsor_Name AS n FROM Sponsors WHERE Sponsor_TRK_Numb = :id');
$id = 0; $st->bindParam(':id', $id, PDO::PARAM_INT); $id = 62378; $st->execute();
ok(count($st->fetchAll()) === 1, 'bindParam PARAM_INT: bound by reference as before');
$st = $new->prepare("SELECT hex(:b) AS h"); $st->bindValue(':b', 'é', PDO::PARAM_LOB); $st->execute();
ok($st->fetch()['h'] === 'C3A9', 'PARAM_LOB is not text: its bytes go as they are');

echo "=== names that come back ===\n";
foreach (array('fetch' => 1, 'fetchAll' => 2) as $how => $x) {
    $st = $new->query("SELECT 1 AS 'Año', 2 AS [Mañana], 3 AS \"Niño\"");
    $row = ($how === 'fetch') ? $st->fetch() : $st->fetchAll()[0];
    ok(array_keys($row) === array('Año', 'Mañana', 'Niño'), "$how: AS 'Año' (converted) reads back as Año; [..] and \"..\" kept", array_keys($row));
}
$st = $new->query("SELECT 1 AS 'Año'");
ok($st->getColumnMeta(0)['name'] === 'Año', 'getColumnMeta: the name read back');
$st = $new->query("SELECT 1 AS 'Año' UNION ALL SELECT 2 UNION ALL SELECT 3"); $keys = array();
while ($r = $st->fetch()) $keys[] = implode(',', array_keys($r));
ok($keys === array('Año', 'Año', 'Año'), 'every row of a fetch loop');
ok($new->query("SELECT 1 AS 'Año'")->fetch(PDO::FETCH_NUM) === array(1), 'FETCH_NUM: no names to read');
ok($new->query("SELECT 1 AS 'Año'")->fetch(PDO::FETCH_BOTH) === array('Año' => 1, 0 => 1), 'FETCH_BOTH: the name and the number');
ok($new->query("SELECT 'é' AS v UNION ALL SELECT 'x'")->fetchAll(PDO::FETCH_COLUMN) === array("\xE9", 'x'), 'FETCH_COLUMN');
ok($new->query("SELECT 1 AS 'Año'", PDO::FETCH_NUM)->fetchAll() === array(array(1)), 'query() with a fetch mode');
$raw = new PDO('sqlite::memory:', null, null, $OPTS);
$k = array_keys($raw->query(penumbraMssqlCp1252Sql("SELECT 1 AS 'Año'"))->fetch());
ok($k === array("A\xF1o") && json_encode($k) === false, 'without the read-back the name is A\xF1o and json_encode() fails: why fetch reads it back');
ok($old->query("SELECT 1 AS 'Año'")->fetch() === array('Año' => 1), 'old: the name came back as typed (so it must still)');
$st = $new->query("SELECT 'é' AS v"); $vn = $st->fetch()['v'];
ok($vn === "\xE9", 'a value comes back in the bytes the database holds (1252), as PINS data always did: query.php reads it (t_read)');

echo "=== error text ===\n";
foreach (array('query', 'prepare', 'exec') as $how) {
    $e = null;
    try { if ($how === 'exec') $new->exec("DELETE FROM 'é_missing'"); elseif ($how === 'prepare') $new->prepare("SELECT * FROM 'é_missing'"); else $new->query("SELECT * FROM 'é_missing'"); }
    catch (PDOException $x) { $e = $x; }
    ok($e !== null && preg_match('//u', $e->getMessage()) === 1 && strpos($e->getMessage(), 'é_missing') !== false && json_encode($e->getMessage()) !== false,
        "$how(): an error quoting converted text reads as UTF-8", $e ? $e->getMessage() : 'no exception');
    ok($e !== null && $e->getCode() === 'HY000' && is_array($e->errorInfo) && $e->errorInfo[0] === 'HY000' && strpos((string)$e->errorInfo[2], 'é_missing') !== false
        && $e->getPrevious() instanceof PDOException && strpos($e->getPrevious()->getMessage(), "\xE9_missing") !== false,
        "$how(): SQLSTATE code, errorInfo kept (read back), the driver's own exception as previous");
}
$new->exec("CREATE TABLE w (v TEXT)");
$new->exec("CREATE TRIGGER tw BEFORE INSERT ON w BEGIN SELECT RAISE(ABORT, 'refusé'); END");
$e = null; try { $st = $new->prepare('INSERT INTO w VALUES (?)'); $st->execute(array('x')); } catch (PDOException $x) { $e = $x; }
ok($e !== null && strpos($e->getMessage(), 'refusé') !== false && preg_match('//u', $e->getMessage()) === 1, 'execute(): an error the database raises in 1252 reads as UTF-8', $e ? $e->getMessage() : null);
$e1 = $e2 = null;
try { $old->query('SELECT * FROM no_such_table'); } catch (PDOException $x) { $e1 = $x; }
try { $new->query('SELECT * FROM no_such_table'); } catch (PDOException $x) { $e2 = $x; }
ok($e1 && $e2 && $e1->getMessage() === $e2->getMessage() && get_class($e2) === 'PDOException' && $e2->getPrevious() === null,
    'an all-ASCII error: the very same exception object, unchanged');
$e1 = $e2 = null;
try { $old->query('SELECT 1')->nextRowset(); } catch (PDOException $x) { $e1 = $x; }
try { $new->query('SELECT 1')->nextRowset(); } catch (PDOException $x) { $e2 = $x; }
ok(($e1 === null && $e2 === null) || ($e1 && $e2 && $e1->getMessage() === $e2->getMessage()), 'nextRowset(): as plain PDO');

echo "=== all ASCII: as before ===\n";
$asciiSql = array("SELECT Sponsor_TRK_Numb AS id, Sponsor_Name AS n FROM Sponsors ORDER BY 1",
                  "SELECT COUNT(*) AS c FROM Sponsors WHERE Sponsor_Name LIKE 'P%' -- c\n",
                  "SELECT [Sponsor_Name] AS \"N\" FROM Sponsors WHERE Sponsor_TRK_Numb IN (1, 2) /* x */ ORDER BY 1");
$same = true;
foreach ($asciiSql as $q) {
    $sn = $new->prepare($q); $so = $old->prepare($q);
    if ($sn->queryString !== $q || $so->queryString !== $q) $same = false;
    $sn->execute(); $so->execute();
    if ($sn->fetchAll() !== $so->fetchAll()) $same = false;
}
ok($same, 'ASCII statements: queryString is the statement as typed, and the rows are the old rows byte for byte');
$st = $new->prepare($bindSql); $st->bindValue(':p1', 'Plain Sponsor'); $st->execute();
$so = $old->prepare($bindSql); $so->bindValue(':p1', 'Plain Sponsor'); $so->execute();
ok($st->fetchAll() === $so->fetchAll(), 'an ASCII bind: the old answer');

echo "=== off switch ===\n";
$config = array('mssql_odbc_cp1252' => false);
ok(get_class(penumbraNewMssqlOdbc('sqlite::memory:', null, null, $OPTS)) === 'PDO', "config 'mssql_odbc_cp1252' => false: plain PDO (the old bytes)");
$config = array('mssql_odbc_cp1252' => true);
ok(get_class(penumbraNewMssqlOdbc('sqlite::memory:', null, null, $OPTS)) === 'PenumbraMssqlPdo', '... => true: PenumbraMssqlPdo');
$config = array();
ok(get_class(penumbraNewMssqlOdbc('sqlite::memory:', null, null, $OPTS)) === 'PenumbraMssqlPdo', 'no setting (the default): PenumbraMssqlPdo');
unset($config);
ok(get_class(penumbraNewMssqlOdbc('sqlite::memory:', null, null, $OPTS)) === 'PenumbraMssqlPdo', 'no $config at all: PenumbraMssqlPdo');

echo "=== cost ===\n";
$N = 4000;
$t0 = hrtime(true); for ($k = 0; $k < $N; $k++) { $s = $old->prepare($bindSql); $s->bindValue(':p1', 'Plain Sponsor'); $s->execute(); $s->fetchAll(); } $to = (hrtime(true) - $t0) / 1e9;
$t0 = hrtime(true); for ($k = 0; $k < $N; $k++) { $s = $new->prepare($bindSql); $s->bindValue(':p1', 'Plain Sponsor'); $s->execute(); $s->fetchAll(); } $tn = (hrtime(true) - $t0) / 1e9;
ok($tn < $to * 2 + 0.05, sprintf('%d ASCII prepare/bind/execute/fetch: %.1f us each (plain PDO %.1f us)', $N, $tn / $N * 1e6, $to / $N * 1e6));
$big = $new->query("WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c WHERE x < 50000) SELECT x AS id, 'Areté' AS n FROM c");
$t0 = hrtime(true); $rows = $big->fetchAll(); $tf = (hrtime(true) - $t0) / 1e9;
ok(count($rows) === 50000 && $tf < 1.0, sprintf('50,000 rows through fetchAll: %.0f ms', $tf * 1000));
// query.php reads SQL Server rows one fetch(PDO::FETCH_ASSOC) at a time (its memory budget): that loop, both ways
$loop = "WITH RECURSIVE c(x) AS (SELECT 1 UNION ALL SELECT x + 1 FROM c WHERE x < 50000) SELECT x AS id, 'Plain' AS n, x * 2 AS d FROM c";
$cost = array();
foreach (array('new' => $new, 'old' => $old) as $k => $c) {
    $st = $c->query($loop); $n = 0; $t0 = hrtime(true);
    while ($r = $st->fetch(PDO::FETCH_ASSOC)) $n++;
    $cost[$k] = array($n, (hrtime(true) - $t0) / 1e6);
}
ok($cost['new'][0] === 50000 && $cost['new'][1] < $cost['old'][1] * 4 + 60,
    sprintf("query.php's fetch(FETCH_ASSOC) loop, 50,000 rows: %.0f ms (plain PDO %.0f ms)", $cost['new'][1], $cost['old'][1]));
$st = $new->query("SELECT 1 AS 'Año' UNION ALL SELECT 2"); $st->fetch(PDO::FETCH_ASSOC); $r2 = $st->fetch(PDO::FETCH_ASSOC);
ok($r2 === array('Año' => 2), 'the loop with a 1252 name: every row read back (the map is made once, on the first row)');
done();
