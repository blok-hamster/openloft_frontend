import { isAxiosError } from 'axios';
import { api } from './api';
import type { BlogPost, BlogPostSummary } from './blog';

export type BlogPostInput = Pick<
    BlogPost,
    'title' | 'slug' | 'excerpt' | 'coverImageUrl' | 'content' | 'status'
>;

const path = (id: string) => `/admin/blog/posts/${encodeURIComponent(id)}`;

export async function adminListPosts(): Promise<BlogPostSummary[]> {
    const { data } = await api.get<{ posts: BlogPostSummary[] }>('/admin/blog/posts');
    return data.posts;
}

export async function adminGetPost(id: string): Promise<BlogPost> {
    const { data } = await api.get<BlogPost>(path(id));
    return data;
}

export async function adminCreatePost(input: BlogPostInput): Promise<BlogPost> {
    const { data } = await api.post<BlogPost>('/admin/blog/posts', input);
    return data;
}

export async function adminUpdatePost(id: string, input: BlogPostInput): Promise<BlogPost> {
    const { data } = await api.patch<BlogPost>(path(id), input);
    return data;
}

export async function adminDeletePost(id: string): Promise<void> {
    await api.delete(path(id));
}

export function blogErrorMessage(error: unknown, fallback: string): string {
    if (!isAxiosError(error)) return fallback;
    if (error.response?.status === 409) return 'Another post already uses that web address.';
    const message = (error.response?.data as { error?: unknown } | undefined)?.error;
    return typeof message === 'string' ? message : fallback;
}
