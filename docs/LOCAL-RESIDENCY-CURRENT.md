# Local residency readback — 2026-10-12

A fresh read-only check at2026-10-12T17:44:46Z reached both native local APIs: LM Studio `/api/v1/models` and Ollama `/api/ps`. Neither reported a resident instance. No model was loaded, unloaded, swapped or generated, and no defaults/configuration changed.

The actual hardware probe reported available RAM16,810,557,440 bytes and available virtual memory12,385,701,888 bytes. Effective profile remains generic; the driver-reported GPU usable memory remains below the specified96GiB Strix profile minimum. This snapshot does not establish current free GPU allocation or a GPU execution path.

The earlier explicitly approved Halo64K estimate was21.76GiB with LOW confidence, before reserve and unverified allocation details. The new available-memory snapshot does not support loading it under the existing admission policy. Approval of the model choice remains recorded; admission has not been overridden. Existing gateway/cloud checks are not proof of the local/no-paid baseline.

Private receipt: parent outputs `Siftwing-local-residency-readback-2026-10-12.json`. This is inventory and hardware evidence, not an inference benchmark. Box B testing is deferred to Scott at his direction.
