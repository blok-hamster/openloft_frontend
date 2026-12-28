import { resolveApiBaseUrl } from './apiBase';

/**
 * The blog, as the public site reads it.
 *
 * A post's body is stored as the editor's JSON document, never as HTML, and
 * components/blog/PostBody.tsx draws it from a fixed list of elements. There
 * is no markup to sanitise and no editor code on the public pages.
 */

export interface RichMark {
    type: string;
    attrs?: Record<string, unknown>;
}

export interface RichNode {
    type: string;
    text?: string;
    attrs?: Record<string, unknown>;
    marks?: RichMark[];
    content?: RichNode[];
}

export type BlogStatus = 'draft' | 'published';

export interface BlogPostSummary {
    id: string;
    slug: string;
    title: string;
    excerpt: string;
    coverImageUrl: string | null;
    status: BlogStatus;
    publishedAt: string | null;
    updatedAt: string;
}

export interface BlogPost extends BlogPostSummary {
    content: RichNode;
}

export const EMPTY_DOC: RichNode = { type: 'doc', content: [{ type: 'paragraph' }] };

export function slugify(title: string): string {
    return title
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase()
        .replace(/['’]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 80)
        .replace(/-+$/, '');
}

function isWebUrl(value: string, protocols: string[]): boolean {
    try {
        return protocols.includes(new URL(value).protocol);
    } catch {
        return false;
    }
}

/** A path on this site. `//host` and `/\host` leave it, so they do not count. */
const isSitePath = (value: string) => /^\/(?![/\\])/.test(value);

/** The link if it is safe to render, else null. */
export function safeHref(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const href = value.trim();
    if (isSitePath(href) || href.startsWith('#')) return href;
    return isWebUrl(href, ['http:', 'https:', 'mailto:']) ? href : null;
}

/** The image address if it is safe to render, else null. */
export function safeImageSrc(value: unknown): string | null {
    if (typeof value !== 'string') return null;
    const src = value.trim();
    return isSitePath(src) || isWebUrl(src, ['https:']) ? src : null;
}

export function docText(node: RichNode): string {
    if (node.text) return node.text;
    return (node.content ?? []).map(docText).join(node.type === 'paragraph' ? '' : ' ');
}

export function readingMinutes(doc: RichNode): number {
    const words = docText(doc).split(/\s+/).filter(Boolean).length;
    return Math.max(1, Math.round(words / 220));
}

/** UTC, so the server and every reader show the same day. */
export function formatPostDate(iso: string | null): string {
    if (!iso) return '';
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '';
    return date.toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
        timeZone: 'UTC',
    });
}

/** Never cached: publishing and, above all, unpublishing take effect at once. */
async function readPublic<T>(path: string): Promise<T | null> {
    const res = await fetch(`${resolveApiBaseUrl()}${path}`, {
        cache: 'no-store',
        signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`Blog request failed (${res.status})`);
    return (await res.json()) as T;
}

export async function getPublishedPosts(): Promise<BlogPostSummary[]> {
    const data = await readPublic<{ posts: BlogPostSummary[] }>('/blog/posts');
    return (data?.posts ?? []).filter((post) => post.status === 'published');
}

export async function getPublishedPost(slug: string): Promise<BlogPost | null> {
    const post = await readPublic<BlogPost>(`/blog/posts/${encodeURIComponent(slug)}`);
    return post?.status === 'published' ? post : null;
}
