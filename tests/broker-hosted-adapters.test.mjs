import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHostedTextAdapters} from '../packages/broker/hosted-adapters.ts';

const base={model:'explicit-selected-model',prompt:'Answer from retained evidence.',maxTokens:64,timeoutMs:1000};
function fixture(payload){const calls=[];const adapter=createHostedTextAdapters({fetchImpl:async(url,opts)=>{calls.push({url,...opts,body:JSON.parse(opts.body)});return new Response(JSON.stringify(payload));}});return {adapter,calls};}
const openai={id:'response-a',model:'reported-version',choices:[{finish_reason:'stop',message:{role:'assistant',content:'Answer.'}}],usage:{prompt_tokens:11,completion_tokens:7,prompt_tokens_details:{cached_tokens:3},completion_tokens_details:{reasoning_tokens:2}}};
const anthropic={id:'response-b',model:'reported-version',stop_reason:'end_turn',content:[{type:'thinking',thinking:'private reasoning'},{type:'text',text:'First '},{type:'text',text:'second.'}],usage:{input_tokens:9,output_tokens:6,cache_read_input_tokens:4,cache_creation_input_tokens:2,output_tokens_details:{thinking_tokens:1}}};
const gemini={responseId:'response-c',modelVersion:'reported-version',candidates:[{finishReason:'STOP',content:{role:'model',parts:[{text:'private reasoning',thought:true},{text:'First '},{text:'second.'}]}}],usageMetadata:{promptTokenCount:11,candidatesTokenCount:6,cachedContentTokenCount:4,thoughtsTokenCount:2,totalTokenCount:19}};

test('OpenAI adapter reuses exact selected text request, literal effort and reported counters without claiming requested as actual',async()=>{
 const {adapter,calls}=fixture(openai);const result=await adapter.generate({...base,provider:'openai',reasoning:{value:'low',supportedValues:['low','high']}},{apiKey:'fixture-key'});assert.equal(result?.text,'Answer.');assert.deepEqual(calls[0].body,{model:base.model,max_completion_tokens:64,messages:[{role:'user',content:base.prompt}],stream:false,store:false,reasoning_effort:'low'});assert.equal(calls[0].url,'https://api.openai.com/v1/chat/completions');assert.equal(calls[0].headers.authorization,'Bearer fixture-key');assert.equal(calls[0].redirect,'error');assert.equal(result.receipt.requested.modelId,base.model);assert.equal(result.receipt.actual.modelId,'reported-version');assert.equal(result.receipt.actual.effort,null);assert.equal(result.receipt.usage.inputTokens,11);assert.equal(result.receipt.usage.cacheReadTokens,3);assert.equal(result.receipt.usage.reasoningTokens,2);assert.ok(!JSON.stringify(result).includes('fixture-key'));assert.ok(!JSON.stringify(result).includes(base.prompt));
});
test('Anthropic adapter joins only text blocks, maps output_config effort and preserves separate cache usage',async()=>{
 const {adapter,calls}=fixture(anthropic);const result=await adapter.generate({...base,provider:'anthropic',reasoning:{value:'high',supportedValues:['high']}},{apiKey:'fixture-key'});assert.equal(result?.text,'First second.');assert.deepEqual(calls[0].body,{model:base.model,max_tokens:64,messages:[{role:'user',content:base.prompt}],stream:false,output_config:{effort:'high'}});assert.equal(calls[0].url,'https://api.anthropic.com/v1/messages');assert.equal(calls[0].headers['x-api-key'],'fixture-key');assert.equal(calls[0].headers['anthropic-version'],'2023-06-01');assert.equal(result.receipt.usage.cacheReadTokens,4);assert.equal(result.receipt.usage.cacheWriteTokens,2);assert.equal(result.receipt.usage.reasoningTokens,1);assert.ok(!JSON.stringify(result).includes('private reasoning'));
});
test('Gemini adapter maps native text parts and thinking level with model version and truthful usage',async()=>{
 const {adapter,calls}=fixture(gemini);const result=await adapter.generate({...base,provider:'gemini',reasoning:{value:'LOW',supportedValues:['LOW']}},{apiKey:'fixture-key'});assert.equal(result?.text,'First second.');assert.deepEqual(calls[0].body,{contents:[{role:'user',parts:[{text:base.prompt}]}],generationConfig:{maxOutputTokens:64,candidateCount:1,responseModalities:['TEXT'],thinkingConfig:{thinkingLevel:'LOW'}}});assert.equal(calls[0].url,'https://generativelanguage.googleapis.com/v1beta/models/explicit-selected-model:generateContent');assert.equal(calls[0].headers['x-goog-api-key'],'fixture-key');assert.equal(result.receipt.actual.modelId,'reported-version');assert.equal(result.receipt.usage.totalTokens,19);assert.equal(result.receipt.usage.reasoningTokens,2);assert.ok(!JSON.stringify(result).includes('private reasoning'));
});

test('unknown effort, unsupported per-model effort and undeclared tool or endpoint fields reject before network dispatch',async()=>{
 const {adapter,calls}=fixture(openai);
 for(const args of [{...base,provider:'openai',reasoning:{value:'high'}},{...base,provider:'openai',reasoning:{value:'high',supportedValues:['low']}},{...base,provider:'openai',reasoning:{value:'turbo',supportedValues:['turbo']}},{...base,provider:'gemini',reasoning:{value:'low',supportedValues:['low']}},{...base,provider:'openai',tools:[{name:'shell'}]},{...base,provider:'openai',endpoint:'https://elsewhere.invalid'},{...base,provider:'other'},{...base,provider:'gemini',model:'../escape'},{...base,provider:'openai',maxTokens:0}])await assert.rejects(adapter.generate(args,{apiKey:'fixture-key'}));
 assert.equal(calls.length,0,'invalid routes never dispatch');
});
test('tool envelopes are refused across every provider including a later candidate rather than discarded',async()=>{
 const cases=[['openai',{...openai,choices:[...openai.choices,{finish_reason:'tool_calls',message:{tool_calls:[{id:'tool'}]}}]}],['anthropic',{...anthropic,content:[...anthropic.content,{type:'server_tool_use',name:'web_search'}]}],['gemini',{...gemini,candidates:[...gemini.candidates,{content:{parts:[{functionCall:{name:'shell'}}]}}]}],['gemini',{...gemini,candidates:[{...gemini.candidates[0],content:{parts:[{text:'Answer.'},{executableCode:{code:'run'}}]}}]}]];
 for(const [provider,payload] of cases){const {adapter}=fixture(payload);await assert.rejects(adapter.generate({...base,provider},{apiKey:'fixture-key'}),{code:'MODEL_TOOL_OUTPUT'});}
});
test('truncated, refused and malformed text envelopes fail instead of producing a successful answer',async()=>{
 const cases=[['openai',{...openai,choices:[{...openai.choices[0],finish_reason:'length'}]}],['openai',{...openai,choices:[{...openai.choices[0],message:{content:{secret:'object'}}}]}],['anthropic',{...anthropic,stop_reason:'max_tokens'}],['anthropic',{...anthropic,content:[{type:'text',text:{secret:'object'}}]}],['gemini',{...gemini,candidates:[{...gemini.candidates[0],finishReason:'MAX_TOKENS'}]}],['gemini',{...gemini,candidates:[{...gemini.candidates[0],content:{parts:[{text:{secret:'object'}}]}}]}]];
 for(const [provider,payload] of cases){const {adapter}=fixture(payload);await assert.rejects(adapter.generate({...base,provider},{apiKey:'fixture-key'}));}
});
test('deadline and caller cancellation reject with sanitized codes and never accept noncooperative late results',async()=>{
 const controller=new AbortController();controller.abort();let calls=0;const adapter=createHostedTextAdapters({fetchImpl:async()=>{calls++;await new Promise(r=>setTimeout(r,20));return new Response(JSON.stringify(openai));}});
 await assert.rejects(adapter.generate({...base,provider:'openai'},{apiKey:'fixture-key',signal:controller.signal}),{code:'ABORTED'});assert.equal(calls,0);
 await assert.rejects(adapter.generate({...base,provider:'openai',timeoutMs:5},{apiKey:'fixture-key'}),{code:'TIMEOUT'});assert.equal(calls,1);
});
test('HTTP, redirect, malformed JSON and byte failures expose no raw response or credential and never retry',async()=>{
 const cases=[[()=>new Response('fixture-key private server detail',{status:503}),'MODEL_HTTP_ERROR'],[()=>new Response('',{status:302,headers:{location:'https://elsewhere.invalid'}}),'MODEL_REDIRECT_REFUSED'],[()=>new Response('fixture-key invalid JSON'),'MODEL_PROTOCOL_ERROR'],[()=>new Response('x'.repeat(1_000_001)),'BODY_LIMIT'],[()=>{throw new Error('fixture-key network private detail');},'MODEL_NETWORK_ERROR']];
 for(const [reply,code] of cases){let calls=0;const adapter=createHostedTextAdapters({fetchImpl:async()=>{calls++;return reply();}});const thrown=await adapter.generate({...base,provider:'openai'},{apiKey:'fixture-key'}).then(()=>null,e=>e);assert.equal(thrown?.code,code);assert.ok(!thrown.message.includes('fixture-key'));assert.equal(calls,1);}
});
test('absent reported model and counters stay unknown and explicit caller effort is never provider verification',async()=>{
 const {adapter,calls}=fixture({choices:openai.choices});const result=await adapter.generate({...base,provider:'openai',reasoning:{value:'low',supportedValues:['low']}},{apiKey:'fixture-key'});assert.equal(result.receipt.actual.modelId,null);assert.equal(result.receipt.actual.effort,null);assert.equal(result.receipt.usage.inputTokens,null);assert.equal(result.receipt.usage.totalTokens,null);assert.equal(result.receipt.capabilities.reasoningSource,'explicit-caller-contract');assert.equal(result.receipt.capabilities.reasoningVerified,false);assert.equal(calls[0].body.tools,undefined);
});
test('a stalled provider response body is cancelled at deadline rather than hanging indefinitely',async()=>{
 let cancelled=false;const adapter=createHostedTextAdapters({fetchImpl:async()=>new Response(new ReadableStream({start(c){c.enqueue(new TextEncoder().encode('{'));},cancel(){cancelled=true;}}))});
 await assert.rejects(adapter.generate({...base,provider:'openai',timeoutMs:10},{apiKey:'fixture-key'}),{code:'TIMEOUT'});await new Promise(r=>setImmediate(r));assert.equal(cancelled,true);
});
test('invalid response roles and nonboolean thought flags cannot masquerade as the plain assistant answer',async()=>{
 const cases=[['openai',{...openai,choices:[{...openai.choices[0],message:{role:'tool',content:'pretend answer'}}]}],['anthropic',{...anthropic,role:'user'}],['gemini',{...gemini,candidates:[{...gemini.candidates[0],content:{role:'user',parts:[{text:'pretend answer'}]}}]}],['gemini',{...gemini,candidates:[{...gemini.candidates[0],content:{role:'model',parts:[{text:'private reasoning',thought:'true'}]}}]}]];
 for(const [provider,payload] of cases){const {adapter}=fixture(payload);await assert.rejects(adapter.generate({...base,provider},{apiKey:'fixture-key'}));}
});
test('elapsed deadline rejects late output even before the timeout event can be delivered',async()=>{
 const adapter=createHostedTextAdapters({fetchImpl:async()=>{const until=Date.now()+15;while(Date.now()<until){}return new Response(JSON.stringify(openai));}});
 await assert.rejects(adapter.generate({...base,provider:'openai',timeoutMs:1},{apiKey:'fixture-key'}),{code:'TIMEOUT'});
});
