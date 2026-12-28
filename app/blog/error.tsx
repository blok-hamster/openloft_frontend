'use client';

import Header from '@/components/landing/Header';
import landing from '@/components/landing/Landing.module.css';
import Button from '@/components/ui/Button';
import styles from './Blog.module.css';

export default function BlogError({ reset }: { error: Error; reset: () => void }) {
    return (
        <main className={landing.landingPage}>
            <Header />
            <div className={styles.page}>
                <h1 className={styles.pageTitle}>Blog</h1>
                <p className={styles.empty}>The blog didn’t load. Please try again in a moment.</p>
                <Button variant="secondary" onClick={reset}>Try again</Button>
            </div>
        </main>
    );
}
