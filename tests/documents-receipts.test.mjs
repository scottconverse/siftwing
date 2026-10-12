import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import * as journalModule from '../packages/documents/inference-journal.ts';
import {createDocumentJobs} from '../packages/documents/jobs.ts';

test('native receipts record each actual invocation and errors without tensors or invented tokens, restore hooks and refuse overflow',()=>{
 const code=String.raw`import sys,json,tempfile,pathlib,hashlib
sys.path.insert(0,'packages/documents')
import worker
assert hasattr(worker,'NativeInferenceReceipts'), 'worker must expose native per-inference receipts'
class Session:
 def __init__(self,path,**kwargs): self._model_path=str(path)
 def get_providers(self): return ['CPUExecutionProvider']
 def run(self,outputs,inputs,*args,**kwargs):
  if inputs.get('fail'): raise ValueError('private tensor content must not appear')
  return ['native unchanged result']
original=Session.run
with tempfile.TemporaryDirectory() as d:
 p=pathlib.Path(d)/'det.onnx';p.write_bytes(b'actual fixture model bytes')
 trace=worker.NativeInferenceReceipts(pathlib.Path(d),max_calls=2)
 trace.install_onnx(Session)
 s=Session(p)
 assert s.run(None,{'tensor':'SECRET'})==['native unchanged result']
 try:s.run(None,{'fail':True})
 except ValueError:pass
 else:assert False,'native exception must propagate'
 try:s.run(None,{})
 except RuntimeError as e:assert 'RECEIPT_LIMIT' in str(e)
 else:assert False,'overflow must not execute an unrecorded inference'
 trace.close()
 assert Session.run is original
 calls=trace.calls
 assert len(calls)==2
 assert [c['status'] for c in calls]==['SUCCEEDED','FAILED']
 assert calls[0]['actualArtifact']['sha256']==hashlib.sha256(p.read_bytes()).hexdigest()
 assert calls[0]['providers']==['CPUExecutionProvider']
 assert calls[0]['usage'] is None and calls[0]['effort'] is None
 assert calls[1]['error']=={'code':'NATIVE_INFERENCE_FAILED','type':'ValueError'}
 assert all(c['elapsedMs']>=0 and c['finishedAt'] and c['startedAt'] for c in calls)
 serialized=json.dumps(calls)
 assert 'SECRET' not in serialized and 'private tensor' not in serialized
 journal=(pathlib.Path(d)/'model-calls.jsonl').read_text()
 assert len(journal.splitlines())==4
 print(json.dumps({'count':len(calls),'coverage':trace.coverage()}))`;
 const result=JSON.parse(execFileSync('work/windows-package/launch-20261012-1/python/python.exe',['-c',code],{encoding:'utf8',windowsHide:true}));
 assert.equal(result.count,2);assert.equal(result.coverage.complete,false);assert.ok(result.coverage.gaps.includes('TORCH_LAYOUT_TABLE_CALLS_UNINSTRUMENTED'));
});

test('interrupted receipt projection preserves settled calls and marks unobserved completion without fabricated timing or leaking malformed content',async()=>{
 assert.equal(typeof journalModule.readNativeInferenceJournal,'function','journal projection must retain interrupted model work');
 const dir=mkdtempSync(join(tmpdir(),'siftwing-native-journal-'));
 const call={id:1,operation:'onnxruntime.InferenceSession.run',requestedArtifact:null,actualArtifact:null,backend:'onnxruntime',providers:['CPUExecutionProvider'],device:'cpu',providerScope:'session-enabled-providers-not-per-node-placement',effort:null,limits:null,usage:null,cacheHit:null,startedAt:'2026-10-12T00:00:00+00:00',finishedAt:null,elapsedMs:null,status:'RUNNING',error:null};
 try{
  writeFileSync(join(dir,'model-calls.jsonl'),[JSON.stringify({event:'started',...call}),JSON.stringify({event:'settled',...call,status:'SUCCEEDED',finishedAt:'2026-10-12T00:00:01+00:00',elapsedMs:1000}),JSON.stringify({event:'started',...call,id:2}),'{"event":'].join('\n'));
  const receipt=journalModule.readNativeInferenceJournal(dir);
  assert.equal(receipt.modelCalls[0].status,'SUCCEEDED');assert.equal(receipt.modelCalls[1].status,'INTERRUPTED');assert.equal(receipt.modelCalls[1].elapsedMs,null);assert.equal(receipt.modelCalls[1].finishedAt,null);assert.equal(receipt.modelCallsComplete,false);assert.ok(receipt.modelCallCoverage.gaps.includes('JOURNAL_TRUNCATED'));
  const rows=new Map(),platform={dataDir:dir,listRuns:()=>[...rows.values()],getRun:id=>rows.get(id),save(kind,row){rows.set(row.id,row);return row;}};
  const documents={async process(args,{runId}){this.failed={documentId:'Dfixture',evidenceId:'Efixture',originalBytesHash:'fixturehash',runId,status:'FAILED',receipt};throw Object.assign(Error('operator cancellation fixture'),{code:'CANCELLED',documentId:'Dfixture'});},get(){return this.failed;}};
  const jobs=createDocumentJobs({platform,documents,evidenceStore:{get:()=>({id:'Efixture',bytesHash:'fixturehash'}),readBytes:()=>Buffer.from('%PDF-fixture')}});
  const run=jobs.create({evidenceId:'Efixture'});await new Promise(resolve=>setImmediate(resolve));
  try{assert.equal(jobs.get(run.id).status,'FAILED');assert.deepEqual(jobs.get(run.id).receipt,receipt,'existing document_get projection must preserve interruption receipts');}finally{await jobs.close();}
  writeFileSync(join(dir,'model-calls.jsonl'),JSON.stringify({event:'started',...call,secret:'must-not-leak'}));
  const invalid=journalModule.readNativeInferenceJournal(dir);assert.deepEqual(invalid.modelCalls,[]);assert.ok(invalid.modelCallCoverage.gaps.includes('JOURNAL_INVALID'));assert.ok(!JSON.stringify(invalid).includes('must-not-leak'));
 }finally{rmSync(dir,{recursive:true});}
});

test('logical Torch hooks count actual model forward/predict rather than aggregate preprocessing or supplied predictions',()=>{
 const code=String.raw`import sys,json,tempfile,pathlib
sys.path.insert(0,'packages/documents')
import worker
assert hasattr(worker.NativeInferenceReceipts,'attach_torch_model'), 'actual Torch model invocation needs receipt boundary'
class Model:
 def forward(self,value): return value+1
 def predict(self,value,max_steps,beam_size):
  if value<0: raise ValueError('private model input')
  return value*2
with tempfile.TemporaryDirectory() as d:
 p=pathlib.Path(d)/'model.safetensors';p.write_bytes(b'weights')
 trace=worker.NativeInferenceReceipts(pathlib.Path(d))
 model=Model();original=model.forward
 trace.attach_torch_model(model,'forward',dict(requestedModel='native-layout',requestedArtifacts=[trace.artifact(p)],actualArtifacts=[trace.artifact(p)],device='cpu'), 'docling.layout.forward')
 assert model.forward(2)==3
 trace.attach_torch_model(model,'predict',dict(requestedModel='native-table',requestedArtifacts=[trace.artifact(p)],actualArtifacts=[trace.artifact(p)],device='cpu'), 'docling.tableformer.predict')
 assert model.predict(2,10,1)==4
 try:model.predict(-1,10,1)
 except ValueError:pass
 assert len(trace.calls)==3
 assert trace.calls[1]['limits']=={'maxSteps':10,'beamSize':1}
 assert trace.calls[2]['status']=='FAILED'
 assert all(c['usage'] is None and c['backend']=='torch' for c in trace.calls)
 trace.close();assert model.forward==original
 # Exercise the actual initialize/load attachment glue against native protocol fixtures.
 from types import SimpleNamespace
 class Engine:
  def __init__(self):self._repo_id='fixture/layout';self._device='cpu'
  def _resolve_model_folder(self,**kwargs):return pathlib.Path(d)
  def initialize(self):
   folder=self._resolve_model_folder();self._model=Model();self._model.config=SimpleNamespace(_name_or_path=str(folder),model_type='native-layout')
 class Table:
  def __init__(self):
   self._model=Model();self._model_type='native-table';self._device='cpu';module.load_model(self._model,p)
 module=SimpleNamespace(TFPredictor=Table,load_model=lambda model,path:None)
 trace=worker.NativeInferenceReceipts(pathlib.Path(d));trace.install_torch(Engine,module)
 engine=Engine();engine.initialize();assert engine._model.forward(3)==4
 table=Table();assert table._model.predict(4,20,2)==8
 assert len(trace.calls)==2 and all(c['actualArtifacts'] for c in trace.calls)
 assert all(c['actualModel'] is None and c['nativeModelType'] for c in trace.calls), 'native architecture is not an exact actual model ID'
 trace.close()
 print(json.dumps({'calls':trace.calls}))`;
 const result=JSON.parse(execFileSync('work/windows-package/launch-20261012-1/python/python.exe',['-c',code],{encoding:'utf8',windowsHide:true}));
 assert.deepEqual(result.calls.map(c=>c.operation),['docling.layout.forward','docling.tableformer.predict']);
});
