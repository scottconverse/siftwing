# M7 acceptance

| Row | Status | Evidence |
| --- | --- | --- |
| M7-1 | PASS | One `bindFeedback` helper handles the 85 static controls through `action()` and all eight JS-created button sites. Click immediately sets `aria-busy`, disables the button and shows the CSS spinner with `Working…`; a minimum 400 ms busy interval ends in an adjacent green `Done` or red error. State is keyed by control identity and reapplied when research polling rebuilds a button. CSP Playwright test with 600 ms intercepted API replies: 2 passed, 0 failed; existing `console-evidence` fake DOM tests: 2 passed, 0 failed. Source scan confirms zero `.onclick=` handlers and one click listener in the shared helper. |
| M7-2 | PASS | Sticky header shows connection, running jobs and latest error. While connected and visible, passive 2 s polling reads research_list, document_list, synthesis_list, ask_list and browser_list; a 1 s local timer refreshes each running name, plain stage and m:ss. Items link to their controls. Intercepted Chrome screenshots: work/m7-data/ux/m7-2-idle.png and m7-2-two-running.png; the latter shows a Longmont research run and PDF job with distinct stages and elapsed times. |
