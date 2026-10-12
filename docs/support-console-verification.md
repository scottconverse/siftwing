# Assessment and offline answer console

`apps/support-console.js` reuses the existing console `call`/`action`, DOM option, retained-job inspection and explicit frozen-route patterns. Parent owns the section placement in `console.html` and script delivery. No framework, new backend, queue or model picker was added.

The user lists successful cited drafts, explicitly inspects one, then chooses exact reviewed passages and claim indexes. Neither multi-selection is preselected. Source labels include evidence ID, page when available, exact offsets and text; the retained draft receipt preserves complete citations, provenance and gaps. The scope label must declare what is being reviewed. The judge route is entered explicitly or copied with a button from the Models panel's retained frozen route; this panel never selects or loads a model.

The separate assessment button is enabled only with an inspected matching draft, nonempty explicit selections, route and bounded limits. It calls `support_create` once with those exact choices and warns that it uses the judge model. Listing, inspection and cancellation use existing `support_list/get/result/cancel`. Running jobs are inspected without reading nonexistent output or starting more work. Terminal results retain every dimension, quote binding, scope hash and invocation receipt.

The distinct **offline assessed answer** button sends only the draft ID and explicitly selected 1–8 retained assessment IDs to `support_answer`. It displays admitted candidates or intentional `answer:null`, and shows the complete withholding/coverage receipt. Repeated/conflicting judgments, not-found verdicts and original gaps remain visible. No model call is implied by admission. All output remains PARTIAL, model judgement, uncertified; the original draft stays unchanged. Selection changes clear the prior answer, and asynchronous inspection/admission results are ignored after the relevant selection changes. Rendering uses `textContent` and DOM-created options; untrusted source text is never HTML.

## Focused verification

One actual-script fixture reuses the existing document/model console VM/DOM test pattern. It checks initial disabled actions/no requests, blank draft choice, unselected passages/claims, explicit copied route and exact `support_create` arguments, no automatic assessment selection, not-found withholding displayed by offline admission, zero extra generation/OCR calls, and clearing stale output on draft change.

Command: `node --test tests/support-console.test.mjs`: 1 passed, 0 failed, 0 cancelled, 0 skipped; 107.6773 ms. Exact result is retained in `work/support-console-GREEN.txt`. `node --check apps/support-console.js` also passes. This fixture verifies behavior against injected shared-operation responses; it does not establish a rendered browser workflow or a native model judgement. Parent performs the actual retained-record UI inspection separately, without new generation/OCR.

No real provider/model/OCR/browser/configuration work occurred in this slice. Sources reused are the existing primary-project-backed shared operations plus console/document/model adapters; new code is the minimal assessment/admission UI glue. Core provenance is retained in the support and synthesis source-origin manifests.

DOM IDs: `supportDrafts`, `supportDraftsRefresh`, `supportDraftInspect`, `supportDraftReceipt`, `supportPassages`, `supportClaims`, `supportScopeLabel`, `supportRouteId`, `supportUseRoute`, `supportMaxTokens`, `supportTimeout`, `supportStart`, `supportAssessments`, `supportAssessmentsRefresh`, `supportInspect`, `supportCancel`, `supportAnswer`, `supportStatus`, `supportAssessmentReceipt`, `supportAnswerOutput`, `supportAdmissionReceipt`.
