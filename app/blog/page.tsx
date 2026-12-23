import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import Header from '@/components/landing/Header';
import landing from '@/components/landing/Landing.module.css';
import { formatPostDate, getPublishedPosts, safeImageSrc } from '@/lib/blog';
import styles from './Blog.module.css';

export const metadata: Metadata = {
    title: 'Blog',
    description: 'Notes from OpenLoft on agent memory: what we build, what we learn and what changes.',
};

export default async function BlogPage() {
    /* Read posts per request, never at build time: a build has no reason to
       need the API up. */
    await connection();
    const posts = await getPublishedPosts();

    return (
        <main className={landing.landingPage}>
            <Header />
            <div className={styles.page}>
                <header className={styles.pageHead}>
                    <h1 className={styles.pageTitle}>Blog</h1>
                    <p className={styles.pageLead}>What we build, what we learn and what changes.</p>
                </header>

                {posts.length === 0 ? (
                    <p className={styles.empty}>No posts yet. The first one is on its way.</p>
                ) : (
                    <ul className={styles.list}>
                        {posts.map((post) => {
                            const cover = safeImageSrc(post.coverImageUrl);
                            return (
                                <li key={post.id} className={styles.item}>
                                    <Link href={`/blog/${post.slug}`} className={styles.itemLink}>
                                        <div className={styles.itemText}>
                                            <time className={styles.meta} dateTime={post.publishedAt ?? undefined}>
                                                {formatPostDate(post.publishedAt)}
                                            </time>
                                            <h2 className={styles.itemTitle}>{post.title}</h2>
                                            {post.excerpt && <p className={styles.itemExcerpt}>{post.excerpt}</p>}
                                        </div>
                                        {cover && (
                                            // eslint-disable-next-line @next/next/no-img-element -- any https host
                                            <img className={styles.itemCover} src={cover} alt="" loading="lazy" />
                                        )}
                                    </Link>
                                </li>
                            );
                        })}
                    </ul>
                )}
            </div>
        </main>
    );
}
