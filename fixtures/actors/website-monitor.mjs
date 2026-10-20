import {Actor} from 'apify';
import {DatabaseSync} from 'node:sqlite';
import {resolve,basename} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createEvidenceStore} from '../../packages/evidence/index.ts';
import {createDiscovery} from '../../packages/discovery/service.ts';
import {collectWebsite,websiteCollectionInput} from '../../packages/research/web-collection.ts';
// A native trusted Actor, not a separate server/cache. It uses the application's
// existing evidence store and Platform entity table for a named watch baseline.
await Actor.main(async()=>{
 const input=websiteCollectionInput(await Actor.getInput()??{}),storage=resolve(process.env.APIFY_LOCAL_STORAGE_DIR),dataDir=resolve(storage,'../..'),runId=basename(storage);
 const evidenceStore=createEvidenceStore(dataDir),discovery=createDiscovery({dataDir,evidenceStore}),db=new DatabaseSync(resolve(dataDir,'platform.sqlite')),owner=randomUUID(),id=input.monitorKey?'website-monitor:'+input.monitorKey:null;
 let previous=null,leased=false;
 try{
  if(id){db.exec('BEGIN IMMEDIATE');try{
   const row=db.prepare('SELECT body FROM entities WHERE kind=? AND id=?').get('website-monitor',id),record=row?JSON.parse(row.body):null;
   if(record?.lease?.expiresAt>Date.now())throw Error('MONITOR_BUSY: another check owns this watch; retry after its bounded lease expires');
   previous=record?.state??null;
   db.prepare('INSERT OR REPLACE INTO entities VALUES(?,?,?)').run('website-monitor',id,JSON.stringify({id,state:previous,lease:{owner,pid:process.pid,expiresAt:Date.now()+input.deadlineMs+30000}}));db.exec('COMMIT');leased=true;
  }catch(error){db.exec('ROLLBACK');throw error;}}
  const result=await collectWebsite(input,{discovery,evidenceStore,previous});
  for(const row of result.rows)await Actor.pushData({...row,runId});
  const {nextState,...output}=result;await Actor.setValue('OUTPUT',{...output,monitorKey:input.monitorKey??null,baselineSaved:false});
  if(id){db.exec('BEGIN IMMEDIATE');try{
   const record=JSON.parse(db.prepare('SELECT body FROM entities WHERE kind=? AND id=?').get('website-monitor',id).body);
   if(record.lease?.owner!==owner)throw Error('MONITOR_LEASE_LOST');
   db.prepare('UPDATE entities SET body=? WHERE kind=? AND id=?').run(JSON.stringify({id,state:nextState,lastRunId:runId,lease:null}),'website-monitor',id);db.exec('COMMIT');leased=false;
  }catch(error){db.exec('ROLLBACK');throw error;}
  await Actor.setValue('OUTPUT',{...output,monitorKey:input.monitorKey,baselineSaved:true});}
 }finally{
  if(leased){const row=db.prepare('SELECT body FROM entities WHERE kind=? AND id=?').get('website-monitor',id);if(row){const record=JSON.parse(row.body);if(record.lease?.owner===owner)db.prepare('UPDATE entities SET body=? WHERE kind=? AND id=?').run(JSON.stringify({...record,lease:null}),'website-monitor',id);}}
  discovery.close();evidenceStore.close();db.close();
 }
});
