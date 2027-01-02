import Link from 'next/link';
import views from '@/app/memory/MemoryViews.module.css';

const TABS = [
    { href: '/memory/playground', label: 'Chat' },
    { href: '/memory/sandbox', label: 'Sandbox' },
];

/** The two halves of the Playground. Links, so each keeps an address of its own. */
export default function PlaygroundTabs({ current }: { current: 'Chat' | 'Sandbox' }) {
    return (
        <nav className={views.tabBar} aria-label="Playground">
            {TABS.map(({ href, label }) => (
                <Link
                    key={href}
                    href={href}
                    aria-current={label === current ? 'page' : undefined}
                    className={`${views.tabButton} ${label === current ? views.tabButtonActive : ''}`}
                >
                    {label}
                </Link>
            ))}
        </nav>
    );
}
