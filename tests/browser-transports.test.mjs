import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';
import {Platform} from '../packages/platform/index.mjs';import {createHttpService} from '../apps/server.mjs';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
test('shared HTTP/MCP browser controls enforce schema and await owned render cancellation',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'siftwing-browser-transport-')),platform=new Platform({dataDir,actorRoot:resolve('fixtures/actors')}),token='owned-browser-fixture-token-32-characters';let started,settled=false,calls=0;
 const waiting=new Promise(resolve=>started=resolve),renderer={readiness:()=>({status:'FIXTURE',launchVerified:false}),async render(input,{signal}){calls++;started();await new Promise((resolve,reject)=>{const abort=()=>{settled=true;reject(Object.assign(Error('Cancelled'),{code:'BROWSER_CANCELLED',physicalSettlement:{workerExited:true,guardedRequestsSettled:true,fixture:true}}));};if(signal.aborted)abort();else signal.addEventListener('abort',abort,{once:true});});}};
 const service=await createHttpService({platform,token,browserRenderer:renderer}),client=new Client({name:'browser-boundary-fixture',version:'1'});
 const call=async(name,args={})=>{const response=await fetch(service.url+'/v1/tools/'+name,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args)});return{status:response.status,body:await response.json()};};
 try{
  await client.connect(new StreamableHTTPClientTransport(new URL(service.url+'/mcp/stream'),{requestInit:{headers:{authorization:'Bearer '+token}}}));
  assert.ok((await client.listTools()).tools.some(tool=>tool.name==='siftwing_browser_create'));
  assert.equal((await call('browser_create',{url:'https://fixture.example/',executablePath:'arbitrary.exe'})).status,400);assert.equal(calls,0);
  const created=(await call('browser_create',{url:'https://fixture.example/',timeoutMs:1000})).body.data;await waiting;
  const sample=(await call('status_read')).body.data;assert.equal(sample.jobs.find(job=>job.id===created.id).kind,'browser');
  const cancelled=await client.callTool({name:'siftwing_cancel',arguments:{runId:created.id}});assert.equal(cancelled.structuredContent.data.status,'ABORTED');assert.equal(settled,true);
  const output=(await call('browser_result',{runId:created.id})).body.data;assert.equal(output.executionStatus,'ABORTED');assert.equal(output.evidenceId,null);assert.equal(output.physicalSettlement.fixture,true);assert.equal(calls,1);
  const html=await(await fetch(service.url)).text();assert.ok(html.includes('browserStart'));assert.equal((await fetch(service.url+'/browser-console.js')).status,200);
 }finally{await client.close();await service.close();await platform.close();rmSync(dataDir,{recursive:true});}
});
