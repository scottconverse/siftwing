// Native Ollama counts thinking and answer text against num_predict together.
// Keep explicit caller limits; only the already-selected 1017 route gets a
// larger default so LOW reasoning does not consume the entire answer budget.
export function isDeepSeek1017Route(route:any){return route?.family==='ollama'&&route.modelId==='deepseek-v4.1-flash:1017-cloud';}
export function reasoningBudgetDefaults(raw:any,broker:any){
 if(raw?.maxTokens!==undefined||!raw?.routeId)return raw;
 const route=broker.getRoute(raw.routeId);
 return isDeepSeek1017Route(route)?{...raw,maxTokens:16384}:raw;
}
