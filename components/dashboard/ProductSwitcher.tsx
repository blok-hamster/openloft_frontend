'use client';

import Link from 'next/link';
import { Brain, LayoutGrid } from 'lucide-react';
import { FEATURES } from '@/lib/features';
import styles from './ProductSwitcher.module.css';

/**
 * Identity-level switch between the platform's two products: the agent
 * console (/dashboard) and the hosted memory service (/memory).
 *
 * When hosted agent deployment (`FEATURES.hostedHarness`) is switched off,
 * the platform runs in memory-first mode and this switcher hides itself so
 * users are never shown a dead link to the disabled agent console.
 */
export type ProductSwitcherId = 'agents' | 'memory';

export const products = [
    { id: 'agents' as const, href: '/dashboard', label: 'Agents', icon: LayoutGrid },
    { id: 'memory' as const, href: '/memory', label: 'Memory', icon: Brain },
];

export default function ProductSwitcher({
    active,
    onNavigate,
}: {
    /** Which product the user is inside right now; that side renders active. */
    active: ProductSwitcherId;
    /** Drawer navigation closes itself on click; pass the close callback. */
    onNavigate?: () => void;
}) {
    if (!FEATURES.hostedHarness) {
        return null;
    }

    return (
        <div className={styles.wrap} role="group" aria-label="Switch service">
            {products.map(({ id, href, label, icon: Icon }) => {
                const isActive = id === active;
                return (
                    <Link
                        key={id}
                        href={href}
                        className={isActive ? styles.itemActive : styles.item}
                        aria-current={isActive ? 'page' : undefined}
                        onClick={onNavigate}
                    >
                        <Icon size={14} />
                        {label}
                    </Link>
                );
            })}
        </div>
    );
}
