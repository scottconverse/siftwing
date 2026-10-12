import{test}from'node:test';import assert from'node:assert/strict';
import{selectedRecord}from'../packages/research/records-route.ts';import{canonicalUrl}from'../packages/research/research-state.ts';
test('collector-canonical native URL resolves only its pinned record identity and preserves the native download route',async()=>{
 // Shape and ID from the retained2026-10-12 automatic budget query response.
 const original='https://records.longmontcolorado.gov/publicaccessnextgen/api/Document/2682787/?ForceDownload=true',snapshotId='216b6330-d4cb-4ff8-a1e7-315d08132d51',documentId='2682787';
 const run={searchReceipts:[{nativeRecords:{ok:true,snapshotId,items:[{documentId,url:original,title:'2/18/1975 - Regular Session'}]}}]};
 const selected=selectedRecord(run,canonicalUrl(original));assert.deepEqual(selected,{snapshotId,documentId},'collector canonical URL must select the pinned native records download');
 assert.deepEqual(selectedRecord(run,original),selected);assert.deepEqual(selectedRecord(run,'https://records.longmontcolorado.gov/publicaccessnextgen/api/Document/2682787?ForceDownload=true'),selected);
 for(const foreign of [original.replace('2682787','2630615'),original.replace('ForceDownload=true','ForceDownload=false'),original+'&unfamiliar=1',original+'&utm_source=unfamiliar',original.replace('records.longmontcolorado.gov','example.org'),original+'#spoof',original.replace('https://','https://user:password@')])assert.equal(selectedRecord(run,foreign),null,'unselected identity/query/origin or credential/fragment spoof must not enter native download');
 let nativeCalls=0,genericCalls=0;const discovery={async recordsDownload(args){nativeCalls++;assert.deepEqual(args,{snapshotId,documentId});return{requestedUrl:original};},async fetch(){genericCalls++;throw Error('generic acquisition must not handle selected native record');}};
 const response=selected?await discovery.recordsDownload(selected):await discovery.fetch({url:canonicalUrl(original)});assert.equal(nativeCalls,1);assert.equal(genericCalls,0);assert.equal(response.requestedUrl,original);assert.equal(run.searchReceipts[0].nativeRecords.items[0].url,original,'retained native URL must remain unchanged');
});
