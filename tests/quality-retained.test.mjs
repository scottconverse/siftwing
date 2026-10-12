import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { measureRetainedQuality, measureDocumentReceipt, textErrorMetrics, measureTextOrder } from '../scripts/quality-retained.mjs';

test('document receipt measurement counts Unicode edits and rejects tampered pins or missing and duplicate pages', () => {
  assert.equal(textErrorMetrics('e\u0301 😀','é 😀').literalCharacters.edits,0);
  assert.equal(textErrorMetrics('A 😀','A 😎').cer.edits,1);
  assert.equal(textErrorMetrics('alpha beta','alpha').wer.edits,1);
  assert.equal(textErrorMetrics('alpha','alpha beta').wer.edits,1);
  assert.equal(textErrorMetrics('Alpha!','alpha!').wer.edits,1);
  assert.equal(textErrorMetrics('a  b','a\nb').cer.edits,0);
  assert.deepEqual(textErrorMetrics('','x').cer,{edits:1,referenceUnits:0,observedUnits:1,rate:null});
  assert.equal(measureTextOrder(['$900.00','TOTAL','$900.00'],'$900.00\nTOTAL\n$900.00').inOrder,true);
  assert.equal(measureTextOrder(['$900.00','TOTAL','$900.00'],'$900.00\nTOTAL').inOrder,false);
  assert.equal(measureTextOrder(['first','second'],'second first').inOrder,false);
  assert.equal(measureTextOrder(['missing'],'').allPresent,false);
  assert.equal(measureTextOrder([],'observed extras').inOrder,null);
  assert.equal(measureTextOrder(['e\u0301  😀'],'é\n😀').inOrder,true);
  const root=mkdtempSync(join(tmpdir(),'siftwing-document-quality-')),data=join(root,'data'),doc=join(data,'documents','Dfixture'),receiptPath=join(root,'receipt.json'),hash=value=>createHash('sha256').update(value).digest('hex');
  mkdirSync(doc,{recursive:true});
  const pdf='%PDF synthetic',content={synthetic:true,pages:Array.from({length:6},(_,i)=>({page:i+1,kind:'text',lines:['é 😀'],criticalFacts:{value:'é 😀'}}))};
  content.pages[5]={page:6,kind:'table-and-form-text',heading:'é 😀',table:[['Item','Amount'],['A','$50']],form:[],criticalFacts:{value:'$50'}};
  const regions=content.pages[5].table.flatMap((row,r)=>row.map((text,c)=>({page:6,id:`cell-${r}-${c}`,row:r,column:c,text,bboxPdfTopLeft:[10+c*100,10+r*30,110+c*100,40+r*30]})));
  const relationships={page:6,rows:2,columns:2,headerRow:0,rowHeaderColumn:0,cells:regions.map(r=>({regionId:r.id,row:r.row,column:r.column,text:r.text,columnHeader:content.pages[5].table[0][r.column],rowHeader:content.pages[5].table[r.row][0]}))};
  const contentBytes=JSON.stringify(content),manifest={synthetic:true,pageCount:6,pdf:'source.pdf',render:{scale:2,dimensions:[1224,1584]},regions,tableRelationships:relationships,hashes:{'content.json':hash(contentBytes),'source.pdf':hash(pdf)}};
  const manifestBytes=JSON.stringify(manifest);writeFileSync(join(root,'content.json'),contentBytes);writeFileSync(join(root,'manifest.json'),manifestBytes);writeFileSync(join(root,'source.pdf'),pdf);writeFileSync(join(doc,'original.pdf'),pdf);
  const targets=join(root,'targets');mkdirSync(targets);writeFileSync(join(targets,'targets.toml'),'version = 1');writeFileSync(join(targets,'manifest.json'),JSON.stringify({targets:'targets.toml',fileHashes:{'targets.toml':hash('version = 1')}}));
  let text='';const passages=[];const pages=content.pages.map(p=>{const embedded=p.table?[p.heading,...p.table.flat()].join('\n'):'é 😀';text+=`\n\n[Page ${p.page} — embedded]\n`;const start=text.length;text+=embedded;passages.push({page:p.page,method:'embedded',start,end:text.length,text:embedded});writeFileSync(join(doc,`page-${p.page}.png`),'image');return {page:p.page,outcome:'extracted',embeddedText:embedded,ocrText:'',image:{file:`page-${p.page}.png`,sha256:hash('image')}};});
  const receipt={ok:true,finishedAt:'2026-10-12T00:00:01Z',dataDir:data,pins:{manifest:hash(manifestBytes),content:hash(contentBytes),pdf:hash(pdf)},source:{bytesHash:hash(pdf)},run:{id:'run',documentId:'Dfixture',evidenceId:'source',originalBytesHash:hash(pdf),status:'SUCCEEDED',finishedAt:'2026-10-12T00:00:01Z'},document:{jobId:'run',documentId:'Dfixture',evidenceId:'source',originalBytesHash:hash(pdf),executionStatus:'SUCCEEDED',ledger:{totalPages:6,pages},text,passages}};
  const options={fixtureDirectory:root,targetsDirectory:targets};
  const cells=regions.map(r=>({start_row_offset_idx:r.row,end_row_offset_idx:r.row+1,start_col_offset_idx:r.column,end_col_offset_idx:r.column+1,row_span:1,col_span:1,text:r.text,column_header:r.row===0,row_header:false,bbox:{l:r.bboxPdfTopLeft[0]+5,t:r.bboxPdfTopLeft[1]+5,r:r.bboxPdfTopLeft[2]-5,b:r.bboxPdfTopLeft[3]-5,coord_origin:'TOPLEFT'}}));
  const table={data:{num_rows:2,num_cols:2,table_cells:cells,grid:[cells.slice(0,2),cells.slice(2)]},provenance:[{page_no:6,bbox:{l:10,t:10,r:210,b:70,coord_origin:'TOPLEFT'}}]};receipt.document.tables=[table];
  const freeze=()=>{const bytes=JSON.stringify(receipt);writeFileSync(receiptPath,bytes);return {...options,receiptSha256:hash(bytes)};};
  try {let pin=freeze();const result=measureDocumentReceipt(receiptPath,pin);assert.equal(result.summary.allPageExtraction.cer.edits,0);assert.equal(result.denominators.pages,6);assert.equal(result.acceptance,false);
    const measured=()=>measureDocumentReceipt(receiptPath,freeze()).results[5].nativeTableRelationships.main;
    assert.equal(result.results[5].nativeTableRelationships.main.verified,true);assert.equal(measured().columnHeaderAssociationsVerified,true);assert.equal(measured().rowIndexLabelAssociationsVerified,true);assert.equal(measured().rowHeaderFlagsVerified,false);
    [cells[2].start_col_offset_idx,cells[3].start_col_offset_idx]=[1,0];[cells[2].end_col_offset_idx,cells[3].end_col_offset_idx]=[2,1];
    assert.equal(measured().verified,false);assert.equal(measureDocumentReceipt(receiptPath,freeze()).summary.allPageExtraction.cer.edits,0);
    [cells[2].start_col_offset_idx,cells[3].start_col_offset_idx]=[0,1];[cells[2].end_col_offset_idx,cells[3].end_col_offset_idx]=[1,2];
    const previous=cells[2].bbox.l;cells[2].bbox.l=-1;assert.equal(measured().verified,false);cells[2].bbox.l=previous;
    cells[2].bbox.coord_origin='BOTTOMLEFT';assert.equal(measured().verified,false);cells[2].bbox.coord_origin='TOPLEFT';
    cells[2].row_span=2;assert.equal(measured().verified,false);cells[2].row_span=1;
    cells[0].column_header=false;assert.equal(measured().columnHeaderAssociationsVerified,false);cells[0].column_header=true;
    receipt.document.tables=[table,structuredClone(table)];assert.equal(measured().uniqueCandidate,false);receipt.document.tables=[table];
    table.provenance[0].page_no=5;assert.equal(measured().uniqueCandidate,false);table.provenance[0].page_no=6;
    cells.push(structuredClone(cells[2]));assert.equal(measured().verified,false);cells.pop();
    const missing=cells.pop();assert.equal(measured().verified,false);cells.push(missing);
    writeFileSync(receiptPath,JSON.stringify({...receipt,ok:false}));assert.throws(()=>measureDocumentReceipt(receiptPath,pin),/SHA-256 mismatch/);
    receipt.pins.content=hash('wrong');assert.throws(()=>measureDocumentReceipt(receiptPath,freeze()),/pin mismatch/);receipt.pins.content=hash(contentBytes);
    receipt.document.ledger.pages=pages.slice(0,5);assert.throws(()=>measureDocumentReceipt(receiptPath,freeze()),/denominator/);
    receipt.document.ledger.pages=[pages[0],pages[0],...pages.slice(2)];assert.throws(()=>measureDocumentReceipt(receiptPath,freeze()),/denominator/);
    receipt.document.ledger.pages=pages;writeFileSync(join(doc,'page-1.png'),'altered');assert.throws(()=>measureDocumentReceipt(receiptPath,freeze()),/image hash/);
  } finally {rmSync(root,{recursive:true});}
});

test('retained measurement rejects altered bytes and hash-bound errata while exposing unscored denominators', () => {
  const directory = mkdtempSync(join(tmpdir(), 'siftwing-retained-quality-'));
  const hash = value => createHash('sha256').update(value).digest('hex');
  const html = '<html><body><main><p>Council approved the recreation proposal.</p></main></body></html>';
  const raw = '<p>Council approved the recreation proposal.</p>';
  const start = html.indexOf(raw), end = start + raw.length;
  const baseline = { split: 'baseline', entries: [{ id: 'B1', question: 'What recreation proposal did Council approve?', locators: [
    { sourceId: 'source', kind: 'utf8-original-byte-span', start, end, exactRawText: 'wrong encoding' },
    { sourceId: 'source', kind: 'retained-page-image', page: 1 },
  ] }] };
  const baselineText = JSON.stringify(baseline);
  const correction = { file: 'baseline.json', fileSha256: hash(baselineText), entryId: 'B1', sourceId: 'source', sourceSha256: hash(html), start, end,
    field: 'exactRawText', originalFieldSha256: hash('wrong encoding'), replacement: raw, replacementBytesSha256: hash(raw) };
  const manifest = { corpusVersion: 'fixture', baselineQuestions: 1, targets: 'targets.toml', sources: [{ id: 'source', path: 'source.html', sha256: hash(html), bytes: Buffer.byteLength(html), sourceUrl: 'https://example.test/' }], fileHashes: {} };
  function write(path, text) { writeFileSync(join(directory, path), text); manifest.fileHashes[path] = hash(text); }
  function freeze(correctionValue) {
    write('errata.json', JSON.stringify({ entries: [correctionValue] }));
    manifest.annotationErrata = { path: 'errata.json', sha256: manifest.fileHashes['errata.json'] };
    writeFileSync(join(directory, 'manifest.json'), JSON.stringify(manifest));
  }
  try {
    write('source.html', html); write('baseline.json', baselineText); write('targets.toml', 'version = 1'); freeze(correction);
    const report = measureRetainedQuality(directory);
    assert.equal(report.denominators.allLocators, 2);
    assert.equal(report.denominators.nonHtmlUnmeasuredLocators, 1);
    assert.equal(report.resultsSummary.baselineErrataApplied, 1);
    assert.equal(report.resultsSummary.extractionRetained, 1);
    assert.equal(report.qualityGatePassed, false);
    writeFileSync(join(directory, 'source.html'), html + 'tampered');
    assert.throws(() => measureRetainedQuality(directory), /Hash mismatch/);
    writeFileSync(join(directory, 'source.html'), html);
    freeze({ ...correction, originalFieldSha256: hash('unrelated annotation') });
    assert.throws(() => measureRetainedQuality(directory), /errata guard mismatch/);
    freeze(correction);
    manifest.sources[0].path = '../outside.html';
    writeFileSync(join(directory, 'manifest.json'), JSON.stringify(manifest));
    assert.throws(() => measureRetainedQuality(directory));
  } finally { rmSync(directory, { recursive: true }); }
});
