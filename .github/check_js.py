import re,subprocess,sys
s=open('app/src/main/assets/index.html',encoding='utf-8').read();bad=0
for i,m in enumerate(re.finditer(r'<script(?: id="([^"]*)")?>(.*?)</script>',s,re.S)):
    open('/tmp/s.js','w',encoding='utf-8').write(m.group(2))
    p=subprocess.run(['node','--check','/tmp/s.js'],capture_output=True,text=True)
    if p.returncode:bad+=1;print('BROKEN script',m.group(1) or i,p.stderr[:400])
for f in ['app/src/main/assets/freellmapi.js','app/src/main/assets/alarms_db.js']:
    if subprocess.run(['node','--check',f]).returncode:bad+=1
print('Счупени модули:',bad);sys.exit(1 if bad else 0)
