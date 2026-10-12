# Research quality corpus

The initial targets were declared on 11 October 2026 before quality-driven ranking or answer tuning. They are requirements, not results. `longmont-cases.json` records primary sources inspected with the web reader on that date, expected narrow facts, and claims the source does not establish. Retain source retrieval timestamps and hashes in each evaluation run; the original page may change.

These annotations were checked by the implementing agent against source text. They are not Scott's independent audit or a second human annotation. The corpus is a starting baseline, not certification of the full question set: actual minutes/record retrieval, the OCR hard-page corpus and independent annotation still need completion. The holdout split must remain unused for tuning; expose it only to the scorer after candidate behavior is frozen.

Keep discovery listing coverage, source accessibility, extraction fidelity and semantic answer support as separate measurements. A real live engine call is needed for live discovery metrics; fixture engines cannot substitute for it. Report failed/blocked sources on the original denominator. Evaluate fresh and warm caches separately. Never use target seed URLs as proof of no-URL discovery.

Source types needed before the full suite closes: digital PDF, image-only PDF, mixed PDF, rotated/noisy scans, multiple columns, tables/forms, long HTML, conflicting/conditional source text, blocked/challenge responses and JavaScript shells. Add owned fixtures with exact expected text, critical values, page counts and hashes, and retain URLs/hashes for public civic PDFs. No OCR or final answer quality pass is claimed by adding this file.
