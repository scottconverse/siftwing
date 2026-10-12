import {test} from 'node:test';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createServer} from 'node:http';
import {resolve,join} from 'node:path';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {randomBytes} from 'node:crypto';
import {Platform} from '../packages/platform/index.mjs';
import {createHttpService} from '../apps/server.mjs';
const token=randomBytes(32).toString('hex');
async function python(script,env={}) {
  return await new Promise((resolvePromise,reject)=>{
    const child=spawn('python',['-c',script],{env:{...process.env,PYTHONPATH:resolve('sdks/python/src'),PYTHONDONTWRITEBYTECODE:'1',...env},windowsHide:true});
    let stdout='',stderr='';const timer=setTimeout(()=>{child.kill();reject(new Error('Python SDK test exceeded 15 seconds'));},15000);
    child.stdout.on('data',chunk=>stdout+=chunk);child.stderr.on('data',chunk=>stderr+=chunk);child.once('error',error=>{clearTimeout(timer);reject(error);});
    child.once('exit',code=>{clearTimeout(timer);resolvePromise({code,stdout,stderr});});
  });
}
async function fixture(t,handler) {const server=createServer(handler);await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>{server.closeAllConnections();server.close(resolve);}));return `http://127.0.0.1:${server.address().port}`;}
test('Python SDK unwraps tool data and sends the actual authenticated Siftwing protocol',async t=>{
  let request;
  const url=await fixture(t,async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;request={path:req.url,body:JSON.parse(body),auth:req.headers.authorization};res.setHeader('content-type','application/json');res.end(JSON.stringify({data:{snapshotId:'fixture-search',coverage:{returned:1}}}));});
  const result=await python("import json,os; from siftwing import Client; print(json.dumps(Client(os.environ['URL']).call('web_search', {'query':'fixture'})))",{URL:url,SIFTWING_TOKEN:token,HTTP_PROXY:'http://127.0.0.1:1',http_proxy:'http://127.0.0.1:1',NO_PROXY:'',no_proxy:''});
  assert.equal(result.code,0,result.stderr);assert.deepEqual(JSON.parse(result.stdout),{snapshotId:'fixture-search',coverage:{returned:1}});assert.deepEqual(request.body,{query:'fixture'});assert.equal(request.path,'/v1/tools/web_search');assert.equal(request.auth,`Bearer ${token}`);
});
test('Python SDK refuses redirects, oversized/non-JSON responses and invalid endpoint credentials without exposing tokens',async t=>{
  let redirected=0;const destination=await fixture(t,(req,res)=>{redirected++;res.end('{}');});
  const url=await fixture(t,(req,res)=>{if(req.url.endsWith('redirect')){res.writeHead(302,{location:destination});res.end();}else if(req.url.endsWith('huge'))res.end(JSON.stringify({data:'x'.repeat(200)}));else res.end('not JSON '+token);});
  const script="import os; from siftwing import Client,SiftwingError; c=Client(os.environ['URL'],max_response_bytes=64)\nfor name in ['redirect','huge','bad']:\n try: c.call(name); raise AssertionError('unsafe success '+name)\n except SiftwingError as e: assert os.environ['SIFTWING_TOKEN'] not in str(e); print(type(e).__name__)\ntry: Client('http://user:password@localhost:4310'); raise AssertionError('credentials allowed')\nexcept ValueError: pass";
  const result=await python(script,{URL:url,SIFTWING_TOKEN:token});assert.equal(result.code,0,result.stderr);assert.equal(result.stdout.trim().split('\n').length,3);assert.equal(redirected,0);
});
test('Python SDK uses token file references and real shared retained evidence/collections through HTTP',async t=>{
  const dataDir=mkdtempSync(join(tmpdir(),'siftwing-python-'));const tokenFile=join(dataDir,'api-token');writeFileSync(tokenFile,token);
  const platform=new Platform({dataDir}); const service=await createHttpService({platform,token});
  t.after(async()=>{await service.close();await platform.close();rmSync(dataDir,{recursive:true});});
  const script="import json,os,base64; from siftwing import Client\nc=Client(os.environ['URL'],token_file=os.environ['TOKEN_FILE'])\ne=c.call('evidence_import',{'sourceUrl':'https://example.com/python-fixture','text':'Python retained marker','bytesBase64':base64.b64encode(b'Python retained marker').decode(),'completeness':'full'})\np=c.call('evidence_page',{'evidenceId':e['id'],'offset':0,'size':100})\ncollection=c.call('collection_create',{'name':'Python sources','evidenceIds':[e['id']]})\nexported=c.call('collection_export',{'collectionId':collection['id'],'format':'markdown'})\nassert 'Python retained marker' in exported; assert e['id'] in json.dumps(c.call('evidence_search',{'query':'retained','collectionId':collection['id']})); print(json.dumps({'id':e['id'],'collectionId':collection['id'],'page':p,'exported':exported}))";
  const result=await python(script,{URL:service.url,TOKEN_FILE:tokenFile,SIFTWING_TOKEN:''});assert.equal(result.code,0,result.stderr);const data=JSON.parse(result.stdout);assert.equal(platform.evidenceStore.getCollection(data.collectionId).evidenceIds[0],data.id);assert.match(data.exported,/Python retained marker/);
});
test('Python research creation/status/cancel uses the real durable shared run service and aborts fixture discovery work',async t=>{
  const dataDir=mkdtempSync(join(tmpdir(),'siftwing-python-research-'));const platform=new Platform({dataDir});let acquired=false,cancelled=false;
  const discovery={async search(args,{signal}){acquired=true;return await new Promise((resolve,reject)=>{if(signal.aborted){cancelled=true;reject(signal.reason);}else signal.addEventListener('abort',()=>{cancelled=true;reject(signal.reason);},{once:true});});},close(){}};
  const service=await createHttpService({platform,token,discovery});t.after(async()=>{await service.close();await platform.close();rmSync(dataDir,{recursive:true});});
  const result=await python("import json,os,time; from siftwing import Client\nc=Client(os.environ['URL']); job=c.research('Fixture cancellation',max_searches=1,max_fetches=1,deadline_ms=2000); assert c.job_status(job['id'])['kind']=='research'; time.sleep(0.05); cancelled=c.cancel(job['id']); assert cancelled['status']=='ABORTED'; assert c.result(job['id'])['executionStatus']=='ABORTED'; assert isinstance(c.export(job['id']),str); print(json.dumps({'id':job['id'],'status':cancelled['status']}))",{URL:service.url,SIFTWING_TOKEN:token});
  assert.equal(result.code,0,result.stderr);const receipt=JSON.parse(result.stdout);assert.equal(platform.getRun(receipt.id).status,'ABORTED');assert.equal(acquired,true);assert.equal(cancelled,true);
});
test('Python SDK translates socket timeout and HTTP errors with bounded metadata, and rejects invalid local parameters',async t=>{
  const url=await fixture(t,(req,res)=>{if(req.url.endsWith('slow'))return;res.writeHead(429,{'retry-after':'4','content-type':'application/json'});res.end(JSON.stringify({error:'echo '+token,code:'RATE_LIMITED'}));});
  const script="import os; from siftwing import Client,SiftwingConnectionError,SiftwingAPIError; c=Client(os.environ['URL'],timeout=0.05)\ntry: c.call('slow'); raise AssertionError('timeout failed')\nexcept SiftwingConnectionError as e: assert os.environ['SIFTWING_TOKEN'] not in str(e)\ntry: c.call('limited'); raise AssertionError('HTTP failure ignored')\nexcept SiftwingAPIError as e: assert e.status==429 and e.retry_after==4 and e.code=='RATE_LIMITED'; assert os.environ['SIFTWING_TOKEN'] not in str(e)\nfor operation,arguments in [('bad/name',{}),('web_search',[]),('web_search',{'query':float('nan')})]:\n try: c.call(operation,arguments); raise AssertionError('invalid input accepted')\n except ValueError: pass\nfor config in [{'timeout':0},{'timeout':float('inf')},{'max_response_bytes':0},{'token':'bad\\r\\nheader'},{'base_url':'http://example.com','token':'fixture'}]:\n try: Client(**config); raise AssertionError('unsafe configuration accepted')\n except ValueError: pass\nprint('safety verified')";
  const response=await python(script,{URL:url,SIFTWING_TOKEN:token});assert.equal(response.code,0,response.stderr);assert.equal(response.stdout.trim(),'safety verified');
});
test('Python SDK rejects malformed nested/nonfinite JSON and incorrect service envelopes without raw-body reflection',async t=>{
  const url=await fixture(t,(req,res)=>{if(req.url.endsWith('nested'))res.end('['.repeat(2000)+'0'+']'.repeat(2000));else if(req.url.endsWith('nonfinite'))res.end('{"data":NaN}');else res.end('{"wrongService":true}');});
  const script="import os; from siftwing import Client,SiftwingConnectionError; c=Client(os.environ['URL'])\nfor name in ['nonfinite','nested','wrong']:\n try: c.call(name); raise AssertionError('invalid protocol accepted '+name)\n except SiftwingConnectionError: pass\nprint('malformed protocol rejected')";
  const result=await python(script,{URL:url,SIFTWING_TOKEN:token});assert.equal(result.code,0,result.stderr);assert.equal(result.stdout.trim(),'malformed protocol rejected');
});
test('Python convenience helpers map stable Python parameters to the shared tool contract',async t=>{
  const calls=[];const url=await fixture(t,async(req,res)=>{let body='';for await(const chunk of req)body+=chunk;const record={name:req.url.split('/').at(-1),args:JSON.parse(body)};calls.push(record);res.end(JSON.stringify({data:record}));});
  const script="import os,json; from siftwing import Client; c=Client(os.environ['URL'])\nassert c.search('fixture',max_results=2)=={'name':'web_search','args':{'query':'fixture','maxResults':2}}\nr=c.research('question',requirements=['source'],max_searches=2,deadline_ms=1000); assert r['name']=='research_create' and r['args']['maxSearches']==2\nassert c.extract(evidence_id='Efixture',mode='metadata')['args']['evidenceId']=='Efixture'\nassert c.job_status('run_1')['name']=='run_get'; assert c.cancel('run_1')['name']=='run_abort'\nassert c.pause('run_1')['name']=='research_pause'; assert c.resume('run_1')['name']=='research_resume'; assert c.result('run_1')['name']=='research_result'; assert c.export('run_1',format='markdown')['name']=='research_export'\nassert c.create_collection('sources',evidence_ids=['Efixture'])['args']['evidenceIds']==['Efixture']; assert c.get_collection('Cfixture')['name']=='collection_get'; assert c.list_collections()['name']=='collection_list'; assert c.add_to_collection('Cfixture',['Efixture'])['name']=='collection_add'; assert c.pin_collection('Cfixture',False)['args']['pinned']==False; assert c.export_collection('Cfixture',format='markdown')['name']=='collection_export'\nassert c.evidence_page('Efixture',offset=4,size=10)['args']['offset']==4; assert c.evidence_search('marker',collection_id='Cfixture')['args']['collectionId']=='Cfixture'; print('helpers verified')";
  const response=await python(script,{URL:url,SIFTWING_TOKEN:token});assert.equal(response.code,0,response.stderr);assert.equal(calls.length,17);assert.equal(response.stdout.trim(),'helpers verified');
});
