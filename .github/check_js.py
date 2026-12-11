import re, subprocess, sys, tempfile
from pathlib import Path

s = Path('app/src/main/assets/index.html').read_text(encoding='utf-8')
bad = 0

with tempfile.TemporaryDirectory() as tmpdir:
    tmp_js = Path(tmpdir) / 's.js'
    for i, m in enumerate(re.finditer(r'<script(?:\s+id="([^"]*)")?[^>]*>(.*?)</script>', s, re.S)):
        tmp_js.write_text(m.group(2), encoding='utf-8')
        p = subprocess.run(['node', '--check', str(tmp_js)], capture_output=True, text=True)
        if p.returncode:
            bad += 1
            print('BROKEN script', m.group(1) or i, p.stderr[:400])

for f in ['app/src/main/assets/freellmapi.js', 'app/src/main/assets/alarms_db.js']:
    if subprocess.run(['node', '--check', f]).returncode:
        bad += 1

print('Счупени модули:', bad)
sys.exit(1 if bad else 0)
