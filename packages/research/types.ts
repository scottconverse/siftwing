// Adapted from Wagalo 3e69fe8; Copyright (C) 2026; AGPL-3.0-or-later.
export type Vertical = "general" | "code" | "docs" | "papers" | "news";

export type EngineQuality = "high" | "medium" | "low";

export type EngineOutcomeKind = "ok" | "error" | "skipped" | "timeout";

export interface RawHit {
  title: string;
  url: string;
  snippet: string;
  engine: string;
  publishedAt?: string;
  extra?: Record<string, string>;
}

export interface EngineSpec {
  id: string;
  name: string;
  verticals: Vertical[];
  quality: EngineQuality;
  weight: number;
  secondary?: boolean;
  keyGated?: boolean;
  needsToken?: boolean;
  description: string;
  source: "wigolo" | "halo" | "wagalo";
}

export interface EngineOutcome {
  engine: string;
  kind: EngineOutcomeKind;
  latencyMs: number;
  resultCount: number;
  kept: number;
  error?: string;
}

export interface EvidenceItem {
  citationId: string;
  title: string;
  url: string;
  snippet: string;
  source: string;
  engines: string[];
  rrf: number;
  rank: number;
  publishedAt?: string;
}

export interface SearchEnvelope {
  ok: true;
  evidenceId?: string;
  query: string;
  queriesExecuted: string[];
  vertical: Vertical;
  verticalReason: string;
  items: EvidenceItem[];
  coverage: {
    requested: number;
    returned: number;
    enginesUsed: string[];
    enginesFailed: string[];
    enginesSkipped: string[];
  };
  telemetry: EngineOutcome[];
  warnings: string[];
  elapsedMs: number;
  retrievedAt: string;
  cursor?: string;
}

export interface SearchRequest {
  query?: string;
  alsoTry?: string;
  category?: Vertical | "auto";
  maxResults?: number;
  cursor?: string;
}

export type FetchMethod = "http" | "tls" | "browser" | "stealth" | "challenge" | "actions";
export type ContentCompleteness = "full" | "partial" | "shell" | "challenge" | "blocked";
export type JsMode = boolean | "auto";
export type FetchMode = "default" | "stealth";

export interface BrowserAction {
  type: "click" | "type" | "wait" | "wait_for" | "scroll";
  selector?: string;
  text?: string;
  ms?: number;
}

export interface FetchEnvelope {
  ok: true;
  evidenceId?: string;
  contentHash?: string;
  originalUrl?: string;
  totalChars?: number;
  pageReferences?: { page: number; offset: number; chars: number; method: string; confidence?: number }[];
  passages?: { start: number; end: number; page?: number; score: number; matchedTerms: string[]; text: string }[];
  citationId: string;
  url: string;
  title: string;
  contentType: string;
  text: string;
  truncated: boolean;
  warnings: string[];
  elapsedMs: number;
  retrievedAt: string;
  fetchMethod: FetchMethod;
  contentCompleteness: ContentCompleteness;
  sessionId?: string;
  cursor?: string;
}

export interface FetchError {
  ok: false;
  code: string;
  message: string;
}

export type SearchResult = SearchEnvelope | FetchError;

export interface CrawlRequest {
  url: string;
  maxPages?: number;
  sameHost?: boolean;
  js?: boolean;
}

export interface CrawlEnvelope {
  ok: true;
  startUrl: string;
  items: EvidenceItem[];
  warnings: string[];
  elapsedMs: number;
  retrievedAt: string;
}

export type JobAction = "create" | "inspect" | "pause" | "resume" | "cancel";

export interface JobRecord {
  id: string;
  question: string;
  status: "running" | "paused" | "done" | "cancelled" | "error";
  search?: SearchEnvelope;
  fetched: FetchEnvelope[];
  warnings: string[];
  createdAt: string;
  updatedAt: string;
  error?: string;
  checkpoint?: { nextIndex: number };
}

export interface McpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

