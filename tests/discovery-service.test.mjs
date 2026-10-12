import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp,rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { createDiscovery } from '../packages/discovery/service.ts';
import { createEvidenceStore } from '../packages/evidence/index.ts';

const ddg='<a class="result-link" href="https://source.example/a">Budget source</a><td class="result-snippet">2026-10-01 - Budget passage</td><a class="result-link" href="https://source.example/b">Other source</a><td class="result-snippet">Other</td>';
const mojeek='<ul class="results-standard"><li><h2><a class="title" href="https://source.example/a">Budget source</a></h2><p class="s">Budget passage</p></li></ul>';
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

test('explicit engine order is preserved and Wikipedia is an opt-in entity signal',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-order-')),evidence=createEvidenceStore(dir),calls=[];const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async(url)=>{calls.push(url.hostname);return new Response(url.hostname.includes('mojeek')?mojeek:ddg);}});
 try{await d.search({query:'budget',engines:['mojeek','duckduckgo']});assert.ok(calls[0].includes('mojeek'));calls.length=0;const result=await d.search({query:'different'});assert.equal(result.engineOutcomes.length,2);assert.ok(!calls.some(h=>h.includes('wikipedia')));}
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
test('fetch retains original bytes and full text before excerpts; extraction reads retained source offline',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-acquisition-')),evidence=createEvidenceStore(dir);const calls=[];let offline=false;
 const transport=async(url)=>{calls.push(url.pathname);if(offline)throw new Error('offline');return new Response(url.pathname==='/robots.txt'?'User-agent: *\nAllow: /':html,{headers:{'content-type':url.pathname==='/robots.txt'?'text/plain':'text/html'}});};
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,testTransport:transport,testResolveHost:async()=>['8.8.8.8'],minIntervalMs:0});
 try{assert.equal(typeof d.fetch,'function');const acquired=await d.fetch({url:'https://source.example/budget',maxChars:40});assert.equal(acquired.text.length,40);assert.equal(acquired.truncated,true);assert.ok(evidence.get(acquired.evidenceId).text.length>40);assert.equal(evidence.readBytes(acquired.evidenceId).toString(),html);assert.equal(acquired.sourceCompleteness,'full');offline=true;
  const meta=await d.extract({evidenceId:acquired.evidenceId,mode:'metadata'});assert.equal(meta.data.author,'City Clerk');assert.equal(meta.data.date,'2026-10-01');const tables=await d.extract({evidenceId:acquired.evidenceId,mode:'tables'});assert.equal(tables.data[0].rows[0].Year,'2026');const ld=await d.extract({evidenceId:acquired.evidenceId,mode:'jsonld'});assert.equal(ld.data[0].type,'Article');assert.equal(calls.length,2);
 }finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});
