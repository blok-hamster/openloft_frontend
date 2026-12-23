'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useState } from 'react';
import { isAxiosError } from 'axios';
import { Plus } from 'lucide-react';
import ConfirmDestructiveAction from '@/components/dashboard/ConfirmDestructiveAction';
import Button from '@/components/ui/Button';
import SkeletonLoader from '@/components/ui/SkeletonLoader';
import { useToast } from '@/components/ui/Toast';
import { BlogPost, BlogPostSummary, formatPostDate } from '@/lib/blog';
import { adminDeletePost, adminGetPost, adminListPosts, blogErrorMessage } from '@/lib/blogAdmin';
import admin from './Admin.module.css';
import styles from './AdminBlogTab.module.css';

/* Loaded when a post is opened, so the rest of admin does not pay for it. */
const BlogEditor = dynamic(() => import('./BlogEditor'), {
    ssr: false,
    loading: () => <SkeletonLoader variant="card" count={1} />,
});

export default function AdminBlogTab() {
    const { toast } = useToast();
    const [posts, setPosts] = useState<BlogPostSummary[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [open, setOpen] = useState<{ post: BlogPost | null } | null>(null);
    const [opening, setOpening] = useState<string | null>(null);
    const [deleting, setDeleting] = useState<BlogPostSummary | null>(null);
    const [busy, setBusy] = useState(false);

    const load = useCallback(async () => {
        try {
            setPosts(await adminListPosts());
            setError(null);
        } catch (e) {
            setError(
                isAxiosError(e) && e.response?.status === 404
                    ? 'The server does not have the blog yet. See docs/blog-api.md for what it needs.'
                    : blogErrorMessage(e, 'The posts didn’t load.'),
            );
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const openPost = async (id: string) => {
        setOpening(id);
        try {
            setOpen({ post: await adminGetPost(id) });
        } catch (e) {
            toast(blogErrorMessage(e, 'The post didn’t open'), 'error');
        } finally {
            setOpening(null);
        }
    };

    const remove = async () => {
        if (!deleting) return;
        setBusy(true);
        try {
            await adminDeletePost(deleting.id);
            toast('Post deleted', 'success');
            await load();
        } catch (e) {
            toast(blogErrorMessage(e, 'The post was not deleted'), 'error');
        } finally {
            setDeleting(null);
            setBusy(false);
        }
    };

    if (open) {
        return <BlogEditor post={open.post} onSaved={() => void load()} onClose={() => setOpen(null)} />;
    }

    return (
        <div>
            <div className={styles.head}>
                <h2 className={admin.sectionTitle}>Blog posts</h2>
                <Button size="sm" icon={<Plus size={14} aria-hidden />} onClick={() => setOpen({ post: null })}>
                    New post
                </Button>
            </div>

            {error ? (
                <div className={styles.message} role="alert">
                    <p>{error}</p>
                    <Button variant="secondary" size="sm" onClick={() => void load()}>Try again</Button>
                </div>
            ) : posts === null ? (
                <SkeletonLoader variant="card" count={2} />
            ) : posts.length === 0 ? (
                <p className={styles.message}>No posts yet. Start with “New post”.</p>
            ) : (
                <ul className={styles.list}>
                    {posts.map((post) => (
                        <li key={post.id} className={styles.row}>
                            <div className={styles.text}>
                                <div className={styles.title}>{post.title}</div>
                                <div className={styles.meta}>
                                    <span className={post.status === 'published' ? styles.live : styles.draft}>
                                        {post.status === 'published' ? 'Published' : 'Draft'}
                                    </span>
                                    {post.status === 'published'
                                        ? formatPostDate(post.publishedAt)
                                        : `Edited ${formatPostDate(post.updatedAt)}`}
                                </div>
                            </div>
                            <div className={styles.actions}>
                                <Button
                                    variant="secondary"
                                    size="sm"
                                    aria-label={`Edit ${post.title}`}
                                    loading={opening === post.id}
                                    disabled={opening !== null}
                                    onClick={() => openPost(post.id)}
                                >
                                    Edit
                                </Button>
                                <Button
                                    variant="danger"
                                    size="sm"
                                    aria-label={`Delete ${post.title}`}
                                    onClick={() => setDeleting(post)}
                                >
                                    Delete
                                </Button>
                            </div>
                        </li>
                    ))}
                </ul>
            )}

            <ConfirmDestructiveAction
                key={deleting?.id ?? 'none'}
                open={deleting !== null}
                onClose={() => setDeleting(null)}
                onConfirm={remove}
                title={`Delete “${deleting?.title ?? ''}”`}
                confirmText="delete"
                loading={busy}
            />
        </div>
    );
}
