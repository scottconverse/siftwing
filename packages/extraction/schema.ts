import Ajv from 'ajv';
import { createHash } from 'node:crypto';
import { extractWithSchemaDetailed } from './vendor/wigolo/extraction/schema.ts';

const hash=(value:string)=>createHash('sha256').update(value).digest('hex');
const ajv=new Ajv({allErrors:true,strict:true,coerceTypes:false,useDefaults:false,removeAdditional:false});
const safeKey=(key:string)=>/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(key)&&!['constructor','prototype','__proto__'].includes(key);
const keywords=new Set(['type','properties','items','required','additionalProperties','enum','minimum','maximum','minLength','maxLength','minItems','maxItems','description','title']);

// Deliberately bounded JSON Schema subset: no refs, regex, combinators or execution.
export function validateExtractionSchema(schema:any) {
  if(JSON.stringify(schema)?.length>32768)throw Error('EXTRACTION_SCHEMA_SIZE');
  let fields=0;
  function inspect(node:any,depth:number){
    if(depth>5||!node||typeof node!=='object'||Array.isArray(node)||Object.getPrototypeOf(node)!==Object.prototype)throw Error('EXTRACTION_SCHEMA_DEPTH_OR_SHAPE');
    if(Object.keys(node).some(key=>!keywords.has(key)))throw Error('EXTRACTION_SCHEMA_UNSUPPORTED_KEYWORD');
    if(!['object','array','string','number','integer','boolean'].includes(node.type))throw Error('EXTRACTION_SCHEMA_TYPE');
    if(node.type==='object'){
      if(!node.properties||typeof node.properties!=='object'||Array.isArray(node.properties)||Object.getPrototypeOf(node.properties)!==Object.prototype||Object.keys(node.properties).length===0)throw Error('EXTRACTION_SCHEMA_PROPERTIES');
      for(const [key,child]of Object.entries(node.properties)){if(!safeKey(key)||++fields>64)throw Error('EXTRACTION_SCHEMA_KEYS_OR_FIELDS');inspect(child,depth+1);}
      if(node.additionalProperties!==undefined&&node.additionalProperties!==false)throw Error('EXTRACTION_SCHEMA_ADDITIONAL_PROPERTIES');
      if(node.required!==undefined&&(!Array.isArray(node.required)||node.required.length>64||new Set(node.required).size!==node.required.length||node.required.some((key:any)=>!Object.hasOwn(node.properties,key))))throw Error('EXTRACTION_SCHEMA_REQUIRED');
    }else if(node.type==='array')inspect(node.items,depth+1);
    if(node.enum!==undefined&&(!Array.isArray(node.enum)||node.enum.length>64||node.enum.some((value:any)=>value===null||!['string','number','boolean'].includes(typeof value))))throw Error('EXTRACTION_SCHEMA_ENUM');
    for(const key of ['minLength','maxLength','minItems','maxItems'])if(node[key]!==undefined&&(!Number.isInteger(node[key])||node[key]<0||node[key]>(key.endsWith('Items')?100:16000)))throw Error('EXTRACTION_SCHEMA_BOUND');
    for(const key of ['minimum','maximum'])if(node[key]!==undefined&&!Number.isFinite(node[key]))throw Error('EXTRACTION_SCHEMA_BOUND');
    for(const key of ['title','description'])if(node[key]!==undefined&&(typeof node[key]!=='string'||node[key].length>1000))throw Error('EXTRACTION_SCHEMA_DESCRIPTION');
  }
  inspect(schema,0);if(schema.type!=='object')throw Error('EXTRACTION_SCHEMA_ROOT_OBJECT');
  if(!ajv.validateSchema(schema))throw Error('EXTRACTION_SCHEMA_INVALID');
  // Compile now so strict type/keyword checks occur before any acquisition.
  ajv.compile(schema);
  return {valid:true,fields,maxDepth:5,modelCalls:0};
}

export function extractSchemaFields(input:{html:string,text:string,evidenceId:string,textHash:string,bytesHash:string,schema:any}) {
  validateExtractionSchema(input.schema);
  const extracted=extractWithSchemaDetailed(input.html,input.schema);
  return groundSchemaValues(input,extracted.values,extracted.provenance,extracted.confidence);
}

export function groundSchemaValues(input:{html:string,text:string,evidenceId:string,textHash:string,bytesHash:string,schema:any}, values:Record<string,unknown>, provenance:Record<string,unknown>={}, confidence:Record<string,unknown>={}, options:{supportEnd?:number}={}) {
  const {html,text,evidenceId,textHash,bytesHash,schema}=input;
  validateExtractionSchema(schema);
  if(typeof html!=='string'||html.length>2000000||typeof text!=='string'||text.length>4000000||typeof evidenceId!=='string'||!evidenceId||evidenceId.length>200||! /^[a-f0-9]{64}$/.test(bytesHash)||hash(text)!==textHash)throw Error('EXTRACTION_SCHEMA_SOURCE_BINDING');

  const data:Record<string,unknown>={},fields:Record<string,unknown>={},rejected:Array<any>=[];
  function bind(value:any,path:string,bindings:Array<any>,shape:any,depth=0){
    if(depth>5||bindings.length>=6400)throw Error('COMPOUND_WORK_BUDGET');
    if(value===null||value===undefined)throw Error('NULL_OR_MISSING_LEAF');
    if(Array.isArray(value)){if(value.length===0||value.length>100)throw Error('EMPTY_OR_OVERSIZE_ARRAY');value.forEach((v,i)=>bind(v,`${path}/${i}`,bindings,shape.items,depth+1));return;}
    if(typeof value==='object'){const entries=Object.entries(value);if(!entries.length||entries.length>64||Object.getPrototypeOf(value)!==Object.prototype)throw Error('UNSAFE_COMPOUND');for(const [key,v]of entries){if(!safeKey(key)||!Object.hasOwn(shape.properties??{},key))throw Error('UNREQUESTED_NESTED_FIELD');bind(v,`${path}/${key}`,bindings,shape.properties[key],depth+1);}return;}
    if(!['string','number','boolean'].includes(typeof value)||typeof value==='number'&&!Number.isFinite(value))throw Error('UNSUPPORTED_LEAF');
    const literal=String(value);if(!literal||literal.length>16000)throw Error('EMPTY_OR_OVERSIZE_LEAF');
    const start=text.indexOf(literal);if(start<0)throw Error('NO_EXACT_RETAINED_TEXT');
    if(options.supportEnd!==undefined&&start+literal.length>options.supportEnd)throw Error('OUTSIDE_MODEL_SOURCE_PREFIX');
    if(text.indexOf(literal,start+1)>=0)throw Error('AMBIGUOUS_RETAINED_TEXT');
    if(typeof value==='number'&&(/[\dA-Za-z.+-]/.test(text[start-1]??'')||/[\dA-Za-z.+-]/.test(text[start+literal.length]??'')))throw Error('NUMERIC_SUBSTRING_ONLY');
    bindings.push({path,value,literal,evidenceId,bytesHash,textHash,start,end:start+literal.length,text:text.slice(start,start+literal.length),supportingText:text.slice(Math.max(0,start-120),Math.min(text.length,start+literal.length+120)),literalHash:hash(literal),offsetScope:'retained-evidence-text-utf16',page:null,semanticSupportVerified:false});
  }
  for(const [key,fieldSchema]of Object.entries(schema.properties)){
    const value=values[key],bindings:Array<any>=[];
    if(value===undefined){rejected.push({field:key,reason:'MISSING_DETERMINISTIC_FIELD'});continue;}
    if(JSON.stringify(value).length>65536){rejected.push({field:key,reason:'OUTPUT_BYTE_BUDGET'});continue;}
    const validate=ajv.compile(fieldSchema as any);
    if(!validate(value)){rejected.push({field:key,reason:'SCHEMA_TYPE_OR_CONSTRAINT',errors:validate.errors});continue;}
    try{bind(value,`/${key}`,bindings,fieldSchema);data[key]=value;fields[key]={value,provenance:provenance[key],confidence:confidence?.[key]??null,bindings,contextScope:'upstream deterministic field match; exact text presence is not semantic proof',semanticSupportVerified:false};}
    catch(error){rejected.push({field:key,reason:(error as Error).message});}
  }
  const validate=ajv.compile(schema),valid=validate(data),missing=Object.keys(schema.properties).filter(key=>!Object.hasOwn(data,key));
  if(JSON.stringify({data,fields}).length>262144)throw Error('EXTRACTION_SCHEMA_OUTPUT_BUDGET');
  return {ok:true,status:valid&&missing.length===0?'COMPLETE':'PARTIAL',data,values:data,fields,locators:Object.values(fields).flatMap((field:any)=>field.bindings),missing,rejected,schemaValidation:{valid,errors:validate.errors??[]},evidenceId,textHash,bytesHash,htmlHash:hash(html),method:'wigolo-deterministic-schema-with-exact-retained-text-bindings',modelCalls:0,semanticSupportVerified:false,warnings:['EXACT_VALUE_PRESENCE_NOT_SEMANTIC_SUPPORT','EXPLICIT_MODEL_ROUTE_REQUIRED_FOR_COMPLETION']};
}
