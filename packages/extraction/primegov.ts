// Siftwing glue over the existing guarded acquisition and retained-evidence layers.
// URL contract inspected in the site's public _Upcoming.js on 2026-10-12;
// no portal script code is embedded or executed.
import { z } from 'zod';
const documentSchema=z.object({id:z.number().int().positive(),templateId:z.number().int().nullable().optional(),templateName:z.string().max(500),compileOutputType:z.number().int().min(1).max(3),link:z.string().max(8000).nullable().optional()});
const meetingSchema=z.object({id:z.number().int().positive(),title:z.string().min(1).max(2000),dateTime:z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})?$/),date:z.string().max(100).optional(),time:z.string().max(100).optional(),documentList:z.array(documentSchema).max(100)});
function target(raw:string){const url=new URL(raw);return url.hostname.endsWith('.primegov.com')?url:undefined;}
export function isPrimeGovPortalShell(raw:string,html:string){const url=target(raw);return Boolean(url&&/^\/public\/portal\/?$/i.test(url.pathname)&&/upcomingMeetingsTable/.test(html)&&/\/Scripts\/Custom\/Public\/_Upcoming\.js/i.test(html));}
const clean=(value:string)=>value.replace(/[\r\n\[\]\\]/g,' ').trim();
export function extractPrimeGovMeetings(raw:string,body:string){
 const url=target(raw);if(!url||url.pathname!=='/api/v2/PublicPortal/ListUpcomingMeetings')return undefined;
 let rows:z.infer<typeof meetingSchema>[];
 try{rows=z.array(meetingSchema).max(500).parse(JSON.parse(body));}catch{throw Object.assign(new Error('PrimeGov meeting listing is malformed or exceeds supported bounds'),{code:'PRIMEGOV_LISTING_INVALID'});}
 const lines=['# Current and upcoming meeting schedule','This listing establishes scheduled meetings and published document links, not votes or completed actions.'];
 for(const row of rows){
  lines.push(`\n## ${clean(row.title)} (meeting ${row.id})`,`Scheduled date/time as supplied: ${row.dateTime}`,`Displayed date/time: ${clean(row.date??'not supplied')} ${clean(row.time??'not supplied')}`);
  for(const doc of row.documentList){
   const key=doc.templateId&&doc.templateId>0?`meetingTemplateId=${doc.templateId}`:`compiledMeetingDocumentFileId=${doc.id}`;
   const path=doc.compileOutputType===3?`/Portal/Meeting?${key}`:`/Public/CompiledDocument?${key}&compileOutputType=${doc.compileOutputType}`;
   let link:URL;try{link=new URL(doc.link??path,url);}catch{continue;}
   if(!['http:','https:'].includes(link.protocol)||link.username||link.password)continue;
   // Acquisition guards independently validate any followed destination.
   lines.push(`[${clean(doc.templateName)}](${link.href.replaceAll('(','%28').replaceAll(')','%29')})`);
  }
 }
 if(!rows.length)lines.push('The endpoint returned an empty upcoming-meeting list. This does not establish that archived meetings or other records are absent.');
 return {text:lines.join('\n'),title:'PrimeGov upcoming meeting schedule',method:'primegov-upcoming-json',meetingListing:{status:rows.length?'records':'empty',count:rows.length,claimScope:'schedule-only',timezone:'unknown'},warnings:['SCHEDULE_NOT_ACTION_RECORD','SOURCE_TIMEZONE_NOT_INFERRED']};
}
