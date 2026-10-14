// Console uses the same operations as HTTP, CLI and MCP. Actor/run/storage concepts
// follow Crawlee Cloud console flows; native service needs this smaller adapter UI.
const $ = id => document.getElementById(id);
// A Start Menu shortcut may provide a one-use local token in the fragment.
let tokenFromFragment = false;
// Remove it before any request or ordinary browser navigation can retain the URL.
if (typeof location !== 'undefined' && location.hash.startsWith('#token=')) {
  tokenFromFragment = true;
  try {$('token').value = decodeURIComponent(location.hash.slice(7));} catch {$('token').value='';}
  history.replaceState(null, '', location.pathname + location.search);
}
let selectedRun;
let connected = false;
let evidenceCursor;
async function call(name, args = {}) {
  let response;
  try { response = await fetch(`/v1/tools/${name}`, { method: 'POST', headers: { authorization: `Bearer ${$('token').value}`, 'content-type': 'application/json' }, body: JSON.stringify(args) }); }
  catch (error) { if (!(error instanceof TypeError)) throw error; connected = false; updateConnectionBar('service unreachable'); throw new Error('Siftwing is not running. Start it from the Start Menu.'); }
  const body = await response.json();
  if (response.status === 401) { connected = false; updateConnectionBar('access key does not match'); throw new Error('Not connected: the access key does not match. Close this tab and start Siftwing from the Start Menu again.'); }
  if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`);
  return body.data;
}
function status(message, error = false) { $('status').textContent = message; $('status').className = error ? 'error' : ''; if (error && $('m7Error')) { $('m7Error').textContent = message; $('m7Error').className = 'error'; } }
function plainError(error) {
  const message = error?.message || String(error);
  if (message.startsWith('Not connected:') || message.startsWith('Siftwing is not running.') || message.startsWith('Choose an answer model first.')) return message;
  return `Something went wrong: ${message}`;
}
function updateConnectionBar(reason = '') { if ($('m7Connection')) $('m7Connection').textContent = connected ? 'Connected' : `Not connected${reason ? `: ${reason}` : ''}`; }
const runningKinds = [
  ['research_list', 'research', 'researchStart'],
  ['document_list', 'PDF', 'documentStart'],
  ['synthesis_list', 'answer', 'm4Synthesize'],
  ['ask_list', 'question', 'askStart'],
  ['browser_list', 'page render', 'browserStart']
];
let runningJobs = [], runningPollBusy = false;
function plainStage(value, progress = {}) {
  const stage = String(value || 'starting').toLowerCase();
  const of = progress?.page && progress?.totalPages ? ` ${progress.page} of ${progress.totalPages}` : '';
  const known = { 'import-numpy': 'Starting the PDF reader', 'import-pdf': 'Starting the PDF reader', 'parse-pdf': 'Opening the PDF', 'classified': `Checking page${of}`, 'import-docling': 'Loading the page reader', 'convert-docling': 'Reading the pages', 'extracted': `Read page${of}`, 'memory-pressure': 'Waiting for free memory', 'finished': 'Finishing', 'ready': 'Waiting', 'running': 'Running', 'queued': 'Waiting', 'search': 'Finding sources', 'research': 'Finding sources', 'documents': 'Reading PDFs', 'support': 'Checking quotes', 'synthesis': 'Writing answer', 'browser': 'Rendering the page', 'ocr': `Reading page image${of}`, 'succeeded': 'Finished', 'failed': 'Stopped', 'timed-out': 'Stopped: took too long', 'aborted': 'Stopped', 'cancelled': 'Cancelled', 'interrupted': 'Stopped: Siftwing restarted' };
  return known[stage] || stage.replace(/[-_]/g, ' ').replace(/^./, char => char.toUpperCase());
}
function elapsedClock(started) { const seconds = Math.max(0, Math.floor((Date.now() - (Date.parse(started) || Date.now())) / 1000)); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; }
function runningName(run, kind) {
  const raw = run.question || run.input?.question || run.sourceUrl || run.input?.url || run.url || `${kind} job`;
  const name = kind === 'PDF' ? String(raw).split('/').pop() : String(raw);
  return name.length > 60 ? `${name.slice(0, 57)}…` : name;
}
function renderRunningBar() {
  const target = $('m7Running'); if (!target || typeof document.createElement !== 'function') return;
  if (!runningJobs.length) { target.textContent = 'Nothing running'; return; }
  const links = runningJobs.map(job => { const link = document.createElement('a'); link.href = `#${job.target}`; link.textContent = `${job.name} · ${plainStage(job.stage, job.progress)} · ${elapsedClock(job.started)}`; return link; });
  target.replaceChildren(...links);
}
async function pollRunningJobs() {
  if (!connected || runningPollBusy || document.visibilityState !== 'visible') return;
  runningPollBusy = true;
  try {
    const replies = await Promise.allSettled(runningKinds.map(([operation]) => call(operation)));
    const active = [];
    // A cited answer has no question of its own; name it after its research question.
    const questions = new Map((replies[0].status === 'fulfilled' && Array.isArray(replies[0].value) ? replies[0].value : []).map(run => [run.id, run.question || run.input?.question]));
    replies.forEach((reply, index) => {
      if (reply.status === 'rejected') { status(reply.reason?.message || 'Could not read running jobs', true); return; }
      const [, kind, target] = runningKinds[index];
      for (const run of Array.isArray(reply.value) ? reply.value : []) {
        if (!['READY', 'RUNNING', 'QUEUED', 'PENDING', 'PAUSED'].includes(run.status)) continue;
        const named = kind === 'answer' && questions.get(run.researchRunId || run.input?.researchRunId) ? { ...run, question: `Answer: ${questions.get(run.researchRunId || run.input?.researchRunId)}` } : run;
        active.push({ id: run.id, kind, target, name: runningName(named, kind), stage: run.progress?.stage || run.status, progress: run.progress, started: run.startedAt || run.createdAt });
      }
    });
    runningJobs = active; renderRunningBar();
  } finally { runningPollBusy = false; }
}
setInterval(() => { if (connected && document.visibilityState === 'visible') pollRunningJobs().catch(error => status(error.message, true)); }, 2000);
setInterval(renderRunningBar, 1000);
const feedbackStates = new Map();
const progressStates = new Map();
const nextHighlights = new Map();
function progressRender(key) {
  const state = progressStates.get(key); if (!state || typeof document.createElement !== 'function') return;
  const button = feedbackStates.get(key)?.element || $(key);
  if (!button || typeof button.after !== 'function') return;
  if (!state.panel || state.panel.parentNode !== button.parentNode) {
    const result = feedbackStates.get(key)?.resultElement;
    const anchor = result && result.parentNode === button.parentNode ? result : button;
    state.panel = document.createElement('div'); state.panel.className = 'm7-progress'; anchor.after(state.panel);
  }
  const elapsed = state.started ? elapsedClock(state.started) : '0:00';
  const lines = [`${state.state} · ${state.stage} · ${elapsed}`];
  if (key.startsWith('process-pdf-')) lines.push('PDF jobs on this computer take about 15 seconds per page.');
  if (state.result) lines.push(state.result);
  if (state.next) lines.push(state.next);
  state.panel.textContent = lines.join('\n');
  state.panel.dataset.state = state.state.toLowerCase();
}
function progressSet(key, changes) {
  const state = progressStates.get(key) ?? { state: 'Waiting', stage: 'Ready to start', started: null, result: '', next: '', panel: null };
  Object.assign(state, changes); progressStates.set(key, state); progressRender(key); return state;
}
function progressBegin(key) { progressSet(key, { state: 'Waiting', stage: 'Starting', started: new Date().toISOString(), result: '', next: '', terminalNotified: false }); }
function progressFromRun(key, run, result = '') {
  const status = String(run?.status || 'READY').toUpperCase();
  const state = status === 'SUCCEEDED' ? 'Done' : ['FAILED', 'TIMED-OUT', 'ABORTED'].includes(status) ? 'Failed' : status === 'CANCELLED' ? 'Cancelled' : status === 'RUNNING' ? 'Running' : 'Waiting';
  const stage = ['RUNNING', 'READY', 'QUEUED', 'PENDING'].includes(status) ? plainStage(run?.progress?.stage || status, run?.progress) : plainStage(status);
  return progressSet(key, { state, stage, started: run?.startedAt || run?.createdAt || progressStates.get(key)?.started, ...(result ? { result } : {}) });
}
function pointNext(button, key = button?.id) {
  if (!button) return;
  const until = Date.now() + 3000; nextHighlights.set(key, until);
  button.classList?.add('m7-next'); button.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  setTimeout(() => { if (nextHighlights.get(key) !== until) return; nextHighlights.delete(key); feedbackStates.get(key)?.element?.classList?.remove('m7-next'); }, 3000);
}
setInterval(() => { for (const key of progressStates.keys()) progressRender(key); }, 1000);

function feedbackApply(state) {
  const button = state.element;
  if (!button) return;
  if (state.busy) {
    button.textContent = 'Working…';
    button.disabled = true;
    button.setAttribute?.('aria-busy', 'true');
  } else {
    button.textContent = state.label;
    button.disabled = button.dataset?.stateDisabled === 'true' || (button.dataset?.stateDisabled === undefined && state.initiallyDisabled);
    button.setAttribute?.('aria-busy', 'false');
  }
  if (!state.result) {
    if (state.resultElement) state.resultElement.textContent = '';
    return;
  }
  if (!state.resultElement && typeof document.createElement === 'function' && typeof button.after === 'function') {
    state.resultElement = document.createElement('span');
    button.after(state.resultElement);
  }
  if (state.resultElement) {
    state.resultElement.className = `click-result ${state.failed ? 'error' : 'done'}`;
    state.resultElement.textContent = state.result;
  }
}
function bindFeedback(button, fn, key = button.id) {
  const state = feedbackStates.get(key) ?? { busy: false, result: '', failed: false };
  state.element = button;
  state.label = button.textContent;
  state.initiallyDisabled = button.disabled;
  state.resultElement = null;
  feedbackStates.set(key, state);
  feedbackApply(state);
  if ((nextHighlights.get(key) ?? 0) > Date.now()) button.classList?.add('m7-next');
  progressRender(key);
  button.addEventListener('click', async event => {
    event.preventDefault();
    if (state.busy) return;
    state.busy = true;
    state.result = '';
    feedbackApply(state);
    const began = Date.now();
    try {
      await fn();
      state.failed = false;
      // A long job is only started by the click; its panel says when it is done.
      state.result = progressStates.has(key) ? 'Started. Progress is shown below.' : 'Done';
    } catch (error) {
      state.failed = true;
      state.result = plainError(error);
      status(state.result, true);
      if (key === 'connect') { connected = false; updateConnectionBar(state.result.replace(/^Not connected:\s*/, '')); }
      if (progressStates.has(key)) progressSet(key, { state: 'Failed', stage: 'Could not continue', result: state.result, next: 'Try again after checking the source and connection.' });
    } finally {
      const wait = Math.max(0, 400 - (Date.now() - began));
      if (wait) await new Promise(resolve => setTimeout(resolve, wait));
      state.busy = false;
      feedbackApply(state);
    }
  });
  return button;
}
function action(id, fn) { bindFeedback($(id), fn, id); }
for (const key of ['researchStart', 'm4Synthesize', 'askStart']) progressSet(key, { state: 'Waiting', stage: 'Ready to start' });
function options(id, values) { const prior = $(id).value; $(id).replaceChildren(...values.map(item => { const option = document.createElement('option'); option.value = item.id; option.textContent = `${item.name} (${item.id.slice(0, 8)})`; return option; })); if (values.some(v => v.id === prior)) $(id).value = prior; }
function input() { return JSON.parse($('input').value); }
async function refresh() {
  const [actors, tasks, runs, schedules] = await Promise.all(['actors_list', 'tasks_list', 'runs_list', 'schedules_list'].map(name => call(name)));
  options('actors', actors); options('tasks', tasks);
  const table = document.createElement('table');
  const header = document.createElement('tr'); for (const title of ['Run', 'Status', 'Started', 'Inspect']) { const th = document.createElement('th'); th.textContent = title; header.append(th); } table.append(header);
  for (const run of runs) { const row = document.createElement('tr'); for (const value of [run.id.slice(0, 8), run.status, run.startedAt ?? run.createdAt ?? '']) { const td = document.createElement('td'); td.textContent = String(value); row.append(td); } const td = document.createElement('td'); const button = document.createElement('button'); button.textContent = 'Inspect'; td.append(button); bindFeedback(button, () => { selectedRun = run.id; $('selected').textContent = run.id; $('output').textContent = JSON.stringify(run, null, 2); }, `run-inspect-${run.id}`); row.append(td); table.append(row); } $('runs').replaceChildren(table);
  $('schedules').replaceChildren(...schedules.map(schedule => { const div = document.createElement('div'); const text = document.createElement('span'); text.textContent = `${schedule.name}: ${schedule.cronExpression} (${schedule.isEnabled ? 'enabled' : 'disabled'}) `; const button = document.createElement('button'); button.textContent = schedule.isEnabled ? 'Disable' : 'Enable'; div.append(text, button); bindFeedback(button, async () => { await call('schedule_update', { scheduleId: schedule.id, patch: { isEnabled: !schedule.isEnabled } }); await refresh(); }, `schedule-${schedule.id}`); return div; }));
}
action('connect', async () => { if (!$('token').value.trim()) throw Error('Not connected: the access key is missing. Start Siftwing from the Start Menu.'); await refresh(); connected = true; updateConnectionBar(); status('Connected to the local authenticated service.'); if (typeof restoreAnswerModel === 'function') await restoreAnswerModel(); await pollRunningJobs(); });
action('refresh', refresh);
action('register', async () => { const actor = await call('actor_create', { name: $('actorName').value, entrypoint: $('entrypoint').value }); await refresh(); $('actors').value = actor.id; status(`Registered ${actor.name}`); });
action('run', async () => { const run = await call('actor_run', { actorId: $('actors').value, input: input(), timeoutSecs: Number($('timeout').value) }); selectedRun = run.id; $('selected').textContent = run.id; $('output').textContent = JSON.stringify(run, null, 2); await refresh(); status(`Started run ${run.id}`); });
action('saveTask', async () => { await call('task_create', { name: $('taskName').value, actorId: $('actors').value, input: input(), timeoutSecs: Number($('timeout').value) }); await refresh(); status('Saved Task'); });
action('runTask', async () => { const run = await call('task_run', { taskId: $('tasks').value }); selectedRun = run.id; $('selected').textContent = run.id; await refresh(); status(`Started Task run ${run.id}`); });
action('createSchedule', async () => { await call('schedule_create', { name: $('scheduleName').value, taskId: $('tasks').value, cronExpression: $('cron').value, timezone: $('timezone').value }); await refresh(); status('Created schedule'); });
action('createWebhook', async () => { const webhook = await call('webhook_create', { actorId: $('actors').value, requestUrl: $('webhookUrl').value, eventTypes: ['ACTOR.RUN.SUCCEEDED', 'ACTOR.RUN.FAILED', 'ACTOR.RUN.ABORTED', 'ACTOR.RUN.TIMED_OUT'] }); $('webhookOutput').textContent = JSON.stringify(webhook, null, 2); status('Registered outbound webhook'); });
action('deliveries', async () => { $('webhookOutput').textContent = JSON.stringify(await call('webhook_deliveries'), null, 2); });
for (const [button, operation] of [['abort', 'run_abort'], ['dataset', 'dataset_get'], ['records', 'records_get'], ['logs', 'logs_get']]) action(button, async () => { if (!selectedRun) throw new Error('Select a run first'); const result = await call(operation, { runId: selectedRun }); $('output').textContent = JSON.stringify(result, null, 2); if (button === 'abort') { await refresh(); status(`Run ${selectedRun}: ${result.status}`); } });
action('catalog', async () => { const response = await fetch('/v1/tools', { headers: { authorization: `Bearer ${$('token').value}` } }); const result = await response.json(); if (!response.ok) throw new Error(result.error); $('catalogOutput').textContent = JSON.stringify(result, null, 2); });
function showEvidence(page) { $('evidenceOutput').textContent = JSON.stringify(page, null, 2); evidenceCursor = page.cursor; $('evidenceNext').disabled = !evidenceCursor; }
action('evidenceRead', async () => showEvidence(await call('evidence_page', { evidenceId: $('evidenceId').value, size: 2000 })));
action('evidenceNext', async () => { if (!evidenceCursor) return; const page = await call('evidence_cursor', { cursor: evidenceCursor }); showEvidence(page); });
setInterval(() => { if (connected && document.visibilityState === 'visible') refresh().catch(error => status(error.message, true)); }, 2000);

if (tokenFromFragment && typeof window !== 'undefined') window.addEventListener('load', () => $('connect').click(), { once: true });
