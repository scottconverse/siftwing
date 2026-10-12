import { Platform } from '../../packages/platform/index.mjs';
const p=new Platform({dataDir:process.argv[2]});
const actor=p.createActor({name:'crash-fixture',entrypoint:'tree.mjs'});
const run=await p.runActor(actor.id);
process.send(run);
