import {Actor} from 'apify';
import {resolve} from 'node:path';
import {createEvidenceStore} from '../../packages/evidence/index.ts';
import {createDiscovery} from '../../packages/discovery/service.ts';
import {relatedSources} from '../../packages/research/related-sources.ts';
await Actor.main(async()=>{
 const dataDir=resolve(process.env.APIFY_LOCAL_STORAGE_DIR,'../..'),evidenceStore=createEvidenceStore(dataDir),discovery=createDiscovery({dataDir,evidenceStore});
 try{const output=await relatedSources(await Actor.getInput()??{},{discovery,evidenceStore});for(const row of output.rows)await Actor.pushData(row);await Actor.setValue('OUTPUT',output);}
 finally{discovery.close();evidenceStore.close();}
});
