// Native Codex generation glue over the existing Wagalo-derived owned worker.
// No sign-in copying, API key substitution, tool permission bypass or relay.
import {readFileSync,writeFileSync,existsSync,statSync} from 'node:fs';
import {join,isAbsolute,dirname} from 'node:path';
import {homedir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash,randomUUID} from 'node:crypto';
import {createServer} from 'node:http';
import toml from '@iarna/toml';
import {runJsonlWorker,subscriptionError} from './worker.ts';
const here=dirname(fileURLToPath(import.meta.url)),pin=JSON.parse(readFileSync(join(here,'codex-profile.json'),'utf8'));
const fault=(code:string)=>Object.assign(Error('Codex subscription qualification failed'),{code});
const digest=(value:any)=>createHash('sha256').update(value).digest('hex');
function configuration(home:string){const path=join(home,'config.toml'),bytes=existsSync(path)?readFileSync(path):Buffer.alloc(0);return {sha256:digest(bytes),parsed:toml.parse(bytes.toString()) as any};}
export function codexReadiness(executable?:string){
 try{if(!isAbsolute(executable??'')||!statSync(executable!).isFile())return {executableFound:false,status:'EXECUTABLE_NOT_FOUND',generationOnly:false,generationVerified:false,authVerified:false};
  if(digest(readFileSync(executable!))!==pin.executableSha256)return {executableFound:true,status:'CLI_PROFILE_UNQUALIFIED',generationOnly:false,generationVerified:false,authVerified:false};
  return {executableFound:true,status:'RUNTIME_QUALIFICATION_REQUIRED',generationOnly:false,generationVerified:false,authVerified:false,version:pin.version,qualifiedModel:pin.qualifiedModel};
 }catch{return {executableFound:false,status:'EXECUTABLE_NOT_FOUND',generationOnly:false};}
}
export function buildCodexProfile({modelId,effort,cwd,home=process.env.CODEX_HOME??join(homedir(),'.codex')}:any){
 if(modelId!==pin.qualifiedModel)throw fault('MODEL_UNQUALIFIED');
 if(effort!==undefined&&effort!==null&&effort!==pin.qualifiedEffort)throw subscriptionError('UNSUPPORTED_EFFORT');
 const config=configuration(home),names=new Set<string>(Object.keys(config.parsed.mcp_servers??{}));
 for(const profile of Object.values(config.parsed.profiles??{}) as any[])for(const name of Object.keys(profile.mcp_servers??{}))names.add(name);
 const endpoint=config.parsed.model_providers?.openai?.base_url;
 if(endpoint&&!['https://api.openai.com/v1','https://api.openai.com/v1/'].includes(endpoint))throw fault('PROVIDER_PROFILE_UNQUALIFIED');
 const catalogPath=join(cwd,'codex-models.json'),instructionsPath=join(cwd,'codex-instructions.txt');
 writeFileSync(catalogPath,readFileSync(join(here,'codex-catalog.json')));
 writeFileSync(instructionsPath,'You return plain text in response to the user. No tools are available.');
 writeFileSync(join(cwd,'codex-git-config'),'');
 const settings:any={model:modelId,model_provider:'openai',model_catalog_json:catalogPath.replaceAll('\\','/'),model_instructions_file:instructionsPath.replaceAll('\\','/'),model_reasoning_effort:pin.qualifiedEffort,web_search:'disabled',project_doc_max_bytes:0,approval_policy:'never',sandbox_mode:'read-only',developer_instructions:'','tools.update_plan.enabled':false,'tools.experimental_request_user_input.enabled':false,'features.goals':false,'features.shell_tool':false,'features.view_image':false,'features.multi_agent':false,'features.multi_agent_v2':false,'features.apps':false,'features.plugins':false,'features.code_mode':false,'features.js_repl':false,'features.hooks':false,hooks:{}};
 for(const name of names){if(!/^[A-Za-z0-9_-]+$/.test(name))throw fault('MCP_PROFILE_UNQUALIFIED');settings['mcp_servers.'+name+'.enabled']=false;}
 settings['features.computer_use']=false;
 const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/SIFTWING_SECRET|API_KEY|AUTH_TOKEN|ACCESS_TOKEN|^CODEX_|^OPENAI_/i.test(key))) as Record<string,string>;
 Object.assign(env,{CODEX_HOME:home,GIT_CONFIG_GLOBAL:join(cwd,'codex-git-config'),GIT_CONFIG_NOSYSTEM:'1'});
 const args=(override:any={})=>Object.entries({...settings,...override}).flatMap(([key,value])=>['-c',key+'='+JSON.stringify(value)]).concat(['exec','--json','--skip-git-repo-check','--ephemeral','--cd',cwd,'-']);
 return {args,env,home,configurationSha256:config.sha256,disabledMcpCount:names.size,validate(){if(configuration(home).sha256!==config.sha256)throw fault('PROFILE_BINDING_MISMATCH');}};
}
export function codexStreamGuard(){
 let started=false,complete=false,text='';let usage:any;const ignoredLegacyKeys=new Set<string>();
 const failure=(message:any)=>{const value=typeof message==='string'?message:'';return fault(/unauthori[sz]ed|not logged in|authentication|401\b/i.test(value)?'AUTH_UNAVAILABLE':/model.*(?:not found|does not exist|not supported|unavailable|unsupported)/i.test(value)?'MODEL_UNAVAILABLE':'PROVIDER_FAILED');};
 return {accept(event:any){
  if(complete)throw subscriptionError('MALFORMED_OUTPUT');
  if(event.type==='thread.started'&&typeof event.thread_id==='string')return;
  if(!started&&event.type==='item.completed'&&event.item?.type==='error'){
   // Accept only the pinned CLI's known older host-setting notice. An ignored
   // tool-disable setting must never be treated as harmless progress.
   const message=event.item.message??'',keys=[...message.matchAll(/`([A-Za-z0-9_.-]+)` is ignored/g)].map((match:any)=>match[1]);
   if(/unrecognized configuration setting/.test(message)&&keys.length&&keys.every((key:string)=>key==='computer_use.windows.always_allowed_app_ids')){for(const key of keys)ignoredLegacyKeys.add(key);return;}
   throw subscriptionError('TOOLS_NOT_DISABLED');
  }
  if(event.type==='turn.started'&&!started){started=true;return;}
  if(event.type==='turn.failed'||event.type==='error')throw failure(event.error?.message??event.message);
  if(!started)throw subscriptionError('INCOMPLETE_OUTPUT');
  if(['item.started','item.updated','item.completed'].includes(event.type)){
   if(!['reasoning','agent_message'].includes(event.item?.type))throw subscriptionError('TOOLS_NOT_DISABLED');
   if(event.type==='item.completed'&&event.item.type==='agent_message'){if(typeof event.item.text!=='string')throw subscriptionError('MALFORMED_OUTPUT');text+=event.item.text;}
   return;
  }
  if(event.type==='turn.completed'&&text.trim()&&event.usage&&typeof event.usage==='object'){complete=true;usage=event.usage;return;}
  throw subscriptionError('MALFORMED_OUTPUT');
 },finish(){if(!complete)throw subscriptionError('INCOMPLETE_OUTPUT');return {text,usage,ignoredLegacyKeys:[...ignoredLegacyKeys]};}};
}
export function createCodexSubscriptionAdapter(options:any){
 const worker=options.worker??runJsonlWorker,active=new Set<Promise<any>>(),closing=new AbortController();
 async function generate(request:any,{signal:caller}:any={}){
  const startedAt=new Date().toISOString(),signal=AbortSignal.any([closing.signal,...(caller?[caller]:[])]),deadline=Date.now()+(request.timeoutMs??30000);
  if(typeof request.prompt!=='string'||!request.prompt.trim()||request.prompt.length>200000)throw subscriptionError('INVALID_REQUEST');
  signal.throwIfAborted();const ready=codexReadiness(options.executable);if(ready.status!=='RUNTIME_QUALIFICATION_REQUIRED')throw fault(ready.status);
  const profile=buildCodexProfile({...request,cwd:options.cwd,home:options.home});
  const invoke=(argv:string[],input:string,extra:any={})=>{profile.validate();return worker({executable:options.executable,argv,input,cwd:options.cwd,env:profile.env,signal,timeoutMs:Math.max(1,Math.min(300000,deadline-Date.now())),maxOutputBytes:request.maxOutputBytes,...extra,onSpawn:options.onSpawn});};
  // Read native sign-in status as fixed booleans only. Never retain key text.
  const auth=await invoke(['login','status'],'',{statusProbe:'codex-login'}).catch((error:any)=>{if(error.code==='WORKER_EXIT')throw fault('AUTH_UNAVAILABLE');throw error;});
  if(!auth.nativeStatus?.chatgptAccount||auth.nativeStatus?.apiKey)throw fault('OAUTH_LOGIN_REQUIRED');
  const seen:any[]=[],probePrompt='Siftwing generation-only capability probe; return plain text.';
  const server=createServer(async(req,res)=>{let bytes=0,body='';for await(const part of req){bytes+=part.length;if(bytes>1048576){res.writeHead(413).end();return;}body+=part;}try{const value=JSON.parse(body);seen.push({model:value.model,tools:value.tools,literal:JSON.stringify(value.input).includes(probePrompt)});}catch{}res.writeHead(400,{'content-type':'application/json'}).end(JSON.stringify({error:{message:'Siftwing local capability probe terminal response',type:'invalid_request_error'}}));});
  await new Promise<void>(resolve=>server.listen(0,'127.0.0.1',resolve));
  try{
   const port=(server.address() as any).port;
   await invoke(profile.args({model_provider:'siftwing-capability-probe','model_providers.siftwing-capability-probe.name':'Local text capability probe','model_providers.siftwing-capability-probe.base_url':`http://127.0.0.1:${port}/v1`,'model_providers.siftwing-capability-probe.wire_api':'responses','model_providers.siftwing-capability-probe.requires_openai_auth':false,'model_providers.siftwing-capability-probe.request_max_retries':0,'model_providers.siftwing-capability-probe.stream_max_retries':0}),probePrompt+'\n').catch((error:any)=>{if(error.code!=='WORKER_EXIT'||!error.workerReceipt?.physicalSettlement)throw error;});
  }finally{server.closeAllConnections();await new Promise<void>(resolve=>server.close(()=>resolve()));}
  if(seen.length!==1||seen[0].model!==request.modelId||!Array.isArray(seen[0].tools)||seen[0].tools.length||!seen[0].literal)throw subscriptionError('TOOLS_NOT_DISABLED');
  profile.validate();signal.throwIfAborted();const guard=codexStreamGuard(),result=await invoke(profile.args(),request.prompt+'\n',{onEvent:guard.accept});
  const admitted=guard.finish(),known=(value:any)=>Number.isFinite(value)&&value>=0?value:null;
  return {text:admitted.text,receipt:{id:randomUUID(),family:'codex-subscription-cli',status:'SUCCEEDED',startedAt,finishedAt:new Date().toISOString(),requested:{modelId:request.modelId,effort:request.effort??null},configured:{modelId:request.modelId,effort:pin.qualifiedEffort},actual:{modelId:null,modelSource:'CLI does not report a provider-returned model ID',effort:null,contextLength:null,instanceId:null},usage:{inputTokens:known(admitted.usage.input_tokens),outputTokens:known(admitted.usage.output_tokens)},toolsQualified:true,toolRosterSource:'native-outgoing-request-probe',authVerified:true,generationVerified:true,billing:'unknown',qualification:{cliVersion:pin.version,executableSha256:pin.executableSha256,configurationSha256:profile.configurationSha256,disabledMcpCount:profile.disabledMcpCount,ignoredLegacyKeys:admitted.ignoredLegacyKeys},worker:{exitCode:result.exitCode,stdoutBytes:result.stdoutBytes,stderrBytes:result.stderrBytes,physicalSettlement:result.physicalSettlement}}};
 }
 return {readiness:()=>codexReadiness(options.executable),generate(request:any,context:any={}){const pending=generate(request,context);active.add(pending);pending.then(()=>active.delete(pending),()=>active.delete(pending));return pending;},async close(){closing.abort();await Promise.allSettled([...active]);}};
}
