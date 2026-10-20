// Reuses console.js call/action and DOM-only research-console patterns over the
// existing Wagalo/Wigolo-backed shared broker. No model-name capability guesses.
let modelCatalog = null;
let modelFrozenRoute = null;
let modelInventoryVersion = 0;
let modelSelectionRevision = 0;
const providerDefaultEffort = '__provider_default__';
const hostedModelOrigins = { openai: 'https://api.openai.com', anthropic: 'https://api.anthropic.com', gemini: 'https://generativelanguage.googleapis.com' };
function gatewayModelCatalog() { return modelCatalog?.kind === 'gateway'; }
function hostedModelCatalog() { return modelCatalog?.kind === 'hosted' || gatewayModelCatalog(); }
function cliModelCatalog() { return modelCatalog?.kind === 'subscription-cli'; }
function cliModelFamily(family) { return ['claude-cli', 'codex-cli', 'gemini-cli'].includes(family); }
function cliManualReady() { return cliModelCatalog() && modelCatalog.readiness?.executableFound === true && modelCatalog.readiness?.status === 'RUNTIME_QUALIFICATION_REQUIRED'; }
function cliExactModel() { const id = $('modelExactId').value.trim(); return id && id.length <= 200 && !/\s/.test(id) && !['opus', 'sonnet', 'haiku', 'fable', 'default'].includes(id.toLowerCase()) ? id : null; }
function hostedCatalogReady() { return hostedModelCatalog() && modelCatalog.source === (gatewayModelCatalog() ? 'gateway-model-catalog' : 'native-model-catalog') && modelCatalog.readiness?.status === 'CATALOG_AVAILABLE'; }
function hostedReadinessText() { return `${modelCatalog?.readiness?.status ?? 'CATALOG_UNAVAILABLE'}: ${modelCatalog?.readiness?.error?.message ?? 'Refresh the native catalog with the configured server credential.'}`; }
function modelState(text, error = false) { $('modelStatus').textContent = text; $('modelStatus').className = error ? 'error' : ''; }
function modelDisabled(id, disabled) { $(id).dataset.stateDisabled = String(disabled); $(id).disabled = disabled; }
function modelOption(value, text) { const option = document.createElement('option'); option.value = value; option.textContent = text; return option; }
function clearModelRoute() { modelSelectionRevision++; modelFrozenRoute = null; modelDisabled('modelGenerate', true); }
// The last frozen route is the saved answer model. Only its id is kept in this
// browser; the route itself is re-read from the service after each connect.
const answerModelKey = 'siftwing.answerRouteId';
// Only this route is end-to-end answer-qualified in this build (same predicate
// as packages/synthesis/m4.ts). Everything else is labelled, retained and callable.
const qualifiedAnswerFamily = 'openai-compatible';
const qualifiedAnswerEndpoint = 'http://127.0.0.1:8317';
const qualifiedAnswerModelId = 'codex-oauth-gpt-6.1-sol';
function qualifiedAnswerRoute(route) { return !!route && route.family === qualifiedAnswerFamily && route.endpoint === qualifiedAnswerEndpoint && route.modelId === qualifiedAnswerModelId; }
function answerRouteQualificationText(route) { return qualifiedAnswerRoute(route) ? 'Qualified end-to-end answer route.' : 'UNQUALIFIED for end-to-end answers in this build (experimental; not the qualified answer route).'; }
function saveAnswerModel(route) {
  try { localStorage.setItem(answerModelKey, route.id); } catch {}
  if (typeof showAnswerModel === 'function') showAnswerModel(route);
  if (!qualifiedAnswerRoute(route)) modelState(`Saved selection is UNQUALIFIED for end-to-end answers (experimental): ${answerModelName(route)}. Only family ${qualifiedAnswerFamily}, endpoint ${qualifiedAnswerEndpoint}, model ${qualifiedAnswerModelId} is qualified.`, true);
}
function answerModelName(route = modelFrozenRoute) { if (!route) return 'the chosen model'; const name = `${route.label || route.modelId || 'the chosen model'}${route.label && route.modelId && route.label !== route.modelId ? ` (${route.modelId})` : ''}`; return qualifiedAnswerRoute(route) ? name : `${name} — UNQUALIFIED for answers (experimental)`; }
async function restoreAnswerModel() {
  if (modelFrozenRoute) return modelFrozenRoute;
  let routeId = null; try { routeId = localStorage.getItem(answerModelKey); } catch {}
  if (!routeId) return null;
  try { const route = await call('model_route_get', { routeId }); if (route?.id === routeId && !modelFrozenRoute) { modelFrozenRoute = route; modelDisabled('modelGenerate', false); if (typeof showAnswerModel === 'function') showAnswerModel(route); const qualified = qualifiedAnswerRoute(route); modelState(qualified ? `${answerModelName(route)} · qualified end-to-end answer route.` : `${answerModelName(route)} · ${answerRouteQualificationText(route)} This selection is retained, not changed. Only family ${qualifiedAnswerFamily}, endpoint ${qualifiedAnswerEndpoint}, model ${qualifiedAnswerModelId} is qualified.`, !qualified); } }
  catch { try { localStorage.removeItem(answerModelKey); } catch {} }
  return modelFrozenRoute;
}
function selectedModel() { return modelCatalog?.models?.find(model => model.id === $('modelChoices').value); }
function selectedModelInstance() { return selectedModel()?.instances?.find(instance => instance.id === $('modelInstances').value); }
function modelAction(id, fn) {
  action(id, async () => { if (!connected) throw new Error('Connect to the local Siftwing service first'); try { await fn(); } catch (error) { modelState(error.message, true); throw error; } });
}
function validateModelSelection() {
  const model = selectedModel(), instance = selectedModelInstance();
  if (cliModelCatalog()) {
    const ready = cliManualReady() && !!cliExactModel();
    modelDisabled('modelFreeze', !ready);
    if (!cliManualReady()) modelState(`Subscription CLI gate: ${modelCatalog.readiness?.status ?? 'READINESS_UNKNOWN'}. This provider cannot freeze or generate.`, true);
    else modelState(`Subscription executable exists; this invocation's authentication and generation are unverified. ${ready ? `Manual exact model ${cliExactModel()}` : 'Enter an exact model ID; rolling aliases are unavailable'}. Native empty tool roster is required on every invocation. Requested token limit is not enforced by the CLI; byte and deadline limits apply.`);
    return ready;
  }
  if (hostedModelCatalog()) {
    const ready = hostedCatalogReady() && !!model && model.generation !== false;
    modelDisabled('modelFreeze', !ready);
    if (!hostedCatalogReady()) modelState(`Hosted catalog unavailable · ${hostedReadinessText()}`, true);
    else if (!model) modelState('Hosted catalog available, but no selectable model was reported.');
    else if (!ready) modelState('This hosted model does not support the required text generation method.');
    else modelState(gatewayModelCatalog() ? `Selected gateway alias ${model.id}. Upstream locality, billing, context and reasoning are unknown. Catalog availability does not prove generation or exact upstream model identity. Freeze explicitly to retain this alias.` : `Selected ${model.id} · remote hosted API · API billing may apply. Text generation capability ${model.generation === true ? 'advertised' : 'unknown until invocation'}. Residency is not applicable; actual inference context is unknown. Freeze explicitly to retain this route.`);
    return ready;
  }
  if(model?.execution==='remote'){
    const ready=model.generation===true&&!!model.remoteModel&&!!model.remoteHost;
    modelDisabled('modelFreeze',!ready);
    modelState(ready?`Selected ${model.id}, served by ${model.remoteHost} as ${model.remoteModel}. It runs remotely through Ollama; local model loading is not needed. Advertised context ${model.maxContextLength??'unknown'}; actual inference context is unknown.`:'Cloud model identity or generation capability is missing.',!ready);
    return ready;
  }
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
  const instances = hostedModelCatalog() || cliModelCatalog() ? [] : model?.instances ?? [];
  $('modelInstances').replaceChildren(...instances.map(instance => modelOption(instance.id, `${instance.id} · actual loaded context ${instance.contextLength ?? 'unknown'}`)));
  modelDisabled('modelInstances', hostedModelCatalog() || cliModelCatalog() || !instances.length);
  const advertised = model?.effort?.values;
  const sourceVerified = !cliModelCatalog() && !gatewayModelCatalog() && (!hostedModelCatalog() || hostedCatalogReady() && model?.effort?.source === 'native-model-catalog');
  const values = sourceVerified && Array.isArray(advertised) && advertised.every(value => typeof value === 'string' || typeof value === 'boolean') ? advertised : [];
  $('modelEffort').replaceChildren(modelOption(providerDefaultEffort, 'Provider default — no effort override'), ...values.map(value => modelOption(JSON.stringify(value), `${JSON.stringify(value)} · native ${model.effort.parameter}`)));
  $('modelEffort').disabled = !values.length;
  if(model?.id==='deepseek-v4.1-flash:1017-cloud'&&values.includes('low'))$('modelEffort').value=JSON.stringify('low');
  $('modelEffortNote').textContent = values.length ? `Native parameter ${model.effort.parameter}; advertised default ${model.effort.default == null ? 'unknown' : JSON.stringify(model.effort.default)}. Only exact advertised values are selectable.` : 'Reasoning effort capability is unknown or not advertised. No effort override will be sent.';
  validateModelSelection();
}
async function refreshModelInventory() {
  const connectionId = $('modelConnections').value;
  clearModelRoute(); const version = ++modelInventoryVersion;
  modelCatalog = null; modelDisabled('modelFreeze', true);
  modelDisabled('modelExactId', true); modelDisabled('modelChoices', true);
  $('modelChoices').replaceChildren(); $('modelInstances').replaceChildren();
  modelDisabled('modelInstances', true); $('modelEffort').disabled = true;
  $('modelEffort').replaceChildren(modelOption(providerDefaultEffort, 'Provider default — no effort override'));
  $('modelEffortNote').textContent = 'Unknown until native inventory is read. No effort override selected.';
  if (!connectionId) throw new Error('Choose a registered model connection first');
  modelState('Reading native model inventory; no model loading…');
  try {
    const catalog = await call('model_inventory', { connectionId });
    if (version !== modelInventoryVersion || $('modelConnections').value !== connectionId) return;
    if (!Array.isArray(catalog.models)) throw new Error('Native inventory is missing its model list');
    modelCatalog = catalog;
    modelDisabled('modelExactId', !cliManualReady()); modelDisabled('modelChoices', cliModelCatalog());
    $('modelChoices').replaceChildren(...catalog.models.map(model => modelOption(model.id, `${model.label || model.id} · ${model.id} · ${hostedModelCatalog() ? 'hosted catalog' : model.execution==='remote'?'remote through Ollama':model.instances?.length ? 'resident' : 'downloaded only'} · text generation ${model.generation === true ? 'supported' : model.generation === false ? 'unsupported' : 'unknown'}`)));
    const residentCount = catalog.models.reduce((count, model) => count + (model.instances?.length ?? 0), 0);
    $('modelInventorySummary').textContent = hostedModelCatalog() ? `Hosted models: ${catalog.models.length} · remote API · API billing may apply · catalog ${catalog.coverage || 'unknown'} · readiness ${catalog.readiness?.status || 'unknown'} · checked ${catalog.checkedAt || 'unknown'}. Residency is not applicable; actual inference context is unknown.` : `Downloaded models: ${catalog.models.length} · resident instances: ${residentCount} · checked ${catalog.checkedAt || 'unknown'}. Residency guarantee: ${catalog.residencyGuarantee || 'unknown'}.`;
    $('modelInventoryReceipt').textContent = JSON.stringify(catalog, null, 2);
    if (gatewayModelCatalog()) $('modelInventorySummary').textContent = `Authenticated gateway aliases: ${catalog.models.length} · upstream locality unknown · billing unknown · reasoning/context unknown · readiness ${catalog.readiness?.status || 'unknown'} · checked ${catalog.checkedAt || 'unknown'}. No residency or upstream identity guarantee.`;
    if (cliModelCatalog()) {
      $('modelChoices').replaceChildren();
      $('modelInventorySummary').textContent = `Subscription CLI · file-only readiness ${catalog.readiness?.status || 'unknown'} · auth unverified · generation unverified · no native model catalog probed · checked ${catalog.checkedAt || 'unknown'}. Billing is unknown; residency and actual context are not applicable or unverified.`;
      selectModel(); return;
    }
    if (hostedModelCatalog() && !hostedCatalogReady()) { validateModelSelection(); return; }
    if (!catalog.models.length) { modelState(hostedModelCatalog() ? 'No hosted models reported by the native catalog. Check provider account access and refresh.' : 'No downloaded models reported. Load/download explicitly in the provider first.'); return; }
    selectModel();
  } catch (error) { if (version !== modelInventoryVersion) return; modelState(`Inventory failed: ${error.message}`, true); throw error; }
}
async function refreshModelConnections() {
  const prior = $('modelConnections').value;
  const connections = await call('model_connections_list');
  $('modelConnections').replaceChildren(modelOption('', 'Choose an explicit connection'), ...connections.map(connection => modelOption(connection.id, `${connection.label} · ${connection.family} · ${cliModelFamily(connection.family) ? connection.executablePath : connection.endpoint}${hostedModelOrigins[connection.family] ? ' · remote API billing' : ''}`)));
  if (connections.some(connection => connection.id === prior)) $('modelConnections').value = prior;
  clearModelRoute(); modelCatalog = null; modelDisabled('modelFreeze', true);
  modelDisabled('modelExactId', true);
  modelState(connections.length ? 'Choose a connection, then refresh its inventory explicitly.' : 'No registered connections. Add a provider origin below.');
}
modelAction('modelRegister', async () => {
  const family = $('modelFamily').value;
  const args = { family, label: $('modelLabel').value.trim(), ...(cliModelFamily(family) ? { executablePath: $('modelExecutable').value.trim() } : { endpoint: $('modelEndpoint').value.trim() }) };
  if (cliModelFamily(family) && !/^(?:[A-Za-z]:[\\/]|\/)/.test(args.executablePath)) throw new Error('Enter an explicit absolute CLI executable path');
  if (family === 'gemini-cli' && $('modelCliEntry').value.trim()) {
    args.cliEntryPath = $('modelCliEntry').value.trim();
    if (!/^(?:[A-Za-z]:[\\/]|\/)/.test(args.cliEntryPath)) throw new Error('Enter an explicit absolute Gemini JavaScript entrypoint path');
  }
  if (!cliModelFamily(family)) {
  const secretRef = $('modelSecretRef').value.trim();
  if (family === 'openai-compatible' && !secretRef) throw new Error('Gateway requires an explicit server environment secret reference for its local client key');
  if (secretRef && !/^[A-Za-z0-9_]{1,100}$/.test(secretRef)) throw new Error('Secret reference must be an environment variable name, not a token');
  const officialOrigin = hostedModelOrigins[args.family];
  if (officialOrigin && (args.endpoint.replace(/\/$/, '') !== officialOrigin || !secretRef)) throw new Error(`Hosted ${args.family} requires the official origin ${officialOrigin} and an explicit server environment secret reference. API billing may apply.`);
  if (secretRef) args.secretRef = secretRef;
  }
  const connection = await call('model_connection_create', args);
  await refreshModelConnections(); $('modelConnections').value = connection.id;
  modelState('Registered connection. Refresh inventory explicitly; no provider was probed or model loaded.');
});
modelAction('modelConnectionsRefresh', refreshModelConnections);
modelAction('modelInventoryRefresh', refreshModelInventory);
$('modelFamily').addEventListener('change', () => {
  const cli = cliModelFamily($('modelFamily').value);
  $('modelEndpoint').disabled = cli; $('modelSecretRef').disabled = cli; $('modelExecutable').disabled = !cli;
  $('modelCliEntry').disabled = $('modelFamily').value !== 'gemini-cli';
  const origin = hostedModelOrigins[$('modelFamily').value];
  $('modelConnectionNote').textContent = cli ? 'Explicit subscription CLI executable; registration does not run it, inspect sign-in or change authentication. API origin and secret reference are omitted. Claude and the pinned Codex profile require per-invocation tool qualification; Gemini remains gated. Billing remains unknown.' : $('modelFamily').value === 'openai-compatible' ? 'OpenAI-compatible gateway origin or /v1 base URL. Required server secret reference names its client key; no OAuth credentials are imported. Upstream locality, billing and capabilities are unknown.' : origin ? `Hosted remote API. Enter ${origin} and a required server environment secret reference. API billing may apply. Registration does not contact the provider.` : 'Local model server origin; secret reference is optional. Load models explicitly in the provider first.';
});
$('modelConnections').addEventListener('change', () => { modelInventoryVersion++; modelCatalog = null; clearModelRoute(); modelDisabled('modelFreeze', true); modelDisabled('modelExactId', true); $('modelChoices').replaceChildren(); $('modelInstances').replaceChildren(); modelState('Connection changed. Refresh inventory explicitly.'); });
$('modelExactId').addEventListener('input', () => { clearModelRoute(); validateModelSelection(); });
$('modelChoices').addEventListener('change', selectModel);
$('modelInstances').addEventListener('change', () => { clearModelRoute(); validateModelSelection(); });
$('modelEffort').addEventListener('change', clearModelRoute);
modelAction('modelFreeze', async () => {
  clearModelRoute();
  if (!validateModelSelection()) throw new Error(cliModelCatalog() ? `Subscription CLI gate ${modelCatalog.readiness?.status ?? 'unknown'}; enter a qualified exact model ID` : hostedModelCatalog() ? 'Choose a model from an available native hosted catalog first' : 'Choose a resident generation instance with known actual context');
  const isCli = cliModelCatalog();
  const model = isCli ? { id: cliExactModel() } : selectedModel(), instance = selectedModelInstance();
  const isHosted = hostedModelCatalog(), isCloud = model.execution === 'remote';
  const revision = modelSelectionRevision;
  const args = { connectionId: $('modelConnections').value, modelId: model.id, ...(isHosted || isCli || model.execution==='remote' ? {} : { instanceId: instance.id, requireResidency: 'preflight-only' }) };
  if ($('modelEffort').value !== providerDefaultEffort) {
    const effort = JSON.parse($('modelEffort').value);
    if (isCli) throw new Error('Exact subscription model effort is not qualified by this inventory');
    if (isHosted && model.effort?.source !== 'native-model-catalog') throw new Error('Hosted reasoning support is not verified in the native catalog');
    if (!model.effort?.values?.includes(effort)) throw new Error('Selected reasoning value is not advertised by this model');
    args.effort = effort;
  }
  const route = await call('model_route_create', args);
  $('modelRouteId').value = route.id; $('modelRouteReceipt').textContent = JSON.stringify(route, null, 2);
  if (revision !== modelSelectionRevision) { modelState('Retained route created, but selection changed. Freeze the current selection again before generating.'); return; }
  if (!route.id || route.modelId !== model.id || (isHosted || isCli || isCloud ? route.kind !== (isCli ? 'subscription-cli' : isCloud ? 'ollama-cloud' : gatewayModelCatalog() ? 'gateway' : 'hosted') || route.instanceId !== null || route.contextLength !== null || route.residencyGuarantee !== 'not-applicable' || isCloud && (route.remoteModel !== model.remoteModel || route.remoteHost !== model.remoteHost || route.digest !== model.digest) : route.kind === 'hosted' || route.kind === 'gateway' || route.kind === 'subscription-cli' || route.instanceId !== instance.id || route.contextLength !== instance.contextLength)) throw new Error('Native route changed during freeze. Refresh inventory and freeze again.');
  modelFrozenRoute = route; saveAnswerModel(route);
  const qualified = qualifiedAnswerRoute(route);
  const routeDetail = isCli ? `manual exact model ${route.modelId}. CLI generation/auth remain unverified until invocation; native tools must be empty. Requested token limit is not enforced by the CLI. Billing, actual context and effort are unknown.` : gatewayModelCatalog() ? 'Frozen gateway alias. Upstream locality, billing, context and reasoning are unknown. Requested and reported model IDs remain distinct in receipts.' : isCloud ? `${route.modelId} · remote through Ollama at ${route.remoteHost}. Advertised context ${route.advertisedContextLength ?? 'unknown'}; actual context is unknown. Effort ${JSON.stringify(route.effort)}.` : isHosted ? `${route.modelId} · remote hosted API. API billing may apply. Native catalog is rechecked on invocation; residency is not applicable and actual inference context is unknown.` : `${route.modelId} · ${route.instanceId} · context ${route.contextLength}. Fresh provider preflight occurs on invocation; atomic residency is unavailable.`;
  modelDisabled('modelGenerate', false); modelState(qualified ? `Frozen route ${route.id} · ${routeDetail} Qualified end-to-end answer route.` : `UNQUALIFIED for end-to-end answers in this build (experimental, not removed): frozen route ${route.id} · ${routeDetail} Only family ${qualifiedAnswerFamily}, endpoint ${qualifiedAnswerEndpoint}, model ${qualifiedAnswerModelId} is qualified.`, !qualified);
});
modelAction('modelRouteRead', async () => { clearModelRoute(); const routeId = $('modelRouteId').value.trim(); if (!routeId) throw new Error('Enter a retained route ID'); const inspected = await call('model_route_get', { routeId }); $('modelRouteReceipt').textContent = JSON.stringify(inspected, null, 2); modelState(qualifiedAnswerRoute(inspected) ? 'Retained route inspected; qualified end-to-end answer route. Freeze a current selection before generating from this panel.' : `Retained route inspected; ${answerRouteQualificationText(inspected)} Freeze a current selection before generating from this panel.`, !qualifiedAnswerRoute(inspected)); });
modelAction('modelGenerate', async () => {
  if (!modelFrozenRoute) throw new Error('Freeze a current model route first');
  const maxTokens = Number($('modelMaxTokens').value);
  const prompt = $('modelPrompt').value.trim();
  if (!prompt || prompt.length > 2000 || !Number.isInteger(maxTokens) || maxTokens < 1 || maxTokens > 256) throw new Error('Enter a prompt of at most 2000 characters and a token limit from 1 to 256');
  modelState(`Generating only through frozen route ${modelFrozenRoute.id}${modelFrozenRoute.kind === 'hosted' ? ' · remote API billing may apply' : ''}…`);
  const output = await call('model_generate', { routeId: modelFrozenRoute.id, prompt, maxTokens, timeoutMs: 30000 });
  $('modelText').textContent = output.text; $('modelInvocationReceipt').textContent = JSON.stringify(output.receipt, null, 2);
  const actual = output.receipt?.actual ?? {};
  modelState(`${output.receipt?.status || 'Completed'} · actual model ${actual.modelId ?? 'unknown'} · actual instance ${actual.instanceId ?? 'unknown'} · actual context ${actual.contextLength ?? 'unknown'} · actual effort ${actual.effort ?? 'unknown'}. Inspect requested and actual values in the receipt.`);
});
modelAction('modelReceiptsRefresh', async () => { $('modelInvocationReceipt').textContent = JSON.stringify(await call('model_receipts_list'), null, 2); modelState('Retained invocation receipts inspected; no provider call performed.'); });
modelDisabled('modelFreeze', true); modelDisabled('modelGenerate', true); modelDisabled('modelExactId', true); modelDisabled('modelInstances', true); $('modelEffort').disabled = true;
