'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/lib/AuthContext';
import { resolveApiBaseUrl } from '@/lib/apiBase';
import {
  getOrCreateSessionId,
  getOrCreateVisitorId,
  trackGaPageView,
} from '@/lib/analytics';

const DEDUP_WINDOW_MS = 2_000;

/**
 * First-party + GA4 route-change page tracker.
 *
 * Fires once per non-`/admin` App Router navigation. Uses `fetch(..., { keepalive: true })`
 * to the host-matched OpenLoft API so it works across `openloft.tech` and
 * `openloft.xyz` without third-party cookies or ad-blocker loss, and forwards
 * sanitized page_view events to GA4 when configured.
 */
export default function PageTracker() {
  const pathname = usePathname();
  const { token, isLoading } = useAuth();
  const lastSentRef = useRef<{ path: string; at: number } | null>(null);

  useEffect(() => {
    if (isLoading || !pathname) return;
    if (pathname === '/admin' || pathname.startsWith('/admin/')) return;

    const now = Date.now();
    const last = lastSentRef.current;
    if (last && last.path === pathname && now - last.at < DEDUP_WINDOW_MS) {
      return;
    }
    lastSentRef.current = { path: pathname, at: now };

    // Forward sanitized route to GA4 if configured.
    trackGaPageView(pathname);

    const visitorId = getOrCreateVisitorId();
    const sessionId = getOrCreateSessionId();
    if (!visitorId || !sessionId) return;

    const params =
      typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
    const payload = {
      visitorId,
      sessionId,
      path: pathname,
      referrer: typeof document !== 'undefined' ? document.referrer || undefined : undefined,
      utmSource: params?.get('utm_source') || undefined,
      utmMedium: params?.get('utm_medium') || undefined,
      utmCampaign: params?.get('utm_campaign') || undefined,
    };

    const apiBase = resolveApiBaseUrl({ sameOriginFallback: true });
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    fetch(`${apiBase}/analytics/visit`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      keepalive: true,
    }).catch(() => {
      // Analytics must never interrupt navigation or pollute the console.
    });
  }, [pathname, token, isLoading]);

  return null;
}

