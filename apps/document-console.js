// Reuses existing console action/call/DOM patterns; review never runs OCR or a model.
let documentReviewPage = null;
let documentReviewVersion = 0;
function documentReviewState(text) { $('documentReviewStatus').textContent = text; }
function documentReviewDisabled(disabled) { $('documentReviewSubmit').dataset.stateDisabled = String(disabled); $('documentReviewSubmit').disabled = disabled; }
function clearDocumentReview() {
  documentReviewVersion++; documentReviewPage = null;
  documentReviewDisabled(true); $('documentCriticalChecked').checked = false;
  $('documentReviewDecision').value = 'uncertain'; $('documentReviewReceipt').textContent = ''; $('documentPageReceipt').textContent = '';
  $('documentPageImage').removeAttribute('src'); $('documentOcrText').textContent = '';
  $('documentOcrSelection').textContent = ''; $('documentRangeStart').value = ''; $('documentRangeEnd').value = '';
  documentReviewState('Selection changed. Inspect the retained page before reviewing.');
}
function selectDocumentPassage() {
  $('documentCriticalChecked').checked = false;
  const passage = documentReviewPage?.passages[Number($('documentOcrPassages').value)];
  $('documentOcrText').textContent = passage?.text ?? 'No OCR passage on this page.';
  $('documentRangeStart').value = passage?.start ?? ''; $('documentRangeEnd').value = passage?.end ?? '';
  selectDocumentRange();
}
function selectedDocumentRange() {
  const passage = documentReviewPage?.passages[Number($('documentOcrPassages').value)], start = Number($('documentRangeStart').value), end = Number($('documentRangeEnd').value);
  if (!passage || !Number.isInteger(start) || !Number.isInteger(end) || start < passage.start || end > passage.end || end > 4000000 || end <= start || end - start > 12000) return null;
  return { start, end, text: passage.text.slice(start - passage.start, end - passage.start) };
}
function selectDocumentRange() { documentReviewVersion++; $('documentCriticalChecked').checked = false; const range = selectedDocumentRange(); $('documentOcrSelection').textContent = range?.text ?? 'Choose a nonempty exact range within this OCR passage, at most 12,000 characters.'; documentReviewDisabled(!range); }
for (const id of ['documentRangeStart', 'documentRangeEnd']) $(id).addEventListener('input', selectDocumentRange);
for (const id of ['documentReviewRun', 'documentReviewPage']) $(id).addEventListener('input', clearDocumentReview);
$('documentOcrPassages').addEventListener('change', selectDocumentPassage);
$('documentReviewMode').addEventListener('change', clearDocumentReview);
action('documentReviewInspect', async () => {
  clearDocumentReview(); const version = documentReviewVersion;
  const runId = $('documentReviewRun').value.trim(), page = Number($('documentReviewPage').value);
  if (!runId || !Number.isInteger(page) || page < 1 || page > 500) throw new Error('Enter a completed document run ID and page from 1 to 500');
  documentReviewState('Reading retained page and image; no OCR or generation…');
  try {
    const stronger = $('documentReviewMode').value === 'stronger'; let record, image, hashes;
    if (stronger) {
      const [run, result] = await Promise.all([call('document_stronger_get', { runId }), call('document_stronger_result', { runId })]);
      const variant = result.pages?.find(item => item.page === page);
      if (run.status !== 'SUCCEEDED' || variant?.status !== 'EXTRACTED_UNREVIEWED' || typeof variant.text !== 'string' || variant.text.length > 4000000) throw new Error('Choose an extracted page in a completed stronger job');
      image = await call('document_page_image', { runId: run.documentRunId, page });
      hashes = { textHash: variant.textHash, nativeResponseHash: variant.nativeResponseHash, routeHash: result.routeHash, pageImageHash: variant.pageImageHash, originalBytesHash: variant.originalBytesHash };
      if (!Object.values(hashes).every(hash => /^[a-f0-9]{64}$/.test(hash)) || image.pageImageHash !== hashes.pageImageHash || image.originalBytesHash !== hashes.originalBytesHash) throw new Error('Stronger variant and original image hash linkage is invalid');
      record = { run, outcome: result.status, artifactState: result.artifactState, variant, passages: [{ method: 'ocr', start: 0, end: variant.text.length, text: variant.text }] };
    } else { [record, image] = await Promise.all([call('document_page', { runId, page }), call('document_page_image', { runId, page })]); hashes = { textHash: image.textHash, pageImageHash: image.pageImageHash, originalBytesHash: image.originalBytesHash }; }
    if (version !== documentReviewVersion) return;
    if (image.contentType !== 'image/png' || typeof image.base64 !== 'string' || image.base64.length > 22369624 || !/^[A-Za-z0-9+/=]+$/.test(image.base64) || !['textHash', 'pageImageHash', 'originalBytesHash'].every(key => /^[a-f0-9]{64}$/.test(image[key]))) throw new Error('Retained image or hash linkage is invalid');
    documentReviewPage = { runId, page, image, hashes, stronger, passages: (record.passages ?? []).filter(passage => passage.method === 'ocr') };
    $('documentPageImage').src = 'data:image/png;base64,' + image.base64;
    $('documentPageImage').alt = `Retained original rendering, page ${page}; compare every OCR value visually`;
    $('documentOcrPassages').replaceChildren(...documentReviewPage.passages.map((passage, index) => { const option = document.createElement('option'); option.value = String(index); option.textContent = `Whole OCR passage · offsets ${passage.start}–${passage.end}`; return option; }));
    $('documentPageReceipt').textContent = JSON.stringify({ ...record, image: { ...image, base64: undefined } }, null, 2);
    selectDocumentPassage();
    documentReviewState(`Page ${page} · ${stronger ? 'stronger variant offsets start at 0; baseline remains unchanged' : 'baseline document offsets'} · outcome ${record.outcome}. Review is an explicit attestation; semantic support remains unverified.`);
  } catch (error) { if (version === documentReviewVersion) documentReviewState(`Page inspection failed: ${error.message}`); throw error; }
});
action('documentReviewSubmit', async () => {
  const state = documentReviewPage, passage = state?.passages[Number($('documentOcrPassages').value)];
  const range = selectedDocumentRange();
  if (!state || !passage || !range) throw new Error('Inspect a retained page and choose an exact range within its OCR passage first');
  const decision = $('documentReviewDecision').value, reviewer = $('documentReviewer').value.trim(), reviewerKind = $('documentReviewerKind').value;
  if (!reviewer || reviewer.length > 200) throw new Error('Declare the reviewer name or agent identity');
  if (decision === 'verified-exact' && !$('documentCriticalChecked').checked) throw new Error('Compare all critical values in the selected range against the retained image before verifying exact transcription');
  const notes = $('documentReviewNotes').value.trim();
  const version = documentReviewVersion;
  const receipt = await call(state.stronger ? 'document_stronger_review' : 'document_review', { runId: state.runId, page: state.page, start: range.start, end: range.end, ...state.hashes, decision, reviewer, reviewerKind, method: 'visual-comparison', criticalValuesChecked: $('documentCriticalChecked').checked, ...(notes ? { notes } : {}) });
  if (version !== documentReviewVersion) return;
  $('documentReviewReceipt').textContent = JSON.stringify(receipt, null, 2);
  documentReviewState('Review receipt retained. This is a caller attestation; factual support remains unverified. Re-run synthesis explicitly to use current eligible passages.');
});
documentReviewDisabled(true);

// Product workflow glue over existing document/synthesis operations. Every
// expensive operation requires its own button; listing/inspection is read-only.
let documentWorkflowJobs = [];
let documentWatching=false,documentInspectBusy=false;
function workflowAction(id, statusId, fn) {
  action(id, async () => { if (!connected) throw new Error('Connect to Siftwing first'); try { await fn(); } catch (error) { $(statusId).textContent = `Operation failed: ${error.message}`; throw error; } });
}
function workflowOption(run) { const option = document.createElement('option'); option.value = run.id; const name = run.question || run.input?.question || (run.sourceUrl || run.input?.url ? fileName(run.sourceUrl || run.input?.url) : `Job ${run.id.slice(0, 8)}`); option.textContent = `${shortText(name, 70)} · ${friendlyTime(run.createdAt || run.startedAt)} · ${plainStatus(run.status, run.outcome).label}`; option.title = run.id; return option; }
async function refreshDocumentWorkflow() {
  const prior = $('documentJobs').value, selected = new Set([...$('synthesisDocuments').children].filter(option => option.selected).map(option => option.value));
  documentWorkflowJobs = await call('document_list');
  $('documentJobs').replaceChildren(...documentWorkflowJobs.map(workflowOption));
  if (documentWorkflowJobs.some(run => run.id === prior)) $('documentJobs').value = prior;
  $('synthesisDocuments').replaceChildren(...documentWorkflowJobs.filter(run => run.status === 'SUCCEEDED' && ['COMPLETE', 'PARTIAL'].includes(run.outcome)).map(run => { const option = workflowOption(run); option.selected = selected.has(run.id); return option; }));
  const priorBaseline = $('strongerBaseline').value;
  $('strongerBaseline').replaceChildren(strongerPlaceholder('Choose a completed baseline document'), ...documentWorkflowJobs.filter(run => run.status === 'SUCCEEDED').map(workflowOption));
  if (documentWorkflowJobs.some(run => run.status === 'SUCCEEDED' && run.id === priorBaseline)) $('strongerBaseline').value = priorBaseline;
  updateStrongerStart();
  $('documentJobStatus').textContent = documentWorkflowJobs.length ? `${documentWorkflowJobs.length} retained document jobs. Select and inspect for current progress, page ledger and gaps.` : 'No document jobs retained. Choose acquired PDF evidence and start explicitly.';
}
async function inspectDocumentWorkflow() {
  if(documentInspectBusy)return;documentInspectBusy=true;
  try {
  const runId = $('documentJobs').value; if (!runId) throw new Error('Select a document job');
  const run = await call('document_get', { runId });
  let result = null; if (run.status === 'SUCCEEDED') result = await call('document_result', { runId });
  if($('documentJobs').value!==runId)return;
  documentWatching=run.status==='RUNNING';
  const pdfKey=`process-pdf-${run.evidenceId||run.input?.evidenceId}`;
  if(progressStates.has(pdfKey)){progressFromRun(pdfKey,run);if(run.status==='SUCCEEDED'&&progressStates.get(pdfKey)?.runId===run.id&&!progressStates.get(pdfKey)?.terminalNotified){progressSet(pdfKey,{result:'PDF processing finished.',next:'Next: press Write answer',terminalNotified:true});pointNext($('m4Synthesize'),'m4Synthesize');}}
  $('documentJobReceipt').textContent = JSON.stringify({ run, result }, null, 2);
  $('documentJobStatus').textContent = `${run.status} · outcome ${result?.status ?? run.outcome ?? 'pending'} · progress ${run.progress?.stage ?? 'unknown'}. Inspect the ledger for uncertain, failed or skipped pages; High-confidence OCR may support answers automatically, labelled machine-read, not human-reviewed; uncertain text stays withheld and human review is optional.`;
  const table=document.createElement('table'),header=document.createElement('tr');
  for(const title of ['Page','Method','Outcome','Read']){const th=document.createElement('th');th.textContent=title;header.append(th);}table.append(header);
  for(const page of result?.ledger?.pages??[]){const row=document.createElement('tr'),methods=[...new Set((result.passages??[]).filter(p=>p.page===page.page).map(p=>p.method==='ocr'?'OCR':'Text layer'))];for(const value of [page.page,methods.join(' + ')||'No text',page.outcome]){const td=document.createElement('td');td.textContent=String(value);row.append(td);}const td=document.createElement('td'),button=document.createElement('button');button.textContent=`Read page ${page.page}`;td.append(button);bindFeedback(button,()=>openDocumentPage(runId,page.page),`read-page-${runId}-${page.page}`);row.append(td);table.append(row);}
  $('documentPages').replaceChildren(...(result?[table]:[]));
  if (run.status === 'SUCCEEDED') { clearDocumentReview(); $('documentReviewMode').value = 'baseline'; $('documentReviewRun').value = runId; }
  }finally{documentInspectBusy=false;}
}
async function openDocumentPage(runId,page){
 const [record,image]=await Promise.all([call('document_page',{runId,page}),call('document_page_image',{runId,page})]);
 $('documentViewMeta').textContent=`Page ${page} · ${record.documentId} · ${record.outcome} · ${record.passages.map(p=>p.method==='ocr'?'OCR':'Text layer').join(' + ')||'No text'}`;
 $('documentViewText').textContent=record.text||'No retained text on this page.';$('documentViewImage').src='data:image/png;base64,'+image.base64;$('documentViewImage').alt=`Retained PDF page ${page}`;$('documentViewDialog').showModal();
}
action('documentViewClose',async()=>$('documentViewDialog').close());
async function startRetainedPdf(evidenceId,ocr,budgets={},scroll=true){
 if(!connected)throw Error('Connect to Siftwing first');
 const run=await call('document_create',{evidenceId,ocr,...budgets});
 await refreshDocumentWorkflow();$('documentJobs').value=run.id;documentWatching=true;await inspectDocumentWorkflow();if(scroll)$('documentJobStatus').scrollIntoView({block:'nearest'});return run;
}
$('documentMaxPages').addEventListener('input',()=>{$('documentMaxPages').dataset.userEntered='true';});
$('documentJobs').addEventListener('change',()=>{documentWatching=false;$('documentPages').replaceChildren();});
setInterval(()=>{if(connected&&documentWatching)inspectDocumentWorkflow().catch(error=>{documentWatching=false;$('documentJobStatus').textContent=error.message;});},2000);
workflowAction('documentUseEvidence', 'documentJobStatus', async () => { const id = $('evidenceId').value.trim() || (typeof sourceEvidence === 'string' ? sourceEvidence : ''); if (!id) throw new Error('Acquire or select retained PDF evidence first'); $('documentEvidenceId').value = id; $('documentJobStatus').textContent = 'Retained evidence selected. Start OCR explicitly; no job was created.'; });
workflowAction('documentStart', 'documentJobStatus', async () => {
  const evidenceId = $('documentEvidenceId').value.trim(), pageRaw=$('documentMaxPages').value.trim(), deadlineRaw=$('documentTimeout').value.trim(),maxPages=Number(pageRaw),timeoutSecs=Number(deadlineRaw);
  if (!evidenceId || pageRaw&&(!Number.isInteger(maxPages)||maxPages<1||maxPages>500) || deadlineRaw&&(!Number.isInteger(timeoutSecs)||timeoutSecs<1||timeoutSecs>600)) throw new Error('Choose retained PDF evidence; optional budgets must be 1–500 pages and 1–600 seconds');
  await startRetainedPdf(evidenceId,$('documentOcr').checked,{...(pageRaw&&$('documentMaxPages').dataset.userEntered==='true'?{maxPages}:{}),...(deadlineRaw?{timeoutSecs}:{})});
});
workflowAction('documentJobsRefresh', 'documentJobStatus', refreshDocumentWorkflow);
workflowAction('documentInspect', 'documentJobStatus', inspectDocumentWorkflow);
workflowAction('documentCancel', 'documentJobStatus', async () => { const runId = $('documentJobs').value; if (!runId) throw new Error('Select a document job'); const run = await call('document_cancel', { runId }); $('documentJobStatus').textContent = `${run.id} · ${run.status}. Cancellation waits for physical worker settlement.`; $('documentJobReceipt').textContent = JSON.stringify(run, null, 2); });
async function refreshSynthesisWorkflow() {
  const prior = $('synthesisJobs').value, runs = await call('synthesis_list'); $('synthesisJobs').replaceChildren(...runs.map(workflowOption)); if (runs.some(run => run.id === prior)) $('synthesisJobs').value = prior;
  $('synthesisStatus').textContent = runs.length ? `${runs.length} retained cited draft jobs. Inspect for execution, outcome and receipts.` : 'No cited draft jobs retained. Select explicit research, route and optional document jobs.';
}
workflowAction('synthesisUseSelection', 'synthesisStatus', async () => { if (typeof researchSelected === 'string' && researchSelected) $('synthesisResearchId').value = researchSelected; if (typeof modelFrozenRoute !== 'undefined' && modelFrozenRoute?.id) $('synthesisRouteId').value = modelFrozenRoute.id; $('synthesisStatus').textContent = 'Current explicit research and frozen route copied where available. Review IDs and document selections before starting; no generation performed.'; });
workflowAction('synthesisStart', 'synthesisStatus', async () => {
  const researchRunId = $('synthesisResearchId').value.trim(), routeId = $('synthesisRouteId').value.trim(), documentRunIds = [...$('synthesisDocuments').children].filter(option => option.selected).map(option => option.value), enhancementRunIds = [...$('synthesisEnhancements').children].filter(option => option.selected).map(option => option.value), maxTokens = $('synthesisMaxTokens').value.trim() ? Number($('synthesisMaxTokens').value) : undefined, seconds = Number($('synthesisTimeout').value);
  if (!researchRunId || !routeId || documentRunIds.length > 4 || enhancementRunIds.length > 4 || maxTokens !== undefined && (!Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 32768) || !Number.isInteger(seconds) || seconds < 1 || seconds > 300) throw new Error('Enter completed research and frozen route IDs, at most four baseline and four stronger jobs, an optional 1–32768 token limit and 1–300 seconds');
  const run = await call('synthesis_create', { researchRunId, routeId, ...(documentRunIds.length ? { documentRunIds } : {}), ...(enhancementRunIds.length ? { enhancementRunIds } : {}), ...(maxTokens !== undefined ? {maxTokens} : {}), timeoutMs: seconds * 1000 });
  await refreshSynthesisWorkflow(); $('synthesisJobs').value = run.id; $('synthesisStatus').textContent = `Started ${run.id} · ${run.status}. No model selection, load or fallback was performed by this panel.`;
});
workflowAction('synthesisJobsRefresh', 'synthesisStatus', refreshSynthesisWorkflow);
workflowAction('synthesisInspect', 'synthesisStatus', async () => {
  const runId = $('synthesisJobs').value; if (!runId) throw new Error('Select a synthesis job'); const run = await call('synthesis_get', { runId });
  let result = null; if (run.status === 'SUCCEEDED' || run.status === 'FAILED') { try { result = await call('synthesis_result', { runId }); } catch (error) { result = { error: error.message }; } }
  let invocationReceipt = null; const receiptId = result?.receiptId ?? run.invocationReceiptId;
  if (receiptId) { try { invocationReceipt = await call('model_receipt_get', { receiptId }); } catch (error) { invocationReceipt = { error: error.message }; } }
  $('synthesisOutput').textContent = result?.answer ?? 'No confirmed answer available.';
  $('synthesisReceipt').textContent = JSON.stringify({ run, result, invocationReceipt }, null, 2);
  $('synthesisStatus').textContent = `${run.status} · outcome ${result?.status ?? run.outcome ?? 'pending'}. Semantic support remains unverified. Read citations, document/page/channel offsets, omissions, access gaps and the invocation receipt below.`;
});
workflowAction('synthesisCancel', 'synthesisStatus', async () => { const runId = $('synthesisJobs').value; if (!runId) throw new Error('Select a synthesis job'); const run = await call('synthesis_cancel', { runId }); $('synthesisStatus').textContent = `${run.id} · ${run.status}. Late output cannot replace a cancelled result.`; $('synthesisReceipt').textContent = JSON.stringify(run, null, 2); });

// Integrated question workflow reuses the same operation/action, job selection,
// retained output and export glue as the research/document/synthesis panels.
let askWatching = false;
let askInspectBusy = false;
function askInteger(id, min, max, multiplier = 1) {
  const value = Number($(id).value) * multiplier;
  if (!Number.isInteger(value) || value < min || value > max) throw new Error(`Invalid budget: ${id}`);
  return value;
}
async function refreshAskCollections() {
 const prior=$('askCollection').value,collections=await call('collection_list');
 $('askCollection').replaceChildren(...collections.map(c=>{const o=document.createElement('option');o.value=c.id;o.textContent=c.name+' ('+c.evidenceIds.length+' sources)';return o;}));
 if(collections.some(c=>c.id===prior))$('askCollection').value=prior;
}
$('askSourceMode').addEventListener('change',()=>{
 const local=$('askSourceMode').value==='collection';$('askLocalOptions').hidden=!local;
 syncAskDocumentDeadline();
 $('onlySources').disabled=local;if(local){$('onlySources').checked=false;refreshAskCollections().catch(error=>status(error.message,true));}
 for(const id of ['askSeeds','askRequirements']){$(id).disabled=local;$(id).closest('label').hidden=local;}
 document.querySelector('fieldset.effort').hidden=false;$('onlySources').closest('label').hidden=local;
});
workflowAction('askCollectionsRefresh','askStatus',refreshAskCollections);
async function refreshAskWorkflow() {
  const prior = $('askJobs').value, runs = await call('ask_list');
  $('askJobs').replaceChildren(...runs.map(workflowOption));
  if (runs.some(run => run.id === prior)) $('askJobs').value = prior;
  $('askStatus').textContent = runs.length ? `${runs.length} retained question jobs. Select and inspect stages and gaps.` : 'No question jobs retained. Enter a question and explicitly selected frozen route.';
}
async function inspectAskWorkflow() {
  if (askInspectBusy) return;
  const runId = $('askJobs').value; if (!runId) throw new Error('Select a question job');
  askInspectBusy = true;
  try {
    const run = await call('ask_get', { runId });
    let result = null;
    if (!['READY', 'RUNNING'].includes(run.status)) { try { result = await call('ask_result', { runId }); } catch (error) { result = { error: error.message }; } }
    let invocationReceipt = null;
    if (result?.receiptId) { try { invocationReceipt = await call('model_receipt_get', { receiptId: result.receiptId }); } catch (error) { invocationReceipt = { error: error.message }; } }
    if ($('askJobs').value !== runId) return;
    askWatching = ['READY', 'RUNNING'].includes(run.status);
    progressFromRun('askStart',run,typeof result?.answer==='string'&&result.answer?result.answer:result?.error?.message||'');
    if(!askWatching&&progressStates.get('askStart')?.runId===run.id&&!progressStates.get('askStart')?.terminalNotified)progressSet('askStart',{next:run.status==='SUCCEEDED'?'Done':'Check the error and try again.',terminalNotified:true});
    $('askReceipt').textContent = JSON.stringify({ run, result, invocationReceipt }, null, 2);
    await renderAskResult(run, result);
  } finally { askInspectBusy = false; }
}
// Plain view of one question job: steps, cited answer, left-out sentences, gaps, sources.
const askStepList = [['research', 'Find sources'], ['documents', 'Read PDFs'], ['synthesis', 'Write the answer'], ['support', 'Check the answer'], ['finished', 'Done']];
const askGapWords = { DOCUMENT_PAGE_SKIPPED: 'Pages beyond the reading limit were not searched.', OCR_FACTS_UNVERIFIED: 'Scanned text failed automatic admission or has an uncertain or rejected review; it remains withheld.', OCR_UNREVIEWED_RANGE: 'These scanned ranges have neither automatic admission nor an accepted exact review. Review is optional.', DOCUMENT_PARTIAL: 'A PDF was only partly read. Check its page and conversion omissions.', DOCUMENT_ENRICHMENT_TIMEOUT: 'Layout, table reading and any requested OCR did not finish in time. Completed text-layer passages were retained; unfinished OCR cannot support this answer.', OCR_DISABLED: 'Scanned pages were not read, because "Read scanned pages too" was off.', SOURCE_CHAR_BUDGET: 'Some lower-ranked passages were left out to keep the answer within its evidence limit.', NO_ELIGIBLE_PASSAGES: 'No quote in the sources could support an answer.', SYNTHESIS_FAILED: 'The answer model could not write an answer.' };
let askRenderedSources = null;
function clearAskEvidence() {
  for (const id of ['askClaims', 'askAnswer', 'askWithheld', 'askGaps', 'askSources', 'askCheckNote']) $(id)?.replaceChildren();
  askRenderedSources = null;
  for (const id of ['askJson', 'askMarkdown']) $(id).disabled = true;
}
async function renderAskResult(run, result) {
  const running = ['READY', 'RUNNING'].includes(run.status), stage = run.progress?.stage;
  const steps=run.input?.collectionId?[['documents','Read PDF pages'],['retrieval','Search saved sources'],['synthesis','Write the answer'],['support','Check the answer'],['finished','Done']]:askStepList;
  const reached = running ? Math.max(0, steps.findIndex(([key]) => key === stage)) : steps.length;
  const notes = { research: result?.packet?.evidenceIds ? `${result.packet.evidenceIds.length} sources saved` : '', documents: result?.documents ? `${result.documents.length} PDF${result.documents.length === 1 ? '' : 's'} read` : '', synthesis: result?.claims ? `${result.claims.length} sentence${result.claims.length === 1 ? '' : 's'}, all cited` : '' };
  $('askSteps').replaceChildren(...steps.map(([key, label], index) => { const li = document.createElement('li'), strong = document.createElement('strong'), state = index < reached || !running && run.status === 'SUCCEEDED' ? 'done' : index === reached && running ? 'working' : 'waiting'; li.dataset.state = state; strong.textContent = label; li.append(strong, document.createTextNode(state === 'working' ? `${plainStage(stage, run.progress)} · ${elapsedClock(run.startedAt || run.createdAt)}` : notes[key] || (state === 'done' ? 'Done' : 'Waiting'))); return li; }));
  $('askQuestionTitle').textContent = shortText(run.question || run.input?.question || 'Answer', 200);
  const took = !running && run.finishedAt && run.startedAt ? ` · took ${Math.round((Date.parse(run.finishedAt) - Date.parse(run.startedAt)) / 1000)} s` : '';
  $('askStatus').replaceChildren(statusChip(run.status, result?.status ?? run.outcome), document.createTextNode(` Asked ${friendlyTime(run.createdAt)}${took}${running ? '. You can leave this page; the job keeps running.' : ''}`));
  if (running || !result) { clearAskEvidence(); $('askAnswer').textContent = running ? 'This job is still running. Its answer and assessment are not available yet.' : 'No answer was kept.'; return; }
  for (const id of ['askJson', 'askMarkdown']) $(id).disabled = false;
  if (result.claims?.length) { $('askClaims').replaceChildren(citedClaims(result, text => { $('askStatus').textContent = text; }, `ask-${run.id}`)); $('askAnswer').textContent = ''; }
  else { $('askClaims').replaceChildren(); $('askAnswer').textContent = result.emptyReason || (typeof result.answer === 'string' && result.answer ? result.answer : 'No answer could be written from the sources. See "What Siftwing could not do".'); }
  $('askWithheld').replaceChildren(leftOutClaims(result));
  if ($('askCheckNote')) $('askCheckNote').textContent = answerCheck(result).note;
  const gaps = document.createElement('div'),shownGaps=new Set();
  for (const gap of [...(result.gaps || []), ...[...new Set((result.omissions || []).map(item=>item.reason))].map(code=>({code})), ...(result.warning ? [{ code: result.warning }] : [])]) { if(shownGaps.has(gap.code))continue;shownGaps.add(gap.code);const p = document.createElement('p'); p.textContent = askGapWords[gap.code] || `${gap.stage ? `${gap.stage}: ` : ''}${String(gap.code || gap.message || JSON.stringify(gap)).replace(/[_-]+/g, ' ').toLowerCase()}`; gaps.append(p); }
  const questionCoverage=result.questionCoverage||result.admission?.questionCoverage;
  for(const part of questionCoverage?.parts||[])if(part.status!=='answered')message(gaps,`${part.part}: ${part.status.replaceAll('-',' ')}. ${part.reason}`);
  if (!gaps.children.length) message(gaps, 'No collection or reading failures were reported. Question coverage is shown with the answer assessment.');
  $('askGaps').replaceChildren(gaps);
  if (askRenderedSources !== run.id) { askRenderedSources = run.id; const panel = document.createElement('div'); const ids = [...new Set([...(result.packet?.evidenceIds || []),...(result.documents || []).map(d=>d.evidenceId)])]; if (ids.length) await renderSources(panel, ids); else message(panel, 'No sources were saved.'); if ($('askJobs').value === run.id) $('askSources').replaceChildren(panel); }
}
workflowAction('askUseRoute', 'askStatus', async () => {
  if (typeof modelFrozenRoute === 'undefined' || !modelFrozenRoute?.id) throw new Error('Choose an answer model first in Settings, Answer model');
  $('askRouteId').value = modelFrozenRoute.id;
  $('askStatus').textContent = 'Your current frozen route is selected. No research, OCR or generation has started.';
});
workflowAction('askStart', 'askStatus', async () => {
  const question = $('askQuestion').value.trim(), routeId = $('askRouteId').value.trim() || (typeof modelFrozenRoute !== 'undefined' && modelFrozenRoute?.id) || '';
  if (!question || question.length > 10000) throw new Error('Type your question first.');
  if (!routeId) { const link = document.createElement('a'); link.href = '#settings/model'; link.textContent = 'Settings, Answer model'; $('askStatus').replaceChildren('Choose an answer model first. Go to ', link, '.'); throw new Error('Choose an answer model first.'); }
  const requirements = $('askRequirements').value.split('\n').map(value => value.trim()).filter(Boolean), seedUrls = $('askSeeds').value.split('\n').map(value => value.trim()).filter(Boolean);
  progressBegin('askStart');
  clearAskEvidence();
  const local=$('askSourceMode').value==='collection',collectionId=$('askCollection').value;
  if(local&&!collectionId)throw new Error('Choose a saved collection. Save research sources to the Library first.');
  const run = await call('ask_create', { ...(local?{collectionId}:{}), browser: researchBrowserPlan('ask'), question, routeId, ...(requirements.length ? { requirements } : {}), ...(seedUrls.length ? { seedUrls } : {}), maxSearches: askInteger('askSearches', 1, 20), maxFetches: askInteger('askFetches', 1, 30), maxDownloadBytes: askInteger('askDownloadBytes', 1, 20000000), deadlineMs: askInteger('askDeadline', 1000, 300000, 1000), researchDeadlineMs: askInteger('askResearchDeadline', 1000, 180000, 1000), ocr: $('askOcr').checked, maxDocuments: askInteger('askDocuments', 0, 4), maxPages: askInteger('askPages', 1, 50), documentTimeoutSecs: askInteger('askDocumentDeadline', 1, 150), ...($('askTokens').value.trim() ? {maxTokens: askInteger('askTokens', 1, 32768)} : {}), synthesisTimeoutMs: askInteger('askSynthesisDeadline', 1, 45000, 1000) });
  progressSet('askStart',{runId:run.id,state:'Working',stage:local?'Searching saved sources':'Finding sources'});
  if (typeof location !== 'undefined' && document.querySelector?.('.view')) location.hash = '#answer';
  await refreshAskWorkflow(); $('askJobs').value = run.id; askWatching = true;
  await inspectAskWorkflow();
});
workflowAction('askJobsRefresh', 'askStatus', refreshAskWorkflow);
workflowAction('askInspect', 'askStatus', inspectAskWorkflow);
$('askJobs').addEventListener('change', () => { askWatching = false; clearAskEvidence(); $('askSteps').replaceChildren(); $('askQuestionTitle').textContent = 'Answer'; $('askReceipt').textContent = ''; $('askStatus').textContent = 'Selection changed. Inspect this retained job.'; });
workflowAction('askCancel', 'askStatus', async () => {
  const runId = $('askJobs').value; if (!runId) throw new Error('Select a question job');
  const run = await call('ask_cancel', { runId }); askWatching = false;
  $('askStatus').textContent = `${run.id} · ${run.status}. Child cancellation and physical settlement completed.`;
  $('askReceipt').textContent = JSON.stringify(run, null, 2);
});
for (const [button, format] of [['askJson', 'json'], ['askMarkdown', 'markdown']]) workflowAction(button, 'askStatus', async () => {
  const runId = $('askJobs').value; if (!runId) throw new Error('Select a question job');
  download(await call('ask_export', { runId, format }), `siftwing-question-${runId}.${format === 'json' ? 'json' : 'md'}`, format);
});
// Passive status reads only: never starts child work, generation or review.
setInterval(() => { if (connected && askWatching && document.visibilityState === 'visible') inspectAskWorkflow().catch(error => { askWatching = false; $('askStatus').textContent = `Inspection failed: ${error.message}`; }); }, 2000);

// Stronger workflow reuses existing list/inspect/cancel and exact image-review
// controls. Registration/listing never calls an OCR endpoint or chooses a route.
let strongerRoutes = [];
async function refreshOcrQualifications() {
  const history = await call('ocr_qualification_list');
  $('ocrQualificationHistory').textContent = JSON.stringify(history, null, 2);
  $('ocrQualificationStatus').textContent = `${history.length} retained historical engine attempts. Current executor readiness and accuracy are unverified; no engine was run or selected.`;
}
workflowAction('ocrQualificationRefresh', 'ocrQualificationStatus', refreshOcrQualifications);
$('ocrQualificationFile').addEventListener('change', async () => {
  try {
    const file = $('ocrQualificationFile').files[0]; if (!file || file.size > 650000) throw new Error('Choose a JSON receipt up to 650,000 bytes');
    const receipt = JSON.parse(await file.text());
    for (const [key, suffix] of [['maxRssBytes', 'Rss'], ['minAvailableBytes', 'Reserve'], ['timeoutMs', 'Timeout']]) $('ocrQualification' + suffix).value = Number.isSafeInteger(receipt[key]) ? receipt[key] : '';
    $('ocrQualificationStatus').textContent = 'Receipt selected. Confirm its engine, exact model and original resource envelope before recording. Machine identity and attempt time will be unknown.';
  } catch (error) { $('ocrQualificationStatus').textContent = error.message; }
});
workflowAction('ocrQualificationImport', 'ocrQualificationStatus', async () => {
  const file = $('ocrQualificationFile').files[0], modelId = $('ocrQualificationModel').value.trim();
  if (!file || file.size > 650000 || !modelId) throw new Error('Choose a bounded JSON receipt and enter its exact declared model ID');
  const resourceEnvelope = {};
  for (const [key, suffix] of [['maxRssBytes', 'Rss'], ['minAvailableBytes', 'Reserve'], ['timeoutMs', 'Timeout']]) {
    const raw = $('ocrQualification' + suffix).value;
    if (!raw || !Number.isSafeInteger(Number(raw)) || Number(raw) < (key === 'timeoutMs' ? 1 : 0)) throw new Error('Enter the original receipt resource envelope');
    resourceEnvelope[key] = Number(raw);
  }
  const bytes = new Uint8Array(await file.arrayBuffer()); let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  await call('ocr_qualification_record', {engine: $('ocrQualificationEngine').value, transport: $('ocrQualificationTransport').value, modelId, context: {boxId: null, environmentHash: null, resourceEnvelope}, attemptedAt: null, receiptBase64: btoa(binary)});
  await refreshOcrQualifications();
});
function strongerPlaceholder(text) { const option = document.createElement('option'); option.value = ''; option.textContent = text; return option; }
function strongerPages() { const input = $('strongerPages').value.trim(); if (!input) return null; const pages = input.split(',').map(value => /^\d+$/.test(value.trim()) ? Number(value) : NaN); return pages.length <= 4 && new Set(pages).size === pages.length && pages.every(page => Number.isInteger(page) && page >= 1 && page <= 500) ? pages : null; }
function updateStrongerStart() {
  const route = strongerRoutes.find(item => item.id === $('strongerRoutes').value), baseline = documentWorkflowJobs.find(item => item.id === $('strongerBaseline').value);
  const disabled = !route || route.readiness?.status !== 'not-attempted' || baseline?.status !== 'SUCCEEDED' || !strongerPages();
  $('strongerStart').dataset.stateDisabled = String(disabled); $('strongerStart').disabled = disabled;
  $('strongerRouteReceipt').textContent = route ? JSON.stringify(route, null, 2) : 'No explicit OCR route selected.';
}
async function refreshStrongerRoutes() {
  strongerRoutes = await call('stronger_route_list'); const prior = $('strongerRoutes').value;
  $('strongerRoutes').replaceChildren(strongerPlaceholder('Choose an explicit retained OCR route'), ...strongerRoutes.map(route => { const option = document.createElement('option'); option.value = route.id; option.textContent = `${route.engine} · ${route.modelId} · ${route.readiness?.status ?? 'unknown'} · ${route.id}`; return option; }));
  if (strongerRoutes.some(route => route.id === prior)) $('strongerRoutes').value = prior;
  updateStrongerStart(); $('strongerStatus').textContent = `${strongerRoutes.length} configured routes. Availability, native model identity and physical GPU path are unverified; choose a route explicitly.`;
}
async function refreshStrongerJobs() {
  const runs = await call('document_stronger_list'), prior = $('strongerJobs').value, selected = new Set([...$('synthesisEnhancements').children].filter(option => option.selected).map(option => option.value));
  $('strongerJobs').replaceChildren(strongerPlaceholder('Choose a retained stronger job'), ...runs.map(workflowOption)); if (runs.some(run => run.id === prior)) $('strongerJobs').value = prior;
  $('synthesisEnhancements').replaceChildren(...runs.filter(run => run.status === 'SUCCEEDED').map(run => { const option = workflowOption(run); option.selected = selected.has(run.id); return option; }));
  $('strongerStatus').textContent = `${runs.length} retained stronger jobs. Extraction remains PARTIAL and artifacts unreviewed until an explicit span attestation. Inspect receipts and page errors.`;
}
workflowAction('strongerRegister', 'strongerStatus', async () => {
  const engine = $('strongerEngine').value, endpoint = $('strongerEndpoint').value.trim(), modelId = $('strongerModelId').value.trim(), resourceKey = $('strongerResource').value.trim(), secretRef = $('strongerSecretRef').value.trim(), licenseAcceptanceRef = $('strongerAcceptanceRef').value.trim();
  if (!['paddle', 'chandra'].includes(engine) || !endpoint || !modelId || !resourceKey || secretRef && !/^[A-Za-z0-9_]{1,100}$/.test(secretRef)) throw new Error('Enter an exact engine, endpoint, model and coordinator resource; secrets use a server reference name only');
  const route = await call('stronger_route_create', { engine, transport: 'http', endpoint, modelId, resourceKey, ...(secretRef ? { secretRef } : {}), ...(licenseAcceptanceRef ? { licenseAcceptanceRef } : {}) });
  await refreshStrongerRoutes(); $('strongerStatus').textContent = `Registered ${route.id}. No probe, model load or license acceptance occurred. Select the retained route explicitly before starting.`;
});
workflowAction('strongerRoutesRefresh', 'strongerStatus', refreshStrongerRoutes);
for (const id of ['strongerRoutes', 'strongerBaseline']) $(id).addEventListener('change', updateStrongerStart);
$('strongerPages').addEventListener('input', updateStrongerStart);
workflowAction('strongerStart', 'strongerStatus', async () => {
  updateStrongerStart(); if ($('strongerStart').disabled) throw new Error('Explicitly choose a configured ready route, completed baseline and 1–4 distinct page numbers');
  const seconds = Number($('strongerDeadline').value), maxTokens = Number($('strongerTokens').value);
  if (!Number.isInteger(seconds) || seconds < 1 || seconds > 150 || !Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 8192) throw new Error('Choose a 1–150 second overall deadline and 1–8192 tokens per page');
  $('strongerStart').disabled = true;
  const run = await call('document_stronger_create', { documentRunId: $('strongerBaseline').value, routeId: $('strongerRoutes').value, pages: strongerPages(), timeoutMs: seconds * 1000, maxTokens });
  await refreshStrongerJobs(); $('strongerJobs').value = run.id; $('strongerStatus').textContent = `Started ${run.id}. Baseline text/reviews remain unchanged; stronger facts stay withheld. Inspect explicitly for progress.`;
});
workflowAction('strongerJobsRefresh', 'strongerStatus', refreshStrongerJobs);
workflowAction('strongerInspect', 'strongerStatus', async () => {
  const runId = $('strongerJobs').value; if (!runId) throw new Error('Select a stronger document job'); const run = await call('document_stronger_get', { runId }); let result = null;
  try { result = await call('document_stronger_result', { runId }); } catch (error) { result = { error: error.message }; }
  if ($('strongerJobs').value !== runId) return;
  $('strongerReceipt').textContent = JSON.stringify({ run, result }, null, 2); $('strongerStatus').textContent = `${run.status} · outcome ${result.status ?? run.outcome ?? 'pending'} · artifact ${result.artifactState ?? 'pending'} · ${run.progress?.stage ?? 'unknown'}. Raw output is untrusted; source/model/GPU unknowns and page errors remain in the receipt.`;
});
workflowAction('strongerCancel', 'strongerStatus', async () => { const runId = $('strongerJobs').value; if (!runId) throw new Error('Select a stronger job'); const run = await call('document_stronger_cancel', { runId }); $('strongerReceipt').textContent = JSON.stringify(run, null, 2); $('strongerStatus').textContent = `${run.status}. Local request settled; remote GPU termination remains unverified.`; });
workflowAction('strongerUseReview', 'strongerStatus', async () => { const runId = $('strongerJobs').value; if (!runId) throw new Error('Select a completed stronger job'); const run = await call('document_stronger_get', { runId }); if (run.status !== 'SUCCEEDED') throw new Error('Stronger job must be completed before review'); if ($('strongerJobs').value !== runId) return; clearDocumentReview(); $('documentReviewMode').value = 'stronger'; $('documentReviewRun').value = runId; $('strongerStatus').textContent = 'Stronger job copied to the shared review panel. Select its page and inspect the original image before any attestation.'; });
updateStrongerStart();
