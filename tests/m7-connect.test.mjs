import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {createServer} from 'node:http';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
const chrome=process.env.SIFTWING_TEST_CHROME||'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const scripts=['console.js','research-console.js','model-console.js','document-console.js','support-console.js','browser-console.js'];
const csp="default-src 'self'; script-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'";
function server(){return createServer((request,response)=>{const name=request.url==='/'?'console.html':request.url?.slice(1);if(!['console.html',...scripts].includes(name)){response.writeHead(404).end();return;}response.setHeader('content-type',name.endsWith('.js')?'text/javascript':'text/html');response.setHeader('content-security-policy',csp);response.end(readFileSync(join('apps',name)));});}
test('Start Menu fragment connects automatically and connection errors are plain',async t=>{
 if(!existsSync(chrome)){t.skip('Chrome not found');return;}
 const http=server();await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>http.close(resolve)));
 const browser=await chromium.launch({executablePath:chrome,headless:true});t.after(()=>browser.close());
 const origin=`http://127.0.0.1:${http.address().port}`;
 async function scenario(mode,url=origin+'/'){
  const page=await browser.newPage();
  await page.route('**/v1/tools/**',async route=>{if(mode==='offline'){await route.abort('failed');return;}if(mode==='wrong'){await route.fulfill({status:401,contentType:'application/json',body:JSON.stringify({error:'Bearer authentication required'})});return;}const name=new URL(route.request().url()).pathname.split('/').pop();await route.fulfill({status:200,contentType:'application/json',body:JSON.stringify({data:name.endsWith('_list')?[]:{}})});});
  await page.goto(url);return page;
 }
 const automatic=await scenario('good',origin+'/#token=fixture-token');await automatic.locator('#m7Connection').getByText('Connected').waitFor({timeout:5000});assert.equal(new URL(automatic.url()).hash,'');assert.equal(await automatic.locator('#token').inputValue(),'fixture-token');await automatic.close();
 const missing=await scenario('good');await missing.locator('#connect').click();await missing.locator('#m7Error').getByText('Not connected: the access key is missing. Start Siftwing from the Start Menu.').waitFor();await missing.close();
 const wrong=await scenario('wrong');await wrong.locator('#token').fill('wrong-token');await wrong.locator('#connect').click();await wrong.locator('#m7Error').getByText('Not connected: the access key does not match. Close this tab and start Siftwing from the Start Menu again.').waitFor();await wrong.close();
 const offline=await scenario('offline');await offline.locator('#token').fill('fixture-token');await offline.locator('#connect').click();await offline.locator('#m7Error').getByText('Siftwing is not running. Start it from the Start Menu.').waitFor();await offline.close();
});
