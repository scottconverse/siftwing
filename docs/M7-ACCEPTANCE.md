# M7 acceptance

| Row | Status | Evidence |
| --- | --- | --- |
| M7-1 | PASS | One `bindFeedback` helper handles the 85 static controls through `action()` and all eight JS-created button sites. Click immediately sets `aria-busy`, disables the button and shows the CSS spinner with `Working…`; a minimum 400 ms busy interval ends in an adjacent green `Done` or red error. State is keyed by control identity and reapplied when research polling rebuilds a button. CSP Playwright test with 600 ms intercepted API replies: 2 passed, 0 failed; existing `console-evidence` fake DOM tests: 2 passed, 0 failed. Source scan confirms zero `.onclick=` handlers and one click listener in the shared helper. |
