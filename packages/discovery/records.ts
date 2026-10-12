// API-neutral glue over the existing Wagalo guarded bytes, Wigolo robots/politeness,
// and immutable evidence store. Official client contract inspected, not copied.
import {z}from'zod';
import {createHash,randomUUID}from'node:crypto';
export const recordsSearchSchema=z.object({query:z.string().trim().min(1).max(2000),docTypeId:z.number().int().min(-1).max(1000000),fromDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),toDate:z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),maxResults:z.number().int().min(1).max(50).default(10)}).strict().refine(a=>(!a.fromDate||!a.toDate||a.fromDate<=a.toDate)&&[a.fromDate,a.toDate].every(d=>!d||Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d),'Valid ordered calendar dates required');
export const recordsGetSchema=z.object({snapshotId:z.string().uuid()}).strict();
export const recordsDownloadSchema=recordsGetSchema.extend({documentId:z.string().regex(/^\d{1,32}$/),forceRefresh:z.boolean().optional(),maxDownloadBytes:z.number().int().min(1).max(20000000).default(2000000)}).strict();
const origin='https://records.longmontcolorado.gov',configUrl=origin+'/publicaccessnextgen/search/fulltext/obpa-config.json',expectedApi=origin+'/publicaccessnextgen/api';
const sha=(text:any)=>createHash('sha256').update(text).digest('hex');
const bad=(code:string,message:string)=>Object.assign(Error(message),{code});
const rowsSchema=z.object({Data:z.array(z.record(z.string(),z.unknown())).max(500)}).passthrough();
function nativeId(value:any){const id=String(value);if(!/^\d{1,32}$/.test(id)||typeof value==='number'&&!Number.isSafeInteger(value))throw bad('RECORDS_INVALID_RESPONSE','Native document ID is invalid');return id;}

export function createLongmontRecords({requestBytes,acquire,evidenceStore,save,load,combine}:any){
 let catalog:any;
 async function json(url:string,body:any,context:any,provenance:any[]){
  const serialized=body===undefined?undefined:JSON.stringify(body),request={url,method:serialized===undefined?'GET':'POST',body:body??null,sha256:serialized===undefined?null:sha(serialized)};
  const response=await requestBytes(url,{signal:context.signal,requireRobots:true,fixedRequest:{url,body:serialized},maxBytes:2000000});context.signal.throwIfAborted();
  const record=evidenceStore.acquire({sourceUrl:url,finalUrl:response.finalUrl,contentType:response.contentType,bytes:response.bytes,text:response.bytes.toString('utf8'),title:'Longmont native records API response',runId:context.runId,completeness:'full'});
  const receipt={request,responseEvidenceId:record.id,responseBytesHash:record.bytesHash,status:response.status,contentType:response.contentType,retrievedAt:record.retrievedAt,robotsChecked:true};provenance.push(receipt);
  if(!/^application\/json(?:;|$)/i.test(response.contentType))throw bad('RECORDS_RESPONSE_NOT_JSON','Native records endpoint returned a non-JSON response');
  try{return {data:JSON.parse(response.bytes.toString('utf8')),receipt};}catch{throw bad('RECORDS_INVALID_RESPONSE','Native records endpoint returned malformed JSON');}
 }
 async function getCatalog(raw:any={},ctx:any={}){
  z.object({forceRefresh:z.boolean().optional()}).strict().parse(raw);const signal=combine(ctx.signal);signal.throwIfAborted();
  if(catalog&&!raw.forceRefresh&&Date.now()-Date.parse(catalog.retrievedAt)<300000)return {...catalog,cached:true,cacheAgeMs:Date.now()-Date.parse(catalog.retrievedAt)};
  const provenance:any[]=[];
  try{
   const config=await json(configUrl,undefined,{...ctx,signal},provenance),configured=config.data?.api?.url;
   if(typeof configured!=='string'||configured.length>1000||new URL(configured,configUrl).href!==expectedApi)throw bad('RECORDS_API_UNSUPPORTED','Configured Longmont API must match the verified public deployment');
   const types=await json(expectedApi+'/DocumentType',undefined,{...ctx,signal},provenance),queries=await json(expectedApi+'/CustomQuery',undefined,{...ctx,signal},provenance);
   const docTypes=rowsSchema.parse(types.data).Data.map((r:any)=>{const id=Number(r.ID);if(!Number.isSafeInteger(id)||typeof r.Name!=='string'||r.Name.length>1000)throw bad('RECORDS_INVALID_RESPONSE','Document type catalog is malformed');return {id,name:r.Name};});
   const customQueries=rowsSchema.parse(queries.data).Data.map((r:any)=>({id:String(r.ID),name:typeof r.Name==='string'?r.Name:null,type:typeof r.Type==='string'?r.Type:null}));
   catalog={ok:true,status:'AVAILABLE',provider:'longmont-public-records',apiUrl:expectedApi,docTypes,customQueries,provenance,retrievedAt:new Date().toISOString(),cached:false,cacheAgeMs:0};return catalog;
  }catch(error:any){if(signal.aborted)throw signal.reason;return {ok:false,status:'FAILED',provider:'longmont-public-records',provenance,error:{code:error.code??'RECORDS_CATALOG_FAILED',message:'Longmont records catalog could not be verified'},retrievedAt:new Date().toISOString(),cached:false};}
 }
 function get(raw:any){const {snapshotId}=recordsGetSchema.parse(raw),stored=load(snapshotId);if(!['records','records-download'].includes(stored.kind))throw bad('RECORDS_SNAPSHOT_REQUIRED','Expected a retained native records search or download');return {...stored,snapshotId:stored.id,cached:true,cacheAgeMs:Date.now()-Date.parse(stored.createdAt)};}
 async function search(raw:any,ctx:any={}){
  const args=recordsSearchSchema.parse(raw),signal=combine(ctx.signal);signal.throwIfAborted();const id=randomUUID(),provenance:any[]=[],createdAt=new Date().toISOString();let nativeCatalog:any;
  const base={id,kind:'records',provider:'longmont-public-records',query:args.query,requestedFilters:{docTypeId:args.docTypeId,fromDate:args.fromDate??null,toDate:args.toDate??null},requestedLimit:args.maxResults,coverageScope:'one-native-fulltext-query',createdAt,items:[],provenance,networkBudget:{maxBootstrapRequests:3,maxSearchRequests:1,maxResponseBytes:2000000,retries:0,perRequestTimeoutMs:7000}};
  let result:any;
  try{
   nativeCatalog=await getCatalog({}, {...ctx,signal});signal.throwIfAborted();if(!nativeCatalog.ok)throw bad(nativeCatalog.error.code,'Catalog unavailable');
   if(!nativeCatalog.docTypes.some((t:any)=>t.id===args.docTypeId))throw bad('RECORDS_UNKNOWN_DOCUMENT_TYPE','Requested document type is absent from the actual catalog');
   const body={SearchText:args.query,FromDate:args.fromDate??null,ToDate:args.toDate??null,DocTypeID:args.docTypeId,Keywords:[],QueryLimit:args.maxResults};
   const response=await json(expectedApi+'/DocumentType/FullTextSearch',body,{...ctx,signal},provenance),parsed=rowsSchema.parse(response.data);
   const columns=Array.isArray(parsed.DisplayColumns)?parsed.DisplayColumns:[];if(columns.length>100)throw bad('RECORDS_INVALID_RESPONSE','Native display-column budget exceeded');
   const items=parsed.Data.slice(0,args.maxResults).map((r:any)=>{
    if(typeof r.Name!=='string'||r.Name.length>10000||r.Summary!==undefined&&typeof r.Summary!=='string'||typeof r.Summary==='string'&&r.Summary.length>50000)throw bad('RECORDS_INVALID_RESPONSE','Native document metadata is malformed');
    const values=Array.isArray(r.DisplayColumnValues)?r.DisplayColumnValues:[];if(values.length>100)throw bad('RECORDS_INVALID_RESPONSE','Native display-value budget exceeded');
    const fields=values.map((v:any,index:number)=>({heading:columns[index]?.Heading??null,dataType:columns[index]?.DataType??null,value:v.Value??null,rawValue:v.RawValue??null}));
    return {documentId:nativeId(r.ID),title:r.Name,summary:r.Summary??null,score:typeof r.Score==='number'?r.Score:null,fields,dates:fields.filter((f:any)=>/date/i.test(f.dataType??'')),publicationDate:null,meetingDate:null,pageCount:null,pageVerification:false,url:expectedApi+'/Document/'+encodeURIComponent(nativeId(r.ID))+'/?ForceDownload=true'};
   });
   const nativeTruncated=typeof parsed.Truncated==='boolean'?parsed.Truncated:null,clientOmitted=parsed.Data.length-items.length,truncated=nativeTruncated===true||clientOmitted>0,unknown=nativeTruncated===null;
   result={...base,ok:true,status:truncated?'TRUNCATED':items.length?'FOUND':'EMPTY',outcome:truncated||unknown?'PARTIAL':'COMPLETE',items,nativeTruncated,truncated,truncationVerified:!unknown,clientOmitted,returnedNativeCount:parsed.Data.length,catalogProvenance:nativeCatalog.provenance,request:response.receipt.request,responseEvidenceId:response.receipt.responseEvidenceId,warnings:[...(truncated?['RECORDS_RESULTS_TRUNCATED']:[]),...(unknown?['RECORDS_TRUNCATION_UNKNOWN']:[]),'NATIVE_HITS_NOT_DOCUMENT_FACTS']};
  }catch(error:any){if(signal.aborted)throw signal.reason;result={...base,ok:false,status:'FAILED',outcome:'FAILED',catalogProvenance:nativeCatalog?.provenance??[],responseEvidenceId:provenance.at(-1)?.responseEvidenceId??null,error:{code:error.code??'RECORDS_SEARCH_FAILED',message:'Native records search failed; this is not an empty result'},warnings:['RECORDS_ACCESS_GAP']};}
  signal.throwIfAborted();save(result,'records:'+sha(JSON.stringify(args)));return {...result,snapshotId:id,cached:false,cacheAgeMs:0};
 }
 async function download(raw:any,ctx:any={}){
  const args=recordsDownloadSchema.parse(raw),snapshot=get({snapshotId:args.snapshotId});if(snapshot.kind!=='records')throw bad('RECORDS_SNAPSHOT_REQUIRED','Download requires a retained native search');const item=snapshot.items.find((r:any)=>r.documentId===args.documentId);if(!item)throw bad('RECORDS_DOCUMENT_NOT_SELECTED','Document ID must belong to retained search results');
  const signal=combine(ctx.signal),fetched=await acquire({url:item.url,forceRefresh:args.forceRefresh,maxDownloadBytes:args.maxDownloadBytes},{...ctx,signal});signal.throwIfAborted();const id=randomUUID(),result={...fetched,id,kind:'records-download',createdAt:new Date().toISOString(),recordsProvenance:{searchSnapshotId:args.snapshotId,searchResponseEvidenceId:snapshot.responseEvidenceId,documentId:item.documentId,metadata:item,requestedUrl:item.url},pageCount:null,pageVerification:false};save(result,'records-download:'+id);return {...result,downloadSnapshotId:id};
 }
 return {recordsCatalog:getCatalog,recordsSearch:search,recordsGet:get,recordsDownload:download};
}
