import { cache } from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import Header from '@/components/landing/Header';
import landing from '@/components/landing/Landing.module.css';
import PostBody from '@/components/blog/PostBody';
import { formatPostDate, getPublishedPost, readingMinutes, safeImageSrc } from '@/lib/blog';
import styles from '../Blog.module.css';

/* One request for both the metadata and the page. */
const getPost = cache(getPublishedPost);

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
    const { slug } = await params;
    const post = await getPost(slug).catch(() => null);
    if (!post) return { title: 'Blog' };
    const cover = safeImageSrc(post.coverImageUrl);
    return {
        title: post.title,
        description: post.excerpt || undefined,
        openGraph: {
            type: 'article',
            title: post.title,
            description: post.excerpt || undefined,
            publishedTime: post.publishedAt ?? undefined,
            images: cover ? [cover] : undefined,
        },
    };
}

export default async function BlogPostPage({ params }: Props) {
    const { slug } = await params;
    const post = await getPost(slug);
    if (!post) notFound();
    const cover = safeImageSrc(post.coverImageUrl);

    return (
        <main className={landing.landingPage}>
            <Header />
            <article className={styles.post}>
                <Link href="/blog" className={styles.back}>
                    <ArrowLeft size={16} aria-hidden /> All posts
                </Link>
                <h1 className={styles.postTitle}>{post.title}</h1>
                <p className={styles.meta}>
                    <time dateTime={post.publishedAt ?? undefined}>{formatPostDate(post.publishedAt)}</time>
                    {' · '}
                    {readingMinutes(post.content)} min read
                </p>
                {cover && (
                    // eslint-disable-next-line @next/next/no-img-element -- any https host
                    <img className={styles.postCover} src={cover} alt="" />
                )}
                <PostBody doc={post.content} />
            </article>
        </main>
    );
}
