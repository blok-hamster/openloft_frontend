'use client';

/**
 * Products.
 *
 * Was three agent-orchestration rows — OpenClaw swarm clusters, the LLM proxy,
 * and an A2A mesh — under a "build your swarm" pitch. None of it mentioned the
 * framework, which is now the product. Rewritten to mirror the three landing
 * sections so the two pages tell the same story.
 *
 * One row is kept that is not one of the three: the metered LLM proxy. It is
 * real, it is separately billed as platform credits, and dropping it would hide
 * a working feature. It sits last as a supporting capability rather than a
 * headline product.
 *
 * Claims are held to what exists. Agent types are marked the same way the
 * landing page marks them: two deployable today, four announced. The old copy
 * claimed "Global persistent memory sync" under swarm clusters — that was S3
 * file mirroring inside a container, not the memory layer, and it is now the
 * first row with the correct description.
 */

import Link from 'next/link';
import { Brain, Cpu, Globe, Server } from 'lucide-react';

import Header from '@/components/landing/Header';
import styles from '@/components/landing/Landing.module.css';
import pr from './Products.module.css';
import { isAccountAreaEnabled, FEATURES, FRAMEWORK_REPO, FRAMEWORK_LICENCE } from '@/lib/features';
import { HARNESS_STATUS, DEPLOYMENT_STATUS, statusPhrase } from '@/lib/productStatus';

const HARNESS_NAMES: Record<keyof typeof HARNESS_STATUS, string> = {
    openclaw: 'OpenClaw',
    hermes: 'Hermes Agent',
    opencode: 'OpenCode',
    'claude-code': 'Claude Code',
    codex: 'Codex',
    'gemini-cli': 'Gemini CLI',
};

/* Derived, not typed: the harness split below is the same truth the other
   public surfaces read, so a status flip in lib/productStatus.ts rewrites
   this page's copy without a hand-edit racing it. */
const liveHarnesses = (Object.keys(HARNESS_STATUS) as Array<keyof typeof HARNESS_STATUS>)
    .filter((id) => HARNESS_STATUS[id] === 'live')
    .map((id) => HARNESS_NAMES[id]);
const announcedHarnesses = (Object.keys(HARNESS_STATUS) as Array<keyof typeof HARNESS_STATUS>)
    .filter((id) => HARNESS_STATUS[id] === 'announced')
    .map((id) => HARNESS_NAMES[id]);

const PRODUCTS = [
    {
        tag: `Source-available · ${FRAMEWORK_LICENCE}`,
        title: 'NMAFC Memory Framework',
        icon: Brain,
        desc: 'A stateful memory layer for LLM agents (pip install nmafc). It compacts each turn into dated atomic facts, ages unused ones on a decay curve set for the long haul, and retrieves through a fusion of five ranked channels — so context stays small no matter how long the conversation gets.',
        items: [
            'Install into any Python 3.11–3.13 project via pip install nmafc',
            'Temporal grounding: relative dates resolved at write time',
            'Three memory types with different decay rates',
            'Source attribution back to the originating turns',
            'No external vector database required',
        ],
        href: '/docs',
        cta: 'Read the docs',
    },
    {
        tag: FEATURES.hostedHarness ? 'Hosted agents' : 'Hosted agents · Coming soon',
        title: 'Agent Hosting',
        icon: Cpu,
        desc: FEATURES.hostedHarness
            ? `Pick a harness and we provision it, run it, give it a subdomain and wire it to the same memory. ${liveHarnesses.join(' and ')} are ${statusPhrase.live}; ${announcedHarnesses.join(', ')} are announced.`
            : 'Managed container hosting for CLI agents is paused while we focus on the Hosted Memory Service. Connect your local or self-hosted agents over MCP, REST, or the Hermes memory plugin today.',
        items: FEATURES.hostedHarness
            ? [
                `${liveHarnesses.join(', ')}: available now`,
                `${announcedHarnesses.join(', ')}: announced`,
                'Desktop editors connect over MCP instead',
                'Swap harnesses without losing what was learned',
            ]
            : [
                'Hosted memory available now over MCP, REST, OpenAI shim, and Hermes plugin',
                'Bring Your Own Key (BYOK) or managed platform credits',
                'Managed agent containers opening in an upcoming release',
            ],
        href: '/docs#mcp',
        cta: 'Connect your agent',
    },
    {
        tag: 'Enterprise · managed or sovereign',
        title: 'Hosted Memory Service',
        icon: Server,
        desc: 'The same engine, operated by us. Multi-tenant and isolated by credential on our infrastructure, or deployed into your own VPC, on-premise, or air-gapped. You bring an API key; we bring the operations.',
        items: [
            `Managed multi-tenant: ${statusPhrase[DEPLOYMENT_STATUS.managed]}`,
            `Your VPC, on-premise and air-gapped: ${statusPhrase[DEPLOYMENT_STATUS.vpc]}`,
            'Vectors stay in-region, but turns still reach your LLM provider',
            'Enterprise controls published with current state',
        ],
        href: '/docs#overview',
        cta: 'See the tiers',
    },
];

const SUPPORTING = {
    tag: 'Supporting capability',
    title: 'Metered LLM Access',
    icon: Globe,
    desc: 'Use our model keys with per-request metering, or bring your own. The same proxy fronts every major provider, so switching costs nothing. Platform credits are billed against a credit balance that floors at zero rather than going negative.',
    items: [
        'Real-time token metering',
        'Credit balance with a hard floor',
        'Bring-your-own-key supported',
    ],
};

export default function ProductsPage() {
  const accountEnabled = isAccountAreaEnabled();
    return (
        <main className={styles.landingPage}>
            <Header />

            <section className={styles.productHero}>
                <div className={styles.container}>
                    <h1 className={styles.heroTitle}>Three products, one engine</h1>
                    <p className={styles.heroSubtitle}>
                        Run the memory framework yourself, let us host your agents, or
                        let us run the memory layer entirely. Every path runs on the
                        same NMAFC engine.
                    </p>
                </div>
            </section>

            <section className={styles.container}>
                {PRODUCTS.map((product) => {
                    const Icon = product.icon;
                    return (
                        <div key={product.title} className={styles.productFeatureGrid}>
                            <div className={styles.featureContent}>
                                <div className={styles.featureTag}>{product.tag}</div>
                                <h2 className={styles.featureTitle}>{product.title}</h2>
                                <p className={styles.featureDesc}>{product.desc}</p>
                                <ul className={pr.featureList}>
                                    {product.items.map((item) => (
                                        <li key={item} className={pr.featureItem}>
                                            {item}
                                        </li>
                                    ))}
                                </ul>
                                <Link
                                    href={product.href}
                                    className={`${styles.navLink} ${pr.featureCta}`}
                                >
                                    {product.cta} →
                                </Link>
                            </div>
                            <div className={styles.featureImage}>
                                <Icon size={120} strokeWidth={0.5} color="var(--mid-grey)" />
                            </div>
                        </div>
                    );
                })}

                <div className={styles.productFeatureGrid}>
                    <div className={styles.featureContent}>
                        <div className={styles.featureTag}>{SUPPORTING.tag}</div>
                        <h2 className={styles.featureTitle}>{SUPPORTING.title}</h2>
                        <p className={styles.featureDesc}>{SUPPORTING.desc}</p>
                        <ul className={pr.featureList}>
                            {SUPPORTING.items.map((item) => (
                                <li key={item} className={pr.featureItem}>
                                    {item}
                                </li>
                            ))}
                        </ul>
                    </div>
                    <div className={styles.featureImage}>
                        <Globe size={120} strokeWidth={0.5} color="var(--mid-grey)" />
                    </div>
                </div>
            </section>

            <section className={pr.ctaBand}>
                <div className={styles.container}>
                    <h2 className={`${styles.heroTitle} ${pr.ctaTitle}`}>
                        Start with the framework
                    </h2>
                    <p
                        className={`${styles.heroSubtitle} ${pr.ctaBody}`}
                    >
                        Free for non-commercial use under {FRAMEWORK_LICENCE} —
                        commercial licensing is also available. Host an agent or the
                        memory layer only when you want us to operate it.
                    </p>
                    <div className={pr.ctaActions}>
                        {/* A link styled as a button, not a button inside a
                            link — nested interactive elements are invalid and
                            give the keyboard two stops for one action. */}
                        <Link href="/docs" className="btn-primary">
                            Read the docs
                        </Link>
                        {accountEnabled ? (
                            <Link href="/auth/register" className="btn-secondary">
                                Get started
                            </Link>
                        ) : (
                            <a
                                href={FRAMEWORK_REPO}
                                target="_blank"
                                rel="noreferrer noopener"
                                className="btn-secondary"
                            >
                                Get the framework
                            </a>
                        )}
                    </div>
                </div>
            </section>
        </main>
    );
}