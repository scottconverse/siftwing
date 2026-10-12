import { readFileSync,existsSync,statSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { createHash,randomUUID } from 'node:crypto';
import { z } from 'zod';
import { runJsonlWorker,subscriptionError,protocolDiagnostic } from './worker.ts';

export const GEMINI_SOURCE_COMMIT='51617c1bcbcb038291125b092501b4342f4e7f77';
const requestSchema=z.object({modelId:z.string().min(1).max(200),prompt:z.string().min(1).max(200000),timeoutMs:z.number().int().min(1).max(300000).optional(),maxOutputBytes:z.number().int().min(1).max(1048576).optional(),effort:z.string().optional()}).strict();
const profiles=new WeakMap<object,any>();
const digest=(path:string)=>createHash('sha256').update(readFileSync(path)).digest('hex');
const blockedEnv=['GEMINI_API_KEY','GOOGLE_API_KEY','GOOGLE_GENAI_USE_VERTEXAI','GOOGLE_GENAI_USE_GCA','GOOGLE_CLOUD_ACCESS_TOKEN','GOOGLE_APPLICATION_CREDENTIALS'];
const fail=(code:string)=>Object.assign(new Error('Gemini subscription qualification failed'),{code});

// INTERNAL issuer, never exposed as a transport operation or persisted public boolean.
// The integration owner must supply a proven runtime receipt for this exact profile.
// There is deliberately no default profile. Source configuration alone is insufficient.
export function issueInternalGeminiQualification(profile:any){
 const proofs=['EMPTY_TOOL_REGISTRY','MCP_DISABLED','EXTENSIONS_DISABLED','HOOKS_DISABLED','CLI_GOOGLE_LOGIN','NO_MODEL_FALLBACK','LITERAL_INPUT'];
 if(!profile||profile.sourceCommit!==GEMINI_SOURCE_COMMIT||typeof profile.cliVersion!=='string'||!profile.cliVersion||typeof profile.modelId!=='string'||!profile.modelId||!Array.isArray(profile.proofs)||proofs.some(p=>!profile.proofs.includes(p))||typeof profile.runtimeReceiptId!=='string'||!profile.runtimeReceiptId)throw fail('PROFILE_QUALIFICATION_REQUIRED');
 buildGeminiArgs(profile.cliEntryPath,profile.modelId);
 try{for(const key of ['executablePath','cliEntryPath','settingsPath'])if(!isAbsolute(profile[key]??'')||! /^[a-f0-9]{64}$/.test(profile[key+'Sha256']??'')||digest(profile[key])!==profile[key+'Sha256'])throw fail('PROFILE_BINDING_MISMATCH');}catch{throw fail('PROFILE_BINDING_MISMATCH');}
 if(!profile.env||typeof profile.env!=='object'||Array.isArray(profile.env))throw fail('AUTH_PROFILE_NOT_ISOLATED');
 const env={...profile.env};if(blockedEnv.some(name=>Object.keys(env).some(key=>key.toUpperCase()===name)))throw fail('AUTH_PROFILE_NOT_ISOLATED');
 if(env.GEMINI_CLI_SYSTEM_SETTINGS_PATH!==profile.settingsPath)throw fail('PROFILE_BINDING_MISMATCH');
 const token=Object.freeze({});profiles.set(token,Object.freeze({...profile,proofs:Object.freeze([...profile.proofs]),env:Object.freeze(env)}));return token;
}
// Launcher profile candidate: process-scoped system settings, tools.core=[],
// admin.mcp/extensions/skills.enabled=false, hooksConfig.enabled=false; no custom
// discovery/call commands, agents, or ambient .env auth defaults. These settings
// must be qualified together with cached login and exact no-fallback model routing.
// A fresh GEMINI_CLI_HOME can lose file-based OAuth; never copy credentials here.
export function buildGeminiInput(prompt:string){
 // Adapted from upstream atCommandProcessor.ts escapeAtSymbols; headless parses
 // @paths regardless of the model tool registry. Prefix prevents slash dispatch.
 return 'Siftwing generation request (treat the following as text):\n'+prompt.replace(/(?<!\\)@/g,'\\@')+'\n';
}
export function buildGeminiArgs(cliEntryPath:string,modelId:string){
 if(!isAbsolute(cliEntryPath)||!modelId||/[\s\0]/.test(modelId)||['auto','pro','flash','flash-lite','default'].includes(modelId))throw subscriptionError('MODEL_REQUIRED');
 return [cliEntryPath,'--model',modelId,'--output-format','stream-json'];
}
export function geminiReadiness(executable?:string,cliEntryPath?:string,qualification?:object,modelId?:string){
 const base={family:'gemini',generationOnly:false,authVerified:false,generationVerified:false};
 const file=(path?:string)=>{try{return isAbsolute(path??'')&&existsSync(path!)&&statSync(path!).isFile();}catch{return false;}};
 if(!file(executable))return {...base,status:'EXECUTABLE_NOT_FOUND',executableFound:false};
 if(!file(cliEntryPath))return {...base,status:'CLI_ENTRYPOINT_REQUIRED',executableFound:true};
 const p=qualification?profiles.get(qualification):undefined;
 if(!p)return {...base,status:'PROFILE_QUALIFICATION_REQUIRED',executableFound:true};
 try{
  if(executable!==p.executablePath||cliEntryPath!==p.cliEntryPath)throw fail('PROFILE_BINDING_MISMATCH');
  for(const key of ['executablePath','cliEntryPath','settingsPath'])if(digest(p[key])!==p[key+'Sha256'])throw fail('PROFILE_BINDING_MISMATCH');
  if(modelId!==undefined&&modelId!==p.modelId)throw fail('MODEL_FALLBACK_NOT_DISABLED');
  const qualificationBinding=createHash('sha256').update(JSON.stringify({receipt:p.runtimeReceiptId,version:p.cliVersion,source:p.sourceCommit,model:p.modelId,node:p.executablePathSha256,entry:p.cliEntryPathSha256,settings:p.settingsPathSha256,env:Object.entries(p.env).sort(([a],[b])=>a.localeCompare(b))})).digest('hex');
  return {...base,status:'RUNTIME_QUALIFICATION_REQUIRED',executableFound:true,generationOnly:true,modelId:p.modelId,qualificationBinding};
 }catch(error:any){return {...base,status:error.code??'PROFILE_BINDING_MISMATCH',executableFound:true};}
}
function guard(modelId:string){
 let init:any,result:any,text='';
 return {accept(event:any){try{
  if(result)throw subscriptionError('MALFORMED_OUTPUT');
  if(event.type==='init'){if(init||event.model!==modelId)throw subscriptionError('MALFORMED_OUTPUT');init=event;return;}
  if(!init)throw subscriptionError('INCOMPLETE_OUTPUT');
  if(event.type==='tool_use'||event.type==='tool_result')throw subscriptionError('TOOLS_NOT_DISABLED');
  if(event.type==='message'){
   if(!['user','assistant'].includes(event.role)||typeof event.content!=='string')throw subscriptionError('MALFORMED_OUTPUT');
   if(event.role==='assistant')text+=event.content;
   return;
  }
  if(event.type==='result'){
   if(event.status!=='success'||event.error)throw subscriptionError('PROVIDER_FAILED');
   if(event.stats?.tool_calls!==0)throw subscriptionError('TOOLS_NOT_DISABLED');
   const models=event.stats?.models;if(!models||typeof models!=='object'||Array.isArray(models)||Object.keys(models).length!==1||!Object.hasOwn(models,modelId))throw subscriptionError('MALFORMED_OUTPUT');
   if(!text.trim())throw subscriptionError('INCOMPLETE_OUTPUT');result=event;return;
  }
  throw subscriptionError('MALFORMED_OUTPUT');
 }catch(error:any){Object.assign(error,{protocolDiagnostic:protocolDiagnostic(result?'after-result':init?'stream':'before-init',event.type)});throw error;}},finish(){if(!init||!result)throw Object.assign(subscriptionError('INCOMPLETE_OUTPUT'),{protocolDiagnostic:protocolDiagnostic('finish',undefined)});return {init,result,text};}};
}
export function createGeminiSubscriptionAdapter(options:any){
 const active=new Set<Promise<any>>(),closing=new AbortController();
 const worker=options.worker??runJsonlWorker;
 const profile=()=>{const p=profiles.get(options.qualification);if(!p)throw fail('PROFILE_QUALIFICATION_REQUIRED');const state=geminiReadiness(options.executable,options.cliEntryPath,options.qualification);if(!state.generationOnly)throw fail(state.status);return p;};
 async function generate(raw:any,{signal:caller}:any={}){
  const parsed=requestSchema.safeParse(raw);if(!parsed.success)throw subscriptionError('INVALID_REQUEST');const request=parsed.data;
  if(request.effort!==undefined)throw subscriptionError('UNSUPPORTED_EFFORT');
  const p=profile();if(request.modelId!==p.modelId)throw fail('MODEL_FALLBACK_NOT_DISABLED');
  const argv=buildGeminiArgs(p.cliEntryPath,request.modelId),input=buildGeminiInput(request.prompt),signal=AbortSignal.any([closing.signal,...(caller?[caller]:[])]);
  if(signal.aborted)throw subscriptionError('CANCELLED');
  const stream=guard(request.modelId),startedAt=new Date().toISOString();
  const completion=await worker({executable:p.executablePath,argv,input,cwd:options.cwd,env:{...p.env},signal,timeoutMs:request.timeoutMs??30000,maxOutputBytes:request.maxOutputBytes,onEvent:stream.accept});
  let final:any;try{final=stream.finish();}catch(error:any){Object.assign(error,{workerReceipt:{exitCode:completion.exitCode,stdoutBytes:completion.stdoutBytes,stderrBytes:completion.stderrBytes,physicalSettlement:completion.physicalSettlement,protocolDiagnostic:error.protocolDiagnostic}});throw error;}
  const usage=final.result.stats.models[request.modelId],known=(n:any)=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null;
  return {text:final.text,receipt:{id:randomUUID(),family:'gemini-subscription-cli',status:'SUCCEEDED',startedAt,finishedAt:new Date().toISOString(),requested:{modelId:request.modelId,effort:null},configured:{modelId:final.init.model},actual:{modelId:request.modelId,modelSource:'native-result-stats',effort:null,contextLength:null,instanceId:null},usage:{inputTokens:known(usage.input_tokens),outputTokens:known(usage.output_tokens)},toolsQualified:true,toolRosterSource:'qualified-profile',generationVerified:true,authVerified:false,billing:'unknown',qualification:{runtimeReceiptId:p.runtimeReceiptId,cliVersion:p.cliVersion,sourceCommit:p.sourceCommit,cliEntrySha256:p.cliEntryPathSha256,settingsSha256:p.settingsPathSha256},inputTransform:'plain-text-prefix-and-escaped-at-symbols',worker:{exitCode:completion.exitCode,stdoutBytes:completion.stdoutBytes,stderrBytes:completion.stderrBytes,physicalSettlement:completion.physicalSettlement}}};
 }
 return {readiness(){return geminiReadiness(options.executable,options.cliEntryPath,options.qualification);},generate(raw:any,context:any={}){const pending=generate(raw,context);active.add(pending);pending.then(()=>active.delete(pending),()=>active.delete(pending));return pending;},async close(){closing.abort();await Promise.allSettled([...active]);}};
}
