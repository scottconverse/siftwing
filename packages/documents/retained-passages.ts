// Shared existing synthesis validation: indexing never makes OCR eligible.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
const failure=(code:string,message:string)=>Object.assign(Error(message),{code});
export function nativeOcrAdmission(entry:any,p:any,noReview:boolean){
 const cells=entry.ocrCells;
 const eligible=noReview&&entry.outcome==='extracted'&&['scanned','mixed'].includes(entry.kind)&&!entry.embeddedText.trim()&&Array.isArray(entry.warnings)&&entry.warnings.length===0&&entry.ocrReadingOrder?.qualified===true&&Array.isArray(cells)&&cells.length>0&&cells.length<=128&&p.text.length<=12000&&cells.every((cell:any)=>typeof cell.text==='string'&&cell.text.trim()&&Number.isFinite(cell.confidence)&&cell.confidence>=.9&&cell.confidence<=1&&(!cell.warnings||Array.isArray(cell.warnings)&&cell.warnings.length===0))&&cells.map((cell:any)=>cell.text).join('\n')===p.text&&entry.image?.file===`page-${p.page}.png`&&/^[0-9a-f]{64}$/.test(entry.image?.sha256??'');
 return eligible?{policy:'NATIVE_OCR_CONFIDENCE_AND_ORDER_V1',minimumConfidence:.9,reviewStatus:'NOT_HUMAN_REVIEWED'}:null;
}
export async function retainedDocumentPassages({documentRunIds,allowed,documentJobs,documents,evidenceStore,signal}:any){
 const args={documentRunIds},passages:any[]=[],omissions:any[]=[],documentCoverage:any[]=[];let totalPages=0;
 const documentMismatch=()=>{throw failure('DOCUMENT_LINK_MISMATCH','Retained document job, evidence, page or channel provenance does not match');};
   for(const documentRunId of args.documentRunIds??[]){
    signal.throwIfAborted();if(!documentJobs?.get||!documentJobs?.result||!documents?.get||!documents?.readPageImage||!evidenceStore.readBytes)documentMismatch();
    const job=await documentJobs.get(documentRunId),output=await documentJobs.result(documentRunId);signal.throwIfAborted();
    if(job.id!==documentRunId||job.kind!=='document'||job.status!=='SUCCEEDED'||output.executionStatus!=='SUCCEEDED'||!['COMPLETE','PARTIAL'].includes(output.status)||!allowed.has(job.evidenceId)||job.documentId!==output.documentId||job.evidenceId!==output.evidenceId||job.originalBytesHash!==output.originalBytesHash)documentMismatch();
    const source=evidenceStore.get(job.evidenceId),original=evidenceStore.readBytes(job.evidenceId);signal.throwIfAborted();
    if(source.id!==job.evidenceId||original.length>50000000||original.subarray(0,4).toString()!=='%PDF'||createHash('sha256').update(original).digest('hex')!==source.bytesHash||source.bytesHash!==job.originalBytesHash)documentMismatch();
    const canonical=await documents.get(job.documentId);signal.throwIfAborted();
    if(canonical.documentId!==job.documentId||canonical.runId!==job.id||canonical.evidenceId!==source.id||canonical.originalBytesHash!==source.bytesHash||!['COMPLETE','PARTIAL'].includes(canonical.status)||typeof canonical.text!=='string'||canonical.text.length>4000000||!Array.isArray(canonical.passages)||canonical.passages.length>1000||!isDeepStrictEqual(canonical.text,output.text)||!isDeepStrictEqual(canonical.passages,output.passages)||!isDeepStrictEqual(canonical.ledger,output.ledger))documentMismatch();
    const ledger=canonical.ledger;if(!Number.isInteger(ledger?.totalPages)||ledger.totalPages<1||ledger.totalPages>500||!Array.isArray(ledger.pages)||ledger.pages.length!==ledger.totalPages||new Set(ledger.pages.map((p:any)=>p.page)).size!==ledger.totalPages)documentMismatch();
    totalPages+=ledger.totalPages;if(totalPages>1000)throw failure('DOCUMENT_LINK_BUDGET','Attached document page count exceeds 1000');
    const documentTextHash=createHash('sha256').update(canonical.text).digest('hex');
    documentCoverage.push({documentRunId,documentId:job.documentId,evidenceId:source.id,status:output.status,totalPages:ledger.totalPages,documentTextHash,originalBytesHash:source.bytesHash,verificationScope:'retained-ledger-text-offsets',semanticSupportVerified:false});
    for(const page of ledger.pages){if(!Number.isInteger(page.page)||page.page<1||page.page>ledger.totalPages||!['extracted','uncertain','failed','skipped'].includes(page.outcome)||typeof page.embeddedText!=='string'||typeof page.ocrText!=='string'||page.interpretation!==null)documentMismatch();if(page.outcome!=='extracted')omissions.push({evidenceId:source.id,documentRunId,documentId:job.documentId,page:page.page,reason:'DOCUMENT_PAGE_'+page.outcome.toUpperCase()});}
    // Reuse worker.finalize_ledger's actual page/channel prefix and UTF-16
    // offsets. A matching slice alone cannot distinguish identical pages.
    let reconstructed='';const expectedOffsets=new Map<string,any>();
    for(const page of ledger.pages){if(page.outcome==='skipped')continue;for(const [channel,field] of [['embedded','embeddedText'],['ocr','ocrText']]){const content=page[field];if(!content.trim())continue;reconstructed+=`\n\n[Page ${page.page} — ${channel}]\n`;const start=reconstructed.length;reconstructed+=content;expectedOffsets.set(page.page+':'+channel,{start,end:reconstructed.length});}}
    if(reconstructed!==canonical.text)documentMismatch();
    const seen=new Set<string>();
    for(const p of canonical.passages){
     const entry=ledger.pages.find((page:any)=>page.page===p.page),key=p.page+':'+p.method,expected=expectedOffsets.get(key);
     if(!entry||!expected||p.start!==expected.start||p.end!==expected.end||!['embedded','ocr'].includes(p.method)||seen.has(key)||p.coordinateAccuracy!==(p.method==='embedded'?'page':'cell')||!Number.isSafeInteger(p.start)||!Number.isSafeInteger(p.end)||p.start<0||p.end<=p.start||p.end>canonical.text.length||typeof p.text!=='string'||canonical.text.slice(p.start,p.end)!==p.text||entry[p.method==='embedded'?'embeddedText':'ocrText']!==p.text)documentMismatch();seen.add(key);
      const omit=(start:number,end:number,reason:string)=>omissions.push({evidenceId:source.id,documentRunId,documentId:job.documentId,page:p.page,channel:p.method,start,end,offsetScope:'retained-document-text',documentTextHash,eligibleForSupportedFacts:false,reason});
      let variants:any[]=[{...p,ocrReview:null}];
      if(p.method==='ocr'){
       const reviews=documents.getOcrReviews?await documents.getOcrReviews(job.documentId,{page:p.page,start:p.start,end:p.end}):[];signal.throwIfAborted();
       if(!Array.isArray(reviews)||reviews.length>16)throw failure('DOCUMENT_REVIEW_SPAN_BUDGET','Reviewed OCR span count exceeds the per-page bound');
       variants=[];let cursor=p.start;
       for(const r of reviews){
        if(r?.decision!=='verified-exact'||r.criticalValuesChecked!==true||r.documentId!==job.documentId||r.documentRunId!==documentRunId||r.evidenceId!==source.id||r.page!==p.page||!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.start<cursor||r.end<=r.start||r.end>p.end||r.end-r.start>12000||r.parentStart!==p.start||r.parentEnd!==p.end||r.textHash!==documentTextHash||r.originalBytesHash!==source.bytesHash||r.pageImageHash!==entry.image?.sha256||r.method!=='visual-comparison'||!['human','agent'].includes(r.reviewerKind))documentMismatch();
        const text=canonical.text.slice(r.start,r.end);if(createHash('sha256').update(text).digest('hex')!==r.reviewedTextHash)documentMismatch();
        if(r.start>cursor)omit(cursor,r.start,'OCR_UNREVIEWED_RANGE');variants.push({...p,start:r.start,end:r.end,text,ocrReview:r});cursor=r.end;
       }
       // Automatic admission is a separate proof, never a synthetic review.
       // Starting with no variants above is essential: failing this proof must
       // not leave the default, unverified passage eligible.
       let noReview=false;
       if(!reviews.length&&documents.getOcrReview){
        try{noReview=(await documents.getOcrReview(job.documentId,{page:p.page,start:p.start,end:p.end}))===null;}
        catch{throw failure('DOCUMENT_REVIEW_STORE_UNAVAILABLE','OCR review decisions could not be validated');}
        signal.throwIfAborted();
       }
       const machine=nativeOcrAdmission(entry,p,noReview);
       if(machine){variants.push({...p,ocrReview:null,machineOcrAdmission:machine});cursor=p.end;}
       if(cursor<p.end)omit(cursor,p.end,reviews.length?'OCR_UNREVIEWED_RANGE':'OCR_FACTS_UNVERIFIED');
      }else if(p.eligibleForSupportedFacts!==true){omit(p.start,p.end,'DOCUMENT_FACTS_UNVERIFIED');continue;}
      for(const span of variants){
       if(entry.outcome!=='extracted'&&!span.ocrReview)continue;
       passages.push({...span,evidenceId:source.id,documentProvenance:{documentRunId,documentId:job.documentId,page:p.page,channel:p.method,documentTextHash,offsetScope:'retained-document-text',ledgerLocator:{documentRunId,documentId:job.documentId,page:p.page,channel:p.method},verificationScope:'retained-ledger-text-offsets',coordinateAccuracy:p.coordinateAccuracy,artifactImmutabilityVerified:false,...(span.ocrReview?{ocrReview:span.ocrReview,parentOcrPassage:{start:p.start,end:p.end}}:{}),...(span.machineOcrAdmission?{machineOcrAdmission:span.machineOcrAdmission}:{}),pageImage:entry.image?{file:entry.image.file,sha256:entry.image.sha256,width:entry.image.width,height:entry.image.height,dpi:entry.image.dpi}:null}});
      }
    }
    for(const page of ledger.pages)if(page.outcome!=='skipped')for(const [channel,field] of [['embedded','embeddedText'],['ocr','ocrText']])if(page[field].trim()&&!seen.has(page.page+':'+channel))documentMismatch();
   }

 return {passages,omissions,documentCoverage};
}
