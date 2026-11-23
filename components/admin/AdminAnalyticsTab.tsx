'use client';

import { useState, useMemo } from 'react';
import type { AnalyticsRange, IAdminAnalyticsOverview } from '@/lib/api';
import { getGaMeasurementId } from '@/lib/analytics';
import Button from '@/components/ui/Button';
import SkeletonLoader from '@/components/ui/SkeletonLoader';
import styles from './Admin.module.css';

interface AdminAnalyticsTabProps {
  data: IAdminAnalyticsOverview | null;
  range: AnalyticsRange;
  loading: boolean;
  onRangeChange: (next: AnalyticsRange) => void;
  onRefresh: () => void;
}

type ChartSeries = 'visitors' | 'pageViews' | 'users';

function formatDelta(delta: number | null): { text: string; tone: 'pos' | 'neg' | 'flat' } | null {
  if (delta === null) return null;
  if (delta > 0) return { text: `+${delta}%`, tone: 'pos' };
  if (delta < 0) return { text: `${delta}%`, tone: 'neg' };
  return { text: '0%', tone: 'flat' };
}

function shortDayLabel(day: string): string {
  const parts = day.split('-');
  if (parts.length !== 3) return day;
  return `${parts[1]}/${parts[2]}`;
}

export default function AdminAnalyticsTab({
  data,
  range,
  loading,
  onRangeChange,
  onRefresh,
}: AdminAnalyticsTabProps) {
  const [series, setSeries] = useState<ChartSeries>('visitors');
  const [hoveredDay, setHoveredDay] = useState<string | null>(null);
  const gaId = getGaMeasurementId();

  const chartStats = useMemo(() => {
    const daily = data?.daily ?? [];
    if (daily.length === 0) {
      return { maxVal: 1, bars: [], selected: null };
    }

    const bars = daily.map((d) => {
      if (series === 'pageViews') {
        return {
          day: d.day,
          total: d.pageViews,
          primary: d.pageViews,
          secondary: 0,
          detail: `${d.day}: ${d.pageViews.toLocaleString()} page views (${d.uniqueVisitors.toLocaleString()} unique)`,
        };
      }
      if (series === 'users') {
        const total = Math.max(d.activeUsers, d.newUsers + d.returningUsers);
        return {
          day: d.day,
          total,
          primary: d.newUsers,
          secondary: d.returningUsers,
          detail: `${d.day}: ${d.activeUsers.toLocaleString()} active users (${d.newUsers.toLocaleString()} new, ${d.returningUsers.toLocaleString()} returning)`,
        };
      }
      return {
        day: d.day,
        total: d.uniqueVisitors,
        primary: d.newVisitors,
        secondary: d.returningVisitors,
        detail: `${d.day}: ${d.uniqueVisitors.toLocaleString()} unique visitors (${d.newVisitors.toLocaleString()} new, ${d.returningVisitors.toLocaleString()} returning)`,
      };
    });

    const maxVal = Math.max(1, ...bars.map((b) => b.total));
    const selected = hoveredDay ? bars.find((b) => b.day === hoveredDay) ?? null : null;
    return { maxVal, bars, selected };
  }, [data, series, hoveredDay]);

  const totalDevices = data
    ? data.devices.desktop + data.devices.mobile + data.devices.tablet
    : 0;

  return (
    <div className={styles.tabPanel}>
      <div className={styles.toolbarRow}>
        <div className={styles.rangeGroup} role="group" aria-label="Analytics time range">
          {(['7d', '30d', '90d'] as const).map((opt) => (
            <button
              key={opt}
              type="button"
              className={range === opt ? styles.segmentBtnActive : styles.segmentBtn}
              aria-pressed={range === opt}
              onClick={() => onRangeChange(opt)}
            >
              {opt === '7d' ? '7 Days' : opt === '30d' ? '30 Days' : '90 Days'}
            </button>
          ))}
        </div>

        <div className={styles.toolbarRight}>
          <span
            className={gaId ? styles.statusPillRunning : styles.statusPillOther}
            title={
              gaId
                ? `Google Analytics 4 active (${gaId})`
                : 'Set NEXT_PUBLIC_GA_MEASUREMENT_ID in frontend env to enable GA4'
            }
          >
            {gaId ? `GA4: ${gaId}` : 'GA4: Not configured'}
          </span>
          <Button type="button" variant="secondary" size="sm" onClick={onRefresh}>
            Refresh
          </Button>
        </div>
      </div>

      {/* Primary KPI Strip */}
      <div className={styles.heatmapSection}>
        <div className={styles.sectionTitle}>Traffic &amp; User Acquisition ({range})</div>
        {loading && !data ? (
          <div className={styles.heatmapGrid}>
            <SkeletonLoader variant="card" count={4} />
          </div>
        ) : data ? (
          <>
            <div className={styles.heatmapGrid}>
              <KpiCard
                label="Page Views"
                value={data.summary.pageViews.toLocaleString()}
                delta={formatDelta(data.summary.pageViewsDeltaPct)}
                sub="Non-bot, excluding /admin"
              />
              <KpiCard
                label="Unique Visitors"
                value={data.summary.uniqueVisitors.toLocaleString()}
                delta={formatDelta(data.summary.uniqueVisitorsDeltaPct)}
                sub={`New ${data.summary.newVisitors.toLocaleString()} · Returning ${data.summary.returningVisitors.toLocaleString()}`}
                accent="green"
              />
              <KpiCard
                label="New Users"
                value={data.summary.newUsers.toLocaleString()}
                delta={formatDelta(data.summary.newUsersDeltaPct)}
                sub={`Total ${data.summary.totalUsers.toLocaleString()} (${data.summary.verifiedUsers.toLocaleString()} verified)`}
              />
              <KpiCard
                label="Returning Users"
                value={data.summary.returningUsers.toLocaleString()}
                delta={null}
                sub={`DAU ${data.summary.dau} · WAU ${data.summary.wau} · MAU ${data.summary.mau}`}
              />
            </div>

            <div className={styles.subMetricStrip}>
              <div className={styles.subMetricItem}>
                <span className={styles.subMetricLabel}>Visitor → Signup Conversion</span>
                <span className={styles.subMetricValue}>{data.summary.conversionRatePct}%</span>
              </div>
              <div className={styles.subMetricItem}>
                <span className={styles.subMetricLabel}>New vs. Returning Visitors</span>
                <span className={styles.subMetricValue}>
                  {data.summary.newVisitors.toLocaleString()} new / {data.summary.returningVisitors.toLocaleString()} returning
                </span>
              </div>
              <div className={styles.subMetricItem}>
                <span className={styles.subMetricLabel}>Active Signed-In Users</span>
                <span className={styles.subMetricValue}>
                  {data.summary.dau} today · {data.summary.wau} 7d · {data.summary.mau} 30d
                </span>
              </div>
            </div>
          </>
        ) : (
          <div className={styles.tableCardEmpty}>Analytics data unavailable</div>
        )}
      </div>

      {/* Daily Trend Chart */}
      {data && (
        <div className={styles.heatmapSection}>
          <div className={styles.chartHeader}>
            <div>
              <div className={styles.sectionTitle}>Daily Trend</div>
              <div className={styles.chartReadout} aria-live="polite">
                {chartStats.selected
                  ? chartStats.selected.detail
                  : 'Hover or focus any day bar to inspect exact counts.'}
              </div>
            </div>
            <div className={styles.rangeGroup} role="group" aria-label="Chart metric">
              {(
                [
                  ['visitors', 'Visitors'],
                  ['pageViews', 'Page Views'],
                  ['users', 'Users'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={series === key ? styles.segmentBtnActive : styles.segmentBtn}
                  aria-pressed={series === key}
                  onClick={() => setSeries(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className={styles.chartPanel}>
            {chartStats.bars.length > 0 ? (
              <>
                <div className={styles.chartLegend}>
                  {series === 'pageViews' ? (
                    <span className={styles.legendItem}>
                      <span className={`${styles.legendSwatch} ${styles.swatchPrimary}`} />
                      Page Views
                    </span>
                  ) : (
                    <>
                      <span className={styles.legendItem}>
                        <span className={`${styles.legendSwatch} ${styles.swatchPrimary}`} />
                        {series === 'visitors' ? 'New Visitors' : 'New Signups'}
                      </span>
                      <span className={styles.legendItem}>
                        <span className={`${styles.legendSwatch} ${styles.swatchSecondary}`} />
                        {series === 'visitors' ? 'Returning Visitors' : 'Returning Active Users'}
                      </span>
                    </>
                  )}
                </div>

                <div
                  className={styles.barChart}
                  role="img"
                  aria-label={`Daily ${series} chart over ${range}`}
                >
                  {chartStats.bars.map((bar) => {
                    const totalPct = Math.round((bar.total / chartStats.maxVal) * 100);
                    const primaryPct =
                      bar.total > 0 ? Math.round((bar.primary / bar.total) * 100) : 0;
                    const secondaryPct = Math.max(0, 100 - primaryPct);
                    return (
                      <button
                        key={bar.day}
                        type="button"
                        className={styles.barColumn}
                        onMouseEnter={() => setHoveredDay(bar.day)}
                        onMouseLeave={() => setHoveredDay(null)}
                        onFocus={() => setHoveredDay(bar.day)}
                        onBlur={() => setHoveredDay(null)}
                        aria-label={bar.detail}
                        title={bar.detail}
                      >
                        <span
                          className={styles.barStack}
                          style={{ height: `${Math.max(bar.total > 0 ? 4 : 0, totalPct)}%` }}
                        >
                          {bar.secondary > 0 && (
                            <span
                              className={styles.barSegmentSecondary}
                              style={{ height: `${secondaryPct}%` }}
                            />
                          )}
                          {bar.primary > 0 && (
                            <span
                              className={styles.barSegmentPrimary}
                              style={{ height: `${primaryPct}%` }}
                            />
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className={styles.chartAxisLabels}>
                  <span>{shortDayLabel(chartStats.bars[0].day)}</span>
                  <span>
                    {shortDayLabel(
                      chartStats.bars[Math.floor(chartStats.bars.length / 2)].day,
                    )}
                  </span>
                  <span>{shortDayLabel(chartStats.bars[chartStats.bars.length - 1].day)}</span>
                </div>
              </>
            ) : (
              <div className={styles.emptyCell}>No visits recorded in this period yet</div>
            )}
          </div>
        </div>
      )}

      {/* Breakdowns: Top Pages, Referrers/UTMs, Devices */}
      {data && (
        <div className={styles.analyticsGrid}>
          <div className={styles.analyticsCard}>
            <div className={styles.sectionTitle}>Top Pages</div>
            {data.topPages.length === 0 ? (
              <div className={styles.emptyCell}>No page views yet</div>
            ) : (
              <table className={styles.compactTable}>
                <thead>
                  <tr>
                    <th>Path</th>
                    <th className={styles.numCol}>Views</th>
                    <th className={styles.numCol}>Visitors</th>
                  </tr>
                </thead>
                <tbody>
                  {data.topPages.map((row) => (
                    <tr key={row.path}>
                      <td className={styles.cellMono}>{row.path}</td>
                      <td className={styles.numCol}>{row.views.toLocaleString()}</td>
                      <td className={styles.numCol}>{row.uniqueVisitors.toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className={styles.analyticsCard}>
            <div className={styles.sectionTitle}>Top Referrers &amp; Campaigns</div>
            {data.topReferrers.length === 0 && data.topUtmSources.length === 0 ? (
              <div className={styles.emptyCell}>Direct traffic only so far</div>
            ) : (
              <>
                {data.topReferrers.length > 0 && (
                  <table className={styles.compactTable}>
                    <thead>
                      <tr>
                        <th>Referrer</th>
                        <th className={styles.numCol}>Visits</th>
                        <th className={styles.numCol}>Visitors</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.topReferrers.map((row) => (
                        <tr key={row.source}>
                          <td className={styles.cellMono}>{row.source}</td>
                          <td className={styles.numCol}>{row.visits.toLocaleString()}</td>
                          <td className={styles.numCol}>{row.uniqueVisitors.toLocaleString()}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
                {data.topUtmSources.length > 0 && (
                  <div className={styles.utmBlock}>
                    <div className={styles.subHeading}>UTM Sources</div>
                    <table className={styles.compactTable}>
                      <tbody>
                        {data.topUtmSources.map((row) => (
                          <tr key={row.source}>
                            <td className={styles.cellMono}>{row.source}</td>
                            <td className={styles.numCol}>{row.visits.toLocaleString()}</td>
                            <td className={styles.numCol}>{row.uniqueVisitors.toLocaleString()}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </>
            )}
          </div>

          <div className={styles.analyticsCard}>
            <div className={styles.sectionTitle}>Devices</div>
            {totalDevices === 0 ? (
              <div className={styles.emptyCell}>No device data yet</div>
            ) : (
              <div className={styles.deviceList}>
                {(
                  [
                    ['Desktop', data.devices.desktop],
                    ['Mobile', data.devices.mobile],
                    ['Tablet', data.devices.tablet],
                  ] as const
                ).map(([label, count]) => {
                  const pct = totalDevices > 0 ? Math.round((count / totalDevices) * 100) : 0;
                  return (
                    <div key={label} className={styles.deviceRow}>
                      <div className={styles.deviceRowHead}>
                        <span>{label}</span>
                        <span className={styles.cellMono}>
                          {count.toLocaleString()} ({pct}%)
                        </span>
                      </div>
                      <div className={styles.meterTrack}>
                        <div className={styles.meterFill} style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

function KpiCard({
  label,
  value,
  sub,
  delta,
  accent,
}: {
  label: string;
  value: string;
  sub: string;
  delta: { text: string; tone: 'pos' | 'neg' | 'flat' } | null;
  accent?: 'green' | 'coral';
}) {
  return (
    <div
      className={`${styles.heatmapCard} ${
        accent === 'green'
          ? styles.heatmapCardGreen
          : accent === 'coral'
            ? styles.heatmapCardCoral
            : ''
      }`}
    >
      <div className={styles.kpiTopRow}>
        <span
          className={`${styles.heatmapValue} ${
            accent === 'green'
              ? styles.heatmapValueGreen
              : accent === 'coral'
                ? styles.heatmapValueCoral
                : ''
          }`}
        >
          {value}
        </span>
        {delta && (
          <span
            className={
              delta.tone === 'pos'
                ? styles.deltaPos
                : delta.tone === 'neg'
                  ? styles.deltaNeg
                  : styles.deltaFlat
            }
          >
            {delta.text}
          </span>
        )}
      </div>
      <div className={styles.heatmapLabel}>{label}</div>
      <div className={styles.kpiSub}>{sub}</div>
    </div>
  );
}

