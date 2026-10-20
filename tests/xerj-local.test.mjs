import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {Platform} from '../packages/platform/index.mjs';
import {createEvidenceStore} from '../packages/evidence/index.ts';
import {createLocalSearch,indexPassages} from '../packages/search/index.ts';
import {createSearchRuntime} from '../packages/search/runtime.mjs';
import {createSynthesisService} from '../packages/synthesis/service.ts';
import {M4_MODEL,M4_ENDPOINT} from '../packages/synthesis/m4.ts';

test('passage indexing preserves long blocks, Unicode offsets and all non-whitespace text',()=>{
 const text='Heading 😊\n\n'+('long paragraph '.repeat(400))+'\n\nFinal café sentence.';
 const passages=indexPassages(text),covered=new Set();
 for(const p of passages){assert.equal(text.slice(p.start,p.end),p.text);for(let i=p.start;i<p.end;i++)covered.add(i);}
 for(let i=0;i<text.length;i++)if(text[i].trim())assert.ok(covered.has(i),'Missing character '+i);
});

test('real bundled XERJ filters collections before ranking and preserves citations outside its index',{skip:process.platform!=='win32'||process.arch!=='x64'},async()=>{
 const parent=resolve('work/m4-data');await mkdir(parent,{recursive:true});const dataDir=await mkdtemp(join(parent,'xerj-regression-'));
 const platform=new Platform({dataDir}),store=createEvidenceStore(dataDir),runtime=createSearchRuntime({dataDir});
 const search=createLocalSearch({platform,evidenceStore:store,runtime});let synthesis;
 try{
  const first=store.acquire({sourceUrl:'https://example.org/retained',title:'Council record',bytes:Buffer.from('original file'),text:'Council approved the bridge repair on June 8, 2026. The cost is $400.',completeness:'full'});
  const other=store.acquire({sourceUrl:'https://example.org/other',title:'Bridge council budget',bytes:Buffer.from('other original'),text:'Bridge council budget bridge council budget secret outside collection.',completeness:'full'});
  const a=store.createCollection({name:'Allowed',evidenceIds:[first.id]}),b=store.createCollection({name:'Excluded',evidenceIds:[other.id]});
  const signal=new AbortController().signal;
  await search.retrieve({question:'bridge council budget',collectionId:b.id},{signal});
  const packet=await search.retrieve({question:'What did council approve for the bridge?',collectionId:a.id},{signal});
  assert.ok(packet.passages.length);assert.deepEqual(packet.evidenceIds,[first.id]);assert.equal(packet.retrieval.engine,'xerj');assert.equal(platform.listRuns().length,0,'Local retrieval must not fabricate a research run');
  const missing=await search.retrieve({question:'zzqnotawordxyz',collectionId:a.id},{signal});
  assert.equal(missing.passages.length,0,'An unmatched query must not return constant-score copies of every indexed passage');
  const broker={getRoute:id=>({id,family:'openai-compatible',endpoint:M4_ENDPOINT,modelId:M4_MODEL}),async generate(){return {text:JSON.stringify({claims:[{text:'Council approved the bridge repair on June 8, 2026.',quote:'Council approved the bridge repair on June 8, 2026.',passageId:'P1'}]}),receipt:{id:'test-receipt',routeId:'gateway',status:'SUCCEEDED',requested:{modelId:M4_MODEL},actual:{modelId:'gpt-6.1-sol'}}};}};
  synthesis=createSynthesisService({localSearch:search,evidenceStore:store,broker,m4:true});
  const answer=await synthesis.synthesize({evidencePacketId:packet.id,routeId:'gateway'});
  assert.equal(answer.ok,true,JSON.stringify(answer.error));assert.equal(answer.claims.length,1);assert.equal(answer.researchRunId,null);
  const citation=answer.claims[0].citations[0];
  await search.close();
  assert.equal(store.page(citation.evidenceId,{offset:citation.start,size:citation.end-citation.start}).text,answer.claims[0].quote,'Citation remains readable after search stops');
  const journal=(await readFile(join(dataDir,'local-search/processes.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);
  assert.equal(journal.at(-1).verifiedAbsent,true);
  assert.throws(()=>process.kill(journal[0].pid,0),{code:'ESRCH'});
 }finally{await synthesis?.close();await search.close();store.close();await platform.close();}
});

// Reuse canonical document fixture and real review persistence; XERJ is real.
import {fixture as documentFixture} from './helpers/synthesis-documents.mjs';
import {createDocuments} from '../packages/documents/service.ts';
import {writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createLocalSimilarity} from '../packages/search/similarity.ts';
import {relatedSources} from '../packages/research/related-sources.ts';

test('bundled local neural similarity recalls synonyms, confines collections and preserves exact retained identities',{skip:process.platform!=='win32'||process.arch!=='x64'},async()=>{
 const dataDir=await mkdtemp(resolve('work/m4-data/xerj-neural-')),store=createEvidenceStore(dataDir),similarity=createLocalSimilarity({dataDir});
 const add=(url,text)=>store.acquire({sourceUrl:url,title:'Retained record',contentType:'text/plain',bytes:Buffer.from(text),text,completeness:'full'});
 const doctor=add('https://source.example/clinical','A physician treats patients at the hospital.'),mechanic=add('https://source.example/motors','A mechanic repairs automobiles in a garage.'),garden=add('https://source.example/flowers','Orchids bloom in the garden.');
 const collection=store.createCollection({name:'Medical and gardening',evidenceIds:[doctor.id,garden.id]});
 const signal=new AbortController().signal,discovery={search(){throw Error('Local-only request must not search the web');},fetch(){throw Error('Local-only request must not fetch');}};
 try{
  const ranked=await similarity.rank('A doctor provides medical care.',[doctor,mechanic,garden],{signal});assert.equal(ranked[0].evidenceId,doctor.id);assert.ok(ranked[0].score>ranked[1].score);assert.equal(ranked[0].textHash,doctor.textHash);
  const result=await relatedSources({concept:'Doctor medical care',includeWeb:false,collectionId:collection.id},{evidenceStore:store,discovery,similarity});
  assert.equal(result.embeddingAvailable,true);assert.equal(result.semanticSupportVerified,false);assert.equal(result.rows[0].evidenceId,doctor.id);assert.ok(!result.rows.some(row=>row.evidenceId===mechanic.id));assert.ok(result.rows.every(row=>row.semanticSimilarityVerified));
  assert.equal(store.page(doctor.id,{offset:0,size:100}).text,doctor.text);
  const abort=new AbortController();abort.abort(Error('operator cancelled'));await assert.rejects(similarity.rank('medical',[doctor],{signal:abort.signal}),/operator cancelled/);
 }finally{await similarity.close();store.close();}
 const journal=(await readFile(join(dataDir,'local-search-neural/processes.jsonl'),'utf8')).trim().split('\n').map(JSON.parse);assert.equal(journal[0].mode,'neural');assert.equal(journal.at(-1).verifiedAbsent,true);assert.throws(()=>process.kill(journal[0].pid,0),{code:'ESRCH'});
});
test('local PDF retrieval preserves page identity and excludes stale revoked OCR spans',{skip:process.platform!=='win32'||process.arch!=='x64'},async()=>{
 const dataDir=await mkdtemp(resolve('work/m4-data/xerj-regression-')),platform=new Platform({dataDir}),f=documentFixture({channel:'ocr'});
 const docId='D00000000-0000-0000-0000-000000000020';f.canonical.documentId=docId;f.job.documentId=docId;f.output.documentId=docId;f.source.contentType='application/pdf';platform.save('run',f.job);
 const dir=join(dataDir,'documents',docId);await mkdir(dir,{recursive:true});
 await writeFile(join(dir,'document.json'),JSON.stringify(f.canonical));await writeFile(join(dir,'original.pdf'),f.bytes);await writeFile(join(dir,'page-1.png'),f.imageBytes);
 const evidenceStore={get:()=>f.source,readBytes:()=>f.bytes,getCollection:()=>({evidenceIds:['Epdf']})},documents=createDocuments({dataDir,platform,evidenceStore}),documentJobs={get:()=>f.job,result:()=>f.output};
 const search=createLocalSearch({platform,evidenceStore,documents,documentJobs});let service;
 const signal=new AbortController().signal,input={question:'Council budget amount',collectionId:'Cfixture',documentRunIds:['Jdoc']},p=f.canonical.passages[0],hash=v=>createHash('sha256').update(v).digest('hex');
 const review={page:1,start:p.start,end:p.end,textHash:hash(f.canonical.text),pageImageHash:hash(f.imageBytes),originalBytesHash:f.source.bytesHash,decision:'verified-exact',reviewer:'synthetic fixture',reviewerKind:'agent',method:'visual-comparison',criticalValuesChecked:true,notes:'Synthetic fixture only.'};
 try{
  const blocked=await search.retrieve(input,{signal});assert.equal(blocked.passages.length,0);assert.ok(blocked.accessGaps.some(g=>g.code==='OCR_FACTS_UNVERIFIED'));
  documents.reviewOcr(docId,review);
  const packet=await search.retrieve(input,{signal});assert.equal(packet.passages.length,1);assert.equal(packet.passages[0].documentLocator.page,1);assert.equal(packet.passages[0].start,p.start);
  let calls=0;const broker={getRoute:id=>({id,family:'openai-compatible',endpoint:M4_ENDPOINT,modelId:M4_MODEL}),generate:async()=>{calls++;return {text:JSON.stringify({claims:[{text:'The recorded budget amount is $500.',quote:p.text,passageId:'P1'}]}),receipt:{id:'fixture',routeId:'gateway',status:'SUCCEEDED',requested:{modelId:M4_MODEL},actual:{modelId:'gpt-6.1-sol'}}};}};
  service=createSynthesisService({localSearch:search,evidenceStore,documentJobs,documents,broker,m4:true});
  const args={evidencePacketId:packet.id,documentRunIds:['Jdoc'],routeId:'gateway'};
  const answer=await service.synthesize(args);assert.equal(answer.ok,true,JSON.stringify(answer.error));assert.equal(answer.claims[0].citations[0].page,1);assert.equal(answer.claims[0].citations[0].channel,'ocr');
  const forged=structuredClone(platform.get('evidencePacket',packet.id));forged.packet.passages[0].documentLocator.page=2;platform.save('evidencePacket',forged);
  assert.equal((await service.synthesize(args)).error.code,'DOCUMENT_LINK_MISMATCH');assert.equal(calls,1);
  platform.save('evidencePacket',{...forged,packet});documents.reviewOcr(docId,{...review,decision:'rejected'});
  assert.equal((await search.retrieve(input,{signal})).passages.length,0,'Previously indexed OCR must not rank after revocation');
  assert.equal((await service.synthesize(args)).error.code,'DOCUMENT_LINK_MISMATCH','Old packets must revalidate eligibility');assert.equal(calls,1);
 }finally{await service?.close();await search.close();await documents.close();await f.service.close();await platform.close();}
});
