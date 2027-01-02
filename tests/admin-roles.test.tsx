import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    get: vi.fn(),
    put: vi.fn(),
    del: vi.fn(),
    post: vi.fn(),
    toast: vi.fn(),
    user: { email: 'me@x.test', role: 'tenant_admin', tenantId: 't' } as { email: string; role: string; tenantId: string } | null,
}));

vi.mock('@/lib/AuthContext', () => ({ useAuth: () => ({ user: mocks.user }) }));
vi.mock('@/components/ui/Toast', () => ({ useToast: () => ({ toast: mocks.toast }) }));

import { api } from '@/lib/api';
import AdminPage from '@/app/admin/page';

const refused = (status: number, error?: string) => Object.assign(new Error('x'), { isAxiosError: true, response: { status, data: { error } } });
const COUPON = {
    _id: 'c1', code: 'HACK', tier: 'pro', discountType: 'percent', discountValue: 100, durationMonths: 1,
    maxRedemptions: 50, currentRedemptions: 2, isActive: true,
};
const TEAM = [
    { id: '1', email: 'me@x.test', full: true, areas: ['blog', 'coupons'], lastLoginAt: null },
    { id: '2', email: 'writer@x.test', full: false, areas: ['blog'], lastLoginAt: null },
];

/** Answers as the server would for this person. Everything else is refused. */
function signedInWith(access: { full: boolean; areas: string[] } | Error) {
    mocks.get.mockImplementation(async (path: string) => {
        if (path === '/admin/me') {
            if (access instanceof Error) throw access;
            return { data: access };
        }
        if (path === '/admin/coupons') return { data: [COUPON] };
        if (path === '/admin/blog/posts') return { data: { posts: [] } };
        if (path === '/admin/team') return { data: { members: TEAM } };
        throw refused(403);
    });
}
const asked = () => mocks.get.mock.calls.map(([path]) => path);

beforeEach(() => {
    vi.spyOn(api, 'get').mockImplementation(mocks.get);
    vi.spyOn(api, 'put').mockImplementation(mocks.put);
    vi.spyOn(api, 'post').mockImplementation(mocks.post);
    vi.spyOn(api, 'delete').mockImplementation(mocks.del);
    mocks.user = { email: 'me@x.test', role: 'tenant_admin', tenantId: 't' };
});
afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    Object.values(mocks).forEach((m) => typeof m === 'function' && m.mockReset());
});

const tabs = async () => (await screen.findAllByRole('tab')).map((t) => t.textContent);

describe('admin roles', () => {
    it('shows a blog member the blog, and asks for nothing else', async () => {
        signedInWith({ full: false, areas: ['blog'] });
        render(<AdminPage />);
        expect(await tabs()).toEqual(['Blog']);
        expect(await screen.findByText(/No posts yet/)).toBeInTheDocument();
        expect(asked()).toEqual(['/admin/me', '/admin/blog/posts']);
    });

    it('lets a coupon member make a limited coupon', async () => {
        signedInWith({ full: false, areas: ['coupons'] });
        mocks.post.mockResolvedValue({ data: {} });
        render(<AdminPage />);
        expect(await tabs()).toEqual(['Coupons']);
        expect(within(screen.getByLabelText('Target Tier')).getAllByRole('option')).toHaveLength(1);
        fireEvent.change(screen.getByLabelText(/How many people/), { target: { value: '50' } });
        fireEvent.change(screen.getByLabelText('Last day to use it'), { target: { value: '2027-02-01' } });
        fireEvent.click(screen.getByRole('button', { name: 'Create coupon' }));
        await waitFor(() => expect(mocks.post).toHaveBeenCalled());
        expect(mocks.post.mock.calls[0][1]).toMatchObject({
            tier: 'pro', durationMonths: 1, maxRedemptions: 50, expiresAt: new Date('2027-02-01T23:59:59').toISOString(),
        });
    });

    it('turns everyone else away', async () => {
        signedInWith(refused(403));
        render(<AdminPage />);
        expect(await screen.findByText('Access Denied')).toBeInTheDocument();
        expect(asked()).toEqual(['/admin/me']);
    });

    it('turns away someone whose admin was taken back, whatever their old sign-in says', async () => {
        mocks.user!.role = 'platform_admin';
        signedInWith(refused(403));
        render(<AdminPage />);
        expect(await screen.findByText('Access Denied')).toBeInTheDocument();
    });

    it('still works for a full admin on a server without roles', async () => {
        mocks.user!.role = 'platform_admin';
        signedInWith(refused(404));
        render(<AdminPage />);
        expect(await tabs()).toContain('Analytics');
    });

    it('lets a full admin add and remove people, but not themselves', async () => {
        signedInWith({ full: true, areas: ['blog', 'coupons'] });
        mocks.put.mockRejectedValueOnce(refused(404, 'Nobody has signed up with that email. Ask them to sign up first.'));
        mocks.put.mockResolvedValue({ data: { email: 'new@x.test' } });
        mocks.del.mockResolvedValue({});
        render(<AdminPage />);
        fireEvent.click(await screen.findByRole('tab', { name: 'Team' }));
        await screen.findByText('writer@x.test');
        expect(screen.queryByRole('button', { name: 'Remove me@x.test' })).toBeNull();

        fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@x.test' } });
        fireEvent.change(screen.getByLabelText('What they can do'), { target: { value: 'both' } });
        fireEvent.click(screen.getByRole('button', { name: 'Give access' }));
        await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith(expect.stringMatching(/sign up first/), 'error'));
        fireEvent.click(screen.getByRole('button', { name: 'Give access' }));
        await waitFor(() => expect(mocks.toast).toHaveBeenCalledWith('new@x.test has access', 'success'));
        expect(mocks.put).toHaveBeenLastCalledWith('/admin/team', { email: 'new@x.test', full: false, areas: ['blog', 'coupons'] });

        fireEvent.click(screen.getByRole('button', { name: 'Remove writer@x.test' }));
        const dialog = await screen.findByRole('dialog');
        fireEvent.change(within(dialog).getByRole('textbox'), { target: { value: 'writer@x.test' } });
        fireEvent.click(within(dialog).getAllByRole('button').at(-1)!);
        await waitFor(() => expect(mocks.del).toHaveBeenCalledWith('/admin/team/2'));
    });
});
