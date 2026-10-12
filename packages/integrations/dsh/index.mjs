// Native Cordis LlmAdapter shape adapted from Halo cli-provider.mjs. MCP remains
// the installed DSH native client; this module does not implement another host.
import {readFileSync} from 'node:fs';
import {join,win32,isAbsolute} from 'node:path';
import {pathToFileURL} from 'node:url';
function absolute(value){return typeof value==='string'&&(isAbsolute(value)||win32.isAbsolute(value));}
export function buildRegistration({nodePath,repoPath,dataDir,url,frozenRouteIds=[]}){
 if(![nodePath,repoPath,dataDir].every(absolute))throw Error('Absolute Node, repository and data paths required');
 const u=new URL(url);if(u.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(u.hostname)||u.username||u.password||u.search||u.hash)throw Error('Siftwing service must be HTTP loopback without authority in URL');
 if(!Array.isArray(frozenRouteIds)||frozenRouteIds.length>50||frozenRouteIds.some(id=>!/^[-A-Za-z0-9_]{1,200}$/.test(id)))throw Error('Explicit immutable route IDs required');
 return {insert:[{id:'mcp-siftwing',name:'@deepseek-ai/dsh-mcp-client',config:{serverName:'siftwing',transport:'stdio',command:nodePath,args:[join(repoPath,'apps','mcp.mjs')],cwd:repoPath,env:{SIFTWING_URL:u.origin,SIFTWING_DATA_DIR:dataDir},toolCallTimeoutMs:180000,failOnStartupError:false}},{id:'siftwing-frozen-routes',name:pathToFileURL(join(repoPath,'packages','integrations','dsh','index.mjs')).href,config:{url:u.origin,dataDir,frozenRouteIds}}]};
}
// Preserve original YAML bytes and !!js tags: JSON objects are valid YAML flow
// entries. No generic round-trip of the owner's config is permitted.
export function appendRegistration(original,entry){
 if(/\b(mcp-siftwing|siftwing-frozen-routes)\b/.test(original))throw Error('Siftwing registration already exists; explicit reviewed update required');
 return original+(original.endsWith('\n')?'':'\n')+'- '+JSON.stringify(entry)+'\n';
}
export function createServiceCaller({url,dataDir,timeoutMs=30000}){
 const base=new URL(url);if(base.protocol!=='http:'||!['127.0.0.1','localhost','[::1]'].includes(base.hostname)||base.username||base.password||base.search||base.hash)throw Error('Siftwing service must be HTTP loopback');
 if(!absolute(dataDir))throw Error('Absolute private data path required');
 return async(name,args,{signal}={})=>{
  if(!/^[a-z_]+$/.test(name))throw Error('Invalid Siftwing operation');
  const token=readFileSync(join(dataDir,'api-token'),'utf8').trim();if(token.length<24)throw Error('Private service token unavailable');
  let response;try{response=await fetch(new URL('/v1/tools/'+name,base),{method:'POST',redirect:'error',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args),signal:signal?AbortSignal.any([signal,AbortSignal.timeout(timeoutMs)]):AbortSignal.timeout(timeoutMs)});}catch{throw Error(signal?.aborted?'Siftwing call cancelled':'Siftwing service unavailable or deadline exceeded');}
  const value=await response.json();if(!response.ok)throw Error('Siftwing operation rejected: '+(value.code??response.status));return value.data;
 };
}
function textOf(content){if(typeof content==='string')return content;return(content??[]).map(block=>{if(block.type!=='text')throw Error('Siftwing picker is text-only; non-text input refused');return block.text;}).join('\n');}
export class SiftwingAdapter{
 constructor({frozenRouteIds=[],call,maxTokens=800,timeoutMs=45000}){this.ids=[...new Set(frozenRouteIds)];this.call=call;this.maxTokens=maxTokens;this.timeoutMs=timeoutMs;}
 providerInfo(){return{id:'siftwing',name:'Siftwing frozen routes (text-only)'};}
 imageRequestPricing(){return undefined;}
 stream(options){return this.generate(options.model,options);}
 providerRetryPolicy(){return{mode:'normal',maxRetries:0,retryableCodes:[],initialDelayMs:1000,maxDelayMs:1000,jitterRatio:0};}
 async listModels(provider){return Promise.all(this.ids.map(id=>this.resolveModel(provider,id)));}
 async resolveModel(provider,id,signal){if(provider!=='siftwing'||!this.ids.includes(id))throw Error('Select an explicitly registered frozen Siftwing route');const route=await this.call('model_route_get',{routeId:id},{signal});if(route?.id!==id||typeof route.modelId!=='string')throw Error('Retained frozen route unavailable');return{provider:'siftwing',id,name:`${route.modelId} · ${id}`,inputModalities:['text'],description:`Text-only frozen route; exact requested model ${route.modelId}; effort ${route.effort??'provider default / unknown'}; actual provider model unverified until receipt. Native DSH tool-enabled generation is unsupported.`,...(Number.isInteger(route.contextLength)&&route.contextLength>0?{context:{contextWindow:route.contextLength}}:{})};}
 async prepareCall(provider,id,signal){const model=await this.resolveModel(provider,id,signal);return{model,stream:options=>this.generate(id,{...options,signal:options.signal??signal})};}
 async *generate(id,options){
  if(!this.ids.includes(id))throw Error('Select an explicitly registered frozen Siftwing route');
  if((options.tools??[]).length)throw Error('Siftwing text-only picker cannot execute DSH tools; use native MCP tools with your existing DSH agent model');
  if(options.reasoningEffort!==undefined&&options.reasoningEffort!==null)throw Error('Effort is immutable in the Siftwing frozen route; no DSH override is permitted');
  const prompt=[options.system??'',...(options.messages??[]).map(message=>`${message.role}: ${textOf(message.content)}`)].filter(Boolean).join('\n\n');
  if(!prompt||prompt.length>200000)throw Error('Bounded nonempty text prompt required');
  const requested=options.maxTokens??this.maxTokens;if(!Number.isInteger(requested)||requested<1||requested>8192)throw Error('Requested token limit must be 1–8192');
  const result=await this.call('model_generate',{routeId:id,prompt,maxTokens:requested,timeoutMs:this.timeoutMs},{signal:options.signal});
  if(typeof result?.text!=='string')throw Error('Siftwing returned no confirmed text');
  yield{type:'block-start',index:0,blockType:'text'};yield{type:'text-delta',index:0,text:result.text};yield{type:'block-end',index:0,block:{type:'text',text:result.text}};yield{type:'finish',reason:{kind:'stop'}};
 }
}
export const name='siftwing-frozen-routes';
export const inject=['llm'];
export async function apply(ctx,config){
 const adapter=new SiftwingAdapter({frozenRouteIds:config.frozenRouteIds,call:createServiceCaller(config)});
 // Listing and resolution are explicit read-only service calls. Registration
 // does not load/probe/generate, change defaults, or auto-freeze a route.
 ctx.llm.registerAdapter(['siftwing'],adapter);
}
