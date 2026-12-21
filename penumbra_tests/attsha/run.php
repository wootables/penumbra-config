<?php
// attsha's entry for _lib\wholebuild\run_suites.py, which runs a suite's run.py, run.ps1 or run.php (2026-12-20, suitefix):
// server.php on the live app folder, which copy_suites.py points at a build in its copy. By hand:
//   php -n run.php [<app folder>]
$argv = array(__DIR__ . DIRECTORY_SEPARATOR . 'server.php',
    isset($argv[1]) ? $argv[1] : '\\\\oitras.oit.ncsu.edu\\c$\\inetpub\\wwwroot\\sponsor_migration\\penumbra');
$argc = 2;
require __DIR__ . DIRECTORY_SEPARATOR . 'server.php';
