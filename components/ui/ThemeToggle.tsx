'use client';

import { useEffect } from 'react';
import { Moon, Sun } from 'lucide-react';
import styles from './ThemeToggle.module.css';

/** Shared with the bootstrap script in app/layout.tsx, which applies the
 *  choice before first paint. */
const KEY = 'openloft-theme';

const root = () => document.documentElement;

/** Follows the visitor's system until they press this; then their choice wins
 *  and is remembered. Both icons are rendered and CSS shows the right one, so
 *  the server's HTML never disagrees with the browser's. Pass `className` for
 *  the console sidebars, where it is a row with a label. */
export default function ThemeToggle({ className }: { className?: string }) {
    useEffect(() => {
        const system = window.matchMedia('(prefers-color-scheme: dark)');
        const follow = () => {
            let chosen: string | null = null;
            try {
                chosen = localStorage.getItem(KEY);
            } catch {
                // Storage blocked: nothing was remembered, so keep following.
            }
            if (!chosen) root().dataset.theme = system.matches ? 'dark' : 'light';
        };
        system.addEventListener('change', follow);
        return () => system.removeEventListener('change', follow);
    }, []);

    const flip = () => {
        const next = root().dataset.theme === 'dark' ? 'light' : 'dark';
        root().dataset.theme = next;
        try {
            localStorage.setItem(KEY, next);
        } catch {
            // Storage blocked: the choice lasts for this page only.
        }
    };

    return (
        <button
            type="button"
            className={className ?? styles.toggle}
            onClick={flip}
            aria-label="Switch between light and dark theme"
        >
            <span className={styles.sun}>
                <Sun size={className ? 14 : 18} aria-hidden />
                {className && 'Light mode'}
            </span>
            <span className={styles.moon}>
                <Moon size={className ? 14 : 18} aria-hidden />
                {className && 'Dark mode'}
            </span>
        </button>
    );
}
