# Attachment identity and municipal relationships

Source inspection found that the retained collector used cacheGet(page.url), which selects the first historical acquisition with that URL. A new fetch could therefore discover links from an older version. The collector now reads the full retained body by this fetch's exact evidence identity, falling back only to the current fetch text. Its original budgets and source isolation remain unchanged.

The reused Wagalo planner classified legal complaints, orders, dispositions and dockets, but omitted municipal minutes, agendas, staff reports and packets. Those explicit labels now create distinct relationship types. Ordinances and resolutions also retain their own types. A scheduled agenda is not promoted to a completed action. Non-HTTP or credential-bearing attachment links are excluded; private-address isolation remains the acquisition layer's responsibility.

One focused case uses two immutable acquisitions of the same URL. It checks that the current source supplies its new minutes attachment and does not supply the historical link. It reuses the existing Platform/evidence/research fixture; no network or model call runs.

Initial RED command: node --test tests/research-outcomes.test.mjs — 5 tests, 4 passed, 1 failed, duration 385.05 ms. The new attachment was not followed. Two intermediate runs stayed red: correcting the evidence lookup alone did not add missing municipal relationship classification, and the original follow-through assertion did not respect the track's reserved fetch budget. The final case asserts the current relationship edge and preserves those budgets; it does not claim a live municipal record was retrieved.

Final command: node --test tests/research-outcomes.test.mjs tests/research.test.mjs tests/research-budgets.test.mjs — 9 tests, 9 passed, 0 failed, 0 cancelled, 0 skipped, 0 todo, duration 607.0556 ms. Existing reserved-budget, restart deadline, absent-evidence and full-document passage checks passed.

This is source-version and relationship correctness evidence. Live records, attachment access, page references, quality recall/precision targets and semantic support still require their own proof. No quality target was changed.
