// Glue over Wigolo entity-gap detection and the existing retained claim assessment.
// Coverage is a bounded model judgement, never proof of exhaustive discovery.
import {z} from 'zod';
import {deriveRequirements} from '../research/requirements.ts';
import {digest} from './support-snapshot.ts';
import {detectEntityGaps} from '../research/vendor/wigolo/entity-extractor.ts';
export const questionCoverageSchema=z.object({questionHash:z.string().regex(/^[a-f0-9]{64}$/),parts:z.array(z.object({part:z.string().trim().min(1).max(1000),status:z.enum(['answered','partly-answered','conflicting','not-established']),reason:z.string().trim().min(1).max(1000),claimIds:z.array(z.string().min(1).max(200)).max(12)}).strict()).min(1).max(12)}).strict();
export function questionScope(draft:any){
 return {question:typeof draft.question==='string'?draft.question:'',requirements:(draft.requirements??[]).slice(0,20).map((row:any)=>String(row.label??'')).filter(Boolean)};
}
export function requestedQuestionParts(scope:any){
 // Reuse Wagalo's explicit requirement clauses. Split only a new interrogative,
 // not noun lists such as "date and time" or a proper name containing "and".
 return [...new Set([scope.question,...(scope.requirements??[])].filter(Boolean).flatMap((text:string)=>deriveRequirements(text).flatMap(part=>part.split(/\s+(?:and|also)\s+(?=(?:what|when|where|who|why|how|which)\b)/i))).map(part=>part.trim().replace(/[?!.;]+$/u,'')))].slice(0,12);
}
const coveragePartKey=(text:string)=>text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
export function validateQuestionCoverage(raw:any,scope:any,claims:any[],assessments:any[]=[]){
 if(raw===undefined)return null; // Older assessments remain readable, without a coverage claim.
 const parsed=questionCoverageSchema.parse(raw),hash=digest(JSON.stringify(scope));
 if(parsed.questionHash!==hash)throw Object.assign(Error('Question coverage belongs to another question'),{code:'ASSESSMENT_QUESTION_MISMATCH'});
 for(const part of parsed.parts){
  if(new Set(part.claimIds).size!==part.claimIds.length||part.claimIds.some(id=>!claims.some(claim=>claim.claimId===id))||part.status!=='not-established'&&!part.claimIds.length)
   throw Object.assign(Error('Question coverage requires current assessed claim identities'),{code:'ASSESSMENT_COVERAGE_MISMATCH'});
  if(part.status==='conflicting'&&!part.claimIds.some(id=>assessments.some(row=>row.claimId===id&&row.outcome==='contradicted'&&row.references?.length)))
   throw Object.assign(Error('Conflicting coverage requires a contradicted claim with validated references'),{code:'ASSESSMENT_COVERAGE_MISMATCH'});
 }
 return parsed;
}
export function projectQuestionCoverage(draft:any,judgements:any[],admitted:any[]){
 const scope=questionScope(draft),hash=digest(JSON.stringify(scope));
 const candidates=judgements.filter(row=>row.questionCoverage?.questionHash===hash);
 let parts:any[]=[];
 if(candidates.length===1){
  const allowed=new Set(admitted.map(claim=>claim.claimId));
  parts=candidates[0].questionCoverage.parts.map((part:any)=>{
   const supported=part.claimIds.filter((id:string)=>allowed.has(id));
   const status=part.status==='conflicting'?part.status:part.status==='not-established'?part.status:supported.length===part.claimIds.length?part.status:supported.length?'partly-answered':'not-established';
   const assessedClaimIds=[...part.claimIds];
   const evidence=part.claimIds.flatMap((id:string)=>candidates[0].entries.filter((entry:any)=>entry.claim.claimId===id).flatMap((entry:any)=>entry.assessment.references.map((reference:any)=>({assessmentRunId:entry.assessmentRunId,claimId:id,...reference}))));
   return {...part,status,claimIds:supported,assessedClaimIds,evidence,reason:status!==part.status?part.reason+' Some required claims were withheld during admission.':part.reason};
  });
 }
 if(!parts.length)parts=[{part:scope.question||'Requested question',status:'not-established',reason:'No current assessment of question coverage is available.',claimIds:[]}];
 const required=requestedQuestionParts(scope);
 // A free-form judgement about one clause must not silently account for a
 // second clause. Ask for exact supplied part labels; older projections retain
 // their claims but expose any unaccounted request instead of claiming coverage.
 for(const requested of required){
  if(!parts.some(part=>coveragePartKey(part.part)===coveragePartKey(requested)))
   parts.push({part:requested,status:'not-established',reason:'This explicit requested part was not accounted for by the current coverage assessment.',claimIds:[]});
 }
 for(const gap of detectEntityGaps(scope.question,parts.map(part=>part.part)))
  parts.push({part:gap.entity,status:'not-established',reason:'A named subject from the question was not accounted for in the coverage assessment.',claimIds:[]});
 const states=parts.map(part=>part.status),status=states.includes('conflicting')?'conflicting':states.every(state=>state==='answered')?'answered':states.every(state=>state==='not-established')?'not-established':'partly-answered';
 return {status,parts,questionHash:hash,modelJudgement:candidates.length===1,scope:'selected-retained-claims-only',exhaustiveDiscovery:false,certifiedTruth:false};
}
