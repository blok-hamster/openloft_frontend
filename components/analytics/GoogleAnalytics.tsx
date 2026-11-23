'use client';

import Script from 'next/script';
import { getGaMeasurementId } from '@/lib/analytics';

/**
 * Google Analytics 4 loader, gated on `NEXT_PUBLIC_GA_MEASUREMENT_ID`.
 *
 * Initialises with `send_page_view: false` so `PageTracker` owns SPA route
 * transitions cleanly without double-counting the initial load or tracking
 * `/admin` routes.
 */
export default function GoogleAnalytics() {
  const gaId = getGaMeasurementId();
  if (!gaId) return null;

  return (
    <>
      <Script
        src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`}
        strategy="afterInteractive"
      />
      <Script id="openloft-ga4-init" strategy="afterInteractive">
        {`
          window.dataLayer = window.dataLayer || [];
          function gtag(){window.dataLayer.push(arguments);}
          window.gtag = gtag;
          gtag('js', new Date());
          gtag('config', '${gaId}', { send_page_view: false, anonymize_ip: true });
        `}
      </Script>
    </>
  );
}

