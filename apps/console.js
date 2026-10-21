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
function updateConnectionBar(reason = '') { if ($('m7Connection')) $('m7Connection').textContent = connected ? 'Connected' : `Not connected${reason ? `: ${reason}` : ''}`; if (typeof document !== 'undefined' && document.body?.dataset) document.body.dataset.connected = connected ? 'yes' : 'no'; }
// Plain words for job states and times. Raw codes and IDs stay in Details.
function plainStatus(status, outcome) {
  const s = String(status || '').toUpperCase(), o = String(outcome || '').toUpperCase();
  if (s === 'SUCCEEDED') return o === 'PARTIAL' ? { label: 'Done, with gaps', tone: 'attention' } : o === 'FAILED' ? { label: 'Needs attention', tone: 'attention' } : { label: 'Done', tone: 'done' };
  if (s === 'RUNNING') return { label: 'Working', tone: 'working' };
  if (['READY', 'QUEUED', 'PENDING'].includes(s)) return { label: 'Waiting', tone: 'waiting' };
  if (s === 'PAUSED') return { label: 'Paused', tone: 'waiting' };
  if (s === 'CANCELLED' || s === 'ABORTED') return { label: 'Cancelled', tone: 'waiting' };
  if (['FAILED', 'TIMED-OUT', 'TIMED_OUT'].includes(s)) return { label: s.startsWith('TIMED') ? 'Failed: took too long' : 'Failed', tone: 'failed' };
  return { label: s ? s.charAt(0) + s.slice(1).toLowerCase() : 'Unknown', tone: 'waiting' };
}
function statusChip(status, outcome) { const chip = document.createElement('span'); const plain = plainStatus(status, outcome); chip.className = `chip ${plain.tone}`; chip.textContent = plain.label; return chip; }
function friendlyTime(iso) {
  const when = new Date(iso); if (!iso || Number.isNaN(when.getTime())) return '';
  const time = when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }), today = new Date(), yesterday = new Date(today.getTime() - 86400000);
  if (when.toDateString() === today.toDateString()) return `Today ${time}`;
  if (when.toDateString() === yesterday.toDateString()) return `Yesterday ${time}`;
  return `${when.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
}
function shortText(text, max = 90) { const value = String(text ?? '').replace(/\s+/g, ' ').trim(); return value.length > max ? `${value.slice(0, max - 1)}…` : value; }
function fileName(url) { try { return decodeURIComponent(new URL(url).pathname.split('/').filter(Boolean).pop() || url); } catch { return String(url || ''); } }
function cronPlain(expression) {
  const parts = String(expression || '').trim().split(/\s+/);
  if (parts.length !== 5) return 'Custom repeat';
  const [minute, hour, day, month, weekday] = parts, rest = day === '*' && month === '*' && weekday === '*';
  if (rest && /^\*\/\d+$/.test(minute) && hour === '*') return `Every ${minute.slice(2)} minutes`;
  if (rest && minute === '*' && hour === '*') return 'Every minute';
  if (rest && /^\d+$/.test(minute) && hour === '*') return `Every hour at ${minute.padStart(2, '0')} minutes past`;
  if (rest && /^\d+$/.test(minute) && /^\d+$/.test(hour)) return `Every day at ${hour.padStart(2, '0')}:${minute.padStart(2, '0')}`;
  return `Custom repeat (${expression})`;
}
const runningKinds = [
  ['research_list', 'research', 'sources'],
  ['document_list', 'PDF', 'pdf'],
  ['synthesis_list', 'answer', 'draft'],
  ['ask_list', 'question', 'question'],
  ['browser_list', 'page render', 'browser']
];
let runningJobs = [], runningPollBusy = false;
function plainStage(value, progress = {}) {
  const stage = String(value || 'starting').toLowerCase();
  const of = progress?.page && progress?.totalPages ? ` ${progress.page} of ${progress.totalPages}` : '';
  const known = { 'import-numpy': 'Starting the PDF reader', 'import-pdf': 'Starting the PDF reader', 'parse-pdf': 'Opening the PDF', 'classified': `Checking page${of}`, 'import-docling': 'Loading the page reader', 'convert-docling': 'Reading the pages', 'extracted': `Read page${of}`, 'memory-pressure': 'Waiting for free memory', 'finished': 'Finishing', 'ready': 'Waiting', 'running': 'Working', 'queued': 'Waiting', 'search': 'Finding sources', 'research': 'Finding sources', 'documents': 'Reading PDFs', 'support': 'Checking quotes', 'synthesis': 'Writing answer', 'browser': 'Rendering the page', 'ocr': `Reading page image${of}`, 'succeeded': 'Finished', 'failed': 'Stopped', 'timed-out': 'Stopped: took too long', 'aborted': 'Stopped', 'cancelled': 'Cancelled', 'interrupted': 'Stopped: Siftwing restarted' };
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
  const links = runningJobs.map(job => { const link = document.createElement('a'); link.href = `#open/${job.target}/${encodeURIComponent(job.id)}`; link.textContent = `${job.name} · ${plainStage(job.stage, job.progress)} · ${elapsedClock(job.started)}`; return link; });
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
  const state = status === 'SUCCEEDED' ? 'Done' : ['FAILED', 'TIMED-OUT', 'ABORTED'].includes(status) ? 'Failed' : status === 'CANCELLED' ? 'Cancelled' : status === 'RUNNING' ? 'Working' : 'Waiting';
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
  const header = document.createElement('tr'); for (const title of ['Run', 'Status', 'Started', '']) { const th = document.createElement('th'); th.textContent = title; header.append(th); } table.append(header);
  for (const run of runs) { const row = document.createElement('tr'); for (const value of [run.id.slice(0, 8), plainStatus(run.status, run.outcome).label, friendlyTime(run.startedAt ?? run.createdAt)]) { const td = document.createElement('td'); td.textContent = String(value); row.append(td); } const td = document.createElement('td'); const button = document.createElement('button'); button.textContent = 'Choose'; td.append(button); bindFeedback(button, () => { selectedRun = run.id; $('selected').textContent = run.id; $('output').textContent = JSON.stringify(run, null, 2); }, `run-inspect-${run.id}`); row.append(td); table.append(row); } $('runs').replaceChildren(table);
  $('schedules').replaceChildren(...schedules.map(schedule => { const div = document.createElement('div'); const text = document.createElement('span'); text.textContent = `${schedule.name}: ${cronPlain(schedule.cronExpression)} · ${schedule.timezone || 'UTC'} (${schedule.isEnabled ? 'on' : 'off'}) `; const button = document.createElement('button'); button.textContent = schedule.isEnabled ? 'Turn off' : 'Turn on'; div.append(text, button); bindFeedback(button, async () => { await call('schedule_update', { scheduleId: schedule.id, patch: { isEnabled: !schedule.isEnabled } }); await refresh(); }, `schedule-${schedule.id}`); return div; }));
}
action('connect', async () => { if (!$('token').value.trim()) throw Error('Not connected: the access key is missing. Start Siftwing from the Start Menu.'); await refresh(); connected = true; updateConnectionBar(); status('Connected to the local authenticated service.'); if (typeof refreshModelConnections === 'function') await refreshModelConnections().catch(() => {}); if (typeof restoreAnswerModel === 'function') showAnswerModel(await restoreAnswerModel()); await pollRunningJobs(); if ($('historyList')) { loadHistory().catch(() => {}); if (!location.hash && currentView() === 'settings') showPlace('ask'); } });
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

// ---- Page layout: five places (Ask, History, Library, Tools, Settings). ----
// Every control keeps its id; the router only shows one place at a time.
const effortPresets = {
  quick: { askSearches: 2, askFetches: 4, askDocuments: 1, askPages: 2, askTokens: 600, askDeadline: 120, askResearchDeadline: 40, askDocumentDeadline: 60, askSynthesisDeadline: 45 },
  normal: { askSearches: 4, askFetches: 8, askDocuments: 2, askPages: 3, askTokens: 1800, askDeadline: 180, askResearchDeadline: 60, askDocumentDeadline: 90, askSynthesisDeadline: 45 },
  thorough: { askSearches: 8, askFetches: 16, askDocuments: 4, askPages: 10, askTokens: 1800, askDeadline: 300, askResearchDeadline: 120, askDocumentDeadline: 150, askSynthesisDeadline: 45 }
};
function effortNoteText(name) {
  const p = effortPresets[name]; if (!p) return 'Custom limits. See Advanced limits.';
  return `${name[0].toUpperCase()}${name.slice(1)}: up to ${p.askSearches} searches, ${p.askFetches} pages opened, ${p.askDocuments} PDF${p.askDocuments === 1 ? '' : 's'} of ${p.askPages} pages each, ${Math.round(p.askDeadline / 60)} minutes at most.`;
}
function currentEffort() { return document.querySelector('input[name="effort"]:checked')?.value; }
let askDocumentDeadlineEdited = false;
let askTokensEdited = false;
function reasoningAnswerRoute(route) { return route?.family === 'ollama' && route.modelId === 'deepseek-v4.1-flash:1017-cloud'; }
function syncAskDocumentDeadline() {
  const name=currentEffort(),preset=effortPresets[name];
  if(preset&&!askDocumentDeadlineEdited)$('askDocumentDeadline').value=$('askSourceMode').value==='collection'&&name==='normal'?120:preset.askDocumentDeadline;
}
function applyEffort(name) { const preset = effortPresets[name]; if (!preset) return; askDocumentDeadlineEdited=false; askTokensEdited=false; for (const [id, value] of Object.entries(preset)) $(id).value = id === 'askTokens' && typeof modelFrozenRoute !== 'undefined' && reasoningAnswerRoute(modelFrozenRoute) ? '' : value; syncAskDocumentDeadline(); $('effortNote').textContent = effortNoteText(name); mirrorResearchFields(); }
// "Only collect sources" runs the research job; its fields follow the Ask fields.
function mirrorResearchFields() {
  for (const [from, to] of [['askQuestion', 'researchQuestion'], ['askRequirements', 'researchRequirements'], ['askSeeds', 'researchSeeds'], ['askBrowserUrls', 'researchBrowserUrls'], ['askBrowserRequests', 'researchBrowserRequests'], ['askBrowserBytes', 'researchBrowserBytes'], ['askBrowserResponseBytes', 'researchBrowserResponseBytes'], ['askBrowserDeadline', 'researchBrowserDeadline'], ['askDownloadBytes', 'researchDownloadBytes'], ['askSearches', 'researchSearches'], ['askFetches', 'researchFetches'], ['askResearchDeadline', 'researchDeadline']]) $(to).value = $(from).value;
}
function showAnswerModel(route) {
  const name = route ? (typeof answerModelName === 'function' ? answerModelName(route) : route.modelId) : 'None chosen yet';
  for (const id of ['answerModelName', 'answerModelInUse']) if ($(id)) $(id).textContent = name;
  if (!askTokensEdited && $('askTokens')) $('askTokens').value = reasoningAnswerRoute(route) ? '' : effortPresets[document.querySelector?.('input[name="effort"]:checked')?.value]?.askTokens ?? 1800;
}
$('askTokens')?.addEventListener('input', () => { askTokensEdited = true; });
const historyKinds = {
  question: { list: 'ask_list', label: 'Question', title: run => run.question || run.input?.question || 'Question' },
  sources: { list: 'research_list', label: 'Sources only', title: run => run.question || run.input?.question || 'Collected sources' },
  pdf: { list: 'document_list', label: 'Read a PDF', title: run => fileName(run.sourceUrl || run.input?.url) || 'PDF' },
  draft: { list: 'synthesis_list', label: 'Cited answer', title: run => run.question ? `Answer: ${run.question}` : 'Cited answer' },
  browser: { list: 'browser_list', label: 'Browser page', title: run => run.sourceUrl || run.input?.url || 'Browser page' },
  actor: { list: 'runs_list', label: 'Actor run', title: run => run.actorName || `Actor run ${run.id.slice(0, 8)}` }
};
let historyRows = [], historyBusy = false;
async function loadHistory() {
  if (historyBusy) return; historyBusy = true;
  try {
    const kinds = Object.entries(historyKinds), replies = await Promise.allSettled(kinds.map(([, kind]) => call(kind.list)));
    const questions = new Map(); const research = replies[1].status === 'fulfilled' ? replies[1].value : [];
    for (const run of research) questions.set(run.id, run.question || run.input?.question);
    const rows = [], seen = new Set(), parts = new Set();
    // A question's own steps (sources, PDF reads, answer) open from the question, so History lists them only when that kind is picked.
    const asked = replies[0].status === 'fulfilled' && Array.isArray(replies[0].value) ? replies[0].value : [];
    for (const run of asked) for (const id of [run.researchRunId, run.synthesisRunId, ...(run.documentRunIds || [])]) if (id) parts.add(id);
    replies.forEach((reply, index) => {
      if (reply.status !== 'fulfilled' || !Array.isArray(reply.value)) return;
      const [key, kind] = kinds[index];
      for (const run of reply.value) {
        // The run list repeats every job; an Actor run row is shown only for a job no other list has.
        if (seen.has(run.id)) continue; seen.add(run.id);
        const named = key === 'draft' ? { ...run, question: questions.get(run.researchRunId || run.input?.researchRunId) } : run;
        rows.push({ key, kind: kind.label, id: run.id, title: kind.title(named), when: run.createdAt || run.startedAt, status: run.status, outcome: run.outcome, part: parts.has(run.id) });
      }
    });
    historyRows = rows.sort((a, b) => String(b.when || '').localeCompare(String(a.when || '')));
    renderHistory(); renderRecent();
  } finally { historyBusy = false; }
}
function historyRow(row) {
  const div = document.createElement('div'); div.className = 'list-row';
  const link = document.createElement('a'); link.className = 'title'; link.href = `#open/${row.key}/${encodeURIComponent(row.id)}`; link.textContent = shortText(row.title, 110);
  const meta = document.createElement('span'); meta.className = 'meta'; meta.textContent = `${row.kind} · ${friendlyTime(row.when)}`;
  const ids = document.createElement('span'); ids.className = 'ids'; ids.textContent = row.id;
  div.append(link, meta, statusChip(row.status, row.outcome), ids); return div;
}
function renderHistory() {
  const target = $('historyList'); if (!target) return;
  const text = $('historySearch').value.trim().toLowerCase(), kind = $('historyKind').value;
  const shown = historyRows.filter(row => (kind ? row.key === kind : !row.part) && (!text || `${row.title} ${row.kind} ${row.id}`.toLowerCase().includes(text)));
  target.classList.toggle('show-ids', $('historyIds').checked);
  if (!shown.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = historyRows.length ? 'Nothing matches.' : 'Nothing yet. Ask a question to start.'; target.replaceChildren(p); }
  else target.replaceChildren(...shown.slice(0, 200).map(historyRow));
  const listed = kind ? historyRows.length : historyRows.filter(row => !row.part).length;
  $('historyCount').textContent = `Showing ${Math.min(shown.length, 200)} of ${listed} items.`;
}
function renderRecent() {
  const target = $('recentList'); if (!target) return;
  const rows = historyRows.filter(row => !row.part && (row.key === 'question' || row.key === 'sources')).slice(0, 4);
  if (!rows.length) { const p = document.createElement('p'); p.className = 'hint'; p.textContent = 'No questions yet.'; target.replaceChildren(p); return; }
  target.replaceChildren(...rows.map(historyRow));
}
// Open one saved job in its own place.
async function openJob(kind, id) {
  if (kind === 'question') { await refreshAskWorkflow(); $('askJobs').value = id; await inspectAskWorkflow(); }
  else if (kind === 'sources' || kind === 'research') { researchSelected = id; await refreshResearch(); }
  else if (kind === 'pdf') { await refreshDocumentWorkflow(); $('documentJobs').value = id; await inspectDocumentWorkflow(); }
  else if (kind === 'draft' || kind === 'answer') { await refreshSynthesisWorkflow(); $('synthesisJobs').value = id; $('synthesisInspect').click(); }
  else if (kind === 'browser') { await browserList(id); $('browserInspect').click(); }
  else if (kind === 'actor') { selectedRun = id; $('selected').textContent = id; const run = (await call('runs_list')).find(item => item.id === id); $('output').textContent = JSON.stringify(run ?? { id }, null, 2); }
}
const openPlaces = { question: 'answer', sources: 'sources', research: 'sources', pdf: 'tools/pdf', draft: 'tools/draft', answer: 'tools/draft', browser: 'tools/browser', actor: 'tools/runs' };
function currentView() { return document.querySelector('.view:not([hidden])')?.dataset.view; }
function showPlace(place, target) {
  const [view, sub] = place.split('/');
  for (const section of document.querySelectorAll('.view')) section.hidden = section.dataset.view !== view;
  const section = document.querySelector(`.view[data-view="${view}"]`), panels = [...(section?.querySelectorAll('[data-tool]') ?? [])];
  if (panels.length) { const chosen = panels.some(panel => panel.dataset.tool === sub) ? sub : panels[0].dataset.tool; for (const panel of panels) panel.hidden = panel.dataset.tool !== chosen; for (const link of section.querySelectorAll('.subnav a')) { if (link.dataset.sub === chosen) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); } }
  const navView = ['answer', 'sources'].includes(view) ? 'ask' : view;
  for (const link of document.querySelectorAll('nav.main-nav a')) { if (link.dataset.nav === navView) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); }
  if (!navWide.matches) $('navWrap').open = false;
  if (target) { for (let box = target.closest?.('details'); box; box = box.parentElement?.closest('details')) box.open = true; target.scrollIntoView({ block: 'center' }); } else { window.scrollTo(0, 0); }
  if (view === 'history' && connected) loadHistory().catch(error => status(error.message, true));
}
function route() {
  const hash = decodeURIComponent(location.hash.slice(1));
  if (hash.startsWith('open/')) {
    const [, kind, ...rest] = hash.split('/'), id = rest.join('/'), place = openPlaces[kind] ?? 'history';
    history.replaceState(null, '', `#${place}`); showPlace(place);
    if (id) openJob(kind, id).catch(error => status(plainError(error), true));
    return;
  }
  const view = hash.split('/')[0];
  if (view && document.querySelector(`.view[data-view="${view}"]`)) { showPlace(hash); return; }
  // A link to one control (for example #modelFamily) opens the place that holds it.
  const element = hash && $(hash);
  if (element?.closest?.('.view')) { const section = element.closest('.view'), panel = element.closest('[data-tool]'); showPlace(`${section.dataset.view}${panel ? `/${panel.dataset.tool}` : ''}`, element); return; }
  showPlace(connected || tokenFromFragment ? 'ask' : 'settings/connection');
}
// Light or dark look. 'auto' follows Windows; the choice is kept in this browser only.
const themeKey = 'siftwing.theme', themeNotes = { auto: 'Siftwing follows your Windows setting.', light: 'Siftwing always uses the light look.', dark: 'Siftwing always uses the dark look.' };
function savedTheme() { try { const value = localStorage.getItem(themeKey); return themeNotes[value] ? value : 'auto'; } catch { return 'auto'; } }
function applyTheme(value) {
  if (!themeNotes[value]) value = 'auto';
  if (value === 'auto') document.documentElement.removeAttribute('data-theme'); else document.documentElement.setAttribute('data-theme', value);
  try { if (value === 'auto') localStorage.removeItem(themeKey); else localStorage.setItem(themeKey, value); } catch {}
  for (const radio of document.querySelectorAll('input[name="theme"]')) radio.checked = radio.value === value;
  if ($('themeNote')) $('themeNote').textContent = themeNotes[value];
}
let navWide = { matches: true };
if (typeof window !== 'undefined' && typeof document.querySelectorAll === 'function' && $('navWrap')) {
  applyTheme(savedTheme());
  for (const radio of document.querySelectorAll('input[name="theme"]')) radio.addEventListener('change', () => applyTheme(radio.value));
  navWide = window.matchMedia('(min-width: 761px)');
  const syncNav = () => { $('navWrap').open = navWide.matches; }; syncNav(); navWide.addEventListener('change', syncNav);
  window.addEventListener('hashchange', route); route();
  for (const radio of document.querySelectorAll('input[name="effort"]')) radio.addEventListener('change', () => applyEffort(radio.value));
  applyEffort(currentEffort() || 'normal');
  $('h-ask').closest('.view').addEventListener('input', event => { if(event.target.id==='askDocumentDeadline')askDocumentDeadlineEdited=true; if (event.target.id?.startsWith('ask') && event.target.type === 'number' && effortPresets[currentEffort()]?.[event.target.id] !== undefined && String(effortPresets[currentEffort()][event.target.id]) !== event.target.value) $('effortNote').textContent = 'Custom limits. See Advanced limits.'; mirrorResearchFields(); });
  $('onlySources').addEventListener('change', () => { const only = $('onlySources').checked; $('askStart').hidden = only; $('researchStart').hidden = !only; });
  for (const id of ['historySearch', 'historyKind', 'historyIds']) $(id).addEventListener(id === 'historySearch' ? 'input' : 'change', renderHistory);
  $('cron').addEventListener('input', () => { $('cronPlain').textContent = cronPlain($('cron').value); }); $('cronPlain').textContent = cronPlain($('cron').value);
  setInterval(() => { if (connected && document.visibilityState === 'visible' && ['history', 'ask'].includes(currentView())) loadHistory().catch(() => {}); }, 5000);
}

if (tokenFromFragment && typeof window !== 'undefined') window.addEventListener('load', () => $('connect').click(), { once: true });
