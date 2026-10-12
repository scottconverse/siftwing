import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomBytes} from 'node:crypto';
import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js';
import {Platform} from '../packages/platform/index.mjs';
import {createHttpService} from '../apps/server.mjs';
import {TOOLS} from '../apps/operations.mjs';
async function setup(t){
  const dataDir=mkdtempSync(join(tmpdir(),'siftwing-mcp-names-')),token=randomBytes(32).toString('hex');const platform=new Platform({dataDir});
  const calls=[],state={acquired:false,cancelled:false};const discovery={async search(args,{signal}={}){calls.push(args);if(args.query==='slow'){state.acquired=true;await new Promise((resolve,reject)=>{if(signal.aborted){state.cancelled=true;reject(signal.reason);}else signal.addEventListener('abort',()=>{state.cancelled=true;reject(signal.reason);},{once:true});});}return {query:args.query,results:[],coverage:{returned:0}};},async extract(args){return {evidenceId:args.evidenceId,mode:args.mode,data:'fixture-only extraction'};},close(){}};
  const service=await createHttpService({platform,token,discovery});t.after(async()=>{await service.close();await platform.close();rmSync(dataDir,{recursive:true});});
  async function client(mode='http',credential=token){const client=new Client({name:'siftwing-names-test',version:'1'});const transport=mode==='stdio'?new StdioClientTransport({command:process.execPath,args:['apps/mcp.mjs'],cwd:process.cwd(),env:{...process.env,SIFTWING_URL:service.url,SIFTWING_TOKEN:credential,SIFTWING_DATA_DIR:dataDir},stderr:'pipe'}):new StreamableHTTPClientTransport(new URL(service.url+'/mcp/stream'),{requestInit:{headers:{authorization:'Bearer '+credential}}});await client.connect(transport);t.after(()=>client.close());return client;}
  return {service,client,calls,state,token};
}
const requiredNames=['siftwing_search','siftwing_extract','siftwing_research','siftwing_job_status','siftwing_cancel'];
test('real MCP HTTP catalog advertises documented Siftwing names once and shares dispatch with canonical legacy calls',async t=>{
  const fixture=await setup(t),client=await fixture.client();const catalog=await client.listTools();const names=catalog.tools.map(tool=>tool.name);
  assert.ok(requiredNames.every(name=>names.includes(name)),JSON.stringify(names));assert.equal(names.length,TOOLS.length);assert.equal(new Set(names).size,names.length);assert.ok(names.every(name=>name.startsWith('siftwing_')));assert.equal(names.includes('web_search'),false);
  for(const name of ['siftwing_search','web_search']){const result=await client.callTool({name,arguments:{query:name}});assert.equal(result.isError,false);assert.equal(result.structuredContent.data.query,name);}
  assert.equal(fixture.calls.length,2);
  const invalid=await client.callTool({name:'siftwing_search',arguments:{query:'source',category:'unsupported'}});assert.equal(invalid.isError,true);assert.equal(fixture.calls.length,2);
  const unknown=await client.callTool({name:'siftwing_no_such_tool',arguments:{}});assert.equal(unknown.isError,true);
  const rawCatalog=await(await fetch(fixture.service.url+'/v1/tools',{headers:{authorization:'Bearer '+fixture.token}})).json();assert.ok(rawCatalog.data.some(tool=>tool.name==='web_search'));assert.equal(rawCatalog.data.some(tool=>tool.name==='siftwing_search'),false);
});
test('prefixed direct search cancellation reaches actual fixture work through HTTP and stdio',async t=>{
  for(const mode of ['http','stdio']){
    const fixture=await setup(t),client=await fixture.client(mode),controller=new AbortController();const pending=client.callTool({name:'siftwing_search',arguments:{query:'slow'}},undefined,{signal:controller.signal});const rejection=assert.rejects(pending);
    for(let n=0;n<100&&!fixture.state.acquired;n++)await new Promise(resolve=>setTimeout(resolve,10));assert.equal(fixture.state.acquired,true);controller.abort(new Error('Fixture cancellation'));await rejection;
    for(let n=0;n<100&&!fixture.state.cancelled;n++)await new Promise(resolve=>setTimeout(resolve,10));assert.equal(fixture.state.cancelled,true,mode+' cancellation must reach service worker');
  }
});
test('documented extract/research/status/cancel verbs dispatch their shared operations without native work',async t=>{
  const fixture=await setup(t),client=await fixture.client();const extraction=await client.callTool({name:'siftwing_extract',arguments:{evidenceId:'Efixture',mode:'text'}});assert.equal(extraction.isError,false);assert.equal(extraction.structuredContent.data.data,'fixture-only extraction');
  const created=await client.callTool({name:'siftwing_research',arguments:{question:'Fixture question',maxSearches:1,maxFetches:1,deadlineMs:1000}});assert.equal(created.isError,false);const id=created.structuredContent.data.id;
  const inspected=await client.callTool({name:'siftwing_job_status',arguments:{runId:id}});assert.equal(inspected.isError,false);assert.equal(inspected.structuredContent.data.kind,'research');
  const cancelled=await client.callTool({name:'siftwing_cancel',arguments:{runId:id}});assert.equal(cancelled.isError,false);assert.equal(cancelled.structuredContent.data.id,id);
});
test('real stdio and HTTP catalogs match and stdio dispatches prefixed and raw tools through authenticated canonical HTTP',async t=>{
  const fixture=await setup(t),http=await fixture.client(),stdio=await fixture.client('stdio');const a=await http.listTools(),b=await stdio.listTools();assert.deepEqual(b.tools,a.tools);
  for(const name of ['siftwing_search','web_search']){const result=await stdio.callTool({name,arguments:{query:name}});assert.equal(result.isError,false);assert.equal(result.structuredContent.data.query,name);}
  const unauthorized=await fixture.client('stdio','incorrect-fixture-token');const failure=await unauthorized.callTool({name:'siftwing_actors_list',arguments:{}});assert.equal(failure.isError,true);assert.equal(fixture.calls.length,2);
  const invalid=await stdio.callTool({name:'siftwing_search',arguments:{query:'source',maxResults:0}});assert.equal(invalid.isError,true);const unknown=await stdio.callTool({name:'siftwing_siftwing_search',arguments:{query:'source'}});assert.equal(unknown.isError,true);assert.equal(fixture.calls.length,2);
  await assert.rejects(fixture.client('http','incorrect-fixture-token'));
  const response=await fetch(fixture.service.url+'/v1/tools');assert.equal(response.status,401);
});
