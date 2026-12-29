'use client';

import { useState } from 'react';
import { updateExtraUsage, type IExtraUsage } from '@/lib/api';
import { useToast } from '@/components/ui/Toast';
import Button from '@/components/ui/Button';
import bill from './Billing.module.css';

const DEFAULT_CAP = '20';
const MAX_CAP = 10_000;

interface Props {
    tenantId: string;
    usage: IExtraUsage;
    onSaved: (monthlyCapUsd: number | null) => void;
}

/** Keep going past the plan's monthly saves and lookups, paid from credit, up to a cap the customer sets. */
export default function ExtraUsage({ tenantId, usage, onSaved }: Props) {
    const { toast } = useToast();
    const [cap, setCap] = useState(String(usage.monthlyCapUsd ?? DEFAULT_CAP));
    const [saving, setSaving] = useState(false);
    const on = usage.monthlyCapUsd !== null;
    const price = `$${usage.writeUsdPer1000.toFixed(2)} per 1,000 writes and $${usage.readUsdPer1000.toFixed(2)} per 1,000 reads`;

    const save = async (monthlyCapUsd: number | null) => {
        if (monthlyCapUsd !== null && !(monthlyCapUsd >= 1 && monthlyCapUsd <= MAX_CAP)) {
            toast('Enter a monthly cap between $1 and $10,000.', 'error');
            return;
        }
        setSaving(true);
        try {
            await updateExtraUsage(tenantId, monthlyCapUsd);
            onSaved(monthlyCapUsd);
            toast(monthlyCapUsd === null ? 'Extra use is off' : `Extra use is on, up to $${monthlyCapUsd} a month`, 'success');
        } catch (err: unknown) {
            toast((err as { response?: { data?: { error?: string } } })?.response?.data?.error || 'That was not saved. Try again.', 'error');
        } finally {
            setSaving(false);
        }
    };

    if (!usage.available) {
        return (
            <p className={bill.balanceMeta}>
                On Free, memory stops at these amounts. On a paid plan you can keep going for {price}.
            </p>
        );
    }

    return (
        <form
            className={bill.topupSection}
            onSubmit={(e) => {
                e.preventDefault();
                save(cap.trim() ? Number(cap) : NaN);
            }}
        >
            <div className={bill.quotaRow}>
                <span className={bill.quotaName}>Extra use</span>
                <span className={bill.quotaNums}>
                    {on ? `$${usage.spentUsd.toFixed(2)} of $${usage.monthlyCapUsd} this month` : 'Off'}
                </span>
            </div>
            <p className={bill.balanceMeta}>
                {on ? 'Past your plan, memory keeps working' : 'Memory stops when your plan runs out. Turn this on to keep going'} for{' '}
                {price}. It comes out of your credit, even with your own AI key.
            </p>
            <label className={bill.topupLabel} htmlFor="extra-cap">Most to spend a month ($)</label>
            <div className={bill.capRow}>
                <input
                    id="extra-cap"
                    className={bill.capInput}
                    type="number"
                    inputMode="decimal"
                    min={1}
                    max={MAX_CAP}
                    step="any"
                    value={cap}
                    onChange={(e) => setCap(e.target.value)}
                />
                <Button type="submit" variant="secondary" loading={saving}>{on ? 'Save cap' : 'Turn on'}</Button>
                {on && <Button type="button" variant="secondary" disabled={saving} onClick={() => save(null)}>Turn off</Button>}
            </div>
        </form>
    );
}
