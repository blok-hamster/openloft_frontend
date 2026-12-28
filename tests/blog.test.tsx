import { cleanup, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), toast: vi.fn() }));

vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));
vi.mock('@/lib/blogAdmin', async (importOriginal) => ({
    ...(await importOriginal<typeof import('@/lib/blogAdmin')>()),
    adminCreatePost: mocks.create,
    adminUpdatePost: mocks.update,
}));

import BlogEditor from '@/components/admin/BlogEditor';
import PostBody from '@/components/blog/PostBody';
import { BlogPost, getPublishedPost, getPublishedPosts, safeHref, safeImageSrc, slugify } from '@/lib/blog';

const paragraph = (text: string, marks?: { type: string; attrs?: Record<string, unknown> }[]) => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text, marks }] }],
});

const post = (over: Partial<BlogPost> = {}): BlogPost => ({
    id: 'p1',
    slug: 'hello',
    title: 'Hello',
    excerpt: '',
    coverImageUrl: null,
    status: 'draft',
    publishedAt: null,
    updatedAt: '2026-12-23T00:00:00Z',
    content: paragraph('Body text'),
    ...over,
});

afterEach(() => {
    cleanup();
    vi.clearAllMocks();
    vi.unstubAllGlobals();
});

describe('blog helpers', () => {
    it('makes readable web addresses', () => {
        expect(slugify("  Why Agents Forget: What's Next? ")).toBe('why-agents-forget-whats-next');
        expect(slugify('Café déjà')).toBe('cafe-deja');
        expect(slugify('!!!')).toBe('');
    });

    it('refuses links and images that could run code or leave the site unseen', () => {
        for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'data:text/html,x', '//evil.test', '/\\evil.test', 7]) {
            expect(safeHref(bad)).toBeNull();
            expect(safeImageSrc(bad)).toBeNull();
        }
        expect(safeHref('https://openloft.xyz')).toBe('https://openloft.xyz');
        expect(safeHref('/docs#api')).toBe('/docs#api');
        expect(safeImageSrc('http://insecure.test/a.png')).toBeNull();
    });
});

describe('PostBody', () => {
    it('keeps the words but drops an unsafe link', () => {
        const doc = paragraph('press me', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }]);
        const { container } = render(<PostBody doc={doc} />);
        expect(screen.getByText('press me')).toBeInTheDocument();
        expect(container.querySelector('a')).toBeNull();
    });

    it('shows markup typed into a post as text', () => {
        const { container } = render(<PostBody doc={paragraph('<img src=x onerror=alert(1)>')} />);
        expect(container.querySelector('img')).toBeNull();
        expect(container.textContent).toContain('<img src=x');
    });
});

describe('public posts', () => {
    const respond = (status: number, body: unknown) =>
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: status < 400, status, json: async () => body }));

    it('never shows a draft, even if the server returns one', async () => {
        respond(200, { posts: [post(), post({ id: 'p2', status: 'published' })] });
        expect((await getPublishedPosts()).map((p) => p.id)).toEqual(['p2']);
        respond(200, post());
        expect(await getPublishedPost('hello')).toBeNull();
    });

    it('treats a missing post as missing and a broken server as an error', async () => {
        respond(404, {});
        expect(await getPublishedPost('nope')).toBeNull();
        respond(500, {});
        await expect(getPublishedPosts()).rejects.toThrow();
    });
});

describe('BlogEditor', () => {
    const open = (value: BlogPost | null) => {
        const onClose = vi.fn();
        render(<BlogEditor post={value} onSaved={vi.fn()} onClose={onClose} />);
        return { user: userEvent.setup(), onClose };
    };

    it('saves a new draft with an address made from the title', async () => {
        mocks.create.mockResolvedValue(post({ slug: 'my-first-post' }));
        const { user } = open(null);
        await user.type(screen.getByLabelText('Title'), 'My first post');
        await user.click(screen.getByRole('button', { name: 'Save draft' }));
        await waitFor(() =>
            expect(mocks.create).toHaveBeenCalledWith(
                expect.objectContaining({ title: 'My first post', slug: 'my-first-post', status: 'draft' }),
            ),
        );
    });

    it('will not publish an empty post', async () => {
        const { user } = open(null);
        await user.type(screen.getByLabelText('Title'), 'Empty');
        await user.click(screen.getByRole('button', { name: 'Publish' }));
        expect(mocks.create).not.toHaveBeenCalled();
    });

    it('keeps the address of a saved post when its title changes', async () => {
        mocks.update.mockResolvedValue(post({ title: 'Hello again', status: 'published' }));
        const { user } = open(post({ status: 'published' }));
        await user.type(screen.getByLabelText('Title'), ' again');
        await user.click(screen.getByRole('button', { name: 'Update' }));
        await waitFor(() =>
            expect(mocks.update).toHaveBeenCalledWith(
                'p1',
                expect.objectContaining({ title: 'Hello again', slug: 'hello', status: 'published' }),
            ),
        );
    });

    it('asks before throwing away unsaved writing, and keeps it when saving fails', async () => {
        mocks.update.mockRejectedValue(new Error('offline'));
        const { user, onClose } = open(post());
        await user.type(screen.getByLabelText('Title'), '!');
        await user.click(screen.getByRole('button', { name: 'Save draft' }));
        await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.stringContaining('still here'), 'error'));
        await user.click(screen.getByRole('button', { name: /All posts/ }));
        expect(onClose).not.toHaveBeenCalled();
        await user.click(screen.getByRole('button', { name: 'Discard changes' }));
        expect(onClose).toHaveBeenCalled();
    });
});
