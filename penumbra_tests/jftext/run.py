# jftext reader suite: test_reader.php against an app's penumbra_filetext.php (default: live).
#   py -3 run.py [--app <app dir>] [--mutants]
# --mutants then runs mutants_reader.py against the same app: each single-point breakage of the reader must turn it red.
import os, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__))
T = '//oitras.oit.ncsu.edu/d$/Utilities/PHP_penumbra'
PHP = [T + '/php.exe', '-n', '-d', 'extension_dir=' + T + '/ext', '-d', 'extension=mbstring', '-d', 'extension=zip', '-d', 'extension=openssl']
args = sys.argv[1:]
APP = '//oitras.oit.ncsu.edu/c$/inetpub/wwwroot/sponsor_migration/penumbra'
if '--app' in args:
    i = args.index('--app'); APP = args[i + 1]; del args[i:i + 2]
s = subprocess.call(PHP + [os.path.join(HERE, 'test_reader.php'), APP])
if '--mutants' in args:
    m = subprocess.call([sys.executable, os.path.join(HERE, 'mutants_reader.py'), '--app', APP])
    sys.exit(s or m)
sys.exit(s)
