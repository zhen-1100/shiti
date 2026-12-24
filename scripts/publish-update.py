"""Publish the two verified APKs only. Uses the existing Windows Git login."""
import os, subprocess, time, json, hashlib, re
from pathlib import Path
import requests
root=Path(__file__).resolve().parents[1]
os.chdir(root)
owner='zhen-1100'
repo='shiti-releases'
base=f'https://api.github.com/repos/{owner}/{repo}'
s=requests.Session()
def login():
    result=subprocess.run(['git','credential','fill'],input='protocol=https\nhost=github.com\nusername=zhen-1100\n\n',env={**os.environ,'GIT_TERMINAL_PROMPT':'0','GCM_INTERACTIVE':'never'},capture_output=True,text=True,check=True)
    token=dict(l.split('=',1) for l in result.stdout.splitlines() if '=' in l)['password']
    s.headers.update({'Authorization':'Bearer '+token,'Accept':'application/vnd.github+json'})
    if api('GET','https://api.github.com/user').json()['login']!=owner:raise RuntimeError('Wrong account')
def api(method,url,allow=(),**kwargs):
    for i in range(6 if method=='GET' else 1):
        try:
            r=s.request(method,url,timeout=(12,120),allow_redirects=False,**kwargs)
            if r.status_code in allow or 200<=r.status_code<300:return r
            if r.status_code<500:raise RuntimeError(f"GitHub {r.status_code} {r.json().get('message')}")
        except requests.RequestException as e:
            print('Connection:',type(e).__name__,str(e)[:170],flush=True)
        time.sleep(1)
    raise RuntimeError('GitHub unreachable. Retry later.')
def publish():
    import sys
    version=json.loads(Path('package.json').read_text(encoding='utf8'))['version']
    if not re.fullmatch(r'\d+\.\d+\.\d+',version):raise ValueError('Bad version')
    tag='v'+version
    notes=Path('release-notes.md').read_text(encoding='utf8').strip()
    if not notes.startswith('拾题 '+tag):raise ValueError('Please update release-notes.md')
    subprocess.run([sys.executable,'scripts/check-apk.py'],check=True)
    login()
    if api('GET',base).json()['private']:raise RuntimeError('Expected public updates repository')
    releases=api('GET',base+'/releases').json()
    release=next((r for r in releases if r['tag_name']==tag),None)
    if not release:
        release=api('POST',base+'/releases',json=dict(tag_name=tag,name='拾题 '+tag,body=notes,draft=True)).json()
    endpoint=base+'/releases/'+str(release['id'])
    print(endpoint,flush=True)
    expected={}
    for channel in ['release','debug']:
        path=Path(f'shiti-{version}-{channel}.apk')
        expected[path.name]='sha256:'+hashlib.sha256(path.read_bytes()).hexdigest()
        for attempt in range(5):
            asset=next((a for a in api('GET',endpoint).json()['assets'] if a['name']==path.name),None)
            if asset:
                if asset.get('digest')==expected[path.name]:break
                if asset['state']=='starter' and release['draft']:
                    api('DELETE',base+'/releases/assets/'+str(asset['id']))
                else:raise RuntimeError('Existing file differs. Stop.')
            if not release['draft']:raise RuntimeError('Published release cannot be modified')
            print('Uploading',path.name,attempt+1,flush=True)
            try:
                with path.open('rb') as f:
                    api('POST',f"https://uploads.github.com/repos/{owner}/{repo}/releases/{release['id']}/assets",params={'name':path.name},data=f,headers={'Content-Type':'application/vnd.android.package-archive'})
            except RuntimeError as e:
                print(e,flush=True)
                time.sleep(3)
    assets=api('GET',endpoint).json()['assets']
    if {a['name']:a.get('digest') for a in assets}!=expected:raise RuntimeError('Verify assets before publishing')
    if release['draft']:
        release=api('PATCH',endpoint,json={'draft':False,'make_latest':'true','body':notes}).json()
    print(release['html_url'])
if __name__=='__main__':publish()
