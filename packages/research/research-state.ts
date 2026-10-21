// Adapted from Wagalo 3e69fe8; Copyright (C) 2026; AGPL-3.0-or-later.
import { randomUUID } from "node:crypto";
import { loadSnapshot, openDb, saveSnapshot } from "./store.ts";
import { buildResearchPlan, type ResearchTrackKind } from "./research-planner.ts";

const RETENTION_MS = 30 * 24 * 3600_000;
const TRACKING_PARAM = /^(utm_.+|fbclid|gclid|mc_cid|mc_eid)$/i;

export type RequirementStatus = "unresolved" | "satisfied" | "not_established";

export type ResearchRequirement = {
  id: string;
  label: string;
  status: RequirementStatus;
  evidenceIds: string[];
  value?: string;
  note?: string;
};

export type ResearchRun = {
  id: string;
  question: string;
  requirements: ResearchRequirement[];
  tracks: {
    id: string;
    requirementIndex: number;
    kind: ResearchTrackKind;
    query: string;
    sourceTypes: string[];
    searchReservation: number;
    fetchReservation: number;
    searchesUsed: number;
    fetchesUsed: number;
    lastFailureCode?: string;
    lastNewUrlCount?: number;
    lastQuery?: string;
  }[];
  searches: {
    fingerprint: string;
    query: string;
    evidenceId: string;
    urls: string[];
    newUrlCount: number;
    newDomainCount: number;
    overlap: number;
    trackId?: string;
    failureCode?: string;
    at: string;
  }[];
  fetches: { canonicalUrl: string; requestedUrl?: string; evidenceId: string; contentHash?: string; at: string; trackId?: string }[];
  maxSearches: number;
  maxFetches: number;
  searchesUsed: number;
  fetchesUsed: number;
  consecutiveSaturatedSearches: number;
  duplicateSearches: number;
  duplicateFetches: number;
  responseCharacters: number;
  stopRecommended: boolean;
  stopReason?:
    | "requirements_resolved"
    | "search_budget_exhausted"
    | "fetch_budget_exhausted"
    | "deadline_exhausted"
    | "evidence_saturated";
  createdAt: string;
  updatedAt: string;
  collectorCheckpoint?: {
    remainingCandidates?: {
      query: string;
      trackId: string;
      items: import("./types.ts").EvidenceItem[];
    };
  };
};

export type CreateResearchRunInput = {
  question: string;
  requirements?: string[];
  maxSearches?: number;
  maxFetches?: number;
};

export function canonicalQuery(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}.]+/gu, " ")
    .trim()
    .replace(/\s+/g, " ");
}

export function canonicalUrl(value: string): string {
  try {
    const url = new URL(value);
    url.hash = "";
    url.hostname = url.hostname.toLowerCase();
    for (const key of [...url.searchParams.keys()])
      if (TRACKING_PARAM.test(key)) url.searchParams.delete(key);
    url.searchParams.sort();
    if (url.pathname !== "/") url.pathname = url.pathname.replace(/\/+$/, "");
    else url.pathname = "";
    return url.toString().replace(/\?$/, "");
  } catch {
    return value.trim();
  }
}

function requirementId(label: string, index: number): string {
  const slug = canonicalQuery(label)
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 48);
  return slug || `requirement-${index + 1}`;
}

export function persist(run: ResearchRun): ResearchRun {
  run.updatedAt = new Date().toISOString();
  saveSnapshot(
    {
      id: run.id,
      tool: "deep_research",
      kind: "research-run",
      title: run.question,
      body: JSON.stringify(run),
    },
    RETENTION_MS,
  );
  return run;
}

export function createResearchRun(input: CreateResearchRunInput): ResearchRun {
  const now = new Date().toISOString();
  const labels = [...new Set((input.requirements ?? []).map((v) => v.trim()).filter(Boolean))];
  const defaultSearches = Math.min(16, Math.max(6, labels.length * 2));
  const defaultFetches = Math.min(30, Math.max(10, labels.length * 4));
  const maxSearches = Math.min(Math.max(input.maxSearches ?? defaultSearches, 1), 20);
  const maxFetches = Math.min(Math.max(input.maxFetches ?? defaultFetches, 1), 30);
  const plan = buildResearchPlan(input.question, labels, { maxSearches, maxFetches });
  const run: ResearchRun = {
    id: `R${randomUUID()}`,
    question: input.question.trim(),
    requirements: labels.map((label, index) => ({
      id: requirementId(label, index),
      label,
      status: "unresolved",
      evidenceIds: [],
    })),
    tracks: plan.tracks.map((track) => ({
      ...track,
      searchesUsed: 0,
      fetchesUsed: 0,
    })),
    searches: [],
    fetches: [],
    maxSearches,
    maxFetches,
    searchesUsed: 0,
    fetchesUsed: 0,
    consecutiveSaturatedSearches: 0,
    duplicateSearches: 0,
    duplicateFetches: 0,
    responseCharacters: 0,
    stopRecommended: false,
    createdAt: now,
    updatedAt: now,
  };
  return persist(run);
}

export function getResearchRun(id: string): ResearchRun | null {
  const snap = loadSnapshot(id);
  if (!snap || snap.kind !== "research-run") return null;
  try {
    const run = JSON.parse(snap.body) as ResearchRun;
    run.duplicateSearches ??= 0;
    run.duplicateFetches ??= 0;
    run.responseCharacters ??= 0;
    run.tracks ??= buildResearchPlan(
      run.question,
      run.requirements.map((requirement) => requirement.label),
      { maxSearches: run.maxSearches, maxFetches: run.maxFetches },
    ).tracks.map((track) => ({ ...track, searchesUsed: 0, fetchesUsed: 0 }));
    for (const track of run.tracks) {
      track.searchesUsed ??= run.searches.filter((search) => search.trackId === track.id).length;
      track.fetchesUsed ??= run.fetches.filter((fetch) => fetch.trackId === track.id).length;
    }
    for (const search of run.searches) {
      search.newUrlCount ??= search.urls.length;
      search.newDomainCount ??= new Set(
        search.urls
          .map((url) => {
            try {
              return new URL(url).hostname;
            } catch {
              return "";
            }
          })
          .filter(Boolean),
      ).size;
      search.overlap ??= 0;
    }
    return run;
  } catch {
    return null;
  }
}

export function listResearchRuns(limit = 20): ResearchRun[] {
  return openDb()
    .prepare(
      "SELECT id FROM snapshots WHERE kind = ? AND expires_at > ? ORDER BY created_at DESC LIMIT ?",
    )
    .all("research-run", Date.now(), Math.min(Math.max(limit, 1), 100))
    .map((row) => getResearchRun(String(row.id)))
    .filter((run): run is ResearchRun => Boolean(run));
}

function requireRun(id: string): ResearchRun {
  const run = getResearchRun(id);
  if (!run)
    throw Object.assign(new Error(`Research run not found or expired: ${id}`), {
      code: "RESEARCH_RUN_NOT_FOUND",
    });
  return run;
}

export function updateResearchStop(run: ResearchRun, allowSaturation = true): void {
  // Lexical candidate support is not semantic completion; do not close on it.
  // run before durable candidates, search budget, and fetch budget are spent.
  if (run.requirements.length && run.requirements.every((requirement) => requirement.status !== 'unresolved')) {
    run.stopRecommended = true;
    run.stopReason = "requirements_resolved";
  } else if (allowSaturation && run.consecutiveSaturatedSearches >= 2) {
    run.stopRecommended = true;
    run.stopReason = "evidence_saturated";
  } else if (run.searchesUsed >= run.maxSearches) {
    run.stopRecommended = true;
    run.stopReason = "search_budget_exhausted";
  } else if (run.fetchesUsed >= run.maxFetches) {
    run.stopRecommended = true;
    run.stopReason = "fetch_budget_exhausted";
  }
}

export function inspectResearchSearch(id: string, query: string, forceRefresh = false) {
  const run = requireRun(id);
  const fingerprint = canonicalQuery(query);
  const prior = run.searches.find((s) => s.fingerprint === fingerprint);
  if (prior && !forceRefresh) {
    run.duplicateSearches += 1;
    persist(run);
  }
  return {
    duplicate: Boolean(prior) && !forceRefresh,
    priorEvidenceId: prior?.evidenceId,
    stopRecommended: run.stopRecommended,
    stopReason: run.stopReason,
  };
}

export function recordResearchSearch(
  id: string,
  query: string,
  evidenceId: string,
  urls: string[],
  forceRefresh = false,
  responseCharacters = 0,
  allowSaturation = true,
  detail: { trackId?: string; failureCode?: string } = {},
) {
  const run = requireRun(id);
  const fingerprint = canonicalQuery(query);
  const prior = run.searches.find((s) => s.fingerprint === fingerprint);
  if (prior && !forceRefresh) {
    run.duplicateSearches += 1;
    persist(run);
    return {
      duplicate: true,
      priorEvidenceId: prior.evidenceId,
      newUrlCount: 0,
      newDomainCount: 0,
      overlap: 1,
      stopRecommended: run.stopRecommended,
      stopReason: run.stopReason,
    };
  }
  const known = new Set(run.searches.flatMap((s) => s.urls));
  const normalized = [...new Set(urls.map(canonicalUrl))];
  const fresh = normalized.filter((url) => !known.has(url));
  const newDomains = new Set(
    fresh
      .map((url) => {
        try {
          return new URL(url).hostname;
        } catch {
          return "";
        }
      })
      .filter(Boolean),
  );
  const overlap = normalized.length ? (normalized.length - fresh.length) / normalized.length : 1;
  run.searches.push({
    fingerprint,
    query: query.trim(),
    evidenceId,
    urls: normalized,
    newUrlCount: fresh.length,
    newDomainCount: newDomains.size,
    overlap,
    trackId: detail.trackId,
    failureCode: detail.failureCode,
    at: new Date().toISOString(),
  });
  const track = run.tracks.find((candidate) => candidate.id === detail.trackId);
  if (track) {
    track.searchesUsed += 1;
    track.lastFailureCode = detail.failureCode;
    track.lastNewUrlCount = fresh.length;
  }
  run.searchesUsed += 1;
  if (track) track.lastQuery = query.trim();
  run.responseCharacters += Math.max(0, Math.trunc(responseCharacters));
  run.consecutiveSaturatedSearches = fresh.length ? 0 : run.consecutiveSaturatedSearches + 1;
  updateResearchStop(run, allowSaturation);
  persist(run);
  return {
    duplicate: false,
    newUrlCount: fresh.length,
    newDomainCount: newDomains.size,
    overlap,
    stopRecommended: run.stopRecommended,
    stopReason: run.stopReason,
  };
}

export function inspectResearchFetch(id: string, url: string, forceRefresh = false) {
  const run = requireRun(id);
  const normalized = canonicalUrl(url);
  const prior = [...run.fetches].reverse().find((f) => f.canonicalUrl === normalized || f.requestedUrl === normalized);
  if (prior && !forceRefresh) {
    run.duplicateFetches += 1;
    persist(run);
  }
  return {
    duplicate: Boolean(prior) && !forceRefresh,
    priorEvidenceId: prior?.evidenceId,
    contentHash: prior?.contentHash,
    stopRecommended: run.stopRecommended,
    stopReason: run.stopReason,
  };
}

export function recordResearchFetch(
  id: string,
  url: string,
  evidenceId: string,
  contentHash?: string,
  forceRefresh = false,
  responseCharacters = 0,
  detail: { trackId?: string; requestedUrl?: string } = {},
) {
  const run = requireRun(id);
  const normalized = canonicalUrl(url);
  const prior = [...run.fetches]
    .reverse()
    .find((f) => f.canonicalUrl === normalized && (!contentHash || f.contentHash === contentHash));
  if (prior && !forceRefresh) {
    run.duplicateFetches += 1;
    persist(run);
    return {
      duplicate: true,
      priorEvidenceId: prior.evidenceId,
      stopRecommended: run.stopRecommended,
      stopReason: run.stopReason,
    };
  }
  run.fetches.push({
    canonicalUrl: normalized,
    ...(detail.requestedUrl?{requestedUrl:canonicalUrl(detail.requestedUrl)}:{}),
    evidenceId,
    contentHash,
    trackId: detail.trackId,
    at: new Date().toISOString(),
  });
  const track = run.tracks.find((candidate) => candidate.id === detail.trackId);
  if (track) track.fetchesUsed += 1;
  run.fetchesUsed += 1;
  run.responseCharacters += Math.max(0, Math.trunc(responseCharacters));
  updateResearchStop(run);
  persist(run);
  return { duplicate: false, stopRecommended: run.stopRecommended, stopReason: run.stopReason };
}

export function nextResearchTrack(run: ResearchRun) {
  const active = run.tracks.filter(
    (track) => run.requirements[track.requirementIndex]?.status === "unresolved",
  );
  if (!active.length) return undefined;
  const unvisited = active.filter((track) => track.searchesUsed < track.searchReservation);
  const pool = unvisited.length ? unvisited : active;
  return [...pool].sort(
    (left, right) =>
      left.searchesUsed - right.searchesUsed ||
      left.fetchesUsed - right.fetchesUsed ||
      left.requirementIndex - right.requirementIndex ||
      run.tracks.indexOf(left) - run.tracks.indexOf(right),
  )[0];
}

export function researchTrackFetchAllowance(run: ResearchRun, trackId: string, desired: number) {
  const track = run.tracks.find((candidate) => candidate.id === trackId);
  if (!track || desired <= 0) return 0;
  const remaining = Math.max(0, run.maxFetches - run.fetchesUsed);
  const reservedForOthers = run.tracks
    .filter(
      (candidate) =>
        candidate.id !== trackId &&
        run.requirements[candidate.requirementIndex]?.status === "unresolved",
    )
    .reduce(
      (sum, candidate) => sum + Math.max(0, candidate.fetchReservation - candidate.fetchesUsed),
      0,
    );
  const ownReservation = Math.max(0, track.fetchReservation - track.fetchesUsed);
  const available = Math.max(0, remaining - reservedForOthers);
  return Math.min(desired, remaining, Math.max(ownReservation, available));
}

export function markRequirement(
  id: string,
  requirement: string,
  status: RequirementStatus,
  evidenceIds: string[] = [],
  value?: string,
) {
  const run = requireRun(id);
  const key = canonicalQuery(requirement);
  const row = run.requirements.find(
    (r) => canonicalQuery(r.id) === key || canonicalQuery(r.label) === key,
  );
  if (!row)
    throw Object.assign(new Error(`Unknown research requirement: ${requirement}`), {
      code: "RESEARCH_REQUIREMENT_NOT_FOUND",
    });
  row.status = status;
  if (status === 'satisfied' && (!evidenceIds.length || evidenceIds.some(evidenceId => loadSnapshot(evidenceId)?.kind !== 'page'))) throw new Error('INVALID_RESEARCH_EVIDENCE: support requires retained acquired sources');
  row.evidenceIds = [...new Set(evidenceIds)];
  if (status === "satisfied") row.value = value;
  else row.note = value;
  updateResearchStop(run);
  return persist(run);
}

export function closeUnresolvedRequirements(
  id: string,
  reason: ResearchRun["stopReason"],
  note: string,
) {
  const run = requireRun(id);
  for (const requirement of run.requirements) {
    if (requirement.status !== "unresolved") continue;
    requirement.status = "not_established";
    requirement.note = note;
  }
  run.stopRecommended = true;
  run.stopReason = reason;
  return persist(run);
}

export function researchPacket(run: ResearchRun) {
  return {
    runId: run.id,
    requirements: run.requirements,
    satisfiedRequirements: run.requirements.filter((r) => r.status === "satisfied"),
    unresolvedRequirements: run.requirements.filter((r) => r.status === "unresolved"),
    notEstablishedRequirements: run.requirements.filter((r) => r.status === "not_established"),
    evidence: [
      ...new Set([
        ...run.searches.map((s) => s.evidenceId),
        ...run.fetches.map((f) => f.evidenceId),
      ]),
    ],
    evidenceLedger: run.fetches.map((entry) => ({
      evidenceId: entry.evidenceId,
      url: entry.canonicalUrl,
      status: entry.evidenceId.startsWith("ERROR:")
        ? ("fetch_failed" as const)
        : ("fetched" as const),
    })),
    answerContract: {
      citeExactUrlForEveryMaterialClaim: true,
      requestedValueAbsentFromFetchedEvidence: "not established" as const,
      inferOrInventMissingValues: false,
    },
    budget: {
      maxSearches: run.maxSearches,
      maxFetches: run.maxFetches,
      searchesUsed: run.searchesUsed,
      fetchesUsed: run.fetchesUsed,
    },
    plan: run.tracks.map((track) => ({
      id: track.id,
      requirement: run.requirements[track.requirementIndex]?.label,
      kind: track.kind,
      query: track.query,
      searchesUsed: track.searchesUsed,
      fetchesUsed: track.fetchesUsed,
      lastFailureCode: track.lastFailureCode,
      lastNewUrlCount: track.lastNewUrlCount,
    })),
    stopRecommended: run.stopRecommended,
    stopReason: run.stopReason,
    nextBestAction: run.stopRecommended
      ? "Answer now. Cite exact evidenceLedger URLs and state each unsupported requested value as not established. Do not infer or invent missing values."
      : "Investigate the first unresolved requirement with one narrow query.",
  };
}

