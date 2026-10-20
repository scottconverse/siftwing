import {isDeepSeek1017Route} from './limits.ts';
import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {z} from 'zod';
import {readLimitedBytes} from '../discovery/vendor/wagalo/http.ts';
import {createInferenceScheduler,probeHardware,resolveHardwareProfile,preflightModelLoad,preflightGpuOperation} from '../hardware/index.ts';
import {invokeText} from './text-adapter.ts';
import {createHostedTextAdapters,parseOpenAITextResponse} from './hosted-adapters.ts';
import {mkdirSync,mkdtempSync,rmSync,appendFileSync} from 'node:fs';
import {join,isAbsolute} from 'node:path';
import {createClaudeSubscriptionAdapter,subscriptionReadiness,buildClaudeArgs} from '../subscriptions/index.ts';
import {createGeminiSubscriptionAdapter,geminiReadiness,buildGeminiArgs} from '../subscriptions/gemini.ts';
import {createCodexSubscriptionAdapter,codexReadiness} from '../subscriptions/codex.ts';

const hostedOrigins={openai:'https://api.openai.com',anthropic:'https://api.anthropic.com',gemini:'https://generativelanguage.googleapis.com'};
const owners=new WeakMap();
const hosted=c=>Object.hasOwn(hostedOrigins,c.family);
const subscription=c=>['claude-cli','codex-cli','gemini-cli'].includes(c.family);
const gateway=c=>c.family==='openai-compatible';
const remoteInference=c=>hosted(c)||subscription(c)||gateway(c)||c.ollamaCloud===true;
const connectionSchema=z.object({family:z.enum(['ollama','lmstudio','openai','anthropic','gemini','claude-cli','codex-cli','gemini-cli','openai-compatible']),endpoint:z.string().url().optional(),executablePath:z.string().min(1).max(2000).optional(),cliEntryPath:z.string().min(1).max(2000).optional(),label:z.string().min(1).max(200),secretRef:z.string().min(1).max(200).optional(),gpuId:z.string().min(1).max(100).optional(),queueResourceId:z.string().min(1).max(100).optional()}).strict();
const num=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:null;
const error=(code,message)=>Object.assign(new Error(message),{code});
const routeSchema=z.object({connectionId:z.string().min(1),modelId:z.string().min(1),instanceId:z.string().min(1).optional(),effort:z.union([z.string(),z.boolean()]).optional(),requireResidency:z.enum(['atomic','preflight-only']).optional()}).strict();
const generationSchema=z.object({routeId:z.string().min(1),prompt:z.string().min(1).max(200000),maxTokens:z.number().int().min(1).max(32768),timeoutMs:z.number().int().min(1).max(300000),evidenceIds:z.array(z.string().min(1)).max(1000).optional()}).strict();
const loadSchema=z.object({connectionId:z.string().min(1),modelId:z.string().min(1),contextLength:z.number().int().min(1).max(2000000).optional(),timeoutMs:z.number().int().min(1).max(300000).optional(),runtimeOverheadBytes:z.number().int().nonnegative().safe().optional(),kvCacheBytes:z.number().int().nonnegative().safe().optional()}).strict();
const unloadSchema=z.object({connectionId:z.string().min(1),instanceId:z.string().min(1),timeoutMs:z.number().int().min(1).max(300000).optional()}).strict();
function frozen(value){for(const item of Object.values(value))if(item&&typeof item==='object')frozen(item);return Object.freeze(value);}
function endpoint(value){const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw error('INVALID_ENDPOINT','Model endpoint must be an explicit HTTP(S) server origin without credentials or a path');return u.origin;}
function gatewayEndpoint(value){const u=new URL(value);if(!['/','/v1','/v1/'].includes(u.pathname))throw error('INVALID_ENDPOINT','Gateway endpoint must be its origin or /v1 base URL');u.pathname='/';return endpoint(u.toString());}
function local(endpoint){const host=new URL(endpoint).hostname;return ['localhost','127.0.0.1','[::1]'].includes(host);}
function effort(value,parameter){if(!Array.isArray(value?.values)||!value.values.every(v=>typeof v==='boolean'||typeof v==='string'))return null;return {parameter,values:value.values,default:value.default??null};}

export function createModelBroker({platform,fetchImpl=fetch,secretResolver=async()=>undefined,scheduler,hardwareProbe=probeHardware,hardwareOverrides={},subscriptionWorker,subscriptionQualifiedEfforts={},geminiQualificationResolver=()=>undefined}={}) {
 if(!platform?.save||!platform?.get||!platform?.all)throw error('PLATFORM_REQUIRED','A shared durable platform is required');
 const coordinator=scheduler??createInferenceScheduler();
 const policyOverrides=frozen(structuredClone(hardwareOverrides));
 const localHardware=c=>!remoteInference(c)&&c.locality==='local';
 async function hardwarePolicy({signal}={}){signal?.throwIfAborted();const observed=await hardwareProbe();const resolved=resolveHardwareProfile(observed,policyOverrides);return resolved;}
 const operationHardware=c=>localHardware(c)?hardwarePolicy:null;
 const hostedAdapter=createHostedTextAdapters({fetchImpl});
 const active=new Set();let closed=false,closing;
 async function tracked(work,signal){
  if(closed)throw error('BROKER_CLOSED','Model broker is closed');
  const controller=new AbortController();let done;const operation={controller,done:new Promise(r=>done=r)};active.add(operation);
  const scoped=AbortSignal.any([controller.signal,...(signal?[signal]:[])]);
  try{scoped.throwIfAborted();const result=await work(scoped);scoped.throwIfAborted();return result;}
  catch(e){if(scoped.aborted)throw Object.assign(error('ABORTED','Model operation cancelled'),{admission:e.admission??null,hardware:e.hardware??e.receipt??null});throw e;}
  finally{active.delete(operation);done();}
 }
 async function request(c,path,body,signal,timeoutMs=10000){
  signal?.throwIfAborted();const headers={'content-type':'application/json',accept:'application/json'};
  if(hosted(c)&&c.endpoint!==hostedOrigins[c.family])throw error('INVALID_ENDPOINT','Hosted models require their fixed official provider origin');
  if(c.secretRef){let token;try{token=await secretResolver(c.secretRef);}catch{throw error('AUTH_UNAVAILABLE','Configured model credential is unavailable');}if(typeof token!=='string'||!token||/[\x00-\x20\x7f]/.test(token))throw error('AUTH_UNAVAILABLE','Configured model credential is unavailable');if(c.family==='anthropic'){headers['x-api-key']=token;headers['anthropic-version']='2023-06-01';}else if(c.family==='gemini')headers['x-goog-api-key']=token;else headers.authorization='Bearer '+token;}
  const scoped=AbortSignal.any([AbortSignal.timeout(timeoutMs),...(signal?[signal]:[])]);
  try{scoped.throwIfAborted();const r=await fetchImpl(c.endpoint+path,{method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body),headers,signal:scoped,redirect:'error'});if(!r.ok){await r.body?.cancel();throw Object.assign(error('MODEL_HTTP_ERROR',`Selected model service returned HTTP ${r.status}`),{httpStatus:r.status});}const bytes=await readLimitedBytes({body:r.body?.pipeThrough(new TransformStream(),{signal:scoped})} as Response,1_000_000);scoped.throwIfAborted();return JSON.parse(bytes.toString('utf8'));}
  catch(e){if(scoped.aborted)throw error(signal?.aborted?'ABORTED':'TIMEOUT',signal?.aborted?'Model operation cancelled':'Model operation timed out');if(e?.code==='MODEL_HTTP_ERROR'||e?.code==='BODY_LIMIT')throw e;throw error('MODEL_PROTOCOL_ERROR','Selected model service did not return a valid bounded JSON response');}
 }
 function connection(id){return platform.get('modelConnection',id);}
 async function hostedInventory(c,signal){
  const checkedAt=new Date().toISOString(),models=[],seen=new Set();let next=null,pages=0;
  try{
   if(!c.secretRef)throw error('AUTH_UNAVAILABLE','Configured model credential is unavailable');
   do{
    const path=c.family==='gemini'?'/v1beta/models'+(next?'?'+new URLSearchParams({pageToken:next}):''):'/v1/models'+(next?'?'+new URLSearchParams({after_id:next}):'');
    const body=await request(c,path,undefined,signal),entries=c.family==='gemini'?body.models:body.data;
    if(!Array.isArray(entries))throw error('MODEL_PROTOCOL_ERROR','Hosted native model catalog has no model array');
    for(const item of entries){
     const id=c.family==='gemini'?item?.name:item?.id;
     if(typeof id!=='string'||!id||id.length>200||/\s|[\x00-\x1f\x7f]/.test(id)||c.family==='gemini'&&!/^models\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id))throw error('MODEL_PROTOCOL_ERROR','Hosted native model catalog contains an invalid model identifier');
     if(seen.has(id))continue;seen.add(id);
     const nativeEffort=item.capabilities?.effort;
     const values=c.family==='anthropic'&&nativeEffort?.supported===true?['low','medium','high','xhigh','max'].filter(value=>nativeEffort[value]?.supported===true):[];
     models.push({id,label:item.display_name??item.displayName??id,generation:c.family==='gemini'?(Array.isArray(item.supportedGenerationMethods)?item.supportedGenerationMethods.includes('generateContent'):null):null,loaded:null,instances:[],maxContextLength:gateway(c)?null:num(c.family==='gemini'?item.inputTokenLimit:item.max_input_tokens),maxOutputTokens:gateway(c)?null:num(c.family==='gemini'?item.outputTokenLimit:item.max_tokens),effort:values.length?{parameter:'output_config.effort',values,default:null,source:'native-model-catalog'}:null,vision:gateway(c)?null:typeof item.capabilities?.image_input?.supported==='boolean'?item.capabilities.image_input.supported:null,thinking:gateway(c)?null:typeof item.thinking==='boolean'?item.thinking:null,capabilitiesSource:gateway(c)?'gateway-model-catalog':'native-model-catalog'});
    }
    next=c.family==='gemini'?body.nextPageToken??null:c.family==='anthropic'&&body.has_more===true?body.last_id:null;
    if(next!==null&&(typeof next!=='string'||!next||next.length>2000))throw error('MODEL_PROTOCOL_ERROR','Hosted native model catalog has an invalid continuation');
    if(c.family==='anthropic'&&body.has_more===true&&!next)throw error('MODEL_PROTOCOL_ERROR','Hosted native model catalog has no continuation');
    pages++;
   }while(next&&pages<10&&models.length<2000);
   return {connectionId:c.id,checkedAt,models,kind:gateway(c)?'gateway':'hosted',residencyGuarantee:'not-applicable',nativeTools:gateway(c)?null:false,locality:gateway(c)?'unknown':'remote',billing:'unknown',source:gateway(c)?'gateway-model-catalog':'native-model-catalog',coverage:next?'partial':'complete',readiness:{status:'CATALOG_AVAILABLE',generationVerified:false},pages};
  }catch(e){if(signal?.aborted)throw e;return {connectionId:c.id,checkedAt,models:[],kind:gateway(c)?'gateway':'hosted',residencyGuarantee:'not-applicable',nativeTools:gateway(c)?null:false,locality:gateway(c)?'unknown':'remote',billing:'unknown',source:gateway(c)?'gateway-model-catalog':'native-model-catalog',coverage:'unavailable',readiness:{status:e.code==='AUTH_UNAVAILABLE'?'AUTH_UNAVAILABLE':e.httpStatus===401||e.httpStatus===403?'AUTH_REJECTED':'CATALOG_UNAVAILABLE',error:{code:e.code??'MODEL_PROTOCOL_ERROR',message:e.message,httpStatus:e.httpStatus??null},generationVerified:false}};}
 }
 async function inventory(id,{signal}={}){
  const c=connection(id),checkedAt=new Date().toISOString();let models;
  if(subscription(c))return {connectionId:id,checkedAt,models:[],kind:'subscription-cli',residencyGuarantee:'not-applicable',nativeTools:null,locality:'remote',billing:'unknown',source:'no-native-catalog-probed',coverage:'unavailable',readiness:c.family==='gemini-cli'?geminiReadiness(c.executablePath,c.cliEntryPath,geminiQualificationResolver(c)):c.family==='codex-cli'?codexReadiness(c.executablePath):subscriptionReadiness(c.family.slice(0,-4),c.executablePath),manualExactModelSelection:true,maxTokensSupported:false};
  if(hosted(c)||gateway(c))return hostedInventory(c,signal);
  if(c.family==='lmstudio'){
   const body=await request(c,'/api/v1/models',undefined,signal);if(!Array.isArray(body.models))throw error('MODEL_PROTOCOL_ERROR','LM Studio inventory has no models array');
   models=body.models.map(m=>({id:m.key,label:m.display_name??m.key,sizeBytes:num(m.size_bytes),generation:m.type==='llm',loaded:Array.isArray(m.loaded_instances)&&m.loaded_instances.length>0,maxContextLength:num(m.max_context_length),instances:(m.loaded_instances??[]).map(i=>({id:i.id,contextLength:num(i.config?.context_length),config:i.config??{},digest:null})),effort:effort(m.capabilities?.reasoning?{values:m.capabilities.reasoning.allowed_options,default:m.capabilities.reasoning.default}:null,'reasoning'),vision:typeof m.capabilities?.vision==='boolean'?m.capabilities.vision:null,capabilitiesSource:'native-inventory'}));
  }else{
   const tags=await request(c,'/api/tags',undefined,signal),ps=await request(c,'/api/ps',undefined,signal);
   if(!Array.isArray(tags.models)||!Array.isArray(ps.models))throw error('MODEL_PROTOCOL_ERROR','Ollama inventory has no models array');
   models=[];for(const m of tags.models){const id=m.name??m.model;let meta={},metadataError=null;try{meta=await request(c,'/api/show',{model:id},signal);}catch(e){if(signal?.aborted)throw e;metadataError=e.code;}
    const context=Object.entries(meta.model_info??{}).find(([k,v])=>/(?:^|\.)context_length$/.test(k)&&num(v)!==null)?.[1];
    const instances=ps.models.filter(i=>(i.name??i.model)===id).map(i=>({id:i.name??i.model,digest:i.digest??null,contextLength:num(i.context_length),expiresAt:i.expires_at??null,sizeVram:num(i.size_vram)}));
    const remoteModel=typeof m.remote_model==='string'&&m.remote_model?m.remote_model:null,remoteHost=typeof m.remote_host==='string'&&m.remote_host?m.remote_host:null;
    models.push({id,label:id,sizeBytes:num(m.size),digest:m.digest??null,loaded:instances.length>0,generation:Array.isArray(meta.capabilities)?meta.capabilities.includes('completion'):null,maxContextLength:num(context),instances,effort:effort(meta.thinking,'think'),vision:Array.isArray(meta.capabilities)?meta.capabilities.includes('vision'):null,remoteModel,remoteHost,execution:remoteModel&&remoteHost?'remote':'local',metadataError,capabilitiesSource:'api-show-and-tags'});
   }
  }
  return {connectionId:id,checkedAt,models,residencyGuarantee:'preflight-only',nativeTools:false,locality:c.locality,billing:c.billing};
 }
 async function inspectLoad(args,{signal}={}){
  signal?.throwIfAborted();
  const v=loadSchema.parse(args),c=connection(v.connectionId);
  if(remoteInference(c))throw error('RESIDENCY_NOT_APPLICABLE','Hosted or subscription model residency cannot be loaded or unloaded by this broker');
  if(c.locality!=='local')return {allowed:false,decision:'unknown',reason:'Remote model-server memory must be measured on its own worker',checkedAt:new Date().toISOString(),estimatesAreMeasurements:false};
  const observation=await hardwareProbe();signal?.throwIfAborted();const hardware=resolveHardwareProfile(observation,policyOverrides),catalog=await inventory(c.id,{signal}),model=catalog.models.find(m=>m.id===v.modelId);
  if(!model)throw error('MODEL_UNAVAILABLE','Selected downloaded model is unavailable');
  const memory=preflightModelLoad({hardwareReceipt:hardware,modelId:v.modelId,weightsBytes:model.sizeBytes,runtimeOverheadBytes:v.runtimeOverheadBytes,kvCacheBytes:v.kvCacheBytes,availableRamBytes:observation.availableRamBytes,availableVirtualBytes:observation.availableVirtualBytes});
  const residents=[];
  for(const other of platform.all('modelConnection').filter(x=>x.locality==='local'&&(x.gpuId??'local-gpu')===(c.gpuId??'local-gpu'))){const otherCatalog=other.id===c.id?catalog:await inventory(other.id,{signal});for(const item of otherCatalog.models)for(const instance of item.instances)residents.push({modelId:other.id+':'+item.id,weightsBytes:item.sizeBytes,kvCacheBytes:other.id===c.id&&item.id===model.id?v.kvCacheBytes:null,instanceId:instance.id});}
  if(residents.length>hardware.limits.maxResidentGpuModels)return {allowed:false,decision:'explicit_swap_required',reason:'Exact resident instance count exceeds the hardware residency policy',residentInstances:residents.map(({modelId,instanceId})=>({modelId,instanceId})),memory,hardware,checkedAt:new Date().toISOString(),estimatesAreMeasurements:false};
  const gpu=preflightGpuOperation({hardwareReceipt:hardware,gpuId:c.gpuId??'local-gpu',purpose:'inference',residentModels:residents,requestedModel:{modelId:c.id+':'+v.modelId,weightsBytes:model.sizeBytes,kvCacheBytes:v.kvCacheBytes}});
  return {allowed:memory.allowed&&gpu.allowed,decision:memory.allowed?gpu.decision:memory.decision,memory,gpu,checkedAt:new Date().toISOString(),estimatesAreMeasurements:false};
 }
 function preflightLoad(args,{signal}={}){return tracked(scoped=>inspectLoad(args,{signal:scoped}),signal);}
 async function freezeRoute(args,{signal}={}){
  const v=routeSchema.parse(args);if(v.requireResidency==='atomic')throw error('RESIDENCY_GUARANTEE_UNAVAILABLE','This HTTP adapter supports fresh residency preflight only; atomic resident-only generation is unavailable');
  const c=connection(v.connectionId),catalog=await inventory(c.id,{signal}),model=catalog.models.find(m=>m.id===v.modelId);let geminiBinding;
  if(subscription(c)){
   if(v.instanceId!==undefined||v.requireResidency!==undefined)throw error('RESIDENCY_NOT_APPLICABLE','Subscription routes have no operator-controlled resident instance');
   if(!catalog.readiness.executableFound)throw error('EXECUTABLE_NOT_FOUND','Subscription executable not found');
   if(c.family==='gemini-cli'){
    const ready=geminiReadiness(c.executablePath,c.cliEntryPath,geminiQualificationResolver(c),v.modelId);
    if(!ready.generationOnly)throw error(ready.status,'Gemini requires an exact qualified CLI, authentication and model profile');
    buildGeminiArgs(c.cliEntryPath,v.modelId);geminiBinding=ready.qualificationBinding;
   }else if(c.family==='codex-cli'){
    if(catalog.readiness.status!=='RUNTIME_QUALIFICATION_REQUIRED')throw error(catalog.readiness.status,'Codex executable has no qualified generation-only profile');
    if(v.modelId!==catalog.readiness.qualifiedModel)throw error('MODEL_UNQUALIFIED','This exact Codex model has no qualified native profile');
   }else{
    if(c.family!=='claude-cli')throw error('TOOLS_NOT_PROVEN_DISABLED','This subscription CLI has no qualified generation-only adapter');
    buildClaudeArgs({modelId:v.modelId,prompt:'route-validation',...(v.effort!==undefined?{effort:v.effort}:{})});
   }
   const values=c.family==='gemini-cli'?[]:c.family==='codex-cli'?['medium']:subscriptionQualifiedEfforts[v.modelId]??[];
   if(v.effort!==undefined&&!values.includes(v.effort))throw error('UNSUPPORTED_EFFORT','Exact subscription model effort is not qualified');
   return frozen(platform.save('modelRoute',{id:randomUUID(),kind:'subscription-cli',connectionId:c.id,family:c.family,executablePath:c.executablePath,...(c.family==='gemini-cli'?{cliEntryPath:c.cliEntryPath,geminiQualificationBinding:geminiBinding}:{}),queueResourceId:c.queueResourceId??null,modelId:v.modelId,modelSource:'operator-selection',actualModelVerified:false,instanceId:null,digest:null,contextLength:null,instanceConfig:null,effort:v.effort??null,effortCapabilities:{values},residencyGuarantee:'not-applicable',runtimeQualification:'required-each-invocation',createdAt:catalog.checkedAt}));
  }
  if(hosted(c)||gateway(c)){
   if(catalog.coverage==='unavailable')throw error(catalog.readiness.error.code,catalog.readiness.error.message);
   if(!model||model.generation===false)throw error('MODEL_UNAVAILABLE','Selected model is absent from the native catalog or does not support this generation method');
   if(v.instanceId!==undefined||v.requireResidency!==undefined)throw error('RESIDENCY_NOT_APPLICABLE','Hosted models have no operator-controlled resident instance');
   if(v.effort!==undefined&&!model.effort?.values.includes(v.effort))throw error('UNSUPPORTED_EFFORT','Exact hosted model effort capability is unavailable or unsupported');
   return frozen(platform.save('modelRoute',{id:randomUUID(),kind:gateway(c)?'gateway':'hosted',connectionId:c.id,family:c.family,endpoint:c.endpoint,secretRef:c.secretRef,queueResourceId:c.queueResourceId??null,modelId:model.id,instanceId:null,digest:null,contextLength:null,instanceConfig:null,effort:v.effort??null,effortParameter:model.effort?.parameter??null,effortCapabilities:model.effort,requireResidency:null,residencyGuarantee:'not-applicable',generationCapability:model.generation,createdAt:catalog.checkedAt}));
  }
  if(!model||model.generation!==true)throw error('MODEL_UNAVAILABLE','Selected model is unavailable for text generation');
  if(isDeepSeek1017Route({family:c.family,modelId:model.id})&&v.effort===undefined)v.effort='low';
  if(v.effort!==undefined&&!model.effort?.values.includes(v.effort))throw error('UNSUPPORTED_EFFORT','Selected model did not advertise this exact reasoning value');
  if(c.family==='ollama'&&model.execution==='remote'){
   if(v.instanceId!==undefined||v.requireResidency!==undefined)throw error('RESIDENCY_NOT_APPLICABLE','Ollama cloud models have no local resident instance');
   return frozen(platform.save('modelRoute',{id:randomUUID(),kind:'ollama-cloud',connectionId:c.id,family:c.family,endpoint:c.endpoint,modelId:model.id,remoteModel:model.remoteModel,remoteHost:model.remoteHost,digest:model.digest,instanceId:null,contextLength:null,advertisedContextLength:model.maxContextLength,instanceConfig:null,effort:v.effort??null,effortParameter:model.effort?.parameter??null,effortCapabilities:model.effort,requireResidency:null,residencyGuarantee:'not-applicable',locality:'remote',createdAt:catalog.checkedAt}));
  }
  if(!model.instances.length)throw error('MODEL_NOT_RESIDENT','Selected model is not resident; load it explicitly before choosing a route');
  if(!v.instanceId&&model.instances.length!==1)throw error('INSTANCE_REQUIRED','Choose an exact loaded instance');
  const instance=model.instances.find(i=>i.id===(v.instanceId??model.instances[0].id));
  if(!instance||instance.contextLength===null)throw error('LOADED_CONTEXT_UNKNOWN','Selected loaded instance or its actual context is unavailable');
  return frozen(platform.save('modelRoute',{id:randomUUID(),connectionId:c.id,family:c.family,endpoint:c.endpoint,modelId:model.id,instanceId:instance.id,digest:instance.digest??model.digest??null,contextLength:instance.contextLength,instanceConfig:instance.config??null,effort:v.effort??null,effortParameter:model.effort?.parameter??null,effortCapabilities:model.effort,requireResidency:v.requireResidency??'preflight-only',residencyGuarantee:'preflight-only',createdAt:catalog.checkedAt}));
 }
 async function generate(args,{signal}={}){
  if(closed)throw error('BROKER_CLOSED','Model broker is closed');
  const v=generationSchema.parse(args),route=platform.get('modelRoute',v.routeId),baseConnection=connection(route.connectionId),c=route.kind==='ollama-cloud'?{...baseConnection,ollamaCloud:true}:baseConnection;
  if(v.maxTokens>8192&&!isDeepSeek1017Route(route))throw error('MODEL_TOKEN_LIMIT','This route supports at most8192 requested output tokens');
  const receipt={id:randomUUID(),routeId:route.id,connectionId:c.id,family:c.family,requested:{modelId:route.modelId,instanceId:route.instanceId,effort:route.effort,maxTokens:v.maxTokens,timeoutMs:v.timeoutMs,contextLength:route.contextLength},actual:{modelId:null,instanceId:null,effort:null,contextLength:null},usage:{inputTokens:null,outputTokens:null,cacheTokens:null,reasoningTokens:null},evidenceIds:v.evidenceIds??[],status:'RUNNING',createdAt:new Date().toISOString(),residencyGuarantee:route.residencyGuarantee,hardware:null,error:null};
  platform.save('modelInvocation',receipt);const started=Date.now(),expires=performance.now()+v.timeoutMs,controller=new AbortController();let done;const operation={controller,done:new Promise(r=>done=r)};active.add(operation);const deadline=AbortSignal.any([controller.signal,AbortSignal.timeout(v.timeoutMs),...(signal?[signal]:[])]);
  function checkDeadline(){deadline.throwIfAborted();if(performance.now()>=expires)throw error('TIMEOUT','Model operation timed out');}
  if(subscription(c))receipt.limits={maxTokens:{requested:v.maxTokens,providerEnforced:false},outputBytes:{maximum:1048576,enforced:true},deadline:{timeoutMs:v.timeoutMs,physicalSettlementRequired:true}};
  const assignCoordinator=value=>{if(!localHardware(c)){receipt.coordinator=value;receipt.hardware=null;receipt.providerExecution={locality:gateway(c)?'unknown':'remote',hardware:null,gpuPathVerified:false,modelRouteMatch:'not-verified'};}else receipt.hardware=value;};
  try{
   if(route.endpoint!==c.endpoint||route.family!==c.family||(hosted(c)||gateway(c))&&(route.secretRef!==c.secretRef||route.queueResourceId!==(c.queueResourceId??null))||subscription(c)&&(route.executablePath!==c.executablePath||route.queueResourceId!==(c.queueResourceId??null)))throw error('ROUTE_CHANGED','Frozen connection route changed; choose a new route');
   const queued=await coordinator.run({gpuId:c.ollamaCloud?'ollama-cloud:'+route.remoteHost:gateway(c)?'gateway:'+(c.queueResourceId??c.endpoint):subscription(c)?'subscription:'+(c.queueResourceId??c.family):hosted(c)?'hosted:'+(c.queueResourceId??c.family):c.gpuId??(c.locality==='local'?'local-gpu':c.endpoint),modelId:route.modelId,operation:'inference',signal:deadline,timeoutMs:v.timeoutMs,hardwareReceipt:operationHardware(c)},async({signal:workSignal})=>{
    checkDeadline();
    receipt.startedAt=new Date().toISOString();const catalog=await inventory(c.id,{signal:workSignal}),model=catalog.models.find(m=>m.id===route.modelId),instance=model?.instances.find(i=>i.id===route.instanceId);
    checkDeadline();workSignal.throwIfAborted();
    if(subscription(c)){
     const geminiQualification=c.family==='gemini-cli'?geminiQualificationResolver(c):undefined;
     if(!catalog.readiness.executableFound)throw error('EXECUTABLE_NOT_FOUND','Subscription executable not found');
     if(c.family==='gemini-cli'){
      const ready=geminiReadiness(c.executablePath,c.cliEntryPath,geminiQualification,route.modelId);
      if(!ready.generationOnly)throw error(ready.status,'Gemini qualification is unavailable or changed');
      if(route.cliEntryPath!==c.cliEntryPath||route.geminiQualificationBinding!==ready.qualificationBinding)throw error('ROUTE_CHANGED','Frozen Gemini profile changed; choose a new route');
     }else if(c.family==='codex-cli'){
      if(catalog.readiness.status!=='RUNTIME_QUALIFICATION_REQUIRED'||route.modelId!==catalog.readiness.qualifiedModel)throw error('CLI_PROFILE_UNQUALIFIED','Codex executable or model qualification changed');
     }else if(c.family!=='claude-cli')throw error('TOOLS_NOT_PROVEN_DISABLED','This subscription CLI has no qualified generation-only adapter');
     const qualifiedEfforts=c.family==='codex-cli'?['medium']:subscriptionQualifiedEfforts[route.modelId]??[];
     if(route.effort!==null&&(!isDeepStrictEqual({values:qualifiedEfforts},route.effortCapabilities)||!qualifiedEfforts.includes(route.effort)))throw error('UNSUPPORTED_EFFORT','Frozen subscription effort qualification changed');
     if(typeof platform.dataDir!=='string')throw error('PLATFORM_WORKDIR_REQUIRED','Subscription worker requires shared platform storage');
     const base=join(platform.dataDir,'subscription-workers');mkdirSync(base,{recursive:true});const cwd=mkdtempSync(join(base,'invoke-'));
     const adapter=c.family==='gemini-cli'?createGeminiSubscriptionAdapter({executable:c.executablePath,cliEntryPath:c.cliEntryPath,qualification:geminiQualification,cwd,worker:subscriptionWorker}):c.family==='codex-cli'?createCodexSubscriptionAdapter({executable:c.executablePath,cwd,worker:subscriptionWorker,onSpawn:pid=>appendFileSync(join(base,'processes.jsonl'),JSON.stringify({pid,role:'codex-subscription',routeId:route.id,startedAt:new Date().toISOString(),cwd})+'\n')}):createClaudeSubscriptionAdapter({executable:c.executablePath,cwd,worker:subscriptionWorker,qualifiedEfforts:subscriptionQualifiedEfforts});
     try{const result=await adapter.generate({modelId:route.modelId,prompt:v.prompt,timeoutMs:Math.max(1,Math.ceil(expires-performance.now())),...(route.effort!==null?{effort:route.effort}:{})},{signal:workSignal});checkDeadline();workSignal.throwIfAborted();receipt.actual=result.receipt.actual;receipt.usage={...receipt.usage,...result.receipt.usage};receipt.worker=result.receipt.worker;if(result.receipt.configured)receipt.configured=result.receipt.configured;if(result.receipt.qualification)receipt.qualification=result.receipt.qualification;receipt.capabilities={nativeTools:false,toolsQualified:result.receipt.toolsQualified,generationVerified:true,authVerified:result.receipt.authVerified===true,modelSource:'operator-selection',reasoningVerified:false};return result.text;}finally{await adapter.close();rmSync(cwd,{recursive:true});}
    }
    if(gateway(c)){
     if(catalog.coverage==='unavailable')throw error(catalog.readiness.error.code,catalog.readiness.error.message);
     if(!model)throw error('MODEL_UNAVAILABLE','Selected gateway alias is absent from the fresh authenticated catalog');
     if(route.effort!==null)throw error('UNSUPPORTED_EFFORT','Gateway upstream reasoning capability is unknown');
     const payload=await request(c,'/v1/chat/completions',{model:route.modelId,messages:[{role:'user',content:v.prompt}],max_tokens:v.maxTokens,stream:false,store:false},workSignal,Math.max(1,Math.ceil(expires-performance.now())));
     const result=parseOpenAITextResponse(payload);receipt.actual=result.actual;receipt.usage=result.usage;receipt.providerMetrics={responseId:result.responseId,finishReason:result.finishReason};receipt.capabilities={nativeTools:null,toolOutputRejected:true,reasoningVerified:false,generationVerified:true,upstreamCapabilitiesVerified:false};return result.text;
    }
    if(hosted(c)){
     if(catalog.coverage==='unavailable')throw error(catalog.readiness.error.code,catalog.readiness.error.message);
     if(!model||model.generation===false)throw error('MODEL_UNAVAILABLE','Selected hosted model is absent from the fresh native catalog');
     if(route.effort!==null&&(!isDeepStrictEqual(model.effort,route.effortCapabilities)||!model.effort?.values.includes(route.effort)))throw error('UNSUPPORTED_EFFORT','Frozen native hosted model effort capability changed');
     let token;try{token=await secretResolver(c.secretRef);}catch{throw error('AUTH_UNAVAILABLE','Configured model credential is unavailable');}checkDeadline();workSignal.throwIfAborted();
     const result=await hostedAdapter.generate({provider:c.family,model:c.family==='gemini'?route.modelId.slice('models/'.length):route.modelId,prompt:v.prompt,maxTokens:v.maxTokens,timeoutMs:Math.max(1,Math.ceil(expires-performance.now())),...(route.effort!==null?{reasoning:{value:route.effort,supportedValues:model.effort.values}}:{})},{apiKey:token,signal:workSignal});
     checkDeadline();workSignal.throwIfAborted();receipt.actual=result.receipt.actual;receipt.usage=result.receipt.usage;receipt.providerMetrics={responseId:result.receipt.responseId,finishReason:result.receipt.finishReason};receipt.capabilities={nativeTools:false,reasoningSource:route.effort!==null?'native-model-catalog':null,reasoningVerified:route.effort!==null,checkedAt:catalog.checkedAt,generationVerified:true};return result.text;
    }
    if(c.ollamaCloud){
     if(!model||model.execution!=='remote'||model.remoteModel!==route.remoteModel||model.remoteHost!==route.remoteHost||model.digest!==route.digest)throw error('ROUTE_CHANGED','Ollama cloud model mapping changed; choose a new route');
    }else if(model?.execution==='remote'||!instance||instance.contextLength!==route.contextLength||(route.digest!==null&&(instance.digest??model.digest)!==route.digest)||!isDeepStrictEqual(instance.config??null,route.instanceConfig))throw error('RESIDENT_CHANGED','Selected resident instance changed or disappeared; choose a new route');
    if(route.effort!==null&&!model.effort?.values.includes(route.effort))throw error('UNSUPPORTED_EFFORT','Selected reasoning capability changed; choose a new route');
    const {text,payload}=await invokeText({connection:c,route,prompt:v.prompt,maxTokens:v.maxTokens,request,signal:workSignal,timeoutMs:v.timeoutMs});workSignal.throwIfAborted();
    receipt.actual={modelId:c.family==='ollama'?payload.model??null:null,instanceId:c.family==='lmstudio'?payload.model_instance_id??null:null,effort:null,contextLength:null};
    if(c.family==='lmstudio'&&payload.model_instance_id!==route.instanceId||c.family==='ollama'&&payload.model!==route.modelId&&!(c.ollamaCloud&&payload.model===route.remoteModel))throw error('MODEL_ROUTE_MISMATCH','Provider reported a different model or loaded instance');
    if(c.family==='lmstudio'&&payload.stats?.model_load_time_seconds!==undefined)throw error('RESIDENCY_CHANGED_DURING_GENERATION','Provider reports this invocation loaded a model despite residency preflight');
    receipt.usage=c.family==='lmstudio'?{inputTokens:num(payload.stats?.input_tokens),outputTokens:num(payload.stats?.total_output_tokens),reasoningTokens:num(payload.stats?.reasoning_output_tokens),cacheTokens:null}:{inputTokens:num(payload.prompt_eval_count),outputTokens:num(payload.eval_count),reasoningTokens:null,cacheTokens:num(payload.prompt_eval_cached_count)};
    receipt.providerMetrics=c.family==='lmstudio'?{tokensPerSecond:num(payload.stats?.tokens_per_second),timeToFirstTokenSeconds:num(payload.stats?.time_to_first_token_seconds)}:{totalDurationNs:num(payload.total_duration),loadDurationNs:num(payload.load_duration)};
    return text;
   });
   checkDeadline();assignCoordinator(queued.receipt);receipt.status='SUCCEEDED';receipt.finishedAt=new Date().toISOString();receipt.durationMs=Date.now()-started;platform.save('modelInvocation',receipt);return {text:queued.result,receipt};
  }catch(e){const cancelled=signal?.aborted||controller.signal.aborted,cause=e.cause??e,timedOut=!cancelled&&(deadline.aborted||performance.now()>=expires||cause.code==='TIMEOUT');receipt.status=cancelled?'ABORTED':timedOut?'TIMED-OUT':'FAILED';receipt.finishedAt=new Date().toISOString();receipt.durationMs=Date.now()-started;assignCoordinator(e.receipt??null);const code=cancelled?'ABORTED':timedOut?'TIMEOUT':(cause.code??'MODEL_ERROR');if(cause.providerMetrics)receipt.providerMetrics=cause.providerMetrics;if(subscription(c))receipt.worker=cause.workerReceipt??receipt.worker??null;receipt.error={code,message:cancelled?'Model operation cancelled':timedOut?'Model operation timed out':cause.message};platform.save('modelInvocation',receipt);throw Object.assign(error(code,receipt.error.message),{receiptId:receipt.id});}
  finally{active.delete(operation);done();}
 }
 // These methods are explicit owner operations. Nothing in inventory, routing,
 // generation or recovery calls them. Transports must authorize their exposure.
 function residencyAction(action,args,{signal}={}){return tracked(scoped=>executeResidencyAction(action,args,{signal:scoped}),signal);}
 async function executeResidencyAction(action,args,{signal}={}){
  const v=(action==='load'?loadSchema:unloadSchema).parse(args),c=connection(v.connectionId),timeoutMs=v.timeoutMs??120000;
  if(remoteInference(c))throw error('RESIDENCY_NOT_APPLICABLE','Hosted or subscription model residency cannot be loaded or unloaded by this broker');
  const body=c.family==='lmstudio'?(action==='load'?{model:v.modelId,...(v.contextLength?{context_length:v.contextLength}:{}),echo_load_config:true}:{instance_id:v.instanceId}):(action==='load'?{model:v.modelId,prompt:'',stream:false,...(v.contextLength?{options:{num_ctx:v.contextLength}}:{})}:{model:v.instanceId,prompt:'',stream:false,keep_alive:0});
  const path=c.family==='lmstudio'?`/api/v1/models/${action}`:'/api/generate';
  let admission=null,queued;try{queued=await coordinator.run({gpuId:c.gpuId??(c.locality==='local'?'local-gpu':c.endpoint),modelId:v.modelId??v.instanceId,operation:'inference',signal,timeoutMs,hardwareReceipt:operationHardware(c)},async({signal:workSignal})=>{workSignal.throwIfAborted();if(action==='load'){admission=await inspectLoad(v,{signal:workSignal});if(!admission.allowed)throw Object.assign(error('MODEL_LOAD_ADMISSION_DENIED','Model load denied by fresh memory/residency preflight; inspect the admission receipt'),{admission});}return request(c,path,body,workSignal,timeoutMs);});signal.throwIfAborted();}catch(e){const cause=e.cause??e;throw Object.assign(error(cause.code??e.code??'MODEL_ERROR',cause.message),{admission:cause.admission??admission,hardware:e.receipt??null});}
  const payload=queued.result;if(c.family==='lmstudio'&&(typeof payload.instance_id!=='string'||action==='load'&&payload.status!=='loaded'))throw error('MODEL_PROTOCOL_ERROR','Model service did not confirm the requested residency operation');
  if(c.family==='ollama'&&(payload.done!==true||payload.model!==(v.modelId??v.instanceId)))throw error('MODEL_PROTOCOL_ERROR','Model service did not confirm the requested residency operation');
  return {action,connectionId:c.id,requestedModel:v.modelId??null,requestedInstance:v.instanceId??null,instanceId:payload.instance_id??payload.model,loadConfig:payload.load_config??null,admission,hardware:queued.receipt,completedAt:new Date().toISOString()};
 }
 if(!owners.has(platform))for(const invocation of platform.all('modelInvocation'))if(invocation.status==='RUNNING')platform.save('modelInvocation',{...invocation,status:'FAILED',finishedAt:new Date().toISOString(),error:{code:'INTERRUPTED',message:'Service interrupted before provider completion was retained; request again explicitly'},recovery:{replayed:false,actualOutputVerified:false}});
 owners.set(platform,(owners.get(platform)??0)+1);
 return {
  addConnection(args){const v=connectionSchema.parse(args);if(v.cliEntryPath!==undefined&&(v.family!=='gemini-cli'||!isAbsolute(v.cliEntryPath)))throw error('INVALID_SUBSCRIPTION_CONNECTION','Only Gemini accepts an absolute JavaScript entrypoint');if(subscription(v)){if(!v.executablePath||!isAbsolute(v.executablePath)||v.endpoint!==undefined||v.secretRef!==undefined||v.gpuId!==undefined)throw error('INVALID_SUBSCRIPTION_CONNECTION','Subscription connection requires an explicit absolute executable, with no HTTP origin, secret reference or local GPU identity');return platform.save('modelConnection',{family:v.family,label:v.label,executablePath:v.executablePath,...(v.cliEntryPath?{cliEntryPath:v.cliEntryPath}:{}),...(v.queueResourceId?{queueResourceId:v.queueResourceId}:{}),id:randomUUID(),kind:'subscription-cli',locality:'remote',billing:'unknown',createdAt:new Date().toISOString()});}if(!v.endpoint||v.executablePath!==undefined)throw error('INVALID_CONNECTION','HTTP model connections require an origin and no CLI executable');const origin=gateway(v)?gatewayEndpoint(v.endpoint):endpoint(v.endpoint);if(gateway(v)){if(!v.secretRef||v.gpuId!==undefined)throw error('INVALID_GATEWAY_CONNECTION','Gateway requires a server-side client key reference and no inferred GPU identity');return platform.save('modelConnection',{...v,id:randomUUID(),kind:'gateway',endpoint:origin,locality:'unknown',billing:'unknown',createdAt:new Date().toISOString()});}if(hosted(v)&&(origin!==hostedOrigins[v.family]||!v.secretRef||v.gpuId!==undefined))throw error('INVALID_HOSTED_CONNECTION','Hosted connection requires its official origin, explicit secret reference and no local GPU identity');if(!hosted(v)&&v.queueResourceId!==undefined)throw error('INVALID_CONNECTION','Local model connection uses its physical GPU identity');return platform.save('modelConnection',{...v,id:randomUUID(),kind:hosted(v)?'hosted':'local',endpoint:origin,locality:hosted(v)?'remote':local(origin)?'local':'remote',billing:'unknown',createdAt:new Date().toISOString()});},
  // Internal document adapters share this exact coordinator; it is never
  // exposed as an HTTP operation or serialized model capability.
  scheduler:coordinator,
  listConnections(){return platform.all('modelConnection');},inventory,
  freezeRoute,generate,getRoute(id){return frozen(platform.get('modelRoute',id));},getReceipt(id){return platform.get('modelInvocation',id);},listReceipts(){return platform.all('modelInvocation');},
  preflightLoad,load(args,options){return residencyAction('load',args,options);},unload(args,options){return residencyAction('unload',args,options);},
  close(){if(closing)return closing;closed=true;const pending=[...active];for(const operation of pending)operation.controller.abort(error('ABORTED','Model broker shutting down'));closing=(async()=>{try{await Promise.all(pending.map(o=>o.done));if(!scheduler)await coordinator.close();}finally{const remaining=(owners.get(platform)??1)-1;if(remaining)owners.set(platform,remaining);else owners.delete(platform);}})();return closing;},
 };
}
