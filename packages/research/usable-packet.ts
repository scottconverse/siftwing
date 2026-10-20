// A deadline ends acquisition, not the validity of evidence already committed.
// Cancellation, interruption and unfinished acquisition never qualify here.
export function usableResearchPacket(run:any,packet:any){
 if(run?.kind!=='research'||!packet||packet.outcome==='FAILED')return false;
 if(run.status==='SUCCEEDED')return true;
 return run.status==='TIMED-OUT'&&packet.executionStatus===run.status&&run.outcome==='PARTIAL'&&packet.outcome==='PARTIAL'&&typeof run.finishedAt==='string'&&!run.activeBudgetStartedAt&&packet.runId===run.id&&packet.jobId===run.id&&Array.isArray(packet.evidenceIds)&&packet.evidenceIds.length>0&&Array.isArray(packet.passages)&&packet.passages.length>0;
}
