// Shared Chrome session for console tests. A stuck browser step must fail the test, not hang CI.
// Call step('done') at the end of a test; any other last step is printed on failure.
// Teardown is bounded: close the browser first (then kill it), then the local server.
import {chromium} from 'playwright-core';

const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms).unref());
const within=(promise,ms)=>Promise.race([promise.then(()=>true,()=>true),sleep(ms).then(()=>false)]);

export async function browserSession(t,{executablePath,server}){
 const steps=[];let last='launch';
 const step=name=>{last=name;steps.push(name);};
 const browserServer=await chromium.launchServer({executablePath,headless:true});
 const browser=await chromium.connect(browserServer.wsEndpoint());
 t.after(async()=>{
  if(!await within(browser.close(),10000))await browserServer.kill();
  else await within(browserServer.close(),10000)||await browserServer.kill();
  if(server){server.closeAllConnections();await within(new Promise(resolve=>server.close(resolve)),5000);}
  if(last!=='done')console.error(`[${t.name}] stopped at browser step: ${last}`);
 });
 const context=async options=>{const ctx=await browser.newContext(options);ctx.setDefaultTimeout(15000);return ctx;};
 return {browser,context,step,steps:()=>steps,last:()=>last};
}
