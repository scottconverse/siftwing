import {Actor} from 'apify';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {researchExtract,loopbackActorService} from '../../packages/research/research-extract.ts';
// A bundled native Actor uses the existing authenticated API. Credentials never
// appear in Actor input, logs or records. No child durable jobs are launched.
await Actor.main(async()=>{
 const {serviceUrl,...input}=await Actor.getInput()??{};
 const endpoint=loopbackActorService(serviceUrl),dataDir=resolve(process.env.APIFY_LOCAL_STORAGE_DIR,'../..');
 const token=process.env.SIFTWING_TOKEN??readFileSync(resolve(dataDir,'api-token'),'utf8').trim();
 if(token.length<24)throw Error('ACTOR_SERVICE_AUTH_UNAVAILABLE');
 const call=async(name,args,{signal})=>{
  const response=await fetch(endpoint+'/v1/tools/'+name,{method:'POST',redirect:'error',headers:{authorization:'Bearer '+token,'content-type':'application/json'},body:JSON.stringify(args),signal});
  const payload=await response.json();if(!response.ok)throw Object.assign(Error('Existing Siftwing operation failed'),{code:payload.code??'ACTOR_OPERATION_FAILED'});return payload.data;
 };
 const output=await researchExtract(input,{call});
 for(const row of output.rows)await Actor.pushData(row);
 await Actor.setValue('OUTPUT',output);
});
