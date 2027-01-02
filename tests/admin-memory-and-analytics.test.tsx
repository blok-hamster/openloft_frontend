import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { IAdminAnalyticsOverview, IAdminMemoryAccountsResponse } from '@/lib/api';

const navState = vi.hoisted(() => ({ pathname: '/pricing' }));
const authState = vi.hoisted(() => ({
  token: 'jwt-test-token' as string | null,
  isLoading: false,
}));
const toastSpy = vi.hoisted(() => vi.fn());

const apiMocks = vi.hoisted(() => ({
  adminGetTenantMemoryConnections: vi.fn(),
  adminRevokeTenantMemoryConnection: vi.fn(),
  adminPauseMemoryAccount: vi.fn(),
  adminResumeMemoryAccount: vi.fn(),
  adminUpdateTenantPlan: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  usePathname: () => navState.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
}));

vi.mock('@/lib/AuthContext', () => ({
  useAuth: () => ({
    token: authState.token,
    isLoading: authState.isLoading,
    user: { role: 'platform_admin', email: 'admin@openloft.tech', tenantId: 'org_admin' },
  }),
}));

vi.mock('@/components/ui/Toast', () => ({
  useToast: () => ({ toast: toastSpy }),
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    adminGetTenantMemoryConnections: apiMocks.adminGetTenantMemoryConnections,
    adminRevokeTenantMemoryConnection: apiMocks.adminRevokeTenantMemoryConnection,
    adminPauseMemoryAccount: apiMocks.adminPauseMemoryAccount,
    adminResumeMemoryAccount: apiMocks.adminResumeMemoryAccount,
    adminUpdateTenantPlan: apiMocks.adminUpdateTenantPlan,
  };
});

import PageTracker from '@/components/analytics/PageTracker';
import AdminAnalyticsTab from '@/components/admin/AdminAnalyticsTab';
import AdminMemoryTab from '@/components/admin/AdminMemoryTab';
import { getGaMeasurementId, trackGaPageView } from '@/lib/analytics';
import { memoryErrorMessage } from '@/components/memory/memoryFormat';

describe('analytics utilities & PageTracker', () => {
  const originalGa = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    delete (window as { gtag?: unknown }).gtag;
    navState.pathname = '/pricing';
    authState.token = 'jwt-test-token';
    authState.isLoading = false;
  });

  afterEach(() => {
    cleanup();
    if (originalGa === undefined) delete process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
    else process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = originalGa;
    globalThis.fetch = originalFetch;
    vi.clearAllMocks();
  });

  it('validates NEXT_PUBLIC_GA_MEASUREMENT_ID strictly', () => {
    delete process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;
    expect(getGaMeasurementId()).toBeNull();

    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = 'G-ABC12345';
    expect(getGaMeasurementId()).toBe('G-ABC12345');

    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = "G-123');alert(1)//";
    expect(getGaMeasurementId()).toBeNull();
  });

  it('sends first-party visit beacon and forwards clean GA4 page_view on public routes', async () => {
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = 'G-TEST1234';
    const gtagSpy = vi.fn();
    window.gtag = gtagSpy;
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    render(<PageTracker />);

    await waitFor(() => expect(fetchSpy).toHaveBeenCalledTimes(1));
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/analytics\/visit$/);
    expect(init.method).toBe('POST');
    expect(init.keepalive).toBe(true);
    const body = JSON.parse(String(init.body));
    expect(body.path).toBe('/pricing');
    expect(typeof body.visitorId).toBe('string');
    expect(body.visitorId.length).toBeGreaterThanOrEqual(8);

    expect(gtagSpy).toHaveBeenCalledWith(
      'event',
      'page_view',
      expect.objectContaining({ send_to: 'G-TEST1234', page_path: '/pricing' }),
    );
  });

  it('skips /admin routes for both first-party beacon and GA4', async () => {
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = 'G-TEST1234';
    navState.pathname = '/admin';
    const gtagSpy = vi.fn();
    window.gtag = gtagSpy;
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, status: 204 });
    globalThis.fetch = fetchSpy as unknown as typeof fetch;

    render(<PageTracker />);

    await new Promise((r) => setTimeout(r, 20));
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(gtagSpy).not.toHaveBeenCalled();
  });

  it('trackGaPageView strips query strings from page_location', () => {
    process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID = 'G-TEST1234';
    const gtagSpy = vi.fn();
    window.gtag = gtagSpy;
    trackGaPageView('/memory/records');
    expect(gtagSpy).toHaveBeenCalledWith(
      'event',
      'page_view',
      expect.objectContaining({
        page_path: '/memory/records',
        page_location: `${window.location.origin}/memory/records`,
      }),
    );
  });
});

describe('AdminAnalyticsTab', () => {
  afterEach(() => cleanup());

  const SAMPLE_ANALYTICS: IAdminAnalyticsOverview = {
    range: '30d',
    summary: {
      pageViews: 1240,
      pageViewsDeltaPct: 18.5,
      uniqueVisitors: 410,
      uniqueVisitorsDeltaPct: 12.0,
      newVisitors: 295,
      returningVisitors: 115,
      totalUsers: 84,
      verifiedUsers: 79,
      newUsers: 22,
      newUsersDeltaPct: 10.0,
      returningUsers: 31,
      dau: 9,
      wau: 24,
      mau: 53,
      conversionRatePct: 5.4,
    },
    daily: [
      {
        day: '2026-11-22',
        pageViews: 60,
        uniqueVisitors: 25,
        newVisitors: 18,
        returningVisitors: 7,
        newUsers: 2,
        activeUsers: 6,
        returningUsers: 4,
      },
      {
        day: '2026-11-23',
        pageViews: 80,
        uniqueVisitors: 32,
        newVisitors: 20,
        returningVisitors: 12,
        newUsers: 3,
        activeUsers: 9,
        returningUsers: 6,
      },
    ],
    topPages: [{ path: '/memory', views: 420, uniqueVisitors: 180 }],
    topReferrers: [{ source: 'x.com', visits: 130, uniqueVisitors: 95 }],
    topUtmSources: [{ source: 'launch_post', visits: 44, uniqueVisitors: 39 }],
    devices: { desktop: 900, mobile: 310, tablet: 30 },
  };

  it('renders visitor, signup, returning user metrics and handles range selection', () => {
    const onRangeChange = vi.fn();
    render(
      <AdminAnalyticsTab
        data={SAMPLE_ANALYTICS}
        range="30d"
        loading={false}
        onRangeChange={onRangeChange}
        onRefresh={vi.fn()}
      />,
    );

    expect(screen.getByText('1,240')).toBeInTheDocument();
    expect(screen.getByText('410')).toBeInTheDocument();
    expect(screen.getByText(/New 295 · Returning 115/)).toBeInTheDocument();
    expect(screen.getByText(/DAU 9 · WAU 24 · MAU 53/)).toBeInTheDocument();
    expect(screen.getByText('/memory')).toBeInTheDocument();
    expect(screen.getByText('x.com')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '7 Days' }));
    expect(onRangeChange).toHaveBeenCalledWith('7d');
  });
});

describe('AdminMemoryTab & memory_paused formatting', () => {
  beforeEach(() => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    });
  });

  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  const SAMPLE_MEMORY: IAdminMemoryAccountsResponse = {
    summary: {
      totalAccounts: 2,
      provisionedAccounts: 2,
      activeLast7d: 1,
      pausedAccounts: 1,
      totalActiveKeys: 3,
      totalRecords: 120,
      totalActiveRecords: 110,
      totalTurns: 45,
      memorySpend30dUsd: 1.45,
      substrateDegraded: false,
    },
    accounts: [
      {
        tenantId: 'org_alpha',
        name: 'Alpha Labs',
        emails: ['alice@alpha.io'],
        subscriptionTier: 'pro',
        subscriptionStatus: 'active',
        creditBalance: 42.5,
        creditCap: 50,
        pauseReason: null,
        memoryPaused: false,
        memoryPausedReason: null,
        memoryPausedAt: null,
        provisioned: true,
        activeKeys: 2,
        totalKeys: 2,
        records: 100,
        activeRecords: 95,
        turns: 35,
        scopes: 3,
        agents: 1,
        memoryTokens30d: 15000,
        memorySpend30dUsd: 1.2,
        lastMemoryActivityAt: '2026-11-23T10:00:00Z',
        createdAt: '2026-11-01T00:00:00Z',
      },
      {
        tenantId: 'org_beta',
        name: 'Beta Corp',
        emails: ['bob@beta.io'],
        subscriptionTier: 'free',
        subscriptionStatus: 'none',
        creditBalance: 0,
        creditCap: 5,
        pauseReason: null,
        memoryPaused: true,
        memoryPausedReason: 'Abuse check',
        memoryPausedAt: '2026-11-22T00:00:00Z',
        provisioned: true,
        activeKeys: 1,
        totalKeys: 1,
        records: 20,
        activeRecords: 15,
        turns: 10,
        scopes: 1,
        agents: 0,
        memoryTokens30d: 3000,
        memorySpend30dUsd: 0.25,
        lastMemoryActivityAt: '2026-11-20T00:00:00Z',
        createdAt: '2026-11-10T00:00:00Z',
      },
    ],
  };

  it('opens Manage modal, loads keys, saves plan/credits, and resumes a paused account', async () => {
    apiMocks.adminGetTenantMemoryConnections.mockResolvedValue({
      tenantId: 'org_beta',
      substrateDegraded: false,
      results: [
        {
          keyId: 'k_beta01',
          label: 'Hermes CLI',
          scopes: ['read', 'write'],
          keyPrefix: 'nmafc_org_beta.…',
          createdAt: '2026-11-11T00:00:00Z',
          lastUsedAt: '2026-11-20T00:00:00Z',
          revokedAt: null,
        },
      ],
    });
    apiMocks.adminUpdateTenantPlan.mockResolvedValue({
      tenantId: 'org_beta',
      subscriptionTier: 'hobby',
      creditBalance: 20,
      creditCap: 20,
      pauseReason: null,
    });
    apiMocks.adminResumeMemoryAccount.mockResolvedValue({
      tenantId: 'org_beta',
      memoryPaused: false,
      memoryPausedReason: null,
      memoryPausedAt: null,
    });

    const onRefresh = vi.fn();
    render(<AdminMemoryTab data={SAMPLE_MEMORY} loading={false} onRefresh={onRefresh} />);

    // Filter to paused accounts only
    fireEvent.change(screen.getByLabelText('Filter by status'), { target: { value: 'paused' } });
    expect(screen.queryAllByText('Alpha Labs')).toHaveLength(0);
    expect(screen.getAllByText('Beta Corp').length).toBeGreaterThan(0);

    // Open manage modal
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));

    await waitFor(() => expect(apiMocks.adminGetTenantMemoryConnections).toHaveBeenCalledWith('org_beta'));
    expect(await screen.findByText('Hermes CLI')).toBeInTheDocument();

    // Resume memory access
    fireEvent.click(screen.getByRole('button', { name: 'Resume Memory Access' }));
    await waitFor(() => expect(apiMocks.adminResumeMemoryAccount).toHaveBeenCalledWith('org_beta'));

    // Update plan & credits
    fireEvent.change(screen.getByLabelText('Subscription Tier'), { target: { value: 'hobby' } });
    fireEvent.change(screen.getByLabelText('Credit Balance ($)'), { target: { value: '20' } });
    fireEvent.change(screen.getByLabelText('Credit Cap ($)'), { target: { value: '20' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save Plan & Credits' }));

    await waitFor(() =>
      expect(apiMocks.adminUpdateTenantPlan).toHaveBeenCalledWith('org_beta', {
        subscriptionTier: 'hobby',
        creditBalance: 20,
        creditCap: 20,
      }),
    );
    expect(onRefresh).toHaveBeenCalled();
  });

  it('moves the credits with the plan, and sends only what changed', async () => {
    apiMocks.adminGetTenantMemoryConnections.mockResolvedValue({ tenantId: 'x', substrateDegraded: false, results: [] });
    apiMocks.adminUpdateTenantPlan.mockReset().mockResolvedValue({});
    const [alpha, beta] = SAMPLE_MEMORY.accounts;
    const data = {
      ...SAMPLE_MEMORY,
      planCredits: { free: 5, pro: 20, scale: 199 },
      accounts: [{ ...alpha, creditBalance: 5, creditCap: 5 }, { ...beta, creditBalance: 3.5 }],
    };
    render(<AdminMemoryTab data={data} loading={false} onRefresh={vi.fn()} />);
    const field = (name: string) => (screen.getByLabelText(name) as HTMLInputElement).value;
    const save = () => fireEvent.click(screen.getByRole('button', { name: 'Save Plan & Credits' }));

    /* Free to Pro fills in Pro's credits, and going back restores theirs. */
    fireEvent.change(screen.getByLabelText('Filter by status'), { target: { value: 'paused' } });
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    const tier = await screen.findByLabelText('Subscription Tier');
    fireEvent.change(tier, { target: { value: 'pro' } });
    expect([field('Credit Balance ($)'), field('Credit Cap ($)')]).toEqual(['20', '20']);
    fireEvent.change(tier, { target: { value: 'free' } });
    expect([field('Credit Balance ($)'), field('Credit Cap ($)')]).toEqual(['3.5', '5']);
    save();
    expect(apiMocks.adminUpdateTenantPlan).not.toHaveBeenCalled();
    fireEvent.change(tier, { target: { value: 'pro' } });
    save();
    await waitFor(() =>
      expect(apiMocks.adminUpdateTenantPlan).toHaveBeenLastCalledWith('org_beta', {
        subscriptionTier: 'pro', syncCapToTier: false, creditBalance: 20, creditCap: 20,
      }),
    );
  });

  it('puts right a Pro account that was left on the free credits', async () => {
    apiMocks.adminGetTenantMemoryConnections.mockResolvedValue({ tenantId: 'x', substrateDegraded: false, results: [] });
    apiMocks.adminUpdateTenantPlan.mockReset().mockResolvedValue({});
    const data = {
      ...SAMPLE_MEMORY,
      planCredits: { free: 5, pro: 20 },
      accounts: [{ ...SAMPLE_MEMORY.accounts[0], creditBalance: 5, creditCap: 5 }],
    };
    render(<AdminMemoryTab data={data} loading={false} onRefresh={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Manage' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Use the plan’s $20' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Plan & Credits' }));
    await waitFor(() =>
      expect(apiMocks.adminUpdateTenantPlan).toHaveBeenLastCalledWith('org_alpha', { creditBalance: 20, creditCap: 20 }),
    );
  });

  it('maps memory_paused error code cleanly in memoryErrorMessage', () => {
    expect(
      memoryErrorMessage({ response: { status: 403, data: { code: 'memory_paused' } } }),
    ).toMatch(/paused by an administrator/i);
  });
});

