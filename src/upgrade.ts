/**
 * Premium Upgrade (T033)
 *
 * Generates the Stripe Checkout URL and, after a successful purchase,
 * flips chrome.storage.local.premium_unlocked to true.
 *
 * The extension stays offline-first: no network call is made from here.
 * We hand control to a Stripe-hosted Payment Link in a new tab; once the
 * user is done, they return to the extension and either:
 *   - re-open the options page with `?purchased=1` (if a success_url is
 *     configured to redirect back to the extension page), or
 *   - paste the license code shown on Stripe's receipt page.
 *
 * License codes are validated offline with a deterministic checksum.
 * This is intentionally bypassable — the product is $3 and honor-system —
 * but it stops trivially-guessed input from unlocking premium.
 */

import { unlockPremium } from './premium.ts';

/**
 * Stripe Payment Link for the $3 one-time unlock.
 * Replace at release time with the real Payment Link from the Stripe dashboard.
 */
export const STRIPE_CHECKOUT_URL = 'https://buy.stripe.com/homework-scanner-premium-3usd';

export const LICENSE_PREFIX = 'HSP';
export const LICENSE_PATTERN = /^HSP-([A-Z0-9]{4})-([A-Z0-9]{4})-(\d{4})$/;

export interface CheckoutUrlOptions {
  clientReferenceId?: string;
  locale?: 'ja' | 'en' | string;
}

/**
 * Pure: build the Stripe Checkout URL with optional reference id / locale.
 */
export function getCheckoutUrl(opts: CheckoutUrlOptions = {}): string {
  const url = new URL(STRIPE_CHECKOUT_URL);
  if (opts.clientReferenceId) {
    url.searchParams.set('client_reference_id', opts.clientReferenceId);
  }
  if (opts.locale) {
    url.searchParams.set('locale', opts.locale);
  }
  return url.toString();
}

/**
 * Pure: deterministic 4-digit checksum used inside license codes.
 */
function computeChecksum(payload: string): string {
  let hash = 2166136261 >>> 0;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return String(hash % 10000).padStart(4, '0');
}

/**
 * Pure: returns the normalised license code (uppercased, trimmed) or null.
 */
export function normalizeLicenseCode(raw: string): string | null {
  if (typeof raw !== 'string') return null;
  const cleaned = raw.trim().toUpperCase();
  if (!cleaned) return null;
  return cleaned;
}

/**
 * Pure: returns true if the code matches the expected format AND checksum.
 */
export function isValidLicenseCode(raw: string): boolean {
  const code = normalizeLicenseCode(raw);
  if (!code) return false;
  const match = LICENSE_PATTERN.exec(code);
  if (!match) return false;
  const [, a, b, checksum] = match;
  return computeChecksum(`${LICENSE_PREFIX}-${a}-${b}`) === checksum;
}

/**
 * Pure: build a license code from a payload — useful for tests / docs.
 */
export function buildLicenseCode(a: string, b: string): string {
  const A = a.toUpperCase();
  const B = b.toUpperCase();
  const checksum = computeChecksum(`${LICENSE_PREFIX}-${A}-${B}`);
  return `${LICENSE_PREFIX}-${A}-${B}-${checksum}`;
}

/**
 * Pure: read the success signal from a URL's query string.
 * Stripe-style success URL would be `?purchased=1` or `?session_id=…`.
 */
export function parseSuccessParams(search: string): { purchased: boolean; sessionId?: string } {
  let params: URLSearchParams;
  try {
    params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  } catch {
    return { purchased: false };
  }
  const sessionId = params.get('session_id') ?? undefined;
  const purchased = params.get('purchased') === '1' || !!sessionId;
  return { purchased, sessionId };
}

/**
 * Open the Stripe Checkout URL in a new tab (extension-side flow).
 */
export async function openCheckout(opts: CheckoutUrlOptions = {}): Promise<void> {
  const url = getCheckoutUrl(opts);
  if (typeof chrome !== 'undefined' && chrome.tabs?.create) {
    await chrome.tabs.create({ url });
    return;
  }
  if (typeof window !== 'undefined') {
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

/**
 * Validate a license code and, if valid, mark premium as unlocked.
 * Returns true on success.
 */
export async function redeemLicenseCode(raw: string): Promise<boolean> {
  if (!isValidLicenseCode(raw)) return false;
  await unlockPremium();
  return true;
}

/**
 * Best-effort: if the current page was reached with a Stripe success query
 * string, unlock premium. Intended for the options page to call on load.
 */
export async function applyCheckoutSuccessFromUrl(search: string): Promise<boolean> {
  const { purchased } = parseSuccessParams(search);
  if (!purchased) return false;
  await unlockPremium();
  return true;
}
