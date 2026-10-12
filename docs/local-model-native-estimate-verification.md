# Selected local model estimate

The installed CLI at `C:\Users\scott\.lmstudio\bin\lms.exe` advertises `load --estimate-only`. On 2026-10-12 the exact command `lms load halo/qwen3.8-27b-q6-fast --gpu max --context-length 65536 --estimate-only` exited 0 without loading a model. Native inventory `lms ps --json` returned an empty list.

Its estimate was **21.76 GiB GPU memory / 21.76 GiB total memory**, confidence **LOW**, with a message that its own configured resource guardrails may permit loading. This is a provider estimate, not measured allocation or proof of runtime/KV memory. The restricted inventory command stalled while the CLI tried to wake its service; that owned command was ended, and the same read-only inventory completed immediately with native IPC access. LM Studio was running as a service afterward. No model load/swap, server-default, GPU allocation or driver change occurred.

One fresh native capacity probe measured 21.75 GiB available physical RAM and 18.66 GiB available virtual memory. Driver-reported GPU-usable capacity was 64 GiB; GPU-free memory remains unknown. Detection remains generic under the original 96 GiB GPU-usable Strix minimum. The LOW-confidence aggregate estimate does not fill the missing runtime/KV/GPU-free inputs or satisfy Siftwing's separate reserve policy, so the selected model remains unloaded.

The immutable observation is `../outputs/Siftwing-native-LM-estimate-2026-10-12.json` outside the repository. This check identifies the native estimate capability and retains its uncertainty; it does not close local-generation or residency acceptance.
