/**
 * 030 (D5) — which kind of traffic an analytics session is.
 *
 * Registered as a PostHog super-property so every event carries it, and the
 * project's test-account filter can keep `traffic = prod` with one toggle.
 * Nothing is dropped: dashboard seed passes send from localhost on purpose.
 */
export type TrafficKind = 'prod' | 'dev' | 'automation';

/** Exact production hostnames. */
const PROD_HOSTS = new Set([
  'pixel-parsnips.vercel.app',
  // itch.io's legacy HTML5 CDN (older uploads); too specific to over-match.
  'v6p9d9t4.ssl.hwcdn.net',
]);

/** Production domains matched along with their subdomains (itch.io serves HTML5 from *.itch.zone). */
const PROD_DOMAINS = ['itch.io', 'itch.zone'];

function isProdHost(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, '');
  if (PROD_HOSTS.has(host)) return true;
  return PROD_DOMAINS.some(d => host === d || host.endsWith(`.${d}`));
}

/**
 * Pure classification. `automation` wins over the host: an automated browser on
 * the production site is still not a player. Anything not known to be a
 * production host — localhost, LAN IPs, Vercel previews, `file:` — is `dev`.
 */
export function classifyTraffic({ hostname, webdriver }: { hostname: string; webdriver: boolean }): TrafficKind {
  if (webdriver) return 'automation';
  return isProdHost(hostname) ? 'prod' : 'dev';
}

/** Classifies the current page. Safe outside a browser (returns `dev`). */
export function detectTraffic(): TrafficKind {
  const hostname = typeof location !== 'undefined' ? location.hostname : '';
  const webdriver = typeof navigator !== 'undefined' && navigator.webdriver === true;
  return classifyTraffic({ hostname, webdriver });
}
