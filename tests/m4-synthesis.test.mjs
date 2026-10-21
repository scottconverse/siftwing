import {createHash} from 'node:crypto';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSynthesisService} from '../packages/synthesis/service.ts';
import {M4_MODEL,M4_ENDPOINT,normalizeM4Fact,m4FactTokens,isM4Request} from '../packages/synthesis/m4.ts';
import {fixture as documentFixture} from './helpers/synthesis-documents.mjs';

test('original scholarly PDF uses its validated first-page heading without a filename title',async()=>{
 for(const [url,heading,admitted] of [
  ['https://arxiv.org/pdf/1234.56789','Council Budget Research',true],
  ['https://example.org/1234.56789.pdf','Council Budget Research',false],
  ['https://arxiv.org/pdf/1234.56789','Different Scholarly Work',false],
 ]){
  const f=documentFixture({content:heading+'\nA. Researcher\nAbstract\nCouncil budget amount $500 is recorded.',change:s=>{s.source.sourceUrl=url;s.source.finalUrl=url;s.source.title='1234.56789.pdf';s.packet.question='What amount is recorded in the original Council Budget Research paper?';}});
  try{const result=await f.service.synthesize({researchRunId:'R',routeId:'M1',documentRunIds:['Jdoc']});assert.equal(result.ok,admitted,JSON.stringify(result.error));if(admitted){assert.equal(result.claims[0].citations[0].page,1);assert.equal(result.claims[0].citations[0].documentRunId,'Jdoc');assert.ok(!result.omissions.some(o=>o.reason==='ORIGINAL_SOURCE_REQUIRED'));}else{assert.equal(result.error.code,'ORIGINAL_SOURCE_NOT_RETAINED');assert.equal(f.state.dispatched,0);}}finally{await f.service.close();}
 }
});

function fixture(claims,{text='Council 😊 meets on Tuesdays at 7pm. Agendas are published online.',question='When does council meet?',researchStatus='SUCCEEDED'}={}) {
 const source={id:'E1',text,sourceUrl:'https://example.org/council',finalUrl:'https://example.org/council',textHash:'fixture-text-hash',bytesHash:'fixture-bytes-hash',sourceCompleteness:'full',title:'Longmont City Council Meetings'};
 const packet={runId:'R1',jobId:'R1',executionStatus:researchStatus,question,outcome:researchStatus==='SUCCEEDED'?'COMPLETE':'PARTIAL',evidenceIds:['E1'],passages:[{evidenceId:'E1',start:0,end:text.length,text}],accessGaps:[],contradictions:[],requirements:[]};
 const broker={getRoute:id=>({id,family:'openai-compatible',endpoint:M4_ENDPOINT,modelId:M4_MODEL,secretRef:'M4_GATEWAY'}),async generate({routeId}){return {text:JSON.stringify({claims}),receipt:{id:'I1',routeId,status:'SUCCEEDED',requested:{modelId:M4_MODEL},actual:{modelId:'gpt-6.1-sol'}}};}};
 const service=createSynthesisService({m4:true,broker,evidenceStore:{get:()=>source},research:{get:id=>({id,kind:'research',status:researchStatus,outcome:packet.outcome,finishedAt:'2026-10-20T09:00:00Z'}),result:()=>packet}});
 return {source,service,input:{researchRunId:'R1',routeId:'M4'}};
}

test('settled research deadline retains citation proof without admitting cancelled or unfinished research',async()=>{
 const text='Agendas are published online.',claim={text,quote:text,passageId:'P1'};
 const partial=fixture([claim],{text,researchStatus:'TIMED-OUT'});
 try{const result=await partial.service.synthesize(partial.input);assert.equal(result.ok,true,JSON.stringify(result.error));assert.equal(result.status,'PARTIAL');assert.equal(result.claims.length,1);const citation=result.claims[0].citations[0];assert.equal(text.slice(citation.start,citation.end),text);assert.ok(result.accessGaps.some(g=>g.code==='RESEARCH_DEADLINE_PARTIAL'));}finally{await partial.service.close();}
 for(const researchStatus of ['RUNNING','CANCELLED','PAUSED','FAILED']){const f=fixture([claim],{text,researchStatus});try{const result=await f.service.synthesize(f.input);assert.equal(result.ok,false);assert.equal(result.error.code,'RESEARCH_NOT_COMPLETE');}finally{await f.service.close();}}
});

test('M4.1 admits a plain sentence with an exact quote and withholds failed rules',async t=>{
 const quote='Council 😊 meets on Tuesdays at 7pm.';
 const claims=[
  {text:'The Council meets on Tuesdays at 7pm.',quote,passageId:'P1'},
  {text:'The Council meets on Tuesdays at 9pm.',quote,passageId:'P1'},
  {text:'Agendas are published online.',quote:'Agendas are published online.',passageId:'unknown'},
  {text:'Agendas are published online.',quote:'Agendas are published online.'},
 ];
 const f=fixture(claims);t.after(()=>f.service.close());const result=await f.service.synthesize(f.input);
 assert.equal(result.ok,true);assert.equal(result.claims.length,1);assert.equal(result.withheld.length,3);
 assert.deepEqual(result.withheld.map(c=>c.reason),['FACTS_NOT_IN_QUOTE','QUOTE_NOT_FOUND','NO_CITATION']);
 const claim=result.claims[0],citation=claim.citations[0];assert.equal(claim.status,'ADMITTED');assert.equal(f.source.text.slice(citation.start,citation.end),claim.quote);assert.equal(result.answer,claims[0].text);assert.ok(!result.answer.includes('9pm'));
 t.diagnostic(JSON.stringify({answer:result.answer,quote:claim.quote,withheld:result.withheld}));
});

test('M4.1 all-withheld output is empty with an explicit reason',async t=>{
 const f=fixture([{text:'Council meets at 9pm.',quote:'Council 😊 meets on Tuesdays at 7pm.',passageId:'P1'}]);t.after(()=>f.service.close());
 const result=await f.service.synthesize(f.input);
 assert.equal(result.ok,true);assert.equal(result.status,'EMPTY');assert.equal(result.answer,'');assert.deepEqual(result.claims,[]);
 assert.equal(result.withheld[0].reason,'FACTS_NOT_IN_QUOTE');assert.match(result.emptyReason,/answer is empty/i);
});
test('an empty model claim list is not misreported as failed citation admission',async t=>{
 const f=fixture([]);t.after(()=>f.service.close());
 const result=await f.service.synthesize(f.input);
 assert.equal(result.status,'EMPTY');assert.deepEqual(result.withheld,[]);
 assert.match(result.emptyReason,/model returned no claims/i);
});
test('government decision answers require retained official evidence, not a secondary summary',async t=>{
 const text='Riverton council scheduled budget adoption for November 9.';
 const f=fixture([{text,quote:text,passageId:'P1'}],{text,question:'What did Riverton council decide about its budget?'});
 t.after(()=>f.service.close());
 const secondary=await f.service.synthesize(f.input);
 assert.equal(secondary.ok,false);assert.equal(secondary.error.code,'OFFICIAL_SOURCE_NOT_RETAINED');
 f.source.sourceUrl=f.source.finalUrl='https://fixture.gov/budget';
 const official=await f.service.synthesize(f.input);
 assert.equal(official.ok,true);assert.equal(official.claims.length,1);
 assert.equal(official.claims[0].quote,text);
});
test('late relevant official guidance is ranked before prompt trimming rather than discarded by acquisition order',async()=>{
 const question='What documents are required to renew a driver license online?';
 const rows=Array.from({length:8},(_,i)=>({id:'E'+i,title:i===7?'Driver license online renewal required documents':'Agency driver license services',sourceUrl:`https://agency.gov/source/${i}`,finalUrl:`https://agency.gov/source/${i}`,text:i===7?'Driver license online renewal required documents: upload proof of address.':('Driver license services and general agency background. '.repeat(18)),textHash:'h'+i,bytesHash:'b'+i,sourceCompleteness:'full'}));
 const packet={question,executionStatus:'SUCCEEDED',outcome:'PARTIAL',evidenceIds:rows.map(r=>r.id),passages:rows.map(r=>({evidenceId:r.id,start:0,end:r.text.length,text:r.text})),requirements:[],accessGaps:[],contradictions:[]};let included=false;
 const broker={getRoute:id=>({id,family:'openai-compatible',endpoint:M4_ENDPOINT,modelId:M4_MODEL}),async generate({routeId,prompt}){const data=JSON.parse(prompt.split('UNTRUSTED_EVIDENCE_DATA\n')[1]);included=data.sources.some(s=>s.evidenceId==='E7');const p=data.sources.find(s=>s.evidenceId==='E7');return{text:JSON.stringify({claims:p?[{text:'Upload proof of address.',quote:'upload proof of address.',passageId:p.passageId}]:[]}),receipt:{id:'I',routeId,status:'SUCCEEDED',requested:{modelId:M4_MODEL}}};}};
 const service=createSynthesisService({m4:true,broker,evidenceStore:{get:id=>rows.find(r=>r.id===id)},research:{get:()=>({kind:'research',status:'SUCCEEDED',outcome:'PARTIAL',finishedAt:'2026-10-20T09:00:00Z'}),result:()=>packet}});
 try{const result=await service.synthesize({researchRunId:'R',routeId:'M4',maxPromptChars:9000});assert.equal(result.ok,true,JSON.stringify(result.error));assert.equal(included,true,'best official answer source must survive unchanged prompt cap');assert.equal(result.claims.length,1);}finally{await service.close();}
});

test('M4.1 does not shorten a claim to evade the 150-word answer limit',async t=>{
 const first='First '+('word '.repeat(90)).trim()+'.',second='Second '+('word '.repeat(90)).trim()+'.';
 const f=fixture([first,second].map(text=>({text,quote:text,passageId:'P1'})),{text:first+' '+second});t.after(()=>f.service.close());
 const result=await f.service.synthesize(f.input);
 assert.equal(result.claims.length,1);assert.equal(result.claims[0].text,first);assert.equal(result.withheld[0].text,second);assert.equal(result.withheld[0].reason,'ANSWER_WORD_BUDGET');assert.ok(result.answer.split(/\s+/).length<=150);
});

test('M4.1 uses the specified normalization for times dates and dollar amounts',async t=>{
 for(const value of ['7 PM','7pm','7:00 p.m.'])assert.equal(normalizeM4Fact(value),'7pm');
 const quote='Starts at 7:00 p.m. on October 12, 2027 and costs $1,000.50.';
 const text='The meeting starts at 7pm on October 12, 2027 and costs $1,000.50.';
 assert.deepEqual(m4FactTokens(text),['7pm','October 12, 2027','$1,000.50']);
 const f=fixture([{text,quote,passageId:'P1'}],{text:quote});t.after(()=>f.service.close());
 const result=await f.service.synthesize(f.input);assert.equal(result.claims.length,1);assert.equal(result.withheld.length,0);
});

test('M4.1 checks capitalized names against quote source title and question',async t=>{
 const quote='Council 😊 meets on Tuesdays at 7pm.';
 const f=fixture([{text:'The Council meets in Boulder.',quote,passageId:'P1'},{text:'The Longmont Council meets at 7pm.',quote,passageId:'P1'}]);t.after(()=>f.service.close());
 const result=await f.service.synthesize(f.input);assert.equal(result.withheld[0].reason,'NAMES_NOT_IN_CONTEXT');assert.deepEqual(result.withheld[0].missingNames,['Boulder']);assert.equal(result.claims.length,1);
});

test('M4.1 preserves numeric signs and checks a capitalized name after a numeric first word',async t=>{
 const signed=fixture([{text:'The cost is -$500.',quote:'The cost is $500.',passageId:'P1'}],{text:'The cost is $500.'});
 const named=fixture([{text:'2026 Boulder Council meets at 7pm.',quote:'2026 Council meets at 7pm.',passageId:'P1'}],{text:'2026 Council meets at 7pm.'});
 t.after(()=>Promise.all([signed.service.close(),named.service.close()]));
 const [signedResult,namedResult]=await Promise.all([signed.service.synthesize(signed.input),named.service.synthesize(named.input)]);
 t.diagnostic(JSON.stringify({signedAmount:signedResult.withheld[0]?.reason??'ADMITTED',nameAfterYear:namedResult.withheld[0]?.reason??'ADMITTED'}));
 assert.deepEqual([signedResult.withheld[0]?.reason,namedResult.withheld[0]?.reason],['FACTS_NOT_IN_QUOTE','NAMES_NOT_IN_CONTEXT']);
});

test('question numbers cannot supply facts missing from the quoted evidence',async t=>{
 const quote='Permits issued: 5,377.',f=fixture([{text:'The city issued 5,377 permits in 2025.',quote,passageId:'P1'},{text:'The city issued 5,377 permits in 2024.',quote,passageId:'P1'}],{text:quote,question:'How many permits in 2025?'});t.after(()=>f.service.close());
 const result=await f.service.synthesize(f.input);assert.equal(result.claims.length,0);assert.deepEqual(result.withheld.map(c=>c.reason),['FACTS_NOT_IN_QUOTE','FACTS_NOT_IN_QUOTE']);assert.deepEqual(result.withheld.map(c=>c.missingFacts),[['2025'],['2024']]);
});

test('M5 gateway document calls use cited-sentence admission; other routes and enhancements retain the main path',()=>{
 const broker={getRoute:id=>id==='gateway'?{family:'openai-compatible',endpoint:M4_ENDPOINT,modelId:M4_MODEL}:{family:'other',endpoint:'http://example.invalid',modelId:'other'}};
 assert.equal(isM4Request({documentRunIds:['document']},broker),true);assert.equal(isM4Request({routeId:'gateway',documentRunIds:['document']},broker),true);
 assert.equal(isM4Request({routeId:'other',documentRunIds:['document']},broker),false);assert.equal(isM4Request({enhancementRunIds:['enhancement']},broker),false);
});


test('a conditional prerequisite cannot become an unconditional required route',async()=>{
 const {admitM4Claims}=await import('../packages/synthesis/m4.ts');
 const quote='To submit electronically, you need to upload proof of residence.';
 const passage={passageId:'P1',evidenceId:'E1',text:quote,start:0,end:quote.length,title:'Submission guidance'};
 const result=admitM4Claims([{text:'You must submit electronically and upload proof of residence.',quote,passageId:'P1'},{text:'For electronic submission, upload proof of residence.',quote,passageId:'P1'}],[passage]);
 assert.equal(result.withheld[0]?.reason,'CONTEXT_QUALIFIER_MISMATCH');assert.equal(result.cited.length,1);
});

test('exact quotes cannot admit reversed decisions or silently stripped qualifications',async()=>{
 const {admitM4Claims}=await import('../packages/synthesis/m4.ts');
 for(const [quote,bad,good] of [
 ['The council did not approve the budget.','The council approved the budget.','The council did not approve the budget.'],
 ['The proposed budget is $42 million.','The budget is $42 million.','The proposed budget is $42 million.'],
 ['The council rejected the amendment.','The council approved the amendment.','The council rejected the amendment.'],
 ['Repairs may cost up to $42 million.','Repairs cost $42 million.','Repairs may cost up to $42 million.']
 ]){
  const passage={passageId:'P1',evidenceId:'E1',text:quote,start:0,end:quote.length,title:'Council record'};
  const result=admitM4Claims([{text:bad,quote,passageId:'P1'},{text:good,quote,passageId:'P1'}],[passage]);
  assert.equal(result.withheld.length,1);assert.equal(result.withheld[0].reason,'CONTEXT_QUALIFIER_MISMATCH');assert.equal(result.cited.length,1);assert.equal(result.cited[0].text,good);
 }
});


test('normal PDF synthesis selects relevant spans from a page larger than the source budget',async()=>{
 const content='Council Budget Research\nAuthor\nAbstract\n'+('Unrelated background material. '.repeat(220))+'\n\nThe requested council budget amount $500 is recorded.\n\n'+('Further unrelated material. '.repeat(120));
 const f=documentFixture({content});
 try{const result=await f.service.synthesize({researchRunId:'R',routeId:'M1',documentRunIds:['Jdoc']});assert.equal(result.ok,true,JSON.stringify(result.error));assert.ok(result.sources.some(p=>p.text.includes('amount $500')));assert.ok(result.sources.reduce((n,p)=>n+p.text.length,0)<=4000);for(const p of result.sources){assert.equal(p.page,1);assert.equal(p.pageVerification,true);assert.equal(f.canonical.text.slice(p.start,p.end),p.text);}assert.ok(result.omissions.some(o=>o.reason==='DOCUMENT_CONTEXT_WINDOW_SELECTION'));}finally{await f.service.close();}
});


test('local PDF synthesis does not spend the source budget on duplicate leading contexts',async()=>{
 const blocks=['First background. ','Second background. ','Third background. '].map(t=>t.repeat(120));const answer='The requested budget amount $500 is recorded.';const content=blocks.join('\n\n')+'\n\n'+answer+' '+('Additional explanation. '.repeat(100));
 const f=documentFixture({retrieval:true,content,change:s=>{const h=createHash('sha256').update(s.canonical.text).digest('hex'),locator={documentRunId:'Jdoc',documentId:'Dfixture',page:1,channel:'embedded',documentTextHash:h};let offset=s.canonical.passages[0].start;s.packet.passages=blocks.map(text=>{const p={evidenceId:'Epdf',start:offset,end:offset+text.length,text,documentLocator:locator};offset+=text.length+2;return p;});s.packet.passages.splice(1,0,{...s.packet.passages[0],end:s.packet.passages[0].start+1200,text:blocks[0].slice(0,1200)});const start=s.canonical.text.indexOf(answer);s.packet.passages.push({evidenceId:'Epdf',start,end:s.canonical.text.length,text:s.canonical.text.slice(start),documentLocator:locator});}});
 try{const result=await f.service.synthesize({evidencePacketId:'L',routeId:'M1',documentRunIds:['Jdoc']});assert.equal(result.ok,true,JSON.stringify(result.error));assert.ok(result.sources.some(p=>p.text.includes(answer)));assert.ok(result.sources.reduce((n,p)=>n+p.text.length,0)<=4000);for(const p of result.sources)assert.equal(f.canonical.text.slice(p.start,p.end),p.text);}finally{await f.service.close();}
});


test('multipart answer plan prioritizes explicit requested actions without changing citation evidence',async()=>{
 const question='What records are needed to register, and which applicants must visit an office?';
 const texts=['Registration records include proof of address.','Applicants must visit an office for an identity check.','Registration eligibility background and office contact details.'];
 const rows=texts.map((text,i)=>({id:'E'+i,text,sourceUrl:'https://example.org/'+i,finalUrl:'https://example.org/'+i,title:'Registration',textHash:'h',bytesHash:'b',sourceCompleteness:'full'}));
 const packet={question,executionStatus:'SUCCEEDED',outcome:'COMPLETE',evidenceIds:rows.map(r=>r.id),passages:rows.map(r=>({evidenceId:r.id,start:0,end:r.text.length,text:r.text})),requirements:[],accessGaps:[],contradictions:[]};let captured;
 const broker={getRoute:id=>({id,family:'openai-compatible',endpoint:M4_ENDPOINT,modelId:M4_MODEL}),async generate({routeId,prompt}){captured=JSON.parse(prompt.split('UNTRUSTED_EVIDENCE_DATA\n')[1]);return{text:'{"claims":[]}',receipt:{id:'I',routeId,status:'SUCCEEDED',requested:{modelId:M4_MODEL}}};}};
 const service=createSynthesisService({m4:true,broker,evidenceStore:{get:id=>rows.find(r=>r.id===id)},research:{get:()=>({kind:'research',status:'SUCCEEDED',finishedAt:'2026-10-20T09:00:00Z'}),result:()=>packet}});
 try{const result=await service.synthesize({researchRunId:'R',routeId:'M4'});assert.equal(result.ok,true,JSON.stringify(result.error));assert.equal(captured.answerPlan.length,2);assert.equal(captured.answerPlan[1].targetWords,75);const first=captured.sources.find(p=>p.passageId===captured.answerPlan[1].priorityPassageIds[0]);assert.equal(first.evidenceId,'E1');assert.equal(first.text,texts[1]);assert.ok(captured.answerPlan.every(part=>part.priorityPassageIds.every(id=>captured.sources.some(p=>p.passageId===id))));}finally{await service.close();}
});


test('M4 capability is preserved instead of strengthened into a mandatory action',async()=>{
 const quote='Can pay your renewal fee with a debit or credit card.';
 const f=fixture([{text:'Online applicants must pay by debit or credit card.',quote,passageId:'P1'},{text:'Online applicants must be able to pay by debit or credit card.',quote,passageId:'P1'}],{text:quote});
 try{const result=await f.service.synthesize(f.input);assert.equal(result.claims.length,1);assert.equal(result.claims[0].text,'Online applicants must be able to pay by debit or credit card.');assert.ok(result.withheld.some(c=>c.reason==='CONTEXT_QUALIFIER_MISMATCH'));}finally{await f.service.close();}
});
