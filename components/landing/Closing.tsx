import Image from 'next/image';
import Link from 'next/link';
import { isAccountAreaEnabled, FRAMEWORK_LICENCE, FRAMEWORK_PAPER, FRAMEWORK_REPO } from '@/lib/features';
import styles from './Closing.module.css';
import theme from './Theme.module.css';

export default function Closing() {
    const accountEnabled = isAccountAreaEnabled();

    return (
        <>
            <section className={`${styles.closing} ${theme.fixed}`}>
                <h2 className={styles.title}>Your agent should know you by now</h2>
                <div className={styles.actions}>
                    {accountEnabled && (
                        <Link href="/auth/register" className="btn-primary">Get OpenLoft Memory</Link>
                    )}
                    <Link href="/docs" className={accountEnabled ? 'btn-secondary' : 'btn-primary'}>
                        Read the docs
                    </Link>
                </div>
            </section>
            <footer className={styles.footer}>
                <nav className={styles.links} aria-label="Footer">
                    <Link href="/products">Products</Link>
                    <Link href="/docs">Docs</Link>
                    <Link href="/resources">Resources</Link>
                    <Link href="/enterprise">Enterprise</Link>
                    <a href={FRAMEWORK_PAPER} target="_blank" rel="noreferrer noopener">Paper</a>
                    <a href={FRAMEWORK_REPO} target="_blank" rel="noreferrer noopener">GitHub</a>
                </nav>
                <p>OpenLoft’s memory engine is open source under {FRAMEWORK_LICENCE}</p>
                <Image src="/black_logo.svg" alt="OpenLoft" width={291} height={95} className={styles.wordmark} />
            </footer>
        </>
    );
}
