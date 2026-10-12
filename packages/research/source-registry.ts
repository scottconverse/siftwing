// Adapted from Wagalo 3e69fe8; Copyright (C) 2026; AGPL-3.0-or-later.
export type ResearchSourceType =
  | "statute"
  | "regulation"
  | "enforcement"
  | "court"
  | "docket"
  | "agency"
  | "secondary"
  | "community"
  | "code"
  | "paper";

export type SourceAuthority = "official" | "independent" | "community";

export type SourceDefinition = {
  sourceType: ResearchSourceType;
  domains: string[];
  authority: SourceAuthority;
  pathHints?: string[];
};

export type JurisdictionSources = {
  jurisdiction: string;
  aliases: string[];
  sources: SourceDefinition[];
};

export type SourceRegistry = ReadonlyArray<JurisdictionSources>;

const BUILT_INS: JurisdictionSources[] = [
  {
    jurisdiction: "United States",
    aliases: ["united states", "u.s.", "us", "federal", "nationwide"],
    sources: [
      { sourceType: "statute", domains: ["uscode.house.gov", "congress.gov"], authority: "official" },
      { sourceType: "regulation", domains: ["ecfr.gov", "federalregister.gov"], authority: "official" },
      { sourceType: "enforcement", domains: ["ftc.gov", "justice.gov", "sec.gov"], authority: "official" },
      { sourceType: "court", domains: ["supremecourt.gov", "uscourts.gov"], authority: "official" },
      { sourceType: "docket", domains: ["courtlistener.com", "pacer.uscourts.gov"], authority: "independent" },
    ],
  },
  {
    jurisdiction: "Colorado",
    aliases: ["colorado", "colo."],
    sources: [
      { sourceType: "statute", domains: ["leg.colorado.gov"], authority: "official" },
      { sourceType: "enforcement", domains: ["coag.gov"], authority: "official" },
      { sourceType: "agency", domains: ["co.gov"], authority: "official" },
      { sourceType: "court", domains: ["courts.state.co.us"], authority: "official" },
      { sourceType: "docket", domains: ["courts.state.co.us", "courtlistener.com"], authority: "official" },
    ],
  },
  {
    jurisdiction: "Minnesota",
    aliases: ["minnesota", "minn."],
    sources: [
      { sourceType: "statute", domains: ["revisor.mn.gov"], authority: "official" },
      { sourceType: "enforcement", domains: ["ag.state.mn.us"], authority: "official" },
      { sourceType: "agency", domains: ["mn.gov"], authority: "official" },
      { sourceType: "court", domains: ["mncourts.gov"], authority: "official" },
      { sourceType: "docket", domains: ["mncourts.gov", "courtlistener.com"], authority: "official" },
    ],
  },
  {
    jurisdiction: "California",
    aliases: ["california", "calif."],
    sources: [
      { sourceType: "statute", domains: ["leginfo.legislature.ca.gov"], authority: "official" },
      { sourceType: "enforcement", domains: ["oag.ca.gov"], authority: "official" },
      { sourceType: "court", domains: ["courts.ca.gov"], authority: "official" },
      { sourceType: "docket", domains: ["courts.ca.gov", "courtlistener.com"], authority: "official" },
    ],
  },
  {
    jurisdiction: "New York",
    aliases: ["new york", "n.y."],
    sources: [
      { sourceType: "statute", domains: ["nysenate.gov"], authority: "official" },
      { sourceType: "enforcement", domains: ["ag.ny.gov"], authority: "official" },
      { sourceType: "court", domains: ["nycourts.gov"], authority: "official" },
      { sourceType: "docket", domains: ["iapps.courts.state.ny.us", "courtlistener.com"], authority: "official" },
    ],
  },
  {
    jurisdiction: "Oregon",
    aliases: ["oregon"],
    sources: [
      { sourceType: "statute", domains: ["oregonlegislature.gov"], authority: "official" },
      { sourceType: "enforcement", domains: ["doj.state.or.us"], authority: "official" },
      { sourceType: "court", domains: ["courts.oregon.gov"], authority: "official" },
      { sourceType: "docket", domains: ["courts.oregon.gov", "courtlistener.com"], authority: "official" },
    ],
  },
  {
    jurisdiction: "Massachusetts",
    aliases: ["massachusetts", "mass."],
    sources: [
      { sourceType: "statute", domains: ["malegislature.gov"], authority: "official" },
      { sourceType: "enforcement", domains: ["mass.gov"], authority: "official" },
      { sourceType: "court", domains: ["mass.gov"], authority: "official", pathHints: ["courts"] },
      { sourceType: "docket", domains: ["masscourts.org", "courtlistener.com"], authority: "official" },
    ],
  },
];

export function createSourceRegistry(additions: JurisdictionSources[] = []): SourceRegistry {
  const replaced = new Set(additions.map((entry) => entry.jurisdiction.toLowerCase()));
  return [...additions, ...BUILT_INS.filter((entry) => !replaced.has(entry.jurisdiction.toLowerCase()))];
}

export const DEFAULT_SOURCE_REGISTRY = createSourceRegistry();

const SOURCE_TYPES = new Set<ResearchSourceType>([
  "statute", "regulation", "enforcement", "court", "docket", "agency",
  "secondary", "community", "code", "paper",
]);

export function loadSourceRegistry(path: string): SourceRegistry {
  const parsed = JSON.parse(readFileSync(path, "utf8")) as unknown;
  if (!Array.isArray(parsed)) throw new Error("Wagalo source registry must be a JSON array");
  const additions = parsed.map((raw, index) => {
    const entry = raw as Partial<JurisdictionSources>;
    if (!entry || typeof entry.jurisdiction !== "string" || !Array.isArray(entry.aliases) || !Array.isArray(entry.sources))
      throw new Error(`Invalid source registry jurisdiction at index ${index}`);
    const sources = entry.sources.map((rawSource, sourceIndex) => {
      const source = rawSource as Partial<SourceDefinition>;
      if (!source.sourceType || !SOURCE_TYPES.has(source.sourceType) || !Array.isArray(source.domains) || !source.domains.every((domain) => typeof domain === "string" && /^[a-z0-9.-]+$/i.test(domain)) || !source.authority || !["official", "independent", "community"].includes(source.authority))
        throw new Error(`Invalid source registry source at ${index}.${sourceIndex}`);
      return { ...source, domains: source.domains.map((domain) => domain.toLowerCase()) } as SourceDefinition;
    });
    return { jurisdiction: entry.jurisdiction, aliases: entry.aliases.map(String), sources };
  });
  return createSourceRegistry(additions);
}

export function activeSourceRegistry(): SourceRegistry {
  const path = process.env.WAGALO_SOURCE_REGISTRY?.trim();
  return path ? loadSourceRegistry(path) : DEFAULT_SOURCE_REGISTRY;
}

export function detectJurisdictions(text: string, registry: SourceRegistry = activeSourceRegistry()) {
  const normalized = text.toLowerCase();
  const matches = registry.filter((entry) =>
    entry.aliases.some((alias) => new RegExp(`(?:^|[^a-z])${alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:$|[^a-z])`, "i").test(normalized)),
  );
  return matches.length ? matches : registry.filter((entry) => entry.jurisdiction === "United States");
}

export function sourceTargets(
  text: string,
  sourceTypes: ResearchSourceType[],
  registry: SourceRegistry = activeSourceRegistry(),
) {
  return detectJurisdictions(text, registry).flatMap((jurisdiction) =>
    jurisdiction.sources
      .filter((source) => sourceTypes.includes(source.sourceType))
      .map((source) => ({ jurisdiction: jurisdiction.jurisdiction, ...source })),
  );
}
import { readFileSync } from "node:fs";

