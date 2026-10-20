import {Actor} from 'apify';
import {resolve} from 'node:path';
import {createEvidenceStore} from '../../packages/evidence/index.ts';
import {createDiscovery} from '../../packages/discovery/service.ts';
import {relatedSources} from '../../packages/research/related-sources.ts';
import {createLocalSimilarity} from '../../packages/search/similarity.ts';
await Actor.main(async()=>{
 const dataDir=resolve(process.env.APIFY_LOCAL_STORAGE_DIR,'../..'),evidenceStore=createEvidenceStore(dataDir),discovery=createDiscovery({dataDir,evidenceStore}),similarity=createLocalSimilarity({dataDir:resolve(process.env.APIFY_LOCAL_STORAGE_DIR,'similarity-runtime')});
 try{const output=await relatedSources(await Actor.getInput()??{},{discovery,evidenceStore,similarity});for(const row of output.rows)await Actor.pushData(row);await Actor.setValue('OUTPUT',output);}
 finally{await similarity.close();discovery.close();evidenceStore.close();}
});
