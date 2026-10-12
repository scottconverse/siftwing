// Existing Platform entity storage; historical receipts never qualify an executor.
import {createHash,randomUUID} from 'node:crypto';
import {z} from 'zod';
const hash=z.string().regex(/^[a-f0-9]{64}$/),integer=z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
export const strongerQualificationContextSchema=z.object({boxId:z.string().regex(/^[A-Za-z0-9_-]{1,100}$/).nullable(),environmentHash:hash.nullable(),resourceEnvelope:z.object({maxRssBytes:integer,minAvailableBytes:integer,timeoutMs:z.number().int().min(1).max(3600000)}).strict()}).strict();
const querySchema=z.object({engine:z.enum(['paddle','chandra']),transport:z.enum(['native','http']),modelId:z.string().min(1).max(300)}).strict();
export const strongerQualificationRequestSchema=querySchema.extend({context:strongerQualificationContextSchema,attemptedAt:z.string().datetime({offset:true}).nullable().default(null)}).strict();
const sha=(v:any)=>createHash('sha256').update(v).digest('hex');
const fault=()=>Error('OCR_QUALIFICATION_RECEIPT_INVALID');
function measurement(bytes:Buffer,context:any){
 if(!Buffer.isBuffer(bytes)||!bytes.length||bytes.length>2000000)throw fault();let raw;try{raw=JSON.parse(bytes.toString('utf8'));}catch{throw fault();}
 if(!raw||typeof raw!=='object'||Array.isArray(raw))throw fault();
 const counters:any={};for(const k of ['observedPeakRssBytes','maxRssBytes','minAvailableBytes','availableBeforeAttempt','timeoutMs'])if(raw[k]!==undefined)counters[k]=integer.parse(raw[k]);
 for(const k of ['maxRssBytes','minAvailableBytes','timeoutMs'])if(counters[k]!==undefined&&counters[k]!==context.resourceEnvelope[k])throw fault();
 if(raw.status==='native-attempt-resource-blocked'){
  if(raw.executionVerified!==false||raw.outputProduced!==false||!Number.isSafeInteger(raw.exitCode)||!Number.isSafeInteger(counters.observedPeakRssBytes)||!Number.isSafeInteger(counters.maxRssBytes)||counters.observedPeakRssBytes<=counters.maxRssBytes)throw fault();
  return {status:'RESOURCE_BLOCKED',reasonCode:'RSS_BUDGET_EXCEEDED',reason:'Retained attempt exceeded its declared worker RSS cap before output; memory needed for completion remains unknown.',counters,observedExecution:false,outputProduced:false};
 }
 if(raw.status==='native-package-missing'&&raw.executionVerified===false&&raw.outputProduced===false)return {status:'PACKAGE_MISSING',reasonCode:'PACKAGE_MISSING_AT_ATTEMPT',reason:'A retained package-discovery attempt reported missing packages; current installation is not probed.',counters,observedExecution:false,outputProduced:false};
 if(raw.status==='completed'&&raw.executionVerified===true&&raw.outputProduced===true)return {status:'COMPLETED_OBSERVED',reasonCode:'RETAINED_EXECUTION_ONLY',reason:'Retained attempt reported output; current executor readiness and OCR accuracy are not certified.',counters,observedExecution:true,outputProduced:true};
 if(raw.status==='attempt-failed'&&raw.executionVerified===false&&raw.outputProduced===false)return {status:'ATTEMPT_FAILED',reasonCode:'RETAINED_ATTEMPT_FAILED',reason:'Retained attempt failed without output; current execution is not probed.',counters,observedExecution:false,outputProduced:false};
 throw fault();
}
export function createStrongerQualificationStore({platform,context}:any){
 if(typeof platform?.all!=='function'||typeof platform?.save!=='function')throw Error('Qualification store requires existing Platform');
 const current=context===undefined?null:strongerQualificationContextSchema.parse(context);
 const invariant={provenance:'operator-recorded-historical-receipt',currentExecutorQualified:false,executionVerified:false,selected:false,unavailableOnThisBox:null,modelIdentityVerified:false,modelBinding:'operator-declared',autoInstall:false,autoLoad:false,accuracyVerified:false};
 function project(row:any){try{
  const input=strongerQualificationRequestSchema.parse(row.input),bytes=Buffer.from(row.receiptBase64,'base64');
  if(bytes.length!==row.receiptBytes||sha(bytes)!==row.receiptHash)throw fault();const measured=measurement(bytes,input.context);
  const {context:retained,...identity}=input;
  return {...identity,id:row.id,recordedAt:row.recordedAt,...measured,...invariant,receiptHash:row.receiptHash,receiptBytes:row.receiptBytes,applicability:current&&current.boxId&&current.environmentHash&&retained.boxId&&retained.environmentHash&&JSON.stringify(retained)===JSON.stringify(current)?'current-context-match':'historical-only',currentHardwareProbed:false};
 }catch{return {id:row.id,status:'RECEIPT_INVALID',reasonCode:'RETAINED_RECEIPT_MISMATCH',reason:'Retained qualification receipt failed validation; no readiness claim admitted.',...invariant,applicability:'historical-only'};}}
 return {
  record(raw:any,receiptBytes:Buffer){const input=strongerQualificationRequestSchema.parse(raw);measurement(receiptBytes,input.context);const sequence=platform.all('ocrQualification').reduce((n:number,r:any)=>Math.max(n,r.sequence??0),0)+1;const row={id:randomUUID(),sequence,input,receiptHash:sha(receiptBytes),receiptBytes:receiptBytes.length,receiptBase64:receiptBytes.toString('base64'),recordedAt:new Date().toISOString()};platform.save('ocrQualification',row);return project(row);},
  read(raw:any){const query=querySchema.parse(raw),row=platform.all('ocrQualification').filter((r:any)=>r.input?.engine===query.engine&&r.input?.transport===query.transport&&r.input?.modelId===query.modelId).sort((a:any,b:any)=>b.sequence-a.sequence)[0];return row?project(row):{...query,status:'NOT_ATTEMPTED',reasonCode:'NO_RETAINED_ATTEMPT',reason:'No qualification attempt recorded for this exact engine, transport and model.',...invariant,applicability:'none'};},
  list(){return platform.all('ocrQualification').sort((a:any,b:any)=>b.sequence-a.sequence).map(project);}
 };
}
