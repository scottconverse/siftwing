import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,mkdirSync,appendFileSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {Platform} from '../packages/platform/index.mjs';
import {createHttpService} from '../apps/server.mjs';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {M4_MODEL,M4_ENDPOINT} from '../packages/synthesis/m4.ts';
const exec=promisify(execFile);

test('M4 cancel is terminal within 5 seconds through API CLI MCP; late output cannot change it',async()=>{
 const root=resolve('work/m4-data');mkdirSync(root,{recursive:true});
 const dataDir=mkdtempSync(join(root,'cancel-')),token='m4-cancel-nonsecret-fixture-token';
 const platform=new Platform({dataDir}),pending=[];
 const research={get:id=>({id,kind:'research',status:'SUCCEEDED'}),result:()=>({question:'Unchanged M3 research',evidenceIds:['E1']}),close(){}};
 const synthesis={synthesize:()=>new Promise(resolve=>pending.push(resolve)),close(){}};
 const broker={getRoute:id=>({id,family:'openai-compatible',endpoint:M4_ENDPOINT,modelId:M4_MODEL,secretRef:'M4_GATEWAY'})};
 const service=await createHttpService({platform,token,research,synthesis,broker});
 const ledger=resolve('work/m4-processes.txt');
 appendFileSync(ledger,`START UTC=${new Date().toISOString()} PID=${process.pid} PORT=${new URL(service.url).port} DATA_DIR=${dataDir} ROLE=m4-cancel-test\n`);
 const op=async(name,args={})=>{const response=await fetch(service.url+'/v1/tools/'+name,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args)});const json=await response.json();assert.equal(response.status,200,JSON.stringify(json));return json.data;};
 const client=new Client({name:'m4-cancel',version:'1'});let mcpPid;
 try {
  const transport=new StdioClientTransport({command:process.execPath,args:['apps/cli.mjs','mcp'],env:{...process.env,SIFTWING_URL:service.url,SIFTWING_TOKEN:token},stderr:'pipe'});await client.connect(transport);mcpPid=transport.pid;appendFileSync(ledger,`START UTC=${new Date().toISOString()} PID=${mcpPid} PORT=stdio DATA_DIR=${dataDir} ROLE=m4-cancel-mcp\n`);
  assert.ok((await client.listTools()).tools.some(t=>t.name==='siftwing_synthesis_cancel'));
  assert.match(readFileSync('apps/console.html','utf8'),/id="synthesisCancel"/);
  assert.match(readFileSync('apps/document-console.js','utf8'),/call\('synthesis_cancel'/);
  for(const via of ['API','CLI','MCP']) {
   const run=await op('synthesis_create',{researchRunId:'R1',routeId:'M4'});
   const beforeResearch=research.result('R1');const started=performance.now();let cancelled;
   if(via==='API')cancelled=await op('synthesis_cancel',{runId:run.id});
   if(via==='CLI'){const {stdout}=await exec(process.execPath,['apps/cli.mjs','synthesis_cancel',JSON.stringify({runId:run.id})],{windowsHide:true,env:{...process.env,SIFTWING_URL:service.url,SIFTWING_TOKEN:token}});cancelled=JSON.parse(stdout).data;}
   if(via==='MCP'){const result=await client.callTool({name:'siftwing_synthesis_cancel',arguments:{runId:run.id}});assert.equal(result.isError,false);cancelled=result.structuredContent.data;}
   const elapsedMs=Math.round(performance.now()-started);assert.equal(cancelled.status,'CANCELLED');assert.ok(elapsedMs<5000);
   const before=await op('synthesis_result',{runId:run.id}),beforeRun=await op('synthesis_get',{runId:run.id});
   pending.shift()({ok:true,status:'COMPLETE',answer:'Late unsupported answer',claims:[{text:'Late sentence.',quote:'Late quote.',passageId:'P1'}]});
   await new Promise(r=>setTimeout(r,30));
   assert.deepEqual(await op('synthesis_result',{runId:run.id}),before);assert.deepEqual(await op('synthesis_get',{runId:run.id}),beforeRun);assert.deepEqual(research.result('R1'),beforeResearch);
   console.log(JSON.stringify({via,status:cancelled.status,elapsedMs,lateResultChanged:false,researchChanged:false}));
  }
 } finally {
  for(const release of pending)release({ok:false,error:{code:'CANCELLED'}});
  await client.close();await service.close();await platform.close();
  appendFileSync(ledger,`LISTENER_CLOSED UTC=${new Date().toISOString()} PID=${process.pid} PORT=${new URL(service.url).port}\n`);
 }
});
