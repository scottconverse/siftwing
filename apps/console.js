// Console uses the same operations as HTTP, CLI and MCP. Actor/run/storage concepts
// follow Crawlee Cloud console flows; native service needs this smaller adapter UI.
const $ = id => document.getElementById(id);
// A Start Menu shortcut may provide a one-use local token in the fragment.
// Remove it before any request or ordinary browser navigation can retain the URL.
if (typeof location !== 'undefined' && location.hash.startsWith('#token=')) {
  try {$('token').value = decodeURIComponent(location.hash.slice(7));} catch {$('token').value='';}
  history.replaceState(null, '', location.pathname + location.search);
}
let selectedRun;
let connected = false;
let evidenceCursor;
async function call(name, args = {}) {
  const response = await fetch(`/v1/tools/${name}`, { method: 'POST', headers: { authorization: `Bearer ${$('token').value}`, 'content-type': 'application/json' }, body: JSON.stringify(args) });
  const body = await response.json(); if (!response.ok) throw new Error(body.error ?? `HTTP ${response.status}`); return body.data;
}
function status(message, error = false) { $('status').textContent = message; $('status').className = error ? 'error' : ''; }
const feedbackStates = new Map();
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
      state.result = 'Done';
    } catch (error) {
      state.failed = true;
      state.result = error?.message || 'Something went wrong';
      status(state.result, true);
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
action('connect', async () => { await refresh(); connected = true; status('Connected to the local authenticated service.'); });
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
