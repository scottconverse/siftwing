import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createDiscovery} from '../packages/discovery/service.ts';
import {createEvidenceStore} from '../packages/evidence/index.ts';

test('PrimeGov schedule records retain bytes, explicit dates and document relationships; empty and malformed are distinct',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-primegov-')),evidence=createEvidenceStore(dir);
 let body=JSON.stringify([{id:12,title:'Council Regular Session',dateTime:'2026-10-13T19:00:00',date:'Oct 13, 2026',time:'07:00 PM',documentList:[{id:55,templateId:44,templateName:'Agenda Packet',compileOutputType:1}]}]);
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async url=>new Response(url.pathname==='/robots.txt'?'User-agent: *\nAllow: /':body,{headers:{'content-type':url.pathname==='/robots.txt'?'text/plain':'application/json'}})});
 const url='https://longmont.primegov.com/api/v2/PublicPortal/ListUpcomingMeetings';
 try{
  const a=await d.fetch({url,maxChars:10000});assert.equal(a.method,'primegov-upcoming-json');assert.equal(a.meetingListing.status,'records');assert.equal(a.meetingListing.count,1);assert.equal(a.meetingListing.claimScope,'schedule-only');assert.equal(a.meetingListing.timezone,'unknown');assert.match(a.text,/2026-10-13T19:00:00/);assert.match(a.text,/Public\/CompiledDocument\?meetingTemplateId=44&compileOutputType=1/);assert.equal(evidence.readBytes(a.evidenceId).toString(),body);assert.ok(a.warnings.includes('SCHEDULE_NOT_ACTION_RECORD'));
  body='[]';const empty=await d.fetch({url,forceRefresh:true});assert.equal(empty.meetingListing.status,'empty');assert.equal(empty.meetingListing.count,0);assert.notEqual(empty.evidenceId,a.evidenceId);
  body='[{"id":12,"title":"Council"}]';await assert.rejects(()=>d.fetch({url,forceRefresh:true}),/meeting listing/i);
 }finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});

test('PrimeGov portal HTML stays partial even when menu and form text are long',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-primegov-shell-')),evidence=createEvidenceStore(dir);
 const html='<html><body><h1>Current And Upcoming Meetings</h1><table id="upcomingMeetingsTable"></table><p>'+('Search meeting title date documents options '.repeat(30))+'</p><script src="/Scripts/Custom/Public/_Upcoming.js?v3"></script></body></html>';
 const d=createDiscovery({dataDir:dir,evidenceStore:evidence,minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async url=>new Response(url.pathname==='/robots.txt'?'User-agent: *\nAllow: /':html,{headers:{'content-type':url.pathname==='/robots.txt'?'text/plain':'text/html'}})});
 try{const a=await d.fetch({url:'https://longmont.primegov.com/public/portal'});assert.equal(a.sourceCompleteness,'partial');assert.ok(a.warnings.includes('PRIMEGOV_PORTAL_SHELL'));assert.equal(a.meetingListing,undefined);}finally{d.close();evidence.close();await rm(dir,{recursive:true,force:true});}
});
