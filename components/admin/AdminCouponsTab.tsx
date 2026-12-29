'use client';

import { useCallback, useEffect, useState } from 'react';
import Button from '@/components/ui/Button';
import Input from '@/components/ui/Input';
import Select from '@/components/ui/Select';
import { useToast } from '@/components/ui/Toast';
import { createCoupon, deactivateCoupon, getCoupons, type ICoupon } from '@/lib/api';
import { adminErrorMessage } from '@/lib/adminTeam';
import styles from './Admin.module.css';

const PLANS = [{ value: 'pro', label: 'Pro ($20/mo)' }, { value: 'scale', label: 'Scale ($199/mo)' }];

const EMPTY = {
    tier: 'pro',
    discountType: 'percent',
    discountValue: '50',
    durationMonths: '1',
    maxRedemptions: '',
    expiresAt: '',
    recipients: '',
    customCode: '',
};

/** `member` is someone with coupons only: the server limits what they can make. */
export default function AdminCouponsTab({ member }: { member: boolean }) {
    const { toast } = useToast();
    const [coupons, setCoupons] = useState<ICoupon[]>([]);
    const [creating, setCreating] = useState(false);
    const [form, setForm] = useState(EMPTY);

    const load = useCallback(async () => {
        try {
            setCoupons(await getCoupons());
        } catch (e) {
            toast(adminErrorMessage(e, 'The coupons didn’t load'), 'error');
        }
    }, [toast]);

    useEffect(() => {
        void load();
    }, [load]);

    const create = async () => {
        setCreating(true);
        try {
            await createCoupon({
                tier: form.tier,
                discountType: form.discountType,
                discountValue: Number(form.discountValue) || 0,
                durationMonths: form.durationMonths ? Number(form.durationMonths) : null,
                maxRedemptions: form.maxRedemptions ? Number(form.maxRedemptions) : null,
                /* To the end of the day they picked, where they are. */
                expiresAt: form.expiresAt ? new Date(`${form.expiresAt}T23:59:59`).toISOString() : null,
                recipients: form.recipients.split(',').map((e) => e.trim()).filter(Boolean),
                customCode: form.customCode.trim(),
            });
            toast('Coupon created', 'success');
            setForm(EMPTY);
            await load();
        } catch (e) {
            toast(adminErrorMessage(e, 'The coupon was not created'), 'error');
        } finally {
            setCreating(false);
        }
    };

    const stop = async (id: string) => {
        try {
            await deactivateCoupon(id);
            toast('Coupon deactivated', 'success');
            await load();
        } catch (e) {
            toast(adminErrorMessage(e, 'The coupon was not deactivated'), 'error');
        }
    };

    return (
        <div className={styles.heatmapSection}>
            <div className={styles.sectionTitle}>Coupons ({coupons.length})</div>

            <div className={styles.couponLayout}>
                <div className={styles.couponPanel}>
                    <div className={styles.tableScroll}>
                        <table className={styles.tenantTable}>
                            <thead>
                                <tr>
                                    <th>Code</th>
                                    <th>Tier</th>
                                    <th>Discount</th>
                                    <th>Used</th>
                                    <th>Status</th>
                                    <th>Action</th>
                                </tr>
                            </thead>
                            <tbody>
                                {coupons.map((c) => (
                                    <tr key={c._id}>
                                        <td className={styles.cellMonoBold}>{c.code}</td>
                                        <td className={styles.cellCaps}>{c.tier}</td>
                                        <td>{c.discountType === 'percent' ? `${c.discountValue}%` : `$${c.discountValue}`}</td>
                                        <td>{c.currentRedemptions} {c.maxRedemptions ? `/ ${c.maxRedemptions}` : ''}</td>
                                        <td>
                                            <span className={c.isActive ? styles.couponPillActive : styles.couponPillInactive}>
                                                {c.isActive ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>
                                        <td>
                                            {c.isActive && (
                                                <Button variant="danger" size="sm" onClick={() => stop(c._id)}>
                                                    Deactivate
                                                </Button>
                                            )}
                                        </td>
                                    </tr>
                                ))}
                                {coupons.length === 0 && (
                                    <tr>
                                        <td colSpan={6} className={styles.emptyCell}>No coupons created yet</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>

                    <div className={styles.cardStack}>
                        {coupons.length === 0 ? (
                            <div className={styles.tableCardEmpty}>No coupons created yet</div>
                        ) : coupons.map((c) => (
                            <div key={c._id} className={styles.tableCard}>
                                <div className={styles.tableCardHead}>
                                    <span className={`${styles.cellMonoBold} ${styles.tableCardTitle}`}>{c.code}</span>
                                    <span className={c.isActive ? styles.couponPillActive : styles.couponPillInactive}>
                                        {c.isActive ? 'Active' : 'Inactive'}
                                    </span>
                                </div>
                                <div className={styles.tableCardFields}>
                                    <div className={styles.tableCardField}>
                                        <span className={styles.tableCardLabel}>Tier</span>
                                        <span className={`${styles.cellCaps} ${styles.tableCardValue}`}>{c.tier}</span>
                                    </div>
                                    <div className={styles.tableCardField}>
                                        <span className={styles.tableCardLabel}>Discount</span>
                                        <span className={styles.tableCardValue}>
                                            {c.discountType === 'percent' ? `${c.discountValue}%` : `$${c.discountValue}`}
                                        </span>
                                    </div>
                                    <div className={styles.tableCardField}>
                                        <span className={styles.tableCardLabel}>Used</span>
                                        <span className={styles.tableCardValue}>
                                            {c.currentRedemptions} {c.maxRedemptions ? `/ ${c.maxRedemptions}` : ''}
                                        </span>
                                    </div>
                                </div>
                                {c.isActive && (
                                    <div className={styles.tableCardActions}>
                                        <Button type="button" variant="danger" size="sm" onClick={() => stop(c._id)}>
                                            Deactivate
                                        </Button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                <div className={styles.couponFormPanel}>
                    <h3 className={styles.couponFormTitle}>Create Coupon</h3>

                    <Select
                        label="Target Tier"
                        value={form.tier}
                        onChange={(e) => setForm({ ...form, tier: e.target.value })}
                        options={member ? PLANS.slice(0, 1) : PLANS}
                    />

                    <div className={styles.formRow}>
                        <Select
                            label="Type"
                            value={form.discountType}
                            onChange={(e) => setForm({ ...form, discountType: e.target.value })}
                            options={[{ value: 'percent', label: '%' }, { value: 'fixed', label: '$' }]}
                        />
                        <Input
                            label="Value"
                            type="number"
                            value={form.discountValue}
                            onChange={(e) => setForm({ ...form, discountValue: e.target.value })}
                        />
                    </div>

                    <Input
                        label="Custom Code (Optional)"
                        placeholder="e.g. SUMMER50"
                        value={form.customCode}
                        onChange={(e) => setForm({ ...form, customCode: e.target.value })}
                    />

                    <Input
                        label={member ? 'Months it lasts (1 to 3)' : 'Months it lasts (empty is forever)'}
                        type="number"
                        min={1}
                        max={member ? 3 : undefined}
                        value={form.durationMonths}
                        onChange={(e) => setForm({ ...form, durationMonths: e.target.value })}
                    />

                    <Input
                        label={member ? 'Last day to use it' : 'Last day to use it (Optional)'}
                        type="date"
                        value={form.expiresAt}
                        onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                    />

                    <Input
                        label={member ? 'How many people can use it (up to 200)' : 'Max Redemptions (Optional)'}
                        type="number"
                        placeholder="e.g. 100"
                        value={form.maxRedemptions}
                        onChange={(e) => setForm({ ...form, maxRedemptions: e.target.value })}
                    />

                    <Input
                        label="Recipients (Comma separated)"
                        placeholder="user1@ext.com, user2@ext.com"
                        value={form.recipients}
                        onChange={(e) => setForm({ ...form, recipients: e.target.value })}
                    />

                    <Button variant="primary" fullWidth loading={creating} onClick={create} className={styles.formSubmitSpacer}>
                        {form.recipients.trim() ? 'Create and send' : 'Create coupon'}
                    </Button>
                </div>
            </div>
        </div>
    );
}
