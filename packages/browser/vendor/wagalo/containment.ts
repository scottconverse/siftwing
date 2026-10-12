// Reused wagalo 3e69fe8e9cd51acb47e88906526e7b783fa2fe51. SPDX-License-Identifier: AGPL-3.0-or-later
/**
 * Process containment.
 * POSIX: tracked PIDs + kill-on-cancel.
 * Windows: real CreateJobObjectW + JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE via koffi.
 * Measured on Windows 11 (soak 2026-09-11): koffi attach works when given a PID.
 * chromium.launch() Browser has no process(); use BrowserServer (launchServer).
 */
import { createRequire } from "node:module";

const pids = new Set<number>();

type WinJob = {
  handle: unknown;
  assign: (pid: number) => boolean;
  kill: () => void;
  close: () => void;
};

const jobs = new Map<number, WinJob>();

export function trackPid(pid: number) {
  if (pid > 0) pids.add(pid);
}

export function untrackPid(pid: number) {
  jobs.get(pid)?.close();
  jobs.delete(pid);
  pids.delete(pid);
}

export function trackedPids(): number[] {
  return [...pids];
}

export function killTracked(signal: NodeJS.Signals = "SIGTERM") {
  for (const pid of [...pids]) killPid(pid, signal);
}

export function killPid(pid: number, signal: NodeJS.Signals = "SIGTERM") {
  if (!pids.has(pid)) return;
  try { jobs.get(pid)?.kill(); } catch { /* already exited */ }
  try { process.kill(process.platform === "win32" ? pid : -pid, signal); } catch { try { process.kill(pid, signal); } catch { /* exited */ } }
  untrackPid(pid);
}

function loadWinJob(): WinJob | null {
  if (process.platform !== "win32") return null;
  // koffi + kernel32. Struct layout is x64 Windows.
  const requireKoffi = createRequire(import.meta.url);
  const koffi = requireKoffi("koffi") as {
    load: (dll: string) => { func: (sig: string) => (...a: unknown[]) => unknown };
    struct: (name: string, fields: string) => unknown;
    pointer: (t: string) => unknown;
  };
  const k32 = koffi.load("kernel32.dll");
  const CreateJobObjectW = k32.func("void* __stdcall CreateJobObjectW(void *attr, const char16_t *name)") as (
    a: null,
    n: null,
  ) => unknown;
  const AssignProcessToJobObject = k32.func("bool __stdcall AssignProcessToJobObject(void *hJob, void *hProcess)") as (
    j: unknown,
    p: unknown,
  ) => boolean;
  const OpenProcess = k32.func("void* __stdcall OpenProcess(uint32 access, bool inherit, uint32 pid)") as (
    a: number,
    i: boolean,
    pid: number,
  ) => unknown;
  const CloseHandle = k32.func("bool __stdcall CloseHandle(void *h)") as (h: unknown) => boolean;
  const TerminateJobObject = k32.func("bool __stdcall TerminateJobObject(void *hJob, uint32 code)") as (
    j: unknown,
    c: number,
  ) => boolean;
  const SetInformationJobObject = k32.func(
    "bool __stdcall SetInformationJobObject(void *hJob, int cls, void *info, uint32 cb)",
  ) as (j: unknown, cls: number, info: Buffer, cb: number) => boolean;

  const handle = CreateJobObjectW(null, null);
  if (!handle) return null;

  // JOBOBJECT_EXTENDED_LIMIT_INFORMATION, LimitFlags at offset 16 on x64
  // (two LARGE_INTEGER then DWORD LimitFlags). JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE = 0x2000.
  // BASIC_LIMIT_INFORMATION (64) + IO_COUNTERS (48) + four SIZE_T (32) on x64.
  const info = Buffer.alloc(144);
  info.writeUInt32LE(0x2000, 16);
  if (!SetInformationJobObject(handle, 9, info, info.length)) { CloseHandle(handle); throw new Error("SetInformationJobObject failed"); }

  const PROCESS_SET_QUOTA = 0x0100;
  const PROCESS_TERMINATE = 0x0001;
  const PROCESS_QUERY_LIMITED = 0x1000;

  return {
    handle,
    assign(pid: number) {
      const proc = OpenProcess(PROCESS_SET_QUOTA | PROCESS_TERMINATE | PROCESS_QUERY_LIMITED, false, pid);
      if (!proc) return false;
      const ok = AssignProcessToJobObject(handle, proc);
      CloseHandle(proc);
      return ok;
    },
    kill() {
      TerminateJobObject(handle, 1);
    },
    close() { CloseHandle(handle); },
  };
}

export async function win32JobAttach(pid: number): Promise<{ ok: boolean; warning: string }> {
  trackPid(pid);
  if (process.platform !== "win32") return { ok: false, warning: "JOB_OBJECT_POSIX_PGID" };
  try {
    if (jobs.has(pid)) return { ok: true, warning: "JOB_OBJECT_ATTACHED" };
    const winJob = loadWinJob();
    if (!winJob) return { ok: false, warning: "JOB_OBJECT_CREATE_FAILED" };
    const ok = winJob.assign(pid);
    if (ok) jobs.set(pid, winJob); else winJob.close();
    return { ok, warning: ok ? "JOB_OBJECT_ATTACHED" : "JOB_OBJECT_ASSIGN_FAILED" };
  } catch (err) {
    return { ok: false, warning: `JOB_OBJECT_UNAVAILABLE:${err instanceof Error ? err.message.slice(0, 80) : "err"}` };
  }
}
