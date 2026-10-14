import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {join,resolve} from 'node:path';
import {browserSession} from './browser-session.mjs';

const chrome=process.env.SIFTWING_TEST_CHROME || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const scripts=['console.js','research-console.js','model-console.js','document-console.js','support-console.js','browser-console.js'];
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function localConsole(){
 const server=createServer((request,response)=>{
  const name=request.url==='/'?'console.html':request.url?.slice(1);
  if(!['console.html',...scripts].includes(name)){response.writeHead(404).end();return;}
  response.setHeader('content-type',name.endsWith('.js')?'text/javascript':'text/html');
  response.setHeader('content-security-policy',"default-src 'self'; script-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'");
  response.end(readFileSync(join('apps',name)));
 });
 return server;
}
function fakeData(name){
 if(/_list$/.test(name)||['actors_list','tasks_list','runs_list','schedules_list','research_list','collection_list','document_list','synthesis_list','ask_list','browser_list'].includes(name))return [];
 if(name==='research_result')return {evidenceIds:[],requirements:[],accessGaps:[],searchReceipts:[],warnings:[]};
 return {};
}
test('every visible enabled console button gives immediate busy feedback and a result',{timeout:300000},async t=>{
 if(!existsSync(chrome)){t.skip('Chrome not found');return;}
 const server=localConsole();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const {context:open,step}=await browserSession(t,{executablePath:chrome,server});
 const context=await open({acceptDownloads:true});const page=await context.newPage();
 await page.route('**/v1/tools**',async route=>{
  await sleep(600);
  const name=new URL(route.request().url()).pathname.split('/').pop();
  await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({data:fakeData(name)})});
 });
 await page.goto(`http://127.0.0.1:${server.address().port}/`);
 await page.locator('#token').fill('test-token');
 await page.locator('#connect').click();
 await page.locator('#connect + .click-result').waitFor({state:'attached',timeout:10000});
 await page.locator('#m7Connection').getByText('Connected').waitFor({timeout:10000});
 // The console is split into places. Visit each place and press every button it shows.
 const places=['ask','ask+only','answer','sources','history','library',...['pdf','review','stronger','draft','claims','browser','actors','schedules','webhooks','runs'].map(sub=>`tools/${sub}`),...['model','engines','connection','programs','look'].map(sub=>`settings/${sub}`)];
 const go=async place=>{
  const [hash,only]=place.split('+');
  await page.evaluate(([hash,only])=>{location.hash=`#${hash}`;const box=document.getElementById('onlySources');if(hash==='ask'&&box.checked!==!!only)box.click();for(const details of document.querySelectorAll('main details'))details.open=true;},[hash,only]);
  await page.locator(`.view[data-view="${hash.split('/')[0]}"]`).waitFor({state:'visible'});
 };
 const pressed=new Set();
 for(const place of places){
  await go(place);
  const ids=await page.locator('button:visible:not([disabled])').evaluateAll(elements=>elements.map(el=>el.id).filter(Boolean));
  for(const id of ids){
   if(pressed.has(id))continue;step(`${place}: ${id}`);
   await go(place);
   const button=page.locator(`#${id}`);
   if(!await button.isVisible()||!await button.isEnabled())continue;
   pressed.add(id);
   await button.click();
   assert.equal(await button.getAttribute('aria-busy'),'true',`${id} did not show busy immediately`);
   assert.match(await button.innerText(),/Working…/,`${id} did not change label`);
   await page.locator(`#${id} + .click-result`).waitFor({state:'attached',timeout:10000});
   await page.waitForFunction(id=>document.querySelector(`#${id} + .click-result`)?.textContent.length>0,id,{timeout:10000});
   for(const dialogId of ['documentViewDialog','m4PassageDialog']){
    const dialog=page.locator(`#${dialogId}`);
    if(await dialog.evaluate(el=>el.open))await dialog.locator('button').first().click();
   }
  }
 }
 assert.ok(pressed.size>=50,`expected broad console coverage, got ${pressed.size}`);
 // A long-job button only starts the job; it must not claim the job is done.
 assert.equal(await page.locator('#researchStart + .click-result').innerText(),'Started. Progress is shown below.');
 assert.equal(await page.locator('#refresh + .click-result').innerText(),'Done');
 assert.equal(await page.evaluate(()=>plainStage('import-docling')),'Loading the page reader');
 assert.equal(await page.evaluate(()=>plainStage('extracted',{page:3,totalPages:13})),'Read page 3 of 13');
 step('done');
});

test('button click handlers use only the shared feedback helper',()=>{
 for(const name of scripts){
  const text=readFileSync(resolve('apps',name),'utf8');
  assert.doesNotMatch(text,/\.onclick\s*=/,`${name} has direct onclick`);
  const matches=[...text.matchAll(/addEventListener\(\s*['"]click['"]/g)];
  assert.equal(matches.length,name==='console.js'?1:0,`${name} has an unwrapped click listener`);
  if(name==='console.js')assert.ok(text.indexOf('function bindFeedback')<matches[0].index);
 }
});

test('appearance: Same as Windows follows the system, Light and Dark stick after reload',{timeout:120000},async t=>{
 if(!existsSync(chrome)){t.skip('Chrome not found');return;}
 const server=localConsole();await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 const {context:open,step}=await browserSession(t,{executablePath:chrome,server});
 const context=await open({colorScheme:'dark'});const page=await context.newPage();
 const ground=()=>page.evaluate(()=>getComputedStyle(document.body).backgroundColor);
 step('open Appearance');await page.goto(`http://127.0.0.1:${server.address().port}/#settings/look`);
 assert.equal(await page.evaluate(()=>document.documentElement.getAttribute('data-theme')),null);
 assert.equal(await ground(),'rgb(16, 22, 29)','Same as Windows should follow a dark system');
 step('pick Light');await page.locator('input[name="theme"][value="light"]').check();
 assert.equal(await ground(),'rgb(238, 241, 240)');
 step('pick Dark');await page.locator('input[name="theme"][value="dark"]').check();
 step('reload on a light system');await page.emulateMedia({colorScheme:'light'});await page.reload();
 assert.equal(await page.evaluate(()=>document.documentElement.getAttribute('data-theme')),'dark');
 assert.equal(await ground(),'rgb(16, 22, 29)','Dark should stay after reload on a light system');
 assert.ok(await page.locator('input[name="theme"][value="dark"]').isChecked());
 step('pick Same as Windows');await page.locator('input[name="theme"][value="auto"]').check();
 assert.equal(await ground(),'rgb(238, 241, 240)','Same as Windows should follow a light system');
 step('dark marks');await page.emulateMedia({colorScheme:'dark'});await page.evaluate(()=>{document.body.insertAdjacentHTML('beforeend','<mark id="markProbe">5,377</mark>');});
 assert.deepEqual(await page.evaluate(()=>{const s=getComputedStyle(document.getElementById('markProbe'));return [s.backgroundColor,s.color];}),['rgb(242, 201, 76)','rgb(16, 22, 29)'],'dark marks must be bright yellow with dark text');
 step('done');
});
