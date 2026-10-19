import { test } from 'node:test';import assert from 'node:assert/strict';import {mkdtempSync,rmSync}from'node:fs';import{tmpdir}from'node:os';import{join,resolve}from'node:path';import{Platform}from'../packages/platform/index.mjs';import{createEvidenceStore}from'../packages/evidence/index.ts';import{createResearchService}from'../packages/research/index.ts';
async function fixture(discoveryFactory,fn){const dir=mkdtempSync(join(tmpdir(),'siftwing-outcomes-'));const platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});const evidence=createEvidenceStore(dir);const service=createResearchService({platform,evidenceStore:evidence,discovery:discoveryFactory(evidence)});try{await fn(service);}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}}
const wait=async(service,id)=>{for(let i=0;i<400;i++){if(!['READY','RUNNING'].includes(service.get(id).status))return service.result(id);await new Promise(r=>setTimeout(r,5));}throw Error('timeout');};
test('generic year-end document relation persists from the current parent when download exceeds the bound',async()=>{
 const parent='https://example.gov/monthly',oldChild='https://example.gov/old-year-end.pdf',child='https://example.gov/year-end.pdf';const fetched=[];let currentId,oldId;
 await fixture(evidence=>{const old=evidence.acquire({sourceUrl:parent,bytes:Buffer.from(`Monthly report [Year-end report](${oldChild})`),text:`Monthly report [Year-end report](${oldChild})`,completeness:'full'});oldId=old.id;return{
  async search(){return{ok:true,items:[]};},
  async fetch({url},{runId}){fetched.push(url);if(url===child)return{ok:false,code:'BODY_LIMIT'};assert.equal(url,parent);const text=`Monthly report [Year-end report](${child})\n[Year-end report](${child})`;const e=evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId,completeness:'full'});currentId=e.id;return{ok:true,evidenceId:e.id};}
 };},async service=>{
  const id=service.create({question:'Find monthly year-end report',requirements:['monthly year-end report accounting unresolved'],seedUrls:[parent],maxSearches:1,maxFetches:2}).id;const packet=await wait(service,id);
  assert.deepEqual(fetched,[parent,child]);assert.notEqual(currentId,oldId);
  assert.deepEqual(packet.documentGraph.edges,[{fromEvidenceId:currentId,toUrl:child,relation:'related'}]);
  assert.deepEqual(service.get(id).research.collectorCheckpoint.documentEdges,packet.documentGraph.edges,'durable checkpoint retains the failed child relationship');
  assert.equal(packet.budget.fetchesUsed,2);assert.ok(packet.warnings.includes('BODY_LIMIT'));assert.equal(packet.outcome,'PARTIAL');assert.equal(packet.semanticSupportVerified,false);
  assert.equal(packet.sources.length,1,'failed download is a discovered relationship, not acquired child evidence');
 });
});
test('generic collector follows ordinary documents without specializing page headings into legal searches',async()=>{
 const parent='https://example.gov/planning',report='https://example.gov/planning/staff-report.pdf';const queries=[],fetched=[];
 await fixture(evidence=>({
  async search({query}){queries.push(query);return{ok:true,items:queries.length===1?[{citationId:'S1',title:'Planning services',url:parent,snippet:'Planning zoning services',rank:1,rrf:1,engines:['fixture']}]:[]};},
  async fetch({url},{runId}){fetched.push(url);const text=url===parent?`Planning services. Development Code Updates. [Staff report](${report})`:'Development Code Updates. Planning department report.';const e=evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId,completeness:'full'});return{ok:true,evidenceId:e.id};}
 }),async service=>{
  const packet=await wait(service,service.create({question:'Colorado planning zoning responsibilities',requirements:['planning zoning responsibilities unresolved project approval'],maxSearches:3,maxFetches:4}).id);
  assert.ok(queries.length>=2,'an unresolved requirement must reach the followup-search decision');
  assert.ok(queries.every(query=>!query.includes('site:leg.colorado.gov')&&!query.includes('"Development Code Updates"')),'generic acquisition must not enqueue legislative anchor searches');
  assert.deepEqual(fetched,[parent,report],'ordinary linked-document acquisition is preserved');
  assert.ok(packet.documentGraph.edges.some(edge=>edge.toUrl===report));
 });
});
test('document follow-through uses remaining allowance and traverses generic portal attachment links',async()=>{
 const parent='https://example.gov/council',portal='https://longmont.primegov.com/agenda-portal',minutes='https://longmont.primegov.com/files/minutes.pdf';
 for(const scenario of [
  {budget:4,pages:{[parent]:'Council meeting [Agenda](https://example.gov/agenda) [Minutes](https://example.gov/minutes) [Packet](https://example.gov/packet)','https://example.gov/agenda':'Scheduled agenda only.','https://example.gov/minutes':'Recorded minutes.','https://example.gov/packet':'Staff packet.'},expected:4},
  {budget:3,pages:{[parent]:`Council meeting [Agenda portal](${portal})`,[portal]:`Council meeting [Download](${minutes})`,[minutes]:'Recorded minutes.'},expected:3},
  {budget:2,pages:{[parent]:`Council meeting [Agenda portal](${portal})`,[portal]:`Council meeting [Download](${minutes})`,[minutes]:'Recorded minutes.'},expected:2,pending:true}
 ]){
  const fetched=[];
  await fixture(evidence=>({async search(){return{ok:true,items:[]};},async fetch({url},{runId}){fetched.push(url);assert.ok(Object.hasOwn(scenario.pages,url));const text=scenario.pages[url],e=evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId,completeness:'full'});return{ok:true,evidenceId:e.id};}}),async service=>{
   const packet=await wait(service,service.create({question:'Find Council meeting documents',requirements:['Council meeting'],seedUrls:[parent],maxSearches:1,maxFetches:scenario.budget}).id);
   assert.equal(fetched.length,scenario.expected);assert.equal(packet.budget.fetchesUsed,scenario.expected);
   if(scenario.budget===3)assert.ok(fetched.includes(minutes));
   if(scenario.pending)assert.ok(packet.warnings.includes('DOCUMENT_LINKS_NOT_ATTEMPTED_WITHIN_BUDGET'));
   assert.ok(packet.documentGraph.edges.length>=2);assert.equal(packet.semanticSupportVerified,false);
  });
 }
});
test('partial sitemap discovery stays PARTIAL even when the acquired page satisfies its requirement',async()=>fixture(evidence=>({async search(){return{ok:true,engineOutcomes:[{engine:'longmont-public-sitemap',ok:true,status:'ok',partial:true}],items:[]};},async fetch({url},{runId}){const e=evidence.acquire({sourceUrl:url,bytes:Buffer.from('widget battery capacity 80 Wh'),text:'widget battery capacity 80 Wh',runId,completeness:'full'});return{ok:true,evidenceId:e.id};}}),async service=>{const packet=await wait(service,service.create({question:'widget battery capacity',requirements:['widget battery capacity'],seedUrls:['https://example.org/report'],maxSearches:1,maxFetches:1}).id);assert.equal(packet.evidenceIds.length,1);assert.equal(packet.outcome,'PARTIAL');assert.equal(packet.searchReceipts[0].engineOutcomes[0].partial,true);}));
test('attachment discovery uses the exact new acquisition rather than an older same-URL record',async()=>{
 const fetched=[];let revision=0;
 await fixture(evidence=>({async search(){return{ok:true,evidenceId:'version-search',items:[]};},async fetch({url},{runId}){
  fetched.push(url);const text=url==='https://example.org/council'?`Council meeting material. [Minutes](https://example.org/${revision++===0?'old':'new'}-minutes.pdf)`:'Recorded vote: motion passed 4 to 1.';
  const row=evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId,completeness:'full'});
  return{ok:true,evidenceId:row.id,citationId:row.id,url,title:'Council records',text:text.slice(0,25),contentHash:row.textHash,truncated:text.length>25};
 }}),async service=>{
  const args={question:'Find the recorded council vote in minutes',requirements:['Recorded vote'],seedUrls:['https://example.org/council'],maxSearches:1};
  await wait(service,service.create({...args,maxFetches:1}).id);fetched.length=0;
  const packet=await wait(service,service.create({...args,maxFetches:2}).id);
  assert.ok(!fetched.includes('https://example.org/old-minutes.pdf'),'older source cannot supply current attachments');
  assert.ok(packet.documentGraph.edges.some(edge=>edge.toUrl==='https://example.org/new-minutes.pdf'),'new acquisition must supply the attachment edge even when track reservations cap follow-through');
  assert.ok(!packet.documentGraph.edges.some(edge=>edge.toUrl==='https://example.org/old-minutes.pdf'));
 });
});
test('seed source evidence is retained but failed discovery prevents COMPLETE and preserves engine receipts',async()=>fixture(evidence=>({async search(){return{ok:false,code:'ALL_ENGINES_FAILED',engineOutcomes:[{engine:'fixture',kind:'error',error:'provider unavailable'}],coverage:{enginesFailed:['fixture']},items:[]};},async fetch({url},{runId}){const e=evidence.acquire({sourceUrl:url,bytes:Buffer.from('widget battery capacity 80 Wh'),text:'widget battery capacity 80 Wh',runId,completeness:'full'});return{ok:true,evidenceId:e.id};}}),async service=>{const run=service.create({question:'widget battery capacity',requirements:['widget battery capacity'],seedUrls:['https://example.org/report'],maxSearches:1,maxFetches:1});const packet=await wait(service,run.id);assert.equal(packet.evidenceIds.length,1,'seed URLs must actually be acquired');assert.equal(packet.outcome,'PARTIAL');assert.ok(packet.searchReceipts.some(r=>r.engineOutcomes[0].kind==='error'));assert.equal(packet.sources[0].sourceCompleteness,'full');assert.equal(packet.semanticSupportVerified,false);}));
test('partial source matching all requirements remains PARTIAL',async()=>fixture(evidence=>({async search(){return{ok:true,evidenceId:'Q1',items:[{citationId:'S1',title:'widget battery capacity',url:'https://example.org/report',snippet:'widget battery capacity',rank:1,rrf:1,engines:['fixture']}]};},async fetch({url},{runId}){const e=evidence.acquire({sourceUrl:url,bytes:Buffer.from('widget battery capacity 80 Wh'),text:'widget battery capacity 80 Wh',runId,completeness:'partial'});return{ok:true,evidenceId:e.id};}}),async service=>{const run=service.create({question:'widget battery capacity',requirements:['widget battery capacity'],maxSearches:1,maxFetches:1});assert.equal((await wait(service,run.id)).outcome,'PARTIAL');}));
test('repeated failing discovery does not evade the physical search-call budget',async()=>{
 let calls=0;
 await fixture(()=>({async search(){calls++;return{ok:false,code:'PROVIDER_UNAVAILABLE',message:'offline',items:[]};}}),async service=>{const run=service.create({question:'widget battery capacity',requirements:['widget battery capacity'],maxSearches:4,maxFetches:2,deadlineMs:100});await wait(service,run.id);assert.ok(calls<=4,`physical searches ${calls} exceeded configured budget`);});
});

test('explicit seed source is acquired before ranked alternatives consume the fetch budget', async () => {
 const fetched=[];
 await fixture(evidence=>({
  async search(){return{ok:true,items:[{citationId:'S1',title:'widget battery capacity widget battery capacity',url:'https://example.org/alternative',snippet:'widget battery capacity specifications report',rank:1,rrf:20,engines:['fixture']}]};},
  async fetch({url},{runId}){fetched.push(url);const text='widget battery capacity 80 Wh';const e=evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId});return{ok:true,evidenceId:e.id};}
 }),async service=>{
  const run=service.create({question:'widget battery capacity',requirements:['widget battery capacity'],seedUrls:['https://example.org/requested'],maxSearches:1,maxFetches:1});
  const packet=await wait(service,run.id);
  assert.deepEqual(fetched,['https://example.org/requested'],'operator source selection takes acquisition priority');
  assert.equal(packet.sources[0].sourceUrl,'https://example.org/requested');
 });
});


test('candidate support requires local context, requested year and an actual decision rather than a link listing',async()=>{
 const {assessRequirements}=await import('../packages/research/requirements.ts');
 const evidence=text=>[{evidenceId:'Eretained',url:'https://example.gov/records',text}];
 const question='What did the City Council decide about the 2027 budget?';
 assert.equal(assessRequirements([question],evidence('City Council 2027 budget documents. [Proposed budget](https://example.gov/proposal) [Budget agenda](https://example.gov/agenda)'))[0].status,'unresolved');
 assert.equal(assessRequirements([question],evidence('City Council adopted the 2026 budget after a public hearing.'))[0].status,'unresolved');
 assert.equal(assessRequirements([question],evidence('The City Council voted to adopt the 2027 budget after a public hearing.'))[0].status,'satisfied');
 assert.equal(assessRequirements(['Colorado online driver license renewal requirements'],evidence('Colorado online driver license renewal requires eligibility verification and a valid current license.'))[0].status,'satisfied');
 assert.equal(assessRequirements(['What exact amount will the city spend repairing roads in 2099?'],evidence('The city will spend an exact amount of $42 million repairing roads in 2027.'))[0].status,'unresolved');
});
