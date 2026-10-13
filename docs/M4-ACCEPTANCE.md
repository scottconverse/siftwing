# M4 acceptance

Baseline: M3 `aa1f747`, fast-forwarded locally into main, then branch m4.
Started 2026-10-13 02:51:28 UTC (October 12, 8:51 PM Mountain).
Scope: one gateway route; cited synthesis over finished M3 evidence. No pushes.
Budgets: 4 active hours total, 40 minutes per row, 30 minutes without progress,
initial failed check plus at most two corrections per defect across rows.
One agent. Bounded-project-execution applies with the directive's budgets.
Scratch: work/m4-data only. Server lifecycle ledger: work/m4-processes.txt.
This file is also the compact execution note; no old handoff/log/status docs read.

| Row | Status |
|---|---|
| M4-1 Gateway | PASS |
| M4-2 Cited CLI answer | NOT STARTED |
| M4-3 Honest gaps | NOT STARTED |
| M4-4 Cancel | NOT STARTED |
| M4-5 Failure kinds | NOT STARTED |
| M4-6 Console | NOT STARTED |
| M4-7 Same everywhere | NOT STARTED |
| M4-8 Scoped suite | NOT STARTED |

## M4-1 — Gateway reachable

Read the specified Local-AI-OAuth-Gateway-Guide.md. Used its documented
client-key.txt only, loaded into SIFTWING_GATEWAY_API_KEY in process environment.
No config files, credential stores or other apps searched for a key.
No secret values printed or saved. Existing gateway was reused, not started.

Command (PowerShell; secret assignment reads only the guide's documented path):

```powershell
$env:SIFTWING_GATEWAY_API_KEY = (Get-Content -LiteralPath 'C:\Users\scott\Documents\Codex\2026-10-11\files-pasted-by-the-user-yes\work\cliproxyapi\client-key.txt' -Raw).Trim()
$body = @{model='codex-oauth-gpt-6.1-sol';messages=@(@{role='user';content='Reply with one short sentence confirming you can return text.'});max_tokens=64;stream=$false} | ConvertTo-Json -Depth 5
$watch = [Diagnostics.Stopwatch]::StartNew()
$reply = Invoke-RestMethod 'http://127.0.0.1:8317/v1/chat/completions' -Method Post -Headers @{Authorization=('Bearer '+$env:SIFTWING_GATEWAY_API_KEY)} -ContentType 'application/json' -Body $body -TimeoutSec 60
$watch.Stop()
# Retain only model, usage, elapsed time and returned text; clear environment afterward.
```

Pasted output:

```json
{
  "status": "PASS",
  "requestedModel": "codex-oauth-gpt-6.1-sol",
  "reportedModel": "gpt-6.1-sol",
  "inputTokens": 313,
  "outputTokens": 9,
  "durationMs": 3620,
  "text": "I can return text."
}
```

Credential-free receipt: work/m4-data/gateway-receipt.json.
Initial route check passed; no corrections. HTTP 401 and timeout are named in
the check's catch handler; product failure behavior is checked under M4-5.

Next: M4-2. Reuse existing synthesis services/transports where applicable.
