import { AsyncLocalStorage } from 'node:async_hooks';
import { retainedHtmlLinks, retainedHtmlCanonical } from './html-links.ts';
const scope = new AsyncLocalStorage<any>();
export const withResearchStore = (context: any, work: any) => scope.run(context, work);
export const context = () => { const value=scope.getStore(); if(!value)throw Error('RESEARCH_STORE_CONTEXT_REQUIRED'); return value; };
export function saveSnapshot(row: any, _retention?: number) {
 const {platform}=context();
 if(row.kind==='research-run'){let prior;try{prior=platform.getRun(row.id);}catch{} platform.save('run',{...prior,id:row.id,kind:'research',status:prior?.status??'READY',research:JSON.parse(row.body)});}
 else platform.save('research-snapshot',{...row,id:row.id});
 return row.id;
}
export function loadSnapshot(id: string) {
 const {platform,evidenceStore}=context();
 try {const run=platform.getRun(id);if(run.kind==='research')return {id,kind:'research-run',body:JSON.stringify(run.research)};}catch{}
 try {const record=evidenceStore.get(id);const html=/html/i.test(record.contentType??'')?evidenceStore.readBytes(id).toString('utf8'):'';return {id,kind:'page',body:record.text,extra:{discoveryLinks:retainedHtmlLinks(html,record.finalUrl),canonicalUrl:retainedHtmlCanonical(html,record.finalUrl)},url:record.finalUrl,title:record.title};}catch(error:any){if(error.message.startsWith('EVIDENCE_INTEGRITY_ERROR'))throw error;}
 try{return platform.get('research-snapshot',id);}catch{return null;}
}
export function openDb(){return {prepare(){return {all(){return context().platform.listRuns().filter((run:any)=>run.kind==='research').reverse().slice(0,100).map((run:any)=>({id:run.id}));}};}};}
export function cacheGet(url:string){const {platform,evidenceStore}=context();for(const run of platform.listRuns().filter((r:any)=>r.kind==='research'))for(const fetch of run.research?.fetches??[])try{const e=evidenceStore.get(fetch.evidenceId);if(e.finalUrl===url)return {body:e.text};}catch{}return null;}
