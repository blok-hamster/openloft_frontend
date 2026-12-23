import Link from 'next/link';
import styles from './Bands.module.css';
import theme from './Theme.module.css';
import StatusTag from './StatusTag';
import { isAccountAreaEnabled, FRAMEWORK_LICENCE } from '@/lib/features';
import { ProductStatus, DEPLOYMENT_STATUS } from '@/lib/productStatus';

/**
 * The hosted memory tier.
 *
 * Two things in this band and they are not the same thing, which the layout is
 * meant to make obvious:
 *
 *   The OSS framework        you run it. Free. GitHub.
 *   Hosted memory (here)      we run it. The multi-tenant service in
 *                             `backend/memory-service` is real and tested —
 *                             tenant isolation bound to a credential, bounded
 *                             per-tenant resources, no vector database to
 *                             provision.
 *
 * Sovereign deployment formats sit in the same band because they are the same
 * product bought differently, and because enterprise buyers ask for all three
 * in the first conversation.
 *
 * ---------------------------------------------------------------------------
 * Status vocabulary — four states, and the distinction between the middle two
 * is the whole point of this file.
 *
 *   live        Running, available to a customer today.
 *   built       Implemented and covered by tests in this repo, but not
 *               deployed for customers. This is where the managed memory
 *               service actually is.
 *   committed   Scoped and committed in the plan, no code behind it yet.
 *   announced   Named publicly, nothing at all in the repo.
 *
 * Nothing here is `live`. That is not a hedge, it is the current state:
 *
 *   - `memory-service` is absent from `backend/docker-compose.prod.yml`. It is
 *     in the dev compose file and nowhere else, so no production stack runs it.
 *   - `NMAFC_API_KEYS` and `NMAFC_SERVICE_URL` appear zero times across
 *     `backend/.env`, `.env.prod` and `.env.example`. With them unset,
 *     `MemoryService.ts:82` `requireEnv('NMAFC_SERVICE_URL')` throws, so the
 *     `/api/memory` routes cannot serve a request at all.
 *   - `NEXT_PUBLIC_FEATURE_HOSTED_MEMORY` defaults to `false`, which is this
 *     band's own admission that the tier is not open.
 *
 * The three sovereign formats are `announced`, not `committed`: there is no
 * `backend/charts/`, no air-gap bundle and no on-premise appliance to point at.
 * Per MEMORY_PLATFORM_IMPLEMENTATION_PLAN.md M6.2 and the enterprise tier plan
 * §6, a badge may not claim a control that is still pending, because this page
 * is an external claim surface.
 * ---------------------------------------------------------------------------
 */

const FORMATS: Array<{ name: string; blurb: string; status: ProductStatus }> = [
    {
        name: 'Managed by us',
        blurb: 'One isolated store per customer. Bring your own LLM key or use platform credits.',
        status: DEPLOYMENT_STATUS.managed,
    },
    {
        name: 'Your cloud',
        blurb: 'The same engine in your own AWS, Google Cloud or Azure account.',
        status: DEPLOYMENT_STATUS.vpc,
    },
    {
        name: 'On-premise',
        blurb: 'Next to your own inference servers, with nothing leaving the building.',
        status: DEPLOYMENT_STATUS['on-premise'],
    },
    {
        name: 'Air-gapped',
        blurb: 'Local models, local embeddings and an offline install, for regulated work.',
        status: DEPLOYMENT_STATUS['air-gapped'],
    },
];

const CONTROLS: Array<{ label: string; state: ProductStatus }> = [
    { label: 'Customer data isolated by credential', state: DEPLOYMENT_STATUS.managed },
    { label: 'Resource limits per customer', state: DEPLOYMENT_STATUS.managed },
    { label: 'Single sign-on and roles', state: 'committed' },
    { label: 'Audit log of who read what', state: 'committed' },
    { label: 'Certified erasure', state: 'committed' },
    { label: 'Support SLA and a named engineer', state: 'committed' },
];

export default function HostedMemoryBand() {
    const accountEnabled = isAccountAreaEnabled();

    return (
        <section className={styles.band} id="hosted-memory">
            <div className={styles.split}>
                <div>
                    <h2 className={styles.title}>Or we run the memory itself</h2>
                    <p className={styles.lede}>
                        The same open-source engine ({FRAMEWORK_LICENCE}), with us looking
                        after the servers. You get an API key and your agents get a memory.
                    </p>
                    <div className={styles.actions}>
                        {accountEnabled ? (
                            <>
                                <Link href="/auth/register" className="btn-primary">Get OpenLoft Memory</Link>
                                <Link href="/docs#overview" className="btn-secondary">Read the docs</Link>
                            </>
                        ) : (
                            <>
                                <Link href="/docs" className="btn-primary">Read the docs</Link>
                                <Link href="/enterprise" className="btn-secondary">Talk to us</Link>
                            </>
                        )}
                    </div>
                </div>

                <div className={`${styles.block} ${styles.coral} ${theme.fixed}`}>
                    <h3 className={styles.blockTitle}>Enterprise controls</h3>
                    <ul className={styles.controls}>
                        {CONTROLS.map((c) => (
                            <li key={c.label}>
                                <span>{c.label}</span>
                                <StatusTag status={c.state} />
                            </li>
                        ))}
                    </ul>
                </div>
            </div>

            <h3 className={styles.subhead}>Where it can run</h3>
            <dl className={styles.rows}>
                {FORMATS.map((f) => (
                    <div key={f.name}>
                        <dt>{f.name}</dt>
                        <dd>{f.blurb}</dd>
                        <dd><StatusTag status={f.status} /></dd>
                    </div>
                ))}
            </dl>

            <p className={styles.footnote}>
                With managed memory, conversation text goes to the LLM provider you choose so
                facts can be extracted from it, even when embeddings are local.
            </p>
        </section>
    );
}
