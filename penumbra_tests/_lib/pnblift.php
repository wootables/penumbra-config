<?php
// pnblift.php - PHP side of pnblift.py (penumbra_tests\_lib, 2026-11-29). See README.md.
//
//   require_once __DIR__ . '/../_lib/pnblift.php';
//   $code = pnb_lift($file, 'escapeHtml');                    // the code; throws RuntimeException("lift: ...")
//   $map  = pnb_lift($file, array('a', 'b'));                  // name => code, one python call
//   pnb_define($file, 'penumbraAuthListIsPublic');             // lift + eval a PHP function (skipped if defined)
//   pnb_define($file, 'journalTargetCanView', array('as' => 'tcv_build'));   // under another name
//   options: within, after, nth, kind ('fn'|'var'), eol ('keep'|'lf'|'crlf'), max
//   $t = pnb_replace_once($t, $old, $new);   // a mutant: $old matched once, LF or CRLF alike

if (!function_exists('pnb_lift')) {
    function pnb_lift($file, $names, $opts = array()) {
        $one = !is_array($names);
        $names = (array)$names;
        $py = __DIR__ . DIRECTORY_SEPARATOR . 'pnblift.py';
        $out = tempnam(sys_get_temp_dir(), 'pnblift');
        $cmd = 'py -3 -I ' . escapeshellarg($py) . ' ' . escapeshellarg($file);
        foreach ($names as $n) $cmd .= ' ' . escapeshellarg($n);
        $cmd .= ' --json --out ' . escapeshellarg($out);
        foreach (array('within', 'after', 'nth', 'kind', 'eol', 'max') as $k) {
            if (isset($opts[$k]) && $opts[$k] !== '' && $opts[$k] !== null) $cmd .= ' --' . $k . ' ' . escapeshellarg((string)$opts[$k]);
        }
        $err = shell_exec($cmd . ' 2>&1');
        $j = is_file($out) ? json_decode((string)file_get_contents($out), true) : null;
        @unlink($out);
        if (!is_array($j)) throw new RuntimeException('lift: pnblift failed: ' . trim((string)$err));
        $res = array();
        foreach ($names as $n) {
            if (!isset($j[$n]) || isset($j[$n]['error'])) throw new RuntimeException('lift: ' . (isset($j[$n]['error']) ? $j[$n]['error'] : $n . ' missing'));
            $res[$n] = $j[$n]['text'];
        }
        return $one ? $res[$names[0]] : $res;
    }

    function pnb_define($file, $name, $opts = array()) {
        $as = isset($opts['as']) ? $opts['as'] : $name;
        if (function_exists($as)) return true;
        $code = pnb_lift($file, $name, $opts);
        if ($as !== $name) $code = preg_replace('/^function\s+&?\s*' . preg_quote($name, '/') . '\s*\(/', 'function ' . $as . '(', $code, 1);
        eval($code);
        return true;
    }

    function pnb_replace_once($text, $old, $new) {
        $lf = str_replace("\r\n", "\n", $old);
        foreach (array_unique(array($old, $lf, str_replace("\n", "\r\n", $lf))) as $f) {
            if ($f === '' || substr_count($text, $f) !== 1) continue;
            $nw = $new;
            if ($f !== $old) { $nw = str_replace("\r\n", "\n", $new); if (strpos($f, "\r\n") !== false) $nw = str_replace("\n", "\r\n", $nw); }
            $i = strpos($text, $f);
            return substr($text, 0, $i) . $nw . substr($text, $i + strlen($f));
        }
        throw new RuntimeException('anchor found ' . substr_count($text, $old) . ' times (it must be found once): ' . substr($old, 0, 100));
    }
}
