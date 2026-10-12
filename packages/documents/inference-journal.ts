import {readFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {z} from 'zod';

const artifact=z.object({name:z.string().min(1).max(256).regex(/^[^\\/:\r\n]+$/),sha256:z.string().regex(/^[0-9a-f]{64}$/),bytes:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)}).strict();
const label=z.string().max(256),timestamp=z.string().max(64).datetime({offset:true});
const callSchema=z.object({
 id:z.number().int().min(1).max(2048),
 operation:z.enum(['onnxruntime.InferenceSession.run','docling.layout.forward','docling.tableformer.predict']),
 requestedArtifact:artifact.nullable().optional(),actualArtifact:artifact.nullable().optional(),
 requestedArtifacts:z.array(artifact).max(16).nullable().optional(),actualArtifacts:z.array(artifact).max(16).nullable().optional(),
 requestedModel:label.nullable().optional(),actualModel:label.nullable().optional(),nativeModelType:label.nullable().optional(),requestedModelType:label.nullable().optional(),
 artifactScope:label.optional(),backend:z.enum(['onnxruntime','torch']),providers:z.array(label).max(16).nullable(),
 device:z.string().max(32).regex(/^[a-z0-9:_-]+$/).nullable(),providerScope:label.optional(),
 effort:z.null(),usage:z.null(),cacheHit:z.null(),
 limits:z.object({maxSteps:z.number().int().min(0).max(1000000).nullable(),beamSize:z.number().int().min(0).max(1000000).nullable()}).strict().nullable(),
 startedAt:timestamp,finishedAt:timestamp.nullable(),elapsedMs:z.number().min(0).max(86400000).nullable(),
 status:z.enum(['RUNNING','SUCCEEDED','FAILED']),error:z.object({code:z.literal('NATIVE_INFERENCE_FAILED'),type:z.string().max(128).regex(/^[a-zA-Z0-9_]+$/)}).strict().nullable(),
}).strict();
const eventSchema=callSchema.extend({event:z.enum(['started','settled'])});
const immutable=(row:any)=>{const {finishedAt,elapsedMs,status,error,...identity}=row;return JSON.stringify(identity);};

// Reads only the owned worker's fixed journal filename after physical settlement.
// Malformed native output is a coverage gap, never an excuse to echo its contents.
export function readNativeInferenceJournal(directory:string){
 const calls=new Map<number,any>(),gaps=['WORKER_INTERRUPTED_OR_FAILED','COVERAGE_NOT_CERTIFIED'];
 const result=()=>({modelCalls:[...calls.values()].map(row=>row.status==='RUNNING'?{...row,status:'INTERRUPTED',error:{code:'NATIVE_SETTLEMENT_NOT_OBSERVED',type:null}}:row),modelCallsComplete:false,modelCallCoverage:{complete:false,scope:'retained-native-journal',gaps,recordedCalls:calls.size,maxCalls:2048,journal:'model-calls.jsonl',interruptedJournalMayContainRunning:true}});
 const file=join(directory,'model-calls.jsonl');
 try{
  if(statSync(file).size>8000000){gaps.push('JOURNAL_BYTE_LIMIT');return result();}
  const content=readFileSync(file,'utf8'),lines=content.split('\n');if(lines.at(-1)==='')lines.pop();
  if(lines.length>4096){gaps.push('JOURNAL_EVENT_LIMIT');return result();}
  for(let index=0;index<lines.length;index++){
   let decoded:any;
   try{decoded=JSON.parse(lines[index]);}catch{if(index===lines.length-1&&!content.endsWith('\n')){gaps.push('JOURNAL_TRUNCATED');break;}throw Error('INVALID');}
   const parsed=eventSchema.parse(decoded),{event,...row}=parsed,previous=calls.get(row.id);
   if(event==='started'){
    if(previous||row.id!==calls.size+1||row.status!=='RUNNING'||row.finishedAt!==null||row.elapsedMs!==null||row.error!==null)throw Error('INVALID');
    calls.set(row.id,row);
   }else{
    if(!previous||previous.status!=='RUNNING'||immutable(row)!==immutable(previous)||row.status==='RUNNING'||row.finishedAt===null||row.elapsedMs===null||(row.status==='FAILED')!==(row.error!==null))throw Error('INVALID');
    calls.set(row.id,row);
   }
  }
 }catch(error:any){calls.clear();gaps.push(error?.code==='ENOENT'?'JOURNAL_NOT_AVAILABLE':'JOURNAL_INVALID');}
 return result();
}
