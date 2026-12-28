import Link from 'next/link';
import styles from './Bands.module.css';
import theme from './Theme.module.css';
import StatusTag from './StatusTag';
import { ProductStatus, HARNESS_STATUS } from '@/lib/productStatus';
import { FEATURES } from '@/lib/features';

/**
 * The agents we host.
 *
 * Previously this band split "we deploy" from "you bring", which was wrong —
 * hosting these agents is the product. What replaced that split is a status
 * distinction, not an ownership one: every agent here is deployed and operated
 * by OpenLoft, and the badge says whether that is true today or next.
 *
 * Status is load-bearing and is not decorative:
 *
 *   live         `Agent.agentType` accepts it and DockerService provisions it
 *   announced    a CLI agent we intend to containerise. CLI agents are the
 *                viable set — Claude Code, OpenCode, Codex and Gemini CLI all
 *                run headless and take an API key. A desktop IDE is not
 *                hostable and is listed separately below instead of being
 *                promised here.
 *
 * This band no longer owns the vocabulary: `lib/productStatus.ts` carries
 * the ladder and the per-harness truth (`HARNESS_STATUS`), and docs and the
 * products page read the same source.
 *
 * The enum is `['openclaw','hermes','opencode','claude-code','codex']`
 * (`backend/src/models/Agent.ts:8`, mirrored at `Agent.ts:45` and
 * `TeamTemplate.ts:35`), but the *registry* is the authority on which of those
 * a provisioning path exists for — `harnessRegistry.ts`. That registry is also
 * what the dashboard reads, via `GET /agents/harnesses`, and `AGENT_HARNESSES`
 * decides what is selectable there. So a card can be `live` on this page and
 * still be unselectable in the dashboard, which is an operator switch rather
 * than a code change.
 *
 * Moving OpenCode from announced to live is not a marketing edit: the enum
 * accepts it, `provisionOpenCodeAgent` exists (`DockerService.ts`), the
 * provisioner path is the same Traefik `Host()` router the other two use, and
 * `openclaw`'s copy about it being "bring your own key" now also covers
 * platform credits, because OpenCode accepts a `baseURL` and can therefore be
 * pointed at the metering gateway.
 *
 * Subdomains: every live agent really does get one. OpenClaw routes
 * `Host(`${agentId}.${domain}`)` to its API, plugin and webhook routers
 * (`DockerService.ts:542-556`); Hermes routes the same host to its dashboard UI
 * and OpenAI-compatible gateway (`DockerService.ts:751-762`); OpenCode routes it
 * to `opencode serve` on 4096. What Hermes does not get is the A2A peer mesh —
 * `ConfigService.ts:410-411` filters it out with the comment "Only sync OpenClaw
 * agents (Hermes does not support A2A)". Neither does OpenCode, which is why its
 * lede calls out the HTTP server rather than A2A.
 *
 * Your own plan is explicit about this: "Either write them or mark the adapter
 * coming soon — do not ship a config block that cannot work." So the live
 * agents are marked Available and the rest Announcing. Nothing on this page
 * claims a deployment that does not exist.
 */
const AGENTS: Array<{ name: string; blurb: string; status: ProductStatus }> = [
    {
        name: 'OpenClaw',
        blurb: 'Plugins, skills and MCP servers, with a web UI. Agents can message each other.',
        status: HARNESS_STATUS.openclaw,
    },
    {
        name: 'OpenCode',
        blurb: 'Open-source coding agent. Use your own provider key or platform credits.',
        status: HARNESS_STATUS.opencode,
    },
    {
        name: 'Hermes Agent',
        blurb: 'Skills that improve with use, scheduled jobs and browser automation.',
        status: HARNESS_STATUS.hermes,
    },
    {
        name: 'Claude Code',
        blurb: 'Anthropic’s terminal agent, in its own container. Bring your Anthropic key.',
        status: HARNESS_STATUS['claude-code'],
    },
    {
        name: 'Codex',
        blurb: 'OpenAI’s coding agent, running headless. Bring your OpenAI key.',
        status: HARNESS_STATUS.codex,
    },
    {
        name: 'Gemini CLI',
        blurb: 'Google’s terminal agent. Bring your Google key.',
        status: HARNESS_STATUS['gemini-cli'],
    },
];

export default function HarnessBand() {
    const open = FEATURES.hostedHarness;
    /* With hosting switched off nothing is deployable, whatever the registry
       says, so every row drops to announced. */
    const agents = AGENTS.map((a) => (open ? a : { ...a, status: 'announced' as ProductStatus }));

    return (
        <section className={styles.band} id="agents">
            <div className={styles.split}>
                <div>
                    <h2 className={styles.title}>We host the agents</h2>
                    <p className={styles.lede}>
                        {open
                            ? 'Pick an agent and bring an API key. We run it on its own subdomain, already connected to the memory your other agents share.'
                            : 'Hosted agents are on the way. You can connect the agent you already run to OpenLoft memory today, over MCP or REST.'}
                    </p>
                    <div className={styles.actions}>
                        <Link href="/docs" className="btn-primary">Connect your agent</Link>
                    </div>
                </div>

                <div className={`${styles.block} ${styles.coral} ${theme.fixed}`}>
                    <h3 className={styles.blockTitle}>Working in Cursor, Windsurf or VS Code?</h3>
                    <p className={styles.blockBody}>
                        Editors stay on your machine and read the same memory over MCP. What
                        you settle in the editor is there when an agent picks up the job.
                    </p>
                    <p className={styles.blockNote}>
                        One config block per editor. <Link href="/docs">Set it up</Link>
                    </p>
                </div>
            </div>

            <h3 className={styles.subhead}>{open ? 'Agents' : 'Planned agents'}</h3>
            <dl className={styles.rows}>
                {agents.map((a) => (
                    <div key={a.name}>
                        <dt>{a.name}</dt>
                        <dd>{a.blurb}</dd>
                        <dd><StatusTag status={a.status} /></dd>
                    </div>
                ))}
            </dl>
        </section>
    );
}
