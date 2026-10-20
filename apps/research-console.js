// Browser integration glue over the same Wagalo/Wigolo-backed service contracts.
let researchSelected;
let researchPacket;
let sourceEvidence;
let pollingResearch = false;
const sourceRecords = new Map();
const pdfOcrChoices = new Map();
const lines = id => $(id).value.split('\n').map(value => value.trim()).filter(Boolean);
function message(container, text) { const p = document.createElement('p'); p.textContent = text; container.append(p); }
async function inspectEvidence(id, offset = 0) { sourceEvidence = id; $('evidenceId').value = id; try { showEvidence(await call('evidence_page', { evidenceId: id, offset, size: 2000 })); if (typeof showPlace === 'function' && typeof location !== 'undefined' && document.querySelector?.('.view')) { history.replaceState?.(null, '', '#library'); showPlace('library', $('evidenceOutput')); } else $('evidenceOutput').scrollIntoView({ block: 'nearest' }); } catch (error) { status(error.message, true); } }
async function sourceRecord(id) { if (!sourceRecords.has(id)) sourceRecords.set(id, await call('evidence_get', { evidenceId: id })); return sourceRecords.get(id); }
async function renderSources(container, ids) {
  for (const id of ids) {
    const source = await sourceRecord(id);
    const article = document.createElement('article');
    const title = document.createElement('h3'); title.textContent = source.title || source.finalUrl || source.sourceUrl; article.append(title);
    const link = document.createElement('a'); link.href = source.finalUrl || source.sourceUrl; link.target = '_blank'; link.rel = 'noopener noreferrer'; link.textContent = source.sourceUrl; article.append(link);
    const isPdf = source.contentType?.split(';')[0].trim().toLowerCase() === 'application/pdf';
    message(article, `${isPdf ? 'PDF' : 'Web page'} · saved ${friendlyTime(source.retrievedAt) || source.retrievedAt} · ${source.sourceCompleteness === 'full' ? 'all text kept' : 'some text kept'}`);
    const idLine = document.createElement('p'); idLine.className = 'hint'; idLine.style.fontFamily = 'ui-monospace,Consolas,monospace'; idLine.style.fontSize = '12px'; idLine.textContent = `ID ${id}`; article.append(idLine);
    const button = document.createElement('button'); button.textContent = 'Read'; article.append(button); bindFeedback(button, () => inspectEvidence(id), `read-source-${id}`);
    if (isPdf) {
      const label=document.createElement('label'),ocr=document.createElement('input');label.className='check';ocr.type='checkbox';ocr.checked=pdfOcrChoices.get(id)??true;ocr.onchange=()=>pdfOcrChoices.set(id,ocr.checked);label.append(ocr,document.createTextNode(' Read scanned pages too'));article.append(label);
      const process=document.createElement('button');process.textContent='Read this PDF';article.append(process);const progressKey=`process-pdf-${id}`;bindFeedback(process,async()=>{progressBegin(progressKey);const job=await startRetainedPdf(id,ocr.checked,{},false);progressSet(progressKey,{runId:job.id,state:'Working',stage:'Reading PDF pages'});},progressKey);if(!progressStates.has(progressKey))progressSet(progressKey,{state:'Waiting',stage:'Ready to start'});
    }
    container.append(article);
  }
}
async function refreshResearch() {
  if (pollingResearch) return;
  pollingResearch = true;
  try {
    const [runs, collections] = await Promise.all([call('research_list'), call('collection_list')]);
    options('researchRuns', runs.map(run => ({ id: run.id, name: `${shortText(run.question || 'Research', 70)} · ${friendlyTime(run.createdAt)} · ${plainStatus(run.status, run.outcome).label}` })));
    options('collections', collections);
    if (researchSelected && runs.some(run => run.id === researchSelected)) { $('researchRuns').value = researchSelected; await inspectResearch(); }
  } finally { pollingResearch = false; }
}
async function inspectResearch() {
  researchSelected = $('researchRuns').value;
  if (!researchSelected) { $('researchProgress').textContent = 'No research run selected.'; return; }
  const run = await call('research_get', { runId: researchSelected });
  progressFromRun('researchStart',run);
  const ledger = run.research || {};
  $('researchProgress').replaceChildren(statusChip(run.status, run.outcome), document.createTextNode(` ${shortText(run.question, 120)} · ${ledger.searchesUsed ?? 0} of ${ledger.maxSearches ?? '?'} searches · ${ledger.fetchesUsed ?? 0} of ${ledger.maxFetches ?? '?'} pages opened${run.statusMessage ? ` · ${run.statusMessage}` : ''}`));
  for (const [id, allowed] of [['researchPause', run.status === 'RUNNING'], ['researchResume', run.status === 'PAUSED'], ['researchCancel', ['READY', 'RUNNING', 'PAUSED'].includes(run.status)]]) { $(id).dataset.stateDisabled = String(!allowed); $(id).disabled = !allowed; }
  researchPacket = await call('research_result', { runId: researchSelected });
  const panel = document.createElement('div');
  message(panel, `Result: ${researchPacket.outcome === 'COMPLETE' ? 'all requested sources found' : researchPacket.outcome === 'PARTIAL' ? 'some sources found, with gaps' : researchPacket.outcome || 'not finished yet'}. Siftwing has not checked whether the sources prove the answer.`);
  if (researchPacket.browser) {
    const browser = researchPacket.browser;
    message(panel, `Browser sources: ${browser.attempts.length}/${browser.plan.urls.length} attempted. Charged response-byte allowance: ${browser.chargedResponseBytes}/${browser.plan.maxTotalBytes}. Known actual bytes: ${browser.actualKnownResponseBytes ?? 'unknown after interruption or failure'}.`);
    for (const attempt of browser.attempts) message(panel, `Browser source ${attempt.requestedUrl}: ${attempt.status}. DOM text and original HTTP responses are retained separately; coverage remains partial.`);
    for (const omission of browser.omissions) message(panel, `Browser omission: ${JSON.stringify(omission)}`);
  }
  if (researchPacket.stopReason) message(panel, `Stopped: ${researchPacket.stopReason}`);
  for (const requirement of researchPacket.requirements || []) message(panel, `${requirement.label}: ${requirement.status}`);
  if ((researchPacket.evidenceIds || []).length) await renderSources(panel, researchPacket.evidenceIds);
  else message(panel, 'No acquired sources retained yet. Search listings and failed fetches do not count as source evidence.');
  for (const warning of researchPacket.warnings || []) message(panel, `Notice: ${warning}`);
  for (const gap of researchPacket.accessGaps || []) message(panel, `Access gap: ${typeof gap === 'string' ? gap : JSON.stringify(gap)}`);
  for (const receipt of researchPacket.searchReceipts || []) for (const outcome of receipt.engineOutcomes || []) if (outcome.ok === false || ['blocked', 'timeout', 'error'].includes(outcome.status)) message(panel, `Engine ${outcome.engine}: ${outcome.status} · ${outcome.message || outcome.code || 'Source discovery incomplete'}`);
  for (const failure of ledger.searches || []) if (failure.failureCode) message(panel, `Search failure: ${failure.failureCode} · ${failure.query}`);
  for (const failure of ledger.fetches || []) if (String(failure.evidenceId).startsWith('ERROR:')) message(panel, `Source acquisition failed: ${failure.evidenceId} · ${failure.canonicalUrl}`);
  const details = document.createElement('details'); const summary = document.createElement('summary'); summary.textContent = 'Inspect complete retained packet'; const pre = document.createElement('pre'); pre.textContent = JSON.stringify(researchPacket, null, 2); details.append(summary, pre); panel.append(details);
  $('researchPacket').replaceChildren(panel);
  if(run.status==='SUCCEEDED'&&progressStates.get('researchStart')?.runId===run.id&&!progressStates.get('researchStart')?.terminalNotified){
    const pdfId=(researchPacket.evidenceIds||[]).find(id=>sourceRecords.get(id)?.contentType?.split(';')[0].trim().toLowerCase()==='application/pdf');
    progressSet('researchStart',{result:pdfId?'Sources collected, including a PDF.':'Sources collected.',next:pdfId?'Next: press Read this PDF':'Next: read the sources below.',terminalNotified:true});
    if(pdfId)pointNext(feedbackStates.get(`process-pdf-${pdfId}`)?.element,`process-pdf-${pdfId}`);
  }
  await refreshM4Answer(run);
}

let m4ResearchId, m4JobId, m4RenderedId;
const m4DocumentChoices=new Map();
async function refreshM4Documents() {
  const eligible=new Set(researchPacket?.evidenceIds||[]);
  const jobs=(await call('document_list')).filter(job=>job.status==='SUCCEEDED'&&['COMPLETE','PARTIAL'].includes(job.outcome)&&eligible.has(job.evidenceId));
  const ids=new Set(jobs.map(job=>job.id));for(const id of m4DocumentChoices.keys())if(!ids.has(id))m4DocumentChoices.delete(id);
  const list=document.createElement('div');
  for(const job of jobs){
    const label=document.createElement('label'),check=document.createElement('input');check.type='checkbox';check.style.width='auto';check.dataset.documentRunId=job.id;
    if(!m4DocumentChoices.has(job.id))m4DocumentChoices.set(job.id,job.input?.ocr===false&&[...m4DocumentChoices.values()].filter(Boolean).length<4);
    check.checked=m4DocumentChoices.get(job.id);
    check.onchange=()=>{if(check.checked&&[...m4DocumentChoices.values()].filter(Boolean).length>=4){check.checked=false;$('m4Progress').textContent='Choose at most four completed PDFs.';return;}m4DocumentChoices.set(job.id,check.checked);};
    label.append(check,document.createTextNode(` ${job.sourceUrl||job.evidenceId} · ${job.outcome} · ${job.input?.ocr===false?'text layer':'OCR needs review'} · ${job.id.slice(0,8)}`));list.append(label);
  }
  if(!jobs.length)message(list,'No completed PDF jobs for this research.');
  $('m4Documents').replaceChildren(list);
}
// The console always names the saved answer model; it never relies on the engine's default route.
function m4SynthesisArgs(researchRunId,documentRunIds,routeId){return documentRunIds.length?{researchRunId,routeId,documentRunIds,maxCharsPerSource:12000}:{researchRunId,routeId};}
// Display-only formatting keeps a raw UTF-16 position for every visible
// character, so highlighting still follows the original retained offsets.
function displayM4Text(container,raw,quoteStart=-1,quoteEnd=-1) {
  const fragment=document.createDocumentFragment();let buffered='',marked=false;
  const flush=()=>{if(!buffered)return;const node=marked?document.createElement('mark'):document.createTextNode('');node.textContent=buffered;fragment.append(node);buffered='';};
  const emit=(text,position)=>{const next=position>=quoteStart&&position<quoteEnd;if(next!==marked){flush();marked=next;}buffered+=text;};
  const plain=(text,offset)=>{for(let i=0;i<text.length;i++){
    const char=text[i],position=offset+i;
    if(/[*_`#>~\[\]|\\]/u.test(char))continue;
    if(/[-+]/u.test(char)&&/^\s*$/u.test(raw.slice(raw.lastIndexOf('\n',position-1)+1,position))&&/\s/u.test(raw[position+1]??''))continue;
    if(/[-=]/u.test(char)&&/^\s*[-=]{3,}\s*$/u.test(raw.slice(raw.lastIndexOf('\n',position-1)+1,raw.indexOf('\n',position)===-1?raw.length:raw.indexOf('\n',position))))continue;
    emit(char,position);
  }};
  let cursor=0;
  for(const match of raw.matchAll(/!?\[([^\]]*)\]\(([^)]+)\)/gu)) {
    plain(raw.slice(cursor,match.index),cursor);
    const labelStart=match.index+match[0].indexOf('[')+1,urlStart=match.index+match[0].indexOf('](')+2;
    plain(match[1],labelStart);emit(' (',urlStart);
    for(let i=0;i<match[2].length;i++)emit(match[2][i],urlStart+i);
    emit(')',match.index+match[0].length-1);cursor=match.index+match[0].length;
  }
  plain(raw.slice(cursor),cursor);flush();container.replaceChildren(fragment);
}
function m4Button(id,disabled) { $(id).dataset.stateDisabled=String(disabled);$(id).disabled=disabled; }
async function refreshM4Answer(researchRun) {
  if(m4ResearchId!==researchRun.id) {
    m4ResearchId=researchRun.id;m4JobId=null;m4RenderedId=null;m4DocumentChoices.clear();
    $('m4Answer').replaceChildren();$('m4Withheld').textContent='No answer generated yet.';
    $('m4Progress').textContent='Ready after research finishes.';
    const jobs=await call('synthesis_list');
    m4JobId=jobs.filter(job=>job.researchRunId===m4ResearchId).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0]?.id;
  }
  await refreshM4Documents();
  let job=m4JobId?await call('synthesis_get',{runId:m4JobId}):null;
  m4Button('m4Synthesize',researchRun.status!=='SUCCEEDED'||job?.status==='RUNNING');
  m4Button('m4Cancel',job?.status!=='RUNNING');m4Button('m4Export',!job||job.status==='RUNNING');
  if(!job)return;
  progressFromRun('m4Synthesize',job);
  if(job.status==='RUNNING'){$('m4Progress').textContent=`Generating cited answer with ${job.routeId&&job.routeId===modelFrozenRoute?.id?answerModelName():'the chosen model'}…`;return;}
  if(m4RenderedId===job.id)return;
  const result=await call('synthesis_result',{runId:job.id});
  m4RenderedId=job.id;
  progressFromRun('m4Synthesize',job,result.answer || result.error?.message || 'No answer was admitted.');
  if(progressStates.get('m4Synthesize')?.runId===job.id&&!progressStates.get('m4Synthesize')?.terminalNotified){progressSet('m4Synthesize',{next:job.status==='SUCCEEDED'?'Done':'Check the error and try again.',terminalNotified:true});}
  $('m4Answer').replaceChildren(citedClaims(result,message=>{$('m4Progress').textContent=message;},`m4-${job.id}`));
  $('m4Withheld').replaceChildren(leftOutClaims(result));
  $('m4Progress').replaceChildren(statusChip(job.status,result.status),document.createTextNode(result.error?` ${plainError(result.error)}`:` ${result.wordCount??0} words`));
}
// In a cited span, find the line that holds a number from the claim (for example 5,377). Returns [from,to] or null.
function wholePassageLine(text,from,to,claimText){
  const numbers=(String(claimText).match(/\d[\d,.]*\d/g)||[]).filter(n=>n.replace(/\D/g,'').length>=3).sort((a,b)=>/^(19|20)\d\d$/.test(a)-/^(19|20)\d\d$/.test(b));
  for(const number of numbers){const at=text.indexOf(number,from);if(at<0||at>=to)continue;const start=Math.max(from,text.lastIndexOf('\n',at)+1);let end=text.indexOf('\n',at);if(end<0||end>to)end=to;return [start,end];}
  return null;
}
// One numbered chip per citation. A chip opens the exact quote on its page.
function citedClaims(result,onError,keyPrefix='claims'){
  const answer=document.createElement('div');let number=0;
  for(const claim of result.claims||[]) {
    const p=document.createElement('p'),text=document.createElement('span');displayM4Text(text,claim.text);p.append(text);
    for(const [index,citation] of (claim.citations||[]).entries()) {
      number++;const sourceNumber=number;const method=citation.channel==='ocr'?'checked scanned text':'text layer';
      const button=document.createElement('button');button.className='m4-citation';button.textContent=String(number);
      button.title=`Source ${sourceNumber}${citation.documentRunId?`: ${fileName(citation.sourceUrl)}, page ${citation.page}, ${method}`:`: ${citation.sourceUrl}`}`;button.setAttribute?.('aria-label',button.title);
      p.append(' ',button);
      if(citation.documentRunId){const where=document.createElement('span');where.className='cite-meta';where.textContent=` Page ${citation.page} · ${method}`;p.append(where);}
      bindFeedback(button,async()=>{try {
        if(citation.documentRunId){
          const page=await call('document_page',{runId:citation.documentRunId,page:citation.page}),passage=page.passages.find(p=>p.method===citation.channel&&p.start<=citation.start&&p.end>=citation.end);
          // M4 citations carry a short quote; generic answer citations carry the whole passage as text.
          const quote=citation.quote??citation.text;let from=citation.start-passage.start,to=citation.end-passage.start,note='';
          if(!passage||typeof quote!=='string'||passage.text.slice(from,to)!==quote)throw Error('This quote no longer matches its page');
          if(citation.quote===undefined){const line=wholePassageLine(passage.text,from,to,claim.text);if(line){[from,to]=line;note=' · the whole passage is cited; the line with the claim\'s number is marked';}}
          $('m4PassageTitle').textContent=`Source ${sourceNumber}: ${fileName(citation.sourceUrl)}`;
          $('m4PassageMeta').textContent=`PDF, page ${citation.page}, ${method} · characters ${citation.start}–${citation.end}${note} · ${citation.evidenceId}`;
          displayM4Text($('m4PassageText'),passage.text,from,to);$('m4PassageDialog').showModal();$('m4PassageText').querySelector?.('mark')?.scrollIntoView({block:'center'});return;
        }
        const offset=citation.passageStart??citation.start,end=citation.passageEnd??citation.end;
        const page=await call('evidence_page',{evidenceId:citation.evidenceId,offset,size:end-offset});
        $('m4PassageTitle').textContent=`Source ${sourceNumber}`;
        $('m4PassageMeta').textContent=`${citation.sourceUrl} · characters ${citation.start}–${citation.end} · ${citation.evidenceId}`;
        displayM4Text($('m4PassageText'),page.text,citation.start-page.start,citation.end-page.start);$('m4PassageDialog').showModal();$('m4PassageText').querySelector?.('mark')?.scrollIntoView({block:'center'});
      }catch(error){onError(error.message);throw error;}},`${keyPrefix}-source-${citation.evidenceId}-${citation.start}-${index}`);
    }
    answer.append(p);
  }
  if(!result.claims?.length)message(answer,result.emptyReason||'No answer was kept.');
  return answer;
}
// How an answer was checked. Strict = every sentence matched a word-for-word quote (approved gateway route).
function answerCheck(result) {
  const strict = !!result && result.policy === 'M4.1';
  let assessed = false;
  if (result) {
    if (result.assessment && typeof result.assessment === 'object' && result.assessment.modelJudgement === true) {
      assessed = true;
    } else if (result.modelJudgement === true) {
      assessed = true;
    }
  }
  let note;
  if (strict) {
    note = 'M4.1 check: each sentence had to match a word-for-word quote, and its numbers and names had to pass the stated filters.';
    note += assessed
      ? ' A bounded model also assessed the retained passages; this is model judgement, not certified truth.'
      : ' No contextual model assessment is recorded for this draft.';
  } else {
    note = 'This draft did not check each sentence against a word-for-word quote, a number or a name filter.';
    if (assessed) {
      note += ' A bounded model also assessed the retained passages; this is model judgement, not certified truth.';
    }
  }
  return { strict, assessed, note };
}
function leftOutClaims(result) {
  const div = document.createElement('div');

  if (result.policy === 'M4.1') {
    message(div, 'Quote, number and name filters ran.');
    if (result.assessment?.modelJudgement === true || result.modelJudgement === true) {
      message(div, 'A bounded model assessment ran.');
    }
  }

  const withheld = Array.isArray(result.withheld) ? result.withheld : [];

  if (withheld.length === 0) {
    message(div, 'No withheld sentences were retained.');
    return div;
  }

  for (const row of withheld) {
    const rowDiv = document.createElement('div');

    const textSpan = document.createElement('span');
    const textValue = row.text != null ? row.text : row.claimText;
    displayM4Text(textSpan, textValue);
    rowDiv.appendChild(textSpan);

    const hintSpan = document.createElement('span');
    let hintParts = [];
    if (row.judgementReason != null) {
      hintParts.push(String(row.judgementReason));
    }
    if (Array.isArray(row.reasons)) {
      for (const r of row.reasons) {
        hintParts.push(String(r));
      }
    } else if (row.reason != null) {
      hintParts.push(String(row.reason));
    }
    if (hintParts.length > 0) {
      hintSpan.textContent = ' ' + hintParts.join('; ');
      rowDiv.appendChild(hintSpan);
    }

    div.appendChild(rowDiv);
  }

  return div;
}

action('m4Synthesize',async()=>{
  if(!researchSelected)throw Error('Select a finished research run first');
  const route=typeof modelFrozenRoute!=='undefined'?modelFrozenRoute:null;
  if(!route?.id){const link=document.createElement('a');link.href='#settings/model';link.textContent='Settings, Answer model';$('m4Progress').replaceChildren('Choose an answer model first. Go to ',link,'.');throw Error('Choose an answer model first.');}
  const selected=researchSelected;
  progressBegin('m4Synthesize');
  $('m4Progress').textContent=`Starting cited answer with ${answerModelName(route)}…`;
  const documents=[...m4DocumentChoices].filter(([,checked])=>checked).map(([id])=>id);
  if(documents.length>4)throw Error('Choose at most four completed PDFs');
  const job=await call('synthesis_create',m4SynthesisArgs(selected,documents,route.id));
  if(job.ok===false){$('m4Progress').textContent=`${job.error.code}: ${job.error.message}`;throw Error(job.error.message);}
  if(researchSelected!==selected)return;
  m4ResearchId=selected;m4JobId=job.id;m4RenderedId=null;progressSet('m4Synthesize',{runId:job.id,state:'Working',stage:'Writing answer'});$('m4Answer').replaceChildren();$('m4Withheld').textContent='Waiting for model claims…';
  await refreshM4Answer(await call('research_get',{runId:selected}));
});
action('m4Cancel',async()=>{if(!m4JobId)throw Error('No synthesis is running');await call('synthesis_cancel',{runId:m4JobId});m4RenderedId=null;await refreshM4Answer(await call('research_get',{runId:researchSelected}));});
action('m4Export',async()=>{if(!m4JobId)throw Error('Create a cited answer first');download(await call('synthesis_export',{runId:m4JobId,format:'json'}),`siftwing-answer-${m4JobId}.json`,'json');$('m4Progress').textContent='Exported answer and citations as one JSON file.';});
action('m4PassageClose',async()=>$('m4PassageDialog').close());
function download(value, filename, format) {
  const text = typeof value === 'string' ? value : value?.body ?? JSON.stringify(value, null, 2);
  const url = URL.createObjectURL(new Blob([text], { type: format === 'json' ? 'application/json' : 'text/markdown' }));
  const link = document.createElement('a'); link.href = url; link.download = filename; document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
action('sourceSearch', async () => {
  $('sourceResults').textContent = 'Searching sources…';
  try {
    const result = await call('web_search', { query: $('searchQuery').value, category: $('searchCategory').value, maxResults: 8 });
    $('discoveryReceipt').textContent = JSON.stringify(result, null, 2);
    const panel = document.createElement('div');
    const items = result.results || result.items || [];
    if (!items.length) message(panel, 'No source listings returned. Inspect engine outcomes for empty, blocked or failed engines.');
    for (const item of items) { const article = document.createElement('article'); const title = document.createElement('h3'); title.textContent = item.title || item.url; article.append(title); message(article, item.snippet || 'No snippet supplied.'); message(article, item.url); const button = document.createElement('button'); button.textContent = 'Acquire this source'; article.append(button); bindFeedback(button, () => { $('sourceUrl').value = item.url; $('sourceFetch').click(); }, `acquire-${item.url}`); panel.append(article); }
    $('sourceResults').replaceChildren(panel); status(`Returned ${items.length} source listings; sources must be acquired separately.`);
  } catch (error) { $('sourceResults').textContent = `Search failed: ${error.message}`; throw error; }
});
action('sourceFetch', async () => {
  $('sourceResults').textContent = 'Acquiring source…';
  try { const result = await call('web_fetch', { url: $('sourceUrl').value, maxChars: 2000, maxDownloadBytes: Number($('sourceDownloadBytes').value) }); $('discoveryReceipt').textContent = JSON.stringify(result, null, 2); sourceEvidence = result.evidenceId; if (!sourceEvidence) throw new Error(result.message || 'No source evidence was acquired'); const panel = document.createElement('div'); await renderSources(panel, [sourceEvidence]); $('sourceResults').replaceChildren(panel); inspectEvidence(sourceEvidence); status(`Retained source ${sourceEvidence}`); }
  catch (error) { $('sourceResults').textContent = `Source acquisition failed: ${error.message}`; throw error; }
});
$('extractMode').addEventListener('change', () => { $('extractSchemaLabel').hidden = $('extractMode').value !== 'schema'; $('extractModelOptions').hidden = $('extractMode').value !== 'schema'; });
action('sourceExtract', async () => { const evidenceId = sourceEvidence || $('evidenceId').value; if (!evidenceId) throw new Error('Acquire or select a retained source first'); const mode = $('extractMode').value; const schema = mode === 'schema' ? JSON.parse($('extractSchema').value) : undefined; const useModel = mode === 'schema' && $('extractModelCompletion').checked; const routeId = $('extractRouteId').value.trim(); if (useModel && !routeId) throw new Error('Choose an explicit retained completion route'); const result = await call('document_extract', { evidenceId, mode, ...(schema ? { schema } : {}), ...(useModel ? { routeId, maxTokens: Number($('extractTokens').value), timeoutMs: Number($('extractDeadline').value) * 1000, maxRepairs: $('extractRepair').checked ? 1 : 0 } : {}), maxChars: 10000 }); $('discoveryReceipt').textContent = JSON.stringify(result, null, 2); status(`Extracted ${result.mode || mode} from ${evidenceId}${result.status ? ` · ${result.status}` : ''}`); });
function researchBrowserPlan(prefix) {
  const urls = lines(`${prefix}BrowserUrls`);
  if (!urls.length) return undefined;
  const read = (suffix, min, max, multiplier = 1) => { const value = Number($(`${prefix}Browser${suffix}`).value) * multiplier; if (!Number.isSafeInteger(value) || value < min || value > max) throw new Error(`Invalid browser ${suffix} budget`); return value; };
  return { urls, maxRequests: read('Requests', 1, 100), maxTotalBytes: read('Bytes', 1, 20000000), maxResponseBytes: read('ResponseBytes', 1, 2000000), timeoutMs: read('Deadline', 1000, 60000, 1000) };
}
action('researchStart', async () => {
  progressBegin('researchStart');
  const run = await call('research_create', { browser: researchBrowserPlan('research'), question: $('researchQuestion').value, requirements: lines('researchRequirements'), seedUrls: lines('researchSeeds'), maxSearches: Number($('researchSearches').value), maxFetches: Number($('researchFetches').value), maxDownloadBytes: Number($('researchDownloadBytes').value), deadlineMs: Number($('researchDeadline').value) * 1000 });
  researchSelected = run.id; progressSet('researchStart',{runId:run.id}); if (typeof location !== 'undefined' && document.querySelector?.('.view')) location.hash = '#sources'; await refreshResearch(); status(`Started collecting sources`);
});
action('researchInspect', inspectResearch);
for (const [button, operation] of [['researchPause', 'research_pause'], ['researchResume', 'research_resume'], ['researchCancel', 'research_cancel']]) action(button, async () => { if (!researchSelected) throw new Error('Select a research run first'); const run = await call(operation, { runId: researchSelected }); await refreshResearch(); status(`Research ${run.id}: ${run.status}`); });
for (const [button, format] of [['researchJson', 'json'], ['researchMarkdown', 'markdown']]) action(button, async () => { if (!researchSelected) throw new Error('Select a research run first'); download(await call('research_export', { runId: researchSelected, format }), `siftwing-research-${researchSelected}.${format === 'json' ? 'json' : 'md'}`, format); });
action('researchSaveCollection', async () => { if (!researchPacket?.evidenceIds?.length) throw new Error('This research packet has no acquired sources to save'); const collection = await call('collection_create', { name: $('collectionName').value, evidenceIds: researchPacket.evidenceIds, pinned: true }); await refreshResearch(); $('collections').value = collection.id; await inspectCollection(); status(`Saved collection ${collection.name}`); });
async function inspectCollection() { const id = $('collections').value; if (!id) throw new Error('Select a collection first'); const collection = await call('collection_get', { collectionId: id }); const panel = document.createElement('div'); message(panel, `${collection.name} · ${collection.pinned ? 'pinned' : 'not pinned'} · ${collection.evidenceIds.length} retained sources`); if (collection.evidenceIds.length) await renderSources(panel, collection.evidenceIds); else message(panel, 'This collection is empty.'); $('collectionResults').replaceChildren(panel); }
action('collectionInspect', inspectCollection);
action('collectionPin', async () => { const collection = await call('collection_get', { collectionId: $('collections').value }); await call('collection_pin', { collectionId: collection.id, pinned: !collection.pinned }); await inspectCollection(); });
for (const [button, format] of [['collectionJson', 'json'], ['collectionMarkdown', 'markdown']]) action(button, async () => { const collectionId = $('collections').value; if (!collectionId) throw new Error('Select a collection first'); download(await call('collection_export', { collectionId, format }), `siftwing-collection-${collectionId}.${format === 'json' ? 'json' : 'md'}`, format); });
for (const [button, all] of [['evidenceSearch', false], ['evidenceSearchAll', true]]) action(button, async () => { const collectionId = $('collections').value; if (!all && !collectionId) throw new Error('Select a collection first'); const matches = await call('evidence_search', { query: $('evidenceQuery').value, limit: 10, ...(!all ? { collectionId } : {}) }); const panel = document.createElement('div'); if (!matches.length) message(panel, 'No retained passage matches found.'); for (const match of matches) { message(panel, match.snippet || match.text || JSON.stringify(match)); message(panel, `${match.sourceUrl} · ${match.evidenceId}${match.documentId?` · page ${match.page} · ${match.method}`:''} · offsets ${match.start}–${match.end} · retrieved ${match.retrievedAt}`); const button = document.createElement('button'); button.textContent = 'Read matched source'; panel.append(button); bindFeedback(button, () => match.documentRunId ? openDocumentPage(match.documentRunId,match.page) : inspectEvidence(match.evidenceId || match.id, match.start ?? 0), `read-match-${match.evidenceId || match.id}-${match.start ?? 0}`); } $('collectionResults').replaceChildren(panel); });
setInterval(() => { if (connected && document.visibilityState === 'visible') refreshResearch().catch(error => status(error.message, true)); }, 2000);
