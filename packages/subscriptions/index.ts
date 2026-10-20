import { existsSync,statSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { runJsonlWorker,subscriptionError,protocolDiagnostic } from './worker.ts';
const requestSchema=z.object({modelId:z.string().min(1).max(200),prompt:z.string().min(1).max(200000),effort:z.enum(['low','medium','high','xhigh','max']).optional(),timeoutMs:z.number().int().min(1).max(300000).optional(),maxOutputBytes:z.number().int().min(1).max(1048576).optional()}).strict();
export function buildClaudeArgs(raw:any){
 const parsed=requestSchema.safeParse(raw);if(!parsed.success)throw subscriptionError('INVALID_REQUEST');const request=parsed.data;
 if(['opus','sonnet','haiku','fable','default'].includes(request.modelId)||/[\s\0]/.test(request.modelId))throw subscriptionError('MODEL_REQUIRED');
 return ['--print','--output-format','stream-json','--verbose','--model',request.modelId,'--tools','','--strict-mcp-config','--mcp-config','{"mcpServers":{}}','--disallowedTools','*','--restricted','--disable-slash-commands','--no-chrome','--no-session-persistence','--settings','{"disableAllHooks":true}',...(request.effort?['--effort',request.effort]:[])];
}
export function subscriptionReadiness(family:string,executable?:string){
 let installed=false;try{installed=typeof executable==='string'&&isAbsolute(executable)&&existsSync(executable)&&statSync(executable).isFile();}catch{}
 return {family,status:!installed?'EXECUTABLE_NOT_FOUND':family==='claude'?'RUNTIME_QUALIFICATION_REQUIRED':'TOOLS_NOT_PROVEN_DISABLED',executableFound:installed,generationOnly:false,authVerified:false,generationVerified:false};
}
function streamGuard(){
 let init:any,result:any;
 const diagnostic=(event?:any)=>protocolDiagnostic(result?'after-result':init?'stream':'before-init',event?.type,event?.subtype);
 return {accept(event:any){try{
  // SDKRateLimitEvent: @anthropic-ai/claude-agent-sdk 0.3.185 sdk.d.ts.
  // Quota updates can arrive after the final result; they never replace it.
  if(event.type==='rate_limit_event'){
   if(!init)throw subscriptionError('INCOMPLETE_OUTPUT');
   if(!event.rate_limit_info||typeof event.rate_limit_info!=='object'||Array.isArray(event.rate_limit_info)||!['allowed','allowed_warning','rejected'].includes(event.rate_limit_info.status))throw subscriptionError('MALFORMED_OUTPUT');
   return;
  }
  if(result)throw subscriptionError('MALFORMED_OUTPUT');
  if(event.type==='system'&&event.subtype==='init'){
   if(init)throw subscriptionError('MALFORMED_OUTPUT');
   if(!Array.isArray(event.tools)||event.tools.length!==0)throw subscriptionError('TOOLS_NOT_DISABLED');
   init=event;return;
  }
  if(!init)throw subscriptionError('INCOMPLETE_OUTPUT');
  // SDKThinkingTokensMessage is progress accounting, not a tool event.
  // Accept only its documented shape after the empty-tool-roster init.
  if(event.type==='system'&&event.subtype==='thinking_tokens'){
   if(Object.keys(event).some(key=>!['type','subtype','estimated_tokens','estimated_tokens_delta','uuid','session_id'].includes(key))||!Number.isFinite(event.estimated_tokens)||event.estimated_tokens<0||!Number.isFinite(event.estimated_tokens_delta)||event.estimated_tokens_delta<0)throw subscriptionError('MALFORMED_OUTPUT');
   return;
  }
  if(event.type==='assistant'){
   if(!Array.isArray(event.message?.content))throw subscriptionError('MALFORMED_OUTPUT');
   for(const part of event.message.content)if(part.type==='tool_use'||part.type==='tool_result')throw subscriptionError('TOOLS_NOT_DISABLED');else if(!['text','thinking','redacted_thinking'].includes(part.type))throw subscriptionError('MALFORMED_OUTPUT');
   return;
  }
  if(event.type==='result'){
   if(event.is_error!==false||event.subtype!=='success')throw subscriptionError('PROVIDER_FAILED');
   if(typeof event.result!=='string'||!event.result.trim())throw subscriptionError('INCOMPLETE_OUTPUT');
   result=event;return;
  }
  if(event.type==='tool_use'||event.type==='tool_result'||event.type==='user'||event.type==='system')throw subscriptionError('TOOLS_NOT_DISABLED');
  throw subscriptionError('MALFORMED_OUTPUT');
 }catch(error:any){Object.assign(error,{protocolDiagnostic:diagnostic(event)});throw error;}
 },finish(){if(!init||!result)throw Object.assign(subscriptionError('INCOMPLETE_OUTPUT'),{protocolDiagnostic:protocolDiagnostic('finish',undefined)});return {init,result};}};
}
export function createClaudeSubscriptionAdapter(options:any){
 const active=new Set<Promise<any>>(),closing=new AbortController();
 const worker=options.worker??runJsonlWorker;
 async function generate(raw:any,{signal:caller}:any={}){
  const argv=buildClaudeArgs(raw),request=requestSchema.parse(raw),signal=AbortSignal.any([closing.signal,...(caller?[caller]:[])]);
  if(signal.aborted)throw subscriptionError('CANCELLED');
  if(request.effort&&!options.qualifiedEfforts?.[request.modelId]?.includes(request.effort))throw subscriptionError('UNSUPPORTED_EFFORT');
  if(!subscriptionReadiness('claude',options.executable).executableFound)throw subscriptionError('EXECUTABLE_NOT_FOUND');
  // API-key/third-party env defaults must not silently replace CLI-owned sign-in.
  const env={...process.env};for(const name of ['ANTHROPIC_API_KEY','ANTHROPIC_AUTH_TOKEN','CLAUDE_CODE_USE_BEDROCK','CLAUDE_CODE_USE_VERTEX','CLAUDE_CODE_USE_FOUNDRY'])delete env[name];
  const guard=streamGuard(),startedAt=new Date().toISOString();
  const completion=await worker({executable:options.executable,argv,input:request.prompt+'\n',cwd:options.cwd,env,signal,timeoutMs:request.timeoutMs??30000,maxOutputBytes:request.maxOutputBytes,onEvent:guard.accept});
  let qualified:any;try{qualified=guard.finish();}catch(error:any){Object.assign(error,{workerReceipt:{exitCode:completion.exitCode,stdoutBytes:completion.stdoutBytes,stderrBytes:completion.stderrBytes,physicalSettlement:completion.physicalSettlement,protocolDiagnostic:error.protocolDiagnostic}});throw error;}
  const {init,result}=qualified;const usage=result.usage??{},known=(n:any)=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:null;
  return {text:result.result,receipt:{id:randomUUID(),family:'claude-subscription-cli',status:'SUCCEEDED',startedAt,finishedAt:new Date().toISOString(),requested:{modelId:request.modelId,effort:request.effort??null},actual:{modelId:typeof result.model==='string'?result.model:typeof init.model==='string'?init.model:null,effort:null,contextLength:null,instanceId:null},usage:{inputTokens:known(usage.input_tokens),outputTokens:known(usage.output_tokens)},toolsQualified:true,toolRosterSource:'native-init',generationVerified:true,authVerified:false,billing:'unknown',worker:{exitCode:completion.exitCode,stdoutBytes:completion.stdoutBytes,stderrBytes:completion.stderrBytes,physicalSettlement:completion.physicalSettlement}}};
 }
 return {readiness(){return subscriptionReadiness('claude',options.executable);},generate(raw:any,context:any={}){const pending=generate(raw,context);active.add(pending);pending.then(()=>active.delete(pending),()=>active.delete(pending));return pending;},async close(){closing.abort();await Promise.allSettled([...active]);}};
}
