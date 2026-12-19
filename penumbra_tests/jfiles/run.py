# jfiles (2026-12-19): the journal's file store (PENUMBRA_FILES) - upload, download, delete, wipe, the move, release and
# status actions, the purges and restore's relink - over an SQLite stand-in for Oracle that keeps Oracle's commit rules.
#   py -3 run.py [--app <app dir>] [--mutants]      (no --app: live)
import os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
P = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
APP = sys.argv[sys.argv.index('--app') + 1] if '--app' in sys.argv else '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--mutants' in sys.argv:
    sys.exit(subprocess.call([sys.executable, os.path.join(HERE, 'mutants.py'), '--app', APP]))
sys.exit(subprocess.call([P + '/php.exe', '-n', '-c', P + '/penumbra_tests/dbrestore/sqlite.ini', '-d', 'extension=mbstring',
                          os.path.join(HERE, 'test_jfiles.php'), APP]))
