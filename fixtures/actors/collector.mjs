import { Actor } from 'apify';
// Official Apify SDK lifecycle, following apify/actor-scraper shared runActor.
await Actor.main(async()=>{
 const input=await Actor.getInput()??{};
 if(input.delayMs) await new Promise(r=>setTimeout(r,input.delayMs));
 if(input.url){
  const response=await fetch(input.url,{signal:AbortSignal.timeout(10000)});
  if(!response.ok)throw new Error(`Collection failed: HTTP ${response.status}`);
  const bytes=Buffer.from(await response.arrayBuffer());
  await Actor.pushData({url:input.url,sourceUrl:input.url,finalUrl:response.url,text:bytes.toString('utf8'),bytesBase64:bytes.toString('base64'),contentType:response.headers.get('content-type')??'application/octet-stream',retrievedAt:new Date().toISOString(),completeness:'full'});
 }else await Actor.pushData({generated:true,text:input.text??'Siftwing Actor result',retrievedAt:new Date().toISOString()});
 await Actor.setValue('OUTPUT',{collected:1});
});
