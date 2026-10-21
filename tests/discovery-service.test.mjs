import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createDiscovery } from '../packages/discovery/service.ts';
import { fetchBytes } from '../packages/discovery/vendor/wagalo/http.ts';
import { createEvidenceStore } from '../packages/evidence/index.ts';

const ddg='<a class="result-link" href="https://source.example/a">Budget source</a><td class="result-snippet">2026-10-01 - Budget passage</td><a class="result-link" href="https://source.example/b">Other source</a><td class="result-snippet">Other</td>';
const mojeek='<ul class="results-standard"><li><h2><a class="title" href="https://source.example/a">Budget source</a></h2><p class="s">Budget passage</p></li></ul>';
test('policy search backfills an authority query instead of admitting document-editor collisions',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-policy-')),evidence=createEvidenceStore(dir),queries=[];
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url)=>{
  if(url.hostname.includes('wikipedia'))return new Response(JSON.stringify(['',[],[],[]]));
  if(!url.hostname.includes('bing'))return new Response('<html><body></body></html>');
  const query=url.searchParams.get('q');queries.push(query);
  const official=query?.includes('site:gov');
  return new Response(`<ol><li class="b_algo"><h2><a href="${official?'https://example.gov/renew':'https://editor.example/docs'}">${official?'Oregon driver license renewal':'Documents online'}</a></h2><div class="b_caption"><p>${official?'Required documents for online driver license renewal in Oregon':'Create documents online'}</p></div></li></ol>`);
 }});
 try{
  const found=await d.search({query:'What documents does Oregon require to renew a driver license online?'});
  assert.deepEqual(found.items.map(row=>row.url),['https://example.gov/renew']);
  assert.ok(queries.some(query=>query.includes('site:gov')));
  assert.equal(found.searchMeta.queryRewrites[0].reason,'NO_POLICY_SUBJECT_MATCH');
  assert.ok(found.searchMeta.engineRequests<=16);
 }finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});
test('HTTP 200 CAPTCHA is a blocked engine outcome rather than empty coverage',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-challenge-')),evidence=createEvidenceStore(dir);const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async()=>new Response('<html><head><title>Captcha</title></head><body><div class="captcha-wrap">JavaScript is required to complete this challenge</div><script src="altcha.js"></script></body></html>')});
 try{const found=await d.search({query:'documentation',engines:['mojeek']});assert.equal(found.engineOutcomes[0].status,'blocked');assert.equal(found.coverage.succeeded,0);assert.equal(found.coverage.contributing,0);assert.equal(found.ok,false);assert.deepEqual(found.warnings,['mojeek:blocked']);}finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});
test('named engine adapters search sequentially and signed pages survive offline restart',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-discovery-')),evidence=createEvidenceStore(dir);let calls=[];
 const transport=async(url)=>{calls.push(url.toString());if(url.hostname.includes('duckduckgo'))return new Response(ddg);if(url.hostname.includes('mojeek'))return new Response(mojeek);return new Response(JSON.stringify(['budget',['Budget'],['Entity'],['https://source.example/a']]));};
 let d=createDiscovery({dataDir:dir,evidenceStore:evidence,testTransport:transport,testResolveHost:async()=>['8.8.8.8'],minIntervalMs:0});
 try{assert.equal(typeof d.search,'function');const found=await d.search({query:'budget',maxResults:1,engines:['duckduckgo','mojeek','wikipedia']});assert.equal(found.items.length,1);assert.equal(found.engineOutcomes.length,3);assert.ok(calls[0].includes('duckduckgo'));assert.ok(calls[1].includes('mojeek'));assert.ok(calls[2].includes('wikipedia'));assert.ok(found.cursor);d.close();calls=[];d=createDiscovery({dataDir:dir,evidenceStore:evidence,testTransport:async()=>{throw new Error('offline');},testResolveHost:async()=>['8.8.8.8'],minIntervalMs:0});const page=await d.search({cursor:found.cursor});assert.equal(page.items.length,1);assert.equal(page.cached,true);assert.equal(calls.length,0);await assert.rejects(()=>d.search({query:'budget',engines:['google']}),/engine/i);}
 finally{d.close?.();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('explicit engine order is preserved and the default searches the broader Wigolo pool',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-order-')),evidence=createEvidenceStore(dir),calls=[];const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url)=>{calls.push(url.hostname);return new Response(url.hostname.includes('mojeek')?mojeek:ddg);}});
 try{await d.search({query:'budget',engines:['mojeek','duckduckgo']});assert.ok(calls[0].includes('mojeek'));calls.length=0;const result=await d.search({query:'different'});assert.ok(result.engineOutcomes.some(o=>o.engine==='bing'));assert.ok(result.engineOutcomes.some(o=>o.engine==='duckduckgo'));assert.ok(calls.some(h=>h.includes('wikipedia')));}
 finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('one request per host is active and conditional refresh preserves original evidence identity',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-host-')),evidence=createEvidenceStore(dir);let active=0,maximum=0;const headers=[];const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url,opts)=>{active++;maximum=Math.max(active,maximum);try{await new Promise(r=>setTimeout(r,20));if(url.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');headers.push(opts.headers);return new Response(opts.headers['if-none-match']?null:html,{status:opts.headers['if-none-match']?304:200,headers:{'content-type':'text/html',etag:'"revision-1"','last-modified':'Thu, 01 Oct 2026 12:00:00 GMT'}});}finally{active--;}}});
 try{const results=await Promise.all([d.fetch({url:'https://source.example/one'}),d.fetch({url:'https://source.example/two'})]);assert.equal(maximum,1);const refreshed=await d.fetch({url:'https://source.example/one',forceRefresh:true});assert.equal(headers.at(-1)['if-none-match'],'"revision-1"');assert.equal(refreshed.evidenceId,results[0].evidenceId);assert.equal(refreshed.acquisition.status,304);assert.ok(refreshed.validatedAt);}
 finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('robots named agent rules block acquisition without fetching disallowed source',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-robots-')),evidence=createEvidenceStore(dir),calls=[];const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url)=>{calls.push(url.pathname);return new Response(url.pathname==='/robots.txt'?'User-agent: *\nAllow: /\n\nUser-agent: Siftwing\nDisallow: /secret\nAllow: /secret/public':html,{headers:{'content-type':'text/html'}});}});
 try{await assert.rejects(()=>d.fetch({url:'https://source.example/secret'}),/robots/i);assert.deepEqual(calls,['/robots.txt']);const allowed=await d.fetch({url:'https://source.example/secret/public'});assert.ok(allowed.evidenceId);}
 finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('strict source guards reject private normalized IPv6 and redirect credentials before network',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-guards-')),evidence=createEvidenceStore(dir);let calls=0;const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url)=>{calls++;if(url.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');return new Response('',{status:302,headers:{location:'https://name:pass@source.example/next'}});}});
 try{for(const url of ['http://[::127.0.0.1]/','http://[::ffff:127.0.0.1]/','http://localhost/','http://169.254.169.254/','https://name:pass@source.example/'])await assert.rejects(()=>d.fetch({url}),/private|loopback|credentials/i);assert.equal(calls,0);await assert.rejects(()=>d.fetch({url:'https://source.example/redirect'}),/credentials/i);assert.equal(calls,2);}
 finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('cancelled source stream is physically cancelled, byte limit is explicit and no evidence is written',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-cancel-')),evidence=createEvidenceStore(dir);let streamCancelled=false;const controller=new AbortController();const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url,opts)=>{if(url.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');if(url.pathname==='/large')return new Response('x'.repeat(2000001),{headers:{'content-type':'text/plain'}});return new Response(new ReadableStream({start(stream){opts.signal.addEventListener('abort',()=>{stream.error(opts.signal.reason);streamCancelled=true;},{once:true});},cancel(){streamCancelled=true;}}),{headers:{'content-type':'text/plain'}});}});
 try{const fetching=d.fetch({url:'https://source.example/slow'},{signal:controller.signal});const rejected=assert.rejects(fetching,/cancelled/);await new Promise(r=>setTimeout(r,50));controller.abort(new Error('cancelled'));await rejected;assert.equal(streamCancelled,true);await assert.rejects(()=>d.fetch({url:'https://source.example/large'}),/byte limit/);assert.equal(evidence.list().length,0);}
 finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

const html=`<!doctype html><html><head><title>Budget record</title><meta name="author" content="City Clerk"><meta property="article:published_time" content="2026-10-01"><script type="application/ld+json">{"@type":"Article","headline":"Budget record"}</script></head><body><article><h1>Budget record</h1><p>${'The council approved a public budget record. '.repeat(20)}</p><table><tr><th>Year</th><th>Total</th></tr><tr><td>2026</td><td>$500</td></tr></table><a href="/appendix">Appendix</a></article></body></html>`;

test('explicit schema completion uses the shared broker and rejects controls before acquisition',async()=>{
 const {executeOperation}=await import('../apps/operations.mjs');
 const dir=await mkdtemp(join(tmpdir(),'siftwing-schema-completion-')),evidence=createEvidenceStore(dir);let network=0,calls=0;
 const discovery=createDiscovery({dataDir:dir,evidenceStore:evidence,testTransport:async()=>{network++;throw Error('Unexpected acquisition');}});
 const body='<html><body><article><dl><dt>city</dt><dd>Longmont</dd><dt>year</dt><dd>2026</dd></dl></article></body></html>';
 const retained=evidence.acquire({sourceUrl:'https://source.example/schema',contentType:'text/html',bytes:Buffer.from(body),text:'city Longmont year 2026',completeness:'full'});
 const schema={type:'object',properties:{city:{type:'string'},year:{type:'number'}},required:['city','year'],additionalProperties:false};
 const broker={getRoute:id=>{if(id!=='explicit')throw Error('Unknown route');return {id,modelId:'fixture'};},generate:async(request)=>{calls++;assert.equal(request.routeId,'explicit');assert.deepEqual(request.evidenceIds,[retained.id]);return {text:'{"year":2026}',receipt:{id:'fixture-receipt'}};}};
 try{
  const result=await executeOperation({discovery,broker},'document_extract',{evidenceId:retained.id,schema,routeId:'explicit',maxTokens:8192,timeoutMs:150000,maxPromptChars:100000,maxSourceChars:12000,maxRepairs:0});
  assert.equal(result.status,'COMPLETE');assert.deepEqual(result.data,{city:'Longmont',year:2026});assert.equal(result.modelAssisted,true);assert.equal(result.semanticSupportVerified,false);assert.equal(result.modelCalls,1);assert.equal(result.attempts[0].receipt.id,'fixture-receipt');
  for(const locator of result.locators){assert.equal(locator.evidenceId,retained.id);assert.equal(retained.text.slice(locator.start,locator.end),locator.text);assert.equal(locator.textHash,retained.textHash);}
  await assert.rejects(()=>executeOperation({discovery,broker},'document_extract',{url:'https://source.example/invalid',schema,maxRepairs:0}));
  await assert.rejects(()=>executeOperation({discovery,broker},'document_extract',{url:'https://source.example/invalid',schema,routeId:'missing'}));
  await assert.rejects(()=>executeOperation({discovery,broker},'document_extract',{url:'https://source.example/invalid',mode:'text',routeId:'explicit'}));
  assert.equal(calls,1);assert.equal(network,0);
 }finally{discovery.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('PDF acquisition retains original bytes for document processing without treating binary content as source passages',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-pdf-acquisition-')),evidence=createEvidenceStore(dir),pdf=Buffer.from('%PDF-1.7\nBinary fixture council approved $500\xff\x00','latin1');
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async url=>new Response(url.pathname==='/robots.txt'?'User-agent: *\nAllow: /':pdf,{headers:{'content-type':url.pathname==='/robots.txt'?'text/plain':'application/pdf'}})});
 try{
  let acquired;try{acquired=await d.fetch({url:'https://source.example/record.pdf'});}catch{}
  assert.ok(acquired?.evidenceId,'PDF original must reach retained document evidence');
  assert.deepEqual(evidence.readBytes(acquired.evidenceId),pdf);assert.equal(acquired.text,'');assert.equal(evidence.get(acquired.evidenceId).text,'');assert.equal(acquired.method,'retained-pdf');assert.equal(acquired.sourceCompleteness,'partial');assert.ok(acquired.warnings.includes('DOCUMENT_REQUIRES_EXTRACTION'));
  const cached=await d.fetch({url:'https://source.example/record.pdf'});assert.equal(cached.evidenceId,acquired.evidenceId);assert.equal(cached.text,'');assert.ok(cached.warnings.includes('DOCUMENT_REQUIRES_EXTRACTION'));
 }finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});
test('fetch retains original bytes and full text before excerpts; extraction reads retained source offline',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-acquisition-')),evidence=createEvidenceStore(dir);const calls=[];let offline=false;
 const transport=async(url)=>{calls.push(url.pathname);if(offline)throw new Error('offline');return new Response(url.pathname==='/robots.txt'?'User-agent: *\nAllow: /':html,{headers:{'content-type':url.pathname==='/robots.txt'?'text/plain':'text/html'}});};
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,testTransport:transport,testResolveHost:async()=>['8.8.8.8'],minIntervalMs:0});
 try{assert.equal(typeof d.fetch,'function');const acquired=await d.fetch({url:'https://source.example/budget',maxChars:40});assert.equal(acquired.text.length,40);assert.equal(acquired.truncated,true);assert.ok(evidence.get(acquired.evidenceId).text.length>40);assert.equal(evidence.readBytes(acquired.evidenceId).toString(),html);assert.equal(acquired.sourceCompleteness,'full');offline=true;
  const meta=await d.extract({evidenceId:acquired.evidenceId,mode:'metadata'});assert.equal(meta.data.author,'City Clerk');assert.equal(meta.data.date,'2026-10-01');const tables=await d.extract({evidenceId:acquired.evidenceId,mode:'tables'});assert.equal(tables.data[0].rows[0].Year,'2026');const ld=await d.extract({evidenceId:acquired.evidenceId,mode:'jsonld'});assert.equal(ld.data[0].type,'Article');assert.equal(calls.length,2);
 }finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('caller schema extraction shares strict operation validation and retained evidence without network',async()=>{
 const {executeOperation}=await import('../apps/operations.mjs');
 const dir=await mkdtemp(join(tmpdir(),'siftwing-schema-operation-')),evidence=createEvidenceStore(dir);let network=0;
 const discovery=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async()=>{network++;throw Error('Unexpected acquisition');}});
 const body='<html><body><article><dl><dt>city</dt><dd>Longmont</dd><dt>year</dt><dd>2026</dd></dl></article></body></html>';
 const retained=evidence.acquire({sourceUrl:'https://source.example/schema',contentType:'text/html',bytes:Buffer.from(body),text:'city Longmont year 2026',completeness:'full'});
 const schema={type:'object',properties:{city:{type:'string'},year:{type:'number'}},required:['city','year'],additionalProperties:false};
 try{
  const result=await executeOperation({discovery},'document_extract',{evidenceId:retained.id,schema});
  assert.equal(result.mode,'schema');assert.equal(result.modelAssisted,false);assert.deepEqual(result.data,{city:'Longmont'});assert.equal(result.status,'PARTIAL');assert.equal(result.semanticSupportVerified,false);
  assert.equal(result.rejected.find(field=>field.field==='year').reason,'SCHEMA_TYPE_OR_CONSTRAINT','A DOM string is not silently coerced into a number');
  const stringSchema={...schema,properties:{city:{type:'string'},year:{type:'string'}}};
  const complete=await executeOperation({discovery},'document_extract',{evidenceId:retained.id,schema:stringSchema});assert.equal(complete.status,'COMPLETE');assert.deepEqual(complete.data,{city:'Longmont',year:'2026'});
  assert.equal(result.locators.length,1);assert.equal(complete.locators.length,2);for(const locator of complete.locators){assert.equal(locator.evidenceId,retained.id);assert.equal(retained.text.slice(locator.start,locator.end),locator.text);assert.equal(locator.textHash,retained.textHash);}
  await assert.rejects(()=>executeOperation({discovery},'document_extract',{url:'https://source.example/invalid',mode:'schema',schema:{type:'object',properties:{city:{$ref:'https://private.example/schema'}}}}));
  await assert.rejects(()=>executeOperation({discovery},'document_extract',{url:'https://source.example/invalid',mode:'schema'}));
  await assert.rejects(()=>executeOperation({discovery},'document_extract',{evidenceId:retained.id,mode:'text',schema}));
  assert.equal(network,0,'Invalid schemas reject before any acquisition; retained extraction is offline');
 }finally{discovery.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('default search cancellation aborts real engine requests and does not save late results',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-search-cancel-')),evidence=createEvidenceStore(dir);let active=0,aborted=0;
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(_url,opts)=>new Promise((resolve,reject)=>{active++;const stop=()=>{active--;aborted++;reject(opts.signal.reason);};if(opts.signal.aborted)stop();else opts.signal.addEventListener('abort',stop,{once:true});})});
 try{const controller=new AbortController(),pending=d.search({query:'search cancellation contract'},{signal:controller.signal});const rejection=assert.rejects(pending);for(let n=0;n<100&&!active;n++)await new Promise(r=>setTimeout(r,5));assert.ok(active>0);controller.abort(new Error('cancelled by caller'));await rejection;assert.equal(active,0);assert.ok(aborted>0);}finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('per-hop timeout starts after beforeRequest and inherited cancellation skips transport',async()=>{
 let transported=0;
 const transport=async()=>{transported+=1;return new Response('ok');};
 const fast=await fetchBytes('https://source.example/fast',{timeoutMs:50,resolver:async()=>['8.8.8.8'],transport,beforeRequest:async()=>{await new Promise(r=>setTimeout(r,100));}});
 assert.ok(fast.bytes.length>0);
 assert.equal(transported,1);
 const controller=new AbortController();
 const started=fetchBytes('https://source.example/wait',{timeoutMs:7000,resolver:async()=>['8.8.8.8'],transport,signal:controller.signal,beforeRequest:async(_url,hopSignal)=>{await new Promise((_,reject)=>{if(hopSignal.aborted)return reject(hopSignal.reason);hopSignal.addEventListener('abort',()=>reject(hopSignal.reason),{once:true});});}});
 setTimeout(()=>controller.abort(new Error('cancelled during wait')),20);
 await assert.rejects(started,/cancelled during wait/);
 assert.equal(transported,1);
});

test('policy search requests official evidence even when a relevant secondary summary exists',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-policy-')),evidence=createEvidenceStore(dir),queries=[];
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url)=>{
  if(url.hostname.includes('wikipedia'))return new Response(JSON.stringify(['',[],[],[]]));
  if(!url.hostname.includes('bing'))return new Response('<html><body></body></html>');
  const query=url.searchParams.get('q');queries.push(query);
  const official=query?.includes('site:gov');
  return new Response(`<ol><li class="b_algo"><h2><a href="${official?'https://example.gov/renew':'https://editor.example/docs'}">${official?'Oregon driver license renewal':'Oregon driver license renewal guide'}</a></h2><div class="b_caption"><p>${official?'Required documents for online driver license renewal in Oregon':'Required documents for online driver license renewal in Oregon'}</p></div></li></ol>`);
 }});
 try{
  const found=await d.search({query:'What documents does Oregon require to renew a driver license online?'});
  assert.equal(found.items[0].url,'https://example.gov/renew');
  assert.ok(queries.some(query=>query.includes('site:gov')));
  assert.equal(found.searchMeta.queryRewrites[0].reason,'NO_POLICY_AUTHORITY_MATCH');
  assert.ok(found.searchMeta.engineRequests<=16);
 }finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('planned site queries reject engines ignoring the domain and relax quoted terms within the same authority',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-site-plan-')),evidence=createEvidenceStore(dir),queries=[];
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url)=>{
  if(url.hostname.includes('wikipedia'))return new Response(JSON.stringify(['',[],[],[]]));
  if(!url.hostname.includes('bing'))return new Response('<html><body></body></html>');
  const query=url.searchParams.get('q');queries.push(query);const relaxed=!query.includes('"');
  return new Response(`<ol><li class="b_algo"><h2><a href="${relaxed?'https://agency.example.gov/driver/renew':'https://other.example.gov/renew'}">Driver license renewal documents</a></h2><div class="b_caption"><p>Required documents for online driver license renewal eligibility</p></div></li></ol>`);
 }});
 try{const found=await d.search({query:'site:agency.example.gov/driver "renew" "online" driver license documents eligibility'});assert.deepEqual(found.items.map(x=>x.url),['https://agency.example.gov/driver/renew']);assert.ok(queries.some(q=>!q.includes('"')&&q.includes('site:agency.example.gov/driver')));assert.ok(found.searchMeta.engineRequests<=16);}finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});


test('policy authority fallback includes the requested legacy state rule publisher in the same wave',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-legacy-policy-')),evidence=createEvidenceStore(dir),queries=[];
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url)=>{
  if(url.hostname.includes('wikipedia'))return new Response(JSON.stringify(['',[],[],[]]));
  if(!url.hostname.includes('bing'))return new Response('<html><body></body></html>');
  const query=url.searchParams.get('q');queries.push(query);const official=query?.includes('site:state.or.us');
  return new Response(`<ol><li class="b_algo"><h2><a href="${official?'https://secure.sos.state.or.us/oard/rules':'https://guide.example/renew'}">Oregon driver license renewal documents</a></h2><div class="b_caption"><p>Required documents and eligibility for Oregon driver license renewal</p></div></li></ol>`);
 }});
 try{const found=await d.search({query:'What documents does Oregon require for driver license renewal?'});assert.equal(found.items[0].url,'https://secure.sos.state.or.us/oard/rules');assert.ok(queries.some(q=>q.includes('(site:gov OR site:mil OR site:state.or.us)')));assert.equal(found.searchMeta.queryRewrites.length,1);assert.ok(found.searchMeta.engineRequests<=16);}finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});


test('DuckDuckGo binds snippets to organic result rows despite ad help links and missing snippets',async()=>{
 const html='<table><tr class="result-sponsored"><td><a class="result-link" href="https://duckduckgo.com/y.js?ad_provider=example">Ad</a><a class="result-link" href="https://duckduckgo.com/help/ads">more info</a></td></tr><tr class="result-sponsored"><td class="result-snippet">Advertisement.</td></tr><tr><td><a class="result-link" href="https://agency.example.gov/documents">Required documents</a></td></tr><tr><td class="result-snippet">Official document requirements.</td></tr><tr><td><a class="result-link" href="https://agency.example.gov/contact">Contact</a></td></tr><tr><td>No snippet here.</td></tr><tr><td><a class="result-link" href="https://agency.example.gov/offices">Office visits</a></td></tr><tr><td class="result-snippet">Applicants requiring an office visit.</td></tr></table>';
 const modules=await Promise.all([import('../packages/discovery/vendor/wigolo-core/search/engines/duckduckgo.ts'),import('../packages/discovery/vendor/wigolo/search/engines/duckduckgo.ts')]);
 for(const {DuckDuckGoEngine}of modules){const results=new DuckDuckGoEngine().parseResults(html,3);assert.deepEqual(results.map(r=>[r.url,r.snippet]),[['https://agency.example.gov/documents','Official document requirements.'],['https://agency.example.gov/contact',''],['https://agency.example.gov/offices','Applicants requiring an office visit.']]);}
});


test('authority fallback preserves alternative site scopes instead of intersecting them',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-alternative-scopes-')),evidence=createEvidenceStore(dir),queries=[];
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url)=>{
  if(url.hostname.includes('wikipedia'))return new Response(JSON.stringify(['',[],[],[]]));
  if(!url.hostname.includes('bing'))return new Response('<html><body></body></html>');
  const query=url.searchParams.get('q');queries.push(query);if(query.includes('"'))return new Response('<ol></ol>');
  if(!query.includes('(site:agency.example.gov OR site:rules.example.gov)'))return new Response('<ol></ol>');
  return new Response('<ol><li class="b_algo"><h2><a href="https://rules.example.gov/renew">Driver license renewal documents</a></h2><div class="b_caption"><p>Required driver license renewal documents and eligibility</p></div></li><li class="b_algo"><h2><a href="https://outside.example.gov/renew">Driver license renewal documents</a></h2><div class="b_caption"><p>Required driver license renewal documents and eligibility</p></div></li></ol>');
 }});
 try{const found=await d.search({query:'(site:agency.example.gov OR site:rules.example.gov) driver license renewal "documents"'});assert.deepEqual(found.items.map(x=>x.url),['https://rules.example.gov/renew']);assert.equal(found.searchMeta.queryRewrites.length,1);assert.ok(found.searchMeta.engineRequests<=16);}finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});


test('substantive server-rendered main content is not a JavaScript shell because scripts dominate bytes',async()=>{
 const {contentAppearsEmpty}=await import('../packages/discovery/vendor/wigolo/fetch/content-check.ts');
 const article='<main><h1>Renew a driver license</h1><p>'+('Use the online renewal service with your current address proof. '.repeat(15))+'</p></main>';
 const scripts='<script>'+('framework();'.repeat(5000))+'</script>';
 assert.equal(contentAppearsEmpty('<html><body><div id="root"></div>'+article+scripts+'</body></html>'),false);
 assert.equal(contentAppearsEmpty('<html><body><nav>'+('Navigation entry '.repeat(100))+'</nav><main><div id="root"></div></main>'+scripts+'</body></html>'),true,'navigation outside the empty main must not mask a real shell');
});
