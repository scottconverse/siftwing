# Interrupted model invocation recovery

On initial broker ownership of a Platform object, persisted `RUNNING` invocations become durable `FAILED` receipts with `INTERRUPTED`. They keep their requested route, actual attributes and usage as originally stored. Recovery does not replay a provider request, invent output or load a model. Completed receipts are unchanged.

Sibling brokers on the same live Platform object remain supported. An in-process owner count prevents their construction from incorrectly recovering another live broker's work. Each close releases its count only after physical settlement. This is not a cross-process lease: running multiple service owners against the same data directory remains unsupported and unverified.

## Evidence

Relevant baseline: `node --test tests/broker*.test.mjs` passed 44 tests, 0 failed/skipped, 814.1439 ms (`Siftwing-broker-recovery-baseline.txt`). Initial assertion RED passed 0/2, 505.4662 ms (`Siftwing-broker-recovery-red.txt`): reopened invocation remained `RUNNING`; exclusive-owner behavior was absent.

The first implementation passed 44/46, 1002.3153 ms (`Siftwing-broker-recovery-green.txt`). Its exclusive-owner approach contradicted two existing tests that intentionally share a Platform object. Those existing assertions were preserved. The new exclusive-owner assertion was replaced with the compatible requirement that sibling construction must leave live work unchanged; the implementation now tracks ownership rather than rejecting it.

Final command:

```powershell
node --test tests/broker*.test.mjs
```

Observed (`Siftwing-broker-recovery-green2.txt`):

```text
tests 46
pass 46
fail 0
cancelled 0
skipped 0
todo 0
duration_ms 1157.5704
```

The recovery test seeds an interrupted receipt in genuine Platform SQLite storage, closes/reopens it, constructs the broker and verifies durable failure, unchanged successful receipts, no provider requests and persistence over another reopen. This is a simulated interruption with real storage, not evidence of forced process death during a live generation. No model inference, paid API or global setting was used.
