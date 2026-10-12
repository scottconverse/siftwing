import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Platform } from '../packages/platform/index.mjs';
import { createEvidenceStore } from '../packages/evidence/index.ts';
import { createResearchService } from '../packages/research/index.ts';
const delay = ms => new Promise(r => setTimeout(r, ms));
async function settle(service, id) { for(let i=0;i<300;i++){const r=service.get(id);if(!['READY','RUNNING'].includes(r.status))return r;await delay(10);}throw Error('Research did not settle'); }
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
