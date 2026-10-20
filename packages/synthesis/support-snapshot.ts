// Adapt exact retained-source/page/channel checks from synthesis/service.ts.
// Reuse current document and stronger-review APIs; never re-OCR or repair text.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {nativeOcrAdmission} from '../documents/retained-passages.ts';
export const digest=(value:any)=>createHash('sha256').update(value).digest('hex');
const fail=()=>{throw Object.assign(Error('Reviewed source, passage, page or attestation no longer matches retained evidence'),{code:'ASSESSMENT_SOURCE_MISMATCH'});};
// Bind a short M4 citation to its canonical retained passage without changing
// either stored record. Non-M4 citations retain their strict whole-passage match.
export function supportCitationBinding(citation:any, canonical:any) {
 if(!citation || !canonical) return false;
 const same = (key:string) => Object.hasOwn(citation,key) && Object.hasOwn(canonical,key) && JSON.stringify(citation[key]) === JSON.stringify(canonical[key]);
 const nonM4 = !('quote' in citation) && !('passageStart' in citation) && !('passageEnd' in citation);
 if(nonM4) return JSON.stringify(citation) === JSON.stringify(canonical);
 if(typeof citation.quote !== 'string' || !citation.quote.length) return false;
 if(typeof citation.passageId !== 'string' || citation.passageId !== canonical.passageId) return false;
 if(!Number.isSafeInteger(citation.passageStart) || !Number.isSafeInteger(citation.passageEnd)) return false;
 if(citation.passageStart !== canonical.start || citation.passageEnd !== canonical.end) return false;
 if(!Number.isSafeInteger(citation.start) || !Number.isSafeInteger(citation.end)) return false;
 if(citation.start < canonical.start || citation.end <= citation.start || citation.end > canonical.end) return false;
 if(citation.text !== citation.quote || canonical.text.slice(citation.start-canonical.start,citation.end-canonical.start) !== citation.quote) return false;
 return Object.keys(canonical).every((key:string)=>key === 'text' || key === 'start' || key === 'end' || same(key)) && Object.keys(citation).every((key:string)=>key === 'text' || key === 'start' || key === 'end' || key === 'quote' || key === 'passageStart' || key === 'passageEnd' || same(key));
}
export function retainedSupportPassage(p:any,{evidenceStore,documentJobs,documents,enhancementJobs}:any){
 if(!p||typeof p.passageId!=='string'||typeof p.evidenceId!=='string'||typeof p.text!=='string'||!p.text.length||p.text.length>12000||!Number.isSafeInteger(p.start)||!Number.isSafeInteger(p.end)||p.start<0||p.end-p.start!==p.text.length)fail();
 const source=evidenceStore.get(p.evidenceId),bytes=evidenceStore.readBytes(p.evidenceId);
 if(bytes.length>50000000||digest(bytes)!==source.bytesHash||digest(source.text)!==source.textHash||p.bytesHash!==source.bytesHash||p.textHash!==source.textHash||p.sourceUrl!==source.sourceUrl||p.finalUrl!==source.finalUrl)fail();
 let pageImageHash=null,canonicalTextHash=null,review=null,machineOcrAdmission=null,offsetScope='retained-source-text';
 if(p.enhancementRunId){
  const bundle=enhancementJobs?.reviewedPacket(p.enhancementRunId),span=bundle?.passages.find((s:any)=>s.variantId===p.variantId&&s.page===p.page&&s.start===p.start&&s.end===p.end&&s.text===p.text&&s.ocrReview.id===p.ocrReview?.id);
  if(!span||bundle.run.evidenceId!==source.id||bundle.run.originalBytesHash!==source.bytesHash||p.nativeResponseHash!==span.nativeResponseHash||p.routeHash!==span.routeHash||p.variantTextHash!==span.textHash||p.offsetScope!=='retained-stronger-page-text')fail();
  pageImageHash=span.pageImageHash;canonicalTextHash=span.textHash;review=span.ocrReview;offsetScope=p.offsetScope;
 }else if(p.documentRunId){
  const job=documentJobs?.get(p.documentRunId),canonical=documents?.get(p.documentId),output=documentJobs?.result(p.documentRunId);
  if(job?.kind!=='document'||job.status!=='SUCCEEDED'||output?.executionStatus!=='SUCCEEDED'||job.documentId!==p.documentId||job.evidenceId!==source.id||job.originalBytesHash!==source.bytesHash||canonical?.documentId!==p.documentId||canonical.evidenceId!==source.id||canonical.runId!==job.id||canonical.originalBytesHash!==source.bytesHash||canonical.text!==output.text||!isDeepStrictEqual(canonical.passages,output.passages)||!isDeepStrictEqual(canonical.ledger,output.ledger)||digest(canonical.text)!==p.documentTextHash||canonical.text.slice(p.start,p.end)!==p.text||p.offsetScope!=='retained-document-text')fail();
  // Reconstruct the real channel ranges so identical text on another page cannot pass.
  let reconstructed='',parent;for(const entry of canonical.ledger.pages){if(entry.outcome==='skipped')continue;for(const [channel,field] of [['embedded','embeddedText'],['ocr','ocrText']]){const text=entry[field];if(!text.trim())continue;reconstructed+=`\n\n[Page ${entry.page} — ${channel}]\n`;const start=reconstructed.length;reconstructed+=text;if(entry.page===p.page&&channel===p.channel)parent={start,end:reconstructed.length,text,entry};}}
  if(reconstructed!==canonical.text||!parent||p.start<parent.start||p.end>parent.end)fail();
  if(p.channel==='ocr'){
   const range={page:p.page,start:parent.start,end:parent.end};
   const reviews=documents.getOcrReviews(p.documentId,range);
   if(p.machineOcrAdmission){
    const noReview=reviews.length===0&&documents.getOcrReview?.(p.documentId,range)===null;
    machineOcrAdmission=nativeOcrAdmission(parent.entry,{...parent,page:p.page},noReview);
    if(p.ocrReview||p.start!==parent.start||p.end!==parent.end||!machineOcrAdmission||!isDeepStrictEqual(machineOcrAdmission,p.machineOcrAdmission))fail();
   }else{review=reviews.find((r:any)=>r.id===p.ocrReview?.id&&r.start===p.start&&r.end===p.end);if(!review)fail();}
  }
  else if(p.channel!=='embedded'||parent.entry.outcome!=='extracted'||parent.text.slice(p.start-parent.start,p.end-parent.start)!==p.text)fail();
  const image=documentJobs.pageImage(job.id,p.page);pageImageHash=image.pageImageHash;if(image.originalBytesHash!==source.bytesHash||p.pageImage?.sha256&&p.pageImage.sha256!==pageImageHash)fail();canonicalTextHash=p.documentTextHash;offsetScope=p.offsetScope;
 }else if(p.end>source.text.length||source.text.slice(p.start,p.end)!==p.text)fail();
 const binding={passageId:p.passageId,evidenceId:source.id,start:p.start,end:p.end,offsetScope,passageHash:digest(p.text),sourceTextHash:source.textHash,originalBytesHash:source.bytesHash,page:p.documentRunId?p.page:null,pageImageHash,canonicalTextHash,documentRunId:p.documentRunId??null,enhancementRunId:p.enhancementRunId??null,variantId:p.variantId??null,nativeResponseHash:p.nativeResponseHash??null,routeHash:p.routeHash??null,reviewId:review?.id??null,reviewHash:review?digest(JSON.stringify(review)):null,...(machineOcrAdmission?{machineOcrAdmission}:{})};
 return {...binding,bindingHash:digest(JSON.stringify(binding)),text:p.text,sourceUrl:source.sourceUrl,finalUrl:source.finalUrl,sourceCompleteness:source.sourceCompleteness??null,retrievedAt:source.retrievedAt??null,pageVerification:!!p.documentRunId,semanticSupportVerified:false};
}
