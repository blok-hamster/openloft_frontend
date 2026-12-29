import { isAxiosError } from 'axios';
import { api } from './api';

export type AdminArea = 'blog' | 'coupons';

/** What the person signed in may use. `full` is everything, the team included. */
export interface AdminAccess {
    full: boolean;
    areas: AdminArea[];
}

export interface AdminMember extends AdminAccess {
    id: string;
    email: string;
    lastLoginAt: string | null;
}

export async function getMyAdminAccess(): Promise<AdminAccess> {
    const { data } = await api.get<AdminAccess>('/admin/me');
    return data;
}

export async function listAdminTeam(): Promise<AdminMember[]> {
    const { data } = await api.get<{ members: AdminMember[] }>('/admin/team');
    return data.members;
}

/** Adds someone, or changes what they can do. */
export async function saveAdminMember(input: { email: string } & AdminAccess): Promise<AdminMember> {
    const { data } = await api.put<AdminMember>('/admin/team', input);
    return data;
}

export async function removeAdminMember(id: string): Promise<void> {
    await api.delete(`/admin/team/${encodeURIComponent(id)}`);
}

/** The server's own words when it has some. */
export function adminErrorMessage(error: unknown, fallback: string): string {
    const message = isAxiosError(error) ? (error.response?.data as { error?: unknown } | undefined)?.error : undefined;
    return typeof message === 'string' ? message : fallback;
}
