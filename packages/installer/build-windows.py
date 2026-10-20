"""Package explicit product files and verified CPU artifacts; never install or load models.

Wigolo install.sh private-runtime/checksum flow is already reused by ensureAsset
and Expand-VerifiedRuntime.ps1. This producer supplies their real ZIP inputs.
"""
import argparse, hashlib, json, re, zipfile
from pathlib import Path
from email.parser import Parser

def digest(path):
    h=hashlib.sha256()
    with open(path,'rb') as f:
        for block in iter(lambda:f.read(4*1024*1024),b''): h.update(block)
    return h.hexdigest()

def files(root):
    for path in sorted(root.rglob('*')):
        if path.is_symlink(): raise RuntimeError('Symlink in package source: '+str(path))
        if path.is_file() and '__pycache__' not in path.parts and path.suffix not in ('.pyc','.pyo'):
            if path.stat().st_size>512*1024**2: raise RuntimeError('Entry exceeds extractor cap')
            yield path

def archive(destination,entries,metadata):
    ledger=[]
    stage=destination.with_suffix('.building')
    if destination.exists() or stage.exists(): raise RuntimeError('Output already exists; choose a fresh directory')
    try:
        with zipfile.ZipFile(stage,'w',compression=zipfile.ZIP_STORED,allowZip64=True) as z:
            for source,name in entries:
                if source.is_symlink(): raise RuntimeError('Source symlink denied')
                before=source.stat();value=digest(source);z.write(source,name)
                after=source.stat()
                if before.st_size!=after.st_size or before.st_mtime_ns!=after.st_mtime_ns or digest(source)!=value: raise RuntimeError('Source changed while packaging: '+str(source))
                ledger.append({'path':name,'bytes':after.st_size,'sha256':value})
            payload={**metadata,'files':ledger,'sourceBytes':sum(p['bytes'] for p in ledger)}
            z.writestr('SIFTWING-PACKAGE-FILES.json',json.dumps(payload,indent=2))
        if len(ledger)+1>50000 or payload['sourceBytes']>2*1024**3: raise RuntimeError('Archive exceeds bounded extractor limits')
        stage.rename(destination)
        return {'path':str(destination),'bytes':destination.stat().st_size,'sha256':digest(destination),'entries':len(ledger)+1,'expandedBytes':payload['sourceBytes'],'maxEntries':min(50000,len(ledger)+100)}
    except:
        if stage.exists(): stage.unlink()
        raise

def build(repo,out,python_embed=None,roles=None,browser_dir=None):
    roles=set(roles or ["application","documents","python"])
    out.mkdir(parents=True,exist_ok=False)
    result={}
    if 'browser' in roles:
        if not browser_dir or not (browser_dir/'chrome.exe').is_file() or not (browser_dir/'ABOUT').is_file():
            raise RuntimeError('Explicit browser distribution directory with executable and notices required')
        entries=[]
        for path in files(browser_dir):
            if path.name in ('Cookies','Login Data','Web Data','Preferences') or 'User Data' in path.parts:
                raise RuntimeError('Browser distribution must not include user profile data')
            entries.append((path,'chrome-win64/'+path.relative_to(browser_dir).as_posix()))
        result['browser']=archive(out/'siftwing-browser-local-candidate.zip',entries,{'role':'browser','qualification':'explicit existing local distribution; official upstream archive equivalence and redistribution review pending','aboutSha256':digest(browser_dir/'ABOUT')})
        result['browser']['executable']={'path':'browser/chrome-win64/chrome.exe','bytes':(browser_dir/'chrome.exe').stat().st_size,'sha256':digest(browser_dir/'chrome.exe')}
    if 'application' in roles:
        native_root=repo/'packages/documents/vendor/vc-runtime'
        native_pin=json.loads((native_root/'release.json').read_text(encoding='utf-8-sig'))
        for pin in native_pin['files']:
            source=native_root/pin['path']
            if source.name!=pin['path'] or source.stat().st_size!=pin['bytes'] or digest(source)!=pin['sha256']:
                raise RuntimeError('Bundled C++ runtime differs from pinned Microsoft distribution')
        search_pin=json.loads((repo/'packages/search/xerj-release.json').read_text(encoding='utf-8-sig'))
        if digest(repo/'packages/search'/search_pin['executable']) != search_pin['sha256']:
            raise RuntimeError('Bundled XERJ executable differs from pinned release')
        model_pin=json.loads((repo/'packages/search/minilm-release.json').read_text(encoding='utf-8-sig'))
        for pin in model_pin['files']:
            if pin['name'] not in ('config.json','tokenizer.json','model.safetensors','README.md'):
                raise RuntimeError('Unexpected local embedding asset')
            source=repo/'packages/search/vendor/minilm'/pin['name']
            if source.stat().st_size!=pin['size'] or digest(source)!=pin['sha256']:
                raise RuntimeError('Local embedding asset differs from pinned release')
        lock=json.loads((repo/'package-lock.json').read_text('utf8'))
        checked=[];excluded=[]
        def allows(values,current):
            if not values: return True
            if '!'+current in values: return False
            positives=[value for value in values if not value.startswith('!')]
            return not positives or current in positives or 'any' in positives
        for path,pin in lock['packages'].items():
            if not path.startswith('node_modules/'): continue
            if pin.get('optional') is True and (not allows(pin.get('os'),'win32') or not allows(pin.get('cpu'),'x64')):
                excluded.append({'path':path,'version':pin.get('version'),'reason':'optional dependency excluded by its locked Windows x64 platform constraints'})
                continue
            installed=json.loads((repo/path/'package.json').read_text('utf8'))
            if installed.get('version')!=pin.get('version'): raise RuntimeError('Installed Node version differs from lock: '+path)
            checked.append({'name':installed.get('name'),'version':installed.get('version'),'license':installed.get('license'),'lockIntegrity':pin.get('integrity')})
        inventory=out/'NODE-DEPENDENCIES.json';inventory.write_text(json.dumps({'qualification':'installed Windows x64 versions matched lock; archive/file hashes measured; upstream tarball byte equivalence not reverified','platform':'win32','architecture':'x64','packages':checked,'excludedPlatformOptionals':excluded},indent=2),encoding='utf8')
        roots=['apps','packages','fixtures/actors','fixtures/quality','sdks','third-party','docs','node_modules']
        entries=[(path,path.relative_to(repo).as_posix()) for root in roots for path in files(repo/root)]
        for name in ['package.json','package-lock.json','LICENSE','THIRD_PARTY_NOTICES.md','README.md','scripts/quality-retained.mjs']:
            if not (repo/name).is_file(): raise RuntimeError('Missing required product/license file: '+name)
            entries.append((repo/name,name))
        # Windows loads XERJ's C++ dependency beside its executable on a clean host.
        entries.append((native_root/'vcruntime140.dll','packages/search/vendor/vcruntime140.dll'))
        entries.append((inventory,'NODE-DEPENDENCIES.json'))
        result['application']=archive(out/'siftwing-application-win-x64.zip',entries,{'role':'application','qualification':'working-tree snapshot, no runtime execution','packageLockSha256':digest(repo/'package-lock.json')})
    if 'documents' in roles:
        manifest=repo/'packages/documents/artifacts-manifest.json';ledger=json.loads(manifest.read_text('utf8'));assetroot=repo/'work/documents-artifacts/models';entries=[]
        for record in ledger['files']:
            rel=Path(record['path'])
            if rel.is_absolute() or '..' in rel.parts: raise RuntimeError('Unsafe document manifest path')
            path=assetroot/rel
            if path.stat().st_size!=record['bytes'] or digest(path)!=record['sha256']: raise RuntimeError('Document artifact mismatch: '+str(rel))
            entries.append((path,rel.as_posix()))
        entries += [(manifest,'BASELINE-ARTIFACTS-MANIFEST.json'),(repo/'docs/OCR-SOURCE-ASSESSMENT.md','BASELINE-ARTIFACT-PROVENANCE.md')]
        result['documents']=archive(out/'siftwing-cpu-documents.zip',entries,{'role':'documents','qualification':'actual per-file baseline hash verification; license provenance retained; complete redistribution review pending','artifactManifestSha256':digest(manifest)})
    if python_embed and 'python' in roles:
        portable=out/'portable-python';portable.mkdir()
        with zipfile.ZipFile(python_embed) as z:
            for name in z.namelist():
                p=Path(name)
                if p.is_absolute() or '..' in p.parts or '\\' in name: raise RuntimeError('Unsafe Python embed archive')
            z.extractall(portable)
        (portable/'python312._pth').write_text('python312.zip\n.\nLib/site-packages\nimport site\n',encoding='utf8')
        deps=repo/'work/documents-venv/Lib/site-packages';distributions=[]
        for info in sorted(deps.glob('*.dist-info/METADATA')):
            metadata=Parser().parsestr(info.read_text('utf8'));distributions.append({'name':metadata.get('Name'),'version':metadata.get('Version'),'licenseExpression':metadata.get('License-Expression'),'license':metadata.get('License')})
        installed={re.sub(r'[-_.]+','-',item['name']).lower():item['version'] for item in distributions}
        for line in (repo/'packages/documents/requirements-lock.txt').read_text('utf8').splitlines():
            if not line.strip() or line.startswith('#'): continue
            name,version=line.split('==',1)
            if installed.get(re.sub(r'[-_.]+','-',name).lower())!=version: raise RuntimeError('Installed Python version differs from lock: '+name)
        inventory=out/'PYTHON-DEPENDENCIES.json';inventory.write_text(json.dumps({'qualification':'vendored installed ABI-compatible dependency candidate; imports/redistribution qualification pending','distributions':distributions},indent=2),encoding='utf8')
        entries=[(p,p.relative_to(portable).as_posix()) for p in files(portable)]
        entries += [(p,'Lib/site-packages/'+p.relative_to(deps).as_posix()) for p in files(deps)]
        entries += [(inventory,'PYTHON-DEPENDENCIES.json'),(repo/'packages/documents/requirements-lock.txt','requirements-lock.txt')]
        result['python']=archive(out/'siftwing-python312-cpu-candidate.zip',entries,{'role':'python','qualification':'official isolated embed runtime plus vendored dependencies; not a copied venv','pythonVersion':'3.12.10','requirementsSha256':digest(repo/'packages/documents/requirements-lock.txt')})
    (out/'build-receipt.json').write_text(json.dumps(result,indent=2),encoding='utf8')
    print(json.dumps(result,indent=2),flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser();parser.add_argument('--repo',type=Path,default=Path.cwd());parser.add_argument('--output',type=Path,required=True);parser.add_argument('--python-embed',type=Path);parser.add_argument('--roles',nargs='+',choices=['application','documents','python','browser']);parser.add_argument('--browser-dir',type=Path)
    args=parser.parse_args();build(args.repo.resolve(),args.output.resolve(),args.python_embed.resolve() if args.python_embed else None,args.roles,args.browser_dir.resolve() if args.browser_dir else None)
