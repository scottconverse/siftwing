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
  const value=$('researchRuns').value;
  if(value!==researchSelected&&m4Active){m4Active.cancelled=true;cancelM4Child(m4Active);m4Button('m4Synthesize',true);m4Button('m4Cancel',true);}
  researchSelected = value;
  if (!researchSelected) { $('researchProgress').textContent = 'No research run selected.'; return; }
  const run = await call('research_get', { runId: researchSelected });
  progressFromRun('researchStart',run);
  const ledger = run.research || {};
  $('researchProgress').replaceChildren(statusChip(run.status, run.outcome), document.createTextNode(` ${shortText(run.question, 120)} · ${ledger.searchesUsed ?? 0} of ${ledger.maxSearches ?? '?'} searches · ${ledger.fetchesUsed ?? 0} of ${ledger.maxFetches ?? '?'} pages opened${run.statusMessage ? ` · ${run.statusMessage}` : ''}`));
  for (const [id, allowed] of [['researchPause', run.status === 'RUNNING'], ['researchResume', run.status === 'PAUSED'], ['researchCancel', ['READY', 'RUNNING', 'PAUSED'].includes(run.status)]]) { $(id).dataset.stateDisabled = String(!allowed); $(id).disabled = !allowed; }
  researchPacket = await call('research_result', { runId: researchSelected });
  const panel = document.createElement('div');
  message(panel, `Collection: ${researchPacket.outcome === 'COMPLETE' ? 'candidate evidence found for each collection requirement' : researchPacket.outcome === 'PARTIAL' ? 'some sources found, with gaps' : researchPacket.outcome || 'not finished yet'}. This does not establish that the question is answered. Write an answer to assess the retained evidence.`);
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

let m4ResearchId, m4JobId, m4RenderedId, m4Active;
const m4Assessed=new Map();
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
function m4CitationBinding(citation,canonical){
 if(!citation || !canonical) return false;
 const same = key => Object.hasOwn(citation,key) && Object.hasOwn(canonical,key) && JSON.stringify(citation[key]) === JSON.stringify(canonical[key]);
 const nonM4 = !('quote' in citation) && !('passageStart' in citation) && !('passageEnd' in citation);
 if(nonM4) return JSON.stringify(citation) === JSON.stringify(canonical);
 if(typeof citation.quote !== 'string' || !citation.quote.length) return false;
 if(typeof citation.passageId !== 'string' || citation.passageId !== canonical.passageId) return false;
 if(!Number.isSafeInteger(citation.passageStart) || !Number.isSafeInteger(citation.passageEnd)) return false;
 if(citation.passageStart !== canonical.start || citation.passageEnd !== canonical.end) return false;
 if(!Number.isSafeInteger(citation.start) || !Number.isSafeInteger(citation.end)) return false;
 if(citation.start < canonical.start || citation.end <= citation.start || citation.end > canonical.end) return false;
 if(citation.text !== citation.quote || canonical.text.slice(citation.start-canonical.start,citation.end-canonical.start) !== citation.quote) return false;
 return Object.keys(canonical).every(key=>key === 'text' || key === 'start' || key === 'end' || same(key)) && Object.keys(citation).every(key=>key === 'text' || key === 'start' || key === 'end' || key === 'quote' || key === 'passageStart' || key === 'passageEnd' || same(key));
}
function m4Owned(action){return m4Active===action&&!action.cancelled&&researchSelected===action.researchId;}
async function cancelM4Child(action){const child=action.child;if(child)try{await call(child.kind==='support'?'support_cancel':'synthesis_cancel',{runId:child.id});}catch{}}
async function refreshM4Answer(researchRun) {
  const incomingId=researchRun.id;
  if(researchSelected!==incomingId)return;
  if(m4ResearchId!==incomingId) {
    m4ResearchId=incomingId;m4JobId=null;m4RenderedId=null;m4DocumentChoices.clear();
    $('m4Answer').replaceChildren();$('m4Withheld').textContent='No answer generated yet.';
    $('m4Progress').textContent='Ready after research finishes.';
    const jobs=await call('synthesis_list');
    if(researchSelected!==incomingId)return;
    m4JobId=jobs.filter(job=>job.researchRunId===m4ResearchId).sort((a,b)=>b.createdAt.localeCompare(a.createdAt))[0]?.id;
  }
  await refreshM4Documents();
  if(researchSelected!==incomingId)return;
  let job=m4JobId?await call('synthesis_get',{runId:m4JobId}):null;
  if(researchSelected!==incomingId)return;
  if(m4Active){m4Button('m4Synthesize',true);m4Button('m4Cancel',m4Active.cancelled);m4Button('m4Export',true);return;}
  const retainedAfterDeadline=researchRun.status==='TIMED-OUT'&&researchRun.outcome==='PARTIAL'&&researchPacket?.executionStatus==='TIMED-OUT'&&researchPacket?.evidenceIds?.length&&researchPacket?.passages?.length;
  m4Button('m4Synthesize',researchRun.status!=='SUCCEEDED'&&!retainedAfterDeadline||job?.status==='RUNNING');
  m4Button('m4Cancel',true);m4Button('m4Export',!m4Assessed.has(m4JobId));
  if(!job)return;
  progressFromRun('m4Synthesize',job);
  if(job.status==='RUNNING'){$('m4Progress').textContent=`Generating cited answer with ${job.routeId&&job.routeId===modelFrozenRoute?.id?answerModelName():'the chosen model'}…`;return;}
  if(m4RenderedId===job.id)return;
  const result=await call('synthesis_result',{runId:job.id});
  if(researchSelected!==incomingId){return;}
  m4RenderedId=job.id;
  progressFromRun('m4Synthesize',job,m4Assessed.has(job.id) ? 'Assessment recorded; model judgement, not certified truth.' : (result.error?.message || 'Draft retained; contextual assessment is required.'));
  if(progressStates.get('m4Synthesize')?.runId===job.id&&!progressStates.get('m4Synthesize')?.terminalNotified){progressSet('m4Synthesize',{next:job.status==='SUCCEEDED'?'Done':'Check the error and try again.',terminalNotified:true});}
  const cached=m4Assessed.get(job.id);
  if(!cached){$('m4Answer').replaceChildren();$('m4Withheld').textContent='Historical draft not assessed in this session; no unassessed answer is shown.';$('m4Progress').textContent='Unassessed draft; use Write answer to assess it.';return;}
  $('m4Answer').replaceChildren(citedClaims(cached,message=>{$('m4Progress').textContent=message;},`m4-${job.id}`));
  $('m4Withheld').replaceChildren(leftOutClaims(cached));
  $('m4Progress').replaceChildren(statusChip(job.status,cached.status),document.createTextNode(` ${cached.wordCount??0} words`));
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
      number++;const sourceNumber=number;const method=citation.channel==='ocr'?(citation.machineOcrAdmission?'MACHINE-READ · NOT HUMAN-REVIEWED':'checked scanned text'):'text layer';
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
  const questionCoverage=result.questionCoverage||result.admission?.questionCoverage;
  if(questionCoverage?.parts?.length){
    message(div,'Question coverage — bounded model assessment:');
    for(const part of questionCoverage.parts)message(div,`${part.part}: ${part.status.replaceAll('-',' ')}. ${part.reason}`);
  }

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

  for (const raw of withheld) {
    const row = raw && raw.claimText !== undefined ? {...raw,text:raw.claimText,reason:(raw.reasons??[]).join('; '),judgementReason:raw.judgements?.find(j=>typeof j.reason==='string')?.reason??null} : raw;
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
  if(m4Active)throw Error('An answer action is already active');
  const selected=researchSelected;
  const documents=[...m4DocumentChoices].filter(([,checked])=>checked).map(([id])=>id);
  if(documents.length>4)throw Error('Choose at most four completed PDFs');
  const action={researchId:selected,routeId:route.id,documents,cancelled:false,child:null,childKind:null,timer:null},deadline=Date.now()+180000;
  m4Active=action;m4Button('m4Synthesize',true);m4Button('m4Cancel',false);m4Button('m4Export',true);
  progressBegin('m4Synthesize');progressSet('m4Synthesize',{state:'Working',stage:'Writing answer'});
  $('m4Progress').textContent=`Starting cited answer with ${answerModelName(route)}…`;$('m4Answer').replaceChildren();$('m4Withheld').textContent='Waiting for model claims…';
  action.timer=setTimeout(()=>{action.cancelled=true;cancelM4Child(action);},180000);
  const wait=async(kind,id,limit)=>{action.child={kind,id};action.childKind=kind;let run=await call(kind+'_get',{runId:id});const until=Math.min(deadline,Date.now()+limit);while(['READY','RUNNING'].includes(run.status)&&m4Owned(action)){if(Date.now()>=until){action.cancelled=true;await cancelM4Child(action);throw Error(kind==='support'?'Answer assessment timed out':'Writing timed out');}await new Promise(resolve=>setTimeout(resolve,500));run=await call(kind+'_get',{runId:id});}return run;};
  const waitOwned=async(kind,id,limit)=>{const run=await wait(kind,id,limit);if(!m4Owned(action))return null;if(action.child?.id===id)action.child=null;return run;};
  const cancelLate=async(child)=>{if(child)try{await call(child.kind==='support'?'support_cancel':'synthesis_cancel',{runId:child.id});}catch{}};
  let child;
  try{
    child=await call('synthesis_create',m4SynthesisArgs(selected,documents,action.routeId));
    if(!m4Owned(action)){await cancelLate({kind:'synthesis',id:child.id});return;}
    if(child.ok===false)throw Error(child.error?.message||'Synthesis did not start');
    action.child={kind:'synthesis',id:child.id};m4ResearchId=selected;m4JobId=child.id;m4RenderedId=null;progressSet('m4Synthesize',{runId:child.id,state:'Working',stage:'Writing answer'});
    const run=await waitOwned('synthesis',child.id,60000);if(!run)return;child=null;
    if(run.status!=='SUCCEEDED')throw Error(`Synthesis ${run.status}; no answer is shown`);
    const draft=await call('synthesis_result',{runId:m4JobId});if(!m4Owned(action))return;
    if(draft.ok!==true||!Array.isArray(draft.claims)||draft.claims.length>30||!Array.isArray(draft.sources)||(draft.policy==='M4.1'? !Array.isArray(draft.withheld):draft.withheld!==undefined&&!Array.isArray(draft.withheld)))throw Error('The retained draft is unavailable');
    const selectedClaims=draft.claims.slice(0,12),passageIds=[...new Set(selectedClaims.flatMap(claim=>(claim.citations||[]).map(citation=>citation.passageId)))],evidenceIds=[...new Set(selectedClaims.flatMap(claim=>(claim.citations||[]).map(citation=>citation.evidenceId)))];
    if(selectedClaims.length===0){m4Assessed.set(m4JobId,{...draft,answer:null,claims:[],wordCount:0,modelJudgement:false});m4RenderedId=null;return;}
    if(!passageIds.length)throw Error('Draft claims have no citations');
    if(passageIds.length>64||evidenceIds.length>8)throw Error('Draft citations exceed the bounded review scope');
    const support=await call('support_create',{synthesisRunId:m4JobId,routeId:action.routeId,reviewedScope:{label:'Draft claims assessed only against their exact retained citations. Model judgement, not certified truth.',evidenceIds,passageIds},claimIndexes:selectedClaims.map((_,index)=>index),timeoutMs:Math.max(1,Math.min(90000,deadline-Date.now()))});
    if(!m4Owned(action)){await cancelLate({kind:'support',id:support.id});return;}
    if(!support?.id||!['READY','RUNNING','SUCCEEDED'].includes(support.status))throw Error('Assessment did not return a valid support run');
    action.child={kind:'support',id:support.id};m4Button('m4Cancel',false);progressSet('m4Synthesize',{state:'Working',stage:'Checking claims against retained passages'});$('m4Progress').textContent='Checking claims against retained passages…';
    const assessed=await waitOwned('support',support.id,90000);if(!assessed)return;
    if(assessed.status!=='SUCCEEDED')throw Error(`Assessment ${assessed.status}; no answer is admitted`);
    const supportResult=await call('support_result',{runId:support.id});if(!m4Owned(action))return;
    if(supportResult.ok!==true||supportResult.modelJudgement!==true)throw Error('Assessment did not return a model-judged result');
    const admission=await call('support_answer',{synthesisRunId:m4JobId,assessmentRunIds:[support.id]});if(!m4Owned(action))return;
    const answer={admission,assessmentRunId:support.id,assessment:supportResult};
    if(!m4Owned(action))return;
    const admitted=answer.admission;if(admitted.ok!==true||admitted.modelJudgement!==true||admitted.semanticSupportVerified!==false||admitted.certifiedTruth!==false||admitted.qualityGatePassed!==false||!Array.isArray(admitted.claims)||!Array.isArray(admitted.withheld)||admitted.claims.some(claim=>!Number.isSafeInteger(claim.index)||claim.index<0||claim.index>=Math.min(12,draft.claims.length)))throw Error('Admission did not return a current assessed projection');
    if(!Array.isArray(admitted.assessmentRunIds)||admitted.assessmentRunIds.length!==1||admitted.assessmentRunIds[0]!==support.id)throw Error('Admission assessment run ids did not match the actual support run');
    if(new Set(admitted.claims.map(claim=>claim.index)).size!==admitted.claims.length)throw Error('Admission returned duplicate claim indices');
    const byIndex=new Map(admitted.claims.map(claim=>[claim.index,claim])),projected=draft.claims.map((claim,index)=>{const current=byIndex.get(index);if(!current)return null;if(current.text!==claim.text)throw Error('Admitted claim text differs from the draft');const citations=(current.citations||[]).map(canonical=>{const original=(claim.citations||[]).find(citation=>citation.passageId===canonical.passageId);return original&&m4CitationBinding(original,canonical)?original:canonical;});
      if(!citations.length)throw Error('Admitted claim has no validated citations');const {claimHash,...rest}=current;return {...claim,...rest,citations,support:'model_assessed_supported',modelJudgement:true,semanticSupportVerified:false,certifiedTruth:false};}).filter(Boolean);
    if(projected.length!==admitted.claims.length||projected.some(claim=>claim.index>=12))throw Error('Admitted claims did not match the assessed draft');
    const withheld=[...(draft.withheld||[]),...admitted.withheld],m4=draft.policy==='M4.1',text=projected.map(claim=>claim.text.trim()).join(' '),wordCount=text.split(/\s+/u).filter(Boolean).length;
    if(m4&&wordCount>150)throw Error('Admitted answer exceeds 150 words; nothing was truncated');
    const cached={...draft,questionCoverage:admitted.questionCoverage,status:admitted.status==='PARTIAL'?'PARTIAL':draft.status,ok:true,claims:projected.map(claim=>({...claim,admitted:true})),answer:projected.length?text:null,wordCount,withheld,admission:{...admitted,modelJudgement:true,semanticSupportVerified:false,certifiedTruth:false},assessment:{...answer.assessment,modelJudgement:true},modelJudgement:true,semanticSupportVerified:false,certifiedTruth:false};
    m4Assessed.set(m4JobId,cached);m4RenderedId=null;progressSet('m4Synthesize',{state:'Done',stage:'Model judgement recorded; not certified truth',terminalNotified:true});
  }catch(error){if(m4Owned(action)){m4RenderedId=m4JobId;m4Assessed.delete(m4JobId);$('m4Answer').replaceChildren();$('m4Withheld').textContent='No assessed answer is available; the unassessed draft is not shown.';$('m4Progress').textContent=error.message;}throw error;}
  finally{if(child&&!m4Owned(action))await cancelLate({kind:'synthesis',id:child.id});const owned=m4Active===action;clearTimeout(action.timer);if(owned){m4Active=null;}const currentselection=selected;if(researchSelected===currentselection){m4Button('m4Synthesize',false);m4Button('m4Cancel',true);m4Button('m4Export',!m4Assessed.has(m4JobId));}if(researchSelected===currentselection){const fresh=await call('research_get',{runId:currentselection});if(researchSelected===currentselection)await refreshM4Answer(fresh);}}
});
action('m4Cancel',async()=>{const action=m4Active;if(!action)throw Error('No answer action is running');action.cancelled=true;m4Button('m4Cancel',true);await cancelM4Child(action);if(m4Active!==action||researchSelected!==action.researchId)return;$('m4Answer').replaceChildren();$('m4Withheld').textContent='Cancelled; the unassessed draft is not shown.';});
action('m4Export',async()=>{const cached=m4Assessed.get(m4JobId);if(!cached)throw Error('Create and assess a cited answer first');download({...cached},`siftwing-assessed-answer-${m4JobId}.json`,'json');$('m4Progress').textContent='Exported the assessed projection only.';});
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
