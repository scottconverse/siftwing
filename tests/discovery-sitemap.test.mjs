import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createDiscovery} from '../packages/discovery/service.ts';
import {createEvidenceStore} from '../packages/evidence/index.ts';
test('failed general discovery hands explicit Longmont intent to bounded retained sitemap candidates',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'siftwing-sitemap-')),store=createEvidenceStore(dir),calls=[];
 const xml={
  '/sitemap_index.xml':'<sitemapindex><sitemap><loc>https://longmontcolorado.gov/page-sitemap.xml</loc></sitemap><sitemap><loc>https://longmontcolorado.gov/page-sitemap2.xml</loc></sitemap><sitemap><loc>https://longmontcolorado.gov/page-sitemap3.xml</loc></sitemap><sitemap><loc>http://127.0.0.1/page-sitemap.xml</loc></sitemap></sitemapindex>',
  '/page-sitemap.xml':'<urlset><url><loc>https://longmontcolorado.gov/judicial-department/city-of-longmont-municipal-court-online-portal/</loc></url><url><loc>https://longmontcolorado.gov/government/city-council-meetings/</loc><lastmod>2026-10-10</lastmod></url><url><loc>https://evil.example/council/</loc></url><url><loc>https://longmontcolorado.gov/%zz/council/</loc></url></urlset>',
  '/page-sitemap2.xml':'<urlset><url><loc>https://longmontcolorado.gov/city-clerk/agenda-management-portal/</loc></url></urlset>'
 };
 const discovery=createDiscovery({dataDir:dir,evidenceStore:store,engineOrder:['duckduckgo'],minIntervalMs:0,testResolveHost:async()=>['8.8.8.8'],testTransport:async u=>{
  calls.push(u.href);if(u.hostname!== 'longmontcolorado.gov')return new Response('Blocked',{status:403,headers:{'content-type':'text/html'}});
  if(u.pathname==='/robots.txt')return new Response('User-agent: *\nDisallow: /wp-json/\nDisallow: /search/\nAllow: /');
  assert.ok(xml[u.pathname],'only bounded index and first two public page maps fetched');return new Response(xml[u.pathname],{headers:{'content-type':'text/xml'}});
 }});
 try{
  const result=await discovery.search({query:'Longmont City Council meetings agenda portal'});
  assert.equal(result.ok,true,JSON.stringify(result));assert.equal(result.items.length,3);assert.ok(!result.items[0].url.includes('municipal-court'));assert.ok(result.items.every(i=>i.metadataOnly&&i.titleSource==='url-path'&&i.lastmodIsPublicationDate===false));
  assert.equal(result.engineOutcomes[0].ok,false);const native=result.engineOutcomes[1];assert.equal(native.partial,true);assert.equal(native.coverage.omittedPageChildren,1);assert.equal(native.provenance.length,3);
  for(const p of native.provenance)assert.equal(store.get(p.evidenceId).bytesHash,p.bytesHash);
  assert.ok(result.warnings.includes('SITEMAP_METADATA_NOT_PAGE_FACTS'));
  const count=calls.length,cached=await discovery.search({query:'Longmont City Council meetings agenda portal'});assert.equal(cached.cached,true);assert.equal(calls.length,count);
  await discovery.search({query:'Denver council meetings agenda'});assert.equal(calls.filter(u=>u.startsWith('https://longmontcolorado.gov')).length,4);
 }finally{discovery.close();store.close();await rm(dir,{recursive:true,force:true});}
});
