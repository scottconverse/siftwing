# Document and OCR source assessment

Read the original Siftwing specification sections 5/6 and rules N12–N17 before implementation. The attached specification is reference material; current user authorization and the source-first PRD govern the build. Windows native CPU baseline is required. Stronger weights remain explicit operator choices.

## Reuse decisions

| Source | Inspected implementation | Reuse / gap |
|---|---|---|
| Wagalo, `3e69fe8e9cd51acb47e88906526e7b783fa2fe51` | `src/lib/wagalo/document.ts`, `document-worker.ts`, `document.test.ts`, `bin/document-worker.mjs` | Adapt bounded settlement, cancellation and worker termination into `packages/documents/document-worker.ts`; retain upstream attribution. Adapt rendered page resolution/pixel and document/page/text limits. Existing unpdf/Tesseract low-text fallback misses scanned regions on mixed pages and cannot supply the required Docling/RapidOCR backend. Browser fingerprint retry and incomplete literal recovery are excluded. |
| Wigolo, `da59eee72ee5e6c6a79a290e9c0f6d3720588711` | `src/extraction/v1/extract-provider.ts`, `src/pdf-parse.d.ts` | Actual PDFParse.getText wiring handles embedded text. It flattens text without OCR or the required every-page ledger. No copying of its PDFParse adapter into a different Python backend would add capability; existing HTML extractors remain reused by the discovery slice. |
| Crawlee Cloud, `4b2ede3657ead4f62b1cda5c90fbcd81583bb7ad` | Inspected package tree for document/PDF/OCR modules | Actor runner can host jobs but has no specialized page/OCR implementation. Existing Siftwing native Actor lifecycle remains available; the Python document boundary addresses the demonstrated OCR gap. |
| Docling installed source | `document_converter.py`, `datamodel/pipeline_options.py`, `models/stages/ocr/rapid_ocr_model.py`, `models/base_ocr_model.py`, `pipeline/base_pipeline.py` | Use public converter API and actual `TextCell.from_ocr` provenance. PDF-aware layout-region OCR handles mixed pages and embedded/OCR overlap. No invented OCR text or synthesis-based correction. |

## Current official dependency checks

Checked 2026-10-12 UTC before installation using official project/PyPI pages and PyPI JSON release metadata: [Docling](https://pypi.org/project/docling/) 2.137.0; [RapidOCR](https://pypi.org/project/rapidocr/) 3.10.0; [pypdf](https://pypi.org/project/pypdf/) 6.20.0; [ONNX Runtime](https://pypi.org/project/onnxruntime/) 1.31.0; [Pillow](https://pypi.org/project/pillow/) 12.3.0; [ReportLab](https://pypi.org/project/reportlab/) 5.0.1. ReportLab/Pillow generate a synthetic verification corpus rather than sourcing private documents.

Installed interpreter inspection found Python 3.12.10, 3.13.5 and 3.14.8. The installed 3.12 interpreter had none of the document baseline dependencies. Created an isolated environment with the installed 3.12.10 under ignored `work/documents-venv`; no global packages or TextFlowKit environment changed. Exact resolved packages are in `packages/documents/requirements-lock.txt`.

`docling[rapidocr]==2.137.0` resolved 110 packages. Torch 2.14.1+cpu was installed; native import returned `torch.cuda.is_available() == False`. This is an import/device observation, not successful PDF/OCR inference.

## Artifact provisioning

Prefetched only `layout tableformer rapidocr --rapidocr-backend-lang onnxruntime:en` through the installed `docling-tools` CLI into ignored `work/documents-artifacts/models`. Its selected layout download supplied Heron Torch and ONNX copies; TableFormer supplied fast and accurate artifacts. Observed 50 files totaling **732,979,561 bytes**. OCR runs set `HF_HUB_OFFLINE=1` and use this explicit artifacts directory. Provisioning is separate from execution; the worker does not download models.

Observed pinned download revisions: layout Heron `8f39ad3c0b4c58e9c2d2c84a38465abf757272d8`; layout Heron ONNX `40bde044036bb181c130ddf6c51792187268748f`; Docling models v2.3.0 `fc0f2d45e2218ea24bce5045f58a389aed16dc23`. Model cards report Heron Apache-2.0 and Docling models CDLA-Permissive-2.0. Docling code is MIT; package license does not replace each model's terms. The package artifact manifest records file hashes separately.

## Stronger engines

Current implementation update: explicit Paddle full-pipeline HTTP and Chandra image-chat adapters, durable separate document-enhancement jobs, and shared HTTP/CLI/MCP operations now exist. They use the existing broker scheduler and retain stronger variants without changing baseline OCR/reviews or admitting facts. See stronger-ocr-verification.md. Native weights/runtime execution remains unqualified; the older unimplemented statements below describe the earlier assessment, not current source. The isolated package-discovery probe found Paddle/PaddleOCR/Chandra absent, which does not prove every native route unavailable.

The official [PaddleOCR-VL documentation](https://www.paddleocr.ai/latest/en/version3.x/pipeline_usage/PaddleOCR-VL.html) describes configured inference servers including llama.cpp. [Chandra's official repository](https://github.com/datalab-to/chandra) describes local Transformers and a vLLM server route; its [model card](https://huggingface.co/datalab-to/chandra-ocr-2) governs weights. No optional engine weights have been downloaded or loaded, and no Chandra license has been accepted on the operator's behalf. Source/API adapter work must remain separate from an unverified native engine run. A configured endpoint by itself will not qualify either engine as selected/verified.

Read-only follow-up checked the same official sources on 2026-10-12 UTC. Paddle's support matrix says vLLM, SGLang and FastDeploy cannot run natively on Windows. Its llama.cpp route is a candidate for an explicitly configured service; the remaining layout model, endpoint payload, page coordinates, timeout/cancellation and shared inference scheduler still need adapter implementation and verification. No native Paddle runtime compatibility probe was performed, so this is a documented route assessment rather than a machine capability verdict.

Chandra documents a local HuggingFace route requiring its Torch/Transformers extras, and a vLLM route whose helper launches Docker. A separately configured service could supply the documented `/v1` base URL; it is not currently integrated. Native HuggingFace feasibility, exact image prompt/output mapping, coordinate retention, per-page token budget, shared GPU scheduling and process cleanup remain unverified. Its code license is Apache-2.0, while the weight terms include personal/research and funding/revenue conditions plus an API-competition restriction. Review those actual weight terms before any opt-in; no acceptance or optional package installation occurred. Both stronger adapters remain **unimplemented** in this slice.

## Memory and native constraints

Current operator update: Scott has finished gaming. Subsequent bounded baseline and packaged CPU OCR jobs passed with fresh reserve checks; reports retain their individual scope. The historical gaming restrictions and earlier corpus/startup notes below are retained as evidence of those runs, not a claim that gaming is still active.

The operator is running a memory-heavy game. Current verification must use one CPU worker and one inference thread with a fresh 16 GiB available physical-memory reserve and a 4 GiB worker RSS budget. A watchdog exits the owned worker on memory pressure. Default CPU pool capacity remains half logical cores, subject to the operator's explicit override and preflight. No GPU models are loaded by document catalog/profile inspection.

Windows venv Python uses a launcher and an interpreter child. Abort/deadline cleanup therefore terminates the owned process tree, waits for closed handles and only then releases the worker slot. The worker monitors the supervisor's PID plus creation time rather than reading a blocking stdin pipe. Abort and startup-deadline cleanup passed native tests; forced supervisor-death cleanup is implemented but has not yet passed a dedicated runtime test.

Several attempted fixes for a native NumPy startup stall failed: OpenBLAS thread caps alone, moving NumPy before PDF rendering, and serializing the psutil import did not produce OCR. Replacing the blocking stdin guardian with the PID/creation-time monitor was followed by the first measured one-page OCR success. This is evidence for the final configuration; no isolated A/B test establishes which native lock caused the earlier stalls. The four-page mixed corpus remains unverified while the game constraint applies.
