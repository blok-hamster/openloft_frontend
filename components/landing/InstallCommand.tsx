'use client';

import { useEffect, useState } from 'react';
import { Check, Copy } from 'lucide-react';
import styles from './Story.module.css';

const COMMAND = 'pip install nmafc';

export default function InstallCommand() {
    const [copied, setCopied] = useState(false);

    useEffect(() => {
        if (!copied) return;
        const id = window.setTimeout(() => setCopied(false), 2000);
        return () => window.clearTimeout(id);
    }, [copied]);

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(COMMAND);
            setCopied(true);
        } catch {
            // Clipboard blocked: the command is on screen and selectable.
        }
    };

    return (
        <div className={styles.install}>
            <code>{COMMAND}</code>
            <button type="button" onClick={copy} className={styles.copy} aria-label="Copy install command">
                {copied ? <Check size={16} aria-hidden /> : <Copy size={16} aria-hidden />}
                <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
            </button>
        </div>
    );
}
