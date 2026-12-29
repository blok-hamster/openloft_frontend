'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/AuthContext';
import {
    createCheckoutSession,
    createPortalSession,
    getBilling,
    type IBillingSummary,
} from '@/lib/api';
import { CONTACT_SALES_MAILTO, FEATURES } from '@/lib/features';
import { useToast } from '@/components/ui/Toast';
import Card from '@/components/ui/Card';
import Button from '@/components/ui/Button';
import SkeletonLoader from '@/components/ui/SkeletonLoader';
import styles from '@/components/dashboard/Dashboard.module.css';
import ExtraUsage from './ExtraUsage';
import bill from './Billing.module.css';
import {
    Activity,
    AlertCircle,
    Building2,
    Clock,
    CreditCard,
    KeyRound,
    Mail,
    Rocket,
    Shield,
    Sparkles,
    TrendingDown,
} from 'lucide-react';

const TOPUP_PRESETS = [10, 25, 50, 100] as const;

type CanonicalTier = 'free' | 'pro' | 'scale' | 'custom';

function normalizeTier(tier: string | undefined | null): CanonicalTier {
    switch ((tier ?? '').trim().toLowerCase()) {
        case 'pro':
        case 'hobby':
            return 'pro';
        case 'scale':
            return 'scale';
        case 'custom':
        case 'enterprise':
        case 'enterprise_sales':
            return 'custom';
        default:
            return 'free';
    }
}

function progressBarClass(used: number, limit: number | null): string {
    if (!limit || limit <= 0) return bill.progressFill;
    const pct = (used / limit) * 100;
    if (pct >= 100) return bill.progressFillFull;
    if (pct >= 80) return bill.progressFillWarn;
    return bill.progressFill;
}

function progressPercent(used: number, limit: number | null): number {
    if (!limit || limit <= 0) return 0;
    return Math.min(100, Math.round((used / limit) * 100));
}

export default function BillingPage() {
    const { user } = useAuth();
    const { toast } = useToast();
    const [billing, setBilling] = useState<IBillingSummary | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadError, setLoadError] = useState(false);
    const [updating, setUpdating] = useState<string | null>(null);
    const [topupLoading, setTopupLoading] = useState(false);
    const [topupAmount, setTopupAmount] = useState<number>(25);
    const [customAmount, setCustomAmount] = useState<string>('');
    const [isManageLoading, setIsManageLoading] = useState(false);
    const [couponCode, setCouponCode] = useState('');

    const loadBilling = async () => {
        if (!user?.tenantId) return;
        setLoading(true);
        try {
            const data = await getBilling(user.tenantId);
            setBilling(data);
            setLoadError(false);
        } catch {
            setLoadError(true);
            toast('Failed to load billing information', 'error');
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        loadBilling();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [user?.tenantId]);

    const handleUpgrade = async (tier: 'pro' | 'scale') => {
        if (!user?.tenantId) return;
        setUpdating(tier);
        try {
            const { url } = await createCheckoutSession(user.tenantId, {
                type: 'subscription',
                tier,
                couponCode: couponCode.trim() || undefined,
            });
            window.location.href = url;
        } catch (err: unknown) {
            const msg =
                (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
                'Failed to initiate checkout';
            toast(msg, 'error');
        } finally {
            setUpdating(null);
        }
    };

    const effectiveTopupAmount = customAmount.trim()
        ? Math.floor(Number(customAmount))
        : topupAmount;

    const handleTopUp = async () => {
        if (!user?.tenantId) return;
        if (
            !Number.isFinite(effectiveTopupAmount) ||
            effectiveTopupAmount < 5 ||
            effectiveTopupAmount > 10_000
        ) {
            toast('Enter a credit top-up amount between $5 and $10,000.', 'error');
            return;
        }
        setTopupLoading(true);
        try {
            const { url } = await createCheckoutSession(user.tenantId, {
                type: 'topup',
                amount: effectiveTopupAmount,
            });
            window.location.href = url;
        } catch (err: unknown) {
            const msg =
                (err as { response?: { data?: { error?: string } } })?.response?.data?.error ||
                'Failed to initiate credit top-up';
            toast(msg, 'error');
        } finally {
            setTopupLoading(false);
        }
    };

    const handleManageBilling = async () => {
        if (!user?.tenantId) return;
        setIsManageLoading(true);
        try {
            const { url } = await createPortalSession(user.tenantId);
            window.location.href = url;
        } catch {
            toast('Failed to open billing portal', 'error');
        } finally {
            setIsManageLoading(false);
        }
    };

    if (loading) {
        return (
            <div className={styles.billingContainer}>
                <Card>
                    <SkeletonLoader variant="text-short" />
                    <SkeletonLoader variant="card" />
                    <SkeletonLoader variant="text" count={3} />
                </Card>
            </div>
        );
    }

    if (loadError) {
        return (
            <div className={styles.billingContainer}>
                <Card>
                    <div className={styles.devHint}>
                        <AlertCircle size={14} /> Billing could not be loaded.
                    </div>
                    <p className={styles.headerSubtitle}>
                        Your plan and balance are unchanged; we just could not reach them.
                    </p>
                    <Button variant="primary" onClick={loadBilling}>
                        Retry
                    </Button>
                </Card>
            </div>
        );
    }

    const currentTier: CanonicalTier =
        billing?.canonicalTier ?? normalizeTier(billing?.subscriptionTier);
    const isByok = billing?.memoryLlmMode === 'byok';
    const monthly = billing?.monthlyUsage;
    const stripeAvailable = billing?.stripeConfigured !== false;

    const plans = [
        {
            id: 'free' as const,
            name: 'Free',
            price: '$0',
            period: '/mo',
            description: 'Start building with $5 starter credits or bring your own LLM key.',
            features: [
                '$5 one-time starter credits',
                '2,500 memory writes / mo',
                '10,000 memory reads / mo',
                'Up to 2 active API keys',
                'Bring Your Own Key (BYOK) included',
            ],
            icon: <Sparkles size={22} />,
            color: 'var(--mid-grey)',
            popular: false,
            selfServe: false,
            isCustom: false,
        },
        {
            id: 'pro' as const,
            name: 'Pro',
            price: '$19',
            period: '/mo',
            description: 'For indie products and teams shipping stateful AI agents.',
            features: [
                '$19 of credit every month',
                '25,000 memory writes / mo',
                '100,000 memory reads / mo',
                'Up to 10 active API keys',
                'BYOK ($0 credit debit) + cost-plus credits',
            ],
            icon: <Shield size={22} />,
            color: 'var(--accent-blue)',
            popular: true,
            selfServe: true,
            isCustom: false,
        },
        {
            id: 'scale' as const,
            name: 'Scale',
            price: '$199',
            period: '/mo',
            description: 'Production-scale memory throughput and unlimited keys.',
            features: [
                '$199 of credit every month',
                '250,000 memory writes / mo',
                '1,000,000 memory reads / mo',
                'Unlimited API keys',
                'Priority support + BYOK included',
            ],
            icon: <Rocket size={22} />,
            color: 'var(--accent-orange)',
            popular: false,
            selfServe: true,
            isCustom: false,
        },
        {
            id: 'custom' as const,
            name: 'Custom',
            price: 'Custom',
            period: '',
            description: 'Dedicated VPC or on-premise deployment with tailored quotas and SLA.',
            features: [
                'Custom monthly write & read quotas',
                'Dedicated VPC / on-premise / air-gapped',
                'Custom SLA & security review',
                'Volume credit pricing or BYOK',
                'Dedicated solutions engineer',
            ],
            icon: <Building2 size={22} />,
            color: 'var(--accent-purple)',
            popular: false,
            selfServe: false,
            isCustom: true,
        },
    ];

    return (
        <div className={styles.billingContainer}>
            <header className={styles.dashboardHeader}>
                <div className={styles.headerLeft}>
                    <h1 className={styles.headerTitle}>Billing &amp; Plan</h1>
                    <p className={styles.headerSubtitle}>
                        {FEATURES.hostedHarness
                            ? 'One plan and credit balance shared across the memory service and hosted agents.'
                            : 'Manage your Hosted Memory plan, monthly operation quotas, platform credits, and BYOK billing mode.'}
                    </p>
                </div>
            </header>

            {billing?.memoryPaused && (
                <div className={bill.pauseBannerDanger} role="alert">
                    <AlertCircle size={20} aria-hidden />
                    <span>
                        Memory access is currently paused by an administrator
                        {billing.memoryPausedReason ? `: ${billing.memoryPausedReason}` : '.'}
                    </span>
                </div>
            )}

            {billing?.pauseReason && (
                <div className={bill.pauseBanner} role="alert">
                    <AlertCircle size={20} aria-hidden />
                    <span>
                        {billing.pauseReason === 'subscription_expired' &&
                            'Your subscription has expired. Renew your plan below to resume memory writes and reads.'}
                        {billing.pauseReason === 'payment_failed' &&
                            'Your last payment failed. Update your payment method in the Billing Portal to avoid interruption.'}
                        {billing.pauseReason === 'credits_exhausted' &&
                            'Your platform credit balance is exhausted. Top up credits below, upgrade your plan, or switch to BYOK in Memory Settings.'}
                        {billing.pauseReason === 'manual' &&
                            'Billing is currently paused on this account. Contact support for assistance.'}
                    </span>
                    {billing.pauseReason === 'credits_exhausted' && (
                        <Link href="/memory/settings" className={`btn-secondary ${bill.pauseAction}`}>
                            Use BYOK
                        </Link>
                    )}
                </div>
            )}

            <div className={bill.summaryGrid}>
                {/* Card 1: Credit Balance + Selectable Top-Up */}
                <Card>
                    <div className={styles.balanceHeader}>
                        <div className={styles.balanceIcon}>
                            <CreditCard size={20} />
                        </div>
                        <span className={styles.balanceLabel}>Platform Credits</span>
                        <span
                            className={
                                billing?.subscriptionStatus === 'active'
                                    ? bill.statusPillActive
                                    : bill.statusPill
                            }
                        >
                            {currentTier}
                        </span>
                    </div>
                    <div className={styles.balanceValue}>
                        ${(billing?.creditBalance ?? 0).toFixed(2)}
                    </div>
                    <div className={bill.balanceMeta}>
                        {currentTier === 'free'
                            ? 'Includes $5.00 one-time starter credits'
                            : billing?.creditCap != null && billing.creditCap > 0
                                ? `Monthly allocation: $${billing.creditCap.toFixed(2)} that renews each month. Top-ups stay until you spend them.`
                                : 'Top-ups stay until you spend them.'}
                    </div>
                    {billing?.billingPeriodEnd && (
                        <div className={bill.balanceMetaSpaced}>
                            Next renewal: {new Date(billing.billingPeriodEnd).toLocaleDateString()}
                        </div>
                    )}

                    <div className={bill.topupSection}>
                        <span className={bill.topupLabel}>Add Platform Credits (USD)</span>
                        <div className={bill.presetRow} role="group" aria-label="Credit top-up amount">
                            {TOPUP_PRESETS.map((amt) => {
                                const active = !customAmount.trim() && topupAmount === amt;
                                return (
                                    <button
                                        key={amt}
                                        type="button"
                                        className={active ? bill.presetBtnActive : bill.presetBtn}
                                        onClick={() => {
                                            setTopupAmount(amt);
                                            setCustomAmount('');
                                        }}
                                    >
                                        ${amt}
                                    </button>
                                );
                            })}
                        </div>
                        <div className={bill.customTopupRow}>
                            <input
                                type="number"
                                min={5}
                                max={10000}
                                step={1}
                                aria-label="Custom top-up amount in USD"
                                placeholder="Custom $ (min $5)"
                                value={customAmount}
                                onChange={(e) => setCustomAmount(e.target.value)}
                                className={bill.customTopupInput}
                            />
                            <Button
                                variant="primary"
                                loading={topupLoading}
                                disabled={!stripeAvailable}
                                onClick={handleTopUp}
                                title={!stripeAvailable ? 'Stripe billing is not configured on this deployment' : ''}
                            >
                                Top Up ${Number.isFinite(effectiveTopupAmount) && effectiveTopupAmount > 0 ? effectiveTopupAmount : ''}
                            </Button>
                        </div>
                        {!stripeAvailable && (
                            <p className={styles.devHint}>
                                <AlertCircle size={12} /> Stripe checkout is not configured on this server.
                            </p>
                        )}
                        {billing?.stripeCustomerId && (
                            <Button
                                variant="secondary"
                                fullWidth
                                loading={isManageLoading}
                                onClick={handleManageBilling}
                                className={bill.portalButton}
                            >
                                Manage Billing Portal
                            </Button>
                        )}
                    </div>
                </Card>

                {/* Card 2: Monthly Memory Operations Quotas */}
                <Card>
                    <div className={styles.balanceHeader}>
                        <div className={styles.balanceIcon}>
                            <Activity size={20} />
                        </div>
                        <span className={styles.balanceLabel}>Monthly Quotas</span>
                        {monthly?.month && <span className={bill.statusPill}>{monthly.month}</span>}
                    </div>
                    <div className={bill.quotaList}>
                        <div className={bill.quotaItem}>
                            <div className={bill.quotaRow}>
                                <span className={bill.quotaName}>Memory Writes</span>
                                <span className={bill.quotaNums}>
                                    {(monthly?.writes ?? 0).toLocaleString()} /{' '}
                                    {monthly?.writeLimit != null ? monthly.writeLimit.toLocaleString() : 'Unlimited'}
                                </span>
                            </div>
                            <div className={bill.progressTrack}>
                                <div
                                    className={progressBarClass(monthly?.writes ?? 0, monthly?.writeLimit ?? null)}
                                    style={{
                                        width: `${progressPercent(monthly?.writes ?? 0, monthly?.writeLimit ?? null)}%`,
                                    }}
                                />
                            </div>
                        </div>

                        <div className={bill.quotaItem}>
                            <div className={bill.quotaRow}>
                                <span className={bill.quotaName}>Memory Reads</span>
                                <span className={bill.quotaNums}>
                                    {(monthly?.reads ?? 0).toLocaleString()} /{' '}
                                    {monthly?.readLimit != null ? monthly.readLimit.toLocaleString() : 'Unlimited'}
                                </span>
                            </div>
                            <div className={bill.progressTrack}>
                                <div
                                    className={progressBarClass(monthly?.reads ?? 0, monthly?.readLimit ?? null)}
                                    style={{
                                        width: `${progressPercent(monthly?.reads ?? 0, monthly?.readLimit ?? null)}%`,
                                    }}
                                />
                            </div>
                        </div>

                        <div className={bill.quotaItem}>
                            <div className={bill.quotaRow}>
                                <span className={bill.quotaName}>Active API Keys</span>
                                <span className={bill.quotaNums}>
                                    {(monthly?.activeApiKeys ?? 0).toLocaleString()} /{' '}
                                    {monthly?.apiKeyLimit != null ? monthly.apiKeyLimit.toLocaleString() : 'Unlimited'}
                                </span>
                            </div>
                            <div className={bill.progressTrack}>
                                <div
                                    className={progressBarClass(monthly?.activeApiKeys ?? 0, monthly?.apiKeyLimit ?? null)}
                                    style={{
                                        width: `${progressPercent(monthly?.activeApiKeys ?? 0, monthly?.apiKeyLimit ?? null)}%`,
                                    }}
                                />
                            </div>
                        </div>
                    </div>
                    <p className={bill.balanceMeta} style={{ marginTop: 14 }}>
                        Quotas reset on the 1st of each UTC month and apply to both Platform Credits and BYOK.
                        One write covers up to 10 messages.
                    </p>
                    {billing?.extraUsage && user?.tenantId && (
                        <ExtraUsage
                            tenantId={user.tenantId}
                            usage={billing.extraUsage}
                            onSaved={(monthlyCapUsd) =>
                                setBilling((b) => (b?.extraUsage ? { ...b, extraUsage: { ...b.extraUsage, monthlyCapUsd } } : b))
                            }
                        />
                    )}
                </Card>

                {/* Card 3: Usage Forecast & Active LLM Engine */}
                <Card>
                    <div className={styles.burnHeader}>
                        <div className={styles.burnIcon}>
                            <TrendingDown size={20} />
                        </div>
                        <span className={styles.balanceLabel}>Usage Forecast</span>
                    </div>
                    <div className={styles.burnRate}>
                        Approx. <strong>${(billing?.burnRate ?? 0).toFixed(2)}</strong> / day
                    </div>
                    <div className={styles.timeRemaining}>
                        <Clock size={16} />
                        {/* != null covers the loaded-but-missing case AND the
                            pre-load null — === null once crashed the page
                            because `undefined !== null` is true. */}
                        <span>
                            Estimated{' '}
                            <strong>
                                {billing?.estimatedDaysRemaining != null
                                    ? `${billing.estimatedDaysRemaining} days`
                                    : 'Unlimited'}
                            </strong>{' '}
                            remaining
                        </span>
                    </div>

                    <div className={bill.llmModeBox}>
                        <div className={bill.llmModeRow}>
                            <span className={bill.quotaName}>Memory LLM Engine</span>
                            <span className={isByok ? bill.statusPillByok : bill.statusPill}>
                                {isByok ? 'BYOK Active' : 'Platform Credits'}
                            </span>
                        </div>
                        <div className={bill.llmModeDetail}>
                            {isByok ? (
                                <>
                                    Using <strong>{billing?.memoryLlmProvider}/{billing?.memoryLlmModel}</strong>{' '}
                                    (••••{billing?.memoryLlmKeyLast4 ?? 'saved'}). <strong>$0.00</strong>{' '}
                                    OpenLoft credits debited for the AI model.
                                </>
                            ) : (
                                <>
                                    Billed from platform credits at transparent provider cost + 35%.
                                    Switch to BYOK anytime to bill extraction directly to your LLM provider.
                                </>
                            )}
                        </div>
                        <Link
                            href="/memory/settings"
                            className={`btn-secondary ${bill.llmSettingsLink}`}
                        >
                            <KeyRound size={14} aria-hidden />
                            {isByok ? 'Manage BYOK Key' : 'Configure BYOK Key'}
                        </Link>
                    </div>
                </Card>
            </div>

            <div className={bill.plansHeader}>
                <h2 className={`${styles.sectionHeader} ${bill.plansTitle}`}>Available Plans</h2>
                <div className={bill.couponRow}>
                    <label className={bill.couponLabel} htmlFor="coupon-code">
                        Have a Coupon Code?
                    </label>
                    <input
                        id="coupon-code"
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        placeholder="e.g. OPENLOFT-XXXXX"
                        className={bill.couponInput}
                    />
                </div>
            </div>

            <div className={bill.fourPlanGrid}>
                {plans.map((plan) => {
                    const isCurrent = currentTier === plan.id;
                    return (
                        <Card key={plan.id} className={isCurrent ? styles.activePlanCard : ''}>
                            <div className={bill.planCardInner}>
                                {plan.popular && (
                                    <div className={styles.popularBadge}>Most Popular</div>
                                )}
                                <div className={styles.planHeader}>
                                    <div className={styles.planIcon} style={{ color: plan.color }}>
                                        {plan.icon}
                                    </div>
                                    <div>
                                        <h3 className={styles.planName}>{plan.name}</h3>
                                        <div className={styles.planPrice}>
                                            <span className={styles.priceAmount}>{plan.price}</span>
                                            {plan.period && (
                                                <span className={styles.pricePeriod}>{plan.period}</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <p className={styles.planDesc}>{plan.description}</p>
                                <ul className={styles.featureList}>
                                    {plan.features.map((f, i) => (
                                        <li key={i} className={styles.featureItem}>
                                            <div className={styles.checkIcon}>✓</div>
                                            {f}
                                        </li>
                                    ))}
                                </ul>

                                <div className={bill.planCtaWrap}>
                                    {plan.id === 'custom' ? (
                                        isCurrent ? (
                                            <Button
                                                variant="secondary"
                                                fullWidth
                                                disabled
                                                className={styles.currentPlanBtn}
                                            >
                                                Current Plan
                                            </Button>
                                        ) : (
                                            <a
                                                href={CONTACT_SALES_MAILTO}
                                                className={`btn-secondary ${bill.contactLink}`}
                                            >
                                                <Mail size={14} aria-hidden />
                                                Contact Us
                                            </a>
                                        )
                                    ) : plan.id === 'free' ? (
                                        <Button
                                            variant="secondary"
                                            fullWidth
                                            disabled
                                            className={isCurrent ? styles.currentPlanBtn : ''}
                                        >
                                            {isCurrent ? 'Current Plan' : 'Starter Tier'}
                                        </Button>
                                    ) : (
                                        <Button
                                            variant={isCurrent ? 'secondary' : 'primary'}
                                            fullWidth
                                            disabled={isCurrent || updating !== null || !stripeAvailable}
                                            onClick={() => handleUpgrade(plan.id)}
                                            className={isCurrent ? styles.currentPlanBtn : ''}
                                        >
                                            {updating === plan.id
                                                ? 'Redirecting…'
                                                : isCurrent
                                                    ? 'Current Plan'
                                                    : `Upgrade to ${plan.name}`}
                                        </Button>
                                    )}
                                </div>
                            </div>
                        </Card>
                    );
                })}
            </div>
        </div>
    );
}
