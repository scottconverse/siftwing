import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

// The cited-answer panel must always send the saved answer model and never
// fall back silently to the engine's default route.
function consolePage() {
  const elements = new Map(), requests = [];
  const make = id => ({ id, value: id === 'token' ? 'test-only' : '', dataset: {}, style: {}, children: [], classList: { add() {}, remove() {} },
    addEventListener(event, handler) { if (event === 'click') this.handler = handler; }, click() { return this.handler?.({ preventDefault() {} }); },
    replaceChildren(...children) { this.children = children; }, append(...children) { this.children.push(...children); }, after() {}, setAttribute() {},
    scrollIntoView() {}, textContent: '', disabled: false });
  const element = id => { if (!elements.has(id)) elements.set(id, make(id)); return elements.get(id); };
  const document = { getElementById: element, visibilityState: 'visible', createElement: tag => ({ ...make(`new-${Math.random()}`), tagName: tag.toUpperCase() }), createTextNode: text => ({ textContent: text }) };
  const replies = { synthesis_create: { id: 'job-1', status: 'RUNNING', routeId: 'route-1' }, synthesis_get: { id: 'job-1', status: 'SUCCEEDED', routeId: 'route-1' }, synthesis_result: { ok: true, policy: 'M4.1', status: 'EMPTY', claims: [], sources: [], withheld: [], answer: null }, research_get: { id: 'run-1', status: 'SUCCEEDED' }, synthesis_list: [], document_list: [] };
  const context = { document, setInterval() {}, setTimeout, clearTimeout, console,
    fetch: async (url, options) => { const name = url.split('/').pop(); const args = JSON.parse(options.body); requests.push({ name, args }); const data = typeof replies[name] === 'function' ? await replies[name](args) : replies[name] ?? {}; return { ok: true, status: 200, json: async () => ({ data }) }; } };
  runInNewContext(['console.js', 'research-console.js', 'model-console.js'].map(name => readFileSync(`apps/${name}`, 'utf8')).join('\n'), context);
  return { context, element, requests, replies, press: async () => { await element('m4Synthesize').click(); await new Promise(resolve => setTimeout(resolve, 450)); } };
}

test('cited-answer panel sends the saved answer model as routeId', async () => {
  const page = consolePage();
  runInNewContext("connected=true; researchSelected='run-1'; modelFrozenRoute={id:'route-1',modelId:'chosen-model'}", page.context);
  await page.press();
  const create = page.requests.find(request => request.name === 'synthesis_create');
  assert.ok(create, 'synthesis_create was not sent');
  assert.equal(create.args.routeId, 'route-1');
  assert.equal(create.args.researchRunId, 'run-1');
});

test('cited-answer panel without a saved answer model shows the message and sends nothing', async () => {
  const page = consolePage();
  runInNewContext("connected=true; researchSelected='run-1'; modelFrozenRoute=null", page.context);
  await page.press();
  assert.equal(page.requests.filter(request => request.name === 'synthesis_create').length, 0);
  const shown = page.element('m4Progress').children.map(child => child.textContent ?? child).join('');
  assert.match(shown, /^Choose an answer model first\./);
  assert.match(shown, /Settings, Answer model/);
});

test('main-route draft without an M4 withheld field reaches assessment and admits only its projection', async () => {
  const page = consolePage();
  const citations = [{ evidenceId:'evidence-1', passageId:'passage-1', start:0, end:24 }];
  const text = 'The application remains pending.';
  page.replies.synthesis_result = { ok:true, status:'PARTIAL', claims:[{text,citations}], sources:[{evidenceId:'evidence-1'}], answer:text };
  page.replies.support_create = { id:'assessment-1', status:'SUCCEEDED' };
  page.replies.support_get = { id:'assessment-1', status:'SUCCEEDED' };
  page.replies.support_result = { ok:true, modelJudgement:true };
  page.replies.support_answer = { ok:true, status:'PARTIAL', modelJudgement:true, semanticSupportVerified:false, certifiedTruth:false, qualityGatePassed:false, assessmentRunIds:['assessment-1'], claims:[{index:0,text,citations}], withheld:[] };
  runInNewContext("connected=true; researchSelected='run-1'; modelFrozenRoute={id:'route-1',modelId:'chosen-model'}", page.context);
  await page.press();
  assert.ok(page.requests.some(request => request.name === 'support_create'));
  assert.ok(page.requests.some(request => request.name === 'support_answer'));
  const admitted = runInNewContext("m4Assessed.get('job-1')", page.context);
  assert.equal(admitted.answer, text);
  assert.equal(admitted.wordCount, 4);
  assert.equal(admitted.claims[0].support, 'model_assessed_supported');
  assert.equal(admitted.semanticSupportVerified, false);
});

test('M4 draft without its required withheld list remains unavailable', async () => {
  const page = consolePage();
  delete page.replies.synthesis_result.withheld;
  runInNewContext("connected=true; researchSelected='run-1'; modelFrozenRoute={id:'route-1',modelId:'chosen-model'}", page.context);
  await page.press();
  assert.equal(page.requests.some(request => request.name === 'support_create'), false);
  assert.equal(runInNewContext("m4Assessed.has('job-1')", page.context), false);
  assert.equal(page.element('m4Progress').textContent, 'The retained draft is unavailable');
});

test('a whole-passage citation marks the line that holds the claim number', () => {
  const page = consolePage();
  const text = 'December 2025 Month in Review\nBuilding Services\nTotal Number of Permits Issued 363 5,377 $20,621,120\nOther 6 104';
  const line = runInNewContext(`wholePassageLine(${JSON.stringify(text)}, 0, ${text.length}, 'According to the December 2025 Month in Review, Longmont issued 5,377 building permits.')`, page.context);
  assert.equal(text.slice(line[0], line[1]), 'Total Number of Permits Issued 363 5,377 $20,621,120');
  assert.equal(runInNewContext(`wholePassageLine('no numbers here', 0, 15, 'It was 12,345.')`, page.context), null);
});

test('the answer says which check ran: word-for-word quotes or references only', () => {
  const page = consolePage();
  const strict = runInNewContext(`answerCheck({policy:'M4.1',claims:[{support:'exact_quote_fact_and_name_checks'}],withheld:[]})`, page.context);
  assert.equal(strict.strict, true);
  assert.match(strict.note, /M4\.1 check/);
  assert.match(strict.note, /word-for-word quote/);
  const light = runInNewContext(`answerCheck({claims:[{support:'references_validated_only'}]})`, page.context),legacyLeftOut = runInNewContext(`leftOutClaims({claims:[{support:'references_validated_only'}]})`, page.context);
  assert.match(legacyLeftOut.children.map(child => child.textContent).join(''), /^No withheld sentences were retained\./);
  assert.equal(light.strict, false);
  assert.match(light.note, /did not check each sentence against a word-for-word quote, a number or a name filter/);
  const leftOut = runInNewContext(`leftOutClaims({claims:[{support:'references_validated_only'}]})`, page.context);
  assert.match(leftOut.children.map(child => child.textContent).join(''), /^No withheld sentences were retained\./);
});

test('reconnect restores the saved route after asynchronous connection refresh', async () => {
  const model = readFileSync('apps/model-console.js', 'utf8');
  const main = readFileSync('apps/console.js', 'utf8');
  const elements = new Map();
  const element = id => { if (!elements.has(id)) elements.set(id, {value: id === 'token' ? 'test-token' : '', dataset: {}, replaceChildren() {}}); return elements.get(id); };
  let connect, shown;
  const route = {id:'retained-route',modelId:'saved-model'};
  const context = {
    $:element, document:{createElement:()=>({})}, localStorage:{getItem:()=>route.id},
    call:async name=>{await new Promise(resolve=>setTimeout(resolve,5));return name==='model_connections_list'?[]:route;},
    action:(id,fn)=>{connect=fn;},refresh:async()=>{},updateConnectionBar(){},status(){},
    showAnswerModel:r=>{shown=r;},pollRunningJobs:async()=>{},loadHistory:async()=>{},
    location:{hash:'#answer'},currentView:()=> 'ask',showPlace(){}
  };
  const helpers=model.slice(0,model.indexOf('function selectedModel()'));
  const refresh=model.slice(model.indexOf('async function refreshModelConnections()'),model.indexOf("modelAction('modelRegister'"));
  const handler=main.split('\n').find(line=>line.startsWith("action('connect',"));
  runInNewContext('let connected=false;\n'+helpers+'\n'+refresh+'\n'+handler,context);
  await connect();
  assert.equal(runInNewContext('modelFrozenRoute.id',context),route.id);
  assert.equal(shown.id,route.id);
  await connect();
  assert.equal(runInNewContext('modelFrozenRoute.id',context),route.id);
  assert.equal(element('modelGenerate').disabled,false);
});
