import test from 'node:test';
import assert from 'node:assert/strict';
import {interleaveEvidenceResults} from '../apps/operations.mjs';

test('evidence search reserves a result for a matching PDF under a tight limit',()=>{
 const web=Array.from({length:5},(_,i)=>({kind:'web',id:i})),pdf=[{kind:'pdf',id:'page-1'}];
 assert.deepEqual(interleaveEvidenceResults(web,pdf,2),[web[0],pdf[0]]);
 assert.deepEqual(interleaveEvidenceResults(web,pdf,6),[web[0],pdf[0],web[1],web[2],web[3],web[4]]);
 assert.deepEqual(interleaveEvidenceResults([],pdf,2),pdf);
});
