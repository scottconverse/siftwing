# Native PaddleOCR-VL CPU qualification — 2026-10-12

**Measured outcome: the full native pipeline remains unqualified under the current 4 GiB worker budget.** The single attempt installed the official Windows CPU dependencies, initialized the full layout-enabled pipeline, downloaded and opened its vision-language weights, then stopped on the RSS watchdog before page inference. This is a resource-limited attempt, not a conclusion that native Windows or CPU execution is unavailable.

## Current official route

Current [PaddleOCR-VL documentation](https://github.com/PaddlePaddle/PaddleOCR/blob/main/docs/version3.x/pipeline_usage/PaddleOCR-VL.en.md) describes full local x64 CPU inference through the manual installation path. Both layout and VLM run locally; an OpenAI-compatible VLM endpoint alone is not the full pipeline. The documented Windows-incompatible servers remain vLLM, SGLang and FastDeploy. This newer source supersedes older PaddleX pages that excluded CPU or directed every Windows user to WSL/Docker. Exact native GPU behavior on this box is not qualified here.

The official [Windows PaddlePaddle installation guide](https://www.paddlepaddle.org.cn/documentation/docs/en/install/pip/windows-pip_en.html) currently supplies CPU 3.3.0 and requires an AVX-capable CPU. GPU installation requires the documented NVIDIA/CUDA combination; it cannot be inferred from shared memory, an AMD device, or a generic driver capacity figure. No GPU framework, local LLM swap or device/default change occurred.

[PaddleOCR 3.7.0 on PyPI](https://pypi.org/project/paddleocr/3.7.0/) and PaddleX 3.7.2 were installed in a separate optional target, together with the exact official `paddlepaddle-3.3.0-cp312-cp312-win_amd64.whl`. The public [PaddleOCRVL wrapper](https://github.com/PaddlePaddle/PaddleOCR/blob/main/paddleocr/_pipelines/paddleocr_vl.py) supplies `pipeline_version`, `device`, layout controls and `predict`. The actual installed v1.6 configuration selected `PP-DocLayoutV3` and `PaddleOCR-VL-1.6-0.9B`. Official loader code maps the latter to the `PaddleOCR-VL-1.6` artifact repository.

Official model metadata and downloaded bytes were recorded separately:

| Model | Actual official revision | Retained file bytes | Terms |
|---|---|---:|---|
| [PP-DocLayoutV3](https://huggingface.co/PaddlePaddle/PP-DocLayoutV3) | `241f8bdfc77a7c7bee915a5057aaee58c235a8d3` | 132,018,611 | Apache-2.0 |
| [PaddleOCR-VL-1.6](https://huggingface.co/PaddlePaddle/PaddleOCR-VL-1.6) | `c5630abae1d940eafe0697512a0325494b02ab42` | 1,930,461,005 | Apache-2.0 |

The combined actual model files total 2,062,479,616 bytes. Large-file SHA256 values were checked against official repository LFS hashes; every retained file has its own computed SHA256 in the receipt. No Chandra package/weight download or license acceptance occurred. Model loading does not certify OCR accuracy or critical values.

## Isolation and actual attempt

Used the already-packaged Python 3.12.10 at `work/windows-package/launch-20261012-1/python/python.exe`, with a separate `work/optional-paddle/site-packages` inserted explicitly by the exploratory worker. Existing baseline Python/Torch packages were unchanged. Paddle/HuggingFace/ModelScope/temp caches were redirected under `work/optional-paddle/cache`; no model assets were placed in a global model directory. UV's ordinary shared dependency download cache may also have grown.

The target contains 101 packages occupying 957,738,586 bytes. Its isolated cache occupies 2,062,493,613 bytes. These figures exclude the pre-existing interpreter, baseline packages and UV's shared cache. Exact resolved dependency versions, model source revisions and individual file hashes are retained in `work/optional-paddle/qualification-receipt.json`; this is a qualification receipt, not a shipping manifest.

One initial dependency resolution failed because UV's first-index protection found a different PaddleOCR version on the Paddle CPU index. The corrected command binds PaddlePaddle to its exact official wheel URL and resolves PaddleOCR/dependencies through PyPI; it does not disable index protection:

```powershell
uv pip install --python work/windows-package/launch-20261012-1/python/python.exe --target work/optional-paddle/site-packages --only-binary :all: --default-index https://pypi.org/simple 'paddlepaddle @ https://paddle-whl.cdn.bcebos.com/stable/cpu/paddlepaddle/paddlepaddle-3.3.0-cp312-cp312-win_amd64.whl' 'paddleocr[doc-parser]==3.7.0'
```

Actual install summary, exit 0 (owned session 14996):

```text
Resolved 101 packages in 72ms
Prepared 55 packages in 10.38s
Installed 101 packages in 2.48s
```

The single native run reused the existing Wagalo-derived `runDocumentWorker` subprocess boundary and official `PaddleOCRVL` API. Its retained input was `work/package-ocr-2026-10-12T15-31-23.124Z/documents/D96bc2d08-79fe-4e88-a9c5-e402f585e867/page-1.png`, rendered previously from the CC0 scanned sample. Original document/evidence artifacts were read only. Layout detection remained enabled; orientation/unwarping were disabled, queues disabled, CPU threads set to one, and page token/pixel limits bounded. No acquisition or repeated baseline OCR run occurred.

Command:

```powershell
node work/optional-paddle/native-probe.mjs 2>&1 | Tee-Object -FilePath work/optional-paddle/native-attempt.log
```

Fresh preflight available memory was 23,502,569,472 bytes. The worker required 16 GiB available reserve, imposed a 4 GiB RSS cap and 5 GiB isolated cache ceiling; existing subprocess control imposed a 300-second deadline. Observed stages were preflight, import, and full-pipeline initialization. The actual model loader downloaded both official repositories and opened `model.safetensors`. The `predict-retained-page` stage was never reached.

Owned session **16940 completed exit 1**; the worker exited 91 at observed peak RSS **4,362,166,272 bytes**, exceeding its 4,294,967,296-byte cap. The controller waited for physical subprocess closure before returning. No owned worker remains; no native OCR output or qualification-success receipt was produced. No retry or memory-policy relaxation followed. The full untruncated diagnostic log is retained at `work/optional-paddle/native-attempt.log`.

Exploratory scripts remain ignored work artifacts and do not ship as a product executor. Existing product native-route status remains unqualified. A future native product route needs a reviewed resource envelope that covers initialization/transient allocation and inference, asset pins, scheduler admission, cancellation, retained variant provenance and output verification. This failed startup establishes only a lower bound greater than 4 GiB for this configuration; it does not estimate the memory needed to finish a page or justify relaxing the reserve.

No baseline worker, UI, broker route, document review, default model, shared Python/Torch environment, global service, application ZIP, or public manifest was changed. No full suite, OCR/provider matrix, optional GPU workload, commit or publication occurred.

## Exact native diagnostic output

```text
{"type":"progress","stage":"preflight","availableBytes":23502569472,"rssCapBytes":4294967296,"reserveBytes":17179869184}
{"type":"progress","stage":"import-paddleocr"}
{"type":"progress","stage":"initialize-full-pipeline"}
{"type":"progress","stage":"memory-pressure","rssBytes":4362166272,"peakRssBytes":4362166272}
Error: Document worker exited 91: Memory reserve or RSS budget exceeded
    at ChildProcess.<anonymous> (file:///C:/Users/scott/Documents/Codex/2026-10-11/lo/siftwing/packages/documents/document-worker.ts:17:70)
    at ChildProcess.wrapper (node:events:639:12)
    at ChildProcess.emit (node:events:514:28)
    at maybeClose (node:internal/child_process:1141:16)
    at ChildProcess._handle.onexit (node:internal/child_process:306:5)
Creating model: ('PP-DocLayoutV3', None, None)
Checking connectivity to the model hosters, this may take a while. To bypass this check, set `PADDLE_PDX_DISABLE_MODEL_SOURCE_CHECK` to `True`.
Using official model (PP-DocLayoutV3), the model files will be automatically downloaded and saved in `C:\Users\scott\Documents\Codex\2026-10-11\lo\siftwing\work\optional-paddle\cache\paddlex\official_models\PP-DocLayoutV3`.

Fetching 5 files:   0%|          | 0/5 [00:00<?, ?it/s]
Fetching 5 files:  60%|######    | 3/5 [00:00<00:00, 16.04it/s]
Fetching 5 files: 100%|##########| 5/5 [00:02<00:00,  1.61it/s]
Fetching 5 files: 100%|##########| 5/5 [00:02<00:00,  1.93it/s]
INFO: Could not find files for the given pattern(s).
C:\Users\scott\Documents\Codex\2026-10-11\lo\siftwing\work\optional-paddle\site-packages\paddle\utils\cpp_extension\extension_utils.py:712: UserWarning: No ccache found. Please be aware that recompiling all source files may be required. You can download and install ccache from: https://github.com/ccache/ccache/blob/master/doc/INSTALL.md
  warnings.warn(warning_message)
Creating model: ('PaddleOCR-VL-1.6-0.9B', None, None)
Using official model (PaddleOCR-VL-1.6), the model files will be automatically downloaded and saved in `C:\Users\scott\Documents\Codex\2026-10-11\lo\siftwing\work\optional-paddle\cache\paddlex\official_models\PaddleOCR-VL-1.6`.

Fetching 20 files:   0%|          | 0/20 [00:00<?, ?it/s]
Fetching 20 files:  15%|#5        | 3/20 [00:00<00:00, 23.30it/s]
Fetching 20 files:  70%|#######   | 14/20 [00:00<00:00, 68.06it/s]
Fetching 20 files:  95%|#########5| 19/20 [00:15<00:00, 68.06it/s]
Fetching 20 files: 100%|##########| 20/20 [00:16<00:00,  1.11s/it]
Fetching 20 files: 100%|##########| 20/20 [00:16<00:00,  1.19it/s]
Bucketed engine_config has no entry for resolved engine 'paddle_dynamic'; using an empty config for that engine.
Loading configuration file C:\Users\scott\Documents\Codex\2026-10-11\lo\siftwing\work\optional-paddle\cache\paddlex\official_models\PaddleOCR-VL-1.6\config.json
Loading weights file C:\Users\scott\Documents\Codex\2026-10-11\lo\siftwing\work\optional-paddle\cache\paddlex\official_models\PaddleOCR-VL-1.6\model.safetensors
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2
use GQA - num_heads: 16- num_key_value_heads: 2


```

