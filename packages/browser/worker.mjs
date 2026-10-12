// Adapt Wagalo bin/browser-worker.mjs owned waiting launchServer/IPC lifecycle.
// Parent assigns containment BEFORE sending launch. No shared/user browser.
import {createServer} from 'node:http';
import {settlePage} from './vendor/wigolo/fetch/settle.ts';
let browserServer,browser,context,proxy,page,closing=false,requestId=0;const pending=new Map(),sockets=new Set();
async function close(){if(closing)return;closing=true;for(const waiter of pending.values())waiter.reject(Error('Browser worker closing'));pending.clear();await context?.close().catch(()=>{});await browser?.close().catch(()=>{});await browserServer?.close().catch(()=>{});for(const socket of sockets)socket.destroy();proxy?.close();process.exit(0);}
process.on('disconnect',close);process.on('SIGTERM',close);process.on('SIGINT',close);
process.on('message',async message=>{
 if(message.type==='close')return close();
 if(message.type==='response'){const waiter=pending.get(message.id);if(waiter){pending.delete(message.id);waiter.resolve(message);}return;}
 if(message.type!=='launch'||browserServer||closing)return;
 try{
  const {chromium}=await import('playwright-core');
  // Backstop denies ALL native HTTP/CONNECT traffic. Admitted page requests
  // must be fulfilled from the guarded parent bridge, never continued.
  proxy=createServer((_req,res)=>{res.writeHead(403);res.end();});proxy.on('connect',(_req,socket)=>socket.end('HTTP/1.1 403 Forbidden\r\n\r\n'));proxy.on('connection',socket=>{sockets.add(socket);socket.once('close',()=>sockets.delete(socket));});
  await new Promise((resolve,reject)=>{proxy.once('error',reject);proxy.listen(0,'127.0.0.1',resolve);});
  browserServer=await chromium.launchServer({executablePath:message.executablePath,headless:true,proxy:{server:`http://127.0.0.1:${proxy.address().port}`,bypass:'<-loopback>'},args:['--disable-background-networking','--disable-component-update','--disable-sync','--disable-quic','--force-webrtc-ip-handling-policy=disable_non_proxied_udp']});
  if(closing)return close();browser=await chromium.connect(browserServer.wsEndpoint());context=await browser.newContext({serviceWorkers:'block',acceptDownloads:false,permissions:[],userAgent:'Siftwing/0.1 (public research)',locale:'en-US'});
  if(typeof context.routeWebSocket!=='function')throw Error('WebSocket interception unavailable');await context.routeWebSocket('**/*',socket=>{process.send?.({type:'gap',reason:'WEBSOCKET_DENIED'});socket.close();});
  await context.route('**/*',async route=>{const req=route.request();try{const url=new URL(req.url());if(!['http:','https:'].includes(url.protocol)||!['GET','HEAD'].includes(req.method())||url.username||url.password){process.send?.({type:'gap',reason:'REQUEST_SCHEME_OR_METHOD_DENIED'});return await route.abort('blockedbyclient');}
    const id=++requestId,response=await new Promise((resolve,reject)=>{pending.set(id,{resolve,reject});process.send?.({type:'request',id,url:req.url(),method:req.method(),resourceType:req.resourceType()});});
    if(response.blocked)return await route.abort('blockedbyclient');
    if(response.finalUrl!==req.url())return await route.fulfill({status:302,headers:{location:response.finalUrl},body:''});
    await route.fulfill({status:response.status,headers:{...response.headers,'content-type':response.contentType},body:req.method()==='HEAD'?Buffer.alloc(0):Buffer.from(response.bytes)});
   }catch{await route.abort('blockedbyclient').catch(()=>{});}});
  page=await context.newPage();context.on('page',other=>{if(other!==page){process.send?.({type:'gap',reason:'POPUP_DENIED'});other.close().catch(()=>{});}});page.on('download',download=>{process.send?.({type:'gap',reason:'DOWNLOAD_DENIED'});download.cancel().catch(()=>{});});
  const started=Date.now();await page.goto(message.input.url,{waitUntil:'domcontentloaded',timeout:message.input.timeoutMs});
  const settled=await settlePage(page,{budgetMs:Math.max(1,Math.min(6000,message.input.timeoutMs-(Date.now()-started))),url:page.url()});
  const capture=await page.evaluate(limit=>{const html=document.documentElement?.outerHTML??'',text=document.body?.innerText??'';if(html.length>limit||text.length>limit)throw Error('Capture character limit');return {html,text,title:document.title.slice(0,180),url:location.href};},message.input.maxResponseBytes);
  process.send?.({type:'captured',capture:{...capture,completeness:settled.completeness,gaps:[]}});
 }catch{process.send?.({type:'error'});await close();}
});
