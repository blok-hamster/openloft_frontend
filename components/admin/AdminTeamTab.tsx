'use client';

import { FormEvent, useCallback, useEffect, useState } from 'react';
import ConfirmDestructiveAction from '@/components/dashboard/ConfirmDestructiveAction';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import SkeletonLoader from '@/components/ui/SkeletonLoader';
import { useToast } from '@/components/ui/Toast';
import {
    adminErrorMessage,
    listAdminTeam,
    removeAdminMember,
    saveAdminMember,
    type AdminAccess,
    type AdminMember,
} from '@/lib/adminTeam';
import admin from './Admin.module.css';
import styles from './AdminBlogTab.module.css';

const ROLES: { value: string; label: string; access: AdminAccess; about: string }[] = [
    { value: 'blog', label: 'Blog', access: { full: false, areas: ['blog'] }, about: 'Can write, edit and publish posts, and delete their own.' },
    {
        value: 'coupons',
        label: 'Coupons',
        access: { full: false, areas: ['coupons'] },
        about: 'Can make Pro coupons for up to 200 people and 3 months, and stop their own.',
    },
    { value: 'both', label: 'Blog and coupons', access: { full: false, areas: ['blog', 'coupons'] }, about: 'Can do both, with the same limits.' },
    {
        value: 'full',
        label: 'Full admin',
        access: { full: true, areas: [] },
        about: 'Can do everything here: accounts, plans and credits, and adding or removing admins.',
    },
];

const roleOf = (m: AdminAccess) =>
    ROLES.find((r) => (m.full ? r.access.full : !r.access.full && r.access.areas.length === m.areas.length && r.access.areas.every((a) => m.areas.includes(a))));

export default function AdminTeamTab({ myEmail }: { myEmail?: string }) {
    const { toast } = useToast();
    const [members, setMembers] = useState<AdminMember[] | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [email, setEmail] = useState('');
    const [role, setRole] = useState('blog');
    const [saving, setSaving] = useState(false);
    const [removing, setRemoving] = useState<AdminMember | null>(null);
    const [busy, setBusy] = useState(false);
    const chosen = ROLES.find((r) => r.value === role) ?? ROLES[0];

    const load = useCallback(async () => {
        try {
            setMembers(await listAdminTeam());
            setError(null);
        } catch (e) {
            setError(adminErrorMessage(e, 'The team didn’t load.'));
        }
    }, []);

    useEffect(() => {
        void load();
    }, [load]);

    const save = async (e: FormEvent) => {
        e.preventDefault();
        setSaving(true);
        try {
            const saved = await saveAdminMember({ email: email.trim(), ...chosen.access });
            toast(`${saved.email} has access`, 'success');
            setEmail('');
            await load();
        } catch (err) {
            toast(adminErrorMessage(err, 'They were not added'), 'error');
        } finally {
            setSaving(false);
        }
    };

    const remove = async () => {
        if (!removing) return;
        setBusy(true);
        try {
            await removeAdminMember(removing.id);
            toast(`${removing.email} no longer has access`, 'success');
            await load();
        } catch (err) {
            toast(adminErrorMessage(err, 'They were not removed'), 'error');
        } finally {
            setRemoving(null);
            setBusy(false);
        }
    };

    return (
        <div>
            <h2 className={admin.sectionTitle}>Team</h2>
            <div className={admin.couponLayout}>
                <div>
                    {error ? (
                        <div className={styles.message} role="alert">
                            <p>{error}</p>
                            <Button variant="secondary" size="sm" onClick={() => void load()}>Try again</Button>
                        </div>
                    ) : members === null ? (
                        <SkeletonLoader variant="card" count={2} />
                    ) : (
                        <ul className={styles.list}>
                            {members.map((m) => (
                                <li key={m.id} className={styles.row}>
                                    <div className={styles.text}>
                                        <div className={styles.title}>{m.email}</div>
                                        <div className={styles.meta}>{roleOf(m)?.label ?? m.areas.join(', ')}</div>
                                    </div>
                                    {m.email === myEmail ? (
                                        <span className={styles.meta}>You</span>
                                    ) : (
                                        <div className={styles.actions}>
                                            <Button
                                                variant="secondary"
                                                size="sm"
                                                aria-label={`Change ${m.email}`}
                                                onClick={() => {
                                                    setEmail(m.email);
                                                    setRole(roleOf(m)?.value ?? 'blog');
                                                }}
                                            >
                                                Change
                                            </Button>
                                            <Button variant="danger" size="sm" aria-label={`Remove ${m.email}`} onClick={() => setRemoving(m)}>
                                                Remove
                                            </Button>
                                        </div>
                                    )}
                                </li>
                            ))}
                        </ul>
                    )}
                </div>

                <form className={admin.couponFormPanel} onSubmit={save}>
                    <h3 className={admin.couponFormTitle}>Add or change someone</h3>
                    <Input
                        label="Email"
                        type="email"
                        required
                        placeholder="name@example.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                    />
                    <Select label="What they can do" value={role} onChange={(e) => setRole(e.target.value)} options={ROLES} />
                    <p className={admin.modalHint}>{chosen.about}</p>
                    <Button type="submit" fullWidth loading={saving} className={admin.formSubmitSpacer}>Give access</Button>
                    <p className={admin.modalHint}>They need an OpenLoft account first. We don’t email them, so send them to openloft.xyz/admin.</p>
                </form>
            </div>

            <ConfirmDestructiveAction
                key={removing?.id ?? 'none'}
                open={removing !== null}
                onClose={() => setRemoving(null)}
                onConfirm={remove}
                title="Remove from admin"
                confirmText={removing?.email ?? ''}
                loading={busy}
                description="They lose admin access at once. Their own account, posts and coupons stay."
            />
        </div>
    );
}
