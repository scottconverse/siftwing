// Protocol glue: official PaddleOCR-VL layout-parsing and Chandra vLLM image API.
// Reuses Wagalo bounded response reading and Siftwing's shared inference queue.
import { z } from 'zod';
import { createHash } from 'node:crypto';
import { Parser } from 'htmlparser2';
import { readLimitedBytes, stripHtml } from '../discovery/vendor/wagalo/http.ts';
import { parseOpenAITextResponse } from '../broker/hosted-adapters.ts';
const hash=z.string().regex(/^[a-f0-9]{64}$/);
const routeSchema=z.object({id:z.string().min(1).max(100),engine:z.enum(['paddle','chandra']),transport:z.enum(['http','native']),endpoint:z.string().max(2000).optional(),modelId:z.string().min(1).max(300),resourceKey:z.string().min(1).max(100),secretRef:z.string().min(1).max(200).optional(),licenseAcceptanceRef:z.string().min(1).max(500).optional(),pythonPath:z.string().max(2000).optional(),nativeProbe:z.object({packages:z.record(z.boolean()),scope:z.literal('package-discovery-only')}).strict().optional()}).strict();
const pageSchema=z.object({page:z.number().int().min(1).max(500),originalBytesHash:hash,pageImageHash:hash,bytes:z.instanceof(Buffer)}).strict();
const limitsSchema=z.object({timeoutMs:z.number().int().min(1).max(150000).default(90000),maxTokens:z.number().int().min(1).max(8192).default(2048),maxResponseBytes:z.number().int().min(1).max(2000000).default(1000000)}).strict();
const fail=(code:string,message:string)=>Object.assign(new Error(message),{code});
function endpoint(route:any){
 if(!route.endpoint)throw fail('OCR_CONFIGURATION','HTTP OCR route requires an explicit endpoint');
 let url;try{url=new URL(route.endpoint);}catch{throw fail('OCR_CONFIGURATION','Invalid OCR endpoint');}
 if(url.username||url.password||url.search||url.hash||!['https:','http:'].includes(url.protocol))throw fail('OCR_CONFIGURATION','OCR endpoint must not contain credentials, query or fragment');
 if(url.protocol==='http:'&&!['127.0.0.1','localhost','[::1]'].includes(url.hostname))throw fail('OCR_CONFIGURATION','Remote OCR endpoints require HTTPS');
 return url.toString().replace(/\/$/,'');
}
function bbox(value:any){const values=typeof value==='string'?value.trim().split(/\s+/).map(Number):value;return Array.isArray(values)&&values.length===4&&values.every(Number.isFinite)&&values[0]<=values[2]&&values[1]<=values[3]?values:null;}
function htmlStructure(html:string){
 const blocks:any[]=[],cells:any[]=[];const stack:any[]=[];let row=-1,column=0;
 const parser=new Parser({onopentag(name,attrs){const node:any={name,text:'',bbox:bbox(attrs['data-bbox']),label:attrs['data-label']??null};stack.push(node);if(name==='tr'){row++;column=0;}if(name==='td'||name==='th'){node.row=row;node.column=column++;node.rowspan=attrs.rowspan??null;node.colspan=attrs.colspan??null;}},ontext(text){for(const node of stack)node.text+=text;},onclosetag(){const node=stack.pop();if(!node)return;if(node.name==='td'||node.name==='th')cells.push({text:node.text,bbox:node.bbox,row:node.row,column:node.column,rowspan:node.rowspan,colspan:node.colspan,confidence:null,locatorSource:node.bbox?'native-data-bbox':'structural-table-position',criticalValuesVerified:false});if(node.label)blocks.push({text:node.text,bbox:node.bbox,label:node.label,confidence:null});}},{decodeEntities:true});parser.end(html);return {blocks,cells};
}
function parseNative(route:any,payload:any){
 if(route.engine==='chandra'){
  const parsed=parseOpenAITextResponse(payload);return {text:stripHtml(parsed.text),rawText:parsed.text,...htmlStructure(parsed.text),actualModelId:parsed.actual.modelId,usage:parsed.usage,coordinateSystem:'native-normalized-0-1000',warnings:[]};
 }
 if(payload?.errorCode!==0||!Array.isArray(payload.result?.layoutParsingResults)||payload.result.layoutParsingResults.length!==1)throw fail('OCR_PROTOCOL','Expected exactly one successful Paddle layout-parsing page');
 const output=payload.result.layoutParsingResults[0];const text=output.markdown?.text;
 if(typeof text!=='string'||!text.trim())throw fail('OCR_PROTOCOL','Paddle page returned no nonempty markdown');
 const rows=output.prunedResult?.parsing_res_list;
 const blocks=Array.isArray(rows)?rows.map((b:any)=>({text:typeof b.block_content==='string'?b.block_content:'',bbox:bbox(b.block_bbox),label:typeof b.block_label==='string'?b.block_label:null,confidence:typeof b.confidence==='number'?b.confidence:null})):[];
 const cells=blocks.filter((b:any)=>b.label==='table').flatMap((b:any)=>htmlStructure(b.text).cells);
 return {text,rawText:text,blocks,cells,actualModelId:typeof payload.model==='string'?payload.model:null,usage:null,coordinateSystem:'native-page-coordinates-unverified',warnings:blocks.length?[]:['NATIVE_LAYOUT_BLOCKS_NOT_EXPOSED']};
}
export function createStrongerOcrAdapters({routes=[],scheduler,fetchImpl=fetch,secretResolver=()=>undefined,qualifications}:any={}){
 const registry=new Map<string,any>();
 for(const raw of routes){const route=routeSchema.parse(raw);if(registry.has(route.id))throw fail('OCR_CONFIGURATION','Duplicate stronger OCR route');if(route.transport==='http')endpoint(route);if(route.transport==='native'&&route.endpoint)throw fail('OCR_CONFIGURATION','Native OCR route cannot declare HTTP endpoint');registry.set(route.id,Object.freeze(route));}
 function readiness(id:string){const route=registry.get(id);if(!route)return {id,status:'unconfigured',configured:false,attempted:false,executionVerified:false};
  const nativeMissing=route.transport==='native'&&route.nativeProbe&&!(route.engine==='paddle'?route.nativeProbe.packages.paddle&&route.nativeProbe.packages.paddleocr:route.nativeProbe.packages.chandra);
  return {id,engine:route.engine,transport:route.transport,modelId:route.modelId,resourceKey:route.resourceKey,configured:true,status:route.engine==='chandra'&&!route.licenseAcceptanceRef?'operator-acceptance-required':nativeMissing?'native-package-missing':route.transport==='native'?'native-executor-not-qualified':'not-attempted',attempted:false,executionVerified:false,modelIdentityVerified:false,licenseAcceptanceRecorded:!!route.licenseAcceptanceRef,...(qualifications?{qualification:qualifications.read({engine:route.engine,transport:route.transport,modelId:route.modelId})}:{}),nativeProbe:route.nativeProbe??null};
 }
 return {readiness,list:()=>[...registry.keys()].map(readiness),async processPage(id:string,rawPage:any,{signal,...rawLimits}:any={}){
  const route=registry.get(id);if(!route)throw fail('OCR_UNCONFIGURED','Stronger OCR route is unconfigured');
  const ready=readiness(id);if(ready.status!=='not-attempted')throw fail(ready.status==='operator-acceptance-required'?'OCR_LICENSE_REQUIRED':'OCR_NATIVE_NOT_QUALIFIED','Selected stronger OCR route is not qualified for execution');
  if(!scheduler?.run)throw fail('OCR_COORDINATOR_REQUIRED','Shared inference coordinator is required');
  const page=pageSchema.parse(rawPage),limits=limitsSchema.parse(rawLimits);
  if(page.bytes.length<8||page.bytes.length>16000000||!page.bytes.subarray(0,8).equals(Buffer.from('89504e470d0a1a0a','hex'))||createHash('sha256').update(page.bytes).digest('hex')!==page.pageImageHash)throw fail('OCR_PAGE_INTEGRITY','Retained PNG bytes do not match the selected page hash');
  const requested={modelId:route.modelId,maxTokens:limits.maxTokens,timeoutMs:limits.timeoutMs};let result;
  try{result=await scheduler.run({gpuId:route.resourceKey,modelId:route.modelId,operation:'ocr',signal,timeoutMs:limits.timeoutMs},async({signal:activeSignal}:any)=>{
   const headers:any={'content-type':'application/json'};if(route.secretRef){let secret;try{secret=await secretResolver(route.secretRef);}catch{throw fail('OCR_SECRET_UNAVAILABLE','Configured OCR authentication reference is unavailable');}if(typeof secret!=='string'||!secret)throw fail('OCR_SECRET_UNAVAILABLE','Configured OCR authentication reference is unavailable');headers.authorization=`Bearer ${secret}`;}
   activeSignal.throwIfAborted();const base=endpoint(route),image=page.bytes.toString('base64');
   const body=route.engine==='paddle'?{file:image,fileType:1,useLayoutDetection:true,maxNewTokens:limits.maxTokens,returnMarkdownImages:false,visualize:false,restructurePages:false}:{model:route.modelId,messages:[{role:'user',content:[{type:'image_url',image_url:{url:`data:image/png;base64,${image}`}},{type:'text',text:'Transcribe this document image into HTML, preserving reading order, tables, rowspan and colspan. Label layout blocks with data-label and native normalized 0..1000 data-bbox coordinates. Preserve original text exactly; do not infer or repair uncertain critical values.'}]}],max_tokens:limits.maxTokens,temperature:0,top_p:0.1};
   let response;try{response=await fetchImpl(base+(route.engine==='paddle'?'/layout-parsing':'/chat/completions'),{method:'POST',headers,body:JSON.stringify(body),signal:activeSignal,redirect:'error'});}catch{activeSignal.throwIfAborted();throw fail('OCR_NETWORK','Selected stronger OCR request failed without retry');}
   if(response.redirected||!response.ok){await response.body?.cancel();throw fail('OCR_HTTP',`Selected stronger OCR service returned HTTP ${response.status}`);}
   const bytes=await readLimitedBytes({body:response.body?.pipeThrough(new TransformStream(),{signal:activeSignal})} as Response,limits.maxResponseBytes);activeSignal.throwIfAborted();let payload;try{payload=JSON.parse(bytes.toString('utf8'));}catch{throw fail('OCR_PROTOCOL','Selected stronger OCR service returned invalid JSON');}
   let parsed;try{parsed=parseNative(route,payload);}catch(error:any){if(error?.code)throw error;throw fail('OCR_PROTOCOL','Selected stronger OCR service returned an invalid page envelope');}
   if(parsed.actualModelId&&parsed.actualModelId!==route.modelId)throw fail('MODEL_IDENTITY_MISMATCH','Stronger OCR service reported a different model');
   if(!parsed.text.trim())throw fail('OCR_PROTOCOL','Selected stronger OCR page returned empty text');
   return {page:page.page,originalBytesHash:page.originalBytesHash,pageImageHash:page.pageImageHash,text:parsed.text,rawNative:payload,blocks:parsed.blocks,cells:parsed.cells,coordinateSystem:parsed.coordinateSystem,status:'EXTRACTED_UNREVIEWED',eligibleForSynthesis:false,criticalValuesVerified:false,warnings:['OCR_VERIFY_CRITICAL_VALUES',...parsed.warnings],receipt:{engine:route.engine,transport:'http',requested,actual:{modelId:parsed.actualModelId,effort:null,contextLength:null},modelBinding:parsed.actualModelId?'native-reported':'operator-declared-unverified',usage:parsed.usage,remoteCancellationVerified:false,localityVerified:false,gpuPathVerified:false,autoLoad:false,autoSwap:false,autoUnload:false,licenseAcceptanceRef:route.licenseAcceptanceRef??null}};
  });}catch(error:any){if(error?.cause?.code){error.cause.receipt=error.receipt;throw error.cause;}throw error;}
  return {...result.result,receipt:{...result.result.receipt,coordination:result.receipt}};
 }};
}
