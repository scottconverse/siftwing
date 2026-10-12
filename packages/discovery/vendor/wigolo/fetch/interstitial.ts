// Source: Wigolo src/fetch/challenge-classify.ts. Selected pure title/template detector; no solve or TLS dependencies.
const INTERSTITIAL_TITLE =
  /<title>[^<]*(?:captcha|just a moment|attention required|checking your browser|access to this page has been denied|verifying you are human)[^<]*<\/title>/i;

/**
 * Vendor TEMPLATE markup — emitted only by the interstitial page itself, never by
 * a page served successfully. This is the load-bearing distinction: a vendor
 * SENSOR script (`_px*`, `_dd_s`, the reCAPTCHA badge) rides along on ordinary
 * pages, so content must outrank it; these template signatures do not, so they
 * outrank content. Verified: walmart.com's successfully-served page contains
 * NONE of these while carrying PerimeterX sensor markers throughout.
 */
const INTERSTITIAL_TEMPLATE_MARKERS = [
  'captcha-wrap', // Observed Mojeek HTTP 200 interstitial, 2026-10-12.
  'cf-browser-verification',
  '_cfChlOpt',
  'id="cmsg"',        // DataDome "enable JS" interstitial
  'id="px-captcha"',  // PerimeterX widget
  'px-captcha-error', // PerimeterX "denied" variant
  'Robot or human?',
] as const;

/** True when the body carries proof it IS an interstitial (title or template). */
export function hasInterstitialSignal(slice: string, lower: string): boolean {
  if (INTERSTITIAL_TITLE.test(slice)) return true;
  return INTERSTITIAL_TEMPLATE_MARKERS.some((m) => lower.includes(m.toLowerCase()));
}

