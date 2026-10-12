import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {extractSchemaFields,validateExtractionSchema} from '../packages/extraction/schema.ts';
import {completeSchemaFields} from '../packages/extraction/model-schema.ts';

test('deterministic schema fields require locally valid types and unique exact retained leaf bindings',()=>{
 const hash=x=>createHash('sha256').update(x).digest('hex');
 const extract=(html,text,schema)=>extractSchemaFields({html,text,schema,evidenceId:'Efixture',textHash:hash(text),bytesHash:hash(html)});
 const schema={type:'object',properties:{name:{type:'string'},count:{type:'integer'},enabled:{type:'boolean'}},required:['name','count','enabled'],additionalProperties:false};
 const html='<script type="application/ld+json">{"@type":"Product","name":"Canopy","count":42,"enabled":true}</script><p>Canopy count 42 enabled true</p>';
 const text='Canopy count 42 enabled true',result=extract(html,text,schema);
 assert.equal(result.status,'COMPLETE');assert.deepEqual(result.data,{name:'Canopy',count:42,enabled:true});assert.equal(result.schemaValidation.valid,true);
 for(const field of Object.values(result.fields))for(const b of field.bindings){assert.equal(text.slice(b.start,b.end),b.literal);assert.equal(b.literalHash,hash(b.literal));assert.equal(b.page,null);assert.equal(b.semanticSupportVerified,false);}
 assert.equal(result.modelCalls,0);
 const missing=extract(html,text,{...schema,properties:{...schema.properties,missing:{type:'string'}},required:['missing']});assert.equal(missing.status,'PARTIAL');assert.equal(missing.schemaValidation.valid,false);assert.ok(missing.missing.includes('missing'));
 const hidden=extract(html,'No reviewed visible values.',schema);assert.deepEqual(hidden.data,{});assert.ok(hidden.rejected.every(x=>x.reason==='NO_EXACT_RETAINED_TEXT'));
 const wrongCase=extract(html,'canopy count 42 enabled true',schema);assert.ok(!Object.hasOwn(wrongCase.data,'name'));
 const duplicate=extract(html,'Canopy Canopy count 42 enabled true',schema);assert.equal(duplicate.rejected.find(x=>x.field==='name').reason,'AMBIGUOUS_RETAINED_TEXT');
 const wrongType=extract('<p class="count">42</p>','42',{type:'object',properties:{count:{type:'integer'}},required:['count']});assert.equal(wrongType.rejected[0].reason,'SCHEMA_TYPE_OR_CONSTRAINT');
 const numericSubstring=extract(html,'Canopy count 420 enabled true',schema);assert.equal(numericSubstring.rejected.find(x=>x.field==='count').reason,'NUMERIC_SUBSTRING_ONLY');
 const compound={type:'object',properties:{records:{type:'array',items:{type:'object',properties:{name:{type:'string'},details:{type:'object',properties:{status:{type:'string'}},required:['status']}},required:['name','details']}}},required:['records']};
 const nestedHtml='<script type="application/ld+json">{"@type":"Product","records":[{"name":"Oak","details":{"status":"Pending"}},{"name":"Elm","details":{"status":"Denied"}}]}</script>';
 const nested=extract(nestedHtml,'Oak Pending Elm Denied',compound);assert.equal(nested.status,'COMPLETE');assert.deepEqual(nested.fields.records.bindings.map(b=>b.path),['/records/0/name','/records/0/details/status','/records/1/name','/records/1/details/status']);
 const ungrounded=extract(nestedHtml,'Oak Pending Elm',compound);assert.deepEqual(ungrounded.data,{});assert.equal(ungrounded.rejected[0].reason,'NO_EXACT_RETAINED_TEXT');
 const repeated=extract(nestedHtml,'Oak Pending Elm Denied Pending',compound);assert.equal(repeated.rejected[0].reason,'AMBIGUOUS_RETAINED_TEXT');
 assert.throws(()=>validateExtractionSchema({type:'object',properties:{name:{type:'string',pattern:'.*'}}}),/UNSUPPORTED_KEYWORD/);
 assert.throws(()=>validateExtractionSchema({type:'object',properties:JSON.parse('{"__proto__":{"type":"string"}}')}),/KEYS_OR_FIELDS/);
 assert.throws(()=>validateExtractionSchema({type:'object',properties:{name:{$ref:'#/name'}}}),/UNSUPPORTED_KEYWORD/);
 let deep={type:'string'};for(let i=0;i<7;i++)deep={type:'object',properties:{child:deep}};assert.throws(()=>validateExtractionSchema(deep),/DEPTH_OR_SHAPE/);
 assert.throws(()=>extractSchemaFields({html,text,schema,evidenceId:'Efixture',textHash:hash('foreign'),bytesHash:hash(html)}),/SOURCE_BINDING/);
});

test('explicit schema completion preserves deterministic fields and bounds protocol repair, grounding and settlement',async()=>{
 const hash=x=>createHash('sha256').update(x).digest('hex');
 const text='Canopy count 42',html='<p class="name">Canopy</p>',schema={type:'object',properties:{name:{type:'string'},count:{type:'integer'}},required:['name','count']};
 const input={html,text,schema,evidenceId:'Efixture',textHash:hash(text),bytesHash:hash(html)},deterministic=extractSchemaFields(input);
 let calls=0;const route={id:'route',modelId:'fixed'};
 const run=async(responses,opts={})=>{calls=0;const broker={getRoute:()=>route,generate:async()=>{const value=responses[calls++];if(value instanceof Error)throw value;return {text:value,receipt:{id:`receipt${calls}`}};}};return completeSchemaFields({input,deterministic,broker,routeId:'route',...opts});};
 const completeInput={...input,schema:{type:'object',properties:{name:{type:'string'}}}};
 const noCall=await completeSchemaFields({input:completeInput,deterministic:extractSchemaFields(completeInput),broker:{generate:()=>{throw Error('unexpected');}},routeId:'route'});assert.equal(noCall.modelCalls,0);
 const success=await run(['{"count":42}']);assert.equal(success.status,'COMPLETE');assert.equal(success.data.name,'Canopy');assert.equal(success.fields.count.provenance,'model');assert.equal(success.modelCalls,1);assert.equal(success.attempts[0].receipt.id,'receipt1');
 const hallucination=await run(['{"count":99}']);assert.deepEqual(hallucination.data,{name:'Canopy'});assert.equal(calls,1);assert.equal(hallucination.rejected.find(x=>x.field==='count').reason,'NO_EXACT_RETAINED_TEXT');
 const repaired=await run(['bad json','```json\n{"count":42}\n```']);assert.equal(repaired.status,'COMPLETE');assert.equal(calls,2);
 const noRepair=await run(['bad json'],{maxRepairs:0});assert.equal(calls,1);assert.equal(noRepair.completion.error.code,'SCHEMA_COMPLETION_PROTOCOL_FAILED');
 const wrongType=await run(['{"count":"42"}'],{maxRepairs:0});assert.equal(wrongType.status,'PARTIAL');assert.equal(wrongType.completion.error.code,'SCHEMA_COMPLETION_PROTOCOL_FAILED');
 const overwrite=await run(['{"name":"Other","count":42}'],{maxRepairs:0});assert.equal(overwrite.data.name,'Canopy');assert.equal(overwrite.modelCalls,1);assert.equal(overwrite.completion.error.code,'SCHEMA_COMPLETION_PROTOCOL_FAILED');
 const unknown=await run(['{"foreign":42}'],{maxRepairs:0});assert.equal(unknown.completion.error.code,'SCHEMA_COMPLETION_PROTOCOL_FAILED');
 const prefix=await run(['{"count":42}'],{maxSourceChars:6});assert.equal(prefix.status,'PARTIAL');assert.equal(prefix.rejected.find(x=>x.field==='count').reason,'OUTSIDE_MODEL_SOURCE_PREFIX');assert.equal(calls,1);
 const timeout=await run([Object.assign(Error('timeout'),{code:'TIMEOUT',receipt:{id:'failed'}})]);assert.equal(calls,1);assert.equal(timeout.attempts[0].receipt.id,'failed');assert.equal(timeout.data.name,'Canopy');
 const abort=new AbortController();let settled=false;
 const broker={getRoute:()=>route,generate:async()=>{abort.abort(Error('operator cancelled'));await new Promise(resolve=>setTimeout(resolve,1));settled=true;throw Error('cancelled after physical settle');}};
 await assert.rejects(()=>completeSchemaFields({input,deterministic,broker,routeId:'route',signal:abort.signal}),/operator cancelled/);assert.equal(settled,true);
 await assert.rejects(()=>run(['{"count":42}'],{revalidate:()=>{throw Error('source changed');}}),/source changed/);
 const mutable=structuredClone(deterministic);let mutatedCalls=0;
 await assert.rejects(()=>completeSchemaFields({input,deterministic:mutable,routeId:'route',broker:{getRoute:()=>route,generate:async()=>{mutatedCalls++;mutable.data.name='Other';return {text:'{"count":42}',receipt:{id:'mutation'}};}}}),error=>error.message==='SCHEMA_COMPLETION_BINDING_CHANGED'&&error.modelCalls===1&&error.attempts[0].receipt.id==='mutation');assert.equal(mutatedCalls,1);
});
