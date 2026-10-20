import { searchWeb } from './web-search.ts';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { z } from 'zod';
import { signCursor, verifyCursor } from '../evidence/cursors.ts';
import { fuseSearchResults } from './index.ts';
import { DuckDuckGoEngine } from './vendor/wigolo/search/engines/duckduckgo.ts';
import { MojeekEngine } from './vendor/wigolo/search/engines/mojeek.ts';
import { WikipediaEngine } from './vendor/wigolo/search/engines/wikipedia.ts';
import { fetchBytes,httpTransport } from './vendor/wagalo/http.ts';
import {createLongmontRecords}from'./records.ts';
import {municipalSitemapIntent,searchMunicipalSitemap} from './municipal-sitemap.ts';
import { resolvePublic } from './vendor/wagalo/ssrf.ts';
import { guardUrl } from './vendor/wigolo/watch/ssrf.ts';
import { parseRetryAfter, clampBackoffMs } from './vendor/wigolo/fetch/politeness.ts';
import { RobotsParser } from './vendor/wigolo/crawl/robots.ts';
import { hasInterstitialSignal } from './vendor/wigolo/fetch/interstitial.ts';
import { contentAppearsEmpty } from './vendor/wigolo/fetch/content-check.ts';
import { extractText,extractMetadata,extractStructured,extractStructuredData } from '../extraction/index.ts';
import { extractPrimeGovMeetings,isPrimeGovPortalShell } from '../extraction/primegov.ts';
import { extractSchemaFields,validateExtractionSchema } from '../extraction/schema.ts';
import { completeSchemaFields } from '../extraction/model-schema.ts';

const roster=['duckduckgo','mojeek','wikipedia'] as const;
const searchSchema=z.object({query:z.string().trim().min(1).max(2000).optional(),cursor:z.string().max(4000).optional(),category:z.enum(['general','entity']).optional(),maxResults:z.number().int().min(1).max(50).optional(),engines:z.array(z.enum(roster)).min(1).max(3).optional(),forceRefresh:z.boolean().optional()}).strict();
const fetchSchema=z.object({url:z.string().min(1).max(8000),maxChars:z.number().int().min(1).max(100000).optional(),forceRefresh:z.boolean().optional(),maxDownloadBytes:z.number().int().min(1).max(20000000).default(2000000)}).strict();
const extractSchema=z.object({evidenceId:z.string().min(1).optional(),url:z.string().min(1).max(8000).optional(),mode:z.enum(['text','metadata','tables','jsonld','schema']).optional(),schema:z.record(z.unknown()).optional(),routeId:z.string().min(1).max(200).optional(),maxTokens:z.number().int().min(1).max(8192).optional(),timeoutMs:z.number().int().min(1).max(150000).optional(),maxPromptChars:z.number().int().min(100).max(100000).optional(),maxSourceChars:z.number().int().min(1).max(12000).optional(),maxRepairs:z.number().int().min(0).max(1).optional(),maxChars:z.number().int().min(1).max(100000).optional(),forceRefresh:z.boolean().optional()}).strict();
function fault(code: string,message: string){return Object.assign(new Error(message),{code});}
function publicUrl(raw: string){let url:URL;try{url=new URL(raw);}catch{throw fault('INVALID_URL','Expected a public HTTP(S) URL');}if(url.username||url.password)throw fault('URL_CREDENTIALS','Source URLs cannot contain credentials');const checked=guardUrl(raw,'source');if(!checked.ok)throw fault('SSRF_DENIED',checked.reason);return url;}
function delay(ms:number,signal?:AbortSignal){return new Promise<void>((resolve,reject)=>{if(signal?.aborted)return reject(signal.reason);const abort=()=>{clearTimeout(timer);reject(signal?.reason);};const timer=setTimeout(()=>{signal?.removeEventListener('abort',abort);resolve();},ms);signal?.addEventListener('abort',abort,{once:true});});}
export function createDiscovery(options:any){
 const engineOrder=options.engineOrder===undefined?['duckduckgo','mojeek']:z.array(z.enum(roster)).min(1).max(3).refine(v=>new Set(v).size===v.length,'Duplicate discovery engines').parse(options.engineOrder);
 const disabledEngines=z.array(z.enum(roster)).max(3).parse(options.disabledEngines??[]);
 const closing=new AbortController();let closed=false;
 const combined=(signal?:AbortSignal)=>signal?AbortSignal.any([signal,closing.signal]):closing.signal;
 const directory=join(options.dataDir,'discovery');mkdirSync(directory,{recursive:true});const secretPath=join(directory,'cursor-secret');if(!existsSync(secretPath))writeFileSync(secretPath,randomBytes(32),{flag:'wx',mode:0o600});const secret=readFileSync(secretPath).toString('hex');
 const db=new DatabaseSync(join(directory,'discovery.sqlite'));db.exec('PRAGMA journal_mode=WAL;CREATE TABLE IF NOT EXISTS snapshots(id TEXT PRIMARY KEY, cachekey TEXT NOT NULL, body TEXT NOT NULL);CREATE TABLE IF NOT EXISTS acquisitions(url TEXT PRIMARY KEY,body TEXT NOT NULL)');const nextRequest=new Map<string,number>();const robots=new Map<string,any>();const leases=new Map<string,{busy:boolean;queue:any[]}>();
 async function lease(origin:string,signal?:AbortSignal):Promise<()=>void>{signal?.throwIfAborted();let state=leases.get(origin);if(!state){state={busy:false,queue:[]};leases.set(origin,state);}if(state.busy)await new Promise<void>((resolve,reject)=>{const waiting={grant:()=>{signal?.removeEventListener('abort',abort);state!.busy=true;resolve();}};const abort=()=>{state!.queue=state!.queue.filter(q=>q!==waiting);reject(signal?.reason);};state!.queue.push(waiting);signal?.addEventListener('abort',abort,{once:true});});else state.busy=true;let released=false;return ()=>{if(released)return;released=true;state!.busy=false;state!.queue.shift()?.grant();};}
 const save=(snapshot:any,key:string)=>db.prepare('INSERT INTO snapshots VALUES(?,?,?)').run(snapshot.id,key,JSON.stringify(snapshot));
 const load=(id:string)=>{const row=db.prepare('SELECT body FROM snapshots WHERE id=?').get(id);if(!row)throw fault('SNAPSHOT_NOT_FOUND','Retained search snapshot not found');return JSON.parse(row.body as string);};
 async function requestBytes(raw:string,opts:any={}){
  const target=publicUrl(raw),signal=opts.signal;signal?.throwIfAborted();
  let release:(()=>void)|undefined;
  const resolver=async(host:string)=>{const addresses=await (options.testResolveHost??resolvePublic)(host);for(const address of addresses)publicUrl(address.includes(':')?`http://[${address}]/`:`http://${address}/`);return addresses;};
  const afterRequest=()=>{release?.();release=undefined;};
  const beforeRequest=async(current:URL,hopSignal:AbortSignal)=>{publicUrl(current.href);if(opts.requireRobots)await ensureRobots(current,hopSignal);hopSignal.throwIfAborted();release=await lease(current.origin,hopSignal);const now=Date.now(),start=Math.max(now,nextRequest.get(current.origin)??0);const robotsDelay=robots.get(current.origin)?.parser?.getCrawlDelay()??0;nextRequest.set(current.origin,start+Math.max(options.minIntervalMs??1000,Math.min(robotsDelay*1000,300000)));if(start>now)await delay(start-now,hopSignal);};
  const baseTransport=options.testTransport??httpTransport.fetch;
  const transport=opts.fixedRequest?async(url:URL,init:any)=>{if(url.href!==opts.fixedRequest.url)throw fault('RECORDS_REDIRECT_DENIED','Native records API redirects are refused');return baseTransport(url,{...init,...(opts.fixedRequest.body!==undefined?{method:'POST',body:opts.fixedRequest.body,headers:{...init.headers,'content-type':'application/json'}}:{})});}:options.testTransport;
  try{return await fetchBytes(raw,{...opts,beforeRequest,afterRequest,timeoutMs:Math.min(opts.timeoutMs??7000,7000),maxBytes:opts.maxBytes??2000000,resolver,transport});}
  catch(error:any){if(error.status===429)nextRequest.set(target.origin,Date.now()+clampBackoffMs(parseRetryAfter(error.retryAfter,Date.now())??60000));throw error;}
  finally{afterRequest();}
 }
 async function ensureRobots(target:URL,signal?:AbortSignal){let state=robots.get(target.origin);if(!state||Date.now()-state.at>300000){try{const result=await requestBytes(new URL('/robots.txt',target).href,{signal,maxBytes:256000});state={at:Date.now(),parser:new RobotsParser(result.bytes.toString('utf8'))};}catch(error:any){if(signal?.aborted)throw signal.reason;if(error.status===404||error.status===410)state={at:Date.now(),parser:new RobotsParser('')};else throw fault('ROBOTS_UNAVAILABLE',`Robots policy could not be checked: ${error.message}`);}robots.set(target.origin,state);}if(!state.parser.isAllowed(target.pathname+target.search))throw fault('ROBOTS_DENIED','Source path disallowed by robots.txt');}
 function fetchEnvelope(meta:any,size:number,cached:boolean,maxDownloadBytes:number){const retainedBytes=options.evidenceStore.readBytes(meta.evidenceId).length;if(retainedBytes>maxDownloadBytes)throw fault('BODY_LIMIT',`Retained response exceeded byte limit (${maxDownloadBytes})`);const record=options.evidenceStore.get(meta.evidenceId),window=options.evidenceStore.page(record.id,{size});return {...window,ok:true,citationId:record.id,evidenceId:record.id,url:record.finalUrl,sourceUrl:record.sourceUrl,finalUrl:record.finalUrl,title:record.title,text:window.text,contentHash:record.textHash,fullChars:record.text.length,truncated:window.hasMore,cached,cacheAgeMs:Date.now()-Date.parse(record.retrievedAt),retrievedAt:record.retrievedAt,validatedAt:meta.validatedAt,method:meta.method,meetingListing:meta.meetingListing,warnings:[...window.warnings,...meta.warnings],acquisition:{failureKind:meta.failureKind??null,extractionMethod:meta.method,status:meta.status,robotsChecked:true,maxDownloadBytes,retainedBytes}};}
 async function acquire(raw:any,{signal,runId}:any={}){
  signal=combined(signal);
  const args=fetchSchema.parse(raw);publicUrl(args.url);signal?.throwIfAborted();const size=args.maxChars??2000;
  const cached=db.prepare('SELECT body FROM acquisitions WHERE url=?').get(args.url);if(cached&&!args.forceRefresh){const meta=JSON.parse(cached.body as string),record=options.evidenceStore.get(meta.evidenceId);if(Date.now()-Date.parse(record.retrievedAt)<600000)return fetchEnvelope(meta,size,true,args.maxDownloadBytes);}
  const old=cached?JSON.parse(cached.body as string):undefined;const conditional:any={};if(old?.etag)conditional['if-none-match']=old.etag;if(old?.lastModified)conditional['if-modified-since']=old.lastModified;
  const result=await requestBytes(args.url,{signal,requireRobots:true,allowNotModified:Boolean(old),headers:conditional,maxBytes:args.maxDownloadBytes});signal?.throwIfAborted();
  if(result.status===304&&old){const meta={...old,status:304,validatedAt:new Date().toISOString()},envelope=fetchEnvelope(meta,size,true,args.maxDownloadBytes);db.prepare('INSERT OR REPLACE INTO acquisitions VALUES(?,?)').run(args.url,JSON.stringify(meta));return envelope;}
  const contentType=result.contentType.split(';')[0].toLowerCase();
  const pdfBytes=result.bytes.subarray(0,4).toString('ascii')==='%PDF',isPdf=contentType==='application/pdf'||pdfBytes;
  if(isPdf){
   if(!pdfBytes)throw fault('INVALID_PDF','PDF acquisition did not return a PDF byte signature');
   // Preserve original bytes for the document worker; PDF internals are never passages.
   const record=options.evidenceStore.acquire({sourceUrl:args.url,finalUrl:result.finalUrl,title:new URL(result.finalUrl).hostname,contentType:'application/pdf',bytes:result.bytes,text:'',runId,completeness:'partial'});
   const meta={evidenceId:record.id,method:'retained-pdf',warnings:['DOCUMENT_REQUIRES_EXTRACTION'],status:result.status,etag:result.headers.etag,lastModified:result.headers['last-modified']};
   db.prepare('INSERT OR REPLACE INTO acquisitions VALUES(?,?)').run(args.url,JSON.stringify(meta));return fetchEnvelope(meta,size,false,args.maxDownloadBytes);
  }
  if(!/^(text\/(html|plain|markdown|xml)|application\/(xhtml\+xml|json|xml))$/.test(contentType))throw fault('UNSUPPORTED_CONTENT_TYPE',`This acquisition backend supports PDF/text/HTML/XML/JSON, received ${contentType||'unknown'}`);
  const rawText=result.bytes.toString('utf8'),isHtml=/html/.test(contentType),listing=contentType==='application/json'?extractPrimeGovMeetings(result.finalUrl,rawText):undefined,extracted=listing??(isHtml?extractText(rawText,result.finalUrl):{text:rawText,title:new URL(result.finalUrl).hostname,method:'text'});
  const warnings:string[]=[...(listing?.warnings??[])];if(isHtml&&contentAppearsEmpty(rawText))warnings.push('SOURCE_SHELL_OR_THIN');if(isHtml&&isPrimeGovPortalShell(result.finalUrl,rawText))warnings.push('PRIMEGOV_PORTAL_SHELL');if(isHtml&&/captcha|verify (?:you are|that you)|access denied|challenge-platform/i.test(rawText)&&extracted.text.length<1000)warnings.push('SOURCE_CHALLENGE');
  const failureKind=isHtml&&contentAppearsEmpty(rawText)&&/<script\b|id=["'](?:root|app|__next)["']|enable javascript/i.test(rawText)?'JAVASCRIPT_SHELL':!extracted.text.trim()?'EMPTY_PAGE':undefined;
  if(failureKind)warnings.push(failureKind);
  signal?.throwIfAborted();const record=options.evidenceStore.acquire({sourceUrl:args.url,finalUrl:result.finalUrl,title:extracted.title,contentType,bytes:result.bytes,text:extracted.text,runId,completeness:warnings.length?'partial':'full'});
  const meta={evidenceId:record.id,failureKind,method:extracted.method,meetingListing:listing?.meetingListing,warnings,status:result.status,etag:result.headers.etag,lastModified:result.headers['last-modified']};db.prepare('INSERT OR REPLACE INTO acquisitions VALUES(?,?)').run(args.url,JSON.stringify(meta));return fetchEnvelope(meta,size,false,args.maxDownloadBytes);
 }
 function page(snapshot:any,offset:number,size:number,cached:boolean){const items=snapshot.items.slice(offset,offset+size);return {ok:snapshot.items.length>0,query:snapshot.query,snapshotId:snapshot.id,items,results:items,engineOutcomes:snapshot.engineOutcomes,coverage:snapshot.coverage,warnings:snapshot.warnings,createdAt:snapshot.createdAt,cached,cacheAgeMs:Date.now()-Date.parse(snapshot.createdAt),totalResults:snapshot.items.length,...(snapshot.searchMeta?{searchMeta:snapshot.searchMeta}:{}),cursor:offset+size<snapshot.items.length?signCursor(snapshot.id,offset+size,`search:${size}`,secret):undefined};}
 return {
  guardedBrowserRequest(raw:string,opts:any={}){return requestBytes(raw,{signal:combined(opts.signal),requireRobots:true,maxBytes:opts.maxBytes,timeoutMs:opts.timeoutMs});},
  ...createLongmontRecords({requestBytes,acquire,evidenceStore:options.evidenceStore,save,load,combine:combined}),
  catalog(){return {engines:[...roster],defaultEngineOrder:[...engineOrder],categories:['general','entity'],extractionModes:['text','metadata','tables','jsonld'],browser:false,ocr:false,neuralRanking:false};},
  async search(raw:any,{signal}:any={}){
   signal=combined(signal);
   const args=searchSchema.parse(raw);signal?.throwIfAborted();
   if(args.cursor){if(args.query||args.engines||args.category||args.forceRefresh)throw fault('CURSOR_CONFLICT','Cursor paging cannot start a new search');const token=verifyCursor(args.cursor,secret);if('ok'in token)throw fault(token.code,token.message);if(!/^search:\d+$/.test(token.tool))throw fault('CURSOR_WRONG_TOOL','Expected a search cursor');return page(load(token.id),token.offset,Number(token.tool.split(':')[1]),true);}
   if(!args.query)throw fault('QUERY_REQUIRED','query or cursor is required');
   const engines=[...new Set(args.engines??(args.category==='entity'?['wikipedia']:engineOrder))];const size=args.maxResults??10;const key=createHash('sha256').update(JSON.stringify(['wigolo-core-v1',args.query,args.category??'general',engines,disabledEngines])).digest('hex');
   const cached=db.prepare('SELECT body FROM snapshots WHERE cachekey=? ORDER BY rowid DESC LIMIT 1').get(key);if(cached&&!args.forceRefresh){const stored=JSON.parse(cached.body as string);if(Date.now()-Date.parse(stored.createdAt)<300000)return page(stored,0,size,true);}
   const groups:any[]=[],outcomes:any[]=[],warnings:string[]=[];
   const useCore=!args.engines&&args.category!=='entity'&&options.engineOrder===undefined;
   let ranked:any[]|undefined,searchMeta:any;
   if(useCore){
    const request=async(input:any,init:any={})=>{const result=await requestBytes(String(input),{signal:init.signal,headers:init.headers});const body=result.bytes.toString('utf8');if(hasInterstitialSignal(body.slice(0,32768),body.slice(0,32768).toLowerCase()))throw fault('ENGINE_CHALLENGE','Search engine returned a challenge interstitial');return new Response(result.bytes,{status:result.status,headers:{'content-type':result.contentType}});};
    const found=await searchWeb(args.query,request,signal,disabledEngines);signal?.throwIfAborted();
    searchMeta={backend:"wigolo-core",vertical:found.vertical,engineRequests:found.requestCount,requestLimit:16,queryRewrites:found.queryRewrites};
    ranked=found.results.filter(row=>{try{return !!publicUrl(row.url);}catch{return false;}}).map(row=>({...row,relevanceScore:row.relevance_score,backend:'wigolo-core',engines:row.engines??[row.engine]}));
    groups.push({engine:'wigolo-core',results:ranked});
    for(const o of found.outcomes){const status=o.ok?(o.results.length?'ok':'empty'):o.timedOut?'timeout':/403|429|challenge|blocked/i.test(o.error??'')?'blocked':'error';outcomes.push({engine:o.engine,backend:'wigolo-core',provider:'unknown',status,ok:o.ok,count:o.results.length,elapsedMs:o.latencyMs,...(o.error?{message:o.error}:{})});if(!o.ok)warnings.push(`${o.engine}:${status}`);}
    if(found.degraded)warnings.push('SEARCH_COVERAGE_DEGRADED');
   }

   for(const name of (useCore?[]:engines)){signal?.throwIfAborted();const started=Date.now();
    if(disabledEngines.includes(name)){outcomes.push({engine:name,status:'unavailable',ok:false,count:0,code:'ENGINE_DISABLED',message:'Disabled by discovery configuration'});warnings.push(`${name}:unavailable`);continue;}
    const request=async(input:any,init:any={})=>{const combined=init.signal&&signal?AbortSignal.any([init.signal,signal]):signal??init.signal;const result=await requestBytes(String(input),{signal:combined,headers:init.headers});const body=result.bytes.toString('utf8');if(hasInterstitialSignal(body.slice(0,32768),body.slice(0,32768).toLowerCase()))throw fault('ENGINE_CHALLENGE','Search engine returned a challenge interstitial');return new Response(result.bytes,{status:result.status,headers:{'content-type':result.contentType}});};
    const engine=name==='duckduckgo'?new DuckDuckGoEngine(request):name==='mojeek'?new MojeekEngine(request):new WikipediaEngine(request);
    try{const result=await engine.search(args.query,{maxResults:10,timeoutMs:7000});signal?.throwIfAborted();const valid=result.filter(row=>{try{return typeof row.url==='string'&&typeof row.title==='string'&&Boolean(publicUrl(row.url));}catch{return false;}}).map(row=>({...row,backend:'wigolo',provider:'unknown'}));groups.push({engine:name,results:valid});outcomes.push({engine:name,backend:'wigolo',provider:'unknown',status:valid.length?'ok':'empty',ok:true,count:valid.length,elapsedMs:Date.now()-started});}
    catch(error:any){if(signal?.aborted)throw signal.reason;const status=error.code==='ENGINE_CHALLENGE'||error.status===403||error.status===429?'blocked':error.code==='TIMEOUT'||error.name==='TimeoutError'?'timeout':'error';outcomes.push({engine:name,backend:'wigolo',provider:'unknown',status,ok:false,count:0,code:error.code??'ENGINE_ERROR',message:error.message,elapsedMs:Date.now()-started});warnings.push(`${name}:${status}`);}
   }
   if(args.category!=='entity'&&!groups.some(g=>g.results.length)&&municipalSitemapIntent(args.query)){
    const native=await searchMunicipalSitemap({query:args.query,acquire,evidenceStore:options.evidenceStore,signal,forceRefresh:args.forceRefresh});
    groups.push({engine:'longmont-public-sitemap',results:native.items});warnings.push(...native.warnings);
    outcomes.push({engine:'longmont-public-sitemap',backend:'native-sitemap',provider:'longmont-public-site',status:native.ok?(native.items.length?'ok':'empty'):'error',ok:native.ok,count:native.items.length,elapsedMs:native.elapsedMs,provenance:native.provenance,coverage:native.coverage,...(native.error?{code:native.error.code,message:native.error.message}:{}),partial:true});
   }
   signal?.throwIfAborted();const id=randomUUID();const items=(ranked?.length?ranked:fuseSearchResults(groups)).map((row:any,index:number)=>({...row,citationId:`S${id}:${index+1}`,snippet:row.snippet??'',rrf:row.relevanceScore,rank:index+1}));const snapshot={id,query:args.query,createdAt:new Date().toISOString(),items,...(searchMeta?{searchMeta}:{}),engineOutcomes:outcomes,coverage:{requested:outcomes.length,succeeded:outcomes.filter(o=>o.ok).length,contributing:outcomes.filter(o=>o.count>0).length,empty:outcomes.filter(o=>o.status==='empty').length,failed:outcomes.filter(o=>!o.ok).length},warnings};save(snapshot,key);return page(snapshot,0,size,false);
  },
  limits(){return {requestTimeoutMs:7000,maxRedirects:5};},
  clearCache(){const searches=db.prepare('DELETE FROM snapshots').run().changes;const acquisitions=db.prepare('DELETE FROM acquisitions').run().changes;return {searchSnapshotsRemoved:Number(searches),acquisitionCacheEntriesRemoved:Number(acquisitions),retainedEvidenceDeleted:0};},
  fetch:acquire,
  async extract(raw:any,{signal,broker}:any={}){
   signal=combined(signal);
   const args=extractSchema.parse(raw);if(Boolean(args.evidenceId)===Boolean(args.url))throw fault('SOURCE_REQUIRED','Provide exactly one retained evidenceId or source url');const mode=args.mode??(args.schema?'schema':'text');if(mode==='schema')validateExtractionSchema(args.schema);else if(args.schema)throw fault('SCHEMA_MODE_REQUIRED','A schema is supported only in schema extraction mode');const modelControls=['maxTokens','timeoutMs','maxPromptChars','maxSourceChars','maxRepairs'].some(key=>args[key]!==undefined);if((args.routeId||modelControls)&&mode!=='schema')throw fault('SCHEMA_MODE_REQUIRED','Model completion is supported only in schema mode');if(modelControls&&!args.routeId)throw fault('MODEL_ROUTE_REQUIRED','Completion limits require an explicit frozen route');if(args.routeId){if(!broker?.getRoute||!broker?.generate)throw fault('MODEL_BROKER_NOT_AVAILABLE','Explicit schema completion requires the Siftwing model broker');broker.getRoute(args.routeId);}signal?.throwIfAborted();const acquired=args.url?await acquire({url:args.url,maxChars:args.maxChars,forceRefresh:args.forceRefresh},{signal}):undefined;const id=args.evidenceId??acquired.evidenceId,record=options.evidenceStore.get(id);
   if(mode==='text'){const window=options.evidenceStore.page(id,{size:args.maxChars??2000});return {ok:true,evidenceId:id,mode,data:window.text,method:'retained-text',locatorAccuracy:'exact',locators:[{evidenceId:id,start:window.start,end:window.end,textHash:record.textHash}],...window};}
   if(!/html/.test(record.contentType))throw fault('HTML_REQUIRED','Structured extraction requires retained HTML bytes');const html=options.evidenceStore.readBytes(id).toString('utf8');signal?.throwIfAborted();if(mode==='schema'){const input={html,text:record.text,evidenceId:id,textHash:record.textHash,bytesHash:record.bytesHash,schema:args.schema};const deterministic=extractSchemaFields(input);const result=args.routeId?await completeSchemaFields({input,deterministic,broker,routeId:args.routeId,maxTokens:args.maxTokens,timeoutMs:args.timeoutMs,maxPromptChars:args.maxPromptChars,maxSourceChars:args.maxSourceChars,maxRepairs:args.maxRepairs,signal,revalidate:()=>{const current=options.evidenceStore.get(id);options.evidenceStore.readBytes(id);if(current.textHash!==record.textHash||current.bytesHash!==record.bytesHash||current.text!==record.text)throw fault('EXTRACTION_SOURCE_CHANGED','Retained extraction evidence changed during completion');}}):deterministic;signal?.throwIfAborted();const current=options.evidenceStore.get(id);options.evidenceStore.readBytes(id);if(current.textHash!==record.textHash||current.bytesHash!==record.bytesHash||current.text!==record.text)throw fault('EXTRACTION_SOURCE_CHANGED','Retained extraction evidence changed before admission');return {...result,evidenceId:id,mode,method:'wigolo-schema-grounded',modelAssisted:(result.modelCalls??0)>0,outcomeScope:'requested-schema-fields-only',sourceCompleteness:record.sourceCompleteness,sourceUrl:record.sourceUrl,finalUrl:record.finalUrl,retrievedAt:record.retrievedAt};}const data=mode==='metadata'?extractMetadata(html):mode==='tables'?extractStructured(html).tables:extractStructuredData(html);signal?.throwIfAborted();return {ok:true,evidenceId:id,mode,data,method:`wigolo-${mode}`,locatorAccuracy:'document',locators:[{evidenceId:id,bytesHash:record.bytesHash}],warnings:['DERIVED_FIELDS_NOT_FACT_CHECKED','UNTRUSTED_EVIDENCE']};
  },
  close(){if(closed)return;closed=true;closing.abort(fault('SERVICE_CLOSED','Discovery service closed'));db.close();},
 };
}
