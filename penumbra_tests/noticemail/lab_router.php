<?php
/*
 * The page on the made-up campus: page.py starts this on PHP's own server, with lab_smtp.py taking the mail. page.py --only=none --keep leaves
 * both running, to look at and click. LAB_APP is the app's folder, LAB_OUT a folder for what it writes. A file in LAB_OUT switches something on: DBDOWN (the database does not
 * answer), USER (who is signed in; empty: nobody), NOADMIN, MOVED (jdoe's address has changed), NOLOG (the activity log cannot be written). test.js there is run at the end of each page,
 * which can set those files (/__flag?n=&v=) and leaves what it found at /__out.
 */
$LAB_HERE = __DIR__;
$LAB_P = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);
$LAB_F = getenv('LAB_APP') . $LAB_P;
$LAB_O = getenv('LAB_OUT');
if ($LAB_P === '/__flag' && preg_match('/^[A-Z]+$/', $_GET['n'])) {
    $LAB_N = $LAB_O . (in_array($_GET['n'], array('SLOW', 'DOWN'), true) ? '/mail/' : '/') . $_GET['n'];   // those two are the mail server's
    if (isset($_GET['v'])) file_put_contents($LAB_N, $_GET['v']); else @unlink($LAB_N);
    echo 'ok';
    return true;
}
if ($LAB_P === '/__out') { file_put_contents("$LAB_O/out.tmp", file_get_contents('php://input')); rename("$LAB_O/out.tmp", "$LAB_O/out.json"); echo 'ok'; return true; }
if ($LAB_P === '/__test.js') { header('Content-Type: text/javascript; charset=utf-8'); header('Cache-Control: no-store'); readfile("$LAB_O/test.js"); return true; }
if (preg_match('~^/(js|css)/[A-Za-z0-9_.-]+$~', $LAB_P) && is_file($LAB_F)) {
    header('Content-Type: ' . (substr($LAB_P, -3) === '.js' ? 'text/javascript' : 'text/css') . '; charset=utf-8');
    readfile($LAB_F);
    return true;
}
if ($LAB_P === '/get_email_recipients.php') {
    require $LAB_HERE . '/lab_db.php';
    header('Content-Type: application/json');
    $LAB_R = array();
    if (isset($_POST['who'])) {
        foreach (explode(',', $_POST['who']) as $LAB_W) foreach (w_query('SELECT * FROM PENUMBRA_PEOPLE WHERE EMAIL = :e OR UNITY_ID = :i', array(':e' => $LAB_W, ':i' => preg_replace('/@.*/', '', $LAB_W))) as $LAB_X) $LAB_R[] = $LAB_X;
    } else {
        $LAB_T = strtolower(trim(isset($_GET['term']) ? $_GET['term'] : ''));
        foreach (w_query('SELECT * FROM PENUMBRA_PEOPLE ORDER BY LAST_NAME') as $LAB_X) if (strpos(strtolower($LAB_X['UNITY_ID'] . ' ' . $LAB_X['FIRST_NAME'] . ' ' . $LAB_X['LAST_NAME']), $LAB_T) !== false && count($LAB_R) < 15) $LAB_R[] = $LAB_X;
    }
    $LAB_R = array_map(function ($x) { return array('value' => $x['EMAIL'], 'username' => $x['UNITY_ID'], 'name' => trim($x['FIRST_NAME'] . ' ' . $x['LAST_NAME']), 'fname' => $x['FIRST_NAME'], 'lname' => $x['LAST_NAME'], 'dept' => $x['DEPT_NAME'], 'ouc' => $x['OUC'], 'title' => $x['JOB_TITLE'], 'kind' => $x['KIND'], 'active' => (int)$x['ACTIVE']); }, $LAB_R);
    echo json_encode(isset($_POST['who']) ? array('ok' => true, 'people' => $LAB_R) : $LAB_R);
    return true;
}
if (in_array($LAB_P, array('/notice_email.php', '/system_notice.php'), true)) {
    if (!is_file("$LAB_O/stubs/db_connection.php")) {   // what the page finds when it asks for db_connection.php
        @mkdir("$LAB_O/stubs");
        file_put_contents("$LAB_O/stubs/db_connection.php", '<?php require_once ' . var_export($LAB_HERE . '/lab_db.php', true) . ';');
    }
    set_include_path("$LAB_O/stubs" . PATH_SEPARATOR . getenv('LAB_APP'));
    chdir(getenv('LAB_APP'));
    $_SERVER['SCRIPT_FILENAME'] = $LAB_F; $_SERVER['SCRIPT_NAME'] = $LAB_P; $_SERVER['PHP_SELF'] = $LAB_P;
    header('Content-Security-Policy: default-src \'self\'; script-src \'self\' \'unsafe-inline\' \'unsafe-eval\'; style-src \'self\' \'unsafe-inline\'; img-src \'self\' data: https:; font-src \'self\' data:; connect-src \'self\'; object-src \'none\'; base-uri \'self\'; form-action \'self\'; frame-ancestors \'self\'');
    if ($_SERVER['REQUEST_METHOD'] === 'GET' && is_file("$LAB_O/test.js")) {   // a page, not an answer: a preview has a </body> of its own
        ob_start(function ($h) {
            return str_replace(array('<head>', '</body>'), array('<head><script>window.__errs=[];addEventListener("error",function(e){__errs.push(String(e.message)+" @"+e.filename+":"+e.lineno);});'
                . 'addEventListener("unhandledrejection",function(e){__errs.push("unhandled: "+(e.reason&&e.reason.stack||e.reason));});</script>', '<script src="/__test.js"></script></body>'), $h);
        });
    }
    require $LAB_F;
    return true;
}
http_response_code(404);
echo 'not in the lab';
return true;
