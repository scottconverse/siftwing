// Selected local HTTP invocation block adapted from Wigolo run.ts at
// da59eee72ee5e6c6a79a290e9c0f6d3720588711, AGPL-3.0-only.
// Explicit route replaces upstream environment selection and automatic picking.
// Native protocols preserve actual loaded-instance identity and usage metadata.
export async function invokeText({connection,route,prompt,maxTokens,request,signal,timeoutMs}) {
 const body=connection.family==='lmstudio'
  ? {model:route.instanceId,input:prompt,stream:false,store:false,integrations:[],temperature:0,max_output_tokens:maxTokens,...(route.effort!==null?{reasoning:route.effort}:{})}
  : {model:route.modelId,messages:[{role:'user',content:prompt}],stream:false,options:{temperature:0,num_predict:maxTokens},...(route.effort!==null?{think:route.effort}:{})};
 const payload=await request(connection,connection.family==='lmstudio'?'/api/v1/chat':'/api/chat',body,signal,timeoutMs);
 if(connection.family==='lmstudio'&&(!Array.isArray(payload.output)||payload.output.some(item=>item.type==='message'&&typeof item.content!=='string')))throw Object.assign(new Error('Local LLM response has malformed message content'),{code:'MODEL_PROTOCOL_ERROR'});
 if(connection.family==='ollama'&&payload.done!==true)throw Object.assign(new Error('Local LLM response is incomplete'),{code:'MODEL_INCOMPLETE_RESPONSE'});
 const text=connection.family==='lmstudio'?payload.output?.filter(item=>item.type==='message').map(item=>item.content).join('\n'):payload.message?.content;
 if(typeof text!=='string'||text.trim().length===0)throw Object.assign(new Error('Local LLM response missing message content'),{code:'MODEL_EMPTY_RESPONSE'});
 if((connection.family==='lmstudio'&&payload.output?.some(item=>['tool_call','invalid_tool_call'].includes(item.type)))||payload.message?.tool_calls?.length)throw Object.assign(new Error('Text-only route returned a tool call'),{code:'MODEL_TOOL_CALL'});
 return {text,payload};
}
