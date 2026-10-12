import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync,spawnSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,existsSync,readdirSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
function fixture(t,entries){const root=mkdtempSync(join(tmpdir(),'siftwing-runtime-'));t.after(()=>rmSync(root,{recursive:true}));const archive=join(root,'runtime.zip');execFileSync(process.env.PYTHON??'python',['-c','import zipfile,json,sys\nwith zipfile.ZipFile(sys.argv[1],"w",compression=zipfile.ZIP_DEFLATED) as z:\n for name,text in json.loads(sys.argv[2]).items(): z.writestr(name,text)',archive,JSON.stringify(entries)]);return {root,archive,destination:join(root,'runtime-v1'),sha:createHash('sha256').update(readFileSync(archive)).digest('hex')};}
function extract(f,extra=[]){return spawnSync('pwsh',['-NoProfile','-File','packages/installer/Expand-VerifiedRuntime.ps1','-Archive',f.archive,'-Sha256',f.sha,'-Destination',f.destination,...extra],{encoding:'utf8',windowsHide:true});}
test('verified runtime ZIP publishes complete bytes to a new owned directory and preserves existing versions',t=>{
 const f=fixture(t,{'node-v-fixture/node.exe':'fixture executable bytes','node-v-fixture/LICENSE':'fixture license'});const result=extract(f);assert.equal(result.status,0,result.stderr);assert.equal(JSON.parse(result.stdout).verified,true);assert.equal(readFileSync(join(f.destination,'node-v-fixture','node.exe'),'utf8'),'fixture executable bytes');
 const again=extract(f);assert.notEqual(again.status,0);assert.equal(readFileSync(join(f.destination,'node-v-fixture','node.exe'),'utf8'),'fixture executable bytes');
});
test('archive checksum, traversal and expanded-size failures publish nothing and leave no partial staging folder',t=>{
 for(const [entries,overrides,args] of [[{'node.exe':'tiny'},{sha:'0'.repeat(64)},[]],[{'../escaped.txt':'malicious'},{},[]],[{'node.exe':'longer than budget'},{},['-MaxExpandedBytes','5']]]){const f={...fixture(t,entries),...overrides};const result=extract(f,args);assert.notEqual(result.status,0,'unsafe runtime archive must fail');assert.equal(existsSync(f.destination),false);assert.equal(existsSync(join(f.root,'escaped.txt')),false);assert.deepEqual(readdirSync(f.root).filter(name=>name.startsWith('.siftwing-stage-')),[]);}
});
test('case-colliding archive paths and file-directory collisions cannot overwrite runtime content',t=>{
 for(const entries of [{'node.exe':'first','NODE.EXE':'second'},{'node.exe':'first','node.exe/child':'second'}]){const f=fixture(t,entries);const result=extract(f);assert.notEqual(result.status,0);assert.equal(existsSync(f.destination),false);}
});
