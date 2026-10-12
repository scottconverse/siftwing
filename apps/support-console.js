// Reuse console.js action/call and document-console's explicit retained-job DOM
// flow. All model work requires its own button; answer admission is offline.
let supportDraft = null;
let supportSelectionVersion = 0;
function supportState(text) { $('supportStatus').textContent = text; }
function supportDisabled(id, disabled) { $(id).dataset.stateDisabled = String(disabled); $(id).disabled = disabled; }
function supportOption(value, text) { const option = document.createElement('option'); option.value = value; option.textContent = text; option.selected = false; return option; }
function supportSelected(id) { return [...$(id).children].filter(option => option.selected && option.value).map(option => option.value); }
function supportClearAnswer() { $('supportAnswerOutput').textContent = ''; $('supportAdmissionReceipt').textContent = ''; }
function supportValidate() {
  const passages = supportSelected('supportPassages'), claims = supportSelected('supportClaims');
  const evidenceIds = new Set(passages.map(id => supportDraft?.sources.find(p => p.passageId === id)?.evidenceId));
  const tokens = Number($('supportMaxTokens').value), seconds = Number($('supportTimeout').value);
  const valid = supportDraft?.runId === $('supportDrafts').value && passages.length > 0 && passages.length <= 64 && evidenceIds.size <= 8 && claims.length > 0 && claims.length <= 12 && $('supportScopeLabel').value.trim().length > 0 && $('supportScopeLabel').value.trim().length <= 1000 && $('supportRouteId').value.trim().length > 0 && $('supportRouteId').value.trim().length <= 200 && Number.isInteger(tokens) && tokens >= 1 && tokens <= 8192 && Number.isInteger(seconds) && seconds >= 1 && seconds <= 150;
  supportDisabled('supportStart', !valid);
  const assessments = supportSelected('supportAssessments');
  supportDisabled('supportAnswer', !supportDraft || supportDraft.runId !== $('supportDrafts').value || assessments.length < 1 || assessments.length > 8);
  supportDisabled('supportInspect', assessments.length !== 1); supportDisabled('supportCancel', assessments.length !== 1);
}
function supportClearDraft() {
  supportSelectionVersion++; supportDraft = null;
  for (const id of ['supportPassages', 'supportClaims', 'supportAssessments']) $(id).replaceChildren();
  $('supportDraftReceipt').textContent = ''; $('supportAssessmentReceipt').textContent = ''; supportClearAnswer(); supportValidate();
  supportState('Inspect an existing successful cited draft, then explicitly choose passages and claims.');
}
function supportAction(id, fn) { action(id, async () => { if (!connected) throw new Error('Connect to Siftwing first'); try { await fn(); } catch (error) { supportState(`Operation failed: ${error.message}`); throw error; } }); }
$('supportDrafts').addEventListener('change', supportClearDraft);
for (const id of ['supportPassages', 'supportClaims', 'supportAssessments']) $(id).addEventListener('change', () => { supportSelectionVersion++; supportClearAnswer(); supportValidate(); });
for (const id of ['supportScopeLabel', 'supportRouteId', 'supportMaxTokens', 'supportTimeout']) $(id).addEventListener('input', () => { supportSelectionVersion++; supportValidate(); });
supportAction('supportDraftsRefresh', async () => {
  const prior = $('supportDrafts').value, runs = await call('synthesis_list');
  $('supportDrafts').replaceChildren(supportOption('', 'Choose a successful retained cited draft'), ...runs.filter(run => run.status === 'SUCCEEDED').map(run => supportOption(run.id, `${run.id} · outcome ${run.outcome ?? 'unknown'}`)));
  if (runs.some(run => run.status === 'SUCCEEDED' && run.id === prior)) $('supportDrafts').value = prior; else supportClearDraft();
  supportState('Drafts listed; no assessment or generation started.');
});
supportAction('supportDraftInspect', async () => {
  const runId = $('supportDrafts').value; if (!runId) throw new Error('Choose an existing successful cited draft');
  supportClearDraft(); const version = supportSelectionVersion;
  const [run, output] = await Promise.all([call('synthesis_get', { runId }), call('synthesis_result', { runId })]);
  if (version !== supportSelectionVersion || runId !== $('supportDrafts').value) return;
  if (run.status !== 'SUCCEEDED' || output.executionStatus !== 'SUCCEEDED' || output.ok !== true || !Array.isArray(output.sources) || !Array.isArray(output.claims) || output.sources.length > 1500 || output.claims.length > 30) throw new Error('The retained draft is unavailable or has no inspectable cited claims');
  supportDraft = { runId, ...output };
  $('supportPassages').replaceChildren(...output.sources.map(p => supportOption(p.passageId, `${p.passageId} · ${p.evidenceId}${p.page ? ` · page ${p.page}` : ''} · offsets ${p.start}–${p.end} · ${p.text}`)));
  $('supportClaims').replaceChildren(...output.claims.map((c, index) => supportOption(String(index), `C${index + 1} · ${c.text}`)));
  $('supportDraftReceipt').textContent = JSON.stringify(output, null, 2);
  supportState(`Draft ${runId} · ${output.status}. Select only passages you want the judge to review, and up to 12 exact claims. Unselected material remains outside the assessment scope.`); supportValidate();
});
supportAction('supportUseRoute', async () => {
  if (typeof modelFrozenRoute === 'undefined' || !modelFrozenRoute?.id) throw new Error('Inspect or freeze your explicit retained route in the Models panel first');
  $('supportRouteId').value = modelFrozenRoute.id; supportSelectionVersion++; supportValidate();
  supportState(`Explicit retained judge route ${modelFrozenRoute.id} copied. Assessment starts only with its own button.`);
});
supportAction('supportStart', async () => {
  supportValidate(); if ($('supportStart').dataset.stateDisabled === 'true') throw new Error('Inspect a draft and explicitly choose scope, claims, frozen judge route and bounded limits');
  const synthesisRunId = supportDraft.runId, passageIds = supportSelected('supportPassages'), evidenceIds = [...new Set(passageIds.map(id => supportDraft.sources.find(p => p.passageId === id).evidenceId))], claimIndexes = supportSelected('supportClaims').map(Number);
  const run = await call('support_create', { synthesisRunId, routeId: $('supportRouteId').value.trim(), reviewedScope: { label: $('supportScopeLabel').value.trim(), evidenceIds, passageIds }, claimIndexes, maxTokens: Number($('supportMaxTokens').value), timeoutMs: Number($('supportTimeout').value) * 1000 });
  $('supportAssessmentReceipt').textContent = JSON.stringify(run, null, 2);
  supportState(`Assessment ${run.id} started for draft ${synthesisRunId}. This explicit action uses the judge model; inspect retained progress and results separately. The original draft is unchanged.`);
});
supportAction('supportAssessmentsRefresh', async () => {
  const synthesisRunId = supportDraft?.runId; if (!synthesisRunId) throw new Error('Inspect the selected cited draft first');
  const version = supportSelectionVersion, runs = await call('support_list'); if (version !== supportSelectionVersion || synthesisRunId !== supportDraft?.runId) return;
  const prior = new Set(supportSelected('supportAssessments'));
  $('supportAssessments').replaceChildren(...runs.filter(run => run.synthesisRunId === synthesisRunId).map(run => { const option = supportOption(run.id, `${run.id} · ${run.status} · ${run.input?.reviewedScope?.label ?? 'scope unknown'}`); option.selected = prior.has(run.id); return option; }));
  supportClearAnswer(); supportValidate(); supportState('Assessments listed. Select exactly one to inspect or cancel; select 1–8 explicitly for offline answer admission. Repeated judgements for one claim withhold that claim.');
});
supportAction('supportInspect', async () => {
  const ids = supportSelected('supportAssessments'); if (ids.length !== 1) throw new Error('Select exactly one retained assessment to inspect');
  const version = supportSelectionVersion, run = await call('support_get', { runId: ids[0] });
  const output = ['SUCCEEDED', 'FAILED', 'ABORTED', 'TIMED-OUT'].includes(run.status) ? await call('support_result', { runId: run.id }) : null;
  if (version !== supportSelectionVersion) return;
  $('supportAssessmentReceipt').textContent = JSON.stringify({ run, result: output }, null, 2);
  supportState(`Assessment ${run.id} · ${run.status}${output ? ` · ${output.status}; model judgement, not certified truth` : '; still active — no additional model call dispatched'}.`);
});
supportAction('supportCancel', async () => {
  const ids = supportSelected('supportAssessments'); if (ids.length !== 1) throw new Error('Select exactly one assessment to cancel');
  const run = await call('support_cancel', { runId: ids[0] }); $('supportAssessmentReceipt').textContent = JSON.stringify(run, null, 2); supportState(`Assessment ${run.id}: ${run.status}. No replacement assessment was started.`);
});
supportAction('supportAnswer', async () => {
  const synthesisRunId = supportDraft?.runId, assessmentRunIds = supportSelected('supportAssessments');
  if (!synthesisRunId || synthesisRunId !== $('supportDrafts').value || assessmentRunIds.length < 1 || assessmentRunIds.length > 8) throw new Error('Inspect a draft and choose 1–8 exact retained assessment IDs');
  const version = supportSelectionVersion, output = await call('support_answer', { synthesisRunId, assessmentRunIds }); if (version !== supportSelectionVersion) return;
  $('supportAnswerOutput').textContent = output.answer ?? 'No supported candidates admitted. Read the withholding reasons below; no claim was repaired or generated.';
  $('supportAdmissionReceipt').textContent = JSON.stringify(output, null, 2);
  supportState(`${output.status} · ${output.coverage?.admittedClaims ?? 0} admitted candidates, ${output.coverage?.withheldClaims ?? 0} withheld. Offline read: no new model call. Model judgement remains uncertified; the original draft and its coverage gaps remain unchanged.`);
});
supportValidate();
