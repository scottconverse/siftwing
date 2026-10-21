import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Platform } from '../packages/platform/index.mjs';
import { createHttpService } from '../apps/server.mjs';
import {createEvidenceStore} from '../packages/evidence/index.ts';
import {createDiscovery} from '../packages/discovery/service.ts';
import {collectWebsite} from '../packages/research/web-collection.ts';
import {relatedSources} from '../packages/research/related-sources.ts';
import {researchExtract,loopbackActorService} from '../packages/research/research-extract.ts';

mkdirSync(resolve('work/m4-data'),{recursive:true});

test('research extraction reuses the real planner and grounds structured fields without prose fallback',async()=>{
 const dataDir=mkdtempSync(join(resolve('work/m4-data'),'siftwing-research-extract-')),evidenceStore=createEvidenceStore(dataDir),seen=[];
 const discovery=createDiscovery({dataDir,evidenceStore,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async url=>{
  if(url.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
  return new Response('<html><head><title>Official product</title><script type="application/ld+json">{"@type":"Product","name":"Canopy","count":42}</script></head><body><main><p>Canopy count 42 units.</p>'+('<p>Published original source context for this retained record.</p>'.repeat(30))+'</main></body></html>',{headers:{'content-type':'text/html'}});
 }});
 const fields={type:'object',properties:{name:{type:'string'},count:{type:'integer'}},required:['name','count'],additionalProperties:false};
 const call=async(name,args,{signal})=>{seen.push({name,args});if(name==='model_generate')return {text:JSON.stringify({searches:['official product record'],urls:[],notes:'Find the original record'}),receipt:{id:'fixture-plan',actual:{modelId:'fixture-exact'}}};if(name==='web_search')return {ok:true,items:[{url:'https://source.example/product',title:'Official product',snippet:'Published original product record'}]};if(name==='document_extract')return discovery.extract(args,{signal,broker:{getRoute:()=>({id:'selected-route'}),generate:()=>{throw Error('Complete deterministic fields must not generate');}}});throw Error('Unexpected operation');};
 try{
  const result=await researchExtract({question:'Find the official product name and count',schema:fields,routeId:'selected-route',maxSearches:1,maxPages:1},{call});
  assert.equal(result.plan.samplingUsed,true);assert.deepEqual(result.plan.receiptIds,['fixture-plan']);assert.equal(result.rows.length,1);assert.deepEqual(result.rows[0].data,{name:'Canopy',count:42});
  for(const locator of result.rows[0].locators){const source=evidenceStore.get(locator.evidenceId);assert.equal(source.text.slice(locator.start,locator.end),locator.literal);assert.ok(evidenceStore.readBytes(source.id).length);}
  assert.equal(result.rows[0].modelCalls,0);assert.equal(seen[0].args.routeId,'selected-route');assert.equal(seen.filter(row=>row.name==='model_generate').length,1);assert.equal(result.budget.searches,1);assert.equal(result.budget.fetches,1);
  seen.length=0;const missing=await researchExtract({question:'Find the unpublished field',schema:{type:'object',properties:{unpublished:{type:'string'}},required:['unpublished']},urls:['https://source.example/product'],maxSearches:0},{call});
  assert.equal(missing.status,'EMPTY');assert.match(missing.emptyReason,/No free-text answer/);assert.ok(missing.rows.every(row=>Object.keys(row.data).length===0));assert.ok(!seen.some(row=>row.name==='model_generate'||row.name==='web_search'));
  seen.length=0;await assert.rejects(researchExtract({question:'invalid',schema:{type:'object',properties:{field:{type:'string',pattern:'.*'}}}},{call}),/UNSUPPORTED_KEYWORD/);assert.equal(seen.length,0);
 }finally{discovery.close();evidenceStore.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('research Actor confines its authenticated API to loopback and cancellation stops after planning',async()=>{
 assert.equal(loopbackActorService('http://127.0.0.1:4311/'),'http://127.0.0.1:4311');
 for(const endpoint of ['https://127.0.0.1','http://outside.example','http://127.0.0.1.evil.example','http://user:secret@127.0.0.1','http://127.0.0.1/v1','http://127.0.0.1/?redirect=outside'])assert.throws(()=>loopbackActorService(endpoint),/LOOPBACK/);
 const controller=new AbortController();let settled=false,calls=0;
 const pending=researchExtract({question:'Find a record',schema:{type:'object',properties:{name:{type:'string'}}},routeId:'selected-route'},{signal:controller.signal,call:async(name,args,{signal})=>{calls++;assert.equal(name,'model_generate');await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>{settled=true;reject(signal.reason);},{once:true}));}});
 controller.abort(Error('operator cancelled'));
 await assert.rejects(pending,/operator cancelled/);assert.equal(settled,true);assert.equal(calls,1);
});

test('related sources exclude their seed, retain acquired leads and distinguish blocked snippets from evidence',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'siftwing-related-')),evidenceStore=createEvidenceStore(dataDir),queries=[];
 const discovery=createDiscovery({dataDir,evidenceStore,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async url=>{
  if(url.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
  if(url.pathname==='/blocked')return new Response('Forbidden',{status:403});
  return new Response('<html><title>Transformer attention research</title><body><main><p>'+('Transformer attention research examines sequence models. '.repeat(30))+'</p></main></body></html>',{headers:{'content-type':'text/html'}});
 }});
 try{
  const seed=await discovery.fetch({url:'https://research.example/seed'});
  const deps={evidenceStore,discovery:{fetch:discovery.fetch,search:async args=>{queries.push(args.query);return {ok:true,items:[{url:'https://research.example/seed',title:'Transformer attention research',snippet:'Transformer attention research'},{url:'https://research.example/paper',title:'Transformer attention research',snippet:'Transformer attention research sequence models'},{url:'https://research.example/blocked',title:'Transformer attention research',snippet:'Transformer attention research related findings'}]};}}};
  const result=await relatedSources({evidenceId:seed.evidenceId,maxSearches:1,maxFetches:2},deps);
  assert.equal(queries.length,1);assert.equal(result.rows.length,2);assert.ok(result.rows.every(row=>row.url!=='https://research.example/seed'));
  const retained=result.rows.find(row=>row.status==='retained'),blocked=result.rows.find(row=>row.status==='candidate-only');
  assert.equal(retained.url,'https://research.example/paper');assert.match(evidenceStore.get(retained.evidenceId).text,/sequence models/);assert.ok(evidenceStore.readBytes(retained.evidenceId).length);
  assert.equal(blocked.url,'https://research.example/blocked');assert.equal(blocked.evidenceId,undefined);assert.ok(result.omissions.some(row=>row.code==='UNRETAINED_CANDIDATES'));assert.equal(result.embeddingAvailable,false);
  queries.length=0;const local=await relatedSources({concept:'Transformer attention research',includeWeb:false},deps);assert.equal(queries.length,0);assert.ok(local.rows.some(row=>row.evidenceId===seed.evidenceId));assert.ok(local.rows.every(row=>row.status==='retained'));
 }finally{discovery.close();evidenceStore.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('related source crawl follows retained same-origin links without search or semantic-ranking claims',async()=>{
 const dataDir=mkdtempSync(join(resolve('work/m4-data'),'siftwing-crawl-related-')),evidenceStore=createEvidenceStore(dataDir),requested=[];
 const discovery=createDiscovery({dataDir,evidenceStore,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async url=>{
  requested.push(url.href);if(url.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
  if(url.pathname==='/blocked')return new Response('Forbidden',{status:403});
  const links=url.pathname==='/seed'?'<a href="/paper#first">Paper</a><a href="/paper#duplicate">Duplicate</a><a href="/blocked">Blocked</a><a href="/last">Last</a><a href="/seed">Self</a><a href="https://elsewhere.example/out">Elsewhere</a><a href="http://127.0.0.1/private">Private</a><a href="javascript:alert(1)">Script</a>':'';
  return new Response('<html><title>Official research</title><body><main>'+('Retained original research record. '.repeat(35))+links+'</main></body></html>',{headers:{'content-type':'text/html'}});
 }});
 try{
  const seed=await discovery.fetch({url:'https://research.example/seed'}),deps={evidenceStore,discovery:{fetch:discovery.fetch,search:()=>{throw Error('Crawl must not search');}}};
  requested.length=0;
  const result=await relatedSources({mode:'crawl-rank',evidenceId:seed.evidenceId,maxFetches:2,maxResults:3},deps);
  assert.equal(result.rows.length,3);assert.equal(result.budget.searches,0);assert.equal(result.budget.seedFetches,0);assert.equal(result.budget.fetches,2);
  assert.deepEqual(result.rows.map(row=>row.url),['https://research.example/paper','https://research.example/blocked','https://research.example/last']);
  assert.equal(result.rows[0].status,'retained');assert.ok(evidenceStore.readBytes(result.rows[0].evidenceId).length);
  assert.ok(result.rows.slice(1).every(row=>row.status==='candidate-only'&&!row.evidenceId));assert.ok(!requested.some(url=>url.includes('127.0.0.1')||url.includes('elsewhere.example')||url.endsWith('/last')));
  assert.equal(result.embeddingAvailable,false);assert.equal(result.status,'PARTIAL');assert.ok(result.rows.every(row=>!row.semanticSimilarityVerified&&row.matchMethod==='source-link-order-no-embedding'));
  assert.ok(result.omissions.some(row=>row.code==='EMBEDDING_UNAVAILABLE'));assert.ok(result.omissions.some(row=>row.code==='UNRETAINED_CANDIDATES'&&row.count===2));
  const degraded=await relatedSources({mode:'crawl-rank',evidenceId:seed.evidenceId,maxFetches:1,maxResults:2},{...deps,similarity:{rank:async()=>{throw Object.assign(Error('Missing pinned local model'),{code:'LOCAL_SEARCH_UNAVAILABLE'});}}});
  assert.equal(degraded.embeddingAvailable,false);assert.ok(degraded.rows.some(row=>row.evidenceId));assert.ok(degraded.omissions.some(row=>row.code==='LOCAL_SEARCH_UNAVAILABLE'));assert.ok(degraded.rows.every(row=>!row.semanticSimilarityVerified));
  requested.length=0;await assert.rejects(relatedSources({mode:'crawl-rank',evidenceId:seed.evidenceId,includeWeb:false},deps),{code:'INVALID_CRAWL_INPUT'});assert.equal(requested.length,0);
  await assert.rejects(relatedSources({mode:'crawl-rank',concept:'research'},deps),{code:'INVALID_CRAWL_INPUT'});
  const controller=new AbortController();controller.abort(Error('caller cancelled'));
  await assert.rejects(relatedSources({mode:'crawl-rank',evidenceId:seed.evidenceId},{...deps,signal:controller.signal}),/caller cancelled/);assert.equal(requested.length,0);
 }finally{discovery.close();evidenceStore.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('website collection walks bounded same-origin links and retains before/after diffs without replacing a blocked baseline',async()=>{
 const dataDir=mkdtempSync(join(tmpdir(),'siftwing-website-')),evidenceStore=createEvidenceStore(dataDir),requested=[];let revision=1,blocked=false;
 const discovery=createDiscovery({dataDir,evidenceStore,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async url=>{
  requested.push(url.href);if(url.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /');
  if(blocked&&url.pathname==='/child')return new Response('Blocked',{status:403});
  return new Response(`<html><head><title>Source record</title></head><body><main><p>${url.pathname==='/'?'Recorded amount is '+revision+'.':'Child source remains pending.'}</p><p>${'Retained official source context. '.repeat(35)}</p><a href="/child#one">Child</a><a href="/child#two">Same child</a><a href="http://127.0.0.1/private">Private</a></main></body></html>`,{headers:{'content-type':'text/html'}});
 }});
 try{
  const input={url:'https://source.example/',maxPages:2,maxDepth:1,expectedIntervalSecs:60};
  const first=await collectWebsite(input,{discovery,evidenceStore,now:()=> '2026-10-01T00:00:00.000Z'});
  assert.equal(first.rows.length,2);assert.ok(first.rows.every(row=>row.status==='baseline'));assert.ok(!requested.some(url=>url.includes('127.0.0.1')));
  const old=first.rows[0].evidenceId,oldChild=first.nextState.sources['https://source.example/child'].evidenceId;revision=2;blocked=true;
  const second=await collectWebsite(input,{discovery,evidenceStore,previous:first.nextState,now:()=> '2026-10-01T00:10:00.000Z'});
  assert.equal(second.rows[0].status,'changed');assert.equal(second.rows[0].previousEvidenceId,old);assert.match(second.rows[0].diff.unified_diff,/Recorded amount is 2/);
  assert.equal(second.nextState.sources['https://source.example/child'].evidenceId,oldChild);assert.ok(second.omissions.some(row=>row.url==='https://source.example/child'));assert.ok(second.omissions.some(row=>row.code==='MONITORING_GAP'));
  assert.match(evidenceStore.get(old).text,/Recorded amount is 1/);assert.ok(evidenceStore.readBytes(old).length>0);
  const limited=await collectWebsite({...input,maxPages:1},{discovery,evidenceStore});assert.equal(limited.rows.length,1);assert.ok(limited.omissions.some(row=>row.code==='PAGE_LIMIT'));
 }finally{discovery.close();evidenceStore.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('website collection reuses Wigolo sitemap ordering and supports DFS, map and auto within guarded budgets',async()=>{
 const dataDir=mkdtempSync(join(resolve('work/m4-data'),'siftwing-crawl-')),evidenceStore=createEvidenceStore(dataDir),requested=[];let sitemapBlocked=false;
 const discovery=createDiscovery({dataDir,evidenceStore,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async url=>{
  requested.push(url.href);
  if(url.pathname==='/robots.txt')return new Response('User-agent: *\nAllow: /\nSitemap: https://source.example/sitemap.xml');
  if(url.pathname==='/sitemap.xml')return sitemapBlocked?new Response('Blocked',{status:403}):new Response('<sitemapindex><sitemap><loc>https://source.example/part.xml</loc></sitemap></sitemapindex>',{headers:{'content-type':'application/xml'}});
  if(url.pathname==='/part.xml')return new Response('<urlset><url><loc>https://source.example/older</loc><lastmod>2025-01-01</lastmod></url><url><loc>https://source.example/newer</loc><lastmod>2026-10-20</lastmod></url><url><loc>http://127.0.0.1/private</loc></url></urlset>',{headers:{'content-type':'application/xml'}});
  return new Response('<html><head><title>Official record</title></head><body><main>'+('<p>Retained official record context for the source.</p>'.repeat(40))+'<a href="/older">Older</a><a href="/newer">Newer</a></main></body></html>',{headers:{'content-type':'text/html'}});
 }});
 try{
  const input={url:'https://source.example/',maxPages:2,maxDepth:1};
  const dfs=await collectWebsite({...input,strategy:'dfs'},{discovery,evidenceStore});assert.equal(new URL(dfs.rows[1].url).pathname,'/newer');
  for(const strategy of ['sitemap','auto','map']){const result=await collectWebsite({...input,strategy},{discovery,evidenceStore});assert.equal(result.strategy,strategy);assert.ok(result.discoveryReceipts.length<=4);assert.ok(result.rows.length<=2);assert.ok(result.discoveredUrls.includes('https://source.example/newer'));assert.ok(result.discoveredUrls.every(url=>new URL(url).origin==='https://source.example'));if(strategy!=='map')assert.equal(new URL(result.rows[0].url).pathname,'/newer');for(const row of result.rows)assert.ok(evidenceStore.readBytes(row.evidenceId).length);}
  assert.ok(!requested.some(url=>url.includes('127.0.0.1')));
  const explicit=await collectWebsite({...input,strategy:'urls',urls:['https://source.example/newer','https://elsewhere.example/foreign','https://source.example/newer#duplicate']},{discovery,evidenceStore});assert.deepEqual(explicit.rows.map(row=>row.url),['https://source.example/newer']);
  sitemapBlocked=true;const fallback=await collectWebsite({...input,strategy:'auto'},{discovery,evidenceStore});assert.ok(fallback.rows.length);assert.ok(fallback.omissions.some(row=>row.code==='SITEMAP_DISCOVERY_FAILED'));const unavailable=await collectWebsite({...input,strategy:'sitemap'},{discovery,evidenceStore});assert.equal(unavailable.rows.length,0);assert.ok(unavailable.omissions.some(row=>row.code==='NO_SITEMAP_URLS'));
 }finally{discovery.close();evidenceStore.close();rmSync(dataDir,{recursive:true,force:true});}
});

test('real acquired Actor source becomes retained evidence and resolves after offline service restart', async () => {
  const dataDir = mkdtempSync(join(tmpdir(), 'siftwing-integration-'));
  const bytes = Buffer.from('<html><body><p>A retained primary source for the integration gate.</p></body></html>');
  const source = http.createServer((req, res) => { res.writeHead(200, { 'content-type': 'text/html' }); res.end(bytes); });
  await new Promise(resolve => source.listen(0, '127.0.0.1', resolve));
  const sourceUrl = `http://127.0.0.1:${source.address().port}/source`;
  const token = 'integration-token-at-least-thirty-two-characters';
  let platform = new Platform({ dataDir, actorRoot: resolve('fixtures/actors') });
  let service = await createHttpService({ platform, token });
  const call = async (name, args = {}) => {
    const response = await fetch(`${service.url}/v1/tools/${name}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(args) });
    assert.equal(response.status, 200, await response.clone().text());
    return (await response.json()).data;
  };
  try {
    const actor = await call('actor_create', { name: 'source-collector', entrypoint: 'collector.mjs' });
    const started = await call('actor_run', { actorId: actor.id, input: { url: sourceUrl }, timeoutSecs: 60 });
    let run;
    const deadline=Date.now()+65000;
    while(Date.now()<deadline) {
      run = await call('run_get', { runId: started.id });
      if (!['READY', 'RUNNING'].includes(run.status)) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(run.status, 'SUCCEEDED', JSON.stringify({run,logs:platform.getLogs(run.id)}));
    assert.equal(run.evidenceIds?.length, 1, 'acquired source must create a retained evidence reference');
    const id = run.evidenceIds[0];
    assert.deepEqual(platform.evidenceStore.readBytes(id), bytes);
    const first = await call('evidence_page', { evidenceId: id, size: 10 });
    assert.equal(first.sourceUrl, sourceUrl);
    assert.equal(first.sourceCompleteness, 'full');
    assert.ok(first.cursor);
    await new Promise(resolve => source.close(resolve));
    await service.close(); await platform.close();
    platform = new Platform({ dataDir, actorRoot: resolve('fixtures/actors') });
    service = await createHttpService({ platform, token });
    const next = await call('evidence_cursor', { cursor: first.cursor });
    assert.equal(next.evidenceId, id);
    assert.equal(next.start, 10);
    assert.deepEqual(platform.evidenceStore.readBytes(id), bytes);
    assert.equal((await call('run_get', { runId: run.id })).evidenceIds[0], id);
  } finally {
    await service.close(); await platform.close();
    if (source.listening) await new Promise(resolve => source.close(resolve));
    rmSync(dataDir, { recursive: true });
  }
});
