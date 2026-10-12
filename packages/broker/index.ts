import {randomUUID} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {z} from 'zod';
import {readLimitedBytes} from '../discovery/vendor/wagalo/http.ts';
import {createInferenceScheduler,probeHardware,resolveHardwareProfile,preflightModelLoad,preflightGpuOperation} from '../hardware/index.ts';
import {invokeText} from './text-adapter.ts';

const connectionSchema=z.object({family:z.enum(['ollama','lmstudio']),endpoint:z.string().url(),label:z.string().min(1).max(200),secretRef:z.string().min(1).max(200).optional(),gpuId:z.string().min(1).max(100).optional()}).strict();
const num=value=>typeof value==='number'&&Number.isFinite(value)&&value>=0?value:null;
const error=(code,message)=>Object.assign(new Error(message),{code});
const routeSchema=z.object({connectionId:z.string().min(1),modelId:z.string().min(1),instanceId:z.string().min(1).optional(),effort:z.union([z.string(),z.boolean()]).optional(),requireResidency:z.enum(['atomic','preflight-only']).optional()}).strict();
const generationSchema=z.object({routeId:z.string().min(1),prompt:z.string().min(1).max(200000),maxTokens:z.number().int().min(1).max(8192),timeoutMs:z.number().int().min(1).max(300000),evidenceIds:z.array(z.string().min(1)).max(1000).optional()}).strict();
const loadSchema=z.object({connectionId:z.string().min(1),modelId:z.string().min(1),contextLength:z.number().int().min(1).max(2000000).optional(),timeoutMs:z.number().int().min(1).max(300000).optional(),runtimeOverheadBytes:z.number().int().nonnegative().safe().optional(),kvCacheBytes:z.number().int().nonnegative().safe().optional()}).strict();
const unloadSchema=z.object({connectionId:z.string().min(1),instanceId:z.string().min(1),timeoutMs:z.number().int().min(1).max(300000).optional()}).strict();
function frozen(value){for(const item of Object.values(value))if(item&&typeof item==='object')frozen(item);return Object.freeze(value);}
function endpoint(value){const u=new URL(value);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.search||u.hash||u.pathname!=='/')throw error('INVALID_ENDPOINT','Model endpoint must be an explicit HTTP(S) server origin without credentials or a path');return u.origin;}
function local(endpoint){const host=new URL(endpoint).hostname;return ['localhost','127.0.0.1','[::1]'].includes(host);}
function effort(value,parameter){if(!Array.isArray(value?.values)||!value.values.every(v=>typeof v==='boolean'||typeof v==='string'))return null;return {parameter,values:value.values,default:value.default??null};}

export function createModelBroker({platform,fetchImpl=fetch,secretResolver=async()=>undefined,scheduler,hardwareProbe=probeHardware}={}) {
 if(!platform?.save||!platform?.get||!platform?.all)throw error('PLATFORM_REQUIRED','A shared durable platform is required');
 const coordinator=scheduler??createInferenceScheduler();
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
  if(c.secretRef){const token=await secretResolver(c.secretRef);if(!token)throw error('AUTH_UNAVAILABLE','Configured model credential is unavailable');headers.authorization='Bearer '+token;}
  const scoped=AbortSignal.any([AbortSignal.timeout(timeoutMs),...(signal?[signal]:[])]);
  try{scoped.throwIfAborted();const r=await fetchImpl(c.endpoint+path,{method:body===undefined?'GET':'POST',body:body===undefined?undefined:JSON.stringify(body),headers,signal:scoped,redirect:'error'});if(!r.ok){await r.body?.cancel();throw error('MODEL_HTTP_ERROR',`Selected model service returned HTTP ${r.status}`);}const bytes=await readLimitedBytes(r,1_000_000);scoped.throwIfAborted();return JSON.parse(bytes.toString('utf8'));}
  catch(e){if(scoped.aborted)throw error(signal?.aborted?'ABORTED':'TIMEOUT',signal?.aborted?'Model operation cancelled':'Model operation timed out');if(e?.code==='MODEL_HTTP_ERROR'||e?.code==='BODY_LIMIT')throw e;throw error('MODEL_PROTOCOL_ERROR','Selected model service did not return a valid bounded JSON response');}
 }
 function connection(id){return platform.get('modelConnection',id);}
 async function inventory(id,{signal}={}){
  const c=connection(id),checkedAt=new Date().toISOString();let models;
  if(c.family==='lmstudio'){
   const body=await request(c,'/api/v1/models',undefined,signal);if(!Array.isArray(body.models))throw error('MODEL_PROTOCOL_ERROR','LM Studio inventory has no models array');
   models=body.models.map(m=>({id:m.key,label:m.display_name??m.key,sizeBytes:num(m.size_bytes),generation:m.type==='llm',loaded:Array.isArray(m.loaded_instances)&&m.loaded_instances.length>0,maxContextLength:num(m.max_context_length),instances:(m.loaded_instances??[]).map(i=>({id:i.id,contextLength:num(i.config?.context_length),config:i.config??{},digest:null})),effort:effort(m.capabilities?.reasoning?{values:m.capabilities.reasoning.allowed_options,default:m.capabilities.reasoning.default}:null,'reasoning'),vision:typeof m.capabilities?.vision==='boolean'?m.capabilities.vision:null,capabilitiesSource:'native-inventory'}));
  }else{
   const tags=await request(c,'/api/tags',undefined,signal),ps=await request(c,'/api/ps',undefined,signal);
   if(!Array.isArray(tags.models)||!Array.isArray(ps.models))throw error('MODEL_PROTOCOL_ERROR','Ollama inventory has no models array');
   models=[];for(const m of tags.models){const id=m.name??m.model;let meta={},metadataError=null;try{meta=await request(c,'/api/show',{model:id},signal);}catch(e){if(signal?.aborted)throw e;metadataError=e.code;}
    const context=Object.entries(meta.model_info??{}).find(([k,v])=>/(?:^|\.)context_length$/.test(k)&&num(v)!==null)?.[1];
    const instances=ps.models.filter(i=>(i.name??i.model)===id).map(i=>({id:i.name??i.model,digest:i.digest??null,contextLength:num(i.context_length),expiresAt:i.expires_at??null,sizeVram:num(i.size_vram)}));
    models.push({id,label:id,sizeBytes:num(m.size),digest:m.digest??null,loaded:instances.length>0,generation:Array.isArray(meta.capabilities)?meta.capabilities.includes('completion'):null,maxContextLength:num(context),instances,effort:effort(meta.thinking,'think'),vision:Array.isArray(meta.capabilities)?meta.capabilities.includes('vision'):null,remoteModel:meta.remote_model??null,metadataError,capabilitiesSource:'api-show'});
   }
  }
  return {connectionId:id,checkedAt,models,residencyGuarantee:'preflight-only',nativeTools:false,locality:c.locality,billing:c.billing};
 }
 async function inspectLoad(args,{signal}={}){
  signal?.throwIfAborted();
  const v=loadSchema.parse(args),c=connection(v.connectionId);
  if(c.locality!=='local')return {allowed:false,decision:'unknown',reason:'Remote model-server memory must be measured on its own worker',checkedAt:new Date().toISOString(),estimatesAreMeasurements:false};
  const observation=await hardwareProbe();signal?.throwIfAborted();const hardware=resolveHardwareProfile(observation),catalog=await inventory(c.id,{signal}),model=catalog.models.find(m=>m.id===v.modelId);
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
  const c=connection(v.connectionId),catalog=await inventory(c.id,{signal}),model=catalog.models.find(m=>m.id===v.modelId);
  if(!model||model.generation!==true)throw error('MODEL_UNAVAILABLE','Selected model is unavailable for text generation');
  if(v.effort!==undefined&&!model.effort?.values.includes(v.effort))throw error('UNSUPPORTED_EFFORT','Selected model did not advertise this exact reasoning value');
  if(!model.instances.length)throw error('MODEL_NOT_RESIDENT','Selected model is not resident; load it explicitly before choosing a route');
  if(!v.instanceId&&model.instances.length!==1)throw error('INSTANCE_REQUIRED','Choose an exact loaded instance');
  const instance=model.instances.find(i=>i.id===(v.instanceId??model.instances[0].id));
  if(!instance||instance.contextLength===null)throw error('LOADED_CONTEXT_UNKNOWN','Selected loaded instance or its actual context is unavailable');
  return frozen(platform.save('modelRoute',{id:randomUUID(),connectionId:c.id,family:c.family,endpoint:c.endpoint,modelId:model.id,instanceId:instance.id,digest:instance.digest??model.digest??null,contextLength:instance.contextLength,instanceConfig:instance.config??null,effort:v.effort??null,effortParameter:model.effort?.parameter??null,effortCapabilities:model.effort,requireResidency:v.requireResidency??'preflight-only',residencyGuarantee:'preflight-only',createdAt:catalog.checkedAt}));
 }
 async function generate(args,{signal}={}){
  if(closed)throw error('BROKER_CLOSED','Model broker is closed');
  const v=generationSchema.parse(args),route=platform.get('modelRoute',v.routeId),c=connection(route.connectionId);
  const receipt={id:randomUUID(),routeId:route.id,connectionId:c.id,family:c.family,requested:{modelId:route.modelId,instanceId:route.instanceId,effort:route.effort,maxTokens:v.maxTokens,timeoutMs:v.timeoutMs,contextLength:route.contextLength},actual:{modelId:null,instanceId:null,effort:null,contextLength:null},usage:{inputTokens:null,outputTokens:null,cacheTokens:null,reasoningTokens:null},evidenceIds:v.evidenceIds??[],status:'RUNNING',createdAt:new Date().toISOString(),residencyGuarantee:route.residencyGuarantee,hardware:null,error:null};
  platform.save('modelInvocation',receipt);const started=Date.now(),controller=new AbortController();let done;const operation={controller,done:new Promise(r=>done=r)};active.add(operation);const deadline=AbortSignal.any([controller.signal,AbortSignal.timeout(v.timeoutMs),...(signal?[signal]:[])]);
  try{
   if(route.endpoint!==c.endpoint||route.family!==c.family)throw error('ROUTE_CHANGED','Frozen connection route changed; choose a new route');
   const queued=await coordinator.run({gpuId:c.gpuId??(c.locality==='local'?'local-gpu':c.endpoint),modelId:route.modelId,operation:'inference',signal:deadline,timeoutMs:v.timeoutMs},async({signal:workSignal})=>{
    receipt.startedAt=new Date().toISOString();const catalog=await inventory(c.id,{signal:workSignal}),model=catalog.models.find(m=>m.id===route.modelId),instance=model?.instances.find(i=>i.id===route.instanceId);
    if(!instance||instance.contextLength!==route.contextLength||(route.digest!==null&&(instance.digest??model.digest)!==route.digest)||!isDeepStrictEqual(instance.config??null,route.instanceConfig))throw error('RESIDENT_CHANGED','Selected resident instance changed or disappeared; choose a new route');
    if(route.effort!==null&&!model.effort?.values.includes(route.effort))throw error('UNSUPPORTED_EFFORT','Selected reasoning capability changed; choose a new route');
    const {text,payload}=await invokeText({connection:c,route,prompt:v.prompt,maxTokens:v.maxTokens,request,signal:workSignal,timeoutMs:v.timeoutMs});workSignal.throwIfAborted();
    receipt.actual={modelId:c.family==='ollama'?payload.model??null:null,instanceId:c.family==='lmstudio'?payload.model_instance_id??null:null,effort:null,contextLength:null};
    if(c.family==='lmstudio'&&payload.model_instance_id!==route.instanceId||c.family==='ollama'&&payload.model!==route.modelId)throw error('MODEL_ROUTE_MISMATCH','Provider reported a different model or loaded instance');
    if(c.family==='lmstudio'&&payload.stats?.model_load_time_seconds!==undefined)throw error('RESIDENCY_CHANGED_DURING_GENERATION','Provider reports this invocation loaded a model despite residency preflight');
    receipt.usage=c.family==='lmstudio'?{inputTokens:num(payload.stats?.input_tokens),outputTokens:num(payload.stats?.total_output_tokens),reasoningTokens:num(payload.stats?.reasoning_output_tokens),cacheTokens:null}:{inputTokens:num(payload.prompt_eval_count),outputTokens:num(payload.eval_count),reasoningTokens:null,cacheTokens:num(payload.prompt_eval_cached_count)};
    receipt.providerMetrics=c.family==='lmstudio'?{tokensPerSecond:num(payload.stats?.tokens_per_second),timeToFirstTokenSeconds:num(payload.stats?.time_to_first_token_seconds)}:{totalDurationNs:num(payload.total_duration),loadDurationNs:num(payload.load_duration)};
    return text;
   });
   deadline.throwIfAborted();receipt.hardware=queued.receipt;receipt.status='SUCCEEDED';receipt.finishedAt=new Date().toISOString();receipt.durationMs=Date.now()-started;platform.save('modelInvocation',receipt);return {text:queued.result,receipt};
  }catch(e){const cancelled=signal?.aborted||controller.signal.aborted;receipt.status=deadline.aborted?(cancelled?'ABORTED':'TIMED-OUT'):'FAILED';receipt.finishedAt=new Date().toISOString();receipt.durationMs=Date.now()-started;receipt.hardware=e.receipt??null;const cause=e.cause??e,code=deadline.aborted?(cancelled?'ABORTED':'TIMEOUT'):(cause.code??'MODEL_ERROR');receipt.error={code,message:deadline.aborted?(cancelled?'Model operation cancelled':'Model operation timed out'):cause.message};platform.save('modelInvocation',receipt);throw Object.assign(error(code,receipt.error.message),{receiptId:receipt.id});}
  finally{active.delete(operation);done();}
 }
 // These methods are explicit owner operations. Nothing in inventory, routing,
 // generation or recovery calls them. Transports must authorize their exposure.
 function residencyAction(action,args,{signal}={}){return tracked(scoped=>executeResidencyAction(action,args,{signal:scoped}),signal);}
 async function executeResidencyAction(action,args,{signal}={}){
  const v=(action==='load'?loadSchema:unloadSchema).parse(args),c=connection(v.connectionId),timeoutMs=v.timeoutMs??120000;
  const body=c.family==='lmstudio'?(action==='load'?{model:v.modelId,...(v.contextLength?{context_length:v.contextLength}:{}),echo_load_config:true}:{instance_id:v.instanceId}):(action==='load'?{model:v.modelId,prompt:'',stream:false,...(v.contextLength?{options:{num_ctx:v.contextLength}}:{})}:{model:v.instanceId,prompt:'',stream:false,keep_alive:0});
  const path=c.family==='lmstudio'?`/api/v1/models/${action}`:'/api/generate';
  let admission=null,queued;try{queued=await coordinator.run({gpuId:c.gpuId??(c.locality==='local'?'local-gpu':c.endpoint),modelId:v.modelId??v.instanceId,operation:'inference',signal,timeoutMs},async({signal:workSignal})=>{workSignal.throwIfAborted();if(action==='load'){admission=await inspectLoad(v,{signal:workSignal});if(!admission.allowed)throw Object.assign(error('MODEL_LOAD_ADMISSION_DENIED','Model load denied by fresh memory/residency preflight; inspect the admission receipt'),{admission});}return request(c,path,body,workSignal,timeoutMs);});signal.throwIfAborted();}catch(e){const cause=e.cause??e;throw Object.assign(error(cause.code??e.code??'MODEL_ERROR',cause.message),{admission:cause.admission??admission,hardware:e.receipt??null});}
  const payload=queued.result;if(c.family==='lmstudio'&&(typeof payload.instance_id!=='string'||action==='load'&&payload.status!=='loaded'))throw error('MODEL_PROTOCOL_ERROR','Model service did not confirm the requested residency operation');
  if(c.family==='ollama'&&(payload.done!==true||payload.model!==(v.modelId??v.instanceId)))throw error('MODEL_PROTOCOL_ERROR','Model service did not confirm the requested residency operation');
  return {action,connectionId:c.id,requestedModel:v.modelId??null,requestedInstance:v.instanceId??null,instanceId:payload.instance_id??payload.model,loadConfig:payload.load_config??null,admission,hardware:queued.receipt,completedAt:new Date().toISOString()};
 }
 return {
  addConnection(args){const v=connectionSchema.parse(args);const origin=endpoint(v.endpoint);return platform.save('modelConnection',{...v,id:randomUUID(),endpoint:origin,locality:local(origin)?'local':'remote',billing:'unknown',createdAt:new Date().toISOString()});},
  listConnections(){return platform.all('modelConnection');},inventory,
  freezeRoute,generate,getRoute(id){return frozen(platform.get('modelRoute',id));},getReceipt(id){return platform.get('modelInvocation',id);},listReceipts(){return platform.all('modelInvocation');},
  preflightLoad,load(args,options){return residencyAction('load',args,options);},unload(args,options){return residencyAction('unload',args,options);},
  close(){if(closing)return closing;closed=true;const pending=[...active];for(const operation of pending)operation.controller.abort(error('ABORTED','Model broker shutting down'));closing=(async()=>{await Promise.all(pending.map(o=>o.done));if(!scheduler)await coordinator.close();})();return closing;},
 };
}
