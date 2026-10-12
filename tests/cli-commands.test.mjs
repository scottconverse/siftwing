import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {spawn} from 'node:child_process';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {VERSION} from '../apps/operations.mjs';
function cli(args,env={}){return new Promise((resolve,reject)=>{const child=spawn(process.execPath,['apps/cli.mjs',...args],{env:{...process.env,...env},windowsHide:true});let out='',err='';child.stdout.on('data',v=>out+=v);child.stderr.on('data',v=>err+=v);child.on('error',reject);child.on('close',code=>resolve({code,out,err}));});}
test('version is local and help advertises every required product CLI verb',async()=>{
 const version=await cli(['version'],{SIFTWING_DATA_DIR:'missing-cli-fixture'});
 assert.equal(version.code,0,version.err);assert.equal(version.out.trim(),VERSION);
 const help=await cli(['help']);for(const command of ['search','research','extract','ocr','jobs','cancel','export','models','serve','mcp','doctor','version'])assert.match(help.out,new RegExp(`\\b${command}\\b`));
});
test('serve starts the owned authenticated service and mcp uses that same live service',async t=>{
 const directory=mkdtempSync(join(tmpdir(),'siftwing-cli-service-'));
 const env={...process.env,SIFTWING_DATA_DIR:directory,SIFTWING_PORT:'0',SIFTWING_TOKEN:'cli-service-fixture-token-24'};
 const child=spawn(process.execPath,['apps/cli.mjs','serve'],{env,windowsHide:true});
 const closed=new Promise(resolve=>child.once('close',resolve));let errors='';child.stderr.on('data',v=>errors+=v);
 t.after(async()=>{child.kill();await closed;rmSync(directory,{recursive:true});});
 const url=await new Promise((resolve,reject)=>{let output='';const timer=setTimeout(()=>reject(new Error('serve did not become ready: '+errors)),10000);child.once('error',e=>{clearTimeout(timer);reject(e);});child.once('exit',code=>{clearTimeout(timer);reject(new Error('serve exited '+code+': '+errors));});child.stdout.on('data',v=>{output+=v;const match=output.match(/Siftwing console: (http:\/\/127\.0\.0\.1:\d+)/);if(match){clearTimeout(timer);resolve(match[1]);}});});
 assert.equal((await fetch(url+'/health')).status,401);
 const health=await fetch(url+'/health',{headers:{authorization:`Bearer ${env.SIFTWING_TOKEN}`}});assert.equal(health.status,200);assert.equal((await health.json()).version,VERSION);
 const client=new Client({name:'siftwing-cli-fixture',version:'1'});
 try{await client.connect(new StdioClientTransport({command:process.execPath,args:['apps/cli.mjs','mcp'],env:{...env,SIFTWING_URL:url},stderr:'pipe'}));assert.ok((await client.listTools()).tools.some(tool=>tool.name==='siftwing_search'));const result=await client.callTool({name:'siftwing_model_connections_list',arguments:{}});assert.equal(result.isError,false);assert.deepEqual(result.structuredContent.data,[]);}finally{await client.close();}
});
test('product CLI verbs dispatch exact JSON to existing authenticated operations',async t=>{
 const requests=[];const server=createServer(async(req,res)=>{let body='';for await(const part of req)body+=part;requests.push({path:req.url,auth:req.headers.authorization,args:JSON.parse(body)});res.setHeader('content-type','application/json');res.end(JSON.stringify({data:{operation:req.url}}));});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
 const env={SIFTWING_URL:`http://127.0.0.1:${server.address().port}`,SIFTWING_TOKEN:'cli-fixture-token'};
 for(const [command,args,operation] of [['search',{query:'fixture'},'web_search'],['research',{question:'fixture'},'research_create'],['extract',{evidenceId:'E1'},'document_extract'],['ocr',{evidenceId:'E1'},'document_create'],['jobs',{},'runs_list'],['jobs',{runId:'R1'},'run_get'],['cancel',{runId:'R1'},'run_abort'],['export',{runId:'R1',format:'json'},'research_export'],['export',{collectionId:'C1'},'collection_export'],['models',{},'model_connections_list'],['models',{connectionId:'M1'},'model_inventory']]){
  const result=await cli([command,JSON.stringify(args)],env);assert.equal(result.code,0,result.err);assert.deepEqual(requests.at(-1),{path:`/v1/tools/${operation}`,auth:'Bearer cli-fixture-token',args});
 }
 const count=requests.length;const invalid=await cli(['export',JSON.stringify({runId:'R1',collectionId:'C1'})],env);assert.equal(invalid.code,1);assert.equal(requests.length,count);
});
