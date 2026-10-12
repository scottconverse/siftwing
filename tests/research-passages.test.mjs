import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectPassages } from '../packages/research/passage.ts';
import { buildResearchPlan } from '../packages/research/research-planner.ts';
test('research passage offsets match retained source after trimming whitespace',()=>{
 const text='   widget battery capacity 80 Wh\n';
 for(const passage of selectPassages(text,'widget battery capacity'))assert.equal(text.slice(passage.start,passage.end),passage.text);
});
test('research uses generic planning unless legal mode is explicitly requested',()=>{
 const generic=buildResearchPlan('Which laptop case is best?',['laptop case fit'],{maxSearches:5,maxFetches:5});
 assert.deepEqual(generic.tracks.map(t=>t.kind),['evidence']);
 const legal=buildResearchPlan('Court judgment',['court judgment'],{maxSearches:5,maxFetches:5},undefined,'legal');
 assert.deepEqual(legal.tracks.map(t=>t.kind),['authority','enforcement','disposition','docket']);
});
