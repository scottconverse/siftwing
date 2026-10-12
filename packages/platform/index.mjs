import { DatabaseSync } from 'node:sqlite';
import { mkdirSync, realpathSync, writeFileSync, readFileSync, readdirSync, existsSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { resolve, relative, isAbsolute, join } from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { z } from 'zod';
import { CronExpressionParser } from 'cron-parser';
import { CreateActorSchema } from './vendor/actors.ts';
import { CreateWebhookSchema } from './vendor/webhooks.ts';
import { applyWebhookTemplate } from './vendor/apply-template.ts';
// Reuse the upstream constraints, but expose only the native backend's real
// capabilities. Container images, memory quotas, proxy secrets and retry
// policies belong to the future container runner and must not be ignored.
export const NativeActorSchema=CreateActorSchema.pick({name:true,title:true,description:true,version:true}).extend({
 entrypoint:z.string().min(1),
 defaultRunOptions:CreateActorSchema.shape.defaultRunOptions.unwrap().pick({timeoutSecs:true}).strict().optional(),
}).strict();
const taskSchema=z.object({name:z.string().min(1).max(200),actorId:z.string().uuid(),input:z.unknown().optional(),timeoutSecs:z.number().positive().max(86400).optional()});
const scheduleSchema=z.object({name:z.string().min(1).max(200),taskId:z.string().uuid(),cronExpression:z.string().max(200),timezone:z.string().max(50).optional(),isEnabled:z.boolean().optional(),overlapPolicy:z.literal('skip').optional(),now:z.string().datetime().optional()});

export class Platform {
 constructor({dataDir,actorRoot=resolve('fixtures/actors'),evidenceStore}) {
  this.dataDir=resolve(dataDir); this.actorRoot=realpathSync(actorRoot); mkdirSync(this.dataDir,{recursive:true});
  this.db=new DatabaseSync(join(this.dataDir,'platform.sqlite'));
  this.db.exec('PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS entities(kind TEXT NOT NULL,id TEXT PRIMARY KEY,body TEXT NOT NULL)');
  this.active=new Map();this.closed=false;
  this.evidence=evidenceStore;
  for(const run of this.listRuns())if(run.kind!=='research'&&run.status==='RUNNING')this.save('run',{...run,status:'FAILED',statusMessage:'Service interrupted; rerun explicitly',finishedAt:new Date().toISOString()});
  for(const run of this.listRuns())if(run.kind!=='research'&&run.status==='READY')this.startPreparedRun(run.id);
 }
 save(kind,item) {this.db.prepare('INSERT OR REPLACE INTO entities VALUES(?,?,?)').run(kind,item.id,JSON.stringify(item));return item;}
 all(kind) {return this.db.prepare('SELECT body FROM entities WHERE kind=? ORDER BY rowid').all(kind).map(r=>JSON.parse(r.body));}
 get(kind,id) {const r=this.db.prepare('SELECT body FROM entities WHERE kind=? AND id=?').get(kind,id);if(!r)throw new Error(`${kind} not found`);return JSON.parse(r.body);}
 createActor(value) {
  value=NativeActorSchema.parse(value);
  const entrypoint=realpathSync(resolve(this.actorRoot,value.entrypoint));const rel=relative(this.actorRoot,entrypoint);
  if(rel.startsWith('..')||isAbsolute(rel))throw new Error('Actor entrypoint must stay under the trusted Actor root');
  const sourceHash=createHash('sha256').update(readFileSync(entrypoint)).digest('hex');
  return this.save('actor',{...value,id:randomUUID(),entrypoint,sourceHash,createdAt:new Date().toISOString()});
 }
 listActors(){return this.all('actor');}
 createTask(value){value=taskSchema.parse(value);this.get('actor',value.actorId);return this.save('task',{...value,id:randomUUID()});}
 listTasks(){return this.all('task');}
 async runTask(id,overrides={}){const task=this.get('task',id);return this.runActor(task.actorId,{input:task.input,timeoutSecs:task.timeoutSecs,...Object.fromEntries(Object.entries(overrides).filter(([,v])=>v!==undefined)),taskId:id});}
 async runActor(actorId,options={}){
  return this.startPreparedRun(this.prepareRun(actorId,options).id);
 }
 prepareRun(actorId,options={}){
  const actor=this.get('actor',actorId);const timeoutSecs=options.timeoutSecs??actor.defaultRunOptions?.timeoutSecs??60;
  if(createHash('sha256').update(readFileSync(actor.entrypoint)).digest('hex')!==actor.sourceHash)throw new Error('Actor source revision changed; register the new revision explicitly');
  if(!Number.isFinite(timeoutSecs)||timeoutSecs<=0||timeoutSecs>86400)throw new Error('timeoutSecs must be positive and at most 86400');
  const id=randomUUID(), storage=join(this.dataDir,'runs',id);mkdirSync(join(storage,'key_value_stores','default'),{recursive:true});
  writeFileSync(join(storage,'key_value_stores','default','INPUT.json'),JSON.stringify(options.input??{}));
  return this.save('run',{id,actorId,actorName:actor.name,sourceHash:actor.sourceHash,input:options.input??{},taskId:options.taskId,scheduleId:options.scheduleId,status:'READY',createdAt:new Date().toISOString(),timeoutSecs,storage});
 }
 startPreparedRun(id){
  const run=this.getRun(id);if(run.status!=='READY')throw new Error('Only READY work can be dispatched');
  const actor=this.get('actor',run.actorId),storage=run.storage,timeoutSecs=run.timeoutSecs;
  if(createHash('sha256').update(readFileSync(actor.entrypoint)).digest('hex')!==run.sourceHash){this.save('run',{...run,status:'FAILED',statusMessage:'Actor source revision changed before dispatch'});return this.getRun(id);}
  run.status='RUNNING';run.startedAt=new Date().toISOString();this.save('run',run);
  const env={...process.env,APIFY_LOCAL_STORAGE_DIR:storage,CRAWLEE_STORAGE_DIR:storage,APIFY_PURGE_ON_START:'false',CRAWLEE_PURGE_ON_START:'false'};
  delete env.APIFY_IS_AT_HOME;
  const child=spawn(process.execPath,['--import',new URL('./guardian.mjs',import.meta.url).href,actor.entrypoint],{cwd:this.actorRoot,windowsHide:true,env,stdio:['ignore','pipe','pipe','ipc'],detached:process.platform!=='win32'});
  run.pid=child.pid;this.save('run',run);
  const state={child,reason:null};this.active.set(id,state);
  const log=b=>{const text=(run.logs??'')+b.toString();run.logs=text.slice(-1000000);if(text.length>1000000)run.logsTruncated=true;this.save('run',run);};child.stdout.on('data',log);child.stderr.on('data',log);
  state.timer=setTimeout(()=>{state.reason='TIMED-OUT';this.killTree(child.pid);},timeoutSecs*1000);
  state.done=new Promise(resolveDone=>{
   const finish=async(code,error)=>{if(state.finished)return;state.finished=true;clearTimeout(state.timer);run.status=state.reason??(code===0?'SUCCEEDED':'FAILED');run.finishedAt=new Date().toISOString();run.exitCode=code; if(error)run.statusMessage=error.message;
    if(run.status==='SUCCEEDED'&&this.onRunComplete){try{run.evidenceIds=await this.onRunComplete(run,this.getDataset(id));}catch(e){run.evidenceErrors=[e.message];}}
    else if(run.status==='SUCCEEDED'&&this.evidence){run.evidenceIds=[];run.evidenceErrors=[];for(const row of this.getDataset(id))if(row.sourceUrl&&row.bytesBase64&&typeof row.text==='string')try{const item=this.evidence.acquire({sourceUrl:row.sourceUrl,finalUrl:row.finalUrl,bytes:Buffer.from(row.bytesBase64,'base64'),text:row.text,contentType:row.contentType,runId:id,retrievedAt:row.retrievedAt,completeness:row.completeness??'partial'});run.evidenceIds.push(item.id);}catch(e){run.evidenceErrors.push(e.message);}}
    this.db.exec('BEGIN IMMEDIATE');try{this.save('run',run);this.queueWebhooks(run);this.db.exec('COMMIT');}catch(e){this.db.exec('ROLLBACK');throw e;}this.active.delete(id);resolveDone(run);};
   child.on('error',e=>finish(null,e));child.on('close',code=>finish(code));
  });
  return this.getRun(id);
 }
 killTree(pid){if(!pid)return;if(process.platform==='win32'){spawn('taskkill',['/PID',String(pid),'/T','/F'],{windowsHide:true,stdio:'ignore'});}else{try{process.kill(-pid,'SIGKILL');}catch(e){if(e.code!=='ESRCH')throw e;}}}
 getRun(id){return this.get('run',id);}
 listRuns(){return this.all('run');}
 async abortRun(id){if(this.getRun(id).kind==='research'&&this.research)return this.research.cancel(id);const state=this.active.get(id);if(state){state.reason='ABORTED';this.killTree(state.child.pid);await state.done;}return this.getRun(id);}
 getDataset(id){const run=this.getRun(id),dir=join(run.storage,'datasets','default');if(!existsSync(dir))return [];return readdirSync(dir).filter(f=>/^\d+\.json$/.test(f)).sort().flatMap(f=>JSON.parse(readFileSync(join(dir,f),'utf8')));}
 getRecords(id){const run=this.getRun(id),dir=join(run.storage,'key_value_stores','default');return Object.fromEntries(readdirSync(dir).filter(f=>f.endsWith('.json')&&!f.endsWith('.__metadata__.json')).map(f=>[f.slice(0,-5),JSON.parse(readFileSync(join(dir,f),'utf8'))]));}
 getLogs(id){return this.getRun(id).logs??'';}
 createSchedule(value){value=scheduleSchema.parse(value);this.get('task',value.taskId);const now=value.now?new Date(value.now):new Date();const nextRunAt=CronExpressionParser.parse(value.cronExpression,{tz:value.timezone??'UTC',currentDate:now}).next().toISOString();return this.save('schedule',{...value,id:randomUUID(),isEnabled:value.isEnabled??true,overlapPolicy:'skip',nextRunAt});}
 listSchedules(){return this.all('schedule');}
 updateSchedule(id,patch){patch=scheduleSchema.omit({now:true}).partial().parse(patch);const old=this.get('schedule',id);if(patch.taskId)this.get('task',patch.taskId);if(patch.cronExpression||patch.timezone){patch.nextRunAt=CronExpressionParser.parse(patch.cronExpression??old.cronExpression,{tz:patch.timezone??old.timezone??'UTC'}).next().toISOString();}return this.save('schedule',{...old,...patch,id});}
 async tickSchedules(now=new Date()){
  for(const s of this.listSchedules())if(s.isEnabled&&new Date(s.nextRunAt)<=now){
   const nextRunAt=CronExpressionParser.parse(s.cronExpression,{tz:s.timezone??'UTC',currentDate:now}).next().toISOString();
   let queued;
   this.db.exec('BEGIN IMMEDIATE');
   try{
    if(this.listRuns().some(r=>r.scheduleId===s.id&&['READY','RUNNING'].includes(r.status)))this.save('schedule',{...s,nextRunAt,skippedOverlapCount:(s.skippedOverlapCount??0)+1,lastSkippedAt:now.toISOString()});
    else {const task=this.get('task',s.taskId);queued=this.prepareRun(task.actorId,{input:task.input,timeoutSecs:task.timeoutSecs,taskId:task.id,scheduleId:s.id});this.save('schedule',{...s,nextRunAt,lastRunAt:now.toISOString(),lastRunId:queued.id});}
    this.db.exec('COMMIT');
   }catch(e){this.db.exec('ROLLBACK');throw e;}
   if(queued)this.startPreparedRun(queued.id);
  }
 }
 createWebhook(value){value=CreateWebhookSchema.extend({actorId:z.string().uuid().optional()}).parse(value);if(value.actorId)this.get('actor',value.actorId);const url=new URL(value.requestUrl);if(!['http:','https:'].includes(url.protocol)||url.username||url.password)throw new Error('Webhook requires HTTP(S) without URL credentials');return this.save('webhook',{...value,id:randomUUID(),isEnabled:value.isEnabled??true});}
 listWebhooks(){return this.all('webhook');}
 queueWebhooks(run){const eventType=`ACTOR.RUN.${run.status.replace('-','_')}`;for(const w of this.listWebhooks())if(w.isEnabled&&(!w.actorId||w.actorId===run.actorId)&&w.eventTypes.includes(eventType)){const payload={eventType,eventData:{actorId:run.actorId,actorRunId:run.id},resource:{...run,logs:undefined,storage:undefined}};this.save('delivery',{id:randomUUID(),webhookId:w.id,runId:run.id,status:'PENDING',attempts:0,payload:applyWebhookTemplate(w.payloadTemplate,payload),nextAttemptAt:Date.now()});}}
 getWebhookDeliveries(){return this.all('delivery');}
 async deliverWebhooks(){for(const d of this.getWebhookDeliveries())if(d.status==='PENDING'&&d.nextAttemptAt<=Date.now()){const w=this.get('webhook',d.webhookId);d.attempts++;try{const response=await fetch(w.requestUrl,{method:'POST',headers:{'content-type':'application/json','x-siftwing-delivery-id':d.id,...w.headers},body:JSON.stringify(d.payload),signal:AbortSignal.timeout(5000),redirect:'error'});if(!response.ok)throw new Error(`HTTP ${response.status}`);await response.body?.cancel();d.status='DELIVERED';delete d.lastError;}catch(e){d.lastError=e.message;d.status=d.attempts>=5?'FAILED':'PENDING';d.nextAttemptAt=Date.now()+1000*2**d.attempts;}this.save('delivery',d);}}
 async close(){if(this.closing)return this.closing;if(this.closed)return;this.closing=(async()=>{await this.research?.close();for(const id of this.active.keys())await this.abortRun(id);this.db.close();this.closed=true;})();return this.closing;}
}
