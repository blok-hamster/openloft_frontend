import Link from 'next/link';
import { Github } from 'lucide-react';
import { FRAMEWORK_REPO, FRAMEWORK_LICENCE, FRAMEWORK_PAPER } from '@/lib/features';
import styles from './Bands.module.css';
import theme from './Theme.module.css';

/**
 * The NMAFC framework, on the landing page.
 *
 * The figures are the paired LoCoMo run in `nmafc/README.md` ("Where it
 * stands") across the four standard scored categories. The full five-category
 * table, including single-hop, open-domain and adversarial, lives in
 * `/docs#benchmarks`, and the footnote says so.
 */

const CONNECT: Array<{ name: string; use: string }> = [
    { name: 'Python SDK', use: 'Import it into any Python 3.11 to 3.13 project.' },
    { name: 'MCP', use: 'Give Claude Code, Cursor or any MCP client the same memory.' },
    { name: 'REST', use: 'Call it from any language.' },
    { name: 'Hermes plugin', use: 'Memory for Hermes agents, already wired in.' },
    {
        name: 'OpenAI-compatible',
        // The passthrough drops tools and tool_choice, and most agent traffic
        // is tool calls, so the limit is stated beside the name.
        use: 'For plain chat apps. It drops tool calls, so agents should use MCP or REST.',
    },
];

const RESULTS: Array<{ label: string; ours: number; rag: number }> = [
    { label: 'All scored questions', ours: 71.4, rag: 64.6 },
    { label: 'Questions about time', ours: 71.7, rag: 46.1 },
    { label: 'Multi-hop questions', ours: 57.3, rag: 44.8 },
];

export default function FrameworkBand() {
    return (
        <section className={styles.band} id="framework">
            <div className={styles.split}>
                <div>
                    <h2 className={styles.title}>Open-source memory that outlives the context window</h2>
                    <p className={styles.lede}>
                        The engine behind OpenLoft Memory runs inside your own project. There is no account to open and
                        no vector database to set up. Pair a local model with a local
                        embedder and conversations stay on your network.
                    </p>
                    <p className={styles.command}><code>pip install nmafc</code></p>
                    <div className={styles.actions}>
                        <Link href="/docs" className="btn-primary">Read the docs</Link>
                        <a href={FRAMEWORK_REPO} target="_blank" rel="noreferrer noopener" className="btn-secondary">
                            <Github size={15} aria-hidden />
                            Star on GitHub
                        </a>
                    </div>
                </div>

                <div className={`${styles.block} ${styles.forest} ${theme.fixed}`}>
                    <h3 className={styles.blockTitle}>LoCoMo accuracy</h3>
                    <dl className={styles.results}>
                        {RESULTS.map((r) => (
                            <div key={r.label}>
                                <dt>{r.label}</dt>
                                <dd>
                                    <Bar name="OpenLoft" value={r.ours} lead />
                                    <Bar name="Plain RAG" value={r.rag} />
                                </dd>
                            </div>
                        ))}
                    </dl>
                    <p className={styles.blockNote}>
                        Average memory in the prompt: 963 tokens, against 1,461 for plain
                        RAG. <a href={FRAMEWORK_PAPER} target="_blank" rel="noreferrer noopener">Read the paper</a> or{' '}
                        <Link href="/docs#benchmarks">see the full results</Link>.
                    </p>
                </div>
            </div>

            <h3 className={styles.subhead}>Five ways to connect</h3>
            <dl className={styles.rows}>
                {CONNECT.map((c) => (
                    <div key={c.name}>
                        <dt>{c.name}</dt>
                        <dd>{c.use}</dd>
                    </div>
                ))}
            </dl>

            <p className={styles.footnote}>
                OpenLoft Memory runs on our own engine, NMAFC (Neuromorphic Memory Architecture for
                Conversational AI), open source under {FRAMEWORK_LICENCE}. All results are for NMAFC. Benchmark: LoCoMo (Maharana et
                al., ACL 2024), CC BY-NC 4.0, four scored categories, 1,539 questions. Mean
                tokens are across all 1,985 questions.
            </p>
        </section>
    );
}

function Bar({ name, value, lead = false }: { name: string; value: number; lead?: boolean }) {
    return (
        <span className={lead ? styles.barLead : styles.bar}>
            <span className={styles.barFill} style={{ width: `${value}%` }} aria-hidden />
            <span className={styles.barText}>
                <span>{name}</span> <strong>{`${value.toFixed(1)}%`}</strong>
            </span>
        </span>
    );
}
