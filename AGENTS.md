# Siftwing development

Reuse code from Wagalo, Wigolo, and Crawlee Cloud before writing new implementations.
Read all three relevant sources for a capability; record the reused source or demonstrated gap.
New code should primarily adapt contracts, storage, transports, and worker boundaries.
Preserve upstream attribution and exact commit/path records in third-party/imports.json.
Do not import private Git history, secrets, personal runtime data, or unrelated code.
Build incrementally. New behavior requires failing behavioral tests followed by verified passes.
Distinguish source presence, unit tests, native runtime evidence, browser observations, and live provider evidence.
All product interfaces call shared services. Unsupported capabilities must be explicit.
Run the complete test suite and public-tree review before a public push.
