// Existing console action/call pattern over the shared durable browser jobs.
function browserReceipt(value) { $('browserOutput').textContent = JSON.stringify(value, null, 2); }
function browserRun() { const runId = $('browserJobs').value; if (!runId) throw new Error('Choose a browser job'); return runId; }
async function browserList(selected) {
  const rows = await call('browser_list');
  $('browserJobs').replaceChildren();
  for (const row of rows) { const option = document.createElement('option'); option.value = row.id; option.textContent = `${row.id} · ${row.status} · ${row.outcome ?? 'pending'}`; $('browserJobs').append(option); }
  if (selected && rows.some(row => row.id === selected)) $('browserJobs').value = selected;
}
action('browserCatalog', async () => browserReceipt(await call('browser_catalog')));
action('browserStart', async () => {
  const run = await call('browser_create', { url: $('browserUrl').value.trim(), timeoutMs: Number($('browserTimeout').value) * 1000, maxRequests: Number($('browserRequests').value), maxTotalBytes: Number($('browserBytes').value) });
  await browserList(run.id); browserReceipt(run);
});
action('browserRefresh', async () => { await browserList($('browserJobs').value); browserReceipt(await call('browser_list')); });
action('browserInspect', async () => { const runId = browserRun(), run = await call('browser_get', { runId }); browserReceipt(run.status === 'RUNNING' ? run : { run, result: await call('browser_result', { runId }) }); });
action('browserCancel', async () => { const runId = browserRun(); browserReceipt(await call('browser_cancel', { runId })); await browserList(runId); });
