// Offline measurement glue over the retained Wigolo extractor and Wagalo selector.
import { readFileSync, realpathSync, writeFileSync, statSync } from 'node:fs';
import { resolve, relative, isAbsolute, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import TOML from '@iarna/toml';
import { parseHTML } from 'linkedom';
import { extractText } from '../packages/extraction/index.ts';
import { selectPassages } from '../packages/research/passage.ts';

const repository = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
// Reused from work/measure-baseline-html-retention.mjs: compare visible words,
// excluding Markdown destinations. This is textual retention, never entailment.
const normalize = text => text.replace(/\[([^\]]*)\]\((?:[^()]|\([^()]*\))*\)/g, '$1')
  .normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

export function measureRetainedQuality(corpusDirectory = resolve(repository, 'fixtures/quality/portable-v6')) {
  const root = realpathSync(corpusDirectory);
  const consumed = {};
  function contained(path) {
    if (typeof path !== 'string' || !path || isAbsolute(path) || /^[a-z]+:/i.test(path)) throw Error('Corpus path must be relative');
    const target = realpathSync(resolve(root, path));
    const rel = relative(root, target);
    if (rel === '..' || rel.startsWith('../') || rel.startsWith('..\\') || isAbsolute(rel)) throw Error('Corpus path escapes root');
    return target;
  }
  const manifestBytes = readFileSync(contained('manifest.json'));
  const manifest = JSON.parse(manifestBytes);
  function pinned(path, expected = manifest.fileHashes?.[path]) {
    if (!/^[a-f0-9]{64}$/.test(expected ?? '')) throw Error(`Missing hash pin: ${path}`);
    const bytes = readFileSync(contained(path));
    if (hash(bytes) !== expected || (manifest.fileHashes?.[path] && manifest.fileHashes[path] !== expected)) throw Error(`Hash mismatch: ${path}`);
    consumed[path] = { sha256: expected, bytes: bytes.length };
    return bytes;
  }
  const baselineBytes = pinned('baseline.json');
  const baseline = JSON.parse(baselineBytes);
  if (baseline.split !== 'baseline' || baseline.entries.length !== manifest.baselineQuestions) throw Error('Baseline denominator mismatch');
  const targets = TOML.parse(pinned(manifest.targets).toString('utf8'));
  const errata = manifest.annotationErrata
    ? JSON.parse(pinned(manifest.annotationErrata.path, manifest.annotationErrata.sha256)) : { entries: [] };
  const baselineErrata = errata.entries.filter(entry => entry.file === 'baseline.json');
  const applied = new Set();
  const sources = new Map();
  const results = [];
  for (const entry of baseline.entries) {
    for (const locator of entry.locators ?? []) {
      const result = { questionId: entry.id, sourceId: locator.sourceId, kind: locator.kind,
        extractionRetained: null, selectedPassagesRetained: null };
      if (locator.kind !== 'utf8-original-byte-span') {
        results.push({ ...result, reason: 'NON_HTML_LOCATOR_UNMEASURED' });
        continue;
      }
      let source = sources.get(locator.sourceId);
      if (!source) {
        const declared = manifest.sources.find(source => source.id === locator.sourceId);
        if (!declared) throw Error(`Undeclared source: ${locator.sourceId}`);
        const bytes = pinned(declared.path, declared.sha256);
        if (bytes.length !== declared.bytes) throw Error(`Source byte count mismatch: ${locator.sourceId}`);
        const extracted = extractText(bytes.toString('utf8'), declared.finalUrl ?? declared.sourceUrl);
        source = { bytes, extracted, sha256: declared.sha256 };
        sources.set(locator.sourceId, source);
      }
      if (!Number.isInteger(locator.start) || !Number.isInteger(locator.end) || locator.start < 0 || locator.end <= locator.start || locator.end > source.bytes.length) throw Error('Invalid byte span');
      const original = source.bytes.subarray(locator.start, locator.end).toString('utf8');
      const corrections = baselineErrata.filter(e => e.entryId === entry.id && e.sourceId === locator.sourceId && e.start === locator.start && e.end === locator.end);
      if (corrections.length > 1) throw Error('Ambiguous annotation errata');
      let annotation = locator.exactRawText;
      if (corrections.length) {
        const correction = corrections[0];
        if (correction.field !== 'exactRawText' || correction.fileSha256 !== hash(baselineBytes)
          || correction.sourceSha256 !== source.sha256 || correction.originalFieldSha256 !== hash(annotation)
          || correction.replacementBytesSha256 !== hash(correction.replacement) || correction.replacement !== original) throw Error('Annotation errata guard mismatch');
        annotation = correction.replacement;
        applied.add(correction);
      }
      if (annotation !== original) throw Error(`Frozen byte span mismatch: ${entry.id}`);
      const { document } = parseHTML('<html><body>' + original + '</body></html>');
      const visible = normalize(document.body.textContent ?? '');
      const detail = { ...result, start: locator.start, end: locator.end, sourceSha256: source.sha256,
        originalAnnotationMatched: locator.exactRawText === original, errataApplied: corrections.length === 1 };
      if (!visible) {
        results.push({ ...detail, reason: 'ATTRIBUTE_OR_MARKUP_ONLY_LOCATOR' });
        continue;
      }
      const passages = selectPassages(source.extracted.text, entry.question);
      if (passages.some(p => source.extracted.text.slice(p.start, p.end) !== p.text)) throw Error('Selected passage offset mismatch');
      results.push({ ...detail, extractionMethod: source.extracted.method,
        extractionRetained: normalize(source.extracted.text).includes(visible),
        selectedPassagesRetained: passages.some(p => normalize(p.text).includes(visible)),
        selectedPassageCount: passages.length });
    }
  }
  if (applied.size !== baselineErrata.length) throw Error('Unmatched baseline errata');
  const eligible = results.filter(r => r.extractionRetained !== null);
  const metadata = results.filter(r => r.reason === 'ATTRIBUTE_OR_MARKUP_ONLY_LOCATOR');
  const nonHtml = results.filter(r => r.reason === 'NON_HTML_LOCATOR_UNMEASURED');
  let revision = null;
  try { revision = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repository, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch {}
  return {
    schemaVersion: 1, measuredAt: new Date().toISOString(),
    scope: 'Baseline normalized visible HTML snippet retention through extraction and per-source default passage selection for original questions; not semantic support, discovery, OCR, precision, source recall or acceptance',
    corpusVersion: manifest.corpusVersion, manifestSha256: hash(manifestBytes), consumedFiles: consumed, targets,
    runtime: { revision, revisionScope: 'HEAD identifier only; current source hashes identify uncommitted runtime',
      sourceHashes: Object.fromEntries(['packages/extraction/index.ts', 'packages/research/passage.ts', 'packages/research/paragraphs.ts', 'scripts/quality-retained.mjs'].map(path => [path, hash(readFileSync(resolve(repository, path)))])),
      selectorOptions: 'default maxPassages=5 maxChars=3600 chunkChars=550; independently per question/source' },
    holdoutRead: false, networkRequests: 0, modelCalls: 0, ocrCalls: 0, qualityGatePassed: false,
    denominators: { baselineQuestions: baseline.entries.length, allLocators: results.length,
      htmlLocators: eligible.length + metadata.length, eligibleVisibleHtmlLocators: eligible.length,
      metadataOnlyHtmlLocators: metadata.length, nonHtmlUnmeasuredLocators: nonHtml.length,
      htmlQuestions: new Set(results.filter(r => r.kind === 'utf8-original-byte-span').map(r => r.questionId)).size,
      eligibleHtmlQuestions: new Set(eligible.map(r => r.questionId)).size, htmlSources: sources.size },
    resultsSummary: { extractionRetained: eligible.filter(r => r.extractionRetained).length,
      selectedPassagesRetained: eligible.filter(r => r.selectedPassagesRetained).length,
      baselineErrataApplied: applied.size, nonBaselineErrataNotApplied: errata.entries.length - baselineErrata.length },
    results,
  };
}

// Missing upstream capability: bounded Unicode edit distance; no tolerant fact repair.
export function textErrorMetrics(reference, observed) {
  function distance(a,b) {
    if(a.length*b.length>10000000)throw Error('Edit-distance work budget exceeded');
    let previous=Array.from({length:b.length+1},(_,i)=>i);
    for(let i=1;i<=a.length;i++){const current=[i];for(let j=1;j<=b.length;j++)current[j]=Math.min(previous[j]+1,current[j-1]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1));previous=current;}
    const edits=previous[b.length];return {edits,referenceUnits:a.length,observedUnits:b.length,rate:a.length?edits/a.length:null};
  }
  const nfc=value=>value.normalize('NFC'),space=value=>nfc(value).replace(/\s+/gu,' ').trim();
  return {literalCharacters:distance(Array.from(nfc(reference)),Array.from(nfc(observed))),cer:distance(Array.from(space(reference)),Array.from(space(observed))),wer:distance(space(reference)?space(reference).split(' '):[],space(observed)?space(observed).split(' '):[])};
}

export function measureTextOrder(expectedLines, observed) {
  const normalize=value=>value.normalize('NFC').replace(/\s+/gu,' ').trim();
  const expected=expectedLines.map(normalize).filter(Boolean),text=normalize(observed);
  if(!expected.length)return {scope:'Sequential nonoverlapping exact strings in whitespace-normalized NFC channel; case and punctuation retained',allPresent:null,inOrder:null,positions:[]};
  let cursor=0;const positions=expected.map(value=>{const position=text.indexOf(value,cursor);if(position>=0)cursor=position+value.length;return {value,position};});
  return {scope:'Sequential nonoverlapping exact strings in whitespace-normalized NFC channel; case and punctuation retained',allPresent:expected.every(value=>text.includes(value)),inOrder:positions.every(p=>p.position>=0),positions};
}

// Docling's preserved PDF cells supply geometry; upstream HTML table helpers do not.
function measureNativeTables(tables, authored, manifest) {
  if(!authored.table)return null;
  if(!Array.isArray(tables)||tables.length>1000)throw Error('Malformed native table budget');
  const normalize=value=>value.normalize('NFC').replace(/\s+/gu,' ').trim();
  const width=manifest.render?.dimensions?.[0]/manifest.render?.scale,height=manifest.render?.dimensions?.[1]/manifest.render?.scale;
  const valid=box=>Array.isArray(box)&&box.length===4&&box.every(Number.isFinite)&&box[0]>=0&&box[1]>=0&&box[0]<box[2]&&box[1]<box[3]&&box[2]<=width&&box[3]<=height;
  const contains=(outer,inner)=>valid(outer)&&valid(inner)&&outer[0]<=inner[0]&&outer[1]<=inner[1]&&inner[2]<=outer[2]&&inner[3]<=outer[3];
  const boxOf=box=>box?.coord_origin==='TOPLEFT'?[box.l,box.t,box.r,box.b]:box?.coord_origin==='BOTTOMLEFT'?[box.l,height-box.t,box.r,height-box.b]:null;
  const records=tables.map((table,index)=>({index,table,provenance:(table.provenance??[]).map(p=>({page:p.page_no,box:boxOf(p.bbox)}))}));
  function measure(kind,expected,regions,headerRow=null,rowHeaderColumn=null) {
    const rows=expected.length,columns=expected[0]?.length;
    const candidates=records.filter(r=>r.table.data?.num_rows===rows&&r.table.data?.num_cols===columns&&r.provenance.length===1&&r.provenance[0].page===authored.page&&valid(r.provenance[0].box));
    const result={kind,expectedCells:rows*columns,candidateIndexes:candidates.map(r=>r.index),uniqueCandidate:candidates.length===1,cells:[],verified:false,columnHeaderAssociationsVerified:false,rowIndexLabelAssociationsVerified:false,rowHeaderFlagsVerified:false,interactiveFormVerified:false};
    if(candidates.length!==1)return result;
    const record=candidates[0],data=record.table.data,native=data.table_cells;
    result.provenance=record.provenance;
    if(!Array.isArray(native)||native.length>10000)return result;
    result.nativeCellCount=native.length;
    result.unexpectedCells=native.filter(c=>!Number.isInteger(c.start_row_offset_idx)||!Number.isInteger(c.start_col_offset_idx)||c.start_row_offset_idx<0||c.start_row_offset_idx>=rows||c.start_col_offset_idx<0||c.start_col_offset_idx>=columns).length;
    for(let row=0;row<rows;row++)for(let column=0;column<columns;column++){
      const matching=native.filter(c=>c.start_row_offset_idx===row&&c.start_col_offset_idx===column),cell=matching.length===1?matching[0]:null;
      const region=regions.filter(r=>r.row===row&&r.column===column),regionBox=region.length===1?region[0].bboxPdfTopLeft:null,box=cell?.bbox?.coord_origin==='TOPLEFT'?boxOf(cell.bbox):null,value=expected[row][column];
      const exactOffsets=!!cell&&cell.end_row_offset_idx===row+1&&cell.end_col_offset_idx===column+1&&cell.row_span===1&&cell.col_span===1;
      const grid=data.grid?.[row]?.[column];
      const gridConsistent=!!cell&&!!grid&&JSON.stringify(grid)===JSON.stringify(cell);
      const columnHeaderFlag=!!cell&&typeof cell.column_header==='boolean'&&cell.column_header===(headerRow!==null&&row===headerRow);
      result.cells.push({row,column,expected:value,observed:cell?.text??null,matches:matching.length,literalExact:cell?.text===value,whitespaceNormalizedExact:typeof cell?.text==='string'&&normalize(cell.text)===normalize(value),exactOffsets,gridConsistent,columnHeaderFlag,nativeRowHeader:cell?.row_header??null,box,regionBox,insideAuthoredRegion:contains(regionBox,box),insidePageAndTable:contains(record.provenance[0].box,box),expectedColumnHeader:headerRow===null?null:expected[headerRow][column],expectedRowLabel:rowHeaderColumn===null?null:expected[row][rowHeaderColumn]});
    }
    result.verified=native.length===rows*columns&&result.unexpectedCells===0&&result.cells.every(c=>c.matches===1&&c.whitespaceNormalizedExact&&c.exactOffsets&&c.gridConsistent&&c.insideAuthoredRegion&&c.insidePageAndTable);
    result.columnHeaderAssociationsVerified=headerRow!==null&&result.verified&&result.cells.every(c=>c.columnHeaderFlag);
    result.rowIndexLabelAssociationsVerified=rowHeaderColumn!==null&&result.verified;
    result.rowHeaderFlagsVerified=rowHeaderColumn!==null&&result.verified&&result.cells.every(c=>typeof c.nativeRowHeader==='boolean'&&c.nativeRowHeader===(c.column===rowHeaderColumn));
    return result;
  }
  const relationships=manifest.tableRelationships;
  if(!relationships||relationships.page!==authored.page||relationships.rows!==authored.table.length||relationships.columns!==authored.table[0].length)throw Error('Frozen table relationships missing or inconsistent');
  const gridRegions=(manifest.regions??[]).filter(r=>r.page===authored.page&&Number.isInteger(r.row)&&Number.isInteger(r.column));
  if(relationships.cells?.length!==authored.table.flat().length||relationships.cells.some(c=>c.text!==authored.table[c.row]?.[c.column]||c.columnHeader!==authored.table[relationships.headerRow]?.[c.column]||c.rowHeader!==authored.table[c.row]?.[relationships.rowHeaderColumn]||gridRegions.filter(r=>r.id===c.regionId&&r.row===c.row&&r.column===c.column).length!==1))throw Error('Frozen table cell relationships inconsistent');
  const main=measure('authored-data-table',authored.table,gridRegions,relationships.headerRow,relationships.rowHeaderColumn);
  const formRegions=(authored.form??[]).flatMap((pair,row)=>pair.map((value,column)=>{const region=(manifest.regions??[]).filter(r=>r.page===authored.page&&r.id===`${column?'value':'label'}-${row}-0`);return region.length===1?{...region[0],row,column}:null;})).filter(Boolean);
  const printedForm=authored.form?measure('printed-label-value-layout',authored.form,formRegions):null;
  const accounted=new Set([...main.candidateIndexes,...(printedForm?.candidateIndexes??[])]);
  return {scope:'Frozen synthetic native table positions, unit spans, header flags and authored PDF geometry; no semantic or interactive-form certification',nativeTables:records.map(r=>({index:r.index,rows:r.table.data?.num_rows,columns:r.table.data?.num_cols,cellCount:r.table.data?.table_cells?.length,provenance:r.provenance})),unmatchedTableIndexes:records.filter(r=>!accounted.has(r.index)).map(r=>r.index),main,printedForm};
}

export function measureDocumentReceipt(receiptPath, options={}) {
  const root=realpathSync(options.fixtureDirectory??resolve(repository,'fixtures/quality/owned-hard-pages-v1'));
  const consumed={};
  function read(path,label,max=8000000){if(statSync(path).size>max)throw Error('Input byte budget exceeded');const bytes=readFileSync(path);consumed[label]={sha256:hash(bytes),bytes:bytes.length};return bytes;}
  const receiptBytes=read(resolve(receiptPath),'nativeReceipt');
  if(!/^[a-f0-9]{64}$/.test(options.receiptSha256??'')||hash(receiptBytes)!==options.receiptSha256)throw Error('Receipt SHA-256 mismatch');
  const input=JSON.parse(receiptBytes);
  const manifest=JSON.parse(read(resolve(root,'manifest.json'),'manifest'));
  function pinned(path){const target=realpathSync(resolve(root,path)),rel=relative(root,target);if(isAbsolute(rel)||rel.startsWith('..'))throw Error('Fixture path escapes root');const bytes=read(target,path,50000000);if(hash(bytes)!==manifest.hashes?.[path])throw Error('Fixture hash mismatch');return bytes;}
  const content=JSON.parse(pinned('content.json'));const pdf=pinned(manifest.pdf);
  if(manifest.pageCount!==6||content.pages?.length!==6||content.pages.some((p,i)=>p.page!==i+1)||!manifest.synthetic||!content.synthetic)throw Error('Frozen page denominator mismatch');
  if(input.pins?.manifest!==consumed.manifest.sha256||input.pins?.content!==consumed['content.json'].sha256||input.pins?.pdf!==hash(pdf))throw Error('Receipt pin mismatch');
  const targetsRoot=resolve(options.targetsDirectory??resolve(repository,'fixtures/quality/portable-v6'));
  const targetsManifest=JSON.parse(read(resolve(targetsRoot,'manifest.json'),'targetsManifest'));
  const targetsBytes=read(resolve(targetsRoot,targetsManifest.targets),'targets');
  if(hash(targetsBytes)!==targetsManifest.fileHashes?.[targetsManifest.targets])throw Error('Targets hash mismatch');
  const document=input.document,run=input.run;
  if(input.ok!==true||run?.status!=='SUCCEEDED'||!run.finishedAt||!input.finishedAt||document?.executionStatus!=='SUCCEEDED'||document.jobId!==run.id||document.documentId!==run.documentId||document.evidenceId!==run.evidenceId||document.originalBytesHash!==hash(pdf)||run.originalBytesHash!==hash(pdf)||input.source?.bytesHash!==hash(pdf))throw Error('Unsettled or mismatched native job');
  const pages=document.ledger?.pages;
  if(document.ledger?.totalPages!==6||pages?.length!==6||pages.some((p,i)=>p.page!==i+1))throw Error('Native page denominator or order mismatch');
  const directory=realpathSync(resolve(input.dataDir,'documents',document.documentId));
  if(hash(read(resolve(directory,'original.pdf'),'retainedOriginal',50000000))!==hash(pdf))throw Error('Retained original hash mismatch');
  let assembled='',expectedPassages=[];
  for(const page of pages){
    if(!['extracted','uncertain','failed'].includes(page.outcome)||typeof page.embeddedText!=='string'||typeof page.ocrText!=='string')throw Error('Malformed page channel');
    if(page.image?.file!==`page-${page.page}.png`||hash(read(resolve(directory,page.image.file),`pageImage${page.page}`,16000000))!==page.image.sha256)throw Error('Page image hash mismatch');
    for(const [method,field] of [['embedded','embeddedText'],['ocr','ocrText']])if(page[field].trim()){assembled+=`\n\n[Page ${page.page} — ${method}]\n`;const start=assembled.length;assembled+=page[field];expectedPassages.push({page:page.page,method,start,end:assembled.length,text:page[field]});}
  }
  if(assembled!==document.text||document.passages?.length!==expectedPassages.length||expectedPassages.some((p,i)=>Object.entries(p).some(([k,v])=>document.passages[i]?.[k]!==v)))throw Error('Passage channel or exact offset mismatch');
  const results=content.pages.map((authored,i)=>{
    const page=pages[i];let embedded=[],ocr=[];
    if(authored.kind==='image-only'||authored.kind==='rotated-noisy-image-only')ocr=authored.lines;
    else if(authored.kind==='mixed'){embedded=authored.embedded;ocr=authored.image;}
    else if(authored.kind==='multicolumn-text')embedded=[authored.heading,...authored.left,...authored.right];
    else if(authored.kind==='table-and-form-text')embedded=[authored.heading,...authored.table.flat(),...authored.form.flat()];
    else embedded=authored.lines;
    const expected={embedded:embedded.join('\n'),ocr:ocr.join('\n')},observed={embedded:page.embeddedText,ocr:page.ocrText};
    const channels=Object.fromEntries(['embedded','ocr'].map(channel=>[channel,{expected:expected[channel],observed:observed[channel],...textErrorMetrics(expected[channel],observed[channel])}]));
    const critical=Object.entries(authored.criticalFacts).map(([field,value])=>({field,value,embeddedExact:observed.embedded.includes(value),ocrExact:observed.ocr.includes(value)}));
    const nativeTableRelationships=measureNativeTables(document.tables??[],authored,manifest);
    return {page:authored.page,kind:authored.kind,outcome:page.outcome,warnings:page.warnings??[],channels,allText:textErrorMetrics([expected.embedded,expected.ocr].filter(Boolean).join('\n'),[observed.embedded,observed.ocr].filter(Boolean).join('\n')),critical,readingOrder:{embedded:measureTextOrder(embedded,observed.embedded),ocr:measureTextOrder(ocr,observed.ocr)},tableCellStrings:authored.table?.map((row,r)=>row.map((value,c)=>({row:r,column:c,value,exact:observed.embedded.includes(value)||observed.ocr.includes(value)})))??null,formStrings:authored.form?.map(([label,value])=>({label,value,labelExact:observed.embedded.includes(label),valueExact:observed.embedded.includes(value)}))??null,nativeTableRelationships,structuredHeaderAssociationsVerified:false,interactiveFormVerified:false};
  });
  function aggregate(metrics){return Object.fromEntries(['literalCharacters','cer','wer'].map(type=>{const totals=metrics.reduce((a,m)=>({edits:a.edits+m[type].edits,referenceUnits:a.referenceUnits+m[type].referenceUnits,observedUnits:a.observedUnits+m[type].observedUnits}),{edits:0,referenceUnits:0,observedUnits:0});return [type,{...totals,rate:totals.referenceUnits?totals.edits/totals.referenceUnits:null}];}));}
  return {schemaVersion:1,measuredAt:new Date().toISOString(),scope:'Offline synthetic full-page and channel text measurement from one retained native job',synthetic:true,independentAdjudication:false,independentHoldout:false,qualityGatePassed:false,acceptance:false,holdoutRead:false,networkRequests:0,modelCalls:0,ocrCalls:0,normalization:{literal:'NFC Unicode code points',cer:'NFC; collapse whitespace and trim only; case and punctuation retained',wer:'Same whitespace normalization; whitespace tokens; case and punctuation retained',algorithm:'Levenshtein edit count; rates null for zero reference units; insertions retained; channel metrics never substitute one channel for another'},consumedFiles:consumed,targets:TOML.parse(targetsBytes.toString('utf8')),runtime:{measurementSourceSha256:hash(readFileSync(fileURLToPath(import.meta.url))),nativeSourceHashes:input.pins,nodeVersion:process.version,nodeExecutableSha256:hash(readFileSync(process.execPath)),nativeRuntimeQualification:input.reusedRuntimeQualification},native:{runId:run.id,status:run.status,outcome:run.outcome,elapsedMs:document.receipt?.elapsedMs,resources:input.resources,conversionError:document.receipt?.conversionError??null,modelCallCoverage:document.receipt?.modelCallCoverage},denominators:{pages:6,ocrReferencePages:results.filter(p=>p.channels.ocr.cer.referenceUnits>0).length,criticalFields:results.reduce((n,p)=>n+p.critical.length,0)},summary:{allPageExtraction:aggregate(results.map(p=>p.allText)),ocrOnly:aggregate(results.map(p=>p.channels.ocr)),pageFailures:results.filter(p=>p.outcome==='failed').length,criticalExact:results.reduce((n,p)=>n+p.critical.filter(c=>c.embeddedExact||c.ocrExact).length,0)},results};
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  const args = process.argv.slice(2);
  const parsed={};for(let i=0;i<args.length;i+=2){if(!['--output','--document-receipt','--receipt-sha256'].includes(args[i])||!args[i+1]||parsed[args[i]])throw Error('Usage: node scripts/quality-retained.mjs [--document-receipt file --receipt-sha256 hash] [--output newfile]');parsed[args[i]]=args[i+1];}
  if(parsed['--receipt-sha256']&&!parsed['--document-receipt'])throw Error('Receipt pin requires document mode');
  const report = parsed['--document-receipt']?measureDocumentReceipt(parsed['--document-receipt'],{receiptSha256:parsed['--receipt-sha256']}):measureRetainedQuality();
  const json = JSON.stringify(report, null, 2) + '\n';
  if (parsed['--output']) writeFileSync(resolve(parsed['--output']), json, { flag: 'wx' });
  console.log(json);
}
