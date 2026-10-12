import test from 'node:test';
import assert from 'node:assert/strict';
test('monitor projection preserves interrupted and partial job states without source text or authority',async()=>{
 const {createStatusProjection,classifyStatusSample}=await import('../packages/diagnostics/status.mjs');
 const now=Date.parse('2026-10-12T08:00:00Z');let dispatch=0;
 const platform={listRuns:()=>[
  {id:'interrupted',kind:'document',status:'FAILED',statusMessage:'Service interrupted; rerun explicitly',finishedAt:'2026-10-12T07:00:00Z',error:{code:'INTERRUPTED',message:'Bearer private'},input:{url:'https://private.example'},progress:{stage:'interrupted'}},
  {id:'question',kind:'question',status:'SUCCEEDED',outcome:'PARTIAL',createdAt:'2026-10-12T07:58:00Z',progress:{stage:'documents'},question:'private question'},
  {id:'current',kind:'document-enhancement',status:'RUNNING',outcome:'PARTIAL',createdAt:'2026-10-12T07:59:00Z',progress:{stage:'ocr'},question:'private question',routeId:'private route',gaps:[{message:'private source'}]}
 ],discovery:{search:()=>dispatch++},broker:{generate:()=>dispatch++},documents:{catalog:()=>dispatch++}};
 const result=createStatusProjection({platform,now:()=>now}).read({limit:1});
 assert.equal(result.totalJobs,3);assert.equal(result.jobs.length,1);assert.equal(result.jobs[0].id,'current');assert.equal(result.jobs[0].kind,'document-enhancement');assert.equal(result.jobs[0].stage,'ocr');assert.equal(result.jobs[0].outcome,'PARTIAL');assert.equal(result.counts.FAILED,1);assert.equal(result.interruptedJobs,1);assert.equal(result.activeJobs,1);assert.equal(result.jobsTruncated,true);assert.equal(dispatch,0);
 const question=createStatusProjection({platform,now:()=>now}).read({limit:3}).jobs.find(j=>j.id==='question');assert.equal(question.kind,'question');assert.equal(question.stage,'documents');assert.equal(question.outcome,'PARTIAL');
 for(const secret of ['private','Bearer','routeId','https:'])assert.ok(!JSON.stringify(result).includes(secret));
 assert.equal(classifyStatusSample(result,{now:now+1000,reachable:true}).state,'current');
 const stale=classifyStatusSample(result,{now:now+60000,reachable:false});assert.equal(stale.state,'stale');assert.equal(stale.activeJobs,null);assert.equal(stale.lastObservedActiveJobs,1);
 assert.equal(classifyStatusSample(null,{now,reachable:false}).state,'down');
 assert.throws(()=>createStatusProjection({platform}).read({limit:201}));
});
