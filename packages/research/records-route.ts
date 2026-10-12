// Specialized acquisition glue; collector/planner/budget/state remain the reused Wagalo implementation.
import{canonicalUrl}from'./research-state.ts';
const portalHost='records.longmontcolorado.gov';
export function isLongmontRecordsPortal(raw:string){try{const u=new URL(raw);return u.origin==='https://'+portalHost&&!u.username&&!u.password&&/^\/publicaccessnextgen\/search\/fulltext\/(?:index\.html)?$/.test(u.pathname);}catch{return false;}}
function terms(question:string){const quoted=question.match(/["“]([^"”\r\n]{1,160})["”]/);if(quoted)return{query:quoted[1].trim(),querySource:'operator-quoted-term'};const words=question.replace(/https?:\/\/\S+/g,' ').match(/[\p{L}\p{N}]+/gu)??[];const filtered=words.filter(w=>!/^(?:find|search|look|show|the|a|an|in|at|of|for|and|or|what|when|where|how|did|does|was|were|is|are|me|please|longmont|city|public|records?|council|proceedings?|minutes?|mentioning|about)$/i.test(w));return{query:filtered.slice(0,8).join(' ').slice(0,160)||'Longmont',querySource:'bounded-question-terms'};}
export function planRecordsRoute(question:string,urls:string[]=[],trigger?:string){
 const selected=urls.find(isLongmontRecordsPortal);
 const recordsIntent=/\bLongmont\b/i.test(question)&&/\b(?:records|council\s+(?:proceedings|minutes)|minutes)\b/i.test(question);
 // A proceedings-only catalogue cannot satisfy agenda/meeting-page discovery.
 // Keep the existing minutes/proceedings route for focused record questions,
 // but let mixed website intent discover its primary pages and attachments.
 const websiteIntent=/\b(?:agendas?|packets?|portals?)\b|\bmeetings?\s+(?:pages?|website|schedule)\b/i.test(question);
 const explicitRecordsSearch=/\b(?:search|find)\s+(?:Longmont\s+)?(?:public\s+)?records\b|\b(?:public\s+records|records\s+search)\b/i.test(question);
 if(!selected&&(!recordsIntent||(websiteIntent&&!explicitRecordsSearch)))return null;
 return{provider:'longmont-public-records',trigger:trigger??(selected?'operator-verified-portal':'explicit-records-intent'),portalUrl:selected??null,...terms(question),status:'PLANNED',attempted:false};
}
export function discoveredRecordsRoute(question:string,items:any[]){const urls=items.map(i=>i.url).filter((u:any)=>typeof u==='string');if(!urls.some(isLongmontRecordsPortal))return null;return planRecordsRoute(question,urls,'discovered-verified-portal');}
export async function nativeRecordsSearch({run,discovery,signal,runId}:any){
 const route=run.recordsRoute,catalog=await discovery.recordsCatalog({}, {signal,runId});signal.throwIfAborted();
 if(!catalog.ok)return{ok:false,code:catalog.error?.code??'RECORDS_CATALOG_FAILED',items:[],nativeRecords:{ok:false,status:'FAILED',catalogProvenance:catalog.provenance??[],error:catalog.error},route:{...route,status:'FAILED'}};
 const types=catalog.docTypes.filter((t:any)=>/^CCO\s*-\s*Council Proceedings$/i.test(t.name));
 if(types.length!==1)return{ok:false,code:'RECORDS_COUNCIL_TYPE_UNVERIFIED',items:[],nativeRecords:{ok:false,status:'FAILED',catalogProvenance:catalog.provenance},route:{...route,status:'FAILED'}};
 const response=await discovery.recordsSearch({query:route.query,docTypeId:types[0].id,maxResults:Math.min(8,Math.max(1,run.research.maxFetches-run.research.fetchesUsed))},{signal,runId});signal.throwIfAborted();
 // seed-input is the existing collector's acquisition-priority seam. Native hits
 // are selected acquisition candidates; their summaries never become passages.
 const items=(response.items??[]).map((r:any,index:number)=>({citationId:`records:${response.snapshotId}:${r.documentId}`,url:r.url,title:r.title,snippet:r.summary??'',rank:index+1,rrf:1,engines:['seed-input','longmont-public-records'],acquisitionIntent:'native-record-selection'}));
 return{ok:response.ok,code:response.error?.code??(!response.ok?'RECORDS_SEARCH_FAILED':undefined),items,evidenceId:response.responseEvidenceId??response.snapshotId,nativeRecords:response,warnings:response.warnings??[],route:{...route,status:response.status,docTypeId:types[0].id,docTypeName:types[0].name,snapshotId:response.snapshotId}};
}
export function selectedRecord(run:any,url:string){let requested:URL;try{requested=new URL(url);}catch{return null;}if(requested.username||requested.password||requested.hash)return null;const key=canonicalUrl(url);for(const receipt of run.searchReceipts??[]){const native=receipt.nativeRecords;if(native?.ok){const row=native.items.find((r:any)=>{const original=new URL(r.url);return original.origin===requested.origin&&original.search===requested.search&&canonicalUrl(r.url)===key;});if(row)return{snapshotId:native.snapshotId,documentId:row.documentId};}}return null;}
