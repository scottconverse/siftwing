import {readLimitedBytes} from '../discovery/vendor/wagalo/http.ts';
import {z} from 'zod';

// Selected request/content blocks adapted from Wigolo text-adapters.ts.
// REST transport replaces lazy SDK imports; route selection belongs to the caller.
const counter=value=>Number.isSafeInteger(value)&&value>=0?value:null;
const reported=value=>typeof value==='string'&&value.length>0?value:null;
const failure=(code,message)=>Object.assign(new Error(message),{code});
const reasoningSchema=z.object({value:z.string().min(1).max(30),supportedValues:z.array(z.string().min(1).max(30)).min(1).max(20)}).strict();
const requestSchema=z.object({provider:z.enum(['openai','anthropic','gemini']),model:z.string().min(1).max(200).regex(/^[^\s\x00-\x1f\x7f]+$/),prompt:z.string().min(1).max(200000),maxTokens:z.number().int().min(1).max(8192),timeoutMs:z.number().int().min(1).max(300000),reasoning:reasoningSchema.optional()}).strict();
const effortVocabulary={openai:['none','minimal','low','medium','high','xhigh','max'],anthropic:['low','medium','high','xhigh','max'],gemini:['MINIMAL','LOW','MEDIUM','HIGH']};
function validated(args,apiKey){
 const parsed=requestSchema.safeParse(args);
 if(!parsed.success)throw failure('INVALID_MODEL_REQUEST','Hosted text request does not match the bounded explicit contract');
 const v=parsed.data;
 if(typeof apiKey!=='string'||!apiKey.trim()||apiKey.length>4096||/[\x00-\x20\x7f]/.test(apiKey))throw failure('AUTH_UNAVAILABLE','An explicit valid hosted API credential is required');
 if(v.provider==='gemini'&&!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(v.model))throw failure('INVALID_MODEL_REQUEST','Gemini model must be an explicit bare model identifier');
 if(v.reasoning&&(!v.reasoning.supportedValues.includes(v.reasoning.value)||!effortVocabulary[v.provider].includes(v.reasoning.value)))throw failure('UNSUPPORTED_EFFORT','Reasoning override requires explicit model contract support and a documented native value');
 return v;
}
function rejectTools(provider,payload){
 let found=false;
 if(provider==='openai')found=(payload.choices??[]).some(c=>c.message?.tool_calls?.length||c.message?.function_call||['tool_calls','function_call'].includes(c.finish_reason));
 else if(provider==='anthropic')found=(payload.content??[]).some(b=>typeof b?.type==='string'&&/tool/.test(b.type))||Object.values(payload.usage?.server_tool_use??{}).some(n=>typeof n==='number'&&n>0)||payload.stop_reason==='tool_use';
 else found=(payload.candidates??[]).some(c=>(c.content?.parts??[]).some(p=>p?.functionCall||p?.functionResponse||p?.executableCode||p?.codeExecutionResult))||counter(payload.usageMetadata?.toolUsePromptTokenCount)>0;
 if(found)throw failure('MODEL_TOOL_OUTPUT','Selected hosted service returned tool output despite the plain text contract');
}

function requestFor(args,apiKey){
 const {provider,model,prompt,maxTokens,reasoning}=args;
 const headers={'content-type':'application/json',accept:'application/json'};
 if(provider==='openai')return {url:'https://api.openai.com/v1/chat/completions',headers:{...headers,authorization:'Bearer '+apiKey},body:{model,max_completion_tokens:maxTokens,messages:[{role:'user',content:prompt}],stream:false,store:false,...(reasoning?{reasoning_effort:reasoning.value}:{})}};
 if(provider==='anthropic')return {url:'https://api.anthropic.com/v1/messages',headers:{...headers,'x-api-key':apiKey,'anthropic-version':'2023-06-01'},body:{model,max_tokens:maxTokens,messages:[{role:'user',content:prompt}],stream:false,...(reasoning?{output_config:{effort:reasoning.value}}:{})}};
 return {url:`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,headers:{...headers,'x-goog-api-key':apiKey},body:{contents:[{role:'user',parts:[{text:prompt}]}],generationConfig:{maxOutputTokens:maxTokens,candidateCount:1,responseModalities:['TEXT'],...(reasoning?{thinkingConfig:{thinkingLevel:reasoning.value}}:{})}}};
}

function parseResponse(provider,payload){
 if(!payload||typeof payload!=='object'||Array.isArray(payload)||payload.error)throw failure('MODEL_PROTOCOL_ERROR','Selected hosted service returned an invalid response envelope');
 // Validate outer arrays before scanning all candidates, including nonselected ones.
 if(provider==='openai'&&!Array.isArray(payload.choices)||provider==='anthropic'&&!Array.isArray(payload.content)||provider==='gemini'&&!Array.isArray(payload.candidates))throw failure('MODEL_PROTOCOL_ERROR','Selected hosted service returned an invalid content envelope');
 rejectTools(provider,payload);
 const usage={inputTokens:null,outputTokens:null,cacheReadTokens:null,cacheWriteTokens:null,reasoningTokens:null,totalTokens:null};
 let text,modelId,responseId,finishReason;
 if(provider==='openai'){
  if(payload.choices.length!==1)throw failure('MODEL_PROTOCOL_ERROR','Expected one hosted text choice');
  const choice=payload.choices[0];
  if(choice.message?.role!==undefined&&choice.message.role!=='assistant')throw failure('MODEL_PROTOCOL_ERROR','Selected hosted service returned an invalid assistant role');
  if(choice.message?.refusal)throw failure('MODEL_REFUSAL','Selected hosted service declined the request');
  if(choice.finish_reason!=='stop')throw failure('MODEL_INCOMPLETE_RESPONSE','Selected hosted service did not complete the plain text response');
  text=payload.choices?.[0]?.message?.content;modelId=reported(payload.model);responseId=reported(payload.id);finishReason=reported(payload.choices?.[0]?.finish_reason);
  Object.assign(usage,{inputTokens:counter(payload.usage?.prompt_tokens),outputTokens:counter(payload.usage?.completion_tokens),cacheReadTokens:counter(payload.usage?.prompt_tokens_details?.cached_tokens),reasoningTokens:counter(payload.usage?.completion_tokens_details?.reasoning_tokens),totalTokens:counter(payload.usage?.total_tokens)});
 }else if(provider==='anthropic'){
  if(payload.role!==undefined&&payload.role!=='assistant')throw failure('MODEL_PROTOCOL_ERROR','Selected hosted service returned an invalid assistant role');
  if(!['end_turn','stop_sequence'].includes(payload.stop_reason))throw failure('MODEL_INCOMPLETE_RESPONSE','Selected hosted service did not complete the plain text response');
  if(payload.content.some(b=>!b||!['text','thinking','redacted_thinking'].includes(b.type)||b.type==='text'&&typeof b.text!=='string'))throw failure('MODEL_PROTOCOL_ERROR','Selected hosted service returned invalid plain text blocks');
  text=(payload.content??[]).filter(b=>b.type==='text').map(b=>b.text).join('');modelId=reported(payload.model);responseId=reported(payload.id);finishReason=reported(payload.stop_reason);
  Object.assign(usage,{inputTokens:counter(payload.usage?.input_tokens),outputTokens:counter(payload.usage?.output_tokens),cacheReadTokens:counter(payload.usage?.cache_read_input_tokens),cacheWriteTokens:counter(payload.usage?.cache_creation_input_tokens),reasoningTokens:counter(payload.usage?.output_tokens_details?.thinking_tokens)});
 }else{
  if(payload.candidates.length!==1||!Array.isArray(payload.candidates[0]?.content?.parts))throw failure('MODEL_PROTOCOL_ERROR','Expected one hosted text candidate');
  if(payload.candidates[0].content.role!==undefined&&payload.candidates[0].content.role!=='model')throw failure('MODEL_PROTOCOL_ERROR','Selected hosted service returned an invalid assistant role');
  if(payload.candidates[0].finishReason!=='STOP')throw failure('MODEL_INCOMPLETE_RESPONSE','Selected hosted service did not complete the plain text response');
  if(payload.candidates[0].content.parts.some(p=>!p||typeof p.text!=='string'||p.thought!==undefined&&typeof p.thought!=='boolean'||Object.keys(p).some(k=>!['text','thought','thoughtSignature'].includes(k))))throw failure('MODEL_PROTOCOL_ERROR','Selected hosted service returned invalid plain text parts');
  text=(payload.candidates?.[0]?.content?.parts??[]).filter(p=>p.thought!==true).map(p=>p.text??'').join('');modelId=reported(payload.modelVersion);responseId=reported(payload.responseId);finishReason=reported(payload.candidates?.[0]?.finishReason);
  Object.assign(usage,{inputTokens:counter(payload.usageMetadata?.promptTokenCount),outputTokens:counter(payload.usageMetadata?.candidatesTokenCount),cacheReadTokens:counter(payload.usageMetadata?.cachedContentTokenCount),reasoningTokens:counter(payload.usageMetadata?.thoughtsTokenCount),totalTokens:counter(payload.usageMetadata?.totalTokenCount)});
 }
 if(typeof text!=='string'||text.trim().length===0)throw failure('MODEL_PROTOCOL_ERROR','Selected hosted model returned no nonempty plain text');
 return {text,actual:{modelId,instanceId:null,effort:null,contextLength:null},usage,responseId,finishReason};
}

// Reuse the same bounded plain-text response contract for an explicit gateway.
// Request authentication and gateway origin validation remain broker-owned.
export function parseOpenAITextResponse(payload){return parseResponse('openai',payload);}

export function createHostedTextAdapters({fetchImpl=fetch}={}){
 return {async generate(args,{apiKey,signal}={}){
  args=validated(args,apiKey);
  const started=Date.now(),createdAt=new Date().toISOString(),request=requestFor(args,apiKey);
  const scoped=AbortSignal.any([AbortSignal.timeout(args.timeoutMs),...(signal?[signal]:[])]);
  const expires=performance.now()+args.timeoutMs;
  function checkDeadline(){if(signal?.aborted)throw failure('ABORTED','Hosted model operation cancelled');if(scoped.aborted||performance.now()>=expires)throw failure('TIMEOUT','Hosted model operation timed out');}
  let payload;
  try{
   checkDeadline();
   let response;try{response=await fetchImpl(request.url,{method:'POST',headers:request.headers,body:JSON.stringify(request.body),signal:scoped,redirect:'error'});}catch{checkDeadline();throw failure('MODEL_NETWORK_ERROR','Selected hosted model request failed without retry');}
   try{checkDeadline();}catch(e){await response.body?.cancel();throw e;}
   if(response.redirected||response.status>=300&&response.status<400){await response.body?.cancel();throw failure('MODEL_REDIRECT_REFUSED','Hosted model redirects are refused');}
   if(!response.ok){await response.body?.cancel();throw failure('MODEL_HTTP_ERROR',`Selected hosted model returned HTTP ${response.status}`);}
   const body=response.body?.pipeThrough(new TransformStream(),{signal:scoped});
   const bytes=await readLimitedBytes({body} as Response,1_000_000);checkDeadline();
   try{payload=JSON.parse(bytes.toString('utf8'));}catch{throw failure('MODEL_PROTOCOL_ERROR','Selected hosted service returned invalid JSON');}
  }catch(e){checkDeadline();if(e?.code==='BODY_LIMIT')throw failure('BODY_LIMIT','Hosted model response exceeded the byte limit');if(typeof e?.code==='string'&&e.code.startsWith('MODEL_'))throw e;throw failure('MODEL_PROTOCOL_ERROR','Selected hosted service returned an invalid bounded response');}
  let parsed;try{parsed=parseResponse(args.provider,payload);}catch(e){if(typeof e?.code==='string'&&e.code.startsWith('MODEL_'))throw e;throw failure('MODEL_PROTOCOL_ERROR','Selected hosted service returned an invalid response envelope');}
  const {text,...attributes}=parsed;checkDeadline();
  return {text,receipt:{provider:args.provider,requested:{modelId:args.model,effort:args.reasoning?.value??null,maxTokens:args.maxTokens,timeoutMs:args.timeoutMs},...attributes,capabilities:{nativeTools:false,reasoningSource:args.reasoning?'explicit-caller-contract':null,reasoningVerified:false},createdAt,finishedAt:new Date().toISOString(),durationMs:Date.now()-started}};
 }};
}
