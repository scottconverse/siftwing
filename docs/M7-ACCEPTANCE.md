# M7 acceptance

| Row | Status | Evidence |
| --- | --- | --- |
| M7-1 | PASS | One `bindFeedback` helper handles the 85 static controls through `action()` and all eight JS-created button sites. Click immediately sets `aria-busy`, disables the button and shows the CSS spinner with `Working…`; a minimum 400 ms busy interval ends in an adjacent green `Done` or red error. State is keyed by control identity and reapplied when research polling rebuilds a button. CSP Playwright test with 600 ms intercepted API replies: 2 passed, 0 failed; existing `console-evidence` fake DOM tests: 2 passed, 0 failed. Source scan confirms zero `.onclick=` handlers and one click listener in the shared helper. |
| M7-2 | PASS | Sticky header shows connection, running jobs and latest error. While connected and visible, passive 2 s polling reads research_list, document_list, synthesis_list, ask_list and browser_list; a 1 s local timer refreshes each running name, plain stage and m:ss. Items link to their controls. Intercepted Chrome screenshots: work/m7-data/ux/m7-2-idle.png and m7-2-two-running.png; the latter shows a Longmont research run and PDF job with distinct stages and elapsed times. |
| M7-3 | PASS | JS-keyed panels sit below Start research, each dynamic Process PDF button, Create cited answer and Ask start. They show Waiting/Running/Done/Failed/Cancelled, plain stage and a 1 s elapsed timer; PDF panels state the 15 s/page estimate. In the M7-6 live walk, research completion pointed to Process PDF, the PDF completion pointed to Create cited answer, and the answer panel showed Done and the answer. The next control scrolled into view and was highlighted for 3 s despite the 2 s research re-render. See `work/m7-data/ux/research-next-step.png`, `pdf-mid-run.png`, `pdf-next-step.png` and `answer-final-visible.png`. |
| M7-4 | PASS | Start Menu `#token=` is copied into the token box, removed from the address, then connects on window load. Missing token, HTTP 401 and unreachable service have distinct plain-language messages in both the local result and sticky error bar; manual Connect remains available. CSP Chrome test: 1 passed, 0 failed. |
| M7-5 | PASS | `package.json` and `packages/installer/windows-release.json` both say `0.1.0-dev.9`. `node packages/installer/make-release-kit.mjs work/m6-kit/local-dev9` exited 0 and reported `developer-reviewed-local-install`, `pinsVerified: 4`, `version: 0.1.0-dev.9`. The kit was rebuilt at the same path after the final M7-7 console error-message correction, so it contains the final source. Kit: `work/m6-kit/local-dev9`. |
| M7-6 | PASS | The dev.9 kit installed as `INSTALLED_NOT_STARTED` using explicit scratch install, bootstrap and shortcut folders, and the installed config was set to port 4323 without a BOM. The scratch token connected automatically. A 1280×900 Playwright recording of the full click walk is `work/m7-data/ux/page@f8da0603772f7f19fda87486049a441c.webm`. Event-time checks saw `aria-busy=true` for Start research, Process PDF and Create cited answer; screenshots are `research-immediate.png`, `pdf-immediate.png`, `answer-immediate.png`, `research-next-step.png`, `pdf-mid-run.png`, `pdf-next-step.png` and `answer-final-visible.png`. The answer was “Longmont issued 5,377 building permits year to date.” with a page 1 text-layer citation; clicking [Source] showed a highlighted quote in `answer-source-passage.png`. The first recorded scratch PID 29572 later exited and was verified absent; the scratch launcher reported it interrupted. For the supplemental answer screenshot, the launcher started PID 24948, then its own stop returned `STOPPED`, and that exact PID was verified absent. Scratch uninstall returned `DEACTIVATED` with data preserved. `work/m7-processes.txt` records both PIDs. |
| M7-7 | PASS | Final `npm test` exited 0: 132 passed, 0 failed, 0 skipped. The three console tests outside that list returned 22 passed and the same one pre-existing document-console assertion failure, matching the M6 baseline. Their fake DOM contexts now supply the standard timer needed by the feedback helper without weakening assertions. A non-network provider error retains its original text; the M7 connection test still passes. Exact scratch process lists were empty, both recorded PIDs were absent, port 4323 had no listener, and the scratch shortcut folder had zero `.lnk` files. |

Final M7-7 output:

```text
npm test: tests 132, pass 132, fail 0, skipped 0, exit 0
document-console + model-console + support-console: tests 23, pass 22, fail 1 (pre-existing document console assertion)
node.exe matching work\m7-data\: 0
python.exe matching work\m7-data\: 0
recorded pid 29572 absent: True
recorded pid 24948 absent: True
port 4323 listeners: 0
scratch shortcuts: 0
```
