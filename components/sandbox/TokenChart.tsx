'use client';

import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { totalsOf, type Measured } from '@/lib/sandbox/run';
import styles from './Sandbox.module.css';

const number = (n: number) => n.toLocaleString('en-GB');

/** A round number just above the largest value, so the axis reads cleanly. */
function ceiling(max: number): number {
    const step = 10 ** Math.floor(Math.log10(Math.max(max, 10)));
    return ([1, 2, 4, 5, 10].find((n) => n * step >= max) ?? 10) * step;
}

/** Tokens used so far, message by message, with and without OpenLoft. */
export default function TokenChart({ turns }: { turns: Measured[] }) {
    const [at, setAt] = useState<number | null>(null);
    const rows = turns.map((_, i) => {
        const { without, withMemory, reading } = totalsOf(turns.slice(0, i + 1));
        return { without, withOpenLoft: withMemory + reading };
    });
    const top = ceiling(Math.max(...rows.flatMap((r) => [r.without, r.withOpenLoft])));
    const x = (i: number) => (i / Math.max(1, rows.length - 1)) * 100;
    const y = (v: number) => 100 - (v / top) * 100;
    const line = (key: 'without' | 'withOpenLoft') => rows.map((r, i) => `${i ? 'L' : 'M'}${x(i)},${y(r[key])}`).join('');

    const point = (e: PointerEvent<HTMLDivElement>) => {
        const box = e.currentTarget.getBoundingClientRect();
        const i = Math.round(((e.clientX - box.left) / box.width) * (rows.length - 1));
        setAt(Math.max(0, Math.min(rows.length - 1, i)));
    };
    const step = (e: KeyboardEvent) => {
        const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!by) return;
        e.preventDefault();
        setAt((i) => Math.max(0, Math.min(rows.length - 1, (i ?? (by > 0 ? -1 : rows.length)) + by)));
    };

    return (
        <figure className={styles.chart}>
            <figcaption>
                <h3>Tokens used so far</h3>
                <p className={styles.legend}>
                    <span><i className={styles.keyWithout} />Whole chat every time</span>
                    <span><i className={styles.keyWith} />With OpenLoft</span>
                </p>
            </figcaption>
            <div className={styles.plotRow}>
                <div className={styles.axis} aria-hidden="true">
                    {[top, top / 2, 0].map((v) => <span key={v}>{number(v)}</span>)}
                </div>
                <div
                    className={styles.plot}
                    role="group"
                    aria-label="Chart. Use the left and right arrow keys to read each message."
                    tabIndex={0}
                    onPointerMove={point}
                    onPointerDown={point}
                    onPointerLeave={() => setAt(null)}
                    onBlur={() => setAt(null)}
                    onKeyDown={step}
                >
                    <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
                        {[0, 50, 100].map((v) => <path key={v} d={`M0,${v}H100`} className={styles.grid} />)}
                        <path d={line('without')} className={styles.lineWithout} />
                        <path d={line('withOpenLoft')} className={styles.lineWith} />
                        {at !== null && <path d={`M${x(at)},0V100`} className={styles.cross} />}
                    </svg>
                    {at !== null && (
                        <div className={styles.tip} role="status" style={x(at) > 50 ? { right: `${100 - x(at) + 2}%` } : { left: `${x(at) + 2}%` }}>
                            <span>Message {at + 1}</span>
                            <span><i className={styles.keyWithout} /><b>{number(rows[at].without)}</b> whole chat</span>
                            <span><i className={styles.keyWith} /><b>{number(rows[at].withOpenLoft)}</b> with OpenLoft</span>
                        </div>
                    )}
                </div>
            </div>
            <p className={styles.axisName}>User messages, first to last</p>
            <details className={styles.numbers}>
                <summary>See each message</summary>
                <div className={styles.tableScroll}>
                    <table>
                        <thead>
                            <tr><th>Message</th><th>Whole chat</th><th>Unsaved and recalled</th><th>Used by OpenLoft to save</th></tr>
                        </thead>
                        <tbody>
                            {turns.map((t, i) => (
                                <tr key={i}><td>{i + 1}</td><td>{number(t.without)}</td><td>{number(t.withMemory)}</td><td>{number(t.reading)}</td></tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </details>
        </figure>
    );
}
