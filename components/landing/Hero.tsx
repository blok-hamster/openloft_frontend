'use client';

import Link from 'next/link';
import { Github } from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';
import { isAccountAreaEnabled, defaultWorkspacePath, FEATURES, FRAMEWORK_PAPER, FRAMEWORK_REPO } from '@/lib/features';
import InstallCommand from './InstallCommand';
import styles from './Story.module.css';

export default function Hero() {
    const { isAuthenticated } = useAuth();
    /* Pre-launch there is no account to offer, so the docs lead. */
    const accountEnabled = isAccountAreaEnabled();

    return (
        <section className={styles.hero}>
            <div className={styles.panel} data-chapter>
                <div className={styles.heroText}>
                    <h1 className={styles.headline}>Human-like memory for AI agents</h1>
                    <p className={styles.lede}>
                        Bio-inspired memory that forgets the way the human brain does.
                        {/* Phones stop there; the chapters below say the rest. */}
                        <span className={styles.more}>
                            {' '}OpenLoft turns conversations into facts, lets the unused
                            ones fade, and brings back what matters hundreds of sessions
                            later.
                        </span>
                    </p>
                    <div className={styles.actions}>
                        {accountEnabled ? (
                            isAuthenticated ? (
                                <Link href={defaultWorkspacePath()} className="btn-primary">
                                    {FEATURES.hostedHarness ? 'Go to Dashboard' : 'Open Memory Console'}
                                </Link>
                            ) : (
                                <>
                                    <Link href="/auth/register" className="btn-primary">Get OpenLoft Memory</Link>
                                    <Link href="/docs" className="btn-secondary">Read the docs</Link>
                                </>
                            )
                        ) : (
                            <>
                                <Link href="/docs" className="btn-primary">Read the docs</Link>
                                <Link href={FRAMEWORK_REPO} target="_blank" rel="noreferrer noopener" className="btn-secondary">
                                    <Github size={15} aria-hidden />
                                    Get the framework
                                </Link>
                            </>
                        )}
                        <a href={FRAMEWORK_PAPER} target="_blank" rel="noreferrer noopener" className={`btn-secondary ${styles.paper}`}>
                            Read the paper
                        </a>
                    </div>
                    <InstallCommand />
                </div>
            </div>
        </section>
    );
}
