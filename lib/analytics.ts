/**
 * Client-side analytics utilities: first-party anonymous visitor IDs plus
 * optional Google Analytics 4 (gtag.js) forwarding.
 */

const GA_ID_RE = /^G-[A-Z0-9]{4,20}$/i;
const VISITOR_STORAGE_KEY = 'loft_vid';
const SESSION_STORAGE_KEY = 'loft_sid';

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

/**
 * Validated GA4 Measurement ID from `NEXT_PUBLIC_GA_MEASUREMENT_ID`.
 *
 * Uses a literal `process.env.NEXT_PUBLIC_*` member read so Next.js inlines
 * the value into the browser bundle at build time without hydration drift.
 */
export function getGaMeasurementId(): string | null {
  const raw = (process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID ?? '').trim();
  if (!raw || !GA_ID_RE.test(raw)) return null;
  return raw.toUpperCase();
}

function generateClientId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

/** First-party browser visitor ID persisted in localStorage. */
export function getOrCreateVisitorId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    let vid = window.localStorage.getItem(VISITOR_STORAGE_KEY);
    if (!vid || vid.length < 8) {
      vid = generateClientId('vid');
      window.localStorage.setItem(VISITOR_STORAGE_KEY, vid);
    }
    return vid;
  } catch {
    return null;
  }
}

/** Per-tab session ID persisted in sessionStorage. */
export function getOrCreateSessionId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    let sid = window.sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!sid || sid.length < 8) {
      sid = generateClientId('sid');
      window.sessionStorage.setItem(SESSION_STORAGE_KEY, sid);
    }
    return sid;
  } catch {
    return null;
  }
}

/** Forward a sanitized SPA route transition to GA4 when loaded. */
export function trackGaPageView(pathname: string): void {
  if (typeof window === 'undefined') return;
  const gaId = getGaMeasurementId();
  if (!gaId || typeof window.gtag !== 'function') return;
  const cleanLocation = `${window.location.origin}${pathname}`;
  window.gtag('event', 'page_view', {
    send_to: gaId,
    page_path: pathname,
    page_location: cleanLocation,
    page_title: document.title || pathname,
  });
}

/** Forward a non-PII product milestone event to GA4 when loaded. */
export function trackGaEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>,
): void {
  if (typeof window === 'undefined') return;
  const gaId = getGaMeasurementId();
  if (!gaId || typeof window.gtag !== 'function') return;
  window.gtag('event', eventName, {
    send_to: gaId,
    ...(params ?? {}),
  });
}

