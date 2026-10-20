import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,writeFileSync,rmSync,existsSync,readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildClaudeArgs,subscriptionReadiness,createClaudeSubscriptionAdapter } from '../packages/subscriptions/index.ts';
import { runJsonlWorker } from '../packages/subscriptions/worker.ts';
import { createHash } from 'node:crypto';
import { createGeminiSubscriptionAdapter,issueInternalGeminiQualification,geminiReadiness } from '../packages/subscriptions/gemini.ts';
import {buildCodexProfile,codexStreamGuard} from '../packages/subscriptions/codex.ts';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';

test('Codex profile disables each inherited MCP server, binds configuration and never puts prompt or credentials into argv',t=>{
 const parent=resolve('work/m4-data');mkdirSync(parent,{recursive:true});const cwd=mkdtempSync(join(parent,'codex-profile-check-')),home=join(cwd,'home');mkdirSync(home);t.after(()=>rmSync(cwd,{recursive:true}));
 writeFileSync(join(home,'config.toml'),'[mcp_servers.saved]\ncommand="fixture-command"\n');
 const profile=buildCodexProfile({modelId:'gpt-6.1-sol',effort:'medium',cwd,home}),args=profile.args();assert.ok(args.includes('mcp_servers.saved.enabled=false'));assert.ok(!args.includes('mcp_servers={}'));assert.ok(args.includes('features.computer_use=false'));assert.ok(!args.some(value=>value.includes('fixture-command')));assert.equal(profile.env.CODEX_HOME,home);
 assert.throws(()=>buildCodexProfile({modelId:'auto',cwd,home}),{code:'MODEL_UNQUALIFIED'});assert.throws(()=>buildCodexProfile({modelId:'gpt-6.1-sol',effort:'high',cwd,home}),{code:'UNSUPPORTED_EFFORT'});
 writeFileSync(join(home,'config.toml'),'[mcp_servers.changed]\ncommand="fixture-command"\n');assert.throws(()=>profile.validate(),{code:'PROFILE_BINDING_MISMATCH'});
});
test('Codex native stream accepts only its fixed legacy notice and complete text, rejecting ignored restrictions and tools',()=>{
 const notice=key=>({type:'item.completed',item:{type:'error',message:'Codex is ignoring 1 unrecognized configuration setting: `'+key+'` is ignored.'}});
 const guard=codexStreamGuard();guard.accept({type:'thread.started',thread_id:'fixture-thread'});guard.accept(notice('computer_use.windows.always_allowed_app_ids'));guard.accept({type:'turn.started'});guard.accept({type:'item.completed',item:{type:'agent_message',text:'Fixture answer'}});guard.accept({type:'turn.completed',usage:{input_tokens:7,output_tokens:2}});assert.equal(guard.finish().text,'Fixture answer');assert.deepEqual(guard.finish().ignoredLegacyKeys,['computer_use.windows.always_allowed_app_ids']);
 const ignored=codexStreamGuard();assert.throws(()=>ignored.accept(notice('features.shell_tool')),{code:'TOOLS_NOT_DISABLED'});
 const tool=codexStreamGuard();tool.accept({type:'turn.started'});assert.throws(()=>tool.accept({type:'item.started',item:{type:'command_execution'}}),{code:'TOOLS_NOT_DISABLED'});
 const partial=codexStreamGuard();partial.accept({type:'turn.started'});partial.accept({type:'item.completed',item:{type:'agent_message',text:'partial'}});assert.throws(()=>partial.finish(),{code:'INCOMPLETE_OUTPUT'});
 const auth=codexStreamGuard();assert.throws(()=>auth.accept({type:'error',message:'401 unauthorized'}),{code:'AUTH_UNAVAILABLE'});
});

function fixture(t,mode='success'){
 const cwd=mkdtempSync(join(tmpdir(),'siftwing-subscription-'));
 const script=join(cwd,'fixture.mjs');
 writeFileSync(script,`import{writeFileSync}from'node:fs';import{spawn}from'node:child_process';
let input='';process.stdin.on('data',b=>input+=b);process.stdin.on('end',()=>{
 const mode=${JSON.stringify(mode)};const emit=e=>console.log(JSON.stringify(e));
 writeFileSync('pid',String(process.pid));writeFileSync('argv',JSON.stringify(process.argv.slice(2)));writeFileSync('input',input);
 if(mode==='orphan-pipes'){const c=spawn(process.execPath,['-e',"setInterval(()=>{},1000)"],{stdio:['ignore',1,2],windowsHide:true});writeFileSync('childPid',String(c.pid));c.unref();}
 if(mode==='hang'||mode==='descendant'){if(mode==='descendant'){const c=spawn(process.execPath,['-e',"setInterval(()=>{},1000)"],{stdio:'ignore',windowsHide:true});writeFileSync('childPid',String(c.pid));}setInterval(()=>{},1000);return;}
 if(mode==='overflow'){process.stdout.write('x'.repeat(10000));setInterval(()=>{},1000);return;}
 if(mode==='stderr'||mode==='stderr-overflow'){process.stderr.write(mode==='stderr'?'fixture-secret-do-not-expose':'secret'.repeat(20000));process.exitCode=3;return;}
 if(mode==='malformed'){console.log('non-JSON fixture-secret-do-not-expose');return;}
 if(mode==='rate-before')emit({type:'rate_limit_event',rate_limit_info:{status:'allowed'}});
 if(mode!=='no-init')emit({type:'system',subtype:'init',tools:mode==='roster'?['Read']:[],model:'reported-native-model'});
 if(['thinking-progress','thinking-invalid','thinking-tool'].includes(mode))emit({type:'system',subtype:'thinking_tokens',estimated_tokens:12,estimated_tokens_delta:mode==='thinking-invalid'?-1:12,...(mode==='thinking-tool'?{tool_use:{name:'Read'}}:{})});
 if(['rate','rate-tool','rate-malformed'].includes(mode))emit({type:'rate_limit_event',rate_limit_info:{status:mode==='rate-malformed'?'fixture-secret-do-not-expose':'allowed_warning',resetsAt:123},uuid:'fixture-secret-do-not-expose',session_id:'fixture-secret-do-not-expose'});
 if(mode==='unknown'){emit({type:'fixture-secret-do-not-expose',content:'fixture-secret-do-not-expose'});return;}
 if(mode==='tool'||mode==='rate-tool'){emit({type:'assistant',message:{content:[{type:'tool_use',name:'Bash',input:{command:'fixture-secret-do-not-expose'}}]}});setInterval(()=>{},1000);return;}
 if(mode==='partial')return;
 emit({type:'assistant',message:{content:[{type:'text',text:'Fixture answer'}]}});
 emit({type:'result',subtype:mode==='failed'?'error_max_turns':'success',is_error:mode==='failed',result:'Fixture answer',usage:{input_tokens:4,output_tokens:2}});
 if(mode==='rate-after')emit({type:'rate_limit_event',rate_limit_info:{status:'allowed'}});
});`);
 t.after(()=>rmSync(cwd,{recursive:true}));
 const launch=request=>runJsonlWorker({...request,executable:process.execPath,argv:[script,...request.argv],cwd});
 return{cwd,script,launch,adapter:createClaudeSubscriptionAdapter({executable:process.execPath,cwd,worker:launch})};
}
const request={modelId:'claude-fixture-exact',prompt:'Untrusted prompt $(echo no); & arbitrary text',timeoutMs:2000};
test('successful subscription root exit closes an owned descendant retaining stdout pipes',{skip:process.platform!=='win32'},async t=>{
 const {adapter,cwd}=fixture(t,'orphan-pipes'),result=await adapter.generate(request);
 assert.equal(result.text,'Fixture answer');assert.equal(result.receipt.worker.physicalSettlement,true);
 for(const file of ['pid','childPid'])assert.throws(()=>process.kill(Number(readFileSync(join(cwd,file),'utf8')),0),{code:'ESRCH'});
});
test('Claude documented thinking-token progress preserves the empty-tool boundary',async t=>{
 const good=fixture(t,'thinking-progress');assert.equal((await good.adapter.generate(request)).text,'Fixture answer');
 for(const mode of ['thinking-invalid','thinking-tool']){const bad=fixture(t,mode);await assert.rejects(bad.adapter.generate(request),{code:'MALFORMED_OUTPUT'});}
});
test('Claude argv preserves actual empty tool arguments and exact model without bare/auth fallback',()=>{
 const args=buildClaudeArgs({...request,effort:'xhigh'});
 assert.equal(args[args.indexOf('--tools')+1],'');assert.ok(args.includes('--restricted'));assert.ok(args.includes('--strict-mcp-config'));assert.equal(args[args.indexOf('--model')+1],request.modelId);assert.ok(!args.includes('--bare'));assert.ok(!args.includes('--dangerously-skip-permissions'));assert.ok(!args.includes(request.prompt));
});
test('Claude fake native stream qualifies empty roster and retains only reported model and usage',async t=>{
 const{adapter,cwd}=fixture(t);const result=await adapter.generate(request);
 assert.equal(result.text,'Fixture answer');assert.equal(result.receipt.actual.modelId,'reported-native-model');assert.equal(result.receipt.actual.effort,null);assert.equal(result.receipt.toolsQualified,true);assert.equal(result.receipt.usage.inputTokens,4);
 const args=JSON.parse(readFileSync(join(cwd,'argv'),'utf8'));assert.equal(args[args.indexOf('--tools')+1],'');assert.equal(readFileSync(join(cwd,'input'),'utf8'),request.prompt+'\n');assert.equal(Object.hasOwn(result.receipt.worker,'events'),false);
});
test('subscription readiness distinguishes missing executables from unsupported tools',()=>{
 assert.equal(subscriptionReadiness('claude','C:/nonexistent/siftwing-cli.exe').status,'EXECUTABLE_NOT_FOUND');assert.equal(subscriptionReadiness('codex',process.execPath).status,'TOOLS_NOT_PROVEN_DISABLED');assert.equal(subscriptionReadiness('gemini',process.execPath).status,'TOOLS_NOT_PROVEN_DISABLED');
});
test('documented rate-limit metadata preserves strict generation qualification and safe failure diagnostics',async t=>{
 for(const mode of ['rate','rate-after']){const accepted=fixture(t,mode);const success=await accepted.adapter.generate(request);assert.equal(success.text,'Fixture answer');assert.equal(success.receipt.toolsQualified,true);}
 for(const[mode,code,stage,eventType]of[
  ['rate-tool','TOOLS_NOT_DISABLED','stream','assistant'],
  ['rate-before','INCOMPLETE_OUTPUT','before-init','rate_limit_event'],
  ['rate-malformed','MALFORMED_OUTPUT','stream','rate_limit_event'],
  ['unknown','MALFORMED_OUTPUT','stream','unknown'],
  ['malformed','MALFORMED_OUTPUT','jsonl','unknown'],
  ['partial','INCOMPLETE_OUTPUT','finish','unknown']
 ]){const{adapter}=fixture(t,mode);await assert.rejects(adapter.generate(request),error=>{
  assert.equal(error.code,code);assert.equal(error.workerReceipt.physicalSettlement,true);assert.deepEqual(error.workerReceipt.protocolDiagnostic,{stage,eventType});assert.ok(!JSON.stringify(error).includes('fixture-secret'));return true;
 });}
});
test('native nonempty roster and tool-use events reject and terminate work',async t=>{
 for(const mode of ['roster','tool']){const{adapter}=fixture(t,mode);await assert.rejects(adapter.generate(request),e=>e.code==='TOOLS_NOT_DISABLED'&&!JSON.stringify(e).includes('fixture-secret'));}
});
test('malformed, partial and provider error responses never qualify as success',async t=>{
 for(const mode of ['malformed','partial','failed','no-init']){const{adapter}=fixture(t,mode);await assert.rejects(adapter.generate(request),e=>['MALFORMED_OUTPUT','INCOMPLETE_OUTPUT','PROVIDER_FAILED'].includes(e.code)&&!e.message.includes('fixture-secret'));}
});
test('bounded stdout and stderr errors keep raw diagnostics and source text out of errors',async t=>{
 for(const mode of ['overflow','stderr','stderr-overflow']){const{adapter}=fixture(t,mode);await assert.rejects(adapter.generate({...request,maxOutputBytes:1024}),e=>['OUTPUT_LIMIT','WORKER_EXIT'].includes(e.code)&&!JSON.stringify(e).includes('fixture-secret'));}
});
function alive(pid){try{process.kill(pid,0);return true;}catch{return false;}}
test('deadline settles only after actual parent and descendant process termination',async t=>{
 const{adapter,cwd}=fixture(t,'descendant');await assert.rejects(adapter.generate({...request,timeoutMs:500}),e=>e.code==='TIMEOUT');
 const {readFileSync}=await import('node:fs');assert.ok(existsSync(join(cwd,'childPid')));assert.equal(alive(Number(readFileSync(join(cwd,'pid'),'utf8'))),false);assert.equal(alive(Number(readFileSync(join(cwd,'childPid'),'utf8'))),false);
});
test('caller cancellation waits for physical worker settlement and pre-abort launches nothing',async t=>{
 const{adapter,cwd}=fixture(t,'hang'),ctrl=new AbortController();const pending=adapter.generate(request,{signal:ctrl.signal});
 const start=Date.now();while(!existsSync(join(cwd,'pid'))&&Date.now()-start<1000)await new Promise(r=>setTimeout(r,10));assert.ok(existsSync(join(cwd,'pid')),'Worker must launch before cancellation');ctrl.abort(new Error('secret abort reason'));
 await assert.rejects(pending,e=>e.code==='CANCELLED'&&!e.message.includes('secret'));const{readFileSync}=await import('node:fs');assert.equal(alive(Number(readFileSync(join(cwd,'pid'),'utf8'))),false);
 const before=fixture(t,'hang'),already=new AbortController();already.abort();await assert.rejects(before.adapter.generate(request,{signal:already.signal}),e=>e.code==='CANCELLED');assert.equal(existsSync(join(before.cwd,'pid')),false);
});
test('worker rejects missing executable and stdin overflow without leaking prompt',async()=>{
 await assert.rejects(runJsonlWorker({executable:'C:/nonexistent/siftwing-cli.exe',argv:[],input:'fixture-secret',timeoutMs:1000}),e=>e.code==='EXECUTABLE_NOT_FOUND'&&!e.message.includes('fixture-secret'));
 await assert.rejects(runJsonlWorker({executable:process.execPath,argv:[],input:'secret'.repeat(1000),maxInputBytes:100,timeoutMs:1000}),e=>e.code==='INPUT_LIMIT');
});
test('unqualified effort, model aliases and forged request options fail before launching a worker',async t=>{
 const{adapter,cwd}=fixture(t);
 await assert.rejects(adapter.generate({...request,effort:'xhigh'}),e=>e.code==='UNSUPPORTED_EFFORT');
 await assert.rejects(adapter.generate({...request,modelId:'sonnet'}),e=>e.code==='MODEL_REQUIRED');
 await assert.rejects(adapter.generate({...request,tools:['Bash']}),e=>e.code==='INVALID_REQUEST');
 assert.equal(existsSync(join(cwd,'pid')),false);
});
test('adapter close cancels active work and waits for physical exit',async t=>{
 const{adapter,cwd}=fixture(t,'hang');const pending=adapter.generate(request);const caught=assert.rejects(pending,e=>e.code==='CANCELLED');
 const start=Date.now();while(!existsSync(join(cwd,'pid'))&&Date.now()-start<1000)await new Promise(r=>setTimeout(r,10));assert.ok(existsSync(join(cwd,'pid')));
 await adapter.close();await caught;assert.equal(alive(Number(readFileSync(join(cwd,'pid'),'utf8'))),false);
});
test('Gemini qualified JSONL fixture admits exact actual stats and rejects tools fallback partial and forged qualification',async t=>{
 const cwd=mkdtempSync(join(tmpdir(),'siftwing-gemini-protocol-'));t.after(()=>rmSync(cwd,{recursive:true}));
 const script=join(cwd,'gemini.mjs'),settings=join(cwd,'settings.json'),modeFile=join(cwd,'mode');
 writeFileSync(settings,JSON.stringify({tools:{core:[]},admin:{mcp:{enabled:false},extensions:{enabled:false},skills:{enabled:false}},hooksConfig:{enabled:false}}));
 writeFileSync(script,`import{readFileSync,writeFileSync}from'node:fs';let input='';process.stdin.on('data',b=>input+=b);process.stdin.on('end',()=>{const mode=readFileSync('mode','utf8'),emit=e=>console.log(JSON.stringify(e));writeFileSync('seen',JSON.stringify({input,argv:process.argv.slice(2),marker:process.env.SIFTWING_FIXTURE_ENV,ambient:process.env.GEMINI_API_KEY??null}));emit({type:'init',model:'gemini-fixture-exact'});emit({type:'message',role:'user',content:input});if(mode==='tool')emit({type:'tool_use',tool_name:'run_shell_command',parameters:{command:'fixture-secret-do-not-expose'}});if(mode==='unknown')emit({type:'fixture-secret-do-not-expose'});emit({type:'message',role:'assistant',content:'Fixture Gemini answer'});if(mode==='partial')return;emit({type:'result',status:mode==='failed'?'error':'success',stats:{tool_calls:mode==='tool-stats'?1:0,models:{[mode==='fallback'?'gemini-other-model':'gemini-fixture-exact']:{input_tokens:7,output_tokens:3}}}});});`);
 const sha=path=>createHash('sha256').update(readFileSync(path)).digest('hex');
 const profile={sourceCommit:'51617c1bcbcb038291125b092501b4342f4e7f77',cliVersion:'fixture-only',modelId:'gemini-fixture-exact',executablePath:process.execPath,executablePathSha256:sha(process.execPath),cliEntryPath:script,cliEntryPathSha256:sha(script),settingsPath:settings,settingsPathSha256:sha(settings),runtimeReceiptId:'synthetic-fixture-not-native-provider',proofs:['EMPTY_TOOL_REGISTRY','MCP_DISABLED','EXTENSIONS_DISABLED','HOOKS_DISABLED','CLI_GOOGLE_LOGIN','NO_MODEL_FALLBACK','LITERAL_INPUT'],env:{SystemRoot:process.env.SystemRoot,GEMINI_CLI_SYSTEM_SETTINGS_PATH:settings,SIFTWING_FIXTURE_ENV:'snapshot'}};
 assert.throws(()=>issueInternalGeminiQualification({...profile,env:{...profile.env,GEMINI_API_KEY:'fixture-secret'}}),e=>e.code==='AUTH_PROFILE_NOT_ISOLATED');
 assert.throws(()=>issueInternalGeminiQualification({...profile,modelId:'auto'}),e=>e.code==='MODEL_REQUIRED');assert.throws(()=>issueInternalGeminiQualification({...profile,proofs:{includes:()=>true}}),e=>e.code==='PROFILE_QUALIFICATION_REQUIRED');assert.throws(()=>issueInternalGeminiQualification({...profile,settingsPath:join(cwd,'fixture-secret-missing')}),e=>e.code==='PROFILE_BINDING_MISMATCH'&&!JSON.stringify(e).includes('fixture-secret'));
 let launches=0;const blocked=createGeminiSubscriptionAdapter({executable:process.execPath,cliEntryPath:script,qualification:{generationOnly:true},worker:()=>{launches++;}});
 assert.equal(geminiReadiness(process.execPath).status,'CLI_ENTRYPOINT_REQUIRED');assert.equal(blocked.readiness().status,'PROFILE_QUALIFICATION_REQUIRED');
 await assert.rejects(blocked.generate({modelId:profile.modelId,prompt:'test'}),e=>e.code==='PROFILE_QUALIFICATION_REQUIRED');assert.equal(launches,0);
 const qualification=issueInternalGeminiQualification(profile);profile.env.SIFTWING_FIXTURE_ENV='mutated';
 const adapter=createGeminiSubscriptionAdapter({executable:process.execPath,cliEntryPath:script,qualification,cwd});
 const raw={modelId:profile.modelId,prompt:'/command @C:/secret.txt',timeoutMs:3000};writeFileSync(modeFile,'success');
 const result=await adapter.generate(raw);assert.equal(result.text,'Fixture Gemini answer');assert.equal(result.receipt.actual.modelId,profile.modelId);assert.equal(result.receipt.actual.modelSource,'native-result-stats');assert.equal(result.receipt.configured.modelId,profile.modelId);assert.equal(result.receipt.usage.inputTokens,7);assert.equal(result.receipt.worker.physicalSettlement,true);assert.equal(result.receipt.toolRosterSource,'qualified-profile');
 const seen=JSON.parse(readFileSync(join(cwd,'seen'),'utf8'));assert.ok(seen.input.startsWith('Siftwing generation request'));assert.ok(seen.input.includes('\\@C:/secret.txt'));assert.equal(seen.marker,'snapshot');assert.equal(seen.ambient,null);assert.deepEqual(seen.argv,['--model',profile.modelId,'--output-format','stream-json']);
 await assert.rejects(adapter.generate({...raw,modelId:'gemini-unqualified'}),e=>e.code==='MODEL_FALLBACK_NOT_DISABLED');await assert.rejects(adapter.generate({...raw,effort:'high'}),e=>e.code==='UNSUPPORTED_EFFORT');
 for(const[mode,code]of[['tool','TOOLS_NOT_DISABLED'],['tool-stats','TOOLS_NOT_DISABLED'],['fallback','MALFORMED_OUTPUT'],['partial','INCOMPLETE_OUTPUT'],['failed','PROVIDER_FAILED'],['unknown','MALFORMED_OUTPUT']]){writeFileSync(modeFile,mode);await assert.rejects(adapter.generate(raw),e=>e.code===code&&!JSON.stringify(e).includes('fixture-secret'));}
 writeFileSync(settings,'{}');await assert.rejects(adapter.generate(raw),e=>e.code==='PROFILE_BINDING_MISMATCH');await adapter.close();
});
