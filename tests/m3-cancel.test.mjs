import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {spawn} from 'node:child_process';
import {setTimeout as delay} from 'node:timers/promises';
import {Platform} from '../packages/platform/index.mjs';
import {createHttpService} from '../apps/server.mjs';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';

test('M3-6 research_cancel is shared, bounded, terminal and rejects late search results',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'siftwing-m3-cancel-')),token='m3-cancel-owned-service-token';
 const platform=new Platform({dataDir});let lateReplies=0;
 const discovery={async search(){await delay(1200);lateReplies++;return {ok:true,items:[{url:'https://example.com/late',title:'Late source'}]};},async fetch(){throw Error('Cancelled job must never fetch');},close(){}};
 const service=await createHttpService({platform,token,discovery});
 const op=async(name,args={})=>{const r=await fetch(service.url+'/v1/tools/'+name,{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args)});const j=await r.json();assert.equal(r.status,200,JSON.stringify(j));return j.data;};
 const client=new Client({name:'m3-cancel-check',version:'1'});
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['apps/cli.mjs','mcp'],env:{...process.env,SIFTWING_URL:service.url,SIFTWING_TOKEN:token},stderr:'pipe'}));
  assert.ok((await client.listTools()).tools.some(t=>t.name==='siftwing_research_cancel'));
  for(const via of ['API','CLI','MCP']){
   const run=await op('research_create',{question:'Delayed cancellation source',maxSearches:1,maxFetches:1});
   const started=Date.now();let cancelled;
   if(via==='API') cancelled=await op('research_cancel',{runId:run.id});
   if(via==='MCP'){const r=await client.callTool({name:'siftwing_research_cancel',arguments:{runId:run.id}});assert.equal(r.isError,false);cancelled=r.structuredContent.data;}
   if(via==='CLI') cancelled=await new Promise((resolve,reject)=>{const c=spawn(process.execPath,['apps/cli.mjs','research_cancel',JSON.stringify({runId:run.id})],{windowsHide:true,env:{...process.env,SIFTWING_URL:service.url,SIFTWING_TOKEN:token}});let out='',err='';c.stdout.on('data',v=>out+=v);c.stderr.on('data',v=>err+=v);c.on('error',reject);c.on('exit',code=>code?reject(Error(err)):resolve(JSON.parse(out).data));});
   assert.equal(cancelled.status,'CANCELLED');assert.ok(Date.now()-started<5000);
   const before=await op('research_result',{runId:run.id});await delay(180);
   assert.deepEqual(await op('research_result',{runId:run.id}),before);
   assert.deepEqual(before.evidenceIds,[]);assert.deepEqual(before.searchReceipts,[]);
   console.log(JSON.stringify({via,status:cancelled.status,elapsedMs:Date.now()-started,lateResultChanged:false}));
  }
  assert.equal(lateReplies,3);
 }finally{await client.close();await service.close();await platform.close();rmSync(dataDir,{recursive:true});}
});
