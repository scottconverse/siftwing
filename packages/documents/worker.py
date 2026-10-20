"""JSON subprocess boundary around pypdf and Docling/RapidOCR CPU.

Every original page has a ledger entry. OCR cells are identified using Docling's
actual TextCell.from_ocr flag, never inferred from a generated answer.
"""
import hashlib
import json
import os
import sys
import time
import threading
from pathlib import Path
from datetime import datetime, timezone
import importlib.util

# ONNX Runtime's Windows wheels require these C++ libraries. Keep their
# directory handle alive for this worker only; do not depend on host installs
# or modify global PATH. Files and Microsoft provenance are pinned by packaging.
_native_runtime_directory = Path(__file__).parent / 'vendor' / 'vc-runtime'
_native_runtime_handle = (os.add_dll_directory(str(_native_runtime_directory))
                          if sys.platform == 'win32' and _native_runtime_directory.is_dir()
                          else None)

# Embedded Python's isolated ._pth excludes the script directory. Load only
# this bundled sibling explicitly, without broadening global module search.
_ocr_order_spec = importlib.util.spec_from_file_location('siftwing_ocr_order', Path(__file__).with_name('ocr_order.py'))
_ocr_order_module = importlib.util.module_from_spec(_ocr_order_spec)
_ocr_order_spec.loader.exec_module(_ocr_order_module)
DirectionalOcrAdapter = _ocr_order_module.DirectionalOcrAdapter
directional_order = _ocr_order_module.directional_order


class NativeInferenceReceipts:
    """Owned-process ONNX run boundary; not a claim of all Docling model coverage."""
    def __init__(self, target, max_calls=2048):
        self.calls = []
        self.max_calls = max_calls
        self.lock = threading.RLock()
        self.journal = Path(target, 'model-calls.jsonl')
        self.patches = []
        self.method_patches = []
        self.identities = {}
        self.gaps = {'TORCH_LAYOUT_TABLE_CALLS_UNINSTRUMENTED',
                     'ONNX_NON_RUN_ENTRYPOINTS_NOT_INSTRUMENTED'}

    def attach_torch_model(self, model, method, identity, operation):
        """Wrap one loaded top-level model, never every Torch layer."""
        original = getattr(model, method)
        trace = self

        def invoke(*args, **kwargs):
            limits = None
            if method == 'predict':
                max_steps = args[1] if len(args) > 1 else kwargs.get('max_steps')
                beam_size = args[2] if len(args) > 2 else kwargs.get('k', kwargs.get('beam_size'))
                limits = dict(maxSteps=max_steps if isinstance(max_steps, int) else None,
                              beamSize=beam_size if isinstance(beam_size, int) else None)
            with trace.lock:
                if len(trace.calls) >= trace.max_calls:
                    trace.gaps.add('RECEIPT_LIMIT')
                    raise RuntimeError('RECEIPT_LIMIT: native inference receipt budget exhausted')
                record = dict(id=len(trace.calls) + 1, operation=operation, **identity,
                              backend='torch', providers=None, effort=None, usage=None,
                              limits=limits, cacheHit=None, startedAt=trace.stamp(),
                              finishedAt=None, elapsedMs=None, status='RUNNING', error=None)
                trace.write(dict(event='started', **record))
                trace.calls.append(record)
            start = time.monotonic()
            try:
                result = original(*args, **kwargs)
                record['status'] = 'SUCCEEDED'
                return result
            except BaseException as error:
                record['status'] = 'FAILED'
                record['error'] = dict(code='NATIVE_INFERENCE_FAILED', type=type(error).__name__)
                raise
            finally:
                with trace.lock:
                    record['finishedAt'] = trace.stamp()
                    record['elapsedMs'] = round((time.monotonic() - start) * 1000, 3)
                    trace.write(dict(event='settled', **record))

        setattr(model, method, invoke)
        self.method_patches.append((model, method, original))

    def install_torch(self, layout_class, table_module):
        trace = self
        initialize = layout_class.initialize

        def layout_initialize(engine, *args, **kwargs):
            resolve_folder = engine._resolve_model_folder
            resolved = {}

            def resolve(*a, **kw):
                folder = resolve_folder(*a, **kw)
                resolved['folder'] = str(folder)
                resolved['requested'] = trace.artifact(Path(folder, 'model.safetensors'))
                return folder

            engine._resolve_model_folder = resolve
            try:
                result = initialize(engine, *args, **kwargs)
            finally:
                engine._resolve_model_folder = resolve_folder
            model = engine._model
            actual_folder = getattr(getattr(model, 'config', None), '_name_or_path', None)
            actual = trace.artifact(Path(actual_folder, 'model.safetensors')) if actual_folder else None
            if actual_folder != resolved.get('folder') or actual != resolved.get('requested') or actual is None:
                actual = None
                trace.gaps.add('TORCH_LAYOUT_ARTIFACT_IDENTITY_UNVERIFIED')
            trace.attach_torch_model(model, 'forward', dict(
                requestedModel=engine._repo_id, actualModel=None, nativeModelType=getattr(model.config, 'model_type', None),
                requestedArtifacts=[resolved['requested']] if resolved.get('requested') else None,
                actualArtifacts=[actual] if actual else None, device=str(engine._device),
                artifactScope='native-config-loaded-folder-monolithic-weights'), 'docling.layout.forward')
            return result

        layout_class.initialize = layout_initialize
        self.method_patches.append((layout_class, 'initialize', initialize))
        load_model, table_init = table_module.load_model, table_module.TFPredictor.__init__
        loaded = {}

        def load(model, filename, *args, **kwargs):
            requested = trace.artifact(filename)
            result = load_model(model, filename, *args, **kwargs)
            actual = trace.artifact(filename)
            if actual != requested or actual is None:
                actual = None
                trace.gaps.add('TORCH_TABLE_ARTIFACT_IDENTITY_UNVERIFIED')
            loaded[id(model)] = (requested, actual)
            return result

        def table_initialize(predictor, *args, **kwargs):
            table_init(predictor, *args, **kwargs)
            model = predictor._model
            requested, actual = loaded.get(id(model), (None, None))
            if actual is None:
                trace.gaps.add('TORCH_TABLE_ARTIFACT_IDENTITY_UNVERIFIED')
            trace.attach_torch_model(model, 'predict', dict(
                requestedModel=None, requestedModelType=predictor._model_type, actualModel=None, nativeModelType=type(model).__name__,
                requestedArtifacts=[requested] if requested else None,
                actualArtifacts=[actual] if actual else None, device=str(predictor._device),
                artifactScope='native-safetensors-load-model'), 'docling.tableformer.predict')

        table_module.load_model = load
        table_module.TFPredictor.__init__ = table_initialize
        self.method_patches.extend([(table_module, 'load_model', load_model),
                                    (table_module.TFPredictor, '__init__', table_init)])
        self.gaps.discard('TORCH_LAYOUT_TABLE_CALLS_UNINSTRUMENTED')
        self.gaps.update(['OTHER_TORCH_MODELS_NOT_INSTRUMENTED', 'TORCH_GPU_ASYNC_TIMING_NOT_SYNCHRONIZED'])

    @staticmethod
    def stamp():
        return datetime.now(timezone.utc).isoformat()

    @staticmethod
    def artifact(path):
        if not isinstance(path, (str, Path)):
            return None
        source = Path(path)
        if not source.is_file():
            return None
        digest = hashlib.sha256()
        with source.open('rb') as stream:
            for chunk in iter(lambda: stream.read(1024 * 1024), b''):
                digest.update(chunk)
        return dict(name=source.name, sha256=digest.hexdigest(), bytes=source.stat().st_size)

    def write(self, event):
        # Append before invocation and after settlement so hard process termination
        # leaves an honest RUNNING record, not a fabricated cancelled completion.
        with self.journal.open('a', encoding='utf-8') as stream:
            stream.write(json.dumps(event, ensure_ascii=True) + '\n')

    def install_onnx(self, session_class):
        original_init, original_run = session_class.__init__, session_class.run
        trace = self

        def initialize(session, path_or_bytes, *args, **kwargs):
            requested = trace.artifact(path_or_bytes)
            original_init(session, path_or_bytes, *args, **kwargs)
            # Native ORT Python session retains the constructor path in _model_path.
            actual = trace.artifact(getattr(session, '_model_path', None))
            if requested != actual or actual is None:
                trace.gaps.add('ARTIFACT_IDENTITY_UNVERIFIED')
                actual = None
            trace.identities[id(session)] = dict(requested=requested, actual=actual)

        def invoke(session, *args, **kwargs):
            with trace.lock:
                if len(trace.calls) >= trace.max_calls:
                    trace.gaps.add('RECEIPT_LIMIT')
                    raise RuntimeError('RECEIPT_LIMIT: native inference receipt budget exhausted')
                identity = trace.identities.get(id(session), {})
                if not identity:
                    trace.gaps.add('PREEXISTING_SESSION_IDENTITY_UNVERIFIED')
                providers = list(session.get_providers())
                record = dict(id=len(trace.calls) + 1, operation='onnxruntime.InferenceSession.run',
                              requestedArtifact=identity.get('requested'), actualArtifact=identity.get('actual'),
                              backend='onnxruntime', providers=providers,
                              device='cpu' if providers == ['CPUExecutionProvider'] else None,
                              providerScope='session-enabled-providers-not-per-node-placement',
                              effort=None, limits=None, usage=None, cacheHit=None,
                              startedAt=trace.stamp(), finishedAt=None, elapsedMs=None,
                              status='RUNNING', error=None)
                trace.write(dict(event='started', **record))
                trace.calls.append(record)
            start = time.monotonic()
            try:
                output = original_run(session, *args, **kwargs)
                record['status'] = 'SUCCEEDED'
                return output
            except BaseException as error:
                record['status'] = 'FAILED'
                # Native errors can include tensor contents and paths; do not persist them.
                record['error'] = dict(code='NATIVE_INFERENCE_FAILED', type=type(error).__name__)
                raise
            finally:
                with trace.lock:
                    record['finishedAt'] = trace.stamp()
                    record['elapsedMs'] = round((time.monotonic() - start) * 1000, 3)
                    trace.write(dict(event='settled', **record))

        session_class.__init__, session_class.run = initialize, invoke
        self.patches.append((session_class, original_init, original_run))

    def close(self):
        for obj, name, original in reversed(self.method_patches):
            setattr(obj, name, original)
        self.method_patches.clear()
        for cls, initialize, invoke in reversed(self.patches):
            cls.__init__, cls.run = initialize, invoke
        self.patches.clear()

    def coverage(self):
        return dict(complete=False, scope='native-onnx-run-and-selected-torch-models', gaps=sorted(self.gaps),
                    recordedCalls=len(self.calls), maxCalls=self.max_calls,
                    journal='model-calls.jsonl', interruptedJournalMayContainRunning=True)


def emit(**event):
    print(json.dumps(event, ensure_ascii=True), flush=True)


def normalize(value):
    return ''.join(c.lower() for c in value if c.isalnum())


def qualify_ocr_order(cells, native_items):
    """Use native body order only when every horizontal cell maps uniquely.

    Docling RapidOCR currently discards quadrilateral direction. A tall box
    cannot identify clockwise versus counterclockwise text; retain and warn.
    No text, confidence, coordinates or raw-cell order are repaired here.
    """
    compact = lambda text: ' '.join(text.split())
    if not cells:
        return dict(cells=cells, indexes=[], qualified=None, reason=None)
    if any(cell['box']['b'] - cell['box']['t'] > cell['box']['r'] - cell['box']['l']
           for cell in cells):
        return dict(cells=cells, indexes=None, qualified=False,
                    reason='OCR_READING_ORDER_ORIENTATION_UNQUALIFIED')
    positions = []
    for raw_index, cell in enumerate(cells):
        needle = compact(cell['text'])
        matches = []
        for item_index, item in enumerate(native_items):
            text = compact(item)
            start = text.find(needle)
            if start >= 0:
                if text.find(needle, start + 1) >= 0:
                    return dict(cells=cells, indexes=None, qualified=False,
                                reason='OCR_READING_ORDER_UNMAPPED_OR_AMBIGUOUS')
                matches.append((item_index, start, start + len(needle), raw_index))
        if len(matches) != 1:
            return dict(cells=cells, indexes=None, qualified=False,
                        reason='OCR_READING_ORDER_UNMAPPED_OR_AMBIGUOUS')
        positions.append(matches[0])
    positions.sort()
    if any(a[0] == b[0] and a[2] > b[1] for a, b in zip(positions, positions[1:])):
        return dict(cells=cells, indexes=None, qualified=False,
                    reason='OCR_READING_ORDER_UNMAPPED_OR_AMBIGUOUS')
    indexes = [position[3] for position in positions]
    return dict(cells=[cells[index] for index in indexes], indexes=indexes,
                qualified=True, reason=None)


def finalize_ledger(pages):
    text = ''
    passages = []
    for entry in pages:
        entry['interpretation'] = None
        if entry['outcome'] == 'skipped':
            continue
        for method, key in [('embedded', 'embeddedText'), ('ocr', 'ocrText')]:
            content = entry[key]
            if not content.strip():
                continue
            text += f"\n\n[Page {entry['page']} — {method}]\n"
            start = len(text.encode('utf-16-le')) // 2
            text += content
            passages.append(dict(page=entry['page'], method=method, start=start, end=len(text.encode('utf-16-le')) // 2, text=content, eligibleForSupportedFacts=method != 'ocr',
                                 coordinateAccuracy='cell' if method == 'ocr' else 'page'))
        readable = bool(entry['embeddedText'].strip() or entry['ocrText'].strip())
        entry['outcome'] = 'failed' if not readable else 'uncertain' if entry['warnings'] else 'extracted'
        if not readable:
            entry['reason'] = 'NO_READABLE_TEXT'
    if len(text) > 4000000:
        raise ValueError('TEXT_LIMIT: extracted text exceeds 4 million characters')
    usable = sum(p['outcome'] in ('extracted', 'uncertain') for p in pages)
    complete = all(p['outcome'] == 'extracted' for p in pages)
    return dict(status='COMPLETE' if complete else 'PARTIAL' if usable else 'FAILED', text=text,
                passages=passages, ledger=dict(totalPages=len(pages),
                    textPages=sum(p['kind'] == 'text' for p in pages),
                    scannedPages=sum(p['kind'] == 'scanned' for p in pages),
                    mixedPages=sum(p['kind'] == 'mixed' for p in pages), pages=pages))



def run(request):
    # Keep numerical imports on the main thread. Earlier import-order changes
    # alone did not resolve the observed native startup stall; the supervisor
    # monitor uses PID identity rather than a blocking stdin reader.
    emit(type='progress', stage='import-numpy', pid=os.getpid())
    import numpy
    emit(type='progress', stage='import-pdf', pid=os.getpid())
    from pypdf import PdfReader
    import pypdfium2 as pdfium
    emit(type='progress', stage='parse-pdf', pid=os.getpid())
    started = time.monotonic()
    target = Path(request['outputDir'])
    reader = PdfReader(request['inputPath'])
    if reader.is_encrypted:
        raise ValueError('ENCRYPTED_PDF: password-protected documents are unsupported')
    total = len(reader.pages)
    if total > 500:
        raise ValueError('PAGE_LIMIT: document exceeds 500 pages')
    pages = []
    renderer = pdfium.PdfDocument(request['inputPath'])
    for number, page in enumerate(reader.pages, 1):
        embedded = page.extract_text() or ''
        images = len(page.images)
        kind = 'mixed' if embedded.strip() and images else 'text' if embedded.strip() else 'scanned'
        entry = dict(page=number, kind=kind, rotation=int(page.get('/Rotate', 0)),
                     embeddedText=embedded, ocrText='', interpretation=None,
                     outcome='pending', warnings=[], ocrCells=[], image=None)
        try:
            render_page = renderer[number - 1]
            width, height = render_page.get_size()
            # Rendering bounds adapted from Wagalo bin/document-worker.mjs.
            scale = min(2, 4000 / max(width, height), (10000000 / (width * height)) ** .5)
            bitmap = render_page.render(scale=scale)
            image = bitmap.to_pil()
            image_path = target / f'page-{number}.png'
            image.save(image_path)
            entry['image'] = dict(file=image_path.name, sha256=hashlib.sha256(image_path.read_bytes()).hexdigest(),
                                  width=image.width, height=image.height, dpi=72 * scale)
            bitmap.close()
            render_page.close()
        except Exception as error:
            entry['warnings'].append('PAGE_RENDER_FAILED:' + str(error))
        if number > request['maxPages']:
            entry.update(outcome='skipped', reason='PAGE_BUDGET')
        pages.append(entry)
        emit(type='progress', stage='classified', page=number, totalPages=total, pid=os.getpid())
    renderer.close()

    # Keep the completed, page-bound embedded channel even when a cold native
    # layout/OCR import consumes the remaining enrichment allowance. This is
    # never an OCR result or a complete-conversion claim.
    checkpoint = finalize_ledger(json.loads(json.dumps(pages)))
    checkpoint.update(ok=True, status='PARTIAL', checkpoint='embedded-v1',
                      originalBytesHash=hashlib.sha256(Path(request['inputPath']).read_bytes()).hexdigest(),
                      tables=[], warnings=['DOCUMENT_ENRICHMENT_TIMEOUT'],
                      receipt=dict(engines=['pypdf', 'pypdfium2'], device='cpu',
                                   retainedChannels=['embedded'], interpretation=None,
                                   elapsedMs=round((time.monotonic() - started) * 1000),
                                   conversionError='DOCUMENT_ENRICHMENT_TIMEOUT',
                                   enrichment=dict(status='TIMED-OUT', scope='layout, tables and requested OCR'),
                                   nativePlatform=sys.platform))
    checkpoint_file = target / 'embedded-checkpoint.json'
    checkpoint_file.with_suffix('.tmp').write_text(json.dumps(checkpoint, ensure_ascii=True), encoding='utf-8')
    os.replace(checkpoint_file.with_suffix('.tmp'), checkpoint_file)
    emit(type='progress', stage='embedded-ready', totalPages=total, pid=os.getpid())

    emit(type='progress', stage='import-docling', pid=os.getpid())
    import onnxruntime
    native_receipts = NativeInferenceReceipts(target)
    native_receipts.install_onnx(onnxruntime.InferenceSession)
    from docling.document_converter import DocumentConverter, PdfFormatOption
    from docling.datamodel.base_models import InputFormat
    from docling.datamodel.pipeline_options import PdfPipelineOptions, RapidOcrOptions, OcrMode
    from docling.datamodel.accelerator_options import AcceleratorDevice, AcceleratorOptions
    from docling.models.inference_engines.object_detection.transformers_engine import TransformersObjectDetectionEngine
    from docling_ibm_models.tableformer.data_management import tf_predictor
    native_receipts.install_torch(TransformersObjectDetectionEngine, tf_predictor)
    pipeline = PdfPipelineOptions(
        artifacts_path=Path(request['artifactsPath']),
        accelerator_options=AcceleratorOptions(device=AcceleratorDevice.CPU, num_threads=request.get('threads', 1)),
        ocr_options=RapidOcrOptions(backend='onnxruntime', lang=['en'], mode=OcrMode.PDF_AWARE_LAYOUT_REGIONS),
        do_ocr=request['ocr'], do_table_structure=True, generate_parsed_pages=True,
        document_timeout=request['timeoutSecs'],
        # Supported Docling stage backpressure; stages may still overlap.
        ocr_batch_size=1, layout_batch_size=1, table_batch_size=1, queue_max_size=1,
    )
    converter = DocumentConverter(format_options={InputFormat.PDF: PdfFormatOption(pipeline_options=pipeline)})
    direction_adapter = DirectionalOcrAdapter()
    direction_adapter.install()
    emit(type='progress', stage='convert-docling', pid=os.getpid())
    conversion_error = None
    tables = []
    try:
        result = converter.convert(request['inputPath'], raises_on_error=False,
                                   page_range=(1, min(total, request['maxPages'])))
        by_number = {page.page_no: page for page in result.pages}
        # Docling's body iterator, not the texts array, owns native reading order.
        native_items = {}
        for item, _level in result.document.iterate_items():
            if not isinstance(getattr(item, 'text', None), str):
                continue
            for page_no in set(prov.page_no for prov in getattr(item, 'prov', [])):
                native_items.setdefault(page_no, []).append(item.text)
        for entry in pages[:request['maxPages']]:
            converted = by_number.get(entry['page'])
            if converted is None:
                entry['warnings'].append('DOCLING_PAGE_MISSING')
                continue
            embedded_normalized = normalize(entry['embeddedText'])
            cells = []
            for cell in converted.cells:
                if not cell.from_ocr or not cell.text.strip():
                    continue
                # Overlapping embedded text remains stored once, in embedded channel.
                if normalize(cell.text) and normalize(cell.text) in embedded_normalized:
                    continue
                bbox = cell.rect.to_bounding_box().model_dump(mode='json')
                cells.append(dict(text=cell.text, confidence=cell.confidence, box=bbox))
            direction_adapter.attach(entry['page'], cells)
            entry['ocrRawCells'] = cells
            ordered = directional_order(cells, direction_adapter.native_sort)
            if ordered is None:
                ordered = qualify_ocr_order(cells, native_items.get(entry['page'], []))
            elif ordered['qualified']:
                ordered['cells'] = [cells[index] for index in ordered['indexes']]
            else:
                ordered['cells'] = cells
            entry['ocrCells'] = ordered['cells']
            entry['ocrReadingOrder'] = dict(source=ordered.get('source', 'docling-native-body-iterator'),
                                           qualified=ordered['qualified'],
                                           rawCellIndexes=ordered['indexes'],
                                           directionSource=ordered.get('source'),
                                           sharedTextBasis=ordered.get('sharedTextBasis'),
                                           normalizingClockwiseDegrees=ordered.get('normalizingClockwiseDegrees'))
            if ordered['reason']:
                entry['warnings'].append(ordered['reason'])
            entry['ocrText'] = '\n'.join(cell['text'] for cell in entry['ocrCells'])
            if any(cell['confidence'] < .9 for cell in cells):
                entry['warnings'].append('OCR_UNCERTAIN_VERIFY_CRITICAL_VALUES')
            if request['ocr'] and entry['kind'] in ('scanned', 'mixed') and not cells:
                entry['warnings'].append('OCR_NO_YIELD')
            emit(type='progress', stage='extracted', page=entry['page'], totalPages=total, pid=os.getpid())
        for table in result.document.tables:
            tables.append(dict(data=table.data.model_dump(mode='json'), provenance=[p.model_dump(mode='json') for p in table.prov]))
        (target / 'docling.json').write_text(result.document.model_dump_json(), encoding='utf-8')
    except Exception as error:
        conversion_error = str(error)
        for entry in pages[:request['maxPages']]:
            entry['warnings'].append('DOCLING_FAILED:' + conversion_error)
    finally:
        direction_adapter.close()
        native_receipts.close()

    finalized = finalize_ledger(pages)
    return dict(**finalized, tables=tables,
                receipt=dict(engines=['pypdf', 'docling', 'rapidocr'], device='cpu', backend='onnxruntime',
                             elapsedMs=round((time.monotonic() - started) * 1000), conversionError=conversion_error,
                             interpretation=None, modelCalls=native_receipts.calls, modelCallsComplete=False,
                             modelCallCoverage=native_receipts.coverage(),
                             pipelineScheduling=dict(ocrBatchSize=pipeline.ocr_batch_size,
                                 layoutBatchSize=pipeline.layout_batch_size, tableBatchSize=pipeline.table_batch_size,
                                 queueMaxSize=pipeline.queue_max_size, scope='per-stage-batches-and-queues',
                                 globalSerialization=False),
                             nativePlatform=sys.platform))



if __name__ == '__main__':
    import faulthandler
    if os.environ.get('SIFTWING_DOCUMENT_DEBUG') == '1':
        faulthandler.dump_traceback_later(30)
    request = json.loads(Path(sys.argv[1]).read_text(encoding='utf-8'))
    # Initialize monitoring dependencies before starting background threads.
    import psutil
    supervisor = psutil.Process(request['supervisorPid'])
    supervisor_started = supervisor.create_time()
    def watch_memory():
        process = psutil.Process()
        peak = 0
        while True:
            try:
                if not supervisor.is_running() or supervisor.create_time() != supervisor_started:
                    os._exit(90)
            except psutil.NoSuchProcess:
                os._exit(90)
            rss = process.memory_info().rss
            peak = max(peak, rss)
            available = psutil.virtual_memory().available
            Path(request['outputDir'], 'resources.json').write_text(json.dumps(dict(peakRssBytes=peak,availableBytes=available)), encoding='utf-8')
            if rss > request['memory']['maxRssBytes'] or available < request['memory']['minAvailableBytes']:
                emit(type='progress', stage='memory-pressure', pid=os.getpid(), rssBytes=rss, availableBytes=available)
                os._exit(91)
            time.sleep(.5)
    threading.Thread(target=watch_memory, daemon=True).start()
    try:
        output = dict(ok=True, **run(request))
    except Exception as error:
        output = dict(ok=False, code='DOCUMENT_FAILED', message=str(error))
    Path(request['outputDir'], 'result.json').write_text(json.dumps(output, ensure_ascii=True), encoding='utf-8')
    faulthandler.cancel_dump_traceback_later()
