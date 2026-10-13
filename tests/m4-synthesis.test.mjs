import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createSynthesisService} from '../packages/synthesis/service.ts';
import {M4_MODEL,M4_ENDPOINT} from '../packages/synthesis/m4.ts';

function fixture(claims,{text='Council 😊 meets on Tuesdays at 7pm. Agendas are published online.'}={}) {
 const source={id:'E1',text,sourceUrl:'https://example.org/council',finalUrl:'https://example.org/council',textHash:'fixture-text-hash',bytesHash:'fixture-bytes-hash',sourceCompleteness:'full'};
 const packet={executionStatus:'SUCCEEDED',question:'When does council meet?',outcome:'COMPLETE',evidenceIds:['E1'],passages:[{evidenceId:'E1',start:0,end:text.length,text}],accessGaps:[],contradictions:[],requirements:[]};
 const broker={getRoute:id=>({id,family:'openai-compatible',endpoint:M4_ENDPOINT,modelId:M4_MODEL,secretRef:'M4_GATEWAY'}),async generate({routeId}){return {text:JSON.stringify({claims}),receipt:{id:'I1',routeId,status:'SUCCEEDED',requested:{modelId:M4_MODEL},actual:{modelId:'gpt-6.1-sol'}}};}};
 const service=createSynthesisService({m4:true,broker,evidenceStore:{get:()=>source},research:{get:id=>({id,kind:'research',status:'SUCCEEDED'}),result:()=>packet}});
 return {source,service,input:{researchRunId:'R1',routeId:'M4'}};
}

test('M4 admits exact excerpts and withholds invented, unknown and uncited claims',async t=>{
 const claims=[
  {text:'Council 😊 meets on Tuesdays at 7pm.',evidenceIds:['E1'],passageIds:['P1']},
  {text:'Council meets on Fridays at 9pm.',evidenceIds:['E1'],passageIds:['P1']},
  {text:'Agendas are published online.',evidenceIds:['unknown'],passageIds:['P1']},
  {text:'Agendas are published online.'},
 ];
 const f=fixture(claims);t.after(()=>f.service.close());
 const result=await f.service.synthesize(f.input);
 assert.equal(result.ok,true);assert.equal(result.claims.length,1);assert.equal(result.withheld.length,3);
 assert.deepEqual(result.withheld.map(c=>c.text),claims.slice(1).map(c=>c.text));
 assert.ok(result.withheld.every(c=>c.status==='WITHHELD'&&c.reason==='NO_MATCHING_RETAINED_PASSAGE'));
 const citation=result.claims[0].citations[0];assert.equal(f.source.text.slice(citation.start,citation.end),result.claims[0].text);
 assert.ok(!result.answer.includes('Fridays'));
 t.diagnostic(JSON.stringify({accepted:result.claims.map(c=>c.text),withheld:result.withheld.map(({text,status,reason})=>({text,status,reason})),citation:{evidenceId:citation.evidenceId,start:citation.start,end:citation.end}}));
});

test('M4 all-withheld output is empty with an explicit reason',async t=>{
 const f=fixture([{text:'Council meets every Friday.',evidenceIds:['E1'],passageIds:['P1']}]);t.after(()=>f.service.close());
 const result=await f.service.synthesize(f.input);
 assert.equal(result.ok,true);assert.equal(result.status,'EMPTY');assert.equal(result.answer,'');assert.deepEqual(result.claims,[]);
 assert.equal(result.withheld[0].text,'Council meets every Friday.');assert.match(result.emptyReason,/answer is empty/i);
 t.diagnostic(JSON.stringify({status:result.status,answer:result.answer,emptyReason:result.emptyReason,withheld:result.withheld}));
});

test('M4 does not silently shorten a claim when the answer exceeds 300 words',async t=>{
 const first='First '+('word '.repeat(170)).trim()+'.',second='Second '+('word '.repeat(170)).trim()+'.';
 const f=fixture([first,second].map(text=>({text,evidenceIds:['E1'],passageIds:['P1']})),{text:first+' '+second});t.after(()=>f.service.close());
 const result=await f.service.synthesize(f.input);
 assert.equal(result.claims.length,1);assert.equal(result.claims[0].text,first);assert.equal(result.withheld[0].text,second);assert.equal(result.withheld[0].reason,'ANSWER_WORD_BUDGET');assert.ok(result.answer.split(/\s+/).length<=300);
});
