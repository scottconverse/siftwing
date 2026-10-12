// Glue over the existing Crawlee-derived Platform and Wagalo-derived job records.
// Monitoring never calls an engine, model, worker, hardware probe or host app.
const states=['READY','RUNNING','SUCCEEDED','FAILED','ABORTED','TIMED-OUT','PAUSED'];
const kinds=['browser','research','document','document-enhancement','synthesis','claim-assessment','question'];
const stages=['queued','research','documents','ocr','synthesis','support','finished','interrupted','cancelled','extracting','starting','rendering','browser'];
const choose=(value,allowed)=>allowed.includes(value)?value:'unknown';
const timestamp=value=>typeof value==='string'&&Number.isFinite(Date.parse(value))?new Date(value).toISOString():null;
const identity=value=>typeof value==='string'&&/^[A-Za-z0-9_-]{1,100}$/.test(value)?value:null;
const sourceTime=run=>timestamp(run.finishedAt)??timestamp(run.updatedAt)??timestamp(run.startedAt)??timestamp(run.createdAt);
const interrupted=run=>run.error?.code==='INTERRUPTED'||run.statusMessage==='Service interrupted; rerun explicitly';
export function createStatusProjection({platform,now=Date.now}){
 if(typeof platform?.listRuns!=='function')throw Error('Status projection requires the existing platform');
 return {read(args={}){
  if(!args||Object.keys(args).some(key=>key!=='limit'))throw Error('Invalid status arguments');
  const limit=args.limit??50;if(!Number.isInteger(limit)||limit<1||limit>200)throw Error('Status limit must be 1..200');
  const observedAt=new Date(now()).toISOString(),runs=platform.listRuns();if(!Array.isArray(runs))throw Error('Invalid persisted job roster');
  const counts=Object.fromEntries([...states,'unknown'].map(state=>[state,0]));
  for(const run of runs)counts[choose(run.status,states)]++;
  const recent=[...runs].sort((a,b)=>(Date.parse(sourceTime(b))||0)-(Date.parse(sourceTime(a))||0)).slice(0,limit);
  return {schemaVersion:1,source:'siftwing-persisted-jobs',observedAt,service:{reachable:true,readOnly:true,liveWorkerLivenessVerified:false},
   totalJobs:runs.length,counts,activeJobs:counts.RUNNING,queuedJobs:counts.READY,interruptedJobs:runs.filter(interrupted).length,jobsTruncated:runs.length>limit,
   ocrQualificationHistory:platform.ocrQualifications?.list?.()??[],ocrQualificationScope:'retained historical attempts; no live executor or hardware probe',
   configuration:structuredClone(platform.runtimeConfiguration??{configured:false,scope:'not-attached'}),
   jobs:recent.map(run=>({id:identity(run.id),kind:choose(run.kind??'actor',[...kinds,'actor']),status:choose(run.status,states),outcome:run.outcome==null?null:choose(run.outcome,['COMPLETE','PARTIAL','FAILED']),stage:choose(run.progress?.stage,stages),sourceUpdatedAt:sourceTime(run),interrupted:interrupted(run),gapCount:Array.isArray(run.gaps)?run.gaps.length:null})),
   capabilities:{browser:typeof platform.browserJobs?.create==='function',research:typeof platform.research?.create==='function',documents:typeof platform.documentJobs?.create==='function',synthesis:typeof platform.synthesisJobs?.create==='function',questions:typeof platform.questionJobs?.create==='function',scope:'attached-controllers-only',dependencyHealth:'not-probed'}};
 }};
}
// Consumer helper: a cached job is never represented as currently active after
// loss of reachability or freshness. Source observation time survives failure.
export function classifyStatusSample(sample,{now=Date.now(),reachable=false,maxAgeMs=15000}={}){
 if(!Number.isFinite(now)||!Number.isFinite(maxAgeMs)||maxAgeMs<1)throw Error('Invalid status clock or freshness budget');
 const at=timestamp(sample?.observedAt),age=at?now-Date.parse(at):null;
 const present=sample?.schemaVersion===1&&sample?.source==='siftwing-persisted-jobs'&&age!==null&&age>=0;
 const current=present&&reachable===true&&age<=maxAgeMs;
 return {state:current?'current':present?'stale':'down',reachable:reachable===true,observedAt:present?at:null,ageMs:present?age:null,
  activeJobs:current&&Number.isSafeInteger(sample.activeJobs)?sample.activeJobs:null,
  lastObservedActiveJobs:present&&Number.isSafeInteger(sample.activeJobs)?sample.activeJobs:null,
  liveWorkerLivenessVerified:false};
}
