import type { ReactNode } from 'react';
import Link from 'next/link';
import { FRAMEWORK_PAPER } from '@/lib/features';
import BrainCanvas from './BrainCanvas';
import Hero from './Hero';
import styles from './Story.module.css';

/**
 * The hero and the five chapters under it, all drawn by one particle brain.
 *
 * Every chapter is a tall section holding one sticky, viewport-high panel
 * marked `data-chapter`. brainEngine.ts reads the panels in document order and
 * matches them to POSES by index, so adding, removing or reordering a
 * chapter here means doing the same to POSES there.
 *
 * Claims: benchmark figures are Table 1 of the NMAFC paper and match
 * /docs#benchmarks. 460 turns is the shipped lambda_active_context of 0.005,
 * not the 0.05 the paper's worked example uses.
 */
export default function MemoryStory() {
    return (
        <div className={styles.story} data-story>
            <BrainCanvas />
            <Hero />

            <Chapter title="“Next month” becomes a date">
                <p className={styles.body}>
                    OpenLoft works out the date while the conversation is fresh, then
                    keeps one plain fact with its source attached.
                </p>
                <dl className={styles.example}>
                    <div>
                        <dt>Said on 17 July</dt>
                        <dd>“We’re going camping next month.”</dd>
                    </div>
                    <div>
                        <dt>Stored</dt>
                        <dd>Camping trip planned for August</dd>
                    </div>
                </dl>
                <p className={styles.note}>
                    71.7% right on LoCoMo’s questions about time. Plain RAG gets 46.1%.
                </p>
            </Chapter>

            <Chapter title="One memory, three lifespans">
                <dl className={styles.kinds}>
                    <div>
                        <dt>Core anchors</dt>
                        <dd>Who the user is. Never fades.</dd>
                    </div>
                    <div>
                        <dt>Active context</dt>
                        <dd>The work in hand. Fades when it stops coming up.</dd>
                    </div>
                    <div>
                        <dt>Ephemeral state</dt>
                        <dd>Passing details. First to go.</dd>
                    </div>
                </dl>
            </Chapter>

            <Chapter
                title="It forgets on purpose"
                extra={
                    <div className={styles.archive}>
                        <div className={styles.shelf} data-archive />
                        <p>The archive. Still searched.</p>
                    </div>
                }
            >
                <p className={styles.body}>
                    Every fact loses weight while nobody needs it. After about 460 turns
                    of neglect, a working fact moves to an archive that recall still
                    searches.
                </p>
            </Chapter>

            <Chapter title="Use makes it stick">
                <p className={styles.body}>
                    Each time a fact helps your agent answer, its weight goes back to
                    full and it fades more slowly from then on.
                </p>
            </Chapter>

            <Chapter
                title="Every dot is a token"
                extra={
                    <div className={styles.tokens}>
                        <div className={styles.tokenStage} data-tokens />
                        <div className={styles.tokenLabels}>
                            <p><strong>1,461</strong> Plain RAG</p>
                            <p><strong>963</strong> OpenLoft</p>
                        </div>
                    </div>
                }
            >
                <p className={styles.body}>
                    The memory each system put in the prompt for an average question.
                    OpenLoft used 34% less and got more of them right.
                </p>
                <dl className={styles.score}>
                    <div>
                        <dt>OpenLoft</dt>
                        <dd>71.4%</dd>
                    </div>
                    <div>
                        <dt>Plain RAG</dt>
                        <dd>64.6%</dd>
                    </div>
                </dl>
                <p className={styles.note}>
                    LoCoMo accuracy, 1,539 scored questions, same model and judge.{' '}
                    <a href={FRAMEWORK_PAPER} target="_blank" rel="noreferrer noopener">Read the paper</a>{' '}
                    or <Link href="/docs#benchmarks">see every category</Link>.
                </p>
            </Chapter>
        </div>
    );
}

function Chapter({
    title,
    extra,
    children,
}: {
    title: string;
    extra?: ReactNode;
    children: ReactNode;
}) {
    return (
        <section className={styles.chapter}>
            <div className={styles.panel} data-chapter>
                <div className={styles.text}>
                    <h2 className={styles.title}>{title}</h2>
                    {children}
                </div>
                {extra}
            </div>
        </section>
    );
}
