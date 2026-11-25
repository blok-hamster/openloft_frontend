'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/AuthContext';
import { createTenant, createCheckoutSession, IUserContext } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import styles from './Onboarding.module.css';
import FeatureGate from '@/components/FeatureGate';
import { defaultWorkspacePath, CONTACT_SALES_MAILTO } from '@/lib/features';

type Tier = 'free' | 'pro' | 'scale' | 'custom';

const tiers: { id: Tier; name: string; description: string; badge: string; features: string[] }[] = [
    {
        id: 'free',
        name: 'Free',
        description: 'Start building with $5 one-time starter credits or your own LLM key.',
        badge: '$0/mo',
        features: ['$5 starter credits (one-time)', '2,500 writes & 10,000 reads / mo', 'Bring Your Own Key (BYOK)', '2 API keys'],
    },
    {
        id: 'pro',
        name: 'Pro',
        description: 'For indie products and teams shipping stateful agents.',
        badge: '$20/mo',
        features: ['$20/mo platform credits (carryover)', '25,000 writes & 100,000 reads / mo', 'Bring Your Own Key (BYOK)', '10 API keys'],
    },
    {
        id: 'scale',
        name: 'Scale',
        description: 'Production-scale memory throughput and unlimited connections.',
        badge: '$199/mo',
        features: ['$199/mo platform credits (carryover)', '250,000 writes & 1,000,000 reads / mo', 'Bring Your Own Key (BYOK)', 'Unlimited API keys'],
    },
    {
        id: 'custom',
        name: 'Custom',
        description: 'Dedicated VPC/on-prem deployment, custom quotas, and SLA.',
        badge: 'Contact Us',
        features: ['Custom monthly quotas', 'Dedicated VPC or on-premise', 'Custom SLA & security review', 'Dedicated support'],
    },
];

function OnboardingPageContent() {
    const router = useRouter();
    const { user, updateUser, persistAuth } = useAuth();
    const { toast } = useToast();

    const [step, setStep] = useState(0);
    const [orgName, setOrgName] = useState('');
    const [selectedTier, setSelectedTier] = useState<Tier>('free');
    const [tenantId, setTenantId] = useState('');
    const [loading, setLoading] = useState(false);

    const handleCreateTenant = async () => {
        if (!orgName.trim()) return;
        setLoading(true);
        try {
            const tenant = await createTenant({ name: orgName });
            setTenantId(tenant.tenantId);
            if (tenant.token) {
                persistAuth(tenant.token, { ...user, tenantId: tenant.tenantId } as IUserContext);
            } else {
                updateUser({ tenantId: tenant.tenantId });
            }
            toast('Organization created with $5 starter credits', 'success');
            setStep(1);
        } catch {
            toast('Failed to create organization', 'error');
        } finally {
            setLoading(false);
        }
    };

    const handleTierSelect = async () => {
        const dest = defaultWorkspacePath();
        if (selectedTier === 'free') {
            toast('Welcome to OpenLoft!', 'success');
            router.push(dest);
            return;
        }
        if (selectedTier === 'custom') {
            window.location.href = CONTACT_SALES_MAILTO;
            router.push(dest);
            return;
        }
        setLoading(true);
        try {
            const { url } = await createCheckoutSession(tenantId, {
                type: 'subscription',
                tier: selectedTier,
            });
            window.location.href = url;
        } catch {
            toast('Checkout is unavailable right now — starting on Free plan.', 'error');
            router.push(dest);
        } finally {
            setLoading(false);
        }
    };

    const stepDotClass = (i: number) => {
        if (i < step) return `${styles.stepDot} ${styles.stepDotComplete}`;
        if (i === step) return `${styles.stepDot} ${styles.stepDotActive}`;
        return styles.stepDot;
    };

    return (
        <div className={styles.onboardingPage}>
            <div className={styles.onboardingCard}>
                <div className={styles.onboardingBrand}>OpenLoft</div>
                <div className={styles.onboardingSubtitle}>
                    {user?.email ? `Welcome, ${user.email}` : 'Set up your workspace'}
                </div>

                {/* Step Indicator */}
                <div className={styles.stepIndicator}>
                    <div className={stepDotClass(0)} />
                    <div className={styles.stepLine} />
                    <div className={stepDotClass(1)} />
                </div>

                {/* Step 0: Organization Name */}
                {step === 0 && (
                    <div className={styles.stepForm}>
                        <div className={styles.stepTitle}>Name your organization</div>
                        <Input
                            label="Organization Name"
                            placeholder="Acme Corp"
                            value={orgName}
                            onChange={(e) => setOrgName(e.target.value)}
                            required
                        />
                        <div className={styles.stepActionsEnd}>
                            <Button
                                variant="primary"
                                loading={loading}
                                disabled={!orgName.trim()}
                                onClick={handleCreateTenant}
                            >
                                Continue
                            </Button>
                        </div>
                    </div>
                )}

                {/* Step 1: Tier Selection */}
                {step === 1 && (
                    <div className={styles.stepForm}>
                        <div className={styles.stepTitle}>Select your plan</div>
                        <div className={styles.tierGrid} role="radiogroup" aria-label="Plan">
                            {tiers.map((tier) => (
                                /* A plan card is a single-select control, not a
                                   click-only div — role="radio" gives it the
                                   keyboard and the announced state for free. */
                                <button
                                    key={tier.id}
                                    type="button"
                                    role="radio"
                                    aria-checked={selectedTier === tier.id}
                                    className={`${styles.tierCard} ${selectedTier === tier.id ? styles.tierCardSelected : ''}`}
                                    onClick={() => setSelectedTier(tier.id)}
                                >
                                    <div className={styles.tierInfo}>
                                        <div className={styles.tierName}>{tier.name}</div>
                                        <div className={styles.tierDescription}>{tier.description}</div>
                                        <ul className={styles.tierFeatures}>
                                            {tier.features.map((f, i) => (
                                                <li key={i}>{f}</li>
                                            ))}
                                        </ul>
                                    </div>
                                    <div className={styles.tierBadge}>{tier.badge}</div>
                                </button>
                            ))}
                        </div>
                        <div className={styles.stepActions}>
                            <Button variant="ghost" disabled={loading} onClick={() => setStep(0)}>Back</Button>
                            <Button variant="primary" loading={loading} onClick={handleTierSelect}>
                                Launch Workspace
                            </Button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

export default function OnboardingPage() {
    return (
        <FeatureGate>
            <OnboardingPageContent />
        </FeatureGate>
    );
}
