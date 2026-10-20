import {createHash} from 'node:crypto';
import {createSynthesisService} from '../../packages/synthesis/service.ts';
const hash=value=>createHash('sha256').update(value).digest('hex');
export function fixture({retrieval=false,channel='embedded',outcome='extracted',change=()=>{},nativeOcr=false,afterGenerate=()=>{},content='Council 😊 budget amount $500 is recorded.'}={}){
 const bytes=Buffer.from('%PDF retained fixture original'),imageBytes=Buffer.from('retained fixture image');
 const text=`\n\n[Page 1 — ${channel}]\n${content}`,start=text.indexOf(content);
 const source={id:'Epdf',text:'PDF metadata is not OCR text',bytesHash:hash(bytes),textHash:hash('PDF metadata is not OCR text'),retrievedAt:'2020-01-01T00:00:00.000Z',sourceUrl:'https://fixture.example/record.pdf',finalUrl:'https://fixture.example/record.pdf',sourceCompleteness:'full'};
 const passage={page:1,method:channel,start,end:text.length,text:content,eligibleForSupportedFacts:channel==='embedded',coordinateAccuracy:channel==='embedded'?'page':'cell'};
 const entry={page:1,kind:channel==='embedded'?'text':'scanned',outcome,embeddedText:channel==='embedded'?content:'',ocrText:channel==='ocr'?content:'',interpretation:null,warnings:[],ocrCells:[],image:{file:'page-1.png',sha256:hash(imageBytes),width:10,height:10,dpi:72}};
 if(nativeOcr){entry.ocrCells=[{text:content,confidence:.97}];entry.ocrReadingOrder={qualified:true};}
 const canonical={ok:true,status:outcome==='extracted'?'COMPLETE':'PARTIAL',documentId:'Dfixture',runId:'Jdoc',evidenceId:'Epdf',originalBytesHash:source.bytesHash,text,passages:[passage],ledger:{totalPages:1,pages:[entry]}};
 const job={id:'Jdoc',kind:'document',status:'SUCCEEDED',outcome:canonical.status,documentId:'Dfixture',evidenceId:'Epdf',originalBytesHash:source.bytesHash};let output=structuredClone(canonical);output={...output,executionStatus:'SUCCEEDED',jobId:'Jdoc'};
 const packet={question:'What budget is recorded?',executionStatus:'SUCCEEDED',outcome:'COMPLETE',evidenceIds:['Epdf'],passages:[],accessGaps:[],requirements:[{label:'budget',status:'candidate_supported'}],contradictions:[]};
 const state={source,canonical,output,job,packet,imageBytes,bytes,dispatched:0,lastArgs:null,reviews:[]};change(state);
 const service=createSynthesisService({localSearch:retrieval?{get:()=>({kind:'retrieval',status:'SUCCEEDED'}),result:()=>packet}:undefined,research:{get:()=>({kind:'research',status:'SUCCEEDED'}),result:()=>packet},evidenceStore:{get:()=>source,readBytes:()=>state.bytes},documentJobs:{get:()=>job,result:()=>output},documents:{get:()=>canonical,getOcrReview:()=>state.reviews.at(-1)??null,readPageImage:()=>state.imageBytes},broker:{getRoute:()=>({id:'M1',modelId:'fixture'}),generate:async args=>{state.dispatched++;state.lastArgs=args;await afterGenerate(state);return {text:JSON.stringify({claims:[{text:'A $500 amount is recorded.',evidenceIds:['Epdf'],passageIds:['P1']}]}),receipt:{id:'I1',routeId:'M1',status:'SUCCEEDED',requested:{modelId:'fixture'}}};}}});return {...state,state,service};
}
