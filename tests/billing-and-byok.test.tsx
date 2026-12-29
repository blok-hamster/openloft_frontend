import { render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, afterEach, vi } from 'vitest';

const navMock = vi.hoisted(() => ({
    pathname: '/dashboard/billing',
    replace: vi.fn(),
    push: vi.fn(),
}));

const apiMocks = vi.hoisted(() => ({
    getBilling: vi.fn(),
    createCheckoutSession: vi.fn(),
    createPortalSession: vi.fn(),
    updateExtraUsage: vi.fn(),
    getMemoryLlmConfig: vi.fn(),
    listMemoryLlmModels: vi.fn(),
    updateMemoryLlmConfig: vi.fn(),
    testMemoryLlmConfig: vi.fn(),
    deleteMemoryLlmConfig: vi.fn(),
}));

vi.mock('@/lib/AuthContext', () => ({
    useAuth: () => ({
        user: { email: 'user@example.com', role: 'tenant_admin', tenantId: 'org_123' },
        isLoading: false,
        logout: vi.fn(),
    }),
}));

vi.mock('next/navigation', () => ({
    usePathname: () => navMock.pathname,
    useRouter: () => ({ replace: navMock.replace, push: navMock.push, prefetch: vi.fn() }),
}));

vi.mock('@/components/ui/Toast', () => ({
    useToast: () => ({ toast: vi.fn() }),
}));

vi.mock('@/lib/api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/api')>();
    return {
        ...actual,
        getBilling: apiMocks.getBilling,
        createCheckoutSession: apiMocks.createCheckoutSession,
        createPortalSession: apiMocks.createPortalSession,
        updateExtraUsage: apiMocks.updateExtraUsage,
        getMemoryLlmConfig: apiMocks.getMemoryLlmConfig,
        listMemoryLlmModels: apiMocks.listMemoryLlmModels,
        updateMemoryLlmConfig: apiMocks.updateMemoryLlmConfig,
        testMemoryLlmConfig: apiMocks.testMemoryLlmConfig,
        deleteMemoryLlmConfig: apiMocks.deleteMemoryLlmConfig,
    };
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    navMock.pathname = '/dashboard/billing';
    delete process.env.NEXT_PUBLIC_FEATURE_HOSTED_HARNESS;
    delete process.env.NEXT_PUBLIC_FEATURE_HOSTED_MEMORY;
});

describe('BillingPage (memory-first tiers + bug fixes)', () => {
    it('renders Free ($0/$5), Pro ($19), Scale ($199), Custom Contact Us, monthly quotas, and credits_exhausted banner', async () => {
        apiMocks.getBilling.mockResolvedValue({
            creditBalance: 0,
            creditCap: 5,
            subscriptionTier: 'free',
            canonicalTier: 'free',
            subscriptionStatus: 'none',
            pauseReason: 'credits_exhausted',
            memoryPaused: false,
            burnRate: 0.25,
            estimatedDaysRemaining: 0,
            llmKeyType: 'platform',
            memoryLlmMode: 'platform',
            stripeCustomerId: false,
            stripeSubscriptionId: false,
            stripeConfigured: true,
            monthlyUsage: {
                month: '2026-11',
                writes: 1200,
                reads: 4300,
                byokWrites: 0,
                platformWrites: 1200,
                writeLimit: 2500,
                readLimit: 10000,
                activeApiKeys: 1,
                apiKeyLimit: 2,
            },
        });

        const { default: BillingPage } = await import('../app/dashboard/billing/page');
        render(<BillingPage />);

        await waitFor(() => {
            expect(screen.getByRole('heading', { name: 'Billing & Plan' })).toBeInTheDocument();
        });

        // Fixed plural pauseReason banner + BYOK escape hatch
        expect(screen.getByRole('alert')).toHaveTextContent(/platform credit balance is exhausted/i);
        expect(screen.getByRole('link', { name: 'Use BYOK' })).toHaveAttribute('href', '/memory/settings');

        // All 4 tiers present
        expect(screen.getByRole('heading', { name: 'Free' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Pro' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Scale' })).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Custom' })).toBeInTheDocument();
        expect(screen.getByText('$19')).toBeInTheDocument();
        expect(screen.getByText('$199')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Contact Us/i })).toHaveAttribute(
            'href',
            expect.stringMatching(/^mailto:/),
        );

        // Monthly quota numbers rendered
        expect(screen.getByText('1,200 / 2,500')).toBeInTheDocument();
        expect(screen.getByText('4,300 / 10,000')).toBeInTheDocument();

        // Top-up is enabled even when stripeCustomerId is false
        const topUpBtn = screen.getByRole('button', { name: /Top Up \$25/i });
        expect(topUpBtn).not.toBeDisabled();
    });

    it('renders BYOK Active badge and $0 credit debit notice when tenant uses BYOK', async () => {
        apiMocks.getBilling.mockResolvedValue({
            creditBalance: 5,
            creditCap: 20,
            subscriptionTier: 'pro',
            canonicalTier: 'pro',
            subscriptionStatus: 'active',
            pauseReason: null,
            memoryPaused: false,
            burnRate: 0,
            estimatedDaysRemaining: null,
            llmKeyType: 'platform',
            memoryLlmMode: 'byok',
            memoryLlmProvider: 'openai',
            memoryLlmModel: 'gpt-4o-mini',
            memoryLlmKeyLast4: '9876',
            stripeCustomerId: true,
            stripeSubscriptionId: true,
            stripeConfigured: true,
        });

        const { default: BillingPage } = await import('../app/dashboard/billing/page');
        render(<BillingPage />);

        await waitFor(() => {
            expect(screen.getByText('BYOK Active')).toBeInTheDocument();
        });
        expect(screen.getByText(/openai\/gpt-4o-mini/i)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Manage BYOK Key/i })).toHaveAttribute(
            'href',
            '/memory/settings',
        );
    });
});

describe('Use beyond the plan', () => {
    const show = async (tier: 'free' | 'pro', extraUsage?: object) => {
        apiMocks.getBilling.mockResolvedValue({
            creditBalance: 5, subscriptionTier: tier, canonicalTier: tier, burnRate: 0, estimatedDaysRemaining: null,
            llmKeyType: 'platform', memoryLlmMode: 'byok', stripeCustomerId: true, stripeSubscriptionId: true,
            extraUsage: extraUsage && {
                available: tier !== 'free', monthlyCapUsd: null, spentUsd: 0, writeUsdPer1000: 1, readUsdPer1000: 0.1, ...extraUsage,
            },
        });
        const { default: BillingPage } = await import('../app/dashboard/billing/page');
        render(<BillingPage />);
        await screen.findByRole('heading', { name: 'Billing & Plan' });
        return userEvent.setup();
    };

    it('turns on with a cap, shows what was spent, and turns off', async () => {
        apiMocks.updateExtraUsage.mockResolvedValue(undefined);
        const user = await show('pro', { spentUsd: 1.5 });
        expect(screen.getByText(/\$1\.00 per 1,000 writes and \$0\.10 per 1,000 reads/)).toHaveTextContent('even with your own AI key');

        const cap = screen.getByLabelText('Most to spend a month ($)');
        await user.clear(cap);
        await user.type(cap, '30');
        await user.click(screen.getByRole('button', { name: 'Turn on' }));
        expect(apiMocks.updateExtraUsage).toHaveBeenLastCalledWith('org_123', 30);
        expect(await screen.findByText('$1.50 of $30 this month')).toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: 'Turn off' }));
        expect(apiMocks.updateExtraUsage).toHaveBeenLastCalledWith('org_123', null);
        expect(await screen.findByRole('button', { name: 'Turn on' })).toBeInTheDocument();
    });

    it('stays off when saving fails or the cap is empty', async () => {
        apiMocks.updateExtraUsage.mockRejectedValue(new Error('down'));
        const user = await show('pro', {});
        await user.click(screen.getByRole('button', { name: 'Turn on' }));
        await waitFor(() => expect(screen.getByRole('button', { name: 'Turn on' })).toBeEnabled());
        await user.clear(screen.getByLabelText('Most to spend a month ($)'));
        await user.click(screen.getByRole('button', { name: 'Turn on' }));
        expect(apiMocks.updateExtraUsage).toHaveBeenCalledOnce();
        expect(screen.getByText('Off')).toBeInTheDocument();
    });

    it('is only described on Free, and hidden on a server that does not have it', async () => {
        await show('free', {});
        expect(screen.getByText(/On Free, memory stops/)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Turn on' })).toBeNull();
        cleanup();
        await show('pro');
        expect(screen.queryByText('Extra use')).toBeNull();
    });
});

describe('MemorySettingsPage (BYOK configuration + dynamic live models)', () => {
    it('loads live OpenRouter models with free-only filter, tests key, and saves selected model', async () => {
        const user = userEvent.setup();
        apiMocks.getMemoryLlmConfig.mockResolvedValue({
            mode: 'platform',
            provider: null,
            model: null,
            keyLast4: null,
            hasSavedKey: false,
            updatedAt: null,
            platformDefaultModel: 'google/gemini-2.5-flash',
            supportedProviders: [
                {
                    id: 'openrouter',
                    label: 'OpenRouter',
                    defaultModel: 'openrouter/free',
                    models: ['openrouter/free'],
                    keyPlaceholder: 'sk-or-v1-...',
                },
                {
                    id: 'openai',
                    label: 'OpenAI',
                    defaultModel: 'gpt-4o-mini',
                    models: ['gpt-4o-mini', 'gpt-4o'],
                    keyPlaceholder: 'sk-...',
                },
            ],
        });
        apiMocks.listMemoryLlmModels.mockResolvedValue({
            provider: 'openrouter',
            source: 'live',
            requiresKeyForLiveList: false,
            keyInvalid: false,
            total: 2,
            freeCount: 1,
            fetchedAt: new Date().toISOString(),
            models: [
                {
                    id: 'meta-llama/llama-3.3-70b-instruct:free',
                    name: 'Meta: Llama 3.3 70B Instruct (free)',
                    provider: 'openrouter',
                    isFree: true,
                    supportsTools: true,
                    contextLength: 131072,
                    pricing: { inputPerMillion: 0, outputPerMillion: 0 },
                },
                {
                    id: 'openai/gpt-4o-mini',
                    name: 'OpenAI: GPT-4o-mini',
                    provider: 'openrouter',
                    isFree: false,
                    supportsTools: true,
                    contextLength: 128000,
                    pricing: { inputPerMillion: 0.15, outputPerMillion: 0.6 },
                },
            ],
        });
        apiMocks.testMemoryLlmConfig.mockResolvedValue({
            ok: true,
            provider: 'openrouter',
            model: 'meta-llama/llama-3.3-70b-instruct:free',
            latencyMs: 142,
        });
        apiMocks.updateMemoryLlmConfig.mockResolvedValue({
            mode: 'byok',
            provider: 'openrouter',
            model: 'meta-llama/llama-3.3-70b-instruct:free',
            keyLast4: '5678',
            hasSavedKey: true,
            updatedAt: new Date().toISOString(),
        });

        const { default: MemorySettingsPage } = await import('../app/memory/settings/page');
        render(<MemorySettingsPage />);

        await waitFor(() => {
            expect(screen.getByRole('heading', { name: 'Memory Settings' })).toBeInTheDocument();
        });

        await user.click(screen.getByRole('radio', { name: /Bring Your Own Key/i }));

        // Live models load automatically and show Free only filter
        await waitFor(() => {
            expect(screen.getByText('meta-llama/llama-3.3-70b-instruct:free')).toBeInTheDocument();
            expect(screen.getByText('openai/gpt-4o-mini')).toBeInTheDocument();
        });

        await user.click(screen.getByRole('button', { name: /Free only \(1\)/i }));
        expect(screen.getByText('meta-llama/llama-3.3-70b-instruct:free')).toBeInTheDocument();
        expect(screen.queryByText('openai/gpt-4o-mini')).not.toBeInTheDocument();

        await user.click(screen.getByRole('option', { name: /meta-llama\/llama-3\.3-70b-instruct:free/i }));
        await user.type(screen.getByLabelText(/OpenRouter API Key/i), 'sk-or-v1-test-key-5678');

        await user.click(screen.getByRole('button', { name: 'Test Connection' }));
        await waitFor(() => {
            expect(apiMocks.testMemoryLlmConfig).toHaveBeenCalledWith({
                provider: 'openrouter',
                model: 'meta-llama/llama-3.3-70b-instruct:free',
                apiKey: 'sk-or-v1-test-key-5678',
            });
            expect(screen.getByText(/Connection verified/i)).toBeInTheDocument();
        });

        await user.click(screen.getByRole('button', { name: 'Save BYOK Configuration' }));
        await waitFor(() => {
            expect(apiMocks.updateMemoryLlmConfig).toHaveBeenCalledWith({
                mode: 'byok',
                provider: 'openrouter',
                model: 'meta-llama/llama-3.3-70b-instruct:free',
                apiKey: 'sk-or-v1-test-key-5678',
            });
        });
    });
});

describe('DashboardLayout memory-only feature gating', () => {
    it('renders shared /dashboard/billing inside MemoryLayout when hostedHarness is off', async () => {
        vi.resetModules();
        process.env.NEXT_PUBLIC_FEATURE_HOSTED_HARNESS = 'false';
        process.env.NEXT_PUBLIC_FEATURE_HOSTED_MEMORY = 'true';
        navMock.pathname = '/dashboard/billing';

        const { default: DashboardLayout } = await import('../app/dashboard/layout');
        render(
            <DashboardLayout>
                <p>billing body</p>
            </DashboardLayout>,
        );

        expect(screen.getByRole('navigation', { name: 'Memory dashboard' })).toBeInTheDocument();
        expect(screen.queryByRole('navigation', { name: 'Dashboard' })).not.toBeInTheDocument();
        expect(screen.getByText('billing body')).toBeInTheDocument();
    });

    it('redirects non-billing /dashboard/* routes to /memory when hostedHarness is off', async () => {
        vi.resetModules();
        process.env.NEXT_PUBLIC_FEATURE_HOSTED_HARNESS = 'false';
        process.env.NEXT_PUBLIC_FEATURE_HOSTED_MEMORY = 'true';
        navMock.pathname = '/dashboard/agents';

        const { default: DashboardLayout } = await import('../app/dashboard/layout');
        render(
            <DashboardLayout>
                <p>agents body</p>
            </DashboardLayout>,
        );

        expect(navMock.replace).toHaveBeenCalledWith('/memory');
        expect(screen.queryByText('agents body')).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Open Memory Console' })).toHaveAttribute(
            'href',
            '/memory',
        );
    });
});

