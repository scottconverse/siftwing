import { test } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Platform } from '../packages/platform/index.mjs';
import { createHttpService } from '../apps/server.mjs';
import {createEvidenceStore} from '../packages/evidence/index.ts';
import {createDiscovery} from '../packages/discovery/service.ts';
import {collectWebsite} from '../packages/research/web-collection.ts';
import {relatedSources} from '../packages/research/related-sources.ts';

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
    const started = await call('actor_run', { actorId: actor.id, input: { url: sourceUrl }, timeoutSecs: 15 });
    let run;
    for (let attempt = 0; attempt < 200; attempt++) {
      run = await call('run_get', { runId: started.id });
      if (!['READY', 'RUNNING'].includes(run.status)) break;
      await new Promise(resolve => setTimeout(resolve, 100));
    }
    assert.equal(run.status, 'SUCCEEDED', platform.getLogs(run.id));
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
