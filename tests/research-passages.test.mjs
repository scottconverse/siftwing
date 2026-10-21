import { test } from 'node:test';
import assert from 'node:assert/strict';
import { selectPassages } from '../packages/research/passage.ts';
import { buildResearchPlan } from '../packages/research/research-planner.ts';
test('substantive adoption schedule survives repeated attachment-link labels',()=>{
 const intro='# Riverton 2028 Budget\n\nThe council is reviewing the proposed budget.';
 const attachments=Array.from({length:22},(_,i)=>`[2028 Riverton council budget attachment ${i}](https://example.gov/2028-budget-attachment-${i}.pdf)`).join('\n\n');
 const schedule='November 9 — First reading budget adoption and appropriation ordinances.\n\nNovember 23 — Second reading budget adoption and appropriation ordinances.';
 const body=intro+'\n\n'+attachments+'\n\n'+schedule;
 const passages=selectPassages(body,'What did Riverton council decide about the 2028 budget?');
 assert.ok(passages.some(p=>p.text.includes('Second reading budget adoption')),'link-label repetition must not displace the actual adoption schedule');
 for(const p of passages)assert.equal(body.slice(p.start,p.end),p.text);
});
test('requirement tracks preserve explicit question context for municipal discovery',()=>{
 const question='Find Longmont City Council meetings agendas and supporting minutes or packets.';
 const plan=buildResearchPlan(question,['City Council meetings agendas'],{maxSearches:1,maxFetches:4});
 assert.equal(plan.tracks.length,1);
 for(const term of ['longmont','city','council','meetings','agendas','supporting','minutes','packets'])assert.ok(plan.tracks[0].query.split(/\s+/).includes(term),`normalized query must preserve context term: ${term}`);
 assert.ok(plan.tracks[0].query.startsWith('city council meetings agendas'),'explicit requirement remains first in the normalized query');
 assert.ok(plan.tracks[0].query.length<=150,'existing bounded query limit remains in force');
});
test('research passage offsets match retained source after trimming whitespace',()=>{
 const text='   widget battery capacity 80 Wh\n';
 for(const passage of selectPassages(text,'widget battery capacity'))assert.equal(text.slice(passage.start,passage.end),passage.text);
});
test('specific online procedure keeps its whole checklist instead of overlapping eligibility and receipt boilerplate',()=>{
 const eligibility='**You may renew online if you:**\n\n'+Array.from({length:8},(_,i)=>`* Your driver license record meets renewal condition ${i}.`).join('\n\n');
 const checklist='**To renew online, you need to:**\n\n* Answer security questions.\n\n* Upload proof of your current residence address if it changed.\n\n* Pay the renewal fee.';
 const receipt='**After you meet all the requirements:**\n\nThe online receipt proves driving privileges. Other agencies decide what documents they accept. Your license is mailed to your current address.';
 const body='# Driver license services\n\n'+eligibility+'\n\n'+checklist+'\n\n'+receipt+'\n\n'+Array.from({length:12},()=>receipt+'\n\n').join('');
 const selected=selectPassages(body,'What documents are required to renew a driver license online and which applicants must visit an office?');
 assert.ok(selected.some(p=>p.text.includes(checklist)),'heading and complete required steps must travel together');
 for(const p of selected)assert.equal(body.slice(p.start,p.end),p.text);
 assert.ok(selected.reduce((sum,p)=>sum+p.text.length,Math.max(0,selected.length-1)*2)<=3600);
});
test('requested mandatory action retains conditional guidance without displacing a separate checklist',()=>{
 const general='**You may renew online if you:**\n\n'+Array.from({length:7},(_,i)=>`* Your driver license meets online renewal condition ${i}.`).join('\n\n');
 const action='To switch to an enhanced driver license, you need to make an appointment or visit an office.';
 const steps='**To renew online, you need to:**\n\nUpload proof of your current address if it changed, answer security questions and pay the renewal fee.';
 const noise='**After the requirements:**\n\nYour driver license renewal receipt may be accepted as a document. '+('Background details. '.repeat(20));
 const body=general+'\n\n**Special credentials**\n\n'+action+'\n\n'+steps+'\n\n'+Array.from({length:8},(_,i)=>'**Receipt '+i+'**\n\n'+noise+'\n\n'+action).join('\n\n');
 const ps=selectPassages(body,'What documents are required to renew a driver license online, and which applicants must visit an office?');
 assert.ok(ps.some(p=>p.text.includes(action)));assert.ok(ps.some(p=>p.text.includes('Upload proof of your current address')));
 for(const p of ps)assert.equal(body.slice(p.start,p.end),p.text);
});
test('research uses generic planning unless legal mode is explicitly requested',()=>{
 const generic=buildResearchPlan('Which laptop case is best?',['laptop case fit'],{maxSearches:5,maxFetches:5});
 assert.deepEqual(generic.tracks.map(t=>t.kind),['evidence']);
 const legal=buildResearchPlan('Court judgment',['court judgment'],{maxSearches:5,maxFetches:5},undefined,'legal');
 assert.deepEqual(legal.tracks.map(t=>t.kind),['authority','enforcement','disposition','docket']);
});

test('bounded passages retain complete Markdown destinations and do not clip links at the character budget',()=>{
 const body="# City Council Meetings\n\n![City Council members](https://longmontcolorado.gov/wp-content/uploads/2025/12/2026Council-1-X4-1.jpg?w=1600)\n\nMore in Government\n\n## Understanding City Council Meetings\n\nCity Council meetings are a cornerstone of Longmont’s local governance process. These meetings are where important decisions about city policies, budgets, and community projects are made. Agendas are set to ensure that the public can provide input on critical issues. Your participation and awareness help shape the future of Longmont.\n\n[\n\n2026 City Council Schedule\n\nTuesdays at 7pm Council Chambers Civic Center 350 Kimbark St. Longmont, CO 80501\n\n](https://longmontcolorado.gov/2026-council-meeting-schedule/)\n\n[\n\nCity Council Meeting Agendas\n\n](https://longmont.primegov.com/public/portal)\n\n[\n\nWatch Live City Council Meeting\n\nCity of Longmont's YouTube Channel\n\n](https://bit.ly/LongmontYoutubeLive)\n\n[\n\nCity Council Meeting Minutes Archive\n\nReview the minutes from past City Council meetings to stay informed about the decisions that have shaped Longmont. This archive is a valuable resource for understanding the actions taken by your local government. Do a KEYWORD SEARCH for Council Minutes if you know the meeting date. Do a FULL TEXT SEARCH for CCO-Council Proceedings to search using various parameters.\n\n](https://records.longmontcolorado.gov/publicaccessnextgen/search/searchrecords.html)";
 const archive='https://records.longmontcolorado.gov/publicaccessnextgen/search/searchrecords.html';
 const passages=selectPassages(body,'Council Minutes CCO-Council Proceedings',[],{maxPassages:1,maxChars:1000});
 assert.equal(passages.length,1);
 assert.ok(passages[0].text.includes(archive),'the selected minutes archive label must retain its already-acquired destination');
 assert.equal(body.slice(passages[0].start,passages[0].end),passages[0].text);
 const distinct=selectPassages(body,'Council Minutes CCO-Council Proceedings',[],{maxPassages:5,maxChars:3600});
 assert.equal(new Set(distinct.map(p=>`${p.start}:${p.end}`)).size,distinct.length,'original candidates must be consumed once rather than selected repeatedly as clones');
 assert.ok(distinct.length<=5);
 assert.ok(distinct.reduce((sum,p)=>sum+p.text.length,Math.max(0,distinct.length-1)*2)<=3600);
 for(const p of distinct)assert.equal(body.slice(p.start,p.end),p.text);
 const bounded=selectPassages(body,'Council Minutes CCO-Council Proceedings',[],{maxPassages:1,maxChars:400});
 assert.ok(bounded.reduce((sum,p)=>sum+p.text.length,0)<=400);
 for(const p of bounded){
  assert.equal(body.slice(p.start,p.end),p.text);
  assert.ok(!p.text.includes('City Council Meeting Minutes Archive')||p.text.includes(archive),'a budget cut must not leave the archive label without its destination');
 }
 const long='Before. [Council Minutes '+ 'x'.repeat(3000) +'](https://example.test/minutes)';
 const limited=selectPassages(long,'Council Minutes',[],{maxPassages:1,maxChars:600});
 assert.ok(limited.every(p=>p.text.length<=600),'oversized anchors must not grow beyond the passage budget');
});

test('paragraph context preserves conditional openings and later authority facts within existing bounds',()=>{
 const conditional='If the purchase is finalized, the Council will develop the facility. This directive does not establish that the purchase is complete.';
 const authority='In June 2016, the Council adopted the strategic plan. This establishes adoption, rather than completed implementation.';
 const body='General introduction. '+ 'Unrelated context. '.repeat(20)+'\n\n'+conditional+'\n\n'+'Background context. '.repeat(15)+'\n\n'+authority+'\n\nA brief fact.';
 const passages=selectPassages(body,'Council purchase directive adopted strategic plan',[],{maxPassages:3,maxChars:1000,chunkChars:400});
 assert.ok(passages.some(p=>p.text.includes(conditional)),'the conditional opening and its complete paragraph must travel together');
 assert.ok(passages.some(p=>p.text.includes(authority)),'a later authority paragraph must remain an eligible candidate');
 assert.ok(passages.length<=3);
 assert.ok(passages.reduce((sum,p)=>sum+p.text.length,Math.max(0,passages.length-1)*2)<=1000);
 for(const p of passages)assert.equal(body.slice(p.start,p.end),p.text);
 assert.equal(new Set(passages.map(p=>`${p.start}:${p.end}`)).size,passages.length,'context repair must not create exact duplicate passages');
 const oversized='Ordinary background. '.repeat(150)+'The remote authority adopted the plan.';
 const fallback=selectPassages(oversized,'remote authority adopted plan',[],{maxPassages:1,maxChars:500,chunkChars:400});
 assert.ok(fallback.some(p=>p.text.includes('remote authority adopted the plan')),'oversized blocks must retain the existing window fallback');
 for(const p of fallback)assert.equal(oversized.slice(p.start,p.end),p.text);
});
