import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Platform } from '../packages/platform/index.mjs';
import { createEvidenceStore } from '../packages/evidence/index.ts';
import { createResearchService } from '../packages/research/index.ts';
import { buildResearchPlan } from '../packages/research/research-planner.ts';
import { asksForGovernmentPolicyAuthority, assessRequirements, deriveRequirements, rankResearchCandidates } from '../packages/research/requirements.ts';
const delay = ms => new Promise(r => setTimeout(r, ms));
test('authority and engine rank cannot admit an unrelated discovered page', () => {
 const candidates=[
  {url:'https://example.gov/parks',title:'Parks and trails',snippet:'Outdoor recreation',rrf:100},
  {url:'https://example.org/license',title:'Driver license renewal documents',snippet:'Documents required to renew a driver license',rrf:1},
  {url:'https://example.gov/license',title:'Driver license renewal documents',snippet:'Required documents and eligibility',rrf:1},
  {url:'https://duckduckgo.com/y.js?ad_domain=license.example&ad_provider=search',title:'Driver license renewal documents',snippet:'Documents required to renew a driver license',rrf:100},
 ];
 const ranked=rankResearchCandidates('renew driver license documents','renew driver license documents',candidates);
 assert.deepEqual(ranked.map(row=>row.url),['https://example.gov/license','https://example.org/license']);
});
test('governing rules for ordinary policy questions are not restricted to the repair topic',()=>{
 const query='site:secure.sos.state.or.us Oregon driver license renewal statute', requirement='which applicants must visit an office';
 const ordinary={url:'https://www.oregonlegislature.gov/bills_laws/ors/ors807.html',title:'Driver license renewal statute',snippet:'Oregon driver license renewal applications and in-person examinations',rrf:1};
 const unrelated={url:'https://www.oregonlegislature.gov/bills_laws/ors/repair.html',title:'Oregon equipment repair statute',snippet:'Repair licensing requirements for businesses',rrf:100};
 const filing={url:'https://secure.sos.state.or.us/renewal?filing=123',title:'Online Renewal - secure.sos.state.or.us',snippet:'Communications about this filing will be sent to this email address.',rrf:100};
 assert.deepEqual(rankResearchCandidates(query,requirement,[filing,unrelated,ordinary]).map(x=>x.url),[ordinary.url]);
});
test('policy discovery requires the requested subject beyond procedural words', () => {
 const question='What documents does Oregon require to renew a driver license online?';
 const candidates=[
  {url:'https://example.com/docs',title:'Documents online',snippet:'Create documents online',rrf:100},
  {url:'https://example.gov/license',title:'Oregon driver license renewal',snippet:'Required documents and eligibility',rrf:1},
 ];
 assert.deepEqual(rankResearchCandidates(question,question,candidates).map(row=>row.url),['https://example.gov/license']);
});
test('government decisions require original authority while software decisions do not',()=>{
 assert.equal(asksForGovernmentPolicyAuthority('What did Riverton council decide about its budget?'),true);
 assert.equal(asksForGovernmentPolicyAuthority('Did the school board adopt the new attendance policy?'),true);
 assert.equal(asksForGovernmentPolicyAuthority('Which software license did the project adopt?'),false);
});
test('generic default question preserves late named subject within the query character allowance', () => {
 const question='How does a telescope observatory document instrument maintenance calibration scheduling staffing operations and the Aurora detector cooling power consumption?';
 const requirements=deriveRequirements(question);
 assert.deepEqual(requirements,[question]);
 const query=buildResearchPlan(question,requirements,{maxSearches:1,maxFetches:1}).tracks[0].query;
 for(const subject of ['telescope','observatory','aurora','detector','cooling','power','consumption']) assert.ok(query.includes(subject),`default question lost ${subject}`);
 assert.ok(query.length<=150);assert.doesNotMatch(query,/site:|statute|enforcement|docket/);
});
test('generic research query preserves custom requirement after a long question and unrelated context', () => {
 const question='Compare the Aurora telescope hardware against earlier designs, considering the publication history, instrument deployment, operating constraints and engineering tradeoffs described in the public technical documentation.';
 const requirement='detector cooling power consumption';
 const plan=buildResearchPlan(question,[requirement],{maxSearches:1,maxFetches:1});
 const query=plan.tracks[0].query;
 for(const subject of ['detector','cooling','power','consumption','aurora','telescope']) assert.ok(query.includes(subject),`missing requested subject or context: ${subject}`);
 assert.ok(query.length<=150);assert.equal(plan.tracks.length,1);assert.equal(plan.tracks[0].kind,'evidence');assert.equal(plan.tracks[0].searchReservation,1);assert.equal(plan.tracks[0].fetchReservation,1);
 const other=buildResearchPlan('Colorado orchid greenhouse temperature control',['orchid greenhouse temperature'],{maxSearches:1,maxFetches:1}).tracks[0].query;
 for(const subject of ['colorado','orchid','greenhouse','temperature','control']) assert.ok(other.includes(subject));
 assert.doesNotMatch(other,/site:|statute|enforcement|docket|evidence report source/);
 assert.equal(other.split(' ').filter(word=>word==='orchid').length,1,'shared terms are deduplicated');
 const legal=buildResearchPlan('Colorado statute enforcement',['effective date'],{maxSearches:4,maxFetches:4},undefined,'legal');
 assert.deepEqual(legal.tracks.map(track=>track.kind),['authority','enforcement','disposition','docket']);
 assert.match(legal.tracks[0].query,/statute law effective date/);
});
async function settle(service, id) { for(let i=0;i<300;i++){const r=service.get(id);if(!['READY','RUNNING'].includes(r.status))return r;await delay(10);}throw Error('Research did not settle'); }
test('queued official HTML links outside extracted text use remaining fetch allowance',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-retained-html-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),fetched=[];
 const question='What documents are required to renew a driver license online?';
 const home='https://agency.example.gov/driver/index',target='https://agency.example.gov/driver/license-renewal';let searches=0;
 const discovery={async search(){searches++;return{ok:true,items:searches===1?['https://agency.example.gov/driver/idproof','https://agency.example.gov/driver/fees',home].map(url=>({url,title:'Driver license renewal documents',snippet:question,rrf:1,engines:['fixture']})):[]};},async fetch({url},{runId}){fetched.push(url);const text=url===target?'To renew a driver license online, required documents include your current driver license number and identity information.':'General agency information.';
  const bytes=Buffer.from(url===home?'<html><nav><a href="/driver/license-renewal#online">Renew Your Driver License</a><a href="/complaint">File a complaint</a><a href="https://other.example.gov/driver/license-renewal">Renew elsewhere</a><a href="javascript:alert(1)">Renew license</a></nav><main>'+text+'</main></html>':text);
  const row=evidence.acquire({sourceUrl:url,bytes,text,contentType:url===home?'text/html':'text/plain',runId});return{ok:true,evidenceId:row.id};}};
 const service=createResearchService({platform,evidenceStore:evidence,discovery});try{const run=service.create({question,maxSearches:2,maxFetches:6});await settle(service,run.id);const result=service.result(run.id);
  assert.ok(fetched.includes(home),'homepage must exercise the queued acquisition path');assert.ok(fetched.includes(target),'retained HTML lead must be fetched before stopping');assert.ok(!fetched.some(url=>url.includes('/complaint')||url.includes('other.example.gov')),'irrelevant and off-origin navigation must not consume budget');assert.ok(result.budget.fetchesUsed<=6);assert.ok(result.budget.searchesUsed<=2);
  const parent=result.sources.find(s=>s.finalUrl===home);assert.equal(evidence.get(parent.evidenceId).text,'General agency information.');assert.ok(result.documentGraph.edges.some(e=>e.fromEvidenceId===parent.evidenceId&&e.toUrl===target));
 }finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});

test('publisher-declared case aliases do not consume the remaining research allowance',async()=>{
 for(const canonicalHref of ['/driver/renew',null,'https://other.example.gov/driver/renew']){
 const dir=mkdtempSync(join(tmpdir(),'siftwing-canonical-budget-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),fetched=[];
 const first='https://agency.example.gov/Driver/Renew',alias='https://agency.example.gov/DRIVER/RENEW',target='https://agency.example.gov/driver/documents';
 const question='Driver license renewal documents';
 const discovery={async search(){return{ok:true,items:[first,alias,target].map(url=>({url,title:question,snippet:question,rrf:1,engines:['fixture']}))};},async fetch({url},{runId}){fetched.push(url);const text=url===target?'Driver license renewal documents include proof of residence.':'Agency guidance.';const bytes=Buffer.from(url===first?'<html><head>'+(canonicalHref?`<link rel="canonical" href="${canonicalHref}">`:'')+'</head><main>'+text+'</main></html>':text);const row=evidence.acquire({sourceUrl:url,bytes,text,contentType:'text/html',runId});return{ok:true,evidenceId:row.id};}};
 const service=createResearchService({platform,evidenceStore:evidence,discovery});try{const run=service.create({question,maxSearches:1,maxFetches:2});await settle(service,run.id);assert.deepEqual(fetched,[first,canonicalHref==='/driver/renew'?target:alias]);assert.equal(service.result(run.id).budget.fetchesUsed,2);assert.equal(evidence.get(service.result(run.id).sources[0].evidenceId).text,'Agency guidance.');}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
 }
});
test('research surface tokens prevent substring navigation from consuming the only acquisition', async () => {
 const question='Which annual museum collection report documents its provenance?';
 const direct={citationId:'S1',title:'Annual museum collection report',url:'https://museum.gov/report',snippet:'Documents provenance for the museum collection.',rrf:0.02,rank:1,engines:['fixture']};
 const navigation={citationId:'S2',title:'Museum collection report',url:'https://museum.gov/navigation',snippet:'Documents provenance at biannual exhibits, units and permits.',rrf:0.01,rank:2,engines:['fixture']};
 assert.equal(rankResearchCandidates(question,question,[navigation,direct])[0].url,direct.url);
 const annualProbe={...navigation,title:'Museum collection report',snippet:'Documents provenance at annual exhibits, units and permits.'};
 assert.equal(rankResearchCandidates(question,question,[annualProbe,direct])[0].url,direct.url,'equal exact overlaps preserve the existing RRF preference');
 const dir=mkdtempSync(join(tmpdir(),'siftwing-token-selection-'));const evidence=createEvidenceStore(dir);const platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});const fetched=[];
 const service=createResearchService({platform,evidenceStore:evidence,discovery:{async search(){return{ok:true,items:[navigation,direct]};},async fetch({url},{runId}){fetched.push(url);const text='Annual museum collection report documents provenance from the accession ledger.';const row=evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId});return{ok:true,evidenceId:row.id};}}});
 try{const run=service.create({question,maxSearches:1,maxFetches:1});await settle(service,run.id);const packet=service.result(run.id);assert.deepEqual(fetched,[direct.url]);assert.equal(packet.budget.fetchesUsed,1);assert.equal(packet.semanticSupportVerified,false);}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});
test('research persists shared runs, captures full evidence and exports exact supported passages without synthesis', async () => {
 const dir=mkdtempSync(join(tmpdir(),'siftwing-research-'));const evidence=createEvidenceStore(dir);const platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')});
 let fetches=0;
 const discovery={async search(){return {ok:true,evidenceId:'search-fixture',items:[{citationId:'S1',title:'Evidence report',url:'https://example.org/report',snippet:'A discovery snippet',rrf:1,rank:1,engines:['fixture']}]};},async fetch(args){fetches++;const text='irrelevant paragraph\n'.repeat(2000)+'\nThe widget specification records a battery capacity of 80 Wh.\n';const row=evidence.acquire({sourceUrl:args.url,bytes:Buffer.from(text),text,runId:args.runId});return {ok:true,evidenceId:row.id,citationId:row.id,url:args.url,title:'Evidence report',text:text.slice(0,2000),contentHash:row.textHash,warnings:[],truncated:true};}};
 let service=createResearchService({platform,discovery,evidenceStore:evidence});
 try {
  const run=service.create({question:'What is the widget battery capacity?',requirements:['widget battery capacity'],maxSearches:2,maxFetches:2});
  assert.ok(run?.id,'research creates a durable shared run');
  const ended=await settle(service,run.id);assert.equal(ended.status,'SUCCEEDED');
  const packet=service.result(run.id);assert.ok(packet.evidenceIds.length>0);assert.ok(packet.passages.some(p=>p.text.includes('80 Wh')));
  for(const p of packet.passages)assert.equal(evidence.get(p.evidenceId).text.slice(p.start,p.end),p.text);
  assert.equal(platform.getRun(run.id).kind,'research');assert.equal(packet.semanticSupportVerified,false);assert.ok(['COMPLETE','PARTIAL'].includes(packet.outcome));
  await service.close();service=createResearchService({platform,discovery,evidenceStore:evidence});assert.deepEqual(service.result(run.id).evidenceIds,packet.evidenceIds);assert.ok(service.export(run.id,'markdown').includes('80 Wh'));assert.ok(fetches<=2);
 } finally {await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});


test('policy collection cannot finish on secondary evidence that answer admission must reject',()=>{
 const label='Driver license renewal documents';
 const text='Driver license renewal documents are required for a driver license renewal application.';
 assert.equal(assessRequirements([label],[{evidenceId:'secondary',url:'https://guide.example/renew',text}])[0].status,'unresolved');
 assert.equal(assessRequirements([label],[{evidenceId:'official',url:'https://agency.example.gov/renew',text}])[0].status,'satisfied');
 assert.equal(assessRequirements(['required documents'],[{evidenceId:'secondary',url:'https://guide.example/renew',text}],label)[0].status,'unresolved');
});

test('explicit question clauses each receive a research track and reserved acquisition',()=>{
 const question='What documents does Oregon require to renew a driver license online, and which applicants must visit an office?';
 const requirements=deriveRequirements(question);assert.equal(requirements.length,2);assert.match(requirements[1],/^which applicants/);
 const plan=buildResearchPlan(question,requirements,{maxSearches:4,maxFetches:8});assert.equal(plan.tracks.length,2);assert.ok(plan.tracks.every(t=>t.fetchReservation===1&&t.searchReservation===1));
 for(const track of plan.tracks)for(const word of ['oregon','driver','license','online'])assert.ok(track.query.includes(word),`question context lost ${word}: ${track.query}`);
 assert.deepEqual(deriveRequirements('What is the date and time of the hearing?'),['What is the date and time of the hearing?']);
});

test('policy collection reserves acquisition for official evidence instead of draining secondary guides',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-policy-budget-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),fetched=[];let searches=0;
 const question='What documents are required for driver license renewal?';
 const item=url=>({url,title:'Driver license renewal documents',snippet:'Required documents for driver license renewal',rrf:1,engines:['fixture']});
 const service=createResearchService({platform,evidenceStore:evidence,discovery:{async search(){return{ok:true,items:++searches===1?Array.from({length:8},(_,i)=>item(`https://guide.example/renew/${i}`)):[item('https://agency.example.gov/renew')]};},async fetch({url},{runId}){fetched.push(url);const text='Required documents for driver license renewal include proof of identity.';const row=evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId});return{ok:true,evidenceId:row.id};}}});
 try{const run=service.create({question,maxSearches:2,maxFetches:2});await settle(service,run.id);const packet=service.result(run.id);assert.equal(searches,2);assert.deepEqual(fetched,['https://agency.example.gov/renew']);assert.ok(packet.warnings.includes('SECONDARY_POLICY_SOURCES_NOT_ACQUIRED:8'));}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});


test('queued navigation cannot exhaust acquisition before an available refined search',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-refined-reservation-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),fetched=[];let searches=0;
 const question='Which applicants must visit an office for permit renewal?',home='https://agency.example.gov/permit',target='https://agency.example.gov/permit/office-required';
 const discovery={async search(){searches++;return{ok:true,items:[{url:searches===1?home:target,title:'Permit renewal applicants office requirements',snippet:question,rrf:1,engines:['fixture']}]};},async fetch({url},{runId}){fetched.push(url);const text=url===target?'Applicants must visit an office for permit renewal if a new photograph is required.':'Permit renewal office service information.';const bytes=Buffer.from(url===home?'<html><nav>'+[1,2,3,4].map(i=>'<a href="/permit/information-'+i+'">Permit renewal office information</a>').join('')+'</nav>'+text+'</html>':text);const row=evidence.acquire({sourceUrl:url,bytes,text,contentType:url===home?'text/html':'text/plain',runId});return{ok:true,evidenceId:row.id};}};
 const service=createResearchService({platform,evidenceStore:evidence,discovery});try{const run=service.create({question,maxSearches:2,maxFetches:4});await settle(service,run.id);const result=service.result(run.id);assert.equal(searches,2,'refined search must execute within existing allowance');assert.ok(fetched.includes(target),'refined official result needs acquisition before navigation drains the budget: '+JSON.stringify(fetched));assert.ok(result.budget.fetchesUsed<=4);}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});


test('policy discovery rejects a different state authority despite matching procedural words',()=>{
 const question='What documents does Oregon require to renew a driver license online?';
 const rows=[{url:'https://www.illinois.gov/services/renew-license',title:'Driver license online renewal documents',snippet:'Required documents and eligibility for renewal',rrf:100},{url:'https://www.oregon.gov/odot/dmv/renew',title:'Oregon driver license renewal documents',snippet:'Required documents and eligibility for renewal',rrf:1}];
 assert.deepEqual(rankResearchCandidates(question,question,rows).map(x=>x.url),['https://www.oregon.gov/odot/dmv/renew']);
});


test('legacy state rule publishers reach policy evidence while wrong-state and lookalike hosts do not',()=>{
 const question='What documents does Oregon require for driver license renewal?',text='Required documents for driver license renewal include proof of current address.',legacy='https://secure.sos.state.or.us/oard/rules';
 assert.equal(assessRequirements([question],[{evidenceId:'official-rule',url:legacy,text}],question)[0].status,'satisfied');
 const rows=[legacy,'https://secure.sos.state.co.us/oard/rules','https://dmv.colorado.gov/driver/license','https://state.or.us.attacker.example/rules'].map(url=>({url,title:question,snippet:text,rrf:1}));
 assert.deepEqual(rankResearchCandidates(question,question,rows).map(r=>r.url).filter(url=>url.includes('state.co.us')||url.includes('colorado.gov')),[]);
 assert.equal(assessRequirements([question],[{evidenceId:'lookalike',url:rows[3].url,text}],question)[0].status,'unresolved');
});


test('final policy citation bridge follows original authority without admitting secondary policy',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-policy-bridge-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),fetched=[];
 const question='What documents are required for driver license renewal?',guidance='https://agency.example.gov/guidance',secondary='https://laws.example/rules/123',primary='https://agency.example.gov/view?id=123';
 const service=createResearchService({platform,evidenceStore:evidence,discovery:{async search(){return{ok:true,items:[{url:secondary,title:'Driver license renewal administrative rule',snippet:question,rrf:1,engines:['fixture']}]};},async fetch({url},{runId}){fetched.push(url);const text=url===guidance?'Driver license renewal guidance has no complete office conditions.':url===secondary?`Driver license renewal administrative rule. [Original source](${primary})`:'Required documents for driver license renewal include proof of identity.';const row=evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId});return{ok:true,evidenceId:row.id};}}});
 try{const run=service.create({question,maxSearches:2,maxFetches:4,executionPlan:{searches:['driver license renewal guidance','driver license renewal governing rule'],urls:[guidance],samplingUsed:true}});await settle(service,run.id);const packet=service.result(run.id);assert.deepEqual(fetched,[guidance,secondary,primary]);assert.ok(packet.warnings.includes('SECONDARY_POLICY_CITATION_BRIDGE'));assert.equal(packet.budget.fetchesUsed,3);assert.ok(packet.documentGraph.edges.some(e=>e.toUrl===primary));assert.equal(assessRequirements([question],[{evidenceId:'secondary',url:secondary,text:'Required documents for driver license renewal include proof of identity.'}],question)[0].status,'unresolved');}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});

test('Wigolo planned topic URLs keep priority while discovered sources get an acquisition turn',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-plan-priority-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),fetched=[];
 const question='What documents are required for driver license renewal?',topic='https://agency.example.gov/view?id=123',navigation='https://agency.example.gov/governing-rule',child='https://agency.example.gov/driver-license-documents-index';
 const service=createResearchService({platform,evidenceStore:evidence,discovery:{async search(){return {ok:true,items:[{url:navigation,title:'Driver license renewal documents index',snippet:question,rrf:100,engines:['fixture']}]};},async fetch({url},{runId}){fetched.push(url);const text='Driver license renewal requires current address proof.'+(url===topic?` [Driver license document index](${child})`:'');const row=evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId});return {ok:true,evidenceId:row.id};}}});
 try{const run=service.create({question,maxSearches:1,maxFetches:2,executionPlan:{searches:['driver license renewal documents'],urls:['https://agency.example.gov/',topic],authorityEntryPoints:[{url:'https://agency.example.gov/',query:question}],samplingUsed:true}});await settle(service,run.id);assert.deepEqual(fetched,[topic,navigation],'a planned page child must not consume the discovered source acquisition slot');assert.equal(service.result(run.id).budget.fetchesUsed,2);}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});

test('later search discoveries keep their acquisition turn instead of replaying planned URL priority',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-plan-turn-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),fetched=[];
 const question='What documents are required for driver license renewal?',origin='https://agency.example.gov/',planned=[origin+'renewal-overview',origin+'renewal-related'],discovered=[origin+'renewal-index',origin+'renewal-eligibility',origin+'renewal-office-requirements'];let searches=0;
 const service=createResearchService({platform,evidenceStore:evidence,discovery:{async search(){return {ok:true,items:(++searches===1?discovered.slice(0,1):discovered.slice(1)).map(url=>({url,title:'Driver license renewal documents',snippet:question,rrf:100,engines:['fixture']}))};},async fetch({url},{runId}){fetched.push(url);const text='Driver license renewal requires current address proof.';const row=evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId});return {ok:true,evidenceId:row.id};}}});
 try{const run=service.create({question,maxSearches:2,maxFetches:4,executionPlan:{searches:['driver license renewal documents','driver license renewal office requirements'],urls:planned,samplingUsed:true}});await settle(service,run.id);assert.deepEqual(fetched,[planned[0],...discovered]);assert.equal(service.result(run.id).budget.fetchesUsed,4);}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});

test('ordinary planned research ranks acquisition leads locally after authority filtering and closes its runtime',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-candidate-similarity-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),fetched=[];let closed=false;
 const question='What documents are required for driver license renewal?',a='https://agency.example.gov/navigation',b='https://agency.example.gov/requirements',secondary='https://guide.example/requirements';
 const service=createResearchService({platform,evidenceStore:evidence,candidateSimilarity:{async rank(query,sources){assert.equal(query,question);assert.equal(sources.length,2,'secondary authority must be excluded before local ranking');return sources.map((s,i)=>({evidenceId:s.id,score:i===1?0.9:0.2}));},async close(){closed=true;}},discovery:{async search(){return{ok:true,items:[a,b,secondary].map(url=>({url,title:'Driver license renewal documents',snippet:question,rrf:1,engines:['fixture']}))};},async fetch({url},{runId}){fetched.push(url);const text='Driver license renewal requires current address proof.';return {ok:true,evidenceId:evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId}).id};}}});
 try{const run=service.create({question,maxSearches:1,maxFetches:1,executionPlan:{searches:[question],urls:['https://agency.example.gov/'],authorityEntryPoints:[{url:'https://agency.example.gov/',query:question}],samplingUsed:true}});await settle(service,run.id);assert.deepEqual(fetched,[b]);assert.equal(service.result(run.id).candidateRanking.method,'local-minilm');}finally{await service.close();assert.equal(closed,true);await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});

test('policy service modifiers reject unrelated licensing and permit categories before semantic ranking',()=>{
 for(const [question,good,bad] of [
  ['What documents are required to renew a driver license online in Oregon?','Driver license renewal requirements','Health licensing office license renewal requirements'],
  ['What documents are required to renew a driver license online in Oregon?','Driver license renewal requirements','Vehicle registration renewal : Oregon Driver & Motor Services : License plates and fees'],
  ['What documents are required for a nursing license renewal in Oregon?','Nursing license renewal requirements','Building license renewal requirements'],
  ['What documents are required for a building permit renewal in Oregon?','Building permit renewal requirements','Parking permit renewal requirements']
 ]){const rows=rankResearchCandidates(question,question,[{url:'https://agency.example.gov/unrelated',title:bad,snippet:'Oregon online renewal application documents and office requirements',rrf:100},{url:'https://agency.example.gov/relevant',title:good,snippet:'Oregon online renewal application documents and office requirements',rrf:1}]);assert.deepEqual(rows.map(r=>r.url),['https://agency.example.gov/relevant']);}
});

test('short planner queries cannot drop the original public-service subject during candidate filtering',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-original-subject-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),fetched=[];
 const question='What documents are required to renew a driver license online in Oregon, and which applicants must visit an office?';const service=createResearchService({platform,evidenceStore:evidence,discovery:{async search(){return{ok:true,items:[{url:'https://agency.example.gov/health',title:'Health license renewal',snippet:'Oregon online license renewal application and documents',rrf:100},{url:'https://agency.example.gov/driver',title:'Driver license renewal',snippet:'Oregon online renewal application and documents',rrf:1}]};},async fetch({url},{runId}){fetched.push(url);const text='Driver license renewal requires address proof.';return{ok:true,evidenceId:evidence.acquire({sourceUrl:url,bytes:Buffer.from(text),text,runId}).id};}}});
 try{const run=service.create({question,requirements:['Which applicants must visit an office?'],maxSearches:1,maxFetches:1,executionPlan:{searches:['Oregon online license renewal'],urls:[],samplingUsed:true}});await settle(service,run.id);assert.deepEqual(fetched,['https://agency.example.gov/driver']);}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});


test('ordinary planned research ranks retained link descriptions before spending its child fetch',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-child-ranking-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir,actorRoot:resolve('fixtures/actors')}),fetched=[];
 const question='What documents are required for driver license renewal?';
 const parent='https://agency.example.gov/renewal',brochure='https://agency.example.gov/driver-license-renewal-brochure.pdf',requirements='https://agency.example.gov/driver-license-renewal-proof';
 let rankedLinks=false;
 const service=createResearchService({platform,evidenceStore:evidence,candidateSimilarity:{async rank(query,sources){assert.equal(query,question);rankedLinks=true;assert.ok(sources.some(s=>s.text.includes('Proof of identity and address')),'rank the actual retained anchor description');assert.ok(sources.every(s=>!s.text.includes(question)),'do not synthesize query self-matches');return sources.map(s=>({evidenceId:s.id,score:s.text.includes('Proof of identity and address')?0.9:0.1}));},async close(){}},discovery:{async search(){return{ok:true,items:[{url:parent,title:'Driver license renewal',snippet:'Required documents for driver license renewal',rrf:1}]};},async fetch({url},{runId}){fetched.push(url);const text=url===parent?'# Driver license renewal\n\n[Driver license renewal background brochure]('+brochure+')\n\n[Proof of identity and address for driver license renewal]('+requirements+')':'Driver license renewal requires current address proof.';return{ok:true,evidenceId:evidence.acquire({sourceUrl:url,title:'Driver license renewal',bytes:Buffer.from(text),text,runId}).id};}}});
 try{const run=service.create({question,maxSearches:1,maxFetches:2,executionPlan:{searches:[question],urls:[],samplingUsed:true}});await settle(service,run.id);assert.deepEqual(fetched,[parent,requirements]);assert.equal(rankedLinks,true);assert.equal(service.result(run.id).budget.fetchesUsed,2);}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});


test('planned searches overlap in pairs and retain responses without replaying the budget',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-search-pairs-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir}),queries=[];
 const plan=['driver license documents','driver license eligibility','driver license renewal office','driver license governing rules'];
 let firstPairReady;const firstPair=new Promise(r=>firstPairReady=r);let inflight=0,peak=0;
 const service=createResearchService({platform,evidenceStore:evidence,discovery:{async search({query}){queries.push(query);inflight++;peak=Math.max(peak,inflight);if(queries.length===2)firstPairReady();if(queries.length<=2)await firstPair;await delay(5);inflight--;return {ok:true,items:[]};}}});
 try{const run=service.create({question:'What documents are required for driver license renewal?',maxSearches:4,maxFetches:4,executionPlan:{searches:plan,urls:[],samplingUsed:true}});await settle(service,run.id);const packet=service.result(run.id);assert.equal(peak,2);assert.deepEqual(queries,plan);assert.equal(packet.searchReceipts.length,4);assert.equal(packet.budget.searchesUsed,4);assert.equal(service.get(run.id).searchDispatches.length,4);assert.ok(service.get(run.id).searchDispatches.every(r=>r.status==='SETTLED'));}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});

test('interrupted paired search reservations survive resume without replay and cancel all owned requests',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-search-resume-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir}),queries=[];
 const plan=['driver license documents','driver license eligibility','driver license office','driver license rule'];let ready;const started=new Promise(r=>ready=r);let aborted=0;
 const discovery={async search({query},{signal}){queries.push(query);if(queries.length===2)ready();await new Promise((resolve,reject)=>signal.addEventListener('abort',()=>{aborted++;reject(signal.reason);},{once:true}));}};
 let service=createResearchService({platform,evidenceStore:evidence,discovery});
 try{const run=service.create({question:'What documents are required for driver license renewal?',maxSearches:4,maxFetches:4,executionPlan:{searches:plan,urls:[],samplingUsed:true}});await started;await service.close();assert.equal(aborted,2);assert.equal(service.get(run.id).searchDispatches.length,2);
 service=createResearchService({platform,evidenceStore:evidence,discovery:{async search({query}){queries.push(query);return {ok:true,items:[]};}}});await settle(service,run.id);const packet=service.result(run.id);assert.deepEqual(queries,plan,'interrupted first pair must not dispatch again');assert.equal(packet.budget.searchesUsed,4);assert.equal(packet.searchReceipts.length,4);assert.equal(packet.searchReceipts.filter(r=>r.code==='SEARCH_INTERRUPTED').length,2);assert.ok(packet.warnings.includes('SEARCH_INTERRUPTED'));assert.equal(packet.executionStatus,'SUCCEEDED');
 }finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});


test('new retained-context planner URLs receive their acquisition turn before old navigation',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'siftwing-refined-lead-')),evidence=createEvidenceStore(dir),platform=new Platform({dataDir:dir}),fetched=[];
 const question='What documents are required for driver license renewal?',old='https://agency.example.gov/driver-overview',index='https://agency.example.gov/driver-index',target='https://agency.example.gov/driver-renewal-documents';
 let searches=0;const service=createResearchService({platform,evidenceStore:evidence,discovery:{async search(){searches++;return {ok:true,items:[{url:searches===1?index:'https://agency.example.gov/driver-navigation',title:'Driver license renewal information',snippet:question,rrf:1}]};},async fetch({url}){fetched.push(url);const text='General agency navigation.';return{ok:true,evidenceId:evidence.acquire({sourceUrl:url,title:'Driver license renewal',bytes:Buffer.from(text),text}).id};}}});
 try{const run=service.create({question,maxSearches:2,maxFetches:4,executionPlan:{searches:['driver license renewal','driver license office'],urls:[old],samplingUsed:true}},{refinePlan:async()=>({searches:['driver license governing documents'],urls:[target]})});await settle(service,run.id);assert.deepEqual(fetched,[old,index,target,'https://agency.example.gov/driver-navigation']);assert.equal(service.result(run.id).budget.fetchesUsed,4);}finally{await service.close();await platform.close();evidence.close();rmSync(dir,{recursive:true});}
});
