"""Pinned single-inference orientation metadata adapter.

Docling2.137.0 OCR conversion loop adapted from rapid_ocr_model.py (MIT).
RapidOCR3.10.0 crop/filter/classifier contracts and native sorted_boxes reused
(Apache-2.0; Copyright (c) 2021 RapidOCR Authors). Full upstream licenses are
preserved in third-party/licenses. Original content and geometry stay unchanged.
"""
import hashlib
import math
from pathlib import Path


SOURCE_PINS = {
    'docling/models/stages/ocr/rapid_ocr_model.py': '9b1c18f5f08eabf14be85ce7ea7450ce3f9fece10f43dd1119bca8c32075fdc9',
    'rapidocr/main.py': '9724e52bb7f183569f00cb530b9e8edbc94da0b855cc0a494b26dcdee1a44bf3',
    'rapidocr/utils/process_img.py': 'abaf2ed615878f618a372cba6157bc6c41a494e05f6c41bf9f7c5c2ba1ee5772',
    'rapidocr/ch_ppocr_cls/main.py': 'a48b3197d5588f035668f5adfc6d60006fcd851049a840ad03718c57cead2c45',
    'rapidocr/ch_ppocr_det/main.py': '2eafafe2e22f91493edce1f8acc7e4eb8ebb4af26e39466eeafe4e23802a76aa',
}


def measured_text_basis(record):
    """Measured page axes plus native crop/classifier transforms, never box axes.

    A block is coherent only when its axes stay within45degrees of the shared
    axes. This angular bound is declared independently of retained measurements.
    Degenerate/nonconvex quadrilaterals and uncertain native classification fail.
    """
    if (record.get('classifierLabel') not in ('0', '180') or
            record.get('classifierConfidence', 0) <= record.get('classifierThreshold', 1)):
        return None
    pre = record.get('preprocessingQuadrilateral')
    quad = record.get('pageQuadrilateral', pre)
    if not pre or not quad or len(pre) != 4 or len(quad) != 4:
        return None
    if any(len(point) != 2 or not all(math.isfinite(float(value)) for value in point) for point in pre + quad):
        return None
    def subtract(a, b):
        return [float(a[0]-b[0]), float(a[1]-b[1])]
    def unit(vector):
        length = math.hypot(*vector)
        return [value/length for value in vector] if length > 0 else None
    edges = [subtract(quad[(i+1) % 4], quad[i]) for i in range(4)]
    if any(edges[i][0]*edges[(i+1) % 4][1]-edges[i][1]*edges[(i+1) % 4][0] <= 0 for i in range(4)):
        return None
    u = unit([edges[0][i]-edges[2][i] for i in range(2)])
    v = unit([edges[1][i]-edges[3][i] for i in range(2)])
    if u is None or v is None or abs(u[0]*v[1]-u[1]*v[0]) < 1e-8:
        return None
    width = int(max(math.dist(pre[0], pre[1]), math.dist(pre[2], pre[3])))
    height = int(max(math.dist(pre[0], pre[3]), math.dist(pre[1], pre[2])))
    if width <= 0 or height <= 0:
        return None
    tall = height / width >= 1.5
    flip = record['classifierLabel'] == '180'
    if tall:
        u, v = v, [-value for value in u]
    if flip:
        u, v = [-value for value in u], [-value for value in v]
    return dict(right=u, down=v, normalizingClockwiseDegrees=((270 if tall else 0)+(180 if flip else 0)) % 360)


def filtered_metadata(boxes, labels, texts, scores, text_score, cls_thresh):
    """Match native empty-text and score filters, retaining original identities."""
    count = len(boxes)
    if len(texts) != count or len(scores) != count or len(labels) != count:
        raise ValueError('OCR_DIRECTION_CONTRACT_DRIFT: incompatible native result lengths')
    metadata = []
    for index, (quad, label_score, text, score) in enumerate(zip(boxes, labels, texts, scores)):
        if not text.strip() or score < text_score:
            continue
        label, confidence = label_score
        width = int(max(math.dist(quad[0], quad[1]), math.dist(quad[2], quad[3])))
        height = int(max(math.dist(quad[0], quad[3]), math.dist(quad[1], quad[2])))
        tall = width > 0 and height / width >= 1.5
        # These are exactly the transformations performed by native crop/classifier.
        flip = bool('180' in label and confidence > cls_thresh)
        angle = ((270 if tall else 0) + (180 if flip else 0)) % 360
        record = dict(detectionIndex=index, classifierLabel=str(label),
                             classifierConfidence=float(confidence), classifierThreshold=float(cls_thresh),
                             cropTallRot90=tall, classifierFlip180=flip,
                             preprocessingQuadrilateral=quad,
                             text=text, confidence=float(score))
        basis = measured_text_basis(record)
        record.update(directionQualified=basis is not None, normalizingClockwiseDegrees=angle if basis else None,
                      textBasis=basis, textBasisCoordinateFrame='rapidocr-preprocessing-image')
        metadata.append(record)
    return metadata


def cell_identity(cell):
    box = cell['box']
    return (cell['text'], cell['confidence'], box['l'], box['t'], box['r'], box['b'], box['coord_origin'])


def directional_order(cells, native_sort):
    """Project one coherent measured affine frame; preserve original geometry."""
    if not cells:
        return None
    bases = [measured_text_basis(cell.get('orientation', {})) for cell in cells]
    if any(basis is None for basis in bases):
        return dict(qualified=False, indexes=None, reason='OCR_READING_ORDER_DIRECTION_UNQUALIFIED')
    angles = {basis['normalizingClockwiseDegrees'] for basis in bases}
    if len(angles) != 1:
        return dict(qualified=False, indexes=None, reason='OCR_READING_ORDER_MIXED_DIRECTION')
    angle = angles.pop()
    def shared_axis(name):
        vector = [sum(basis[name][i] for basis in bases) for i in range(2)]
        norm = math.hypot(*vector)
        return [value/norm for value in vector] if norm else None
    u, v = shared_axis('right'), shared_axis('down')
    coherence = math.sqrt(.5)  # At most45degrees; not a pixel/slant tuning parameter.
    if u is None or v is None or any(sum(basis[name][i]*axis[i] for i in range(2)) < coherence
                                    for basis in bases for name, axis in [('right', u), ('down', v)]):
        return dict(qualified=False, indexes=None, reason='OCR_READING_ORDER_INCONSISTENT_BASIS')
    determinant = u[0]*v[1]-u[1]*v[0]
    if abs(determinant) < 1e-8:
        return dict(qualified=False, indexes=None, reason='OCR_READING_ORDER_DEGENERATE_BASIS')
    if angle == 0:
        return None  # Native Docling body mapping handles normal horizontal layouts.
    def transform(point):
        x, y = point
        return ((v[1]*x-v[0]*y)/determinant, (-u[1]*x+u[0]*y)/determinant)
    boxes = []
    identities = {}
    for index, cell in enumerate(cells):
        points = [transform(point) for point in cell['orientation']['pageQuadrilateral']]
        left, right = min(p[0] for p in points), max(p[0] for p in points)
        top, bottom = min(p[1] for p in points), max(p[1] for p in points)
        scale = cell['orientation']['nativeScale']
        box = [[left*scale, top*scale], [right*scale, top*scale], [right*scale, bottom*scale], [left*scale, bottom*scale]]
        key = tuple(value for point in box for value in point)
        if key in identities:
            return dict(qualified=False, indexes=None, reason='OCR_READING_ORDER_DUPLICATE_GEOMETRY')
        identities[key] = index
        boxes.append(box)
    ordered = native_sort(boxes)
    indexes = [identities.get(tuple(float(value) for point in box for value in point)) for box in ordered]
    if len(indexes) != len(cells) or None in indexes or len(set(indexes)) != len(cells):
        return dict(qualified=False, indexes=None, reason='OCR_READING_ORDER_MAPPING_FAILED')
    return dict(qualified=True, indexes=indexes, reason=None,
                source='rapidocr-native-sort-in-measured-affine-text-basis', normalizingClockwiseDegrees=angle,
                sharedTextBasis=dict(right=u, down=v, determinant=determinant, maximumAxisDeviationDegrees=45))


class DirectionalOcrAdapter:
    def __init__(self):
        self.records = {}
        self.patches = []
        self.crop_id = 0

    def install(self):
        from importlib.metadata import version
        import docling.models.stages.ocr.rapid_ocr_model as native
        import rapidocr.main as rapid
        from rapidocr.ch_ppocr_det.main import TextDetector
        import numpy
        if version('docling') != '2.137.0' or version('rapidocr') != '3.10.0':
            raise ValueError('OCR_DIRECTION_CONTRACT_DRIFT: unsupported installed version')
        site = Path(rapid.__file__).resolve().parent.parent
        for path, expected in SOURCE_PINS.items():
            if hashlib.sha256((site / path).read_bytes()).hexdigest() != expected:
                raise ValueError('OCR_DIRECTION_CONTRACT_DRIFT: installed source changed: ' + path)
        self.native_sort = lambda boxes: TextDetector.sorted_boxes(numpy.asarray(boxes, dtype=float))
        original_build = rapid.RapidOCR.build_final_output
        adapter = self

        def capture(reader, ori_img, det_res, cls_res, rec_res, cropped_img_list, op_record):
            if det_res.boxes is None or rec_res.txts is None:
                return original_build(reader, ori_img, det_res, cls_res, rec_res, cropped_img_list, op_record)
            labels = cls_res.cls_res
            if labels is None:
                labels = [('', 0.0)] * len(det_res.boxes)
            records = filtered_metadata(det_res.boxes.tolist(), labels, list(rec_res.txts),
                                        list(rec_res.scores), reader.text_score, reader.cfg.Cls.cls_thresh)
            output = original_build(reader, ori_img, det_res, cls_res, rec_res, cropped_img_list, op_record)
            if output.boxes is None:
                if records:
                    raise ValueError('OCR_DIRECTION_CONTRACT_DRIFT: native output disappeared')
                return output
            if len(records) != len(output.boxes):
                raise ValueError('OCR_DIRECTION_CONTRACT_DRIFT: native filtering changed')
            for record, box, text, score in zip(records, output.boxes.tolist(), output.txts, output.scores):
                if record['text'] != text or record['confidence'] != float(score):
                    raise ValueError('OCR_DIRECTION_CONTRACT_DRIFT: native identity mismatch')
                record['cropQuadrilateral'] = box
            output.siftwing_direction = records
            return output

        # Adapted Docling2.137.0 native __call__ loop, retaining crop/page identity.
        def convert(model, conv_res, page_batch):
            if not model.enabled:
                yield from page_batch
                return
            for page in page_batch:
                assert page._backend is not None
                if not page._backend.is_valid():
                    yield page
                    continue
                with native.TimeRecorder(conv_res, 'ocr'):
                    ocr_rects = model.get_ocr_rects(page)
                    all_ocr_cells = []
                    for rect in ocr_rects:
                        if rect.area() == 0:
                            continue
                        image = page._backend.get_page_image(scale=model.scale, cropbox=rect)
                        im = native.numpy.array(image)
                        output = model.reader(im, use_det=model.options.use_det,
                                              use_cls=model.options.use_cls, use_rec=model.options.use_rec)
                        del image, im
                        if output is None or output.boxes is None:
                            continue
                        direction = getattr(output, 'siftwing_direction', None)
                        if direction is None or len(direction) != len(output.boxes):
                            raise ValueError('OCR_DIRECTION_CONTRACT_DRIFT: missing native metadata')
                        adapter.crop_id += 1
                        for index, (quad, text, score, record) in enumerate(zip(output.boxes.tolist(), output.txts, output.scores, direction)):
                            box = native.BoundingBox.from_tuple(
                                coord=(quad[0][0]/model.scale+rect.l, quad[0][1]/model.scale+rect.t,
                                       quad[2][0]/model.scale+rect.l, quad[2][1]/model.scale+rect.t),
                                origin=native.CoordOrigin.TOPLEFT)
                            cell = native.TextCell(index=index, text=text, orig=text, confidence=score,
                                                   from_ocr=True, rect=native.BoundingRectangle.from_bounding_box(box))
                            original_box = cell.rect.to_bounding_box().model_dump(mode='json')
                            key = cell_identity(dict(text=text, confidence=float(score), box=original_box))
                            record = dict(record, page=page.page_no, cropId=adapter.crop_id,
                                          cropBox=rect.model_dump(mode='json'), nativeScale=float(model.scale),
                                          pageQuadrilateral=[[x/model.scale+rect.l,y/model.scale+rect.t] for x,y in quad])
                            record['textBasis'] = measured_text_basis(record)
                            record['textBasisCoordinateFrame'] = 'original-page-top-left'
                            adapter.records.setdefault(page.page_no, {}).setdefault(key, []).append(record)
                            all_ocr_cells.append(cell)
                    model.post_process_cells(all_ocr_cells, page, conv_res)
                if native.settings.debug.visualize_ocr:
                    model.draw_ocr_rects_and_cells(conv_res, page, ocr_rects)
                yield page

        self.patches = [(rapid.RapidOCR, 'build_final_output', original_build),
                        (native.RapidOcrModel, '__call__', native.RapidOcrModel.__call__)]
        rapid.RapidOCR.build_final_output = capture
        native.RapidOcrModel.__call__ = convert

    def attach(self, page, cells):
        mappings = self.records.get(page, {})
        for cell in cells:
            records = mappings.get(cell_identity(cell), [])
            cell['orientation'] = records[0] if len(records) == 1 else dict(directionQualified=False, reason='UNMAPPED_OR_DUPLICATE_NATIVE_IDENTITY')

    def close(self):
        for obj, name, original in reversed(self.patches):
            setattr(obj, name, original)
        self.patches = []
