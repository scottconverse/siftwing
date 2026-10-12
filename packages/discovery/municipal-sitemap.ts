// Fixed-origin discovery glue over Wigolo's pinned sitemap parser and existing
// guarded acquisition/evidence contracts. Sitemap metadata is never page facts.
import {parseSitemapIndex,parseSitemapEntries} from './vendor/wigolo/crawl/sitemap.ts';
import {rankResearchCandidates} from '../research/requirements.ts';
const origin='https://longmontcolorado.gov';
const generic=new Set(['longmont','colorado','gov','site','what','where','when','which','does','have','will','with','this','that','the','and','for','city','how']);
export function municipalSitemapIntent(query:string){return /\blongmont\b/i.test(query);}
function safeUrl(raw:string){try{const u=new URL(raw);decodeURIComponent(u.pathname);return u.origin===origin&&!u.username&&!u.password&&!u.hash&&!u.search?u:null;}catch{return null;}}
export async function searchMunicipalSitemap({query,acquire,evidenceStore,signal,forceRefresh=false}:any){
 const provenance:any[]=[],started=Date.now();
 async function xml(url:string){
  const response=await acquire({url,maxDownloadBytes:512000,forceRefresh},{signal});
  const record=evidenceStore.get(response.evidenceId);provenance.push({url,evidenceId:record.id,bytesHash:record.bytesHash,retrievedAt:record.retrievedAt,cached:response.cached});
  if(!safeUrl(record.finalUrl)||!/(?:application|text)\/xml/.test(record.contentType))throw Object.assign(Error('Municipal sitemap returned an unexpected origin or type'),{code:'SITEMAP_RESPONSE_INVALID'});
  return evidenceStore.readBytes(record.id).toString('utf8');
 }
 try{
  signal?.throwIfAborted();const index=await xml(origin+'/sitemap_index.xml');
  const children=[...new Set(parseSitemapIndex(index))].filter(raw=>{const u=safeUrl(raw);return u&&/^\/page-sitemap(?:\d+)?\.xml$/.test(u.pathname);});
  if(!children.length)throw Object.assign(Error('Page sitemap is absent from the retained index'),{code:'SITEMAP_PAGE_INDEX_MISSING'});
  const entries:any[]=[];
  for(const child of children.slice(0,2)){signal?.throwIfAborted();entries.push(...parseSitemapEntries(await xml(child)));}
  const terms=[...new Set(query.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu)??[])].filter(t=>!generic.has(t));
  const candidates=entries.filter(e=>{const u=safeUrl(e.url);return u&&terms.some(t=>decodeURIComponent(u.pathname).toLowerCase().includes(t));}).map(e=>({url:e.url,title:decodeURIComponent(new URL(e.url).pathname).replace(/[-/]+/g,' ').trim(),snippet:'URL-path candidate from the official sitemap; page content not acquired',rrf:0,metadataOnly:true,titleSource:'url-path',sitemapLastmod:e.lastmod??null,lastmodIsPublicationDate:false,backend:'native-sitemap',provider:'longmont-public-site'}));
  const topic=terms.join(' '),ranked=rankResearchCandidates(topic,topic,candidates).slice(0,10);
  return {ok:true,items:ranked,provenance,elapsedMs:Date.now()-started,coverage:{scope:'page-sitemaps-only',requestedChildren:Math.min(children.length,2),availablePageChildren:children.length,omittedPageChildren:Math.max(0,children.length-2),entries:entries.length,complete:false},warnings:['SITEMAP_PARTIAL_DISCOVERY','SITEMAP_METADATA_NOT_PAGE_FACTS']};
 }catch(error:any){if(signal?.aborted)throw signal.reason;return {ok:false,items:[],provenance,elapsedMs:Date.now()-started,error:{code:error.code??'SITEMAP_DISCOVERY_FAILED',message:'Official sitemap discovery failed; not evidence of absent sources'},warnings:['SITEMAP_ACCESS_GAP']};}
}
