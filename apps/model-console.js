// Reuses console.js call/action and DOM-only research-console patterns over the
// existing Wagalo/Wigolo-backed shared broker. No model-name capability guesses.
let modelCatalog = null;
let modelFrozenRoute = null;
let modelInventoryVersion = 0;
let modelSelectionRevision = 0;
const providerDefaultEffort = '__provider_default__';
function modelState(text, error = false) { $('modelStatus').textContent = text; $('modelStatus').className = error ? 'error' : ''; }
function modelDisabled(id, disabled) { $(id).dataset.stateDisabled = String(disabled); $(id).disabled = disabled; }
function modelOption(value, text) { const option = document.createElement('option'); option.value = value; option.textContent = text; return option; }
function clearModelRoute() { modelSelectionRevision++; modelFrozenRoute = null; modelDisabled('modelGenerate', true); }
function selectedModel() { return modelCatalog?.models?.find(model => model.id === $('modelChoices').value); }
function selectedModelInstance() { return selectedModel()?.instances?.find(instance => instance.id === $('modelInstances').value); }
function modelAction(id, fn) {
  action(id, async () => { if (!connected) throw new Error('Connect to the local Siftwing service first'); try { await fn(); } catch (error) { modelState(error.message, true); throw error; } });
}
function validateModelSelection() {
  const model = selectedModel(), instance = selectedModelInstance();
  const ready = model?.generation === true && model.loaded !== false && !!instance && Number.isFinite(instance.contextLength) && instance.contextLength > 0;
  modelDisabled('modelFreeze', !ready);
  if (!model) modelState('Refresh inventory and choose a generation model.');
  else if (model.generation !== true) modelState('Text generation capability is unknown or unsupported; this model cannot be frozen.');
  else if (model.loaded === false || !model.instances?.length) modelState('Downloaded, not resident. Load explicitly in the provider first, then refresh inventory.');
  else if (!ready) modelState('Actual loaded context is unknown; this instance cannot be frozen.');
  else modelState(`Selected ${model.id} · instance ${instance.id} · actual loaded context ${instance.contextLength}. Freeze explicitly to retain this route. Residency checks are preflight only.`);
  return ready;
}
function selectModel() {
  clearModelRoute();
  const model = selectedModel();
  $('modelInstances').replaceChildren(...(model?.instances ?? []).map(instance => modelOption(instance.id, `${instance.id} · actual loaded context ${instance.contextLength ?? 'unknown'}`)));
  const advertised = model?.effort?.values;
  const values = Array.isArray(advertised) && advertised.every(value => typeof value === 'string' || typeof value === 'boolean') ? advertised : [];
  $('modelEffort').replaceChildren(modelOption(providerDefaultEffort, 'Provider default — no effort override'), ...values.map(value => modelOption(JSON.stringify(value), `${JSON.stringify(value)} · native ${model.effort.parameter}`)));
  $('modelEffort').disabled = !values.length;
  $('modelEffortNote').textContent = values.length ? `Native parameter ${model.effort.parameter}; advertised default ${JSON.stringify(model.effort.default)}. Only exact advertised values are selectable.` : 'Reasoning effort capability is unknown or not advertised. No effort override will be sent.';
  validateModelSelection();
}
async function refreshModelInventory() {
  const connectionId = $('modelConnections').value;
  clearModelRoute(); const version = ++modelInventoryVersion;
  modelCatalog = null; modelDisabled('modelFreeze', true);
  $('modelChoices').replaceChildren(); $('modelInstances').replaceChildren();
  if (!connectionId) throw new Error('Choose a registered model connection first');
  modelState('Reading native model inventory; no model loading…');
  try {
    const catalog = await call('model_inventory', { connectionId });
    if (version !== modelInventoryVersion || $('modelConnections').value !== connectionId) return;
    if (!Array.isArray(catalog.models)) throw new Error('Native inventory is missing its model list');
    modelCatalog = catalog;
    $('modelChoices').replaceChildren(...catalog.models.map(model => modelOption(model.id, `${model.label || model.id} · ${model.id} · ${model.instances?.length ? 'resident' : 'downloaded only'} · text generation ${model.generation === true ? 'supported' : model.generation === false ? 'unsupported' : 'unknown'}`)));
    const residentCount = catalog.models.reduce((count, model) => count + (model.instances?.length ?? 0), 0);
    $('modelInventorySummary').textContent = `Downloaded models: ${catalog.models.length} · resident instances: ${residentCount} · checked ${catalog.checkedAt || 'unknown'}. Residency guarantee: ${catalog.residencyGuarantee || 'unknown'}.`;
    $('modelInventoryReceipt').textContent = JSON.stringify(catalog, null, 2);
    if (!catalog.models.length) { modelState('No downloaded models reported. Load/download explicitly in the provider first.'); return; }
    selectModel();
  } catch (error) { if (version !== modelInventoryVersion) return; modelState(`Inventory failed: ${error.message}`, true); throw error; }
}
async function refreshModelConnections() {
  const prior = $('modelConnections').value;
  const connections = await call('model_connections_list');
  $('modelConnections').replaceChildren(modelOption('', 'Choose an explicit connection'), ...connections.map(connection => modelOption(connection.id, `${connection.label} · ${connection.family} · ${connection.endpoint}`)));
  if (connections.some(connection => connection.id === prior)) $('modelConnections').value = prior;
  clearModelRoute(); modelCatalog = null; modelDisabled('modelFreeze', true);
  modelState(connections.length ? 'Choose a connection, then refresh its inventory explicitly.' : 'No registered connections. Add a provider origin below.');
}
modelAction('modelRegister', async () => {
  const args = { family: $('modelFamily').value, endpoint: $('modelEndpoint').value.trim(), label: $('modelLabel').value.trim() };
  const secretRef = $('modelSecretRef').value.trim();
  if (secretRef && !/^[A-Za-z0-9_]{1,100}$/.test(secretRef)) throw new Error('Secret reference must be an environment variable name, not a token');
  if (secretRef) args.secretRef = secretRef;
  const connection = await call('model_connection_create', args);
  await refreshModelConnections(); $('modelConnections').value = connection.id;
  modelState('Registered connection. Refresh inventory explicitly; no provider was probed or model loaded.');
});
modelAction('modelConnectionsRefresh', refreshModelConnections);
modelAction('modelInventoryRefresh', refreshModelInventory);
$('modelConnections').addEventListener('change', () => { modelInventoryVersion++; modelCatalog = null; clearModelRoute(); modelDisabled('modelFreeze', true); $('modelChoices').replaceChildren(); $('modelInstances').replaceChildren(); modelState('Connection changed. Refresh inventory explicitly.'); });
$('modelChoices').addEventListener('change', selectModel);
$('modelInstances').addEventListener('change', () => { clearModelRoute(); validateModelSelection(); });
$('modelEffort').addEventListener('change', clearModelRoute);
modelAction('modelFreeze', async () => {
  clearModelRoute();
  if (!validateModelSelection()) throw new Error('Choose a resident generation instance with known actual context');
  const model = selectedModel(), instance = selectedModelInstance();
  const revision = modelSelectionRevision;
  const args = { connectionId: $('modelConnections').value, modelId: model.id, instanceId: instance.id, requireResidency: 'preflight-only' };
  if ($('modelEffort').value !== providerDefaultEffort) {
    const effort = JSON.parse($('modelEffort').value);
    if (!model.effort?.values?.includes(effort)) throw new Error('Selected reasoning value is not advertised by this model');
    args.effort = effort;
  }
  const route = await call('model_route_create', args);
  $('modelRouteId').value = route.id; $('modelRouteReceipt').textContent = JSON.stringify(route, null, 2);
  if (revision !== modelSelectionRevision) { modelState('Retained route created, but selection changed. Freeze the current selection again before generating.'); return; }
  if (!route.id || route.modelId !== model.id || route.instanceId !== instance.id || route.contextLength !== instance.contextLength) throw new Error('Native instance or context changed during freeze. Refresh inventory and freeze again.');
  modelFrozenRoute = route;
  modelDisabled('modelGenerate', false); modelState(`Frozen route ${route.id} · ${route.modelId} · ${route.instanceId} · context ${route.contextLength}. Fresh provider preflight occurs on invocation; atomic residency is unavailable.`);
});
modelAction('modelRouteRead', async () => { clearModelRoute(); const routeId = $('modelRouteId').value.trim(); if (!routeId) throw new Error('Enter a retained route ID'); $('modelRouteReceipt').textContent = JSON.stringify(await call('model_route_get', { routeId }), null, 2); modelState('Retained route inspected. Freeze a current selection before generating from this panel.'); });
modelAction('modelGenerate', async () => {
  if (!modelFrozenRoute) throw new Error('Freeze a current resident route first');
  const maxTokens = Number($('modelMaxTokens').value);
  const prompt = $('modelPrompt').value.trim();
  if (!prompt || prompt.length > 2000 || !Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 256) throw new Error('Enter a prompt of at most 2000 characters and a token limit from 1 to 256');
  modelState(`Generating only through frozen route ${modelFrozenRoute.id}…`);
  const output = await call('model_generate', { routeId: modelFrozenRoute.id, prompt, maxTokens, timeoutMs: 30000 });
  $('modelText').textContent = output.text; $('modelInvocationReceipt').textContent = JSON.stringify(output.receipt, null, 2);
  const actual = output.receipt?.actual ?? {};
  modelState(`${output.receipt?.status || 'Completed'} · actual model ${actual.modelId ?? 'unknown'} · actual instance ${actual.instanceId ?? 'unknown'} · actual context ${actual.contextLength ?? 'unknown'} · actual effort ${actual.effort ?? 'unknown'}. Inspect requested and actual values in the receipt.`);
});
modelAction('modelReceiptsRefresh', async () => { $('modelInvocationReceipt').textContent = JSON.stringify(await call('model_receipts_list'), null, 2); modelState('Retained invocation receipts inspected; no provider call performed.'); });
modelDisabled('modelFreeze', true); modelDisabled('modelGenerate', true);
