import { lookup } from "node:dns/promises";
import { isIP } from "node:net";
import { guardUrl } from '../wigolo/watch/ssrf.ts';

const META = new Set(["metadata.google.internal", "metadata.google.com", "169.254.169.254"]);

function ipv4Octets(host: string): number[] | null {
  const m = host.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (!m) return null;
  return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])];
}

export function isPrivateIp(addr: string): boolean {
  const v = isIP(addr);
  if (v === 4) {
    const o = ipv4Octets(addr);
    if (!o) return true;
    const [a, b] = o;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true;
    return false;
  }
  if (v === 6) {
    const x = addr.toLowerCase();
    if (x === "::" || x === "::1" || x === "0:0:0:0:0:0:0:1") return true;
    if (/^fe[89ab]/.test(x) || x.startsWith("ff")) return true;
    if (x.startsWith("fc") || x.startsWith("fd")) return true;
    if (x.startsWith("::ffff:")) return isPrivateIp(x.slice(7));
    return false;
  }
  return true;
}

export function assertPublicHostname(host: string) {
  const h = host.toLowerCase();
  if (h === "localhost" || h === "0.0.0.0" || h.endsWith(".local") || h.endsWith(".internal") || META.has(h)) {
    throw Object.assign(new Error("Loopback and internal hosts are out of public research scope"), { code: "LOCAL_SPLIT" });
  }
  if (ipv4Octets(h) && isPrivateIp(h)) {
    throw Object.assign(new Error("Private address is blocked"), { code: "SSRF_DENIED" });
  }
}

export async function resolvePublic(host: string): Promise<string[]> {
  host = host.replace(/^\[|\]$/g, "");
  assertPublicHostname(host);
  if (isIP(host)) {
    if (isPrivateIp(host)) throw Object.assign(new Error("Private address is blocked"), { code: "SSRF_DENIED" });
    return [host];
  }
  const addrs = await lookup(host, { all: true, verbatim: true });
  const ips = addrs.map((a) => a.address);
  if (!ips.length) throw Object.assign(new Error("DNS produced no addresses"), { code: "DNS_EMPTY" });
  for (const ip of ips) {
    const guarded=guardUrl(ip.includes(':')?`http://[${ip}]/`:`http://${ip}/`,'resolved source');
    if (isPrivateIp(ip)||!guarded.ok) {
      throw Object.assign(new Error(`DNS resolved to a private address (${ip})`), { code: "SSRF_DENIED" });
    }
  }
  return ips;
}

export function assertPublicHttpUrl(raw: string): URL {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw Object.assign(new Error("URL is not valid"), { code: "INVALID_URL" });
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw Object.assign(new Error("Only http(s) URLs are allowed"), { code: "SCHEME_DENIED" });
  }
  if(url.username||url.password)throw Object.assign(new Error('Source URL credentials are forbidden'),{code:'URL_CREDENTIALS'});
  const guarded=guardUrl(raw,'source');if(!guarded.ok)throw Object.assign(new Error(guarded.reason),{code:'SSRF_DENIED'});
  assertPublicHostname(url.hostname);
  return url;
}

export async function assertPublicHttpUrlPinned(raw: string): Promise<URL> {
  const url = assertPublicHttpUrl(raw);
  await resolvePublic(url.hostname);
  return url;
}
