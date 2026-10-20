// Offline projection over the existing Wagalo-validated draft and durable
// support job. Reuse exact source/review snapshot validation; no new worker.
import {z} from 'zod';
import {validateClaims} from './vendor/wagalo/claims.ts';
import {digest,retainedSupportPassage,supportCitationBinding} from './support-snapshot.ts';
import {projectQuestionCoverage,questionScope,validateQuestionCoverage} from './question-coverage.ts';
const id=z.string().trim().min(1).max(200),unique=(v:any[])=>new Set(v).size===v.length;
export const supportAdmissionSchema=z.object({synthesisRunId:id,assessmentRunIds:z.array(id).min(1).max(8).refine(unique)}).strict();
const dimensions=['support','entity','date','conditionalWording','attribution','contradictions'];
const fail=()=>{throw Error('ASSESSMENT_STALE_OR_INVALID');};
export function createSupportAdmission(options:any){
 const {synthesisJobs,supportJobs}=options;
 function read(raw:any){
  const input=supportAdmissionSchema.parse(raw),job=synthesisJobs.get(input.synthesisRunId),draft=synthesisJobs.result(input.synthesisRunId);
  if(job.kind!=='synthesis'||job.status!=='SUCCEEDED'||draft.executionStatus!=='SUCCEEDED'||draft.ok!==true||!Array.isArray(draft.claims)||draft.claims.length>30||!Array.isArray(draft.sources)||draft.sources.length>1500)throw Object.assign(Error('An existing successful cited draft is required'),{code:'ADMISSION_DRAFT_NOT_AVAILABLE'});
  validateClaims({claims:draft.claims},new Set(draft.sources.map((p:any)=>p.evidenceId)));
  const sources=new Map<string,any>();for(const p of draft.sources){if(typeof p.passageId!=='string'||sources.has(p.passageId))throw Object.assign(Error('Ambiguous retained passage identity'),{code:'ADMISSION_DRAFT_INVALID'});sources.set(p.passageId,p);}
  const claims=draft.claims.map((c:any,index:number)=>{if(!Array.isArray(c.citations)||!c.citations.length||c.citations.length>12)throw Error('ADMISSION_DRAFT_INVALID');const passageIds=c.citations.map((p:any)=>{const canonical=sources.get(p.passageId);if(!canonical||!supportCitationBinding(p,canonical)||!c.evidenceIds.includes(canonical.evidenceId)||!c.evidenceIds.includes(p.evidenceId))throw Error('ADMISSION_DRAFT_INVALID');return p.passageId;});const value={index,text:c.text,evidenceIds:c.evidenceIds,passageIds};return {...value,claimId:'C'+(index+1),claimHash:digest(JSON.stringify(value))};});
  const selected:any[]=[],issues:any[]=[];
  for(const assessmentRunId of input.assessmentRunIds){try{
   const run=supportJobs.get(assessmentRunId),output=supportJobs.result(assessmentRunId);
   if(run.kind!=='claim-assessment'||run.status!=='SUCCEEDED'||output.executionStatus!=='SUCCEEDED'||output.ok!==true||run.synthesisRunId!==input.synthesisRunId||output.synthesisRunId!==input.synthesisRunId||output.modelJudgement!==true||output.semanticSupportVerified!==false||output.qualityGatePassed!==false||output.mechanical?.referencesValidated!==true||output.mechanical?.quotesMatched!==true||!output.invocation?.id||output.invocation.status!=='SUCCEEDED'||run.invocationReceiptId!==output.receiptId||output.receiptId!==output.invocation.id||output.invocation.routeId!==run.routeId||!Array.isArray(output.claims)||output.claims.length<1||output.claims.length>12||!Array.isArray(output.assessments)||output.assessments.length!==output.claims.length||!unique(output.assessments.map((a:any)=>a.claimId)))fail();
   const scope=output.reviewedScope,declared=run.input?.reviewedScope;
   if(!scope||!declared||scope.label!==declared.label||JSON.stringify(scope.evidenceIds)!==JSON.stringify(declared.evidenceIds)||JSON.stringify(scope.passageIds)!==JSON.stringify(declared.passageIds)||!Array.isArray(scope.passages)||scope.passages.length!==scope.passageIds.length||scope.passages.length>64)fail();
   const passages=scope.passageIds.map((pId:string)=>{const p=sources.get(pId);if(!p||!scope.evidenceIds.includes(p.evidenceId))fail();return retainedSupportPassage(p,options);});
   if(scope.evidenceIds.some((eId:string)=>!passages.some((p:any)=>p.evidenceId===eId)))fail();
   const currentScope={...declared,passages,scope:'explicit-retained-passages-only',outsideScopePassageIds:[...sources.keys()].filter(pId=>!declared.passageIds.includes(pId)),semanticSupportVerified:false},scopeHash=digest(JSON.stringify(currentScope));
   if(scopeHash!==run.scopeHash||scopeHash!==output.scopeHash||digest(JSON.stringify(scope))!==scopeHash)fail();
   if(JSON.stringify(run.claimHashes)!==JSON.stringify(output.claims.map((c:any)=>c.claimHash)))fail();
   const entries=output.assessments.map((a:any)=>{const retained=output.claims.find((c:any)=>c.claimId===a.claimId),current=claims.find((c:any)=>c.claimId===a.claimId);if(!retained||!current||digest(JSON.stringify(retained))!==digest(JSON.stringify(current))||a.claimHash!==current.claimHash||a.claimText!==current.text||a.modelJudgement!==true||a.semanticSupportVerified!==false||!['supported','contradicted','not-found-in-reviewed-sources','ungrounded'].includes(a.outcome)||typeof a.reason!=='string'||!a.reason.length||a.reason.length>1500||!Array.isArray(a.references)||a.references.length>12||!a.dimensions||Object.keys(a.dimensions).length!==6)fail();
    const checkRef=(r:any)=>{const p=passages.find((p:any)=>p.passageId===r.passageId);if(!p||!Number.isSafeInteger(r.start)||!Number.isSafeInteger(r.end)||r.start<0||r.end<=r.start||r.end>p.text.length||typeof r.quote!=='string'||r.quote.length>2000||p.text.slice(r.start,r.end)!==r.quote||r.evidenceId!==p.evidenceId||r.absoluteStart!==p.start+r.start||r.absoluteEnd!==p.start+r.end||r.offsetScope!==p.offsetScope||r.sourceBindingHash!==p.bindingHash||r.quoteHash!==digest(r.quote)||r.page!==p.page||r.pageImageHash!==p.pageImageHash)fail();};
    a.references.forEach(checkRef);for(const name of dimensions){const f=a.dimensions[name];if(!f||!['consistent','inconsistent','not-established','not-applicable'].includes(f.status)||typeof f.reason!=='string'||!f.reason.length||f.reason.length>1000||!Array.isArray(f.references)||f.references.length>8)fail();f.references.forEach(checkRef);}
    if(a.outcome==='supported'&&(!a.references.length||a.dimensions.support.status!=='consistent'||dimensions.some(name=>!['consistent','not-applicable'].includes(a.dimensions[name].status))))fail();
    return {assessmentRunId,receiptId:output.receiptId,scopeHash,claim:current,assessment:a};});
   const questionCoverage=output.questionCoverage?validateQuestionCoverage(output.questionCoverage,questionScope(draft),output.claims,output.assessments):null;
   if(questionCoverage&&run.questionHash!==questionCoverage.questionHash)fail();
   selected.push({assessmentRunId,receiptId:output.receiptId,scopeHash,reviewedScope:currentScope,questionCoverage,entries});
  }catch{issues.push({assessmentRunId,reason:'ASSESSMENT_STALE_OR_INVALID'});}}
  const admitted:any[]=[],withheld:any[]=[];
  for(const claim of claims){const entries=selected.flatMap(s=>s.entries).filter(e=>e.claim.claimId===claim.claimId),reasons:string[]=[];
   if(issues.length)reasons.push('ASSESSMENT_STALE_OR_INVALID');if(!entries.length)reasons.push('UNASSESSED');
   if(entries.length>1){reasons.push('REPEATED_SELECTED_JUDGEMENTS');if(new Set(entries.map(e=>e.assessment.outcome)).size>1)reasons.push('CONFLICTING_SELECTED_ASSESSMENTS');}
   for(const e of entries)if(e.assessment.outcome!=='supported')reasons.push('VERDICT_'+e.assessment.outcome.toUpperCase().replaceAll('-','_'));
   if(reasons.length){withheld.push({claimId:claim.claimId,index:claim.index,claimHash:claim.claimHash,claimText:claim.text,reasons:[...new Set(reasons)],judgements:entries.map(e=>({assessmentRunId:e.assessmentRunId,receiptId:e.receiptId,scopeHash:e.scopeHash,outcome:e.assessment.outcome,reason:e.assessment.reason}))});continue;}
   const e=entries[0],passageIds=[...new Set(e.assessment.references.map((r:any)=>r.passageId))],citations=passageIds.map(pId=>sources.get(pId));if(citations.some((p:any)=>!p))fail();admitted.push({claimId:claim.claimId,index:claim.index,claimHash:claim.claimHash,text:claim.text,evidenceIds:[...new Set(citations.map(p=>p.evidenceId))],citations,contextualReferences:e.assessment.references.map((r:any)=>({...r})),contextualDimensionReferences:Object.fromEntries(Object.entries(e.assessment.dimensions).map(([name,f]:any)=>[name,f.references.map((r:any)=>({...r}))])),assessmentRunId:e.assessmentRunId,receiptId:e.receiptId,scopeHash:e.scopeHash,assessment:e.assessment,support:'model-assessed-supported-candidate',modelJudgement:true,semanticSupportVerified:false,certifiedTruth:false});
  }
  return {ok:true,status:'PARTIAL',outcomeScope:'model-assessed-supported-candidates',synthesisRunId:input.synthesisRunId,assessmentRunIds:input.assessmentRunIds,policy:'exactly-one-current-supported-selected-judgement-per-claim; withhold-all-on-invalid-selected-assessment',answer:admitted.length?admitted.map(c=>c.text+' '+c.evidenceIds.map((id:string)=>'['+id+']').join(' ')).join('\n\n'):null,claims:admitted,withheld,questionCoverage:projectQuestionCoverage(draft,selected,admitted),assessmentIssues:issues,reviewedScopes:selected.map(({entries,...s})=>s),coverage:{totalClaims:claims.length,admittedClaims:admitted.length,withheldClaims:withheld.length,globalComplete:false},originalDraft:{status:draft.status??null,omissions:draft.omissions??[],accessGaps:draft.accessGaps??[],requirements:draft.requirements??[],contradictions:draft.contradictions??[]},modelJudgement:true,semanticSupportVerified:false,certifiedTruth:false,qualityGatePassed:false,warnings:['OFFLINE_PROJECTION_NO_NEW_MODEL_CALL','MODEL_JUDGEMENT_NOT_CERTIFIED_TRUTH','ONLY_EXPLICIT_SELECTED_REVIEWED_SCOPES','PARTIAL_SCOPE_NEVER_GLOBAL_COMPLETE']};
 }
 return {read};
}
